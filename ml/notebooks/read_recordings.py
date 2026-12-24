"""Читает файлы со страницы съёмки (koleno_P01.json и другие) и режет их на повторы.

    from read_recordings import load_recordings
    reps = load_recordings("папка_с_файлами", "seated_knee_extension")

Повтор это словарь того же вида, что в блокноте knee_first_model.ipynb:
angle (101 число), duration, rise, back, person, а ещё label (какая ошибка),
points (101 кадр x 33 точки x [x, y, z, visibility]) и bad_share (доля кадров, где ногу плохо видно).
Проверить файлы: python read_recordings.py папка_с_файлами
"""
import json, pathlib, sys
import numpy as np

SIDE = {"left": dict(shoulder=11, hip=23, knee=25, ankle=27, foot=31),
        "right": dict(shoulder=12, hip=24, knee=26, ankle=28, foot=32)}
ANGLE = {"seated_knee_extension": ("hip", "knee", "ankle"), "straight_leg_raise": ("shoulder", "hip", "ankle"),
         "squat": ("hip", "knee", "ankle")}


def bend(points, exercise, leg, width, height):
    """На сколько градусов сустав согнут: 0 значит прямая линия. points: кадры x 33 x 4."""
    a, b, c = (points[:, SIDE[leg][name], :2] * [width, height] for name in ANGLE[exercise])
    u, v = a - b, c - b
    cos = (u * v).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-9)
    return 180 - np.degrees(np.arccos(np.clip(cos, -1, 1)))


def cut_take(take):
    """Одна запись (например, 10 повторов подряд) превращается в список повторов."""
    seen = [i for i, p in enumerate(take["points"]) if p is not None]      # кадры, где человека видно
    time = np.array(take["time"])[seen]
    points = np.array([take["points"][i] for i in seen], dtype=float).reshape(-1, 33, 4)
    joints = points[:, list(SIDE[take["leg"]].values())]
    bad = (joints[:, :, 3] < 0.5).any(1) | (joints[:, :, :2] < 0.04).any((1, 2)) | (joints[:, :, :2] > 0.96).any((1, 2))
    reps = []
    for rep in take["reps"]:
        inside = (time >= rep["start"]) & (time <= rep["end"])
        if inside.sum() < 8:
            continue
        duration = rep["end"] - rep["start"]
        grid = np.linspace(rep["start"], rep["end"], 101)
        flat = points[inside].reshape(inside.sum(), -1)
        even = np.stack([np.interp(grid, time[inside], column) for column in flat.T], axis=1).reshape(101, 33, 4)
        angle = bend(even, take["exercise"], take["leg"], take["width"], take["height"])
        moved = np.abs(angle - angle[0])
        top = np.flatnonzero(moved >= 0.9 * moved.max())                   # где нога почти в крайнем положении
        reps.append(dict(angle=angle, points=even, duration=duration, rise=max(top[0], 1) / 100 * duration,
                         back=max(100 - top[-1], 1) / 100 * duration, person=take["person"], leg=take["leg"],
                         label=take["label"], take=take["id"], bad_share=float(bad[inside].mean())))
    return reps


def load_recordings(folder, exercise):
    takes = {}
    for path in sorted(pathlib.Path(folder).glob("koleno_*.json")):
        for take in json.loads(path.read_text(encoding="utf-8"))["takes"]:
            takes[take["id"]] = take                                       # один файл скачали дважды: считаем один раз
    return [rep for take in takes.values() if take["exercise"] == exercise for rep in cut_take(take)]


if __name__ == "__main__":
    for exercise in ANGLE:
        reps = load_recordings(sys.argv[1], exercise)
        if reps:
            print(f"{exercise}: повторов {len(reps)}, людей {len({r['person'] for r in reps})}")
            for label in sorted({r["label"] for r in reps}):
                some = [r for r in reps if r["label"] == label]
                print(f"  {label}: {len(some)}, амплитуда {np.median([np.ptp(r['angle']) for r in some]):.0f}°, "
                      f"длительность {np.median([r['duration'] for r in some]):.1f} с, плохо видно {100 * np.mean([r['bad_share'] for r in some]):.0f}%")
