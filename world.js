import {story2,resetStory2,readCheckpoint,writeCheckpoint} from './story.js';
import {placePapers} from './clues.js';
import {barnProps} from './barn.js';
import {motes} from './effects.js';
import {horizon} from "./horizon.js";
import {storm,landmarks} from "./landmarks.js";
import {outposts} from './outposts.js';
import {scenery} from "./scenery.js";
import {parkour} from './parkour.js';
import {blocks} from './course.js';
import {jumpPlan,startJump} from './jump.js';
import {clearOfRail} from './ragdoll.js';
import * as T from 'three';
import {dust} from './snow.js';

import * as valley from './valley.js';
import {survey,surfaceShader,water} from './terrain.js';

const url=new URL(location.href);
const selection=url.searchParams.get('map');
if(selection==='explore') {
  url.searchParams.delete('map');
  history.replaceState(null,'',url);
}
export const FARM=selection!=='roam';
export const region=FARM ? valley : null;
export const X=FARM?52:1e6,Z=FARM?36:1e6;
const barn=[-14.1,-3.9,-35.55,-25.6];
// Thin fences have two working faces. Outside approaches must meet the same rails.
const walls=FARM ? [[-52,-52,-36,36],[52,52,-36,36],[-52,52,36,36],
  [-52,0,-36,-36],[6.5,52,-36,-36],barn] : [];

export function pivotRoom(s) {
  let room=1;
  for(const [l,r,b,f] of walls) room=Math.min(room,Math.max(l-s.x,s.x-r,b-s.z,s.z-f)-2);
  return Math.max(0,room);
}

// Slab intersection, in metres along the ray. Expand each obstacle by body clearance.
function hit([l,r,b,f], x,z, dx,dz, pad) {
  const a = (l-pad-x)/(dx || 1e-9), c = (r+pad-x)/(dx || 1e-9);
  const u = (b-pad-z)/(dz || 1e-9), v = (f+pad-z)/(dz || 1e-9);
  const near = Math.max(0,Math.min(a,c),Math.min(u,v));
  return near <= Math.min(Math.max(a,c),Math.max(u,v)) ? near : Infinity;
}

const bales = [[-1.3,.3,-2],[-1.4,.88,-2.1],[3.5,.3,1],[4.9,.3,1],[4.1,.89,1]];
const jumps = (FARM ? [
  [20,0,0x983d2b], [-23,-10,0x235e60], [3,16,0x36537b]
] : []).map(([x,z,color])=>({x,z,color}));

// [west, east, back, front, top, optional breakaway hurdle]. Include
// the post caps, gate hardware, standards, wings and low bracing feet.
export const obstacles = walls.filter(w=>w!==barn).map(w=>
  Object.assign([w[0]-.05,w[1]+.05,w[2]-.05,w[3]+.05,1.36],{perimeter:true}));
// Leave the aisle open and the bales and trough in front of the doors
// reachable. The wider footprint above is only for steering assist.
if (FARM) {
  obstacles.push([-14,-4,-35.53,-35.37],[-14.2,-11.6,-25.52,-24.48,.71]);
  obstacles.push([-9.96,-6.76,-35.33,-34.79,1.01],[-13.61,-11.55,-35.26,-34.77,1.22]);
  for (const s of [-1,1]) {
    const x=-9+s*4.94, door=-9+s*3.52, stall=-9+s*2;
    obstacles.push([x-.1,x+.1,-35.5,-25.9],[door-1.52,door+1.52,-26.1,-25.61],
      [stall-.13,stall+.13,s<0?-34.75:-32.05,-26.66,1.4]);
  }
  for (const [x,y,z] of bales) obstacles.push([x-9.68,x-8.32,z-26.38,z-25.62,y+.3]);
}
for (const j of jumps) {
  const {x,z}=j;
  for (const sign of [-1,1]) {
    const end=z+sign*2.22;
    const wing=end+sign*.34;
    obstacles.push([x-.095,x+.095,end-.16,end+.16,1.635],
                   [x-.05,x+.05,wing-.23,wing+.23,1.19],
                   [x-.5,x+.5,end-.125,end+.125,.175],
                   [x-.32,x+.32,end-.06,end+.06,.54]);
  }
  for (const h of [.47,.89]) obstacles.push(Object.assign([x-.055,x+.055,z-2.115,z+2.115,h+.055,j],{bottom:h-.055}));
}

