# «Рука назад»: ярмарочный тир. Отводишь руку, рогатка натягивается и на навесе загораются лампочки. Подержал, и мяч сбивает банку.
# bash show.sh 1 64 100      кадры на показ: 1 натянул, 2 попал, 3 финал с кубком
import sys, os; sys.path.insert(0, '.'); A = sys.argv[:]
from lib import *
import hd, wear2
D = {'__name__': 'x'}; exec(compile(open('./sea8.py', encoding='utf-8').read().split('\ndef main(')[0], 'd', 'exec'), D); detail, blades = D['detail'], D['blades']; sys.argv = A
S = {'__name__': 'x'}; exec(compile(open('./sea.py', encoding='utf-8').read(), 's', 'exec'), S); group, newobjs = S['group'], S['newobjs']
H0 = {'__name__': 'x'}; exec(compile(open('./home.py', encoding='utf-8').read().split('\ndef room(')[0], 'h', 'exec'), H0); grad = H0['grad']; sys.argv = A

HS, HX, YAW = 1.46, -3.85, 58        # герой: размер, место, поворот к тиру
FORK = V((-1.25, -.80, 0)); TIP = 2.06; SPREAD = V((.42, -.46, 0))       # рогатка: где стоит, высота концов, развод рожек
SX, SY, TOP = 5.15, 1.5, 1.42         # тир: середина прилавка, глубина, высота
CR, CH = .47, .98; COLS = ['#ff5a4f', '#ffc62e', '#17b3a6', '#8a62e0', '#3f8ff0']
def mt(n, *a, **k): return bpy.data.materials.get(n) or mat(n, *a, **k)
def far(o): o.visible_shadow = False; return o

# ---------- ярмарка вдали
def star(r, k=.5, n=5, a0=90): return [((r if i % 2 == 0 else r * k) * math.cos(R(a0 + i * 180 / n)), (r if i % 2 == 0 else r * k) * math.sin(R(a0 + i * 180 / n))) for i in range(2 * n)]
def tent(x, y, r, h, c, seed=0):
    """шатёр в широкую полоску"""
    a, b = mt('tent' + c, c, .85), mt('tentw', '#fff1dc', .85); n = 16 * 4; prof = [(1, 0), (1.0, h * .42), (1.10, h * .42), (.62, h * .62), (.30, h * .80), (.03, h)]; vs = [(x + r * q * math.cos(2 * math.pi * i / n), y + r * q * math.sin(2 * math.pi * i / n), z) for q, z in prof for i in range(n)]
    o = mesh('tent', vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)], a); o.data.materials.append(b)
    for f in o.data.polygons: f.material_index = (f.index % n) // 4 % 2
    ball((x, y, h + .15), .28, mt('gold', '#ffbf3f', .3, .6)); plate([[(0, 0), (1.3, .35), (0, .75)]], .04, a, (x, y, h + .5), .01); tube([(x, y, h), (x, y, h + 1.35)], .05, b, bez=False)
def wheel(x, y, z, r, a0=8):
    """колесо обозрения"""
    w, c = mt('whl', '#fdf3ec', .8), mt('whc', '#f7b7ae', .8); n = 10; ring = lambda q, d, t, m: tube([(x + q * math.cos(R(i * 5)), y + d, z + q * math.sin(R(i * 5))) for i in range(72)], t, m, closed=True)
    for d in (-.7, .7): ring(r, d, .20, c); ring(r * .62, d, .11, w)
    for i in range(n):
        a = R(a0 + i * 360 / n); e = (x + r * math.cos(a), y, z + r * math.sin(a)); tube([(x, y, z), e], .10, w, bez=False); g = mt(f'gon{i % 5}', ('#f7a79c', '#f8d68c', '#93d8d0', '#bda9ea', '#9cc6f5')[i % 5], .7)
        lathe([(.05, -1.75), (.62, -1.70), (.86, -1.25), (.88, -.95)], g, e, 28); lathe([(1.0, -.25), (.55, .05), (.05, .15)], g, e, 28); [tube([(e[0] + s * .7, y, e[2] - 1.0), (e[0] + s * .7, y, e[2] - .2)], .06, w, bez=False) for s in (-1, 1)]
    ball((x, y - .8, z), .8, c, (1, .5, 1))
    for s in (-1, 1): tube([(x, y - 1.0, z), (x + s * r * .55, y - 1.0, -.5)], .30, w, bez=False)
