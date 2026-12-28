# «Касания пальцев»: оркестр. Четыре клавиши, по одной на палец. Герой прыгает на клавишу, она звучит, и в окошке над ней просыпается игрушечный музыкант.
# blender -b -P gpu.py -- band.py show 1-3 64 100      кадры на показ: прыжок на первую клавишу, проснулся второй, финал
import sys, os; sys.path.insert(0, '.'); A = sys.argv[:]
from lib import *
import hd
D = {'__name__': 'x'}; exec(compile(open('./sea8.py', encoding='utf-8').read().split('\ndef main(')[0], 'd', 'exec'), D); detail = D['detail']
S = {'__name__': 'x'}; exec(compile(open('./sea.py', encoding='utf-8').read(), 's', 'exec'), S); group, newobjs = S['group'], S['newobjs']; sys.argv = A

KX = [-4.65, -1.55, 1.55, 4.65]                              # клавиши слева направо: указательный, средний, безымянный, мизинец
COL = ['#ff4b5c', '#ffd01c', '#33bd62', '#3485f2']           # цвет клавиши и окошка над ней
TINT = ['#ffd3cf', '#fff0c0', '#cdf3cf', '#cfe6ff']          # стенка окошка
KW, KT, KH = 2.8, 1.62, 1.16                                           # ширина клавиши и высота её верха
FZ, SP, RO, RI = 5.30, 6.74, 1.55, 1.25                      # пол окошка, где начинается арка, её наружный и внутренний радиус
FY = 1.75                                                    # передняя стенка с окошками
HS = .92                                                     # размер героя
def mt(n, *a, **k): return bpy.data.materials.get(n) or mat(n, *a, **k)
def cream(): return mt('cream', '#ffe9c4', .5, coat=.15)
def gold(): return mt('gold', '#f2b233', .26, .9)

# ---------- сцена
def pleats(x0, x1, z0, z1, y, m, n, amp, seed=0, swag=None):
    """занавес складками; swag(t): край по x на высоте t, чтобы занавес был подхвачен"""
    q = random.Random(seed); N, K = n * 14, 28; ph = [q.uniform(-.5, .5) for _ in range(n + 2)]; v = []
    for j in range(K + 1):
        t = j / K; a, b = swag(t) if swag else (x0, x1)
        for i in range(N + 1):
            u = i / N * n; k = int(u); f = math.sin(2 * math.pi * u + ph[k] * (1 - (u - k)) + ph[k + 1] * (u - k)); w = amp * min(1, (b - a) / (x1 - x0) + .25)
            v.append((a + (b - a) * i / N, y - w * (abs(f) ** .8 * math.copysign(1, f)), z0 + (z1 - z0) * t))
    return smooth(mesh('drape', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(K) for i in range(N)], m))
def hall():
    back = hd.cloth('dback', '#6f50d8', .9, 40, .2, .10, .5); side = hd.cloth('dside', '#d4305a', .85, 40, .2, .10, .6)
    pleats(-19, 19, -.4, 15, 7.2, back, 34, .30, 1)
    for s in (-1, 1):
        def swag(t, s=s):
            k = 3.4 - 1.7 * math.exp(-((t - .30) / .17) ** 2) + 1.5 * max(0, t - .45); a, b = sorted((s * 12.6, s * (12.6 - 1.25 * k))); return a, b
        pleats(-14.5, -10.2, -.2, 13, 3.4, side, 8, .26, 3 + s, swag)
        lathe([(.86, -.13), (.98, -.05), (.98, .05), (.86, .13)], gold(), (s * 11.35, 3.25, 3.75), 48, (0, R(s * 10), 0)).scale = (1.12, .62, 1)
    # доски сцены
    w = [mt(f'wood{i}', c, .42, coat=.15) for i, c in enumerate(('#e79a4d', '#dd8d42', '#efa75a'))]; q = random.Random(5)
    for i in range(-24, 25): box((i * .86, 0, -.1), (.84, 18, .2), w[q.randrange(3)], .02)
