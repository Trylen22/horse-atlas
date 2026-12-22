import {Vector3 as V, Quaternion as Q, Matrix4, MathUtils} from 'three';

const dt=1/120, delta=new V(), x=new V(), y=new V(), z=new V();
const frame=new Matrix4(), inv=new Q(), swing=new Q();
const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);

// Shortest translation out of an expanded footprint. Keep the same face
// through a thin rail, even if the first contact sample overshot its centre.
function project(p,r,box,normal) {
  const l=box[0]-r, h=box[1]+r, b=box[2]-r, f=box[3]+r;
  if (p.x<=l || p.x>=h || p.z<=b || p.z>=f) return;
  const d=Math.min(p.x-l,h-p.x,p.z-b,f-p.z);
  if (normal) {
    if (normal.x) p.x=normal.x<0?l:h;
    else p.z=normal.z<0?b:f;
  } else if (d===p.x-l) p.x=l;
  else if (d===h-p.x) p.x=h;
  else if (d===p.z-b) p.z=b;
  else p.z=f;
}

// The same samples protect locomotion, flight and the fitted ragdoll.
// Sample the long bones between joints too, including the swept toe.
const low = box => !box.perimeter && box[4]<=1.23;
const probes=[
  ['head',.115,.46,-.42], ['head',.15,.26,-.19], ['head',.15],
  ['neck3',.18], ['neck2',.22], ['neck1',.25], ['chest',.36,.08,-.08],
  ['body',.37], ['loin',.36], ['hips',.34,-.04], ['tail0',.09]
];
for (const side of ['L','R']) {
  for (const part of ['scap','hum','rad','can','pas','hoof','fem','tib','hcan','hpas','hhoof']) {
    const name=part+side;
    probes.push([name,/^(scap|hum|fem)/.test(part) ? .14 : .08]);
    if (part.endsWith('hoof')) probes.push([name,.06,.045,-.044]);
    else if (!part.endsWith('pas')) probes.push([name,.086,0,0,true]);
  }
}

function samples(A) {
  return A.contacts ??= probes.map(([name,r,dx=0,dy=0,mid])=>{
    const bone=A.B[name];
    const offset=mid ? bone.children[0].position.clone().multiplyScalar(.5) : new V(dx,dy,0);
    return {bone,name,r,offset,p:new V(),prev:new V()};
  });
}

function nearby(A,boxes) {
  const s=A.state, near=A.closeBoxes ??= [];
  near.length=0;
  for (const box of boxes) {
    if (s.x>box[0]-3 && s.x<box[1]+3 && s.z>box[2]-3 && s.z<box[3]+3 &&
        box[5]?.down==null) near.push(box);
  }
  return near;
}

export function clearOfRail(A,j) {
  if (Math.abs(A.state.x-j.x)>2.65 || Math.abs(A.state.z-j.z)>4.6) return true;
  if (A.state.crash || A.state.flight) return false;
  return samples(A).every(n=>{
    x.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    return x.y-n.r>1.04 || Math.abs(x.x-j.x)>n.r+.11 || Math.abs(x.z-j.z)>2.18+n.r;
  });
}

// Clip a segment against the expanded slabs, including the top plane.
// Keep the entry face even when an entire thin pole passes in one frame.
function sweep(n,box,prior) {
  const {p,r}=n, q=prior?n.prev:p;
  const dx=p.x-q.x||1e-10, dz=p.z-q.z||1e-10, dy=p.y-q.y;
  const ax=(box[0]-r-q.x)/dx, bx=(box[1]+r-q.x)/dx;
  const az=(box[2]-r-q.z)/dz, bz=(box[3]+r-q.z)/dz;
  const near=Math.max(0,Math.min(ax,bx),Math.min(az,bz));
  const far=Math.min(1,Math.max(ax,bx),Math.max(az,bz));
  if (near>far) return;
  // The farm boundary always holds the barrel. Neck and knees can
  // overhang the top only while they actually clear it.
  const top=n.name==='body' && box.perimeter ? Infinity : box[4]??Infinity;
  const bottom=box.bottom??0;
  if (q.y+Math.min(near*dy,far*dy)-r>top || q.y+Math.max(near*dy,far*dy)+r<bottom) return;
  if (dy>0) return Math.max(near,(bottom-r-q.y)/dy);
  return dy<0 ? Math.max(near,(top+r-q.y)/dy) : near;
}

function face(p,box,out) {
  const l=p.x-box[0], h=box[1]-p.x, b=p.z-box[2], f=box[3]-p.z;
  const d=Math.min(l,h,b,f);
  return out.set(d===l?-1:d===h?1:0,0,d===b?-1:d===f?1:0).normalize();
}

// A tree trunk is round: the blow runs from its centre to what touched it.
function round(p,box,out) {
  out.set(p.x-(box[0]+box[1])/2,0,p.z-(box[2]+box[3])/2);
  return out.lengthSq()<1e-6 ? out.set(1,0,0) : out.normalize();
}

