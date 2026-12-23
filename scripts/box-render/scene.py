import bpy,bmesh,sys,math,numpy as np,os
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
from mathutils import Vector
from PIL import Image,ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__))
W,H,D,T,BZ=12,17,5,.05,.12
DL,WB,LID,TUCK=D-.07,W+.17,D-.08,1.6
SX0,SX1,SY0,SY1=-9.5,32,-10,27
XR,XB=W,W+D
def rnd(p,r,q=8): return p.buffer(-r).buffer(r,quad_segs=q)
def flap(x0,x1,y0,y1,r):   # скруглены только дальние углы
    a=rnd(box(x0,min(y0,y1),x1,max(y0,y1)),r); s=1 if y1>y0 else -1
    return a.union(box(x0,min(y0,y0+s*(abs(y1-y0)-r)),x1,max(y0,y0+s*(abs(y1-y0)-r))))
def trap(x0,x1,y0,y1,c):
    return Polygon([(x0,y0),(x1,y0),(x1-c,y1),(x0+c,y1)]).buffer(-.3).buffer(.3).union(box(x0,min(y0,y0+(.4 if y1>y0 else -.4)),x1,max(y0,y0+(.4 if y1>y0 else -.4))))
parts=[box(-DL,0,XB+WB,H),
 Polygon([(-DL,0),(-DL,H),(-DL-1.5,H-.7),(-DL-1.5,.7)])]
for s,y in((1,H),(-1,0)):
    parts+=[trap(-DL+.12,-.12,y-s*.1,y+s*3.4,.35),trap(XR+.12,XB-.12,y-s*.1,y+s*3.4,.35),
            flap(XB+.1,XB+WB-.12,y,y+s*(LID+TUCK),.9)]
blank=unary_union(parts)
# просечки: клапаны сгибаются чуть ниже края
sheet=box(SX0,SY0,SX1,SY1); waste=sheet.difference(blank)

def flatmesh(poly,xs,ys):
    bm=bmesh.new(); polys=[poly] if poly.geom_type=='Polygon' else list(poly.geoms)
    for p in polys:
        from shapely import constrained_delaunay_triangles as cdt
        for t in cdt(p).geoms:
            c=list(t.exterior.coords)[:3]
            if t.area>1e-7:
                f=bm.faces.new([bm.verts.new((a[0],a[1],0)) for a in c])
                if f.normal.z<0 or t.exterior.is_ccw is False: f.normal_flip()
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4)
    for ax,vals in((0,xs),(1,ys)):
        for v in vals:
            co=[0,0,0];co[ax]=v;no=[0,0,0];no[ax]=1
            bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,dist=1e-5)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.verts.index_update()
    V=np.array([v.co[:2] for v in bm.verts]); F=[[v.index for v in f.verts] for f in bm.faces]
    a=[np.sum(V[f][:,0]*np.roll(V[f][:,1],-1)-np.roll(V[f][:,0],-1)*V[f][:,1]) for f in F]
    F=[f if s>0 else f[::-1] for f,s in zip(F,a)]
    E={}
    for f in F:
        for i in range(len(f)): E[(f[i],f[(i+1)%len(f)])]=1
    side=[(a,b) for a,b in E if (b,a) not in E]
    bm.free(); return V,F,side
def solid(name,V,F,side,mats):
    n=len(V); top=np.c_[V,np.zeros(n)]; bot=np.c_[V,np.full(n,-T)]; P=np.vstack([top,bot,top,bot])
    faces=F+[[i+n for i in f[::-1]] for f in F]+[[a+2*n,a+3*n,b+3*n,b+2*n] for a,b in side]
    me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],faces); me.validate(clean_customdata=False)
    for m in mats: me.materials.append(m)
    idx=[0]*len(F)+[1]*len(F)+[2]*len(side); me.polygons.foreach_set('material_index',idx)
    uv=me.uv_layers.new(name='UV'); li=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',li)
    q=P[li]; uv.data.foreach_set('uv',np.c_[(q[:,0]-SX0)/(SX1-SX0),(q[:,1]-SY0)/(SY1-SY0)].ravel())
    me.polygons.foreach_set('use_smooth',[True]*(2*len(F))+[False]*len(side))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o,P

