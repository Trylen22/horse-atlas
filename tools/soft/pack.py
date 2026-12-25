"""How the soft tissue is stored: each point as its difference from its neighbours along and round the part, low bytes first, so that it zips
to under a third. Nothing is lost. feed.js unpacks it.
    ../../tools/.venv/bin/python tools/soft/pack.py skull      -> assets/skull.bin, assets/skull.jpg from assets/skull-photo.glb"""
import numpy as np
def planes(a):      # signed whole numbers as three runs of bytes
    a=a.astype(np.int64); z=np.where(a>=0,2*a,-2*a-1); assert z.max(initial=0)<1<<24; z=z.astype(np.uint32); return b''.join(((z>>s)&255).astype('u1').tobytes() for s in(0,8,16))
def back(b,n):
    q=np.frombuffer(b,'u1',3*n).reshape(3,n).astype(np.int64); z=q[0]|q[1]<<8|q[2]<<16; return (z>>1)^-(z&1)
def grids(parts):return [(nu,nr,at) for p in parts for nu,nr,at in [(p['nu'],p['nr'],p['at']),*p.get('more',[])]]
def pack(X,T,parts):
    X=X.astype(np.int64); R=np.zeros_like(X)
    for nu,nr,at in grids(parts): R[at:at+nu*nr]=np.diff(np.diff(X[at:at+nu*nr].reshape(nu,nr,3),axis=0,prepend=0),axis=1,prepend=0).reshape(-1,3)
    b=planes(R.T.ravel())+T.astype('u1').tobytes(); Y,U=unpack(b,len(X),parts); assert (Y==X).all() and (U==T).all(); return b
def unpack(b,n,parts):
    R=back(b,3*n).reshape(3,n).T; X=np.zeros_like(R)
    for nu,nr,at in grids(parts): X[at:at+nu*nr]=R[at:at+nu*nr].reshape(nu,nr,3).cumsum(1).cumsum(0).reshape(-1,3)
    return X.astype('<i2'),np.frombuffer(b,'u1',n,9*n)
def skull():
    import json,struct
    from pathlib import Path
    A=Path(__file__).resolve().parents[2]/'assets'; d=(A/'skull-photo.glb').read_bytes(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); bn=d[28+n:]
    def acc(a):
        a=j['accessors'][a]; v=j['bufferViews'][a['bufferView']]; k={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]; return np.frombuffer(bn,{5126:'<f4',5125:'<u4'}[a['componentType']],a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    p=j['meshes'][0]['primitives'][0]; at=p['attributes']; P,N,U,I=acc(at['POSITION']).astype(float),acc(at['NORMAL']),acc(at['TEXCOORD_0']).astype(float),acc(p['indices']).ravel().astype(np.int64)
    lo,ps,us=P.min(0),np.ptp(P,axis=0).max()/65535,U.max()/16383; assert U.min()>=0      # a hundredth of a millimetre, and an eighth of a pixel
    run=lambda a:planes(np.diff(a,axis=0,prepend=0).T.ravel())
    (A/'skull.bin').write_bytes(struct.pack('<2I6f',len(P),len(I),*lo,ps,us,0)+run(np.round((P-lo)/ps).astype(int))+run(np.round(N*127).astype(int))+run(np.round(U/us).astype(int))+run(I[:,None]))
    v=j['bufferViews'][j['images'][0]['bufferView']]; (A/'skull.jpg').write_bytes(bn[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]); print('skull',len(P),'points',len(I)//3,'faces')
if __name__=='__main__':skull()
