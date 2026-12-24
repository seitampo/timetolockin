"""Сравнивает модель с простыми правилами на людях, которых не было в обучении.

    python evaluate.py            приседание
    python evaluate.py --depth    то же, но глубина приседа тоже считается признаком ошибки
    python evaluate.py arm_side   рука в сторону; arm_back рука назад
    python evaluate.py seated     разгибание сидя, когда появятся свои записи
"""
import sys, warnings
import numpy as np, pandas as pd
from joblib import Parallel, delayed
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.tree import DecisionTreeClassifier
from datasets import load
from features import make_rep, split
from model import SquatModel, balance, compare_with_self, own_reps
warnings.filterwarnings("ignore")


# Это ловят простые правила приложения: глубину назначает врач, а скорость и пятки видно и без модели
LEFT_TO_RULES = {"short", "jerk", "drop", "heels_up"}


def prepare(exercise):
    raw = [rep for rep in load(exercise) if rep["kind"] not in LEFT_TO_RULES]
    wrong, people = np.array([r["wrong"] for r in raw]), np.array([r["person"] for r in raw])
    reps = [make_rep(r["joints"], exercise) for r in raw]
    sessions = np.array([r.get("session", r["person"]) for r in raw])        # образец свой для каждого подхода к камере
    return dict(reps=reps, parts=[split(r) for r in reps], wrong=wrong, people=people, own=own_reps(wrong, sessions),
                asked=np.array([r.get("height", 90) == 90 for r in raw]),     # проверяем на такой высоте руки, какую просит игра
                source=np.array([r["source"] for r in raw]), kind=np.array([r["kind"] for r in raw]))


class AppRules:
    """Пороги, которые сейчас стоят в приложении: спина дальше 55 градусов или голень ушла вперёд больше чем на 33."""
    def fit(self, data, use): return self
    def score(self, data, use):
        return np.array([float(data["reps"][i]["other"][0].max() > 55 or np.ptp(data["reps"][i]["other"][1]) > 33) for i in use])


class TunedRules:
    """Одно, два или три правила «угол больше порога». Углы и пороги подбираются по данным, чтобы соперник был сильным."""
    def __init__(self, count, personal, depth): self.count, self.personal, self.depth = count, personal, depth
    def numbers(self, data):
        X = np.array([[f(row) for row in ([r["main"]] if self.depth else []) + [*r["other"]] for f in (np.max, np.ptp)] + [*split(r)[0][:, 0]]
                      for r in data["reps"]])
        return compare_with_self(X, data["own"]) if self.personal else X
    def fit(self, data, use):
        use = np.array([i for i in use if len(data["own"][i])])
        self.key = f"rules{self.personal}{self.depth}"
        if self.key not in data: data[self.key] = self.numbers(data)
        self.tree = DecisionTreeClassifier(max_depth=self.count, min_samples_leaf=8, random_state=0).fit(
            data[self.key][use], data["wrong"][use], sample_weight=balance(data["wrong"][use], data["people"][use]))
        return self
    def score(self, data, use): return self.tree.predict_proba(data[self.key][use])[:, 1]


def methods(depth):
    """Все способы получают одинаковые сведения: либо все видят глубину, либо никто."""
    return {
        "Правила из приложения": [AppRules],
        "Подобранные правила": [lambda n=n: TunedRules(n, False, depth) for n in (1, 2, 3)],
        "Подобранные правила, сравнение с собой": [lambda n=n: TunedRules(n, True, depth) for n in (1, 2, 3)],
        "Наша модель": [lambda c=c: SquatModel(c, depth) for c in (0.01, 0.1, 1)],
    }


METHODS = methods(depth="--depth" in sys.argv)


def accuracy(wrong, answer):
    return ((answer[wrong == 1]).mean() + (~answer[wrong == 0]).mean()) / 2


def out_of_person(make, data, use, parts=5):
    """Оценки для повторов use: каждый раз часть людей убираем из обучения."""
    out, people = np.zeros(len(use)), data["people"][use]
    for train, test in GroupKFold(min(parts, len(set(people)))).split(use, groups=people):
        out[test] = make().fit(data, use[train]).score(data, use[test])
    return out


def choose(makers, data, use):
    """Выбирает вариант и порог только по людям из обучения. Второй порог даёт не больше 10% ложных тревог."""
    wrong, best = data["wrong"][use], None
    for make in makers:
        score = out_of_person(make, data, use) if len(makers) > 1 else make().score(data, use)
        value = roc_auc_score(wrong, score, sample_weight=balance(wrong, data["people"][use]))
        if best is None or value > best[0]:
            best = value, make, score
    _, make, score = best
    weight = balance(wrong, data["people"][use])
    steps = np.r_[np.unique(score), 1.01]
    alarm = np.array([np.average(score[wrong == 0] >= s, weights=weight[wrong == 0]) for s in steps])
    caught = np.array([np.average(score[wrong == 1] >= s, weights=weight[wrong == 1]) for s in steps])
    return make, steps[np.argmax(caught - alarm)], steps[np.argmax(alarm <= 0.10)]


