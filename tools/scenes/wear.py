# Вещи героя. Каждая вещь это функция, которая лепит себя на герое в позе покоя и цепляет части к костям.
# Добавить вещь: написать функцию и вписать её в ITEMS. Всё остальное (рендер в играх, нарезка) вещь подхватит сама.
import bpy,math
from lib import mat,mesh,smooth,link,ball,tube,lathe,box,plate,V,R,srgb
BASEWEAR=dict(top=('Red jersey','Neckline','Sleeve binding','Movemo /'),shoes=('Shoe collar','Shoe strap','Sole','Trainer','Tread'),key=('Key /',))
def m_(name,*a,**k):return bpy.data.materials.get(name) or mat(name,*a,**k)
def on(h,o,bone,w=None):
    """прицепить предмет к кости (или к двум: w(v) доля второй кости)"""
    vl=bpy.context.view_layer
    if o.type!='MESH' or o.modifiers:
        vl.update();d=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));n=bpy.data.objects.new(o.name,d);n.matrix_world=o.matrix_world.copy();link(n);bpy.data.objects.remove(o);o=n
    vl.update();o.data=o.data.copy();o.data.transform(o.matrix_world);o.matrix_world=o.matrix_world.Identity(4);o.data.update()
    if isinstance(bone,str):o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)),1,'REPLACE')
    else:
        a,b=[o.vertex_groups.new(name=n) for n in bone]
        for v in o.data.vertices:t=w(v.co);a.add([v.index],1-t,'REPLACE');b.add([v.index],t,'REPLACE')
    o.modifiers.new('arm','ARMATURE').object=h.rig;o.parent=h.rig;smooth(o);return o
def loft(rings,m,n=48,caps=True):
    v=[p for r in rings for p in r];k=len(rings);f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k-1) for i in range(n)]
    if caps:f+=[tuple(range(n))[::-1],tuple((k-1)*n+i for i in range(n))]
    return smooth(mesh('loft',v,f,m))
def capsule(a,b,r,_,m):
    a,b=V(a),V(b);x=(b-a).normalized();up=x.orthogonal().normalized();s=x.cross(up);n=16;L=[];k=6
    for e,g,sg in((a,range(k),-1),(b,range(k),1)):
        for i in g:t=(math.pi/2)*((k-1-i) if sg<0 else i)/(k-1);t=min(t,1.5);c=e+x*(sg*r*math.sin(t));q=r*math.cos(t);L.append([tuple(c+up*(q*math.cos(2*math.pi*j/n))+s*(q*math.sin(2*math.pi*j/n))) for j in range(n)])
    return loft(L,m,n)
def oval(z,rx,ry,cy=.016,p=2.5,n=48,cx=0,front=0):
    o=[]
    for i in range(n):
        a=2*math.pi*i/n;c,s=math.cos(a),math.sin(a);r=(abs(c)**p+abs(s)**p)**(-1/p);o.append((cx+rx*r*c,cy+ry*r*s,z+front*max(0,-s)))
    return o
def along(P,rad,n=28,sub=8):
    """рукав: кольца вдоль ломаной P с радиусами rad(t)"""
    P=[V(p) for p in P];L=[0]
    for a,b in zip(P,P[1:]):L.append(L[-1]+(b-a).length)
    o=[];T=[i/(sub*4) for i in range(sub*4+1)];up=V((0,1,0))
    for t in T:
        d=t*L[-1];i=max(j for j in range(len(P)-1) if L[j]<=d+1e-9);u=(d-L[i])/(L[i+1]-L[i]);c=P[i].lerp(P[i+1],u);x=(P[min(i+1,len(P)-1)]-P[i]).normalized();s=x.cross(up).normalized();r=rad(t);o.append([tuple(c+up*(r*math.cos(2*math.pi*k/n))+s*(r*math.sin(2*math.pi*k/n))) for k in range(n)])
    return o
