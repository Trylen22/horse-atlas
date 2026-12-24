// Christmas at the farm, from the 24th of December to New Year's Day by the player's own clock, and at no other time: lights
// on the barn, a tree beside it, a little snow, and two parcels. His has antlers in it, with bells on. The dog's has a hat.
//   ?christmas in the address has it be Christmas now (tests/yule.py)
//   story2.moments   yule: the year he opened them. antlers: that he has them on
import * as T from 'three';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {wait} from './cinema.js';
import {ground,solid} from './valley.js';
import {wetness} from './weather.js';
import {snow as winter} from './snow.js';

const {sin,cos,PI,hypot,abs,min,max,random,floor}=Math,smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const TREE=[-1.6,-28.2],BARN=[-9,-26],HINT='There’s a tree by the barn at home, with parcels under it. I haven’t peed on it. I want that noted.';
export function yule(now=new Date()) {
  if(/[?&]christmas\b/.test(location.search))return now.getFullYear();
  const m=now.getMonth(),d=now.getDate();return m===11 && d>=24?now.getFullYear():m===0 && d===1?now.getFullYear()-1:0;
}
const COLOURS=[0xffb84d,0xff4a38,0x4fd06a,0x4f9dff,0xffd98c].map(c=>new T.Color(c));
const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.7,...o});
const mesh=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;return o;};

// ── what is in the parcels ──
function antlers() {
  const g=new T.Group(),horn=std(0x7a5232),band=std(0xb3261e),gold=std(0xe0b04a,{roughness:.3,metalness:.6});
  const hoop=mesh(new T.TorusGeometry(.112,.013,8,28,PI),band);hoop.rotation.y=PI/2;hoop.position.y=-.03;g.add(hoop);
  const stick=(a,b,c,r)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3([a,b,c].map(p=>new T.Vector3(...p))),10,r,7),horn);
  for(const q of [-1,1]) {
    g.add(stick([0,.07,q*.05],[-.03,.24,q*.15],[.03,.44,q*.2],.017),stick([-.022,.2,q*.13],[.05,.27,q*.17],[.11,.33,q*.17],.012),stick([-.012,.31,q*.175],[-.07,.38,q*.21],[-.1,.46,q*.21],.012),stick([.005,.37,q*.19],[.05,.41,q*.25],[.06,.48,q*.28],.011));
    for(const [x,y,z] of [[.03,.44,.2],[.11,.33,.17],[-.1,.46,.21],[.06,.48,.28]])g.add(mesh(new T.SphereGeometry(.014,8,6),horn,x,y,q*z));
    for(const a of [.35,.8]){const b=mesh(new T.SphereGeometry(.021,12,9),gold,.012,-.03+.112*sin(a),q*.125*cos(a));g.add(b);}
  }
  return g;
}
function santa() {
  const g=new T.Group(),red=std(0xb8231c,{roughness:.85}),fur=std(0xf4f0e6,{roughness:1});
  const cone=new T.LatheGeometry([[.098,0],[.095,.05],[.075,.12],[.045,.2],[.018,.26],[0,.27]].map(p=>new T.Vector2(...p)),20),p=cone.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),k=(y/.27)**2;p.setX(i,p.getX(i)-.15*k);p.setY(i,y-.10*k);}cone.computeVertexNormals();
  const rim=mesh(new T.TorusGeometry(.1,.024,10,24),fur);rim.rotation.x=PI/2;g.add(mesh(cone,red),rim,mesh(new T.SphereGeometry(.036,12,10),fur,-.155,.165,0));return g;
}

