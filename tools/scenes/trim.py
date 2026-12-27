# Какая часть каждого кадра нужна игре -> site/new/trim.js. python trim.py ../../site/new
# Остальное игра не держит в памяти: у героя там тот же фон, он уже нарисован, а у прозрачных картинок пусто. Запускать после make.py
import glob,json,sys,numpy as np
from PIL import Image
N=sys.argv[1].rstrip('/')+'/';IMG=N+'img/';B=json.loads(open(N+'tips.js').read().split('BOX = ',1)[1].split(';')[0]);ROWS=12
files=lambda s:sorted(glob.glob(f'{IMG}{s}[0-9][0-9].webp'));name=lambda f:f[len(IMG):-5]
# Кадр режем на ROWS полос, и у каждой своя ширина: герой с удочкой стоит наискосок, и в общей рамке почти всё пустое.
# side: на сколько точек фон шире сцены слева. smooth: кадр плавно сменяется соседним, поэтому полоса захватывает и соседей
def scene(back,side,box,sets,smooth):
    F=Image.open(IMG+back).convert('RGB');x0,y0=round(box[0]*2)+side,round(box[1]*2);out={}
    for s in sets:
        for f in files(s):
            i=Image.open(f).convert('RGB');w,h=i.size;d=np.abs(np.asarray(i,'i2')-np.asarray(F.crop((x0,y0,x0+w,y0+h)),'i2')).max(2)>12
            d=d[:h//2*2,:w//2*2].reshape(h//2,2,w//2,2).sum((1,3))>2;d[1:-1,1:-1]&=sum(np.roll(d,a,(0,1)) for a in((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)))[1:-1,1:-1]>1          # одиночные точки это шум сжатия
            rows=[]
            for r in range(ROWS):
                xs=np.where(d[max(0,h*r//ROWS//2-4):h*(r+1)//ROWS//2+4].any(0))[0];rows.append([max(0,int(xs[0])*2-8),min(w,int(xs[-1])*2+10)] if len(xs) else None)
            out[name(f)]=[w,h,rows]
    raw=dict(out)
    for s in smooth:
        names=[k for k in raw if k[:-2]==s]
        for i,k in enumerate(names):
            near=[raw[names[j%len(names)]][2] for j in(i-1,i,i+1)];out[k]=[*raw[k][:2],[(lambda L:[min(a for a,_ in L),max(b for _,b in L)] if L else None)([n[r] for n in near if n[r]]) for r in range(ROWS)]]
    return {k:[w,h,[[a,b-a] if (a,b)!=(0,0) else 0 for a,b in(v or(0,0) for v in rows)]] for k,(w,h,rows) in out.items()}
# Прозрачные картинки и луч (он на чёрном): где на картинке что-то есть, в точках большой картинки
def solid(sets):
    out={}
    for s in sets:
        for f in files(s):
            i=Image.open(f);a=np.asarray(i.convert("RGBA"))[...,3]>3 if i.mode=="RGBA" else np.asarray(i).max(2)>6;xs=np.where(a.sum(0)>1)[0];ys=np.where(a.sum(1)>1)[0];w,h=i.size
            x,y=max(0,int(xs[0])-4)//8*8,max(0,int(ys[0])-4)//8*8;out[name(f)]=[w,h,x,y,min(w,int(xs[-1])+5)-x,min(h,int(ys[-1])+5)-y]
    return out
museum=scene('home00.webp',0,B['low'],['low','idle','err'],['low','idle']);fishing={**scene('bg00.webp',320,B['hero'],['sidle','pull','hold','whip','serr'],['sidle']),**scene('bg00.webp',320,B['joy'],['joy'],[]),**scene('bg00.webp',320,B['door'],['door'],[])}
cut=solid(['head','beam','foam','burst','kclaw','kfing','ktoy','kgold','kcar','kcord','knear'])
for n,d in(('museum',museum),('fishing',fishing)):
    for s in dict.fromkeys(k[:-2] for k in d):v=[x for k,x in d.items() if k[:-2]==s];print(n,s,len(v),round(sum(w*h*4 for w,h,_ in v)*.39/1e6,1),'->',round(sum(r[1]*h/ROWS*4 for w,h,R in v for r in R if r)*.39/1e6,1),'МБ в малом размере')
for s in('head','beam','foam','burst'):v=[x for k,x in cut.items() if k[:-2]==s];print(s,len(v),round(sum(a*b*4 for a,b,*_ in v)*.39/1e6,1),'->',round(sum(w*h*4 for *_,w,h in v)*.39/1e6,1))
dump=lambda v:json.dumps(v,separators=(',',':'))
open(N+'trim.js','w').write('// Посчитано в tools/scenes/trim.py: какая часть кадра с героем отличается от фона.\n// [ширина и высота кадра, полосы сверху вниз: [слева, ширина] или 0, если там один фон]\nexport const TRIM = '+dump(dict(museum=museum,fishing=fishing))+';\n// Где у картинки не пусто: [ширина и высота всей, слева, сверху, ширина, высота]\nexport const CUT = '+dump(cut)+';\n')
