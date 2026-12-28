# «Рука назад»: рогатка и голодный бегемот. Отводишь руку, рогатка натягивается, бегемот открывает рот. Подержал, и фрукт летит в рот.
# blender -b -P gpu.py -- sling.py show 1-3 64 100      кадры на показ: натянул, фрукт летит, финал
import sys, os; sys.path.insert(0, '.'); A = sys.argv[:]
from lib import *
import hd, wear2
D = {'__name__': 'x'}; exec(compile(open('./sea8.py', encoding='utf-8').read().split('\ndef main(')[0], 'd', 'exec'), D); detail, blades = D['detail'], D['blades']; sys.argv = A
S = {'__name__': 'x'}; exec(compile(open('./sea.py', encoding='utf-8').read(), 's', 'exec'), S); group, newobjs = S['group'], S['newobjs']
H0 = {'__name__': 'x'}; exec(compile(open('./home.py', encoding='utf-8').read().split('\ndef room(')[0], 'h', 'exec'), H0); grad = H0['grad']; sys.argv = A

HS, HX, YAW = 1.46, -3.85, 58        # герой: размер, место, поворот к бегемоту
FORK = V((-1.25, -.80, 0)); TIP = 2.06; SPREAD = V((.42, -.46, 0))       # рогатка: где стоит, высота концов, развод рожек
WATER = -.62; BEAST = V((4.55, .9, -.50)); BS, BYAW = 1.62, -39
def mt(n, *a, **k): return bpy.data.materials.get(n) or mat(n, *a, **k)
def far(o): o.visible_shadow = False; return o

# ---------- саванна и пруд
def outline(cx, cy, rx, ry, seed, n=140, k=.035, p=2.6):
    o = []
    for i in range(n):
        a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a); m = (abs(c) ** p + abs(s) ** p) ** (-1 / p) * (1 + k * math.sin(3 * a + seed) + k * .6 * math.sin(5 * a + seed * 2)); o.append((cx, cy, rx * c * m, ry * s * m))
    return o
def land(cx, cy, rx, ry, z, seed, top, side, lip=.32):
    """берег: ровный верх, круглый край, песок у воды"""
    O = outline(cx, cy, rx, ry, seed); n = len(O); prof = [(0, 0), (-.9, 0), (-.45, -.01), (-.18, -.05), (-.04, -.14), (.03, -.28), (.10, -.42), (.30, -.56), (.70, -.74), (1.2, -1.2)]
    vs = [(cx, cy, z)]; fs = []
    for d, h in prof[1:]:
        for _, _, x, y in O: L = math.hypot(x, y); q = 1 + d / L; vs.append((cx + x * q, cy + y * q, z + h))
    fs += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(len(prof) - 2): fs += [(1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n) for i in range(n)]
    o = smooth(mesh('land', vs, fs, top)); o.data.materials.append(side)
    for f in o.data.polygons:
        if f.index >= n + 4 * n: f.material_index = 1
    o.data.update(); return o
def acacia(x, y, z, s, seed):
    q = random.Random(seed); b = mt('bark', '#a8663f', .85); lf = [mt('acA', '#6fbf4a', .85), mt('acB', '#8ed053', .85)]
    def f():
        tube([(0, 0, -.2), (.08, 0, 1.3), (-.05, 0, 2.3)], .17, b, radii=[1.5, 1, .8])
        for dx, dz in ((-1.3, 3.5), (1.25, 3.7), (.1, 3.9)): tube([(-.02, 0, 1.7), (dx * .45, 0, 2.7), (dx, 0, dz)], .11, b, radii=[1.2, .9, .6])
        for i, (dx, dz, r) in enumerate(((-1.55, 3.65, 1.25), (1.5, 3.85, 1.3), (0, 4.25, 1.6), (-.5, 3.8, 1.2), (.6, 3.75, 1.2))): ball((dx, q.uniform(-.3, .3), dz), r, lf[i % 2], (1.15, .9, .40), seg=40)
    return group(newobjs(f), (x, y, z), (0, 0, q.uniform(-25, 25)), s)
