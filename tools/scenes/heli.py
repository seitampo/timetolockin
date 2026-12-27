# «Рука в сторону»: спасатель на вертолёте. Поднимаешь руку, вертолёт взлетает, держишь, и кот переходит по руке в кабину.
# blender -b -P gpu.py -- heli.py show 1-3 64 100      кадры на показ: взлёт, кот на руке, финал
import sys, os; sys.path.insert(0, '.'); A = sys.argv[:]
from lib import *
import hd, wear2, cats
D = {'__name__': 'x'}; exec(compile(open('./sea8.py', encoding='utf-8').read().split('\ndef main(')[0], 'd', 'exec'), D); detail = D['detail']; sys.argv = A
S = {'__name__': 'x'}; exec(compile(open('./sea.py', encoding='utf-8').read(), 's', 'exec'), S); group, newobjs = S['group'], S['newobjs']
H0 = {'__name__': 'x'}; exec(compile(open('./home.py', encoding='utf-8').read().split('\ndef room(')[0], 'h', 'exec'), H0); grad = H0['grad']; sys.argv = A

K = 1.15                     # размер вертолёта
HX, HS, FL = .35, .85 * K, .66   # где в вертолёте стоит герой, его размер и высота пола
X, LOW, TOP = .12, .66, 2.96   # вертолёт по горизонтали, высота на площадке и у крыши
RIDGE, RX = 5.05, 2.22       # конёк крыши: высота и левый край
def mt(n, *a, **k): return bpy.data.materials.get(n) or mat(n, *a, **k)
def far(o): o.visible_shadow = False; return o
def blend(a, b, t):
    p, q = [[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b)]; return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(p, q))
HAZE = '#f6d9d2'

# ---------- город внизу
def town():
    far(mesh('sky', [(-120, 95, -30), (120, 95, -30), (120, 95, 70), (-120, 95, 70)], [(0, 1, 2, 3)], grad('sky', [(0, '#ffd9b8'), (.10, '#ffe3cb'), (.30, '#bfe3f4'), (.60, '#77bdf2'), (1, '#4a90e6')], 2, 34, 1.0))).visible_diffuse = False
    for c, s, k in (((-17, 82, 19.0), 1.1, 5), ((13, 86, 20.5), .85, 2), ((-47, 84, 13), 1.0, 8), ((47, 84, 13), 1.1, 1)): S['cloud'](c, s, k)
    for x, y, sx, sz, c in ((-40, 80, 26, 10.5, '#b9c6e6'), (4, 84, 30, 8.6, '#c6cdea'), (44, 80, 26, 11, '#b9c6e6'), (-16, 72, 22, 6.5, '#a9cfd0'), (26, 70, 24, 6.8, '#a9cfd0')): far(ball((x, y, -1), 1, mt('hill' + c, c, 1), (sx, 6, sz), seg=48))
    walls = ['#ffe2b8', '#ffc9b4', '#fdf0dc', '#cfe3f2', '#f9d3d8', '#d9ead2']; roofs = ['#e8694f', '#4f74c4', '#d98a3a', '#3f9c93', '#c4567a']
    q = random.Random(11)
    for row, (y, z0, z1, step, hz) in enumerate(((58, -1.5, 2.2, 5.6, .62), (42, -2.0, 1.6, 4.9, .44), (28, -2.6, .7, 4.3, .24), (16, -3.0, -.6, 3.9, .06))):
        n = int((24 + y) * .85 / step) + 1
        for i in range(-n, n + 1):
            x = i * step + q.uniform(-.5, .5); w = step * q.uniform(.62, .84); h = q.uniform(z0, z1); a, b = q.randrange(6), q.randrange(5)
            m = mt(f'tw{row}{a}', blend(walls[a], HAZE, hz), .9); r = mt(f'tr{row}{b}', blend(roofs[b], HAZE, hz), .85); g = mt(f'tg{row}', blend('#5b7fb8', HAZE, hz), .35, coat=.4)
            box((x, y, h - 6), (w, 3, 12), m, .06); k = w * .5 + .28; rh = w * q.uniform(.34, .52)
            if q.random() < .55:    # фронтоном к нам
                plate([[(-w / 2, 0), (w / 2, 0), (0, rh)]], 2.9, m, (x, y, h), .0)
                for s in (-1, 1): L = math.hypot(k, rh * k / (w / 2)); box((x + s * k / 2, y - .05, h + rh - rh * k / w + .04), (L, 3.5, .18), r, .05, (0, s * math.atan2(rh, w / 2), 0))
            else:
                far_ = [(-w / 2 - .2, -1.75, 0), (w / 2 + .2, -1.75, 0), (w / 2 + .2, 1.75, 0), (-w / 2 - .2, 1.75, 0), (-w / 2 + .15, 0, rh), (w / 2 - .15, 0, rh)]
                mesh('hip', far_, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], r, (x, y, h))
            if q.random() < .5: box((x + w * .24, y + .2, h + rh * .7), (.42, .42, rh * 1.0 + .5), m, .04)
            for u in (-1, 1):
                for v in range(3): box((x + u * w * .23, y - 1.52, h - 1.0 - v * 1.7), (w * .17, .06, .85), g, .03)
    t = mt('tower', blend('#ffe9cc', HAZE, .3), .9); tr = mt('towerr', blend('#4f74c4', HAZE, .25), .8)      # башня с часами
    x, y = -17.2, 34; box((x, y, -2.6), (3.2, 3.2, 12.6), t, .1); box((x, y, 3.8), (3.7, 3.7, .5), t, .1); o = lathe([(2.6, 0), (.03, 3.6)], tr, (x, y, 4.0), 4, (0, 0, R(45)))
    lathe([(1.15, -.1), (1.15, .1)], mt('dial', '#fffaf0', .5), (x, y - 1.65, 1.9), 40, (R(90), 0, 0)); dk = mt('hand', '#4a4568', .5); box((x, y - 1.82, 2.25), (.14, .06, .8), dk, .02); box((x + .28, y - 1.82, 1.9), (.62, .06, .14), dk, .02)
    lf = [mt('leafA', blend('#4dbb5a', HAZE, .10), .8), mt('leafB', blend('#7fd05c', HAZE, .10), .8)]
    for i in range(26):
        x = -21 + i * 1.7 + q.uniform(-.5, .5); y = 12.3 + q.uniform(-.8, .8); z = q.uniform(-3.4, -2.2)
        for j in range(6): a = j * 2.4; ball((x + .75 * math.cos(a) * (j > 0), y + .5 * math.sin(a), z + .5 * q.random() + (.5 if j == 0 else 0)), q.uniform(.7, .95), lf[(i + j) % 2], seg=20)