def hand_sign(c, i, m0, m1, s=1):
    """табличка с ладонью: нужный палец и большой цветные, остальные бледные"""
    def f():
        x, z, k = .78, .40, .16; L = [(px_ * (x - k) + k * math.cos(R(a)), pz * (z - k) + k * math.sin(R(a))) for px_, pz, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)) for a in range(a0, a0 + 91, 15)]
        plate([L], .06, mt('white', '#fff8ea', .5), (0, 0, 0), .03)
        def hand():
            L = [(-.20, .07, .235), (-.065, .10, .27), (.07, .085, .24), (.20, .03, .19)]; ball((0, 0, -.13), .245, m0, (1.06, .20, .82))
            for j, (x, z, l) in enumerate(L):
                if j != i: capsule((x, -.01, z - .12), (x * 1.18, -.02, z + l * .85), .062, .058, m0)
            x, z, l = L[i]; capsule((x, -.04, z - .16), (x * 1.18, -.05, z + l), .080, .076, m1); capsule((-.19, -.04, -.16), (-.40, -.05, .07), .080, .076, m1)
        group(newobjs(hand), (.04, -.05, -.02), (0, 0, 0), 1.20)
    return group(newobjs(f), c, (0, 0, 0), s)
def keyboard(down=None, lit=()):
    cr, go = cream(), gold()
    box((0, -.2, .20), (12.75, 2.95, .42), cr, .14); box((0, -1.62, .20), (12.3, .12, .12), go, .04); W = 6.55
    for s in (-1, 1): box((s * 6.34, -.2, .82), (.34, 2.9, 1.44), cr, .14)
    for i, x in enumerate(KX):
        z = -.13 if down == i else 0; m = mt(f'key{i}', COL[i], .38, coat=.3); hi = mt(f'pad{i}', TINT[i], .5, emit=1.1 if i in lit else 0)
        def f():
            box((0, 0, 0), (KW, 2.5, KH), m, .20, seg=5); lathe([(.01, 0), (.93, 0), (.96, .025), (.90, .05), (.01, .05)], hi, (0, .05, KH / 2 - .01), 72)
            hand_sign((0, -1.27, .02), i, mt(f'kd{i}', ('#ffc4c0', '#ffe48c', '#b4e6bb', '#b5d3fb')[i], .6), mt(f'ks{i}', ('#ef2f45', '#f08c00', '#1fa64e', '#1f6fe0')[i], .4), 1.06)
        group(newobjs(f), (x, -.2, KT - KH / 2 + z), (R(0) + 4, 0, 0))
def arch_(r, z0, zs, n=30): return [(-r, z0), (r, z0)] + [(r * math.cos(math.pi * j / n), zs + r * math.sin(math.pi * j / n)) for j in range(n + 1)]
def organ(lit=()):
    cr, go = cream(), gold(); pan = hd.cloth('dpan', '#5236b8', .9, 40, .2, .10, .5)
    pleats(-6.2, 6.2, .2, 5.2, FY + .55, pan, 13, .17, 2)
    for s in (-1, 1):      # колонны
        x = s * 6.28; lathe([(.50, 0), (.50, .30), (.40, .42), (.36, .55), (.36, 4.58), (.42, 4.70), (.50, 4.83), (.50, 5.0)], cr, (x, FY + .1, 0), 48)
        for z in (.48, 4.66): lathe([(.40, -.06), (.45, 0), (.40, .06)], go, (x, FY + .1, z), 48)
        lathe([(.58, 0), (.62, .06), (.62, .26), (.52, .34), (.20, .40), (.14, .50)], cr, (x + s * .0, FY + .1, FZ), 48) if 0 else None
    box((0, FY + .35, FZ - .17), (13.1, 2.3, .34), cr, .12); box((0, FY - .84, FZ - .17), (12.7, .10, .10), go, .04)
    for u in (-.13, .13): capsule((u - .06, FY - .90, FZ - .27), (u + .06, FY - .90, FZ - .07), .045, .045, mt('coral', '#ff6a4d', .5)) if 0 else None
    for i, x in enumerate(KX):
        on = i in lit; m = mt(f'key{i}', COL[i], .38, coat=.3); bk = mt(f'in{i}', TINT[i], .8)
        plate([[(a + x, b) for a, b in arch_(RO, FZ, SP)], [(a + x, b) for a, b in arch_(RI, FZ + .0, SP)][::-1]], 1.9, m, (0, FY + .35, 0), .05)
        plate([[(a + x, b) for a, b in arch_(RO - .02, FZ, SP)]], .08, bk, (0, FY + 1.32, 0), .0)
        tube([(x + a, FY - .64, b) for a, b in arch_(RI + .0, FZ + .03, SP)[1:] + [(-RI, FZ + .03)]], .075, cr, bez=False)
        bl = mt('bulb_on', '#ffe2a0', .3, emit=6) if on else mt('bulb_off', '#e9c98f', .35, coat=.4)
        P = [(math.cos(a) * (RO + RI) / 2, SP + math.sin(a) * (RO + RI) / 2) for a in [math.pi * j / 10 for j in range(11)]] + [(s * (RO + RI) / 2, SP - d) for s in (-1, 1) for d in (.48, .96)]
        for a, b in P: ball((x + a, FY - .66, b), .070, bl, seg=16).visible_shadow = False
        if on:
            a = area((x, FY - .9, SP + .95), (x, FY + .6, FZ + .6), 30 if i == 1 else 52, .8, '#fffaf0'); point((x, FY + .2, SP + .85), 7, '#fff4e0', .2)

