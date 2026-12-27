# Главный экран: комната героя у окна. room: сидит на сундуке и машет. call: стоит с телефоном, экран подключения.
# Кадр один, герой и вещи слоями, как в closet.py, поэтому снимается и без видеокарты.
# O=папка/ EXT=.webp python home.py room|call [сэмплы] [процент размера]. Фон: WEAR= , слои: BG=0. Потом make.py room|call. --draft: один кадр целиком
import sys,os;sys.path.insert(0,'.');A=sys.argv[:]
from lib import *
import hd,wear,wear2
from layers3 import Layers
wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star))
D={'__name__':'x'};exec(compile(open('./sea8.py',encoding='utf-8').read().split('\ndef main(')[0],'d','exec'),D);detail=D['detail'];sys.argv=A
W,H=2160,1584;WY=2.6         # WY: где стена
SPOT=dict(room=(.25,.70,.12,.45),call=(.33,.63,.12,.32))         # где герой касается сцены: слева, справа, снизу, сверху
def grad(name,stops,z0,z1,e=1):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');em=n.new('ShaderNodeEmission');g=n.new('ShaderNodeNewGeometry');s=n.new('ShaderNodeSeparateXYZ');l.new(g.outputs['Position'],s.inputs[0]);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=z0;r.inputs[2].default_value=z1;l.new(s.outputs[2],r.inputs[0]);c=n.new('ShaderNodeValToRGB')
    el=c.color_ramp.elements
    while len(el)<len(stops):el.new(.5)
    for q,(p,h) in zip(el,stops):q.position=p;q.color=srgb(h)
    l.new(r.outputs[0],c.inputs[0]);l.new(c.outputs[0],em.inputs[0]);em.inputs[1].default_value=e;l.new(em.outputs[0],o.inputs[0]);return m
def room(kind='home'):
    wall=mat('wall','#5c4ba6',.8);tr=mat('trim','#2a2252',.5);fl=[mat('f1','#8a5566',.42),mat('f2','#7d4c60',.42),mat('f3','#955f6b',.42)]
    # окно: проём слева
    x0,x1,z0,z1=-5.2,.9,.75,7.2
    plate([[(-9,0),(9,0),(9,10),(-9,10)],[(x0,z0),(x1,z0),(x1,z1),(x0,z1)]],.4,wall,(0,WY+.2,0),.01)
    for x in(x0,x0+(x1-x0)/3,x0+2*(x1-x0)/3,x1):box((x,WY-.02,(z0+z1)/2),(.16,.3,z1-z0),tr,.04)
    for z in(z0,z0+2.15,z0+4.3,z1):box(((x0+x1)/2,WY-.02,z),(x1-x0,.26,.13),tr,.04)
    box(((x0+x1)/2,WY-.25,z0-.08),(x1-x0+.5,.8,.18),mat('sill','#5b4a96',.45),.05)
    mesh('sky',[(-14,WY+9,-3),(12,WY+9,-3),(12,WY+9,12),(-14,WY+9,12)],[(0,1,2,3)],grad('sky',[(0,'#ffb36b'),(.25,'#ff9a76'),(.55,'#e8769f'),(1,'#7a5bc0')],0,9,1.0))
    q=random.Random(5)
    for lay,(y,c) in enumerate(((WY+8,'#d4709b'),(WY+6.2,'#8a4f96'))):
        m=grad('b%d'%lay,[(0,c),(1,c)],0,1,.95);x=-13
        while x<10:
            w=q.uniform(.7,1.4);h=q.uniform(1.6,4.4)-(lay*.9);box((x,y,h/2-.4),(w,.4,h+.8),m,0);x+=w*q.uniform(1.0,1.35)
    for i in range(-9,10):box((i*.95,-1.5,-.05),(.93,9.5,.1),fl[(i*7)%3],.015,seg=1)
    box((0,WY-.03,.16),(18,.12,.34),tr,.04)
    # ковёр
    lathe([(0.01,0),(2.4,0),(2.45,.03),(2.4,.06),(0.01,.06)],mat('rug','#ef7a5b',.95),(0,-.4,.0),72);lathe([(0.01,0),(1.95,0),(1.95,.075),(0.01,.075)],mat('rug2','#ffd9a8',.95),(0,-.4,0),72);lathe([(0.01,0),(1.72,0),(1.72,.085),(0.01,.085)],mat('rug3','#e8654f',.95),(0,-.4,0),72)
    # лампа
    lm=mat('lamp','#1c2350',.25,coat=.6);LX=1.72;tube([(LX,.6,9),(LX,.6,5.35)],.035,lm,bez=False);lathe([(.12,.62),(.16,.45),(.55,.28),(.8,0),(.76,0),(.5,.24),(.05,.36)],lm,(LX,.6,4.7),48);ball((LX,.6,4.72),.2,mat('bulb','#ffd98a',.3,emit=6));point((LX,.3,4.45),260,'#ffc27a',.25)
