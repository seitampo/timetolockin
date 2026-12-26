import sys;sys.path.insert(0,'.')
from lib import *
P=5.2;WY=3.4
def window(x,moon,gold):
    w=2.9;h=5.35;z0=1.55;a=[(p[0],p[1]) for p in arch(x-w/2,w,h-z0,28)];tr=bpy.data.materials['trim']
    tube([(p[0],WY-.22,p[1]+z0) for p in a],.15,tr,closed=True,bez=False);box((x,WY-.35,z0-.06),(w+.5,.5,.2),tr,.07)
    if moon:ball((x+.35,WY+2.2,4.3),.62,mat('moon','#e9e2c4',.6,emit=.55))
def sky_night():
    m=bpy.data.materials.new('ns');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeEmission');g=n.new('ShaderNodeNewGeometry');s=n.new('ShaderNodeSeparateXYZ');l.new(g.outputs['Position'],s.inputs[0]);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.5;r.inputs[2].default_value=6;l.new(s.outputs[2],r.inputs[0]);c=n.new('ShaderNodeValToRGB');c.color_ramp.elements[0].color=srgb('#36589c');c.color_ramp.elements[1].color=srgb('#1a2560');l.new(r.outputs[0],c.inputs[0]);l.new(c.outputs[0],e.inputs[0]);e.inputs[1].default_value=.8;l.new(e.outputs[0],o.inputs[0])
    mesh('ns',[(-30,WY+3,-1),(40,WY+3,-1),(40,WY+3,9),(-30,WY+3,9)],[(0,1,2,3)],m)
def hall(cam=0,skip=None):
    wall=mat('wall','#4b4893',.75);tr=mat('trim','#6562ab',.6);gold=mat('gold','#d9a044',.3,.8);sky_night();N=range(-2,4)
    holes=[[(p[0],p[1]+1.55) for p in arch(i*P-1.45-cam,2.9,3.8,28)] for i in N if i!=skip]
    if skip is not None:holes.append([(p[0],max(p[1],.03)) for p in arch(skip*P-1.35-cam,2.7,4.6,28)])
    plate([[(-16,0),(26,0),(26,9),(-16,9)]]+holes,.5,wall,(0,WY+.05,0),.02)
    for i in N:
        x=i*P-cam;c=x+P/2
        if i!=skip:box((x,WY+.1,.7),(P,.2,1.6),wall,0)
        if i!=skip:window(x,i==(1 if cam>5 else 0) or i==3 and cam<5,gold)
        box((c,WY-.38,3.2),(.95,.45,6.4),tr,.1);box((c,WY-.42,.35),(1.25,.65,.7),tr,.1);box((c,WY-.44,4.95),(1.12,.6,.12),gold,.04)
    box((4,WY-.3,.2),(46,.3,.4),tr,.06)
    tl=[mat('t1','#5d5a9c',.16,coat=.2),mat('t2','#45427f',.16,coat=.2)]
    for i in range(-9,11):
        for j in range(-7,3):box((i*1.7-(cam%3.4)+.85,j*1.7+.2,-.05),(1.69,1.69,.1),tl[(i+j)%2],.012,seg=1)
def fan(x,y,z,g,s=1):
    for k in range(-3,4):
        a=R(k*26);tube([(x,y,z),(x+math.sin(a)*.34*s,y,z+math.cos(a)*.34*s)],.022*s,g,bez=False)
    tube([(x+math.sin(R(t))*.36*s,y,z+math.cos(R(t))*.36*s) for t in range(-80,81,10)],.028*s,g);tube([(x-.36*s,y,z),(x+.36*s,y,z)],.028*s,g,bez=False)
def plinth(x,y=.5,h=2.05,w=1.75,d=1.3):
    m=bpy.data.materials.get('marble') or mat('marble','#cfc3bd',.5);g=bpy.data.materials['gold'];t=bpy.data.materials.get('teal') or mat('teal','#1f9f9a',.35,coat=.4)
    box((x,y,.14),(w+.4,d+.4,.28),m,.08);box((x,y,.33),(w+.2,d+.2,.12),m,.05);box((x,y,h/2+.1),(w,d,h-.4),m,.07);box((x,y,h-.23),(w+.16,d+.16,.1),m,.04);box((x,y,h-.09),(w+.38,d+.38,.22),m,.09)
    fan(x,y-d/2-.02,h*.42,g,1.25)
