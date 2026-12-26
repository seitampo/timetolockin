# Кадры игры «Ночь в музее». Мир повторяется каждые 10,4 единицы, поэтому конец перебежки совпадает с началом.
import sys;sys.path.insert(0,'.');A_=sys.argv[:]
import museum3 as mu
from museum3 import *
sys.path.insert(0,'.')
import os,bpy,hd,wear,wear2,layers3
from layers3 import Layers
wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star));EXT=os.environ.get('EXT','.png')
D={'__name__':'x'};src_=open('./sea8.py',encoding='utf-8').read();exec(compile(src_.split('\ndef main(')[0],'d','exec'),D);detail=D['detail'];sys.argv=A_
OUT=os.environ.get('O','./rawm/');PC=int(os.environ.get('PC','100'));STEP=10.4;H=2.25;Y=.5;HX=-2.9;CAM=(2.6,-17.2,5.2);TO=(.35,0,2.62);HEAD=V((4.9,.6,5.0))
def tile_hall():
    src=open('./museum3.py',encoding='utf-8').read()
    for a,b in (("mat('wall','#4b4893',.75)","mat('wall','#5a588c',.8)"),("mat('trim','#6562ab',.6)","mat('trim','#7c79ad',.55)"),("mat('t1','#5d5a9c',.16,coat=.2),mat('t2','#45427f',.16,coat=.2)","mat('t1','#8783a8',.22,coat=.2),mat('t2','#4a4870',.22,coat=.2)"),("range(-9,11)","range(-12,24)"),("range(-7,3)","range(-9,4)"),("i*1.7-(cam%3.4)+.85,j*1.7+.2","i*1.3,j*1.3+.2"),("(1.69,1.69,.1)","(1.29,1.29,.1)"),("range(-2,4)","range(-3,6)"),("[[(-16,0),(26,0),(26,9),(-16,9)]]","[[(-19,0),(32,0),(32,9),(-19,9)]]"),("i==(1 if cam>5 else 0) or i==3 and cam<5","i%2==0"),("box((4,WY-.3,.2),(46,","box((6,WY-.3,.2),(60,")):
        assert a in src,a;src=src.replace(a,b)
    g={'__name__':'x'};exec(compile(src,'m','exec'),g);return g
def ler(a,b,w):
    if isinstance(a,(int,float)):return a+(b-a)*w
    return tuple(ler(x,y,w) for x,y in zip(a,b))
def mix(p,q,w):return {k:ler(p[k],q[k],w) for k in p}
sm=lambda t:t*t*(3-2*t)
cl=lambda t:max(0.,min(1.,t))
BASE=dict(yaw=20,hip=(0,0,1.18),torso=(0,-3,0),head=(3,3,0),hands=((.8,-.5,1.35),(-.8,-.1,1.1)),elbow=((.4,.6,-.3),(-.4,.6,-.3)),feet=((.39,0,.383),(-.39,0,.383)),footr=((0,0,0),(0,0,0)),knee=((.25,-1,0),(-.25,-1,0)))
LOW={**BASE,'yaw':8,'hip':(0,.12,.5),'torso':(26,0,0),'head':(-4,0,0),'hands':((.42,-.52,.85),(-.42,-.52,.85)),'feet':((.44,0,.383),(-.44,0,.383)),'knee':((.7,-1,.2),(-.7,-1,.2))}
def run(ph,yaw):
    f=[];r=[];h=[]
    for i,s in enumerate((1,-1)):
        a=ph+i*math.pi;f.append((s*.22,-.62*math.cos(a),.42+.5*max(0,math.sin(a))));r.append((-38*math.cos(a)*(math.sin(a)>-.2)+10,0,0));h.append((s*.62,.58*math.cos(a)-.08,1.42-.12*math.cos(a)))
    return dict(yaw=yaw,hip=(0,-.05,1.12+.09*abs(math.sin(ph))),torso=(17,0,4*math.sin(ph)),head=(4,0,-24),hands=tuple(h),elbow=((.6,.8,-.6),(-.6,.8,-.6)),feet=tuple(f),footr=tuple(r),knee=((.1,-1,0),(-.1,-1,0)))
