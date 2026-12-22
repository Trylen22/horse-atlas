// Metres and seconds. Zero is last hind toe-off, air ends at first fore contact.
// The body pivot approximates the centre of mass. Impulses are tuned for this rig.
const gravity = 9.81;
const mix = (a,b,w) => a+(b-a)*w;
const unit = x => Math.max(0,Math.min(1,x));
function ease(a,b,t) {
  const x = unit((t-a)/(b-a));
  return x*x*(3-2*x);
}

export function jumpPlan(s, hurdle=false) {
  // A rail needs the full tuck even on the shorter arc from a trot.
  const full = hurdle || (s.gait >= 3 && s.v >= 4.5);
  const pop = !full && s.gait >= 2 && s.v >= 2.3;
  const power = full ? 1 : pop ? .62 : .26;
  const speed = Math.max(hurdle ? 4.2 : 0, s.v * (full ? .94 : .97));
  const push = full ? 3.48 - .036*Math.max(0,s.v-6) : pop ? 2.1 : 1.04;
  const air = 2*push/gravity;
  const support = Math.min(.19,1.04/Math.max(1,speed));
  const prep = .135+Math.min(.14,.76/Math.max(1,speed))+support;
  const recover = support+.105;
  return {power,speed,push,air,support,prep,recover,t:-prep,u:0,lift:0};
}

// Down a slope he is in the air until the hill comes up to him, not for the time a jump on the flat takes.
// f.push stays the take-off speed measured from the line between take-off and landing, which is what the pose and
// the landing are drawn from; f.vy is the real one. Ground that drops away in a step is a ledge: that is a fall.
const LEAP=1.65;
function downhill(f,groundAt) {
  const step=.025;let last=f.launch;
  for(let t=step;t<=LEAP;t+=step) {
    const y=groundAt(f.prep+t);
    if(last-y>Math.max(.12,.85*f.speed*step))return;                // steeper than about 40 degrees, or a lip
    last=y;
    if(t<f.air*.8 || f.launch+f.push*t-gravity*t*t/2>y)continue;
    f.vy=f.push;f.air=t;f.land=y;f.push=gravity*t/2;f.slope=true;
    return;
  }
}

export function startJump(A, f=jumpPlan(A.state), height=()=>0) {
  const s=A.state;
  if (s.flight || s.crash || s.fall || A.cart.on || A.long.n || A.pm.on || A.idle.id ||
      s.turnTo!==null || s.rear>=0 || s.pendingRear || s.spookT>=0 || s.sliding!==null) return;
  const v=f.speed,d=f.support;
  const groundAt=t=>height(s.x+Math.cos(s.yaw)*v*t,s.z-Math.sin(s.yaw)*v*t);
  f.launch=groundAt(f.prep);f.land=groundAt(f.prep+f.air);
  if(f.land<f.launch-.02)downhill(f,groundAt);
  const air=f.air;
  // Right fore is the later (leading) beat in the canter and gallop tables.
  f.feet=A.legs.map(L=>{
    const lead=L.i%2, front=L.front;
    const off=front ? -d+.033-lead*.042 : -.009*(1-lead);
    const on=front ? off-Math.min(.14,.76/Math.max(1,v)) : -d+lead*.009;
    const land=air+(front ? lead*.045 : d+.02+lead*.018);
    const point=(time,x,z)=>L.home.clone().set(
      s.x+Math.cos(s.yaw)*((f.prep+time)*v+x)+Math.sin(s.yaw)*z,0,
      s.z-Math.sin(s.yaw)*((f.prep+time)*v+x)+Math.cos(s.yaw)*z);
    const gather=point(on,L.home.x+(off-on)*v*(front ? .51 : .61),L.home.z*(front?1:.77));
    const reach=front ? Math.min(.42,v*A.G.T*A.G.duty*.44) : Math.min(.52,v*A.G.T*A.G.duty*.5);
    const landing=point(land,L.home.x+reach,L.home.z);
    // Finish loading a planted hoof before the gathering step.
    const hold=v<.1 && L.stance;
    const release=L.stance ? Math.min(on-.085,-f.prep+Math.min(.15,
      Math.max(0,.41+(L.lock.x-s.x)*Math.cos(s.yaw)-(L.lock.z-s.z)*Math.sin(s.yaw)-L.home.x)/Math.max(1,v))) : -f.prep;
    if (hold) gather.copy(L.lock);
    return {hold,release,on,off,land,gather,landing,from:L.gNow.clone(),planted:L.stance,
      angles:L.ang.slice(),phi:L.phi,glide:[L.gx,L.gy]};
  });
  s.flight=f;
  s.v=v;
  s.omegaF=0;
  s.headF=s.yaw;
}

export function advanceJump(A,dt,sound) {
  const s=A.state, f=s.flight, prev=f.t;
  f.t+=dt;
  if (prev<f.air && f.t>=f.air) {
    // The hind pair arrives compressed. Allow an extra beat before the
    // next fore swing so the trailing foot catches this cycle, not the next.
    s.phase=(1-(f.power===1 ? .17 : 0)+(f.t-f.air-f.support-.02)/A.G.T)%1;
  }
  f.u=unit(f.t/f.air);
  for (const L of A.legs) {
    const foot=f.feet[L.i];
    if (prev<foot.on && f.t>=foot.on && !foot.hold) sound(.47*f.power);
    if (prev<foot.land && f.t>=foot.land) {
      sound((L.front?1:.7)*f.power,foot.landing);
      L.lock.copy(foot.landing);
      L.stance=true;
      L.off=(s.phase-(f.t-foot.land)/A.G.T+1)%1;
      L.sw=L.u=L.over=L.over0=0;
    }
  }
  if (f.t>=f.air+f.recover) s.flight=null;
}

