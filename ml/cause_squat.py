"""Точная подсказка для приседания: «наклонился вперёд», «оторвал пятки» или молчание. Устроена как cause.py.

    python cause_squat.py            проверка: каждый человек по очереди не участвует в обучении
    python cause_squat.py export     обучить на всех и записать site/hint/cause-model-squat.js для пробной страницы

Планку из plan_cause_squat.md модель не прошла, поэтому это только проба, в играх её нет.
Файлы двух наборов в репозиторий не кладём: squat6err (zenodo 24918574) и squat_cam (zenodo 19550070), оба CC BY 4.0, должны лежать в data/new.
"""
import json, pathlib, sys
import numpy as np, pandas as pd
from cause import SURE, CauseModel
from datasets import DATA, load
from features import EXERCISES, body_angles, split
from model import FIRST, own_reps
from template import Template, average_poses, resting

CAP = 75                                      # глубже игра не просит: кадры глубже убираем
WHOLE = set("AJKLMNORS")                      # люди squat6err, у которых точки не сломаны
KINDS = {"correct": "correct", "forward_lean": "lean", "lean_forward": "lean", "heel_lift": "heels", "knees_forward": "knee",
         "knee_valgus": "other", "knee_varus": "other", "knees_inside": "other", "torso_to_side": "other"}      # остальное (темп, глубина) не учим
KEYS = {"lean": "lean_forward", "heels": "heels_up", "knee": "knee_forward", "other": "other"}                    # как ошибка названа в приложении
SILENT = {"knee", "other"}                    # про колено промахов больше всего, а колени внутрь и наклон вбок сбоку не видно
OTHER = [*EXERCISES["squat"]["other"], "foot"]
OUT = pathlib.Path(__file__).parent.parent / "site" / "hint" / "cause-model-squat.js"


def films(name):
    table, points = pd.read_csv(DATA / "new" / f"{name}.csv"), np.load(DATA / "new" / f"{name}.npz")
    return table, points["xyz" if "xyz" in points else "xyzv"].astype(float), points


def six_errors():
    """Точки в 3D смотрим сбоку, правую ногу. Повторы со сломанным скелетом пропускаем: кости не должны менять длину."""
    table, xyz, file = films("squat6err")
    at, vary = {name: i for i, name in enumerate(file["joints"])}, lambda a, b: np.std(d := np.linalg.norm(a - b, axis=1)) / np.mean(d)
    table = table[table.person.isin(WHOLE)].assign(late=lambda t: t.label != "correct").sort_values(["person", "late", "recording", "rep"])      # образец впереди
    for rep in table.itertuples():
        p = {name: xyz[rep.start:rep.start + rep.len, i] for name, i in at.items()}
        forward = np.median(sum(p[s + "BigToe"] - p[s + "Heel"] for s in "RL"), 0) * [1, 0, 1]
        side = lambda name: np.c_[p[name] @ forward / np.linalg.norm(forward), p[name][:, 1]]
        joints = {name: side("R" + name.title()) for name in ("shoulder", "hip", "knee", "ankle", "heel")} | {"toe": side("RBigToe")}
        knee, bones = body_angles(joints)["knee"], [("Neck", "Hip")] + [(s + a, s + b) for s in "RL" for a, b in (("Hip", "Knee"), ("Knee", "Ankle"))]
        if (p["Neck"][:, 1] > p["Hip"][:, 1]).mean() < 0.95 or max(vary(p[a], p[b]) for a, b in bones) >= 0.12 or np.ptp(knee) <= 25 or np.median(knee[:3]) >= 40:
            continue
        yield dict(joints=joints, kind=rep.label, person="six" + rep.person, source="squat6err")


