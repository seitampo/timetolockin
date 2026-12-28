# Снятые слои «Оркестра» -> картинки игры и site/new/band-data.js. Нужен pillow. python band_img.py out-band ../../site/new
# Вещи героя собирает make.py: python make.py band out-band ../../site/new wear
import sys, json, glob
SRC, SITE = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; sys.argv = ['make.py', 'band', SRC, SITE]
from make import grade, tone_alpha, save
from PIL import Image, ImageChops, ImageFilter
def clean(k, i):
    """низ музыканта чуть утоплен в полку, туда не попадает свет: чёрную кромку убираем"""
    if k[:3] not in ('nap', 'pla'): return i
    w, h = i.size; low = i.crop((0, h - 34, w, h)); r, g, b, a = low.split(); m = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v < 26 else 0); low.putalpha(ImageChops.subtract(a, m.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7)))); i.paste(low, (0, h - 34)); return i
if __name__ == '__main__':
    raw = Image.open(SRC + 'bg00.webp').convert('RGB'); save(grade(raw), 'bandbg00', 90); P = {}
    for f in glob.glob(SRC + 'at-*.json'): P.update(json.load(open(f)))
    L = []
    for kind in ('win', 'up', 'down'):       # горящее окошко и клавишу обрабатываем вместе с фоном и вырезаем обратно, край растушёван
        full = raw.copy(); mine = {k: v for k, v in P.items() if k[:-2] == kind}
        for k, (x, y) in mine.items(): full.paste(Image.open(f'{SRC}{k}.webp').convert('RGB'), (x + 320, y))
        full = grade(full)
        for k, (x, y) in mine.items():
            w, h = Image.open(f'{SRC}{k}.webp').size; i = full.crop((x + 320, y, x + 320 + w, y + h)).convert('RGBA'); m = Image.new('L', (w, h)); e = 10; px = m.load()
            for b in range(h):
                for a in range(w): px[a, b] = min(255, int(255 * (min(a, b, w - 1 - a, h - 1 - b) + .5) / e))
            i.putalpha(m); L.append((k, i, x, y))
    for k, (x, y) in P.items():
        if k[:-2] in ('win', 'up', 'down'): continue
        i = tone_alpha(clean(k, Image.open(f'{SRC}{k}.webp').convert('RGBA'))); b = i.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); L.append((k, i.crop(b), x + b[0], y + b[1]))
    # раскладываем полками. Всё кратно 8, чтобы в малом размере (0,625) края тоже попали в целые точки
    W, T = 2400, 2400; up = lambda v: -(-v // 8) * 8; x = y = h = q = 0; A = {}; S = [Image.new('RGBA', (W, T))]; low = [0]
    for k, i, dx, dy in sorted(L, key=lambda a: (-a[1].height, a[0])):
        if x + i.width > W: x = 0; y += h + 8; h = 0
        if y + i.height > T: x = y = h = 0; q += 1; S.append(Image.new('RGBA', (W, T))); low.append(0)
        S[q].paste(i, (x, y)); A[k] = [q, x, y, i.width, i.height, dx, dy]; x += up(i.width) + 8; h = max(h, up(i.height)); low[q] = max(low[q], up(y + i.height))
    for q, s in enumerate(S): save(s.crop((0, 0, W, low[q])), f'bandall{q:02d}', 88)
    geo = json.load(open(SRC + 'geo.json'))
    open(SITE + 'band-data.js', 'w', encoding='utf-8').write('// Посчитано в Blender вместе с кадрами (tools/scenes/band_img.py).\n// GEO: где на сцене 1280 на 720 клавиши, окошки и лампочки. stand: где снят герой, down: на сколько опускается клавиша\nexport const GEO = ' + json.dumps(geo) + ';\n// AT: [лист, слева, сверху, ширина, высота, куда x, куда y] в точках кадра 2560 на 1440\nexport const AT = ' + json.dumps(A, separators=(',', ':')) + f';\nexport const SHEETS = {len(S)};\n')
    print(len(A), 'картинок,', len(S), 'листа', low, 'в памяти телевизора', round(sum(W * h * 4 for h in low) * .39 / 1e6, 1), 'МБ')
