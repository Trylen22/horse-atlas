// A length of green drain standing in a dip behind Orchard Hill, where nobody ordered one. He fits, just about. At the
// other end is a flat valley (flat.js, fetched when he first comes near), and he comes back up where he went down.
// Not a mission. What he found down there is in story2.moments.pipe, and the ribbon he wins stays on him.
import * as T from 'three';
import {ground,solid,trails} from './valley.js';
import {story2} from './story.js';
import {saveStory} from './world.js';

const {hypot,atan2,min,max,PI,sin,cos,abs}=Math;
export const PIPE=[884,-284],SLIP=[907,-391];
const HIGH=1.72,WIDE=1.02,BACK=3.2;             // rim over the grass, outside radius, how far off he takes his jump
const ramp=(a,b,x)=>{const k=min(1,max(0,(x-a)/(b-a)));return k*k*(3-2*k);};

// While he is going in, down there or coming out, no key reaches the valley. This has to be listening before anything else is.
let hands=null;
addEventListener('keydown',e=>{if(!hands)return;e.stopImmediatePropagation();hands(e,true);},true);
addEventListener('keyup',e=>hands?.(e,false),true);

function drain() {
  const g=new T.Group(),green=new T.MeshStandardMaterial({color:0x2f9a58,roughness:.42,metalness:.15}),dark=new T.MeshStandardMaterial({color:0x174a2d,roughness:.9,side:T.BackSide}),bolt=new T.MeshStandardMaterial({color:0xb9a878,roughness:.5,metalness:.4});
  const out=[];for(let y=-.6;y<HIGH-.3;y+=.045)out.push(new T.Vector2(WIDE-.09+.035*sin(y*2*PI/.2),y));
  out.push(...[[WIDE-.08,HIGH-.3],[WIDE+.06,HIGH-.29],[WIDE+.075,HIGH-.27],[WIDE+.075,HIGH-.03],[WIDE+.05,HIGH],[WIDE-.13,HIGH],[WIDE-.15,HIGH-.02]].map(v=>new T.Vector2(...v)));
  const add=(geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o;};
  add(new T.LatheGeometry(out,40),green);
  add(new T.CylinderGeometry(WIDE-.15,WIDE-.15,1.1,32,1,true),dark,0,HIGH-.55).castShadow=false;
  const hole=add(new T.CircleGeometry(WIDE-.14,32),new T.MeshBasicMaterial({color:0x040806}),0,HIGH-.62);hole.rotation.x=-PI/2;hole.castShadow=false;
  const heads=new T.InstancedMesh(new T.CylinderGeometry(.035,.035,.03,6),bolt,12),o=new T.Object3D();
  for(let i=0;i<12;i++){const a=i/12*2*PI;o.position.set(cos(a)*(WIDE+.08),HIGH-.15,sin(a)*(WIDE+.08));o.rotation.set(0,-a,PI/2);o.updateMatrix();heads.setMatrixAt(i,o.matrix);}g.add(heads);
  // Long grass round the foot of it: it has been here longer than the note says.
  const blade=new T.InstancedMesh(new T.ConeGeometry(.02,1,3).translate(0,.5,0),new T.MeshLambertMaterial({color:0x7d9440}),90);
  for(let i=0;i<90;i++){const a=i*2.4,r=WIDE-.02+.28*((i*.618)%1);o.position.set(cos(a)*r,ground(PIPE[0]+cos(a)*r,PIPE[1]+sin(a)*r)-ground(...PIPE)-.03,sin(a)*r);o.rotation.set(.32*sin(i*7),0,.32*cos(i*5));o.scale.set(1,.2+.34*((i*.37)%1),1);o.updateMatrix();blade.setMatrixAt(i,o.matrix);}g.add(blade);
  return g;
}
// The hint: a note from whoever delivered it, on a stake by the orchard road.
function note(x,z) {
  const g=new T.Group(),wood=new T.MeshLambertMaterial({color:0x7a5840}),c=document.createElement('canvas');c.width=512;c.height=352;const p=c.getContext('2d');
  p.fillStyle='#f6f1e2';p.fillRect(0,0,512,352);p.fillStyle='#2f6f4a';p.fillRect(0,0,512,70);p.textAlign='center';p.fillStyle='#fff';p.font='bold 40px Arial,sans-serif';p.fillText('SORRY WE MISSED YOU',256,50);
  p.fillStyle='#20231f';p.font='bold 38px Arial,sans-serif';p.fillText('1 PIPE (GREEN)',256,132);p.font='31px Arial,sans-serif';p.fillText('Left in the dip, due south.',256,190);p.fillText('Signed for by:',160,262);
  p.lineWidth=13;p.lineCap='round';p.strokeStyle='#4a3a30';p.beginPath();p.ellipse(350,258,34,38,0,.75*PI,2.25*PI);p.stroke();p.lineWidth=2;p.beginPath();p.moveTo(270,312);p.lineTo(440,312);p.stroke();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const add=(geo,m,u,v,w)=>{const o=new T.Mesh(geo,m);o.position.set(u,v,w);o.castShadow=true;g.add(o);return o;};
  add(new T.BoxGeometry(.1,1.7,.1),wood,0,.75,-.05);add(new T.BoxGeometry(1.24,.88,.04),wood,0,1.35,0);
  add(new T.PlaneGeometry(1.16,.8),new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.5}),0,1.35,.026).castShadow=false;
  let best=1e9,to=[x,z+1];for(const path of trails)for(const q of path){const d=hypot(q[0]-x,q[1]-z);if(d<best){best=d;to=q;}}
  g.position.set(x,ground(x,z),z);g.rotation.y=atan2(to[0]-x,to[1]-z);return g;
}
// The ribbon came up as it was down there: in dots.
const ROSETTE=['...bbb...','.bBBBBBb.','.BByyyBB.','bByyYyyBb','bByYYYyBb','bByyYyyBb','.BByyyBB.','.bBBBBBb.','..bbbbb..','..BB.BB..','..BB.BB..','.BBb.bBB.','.BB...BB.','.Bb...bB.'];
function rosette(gold) {
  const cells=[];ROSETTE.forEach((r,y)=>[...r].forEach((c,x)=>{if(c!=='.')cells.push([x-4,4-y,c]);}));
  const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1.5),new T.MeshStandardMaterial({roughness:.6}),cells.length),o=new T.Object3D(),col=new T.Color();
  const tint={b:0x2f62b8,B:gold?0xffc93a:0x3d7ae0,y:0xffe9a0,Y:0xffc93a};
  cells.forEach(([x,y,c],i)=>{o.position.set(x,y,'yY'.includes(c)?.5:0);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,col.set(tint[c]));});
  m.castShadow=true;m.scale.setScalar(.026);const g=new T.Group();g.add(m);return g;
}

