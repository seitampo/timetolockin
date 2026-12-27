# Картинки экрана выбора режима: python3 sides_img.py панорама.webp папка_с_кадрами рисунок.png папка
# панорама и кадры h00..h23 из sides.py, рисунок это снимок site/js/mural.js в начале анимации, 3840×1638. Нужен ffmpeg: он делает промежуточные кадры, выходит 30 в секунду
import subprocess, sys, tempfile
import numpy as np
from PIL import Image
room, hop, shot, out = sys.argv[1:5]
WIDE, TALL, FROM, TILL = 190, 56, -95, 40          # от картинки вокруг зрителя берём только комнату героя. Такие же углы в site/js/turn.js
REGION, HERO = (-44, -20, -25, 18), (-42.5, -23.5, -20.5, 16); N, ROW = 24, 8          # что снято и что из этого нужно: слева, справа, снизу, сверху
R = Image.open(room).convert("RGB"); one = R.width / WIDE; F = [Image.open(f"{hop}/h{i:02d}.webp").convert("RGB") for i in range(N)]
R.paste(F[0], (round((REGION[0] + WIDE / 2) * one), round((TALL / 2 - REGION[3]) * one))); R = R.crop((0, 0, round((TILL - FROM) * one), R.height))
cut = [round((HERO[0] - REGION[0]) * one), round((REGION[3] - HERO[3]) * one), round((HERO[1] - REGION[0]) * one), round((REGION[3] - HERO[2]) * one)]; F = [f.crop(cut) for f in F]
with tempfile.TemporaryDirectory() as d:
    for i in range(N + 6): F[(i - 2) % N].resize((F[0].width // 2 * 2, F[0].height // 2 * 2)).save(f"{d}/a{i:02d}.png")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-framerate", "15", "-i", f"{d}/a%02d.png", "-vf", "minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none", f"{d}/b%02d.png"], check=True)
    small = lambda im: np.asarray(im.convert("RGB").resize((150, 270)), float); B = {i: Image.open(f"{d}/b{i:02d}.png").convert("RGB") for i in range(1, 2 * N + 8)}
    first = min(range(1, 9), key=lambda i: abs(small(B[i]) - small(F[0])).mean() + abs(small(B[i + 10]) - small(F[5])).mean())          # какой из новых кадров совпал с первым снятым
    F = [f for i in range(N) for f in (F[i], B[first + 2 * i + 1].resize(F[0].size))]; print("первый кадр", first)
for name, k, cell, q in (("room", 1, F[0].size, 84), ("room-s", .58, (300, round(300 * F[0].height / F[0].width)), 80)):
    R.resize((round(R.width * k), round(R.height * k)), Image.LANCZOS).save(f"{out}/{name}.webp", quality=88, method=6)
    S = Image.new("RGB", (cell[0] * ROW, cell[1] * (len(F) // ROW)))
    for i, f in enumerate(F): S.paste(f.resize(cell, Image.LANCZOS), (i % ROW * cell[0], i // ROW * cell[1]))
    S.save(f"{out}/{name.replace('room', 'hop')}.webp", quality=q, method=6)
S = Image.open(shot).convert("RGB"); k = S.width / 1920; S.crop((round(641 * k), 0, round(1279 * k), S.height)).resize((1276, 1638), Image.LANCZOS).save(f"{out}/calm.webp", quality=88, method=6)      # человек, для экранов с именем и подключением