def plant(x,y,s=1):
    p=mat('pot','#f4efe6',.35,coat=.5);g=mat('leaf','#2fae6b',.4,coat=.3);g2=mat('leaf2','#5ccb63',.4,coat=.3);lathe([(.3*s,0),(.42*s,.75*s),(.47*s,.78*s),(.47*s,.88*s),(.38*s,.88*s),(.36*s,.7*s)],p,(x,y,0),40)
    q=random.Random(4)
    for i in range(11):
        a=i*2.4;L=q.uniform(1.0,1.6)*s;tilt=q.uniform(.25,.85);d=V((math.cos(a)*math.sin(tilt),math.sin(a)*math.sin(tilt),math.cos(tilt)))
        o=ball((0,0,0),.5,g if i%2 else g2,(.3*s,.05*s,L),seg=24);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');o.location=V((x,y,.8*s))+d*L*.5
def board(x,y,z=0,lean=-10,roll=8):
    d=mat('deck','#ff7a2f',.3,coat=.6);w=mat('wheel','#fff2dc',.4);t=mat('truck','#aeb4cc',.3,.8);e=bpy.data.objects.new('e',None);link(e)
    pts=[(-.36+0.0,.36)]+[];n=14;pr=[(.36*math.cos(math.pi*i/n),2.05+.36*math.sin(math.pi*i/n)) for i in range(n+1)]+[(.36*math.cos(math.pi+math.pi*i/n),.36+.36*math.sin(math.pi+math.pi*i/n)) for i in range(n+1)]
    L=[plate([pr],.05,d,(0,0,0),.03)]
    for zz in(.55,1.85):
        L.append(box((0,-.1,zz),(.5,.1,.12),t,.03))
        for sx in(-.27,.27):L.append(lathe([(.1,-.06),(.12,-.04),(.12,.04),(.1,.06)],w,(sx,-.16,zz),24,(0,R(90),0)))
    c=bpy.data.materials.get('stripe') or mat('stripe','#fff2dc',.5)
    for sx in(-.08,.09):L.append(tube([(sx-.07,-.06,1.08),(sx+.07,-.06,1.32)],.035,c,bez=False))
    for o in L:o.parent=e
    e.location=(x,y,z);e.rotation_euler=(R(lean),R(roll),0);return e
def trunk(x,y,w=2.7,d=1.35,h=1.12):
    b=mat('tb','#31507d',.55);k=mat('tk','#c9803f',.45,coat=.3);g=mat('tg','#ffc14d',.3,.6)
    box((x,y,h*.36),(w,d,h*.72),b,.05);box((x,y,h*.86),(w+.06,d+.06,h*.28),b,.1)
    for sx in(-w/2+.16,0,w/2-.16):box((x+sx,y,h*.36),(.24,d+.08,h*.73),k,.04);box((x+sx,y,h*.86),(.24,d+.14,h*.3),k,.08)
    box((x,y,h*.72),(w+.1,d+.1,.07),k,.03);box((x,y-d/2-.08,h*.7),(.34,.1,.36),g,.05);ball((x,y-d/2-.14,h*.66),.055,b)
    for sx in(-1,1):
        for zz in(.12,h-.1):
            for sy in(-1,1):ball((x+sx*(w/2),y+sy*d/2,zz),.12,g)
def plane(p,rot,s=1):
    m=mat('paper','#ffffff',.6,emit=.12);o=mesh('plane',[(0,-.75,0),(-.42,.4,.1),(-.05,.4,.06),(0,.4,-.2),(.05,.4,.06),(.42,.4,.1)],[(0,1,2),(0,2,3),(0,3,4),(0,4,5)],m,p);o.rotation_euler=[R(v) for v in rot];o.scale=(s,)*3;sm=o.modifiers.new('s','SOLIDIFY');sm.thickness=.015;return o
def lights(cam_y=-9):
    area((-3.2,-6.5,6.5),(0,-.2,1.8),520,2.0,'#ffe9d2');area((4.5,-7,3),(0,0,1.8),170,4,'#b9b4ff')
    a=area((-3.4,2.0,5.2),(.2,-.6,1.4),420,1.8,'#ff9c78');a.visible_glossy=False;a=area((3.2,1.8,3.4),(.2,-.5,2),230,1.2,'#9fb4ff');a.visible_glossy=False
