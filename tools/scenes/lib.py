import os
import bpy,math,random,sys
from mathutils import Vector as V, Matrix as M, Quaternion as Q
R=math.radians
def srgb(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(name,col,rough=.5,metal=0,noise=0,scale=2,col2=None,emit=0,coat=0,bump=0,detail=4):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if coat:b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=srgb(col);b.inputs['Emission Strength'].default_value=emit
    if noise or col2 or bump:
        t=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=scale;z.inputs['Detail'].default_value=detail;l.new(t.outputs['Object'],z.inputs['Vector'])
        r=n.new('ShaderNodeValToRGB');a=srgb(col);c=srgb(col2) if col2 else tuple(x*(1-noise) for x in a[:3])+(1,)
        r.color_ramp.elements[0].color=c;r.color_ramp.elements[1].color=a;r.color_ramp.elements[0].position=.38;r.color_ramp.elements[1].position=.62
        l.new(z.outputs['Fac'],r.inputs['Fac']);l.new(r.outputs['Color'],b.inputs['Base Color'])
        if bump:
            u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.08;l.new(z.outputs['Fac'],u.inputs['Height']);l.new(u.outputs['Normal'],b.inputs['Normal'])
    return m
def link(o,m=None):
    bpy.context.scene.collection.objects.link(o)
    if m:o.data.materials.append(m)
    return o
def smooth(o):
    for p in o.data.polygons:p.use_smooth=True
    return o
def mesh(name,vs,fs,m=None,loc=(0,0,0)):
    d=bpy.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update();o=bpy.data.objects.new(name,d);o.location=loc;return link(o,m)
def box(c,s,m,bev=.05,rot=(0,0,0),seg=3):
    x,y,z=[v/2 for v in s];o=mesh('box',[(a,b,d) for a in(-x,x) for b in(-y,y) for d in(-z,z)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,c);o.rotation_euler=rot
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;smooth(o)
    return o
def lathe(prof,m,loc=(0,0,0),n=48,rot=(0,0,0),sub=0):
    vs=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)];k=len(prof)
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k-1) for i in range(n)]+[tuple(range(n))[::-1],tuple((k-1)*n+i for i in range(n))]
    o=smooth(mesh('lathe',vs,fs,m,loc));o.rotation_euler=rot
    if sub:o.modifiers.new('s','SUBSURF').render_levels=sub
    return o
def ball(c,r,m,scale=(1,1,1),rot=(0,0,0),seg=32):
    import bmesh
    d=bpy.data.meshes.new('ball');b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=seg,v_segments=seg//2,radius=r);b.to_mesh(d);b.free();o=link(bpy.data.objects.new('ball',d),m);o.location=c;o.scale=scale;o.rotation_euler=rot;return smooth(o)
