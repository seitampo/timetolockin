"""Читает все наборы и приводит их к одному виду.

Повтор это словарь: joints (сустав -> кадры x 2, x вперёд, y вверх), wrong (0 или 1), kind (какая ошибка),
person, source, exercise. Если человек подходил к камере несколько раз, session различает подходы. Свои записи со страницы съёмки (koleno_P01.json) кладём в папку recordings,
они читаются вместе с остальными, ничего менять не нужно.
"""
import glob, hashlib, io, json, os, pathlib, pickle, re, time, urllib.request, zipfile
import numpy as np, pandas as pd
from features import body_angles

HERE = pathlib.Path(__file__).parent
DATA = HERE / "data"
REHAB = "https://codeload.github.com/YattaHab/REHAB24-6-Standardized-Training-Data/zip/71b31a8853f9d9b5568d88484b4e3263ddc5da03"
UIPRMD = "https://huggingface.co/datasets/JiaHuang01/UI-PRMD/resolve/main/"
ZENODO = "https://zenodo.org/records/18859797/files/"
SOURCES = {  # папка -> (адрес, какие файлы достать из архива)
    "rehab24-6": (REHAB, "(Segmentation|_squat_).*csv$"),
    "ui-prmd/ok": (UIPRMD + "Segmented%20Movements.zip", "Vicon/Positions/m01"),
    "ui-prmd/wrong": (UIPRMD + "Incorrect%20Segmented%20Movements.zip", "Vicon/Positions/m01"),
    **{f"squat-camera/{name}": (ZENODO + name + ".zip?download=1", "csv$") for name in ("00_Standard", "01_Err_Shallow", "02_Err_GoodMorning")},
}
NAMES = ["shoulder", "hip", "knee", "ankle"]


FILES = {  # сами файлы целиком: куда положить -> (адрес, контрольная сумма md5 со страницы набора)
    "rehab26/Segmentation.csv": ("https://zenodo.org/records/23018128/files/Segmentation.csv?download=1", "3d1cf6b552f60ef03eb8f5db977c139f"),
    "rehab26/mediapipe.zip": ("https://zenodo.org/records/23018128/files/jointSequences-mediapipe.zip?download=1", "303ba8e1c236ee52dac7c0b8ac23789f"),
}


def fetch(url, target, tries=5):
    """Скачивает файл. Если связь оборвалась, продолжает с того же места."""
    target.parent.mkdir(parents=True, exist_ok=True)
    part, shown = target.with_name(target.name + ".part"), 0
    for attempt in range(tries):
        have = part.stat().st_size if part.exists() else 0
        try:
            ask = urllib.request.Request(url, headers={"Range": f"bytes={have}-"} if have else {})
            with urllib.request.urlopen(ask, timeout=60) as answer, open(part, "ab" if answer.status == 206 else "wb") as file:
                while block := answer.read(1 << 20):
                    file.write(block)
                    if file.tell() >> 20 >= shown + 50:
                        shown = file.tell() >> 20
                        print(f"  {shown} МБ")
                left = answer.length
            if left:
                raise OSError("файл пришёл не целиком")
            part.replace(target)
            return
        except OSError as error:                                                   # сюда же попадают ошибки сайта и обрыв связи
            if getattr(error, "code", 0) == 416:                                   # продолжать нечего: начинаем заново
                part.unlink()
            if attempt == tries - 1:
                raise SystemExit(f"Не скачалось: {url}\n{error}\nЗапусти ещё раз, скачивание продолжится.")
            time.sleep(5)


