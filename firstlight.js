// What the clock does to the story: the walk home by night, the vigil, and what happens at first light.
// The ending is chosen only by where the mare is and where the player is at 6:00. Nothing here is explained on screen.
import { hourLength } from './daynight.js';
import * as T from 'three';
import {builder} from './scenery.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ground,passage,places,trails} from './valley.js';
import {saveStory} from './world.js';
import {story2,knows} from './story.js';
import {wait} from './cinema.js';
import {drive} from './herd.js';
import {STALL,TREE} from './juniper.js';

const {hypot,atan2,min,max,PI}=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const up=(x,h,z)=>V(x,ground(x,z)+h,z);
const evening=t=>(t*24+8)%24;            // hours since 16:00: dusk 0..2, midnight 8, first light 14
const clock=h=>((h+16)%24)/24;

function truck() {
  const g=new T.Group(),{box,part,finish}=builder(g),white=0xcfd2cc,dark=0x24282a;
  box(0,.62,0,5.1,.34,1.86,0x3b3f40);box(-1.5,1.02,0,2.1,.62,1.9,white);box(-1.5,1.36,0,2.0,.08,1.8,0xa7aca7);
  for(const s of [-1,1])for(let i=0;i<3;i++)box(-2.18+i*.68,1.02,s*.96,.6,.5,.03,0xe1e3dd);
  box(.35,1.12,0,1.5,.72,1.86,white);box(.28,1.68,0,1.25,.5,1.6,dark);box(.28,1.97,0,1.32,.08,1.66,white);
  for(const s of [-1,1]){box(-.33,1.68,s*.79,.09,.5,.06,white);box(.92,1.66,s*.79,.09,.52,.06,white,.34);}
  box(1.75,.98,0,1.4,.5,1.8,white);box(2.5,.62,0,.14,.26,1.9,0x8d9391);box(2.46,.94,0,.04,.24,1.1,dark);
  for(const x of [-1.55,1.62])for(const s of [-1,1]){part('disc',x,.4,s*.86,.4,.13,.4,0x17181a,0,0,PI/2);part('disc',x,.4,s*.93,.2,.03,.2,0x9aa09c,0,0,PI/2);}
  finish(true);
  const c=document.createElement('canvas');c.width=c.height=128;const q=c.getContext('2d'),r=q.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,240,206,1)');r.addColorStop(.12,'rgba(255,226,170,.75)');r.addColorStop(.4,'rgba(255,190,110,.16)');r.addColorStop(1,'rgba(255,180,90,0)');
  q.fillStyle=r;q.fillRect(0,0,128,128);
  const glow=new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,fog:false});
  const lamps=[-1,1].map(s=>{const m=new T.Sprite(glow);m.position.set(2.62,.95,s*.7);m.scale.setScalar(2.6);g.add(m);return m;});
  g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
  return {g,lamps:on=>{for(const l of lamps)l.visible=on;}};
}
// Dale's flake of hay, put down where he found her.
function flake(scene) {
  const g=new T.Group(),{box,finish}=builder(g);
  for(let i=0;i<60;i++)box(.3*Math.sin(i*4.1),.03+.1*Math.abs(Math.sin(i*2.7)),.22*Math.sin(i*6.3),.34,.016,.022,i%3?0xb7a45c:0x8e9350,.25*Math.sin(i*3),i*2.4);
  finish(true);scene.add(g);g.visible=false;
  g.position.set(TREE[0]+1.75,ground(TREE[0]+1.75,TREE[1]+1.2),TREE[1]+1.2);
  return g;
}