// Both poles spill from their cups. Unequal end velocities tip the pole,
// then each end bounces and loses energy independently on the turf.
export function dislodge(j, speed, offset, trailing) {
  j.down=0;
  for (const p of j.poles) {
    p.dx=0;
    p.vx=Math.sign(speed)*Math.min(3,.85+.32*Math.abs(speed))*(p.height>.5 ? 1 : .72)*(trailing ? .27 : 1);
    p.a=p.b=p.height;
    p.va=-.34+offset*.36;
    p.vb=-.34-offset*.36;
  }
}

export function tickRails(A,dt) {
  for (const j of jumps) {
    if (j.down==null) continue;
    j.down+=dt;
    // A horse can stop between the standards. Never reset a pole
    // through a leg, including when he has turned along the obstacle.
    const reset=j.down>4 && clearOfRail(A,j);
    if (!reset && j.down>2 && j.down-dt>2) continue;
    for (const p of j.poles) {
      if (reset) { p.dx=0; p.a=p.b=p.height; }
      else {
        const steps=Math.ceil(dt*120), h=dt/steps;
        for(let i=0;i<steps;i++) {
          p.dx+=h*p.vx;
          p.a+=h*(p.va-=9.81*h);
          p.b+=h*(p.vb-=9.81*h);
          if (p.a<.055) { p.a=.055; p.va*=-.24; p.vx*=.93; }
          if (p.b<.055) { p.b=.055; p.vb*=-.24; p.vx*=.93; }
        }
      }
      const angle=Math.asin((p.b-p.a)/4.23);
      for(let i=-4;i<=4;i++) {
        const m=j.dummy;
        m.position.set(j.x+p.dx,(p.a+p.b)/2+i*.47*Math.sin(angle),j.z+i*.47*Math.cos(angle));
        m.rotation.x=Math.PI/2-angle;
        m.updateMatrix();
        j.mesh.setMatrixAt(p.first+i+4,m.matrix);
      }
    }
    j.mesh.instanceMatrix.needsUpdate=true;
    if (reset || Math.floor(15*j.down)!==Math.floor(15*(j.down-dt))) j.invalidate();
    if (reset) j.down=null;
  }
}

// Space commits to the full arc, even while guidance is braking.
export function manualJump(A) {
  const s=A.state;
  if(s.swim)return;
  if(s.v<0)s.v=0;
  startJump(A,jumpPlan(s,s.gait>=2 && s.v>=2.3 && hurdleAhead(s)<=4),region?.height);
}

// Project the current track onto the rail. Hurdles never enter the steering rays.
function hurdleAhead(s) {
  const dx=Math.cos(s.yaw), dz=-Math.sin(s.yaw);
  if (Math.abs(dx)<Math.cos(35*Math.PI/180)) return Infinity;
  let nearest=Infinity;
  for (const j of jumps) {
    if (j.down!=null) continue;
    const distance=(j.x-s.x)/dx;
    if (distance>0 && Math.abs(s.z+distance*dz-j.z)<=1.62)
      nearest=Math.min(nearest,distance);
  }
  return nearest;
}

// Is there room for his quarters behind him? Backing up he stops short of a rail, a trunk, deep water or a drop.
export function clearBehind(s, blocked) {
  const dx=-Math.cos(s.yaw), dz=Math.sin(s.yaw), here=s.supY??region?.height(s.x,s.z);
  const barriers=region ? region.nearby(s.x,s.z,6,walls.slice()).filter(b=>blocks(b,here,s.x,s.z)) : walls;
  for (const w of barriers) { const d=hit(w,s.x,s.z,dx,dz,.45); if (d>0 && d<1.75) return false; }
  if (!region) return true;
  for (const d of [.9,1.7]) {
    const x=s.x+dx*d, z=s.z+dz*d;
    if (!region.walkable(x,z) || blocked?.(x,z) || here-region.height(x,z)>.75*d) return false;
  }
  return true;
}