def camera():
    """Обычная камера сбоку, MediaPipe: 28 человек, почти все повторы верные. Отсюда модель знает, как дрожит стопа."""
    table, xyzv, _ = films("squat_cam")
    table = table[(table.source == "zenodo19550070") & table.label.isin(["correct", "lean_forward"])].sort_values(["person", "wrong", "file"])
    for rep in table.itertuples():
        points = xyzv[rep.start:rep.start + rep.len]
        near = int(points[:, 26, 3].mean() > points[:, 25, 3].mean())
        point = lambda i: points[:, i + near, :2] * [16 / 9, -1]
        face = np.sign((point(31) - point(29))[:, 0].mean())
        if len(points) >= 12 and np.isfinite(points).all():
            yield dict(joints={name: point(i) * [face, 1] for name, i in dict(ear=7, shoulder=11, hip=23, knee=25, ankle=27, heel=29, toe=31).items()},
                       kind=rep.label, person="cam" + rep.person, source="camera")


def make_squat(joints):
    angles = body_angles(joints)
    lift = joints["heel"] - joints["toe"] if "heel" in joints else np.tile([1.0, 0.0], (len(angles["knee"]), 1))      # в REHAB26 стопы нет: считаем, что она стоит
    curves = np.stack([angles["trunk"], angles["shin"], np.degrees(np.arctan2(lift[:, 1], np.abs(lift[:, 0]) + 1e-9))])
    main, rest = angles["knee"], np.median(angles["knee"][:3])
    if (main <= CAP).sum() >= 12:
        main, curves = main[main <= CAP], curves[:, main <= CAP]
    return dict(progress=(main - rest) / (main.max() - rest), main=main, other=curves)


def prepare():
    raw = [*six_errors(), *(r for r in load("squat") if r["source"] == "REHAB26"), *camera()]
    raw = [r for r in raw if r["kind"] in KINDS]
    reps, kind = [make_squat(r["joints"]) for r in raw], np.array([KINDS[r["kind"]] for r in raw])
    wrong = (kind != "correct").astype(int)
    return dict(reps=reps, parts=[split(r) for r in reps], wrong=wrong, kind=kind, rest=resting(reps), joints=[r["joints"] for r in raw], session=np.array([r.get("session", r["person"]) for r in raw]),
                people=np.array([r["person"] for r in raw]),
                source=np.array([r["source"] for r in raw]), own=own_reps(wrong, np.array([r.get("session", r["person"]) for r in raw])))


def check():
    data, rows = prepare(), []
    index, ready = np.arange(len(data["wrong"])), np.array([len(o) > 0 for o in data["own"]])
    for person in np.unique(data["people"]):
        test = index[ready & (data["people"] == person)]
        rows.append(CauseModel().fit(data, index[data["people"] != person]).answer(data, test).assign(source=data["source"][test]))
    table = pd.concat(rows, ignore_index=True)
    table["named"] = ~table.answer.isin({"correct"} | SILENT) & (table.chance >= SURE)
    right = table.named & (table.answer == table.kind)
    print(f"Названо {table.named.sum()}, верно {right.sum()} ({right.sum() / table.named.sum():.0%})")
    print(table.assign(right=right).groupby(["source", "kind"])[["named", "right"]].sum().join(table.groupby(["source", "kind"]).size().rename("reps")))


def export():
    data = prepare()
    model, tidy = CauseModel().fit(data, np.arange(len(data["wrong"]))), lambda a: np.round(np.asarray(a, float), 6).tolist()
    settings = dict(main="knee", other=OTHER, usual=tidy(model.usual), classes=[KEYS.get(c) for c in model.line.classes_], weights=tidy(model.line.coef_ / model.scale),
                    bias=tidy(model.line.intercept_), silent=[KEYS[c] for c in sorted(SILENT)], limit=SURE, samples=FIRST,
                    template=Template(stand=True).fit(data, np.arange(len(data["wrong"]))).settings() | average_poses(data, "leg", "camera"))
    OUT.write_text("// Собирает ml/cause_squat.py, руками не меняем. Обучено на squat6err и приседаниях с камеры (CC BY 4.0) и на REHAB26 (CC BY-NC 4.0).\n"
                   f"export const CAUSE_SQUAT = {json.dumps(settings, ensure_ascii=False)};\n", encoding="utf-8")
    print(f"Готово: {OUT.name}, повторов {len(data['wrong'])}")


if __name__ == "__main__":
    export() if "export" in sys.argv else check()