def bend(P,flat,c,s,th,ax,b=BZ):
    """сгиб внутрь (к -w) вдоль линии coord=c, сторона s"""
    if abs(th)<1e-5: return P
    P=P.copy(); uf=s*(flat[:,ax]-c); u=s*(P[:,ax]-c); w=P[:,2].copy(); R=b/th
    z=(uf>0)&(uf<=b); g=uf>b
    ph=th*uf[z]/b
    nu=u.copy(); nw=w.copy()
    nu[z]=(R+w[z])*np.sin(ph); nw[z]=-R+(R+w[z])*np.cos(ph)
    nu[g]=R*math.sin(th)+(u[g]-b)*math.cos(th)+w[g]*math.sin(th)
    nw[g]=-R+R*math.cos(th)-(u[g]-b)*math.sin(th)+w[g]*math.cos(th)
    P[:,ax]=c+s*nu; P[:,2]=nw; return P
def sub(P,m,fn):
    Q=P.copy(); Q[m]=fn(P[m],m); return Q
def fold(P0,a):
    f=P0; x,y=f[:,0],f[:,1]; P=P0.copy(); h=math.pi/2
    back=x>XB+.05
    for s,e in((1,'t'),(-1,'b')):
        Y=H if s>0 else 0
        m=back&(s*(y-Y)>0)
        P=sub(P,m,lambda p,m:bend(p,f[m],Y+s*LID,s,a['tuck_'+e]*h,1)); P=sub(P,m,lambda p,m:bend(p,f[m],Y,s,a['lid_'+e]*h,1))
        m=(~back)&(((x<-.05)&(x>-DL))|((x>XR+.05)&(x<XB)))&(s*(y-Y)>-.11)&(np.abs(y-Y)<9)
        m&=((x>-DL+.11)&(x<-.11))|((x>XR+.11)&(x<XB-.11))
        P=sub(P,m,lambda p,m:bend(p,f[m],Y-s*.1,s,a['dust_'+e]*h,1))
    m=x<-DL; P=sub(P,m,lambda p,m:bend(p,f[m],-DL,-1,a['glue']*h,0))
    m=x<0; P=sub(P,m,lambda p,m:bend(p,f[m],0,-1,a['left']*h,0))
    m=x>XB; P=sub(P,m,lambda p,m:bend(p,f[m],XB,1,a['back']*h,0))
    m=x>XR; P=sub(P,m,lambda p,m:bend(p,f[m],XR,1,a['right']*h,0))
    return P

# ---------- материалы
def N(nt,t,**k):
    n=nt.nodes.new(t)
    for a,v in k.items(): setattr(n,a,v)
    return n
