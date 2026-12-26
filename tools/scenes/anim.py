# Кадры игры «Ночь в музее». Мир повторяется каждые 10,4 единицы, поэтому конец перебежки совпадает с началом.
import sys;sys.path.insert(0,'.')
import museum3 as mu
from museum3 import *
STEP=10.4;H=2.25;Y=.5;HX=-2.9;CAM=(2.6,-17.2,5.2);TO=(.35,0,2.62);HEAD=V((4.9,.6,5.0))
def tile_hall():
    src=open('./museum3.py',encoding='utf-8').read()
    for a,b in (("range(-9,11)","range(-12,24)"),("range(-7,3)","range(-9,4)"),("i*1.7-(cam%3.4)+.85,j*1.7+.2","i*1.3,j*1.3+.2"),("(1.69,1.69,.1)","(1.29,1.29,.1)"),("range(-2,4)","range(-3,6)"),("[[(-16,0),(26,0),(26,9),(-16,9)]]","[[(-19,0),(32,0),(32,9),(-19,9)]]"),("i==(1 if cam>5 else 0) or i==3 and cam<5","i%2==0"),("box((4,WY-.3,.2),(46,","box((6,WY-.3,.2),(60,")):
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
class Stage:
    def __init__(s,res,q,hero=True):
        setup(*res,samples=q,world='#8f8cf0',strength=.27);bpy.context.scene.render.use_persistent_data=True;s.g=tile_hall();s.g['hall'](.8);s.L=[];n=set(bpy.context.scene.collection.objects);s.g['lights']();s.L=[(o,o.location.copy()) for o in bpy.context.scene.collection.objects if o not in n];s.h=Hero()
        for k in(-1,0,1):
            s.g['statue'](s.h,2.0+STEP*k,Y,H);s.g['plinth'](2.0+STEP*k,h=H);s.g['plinth'](HX+STEP*k,h=H)
        r=mat('rail','#3a3670',.4,.4);box((6,HEAD.y,6.35),(60,.16,.16),r,.04);s.rim();s.c=camera(CAM,TO,51);s.puffs=[]
        if not hero:
            for o in s.h.parts+s.h.extra:o.hide_render=True
    def rim(s):
        c=bpy.data.collections.new('rim')
        for o in bpy.context.scene.collection.objects:
            if o.type in('MESH','CURVE') and not any(m and m.name.split('.')[0] in('wall','trim','t1','t2','ns','moon','rail') for m in o.data.materials):c.objects.link(o)
        for a in s.g['RIM']:a.light_linking.receiver_collection=c
        s.rc=c
    def pan(s,x):
        for o,l in s.L:o.location=l+V((x,0,0))
        s.c.location=V(CAM)+V((x,0,0))
    def border(s,b):
        r=bpy.context.scene.render;r.use_border=bool(b);r.use_crop_to_border=bool(b)
        if b:r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b
    def out(s,name,png=False,**k):
        for o in s.h.extra:
            if o.name not in s.rc.objects:s.rc.objects.link(o)
        p=f'./an/{name}.png';bpy.context.scene.render.filepath=p;bpy.ops.render.render(write_still=True)
        if not k.get('raw'):bloom(p,k=.3,sat=1.0)
BOX=(.12,.46,.10,.74)      # часть кадра с тумбой героя: слева, справа, снизу, сверху
def main(what,frames,res,q):
    if what=='low':      # приседание: 0 стоит, 1 спрятался
        s=Stage(res,q);s.border(BOX)
        for i in frames:
            w=i/13;s.h.pose(loc=(HX,Y+1.25,0),face='sly' if w<.25 else 'oh' if w<.75 else 'strain',key=0,**mix(BASE,LOW,w));s.out(f'low{i:02d}')
    if what=='idle':     # ждёт: крутится ключ, качается голова, моргает
        s=Stage(res,q);s.border(BOX)
        for i in frames:
            t=i/8;p=dict(BASE);b=math.sin(2*math.pi*t);p['hip']=(0,0,1.18+.018*b);p['head']=(3+2*b,3+2.5*math.sin(2*math.pi*t+1),0);s.h.pose(loc=(HX,Y+1.25,0),face='calm' if i==5 else 'sly',key=0,**p);s.out(f'idle{i:02d}')
    if what=='err':
        s=Stage(res,q);s.border(BOX);s.h.pose(loc=(HX,Y+1.25,0),face='strain',key=20,**{**mix(BASE,LOW,.12),'torso':(6,14,0),'head':(4,12,0)});s.out('err00')
    if what=='run':
        s=Stage(res,q);o,L=path();pf=mat('puff','#e9e6ff',.9,emit=.1);T=32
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
    if what in('home','beam','head'):
        s=Stage(res,q,hero=False)
        if what=='home':s.out('home')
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
                on=i<24;n,_=head((i if on else 4)/23,on);
                for o in bpy.context.scene.collection.objects:
                    if o not in n and o.type in('MESH','CURVE'):s.rc.objects.link(o)
                s.out(f'head{i:02d}',raw=True);clean(n)
        if what=='beam':          # только прибавка света от луча
            for i in frames:
                n=set(bpy.context.scene.collection.objects);u=i/11;to=aim(u);d=(to-HEAD).normalized();p=HEAD+d*.75;ln=(to-HEAD).length;f=1.0 if u<=.34 else 1+.35*cl((u-.34)/.3);s.g['beam'](p,p+(to-p)*f,1.15+.45*cl(u/.6),3200)
                s.out(f'beam{i:02d}',raw=True);clean(n)
if __name__=='__main__':
    a=sys.argv;lo,hi=map(int,a[2].split('-'));st=int(a[5]) if len(a)>5 else 1;main(a[1],range(lo,hi+1,st),tuple(map(int,a[3].split('x'))),int(a[4]))