// assist: steer and brake around rails and walls. The caller turns it off
// while the player drives (a chosen gait, held steering or a turn), so he
// can be ridden into a rail. The straight take-off at a hurdle always runs.
export function guide(A, cmd, stopDist, vForDist, canJump, assist=true) {
  const s = A.state;
  s.fieldCap = Infinity;
  if (!s.gait && s.v < .1) return cmd;
  if (s.flight) return 0;
  const distance=hurdleAhead(s);
  if (Number.isFinite(distance)) {
    if (s.gait<2) {
      if (assist) s.fieldCap=vForDist(distance-2);
    } else if (canJump && s.v>=2.3) {
      const plan=jumpPlan(s,true);
      // On a short stride, take off closer so the hind feet clear before descent.
      const offset=plan.speed<5 ? -.16 : .15;
      if (distance<=plan.speed*(plan.prep+plan.air/2)+offset) {
        startJump(A,plan,region?.height);
        if (s.flight) return 0;
      }
    }
  }
  if (!assist) return cmd;
  // Dale's course: a deck's side is a barrier only from below it.
  const barriers=region ? region.nearby(s.x,s.z,40,walls.slice()).filter(b=>blocks(b,s.supY??region.height(s.x,s.z),s.x,s.z)) : walls;
  const range = h => {
    let d = Infinity;
    const dx=Math.cos(h), dz=-Math.sin(h);
    for (const w of barriers) d = Math.min(d,hit(w,s.x,s.z,dx,dz,1.85));
    return d;
  };
  const ahead = range(s.yaw);
  const look = 5 + 1.05*s.v + stopDist(s.v);
  if (ahead < look) s.fieldCap = Math.min(s.fieldCap,vForDist(ahead - 1.3));
  if (s.turnTo !== null || ahead >= look && range(s.headF + cmd*.45) >= look) return cmd;
  // Prefer the open tangent. Keep turning the same way through a head-on approach.
  const rate = Math.min(1.18,.68 + s.v*.14);
  let best = -Infinity, turn = 0;
  for (let i=-16; i<=16; i++) {
    const angle = i*.19635;
    const free = range(s.headF + angle);
    const score = Math.min(free,look+2) - 2*Math.abs(angle) + angle*(s.omegaF*.6 + cmd*.45);
    if (score > best) { best = score; turn = angle; }
  }
  return Math.max(-rate,Math.min(rate,turn*3));
}

