# Остальные вещи героя со скринов пользователя: майка 23, жилет, слипоны, ключ-молния, очки, наушники, рюкзаки.
import bpy,math
import wear
from wear import *
from wear import m_,on,loft,capsule,oval,along
from mathutils import Matrix as M_
def rays(objs):
    """луч в предметы: ближайшая точка снаружи"""
    dg=bpy.context.evaluated_depsgraph_get();E=[(e,e.matrix_world.inverted()) for e in (o.evaluated_get(dg) for o in objs)]
    def hit(a,d):
        a,d=V(a),V(d).normalized();best=None
        for e,i in E:
            ok,p,n,_=e.ray_cast(i@a,(i.to_3x3()@d).normalized())
            if ok:
                p=e.matrix_world@p;q=(p-a).length
                if best is None or q<best[0]:best=(q,p,(e.matrix_world.to_3x3()@n).normalized())
        return best and (best[1],best[2])
    return hit
def flatten(o,name=None):
    vl=bpy.context.view_layer;vl.update();d=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));d.transform(o.matrix_world);bpy.data.objects.remove(o);return link(bpy.data.objects.new(name or 'flat',d))
def rib(P,N,w,t,m,closed=False):
    """лента: точки P, нормали N, ширина w, толщина t"""
    k=len(P);R_=[]
    for i in range(k):
        a=V(P[(i-1)%k] if closed or i else P[0]);b=V(P[(i+1)%k] if closed or i<k-1 else P[-1]);x=(b-a).normalized();n=V(N[i]);n=(n-x*n.dot(x)).normalized();s=x.cross(n);ring=[]
        for j in range(16):
            q=2*math.pi*j/16;c,e=math.cos(q),math.sin(q);u=(abs(c)**4+abs(e)**4)**-.25;ring.append(tuple(V(P[i])+s*(w/2*c*u)+n*(t/2*e*u)))
        R_.append(ring)
    if not closed:return loft(R_,m,16)
    n=16;v=[p for r in R_ for p in r];return smooth(mesh('rib',v,[(j*n+i,j*n+(i+1)%n,((j+1)%k)*n+(i+1)%n,((j+1)%k)*n+i) for j in range(k) for i in range(n)],m))
def soft(P,k=6):
    """сгладить ломаную"""
    P=[V(p) for p in P]
    for _ in range(k):P=[P[0]]+[(P[i-1]+P[i]*2+P[i+1])/4 for i in range(1,len(P)-1)]+[P[-1]]
    return P
def head(h):return rays([h.head])
def copy(h,name,m=None,grow=0):
    o=[q for q in h.parts if q.name==name][0];d=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));d.transform(o.matrix_world)
    if m:d.materials.clear();d.materials.append(m)
    if grow:
        N=[v.normal.copy() for v in d.vertices]
        for v,n in zip(d.vertices,N):v.co+=n*grow
    return link(bpy.data.objects.new('copy',d))

def m23(h,mirror=False):
    c=m_('w23','#fff6e6',.55);O=[on(h,copy(h,n),'Torso') for n in('Red jersey','Neckline','Sleeve binding.L','Sleeve binding.R')];hit=rays([o for o in h.parts if o.name=='Red jersey'])
    t=bpy.data.curves.new('t23','FONT');t.body='23';t.font=bpy.data.fonts.load(__import__('os').path.abspath('LiberationSans-Bold.ttf'),check_existing=True);t.size=.46;t.align_x='CENTER';t.align_y='CENTER';t.extrude=.014;t.bevel_depth=.004;t.offset=.004;t.space_character=1.06
    o=link(bpy.data.objects.new('t23',t),c);o.rotation_euler=(R(90),0,0);o.location=(0,-1,1.555);o.scale.x=-1 if mirror else 1;o=flatten(o)
    for v in o.data.vertices:g=hit((v.co.x,-2,v.co.z),(0,1,0));v.co.y=g[0].y-.012+(v.co.y+1)
    O.append(on(h,o,'Torso'))
    for z in(1.315,1.365):
        P=[hit((2*math.cos(a),2*math.sin(a),z),(-math.cos(a),-math.sin(a),0)) for a in[i*math.pi/24 for i in range(48)]];O.append(on(h,rib([p+n*.003 for p,n in P],[n for _,n in P],.026,.012,c,True),'Torso'))
    return O
