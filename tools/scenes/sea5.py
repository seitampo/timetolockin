# «Что клюнуло?», кадры 1920x1080 слоями: неподвижная сцена отдельно, герой, пена, холодильник отдельными кусками.
# python sea2.py что номера(0-11) сэмплы [масштаб%]
import sys;sys.path.insert(0,'.')
import sea
src=open('./sea.py',encoding='utf-8').read()
for a,b in (("[2.3] if pier_to>1","[.45] if pier_to>.5"),(src[src.index("    rk=mat('cl'"):src.index("    n=[i*.13-15")],"    isl()\n")):
    assert a in src;src=src.replace(a,b)
exec(open('./isl.py',encoding='utf-8').read())
exec(compile(src.split("if __name__=='__main__'")[0],'sea','exec'))
from anim import ler,mix,sm,cl
from seaan import P0,P1,P2,P4,PE,R0,R1,R2,R4,RU,three,pose3
from bpy_extras.object_utils import world_to_camera_view as w2c
import json,os
sys.path.insert(0,'.')
from layers3 import Layers
OUT=__import__('os').environ.get('O','./raw/');X,Z=-4.0,.955;CX=-1.95
BOX=dict(hero=(.18,.645,.41,1),joy=(.18,.515,.41,1),foam=(.60,.86,.29,.765),door=(.515,.74,.405,.955))
PJ=dict(PULL,yaw=48,feet=((.4,-.1,.383),(-.4,.1,.383)),hip=(0,0,1.18),torso=(-4,0,0),head=(-6,0,-20),hands=((.12,-.62,2.0),(-.1,-.5,1.8)))
RJ=((-2.75,4.35),(-2.5,4.85),(-2.25,5.35),(-2.05,5.8),(-1.9,6.2))
def crate(x=CX,y=-.35,z=Z):
    m=mat('crate','#3f86ee',.45,coat=.3);d=mat('crated','#2f68c8',.5,coat=.3);w=mat('cratew','#fff6e4',.4,coat=.3)
    for s in(-1,1):
        for i in range(3):box((x,y+s*.52,z+.2+i*.31),(1.62,.1,.27),m,.04)
        for i in range(3):box((x+s*.76,y,z+.2+i*.31),(.1,1.0,.27),d,.04)
        for t in(-1,1):box((x+t*.72,y+s*.58,z+.5),(.16,.08,.98),d,.03)
    box((x,y,z+.06),(1.5,1.0,.08),d,.02)
    e=[(.3*math.cos(a)-.04,.17*math.sin(a)) for a in [i*math.pi/14 for i in range(28)]];plate([e],.03,w,(x,y-.63,z+.5),.01);plate([[(-.26,0),(-.5,.17),(-.44,0),(-.5,-.17)]],.03,w,(x,y-.63,z+.5),.01);ball((x+.13,y-.67,z+.54),.03,mat('ce','#2f68c8',.4),(1,.4,1))
def fridge2(loc,open_=0,wig=0):
    root=group([],loc,(0,0,-6));C=bpy.context.scene.collection
    def f():
        fridge((0,0,0));
        g=[o for o in C.objects if o.name.startswith('g')][-1];ds=[o for o in g.children if o.type=='MESH' and abs(o.location.z-1.12)<.01 and abs(o.location.y+.67)<.01][0]
        hd=[o for o in g.children if o.type=='CURVE' and o.name.startswith('tube')][-1]      # ручка нижней двери
        h=bpy.data.objects.new('hinge',None);C.objects.link(h);h.parent=g;h.location=(.86,-.57,0)
        for o in(ds,hd):o.parent=h;o.location=o.location-V((.86,-.57,0))
        h.rotation_euler=(0,0,R(118)*open_)
        if open_>.12:
            inn=mat('inn','#dff8ff',.4,emit=.75);sh=mat('shelf','#8fd8ea',.2,coat=.6);k=[]
            k.append(box((0,-.672,1.12),(1.5,.03,1.5),inn,.1,seg=5));k.append(box((0,-.76,1.14),(1.46,.2,.06),sh,.02));k.append(box((0,-.76,.44),(1.46,.2,.06),sh,.02))
            for o in k:o.parent=g
            for c,s,cols,fl,ph in(((-.05,-.86,1.5),1.0,('#ffc12e','#ff7a2e'),-1,0),((-.3,-.86,.74),.72,('#ff8fc0','#ff4f8f'),-1,2),((.36,-.9,.76),.72,('#3fa2ff','#1f5fe0'),1,4)):
                n=set(C.objects);fish(c,s,cols,fl,7*math.sin(wig*2*math.pi+ph));e=[o for o in C.objects if o not in n and not o.parent][0];e.parent=g;e.location=V(c)+V((0,0,.04*math.sin(wig*2*math.pi+ph+1)))
        return g
    n=set(C.objects);f();
    for o in list(C.objects):
        if o not in n and not o.parent and o is not root:o.parent=root
