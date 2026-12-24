// Gus Varga and his shotgun. He lives inside the mill and comes out when you've earned it: loitering at his
// door, or crashing into his property. The first time is a warning shot into the air; after that, rock salt
// into the horse's hindquarters, and the horse bolts. Gus and the gun load only near the mill.
//
// He is the same man as the playable Gus (assets/gus-player.glb: Quaternius base, CC0). His moves with the gun, carry,
// patrol and raise, are assets/gus-gun-moves.glb (tools/gus_gun_moves.py), on the same bones. Only a scene bends his
// arms at run time, to put his hands where a horse is.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {steady} from './steady.js';
import {ground} from './valley.js';
import {story,saveStory} from './world.js';
import {story2} from './story.js';
import {DOOR as DOORWAY,PORCH as STEP} from './millyard.js';

const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math;
const DOOR=new T.Vector3(DOORWAY[0],0,DOORWAY[1]), PORCH=new T.Vector3(STEP[0],0,STEP[1]);
const LANDING=.02;                         // top of the flags in front of the door
const STRIDE=1.13;                          // m/s at which the walk's feet stay planted
const LOAD=210, UNLOAD=320;                // m from the door
const SALT_RANGE=36;

const LINES={
  first:["That's a mill. Not a petting zoo."],
  crash:["That fence was straight this morning.","You hit my building.","Every single time."],
  loiter:["I can see you.","You again.","Can I help you. That's not a question."],
  night:["It's the middle of the night."],
  warn:["This is the warning one."],
  salt:["This one isn't."],
  afterWarn:["Next one's rock salt."],
  afterSalt:["Rock salt. He'll live."],
  gone:["Yeah. Keep going."],
  leave:["Tell Walt he still owes me.","And stay off my bridge."],
};
const pick=k=>Math.floor(random()*LINES[k].length);

function paper(lines,{w=360,h=300,ink='#2b2620',font='30px "Segoe Print","Bradley Hand","Comic Sans MS",cursive',bg='#e9dfc6'}={}) {
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d');
  g.fillStyle=bg;g.fillRect(0,0,w,h);
  for(let i=0;i<1400;i++){g.fillStyle=`rgba(90,70,40,${random()*.06})`;g.fillRect(random()*w,random()*h,2,2);}
  g.fillStyle=ink;g.font=font;
  lines.forEach((l,i)=>g.fillText(l,22,52+i*40));
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}
function puff(size) {
  const cv=document.createElement('canvas');cv.width=cv.height=64;
  const g=cv.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,`rgba(${size},${size},${size},1)`);r.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=r;g.fillRect(0,0,64,64);
  return new T.CanvasTexture(cv);
}

const STEEL={color:0x2b2e31,roughness:.42,metalness:.55},WOOD={color:0x6e3b1d,roughness:.7,metalness:0};

