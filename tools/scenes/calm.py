# Серьёзная сторона выбора режима: кладёт рисунок автора проекта (site/js/mural.js) на правую стену панорамы.
# python3 calm.py панорама.webp рисунок.png папка   (панорама 190×56 градусов из sides.py, рисунок 3840×1638, снятый в самом начале анимации)
# LEFT и TOP: где на стене левый верхний угол рисунка. Такие же числа стоят в site/js/turn.js, там поверх стены ложится живой рисунок
import sys, numpy as np
from PIL import Image
LEFT, TOP, WIDE = -.981, .3795, 1.92
room, shot, out = sys.argv[1:4]
R = np.asarray(Image.open(room).convert("RGB")).copy(); S = Image.open(shot).convert("RGB"); H, W = R.shape[:2]
lon = ((np.arange(W) + .5) / W - .5) * 190; lat = (.5 - (np.arange(H) + .5) / H) * 56
a = np.clip(np.radians(lon - 45), -.8, .9); on = lon > .55                          # стена стоит прямо перед камерой, повёрнутой на 45 градусов
x = np.tan(a)[None] + 0 * lat[:, None]; y = np.tan(np.radians(lat))[:, None] / np.cos(a)[None]
P = np.asarray(S.resize((2880, round(2880 * S.height / S.width)), Image.LANCZOS)).astype(np.float32); one = P.shape[1] / WIDE      # уменьшаем до плотности панорамы, чтобы края были гладкими
u = np.clip((x - LEFT) * one - .5, 0, P.shape[1] - 1.01); v = np.clip((TOP - y) * one - .5, 0, P.shape[0] - 1.01)                    # за верхним и правым краем продолжается цвет фона
i, j = u.astype(int), v.astype(int); fu, fv = (u - i)[..., None], (v - j)[..., None]
wall = (P[j, i] * (1 - fu) + P[j, i + 1] * fu) * (1 - fv) + (P[j + 1, i] * (1 - fu) + P[j + 1, i + 1] * fu) * fv
floor = np.clip((TOP - P.shape[0] / one - y) * one + .5, 0, 1)[..., None]; wall = wall * (1 - floor) + np.array([14, 25, 77]) * floor       # ниже рисунка тёмный пол
R[:, on] = np.uint8(wall[:, on] + .5)
post = (lon > -.02) & ~on; low = lat < -9.4; R[np.ix_(low, post)] = (196, 178, 172)          # угол комнаты доходит до низа, чтобы пол не торчал
room = Image.fromarray(R)
for name, wide, q in (("room", 4800, 88), ("room-s", 2800, 84)): room.resize((wide, round(wide * 56 / 190)), Image.LANCZOS).save(f"{out}/{name}.webp", quality=q, method=6)
k = S.width / 1920; S.crop((round(641 * k), 0, round(1279 * k), S.height)).resize((1276, 1638), Image.LANCZOS).save(f"{out}/calm.webp", quality=88, method=6)      # средняя часть, для экранов с именем и подключением
