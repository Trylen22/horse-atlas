"""Builds the horse's soft tissue for Examine (atlas.js, soft.js) from landmarks on the named bones.

    ../../tools/.venv/bin/python tools/soft/build.py            (needs numpy, scipy, trimesh)

Everything is in the skeleton's own rest coordinates: metres, +x to the nose, +y up, -z to the horse's left. Only the left
side is built; soft.js mirrors it. Each part is a closed tube of rings (nu rings of nr points), so the file holds nothing
but positions and how tendinous each point is, and the triangles follow from the counts.

  sheet   a broad muscle, drawn as sections from origin to insertion in the lateral view (x, y). It is laid on the body
          contour (ENVELOPE), pushed `depth` metres in, `thick` metres deep at its belly, and never through a bone.
  slab    a broad muscle that does not lie on the body contour (inside of the thigh, under the scapula): sections in x, y, z.
  cord    a limb muscle, tendon, vessel or nerve: a path with a width and a thickness at each point. A point is either
          [x, y, z, w, t] in space or ('f'|'h', y, angle, w, t, off): on the fore or hind limb at height y, at an angle
          round the bone there (0 in front, 90 outside, 180 behind, 270 inside), lying on the bone, or `off` metres off it.

Shapes are reconstructions from the attachments given by Sisson (1910) and his plates after Ellenberger and Baum, not scans.
"""
import json,sys
from pathlib import Path
import numpy as np, trimesh
from scipy.interpolate import RBFInterpolator, PchipInterpolator
from scipy.ndimage import gaussian_filter, grey_closing, maximum_filter
HERE=Path(__file__).resolve().parent; SITE=HERE.parents[1]; sys.path.insert(0,str(HERE))
rng=np.random.default_rng(4)

def bones():
    sc=trimesh.load(SITE/'assets/skeleton-bones.glb',process=False); out={}
    for n in sc.graph.nodes_geometry:
        T,g=sc.graph[n]; m=sc.geometry[g].copy(); m.apply_transform(T); out[n]=m
    return out
def photo():
    '''the photographed skull and jaw where specimen.js puts them: those are the ones on screen'''
    sc=trimesh.load(SITE/'assets/skull-photo.glb',process=False); g=next(iter(sc.geometry.values())); v=np.array(g.vertices);f=np.array(g.faces)
    b={x['id']:x for x in json.loads((SITE/'data/bones.json').read_text())['bones']}; A=lambda *a:np.array(a,float)
    rear=A(b['c1_atlas']['bbox'][1][0]-.006,b['c1_atlas']['centroid'][1]);axis=A(*b['incisor_upper_i1']['centroid'][:2])-rear;sr=A(-.278,.092)
    base=A(.287,-.148)-sr;sock=A(-.057,.085)-sr;orb=A(b['skull']['centroid'][0],b['skull']['centroid'][1]+.033)-rear
    dot=base@axis+sock@orb;cr=base[0]*axis[1]-base[1]*axis[0]+sock[0]*orb[1]-sock[1]*orb[0];k=np.hypot(dot,cr)/(base@base+sock@sock);a=np.arctan2(cr,dot)
    half=max(b['skull']['bbox'][1][2],b['mandible']['bbox'][1][2]);zs=half/v[:,2].max();p=(v[:,:2]-sr)*k
    v=np.c_[p[:,0]*np.cos(a)-p[:,1]*np.sin(a)+rear[0],p[:,0]*np.sin(a)+p[:,1]*np.cos(a)+rear[1],v[:,2]*zs]
    bits=np.unpackbits(np.frombuffer((SITE/'assets/jaw.bin').read_bytes(),'u1'),bitorder='little')[:len(f)].astype(bool)
    return trimesh.Trimesh(v,f[~bits],process=False),trimesh.Trimesh(v,f[bits],process=False)
B=bones(); left=lambda k:not(k.endswith('_r') or '_r_' in k)
def points(m,per=2.2e5):
    n=max(200,int(m.area*per)); a=m.area_faces; f=rng.choice(len(a),n,p=a/a.sum()); t=m.triangles[f]; r=np.sqrt(rng.random((n,1))); q=rng.random((n,1))
    return t[:,0]*(1-r)+t[:,1]*r*(1-q)+t[:,2]*r*q

