# Рука героя для упражнений с пальцами: перчатка, но с пятью пальцами, потому что у самого героя варежки. python hand.py fist|pinch файл.png [сэмплы] [процент]
import sys;sys.path.insert(0,'.');A=sys.argv[:]
from lib import *
import wear2
def glove(P,m,cuff,arm,joint,loc,rot,s=1):
    """P: пальцы, у каждого точки суставов. Капсулы и ладонь сливаются в одно мягкое тело"""
    os=[]
    for name,F in P.items():
        rs=[.25,.245,.225,.20] if name=='thumb' else [.225,.22,.21,.195]
        E=[F[0]*2-F[1]]+list(F)+[F[-1]*2-F[-2]]          # суставы сгибаем плавно
        for i in range(len(F)-1):
            a,b,c,d=E[i:i+4]
            for k in range(13):t=k/12;os.append(ball(b*(1-t)*(1-t)*(1+2*t)+c*t*t*(3-2*t)+(c-a)*.36*t*(1-t)*(1-t)-(d-b)*.36*t*t*(1-t),rs[i]+(rs[i+1]-rs[i])*t,m,seg=24))
    for j in range(25):                 # ладонь: частые шары, поэтому она гладкая
        for i in range(9):u=i/4-1;t=j/24;os.append(ball((u*(.24+.20*min(1,t*1.8)),.03*u*u,.05+.82*t),.29,m,(1,.9,1),seg=24))
    bpy.context.view_layer.update();import bmesh;bm=bmesh.new()
    for o in os:
        d=o.data.copy();d.transform(o.matrix_basis);bm.from_mesh(d);bpy.data.objects.remove(o)
    d=bpy.data.meshes.new('glove');bm.to_mesh(d);g=link(bpy.data.objects.new('glove',d),m);r=g.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.022;r.use_smooth_shade=True;q=g.modifiers.new('s','SMOOTH');q.factor=.5;q.iterations=14
    L=[g,lathe([(.30,-.30),(.37,-.29),(.415,-.2),(.415,-.1),(.37,-.01),(.28,0)],cuff,(0,0,-.04),64,sub=2),lathe([(.27,-1.1),(.27,-.2)],arm,(0,0,0),64),ball((0,0,-1.10),.32,joint)]
    e=bpy.data.objects.new('hand',None);link(e);e.location=loc;e.rotation_euler=[R(v) for v in rot];e.scale=(s,)*3
    for o in L:o.parent=e
def finger(x,z,angles,spread=0,ls=(.40,.30,.24)):
    p=V((x,0,z));P=[p];a=0
    for l,da in zip(ls,angles):a+=R(da);p=p+V((math.sin(R(spread))*l,-math.sin(a)*l,math.cos(a)*l));P.append(p)
    return P
X=dict(little=(-.52,.88,.84),ring=(-.18,.97,1.0),middle=(.17,.99,1.08),index=(.51,.93,1.0))
def hand(kind):
    P={}
    for n,(x,z,k) in X.items():
        ls=[v*k for v in(.38,.28,.22)]
        P[n]=finger(x,z,dict(open=(4,6,6),fist=(78,98,62),pinch=dict(little=(6,14,12),ring=(12,20,16),middle=(22,28,20)).get(n,(0,0,0)))[kind],dict(little=-15,ring=-5,middle=5,index=15)[n]*(0 if kind=='fist' else 1),ls)
    if kind=='pinch':P['index']=[V((.50,0,.93)),V((.86,-.24,1.24)),V((1.18,-.46,1.10)),V((1.22,-.56,.84))]
    P['thumb']=[V(p) for p in dict(open=((.36,-.05,.28),(.74,-.14,.52),(.99,-.2,.80),(1.14,-.22,1.02)),fist=((.36,-.12,.26),(.66,-.44,.42),(.42,-.74,.56),(.04,-.82,.60)),pinch=((.36,-.08,.24),(.80,-.28,.22),(1.12,-.48,.38),(1.22,-.60,.62)))[kind]]
    return P
def main(what,out,q,pc):
    s=setup(1240 if what=='fist' else 900,860,q,world='#cfd3ff',strength=.8,transparent=True);s.render.resolution_percentage=pc
    h=Hero();g=bpy.data.materials['02 Sea glass']                     # тот же цвет, что у варежек
    for o in h.parts:o.hide_render=True
    cu=g;b=mat('b','#2f55e6',.4,coat=.3);k=mat('k','#2a2328',.5)
    if what=='fist':glove(hand('open'),g,cu,b,k,(-1.2,.25,0),(0,-7,-6));glove(hand('fist'),g,cu,b,k,(1.2,-.1,.05),(0,5,-14),1.1);camera((0,-9,1.3),(.10,0,.36),61)
    else:glove(hand('pinch'),g,cu,b,k,(0,0,0),(0,-4,-22),1);camera((0,-9,1.3),(.22,0,.32),87)
    area((-3.5,-6,6),(0,0,.8),820,2.4,'#fff1e0');area((4.5,-5,2),(0,0,.6),260,4,'#dfe2ff');area((2.5,4,4.5),(0,0,.8),260,2,'#ffffff')
    s.render.filepath=out;bpy.ops.render.render(write_still=True)
if __name__=='__main__':main(A[1],A[2],int(A[3]) if len(A)>3 else 128,int(A[4]) if len(A)>4 else 100)