# ---------- крыша с котами
def tiles(p0, along, down, n, rows, w, h, mats, seed=0):
    """черепица рядами: along вдоль конька, down вниз по скату"""
    q = random.Random(seed); nrm = down.cross(along).normalized(); nrm = nrm if nrm.z > 0 else -nrm
    prof = [(-.5, 0), (.5, 0)] + [(.5 * math.cos(math.pi * i / 14), -.62 - .38 * math.sin(math.pi * i / 14)) for i in range(15)]
    c = bpy.data.curves.new('tile', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = .045; c.bevel_depth = .03; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(prof) - 1); s.use_cyclic_u = True
    for a, b in zip(s.points, prof): a.co = (b[0] * w * .93, b[1] * h * 1.42, 0, 1)
    ms = []
    for m in mats: d = c.copy(); d.materials.append(m); ms.append(d)
    B = M((along, -down, nrm)).transposed()
    for r in range(rows):
        for i in range(-1, n):
            t = (i + .5 * (r % 2) + .5) * w
            if t < w * .3: continue
            o = link(bpy.data.objects.new('tile', ms[q.randrange(len(ms))])); o.matrix_world = M.Translation(p0 + along * t + down * (r * h) + nrm * .07) @ (B @ M.Rotation(R(-5 + q.uniform(-1.2, 1.2)), 3, 'X') @ M.Rotation(R(q.uniform(-1.3, 1.3)), 3, 'Z')).to_4x4()