export function buildField(scene, random, sunDir) {
  if (!FARM) {
    const texture = new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    texture.needsUpdate = true;
    return {update() {}, shade:{texture,enabled:{value:false},strength:{value:1}}};
  }
  const r = random(405), cube = new T.BoxGeometry(), timber = dust(new T.MeshLambertMaterial());
  const dummy = new T.Object3D(), fixtures = new T.Group();
  scene.add(fixtures);
  let parts = [];
  function box(x,y,z,w,h,d,color,rz=0,rx=0) {
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.rotation.set(rx,0,rz);
    dummy.updateMatrix();
    parts.push([dummy.matrix.clone(),new T.Color(color)]);
  }
  function batch(parent=fixtures, geometry=cube, material=timber) {
    const mesh = new T.InstancedMesh(geometry,material,parts.length);
    parts.forEach(([m,c],i)=>{ mesh.setMatrixAt(i,m); mesh.setColorAt(i,c); });
    mesh.receiveShadow = true;
    parent.add(mesh); parts = [];
    return mesh;
  }
  const iron = 0x383b38, trim = 0xf5dfaf, oak = 0xa47a51, slate = 0x414f54;
  if (FARM) {
    for (const side of [-1,1]) for (const along of [true,false]) {
      const n = along ? 32 : 24, span = along ? X : Z, step = 2*span/n;
      function rail(t,y,length,h,depth,col) {
        if (along) box(t,y,Z*side,length,h,depth,col);
        else box(X*side,y,t,depth,h,length,col);
      }
      for (let i=0;i<=n;i++) {
        const t = i*step-span;
        if (along || i && i<n) {
          const height = 1.42+r()*.07;
          if(along && side===-1 && t>=0 && t<=6.5) {
            if(t<6.5) {r();r();r();continue;}
          } else {
            const px=along?t:X*side, pz=along?Z*side:t;
            obstacles.push(Object.assign([px-.09,px+.09,pz-.09,pz+.09,height+.023],{perimeter:true}));
            rail(t,height/2,.17,height,.17,0x805838);
            rail(t,height,.18,.045,.18,oak);
          }
        }
        if (i===n) continue;
        if (along && side===1 && t===0) {
          for (const x of [.19,step-.19]) {
            rail(x,.83,.15,1.23,.12,oak);
            for (const y of [.4,1.25]) box(x,y,Z-.08,.34,.085,.05,iron);
          }
          for (const a of [-1,1]) box(step/2,.82,Z+a*.055,3.04,.095,.058,trim,a*.356);
          for (const y of [.29,.81,1.36]) rail(step/2,y,step-.34,.115,.09,oak);
        } else for (const y of [.42,.86,1.30])
          rail(t+step/2,y,step,.118,.075,r()<.5 ? oak : 0x966a46);
      }
    }
    batch();
  }

  for (const {x,z,color} of jumps) for (const sign of [-1,1]) {
    const end = z+sign*2.22;
    box(x,.79,end,.14,1.58,.14,trim);
    box(x,1.59,end,.19,.09,.19,color);
    box(x,.1,end,1,.15,.25,color);
    for (const a of [-1,1]) box(x+a*.19,.31,end,.1,.55,.11,trim,a*.82);
    for (const y of [.47,.89]) box(x,y,end-sign*.10,.17,.16,.15,iron);
    for (let i=0;i<5;i++) box(x,.64,end+sign*(.15+i*.094),.085,1.2-i*.14,.085,i%2?trim:color);
  }
  batch();
  for (const j of jumps) {
    j.poles=[];
    for (const y of [.47,.89]) {
      j.poles.push({height:y,first:parts.length});
      for (let i=-4;i<=4;i++) box(j.x,y,j.z+i*.47,.055,.47,.055,i%2?j.color:trim,0,Math.PI/2);
    }
  }
  const rails=batch(fixtures,new T.CylinderGeometry(1,1,1,12));
  let shadeDirty=false;
  const pole=new T.Object3D();
  pole.scale.set(.055,.47,.055);
  for (const j of jumps) {
    j.mesh=rails;
    j.dummy=pole;
    j.invalidate=()=>{ shadeDirty=true; };
  }

  // Local origin at the centre of the open threshold.
  const stable = new T.Group();
  stable.position.set(-9,0,-26); fixtures.add(stable);
  const red = () => [0x913e2e,0xa34932,0x813627,0x99402d][Math.floor(4*r())];
  box(0,2,-9.45,10,4,.14,0x301e19);
  box(0,.025,-4.45,10,.05,10.5,0x75543a);
  box(0,3.93,-4.7,10,.14,9.4,0x36211b);
  for (let i=0;i<40;i++) {
    const x = -4.875+i*.25, top = 7.15-Math.abs(x)*.61, low = Math.abs(x)<2 ? 3.48 : 0;
    box(x,(top+low)/2,0,.246,top-low,.15,red());
    for (const s of [-1,1]) box(s*4.94,2.07,-.24*i,.16,4.14,.239,red());
  }
  for (const s of [-1,1]) {
    const angle = -s*Math.atan(.61);
    box(s*2.77,5.54,-4.7,6.56,.21,10.6,slate,angle);
    box(s*2.77,5.49,.62,6.56,.23,.17,trim,angle);
    for (let i=0;i<21;i++) box(s*2.77,5.66,.5-i*.505,6.54,.055,.045,0x667478,angle);
    box(s*5.47,3.9,-4.7,.14,.21,10.5,trim);
    for (const z of [0,-9.4]) box(s*4.95,2,z,.22,4,.24,trim);
    for (const z of [-2,-4.7,-7.4]) {
      box(s*5.04,2.4,z,.1,1.38,1.52,trim);
      for (const a of [-1,1]) for (const b of [-1,1])
        box(s*5.1,2.4+a*.29,z+b*.31,.04,.53,.57,0x263332);
      box(s*1.95,1.9,z,.22,3.8,.22,0x472b1d);
      if(s<0 || z>-7)box(s*2,.7,z, .13,1.4,2.66,0x563320);   // the end stall stands open: Walt turned it out
    }
    // Open sliding doors with crossbucks and strap hardware.
    const x = s*3.09;
    box(x,1.78,.16,2.13,3.52,.16,0x6f2b20);
    for (let j=-4;j<=4;j++) box(x+j*.23,1.75,.25,.222,3.42,.05,red());
    for (const a of [-1,1]) {
      box(x+a,1.78,.3,.14,3.51,.08,trim);
      box(x,1.78+a*1.68,.3,2.06,.14,.09,trim);
      box(x,1.78,.31,3.75,.104,.07,trim,a*1.04);
      box(x+a*.72,3.6,.3,.095,.3,.09,iron);
    }
    box(x-s*.83,1.3,.36,.065,.31,.065,iron);
    box(s*1.86,5.28,.11,4.08,.115,.12,trim,-s*.53);
  }
  box(0,3.71,.18,9,.09,.12,iron);
  box(0,4.11,.12,10,.18,.16,trim);
  box(0,5.22,.22,1.62,1.73,.15,trim);
  box(0,5.22,.31,1.39,1.49,.08,0x211916);
  for (let j=-4;j<=4;j++) box(0,5.22+j*.156,.37,1.4,.07,.115,0x784231,0,.34);
  box(0,7.21,-4.7,.29,.16,10.7,slate);
  // Louvered ridge ventilator
  box(0,7.64,-4,1.45,1.56,1.45,trim);
  for (let i=0;i<6;i++) box(0,7.44+i*.14,-4,1.5,.08,1.5,iron);
  for (let i=0;i<9;i++) box(0,8.39+i*.09,-4,2-i*.22,.1,2-i*.22,slate);
  // A pair of suspended shades and warm bulbs along the aisle.
  for (const z of [-1.8,-5.7]) {
    box(0,3.69,z,.035,.49,.035,iron);
    box(0,3.44,z,.46,.085,.46,iron);
    box(0,3.34,z,.21,.17,.21,0xffd28c);
  }
  batch(stable);
  for (const [x,y,z] of bales) {
    box(x,y,z,1.36,.58,.75,0xd79f3e);
    for (const a of [-.42,.42]) box(x+a,y,z,.032,.61,.77,0x735026);
    for (let i=0;i<40;i++) box(x+r()*1.14-.57,y+r()*.54-.27,z+.38,.18,.013,.02,r()<.5?0xf2ce72:0xb48330,r()*.25);
  }
  box(-3.9,.3,1,2.5,.6,.95,0x59625d);
  for (const x of [-4.97,-4.33,-3.47,-2.83]) box(x,.31,1,.055,.62,1,0x82918a);
  box(-3.9,.61,1,2.42,.02,.9,0x60999b);
  for (const a of [-1,1]) {
    box(-3.9, .65,1+a*.48,2.58,.12,.065,0x99a39d);
    box(-3.9+a*1.26,.65,1,.07,.12,1,0x99a39d);
  }
  const details = batch(stable);
  // The bench, feed bin and medicine cabinet stay with their papers in the cutaway.
  box(-12.8,.88,-33,1.54,.1,1.25,oak);
  for(const x of [-13.43,-12.17])for(const z of [-33.47,-32.53])
    box(x,.44,z,.1,.88,.1,0x65442d);
  box(-12.6,.39,-31.5,1.22,.72,1.06,0x647571);
  box(-12.6,.76,-31.5,1.27,.05,1.11,0x92a29a);
  box(-5.2,1.42,-35.15,1.12,1.34,.43,0xc4c6b4);
  box(-5.2,1.42,-34.925,1.01,1.23,.02,0xe0dfc8);
  batch();
  const props=[];
  barnProps(fixtures,props);
  const broken=new T.Group(),repaired=new T.Group();
  broken.name='Storm gap';repaired.name='North rail';
  fixtures.add(broken,repaired);
  storm(broken,random,props);
  for(const x of [0,6.5]) {
    box(x,.74,-36,.18,1.48,.18,0x805838);
    box(x,1.48,-36,.21,.047,.21,oak);
  }
  batch(repaired);
  // The new rail slides behind the west fence as you ride up. Galloping
  // approaches meet the closed gate. Never close it through the rider.
  for(const y of [.42,.86,1.3])box(3.25,y,-36.16,6.49,.118,.075,oak);
  for(const x of [.16,3.25,6.34]) {
    box(x,.86,-36.16,.14,1.18,.113,oak);
    for(const y of [.42,1.3])box(x,y,-36.097,.18,.093,.025,iron);
  }
  const gate=batch(repaired);
  const panel=[0,6.5,-36.25,-36.07],contact=Object.assign([...panel,1.45],{perimeter:true});
  let closed=true;
  function fence(s,dt) {
    const fixed=['home-stayed','home-left'].includes(story2.ending) && story2.day>=1;
    if(repaired.visible!==fixed) {
      broken.visible=!fixed;repaired.visible=fixed;
      if(fixed) {
        walls.push(panel);obstacles.push(contact);
        // A checkpoint can fall in the open doorway.
        if(Math.hypot(s.x-3.25,s.z+36)<4) {
          closed=false;gate.position.x=-6.55;
          panel[0]=contact[0]=-6.55;panel[1]=contact[1]=-.05;
        }
      }
      shadeDirty=true;
    }
    if(!fixed)return;
    const distance=Math.hypot(s.x-3.25,s.z+36);
    if(distance>8)closed=true;
    // Opens for anything short of a gallop (it used to need Walk, which nobody could guess); a galloping
    // horse meets it shut, and it never closes on a rider standing in the doorway (distance>8 above).
    else if(distance<9 && s.v<6.5 && !s.crash)closed=false;
    const target=closed?0:-6.55;
    if(gate.position.x!==target) {
      gate.position.x=T.MathUtils.clamp(target,gate.position.x-dt*4,gate.position.x+dt*4);
      panel[0]=contact[0]=gate.position.x;
      panel[1]=contact[1]=6.5+gate.position.x;
      shadeDirty=true;
    }
  }
  repaired.visible=false;
  const shade=shadeMap(fixtures,broken,repaired);
  shade.grid=survey();
  const skyline=horizon(scene),stops=landmarks(scene,random),posts=outposts(scene,random),woods=scenery(scene,random),stream=water(scene,shade.grid),eye=new T.Vector3();
  parkour(scene,random);
  stops.sites.set('farm',{group:fixtures,papers:placePapers(fixtures,'farm'),props});
  // Lamplight: window panes, gable louvres and the aisle bulbs warm up
  // after dusk, and one lamp inside the doorway lights the aisle and the apron.
  const glass=new T.MeshBasicMaterial({color:0x263332,toneMapped:false});
  for (const s of [-1,1]) for (const z of [-2,-4.7,-7.4]) for (const a of [-1,1]) for (const b of [-1,1])
    box(s*5.125,2.4+a*.29,z+b*.31,.02,.53,.57,0xffffff);
  box(0,5.22,.356,1.36,1.46,.012,0xffffff);
  for (const z of [-1.8,-5.7]) box(0,3.33,z,.24,.2,.24,0xffffff);
  const panes=batch(stable,cube,glass);
  panes.visible=false;
  // Outside the stable group: hiding the barn must not change the light count.
  const light=new T.PointLight(0xffb45e,0,26,1.7);
  light.position.set(-9,3.1,-27.5);
  scene.add(light);
  // Reuse eight short-lived bursts. Hoof landings also trigger the sound,
  // but muted players still see the splash.
  const drops=Array.from({length:64},()=>[0,0,0,.006+r()*.014,.01+r()*.022,r()*31]);
  const bursts=Array.from({length:8},()=>{
    const g=new T.Group();scene.add(g);g.visible=false;
    const draw=motes(g,drops,`
      p+=vec3(sin(k)*t,.5*t*(1.-t)*(2.2+sin(k)),cos(k)*t)*(.63+.35*sin(k*3.));
    `,'f');
    return {g,draw,start:-1};
  });
  let next=0;
  function splash(p,t) {
    const burst=bursts[next++%bursts.length];
    burst.start=t;burst.g.position.set(p.x,-.98,p.z);
  }
  const stats={reflectionCalls:0};
  let fieldRenderer,palette,atFarm=true;
  function update(camera,x,z,quality,shadow,t,target,examining,filmed=false) {
    atFarm=Math.abs(x)<108 && Math.abs(z)<92;
    if(palette) {
      palette.canopy=valley.forest(x,z);
      // Haze takes the colour of the sky you are facing: warm into a low sun, cool away from it.
      camera.getWorldDirection(eye);
      const facing=.5+.5*(eye.x*palette.toward.x+eye.z*palette.toward.y)/(Math.hypot(eye.x,eye.z)||1);
      scene.fog.color.copy(palette.hazeFar).lerp(palette.hazeSun,facing*facing);
    }
    // One lamp serves the barn aisle and the mill porch, whichever is near: a second would cost every material.
    // A story scene that holds the lamp (lampHold) also places it.
    if(lamp!==null){}
    else if(Math.abs(z+560)<230)light.position.set(-5.9,3.2,-575.4);else light.position.set(-9,3.1,-27.5);
    stops.update(x,z,t);posts.update(x,z,t);
    skyline(x,z,stops.sites);
    woods.update(x,z,t,camera.position);
    stream.clock.value=t;
    for(const burst of bursts) {
      const age=(t-burst.start)*1.8;
      burst.g.visible=age>=0 && age<1;
      if(burst.g.visible)burst.draw(age,1-age,0xe5ffff);
    }
    shade.grid.refresh(x,z);
    eye.copy(camera.position);
    if(!examining && target) {
      const p=camera.position;
      if(Math.hypot(x,z+560)<44) {
        for(const wall of [[-20.5,-7.5,-581,-569],[-18.5,-11.5,-569,-563],
          [-3.7,-3.23,-570,-550],[3.23,3.7,-570,-550]]) {
          const d=hit(wall,target.x,target.z,p.x-target.x,p.z-target.z,.16);
          if(d<1 && d>.02)p.lerp(target,1-d*.94);
        }
        if(Math.abs(x)<4 && Math.abs(z+560)<12)p.y=Math.min(3.31,p.y);
      }
      for(const wall of posts.rooms) {
        if(p.y>wall[4]+.4 || Math.abs(wall[0]-x)>40 || Math.abs(wall[2]-z)>40)continue;
        const d=hit(wall,target.x,target.z,p.x-target.x,p.z-target.z,.2);
        if(d<1 && d>.02)p.lerp(target,1-d*.94);
      }
      if(region.inPass(x,z)) {
        p.y=Math.min(p.y,target.y+2.6);
        if(p.z>-2033 && z<-2034)p.lerp(target,1-(-2033-z)/(p.z-z));
      }
      p.y=Math.max(p.y,-.68,region.height(p.x,p.z)+.55);
      for(let i=1;i<=10;i++) {
        const a=i/10,u=target.x+(p.x-target.x)*a,v=target.z+(p.z-target.z)*a;
        if(region.height(u,v)+.28>target.y+(p.y-target.y)*a){
          p.lerp(target,1-Math.max(.05,(i-1)*.1)); break;
        }
      }
      camera.lookAt(target);
    }
    if (shadeDirty && fieldRenderer) {
      shade.cast(fieldRenderer,sunDir,true);
      shadeDirty=false;
    }
    const dx=camera.position.x-x, dz=camera.position.z-z;
    stable.visible = filmed || hit(barn,x,z,dx,dz,0)>1;   // cut away for riding, whole for a scene
    details.visible = camera.position.distanceTo(stable.position)<25+24*quality;
    shade.enabled.value=shadow && atFarm;
    stats.reflectionCalls=stream.mirror(fieldRenderer,camera,x,z);
  }
  // What the farm does with the time of day (daynight.js onTime).
  // A scene can keep the lamp on past dawn, or carry its light over to a pair of headlights.
  let lamp=null;
  function lampHold(power,at=[-9,3.1,-27.5]) {lamp=power;light.position.set(...at);}
  const dark=new T.Color(0x263332), warm=new T.Color().setRGB(1,.70,.34);
  function time(now) {
    stops.time(now);posts.time(now);
    woods.time(now);
    stream.time(now);
    fieldRenderer=now.renderer;
    shade.strength.value=now.shade;
    shade.rake.value=now.rake;
    palette=now;
    if(atFarm)shade.cast(now.renderer,now.light);
    const lamps=lamp===null?now.lamps:1;
    light.intensity=lamp===null?70*now.lamps:lamp;
    panes.visible=lamps>0;
    glass.color.copy(dark).lerp(warm,lamps);
  }
  return {update,shade,time,stable,lampHold,woods,splash,wake:stream.wake,stats,fence,sites:stops.sites,posts,restore(camera,target){
    camera.position.copy(eye);camera.lookAt(target);
  }};
}

