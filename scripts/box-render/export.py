import json,numpy as np
import scene as s
from PIL import Image,ImageFilter
z=lambda c,q:[c+q*s.BZ*i/6 for i in range(7)]
xs=z(-s.DL,-1)+z(0,-1)+z(s.XR,1)+z(s.XB,1); ys=z(s.H,1)+z(0,-1)+z(s.H+s.LID,1)+z(-s.LID,-1)+z(s.H-.1,1)+z(.1,-1)
def pk(poly,xs,ys):
    V,F,side=s.flatmesh(poly,xs,ys); T=[]
    for f in F: T+=[[f[0],f[i],f[i+1]] for i in range(1,len(f)-1)]
    return dict(v=[round(float(x),3) for x in V.ravel()],t=np.array(T).ravel().tolist(),s=np.array(side).ravel().tolist())
o=dict(blank=pk(s.blank,xs,ys),waste=pk(s.waste,[],[]),outline=[[round(a,3),round(b,3)] for a,b in s.blank.exterior.simplify(.004).coords][:-1])
j=json.dumps(o,separators=(',',':')); open('../gl/mesh.json','w').write(j); print(len(o['blank']['v'])//2,len(o['blank']['t'])//3,len(j)//1024,'KB')
