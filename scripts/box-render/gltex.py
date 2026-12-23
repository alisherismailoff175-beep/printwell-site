from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
import os
O='../../public/img/box3d/'; os.makedirs(O,exist_ok=True)
S=130; X0,Y1=-9.5,27   # обрезка до развёртки: x -6.7..29.3, y -6.7..23.7
bx=[round(v*S) for v in (-6.7-X0,Y1-23.7,29.3-X0,Y1+6.7)]
for k,w,bl,q in(('foil',4096,.9,80),('emb',2048,0,92)):
    im=Image.open(f'tex_{k}.png').convert('L').crop(bx).resize((w,round(w*30.4/36)),Image.LANCZOS)
    if bl: im=im.filter(ImageFilter.GaussianBlur(bl))
    im.save(O+k+'.webp',quality=q,method=6)
    if k!='emb': im.resize((2048,round(2048*30.4/36)),Image.LANCZOS).save(O+k+'-s.webp',quality=q,method=6)
for f in os.listdir(O): print(f,os.path.getsize(O+f)//1024,'KB')