# ── the body contour: half-width of the flayed horse at (x, y), from slices ──────────────────────────────────────────────
# top x,y / bottom x,y / half-width / where down the slice it is widest (0 top, 1 bottom)
SLICES=[
 (1.00,1.80,.93,1.50,.062,.5),(.90,1.805,.84,1.43,.075,.5),(.78,1.785,.73,1.34,.085,.52),(.64,1.735,.62,1.23,.10,.55),
 (.51,1.68,.565,1.12,.125,.62),(.41,1.63,.505,.97,.205,.72),(.27,1.585,.38,.88,.252,.68),(.14,1.585,.19,.845,.245,.62),(0,1.605,0,.815,.252,.60),
 (-.2,1.615,-.2,.80,.278,.62),(-.4,1.565,-.4,.81,.29,.60),(-.58,1.525,-.58,.865,.262,.55),(-.72,1.53,-.70,.95,.24,.32),(-.82,1.54,-.77,.86,.252,.42),
 (-.93,1.53,-.88,.78,.272,.46),(-1.03,1.50,-.97,.76,.262,.44),(-1.11,1.44,-1.06,.78,.215,.42),(-1.17,1.33,-1.12,.86,.14,.42)]
P=[];W=[];OUT=[]
for x0,y0,x1,y1,w,m in SLICES:
    for s in np.linspace(0,1,13):
        k=(s/m-1) if s<m else (s-m)/(1-m); P.append((x0+(x1-x0)*s,y0+(y1-y0)*s)); W.append(w*max(0,1-abs(k)**2.5)**.5)
P=np.array(P);W=np.array(W); G=.004; X0,X1,Y0,Y1=-1.32,1.52,.62,1.9
gx=np.arange(X0,X1,G);gy=np.arange(Y0,Y1,G);GX,GY=np.meshgrid(gx,gy,indexing='ij')
ENV=np.maximum(0,RBFInterpolator(P,W,neighbors=40,kernel='linear',smoothing=1e-4)(np.c_[GX.ravel(),GY.ravel()]).reshape(GX.shape)); ENV=gaussian_filter(ENV,3)
def field(names):
    H=np.zeros_like(ENV)
    for k in names:
        q=points(k if isinstance(k,trimesh.Trimesh) else B[k]); i=((q[:,0]-X0)/G).astype(int);j=((q[:,1]-Y0)/G).astype(int);ok=(i>=0)&(i<len(gx))&(j>=0)&(j<len(gy))&(q[:,2]<0); np.maximum.at(H,(i[ok],j[ok]),-q[ok,2])
    return H
BONE=field([k for k in B if left(k) and k not in('skull','mandible') and 'cheek' not in k and 'incis' not in k])
BONE=gaussian_filter(maximum_filter(BONE,5),1.6)
RIBS=gaussian_filter(maximum_filter(field([k for k in B if k.startswith('rib_l')]),19),5)      # the chest wall, as if the spaces between were filled
ENV=np.maximum(ENV,gaussian_filter(np.where(BONE>.02,BONE+.006,0),2.2)*(BONE>.02))
HEAD=gaussian_filter(grey_closing(maximum_filter(field(photo()),3),(31,31)),2)      # the skull and jaw on screen, the cheek between them filled
def at(F,x,y):
    a=np.clip((np.asarray(x)-X0)/G,0,len(gx)-1.001);b=np.clip((np.asarray(y)-Y0)/G,0,len(gy)-1.001);i=a.astype(int);j=b.astype(int);u=a-i;v=b-j
    return F[i,j]*(1-u)*(1-v)+F[i+1,j]*u*(1-v)+F[i,j+1]*(1-u)*v+F[i+1,j+1]*u*v