function translate(A,dx,dz) {
  A.group.position.x=A.state.x+=dx;
  A.group.position.z=A.state.z+=dz;
  for (const L of A.legs) for (const p of [L.lock,L.gNow,L.p0]) {
    p.x+=dx; p.z+=dz;
  }
  A.group.updateMatrixWorld(true);
}

export function rigImpact(A,boxes,wild=false) {
  if (!boxes.length || A.wrap || A.long.n || A.pm.on) return;
  const s=A.state, close=nearby(A,boxes);
  if (!close.length) { A.tracking=false; return; }
  A.group.updateMatrixWorld(true);
  const prior=A.tracking && Math.hypot(s.x-A.lastX,s.z-A.lastZ)<1;
  let hit,part,rewindX=0,rewindZ=0,first=Infinity;
  for (const n of samples(A)) {
    n.p.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    for (const box of close) {
      const t=sweep(n,box,prior);
      if (t<first) {
        hit=box; part=n; first=t;
        rewindX=prior ? (n.prev.x-n.p.x)*(1-t) : 0;
        rewindZ=prior ? (n.prev.z-n.p.z)*(1-t) : 0;
      }
    }
    n.prev.copy(n.p);
  }
  A.lastX=s.x; A.lastZ=s.z; A.tracking=true;
  if (!hit) return;
  // Pull the striking probe back to its time of impact before releasing
  // a pole or transferring the velocity to the articulated body.
  const normal=face(A.group.position,hit,x);
  const rewind=Math.max(0,rewindX*normal.x+rewindZ*normal.z);
  if (rewind>0) translate(A,normal.x*rewind,normal.z*rewind);
  if (hit.tree) round(part.p,hit,normal);
  const speed=s.v*(Math.sin(s.yaw)*normal.z-Math.cos(s.yaw)*normal.x);
  // A slow pivot or idle can touch a post. Slide the pose clear without
  // interrupting the turn or repeatedly starting a recovery.
  if (!s.flight && (speed<.5 || s.rear>=0 || A.cart.on)) {
    confine(A,close);
    A.tracking=false;
    return;
  }
  A.tracking=false;
  // Walking into a wall is a stop. A low catch can still stumble.
  if (!s.flight && speed<2 && !(wild && low(hit))) {
    confine(A,close);
    return {hit,part:part.name,speed:Math.abs(speed),bump:true};
  }
  return {hit,part:part.name,speed:Math.abs(speed)};
}

function confine(A,boxes,over=false) {
  delta.set(0,0,0);
  for (const n of samples(A)) {
    x.copy(n.offset).applyMatrix4(n.bone.matrixWorld).add(delta);
    for (const box of boxes) {
      if (over && low(box)) continue;
      const r=clearance(x,n.r,box,n.name==='body');
      if (r===null) continue;
      y.copy(x);
      project(x,r+.003,box,face(A.group.position,box,z));
      delta.add(x).sub(y);
    }
  }
  if (delta.x || delta.z) translate(A,delta.x,delta.z);
}

// As the neck comes down, start drawing the muzzle back before it
// reaches rail height. This bevel keeps the full radius at the timber.
function clearance(p,r,box,barrel) {
  if (p.y+r<box.bottom) return null;
  if (box.perimeter) return barrel ? r : r-1.4*Math.max(0,p.y-r-box[4]);
  return p.y-r>box[4] ? null : r;
}

function contact(p,n,box,d) {
  if (box.tree) {
    const cx=(box[0]+box[1])/2, cz=(box[2]+box[3])/2, r=n.r+(box[1]-box[0])/2, dx=p.x-cx, dz=p.z-cz, far=Math.hypot(dx,dz);
    if (far<r && far>1e-4) { p.x=cx+dx*r/far; p.z=cz+dz*r/far; }
    return;
  }
  const r=clearance(p,n.r,box,n===d.byName.body);
  if (r===null) return;
  // Once a joint clears the lip it can land on top or drop down the
  // far side. Never project that joint back to the original strike face.
  if (d.trip && low(box)) {
    const side=Math.min(p.x-box[0],box[1]-p.x,p.z-box[2],box[3]-p.z);
    if (side<=-r) return;
    if (box[4]-p.y<=side) p.y=box[4]+r;
    else project(p,r,box);
  } else project(p,r,box,box===d.hit ? d.normal:null);
}