def download():
    for name, (url, md5) in FILES.items():
        if (DATA / name).exists():
            continue
        print("Скачиваю", name)
        fetch(url, DATA / name)
        with open(DATA / name, "rb") as file:
            same = hashlib.file_digest(file, "md5").hexdigest() == md5
        if not same:
            (DATA / name).unlink()
            raise SystemExit(f"{name}: файл повреждён, запусти ещё раз.")
    for folder, (url, pattern) in SOURCES.items():
        target = DATA / folder
        if target.exists():
            continue
        print("Скачиваю", folder)
        packed, fresh = DATA / "download.zip", target.with_name(target.name + ".new")
        fetch(url, packed)
        with zipfile.ZipFile(packed) as archive:
            for name in archive.namelist():
                if re.search(pattern, name):
                    archive.extract(name, fresh)
        fresh.rename(target)
        packed.unlink()


def find(folder, ending):
    return sorted(glob.glob(str(DATA / folder / "**" / ending), recursive=True))


def rehab():
    """REHAB24-6: 9 человек, приседания, верно или неверно. Захват движения, 3D. Лицензия CC BY-NC 4.0."""
    info = pd.read_csv(find("rehab24-6", "Segmentation.csv")[0], sep=";").set_index(["video_id", "repetition_number"])
    table = pd.read_csv(find("rehab24-6", "rehab246_squat*.csv")[0])
    for key, rep in table.groupby(["subject_id", "repetition"]):
        if info.loc[key].mocap_erroneous:
            continue
        point = lambda name: rep[[f"{name}_{axis}" for axis in "XYZ"]].values
        middle = lambda name: (point("Left" + name) + point("Right" + name)) / 2
        across = (point("LeftShoulder") - point("RightShoulder")).mean(0) * [1, 0, 1]
        forward = np.cross(across / np.linalg.norm(across), [0, 1, 0])
        joints = {name: np.c_[middle(name.title()) @ forward, middle(name.title())[:, 1]] for name in NAMES}
        ok = bool(rep.is_correct.iloc[0])
        yield dict(joints=joints, wrong=int(not ok), kind="correct" if ok else "wrong", person=f"rehab{info.loc[key].person_id}",
                   source="REHAB24-6", exercise="squat")


def ui_prmd():
    """UI-PRMD: 10 человек, по 10 правильных и 10 неправильных приседаний. Захват движения, 39 меток. Лицензия PDDL."""
    marker = {name: i for i, name in enumerate(
        "LFHD RFHD LBHD RBHD C7 T10 CLAV STRN RBAK LSHO LUPA LELB LFRM LWRA LWRB LFIN RSHO RUPA RELB RFRM RWRA RWRB RFIN "
        "LASI RASI LPSI RPSI LTHI LKNE LTIB LANK LHEE LTOE RTHI RKNE RTIB RANK RHEE RTOE".split())}
    for wrong, folder in enumerate(["ui-prmd/ok", "ui-prmd/wrong"]):
        for path in find(folder, "Vicon/Positions/m01_*.txt"):
            points = np.loadtxt(path, delimiter=",")
            points = points.reshape(len(points), 39, 3)[::3]                       # 100 кадров в секунду -> 33
            middle = lambda *names: np.mean([points[:, marker[name]] for name in names], axis=0)
            forward = (middle("LTOE", "RTOE") - middle("LHEE", "RHEE")).mean(0) * [1, 1, 0]
            forward /= np.linalg.norm(forward)
            body = {"shoulder": middle("LSHO", "RSHO"), "hip": middle("LASI", "RASI", "LPSI", "RPSI") - [0, 0, 80],   # сустав ниже меток на поясе
                    "knee": middle("LKNE", "RKNE"), "ankle": middle("LANK", "RANK")}
            person = re.search(r"_s(\d+)_", os.path.basename(path))[1]
            yield dict(joints={name: np.c_[p @ forward, p[:, 2]] for name, p in body.items()}, wrong=wrong,
                       kind="wrong" if wrong else "correct", person=f"ui{person}", source="UI-PRMD", exercise="squat")


