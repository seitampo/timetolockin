"""Готовый эталон упражнения: верное движение других людей. Работает с первого повтора, пока личного образца ещё нет.

    python template.py            проверка на новых людях: обычное начало и начало с ошибкой

Пока образец собирается, повтор сравниваем с эталоном. Если он уверенно видит ошибку, подсказка звучит сразу, а повтор в образец не идёт.
Когда образец готов, решает модель из cause.py или cause_squat.py. План и результаты: plan_template.md.
"""
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from features import bend_at, describe, fit_usual

REFUSALS = 3      # после стольких отказов подряд берём повтор в образец как есть: у человека может быть своя посадка
GRID = {"arm": np.arange(5, 51, 5), "leg": np.arange(10, 76, 5)}      # при каких углах руки назад и сгиба колена запоминаем позу эталона
SHAPE = {"arm": ["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip", "ear", "nose"], "leg": ["ear", "shoulder", "hip", "knee", "ankle", "heel", "toe"]}


def resting(reps):
    """Углы в исходном положении. В приложении их запоминает тренер, пока человек стоит спокойно."""
    return np.array([np.median(rep["other"][:, :3], axis=1) for rep in reps])


class Template:
    """Те же числа, что у основной подсказки, только без вычитания личного образца. stand: углы считаем от исходного положения."""
    def __init__(self, stand=False, strength=0.1): self.stand, self.strength = stand, strength

    def numbers(self, data):
        X = np.array([describe(p, self.usual) for p in data["parts"]])
        return X - np.repeat(data["rest"], 3, axis=1) if self.stand else X

    def fit(self, data, use):
        from cause import even
        good = [i for i in use if data["wrong"][i] == 0]
        self.usual = fit_usual([data["reps"][i] | dict(other=data["reps"][i]["other"] - self.stand * data["rest"][i][:, None]) for i in good], data["people"][good])
        X, weight = self.numbers(data)[use], even(data["people"][use], data["kind"][use])
        self.scale = np.sqrt(np.average(X ** 2, axis=0, weights=weight)) + 1e-9
        self.line = LogisticRegression(C=self.strength, max_iter=5000).fit(X / self.scale, data["kind"][use], sample_weight=weight)
        return self

    def answers(self, data):
        chance = self.line.predict_proba(self.numbers(data) / self.scale)
        return self.line.classes_[chance.argmax(1)], chance.max(1)

    def settings(self):
        tidy = lambda a: np.round(np.asarray(a, float), 6).tolist()
        return dict(stand=self.stand, usual=tidy(self.usual), weights=tidy(self.line.coef_ / self.scale), bias=tidy(self.line.intercept_), refusals=REFUSALS)


def average_poses(data, body, source=None):
    """Средняя поза верных повторов при каждом угле, для рисунка. Начало отсчёта и длина спины как в site/hint/judge.js."""
    people = {}
    for i in np.flatnonzero(data["wrong"] == 0):
        if source and data["source"][i] != source: continue
        j = data["joints"][i]
        if body == "leg":
            zero, spine, main = j["ankle"][0], j["shoulder"][0] - j["hip"][0], bend_at(j["hip"], j["knee"], j["ankle"])
        else:
            zero, down = (j["hip"][0] + j["other_hip"][0]) / 2, j["elbow"] - j["shoulder"]
            spine, main = (j["shoulder"][0] + j["other_shoulder"][0]) / 2 - zero, -np.degrees(np.arctan2(down[:, 0], -down[:, 1]))
        top = main.argmax() + 1                                                   # путь туда
        if main.max() < GRID[body][-1] * 0.8: continue
        rising = np.maximum.accumulate(main[:top])
        flat = np.stack([(j[name][:top] - zero) / np.linalg.norm(spine) for name in SHAPE[body]], 1).reshape(top, -1)
        people.setdefault(data["people"][i], []).append([np.interp(GRID[body], rising, column) for column in flat.T])
    poses = np.median([np.median(p, axis=0) for p in people.values()], axis=0).reshape(len(SHAPE[body]), 2, -1).transpose(2, 0, 1)
    return dict(grid=GRID[body].tolist(), joints=SHAPE[body], poses=np.round(poses, 4).tolist())


