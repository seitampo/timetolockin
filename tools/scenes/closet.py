# Гардероб: герой стоит у открытого шкафа. Фон снимаем один раз, героя и вещи слоями, ждёт он 36 кадров по кругу, круг 2 секунды.
# python closet.py 0-35 [сэмплы] [процент размера]. Переменные те же, что у layers3.py: O, WEAR, BASE, BG, TAG, TRUTH.
# Фон нужен один раз: WEAR= python closet.py 0-0 64, потом BG=0 python closet.py 0-35 40
import sys,os;sys.path.insert(0,'.');A=sys.argv[:]
from lib import *
import hd,wear,wear2
from layers3 import Layers
wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star))
D={'__name__':'x'};exec(compile(open('./sea8.py',encoding='utf-8').read().split('\ndef main(')[0],'d','exec'),D);detail=D['detail'];sys.argv=A
W,H=2160,1600;WY=2.7;N=36         # WY: где стена. N: сколько кадров в покое
CX,CY=1.62,1.55;CW,CH,CD=3.1,4.75,1.35                       # шкаф: место, ширина, высота, глубина
def hang(h,f,x,yaw,colors,z=0,y=-.05):
    """вещь из гардероба на вешалке: лепим её на героя в позе покоя, снимаем копию и красим в другой цвет, чтобы не путать с той, что надета"""
    from mathutils import Matrix
    L=f(h);bpy.context.view_layer.update();e=bpy.data.objects.new('hang',None);link(e)
    for o in L:
        d=o.data.copy();o_=smooth(link(bpy.data.objects.new('hung',d)));o_.parent=e
        for i,m in enumerate(d.materials):
            if m and m.name in colors:d.materials[i]=tint(m,colors[m.name])
        bpy.data.objects.remove(o)
    e.rotation_euler=(0,0,R(yaw));e.location=(x,CY+y,z);return e
def tint(m,col):
    n=m.name+col;q=bpy.data.materials.get(n)
    if q:return q
    q=m.copy();q.name=n;b=q.node_tree.nodes['Principled BSDF'];i=b.inputs['Base Color']
    if i.links and i.links[0].from_node.type=='VALTORGB':
        a=srgb(col);E=i.links[0].from_node.color_ramp.elements;E[0].color=tuple(x*.82 for x in a[:3])+(1,);E[-1].color=a
    else:i.default_value=srgb(col)
    return q
def room():
    wall=mat('wall','#5f4dad',.85);tr=mat('trim','#2c2457',.5);pn=mat('panel','#513f9b',.7);fl=[mat('f1','#94596a',.42),mat('f2','#835064',.42),mat('f3','#a0646f',.42)]
    box((0,WY+.1,5),(26,.2,10.4),wall,0)
    for i in range(-7,8):box((i*1.55,WY-.04,.98),(1.36,.08,1.25),pn,.05)
    box((0,WY-.06,1.78),(26,.2,.13),tr,.04);box((0,WY-.05,.17),(26,.2,.36),tr,.04)
    for i in range(-14,15):box((i*.95,-2.0,-.05),(.93,10.5,.1),fl[(i*7)%3],.015,seg=1)
    r1,r2,r3=mat('rug','#ef7a5b',.95),mat('rug2','#ffd9a8',.95),mat('rug3','#e8654f',.95)
    for r,z,m in((2.75,.06,r1),(2.3,.075,r2),(2.05,.085,r3)):lathe([(.01,0),(r,0),(r+.03,z*.5),(r,z),(.01,z)],m,(-.75,-.75,0),96)
    detail('wall',(1.3,)*3,.35,.03,.13,None,None,6);detail('panel',(5,5,1.2),.25,.015,.14);detail('trim',(6,6,2),.25,.012,.14)
    for f in('f1','f2','f3'):detail(f,(3.5,.55,3),.4,.02,.26,.36,None,7)
    for f in('rug','rug2','rug3'):detail(f,(42,)*3,.8,.018,.16,None,None,4,None,None,.5)
