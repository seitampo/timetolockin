# «Переезд на кране», подъём прямой ноги: сцена, свет, движения. Запуск через run_all.py по списку jobs-crane.txt, один кусок: gpu.py -- crane.py tug 0-9 40
# bg фон без крана и машины; crane, truck, hook они отдельно; hang вещи на стропах; load они же в кузове; put те же вещи на местах в комнате; герой слоями: idle ready tug yank err cheer snag fly sit; shade его тень
import sys,os;sys.path.insert(0,'.');A=sys.argv[:]
import json
from lib import *
import hd,wear2
D={'__name__':'x'};exec(compile(open('./sea8.py',encoding='utf-8').read().split('\ndef main(')[0],'d','exec'),D);detail=D['detail'];sys.argv=A
S={'__name__':'x'};exec(compile(open('./sea.py',encoding='utf-8').read(),'s','exec'),S);group,newobjs=S['group'],S['newobjs']
H0={'__name__':'x'};exec(compile(open('./home.py',encoding='utf-8').read().split('\ndef room(')[0],'h','exec'),H0);grad=H0['grad'];sys.argv=A
FL=3.8;TIP=(-.85,0,8.55)         # пол комнаты и конец стрелы
def mt(n,*a,**k):return bpy.data.materials.get(n) or mat(n,*a,**k)
def far(o):o.visible_shadow=False;return o
# ---------- улица
def street():
    far(mesh('sky',[(-90,90,-10),(90,90,-10),(90,90,60),(-90,90,60)],[(0,1,2,3)],grad('sky',[(0,'#fff0cf'),(.22,'#c9f0f2'),(.55,'#7fd0f7'),(1,'#3f9df0')],2,36,1.0))).visible_diffuse=False
    for c,s,k in(((-26,80,21),1.25,1),((8,84,30),1.0,2),((-52,82,29),1.2,5),((44,80,20),1.4,8)):S['cloud'](c,s,k)
    g1,g2=mt('hill1','#8fd9a0',.9),mt('hill2','#5cc27a',.9)
    for x,y,sx,sz,m in((-34,62,20,9,g1),(-8,66,22,7,g1),(26,62,24,10,g1),(-20,46,16,4.6,g2),(8,48,18,3.8,g2),(-46,46,14,6,g2)):far(ball((x,y,-1),1,m,(sx,6,sz),seg=48))
    # игрушечный городок вдали
    q=random.Random(3);cs=['#ffd8a8','#ffc2b0','#fff0d6','#cfe0ff'];rs=['#ef7d62','#6b7fd6','#e8a13d']
    for i,x in enumerate((-22,-18.6,-15.4,-11.6,-8.6,-5.4,-2.6)):
        w,h=q.uniform(2.0,2.8),q.uniform(2.4,4.6);c=mt(f'tw{i%4}',cs[i%4],.8);r=mt(f'tr{i%3}',rs[i%3],.7);box((x,34,h/2+1.0),(w,2,h),c,.08);o=lathe([(w*.80,0),(.02,1.5)],r,(x,34,h+1.0),4,(0,0,R(45)));o.scale=(1,.8,1)
        for a in(-1,1):
            for z in range(int(h//1.5)):box((x+a*w*.23,32.96,1.9+z*1.35),(w*.2,.08,.62),mt('twin','#5f86c9',.3,coat=.5),.03)
    tr=mt('trunk','#a86a3e',.8);lf=[mt('leafA','#4dbb5a',.8),mt('leafB','#76d05c',.8)]
    for x,y,s in((-10.6,13,1.5),(-7.4,16,1.8),(-3.2,15,1.4),(.4,17,1.7)):
        tube([(x,y,0),(x+.1,y,s*1.4)],.17*s,tr,radii=[1.2,.8]);k=random.Random(int(x*10))
        for i in range(9):a=i*2.4;ball((x+.62*s*math.cos(a)*(i>0),y+.45*s*math.sin(a),s*(1.75+.55*k.random())+(.5*s if i==0 else 0)),s*k.uniform(.55,.75),lf[i%2],seg=24)
    box((0,24,-.3),(120,34,.6),mt('lawn','#7bd05f',.9),.0)
    box((0,3.0,-.12),(60,5.2,.3),mt('pave','#e9d8c4',.85),.05);box((0,-3.4,-.24),(60,7.4,.3),mt('road','#6f7396',.85),.02);box((0,.36,-.05),(60,.22,.26),mt('curb','#fff3e2',.7),.05)
    for i in range(-9,10):box((i*3.4,-3.1,-.085),(1.7,.2,.012),mt('mark','#fff1cf',.8),.0)
# ---------- дом в разрезе
def house():
    st=mt('stucco','#fff0dc',.85);co=mt('coral','#ff8a6b',.6);ed=mt('edge','#fffaf0',.6);wp=mt('paper','#7f93e0',.85);wp2=mt('paper2','#93a6ec',.85);wd=[mt(f'fl{i}',c,.5,coat=.15) for i,c in enumerate(('#d9965a','#cc8850','#e2a468'))]
    x0,x1=2.05,13.5
    box(((x0+x1)/2,1.4,FL-.2),(x1-x0,4.6,.34),ed,.05);box(((x0+x1)/2,-.93,FL-.2),(x1-x0+.1,.12,.2),co,.04)
    for i in range(24):box((x0+.25+i*.48,1.35,FL-.02),(.465,4.4,.08),wd[(i*7)%3],.012,seg=1)
    box(((x0+x1)/2,3.55,6.2),(x1-x0,.2,5.2),wp,.0)
    for i in range(12):box((x0+.55+i*.95,3.44,6.2),(.42,.03,5.2),wp2,.0)
    box(((x0+x1)/2,3.4,FL+.2),(x1-x0,.1,.36),ed,.04);box(((x0+x1)/2,3.36,FL+4.35),(x1-x0,.16,.2),ed,.05)
    box(((x0+x1)/2,1.4,FL+4.72),(x1-x0+.1,4.7,.36),ed,.05)
    box((x0,3.6,FL+2.4),(.24,.5,5.2),st,.03)
    # крыша уходит за верх кадра
    for i in range(14):lathe([(.42,0),(.42,1.1)],co,(x0+.1+i*.84,-1.0,FL+5.0),24,(R(-62),0,0))
    # левый край: проём, косяк сзади, открытая створка, балкончик
    box((x0,3.0,FL+2.2),(.3,1.0,4.5),st,.04);box((x0,1.3,FL+4.35),(.3,4.6,.6),st,.04);box((x0-.03,2.40,FL+2.35),(.44,.2,4.7),ed,.05)
    box((x0-.62,1.0,FL-.16),(1.5,3.4,.26),ed,.06);box((x0-1.35,1.0,FL-.16),(.08,3.44,.30),co,.03)
    for y in(-.4,2.3):tube([(x0-1.15,y,FL-.3),(x0-.5,y,FL-.45),(x0-.05,y,FL-1.15)],.075,co)
    for i in range(6):tube([(x0-1.2+i*.21,2.62,FL),(x0-1.2+i*.21,2.62,FL+1.05)],.035,co,bez=False)
    tube([(x0-1.28,2.62,FL+1.08),(x0-.05,2.62,FL+1.08)],.06,co,bez=False)
    # первый этаж: дверь, окно, навес, клумба
    box(((x0+x1)/2,1.3,1.75),(x1-x0,4.2,3.5),st,.05);box(((x0+x1)/2,-.83,.24),(x1-x0+.06,.12,.5),co,.05)
    dr=mt('doorc','#3a7fd9',.4,coat=.5);gl=mt('glass','#a8e2f5',.08,coat=1);bx,bz=7.15,1.62
    plate([arch(0,1.55,2.65)],.12,ed,(3.05,-.84,0),.03);plate([arch(.13,1.29,2.5)],.12,dr,(3.05,-.92,0),.03);plate([arch(.38,.79,.95)],.05,gl,(3.05,-1.0,1.3),.02);ball((4.15,-1.05,1.15),.075,mt('knob','#ffc94a',.25,.8));box((3.83,-1.2,.06),(1.9,.75,.14),ed,.05)
    box((bx,-.86,bz+.02),(2.5,.14,1.5),ed,.06);box((bx,-.92,bz+.02),(2.24,.08,1.24),gl,.02)
    for x in(bx,):box((x,-.98,bz),(.09,.06,1.3),ed,.02)
    box((bx,-.99,bz),(2.3,.06,.09),ed,.02)
    aw=[mt('aw0','#ff6f61',.8),mt('aw1','#fff6e8',.8)]
    for i in range(9):box((bx-1.4+i*.35,-1.28,bz+1.15),(.345,1.0,.05),aw[i%2],.012,(R(28),0,0));lathe([(.17,-.03),(.17,.03)],aw[i%2],(bx-1.4+i*.35,-1.735,bz+.915),24,(R(90),0,0))
    box((bx,-1.12,bz-.86),(2.5,.44,.34),mt('pot','#d9774a',.8),.06);q=random.Random(6);lf=mt('leafA','#4dbb5a',.8)
    for i in range(16):x=bx-1.12+i*.15;ball((x,-1.15+q.uniform(-.1,.1),bz-.62+q.uniform(0,.1)),.15,lf,seg=16)
    for i in range(9):ball((bx-1.08+i*.27,-1.28,bz-.5+q.uniform(-.04,.1)),.105,mt(f'fl_{i%3}',('#ff5f8f','#ffd23d','#ffffff')[i%3],.6),(1,.8,1),seg=16)
def room():
    x=6.0;lx=7.4;lm=mt('lamp','#ffb52e',.35,coat=.5);tube([(lx,1.0,FL+4.6),(lx,1.0,FL+3.75)],.03,mt('cord','#39406e',.6),bez=False);lathe([(.1,.62),(.18,.5),(.62,.12),(.72,0),(.68,0),(.55,.12),(.1,.45)],lm,(lx,1.0,FL+3.2),48);ball((lx,1.0,FL+3.25),.18,mt('bulb','#ffe2a0',.3,emit=6));point((lx,.6,FL+3.0),150,'#ffd09a',.3)
    box((x-.8,3.42,FL+2.5),(2.3,.12,2.1),mt('edge','#fffaf0',.6),.06);box((x-.8,3.36,FL+2.5),(2.05,.05,1.85),grad('wsky',[(0,'#d8f4f2'),(1,'#6cc4f6')],FL+1.6,FL+3.4,.9),.0);box((x-.8,3.31,FL+2.5),(.08,.08,1.9),mt('edge','#fffaf0',.6),.02);box((x-.8,3.30,FL+2.5),(2.1,.08,.09),mt('edge','#fffaf0',.6),.02)
    lathe([(.01,0),(1.7,0),(1.75,.03),(1.7,.06),(.01,.06)],mt('rug','#ffcf6a',.95),(x,.6,FL+.02),64);lathe([(.01,0),(1.3,0),(1.3,.075),(.01,.075)],mt('rug2','#fff3dc',.95),(x,.6,FL+.02),64)
def carton(p,s,yaw):
    c=mt('carton','#d9a066',.9);t=mt('tape','#f6e0b4',.6);group(newobjs(lambda:(box((0,0,.46),(1.15,.9,.92),c,.03),box((0,0,.925),(.2,.92,.02),t,.0),box((0,-.455,.74),(.2,.02,.4),t,.0),plate([[(-.13,0),(.13,0),(.0,.2)]],.01,mt('mark2','#8a5a30',.9),(.32,-.46,.2),.002),box((.32,-.46,.14),(.07,.012,.14),mt('mark2','#8a5a30',.9),.0))),p,(0,0,yaw),s)
# ---------- вещи
def sofa(p,rot=(0,0,0),s=1):
    def f():
        a=mt('sofa','#ff5f86',.85);b=mt('sofa2','#ff86a4',.85);w=mt('leg','#c98545',.5,coat=.3)
        box((0,.0,.48),(2.7,1.15,.42),a,.13,seg=6);box((0,.42,.98),(2.55,.42,1.05),a,.19,seg=8)
        for x in(-.56,.56):box((x,-.1,.78),(1.08,.92,.30),b,.13,seg=8);box((x,.16,1.18),(1.05,.30,.72),b,.14,(R(-10),0,0),seg=8)
        for x in(-1.36,1.36):box((x,-.05,.72),(.42,1.18,.86),a,.20,seg=8)
        for x in(-1.2,1.2):
            for y in(-.4,.4):lathe([(.05,0),(.09,.28)],w,(x,y,0),20)
        c=mt('pill','#ffd23d',.85);o=ball((.95,-.32,1.12),.36,c,(1,.42,1),(R(-12),R(18),0));
    return group(newobjs(f),p,rot,s)
def tub(p,rot=(0,0,0),s=1):
    def f():
        w=mt('enam','#fdfdff',.16,coat=.9);g=mt('gold','#ffbf3f',.22,.9);o=lathe([(.02,.28),(.62,.30),(.86,.48),(.98,.8),(1.02,1.12),(1.12,1.17),(1.12,1.24),(1.02,1.27),(.93,1.2),(.9,.9),(.75,.55),(.02,.45)],w,(0,0,0),64);o.scale=(1.38,.72,1)
        for x in(-.85,.85):
            for y in(-.36,.36):tube([(x*.92,y*.9,.42),(x*1.14,y*1.12,.26),(x*1.06,y*1.02,.04)],.085,g);ball((x*1.07,y*1.03,.07),.11,g,(1.1,1.1,.7))
        tube([(1.28,0,1.2),(1.32,0,1.72),(1.05,0,1.78),(.98,0,1.6)],.055,g)
        q=random.Random(1);b=mt('suds','#eaf8ff',.25,coat=.8)
        for i in range(34):a=q.uniform(0,6.28);d=q.random()**.5;ball((1.12*d*math.cos(a),.55*d*math.sin(a),1.2+q.uniform(0,.22)*(1.2-d)),q.uniform(.13,.27),b,seg=20)
        y=mt('duck','#ffd42e',.25,coat=.8);k=mt('duckk','#141428',.1);ball((-.35,-.3,1.52),.2,y,(1.15,.9,.8));ball((-.47,-.32,1.76),.145,y);ball((-.61,-.35,1.74),.06,mt('beak','#ff7a2e',.3),(1.3,1,.6));ball((-.52,-.45,1.79),.026,k,seg=10)
    return group(newobjs(f),p,rot,s)
def fridge0():
    S['fridge']((0,0,.12));m=mt('sling','#ffd84a',.8)
def clock():
    w=mt('clockw','#c9773f',.5,coat=.3);d=mt('clockd','#7a4fd0',.5,coat=.4);g=mt('gold','#ffbf3f',.22,.9);c=mt('face','#fffaf0',.5);k=mt('ink','#23264a',.5)
    box((0,0,.16),(1.12,.72,.32),w,.07);box((0,0,1.15),(.86,.56,1.75),w,.08);box((0,-.27,1.15),(.58,.05,1.35),d,.04);box((0,0,2.42),(1.16,.74,1.0),w,.18,seg=8);lathe([(.62,0),(.30,.34),(.02,.42)],w,(0,0,2.86),4,(0,0,R(45)))
    lathe([(.43,-.03),(.47,0),(.43,.05),(.40,.03)],g,(0,-.38,2.42),48,(R(90),0,0));lathe([(.01,-.03),(.39,-.03),(.40,0),(.39,.05),(.01,.05)],c,(0,-.40,2.42),48,(R(90),0,0));tube([(0,-.47,2.42),(0,-.47,2.70)],.028,k,bez=False);tube([(0,-.47,2.42),(.17,-.47,2.36)],.034,k,bez=False);ball((0,-.47,2.42),.05,g)
    tube([(0,-.31,1.7),(.10,-.32,.95)],.022,g,bez=False);lathe([(.01,-.03),(.15,-.03),(.17,0),(.15,.03),(.01,.03)],g,(.11,-.33,.85),32,(R(90),0,0))
def cactus():
    g=mt('cact','#43b862',.6);p=mt('cpot','#ff8f5a',.6);w=mt('spine','#fff6d8',.5);f=mt('flow','#ff5fa8',.5);y=mt('cpot2','#ffe08a',.6)
    lathe([(.42,0),(.60,.66),(.68,.68),(.68,.88),(.56,.88),(.54,.74),(.01,.72)],p,(0,0,0),48);lathe([(.545,.30),(.60,.32),(.622,.46),(.575,.48)],y,(0,0,0),48);capsule((0,0,.7),(0,0,2.35),.38,.36,g);tube([(.30,0,1.35),(.72,0,1.36),(.78,0,1.95)],.17,g);ball((.78,0,1.95),.17,g);tube([(-.30,0,1.05),(-.70,0,1.06),(-.74,0,1.5)],.15,g);ball((-.74,0,1.5),.15,g)
    for i in range(6):a=i*math.pi/3;ball((.17*math.cos(a),.17*math.sin(a),2.72),.13,f,(1,1,.6))
    ball((0,0,2.78),.09,mt('flowc','#ffd23d',.5));q=random.Random(5)
    for i in range(34):a=q.uniform(-1.3,1.3);z=q.uniform(.98,2.45);ball((.375*math.sin(a),-.375*math.cos(a),z),.026,w,seg=8)
def aquarium():
    t=mt('tabl','#e0a05c',.5,coat=.2);c=mt('truc','#fff4e0',.45,coat=.3);lathe([(.01,.78),(.70,.78),(.74,.83),(.74,.88),(.70,.92),(.01,.92)],t,(0,0,0),56);lathe([(.40,0),(.38,.06),(.13,.14),(.10,.5),(.16,.78)],c,(0,0,0),40)
    z=1.40;s_=mt('sand','#ffe2a0',.9);ball((0,0,z-.31),.34,s_,(1.1,1.1,.45));W2=wear2.glass('aqua','#7fdcff',.20);lathe([(.02,-.47),(.30,-.44),(.50,-.24),(.56,.0),(.50,.24),(.40,.36),(.02,.34)],W2,(0,0,z),56);lathe([(.40,.36),(.43,.41),(.47,.40),(.44,.35)],mt('rim','#e9fbff',.1,coat=1),(0,0,z),56)
    o=mt('fishy','#ff7a1e',.35,coat=.6);w=mt('fishw','#fff6e8',.4);k=mt('ink','#23264a',.4);n=[ball((-.02,-.30,z+.02),.20,o,(1.25,.6,.9)),ball((.27,-.28,z+.03),.12,o,(.8,.25,1.3),(0,R(20),0)),ball((-.05,-.34,z+.02),.165,w,(.28,.62,1.0)),ball((-.17,-.41,z+.07),.032,k)]
    tube([(.24,-.05,z-.3),(.30,-.08,z-.05),(.22,-.06,z+.15)],.035,mt('weed','#3fbf6a',.7));tube([(-.28,.02,z-.3),(-.34,.0,z-.1),(-.27,.0,z+.08)],.03,mt('weed','#3fbf6a',.7))
def carton0():carton((0,0,0),1,0)
def tub0():tub((0,0,0))
def sofa0():sofa((0,0,0))
# вещь: как лепить, размер, полуширина, где стоит в комнате (x, y, z, поворот), насколько выше пола висит у окна, где держат стропы, высота крюка над низом вещи (в своих единицах)
THINGS=[(sofa0,.95,1.57,(5.0,2.0,0,0),0,[(a*1.28,b,.55 if b<0 else 1.0) for a in(-1,1) for b in(-.55,.55)],2.75),
 (carton0,.80,.57,(4.12,-.15,0,8),.55,[(a*.575,b*.3,.1) for a in(-1,1) for b in(-1,1)],2.0),
 (fridge0,.74,.93,(7.05,2.6,0,-5),0,None,4.10),
 (clock,.80,.58,(3.55,2.9,0,4),0,[(a*.58,b,1.95) for a in(-1,1) for b in(-.36,.3)],4.0),
 (cactus,.86,.95,(8.30,2.5,0,0),0,[(a*.66,b,.70) for a in(-1,1) for b in(-.3,.3)],3.7),
 (tub0,.72,1.5,(7.55,.2,0,0),.5,[(a*1.25,b,1.12) for a in(-1,1) for b in(-.5,.4)],2.9),
 (carton0,.60,.57,(4.16,-.15,.74,-10),.65,[(a*.575,b*.3,.1) for a in(-1,1) for b in(-1,1)],2.0),
 (aquarium,.92,.74,(6.05,-.25,0,0),.25,[(a*.72,b*.2,.85) for a in(-1,1) for b in(-1,1)],2.7)]
def thing(i,at=None,sl=False):
    f,s,hw,slot,up,pts,top=THINGS[i];x,y,z,yaw=slot
    def g():
        f();m=mt('sling','#ffd84a',.8)
        if not sl:return
        if pts is None:
            for x in(-.62,.72):tube([(x,-.90,3.40),(x,-.94,3.0),(x,-.94,.42),(x,-.7,.02),(x,.7,.02),(x,.8,.42),(x,.8,3.2),(x,.5,3.62)],.05,m,bez=False);tube([(x,-.90,3.40),(0,0,top)],.05,m,bez=False);tube([(x,.5,3.62),(0,0,top)],.05,m,bez=False)
        else:
            for p in pts:tube([(0,0,top),p],.045/s,m,bez=False)
            if f is carton0:
                for y_ in(-.3,.3):tube([(-.6,y_,.1),(-.6,y_,-.03),(.6,y_,-.03),(.6,y_,.1)],.045/s,m,bez=False)
    return group(newobjs(g),at or (x,y,FL+.03+z),(0,0,0 if at else yaw),s)
# ---------- кран и грузовик
def hook(p):       # блок с крюком, p: куда цепляются стропы
    y=mt('cr','#ffbe1f',.35,coat=.6);k=mt('crd','#39406e',.45);c=mt('chromeh','#dfe4ee',.2,.9);x,yy,z=p
    box((x,yy,z+.72),(.52,.34,.5),y,.12,seg=6);lathe([(.15,-.19),(.17,-.17),(.17,.17),(.15,.19)],k,(x,yy,z+.74),28,(R(90),0,0));lathe([(.07,0),(.09,.03),(.07,.14)],c,(x,yy,z+.38),20)
    tube([(x,yy,z+.42),(x+.02,yy,z+.27),(x+.16,yy,z+.12),(x+.10,yy,z-.06),(x-.06,yy,z-.09),(x-.17,yy,z+.02),(x-.16,yy,z+.10)],.058,c,radii=[1,1.05,1.15,1.2,1.1,.8,.35])
def crane():
    y=mt('cr','#ffbe1f',.35,coat=.6);k=mt('crd','#39406e',.45);t=mt('track','#474c6e',.7);w=mt('wheelc','#c9cfe4',.35,.6);X=-7.0
    for yy in(-1.05,.95):
        pr=[(1.55+.46*math.cos(a),.5+.46*math.sin(a)) for a in[math.pi/2-math.pi*i/12 for i in range(13)]]+[(-1.55-.46*math.cos(a),.5+.46*math.sin(a)) for a in[-math.pi/2+math.pi*i/12 for i in range(13)]]
        plate([pr],.62,t,(X,yy,0),.04)
        for i in range(5):lathe([(.27,-.04),(.30,0),(.27,.04)],w,(X-1.55+i*.775,yy-.36,.5),28,(R(90),0,0))
        for i in range(11):box((X-1.5+i*.3,yy,.985),(.17,.68,.07),k,.02);box((X-1.5+i*.3,yy,.03),(.17,.68,.07),k,.02)
    lathe([(1.0,0),(1.0,.24)],k,(X,0,.9),40);box((X-.35,0,1.85),(3.2,1.9,1.3),y,.28,seg=8);box((X-1.75,0,1.9),(.75,2.0,1.45),k,.2,seg=6)
    box((X+.85,-.72,2.35),(1.45,1.0,2.2),y,.26,seg=8);box((X+.92,-1.2,2.75),(1.05,.1,1.1),mt('glass','#a8e2f5',.08,coat=1),.12);box((X+1.56,-.72,2.75),(.1,.75,1.1),mt('glass','#a8e2f5',.08,coat=1),.1)
    for i in range(6):box((X-1.62+i*.3,-.955,1.42),(.15,.03,.2),k,.01,(0,0,0))
    a,b=V((X+.55,.55,2.35)),V((TIP[0]+.05,0,TIP[2]+.05));d=(b-a);L=d.length;u=d.normalized();n1=V((0,1,0));n2=u.cross(n1).normalized();W=lambda s:.36*(1-.55*s)
    P=lambda s,i,j:a+u*L*s+n1*W(s)*i+n2*W(s)*j
    for i in(-1,1):
        for j in(-1,1):tube([P(0,i,j),P(1,i,j)],.06,y,bez=False)
    N=13
    for q in range(N):
        s0,s1=q/N,(q+1)/N
        for i in(-1,1):tube([P(s0,i,-1 if q%2 else 1),P(s1,i,1 if q%2 else -1)],.036,y,bez=False)
        for j in(-1,1):tube([P(s0,-1 if q%2 else 1,j),P(s1,1 if q%2 else -1,j)],.036,y,bez=False)
    lathe([(.24,-.14),(.30,-.12),(.26,0),(.30,.12),(.24,.14)],k,(TIP[0],0,TIP[2]+.08),36,(R(90),0,0));lathe([(.09,-.2),(.09,.2)],y,(TIP[0],0,TIP[2]+.08),24,(R(90),0,0))
    tube([(X-1.5,0,2.6),(X-.6,.2,4.4)],.07,k,bez=False);tube([(X-.6,.2,4.4),(X+.4,.2,2.5)],.07,k,bez=False);tube([(X-.6,.2,4.4),P(.62,0,-1)],.03,mt('rope','#3b3f5c',.6),bez=False)
def truck():
    b=mt('tru','#5a62d8',.35,coat=.6);c=mt('truc','#fff4e0',.45,coat=.3);k=mt('crd','#39406e',.45);ty=mt('tyre','#3b3f5c',.75);w=mt('hub','#ffd98f',.4,coat=.4);X,Y=-1.6,1.5
    box((X+.75,Y,.98),(3.9,1.9,.26),k,.06);box((X+.75,Y,1.16),(3.9,1.96,.16),c,.05)
    for yy in(Y-.96,Y+.96):box((X+.75,yy,1.42),(3.9,.09,.4),b,.04)
    box((X+2.68,Y,1.42),(.09,1.9,.4),b,.04)
    box((X-1.95,Y,1.55),(1.55,1.9,1.5),b,.3,seg=8);box((X-1.78,Y,2.42),(1.15,1.75,.95),b,.3,seg=8);box((X-1.78,Y-.86,2.42),(.78,.1,.62),mt('glass','#a8e2f5',.08,coat=1),.1);box((X-2.34,Y,2.42),(.1,1.35,.62),mt('glass','#a8e2f5',.08,coat=1),.1)
    box((X-2.72,Y,.98),(.2,1.95,.3),c,.08);[ball((X-2.72,Y+s*.62,1.42),.17,mt('lampf','#fff0b0',.3,emit=.6),(.6,1,1)) for s in(-1,1)];box((X-1.95,Y-.965,1.5),(1.3,.02,.12),c,.0)
    for x in(X-1.9,X+1.75):
        for yy in(Y-.86,Y+.86):lathe([(.38,-.17),(.52,-.17),(.56,-.1),(.56,.1),(.52,.17),(.38,.17)],ty,(x,yy,.5),40,(R(90),0,0));lathe([(.34,-.12),(.34,.14),(.3,.19),(.12,.19),(.1,.23),(.01,.23)],w,(x,yy,.5),32,(R(90),0,0))
def fabric():
    for n,a in dict(sofa=((9,)*3,.35,.02,.12,.85,0),sofa2=((9,)*3,.35,.02,.12,.85,0),pill=((12,)*3,.4,.02,.1),cr=((5,)*3,.16,.012,.14),tru=((5,)*3,.16,.012,.14),truc=((5,)*3,.2,.012,.12),track=((9,)*3,.4,.02,.2),stucco=((3.2,)*3,.35,.03,.07),edge=((6,)*3,.25,.012,.05),coral=((6,)*3,.3,.02,.16),paper=((4,)*3,.2,.01,.06),paper2=((4,)*3,.2,.01,.06),road=((6,)*3,.4,.02,.16),pave=((4,)*3,.35,.02,.14),curb=((5,)*3,.35,.02,.12),lawn=((1.3,)*3,.7,.12,.20),carton=((7,)*3,.25,.012,.14),leafA=((3,)*3,.9,.2,.28),leafB=((3,)*3,.9,.2,.28),hill1=((.5,)*3,.6,.4,.10),hill2=((.7,)*3,.7,.4,.14),rug=((14,)*3,.6,.03,.15),rug2=((14,)*3,.6,.03,.12),pot=((6,)*3,.4,.02,.2),aw0=((9,)*3,.25,.01,.1),aw1=((9,)*3,.25,.01,.06),enam=((3,)*3,.06,.006,.04),clockw=((3,3,9),.35,.02,.2),cact=((4,4,14),.35,.02,.2),cpot=((6,)*3,.3,.02,.14),tabl=((9,2,9),.3,.02,.2),doorc=((4,4,1),.25,.012,.2),fridge=((3,)*3,.14,.01,.12)).items():
        m=bpy.data.materials.get(n)
        if m and not m.get('ok'):detail(n,*a);m['ok']=1
    for n,a in [(f'fl{i}',((9,1.0,9),.35,.02,.22,.5,.15)) for i in range(3)]+[(f'tw{i}',((3,)*3,.3,.02,.08)) for i in range(4)]:
        m=bpy.data.materials.get(n)
        if m and not m.get('ok'):detail(n,*a);m['ok']=1
def light():
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value=srgb('#cfe6ff');bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.48
    sun((.62,.62,-.72),4.3,'#ffedcf',1.0);area((9,-9,7),(6,1,5.4),420,5,'#ffe6cf');area((-3,-14,5),(0,0,3),380,7,'#fff3e6')
def hero_light(h):
    K=bpy.data.collections.new('hero');p=h.rig.matrix_world.translation
    for o in [o for o in h.parts if o.type!='ARMATURE']+h.extra:K.objects.link(o)
    for d,e,s,c in(((-4,-8,3.6),330,2.2,'#fff0da'),((2.5,-8,.5),130,3,'#ffd9c4'),((-2.6,3,4.4),300,1.2,'#bfe4ff')):a=area(tuple(p+V(d)),tuple(p+V((0,0,2))),e,s,c);a.light_linking.receiver_collection=K
# ---------- движения героя
from anim import ler,mix,sm,cl
import wear,layers3;wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star))
AT=(2.34,-.05,FL+.02)
P0=dict(yaw=-42,hip=(0,0,1.13),torso=(2,0,0),head=(0,0,2),hands=((.84,-.42,1.30),(-.80,-.30,1.16)),elbow=((.8,.4,-.5),(-.8,.4,-.5)),feet=((.40,-.06,.383),(-.40,.10,.383)),footr=((0,0,0),(0,0,0)))
P1=dict(P0,yaw=-56,hip=(0,-.02,1.10),torso=(16,0,0),head=(-2,0,-4),hands=((.55,-.95,1.72),(-.55,-.95,1.62)),elbow=((.8,.3,-.6),(-.8,.3,-.6)),feet=((.40,-.22,.383),(-.40,.26,.383)))
P2=dict(P1,yaw=-64,hip=(0,.30,.98),torso=(-20,0,0),head=(8,0,0),hands=((.62,-1.22,1.52),(-.50,-1.12,1.30)),elbow=((.9,.2,-.5),(-.9,.2,-.5)),feet=((.42,-.62,.383),(-.42,.46,.383)),footr=((-8,0,0),(0,0,0)))
PY=dict(P2,yaw=-50,hip=(0,.42,.92),torso=(-36,0,0),head=(20,0,0),hands=((.70,-.62,1.95),(-.70,-.55,1.85)),feet=((.42,-.55,.42),(-.42,.40,.383)),footr=((-16,0,0),(0,0,0)))
PU=dict(P0,yaw=-14,hip=(0,0,1.18),torso=(-4,0,0),head=(-4,0,0),hands=((.86,-.30,2.28),(-.86,-.30,2.28)),elbow=((1,.2,-.4),(-1,.2,-.4)))
PE=dict(P1,yaw=-46,hip=(0,.14,1.04),torso=(-14,4,0),head=(6,-6,0),hands=((.88,-.55,2.02),(-.90,-.40,1.92)),feet=((.40,-.30,.40),(-.42,.30,.383)))
FLY=dict(yaw=18,hip=(0,0,1.13),torso=(6,-6,0),head=(-4,-10,0),hands=((1.02,-.35,2.15),(-1.02,-.35,2.0)),elbow=((.3,.5,-.8),(-.3,.5,-.8)),feet=((.50,-.42,.62),(-.42,.30,.50)),footr=((20,0,0),(-30,0,0)),knee=((.3,-1,.2),(-.3,-1,0)))
SIT=dict(yaw=4,hip=(0,0,1.14),torso=(-8,0,0),head=(4,0,0),hands=((.95,-.25,2.15),(-.95,-.25,2.15)),elbow=((1,.2,-.5),(-1,.2,-.5)),feet=((.40,-.80,1.02),(-.40,-.80,1.02)),footr=((-35,0,0),(-35,0,0)),knee=((.2,-.4,1),(-.2,-.4,1)))
def act(what,i):
    """поза номер i: где стоит, поза, лицо, ключ"""
    s=lambda n,f=0:math.sin(2*math.pi*i/n+f)
    if what in('idle','shade'):b=s(12);return AT,dict(P0,hip=(0,0,1.13+.016*b),head=(1.5*b,2*s(12,1),2),hands=((.84,-.42,1.30+.03*b),(-.80,-.30,1.16+.02*b))),'smile',0
    if what=='ready':       # 0-11 протягивает руки, 12-19 хватает и упирается
        w=sm(cl(i/11));v=sm(cl((i-11)/8));return AT,mix(mix(P0,P1,w),P2,v),'smile' if i<14 else 'strain',0
    if what=='tug':b=s(10);c=s(5);return AT,dict(P2,hip=(0,.30+.05*b,.98-.02*b),torso=(-20-4*b,2*c,0),head=(8+3*b,3*c,0),hands=((.62,-1.22,1.52),(-.50,-1.12,1.30))),'strain',36*i
    if what=='yank':t=i/15;p=mix(P2,PY,sm(cl(t/.22)));p=mix(p,PU,sm(cl((t-.30)/.28)));p=mix(p,P0,sm(cl((t-.70)/.30)));return (AT[0],AT[1],AT[2]+.22*max(0,math.sin(math.pi*cl((t-.38)/.32)))),p,'strain' if t<.1 else 'oh' if t<.4 else 'happy' if t<.9 else 'smile',360*(1-t)**2
    if what=='err':return AT,mix(P1,PE,sm(i/7)),'oh',0
    if what=='cheer':
        j=max(0,s(12));k=max(0,-s(12));return (AT[0],AT[1],AT[2]+.34*j),dict(PU,yaw=6,hip=(0,0,1.18-.18*k),torso=(-4+8*k,0,0),hands=((.90,-.30,2.28-.25*k),(-.90,-.30,2.28-.25*k)),feet=((.40,-.05,.383+.10*j),(-.40,.05+.2*j,.383+.14*j)),footr=((14*j,0,0),(20*j,0,0))),'happy',0
    a,b=s(16),s(8);k=dict(FLY,torso=(6+3*a,-6-4*a,0),head=(-4,-10+4*a,0),hands=((1.02,-.35-.10*b,2.15+.12*a),(-1.02,-.35+.10*b,2.0-.12*a)),feet=((.48,-.10-.36*a,.58+.05*b),(-.44,-.06+.36*a,.56-.05*b)),footr=((-4-24*a,0,0),(-4+24*a,0,0)))
    if what=='fly':return (TIP[0]-.20,0,2.75),k,'happy',0
    if what=='snag':a=s(8);return (TIP[0]-.20,0,2.75),dict(k,hands=((.98,-.40,1.95+.15*a),(-.98,-.40,1.95-.15*a)),feet=((.44,-.10-.30*a,.55),(-.44,-.10+.30*a,.55))),'oh',0
    j=max(0,s(10));k_=max(0,-s(10));return (4.95,1.62,FL+.02+.34*j),dict(SIT,hip=(0,0,1.14-.05*k_),torso=(-8+5*k_,0,0),hands=((.95,-.25,2.15+.1*j),(-.95,-.25,2.15+.1*j)),feet=((.40,-.80,1.02+.10*j),(-.40,-.80,1.02+.10*j))),'happy',0
