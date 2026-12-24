// The man in the balloon comes down in the field by the lake, once they have met (wonders.js), and takes the horse and the
// dog up. Left and right turn it, Up is the burner, Down lets the air out, and Land puts them down on the nearest open
// ground. The higher it goes the faster the wind. He thinks everything might be Ohio.
import * as T from 'three';
import * as V from './valley.js';
import {saveStory} from './world.js';
import {story2} from './story.js';

const {hypot,min,max,abs,cos,sin,atan2,exp,PI,random}=Math,clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,k)=>a+(b-a)*k,smooth=k=>{k=clamp(k,0,1);return k*k*(3-2*k);};
const wrap=a=>atan2(sin(a),cos(a)),ground=(x,z)=>max(V.ground(x,z),-1);
export const PAD=[-78,-870];
const seen=story2.moments,HIM='A man in a balloon',CLEAR=17,ball=new T.SphereGeometry(1,14,10);
// what he makes of it all, from above
const SIGHTS={
  mill:['Is that Ohio?','That’s the mill.'],
  lake:['That’s Lake Erie!','It isn’t eerie. It’s full of ducks.'],
  falls:['I think they’ve got a waterfall in Ohio.','Not this one. This one’s ours.'],
  church:['People go to church in Ohio.','People go to church everywhere. It’s where the sandwiches are.'],
  orchard:['Apple trees. Now that’s very Ohio.','He can have the ones I’ve peed on.'],
  ridge:['Ohio’s meant to be flat.','Tell him to go round it. Tell him now.'],
  homestead:['Nobody home. I get that a lot.','There are owls. They don’t come to the door.'],
  pump:['Cows! They’ve got cows in Ohio.','Don’t wave. They’ll want to know what we know.'],
  mine:['There’s a hole in that hill.','That’s the mine. We looked. It’s dark all the way down.'],
  forest:['That’s a lot of trees.','I’ve done most of them.'],
};

// Him: a shirt, a face, a hat, one arm up.
export function aeronaut() {
  const man=new T.Group(),mat=color=>new T.MeshLambertMaterial({color}),part=(geo,c,x,y,z,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(geo,mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);man.add(o);return o;};
  part(ball,0x3f6b8a,0,.62,0,.24,.36,.2);part(ball,0xd9a983,0,1.1,0,.14,.17,.14);part(new T.CylinderGeometry(.13,.15,.13,12),0x54422e,0,1.26,0);part(new T.CylinderGeometry(.24,.24,.025,14),0x54422e,0,1.2,0);
  const arm=new T.Group();arm.position.set(.05,.82,.2);const up=new T.Mesh(new T.CylinderGeometry(.05,.05,.55,7),mat(0x3f6b8a));up.position.y=.27;const hand=new T.Mesh(ball,mat(0xd9a983));hand.scale.setScalar(.065);hand.position.y=.58;arm.add(up,hand);man.add(arm);
  return {man,arm};
}