def rope(x0,x1,y=-.55):
    g=bpy.data.materials['gold'];r=mat('velvet','#d3204a',.7)
    for x in(x0,x1):lathe([(.3,0),(.3,.05),(.2,.1),(.05,.16),(.05,1.1),(.09,1.13),(.09,1.2),(.05,1.23)],g,(x,y,.03),28);ball((x,y,1.33),.12,g)
    tube([(x0+(x1-x0)*i/8,y,1.16-.42*math.sin(math.pi*i/8)) for i in range(9)],.075,r)
def vase(x,y,z):
    c=mat('clay','#2f8fe0',.15,coat=.8);k=mat('cb','#fff4e0',.3);g=bpy.data.materials['gold'];lathe([(.2,0),(.26,.05),(.2,.12),(.38,.45),(.52,.85),(.5,1.15),(.3,1.42),(.2,1.55),(.21,1.72),(.33,1.82),(.3,1.84),(.17,1.72)],c,(x,y,z),sub=2)
    for zz,r in((.62,.468),(1.18,.485),(.1,.24),(1.8,.31)):lathe([(r,-.05),(r+.02,-.03),(r+.02,.03),(r,.05)],g,(x,y,z+zz))
    for i in range(12):a=2*math.pi*i/12;ball((x+.52*math.cos(a),y+.52*math.sin(a),z+.92),.085,k,(1,1,1.4))
    for sg in(-1,1):tube([(x+sg*.2,y,z+1.62),(x+sg*.55,y,z+1.6),(x+sg*.6,y,z+1.3),(x+sg*.47,y,z+1.1)],.055,g)
def cctv(p,to,on=True):
    w=mat('cam','#c9c6dc',.25,coat=.6);k=mat('camk','#20204a',.2,coat=.6);r=mat('red','#ff3b2a',.2,emit=7 if on else .25);g=bpy.data.materials['gold'];p=V(p);d=(V(to)-p).normalized();q=d.to_track_quat('Y','Z')
    def at(o,off):o.rotation_mode='QUATERNION';o.rotation_quaternion=q@o.rotation_euler.to_quaternion();o.location=p+q@V(off)
    at(box((0,0,0),(.95,1.35,.85),w,.28,seg=6),(0,-.1,0));at(box((0,0,0),(1.05,.2,.95),mat('camt','#1f9f9a',.3,coat=.5),.1,seg=4),(0,-.35,0))
    at(lathe([(.36,0),(.42,.05),(.42,.22),(.34,.26),(.32,.12)],g,(0,0,0),40,(R(-90),0,0)),(0,.5,0));at(ball((0,0,0),.33,k,(1,.4,1)),(0,.6,0));at(ball((0,0,0),.17,r,(1,.5,1)),(0,.7,0))
    e=V((p.x+.35,WY-.2,p.z+.1));tube([p+q@V((0,-.5,-.1)),(p+e)/2+V((.2,0,-.15)),e],.11,g);lathe([(.38,0),(.38,.1),(.28,.16)],w,e,32,(R(90),0,0));return p+q@V((0,.75,0))
def beam(a,b,r,e=900,s=.7):
    a,b=V(a),V(b);d=b-a;ang=math.degrees(2*math.atan(r/d.length));cone(a,b,r,'#ffc93a',s);spot(a,b,e,ang*1.0,'#ffc84a',.1,.02);q=random.Random(2);m=mat('dust','#fff3c0',.5,emit=2.5)
    for i in range(12):
        t=q.uniform(.15,.95);u=q.uniform(-.7,.7)*r*t;v=q.uniform(-.7,.7)*r*t;o=ball(a+d*t+V((u,-.2,v)),q.uniform(.012,.032),m,seg=8);o.visible_shadow=False