def world():
    far(mesh('sky', [(-120, 95, -30), (120, 95, -30), (120, 95, 70), (-120, 95, 70)], [(0, 1, 2, 3)], grad('sky', [(0, '#ffe2ae'), (.12, '#ffe9c2'), (.30, '#c6ecea'), (.62, '#6fcbe8'), (1, '#3fa3df')], 3, 36, 1.0))).visible_diffuse = False
    for c, s, k in (((-19, 84, 24), 1.05, 5), ((25, 86, 25.5), .9, 2)): S['cloud'](c, s, k)
    for x, y, sx, sz, c in ((-34, 80, 30, 11, '#e9c6b4'), (30, 82, 34, 12.5, '#e6bfb6'), (4, 76, 30, 7.4, '#efd3a6'), (-26, 60, 24, 6.0, '#d9d68a'), (30, 58, 26, 6.4, '#cfd384')): far(ball((x, y, -1), 1, mt('hill' + c, c, 1), (sx, 6, sz), seg=64))
    gr = mt('grass', '#8fcb4a', .9); gf = mt('grassf', '#b5d35c', .9); sd = mt('sand', '#f3cf8f', .9)
    land(0, 38, 60, 19, .15, 1.0, gf, sd); land(-8.3, 1.2, 8.35, 6.6, 0, 2.2, gr, sd)
    acacia(-16.2, 27, .1, 1.6, 3); acacia(13.2, 27, .1, 1.75, 4); acacia(4.0, 34, .1, 1.2, 8)
    # вода
    w = mt('water', '#27b3bf', .10, coat=.6); n = w.node_tree.nodes; l = w.node_tree.links; b = n['Principled BSDF']; g = n.new('ShaderNodeNewGeometry'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.55, 1.5, 1); l.new(g.outputs['Position'], mp.inputs[0])
    z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.2; z.inputs['Detail'].default_value = 2; l.new(mp.outputs[0], z.inputs[0]); u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .22; u.inputs['Distance'].default_value = .12; l.new(z.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = srgb('#1fa3b8'); r.color_ramp.elements[1].color = srgb('#5fdccb'); r.color_ramp.elements[0].position = .40; r.color_ramp.elements[1].position = .66; l.new(z.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    mesh('water', [(-60, -14, WATER), (60, -14, WATER), (60, 60, WATER), (-60, 60, WATER)], [(0, 1, 2, 3)], w)
    # кувшинки и камыш
    pad, pk, ye = mt('lily', '#4fb257', .6), mt('lilyf', '#ff8fb8', .5), mt('lilyc', '#ffd23d', .5)
    for x, y, s, fl in ((1.6, -2.6, .55, 0), (2.7, -3.3, .72, 1), (7.6, -2.9, .66, 0), (7.5, 6.5, .8, 1), (.9, 8.5, .8, 0)):
        L = [(0, 0)] + [(s * math.cos(a), s * math.sin(a)) for a in [R(20 + i * 320 / 40) for i in range(41)]]; plate([L], .03, pad, (x, y, WATER + .04), .02, (0, 0, x))
        if fl:
            for ring, k, t in ((8, .30, 35), (6, .20, 62)):
                for i in range(ring): a = 2 * math.pi * i / ring + k; ball((x + k * .75 * math.cos(a) * s * 1.5, y + k * .75 * math.sin(a) * s * 1.5, WATER + .10 + .12 * (62 - t < 1) + .06), .17 * s * 1.4, pk, (1.25, .55, .22), (0, -R(t), a), seg=16)
            ball((x, y, WATER + .24), .09, ye, seg=16)
    q = random.Random(5); st, ct = mt('reed', '#5fae4b', .8), mt('cat', '#9a5a34', .9)
    for i in range(7):
        x, y = 7.55 + q.uniform(0, 1.3), 3.4 + q.uniform(-.5, .5); h = q.uniform(1.6, 2.7); b_ = q.uniform(-.15, .25); tube([(x, y, WATER - .2), (x + b_ * .3, y, h * .5), (x + b_, y, h)], .035, st)
        if i % 2 == 0: capsule((x + b_ * .92, y, h - .25), (x + b_, y, h + .12), .10, .10, ct)
        else: tube([(x, y, WATER), (x - b_ * 2, y, h * .5), (x - .5 - b_, y, h * .72)], .06, st, radii=[1, 1.1, .15])
    # трава пучками по краю берега
    q = random.Random(9); tm = mt('tuft', '#6db63c', .9)
    for x, y, s in ((-8.1, -2.0, .8), (-5.4, -3.6, 1.0), (-1.0, 2.6, .8), (-.75, -2.6, .75), (-6.6, 4.4, 1.0), (-2.9, -4.2, .8)):
        for i in range(9): a = q.uniform(0, 6.28); r_ = q.uniform(.02, .16) * s; h = q.uniform(.28, .5) * s; tube([(x + r_ * math.cos(a), y + r_ * math.sin(a), -.05), (x + r_ * 1.6 * math.cos(a), y + r_ * 1.6 * math.sin(a), h * .6), (x + r_ * 3.0 * math.cos(a), y + r_ * 3.0 * math.sin(a), h)], .035 * s, tm, radii=[1.1, 1, .1])

# ---------- фрукты, центр в нуле, радиус около .42
def melon(r=.44):
    o = ball((0, 0, 0), r, mt('melA', '#5cc04a', .35, coat=.4), (1.14, 1, 1), seg=400); o.data.materials.append(mt('melB', '#1f7a3a', .35, coat=.4))
    for p in o.data.polygons:
        c = p.center / r; a = math.atan2(c.z, c.y); w = .16 * math.sin(9 * c.x + 3 * math.sin(2 * a)); p.material_index = 1 if math.sin(9 * a + 3 * w * 2.2) > .30 and abs(c.x) < .985 else 0
    tube([(.48, 0, .02), (.58, .02, .08), (.60, .02, .17)], .03, mt('stalk', '#8a6a35', .8))
def orange():
    ball((0, 0, 0), .37, mt('oran', '#ff9a1f', .45, coat=.3), (1, 1, .95), seg=48); leaf((0, 0, .34), 20); leaf((0, 0, .34), 170)
def leaf(p, a, k=1): ball((p[0] + .13 * k * math.cos(R(a)), p[1] + .13 * k * math.sin(R(a)), p[2] + .05), .16 * k, mt('leaf', '#46a83f', .6), (1, .5, .12), (0, R(-18), R(a)), seg=20)
def apple():
    lathe([(.01, -.27), (.10, -.31), (.22, -.27), (.34, -.08), (.37, .10), (.30, .27), (.17, .33), (.06, .27), (.01, .23)], mt('appl', '#ee3a35', .3, coat=.5), (0, 0, 0), 48, sub=2); tube([(0, 0, .22), (.02, 0, .36), (.07, 0, .46)], .028, mt('stalk', '#8a6a35', .8)); leaf((.03, 0, .36), -20)
def pear():
    lathe([(.01, -.38), (.14, -.38), (.31, -.26), (.35, -.08), (.27, .13), (.18, .30), (.12, .42), (.01, .45)], mt('pear', '#c9d93a', .4, coat=.35), (0, 0, 0), 48, sub=2); tube([(0, 0, .42), (.02, 0, .54), (.06, 0, .60)], .026, mt('stalk', '#8a6a35', .8)); leaf((.02, 0, .50), 10, .9)
def banana():
    y, k = mt('bana', '#ffd52e', .45, coat=.25), mt('banat', '#7a5a2a', .8)
    for j, d in enumerate((-.13, .05, .2)): P = [(.50 * math.cos(a), d, .42 + .50 * math.sin(a) + .03 * j) for a in [R(200 + i * 140 / 10) for i in range(11)]]; tube(P, .115, y, radii=[.35, .75, .95, 1, 1, 1, 1, 1, .95, .75, .35]); ball(P[0], .045, k, seg=12)
    tube([(.45, -.13, .25), (.52, .04, .33), (.60, .05, .42)], .06, k, radii=[1, 1.1, .8])
def pineapple():
    m = mt('pine', '#f2a62a', .6); n, K = 96, 48; vs = []
    for j in range(K + 1):
        t = math.pi * j / K; z = -math.cos(t); r = math.sin(t) ** .75
        for i in range(n): a = 2 * math.pi * i / n; b = abs(math.sin(5 * a + 5 * z)) * abs(math.sin(5 * a - 5 * z)); q = 1 + .10 * b; vs.append((.31 * r * q * math.cos(a), .31 * r * q * math.sin(a), .40 * z))
    smooth(mesh('pine', vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(K) for i in range(n)], m)); g = mt('pinel', '#3f9f49', .6)
    for ring, k, h in ((7, .16, .22), (6, .10, .34), (3, .04, .42)):
        for i in range(ring): a = 2 * math.pi * i / ring + k * 9; c, s = math.cos(a), math.sin(a); tube([(.05 * c, .05 * s, .34), (k * c, k * s, .38 + h * .6), (k * 1.8 * c, k * 1.8 * s, .38 + h)], .055, g, radii=[1, .9, .08])
def berry():
    m = mt('berr', '#f0354a', .35, coat=.45); pr = [(.01, -.40), (.08, -.37), (.21, -.18), (.31, .06), (.31, .20), (.20, .30), (.01, .31)]; lathe(pr, m, (0, 0, 0), 48, sub=2); s = mt('seed', '#ffe08a', .5)
    for j, (z, r) in enumerate(((-.24, .165), (-.10, .245), (.05, .30), (.18, .30))):
        for i in range(6 + j * 2): a = 2 * math.pi * (i + .5 * (j % 2)) / (6 + j * 2); ball((r * math.cos(a), r * math.sin(a), z), .022, s, (1, 1, 1.5), seg=10)
    for i in range(6): leaf((0, 0, .29), i * 60, 1.0)
FRUIT = dict(melon=melon, orange=orange, apple=apple, pear=pear, banana=banana, pineapple=pineapple, berry=berry)
def fruit(n, loc, rot=(0, 0, 0), s=1): return group(newobjs(FRUIT[n]), loc, rot, s)
def crate(at, yaw=0, full=1):
    w = [mt(f'wood{i}', c, .8) for i, c in enumerate(('#d99a55', '#cf8d49', '#e2a764'))]; X, Y, Z = 1.0, .62, .82
    def f():
        for s in (-1, 1):
            for i in range(3):
                box((0, s * Y, .16 + i * .27), (2 * X + .1, .08, .22), w[i], .025); box((s * X, 0, .16 + i * .27), (.08, 2 * Y, .22), w[(i + 1) % 3], .025)
            for t in (-1, 1): box((s * X, t * (Y + .02), Z / 2), (.17, .17, Z + .06), w[1], .03)
        box((0, 0, .06), (2 * X, 2 * Y, .08), w[0], .02)
    g = group(newobjs(f), at, (0, 0, yaw), 1)
    for n, p, r, s in (('orange', (-.62, -.22, .82), (0, 0, 40), .95), ('pineapple', (.52, .16, 1.02), (0, 24, 0), 1.08), ('apple', (.02, -.28, .86), (8, -10, 0), .95), ('pear', (-.35, .26, 1.0), (0, -22, 0), 1.0), ('berry', (.66, -.30, .84), (0, 12, 0), .9), ('banana', (-.02, .10, 1.06), (0, 8, 14), .9))[:full * 6]: e = fruit(n, p, r, s); e.parent = g
    return g

# ---------- рогатка
def fork():
    b = mt('forkw', '#b8703a', .7); t = mt('tape', '#ff5b47', .6); c = FORK; pts = [c + V((0, 0, -.3)), c + V((.02, 0, .45)), c + V((0, 0, .98))]; tube([tuple(p) for p in pts], .20, b, radii=[1.15, 1.0, 1.05])
    for s in (-1, 1): e = c + SPREAD * s + V((0, 0, TIP)); tube([tuple(c + V((0, 0, .88))), tuple(c + SPREAD * s * .72 + V((0, 0, 1.26))), tuple(c + SPREAD * s * 1.02 + V((0, 0, 1.66))), tuple(e)], .165, b, radii=[1.15, 1.05, .95, .95]); ball(tuple(e + V((0, 0, .02))), .175, b, (1, 1, .8)); tube([tuple(e + V((0, 0, -.30))), tuple(e + V((0, 0, -.12)))], .185, t, bez=False)
    tube([tuple(c + V((.01, 0, .30))), tuple(c + V((.01, 0, .62)))], .228, t, bez=False)
    for i in range(8): a = i * .785; S['rock']((c.x + .36 * math.cos(a), c.y + .32 * math.sin(a), .02), (.17, .15, .12), mt('peb', '#cfc4b4', .9), i, .2, 3)
def tips(): return [FORK + SPREAD * s + V((0, 0, TIP - .21)) for s in (-1, 1)]
def band(p, back, tight=1):
    """резинка от рожек к кожанке в точке p. back: куда тянут, tight 0: провисла"""
    m = mt('rubber', '#ffc531', .45, coat=.3); le = mt('leather', '#8a4a2b', .75); back = V(back).normalized(); side = V((-back.y, back.x, 0)).normalized(); O = []
    for s, t in zip((-1, 1), tips()):
        e = p + side * (.27 * (1 if side.dot(SPREAD * s) > 0 else -1)); L = (e - t).length; mid = [t.lerp(e, k) + V((0, 0, -(1 - tight) * 4 * .55 * k * (1 - k))) for k in (0, .25, .5, .75, 1)]; O.append(tube([tuple(x) for x in mid], .075 - .010 * min(3, L), m)); O.append(ball(tuple(t), .10, m, seg=16))
    o = ball(tuple(p), .33, le, (.24, 1.0, .74), (0, 0, 0)); o.rotation_euler = back.to_track_quat('X', 'Z').to_euler(); return O + [o]

# ---------- бегемот. Смотрит на -Y, вода примерно на .0
def sup(c, s, p=2.6, n=48):
    e = 2 / p; f = lambda v: math.copysign(abs(v) ** e, v); K = n // 2; vs = []
    for j in range(K + 1):
        b = -math.pi / 2 + math.pi * j / K
        for i in range(n): a = 2 * math.pi * i / n; vs.append((c[0] + s[0] * f(math.cos(b)) * f(math.cos(a)), c[1] + s[1] * f(math.cos(b)) * f(math.sin(a)), c[2] + s[2] * f(math.sin(b))))
    return vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(K) for i in range(n)]
