# Мягкие игрушки, шары с призами и клешня-перчатка для уровня «Кулак»
import numpy as np
import hd
from lib import *
C=lambda:bpy.context.scene.collection
def plush(name,col,tip=None):
    """плюш: основа и ворсинки одного цвета, у корня темнее"""
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;n,l=m.node_tree.nodes,m.node_tree.links;b=n['Principled BSDF'];b.inputs['Roughness'].default_value=.85;b.inputs['Sheen Weight'].default_value=.35;b.inputs['Sheen Roughness'].default_value=.4;b.inputs['Specular IOR Level'].default_value=.2
    h=n.new('ShaderNodeHairInfo');r=n.new('ShaderNodeValToRGB');a=srgb(col);t=srgb(tip) if tip else tuple(min(1,x*1.15+.05) for x in a[:3])+(1,)
    r.color_ramp.elements[0].color=tuple(x*.80 for x in a[:3])+(1,);r.color_ramp.elements[1].color=t;l.new(h.outputs['Intercept'],r.inputs[0])
    v=n.new('ShaderNodeHueSaturation');k=n.new('ShaderNodeMapRange');k.inputs[3].default_value=.82;k.inputs[4].default_value=1.12;l.new(h.outputs['Random'],k.inputs[0]);l.new(k.outputs[0],v.inputs['Value']);l.new(r.outputs[0],v.inputs['Color']);l.new(v.outputs[0],b.inputs['Base Color']);return m
def bake(objs):
    """слить детали одного материала в одну сетку без модификаторов: копии игрушки тогда почти не занимают памяти"""
    import bmesh
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();G={}
    for o in objs:
        d=bpy.data.meshes.new_from_object(o.evaluated_get(dg));d.transform(o.matrix_world);G.setdefault(o.data.materials[0].name,[]).append(d)
    R_=[]
    for mn,L in G.items():
        bm=bmesh.new()
        for d in L:bm.from_mesh(d)
        d=bpy.data.meshes.new('toy');bm.to_mesh(d);bm.free();d.materials.clear();d.materials.append(bpy.data.materials[mn]);o=link(bpy.data.objects.new('toy',d));smooth(o);R_.append(o)
    for o in objs:bpy.data.objects.remove(o)
    return R_
def fur(o,dens=12000,L=.043,r=.0040,seed=1,grav=.35):
    d=o.data;d.calc_loop_triangles();n=len(d.loop_triangles);v=np.empty(len(d.vertices)*3);d.vertices.foreach_get('co',v);v=v.reshape(-1,3);t=np.empty(n*3,int);d.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3);vn=np.empty(len(d.vertices)*3);d.vertices.foreach_get('normal',vn);vn=vn.reshape(-1,3)
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2;N=max(10,int(ar.sum()*dens));q=np.random.default_rng(seed);i=q.choice(n,N,p=ar/ar.sum());w=q.dirichlet((1,1,1),N)
    p=(v[t[i]]*w[:,:,None]).sum(1);nn=(vn[t[i]]*w[:,:,None]).sum(1);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9
    s=nn+np.array([0,0,-grav])+q.normal(0,.30,(N,3))+.22*np.stack([np.sin(p[:,1]*9+p[:,2]*7),np.sin(p[:,2]*8+p[:,0]*9),np.sin(p[:,0]*7+p[:,1]*8)],1);s/=np.linalg.norm(s,axis=1)[:,None];ln=(L*q.uniform(.6,1.15,N))[:,None];K=4
    P=np.stack([p+(nn*(1-k/3*.55)+s*(k/3*.75))*ln*(k/3) for k in range(K)],1).reshape(-1,3).astype('f4')
    cu=bpy.data.hair_curves.new('fur');cu.add_curves([K]*N);cu.points.foreach_set('position',P.ravel());at=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');at.data.foreach_set('value',np.tile(np.array([r,r*.9,r*.65,r*.2],'f4'),N));cu.materials.append(d.materials[0]);h=link(bpy.data.objects.new('fur',cu));return h
