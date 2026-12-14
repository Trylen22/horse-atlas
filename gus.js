// Gus Varga and his shotgun. He lives inside the mill and comes out when you've earned it: loitering at his
// door, or crashing into his property. The first time is a warning shot into the air; after that, rock salt
// into the horse's hindquarters, and the horse bolts. Gus and the gun load only near the mill.
//
// The farmer is a rigged Sketchfab model with no animations; every pose here is solved at run time:
// two-bone IK puts his hands on the gun, and the legs swing on a simple walk cycle.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ground} from './valley.js';
import {story,saveStory} from './world.js';

const {sin,cos,atan2,hypot,min,max,PI,random}=Math;
const DOOR=new T.Vector3(-10,0,-569.75), PORCH=new T.Vector3(-10,0,-565.6);
const LANDING=-.365;                       // top of the timber landing at the door
const HEIGHT=1.78;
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
const pick=k=>LINES[k][Math.floor(random()*LINES[k].length)];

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

// The valley is flat-shaded with painted solid colors (the mill, the trees, the horses), so Gus and the gun
// are too: one color per part, no textures (stripped at export), matte, faceted.
const PALETTE={Top:0x8e3322,Bottom:0x3d5170,Hat:0xb39257,Moustache:0x8c8780,Shoes:0x3a2a1e,Body:0xc98d6b};
const GUN={steel:[0x2b2e31,.42,.55],wood:[0x6e3b1d,.7,0],eye:[0x1d1a17,.35,0]};
const mats=new Map();
function flat(src,kind) {
  const one=mat=>{
    const key=kind??mat.name;
    if(mats.has(key))return mats.get(key);
    const [color,rough,metal]=GUN[key]??[PALETTE[mat.name]??mat.color,.9,0];
    const m=new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,flatShading:true});
    mats.set(key,m);return m;
  };
  return Array.isArray(src)?src.map(one):one(src);
}

