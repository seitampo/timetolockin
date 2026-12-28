# Снятые кадры -> картинки игры. Нужен pillow. python make.py fishing|museum|crane|claw|closet|room|call папка_с_кадрами папка_site/new [что: bg,crop,alpha,wear]. Потом trim.py, а ролики музея делает clip60.py
# Каждая картинка в двух размерах: img/ для ноутбука и телевизора (кадр 2560) и img/s/ для телефона (кадр 1600).
import sys,os,re,json,glob,math
from multiprocessing import Pool
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
GAME,SRC,SITE=sys.argv[1],sys.argv[2].rstrip('/')+'/',sys.argv[3].rstrip('/')+'/';WHAT=(sys.argv[4] if len(sys.argv)>4 else 'bg,crop,alpha,wear').split(',')
R,H,S=*dict(closet=(2160,1600),room=(2160,1584),call=(2160,1584)).get(GAME,(2560,1440)),.625;IMG=SITE+'img/'
BOX=dict(hero=(.18,.645,.41,1),joy=(.18,.515,.41,1),foam=(.60,.86,.29,.765),door=(.515,.74,.405,.955),low=(.12,.46,.10,.74),head=(.78,1,.70,1))      # слева, справа, снизу, сверху
CROP=dict(fishing=dict(idle='hero',pull='hero',hold='hero',whip='hero',err='hero',joy='joy',door='door'),museum=dict(low='low',idle='low',err='low')).get(GAME,{})
ALPHA=dict(fishing=('item','fr','foam','burst','shade','hook'),museum=('head',),claw=('claw','fing','toy','gold','car','cord','near')).get(GAME,())
NAME=lambda k:'s'+k if GAME=='fishing' and k in('idle','err') else k          # у двух игр есть кадры idle и err
BG=dict(fishing='bg00',crane='bg00',museum='home',closet='stand00',claw='bg00').get(GAME,'hero00')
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
def contact(i):
    """герой упирается в сундук и ковёр, под ним там чернота. Подкладываем тот же кусок без героя (clean), от тени остаётся мягкое пятно"""
    if not os.path.exists(SRC+'clean.webp'):return i
    import numpy as np;c=Image.open(SRC+'clean.webp').convert('RGB');a,_,_,d=dict(room=(.25,.70,.12,.45),call=(.33,.63,.12,.32))[GAME];at=(int(a*R),H-int(d*H));o=i.crop((*at,at[0]+c.width,at[1]+c.height));f=lambda q:np.asarray(q.convert('L'),np.float32)+2
    k=Image.fromarray((np.clip(f(o)/f(c),.42,1)*255).astype('uint8'));k=ImageChops.darker(k,k.filter(ImageFilter.GaussianBlur(14)));soft=ImageChops.multiply(c,Image.merge('RGB',[k.filter(ImageFilter.GaussianBlur(5))]*3))
    m=Image.fromarray((f(o)/f(c)<.5).astype('uint8')*255).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(6));i.paste(soft,at,m);return i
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
    if n.startswith('knear'):i=Image.open(SRC+'done.png').convert('RGB');i.putalpha(Image.open(f).convert('RGBA').getchannel('A'));save(i,n)      # ближний ряд кучи это сам фон, вырезанный по форме игрушек
    elif n.startswith('shade'):save(Image.open(f).convert('RGBA'),n)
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
def beam(f):      # только прибавка света: кадр с лучом минус тот же зал без луча
    n=os.path.basename(f)[:-5];i=Image.open(f).convert('RGB').resize((1280,720),Image.LANCZOS);z=plain().resize((1280,720),Image.LANCZOS);save(ImageChops.subtract(i,z).filter(ImageFilter.GaussianBlur(1)).point(lambda v:max(0,v-4)),n,82)
