# Промежуточные кадры для роликов музея, часть 1 (Blender). Сами кадры сняты в 24, ролик идёт в 60: полную съёмку не повторяем.
# python smooth.py run|final номер всего : глубина зала для моментов между кадрами и путь героя, 1 сэмпл, около 5 секунд на кадр
# python smooth.py aim                   : куда смотрят камера охраны и её луч на каждом снятом кадре
# Всё складывает в папку DEPTH. Дальше работает clip60.py
import sys,os,json,math;sys.path.insert(0,'.');A=sys.argv[:];OUT=os.environ['DEPTH'].rstrip('/')+'/';os.environ.update(WEAR='',O=OUT);os.makedirs(OUT,exist_ok=True)
import bpy;src=open('./mus8.py',encoding='utf-8').read().split("\nif __name__=='__main__'")[0];sys.argv=['mus8.py'];G={'__name__':'m','__file__':'mus8.py'};exec(compile(src,'mus8.py','exec'),G)
from bpy_extras.object_utils import world_to_camera_view as w2c
from mathutils import Vector as V
def aim():
    cam=G['camera'](G['CAM'],G['TO'],51);sc=bpy.context.scene;sc.render.resolution_x=2560;sc.render.resolution_y=1440;bpy.context.view_layer.update();H=G['HEAD']
    T=[V((4.6,-1.9,0)),V((.5,-1.9,0)),V((G['HX']-.05,G['Y']+.9,2.95)),V((-7.4,G['Y']+.9,3.6))]      # те же точки, что в mus8.py
    P=lambda p:(lambda c:(c.x*1280,(1-c.y)*720))(w2c(sc,cam,p))
    def angle(u):x=u*3;i=min(2,int(x));d=(T[i].lerp(T[i+1],x-i)-H).normalized();a,b=P(H),P(H+d*3);v=math.atan2(b[1]-a[1],b[0]-a[0]);return round(v+(2*math.pi if v<0 else 0),4)
    json.dump(dict(at=[round(v,1) for v in P(H)],beam=[angle(i/15) for i in range(16)],head=[angle(i/31) for i in range(32)]),open(OUT+'aim.json','w'))
class Time(float):      # имя кадра: 012.4 вместо 12
    def __format__(s,_):return f'{float(s):05.1f}'
st={};info={};pose=G['Hero'].pose
def moved(s,*a,**k):st['loc']=k.get('loc');return pose(s,*a,**k)
def shoot(s,name,**k):      # вместо картинки снимаем расстояние до камеры, без героя
    sc=bpy.context.scene;vl=bpy.context.view_layer
    if 'mat' not in st:
        m=bpy.data.materials.new('depth');m.use_nodes=True;n,l=m.node_tree.nodes,m.node_tree.links;n.clear();c=n.new('ShaderNodeCameraData');e=n.new('ShaderNodeEmission');o=n.new('ShaderNodeOutputMaterial');l.new(c.outputs['View Z Depth'],e.inputs[0]);l.new(e.outputs[0],o.inputs[0])
        st['mat']=m;vl.material_override=m;cy=sc.cycles;cy.samples=1;cy.use_denoising=False;cy.use_adaptive_sampling=False;cy.max_bounces=0;cy.pixel_filter_type='BOX';cy.filter_width=.01;s.c.data.dof.use_dof=False;sc.view_settings.view_transform='Raw'
        for o in sc.objects:
            if o.type=='LIGHT' or any(q.material and q.material.name.startswith('shaftM') for q in getattr(o,'material_slots',[])):o.hide_render=True
        I=sc.render.image_settings;I.file_format='OPEN_EXR';I.color_mode='RGB';I.color_depth='32';I.exr_codec='ZIP';sc.world=None
    for o in s.h.parts+s.h.extra+list(s.held):o.hide_render=True
    if not s.held:
        for o in sc.objects:
            if o.parent and o.parent.name=='GEM' and o.type!='LIGHT':o.hide_render=False
    vl.update();p=w2c(sc,s.c,V((st['loc'][0],st['loc'][1],st['loc'][2]+1.6)));info[name[len(WHAT):]]=[s.c.location.x,p.x,1-p.y,bool(s.held)];info['cam']=[list(r) for r in s.c.matrix_world.to_3x3()]+[s.c.data.lens,s.c.data.sensor_width,s.c.data.shift_x,s.c.data.shift_y]
    sc.render.filepath=OUT+name+'.exr';bpy.ops.render.render(write_still=True);json.dump(info,open(f'{OUT}{WHAT}-{A[2]}.json','w'))
WHAT=A[1]
if WHAT=='aim':aim()
else:
    last=dict(run=47,final=89)[WHAT];T=sorted({round(k*.4,1) for k in range(int((last+1)/.4+.001)) if k*.4<=last+.6}|{float(i) for i in range(last+1)})
    G['Hero'].pose=moved;G['Stage'].out=shoot;G['main'](WHAT,[Time(t) for t in T[int(A[2])::int(A[3])]],(1,1),1)
