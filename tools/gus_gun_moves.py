"""Takes the three shotgun moves (carry, patrol, raise and lower) out of the workshop's equipped Gus and keeps only the motion:
python3 tools/gus_gun_moves.py "../human-walk/cast/Gus shotgun.glb"  ->  assets/gus-gun-moves.glb
No meshes go in: the game puts these on assets/gus-player.glb (same 65 bones) with the shotgun it already has."""
import json,struct,sys
from pathlib import Path
b=Path(sys.argv[1]).read_bytes();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);raw=b[28+n:]
used=sorted({c['target']['node'] for a in g['animations'] for c in a['channels']}|{i for i,x in enumerate(g['nodes']) if x.get('name') in('GusPlacement','GusShotgun','StockAlignment')})
ids={k:i for i,k in enumerate(used)};out=bytearray();views=[];acc=[];memo={}
def keep(i):
    if i not in memo:
        a=dict(g['accessors'][i]);v=g['bufferViews'][a['bufferView']];size=v['byteLength']-a.get('byteOffset',0);at=v.get('byteOffset',0)+a.pop('byteOffset',0)
        width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]*4*a['count'];assert a['componentType']==5126 and width<=size
        while len(out)%4:out.append(0)
        a['bufferView']=len(views);views.append(dict(buffer=0,byteOffset=len(out),byteLength=width));out.extend(raw[at:at+width]);memo[i]=len(acc);acc.append(a)
    return memo[i]
nodes=[{k:v for k,v in g['nodes'][i].items() if k in('name','matrix','translation','rotation','scale')} for i in used]
anims=[dict(name=a['name'],channels=[dict(sampler=c['sampler'],target=dict(node=ids[c['target']['node']],path=c['target']['path'])) for c in a['channels']],
            samplers=[dict(input=keep(s['input']),output=keep(s['output']),interpolation=s['interpolation']) for s in a['samplers']]) for a in g['animations']]
doc=dict(asset=dict(version='2.0',generator='tools/gus_gun_moves.py'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,animations=anims,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(out))])
j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*(-len(j)%4);out+=b'\0'*(-len(out)%4)
p=Path(__file__).parent.parent/'assets/gus-gun-moves.glb'
p.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(j)+len(out),len(j),0x4e4f534a)+j+struct.pack('<I4s',len(out),b'BIN\0')+out)
print(p.stat().st_size//1024,'KB',[a['name'] for a in anims],len(nodes),'nodes')