def eye(c,r,col='#17131c'):
    k=mat('eyeK',col,.08,coat=1) if 'eyeK' not in bpy.data.materials else bpy.data.materials['eyeK'];w=bpy.data.materials.get('eyeS') or mat('eyeS','#ffffff',.3,emit=.8);c=V(c)+V((0,-.012,0));r*=1.28;return [ball(c,r,k,(1,.6,1.12)),ball(c+V((-r*.32,-r*.55,r*.42)),r*.26,w,seg=12)]
def smile(c,w,y):
    k=bpy.data.materials.get('thread') or mat('thread','#3a2230',.8);x,_,z=c;return [tube([(x-w,y+.012,z+w*.45),(x-w*.5,y,z-.0),(x,y-.004,z-w*.12),(x+w*.5,y,z),(x+w,y+.012,z+w*.45)],.011,k)]
def bow(c,m,s=1):
    x,y,z=c;return [ball((x-.13*s,y,z),.12*s,m,(1.15,.5,.8),(0,R(12),0)),ball((x+.13*s,y,z),.12*s,m,(1.15,.5,.8),(0,R(-12),0)),ball((x,y-.03*s,z),.055*s,m)]
B=lambda c,r,m,s=(1,1,1),rot=(0,0,0):ball(c,r,m,s,tuple(R(a) for a in rot),40)
def limbs(m,m2,y=-.30):
    return [B((s*.27,y,-.40),.17,m,(1,1.25,1)) for s in(-1,1)]+[B((s*.27,y-.195,-.39),.105,m2,(1,.35,1)) for s in(-1,1)]+[B((s*.38,-.12,-.06),.125,m,(.9,.95,1.6),(-28,s*-32,0)) for s in(-1,1)]
def bear():
    m,c=plush('pbear','#c4793a'),plush('pcream','#ffe3b5');F=[B((0,0,-.18),.38,m,(1,.88,1.02)),B((0,-.02,.36),.36,m,(1.1,.95,.95))]+limbs(m,c)+[B((s*.29,.0,.66),.13,m,(1,.6,1)) for s in(-1,1)]+[B((s*.29,-.065,.655),.08,c,(1,.4,1)) for s in(-1,1)]+[B((0,-.29,.27),.16,c,(1.15,.75,.85)),B((0,-.27,-.17),.22,c,(1,.42,1.1))]
    k=mat('nose','#3a2025',.35,coat=.5);return F,[ball((0,-.415,.325),.05,k,(1.35,.7,.9))]+eye((-.145,-.335,.42),.047)+eye((.145,-.335,.42),.047)+smile((0,0,.235),.06,-.408)+bow((0,-.33,.05),hd.cloth('bowr','#e5322f',.8,110,.4),1)
def bunny():
    m,c=plush('pbun','#ff93b4'),plush('pwhite','#fff4ea');F=[B((0,0,-.18),.36,m,(1,.88,1.05)),B((0,-.02,.34),.34,m,(1.08,.95,.95))]+limbs(m,c)+[B((s*.16,.02,.86),.115,m,(.95,.6,2.6),(0,s*10,0)) for s in(-1,1)]+[B((s*.165,-.045,.87),.07,c,(.9,.4,2.7),(0,s*10,0)) for s in(-1,1)]+[B((s*.06,-.31,.255),.085,c) for s in(-1,1)]+[B((0,-.26,-.17),.2,c,(1,.42,1.15))]
    k=mat('nose2','#e0436f',.4,coat=.4);return F,[ball((0,-.385,.315),.04,k,(1.3,.7,.9))]+eye((-.15,-.315,.40),.045)+eye((.15,-.315,.40),.045)+bow((.17,-.21,.62),hd.cloth('bowy','#ffc21f',.8,110,.4),.85)
