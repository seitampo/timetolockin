# Картинки для упражнений с пальцами из рисунка автора: рука в трёх позах на прозрачном фоне. Нужен pillow.
# python tools/hand_img.py рука-три-позы.png site/img/hero
import sys
from PIL import Image,ImageChops,ImageFilter
im=Image.open(sys.argv[1]).convert('RGBA');out=sys.argv[2].rstrip('/')+'/'
# вокруг руки остались почти прозрачные точки от вырезания: оставляем только саму руку и её мягкий край
a=im.getchannel('A');near=a.point(lambda v:255 if v>150 else 0).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9));im.putalpha(ImageChops.multiply(a,near))
def cut(x0,x1):
    c=im.crop((x0,0,x1,im.height));return c.crop(c.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox())
palm,fist,pinch=cut(0,680),cut(680,1250),cut(1250,im.width);gap=70;H=max(palm.height,fist.height)
both=Image.new('RGBA',(palm.width+gap+fist.width,H));both.paste(palm,(0,H-palm.height));both.paste(fist,(palm.width+gap,H-fist.height))      # запястья на одной линии: ладонь, потом кулак
for n,i in(('fist',both),('pinch',pinch)):i.save(out+n+'.webp',quality=92,alpha_quality=100,method=6);print(n,i.size)