def closet(h):
    b=mat('cb','#2f5b94',.5);i=mat('ci','#e9b26c',.6);k=mat('ck','#c9803f',.45);g=mat('cg','#ffc14d',.28,.6);x0,x1=CX-CW/2,CX+CW/2;t=.13;yf=CY-CD/2
    box((CX,CY+CD/2-.05,CH/2+.18),(CW,.1,CH-.1),i,.01);box((x0+t/2,CY,CH/2+.18),(t,CD,CH-.1),b,.04);box((x1-t/2,CY,CH/2+.18),(t,CD,CH-.1),b,.04)
    box((CX,CY,.24),(CW+.1,CD+.08,.22),b,.05);box((CX,CY,CH+.16),(CW+.22,CD+.2,.2),k,.07);box((CX,CY-.02,CH+.32),(CW-.1,CD,.14),b,.05)
    for s in(-1,1):
        for y in(yf+.12,CY+CD/2-.12):ball((CX+s*(CW/2-.12),y,.07),.13,g)
        box((CX+s*(CW/2-t-.012),CY+.02,CH/2+.2),(.025,CD-.12,CH-.3),i,.005)
    # дверцы открыты наружу
    for s,a in((-1,-112),(1,118)):
        e=bpy.data.objects.new('door',None);link(e);w=CW/2-.03;c=-s*w/2;L=[box((c,-.05,CH/2+.2),(w,.1,CH-.22),b,.04)]
        for z,hh in((1.33,1.75),(3.5,2.05)):L.append(box((c,.012,z),(w-.36,.05,hh),k,.03));L.append(box((c,.03,z),(w-.52,.05,hh-.16),i,.03))
        for z in(1.33,3.5):L.append(box((c,-.112,z),(w-.4,.04,1.75 if z<2 else 2.05),mat('cb2','#386aaa',.5),.04))
        L.append(ball((-s*(w-.13),-.17,2.45),.085,g));L.append(ball((-s*(w-.13),.09,2.45),.085,g))
        for o in L:o.parent=e
        e.location=(CX+s*(CW/2-.02),yf,0);e.rotation_euler=(0,0,R(a))
    zb=1.35;box((CX,CY+.02,zb),(CW-2*t,CD-.12,.09),k,.02);zt=4.12;box((CX,CY+.02,zt+.22),(CW-2*t,CD-.12,.08),k,.02)           # полки снизу и сверху
    tube([(x0+t,CY-.05,zt-.02),(x1-t,CY-.05,zt-.02)],.045,g,bez=False)
    hook=mat('hk','#ffe2b0',.3,.5)
    # вещи висят боком, одна за другой
    V_=wear.ITEMS;dz=1.92
    for x,yaw,f,col in((-.98,-66,hd.bomber,{'hbomb':'#f2a51c','hsleeve':'#fff0d2','hrib':'#c97a10'}),(-.32,-70,V_['m23'][1],{}),(.30,-68,V_['vest'][1],{}),(.95,-72,hd.bomber,{'hbomb':'#27408f','hsleeve':'#f07a4a','hrib':'#1b2d6b'})):
        e=hang(h,f,CX+x,yaw,col,dz);S=.98;e.scale=(S,)*3
        tube([(CX+x,CY-.05,dz+1.83),(CX+x,CY-.05,zt+.02),(CX+x+.03,CY+.02,zt+.07),(CX+x,CY-.12,zt+.05)],.02,hook);c_,s_=math.cos(R(yaw)),math.sin(R(yaw))
        tube([(CX+x-.36*c_,CY-.05-.36*s_,dz+1.68),(CX+x,CY-.05,dz+1.86),(CX+x+.36*c_,CY-.05+.36*s_,dz+1.68)],.03,k,bez=False)
    # на полке рюкзак и стопка вещей, внизу обувь и коробка
    top=wear.slot(h,'top');hang(h,lambda h:wear2.green(h,top),CX-.66,196,{},zb-1.09,.62)
    q=random.Random(3)
    for j,c in enumerate(('#35b7a6','#fff0d2','#e2674f','#5a6fe0')):hd.cloth('fold%d'%j,c,.9,70,.5,.10,.5);box((CX+.62+q.uniform(-.03,.03),CY-.08,zb+.14+j*.175),(1.02,.8,.17),bpy.data.materials['fold%d'%j],.075,(0,0,R(q.uniform(-3,3))),6)
    e=hang(h,hd.keds,CX-.72,-24,{'kblue':'#1fa67a','hkblue':'#1fa67a'},.36);e.scale=(.82,)*3
    c1,c2,c3=mat('bx','#f6c14a',.7),mat('bx2','#e2674f',.7),mat('bx3','#35b7a6',.7)
    box((CX+.70,CY-.05,.66),(1.0,.8,.6),c2,.04);box((CX+.70,CY-.05,.97),(1.06,.86,.12),c1,.03);box((CX+.70,CY-.47,.64),(.34,.03,.2),mat('lbl','#fff3dc',.7),.01)
    for n,a in dict(cb=((5,5,.8),.35,.015,.20,.42,None,6,None,(.35,.55,.85)),cb2=((5,5,.8),.35,.015,.20,.42),ci=((7,7,.7),.35,.014,.24,.55,None,7),ck=((8,1.2,8),.4,.015,.26,.42,None,7,None,(.95,.68,.38)),cg=((14,)*3,.2,.005,.16),bx=((12,)*3,.3,.008,.14),bx2=((12,)*3,.3,.008,.14)).items():detail(n,*a[:7],*( [None] if len(a)>7 else [] ),*( ['#%02x%02x%02x'%tuple(int(255*v) for v in a[8])] if len(a)>8 else [] ))
    point((CX-.6,yf+.05,3.7),26,'#ffe0b4',.25);point((CX+.7,yf+.05,3.7),26,'#ffe0b4',.25);point((CX,yf+.05,2.5),16,'#ffe0b4',.2);point((CX,yf+.15,1.15),14,'#ffd59a',.15)