function build(A) {
  const nodes=[], links=[], byName={};
  function add(name,bone,r,w,limit,offset) {
    const n={key:name,bone,r,w,limit,offset,p:new V(),old:new V(),q:new Q(),pos:new V(),
      rest:new Q(),axis:new V(),world:new Q(),joint:new V()};
    nodes.push(n);
    return byName[name]=n;
  }
  function link(a,b,k=1,bend=false) {
    links.push({a,b,k,bend,length:0});
  }
  for (const bone of A.boneList) {
    const name=bone.name;
    if (name==='ribs' || name.startsWith('ear')) continue;
    const trunk=/^(body|chest|hips|loin)$/.test(name);
    const neck=name.startsWith('neck'), tail=name.startsWith('tail');
    const radius=trunk ? .36 : neck ? .17 : name==='head' ? .16 :
      tail ? .045 : name.includes('hoof') ? .078 : .085;
    const inverseMass=trunk ? .22 : neck ? .65 : tail ? 3 : 1;
    const limit=trunk ? .23 : neck ? .45 : tail ? .78 : 1.15;
    const n=add(name,bone,radius,inverseMass,limit);
    if (name==='body') continue;
    const parent=n.parent=byName[bone.parent.name];
    link(parent,n);
    if (parent.parent) link(parent.parent,n,.18,true);
    // Branch bones follow the spine. Scapulae and thighs hang off it.
    if (!/^(scap|fem|tail0)/.test(name)) parent.child=n;
  }
  // Joint rotations in the relaxed, slightly flexed leg. Bias the
  // hinge joints back into their sagittal plane as the load comes off.
  const flex={scap:0,hum:.09,rad:.4,can:-.92,pas:.08,hoof:.12,
              fem:.16,tib:-.42,hcan:.68,hpas:-.25,hhoof:-.14};
  for (const [part,angle] of Object.entries(flex)) for (const side of ['L','R']) {
    byName[part+side].relaxed=new Q().setFromAxisAngle(z.set(0,0,1),angle);
  }
  const {body,chest,loin,hips,head,tail4}=byName;
  head.child=add('nose',head.bone,.09,1,0,new V(.45,-.42,0));
  tail4.child=add('tip',tail4.bone,.04,3,0,new V(0,-.23,0));
  for (const n of [head,tail4]) {
    link(n,n.child); link(n.parent,n.child,.22,true);
  }
  // A braced barrel gives the spine a stable roll axis. Its diagonals
  // yield slightly under compression. The limbs remain free to swing.
  const up=add('up',body.bone,.09,.35,0,new V(0,.31,0));
  const side=add('side',body.bone,.08,.35,0,new V(0,0,.28));
  const opposite=add('opposite',body.bone,.08,.35,0,new V(0,0,-.28));
  const core=[body,chest,loin,hips,up,side,opposite];
  for (let i=0;i<core.length;i++) for (let j=0;j<i;j++) link(core[i],core[j],.75);
  for (const name of ['scapR','scapL','femR','femL']) {
    for (const anchor of core) link(anchor,byName[name],.42);
  }
  return {nodes,links,byName,offset:new V(),normal:new V(),goal:new V(),start:new V(),camera:new V()};
}

// The first airborne contact and the tumble use identical sample points.
export function particles(A) {
  return (A.doll ??= build(A)).nodes;
}

export function crash(A,boxes,{hit,part,speed:impact},wild=false) {
  const s=A.state, f=s.flight, d=A.doll ??= build(A);
  d.time=d.acc=0;
  d.wild=wild; d.yaw0=s.yaw; d.hits=[]; d.hold=false; d.down=1.85; d.deform=null; d.impact=impact;
  d.speed=s.v;
  d.offset.copy(A.B.body.position).setY(0);
  // Cull distant fence posts before the six solver passes per substep.
  d.boxes=boxes.filter(box=>box[5]?.down==null && !(hit[5] && box[5]===hit[5]) &&
    s.x>box[0]-18 && s.x<box[1]+18 && s.z>box[2]-18 && s.z<box[3]+18);
  d.hit=hit; d.part=part;
  d.base=d.floor=null; d.drop=false;
  for (const n of d.nodes) n.fl=0;
  d.fall=!hit[5] && impact>8.5;
  // Wrecks: a canter into anything fixed goes down, and a front leg that
  // catches a rail in the air takes the horse over it.
  if (wild) d.fall=hit[5] ? !!f && impact>5.2 && !/^(hhoof|hpas|hcan|tib|fem)/.test(part) : impact>5;
  if (wild && low(hit) && !f && impact>5) d.fall=true;
  d.trip=wild && d.fall && low(hit);
  d.violence=wild && d.fall ? MathUtils.clamp((impact-4.2)/6.5,0,1) : 0;
  d.severity=MathUtils.clamp(impact/7,.16,1);
  d.hind=/^(hhoof|hpas|hcan|tib|fem)/.test(part);
  face(A.group.position,hit,d.normal);
  const c=Math.cos(s.yaw), sn=Math.sin(s.yaw);
  d.sign=part.endsWith('R') ? 1 : -1;
  confine(A,d.boxes);
  d.start.copy(A.group.position);
  d.goal.copy(d.start);
  // Leave room for the recovery step. A trailing hoof catch carries
  // the body on past the cups, a head-on stop rocks it back.
  d.carry=hit[5] && d.hind ? 1.85 : 0;
  if (d.carry) d.goal.addScaledVector(x.set(c,0,-sn),d.carry);
  else d.goal.addScaledVector(d.normal,hit[5] ? .18 : .28*d.severity);
  const speed=Math.min(s.v,12), vy=f && f.t>0 && f.t<f.air ? f.push-9.81*f.t : 0;
  d.camera.set(s.x,Math.max(0,f?.lift||0)*.38,s.z);
  d.land=Math.max(.18,(vy+Math.sqrt(vy*vy+19.62*Math.max(0,A.B.body.position.y-1.18)))/9.81);
  for (const n of d.nodes) {
    n.p.setFromMatrixPosition(n.bone.matrixWorld);
    if (n.offset) n.p.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    n.pos.copy(n.bone.position);
    n.q.copy(n.bone.quaternion);
    n.rest.copy(n.q);
    if (n.child) n.axis.copy(n.child.offset || n.child.bone.position).normalize();
    // Absorb the normal impulse. Keep some lateral momentum and
    // transfer the off-centre load into roll about the long axis.
    const roll=d.sign*4.4;
    const side=(n.p.x-s.x)*sn+(n.p.z-s.z)*c;
    const lateral=roll*(n.p.y-d.byName.body.p.y);
    n.old.copy(n.p);
    n.old.x-=dt*(.35*(speed*c+impact*d.normal.x)+1.45*d.normal.x+lateral*sn);
    n.old.z-=dt*(.35*(-speed*sn+impact*d.normal.z)+1.45*d.normal.z+lateral*c);
    n.old.y-=dt*(vy-roll*side);
  }
  if (d.violence) launch(A,d,speed,vy,impact);
  for (const link of d.links) link.length=link.a.p.distanceTo(link.b.p);
  s.skid=s.spook=0;
  s.sliding=s.slidePend=s.turnTo=null;
  s.turnWait=false; s.turnResume=s.spookT=-1; s.headF=s.yaw;
  s.flight=null; s.crash=d;
  s.v=s.gait=s.act=s.accel=s.omega=s.omegaF=s.bend=s.bendRate=s.dropF=s.dropH=0;
  s.cross.fill(0);
  s.windV.x+=speed;
  s.wind=0;
}