def vest(h):
    p=m_('vest','#a05ce6',.42,noise=.05,scale=5,coat=.15);q=m_('vestin','#6a34b8',.6);z_=m_('zip','#ffe9c4',.5);O=[]
    base=[(1.10,.47,.355),(1.30,.495,.385),(1.50,.485,.375),(1.68,.44,.345),(1.80,.355,.295),(1.88,.27,.255)]
    def at(z):
        for a,b in zip(base,base[1:]):
            if z<=b[0]:t=(z-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t
        return base[-1][1:]
    L=[1.10,1.295,1.49,1.685,1.88];rg=[]
    for a,b in zip(L,L[1:]):
        for i in range(10):
            t=i/10;z=a+(b-a)*t;rx,ry=at(z);f=.07*math.sin(math.pi*t)**.55;rg.append(oval(z,rx+f,ry+f))
    rg.append(oval(1.88,*at(1.88)));O.append(on(h,loft(rg,p),'Torso'));O.append(on(h,loft([oval(z,.455,.345) for z in(1.085,1.12)],q),'Torso'))
    # проймы и пухлые плечи
    for s,S in((1,'L'),(-1,'R')):
        O.append(on(h,copy(h,'Sleeve binding.'+S,p,.030),'Torso'))
    # воротник: два пухлых валика, спереди раскрыт
    for z,rx,ry,w in((1.90,.285,.270,.068),(1.985,.30,.29,.062)):
        O.append(on(h,tube([(rx*math.sin(a),.02-ry*math.cos(a),z-.07*max(0,math.cos(a))**2) for a in[math.radians(16+328*i/22) for i in range(23)]],w,p),'Torso'))
    hit=rays(O[:1]);P=[hit((0,-2,z),(0,1,0)) for z in[1.11+i*.035 for i in range(22)]]
    O.append(on(h,rib(soft([a+V((0,-.004,0)) for a,_ in P],3),[(0,-1,0)]*22,.052,.03,z_),'Torso'));a=hit((0,-2,1.80),(0,1,0))[0];O.append(on(h,capsule(a+V((0,-.03,.0)),a+V((0,-.045,-.085)),.021,.021,z_),'Torso'))
    for i in(0,1):
        P=[hit((.19+i*.085+.05*t,-2,1.555+.105*t),(0,1,0)) for t in(0,.25,.5,.75,1)];O.append(on(h,rib([a+n*.004 for a,n in P],[n for _,n in P],.034,.016,m_('white2','#fff8ee',.5)),'Torso'))
    return O
def vans(h):
    w=m_('vsole','#fff8ea',.4,coat=.15);dk=m_('vdark','#2a2a30',.7);c=bpy.data.materials.get('check')
    if not c:
        c=mat('check','#ffffff',.55);n=c.node_tree.nodes;l=c.node_tree.links;u=n.new('ShaderNodeUVMap');u.uv_map='chk';k=n.new('ShaderNodeTexChecker');k.inputs['Scale'].default_value=1;k.inputs['Color1'].default_value=srgb('#fff6e4');k.inputs['Color2'].default_value=srgb('#26262c');l.new(u.outputs[0],k.inputs['Vector']);l.new(k.outputs[0],n['Principled BSDF'].inputs['Base Color'])
    O=[]
    for s,S in((1,'L'),(-1,'R')):
        F='Foot.'+S;X=s*.39;t=copy(h,'Trainer.'+S,c);uv=t.data.uv_layers.new(name='chk')
        for lp in t.data.loops:
            v=t.data.vertices[lp.vertex_index].co;x,y=v.x-X,v.y+.10;r=math.hypot(x,y)+1e-6;d=r+max(0,.44-v.z)*.9;uv.data[lp.index].uv=(x/r*d/.088+40.5,y/r*d/.088+40.5)
        O.append(on(h,t,F))
        for n,m in(('Sole.',w),('Tread.',m_('krub','#e9dcc4',.8)),('Shoe collar.',dk)):O.append(on(h,copy(h,n+S,m),F))
        O.append(on(h,tube([(X+s*.008+.350*math.cos(a),-.10+.455*math.sin(a),.150) for a in [i*math.pi/14 for i in range(28)]],.010,dk,closed=True),F))
    return O
def bolt(h):
    g=m_('boltor','#ff7300',.28,coat=.6);y=m_('stargold','#ffbe1f',.22,.2,coat=.7);cx,cz=-.09,3.60;P=[(.02,.50),(.40,.50),(.17,.12),(.39,.12),(-.20,-.56),(-.05,-.08),(-.31,-.08)]
    q=[]
    for i,p in enumerate(P):
        e,f=V((*P[i-1],0)),V((*P[(i+1)%len(P)],0));p=V((*p,0));a=p+(e-p).normalized()*.05;b=p+(f-p).normalized()*.05
        for j in range(6):t=j/5;r=a*(1-t)**2+p*2*t*(1-t)+b*t*t;q.append((r.x,r.y))
    o=plate([q],.13,g,(cx,-.03,cz),.055);O=[on(h,flatten(o),'Wind')]
    O.append(on(h,lathe([(.11,2.93),(.11,3.26),(.09,3.30)],y,(-.076,-.02,0),32),'Wind'));O.append(on(h,lathe([(.165,2.90),(.175,2.93),(.165,2.985),(.13,3.0)],y,(-.074,-.02,0),36),'Wind'));return O

def temples(h,m,x0,z,r,y0,off=.035):
    hit=head(h);O=[]
    for s in(1,-1):
        P=[V((s*x0,y0,z))]
        for a in(-48,-36,-24,-12,0,8):
            p,n=hit((s*3*math.cos(R(a)),3*math.sin(R(a)),z+.01),(-s*math.cos(R(a)),-math.sin(R(a)),0));P.append(p+n*off)
        O.append(on(h,tube([tuple(p) for p in soft(P,1)],r,m),'Head'))
    return O
def glass(name,col,alpha):
    m=bpy.data.materials.get(name)
    if m:return m
    m=mat(name,col,.08,coat=1);b=m.node_tree.nodes['Principled BSDF'];b.inputs['Alpha'].default_value=alpha;return m
def round_(h):
    f=m_('lilac','#a79be0',.3,coat=.5);O=[];y=-.675;z=2.52;g=glass('glass','#e8f2ff',.16);w=glass('glint','#ffffff',.75)
    for s in(1,-1):
        T=M_.Translation(V((s*.262,y,z)))@M_.Rotation(R(s*9),4,'Z')
        O.append(on(h,tube([tuple(T@V((.212*math.cos(a),0,.212*math.sin(a)))) for a in[i*math.pi/12 for i in range(24)]],.030,f,closed=True),'Head'))
        L=mesh('lens',[tuple(T@V((.205*math.cos(a),0,.205*math.sin(a)))) for a in[i*math.pi/20 for i in range(40)]],[tuple(range(40))],g);O.append(on(h,L,'Head'))
        O.append(on(h,capsule(T@V((-.115,-.02,.05)),T@V((-.04,-.02,.135)),.014,.014,w),'Head'));O.append(on(h,ball(tuple(T@V((s*.225,0,.02))),.045,f,(1,.8,.9)),'Head'))
    O.append(on(h,tube([(-.055,y,z+.03),(0,y-.02,z+.065),(.055,y,z+.03)],.026,f),'Head'));return O+temples(h,f,.485,z+.02,.026,y+.05)
def black(h):
    f=m_('gblack','#17171c',.25,coat=.8);l=m_('glens','#241a38',.08,coat=1);p=m_('gmark','#a06bff',.35);O=[];y=-.675;z=2.515
    S=[(-.225,.135),(-.05,.155),(.13,.155),(.265,.175),(.275,.10),(.215,-.10),(.13,-.165),(-.08,-.165),(-.175,-.11),(-.215,.02)]
    def rnd(S,k=1,d=.05):
        q=[]
        for i,a in enumerate(S):
            e,g,a=V((*S[i-1],0)),V((*S[(i+1)%len(S)],0)),V((*a,0));u=a+(e-a).normalized()*min(d,(e-a).length*.45);v=a+(g-a).normalized()*min(d,(g-a).length*.45)
            for j in range(5):t=j/4;r=u*(1-t)**2+a*2*t*(1-t)+v*t*t;q.append((r.x*k,r.y*k))
        return q
    for s in(1,-1):
        T=M_.Translation(V((s*.285,y,z)))@M_.Rotation(R(s*11),4,'Z')
        for k,m,d,dy in((1,f,.045,0),(.80,l,.03,-.035)):
            o=plate([[(s*a,b) for a,b in rnd(S,k)][::s]],d,m,(0,0,0),.018);o.matrix_world=T@M_.Translation(V((s*.01*(k<1),dy,0)))@M_.Rotation(R(90),4,'X');O.append(on(h,flatten(o),'Head'))
        for i in(0,1):x=-.045+i*.085;O.append(on(h,capsule(T@V((x-.025,-.068,-.055)),T@V((x+.03,-.068,.065)),.017,.017,p),'Head'))
    O.append(on(h,tube([(-.085,y-.01,z+.075),(0,y-.03,z+.095),(.085,y-.01,z+.075)],.034,f),'Head'));return O+temples(h,f,.545,z+.10,.034,y+.09)
def ski(h):
    c=m_('skicream','#ffe9c8',.45);s_=m_('skistrap','#b8430c',.6);hit=head(h);O=[];z0=2.515;A,B=.60,.235
    l=bpy.data.materials.get('skilens')
    if not l:
        l=mat('skilens','#ffb01c',.07,coat=1);n=l.node_tree.nodes;t=n.new('ShaderNodeTexCoord');x=n.new('ShaderNodeSeparateXYZ');r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=srgb('#ff9a10');r.color_ramp.elements[1].color=srgb('#ffe27a');k=l.node_tree.links;k.new(t.outputs['Generated'],x.inputs[0]);k.new(x.outputs[2],r.inputs[0]);k.new(r.outputs[0],n['Principled BSDF'].inputs['Base Color'])
    def pt(a,k,off):
        c_,e=math.cos(a),math.sin(a);u=(abs(c_)**3+abs(e)**3)**(-1/3);x,z=A*k*c_*u,z0+B*k*e*u;y=-.60+.42*(x/A)**2*.55
        if e<0:z+=.055*math.exp(-(x/.09)**2)*k**3      # вырез для носа
        return V((x,y-off,z))
    N=56;an=[2*math.pi*i/N for i in range(N)];O.append(on(h,tube([tuple(pt(a,1,.045)) for a in an],.052,c,closed=True),'Head'))
    # задняя стенка до головы, чтобы не было щели
    v=[tuple(pt(a,1.0,.03)) for a in an]+[tuple(pt(a,.98,-.16)) for a in an];O.append(on(h,mesh('side',v,[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],s_),'Head'))
    K=[1,.92,.75,.5,.25];v=[tuple(pt(a,k*.97,.05+.07*(1-k**3))) for k in K for a in an]+[tuple(pt(0,0,.12))];f=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(4) for i in range(N)]+[(4*N+i,4*N+(i+1)%N,5*N) for i in range(N)];O.append(on(h,mesh('lens',v,f,l),'Head'))
    w=m_('white2','#fff8ee',.5)
    for i in(0,1):
        P=[V((-.36+i*.10+.06*t,0,z0+.02+.12*t)) for t in(0,1)];O.append(on(h,capsule(*[V((p.x,-.60+.23*(p.x/A)**2-.122,p.z)) for p in P],.017,.017,w),'Head'))
    P=[];Q=[]
    for i in range(33):
        a=R(-42+264*i/32);p,n=hit((3*math.cos(a),3*math.sin(a),z0+.01),(-math.cos(a),-math.sin(a),0));P.append(p+n*.02);Q.append(n)
    O.append(on(h,rib(soft(P,2),Q,.17,.035,s_),'Head'));return O
