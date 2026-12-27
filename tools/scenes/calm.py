# Серьёзная сторона выбора режима: кладёт снимок страницы calm.html на правую стену панорамы.
# python3 calm.py панорама.webp снимок.png папка   (панорама 190×56 градусов из sides.py, снимок 4400×3120)
import sys, numpy as np
from PIL import Image
room, shot, out = sys.argv[1:4]
R = np.asarray(Image.open(room).convert("RGB")).copy(); S = Image.open(shot).convert("RGB"); H, W = R.shape[:2]
lon = ((np.arange(W) + .5) / W - .5) * 190; lat = (.5 - (np.arange(H) + .5) / H) * 56
a = np.radians(lon - 45); on = lon > .55                                          # стена стоит прямо перед камерой, повёрнутой на 45 градусов
x = np.tan(np.clip(a, -.8, .9)); y = np.tan(np.radians(lat))[:, None] / np.cos(np.clip(a, -.8, .9))[None]
# Снимок крупнее панорамы: сначала уменьшаем до её плотности, чтобы края были гладкими
k = 1500 / 2000; P = np.asarray(S.resize((round(S.width * k), round(S.height * k)), Image.LANCZOS)).astype(np.float32); one = 1000 * S.width / 2200 * k
u = np.clip(x[None] * one + one - .5, 0, P.shape[1] - 1.01) + 0 * y; v = np.clip(P.shape[0] / 2 - y * one - .5, 0, P.shape[0] - 1.01)
i, j = u.astype(int), v.astype(int); fu, fv = (u - i)[..., None], (v - j)[..., None]
wall = (P[j, i] * (1 - fu) + P[j, i + 1] * fu) * (1 - fv) + (P[j + 1, i] * (1 - fu) + P[j + 1, i + 1] * fu) * fv
R[:, on] = np.uint8(wall[:, on] + .5)
post = (lon > -.02) & ~on; low = lat < -9.4; R[np.ix_(low, post)] = (196, 178, 172)          # угол комнаты доходит до низа, чтобы пол не торчал
room = Image.fromarray(R)
for name, wide, q in (("room", 4800, 88), ("room-s", 2800, 84)): room.resize((wide, round(wide * 56 / 190)), Image.LANCZOS).save(f"{out}/{name}.webp", quality=q, method=6)
man = Image.new("RGB", (1480, 1569), (18, 28, 51)); man.paste(S.crop((1200, 960, 2440, 2300)), (120, 115)); man.resize((1200, 1272), Image.LANCZOS).save(f"{out}/calm.webp", quality=88, method=6)      # один человек, для экранов с именем и подключением