def bomber(h):
    g=m_('bomber','#2fb48a',.55,noise=.05,scale=6,coat=.08);c=m_('bcream','#ffeccb',.55,noise=.04,scale=6);d=m_('brib','#1f8f70',.7);O=[]
    prof=[(1.13,.455,.345),(1.16,.50,.385),(1.24,.525,.405),(1.36,.525,.40),(1.50,.505,.385),(1.63,.475,.36),(1.74,.42,.325),(1.82,.33,.285),(1.87,.25,.24)]
    O.append(on(h,loft([oval(*p) for p in prof],g),'Torso'))
    for z,r,m,w in((1.155,1.0,c,.030),(1.105,.985,c,.034),(1.128,1.0,d,.018),(1.065,.965,c,.026)):O.append(on(h,tube([(x,y,z) for x,y,_ in oval(0,.478*r,.368*r,n=28)],w,m,closed=True),'Torso'))
    # воротник: рубчик, спереди раскрыт
    for z,rx,ry,w,m in((1.865,.275,.262,.045,d),(1.905,.268,.258,.036,c),(1.945,.262,.255,.036,d)):
        O.append(on(h,tube([(rx*math.sin(a),.016-ry*math.cos(a),z-.05*max(0,math.cos(a))**2) for a in [math.radians(24+312*i/20) for i in range(21)]],w,m),'Torso'))
    fy=lambda z:-.02-[(q[2]*(1-t)+r[2]*t) for q,r in zip(prof,prof[1:]) for t in [(z-q[0])/(r[0]-q[0])] if 0<=t<=1][0]+.036
    O.append(on(h,tube([(0,fy(z)-.004,z) for z in(1.14,1.22,1.34,1.48,1.62,1.73,1.80)],.020,d),'Torso'))
    for z in(1.24,1.38,1.52,1.66):O.append(on(h,ball((.055,fy(z)-.018,z),.038,c,(1,.55,1),seg=20),'Torso'))
    for s in(-1,1):O.append(on(h,capsule((s*.33,fy(1.30)+.072,1.27),(s*.235,fy(1.42)+.018,1.43),.026,.026,c),'Torso'))
    for i in(0,1):x=-.30+i*.085;O.append(on(h,capsule((x,fy(1.57)+.052-.022*i,1.56),(x+.075,fy(1.66)+.036-.02*i,1.68),.020,.020,c),'Torso'))      # знак //
    for s,S in((1,'L'),(-1,'R')):
        P=[(s*.30,.016,1.735),(s*.46,.016,1.635),(s*.585,.01,1.515),(s*.70,.0,1.405),(s*.765,-.012,1.345)];wt=lambda v:max(0,min(1,(abs(v.x)-.50)/.17))**1.0
        rad=lambda t:.186*(1-.16*t)+.014*math.sin(t*19)*(t>.25)-.03*max(0,(t-.88)/.12)
        O.append(on(h,loft(along(P,rad),c,28),('UpperArm.'+S,'Forearm.'+S),wt))
        a,b=V(P[-2]),V(P[-1]);x=(b-a).normalized();up=V((0,1,0));q=x.cross(up).normalized()
        for k,m in((-.035,c),(.0,d),(.035,c)):
            ctr=b+x*k;O.append(on(h,tube([tuple(ctr+up*(.150*math.cos(t))+q*(.150*math.sin(t))) for t in [i*math.pi/8 for i in range(16)]],.026,m,closed=True),'Forearm.'+S))
        O.append(on(h,ball((s*.318,.016,1.708),.232,c,(1,.95,.93)),'UpperArm.'+S))
    return O