def phones(col,cush,band=None):
    def f(h):
        m=m_('ph'+col,col,.32,coat=.45);c=m_('pc'+cush,cush,.75);O=[];z=2.50
        for s in(1,-1):
            r=(0,R(90*s),0)
            O.append(on(h,lathe([(.20,-.07),(.265,-.055),(.285,.0),(.265,.05),(.18,.065)],c,(s*.93,0,z),40,r),'Head'));O.append(on(h,lathe([(.20,.0),(.27,.012),(.285,.05),(.275,.12),(.22,.165),(.10,.18),(.02,.182)],m,(s*.975,0,z),40,r),'Head'))
            O.append(on(h,lathe([(.115,.17),(.125,.185),(.11,.20),(.02,.203)],c,(s*.975,0,z),32,r),'Head'))
        P=[V((1.06*math.cos(a),.20*math.sin(a)**.8,2.66+.44*math.sin(a)**.85)) for a in[math.pi*i/28 for i in range(29)]];P=[V((1.07,0,2.50)),V((1.075,0,2.58))]+P[1:-1]+[V((-1.075,0,2.58)),V((-1.07,0,2.50))];N=[V((p.x*.5,0,p.z-2.45)) for p in P]
        O.append(on(h,rib(P,N,.13,.075,m),'Head'));O.append(on(h,rib([p-n.normalized()*.045 for p,n in zip(P[7:-7],N[7:-7])],N[7:-7],.11,.05,c),'Head'));return O
    return f