def squat_camera():
    """Приседания с обычной камеры, точки MediaPipe, 17 человек. Лицензия CC BY 4.0."""
    seen = set()
    for path in find("squat-camera", "*.csv"):
        name = re.match(r"(p\d+)_(Standard|Shallow|GM)_", os.path.basename(path))
        code = hashlib.md5(pathlib.Path(path).read_bytes()).hexdigest()
        if not name or code in seen:                                               # архивы частично повторяют друг друга
            continue
        seen.add(code)
        table = pd.read_csv(path)
        side = 0 if table.v_25.mean() > table.v_26.mean() else 1                   # нога, которую камера видит лучше
        point = lambda i: np.c_[table[f"x_{i + side}"] * 16 / 9, -table[f"y_{i + side}"]]
        face = np.sign((point(31) - point(29))[:, 0].mean())
        kind = {"Standard": "correct", "Shallow": "short", "GM": "lean_forward"}[name[2]]
        yield dict(joints={joint: point(i) * [face, 1] for joint, i in zip(NAMES, (11, 23, 25, 27))}, wrong=int(kind != "correct"),
                   kind=kind, person=f"camera{name[1]}", source="Камера", exercise="squat")


class OnlyLists(pickle.Unpickler):
    """Файл с подписями чужой, поэтому читаем из него только списки и строки, запустить код он не сможет."""
    def find_class(self, module, name): raise pickle.UnpicklingError(f"В файле есть лишнее: {module}.{name}")


def execheck():
    """ExeCheck: 7 человек, по 5 верных и 5 неверных приседаний, Azure Kinect. Ошибка: колени сведены внутрь.
    Лицензия не указана, поэтому не обучаем на нём, а только проверяем готовую модель (check.py).
    Скачивается вручную: ссылка processed dataset на github.com/EvenGu/ExeChecker, папку xsub_v6 положить в data/execheck."""
    joint = {"shoulder": (4, 7), "hip": (10, 13), "knee": (11, 14), "ankle": (12, 15)}
    reps = []
    for part in ("train", "val"):
        folder = DATA / "execheck" / "xsub_v6"
        with open(folder / f"seg_label_{part}.pkl", "rb") as file:
            names, _ = OnlyLists(file).load()
        reps += zip(names, np.load(folder / f"seg_data_joint_{part}.npy", mmap_mode="r"))
    reps = [(*name.split("-"), points) for name, points in reps]
    for person, exercise, label, _, points in sorted(reps, key=lambda r: (r[0], r[2] != "correct", r[3])):
        if exercise != "squat" or person.startswith("m"):                          # m это зеркальные копии тех же людей
            continue
        points = np.array(points[..., 0], float).transpose(1, 2, 0)                # кадры x суставы x 3, y вниз
        points = points[np.abs(points).sum((1, 2)) > 0]                            # конец дополнен нулями
        middle = {name: points[:, pair].mean(1) for name, pair in joint.items()}
        across = (points[:, 10] - points[:, 13]).mean(0) * [1, 0, 1]
        forward = np.cross(across / np.linalg.norm(across), [0, 1, 0])
        forward *= -np.sign(forward[2])                                            # все стоят лицом к камере
        yield dict(joints={name: np.c_[p @ forward, -p[:, 1]] for name, p in middle.items()}, wrong=int(label != "correct"),
                   kind="correct" if label == "correct" else "wrong", person=f"exe{person}", source="ExeCheck", exercise="squat")


ARM_POINTS = {"shoulder": 11, "elbow": 13, "wrist": 15, "hip": 23, "ear": 7}       # левая сторона, правая на единицу больше


def arm_joints(points, side, size, exercise):
    """Суставы для упражнений на плечо из 33 точек. side: 0 рабочая рука левая, 1 правая. Куда направлен x, написано в features.py."""
    point = lambda i: points[:, i, :2] * [size[0], -size[1]]
    joints = {name: point(i + side) for name, i in ARM_POINTS.items()} | {f"other_{name}": point(ARM_POINTS[name] + 1 - side) for name in ("shoulder", "hip", "ear")}
    joints["nose"] = point(0)
    if exercise == "arm_side":
        face = np.sign((joints["shoulder"] - joints["other_shoulder"])[:, 0].mean())
    else:
        face = np.sign((point(31) - point(29) + point(32) - point(30))[:, 0].mean())
    return {name: xy * [face, 1] for name, xy in joints.items()}


