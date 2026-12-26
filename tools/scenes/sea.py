import sys;sys.path.insert(0,'.')
from lib import *
from mathutils import noise
Y0=-2.4
def wave(x,y):return .11*math.sin(x*.7+y*.5+.6)+.06*math.sin(x*1.7-y*.9)+.03*math.sin(x*3.1+y*1.7)
def hcol(n,l,cs,z0,z1):
    g=n.new('ShaderNodeNewGeometry');s=n.new('ShaderNodeSeparateXYZ');l.new(g.outputs['Position'],s.inputs[0]);m=n.new('ShaderNodeMapRange');m.inputs[1].default_value=z0;m.inputs[2].default_value=z1;l.new(s.outputs['Z'],m.inputs[0]);r=n.new('ShaderNodeValToRGB')
    while len(r.color_ramp.elements)<len(cs):r.color_ramp.elements.new(.5)
    for i,c in enumerate(cs):r.color_ramp.elements[i].position=i/(len(cs)-1);r.color_ramp.elements[i].color=srgb(c)
    l.new(m.outputs[0],r.inputs[0]);return r.outputs[0]
def shader(name,cs,z0,z1,st=1,tint=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeEmission');e.inputs[1].default_value=st;l.new(hcol(n,l,cs,z0,z1),e.inputs[0])
    if tint:a=n.new('ShaderNodeAddShader');t=n.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=srgb(tint);l.new(t.outputs[0],a.inputs[0]);l.new(e.outputs[0],a.inputs[1]);l.new(a.outputs[0],o.inputs[0])
    else:l.new(e.outputs[0],o.inputs[0])
    return m
def ghost(o):o.visible_shadow=o.visible_diffuse=o.visible_glossy=False;return o
def rock(c,s,m,seed=0,rough=.3,sub=4):
    import bmesh
    b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1)
    for v in b.verts:p=v.co.copy();v.co=p*(1+rough*noise.noise(p*1.2+V((seed*7.1,seed*3.3,0))))
    d=bpy.data.meshes.new('rock');b.to_mesh(d);b.free();o=smooth(link(bpy.data.objects.new('rock',d),m));o.location=c;o.scale=s;o.rotation_euler=(0,0,seed);return o
def caustic(m,st=.5,z=-3.4):    # солнечная сетка на дне
    n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];g=n.new('ShaderNodeNewGeometry');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=.9;l.new(g.outputs['Position'],no.inputs[0]);mx=n.new('ShaderNodeVectorMath');mx.operation='MULTIPLY_ADD';l.new(no.outputs[1],mx.inputs[0]);mx.inputs[1].default_value=(1.3,1.3,1.3);l.new(g.outputs['Position'],mx.inputs[2]);v=n.new('ShaderNodeTexVoronoi');v.feature='DISTANCE_TO_EDGE';v.inputs['Scale'].default_value=.95;l.new(mx.outputs[0],v.inputs[0]);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=0;r.inputs[2].default_value=.09;r.inputs[3].default_value=st;r.inputs[4].default_value=0;l.new(v.outputs[0],r.inputs[0]);s=n.new('ShaderNodeSeparateXYZ');l.new(g.outputs['Normal'],s.inputs[0]);l.new(math_(n,l,'MULTIPLY',r.outputs[0],math_(n,l,'MAXIMUM',s.outputs[2],0.0)),b.inputs['Emission Strength']);b.inputs['Emission Color'].default_value=srgb('#fff6c8');return m
def cloud(c,s,seed):
    m=bpy.data.materials.get('cloud') or mat('cloud','#fff4ee',1,emit=.16);q=random.Random(seed);mb=bpy.data.metaballs.new('cl');mb.resolution=mb.render_resolution=.22;o=bpy.data.objects.new(f'cl{seed}',mb);bpy.context.scene.collection.objects.link(o);mb.materials.append(m)
    for i in range(17):
        t=(i-8)/8;e=mb.elements.new();e.co=(t*5.2+q.uniform(-.3,.3),q.uniform(-1,1),q.uniform(0,1.0)*(1-t*t)*3.0);e.radius=1.0+1.7*(1-t*t)*q.uniform(.6,1.05)
    o.location=c;o.scale=(s,s,s*.85);o.visible_shadow=False
