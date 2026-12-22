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
import {story2} from './story.js';
import {DOOR as DOORWAY,PORCH as STEP} from './millyard.js';

const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math;
const DOOR=new T.Vector3(DOORWAY[0],0,DOORWAY[1]), PORCH=new T.Vector3(STEP[0],0,STEP[1]);
const LANDING=.02;                         // top of the flags in front of the door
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

export function gus(scene,{sound,say,spook,bolt,load:loadSound}) {
  let moves=null,clock=0,rig=null,loading=false,root=null,gun=null,bones=null,rest=null,notes=null,effects=null;
  let state='inside',t=0,cool=20,grudge=0,loiter=0,wasCrash=false,crashAt=-1,plan=null,walked=0;
  const pos=PORCH.clone(),aimAt=new T.Vector3(),look=new T.Vector3();
  let palm={},fRest={},legLen=.85,yaw=0,fireT=-1,smoke=[],forced=false,forceSalt=false;
  const own=[];

  function load() {
    loading=true;
    const loader=new GLTFLoader();
    Promise.all([loader.loadAsync('assets/gus.glb'),loader.loadAsync('assets/shotgun.glb'),fetch('assets/gus-moves.json').then(r=>r.json())]).then(([a,b,m])=>{
      if(!loading){dispose(a.scene);dispose(b.scene);return;}
      moves=m;build(a.scene,b.scene);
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
      ...['l','r'].flatMap(s=>['shoulder','c_arm_twist_offset','arm_stretch','forearm_stretch','forearm_twist','hand','thigh_twist','thigh_stretch','leg_stretch','leg_twist','foot','toes_01',
        ...['index','middle','ring','pinky'].flatMap(f=>[`c_${f}1_base`,`${f}1`,`c_${f}2`,`c_${f}3`]),'thumb1','c_thumb2','c_thumb3'].map(b=>`${b}.${s}`))]) {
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
    man.updateMatrixWorld(true);
    palm={};
    for(const x of ['l','r']){const h=bones[`hand.${x}`];if(h)palm[x]=new T.Vector3(0,-1,0).applyQuaternion(h.getWorldQuaternion(new T.Quaternion()).invert());}
    fRest={};
    for(const [k,t] of Object.entries(TIP))if(bones[k]&&bones[t])fRest[k]=head(bones[t],new T.Vector3()).sub(head(bones[k],new T.Vector3())).normalize();
    legLen=head(bones['thigh_stretch.l'],new T.Vector3()).distanceTo(head(bones['leg_stretch.l'],new T.Vector3()))+head(bones['leg_stretch.l'],new T.Vector3()).distanceTo(head(bones['foot.l'],new T.Vector3()));
    // The gun: barrel along +z, butt at the origin after re-centering.
    gun=new T.Group();
    const gb=new T.Box3().setFromObject(shotgun),size=gb.getSize(new T.Vector3());
    shotgun.traverse(m=>{if(m.isMesh){m.castShadow=true;m.material=flat(m.material,/base_Shotgun/.test(m.name)?'wood':'steel');if(/shell/i.test(m.name))m.visible=false;}});
    const long=size.z>size.y?'z':'y';
    const gk=1.05/Math.max(size.y,size.z);
    shotgun.scale.setScalar(gk);
    if(long==='y')shotgun.rotation.x=PI/2;
    gun.add(shotgun);
    // Butt at the origin, barrel along +z, centred on the bore line's x and y. Measured unscaled; the
    // thickening below is applied after.
    const recentre=()=>{gun.updateMatrixWorld(true);const g=new T.Box3().setFromObject(shotgun);
      shotgun.position.sub(new T.Vector3((g.min.x+g.max.x)/2,(g.min.y+g.max.y)/2,g.min.z));gun.updateMatrixWorld(true);return new T.Box3().setFromObject(shotgun);};
    let g3=recentre();
    // Which end is the stock? The stock is the taller end.
    const probe=z=>{let hi=-1e9,lo=1e9;shotgun.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i+=7){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(Math.abs(v.z-z)<.12){hi=max(hi,v.y);lo=min(lo,v.y);}}});return hi-lo;};
    if(probe(g3.max.z-.06)>probe(g3.min.z+.06)){shotgun.rotation.y+=PI;g3=recentre();}
    gun.userData.length=g3.max.z-g3.min.z;
    gun.scale.set(1.7,1.7,1);   // thicker than life so it reads at riding distance, like the rest of the valley's props
    gun.userData.stockHeight=[probe(g3.min.z+.06),probe(g3.max.z-.06)];
    gun.userData.trigger=shotgun.getObjectByName('pasted__trigger_outer_Shotgun_0')??shotgun.getObjectByName('pasted__trigger_Shotgun_0');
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
      m.position.set(DOORWAY[0]+z,y,DOORWAY[1]-x);m.rotation.set(0,PI/2,r,'YXZ');m.castShadow=true;scene.add(m);own.push(m.geometry,m.material,tex);return m;};
    notes={
      gus:mk(paper(["Rock salt.","He'll live.","The sandwich didn't.","         - G."],{h:220}),.42,.26,.68,1.83,.27,.05),
      doc:mk(paper(["INVOICE  #0412","R. Reyes DVM","(over)"],{font:'26px Georgia,serif',h:160}),.36,.16,-.62,1.22,.27,-.07),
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
  // ── mocap ───────────────────────────────────────────────────────────────
  // gus-moves.json (tools/mocap/bake.py): per frame, the world direction of each CMU limb, the pelvis
  // left-right axis and hip height in leg lengths, all facing +z. Directions are turned by Gus's yaw and
  // each farmer bone is aimed along them, parent first.
  const ORDER=['spine_01.x','spine_02.x','neck.x',...['l','r'].flatMap(x=>[`thigh_stretch.${x}`,`thigh_twist.${x}`,`leg_stretch.${x}`,`leg_twist.${x}`,`foot.${x}`])];
  const ARMS=['l','r'].flatMap(x=>[`shoulder.${x}`,`arm_stretch.${x}`,`c_arm_twist_offset.${x}`,`forearm_stretch.${x}`,`forearm_twist.${x}`,`hand.${x}`]);
  const TIP={'spine_01.x':'spine_02.x','spine_02.x':'neck.x','neck.x':'head.x'};
  for(const x of ['l','r'])Object.assign(TIP,{[`thigh_stretch.${x}`]:`leg_stretch.${x}`,[`thigh_twist.${x}`]:`leg_stretch.${x}`,
    [`leg_stretch.${x}`]:`foot.${x}`,[`leg_twist.${x}`]:`foot.${x}`,[`foot.${x}`]:`toes_01.${x}`,[`shoulder.${x}`]:`arm_stretch.${x}`,
    [`arm_stretch.${x}`]:`forearm_stretch.${x}`,[`c_arm_twist_offset.${x}`]:`forearm_stretch.${x}`,[`forearm_stretch.${x}`]:`hand.${x}`,
    [`forearm_twist.${x}`]:`hand.${x}`,[`hand.${x}`]:`c_middle1_base.${x}`});
  const SRC=k=>k.replace('thigh_twist','thigh_stretch').replace('leg_twist','leg_stretch').replace('c_arm_twist_offset','arm_stretch').replace('forearm_twist','forearm_stretch');
  function sample(clip,time) {
    const F=clip.frames,n=F.length,f=(time*clip.fps)%n,i=Math.floor(f),j=(i+1)%n,u=f-i;
    return {d:k=>{const a=F[i].d[k],b=F[j].d[k];return new T.Vector3(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);},
      lat:new T.Vector3(...F[i].lat).lerp(new T.Vector3(...F[j].lat),u),hip:F[i].hip+(F[j].hip-F[i].hip)*u};
  }
  function mix(a,b,w){if(w<=0)return a;if(w>=1)return b;return {d:k=>a.d(k).lerp(b.d(k),w).normalize(),lat:a.lat.clone().lerp(b.lat,w),hip:a.hip+(b.hip-a.hip)*w};}
  const turn=v=>new T.Vector3(v.x*cos(yaw)+v.z*sin(yaw),v.y,-v.x*sin(yaw)+v.z*cos(yaw));
  function body(fr,arms) {
    // Pelvis: turn about the vertical to the recorded hip line.
    const R=bones['root.x'];
    _q.setFromAxisAngle(new T.Vector3(0,1,0),atan2(-fr.lat.z,fr.lat.x));
    R.getWorldQuaternion(_q2);const w=_q.multiply(_q2);R.parent.getWorldQuaternion(_q2).invert();R.quaternion.copy(_q2.multiply(w));R.updateMatrixWorld(true);
    // Every other bone: the rotation the CMU bone made away from its own rest, applied to the farmer's rest.
    for(const k of arms?ORDER.concat(ARMS):ORDER){
      const b=bones[k],t=bones[TIP[k]],src=SRC(k);if(!b||!t||!fRest[k])continue;
      _q.setFromUnitVectors(new T.Vector3(...moves.walk.rest[src]),fr.d(src).normalize());
      aimBone(b,head(t,new T.Vector3()),turn(fRest[k].clone().applyQuaternion(_q)));
    }
  }
  // Close a hand around the gun: point the fingers along `along`, turn the palm toward `centre`, curl.
  function grip(x,along,centre,curl) {
    const h=bones[`hand.${x}`],t=bones[`c_middle1_base.${x}`];if(!h||!t)return;
    aimBone(h,head(t,new T.Vector3()),along);
    const hp=head(h,new T.Vector3()),axis=along.clone().normalize();
    const cur=palm[x].clone().applyQuaternion(h.getWorldQuaternion(new T.Quaternion()));
    const want=centre.clone().sub(hp);want.addScaledVector(axis,-want.dot(axis)).normalize();
    cur.addScaledVector(axis,-cur.dot(axis)).normalize();
    _q.setFromUnitVectors(cur,want);h.getWorldQuaternion(_q2);const w=_q.multiply(_q2);h.parent.getWorldQuaternion(_q2).invert();h.quaternion.copy(_q2.multiply(w));h.updateMatrixWorld(true);
    const n=palm[x].clone().applyQuaternion(h.getWorldQuaternion(new T.Quaternion()));
    const bend=(b,a)=>{if(!b)return;const dirB=head(b.children.find(c=>c.isBone)??b,new T.Vector3()).sub(head(b,new T.Vector3()));
      const ax=new T.Vector3().crossVectors(dirB.lengthSq()>1e-8?dirB.normalize():axis,n).normalize();
      _q.setFromAxisAngle(ax,-a);b.getWorldQuaternion(_q2);const w2=_q.multiply(_q2);b.parent.getWorldQuaternion(_q2).invert();b.quaternion.copy(_q2.multiply(w2));b.updateMatrixWorld(true);};
    for(const f of ['index','middle','ring','pinky']){bend(bones[`${f}1.${x}`],1.05*curl);bend(bones[`c_${f}2.${x}`],1.25*curl);bend(bones[`c_${f}3.${x}`],.8*curl);}
    bend(bones[`thumb1.${x}`],.35*curl);bend(bones[`c_thumb2.${x}`],.6*curl);
  }
  // Gun pose: 0 = carried across the body, 1 = shouldered and aimed at aimAt. walking: 0..1 blend to the walk.
  function pose(dt,shoulder,walking) {
    for(const [b,q] of rest){b.quaternion.copy(q);b.position.copy(rest.positions.get(b));}
    root.position.copy(pos);root.rotation.y=yaw;
    root.updateMatrixWorld(true);
    clock+=dt;
    const fr=mix(sample(moves.idle,clock),sample(moves.walk,walked/(moves.walk.stride*legLen)*moves.walk.frames.length/moves.walk.fps),walking);
    body(fr,true);
    root.position.y=max(ground(pos.x,pos.z),LANDING)+(fr.hip-moves.idle.stand)*legLen;
    root.updateMatrixWorld(true);
    const fwd=new T.Vector3(sin(yaw),0,cos(yaw)),right=new T.Vector3(-cos(yaw),0,sin(yaw));
    // A little lean into the shouldered gun; head toward whatever he's watching.
    const sp=bones['spine_02.x'],nk=bones['neck.x'],hd=bones['head.x'];
    if(shoulder>0){const R=bones['root.x'];_q.setFromAxisAngle(new T.Vector3(0,1,0),-.35*shoulder);R.getWorldQuaternion(_q2);const w=_q.multiply(_q2);R.parent.getWorldQuaternion(_q2).invert();R.quaternion.copy(_q2.multiply(w));R.updateMatrixWorld(true);}
    if(shoulder>0)aimBone(sp,head(nk,new T.Vector3()),head(nk,new T.Vector3()).sub(head(sp,new T.Vector3())).normalize().addScaledVector(fwd,.15*shoulder));
    const eye=head(nk,new T.Vector3()),to=look.clone().sub(eye);to.y=0;
    if(to.lengthSq()>.01)aimBone(nk,head(hd,new T.Vector3()),head(hd,new T.Vector3()).sub(eye).normalize().addScaledVector(to.normalize(),.15));
    // Gun. Carried (shoulder 0): hanging from the right hand, muzzle down and ahead, both arms from the mocap.
    // Shouldered (1): butt in the right shoulder pocket, aimed at aimAt; both hands go onto the gun by IK.
    const chest=head(sp,new T.Vector3());
    const len=gun.userData.length,GRIP=.3;
    const handR=head(bones['hand.r'],new T.Vector3()),handL=head(bones['hand.l'],new T.Vector3());
    // The pocket: just inside and below the right shoulder joint.
    const pocket=head(bones['arm_stretch.r'],new T.Vector3()).addScaledVector(right,-.06).addScaledVector(fwd,.07).add(new T.Vector3(0,-.06,0));
    const carryDir=fwd.clone().multiplyScalar(.75).add(new T.Vector3(0,-.62,0)).addScaledVector(right,-.12).normalize();
    const aimDir=aimAt.clone().sub(pocket).normalize();
    const dir=carryDir.clone().lerp(aimDir,shoulder).normalize();
    const carryButt=handR.clone().addScaledVector(carryDir,-GRIP).add(new T.Vector3(0,-.03,0));
    const butt=carryButt.lerp(pocket,shoulder);
    gun.position.copy(butt);gun.position.sub(root.position);gun.position.applyAxisAngle(new T.Vector3(0,1,0),-yaw);
    const m=new T.Matrix4().lookAt(new T.Vector3(),dir,new T.Vector3(0,1,0));
    gun.quaternion.setFromRotationMatrix(m).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-yaw));
    gun.rotateY(PI);
    gun.updateMatrixWorld(true);
    const gunUp=new T.Vector3(0,1,0).transformDirection(gun.matrixWorld),gunSide=new T.Vector3().crossVectors(dir,gunUp).normalize();
    const gripAt=butt.clone().addScaledVector(dir,GRIP).addScaledVector(gunUp,-.035);
    const foreAt=butt.clone().addScaledVector(dir,.44*len).addScaledVector(gunUp,-.05);
    const elbowOut=v=>chest.clone().addScaledVector(right,v).add(new T.Vector3(0,-.6,0));
    if(shoulder>.001) {
      ik('r',handR.clone().lerp(gripAt,shoulder),elbowOut(.7));
      ik('l',handL.clone().lerp(foreAt,shoulder),elbowOut(-.5).addScaledVector(fwd,.25));
    }
    grip('r',dir.clone().multiplyScalar(.3).addScaledVector(gunUp,-1),butt.clone().addScaledVector(dir,GRIP),1);
    if(shoulder>.3)grip('l',gunSide.clone().multiplyScalar(-1).addScaledVector(dir,.35).addScaledVector(gunUp,-.4),butt.clone().addScaledVector(dir,.44*len),shoulder);
  }

  // ── behaviour ───────────────────────────────────────────────────────────
  // Walk speed that keeps the recorded feet planted: one stride per cycle.
  const pace=()=>moves.walk.stride*legLen*moves.walk.fps/moves.walk.frames.length;
  let near=0,voiceTry=0,round=null,stop=0,rest4=0;   // round: millyard.js ROUND, while mission 2 has him outside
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
      const step=min(pace()*dt,pos.distanceTo(DOOR));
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
  return {update,get state(){return state;},get at(){return {x:pos.x,z:pos.z,yaw};},
    // Mission 2: walk the yard, or go back in (null). caught: he has seen the horse, and it goes the way it always goes.
    patrol(path){round=path;if(path && (state==='back' || state==='watch'))state='inside';if(path){plan=null;cool=20;}},
    caught(){if(state!=='round')return;state='stare';t=1.4;grudge=0;lineFor('loiter');},get grudge(){return grudge;},set grudge(v){grudge=v;},
    trigger(kind='loiter'){forced=true;forceSalt=kind==='salt';plan=kind==='salt'?'loiter':kind;cool=0;grudge=max(grudge,kind==='salt'?3:1.6);},get root(){return root;},get rig(){return rig;},get bones(){return bones;},get plan(){return plan;}};
}