def blob(parts, m, vox=.03, it=14):
    vs, fs = [], []
    for v, f in parts: k = len(vs); vs += v; fs += [tuple(i + k for i in q) for q in f]
    o = mesh('blob', vs, fs, m); a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = vox; a.use_smooth_shade = True; a = o.modifiers.new('s', 'SMOOTH'); a.factor = .5; a.iterations = it; return o
def hippo(at, op=0, eyes='open', yaw=BYAW, puff=0, look=(0, 0), nod=0, s=BS):
    """op: рот от 0 до 1, puff: надутые щёки"""
    m = mt('hip', '#a192e4', .68); pk = mt('hipp', '#ff9fae', .5, coat=.2); dp = mt('hipd', '#c9486a', .6); w = mt('tooth', '#fff8e8', .3, coat=.4); k = mt('eyek', '#17131c', .08, coat=1); wh = mt('eyeh', '#ffffff', .3, emit=.6); bl = mt('blush', '#ff8fb0', .8)
    hinge = V((0, .05, 1.05)); up, dn = -23 * op + nod, 32 * op
    def body(): blob([sup((0, 1.75, .15), (1.28, 1.75, 1.22), 2.2), sup((0, .62, .72), (.92, .8, .86), 2)], m); lathe([(.20, 0), (.12, .3), (.05, .5)], m, (0, 3.35, .75), 20, (R(-60), 0, 0))
    def head():
        blob([sup((0, 0, 1.36), (.76, .72, .66), 2.1), sup((0, -.95, 1.36), (.90 + .12 * puff, .70, .52), 2.5)] + [sup((u * .40, -.14, 2.02), (.27, .27, .30), 2) for u in (-1, 1)] + [sup((u * .40, -1.30, 1.78), (.24, .26, .20), 2) for u in (-1, 1)], m)
        for u in (-1, 1):
            ball((u * .42, -1.47, 1.86), .085, mt('nost', '#5a4a92', .8), (1, .6, 1), (R(-35), 0, 0), seg=20)
            ball((u * .70, .22, 1.92), .21, m, (.62, .45, 1), (0, R(u * 26), 0)); ball((u * .70, .15, 1.93), .13, pk, (.62, .4, 1), (0, R(u * 26), 0))
            ball((u * (.84 + .12 * puff), -.92, 1.42), .17, bl, (.25, 1.1, .8), (0, 0, 0))
            c = V((u * .41, -.31, 2.10))
            if eyes == 'open': ball(tuple(c + V((0, -.02, 0))), .185, k, (.86, .55, 1.12)); ball(tuple(c + V((-.05, -.115, .085))), .052, wh, seg=14); ball(tuple(c + V((.05, -.10, -.05))), .02, wh, seg=12)
            else: tube([tuple(c + V((x, -.06 - .03 * (1 - (x / .15) ** 2), z))) for x, z in ((-.15, -.05), (-.08, .06), (0, .10), (.08, .06), (.15, -.05))], .032, k)
        blob([sup((0, -.92, .92), (.72, .56, .10), 3)], pk, .03, 6); op > .08 and ball((0, -.25, 1.0), .55, dp, (1.05, .7, .55))
        for u in (-1, 1): ball((u * .30, -1.28, .86), .12, w, (.9, .7, 1.25), seg=20)
    def jaw():
        blob([sup((0, -.82, .72), (.78, .70, .26), 2.7), sup((0, -.12, .72), (.62, .45, .30), 2)], m); blob([sup((0, -.82, .93), (.63, .55, .08), 3)], pk, .03, 6); ball((0, -.74, .99), .40, mt('tong', '#ff7486', .4, coat=.3), (.95, 1.15, .24)); op > .08 and ball((0, -.05, .85), .5, dp, (.86, .7, .5))
        for u in (-1, 1): ball((u * .46, -1.20, 1.02), .13, w, (.9, .8, 1.35), seg=20)
    g = group(newobjs(body), (0, 0, 0))
    for f, a in ((head, up), (jaw, dn)):
        e = group(newobjs(f), (0, 0, 0)); e.matrix_world = M.Translation(hinge) @ M.Rotation(R(look[0]) if f is head or 1 else 0, 4, 'Z') @ M.Rotation(R(a), 4, 'X') @ M.Translation(-hinge); e.parent = g
    g.location = at; g.rotation_euler = (0, 0, R(yaw)); g.scale = (s,) * 3
    bpy.context.view_layer.update(); return g
