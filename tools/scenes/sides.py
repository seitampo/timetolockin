# Комната выбора режима: слева угол героя, справа спокойный зал для упражнений. Снимается вся сразу, вокруг зрителя, браузер потом поворачивает камеру (site/js/turn.js).
# python sides.py имя.webp [сэмплы] [ширина картинки]. Картинка: 190 градусов в ширину, 56 в высоту.
# python sides.py hop папка [сэмплы] [ширина] [номера через запятую]: 24 кадра, где герой подпрыгивает и машет. Снимается только его кусок картинки, REGION.
import sys;sys.path.insert(0,'.');A=sys.argv[:]
import closet
from closet import *
EYE=2.35;D=10.5;WIDE,TALL=190,56          # высота камеры, расстояние до стен, углы картинки. Стены сходятся углом прямо перед камерой
def turn(a,f):
    """f лепит сторону так, будто камера смотрит на неё прямо, потом поворачиваем всё вокруг камеры"""
    old=set(bpy.data.objects);f();bpy.context.view_layer.update();r=M.Rotation(R(a),4,'Z')
    for o in set(bpy.data.objects)-old:
        if not o.parent:o.matrix_world=r@o.matrix_world
def at(a,x,y,z=0):c,s=math.cos(R(a)),math.sin(R(a));return(c*x-s*y,s*x+c*y,z)
def glow(name,col,e=1):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.clear();o=n.new('ShaderNodeOutputMaterial');k=n.new('ShaderNodeEmission');k.inputs[0].default_value=srgb(col);k.inputs[1].default_value=e;m.node_tree.links.new(k.outputs[0],o.inputs[0]);return m
def walls(s,wall,trim,panel):          # s: с какой стороны угол комнаты
    x0,x1=(-15,D) if s>0 else (-D,15);c=(x0+x1)/2;w=x1-x0
    box((c,D+.1,5.6),(w,.2,11.4),wall,0);box((c,D-.06,2.0),(w,.2,.14),trim,.04);box((c,D-.05,.18),(w,.2,.38),trim,.04);n=int(w/1.7)
    for i in range(n):box((x0+(i+.5)*w/n,D-.04,1.1),(w/n-.2,.08,1.42),panel,.05)
def planks(s,ms):
    for i in range(18):box((s*(i*.95+.475),5,-.05),(.93,26,.1),ms[(i*7)%3],.015,seg=1)
def game():
    walls(1,mat('wall','#5f4dad',.85),mat('trim','#2c2457',.5),mat('panel','#513f9b',.7))
    for r,z,m in((3.0,.06,mat('rug','#ef7a5b',.95)),(2.5,.075,mat('rug2','#ffd9a8',.95)),(2.22,.085,mat('rug3','#e8654f',.95))):lathe([(.01,0),(r,0),(r+.03,z*.5),(r,z),(.01,z)],m,(1.4,7.3,0),96)
    # алмаз из музея на тумбе
    k=mat('ck','#c9803f',.45);b=mat('cb','#2f5b94',.5);g=mat('cg','#ffc14d',.28,.6);x,y=-3.7,8.7
    box((x,y,.14),(1.9,1.9,.28),b,.06);box((x,y,.95),(1.45,1.45,1.4),b,.05);box((x,y,1.72),(1.8,1.8,.2),k,.06);lathe([(.5,0),(.56,.04),(.5,.1),(.2,.16),(.01,.16)],g,(x,y,1.82));D_=dict(area=area,point=point);import museum3
    museum3.gem(x,y,2.98,.92)
    # картина с рыбой: рамка, море и сама рыба из рыбалки
    x,z=6.15,4.45;box((x,D-.12,z),(4.0,.24,2.9),k,.09);box((x,D-.24,z),(3.5,.06,2.4),mat('sea1','#2aa6c9',.5),.02)
    for i,c in enumerate(('#1f86b8','#17689c')):
        n=40;P=[(-1.72,-1.16)]+[(-1.72+3.44*j/n,-.42-.36*i+.10*math.sin(j*.9+i*2)) for j in range(n+1)]+[(1.72,-1.16)];plate([P],.05,mat(f'wave{i}',c,.45),(x,D-.32-.09*i,z),.01)
    import sea;sea.fish((x-.1,D-.62,z+.22),1.75,rot=-14)
    plant(8.5,9.3,1.15)
