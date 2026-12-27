# Картинки вещей для гардероба: вещь одна, на прозрачном фоне. python icons.py [вещь,вещь]
import sys;sys.path[:0]=['.']
from lib import *
import wear,wear2,hd
wear.ITEMS.update(bomber=('top',hd.bomber),keds=('shoes',hd.keds),star=('key',hd.star))
from bpy_extras.object_utils import world_to_camera_view as w2c
from PIL import Image
setup(480,480,40,'#dfe4ff',.75);h=Hero();hd.fabrics();sc=bpy.context.scene;sc.render.film_transparent=True;V_=V
sun((.45,.75,-.75),3.2,'#fff3e0',8);area((-3,-6,5),(0,0,1.5),260,4,'#ffffff');c=camera((0,-15,2.4),(0,0,2.0),60);cd=c.data;cd.type='ORTHO'
only=sys.argv[1].split(',') if len(sys.argv)>1 else list(wear.ITEMS)
std=[o for k in wear.BASEWEAR for o in wear.slot(h,k)];T0=wear.slot(h,'top');from mathutils import Matrix;h.rig.matrix_world=Matrix.Identity(4);h.rig.data.pose_position='REST';bpy.context.view_layer.update();made={n:((f(h,T0) if k=='pack' else f(h)) if f else wear.slot(h,k)) for n,(k,f) in wear.ITEMS.items() if n in only};h.rig.data.pose_position='POSE';hd.skin(h)
allp=[o for o in h.parts if o.type!='ARMATURE']+[o for L in made.values() for o in L]
for n in only:
    k=wear.ITEMS[n][0];h.pose(yaw={'top':-14,'shoes':-32,'key':0,'glasses':-24,'phones':-24,'pack':150}[k],hands=((.78,-.02,1.32),(-.78,-.02,1.32)),face='smile')
    for o in allp+h.extra:o.hide_render=o not in made[n]
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();P=[]
    for o in made[n]:e=o.evaluated_get(dg);P+=[e.matrix_world@v.co for v in list(e.data.vertices)[::3]]
    lo=[min(p[i] for p in P) for i in range(3)];hi=[max(p[i] for p in P) for i in range(3)];m=V([(a+b)/2 for a,b in zip(lo,hi)]);cd.ortho_scale=max(hi[0]-lo[0],hi[2]-lo[2])*1.12
    c.location=m+V((0,-9,3.0 if k=='shoes' else 1.4));c.rotation_euler=(m-c.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'/tmp/icon-{n}.png';bpy.ops.render.render(write_still=True)
    Image.open(f'/tmp/icon-{n}.png').convert('RGBA').resize((240,240),Image.LANCZOS).save(f'../../site/new/img/wear/icon-{n}.webp',quality=92)
