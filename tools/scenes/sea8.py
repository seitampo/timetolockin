# Эталонный кадр рыбалки в новом качестве. O=папка python sea6.py имя сэмплы ширина [кусок x0,x1,y0,y1]
import sys,os
A=sys.argv[:]
src=open('./sea5.py',encoding='utf-8').read().split('def main(')[0];sys.argv=['sea5'];exec(compile(src,'sea5','exec'))
import hd,wear
from mathutils import noise,Matrix
from anim import ler
def nodes(m):return m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
def detail(name,scale=(8,8,8),bump=.4,dist=.03,dark=.25,rough=None,coat=None,det=5,big=None,wear_=None,sheen=0,sss=0):
    """фактура материалу сцены: рельеф, пятна цвета в тон, потёртые края"""
    m=bpy.data.materials.get(name)
    if not m or not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes:return print('нет',name)
    n,l,b=nodes(m);c=n.new('ShaderNodeTexCoord');i=n.new('ShaderNodeObjectInfo');ad=n.new('ShaderNodeVectorMath');ad.operation='MULTIPLY_ADD';cb=n.new('ShaderNodeCombineXYZ');[l.new(i.outputs['Random'],cb.inputs[k]) for k in range(3)];l.new(cb.outputs[0],ad.inputs[0]);ad.inputs[1].default_value=(37,53,71);l.new(c.outputs['Object'],ad.inputs[2]);mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=scale;l.new(ad.outputs[0],mp.inputs[0]);z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=1;z.inputs['Detail'].default_value=det;l.new(mp.outputs[0],z.inputs[0])
    inp=b.inputs['Base Color'];old=inp.links[0].from_socket if inp.links else None;hs=n.new('ShaderNodeHueSaturation');rg=n.new('ShaderNodeMapRange');rg.inputs[1].default_value=.32;rg.inputs[2].default_value=.68;rg.inputs[3].default_value=1-dark;rg.inputs[4].default_value=1+dark*.35;l.new(z.outputs[0],rg.inputs[0])
    v=rg.outputs[0]
    rr=n.new('ShaderNodeMapRange');rr.inputs[3].default_value=.86;rr.inputs[4].default_value=1.08;l.new(i.outputs['Random'],rr.inputs[0]);mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';l.new(v,mu.inputs[0]);l.new(rr.outputs[0],mu.inputs[1]);l.new(mu.outputs[0],hs.inputs['Value'])
    if old:l.new(old,hs.inputs['Color'])
    else:hs.inputs['Color'].default_value=inp.default_value
    out=hs.outputs[0]
    if wear_:
        bv=n.new('ShaderNodeBevel');bv.inputs[0].default_value=.05;bv.samples=6;g=n.new('ShaderNodeNewGeometry');d=n.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';l.new(bv.outputs[0],d.inputs[0]);l.new(g.outputs['Normal'],d.inputs[1]);q=n.new('ShaderNodeMapRange');q.inputs[1].default_value=.985;q.inputs[2].default_value=.90;l.new(d.outputs['Value'],q.inputs[0]);k=n.new('ShaderNodeMath');k.operation='MULTIPLY';l.new(q.outputs[0],k.inputs[0]);l.new(rg.outputs[0],k.inputs[1]);x=n.new('ShaderNodeMix');x.data_type='RGBA';l.new(k.outputs[0],x.inputs[0]);l.new(out,x.inputs[6]);x.inputs[7].default_value=srgb(wear_);out=x.outputs[2]
    l.new(out,inp);u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=dist;l.new(z.outputs[0],u.inputs['Height']);N=b.inputs['Normal']
    if big:
        y=n.new('ShaderNodeTexNoise');y.inputs['Scale'].default_value=big[0];l.new(ad.outputs[0],y.inputs[0]);w=n.new('ShaderNodeBump');w.inputs['Strength'].default_value=big[1];w.inputs['Distance'].default_value=big[2];l.new(y.outputs[0],w.inputs['Height']);l.new(w.outputs[0],u.inputs['Normal'])
    elif N.links:l.new(N.links[0].from_socket,u.inputs['Normal'])
    l.new(u.outputs[0],N)
    if rough is not None:b.inputs['Roughness'].default_value=rough
    if coat is not None:b.inputs['Coat Weight'].default_value=coat
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.4,.25,.2)
def blades(obs,per,h,mats,seed=1,up=.35):
    """трава: настоящие травинки пучками на верхних гранях"""
    q=random.Random(seed);V_=[[],[]];F=[[],[]]
    for o in obs:
        mw=o.matrix_world;P=[p for p in o.data.polygons if p.normal.z>up];ar=[p.area for p in P]
        for p in q.choices(P,ar,k=per):
            vs=[o.data.vertices[i].co for i in p.vertices];w=[q.random() for _ in vs];t=sum(w);c=mw@sum((v*(k/t) for v,k in zip(vs,w)),V((0,0,0)));nn=(p.normal+V((0,0,.8))).normalized()
            for _ in range(3):
                a=q.uniform(0,6.28);d=V((math.cos(a),math.sin(a),0));L=h*q.uniform(.6,1.25);e=c+nn*L+d*L*q.uniform(.1,.6);s=V((-d.y,d.x,0))*h*.13;j=q.random()<.45;k=len(V_[j]);m_=c+nn*L*.55+d*L*.12;V_[j]+=[tuple(c-s-nn*.05),tuple(c+s-nn*.05),tuple(m_+s*.7),tuple(e),tuple(m_-s*.7)];F[j]+=[(k,k+1,k+2,k+4),(k+4,k+2,k+3)]
    for j in(0,1):
        if V_[j]:mesh('blades',V_[j],F[j],mats[j])