def ray(x,w,L,lean,st):
    def fn(n,l,s):
        t=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeSeparateXYZ');l.new(t.outputs['Object'],z.inputs[0]);ac=math_(n,l,'POWER',math_(n,l,'MAXIMUM',math_(n,l,'SUBTRACT',1.0,math_(n,l,'ABSOLUTE',math_(n,l,'DIVIDE',z.outputs['X'],math_(n,l,'ADD',w*.5,math_(n,l,'MULTIPLY',z.outputs['Z'],-w*.16))))),0.0),1.3);dn=math_(n,l,'POWER',math_(n,l,'MAXIMUM',math_(n,l,'ADD',1.0,math_(n,l,'DIVIDE',z.outputs['Z'],L)),0.0),1.1);return math_(n,l,'MULTIPLY',math_(n,l,'MULTIPLY',ac,dn),s)
    o=mesh('ray',[(-w*3,0,-L),(w*3,0,-L),(w*3,0,0),(-w*3,0,0)],[(0,1,2,3)],glowmat('#c6fff0',st,fn),(x,-1.9,wave(x,Y0)-.02));o.rotation_euler=(0,R(lean),0);ghost(o)
def weed(x,y,h,seed,m):
    for j in range(3):
        a=seed+j*2.1;p=[(x+(j-1)*.22+.2*math.sin(i*1.4+a)*(i>0),y+.1*j,-3.6+h*(1-.22*abs(j-1))*i/5) for i in range(6)];tube(p,.1,m,radii=[1,1.3,1.3,1.1,.8,.2])
def coral(x,y,s,m,seed):
    q=random.Random(seed)
    for i in range(6):
        a=-1.0+i*.4;h=s*q.uniform(.75,1.1);p=[(x,y,-3.7),(x+math.sin(a)*h*.45,y,-3.6+h*.5),(x+math.sin(a)*h*.75,y+q.uniform(-.1,.1),-3.6+h*(.6+.4*math.cos(a)))];tube(p,.12*s,m,radii=[1.2,1,.85]);ball(p[-1],.13*s,m,seg=16)
def fish(c,s,cols=('#ffc12e','#ff7a2e'),flip=1,rot=0):
    f=flip;m=mat('fa',cols[0],.25,coat=.7);m2=mat('fb',cols[1],.3,coat=.5);k=bpy.data.materials.get('fk') or mat('fk','#141428',.1,coat=1)
    os=[ball((0,0,0),.5*s,m,(1,.45,.68))];os.append(lathe([(.345*s,-.05*s),(.352*s,0),(.345*s,.05*s)],m2,(0,0,0),32,(0,R(90),0)));os[-1].scale=(.68*1.0,.45,1);os[-1].scale=(1,.662,1)
    os.append(plate([[(-.4*s*f,0),(-.72*s*f,.32*s),(-.86*s*f,.26*s),(-.74*s*f,0),(-.86*s*f,-.26*s),(-.72*s*f,-.32*s)]],.05*s,m2,bev=.03*s));os.append(plate([[(.12*s*f,.3*s),(-.1*s*f,.52*s),(-.3*s*f,.44*s),(-.26*s*f,.24*s)]],.04*s,m2,bev=.03*s));os.append(plate([[(.02*s*f,-.05*s),(-.2*s*f,-.2*s),(-.24*s*f,-.04*s)]],.03*s,m2,(0,-.25*s,0),bev=.02*s))
    os.append(ball((.28*s*f,-.175*s,.08*s),.065*s,k,(1,.6,1.35)));e=bpy.data.objects.new('fish',None);bpy.context.scene.collection.objects.link(e)
    for o in os:o.parent=e
    e.location=c;e.rotation_euler=(0,R(rot),R(-8*f))
def group(os,loc,rot=(0,0,0),s=1):
    e=bpy.data.objects.new('g',None);bpy.context.scene.collection.objects.link(e)
    for o in os:o.parent=e
    e.location=loc;e.rotation_euler=[R(v) for v in rot];e.scale=(s,)*3;return e
def newobjs(f):
    a=set(bpy.context.scene.collection.objects);f();return [o for o in bpy.context.scene.collection.objects if o not in a and not o.parent]