def main(what,frames,q,pc):
    setup(1920,1080,samples=q,world='#cfd6ff',strength=.55);sc=bpy.context.scene;C=sc.collection;r=sc.render;r.use_persistent_data=True;r.resolution_percentage=pc;r.image_settings.compression=15;sc.cycles.adaptive_threshold=.015
    def shot(name):r.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True)
    def border(b):r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b
    if what in('item','fr','shade','hook','bub'):
        area((-4,-6,6),(0,0,0),700,2,'#fff6e6');area((5,-5,2),(0,0,0),180,4,'#ffd0dc');r.film_transparent=True;c=camera((0,-10,.6),(0,0,0),50);c.data.type='ORTHO';c.data.ortho_scale=2.6;r.resolution_x=r.resolution_y=480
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
        if what=='item':
            for i in frames:
                n=set(C.objects);fs[i]();shot(f'item{i:02d}')
                for o in list(C.objects):
                    if o not in n:bpy.data.objects.remove(o)
        if what=='fr':c.data.ortho_scale=4.2;r.resolution_x=r.resolution_y=760;fridge((0,0,-1.7),(0,0,-6));shot('fr00')
        if what=='shade':c.location=(0,-10,0);c.rotation_euler=(R(90),0,0);c.data.ortho_scale=4.4;r.resolution_x=r.resolution_y=640;shadow((0,0,0),1);shot('shade00')
        if what=='hook':c.data.ortho_scale=1;r.resolution_x=r.resolution_y=160;hook((-.12,0,.3));shot('hook00')
        if what=='bub':
            c.data.ortho_scale=2.2;r.resolution_x=r.resolution_y=128;bubbles(0,0,0,0,1);w=mat('bw','#ffffff',.3,emit=1.6);ball((0,0,0),1,bpy.data.materials['bub'],seg=48);ball((-.35,-.8,.38),.2,w);shot('bub00')
        return
    world(1.15);crate();c=camera((-1.4,-20,2.3),(-1.4,0,2.3),46);c.data.shift_y=-.055;bpy.context.view_layer.update();tips={}
    if what=='bg':r.resolution_x=2400;c.data.sensor_width=45;c.data.shift_y=-.044;shot('bg00');return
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
    border(BOX['joy' if what=='joy' else 'hero']);h=Hero();L=Layers(h,BOX['joy' if what=='joy' else 'hero']);n0=set(C.objects)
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
        L.go(f'{what}{i:02d}',held=[o for o in C.objects if o not in n0 and o not in h.extra])
        for o in list(C.objects):
            if o not in n0 or o in h.extra:bpy.data.objects.remove(o)
        h.extra=[]
    json.dump(tips,open(f'{OUT}tips-{what}-{frames[0]:02d}.json','w'))
a=sys.argv;fr=[]
for p_ in a[2].split(','):
    lo,hi=(p_.split('-')+[p_])[:2] if '-' in p_ else (p_,p_);fr+=list(range(int(lo),int(hi)+1))
main(a[1],fr,int(a[3]),int(a[4]) if len(a)>4 else 100)
