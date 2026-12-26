# Острова: скалы ярусами, трава шапкой с подтёками, пляж, пальмы, домик, маяк. Слева далёкие горы в дымке.
import math,random
def zmat(name,cols,z0,z1,step=False,rough=.8,noise_=.1,emit=0):
    m=mat(name,'#ffffff',rough,noise=noise_,scale=.6,emit=emit);n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    c=hcol(n,l,cols,z0,z1)
    if step:c.node.color_ramp.interpolation='CONSTANT'
    l.new(c,b.inputs['Base Color'])
    if emit:l.new(c,b.inputs['Emission Color'])
    return m
def outline(a,seed,k=.10):return 1+k*math.sin(2*a+seed)+k*.7*math.sin(3*a+seed*2.3)+k*.35*math.sin(5*a+seed*1.7)
def mesa(c,rx,ry,h,rock_,grass,seed,cap=.8,N=160,drip=None):
    x,y,z=c;v=[];f=[];lv=[(1.12,0),(1.07,.10),(1.0,.22),(1.03,.30),(1.03,.50),(.96,.56),(.97,.80),(.93,1.0)];kk=max(7,int((rx+ry)*1.9))
    for r,t in lv:
        for i in range(N):
            a=2*math.pi*i/N;o=outline(a,seed)*r*(.93+.07*abs(math.sin(kk*a/2+.6*math.sin(t*3+seed)))**.6);v.append((x+rx*o*math.cos(a),y+ry*o*math.sin(a),z+h*t))
    for j in range(len(lv)-1):
        for i in range(N):q=(i+1)%N;f.append((j*N+i,j*N+q,(j+1)*N+q,(j+1)*N+i))
    smooth(mesh('mesa',v,f,rock_))
    v=[];f=[];d=drip or max(8,int((rx+ry)*1.5));g=[(.90,-.55,1),(1.03,-.50,1),(1.10,-.25,1),(1.10,.10,.3),(1.03,.42,0),(.85,.62,0),(.5,.78,0),(.02,.85,0)]
    for r,dz,w in g:
        for i in range(N):
            a=2*math.pi*i/N;o=outline(a,seed)*r;s=abs(math.sin(d*a/2+seed))**.7*(.65+.35*math.sin(3*a+seed));v.append((x+rx*o*math.cos(a),y+ry*o*math.sin(a),z+h+cap*(dz-w*.95*s)))
    for j in range(len(g)-1):
        for i in range(N):q=(i+1)%N;f.append((j*N+i,j*N+q,(j+1)*N+q,(j+1)*N+i))
    smooth(mesh('cap',v,f,grass));return z+h+cap*.75
def surfline(c,rx,ry,seed,m,r=.13):
    tube([(c[0]+rx*outline(a,seed)*math.cos(a),c[1]+ry*outline(a,seed)*math.sin(a),.12) for a in [2*math.pi*i/48 for i in range(48)]],r,m,closed=True)
def palm(x,y,z,s,seed,lean=.3):
    q=random.Random(seed);tr=mat('palmt','#c98a55',.7);le=mat('palml','#3fbf4a',.5,coat=.2);le2=mat('palml2','#2b9f48',.5,coat=.2);P=[(x+lean*s*3.2*(t**1.6),y,z+3.4*s*t) for t in [i/6 for i in range(7)]];tube(P,.2*s,tr,radii=[1.35,1.05,.95,.88,.82,.78,.8]);tx,ty,tz=P[-1]
    for i in range(9):
        a=2*math.pi*i/9+q.uniform(-.15,.15);L=q.uniform(1.75,2.15)*s;v=[];f=[];n=9
        for j in range(n):
            t=j/(n-1);d=L*t;zz=tz+.75*s*math.sin(t*2.5)-1.05*s*t*t;w=.36*s*math.sin(math.pi*min(1,.12+t*.88))**.7;cx,cy=tx+d*math.cos(a),ty+d*math.sin(a)*.8;nx,ny=-math.sin(a),math.cos(a)
            v+=[(cx+nx*w,cy+ny*w,zz-.16*s),(cx,cy,zz+.05*s),(cx-nx*w,cy-ny*w,zz-.16*s)]
        for j in range(n-1):k=3*j;f+=[(k,k+1,k+4,k+3),(k+1,k+2,k+5,k+4)]
        o=smooth(mesh('leaf',v,f,(le,le2)[i%2]));sd=o.modifiers.new('s','SOLIDIFY');sd.thickness=.07*s
    for i in range(3):ball((tx+.2*s*math.cos(i*2.1),ty-.2*s,tz-.12*s+.08*s*math.sin(i*2.1)),.17*s,mat('coco','#7a4a2c',.5))
def tree(x,y,z,s,m,m2):
    tube([(x,y,z-.2),(x,y,z+.9*s)],.17*s,mat('palmt','#c98a55',.7),bez=False);ball((x,y,z+1.7*s),1.0*s,m,(1,1,.92));ball((x-.62*s,y-.3*s,z+1.35*s),.62*s,m2);ball((x+.66*s,y-.25*s,z+1.45*s),.58*s,m2);ball((x+.1*s,y-.5*s,z+2.25*s),.55*s,m)