export function christmas({scene,camera,canvas,film,horse,dog,fun,quests,daylight,sound,gait,place,quiet,tales}) {
  const year=yule();if(!year)return null;
  const s=horse.state,I=horse.idle,seen=story2.moments,[X,Z]=TREE,at=new T.Vector3(),home=new T.Group();scene.add(home);
  // ── lights: a bulb, a glow round it, and the wire ──
  const spots=[],wires=[];
  function string(a,b,hooks,step=.36) {                      // from a to b, over so many hooks, sagging in between
    const A=new T.Vector3(...a),B=new T.Vector3(...b),long=A.distanceTo(B),n=Math.round(long/step),pts=[];
    for(let i=0;i<=n;i++){const k=i/n,h=k*hooks%1,p=A.clone().lerp(B,k);p.y-=.42*(long/hooks/2.2)*h*(1-h)*1.6;pts.push(p);spots.push(p.clone().setY(p.y-.05));if(i)wires.push(pts[i-1],p);}
  }
  const [bx,bz]=BARN,F=bz+.86;
  for(const q of [-1,1]){string([bx,7.12,F],[bx+q*5.75,3.66,F],5);string([bx+q*5.66,3.78,F],[bx+q*5.66,3.78,bz-10],6);}
  string([bx-5,3.98,bz+.34],[bx+5,3.98,bz+.34],5);
  // ── the tree ──
  const y0=ground(X,Z),tree=new T.Group();tree.position.set(X,y0,Z);home.add(tree);
  {
    const green=std(0x24502f,{roughness:.95,flatShading:true}),dark=std(0x1b3f26,{roughness:.95,flatShading:true});
    tree.add(mesh(new T.CylinderGeometry(.09,.12,.6,8),std(0x5a3f28),0,.3,0),mesh(new T.CylinderGeometry(.34,.28,.42,14),std(0x8d2f24),0,.21,0));
    for(let k=0;k<6;k++) {
      const r=1.28-.205*k,h=.98-.06*k,g=new T.ConeGeometry(r,h,26,3,true),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),low=.5-p.getY(i)/h,j=1+.16*low*sin(a*13+k)+.05*sin(a*7+k*2);p.setX(i,p.getX(i)*j);p.setZ(i,p.getZ(i)*j);p.setY(i,p.getY(i)-.10*low*(1+sin(a*13+k)));}
      g.computeVertexNormals();const c=mesh(g,k%2?dark:green,0,.86+.46*k,0);c.material.side=T.DoubleSide;c.rotation.y=k*1.1;tree.add(c);
    }
    const around=(k,up)=>{const y=.52+up*2.75,r=(1.30-.41*up*2.75+.02)*(1-.06*(up*13%1));return [r*cos(k),y,r*sin(k)];};
    const ball=new T.InstancedMesh(new T.SphereGeometry(.062,14,10),std(0xffffff,{roughness:.22,metalness:.25}),34),M=new T.Matrix4(),C=[0xc8261c,0xe0b04a,0x3b6fae,0xe8e4da,0xc8261c].map(c=>new T.Color(c));
    for(let i=0;i<34;i++){const [x,y,z]=around(i*2.4+.4,((i+.5)/34)**1.25*.94);ball.setMatrixAt(i,M.makeTranslation(x*.98,y-.03,z*.98));ball.setColorAt(i,C[i%5]);}ball.frustumCulled=false;tree.add(ball);
    for(let i=0;i<72;i++){const up=(i/72)**1.18*.95,[x,y,z]=around(i*.52,up);spots.push(new T.Vector3(X+x*1.02,y0+y,Z+z*1.02));}
    const star=new T.Shape();for(let i=0;i<10;i++){const a=PI/2+i*PI/5,r=i%2?.085:.2;star[i?'lineTo':'moveTo'](r*cos(a),r*sin(a));}star.closePath();
    const st=mesh(new T.ExtrudeGeometry(star,{depth:.04,bevelEnabled:true,bevelSize:.015,bevelThickness:.02,bevelSegments:1}),new T.MeshStandardMaterial({color:0xffd36b,emissive:0xffb52e,emissiveIntensity:.9,roughness:.3}),0,3.82,-.02);tree.add(st);spots.push(new T.Vector3(X,y0+3.82,Z+.08));
    solid(tree,0,0,1.5,1.5,3.4);
  }
  {   // a wreath over the door
    const g=new T.Group();g.position.set(bx,5.22,bz+.52);const leaf=[std(0x2a5a34,{flatShading:true}),std(0x1d4527,{flatShading:true})],berry=std(0xc8261c,{roughness:.3});
    for(let i=0;i<54;i++){const a=i/54*2*PI*3,r=.56+.09*sin(i*2.3),c=mesh(new T.ConeGeometry(.075,.3,5),leaf[i%2],r*cos(a),r*sin(a),.04*sin(i*1.7));c.rotation.z=a-.5+.9*sin(i*3.1);c.castShadow=false;g.add(c);if(i%6===0)g.add(mesh(new T.SphereGeometry(.045,8,6),berry,.58*cos(a+.2),.58*sin(a+.2),.1));}
    const bow=std(0xb3261e);for(const q of [-1,1]){const l=mesh(new T.TorusGeometry(.12,.04,8,16),bow,q*.14,-.55,.12);l.scale.set(1.2,.7,.7);g.add(l);const t=mesh(new T.BoxGeometry(.08,.4,.025),bow,q*.09,-.8,.12);t.rotation.z=q*.25;g.add(t);}g.add(mesh(new T.SphereGeometry(.06,8,6),bow,0,-.55,.14));home.add(g);
  }
  const N=spots.length,bulbs=new T.InstancedMesh(new T.SphereGeometry(.034,7,6),new T.MeshBasicMaterial(),N),pos=new Float32Array(N*3),tint=new Float32Array(N*3);
  {const M=new T.Matrix4();spots.forEach((p,i)=>{bulbs.setMatrixAt(i,M.makeTranslation(p.x,p.y,p.z));bulbs.setColorAt(i,COLOURS[i%5]);pos.set([p.x,p.y,p.z],i*3);});bulbs.frustumCulled=false;}
  const soft=document.createElement('canvas');soft.width=soft.height=64;{const c=soft.getContext('2d'),r=c.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.16,'rgba(255,255,255,.55)');r.addColorStop(.45,'rgba(255,255,255,.13)');r.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=r;c.fillRect(0,0,64,64);}
  const glow=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.95,map:new T.CanvasTexture(soft),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  glow.geometry.setAttribute('position',new T.BufferAttribute(pos,3));glow.geometry.setAttribute('color',new T.BufferAttribute(tint,3));glow.frustumCulled=false;
  const wire=new T.LineSegments(new T.BufferGeometry().setFromPoints(wires),new T.LineBasicMaterial({color:0x18231b}));
  const pool=new T.Mesh(new T.PlaneGeometry(8,8),new T.MeshBasicMaterial({map:glow.material.map,color:0xffb45c,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-PI/2;pool.position.set(X,y0+.05,Z);
  home.add(bulbs,glow,wire,pool);
  let blink=0,clock=0;const c0=new T.Color();
  function twinkle(dt) {
    if((blink-=dt)>0)return;blink=.09;const night=daylight.night??0,lit=.35+.65*night;
    for(let i=0;i<N;i++){const k=.62+.38*sin(clock*(1.5+i*7%5*.33)+i*2.1),c=c0.copy(COLOURS[i%5]);bulbs.setColorAt(i,c.multiplyScalar(.45+1.0*k*lit));c.copy(COLOURS[i%5]).multiplyScalar((.10+.9*night)*k*(i===N-1?2:.8));c.toArray(tint,i*3);}
    bulbs.instanceColor.needsUpdate=glow.geometry.attributes.color.needsUpdate=true;pool.material.opacity=.30*night;
  }
  // ── snow, over the farm and nowhere else ── and only when it isn't snowing everywhere (snow.js)
  const FLAKES=1500,snow=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},eye:{value:new T.Vector3()},px:{value:1},some:{value:0},light:{value:1}},
    vertexShader:`uniform float clock,px,some;uniform vec3 eye;varying float a;void main(){vec3 b=vec3(46.,17.,46.),p=position*b,q=fract(position*vec3(17.3,9.1,13.7));
      p.y-=clock*(.75+.5*q.x);p.x+=.6*sin(clock*(.5+.5*q.y)+q.z*6.3)+clock*.28;p.z+=.5*cos(clock*(.4+.5*q.z)+q.x*6.3);p=mod(p-eye+b*.5,b)-b*.5;
      vec4 v=viewMatrix*vec4(p+eye,1.);gl_Position=projectionMatrix*v;float d=max(.6,-v.z);gl_PointSize=clamp(px*(.05+.04*q.y)/d,1.2,px*.02);a=some*smoothstep(23.,14.,length(p.xz))*smoothstep(8.5,6.5,abs(p.y))*smoothstep(.8,2.2,d);}`,
    fragmentShader:`uniform float light;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(light),a*smoothstep(.5,.15,r)*.9);}`}));
  snow.geometry.setAttribute('position',new T.Float32BufferAttribute([...Array(FLAKES*3)].map(random),3));snow.frustumCulled=false;snow.visible=false;snow.renderOrder=5;scene.add(snow);

  // ── two parcels ──
  function label(text) {const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.fillStyle='#f6efdd';g.fillRect(0,0,256,128);g.fillStyle='#2a201a';g.textAlign='center';g.textBaseline='middle';g.font='italic bold 62px Georgia,serif';g.fillText(text,128,66,236);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(.26,.13),new T.MeshLambertMaterial({map,side:T.DoubleSide}));return o;}
  function box() {
    const g=new T.Group(),lid=new T.Group(),paper=std(0xa8251d),bow=std(0xe6c56a,{roughness:.4});
    g.add(mesh(new T.BoxGeometry(.62,.42,.5),paper,0,.21,0),mesh(new T.BoxGeometry(.09,.425,.51),bow,0,.212,0),mesh(new T.BoxGeometry(.63,.425,.08),bow,0,.212,0));
    lid.position.y=.42;lid.add(mesh(new T.BoxGeometry(.66,.09,.54),paper,0,.045,0),mesh(new T.BoxGeometry(.095,.095,.55),bow,0,.046,0),mesh(new T.BoxGeometry(.67,.095,.085),bow,0,.046,0));
    for(const q of [-1,1]){const l=mesh(new T.TorusGeometry(.075,.022,8,16),bow,q*.075,.13,0);l.rotation.z=q*.7;l.scale.set(1.2,.7,1);lid.add(l);}g.add(lid);
    const t=label('HORSE');t.position.set(.17,.2,.262);t.rotation.z=.08;g.add(t);return {g,lid};
  }
  function bone() {                                          // it isn't, but it is what it looks like
    const g=new T.Group(),lid=new T.Group(),paper=std(0x2f6a4a),bow=std(0xf0e9d8);g.add(lid);
    const bar=mesh(new T.CylinderGeometry(.085,.085,.5,14),paper);bar.rotation.z=PI/2;lid.add(bar);for(const a of [-1,1])for(const b of [-1,1])lid.add(mesh(new T.SphereGeometry(.115,16,12),paper,a*.28,0,b*.085));
    const tie=mesh(new T.TorusGeometry(.09,.018,8,18),bow);tie.rotation.y=PI/2;lid.add(tie);for(const q of [-1,1]){const l=mesh(new T.TorusGeometry(.055,.016,8,14),bow,0,.13,q*.055);l.rotation.y=PI/2;l.rotation.x=q*.6;lid.add(l);}
    const t=label('DOG');t.position.set(.05,.03,.24);t.rotation.set(-.35,0,-.1);lid.add(t);lid.position.y=.12;return {g,lid};
  }
  const his=box(),dogs=bone(),HIS=[X-.55,Z+1.75],DOGS=[X+.75,Z+1.7];
  his.g.position.set(HIS[0],ground(...HIS),HIS[1]);his.g.rotation.y=.25;dogs.g.position.set(DOGS[0],ground(...DOGS),DOGS[1]);dogs.g.rotation.y=-.35;home.add(his.g,dogs.g);
  const opened=()=>seen.yule===year;if(opened())his.g.visible=dogs.g.visible=false;
  // Paper, when they open.
  const BITS=90,bits=new T.InstancedMesh(new T.PlaneGeometry(.07,.05),new T.MeshBasicMaterial({side:T.DoubleSide}),BITS),fly=[...Array(BITS)].map(()=>({t:9,p:new T.Vector3(),v:new T.Vector3()}));bits.frustumCulled=false;bits.visible=false;home.add(bits);let next=0;
  const M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1),none=new T.Vector3();
  function burst([x,z],colours) {for(let i=0;i<44;i++){const o=fly[next],a=random()*2*PI,r=.3+1.3*random();o.t=0;o.p.set(x,ground(x,z)+.4,z);o.v.set(r*cos(a),2.2+2.4*random(),r*sin(a));bits.setColorAt(next,c0.set(colours[i%colours.length]).multiplyScalar(.45+.55*(1-(daylight.night??0))));next=(next+1)%BITS;}bits.instanceColor.needsUpdate=true;bits.visible=true;}
  function paper(dt) {
    if(!bits.visible)return;let n=0;
    fly.forEach((o,i)=>{o.t+=dt;if(o.t<7){n++;const f=ground(o.p.x,o.p.z)+.012;o.v.y-=4.5*dt;o.v.multiplyScalar(Math.exp(-1.5*dt));o.p.addScaledVector(o.v,dt);const down=o.p.y<=f;if(down){o.p.y=f;o.v.set(0,0,0);e.set(PI/2,0,i);}else e.set(o.t*6+i,o.t*4,i*2);M.compose(o.p,q.setFromEuler(e),o.t>6?at.setScalar(7-o.t):one);}else M.compose(none,q,none);bits.setMatrixAt(i,M);});
    bits.instanceMatrix.needsUpdate=true;bits.visible=n>0;
  }

  // ── on their heads ──
  const crown=new T.Group(),rack=antlers();crown.userData.dressing=true;crown.position.set(.125,.12,0);crown.rotation.z=-.22;crown.add(rack);crown.visible=false;horse.B.head.add(crown);
  const cap=santa(),seat=new T.Group();seat.add(cap);cap.scale.setScalar(1/.6);cap.rotation.z=.16;seat.position.set(.022,-.012,.062);seat.rotation.set(PI/2,PI/2,0);seat.visible=false;let skull=null;   // his head bone: up is z, forward is y, six tenths the size
  const drop=o=>{o.y=.9;o.v=0;},A={o:rack,y:0,v:0,on:!!(opened() && seen.antlers)},H={o:cap,y:0,v:0,on:opened()};
  function wearing(dt) {
    if(!skull && dog.ready){dog.group.traverse(b=>{if(b.isBone && b.name==='head')skull=b;});skull?.add(seat);}
    const grave=quests.cur || quests.busy || quests.ending || quests.morning?.busy || tales?.busy || tales?.vigil,phone=fun.worn.headset?.on;   // nobody wears antlers to that
    crown.visible=A.on && !grave && !phone;seat.visible=H.on && !grave;if(fun.worn.hat?.g)fun.worn.hat.g.visible=!crown.visible;
    for(const w of [A,H]){if(w.y>0 || w.v){w.v-=7*dt;w.y+=w.v*dt;if(w.y<=0){w.y=0;w.v=abs(w.v)>.7?-w.v*.34:0;if(w===A)sound('bells',.3,1);}}w.o.position.y=w.y;}
  }
  // Bells: twice a stride, and louder the faster he goes.
  let beat0=0;
  function jingle() {
    const b=floor(s.phase*2);if(b===beat0)return;beat0=b;if(!crown.visible || abs(s.v)<.4 || s.swim || s.flight || film.black)return;
    sound('bells',min(.26,.07+.016*abs(s.v)),.94+.12*random());
  }

  // ── opening them ──
  const ask=document.createElement('button');ask.id='parcels';ask.className='act';ask.hidden=true;film.host.append(ask);
  const calm=()=>quests.on && !quests.cur && !quests.busy && !film.active && !film.scene && story2.mare.where!=='following' && !tales?.vigil && !tales?.busy && !quiet() && !(s.swim || s.crash || s.fall || s.flight || s.rear>=0) && !horse.motor && ![...film.host.querySelectorAll('.act')].some(b=>b!==ask && !b.hidden);
  let busy=false,skip=false,release=[],near=0,lids=[],lamp=null,shine=0,was=null;
  // His lamp comes round to the front for the picture, and goes back.
  function borrow() {
    if(shine && lamp){was??=[lamp.position.clone(),lamp.intensity];lamp.parent.updateWorldMatrix(true,false);lamp.parent.worldToLocal(at.set(X+1.5,ground(X,Z)+2.7,Z+7.0));lamp.position.copy(at);lamp.intensity=30*(daylight.night??0);}
    else if(was){lamp.position.copy(was[0]);lamp.intensity=was[1];was=null;}
  }
  const rest=secs=>skip?Promise.resolve():Promise.race([wait(secs),new Promise(r=>release.push(r))]);
  const TUNE=[[4,1],[4,1],[4,2],[4,1],[4,1],[4,2],[4,1],[7,1],[0,1.5],[2,.5],[4,3]];
  async function tune() {for(const [n,l] of TUNE){if(skip)return;sound('chime',.34,2**(n/12));await rest(l*.235);}}
  const pop=(o,where,colours)=>{lids.push({o,t:0,where});burst(where,colours);sound('tear',.6,1);};
  function lifting(dt) {lids=lids.filter(l=>{l.t+=dt;l.o.lid.position.y+=dt*(3.2-6*l.t);l.o.lid.rotation.z+=dt*4;l.o.lid.position.x+=dt*.7;if(l.t>.95){l.o.g.visible=false;return false;}return true;});}
  async function open() {
    if(busy)return;busy=true;skip=false;release=[];ask.hidden=true;gait(0);
    const hx=X-1.05,hz=Z+3.62,wide=max(1,.66/camera.aspect),y=ground(hx,hz),v=(x,h,z,a,b,c,fov)=>({pos:new T.Vector3(x,y+h,z),look:new T.Vector3(a,y+b,c),fov}),far=(p,k)=>p.map(n=>n*k);
    const spot={x:X+1.0,z:Z+2.75,v:3};let mine=false;
    film.letterbox(true,()=>{skip=true;for(const r of release)r();});document.activeElement?.blur?.();
    try {
      await film.fade(1,.3);place(hx,hz,PI/2-.12);s.yaw=s.headF=PI/2-.12;if(dog.ready && !dog.active){dog.post=null;dog.jump(spot.x,spot.z,PI/2+.5);dog.guide=spot;mine=true;}
      const a=far([6.4,.2,5.6],wide),b=far([5.4,0,4.9],wide);
      film.play({from:v(X+a[0],2.0,Z+a[2],X-1.6,1.55,Z+1.6,46),to:v(X+b[0],1.6,Z+b[2],X-1.1,1.25,Z+1.9,44),secs:9,easeIn:.01}).catch(()=>{});film.fade(0,.4);
      await rest(.7);if(!skip)Object.assign(I,{id:17,last:17,t:0,w:0,out:false,dur:4.2,side:1,hold:null});
      await rest(2.1);if(!skip){pop(his,HIS,[0xc8322a,0xe6c56a,0xf4ead2]);await rest(.35);A.on=true;drop(A);sound('nicker',.4,1.1);}
      await rest(1.0);if(!skip && mine)dog.bow();
      await rest(1.1);if(!skip){pop(dogs,DOGS,[0x3b8a60,0xf0e9d8,0x2f6a4a]);await rest(.3);H.on=true;drop(H);}
      await rest(.75);
      // And then the Christmas card: both of them this way, the tree and the lights behind, and the barn's own lamp to see by.
      if(!skip) {
        const cx=X-1.0,cz=Z+4.3,yaw=-.98,k=wide;await film.fade(1,.16);place(cx,cz,yaw);s.yaw=s.headF=yaw;spot.x=X+1.25;spot.z=Z+4.0;if(mine)dog.jump(spot.x,spot.z,-1.15);
        lamp??=(()=>{let l=null;scene.traverse(o=>{if(o.isPointLight && o.distance===26)l=o;});return l;})();shine=1;
        const p=(u,h,w)=>v(X+u*k,h,Z+3.6+w*k,X-.15,1.5,Z+3.2,46);film.play({from:p(2.7,1.35,4.9),to:p(2.2,1.45,4.1),secs:8,easeIn:.01}).catch(()=>{});film.fade(0,.25);tune();
      }
      await rest(1.2);if(!skip)sound('nicker',.35,1.05);await rest(3.9);
      if(skip)await film.fade(1,.2);
    } catch(err){console.error(err);}
    finally {
      shine=0;his.g.visible=dogs.g.visible=false;lids=[];A.on=H.on=true;if(skip){A.y=H.y=A.v=H.v=0;Object.assign(I,{id:0,w:0,out:false,hold:null,still:0,next:14});film.fade(0,.4);}
      seen.yule=year;seen.antlers=1;saveStory();film.end();film.letterbox(false);busy=false;near=-3;if(mine && dog.guide===spot)dog.guide=null;
      fun.say('The dog','It’s a hat. Who wraps a hat like that?',null,.4);fun.say('The dog','You look like a deer that gave up. It’s good. Keep it on.',null,.5);
    }
  }
  function toggle() {
    A.on=!A.on;seen.antlers=A.on?1:0;saveStory();near=-1.5;ask.hidden=true;if(A.on)drop(A);else sound('bells',.2,.8);
    if(!A.on && !seen.yuleOff){seen.yuleOff=1;saveStory();fun.say('The dog','Mine stays on. It’s part of my head now.',null,.4);}
  }
  let told=0;
  function update(dt) {
    clock+=dt;const d=hypot(s.x-X,s.z-Z),eye=hypot(camera.position.x-X,camera.position.z-Z);home.visible=min(d,eye)<420;
    wearing(dt);jingle();borrow();
    const fall=(winter.on?0:1)*(1-smooth(90,170,eye))*(1-smooth(.02,.2,wetness.rainfall.value));snow.visible=fall>.01;
    if(snow.visible){const u=snow.material.uniforms;u.clock.value=clock%4000;u.eye.value.copy(camera.position);u.px.value=canvas.height/2/Math.tan(camera.fov*PI/360);u.some.value=fall;u.light.value=1-.45*(daylight.night??0);}
    if(home.visible){twinkle(dt);paper(dt);lifting(dt);}
    if(busy)return;
    // Wherever he left off, he is told once.
    if(seen.yuleTold!==year && !opened()){if(calm() && !fun.line && dog.ready && hypot(dog.state.x-s.x,dog.state.z-s.z)<25)told+=dt;if(told>20){seen.yuleTold=year;seen['nose-yule']=1;saveStory();fun.say('The dog',HINT,null,.3);}}
    near=d<5.2 && abs(s.v)<.6 && calm()?near+dt:min(0,near);const on=near>.4;
    if(ask.hidden===on){ask.hidden=!on;if(on)ask.innerHTML=(!opened()?'Open the parcels':A.on?'Antlers off':'Antlers on')+' <kbd>Enter</kbd>';}
    if(on){at.set(s.x,ground(s.x,s.z)+2.95,s.z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight;ask.style.left=min(w-110,max(110,(at.x+1)*w/2))+'px';ask.style.top=min(h-140,max(w<600?312:196,(1-at.y)*h/2))+'px';}
  }
  ask.onclick=ev=>{ev.stopPropagation();if(!busy)opened()?toggle():open();};
  addEventListener('keydown',ev=>{if(ev.key==='Enter' && !ev.repeat && !ask.hidden && !busy && !ev.target.closest?.('button,input,[contenteditable]')){ev.preventDefault();ev.stopImmediatePropagation();ask.click();}},true);
  return {update,open,crown,seat,home,snow,get busy(){return busy;},get on(){return A.on;}};
}