# ---------- музыканты. Стоят на нуле, смотрят на зрителя. wake: 0 спит, 1 играет, t: ход игры от 0 до 1
def paint(n, c, r=.42, k=.18): return mt('t_' + n, c, r, coat=k)
def ink(): return mt('ink', '#1c1620', .32, coat=.3)
def B(c, r, m, s=(1, 1, 1), rot=(0, 0, 0)): return ball(c, r, m, s, tuple(R(a) for a in rot), 48)
def on(a, b, c, x, z, k=1.0): return (x, -k * b * math.sqrt(max(0, 1 - (x / a) ** 2 - (z / c) ** 2)), z)      # точка на яйце с полуосями a, b, c
def eyes(e, x, z, r, mood, w=1.0):
    for s in (-1, 1):
        if mood == 'open':
            p = on(*e, s * x, z); ball(p, r, ink(), (1, .45, 1.25)); ball((p[0] - r * .3, p[1] - r * .42, p[2] + r * .5), r * .28, mt('spark', '#ffffff', .3, emit=1), seg=12)
        else:
            u = 1 if mood == 'happy' else -1; tube([on(*e, s * x + d * r * 1.5 * w, z + u * r * .9 * (1 - d * d) - u * r * .4, 1.02) for d in (-1, -.5, 0, .5, 1)], r * .34, ink())
def grin(e, z, w, openk=0, y=1.0):
    if not openk: tube([on(*e, d * w, z + .45 * w * d * d, 1.015 * y) for d in (-1, -.5, 0, .5, 1)], .022, ink()); return
    p = on(*e, 0, z); ball((p[0], p[1] + .03, p[2]), w, mt('throat', '#6e1730', .5), (1.15, .35, .85 * openk)); ball((p[0], p[1] - .015, p[2] - w * .42 * openk), w * .62, mt('tongue2', '#ff7f86', .45), (1.1, .32, .5 * openk))
def bear(wake, t=0):
    m, l, d = paint('bear', '#b9672f'), paint('bearl', '#ffdca8'), paint('red', '#ff4b5c'); cr, go = cream(), gold(); q = math.sin(2 * math.pi * t)
    B((0, .22, .62), .56, m, (1, .85, 1.08))
    lathe([(.60, -.24), (.60, .24)], d, (0, -.36, .66), 64, (R(90), 0, 0)); lathe([(.555, 0), (.585, .01), (.585, .02)], paint('skin', '#fff4dd', .6, 0), (0, -.61, .66), 64, (R(90), 0, 0))
    for y in (-.60, -.12): tube([(.61 * math.cos(a), y, .66 + .61 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(40)]], .055, go, True)
    plate([[((.27 if i % 2 == 0 else .13) * math.sin(math.pi * i / 5), (.27 if i % 2 == 0 else .13) * math.cos(math.pi * i / 5)) for i in range(10)]], .02, d, (0, -.645, .66), .012)
    e = (.54, .49, .47)
    def f():
        B((0, 0, 0), 1, m, e)
        for s in (-1, 1): B((s * .40, .04, .36), .19, m, (1, .6, 1)); B((s * .40, -.06, .36), .115, l, (1, .4, 1))
        B((0, -.40, -.13), .21, l, (1.15, .7, .85)); ball((0, -.565, -.05), .07, ink(), (1.35, .7, .9)); eyes(e, .20, .08, .065, 'sleep' if wake < .5 else 'happy')
    group(newobjs(f), (0, -.02 - .06 * (1 - wake), 1.44 + .03 * q), (12 * (1 - wake), 7 * q * wake if wake else 9, 0))
    for s in (-1, 1):      # лапы с колотушками
        up = wake * (.5 + .5 * s * q); a = V((s * .50, .10, .98)); h = V((s * (.78 + .06 * up), -.38, .72 + .62 * up)) if wake else V((s * .74, -.30, .42)); k = a.lerp(h, .5) + V((s * .12, .05, -.08))
        tube([a, k, h], .135, m); ball(a, .135, m); ball(h, .165, m); tip = h + (V((-s * .16, -.42, .34 + .20 * up)) if wake else V((-s * .06, -.36, -.26))); capsule(h, tip, .035, .035, cr); ball(tip, .125, paint('felt', '#fff0d2', .85, 0))
