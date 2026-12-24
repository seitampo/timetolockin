"""Превращает один повтор в несколько понятных чисел. То же самое на JavaScript делает model.js.

Идея в двух шагах:
1. Сравниваем с обычным движением НА ТОЙ ЖЕ ГЛУБИНЕ. Чем глубже присед, тем сильнее наклон спины, это нормально.
   Поэтому смотрим не на сам наклон, а на то, насколько он больше обычного для этой глубины.
2. Сравниваем человека С НИМ САМИМ: вычитаем то же самое для его первых хороших повторов.
   Так уходят рост, длина бедра и наклон камеры.
"""
import numpy as np

# main: главный угол упражнения, он задаёт глубину. other: за какими углами следим.
EXERCISES = {
    "squat": dict(main="knee", other=["trunk", "shin"]),
    "seated": dict(main="extend", other=["trunk", "thigh"]),
    "raise": dict(main="leg", other=["trunk", "knee"]),
    "arm_side": dict(main="arm", other=["trunk", "elbow", "shrug", "head", "reach", "width"]),
    "arm_back": dict(main="arm_behind", other=["trunk", "elbow", "shrug", "head", "reach", "width"]),
}
PARTS = ["bottom", "there", "back"]           # крайняя точка, путь туда, путь обратно
LEVELS = [0.4, 0.5, 0.6, 0.7, 0.8]            # на каких долях движения сравниваем


def body_angles(joints):
    """joints: словарь сустав -> кадры x 2. x направлен вперёд (куда смотрит человек), y вверх. Углы в градусах."""
    slope = lambda a, b: np.degrees(np.arctan2((b - a)[:, 0], (b - a)[:, 1]))       # наклон отрезка от вертикали
    level = lambda a, b: np.degrees(np.arctan2((b - a)[:, 1], (b - a)[:, 0]))       # наклон отрезка от горизонтали
    if "other_shoulder" in joints:
        return arm_signals(joints, slope)
    hip, knee, ankle = joints["hip"], joints["knee"], joints["ankle"]
    bend = bend_at(hip, knee, ankle)
    return {"knee": bend, "extend": 180 - bend, "trunk": slope(hip, joints["shoulder"]), "shin": slope(ankle, knee),
            "thigh": level(hip, knee), "leg": level(hip, ankle)}


def bend_at(a, b, c):
    """Насколько согнут сустав b между a и c. 0 это прямая рука или нога."""
    u, v = a - b, c - b
    cos = (u * v).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-9)
    return 180 - np.degrees(np.arccos(np.clip(cos, -1, 1)))


def arm_signals(joints, slope):
    """Упражнения для плеча. Суставы рабочей стороны без приставки, другой стороны с other_.
    Для руки в сторону x направлен туда, куда идёт рука, для руки назад x направлен вперёд.
    Длины делим на длину спины (в процентах), чтобы не мешали рост и расстояние до камеры."""
    shoulder, elbow, wrist = joints["shoulder"], joints["elbow"], joints["wrist"]
    chest, pelvis = (shoulder + joints["other_shoulder"]) / 2, (joints["hip"] + joints["other_hip"]) / 2
    back = np.median(np.linalg.norm(chest - pelvis, axis=1)[:3]) / 100
    down = elbow - shoulder
    arm = np.degrees(np.arctan2(down[:, 0], -down[:, 1]))                           # 0 рука висит, 90 горизонтально
    return {"arm": arm, "arm_behind": -arm, "trunk": slope(pelvis, chest), "elbow": bend_at(shoulder, elbow, wrist),
            "shrug": (joints["ear"] - shoulder)[:, 1] / back,                       # от плеча до уха: меньше, если плечо поднято
            "head": slope(chest, joints["nose"]),
            "reach": np.linalg.norm(wrist - shoulder, axis=1) / back,               # короче, если рука ушла к камере или от неё
            "width": np.abs(shoulder - joints["other_shoulder"])[:, 0] / back}      # ширина плеч: меняется, если повернулся корпус


def make_rep(joints, exercise, rest=None):
    """Кривые одного повтора: progress от 0 до 1, главный угол и остальные углы."""
    angles = body_angles(joints)
    main = angles[EXERCISES[exercise]["main"]]
    rest = np.median(main[:3]) if rest is None else rest
    return {"progress": (main - rest) / (main.max() - rest), "main": main,
            "other": np.stack([angles[name] for name in EXERCISES[exercise]["other"]])}


def powers(main):
    """1, x, x², x³ для главного угла. Из них складывается кривая «обычного движения»."""
    x = np.asarray(main) / 100
    return np.stack([np.ones_like(x), x, x ** 2, x ** 3])


def crossing(progress, level, first):
    """Где движение проходит уровень level в первый раз (туда) или в последний (обратно). Возвращает дробный номер кадра."""
    above = np.flatnonzero(progress >= level)
    i = above[0] if first else above[-1]
    j = i - 1 if first else i + 1
    if j < 0 or j >= len(progress):
        return float(i)
    return i + (j - i) * (progress[i] - level) / (progress[i] - progress[j])


def split(rep):
    """Среднее каждой кривой в трёх частях повтора. Возвращает (углы x 3, степени главного угла x 3)."""
    curves = np.concatenate([rep["other"], powers(rep["main"])])
    frames = np.arange(len(rep["progress"]))
    at = lambda position: np.array([np.interp(position, frames, row) for row in curves])
    bottom = curves[:, rep["progress"] >= 0.9].mean(1)
    there = np.mean([at(crossing(rep["progress"], level, True)) for level in LEVELS], axis=0)
    back = np.mean([at(crossing(rep["progress"], level, False)) for level in LEVELS], axis=0)
    parts = np.stack([bottom, there, back], 1)
    count = len(rep["other"])
    return parts[:count], parts[count:]


def describe(parts, coef):
    """Шесть чисел: насколько каждый угол больше обычного для этой глубины в каждой из трёх частей повтора."""
    angles, main = parts
    return (angles - coef @ main).ravel()


def fit_usual(reps, people):
    """Учит «обычное движение» на правильных повторах. Каждый человек весит одинаково, сколько бы повторов он ни сделал."""
    people = np.asarray(people)
    main, other, weight = [], [], []
    for rep, person in zip(reps, people):
        inside = np.flatnonzero(rep["progress"] >= 0.25)
        inside = inside[np.linspace(0, len(inside) - 1, 40).round().astype(int)]
        main.append(rep["main"][inside]); other.append(rep["other"][:, inside])
        weight.append(np.full(40, 1 / (people == person).sum()))
    w = np.sqrt(np.concatenate(weight))
    basis = powers(np.concatenate(main)).T
    return np.linalg.lstsq(basis * w[:, None], np.concatenate(other, 1).T * w[:, None], rcond=None)[0].T
