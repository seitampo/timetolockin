"""Точная подсказка: модель называет одну ошибку в упражнении «Рука назад» или молчит, если не уверена.

    python cause.py            проверка: каждый из пяти человек по очереди не участвует в обучении
    python cause.py export     обучить на всех и записать site/hint/cause-model.js для пробной страницы

Числа те же, что у основной модели (features.py): отличие от обычного движения и от личного образца. Разница в вопросе.
Основная модель спрашивает «похоже ли на ошибку», а причину угадывает по самому большому слагаемому. Здесь обучение сразу
на названиях, и «повтор верный» это тоже один из ответов. План и результаты: plan_cause.md.
"""
import json, pathlib, sys
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from datasets import load
from features import EXERCISES, describe, fit_usual, make_rep, split
from model import FIRST, compare_with_self, own_reps
from template import Template, average_poses, resting

EXERCISE = "arm_back"
SURE = 0.5                         # называем причину, только если она вероятнее всех остальных ответов вместе
STRENGTH = 0.1
KEYS = {"torso_forward": "lean_forward", "bent_arm": "elbow_bend", "shrug": "shrug", "arm_to_side": "reach", "torso_rotation": "turn"}   # как ошибка названа в приложении
SILENT = {"arm_to_side"}           # сбоку камера почти не видит, что рука ушла вбок: такую догадку вслух не говорим (решили после первой проверки)
OUT = pathlib.Path(__file__).parent.parent / "site" / "hint" / "cause-model.js"


def prepare(samples=FIRST):
    """Только съёмки, где рабочая рука ближе к камере: иначе игра просит развернуться."""
    raw = [r for r in load(EXERCISE) if r["source"] != "REHAB26" or int(r["session"].split("-")[1]) <= 20]
    raw = [r for r in raw if r["kind"] == "correct" or r["kind"] in KEYS]
    reps, wrong = [make_rep(r["joints"], EXERCISE) for r in raw], np.array([r["wrong"] for r in raw])
    own = own_reps(wrong, np.array([r.get("session", r["person"]) for r in raw]))
    return dict(reps=reps, parts=[split(r) for r in reps], wrong=wrong, own=[o[:samples] for o in own], rest=resting(reps), joints=[r["joints"] for r in raw],
                session=np.array([r.get("session", r["person"]) for r in raw]),
                kind=np.array([r["kind"] for r in raw]), people=np.array([r["person"] for r in raw]))


def even(people, kind):
    """Каждый человек и каждый ответ весят одинаково."""
    weight = np.array([1 / ((people == p) & (kind == k)).sum() for p, k in zip(people, kind)])
    return weight / weight.mean()


class CauseModel:
    def fit(self, data, use):
        good = [i for i in use if data["wrong"][i] == 0]
        self.usual = fit_usual([data["reps"][i] for i in good], data["people"][good])
        use = np.array([i for i in use if len(data["own"][i])])
        X, kind, weight = self.numbers(data)[use], data["kind"][use], even(data["people"][use], data["kind"][use])
        self.scale = np.sqrt(np.average(X ** 2, axis=0, weights=weight))
        self.line = LogisticRegression(C=STRENGTH, max_iter=5000).fit(X / self.scale, kind, sample_weight=weight)
        return self

    def numbers(self, data):
        return compare_with_self(np.array([describe(p, self.usual) for p in data["parts"]]), data["own"])

    def answer(self, data, use):
        chance = self.line.predict_proba(self.numbers(data)[use] / self.scale)
        return pd.DataFrame(dict(rep=use, person=data["people"][use], kind=data["kind"][use],
                                 answer=self.line.classes_[chance.argmax(1)], chance=chance.max(1)))


def can_say(table):
    return ~table.answer.isin({"correct"} | SILENT)


def check(samples=FIRST):
    """Ответы на повторах каждого человека, когда его самого в обучении нет."""
    data = prepare(samples)
    index, ready, rows = np.arange(len(data["wrong"])), np.array([len(o) > 0 for o in data["own"]]), []
    for person in np.unique(data["people"]):
        model = CauseModel().fit(data, index[data["people"] != person])
        rows.append(model.answer(data, index[ready & (data["people"] == person)]))
    table = pd.concat(rows, ignore_index=True)
    return table.assign(named=can_say(table) & (table.chance >= SURE))


def report(table):
    bad, good = table[table.kind != "correct"], table[table.kind == "correct"]
    right = bad.named & (bad.answer == bad.kind)
    print(f"Названо {table.named.sum()}, верно {right.sum()} ({right.sum() / table.named.sum():.0%}). Всего ошибок {len(bad)}, зря на верных повторах {good.named.sum()} из {len(good)}")
    print("  по людям (верно/названо):", ", ".join(f"{(g.named & (g.answer == g.kind)).sum()}/{g.named.sum()}" for _, g in table.groupby("person")))
    for kind, g in bad.groupby("kind"):
        print(f"  {kind:15} верно {(g.named & (g.answer == g.kind)).sum():2}, другая причина {(g.named & (g.answer != g.kind)).sum():2}, промолчала {(~g.named).sum():2} из {len(g)}")


def settings(model):
    tidy = lambda a: np.round(np.asarray(a, float), 6).tolist()
    # classes: ошибки, как они названы в приложении, null это «повтор верный». silent: о чём модель догадывается, но не говорит
    return dict(main=EXERCISES[EXERCISE]["main"], other=EXERCISES[EXERCISE]["other"], usual=tidy(model.usual), classes=[KEYS.get(c) for c in model.line.classes_],
                weights=tidy(model.line.coef_ / model.scale), bias=tidy(model.line.intercept_), silent=[KEYS[c] for c in sorted(SILENT)], limit=SURE, samples=FIRST,
                calm=True)      # «верно» вероятнее всего, но уверенности нет: ошибки не видно, и пугать «движение отличается» не надо


def export():
    data = prepare()
    model = CauseModel().fit(data, np.arange(len(data["wrong"])))
    ready = settings(model) | dict(template=Template().fit(data, np.arange(len(data["wrong"]))).settings() | average_poses(data, "arm"))
    OUT.write_text("// Собирает ml/cause.py, руками не меняем. Обучено на REHAB26 (CC BY-NC 4.0): 5 человек, рука назад, рабочая рука к камере.\n"
                   f"export const CAUSE = {json.dumps(ready, ensure_ascii=False)};\n", encoding="utf-8")
    print(f"Готово: {OUT.name}, повторов {len(data['wrong'])}")


if __name__ == "__main__":
    if "export" in sys.argv:
        export()
    else:
        for samples in (3, 1):
            print(f"\nОбразец: {samples} повтор(а)")
            report(check(samples))