def duck(wake, t=0):
    m, o = paint('duck', '#ffd42a'), paint('beak', '#ff7f24'); go = gold(); q = math.sin(2 * math.pi * t); w = paint('duckl', '#fff0b8')
    B((0, .10, .66), .60, m, (1, .92, .98)); B((0, -.12, .60), .47, w, (1, .82, .95))
    for s in (-1, 1): B((s * .26, -.36, .10), .19, o, (1.05, 1.35, .5))
    e = (.47, .44, .45)
    def f():
        B((0, 0, 0), 1, m, e)
        for x, a, r in ((-.07, -28, .9), (.0, 0, 1.15), (.07, 28, .9)): B((x, .02, .47), .06, m, (.75, .75, 2.1 * r), (0, a, 0))
        eyes(e, .19, .08, .068, 'open' if wake > .5 else 'sleep')
        if wake: B((0, -.50, -.05), .20, o, (1.25, 1.1, .34), (-10, 0, 0)); B((0, -.44, -.17), .17, o, (1.1, 1.0, .28), (16, 0, 0)); B((0, -.44, -.11), .13, mt('throat', '#6e1730', .5), (1.1, .9, .5))
        else: B((0, -.49, -.08), .20, o, (1.25, 1.1, .42))
    group(newobjs(f), (0, -.06 - .12 * (1 - wake), 1.50 - .12 * (1 - wake) + .03 * q), (20 * (1 - wake), 5 * q * wake if wake else -7, 0))
    for s in (-1, 1):      # крылья с маракасами
        g = .5 + .5 * s * q if wake else 0; a = V((s * .54, .02, .92)); h = V((s * .80, -.42, .98 + .22 * g)) if wake else V((s * .62, -.34, .40)); tube([a, a.lerp(h, .5) + V((s * .10, 0, -.05)), h], .13, m); ball(a, .13, m); ball(h, .15, m)
        def c():
            tl = paint('mar', '#12b3a6'); cr = cream(); capsule((0, 0, -.16), (0, 0, .26), .042, .042, cr); ball((0, 0, .46), .225, tl, (1, 1, 1.18), seg=48)
            for z, r_ in ((.40, .232), (.52, .232)): lathe([(r_ - .02, -.022), (r_ + .004, 0), (r_ - .02, .022)], cr, (0, 0, z), 48)
        group(newobjs(c), h + V((0, -.10, 0)), (14, s * (18 - 26 * g), 0) if wake else (62, s * 24, s * 10), 1.0)