def rings(c, r0, n=3):
    m = mt('ring', '#d9fff6', .4)
    for i in range(n): r = r0 + i * .55; o = tube([(c[0] + r * 1.05 * math.cos(a) * (1 + .02 * math.sin(4 * a + i)), c[1] + r * .95 * math.sin(a), WATER + .012) for a in [R(j * 10) for j in range(36)]], .035 - .009 * i, m, closed=True); o.scale.z = 1; far(o)

def mouth(h):
    """открытая улыбка, как hd.mouth, но для любого размера героя"""
    import bmesh
    o = [q for q in h.extra if q.type == 'MESH' and abs(q.scale[0] - 1.25) < .01][0]; k = h.rig.scale[0]; p = o.location.copy(); q = o.rotation_euler.to_quaternion(); up, fw = q @ V((0, 0, 1)), q @ V((0, -1, 0)); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .045 * k), plane_no=(0, 0, 1), clear_outer=True); bmesh.ops.holes_fill(bm, edges=bm.edges); bm.to_mesh(o.data); bm.free(); o.scale = (1.45, .22, 1.35); o.location = p + up * .05 * k
    t = ball(p - up * .062 * k + fw * .014 * k, .075 * k, mt('tongue', '#ff7f86', .45), (1.25, .32, .62), o.rotation_euler[:]); t.visible_shadow = False; h.extra.append(t)