def roof():
    st = mt('stucco', '#ffeed6', .85); ed = mt('edge', '#fffaf0', .6); bl = [mt(f'tile{i}', c, .55, coat=.12) for i, c in enumerate(('#3f6fcb', '#4a7edb', '#365fb4', '#5589e0'))]
    y0 = .55; down = V((0, -.74, -.67)).normalized(); L = 3.0; n = 26
    tiles(V((RX, y0, RIDGE - .10)), V((1, 0, 0)), down, n, 7, .46, L / 7, bl, 4)
    e = V((0, y0, RIDGE - .1)) + down * L; box((RX + 6, y0 + (e.y - y0) / 2 + .06, (RIDGE + e.z) / 2 - .16), (11.9, L, .12), bl[2], .0, (math.atan2(.67, .74), 0, 0))
    mesh('back', [(RX, y0, RIDGE - .12), (RX + 12, y0, RIDGE - .12), (RX + 12, y0 + 1.1, RIDGE - 1.1), (RX, y0 + 1.1, RIDGE - 1.1)], [(0, 1, 2, 3)], bl[2])
    for i in range(24): lathe([(.165, 0), (.185, .03), (.165, .5)], bl[(i * 3) % 4], (RX - .03 + i * .47, y0, RIDGE - .10), 24, (0, R(90), 0))     # коньковая черепица
    # фронтон и стена
    yb = y0 + 2.4; mesh('gable', [(RX + .22, y0, RIDGE - .16), (RX + .22, e.y + .28, e.z + .06), (RX + .22, e.y + .28, -4), (RX + .22, yb, -4), (RX + .22, yb, e.z)], [(0, 1, 2, 3, 4)], st)
    box((RX + .02, (y0 + e.y) / 2, (RIDGE + e.z) / 2 - .12), (.14, L + .1, .34), ed, .03, (math.atan2(.67, .74), 0, 0))
    wy = e.y + .30; box((RX + 6.2, wy + .5, e.z - 3.0), (12, 1.0, 6.0), st, .05); tube([(RX - .06, e.y - .05, e.z - .06), (RX + 12, e.y - .05, e.z - .06)], .10, ed, bez=False)
    tube([(RX + .30, e.y - .03, e.z - .1), (RX + .34, wy - .12, e.z - .5), (RX + .34, wy - .12, -4)], .075, ed)
    box((RX + 6.2, wy - .04, e.z - .32), (11.9, .12, .22), ed, .04)
    # окна со ставнями и цветами
    gl = mt('glass', '#9fd6ef', .08, coat=1); sh = mt('shut', '#ff8a6b', .7); lf = mt('leafC', '#4dbb5a', .8); q = random.Random(6)
    for x in (RX + 2.0, RX + 5.0, RX + 8.0):
        z = e.z - 1.50; plate([arch(-.55, 1.1, 1.55)], .10, ed, (x, wy - .05, z - .75), .04); plate([arch(-.42, .84, 1.36)], .06, gl, (x, wy - .13, z - .65), .01); box((x, wy - .19, z), (.06, .05, 1.36), ed, .015); box((x, wy - .19, z + .05), (.86, .05, .06), ed, .015)
        for s in (-1, 1):
            box((x + s * .86, wy - .07, z - .06), (.46, .09, 1.34), sh, .03)
            for i in range(6): box((x + s * .86, wy - .13, z - .56 + i * .2), (.36, .05, .11), sh, .02, (R(24), 0, 0))
        box((x, wy - .26, z - .92), (1.35, .36, .26), mt('pot', '#c96a45', .8), .05)
        for i in range(10): ball((x - .56 + i * .125, wy - .26 + q.uniform(-.08, .08), z - .74 + q.uniform(0, .08)), .115, lf, seg=16)
        for i in range(6): ball((x - .5 + i * .2, wy - .38, z - .66 + q.uniform(-.03, .1)), .08, mt(f'fl_{i % 3}', ('#ff5f8f', '#ffd23d', '#ffffff')[i % 3], .6), (1, .8, 1), seg=16)
    # труба, кирпичная, с колпаком
    cx, cy = RX + 4.55, y0 - .35; br = [mt(f'brick{i}', c, .85) for i, c in enumerate(('#d9785a', '#cc6b50', '#e38a68'))]
    box((cx, cy, RIDGE + .1), (.88, .70, 2.0), mt('mortar', '#f3dcc4', .9), .02)
    for r in range(9):
        for i in range(-1, 3):
            a, b = max(-.46, -.46 + i * .32 + .16 * (r % 2)), min(.46, -.46 + (i + 1) * .32 + .16 * (r % 2))
            if b - a > .06: box((cx + (a + b) / 2, cy - .35, RIDGE - .80 + r * .21), (b - a - .03, .08, .18), br[(r * 5 + i) % 3], .018)
        for i in range(2): box((cx - .44, cy - .17 + i * .34, RIDGE - .80 + r * .21), (.08, .31, .18), br[(r + i) % 3], .018)
    box((cx, cy, RIDGE + 1.14), (1.10, .92, .17), ed, .05); lathe([(.24, 0), (.21, .34), (.26, .36), (.26, .42), (.17, .42), (.16, .1)], br[0], (cx, cy, RIDGE + 1.2), 28)
CAT_SEAT = lambda i: (RX + .46 + i * .90, .52, RIDGE + .07)

# ---------- площадка, куда свозят котов
def paw(c, r, m, rot):
    x, y, z = c
    def f():
        ball((0, 0, 0), r, m, (1.1, .16, .85))
        for i in range(4): a = R(150 - i * 40); ball((r * 1.45 * math.cos(a), 0, r * (.12 + 1.45 * math.sin(a))), r * .42, m, (1, .3, 1.15))
    return group(newobjs(f), c, rot, 1)
def pad():
    z = LOW - .12; st = mt('padw', '#ffe6cf', .85); ed = mt('edge', '#fffaf0', .6); fl = mt('padf', '#8f9ccf', .85); x0, x1 = -6.3, 1.98
    box(((x0 + x1) / 2, .6, z - 3), (x1 - x0, 5.2, 5.86), st, .05); box(((x0 + x1) / 2, .6, z - .04), (x1 - x0 + .1, 5.3, .08), fl, .02); box(((x0 + x1) / 2, -2.06, z - .10), (x1 - x0 + .22, .20, .26), ed, .05)
    for x in (x0 - .02, x1 + .02): box((x, .6, z - .10), (.20, 5.4, .26), ed, .05)
    lathe([(.01, 0), (2.25, 0), (2.25, .05), (2.2, .07), (.01, .07)], mt('padc', '#fff6e6', .85), (X - .15, .1, z), 72); lathe([(.01, 0), (2.0, 0), (2.0, .075), (.01, .075)], mt('padr', '#ff7a5c', .85), (X - .15, .1, z), 72)
    # знак с лапкой, миска, подушка
    k = mt('navy', '#39406e', .45); sx = -5.65; tube([(sx, .9, z), (sx, .9, z + 2.0)], .05, k, bez=False); lathe([(.60, -.05), (.64, 0), (.60, .05)], mt('signb', '#ff7a5c', .6), (sx, .86, z + 2.35), 48, (R(90), 0, 0)); lathe([(.50, -.02), (.50, .02)], ed, (sx, .79, z + 2.35), 48, (R(90), 0, 0)); paw((sx, .74, z + 2.27), .19, mt('pawm', '#ff7a5c', .6), (0, 0, 0))
    b = lathe([(.02, .06), (.30, .05), (.42, 0), (.46, .02), (.38, .26), (.34, .27), (.29, .12), (.02, .10)], mt('bowl', '#2f9fb8', .3, coat=.6), (-4.15, -.9, z), 48)
    for i in range(14): a = i * 2.4; ball((-4.15 + .06 * math.sqrt(i) * math.cos(a), -.9 + .06 * math.sqrt(i) * math.sin(a), z + .22 + .012 * (14 - i)), .055, mt('kibble', '#b8683c', .8), seg=12)

