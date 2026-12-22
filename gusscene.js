// Gus's scene: the morning of 18 November, which his bill only gives in four lines. It plays once he has been got past.
// The game's own Gus, mare, mill and pond, cut to the bars of assets/sound/gus_scene.mp3 (tools/make_gus_scene.py).
import * as T from 'three';
import {actor,dispose,drive} from './herd.js';
import {builder} from './scenery.js';

const {sin,cos,min,max,exp,hypot,atan2,random,PI}=Math;
const BAR=4*60/72,WATER=-.98;
const APPLES=[15.2,-579.6],POOL=[25.4,-565.1],HEADING=-.42;       // where she eats; where she stands in the pond, and which way
const V=(x,y,z)=>new T.Vector3(x,y,z),ease=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};

export function gusScene({film,scene,create,pose,horse,dog,daylight,gus,place,gait,sound,cue,load,ground,splash,step}) {
  const s=horse.state;
  let mare=null,props=null,rope=null,skipped=false,cuts=[],t0=0,now=0,beat=null,coughs=[],drops=[],act='eat',man=null;
  const TRACK='gus_scene',ready=()=>load(TRACK,'assets/sound/gus_scene.mp3');
  const at=async bar=>{
    while(!skipped) {
      const left=bar*BAR-(performance.now()-t0)/1000;if(left<=.01)return;
      await new Promise(r=>{cuts.push(r);setTimeout(r,min(left*1000,150));});cuts.length=0;
    }
  };
  const shot=(from,to,bars)=>{if(skipped)return;film.play({from,to,secs:bars*BAR}).catch(()=>{});film.shot.hold=true;};
  // A camera set in the valley: x, z and height over the ground or the water, whichever is higher.
  const eye=(x,z,h)=>V(x,max(WATER,ground(x,z))+h,z);

  function dress() {
    props=new T.Group();scene.add(props);
    const b=builder(props),[x,z]=APPLES,y=ground(x,z);
    for(const [u,w,sx,sz] of [[0,-.3,.8,.04],[0,.3,.8,.04],[-.4,0,.04,.6],[.4,0,.04,.6]])b.box(x+u,y+.16,z+w,sx,.32,sz,0x9b7850);
    b.box(x,y+.05,z,.78,.04,.58,0x7d5f3e);
    for(let i=0;i<30;i++)b.part('sphere',x+.33*sin(i*4.3),y+.2+.05*sin(i*2.7),z+.22*sin(i*7.9),.055,.052,.055,i%4?0xa92a20:0xc8742c);
    for(let i=0;i<9;i++)b.part('sphere',x+.9*sin(i*2.9)-.2,y+.05,z+.7*sin(i*5.1),.055,.052,.055,i%3?0xa92a20:0xc8742c);
    b.finish(true);
    rope=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:0xcdb98c,roughness:.95}));rope.castShadow=true;rope.frustumCulled=false;rope.visible=false;
    const loop=rope.loop=new T.Mesh(new T.TorusGeometry(.2,.013,6,26),rope.material);rope.add(loop);props.add(rope);
    const wet=new T.MeshStandardMaterial({color:0xa9a57c,roughness:.5}),ball=new T.SphereGeometry(1,5,4);
    drops=Array.from({length:26},()=>{const m=new T.Mesh(ball,wet);m.visible=false;m.v=V(0,0,0);props.add(m);return m;});
  }
  function strip() {
    if(mare)dispose(mare);mare=null;gus.direct(null);
    props?.gun?.removeFromParent();                        // its meshes are Gus's own
    if(props){props.removeFromParent();props.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose();if(!o.isInstancedMesh)o.material?.dispose?.();});props=null;}
    drops=[];rope=null;man=null;
  }
  // One cough: the neck shoots out and down, and drops back.
  const jerk=()=>{let k=0;for(const [c,p] of coughs){const u=now-c;if(u>0 && u<1.4)k=max(k,p*(u<.11?u/.11:exp(-(u-.11)/.2)));}return k;};
  const nose=V(0,0,0),tip=V(0,0,0),back=V(0,0,0);
  function spit(n,p) {
    let k=0;for(const d of drops)if(!d.visible && k<n) {
      k++;d.visible=true;d.scale.setScalar(.004+.006*random());d.position.copy(nose);
      const f=1.4+2*p*random();d.v.set(cos(mare.yaw)*f+random()-.5,.2+.7*random(),-sin(mare.yaw)*f+random()-.5);
    }
  }
  function tick(dt) {
    if(!mare)return;
    now+=dt;
    const near={x:mare.x+3,z:mare.z+3},o={dt};
    if(act==='eat')drive(mare,pose,near,dt,{turn:mare.home,eat:true});
    else if(act==='choke')drive(mare,pose,near,dt,{turn:mare.home,lift:.55});
    else if(act==='go')drive(mare,pose,near,dt,{u:POOL[0],v:POOL[1],pace:2.4,rate:2,lift:.3,turn:HEADING});
    else if(act==='stand')drive(mare,pose,near,dt,{turn:HEADING,stoop:.1+.04*sin(now*.8)});
    else drive(mare,pose,near,dt,{turn:HEADING,lift:.8*ease((now-mare.since)/1.6)});
    const b=mare.rig.B,k=jerk();
    b.neck1.rotation.z-=.26*k;b.head.rotation.z+=.42*k;b.ribs.scale.y*=1+.035*k;
    mare.rig.wrap.updateMatrixWorld(true);
    b.head.getWorldPosition(nose);b.neck3.getWorldPosition(back);nose.add(tip.copy(nose).sub(back).normalize().multiplyScalar(.42));nose.y-=.16;
    for(const c of coughs)if(!c.done && now>c[0]+.05){c.done=true;sound('snort',.5*c[1],.72);sound('grunt',.35*c[1],.8);spit(c[1]>.5?9:4,c[1]);}
    for(const d of drops)if(d.visible){d.v.y-=9*dt;d.position.addScaledVector(d.v,dt);if(d.position.y<max(WATER,ground(d.position.x,d.position.z)))d.visible=false;}
    beat?.(dt);
  }
  // Gus at her shoulder: one arm over her neck, the other hand on the rope under her jaw.
  const over=V(0,0,0),jaw=V(0,0,0),elbow=V(0,0,0);
  function hold(dt) {
    const b=mare.rig.B,l=V(-sin(mare.yaw),0,-cos(mare.yaw)),f=V(cos(mare.yaw),0,-sin(mare.yaw));
    b.neck2.getWorldPosition(over);b.head.getWorldPosition(jaw);
    const x=over.x+l.x*.44-f.x*.12,z=over.z+l.z*.44-f.z*.12;
    man??={x,z};man.x+=(x-man.x)*min(1,dt*3);man.z+=(z-man.z)*min(1,dt*3);
    return {x:man.x,z:man.z,yaw:atan2(-l.x+f.x*.45,-l.z+f.z*.45),walk:0,gun:false,look:jaw,
      r:over.clone().addScaledVector(l,-.06).add(V(0,.17,0)),l:jaw.clone().addScaledVector(l,.12).add(V(0,-.2,0)),
      pole:elbow.copy(over).addScaledVector(l,.9).add(V(0,-.6,0))};
  }
  function tether(hand) {
    const b=mare.rig.B;b.neck3.getWorldPosition(back);b.neck2.getWorldPosition(over);
    const axis=tip.copy(back).sub(over).normalize(),c=back.clone().addScaledVector(axis,.02);
    rope.visible=true;rope.loop.position.copy(c);rope.loop.quaternion.setFromUnitVectors(V(0,0,1),axis);rope.loop.scale.set(.78,1.12,1);
    const from=c.clone().add(V(0,-.2,0)),mid=from.clone().lerp(hand,.5).add(V(0,-.12,0));
    rope.geometry.dispose();rope.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([from,mid,hand,hand.clone().add(V(.05,-.1,.03)),hand.clone().add(V(.02,-.2,.06))]),14,.013,5);
  }

  async function cut() {
    const [ax,az]=APPLES,[px,pz]=POOL;
    // ── before light: she has found them ──
    daylight.set(.23);
    mare=actor(create,0,ax+1.55,az-.35,Math.PI+.22);mare.home=mare.yaw;act='eat';coughs=[];
    shot({pos:eye(33,-591,1.5),look:V(4,1.9,-577.5),fov:40},{pos:eye(30,-589.6,1.35),look:V(5,1.8,-577.8),fov:37},2.1);
    film.fade(0,1.8);say.classList.add('on');
    await at(1.5);say.classList.remove('on');
    await at(2);if(skipped)return;
    const g=ground(ax,az),q=(a,b,c)=>V(ax+a,g+b,az+c);
    shot({pos:q(-2.3,.75,2.5),look:q(.55,.72,-.2),fov:40},{pos:q(-2.2,1.0,2.5),look:q(.6,1.2,-.2),fov:39},.9);
    await at(2.62);if(skipped)return;
    act='choke';const c0=now;coughs=[[c0+.45,.8],[c0+1.15,1],[c0+2.05,.9]];
    // ── the door ──
    await at(3.55);if(skipped)return;
    act='go';mare.x=19.2;mare.z=-572.6;mare.yaw=HEADING;coughs=[[now+.9,.9],[now+2.4,1],[now+4.1,.8]];
    sound('door',.6);let gx=-5.7,gz=-575.5;man=null;
    gus.direct(dt=>{
      const walk=gx<-2.2?1:0;if(walk){const d=gus.pace*dt;gx+=d;gz-=.2*d;}
      return {x:gx,z:gz,yaw:walk?1.51:1.28,walk,gun:true,look:V(mare.x,1.4,mare.z)};
    });
    shot({pos:eye(-7.1,-578.0,1.75),look:V(14,.8,-571.6),fov:42},{pos:eye(-6.7,-577.9,1.75),look:V(17,.5,-570.2),fov:35},1.6);
    // ── he goes in after her ──
    await at(5);if(skipped)return;
    act='stand';mare.x=px;mare.z=pz;mare.yaw=HEADING;mare.speed=0;coughs=[[now+1.2,.9],[now+2.6,.8]];
    daylight.set(.234);
    // The gun is where he let go of it.
    const left=gus.gun.clone(true);left.traverse(o=>{o.castShadow=true;if(o.isLight)o.visible=false;});props.gun=left;scene.add(left);
    left.position.set(17.1,ground(17.1,-571.7)+.07,-571.7);left.rotation.set(.03,1.25,PI/2);left.visible=true;
    let wx=18.4,wz=-570.7,wake=0;const tx=px+.5,tz=pz-1.5;
    gus.direct(dt=>{
      const d=hypot(tx-wx,tz-wz),walk=d>.1?1:0,go=min(d,gus.pace*(ground(wx,wz)<-1.1?.8:1.15)*dt);
      if(walk){wx+=(tx-wx)/d*go;wz+=(tz-wz)/d*go;}
      if(walk && ground(wx,wz)<-1.02 && (wake-=dt)<0){wake=.5;splash({x:wx,z:wz});sound('water',.5,.8);}
      return {x:wx,z:wz,yaw:atan2(tx-wx,tz-wz),walk,gun:false,look:V(px,.4,pz)};
    });
    shot({pos:eye(15.5,-573.1,.75),look:V(23.4,-.35,-565.6),fov:38},{pos:eye(15.8,-572.8,.7),look:V(24.2,-.35,-565),fov:35},1.4);
    // ── he holds her ──
    await at(6.25);if(skipped)return;
    man=null;coughs=[[now+1.1,.85],[now+2.5,.7],[now+4.2,.5],[now+6.4,.28]];
    gus.direct(hold);beat=dt=>{daylight.set(min(.2475,daylight.t+dt*.00075));tether(gus.hand('l'));};
    const m=V(px+cos(HEADING)*.7,-.52,pz-sin(HEADING)*.75);
    shot({pos:eye(px+5.2,pz+2.2,.8),look:m,fov:36},{pos:eye(px+4.4,pz+1.7,.85),look:m.clone().add(V(0,.05,0)),fov:32},2.85);
    // ── and it clears ──
    await at(9);if(skipped)return;
    act='clear';mare.since=now;coughs=[];
    setTimeout(()=>{if(!skipped)sound('nicker',.5,.82);},1500);
    shot({pos:eye(px+3.4,pz-1.9,.75),look:m.clone().add(V(0,.12,0)),fov:38},{pos:eye(px+3.5,pz-1.7,.7),look:m.clone().add(V(0,.26,0)),fov:37},1.5);
    await at(10.3);if(skipped)return;
    shot({pos:eye(33.5,-557.6,.6),look:V(19.5,.35,-568.3),fov:35},{pos:eye(36.4,-554.9,.85),look:V(18.5,.75,-568.3),fov:36},2.2);
    await at(11.5);if(!skipped)await film.fade(1,1.6);
  }

  const say=document.createElement('div');say.id='when';say.textContent='18 November. Before light.';film.host.append(say);
  let busy=false;
  async function play() {
    if(busy)return;
    busy=true;skipped=false;cuts=[];now=0;beat=null;
    const was={t:daylight.t,on:daylight.playing,x:s.x,z:s.z,yaw:s.yaw},seen=horse.group.visible;
    film.letterbox(true,()=>{skipped=true;cuts.forEach(r=>r());});
    await film.fade(1,.5);
    daylight.playing=false;gait(0);place(7,-600,0);
    dog.pace=()=>({x:-22,z:-592,yaw:0,v:0});
    let stop=null;
    try {
      ready();
      // Gus, his mill and the music load as he comes near; coming straight here, they are waited for a little.
      for(let i=0;i<130 && !skipped && !(gus.rig && (ready() || i>30));i++)await new Promise(r=>setTimeout(r,100));
      if(gus.rig && !skipped) {
        dress();step(dt=>{horse.group.visible=false;tick(dt);});
        gus.direct(()=>({x:-8.6,z:-575.4,yaw:1.5,walk:0,gun:true,hide:true}));
        t0=performance.now();stop=cue(TRACK,.75);
        await cut();
        if(skipped)await film.fade(1,.3);
      }
    } catch(e){console.error(e);}
    stop?.();step(null);beat=null;strip();say.classList.remove('on');
    film.end();film.letterbox(false);
    horse.group.visible=seen;dog.pace=null;place(was.x,was.z,was.yaw);dog.jump?.(was.x-3,was.z+2.5,was.yaw);
    daylight.set(was.t);daylight.playing=was.on;busy=false;
  }
  return {play,ready,get busy(){return busy;}};
}
