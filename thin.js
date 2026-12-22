// Lighter versions of a dense mesh, for when it is small on the screen and for its shadow. Only the list of triangles
// changes: vertices that share a cell `size` across are drawn as the first of them, so the coat, bones and normals stay
// those of the full mesh and nothing new is uploaded but the shorter list.
import {BufferAttribute} from 'three';

export function thin(geometry,size) {
  const p=geometry.attributes.position,ix=geometry.index.array,cells=new Map(),to=new Uint32Array(p.count);
  for(let i=0;i<p.count;i++) {
    const k=(Math.round(p.getX(i)/size)+1024)+2048*(Math.round(p.getY(i)/size)+1024)+4194304*(Math.round(p.getZ(i)/size)+1024);
    const first=cells.get(k);
    if(first===undefined){cells.set(k,i);to[i]=i;}else to[i]=first;
  }
  const out=[];
  for(let t=0;t<ix.length;t+=3) {
    const a=to[ix[t]],b=to[ix[t+1]],c=to[ix[t+2]];
    if(a!==b && b!==c && a!==c)out.push(a,b,c);
  }
  return new BufferAttribute(new Uint32Array(out),1);
}

// levels: [[from this many metres off, triangle list], ...], nearest first; shade: the list for its shadow.
// While he wears some other list (a cut or lengthened body) he is left alone.
export function dress(mesh,full,levels,shade,at=mesh) {
  const swap=list=>{const g=mesh.geometry;if(g.index===full)g.index=list;},back=()=>{mesh.geometry.index=mesh.userData.worn;};
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    mesh.userData.worn=mesh.geometry.index;
    const e=camera.matrixWorld.elements,m=at.matrixWorld.elements,zoom=camera.isPerspectiveCamera?camera.projectionMatrix.elements[5]/2.6:1;
    const d=Math.hypot(e[12]-m[12],e[13]-m[13]-1,e[14]-m[14])/zoom;
    let list=null;for(const [from,l] of levels)if(d>=from)list=l;
    if(list)swap(list);
  };
  mesh.onAfterRender=back;
  mesh.onBeforeShadow=()=>{mesh.userData.worn=mesh.geometry.index;swap(shade);};
  mesh.onAfterShadow=back;
}