def calm():
    walls(-1,mat('wallb','#eceef0',.9),mat('trimb','#8d9ab0',.55),mat('panelb','#d3dae4',.8))
    nav=mat('navy','#1c2c50',.45);gr=mat('grey','#8b97ab',.4,.5);wh=mat('white','#f6f8fb',.45)
    # большой экран: камера видит человека точками
    x,z=-1.4,3.85;box((x,D-.14,z),(6.1,.2,3.55),nav,.07);box((x,D-.26,z),(5.8,.03,3.25),glow('scr','#101d3a',1),0);ln,jt,ac=glow('ln','#8fb4e8',1.1),glow('jt','#ffffff',1.6),glow('ac','#45b4ff',1.7);y=D-.3
    P=dict(head=(0,1.18),neck=(0,.78),sl=(-.42,.68),sr=(.42,.68),el=(-1.0,.74),er=(.62,.16),wl=(-1.58,.80),wr=(.56,-.34),hl=(-.25,-.28),hr=(.25,-.28),kl=(-.30,-.86),kr=(.30,-.86),fl=(-.32,-1.42),fr=(.32,-1.42));p=lambda k:(x-.75+P[k][0]*1.0,y,z+P[k][1]*1.0+.02)
    for a,b,m in(('sl','sr',ln),('sr','er',ln),('er','wr',ln),('sl','hl',ln),('sr','hr',ln),('hl','hr',ln),('hl','kl',ln),('kl','fl',ln),('hr','kr',ln),('kr','fr',ln),('sl','el',ac),('el','wl',ac)):tube([p(a),p(b)],.045,m,bez=False)
    for k in P:
        if k not in('head','neck'):ball((p(k)[0],y-.03,p(k)[2]),.085,jt)
    tube([(p('head')[0]+.25*math.cos(t*math.pi/16),y,p('head')[2]+.25*math.sin(t*math.pi/16)) for t in range(32)],.04,ln,closed=True,bez=False)
    # счёт повторов: шесть из восьми
    for i in range(8):box((x+1.0+(i%4)*.46,y,z+.35-(i//4)*.46),(.34,.03,.34),ac if i<6 else glow('off','#2c3f6b',1),.0)
    tube([(x+1.32,y,z-.82),(x+1.55,y,z-1.05),(x+2.05,y,z-.55)],.07,jt,bez=False)
    # коврик, стул, телефон на штативе
    box((-.3,7.3,.03),(5.4,2.3,.07),mat('mat','#2f5fae',.9),.03);box((-.3,7.3,.05),(5.0,1.95,.07),mat('mat2','#3a6fc4',.9),.03)
    cx,cy=3.2,8.5;oak=mat('oak','#c99a63',.5)
    for sx in(-.62,.62):
        for sy in(-.58,.58):box((cx+sx,cy+sy,.75 if sy<0 else 1.65),(.15,.15,1.5 if sy<0 else 3.3),oak,.03)
    box((cx,cy,1.55),(1.55,1.45,.16),oak,.06);box((cx,cy,1.68),(1.4,1.3,.14),nav,.06);[box((cx,cy+.6,zz),(1.2,.1,.3),oak,.04) for zz in(2.35,2.95)]
    tx,ty=-4.1,7.0;hz=2.35
    for a in(90,210,330):tube([(tx,ty,1.25),(tx+.85*math.cos(R(a)),ty+.85*math.sin(R(a)),.05)],.045,nav,bez=False);ball((tx+.85*math.cos(R(a)),ty+.85*math.sin(R(a)),.06),.07,gr)
    tube([(tx,ty,1.2),(tx,ty,hz-.5)],.04,gr,bez=False);ball((tx,ty,1.25),.1,nav);L=[box((0,0,0),(.62,.09,1.22),nav,.06),box((0,-.052,0),(.54,.01,1.1),glow('ph','#2a5fb8',1.2),.0),box((0,0,-.64),(.3,.2,.14),gr,.03)]
    e=bpy.data.objects.new('ph',None);link(e);e.location=(tx,ty,hz+.15);e.rotation_euler=(R(-4),0,R(-24))
    for o in L:o.parent=e
    plant(7.0,9.3,1.2)
def lights():
    def left():
        area((-4.6,1.5,7.4),(1.4,7.4,1.9),600,1.8,'#ffe9d2');area((5,2,4),(.8,7.8,2),150,4,'#b9b4ff')
        for a in(area((-2.4,9.8,6.4),(1,7.6,1.8),300,1.6,'#ff9c78'),area((3.6,9.6,6.6),(1,7.4,2.6),170,1.4,'#ffd9a0')):a.visible_glossy=False
    def right():area((6.5,2.5,8),(0,8.6,1.6),900,3.2,'#fff8ee');area((-5,1.5,5),(0,9,2),330,5,'#e6efff')
    turn(45,left);turn(-45,right)
REGION=(-44,-20,-25,18)          # кусок с героем: от и до в градусах по горизонтали, потом по вертикали
def hop(t):
    """t от 0 до 1, один круг: присел, подпрыгнул, приземлился, рука за это время качнулась дважды"""
    bump=lambda c,w:math.exp(-(((t-c+.5)%1-.5)/w)**2)
    up=.24*max(0,math.sin(math.pi*(t-.24)/.36)) if .24<t<.6 else 0;low=.13*bump(.15,.075)+.11*bump(.67,.07);w=math.sin(4*math.pi*t);b=math.sin(2*math.pi*(t-.1))
    return dict(up=up,hip=(0,0,1.13-low),torso=(-2-26*low,-3+1.5*b,0),head=(-2+20*low-10*up,-7+3*b,-4),hands=((1.25+.20*w,-.25,2.68-.16*max(0,w)-.03*max(0,-w)-low*.7+up*.15),(-.78-.45*up,-.34,1.22-low*.5+up*.7)),key=18+12*b)
def main(out,q,w,frames=None):
    h_=round(w*TALL/WIDE);s=setup(w,h_,q,world='#b9b9dc',strength=.45);s.cycles.adaptive_threshold=.02;s.cycles.max_bounces=6;hd.fabrics();h=Hero();s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=96
    turn(45,game);turn(-45,calm)
    planks(-1,[mat('f1','#94596a',.42),mat('f2','#835064',.42),mat('f3','#a0646f',.42)]);planks(1,[mat('o1','#d8bd97',.5),mat('o2','#cfb189',.5),mat('o3','#dfc7a4',.5)])
    y=D*math.sqrt(2);box((0,y-.1,5.6),(.55,.55,11.4),mat('post','#f0ead9',.6),.06)
    for n,a in dict(wall=((1.3,)*3,.35,.03,.13,None,None,6),panel=((5,5,1.2),.25,.015,.14),trim=((6,6,2),.25,.012,.14),wallb=((1.3,)*3,.3,.02,.06,None,None,6),panelb=((5,5,1.2),.2,.012,.07),trimb=((6,6,2),.2,.01,.10),rug=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),rug2=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),rug3=((42,)*3,.8,.018,.16,None,None,4,None,None,.5),
        mat=((40,)*3,.5,.012,.12),mat2=((40,)*3,.5,.012,.12),cb=((5,5,.8),.35,.015,.20,.42),ck=((8,1.2,8),.4,.015,.26,.42,None,7),oak=((8,8,1.2),.4,.015,.22,.45,None,7)).items():detail(n,*a)
    for f in('f1','f2','f3','o1','o2','o3'):detail(f,(3.5,.55,3),.4,.02,.26 if f[0]=='f' else .14,.36,None,7)
    lights();x,y,z=at(45,1.5,7.15,.085)
    def stand(up=0,hip=(0,0,1.13),torso=(-2,-3,0),head=(-2,-7,-4),hands=((1.12,-.25,2.62),(-.78,-.34,1.22)),key=18):h.pose(loc=(x,y,z+up),yaw=45+6,hip=hip,torso=torso,head=head,hands=hands,elbow=((1,.2,-.6),(-1,.5,-.1)),feet=((.42,0,.383),(-.42,0,.383)),footr=((0,0,10),(0,0,-10)),key=key,face='happy')
    stand();hd.skin(h);hd.mouth(h)
    c=bpy.data.cameras.new('c');c.type='PANO';P=c if hasattr(c,'panorama_type') else c.cycles;P.panorama_type='EQUIRECTANGULAR';P.latitude_min,P.latitude_max=R(-TALL/2),R(TALL/2);P.longitude_min,P.longitude_max=R(-WIDE/2),R(WIDE/2)
    o=link(bpy.data.objects.new('c',c));o.location=(0,0,EYE);o.rotation_euler=(R(90),0,0);s.camera=o
    if frames is None:s.render.filepath=out;bpy.ops.render.render(write_still=True);return
    r=s.render;r.use_border=r.use_crop_to_border=r.use_persistent_data=True;a,b,c_,d=REGION;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=(a+WIDE/2)/WIDE,(b+WIDE/2)/WIDE,(c_+TALL/2)/TALL,(d+TALL/2)/TALL
    for i in frames:stand(**hop(i/24));hd.mouth(h);bpy.context.view_layer.update();r.filepath=f'{out}/h{i:02d}.webp';bpy.ops.render.render(write_still=True)
if __name__=='__main__' and A[1]=='hop':main(A[2],int(A[3]),int(A[4]),[int(i) for i in A[5].split(',')] if len(A)>5 else range(24))
elif __name__=='__main__':main(A[1],int(A[2]) if len(A)>2 else 96,int(A[3]) if len(A)>3 else 4800)