def boot(loc,rot=(0,0,0),s=1):
    def f():
        m=mat('boot','#38b54a',.18,coat=.8);d=mat('sole','#fff1cf',.5);y=mat('band','#ffc928',.3,coat=.5)
        lathe([(.24,0),(.28,.1),(.27,.5),(.29,.95),(.33,1.02),(.33,1.12),(.27,1.12),(.23,.6)],m,(0,0,.2),sub=1);lathe([(.31,0),(.36,.03),(.36,.14),(.31,.17)],y,(0,0,1.13));ball((.24,0,.3),.32,m,(1.4,.9,.82));ball((-.02,0,.27),.29,m);box((.2,0,.07),(1.05,.6,.18),d,.085);box((-.17,0,.02),(.34,.56,.2),d,.06)
    return group(newobjs(f),loc,rot,s)
def fridge(loc,rot=(0,0,0),s=1):
    def f():
        m=mat('fridge','#5fdcc4',.2,coat=.7);n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];t=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=1.9;z.inputs['Detail'].default_value=3;l.new(t.outputs['Object'],z.inputs[0]);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.655;r.inputs[2].default_value=.665;l.new(z.outputs[0],r.inputs[0]);x=n.new('ShaderNodeMix');x.data_type='RGBA';l.new(r.outputs[0],x.inputs[0]);x.inputs[6].default_value=srgb('#5fdcc4');x.inputs[7].default_value=srgb('#d8793a');l.new(x.outputs[2],b.inputs['Base Color'])
        c=mat('chrome','#eef2f5',.1,.95);k=mat('gap','#23877c',.6);box((0,0,1.65),(1.85,1.35,3.3),m,.34,seg=8);box((0,-.67,2.6),(1.74,.2,1.14),m,.17,seg=6);box((0,-.67,1.12),(1.74,.2,1.7),m,.17,seg=6)
        for zz in(2.32,1.68):tube([(-.62,-.74,zz),(-.6,-.95,zz),(-.05,-.95,zz),(-.03,-.74,zz)],.07,c)
        box((.42,-.8,2.75),(.46,.05,.46),mat('mg','#4a56d8',.3,coat=.6),.05);ball((.52,-.84,2.86),.07,mat('sn','#ffd23d',.3),(1,.3,1));plate([[(.24,2.57),(.36,2.79),(.44,2.68),(.5,2.77),(.6,2.57)]],.02,mat('mt','#ffffff',.5),(0,-.84,0),.005)
        for sx in(-.6,.6):box((sx,-.1,-.04),(.28,.9,.16),k,.05)
    return group(newobjs(f),loc,rot,s)
def shadow(c,s):
    m=bpy.data.materials.new('shade');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');x=n.new('ShaderNodeMixShader');t=n.new('ShaderNodeBsdfTransparent');e=n.new('ShaderNodeEmission');e.inputs[0].default_value=srgb('#02304f');w=n.new('ShaderNodeLayerWeight');w.inputs[0].default_value=.5
    l.new(math_(n,l,'MINIMUM',math_(n,l,'MULTIPLY',math_(n,l,'POWER',math_(n,l,'SUBTRACT',1.0,w.outputs['Facing']),1.1),1.75),.93),x.inputs[0]);l.new(t.outputs[0],x.inputs[1]);l.new(e.outputs[0],x.inputs[2]);l.new(x.outputs[0],o.inputs[0])
    o=rock(c,(1.1*s,.55*s,1.42*s),m,3,.42,5);o.rotation_euler=(0,R(16),0);ghost(o)
    t=bpy.data.curves.new('q','FONT');t.body='?';t.size=1.5*s;t.align_x='CENTER';t.align_y='CENTER';t.extrude=.06;t.offset=.03;t.bevel_depth=.025;t.bevel_resolution=3;w=mat('qm','#ffe14a',.3,emit=1.2);o=link(bpy.data.objects.new('q',t),w);o.location=(c[0],-2.0,c[2]+.05);o.rotation_euler=(R(90),R(8),0)
def bubbles(x,z0,z1,n,seed,sp=.8):
    q=random.Random(seed);m=bpy.data.materials.get('bub')
    if not m:
        def fn(n_,l,st):w=n_.new('ShaderNodeLayerWeight');w.inputs[0].default_value=.3;return math_(n_,l,'ADD',.06,math_(n_,l,'MULTIPLY',math_(n_,l,'POWER',w.outputs['Facing'],1.6),st))
        m=glowmat('#e4fffa',1.5,fn);m.name='bub'
    g=bpy.data.materials.get('bg') or mat('bg','#ffffff',.3,emit=1.6)
    for i in range(n):
        c=V((x+q.uniform(-sp,sp),-1.7+q.uniform(-.3,.3),q.uniform(z0,z1)));r_=q.uniform(.05,.18);ghost(ball(c,r_,m,seg=24));ghost(ball(c+V((-.35*r_,-.8*r_,.38*r_)),r_*.2,g,seg=10))
