# Вещи и материалы в высоком качестве: ткань, резинка, шнурки по поверхности, швы
import bpy,math
import wear
from wear import *
from wear import m_,on as on_,loft,capsule,oval,along
from wear2 import rays,rib,soft,copy,flatten,sq
from mathutils import noise,Matrix as M_
def on(h,o,b,w=None):
    o=on_(h,o,b,w)
    for m in o.modifiers:
        if m.type=='ARMATURE':m.use_deform_preserve_volume=True
    return o
def cloth(name,col,rough=.85,scale=70,bump=.35,var=.10,sheen=.5,weave=None,coat=0,sss=0):
    """ткань: мелкая фактура рельефом, лёгкие пятна цвета, ворс на краях"""
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Sheen Roughness'].default_value=.4;b.inputs['Coat Weight'].default_value=coat
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.12,.05,.03)
    c=n.new('ShaderNodeTexCoord');z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=3.5;z.inputs['Detail'].default_value=4;l.new(c.outputs['Generated'],z.inputs[0]);r=n.new('ShaderNodeValToRGB');a=srgb(col);r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.7;r.color_ramp.elements[0].color=tuple(x*(1-var*1.6) for x in a[:3])+(1,);r.color_ramp.elements[1].color=a;l.new(z.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
    f=n.new('ShaderNodeTexNoise');f.inputs['Scale'].default_value=scale;f.inputs['Detail'].default_value=3;l.new(c.outputs['Object'],f.inputs[0]);u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.012;l.new(f.outputs[0],u.inputs['Height'])
    v=n.new('ShaderNodeTexNoise');v.inputs['Scale'].default_value=5;v.inputs['Detail'].default_value=2;l.new(c.outputs['Object'],v.inputs[0]);w=n.new('ShaderNodeBump');w.inputs['Strength'].default_value=.35;w.inputs['Distance'].default_value=.05;l.new(v.outputs[0],w.inputs['Height']);l.new(u.outputs[0],w.inputs['Normal']);l.new(w.outputs[0],b.inputs['Normal']);return m
def knit(R0,z0,z1,cols,ribs=44,lean=0,cx=0,cy=.016,depth=.012,bulge=.02,n=0,frame=None):
    """трикотажная резинка: вертикальные рубчики, полосы разного цвета. frame: (центр, ось, вверх) для рукава"""
    n=n or ribs*8;K=22;O=[];rx,ry=R0
    def pt(i,j):
        a=2*math.pi*i/n;t=j/(K-1);z=z0+(z1-z0)*t;e=math.sin(math.pi*min(1,max(0,t)))**.5 if 0<j<K-1 else 0;g=depth*(abs(math.cos(ribs*a/2))**.7-1)*e;k=bulge*e-.02*(j in(0,K-1));return (cx+(rx+k+g)*math.cos(a),cy+(ry+k+g)*math.sin(a),z)
    v=[pt(i,j) for j in range(K) for i in range(n)]
    if frame:c,x,up=frame;s=x.cross(up);v=[tuple(c+up*p[0]+s*p[1]+x*p[2]) for p in v]
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(K-1) for i in range(n)];o=smooth(mesh('knit',v,f));
    for c in cols:
        if c not in [m for m in o.data.materials]:o.data.materials.append(c)
    ml=list(o.data.materials)
    for p in o.data.polygons:p.material_index=ml.index(cols[min(len(cols)-1,int((p.index//n)/(K-1)*len(cols)))])
    return o
def bomber(h):
    g=cloth('hbomb','#1fa67a',.9,85,.55,.12,.6);c=cloth('hsleeve','#f3d3a0',.46,46,.22,.10,.0,coat=.18);d=cloth('hrib','#117a5a',.9,120,.3,.05,.4);w=cloth('hribw','#fff0d2',.9,120,.3,.04,.4);b=m_('hbut','#fff6e2',.22,coat=.8);T='Torso';O=[]
    prof=[(1.135,.445,.335),(1.165,.485,.372),(1.21,.518,.402),(1.30,.522,.402),(1.42,.508,.388),(1.55,.485,.368),(1.67,.45,.345),(1.77,.385,.31),(1.835,.30,.27),(1.87,.255,.245)]
    # плавный профиль и складки над резинкой
    def at(z):
        for a,e in zip(prof,prof[1:]):
            if z<=e[0]:t=(z-a[0])/(e[0]-a[0]);t=t*t*(3-2*t) if 0 else t;return a[1]+(e[1]-a[1])*t,a[2]+(e[2]-a[2])*t
        return prof[-1][1:]
    n=160;rg=[]
    for j in range(61):
        z=1.135+.735*j/60;rx,ry=at(z);k=math.exp(-((z-1.20)/.055)**2);r=[]
        for i,(x,y,_) in enumerate(oval(z,1,1,0,2.4,n)):
            a=2*math.pi*i/n;q=.010*k*math.sin(a*17+2*math.sin(a*3))+.016*noise.noise(V((x*2.2,y*2.2,z*3.2)));r.append((x*(rx+q),.016+y*(ry+q),z))
        rg.append(r)
    O.append(on(h,loft(rg,g,n),T));body=O[0];hit=rays([body])
    O.append(on(h,knit((.462,.350),1.03,1.165,[w,d,w],52),T))
    # планка, кнопки, карманы
    P=[hit((0,-2,z),(0,1,0)) for z in[1.17+.035*i for i in range(19)]];O.append(on(h,rib([p+V((0,-.004,0)) for p,_ in P],[n_ for _,n_ in P],.115,.026,g),T));O.append(on(h,rib([p+V((.058,-.006,0)) for p,_ in P],[n_ for _,n_ in P],.010,.018,d),T))
    for z in(1.24,1.37,1.50,1.63,1.75):
        p,nn=hit((0,-2,z),(0,1,0));O.append(on(h,lathe([(.030,-.01),(.034,.0),(.034,.012),(.027,.020),(.018,.016),(.012,.021),(.002,.022)],b,tuple(p+nn*.014),28,tuple(nn.to_track_quat('Z','Y').to_euler())),T))
    for s in(-1,1):
        A=[hit((s*(.36-.12*t),-2,1.27+.19*t),(0,1,0)) for t in[i/6 for i in range(7)]];O.append(on(h,rib([p+q*.004 for p,q in A],[q for _,q in A],.052,.024,w),T));O.append(on(h,rib([p+q*.012 for p,q in A[1:-1]],[q for _,q in A[1:-1]],.007,.016,d),T))
    for i in(0,1):
        A=[hit((.17+i*.085+.05*t,-2,1.565+.105*t),(0,1,0)) for t in(0,.25,.5,.75,1)];O.append(on(h,rib([p+q*.004 for p,q in A],[q for _,q in A],.036,.016,w),T))
    # воротник стойкой: три полосы рубчика, спереди разрез
    N=300;K=16;v=[];gap=.20
    for j in range(K):
        t=j/(K-1);z=1.835+.150*t;rr=.282-.022*t+.020*math.sin(math.pi*t)
        for i in range(N+1):
            a=gap+(2*math.pi-2*gap)*i/N;dz=-.075*max(0,math.cos(a))**2.2;q=rr+.007*(abs(math.cos(a*26))**.7-1);v.append((q*math.sin(a),.02-q*.95*math.cos(a),z+dz))
    o=smooth(mesh('collar',v,[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(K-1) for i in range(N)]));[o.data.materials.append(m) for m in(d,w)]
    for p in o.data.polygons:j=p.index//N;p.material_index=1 if j in(6,7,8) else 0
    so=o.modifiers.new('s','SOLIDIFY');so.thickness=.045;so.offset=-1;O.append(on(h,o,T))
    for s,S in((1,'L'),(-1,'R')):
        P=[(s*.24,.016,1.755),(s*.40,.016,1.69),(s*.52,.012,1.575),(s*.61,.006,1.485),(s*.70,.0,1.405),(s*.765,-.012,1.345)];wt=lambda v_:(lambda t:t*t*(3-2*t))(max(0,min(1,(abs(v_.x)-.46)/.24)))
        P=soft(sum([[V(a).lerp(V(b),t/4) for t in range(4)] for a,b in zip(P,P[1:])],[])+[V(P[-1])],10)
        L=along(P,lambda t:(.205-.045*t)*(1-.0*t)*(1 if t<.86 else 1-.22*((t-.86)/.14)**1.6),72,14);cen=[sum((V(p) for p in r),V((0,0,0)))/len(r) for r in L]
        for r,ce in zip(L,cen):
            for i,p in enumerate(r):p=V(p);q=(p-ce).normalized();r[i]=tuple(p+q*(.026*noise.noise(V((p.x*5.2*s,p.y*4.6,p.z*5.2+3)))+.010*noise.noise(V((p.x*13*s,p.y*9,p.z*13)))+.006*math.sin((p.x*s+p.z*.6)*34)*max(0,-q.z+.2)))
        O.append(on(h,loft(L,c,72),('UpperArm.'+S,'Forearm.'+S),wt))
        a,e=V(P[-3]),V(P[-1]);x=(e-a).normalized();up=V((0,1,0));up=(up-x*up.dot(x)).normalized();O.append(on(h,knit((.143,.143),-.055,.075,[w,d,w],24,cx=0,cy=0,depth=.010,bulge=.016,frame=(e,x,up)),'Forearm.'+S))
        # на рукаве знак // из толстой пряжи
        sl=O[-2];hs=rays([sl]);c0=V(P[0]).lerp(V(P[-1]),.40);x=(V(P[-1])-V(P[0])).normalized();
        for u in(-1,1):
            out=V((s*.55,u*.62,.56)).normalized() if u<0 else V((s*.55,.62,.56)).normalized()
            t_=x.cross(out).normalized()
            for i in(0,1):
                A=[]
                for k in(0,.25,.5,.75,1):
                    q=c0+x*((i-.5)*.085+(k-.5)*.055*1)+t_*((k-.5)*.135);g=hs(q+out*1.2,-out)
                    if g:A.append(g)
                if len(A)>3:O.append(on(h,rib([p+q*.006 for p,q in A],[q for _,q in A],.040,.022,d),('UpperArm.'+S,'Forearm.'+S),wt))
    return O
def keds(h):
    bl=cloth('kblue','#1f4fe0',.75,95,.45,.10,.25);wh=cloth('kwhite','#fff9ee',.38,30,.06,.03,.0,coat=.25);lc=cloth('klace','#fffdf6',.8,140,.5,.04,.3);rd=m_('kline','#e8392c',.45,coat=.2);ey=m_('keye','#dfe5ee',.25,.8);dk=m_('kin','#16307f',.8);O=[]
    LV=[(.155,-.505,.325,.300),(.20,-.515,.325,.302),(.25,-.505,.318,.298),(.30,-.475,.305,.288),(.345,-.425,.292,.275),(.385,-.365,.282,.262),(.425,-.315,.275,.252),(.48,-.278,.268,.243),(.54,-.258,.264,.238),(.60,-.250,.268,.238),(.645,-.250,.274,.240)]
    def lev(z):
        for a,b in zip(LV,LV[1:]):
            if z<=b[0]:t=(z-a[0])/(b[0]-a[0]);return[a[i]+(b[i]-a[i])*t for i in(1,2,3)]
        return LV[-1][1:]
    for s,S in((1,'L'),(-1,'R')):
        F='Foot.'+S;X=s*.39;n=128
        def ring(z,g=0,top=0):
            f,b,w=lev(z);cy=(f+b)/2;ry=(b-f)/2+g;r=[]
            for i in range(n):
                a=2*math.pi*i/n;c_,e=math.cos(a),math.sin(a);fr=max(0,-e);p=2.35;u=(abs(c_)**p+abs(e)**p)**(-1/p);r.append((X+(w+g)*c_*u+s*.03*fr*(1-(z-.15)/.5),cy+ry*e*u,z+top*(.030*max(0,e)-.012*fr)))
            return r
        Z=[.155+.49*i/44 for i in range(45)];up=loft([ring(z,0,max(0,(z-.52)/.12)) for z in Z]+[ring(.65,-.012,1),ring(.645,-.035,1),ring(.56,-.045,1)],bl,n,caps=False);ml=up.data.materials;ml.append(wh);ml.append(lc);ml.append(dk)
        for p in up.data.polygons:
            c_=p.center;j=p.index//n
            if j>=45:p.material_index=3
            elif c_.y<-.10 and abs(c_.x-X-s*.02)<.066 and c_.z>.375:p.material_index=2
        O.append(on(h,up,F));hit=rays([up])
        # носок отдельной накладкой с кантом
        cap=loft([ring(z,.013) for z in[.155+.0062*i for i in range(37)]],wh,n,caps=False);import bmesh;bm=bmesh.new();bm.from_mesh(cap.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,-.315,.24),plane_no=(0,1,.42),clear_outer=True);E=[e for e in bm.edges if e.is_boundary and e.calc_face_angle(None) is None and all(abs((v.co-V((0,-.315,.24))).dot(V((0,1,.42)).normalized()))<1e-4 for v in e.verts)];bd=sorted({v for e in E for v in e.verts},key=lambda v:math.atan2(v.co.z-.15,v.co.x-X));bd=[v.co.copy() for v in bd];bm.to_mesh(cap.data);bm.free();smooth(cap);so=cap.modifiers.new('s','SOLIDIFY');so.thickness=.012;O.append(on(h,cap,F))
        if len(bd)>6:O.append(on(h,tube([tuple(p) for p in bd[::3]+[bd[-1]]],.012,wh),F))
        # подошва: белая с красной линией и рифлёным носком
        sole=loft([ring(.155,g_)[:] and [(x,y,z) for x,y,_ in ring(.155,g_)] for z,g_ in((.0,.012),(.012,.030),(.05,.038),(.10,.038),(.150,.036),(.178,.030),(.188,.012))],wh,n);O.append(on(h,sole,F))
        for z,m,w_ in((.118,rd,.018),):
            r=[(x,y,z) for x,y,_ in ring(.155,.0405)];O.append(on(h,tube(r[::2],.0085,m,closed=True),F))
        O.append(on(h,tube([(x,y,.176) for x,y,_ in ring(.155,.034)][::2],.012,wh,closed=True),F))
        for i in range(-9,10):
            a=-math.pi/2+i*.085;c_,e=math.cos(a),math.sin(a);u=(abs(c_)**2.35+abs(e)**2.35)**(-1/2.35);f,b,w=lev(.155);x,y=X+(w+.040)*c_*u+s*.03*max(0,-e),(f+b)/2+((b-f)/2+.040)*e*u;O.append(on(h,capsule((x,y,.045),(x,y,.085),.010,.010,wh),F))
        # задник: полоска и петля
        A=[hit((X,2,z),(0,-1,0)) for z in[.19+.035*i for i in range(13)]];A=[q for q in A if q];O.append(on(h,rib([p+q*.004 for p,q in A],[q for _,q in A],.075,.018,wh),F))
        # берцы: белый кант вдоль язычка, люверсы и шнурки по поверхности
        rows=[.392,.435,.478,.521,.564,.607];x0=X+s*.02
        def on_s(dx,z):
            g=hit((x0+dx,-2,z),(0,1,0));return g
        for t in(-1,1):
            A=[on_s(t*.076,z) for z in[.372+.0195*i for i in range(14)]];A=[q for q in A if q];O.append(on(h,rib([p+q*.006 for p,q in A],[q for _,q in A],.020,.018,wh),F))
            for z in rows:
                p,q=on_s(t*.108,z);O.append(on(h,lathe([(.011,.0),(.020,.0),(.022,.006),(.018,.012),(.011,.008)],ey,tuple(p+q*.002),20,tuple(q.to_track_quat('Z','Y').to_euler())),F))
        def lace(a,b,za,zb,lift):
            A=[]
            for i in range(9):
                t=i/8;p,q=on_s(a+(b-a)*t,za+(zb-za)*t);A.append((p+q*(.010+lift*math.sin(math.pi*t)),q))
            O.append(on(h,rib([p for p,_ in A],[q for _,q in A],.030,.013,lc),F))
        lace(-.108,.108,rows[0],rows[0],.012)
        for i,(a,b) in enumerate(zip(rows,rows[1:])):lace(-.108,.108,a,b,.012);lace(.108,-.108,a,b,.022)
        p,q=on_s(0,rows[-1]+.012);c0=p+q*.040;O.append(on(h,ball(tuple(c0),.022,lc,(1.2,.8,1)),F))
        for t in(-1,1):
            P=[c0,c0+V((t*.055,-.030,.042)),c0+V((t*.115,-.030,.030)),c0+V((t*.118,-.032,-.015)),c0+V((t*.060,-.028,-.012)),c0];O.append(on(h,rib(soft(sum([[a.lerp(b,k/4) for k in range(4)] for a,b in zip(P,P[1:])],[])+[P[-1]],5),[(0,-.25,1)]*21,.020,.010,lc),F))
            P=[c0,c0+V((t*.030,-.030,-.040)),c0+V((t*.062,-.040,-.105))];O.append(on(h,rib(soft([P[0].lerp(P[1],k/4) for k in range(4)]+[P[1].lerp(P[2],k/4) for k in range(5)],2),[(0,-1,0)]*9,.018,.010,lc),F))
        # круглая нашивка сбоку со звездой
        for t in(-1,1):
            g=hit((X+t*2,.03,.475),(-t,0,0));p,q=g;e=q.to_track_quat('Z','Y');T=M_.LocRotScale(p-q*.004,e,None)
            o=lathe([(.082,0),(.086,.008),(.078,.014),(.002,.015)],wh,tuple(p-q*.004),40,tuple(e.to_euler()));O.append(on(h,o,F))
            pts=[((.052 if i%2==0 else .023)*math.sin(math.pi*i/5),(.052 if i%2==0 else .023)*math.cos(math.pi*i/5)) for i in range(10)];o=plate([pts],.004,bl,(0,0,0),.003);o.matrix_world=T@M_.Translation(V((0,0,.018)));O.append(on(h,flatten(o),F))
    return O
def star(h):
    O=wear.star(h);m=m_('hgold','#ffc23c',.17,.92,coat=.3)
    for o in O:o.data.materials.clear();o.data.materials.append(m)
    return O
def skin(h):
    """материалы самого героя: мягкая матовая голова, вязаные перчатки и гетры, кожа"""
    new={'01 Tangerine':cloth('H1','#ff8210',.48,55,.05,.05,.0,coat=.20,sss=.12),'02 Sea glass':cloth('H2','#0fae9f',.75,100,.35,.08,.4),'03 Gloves':cloth('H3','#12b0a4',.85,90,.5,.08,.5),'04 Vanilla':cloth('H4','#ffd9a3',.6,60,.06,.04,.15,sss=.3),'07 Hinges':cloth('H7','#3a2a33',.75,90,.3,.08,.3),'05 Jersey':cloth('H5','#e5322f',.8,95,.45,.10,.35),'06 Piping':cloth('H6','#fff0d6',.8,110,.35,.04,.3),'09 Marigold':cloth('H9','#ffb31a',.5,45,.16,.07,.0,coat=.18),'10 Rubber':cloth('H10','#e8d9bd',.8,60,.3,.08,.0),'11 Shorts':cloth('H11','#d92f38',.85,90,.4,.08,.4)}
    for o in h.parts:
        if o.type=='MESH' and not o.name.startswith('Key'):
            o.data=o.data.copy()
            for i,m in enumerate(o.data.materials):
                if m and m.name in new:o.data.materials[i]=new[m.name]
def mouth(h):
    """открытая улыбка: верх ровный, внутри розовый язык (вместо круглого рта у лица happy)"""
    import bmesh
    o=[q for q in h.extra if q.type=='MESH' and abs(q.scale[0]-1.25)<.01]
    if not o:return
    o=o[0];p=o.location.copy();q=o.rotation_euler.to_quaternion();up=q@V((0,0,1));fw=q@V((0,-1,0));pk=m_('tongue','#ff7f86',.45)
    bm=bmesh.new();bm.from_mesh(o.data);[setattr(v,'co',V((v.co.x,v.co.y,v.co.z))) for v in bm.verts];bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.045),plane_no=(0,0,1),clear_outer=True);bmesh.ops.holes_fill(bm,edges=bm.edges);bm.to_mesh(o.data);bm.free();o.scale=(1.45,.22,1.35);o.location=p+up*.05
    t=ball(p-up*.062+fw*.012,.075,pk,(1.25,.32,.62),o.rotation_euler[:]);t.visible_shadow=False;h.extra.append(t)

# Вещи из wear2 с тканями вместо гладкого пластика
import wear2
FAB=dict(w23=('#fff6e6',.8,110,.35,.04,.3),vest=('#9a55e0',.38,30,.10,.08,.15,None,.22),vestin=('#5c2ca6',.8,80,.3),zip=('#ffe9c4',.45,160,.5,.04,.0),pgreen=('#7d8f3a',.9,70,.6,.16,.35),pgreen2=('#5f7029',.9,70,.6,.16,.35),ptan=('#cf8a34',.5,45,.3,.14,.0,None,.1),pbrown=('#7a4c24',.6,45,.35,.16,.0),ppur=('#8648d8',.7,90,.45,.08,.3),ppur2=('#5f2cab',.75,90,.4,.08,.3),pig=('#5468c2',.95,60,.7,.12,.7),pig2=('#414f98',.95,60,.7,.12,.7),pigw=('#b4bbd8',.95,60,.6,.10,.7),pigy=('#ffbf1c',.85,100,.4,.08,.4),pigs=('#3576d8',.8,110,.5,.08,.3),vsole=('#fff8ea',.45,40,.1,.05,.0),vdark=('#2a2a30',.85,90,.4,.1,.2),skicream=('#ffe9c8',.6,60,.15,.06,.1),skistrap=('#b8430c',.85,140,.6,.12,.3))
def fabrics():
    for n,a in FAB.items():cloth(n,*a)
