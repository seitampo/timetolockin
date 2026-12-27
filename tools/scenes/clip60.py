# Промежуточные кадры для роликов музея, часть 2. python clip60.py run|final папка_с_кадрами папка_depth ../../site/new -> ролики 60 кадров в секунду
# python clip60.py glide папка_с_кадрами папка_depth ../../site/new -> glide.js: путь героя между позами и повороты луча
# Зал едет только вбок, поэтому по глубине точно известно, где каждая его точка была на соседних снятых кадрах. Нужны opencv, OpenEXR и ffmpeg
import sys,json,glob,subprocess
from multiprocessing import Pool
from functools import lru_cache
import numpy as np,cv2,OpenEXR
WHAT,SRC,D,SITE=sys.argv[1],*(p.rstrip('/')+'/' for p in sys.argv[2:5]);W,H=2560,1440;cv2.setNumThreads(1)
LAST=dict(run=48,final=89);COUNT=dict(run=120,final=225)      # перебежка кончается кадром home, он же её начало
sys.argv=['make.py','museum',SRC,SITE];MAKE={'__name__':'make'};exec(open('make.py').read(),MAKE)
def meta(w):
    m={}
    for f in glob.glob(f'{D}{w}-*.json'):m.update(json.load(open(f)))
    return m
def glide():
    short=lambda v:int(r) if (r:=round(v,2))==int(r) else r;path={}
    for w,n in COUNT.items():
        M=meta(w);last=dict(run=47,final=89)[w];path[w]=[]
        for k in range(n):t=min(round(k*.4,1),last);j=min(last,int(k*.4+.5));a,b=M[f'{t:05.1f}'],M[f'{float(j):05.1f}'];path[w].append([j,short((a[1]-b[1])*1280),short((a[2]-b[2])*720)])
    open(SITE+'glide.js','w').write('// Посчитано в tools/scenes: smooth.py и clip60.py. Ролики идут в 60 кадров в секунду, а позы героя сняты в 24.\n// PATH: для каждого кадра ролика номер ближайшей позы и на сколько её сдвинуть на сцене 1280 на 720\nexport const PATH = '+json.dumps(path,separators=(',',':'))+';\n// AIM: вокруг какой точки поворачивается камера охраны и куда она смотрит на каждом снятом кадре (в радианах)\nexport const AIM = '+json.dumps(json.load(open(D+'aim.json')))+';\n')
class Cam:
    def __init__(s,c):s.R=np.array(c[:3],'f8');s.f=c[3]/c[4]*W;s.c=((W-1)/2,(H-1)/2);y,x=np.mgrid[0:H,0:W].astype('f4');s.X=(x-s.c[0])/s.f;s.Y=-(y-s.c[1])/s.f
    def shift(s,d,dx):       # точка кадра на глубине d. Камера сдвинута на dx: где эта точка там и на какой глубине. Ось z камеры смотрит назад
        t=s.R.T@np.array([dx,0,0]);px=s.X*d-t[0];py=s.Y*d-t[1];z=d+t[2];return (px/z*s.f+s.c[0]).astype('f4'),(-py/z*s.f+s.c[1]).astype('f4'),z.astype('f4')
if WHAT!='glide':M=meta(WHAT);CAM=Cam(M['cam'])
@lru_cache(3)
def shot(i):return cv2.imread(SRC+('home' if WHAT=='run' and i==48 else f'{WHAT}{i:02d}')+'.webp')[...,:3]
@lru_cache(3)
def read(t):
    with OpenEXR.File(f'{D}{WHAT}{t:05.1f}.exr') as f:p=f.parts[0].channels;a=p[next(iter(p))].pixels;a=(a[...,0] if a.ndim==3 else a).astype('f4')
    a[a<=0]=200;return a
def between(t):      # кадр в момент t: точки берём из обоих соседних снятых, но только оттуда, где их ничто не загораживает
    i=int(t+1e-6);f=t-i
    if f<1e-3 or i>=LAST[WHAT]:return shot(min(i,LAST[WHAT]))
    d=read(t);x=M[f'{t:05.1f}'][0];total=weight=0
    for j,share in((i,1-f),(i+1,f)):
        end=WHAT=='run' and j==48;mx,my,z=CAM.shift(d,(10.4 if end else M[f'{float(j):05.1f}'][0])-x);c=cv2.remap(shot(j),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f4')
        q=cv2.remap(read(0.0 if end else float(j)),mx,my,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT,borderValue=-1);ok=cv2.GaussianBlur(cv2.erode((abs(q-z)<.12+.01*z).astype('f4'),np.ones((3,3),'u1')),(3,3),0);k=(share*(ok+1e-3))[...,None];total=total+c*k;weight=weight+k
    return np.clip(total/weight+.5,0,255).astype('uint8')
def one(k):return MAKE['grade'](MAKE['Image'].fromarray(between(min(round(k*.4,1),LAST[WHAT]))[...,::-1])).tobytes()
if __name__=='__main__':
    if WHAT=='glide':glide();sys.exit()
    tag='-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv'.split();P=[];I=SITE+'img/'
    for d,w,h,c4,c9 in((I,W,H,19,29),(I+'s/',1600,900,21,31)):
        for c,e in((f'-c:v libx264 -crf {c4} -preset slow -g 30 -movflags +faststart','.mp4'),(f'-c:v libvpx-vp9 -crf {c9} -b:v 0 -g 60 -row-mt 1 -cpu-used 4','.webm')):
            P.append(subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-vf',f'scale={w}:{h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',*tag,*c.split(),d+WHAT+e],stdin=subprocess.PIPE))
    with Pool(4) as pool:
        for b in pool.imap(one,range(COUNT[WHAT]),1):
            for p in P:p.stdin.write(b)
    for p in P:p.stdin.close();assert p.wait()==0