# ---------- вертолёт. Свои координаты: x вперёд, полозья на нуле
def tub(z):    # половина длины, половина ширины и сдвиг корпуса на высоте z
    t = (z - .30) / 1.10; k = (1 - (1 - min(1, t / .62)) ** 2.4) ** (1 / 2.4) if t < .62 else 1; return 1.30 * (.30 + .70 * k), .80 * (.30 + .70 * k)
def body():
    y = mt('hel', '#ffc42e', .42, coat=.45); c = mt('helc', '#fff4de', .5, coat=.25); k = mt('navy', '#39406e', .45); go = mt('gold', '#ffbf3f', .25, .9); co = mt('coral', '#ff6f55', .5, coat=.3); n = 96; pe = 2.5
    def ring(z, g=0):
        a, b = tub(z); o = []
        for i in range(n):
            u = 2 * math.pi * i / n; cc, ss = math.cos(u), math.sin(u); m = (abs(cc) ** pe + abs(ss) ** pe) ** (-1 / pe); nose = 1 + .16 * max(0, cc) * math.exp(-((z - .85) / .34) ** 2)
            o.append(((a + g) * cc * m * nose, (b + g) * ss * m, z))
        return o
    zs = [.30 + 1.10 * (i / 40) for i in range(41)]; hull = hd.loft([ring(z) for z in zs] + [ring(1.40, -.05), ring(1.2, -.09), ring(.62, -.16)], y, n, caps=True); hull.data.materials.append(c); hull.data.materials.append(co)
    for p in hull.data.polygons:
        z = p.center.z; j = p.index // n
        if j < 40: p.material_index = 1 if z < .72 else 2 if .72 <= z < .80 else 0
    tube([(p[0], p[1], 1.41) for p in ring(1.40, -.02)][::3], .075, c, closed=True)            # мягкий бортик
    for i in range(9):      # заклёпки по борту
        q = ring(1.24, .0)[int(n * (.56 + .0475 * i)) % n]; ball(q, .026, go, (1, .6, 1), seg=12)
    for u in (-.10, .10): plate([[(-.05, -.17), (.05, -.17), (.13, .17), (.03, .17)]], .03, c, (.12 + u * 1.25, -.795, 1.02), .01)      # знак //
    sm = mt('seam', '#d99a1c', .6)
    for u in (-.86, .74): tube([(u, -tub(zz)[1] * (1 - abs(u / tub(zz)[0]) ** pe) ** (1 / pe) - .002, zz) for zz in (.84, .95, 1.06, 1.18, 1.32)], .011, sm)
    # фара
    lathe([(.17, 0), (.20, .05), (.16, .10)], go, (1.36, -.22, .92), 32, (0, R(90), R(-18))); ball((1.44, -.245, .92), .135, mt('lamp', '#fff3c4', .2, emit=1.4), (.6, 1, 1))
    # хвост
    P = [V((-1.05, .05, .98)), V((-1.8, .05, 1.12)), V((-2.7, .05, 1.36)), V((-3.35, .05, 1.60))]; tube(P, .30, y, radii=[1.25, .82, .55, .42]); ball(tuple(P[3]), .135, y, (1.5, 1, 1), (0, R(-20), 0))
    for t, r in ((.42, .262), (.72, .19)): c_ = P[0].lerp(P[3], t); tube([c_ + V((.05, 0, .012 - .06 * (t < .6))), c_ + V((-.05, 0, -.012 - .06 * (t < .6)))], r, co, bez=False)
    plate([[(-.26, -.06), (.34, -.10), (.20, .16), (-.16, .92), (-.50, .92), (-.36, .20)]], .10, co, (-3.24, .05, 1.70), .05); box((-3.12, .05, 1.60), (.36, .95, .07), co, .03)
    lathe([(.12, 0), (.12, .12), (.06, .18)], k, (-3.42, -.02, 1.66), 24, (R(90), 0, 0))
    # полозья
    for s in (-1, 1):
        tube([(-1.15, s * .66, .07), (.9, s * .66, .07), (1.28, s * .66, .14), (1.46, s * .66, .34)], .065, k)
        for x in (-.62, .62): tube([(x, s * .66, .08), (x * .92, s * .52, .30), (x * .86, s * .36, .44)], .05, k)
    # дуга над кабиной, на ней винт
    A_ = [(HX - 1.04, .40, 1.30), (HX - 1.03, .40, 2.45), (HX - .76, .36, 3.38), (HX, .30, 3.76), (HX + .76, .36, 3.38), (HX + 1.03, .40, 2.45), (HX + .90, .40, 1.30)]; tube(A_, .055, c)
    tube([(HX, .30, 3.76), (HX, .12, 3.84), (HX, .0, 3.86)], .055, c); lathe([(.085, 0), (.13, .03), (.13, .16), (.085, .20)], k, (HX, 0, 3.76), 28)