def rack(x,y):
    w=mat('rk','#d98a48',.5);tube([(x-.85,y,0),(x-.7,y,3.1)],.05,w,bez=False);tube([(x+.95,y,0),(x+.8,y,3.1)],.05,w,bez=False);tube([(x-.95,y,3.0),(x+1.05,y,3.0)],.05,w,bez=False)
    cs=['#ff8a3a','#35c3b1','#fff0d2','#5a6fe0']
    for i,c in enumerate(cs):
        xx=x-.5+i*.36;m=mat('cl%d'%i,c,.8);box((xx,y-.05,2.05),(.2,.95,1.35),m,.1,(0,0,R(8)));box((xx,y-.62,2.2),(.19,.3,1.0),m,.09,(R(14),0,0));tube([(xx,y,2.7),(xx,y,2.95),(xx+.02,y+.06,3.06)],.018,bpy.data.materials['lamp'])
    box((x+.05,y,.28),(1.9,.6,.08),w,.03);box((x-.35,y-.02,.5),(.7,.5,.36),mat('bx','#f6c14a',.6),.04);box((x+.42,y-.02,.46),(.6,.5,.28),mat('bx2','#e2674f',.6),.04)
def fabric():
    """мелкая фактура, чтобы дерево, стены и ковёр не казались пластиком"""
    for n,a in dict(wall=((1.3,)*3,.3,.02,.10,None,None,6),trim=((6,6,2),.25,.012,.14),sill=((8,1.2,8),.3,.01,.16),rug=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),rug2=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),rug3=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),tb=((5,5,.8),.35,.015,.20,.42),tk=((8,1.2,8),.4,.015,.26,.42),pot=((9,)*3,.25,.01,.10),leaf=((4,4,14),.35,.02,.22),leaf2=((4,4,14),.35,.02,.22),rk=((8,1.2,8),.4,.015,.24)).items():
        if bpy.data.materials.get(n):detail(n,*a)
    for f in('f1','f2','f3'):detail(f,(3.5,.55,3),.4,.02,.26,.36,None,7)
def main(k,q,pc):
    s=setup(W,H,q,world='#8c7ad6',strength=.42);s.render.resolution_percentage=pc;s.render.use_persistent_data=True;s.cycles.adaptive_threshold=.02;s.cycles.max_bounces=6;hd.fabrics();I=s.render.image_settings;I.compression=15
    if os.environ.get('EXT')=='.webp':I.file_format='WEBP';I.quality=98;I.color_mode='RGBA'
    h=Hero();room();plant(-1.85,.75,.95)
    if k=='room':
        trunk(0,.1);board(1.95,1.9,.1);plane((1.5,-.95,2.95),(-24,0,38),.95);C=((.2,-12.5,3.3),(.1,0,2.5),44)
        P=dict(loc=(0,-.35,0),yaw=10,hip=(0,0,1.33),torso=(-4,4,0),head=(-3,7,4),hands=((1.12,-.28,2.35),(-.72,.12,1.22)),elbow=((.8,.2,-.5),(-.6,.6,0)),feet=((.34,-.52,.98),(-.32,-.6,.86)),footr=((-14,0,12),(4,0,-12)),knee=((.15,-1,.6),(-.15,-1,.6)),key=18)
    else:
        rack(2.05,1.55);C=((.2,-12.5,3.1),(.08,0,2.33),44)
        box((1.42,-1.1,2.12),(.46,.07,.86),mat('ph','#171a3a',.2,coat=.8),.03,(R(-8),0,R(14)));box((1.415,-1.142,2.12),(.39,.02,.77),mat('ps','#c8f31d',.4,emit=.5),.02,(R(-8),0,R(14)))
        P=dict(loc=(0,-.5,.09),yaw=9,torso=(0,2,0),head=(0,4,0),key=8,hands=((1.12,-.45,1.75),(-.62,-.12,1.16)),elbow=((.3,.6,-1),(-1,.25,0)),feet=((.36,0,.383),(-.36,0,.383)))
    fabric();lights();camera(*C);L=None
    if '--draft' not in A:L=Layers(h,full=True,W=W*pc//100,H=H*pc//100)
    hd.skin(h);h.pose(face='happy',**P);hd.mouth(h);bpy.context.view_layer.update()
    if os.environ.get('CLEAN'):        # тот же фон совсем без героя: из него берём цвет там, где герой упирается в сундук или ковёр и тень чёрная
        for o in bpy.context.scene.objects:
            if o in h.parts or o in h.extra:o.hide_render=True
        for o in L.new:o.hide_render=True
        L.border(SPOT[k]);L.shot('clean');return
    if not L:s.render.filepath=os.environ['O']+f'draft-{k}.png';bpy.ops.render.render(write_still=True)
    elif os.environ.get('TRUTH'):L.truth('truth-'+os.environ['TRUTH'],os.environ['TRUTH'].split(','))
    else:L.go('hero00')
if __name__=='__main__':main(A[1],int(A[2]) if len(A)>2 else 96,int(A[3]) if len(A)>3 and A[3][0]!='-' else 100)