// A fall that ends on the ground (fall.js hands over at first contact). The
// pose and the velocities are the airborne body's: v the centre's velocity, w
// its angular velocity, both world. The doll runs in the level frame of the
// landing height, base; floor(x,z) is the walkable height there. mode:
//  'wreck'    loose, momentum and friction (the Vet Bill reads its contacts)
//  'down'     the gentle fall (Wrecks: off): goes down, gets up, no bill
//  'stumble'  lands, catches himself in a stride and stands
export function fallCrash(A,boxes,{base,floor,v,w,com,impact,part,hit,mode,tilt}) {
  const s=A.state, d=A.doll ??= build(A);
  A.group.updateMatrixWorld(true);
  d.time=d.acc=0;
  d.wild=mode==='wreck'; d.yaw0=s.yaw; d.hits=[]; d.hold=false; d.down=1.85; d.deform=null; d.impact=impact;
  d.speed=Math.hypot(v.x,v.z);
  d.offset.copy(A.B.body.position).setY(0);
  d.boxes=boxes; d.hit=hit; d.part=part;
  d.fall=mode!=='stumble';
  d.violence=d.wild ? MathUtils.clamp((impact-4.2)/6.5,.3,1) : 0;
  d.severity=MathUtils.clamp(impact/8,.16,1);
  d.hind=false; d.carry=0; d.trip=true;
  d.normal.set(0,0,0);
  d.sign=Math.sign(w.x*Math.cos(s.yaw)-w.z*Math.sin(s.yaw))||1;
  d.base=base; d.floor=(x,z)=>floor(x,z)-base; d.drop=true; d.first=null;
  d.camera.set(com.x,(com.y-base-1.28)*.55,com.z);
  d.land=.2;
  for (const n of d.nodes) {
    n.p.setFromMatrixPosition(n.bone.matrixWorld);
    if (n.offset) n.p.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    n.p.y-=base;
    n.pos.copy(n.bone.position);
    n.q.copy(n.bone.quaternion);
    n.rest.copy(n.q);
    if (n.child) n.axis.copy(n.child.offset || n.child.bone.position).normalize();
    // velocity of this point of the rigid falling body
    x.subVectors(n.p,com).setY(n.p.y+base-com.y);
    y.crossVectors(w,x).add(v);
    n.old.copy(n.p).addScaledVector(y,-dt);
    n.m=MASS/(n.w*22); n.peak=0; n.scrape=0; n.scrapeN=null; n.rashed=false; n.wallPrev=null;
    n.fl=undefined; n.grounded=false;
  }
  floors(d);
  // The body was tilted in the air. A stumble eases the tilt out from the trunk.
  if (tilt) d.byName.body.q.premultiply(tilt);
  for (const link of d.links) link.length=link.a.p.distanceTo(link.b.p);
  // the level frame the tumble and the stand-up run in
  A.group.position.set(s.x,0,s.z);
  A.group.rotation.set(0,s.yaw,0);
  A.group.updateMatrixWorld(true);
  d.start.copy(A.group.position);
  d.goal.copy(d.start).addScaledVector(z.set(Math.cos(s.yaw),0,-Math.sin(s.yaw)),mode==='stumble' ? .25+.05*d.speed : 0);
  s.skid=s.spook=0;
  s.sliding=s.slidePend=s.turnTo=null;
  s.turnWait=false; s.turnResume=s.spookT=-1; s.headF=s.yaw;
  s.flight=null; s.fall=null; s.crash=d;
  // Keep the actual airborne pose for the impact frame. The next tick
  // restores the level frame before running the first solver substeps.
  A.group.position.y=base;
  A.B.body.position.y=com.y-base;
  A.group.updateMatrixWorld(true);
  s.v=s.gait=s.act=s.accel=s.omega=s.omegaF=s.bend=s.bendRate=s.dropF=s.dropH=0;
  s.cross.fill(0);
  s.wind=0;
  return d;
}