ROT, TROT = (HX, 0, 4.02), (-3.42, -.24, 1.66)
def rotor(blur=70, tilt=0):
    """винт с настоящим смазом: лопасти поворачиваются, пока открыт затвор"""
    c = mt('blade', '#fff4de', .5, coat=.25); co = mt('coral', '#ff6f55', .5, coat=.3); go = mt('gold', '#ffbf3f', .25, .9)
    def f():
        lathe([(.14, 0), (.17, .04), (.12, .13), (.03, .17)], go, (0, 0, 0), 32)
        for i in range(3):
            a = R(120 * i); box((1.02 * math.cos(a), 1.02 * math.sin(a), .05), (1.75, .24, .04), c, .018, (R(5), 0, a)); box((1.98 * math.cos(a), 1.98 * math.sin(a), .05), (.30, .25, .046), co, .018, (R(5), 0, a))
    return spin(group(newobjs(f), (0, 0, 0)), 2, blur, 18)
def tailrotor(blur=80):
    c = mt('blade', '#fff4de', .5, coat=.25); go = mt('gold', '#ffbf3f', .25, .9)
    def f():
        ball((0, 0, 0), .07, go, seg=16)
        for i in range(3): a = R(120 * i); box((.24 * math.cos(a), 0, .24 * math.sin(a)), (.40, .03, .10), c, .012, (0, -a, 0))
    return spin(group(newobjs(f), (0, 0, 0)), 1, blur, 10)
def spin(e, ax, blur, a0):
    if blur:
        e.rotation_mode = 'XYZ'; r = list(e.rotation_euler)
        for fr, v in ((0, a0 - blur), (2, a0 + blur)): r[ax] = R(v); e.rotation_euler = r; e.keyframe_insert('rotation_euler', frame=fr)
        try:
            cv = e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves
            for f in cv:
                for k in f.keyframe_points: k.interpolation = 'LINEAR'
        except Exception as x: print('линейность не задана', x)
        s = bpy.context.scene; s.frame_set(1); s.render.use_motion_blur = True; s.render.motion_blur_shutter = 1.0
    return e

def fabric():
    for n, a in dict(hel=((7,) * 3, .34, .02, .17), helc=((7,) * 3, .36, .02, .10), coral=((6,) * 3, .25, .012, .12), navy=((8,) * 3, .3, .012, .18), blade=((5,) * 3, .2, .01, .06), stucco=((3.2,) * 3, .4, .03, .08), padw=((3.2,) * 3, .4, .03, .08), edge=((6,) * 3, .25, .012, .05), padf=((4,) * 3, .4, .02, .16), padc=((5,) * 3, .3, .015, .08), padr=((5,) * 3, .3, .015, .12), shut=((2, 9, 9), .4, .015, .15), pot=((6,) * 3, .4, .02, .2), mortar=((6,) * 3, .5, .03, .15), signb=((6,) * 3, .25, .012, .12), leafA=((3,) * 3, .9, .2, .28), leafB=((3,) * 3, .9, .2, .28), leafC=((6,) * 3, .9, .1, .28), cloud=((1.1,) * 3, .5, .12, .03), bowl=((5,) * 3, .15, .01, .12)).items():
        if n in bpy.data.materials: detail(n, *a)
    for i in range(4): detail(f'tile{i}', (6, 6, 6), .45, .03, .22)
    for i in range(3): detail(f'brick{i}', (7,) * 3, .7, .04, .22)
    for m in list(bpy.data.materials):
        if m.name[:2] in ('tw', 'tr') and m.name[2:].isdigit(): detail(m.name, (1.6,) * 3, .35, .04, .10)
def light():
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = srgb('#d4e4ff'); b.inputs[1].default_value = .50
    sun((.60, .60, -.62), 4.1, '#ffe6c4', 1.2); area((-4, -14, 6), (0, 0, 3), 420, 7, '#fff0e2'); area((9, -10, 8), (6, 0, 4), 260, 5, '#ffe0c8')
def rim_light(os, p):
    K = bpy.data.collections.new('hero')
    def add(o):
        if o.type in ('MESH', 'CURVE') and o.name not in K.objects: K.objects.link(o)
        for c in o.children: add(c)
    for o in os: add(o)
    for d, e, s, c in (((-4, -8, 3.6), 260, 2.2, '#fff0da'), ((2.5, -8, .5), 95, 3, '#ffd9c4'), ((-2.6, 3, 4.4), 300, 1.2, '#cfe8ff')):
        a = area(tuple(V(p) + V(d)), tuple(V(p) + V((0, 0, 1.6))), e, s, c); a.light_linking.receiver_collection = K