def penguin():
    m,c,o=plush('ppen','#2f4fae'),plush('pwhite','#fff4ea'),plush('porange','#ff8c24');F=[B((0,0,-.02),.46,m,(1,.88,1.22)),B((0,-.12,-.10),.37,c,(1,.83,1.18)),B((-.13,-.235,.27),.155,c,(1,.62,1.1)),B((.13,-.235,.27),.155,c,(1,.62,1.1))]+[B((s*.45,-.03,-.06),.14,m,(.55,1,2.1),(0,s*-24,0)) for s in(-1,1)]+[B((s*.19,-.26,-.55),.15,o,(1.05,1.35,.55)) for s in(-1,1)]
    return F,[B((0,-.41,.19),.075,hd.cloth('beak','#ff8c24',.7,90,.3),(1.25,1.1,.7))]+eye((-.13,-.345,.31),.045)+eye((.13,-.345,.31),.045)+[tube([(.44*math.cos(a),-.02+.40*math.sin(a),.09+.02*math.sin(3*a)) for a in [i*math.pi/10 for i in range(20)]],.06,hd.cloth('scarf','#ffc21f',.85,70,.6),closed=True)]
def frog():
    m,c=plush('pfrog','#4fb83f'),plush('plime','#e6f7a8');F=[B((0,0,-.20),.38,m,(1.05,.9,.95)),B((0,-.03,.24),.38,m,(1.2,.95,.8))]+limbs(m,c)+[B((s*.21,-.06,.50),.145,m) for s in(-1,1)]+[B((0,-.27,-.18),.22,c,(1.05,.42,1.05))]
    w=mat('fw','#fffdf2',.4,coat=.3);return F,[ball((s*.21,-.155,.525),.093,w,(1,.7,1)) for s in(-1,1)]+eye((-.20,-.215,.53),.05)+eye((.20,-.215,.53),.05)+smile((0,0,.17),.17,-.395)+[B((s*.29,-.345,.21),.05,hd.cloth('cheek','#ff8f9f',.9,60,.2),(1.2,.4,.8)) for s in(-1,1)]
def duck():
    m,o=plush('pduck','#ffc31e'),plush('porange','#ff8c24');F=[B((0,.05,-.20),.42,m,(1,1.05,.86)),B((0,-.06,.30),.34,m,(1.02,.98,1)),B((0,.48,-.08),.15,m,(1,1.2,.8),(35,0,0))]+[B((s*.40,.03,-.14),.17,m,(.5,1.35,.95),(-12,0,0)) for s in(-1,1)]+[B((s*.20,-.32,-.49),.14,o,(1.05,1.35,.5)) for s in(-1,1)]+[B((x,-.02,.65),.05,m,(.8,.8,1.7),(0,a,0)) for x,a in((-.05,-25),(.05,20))]
    return F,[B((0,-.42,.23),.10,hd.cloth('beak','#ff8c24',.7,90,.3),(1.45,1.15,.52))]+eye((-.14,-.355,.38),.047)+eye((.14,-.355,.38),.047)
def octo():
    m,c=plush('poct','#8a55dd'),plush('plil','#e2c4ff');F=[B((0,0,.18),.46,m,(1.05,.95,1.02))]
    for i in range(8):a=2*math.pi*i/8+.39;x,y=math.cos(a),math.sin(a);F+=[B((x*.30,y*.28,-.23),.15,m,(1,1,1.1)),B((x*.43,y*.41,-.36),.135,m),B((x*.55,y*.52,-.40),.11,m)]
    return F,[B((s*.27,-.36,.09),.05,hd.cloth('cheek','#ff8f9f',.9,60,.2),(1.2,.4,.8)) for s in(-1,1)]+eye((-.155,-.40,.21),.056)+eye((.155,-.40,.21),.056)+smile((0,0,.09),.07,-.452)
