"""Обучает модель на всех людях и сохраняет её для приложения в файл site/js/knee-model.js.

    python export.py            приседание
    python export.py arm_side   рука в сторону; arm_back рука назад
    python export.py seated     разгибание сидя, когда появятся свои записи (модель добавится к уже готовым)
"""
import json, pathlib, sys
import numpy as np
from evaluate import METHODS, choose, prepare
from features import EXERCISES, LEVELS, PARTS
from model import FIRST

HERE = pathlib.Path(__file__).parent
SURE = {"squat": 0.75, "arm_side": 0.7, "arm_back": 0.7}      # с такой оценки модель уверена в ошибке. Временные числа: уточнить на своих записях
WEIGHTS, OUT = HERE / "weights.json", HERE.parent / "site" / "js" / "knee-model.js"


def train(exercise):
    data = prepare(exercise)
    use = np.array([i for i, own in enumerate(data["own"]) if len(own)])
    make, middle, strict = choose(METHODS["Наша модель"], data, use)
    model = make().fit(data, use)
    odds = lambda p: float(np.log(p / (1 - p)))                      # порог сразу для суммы, без лишней функции в приложении
    round_all = lambda a: np.round(np.asarray(a, float), 6).tolist()
    return dict(other=EXERCISES[exercise]["other"], main=EXERCISES[exercise]["main"], usual=round_all(model.coef),
                weights=round_all(model.line.coef_[0] / model.scale), bias=round(float(model.line.intercept_[0]), 6),
                limit=round(odds(strict), 4), sure=round(odds(SURE.get(exercise, 0.75)), 4), people=len(set(data["people"])), reps=int(data["asked"].sum()))


if __name__ == "__main__":
    exercise = sys.argv[1] if len(sys.argv) > 1 else "squat"
    weights = json.loads(WEIGHTS.read_text(encoding="utf-8")) if WEIGHTS.exists() else {}
    weights[exercise] = train(exercise)
    WEIGHTS.write_text(json.dumps(weights, ensure_ascii=False, indent=1), encoding="utf-8")
    settings = dict(levels=LEVELS, parts=PARTS, first=FIRST, exercises=weights)
    code = (HERE / "model.js").read_text(encoding="utf-8")
    OUT.write_text(code.replace("/*WEIGHTS*/{}", json.dumps(settings, ensure_ascii=False)), encoding="utf-8")
    print(f"Готово: {OUT.name}, {exercise}, людей {weights[exercise]['people']}, повторов {weights[exercise]['reps']}")
