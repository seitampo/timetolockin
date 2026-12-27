# Свечение ярких мест после съёмки: python bloom.py картинка [сила] (в Blender на ноутбуке нет PIL)
import sys
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
def bloom(p, k=.26, thr=205, sat=1.05):
    i = Image.open(p).convert('RGB'); w, h = i.size; b = i.point(lambda v: max(0, v - thr) * 255 // (255 - thr)).resize((w // 4, h // 4))
    g = ImageChops.add(b.filter(ImageFilter.GaussianBlur(w / 320)), b.filter(ImageFilter.GaussianBlur(w / 90)), 1.6).resize((w, h)).point(lambda v: int(v * k))
    ImageEnhance.Color(ImageChops.screen(i, g)).enhance(sat).save(p)
if __name__ == '__main__': bloom(sys.argv[1], *map(float, sys.argv[2:]))