def whale():
    m,c=plush('pwha','#35a0e8'),plush('pwhite','#fff4ea');F=[B((0,0,0),.5,m,(1.15,.88,.86)),B((-.07,-.055,-.13),.44,c,(1.08,.90,.68)),B((.62,0,.16),.17,m,(1.6,.75,.75),(0,-38,0))]+[B((.82,s*.10,.40),.13,m,(1.25,1.2,.45),(0,-60,s*30)) for s in(-1,1)]+[B((.05,-.46,-.15),.12,m,(1.4,.6,.7),(0,35,0))]
    return F,eye((-.36,-.335,.08),.05)+[B((-.27,-.40,-.03),.045,hd.cloth('cheek','#ff8f9f',.9,60,.2),(1.2,.4,.8))]+smile((-.44,0,-.05),.07,-.335)[:0]
TOYS=dict(bear=bear,bunny=bunny,penguin=penguin,frog=frog,duck=duck,octo=octo,whale=whale)
def shell(r,m_low,o=(0,0,0),clear=None):
    """шар с призом: низ цветной, верх прозрачный, между ними поясок"""
    n=24;low=[(r*math.sin(math.pi/2*i/n)+.0005,-r*math.cos(math.pi/2*i/n)) for i in range(n+1)];up=[(r*math.cos(math.pi/2*i/n)+.0005,r*math.sin(math.pi/2*i/n)) for i in range(n+1)]
    def sk(p,m):
        d=[(q*math.cos(2*math.pi*k/64),q*math.sin(2*math.pi*k/64),z) for q,z in p for k in range(64)];return smooth(mesh('sh',d,[(j*64+i,j*64+(i+1)%64,(j+1)*64+(i+1)%64,(j+1)*64+i) for j in range(len(p)-1) for i in range(64)],m,o))
    a=sk(low+[(r*.95,0)]+[(x*.95,z*.95) for x,z in low[::-1]],m_low);b=sk(up,clear or glass());c=lathe([(r*.97,-.04*r/.5),(r*1.035,-.03*r/.5),(r*1.045,0),(r*1.035,.03*r/.5),(r*.97,.04*r/.5)],m_low,o,64);b.visible_shadow=False;return [a,c],b
def glass(name='clear',k=.10,tint='#ffffff'):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;n,l=m.node_tree.nodes,m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');x=n.new('ShaderNodeMixShader');t=n.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=srgb(tint);g=n.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.04;f=n.new('ShaderNodeLayerWeight');f.inputs[0].default_value=.25;u=math_(n,l,'ADD',math_(n,l,'MULTIPLY',f.outputs['Facing'],.42),k*.35);l.new(u,x.inputs[0]);l.new(t.outputs[0],x.inputs[1]);l.new(g.outputs[0],x.inputs[2]);l.new(x.outputs[0],o.inputs[0]);return m
class Proto:
    """образец игрушки: копии пользуются одной сеткой"""
    def __init__(s,parts):
        s.p=[(o.data,o.visible_shadow) for o in parts]
        for o in parts:bpy.data.objects.remove(o)
    def put(s,loc,rot=(0,0,0),k=1.0,mw=None):
        e=bpy.data.objects.new('toyE',None);C().objects.link(e)
        if mw is not None:e.matrix_world=mw
        else:e.location=loc;e.rotation_euler=tuple(R(a) for a in rot);e.scale=(k,)*3
        e['parts']=1
        for d,sh in s.p:o=link(bpy.data.objects.new('toyP',d));o.parent=e;o.visible_shadow=sh
        return e
def toy(name,hair=1.0):
    F,H=TOYS[name]();f=bake(F);h=bake(H);return Proto(f+h+[fur(o,int(12000*hair),seed=i) for i,o in enumerate(f)])
BALLS=dict(red='#ff4a5a',blue='#2f8df0',yellow='#ffbe1f')
def capsule_ball(col):
    m=mat('ball'+col,BALLS[col],.28,coat=.6);a,b=shell(.46,m);st=mat('prize'+col,{'red':'#ffd23d','blue':'#ff7ab0','yellow':'#39c9b8'}[col],.4,coat=.3);pts=[]
    for i in range(10):an=math.pi*i/5;q=.21 if i%2==0 else .11;pts.append((q*math.sin(an),q*math.cos(an)))
    s=plate([pts],.13,st,(0,0,.16),.045);return Proto(bake(a+[s])+bake2(b))
