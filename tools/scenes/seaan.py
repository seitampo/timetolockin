# Кадры игры «Что клюнуло?»
import sys,json;sys.path.insert(0,'.')
import sea
from sea import *
from anim import ler,mix,sm,cl
from bpy_extras.object_utils import world_to_camera_view as w2c

P0=dict(PULL,feet=((.36,-.1,.383),(-.36,.12,.383)),hip=(0,0,1.16),torso=(0,0,0),head=(0,0,-14))
P1=dict(PULL,hip=(0,.28,1.0),torso=(-12,0,0),head=(8,0,-16))
P2=dict(PULL,hip=(0,.5,.86),torso=(-26,0,0),head=(16,0,-16))
P4=dict(PULL,feet=((.36,-.2,.383),(-.36,.2,.383)),hip=(0,.05,1.14),torso=(-6,0,0),head=(-6,0,-22))
PE=dict(P0,hands=((.12,-.7,1.35),(-.1,-.55,1.2)),hip=(0,.1,1.1),torso=(-28,0,0),head=(20,0,-14))
R0=((-2.2,4.05),(-1.65,4.42),(-1.1,4.7),(-.6,4.88),(-.1,5.0));R1=((-2.5,4.35),(-1.9,4.75),(-1.2,4.9),(-.2,4.7),(.45,4.15));R2=((-2.6,4.45),(-1.5,5.0),(-.4,4.7),(.25,3.85),(.45,3.05));R4=((-2.35,4.2),(-1.9,4.55),(-1.4,4.85),(-.95,5.0),(-.5,5.1));RU=((-2.7,4.3),(-2.5,4.8),(-2.15,5.2),(-1.75,5.5),(-1.3,5.7))
K0=(2.4,-2.08,1.0,1.9,-.95);K1=(2.45,-1.6,1.08,2.0,-.3);K2=(2.25,-1.35,1.14,1.9,.12)
def three(a,b,c,w):return ler(a,b,w/.55) if w<.55 else ler(b,c,(w-.55)/.45)
def pose3(w):return mix(P0,P1,w/.55) if w<.55 else mix(P1,P2,(w-.55)/.45)
def main(what,frames,res,q):
    global C0
    setup(*res,samples=q,world='#cfd6ff',strength=.55);C0=bpy.context.scene.collection;sc=bpy.context.scene;sc.render.use_persistent_data=True;X,Z=-4.0,.955
    if what=='item':
        area((-4,-6,6),(0,0,0),700,2,'#fff6e6');area((5,-5,2),(0,0,0),180,4,'#ffd0dc');sc.render.film_transparent=True;c=camera((0,-10,.6),(0,0,0),50);c.data.type='ORTHO';c.data.ortho_scale=2.6
        def can():
            m=mat('tin','#e9eef2',.2,.7);lathe([(.45,-.6),(.5,-.57),(.5,.57),(.45,.6)],m,(0,0,0),40);lathe([(.51,-.38),(.51,.38)],mat('lab','#ff4f5e',.35,coat=.5),(0,0,0),40);ball((0,-.5,0),.2,mat('dot','#ffe14a',.4),(1,.12,1));o=lathe([(.46,-.02),(.46,.02)],m,(-.3,0,.86),32);o.rotation_euler=(0,R(-55),0)
        def tyre():
            k=mat('ty','#3a3f58',.55);g=mat('hub','#c9d2e6',.3,.5);o=lathe([(.38,-.2),(.72,-.24),(.82,-.12),(.82,.12),(.72,.24),(.38,.2),(.38,-.2)],k,(0,0,0),48,(R(90),0,0),1)
            for i in range(14):a=2*math.pi*i/14;box((.82*math.cos(a),0,.82*math.sin(a)),(.12,.4,.16),k,.03,(0,-a,0))
        def pot():
            m=mat('pt','#4f8dff',.2,coat=.8);w=mat('pw','#ffd23d',.3,coat=.4);ball((0,0,-.1),.6,m,(1.1,1,.9));lathe([(.36,0),(.3,.1),(.06,.16)],m,(0,0,.4));ball((0,0,.64),.1,w);tube([(-.55,0,-.1),(-.85,0,.1),(-.95,0,.42)],.11,m,radii=[1.3,1,.8]);tube([(.55,0,.25),(.95,0,.25),(.92,0,-.25),(.55,0,-.35)],.075,w);lathe([(.35,-.06),(.4,0),(.35,.06)],w,(0,0,-.62))
        fs={0:lambda:boot((-.12,0,-.72),(0,0,-15),1.15),1:lambda:fish((.1,0,0),1.45,('#ffc12e','#ff7a2e')),2:can,3:lambda:fish((.1,0,0),1.45,('#ff8fc0','#ff4f8f')),4:tyre,5:lambda:fish((.1,0,0),1.45,('#3fa2ff','#1f5fe0')),6:pot}
        for i in frames:
            n=set(C0.objects);fs[i]();sc.render.filepath=f'./an/item{i}.png';bpy.ops.render.render(write_still=True)
            for o in list(C0.objects):
                if o not in n:bpy.data.objects.remove(o)
        return
    world(-1.4);h=Hero();c=camera((-1.4,-20,2.3),(-1.4,0,2.3),46);c.data.shift_y=-.075;bpy.context.view_layer.update();tips={};fO=('#ffc12e','#ff7a2e');fB=('#3fa2ff','#1f5fe0')
    for i in frames:
        n=set(C0.objects)
        def rig(p,r,k=None,face='smile',hk=True,key=0,line=True):
            h.pose(loc=(X,0,Z),face=face,key=key,**p);n.update(h.extra)
            if k:shadow((k[0],-1.0,k[1]),k[2]);(hook((k[3],-1.5,k[4])) if hk else None)
            rod(h,list(r),[(k[3],-1.5,k[4])] if k else [(r[-1][0],-1.5,r[-1][1]-.02)]);t=w2c(sc,c,V((r[-1][0],h.rig.matrix_world.translation.y-.3,r[-1][1])));tips[f'{what}{i:02d}']=(round(t.x,4),round(1-t.y,4))
        def jig(a,t):    # пена и пузыри шевелятся
            q_=random.Random(1)
            for o in C0.objects:
                if o not in a and o.name.startswith('ball'):f=q_.uniform(0,6.28);o.location.z+=.11*math.sin(2*math.pi*t+f);o.location.x+=.05*math.cos(2*math.pi*t+f)
        fish((-.6+(.25*math.sin(2*math.pi*i/8) if what=='idle' else 0),-1.5,-1.5),.85,fO);fish((5.0,-1,-1.3),.6,fB,-1)
        if what=='pull':
            w=i/13;rig(pose3(w),three(R0,R1,R2,w),three(K0,K1,K2,w),'smile' if w<.2 else 'strain',w<.9,30*w)
            a=set(C0.objects)
            if w>.3:bubbles(2.4,ler(-1.0,-1.8,w),-.22,int(18*w),5,.6+.7*w)
            if w>.8:foam(2.0,1.15*(w-.8)/.2+.05,int(40*(w-.8)/.2)+2,2,.9*(w-.8)/.2)
        if what=='idle':
            t=i/8;b=math.sin(2*math.pi*t);p=dict(P0,hip=(0,0,1.16+.016*b),head=(1.5*b,2*math.sin(2*math.pi*t+1),-14));rig(p,ler(R0,tuple((x,z+.06*j) for j,(x,z) in enumerate(R0)),.5*b),(K0[0]+.06*math.cos(2*math.pi*t),K0[1]+.08*b,1.0,K0[3],K0[4]+.05*b))
        if what=='hold':
            t=i/6;b=math.sin(2*math.pi*t);p=dict(P2,torso=(-26+1.5*b,2*math.cos(2*math.pi*t),0));rig(p,ler(R2,tuple((x+.05*j,z-.06*j) for j,(x,z) in enumerate(R2)),.5*b),(K2[0]+.1*b,K2[1]+.06*math.cos(2*math.pi*t),1.14,K2[3]+.08*b,K2[4]),'strain',False,30+60*t*3)
            a=set(C0.objects);bubbles(2.2,-2.0,-.25,18,7,1.5);foam(2.0,1.15,40,2,.9);jig(a,t);drops(((-5.35,4.0+.12*b),(-5.65,3.55-.1*b),(-5.8,4.05+.1*b)))
        if what=='catch':
            t=i/9;w=sm(cl(t/.35));v=sm(cl((t-.35)/.65));p=mix(mix(P2,dict(P4,torso=(-20,0,0)),w),P4 if t<.75 else P0,v);r=ler(ler(R2,RU,w),R4 if t<.8 else R0,v);rig(p,r,None,'oh' if t<.6 else 'happy');k=(1-t)
            if k>.15:foam(1.95,.6+.6*t,int(36*k),4,1.5*math.sin(math.pi*min(1,t*1.3+.15)))
        if what=='err':
            rig(PE,((-2.1,3.3),(-1.55,3.55),(-1.0,3.75),(-.5,3.9),(0,4.0)),(2.4,-2.08,1,1.8,-.9),'oh')
        p_=f'./an/{what}{i:02d}.png' if what not in('idle','err') else f'./an/s{what}{i:02d}.png';sc.render.filepath=p_;bpy.ops.render.render(write_still=True);bloom(p_,k=.3,thr=215)
        for o in list(C0.objects):
            if o not in n or o.name.startswith(('fish',)) :bpy.data.objects.remove(o)
    json.dump(tips,open(f'./an/tips-{what}.json','w'))
if __name__=='__main__':
    a=sys.argv;lo,hi=map(int,a[2].split('-'));main(a[1],range(lo,hi+1,int(a[5]) if len(a)>5 else 1),tuple(map(int,a[3].split('x'))),int(a[4]))
