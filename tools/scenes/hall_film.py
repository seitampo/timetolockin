# Зал музея для телевизора, часть 1 (Blender): пустой зал с нескольких мест перебежки, его глубина и простая форма.
# python hall_film.py run|final папка [shots|shape]   Без последнего слова делает всё. Одна картинка снимается около 3 минут без видеокарты
# Дальше работает hall.py. Как всё это показывает игра, написано в site/new/hall.js
import sys,os;sys.path.insert(0,'.');WHAT,OUT,PART=(*sys.argv[1:],'all')[:3];OUT=OUT.rstrip('/')+'/';LAST=WHAT=='final'
os.environ.update(WEAR='',O=OUT);os.environ.setdefault('PC','75');os.makedirs(OUT,exist_ok=True)
import bpy,numpy as np
from mathutils import Vector as V
src=open('./mus8.py',encoding='utf-8').read().split("\nif __name__=='__main__'")[0];sys.argv=['mus8.py'];G={'__name__':'m','__file__':'mus8.py'};exec(compile(src,'mus8.py','exec'),G)
N=6;STEP,CAM=G['STEP'],G['CAM'];SAMPLES=int(os.environ.get('SAMPLES','48'))      # мест шесть, а у двери ещё одно: там алмаз уже у героя

def hall():       # тот же зал, что в mus8.py, но без героя
    if not LAST:return G['Stage']((1,1),SAMPLES,hero=False)
    class Built(Exception):pass
    Stage=G['Stage'];first=Stage.__init__;keep={}
    def init(s,*a,**k):first(s,*a,**k);keep['s']=s
    def stop(s,*a,**k):raise Built      # дверь, вывеска, дорожка и алмаз построены внутри finale, снимать оно ещё не начало
    Stage.__init__=init;Stage.layers=stop
    try:G['finale']([0],(1,1),SAMPLES)
    except Built:pass
    s=keep['s']
    for o in s.h.parts+s.h.extra:o.hide_render=True
    bpy.data.objects['GEM'].location=(G['GX'],G['Y'],G['H']+1.05*G['GS']+.02);bpy.context.view_layer.update();return s
def made_of(o,*names):return any(m and m.name.split('.')[0].startswith(names) for m in o.data.materials)
s=hall();sc=bpy.context.scene;ALL=[o for o in sc.collection.objects if o.type in('MESH','CURVE','FONT')];GEM=[o for o in ALL if o.parent and o.parent.name=='GEM']
for o in GEM:o.hide_render|=made_of(o,'spark')       # искры рисуются вместе со следами героя
def gem(on):
    for o in GEM:o.hide_render=not on or made_of(o,'spark')
X=[CAM[0]+STEP*i/N for i in range(N+LAST)]
def shoot(tail,skip=0):
    for i,x in enumerate(X):
        if i<skip:continue
        gem(i<N);s.pan(x-CAM[0]);sc.render.filepath=f'{OUT}{WHAT}-{tail}{i}';bpy.ops.render.render(write_still=True);print('OK',tail,i,flush=True)
    gem(True)
def far():        # расстояние от камеры до каждой точки кадра
    m=bpy.data.materials.new('depth');m.use_nodes=True;n,l=m.node_tree.nodes,m.node_tree.links;n.clear();c=n.new('ShaderNodeCameraData');e=n.new('ShaderNodeEmission');o_=n.new('ShaderNodeOutputMaterial');l.new(c.outputs['View Z Depth'],e.inputs[0]);l.new(e.outputs[0],o_.inputs[0])
    bpy.context.view_layer.material_override=m;c=sc.cycles;c.samples=1;c.use_denoising=c.use_adaptive_sampling=False;c.max_bounces=0;c.pixel_filter_type='BOX';c.filter_width=.01;s.c.data.dof.use_dof=False;sc.view_settings.view_transform='Raw';sc.world=None
    r=sc.render;r.resolution_percentage=100;r.resolution_x,r.resolution_y=1600,900;I=r.image_settings;I.file_format='OPEN_EXR';I.color_mode='RGB';I.color_depth='32';I.exr_codec='ZIP'
    for o in sc.collection.objects:
        if o.type=='LIGHT' or o in ALL and made_of(o,'shaftM','star'):o.hide_render=True
    shoot('far')
def shape():      # форма для видеокарты: мелкие детали и так видны на картинках, а граней, которые камера не увидит, в файле нет
    P=[];T=[];prize=0;base=0;eyes=[np.array([x,CAM[1],CAM[2]]) for x in np.linspace(CAM[0],CAM[0]+STEP,9)];turn=np.array(s.c.matrix_world.to_3x3());use=[o for o in ALL if not o.hide_render and not made_of(o,'shaftM','star')]
    for o in use:
        for q in o.modifiers:
            if q.type=='BEVEL':q.segments=min(q.segments,3 if made_of(o,'marble') else 1)
            if q.type=='SUBSURF':q.levels=q.render_levels=min(1,q.render_levels)
        if o.type=='CURVE':o.data.bevel_resolution=min(1,o.data.bevel_resolution);o.data.resolution_u=min(4,o.data.resolution_u)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    for o in sorted(use,key=lambda o:o in GEM):       # алмаз в конце списка: когда герой его взял, рисуем форму без хвоста
        e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();v=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',v);t=np.empty(len(me.loop_triangles)*3,'i4');me.loop_triangles.foreach_get('vertices',t);v,t=v.reshape(-1,3),t.reshape(-1,3);e.to_mesh_clear()
        if not len(t):continue
        w=np.array(e.matrix_world);v=v@w[:3,:3].T+w[:3,3]
        if o.name.split('.')[0]=='ns':v[:,1]-=.6      # небо ставим на расстояние звёзд, иначе они двоились бы
        if len(t)>(300 if o.name.startswith('stone') else 1200):      # статуя
            u,to=np.unique(np.floor(v/.05).astype('i8'),axis=0,return_inverse=True);to=to.reshape(-1);v=np.stack([np.bincount(to,v[:,i])/np.bincount(to) for i in range(3)],1);t=to[t];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
        a,b,c=(v[t[:,i]] for i in range(3));side=np.cross(b-a,c-a)*np.sign(np.linalg.det(w[:3,:3]));mid=(a+b+c)/3;face=np.zeros(len(t),bool);on=face.copy()
        for y in eyes:
            face|=((y-mid)*side).sum(1)>-1e-4;q=(v-y)@turn;h=(q[:,0]/-q[:,2]*51/36)[t];k=(q[:,1]/-q[:,2]*51/36*16/9)[t];on|=(h.max(1)>-.53)&(h.min(1)<.53)&(k.max(1)>-.53)&(k.min(1)<.53)
        t=t[face&on]
        if not len(t):continue
        u,to=np.unique(t,return_inverse=True);P.append(v[u]);T.append(to.reshape(-1,3)+base);base+=len(u);prize+=len(t)*(o in GEM)
    assert base<65536;print('точек',base,'граней',sum(map(len,T)));np.savez(f'{OUT}{WHAT}-shape.npz',v=np.concatenate(P),t=np.concatenate(T),prize=prize,x=np.array(X),turn=turn)
if PART in('all','shots'):shoot('hall',1+LAST)      # самое первое место это картинка home, а второе у обеих перебежек одно и то же
if PART in('all','shape'):far();shape()