def one_split(name, data, train, test):
    make, middle, strict = choose(METHODS[name], data, train)
    score = make().fit(data, train).score(data, test)
    if name == "Правила из приложения": middle = strict = 0.5
    return score, score >= middle, score >= strict


def run(data):
    judged = np.array([i for i, own in enumerate(data["own"]) if len(own)])
    tested = judged[data["asked"][judged]]
    everyone = np.arange(len(data["wrong"]))
    jobs = [(name, "новый человек", p, everyone[data["people"] != p], tested[data["people"][tested] == p]) for name in METHODS for p in np.unique(data["people"][tested])]
    big = [s for s in np.unique(data["source"]) if len(set(data["people"][(data["source"] == s) & (data["wrong"] == 1)])) > 3]
    if len(big) > 1:
        jobs += [(name, "новый набор", s, everyone[data["source"] != s], tested[data["source"][tested] == s]) for name in METHODS for s in big]
    # учиться и подбирать порог можно только на повторах, у которых есть образец
    results = Parallel(4)(delayed(one_split)(name, dict(data), np.intersect1d(train, judged), test) for name, _, _, train, test in jobs)
    rows = [pd.DataFrame({"способ": name, "проверка": check, "повтор": test, "оценка": score, "ответ": middle, "строгий": strict})
            for (name, check, _, _, test), (score, middle, strict) in zip(jobs, results)]
    table = pd.concat(rows)
    for column in ("wrong", "people", "source", "kind"):
        table[column] = data[column][table["повтор"]]
    return table


def summary(table):
    rows = []
    for (check, source, name), t in table.groupby(["проверка", "source", "способ"], sort=False):
        good, bad = t[t.wrong == 0], t[t.wrong == 1]
        rows.append({"проверка": check, "набор": source, "способ": name, "точность": accuracy(t.wrong.values, t["ответ"].values),
                     "AUC": roc_auc_score(t.wrong, t["оценка"]), "зря ругает": good["ответ"].mean(), "поймано": bad["ответ"].mean(),
                     "строго: зря": good["строгий"].mean(), "строго: поймано": bad["строгий"].mean()})
    return pd.DataFrame(rows).set_index(["проверка", "набор", "способ"]).round(2)


def difference(table, a, b, times=1000):
    """Насколько a точнее b. Набираем случайные группы из тех же людей, чтобы увидеть разброс."""
    rng, out = np.random.default_rng(0), []
    A, B = (table[table["способ"] == name].sort_values("повтор") for name in (a, b))
    assert (A["повтор"].values == B["повтор"].values).all()
    sources = [s for s in A.source.unique() if A[(A.source == s) & (A.wrong == 1)].people.nunique() > 3]
    keep = A.source.isin(sources).values
    A, B = A[keep], B[keep]
    def value(rows):
        parts = []
        for s in sources:
            i = rows[A.source.values[rows] == s]
            w = A.wrong.values[i]
            if len(set(w)) < 2: return np.nan
            parts.append(accuracy(w, A["ответ"].values[i]) - accuracy(w, B["ответ"].values[i]))
        return np.mean(parts)
    people = {p: np.flatnonzero(A.people.values == p) for p in A.people.unique()}
    for _ in range(times):
        out.append(value(np.concatenate([people[p] for p in rng.choice(list(people), len(people))])))
    return value(np.arange(len(A))), *np.nanpercentile(out, [2.5, 97.5])


if __name__ == "__main__":
    exercise = next((a for a in sys.argv[1:] if not a.startswith("--")), "squat")
    data = prepare(exercise)
    if len(set(data["people"][data["wrong"] == 1])) < 5:
        sys.exit("Мало данных: нужны записи с ошибками хотя бы от 5 человек. Положи файлы koleno_P01.json в папку recordings.")
    if exercise != "squat": METHODS.pop("Правила из приложения")
    table = run(data)
    table.to_pickle(f"data/result_{exercise}{"_depth" if "--depth" in sys.argv else ""}.pkl")
    pd.set_option("display.width", 200)
    print(summary(table).to_string())
    for check in table["проверка"].unique():
        for other in list(METHODS)[:-1]:
            value, low, high = difference(table[table["проверка"] == check], "Наша модель", other)
            print(f"{check}: наша модель минус «{other}»: {100 * value:+.0f} пунктов, 95% от {100 * low:+.0f} до {100 * high:+.0f}")