# ---------- герой у рогатки. a: рука назад в градусах
def shooter(h, a, face, key=0, other=None, head=(0, 0, 0), torso=(0, 0, 0), yaw=YAW, x=HX):
    d = V((-math.sin(R(a)), -.58, -math.cos(R(a)))).normalized(); d = M.Rotation(R(-yaw), 3, 'Z') @ d; sh = V((-.342, 0, 1.03 + .569)); hand = sh + d * 1.25
    h.pose(loc=(x, 0, 0), yaw=yaw, hip=(0, 0, 1.03), torso=torso, head=head, hands=(other or (.80, -.42, 1.12), tuple(hand)), elbow=((.6, .4, -.6), (-.3, .8, -.2)), feet=((.33, -.10, .383), (-.33, .12, .383)), key=key, face=face, scale=HS)
    if face == 'happy': mouth(h)
    b = h.b['Hand.R']; w = h.rig.matrix_world; return w @ b.head, w @ b.tail

def fabric():
    for n, a in dict(grass=((3,) * 3, .6, .05, .16), grassf=((1.2,) * 3, .5, .06, .10), sand=((7,) * 3, .4, .02, .10), forkw=((3, 3, 1), .5, .03, .28), tape=((7,) * 3, .3, .012, .12), leather=((9,) * 3, .5, .02, .22), hip=((9,) * 3, .35, .02, .13), peb=((4,) * 3, .4, .02, .15), bark=((3, 3, 1), .5, .04, .22), acA=((4,) * 3, .9, .12, .22), acB=((4,) * 3, .9, .12, .22), cloud=((1.1,) * 3, .5, .12, .03), oran=((26,) * 3, .35, .012, .06), melA=((8,) * 3, .1, .01, .10), melB=((8,) * 3, .1, .01, .12), pear=((14,) * 3, .1, .01, .10), appl=((7,) * 3, .05, .01, .14), lily=((6,) * 3, .3, .01, .14)).items():
        if n in bpy.data.materials: detail(n, *a)
    for i in range(3): detail(f'wood{i}', (3, 12, 12), .5, .02, .22) if f'wood{i}' in bpy.data.materials else None
