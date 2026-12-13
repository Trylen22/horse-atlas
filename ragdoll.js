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

// Whatever already overhangs a box at the hit (muzzle, knees) starts
// with that much slack and is drawn back in over a quarter second.
// Round the top edge of the perimeter in section. The muzzle can reach
// over a rail, but has to come back in continuously as the chest drops.
function contact(p,n,box,d) {
  let r=n.r-n.slack*d.loose;
  if (box[5]) {
    if (p.y-r>box[4]) return;
  } else if (box[4]!=null && n!==d.byName.body) {
    r-=1.7*Math.max(0,p.y-r-box[4]);
  }
  project(p,r,box,box===d.hit && box[5] ? d.normal:null);
}

function build(A) {
  const nodes=[], links=[], byName={};
  function add(name,bone,r,w,limit,offset) {
    const n={bone,r,w,limit,offset,slack:0,p:new V(),old:new V(),q:new Q(),pos:new V(),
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
  const core=[body,chest,loin,hips,up,side];
  for (let i=0;i<core.length;i++) for (let j=0;j<i;j++) link(core[i],core[j],.75);
  for (const name of ['scapR','scapL','femR','femL']) {
    for (const anchor of core) link(anchor,byName[name],.42);
  }
  return {nodes,links,byName,offset:new V(),normal:new V(),goal:new V(),start:new V(),camera:new V()};
}

export function crash(A,boxes,hit) {
  const s=A.state, f=s.flight, d=A.doll ??= build(A);
  d.time=d.acc=0;
  d.speed=f.speed;
  d.offset.copy(A.B.body.position).setY(0);
  d.boxes=boxes; d.hit=hit;
  const l=s.x-hit[0], r=hit[1]-s.x, b=s.z-hit[2], t=hit[3]-s.z;
  const face=Math.min(l,r,b,t);
  d.normal.set(face===l?-1:face===r?1:0,0,face===b?-1:face===t?1:0).normalize();
  const c=Math.cos(s.yaw), sn=Math.sin(s.yaw);
  d.sign=Math.sign(c*d.normal.z+sn*d.normal.x)||1;
  const speed=Math.min(f.speed,12), vy=f.t>0 && f.t<f.air ? f.push-9.81*f.t : 0;
  d.camera.set(s.x,Math.max(0,f.lift)*.38,s.z);
  for (const n of d.nodes) {
    n.p.setFromMatrixPosition(n.bone.matrixWorld);
    if (n.offset) n.p.copy(n.offset).applyMatrix4(n.bone.matrixWorld);
    n.q.copy(n.bone.quaternion);
    n.rest.copy(n.q);
    if (n.child) n.axis.copy(n.child.offset || n.child.bone.position).normalize();
    // Oblique impacts retain tangential speed. A small off-centre impulse
    // breaks symmetry on a square hit so he tips onto one shoulder.
    const u=(n.p.x-s.x)*c-(n.p.z-s.z)*sn;
    const twist=d.sign*(1.5+.22*speed)*u;
    const roll=d.sign*3*(n.p.y-d.byName.body.p.y);
    n.old.copy(n.p);
    n.old.x-=dt*(speed*c+(twist+roll)*sn);
    n.old.z-=dt*(-speed*sn+(twist+roll)*c);
    n.old.y-=dt*vy;
  }
  for (const link of d.links) link.length=link.a.p.distanceTo(link.b.p);
  d.loose=1;
  for (const n of d.nodes) {
    n.slack=0;
    for (const box of boxes) {
      contact(x.copy(n.p),n,box,d);
      n.slack=Math.max(n.slack,Math.abs(x.x-n.p.x)+Math.abs(x.z-n.p.z));
    }
  }
  s.flight=null; s.crash=d;
  s.v=s.gait=s.act=s.accel=s.omega=s.omegaF=s.bend=s.bendRate=s.dropF=s.dropH=0;
  s.cross.fill(0);
  s.windV.x+=f.speed;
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
  const {body,side,up,chest,hips}=d.byName;
  const s=A.state;
  body.bone.position.copy(d.offset).multiplyScalar(1-ease(d.time,0,.15));
  x.copy(body.bone.position).applyQuaternion(A.group.quaternion);
  s.x=body.p.x-x.x; s.z=body.p.z-x.z;
  A.group.position.set(s.x,0,s.z);
  z.subVectors(side.p,body.p).normalize();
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
    for (const box of d.boxes) if (!box[5]) contact(y,n,box,d);
    delta.add(y.sub(x));
  }
  A.B.body.position.y+=delta.y;
  A.group.position.x=A.state.x+=delta.x;
  A.group.position.z=A.state.z+=delta.z;
  A.group.updateMatrixWorld(true);
}

function gather(A,d) {
  d.start.copy(A.group.position);
  d.goal.copy(d.start);
  for (let i=0;i<3;i++) for (const box of d.boxes) project(d.goal,2.2,box);
  const s=A.state;
  d.yaw=Math.atan2(-d.normal.z,d.normal.x);
  // Express the settled pose in the final heading before blending. This
  // avoids composing a second spin with the yaw already in the tumble.
  inv.setFromAxisAngle(y.set(0,1,0),s.yaw-d.yaw);
  for (const n of d.nodes) {
    n.q.copy(n.bone.quaternion); n.pos.copy(n.bone.position);
  }
  d.byName.body.q.premultiply(inv);
  d.byName.body.pos.applyQuaternion(inv);
}

export function tumble(A,elapsed,standPose) {
  const s=A.state, d=s.crash;
  const was=d.time;
  d.time+=elapsed;
  d.loose=1-ease(d.time,.04,.3);
  const t=d.time-1.85;
  if (t<0) {
    d.acc+=elapsed;
    while (d.acc>=dt) { step(d); d.acc-=dt; }
    fit(A,d,elapsed);
    contain(A,d);
  } else {
    if (was<1.85) gather(A,d);
    const w=ease(t,0,.85);
    A.group.position.lerpVectors(d.start,d.goal,w);
    s.x=A.group.position.x; s.z=A.group.position.z;
    A.group.rotation.y=s.headF=s.yaw=d.yaw;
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