PATH=[(HX,Y+1.25),(-.95,Y+1.1),(.35,-1.1),(2.4,-1.75),(4.3,-1.2),(5.35,Y+.9),(HX+STEP,Y+1.25)]
def path():    # гладкая кривая, одинаковые шаги по длине
    P=[V((*p,0)) for p in PATH];P=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]];o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for k in range(40):t=k/40;o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-2]);L=[0]
    for a,b in zip(o,o[1:]):L.append(L[-1]+(b-a).length)
    return o,L
def ghost(o):o.visible_shadow=o.visible_glossy=o.visible_diffuse=False;return o
def shaft():
    m=bpy.data.materials.get('shaftM')
    if m:return m
    m=bpy.data.materials.new('shaftM');m.use_nodes=True;n,l=m.node_tree.nodes,m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');mx=n.new('ShaderNodeMixShader');t=n.new('ShaderNodeBsdfTransparent');e=n.new('ShaderNodeEmission');e.inputs[0].default_value=srgb('#9fb6ff');e.inputs[1].default_value=.55
    c=n.new('ShaderNodeNewGeometry');x=n.new('ShaderNodeSeparateXYZ');l.new(c.outputs['Position'],x.inputs[0]);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.2;r.inputs[2].default_value=5;r.inputs[3].default_value=0;r.inputs[4].default_value=.085;l.new(x.outputs[2],r.inputs[0]);l.new(r.outputs[0],mx.inputs[0]);l.new(t.outputs[0],mx.inputs[1]);l.new(e.outputs[0],mx.inputs[2]);l.new(mx.outputs[0],o.inputs[0]);return m