# ---------- проверка ----------
def coach_stops(data, exercise):
    """Грубые пороги тренера: такой повтор и сейчас не засчитан, в образец он не попадёт."""
    limits = {"arm_back": lambda o, r: o[0].max() - r[0] > 12 or (o[1].max() > 40 and o[1].max() - r[1] > 20), "squat": lambda o, r: o[0].max() > 55 or o[2].max() - r[2] > 18}
    return np.array([limits[exercise](rep["other"], rest) for rep, rest in zip(data["reps"], data["rest"])])


def play(order, early, later, stops, template):
    """Повторы по порядку, как на странице. early: ошибка, которую видит эталон, later(повтор, образец): что говорит основная модель."""
    own, said, refused = [], [], 0
    for i in order:
        if len(own) >= 3: said.append((i, later(i, own), True)); continue
        said.append((i, early[i] if template else "", False))
        if stops[i] or (template and early[i] and refused < REFUSALS): refused += 1; continue
        own.append(i); refused = 0
    return said


def check(exercise, prepare, visible, sure, stand):
    from cause import CauseModel
    data, rows = prepare(), []
    index, stops, kind = np.arange(len(data["wrong"])), coach_stops(data, exercise), data["kind"]
    for person in np.unique(data["people"]):
        train, test = index[data["people"] != person], index[data["people"] == person]
        model, template = CauseModel().fit(data, train), Template(stand).fit(data, train)
        named = lambda answer, chance: answer if chance >= sure and answer in visible else ""
        early, plain = [named(*pair) for pair in zip(*template.answers(data))], np.array([describe(p, model.usual) for p in data["parts"]])

        def later(i, own):
            chance = model.line.predict_proba(((plain[i] - plain[own].mean(0)) / model.scale)[None])[0]
            return named(model.line.classes_[chance.argmax()], chance.max())
        for session in np.unique(data["session"][test]):
            here = test[data["session"][test] == session]
            good, bad = here[kind[here] == "correct"], here[kind[here] != "correct"]
            starts = {"обычное начало": [*good[:3], *bad, *good[3:]]}
            for error in visible:
                same = bad[kind[bad] == error]
                if exercise == "arm_back":                                           # ошибка в подходе записана один раз: повторяем её трижды, следующие берём из других подходов
                    same = [*np.repeat(same, 3), *test[(kind[test] == error) & (data["session"][test] != session)]]
                if len(same) >= 4: starts[error] = [*same, *good]
            for start, order in starts.items():
                for method in (False, True):
                    rows += [dict(case="обычное начало" if start == "обычное начало" else "первые три с ошибкой", method="эталон и образец" if method else "только образец", at=at, kind=kind[i], said=said, ready=ready)
                             for at, (i, said, ready) in enumerate(play(order, early, later, stops, method))]
    table = pd.DataFrame(rows)
    for (case, method), t in table.groupby(["case", "method"]):
        after, first = (t[t["at"] >= 3], t[t["at"] < 3])
        error, right = after.kind.isin(visible), after.said == after.kind
        value = 50 * (right[error].mean() + (after.said[~error] == "").mean())
        good = after[after.kind == "correct"]
        print(f"{exercise:9} {case:21} {method:16} главное {value:.1f}, названо {(after.said != '').sum()}, верно {right[error].sum()} из {error.sum()} ошибок, зря на верных {(good.said != '').sum()} из {len(good)};"
              f" в первых трёх названо верно {((first.said == first.kind) & (first.kind != 'correct')).sum()}, зря {((first.said != '') & (first.kind == 'correct')).sum()} из {len(first)}")


if __name__ == "__main__":
    import cause, cause_squat
    check("arm_back", cause.prepare, ["torso_forward", "bent_arm", "shrug", "torso_rotation"], cause.SURE, stand=False)
    check("squat", cause_squat.prepare, ["lean", "heels"], cause.SURE, stand=True)