def ground(): return [mesh('lawn', [(-70, 6.5, 0), (70, 6.5, 0), (70, 72, 0), (-70, 72, 0)], [(0, 1, 2, 3)], mt('grass', '#8bcf5a', .9)), mesh('yard', [(-70, -16, 0), (70, -16, 0), (70, 6.6, 0), (-70, 6.6, 0)], [(0, 1, 2, 3)], mt('yard', '#f4cf9c', .9)), box((0, 6.5, .04), (140, .34, .22), mt('kerb', '#fff0da', .8), .06)]
def world():
    far(mesh('sky', [(-120, 95, -30), (120, 95, -30), (120, 95, 70), (-120, 95, 70)], [(0, 1, 2, 3)], grad('sky', [(0, '#ffd9c0'), (.14, '#ffe2cf'), (.34, '#d5e6f6'), (.64, '#8cc6f4'), (1, '#5aa5ea')], 3, 36, 1.0))).visible_diffuse = False
    for c, s, k in (((-6, 84, 27), 1.0, 5), ((-33, 86, 25), .8, 2)): S['cloud'](c, s, k)
    for x, y, sx, sz, c in ((-30, 80, 32, 8.5, '#c9cdea'), (28, 82, 34, 9.5, '#c3c9ea'), (0, 74, 40, 5.0, '#b6dcc4')): far(ball((x, y, -1), 1, mt('hill' + c, c, 1), (sx, 6, sz), seg=64))
    ground()
    wheel(-1.9, 52, 8.6, 6.6); tent(-19.5, 40, 4.6, 8.0, '#7fa6ee'); tent(6.2, 44, 4.4, 7.4, '#ff9a86')
    q = random.Random(4); lf = [mt('leafA', '#5dbb57', .85), mt('leafB', '#7ccc5e', .85)]
    for i in range(19): x = -25 + i * 2.8 + q.uniform(-.6, .6); s = q.uniform(1.0, 1.55); y = 27 + q.uniform(-1, 1); ball((x, y, s * .6), s, lf[i % 2], (1.1, .9, .92), seg=28); ball((x + s * .8, y - .3, s * .35), s * .62, lf[(i + 1) % 2], seg=24)

# ---------- тир
LAMPS = [SX - 3.15 + i * .70 for i in range(10)]
def stall(lit=10):
    r, w, d = mt('red', '#f0483f', .75), mt('cream', '#fff1dc', .75), mt('drape', '#3b4a9c', .9); W = 3.3; g = mt('gold', '#ffbf3f', .3, .6); wd = mt('wood0', '#d99a55', .8)
    n = 12; k = 2 * W / n       # прилавок в полоску
    for i in range(n): box((SX - W + k * (i + .5), SY - .62, TOP / 2 - .04), (k * .985, .14, TOP - .08), r if i % 2 else w, .03)
    box((SX, SY, TOP - .07), (2 * W + .35, 1.75, .16), wd, .06); box((SX, SY - .78, .10), (2 * W + .2, .22, .2), wd, .05)
    # занавес складками
    P = []; m = 180
    for i in range(m + 1): x = SX - W + .1 + (2 * W - .2) * i / m; y = SY + 1.35 + .11 * math.sin(i * .62); P += [(x, y, .2), (x, y, 6.3)]
    smooth(mesh('drape', P, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(m)], d))
    for s in (-1, 1):
        for y in (SY - .70, SY + 1.2): tube([(SX + s * (W + .02), y, 0), (SX + s * (W + .02), y, 6.2)], .12, w, bez=False)
        ball((SX + s * (W + .02), SY - .70, TOP + .02), .17, g, (1, 1, .6))
    # навес: полосы с круглыми краями
    k = 2 * (W + .3) / n; z0, z1, y0, y1 = 5.85, 7.25, SY - 1.25, SY + 1.3
    for i in range(n):
        x = SX - W - .3 + k * i; c = r if i % 2 else w; m = 8; V_ = []
        for j in range(m + 1): t = j / m; V_ += [(x, y1 + (y0 - y1) * t, z1 + (z0 - z1) * t ** 1.5), (x + k, y1 + (y0 - y1) * t, z1 + (z0 - z1) * t ** 1.5)]
        o = smooth(mesh('awn', V_, [(2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1) for j in range(m)], c)); a = o.modifiers.new('s', 'SOLIDIFY'); a.thickness = .09
        L = [(0, 0), (k, 0)] + [(k / 2 + k / 2 * math.cos(math.pi * j / 14), -.34 - k / 2 * .8 * math.sin(math.pi * j / 14)) for j in range(15)]; plate([L], .05, c, (x, y0 - .02, z0 + .05), .02)
    plate([star(.62, .52)], .16, g, (SX, y0 - .10, z0 + 1.02), .06)
    box((SX, y0 - .02, z0 + .12), (2 * W + .62, .16, .44), mt('band', '#39459a', .6), .05)
    for i, x in enumerate(LAMPS): lamp((x, y0 - .15, z0 + .12), i < lit)
