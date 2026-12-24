"""Make a rigged GLB smaller without touching its shape: python3 tools/pack-glb.py in.glb out.glb
Skin weights to bytes (each vertex still adds up to one), texture coordinates and rotation keys to 16 bits, and anything
stored twice kept once (every bone of a clip carries its own copy of the same times). Positions, normals and pictures are
left exactly as they were."""
import json,struct,sys
import numpy as np
D={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};N=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
raw=open(sys.argv[1],'rb').read();n=struct.unpack('<I',raw[12:16])[0];j=json.loads(raw[20:20+n]);blob=raw[28+n:]
A,V=j['accessors'],j['bufferViews']
def read(i):
    a=A[i];v=V[a['bufferView']];assert 'sparse' not in a and v.get('byteStride') in(None,D[a['componentType']]().itemsize*N[a['type']]),a
    return np.frombuffer(blob,D[a['componentType']],a['count']*N[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
data=[read(i) for i in range(len(A))];norm=[a.get('normalized',False) for a in A]
for m in j['meshes']:
    for p in m['primitives']:
        for k,i in p['attributes'].items():
            if data[i].dtype!=np.float32:continue
            if k.startswith('WEIGHTS'):
                w=data[i]/np.maximum(1e-9,data[i].sum(1,keepdims=True))*255;b=np.floor(w);left=(255-b.sum(1)).round().astype(int);order=np.argsort(-(w-b),1)
                for c in range(4):b[np.arange(len(b)),order[:,c]]+=left>c
                assert (b.sum(1)==255).all();data[i]=b.astype(np.uint8);norm[i]=True
            if k.startswith('TEXCOORD') and data[i].min()>=0 and data[i].max()<=1:data[i]=(data[i]*65535).round().astype(np.uint16);norm[i]=True
for a in j.get('animations',[]):
    for c in a['channels']:
        i=a['samplers'][c['sampler']]['output']
        if c['target']['path']=='rotation' and data[i].dtype==np.float32:data[i]=(data[i].clip(-1,1)*32767).round().astype(np.int16);norm[i]=True
out=bytearray();views=[];acc=[];seen={};to={}
def view(b,target=None):
    while len(out)%4:out.append(0)
    views.append(dict(buffer=0,byteOffset=len(out),byteLength=len(b),**({'target':target} if target else {})));out.extend(b);return len(views)-1
for i,a in enumerate(A):
    d=data[i];key=(d.dtype.str,a['type'],norm[i],d.tobytes())
    if key not in seen:
        e=dict(bufferView=view(d.tobytes(),V[a['bufferView']].get('target')),componentType=next(k for k,t in D.items() if t==d.dtype),count=a['count'],type=a['type'])
        if norm[i]:e['normalized']=True
        if 'min' in a and d.dtype==np.float32:e['min'],e['max']=a['min'],a['max']
        seen[key]=len(acc);acc.append(e)
    to[i]=seen[key]
for m in j['meshes']:
    for p in m['primitives']:
        p['attributes']={k:to[i] for k,i in p['attributes'].items()};p['indices']=to[p['indices']]
for s in j.get('skins',[]):s['inverseBindMatrices']=to[s['inverseBindMatrices']]
for a in j.get('animations',[]):
    for s in a['samplers']:s['input'],s['output']=to[s['input']],to[s['output']]
for im in j.get('images',[]):v=V[im['bufferView']];im['bufferView']=view(blob[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
while len(out)%4:out.append(0)
j['accessors'],j['bufferViews'],j['buffers']=acc,views,[dict(byteLength=len(out))]
t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(sys.argv[2],'wb').write(struct.pack('<4sII',b'glTF',2,28+len(t)+len(out))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(out),b'BIN\0')+out)
print(f'{len(raw):,} -> {28+len(t)+len(out):,} bytes; list {n:,} -> {len(t):,}; accessors {len(A)} -> {len(acc)}')
