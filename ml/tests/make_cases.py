"""Готовит примеры для сверки: по 40 настоящих повторов каждого упражнения и ответы модели на Python."""
import json, pathlib, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
from datasets import load
from features import describe, make_rep, split

weights = json.loads((pathlib.Path(__file__).parent.parent / "weights.json").read_text(encoding="utf-8"))
cases = {}
for exercise, model in weights.items():
    reps = [r for r in load(exercise) if not r["wrong"]]
    cases[exercise] = []
    for i in np.linspace(0, len(reps) - 1, 40).round().astype(int):
        joints, face = reps[i]["joints"], 1 if i % 2 else -1            # половину повторов отражаем, чтобы проверить оба направления
        rep = make_rep(joints, exercise)
        points = [{name: {"x": float(xy[f][0]) * face, "y": -float(xy[f][1])} for name, xy in joints.items()} for f in range(len(rep["main"]))]
        cases[exercise].append(dict(points=points, face=face, rest=float(np.median(rep["main"][:3])),
                                    numbers=describe(split(rep), np.array(model["usual"])).tolist()))
pathlib.Path(__file__).with_name("cases.json").write_text(json.dumps(cases))
