# Зал музея для телевизора, часть 2: из снятого в hall_film.py делает файлы img/s/run.hall и final.hall
# python hall.py pack папка папка_depth ../../site/new      собрать файлы. Папка depth осталась от smooth.py, там путь камеры
# node hall_shots.mjs папка                                 снять, как пустой зал выглядит в игре
# python hall.py marks папка папка_depth ../../site/new     найти следы героя (тень, отражение, пыль): чем кадры ролика отличаются от пустого зала. Потом ещё раз pack
# В конце можно назвать только run или final
# Файл .hall: сколько частей, длина каждой (uint32), сами части: описание, точки, грани, картинки зала, расстояния до камеры, голая стена, следы
# Нужны ffmpeg, opencv, OpenEXR и Pillow
import sys,os,json,glob,struct,pickle,subprocess
from multiprocessing import get_context
import numpy as np,cv2,OpenEXR
from PIL import Image
WHAT,F,DEPTH,SITE=sys.argv[1],*(p.rstrip('/')+'/' for p in sys.argv[2:5]);W,H=1600,900;CX,CY=(W-1)/2,(H-1)/2;LENS=51/36*W;EYE=(2.6,-17.2,5.2);STEP=10.4;cv2.setNumThreads(1)
WALL=(-7,21,0,7);WALL_Y,WALL_SIZE=3.2,(1024,256);GONE=117       # с какого кадра концовки алмаз у героя
webp=lambda a,q:cv2.imencode('.webp',a,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tobytes()
def data(name,key):return json.loads(open(SITE+name).read().split(key+' = ',1)[1].split(';\n')[0].rstrip().rstrip(';'))
def far(p):
    with OpenEXR.File(p) as f:c=f.parts[0].channels;a=c[next(iter(c))].pixels
    a=(a[...,0] if a.ndim==3 else a).astype('f4');a[a<=0]=200;return a
def picture(w,i):      # цвета как у остальных картинок сцены
    if i==0:return cv2.resize(cv2.imread(SITE+'img/home00.webp'),(W,H),interpolation=cv2.INTER_AREA)
    p=f'{F}{w}-hall{i}.png';p=p if os.path.exists(p) else f'{F}run-hall{i}.png'
    sys.argv=['make.py','museum',F,SITE];m={'__name__':'make'};exec(open('make.py').read(),m)
    return cv2.cvtColor(np.asarray(m['grade'](Image.open(p).convert('RGB').resize((2560,1440),Image.LANCZOS)).resize((W,H),Image.LANCZOS)),cv2.COLOR_RGB2BGR)
def bare(views,turn):      # стена без тумб и статуй одной длинной картинкой: она закрывает места, которые загорожены на обеих соседних картинках
    w,h=WALL_SIZE;x0,x1,z0,z1=WALL;x,z=np.meshgrid(x0+(np.arange(w)+.5)/w*(x1-x0),z1-(np.arange(h)+.5)/h*(z1-z0));C=[];S=[]
    for eye,img,d in views:
        q=np.stack([x-eye,np.full_like(x,WALL_Y-EYE[1]),z-EYE[2]],-1)@turn;k=-q[...,2];mx=(q[...,0]/k*LENS+CX).astype('f4');my=(-q[...,1]/k*LENS+CY).astype('f4')
        near=cv2.remap(cv2.erode(d,np.ones((9,9),'u1')),mx,my,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT,borderValue=-1);ok=(near>k-1.2)&(mx>2)&(mx<W-3)&(my>2)&(my<H-3)
        c=cv2.remap(img,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);s=c.sum(2,dtype='i4');s[~ok]=99999;C.append(c);S.append(s)
    C,S=np.stack(C),np.stack(S);n=(S<99999).sum(0);at=np.take_along_axis(np.argsort(S,0,kind='stable'),(n//2)[None].clip(0,len(C)-1),0);o=np.take_along_axis(C,at[...,None],0)[0];print('стена, не видно нигде',round(float((n==0).mean()),3));o=cv2.inpaint(o,(n==0).astype('u1'),3,cv2.INPAINT_TELEA)
    door=((o.min(2)>110)&(o[...,2]>235)&(x>12.5)).astype('u1');wide=cv2.dilate(door,np.ones((15,15),'u1'));inner=cv2.erode(door,np.ones((9,9),'u1'))      # свет двери чуть шире проёма: он в глубине, и у края проёма его не видно ни с одного места
    if inner.any():o[wide>0]=o[inner>0].mean(0)
    return o
def camera(w):       # где камера на каждом кадре ролика, посчитал smooth.py
    m={};[m.update(json.load(open(f))) for f in glob.glob(f'{DEPTH}{w}-*.json')];n,last=dict(run=(120,99),final=(225,89))[w];return [m[f'{min(round(k*.4,1),last):05.1f}'][0]-EYE[0] for k in range(n)]
def pack(w):
    g=np.load(f'{F}{w}-shape.npz');eyes=[float(x)-EYE[0] for x in g['x']];n=len(eyes);I=[picture(w,i) for i in range(n)];D=[far(f'{F}{w}-far{i}.exr') for i in range(n)]
    ends=w=='run'        # зал повторяется, поэтому перебежка кончается первой же картинкой
    if ends:eyes.append(STEP);I.append(I[0]);D.append(D[0])
    wall=bare([(e+EYE[0],i,d) for e,i,d in zip(eyes,I,D)],g['turn'])
    if ends:I.pop();D.pop()
    lo,hi=1/40,1/12;code=lambda d:np.round(np.clip((1/d[::2,::2]-lo)/(hi-lo),0,1)*255).astype('u1')
    maps=[cv2.merge([code(d),code(d),code(cv2.erode(d,np.ones((5,5),'u1')))]) for d in D]      # красный с запасом вокруг предметов, зелёный точный
    v,t=g['v'],g['t'].astype('u2');low,high=v.min(0),v.max(0);p=np.zeros((len(v),4),'u2');p[:,:3]=np.round((v-low)/(high-low)*65535)
    path=[round(x,4) for x in camera(w)];p_=f'{F}{w}-marks.pkl';marks=pickle.load(open(p_,'rb')) if os.path.exists(p_) else []
    if w=='run':path[-1]=STEP
    about=dict(pictures=len(I),eyes=[round(e,4) for e in eyes],turn=g['turn'].tolist(),eye=EYE,lens=51/36,size=(high-low).tolist(),low=low.tolist(),far=[hi-lo,lo],faces=int(t.size),prize=int(g['prize'])*3,gone=GONE if w=='final' else len(path),path=path,bare=[WALL[0],1/(WALL[1]-WALL[0]),WALL[3],1/(WALL[3]-WALL[2])],trace=[m[0] if m else [0,0,0,0] for m in marks])
    parts=[json.dumps(about,separators=(',',':')).encode(),p.tobytes(),t.tobytes(),*(webp(i,88) for i in I),*(webp(m,101) for m in maps),webp(wall,84),*(m[1] if m else b'' for m in marks)]      # 101: без потерь
    open(f'{SITE}img/s/{w}.hall','wb').write(struct.pack(f'<{len(parts)+1}I',len(parts),*map(len,parts))+b''.join(parts));return w,sum(map(len,parts))//1024,'КБ',len(t),'граней',len(marks),'следов'
def frames(w):         # каждый второй кадр ролика: между ними следы сдвигает сама игра
    p=subprocess.run(['ffmpeg','-v','error','-i',f'{SITE}img/{w}.mp4','-vf',f"select='not(mod(n,2))',scale={W}:{H}:flags=area:in_color_matrix=bt709:in_range=tv,format=bgr24",'-vsync','0','-f','rawvideo','-'],stdout=subprocess.PIPE,check=True);return np.frombuffer(p.stdout,'u1').reshape(-1,H,W,3)
def mark(job):         # полупрозрачная картинка, которая из пустого зала делает снятый: следы и ничего больше
    w,k,I,(pose,dx,dy),body,cam,turn=job;B=cv2.imread(f'{F}{w}-shot{k}.png').astype('f4');I=I.astype('f4')
    bw,bh,x,y=body[2:6];x0,y0,x1,y1=(v*.625 for v in(x+dx*2,y+dy*2,x+dx*2+bw,y+dy*2+bh));box=lambda a,b,c,d,o:cv2.rectangle(o,(max(0,int(a)),max(0,int(b))),(int(c),min(H,int(d))),1,-1);o=lambda:np.zeros((H,W),'f4')
    zone=box(x0-190,y0+20,x1+120,y1+130,o());tail=box(0,540,x1,H,o())      # вокруг героя тень и отражение, за ним по полу пыль
    down=np.arange(H)[:,None]>CY;puff=((I.min(2)>80)&(I.max(2)-I.min(2)<70)&(np.abs(I-B).max(2)>22)&down).astype('u1');puff=cv2.morphologyEx(puff,cv2.MORPH_OPEN,np.ones((5,5),'u1'));puff=cv2.morphologyEx(puff,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))
    L=np.dstack([cv2.GaussianBlur((I-B)[...,c],(0,0),5) for c in range(3)]);strong=cv2.morphologyEx((np.abs(L).max(2)>9).astype('u1'),cv2.MORPH_OPEN,np.ones((9,9),'u1'));grow=lambda a,n:cv2.dilate(a,np.ones((n,n),'u1'))
    m=np.maximum(grow(strong,15)*zone,grow(puff,9)*np.maximum(tail,zone));m=cv2.GaussianBlur(m.astype('f4'),(0,0),4)*np.minimum(1,cv2.GaussianBlur(np.maximum(zone,tail),(0,0),25)*1.3)
    if w=='final' and k<GONE:      # искры алмаза, пока он стоит на тумбе
        g=np.array([11.0-cam-EYE[0],-.5-EYE[1],3.27-EYE[2]])@turn;gx,gy=g[0]/-g[2]*LENS+CX,-g[1]/-g[2]*LENS+CY
        if gx<W+100:m=np.maximum(m,cv2.GaussianBlur((grow(((I.min(2)>200)&(B.min(2)<150)).astype('u1'),5)*box(gx-140,gy-150,gx+150,gy+90,o())).astype('f4'),(0,0),1.5))
    if k==0 or m.max()<.05:return None
    half=lambda a:cv2.resize(a,(W//2,H//2),interpolation=cv2.INTER_AREA);I,B=half(B+(I-B)*m[...,None]),half(B);D=I-B
    a=np.clip(np.maximum(np.where(D<0,-D/np.maximum(B,1),0),np.where(D>0,D/np.maximum(255-B,1),0)).max(2)*1.15,0,1);a[a<.02]=0
    if a.max()<.05:return None
    C=np.clip(B+D/np.maximum(a,.02)[...,None],0,255);ys,xs=np.where(a>.03);l,r,t,b=max(0,xs.min()-1),xs.max()+2,max(0,ys.min()-1),ys.max()+2;i=np.dstack([C,a*255])[t:b,l:r].round().astype('u1')
    return [round(float(v)*1.6,1) for v in(l,t,i.shape[1],i.shape[0])],webp(i,82)
def marks(w,pool):
    I=frames(w);path=data('glide.js','PATH')[w];body=data('wear-data.js','WEAR')['museum']['body'];cam=camera(w);turn=np.load(f'{F}{w}-shape.npz')['turn']
    r=pool.map(mark,((w,2*i,f,path[2*i],body[f'{w}{path[2*i][0]:02d}'],cam[2*i],turn) for i,f in enumerate(I)),4);pickle.dump(r,open(f'{F}{w}-marks.pkl','wb'));return w,'следов',sum(m is not None for m in r),sum(len(m[1]) for m in r if m)//1024,'КБ'
if __name__=='__main__':
    ONLY=sys.argv[5:] or('run','final')
    if WHAT=='pack':
        for w in ONLY:print(*pack(w))
    else:
        with get_context('spawn').Pool(4) as pool:
            for w in ONLY:print(*marks(w,pool))