// Total 500 kg spread by inverse mass. Each particle keeps the whole
// running velocity; the ones at the struck face lose their normal component
// (restitution .15). The difference turns into pitch about the contact and
// roll toward the struck side, both scaled by impact energy.
const MASS=500, up=new V(0,1,0), axis=new V(), arm=new V(), spin=new V();
function launch(A,d,speed,vy,impact) {
  const s=A.state, c=Math.cos(s.yaw), sn=Math.sin(s.yaw), v=d.violence;
  let inverse=0;
  for (const n of d.nodes) inverse+=1/n.w;
  for (const n of d.nodes) { n.m=MASS/(n.w*inverse); n.peak=0; n.scrape=0; n.scrapeN=null; n.rashed=false; n.grounded=n.p.y<=n.r+.01; n.wallPrev=null; }
  const hit=d.hit, pivot=d.byName[d.part]?.p ?? d.byName.chest.p;
  const face=hit.tree ? round(pivot,hit,new V()) : d.normal;
  const run=new V(c,0,-sn).multiplyScalar(speed);
  axis.crossVectors(face,up).normalize();
  // How he goes down follows from how he hit. Square on, the front stops, the
  // hindquarters ride up behind it and he drops. At an angle the blow lands
  // ahead of his centre, so it swings him round and he carries on along the
  // face. Each wreck also varies a little, as no two strides are alike.
  const centre=d.byName.body.p, vary=()=>.8+.4*Math.random();
  const square=MathUtils.clamp(-(c*face.x-sn*face.z),0,1), glance=1-square*square;
  arm.subVectors(pivot,centre).setY(0);
  const lever=MathUtils.clamp((arm.z*face.x-arm.x*face.z)/1.1,-1,1);   // turning arm of the blow about the vertical
  const side=Math.abs(lever)>.2 ? Math.sign(lever) : d.sign;
  const pitch=(.45+1.5*v*square)*(d.hind ? -.6 : 1)*vary();
  const yaw=(lever*(1.5+2.6*v)+d.sign*(.25+.35*v))*vary();
  const roll=side*(.7+.9*v+2.1*v*glance)*vary();
  for (const n of d.nodes) {
    x.copy(run); x.y=vy+.35*v;
    // Distance in front of the struck face, along its outward normal. The struck
    // end stops dead; the further back, the more of him is still arriving.
    const gap=hit.tree ? (n.p.x-(hit[0]+hit[1])/2)*face.x+(n.p.z-(hit[2]+hit[3])/2)*face.z-(hit[1]-hit[0])/2 : (n.p.x-(face.x>0?hit[1]:hit[0]))*face.x+(n.p.z-(face.z>0?hit[3]:hit[2]))*face.z;
    const vn=x.dot(face);
    if (vn<0) x.addScaledVector(face,-vn*(gap<.75 ? 1.06 : MathUtils.lerp(.72,.42,Math.min(1,(gap-.75)/1.7))));
    arm.subVectors(n.p,pivot);
    x.add(spin.copy(axis).multiplyScalar(pitch).cross(arm));
    y.set(c,0,-sn);
    arm.subVectors(n.p,centre);
    x.add(spin.copy(y).multiplyScalar(roll).cross(arm));
    x.add(spin.set(0,yaw,0).cross(arm));
    // Loose limbs and the neck whip a little past the trunk.
    if (!/^(body|chest|loin|hips)$/.test(n.bone.name) && n.w>=.65)
      x.addScaledVector(run,.12*v).y+=.8*v*Math.random();
    if (d.trip) {
      // The forelegs check against the obstacle while the mass above
      // them carries on. Rotate about the barrel and let contact hold
      // the feet until the knees fold over the edge.
      x.copy(run).multiplyScalar(.82);
      x.y=vy+1.4+1.25*v;
      x.add(spin.copy(axis).multiplyScalar(2.8+1.8*v).cross(arm));
      x.add(spin.set(c,0,-sn).multiplyScalar(d.sign*(1.1+1.4*v)*vary()).cross(arm));
      x.add(spin.set(0,d.sign*1.1*v*vary(),0).cross(arm));
      if (n.key===d.part) x.addScaledVector(run,-.52);
    }
    n.old.copy(n.p).addScaledVector(x,-dt);
  }
  // Into a wall at speed a horse leads with his chest and knees as often as
  // his face: the head turns away at the last stride. The face probe touches
  // first in the rig, so pick what takes the blow, and give the rest a share.
  // What touched first takes the blow (no random reassignment: physics decides). The trunk is still moving
  // into the wall at the impact speed, so a head or neck that stopped also takes the body's momentum: vb.
  const lead=d.part, share=null;
  const right=new V().subVectors(d.byName.scapR.p,d.byName.scapL.p).normalize();
  for (const [name,dv,t] of [[lead,impact,0],[share,impact*.55,.04]]) {
    const node=name && d.byName[name];
    if (node) d.hits.push({name,node,dv,t,ground:false,box:hit,p:node.p.clone(),n:(hit.tree ? round(d.byName[d.part]?.p ?? d.byName.chest.p,hit,new V()) : d.normal.clone()),right:right.clone(),vb:impact});
  }
}