def lamp(p, on): lathe([(.10, 0), (.10, .06)], mt('gold', '#ffbf3f', .3, .6), (p[0], p[1] + .06, p[2]), 20, (R(90), 0, 0)); ball(p, .165, mt('lampon', '#ffcf3a', .3, emit=1.5) if on else mt('lampoff', '#7f86b8', .35, coat=.5), seg=24)
def can(c, loc, rot=(0, 0, 0)):
    """жестяная банка, стоит на нуле"""
    def f():
        m, t, w = mt('can' + c, c, .42, coat=.35), mt('tin', '#dfe6ee', .28, .85), mt('cream', '#fff1dc', .75); r, h = CR, CH
        lathe([(r * .985, .07), (r * .985, h - .07)], m, (0, 0, 0), 64)
        for z in (.05, h - .05): lathe([(r * .9, -.045), (r * 1.0, -.04), (r * 1.035, 0), (r * 1.0, .04), (r * .9, .045)], t, (0, 0, z), 64)
        lathe([(.01, h - .03), (r * .9, h - .03)], t, (0, 0, 0), 48); lathe([(.01, .02), (r * .9, .02)], t, (0, 0, 0), 48)
        for z in (.20, h - .20): lathe([(r * .99, -.03), (r * 1.0, -.03), (r * 1.0, .03), (r * .99, .03)], w, (0, 0, z), 64)
        for a in (0, 120, 240):
            o = plate([star(.205, .5)], .03, w, (0, 0, 0), .012); bpy.context.view_layer.update(); d = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); d.transform(o.matrix_world); bpy.data.objects.remove(o)
            for v in d.vertices: u = v.co.x / r; q = r + .014 - v.co.y; v.co = (q * math.sin(u), -q * math.cos(u), v.co.z + h / 2)
            o = link(bpy.data.objects.new('st', d)); o.rotation_euler.z = R(a)
    return group(newobjs(f), loc, rot, 1)
def place(row, i): return (SX + (i - (3 - row) / 2) * (2 * CR + .05), SY - .10, TOP + .01 + row * (CH + .005))
CANS = [(row, i) for row in range(4) for i in range(4 - row)]
def tower(skip=()): return [can(COLS[(row * 2 + i) % 5], place(row, i), (0, 0, (row * 37 + i * 23) % 24 - 12)) for row, i in CANS if (row, i) not in skip]
def bb(loc, s=1, rot=(0, 0, 0), c='#ff5a4f'):
    """мягкий мяч с белым поясом"""
    def f(): ball((0, 0, 0), .36, mt('bb' + c, c, .55, coat=.2), seg=56); lathe([(.355, -.07), (.369, -.05), (.369, .05), (.355, .07)], mt('cream', '#fff1dc', .75), (0, 0, 0), 64)
    return group(newobjs(f), loc, rot, s)
def basket(at, n=7):
    w = [mt(f'wood{i}', c, .8) for i, c in enumerate(('#d99a55', '#cf8d49', '#e2a764'))]; X, Y = .98, .62
    def f():
        for s in (-1, 1):
            for i in range(3): box((0, s * Y, .16 + i * .27), (2 * X + .1, .08, .22), w[i], .025); box((s * X, 0, .16 + i * .27), (.08, 2 * Y, .22), w[(i + 1) % 3], .025)
            for t in (-1, 1): box((s * X, t * (Y + .02), .41), (.17, .17, .88), w[1], .03)
        box((0, 0, .06), (2 * X, 2 * Y, .08), w[0], .02)
    g = group(newobjs(f), at, (0, 0, 8), 1)
    for i, p in enumerate(((-.60, -.20, .72), (.05, -.22, .74), (.64, -.18, .72), (-.34, .22, .80), (.36, .24, .80), (-.24, -.02, 1.22), (.40, -.02, 1.22))[:n]): e = bb(p, .95, (20 * i, 30 + 40 * i, 0), COLS[i % 5]); e.parent = g
    return g