def hut(x,y,z,s):
    w=mat('hw','#fff3dd',.6);r=mat('hr','#ff6a4d',.4,coat=.3);d=mat('hd','#3b7fd9',.4,coat=.3);box((x,y,z+.7*s),(2.0*s,1.7*s,1.5*s),w,.08*s)
    o=mesh('roof',[(x-1.35*s,y-1.2*s,z+1.35*s),(x+1.35*s,y-1.2*s,z+1.35*s),(x+1.35*s,y+1.2*s,z+1.35*s),(x-1.35*s,y+1.2*s,z+1.35*s),(x-1.1*s,y,z+2.6*s),(x+1.1*s,y,z+2.6*s)],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4),(0,3,2,1)],r);bv=o.modifiers.new('b','BEVEL');bv.width=.12*s;bv.segments=3
    box((x-.45*s,y-.88*s,z+.5*s),(.5*s,.1*s,.95*s),d,.05*s);box((x+.45*s,y-.88*s,z+.8*s),(.5*s,.1*s,.5*s),mat('hy','#ffe07a',.4,emit=1.0),.05*s)
def isl():
    rk=zmat('rockR',['#d9704f','#f2966c','#e07a56','#f7ab7e','#e88860','#f9b88c'],0,9,True);gr=mat('grassR','#62cf45',.75,noise=.12,scale=.7);gr2=mat('grassR2','#7fdc4e',.75,noise=.12,scale=.7);sd=mat('sandR','#ffe2a6',.85,noise=.06,scale=1);fm=mat('foamR','#ffffff',.5,emit=.35)
    def sand(c,rx,ry,h,seed):
        N=96;v=[];f=[];g=[(1.0,-.6),(.97,.05),(.86,.55),(.6,.9),(.02,1.0)]
        for r,t in g:
            for i in range(N):a=2*math.pi*i/N;o=outline(a,seed)*r;v.append((c[0]+rx*o*math.cos(a),c[1]+ry*o*math.sin(a),h*t))
        for j in range(len(g)-1):
            for i in range(N):q=(i+1)%N;f.append((j*N+i,j*N+q,(j+1)*N+q,(j+1)*N+i))
        smooth(mesh('sand',v,f,sd));surfline(c,rx*1.0,ry*1.0,seed,fm)
    n0=set(bpy.context.scene.collection.objects)
    sand((25,57,0),16.5,7.5,.9,1.0)
    t1=mesa((27,61,.3),9.5,4.6,3.0,rk,gr,2.0);t2=mesa((31.5,63,2.6),6.4,3.8,4.6,rk,gr2,.6)
    t3=mesa((17.2,58.5,.3),2.6,2.0,1.5,rk,gr2,3.1,.6)
    lighthouse(27.6,61.6,t2-.25,.66)
    b1=mat('bush','#37a845',.8,noise=.15,scale=1);b2=mat('bush2','#4fc04c',.8,noise=.15,scale=1)
    hut(21.3,59.2,t1-.35,1.0);tree(24.6,60.2,t1-.25,.95,b1,b2);tree(33.6,61.6,t2-.2,1.35,b1,b2);tree(37,62,t2-.4,1.1,b2,b1)
    for x,y,z,s in((19.2,57.8,t1-.3,.45),(23.1,58.0,t1-.3,.5),(29.9,60.2,t2-.25,.6),(31.0,60.0,t2-.3,.45)):ball((x,y,z+.2*s),s,b2);ball((x+.8*s,y,z),.75*s,b1)
    palm(13.6,55.5,.7,1.15,3,-.32);palm(15.4,55.0,.7,.85,5,.30);palm(23.8,52.6,.7,.95,8,-.22)
    for x,y,s in((19.0,52.6,.55),(20.0,52.2,.35),(30,51.6,.7)):rock((x,y,.5),(s*1.2,s,s*.8),rk,x,.25,3)
    for o in bpy.context.scene.collection.objects:
        if o not in n0:o.location.x-=3.2
    # слева: горы вдали, светлее и холоднее, чтобы герой перед ними читался
    hz=zmat('hazeM',['#86b79c','#8f9fc6','#a793d6','#c9a8e2','#ffe3ea'],.3,10.5,False,.95,.05,.22);hz2=zmat('hazeM2',['#79bd8d','#8fcf9b','#a9dba6'],0,2.6,False,.95,.05,.18)
    def peak(x,y,R_,h,seed):
        N=96;L=16;v=[];f=[]
        for j in range(L):
            t=j/(L-1);r=(1-t)**1.25*(1-.10*math.sin(t*9))+.10*(1-t)**.4*t+.045*(1-t**8)
            for i in range(N):a=2*math.pi*i/N;o=r*(1+.13*math.sin(5*a+seed)*(1-t*.5)+.06*math.sin(9*a+seed*2+t*3));v.append((x+R_*o*math.cos(a),y+R_*.6*o*math.sin(a),h*t))
        for j in range(L-1):
            for i in range(N):q=(i+1)%N;f.append((j*N+i,j*N+q,(j+1)*N+q,(j+1)*N+i))
        f.append(tuple((L-1)*N+i for i in range(N)));smooth(mesh('peak',v,f,hz))
    peak(-35,104,10,10.2,1);peak(-26.5,102,7.5,6.6,2.6);peak(-45,106,8.5,6.0,4)
    for x,sx,h,s in((-43,9,1.9,1),(-33,10,1.5,2),(-22.5,7,1.7,3),(-52,7,2.2,5)):rock((x,97,0),(sx,4,h),hz2,s,.18)
    ps=mat('hsand','#ffe9c0',.9,emit=.12);rock((-34,95.5,0),(21,3.2,.42),ps,2,.12)