// Falls (fallCrash): the ground under the doll is the walkable height less
// the landing height, so he can land on a deck and slide off its edge. A
// particle that meets a deck's side keeps its old floor; the side's box holds it.
function floors(d) {
  if (!d.floor) return;
  for (const n of d.nodes) {
    const f=d.floor(n.p.x,n.p.z);
    n.fl=n.fl!==undefined && f>n.fl+.3 && f>n.p.y-n.r ? n.fl : f;
  }
}
const lift=n=>n.fl||0;

// Turf under half a ton of sliding horse: it gives, so he goes a long way.
const MU=.6, before=new V();
function step(d) {
  floors(d);
  if (d.violence) return wild(d);
  for (const n of d.nodes) {
    delta.subVectors(n.p,n.old).clampLength(0,dt*13);
    n.old.copy(n.p);
    n.p.addScaledVector(delta,n.p.y<=n.r+lift(n)+.002 ? .68 : .987);
    n.p.y-=9.81*dt*dt;
  }
  for (let pass=0;pass<6;pass++) {
    for (const link of d.links) {
      const {a,b,k,length,bend}=link;
      delta.subVectors(b.p,a.p);
      const len=delta.length()||1e-6;
      // Soft angular stop via the chord spanning two consecutive bones.
      const error=bend ? len-MathUtils.clamp(len,length*.79,length*1.18) : len-length;
      delta.multiplyScalar(k*error/(len*(a.w+b.w)));
      a.p.addScaledVector(delta,a.w);
      b.p.addScaledVector(delta,-b.w);
    }
    for (const n of d.nodes) {
      n.p.y=Math.max(n.r+lift(n),n.p.y);
      for (const box of d.boxes) contact(n.p,n,box,d);
    }
  }
}