def light():
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = srgb('#d8ecff'); b.inputs[1].default_value = .50
    sun((.62, .60, -.66), 4.1, '#ffe4ba', 1.2); area((-4, -14, 7), (-1, 0, 2), 420, 7, '#fff0e0'); area((9, -10, 7), (5, 0, 1.5), 240, 5, '#ffe6d0')
def rim_light(os, p):
    K = bpy.data.collections.new('hero')
    def add(o):
        if o.type in ('MESH', 'CURVE') and o.name not in K.objects: K.objects.link(o)
        for c in o.children: add(c)
    for o in os: add(o)
    for d, e, s, c in (((-4, -8, 3.6), 260, 2.2, '#fff0da'), ((2.5, -8, .5), 95, 3, '#ffe0c4'), ((-2.6, 3, 4.4), 300, 1.2, '#fff0d0')):
        a = area(tuple(V(p) + V(d)), tuple(V(p) + V((0, 0, 1.6))), e, s, c); a.light_linking.receiver_collection = K
def view(wide=1):
    c = camera((0, -24, 5.4), (0, 0, 5.4), 50); c.data.sensor_width = 36 * wide; c.data.shift_y = -2.25 / 17.28 / wide; c.data.dof.use_dof = True; c.data.dof.focus_distance = 24; c.data.dof.aperture_fstop = 1.0; return c