def cup(loc, s=1, yaw=0):
    """большой золотой кубок"""
    def f():
        g, w, k = mt('goldc', '#ffb72e', .2, .75, coat=.4), mt('cream', '#fff1dc', .75), mt('drape2', '#3b4a9c', .5, coat=.3)
        box((0, 0, .22), (1.35, 1.35, .44), k, .10); box((0, 0, .50), (1.02, 1.02, .16), g, .05); plate([[(-.36, -.10), (.36, -.10), (.36, .10), (-.36, .10)]], .03, g, (0, -.69, .23), .02)
        lathe([(.42, .56), (.30, .66), (.15, .82), (.13, 1.02), (.22, 1.10), (.15, 1.18), (.30, 1.28), (.68, 1.52), (.86, 1.90), (.92, 2.35), (.95, 2.62), (1.02, 2.68), (1.0, 2.76), (.90, 2.74), (.84, 2.35), (.70, 1.85), (.05, 1.60)], g, (0, 0, 0), 80)
        for u in (-1, 1): tube([(u * .88, 0, 2.45), (u * 1.28, 0, 2.58), (u * 1.46, 0, 2.20), (u * 1.20, 0, 1.78), (u * .72, 0, 1.60)], .095, g)
        o = plate([star(.40, .5)], .10, w, (0, -.93, 2.12), .05); o.rotation_euler = (R(84), 0, 0)
    return group(newobjs(f), loc, (0, 0, yaw), s)
def burst(p, r=.9):
    """вспышка удара: толстая звезда"""
    a = plate([star(r, .58, 9)], .03, mt('hit1', '#ffd84a', .6, emit=.5), p, .03); b = plate([star(r * .62, .58, 9, 70)], .03, mt('hit2', '#fff8e4', .6, emit=.7), (p[0], p[1] - .07, p[2]), .03); far(a); far(b)
def confetti(n=110, seed=3):
    q = random.Random(seed)
    for i in range(n): far(box((q.uniform(-8.4, 8.4), q.uniform(-3.5, 1.0), q.uniform(1.6, 8.2)), (q.uniform(.13, .20), .02, q.uniform(.08, .13)), mt(f'conf{i % 5}', COLS[i % 5], .7), .004, tuple(q.uniform(-1.2, 1.2) for _ in range(3))))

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

def mouth(h):
    """открытая улыбка, как hd.mouth, но для любого размера героя"""
    import bmesh
    o = [q for q in h.extra if q.type == 'MESH' and abs(q.scale[0] - 1.25) < .01][0]; k = h.rig.scale[0]; p = o.location.copy(); q = o.rotation_euler.to_quaternion(); up, fw = q @ V((0, 0, 1)), q @ V((0, -1, 0)); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .045 * k), plane_no=(0, 0, 1), clear_outer=True); bmesh.ops.holes_fill(bm, edges=bm.edges); bm.to_mesh(o.data); bm.free(); o.scale = (1.45, .22, 1.35); o.location = p + up * .05 * k
    t = ball(p - up * .062 * k + fw * .014 * k, .075 * k, mt('tongue', '#ff7f86', .45), (1.25, .32, .62), o.rotation_euler[:]); t.visible_shadow = False; h.extra.append(t)

# ---------- герой у рогатки. a: рука назад в градусах
def shooter(h, a, face, key=0, other=None, head=(0, 0, 0), torso=(0, 0, 0), yaw=YAW, x=HX, z=0):
    d = V((-math.sin(R(a)), -.58, -math.cos(R(a)))).normalized(); d = M.Rotation(R(-yaw), 3, 'Z') @ d; sh = V((-.342, 0, 1.03 + .569)); hand = sh + d * 1.25
    h.pose(loc=(x, 0, z), yaw=yaw, hip=(0, 0, 1.03), torso=torso, head=head, hands=(other or (.80, -.42, 1.12), tuple(hand)), elbow=((.6, .4, -.6), (-.3, .8, -.2)), feet=((.33, -.10, .383), (-.33, .12, .383)), key=key, face=face, scale=HS)
    if face == 'happy': mouth(h)
    b = h.b['Hand.R']; w = h.rig.matrix_world; return w @ b.head, w @ b.tail