def frog(wake, t=0):
    m, l = paint('frog', '#38b84e'), paint('frogl', '#e3f7a6'); cr, co = cream(), paint('coral', '#ff6a4d'); q = math.sin(2 * math.pi * t)
    B((0, .14, .54), .58, m, (1, .86, .92)); B((0, -.06, .48), .46, l, (1, .8, .9))
    for s in (-1, 1): B((s * .52, -.10, .18), .24, m, (1.0, 1.25, .75)); B((s * .56, -.40, .08), .17, m, (1.25, 1.2, .42))
    e = (.66, .50, .43)
    def f():
        B((0, 0, 0), 1, m, e)
        for s in (-1, 1):
            B((s * .31, -.08, .36), .20, m); eb = (s * .31, -.265, .39)
            if wake: ball(eb, .085, ink(), (1, .45, 1.2)); ball((eb[0] - .025, eb[1] - .035, eb[2] + .045), .025, mt('spark', '#ffffff', .3, emit=1), seg=12)
            else: tube([(eb[0] + d * .10, eb[1] - .005 + .03 * d * d, eb[2] - .06 + .06 * d * d) for d in (-1, -.5, 0, .5, 1)], .024, ink())
            p = on(*e, s * .47, -.08); B(p, .075, paint('cheek', '#ff8f8a', .7, 0), (1.2, .35, .8), (0, 0, s * 32))
        grin(e, -.10, .20 if wake else .26, .85 + .15 * q if wake else 0)
    group(newobjs(f), (0, -.02 - .10 * (1 - wake), 1.36 - .10 * (1 - wake) + .03 * q), (16 * (1 - wake), 6 * q * wake if wake else 6, 0))
    # гармошка
    w = (.50 + .12 * q if wake else .15); P = [V((x_ * w, -.66 - .02 * abs(x_), .62 + (.10 * (1 - x_ * x_) if wake else 0) - (.0 if wake else .20))) for x_ in [-1 + 2 * i / 16 for i in range(17)]]
    for i, p in enumerate(P): box(tuple(p), (w * .105 + .02, .40 if i % 2 else .32, .56 if i % 2 else .46), co if i % 2 else cr, .02, (0, R(-10 * (i / 8 - 1)) if wake else 0, 0))
    for s in (-1, 1):
        c = P[0 if s < 0 else -1] + V((s * .13, 0, -.01)); box(tuple(c), (.20, .46, .66), paint('squeeze', '#7a45d6'), .05, (0, R(s * -10 if wake else 0), 0))
        for j in range(3): ball((c.x - s * .0, c.y - .235, c.z + .19 - j * .19), .045, cr, (1, .5, 1), seg=20)
        a = V((s * .50, .02, .86)); h = c + V((s * .16, -.02, .02)); tube([a, a.lerp(h, .5) + V((s * .20, 0, .02)), h], .12, m); ball(a, .12, m); ball(h, .15, m)
def elephant(wake, t=0):
    m, l = paint('ele', '#5aa7f5'), paint('elel', '#ffb9c6'); cr, go = cream(), gold(); q = math.sin(2 * math.pi * t)
    B((0, .16, .60), .60, m, (1, .88, .98)); B((0, -.02, .54), .46, paint('elet', '#d9ecff'), (1, .86, .95))
    for s in (-1, 1):
        B((s * .32, -.36, .17), .22, m, (1, 1.15, .82))
        for k in (-1, 0, 1): B((s * .32 + k * .11, -.60 + .02 * abs(k), .11), .05, cr, (1, .5, 1))
        a = V((s * .50, .0, .88)); h = V((s * .76, -.30, .98 + .10 * s * q)) if wake else V((s * .56, -.34, .52)); tube([a, a.lerp(h, .5) + V((s * .08, 0, -.05)), h], .13, m); ball(a, .13, m); ball(h, .15, m)
    e = (.50, .47, .48)
    def f():
        B((0, 0, 0), 1, m, e)
        for s in (-1, 1):
            z = 14 * wake + 5 * q; B((s * (.62 + .05 * wake), .08, .04 + .06 * wake), .38, m, (.95, .22, 1.12), (0, s * -z, s * -16)); B((s * (.63 + .05 * wake), .005, .03 + .06 * wake), .28, l, (.95, .18, 1.12), (0, s * -z, s * -16))
        eyes(e, .21, .12, .062, 'happy' if wake else 'sleep')
        if wake: T = [(0, -.42, -.10), (.02, -.68, -.20), (.14, -.86, -.10), (.30, -.92, .10), (.44, -.92, .30)]; rr = [1.0, .92, .80, .70, .62]
        else: T = [(0, -.42, -.10), (.0, -.60, -.26), (.02, -.62, -.50), (.06, -.62, -.70), (.18, -.66, -.80)]; rr = [1.0, .90, .78, .68, .60]
        tube(T, .165, m, radii=rr); a, b = V(T[-2]), V(T[-1]); d = (b - a).normalized(); r_ = d.to_track_quat('Z', 'Y').to_euler()
        lathe([(.085, -.06), (.115, -.02), (.115, .03), (.10, .10), (.13, .22), (.22, .33), (.33, .39), (.345, .40), (.325, .405), (.20, .34), (.08, .20), (.01, .12)], go, tuple(b), 48, tuple(r_)).scale = (1.25,) * 3 if wake else (.8,) * 3
    group(newobjs(f), (0, -.04 - .10 * (1 - wake), 1.42 - .12 * (1 - wake) + .03 * q), (18 * (1 - wake), -5 * q * wake if wake else -6, 0))