def splash(p, n=16, seed=1, k=1):
    q = random.Random(seed); m = mt('drop', '#c9f6ff', .08, coat=1)
    for i in range(n): a = q.uniform(0, 6.28); r = q.uniform(.2, .75) * k; ball((p[0] + r * math.cos(a), p[1] + r * math.sin(a) * .6, p[2] + q.uniform(.0, .8) * k), q.uniform(.04, .10) * k, m, (1, 1, 1.25), seg=14)
def fountain(p, h, side):
    m = mt('jet', '#a9ecff', .06, coat=1); P = [V(p) + V((side * .75 * t, -.1 * t, h * (1 - (1 - t * 1.25) ** 2) / 1)) for t in [i / 14 for i in range(15)]]; tube([tuple(x) for x in P], .13, m, radii=[(.7 + .75 * i / 14) * min(1, (14.6 - i) / 3.2) ** .6 for i in range(15)])
    q = random.Random(int(side * 7) + 20)
    for i in range(38): t = q.uniform(.55, 1.55); c = V(p) + V((side * .75 * t + q.uniform(-.28, .28), q.uniform(-.3, .3), h * (1 - (1 - t * 1.25) ** 2) + q.uniform(-.2, .3))); ball(tuple(c), q.uniform(.05, .13), m, (1, 1, 1.2), seg=14)