export function gus(scene,{sound,say,spook,bolt,book}) {
  let rig=null,loading=false,root=null,gun=null,bones=null,rest=null,notes=null,effects=null;
  let state='inside',t=0,cool=20,grudge=0,loiter=0,wasCrash=false,crashAt=-1,plan=null,walked=0;
  const pos=PORCH.clone(),aimAt=new T.Vector3(),look=new T.Vector3();
  let yaw=0,fireT=-1,smoke=[],forced=false,forceSalt=false;
  const own=[];

  function load() {
    loading=true;
    const loader=new GLTFLoader();
    Promise.all([loader.loadAsync('assets/gus.glb'),loader.loadAsync('assets/shotgun.glb')]).then(([a,b])=>{
      if(!loading){dispose(a.scene);dispose(b.scene);return;}
      build(a.scene,b.scene);
    }).catch(e=>{console.warn('gus',e);loading=false;});
  }
  function dispose(o) {
    o.traverse(m=>{
      if(m.geometry)m.geometry.dispose();
      for(const mat of [].concat(m.material??[])){for(const k in mat)if(mat[k]?.isTexture)mat[k].dispose();mat.dispose();}
      if(m.isSkinnedMesh)m.skeleton.dispose();
    });
  }
  function build(man,shotgun) {
    root=new T.Group();root.name='gus';root.visible=false;
    const box=new T.Box3().setFromObject(man);
    const k=HEIGHT/(box.max.y-box.min.y);
    man.scale.setScalar(k);man.position.y=-box.min.y*k;
    man.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.material=flat(m.material,/^eyes/.test(m.name)||/^eyes/.test(m.parent?.name)?'eye':undefined);}});
    root.add(man);
    const B=name=>man.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
    bones={};
    for(const n of ['root.x','spine_01.x','spine_02.x','neck.x','head.x',
      ...['l','r'].flatMap(s=>['shoulder','c_arm_twist_offset','arm_stretch','forearm_stretch','forearm_twist','hand','thigh_twist','thigh_stretch','leg_stretch','leg_twist','foot'].map(b=>`${b}.${s}`))]) {
      const b=B(n);if(b)bones[n]=b;
    }
    // The export left every chain flat under the armature. Rebuild the hierarchy (world transforms kept) so
    // a rotated thigh carries the shin and foot, and a shoulder carries the arm.
    man.updateMatrixWorld(true);
    const tree={'spine_01.x':'root.x','spine_02.x':'spine_01.x','neck.x':'spine_02.x','head.x':'neck.x'};
    for(const x of ['l','r'])Object.assign(tree,{[`shoulder.${x}`]:'spine_02.x',[`arm_stretch.${x}`]:`shoulder.${x}`,
      [`c_arm_twist_offset.${x}`]:`arm_stretch.${x}`,[`forearm_stretch.${x}`]:`arm_stretch.${x}`,[`hand.${x}`]:`forearm_stretch.${x}`,
      [`thigh_stretch.${x}`]:'root.x',[`thigh_twist.${x}`]:`thigh_stretch.${x}`,[`leg_stretch.${x}`]:`thigh_stretch.${x}`,[`foot.${x}`]:`leg_stretch.${x}`});
    for(const [child,parent] of Object.entries(tree))if(bones[child]&&bones[parent])bones[parent].attach(bones[child]);
    rest=new Map();man.traverse(o=>{if(o.isBone)rest.set(o,o.quaternion.clone());});
    const restPos=new Map();man.traverse(o=>{if(o.isBone)restPos.set(o,o.position.clone());});
    rest.positions=restPos;
    // The gun: barrel along +z, butt at the origin after re-centering.
    gun=new T.Group();
    const gb=new T.Box3().setFromObject(shotgun),size=gb.getSize(new T.Vector3());
    shotgun.traverse(m=>{if(m.isMesh){m.castShadow=true;m.material=flat(m.material,/base_Shotgun/.test(m.name)?'wood':'steel');if(/shell/i.test(m.name))m.visible=false;}});
    const long=size.z>size.y?'z':'y';
    const gk=1.05/Math.max(size.y,size.z);
    shotgun.scale.setScalar(gk);
    gun.scale.set(1.7,1.7,1);   // thicker than life so it reads at riding distance, like the rest of the valley's props
    if(long==='y')shotgun.rotation.x=PI/2;
    gun.add(shotgun);
    gun.updateMatrixWorld(true);
    const g2=new T.Box3().setFromObject(shotgun);
    shotgun.position.sub(new T.Vector3((g2.min.x+g2.max.x)/2,(g2.min.y+g2.max.y)/2,g2.min.z));
    gun.updateMatrixWorld(true);
    const g3=new T.Box3().setFromObject(shotgun);
    // Which end is the stock? The stock is the taller end.
    const probe=z=>{let hi=-1e9,lo=1e9;shotgun.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i+=7){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(Math.abs(v.z-z)<.12){hi=max(hi,v.y);lo=min(lo,v.y);}}});return hi-lo;};
    if(probe(g3.max.z-.06)>probe(g3.min.z+.06)){shotgun.rotation.y+=PI;shotgun.position.z=g3.max.z;shotgun.position.x*=-1;}
    gun.userData.length=g3.max.z-g3.min.z;
    root.add(gun);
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
      m.position.set(x,y,z);m.rotation.z=r;m.castShadow=true;scene.add(m);own.push(m.geometry,m.material,tex);return m;};
    notes={
      gus:mk(paper(["Rock salt.","He'll live.","The sandwich didn't.","         - G."],{h:220}),.42,.26,-9.32,1.83,-569.47,.05),
      doc:mk(paper(["INVOICE  #0412","R. Reyes DVM","(over)"],{font:'26px Georgia,serif',h:160}),.36,.16,-10.62,1.22,-569.47,-.07),
    };
    notes.gus.name='gusNote';notes.doc.name='docNote';
    rig=man;
  }
  function unload() {
    loading=false;
    if(!rig)return;
    scene.remove(root);dispose(root);
    for(const m of Object.values(notes))scene.remove(m);
    for(const r of own)r.dispose();own.length=0;
    for(const m of mats.values())m.dispose();mats.clear();
    for(const s of smoke)scene.remove(s);smoke=[];
    rig=root=gun=bones=rest=notes=effects=null;
    state='inside';
  }

  // ── posing ──────────────────────────────────────────────────────────────
  const _q=new T.Quaternion(),_q2=new T.Quaternion(),_a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3();
  function head(b,out){return b.getWorldPosition(out);}
  // Rotate bone b (in world space) so that the direction from its head to `tip` points along `dir`.
  function aimBone(b,tip,dir) {
    if(!b)return;
    const from=head(b,_a),to=_b.copy(tip).sub(from).normalize();
    _q.setFromUnitVectors(to,_c.copy(dir).normalize());
    b.getWorldQuaternion(_q2);
    const world=_q.multiply(_q2);
    b.parent.getWorldQuaternion(_q2).invert();
    b.quaternion.copy(_q2.multiply(world));
    b.updateMatrixWorld(true);
  }
  const _e=new T.Vector3(),_s=new T.Vector3(),_h=new T.Vector3(),_w=new T.Vector3(),_p=new T.Vector3();
  function ik(side,target,pole) {
    const up=bones[`arm_stretch.${side}`],fo=bones[`forearm_stretch.${side}`],hand=bones[`hand.${side}`];
    if(!up||!fo||!hand)return;
    const S=head(up,_s).clone(),E=head(fo,_e).clone(),H=head(hand,_h).clone();
    const a=S.distanceTo(E),b=E.distanceTo(H);
    const d=min(target.distanceTo(S),(a+b)*.999),dir=_w.copy(target).sub(S).normalize();
    const x=(a*a-b*b+d*d)/(2*d),y=Math.sqrt(max(0,a*a-x*x));
    const bend=_p.copy(pole).sub(S);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    const elbow=S.clone().addScaledVector(dir,x).addScaledVector(bend,y);
    const twist=bones[`c_arm_twist_offset.${side}`];
    for(const bone of [up,twist])if(bone)aimBone(bone,head(fo,new T.Vector3()),elbow.clone().sub(head(bone,new T.Vector3())));
    const tw=bones[`forearm_twist.${side}`];
    for(const bone of [fo,tw])if(bone)aimBone(bone,head(hand,new T.Vector3()),target.clone().sub(head(bone,new T.Vector3())));
  }
  function legs(phase,amount) {
    for(const [s,k] of [['l',1],['r',-1]]) {
      const swing=sin(phase+(k>0?0:PI))*.3*amount,knee=max(0,sin(phase+(k>0?0:PI)-PI/2))*.5*amount;
      const fwd=_a.set(sin(yaw),0,cos(yaw));
      const th=bones[`thigh_stretch.${s}`],leg=bones[`leg_stretch.${s}`],tw=bones[`thigh_twist.${s}`],ft=bones[`foot.${s}`];
      if(!th||!leg||!ft)continue;
      const thighDir=new T.Vector3(0,-cos(swing),0).addScaledVector(fwd,sin(swing));
      for(const b of [th,tw])if(b)aimBone(b,head(leg,new T.Vector3()),thighDir);
      const shin=new T.Vector3(0,-cos(swing-knee),0).addScaledVector(fwd,sin(swing-knee));
      const lt=bones[`leg_twist.${s}`];
      for(const b of [leg,lt])if(b)aimBone(b,head(ft,new T.Vector3()),shin);
    }
  }
  // Gun pose: 0 = carried low across the body, 1 = shouldered and aimed at aimAt.
  function pose(dt,shoulder,walking) {
    for(const [b,q] of rest){b.quaternion.copy(q);b.position.copy(rest.positions.get(b));}
    root.position.copy(pos);root.position.y=max(ground(pos.x,pos.z),LANDING);root.rotation.y=yaw;
    root.updateMatrixWorld(true);
    const fwd=new T.Vector3(sin(yaw),0,cos(yaw)),right=new T.Vector3(-cos(yaw),0,sin(yaw));
    // Spine: lean a touch into the gun when aiming; head toward whatever he's looking at.
    const sp=bones['spine_02.x'],nk=bones['neck.x'],hd=bones['head.x'];
    if(sp)aimBone(sp,head(nk,new T.Vector3()),new T.Vector3(0,1,0).addScaledVector(fwd,.08+.1*shoulder));
    if(hd){const eye=head(nk,new T.Vector3()),to=look.clone().sub(eye);to.y=0;to.normalize();aimBone(nk,head(hd,new T.Vector3()),new T.Vector3(0,1,0).addScaledVector(to,.12));}
    legs(walked*5.2,walking);
    // Gun transform.
    const chest=head(bones['spine_02.x']??root,new T.Vector3());
    const pocket=chest.clone().addScaledVector(right,.17).add(new T.Vector3(0,.2,0)).addScaledVector(fwd,.06);
    const low=chest.clone().addScaledVector(right,.16).addScaledVector(fwd,.2).add(new T.Vector3(0,-.32,0));
    const butt=low.lerp(pocket,shoulder);
    const lowDir=fwd.clone().multiplyScalar(.32).addScaledVector(right,-.5).add(new T.Vector3(0,.8,0)).normalize();   // port arms: across the chest, muzzle past the left shoulder
    const aimDir=aimAt.clone().sub(pocket).normalize();
    const dir=lowDir.lerp(aimDir,shoulder).normalize();
    gun.position.copy(butt);gun.position.sub(root.position);gun.position.applyAxisAngle(new T.Vector3(0,1,0),-yaw);
    const m=new T.Matrix4().lookAt(new T.Vector3(),dir,new T.Vector3(0,1,0));
    gun.quaternion.setFromRotationMatrix(m).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-yaw));
    gun.rotateY(PI);
    gun.updateMatrixWorld(true);
    const len=gun.userData.length;
    const grip=butt.clone().addScaledVector(dir,.3).add(new T.Vector3(0,-.04,0));
    const fore=butt.clone().addScaledVector(dir,.3+.32*len).add(new T.Vector3(0,-.03,0));
    const elbowOut=v=>chest.clone().addScaledVector(right,v).add(new T.Vector3(0,-.6,0));
    ik('r',grip,elbowOut(.7));
    ik('l',fore,elbowOut(-.5).addScaledVector(fwd,.2));
  }

  // ── behaviour ───────────────────────────────────────────────────────────
  function lineFor(kind){say('Gus',pick(kind),2.8);}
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
    if(d>70)return 'gone';
    if(!story.clues.has('gus-warned') || d>SALT_RANGE-4)return 'warn';
    if(forceSalt){forceSalt=false;return 'salt';}
    if(grudge<1.5)return 'warn';
    return random()<.55+.12*(grudge-1.5)?'salt':'warn';
  }

  function update(player,dt,time) {
    const s=player.state,dDoor=hypot(s.x-DOOR.x,s.z-DOOR.z);
    if(dDoor<LOAD && !rig && !loading)load();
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
    notes.gus.visible=notes.doc.visible=story.clues.has('gus-salted');
    if(notes.doc.visible && !story.pages.has('salt') && !s.crash && !s.flight && hypot(s.x-notes.doc.position.x,s.z-notes.doc.position.z)<4)book?.collect('salt');
    t+=dt;
    if(state==='inside') {
      root.visible=false;
      if(plan && cool<=0 && dDoor<90) {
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
    if(state==='door') {
      yaw=atan2(PORCH.x-pos.x,PORCH.z-pos.z);
      const step=min(1.25*dt,pos.distanceTo(PORCH));
      pos.addScaledVector(PORCH.clone().sub(pos).normalize(),step);walked+=step;walking=1;
      if(pos.distanceTo(PORCH)<.02){state='stare';t=0;lineFor(plan==='loiter'||plan==='crash'||plan==='night'||plan==='first'?plan:'loiter');}
    } else if(state==='stare') {
      yaw+=atan2(sin(toHorse-yaw),cos(toHorse-yaw))*min(1,dt*3);
      if(t>2.3){plan=decide(player);state=plan==='gone'?'watch':'raise';t=0;lineFor(plan==='gone'?'gone':plan);}
    } else if(state==='raise') {
      yaw+=atan2(sin(toHorse-yaw),cos(toHorse-yaw))*min(1,dt*4);
      shoulder=min(1,t/.8);
      if(plan==='salt')aimAt.set(s.x-cos(s.yaw)*.9,(s.y??0)+1.25,s.z+sin(s.yaw)*.9);
      else aimAt.set(pos.x+sin(yaw)*8,root.position.y+7,pos.z+cos(yaw)*8);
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
      const step=min(1.25*dt,pos.distanceTo(DOOR));
      pos.addScaledVector(DOOR.clone().sub(pos).normalize(),step);walked+=step;walking=1;
      if(pos.distanceTo(DOOR)<.02){state='inside';sound('door',.35,1.1);cool=55+random()*40;plan=null;}
    }
    // Recoil kick and the muzzle flash.
    if(fireT>=0){fireT+=dt;effects.flash.intensity=fireT<.07?60:0;effects.flare.material.opacity=fireT<.06?1:0;if(fireT>.1)fireT=-1;}
    pose(dt,shoulder,walking);
    if(state==='recoil' && t<.25){gun.position.y+=.05*(1-t/.25);}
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
  return {update,get state(){return state;},get grudge(){return grudge;},set grudge(v){grudge=v;},
    trigger(kind='loiter'){forced=true;forceSalt=kind==='salt';plan=kind==='salt'?'loiter':kind;cool=0;grudge=max(grudge,kind==='salt'?3:1.6);},get root(){return root;},get rig(){return rig;},get bones(){return bones;},get plan(){return plan;}};
}
