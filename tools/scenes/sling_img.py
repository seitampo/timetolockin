# Снятые слои «Рогатки» -> картинки игры и site/new/sling-data.js. Нужен pillow. python sling_img.py out-sling ../../site/new
# Вещи героя собирает make.py: python make.py sling out-sling ../../site/new wear
import sys, os, re, json, glob
import numpy as np
SRC, SITE = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; sys.argv = ['make.py', 'sling', SRC, SITE]
from make import grade, tone_alpha, save
from PIL import Image
INK = np.array([75, 8, 14])          # тень на песке тёплая
def shade(a, floor=0):
    """прозрачность тени снята в линейном свете, а браузер складывает в обычном. Самую черноту под предметом смягчаем"""
    return 255 * (1 - (1 - np.minimum(np.clip((a / 255 - floor) / (1 - floor), 0, 1), .80)) ** (1 / 2.2))
def shadow(i, floor):
    a = np.asarray(i).astype('float32'); o = np.empty_like(a); o[..., :3] = INK; o[..., 3] = shade(a[..., 3], floor); return Image.fromarray(o.round().astype('uint8'), 'RGBA')
def mixed(i):
    """предмет вместе со своей тенью: тень это почти чёрные точки"""
    a = np.asarray(i).astype('float32'); dark = np.clip((30 - a[..., :3].max(2)) / 12, 0, 1); a[..., :3] += (INK - a[..., :3]) * dark[..., None]; a[..., 3] += (shade(a[..., 3], .05) - a[..., 3]) * dark; return Image.fromarray(a.round().astype('uint8'), 'RGBA')
def half(i): return i.resize((i.width // 2, i.height // 2), Image.LANCZOS)
if __name__ == '__main__':
    if os.path.exists(SRC + 'bg00.webp'): save(grade(Image.open(SRC + 'bg00.webp').convert('RGB')), 'slingbg00', 90)
    P = {}
    for f in glob.glob(SRC + 'at-*.json'): P.update(json.load(open(f)))
    L = []
    for k, (x, y) in P.items():
        i = Image.open(f'{SRC}{k}.webp').convert('RGBA'); n = 1
        if k[:5] in ('shade', 'cansh', 'cupsh'): i = half(shadow(i, .16 if k[:5] == 'cansh' else .06)); n = 2
        else:
            i = mixed(i) if k[:3] in ('lie', 'cra') else i; i = tone_alpha(i)
            if k == 'horn00':        # низ рожка уходит в ствол: растворяем его, дальше идёт такой же с фона
                a = np.asarray(i).astype('float32'); t = np.arange(i.height)[:, None] / i.height; a[..., 3] *= np.clip((.66 - t) / .12, 0, 1); i = Image.fromarray(a.round().astype('uint8'), 'RGBA')
        b = i.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
        if b: L.append((k, i.crop(b), x + b[0] * n, y + b[1] * n, n))
        else: print('пусто', k)
    # раскладываем полками. Всё кратно 8, чтобы в малом размере (0,625) края тоже попали в целые точки
    W, T = 2000, 2560; up = lambda v: -(-v // 8) * 8; x = y = h = q = 0; A = {}; S = [Image.new('RGBA', (W, T))]; low = [0]
    for k, i, dx, dy, n in sorted(L, key=lambda a: (-a[1].height, a[0])):
        if x + i.width > W: x = 0; y += h + 8; h = 0
        if y + i.height > T: x = y = h = 0; q += 1; S.append(Image.new('RGBA', (W, T))); low.append(0)
        S[q].paste(i, (x, y)); A[k] = [q, x, y, i.width, i.height, dx, dy] + ([n] if n > 1 else []); x += up(i.width) + 8; h = max(h, up(i.height)); low[q] = max(low[q], up(y + i.height))
    for q, s in enumerate(S): save(s.crop((0, 0, W, low[q])), f'slingset{q:02d}', 88)
    H = {}
    for f in glob.glob(SRC + 'hand-*.json'): H.update(json.load(open(f)))
    N = {}
    for k in sorted(H): N.setdefault(k[:-2], []).append(H[k])
    open(SITE + 'sling-data.js', 'w', encoding='utf-8', newline='\n').write('// Посчитано в Blender вместе с кадрами (tools/scenes/sling.py и sling_img.py).\n// HAND: что у героя в руке на каждом кадре: кожанка, ближний и дальний концы резинки, мяч. По две точки, сцена 1280 на 720\nexport const HAND = ' + json.dumps(N, separators=(',', ':')) + ';\n// AT: [лист, слева, сверху, ширина, высота, куда x, куда y, во сколько раз увеличить] в точках кадра 2560 на 1440\nexport const AT = ' + json.dumps(dict(sorted(A.items())), separators=(',', ':')) + f';\nexport const SHEETS = {len(S)};\n')
    print(len(A), 'картинок,', len(S), 'листа', low, {k: len(v) for k, v in N.items()})