def rainbow():
    for i, c in enumerate(('#ff7d78', '#ffb05e', '#ffe27a', '#8fdc92', '#7cc4f2', '#b7a0ee')): r = 27 - i * 1.0; m = grad(f'rb{i}', [(0, c), (1, c)], 0, 1, .95); o = tube([(9 + r * math.cos(a), 72, -6 + r * math.sin(a)) for a in [math.pi * j / 60 for j in range(61)]], .52, m); far(o); o.visible_diffuse = o.visible_glossy = False

def show(i, q, pc):
    s = setup(2560, 1440, samples=q); r = s.render; r.resolution_percentage = pc; s.cycles.adaptive_threshold = .02; s.cycles.max_bounces = 6; hd.fabrics(); world(); fork(); h = Hero(); hd.skin(h); C = []; mouth_ = BEAST + V((-1.5, -1.1, 1.75))
    if i == 1:      # рука назад, рогатка натянута, бегемот раскрыл рот
        hb, ht = shooter(h, 62, 'smile', -35, head=(-4, 0, -20)); mid = (tips()[0] + tips()[1]) / 2; d = (mid - ht).normalized(); p = ht + d * .05; C += band(p, -d); C.append(fruit('melon', p + d * .44 + V((0, .12, -.12)), (0, 0, 20), .95)); C.append(hippo(BEAST, 1, look=(-4, 0))); C.append(crate((-7.25, 1.7, 0), 8)); rings((4.9, 1.9), 2.5)
    if i == 2:      # отпустил: фрукт летит прямо в рот
        shooter(h, 34, 'happy', 120, other=(1.15, -.50, 1.95), head=(-6, 0, -14)); mid = (tips()[0] + tips()[1]) / 2; C += band(mid + V((.55, 0, .05)), (1, 0, .1), .8); C.append(fruit('melon', V((1.15, -.55, 2.75)), (20, 35, 10), .95)); C.append(hippo(BEAST, 1, look=(-4, 0), nod=-3)); C.append(crate((-7.25, 1.7, 0), 8)); rings((4.9, 1.9), 2.5); splash((2.6, .2, WATER), 9, 3, .7)
    if i == 3:      # наелся: фонтан, герой танцует у него на голове
        B = V((3.7, .9, -.50)); g = hippo(B, 0, 'happy', yaw=-58, puff=1); C.append(g); w = g.matrix_world; top = w @ V((0, 1.62, 1.36)); rainbow(); rings((B.x + .7, 1.7), 2.9, 3)
        h.pose(loc=tuple(top - V((0, 0, .05))), yaw=-8, hip=(0.04, 0, 1.06), torso=(0, 5, 0), head=(-4, -7, 4), hands=((1.05, -.25, 2.35), (-1.22, -.25, 1.95)), elbow=((.6, .3, -.5), (-.6, .3, -.5)), feet=((.31, 0, .383), (-.36, -.10, .62)), footr=((0, 0, 0), (18, 0, 0)), key=60, face='happy', scale=1.3); mouth(h)
        for u in (-1, 1): fountain(tuple(w @ V((u * .42, -1.40, 1.94))), 2.1 + .25 * u, -1.25 + 1.15 * u)
        C.append(crate((-5.4, .4, 0), 8, 0)); splash((B.x - 2.1, -1.2, WATER), 10, 4, .8)
    fabric(); light(); rim_light([o for o in h.parts if o.type != 'ARMATURE'] + h.extra + C, (HX, 0, 0)); s.frame_set(1); view(); r.filepath = f"{os.environ.get('O', './')}show{i}.png"; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    lo, hi = (A[2].split('-') * 2)[:2] if '-' not in A[2] else A[2].split('-')
    for i in range(int(lo), int(hi) + 1): show(i, int(A[3]), int(A[4]))