# ---------- герой в кабине. arm: 0 опущена, 1 в сторону на высоте плеча. К крыше тянется его левая рука, на экране правая
def pilot(h, z, arm, face, key=0, other=None, head=(0, 0, 0), torso=(0, 0, 0), x=X, yaw=0):
    a = R(50 + 42 * arm); sh = V((.342, 0, 1.13 - .10 + .569)); l = 1.25
    hand = sh + V((math.sin(a), -.10, -math.cos(a))) * l
    h.pose(loc=(x + HX * K, 0, z + FL * K), yaw=yaw, hip=(0, 0, 1.03), torso=torso, head=head, hands=(tuple(hand), other or (-.92, -.42, 1.22)), elbow=((.1, .6, -1), (-.5, .5, -.4)), feet=((.30, 0, .383), (-.30, 0, .383)), key=key, face=face, scale=HS)
    if face == 'happy': hd.mouth(h)
    b = h.b['Hand.L']; w = h.rig.matrix_world; return w @ b.head, w @ b.tail, w @ h.b['UpperArm.L'].head

def craft(z, blur=70, tilt=0):
    g = group(newobjs(body), (X, 0, z), (0, 0, 0), K); r = rotor(blur); r.parent = g; r.location = ROT; t = tailrotor(blur); t.parent = g; t.location = TROT; return g

# Места котов. Первые пять в кабине и на хвосте, последние три у него на голове. Координаты вертолёта, как у body()
SEATS = [('ginger', 'sit', 'happy', (-.62, -.30, 1.08), (0, 0, -6), .92, {}), ('grey', 'sit', 'smile', (-1.0, .22, 1.18), (0, 0, 12), .92, dict(look=(0, 0, 8))),
         ('tuxedo', 'sit', 'smile', (-1.72, .05, 1.40), (0, 8, -10), .86, dict(up=1)), ('choco', 'loaf', 'sleep', (-2.52, .02, 1.50), (0, 11, -8), .86, {}), ('sand', 'hang', 'scared', (-.72, .24, 2.72), (0, 4, 10), .74, {}),
         ('cream', 'flat', 'happy', None, (0, 6, 8), .80, {}), ('white', 'sit', 'smile', None, (0, 4, -10), .74, {}), ('calico', 'sit', 'happy', None, (0, -4, 6), .74, {})]
ON_HEAD = [(-.50, -.16, .93), (.50, -.14, .90), (.0, -.42, .93)]
def seat(i, h, z, t=0, blink=False):
    coat, pose, face, at, rot, s, k = SEATS[i]
    if at is None: p = h.rig.matrix_world @ h.b['Head'].head + V(ON_HEAD[i - 5])
    else: p = V((X, 0, z)) + V(at) * K
    k = dict(k); k['look'] = tuple(V(k.get('look', (0, 0, 0))) + V((2 * math.sin(6.283 * t + i), 3 * math.sin(6.283 * t + 2 * i), 5 * math.sin(6.283 * t + i + 1)))); return cats.cat(coat, pose, 'sleep' if blink and face != 'happy' else face, tuple(p), rot, s * K * .96, t=t, **k)
def show(i, q, pc):
    s = setup(2560, 1440, samples=q); r = s.render; r.resolution_percentage = pc; s.cycles.adaptive_threshold = .02; s.cycles.max_bounces = 6; hd.fabrics(); town(); roof(); pad(); h = Hero(); hd.skin(h); C = []
    def c(*a, **k): C.append(cats.cat(*a, **k)); return C[-1]
    chim = (RX + 4.55, .20, RIDGE + 1.62)
    if i == 1:      # рука идёт вверх, вертолёт взлетает, коты ждут на коньке
        z = 1.65; g = craft(z); pilot(h, z, .5, 'smile', 40, head=(-6, 0, 10))
        c('ginger', 'sit', 'scared', CAT_SEAT(0), (0, 0, -20), 1.08, look=(12, 0, -12)); c('white', 'sit', 'smile', CAT_SEAT(1), (0, 0, -10), 1.0, look=(10, 0, -14), up=1); c('grey', 'sit', 'smile', CAT_SEAT(2.05), (0, 0, -14), 1.0, look=(6, 0, -8)); c('tuxedo', 'sit', 'scared', chim, (0, 0, -8), 1.0, look=(12, 0, -12))
    if i == 2:      # держит: кот идёт по прямой руке в кабину
        z = TOP; g = craft(z); hb, ht, sh = pilot(h, z, 1, 'smile', 70, head=(2, 4, 12)); print('рука', hb, ht, sh)
        c('tuxedo', 'walk', 'smile', (sh.x + 1.02, sh.y - .02, sh.z + .11), (0, 0, 0), .92); C += [seat(0, h, z), seat(1, h, z)]
        c('white', 'sit', 'smile', CAT_SEAT(.7), (0, 0, -20), 1.0, look=(0, 0, -14), up=1); c('calico', 'sit', 'smile', chim, (0, 0, -8), 1.0, look=(12, 0, -12))
    if i == 3:      # все спасены, сидят где поместились
        z = LOW; g = craft(z, 26); hb, ht, sh = pilot(h, z, 1, 'happy', 0, other=(-1.42, -.18, 1.75)); C += [seat(j, h, z) for j in range(8)]
    fabric(); light(); rim_light([o for o in h.parts if o.type != 'ARMATURE'] + h.extra + C + [g], (X + HX, 0, z + .5))
    s.frame_set(1); view(); r.filepath = f"{os.environ.get('O', './')}show{i}.png"; bpy.ops.render.render(write_still=True)      # потом python bloom.py
