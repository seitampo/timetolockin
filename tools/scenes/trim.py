# Какая часть каждого кадра с героем отличается от фона -> site/new/trim.js. python trim.py ../../site/new
# Остальное игра не держит в памяти: там тот же фон, он уже нарисован. Запускать после make.py
import glob,json,sys,numpy as np
from PIL import Image
N=sys.argv[1].rstrip('/')+'/';IMG=N+'img/';B=json.loads(open(N+'tips.js').read().split('BOX = ',1)[1].split(';')[0])
# side: на сколько точек фон шире сцены слева. smooth: кадр плавно сменяется соседним, поэтому рамка захватывает и соседей.
# over: кадр проявляется поверх любого из этих наборов, поэтому накрывает их все
def scene(back,side,box,sets,smooth,over={}):
    F=Image.open(IMG+back).convert('RGB');x0,y0=round(box[0]*2)+side,round(box[1]*2);out={}
    for s in sets:
        for f in sorted(glob.glob(f'{IMG}{s}[0-9][0-9].webp')):
            i=Image.open(f).convert('RGB');w,h=i.size;d=np.abs(np.asarray(i,'i2')-np.asarray(F.crop((x0,y0,x0+w,y0+h)),'i2')).max(2)>12
            d=d[:h//2*2,:w//2*2].reshape(h//2,2,w//2,2).sum((1,3))>2;ys=np.where(d.sum(1)>1)[0];xs=np.where(d.sum(0)>1)[0]          # одиночные точки это шум сжатия
            out[f[len(IMG):-5]]=[max(0,int(xs[0])*2-8),max(0,int(ys[0])*2-8),min(w,int(xs[-1])*2+10),min(h,int(ys[-1])*2+10),w,h]
    raw=dict(out)
    def join(k,L):out[k]=[min(v[0] for v in L),min(v[1] for v in L),max(v[2] for v in L),max(v[3] for v in L),*raw[k][4:]]
    for s in smooth:
        names=[k for k in raw if k[:-2]==s]
        for i,k in enumerate(names):join(k,[raw[names[j%len(names)]] for j in(i-1,i,i+1)])
    for s,under in over.items():
        for k in raw:
            if k[:-2]==s:join(k,[v for n,v in raw.items() if n[:-2] in under])
    return {k:[v[0],v[1],v[2]-v[0],v[3]-v[1],v[4],v[5]] for k,v in out.items()}
museum=scene('home00.webp',0,B['low'],['low','idle','err'],['low','idle'],{'err':['low','idle','err']})
fishing={**scene('bg00.webp',320,B['hero'],['sidle','pull','hold','whip','serr'],['sidle'],{'serr':['sidle','pull','hold','whip','serr']}),**scene('bg00.webp',320,B['joy'],['joy'],[])}
for n,d in(('museum',museum),('fishing',fishing)):print(n,len(d),round(sum(v[4]*v[5]*4 for v in d.values())/1e6),'->',round(sum(v[2]*v[3]*4 for v in d.values())/1e6),'МБ')
open(N+'trim.js','w').write('// Посчитано в tools/scenes/trim.py: какая часть кадра с героем отличается от фона [слева, сверху, ширина, высота, ширина и высота всего кадра]\nexport const TRIM = '+json.dumps(dict(museum=museum,fishing=fishing),separators=(',',':'))+';\n')