def foam(x,r,n,seed,up=.5):
    q=random.Random(seed);m=mat('foam','#ffffff',.5,emit=.25)
    for i in range(n):a=q.uniform(0,6.28);d=r*q.uniform(.35,1);ball((x+d*math.cos(a),-1.4+d*.6*math.sin(a),.08+q.uniform(0,.16)),q.uniform(.13,.27),m,(1,1,.85),seg=20)
    for i in range(n//2):a=q.uniform(-1,1);t=q.uniform(.3,1);ball((x+a*r*1.25,-1.4,.25+up*t*(1-.5*a*a)),q.uniform(.045,.11),m,(1,1,1.35),seg=16)
def lighthouse(x,y,z,s):
    w=mat('lw','#fff8f0',.4);rd=mat('lr','#f0323c',.35,coat=.3);d=mat('ld','#2b3a7a',.4);y_=mat('ll','#ffe07a',.4,emit=3)
    for i in range(5):a=1-.09*i;b=1-.09*(i+1);lathe([(a*s,0),(b*s,1.25*s)],rd if i%2==0 else w,(x,y,z+i*1.25*s))
    lathe([(.85*s,0),(.95*s,.1*s),(.95*s,.3*s),(.85*s,.35*s)],w,(x,y,z+6.2*s));lathe([(.45*s,0),(.45*s,.9*s)],y_,(x,y,z+6.5*s));lathe([(.75*s,0),(.6*s,.3*s),(.08*s,.9*s)],rd,(x,y,z+7.35*s));ball((x,y,z+8.35*s),.14*s,mat('lg','#ffc93d',.3,.8))
def world(pier_to=-1.6):
    o=mesh('sky',[(-120,120,-8),(120,120,-8),(120,120,70),(-120,120,70)],[(0,1,2,3)],shader('sky',['#ffd98a','#ffc08a','#ff9fae','#b79be8','#6fa8f5'],1,38,1.0));o.visible_shadow=o.visible_diffuse=False
    def halo(n,l,st):t=n.new('ShaderNodeTexCoord');v=n.new('ShaderNodeVectorMath');v.operation='LENGTH';l.new(t.outputs['Object'],v.inputs[0]);return math_(n,l,'MULTIPLY',math_(n,l,'POWER',math_(n,l,'MAXIMUM',math_(n,l,'SUBTRACT',1.0,math_(n,l,'DIVIDE',v.outputs['Value'],22)),0.0),2.5),st)
    o=mesh('halo',[(-22,0,-22),(22,0,-22),(22,0,22),(-22,0,22)],[(0,1,2,3)],glowmat('#ffe9a0',.8,halo),(-3,118,8));o.visible_shadow=o.visible_diffuse=False
    o=ball((-3,117,8),4.4,mat('sund','#fff6cf',.5,emit=2.2),(1,.1,1));o.visible_shadow=o.visible_diffuse=False
    cloud((33,96,25),2.3,1);cloud((-40,98,17),2.1,2);cloud((9,100,16),1.15,5);cloud((-15,100,31),1.3,8)
    rk=mat('cl','#f2a07c',.85,noise=.14,scale=.5);gr=mat('gr','#6cc644',.85,noise=.2,scale=.7)
    for i,(x,y,sx,sy,sz) in enumerate(((38,66,12,7,10),(27,62,8,5,6),(20,60,5,4,3.4),(31,57,5,4,3.8),(15.5,59,3,3,1.6))):
        rock((x,y,0),(sx,sy,sz),rk,i+1,.16);rock((x,y,sz*.66),(sx*.88,sy*.92,sz*.42),gr,i+11,.13)
    bs=mat('tree','#3fa844',.8,noise=.2,scale=1)
    for x,y,z,s in((22,59,4.5,1.3),(24.2,60,6.3,1.6),(37,63,13.4,2.0),(33.5,61,9.6,1.5)):ball((x,y,z),s,bs);ball((x+s*.8,y,z-s*.3),s*.75,bs)
    lighthouse(25.8,60.5,5.6,.62)
    for x,s in((-34,7),(-22,4)):rock((x,105,0),(s*1.6,4,s*.42),mat('isle','#b88fc4',.9,emit=.12),x,.2)
    n=[i*.13-15 for i in range(232)];ys=[Y0+.13*j for j in range(46)]+[Y0+6+1.55**j*.3 for j in range(14)];v=[(x*(1+max(0,y)*.09),y,wave(x*(1+max(0,y)*.09),y)*(1 if y<20 else .6)) for y in ys for x in n];w=len(n)
    sf=mat('surf','#18b6c4',.1,coat=.5);b=sf.node_tree;t=b.nodes.new('ShaderNodeTexCoord');mp=b.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.7,1.6,1);z=b.nodes.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=1.0;z.inputs['Detail'].default_value=2;u=b.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.45;u.inputs['Distance'].default_value=.3;b.links.new(t.outputs['Object'],mp.inputs[0]);b.links.new(mp.outputs[0],z.inputs[0]);b.links.new(z.outputs[0],u.inputs['Height']);b.links.new(u.outputs[0],b.nodes['Principled BSDF'].inputs['Normal'])
    p=b.nodes['Principled BSDF'];p.inputs['Emission Color'].default_value=srgb('#16c4cc');p.inputs['Emission Strength'].default_value=.16
    o=smooth(mesh('surf',v,[(j*w+i,j*w+i+1,(j+1)*w+i+1,(j+1)*w+i) for j in range(len(ys)-1) for i in range(w-1)],sf));o.visible_shadow=False
    ghost(mesh('deep',[(-40,9,-14),(40,9,-14),(40,9,0),(-40,9,0)],[(0,1,2,3)],shader('deep',['#0a4f92','#1187b8','#2cc4cf'],-4.5,0,1)))
    k=len(n)
    for y,tint,st in((3.2,'#cdf6f4',.10),(Y0,'#c4f3f0',.12)):ghost(mesh('veil',[(x,y,-9) for x in n]+[(x,y,wave(x,y)-.005) for x in n],[(i,i+1,k+i+1,k+i) for i in range(k-1)],shader(f'veil{y}',['#0a4fa8','#1290c4','#4fdce0'],-3.8,0,st,tint)))
    f=mat('edge','#ffffff',.3,emit=.8);ghost(tube([(x,Y0-.03,wave(x,Y0)) for x in n],.04,f,bez=False))
    def lip(n_,l,st):
        t=n_.new('ShaderNodeUVMap') if 0 else n_.new('ShaderNodeAttribute');t.attribute_name='h';return math_(n_,l,'MULTIPLY',math_(n_,l,'POWER',t.outputs['Fac'],2.0),st)
    o=mesh('lip',[(x,Y0-.02,wave(x,Y0)-.42) for x in n]+[(x,Y0-.02,wave(x,Y0)) for x in n],[(i,i+1,k+i+1,k+i) for i in range(k-1)],glowmat('#9ffcf0',.55,lip));a=o.data.attributes.new('h','FLOAT','POINT')
    for i in range(2*k):a.data[i].value=float(i>=k)
    ghost(o)
    sb=caustic(mat('bed','#ecd09a',.9,noise=.08,scale=2),.3);v=[(i*.4-20,j*.4-3.2,-3.72+.05*(j*.4)+.22*noise.noise(V((i*.16,j*.16,0)))) for j in range(32) for i in range(101)];smooth(mesh('bed',v,[(j*101+i,j*101+i+1,(j+1)*101+i+1,(j+1)*101+i) for j in range(31) for i in range(100)],sb))
    r1=caustic(mat('rk','#8f8fd0',.7,noise=.12,scale=1),.35);r2=caustic(mat('rk2','#6f7fc4',.7,noise=.12,scale=1),.35)
    for i,(x,y,s) in enumerate(((-9.6,-.6,1.2),(-7.7,-1.2,.85),(-5.9,.3,.9),(-3.5,1.4,.6),(2.4,2.0,.7),(5.9,.6,1.1),(7.2,-.8,.8),(.3,2.8,.5))):rock((x,y,-3.55),(s,s*.85,s*.78),(r1,r2)[i%2],i+20,.18)
    wm=mat('weed','#58d248',.4,coat=.3);wm2=mat('weed2','#1fae7c',.4,coat=.3)
    for i,(x,y,h) in enumerate(((-8.6,.3,2.2),(-4.7,-.6,1.5),(-1.0,1.2,1.3),(4.7,.4,1.8),(6.6,.3,2.3))):weed(x,y,h,i,(wm,wm2)[i%2])
    coral(-6.4,-1.0,1.0,mat('co1','#ff6f91',.4,coat=.4),1);coral(5.2,-1.2,.8,mat('co2','#ff9a3c',.4,coat=.4),4);coral(-2.2,.6,.7,mat('co3','#c874ff',.4,coat=.4),7)
    st=mat('sfs','#ff5a4a',.5)
    pts=[((.34 if i%2==0 else .15)*math.sin(math.pi*i/5),(.34 if i%2==0 else .15)*math.cos(math.pi*i/5)) for i in range(10)];plate([pts],.06,st,(-3.9,-2.0,-3.42),.06,(R(35),0,.3))
    for x,w_,L,a,s_ in((-4.6,.7,3.8,-16,.32),(-2.2,1.0,4.0,-13,.36),(.3,.6,3.6,-10,.3),(3.4,1.0,4.0,-7,.32),(5.7,.6,3.4,-3,.26)):ray(x,w_,L,a,s_)
    wd=[mat(f'wood{i}',c,.55,coat=.15) for i,c in enumerate(('#d99a5b','#cc8648','#e5ab6d'))]
    for m in wd:   # крупный рисунок дерева
        n_=m.node_tree.nodes;l=m.node_tree.links;t=n_.new('ShaderNodeTexCoord');wv=n_.new('ShaderNodeTexWave');wv.bands_direction='Y';wv.inputs['Scale'].default_value=1.5;wv.inputs['Distortion'].default_value=3.5;wv.inputs['Detail'].default_value=1;mp=n_.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.35,1,1);l.new(t.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],wv.inputs[0]);x=n_.new('ShaderNodeMix');x.data_type='RGBA';r=n_.new('ShaderNodeMapRange');r.inputs[1].default_value=.55;r.inputs[2].default_value=1;r.inputs[4].default_value=.5;l.new(wv.outputs[1],r.inputs[0]);l.new(r.outputs[0],x.inputs[0]);c=n_['Principled BSDF'].inputs['Base Color'].default_value;x.inputs[6].default_value=c;x.inputs[7].default_value=(c[0]*.5,c[1]*.42,c[2]*.4,1);l.new(x.outputs[2],n_['Principled BSDF'].inputs['Base Color'])
    q=random.Random(4);x=-12;nail=mat('nail','#7d6a62',.3,.8)
    while x<pier_to-.1:
        w_=min(q.uniform(.62,.78),pier_to-x);o=box((x+w_/2,0,.84+q.uniform(-.02,.02)),(w_-.05,2.9+q.uniform(-.12,.12),.24),wd[q.randrange(3)],.07);
        for y in(-1.15,1.15):ball((x+w_/2,y,.965),.05,nail,(1,1,.5),seg=12)
        x+=w_
    for y in(-1.05,1.05):box(((pier_to-12)/2,y,.58),(pier_to+12,.26,.3),wd[1],.06)
    for px in [-7.3,-2.5]+([2.3] if pier_to>1 else []):
        for y in(-1.42,1.2):
            t_=1.75 if y<0 and px in(-7.3,-2.5 if 0 else -7.3) else .7;lathe([(.33,-4.2),(.33,t_-.1),(.27,t_),(.0,t_+.01)],wd[2],(px,y-.1*(t_>1),0),28)
    rp=mat('rope','#fff0c4',.8)
    for i in range(3):tube([(-7.3+.38*math.cos(a),-1.52+.38*math.sin(a),1.12+.15*i+.03*math.sin(a)) for a in [k_*math.pi/8 for k_ in range(16)]],.08,rp,closed=True)
    ring=[(-7.3+.52*math.cos(a),-1.98,.42+.52*math.sin(a)) for a in [i*math.pi/12 for i in range(24)]]
    for i in range(8):tube(ring[i*3:i*3+3]+[ring[(i*3+3)%24]],.17,mat('rb','#ff3c46' if i%2 else '#ffffff',.35,coat=.5),bez=False)
    sun((.55,.62,-.62),4.2,'#fff0d6',1.5);area((9,-9,6),(0,0,1),420,6,'#ffd0dc');area((2,5,8),(-3,0,2),520,4,'#ffc98a')
