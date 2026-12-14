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
  if (q.y+Math.min(near*dy,far*dy)-r>top) return;
  return dy<0 ? Math.max(near,(top+r-q.y)/dy) : near;
}

function face(p,box,out) {
  const l=p.x-box[0], h=box[1]-p.x, b=p.z-box[2], f=box[3]-p.z;
  const d=Math.min(l,h,b,f);
  return out.set(d===l?-1:d===h?1:0,0,d===b?-1:d===f?1:0).normalize();
}

function translate(A,dx,dz) {
  A.group.position.x=A.state.x+=dx;
  A.group.position.z=A.state.z+=dz;
  for (const L of A.legs) for (const p of [L.lock,L.gNow,L.p0]) {
    p.x+=dx; p.z+=dz;
  }
  A.group.updateMatrixWorld(true);
}

export function rigImpact(A,boxes) {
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
  const speed=s.v*(Math.sin(s.yaw)*normal.z-Math.cos(s.yaw)*normal.x);
  // A slow pivot or idle can touch a post. Slide the pose clear without
  // interrupting the turn or repeatedly starting a recovery.
  if (!s.flight && (speed<.5 || s.rear>=0 || A.cart.on)) {
    confine(A,close);
    A.tracking=false;
    return;
  }
  A.tracking=false;
  // Walking into it: shoulder the timber and stop. No stumble, no pole knocked.
  if (!s.flight && speed<2) {
    confine(A,close);
    return {hit,part:part.name,speed:Math.abs(speed),bump:true};
  }
  return {hit,part:part.name,speed:Math.abs(speed)};
}

function confine(A,boxes) {
  delta.set(0,0,0);
  for (const n of samples(A)) {
    x.copy(n.offset).applyMatrix4(n.bone.matrixWorld).add(delta);
    for (const box of boxes) {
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
  if (box.perimeter) return barrel ? r : r-1.4*Math.max(0,p.y-r-box[4]);
  return p.y-r>box[4] ? null : r;
}

function contact(p,n,box,d) {
  const r=clearance(p,n.r,box,n===d.byName.body);
  if (r!==null) project(p,r,box,box===d.hit ? d.normal:null);
}

function build(A) {
  const nodes=[], links=[], byName={};
  function add(name,bone,r,w,limit,offset) {
    const n={bone,r,w,limit,offset,p:new V(),old:new V(),q:new Q(),pos:new V(),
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

export function crash(A,boxes,{hit,part,speed:impact}) {
  const s=A.state, f=s.flight, d=A.doll ??= build(A);
  d.time=d.acc=0;
  d.speed=s.v;
  d.offset.copy(A.B.body.position).setY(0);
  d.boxes=boxes.filter(box=>box[5]?.down==null && !(box===hit && hit[5]));
  d.hit=hit; d.part=part;
  d.fall=!hit[5] && impact>8.5;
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

function step(d) {
  for (const n of d.nodes) {
    delta.subVectors(n.p,n.old).clampLength(0,dt*13);
    n.old.copy(n.p);
    n.p.addScaledVector(delta,n.p.y<=n.r+.002 ? .68 : .987);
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
      n.p.y=Math.max(n.r,n.p.y);
      for (const box of d.boxes) contact(n.p,n,box,d);
    }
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
    if (n.relaxed) q.slerp(n.relaxed,.84*ease(d.time,.12,.69));
    q.copy(n.q.rotateTowards(q,elapsed*13));
    n.world.multiplyQuaternions(n.parent.world,q);
    if (n.child && n.w>=.65) {
      // A constrained knee or tail link can put the rendered endpoint
      // below its particle. Slide that endpoint along the turf instead
      // of propping the whole barrel up on one toe.
      x.copy(n.child.offset || n.child.bone.position).applyQuaternion(n.world);
      const height=n.child.r-n.joint.y;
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
  A.B.ribs.scale.set(1-squash,1+squash,1+squash);
}
const identity=new Q();

// The skin follows rigid-length bones, so check the fitted pose too,
// including during the transition back to folded IK legs.
function contain(A,d) {
  A.group.updateMatrixWorld(true);
  delta.set(0,0,0);
  for (const n of d.nodes) {
    if (n===d.byName.tip && d.time>=1.85) continue; // get-up tail has its own ground solve
    if (n.offset) x.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    else x.setFromMatrixPosition(n.bone.matrixWorld);
    x.add(delta);
    y.copy(x);
    y.y=Math.max(n.r,y.y);
    for (const box of d.boxes) contact(y,n,box,d);
    delta.add(y.sub(x));
  }
  A.B.body.position.y+=delta.y;
  A.group.position.x=A.state.x+=delta.x;
  A.group.position.z=A.state.z+=delta.z;
  A.group.updateMatrixWorld(true);
  confine(A,d.boxes);
}

function gather(A,d) {
  confine(A,d.boxes);
  d.start.copy(A.group.position);
  d.goal.copy(d.start);
  for (let i=0;i<3;i++) for (const box of d.boxes) project(d.goal,2.2,box);
  for (const n of d.nodes) {
    n.q.copy(n.bone.quaternion); n.pos.copy(n.bone.position);
  }
}

export function tumble(A,elapsed,standPose) {
  const s=A.state, d=s.crash;
  const was=d.time;
  d.time+=elapsed;

  const t=d.time-1.85;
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
    contain(A,d);
  } else {
    if (was<1.85) gather(A,d);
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