def dress():
    sc=bpy.context.scene;C=sc.collection
    po=bpy.data.materials['wood2'].copy();po.name='post'
    for o in C.objects:
        if o.name.startswith('lathe') and o.data.materials and o.data.materials[0].name=='wood2':o.data.materials[0]=po
    detail('post',(11,11,1.0),.8,.05,.42,.7,.05,7,None)
    for i in range(3):detail(f'wood{i}',(15,1.3,15),.55,.035,.34,.62,.10,6,None,'#ffd9a0')
    for n,k in(('rope',26),):detail(n,(k,k,k),.7,.03,.25,.85,0)
    detail('nail',(20,)*3,.3,.01,.2)
    detail('crate',(2.2,14,14),.45,.022,.30,.5,.18,5,None,'#a9cbff');detail('crated',(12,12,2.0),.45,.022,.30,.55,.1,5,None,'#8fb6f5');detail('cratew',(9,)*3,.25,.012,.12,.5,.1)
    detail('rockR',(2.2,2.2,3),.5,.06,.16,.85,0);detail('rockR2',(2.2,2.2,3),.5,.06,.16,.85,0)
    for n in('bush','bush2'):detail(n,(2.6,)*3,.9,.30,.30,.85,0,6,None,None,.4)
    detail('grassR',(1.4,)*3,.5,.10,.16,.85,0,5,None,None,.3)
    detail('sandR',(5,5,5),.5,.08,.13,.95,0);detail('hw',(3,3,3),.3,.05,.10,.8);detail('hr',(1.2,9,9),.6,.12,.25,.6,.1);detail('palmt',(5,5,1.0),.7,.12,.35,.8);detail('lw',(3,)*3,.25,.04,.10,.6);detail('lr',(3,)*3,.25,.04,.15,.5,.2)
    for n in('bed','rk','rk2'):detail(n,(3.2,)*3,.6,.08,.22,.9)
    for n in('weed','weed2'):detail(n,(5,5,1.4),.4,.04,.35,.45,.3)
    for n in('co1','co2','co3'):detail(n,(11,)*3,.7,.05,.25,.6,.1)
    detail('rb',(14,)*3,.2,.01,.08,.42,.35)
    if 'cloud' in bpy.data.materials:
        m=bpy.data.materials['cloud'];n,l,b=nodes(m);c=n.new('ShaderNodeTexCoord');s=n.new('ShaderNodeSeparateXYZ');l.new(c.outputs['Generated'],s.inputs[0]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.02;r.color_ramp.elements[0].color=srgb('#ff9fb4');r.color_ramp.elements[1].position=.62;r.color_ramp.elements[1].color=srgb('#fffaf2');e=r.color_ramp.elements.new(.28);e.color=srgb('#ffcdb8');l.new(s.outputs[2],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color']);l.new(r.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.34;detail('cloud',(.35,)*3,.9,1.2,.05,1,0,6)
    detail('hazeM',(.9,.9,.35),.7,.5,.13,.95,0,7,(.28,.8,1.0));detail('hazeM2',(1.2,)*3,.8,.3,.18,.95,0,6)
    # перистые облака и солнечная дорожка
    def cir(name,col,st,sc_,lo,hi):
        def fn(n,l,k):
            t=n.new('ShaderNodeTexCoord');m=n.new('ShaderNodeMapping');m.inputs['Scale'].default_value=sc_;l.new(t.outputs['Object'],m.inputs[0]);z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=1;z.inputs['Detail'].default_value=6;z.inputs['Distortion'].default_value=.6;l.new(m.outputs[0],z.inputs[0]);r=n.new('ShaderNodeMapRange');r.interpolation_type='SMOOTHSTEP';r.inputs[1].default_value=lo;r.inputs[2].default_value=hi;l.new(z.outputs[0],r.inputs[0]);e=n.new('ShaderNodeSeparateXYZ');l.new(t.outputs['Generated'],e.inputs[0]);g=math_(n,l,'MULTIPLY',math_(n,l,'MULTIPLY',e.outputs[2],math_(n,l,'SUBTRACT',1.0,e.outputs[2])),4.0);return math_(n,l,'MULTIPLY',math_(n,l,'MULTIPLY',r.outputs[0],g),k)
        return glowmat(col,st,fn)
    for (x0,x1,z0,z1),st,sd in(((-130,130,9,24),.34,3),((-130,130,20,44),.30,8)):
        o=mesh('cirrus',[(x0,119,z0),(x1,119,z0),(x1,119,z1),(x0,119,z1)],[(0,1,2,3)],cir(f'cir{sd}','#ffe6d2',st,(.028,1,.24+.02*sd),.50,.78));ghost(o)
    # под водой вдали: силуэты скал и водорослей в дымке
    for k,(y,cols,seed) in enumerate(((8.85,['#1c7fb0','#2aa3c6'],2),(8.7,['#14699c','#2391b8'],9))):
        q=random.Random(seed);m=shader(f'far{k}',cols,-4.2,-1.2,1)
        for i in range(0):x=0; ghost(rock((x,y,-3.9),(q.uniform(1.0,2.2),.05,q.uniform(.7,1.9)*(1.0 if k==0 else .7)),m,seed+i,.30,3))
        for i in range(16):x=q.uniform(-14,12);hh=q.uniform(1.0,2.4);ghost(tube([(x+.22*math.sin(j*1.3+i),y-.06,-3.8+hh*j/5) for j in range(6)],.10,m,radii=[1,1.2,1.1,.9,.6,.15]))
    b1,b2=mat('bl1','#58c63e',.7),mat('bl2','#9be45a',.7)
    for m in(b1,b2):m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=srgb('#7bd94c');m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.05
    bpy.context.view_layer.update();blades([o for o in C.objects if o.name.startswith('cap')],11000,.15,(b1,b2),1,.12)
    # ящик: гвозди, медные уголки, верёвочные ручки
    br=mat('cbr','#d99a35',.32,.85);detail('cbr',(9,)*3,.3,.01,.35);x,y,z=CX,-.35,Z
    for s in(-1,1):
        for t in(-1,1):
            for zz in(.12,.88):box((x+t*.72,y-.64,z+zz),(.22,.03,.20),br,.02);[ball((x+t*.72+u*.06,y-.665,z+zz+w),.018,br,(1,.6,1),seg=12) for u in(-1,1) for w in(-.05,.05)]
    # рыба на ящике одним контуром
    w=bpy.data.materials['cratew']
    for o in list(C.objects):
        if o.type=='CURVE' and o.data.materials and o.data.materials[0]==w:bpy.data.objects.remove(o)
    ell=lambda a:(.30*math.cos(a)-.02,.17*math.sin(a));body=[ell(R(-158+i*316/30)) for i in range(31)];tail=[(-.40,.10),(-.50,.185),(-.535,.15),(-.485,0),(-.535,-.15),(-.50,-.185),(-.40,-.10)];plate([body+tail],.03,w,(CX,-.35-.63,Z+.5),.012);tube([(CX-.01,-.35-.667,Z+.5+.11),(CX-.05,-.35-.667,Z+.5),(CX-.01,-.35-.667,Z+.5-.11)],.012,bpy.data.materials['crated'])
def light(hero=()):
    sc=bpy.context.scene
    for o in list(sc.collection.objects):
        if o.type=='LIGHT':bpy.data.objects.remove(o)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.34;sc.world.node_tree.nodes['Background'].inputs[0].default_value=srgb('#c4c8ff')
    sun((.62,.55,-.66),3.9,'#ffe9c6',1.0)
    a=area((3.0,7.5,6.5),(-3.6,0,2.2),900,3,'#ffb066');a=area((-10,6,6),(-3.8,0,2),420,3,'#c79bff');area((-1,-13,4),(-3.6,0,2.0),330,6,'#ffe2cc')
    if hero:      # свет только для героя: лицо яркое, сзади тёплый контур
        K=bpy.data.collections.new('hero')
        for o in hero:K.objects.link(o)
        for a in(area((-7,-9,5.5),(-3.9,0,2.9),400,2.2,'#ffedd2'),area((-1,-9,.8),(-3.9,0,2.6),170,3,'#ffd9b8'),area((-1.2,4,5.2),(-3.9,0,3.2),420,1.2,'#ffc27a'),area((-7.5,4,4.5),(-4,0,3),260,1.4,'#e3b4ff')):a.light_linking.receiver_collection=K;a.visible_glossy=True
import wear2;wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star));import layers3;Layers=layers3.Layers;EXT=os.environ.get('EXT','.png')
def main(what,frames,q,pc):
    setup(2560,1440,samples=q,world='#cfd6ff',strength=.55);sc=bpy.context.scene;C=sc.collection;r=sc.render;r.use_persistent_data=True;r.resolution_percentage=pc;r.image_settings.compression=15;sc.cycles.adaptive_threshold=.015;sc.cycles.max_bounces=6;hd.fabrics()
    if EXT=='.webp':r.image_settings.file_format='WEBP';r.image_settings.quality=98;r.image_settings.color_mode='RGBA'
    def shot(name):r.filepath=OUT+name+EXT;bpy.ops.render.render(write_still=True)
    def border(b):r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b
    if what in('item','fr','shade','hook','bub'):
        area((-4,-6,6),(0,0,0),700,2,'#fff6e6');area((5,-5,2),(0,0,0),180,4,'#ffd0dc');r.film_transparent=True;c=camera((0,-10,.6),(0,0,0),50);c.data.type='ORTHO';c.data.ortho_scale=2.6;r.resolution_x=r.resolution_y=640
        def can():
            m=mat('tin','#e9eef2',.2,.7);lathe([(.45,-.6),(.5,-.57),(.5,.57),(.45,.6)],m,(0,0,0),40);lathe([(.51,-.38),(.51,.38)],mat('lab','#ff4f5e',.35,coat=.5),(0,0,0),40);ball((0,-.5,0),.2,mat('dot','#ffe14a',.4),(1,.12,1));o=lathe([(.46,-.02),(.46,.02)],m,(-.3,0,.86),32);o.rotation_euler=(0,R(-55),0)
        def tyre():
            k=mat('ty','#3a3f58',.55);g=mat('hub','#c9d2e6',.3,.5);lathe([(.38,-.2),(.72,-.24),(.82,-.12),(.82,.12),(.72,.24),(.38,.2),(.38,-.2)],k,(0,0,0),48,(R(90),0,0),1)
            for i in range(14):a=2*math.pi*i/14;box((.82*math.cos(a),0,.82*math.sin(a)),(.12,.4,.16),k,.03,(0,-a,0))
        def pot():
            m=mat('pt','#8a5cf0',.2,coat=.8);w=mat('pw','#ffd23d',.3,coat=.4);ball((0,0,-.1),.6,m,(1.1,1,.9));lathe([(.36,0),(.3,.1),(.06,.16)],m,(0,0,.4));ball((0,0,.64),.1,w);tube([(-.55,0,-.1),(-.85,0,.1),(-.95,0,.42)],.11,m,radii=[1.3,1,.8]);tube([(.55,0,.25),(.95,0,.25),(.92,0,-.25),(.55,0,-.35)],.075,w);lathe([(.35,-.06),(.4,0),(.35,.06)],w,(0,0,-.62))
        def duck():
            y=mat('dy','#ffd42e',.22,coat=.8);o=mat('do','#ff7a2e',.3,coat=.6);k=mat('dk','#141428',.1,coat=1);ball((0,0,-.3),.72,y,(1.1,.8,.72));ball((-.3,0,.42),.46,y);ball((.66,0,-.02),.26,y,(1.2,.7,1),(0,R(-40),0));ball((-.78,-.05,.34),.2,o,(1.2,1,.5));ball((-.42,-.4,.54),.07,k,(1,.6,1.4));ball((.12,-.52,-.25),.34,y,(1.2,.4,.75),(0,R(-15),0))
        def clock():
            m=mat('ck','#ff4f6a',.25,coat=.8);w=mat('cw','#fffaf0',.4);k=mat('ckk','#23264a',.4);g=mat('cg','#ffc93d',.25,.7);lathe([(.62,-.2),(.74,-.14),(.74,.14),(.62,.2)],m,(0,0,-.05),48,(R(90),0,0));lathe([(.6,0),(.6,.03)],w,(0,-.2,-.05),48,(R(90),0,0));tube([(0,-.27,-.05),(0,-.27,.36)],.04,k,bez=False);tube([(0,-.27,-.05),(.26,-.27,.08)],.05,k,bez=False);ball((0,-.27,-.05),.07,k)
            for s in(-1,1):ball((s*.42,0,.72),.27,g,(1,1,.75),(0,R(s*32),0));capsule((s*.4,0,-.6),(s*.55,0,-.88),.08,.07,k)
            capsule((0,0,.66),(0,0,.92),.05,.08,k)
        def cactus():
            g=mat('cc','#3fb85a',.4,coat=.3);p=mat('cp','#ff8a3c',.4,coat=.4);w=mat('cs','#fff6d8',.4);f=mat('cfl','#ff5fa8',.35,coat=.4);capsule((0,0,-.35),(0,0,.55),.32,.3,g);tube([(.25,0,0),(.62,0,.02),(.66,0,.4)],.14,g);ball((.66,0,.4),.14,g);tube([(-.25,0,-.12),(-.58,0,-.1),(-.6,0,.2)],.13,g);ball((-.6,0,.2),.13,g);lathe([(.4,-.98),(.52,-.48),(.6,-.48),(.6,-.3),(.5,-.3),(.45,-.42)],p,n=40);ball((0,0,.9),.15,f,(1.3,1.3,.7))
            q_=random.Random(2)
            for i in range(26):a=q_.uniform(-1.2,1.2);z=q_.uniform(-.2,.75);ball((.31*math.sin(a),-.31*math.cos(a),z),.028,w,seg=8)
        O=('#ffc12e','#ff7a2e')
        fs=[lambda:boot((-.12,0,-.72),(0,0,-15),1.15),can,duck,tyre,pot,clock,cactus,lambda:fish((.1,0,0),1.45,O),lambda:fish((.1,0,0),1.45,('#3fa2ff','#1f5fe0')),lambda:fish((.1,0,0),1.45,('#ff8fc0','#ff4f8f'))]
        def toy():      # игрушкам лёгкая фактура, чтобы не выглядели голым пластиком
            for m in list(bpy.data.materials):
                if m.users and not m.get('ok') and m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:m['ok']=1;detail(m.name,(5,)*3,.18,.012,.16)
        if what=='item':
            for i in frames:
                n=set(C.objects);fs[i]();toy();shot(f'item{i:02d}')
                for o in list(C.objects):
                    if o not in n:bpy.data.objects.remove(o)
        if what=='fr':c.data.ortho_scale=4.2;r.resolution_x=r.resolution_y=760;fridge((0,0,-1.7),(0,0,-6));toy();shot('fr00')
        if what=='shade':c.location=(0,-10,0);c.rotation_euler=(R(90),0,0);c.data.ortho_scale=4.4;r.resolution_x=r.resolution_y=640;shadow((0,0,0),1);shot('shade00')
        if what=='hook':c.data.ortho_scale=1;r.resolution_x=r.resolution_y=160;hook((-.12,0,.3));shot('hook00')
        if what=='bub':
            c.data.ortho_scale=2.2;r.resolution_x=r.resolution_y=128;bubbles(0,0,0,0,1);w=mat('bw','#ffffff',.3,emit=1.6);ball((0,0,0),1,bpy.data.materials['bub'],seg=48);ball((-.35,-.8,.38),.2,w);shot('bub00')
        return
    world(1.15);crate();dress();c=camera((-1.4,-20,2.3),(-1.4,0,2.3),46);c.data.shift_y=-.055;c.data.dof.use_dof=True;c.data.dof.focus_distance=20;c.data.dof.aperture_fstop=1.1;
    if what in('bg','foam','burst','door'):light()
    bpy.context.view_layer.update();tips={}
    if what=='bg':r.resolution_x=3200;c.data.sensor_width=45;c.data.shift_y=-.044;[border(tuple(map(float,b.split(',')))) for b in(os.environ.get('CROP'),) if b];shot('bg00');return
    if what=='foam' or what=='burst':
        border(BOX['foam']);r.film_transparent=True;n0=set(C.objects)
        for o in n0:
            if o.type in('MESH','CURVE','META','FONT'):o.visible_camera=False
        for i in frames:
            if what=='foam':
                foam(2.0,1.15,40,2,.9);q_=random.Random(1);t=i/8
                for o in C.objects:
                    if o not in n0:f=q_.uniform(0,6.28);o.location.z+=.12*math.sin(2*math.pi*t+f);o.location.x+=.06*math.cos(2*math.pi*t+f)
            else:
                t=i/11;q_=random.Random(4);m=mat('foam','#ffffff',.5,emit=.25);k=(1-t)**.6
                for j in range(34):a=q_.uniform(0,6.28);d=q_.uniform(.35,1)*(.7+.8*t);ball((2.0+d*math.cos(a),-1.4+d*.6*math.sin(a),.06+q_.uniform(0,.16)),max(.01,q_.uniform(.14,.27)*k),m,(1,1,.8),seg=20)
                for j in range(40):
                    vx=q_.uniform(-1.5,1.5);vz=q_.uniform(2.2,5.2)*(1-.3*abs(vx)/1.5);z=.1+vz*t*1.15-4.2*t*t
                    if z>0:ball((2.0+vx*t*1.1,-1.4+q_.uniform(-.3,.3),z),q_.uniform(.06,.15)*(1-.45*t),m,(1,1,1.25),seg=16)
            shot(f'{what}{i:02d}')
            for o in list(C.objects):
                if o not in n0:bpy.data.objects.remove(o)
        return
    if what=='door':
        border(BOX['door']);n0=set(C.objects)
        for i in frames:      # 0-11 открывается, 12-19 рыбы внутри шевелятся
            w=sm(cl(i/11));w=w+.06*math.sin(math.pi*cl((i-8)/4)) if i<12 else 1;fridge2((.05,.15,Z+.1),w if i else 0,(i%8)/8);shot(f'door{i:02d}')
            for o in list(C.objects):
                if o not in n0:bpy.data.objects.remove(o)
        return
    border(BOX['joy' if what=='joy' else 'hero']);h=Hero();L=Layers(h,BOX['joy' if what=='joy' else 'hero'],W=2560,H=1440);hd.skin(h);LH=None;n0=set(C.objects)
    for i in frames:
        def rig(p,rr,face='smile',key=0,dz=0):
            h.pose(loc=(X,0,Z+dz),face=face,key=key,**p);rod(h,list(rr),[(rr[-1][0],-1.5,rr[-1][1]-.02)]);t=w2c(sc,c,V((rr[-1][0],h.rig.matrix_world.translation.y-.9,rr[-1][1])));tips[f'{i:02d}']=(round(t.x,4),round(1-t.y,4))
        if what=='pull':w=i/27;rig(pose3(w),three(R0,R1,R2,w),'smile' if w<.15 else 'strain',30*w)
        if what=='idle':t=i/12;b=math.sin(2*math.pi*t);rig(dict(P0,hip=(0,0,1.16+.016*b),head=(1.5*b,2*math.sin(2*math.pi*t+1),-14)),ler(R0,tuple((x,z+.06*j) for j,(x,z) in enumerate(R0)),.5*b))
        if what=='hold':
            t=i/8;b=math.sin(2*math.pi*t);rig(dict(P2,torso=(-26+1.5*b,2*math.cos(2*math.pi*t),0)),ler(R2,tuple((x+.05*j,z-.06*j) for j,(x,z) in enumerate(R2)),.5*b),'strain',30+180*t);drops(((-5.35,4.0+.12*b),(-5.65,3.55-.1*b),(-5.8,4.05+.1*b)))
        if what=='whip':
            t=i/17;w=sm(cl(t/.33));v=sm(cl((t-.4)/.6));p=mix(mix(P2,dict(P4,torso=(-20,0,0)),w),P0,v);rig(p,ler(ler(R2,RU,w),R0,v),'oh' if t<.75 else 'smile',(1-t)*360)
        if what=='err':w=sm(i/7);rig(mix(P1,PE,w),ler(R1,((-2.1,3.3),(-1.55,3.55),(-1.0,3.75),(-.5,3.9),(0,4.0)),w),'oh')
        if what=='joy':t=i/14;j=max(0,math.sin(2*math.pi*t));s=max(0,-math.sin(2*math.pi*t));p=dict(PJ,hip=(0,0,1.18-.2*s),feet=((.4,-.1,.383),(-.4,.1+.25*j,.383+.12*j)),torso=(-4+8*s,0,0));rig(p,tuple((x+.12*k*(j-s)*.5,z-.1*s) for k,(x,z) in enumerate(RJ)),'happy',360*t,.3*j)
        held=[o for o in C.objects if o not in n0 and o not in h.extra]
        if what=='joy':hd.mouth(h)
        for n_,a_ in(('rodw',((3,3,3),.2,.01,.25)),('brass',((12,)*3,.25,.006,.15,.24)),('grip',((34,)*3,.25,.006,.15,.75,0,3))):
            for m_ in [m_ for m_ in bpy.data.materials if m_.name.startswith(n_) and not m_.get('ok') and m_.users]:m_.name=n_+'x';detail(m_.name,*a_);m_['ok']=1;m_.name='done'
        if LH is None:light([o for o in h.parts if o.type!='ARMATURE']+L.new);LH=bpy.data.collections['hero'];n0|={o for o in C.objects if o.type=='LIGHT'}
        for o in list(h.extra)+held:LH.objects.link(o)
        n_=f'{what}{i:02d}'
        if os.environ.get('TRUTH'):L.truth(n_+'-truth',os.environ['TRUTH'].split(','))
        elif not os.path.exists(OUT+n_+'.ok'):L.go(n_,held=held);print('OK',n_,flush=True)
        for o in list(C.objects):
            if o not in n0 or o in h.extra:bpy.data.objects.remove(o)
        h.extra=[]
    json.dump(tips,open(f'{OUT}tips-{what}-{frames[0]:02d}.json','w'))
a=A;fr=[]
for p_ in a[2].split(','):
    lo,hi=(p_.split('-')+[p_])[:2] if '-' in p_ else (p_,p_);fr+=list(range(int(lo),int(hi)+1))
main(a[1],fr,int(a[3]),int(a[4]) if len(a)>4 else 100)