def rod(h,pts,line):
    wm=mat('rodw','#e0862e',.2,coat=.8);br=mat('brass','#ffc545',.2,.9);gp=mat('grip','#2b3a7a',.5);W=h.rig.matrix_world;a=W@((h.b['Hand.L'].head+h.b['Hand.L'].tail)/2);b=W@((h.b['Hand.R'].head+h.b['Hand.R'].tail)/2)
    g=(a+b)/2;y=g.y-.12;d=(V((pts[0][0],y,pts[0][1]))-V((g.x,y,g.z))).normalized();but=V((g.x,y,g.z))-d*.62;capsule(but,V((g.x,y,g.z))+d*.4,.125,.12,gp);ball(but,.15,br)
    Q_=[V((g.x,y,g.z))+d*.3]+[V((x,y,z)) for x,z in pts];n=len(Q_);tube(Q_,.1,wm,radii=[1-.68*i/(n-1) for i in range(n)])
    rc=V((g.x,y,g.z))+d*.72+V((d.z,0,-d.x))*.3;lathe([(.28,-.13),(.31,-.11),(.31,-.07),(.16,-.05),(.16,.05),(.31,.07),(.31,.11),(.28,.13)],br,rc,40,(R(90),0,0));lathe([(.12,-.02),(.12,.02)],mat('rr','#f0323c',.3,coat=.5),rc+V((0,-.14,0)),24,(R(90),0,0));tube([rc+V((0,-.16,0)),rc+V((.24,-.2,-.14))],.045,br);ball(rc+V((.24,-.27,-.14)),.09,gp);tube([rc,V((g.x,y,g.z))+d*.7],.05,br)
    for p,q in zip(Q_[1:-1],Q_[2:]):lathe([(.1,-.05),(.1,.05)],br,p,20,tuple((q-p).to_track_quat('Z','Y').to_euler()))
    tip=Q_[-1];ball(tip,.075,br);tube([tip]+[V(p) for p in line],.022,mat('line','#ffffff',.6,emit=.5),bez=len(line)>1)
