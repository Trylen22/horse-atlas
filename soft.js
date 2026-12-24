// The horse's soft tissue in Examine: muscles, tendons and ligaments laid on the skeleton. tools/soft/build.py makes the
// shapes (left side only, closed tubes of rings), tools/soft/facts.py what is said about them. This file turns them into
// meshes for both sides that behave like the bones in atlas.js: each has .bone (the facts), .box, .base and .anchor.
import * as T from 'three';
import { makeMaterial } from './canine/materials.js';

export const LAYERS = {
  bone:       { name:'Bones', color:'#d9cdb0', rank:0 },
  tendon:     { name:'Tendons and ligaments', one:'Tendon or ligament', short:'Tendons', color:'#e2d9c4', rank:1, kind:'tendon' },
  muscle_deep:{ name:'Deep muscles', one:'Deep muscle', short:'Deep muscles', color:'#8d3a31', rank:2, kind:'muscle' },
  muscle_sup: { name:'Superficial muscles', one:'Superficial muscle', short:'Superficial muscles', color:'#c0574a', rank:3, kind:'muscle' },
};

function shape(part, xyz, tendon, side) {
  const {nu,nr,at,len,sheet}=part, n=nu*nr, position=new Float32Array(n*3), uv=new Float32Array(n*2), color=new Float32Array(n*3).fill(1);
  const flip=side==='right'?-1:1, p=k=>[xyz[(at+k)*3],xyz[(at+k)*3+1],xyz[(at+k)*3+2]];
  // One tile of fibre texture to 60 cm across the grain and 1 m along it. The two faces share v, so there is no seam.
  const mid=Math.floor(nu/2)*nr; let round=0;
  for (let j=0;j<nr;j++) { const a=p(mid+j),b=p(mid+(j+1)%nr); round+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]); }
  round*=1e-4;
  const seed=(at*.61803)%1;
  for (let i=0;i<nu;i++) for (let j=0;j<nr;j++) {
    const k=i*nr+j, q=p(k);
    position[k*3]=q[0]*1e-4; position[k*3+1]=q[1]*1e-4; position[k*3+2]=q[2]*1e-4*flip;
    const across=sheet ? Math.min(j,nr-1-j)/(nr/2-1) : 1-Math.abs(j/nr*2-1);
    uv[k*2]=seed+i/(nu-1)*len; uv[k*2+1]=seed+across*round/2/.6;
    color[k*3+2]=1+1.35*tendon[at+k]/255;
  }
  const index=[], tri=(a,b,c)=>flip>0?index.push(a,b,c):index.push(a,c,b);
  for (let i=0;i<nu-1;i++) for (let j=0;j<nr;j++) {
    const a=i*nr+j,b=i*nr+(j+1)%nr; tri(a,b,a+nr); tri(b,b+nr,a+nr);
  }
  for (let j=0;j<nr/2-1;j++) for (const [base,way] of [[0,0],[(nu-1)*nr,1]]) {      // close both ends
    const a=base+j,b=base+j+1,c=base+nr-1-j,d=base+nr-2-j;
    if (way) { tri(a,b,c); if (d!==b) tri(b,d,c); } else { tri(a,c,b); if (d!==b) tri(b,c,d); }
  }
  // Outward whichever way the rings were wound.
  let volume=0; const P=k=>[position[k*3],position[k*3+1],position[k*3+2]];
  for (let t=0;t<index.length;t+=3) {
    const [a,b,c]=[P(index[t]),P(index[t+1]),P(index[t+2])];
    volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  }
  if (volume<0) for (let t=0;t<index.length;t+=3) [index[t+1],index[t+2]]=[index[t+2],index[t+1]];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(position,3)); g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setIndex(index); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  // Where its label points: the middle of the belly, on the face turned outward.
  const k=mid+(sheet?Math.floor(nr/4):0); return { g, anchor:new T.Vector3(position[k*3],position[k*3+1],position[k*3+2]) };
}

export async function loadSoft() {
  const [set,facts,buffer]=await Promise.all([fetch('data/soft.json').then(r=>r.json()),fetch('data/soft-facts.json').then(r=>r.json()),fetch('assets/soft.bin').then(r=>r.arrayBuffer())]);
  const xyz=new Int16Array(buffer,0,set.count*3), tendon=new Uint8Array(buffer,set.count*6), group=new T.Group(), items=[];
  for (const part of set.parts) for (const side of part.mid?['midline']:['left','right']) {
    const f=facts[part.id], layer=LAYERS[part.layer], {g,anchor}=shape(part,xyz,tendon,side);
    const material=makeMaterial(layer.kind,{},g); material.vertexColors=layer.kind==='muscle'; material.polygonOffset=true; material.polygonOffsetFactor=-layer.rank*.6; material.polygonOffsetUnits=-layer.rank;
    const m=new T.Mesh(g,material); m.name=`${part.id}_${side[0]}`;
    m.bone={...f,id:m.name,short:f.name.replace(/ \([^)]*\)$/,''),side,group:part.id,confidence:'',soft:part.id};
    m.layer=part.layer; m.base=material; m.box=g.boundingBox.clone(); m.anchor=anchor;
    items.push(m); group.add(m);
  }
  group.name='soft';
  return { group, items };
}