def straps(h,top,m,w=.10,t=.04):
    """лямки ложатся на ту кофту, которая надета"""
    big=[o for o in top if any(k in o.name for k in('loft','copy','jersey','Jersey','flat')) or o.type=='MESH'];big+=[o for o in h.parts if o.name.startswith('Shoulder')];hit=rays(big);O=[]
    side=rays([o for o in big if not any('Arm' in g.name or 'arm' in g.name for g in o.vertex_groups)] or big)      # под мышкой лямка идёт по телу, а не по рукаву
    for s in(1,-1):
        P=[];N=[];x=s*.235;c=V((x,0,1.60))
        for i in range(17):
            a=R(28+142*i/16);d=V((0,math.cos(a),math.sin(a)));g=hit(c+d*2,-d)
            if g:P.append(g[0]+g[1]*(t*.45));N.append(g[1])
        for i in range(11):
            u=i/10;a=R(-62*1.0+ (62-0+38)*u);z=1.50-.20*min(1,u*1.3);d=V((s*math.cos(a),math.sin(a),0));g=side(V((0,0,z))+d*2,-d)
            if g:P.append(g[0]+g[1]*(t*.45));N.append(g[1])
        O.append(on(h,rib(soft(P,5),[tuple(n) for n in soft(N,5)],w,t,m),'Torso'))
    return O