def plant(x,y,s=1):
    p=mat('pot','#f4efe6',.35,coat=.3);g=mat('leaf','#2fae6b',.45,coat=.2);g2=mat('leaf2','#5ccb63',.45,coat=.2);lathe([(.3*s,0),(.42*s,.75*s),(.47*s,.78*s),(.47*s,.88*s),(.38*s,.88*s),(.36*s,.7*s)],p,(x,y,0),48);q=random.Random(4)
    for i in range(11):
        a=i*2.4;L=q.uniform(1.0,1.6)*s;t=q.uniform(.25,.85);d=V((math.cos(a)*math.sin(t),math.sin(a)*math.sin(t),math.cos(t)));o=ball((0,0,0),.5,g if i%2 else g2,(.3*s,.05*s,L),seg=28);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');o.location=V((x,y,.8*s))+d*L*.5
    detail('pot',(9,)*3,.25,.01,.10);detail('leaf',(4,4,14),.35,.02,.22);detail('leaf2',(4,4,14),.35,.02,.22)
def lights():
    area((-4.2,-7,6.6),(-.6,-.4,1.9),620,1.7,'#ffe9d2');area((5,-7.5,3.2),(.4,0,1.8),190,4,'#b9b4ff')
    for a in(area((-4.4,1.4,5.0),(-.9,-.6,1.7),330,1.6,'#ff9c78'),area((1.0,.4,5.6),(-.9,-.8,2.6),150,1.2,'#ffd9a0')):a.visible_glossy=False
def pose(h,i):
    b=math.sin(2*math.pi*i/N);c=math.sin(2*math.pi*i/N+1)
    h.pose(loc=(-1.28,-1.42,.085),yaw=14,hip=(0,0,1.13+.014*b),torso=(-1+.8*b,2,0),head=(-1+1.6*b,3+2*c,4),hands=((.98,-.30,1.42+.02*b),(-.80,-.06,1.10+.02*b)),elbow=((1,.4,-.4),(-1,.35,-.2)),feet=((.39,0,.383),(-.39,0,.383)),footr=((0,0,8),(0,0,-8)),key=16*math.sin(2*math.pi*i/N),face='smile')
def main(frames,q,pc):
    s=setup(W,H,q,world='#8c7ad6',strength=.42);s.render.resolution_percentage=pc;s.render.use_persistent_data=True;s.cycles.adaptive_threshold=.02;s.cycles.max_bounces=6;hd.fabrics();I=s.render.image_settings;I.compression=15
    if os.environ.get('EXT')=='.webp':I.file_format='WEBP';I.quality=98;I.color_mode='RGBA'
    h=Hero()
    from mathutils import Matrix;h.rig.matrix_world=Matrix.Identity(4);h.rig.data.pose_position='REST';bpy.context.view_layer.update();closet(h);h.rig.data.pose_position='POSE';room();plant(-3.55,1.55,1.0);lights();camera((.2,-13.2,3.3),(.2,0,2.27),61)
    L=None
    if '--draft' not in A:L=Layers(h,full=True,W=W*pc//100,H=H*pc//100)
    hd.skin(h)
    for i in frames:
        pose(h,i)
        if not L:s.render.filepath=os.environ['O']+f'draft{i:02d}.png';bpy.ops.render.render(write_still=True);continue
        if os.environ.get('TRUTH'):L.truth(f'truth{i:02d}',os.environ['TRUTH'].split(','));continue
        L.go(f'stand{i:02d}');print('OK',i,flush=True)
if __name__=='__main__':
    a,b=map(int,A[1].split('-'));main(range(a,b+1),int(A[2]) if len(A)>2 else 96,int(A[3]) if len(A)>3 else 100)
