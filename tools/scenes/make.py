# Снятые кадры -> картинки игры. Нужны pillow и ffmpeg. python make.py fishing|museum|closet папка_с_кадрами папка_site/new [что: bg,crop,alpha,wear,clip]
# Каждая картинка в двух размерах: img/ для ноутбука и телевизора (кадр 2560) и img/s/ для телефона (кадр 1600).
import sys,os,re,json,glob,math,subprocess
from multiprocessing import Pool
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
GAME,SRC,SITE=sys.argv[1],sys.argv[2].rstrip('/')+'/',sys.argv[3].rstrip('/')+'/';WHAT=(sys.argv[4] if len(sys.argv)>4 else 'bg,crop,alpha,wear,clip').split(',')
R,H,S=*((2160,1600) if GAME=="closet" else (2560,1440)),.625;IMG=SITE+'img/'
BOX=dict(hero=(.18,.645,.41,1),joy=(.18,.515,.41,1),foam=(.60,.86,.29,.765),door=(.515,.74,.405,.955),low=(.12,.46,.10,.74),head=(.78,1,.70,1))      # слева, справа, снизу, сверху
CROP=dict(fishing=dict(idle='hero',pull='hero',hold='hero',whip='hero',err='hero',joy='joy',door='door'),museum=dict(low='low',idle='low',err='low'),closet={})[GAME]
ALPHA=dict(fishing=('item','fr','foam','burst','shade','hook'),museum=('head',),closet=())[GAME]
NAME=lambda k:'s'+k if GAME=='fishing' and k in('idle','err') else k          # у двух игр есть кадры idle и err
BG=dict(fishing='bg00',museum='home',closet='stand00')[GAME]
CURVE=[min(255,max(0,int(255*(.5+(x/255-.5)*1.07-.03*math.sin(x/255*6.283)*.35)))) for x in range(256)]*3
fl=lambda v:int(v+1e-3)
def rect(b):x,y=fl(b[0]*R),H-fl(b[3]*H);return x,y,fl(b[1]*R),H-fl(b[2]*H)
def tone(i):return ImageEnhance.Color(i.point(CURVE)).enhance(1.03)
def sharp(i):return i.filter(ImageFilter.UnsharpMask(1.2,45,2))
def grade(i,k=.26,thr=205):
    w,h=i.size;b=i.point(lambda v:max(0,v-thr)*255//(255-thr)).resize((w//4,h//4));g=ImageChops.add(b.filter(ImageFilter.GaussianBlur(R/320)),b.filter(ImageFilter.GaussianBlur(R/90)),1.6).resize((w,h),Image.BICUBIC).point(lambda v:int(v*k));return sharp(tone(ImageChops.screen(i,g)))
def tone_alpha(i):
    """то же для прозрачной картинки: под прозрачным краем продолжаем цвет, чтобы не было тёмной каймы"""
    a=i.getchannel('A');c=i.convert('RGB');p=Image.composite(c,Image.new('RGB',c.size),a);w=a
    f=p.filter(ImageFilter.GaussianBlur(3));m=w.filter(ImageFilter.GaussianBlur(3));import numpy as np
    n=(np.asarray(f,np.float32)*255/np.maximum(np.asarray(m,np.float32),1)[...,None]).clip(0,255).astype('uint8');c=Image.composite(c,Image.fromarray(n),a.point(lambda v:255 if v>200 else v));c=sharp(tone(c));c.putalpha(a);return c
def small(i):return i.resize((max(1,round(i.width*S)),max(1,round(i.height*S))),Image.LANCZOS)
def save(i,n,q=88):
    for d,j in((IMG,i),(IMG+'s/',small(i))):os.makedirs(os.path.dirname(d+n),exist_ok=True);j.save(d+n+'.webp',quality=q,method=4)
def plain():
    i=Image.open(SRC+BG+'.webp').convert('RGB');x=(i.width-R)//2;return i.crop((x,0,x+R,H))
def crop(a):      # кусок с героем кладём на фон, обрабатываем вместе и вырезаем обратно, край растушёван в готовый фон
    f,n,b=a;x0,y0,x1,y1=rect(b);M=160;X0,Y0,X1,Y1=max(0,x0-M),max(0,y0-M),min(R,x1+M),min(H,y1+M);raw=plain().crop((X0,Y0,X1,Y1));im=Image.open(f).convert('RGB');at=(x0-X0,y0-Y0,x0-X0+im.width,y0-Y0+im.height)
    e=22;m=Image.new('L',im.size,0);m.paste(255,(e if x0 else 0,e if y0 else 0,im.width-(e if x1<R else 0),im.height-(e if y1<H else 0)));m=m.filter(ImageFilter.GaussianBlur(9));full=raw.copy();full.paste(im,at[:2],m)
    d=Image.open(SRC+'done.png').crop((x0,y0,x1,y1));save(Image.composite(grade(full).crop(at),d,m.point(lambda v:min(255,v*2))),n)
def alpha(a):
    f,n=a
    if n.startswith('shade'):save(Image.open(f).convert('RGBA'),n)
    else:save(tone_alpha(Image.open(f).convert('RGBA')),n)
def wear(n):
    P={}
    for g in glob.glob(SRC+f'pos-{n}@*.json'):P.update(json.load(open(g)))
    L=[]
    for k,(x,y) in sorted(P.items()):
        im=Image.open(f'{SRC}{k}-{n}.webp').convert('RGBA');b=im.getchannel('A').point(lambda v:255 if v>3 else 0).getbbox();kind,i=re.match(r'([a-z]+)(\d+)',k).groups()
        if b:o=rect(BOX[CROP[kind]])[:2] if kind in CROP else (0,0);L.append((NAME(kind)+i,tone_alpha(im).crop(b),x+b[0]-o[0],y+b[1]-o[1]))
    W,T=2400,3400;x=y=h=q=0;A=[]
    for k,im,dx,dy in sorted(L,key=lambda a:-a[1].height):
        if x+im.width>W:x=0;y+=h+4;h=0
        if y+im.height>T:x=y=h=0;q+=1
        A.append((k,im,x,y,dx,dy,q));x+=im.width+4;h=max(h,im.height)
    for f in glob.glob(f'{IMG}wear/{GAME}-{n}-*.webp')+glob.glob(f'{IMG}s/wear/{GAME}-{n}-*.webp'):os.remove(f)
    if not A:return n,dict(sheets=0)
    for t in range(q+1):
        B=[a for a in A if a[6]==t];I=Image.new('RGBA',(max(a[2]+a[1].width for a in B),max(a[3]+a[1].height for a in B)))
        for k,im,x,y,*_ in B:I.paste(im,(x,y))
        save(I,f'wear/{GAME}-{n}-{t}',86)
    return n,dict(sheets=q+1,**{k:[x,y,im.width,im.height,dx,dy,t] for k,im,x,y,dx,dy,t in sorted(A,key=lambda a:a[0])})
def clip(name):
    fs=sorted(glob.glob(f'{SRC}{name}[0-9][0-9].webp'));tag='-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv'.split();os.makedirs(IMG+'s',exist_ok=True);P=[]
    for d,w,h,c4,c9 in((IMG,R,H,18,27),(IMG+'s/',1600,900,19,28)):
        for c,e in((f'-c:v libx264 -crf {c4} -preset slow -g 12 -movflags +faststart','.mp4'),(f'-c:v libvpx-vp9 -crf {c9} -b:v 0 -g 24 -row-mt 1 -cpu-used 4','.webm')):
            P.append(subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{R}x{H}','-r','24','-i','-','-vf',f'scale={w}:{h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',*tag,*c.split(),d+name+e],stdin=subprocess.PIPE))
    with Pool(3) as pool:
        for b in pool.imap(frame,fs,2):
            for p in P:p.stdin.write(b)
    for p in P:p.stdin.close();assert p.wait()==0
def frame(f):return grade(Image.open(f).convert('RGB')).tobytes()
def beam(f):      # только прибавка света: кадр с лучом минус тот же зал без луча
    n=os.path.basename(f)[:-5];i=Image.open(f).convert('RGB').resize((1280,720),Image.LANCZOS);z=plain().resize((1280,720),Image.LANCZOS);save(ImageChops.subtract(i,z).filter(ImageFilter.GaussianBlur(1)).point(lambda v:max(0,v-4)),n,82)
def files(kinds):return [(f,m[1],m[2]) for f in sorted(glob.glob(SRC+'*.webp')) if (m:=re.match(r'([a-z]+)(\d\d)\.webp$',os.path.basename(f))) and m[1] in kinds]
if __name__=='__main__':
    if 'bg' in WHAT:
        i=grade(Image.open(SRC+BG+'.webp').convert('RGB'));save(i,dict(fishing='bg00',museum='home00',closet='closet00')[GAME],90);x=(i.width-R)//2;i.crop((x,0,x+R,H)).save(SRC+'done.png',compress_level=1)
    with Pool(4) as P:
        if 'crop' in WHAT:P.map(crop,[(f,NAME(k)+i,BOX[CROP[k]]) for f,k,i in files(CROP)])
        if 'alpha' in WHAT:P.map(alpha,[(f,k+i) for f,k,i in files(ALPHA)]);P.map(beam,[f for f,_,_ in files(('beam',))])
        if 'wear' in WHAT:
            js=SITE+'wear-data.js';data=json.loads(open(js).read().split('= ',1)[1].rstrip(';\n')) if os.path.exists(js) else {}
            data[GAME]=dict(P.map(wear,sorted({re.search(r'pos-(.+)@',f)[1] for f in glob.glob(SRC+'pos-*@*.json')}),1))
            open(js,'w').write('// Посчитано в Blender: где в картинке img/wear/<игра>-<вещь>-<лист>.webp лежит каждый кадр и куда его класть на героя\n// кадр: [слева, сверху, ширина, высота, куда x, куда y, лист], в точках снятого кадра (игры 2560 на 1440, шкаф 2160 на 1600)\nexport const WEAR = '+json.dumps(data,separators=(',',':'))+';\n')
        if 'bg' in WHAT and GAME!='closet':
            js=SITE+'tips.js';old=re.search(r'TIPS = (.+);',open(js).read())[1] if os.path.exists(js) else '{}';t={}
            for f in glob.glob(SRC+'tips-*.json'):t.setdefault(os.path.basename(f).split('-')[1],{}).update(json.load(open(f)))
            T={n:[(round(.5+(d[k][0]-.5)/1.047,4),round(.4022+(d[k][1]-.4022)/1.047,4)) for k in sorted(d)] for n,d in t.items()} or json.loads(old)
            B={k:[round(v*1280/R,3) for v in(x0,y0,x1-x0,y1-y0)] for k,(x0,y0,x1,y1) in((k,rect(b)) for k,b in BOX.items())}
            open(js,'w').write('// Посчитано в Blender вместе с кадрами.\n// BOX: где на сцене 1280 на 720 лежат вырезанные куски (слева, сверху, ширина, высота)\nexport const BOX = '+json.dumps(B)+';\n// TIPS: где кончик удочки на каждом кадре (доли ширины и высоты), от него рисуем леску\nexport const TIPS = '+json.dumps(T)+';\n')
    if 'clip' in WHAT and GAME=='museum':
        for n in('run','final'):clip(n)