V={}  # управляемые величины
def material_print():
    m=bpy.data.materials.new('print'); m.use_nodes=True; nt=m.node_tree; L=nt.links.new; bs=nt.nodes['Principled BSDF']
    uv=N(nt,'ShaderNodeUVMap',uv_map='UV'); sep=N(nt,'ShaderNodeSeparateXYZ'); L(uv.outputs[0],sep.inputs[0])
    def tex(k):
        t=N(nt,'ShaderNodeTexImage',interpolation='Cubic'); t.image=bpy.data.images.load(f'{HERE}/tex_{k}.png'); t.image.colorspace_settings.name='Non-Color'; L(uv.outputs[0],t.inputs[0]); return t.outputs[0]
    def math_(op,a,b,clamp=False):
        n=N(nt,'ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,q in enumerate((a,b)):
            if isinstance(q,(int,float)): n.inputs[i].default_value=q
            else: L(q,n.inputs[i])
        return n.outputs[0]
    def val(k): n=N(nt,'ShaderNodeValue'); V[k]=n.outputs[0]; return n.outputs[0]
    def wipe(k): # 0..1: слой ложится слева направо
        return math_('MULTIPLY',math_('SUBTRACT',math_('MULTIPLY',val(k),1.08),sep.outputs[0]),25,True)
    col=N(nt,'ShaderNodeRGB'); col.outputs[0].default_value=(.83,.81,.76,1); c=col.outputs[0]; ink=None
    for k,rgb in(('c',(.012,.30,.62)),('m',(.62,.012,.16)),('y',(.90,.68,.015)),('k',(.018,.018,.022))):
        n=N(nt,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); f=math_('MULTIPLY',tex(k),wipe(k)); L(f,n.inputs[0]); L(c,n.inputs[6]); n.inputs[7].default_value=(*rgb,1); c=n.outputs[2]
        ink=f if ink is None else math_('MAXIMUM',ink,f)
    foil=math_('MULTIPLY',tex('foil'),wipe('foil')); uvm=math_('MULTIPLY',tex('uv'),wipe('uv')); emb=tex('emb')
    g=N(nt,'ShaderNodeMix',data_type='RGBA'); L(foil,g.inputs[0]); L(c,g.inputs[6]); g.inputs[7].default_value=(.88,.53,.17,1); L(g.outputs[2],bs.inputs['Base Color'])
    L(foil,bs.inputs['Metallic'])
    ro=N(nt,'ShaderNodeMix',data_type='FLOAT'); L(foil,ro.inputs[0]); L(math_('SUBTRACT',.7,math_('MULTIPLY',ink,.16)),ro.inputs[2]); ro.inputs[3].default_value=.2; L(ro.outputs[0],bs.inputs['Roughness'])
    L(uvm,bs.inputs['Coat Weight']); bs.inputs['Coat Roughness'].default_value=.05
    # рельеф: волокно бумаги + тиснение + толщина лака
    tc=N(nt,'ShaderNodeTexNoise'); tc.inputs['Scale'].default_value=420; tc.inputs['Detail'].default_value=4; L(uv.outputs[0],tc.inputs['Vector'])
    b1=N(nt,'ShaderNodeBump'); b1.inputs['Distance'].default_value=.006; L(math_('SUBTRACT',1,math_('MULTIPLY',foil,.75)),b1.inputs['Strength']); L(tc.outputs[0],b1.inputs['Height'])
    b2=N(nt,'ShaderNodeBump'); b2.inputs['Distance'].default_value=.075; L(emb,b2.inputs['Height']); L(val('emb'),b2.inputs['Strength']); L(b1.outputs[0],b2.inputs['Normal'])
    L(b2.outputs[0],bs.inputs['Normal'])
    b3=N(nt,'ShaderNodeBump'); b3.inputs['Distance'].default_value=.012; b3.inputs['Strength'].default_value=.6; L(uvm,b3.inputs['Height']); L(b2.outputs[0],b3.inputs['Normal']); L(b3.outputs[0],bs.inputs['Coat Normal'])
    return m
def simple(name,rgb,rough,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    im=Image.open(f'{HERE}/tex_emb.png').convert('L')
    if not os.path.exists(f'{HERE}/.emb'):
        im.filter(ImageFilter.GaussianBlur(5)).save(f'{HERE}/tex_emb.png'); open(f'{HERE}/.emb','w').close()
    mp=material_print(); inner=simple('inner',(.74,.71,.65),.8); edge=simple('edge',(.70,.66,.58),.9)
    z=lambda c,s:[c+s*BZ*i/8 for i in range(9)]
    xs=z(-DL,-1)+z(0,-1)+z(XR,1)+z(XB,1); ys=z(H,1)+z(0,-1)+z(H+LID,1)+z(-LID,-1)+z(H-.1,1)+z(.1,-1)
    S={}
    S['blank'],S['P0']=solid('blank',*flatmesh(blank,xs,ys),[mp,inner,edge])
    S['waste'],_=solid('waste',*flatmesh(waste,[],[]),[mp,inner,edge])
    # ножи штанцформы
    steel=simple('steel',(.78,.80,.83),.22,1); crease=simple('crease',(.62,.48,.26),.3,1); hold=bpy.data.objects.new('die',None); bpy.context.collection.objects.link(hold)
    def rule(pts,h,z0,mat,closed,th=.045):
        cu=bpy.data.curves.new('r','CURVE'); cu.dimensions='3D'; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
        for i,p in enumerate(pts): sp.points[i].co=(p[0],p[1],0,1)
        sp.use_cyclic_u=closed; cu.extrude=h/2; cu.materials.append(mat); sp.use_smooth=False; o=bpy.data.objects.new('r',cu); bpy.context.collection.objects.link(o)
        md=o.modifiers.new('s','SOLIDIFY'); md.thickness=th; md.offset=0; o.location.z=z0+h/2; o.parent=hold
    rule(list(blank.exterior.simplify(.002).coords)[:-1],2.3,0,steel,True)
    for a in([(-DL,.7),(-DL,H-.7)],[(0,.0),(0,H)],[(XR,0),(XR,H)],[(XB,0),(XB,H)]): rule(a,2.2,.1,crease,False)
    for y in(0,H):
        for x0,x1 in((-DL+.15,-.15),(XR+.15,XB-.15),(XB+.15,XB+WB-.15)): rule([(x0,y),(x1,y)],2.2,.1,crease,False)
    S['die']=hold
    # стол и свет
    bpy.ops.mesh.primitive_plane_add(size=900,location=(0,0,-T-.01)); tb=bpy.context.object; tm=simple('table',(.0065,.0075,.017),.5); tb.data.materials.append(tm)
    nt=tm.node_tree; ns=nt.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=3.; ns.inputs['Detail'].default_value=6; tcg=nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(tcg.outputs['Position'],ns.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.05; nt.links.new(ns.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
    def area(name,loc,target,sx,sy,power,rgb):
        l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=rgb; o=bpy.data.objects.new(name,l); bpy.context.collection.objects.link(o); o.location=loc; aim(o,target); return o
    S['key']=area('key',(-38,-22,52),(6,6,0),34,34,42000,(1,.95,.88))
    S['back']=area('back',(18,58,44),(6,6,4),60,16,15000,(.92,.95,1))
    S['front']=area('front',(-46,-20,17),(7,4,8),26,40,1,(1,.95,.86))
    S['rim']=area('rim',(62,2,26),(8,6,6),12,44,16000,(1,.86,.68))
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.12,.2,1); w.node_tree.nodes['Background'].inputs[1].default_value=.16
    nw=w.node_tree; lp=nw.nodes.new('ShaderNodeLightPath'); b2=nw.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value=(.0022,.0025,.0058,1); mx=nw.nodes.new('ShaderNodeMixShader'); nw.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); nw.links.new(nw.nodes['Background'].outputs[0],mx.inputs[1]); nw.links.new(b2.outputs[0],mx.inputs[2]); nw.links.new(mx.outputs[0],nw.nodes['World Output'].inputs[0])
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam; cam.data.sensor_width=36; S['cam']=cam
    sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=4; c.transmission_bounces=0; c.caustics_reflective=False; c.sample_clamp_indirect=4; sc.render.use_persistent_data=True
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
    sc.render.image_settings.file_format='PNG'; return S
def aim(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()

# ---------- хронометраж (в долях 0..1 внутри отрезков кадров)
def e(f,a,b):
    t=min(1,max(0,(f-a)/(b-a))); return t*t*(3-2*t)
def lin(f,a,b): return min(1,max(0,(f-a)/(b-a)))
FR=120
C=(XB+W)/2-5.75  # центр развёртки
KEYS=[ # кадр, камера, цель, фокус
 (0,(11,-40,46),(11,7.6,0),42),(36,(13,-36,47),(11,7.8,0),43),
 (46,(15.5,-9,15.5),(6.2,8.8,0),52),(60,(-1.5,-7,14.5),(6,8.6,0),52),
 (70,(6,-39,44),(11,7.6,0),42),(84,(9,-42,42),(10,7.6,3),42),
 (98,(8,-52,27),(7.5,4,7.5),56),(109,(8,-55,17),(7.4,3,8),64),(FR-1,(8,-55,13.5),(7.4,3,8),67)]
def cam_at(f):
    P=np.array([[*k[1],*k[2],k[3]] for k in KEYS],float); t=np.array([k[0] for k in KEYS],float)
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(t,P)(f)
def pose(S,f):
    for i,k in enumerate('cmyk'): V[k].default_value=lin(f,6+i*7.5,12.5+i*7.5)
    V['foil'].default_value=lin(f,38,45); V['emb'].default_value=e(f,45,50); V['uv'].default_value=lin(f,50,57)
    S['key'].location.x=-38+30*e(f,42,60)-30*e(f,60,72)+14*e(f,104,119); aim(S['key'],(6,6,0))
    zd=30*(1-e(f,61,69))+26*e(f,71,78); S['die'].location.z=zd; vis=60<=f<78
    S['die'].hide_render=not vis
    for o in S['die'].children: o.hide_render=not vis
    up=e(f,74,82); S['waste'].location=(-70*e(f,76,87)**1.2,-6*e(f,76,87),0); S['waste'].hide_render=f>=88
    S['front'].data.energy=1+15500*e(f,84,106); S['key'].data.energy=42000-20000*e(f,82,104)
    a=dict(left=e(f,80,90),glue=e(f,79,87),right=e(f,82,93),back=e(f,85,97),dust_b=e(f,92,97),lid_b=e(f,95,102),tuck_b=e(f,93,100),dust_t=e(f,99,106),lid_t=e(f,103,113),tuck_t=e(f,101,111))
    P=fold(S['P0'],a)
    st=e(f,88,104)*math.pi/2; yaw=-math.radians(33)*e(f,86,108)
    # вращаем вокруг центра лицевой стороны, затем ставим на стол
    cx,cy=W/2,H/2; q=P-np.array([cx,cy,0]); y=q[:,1]*math.cos(st)-q[:,2]*math.sin(st); z=q[:,1]*math.sin(st)+q[:,2]*math.cos(st); x=q[:,0]; y=y+D/2*math.sin(st)*-1
    x2=x*math.cos(yaw)-y*math.sin(yaw); y2=x*math.sin(yaw)+y*math.cos(yaw)
    Q=np.c_[x2+cx+1.5*e(f,86,108),y2+cy-3*e(f,86,108),z]
    lift=max(0,-T-Q[:,2].min()) ; Q[:,2]+=lift+ (3.5*up*(1-e(f,104,112)))
    S['blank'].data.vertices.foreach_set('co',Q.ravel()); S['blank'].data.update()
    k=cam_at(f); o=S['P0']; fc=(o[:,0]>-.01)&(o[:,0]<W+.01)&(o[:,1]>-.01)&(o[:,1]<H+.01); m=e(f,80,94); k[3:6]=k[3:6]*(1-m)+(np.array([cx+1.5*e(f,86,108)+.9*m,(Q[fc][:,1].min()+Q[fc][:,1].max())/2+1*m,(Q[fc][:,2].min()+Q[fc][:,2].max())/2-.4]))*m; S['cam'].location=k[:3]; aim(S['cam'],k[3:6]); S['cam'].data.lens=k[6]
def fin(S,kind,u):
    """образец отделки крупно; u от -1 до 1: положение света"""
    for k in 'cmyk': V[k].default_value=1
    V['foil'].default_value=float(kind in('foil','all')); V['emb'].default_value=float(kind in('emb','all')); V['uv'].default_value=float(kind in('uv','all'))
    S['die'].hide_render=True
    for o in S['die'].children: o.hide_render=True
    S['waste'].hide_render=True; S['blank'].data.vertices.foreach_set('co',S['P0'].ravel()); S['blank'].data.update()
    S['front'].data.energy=0; S['rim'].data.energy=2500; S['key'].data.energy=15000; S['key'].location=(6+60*u,-6,34); S['key'].data.size=18; S['key'].data.size_y=18; aim(S['key'],(6,8.5,0))
    b=S['back']; b.data.energy=11000; b.data.size=20; b.data.size_y=30; b.location=(6+34*u,30,30); aim(b,(6,8.5,0))
    S['cam'].location=(6,-10.5,24); aim(S['cam'],(6,8.4,0)); S['cam'].data.lens=60
if __name__=='__main__' and sys.argv[1]=='fin':
    res,smp,out,n=int(sys.argv[2]),int(sys.argv[3]),f'{HERE}/{sys.argv[4]}',int(sys.argv[5]); S=build(); sc=bpy.context.scene; sc.render.resolution_x=res; sc.render.resolution_y=int(res*.8); sc.cycles.samples=smp
    for i in sorted(range(n),key=lambda i:abs(i-n//2)):
        for kind in('foil','emb','uv','all'):
            p=f'{out}/{kind}-{i}.png'
            if os.path.exists(p): continue
            fin(S,kind,.62*(-1+2*i/(n-1))); sc.render.filepath=p; bpy.ops.render.render(write_still=True); print('FRAME',kind,i,flush=True)
elif __name__=='__main__':
    a=sys.argv[1:]; res=int(a[0]); smp=int(a[1]); out=a[2]; frames=[int(x) for x in a[3].split(',')] if ',' in a[3] or a[3].isdigit() else sorted(range(*map(int,a[3].split(':'))),key=lambda f:min(k for k in range(5) if f%(16>>k)==0 or k==4))
    S=build(); sc=bpy.context.scene; sc.render.resolution_x=res; sc.render.resolution_y=int(res*.8); sc.cycles.samples=smp; os.makedirs(out,exist_ok=True)
    if len(a)>4: sc.render.threads_mode='FIXED'; sc.render.threads=int(a[4])
    import time
    for f in frames:
        p=f'{HERE}/{out}/{f:03d}.png' if not out.startswith('/') else f'{out}/{f:03d}.png'
        if os.path.exists(p): continue
        t=time.time(); pose(S,f); sc.render.filepath=p; bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t,1),flush=True)
