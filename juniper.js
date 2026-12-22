// The old mare once she has left the band: she follows the gelding at a walk, tires, waits, and when she comes
// through the north gap she goes to her own stall by herself. Her place is kept in story2.mare.
import * as T from 'three';
import {actor,dispose,drive} from './herd.js';
import {builder} from './scenery.js';
import {ground} from './valley.js';
import {saveStory} from './world.js';
import {story2} from './story.js';

const {hypot,atan2,min,max,PI}=Math;
export const STALL=[-5.5,-30.3,-PI/2],TREE=[477.6,-2338.9,.5];
// From the gap, down the east side of the barn, in at the doors, up the aisle and round into the end stall.
const HOME=[[2.4,-32.5],[-1.4,-29.5],[-1.6,-24.6],[-4.4,-22.4],[-8.1,-22.9],[-8.3,-27],[-8.6,-31.4],[-7.6,-33.2],[-6.1,-33.4],[-5.5,-32],STALL];
const GAP=4.7;                      // metres she keeps behind him, root to root

export function juniper({create,pose,scene,field,sound}) {
  let h=null,crumbs=[],leg=-1,breath=1,blown=false,waiting=false,call=0,patience=0,act=null,saveIn=0;
  const m=()=>story2.mare;

  // What is hers in the barn: straw, a flake of hay and the soaked feed while she is in; the halter on its hook afterwards.
  const bed=new T.Group(),hook=new T.Group();scene.add(bed,hook);
  { const b=builder(bed);
    for(let i=0;i<150;i++){const a=i*2.4,x=-5.45+1.12*Math.sin(i*7.1),z=-30.9+2.5*Math.sin(i*3.7+a);
      b.box(x,.06+.02*Math.sin(i),z,.3,.012,.022,i%3?0xd9b45c:0xb98d3c,.1*Math.sin(i*5),a);}
    for(let i=0;i<34;i++)b.box(-5.5+.24*Math.sin(i*4.1),.08+.05*Math.abs(Math.sin(i*2.3)),-28.35+.2*Math.sin(i*6.7),.26,.014,.02,i%2?0x9a9a55:0xb5a45f,.3*Math.sin(i),i);
    for(let i=0;i<14;i++){const a=i*PI/7;b.box(-4.5+.19*Math.sin(a),.2,-28.6+.19*Math.cos(a),.086,.36,.018,i%2?0x687572:0x798785,0,a);}
    b.part('disc',-4.5,.3,-28.6,.185,.03,.185,0xdacc96);
    b.finish(true);
    const k=builder(hook),red=0xb3261c;
    k.box(-7.02,1.72,-32.2,.05,.05,.14,0x474a46);
    for(let i=0;i<22;i++){const a=i*PI/11;k.box(-6.93,1.5+.2*Math.cos(a),-32.2+.11*Math.sin(a),.022,.066,.022,red,0,0,a+PI/2);}
    k.box(-6.93,1.24,-32.2,.022,.2,.024,red);k.part('sphere',-6.92,1.32,-32.18,.03,.04,.03,0xb1b4ae);
    k.finish(true); }

  function leave() {if(h)dispose(h);h=null;act=null;waiting=false;}
  function put(x,z,yaw) {
    if(!h)h=actor(create,0,x,z,yaw);
    Object.assign(h,{x,z,yaw,speed:0});
    for(const l of h.rig.legs)for(const a of [l.lock,l.gNow,l.p0])a.copy(l.home).applyAxisAngle(new T.Vector3(0,1,0),yaw);
    Object.assign(m(),{x,z,yaw});
    return h;
  }
  // Take her from the herd where she stands.
  function take(from,s) {
    h=from;leg=-1;waiting=false;breath=1;blown=false;
    crumbs=[[h.x,h.z],[s.x,s.z]];
    m().where='following';mark();saveStory();
  }
  function mark(){if(h)Object.assign(m(),{x:+h.x.toFixed(2),z:+h.z.toFixed(2),yaw:+h.yaw.toFixed(3)});}

  function follow(s,dt) {
    // Breadcrumbs, half a metre apart, with any loop he makes cut out.
    const last=crumbs.at(-1);
    if(!s.flight && !s.crash && hypot(s.x-last[0],s.z-last[1])>.5) {
      const back=crumbs.findIndex((c,i)=>i<crumbs.length-8 && hypot(c[0]-s.x,c[1]-s.z)<1.4);
      if(back>=0)crumbs.length=back+1;
      crumbs.push([s.x,s.z]);
    }
    while(crumbs.length>1 && hypot(crumbs[0][0]-h.x,crumbs[0][1]-h.z)<.8)crumbs.shift();
    let length=hypot(crumbs[0][0]-h.x,crumbs[0][1]-h.z);
    for(let i=1;i<crumbs.length;i++)length+=hypot(crumbs[i][0]-crumbs[i-1][0],crumbs[i][1]-crumbs[i-1][1]);
    const d=hypot(s.x-h.x,s.z-h.z);
    if(d>170){m().where='hollow';leave();saveStory();return;}      // he left her: she goes back to the others

    if(!waiting && length>40){waiting=true;call=1.2;}
    else if(waiting && (length<26 || d<9))waiting=false;
    const near=d<3.6 || length<GAP;
    const jog=!blown && !waiting && (length>GAP+3.6 || s.v>2.2 && length>GAP);
    breath=min(1,max(0,breath+(h.speed>2.1?-dt/50:h.speed>.3?dt/45:dt/16)));
    if(breath<=0 && !blown){blown=true;sound('snort',.55,.7);}
    if(blown && breath>.55)blown=false;
    if(waiting && (call-=dt)<0){call=9+4*Math.random();sound('nicker',max(.15,.7-d/200),.84);}
    const goal=crumbs[min(1,crumbs.length-1)];
    const pace=near || waiting ? 0 : jog ? min(2.95,1.5+(length-GAP)*.35) : blown ? 1.25 : min(1.62,.5+(length-GAP)*.5);
    drive(h,pose,s,dt,{u:pace?goal[0]:h.x,v:pace?goal[1]:h.z,pace,turn:near||waiting?atan2(h.z-s.z,s.x-h.x):h.yaw,
      rate:1.5,lift:waiting?1:0,stoop:near && s.v<.1 ? rest(h.rig.state.time) : 0});
    // Through the gap: this part she knows.
    if(Math.abs(h.x)<50 && h.z>-34.6 && h.z<35){leg=0;patience=0;}
  }
  // At rest she lowers her muzzle until it nearly touches the ground, then brings it up again.
  const rest=t=>max(0,Math.sin(t*.32))**2;
  function goHome(s,dt) {
    const [x,z]=HOME[leg],end=leg===HOME.length-1,ahead=(s.x-h.x)*Math.cos(h.yaw)-(s.z-h.z)*Math.sin(h.yaw);
    const d=hypot(x-h.x,z-h.z);
    const blocked=hypot(s.x-h.x,s.z-h.z)<2.7 && ahead>.6 && (patience+=dt)<7;
    drive(h,pose,s,dt,{u:x,v:z,pace:blocked?0:leg<4?1.55:1.15,rate:leg>5?1.9:1.5,lift:leg<2?.5:0});
    if(d<(end?.22:.75)) {
      if(!end){leg++;return;}
      leg=-1;m().where='barn';mark();saveStory();sound('nicker',.5,.82);
    }
  }
  function lying(k,dt,s) {
    // k: {w, out, flat}
    drive(h,pose,s,dt,{idle:{id:15,side:1,t:h.rig.state.time,...k}});
  }

  function update(player,dt,time) {
    const s=player.state,w=m().where;
    bed.visible=w==='barn';
    hook.visible=['home-stayed','home-left'].includes(story2.ending) && m().halter!=='cleft';
    if(act){if(h)act(dt,s);return;}
    if(w==='hollow') {
      if(h)leave();
      const mare=field.herd.mare;
      if(mare && story2.mare.met && field.herd.phase==='met' && s.gait===1 && hypot(s.x-mare.x,s.z-mare.z)>5.4)take(field.herd.release(),s);
      return;
    }
    if(w==='gone' || w==='bones'){leave();return;}
    const {x,z,yaw}=m(),d=hypot(s.x-(h?.x??x),s.z-(h?.z??z));
    if(!h) {
      if(d>160)return;
      const at=w==='barn'?STALL:w==='down'?TREE:[x,z,yaw];
      put(...at);crumbs=[[h.x,h.z],[s.x,s.z]];
      if(w==='following' && Math.abs(h.x)<50 && h.z>-34.6)leg=max(0,HOME.findIndex(p=>hypot(p[0]-h.x,p[1]-h.z)<4));
    } else if(d>175 && w!=='following'){leave();return;}
    if(w==='following') {
      if(leg>=0)goHome(s,dt);else follow(s,dt);
      if(h && (saveIn-=dt)<0){saveIn=2.5;mark();}
    } else if(w==='barn') {
      const t=h.rig.state.time%46,visitor=d<5.5;
      drive(h,pose,s,dt,{turn:STALL[2],eat:!visitor && t<17,stoop:visitor || t>30?rest(t):0,lift:visitor?.4:0});
    } else if(w==='down')lying({w:1,out:false,flat:1,t:4},dt,s);
  }
  // Is he standing with her, quietly enough to examine her?
  function beside(s) {
    const mare=h ?? field.herd?.mare;
    if(!mare || s.v>.3 || story2.mare.where==='down')return false;
    return hypot(mare.x-s.x,mare.z-s.z)<4.4 && (h || field.herd.phase==='met');
  }
  return {update,take,put,leave,lying,beside,rest,pose,
    get h(){return h;},get following(){return m().where==='following';},get homing(){return leg>=0;},
    get waiting(){return waiting;},get breath(){return breath;},
    // A scene can drive her itself: act(dt,s) each frame until released.
    direct(f){act=f;},crumbs(list){crumbs=list;leg=-1;waiting=false;}};
}