function build() {
  const g=new T.Group(),skin=[0xc8402f,0xf0e3c4].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide,emissive:color,emissiveIntensity:0}));
  const wood=new T.MeshLambertMaterial({color:0xc08a52,emissive:0x2a1a0c}),dark=new T.MeshLambertMaterial({color:0x8a6038,emissive:0x1c1008}),line=new T.MeshLambertMaterial({color:0x3b3128});
  // ten gores and a bulge in each, so that it looks full of air
  const prof=[[1.75,4.9],[2.9,6.1],[4.6,8.1],[6.4,10.9],[7.6,14],[7.9,16.4],[7.3,18.9],[5.6,21],[3.2,22.4],[.05,22.9]].map(p=>new T.Vector2(...p));
  for(let i=0;i<10;i++) {
    const geo=new T.LatheGeometry(new T.SplineCurve(prof).getPoints(18),5,i*PI/5,PI/5),p=geo.attributes.position;
    for(let j=0;j<p.count;j++){const a=atan2(p.getX(j),p.getZ(j)),k=1+.045*abs(sin((a-i*PI/5)*5));p.setX(j,p.getX(j)*k);p.setZ(j,p.getZ(j)*k);}
    geo.computeVertexNormals();g.add(new T.Mesh(geo,skin[i%2]));
  }
  const car=new T.Group();g.add(car);
  const box=(x,y,z,a,b,c,m=wood)=>{const o=new T.Mesh(new T.BoxGeometry(a,b,c),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;car.add(o);return o;};
  box(0,.05,0,3.5,.1,2.2,dark);
  for(const q of [-1,1]){box(0,.55,q*1.07,3.5,.95,.08);box(q*1.72,.55,0,.08,.95,2.2);box(0,1.05,q*1.07,3.66,.13,.2,dark);box(q*1.72,1.05,0,.2,.13,2.3,dark);}
  for(const q of [-1,1])for(let i=0;i<9;i++){box(-1.6+i*.4,.55,q*1.12,.045,.95,.03,dark);if(i<5)box(q*1.77,.55,-.8+i*.4,.03,.95,.045,dark);}
  for(let i=0;i<7;i++){const a=box(-1.45+i*.5,.42,(i%2?1:-1)*1.24,.24,.42,.2,new T.MeshLambertMaterial({color:0xb9a27a}));a.rotation.z=.1*sin(i*2.3);}      // sandbags
  box(1.15,.33,.55,.75,.5,.75,dark);                                        // the dog's box, to see over
  const rope=(a,b,r=.028)=>{const d=new T.Vector3().subVectors(b,a),o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),5),line);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());g.add(o);};
  for(const a of [-1,1])for(const b of [-1,1]){rope(new T.Vector3(a*1.7,1.05,b*1.05),new T.Vector3(a*.42,3.5,b*.42));rope(new T.Vector3(a*.42,3.5,b*.42),new T.Vector3(a*1.25,4.95,b*1.25));}
  const ring=new T.Mesh(new T.TorusGeometry(.6,.05,6,20),line);ring.rotation.x=PI/2;ring.position.y=3.5;g.add(ring);
  const can=new T.Mesh(new T.CylinderGeometry(.16,.22,.34,10),new T.MeshLambertMaterial({color:0x8d8f92}));can.position.y=3.62;g.add(can);
  const flame=new T.Group();flame.position.y=3.8;for(const [r,h,c,o] of [[.3,2,0xff8a2a,.55],[.17,1.35,0xffe08a,.95]]){const f=new T.Mesh(new T.ConeGeometry(r,h,10,1,true),new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));f.position.y=h/2;flame.add(f);}g.add(flame);
  const {man,arm}=aeronaut();man.position.set(-1.2,.12,.62);man.scale.setScalar(1.15);g.add(man);
  const legs=new T.Mesh(new T.CylinderGeometry(.13,.11,.42,9),new T.MeshLambertMaterial({color:0x4a4438}));legs.position.y=.2;man.add(legs);
  return {g,skin,flame,man,arm};
}

