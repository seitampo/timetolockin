# Ролики музея для телевизора: кадры картинками подряд в одном файле. python reel.py ../../site/new
# Телевизор обычно играет только одно видео сразу, а у нас уже идёт картинка с телефона. Поэтому ролик ему не даём (Reel в frames.js)
# Файл: сколько кадров, длина каждого в байтах (uint32, младший байт первым), потом сами кадры в WebP. 30 кадров в секунду. Нужны ffmpeg и Pillow
import sys,io,struct,subprocess
from multiprocessing import Pool
from PIL import Image
W,H=1600,900;I=sys.argv[1].rstrip('/')+'/img/'
def pack(raw):b=io.BytesIO();Image.frombytes('RGB',(W,H),raw).save(b,'WEBP',quality=80,method=4);return b.getvalue()
def frames(name):
    p=subprocess.Popen(['ffmpeg','-v','error','-i',f'{I}{name}.mp4','-vf',f"select='not(mod(n,2))',scale={W}:{H}:flags=lanczos:in_color_matrix=bt709:in_range=tv,format=rgb24",'-vsync','0','-f','rawvideo','-'],stdout=subprocess.PIPE)
    while raw:=p.stdout.read(W*H*3):yield raw
    assert p.wait()==0
if __name__=='__main__':
    for name in('run','final'):
        with Pool(4) as pool:list_=list(pool.imap(pack,frames(name),2))
        open(f'{I}s/{name}.reel','wb').write(struct.pack(f'<{len(list_)+1}I',len(list_),*map(len,list_))+b''.join(list_));print(name,len(list_),sum(map(len,list_))//1024,'КБ')