BAND = [bear, duck, frog, elephant]
def band(lit=(), t=(0, 0, 0, 0)):
    for i, x in enumerate(KX):
        g = group(newobjs(lambda: BAND[i](1 if i in lit else 0, t[i])), (x, FY + .46, FZ), (0, 0, 0), 1.12)

# ---------- ноты, свет, камера
def note(c, col, s=1, rot=0, two=False):
    m = mt('n' + col, col, .3, coat=.4)
    def f():
        for x in ((-.26, .26) if two else (0,)): ball((x, 0, 0), .17, m, (1.25, .6, .92), (0, R(-20), 0)); capsule((x + .17, 0, .05), (x + .17, 0, .78), .04, .04, m)
        if two: box((.17, 0, .76), (.58, .09, .17), m, .03)
        else: tube([(.17, 0, .78), (.30, 0, .62), (.40, 0, .52), (.36, 0, .32)], .055, m)
    return group(newobjs(f), c, (0, rot, 0), s)
def fabric():
    for n, a in dict(cream=((5,) * 3, .22, .010, .07), gold=((9,) * 3, .2, .006, .15), t_bear=((7, 7, 2.2), .22, .010, .16), t_duck=((6,) * 3, .18, .010, .10), t_frog=((6,) * 3, .18, .010, .13), t_ele=((6,) * 3, .18, .010, .12), t_red=((6,) * 3, .18, .010, .10)).items():
        if n in bpy.data.materials: detail(n, *a)
    for i in range(4): detail(f'key{i}', (3.5,) * 3, .22, .012, .10)
    for i in range(4): detail(f'in{i}', (2.5,) * 3, .3, .02, .06)
    for i in range(3): detail(f'wood{i}', (9, .7, 9), .35, .014, .22)
def light(hero, at):
    sun((.42, .75, -.80), 3.1, '#fff0da', 2.5); area((-6, -14, 9), (0, 0, 3), 620, 5, '#fff2e0'); area((8, -13, 8), (1, 0, 3), 420, 5, '#ffe3d2')
    for x in (-11, 11): area((x, -1, 11), (x, 6, 4), 300, 3, '#ffd0e0')
    K = bpy.data.collections.new('hero')
    for o in hero: K.objects.link(o)
    for d, e, s, c in (((-4, -8, 3.6), 230, 2.2, '#fff0da'), ((2.5, -8, .5), 90, 3, '#ffd9c4'), ((-2.4, 2.6, 4.2), 260, 1.2, '#cfe8ff'), ((2.6, 2.6, 4.0), 160, 1.2, '#ffd2f0')):
        a = area(tuple(V(at) + V(d)), tuple(V(at) + V((0, 0, 1.6))), e, s, c); a.light_linking.receiver_collection = K
VW, CZ, HZ = 17.0, 4.32, 8.2      # сколько единиц помещается в кадр 16:9 по ширине на глубине ноль, середина кадра, высота камеры
def view(wide=1):
    c = camera((0, -25, HZ), (0, 0, HZ), 36 * 25 / VW); c.data.sensor_width = 36 * wide; c.data.shift_y = (CZ - HZ) / VW / wide; d = c.data.dof; d.use_dof = True; d.focus_distance = 25; d.aperture_fstop = .9; return c