def hook(c):
    m=mat('hook','#f1f4f8',.15,.9);x,y,z=c;tube([(x,y,z),(x,y,z-.4),(x+.07,y,z-.58),(x+.24,y,z-.6),(x+.32,y,z-.4)],.05,m);tube([(x+.08*math.cos(a),y,z+.08+.08*math.sin(a)) for a in [i*.785 for i in range(8)]],.028,m,closed=True)
def drops(L,s=.085):
    m=mat('sweat','#d2f6ff',.1,emit=.6)
    for a,b in L:ball((a,-.9,b),s,m,(1,1,1.6),(0,R(-30),0))
PULL=dict(yaw=62,hands=((.12,-.72,1.62),(-.1,-.55,1.42)),elbow=((.8,.2,-.6),(-.8,.2,-.6)),feet=((.34,-.62,.383),(-.34,.42,.383)),knee=((.3,-1,0),(-.3,-1,0)))
def frame(k,q=48,res=(1280,720)):
    setup(*res,samples=q,world='#cfd6ff',strength=.55);world(3.3 if k==6 else -1.4);h=Hero();X=-4.0;Z=.955;B=('#3fa2ff','#1f5fe0');O=('#ffc12e','#ff7a2e');Pk=('#ff8fc0','#ff4f8f')
    if k==1:
        h.pose(loc=(X,0,Z),face='smile',**{**PULL,'feet':((.36,-.1,.383),(-.36,.12,.383))},hip=(0,0,1.16),head=(0,0,-14));rod(h,[(-2.2,4.05),(-1.1,4.7),(-.1,5.0)],[(1.9,-1.5,-.95)]);shadow((2.4,-1.0,-2.08),1.0);hook((1.9,-1.5,-.95));fish((-.6,-1.5,-1.5),.85,O);fish((5.0,-1,-1.5),.6,B,-1);bubbles(2.6,-1.1,-.3,5,3,.5)
    if k==2:
        h.pose(loc=(X-.1,0,Z),face='strain',**PULL,hip=(0,.28,1.0),torso=(-12,0,0),head=(8,0,-16));rod(h,[(-2.5,4.35),(-1.3,4.9),(-.2,4.7),(.45,4.15)],[(2.0,-1.5,-.3)]);shadow((2.45,-1.0,-1.75),1.08);hook((2.0,-1.5,-.3));fish((-.8,-1.5,-2.3),.85,O,-1);fish((5.0,-1,-1.2),.6,B,-1);bubbles(2.5,-.9,-.2,9,5,1.0)
    if k==3:
        h.pose(loc=(X-.15,0,Z),face='strain',**PULL,hip=(0,.5,.86),torso=(-26,0,0),head=(16,0,-16),key=30);rod(h,[(-2.6,4.45),(-1.5,5.0),(-.4,4.7),(.25,3.85),(.45,3.05)],[(1.9,-1.5,.12)]);shadow((2.25,-1.0,-1.35),1.14);foam(2.0,1.15,40,2,.9);bubbles(2.2,-2.0,-.25,18,7,1.5);drops(((-5.35,4.0),(-5.65,3.55),(-5.8,4.05)));fish((-1.6,-1.5,-2.5),.8,O,-1)
    if k==4:
        h.pose(loc=(X,0,Z),face='oh',**{**PULL,'feet':((.36,-.2,.383),(-.36,.2,.383))},hip=(0,.05,1.14),torso=(-6,0,0),head=(-6,0,-22));rod(h,[(-2.35,4.2),(-1.4,4.85),(-.5,5.1)],[(.6,-1.2,4.4),(1.5,-1.2,3.45)]);boot((1.7,-1.2,1.95),(0,-32,8),1.3);hook((1.45,-1.4,3.45));foam(1.9,.8,26,4,1.35);drops(((1.35,1.6),(2.5,1.75),(2.3,1.2),(1.1,1.1)));fish((-.6,-1.5,-1.4),.85,O);fish((1.6,-1.0,-2.5),.7,B,-1);fish((4.6,-1.0,-1.3),.55,Pk,-1)
    if k==5:
        h.pose(loc=(X,0,Z),face='oh',**{**PULL,'feet':((.36,-.1,.383),(-.36,.12,.383)),'hands':((.12,-.7,1.35),(-.1,-.55,1.2))},hip=(0,.1,1.1),torso=(-28,0,0),head=(20,0,-14));rod(h,[(-2.1,3.3),(-1.0,3.75),(0,4.0)],[(.6,-1.5,1.6),(1.2,-1.5,.15),(1.8,-1.5,-.9)]);shadow((2.4,-1.0,-2.08),1.0);hook((1.8,-1.5,-.9));fish((-.6,-1.5,-1.5),.85,O)
    if k==6:
        h.pose(loc=(-3.4,-.2,Z),yaw=18,face='happy',hip=(0,0,1.18),hands=((.85,-.2,2.35),(-.85,-.2,2.35)),elbow=((.8,.3,0),(-.8,.3,0)),head=(-4,6,0),feet=((.42,0,.383),(-.42,0,.383)));fridge((.3,.2,Z+.09),(0,0,-10),1.0);boot((2.2,-.5,Z+.06),(0,0,-15),1.1);fish((2.3,-.25,Z+1.95),1.1,B,-1,-72);fish((.15,0,Z+3.75),1.15,O,1,4);fish((-.9,-1.5,-1.6),.8,Pk);fish((4.6,-1.0,-1.4),.6,B,-1)
        cf=[mat(f'cf{i}',c,.4,emit=.2) for i,c in enumerate(('#ffd23d','#ff4f6a','#35d0c0','#7a6cff','#ffffff'))];q_=random.Random(8)
        for i in range(46):box((q_.uniform(-6.5,5),q_.uniform(-1.6,1.6),q_.uniform(2.6,6.2)),(.17,.02,.1),cf[i%5],0,(q_.uniform(0,3),q_.uniform(0,3),q_.uniform(0,3)))
    c=camera((-1.4,-20,2.3),(-1.4,0,2.3),46);c.data.shift_y=-.075;render(f'./f{k}.png',k=.3,thr=215)
if __name__=='__main__':
    a=sys.argv
    for k in map(int,a[1].split(',')):frame(k,int(a[2]) if len(a)>2 else 48,(640,360) if len(a)>3 else (1280,720))