def fabric():
    for n, a in dict(grass=((1.6,) * 3, .5, .05, .12), yard=((1.4,) * 3, .35, .02, .07), kerb=((5,) * 3, .3, .012, .06), forkw=((3, 3, 1), .5, .03, .28), tape=((7,) * 3, .3, .012, .12), leather=((9,) * 3, .5, .02, .22), peb=((4,) * 3, .4, .02, .15), leafA=((3,) * 3, .9, .12, .22), leafB=((3,) * 3, .9, .12, .22), cloud=((1.1,) * 3, .5, .12, .03), red=((7,) * 3, .3, .012, .10), cream=((7,) * 3, .25, .012, .06), drape=((9, 9, 3), .4, .015, .16), tentw=((2,) * 3, .3, .02, .06)).items():
        if n in bpy.data.materials: detail(n, *a)
    for i in range(3): detail(f'wood{i}', (3, 12, 12), .5, .02, .22) if f'wood{i}' in bpy.data.materials else None
    for c in COLS: [detail(k + c, (9,) * 3, .25, .010, .09) for k in ('bb',) if k + c in bpy.data.materials]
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
def show(i, q, pc):
    s = setup(2560, 1440, samples=q); r = s.render; r.resolution_percentage = pc; s.cycles.adaptive_threshold = .02; s.cycles.max_bounces = 6; hd.fabrics(); world(); fork(); h = Hero(); hd.skin(h); C = []
    if i == 1:      # рука назад, рогатка натянута, лампочки загораются
        stall(8); hb, ht = shooter(h, 62, 'smile', -35, head=(-4, 0, -20)); mid = (tips()[0] + tips()[1]) / 2; d = (mid - ht).normalized(); p = ht + d * .05; C += band(p, -d); C.append(bb(p + d * .40 + V((0, .10, -.10)), 1, (20, 30, 0), COLS[4])); C += tower(); C.append(basket((-7.25, 1.7, 0)))
    if i == 2:      # попал: верхняя банка слетает
        stall(10); shooter(h, 34, 'happy', 120, other=(1.15, -.50, 1.95), head=(-6, 0, -14)); mid = (tips()[0] + tips()[1]) / 2; C += band(mid + V((.55, 0, .05)), (1, 0, .1), .8); C += tower({(3, 0), (2, 1)}); t = V(place(2, 0)); C[-1:] = C[-1:]
        hit = V(place(3, 0)) + V((-.62, -.25, .45)); C.append(bb(hit + V((-.30, -.15, 0)), 1, (20, 30, 0), COLS[4])); burst(tuple(hit + V((.05, .28, .02))), .95); C.append(can(COLS[1], V(place(3, 0)) + V((.85, -.55, .10)), (0, 38, 10))); C.append(can(COLS[0], (1.15, -1.7, CR), (90, 0, 62))); C.append(basket((-7.25, 1.7, 0), 5))
    if i == 3:      # все банки сбиты, большой кубок
        stall(10); confetti(); x = -3.55
        h.pose(loc=(x, -.6, 0), yaw=6, hip=(0.04, 0, 1.06), torso=(0, 5, 0), head=(-4, -7, 4), hands=((1.05, -.25, 2.35), (-1.22, -.25, 1.95)), elbow=((.6, .3, -.5), (-.6, .3, -.5)), feet=((.31, 0, .383), (-.36, -.10, .62)), footr=((0, 0, 0), (18, 0, 0)), key=20, face='happy', scale=HS); mouth(h); C.append(cup((x - 2.75, -.4, 0), 1.18, 10))
        for c, p, a in ((0, (1.0, -1.9, CR), (90, 0, 60)), (1, (2.35, -2.5, CR), (90, 0, -35)), (2, (3.9, -1.7, 0), (0, 0, 10)), (3, (5.5, -2.3, CR), (90, 0, 75)), (4, (7.1, -1.7, CR), (90, 0, -20)), (1, (6.3, SY - .1, TOP + CR), (90, 0, 70))): C.append(can(COLS[c], p, a))
    fabric(); light(); rim_light([o for o in h.parts if o.type != 'ARMATURE'] + h.extra + C, (HX, 0, 0)); s.frame_set(1); view(); r.filepath = f"{os.environ.get('O', './')}show{i}.png"; bpy.ops.render.render(write_still=True)