// The wreck integrator: Coulomb friction on the turf instead of a flat
// per-step damping, so momentum carries the body through a roll or a slide.
// Contact corrections per step are the velocity change each particle takes
// from the ground or a wall; the peaks feed the injury model.
function wild(d) {
  for (const n of d.nodes) {
    delta.subVectors(n.p,n.old).clampLength(0,dt*14);
    (n.v0 ??= new V()).copy(delta).divideScalar(dt);
    n.old.copy(n.p);
    if (n.p.y<=n.r+lift(n)+.004) {
      const h=Math.hypot(delta.x,delta.z), lose=MU*9.81*dt*dt;
      const k=h>lose ? (h-lose)/h : 0;
      delta.x*=k; delta.z*=k;
      if (h/dt>2.2) { n.scrape+=h; n.scrapeN=n.p.clone(); }
    } else delta.multiplyScalar(.997);
    n.p.add(delta);
    n.p.y-=9.81*dt*dt;
    n.hitV ??= new V(); n.hitV.set(0,0,0);
    n.wall=null;
  }
  for (let pass=0;pass<6;pass++) {
    for (const link of d.links) {
      const {a,b,k,length,bend}=link;
      delta.subVectors(b.p,a.p);
      const len=delta.length()||1e-6;
      const error=bend ? len-MathUtils.clamp(len,length*.72,length*1.22) : len-length;
      delta.multiplyScalar(k*error/(len*(a.w+b.w)));
      a.p.addScaledVector(delta,a.w);
      b.p.addScaledVector(delta,-b.w);
    }
    for (const n of d.nodes) {
      before.copy(n.p);
      n.p.y=Math.max(n.r+lift(n),n.p.y);
      for (const box of d.boxes) {
        const px=n.p.x, py=n.p.y, pz=n.p.z;
        contact(n.p,n,box,d);
        if (px!==n.p.x || py!==n.p.y || pz!==n.p.z) n.wall=box;
      }
      n.hitV.add(before.subVectors(n.p,before));
    }
  }
  // A horse can't rest on his back: the legs' weight takes him over onto a
  // side. Once he has slowed, tip the dorsal marker off the vertical.
  const {up:top,body}=d.byName, dorsal=top.p.y-body.p.y;
  if (d.time>.9 && dorsal<-.1) {
    x.set(top.p.x-body.p.x,0,top.p.z-body.p.z);
    if (x.lengthSq()<1e-6) x.set(d.normal.z,0,-d.normal.x);
    top.p.addScaledVector(x.normalize(),.0011);
  }
  const right=z.subVectors(d.byName.scapR.p,d.byName.scapL.p).normalize();
  for (const n of d.nodes) {
    // Impact speed: the approach velocity into the surface at first touch,
    // not the solver's corrections (those also carry the joint constraints).
    const onGround=n.p.y<=n.r+lift(n)+.004, dir=n.hitV.lengthSq()>1e-12 ? x.copy(n.hitV).normalize() : null;
    let dv=0;
    if (onGround && !n.grounded) dv=Math.max(0,-n.v0.y);
    if (n.wall && n.wall!==n.wallPrev && dir) dv=Math.max(dv,-n.v0.dot(dir));
    n.grounded=onGround; n.wallPrev=n.wall;
    // A fall: what lands first takes the full blow; the rest of him comes down
    // on a body that has already given some of its speed to the first contact.
    if (d.drop && dv>2.2) { d.first ??= d.time; if (d.time>d.first+.1) dv*=.6; }
    if (dv>2.2 && (d.time>.02 || d.drop)) {
      // vb: how fast the trunk is still driving into this surface at that moment. A stopped head with the
      // body still coming loads the neck; a planted hoof with the body still coming loads the leg.
      const trunk=d.byName.body||d.byName.chest, nd=n.hitV.clone().normalize();
      const toward=trunk ? n.p.clone().sub(trunk.p) : null;
      const vb=trunk && trunk.v0 && toward.lengthSq()>1e-6 ? Math.max(0,trunk.v0.dot(toward.normalize())) : 0;
      d.hits.push({name:n.key,node:n,dv,t:d.time,ground:!n.wall,box:n.wall,p:n.p.clone(),
        n:nd,right:right.clone(),fall:!!d.drop,vb});
      if (d.hits.length>160) d.hits.splice(1,1);
    }
    n.peak=Math.max(n.peak,dv);
  }
}

// Fit the simulated spine frame, then swing each joint in its parent's
// frame. Keep bind lengths and twist, limiting the swing of each link.
function fit(A,d,elapsed) {
  const {body,side,opposite,up,chest,hips}=d.byName;
  const s=A.state;
  body.bone.position.copy(d.offset).multiplyScalar(1-ease(d.time,0,.15));
  x.copy(body.bone.position).applyQuaternion(A.group.quaternion);
  s.x=body.p.x-x.x; s.z=body.p.z-x.z;
  A.group.position.set(s.x,0,s.z);
  z.subVectors(side.p,opposite.p).normalize();
  y.subVectors(up.p,body.p).normalize();
  x.crossVectors(y,z).normalize();
  y.crossVectors(z,x);
  body.world.setFromRotationMatrix(frame.makeBasis(x,y,z)).normalize();
  body.joint.copy(body.p);
  body.bone.position.y=body.p.y;
  body.bone.quaternion.copy(A.group.quaternion).invert().multiply(body.world);
  for (const n of d.nodes) {
    if (!n.parent) continue;
    n.joint.copy(n.bone.position).applyQuaternion(n.parent.world).add(n.parent.joint);
    const q=n.bone.quaternion.copy(n.rest);
    if (n.child) {
      inv.copy(n.parent.world).invert();
      y.subVectors(n.child.p,n.p).normalize().applyQuaternion(inv);
      x.copy(n.axis).applyQuaternion(n.rest);
      swing.setFromUnitVectors(x,y);
      const angle=2*Math.acos(Math.min(1,swing.w));
      if (angle>n.limit) swing.slerp(identity,1-n.limit/angle);
      q.premultiply(swing);
    }
    if (n.relaxed) q.slerp(n.relaxed,d.violence ? .84*ease(d.time,d.down-.9,d.down) : .84*ease(d.time,.12,.69));
    q.copy(n.q.rotateTowards(q,elapsed*13));
    n.world.multiplyQuaternions(n.parent.world,q);
    if (n.child && n.w>=.65) {
      // A constrained knee or tail link can put the rendered endpoint
      // below its particle. Slide that endpoint along the turf instead
      // of propping the whole barrel up on one toe.
      x.copy(n.child.offset || n.child.bone.position).applyQuaternion(n.world);
      const height=n.child.r+lift(n.child)-n.joint.y;
      if (x.y<height) {
        const length=x.length();
        const h=Math.min(length,height);
        const lateral=Math.sqrt(Math.max(0,length*length-h*h));
        y.set(x.x,0,x.z).normalize().multiplyScalar(lateral);
        y.y=h;
        swing.setFromUnitVectors(x.normalize(),y.normalize());
        n.world.premultiply(swing);
        q.copy(n.parent.world).invert().multiply(n.world);
      }
    }
  }
  const pulse=Math.sin(Math.min(Math.PI,d.time*12))*d.speed*.006;
  const squash=MathUtils.clamp(pulse+1-chest.p.distanceTo(hips.p),0,.09);
  // Winded: the barrel heaves while he lies there, hard at first.
  const air=d.violence ? ease(d.time,.9,1.8)*(.012+.026*Math.exp(-.16*d.time))*Math.sin(d.time*(5.2-1.6*ease(d.time,2,9))) : 0;
  A.B.ribs.scale.set(1-squash,1+squash+air,1+squash+air*1.5);
}
const identity=new Q();
export function settled(d) {
  const back=d.violence && d.byName.up.p.y-d.byName.body.p.y<-.1;
  return d.time>1.85 && (d.time>5 || !moving(d) && !back);
}
function moving(d) {
  if (d.time<1.85) return true;
  let fast=0;
  for (const n of d.nodes) fast=Math.max(fast,n.p.distanceTo(n.old)/dt);
  return fast>.35;
}