def spline(p,n,even=True):
    p=np.asarray(p,float)
    if len(p)==1:return np.repeat(p,n,0)
    d=np.linalg.norm(np.diff(p[:,:3],axis=0),axis=1); t=np.r_[0,np.cumsum(np.maximum(d,1e-6)**(.5 if not even else 1))]; t/=t[-1]; s=np.linspace(0,1,n)
    if len(p)==2:return p[0]+(p[1]-p[0])*s[:,None]
    return PchipInterpolator(t,p,axis=0)(s)
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

def sheet(r):
    nu,nv=r.get('n',(26,13)); S=np.array([spline(s,nv) for s in r['sections']]); Q=np.array([spline(S[:,j],nu) for j in range(nv)]).transpose(1,0,2)      # nu, nv, 2
    u=np.linspace(0,1,nu)[:,None];v=np.linspace(0,1,nv)[None,:]; x,y=Q[...,0],Q[...,1]
    a,b=r.get('ends',(.12,.12)); belly=smooth(0,a+.16,u)*smooth(0,b+.16,1-u); edge=np.clip(1-np.abs(2*v-1)**r.get('square',3.),0,1)**.5
    if r.get('on')=='head':      # outward from the skull, `over` metres off it
        base=at(HEAD,x,y)+.0008+r.get('over',0); T=.0012+(r['thick']-.0012)*belly*(.15+.85*edge); F=gaussian_filter(base,.8,mode='nearest'); ten=np.maximum(1-smooth(a*.45,a+.03,u),1-smooth(b*.45,b+.03,1-u))*np.ones_like(v)
        return np.concatenate([np.stack([x,y,-F-T],-1),np.stack([x,y,-F],-1)[:,::-1]],1),np.concatenate([ten,ten[:,::-1]],1)
    if r.get('on')=='s':      # in the skin: over the muscles, following them without dipping into every groove
        S=SKIN['s'];base=np.maximum(at(gaussian_filter(S,5),x,y),at(gaussian_filter(S,1.5),x,y))+r.get('over',0)*(.3+.7*edge)*np.minimum(1,belly+.35); T=.0012+(r['thick']-.0012)*belly*(.15+.85*edge); F=gaussian_filter(base,1,mode='nearest'); ten=np.maximum(1-smooth(a*.45,a+.03,u),1-smooth(b*.45,b+.03,1-u))*np.ones_like(v)
        return np.concatenate([np.stack([x,y,-F-T],-1),np.stack([x,y,-F],-1)[:,::-1]],1),np.concatenate([ten,ten[:,::-1]],1)
    env=at(ENV,x,y)-r.get('depth',0); T=.0018+(r['thick']-.0018)*belly*(.12+.88*edge)
    out=env-r.get('relief',.012)*(1-belly**.5*edge)+r.get('swell',0)*belly*edge
    inner=out-T; floor=at(BONE if not r.get('on')=='ribs' else np.maximum(RIBS,BONE),x,y)+.0015; floor=np.where(floor<.02,-1,floor)
    if r.get('bone',True): inner=np.maximum(inner,np.minimum(floor,env+.004)); out=np.maximum(out,inner+.0016)
    out=np.maximum(out,.0012);inner=np.minimum(np.maximum(inner,.0004),out-.0006)
    for F in(out,inner):F[:]=.5*F+.5*gaussian_filter(F,.8,mode='nearest')
    ten=np.clip(np.maximum(1-smooth(a*.45,a+.03,u),1-smooth(b*.45,b+.03,1-u)),0,1)*np.ones_like(v)
    rings=np.concatenate([np.stack([x,y,-out],-1),np.stack([x,y,-inner],-1)[:,::-1]],1); return rings,np.concatenate([ten,ten[:,::-1]],1)