# ---------- слои для игры: bash queue-sling.sh, потом python sling_img.py. Камера та же, поэтому место любой точки игра считает сама (place в slingshot.js)
CRATE = (-7.25, 1.7, 0); BALLS = ((-.60, -.20, .72), (.05, -.22, .74), (.64, -.18, .72), (-.34, .22, .80), (.36, .24, .80), (-.24, -.02, 1.22), (.40, -.02, 1.22))
LIE = [(1.15, -1.55, (90, 0, 62)), (2.35, -2.45, (90, 0, -72)), (3.65, -1.45, (90, 0, 112)), (4.75, -2.6, (90, 0, 68)), (1.05, -3.45, (90, 0, 104)), (6.75, -1.1, (90, 0, -66)), (5.45, -1.45, (90, 0, -108)), (3.55, -3.55, (90, 0, -118)), (6.9, -2.65, (90, 0, 74)), (5.95, -3.6, (90, 0, 70))]      # где на земле лежит каждая сбитая банка
JOY = (-3.55, -.6); POSES = dict(idle=6, pull=26, hold=6, yes=8, err=6, joy=12)
def flat(o): return [x for c in o.children for x in flat(c)] + ([o] if o.type in ('MESH', 'CURVE', 'META') else [])
def w2(p):
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s = bpy.context.scene; return w2c(s, s.camera, V(p))
def px(p): q = w2(p); return [round(q.x * 1280, 1), round((1 - q.y) * 720, 1)]
def frame(P, pad):
    """рамка съёмки по точкам, левый верхний угол в точках кадра 2560"""
    r = bpy.context.scene.render; W, H = 2560, 1440; x0, x1 = max(0, int(min(p.x for p in P) * W) - pad), min(W, int(max(p.x for p in P) * W) + pad); y0, y1 = max(0, int((1 - max(p.y for p in P)) * H) - pad), min(H, int((1 - min(p.y for p in P)) * H) + pad)
    r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0 + .5) / W, (x1 + .5) / W, 1 - (y1 - .5) / H, 1 - (y0 - .5) / H; return x0, y0
def points(os):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in os: e = o.evaluated_get(dg); m = e.to_mesh(); P += [w2(e.matrix_world @ v.co) for v in list(m.vertices)[::2]]; e.to_mesh_clear()
    return P
def hold_at(ht):
    """кожанка и мяч у руки ht: кожанка, ближний и дальний концы резинки, мяч"""
    mid = (tips()[0] + tips()[1]) / 2; d = (mid - ht).normalized(); p = ht + d * .05; side = V((d.y, -d.x, 0)).normalized(); side = side if side.dot(SPREAD) > 0 else -side; return [*px(p), *px(p + side * .27), *px(p - side * .27), *px(p + d * .40 + V((0, .10, -.10)))]
def act(h, what, i):
    """поза героя, кадр i. Возвращает руку с мячом"""
    t = i / POSES[what]; s, c = math.sin(6.283 * t), math.cos(6.283 * t); HEAD = (-4, 0, -16); low = (.80, -.42, 1.12)
    if what == 'idle': return shooter(h, 8, 'calm' if i == 4 else 'smile', 0, head=(-4 + 1.2 * s, 0, -16 + 2 * c - 2))
    if what == 'pull': w = i / (POSES[what] - 1); return shooter(h, 8 + 54 * w, 'smile', 180 * w, head=HEAD)
    if what == 'hold': return shooter(h, 62 + .9 * s, 'smile', 180 + 5 * s, head=(-4 + .8 * c, 0, -16))
    if what == 'err': return shooter(h, 26 + 4 * s, 'oh', 60, other=(.98, -.42, 1.46 + .10 * c), head=(2, 5 * s, -10))
    if what == 'yes': w = i / (POSES[what] - 1); u = math.sin(math.pi * w) ** .7; return shooter(h, 8 + 54 * (1 - w) ** 2, 'smile' if i in (0, POSES[what] - 1) else 'happy', 180 * w, other=tuple(V(low).lerp(V((1.15, -.50, 1.98)), u)), head=(-4 - 4 * u, 0, -16), z=.16 * u)
    x, y = JOY
    if i < 4: w = (i + .5) / 4; e = w * w * (3 - 2 * w); z = .5 * w * (1 - w); L = lambda a, b: tuple(V(a).lerp(V(b), e)); h.pose(loc=(HX + (x - HX) * e, y * e, z * HS), yaw=YAW + (6 - YAW) * e, hip=(0, 0, 1.03), head=L(HEAD, (-4, 0, 4)), hands=(L(low, (1.05, -.25, 2.2)), L((-.48, -.60, .80), (-1.22, -.25, 1.95))), elbow=((.6, .3, -.5), (-.6, .3, -.5)), feet=((.33, -.10, .383), (-.33, .12, .383)), key=45 * i, face='happy', scale=HS)
    else:
        t = (i - 4) / 8; s = math.sin(6.283 * t); up = max(0, s); dn = max(0, -s); k = 1 if t < .5 else -1
        h.pose(loc=(x, y, .30 * up * HS), yaw=6, hip=(0, 0, 1.05 - .07 * dn), torso=(0, 4 * math.cos(6.283 * t), 0), head=(-4, -6 * math.cos(6.283 * t), 4), hands=((1.08, -.25, 2.10 + .30 * up), (-1.20, -.25, 1.98 + .34 * up)), elbow=((.6, .3, -.5), (-.6, .3, -.5)), feet=((.33, 0, .383 + .12 * up), (-.34, -.06, .383 + .16 * up)), footr=((14 * up, 0, 0), (20 * up, 0, 0)), key=180 * t, face='happy', scale=HS)
    mouth(h); return None