// Sun or moon projection for distant props. The horse keeps its small, high-resolution
// moving shadow map. Both grass and soil sample the same world-space footprint. The
// fixtures are flattened along the light onto the ground in one fixed-size target, and
// drawn again only once the light has moved a quarter of a degree.
function shadeMap(fixtures, broken, repaired, halfX=64, halfZ=48, elevation=null) {
  const target=new T.WebGLRenderTarget(2048,elevation ? 2048 : 1536,{
    samples:4,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const stage=new T.Scene(), camera=new T.Camera(), last=new T.Vector3();
  const grey=new T.MeshBasicMaterial({side:T.DoubleSide,depthTest:false,toneMapped:false});
  grey.color.setRGB(.53,.53,.53);
  stage.background=new T.Color(1,1,1);
  const projections=[];
  fixtures.updateMatrixWorld();
  fixtures.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return;
    const copy=new T.InstancedMesh(mesh.geometry,grey,mesh.count);
    copy.instanceMatrix=mesh.instanceMatrix;
    if (elevation) {
      // Project from the local ground line so the summit tree casts onto the crest.
      copy.instanceMatrix=mesh.instanceMatrix.clone();
      const m=copy.instanceMatrix.array;
      for(let i=0;i<m.length;i+=16) m[i+13]-=elevation(m[i+12],m[i+14]);
    }
    copy.matrixAutoUpdate=false; copy.matrix.copy(mesh.matrixWorld);
    copy.frustumCulled=false;
    if(mesh.parent===broken || mesh.parent===repaired)projections.push([mesh,copy]);
    stage.add(copy);
  });
  function cast(renderer,light,force=false) {
    if(!force && last.dot(light)>.99999)return;
    last.copy(light);
    for(const [mesh,copy] of projections) {
      mesh.updateWorldMatrix(true,false);
      copy.visible=mesh.parent.visible;
      copy.matrix.copy(mesh.matrixWorld);
    }
    // Shear each point down the light to y=0, then map the field to clip space.
    const a=light.x/light.y, b=light.z/light.y;
    camera.projectionMatrix.set(1/halfX,-a/halfX,0,0, 0,-b/halfZ,1/halfZ,0, 0,.01,0,-.5, 0,0,0,1);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const screen=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(stage,camera);
    renderer.setRenderTarget(screen);
  }
  return {texture:target.texture,enabled:{value:true},strength:{value:1},rake:{value:0},cast};
}

export function receiveShade(mat, map) {
  if (region) surfaceShader(mat,map);
}

// A checkpoint contains only a grounded pose. Do not persist a mid-air state,
// an impact or a temporary camera/recorder transform.
let resetting=false;
export const story={
  pages:story2.papers,
  clues:story2.evidence,
  get ended(){return !!story2.ending;}
};
export function saveStory() {
  if(!resetting)writeCheckpoint(readCheckpoint());
}
export function resetStory() {
  resetStory2();
  home();
}
export function resume(s) {
  if(!region)return false;
  try {
    const {x,z,yaw}=readCheckpoint();
    if([x,z,yaw].every(Number.isFinite) && region.walkable(x,z)) {
      Object.assign(s,{x,z,yaw,headF:yaw});
      return true;
    }
  } catch {}
  return false;
}
export function save(s) {
  if(!region || resetting || s.flight || s.crash || !region.walkable(s.x,s.z))return;
  const {x,z,yaw}=s;
  writeCheckpoint({x,z,yaw});
}
export function home() {
  resetting=true;
  writeCheckpoint({});
  const url=new URL(location.href);
  url.searchParams.delete('map');
  url.searchParams.delete('intro');
  location.replace(url);
}