class Stage:
    def __init__(s,res,q,hero=True,last=False):
        setup(2560,1440,samples=q,world='#9896dc',strength=.27);bpy.context.scene.render.use_persistent_data=True;bpy.context.scene.render.resolution_percentage=PC;bpy.context.scene.render.image_settings.compression=15;bpy.context.scene.cycles.adaptive_threshold=.015;bpy.context.scene.cycles.max_bounces=6;hd.fabrics();I=bpy.context.scene.render.image_settings
        if EXT=='.webp':I.file_format='WEBP';I.quality=98;I.color_mode='RGBA'
        s.last=last;s.g=tile_hall();s.g['hall'](.8,3 if last else None);s.L=[];n=set(bpy.context.scene.collection.objects);s.g['lights']();s.L=[(o,o.location.copy()) for o in bpy.context.scene.collection.objects if o not in n];s.h=Hero()
        for k in(-1,0,1)if last else(-1,0,1,2):
            gx=2.0+STEP*k if not(last and k==1) else 11.0;s.g['statue'](s.h,gx,Y,H) if gx!=11 else None;s.g['plinth'](gx,h=H);s.g['plinth'](HX+STEP*k,h=H)
        r=mat('rail','#3a3670',.4,.4);box((6,HEAD.y,6.35),(60,.16,.16),r,.04);s.fine();s.rim();s.c=camera(CAM,TO,51);d=s.c.data.dof;d.use_dof=True;d.focus_distance=19.5;d.aperture_fstop=1.3;s.puffs=[];s.lay=None;s.held=[]
        if not hero:
            for o in s.h.parts+s.h.extra:o.hide_render=True
    def fine(s):
        # фактура: мраморный пол, штукатурка, камень, латунь. Свет луны падает из окон на пол
        for n,a in dict(wall=((1.1,)*3,.30,.03,.16,None,None,6,(.35,.35,.35)),trim=((3,)*3,.22,.015,.14),t1=((.9,)*3,.05,.004,.34,None,None,8),t2=((.9,)*3,.05,.004,.40,None,None,8),marble=((1.4,)*3,.12,.01,.26,None,None,8),stone=((5,)*3,.45,.02,.22),gold=((10,)*3,.22,.006,.18),teal=((6,)*3,.2,.01,.15)).items():detail(n,*a)
        s.loop()
        for n in('t1','t2'):
            b=bpy.data.materials[n].node_tree.nodes['Principled BSDF'];b.inputs['Coat Weight'].default_value=.35;b.inputs['Coat Roughness'].default_value=.07
        C=bpy.context.scene.collection;P_=5.2;WY=s.g['WY']
        for o in C.objects:      # небо и луна не загораживают лунный свет
            if o.type=='MESH' and any(m and m.name.split('.')[0] in('ns','moon') for m in o.data.materials):o.visible_shadow=False
        sun((.34,-.70,-.62),10,'#a9beff',1.2).visible_glossy=False
        fr=mat('frame','#54518f',.5);st=mat('star','#dfe8ff',.5,emit=1.6);rn=random.Random(5)
        for i in range(-4,7):
            x=i*P_-.8
            if s.last and i==3:continue
            tube([(x,WY-.02,1.55),(x,WY-.02,5.33)],.045,fr,bez=False);tube([(x-1.44,WY-.02,3.75),(x+1.44,WY-.02,3.75)],.045,fr,bez=False)      # переплёт окна: его тень ложится на пол
            rn=random.Random(5+i%2)
            for k in range(5):ghost(ball((x+rn.uniform(-1.6,1.9),WY+2.4,rn.uniform(2.6,6.2)),rn.choice((.018,.026,.036)),st,seg=8))
            for z0,z1 in((.62,1.22),):tube([(x-1.2,WY-.2,z0),(x+1.2,WY-.2,z0),(x+1.2,WY-.2,z1),(x-1.2,WY-.2,z1)],.03,bpy.data.materials['trim'],closed=True,bez=False)
            # мягкий луч лунного света в воздухе
            v=V((.34,-.70,-.62))*4.4;a_=[V((x+cx*1.32,WY-.4,z)) for cx,z in((-1,1.65),(1,1.65),(1,3.85),(.92,4.3),(.71,4.72),(.38,5.0),(0,5.1),(-.38,5.0),(-.71,4.72),(-.92,4.3),(-1,3.85))];n_=len(a_)
            ghost(mesh('shaft',a_+[q_+v for q_ in a_],[(k,(k+1)%n_,(k+1)%n_+n_,k+n_) for k in range(n_)],shaft()))
    def loop(s):
        # фактура повторяется вместе с залом: конец перебежки должен до точки совпасть с началом. Стык спрятан за колонной или между плитками
        for n,x0 in dict(wall=1.8,trim=2.57,t1=.65,t2=.65,marble=4.7,stone=4.7,gold=4.7,teal=4.7).items():
            m=bpy.data.materials[n];N,L=m.node_tree.nodes,m.node_tree.links;g=N.new('ShaderNodeNewGeometry');sp=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],sp.inputs[0]);cb=N.new('ShaderNodeCombineXYZ')
            a=N.new('ShaderNodeMath');a.operation='SUBTRACT';L.new(sp.outputs[0],a.inputs[0]);a.inputs[1].default_value=x0;b=N.new('ShaderNodeMath');b.operation='FLOORED_MODULO';L.new(a.outputs[0],b.inputs[0]);b.inputs[1].default_value=STEP
            L.new(b.outputs[0],cb.inputs[0]);L.new(sp.outputs[1],cb.inputs[1]);L.new(sp.outputs[2],cb.inputs[2]);i=N.new('ShaderNodeObjectInfo');r=N.new('ShaderNodeMath');r.operation='DIVIDE';L.new(i.outputs['Object Index'],r.inputs[0]);r.inputs[1].default_value=997
            for k in list(L):
                if k.from_node.type=='TEX_COORD' and k.from_socket.name=='Object':L.new(cb.outputs[0],k.to_socket)
                elif k.from_node.type=='OBJECT_INFO' and k.from_socket.name=='Random':L.new(r.outputs[0],k.to_socket)
        bpy.context.view_layer.update()
        for o in bpy.context.scene.collection.objects:
            if o.type in('MESH','CURVE'):
                p=[o.matrix_world@V(c) for c in o.bound_box];c=sum(p,V((0,0,0)))/8;w=max(q_.x for q_ in p)-min(q_.x for q_ in p)
                o.pass_index=random.Random(f'{0 if w>9 else round(((c.x+50.03)%STEP)*5)} {round(c.y*5)} {round(c.z*5)}').randrange(997)
    def key(s):
        # свет только для героя: лицо читается, сзади холодный контур луны
        K=bpy.data.collections.new('hero')
        for o in [o for o in s.h.parts if o.type!='ARMATURE']+s.lay.new:K.objects.link(o)
        s.K=K;n=set(bpy.context.scene.collection.objects)
        for a in(area((-5.5,-8,5),(HX,Y+1.2,2.2),215,2.0,'#ffe6cf'),area((HX+3,-7.5,1.2),(HX,Y+1.2,1.8),55,3,'#ffc7a0'),area((HX+2.6,3.0,4.8),(HX,Y+1.2,2.6),300,1.2,'#9fc0ff')):a.light_linking.receiver_collection=K
        s.L+=[(o,o.location.copy()) for o in bpy.context.scene.collection.objects if o not in n]
    def rim(s):
        c=bpy.data.collections.new('rim')
        for o in bpy.context.scene.collection.objects:
            if o.type in('MESH','CURVE') and not any(m and m.name.split('.')[0] in('wall','trim','t1','t2','ns','moon','rail','frame','star','shaftM') for m in o.data.materials):c.objects.link(o)
        for a in s.g['RIM']:a.light_linking.receiver_collection=c
        s.rc=c
    def layers(s,box=None,full=False):s.lay=Layers(s.h,box,full,W=2560,H=1440,link=s.rc);hd.skin(s.h);s.key()
    def pan(s,x):
        for o,l in s.L:o.location=l+V((x,0,0))
        s.c.location=V(CAM)+V((x,0,0))
    def border(s,b):
        r=bpy.context.scene.render;r.use_border=bool(b);r.use_crop_to_border=bool(b)
        if b:r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b
    def out(s,name,png=False,**k):
        for o in s.h.extra:
            if o.name not in s.rc.objects:s.rc.objects.link(o)
            if s.lay and o.name not in s.K.objects:s.K.objects.link(o)
        if s.lay and os.path.exists(OUT+name+'.ok'):return
        if s.lay and os.environ.get('TRUTH'):s.lay.box=s.lay.box if not s.lay.full else None;s.lay.truth(name,os.environ['TRUTH'].split(','));return
        if s.lay:s.lay.go(name,s.held,s.puffs);print('OK',name,flush=True);return
        p=f'{OUT}{name}{EXT}';bpy.context.scene.render.filepath=p;bpy.ops.render.render(write_still=True)
        return