RIM=[]
def lights(x=0):
    RIM.clear()
    area((x-4.5,-7,8.5),(x-.5,-.3,1.2),680,1.8,'#fff0de');area((x+7,-8,4),(x+1,0,1.6),150,5,'#a9b0ff')
    for dx in(-3.5,2.5):a=area((x+dx,2.4,5.8),(x+dx+1.5,-1.5,.6),300,1.6,'#9cc0ff');a.visible_glossy=False;RIM.append(a)
def gem(x,y,z,s):
    ms=[mat(f'gem{i}',c,.04,emit=e,coat=1) for i,(c,e) in enumerate((('#19b9c8',.35),('#46e0dc',.45),('#9bfff2',.6),('#1192b8',.3),('#dcfffb',.8)))];n=8
    top=[(.55*math.cos(2*math.pi*(i+.5)/n),.55*math.sin(2*math.pi*(i+.5)/n),.42) for i in range(n)];mid=[(math.cos(2*math.pi*i/n),math.sin(2*math.pi*i/n),0) for i in range(n)];v=top+mid+[(0,0,-1.05)]
    f=[tuple(range(n))]+[(i,n+i,n+(i+1)%n) for i in range(n)]+[(i,n+(i+1)%n,(i+1)%n) for i in range(n)]+[(n+i,2*n,n+(i+1)%n) for i in range(n)];o=mesh('gem',v,f,ms[0],(x,y,z));[o.data.materials.append(q) for q in ms[1:]];rnd=random.Random(3)
    for i,p in enumerate(o.data.polygons):p.material_index=4 if i==0 else (i*3+i//8)%4
    b=o.modifiers.new('b','BEVEL');b.width=.025;b.segments=2;b.material=4;o.scale=(s,)*3;o.rotation_euler=(R(-4),R(9),R(10));point((x,y-1.7*s,z+.2),110,'#5cf0e0',.6)
    sp=mat('spark','#ffffff',.3,emit=6)
    for a,b_,k in((x-.45*s,z+.62*s,.3),(x+.95*s,z+.62*s,.42),(x+.3*s,z-.55*s,.24)):
        for ro in(0,90):
            l_=ball((a,y-1.1*s,b_),k,sp,(.07,.07,1),(0,R(ro),0),16);l_.visible_shadow=False
CROUCH=dict(hip=(0,.12,.56),torso=(22,0,0),head=(-4,0,0),hands=((.42,-.52,.9),(-.42,-.52,.9)),feet=((.44,0,.383),(-.44,0,.383)),knee=((.7,-1,.2),(-.7,-1,.2)))
def statue(h,x,y,z):
    st=mat('stone','#c9bfc0',.6);h.pose(loc=(x-.1,y,z-.02),yaw=14,scale=.74,face='calm',torso=(6,10,0),head=(0,12,0),hip=(-.05,0,1.2),hands=((1.25,-.1,1.95),(-1.2,-.1,2.25)),elbow=((0,.6,-.6),(0,.6,-.6)),feet=((.16,0,.383),(-1.05,.5,1.2)),footr=((0,0,0),(40,40,0)),knee=((.2,-1,0),(-.6,-1,-.6)));h.stone(st,mat('carve','#8a6a62',.8))
def frame(k,q=48,res=(1280,720)):
    setup(*res,samples=q,world='#8f8cf0',strength=.27);cam=[.8,.8,.8,2.6,2.6,6.1][k-1];hall(cam,2 if k==6 else None);lights();h=Hero();H=2.25;C=(4.9,.9,5.0);Y=.5
    if k<=3:
        plinth(-2.9,h=H);statue(h,2.0,Y,H);plinth(2.0,h=H);None
        if k==1:h.pose(loc=(-2.9,Y+1.25,0),yaw=20,face='sly',hip=(0,0,1.18),torso=(0,-3,0),head=(3,3,0),hands=((.8,-.5,1.35),(-.8,-.1,1.1)))
        else:h.pose(loc=(-2.9,Y+1.2,0),yaw=8,face='strain' if k==3 else 'oh',key=0 if k==2 else 25,**(CROUCH if k==3 else {**CROUCH,'hip':(0,.04,1.02),'torso':(6,0,0)}))
        to=[(4.4,-1.9,0),(.5,-1.9,0),(-2.95,Y+.9,2.95)][k-1];p=cctv(C,to);d=V(to)-p;beam(p,p+d*(1.0 if k<3 else 1.3),1.15 if k==1 else 1.35 if k==2 else 1.5,5200)
    if k==4:
        plinth(-4.7,h=H);statue(h,2.6,Y,H);plinth(2.6,h=H);None
        h.pose(loc=(-1.0,-1.65,.12),yaw=58,face='sly',hip=(0,-.05,1.16),torso=(16,0,4),head=(4,0,-22),hands=((.5,-.62,1.5),(-.72,.5,1.35)),elbow=((.6,.8,-.6),(-.5,.6,-.4)),feet=((.2,.72,.72),(-.22,-.62,.5)),footr=((48,0,0),(-16,0,0)),knee=((.1,-1,0),(-.1,-1,0)),key=50)
        cctv(C,(8.4,-2,2),False);pf=mat('puff','#ffffff',.9,emit=.15)
        for a,b,r in((-2.4,.22,.22),(-2.75,.3,.3),(-3.15,.24,.24),(-2.75,.6,.16),(-3.5,.18,.15)):ball((a,-1.6,b+.05),r,pf)
    if k==5:
        plinth(-1.9,h=H);plinth(3.1,h=H);vase(3.1,Y,H);None
        h.pose(loc=(-.2,.1,0),yaw=42,face='strain',hip=(-.1,.3,.8),torso=(48,0,0),head=(26,0,0),hands=((.72,-1.05,1.0),(-.2,-1.0,.9)),elbow=((.6,.4,.3),(-.6,.4,.3)),knee=((.5,-1,0),(-.5,-1,0)));cctv(C,(8.4,-2,2),False)
    if k==6:
        g=bpy.data.materials['gold'];X=2*P-cam
        box((X,WY+.9,2.3),(3.4,.1,4.8),mat('door','#ffd48a',.5,emit=1.2),.0);tube([(p[0],WY-.3,p[1]) for p in arch(X-1.35,2.7,4.6,28)[1:]]+[(X-1.35,WY-.3,0)],.15,g,bez=False);box((X,.9,.032),(2.0,4.6,.06),mat('carpet','#8c2a4a',.9),.03);area((X,WY+.4,2.6),(X-2,-3,0),420,2,'#ffcf7a')
        ex=mat('exit','#12b76a',.35,emit=.9);box((X,WY-.45,5.25),(1.9,.22,.62),ex,.1);t=bpy.data.curves.new('t','FONT');t.body='EXIT';t.size=.48;t.align_x='CENTER';t.align_y='CENTER';t.extrude=.03;t.offset=.012;o=link(bpy.data.objects.new('t',t),mat('w','#ffffff',.4,emit=2));o.location=(X,WY-.6,5.25);o.rotation_euler=(R(90),0,0)
        h.pose(loc=(-2.5,-1.7,.03),yaw=66,face='strain',hip=(0,.28,.98),torso=(26,0,0),head=(4,0,-28),hands=((.42,-.95,1.35),(-.42,-.95,1.25)),elbow=((.8,0,-.6),(-.8,0,-.6)),feet=((.3,-.35,.383),(-.3,.72,.42)),footr=((0,0,0),(10,0,0)),knee=((.1,-1,0),(-.1,-1,0)))
        gem(.25,-1.75,1.85,1.68);sw=mat('sweat','#bfeaff',.1,emit=.5)
        for a,b in((-3.45,3.75),(-3.75,3.3),(-3.8,3.95)):ball((a,-2.0,b),.085,sw,(1,1,1.6),(0,R(-30),0))
    c=bpy.data.collections.new('rim')
    for o in bpy.context.scene.collection.objects:
        if o.type in('MESH','CURVE') and not any(m and m.name.split('.')[0] in('wall','trim','t1','t2','ns','moon') for m in o.data.materials):c.objects.link(o)
    for a in RIM:a.light_linking.receiver_collection=c
    camera((2.6,-17.2,5.2),(.35,0,2.62),51);render(f'./n{k}.png',k=.3,sat=1.0)
if __name__=='__main__':
    a=sys.argv
    for k in map(int,a[1].split(',')):frame(k,int(a[2]) if len(a)>2 else 48,(640,360) if len(a)>3 else (1280,720))
