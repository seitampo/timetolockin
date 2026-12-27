# Коты: плюшевые, из мягких шаров, слитых в одну форму. Поза, окрас и мордочка задаются отдельно.
import bpy, math
from mathutils import Vector as V, Matrix as M, Euler
from lib import srgb, R, tube, ball, mat, link

COATS = {   # основной, полосы, светлое, носочки, нос
    'ginger': ('#f59a3c', '#d9691e', '#fff1dc', '#fff1dc', '#f0797b'),
    'grey':   ('#8f9bb8', '#66718f', '#f4f3f6', '#f4f3f6', '#f08a94'),
    'tuxedo': ('#3d3a4d', '#3d3a4d', '#fffaf2', '#fffaf2', '#f08a94'),
    'cream':  ('#f7dfb8', '#f7dfb8', '#fff4e2', '#7c5648', '#8a5a52'),
    'white':  ('#fff7ec', '#fff7ec', '#ffffff', '#fff7ec', '#f58b98'),
    'calico': ('#fff4e6', '#fff4e6', '#ffffff', '#fff4e6', '#f58b98'),
    'sand':   ('#d8b48c', '#b28a62', '#fff1dc', '#fff1dc', '#d9797c'),
    'choco':  ('#8b5a45', '#6d4233', '#f7dfc4', '#f7dfc4', '#5d3830'),
}