def bake2(o):o2=bake([o])[0];o2.visible_shadow=False;return [o2]
# ---------- клешня: перчатка героя из четырёх пальцев
def claw(c,at,cable=7.0,swing=0,k=1.0):
    """c: 0 раскрыта, 1 обхватила игрушку, 1.6 сжата в кулак. at: точка под манжетой, откуда растут пальцы"""
    g=hd.cloth('H3','#12b0a4',.85,90,.5,.08,.5);dk=hd.cloth('clawband','#1c5f63',.85,110,.4);og=hd.cloth('clawcuff','#ff7d12',.6,70,.25,.06,.2,coat=.12);cr=hd.cloth('clawcream','#ffe9c4',.7,90,.3);st=bpy.data.materials.get('steel') or mat('steel','#c8ccd8',.28,.95);os=[]
    def lerp3(a,b,w):return [x+(y-x)*w for x,y in zip(a,b)]
    A=lerp3((74,22,-4),(60,-6,-62),min(1,c)) if c<=1 else lerp3((60,-6,-62),(34,-58,-120),(c-1)/.6)
    Ls=(.50,.47,.40)
    for az in(217,143,323,37):
        u=V((math.cos(R(az)),math.sin(R(az)),0));p=u*.30+V((0,0,-.02));P=[p]
        for L,a in zip(Ls,A):p=p+u*(math.sin(R(a))*L)-V((0,0,math.cos(R(a))*L));P.append(p)
        rs=[.205,.19,.175,.155];E=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]
        for i in range(3):
            a,b,d,e=E[i:i+4]
            for k in range(15):t=k/14;os.append(ball(b*(1-t)*(1-t)*(1+2*t)+d*t*t*(3-2*t)+(d-a)*.36*t*(1-t)*(1-t)-(e-b)*.36*t*t*(1-t),rs[i]+(rs[i+1]-rs[i])*t,g,seg=20))
    os.append(ball((0,0,.02),.44,g,(1,1,.62)))
    import bmesh
    bpy.context.view_layer.update();bm=bmesh.new()
    for o in os:d=o.data.copy();d.transform(o.matrix_basis);bm.from_mesh(d);bpy.data.objects.remove(o)
    d=bpy.data.meshes.new('claw');bm.to_mesh(d);bm.free();G=link(bpy.data.objects.new('claw',d),g);r=G.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.018;r.use_smooth_shade=True;q=G.modifiers.new('s','SMOOTH');q.factor=.5;q.iterations=10
    L=[G,lathe([(.36,.10),(.405,.12),(.41,.20),(.405,.30),(.36,.32)],dk,(0,0,0),64,sub=2),lathe([(.30,.30),(.50,.31),(.60,.40),(.62,.52),(.57,.65),(.42,.73),(.22,.75)],og,(0,0,0),64,sub=2)]
    for k in(-1,1):L.append(capsule((k*.095-.07+.05,-.605,.42),(k*.095+.07+.05,-.605,.62),.042,.042,cr));L.append(L.pop())
    L.append(lathe([(.10,.72),(.20,.73),(.21,.80),(.13,.86),(.07,.90)],st,(0,0,0),40,sub=1))
    e=bpy.data.objects.new('clawE',None);C().objects.link(e);e.location=at;e.rotation_euler=(0,R(swing),0);e.scale=(k,)*3;L+=[o for o in C().objects if o.name.startswith(('ball','tube')) and o.parent is None and o.data.materials and o.data.materials[0]==cr]
    for o in set(L):o.parent=e
    # витой трос
    z0=at[2]+.88*k;H_=cable-z0;top=V((at[0]+math.tan(R(swing))*H_*0,at[1],cable))
    for s in(0,1):
        n=int(H_/.05)+2;tube([(at[0]+.028*math.cos(i*.9+s*math.pi),at[1]+.028*math.sin(i*.9+s*math.pi),z0+H_*i/(n-1)) for i in range(n)],.034,st)
    return e