def files(kinds):return [(f,m[1],m[2]) for f in sorted(glob.glob(SRC+'*.webp')) if (m:=re.match(r'([a-z]+)(\d\d)\.webp$',os.path.basename(f))) and m[1] in kinds]
# «Переезд на кране»: каждая картинка со своим местом на сцене -> site/new/crane-data.js
def shadow(name):  # насколько вещь затеняет комнату: чёрная картинка, прозрачность по отношению двух снимков
    import numpy as np;f=lambda n:np.asarray(Image.open(f'{SRC}{n}-{name}.webp' if name=='hero' else f'{SRC}{n}{name}.webp').convert('RGB').filter(ImageFilter.GaussianBlur(2)),np.float32)+3
    k=np.clip((1-(f('dark')/f('clear')).mean(2)-.05)*1.06,0,.75);u=lambda n:np.minimum(1,np.minimum(np.arange(n),np.arange(n)[::-1])/50);k=k*u(k.shape[0])[:,None]*u(k.shape[1]);o=Image.new('RGBA',k.shape[::-1],(22,20,58,0));o.putalpha(Image.fromarray((k*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(4)));return o
def spot(n):return json.load(open(f'{SRC}at-{n}.json'))
def crane(a):
    src,out=a
    if src.startswith('shade'):i,at=shadow(src[6:]),spot('dark-hero' if src=='shade-hero' else 'dark'+src[6:])
    else:
        i,at=Image.open(f'{SRC}{src}.webp').convert('RGBA'),spot(src)
        if src.startswith('put'):       # низ ножек утоплен в пол, туда не попадает свет: чёрное убираем, на экране это закрыл бы пол
            r,g,b_,a_=i.split();k=ImageChops.lighter(ImageChops.lighter(r,g),b_).point(lambda v:255 if v<14 else 0);i.putalpha(ImageChops.subtract(a_,k.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7))))
        i=tone_alpha(i)
    b=i.getchannel('A').point(lambda v:255 if v>3 else 0).getbbox();i=i.crop(b);save(i.resize((i.width//4,i.height//4),Image.LANCZOS) if src.startswith('shade') else i,out);return out,[(at[0]+b[0])/2,(at[1]+b[1])/2,(b[2]-b[0])/2,(b[3]-b[1])/2]
if __name__=='__main__':
    if GAME=='crane' and 'alpha' in WHAT:
        L=[('crane00','crane00'),('truck00','truck00'),('hook00','chook00'),('shade-hero','cshade00')]+[(f'shade-{i:02d}',f'shad{i:02d}') for i in range(8)]+[(f'{k}{i:02d}',)*2 for k in('hang','load','put') for i in range(8)]
        with Pool(4) as P:D=dict(P.map(crane,L))
        T={}
        for f in glob.glob(SRC+'tips-*.json'):T.setdefault(os.path.basename(f).split('-')[1],{}).update(json.load(open(f)))
        open(SITE+'crane-data.js','w').write('// Посчитано в Blender вместе с картинками (tools/scenes/crane.py и make.py).\n// AT: где картинка лежит на сцене 1280 на 720 (слева, сверху, ширина, высота)\nexport const AT = '+json.dumps(D)+';\n// KEY: верх ключа героя на каждом кадре, туда цепляется крюк\nexport const KEY = '+json.dumps({k:[[round(v[j][0]*1280,1),round(v[j][1]*720,1)] for j in sorted(v)] for k,v in T.items() if k in('tug','cheer','snag','fly','sit')})+';\n')
    if 'bg' in WHAT:
        i=grade(contact(Image.open(SRC+BG+'.webp').convert('RGB')));save(i,dict(fishing='bg00',museum='home00',crane='cbg00',claw='kbg00').get(GAME,GAME+'00'),90);x=(i.width-R)//2;i.crop((x,0,x+R,H)).save(SRC+'done.png',compress_level=1)
    with Pool(4) as P:
        if 'crop' in WHAT:P.map(crop,[(f,NAME(k)+i,BOX[CROP[k]]) for f,k,i in files(CROP)])
        if 'alpha' in WHAT:P.map(alpha,[(f,('k' if GAME=='claw' else '')+k+i) for f,k,i in files(ALPHA)]);P.map(beam,[f for f,_,_ in files(('beam',))])
        if 'wear' in WHAT:
            js=SITE+'wear-data.js';data=json.loads(open(js).read().split('= ',1)[1].rstrip(';\n')) if os.path.exists(js) else {}
            data[GAME]=dict(P.map(wear,sorted({re.search(r'pos-(.+)@',f)[1] for f in glob.glob(SRC+'pos-*@*.json')}),1))
            open(js,'w').write('// Посчитано в Blender: где в картинке img/wear/<игра>-<вещь>-<лист>.webp лежит каждый кадр и куда его класть на героя\n// кадр: [слева, сверху, ширина, высота, куда x, куда y, лист], в точках снятого кадра (игры 2560 на 1440, шкаф 2160 на 1600, главная 2160 на 1584)\nexport const WEAR = '+json.dumps(data,separators=(',',':'))+';\n')
        if 'bg' in WHAT and GAME in('fishing','museum'):
            js=SITE+'tips.js';old=re.search(r'TIPS = (.+);',open(js).read())[1] if os.path.exists(js) else '{}';t={}
            for f in glob.glob(SRC+'tips-*.json'):t.setdefault(os.path.basename(f).split('-')[1],{}).update(json.load(open(f)))
            T={n:[(round(.5+(d[k][0]-.5)/1.047,4),round(.4022+(d[k][1]-.4022)/1.047,4)) for k in sorted(d)] for n,d in t.items()} or json.loads(old)
            B={k:[round(v*1280/R,3) for v in(x0,y0,x1-x0,y1-y0)] for k,(x0,y0,x1,y1) in((k,rect(b)) for k,b in BOX.items())}
            open(js,'w').write('// Посчитано в Blender вместе с кадрами.\n// BOX: где на сцене 1280 на 720 лежат вырезанные куски (слева, сверху, ширина, высота)\nexport const BOX = '+json.dumps(B)+';\n// TIPS: где кончик удочки на каждом кадре (доли ширины и высоты), от него рисуем леску\nexport const TIPS = '+json.dumps(T)+';\n')