def rehab26():
    """REHAB26: 5 человек, обычная камера, 33 точки MediaPipe. Лицензия CC BY-NC 4.0.
    Приседания и руку назад берём с камеры сбоку, руку в сторону спереди."""
    exercises = {1: "arm_side", 6: "squat", 7: "arm_back"}
    kinds = {"ERR_KNEES_FORWARD": "knees_forward", "ERR_LIFTED_HEELS": "lifted_heels", "ERR_KNEES_INSIDE": "knees_inside",
             "ERR_TORSO_TO_SIDE": "torso_to_side", "ERR_SHALLOW_SQUAT": "short", "ERR_LOW_ABDUCTION": "short", "ERR_BENT_ARM": "bent_arm",
             "ERR_ELEVATED_SHOULDER": "shrug", "ERR_ARM_FORWARD": "arm_forward", "ERR_HEAD_TO_SIDE": "head_to_side", "ERR_ARM_TO_SIDE": "arm_to_side",
             "ERR_TORSO_FORWARD": "torso_forward", "ERR_TORSO_ROTATION": "torso_rotation"}
    folder = DATA / "rehab26"
    info = pd.read_csv(folder / "Segmentation.csv", sep=";").sort_values(["exercise_id", "person", "first_frame"])
    archive, films = zipfile.ZipFile(folder / "mediapipe.zip"), {}
    names = {name.split("/")[-1]: name for name in archive.namelist()}
    for rep in info.itertuples():
        exercise = exercises[rep.exercise_id]
        turned = {1: rep.person_orientation, 2: abs(45 - rep.person_orientation), 3: 90 - rep.person_orientation}   # 0 лицом к камере, 90 боком
        camera = (min if exercise == "arm_side" else max)(turned, key=turned.get)
        if turned[camera] > 25 if exercise == "arm_side" else turned[camera] < 70:
            continue
        film = f"{rep.video_id}_cam{camera}_2d.npy"
        if film not in films:
            films[film] = np.load(io.BytesIO(archive.read(names[film])), allow_pickle=False)
        points = films[film][rep.first_frame:rep.last_frame + 1]
        if exercise == "squat":
            near = int(points[:, 26, 3].mean() > points[:, 25, 3].mean())           # какая нога ближе к камере
            point = lambda i: points[:, i + near, :2] * [9, -16]                    # кадр вертикальный, 9 на 16
            face = np.sign((point(31) - point(29))[:, 0].mean())
            joints = {name: point(i) * [face, 1] for name, i in zip(NAMES, (11, 23, 25, 27))}
        else:
            joints = arm_joints(points, 1, (9, 16), exercise)                       # здесь все работают правой рукой
        ok = rep.correctness_score == 1
        yield dict(joints=joints, wrong=int(not ok), kind="correct" if ok else kinds[rep.error_description], person=f"rehab26-{rep.person}",
                   session=f"{rep.person}-{rep.person_orientation}", source="REHAB26", exercise=exercise)


