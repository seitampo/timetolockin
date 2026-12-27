# Уровень «Кулак»: автомат с игрушками. blender -b -P gpu.py -- claw_machine.py что кадры сэмплы процент
# что: bg, claw, fing (ближняя половина пальцев), toy, car, cord, gold, near, движения героя idle, grip, hold, joy, err, fin. Цифра 1, 2 или 3 это проба кадра целиком
import sys,os,json;sys.path.insert(0,'.');A_=sys.argv[:]
from toys import *
import random
D=dict(globals());src_=open('./sea8.py',encoding='utf-8').read();exec(compile(src_[src_.index('def nodes('):src_.index('def blades(')],'d','exec'),D);detail=D['detail'];sys.argv=A_
OUT=os.environ.get('O','./out/')
MX,W,DP=2.3,7.4,3.4;X0,X1=MX-W/2,MX+W/2;Y0,Y1=-DP/2,DP/2;ZB,ZG,ZT=1.95,6.85,8.0      # автомат: низ, витрина, вывеска
CH=(X0+1.05,-.75);GR=(3.35,-.6);CK=1.25;LOW,HIGH=4.12,5.42;HL=V((-3.15,-1.25,0));HY=44      # лоток, место захвата, герой
def ghost(o):o.visible_shadow=o.visible_glossy=o.visible_diffuse=False;return o
def rrect(x0,z0,x1,z1,r,n=8):
    o=[]
    for cx,cz,a in((x1-r,z0+r,-90),(x1-r,z1-r,0),(x0+r,z1-r,90),(x0+r,z0+r,180)):o+=[(cx+r*math.cos(R(a+90*i/n)),cz+r*math.sin(R(a+90*i/n))) for i in range(n+1)]
    return o
def neon(pts,col,r=.055,closed=False,st=5,bez=False):
    m=bpy.data.materials.get('neon'+col) or mat('neon'+col,col,.4,emit=st);o=tube(pts,r,m,closed,bez);o.visible_shadow=False;return o