def view(wide=1):
    c = camera((0, -24, 4.7), (0, 0, 4.7), 50); c.data.sensor_width = 36 * wide; c.data.shift_y = -.55 / 17.28 / wide; c.data.dof.use_dof = True; c.data.dof.focus_distance = 24; c.data.dof.aperture_fstop = 1.2; return c

# ---------- слои для игры. Всё, что летит вместе с вертолётом, снято на одной высоте REF, игра двигает картинки сама
REF = 1.9; CAT = 1.0; COATS = [x[0] for x in SEATS]
CHIM = (RX + 4.55, .20, RIDGE + 1.62)
def px(p):
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s = bpy.context.scene; q = w2c(s, s.camera, V(p)); return round(q.x * 1280, 2), round((1 - q.y) * 720, 2)
def flat(o): return [x for c in o.children for x in flat(c)] + ([o] if o.type in ('MESH', 'CURVE', 'META') else [])
def crop(os, pad=8):
    """рамка съёмки вокруг предметов, левый верхний угол в точках кадра 2560"""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); s = bpy.context.scene; r = s.render; P = []
    for o in os:
        e = o.evaluated_get(dg); m = e.to_mesh(); P += [w2c(s, s.camera, e.matrix_world @ v.co) for v in list(m.vertices)[::2]]; e.to_mesh_clear()
    W, H = 2560, 1440; x0, x1 = max(0, int(min(p.x for p in P) * W) - pad), min(W, int(max(p.x for p in P) * W) + pad); y0, y1 = max(0, int((1 - max(p.y for p in P)) * H) - pad), min(H, int((1 - min(p.y for p in P)) * H) + pad)
    r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0 + .5) / W, (x1 + .5) / W, 1 - (y1 - .5) / H, 1 - (y0 - .5) / H; return x0, y0