def keds(h):
    bl=m_('kblue','#2452e0',.5,noise=.05,scale=5);w=m_('kwhite','#fffaf0',.38,coat=.2);O=[];src={o.name:o for o in h.parts}
    def copy(n,m,s=(1,1,1),c=None,dz=0):
        e=src[n].evaluated_get(bpy.context.evaluated_depsgraph_get());d=bpy.data.meshes.new_from_object(e);d.materials.clear();d.materials.append(m);P=[v.co for v in d.vertices];k=[sum(p[i] for p in P)/len(P) for i in range(3)]
        for v in d.vertices:v.co=V([k[i]+(v.co[i]-k[i])*s[i] for i in range(3)])+V((0,0,dz))
        return link(bpy.data.objects.new('copy',d))
    for s,S in((1,'L'),(-1,'R')):
        F='Foot.'+S;X=s*.39
        for n,m,sc in((f'Tread.{S}',m_('krub','#e9dcc4',.8),(1,1,1)),(f'Sole.{S}',w,(1,1,1.12)),(f'Trainer.{S}',bl,(.97,.96,1.06))):O.append(on(h,copy(n,m,sc),F))
        O.append(on(h,tube([(X+s*.008+.362*math.cos(a),-.10+.468*math.sin(a),.135) for a in [i*math.pi/14 for i in range(28)]],.013,m_('kline','#e8483c',.5),closed=True),F))
        # носок
        O.append(on(h,ball((X+s*.02,-.335,.235),.205,w,(1.28,.98,.82)),F))
        # высокий голенище с белым кантом
        O.append(on(h,loft([oval(z,rx,ry,cy,2.2,40,cx=X) for z,rx,ry,cy in((.30,.275,.30,-.02),(.38,.262,.285,-.005),(.46,.248,.262,.008),(.55,.243,.25,.012),(.605,.246,.252,.012),(.615,.23,.236,.012))],bl,40),F))
        O.append(on(h,tube([(X+.243*math.cos(a),.012+.249*math.sin(a),.612) for a in [i*math.pi/10 for i in range(20)]],.027,w,closed=True),F))
        # язычок и шнурки
        O.append(on(h,loft([oval(z,.105,.05,cy,2.4,24,cx=X) for z,cy in((.34,-.36),(.44,-.30),(.56,-.262),(.66,-.258),(.69,-.255))],w,24),F))
        for z,y,k in((.375,-.385,.125),(.445,-.342,.118),(.515,-.312,.11),(.58,-.298,.10)):O.append(on(h,capsule((X-k,y+.012,z-.012),(X+k,y+.012,z+.012),.023,.023,w),F))
        for t in(-1,1):O.append(on(h,capsule((X,-.312,.615),(X+t*.105,-.315,.555),.020,.020,w),F));O.append(on(h,ball((X+t*.075,-.318,.635),.04,w,(1.35,.5,.8),(0,R(-t*25),0),20),F))
        O.append(on(h,ball((X+s*.236,.02,.47),.078,w,(.22,1,1)),F));O.append(on(h,ball((X-s*.236,.02,.47),.078,w,(.22,1,1)),F));O.append(on(h,capsule((X,.245,.22),(X,.262,.585),.032,.030,w),F))
    return O
def star(h):
    g=m_('stargold','#ffbe1f',.22,.2,coat=.7);O=[];c=(-.111,-.04,3.56);pts=[]
    for i in range(10):a=math.pi*i/5;r=.56 if i%2==0 else .30;pts.append((c[0]+r*math.sin(a),c[1],c[2]+r*math.cos(a)))
    # скруглённые вершины и внутренние углы
    q=[]
    for i,p in enumerate(pts):
        e=V(pts[i-1]);f=V(pts[(i+1)%10]);p=V(p);a_=p.lerp(e,.34);b_=p.lerp(f,.34)
        for j in range(9):t=j/8;q.append(tuple(a_*(1-t)**2+p*2*t*(1-t)+b_*t*t))
    O.append(on(h,tube(q,.098,g,closed=True,bez=False),'Wind'))
    O.append(on(h,lathe([(.115,2.93),(.115,3.24),(.10,3.30)],g,(-.076,-.02,0),32),'Wind'));O.append(on(h,lathe([(.165,2.90),(.175,2.93),(.165,2.985),(.13,3.0)],g,(-.074,-.02,0),36),'Wind'));O.append(on(h,lathe([(.135,3.17),(.145,3.2),(.135,3.23)],g,(-.09,-.03,0),32),'Wind'))
    return O
ITEMS=dict(jersey=('top',None),bomber=('top',bomber),trainers=('shoes',None),keds=('shoes',keds),loop=('key',None),star=('key',star))   # None: вещь, которая была на герое с самого начала
def slot(h,s):return [o for o in h.parts if o.name.startswith(BASEWEAR[s])]