def slab(r):
    '''a broad muscle anywhere: sections of [x, y, z] down its middle, `thick` metres through at the belly'''
    nu,nv=r.get('n',(24,11)); S=np.array([spline(s,nv) for s in r['slab']]); C=np.array([spline(S[:,j],nu) for j in range(nv)]).transpose(1,0,2)
    u=np.linspace(0,1,nu)[:,None];v=np.linspace(0,1,nv)[None,:];a,b=r.get('ends',(.08,.10)); belly=smooth(0,a+.16,u)*smooth(0,b+.16,1-u); edge=np.clip(1-np.abs(2*v-1)**r.get('square',3.),0,1)**.5
    N=np.cross(np.gradient(C,axis=0),np.gradient(C,axis=1));N/=np.linalg.norm(N,axis=2)[...,None]; N*=np.where(N[...,2:]>0,-1,1) if r.get('face',1) else 1
    T=(.0016+(r['thick']-.0016)*belly*(.12+.88*edge))[...,None]/2; ten=np.maximum(1-smooth(a*.45,a+.03,u),1-smooth(b*.45,b+.03,1-u))*np.ones_like(v)
    return np.concatenate([C+N*T,(C-N*T)[:,::-1]],1),np.concatenate([ten,ten[:,::-1]],1)

# ── the limbs: how far the bone reaches in each direction at each height ─────────────────────────────────────────────────
class Limb:
    def __init__(s,names,core):
        q=np.concatenate([points(B[k],9e5) for k in names]);c=np.concatenate([points(B[k],9e5) for k in core]); s.y=np.arange(0,1.12,.006);n=72;s.c=np.zeros((len(s.y),2));s.r=np.zeros((len(s.y),n))
        for i,y in enumerate(s.y):
            k=c[np.abs(c[:,1]-y)<.006]; k=k if len(k)>8 else c[np.argsort(np.abs(c[:,1]-y))[:60]]; s.c[i]=[(k[:,0].min()+k[:,0].max())/2,(k[:,2].min()+k[:,2].max())/2]
        s.c=gaussian_filter(s.c,(2,0))
        for i,y in enumerate(s.y):
            k=q[np.abs(q[:,1]-y)<.007]
            if not len(k):continue
            dx,dz=k[:,0]-s.c[i,0],-(k[:,2]-s.c[i,1]); a=(np.degrees(np.arctan2(dz,dx))%360/360*n).astype(int)%n; np.maximum.at(s.r[i],a,np.hypot(dx,dz))
        s.r=gaussian_filter(maximum_filter(s.r,(3,5),mode=('nearest','wrap')),(1.5,1.6),mode=('nearest','wrap'))
    def at(s,y,deg,w,t,off=0):
        i=np.clip(y/.006,0,len(s.y)-1.01);j=int(i);f=i-j;c=s.c[j]*(1-f)+s.c[j+1]*f;R=s.r[j]*(1-f)+s.r[j+1]*f;a=deg%360/5;k=int(a);g=a-k;r=R[k%72]*(1-g)+R[(k+1)%72]*g+off+t/2
        d=np.radians(deg);n=np.array([np.cos(d),0,-np.sin(d)]);return np.r_[c[0]+n[0]*r,y,c[1]+n[2]*r,w,t,n]
FORE=['humerus_l','radius_ulna_l','metacarpal_3_l','phalanx_prox_fore_l','phalanx_mid_fore_l','phalanx_dist_fore_l']+[k for k in B if k.startswith('carpal') and k.endswith('_l')]
HIND=['femur_l','tibia_l','talus_l','calcaneus_l','metatarsal_3_l','phalanx_prox_hind_l','phalanx_mid_hind_l','phalanx_dist_hind_l']+[k for k in B if k.startswith('tarsal') and k.endswith('_l')]
LIMB={'f':Limb(FORE,FORE),'h':Limb(HIND,[k for k in HIND if k!='calcaneus_l'])}

SKIN={'k':HEAD,'e':ENV}      # and 's', the outer face of the muscles once they are built
def on(k,x,y,w,t,off=0):
    '''('k' | 'e' | 's', x, y, w, t, off): lying on the skull, the body contour or the muscles, `off` metres off it (negative: under it)'''
    F=SKIN[k];d=.008;n=np.array([-(at(F,x+d,y)-at(F,x-d,y))/(2*d),-(at(F,x,y+d)-at(F,x,y-d))/(2*d),-1.]);n[:2]=np.clip(n[:2],-1.5,1.5);n/=np.linalg.norm(n); return np.r_[np.array([x,y,-at(F,x,y)])+n*(off+t/2+.0006),w,t,n]
