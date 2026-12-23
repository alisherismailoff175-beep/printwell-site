import glob,os,sys
from PIL import Image
P='../../public/img/'
for d in('story/d','story/m','finish'): os.makedirs(P+d,exist_ok=True)
t=0
for f in glob.glob('full/*.png'):
    i=int(os.path.basename(f)[:3]); im=Image.open(f).convert('RGB'); im.save(P+f'story/d/{i:03d}.webp',quality=74,method=6)
for j in range(60):
    f=f'full/{round(j*119/59):03d}.png'
    if os.path.exists(f): Image.open(f).convert('RGB').resize((720,576),Image.LANCZOS).save(P+f'story/m/{j:03d}.webp',quality=70,method=6)
if os.path.exists('full/119.png'): Image.open('full/119.png').convert('RGB').save(P+'story/box.webp',quality=82,method=6)
for f in glob.glob('finf/*.png'): Image.open(f).convert('RGB').save(P+'finish/'+os.path.basename(f)[:-4]+'.webp',quality=78,method=6)
for d in('story/d','story/m','finish'):
    fs=glob.glob(P+d+'/*.webp'); print(d,len(fs),sum(map(os.path.getsize,fs))//1024,'KB')
