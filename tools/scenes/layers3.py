# Герой слоями. Тело без сменных вещей и каждая вещь отдельной прозрачной картинкой.
# Всё, что стоит перед вещью (рука, удочка, тумба), вырезает её само, поэтому любую вещь можно надеть без остальных.
# WEAR=bomber,star какие вещи снимать (по умолчанию все), BASE=0 фон и тело не снимать, BG=0 не снимать только фон.
# full=False: тело вместе с куском фона (box). full=True: фон целиком без героя (его тень остаётся), тело отдельным слоем body.
import bpy,os,json
from bpy_extras.object_utils import world_to_camera_view as w2c
import wear
class Layers:
    tops=('jersey','bomber','vest')         # у майки 23 та же форма, что у красной
    def __init__(s,h,box=None,full=False,W=1920,H=1080,link=None):
        s.h=h;s.box=box;s.full=full;s.W,s.H=W,H;s.out=os.environ['O'];s.base=os.environ.get('BASE','1')=='1';s.pos={};s.tag=os.environ.get('TAG','0')
        C=bpy.context.scene.collection;s.std={k:wear.slot(h,k) for k in wear.BASEWEAR};s.items={};s.env0=[o.name for o in C.objects if o.type in('MESH','CURVE','META','FONT') and o not in h.parts and o not in h.extra]
        from mathutils import Matrix;h.rig.matrix_world=Matrix.Identity(4);h.rig.data.pose_position='REST';bpy.context.view_layer.update()      # лепим в позе покоя
        s.on={};want=[n for n in os.environ.get('WEAR',','.join(wear.ITEMS)).split(',') if n]
        for n in want:
            k,f=wear.ITEMS[n]
            if k!='pack':s.items[n]=(k,f(h) if f else s.std[k])
        for n in want:                          # лямки рюкзака ложатся по кофте, поэтому он снимается с каждой своей
            k,f=wear.ITEMS[n]
            if k=='pack':
                for t in s.tops:
                    if t in s.items:s.items[f'{n}_{t}']=(k,f(h,s.items[t][1]));s.on[f'{n}_{t}']=s.items[t][1]
        h.rig.data.pose_position='POSE';bpy.context.view_layer.update()
        s.stdall=[o for L in s.std.values() for o in L];s.new=[o for _,L in s.items.values() for o in L if o not in s.stdall];s.body=[o for o in h.parts if o not in s.stdall and o.type!='ARMATURE' and not o.hide_render]
        if link:
            for o in s.new:link.objects.link(o)
        for o in s.new:o.hide_render=True
        s.r=bpy.context.scene.render
    def border(s,b):
        r=s.r;r.use_border=r.use_crop_to_border=bool(b)
        if b:r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b
    def shot(s,n):s.r.filepath=s.out+n+os.environ.get('EXT','.png');bpy.ops.render.render(write_still=True)
    def part(s,name,n,L):
        """снять только L, обрезав по размеру"""
        bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();P=[];sc=bpy.context.scene
        for o in L:
            if o.type=='MESH' or o.type=='CURVE':
                e=o.evaluated_get(dg);m=e.to_mesh();P+=[w2c(sc,sc.camera,e.matrix_world@v.co) for v in list(m.vertices)[::3]];e.to_mesh_clear()
        x0=max(0,int(min(p.x for p in P)*s.W)-5);x1=min(s.W,int(max(p.x for p in P)*s.W)+6);y0=max(0,int((1-max(p.y for p in P))*s.H)-5);y1=min(s.H,int((1-min(p.y for p in P))*s.H)+6)
        if x1-x0<4 or y1-y0<4:return
        s.border(((x0+.5)/s.W,(x1+.5)/s.W,1-(y1-.5)/s.H,1-(y0-.5)/s.H));s.shot(f'{name}-{n}');s.pos.setdefault(n,{})[name]=(x0,y0)
    def go(s,name,held=(),front=()):
        """held: что герой держит (снимается вместе с телом). front: временные предметы сцены, пыль например.
        Лампу среди них камере не показываем, иначе поверх предмета ляжет светлый круг."""
        ex=[o for o in list(s.h.extra)+list(held) if o.type!='LIGHT'];env=[bpy.context.scene.objects[n] for n in s.env0 if n in bpy.context.scene.objects]+list(front)
        for o in s.new:o.hide_render=True
        for o in s.stdall:o.hide_render=False;o.visible_camera=False
        if s.base:
            for o in (s.body+ex if s.full else []):o.visible_camera=False
            s.border(None if s.full else s.box)
            if os.environ.get('BG','1')=='1' or not s.full:s.shot(name)
            for o in s.body+ex:o.visible_camera=True
        s.r.film_transparent=True
        for o in env:o.is_holdout=True
        if s.base and s.full:s.part(name,'body',s.body+ex)
        for o in s.body+ex:o.is_holdout=True
        for n,(k,L) in s.items.items():
            for o in s.stdall:o.visible_camera=o in L;o.hide_render=o in s.std.get(k,[]) and o not in L
            T=s.on.get(n,[])
            for o in s.new:o.hide_render=o not in L and o not in T
            for o in T:o.is_holdout=True;o.visible_camera=True
            s.part(name,n,L)
            for o in T:o.is_holdout=False
        for o in env+s.body+ex:o.is_holdout=False
        for o in s.stdall:o.visible_camera=True
        s.r.film_transparent=False
        for n,d in s.pos.items():               # съёмку могли прервать и продолжить: места уже снятых кадров не теряем
            f=f'{s.out}pos-{n}@{s.tag}.json';old=json.load(open(f)) if os.path.exists(f) else {}
            json.dump({**old,**d},open(f,'w'))
        open(f'{s.out}{name}.ok','w').close()
    def truth(s,name,outfit):
        """тот же кадр в этом наряде целиком: с ним сверяем кадр, собранный из слоёв"""
        L=[o for n in outfit for o in s.items[n][1]];K={s.items[n][0] for n in outfit}
        for o in s.new:o.hide_render=o not in L
        for k in K:
            for o in s.std.get(k,[]):o.hide_render=o not in L
        s.border(s.box);s.shot(name)