BOX=(.12,.46,.10,.74)      # часть кадра с тумбой героя: слева, справа, снизу, сверху
def main(what,frames,res,q):
    if what=='low':      # приседание: 0 стоит, 1 спрятался
        s=Stage(res,q);s.layers(BOX)
        for i in frames:
            w=i/23;s.h.pose(loc=(HX,Y+1.25,0),face='sly' if w<.25 else 'oh' if w<.75 else 'strain',key=0,**mix(BASE,LOW,w));s.out(f'low{i:02d}')
    if what=='idle':     # ждёт: крутится ключ, качается голова, моргает
        s=Stage(res,q);s.layers(BOX)
        for i in frames:
            t=i/16;p=dict(BASE);b=math.sin(2*math.pi*t);p['hip']=(0,0,1.18+.018*b);p['head']=(3+2*b,3+2.5*math.sin(2*math.pi*t+1),0);s.h.pose(loc=(HX,Y+1.25,0),face='calm' if i in(10,11) else 'sly',key=0,**p);s.out(f'idle{i:02d}')
    if what=='err':
        s=Stage(res,q);s.layers(BOX);s.h.pose(loc=(HX,Y+1.25,0),face='strain',key=20,**{**mix(BASE,LOW,.12),'torso':(6,14,0),'head':(4,12,0)});s.out('err00')
    if what=='run':
        s=Stage(res,q);fast();s.layers(full=True);o,L=path();pf=mat('puff','#e9e6ff',.9,emit=.1);T=48
        for i in frames:
            t=i/T;u=sm(cl((t-.03)/.90))*.55+cl((t-.03)/.90)*.45;d=u*L[-1];j=min(range(len(L)),key=lambda k:abs(L[k]-d));k0,k1=max(0,j-3),min(len(o)-1,j+3);dr=o[k1]-o[k0];yaw=min(112,math.degrees(math.atan2(dr.x,-dr.y))*.86);w=sm(cl(t/.10))*sm(cl((1-t)/.12));ph=d/1.75*math.pi
            p=mix(BASE,run(ph,yaw),w);hop=.10*abs(math.sin(ph))*w
            s.h.pose(loc=(o[j].x,o[j].y,hop),face='sly',key=(d*70*w)%360,**p);s.pan(STEP*sm(cl((t-.04)/.9)))
            for b in s.puffs:bpy.data.objects.remove(b)
            s.puffs=[]
            for n in range(1,14):      # пыль из-под ног остаётся позади и тает
                dd=n*1.0;age=(d-dd)/7
                if 0<age<1 and dd<L[-1]-2:
                    q_=o[min(range(len(L)),key=lambda k:abs(L[k]-dd))];z=.26*math.sin(math.pi*min(1,age*1.1+.12))
                    if z>.02:
                        for a,b_ in((-.16,1),(.14,.75)):s.puffs.append(ball((q_.x+a,q_.y+a*.6,.12+age*.35),z*b_,pf,seg=16))
            s.out(f'run{i:02d}')
    if what=='final':finale(frames,res,q)
    if what in('home','beam','head'):
        s=Stage(res,q,hero=False)
        if what=='home':
            for i in frames:s.pan(STEP*i);s.out('home' if not i else 'home-next')      # home-next для проверки: должен совпасть с home
        A=[V((4.6,-1.9,0)),V((.5,-1.9,0)),V((HX-.05,Y+.9,2.95)),V((-7.4,Y+.9,3.6))]
        def aim(u):x=u*3;i=min(2,int(x));return A[i].lerp(A[i+1],x-i)
        def head(u,on):
            n=set(bpy.context.scene.collection.objects);p=s.g['cctv'](HEAD,aim(u),on);new=[o for o in bpy.context.scene.collection.objects if o not in n]
            for a in new[-2:]:bpy.data.objects.remove(a)          # вместо крепления к стене подвес на рельсе
            g=bpy.data.materials['gold'];tube([HEAD+V((0,0,.3)),V((HEAD.x,HEAD.y,6.3))],.1,g);box((HEAD.x,HEAD.y,6.28),(.6,.34,.2),g,.06);return n,p
        def clean(n):
            for o in list(bpy.context.scene.collection.objects):
                if o not in n:bpy.data.objects.remove(o)
        if what=='head':          # сама камера, прозрачный фон
            for o in list(bpy.context.scene.collection.objects):
                if o.type in('MESH','CURVE'):o.hide_render=True
            bpy.context.scene.render.film_transparent=True;s.border((.78,1,.70,1))
            for i in frames:
                on=i<32;n,_=head((i if on else 5)/31,on);
                for o in bpy.context.scene.collection.objects:
                    if o not in n and o.type in('MESH','CURVE'):s.rc.objects.link(o)
                s.out(f'head{i:02d}',raw=True);clean(n)
        if what=='beam':          # только прибавка света от луча
            for i in frames:
                n=set(bpy.context.scene.collection.objects);u=i/15;to=aim(u);d=(to-HEAD).normalized();p=HEAD+d*.75;ln=(to-HEAD).length;f=1.0 if u<=.34 else 1+.35*cl((u-.34)/.3);s.g['beam'](p,p+(to-p)*f,1.15+.45*cl(u/.6),3200)
                s.out(f'beam{i:02d}',raw=True);clean(n)