def layers(what, frames, q):
    import json
    from layers3 import Layers
    out = os.environ['O']; s = setup(2560, 1440, samples=q); r = s.render; r.use_persistent_data = True; s.cycles.adaptive_threshold = .02; s.cycles.max_bounces = 6; hd.fabrics(); pos = {}
    r.image_settings.file_format = 'WEBP'; r.image_settings.quality = 98; r.image_settings.color_mode = 'RGBA'
    def shot(n, os_=None, pad=8):
        if os_: pos[n] = crop(os_, pad)
        r.filepath = f'{out}{n}.webp'; bpy.ops.render.render(write_still=True); print('OK', n, flush=True)
    def save(): json.dump(pos, open(f'{out}at-{what}-{frames[0]:02d}.json', 'w'))
    if what == 'bg':
        town(); [bpy.data.objects.remove(o) for o in list(s.collection.objects) if o.type == 'META']; roof(); pad(); fabric(); light(); r.resolution_x = 3200; view(1.25); shot('bg00'); return
    if what == 'cloud':
        light(); view(); r.film_transparent = True
        for i in frames:
            n0 = set(s.collection.objects); S['cloud'](((-4, 82, 19), (4, 84, 19), (0, 86, 19))[i], (1.1, .85, .7)[i], (5, 2, 8)[i]); fabric() if i == frames[0] else None
            o = [o for o in s.collection.objects if o not in n0]; shot(f'cloud{i:02d}', o, 24); [bpy.data.objects.remove(x) for x in o]
        save(); return
    light(); view()
    if what in ('wait', 'walk', 'jump'):        # один кот: номер окраса * 100 + кадр
        r.film_transparent = True; at = (0, .52, RIDGE + .07); s.frame_set(1)
        n = {'wait': 8, 'walk': 12, 'jump': 1}[what]
        for c in frames:
            for i in range(n):
                t = i / n; look = (9 + 2 * math.sin(6.283 * t), 3 * math.sin(6.283 * t + 1), -12 + 7 * math.sin(6.283 * t + c))
                g = cats.cat(COATS[c], dict(wait='sit').get(what, what), 'sleep' if what == 'wait' and i == 5 else 'smile', at, (0, 0, -14 if what == 'wait' else 0), CAT, look=look if what == 'wait' else (0, 0, -6), up=c % 2, t=t); rim_light([g], (0, 0, RIDGE - 1))
                shot(f'{what}{c}{i:02d}', flat(g)); [bpy.data.objects.remove(o) for o in flat(g) + [g]]; [bpy.data.objects.remove(o) for o in list(s.collection.objects) if o.type == 'LIGHT' and o.light_linking.receiver_collection]
        save(); return
    n0 = set(s.collection.objects); g = group(newobjs(body), (X, 0, REF), (0, 0, 0), K); hull = flat(g); fabric(); h = Hero(); HEAD = dict(head=(0, 0, 8)); PX = (X + HX * K, 0, REF + .5)
    if what == 'ship':
        hd.skin(h); pilot(h, REF, 0, 'smile', **HEAD); r.film_transparent = True; rim_light([g], PX)
        for o in h.parts + h.extra: o.visible_camera = False
        shot('hull00', hull); [setattr(o, 'hide_render', True) for o in h.parts + h.extra]
        for o in hull: o.is_holdout = True
        for kind, n, make, at, blur, step in (('rotor', 8, rotor, ROT, 34, 15), ('tail', 6, tailrotor, TROT, 30, 20)):
            for i in range(n):
                e = make(0); e.parent = g; e.location = at; ax = 2 if kind == 'rotor' else 1; spin(e, ax, blur, 10 + step * i); detail('blade', (5,) * 3, .2, .01, .06) if i == 0 and kind == 'rotor' else None
                s.frame_set(1); shot(f'{kind}{i:02d}', flat(e), 60 if kind == 'rotor' else 30); [bpy.data.objects.remove(o) for o in flat(e) + [e]]
        hb, ht, sh = pilot(h, REF, 1, 'smile', **HEAD); hd_ = h.rig.matrix_world @ h.b['Head'].head
        seats = [px(hd_ + V(ON_HEAD[i - 5])) if x[3] is None else px(V((X, 0, REF)) + V(x[3]) * K) for i, x in enumerate(SEATS)]
        geo = dict(hand=px(hb + V((.10, 0, .12))), shoulder=px(sh + V((.10, 0, .14))), body=px((X, 0, REF + 1.2)), skid=px((X, 0, REF)), low=px((X, 0, LOW)), top=px((X, 0, TOP)), hub=px((X + ROT[0] * K, 0, REF + ROT[2] * K)), seats=seats, size=[round(x[5] * K * .96, 3) for x in SEATS], wait=[px(CAT_SEAT(i)) for i in range(4)] + [px(CHIM)] + [px((RX + 5.45 + .92 * i, .52, RIDGE + .07)) for i in range(4)], cat=px((0, .52, RIDGE + .07)), pad=px((X - .15, .1, LOW - .1)))
        json.dump(geo, open(out + 'geo.json', 'w')); save(); return
    if what == 'seat':
        hd.skin(h); pilot(h, REF, 0, 'smile', **HEAD); r.film_transparent = True
        for o in hull + h.parts + h.extra: o.visible_camera = True
        for i in frames:
            for o in hull: o.is_shadow_catcher = i < 4; o.is_holdout = i >= 4
            for o in h.parts + h.extra:
                if o.type != 'ARMATURE': o.hide_render = o.hide_render or i < 5; o.is_shadow_catcher = i >= 5
            for f in range(8):
                e = seat(i, h, REF, f / 8, f == 5); rim_light([e], PX); shot(f'seat{i}{f:02d}', flat(e), 26); [bpy.data.objects.remove(o) for o in flat(e) + [e]]; [bpy.data.objects.remove(o) for o in list(s.collection.objects) if o.type == 'LIGHT' and o.light_linking.receiver_collection]
        save(); return
    import wear, wear2; wear.ITEMS.update(bomber=('top', hd.bomber), keds=('shoes', hd.keds), star=('key', hd.star), m23l=('top', lambda h: wear2.m23(h, True)))      # левую руку игра показывает зеркально, поэтому цифры на майке нужны и наоборот
    L = Layers(h, None, full=True, W=2560, H=1440); hd.skin(h); rim_light([o for o in h.parts if o.type != 'ARMATURE'] + L.new, PX); K_ = [c for c in bpy.data.collections if c.name.startswith('hero')][-1]
    for i in frames:
        n = f'{what}{i:02d}'
        if os.path.exists(f'{out}{n}.ok'): continue
        for o in h.extra: bpy.data.objects.remove(o)
        h.extra = []
        if what == 'up': w = i / 35; pilot(h, REF, w, 'smile', 180 * w, **HEAD)
        if what == 'hold': t = i / 24; pilot(h, REF, 1 + .012 * math.sin(6.283 * t), 'happy', 180 + 180 * t, **HEAD)
        if what == 'idle': t = i / 12; pilot(h, REF, .03 * math.sin(6.283 * t) if 0 else 0, 'calm' if i == 8 else 'smile', 0, head=(1.2 * math.sin(6.283 * t), 0, 8 + 2 * math.sin(6.283 * t + 1)))
        if what == 'err': t = i / 16; pilot(h, REF, .45 + .10 * math.sin(6.283 * t), 'oh', 60, other=(-1.10, -.30, 1.55 + .22 * math.sin(6.283 * t + 1)), **HEAD)
        if what == 'joy': t = i / 24; b = math.sin(6.283 * t); pilot(h, REF, 1.12 + .16 * b, 'happy', 180 * t, other=(-1.36, -.18, 1.98 - .28 * b), **HEAD)
        for o in h.extra: K_.objects.link(o)
        L.go(n); print('OK', n, flush=True)

def span(a):
    o = []
    for p in a.split(','): lo, hi = (p.split('-') + [p])[:2] if '-' in p else (p, p); o += range(int(lo), int(hi) + 1)
    return o
if __name__ == '__main__':
    if A[1] == 'show':
        lo, hi = map(int, A[2].split('-'))
        for i in range(lo, hi + 1): show(i, int(A[3]), int(A[4]))
    else: layers(A[1], span(A[2]), int(A[3]))