def fur():
    m = bpy.data.materials.get('fur')
    if m: return m
    m = bpy.data.materials.new('fur'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    a = n.new('ShaderNodeAttribute'); a.attribute_name = 'coat'; c = n.new('ShaderNodeTexCoord')
    z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 9; z.inputs['Detail'].default_value = 4; l.new(c.outputs['Object'], z.inputs[0])
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = .86; r.inputs[4].default_value = 1.05; l.new(z.outputs[0], r.inputs[0])
    h = n.new('ShaderNodeHueSaturation'); l.new(a.outputs['Color'], h.inputs['Color']); l.new(r.outputs[0], h.inputs['Value']); l.new(h.outputs[0], b.inputs['Base Color'])
    f = n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 60; f.inputs['Detail'].default_value = 3; l.new(c.outputs['Object'], f.inputs[0])
    u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .55; u.inputs['Distance'].default_value = .014; l.new(f.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .9; b.inputs['Sheen Weight'].default_value = .55; b.inputs['Sheen Roughness'].default_value = .4
    b.inputs['Subsurface Weight'].default_value = .08; b.inputs['Subsurface Radius'].default_value = (.08, .05, .04)
    return m

class Blob:
    """собирает шары и трубки, помнит, где какая часть, чтобы потом покрасить"""
    def __init__(s): s.p = []
    def ball(s, c, r, tag, q=None): s.p.append((V(c), V(r) if not isinstance(r, (int, float)) else V((r,) * 3), q or M.Identity(3), tag, 0))
    def line(s, pts, radii, tag, step=.02):
        L = 0
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            a, b = V(a), V(b); k = max(1, int((b - a).length / step))
            for j in range(k):
                t = j / k; s.p.append((a.lerp(b, t), V((radii[i] + (radii[i + 1] - radii[i]) * t,) * 3), M.Identity(3), tag, L + (b - a).length * t))
            L += (b - a).length
        s.p.append((V(pts[-1]), V((radii[-1],) * 3), M.Identity(3), tag, L)); return L
    def mesh(s, voxel):
        import bmesh
        bm = bmesh.new()
        for c, r, q, _, _ in s.p:
            bmesh.ops.create_icosphere(bm, subdivisions=3 if max(r) > .09 else 2, radius=1, matrix=M.Translation(c) @ q.to_4x4() @ M.Diagonal((*r, 1)))
        d = bpy.data.meshes.new('cat'); bm.to_mesh(d); bm.free(); o = link(bpy.data.objects.new('cat', d))
        a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = voxel; a.use_smooth_shade = True
        a = o.modifiers.new('s', 'SMOOTH'); a.factor = .5; a.iterations = 5
        bpy.context.view_layer.update(); e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear(); o.data = e; o.data.materials.clear(); o.data.materials.append(fur()); return o

def soft_line(P, n=6):
    """сглаженная ломаная"""
    P = [V(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]

def tail(b, pts, r=.052):
    q = soft_line(pts); return b.line(q, [r * (1 - .15 * i / (len(q) - 1)) for i in range(len(q))], 'tail')

HEAD = V((.315, .255, .245))
def cat(coat='ginger', pose='sit', face='smile', loc=(0, 0, 0), rot=(0, 0, 0), s=1, look=(0, 0, 0), voxel=.013, up=0, t=0):
    """look: поворот головы (наклон, крен, поворот) в градусах. up: насколько поднят хвост. t: где в круге движения, от 0 до 1"""
    wag, turn = math.sin(2 * math.pi * t), 2 * math.pi * t
    b = Blob(); main, dark, light, sock, nose = COATS[coat]
    if pose == 'sit':
        h = V((0, -.09, .72)); b.ball((0, .02, .27), (.235, .225, .27), 'body'); b.ball((0, -.03, .45), (.185, .175, .2), 'body')
        for x in (-1, 1):
            b.ball((x * .165, .0, .13), (.13, .17, .135), 'body'); b.ball((x * .20, -.14, .05), (.07, .10, .05), 'sock')
            b.line([(x * .085, -.13, .42), (x * .09, -.19, .22), (x * .09, -.205, .06)], [.075, .064, .06], 'leg'); b.ball((x * .09, -.225, .05), (.068, .08, .05), 'sock')
        L = tail(b, [(.05, .18, .1), (.24, .24, .07), (.40, .10, .07), (.43 + .03 * wag, -.10, .10 + .1 * up), (.40 + .09 * wag, -.20, .18 + .35 * up + .03 * wag)])
    if pose == 'walk':      # идёт влево, морда к зрителю
        bob = .012 * math.cos(2 * turn); h = V((-.40, -.10, .60 + bob)); b.line([(-.25, 0, .40 + bob), (0, 0, .41 + bob), (.24, 0, .40 - bob)], [.17, .185, .175], 'body', .03); b.line([(-.26, 0, .44 + bob), (-.36, -.05, .54 + bob)], [.15, .15], 'body')
        for x, y, o in ((-.24, -.09, 0), (-.20, .09, .5), (.24, -.09, .75), (.27, .09, .25)):
            a = turn + 2 * math.pi * o; d, up_ = -.13 * math.sin(a), .10 * max(0, math.cos(a))      # лапа: назад по опоре, вперёд по воздуху
            b.line([(x, y, .34), (x + d * .4 - .03 * up_, y, .2 + up_ * .5), (x + d, y, .06 + up_)], [.085, .066, .058], 'leg'); b.ball((x + d - .02, y, .048 + up_), (.08, .062, .048), 'sock')
        L = tail(b, [(.38, 0, .44), (.52, 0, .52), (.58 + .02 * wag, 0, .72), (.52 + .05 * wag, 0, .90), (.58 + .08 * wag, 0, 1.02)])
    if pose == 'jump':      # летит влево, вытянулся
        h = V((-.42, -.12, .50)); b.line([(-.28, 0, .34), (0, 0, .38), (.26, 0, .32)], [.165, .175, .165], 'body', .03); b.line([(-.28, 0, .38), (-.38, -.05, .46)], [.15, .15], 'body')
        for x, y, e in ((-.30, -.10, (-.62, -.12, .14)), (-.28, .10, (-.56, .12, .20)), (.28, -.09, (.56, -.10, .10)), (.28, .09, (.60, .10, .18))):
            m_ = V((x, y, .28)).lerp(V(e), .5); b.line([(x, y, .28), tuple(m_ + V((0, 0, -.02))), e], [.085, .068, .058], 'leg'); b.ball(tuple(V(e) + V((-.03 if x < 0 else .03, 0, 0))), (.08, .062, .052), 'sock')
        L = tail(b, [(.38, 0, .36), (.52, 0, .48), (.62, 0, .66), (.76, 0, .74)])
    if pose == 'loaf':      # лежит булочкой
        h = V((0, -.20, .36)); b.ball((0, .05, .19), (.27, .31, .19), 'body'); b.ball((0, -.1, .2), (.2, .2, .18), 'body')
        for x in (-1, 1): b.ball((x * .11, -.33, .05), (.07, .10, .05), 'sock')
        L = tail(b, [(.10, .33, .10), (.28, .28, .07), (.36, .08, .07), (.34 + .04 * wag, -.12, .07 + .03 * max(0, wag))])
    if pose == 'flat':      # распластался на животе, лапы свисают вперёд
        h = V((0, -.17, .24)); b.ball((0, .10, .13), (.24, .34, .135), 'body')
        for x in (-1, 1):
            b.line([(x * .16, -.12, .13), (x * .24, -.27, .06), (x * .25, -.33, -.10)], [.075, .066, .06], 'leg'); b.ball((x * .25, -.345, -.13), (.064, .064, .06), 'sock')
        L = tail(b, [(0, .40, .14), (.10, .55, .16), (.24 + .03 * wag, .60, .24), (.30 + .09 * wag, .55, .38)])
    if pose == 'hang':      # висит на передних лапах, держась за край сверху
        h = V((0, -.10, .10)); b.line([(0, 0, -.10), (0, .02, -.34), (0, 0, -.56)], [.15, .19, .2], 'body', .03)
        for x in (-1, 1):
            b.line([(x * .13, 0, -.12), (x * .27, -.02, .10), (x * .27, .02, .30)], [.075, .064, .06], 'leg'); b.ball((x * .27, .0, .34), (.07, .09, .06), 'sock')
            b.line([(x * .12, -.02, -.60), (x * .16, -.10, -.80)], [.09, .062], 'leg'); b.ball((x * .16, -.14, -.83), (.066, .09, .055), 'sock')
        L = tail(b, [(0, .16, -.62), (.12, .2, -.80), (.10 + .05 * wag, .18, -1.0), (.20 + .12 * wag, .16, -1.12)])
    q = Euler([R(v) for v in look]).to_matrix(); H = lambda p: h + q @ V(p)
    b.ball(h, HEAD, 'head', q)
    for x in (-1, 1):
        b.ball(H((x * .15, -.06, -.07)), (.13, .16, .125), 'head', q)
        e = q @ Euler((R(-8), R(x * 22), 0)).to_matrix()
        for t in range(9): k = t / 8; b.ball(H((x * (.165 + .050 * k), .0, .14 + .155 * k)), (.122 * (1 - .72 * k), .062 * (1 - .35 * k), .05), 'ear', e)
        b.ball(H((x * .055, -.235, -.085)), (.075, .055, .058), 'muzzle', q)
    b.ball(H((0, -.215, -.135)), (.055, .05, .04), 'muzzle', q)
    o = b.mesh(voxel); C = {k: srgb(v) for k, v in dict(orange='#f29a45', black='#4a4354', main=main, dark=dark, light=light, sock=sock).items()}
    # цвет каждой точки: по ближайшей части и рисунку окраса
    from mathutils import kdtree
    P = [(c, r, g, t, d) for c, r, g, t, d in b.p]; inv = [(c, (g @ M.Diagonal(r)).inverted(), min(r)) for c, r, g, _, _ in P]; qi = q.inverted(); col = []
    kd = kdtree.KDTree(len(P)); [kd.insert(c, i) for i, (c, *_) in enumerate(P)]; kd.balance(); big = [i for i, x in enumerate(P) if max(x[1]) > .1]
    for v in o.data.vertices:
        p = v.co; best = min(set(big + [i for _, i, _ in kd.find_n(p, 14)]), key=lambda i: ((inv[i][1] @ (p - inv[i][0])).length - 1) * inv[i][2]); t = P[best][3]; along = P[best][4]; w = qi @ (p - h); k = 'main'; st = main != dark
        if t == 'body':
            if st and p.y > -.10 and pose == 'sit' and math.sin(p.z * 34 + abs(p.x) * 6) > .45: k = 'dark'
            if st and pose in ('walk', 'jump') and p.z > .30 and math.sin(p.x * 30 + p.z * 5) > .5: k = 'dark'
            if st and pose in ('loaf', 'flat') and p.z > .10 and math.sin(p.y * 32) > .5: k = 'dark'
            if st and pose == 'hang' and p.y > -.08 and abs(p.x) > .1 and math.sin(p.z * 34) > .5: k = 'dark'
            if coat != 'cream':
                if pose in ('sit',) and p.y < -.10 and abs(p.x) < .12: k = 'light'
                if pose == 'hang' and p.y < -.05 and abs(p.x) < .125: k = 'light'
                if pose in ('walk', 'jump') and p.z < .27: k = 'light'
        if t in ('head', 'ear', 'muzzle') :
            if st and w.z > .115 and abs(w.x) < .115 and w.y < .12 and (abs(w.x) < .02 or .055 < abs(w.x) < .092): k = 'dark'
            if st and abs(w.x) > .245 and w.y < .05 and (abs(w.z + .01) < .016 or abs(w.z + .075) < .016): k = 'dark'
            if coat in ('tuxedo', 'ginger', 'grey', 'choco', 'sand') and w.y < -.08 and (w.x / .155) ** 2 + ((w.z + .115) / .095) ** 2 < 1: k = 'light'
            if coat == 'tuxedo' and w.y < -.05 and w.z > -.1 and abs(w.x) < .012 + .05 * max(0, (.18 - w.z)) * 2: k = 'light'
            if coat == 'cream' and (t == 'ear' and w.z > .2 or w.y < -.10 and (w.x / .15) ** 2 + ((w.z + .05) / .15) ** 2 < 1): k = 'sock'
        if coat == 'calico':      # трёхцветный: рыжие и тёмные пятна на белом
            if t in ('head', 'ear') and w.z > .02 and w.x > .06 + .1 * w.z: k = 'orange'
            if t in ('head', 'ear') and w.z > .05 and w.x < -.10: k = 'black'
            if t in ('body', 'leg') and p.y > -.13:
                n_ = math.sin(p.x * 9 + 1.2) + math.sin(p.z * 11 + p.x * 4) + math.sin(p.y * 9 + 2)
                if n_ > .75: k = 'orange'
                if n_ < -.95: k = 'black'
            if t == 'tail': k = 'orange' if along > L * .5 else 'black'
        elif t == 'tail':
            if st and math.sin(along * 42) > .3: k = 'dark'
            if along > L * .80: k = 'sock'
            if coat == 'cream' and along > L * .3: k = 'sock'
        if t == 'sock' or t == 'leg' and coat == 'cream' and (p.z < .16 if pose != 'hang' else 1): k = 'sock'
        col.append(C[k])
    # чуть размыть границы пятен, чтобы шерсть не выглядела вырезанной
    nb = [[] for _ in col]
    for e in o.data.edges: a, z = e.vertices; nb[a].append(z); nb[z].append(a)
    for _ in range(2): col = [tuple((c[i] * 2 + sum(col[j][i] for j in nb[k])) / (2 + len(nb[k])) for i in range(4)) for k, c in enumerate(col)]
    at = o.data.color_attributes.new('coat', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(col): at.data[i].color = c
    # мордочка
    K = lambda n, c, r=.35, **k: bpy.data.materials.get(n) or mat(n, c, r, **k); ink = K('catink', '#2b2233', .22, coat=.5); X = [o]; el = q.to_euler()
    pale = coat in ('tuxedo',)
    def on(x, z, off=0): return H((x, -HEAD.y * math.sqrt(max(0, 1 - (x / HEAD.x) ** 2 - (z / HEAD.z) ** 2)) - off, z))
    li = K('catlight', '#fff4e4', .4) if pale else ink
    for x in (-1, 1):
        if face in ('smile', 'scared'):
            r = (.040, .018, .056) if face == 'smile' else (.062, .020, .066); e = on(x * .125, .03, .004)
            if pale or face == 'scared': X.append(ball(e, 1, K('cateye', '#ffd75e' if pale else '#fffaf0', .3), tuple(v * 1.28 for v in r), el)); e = on(x * .125, .03, .018)
            k = .72 if face == 'scared' else 1; X.append(ball(e, 1, ink, tuple(v * k for v in r), el)); X.append(ball(on(x * .125 + .014, .052, .030), .011, K('catshine', '#ffffff', .2, emit=.6), (1, .6, 1), el, 12))
        else:
            d = .045 if face == 'happy' else -.04; zz = .02 if face == 'happy' else .05; X.append(tube([on(x * .125 - .055, zz, .010), on(x * .125, zz + d, .010), on(x * .125 + .055, zz, .010)], .013, li))
        for i in (0, 1): X.append(tube([on(x * .16, -.085 - i * .03, .02), H((x * .31, -.27, -.07 - i * .055)), H((x * .43, -.24, -.06 - i * .085))], .0045, K('whisk', '#fffaf2', .5)))
        X.append(tube([H((0, -.291, -.075)), H((x * .028, -.294, -.108)), H((x * .062, -.284, -.098))], .0085, ink) if face != 'scared' else ball(H((0, -.272, -.128)), 1, ink, (.030, .016, .034), el, 16))
        X.append(ball(H((x * .196, -.054, .222)), 1, K('earpink', '#f7a3a0', .8), (.047, .014, .056), (q @ Euler((R(-8), R(x * 20), 0)).to_matrix()).to_euler(), 20))
    X.append(ball(H((0, -.292, -.055)), 1, K('nose' + coat, nose, .3, coat=.5), (.030, .018, .020), el, 20))
    g = bpy.data.objects.new('catg', None); bpy.context.scene.collection.objects.link(g)
    for x in X: x.parent = g
    g.location = loc; g.rotation_euler = [R(v) for v in rot]; g.scale = (s,) * 3; return g