def main(what,frames,q,pc):
    s=setup(2560,1440,samples=q);C=s.collection;r=s.render;r.use_persistent_data=True;r.resolution_percentage=pc;r.image_settings.compression=15;s.cycles.adaptive_threshold=.015;s.cycles.max_bounces=6;hd.fabrics();EXT=os.environ.get('EXT','.png');O=os.environ.get('O','./')
    if EXT=='.webp':r.image_settings.file_format='WEBP';r.image_settings.quality=98
    r.image_settings.color_mode='RGBA'
    def shot(n):r.filepath=O+n+EXT;bpy.ops.render.render(write_still=True)
    solid=lambda:[o for o in C.objects if o.type in('MESH','CURVE','META','FONT')]
    c=camera((-.1,-24,4.15),(-.1,0,4.15),50);c.data.dof.use_dof=True;c.data.dof.focus_distance=24;c.data.dof.aperture_fstop=1.4
    def wide():r.resolution_x=3200;c.data.sensor_width=45
    def part(name,L,pad=8,keep=None):       # снять рамку вокруг L; json: где она на картинке 2560 на 1440
        from bpy_extras.object_utils import world_to_camera_view as w2c
        W,H=r.resolution_x*pc//100,r.resolution_y*pc//100;L=[o for o in L if o.type in('MESH','CURVE','META','FONT')]
        if keep is None:
            bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();P=[]
            for o in L:e=o.evaluated_get(dg);m=e.to_mesh();P+=[w2c(s,c,e.matrix_world@v.co) for v in m.vertices];e.to_mesh_clear()
            x0=max(0,int(min(p.x for p in P)*W)-pad);x1=min(W,int(max(p.x for p in P)*W)+pad);y0=max(0,int((1-max(p.y for p in P))*H)-pad);y1=min(H,int((1-min(p.y for p in P))*H)+pad);keep=(x0,y0,x1,y1)
        x0,y0,x1,y1=keep;r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=(x0+.5)/W,(x1+.5)/W,1-(y1-.5)/H,1-(y0-.5)/H;shot(name)
        json.dump([x0-(W-2560*pc//100)//2,y0,x1-x0,y1-y0],open(f'{O}at-{name}.json','w'));return keep
    street();house();room();
    if what=='load':truck()
    env=solid();crane();cr=[o for o in solid() if o not in env]
    for o in cr:o.visible_camera=False
    if what=='bg':fabric();light();wide();shot('bg00');return
    def alone(L):
        for o in solid():o.visible_camera=o in L
        r.film_transparent=True
    if what in('crane','truck','hook'):
        if what=='crane':L=cr;wide()
        else:n=set(C.objects);truck() if what=='truck' else hook((TIP[0],0,5));L=[o for o in solid() if o not in n]
        fabric();light();alone(L);part(what+'00',L);return
    if what in('hang','put','load'):
        fabric();light()
        for i in frames:
            n=set(C.objects)
            if what=='put' and i==6:thing(1)
            m=set(C.objects);thing(i,dict(hang=(TIP[0],0,3.0),load=(TIP[0],1.5,1.24)).get(what),what=='hang');L=[o for o in solid() if o not in m];fabric();vis={o:o.visible_camera for o in solid()}
            alone(L);part(f'{what}{i:02d}',L)
            if what=='put':       # тень вещи: та же комната с ней и без неё, вещь камера не видит
                r.film_transparent=False
                for o in solid():o.visible_camera=o in env or (o in m and o not in n)
                k=part(f'dark{i:02d}',L,70)
                for o in L:o.hide_render=True
                part(f'clear{i:02d}',L,0,k)
            for o in list(C.objects):
                if o not in n:bpy.data.objects.remove(o)
            for o in cr:o.visible_camera=False
        return
    if what=='sit':thing(0)
    if os.environ.get('BG','1')=='0' and what!='shade':        # слои героя без фона: дальних домов, деревьев и крана в кадре нет, а считаются они долго. Разница в цвете около 1 из 255
        for o in list(C.objects):
            if o.type in('MESH','CURVE','META') and not o.name.startswith('sky') and (o in cr or min((o.matrix_world@V(v)).y for v in o.bound_box)>9.5):bpy.data.objects.remove(o)
    h=Hero();dev='draft' in A;L=None if dev or what=='shade' else layers3.Layers(h,full=True,W=2560*pc//100,H=1440*pc//100)
    hd.skin(h);fabric();light();K=None;tips={}
    for i in frames:
        loc,p,face,key=act(what,i);h.pose(loc=loc,face=face,key=key,**p)
        if face=='happy':hd.mouth(h)
        if K is None:
            K=bpy.data.collections.new('hero');o_=V(loc)
            for o in [o for o in h.parts if o.type!='ARMATURE']+(L.new if L else []):K.objects.link(o)
            for d,e,sz,col in(((-4,-8,3.6),330,2.2,'#fff0da'),((2.5,-8,.5),130,3,'#ffd9c4'),((-2.6,3,4.4),300,1.2,'#bfe4ff')):a=area(tuple(o_+V(d)),tuple(o_+V((0,0,2))),e,sz,col);a.light_linking.receiver_collection=K
        for o in h.extra:K.objects.link(o)
        from bpy_extras.object_utils import world_to_camera_view as w2c
        bpy.context.view_layer.update();t=w2c(s,c,(lambda P:V(((min(q.x for q in P)+max(q.x for q in P))/2,loc[1],max(q.z for q in P))))([o.matrix_world@V(v) for o in wear.slot(h,'key') for v in o.bound_box]));tips[f'{i:02d}']=(round(t.x,4),round(1-t.y,4))
        if what=='shade':       # тень героя на полу и стене: комната с ним и без него
            H_=[o for o in solid() if o in h.parts or o in h.extra]
            for o in H_:o.visible_camera=False
            for o in (L.new if L else []):o.hide_render=True
            k=part('dark-hero',H_,120)
            for o in H_:o.hide_render=True
            part('clear-hero',H_,0,k);return
        n=f'{what}{i:02d}'
        if dev:shot('draft-'+n)
        elif not os.path.exists(O+n+'.ok'):L.go(n);print('OK',n,flush=True)
    json.dump(tips,open(f'{O}tips-{what}-{frames[0]:02d}.json','w'))
if __name__=='__main__':
    lo,hi=(A[2].split('-')+[A[2]])[:2];main(A[1],list(range(int(lo),int(hi)+1)),int(A[3]),int(A[4]) if len(A)>4 else 100)