export function gus(scene,{sound,say,spook,bolt,load:loadSound}) {
  let rig=null,loading=false,root=null,gun=null,bones=null,mixer=null,moves=null,notes=null,effects=null;
  let state='inside',t=0,cool=20,grudge=0,loiter=0,wasCrash=false,crashAt=-1,plan=null,walked=0;
  const pos=PORCH.clone(),aimAt=new T.Vector3(),look=new T.Vector3();
  let yaw=0,armed=1,raised=0,going=0,fireT=-1,smoke=[],forced=false,forceSalt=false;
  const own=[];

  function load() {
    loading=true;
    const loader=new GLTFLoader();
    Promise.all(['gus-player','gus-gun-moves','shotgun'].map(f=>steady(`assets/${f}.glb${f==='gus-player'?'?v=2':''}`).then(file=>loader.parseAsync(file,'assets/')))).then(([man,m,g])=>{
      if(!loading){for(const x of [man,m,g])dispose(x.scene);return;}
      build(man,m,g.scene);
      for(const note of Object.values(notes??{}))note.removeFromParent();
    }).catch(e=>{console.warn('gus',e);loading=false;});
  }
  function dispose(o) {
    o.traverse(m=>{
      if(m.geometry)m.geometry.dispose();
      for(const mat of [].concat(m.material??[])){for(const k in mat)if(mat[k]?.isTexture)mat[k].dispose();mat.dispose();}
      if(m.isSkinnedMesh)m.skeleton.dispose();
    });
  }
  function build(man,with_gun,shotgun) {
    root=new T.Group();root.name='gus';root.visible=false;
    // The baked moves' own tree: GusPlacement holds the body and, beside it, the gun.
    const lift=new T.Group(),body=man.scene,stock=new T.Group();lift.name='GusPlacement';
    gun=new T.Group();gun.name='GusShotgun';
    const put=with_gun.scene.getObjectByName('StockAlignment');stock.position.copy(put.position);stock.quaternion.copy(put.quaternion);stock.scale.copy(put.scale);
    while(shotgun.children.length)stock.add(shotgun.children[0]);
    stock.traverse(m=>{if(!m.isMesh)return;m.material=new T.MeshStandardMaterial({...(/base(_upper)?_Shotgun/.test(m.name)?WOOD:STEEL),flatShading:true,side:T.DoubleSide});
      m.castShadow=true;m.visible=!/shell/i.test(m.name);});
    gun.add(stock);gun.updateMatrixWorld(true);
    gun.userData.length=new T.Box3().setFromObject(gun).max.z;   // from the grip to the muzzle
    lift.add(body,gun);root.add(lift);
    body.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
    bones={};body.traverse(o=>{if(o.isBone)bones[o.name]=o;});
    mixer=new T.AnimationMixer(lift);moves={};
    const clips=[...man.animations,...with_gun.animations];
    for(const [k,name] of Object.entries({idle:'Idle_Loop',walk:'Walk_Loop',carry:'Shotgun_Carry',patrol:'Shotgun_Patrol',raise:'Shotgun_Raise'})) {
      const a=moves[k]=mixer.clipAction(T.AnimationClip.findByName(clips,name));a.play();a.timeScale=0;a.setEffectiveWeight(0);
    }
    // Muzzle flash and smoke.
    const flash=new T.PointLight(0xffb060,0,14,2);
    const flare=new T.Sprite(new T.SpriteMaterial({map:puff(255),color:0xffc070,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));
    flare.scale.setScalar(.7);
    gun.add(flash,flare);flash.position.z=flare.position.z=gun.userData.length+.05;
    const smokeTex=puff(200);own.push(smokeTex);
    effects={flash,flare,smokeTex};
    scene.add(root);
    // Notes on the door, shown once you've been salted.
    const mk=(tex,w,h,x,y,z,r)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.95}));
      m.position.set(DOORWAY[0]+z,y,DOORWAY[1]-x);m.rotation.set(0,PI/2,r,'YXZ');m.castShadow=true;scene.add(m);own.push(m.geometry,m.material,tex);return m;};
    notes={
      gus:mk(paper(["Rock salt.","He'll live.","The sandwich didn't.","         - G."],{h:220}),.42,.26,.68,1.83,.27,.05),
      doc:mk(paper(["INVOICE  #0412","R. Reyes DVM","(over)"],{font:'26px Georgia,serif',h:160}),.36,.16,-.62,1.22,.27,-.07),
    };
    notes.gus.name='gusNote';notes.doc.name='docNote';
    rig=body;
  }
  function unload() {
    loading=false;
    if(!rig)return;
    scene.remove(root);dispose(root);
    for(const m of Object.values(notes))scene.remove(m);
    for(const r of own)r.dispose();own.length=0;
    mixer.stopAllAction();bent.clear();
    for(const s of smoke)scene.remove(s);smoke=[];
    rig=root=gun=bones=mixer=moves=notes=effects=null;
    state='inside';
  }

  // ── posing ──────────────────────────────────────────────────────────────
  const _q=new T.Quaternion(),_q2=new T.Quaternion(),UP=new T.Vector3(0,1,0);
  const head=(b,out)=>b.getWorldPosition(out),near1=(a,b,d)=>a+max(-d,min(d,b-a));
  // Whatever is bent on top of a move is put back before the next one is read.
  const bent=new Map();
  const bend=o=>{if(!bent.has(o))bent.set(o,[o.quaternion.clone(),o.position.clone()]);};
  // Turn a bone, in the world, by q.
  function turn(b,q) {
    bend(b);b.getWorldQuaternion(_q2).premultiply(q);
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(_q2));b.updateMatrixWorld(true);
  }
  const aimBone=(b,tip,dir)=>turn(b,_q.setFromUnitVectors(tip.clone().sub(head(b,new T.Vector3())).normalize(),dir.clone().normalize()));
  // Two-bone reach: the wrist to target, the elbow toward pole.
  function reach(side,target,pole) {
    const up=bones[`upperarm_${side}`],fo=bones[`lowerarm_${side}`],hand=bones[`hand_${side}`];
    const S=head(up,new T.Vector3()),E=head(fo,new T.Vector3()),H=head(hand,new T.Vector3());
    const a=S.distanceTo(E),b=E.distanceTo(H),dir=target.clone().sub(S),d=min(dir.length(),(a+b)*.998);dir.normalize();
    const x=(a*a-b*b+d*d)/(2*d),out=pole.clone().sub(S);out.addScaledVector(dir,-out.dot(dir)).normalize();
    aimBone(up,E,dir.clone().multiplyScalar(x).addScaledVector(out,Math.sqrt(max(0,a*a-x*x))));
    aimBone(fo,head(hand,new T.Vector3()),target.clone().sub(head(fo,new T.Vector3())));
  }
  // shoulder: 0 = carried, 1 = shouldered and aimed at aimAt. walking: 0 or 1. o: what a scene asks for.
  function pose(dt,shoulder,walking,o=null) {
    for(const [b,[q,p]] of bent){b.quaternion.copy(q);b.position.copy(p);}bent.clear();
    const gunned=o?.gun===false?0:1;
    if(o)armed=gunned;else armed=near1(armed,1,dt*5);
    going=near1(going,walking,dt*4.5);raised=shoulder>0?1:near1(raised,0,dt*5);
    const w={idle:(1-armed)*(1-going),walk:(1-armed)*going,carry:armed*(1-raised)*(1-going),patrol:armed*(1-raised)*going,raise:armed*raised};
    for(const [k,a] of Object.entries(moves)) {
      a.setEffectiveWeight(w[k]);const long=a.getClip().duration;
      if(k==='raise')a.time=.65+1.2*shoulder;else a.time=k==='walk' || k==='patrol'?walked/STRIDE%long:(a.time+dt)%long;
    }
    mixer.update(0);
    root.position.set(pos.x,max(ground(pos.x,pos.z),o?-9:LANDING),pos.z);root.rotation.y=yaw;
    root.updateMatrixWorld(true);
    gun.visible=!!gunned;
    const side=new T.Vector3(cos(yaw),0,-sin(yaw));
    if(shoulder>0) {                                       // the baked aim is level: tip him, gun and all, to where he points it
      const spine=bones.spine_01,at=head(spine,new T.Vector3());
      const up=atan2(aimAt.y-root.position.y-1.38,hypot(aimAt.x-pos.x,aimAt.z-pos.z))*shoulder;
      const q=new T.Quaternion().setFromAxisAngle(side,-up),flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-up);
      turn(spine,q);bend(gun);
      const pivot=gun.parent.worldToLocal(at);gun.position.sub(pivot).applyQuaternion(flat).add(pivot);gun.quaternion.premultiply(flat);gun.updateMatrixWorld(true);
    } else {                                               // his head goes to what he is watching
      const a=atan2(look.x-pos.x,look.z-pos.z)-yaw,to=max(-.95,min(.95,atan2(sin(a),cos(a))));
      if(hypot(look.x-pos.x,look.z-pos.z)>.2)for(const n of ['neck_01','Head'])turn(bones[n],new T.Quaternion().setFromAxisAngle(UP,to/2));
    }
    if(o?.r){reach('r',o.r,o.pole);reach('l',o.l,o.pole);}
  }

  // ── behaviour ───────────────────────────────────────────────────────────
  // Walk speed that keeps the recorded feet planted: one stride per cycle.
  const pace=()=>STRIDE;
  let near=0,voiceTry=0,round=null,act=null,stop=0,rest4=0;   // round: millyard.js ROUND, while mission 2 has him outside
  function lineFor(kind){
    const i=pick(kind);
    say('Gus',LINES[kind][i],2.8);
    sound(`gus_${kind}${i}`,max(.12,min(1,1.25-near/45)));
  }
  function loadVoice(){for(const [k,list] of Object.entries(LINES))list.forEach((_,i)=>loadSound?.(`gus_${k}${i}`,`assets/sound/gus/${k}${i}.mp3`));}
  function fire(salt,player) {
    sound('shotgun',.95);
    fireT=0;
    const muzzle=effects.flash.getWorldPosition(new T.Vector3());
    for(let i=0;i<7;i++){
      const s=new T.Sprite(new T.SpriteMaterial({map:effects.smokeTex,color:0xd9d4cc,transparent:true,opacity:.5,depthWrite:false}));
      s.position.copy(muzzle);s.userData={v:aimAt.clone().sub(muzzle).normalize().multiplyScalar(1.5+random()*2).add(new T.Vector3((random()-.5)*.6,.5+random()*.4,(random()-.5)*.6)),age:0};
      s.scale.setScalar(.3);scene.add(s);smoke.push(s);
    }
    const s=player.state,d=hypot(s.x-pos.x,s.z-pos.z),away=atan2(s.z-pos.z,s.x-pos.x);
    // The horse's yaw: travel is (cos yaw, -sin yaw).
    const fleeYaw=atan2(-(s.z-pos.z),s.x-pos.x);
    if(salt && d<SALT_RANGE) {
      sound('whinny',.9,1.32);
      setTimeout(()=>sound('snort',.7,1.1),420);
      bolt(fleeYaw,4.6);
      if(!story.clues.has('gus-salted')){story.clues.add('gus-salted');saveStory();}
      grudge=0;
    } else {
      if(d<48)bolt(fleeYaw,2.4);else spook();
      grudge=max(0,grudge-1);
    }
    if(!story.clues.has('gus-warned')){story.clues.add('gus-warned');saveStory();}
    return away;
  }
  function decide(player) {
    const s=player.state,d=hypot(s.x-PORCH.x,s.z-PORCH.z);
    if(d>70 || ['home-stayed','home-left'].includes(story2.ending) || story2.mare.where==='following')return 'gone';   // not with her there, and not after
    if(!story.clues.has('gus-warned') || d>SALT_RANGE-4)return 'warn';
    if(forceSalt){forceSalt=false;return 'salt';}
    if(grudge<1.5)return 'warn';
    return random()<.55+.12*(grudge-1.5)?'salt':'warn';
  }

  function update(player,dt,time) {
    const s=player.state,dDoor=hypot(s.x-DOOR.x,s.z-DOOR.z);
    near=dDoor;
    // Audio may start after Gus loads (first tap or key), so keep offering the voice until it takes.
    if(rig && (voiceTry-=dt)<0){voiceTry=2;loadVoice();}
    if(dDoor<LOAD && !rig && !loading){load();loadVoice();}
    if(dDoor>UNLOAD && (rig||loading)){unload();return;}
    cool-=dt;
    grudge=max(0,grudge-dt/300);
    // Earning it.
    const crash=!!s.crash;
    if(crash && !wasCrash && dDoor<60){grudge+=2;crashAt=0;}
    wasCrash=crash;
    if(crashAt>=0)crashAt+=dt;
    if(dDoor<42 && s.v<2.6 && !crash){loiter+=dt;if(loiter>14){loiter=0;grudge+=1;plan=plan??'loiter';}}
    else loiter=max(0,loiter-dt*.5);
    if(crashAt>2.2 && !crash){crashAt=-1;plan='crash';}
    if(!rig){updateSmoke(dt);return;}
    t+=dt;
    if(act) {                                              // a scene has him (gusscene.js): where he stands, and what his hands are on
      const o=act(dt);root.visible=!o.hide;pos.set(o.x,0,o.z);yaw=o.yaw;look.copy(o.look ?? pos);if(o.walk)walked+=pace()*dt;
      pose(dt,0,o.walk,o);updateSmoke(dt);return;
    }
    if(round && state==='inside'){state='round';t=0;walked=0;stop=1;rest4=0;pos.set(round[0][0],0,round[0][1]);yaw=round[0][3];}
    if(state==='inside') {
      root.visible=false;
      if(plan && cool<=0 && dDoor<90 && !round) {
        const p=min(.9,.3+.2*grudge);
        if(forced || random()<p) {forced=false;
          state='door';t=0;walked=0;pos.copy(DOOR);sound('door',.5);
          plan=(time<5/24||time>22.5/24)?'night':plan;
          plan=story.clues.has('gus-warned')?plan:'first';
        } else {cool=8;plan=null;}
      }
      updateSmoke(dt);return;
    }
    root.visible=true;
    const toHorse=atan2(s.x-pos.x,s.z-pos.z);
    look.set(s.x,(s.y??0)+1.6,s.z);
    let shoulder=0,walking=0;
    if(state==='round') {
      if(!round){state='back';t=0;}
      else {
        const [x,z,secs,face]=round[stop],gap=hypot(x-pos.x,z-pos.z);
        const want=gap>.05&&rest4<=0?atan2(x-pos.x,z-pos.z):rest4>0?round[(stop+round.length-1)%round.length][3]+.5*sin(t*1.1):face;
        yaw+=max(-dt*1.9,min(dt*1.9,atan2(sin(want-yaw),cos(want-yaw))));
        if(rest4>0)rest4-=dt;
        else if(abs(atan2(sin(want-yaw),cos(want-yaw)))<.5) {
          const step=min(pace()*dt,gap);pos.x+=(x-pos.x)/max(gap,.001)*step;pos.z+=(z-pos.z)/max(gap,.001)*step;walked+=step;walking=1;
          if(gap<.06){rest4=secs;stop=(stop+1)%round.length;}
        }
        look.set(pos.x+sin(yaw)*6,1.6,pos.z+cos(yaw)*6);
      }
    } else if(state==='door') {
      yaw=atan2(PORCH.x-pos.x,PORCH.z-pos.z);
      const step=min(pace()*dt,pos.distanceTo(PORCH));
      pos.addScaledVector(PORCH.clone().sub(pos).normalize(),step);walked+=step;walking=1;
      if(pos.distanceTo(PORCH)<.02){state='stare';t=0;lineFor(plan==='loiter'||plan==='crash'||plan==='night'||plan==='first'?plan:'loiter');}
    } else if(state==='stare') {
      yaw+=atan2(sin(toHorse-yaw),cos(toHorse-yaw))*min(1,dt*3);
      if(t>2.3){plan=decide(player);state=plan==='gone'?'watch':'raise';t=0;lineFor(plan==='gone'?'gone':plan);}
    } else if(state==='raise') {
      yaw+=atan2(sin(toHorse-yaw),cos(toHorse-yaw))*min(1,dt*4);
      shoulder=min(1,t/.8);
      if(plan==='salt')aimAt.set(s.x-cos(s.yaw)*.9,(s.y??0)+1.25,s.z+sin(s.yaw)*.9);
      else aimAt.set(pos.x+sin(yaw)*8,root.position.y+4.9,pos.z+cos(yaw)*8);
      if(t>(plan==='salt'?1.6:1.2)){fire(plan==='salt',player);state='recoil';t=0;}
    } else if(state==='recoil') {
      shoulder=1;
      if(t>1.4){state='reload';t=0;sound('gunbreak',.45);lineFor(plan==='salt'?'afterSalt':'afterWarn');}
    } else if(state==='reload') {
      shoulder=max(0,1-t*2);
      if(t>2.6){state='watch';t=0;}
    } else if(state==='watch') {
      yaw+=atan2(sin(toHorse-yaw),cos(toHorse-yaw))*min(1,dt*2);
      if(t>3){state='back';t=0;if(plan!=='gone')lineFor('leave');}
    } else if(state==='back') {
      yaw=atan2(DOOR.x-pos.x,DOOR.z-pos.z);
      const step=min(pace()*dt,pos.distanceTo(DOOR));
      pos.addScaledVector(DOOR.clone().sub(pos).normalize(),step);walked+=step;walking=1;
      if(pos.distanceTo(DOOR)<.02){state='inside';sound('door',.35,1.1);cool=55+random()*40;plan=null;}
    }
    // Recoil kick and the muzzle flash.
    if(fireT>=0){fireT+=dt;effects.flash.intensity=fireT<.07?60:0;effects.flare.material.opacity=fireT<.06?1:0;if(fireT>.1)fireT=-1;}
    pose(dt,shoulder,walking);
    if(state==='recoil' && t<.25){bend(gun);gun.position.y+=.05*(1-t/.25);}
    updateSmoke(dt);
  }
  function updateSmoke(dt) {
    smoke=smoke.filter(sp=>{
      const u=sp.userData;u.age+=dt;
      sp.position.addScaledVector(u.v,dt);u.v.multiplyScalar(1-dt*1.6);u.v.y+=dt*.25;
      sp.scale.setScalar(.3+u.age*1.4);sp.material.opacity=.5*max(0,1-u.age/2.6);
      if(u.age>2.6){scene.remove(sp);sp.material.dispose();return false;}
      return true;
    });
  }
  return {update,get state(){return state;},get pace(){return rig?pace():0;},hand:x=>head(bones[`hand_${x}`],new T.Vector3()),
    direct(f){act=f;if(!f){state='inside';plan=null;cool=20;if(root)root.visible=false;if(gun)gun.visible=true;}},get at(){return {x:pos.x,z:pos.z,yaw};},
    // Mission 2: walk the yard, or go back in (null). caught: he has seen the horse, and it goes the way it always goes.
    patrol(path){round=path;if(path){state='inside';plan=null;cool=20;fireT=-1;}},
    caught(){if(state!=='round')return;state='stare';t=1.4;grudge=0;lineFor('loiter');},get grudge(){return grudge;},set grudge(v){grudge=v;},
    trigger(kind='loiter'){forced=true;forceSalt=kind==='salt';plan=kind==='salt'?'loiter':kind;cool=0;grudge=max(grudge,kind==='salt'?3:1.6);},get root(){return root;},get gun(){return gun;},get rig(){return rig;},get bones(){return bones;},get plan(){return plan;}};
}