def show(i, q, pc):
    s = setup(2560, 1440, samples=q, world='#cdbcff', strength=.42); r = s.render; r.resolution_percentage = pc; s.cycles.adaptive_threshold = .02 if pc > 60 else .05; s.cycles.max_bounces = 6; hd.fabrics(); hall(); h = Hero(); hd.skin(h)
    if i == 1:      # большой палец тянется к указательному: герой летит на красную клавишу, все спят
        keyboard(); organ(); band(); at = (KX[0] - .25, -.45, KT + .30)
        h.pose(loc=at, yaw=8, scale=HS, hip=(0, 0, 1.20), torso=(4, -5, 0), head=(-4, 4, 4), hands=((.98, -.30, 2.05), (-.95, -.30, 2.20)), elbow=((1, .1, -.4), (-1, .1, -.4)), feet=((.46, -.22, .62), (-.40, .30, .72)), footr=((-16, 0, 0), (34, 0, 0)), key=40, face='happy'); hd.mouth(h)
    if i == 2:      # жёлтая клавиша звучит, проснулась утка, медведь уже играет
        keyboard(1, (1,)); organ((0, 1)); band((0, 1), (.2, .25, 0, 0)); at = (KX[1], -.15, KT - .20)
        h.pose(loc=at, yaw=6, scale=HS, hip=(0, 0, 1.06), torso=(4, 0, 0), head=(-10, 0, 0), hands=((.88, -.45, 1.55), (-.88, -.45, 1.55)), elbow=((1, .1, -.5), (-1, .1, -.5)), feet=((.44, -.05, .383), (-.44, -.05, .383)), key=20, face='happy'); hd.mouth(h)
        note((KX[1] + 1.55, -.6, 3.3), '#ffd01c', .85, 12, True); note((KX[1] - 1.45, -.5, 4.05), '#ffe9a8', .7, -14); note((KX[0] + .7, .2, 4.35), '#ff8a90', .6, 10)
    if i == 3:      # играют все, герой танцует
        keyboard(None, (0, 1, 2, 3)); organ((0, 1, 2, 3)); band((0, 1, 2, 3), (.25, .10, .30, .20)); at = (0, -.75, KT + .62)
        h.pose(loc=at, yaw=-4, scale=HS * 1.02, hip=(0, 0, 1.24), torso=(-4, 0, 0), head=(-6, 5, 0), hands=((.98, -.30, 2.25), (-.98, -.30, 2.25)), elbow=((1, .1, -.3), (-1, .1, -.3)), feet=((.78, -.15, .62), (-.78, -.15, .62)), footr=((-14, -16, 0), (-14, 16, 0)), knee=((1, -1, 0), (-1, -1, 0)), key=160, face='happy'); hd.mouth(h)
        for c, col, k, a, tw in (((-3.1, -.8, 3.5), '#ff6a78', .9, -12, True), ((3.2, -.8, 3.6), '#4a97ff', .9, 14, False), ((-5.2, -.7, 3.0), '#ffd01c', .75, 10, False), ((5.2, -.7, 2.9), '#45d07a', .75, -10, True), ((1.75, -.9, 4.45), '#ffd01c', .65, 8, False)): note(c, col, k, a, tw)
        q_ = random.Random(4); cs = [mt('cf' + k, k, .6) for k in ('#ff5a7a', '#ffd23d', '#37d3c4', '#7fa8ff', '#fff1d6')]
        for _ in range(110):
            x, y, z = q_.uniform(-10, 10), q_.uniform(-4, -1.5), q_.uniform(1.6, 8.8)
            if abs(x) < 1.5 and z < 5.6 or abs(x) < 6.4 and 5.2 < z < 8.2: continue
            box((x, y, z), (.16, .012, .09), q_.choice(cs), 0, [q_.uniform(0, 6) for _ in range(3)])
    fabric(); light([o for o in h.parts if o.type != 'ARMATURE'] + h.extra, at); view()
    for m in bpy.data.materials:      # лампочки светятся сами, но сцену не освещают: так съёмка быстрее
        if m.use_nodes and any(n.type == 'BSDF_PRINCIPLED' and n.inputs['Emission Strength'].default_value > 0 for n in m.node_tree.nodes): m.cycles.emission_sampling = 'NONE'
    r.filepath = f"{os.environ.get('O', './')}show{i}.png"; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    lo, hi = (list(map(int, A[2].split('-'))) * 2)[:2]
    for i in range(lo, hi + 1): show(i, int(A[3]), int(A[4]))