def cord(r):
    nu,nr=r.get('n',(44,12)); pts=[]
    for p in r['path']:
        if p[0] in SKIN:pts.append(on(*p))
        elif isinstance(p[0],str):pts.append(LIMB[p[0]].at(*p[1:]))
        else:
            n=np.array(p[5:8] if len(p)>5 else [0,0,-1],float);pts.append(np.r_[p[:5],n/np.linalg.norm(n)])
    # in between, limb points are asked for again at every step, so that the cord follows the bone and not the chord
    rich=[]
    for i,p in enumerate(r['path'][:-1]):
        q=r['path'][i+1]
        if p[0] in SKIN and p[0]==q[0]:      # stay on the surface between the points given
            m=max(1,int(np.hypot(p[1]-q[1],p[2]-q[2])/.02)); A=np.array([*p[1:],*([0]*(6-len(p)))],float);Z=np.array([*q[1:],*([0]*(6-len(q)))],float); rich+=[on(p[0],*(A+(Z-A)*j/m)) for j in range(m)]
        elif p[0] in('f','h') and p[0]==q[0] and not r.get('free'):
            m=max(1,int(abs(p[1]-q[1])/.035)); A=np.array([*p[1:],*([0]*(5-len(p[1:])))],float);Z=np.array([*q[1:],*([0]*(5-len(q[1:])))],float)
            if abs(Z[1]-A[1])>180:Z[1]+=360*np.sign(A[1]-Z[1])
            for k in range(m):
                f=k/m; e=f*f*(3-2*f); c=A+(Z-A)*f; c[2:4]=A[2:4]+(Z[2:4]-A[2:4])*e; rich.append(LIMB[p[0]].at(*c))
        else:rich.append(pts[i])
    rich.append(pts[-1]); C=spline(np.array(rich),nu); C[1:-1,:3]=(C[:-2,:3]+2*C[1:-1,:3]+C[2:,:3])/4
    tan=np.gradient(C[:,:3],axis=0);tan/=np.linalg.norm(tan,axis=1)[:,None]; N=C[:,5:8]-tan*(C[:,5:8]*tan).sum(1)[:,None];N/=np.linalg.norm(N,axis=1)[:,None];S=np.cross(tan,N)
    u=np.linspace(0,1,nu); a=np.linspace(0,2*np.pi,nr,endpoint=False); w=C[:,3]/2;t=C[:,4]/2; pw=r.get('power',.85)
    ca,sa=np.cos(a),np.sin(a); ca=np.sign(ca)*np.abs(ca)**pw; sa=np.sign(sa)*np.abs(sa)**pw
    rings=C[:,None,:3]+S[:,None]*(w[:,None]*ca[None])[...,None]+N[:,None]*(t[:,None]*sa[None])[...,None]
    lo,hi=r.get('flesh',(.04,.5)); ten=np.maximum(1-smooth(lo*.5,lo+.04,u),smooth(hi-.05,hi+.05,u)); return rings,np.repeat(ten[:,None],nr,1)

def place(p):
    '''where a path point is in space'''
    return on(*p)[:3] if p[0] in SKIN else LIMB[p[0]].at(*p[1:])[:3] if isinstance(p[0],str) else np.array(p[:3],float)