def tube(pts,r,m,closed=False,bez=True,radii=None):
    c=bpy.data.curves.new('tube','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=5;c.use_fill_caps=True;c.resolution_u=10
    if bez:
        s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
        for i,(p,q) in enumerate(zip(s.bezier_points,pts)):p.co=q;p.handle_left_type=p.handle_right_type='AUTO';p.radius=radii[i] if radii else 1
    else:
        s=c.splines.new('POLY');s.points.add(len(pts)-1)
        for i,(p,q) in enumerate(zip(s.points,pts)):p.co=(*q,1);p.radius=radii[i] if radii else 1
    s.use_cyclic_u=closed;return link(bpy.data.objects.new('tube',c),m)
def capsule(a,b,ra,rb,m):
    a,b=V(a),V(b);o=tube([a,b],1,m,bez=False,radii=[ra,rb]);ball(a,ra,m);ball(b,rb,m);return o
def plate(loops,depth,m,loc=(0,0,0),bev=.03,rot=(R(90),0,0)):
    c=bpy.data.curves.new('plate','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=depth/2;c.bevel_depth=bev;c.bevel_resolution=3
    for L in loops:
        s=c.splines.new('POLY');s.points.add(len(L)-1)
        for p,q in zip(s.points,L):p.co=(q[0],q[1],0,1)
        s.use_cyclic_u=True
    o=link(bpy.data.objects.new('plate',c),m);o.location=loc;o.rotation_euler=rot;return o
def arch(x0,w,h,n=24):
    r=w/2;return [(x0,0),(x0+w,0)]+[(x0+r+r*math.cos(math.pi*i/n),h-r+r*math.sin(math.pi*i/n)) for i in range(n+1)]
def area(loc,to,e,size,col='#ffffff'):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=size;d.color=srgb(col)[:3];o=link(bpy.data.objects.new('a',d));o.location=loc;o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
def spot(loc,to,e,ang,col,blend=.25,r=.05):
    d=bpy.data.lights.new('s','SPOT');d.energy=e;d.spot_size=R(ang);d.spot_blend=blend;d.shadow_soft_size=r;d.color=srgb(col)[:3];o=link(bpy.data.objects.new('s',d));o.location=loc;o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler();return o
def glowmat(col,strength,fn):
    m=bpy.data.materials.new('glow');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');a=n.new('ShaderNodeAddShader');t=n.new('ShaderNodeBsdfTransparent');e=n.new('ShaderNodeEmission');e.inputs['Color'].default_value=srgb(col)
    l.new(t.outputs[0],a.inputs[0]);l.new(e.outputs[0],a.inputs[1]);l.new(a.outputs[0],o.inputs['Surface']);l.new(fn(n,l,strength),e.inputs['Strength']);return m
def math_(n,l,op,a,b=None):
    x=n.new('ShaderNodeMath');x.operation=op
    for i,v in enumerate((a,b)):
        if v is None:continue
        if isinstance(v,(int,float)):x.inputs[i].default_value=v
        else:l.new(v,x.inputs[i])
    return x.outputs[0]
def cone(a,b,r,col,strength=.6):   # луч: конус со свечением, к концу и к краям слабеет
    a,b=V(a),V(b);L=(b-a).length
    def fn(n,l,s):
        t=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeSeparateXYZ');l.new(t.outputs['Object'],z.inputs[0]);w=n.new('ShaderNodeLayerWeight');w.inputs['Blend'].default_value=.35
        fade=math_(n,l,'POWER',math_(n,l,'SUBTRACT',1.0,math_(n,l,'DIVIDE',z.outputs['Z'],L*1.0)),1.1);edge=math_(n,l,'POWER',math_(n,l,'SUBTRACT',1.0,w.outputs['Facing']),1.4)
        return math_(n,l,'MULTIPLY',math_(n,l,'MULTIPLY',fade,edge),s)
    m=glowmat(col,strength,fn);o=lathe([(.07,0),(r,L)],m,a,64);d=o.data;import bmesh;bm=bmesh.new();bm.from_mesh(d);bmesh.ops.delete(bm,geom=[f for f in bm.faces if len(f.verts)>4],context='FACES');bm.to_mesh(d);bm.free()
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();o.visible_shadow=False;o.visible_glossy=False;return o
# ---------- герой
class Hero:
    def __init__(s):
        with bpy.data.libraries.load(os.path.abspath('Windup.blend')) as (f,t):t.objects=[n for n in f.objects if n not in('Bounce','Fill','Softbox','Warm rim','Portrait','Studio floor')]
        s.parts=[o for o in t.objects if o]
        for o in s.parts:bpy.context.scene.collection.objects.link(o)
        s.rig=[o for o in s.parts if o.type=='ARMATURE'][0];s.rig.animation_data_clear();s.rig.hide_render=False;s.b=s.rig.pose.bones;s.rest={b.name:b.matrix_local.copy() for b in s.rig.data.bones};s.extra=[]
        s.head=[o for o in s.parts if o.name.startswith('Head')][0]
        for o in s.parts:
            if o.name[:3]=='Eye' or o.name.startswith('Smile'):o.hide_render=True
    def _set(s,n,m):s.b[n].matrix=m;bpy.context.view_layer.update()
    def aim(s,n,head,d,base=Q()):    # кость n из точки head смотрит в сторону d
        r=s.rest[n];rq=base@r.to_quaternion();cur=rq@V((0,1,0));q=cur.rotation_difference(V(d).normalized())@rq;s._set(n,M.LocRotScale(V(head),q,None))
    def pose(s,loc=(0,0,0),yaw=0,hip=(0,0,1.13),hipr=(0,0,0),torso=(0,0,0),head=(0,0,0),hands=((.95,-.1,1.15),(-.95,-.1,1.15)),elbow=((.4,.6,-.3),(-.4,.6,-.3)),feet=((.39,0,.383),(-.39,0,.383)),footr=((0,0,0),(0,0,0)),knee=((.25,-1,0),(-.25,-1,0)),key=0,face='smile',scale=1):
        from mathutils import Euler
        E=lambda e:Euler([R(v) for v in e]).to_quaternion()
        for b in s.b:b.matrix_basis=M()
        s.rig.location=loc;s.rig.rotation_mode='XYZ';s.rig.rotation_euler=(0,0,R(yaw));s.rig.scale=(scale,)*3;bpy.context.view_layer.update()
        hq=E(hipr);s._set('Hips',M.LocRotScale(V(hip),hq@s.rest['Hips'].to_quaternion(),None))
        tq=E(torso);s._set('Torso',M.LocRotScale(V(hip),tq@s.rest['Torso'].to_quaternion(),None))
        neck=V(hip)+tq@V((0,0,.744));hh=E(head);s._set('Head',M.LocRotScale(neck,hh@s.rest['Head'].to_quaternion(),None));s.b['Wind'].rotation_mode='XYZ';s.b['Wind'].rotation_euler=(0,R(key),0)
        def ik(a,t,l1,l2,pole):
            a,t,pole=V(a),V(t),V(pole);d=t-a;L=min(d.length,l1+l2-.002);u=d.normalized();k=(l1*l1-l2*l2+L*L)/(2*L);h=math.sqrt(max(0,l1*l1-k*k));p=(pole-u*pole.dot(u)).normalized();return a+u*k+p*h,a+u*L
        for i,S in enumerate('LR'):
            sg=1 if S=='L' else -1
            a=V(hip)+hq@V((sg*.207,0,0));l1=(s.rest['Shin.'+S].translation-s.rest['Thigh.'+S].translation).length;l2=(s.rest['Foot.'+S].translation-s.rest['Shin.'+S].translation).length
            k,e=ik(a,feet[i],l1,l2,knee[i]);s.aim('Thigh.'+S,a,k-a);s.aim('Shin.'+S,k,e-k);s._set('Foot.'+S,M.LocRotScale(e,E(footr[i])@s.rest['Foot.'+S].to_quaternion(),None))
            a=V(hip)+tq@V((sg*.342,0,.569));l1=(s.rest['Forearm.'+S].translation-s.rest['UpperArm.'+S].translation).length;l2=(s.rest['Hand.'+S].translation-s.rest['Forearm.'+S].translation).length
            k,e=ik(a,hands[i],l1,l2,elbow[i]);s.aim('UpperArm.'+S,a,k-a);s.aim('Forearm.'+S,k,e-k);s.aim('Hand.'+S,e,e-k)
        bpy.context.view_layer.update();s.face(face)
    FACES={'smile':[('l',-.2,.03,.19),('l',.2,.03,.19),('c',[(-.14,-.21),(-.07,-.255),(0,-.27),(.07,-.255),(.14,-.21)])],
     'sly':[('l',-.2,0,.15),('l',.2,0,.15),('b',[(-.33,.2),(-.11,.1)]),('b',[(.33,.2),(.11,.1)]),('c',[(-.12,-.22),(-.02,-.26),(.08,-.24),(.17,-.17)])],
     'strain':[('b',[(-.31,.13),(-.13,.045),(-.31,-.04)]),('b',[(.31,.13),(.13,.045),(.31,-.04)]),('b',[(-.15,-.24),(-.09,-.18),(-.03,-.24),(.03,-.18),(.09,-.24),(.15,-.18)])],
     'oh':[('e',-.2,.05,.068),('e',.2,.05,.068),('b',[(-.3,.27),(-.2,.31),(-.12,.28)]),('b',[(.3,.27),(.2,.31),(.12,.28)]),('o',0,-.2,.07,.1)],
     'happy':[('c',[(-.31,0),(-.21,.1),(-.11,0)]),('c',[(.11,0),(.21,.1),(.31,0)]),('m',)],
     'calm':[('c',[(-.31,.06),(-.21,-.01),(-.11,.06)]),('c',[(.11,.06),(.21,-.01),(.31,.06)]),('c',[(-.1,-.22),(0,-.25),(.1,-.22)])]}
    def face(s,name,mt=None):
        for o in s.extra:bpy.data.objects.remove(o)
        s.extra=[];blk=mt or bpy.data.materials['08 Expression'];wh=bpy.data.materials.get('eyew') or mat('eyew','#fff8ea',.3)
        dg=bpy.context.evaluated_depsgraph_get();ho=s.head.evaluated_get(dg);hm=s.rig.matrix_world@s.b['Head'].matrix@s.rest['Head'].inverted();inv=ho.matrix_world.inverted()
        def on(x,z,off=.0):    # точка на лице: луч спереди в голову
            a=inv@(hm@V((x,-3,2.5+z)));d=(inv.to_3x3()@(hm.to_3x3()@V((0,1,0)))).normalized();ok,p,n,_=ho.ray_cast(a,d);p=ho.matrix_world@p;return p+(ho.matrix_world.to_3x3()@n).normalized()*off if ok else hm@V((x,-.55,2.5+z))
        sc=s.rig.scale[0];q=hm.to_quaternion()
        def T(p,r,bz):s.extra.append(tube([on(x,z,.012*sc) for x,z in p],r*sc,blk,bez=bz));[s.extra.append(ball(on(x,z,.012*sc),r*sc,blk)) for x,z in (p[0],p[-1])]
        for f in s.FACES[name]:
            if f[0]=='l':T([(f[1],f[2]-f[3]/2+.03),(f[1],f[2]+f[3]/2-.03)],.036,False)
            if f[0]=='c':T(f[1],.027,True)
            if f[0]=='b':T(f[1],.027,False)
            if f[0]=='e':
                s.extra.append(ball(on(f[1],f[2]),f[3]*sc,blk,(1,.35,1.9),q.to_euler()))
            if f[0]=='o':s.extra.append(ball(on(f[1],f[2]),f[3]*sc,blk,(1,.3,f[4]/f[3]),q.to_euler()))
            if f[0]=='m':s.extra.append(ball(on(0,-.2),.13*sc,blk,(1.25,.28,.8),q.to_euler()))
        for o in s.extra:o.visible_shadow=False
    def stone(s,m,face=None):    # каменная копия героя в текущей позе
        dg=bpy.context.evaluated_depsgraph_get()
        for o in s.parts+s.extra:
            if o.hide_render or o.type=='ARMATURE' or o.name.startswith(('Cheek','Movemo /')):continue
            d=bpy.data.meshes.new_from_object(o.evaluated_get(dg));d.materials.clear();c=link(bpy.data.objects.new('stone',d),face if face and o in s.extra else m);c.matrix_world=o.matrix_world.copy()
def marble(name,col,vein,scale=1.1):
    m=mat(name,col,.28,coat=.35);n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];t=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=scale;z.inputs['Detail'].default_value=5;z.inputs['Distortion'].default_value=1.1;l.new(t.outputs['Object'],z.inputs[0])
    d=math_(n,l,'ABSOLUTE',math_(n,l,'SUBTRACT',z.outputs[0],.5));r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.0;r.inputs[2].default_value=.022;r.inputs[3].default_value=.55;r.inputs[4].default_value=0;l.new(d,r.inputs[0]);x=n.new('ShaderNodeMix');x.data_type='RGBA';l.new(r.outputs[0],x.inputs[0]);x.inputs[6].default_value=srgb(col);x.inputs[7].default_value=srgb(vein);l.new(x.outputs[2],b.inputs['Base Color']);return m
def sun(to,e,col,ang=2):
    d=bpy.data.lights.new('sun','SUN');d.energy=e;d.angle=R(ang);d.color=srgb(col)[:3];o=link(bpy.data.objects.new('sun',d));o.rotation_euler=V(to).to_track_quat('-Z','Y').to_euler();return o
def point(c,e,col,r=.2):
    d=bpy.data.lights.new('p','POINT');d.energy=e;d.shadow_soft_size=r;d.color=srgb(col)[:3];o=link(bpy.data.objects.new('p',d));o.location=c;return o
def bloom(p,k=.38,thr=200,sat=1.08):    # мягкое свечение ярких мест
    from PIL import Image,ImageFilter,ImageChops,ImageEnhance
    i=Image.open(p).convert('RGB');w,h=i.size;b=i.point(lambda v:max(0,v-thr)*255//(255-thr)).resize((w//4,h//4));g=ImageChops.add(b.filter(ImageFilter.GaussianBlur(w/320)),b.filter(ImageFilter.GaussianBlur(w/90)),1.6).resize((w,h)).point(lambda v:int(v*k));ImageEnhance.Color(ImageChops.screen(i,g)).enhance(sat).save(p)
def setup(w=1280,h=720,samples=48,world='#2a2f66',strength=.35,exposure=0,transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=16;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.03
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=transparent;s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.exposure=exposure
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;b=wd.node_tree.nodes['Background'];b.inputs[0].default_value=srgb(world);b.inputs[1].default_value=strength;return s
def camera(loc,to,lens=50):
    c=bpy.data.cameras.new('c');c.lens=lens;o=link(bpy.data.objects.new('c',c));o.location=loc;o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=o;return o
def render(path,**k):bpy.context.scene.render.filepath=path;bpy.ops.render.render(write_still=True);bloom(path,**k)
