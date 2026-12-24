"""Проверяет ГОТОВУЮ модель из weights.json на людях, которых она никогда не видела. Ничего не обучает.

    python check.py               свои записи из папки recordings (запускать до того, как обучать на них)
    python check.py execheck      приседания из набора ExeCheck
    python check.py rehab26       приседания из набора REHAB26, снятые обычной камерой сбоку
    python check.py rehab26 --one-sample    образец только из первого подхода, хотя человек потом повернулся
    python check.py recordings seated
"""
import json, sys
import numpy as np
import datasets
from evaluate import LEFT_TO_RULES, AppRules, accuracy
from features import describe, make_rep, split
from model import compare_with_self, own_reps


def check(source, exercise):
    ready = json.loads((datasets.HERE / "weights.json").read_text(encoding="utf-8")).get(exercise)
    raw = [r for r in getattr(datasets, source)() if r["exercise"] == exercise and r["kind"] not in LEFT_TO_RULES]
    if not ready or len({r["wrong"] for r in raw}) < 2:
        sys.exit("Нужны готовая модель для этого упражнения и записи с верными и неверными повторами.")
    wrong, people = np.array([r["wrong"] for r in raw]), np.array([r["person"] for r in raw])
    sessions = people if "--one-sample" in sys.argv else np.array([r.get("session", r["person"]) for r in raw])
    reps, own = [make_rep(r["joints"], exercise) for r in raw], own_reps(wrong, sessions)      # образец свой для каждого подхода
    numbers = compare_with_self(np.array([describe(split(r), np.array(ready["usual"])) for r in reps]), own)
    score = numbers @ ready["weights"] + ready["bias"]
    judged = np.array([len(o) > 0 for o in own])                    # первый хороший повтор человека служит образцом
    answers = {"Модель: совет": score >= ready["limit"], "Модель: уверена": score >= ready["sure"]}
    if exercise == "squat":
        rules = AppRules().score(dict(reps=reps), range(len(reps))) > 0
        answers |= {"Правила из приложения": rules, "Правила или совет модели": rules | answers["Модель: совет"]}
    kinds = np.array([r["kind"] for r in raw])
    good, bad = judged & (wrong == 0), judged & (wrong == 1)
    print(f"Людей {len(set(people))}, верных повторов {good.sum()}, неверных {bad.sum()}")
    for name, answer in answers.items():
        print(f"{name:26} зря ругает {answer[good].sum()} из {good.sum()}, поймано {answer[bad].sum()} из {bad.sum()}, "
              f"точность {100 * accuracy(wrong[judged], answer[judged]):.0f}%")
    if len(set(kinds[bad])) > 1:
        for kind in sorted(set(kinds[bad])):
            print(f"  {kind}: " + ", ".join(f"{name.lower()} {answer[bad & (kinds == kind)].sum()}" for name, answer in answers.items())
                  + f" из {(bad & (kinds == kind)).sum()}")


if __name__ == "__main__":
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    check(names[0] if names else "recordings", names[1] if len(names) > 1 else "squat")