export function loft({scene,camera,canvas,film,horse,dog,quests,fun,show,sites,woods,daylight,audio,sound,secondary,gait,place,view,chase,quiet}) {
  const s=horse.state,b={x:PAD[0],z:PAD[1],y:0,yaw:.5,rate:0,v:0,vy:0,roll:0,pitch:0,burn:0};
  const it=build();it.g.visible=false;scene.add(it.g);
  let mode='away',moving=false,own=[0,0],spot=null,owner=null,t=0,aloft=0,clock=0,quietT=0,last=99,check=0,told=0,greet=false,geese=null,honked=0,edge=0;
  const once=k=>{if(seen[k])return false;seen[k]=1;saveStory();return true;};
  const pause=secs=>new Promise(r=>setTimeout(r,secs*1000)),near=()=>hypot(b.x-s.x,b.z-s.z);
  const him=v=>v.set(b.x-1.2*cos(b.yaw)+.62*sin(b.yaw),b.y+2.2,b.z+1.2*sin(b.yaw)+.62*cos(b.yaw));

  // ── the controls: they take the place of the gait bar ──
  const ask=document.createElement('button');ask.id='loft';ask.className='act';ask.hidden=true;ask.innerHTML='Go up in the balloon <kbd>Enter</kbd>';film.host.append(ask);
  const bar=document.createElement('div');bar.id='loftBar';bar.hidden=true;bar.setAttribute('role','group');bar.setAttribute('aria-label','Balloon');
  bar.innerHTML='<button data-b="down">Down</button><button data-b="land" disabled>Land</button><button data-b="up">Up</button>';film.host.append(bar);
  const [bDown,bLand,bUp]=bar.children,held={up:false,down:false},keys={up:false,down:false};
  for(const [el,k] of [[bUp,'up'],[bDown,'down']]) {
    el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();held[k]=true;try{el.setPointerCapture(e.pointerId);}catch{}});
    for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,()=>{held[k]=false;});
    el.addEventListener('contextmenu',e=>e.preventDefault());
  }
  const KEY={KeyW:'up',ArrowUp:'up',Space:'up',KeyS:'down',ArrowDown:'down'};
  const typing=e=>e.target.closest?.('input,textarea,[contenteditable]');
  addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || typing(e))return;
    if(e.key==='Enter' && !e.repeat && !e.target.closest?.('button')) {
      if(!ask.hidden){e.preventDefault();e.stopImmediatePropagation();board();}
      else if(mode==='up' && !bLand.disabled){e.preventDefault();e.stopImmediatePropagation();land();}
      return;
    }
    if(mode==='parked' || mode==='away')return;
    const k=KEY[e.code];
    if(k){e.preventDefault();e.stopImmediatePropagation();keys[k]=true;}
    else if(/^Digit[0-9]$/.test(e.code) || ['KeyH','KeyQ','KeyR','KeyT','KeyX','KeyE'].includes(e.code))e.stopImmediatePropagation();       // things a standing horse would do
  },true);
  addEventListener('keyup',e=>{const k=KEY[e.code];if(k)keys[k]=false;},true);
  addEventListener('blur',()=>{keys.up=keys.down=held.up=held.down=false;});
  ask.onclick=e=>{e.stopPropagation();board();};bLand.onclick=e=>{e.stopPropagation();land();};

  // ── the sound of the burner, made here ──
  let roar=null;
  function burner(k) {
    const a=audio();if(!a)return;
    if(!roar) {
      const {ctx,to}=a,len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=random()*2-1;
      const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),w=ctx.createBiquadFilter(),wg=ctx.createGain();n.buffer=buf;n.loop=true;f.type='lowpass';f.frequency.value=620;g.gain.value=0;w.type='bandpass';w.frequency.value=420;w.Q.value=.6;wg.gain.value=0;
      n.connect(f).connect(g).connect(to);n.connect(w).connect(wg).connect(to);n.start();roar={ctx,to,g,f,wg};
    }
    const at=roar.ctx.currentTime,far=mode==='up' || mode==='land'?1:clamp(1-near()/60,0,1);
    roar.g.gain.cancelScheduledValues(at);roar.g.gain.setTargetAtTime(.3*k*far,at,.06);roar.g.gain.setTargetAtTime(0,at+.25,.1);          // and it dies away by itself if the frames stop
    roar.wg.gain.cancelScheduledValues(at);roar.wg.gain.setTargetAtTime(mode==='up'?.035*clamp(b.v/12,0,1):0,at,.5);roar.wg.gain.setTargetAtTime(0,at+.25,.2);
  }
  function honk(v) {
    const a=audio();if(!a)return;
    const {ctx,to}=a,at=ctx.currentTime,o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=330+random()*120;o.type='sawtooth';f.type='bandpass';f.frequency.value=1100;f.Q.value=2.2;
    o.frequency.setValueAtTime(p,at);o.frequency.linearRampToValueAtTime(p*1.45,at+.09);o.frequency.linearRampToValueAtTime(p*1.2,at+.24);g.gain.setValueAtTime(.0008,at);g.gain.exponentialRampToValueAtTime(v,at+.03);g.gain.exponentialRampToValueAtTime(.0008,at+.27);o.connect(f).connect(g).connect(to);o.start(at);o.stop(at+.3);
  }

  // ── its shadow on the ground, which is how you tell how high you are ──
  const shade=(()=>{const geo=new T.PlaneGeometry(1,1,10,10),m=new T.ShaderMaterial({uniforms:{power:{value:0}},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
      vertexShader:'varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;uniform float power;void main(){gl_FragColor=vec4(0.,.01,.03,power*smoothstep(.5,.3,length(q)));}'});
    const o=new T.Mesh(geo,m);o.frustumCulled=false;o.visible=false;o.renderOrder=2;scene.add(o);return o;})();
  function shadow() {
    const k=.42*(1-daylight.night);shade.visible=k>.03 && near()<260;if(!shade.visible)return;
    shade.material.uniforms.power.value=k;const p=shade.geometry.attributes.position;
    for(let j=0;j<=10;j++)for(let i=0;i<=10;i++){const x=b.x+(i/10-.5)*20,z=b.z+(j/10-.5)*20;p.setXYZ(j*11+i,x,ground(x,z)+.09,z);}
    p.needsUpdate=true;
  }

  // ── where it can come down ──
  const box=[];
  function clear(x,z) {
    if(!V.walkable(x,z) || V.wet(x,z) || V.line.near(x,z)<13)return false;
    const y=V.ground(x,z);
    for(let i=0;i<8;i++){const c=cos(i*PI/4),n=sin(i*PI/4);if(abs(V.ground(x+c*3.4,z+n*3.4)-y)>.75 || !V.walkable(x+c*5,z+n*5) || V.wet(x+c*4,z+n*4))return false;for(const r of [2.5,5,7.5])if(woods.blocked(x+c*r,z+n*r))return false;}
    box.length=0;return !V.nearby(x,z,5.5,box).length;
  }
  function below(reach=78) {
    const c=cos(b.yaw),n=sin(b.yaw);
    for(let r=0;r<=reach;r+=9)for(let i=0;i<(r?10:1);i++){const a=(i%2?1:-1)*Math.ceil(i/2)*PI/5,x=b.x+c*r*cos(a)+n*r*sin(a),z=b.z-n*r*cos(a)+c*r*sin(a);if(clear(x,z))return [x,z];}
    return null;
  }
  function harden(on) {
    if(owner){V.release(owner);owner=null;}
    if(!on)return;
    owner=new T.Group();owner.position.set(b.x,0,b.z);const w=3.3*abs(cos(b.yaw))+2.1*abs(sin(b.yaw)),d=3.3*abs(sin(b.yaw))+2.1*abs(cos(b.yaw));V.solid(owner,0,0,w,d,1.15);
  }
  function settle(x,z) {Object.assign(b,{x,z,y:V.ground(x,z)+.05,v:0,vy:0,rate:0,roll:0,pitch:0});harden(true);}

  // ── him, standing in it ──
  const stood=new Map(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3();
  const elsewhere=()=>!!(quests.cur || quests.busy || film.scene || show?.busy || dog.active || story2.mare.where==='following');
  const able=()=>quests.on && !elsewhere() && !quiet() && !horse.motor && !s.crash && !s.fall && !s.flight && !s.swim && !(s.rear>=0) && !horse.idle.id && !s.ridden && !horse.cart?.on && !horse.long?.n && !horse.pm?.on;
  function ride(grp,st) {
    v.set(1.12,.59,.55);it.g.localToWorld(v);grp.position.copy(v);it.g.getWorldQuaternion(grp.quaternion);
    grp.quaternion.multiply(q.setFromEuler(e.set(0,PI/2-.25,0)));Object.assign(st,{x:v.x,z:v.z,yaw:b.yaw+.25,v:0});
  }
  // His whole frame, instead of walking (index.html, A.motor). His feet are where he put them; the rest of him is alive.
  function stand(dt) {
    s.time+=dt;
    if(hypot(s.x-own[0],s.z-own[1])>3){const at=[s.x,s.z,s.yaw],both=!!dog.ride;release();home();stands(at,both);return;}                       // something else has moved him
    if(elsewhere() && !moving){down();return;}
    s.pendingRear=false;s.rear=-1;s.flight=s.crash=s.fall=null;s.swim=s.waterHead=0;s.turnTo=null;s.sliding=s.slidePend=null;s.supY=b.y;if(s.gait)gait(0);
    v.set(-.12,.1,-.42);it.g.localToWorld(v);const R=horse.group;R.position.copy(v);it.g.getWorldQuaternion(R.quaternion);
    own=[s.x=v.x,s.z=v.z];s.yaw=s.headF=b.yaw;s.v=mode==='up' || mode==='land'?4.6:0;s.omega=b.rate;s.bend=0;s.idle=true;s.act=0;s.pitch=0;s.wind=.12;s.windV=null;
    for(const [n,[p,r]] of stood){n.position.copy(p);n.quaternion.copy(r);}
    secondary(horse,dt);
    // he looks over the side, one side and then the other, and up when it roars
    const B=horse.B,side=.75*sin(t*.23)*smooth((abs(sin(t*.23))-.25)*3),dip=.1*abs(side);
    for(const [n,k] of [[B.neck1,.3],[B.neck2,.3],[B.neck3,.25],[B.head,.3]])n.quaternion.multiply(q.setFromEuler(e.set(0,side*k,-dip*k*2+.05*b.burn*k)));
    B.body.position.y+=.008*sin(t*1.3)-.03*clamp(b.vy,-1,1)*.3;
    R.updateMatrixWorld(true);for(const u of horse.hairU){u.uTime.value=s.time;u.uWind.value=s.wind;}
  }

  async function board() {
    if(moving || mode!=='parked' || !able())return;
    moving=true;ask.hidden=true;gait(0);await film.fade(1,.35);
    for(let i=0;i<40 && abs(s.v)>.05;i++)await pause(.05);
    await pause(.3);
    if(able()) {
      harden(false);stood.clear();for(const n of horse.boneList)stood.set(n,[n.position.clone(),n.quaternion.clone()]);
      own=[s.x,s.z];if(near()>1){own=[b.x,b.z];s.x=b.x;s.z=b.z;}horse.motor=stand;mode='up';t=aloft=0;last=99;quietT=0;honked=0;spot=null;b.y=V.ground(b.x,b.z)+.05;b.from=b.y;
      if(dog.ready && !dog.active && !dog.post && !dog.guide){dog.jump(b.x,b.z,b.yaw);dog.ride=ride;}
      s.steer=0;view(true,1);chase().air=1;document.body.classList.add('aloft');bar.hidden=false;
      const a=b.yaw-.95,r=max(1,.8/camera.aspect),cam=k=>()=>{const x=b.x+cos(a)*(8.6-k)*r,z=b.z-sin(a)*(8.6-k)*r;return {pos:new T.Vector3(x,ground(x,z)+1.5,z),look:new T.Vector3(b.x,b.y+1.9+k*.9,b.z),fov:52};};
      film.play({from:cam(0),to:cam(1),secs:6.4,easeIn:.01,easeOut:1.4});sound('board',.4,.8);
    }
    await film.fade(0,.5);moving=false;
    if(mode==='up'){const first=once('aloft');fun.say(HIM,first?'I don’t normally take horses. Shout if you see Ohio.':'Same again? I still think it’s that way.',him,1);if(first)fun.say('The dog','Don’t look down. I looked down.',null,1.6);}
  }
  function release() {
    mode='parked';horse.motor=null;for(const [n,[p,r]] of stood){n.position.copy(p);n.quaternion.copy(r);}
    Object.assign(s,{flight:null,fall:null,crash:null,rear:-1,rearR:0,rearOff:0,pendingRear:false,turnTo:null,turnWait:false,swim:0,v:0,pitch:0,skid:0,sliding:null,slidePend:null,windV:null,idle:true,act:0,omegaF:0,omega:0,dropF:0,dropH:0,accel:0,steer:0});
    if(s.tailS)s.tailS.init=false;
    keys.up=keys.down=held.up=held.down=false;bar.hidden=true;document.body.classList.remove('aloft');chase().air=0;view(false);gait(0);
  }
  // Out beside it, on the side with room.
  function beside() {
    for(const r of [3.3,4.2,5.4])for(const o of [-PI/2,PI/2,-PI/2-.6,PI/2+.6,PI,0]) {
      const a=b.yaw+o,x=b.x+cos(a)*r,z=b.z-sin(a)*r;box.length=0;
      if(V.walkable(x,z) && !woods.blocked(x,z) && !V.nearby(x,z,1,box).length)return [x,z,b.yaw+(o>0?.7:-.7)];
    }
    return [b.x+cos(b.yaw-PI/2)*3.5,b.z-sin(b.yaw-PI/2)*3.5,b.yaw];
  }
  function stands(p,both) {                                    // on his own feet, on the ground, wherever that is
    place(...p);s.supY=V.height(p[0],p[1]);s.supX=p[0];s.supZ=p[1];horse.group.position.set(p[0],s.supY,p[1]);horse.group.rotation.set(0,p[2],0);
    if(both){dog.ride=null;dog.jump(p[0]-cos(p[2])*1.9,p[1]+sin(p[2])*1.9,p[2]);}
  }
  function down() {                                            // straight out, wherever that can be: also for when the story wants him
    if(b.y>V.ground(b.x,b.z)+1){const p=below(160) ?? PAD;settle(...p);}else settle(b.x,b.z);
    const p=beside(),both=!!dog.ride;release();stands(p,both);
    greet=true;saveStory();
  }
  function land() {if(mode==='up' && !moving && (spot=below())){mode='land';bar.hidden=true;fun.line || fun.say(HIM,'Going down. I think. Yes.',him,.1);}}
  async function out() {moving=true;await pause(.9);await film.fade(1,.35);if(horse.motor)down();sound('hoof_a',.5,.9);moving=false;await film.fade(0,.5);}
  function home() {b.yaw=.5;settle(...PAD);if(mode!=='away')mode='parked';}

  // ── geese, once a trip ──
  function flock() {
    const g=new T.Group(),body=new T.MeshLambertMaterial({color:0xa39580}),black=new T.MeshLambertMaterial({color:0x2b2a29}),wing=new T.BufferGeometry();
    wing.setAttribute('position',new T.Float32BufferAttribute([.28,0,0, -.26,0,0, .1,.03,.95, .28,0,0, .1,.03,.95, .24,.02,.8],3));wing.computeVertexNormals();const flat=new T.MeshLambertMaterial({color:0x9a8c78,side:T.DoubleSide});
    for(let i=0;i<7;i++) {
      const o=new T.Group(),k=Math.ceil(i/2),p=(x,y,z,a,c,d,m)=>{const n=new T.Mesh(ball,m);n.position.set(x,y,z);n.scale.set(a,c,d);o.add(n);};
      p(0,0,0,.42,.15,.16,body);p(.5,.05,0,.26,.05,.05,black);p(.76,.08,0,.1,.06,.06,black);o.userData.w=[1,-1].map(d=>{const w=new T.Mesh(wing,flat);w.scale.z=d;o.add(w);return w;});
      o.position.set(-k*1.7,.12*sin(i*3),(i%2?1:-1)*k*1.35);o.userData.p=i*.7;g.add(o);
    }
    scene.add(g);return g;
  }
  function honking(dt) {
    if(!geese) {
      if(honked || aloft<24 || mode!=='up' || fun.line || film.active || b.y-ground(b.x,b.z)<24 || daylight.night>.6)return;
      honked=1;geese={g:flock(),u:-34,w:11.5,yaw:b.yaw,h:0,next:0,t:0};if(once('geese'))fun.say('The dog','Don’t bark at them. They’re working.',null,3.2);
    }
    const o=geese;o.t+=dt;o.u+=dt*(o.u>-4 && o.u<9 && o.t<16?1.3:5.5);                    // they come up from behind, keep them company a little, and go
    if(o.t>14){o.w+=dt*2.2;o.h+=dt*1.6;}
    const c=cos(b.yaw),n=sin(b.yaw),x=b.x+c*o.u+n*o.w,z=b.z-n*o.u+c*o.w;o.g.position.set(x,max(ground(x,z)+9,b.y+1.6+o.h+.4*sin(o.t*.9)),z);o.g.rotation.set(o.t>14?-.12:0,b.yaw-(o.t>14?.3:0),0);
    for(const k of o.g.children){const a=.55*sin(o.t*8.4+k.userData.p);k.userData.w[0].rotation.x=-a;k.userData.w[1].rotation.x=a;k.position.y+=dt*.25*cos(o.t*1.3+k.userData.p*2);}
    if((o.next-=dt)<0){o.next=.35+random()*.9;honk(.09*clamp(1-hypot(o.u,o.w)/60,0,1)+.0009);}
    if(o.u>95 || mode!=='up'){o.g.removeFromParent();o.g.traverse(k=>{if(k.geometry!==ball)k.geometry?.dispose();k.material?.dispose?.();});geese=null;}
  }

  // ── the flying of it ──
  function fly(dt) {
    aloft+=dt;const c=cos(b.yaw),n=sin(b.yaw),g=ground(b.x,b.z);
    let top=g;for(const f of [8,18,30,44,60])top=max(top,ground(b.x+c*f,b.z-n*f)+(f>30?-3:0));
    const floor=top+CLEAR,up=keys.up || held.up,dn=keys.down || held.down;let want,go,turn=0;
    if(mode==='up') {
      want=up?4:dn?-4:aloft<9?2.6:-.05;
      if(b.y<floor)want=max(want,min(7,1.2+(floor-b.y)*.5,aloft<6?.35+aloft*aloft*.16:9));else if(want<0)want=max(want,-(b.y-floor)*.6);
      if(b.y>g+105)want=min(want,(g+105-b.y)*.3);
      go=mix(5.5,14,clamp((b.y-g-CLEAR)/65,0,1))*smooth((b.y-top-5)/9);
      turn=clamp(s.steer,-1,1)*.42;
      // the edge of the valley: it comes round by itself
      const x=b.x+c*50,z=b.z-n*50;if(x>V.east(z)-10 || x<V.gorge(z)+45 || z<V.north(x)+15 || z>230){turn=.42*(Math.sign(wrap(atan2(-(-1000-b.z),40-b.x)-b.yaw))||1);if(edge<=0 && !fun.line){edge=90;if(aloft>5)fun.say(HIM,'That’s the edge of my map.',him,.1);}}
      edge-=dt;
    } else {
      const dx=spot[0]-b.x,dz=spot[1]-b.z,d=hypot(dx,dz),y=V.ground(...spot)+.05;go=0;
      const v=min(9,d*.55);if(d>.02){b.x+=dx/d*min(d,v*dt);b.z+=dz/d*min(d,v*dt);}
      want=d>7?(b.y<floor?2:-min(2.5,(b.y-floor)*.4)):-clamp((b.y-y)*.5,.7,5.5);
      if(b.y<=y+.03 && d<1){settle(b.x,b.z);harden(false);b.pitch=.05;mode='down';sound('thud_b',.5,.8);sound('door',.2,.7);out();return;}
    }
    b.vy+=(want-b.vy)*(1-exp(-dt*(mode==='land'?1.8:1.1)));b.y=max(b.y+b.vy*dt,V.ground(b.x,b.z)+.05);b.v+=(go-b.v)*(1-exp(-dt*.55));
    b.rate+=(turn-b.rate)*(1-exp(-dt*1.4));b.yaw=wrap(b.yaw+b.rate*dt);b.x+=cos(b.yaw)*b.v*dt;b.z-=sin(b.yaw)*b.v*dt;
    b.fire=up || want>1.2 || mode==='up' && !dn && sin(t*.7)>.93;
    bUp.classList.toggle('on',up);bDown.classList.toggle('on',dn);
    if((check-=dt)<0){check=.6;bLand.disabled=mode!=='up' || aloft<10 || !below();}
    // what he can see from here
    last+=dt;
    if(mode==='up' && aloft>14 && last>9 && !fun.line && !film.active)for(const k in SIGHTS) {
      const p=V.places[k];if(!p || seen['sky-'+k] || hypot(p[0]-b.x-c*45,p[1]-b.z+n*45)>95)continue;
      last=0;once('sky-'+k);fun.say(HIM,SIGHTS[k][0],him,.2);fun.say('The dog',SIGHTS[k][1],null,.7);
      if(Object.keys(SIGHTS).every(i=>seen['sky-'+i])){fun.say(HIM,'I’m starting to think this isn’t Ohio.',him,1.2);fun.say('The dog','He’s getting there.',null,.6);}
      break;
    }
  }

  function update(dt) {
    if(!(dt>0))return;
    t+=dt;clock+=dt;
    if(mode==='away') {                                        // he comes down where nobody is looking
      if(!seen.balloon || !quests.on || clock>3 && hypot(PAD[0]-s.x,PAD[1]-s.z)<230)return;
      mode='parked';home();it.g.visible=true;if(hypot(b.x-s.x,b.z-s.z)<4)place(b.x+5,b.z,s.yaw);
    }
    const d=near();
    if(mode==='up' || mode==='land')fly(dt);
    else if(mode==='parked' && !moving && hypot(b.x-PAD[0],b.z-PAD[1])>1 && d>240 && hypot(PAD[0]-s.x,PAD[1]-s.z)>200)home();        // off back to the lake, once he is out of sight
    honking(dt);
    // drawing it
    it.g.visible=d<1500;
    const air=mode==='up' || mode==='land'?1:0,fire=air?b.fire:d<120 && sin(t*.5)>.86;b.burn+=((fire?1:0)-b.burn)*(1-exp(-dt*9));
    if(it.g.visible) {
      b.roll+=(b.rate*.16-b.roll)*(1-exp(-dt*1.2));b.pitch*=exp(-dt*2);const sway=air?1:.35;
      it.g.position.set(b.x,b.y,b.z);it.g.rotation.set(b.roll+.012*sway*sin(t*.83),b.yaw,b.pitch+.012*sway*sin(t*.67+1),'YXZ');it.g.updateMatrixWorld(true);
      it.flame.visible=b.burn>.05;it.flame.scale.set(.8+.25*b.burn,b.burn*(.85+.2*sin(t*41)),.8+.25*b.burn);
      for(const m of it.skin)m.emissiveIntensity=.13*(1-daylight.night)+daylight.night*(.16+.5*b.burn*(.9+.1*sin(t*33)));
      const wave=!air && d<45,look=wave?atan2(-(s.z-b.z),s.x-b.x)-b.yaw:.9*sin(t*.31);it.man.rotation.y+=wrap(look-it.man.rotation.y)*(1-exp(-dt*3));it.arm.rotation.z=wave?-.2+.4*sin(t*6):air && b.fire?.25:-.9+.1*sin(t);
    }
    shadow();burner(b.burn);
    if(air || moving || mode!=='parked'){ask.hidden=true;return;}
    // what is said about it, on the ground
    const free=able() && !fun.line;
    if(!seen.aloft && !seen.loftTold && free && !film.active && d>60 && dog.ready && hypot(dog.state.x-s.x,dog.state.z-s.z)<25 && (told+=dt)>35){seen.loftTold=1;saveStory();fun.say('The dog','The man in the balloon has landed by the lake. He takes passengers. He’s still asking.',null,.3);}
    if(d>70)greet=false;
    if(d<16 && free && !greet){greet=true;if(once('loftMet')){fun.say(HIM,'It’s you! I’ve come down to ask somebody. So far there’s only a duck.',him,.2);fun.say(HIM,'I’ve got room for a horse. Hop in, and we’ll look for it from the top.',him,.6);}else fun.say(HIM,['Any luck with Ohio?','Up again? She’s all warmed up.'][random()*2|0],him,.2);}
    const on=d<6.4 && abs(s.v)<3.5 && able() && !quests.offer;
    ask.hidden=!on;
    if(on){v.set(s.x,ground(s.x,s.z)+2.95,s.z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight;ask.style.left=min(w-130,max(130,(v.x+1)*w/2))+'px';ask.style.top=min(h-140,max(w<600?312:196,w<600 && fun.line?h*.66:(1-v.y)*h/2))+'px';}
  }
  return {update,board,land,below,put(x,y,z,yaw){Object.assign(b,{x,y,z,yaw});own=[s.x=x,s.z=z];},state:b,group:it.g,get riding(){return !!horse.motor && horse.motor===stand;},get mode(){return mode;},get geese(){return geese;},get spot(){return spot;}};
}
