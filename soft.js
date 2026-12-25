// The horse's soft tissue in Examine: muscles, tendons and ligaments laid on the skeleton. tools/soft/build.py makes the
// shapes (left side only, closed tubes of rings), tools/soft/facts.py what is said about them. This file turns them into
// meshes for both sides that behave like the bones in atlas.js: each has .bone (the facts), .box, .base and .anchor.
import * as T from 'three';
import { makeMaterial } from './canine/materials.js';
import { bytes, json, points } from './feed.js';

export const LAYERS = {
  bone:       { name:'Bones', one:'Bone, modelled', color:'#d9cdb0', rank:0, kind:'bone', rows:['Position','Form','Attachments'] },
  tendon:     { name:'Tendons and ligaments', one:'Tendon or ligament', short:'Tendons', color:'#e2d9c4', rank:1, kind:'tendon' },
  artery:     { name:'Arteries', one:'Artery', color:'#d8352c', rank:1, kind:'artery', tint:0xc9201b, rows:['From','Course','Supplies'] },
  vein:       { name:'Veins', one:'Vein', color:'#4f74d9', rank:1, kind:'vein', tint:0x3558b8, rows:['Into','Course','Drains'] },
  nerve:      { name:'Nerves', one:'Nerve', color:'#ffd95e', rank:1, kind:'nerve', tint:0xffd257, rows:['From','Course','Supplies'] },
  landmark:   { name:'Bony landmarks', one:'Landmark on a bone', short:'Bony landmarks', color:'#35c9c1', rank:0, kind:'cartilage', tint:0x19b8b0, rows:['Position','Form','Attachments and neighbours'] },
  organ:      { name:'Organs', one:'Organ', color:'#d98f86', rank:.5, kind:'mucosa', rows:['Position','Form','Function'] },
  lymph:      { name:'Lymph nodes', one:'Lymph', short:'Lymph', color:'#9cc168', rank:.5, kind:'gland', tint:0x93b050, rows:['Position','Drains','Passes on to'] },
  hoof:       { name:'Hoof, chestnut and ergot', one:'Part of the hoof', short:'Hoof and horn', color:'#a98c6a', rank:0, kind:'cartilage', tint:0x8d7a63, rows:['Position','Form','Role'] },
  synovial:   { name:'Joint pouches, bursae and sheaths', one:'Joint pouch, bursa or sheath', short:'Joint pouches', color:'#a98be0', rank:.6, kind:'cartilage', tint:0xa98be0, rows:['Position','Extent','Communicates with'] },
  muscle_deep:{ name:'Deep muscles', one:'Deep muscle', short:'Deep muscles', color:'#8d3a31', rank:2, kind:'muscle' },
  muscle_sup: { name:'Superficial muscles', one:'Superficial muscle', short:'Superficial muscles', color:'#c0574a', rank:3, kind:'muscle' },
  skin:       { name:'Skin muscles', one:'Muscle in the skin', short:'Skin muscles', color:'#d99a86', rank:4, kind:'muscle' },
};

function shape(part, xyz, tendon, side) {
  const {len,sheet}=part, tubes=[[part.nu,part.nr,part.at],...(part.more||[])], n=tubes.reduce((s,t)=>s+t[0]*t[1],0), position=new Float32Array(n*3), uv=new Float32Array(n*2), color=new Float32Array(n*3).fill(1);
  const flip=side==='right'?-1:1, index=[]; let first=0, anchor;
  for (const [nu,nr,at] of tubes) {
  const from=index.length, p=k=>[xyz[(at+k)*3],xyz[(at+k)*3+1],xyz[(at+k)*3+2]];
  // One tile of fibre texture to 60 cm across the grain and 1 m along it. The two faces share v, so there is no seam.
  const mid=Math.floor(nu/2)*nr; let round=0;
  for (let j=0;j<nr;j++) { const a=p(mid+j),b=p(mid+(j+1)%nr); round+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]); }
  round*=1e-4;
  const seed=(at*.61803)%1;
  for (let i=0;i<nu;i++) for (let j=0;j<nr;j++) {
    const k=first+i*nr+j, q=p(i*nr+j);
    position[k*3]=q[0]*1e-4; position[k*3+1]=q[1]*1e-4; position[k*3+2]=q[2]*1e-4*flip;
    const across=sheet ? Math.min(j,nr-1-j)/(nr/2-1) : 1-Math.abs(j/nr*2-1);
    uv[k*2]=seed+i/(nu-1)*len; uv[k*2+1]=seed+across*round/2/.6;
    color[k*3+2]=1+1.35*tendon[at+i*nr+j]/255;
  }
  const tri=(a,b,c)=>flip>0?index.push(first+a,first+b,first+c):index.push(first+a,first+c,first+b);
  for (let i=0;i<nu-1;i++) for (let j=0;j<nr;j++) {
    const a=i*nr+j,b=i*nr+(j+1)%nr; tri(a,b,a+nr); tri(b,b+nr,a+nr);
  }
  for (let j=0;j<nr/2-1;j++) for (const [base,way] of [[0,0],[(nu-1)*nr,1]]) {      // close both ends
    const a=base+j,b=base+j+1,c=base+nr-1-j,d=base+nr-2-j;
    if (way) { tri(a,b,c); if (d!==b) tri(b,d,c); } else { tri(a,c,b); if (d!==b) tri(b,c,d); }
  }
  // Outward whichever way the rings were wound.
  let volume=0; const P=k=>[position[k*3],position[k*3+1],position[k*3+2]];
  for (let t=from;t<index.length;t+=3) {
    const [a,b,c]=[P(index[t]),P(index[t+1]),P(index[t+2])];
    volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  }
  if (volume<0) for (let t=from;t<index.length;t+=3) [index[t+1],index[t+2]]=[index[t+2],index[t+1]];
  const k=(first+mid+(sheet?Math.floor(nr/4):0))*3; anchor??=new T.Vector3(position[k],position[k+1],position[k+2]);      // where its label points: the belly, on the face turned outward
  first+=nu*nr;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(position,3)); g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setIndex(index); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return { g, anchor };
}

export async function loadSoft(prefix='') {      // '' for the horse, 'cow-' for the cow
  const [set,facts,buffer]=await Promise.all([json(`data/${prefix}soft.json`),json(`data/${prefix}soft-facts.json`),bytes(`assets/${prefix}soft.bin`)]);
  const {xyz,tendon}=points(buffer,set), group=new T.Group(), items=[];
  for (const part of set.parts) for (const side of part.mid?['midline']:part.only?[part.only]:['left','right']) {
    const f=facts[part.id], layer=LAYERS[part.layer], {g,anchor}=shape(part,xyz,tendon,side);
    const material=makeMaterial(f.kind||layer.kind,f.tint?{color:parseInt(f.tint,16)}:layer.tint?{color:layer.tint}:{},g); material.transmission=0; material.vertexColors=layer.kind==='muscle'; material.polygonOffset=true; material.polygonOffsetFactor=-layer.rank*.6; material.polygonOffsetUnits=-layer.rank;
    const m=new T.Mesh(g,material); m.name=`${part.id}_${side[0]}`;
    m.bone={...f,id:m.name,short:f.name.replace(/ \([^)]*\)$/,''),side,group:part.id,confidence:'',soft:part.id};
    if (f.on) m.bone.on=`${f.on}_${side[0]}`;
    m.layer=part.layer; m.base=material; m.box=g.boundingBox.clone(); m.anchor=anchor;
    items.push(m); group.add(m);
  }
  group.name='soft';
  return { group, items };
}