def layers(what, frames, q):
    import json
    out = os.environ['O']; s = setup(2560, 1440, samples=q); r = s.render; r.use_persistent_data = True; s.cycles.adaptive_threshold = .02; s.cycles.max_bounces = 6; hd.fabrics(); pos = {}
    r.image_settings.file_format = 'WEBP'; r.image_settings.quality = 98; r.image_settings.color_mode = 'RGBA'
    if os.environ.get('PC'): r.resolution_percentage = int(os.environ['PC'])
    def shot(n, P=None, pad=8):
        if P: pos[n] = frame(P, pad)
        s.frame_set(1); r.filepath = f'{out}{n}.webp'; bpy.ops.render.render(write_still=True); print('OK', n, flush=True)
    def save(): json.dump(pos, open(f'{out}at-{what}-{frames[0]:02d}.json', 'w'))
    def kill(os_): [bpy.data.objects.remove(o) for o in os_]
    def rim(os_, p=(HX, 0, 0)):
        kill([o for o in s.collection.objects if o.type == 'LIGHT' and o.light_linking.receiver_collection]); rim_light(os_, p)
    light(); view()
    if what == 'bg': world(); fork(); stall(0); fabric(); r.resolution_x = 3200; bpy.data.objects.remove(s.camera); view(1.25); shot('bg00'); return
    r.film_transparent = True
    if what == 'things':        # мяч, рожок, кожанка, лампочка, вспышка, ящик
        land = ground(); n0 = set(s.collection.objects); fork(); wood = [o for o in s.collection.objects if o not in n0]; near = [o for o in wood if o.type == 'CURVE' and len(o.data.splines[0].bezier_points) == 4 or 0]; fabric()
        mine = [near[0]] + [o for o in wood if o.type != 'CURVE' and (o.location - (FORK - SPREAD * 0 + SPREAD * -1 + V((0, 0, TIP + .02)))).length < .05] if near[0].data.splines[0].bezier_points[3].co.y < near[1].data.splines[0].bezier_points[3].co.y else None
        if not mine: mine = [near[1]] + [o for o in wood if o.type != 'CURVE' and (o.location - (FORK + SPREAD + V((0, 0, TIP + .02)))).length < .05]
        e = V(mine[1].location); mine += [o for o in wood if o.type == 'CURVE' and len(o.data.splines[0].points) == 2 and (V(o.data.splines[0].points[0].co[:3]) - e).length < .5]; print('рожок', len(mine))
        for o in land: o.is_holdout = True
        for o in wood: o.visible_camera = o in mine
        shot('horn00', points(mine)); kill(wood); at = V((-2.4, -.8, 1.7))
        for i in range(5): g = bb(tuple(at), 1, (20, 30, 0), COLS[i]); fabric() if i == 0 else detail('bb' + COLS[i], (9,) * 3, .25, .010, .09); rim([g]); shot(f'ball{i:02d}', points(flat(g))); kill(flat(g) + [g])
        g = ball(tuple(at), .33, mt('leather', '#8a4a2b', .75), (.24, 1.0, .74)); fabric(); g.rotation_euler = V((.96, .28, 0)).to_track_quat('X', 'Z').to_euler(); rim([g]); shot('pouch00', points([g])); kill([g])
        n0 = set(s.collection.objects); burst((0, 0, 3), .95); g = [o for o in s.collection.objects if o not in n0]; shot('burst00', points(g)); kill(g)
        g = basket(CRATE, 0); fabric(); rim([g]); f = flat(g); P = points(f)
        for o in land: o.is_holdout = False; o.is_shadow_catcher = True
        shot('crate00', P + [w2((CRATE[0] + 2.6, CRATE[1] + 1.6, 0))], 20)
        for o in land: o.is_shadow_catcher = False; o.is_holdout = True
        front = [o for o in f if o.location.y < -.5]
        for o in f: o.visible_camera = o in front
        shot('crate01', points(front)); kill(f + [g]); save(); return
    if what == 'cup':
        land = ground(); g = cup((JOY[0] - 2.75, -.4, 0), 1.18, 10); fabric(); rim([g]); f = flat(g)
        for o in land: o.is_holdout = True
        shot('cup00', points(f))
        for o in land: o.is_holdout = False; o.is_shadow_catcher = True
        for o in f: o.visible_camera = False
        shot('cupsh00', points(f) + [w2((-1.6, 3.6, 0)), w2((-7, -1.4, 0))], 20); save(); return
    if what in ('can', 'lie', 'roll'):
        land = ground(); n0 = set(s.collection.objects); stall(0); fair = [o for o in s.collection.objects if o not in n0]; g = can(COLS[0], (0, 0, 0)); fabric(); kill(flat(g) + [g])
        for i in frames:
            row, k = CANS[i % 10]; c = COLS[(row * 2 + k) % 5]
            if what == 'can':       # стоит в пирамиде, навес прикрывает верх
                g = can(c, place(row, k), (0, 0, (row * 37 + k * 23) % 24 - 12)); rim([g]); f = flat(g); P = points(f)
                for o in land + fair: o.is_holdout = True
                shot(f'can{i:02d}', P)
                for o in land + fair: o.is_holdout = False; o.is_shadow_catcher = True
                for o in f: o.visible_camera = False
                x, y, z = place(row, k); shot(f'cansh{i:02d}', P + [w2((x + 1.9, SY + 1.2, max(TOP, z - 1.6)))], 16)
                for o in land + fair: o.is_shadow_catcher = False
            if what == 'lie':       # лежит на земле вместе со своей тенью
                x, y, a = LIE[i]; g = can(c, (x, y, CR + .01), a); g.location = V((x, y, CR + .02)) - (g.rotation_euler.to_matrix() @ V((0, 0, CH / 2))); rim([g])
                for o in land + fair: o.is_shadow_catcher = True
                shot(f'lie{i:02d}', points(flat(g)) + [w2((x + 1.5, y + 1.3, 0))], 16)
            if what == 'roll':      # кувыркается, номер цвета * 12 + кадр
                for o in fair: o.hide_render = True
                for o in land: o.is_holdout = True
                a = i % 12 * 30; m = M.Rotation(R(18), 3, 'Y') @ M.Rotation(R(a), 3, 'X') @ M.Rotation(R(20), 3, 'Z'); g = can(COLS[i // 12], (0, 0, 0)); g.rotation_euler = m.to_euler(); g.location = V((3.2, SY - .1, 4)) - m @ V((0, 0, CH / 2)); rim([g]); shot(f'roll{i:02d}', points(flat(g)))
            kill(flat(g) + [g])
        save(); return
    if what == 'lamp': n0 = set(s.collection.objects); lamp((LAMPS[4], SY - 1.40, 5.97), True); g = [o for o in s.collection.objects if o not in n0]; shot('lamp00', points(g)); save(); return
    land = ground(); fabric(); h = Hero()
    if what == 'shade':         # тень героя: рука опущена, на трети, на двух третях, назад, потом победная поза
        hd.skin(h)
        for o in land: o.is_shadow_catcher = True
        for i in frames:
            act(h, *(('pull', (0, 8, 17, 25)[i]) if i < 4 else ('joy', 4)))
            for o in h.parts + h.extra: o.visible_camera = False
            x, y = (HX, 0) if i < 4 else JOY; shot(f'shade{i:02d}', [w2((x - 1.7, y - 1.4, 0)), w2((x + 5.6, y - 1.4, 0)), w2((x - 1.7, 5.6, 0)), w2((x + 5.6, 5.6, 0))])
        save(); return
    import wear; from layers3 import Layers; wear.ITEMS.update(bomber=('top', hd.bomber), keds=('shoes', hd.keds), star=('key', hd.star), m23l=('top', lambda h: wear2.m23(h, True)))      # левую руку игра показывает зеркально, поэтому цифры на майке нужны и наоборот
    L = Layers(h, None, full=True, W=2560, H=1440); hd.skin(h); rim([o for o in h.parts if o.type != 'ARMATURE'] + L.new); K = [c for c in bpy.data.collections if c.name.startswith('hero')][-1]; hand = {}
    for i in frames:
        n = f'{what}{i:02d}'; done = os.path.exists(f'{out}{n}.ok')
        for o in h.extra: bpy.data.objects.remove(o)
        h.extra = []; at = act(h, what, i)
        if at: hand[n] = hold_at(at[1])
        if done: continue
        for o in h.extra: K.objects.link(o)
        L.go(n); print('OK', n, flush=True)
    json.dump(hand, open(f'{out}hand-{what}-{frames[0]:02d}.json', 'w'))

def span(a):
    o = []
    for p in a.split(','): lo, hi = (p.split('-') + [p])[:2] if '-' in p else (p, p); o += range(int(lo), int(hi) + 1)
    return o
if __name__ == '__main__':
    if A[1] == 'show': [show(i, int(A[3]), int(A[4])) for i in span(A[2])]
    else: layers(A[1], span(A[2]), int(A[3]))