def fast():c=bpy.context.scene.cycles;c.denoising_quality=os.environ.get('DQ','BALANCED');c.denoising_prefilter='FAST';c.adaptive_threshold=.03
DX=14.8;GX=11.0;GS=.95
def curve(P_):
    P=[V((*p,0)) for p in P_];P=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]];o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for k in range(40):t=k/40;o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-2]);L=[0]
    for a,b in zip(o,o[1:]):L.append(L[-1]+(b-a).length)
    return o,L
WIN=dict(BASE,yaw=6,hands=((.5,-.62,1.72),(-.5,-.62,1.72)),elbow=((.8,0,-.6),(-.8,0,-.6)),torso=(-6,0,0),head=(-5,0,0))
def finale(frames,res,q):
    s=Stage(res,q,last=True);fast();g=bpy.data.materials['gold'];C=bpy.context.scene.collection;X=DX;WY=s.g['WY'];n=set(C.objects)
    box((X,WY+.9,2.3),(3.4,.1,4.8),mat('door','#ffd48a',.5,emit=1.2),.0);tube([(p[0],WY-.3,p[1]) for p in arch(X-1.35,2.7,4.6,28)[1:]]+[(X-1.35,WY-.3,0)],.15,g,bez=False);box((X,.9,.032),(2.0,4.6,.06),mat('carpet','#8c2a4a',.9),.03);detail('carpet',(40,)*3,.6,.01,.2);area((X,WY+.4,2.6),(X-2,-3,0),420,2,'#ffcf7a')
    ex=mat('exit','#12b76a',.35,emit=.9);box((X,WY-.45,5.25),(1.9,.22,.62),ex,.1);t=bpy.data.curves.new('t','FONT');t.body='EXIT';t.size=.48;t.align_x='CENTER';t.align_y='CENTER';t.extrude=.03;t.offset=.012;o=link(bpy.data.objects.new('t',t),mat('w','#ffffff',.4,emit=2));o.location=(X,WY-.6,5.25);o.rotation_euler=(R(90),0,0)
    a=set(C.objects);s.g['gem'](0,0,0,GS);new=[o for o in C.objects if o not in a];E=bpy.data.objects.new('GEM',None);C.objects.link(E)
    for o in new:o.parent=E
    for o in C.objects:
        if o not in n and o.type in('MESH','CURVE') and o.name not in s.rc.objects:s.rc.objects.link(o)
    A,LA=curve([(HX,Y+1.25),(-.95,Y+1.1),(.35,-1.1),(2.4,-1.75),(5.2,-1.75),(7.9,-1.7),(9.9,-1.25)]);B,LB=curve([(9.9,-1.25),(11.6,-1.75),(13.6,-1.5),(DX,-.35)]);pf=mat('puff','#e9e6ff',.9,emit=.1)
    def at(o,L,d):
        j=min(range(len(L)),key=lambda k:abs(L[k]-d));k0,k1=max(0,j-3),min(len(o)-1,j+3);dr=o[k1]-o[k0];return o[j],min(112,math.degrees(math.atan2(dr.x,-dr.y))*.86)
    REST=V((GX,Y,H+1.05*GS+.02));s.layers(full=True);gn=[o.name for o in new];s.lay.env0=[o for o in s.lay.env0 if o not in gn]
    for i in frames:      # 0-41 бежит к алмазу, 42-55 прыгает и хватает, 56-75 несёт к двери, 76-89 радуется
        hold=0;puff=None
        if i<42:
            t=i/41;u=sm(t)*.5+t*.5;d=u*LA[-1];p_,yaw=at(A,LA,d);ph=d/1.75*math.pi;w=sm(cl(t/.08))*sm(cl((1-t)/.06));p=mix(BASE,run(ph,yaw),w);loc=(p_.x,p_.y,.10*abs(math.sin(ph))*w);face='sly' if t<.7 else 'oh';puff=(A,LA,d)
        elif i<56:
            t=(i-42)/13;up=math.sin(math.pi*t);p=dict(BASE,yaw=70-10*t,hands=((.45,-.8,1.5+.7*up),(-.45,-.8,1.5+.7*up)),elbow=((.8,0,-.6),(-.8,0,-.6)),hip=(0,0,1.18-.16*(max(0,.18-t)/.18+max(0,t-.85)/.15)),torso=(4-8*up,0,0),head=(-8*up,0,-20));loc=(9.9,-1.25,1.0*up);hold=sm(cl((t-.35)/.4));face='happy' if t>.4 else 'oh'
        elif i<76:
            t=(i-56)/19;d=(sm(t)*.5+t*.5)*LB[-1];p_,yaw=at(B,LB,d);ph=d/1.75*math.pi;w=sm(cl(t/.12))*sm(cl((1-t)/.15));y0=60*(1-cl(t/.12))+6*cl((t-.85)/.15);p=mix(dict(WIN,yaw=60 if t<.5 else 6),run(ph,yaw),w);p['hands']=((.5,-.72,1.5),(-.5,-.72,1.5));p['elbow']=WIN['elbow'];loc=(p_.x,p_.y,.10*abs(math.sin(ph))*w);hold=1;face='happy';puff=(B,LB,d)
        else:
            t=(i-76)/14;j=max(0,math.sin(4*math.pi*t));k=max(0,-math.sin(4*math.pi*t));p=dict(WIN,hip=(0,0,1.18-.14*k));loc=(DX,-.35,.42*j);hold=1;face='happy'
            if t<.15:p['hands']=tuple(ler((x,-.72,1.5),(x,-.62,1.72),t/.15) for x in(.5,-.5))
        s.h.pose(loc=loc,face=face,key=(i*24)%360,**p);y_=R(p['yaw']);hz=(p['hands'][0][2]+p['hands'][1][2])/2;car=V((loc[0]+1.42*math.sin(y_),loc[1]-1.42*math.cos(y_),loc[2]+hz+.02));E.location=REST.lerp(car,hold)+V((0,0,.9*math.sin(math.pi*hold)));E.rotation_euler=(0,0,R(20*math.sin(i*.12)))
        s.pan(STEP*sm(cl((i-1)/54)))
        for b in s.puffs:bpy.data.objects.remove(b)
        s.puffs=[]
        if puff:
            o_,L_,d=puff
            for m_ in range(1,20):
                dd=m_*1.0;age=(d-dd)/7
                if 0<age<1 and dd<L_[-1]-.5:
                    q_=o_[min(range(len(L_)),key=lambda k:abs(L_[k]-dd))];z=.26*math.sin(math.pi*min(1,age*1.1+.12))
                    if z>.02:
                        for a_,b_ in((-.16,1),(.14,.75)):s.puffs.append(ball((q_.x+a_,q_.y+a_*.6,.12+age*.35),z*b_,pf,seg=16))
        s.held=new if hold>0 else [];s.lay.env0=[o for o in s.lay.env0 if o not in gn]+([] if hold>0 else gn);s.out(f'final{i:02d}')
if __name__=='__main__':
    a=sys.argv;lo,hi=map(int,a[2].split('-'));st=int(a[5]) if len(a)>5 else 1;main(a[1],range(lo,hi+1,st),tuple(map(int,a[3].split('x'))),int(a[4]))