export function firstLight({scene,field,mare,film,daylight,sound,hush,place,gait,dog,open,horse}) {
  let prev=daylight.t,busy=false,skipping=false,since=null,vigil=null,tick=0,release=[],pickup=null,bones=null;
  const hay=flake(scene),s=horse.state;
  const inFarm=()=>Math.abs(s.x)<52 && Math.abs(s.z)<36;

  // One wait that a skip cuts short.
  const beat=secs=>skipping?Promise.resolve():Promise.race([wait(secs),new Promise(r=>release.push(r))]);
  const shot=o=>{if(!skipping)film.play({...o,secs:o.secs+3});return beat(o.secs);};
  async function scenePlay(play) {
    if(busy)return;
    busy=true;skipping=false;release=[];
    gait(0);
    const clockRun=daylight.playing;daylight.playing=false;
    film.letterbox(true,()=>{skipping=true;for(const r of release)r();film.end();});
    document.activeElement?.blur?.();
    hush(true);
    try {await play();}
    catch(e){console.error(e);}
    finally {
      film.end();film.letterbox(false);mare.direct(null);dog.post=null;field.lampHold(null);
      if(pickup){scene.remove(pickup.g);pickup=null;}
      daylight.playing=clockRun;hush(false);busy=false;prev=daylight.t;
      film.fade(0,1.4);
    }
  }

  // ── the walk home ────────────────────────────────────────────────────────────────────────────────────
  // Offered once she is out of the cleft; riding every step of it instead is always possible.
  // [from, to, camera side (+ right / - left of their way), distance, height, lens]
  const ROAD=[
    [[515,-1978],[506,-1880],1,15,1.0,30],
    [[330,-1475],[319,-1375],-1,19,1.7,28],
    [[0,-590],[0,-540],1,17,1.3,34],
    [[13,-108],[17,-84],-1,16,.8,30],
  ];
  const button=document.createElement('button');
  button.id='walkHome';button.hidden=true;button.innerHTML='Skip ahead to the farm <kbd>Y</kbd>';
  film.host.append(button);
  const offered=()=>!busy && mare.following && !mare.homing && !mare.waiting && s.z>-2034 && hypot(s.x-3,s.z+36)>170 && !s.crash && !s.flight;
  button.onclick=()=>{if(offered())walkHome();};
  addEventListener('keydown',e=>{if(e.code==='KeyY' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !button.hidden)button.click();});
  function pair(x,z,yaw,behind=5) {
    place(x,z,yaw);
    const u=x-Math.cos(yaw)*behind,v=z+Math.sin(yaw)*behind;
    mare.put(u,v,yaw);mare.crumbs([[u,v],[x,z]]);
  }
  function walkHome() {
    // He is somewhere along the way: only the stretches still ahead of him.
    const ahead=ROAD.filter(([a])=>a[1]>s.z+40),from=min(11,max(1.6,evening(daylight.t)>14?1.6:evening(daylight.t))),arrive=max(11.2,min(12.6,from+2));
    return scenePlay(async()=>{
      await film.fade(1,1);
      for(const [i,[a,b,side,far,height,fov]] of ahead.entries()) {
        const yaw=atan2(a[1]-b[1],b[0]-a[0]),L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
        pair(a[0],a[1],yaw);
        daylight.set(clock(from+(arrive-from)*(i+1)/(ahead.length+1)));
        gait(1);s.v=1.4;
        const mid=[a[0]+dx*3.2,a[1]+dz*3.2],cam=[mid[0]-dz*side*far+dx*2,mid[1]+dx*side*far+dz*2];
        const eye=up(cam[0],height,cam[1]),look=up(mid[0],1.05,mid[1]);
        eye.y=max(eye.y,look.y-1.5);
        shot({from:{pos:eye,look,fov},to:{pos:eye.clone().add(V(dx*.6,0,dz*.6)),look:look.clone().add(V(dx*1.2,0,dz*1.2)),fov},secs:7.4});
        await beat(.25);
        film.fade(0,1.1);
        await beat(6);
        await film.fade(1,skipping?.2:1.1);
        if(skipping)break;
      }
      gait(0);
      pair(6,-64,atan2(64-40,4-6),5);
      daylight.set(clock(arrive));
      await wait(.3);
    });
  }

  // ── first light ──────────────────────────────────────────────────────────────────────────────────────
  function drift(from,to,secs) {        // the light moves while a scene plays
    const t0=performance.now();
    const step=()=>{if(!busy || skipping)return;const k=min(1,(performance.now()-t0)/1000/secs);daylight.set(from+(to-from)*k);if(k<1)setTimeout(step,60);};
    step();
  }
  // 1. She is in her stall and the player stayed.
  function held() {
    return scenePlay(async()=>{
      await film.fade(1,1.6);
      const cab=pickup=truck();scene.add(cab.g);
      field.lampHold(38);
      place(-1,18,-PI/2+.5);
      drift(.2435,.2475,16);
      // Headlights at the farm gate.
      let run=0;const t0=performance.now();
      const roll=()=>{if(!pickup)return;run=min(1,(performance.now()-t0)/8200);const e=1-(1-run)**2,z=104-57*e,x=1.6;
        cab.g.position.set(x,ground(x,z),z);cab.g.rotation.set(0,PI/2,0);if(run<1 && !skipping)requestAnimationFrame(roll);};
      roll();sound('engine',.5);
      shot({from:{pos:V(4.6,1.25,23),look:V(1.9,1.3,46),fov:33},to:{pos:V(4.4,1.25,24.4),look:V(1.8,1.25,46),fov:32},secs:8.6});
      film.fade(0,1.4);
      await beat(8.4);
      sound('thud_a',.12,1.5);
      // In the stall she has heard it.
      mare.direct((dt,st)=>drive(mare.h,mare.pose,st,dt,{turn:STALL[2],lift:1}));
      shot({from:{pos:V(-8.75,1.5,-26.9),look:V(-5.6,1.3,-30),fov:40},to:{pos:V(-8.6,1.48,-27.3),look:V(-5.6,1.32,-29.8),fov:38},secs:6});
      await beat(5.6);
      await film.fade(1,skipping?.2:1.3);
      // The grass just outside the end stall.
      const spot=[.7,-31.3,PI*.94];
      mare.put(...spot);
      place(5.1,-28.6,atan2(-31.3+28.6,.7-5.1)+PI*2-.0);
      s.yaw=s.headF=atan2(-(-31.3+28.6),.7-5.1);
      cab.g.position.set(11.4,0,-30.2);cab.g.rotation.set(0,PI+.12,0);
      field.lampHold(30,[7.2,1.0,-30.6]);
      dog.jump?.(-1.7,-28.4,PI*.38);dog.post={x:-1.7,z:-28.4,yaw:PI*.38};
      drift(.2475,.281,34);
      let t=0;
      mare.direct((dt,st)=>{
        t+=dt;
        if(t<13)drive(mare.h,mare.pose,st,dt,{turn:spot[2],stoop:t>3 && t<8.5?1:0});
        else {
          const w=min(1,(t-13)/5.2),flat=T.MathUtils.smoothstep(t,20.5,25);
          mare.lying({w,out:false,flat,t:t-13},dt,st);
        }
      });
      await beat(.6);
      sound('door',.12,.8);
      shot({from:{pos:V(-1.9,1.45,-19.2),look:V(.9,1.0,-31),fov:37},to:{pos:V(-1.5,1.35,-20.6),look:V(.9,.75,-31),fov:34},secs:30});
      film.fade(0,2);
      await beat(28.5);
      await film.fade(1,skipping?.2:1.2);
      // From outside the broken fence, with the barn lamp still on.
      field.lampHold(38);cab.lamps(false);
      if(!skipping)daylight.set(.2845);
      shot({from:{pos:V(9.2,1.5,-50),look:V(-2.5,2.3,-30),fov:36},to:{pos:V(9.4,1.6,-51),look:V(-2.5,2.4,-30),fov:36},secs:10});
      film.fade(0,1.6);
      await beat(8.6);
      await film.fade(1,skipping?.4:2.6);
      finish('home-stayed','gone',.2885);
      place(-9,-17.5,PI/2);
      await wait(.9);
      setTimeout(()=>open('invoice-stayed'),1900);
    });
  }
  // 2. She was home and the player had gone. Nothing is shown.
  function without() {finish('home-left','gone',null);}
  // 3. The player stayed the night with her in the hollow.
  function down() {
    return scenePlay(async()=>{
      const near=()=>up(TREE[0],0,TREE[1]);
      if(!mare.h)mare.put(...TREE);
      let t=0;
      mare.direct((dt,st)=>{t+=dt;if(hypot(mare.h.x-TREE[0],mare.h.z-TREE[1])>1)mare.put(...TREE);
        mare.lying({w:1,out:false,flat:0,t:4+t},dt,st);});
      drift(.2503,.259,17);
      const o=near();
      shot({from:{pos:o.clone().add(V(4.6,.95,4.4)),look:o.clone().add(V(0,.62,0)),fov:34},to:{pos:o.clone().add(V(4.2,.9,4.8)),look:o.clone().add(V(0,.62,0)),fov:32},secs:9});
      await beat(8.6);
      shot({from:{pos:o.clone().add(V(21,8.5,25)),look:o.clone().add(V(-1,1.6,-1)),fov:34},to:{pos:o.clone().add(V(22,9,26)),look:o.clone().add(V(-1,1.6,-1)),fov:34},secs:9});
      await beat(7.4);
      await film.fade(1,skipping?.3:2.2);
      await beat(2.6);
      if(!skipping)sound('shotgun',.34,.86);
      await beat(5.4);
      finish('hollow','down',.283);
      hay.visible=true;
      mare.direct((dt,st)=>mare.lying({w:1,out:false,flat:1,t:4},dt,st));
      shot({from:{pos:o.clone().add(V(22,9,26)),look:o.clone().add(V(-1,1.6,-1)),fov:34},to:{pos:o.clone().add(V(23,9.4,27)),look:o.clone().add(V(-1,1.6,-1)),fov:34},secs:9});
      film.fade(0,3);
      await beat(8.4);
      await film.fade(1,skipping?.2:1.2);
    });
  }
  function finish(ending,where,t) {
    story2.ending=ending;story2.day=0;story2.mare.where=where;
    if(where==='down')Object.assign(story2.mare,{x:TREE[0],z:TREE[1],yaw:TREE[2]});
    else mare.leave();
    since=vigil=null;
    if(t!==null)daylight.set(t);
    saveStory();
  }
  function dawn() {
    if(story2.ending) {
      story2.day++;
      if(story2.mare.where==='down' && story2.day>=2)story2.mare.where='bones';
      saveStory();
      return;
    }
    if(story2.mare.where==='barn')return inFarm()?held():without();
    if(vigil || since!==null && story2.mare.where==='hollow' && knows('why'))return down();
  }

  // ── the night in the hollow ──────────────────────────────────────────────────────────────────────────
  function watch(dt) {
    const d=hypot(s.x-TREE[0],s.z-TREE[1]),h=evening(daylight.t),night=h<14;
    if(!night || story2.ending || story2.mare.where!=='hollow' || !knows('why')) {
      if(vigil){vigil=null;mare.direct(null);}
      since=null;return;
    }
    if(d<30 && h<10)since??=h;
    else if(d>48 && since!==null){since=null;if(vigil){vigil=null;mare.direct(null);mare.leave();}}
    if(since===null || h<7 || vigil)return;
    const from=field.herd.release();
    if(!from)return;
    vigil={t:0,w:0,tries:0,rise:-1};
    mare.take(from,s);story2.mare.where='hollow';saveStory();
    mare.direct((step,st)=>{
      const v=vigil,at=evening(daylight.t),m=mare.h;
      if(!v)return;
      v.t+=step;
      const gap=hypot(m.x-TREE[0],m.z-TREE[1]);
      if(v.w===0 && (at<9 || gap>.4)) {
        if(at>=9 && gap>12)mare.put(...TREE);
        return void drive(m,mare.pose,st,step,{u:TREE[0],v:TREE[1],pace:1.05,turn:TREE[2],stoop:gap<.4?mare.rest(v.t):0});
      }
      if(v.w<1){v.w=min(1,v.w+step/5);return void mare.lying({w:max(.001,v.w),out:false,flat:0,t:v.w*3.6},step,st);}
      // Twice she gets her forefeet out in front of her.
      if(v.rise<0 && (v.tries===0 && at>=12 || v.tries===1 && at>=13.3)){v.rise=0;v.tries++;sound('grunt',.32,.8);}
      if(v.rise>=0) {
        v.rise+=step;
        const k=v.rise<2.1?T.MathUtils.smoothstep(v.rise,0,2.1):v.rise<2.7?1:1-T.MathUtils.smoothstep(v.rise,2.7,3.9);
        if(v.rise>3.9){v.rise=-1;sound('snort',.4,.72);}
        else return void mare.lying({w:1-.36*k,out:true,flat:0,t:v.t},step,st);
      }
      mare.lying({w:1,out:false,flat:0,t:4+v.t},step,st);
    });
  }

  // What is left under the tree.
  function remains() {
    hay.visible=story2.ending==='hollow' && story2.day<2;
    if(story2.mare.where!=='bones' || hypot(s.x-TREE[0],s.z-TREE[1])>190){if(bones)bones.visible=false;return;}
    if(bones){bones.visible=true;return;}
    bones=new T.Group();bones.name='What is left';scene.add(bones);
    new GLTFLoader().loadAsync('assets/skeleton-bones.glb').then(gltf=>{
      const inner=gltf.scene,mat=new T.MeshStandardMaterial({color:0xcfc5ab,roughness:.92});
      inner.traverse(o=>{if(o.isMesh){o.material=mat;o.castShadow=o.receiveShadow=true;}});
      // On her right side, the way she lay, a little into the ground.
      const roll=new T.Group();roll.add(inner);roll.rotation.x=PI/2;
      bones.add(roll);bones.rotation.y=TREE[2];
      const box=new T.Box3().setFromObject(roll);
      bones.position.set(TREE[0],ground(TREE[0],TREE[1])-box.min.y-.05,TREE[1]);
    }).catch(console.error);
  }

  function update(dt) {
    const t=daylight.t;
    if(!busy) {
      const ahead=((t-prev)%1+1)%1;
      const crossed=ahead>0 && ahead<.6 && ((.25-prev)%1+1)%1<=ahead && prev!==.25;
      prev=t;
      if(crossed)dawn();
    }
    if(!busy)watch(dt);
    if((tick-=dt)<0){tick=.4;remains();
      button.hidden=!offered();
      // The dog waits at the gap from dusk, goes with her once she is home, and stays by her in the hollow.
      if(!busy && !window.bed?.holding && !window.noel?.busy && !window.brushing?.open) {    // (sleep.js has him lying down, groom.js has him watching)
        const h=evening(t),w=story2.mare.where;
        const byGap=hypot(s.x-3,s.z+36)<150;
        dog.post=w==='barn'?{x:-8.1,z:-31.6,yaw:0}
          :vigil?{x:TREE[0]-1.9,z:TREE[1]+1.9,yaw:-.5}
          :mare.homing?{x:-9.6,z:-24.2,yaw:PI*.3}
          :w==='following' && byGap || w==='hollow' && !story2.ending && h>1 && h<14 && byGap && !dog.active?{x:3.3,z:-34.2,yaw:PI/2}
          :null;
      }
    }
    // The clock waits for an old horse: one night is enough to bring her home in, and the last hours in the barn
    // or under the tree are long enough to be in.
    const h=evening(t);
    // These waits were timed when every game hour took 15 s; hourLength keeps them that long in real time.
    const paced=k=>k*hourLength(t)/15;
    daylight.rate=busy?0:mare.following?(h<12.6?paced(.13):0):vigil?paced(.55):story2.mare.where==='barn' && !story2.ending && h<14?paced(.34):1;
  }
  return {update,walkHome,dawn,get busy(){return busy;},get vigil(){return vigil;},get offered(){return offered();}};
}
