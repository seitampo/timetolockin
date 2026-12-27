# Вещи героя в музее для телевизора: каждый кадр отдельной маленькой картинкой, все кадры вещи в одном файле. python pack.py ../../site/new
# Большой лист с кадрами надо распаковать целиком, это десятки мегабайт. Отсюда игра достаёт только те позы, которые сейчас нужны (Cast в wear.js)
# Файл как у reel.py: сколько кадров, длина каждого (uint32), сами кадры в WebP. Порядок кадров как в wear-data.js. Запускать после make.py
import sys,io,json,struct
from multiprocessing import Pool
from PIL import Image
N=sys.argv[1].rstrip('/')+'/';K=.625;DATA=json.loads(open(N+'wear-data.js').read().split('= ',1)[1].rstrip(';\n'))['museum']
def pack(item):
    at={k:v for k,v in DATA[item].items() if k!='sheets'};S=[Image.open(f'{N}img/wear/museum-{item}-{i}.webp').convert('RGBA') for i in range(DATA[item]['sheets'])];out=[]
    for x,y,w,h,_,_,q in at.values():
        b=io.BytesIO();S[q].crop((x,y,x+w,y+h)).resize((max(1,round(w*K)),max(1,round(h*K))),Image.LANCZOS).save(b,'WEBP',quality=86,method=4);out.append(b.getvalue())
    open(f'{N}img/s/wear/museum-{item}.pack','wb').write(struct.pack(f'<{len(out)+1}I',len(out),*map(len,out))+b''.join(out));return item,len(out),sum(map(len,out))//1024
if __name__=='__main__':
    with Pool(4) as pool:
        for r in pool.imap(pack,DATA):print(*r,'КБ')