// Apply before IK, leaving the group in the ground plane for world-space locks.
export function jumpPose(A) {
  const {body,loin,chest,neck1,neck2,neck3,head}=A.B;
  const f=A.state.flight, {t,prep,air,u,power:k,push,support:d,recover}=f;
  const after=t-air;
  const w=ease(-prep,-prep+.14,t)*(1-ease(.045,recover,after));
  const arc=Math.sin(Math.PI*u);
  const rise=ease(-d-.06,-.016,t);
  const pitch=k*(.34-.63*u)*rise*(1-ease(0,recover,after));
  // Match the launch and impact velocities with quadratic extension / absorption.
  const base=.115*k, sink=.068*k, duration=2*(base+sink)/push;
  const load=t<0 ? -t : after;
  f.lift=load>0 ? -sink+(sink+base)*unit(1-load/duration)**2
                : base+push*t-gravity*t*t/2;
  body.position.y=mix(body.position.y,1.28+f.lift,w);
  body.position.x=mix(body.position.x,.02,w);
  body.rotation.z=A.state.pitch=mix(A.state.pitch,pitch,w);
  loin.rotation.z=mix(loin.rotation.z,k*(.07*arc-.08*(1-rise)),w);
  chest.rotation.z=mix(chest.rotation.z,-k*(.10*arc+.04),w);
  const stretch=k*(.19+.32*arc-.17*ease(.6,1,u));
  for (const [bone,z] of [[neck1,-stretch*.72-pitch*.48],[neck2,-stretch*.32],
                          [neck3,-stretch*.13],[head,stretch*.84]]) {
    bone.rotation.z=mix(bone.rotation.z,z,w);
    bone.rotation.y*=1-w;
  }
}

const tuck=[14,33,84,-56,-86,-102], reach=[10,19,25,22,4,-9];
const trail=[-18,-22,-22,-36,-53], fold=[26,-48,6,-63,-80];
const rad=Math.PI/180;

// Own each leg only up to touchdown. Thereafter the stride controller picks
// up its actual lock and elapsed stance time, even while the hinds are aloft.
export function jumpLeg(A,L,solveLeg,local) {
  const f=A.state.flight, {t,power:k,u}=f;
  const {on,off,land,from,gather,landing,angles,phi,glide,release,planted,hold}=f.feet[L.i];
  const g=L.gNow;
  let hoof=0, pas=0, knee=0, weight=0;
  L.glideW=1;
  const initial=t<release && !hold;
  L.stance=t<off && (initial || t>=on || hold);
  if (L.stance) {
    if (!initial) L.lock.copy(gather);
    g.copy(L.lock);
    L.u=unit((t-on)/(off-on));
    pas=rad*k*16*Math.sin(Math.PI*L.u);
    hoof=-rad*32*k*ease(.67,1,L.u);
    pas+=hoof*.55;
  } else if (t<on) {
    const step=ease(release,on,t);
    g.lerpVectors(from,gather,step);
    const swing=Math.sin(Math.PI*step);
    g.y+=.19*swing;
    knee=L.front ? 1.05*swing : 0;
    hoof=-.54*swing;
    pas=-.36*swing;
  } else {
    const elapsed=t-off, left=land-t;
    g.lerpVectors(gather,landing,ease(.18,.8,elapsed/(land-off)));
    local(A,g);
    // Aim toward the contact during breakover and reach. Limit the sweep
    // beneath the barrel while the free limb is folded.
    g.x=L.home.x+Math.max(-.52,Math.min(.55,g.x-L.home.x));
    const p=ease(0,L.front ? .12*k+.03 : .15*k+.04,elapsed);
    const q=ease(0,L.front ? .14*k+.04 : .19*k+.055,left);
    g.y=Math.max(0,f.lift-.115*k)+.066*Math.sin(.56*k)*(1-p)
      +(.03+.20*k)*Math.sin(Math.PI*p*q)+.13*k*p*q;
    if (!L.front) g.y+=.21*k*q*ease(0,.065,left)*ease(.73,1,u);
    hoof=-.56*k*(1-p);
    pas=hoof*.55;
    weight=p*q;
  }
  if (t<off) local(A,g);
  const over=solveLeg(A,L,g,hoof,pas,knee,!L.stance);
  A.group.localToWorld(g);
  L.over=L.over0=0;
  const blend=(pose,w)=>{
    for(let i=0;i<L.ang.length;i++) L.ang[i]=mix(L.ang[i],pose[i],w);
    L.phi*=1-w;
    L.glideW*=1-w;
  };
  if (weight) {
    const a=L.front?tuck:trail, b=L.front?reach:fold;
    const h=L.front ? ease(.55,.90,u) : ease(.15,.56,u);
    const pose=a.map((angle,i)=>rad*mix(angle,b[i],h));
    blend(pose,weight*k);
  } else if (t<on && !hold && !planted) {
    const w=1-ease(0,Math.min(.105,on+f.prep),t+f.prep);
    blend(angles,w);
    L.phi+=w*phi;
    L.glideW=1;
    L.gx=mix(L.gx,glide[0],w);
    L.gy=mix(L.gy,glide[1],w);
  }
  return L.stance?over:0;
}
