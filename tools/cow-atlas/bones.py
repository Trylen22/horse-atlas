"""Builds the cow's bones for Examine from the open scans in ../../../src-cow (sources and licences: src-cow/SOURCES.md).

    ../../tools/.venv/bin/python tools/cow-atlas/bones.py       (from the site folder; needs numpy, trimesh, fast_simplification)

pose.json stands the scans upright (skull) and closes the bite (each half of the jaw is moved by itself: they are separate bones).
Output, in the same frame as the horse (metres, +x nose, +y up, -z left): assets/cow-bones.glb, data/cow-bones.json."""
import json
from pathlib import Path
import numpy as np, trimesh, fast_simplification as fs
HERE=Path(__file__).resolve().parent; SITE=HERE.parents[1]; SRC=SITE.parent/'src-cow'
pose=json.loads((HERE/'pose.json').read_text()); ap=lambda v,k:v@np.array(pose[k][0]).T+np.array(pose[k][1])
TILT=np.radians(-31); C,S=np.cos(TILT),np.sin(TILT); CONDYLE=np.array([-148.,-72.]); AT=np.array([.975,1.470])
def world(v):      # skull frame, mm -> atlas frame, m
    p=(v[:,:2]-CONDYLE)*1e-3; return np.c_[p[:,0]*C-p[:,1]*S+AT[0],p[:,0]*S+p[:,1]*C+AT[1],v[:,2]*1e-3]
def load(n):
    m=trimesh.load(SRC/f'skull/{n}.stl'); m.merge_vertices(); l=trimesh.graph.connected_component_labels(m.face_adjacency,node_count=len(m.faces)); k=np.bincount(l).argmax()
    return np.asarray(m.vertices,float),np.asarray(m.faces)[l==k]
line=lambda x,*p:np.interp(x,*zip(*p))
def main():
    v,f=load('skull'); v=ap(v,'skull'); c=v[f].mean(1); x,y,z=c.T; a=np.abs(z); parts={}
    horn=(a>line(x,(-175,96),(-150,106),(-118,118)))&(x<-104)&(y>-12)
    # crowns of the cheek teeth: below the line where they leave the bone
    teeth=(x>63)&(x<207)&(a>27)&(a<84)&(y<line(x,(63,-66),(85,-66),(110,-59),(150,-42),(185,-22),(207,-12)))
    for s,g in(('l',z<0),('r',z>=0)):parts['horn_'+s]=(v,f[horn&g]);parts['cheek_teeth_upper_'+s]=(v,f[teeth&g])
    parts['skull']=(v,f[~horn&~teeth])
    w,g=load('jaw'); w=ap(w,'jaw'); c=w[g].mean(1)
    for s,side in(('l',c[:,2]<0),('r',c[:,2]>=0)):
        d=c[side]; t=(d[:,0]>-49)&(d[:,0]<101)&(d[:,1]>line(d[:,0],(-49,-13),(-25,-25),(30,-25),(60,-19),(101,2))+(0 if s=='l' else 5)); m=g[side]; q=ap(w,'jaw_'+s)
        parts['cheek_teeth_lower_'+s]=(q,m[t]); parts['mandible_'+s]=(q,m[~t])
    want={'skull':52000,'mandible':13000,'horn':2600,'cheek':5200}; scene=trimesh.Scene(); dense=[]; made={}
    for k,(p,t) in parts.items():
        u,i=np.unique(t,return_inverse=True); p=world(p[u]); t=i.reshape(-1,3); dense.append(p[::2]); n=want[k.split('_')[0]]
        q,r=fs.simplify(p.astype('f4'),t.astype('i4'),target_count=n); m=trimesh.Trimesh(q,r,process=False); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices(); made[k]=m
    # how closed in each point is: seen from 90 directions against the full scan
    D=np.concatenate(dense); rng=np.random.default_rng(2); dirs=rng.normal(size=(90,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]; seen={k:np.zeros(len(m.vertices)) for k,m in made.items()}
    for d in dirs:
        e=np.cross(d,[0,0,1.] if abs(d[2])<.9 else [1.,0,0]); e/=np.linalg.norm(e); h=np.cross(d,e); P=np.c_[D@e,D@h]; lo=P.min(0); ij=((P-lo)/.0016).astype(int); M=np.full(ij.max(0)+3,-1e9); np.maximum.at(M,(ij[:,0],ij[:,1]),D@d)
        for k,m in made.items():
            q=np.asarray(m.vertices); i=np.clip(((np.c_[q@e,q@h]-lo)/.0016).astype(int),0,np.array(M.shape)-1); seen[k]+=(q@d>M[i[:,0],i[:,1]]-.0035)
    B=[]; NAMES=json.loads((HERE/'names.json').read_text())
    for k,m in made.items():
        dark=np.clip(1-seen[k]/len(dirs)/.40,0,.92); col=np.zeros((len(dark),4),'u1'); col[:,0]=dark*255; col[:,3]=255
        g=trimesh.Trimesh(np.asarray(m.vertices,'f4'),m.faces,process=False,vertex_colors=col); g.vertex_normals; scene.add_geometry(g,node_name=k,geom_name=k)
        base,side=(k[:-2],{'l':'left','r':'right'}[k[-1]]) if k[-2:] in('_l','_r') else (k,'midline'); name,latin,note=NAMES[base]; b=g.bounds
        B.append(dict(id=k,name=name+(f', {side}' if side!='midline' else ''),short=name,latin=latin,region='skull',group=base,side=side,confidence='high',note=note,centroid=g.vertices.mean(0).round(4).tolist(),bbox=b.round(4).tolist())); print(k,len(g.faces),b.round(3).tolist())
    (SITE/'assets/cow-bones.glb').write_bytes(scene.export(file_type='glb',include_normals=True)); (SITE/'data/cow-bones.json').write_text(json.dumps(dict(bones=B),separators=(',',':'))); print((SITE/'assets/cow-bones.glb').stat().st_size//1024,'kB')
if __name__=='__main__':main()