def recordings(folder=HERE / "recordings"):
    """Наши записи со страницы съёмки: koleno_P01.json, koleno_P02.json..."""
    exercise = {"seated_knee_extension": "seated", "straight_leg_raise": "raise", "squat": "squat", "arm_side": "arm_side", "arm_back": "arm_back"}
    takes = {take["id"]: take for path in sorted(pathlib.Path(folder).glob("koleno_*.json"))
             for take in json.loads(path.read_text(encoding="utf-8"))["takes"]}
    for take in takes.values():
        if take.get("kind") == "hand" or take["exercise"] not in exercise:         # для кисти и новых упражнений модели пока нет
            continue
        seen = [i for i, p in enumerate(take["points"]) if p is not None]
        time = np.array(take["time"])[seen]
        points = np.array([take["points"][i] for i in seen], float).reshape(-1, 33, 4)
        leg = 0 if (take.get("arm") or take["leg"]) == "left" else 1               # рабочая сторона
        arm = take["exercise"] in ("arm_side", "arm_back")
        point = lambda i: points[:, i + leg, :2] * [take["width"], -take["height"]]
        lying = take["exercise"] == "straight_leg_raise"
        face = np.sign(np.median((point(27) - point(11) if lying else (point(31) - point(29)) + 0.5 * (point(25) - point(23)))[:, 0]))
        hidden = (points[:, [i + leg for i in ((11, 13, 15, 23) if arm else (11, 23, 25, 27))], 3] < 0.5).any(1)
        for rep in take["reps"]:
            inside = (time >= rep["start"]) & (time <= rep["end"])
            if inside.sum() < 8 or hidden[inside].mean() > 0.3:                    # плохо видно: такой повтор не берём
                continue
            joints = (arm_joints(points[inside], leg, (take["width"], take["height"]), take["exercise"]) if arm
                      else {joint: point(i)[inside] * [face, 1] for joint, i in zip(NAMES, (11, 23, 25, 27))})
            yield dict(joints=joints, wrong=int(take["label"] != "correct"), kind=take["label"], person=f"our{take['person']}", source="Наши записи",
                       exercise=exercise[take["exercise"]])


HEIGHTS = (75, 90, 105, 125, 180)        # до какой высоты поднята рука, в градусах. В игре просим до плеча, это 90


def up_to(rep, height):
    """Тот же повтор, как если бы человек поднял руку только до height градусов: кадры, где рука выше, убираем."""
    low = body_angles(rep["joints"])["arm"] <= height
    if low.sum() < 12:
        low[:] = True
    return rep | dict(joints={name: xy[low] for name, xy in rep["joints"].items()}, height=height, session=f"{rep.get('session', rep['person'])}-{height}")


PACK = HERE / "open_reps.npz"                  # нужные нам точки из открытых наборов, чтобы не качать 1,2 ГБ
PACKED = ("squat", "arm_side", "arm_back")


def pack():
    """Собирает open_reps.npz из первоисточников. Нужно, только если меняем наборы."""
    download()
    reps = [rep for read in (rehab, ui_prmd, squat_camera, rehab26) for rep in read()]
    names = sorted({rep["person"] for rep in reps if rep["source"] == "REHAB26"})
    for rep in reps:                                                               # имена людей заменяем номерами
        if rep["source"] == "REHAB26":
            number = names.index(rep["person"]) + 1
            rep |= dict(person=f"rehab26-{number}", session=f"{number}-{rep['session'].split('-')[1]}")
    about = [{k: v for k, v in rep.items() if k != "joints"} | dict(names=list(rep["joints"]), frames=len(rep["joints"]["shoulder"])) for rep in reps]
    points = np.concatenate([xy for rep in reps for xy in rep["joints"].values()]).astype("float32")
    np.savez_compressed(PACK, points=points, about=json.dumps(about, ensure_ascii=False))


def unpack():
    with np.load(PACK) as file:
        points, about, at = file["points"].astype(float), json.loads(str(file["about"])), 0
    for rep in about:
        names, frames = rep.pop("names"), rep.pop("frames")
        yield rep | dict(joints={name: points[at + i * frames:at + (i + 1) * frames] for i, name in enumerate(names)})
        at += len(names) * frames


def load(exercise):
    if exercise in PACKED and not PACK.exists():
        pack()
    ready = [unpack] if exercise in PACKED else []
    reps = [rep for read in [*ready, recordings] for rep in read() if rep["exercise"] == exercise]
    if exercise == "arm_side":                                                     # в REHAB26 руку поднимают до 123-175 градусов, а в игре до 90
        return [up_to(rep, height) for height in HEIGHTS for rep in reps]
    return reps


if __name__ == "__main__":
    pack()
