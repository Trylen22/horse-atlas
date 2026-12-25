// The section tool in Examine: one flat cut through everything that is showing, in any of the three planes used on an
// animal. The renderer clips what is nearer than the cut; here the cut face of each part is filled in, by counting in the
// stencil where the eye goes into a solid through the plane, and painting its own tissue there. Outer parts are painted
// first, so what lies inside them is drawn over them. The cut always faces the camera.
import * as T from 'three';

const V=T.Vector3;
export const PLANES={
  Sagittal:  { axis:2, view:'Left',    say:v=>Math.abs(v)<.004?'On the midline':`${Math.round(Math.abs(v)*100)} cm ${v<0?'left':'right'} of the midline` },
  Transverse:{ axis:0, view:'Cranial' },
  Dorsal:    { axis:1, view:'Dorsal',  say:v=>`${Math.round(v*100)} cm above the ground${v<.75?', straight across the limbs':''}` },
};
const AIR=0x0c0a0b, BLOOD=0x42090c, FOOD=0x473a1c, MARROW=0xd9ae62, SPONGE=0xc9a884;
// Hollow parts: how thick the wall is, in metres, and what is inside.
const WALL={ trachea:[.003,AIR], larynx:[.007,AIR], nasopharynx:[.003,AIR], guttural_pouch:[.0012,AIR], conchofrontal_sinus:[.0012,AIR], frontal_sinus:[.0012,AIR], maxillary_sinus:[.0012,AIR],
  caudal_maxillary_sinus:[.0012,AIR], rostral_maxillary_sinus:[.0012,AIR], sphenopalatine_sinus:[.0012,AIR], oesophagus:[.006,AIR], stomach:[.007,FOOD], duodenum:[.0035,FOOD], jejunum:[.0035,FOOD],
  ileum:[.005,FOOD], caecum:[.004,FOOD], right_ventral_colon:[.004,FOOD], left_ventral_colon:[.004,FOOD], pelvic_flexure:[.004,FOOD], left_dorsal_colon:[.004,FOOD], right_dorsal_colon:[.004,FOOD],
  small_colon:[.004,FOOD], rectum:[.005,FOOD], urinary_bladder:[.005,0xb08a34], uterus:[.010,AIR], left_ventricle:[.030,BLOOD], right_ventricle:[.012,BLOOD], left_atrium:[.005,BLOOD], right_atrium:[.005,BLOOD],
  aorta:[.0035,BLOOD], brachiocephalic_trunk:[.003,BLOOD], pulmonary_trunk:[.003,BLOOD], common_carotid:[.0014,BLOOD], external_iliac_femoral:[.0014,BLOOD], cranial_vena_cava:[.0015,0x232a52],
  caudal_vena_cava:[.0015,0x232a52], jugular_vein:[.001,0x232a52], portal_vein:[.0012,0x232a52], eye:[.0025,0x8fa6ad] };
const LONG=/^(femur|tibia|humerus|radius_ulna|metacarpal_3|metatarsal_3)/;
// What each part looks like cut across: colour and grain (1 muscle, 2 spongy bone, 3 soft organ), then the same for its inside.
function tissue(m) {
  const id=m.bone.soft||m.bone.id, base=m.base.color.getHex();
  const c={artery:[0xa3241d],vein:[0x3a58a6],nerve:[0xf4df98],lymph:[0x93a354,3],tendon:[0xe9e1cd]}[m.layer];
  if (id==='skull') return [0xe6d3b0,0,.0045,0x120e0d,0,-1];      // the scans hold only the outside of a skull; what is drawn inside goes over this
  if (id.startsWith('mandible')) return [0xe6d3b0,0,.004,SPONGE,2,-1];
  if (!m.layer || m.layer==='bone') return /cheek|incis|canine|horn/.test(id)?[0xf3ecda,0,0,0,0,5.5]:LONG.test(id)?[0xefe0c2,0,.007,MARROW,2,5]:[0xefe0c2,0,.0016,SPONGE,2,5];
  if (m.layer.startsWith('muscle') || m.layer==='skin') return [0xc9a08c,0,.0007,0x7d2f28,1,m.layer==='muscle_sup'?3:3.2];
  const wall=WALL[id], rank={tendon:4,hoof:1,organ:2}[m.layer]??6;
  return [c?c[0]:base,c?c[1]||0:m.layer==='organ'?3:0,wall?wall[0]:0,wall?wall[1]:0,0,rank];
}