def sq(c,s,m,p=3.2,n=40,rot=None,taper=0):
    """мягкая коробка"""
    e=2/p;S=lambda v,k:math.copysign(abs(v)**k,v);v=[];K=n//2
    for j in range(K+1):
        b=-math.pi/2+math.pi*j/K
        for i in range(n):
            a=2*math.pi*i/n;z=S(math.sin(b),e);q=1-taper*(z+1)/2;v.append((s[0]*S(math.cos(b),e)*S(math.cos(a),e)*q,s[1]*S(math.cos(b),e)*S(math.sin(a),e),s[2]*z))
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(K) for i in range(n)];o=smooth(mesh('soft',v,f,m,c))
    if rot:o.rotation_euler=rot
    return o
def green(h,top):
    g=m_('pgreen','#7d8f3a',.75,noise=.10,scale=8);d=m_('pgreen2','#64752b',.8,noise=.08,scale=8);t=m_('ptan','#d99a3c',.55);b=m_('pbrown','#8a5a2c',.65);y=m_('stargold','#ffbe1f',.22,.2,coat=.7);T='Torso';O=[]
    O.append(on(h,sq((0,.53,1.44),(.40,.22,.36),g,4),T));O.append(on(h,sq((0,.60,1.67),(.41,.215,.14),d,3.5),T))
    O.append(on(h,lathe([(.02,-.47),(.12,-.47),(.155,-.445),(.155,.445),(.12,.47),(.02,.47)],d,(0,.52,1.93),36,(0,R(90),0)),T))
    for s in(1,-1):
        O.append(on(h,tube([(s*.475,.52+r*math.cos(a),1.93+r*math.sin(a)) for a,r in[(i*.5,.125-.0055*i) for i in range(18)]],.011,b),T))
        O.append(on(h,sq((s*.19,.755,1.30),(.155,.075,.135),d,4),T));O.append(on(h,rib([(s*.19,.80,1.74),(s*.19,.832,1.66),(s*.19,.838,1.52),(s*.19,.842,1.40),(s*.19,.838,1.30)],[(0,1,.2),(0,1,0),(0,1,0),(0,1,0),(0,1,0)],.065,.026,t),T))
        O.append(on(h,tube([(s*.19-.045,.858,1.455),(s*.19+.045,.858,1.455),(s*.19+.045,.858,1.375),(s*.19-.045,.858,1.375)],.012,y,closed=True,bez=False),T));O.append(on(h,sq((s*.42,.53,1.34),(.06,.13,.17),d,3),T))
    P=[(0,.52+.17*math.cos(a),1.93+.17*math.sin(a)) for a in[R(-60+i*24) for i in range(11)]];O.append(on(h,rib(P,[(0,p[1]-.52,p[2]-1.93) for p in P],.10,.028,b),T))
    return O+straps(h,top,b)