def hall():
    """зал: стены, ковёр, соседние автоматы, неон"""
    w=mat('wall','#2c55a6',.8);p=mat('panel','#24458c',.6);t=mat('wtrim','#ff9d5c',.5);YW=6.6
    box((0,YW+.2,5),(46,.4,14),w,0);box((0,YW-.08,1.1),(46,.25,2.5),p,.03);box((0,YW-.2,2.42),(46,.2,.16),t,.05)
    for i in range(-16,17):box((i*1.4,YW-.22,1.1),(1.14,.06,1.7),p,.03)
    # косые полосы на стене, как знак героя
    for k,(x,c) in enumerate(((-9.2,'#3a6cc4'),(-7.4,'#3a6cc4'),(10.2,'#3a6cc4'),(12.0,'#3a6cc4'))):
        s=mat('stripe',c,.8);mesh('st',[(x-.5,YW-.03,2.5),(x+.4,YW-.03,2.5),(x+3.4,YW-.03,9),(x+2.5,YW-.03,9)],[(0,1,2,3)],s)
    f=mat('carpet','#3a3786',.95);box((0,-3,-.1),(50,24,.2),f,0);q=random.Random(7);cs=[mat('c'+c,c,.95) for c in('#ff6b6b','#ffc23c','#2fb8b0','#ff8fc4','#7d74e0')]
    for i in range(330):      # рисунок ковра
        x,y=q.uniform(-15,15),q.uniform(-9,6.2);a=q.uniform(0,6.28);m=q.choice(cs);k=q.uniform(.16,.27);z=.004+i*.00001;ty=i%4
        if ty==0:P=[(k*math.cos(a+2*math.pi*j/20),k*math.sin(a+2*math.pi*j/20)) for j in range(20)]
        elif ty==1:P=[(k*1.25*math.cos(a+2*math.pi*j/3),k*1.25*math.sin(a+2*math.pi*j/3)) for j in range(3)]
        elif ty==2:P=[(u*math.cos(a)-v*math.sin(a),u*math.sin(a)+v*math.cos(a)) for u,v in((-k*1.7,-.045),(k*1.7,-.045),(k*1.7,.045),(-k*1.7,.045))]
        else:
            tp=[(u,.09*math.sin(u*14)) for u in[-.36+.72*j/22 for j in range(23)]];P=[(u,v-.04) for u,v in tp]+[(u,v+.04) for u,v in tp[::-1]];P=[(u*math.cos(a)-v*math.sin(a),u*math.sin(a)+v*math.cos(a)) for u,v in P]
            for j in range(22):mesh('cz',[(x+P[b][0],y+P[b][1],z) for b in(j,j+1,44-j,45-j)],[(0,1,2,3)],m)
            continue
        mesh('cz',[(x+u,y+v,z) for u,v in P],[tuple(range(len(P)))],m)
    for n,a in dict(wall=((1.5,)*3,.35,.03,.14),panel=((2,12,2),.3,.012,.22),wtrim=((6,)*3,.3,.01,.2),carpet=((60,)*3,.9,.02,.35)).items():detail(n,*a)
    for c in cs:detail(c.name,(60,)*3,.9,.02,.3)
    # соседние автоматы
    def cab(x,y,col,scr,yaw=0,kind=0):
        n=set(C().objects);b=mat('cab'+col,col,.45,coat=.15);d=mat('cabd','#151a38',.5);s=mat('scr'+scr,scr,.4,emit=1.5);k=mat('cabk','#fff1d6',.5)
        prof=[(-.9,0),(-.9,1.5),(-1.15,1.75),(-1.1,1.95),(-.55,2.15),(-.35,3.55),(-.85,3.8),(-.85,4.35),(.8,4.45),(.8,0)]
        for sx in(-1,1):plate([[(u,v) for u,v in prof]],.14,b,(sx*.92,0,0),.04,(R(90),0,R(90)))
        box((0,0,1.0),(1.7,1.5,2.0),b,.05);box((0,-.1,4.08),(1.75,1.3,.5),mat('mq'+scr,scr,.4,emit=1.1),.06);box((0,-.32,2.9),(1.7,.2,1.5),d,.04,(R(-8),0,0));box((0,-.44,2.9),(1.35,.06,1.15),s,.05,(R(-8),0,0));box((0,-.78,1.95),(1.7,.75,.14),d,.04,(R(14),0,0))
        ball((-.45,-.85,2.2),.12,mat('jr','#ff4a5a',.2,coat=1));capsule((-.45,-.85,2.0),(-.45,-.85,2.15),.035,.035,k)
        for i in range(3):lathe([(.09,0),(.09,.07),(.06,.09)],mat('btn'+str(i),('#ffd23d','#2fd0c0','#ff7ab0')[i],.3,emit=.4),(.05+i*.27,-.85,2.0),20)
        w=mat('spr','#ffffff',.5,emit=1.6);pat=[('0110110','1111111','1111111','0111110','0011100','0001000'),('0010100','0111110','1101011','1111111','1011101','0010100'),('0001000','0011100','1111111','0111110','0110110','1100011')][kind]
        for j,row in enumerate(pat):
            for i,ch in enumerate(row):
                if ch=='1':box(((i-3)*.14,-.53+.0197*j-.02,3.27-j*.14),(.142,.03,.142),w,0,(R(-8),0,0))
        e=bpy.data.objects.new('cab',None);C().objects.link(e)
        for o in C().objects:
            if o not in n and o!=e:o.parent=e
        e.location=(x,y,0);e.rotation_euler=(0,0,R(yaw))
        detail(b.name,(3,3,9),.3,.012,.2,wear_='#ffe2c0')
    cab(-8.4,4.6,'#f0503c','#ffd23d',14,0);cab(-5.9,5.1,'#ffb01f','#35d6c8',8,1);cab(7.9,4.8,'#1fa79a','#ff7ab0',-10,2);cab(10.4,4.3,'#ff7a35','#4fa8ff',-16,1)
    # неон на стене и лампочки
    Yn=YW-.25;st=[(-3.0+ (.62 if i%2==0 else .30)*math.sin(math.pi*i/5),Yn,6.35+(.62 if i%2==0 else .30)*math.cos(math.pi*i/5)) for i in range(10)];neon(st,'#ffd45a',.05,True)
    for x in(-6.5,-5.9):neon([(x-.28,Yn,5.75),(x+.28,Yn,6.95)],'#39e6d2',.07)
    neon([(-9.0+.045*16*math.sin(t)**3,Yn,6.2+.045*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in[2*math.pi*i/40 for i in range(40)]],'#ff6fa5',.05,True)
    neon([(8.6,Yn,7.2),(8.0,Yn,6.25),(8.5,Yn,6.25),(8.1,Yn,5.4),(9.1,Yn,6.55),(8.6,Yn,6.55),(9.1,Yn,7.2)],'#ffd45a',.05,True)
    wr=mat('wire','#141a33',.6);bl=mat('bulb','#ffd89a',.3,emit=7)
    for (a,b,y,s) in((-11,-4.2,2.8,.7),(-4.2,2.8,2.8,.7),(2.8,11,2.8,.7)):
        P=[V((a+(b-a)*i/20,y,7.95-s*4*(i/20)*(1-i/20))) for i in range(21)];tube(P,.018,wr)
        for i in range(1,20,2):lathe([(.045,.0),(.05,-.09)],wr,P[i],16);ball(P[i]+V((0,0,-.17)),.095,bl,(1,1,1.2),seg=16).visible_shadow=False
def machine():
    bd=mat('body','#e2335c',.42,coat=.25);cr=mat('trimc','#ffe9c4',.45,coat=.15);go=mat('brassm','#e0a02c',.28,.9);dk=mat('dark','#4a1530',.7);bk=mat('inback','#ffe0b0',.85);bk2=mat('inback2','#ffcf90',.85);bl=mat('mbulb','#ffe3a8',.3,emit=6);yl=mat('body2','#ffb327',.45,coat=.2)
    # низ: коробка с окном лотка
    tx0,tx1,tz0,tz1=X0+.28,X0+1.82,.38,1.52
    front=rrect(X0,.18,X1,ZB,.12);hole=rrect(tx0,tz0,tx1,tz1,.22);plate([front,hole],.16,bd,(0,Y0+.08,0),.04)
    box((X0+.08,0,ZB/2+.09),(.16,DP-.1,ZB-.18),bd,.05);box((X1-.08,0,ZB/2+.09),(.16,DP-.1,ZB-.18),bd,.05);box((MX,0,ZB-.06),(W,DP,.14),cr,.06);box((MX,0,.2),(W+.1,DP+.1,.3),dk,.05)
    tube([(x,Y0-.05,z) for x,z in hole],.075,cr,True,False);box(((tx0+tx1)/2,Y0+1.35,1.0),(1.9,.08,1.7),mat('trayin','#b8431f',.9),0);box(((tx0+tx1)/2,Y0+.75,tz0-.02),(1.8,1.3,.08),mat('trayin','#b8431f',.9) if 'trayin' not in bpy.data.materials else bpy.data.materials['trayin'],.02)
    for x in(tx0-.12,tx1+.12):box((x,Y0+.75,1.0),(.06,1.2,1.6),bpy.data.materials['trayin'],0)
    # нижняя панель: ромбы стёганой обивки и полосы героя
    px0,px1=X0+2.15,X1-.35;plate([rrect(px0,.40,px1,1.62,.2)],.05,yl,(0,Y0-.03,0),.05);tube([(x,Y0-.08,z) for x,z in rrect(px0,.40,px1,1.62,.2)],.05,cr,True,False)
    for k in(-1,1):capsule((MX+1.0+k*.24-.15,Y0-.13,.70),(MX+1.0+k*.24+.15,Y0-.13,1.32),.10,.10,cr)
    for x in(px0+.55,px1-.55):
        P=[((.34 if i%2==0 else .17)*math.sin(math.pi*i/5),(.34 if i%2==0 else .17)*math.cos(math.pi*i/5)) for i in range(10)];plate([P],.05,bd,(x,Y0-.11,1.01),.05)
    # витрина
    for x in(X0+.14,X1-.14):
        for y in(Y0+.14,Y1-.14):box((x,y,(ZB+ZG)/2),(.28,.28,ZG-ZB),cr,.08)
    box((MX,Y1-.05,(ZB+ZG)/2),(W-.3,.08,ZG-ZB),bk,0)
    c=(MX,(ZB+ZG)/2+.2);n=22
    for i in range(0,n,2):      # лучи на задней стенке
        P=[c]
        for a in(2*math.pi*i/n,2*math.pi*(i+1)/n):
            u,v=math.cos(a),math.sin(a);t=min((W/2-.2)/abs(u) if abs(u)>1e-6 else 99,((ZG-c[1]) if v>0 else (c[1]-ZB))/abs(v) if abs(v)>1e-6 else 99);P.append((c[0]+u*t,c[1]+v*t))
        mesh('ray',[(x,Y1-.10,z) for x,z in P],[(0,1,2)],bk2)
    box((MX,0,ZB+.03),(W-.2,DP-.2,.06),mat('infloor','#ff9fb0',.9),0)
    # рельсы и каретка под крышей
    for y in(-1.15,1.0):box((MX,y,ZG-.16),(W-.4,.12,.14),go,.03)
    # жёлоб к лотку
    ac=glass('acr',.35,'#fff2ea');cx0,cx1,cy0,cy1=X0+.32,X0+1.88,Y0+.22,Y0+1.72
    for p,s in((((cx1,(cy0+cy1)/2,ZB+.55)),(.05,cy1-cy0,1.05)),(((cx0+cx1)/2,cy1,ZB+.55),(cx1-cx0,.05,1.05))):box(p,s,ac,.01).visible_shadow=False
    tube([(cx0,cy1,ZB+1.09),(cx1,cy1,ZB+1.09),(cx1,cy0,ZB+1.09),(cx0,cy0,ZB+1.09)],.055,yl,False,False);[ball((x,y,ZB+1.09),.055,yl) for x,y in((cx1,cy1),(cx1,cy0))]
    box(((cx0+cx1)/2,(cy0+cy1)/2,ZB+.075),(cx1-cx0,cy1-cy0,.05),mat('hole','#7a2a10',.9),0)
    # вывеска
    s=plate([rrect(X0-.12,ZG,X1+.12,ZT,.32)],DP+.1,bd,(0,0,0),.08);plate([rrect(X0+.28,ZG+.24,X1-.28,ZT-.22,.24)],.06,mat('sign','#3b1140',.6),(0,Y0-.17,0),.03)
    B_=rrect(X0+.08,ZG+.10,X1-.08,ZT-.09,.30,10);P=[V((x,0,z)) for x,z in B_];P.append(P[0]);L=[0]
    for a,b in zip(P,P[1:]):L.append(L[-1]+(b-a).length)
    N=46
    for i in range(N):
        d=L[-1]*i/N;j=max(k for k in range(len(P)-1) if L[k]<=d+1e-9);q=P[j].lerp(P[j+1],(d-L[j])/max(1e-6,L[j+1]-L[j]));lathe([(.085,0),(.085,-.03),(.06,-.05)],go,(q.x,Y0-.13,q.z),16,(R(-90),0,0));ball((q.x,Y0-.20,q.z),.062,bl,seg=16).visible_shadow=False
    # MOVEMO неоном
    y=Y0-.27;z0=ZG+.36;h=.50;w=.50;x=MX-(6*w+5*.24)/2
    def arc(cx,cz,a,b):return [(cx+a*math.cos(2*math.pi*i/28),y,cz+b*math.sin(2*math.pi*i/28)) for i in range(28)]
    for ch in 'MOVEMO':
        T=lambda P:[(x+u*w,y,z0+v*h) for u,v in P]
        if ch=='M':neon(T([(0,0),(0,1),(.5,.38),(1,1),(1,0)]),'#fff0c9',.05,st=6)
        if ch=='O':neon(arc(x+w/2,z0+h/2,w*.52,h*.5),'#ff9a3d',.05,True,st=5)
        if ch=='V':neon(T([(0,1),(.5,0),(1,1)]),'#fff0c9',.05,st=6)
        if ch=='E':neon(T([(.95,1),(.1,1),(.1,0),(.95,0)]),'#fff0c9',.05,st=6);neon(T([(.1,.5),(.8,.5)]),'#fff0c9',.05,st=6)
        x+=w+.24
    # лампочки по стойкам
    for sx in(X0+.14,X1-.14):
        for i in range(12):ball((sx,Y0-.03,ZB+.25+i*.4),.058,bl,seg=16).visible_shadow=False
    # полка с джойстиком сбоку
    q=mat('knob','#ff4a3a',.2,coat=1);sx=X0-.52;box((sx,-1.12,1.18),(1.12,.95,.22),bd,.07);box((sx,-1.12,1.31),(1.0,.83,.05),cr,.03);plate([[(0,0),(.9,0),(0,-.8)]],.5,bd,(X0,-.85,1.1),.03,(R(90),0,R(180)))
    J=V((sx-.2,-1.0,1.33));lathe([(.17,0),(.15,.05),(.08,.09)],bpy.data.materials['dark'],J,28);capsule(J,J+V((-.03,0,.30)),.04,.04,mat('stick','#d9dde8',.25,.9));ball(J+V((-.03,0,.36)),.12,q)
    lathe([(.17,0),(.17,.05),(.13,.09),(.05,.105)],mat('push','#28c7b8',.3,emit=.5,coat=.6),(sx+.24,-1.22,1.33),32)
    for n,a in dict(body=((2.2,2.2,2.2),.25,.02,.16,None,None,6),body2=((3,)*3,.25,.02,.16),trimc=((5,)*3,.25,.01,.10),dark=((8,)*3,.4,.01,.2),inback=((1.6,)*3,.3,.02,.08),inback2=((1.6,)*3,.3,.02,.08),infloor=((9,)*3,.5,.02,.15),brassm=((9,)*3,.25,.006,.2),trayin=((5,)*3,.3,.01,.15)).items():detail(n,*a,**({'wear_':'#ffb9a8'} if n=='body' else {}))
    # стекло и блики на нём
    g=glass('pane',.05);ghost(mesh('pane',[(X0+.28,Y0+.02,ZB),(X1-.28,Y0+.02,ZB),(X1-.28,Y0+.02,ZG),(X0+.28,Y0+.02,ZG)],[(0,1,2,3)],g))
    gl=glowmat('#ffffff',.06,lambda n,l,s:math_(n,l,'MULTIPLY',1.0,s))
    for x,wd in((X1-1.9,.42),(X1-1.25,.16)):ghost(mesh('shine',[(x,Y0,ZB+.1),(x+wd,Y0,ZB+.1),(x+wd+.95,Y0,ZG-.35),(x+.95,Y0,ZG-.35)],[(0,1,2,3)],gl))
def carriage(x,y):
    go=bpy.data.materials['brassm'];dk=bpy.data.materials['trimc'];box((x,-.08,ZG-.17),(.34,2.5,.13),go,.04);box((x,y,ZG-.30),(.85,.7,.24),dk,.07)
    for s in(-1,1):lathe([(.11,-.04),(.11,.04)],go,(x+s*.32,y-.37,ZG-.30),24,(R(90),0,0))
def wagon(at,yaw=0):
    """тележка, куда герой складывает выигранное"""
    n=set(C().objects);r=mat('wag','#2a8fe0',.4,coat=.3);cr=bpy.data.materials['trimc'];k=mat('tyre','#2a2633',.8);go=bpy.data.materials['brassm'];w,d=2.2,1.35
    for s in(-1,1):box((0,s*d/2,.80),(w,.09,.55),r,.04);box((s*w/2,0,.80),(.09,d+.09,.55),r,.04)
    box((0,0,.55),(w,d,.08),r,.02);tube([(-w/2,-d/2,1.09),(w/2,-d/2,1.09),(w/2,d/2,1.09),(-w/2,d/2,1.09)],.055,cr,True,False)
    for sx in(-1,1):
        for sy in(-1,1):lathe([(.12,-.10),(.29,-.10),(.33,-.05),(.33,.05),(.29,.10),(.12,.10)],k,(sx*.72,sy*.62,.33),40,(R(90),0,0));lathe([(.17,-.115),(.17,.115)],cr,(sx*.72,sy*.62,.33),28,(R(90),0,0));ball((sx*.72,sy*.75,.33),.06,go)
    for q in(-1,1):capsule((q*.17-.11,-d/2-.055,.66),(q*.17+.11,-d/2-.055,.94),.06,.06,cr)
    tube([(-w/2,0,.6),(-w/2-.35,0,.62),(-w/2-.75,0,1.35)],.045,go);capsule((-w/2-.75,-.22,1.38),(-w/2-.75,.22,1.38),.06,.06,k);e=bpy.data.objects.new('wagon',None);C().objects.link(e)
    for o in list(C().objects):
        if o not in n and o!=e:o.parent=e
    e.location=at;e.rotation_euler=(0,0,R(yaw));detail('wag',(3,)*3,.3,.012,.2,wear_='#cfe6ff')
KEYS=list(TOYS)+['red','blue','yellow']
def pile(P,n=30,only=None):
    """один раз роняем игрушки в витрину, дальше берём готовые места"""
    f='pile.json'
    if not os.path.exists(f):
        sc=bpy.context.scene;q=random.Random(11);bpy.ops.rigidbody.world_add();sc.rigidbody_world.substeps_per_frame=12;sc.rigidbody_world.solver_iterations=20;L=[]
        def rb(o,t,shape,**k):
            bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.rigidbody.object_add();o.rigid_body.type=t;o.rigid_body.collision_shape=shape;o.select_set(False)
            for a,b in k.items():setattr(o.rigid_body,a,b)
        w=mat('tmp','#ffffff');S=[]
        for c,s in(((MX,0,ZB-.44),(W+2,DP+2,1)),((X0-.35,0,ZB+4),(1,DP+2,9)),((X1+.35-.02,0,ZB+4),(1,DP+2,9)),((MX,Y0-.33,ZB+4),(W+2,1,9)),((MX,Y1+.33,ZB+4),(W+2,1,9)),((X0+1.0,0,ZB+4),(2.0,DP+2,9))):o=box(c,s,w,0);S.append(o);rb(o,'PASSIVE','BOX',friction=.6)
        for i in range(n):
            k=KEYS[i%7] if i%5 else KEYS[7+(i//5)%3];o=ball((q.uniform(X0+2.7,X1-.75),q.uniform(-.9,.9),ZB+.8+i*.32),.50 if k in BALLS else .53,w,seg=16);o.rotation_euler=(R(q.uniform(-20,20)),R(q.uniform(-35,35)),R(q.uniform(-40,40)));o.scale=(1,.95,1);S.append(o);L.append((k,o));rb(o,'ACTIVE','SPHERE',friction=.8,restitution=.05,angular_damping=.95,linear_damping=.3,mass=.4)
        sc.rigidbody_world.point_cache.frame_end=320
        for fr in range(1,321):sc.frame_set(fr)
        J=[(k,[list(r) for r in o.matrix_world]) for k,o in L];json.dump(J,open(f,'w'));sc.frame_set(1);bpy.ops.rigidbody.world_remove()
        for o in S:bpy.data.objects.remove(o)
    for k,m in json.load(open(f)):
        loc,ro,_=M(m).decompose();e=ro.to_euler()
        # мордочкой к зрителю: крупный поворот вокруг вертикали гасим
        from mathutils import Euler
        if k in BALLS:mw=M.LocRotScale(loc,Euler((max(-.15,min(.35,e.x)),max(-.35,min(.35,e.y)),e.z)).to_quaternion(),V((1,1,1)))
        else:mw=M.LocRotScale(loc,Euler((max(-.5,min(.35,e.x)),max(-.6,min(.6,e.y)),max(-.6,min(.6,e.z)))).to_quaternion(),V((1,1,1)))
        if loc.z>ZB+1.75 or abs(loc.x-GR[0])<1.0 and loc.z>ZB+.95 and loc.y<.55:continue
        if only and not only(loc):continue
        P[k].put(None,mw=mw)
def quiet():
    # лампочки, неон и экраны светятся сами, но зал не освещают: так съёмка намного быстрее
    for m in bpy.data.materials:
        if m.use_nodes and any(n.type=='BSDF_PRINCIPLED' and n.inputs['Emission Strength'].default_value>0 for n in m.node_tree.nodes):m.cycles.emission_sampling='NONE'
def lights(hero):
    area((-8,-13,9),(0,0,2.4),900,4,'#ffe3cc');area((9,-12,5),(3,0,2.5),330,5,'#ffc9dc');area((-3,1.5,9.5),(-3,-1,0),260,3,'#9fc4ff')
    # свет витрины
    a=area((MX,-.55,ZG-.42),(MX,-.3,0),330,1.2,'#fff0d6');a.data.shape='RECTANGLE';a.data.size=W-1;a.data.size_y=.5;area((MX,Y0-3.5,5.2),(MX,0,3.6),300,3.0,'#fff2e2')
    point((X0+1.0,Y0+.45,1.36),9,'#ffd08a',.1)
    for x,c in((-7.5,'#ff6fa5'),(-3.2,'#6fd8ff'),(9,'#ffb84a')):area((x,4.0,8.8),(x,6.6,3.0),260,3,c)
    K=bpy.data.collections.new('hero')
    for o in hero:K.objects.link(o)
    for a in(area((-8,-9,6),(-3.2,-1,2.4),430,2.2,'#fff0dc'),area((-.5,-9,1.6),(-3.2,-1,2.0),120,3,'#ffd9b8'),area((-1.8,3.5,5.6),(-3.2,-1,2.9),420,1.2,'#7fe8ff'),area((-7,3.2,5),(-3.2,-1,2.6),300,1.4,'#ff9ac8')):a.light_linking.receiver_collection=K
def view():
    # камера смотрит ровно вдоль y: точку сцены на картинке код игры находит простой формулой
    c=camera((.3,-25,4.0),(.3,0,4.0),54.4);c.data.sensor_width=45 if bpy.context.scene.render.resolution_x>2560 else 36;return c
def loc_(h,p,at,yaw):q=V(p)-V(at);a=R(-yaw);return (q.x*math.cos(a)-q.y*math.sin(a),q.x*math.sin(a)+q.y*math.cos(a),q.z)
def minihero(k):
    """копия героя с его тканями, k раз меньше"""
    h=Hero();hd.skin(h);h.pose(face='happy',hands=((.95,-.35,2.05),(-.95,-.35,2.05)),elbow=((.8,0,-.6),(-.8,0,-.6)));hd.mouth(h);bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();L=[]
    for o in h.parts+h.extra:
        if o.hide_render or o.type=='ARMATURE':continue
        d=bpy.data.meshes.new_from_object(o.evaluated_get(dg));d.transform(o.matrix_world);L.append(link(bpy.data.objects.new('mini',d)))
        for i,m in enumerate(o.data.materials):
            if m and i<len(d.materials):d.materials[i]=m
    for o in h.parts+h.extra:bpy.data.objects.remove(o)
    e=bpy.data.objects.new('miniE',None);C().objects.link(e)
    for o in L:o.parent=e
    e.scale=(k,)*3;return e,L
def main(shot,q,pc):
    global SHOT;SHOT=shot
    setup(3200,1440,samples=q,world='#8f9ae0',strength=.42);sc=bpy.context.scene;r=sc.render;r.resolution_percentage=pc;sc.cycles.adaptive_threshold=.015 if pc>60 else .04;sc.cycles.max_bounces=7;sc.cycles.transparent_max_bounces=20;hd.fabrics()
    P={k:toy(k,1 if pc>60 else .5) for k in TOYS};P.update({k:capsule_ball(k) for k in BALLS})
    hall();machine();pile(P)
    mini=None
    if shot==3:mini,mL=minihero(.30)
    h=Hero();hd.skin(h);J=V((X0-.75,-1.0,1.69));Bt=V((X0-.28,-1.22,1.52));P0=dict(hip=(0,0,1.15),feet=((.42,-.05,.383),(-.40,.12,.383)),elbow=((.3,.3,-.8),(-.5,.3,-.7)))
    W_=(-5.95,-.55,0);S=[]
    if shot==1:      # кулак сжат: клешня держит мишку
        at=(GR[0],GR[1],LOW+.55);carriage(*GR);claw(1,at,cable=ZG-.3,k=CK);P['bear'].put((at[0],at[1],at[2]-.80*CK),(0,0,0),1.15)
        h.pose(loc=HL,yaw=HY,face='strain',key=20,torso=(12,0,0),head=(-6,0,-22),hands=(loc_(h,J,HL,HY),loc_(h,Bt,HL,HY)),**P0);S=[('duck',-.45,0,1.12,0),('red',.5,-.1,1.05,20)]
    if shot==2:      # ладонь раскрыта: мишка летит в лоток
        at=(CH[0],CH[1],HIGH);carriage(*CH);claw(0,at,cable=ZG-.3,k=CK);P['bear'].put((CH[0],CH[1]-.05,3.3),(10,-16,8),1.15)
        h.pose(loc=HL,yaw=HY-10,face='happy',key=60,torso=(-6,0,0),head=(-8,0,-14),hands=(loc_(h,J,HL,HY-10),(-.62,-.45,2.45)),**{**P0,'elbow':((.3,.3,-.8),(-1,.2,-.2))});hd.mouth(h);S=[('duck',-.55,.1,1.12,0),('red',.35,-.2,1.05,20),('octo',.62,.25,1.35,-8)]
    if shot==3:      # последний шар: внутри маленький герой
        at=(CH[0],CH[1],HIGH);carriage(*CH);claw(0,at,cable=ZG-.3,k=CK);HP=V((-3.35,-1.9,.55))
        h.pose(loc=HP,yaw=14,face='happy',key=120,hip=(0,0,1.18),torso=(-5,0,0),head=(-4,0,-6),hands=((.62,-.55,2.32),(-.62,-.55,2.32)),elbow=((1,.1,-.3),(-1,.1,-.3)),feet=((.42,-.15,.383),(-.42,.25,.55)),footr=((14,0,0),(30,0,0)),knee=((.3,-1,0),(-.3,-1,0)));hd.mouth(h)
        S=[('duck',-.6,.1,1.12,0),('red',.05,-.3,1.05,20),('octo',.6,.1,1.2,-8),('bear',-.25,.1,1.85,6),('frog',.45,-.05,1.95,-10),('bunny',-.75,-.1,1.75,16)]
    for k,x,y,z,a in S:P[k].put((W_[0]+x,W_[1]+y,z),(0,a,random.Random(k).uniform(-14,14)),.92)
    wagon(W_);ex=[]
    if shot==3:
        gm=mat('gold','#ffbf2e',.2,.85,coat=.4);c=V((-3.18,-2.55,3.95));a,b=shell(.98,gm,(0,0,0),glass('clear',.10));e=bpy.data.objects.new('gball',None);C().objects.link(e)
        for o in a+[b]:o.parent=e
        mini.location=(0,0,-.42);mini.parent=e;e.location=c;e.rotation_euler=(R(4),R(-7),R(8));ex=a+[b]+mL
        qn=random.Random(4);cs=[mat('cf'+k,k,.6) for k in('#ff5a7a','#ffd23d','#37d3c4','#7fa8ff','#fff1d6')]
        for i in range(120):
            x,y,z=qn.uniform(-8.5,9),qn.uniform(-4.5,-1.9),qn.uniform(.4,7.8)
            if abs(x+3.2)<1.5 and 1.5<z<5.2:continue
            box((x,y,z),(.16,.012,.09),qn.choice(cs),0,[qn.uniform(0,6) for _ in range(3)])
    lights([o for o in h.parts if o.type!='ARMATURE']+h.extra+ex);c=view();c=sc.camera;d=c.data.dof;d.use_dof=True;d.focus_distance=23.6;d.aperture_fstop=.55
    quiet()
    for o in sc.collection.objects:
        if o.type=='LIGHT':o.visible_glossy=o.location.z>7 and o.location.y>-3
    r.filepath=f'{OUT}s{shot}.png';bpy.ops.render.render(write_still=True)

# ---------- съёмка для игры: фон, клешня, игрушки и герой отдельными слоями
JP=V((X0-.75,-1.0,1.69));BP=V((X0-.28,-1.22,1.52));sm=lambda t:t*t*(3-2*t);cl=lambda t:max(0.,min(1.,t));WAG=(-5.75,-.55,1.36)
def ler(a,b,w):return a+(b-a)*w if isinstance(a,(int,float)) else tuple(ler(x,y,w) for x,y in zip(a,b))
def mix(p,q,w):return {k:ler(p[k],q[k],w) for k in p}
def poses():
    base=dict(yaw=HY,hip=(0,0,1.15),torso=(2,0,0),head=(-7,0,-22),hands=(loc_(None,JP,HL,HY),loc_(None,BP+V((-.05,.02,.10)),HL,HY)),feet=((.42,-.05,.383),(-.40,.12,.383)),elbow=((.3,.3,-.8),(-.5,.3,-.7)),footr=((0,0,0),(0,0,0)),knee=((.25,-1,0),(-.25,-1,0)))
    tight=dict(base,hip=(0,.02,1.08),torso=(15,0,0),head=(-4,0,-22),hands=(loc_(None,JP,HL,HY),loc_(None,BP,HL,HY)))
    yj=30;joy=dict(base,yaw=yj,torso=(-6,0,0),head=(-8,0,-12),hands=((.72,-.35,2.38),(-.72,-.35,2.38)),elbow=((1,.1,-.3),(-1,.1,-.3)))
    err=dict(base,yaw=30,torso=(-4,0,0),head=(2,6,-14),hands=((.80,-.42,2.02),(-.80,-.42,2.02)),elbow=((1,-.1,-.6),(-1,-.1,-.6)))
    fin=dict(base,yaw=12,torso=(-4,0,0),head=(-3,0,-6),hands=((.60,-.78,1.42),(-.60,-.78,1.42)),elbow=((1,.2,-.5),(-1,.2,-.5)),hip=(0,0,1.18));return base,tight,joy,err,fin
SETS=dict(idle=12,grip=10,hold=8,joy=14,err=6,fin=12)
def podium(at):
    """цирковая тумба под тележкой: поднимает её, чтобы угол с видео игрока не закрывал выигранное"""
    te=mat('pod','#12a79c',.5,coat=.2);cr=bpy.data.materials['trimc'];yl=bpy.data.materials['body2'];p=(at[0],at[1],0);z=at[2]
    lathe([(0,0),(1.46,0),(1.50,.05),(1.50,.17),(1.46,.22),(1.36,.24)],cr,p,72);lathe([(1.36,.22),(1.30,z*.5),(1.36,z-.22)],te,p,72);lathe([(1.36,z-.24),(1.46,z-.22),(1.50,z-.17),(1.50,z-.05),(1.46,z),(0,z)],cr,p,72)
    for k in range(-3,4):
        a=k*30;x,y=1.355*math.sin(R(a)),-1.355*math.cos(R(a));Q=[((.27 if i%2==0 else .135)*math.sin(math.pi*i/5),(.27 if i%2==0 else .135)*math.cos(math.pi*i/5)) for i in range(10)]
        n=set(bpy.data.objects);plate([Q],.04,yl,(0,0,0),.03);o=[q for q in bpy.data.objects if q not in n]
        for q in o:q.location=(p[0]+x,p[1]+y,z/2);q.rotation_euler=(q.rotation_euler.x,q.rotation_euler.y,q.rotation_euler.z+R(a))
def act(h,what,i):
    b,t_,j_,e_,f_=poses();n=SETS[what];key=0;dz=0;face='smile'
    if what=='idle':t=i/n;q=math.sin(2*math.pi*t);p=dict(b,hip=(0,0,1.15+.016*q),head=(-7+1.5*q,2*math.sin(2*math.pi*t+1),-22));face='calm' if i==9 else 'smile'
    if what=='grip':w=i/(n-1);p=mix(b,t_,w);face='smile' if w<.3 else 'sly' if w<.72 else 'strain';key=30*w
    if what=='hold':t=i/n;q=math.sin(2*math.pi*t);p=dict(t_,torso=(15+1.5*q,1.5*math.cos(2*math.pi*t),0),head=(-4+q,0,-22+1.5*q));face='strain';key=30+180*t
    if what=='joy':
        t=i/(n-1);w=sm(cl(t/.22))*sm(cl((1-t)/.25));k=max(0,math.sin(2*math.pi*cl((t-.12)/.76)*1.0)) if t<.55 else 0;c=math.exp(-((t-.10)/.07)**2)+.8*math.exp(-((t-.58)/.07)**2);p=mix(b,j_,w);p['hip']=(0,0,1.15-.16*c);dz=.42*k;face='happy' if w>.35 else 'smile';key=360*sm(t);p['footr']=((22*k,0,0),(22*k,0,0));p['feet']=((.42,-.05,.383),(-.40,.12+.12*k,.383+.10*k))
    if what=='err':w=sm(i/(n-1));p=mix(b,e_,w);face='oh' if w>.3 else 'smile'
    if what=='fin':t=i/n;j=max(0,math.sin(2*math.pi*t));c=max(0,-math.sin(2*math.pi*t));p=dict(f_,hip=(0,0,1.18-.16*c),torso=(-4+6*c,0,0),feet=((.42,-.05,.383),(-.42,.1+.2*j,.383+.12*j)));dz=.3*j;face='happy';key=360*t
    h.pose(loc=(HL.x,HL.y,dz),face=face,key=key,**p)
    if face=='happy':hd.mouth(h)
def hide(L,cam=False):
    for o in L:o.visible_camera=cam
def shoot(what,lo,hi,q,pc):
    """фон снимается 3200 на 1440, остальное в кадре 2560 на 1440, прозрачным"""
    global SHOT;SHOT=0;bg=what=='bg'
    setup(3200 if bg else 2560,1440,samples=q,world='#8f9ae0',strength=.42);sc=bpy.context.scene;C_=sc.collection;r=sc.render;r.resolution_percentage=pc;sc.cycles.adaptive_threshold=.012 if bg else .02;sc.cycles.max_bounces=7;sc.cycles.transparent_max_bounces=20;r.use_persistent_data=True;hd.fabrics();I=r.image_settings;I.file_format='WEBP';I.quality=98;I.color_mode='RGB' if bg else 'RGBA'
    def shot(n):r.filepath=f'{OUT}{n}.webp';bpy.ops.render.render(write_still=True);print('OK',n,flush=True)
    def dark():
        for o in C_.objects:
            if o.type=='LIGHT':o.visible_glossy=o.location.z>7 and o.location.y>-3
        quiet()
    if bg:
        P={k:toy(k) for k in TOYS};P.update({k:capsule_ball(k) for k in BALLS});hall();machine();pile(P);wagon(WAG);podium(WAG);h=Hero();hd.skin(h);act(h,'joy',4);[setattr(o,'location',o.location+V((0,0,.02))) for o in h.parts if o.parent is None];hide(h.parts+h.extra);lights([]);view();d=sc.camera.data.dof;d.use_dof=True;d.focus_distance=23.6;d.aperture_fstop=.55;dark();shot('bg00');return
    machine();n0=set(C_.objects)
    if what in SETS:
        import layers3;box((0,-3,-.1),(50,24,.2),mat('floor','#3a3786',.95),0);wagon(WAG);view();h=Hero()
        L=layers3.Layers(h,None,True,W=2560,H=1440);hd.skin(h);lights([o for o in h.parts if o.type!='ARMATURE']+L.new);K=bpy.data.collections['hero'];dark();r.film_transparent=True
        for i in range(lo,hi+1):
            name=f'{what}{i:02d}'
            if os.path.exists(f'{OUT}{name}.ok'):continue
            act(h,what,i)
            for o in h.extra:K.objects.link(o)
            env=[C_.objects[n] for n in L.env0 if n in C_.objects];ex=list(h.extra)
            for o in L.new:o.hide_render=True
            for o in L.stdall:o.hide_render=False;o.visible_camera=False
            for o in env:o.is_holdout=True
            L.part(name,'body',L.body+ex)
            for o in L.body+ex:o.is_holdout=True
            for n,(k,T) in L.items.items():
                for o in L.stdall:o.visible_camera=o in T;o.hide_render=o in L.std.get(k,[]) and o not in T
                U=L.on.get(n,[])
                for o in L.new:o.hide_render=o not in T and o not in U
                for o in U:o.is_holdout=True;o.visible_camera=True
                L.part(name,n,T)
                for o in U:o.is_holdout=False
            for o in L.body+ex:o.is_holdout=False
            L.tag=f'{what}{lo}'
            for n,d in L.pos.items():json.dump(d,open(f'{OUT}pos-{n}@{L.tag}.json','w'))
            open(f'{OUT}{name}.ok','w').close();print('OK',name,flush=True)
        return
    # всё, что в витрине: автомат не виден, но свет в нём настоящий
    r.film_transparent=True;at=V((MX,GR[1],4.7));hide([o for o in n0 if o.type!='LIGHT']);lights([]);view();dark();info={}
    def region(x0,x1,z0,z1,y):
        u=1280*54.4/36/(25+y);b=[(640+(x0-.3)*u)/1280,(640+(x1-.3)*u)/1280,.5+(z0-4)*u/720,.5+(z1-4)*u/720];r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b;return b
    def clear():
        for o in list(C_.objects):
            if o not in keep:bpy.data.objects.remove(o)
    keep=set(C_.objects)
    def solid(L):      # одной сеткой без модификаторов
        return bake([o for o in L if o.type in('MESH','CURVE')])
    if what in('claw','fing'):
        for i in range(lo,hi+1):
            claw(i/12,at,cable=ZG+1,k=CK);new=[o for o in C_.objects if o not in keep and o.type in('MESH','CURVE')];cord=[o for o in new if o.parent is None];hide(cord);region(at.x-1.75,at.x+1.75,at.z-2.05,at.z+1.18,at.y)
            if what=='fing':
                import bmesh
                body=solid([o for o in new if o not in cord])
                for o in body:
                    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,at.y,0),plane_no=(0,1,0),clear_outer=True);bm.to_mesh(o.data);bm.free()
            shot(f'{what}{i:02d}');clear()
    if what=='cord':
        claw(0,at-V((0,0,1.6)),cable=ZG+1.2,k=CK);hide([o for o in C_.objects if o not in keep and o.parent]);region(at.x-.2,at.x+.2,4.3,6.4,at.y);shot('cord00');clear()
    if what=='car':carriage(at.x,at.y);region(at.x-.7,at.x+.7,ZG-.6,ZG+.02,at.y);shot('car00');clear()
    if what=='toy':
        keys=['bear','bunny','frog','red','duck','octo','penguin','whale','blue','yellow']
        for i in range(lo,hi+1):
            k=keys[i];p=(toy if k in TOYS else capsule_ball)(k);p.put((at.x,at.y,at.z-.80*CK),(0,0,random.Random(k).uniform(-10,10)),1.15);region(at.x-1.3,at.x+1.3,at.z-2.2,at.z+.35,at.y);shot(f'toy{i:02d}');clear()
    if what=='gold':
        mini,mL=minihero(.262);gm=mat('gold','#ffc21f',.28,.25,coat=.5);a,b=shell(.70,gm,(0,0,0),glass('clear',.10));e=bpy.data.objects.new('gball',None);C_.objects.link(e)
        for o in a+[b]:o.parent=e
        mini.location=(0,0,-.40);mini.parent=e;e.location=(at.x,at.y,at.z-.80*CK);e.rotation_euler=(R(4),R(-6),R(6));region(at.x-1.0,at.x+1.0,at.z-2.0,at.z,at.y);r.resolution_percentage=int(pc*1.4);K=bpy.data.collections['hero'];[K.objects.link(o) for o in mL];area((at.x-2,at.y-5,at.z+1),(at.x,at.y,at.z-1),60,1.5,'#fff2e2').light_linking.receiver_collection=K;shot('gold00');clear()
    if what=='near':
        P={k:toy(k) for k in TOYS};P.update({k:capsule_ball(k) for k in BALLS});pile(P,only=lambda l:l.y<-.55);r.use_border=False;shot('near00')
if __name__=='__main__':
    lo,hi=(A_[2].split('-')*2)[:2]
    if A_[1].isdigit():main(int(A_[1]),int(A_[3]),int(A_[4]))
    else:shoot(A_[1],int(lo),int(hi),int(A_[3]),int(A_[4]))
