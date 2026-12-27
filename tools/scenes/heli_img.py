# Снятые слои «Спасателя» -> картинки игры и site/new/heli-data.js. Нужен pillow. python heli_img.py out-heli ../../site/new
# Вещи героя собирает make.py: python make.py heli out-heli ../../site/new wear
import sys, os, re, json, glob
import numpy as np
SRC, SITE = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; sys.argv = ['make.py', 'heli', SRC, SITE]
from make import grade, tone_alpha, save
from PIL import Image
def soft(k, i):
    """тень кота на вертолёте снята почти чёрной: делаем её тёплой и прозрачной"""
    if k[:5] not in ('seat0', 'seat1', 'seat2', 'seat3'): return i
    a = np.asarray(i).astype('float32'); dark = np.clip((34 - a[..., :3].max(2)) / 12, 0, 1) * np.clip((250 - a[..., 3]) / 20, 0, 1)
    a[..., :3] += (np.array([96, 44, 40]) - a[..., :3]) * dark[..., None]; a[..., 3] *= 1 - .62 * dark; return Image.fromarray(a.round().astype('uint8'), 'RGBA')
if __name__ == '__main__':
    save(grade(Image.open(SRC + 'bg00.webp').convert('RGB')), 'helibg00', 90)
    P = {}
    for f in glob.glob(SRC + 'at-*.json'): P.update(json.load(open(f)))
    L = []
    for k, (x, y) in P.items():
        i = tone_alpha(soft(k, Image.open(f'{SRC}{k}.webp').convert('RGBA'))); y += 7 * (k[:5] in ('seat2', 'seat3')); b = i.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); L.append((k, i.crop(b), x + b[0], y + b[1]))
    # раскладываем полками. Всё кратно 8, чтобы в малом размере (0,625) края тоже попали в целые точки
    W, T = 2400, 2400; up = lambda v: -(-v // 8) * 8; x = y = h = q = 0; A = {}; S = [Image.new('RGBA', (W, T))]; low = [0]
    for k, i, dx, dy in sorted(L, key=lambda a: (-a[1].height, a[0])):
        if x + i.width > W: x = 0; y += h + 8; h = 0
        if y + i.height > T: x = y = h = 0; q += 1; S.append(Image.new('RGBA', (W, T))); low.append(0)
        S[q].paste(i, (x, y)); A[k] = [q, x, y, i.width, i.height, dx, dy]; x += up(i.width) + 8; h = max(h, up(i.height)); low[q] = max(low[q], up(y + i.height))
    for q, s in enumerate(S): save(s.crop((0, 0, W, low[q])), f'helicat{q:02d}', 88)
    geo = json.load(open(SRC + 'geo.json'))
    open(SITE + 'heli-data.js', 'w', encoding='utf-8').write('// Посчитано в Blender вместе с кадрами (tools/scenes/heli_img.py).\n// GEO: где на сцене 1280 на 720 рука, места котов, конёк крыши и площадка, пока вертолёт на высоте съёмки (skid)\nexport const GEO = ' + json.dumps(geo) + ';\n// AT: [лист, слева, сверху, ширина, высота, куда x, куда y] в точках кадра 2560 на 1440\nexport const AT = ' + json.dumps(A, separators=(',', ':')) + f';\nexport const SHEETS = {len(S)};\n')
    print(len(A), 'картинок,', len(S), 'листа', low)