def purple(h,top):
    p=m_('ppur','#8d4be0',.5,noise=.05,scale=6,coat=.1);d=m_('ppur2','#6c33bd',.6);w=m_('white2','#fff8ee',.5);T='Torso';O=[]
    O.append(on(h,sq((0,.55,1.55),(.41,.25,.48),p,2.9,taper=.12),T));O.append(on(h,sq((0,.74,1.31),(.33,.12,.19),p,3.2),T))
    O.append(on(h,tube([(.33*math.cos(a)*(abs(math.cos(a))**3+abs(math.sin(a))**3)**(-1/3),.80-.03*abs(math.sin(a)),1.60+.29*math.sin(a)*(abs(math.cos(a))**3+abs(math.sin(a))**3)**(-1/3)) for a in[R(-10+i*200/16) for i in range(17)]],.013,d),T))
    O.append(on(h,tube([(-.27,.855,1.41),(0,.868,1.425),(.27,.855,1.41)],.014,d),T));O.append(on(h,tube([(-.10,.52,2.00),(-.085,.54,2.12),(0,.55,2.16),(.085,.54,2.12),(.10,.52,2.00)],.030,d),T))
    for i in(0,1):x=-.075+i*.10;O.append(on(h,capsule((x+.035,.802,1.60),(x-.035,.795,1.73),.021,.021,w),T))
    return O+straps(h,top,d)
def pigeon(h,top):
    b=m_('pig','#5b6fc4',.6,noise=.06,scale=5);d=m_('pig2','#46559f',.65);g=m_('pigw','#b9bfd8',.6);y=m_('pigy','#ffc21f',.45,coat=.2);o_=m_('pigo','#ff9d1c',.4);wh=m_('white2','#fff8ee',.5);k=m_('pigk','#15151c',.2,coat=.8);bl=m_('pigs','#3f7fe0',.55);T='Torso';O=[]
    # тело каплей: снизу широкое, сверху голова
    pr=[(.02,1.12),(.18,1.125),(.31,1.18),(.385,1.30),(.40,1.43),(.375,1.56),(.32,1.69),(.285,1.80),(.268,1.90),(.25,2.00),(.19,2.10),(.11,2.165),(.02,2.185)]
    O.append(on(h,lathe(pr,b,(0,.66,0),44,sub=1),T))
    A=M_.Translation(V((0,.66,0)))@M_.Rotation(R(52),4,'Z')      # клюв смотрит вбок и назад: видно и сбоку, и сзади
    P=lambda x,y_,z:tuple(A@V((x,y_,z)));O.append(on(h,(lambda e:e)(ball(P(0,.27,1.97),.105,o_,(.62,1.5,.55),(0,0,R(52)))),T))
    for s in(1,-1):
        O.append(on(h,ball(P(s*.155,.165,2.03),.072,wh,(1,1,1.1)),T));O.append(on(h,ball(P(s*.185,.21,2.035),.040,k),T))
        O.append(on(h,ball(P(s*.375,-.01,1.43),.21,g,(.30,1.12,.78),(R(24),0,R(52))),T))
        for i in(0,1):O.append(on(h,ball(P(s*.385,-.11-.05*i,1.37-.07*i),.12,g,(.36,1.25,.55),(R(28),0,R(52))),T))
    O.append(on(h,ball(P(0,-.40,1.30),.15,d,(.75,1.5,.4),(R(-25),0,R(52))),T))
    # кепка
    O.append(on(h,lathe([(.255,2.075),(.26,2.10),(.225,2.19),(.15,2.255),(.02,2.275)],y,(0,.66,0),36),T));O.append(on(h,ball(P(0,.25,2.095),.20,y,(1.0,.95,.13),(R(-6),0,R(52))),T));O.append(on(h,ball((0,.66,2.28),.032,y),T))
    return O+straps(h,top,bl)
wear.ITEMS.update(m23=('top',m23),vest=('top',vest),vans=('shoes',vans),bolt=('key',bolt),round=('glasses',round_),black=('glasses',black),ski=('glasses',ski),
 blue=('phones',phones('#5fb2f2','#ffe9c8')),coral=('phones',phones('#f4504a','#ffe9c8')),night=('phones',phones('#24252c','#3a3b45')),green=('pack',green),pigeon=('pack',pigeon),purple=('pack',purple))