// The skin follows rigid-length bones, so check the fitted pose too,
// including during the transition back to folded IK legs.
function contain(A,d) {
  A.group.updateMatrixWorld(true);
  delta.set(0,0,0);
  for (const n of d.nodes) {
    if (n===d.byName.tip && d.time>=d.down) continue; // get-up tail has its own ground solve
    if (n.offset) x.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    else x.setFromMatrixPosition(n.bone.matrixWorld);
    x.add(delta);
    y.copy(x);
    y.y=Math.max(n.r+lift(n),y.y);
    for (const box of d.boxes) contact(y,n,box,d);
    delta.add(y.sub(x));
  }
  A.B.body.position.y+=delta.y;
  A.group.position.x=A.state.x+=delta.x;
  A.group.position.z=A.state.z+=delta.z;
  A.group.updateMatrixWorld(true);
  confine(A,d.boxes,d.trip);
}

function gather(A,d) {
  d.trip=false;
  confine(A,d.boxes);
  d.start.copy(A.group.position);
  d.goal.copy(d.start);
  for (let i=0;i<3;i++) for (const box of d.boxes) project(d.goal,2.2,box);
  for (const n of d.nodes) {
    n.q.copy(n.bone.quaternion); n.pos.copy(n.bone.position);
  }
}

// A fractured limb hangs at a wrong angle until the bill is closed:
// extra rotation on the segment below the break, in the bone's frame.
function deform(d) {
  if (!d.deform) return;
  for (const {bone,q} of d.deform) bone.quaternion.multiply(q);
}

export function tumble(A,elapsed,standPose) {
  const s=A.state, d=s.crash;
  const was=d.time;
  d.time+=elapsed;
  // A wreck lies still until it has stopped moving and, while the bill is
  // open (d.hold), for as long as it takes.
  if (d.violence && d.fall && d.time>=d.down && (d.hold || d.time<5 && moving(d))) d.down=d.time+elapsed;
  const t=d.time-d.down;
  if (!d.fall) {
    const u=d.time-d.land;
    const w=ease(d.time,0,d.land);
    const stride=Math.min(1,d.time/(d.land+.56));
    d.travel=d.carry ? 1-(1-stride)**2 : ease(stride,0,1);
    A.group.position.lerpVectors(d.start,d.goal,d.travel);
    s.x=A.group.position.x; s.z=A.group.position.z;
    standPose(A,elapsed,0,d.sign,u);
    if (w<1) for (const n of d.nodes) if (!n.offset) {
      n.bone.quaternion.slerp(n.q,1-w);
      n.bone.position.lerp(n.pos,1-w);
    }
    contain(A,d);
    if (u>1.08) s.crash=null;
  } else if (t<0) {
    d.acc+=elapsed;
    while (d.acc>=dt) { step(d); d.acc-=dt; }
    fit(A,d,elapsed);
    deform(d);
    contain(A,d);
  } else {
    if (was<d.down) gather(A,d);
    const w=ease(t,0,.85);
    A.group.position.lerpVectors(d.start,d.goal,w);
    s.x=A.group.position.x; s.z=A.group.position.z;
    for (const n of d.nodes) if (!n.offset) n.bone.quaternion.identity();
    standPose(A,elapsed,Math.max(0,t-.85)*1.45,d.sign);
    if (w<1) {
      for (const n of d.nodes) if (!n.offset) {
        n.bone.quaternion.slerp(n.q,1-w);
        n.bone.position.lerp(n.pos,1-w);
      }
    }
    contain(A,d);
    if (t>=.85+3.4/1.45) s.crash=null;
  }
  d.camera.lerp(x.set(s.x,(A.B.body.position.y-1.28)*.55,s.z),1-Math.exp(-9*elapsed));
}