def main(made=None,name='soft'):
    '''made: (parts, organs and bones) of another animal; cow.py gives hers'''
    if made is None:
        import parts,vessels,organs,joints,head,hoof,synovia,small,trunks,limbs,skin,gaps,more,last,marks; made=(parts.PARTS+joints.PARTS+small.PARTS+gaps.MUSCLES+vessels.PARTS+trunks.PARTS+limbs.PARTS+head.DUCT+hoof.VEINS+skin.PARTS+gaps.LATE+more.PARTS+last.PARTS+more.LATE,lambda:organs.parts()+joints.bones()+head.parts()+hoof.parts()+synovia.parts()+skin.solids()+gaps.solids()+more.solids()+last.solids()+small.pieces()+marks.parts())
    flesh,solid=made; idx=[];pos=[];ten=[];off=0
    for r in flesh:
        if 's' not in SKIN and r['layer'] in('artery','vein','nerve'):
            H=np.maximum(HEAD,BONE)
            laid=np.concatenate(pos)
            for d in idx:
                q=laid[d['at']:d['at']+d['nu']*d['nr']]
                if d['layer'] not in('muscle_sup','muscle_deep') or d.get('mid'):continue
                R=q.reshape(d['nu'],d['nr'],3)*1e-4; f=8;R=np.concatenate([R,R[:,:1]],1)      # sampled finely enough to leave no holes in a 4 mm grid
                from scipy.ndimage import zoom
                R=zoom(R,(6,5,1),order=1).reshape(-1,3);i=((R[:,0]-X0)/G).astype(int);j=((R[:,1]-Y0)/G).astype(int);ok=(i>=0)&(i<len(gx))&(j>=0)&(j<len(gy));np.maximum.at(H,(i[ok],j[ok]),-R[ok,2])
            SKIN['s']=gaussian_filter(grey_closing(H,(5,5)),1.6)
        if 'branches' in r:
            for k,b in enumerate(r['branches']):
                R,t=cord({**r,'path':b,'n':(max(10,min(64,int(8+90*sum(np.linalg.norm(np.diff(np.array([place(p) for p in b]),axis=0),axis=1))))),8)});nu,nr=R.shape[:2]
                if k==0:idx.append({'id':r['id'],'layer':r['layer'],'nu':nu,'nr':nr,'at':off,'len':1.0,**{x:r[x] for x in('mid','only') if x in r}})
                else:idx[-1].setdefault('more',[]).append([nu,nr,off])
                assert np.isfinite(R).all(),r['id'];pos.append(np.round(R.reshape(-1,3)*1e4).astype('<i2'));ten.append(np.zeros(nu*nr,'u1'));off+=nu*nr
            continue
        R,t=(sheet if 'sections' in r else slab if 'slab' in r else cord)(r); assert np.isfinite(R).all(),r['id']; nu,nr=R.shape[:2]
        L=np.linalg.norm(np.diff(R.mean(1),axis=0),axis=1).sum(); idx.append(dict(id=r['id'],layer=r['layer'],nu=nu,nr=nr,at=off,len=round(float(L),3),**({'sheet':1} if 'sections' in r or 'slab' in r else {}),**({'mid':1} if r.get('mid') else {})))
        pos.append(np.round(R.reshape(-1,3)*1e4).astype('<i2'));ten.append(np.round(np.clip(t,0,1).reshape(-1)*255).astype('u1'));off+=nu*nr
    for r in solid() if callable(solid) else solid:
        for k,R in enumerate(r['rings']):
            assert np.isfinite(R).all() and R.shape[1]%2==0,r['id']; R=R*[1,1,-1] if r.get('only')=='right' else R; nu,nr=R.shape[:2]      # stored as if on the left: soft.js mirrors it back
            if k==0:idx.append({'id':r['id'],'layer':r['layer'],'nu':nu,'nr':nr,'at':off,'len':1.0,**{x:r[x] for x in('mid','only','sheet') if r.get(x)}})
            else:idx[-1].setdefault('more',[]).append([nu,nr,off])
            pos.append(np.round(R.reshape(-1,3)*1e4).astype('<i2'));ten.append(np.zeros(nu*nr,'u1'));off+=nu*nr
    from pack import pack;p=np.concatenate(pos);(SITE/f'assets/{name}.bin').write_bytes(pack(p,np.concatenate(ten),idx))
    (SITE/f'data/{name}.json').write_text(json.dumps(dict(count=off,scale=1e-4,parts=idx),separators=(',',':'))); print(len(idx),'parts',off,'points',round((off*7)/1024),'kB')
    return idx,p
if __name__=='__main__':
    import sys;sys.modules['build']=sys.modules['__main__'];main()