// A surface with holes is closed with a fan to the middle of each hole, so that it has an inside.
const shut=new WeakMap();
function closed(g) {
  if (shut.has(g)) return shut.get(g);
  const p=g.attributes.position, n=g.index?g.index.count:p.count, at=k=>g.index?g.index.getX(k):k, ids=new Map(), same=new Int32Array(p.count), first=[];
  for (let i=0;i<p.count;i++) { const k=Math.round(p.getX(i)*2e5)+','+Math.round(p.getY(i)*2e5)+','+Math.round(p.getZ(i)*2e5); let j=ids.get(k); if (j===undefined) { j=first.length; ids.set(k,j); first.push(i); } same[i]=j; }
  const W=first.length, open=new Map();
  for (let t=0;t<n;t+=3) {
    const v=[same[at(t)],same[at(t+1)],same[at(t+2)]]; if (v[0]===v[1]||v[1]===v[2]||v[2]===v[0]) continue;
    for (let k=0;k<3;k++) { const a=v[k],b=v[(k+1)%3], back=b*W+a, c=open.get(back); if (c) c>1?open.set(back,c-1):open.delete(back); else open.set(a*W+b,(open.get(a*W+b)||0)+1); }
  }
  let out=g;
  if (open.size) {
    const up=new Map(), find=a=>{ while (up.get(a)!==a) { up.set(a,up.get(up.get(a))); a=up.get(a); } return a; };
    for (const e of open.keys()) for (const a of [Math.floor(e/W),e%W]) if (!up.has(a)) up.set(a,a);
    for (const e of open.keys()) up.set(find(Math.floor(e/W)),find(e%W));
    const mid=new Map(); for (const a of up.keys()) { const r=find(a), q=mid.get(r)||[0,0,0,0], i=first[a]; q[0]+=p.getX(i);q[1]+=p.getY(i);q[2]+=p.getZ(i);q[3]++; mid.set(r,q); }
    const xyz=new Float32Array((p.count+mid.size)*3), nor=new Float32Array((p.count+mid.size)*3), nn=g.attributes.normal, index=[]; let c=p.count;
    for (let i=0;i<p.count;i++) { xyz.set([p.getX(i),p.getY(i),p.getZ(i)],i*3); if (nn) nor.set([nn.getX(i),nn.getY(i),nn.getZ(i)],i*3); }
    for (const q of mid.values()) { xyz.set([q[0]/q[3],q[1]/q[3],q[2]/q[3]],c*3); q.at=c++; }
    for (let k=0;k<n;k++) index.push(at(k));
    for (const [e,times] of open) { const a=Math.floor(e/W), b=e%W, m=mid.get(find(a)).at; for (let k=0;k<times;k++) index.push(first[b],first[a],m); }
    out=new T.BufferGeometry(); out.setAttribute('position',new T.BufferAttribute(xyz,3)); out.setAttribute('normal',new T.BufferAttribute(nor,3)); out.setIndex(index); out.computeBoundingBox(); out.computeBoundingSphere();
  }
  shut.set(g,out); return out;
}