export function pipe({scene,camera,canvas,film,dog,horse,sound,say,busy,talking,quests,seen,audio,place,gait}) {
  const s=horse.state,B=horse.B,[X,Z]=PIPE,Y=ground(X,Z),far=(x,z)=>hypot(s.x-x,s.z-z);
  const works=drain();works.position.set(X,Y,Z);works.visible=false;scene.add(works);solid(works,0,0,2*WIDE-.06,2*WIDE-.06,HIGH);
  const slip=note(...SLIP);slip.visible=false;scene.add(slip);solid(slip,0,0,.7,.7,1.8);
  const once=k=>{if(seen[k])return false;seen[k]=1;saveStory();return true;};

  // ── the button, the same as the one that answers the phone ──
  const act=document.createElement('button');act.id='pipeIn';act.hidden=true;act.innerHTML='Climb in <kbd>Enter</kbd>';film.host.append(act);
  const css=document.createElement('style');css.textContent=`#pipeIn{position:absolute;z-index:4;transform:translate(-50%,-100%);min-height:44px;padding:8px 18px;border-radius:24px;background:#ffd98a;color:#14171a;font:600 17px system-ui,sans-serif;box-shadow:0 3px 14px #0007}#pipeIn kbd{margin-left:6px;font-size:10px;opacity:.65}#pipeIn[hidden]{display:none}#view:is(.scene,.closeup) #pipeIn{opacity:0;pointer-events:none}@media (hover:none){#pipeIn kbd{display:none}}
    #pipeHole{position:fixed;left:50%;top:50%;width:0;height:0;z-index:2147482000;border-radius:50%;box-shadow:0 0 0 300vmax #0b1020;transform:translate(-50%,-50%);pointer-events:none}#pipeHole[hidden]{display:none}`;document.head.append(css);
  const hole=document.createElement('div');hole.id='pipeHole';hole.hidden=true;document.body.append(hole);
  const shut=k=>{hole.hidden=k>=1;const w=k*k*1.25*hypot(innerWidth,innerHeight);hole.style.width=hole.style.height=w+'px';};
  const free=()=>!trip && !quests.cur && !quests.busy && !story2.ending && story2.mare.where!=='following' && !dog.active && !busy() && !film.active && !s.flight && !s.swim;
  const can=()=>free() && far(X,Z)<5.2 && abs(s.v)<4;
  const at=new T.Vector3();
  function button() {
    const near=can();if(act.hidden===near)act.hidden=!near;if(!near)return;
    at.set(X,Y+HIGH+1.1,Z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight,o=canvas.getBoundingClientRect(),q=document.getElementById('goal')?.getBoundingClientRect(),half=act.offsetWidth/2+10;
    if(at.z>1){at.x=0;at.y=.2;}
    const x=min(w-half,max(half,(at.x+1)*w/2));let y=min(h-190,max(196,(1-at.y)*h/2));
    if(q?.width && x-half<q.right-o.left+6 && y-act.offsetHeight<q.bottom-o.top+8)y=q.bottom-o.top+12+act.offsetHeight;
    const b=document.getElementById('aside'),r=b && !b.hidden?b.getBoundingClientRect():null;                // and not on top of what the dog is saying
    if(r?.width && x+half>r.left-o.left && x-half<r.right-o.left && y>r.top-o.top-8 && y-act.offsetHeight<r.bottom-o.top+8){const low=r.bottom-o.top+10+act.offsetHeight;y=low<h-120?low:r.top-o.top-10;}
    act.style.left=x+'px';act.style.top=y+'px';
  }
  let touch=false;act.addEventListener('pointerdown',e=>{touch=e.pointerType==='touch';});act.onclick=()=>{if(can())enter();};
  addEventListener('keydown',e=>{if(e.key==='Enter' && !e.repeat && !act.hidden && can() && !e.target.closest?.('button,input,[contenteditable]')){touch=false;e.preventDefault();e.stopImmediatePropagation();enter();}},true);

  // ── in and out ──
  let trip=null,game=null,level=null;const fetchIt=()=>level??=import('./flat.js').catch(e=>{console.error(e);level=null;return null;});
  const turn=new T.Quaternion(),tip=new T.Quaternion(),UP=new T.Vector3(0,1,0),ACROSS=new T.Vector3(0,0,1),ALONG=new T.Vector3(1,0,0),mid=new T.Vector3();
  // He is put where his middle is wanted: d metres short of the pipe's own middle, h over the grass, nose up by a, rolled by r.
  const BODY=1.16;
  function body(d,h,a,r=0,yaw=trip.yaw) {
    turn.setFromAxisAngle(UP,yaw).multiply(tip.setFromAxisAngle(ACROSS,a)).multiply(tip.setFromAxisAngle(ALONG,r));mid.set(0,BODY,0).applyQuaternion(turn);
    horse.group.quaternion.copy(turn);horse.group.position.set(X-cos(trip.yaw)*d-mid.x,Y+h-mid.y,Z+sin(trip.yaw)*d-mid.z);horse.group.updateMatrixWorld(true);
  }
  const reach=k=>{for(const q of ['R','L']){B['scap'+q].rotation.z+=.35*k;B['hum'+q].rotation.z+=1.15*k;B['rad'+q].rotation.z-=.25*k;}};
  const tuck=k=>{B.neck1.rotation.z-=.62*k;B.neck2.rotation.z-=.3*k;B.neck3.rotation.z-=.12*k;B.head.rotation.z+=.35*k;};   // or his head would hang down the outside
  const kick=(k,t)=>{for(const [q,u] of [['R',0],['L',PI]]){B['fem'+q].rotation.z-=k*(.75+.35*sin(t*15+u));B['tib'+q].rotation.z+=k*(.5+.5*sin(t*15+u+.9));}};
  function watch() {                                             // side on to the jump, from whichever side the ground lets him be seen
    const f=max(1,1.2/camera.aspect),r=7.7*f,see=a=>{let m=0;for(let k=.35;k<=1;k+=.1)m=max(m,ground(X+cos(a)*r*k,Z-sin(a)*r*k)-Y);return m;};
    const a=[1.45,-1.45,1.1,-1.1,1.9,-1.9].map(q=>trip.yaw+PI+q).sort((p,q)=>see(p)-see(q))[0];
    const from=(k,t)=>{const x=X+cos(a+t)*r*k,z=Z-sin(a+t)*r*k;return new T.Vector3(x,max(ground(x,z)+.6,Y+1.7),z);};
    const cx=X-cos(trip.yaw)*.9,cz=Z+sin(trip.yaw)*.9;
    film.play({from:{pos:from(1,0),look:new T.Vector3(cx,Y+2.15,cz),fov:44},to:{pos:from(.86,.12),look:new T.Vector3(X,Y+2.1,Z),fov:42},secs:4.6});film.shot.hold=true;
  }
  function enter() {
    const yaw=atan2(-(Z-s.z),X-s.x);
    trip={mode:'in',t:0,yaw,x:X-cos(yaw)*BACK,z:Z+sin(yaw)*BACK,dog:[dog.state.x,dog.state.z,dog.state.yaw],did:{}};
    act.hidden=true;hands=e=>{if(!e.ctrlKey && !e.metaKey)e.preventDefault();};fetchIt();gait(0);place(trip.x,trip.z,yaw);film.letterbox(true);watch();
  }
  const cue=(k,f)=>{if(!trip.did[k]){trip.did[k]=1;f();}};
  function creak(f,to,len,vol) {                                 // a wet hoof on a painted drain
    const a=audio();if(!a.ctx || !a.on)return;const t=a.ctx.currentTime,o=a.ctx.createOscillator(),g=a.ctx.createGain(),b=a.ctx.createBiquadFilter();
    o.type='sawtooth';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+len);b.type='bandpass';b.frequency.value=f*2.2;b.Q.value=5;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(b).connect(g).connect(a.out);o.start(t);o.stop(t+len+.02);
  }
  function breathOver(vol) {                                     // the wind across the top of it
    const a=audio();if(!a.ctx || !a.on)return;const t=a.ctx.currentTime;
    for(const [f,v] of [[98,1],[196.6,.32],[295,.1]]){const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.frequency.setValueAtTime(f*.985,t);o.frequency.linearRampToValueAtTime(f,t+.8);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol*v,t+.9);g.gain.setValueAtTime(vol*v,t+1.4);g.gain.linearRampToValueAtTime(.0001,t+2.7);o.connect(g).connect(a.out);o.start(t);o.stop(t+2.8);}
  }
  const still=()=>{s.v=0;s.gait=0;s.steer=0;s.x=trip.x;s.z=trip.z;s.yaw=trip.face??trip.yaw;};
  function going(dt) {
    const t=trip.t+=dt;still();
    if(trip.mode==='in') {
      const j=min(1,max(0,(t-.55)/.85)),rim=HIGH+1.12;
      if(t<.55){const k=ramp(0,.4,t)*(1-ramp(.42,.55,t));body(BACK,BODY-.14*k,-.05*k+.2*ramp(.4,.55,t));}
      else if(j<1){const e=j;body(BACK*(1-e),BODY+(rim-BODY)*e+1.35*4*e*(1-e)*.62,.2+.5*sin(min(1,e*2)*PI/2)-1.98*ramp(.3,1,e));reach(ramp(0,.5,j));tuck(ramp(.35,.95,j));kick(.4*ramp(.2,.6,j),0);cue('up',()=>{sound('grunt',.4);sound('hoof_a',.5,.9);});}
      else if(t<1.62){const k=ramp(1.4,1.62,t);body(.12*k,rim-.5*k,-1.28-.1*k);reach(1);tuck(1);kick(.4,0);if(k>.8)cue('stop',()=>{sound('thud_a',.6,1.2);creak(210,120,.35,.16);});}
      else if(t<2.75){const u=t-1.62,w=sin(u*15)*(1-.25*u);body(.12+.03*w,rim-.5-.16*u,-1.38+.05*w,.13*w);reach(1);tuck(1);kick(1,u);cue('a',()=>creak(300,420,.22,.14));if(u>.36)cue('b',()=>creak(270,450,.22,.14));if(u>.72)cue('c',()=>{creak(330,240,.3,.15);sound('snort',.35);});}
      else {const k=min(1,(t-2.75)/.32);body(.12,rim-.68-3.1*k*k,-1.4,0);reach(1);tuck(1);kick(1-k,2);cue('pop',()=>{creak(160,520,.12,.2);sound('thud_b',.5,.7);});}
      const c=(t-3.05)/.6;if(c>0){shut(max(0,1-c));if(c>1.05)down();}
    } else if(trip.mode==='wait') {body(0,-2,-1.4);
    } else {                                                     // back up, tail last, and down beside it facing away
      const u=t-.35,j=min(1,max(0,u/1.05));shut(min(1,t/.6));
      if(j<1){const e=1-(1-j)*(1-j)*.55-.45*(1-j),h=-1.6*(1-j)+BODY*j+4.4*4*j*(1-j)*.72;body(-(BACK)*ramp(.3,1,j)*-1,h,1.35*(1-ramp(.28,.92,j))-.12*sin(ramp(.6,1,j)*PI),0,trip.face);reach(.5*(1-j));kick(.5*sin(j*PI),0);if(u>0)cue('out',()=>{creak(180,560,.16,.2);sound('thud_b',.5,.8);});}
      else {const k=u-1.05,b=.13*Math.exp(-6*k)*abs(sin(k*9+1.2));body(BACK,BODY-b,-.12*Math.exp(-7*k),0,trip.face);cue('land',()=>{sound('land',.8);sound('hoof_a',.7);});if(k>.18)cue('land2',()=>{sound('hoof_b',.6);sound('snort',.4);});if(k>.9)back();}
    }
  }
  async function down() {
    trip.mode='wait';shut(0);
    const F=await fetchIt();if(!F)return up(null);
    const p=seen.pipe??={},music=()=>document.getElementById('music')?.classList.contains('on')??true;
    document.activeElement?.blur?.();
    try {game=F.play({audio,music,best:p,touch});} catch(e) {console.error(e);game=null;return up(null);}
    hands=game.key;const r=await game.promise;game=null;hands=e=>{if(!e.ctrlKey && !e.metaKey)e.preventDefault();};
    p.shoes=r.shoes;p.carrots=max(p.carrots??0,r.carrots);p.total=r.total;p.been=(p.been??0)+1;
    if(r.won){p.won=(p.won??0)+1;if(!p.time || r.clock<p.time)p.time=+r.clock.toFixed(1);if(!(p.falls<=r.falls))p.falls=r.falls;}
    saveStory();up(r);
  }
  function up(r) {
    Object.assign(trip,{mode:'out',t:0,did:{},face:trip.yaw+PI,won:!!r?.won});place(trip.x,trip.z,trip.face);dress();
    const [x,z,a]=trip.dog;if(!dog.active && dog.ready)dog.jump(x,z,a);
    watch();shut(0);
  }
  function back() {
    const won=trip.won;s.yaw=s.headF=trip.face;film.end();film.letterbox(false);hole.hidden=true;hands=null;trip=null;
    if(won && once('pipeWolf')){say('The dog','It says Best Wolf.',null,1.2);say('The dog','I’m the one who’s part wolf.',null,.7);}
  }

  // ── the ribbon ──
  let ribbon=null,kind='';
  function dress() {
    const p=seen.pipe,k=p?.won?(p.shoes?.length>3?'gold':'blue'):'';if(k===kind)return;
    kind=k;ribbon?.removeFromParent();ribbon=null;if(!k)return;
    ribbon=rosette(k==='gold');ribbon.userData.dressing=true;B.neck1.add(ribbon);ribbon.position.set(...RIBBON.at);ribbon.rotation.set(...RIBBON.turn);
  }
  const RIBBON={at:[.1,-.02,.19],turn:[0,0,0]};

  let moan=4,tick=0;
  function update(dt) {
    if(trip)return going(dt);
    const d=far(X,Z);works.visible=d<420;slip.visible=far(...SLIP)<260;
    if((tick-=dt)<0){tick=.5;dress();}
    if(d>140){act.hidden=true;return;}
    if(d<45)fetchIt();
    button();
    if(!free())return;
    if((moan-=dt)<0){moan=7+5*Math.random();if(d>7)breathOver(.17*(1-d/150)**1.5);}
    if(d<13 && !seen.pipeSeen && dog.ready && !talking() && hypot(dog.state.x-s.x,dog.state.z-s.z)<20 && once('pipeSeen'))say('The dog','That’s a hole with sides.',null,.3);
  }
  dress();
  return {update,enter,works,slip,PIPE,SLIP,BACK,RIBBON,dress,get open(){return !!game;},get game(){return game;},get trip(){return trip;},get ribbon(){return ribbon;}};
}