export function createSection(renderer,camera,items) {
  const scene=new T.Scene(), plane=new T.Plane(new V(1,0,0),0), where={value:new T.Vector4()}, axis={value:0}, fills=new Map(), counters=new Map();
  scene.matrixAutoUpdate=false;
  const count=(wall)=>{      // back faces count up and front faces down: what is left is where the plane is inside the solid
    const key=wall; if (counters.has(key)) return counters.get(key);
    const make=(side,op)=>new T.ShaderMaterial({ side, colorWrite:false, depthWrite:false, depthTest:false, stencilWrite:true, stencilFunc:T.AlwaysStencilFunc, stencilZPass:op, stencilZFail:op, stencilFail:op,
      uniforms:{where,wall:{value:wall}}, vertexShader:'uniform float wall; varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; if(wall>0.) w-=normalize(mat3(modelMatrix)*normal)*wall; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader:'uniform vec4 where; varying vec3 w; void main(){ if(dot(where.xyz,w)+where.w<0.) discard; gl_FragColor=vec4(1.); }' });
    const pair=[make(T.BackSide,T.IncrementWrapStencilOp),make(T.FrontSide,T.DecrementWrapStencilOp)]; counters.set(key,pair); return pair;
  };
  const sheet=new T.PlaneGeometry(1,1);
  const paint=(color,grain)=>new T.ShaderMaterial({ side:T.DoubleSide, depthWrite:false, stencilWrite:true, stencilRef:0, stencilFunc:T.NotEqualStencilFunc, stencilZPass:T.ZeroStencilOp, stencilZFail:T.ZeroStencilOp, stencilFail:T.KeepStencilOp,
    uniforms:{axis,color:{value:new T.Color(color)},grain:{value:grain},glow:{value:new T.Color(0)}},
    vertexShader:'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader:`uniform float axis,grain; uniform vec3 color,glow; varying vec3 w;
      vec2 h(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
      vec2 cells(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), r=g+h(i+g)-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return sqrt(vec2(a,b)); }
      void main(){
        vec2 p=axis<.5?w.zy:axis<1.5?w.xz:w.xy; vec3 c=color*1.22;
        if(grain>2.5){ vec2 e=cells(p*160.); c*=.93+.14*e.x; }
        else if(grain>1.5){ vec2 e=cells(p*520.); c*=mix(.62,1.12,smoothstep(.05,.5,e.y-e.x)*-1.+1.); }
        else if(grain>.5){ vec2 e=cells(p*170.); float size=fwidth(p.x)+fwidth(p.y); c=mix(c,c*1.32+.03,(1.-smoothstep(.02,.13,e.y-e.x))*clamp(1.-size*220.,0.,1.)); c*=.94+.12*h(floor(p*170.)).x; }
        gl_FragColor=vec4(c+glow,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  function fill(m) {
    const g=closed(m.geometry); let f=fills.get(m);
    if (f && f.g===g) return f;
    if (f) scene.remove(...f.all);
    const [color,grain,wall,inside,grain2,rank]=tissue(m), solid=mat=>{ const o=new T.Mesh(g,mat); o.matrixAutoUpdate=false; o.frustumCulled=false; return o; }, flat=mat=>{ const o=new T.Mesh(sheet,mat); o.frustumCulled=false; return o; };
    f={ g, rank, all:[...count(0).map(solid)], quads:[flat(paint(color,grain))] }; f.solids=[...f.all]; f.all.push(f.quads[0]);
    if (wall) { const inner=count(wall).map(solid), q=flat(paint(inside,grain2)); f.solids.push(...inner); f.quads.push(q); f.all.push(...inner,q); }
    f.size=m.box.getSize(new V()).length(); fills.set(m,f); scene.add(...f.all); return f;
  }
  let on=false, name='Transverse', at=0, crossing=[];
  const S={
    get on(){return on;}, get name(){return name;}, get at(){return at;}, plane, get crossing(){return crossing;},
    set(next,value){ name=next; at=value; on=true; axis.value=PLANES[name].axis; S.face(); },
    off(){ on=false; crossing=[]; renderer.clippingPlanes=[]; },
    face(){      // the half nearer the camera is the one taken away
      const k=PLANES[name].axis, side=camera.position.getComponent(k)>at?-1:1;
      plane.normal.set(0,0,0).setComponent(k,side); plane.constant=-side*at; where.value.set(...plane.normal,plane.constant); renderer.clippingPlanes=[plane];
    },
    range(items){ const b=new T.Box3(); items.forEach(m=>b.union(m.box)); const k=PLANES[name].axis; return [b.min.getComponent(k),b.max.getComponent(k)]; },
    cuts(m){ const k=PLANES[name].axis; return m.box.min.getComponent(k)<at && m.box.max.getComponent(k)>at; },
    draw(lit){      // over the scene already drawn
      const k=PLANES[name].axis;
      crossing=items().filter(m=>S.cuts(m)).map(m=>[m,fill(m)]).sort((a,b)=>a[1].rank-b[1].rank || b[1].size-a[1].size);
      for (const o of scene.children) o.visible=false;
      crossing.forEach(([m,f],i)=>{
        for (const o of f.solids) { o.matrix.copy(m.matrixWorld); o.matrixWorld.copy(m.matrixWorld); }
        f.all.forEach((o,j)=>{ o.visible=true; o.renderOrder=i*4+(j<2?0:j===2?1:j<5?2:3); });
        for (const q of f.quads) {
          m.box.getCenter(q.position).setComponent(k,at+plane.normal.getComponent(k)*1e-4); const s=m.box.getSize(new V());
          q.rotation.set(k===1?Math.PI/2:0,k===0?Math.PI/2:0,0); q.scale.set((k===0?s.z:s.x)*1.02+.004,(k===1?s.z:s.y)*1.02+.004,1);
          q.material.uniforms.glow.value.set(lit(m)); q.updateMatrixWorld();
        }
      });
      const keep=renderer.clippingPlanes; renderer.clippingPlanes=[]; renderer.autoClear=false; renderer.render(scene,camera); renderer.autoClear=true; renderer.clippingPlanes=keep;
    },
    inside(m,p){      // which way the surface is crossed, going into what is left
      probe.geometry=closed(m.geometry); probe.matrixWorld.copy(m.matrixWorld); ray.set(p,plane.normal); let n=0; const N=new V();
      for (const h of ray.intersectObject(probe,false)) n+=Math.sign(N.copy(h.face.normal).transformDirection(m.matrixWorld).dot(plane.normal));
      return n!==0;
    },
    pick(r){      // the part whose cut face is under the pointer, or what can be seen past it
      const p=r.ray.intersectPlane(plane,new V());
      if (p) for (let i=crossing.length-1;i>=0;i--) { const m=crossing[i][0]; if (m.box.containsPoint(p) && S.inside(m,p)) return m; }
      return r.intersectObjects(items(),false).find(h=>plane.distanceToPoint(h.point)>-1e-6)?.object;
    },
    middle(m){      // where a label for its cut face goes, and how big the face is
      const key=name+at, f=fills.get(m); if (f?.key===key) return f.middle;
      const g=closed(m.geometry), P=g.attributes.position, n=g.index?g.index.count:P.count, k=PLANES[name].axis, a=[new V(),new V(),new V()], sum=new V(), box=new T.Box3(), pts=[], way=new V(), n1=new V(), n2=new V(); let long=0, area=0;
      for (let t=0;t<n;t+=3) {
        const e=[]; for (let j=0;j<3;j++) a[j].fromBufferAttribute(P,g.index?g.index.getX(t+j):t+j).applyMatrix4(m.matrixWorld);
        for (let j=0;j<3;j++) { const p=a[j],q=a[(j+1)%3],u=p.getComponent(k)-at,v=q.getComponent(k)-at; if (u*v<0) e.push(p.clone().lerp(q,u/(u-v))); }
        if (e.length===2) { way.crossVectors(plane.normal,n1.subVectors(a[1],a[0]).cross(n2.subVectors(a[2],a[0]))); if (n1.subVectors(e[1],e[0]).dot(way)<0) e.reverse(); area+=n1.crossVectors(e[0],e[1]).dot(plane.normal)/2;      // the outline, always the same way round
          const l=e[0].distanceTo(e[1]), c=e[0].clone().add(e[1]).multiplyScalar(.5); sum.addScaledVector(c,l); long+=l; box.expandByPoint(c); pts.push(c); }
      }
      let c=null; if (long) { c=sum.multiplyScalar(1/long); if (f?.rank<0 || !S.inside(m,c)) c=pts.reduce((b,q)=>q.distanceTo(c)<b.distanceTo(c)?q:b); }
      const middle=c && {p:c,size:box.getSize(new V()).length(),area:Math.abs(area)}; if (f) { f.key=key; f.middle=middle; } return middle;
    },
  };
  const probe=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide})), ray=new T.Raycaster();
  return S;
}
