// Small things that happen once: a headset for his phone calls, what the dog says when nothing is going on, a duck that
// wants a lift, and a few strangers with an opinion. None of it is a mission and nothing points to it.
// What has been said is kept in story2.moments, so a new story hears it all again.
import * as T from 'three';
import {builder} from './scenery.js';
import {places,ground,trails,solid} from './valley.js';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {bones} from './bones.js';
import {boat} from './boat.js';
import {wonders} from './wonders.js';
import {pipe as drain} from './pipe.js';

const {hypot,atan2,min,max,PI,round,sin,cos,abs}=Math;
const SCARECROW=[684,-66],OUTHOUSE=[4,-2204],SIGN=[986,-740];
const mat=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.75,...o});
const mesh=(geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;return o;};

// Both are worn: modelled about the middle of the head between the ears, +x forward, y up.
function headset() {
  const g=new T.Group(),black=mat(0x1b1d20,{roughness:.45}),pad=mat(0x2c2f33,{roughness:.95}),lit=mat(0xffb52e,{roughness:.4,emissive:0xff9a1a,emissiveIntensity:.5});
  const band=mesh(new T.TorusGeometry(.135,.016,8,28,PI),black);band.rotation.y=PI/2;band.scale.y=1.18;g.add(band);
  const soft=mesh(new T.TorusGeometry(.122,.017,8,20,PI*.5),pad);soft.rotation.set(0,PI/2,0);soft.rotateZ(PI*.25);soft.scale.y=1.18;g.add(soft);
  for(const s of [-1,1]) {
    const cup=mesh(new T.CylinderGeometry(.068,.074,.045,20),black,0,-.02,s*.142),ring=mesh(new T.TorusGeometry(.052,.021,8,20),pad,0,-.02,s*.114),dot=mesh(new T.CylinderGeometry(.032,.032,.006,16),lit,0,-.02,s*.167);
    cup.rotation.x=dot.rotation.x=PI/2;g.add(cup,ring,dot);
  }
  // The boom follows his cheek down to the corner of his mouth.
  const arm=new T.CatmullRomCurve3([[.03,-.05,.152],[.12,-.2,.17],[.25,-.36,.15],[.345,-.46,.105]].map(v=>new T.Vector3(...v)));
  g.add(mesh(new T.TubeGeometry(arm,20,.0075,6),black));
  const foam=mesh(new T.SphereGeometry(.031,14,10),pad,.352,-.468,.1);foam.scale.set(1.25,1,1);g.add(foam);
  return g;
}
function strawHat() {
  const g=new T.Group(),straw=mat(0xdcb765,{roughness:.95,side:T.DoubleSide}),band=mat(0x9c3a2a);
  const points=[[.0,.17],[.06,.168],[.1,.14],[.118,.05],[.125,.005],[.19,-.004],[.255,.012],[.268,.022]].map(p=>new T.Vector2(...p));
  g.add(mesh(new T.LatheGeometry(points,22),straw),mesh(new T.CylinderGeometry(.121,.128,.032,22,1,true),band,0,.028,0));
  return g;
}
function duck() {
  const g=new T.Group(),brown=mat(0x8d7a63),green=mat(0x1f6b45,{roughness:.4}),white=mat(0xf4efe2),bill=mat(0xe8a72c),eye=mat(0x101010,{roughness:.2});
  const ball=(m,x,y,z,a,b,c)=>{const o=mesh(new T.SphereGeometry(1,14,10),m,x,y,z);o.scale.set(a,b,c);g.add(o);return o;};
  ball(brown,0,.1,0,.17,.095,.1);ball(mat(0x6d3d28),.1,.12,0,.085,.085,.08);ball(white,-.13,.13,0,.07,.045,.055);
  const head=new T.Group();head.position.set(.13,.2,0);g.add(head);
  const h=(m,x,y,z,a,b,c)=>{const o=mesh(new T.SphereGeometry(1,12,9),m,x,y,z);o.scale.set(a,b,c);head.add(o);};
  h(white,0,-.02,0,.036,.02,.036);h(green,.01,.06,0,.058,.062,.05);h(green,-.002,.015,0,.036,.05,.034);h(bill,.082,.05,0,.045,.013,.027);
  for(const s of [-1,1])h(eye,.035,.075,s*.04,.008,.009,.008);
  const wings=[-1,1].map(s=>{const p=new T.Group(),w=mesh(new T.SphereGeometry(1,12,8),mat(0x75644f),-.03,0,s*.1);w.scale.set(.12,.016,.11);p.position.set(0,.14,s*.06);p.add(w);g.add(p);return p;});
  g.userData={head,wings};g.scale.setScalar(1.25);return g;
}

// What the dog makes of each horse in the stable, the first time out on him.
const RODE={
  bay:'You’re the same colour as before. But I can smell Biscuit.',
  chestnut:'You’ve gone orange. Was it something you ate?',
  black:'When it gets dark, keep talking. I once lost Midnight for a whole weekend.',
  grey:'You’re going white, Pewter. Don’t panic. It’s only your entire body.',
  palomino:'You look like a dessert. I mean that as a friend.',
  pinto:'Somebody started painting you and then went to lunch.',
  own:'Oh good, it’s you again. The others don’t share.',
};

export function moments({scene,camera,canvas,film,horse,dog,sound,splash,daylight,quests,show,wrecks,sites,quiet,reach,audio,place,gait,woods,behind}) {
  const s=horse.state,seen=story2.moments??={},kept={};
  const once=id=>{if(seen[id])return false;seen[id]=1;saveStory();return true;};

  // ── who is speaking, over their head ──
  const el=document.createElement('div');el.id='aside';el.hidden=true;el.setAttribute('role','status');el.innerHTML='<b></b><span></span>';film.host.append(el);
  const at=new T.Vector3();let line=null,left=0,queue=[],rest=6,look=0,box=null;
  function say(who,text,where,wait=0){queue.push({who,text,where:where??dogHead,wait});}
  // The dog keeps to the horse's tail, behind the camera. For a line of his the camera drops down beside the two of them.
  let shot=false;
  function aside(text,wait=0) {
    say('The dog',text,dogHead,wait);
    const secs=2.6+wait+text.length*.062,side=sin(s.yaw)*(dog.state.x-s.x)+cos(s.yaw)*(dog.state.z-s.z)<0?-1:1;
    const eye=new T.Vector3(),mid=new T.Vector3();
    // Between his tail and the dog, square on to the two of them, and further off the further apart they are.
    const from=k=>()=>{
      const c=cos(s.yaw),n=sin(s.yaw),x=s.x-c*.5,z=s.z+n*.5,u=dog.state.x-x,w=dog.state.z-z;
      const wide=max(1,.95/camera.aspect),far=(3.1+.8*hypot(u,w)-k)*wide,px=n*side,pz=c*side;
      mid.set(x+u*.5,0,z+w*.5);mid.y=max(ground(mid.x,mid.z),-1.2)+.85;
      eye.set(mid.x+px*far-c*.8,0,mid.z+pz*far+n*.8);eye.y=max(ground(eye.x,eye.z)+.8,-.5);
      return {pos:eye.clone(),look:mid.clone(),fov:40};
    };
    shot=true;film.play({from:from(0),to:from(.35),secs,easeIn:.5}).catch(()=>{}).finally(()=>{shot=false;});
  }
  const filmed=o=>{shot=true;film.play(o).catch(()=>{}).finally(()=>{shot=false;});};
  const talking=()=>!!line || queue.length>0;
  function words(dt) {
    if(!line && queue.length && (queue[0].wait-=dt)<=0) {
      line=queue.shift();left=1.7+line.text.length*.062;
      el.children[0].textContent=line.who;el.children[1].textContent=line.text;el.hidden=false;
    }
    if(!line)return;
    if((left-=dt)<0){line=null;el.hidden=true;rest=max(rest,14);return;}
    line.where(at);at.project(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight,half=el.offsetWidth/2+10,back=at.z>1;
    let x=min(w-half,max(half,(back?-at.x:at.x)*.5*w+.5*w));const top=el.offsetHeight+(x-half<170?215:70);
    let y=min(h-120,max(top,back?h*.55:(1-at.y)*h/2));
    // Never on top of what he has been asked to do: to the right of the box if there is room, or else under it.
    if((look-=dt)<0){look=.25;const g=document.getElementById('goal'),r=g && !g.hidden && g.getBoundingClientRect(),o=canvas.getBoundingClientRect();box=r && r.width?[r.right-o.left+8,r.top-o.top-8,r.bottom-o.top+8]:null;}
    if(box && x-half<box[0] && y>box[1] && y-el.offsetHeight<box[2]){if(box[0]+2*half<w*.86)x=box[0]+half;else y=box[2]+el.offsetHeight;}
    el.style.transform=`translate(${round(x)}px,${round(y)}px) translate(-50%,-100%)`;
  }
  const over=(x,z,up)=>v=>v.set(x,ground(x,z)+up,z);
  const dogHead=v=>v.set(dog.state.x+cos(dog.state.yaw)*.3,dog.height()+.78,dog.state.z-sin(dog.state.yaw)*.3);

  // ── things he wears ──
  const worn={},spot=new T.Group();spot.userData.dressing=true;spot.position.set(.125,.12,0);spot.rotation.z=-.22;horse.B.head.add(spot);
  function wear(name,make,on) {
    const w=worn[name]??={g:make(),t:0,on:false,v:0,y:0};
    if(on===w.on)return;
    w.on=on;w.t=0;w.v=0;
    if(on){w.y=1.1;w.landed=false;spot.add(w.g);w.g.visible=true;}
  }
  function dressing(dt) {
    for(const w of Object.values(worn)) {
      if(!w.g.parent)continue;
      w.t+=dt;
      if(w.on) {                                               // drops onto his head, and his ears go flat under it
        w.v-=7.5*dt;w.y+=w.v*dt;
        if(w.y<0){w.y=0;if(!w.landed){w.landed=true;sound('thud_b',.35,1.7);s.earF[0]=s.earF[1]=0;s.earT[0]=s.earT[1]=3;}w.v=abs(w.v)>.7?-w.v*.32:0;}
      } else {w.v+=6*dt;w.y+=w.v*dt;if(w.y>1.6){w.g.removeFromParent();continue;}}
      w.g.position.y=w.y;w.g.rotation.set(0,0,w.y*.35);
    }
    const phone=worn.headset;
    if(phone?.g.parent && phone.on && phone.landed) {          // the cups hold his ears out sideways
      const k=min(1,(phone.t-.4)*6);
      if(k>0){horse.B.earR.rotation.set(.85*k,.2*k,.1);horse.B.earL.rotation.set(-.85*k,-.2*k,.1);}
    }
  }
  function call(on) {
    if(kept.hat)wear('hat',strawHat,!on);
    wear('headset',headset,on);
  }

  // ── messages ──
  // The rides between missions are long, so people leave him messages. They play in his ears as he goes, one to a ride or
  // two on the longest; nothing in them has to be remembered. None of the callers has worked out that he is a horse.
  const did=id=>(story2.mission?.done?.[id]??0)>0,past=id=>id in (story2.mission?.done??{}),read=id=>story2.papers.has(id);
  const MESSAGES=[
    ['gus','Gus Varga',()=>did('gus') && past('flyers') && !past('course'),['This is Gus Varga. Somebody’s been at my front door.','I found a hoofprint on the step. I’ve put a bucket over it.','I’m not angry. I just want to know who sent a horse.']],
    ['sandra1','Wrong number',()=>past('flyers') && !past('course'),['Hello, Sandra? It’s about the fish tank.','It’s come. It’s bigger than we said.']],
    ['dale','Dale',()=>did('course') && !past('sheep'),['It’s Dale. About the ski jump.','That was a ramp for logs. Nobody was meant to go off it.','How was it?']],
    ['sandra2','Wrong number',()=>past('course') && !read('earl-log') && read('flyer'),['Sandra, it’s the fish tank again.','It’s in your kitchen. We had to take the door off.','And the wall.']],
    ['earl','Earl',()=>did('sheep') && !past('tail'),['This is Earl. Seventeen in the fold. I’ve counted twice.','Linda’s looking at the gate.',['Sixteen.',7]]],
    ['ann','Ann Pruitt',()=>past('tail') && !past('ducks'),['It’s Ann. I just wanted to say thank you for doing this.','You don’t say much on the phone. I like that. The last one never stopped.','There’s a pie in the freezer. Help yourself.']],
    ['lily','Lily Pruitt',()=>read('letter-pier') && !past('storm'),['It’s Lily. I looked up how old horses get.','The oldest one ever was sixty-two. He was called Old Billy.','Juniper’s twenty-six. That’s hardly anything.']],
    ['dale2','Dale',()=>past('storm') && !past('hay'),['It’s Dale. I’m by the falls with the hay. No rush.','The truck’s making a noise. It might be me.']],
    ['sandra3','Wrong number',()=>past('storm') && !past('hay'),['Sandra, it’s in. It looks lovely.','We’ve filled it.','Sandra, where did you want the fish?']],
  ];
  let riding=0,gap=0,message=null;const ears=new T.Vector3();
  const overHim=v=>{horse.B.head.getWorldPosition(ears);return v.set(ears.x,ears.y+.75,ears.z);};
  function messages(dt) {
    if(message){if(!talking() && !quests.cur && !quests.busy){message=null;gap=22;call(false);}return;}
    gap-=dt;riding=abs(s.v)>2.6 && !s.swim?riding+dt:0;
    if(riding<5 || gap>0 || !quests.on || quests.cur || quests.far<230 || story2.ending || story2.mare.where==='following' || dog.active || talking() || busy())return;
    const next=MESSAGES.find(([id,,when])=>!seen['msg-'+id] && when());
    if(!next)return;
    message=next[0];once('msg-'+next[0]);call(true);sound('phone',.2);
    next[3].forEach((l,i)=>say(next[1],[].concat(l)[0],overHim,i?[].concat(l)[1]??.35:1.5));
  }

  // ── places ──
  function prop([x,z],build,solids) {
    const g=new T.Group();g.position.set(x,ground(x,z),z);g.visible=false;scene.add(g);
    const b=builder(g);build(b,g);b.finish(true);
    const base=new T.Group();base.position.set(x,0,z);solids?.(base);
    return {x,z,g};
  }
  // Facing the nearest trail, so a rider on it sees the front.
  function facing(x,z) {
    let best=1e9,to=[x+1,z];
    for(const path of trails)for(const p of path){const d=hypot(p[0]-x,p[1]-z);if(d<best){best=d;to=p;}}
    return atan2(to[0]-x,to[1]-z);
  }
  let hat;
  const crow=prop(SCARECROW,(b,g)=>{
    g.rotation.y=facing(...SCARECROW);
    b.box(0,1,0,.09,2.2,.09,0x7a5840);b.box(0,1.55,.02,1.75,.08,.08,0x7a5840);
    b.box(0,1.3,.03,.56,.72,.26,0x3f6b8a);b.part('box',-.5,1.53,.03,.52,.2,.2,0x3f6b8a,.06);b.part('box',.5,1.53,.03,.52,.2,.2,0x3f6b8a,-.06);
    b.box(.12,1.2,.17,.17,.17,.02,0xc9853c);b.box(-.13,1.42,.17,.13,.14,.02,0xa23c33);
    b.box(-.14,.72,.03,.22,.52,.2,0x6d5a43);b.box(.14,.72,.03,.22,.52,.2,0x6d5a43);
    for(const q of [-1,1])for(let i=0;i<5;i++){b.part('box',q*(.8+.03*i),1.55-.05*(i-2),.03+.03*(i%2),.24,.018,.018,0xdcb765,q*(i-2)*.24);b.part('box',q*.14+(i-2)*.04,.42,.03,.016,.2,.016,0xdcb765,(i-2)*.16);}
    b.part('sphere',0,1.95,.03,.19,.22,.19,0xd8c394);
    b.box(-.07,1.99,.205,.05,.05,.02,0x2b211b);b.box(.07,1.99,.205,.05,.05,.02,0x2b211b);b.part('box',0,1.87,.205,.13,.018,.02,0x2b211b,.12);
    hat=strawHat();hat.position.set(0,2.09,.02);hat.rotation.set(.08,0,-.1);g.add(hat);
  },o=>solid(o,0,0,.6,.6,2.2));
  const privy=prop(OUTHOUSE,(b,g)=>{
    g.rotation.y=facing(...OUTHOUSE);
    b.box(0,1.15,0,1.35,2.3,1.35,0x8a6a4a);
    for(let i=-2;i<=2;i++)b.box(i*.26,1.15,.685,.22,2.28,.03,i%2?0x7c5e41:0x95744f);
    b.box(0,1.05,.71,.82,1.95,.05,0xb23a2c);b.box(.3,1.05,.745,.05,.16,.03,0x2b2e31);
    b.part('disc',0,1.68,.735,.13,.02,.13,0x1c1a18,0,0,PI/2);b.part('disc',.055,1.71,.742,.11,.02,.11,0xb23a2c,0,0,PI/2);
    b.part('box',0,2.44,0,1.75,.09,1.75,0x5b6266,0,0,.13);
    b.box(-.95,.32,.3,.42,.64,.42,0x6d5a43);b.box(-.95,.69,.3,.26,.1,.26,0xf3ede0);
  },o=>solid(o,0,0,1.5,1.5,2.5));
  const paint=document.createElement('canvas');paint.width=512;paint.height=384;
  const board=new T.CanvasTexture(paint);board.colorSpace=T.SRGBColorSpace;board.anisotropy=4;
  let shownSpeed='';
  const radar=prop(SIGN,(b,g)=>{
    g.rotation.y=facing(...SIGN);
    for(const q of [-.8,.8])b.box(q,1.15,-.1,.12,2.3,.12,0x7a5840);
    b.box(0,1.95,0,2.1,1.56,.07,0xf3ede0);
    const face=new T.Mesh(new T.PlaneGeometry(2,1.48),new T.MeshLambertMaterial({map:board,emissive:0xffffff,emissiveMap:board,emissiveIntensity:.5}));face.position.set(0,1.95,.04);g.add(face);
  },o=>solid(o,0,0,2,.5,2.7));
  function speedSign(d) {
    const v=d<55?round(abs(s.v)*3.6):0,note=d>=55?'':v<1?'NOBODY STOPS HERE, GREGORY':v<9?'THANK YOU, GREGORY':v<24?'EASY, GREGORY':'THIS IS A RAIL YARD, GREGORY';
    if(v+note===shownSpeed)return;shownSpeed=v+note;
    const c=paint.getContext('2d');c.fillStyle='#f6f1e2';c.fillRect(0,0,512,384);c.strokeStyle='#20231f';c.lineWidth=10;c.strokeRect(14,14,484,356);
    c.fillStyle='#20231f';c.textAlign='center';c.font='bold 50px Arial,sans-serif';c.fillText('YOUR SPEED',256,82);
    c.font='bold 190px Arial,sans-serif';c.fillStyle=v>=24?'#b3261e':'#20231f';c.fillText(v,256,262);
    c.fillStyle='#20231f';c.font='bold 27px Arial,sans-serif';c.fillText(note,256,318);c.font='italic 24px Georgia,serif';c.fillText('Dale',440,352);
    board.needsUpdate=true;
  }

  // ── the duck: comes down when he is properly swimming, rides until he is out ──
  let bird=null;const seat=new T.Vector3(),from=new T.Vector3();
  function duckling(dt) {
    if(!bird) {
      if(s.swim>.95){kept.swum=(kept.swum??0)+dt;}
      if(!(kept.swum>5) || s.swim<.95 || kept.duck || busy())return;
      kept.duck=true;bird={g:duck(),t:0,mode:'in',yaw:0};scene.add(bird.g);
      from.set(-9,7,9);
    }
    const {g}=bird,{head,wings}=g.userData,c=cos(s.yaw),n=sin(s.yaw);bird.t+=dt;
    (horse.B.hips??horse.group).getWorldPosition(seat);seat.y+=bird.up??=.2;
    let flap=0;
    if(bird.mode==='in') {
      const k=min(1,bird.t/2.6),e=1-(1-k)*(1-k);
      g.position.set(seat.x+(1-e)*(from.x*c+from.z*n),seat.y+(1-e)*from.y,seat.z+(1-e)*(-from.x*n+from.z*c));
      g.rotation.set(0,s.yaw+(1-e)*.8,.25*sin(k*PI));flap=1;
      if(k===1){bird.mode='ride';bird.t=0;sound('hoof_a',.12,2);if(once('duck'))say('A duck','Other side, please.',v=>v.copy(g.position).setY(g.position.y+.62),.5);}
    } else if(bird.mode==='ride') {
      g.position.copy(seat);g.rotation.set(0,s.yaw,.03*sin(s.stroke*2));
      if(!abs(s.v) && !bird.told && bird.t>14 && !talking() && !quests.cur){bird.told=true;say('A duck','I’m not paying for waiting.',v=>v.copy(g.position).setY(g.position.y+.62));}
      if(!s.swim || s.crash || s.fall){bird.dry=(bird.dry??0)+dt;if(bird.dry>.4 && once('duckpaid'))say('A duck','Keep the change.',v=>v.copy(g.position).setY(g.position.y+.62));if(bird.dry>2.4){bird.mode='out';bird.t=0;from.copy(g.position);bird.yaw=s.yaw+.35;}}
    } else {
      const t=bird.t;flap=1;
      g.position.set(from.x+cos(bird.yaw)*(1.2*t+1.1*t*t),from.y+1.5*t+.25*t*t,from.z-sin(bird.yaw)*(1.2*t+1.1*t*t));g.rotation.set(0,bird.yaw,.3);
      if(t>6){g.removeFromParent();g.traverse(o=>{o.geometry?.dispose();});bird=null;return;}
    }
    head.rotation.set(0,flap?0:.7*sin(bird.t*.8)*(sin(bird.t*.31)>0?1:.2),0);
    wings.forEach((w,i)=>{const q=i?1:-1;w.rotation.x=flap?q*(-.35+.95*sin(bird.t*26)):q*1.32;w.scale.z=flap?1:.55;w.position.set(flap?0:-.02,flap?.14:.15,q*(flap?.06:.092));});
  }

  // ── out of the water he shakes it off, and so does the dog ──
  const N=130,drops=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xdcebf0,size:.045,transparent:true,opacity:.85,depthWrite:false}));
  const P=new Float32Array(N*3).fill(-99),V=new Float32Array(N*3);drops.geometry.setAttribute('position',new T.BufferAttribute(P,3));drops.frustumCulled=false;drops.visible=false;scene.add(drops);
  let shake=-1,flying=0,nextDrop=0;
  function fling(x,y,z,r,n) {
    flying=1.6;drops.visible=true;
    while(n--){const i=3*(nextDrop++%N),a=Math.random()*2*PI,f=1.4+Math.random()*2.4;P[i]=x+cos(a)*r;P[i+1]=y+(Math.random()-.3)*r;P[i+2]=z+sin(a)*r;V[i]=cos(a)*f;V[i+1]=1+Math.random()*2.4;V[i+2]=sin(a)*f;}
  }
  function water(dt) {
    if(s.swim>.8){kept.wet=true;shake=-1;}
    else if(kept.wet && !s.swim && shake<0 && abs(s.v)<1.9 && !s.crash && !s.flight && !s.fall && region(s.x,s.z)){kept.wet=false;shake=0;sound('snort',.4);}
    if(shake>=0) {
      shake+=dt;const k=max(0,sin(min(1,shake/1.5)*PI)),w=sin(shake*34)*k;
      horse.B.neck1.rotation.x+=.1*w;horse.B.neck3.rotation.x+=.16*w;horse.B.head.rotation.x+=.34*w;if(horse.B.ribs)horse.B.ribs.rotation.x+=.07*sin(shake*34-1)*k;
      if(k>.3)fling(s.x,ground(s.x,s.z)+1.35,s.z,.5,2);
      if(shake>1.5)shake=-1;
    }
    if(dog.ready && !dog.active) {
      if(dog.swimming)kept.dogWet=true;
      else if(kept.dogWet && dog.state.v<.1 && dog.shake()){kept.dogWet=false;kept.dogShake=1.1;}
      if(kept.dogShake>0){kept.dogShake-=dt;fling(dog.state.x,dog.height()+.35,dog.state.z,.22,1);
        if(kept.dogShake<=0 && once('dogswam')){if(busy())say('The dog','I could touch the bottom the whole time.',dogHead,.6);else aside('I could touch the bottom the whole time.',.4);}}
    }
    if(flying>0) {
      flying-=dt;for(let i=0;i<N*3;i+=3){V[i+1]-=9.8*dt;P[i]+=V[i]*dt;P[i+1]+=V[i+1]*dt;P[i+2]+=V[i+2]*dt;}
      drops.geometry.attributes.position.needsUpdate=true;if(flying<=0){drops.visible=false;P.fill(-99);}
    }
  }
  const region=(x,z)=>ground(x,z)>-.98;

  // ── the dog's seven bones (bones.js) ──
  const digs=bones({scene,dog,horse,sound,say,aside,busy:()=>busy(),talking,quests,filmed,camera,seen});
  // ── the pipe behind Orchard Hill (pipe.js) ──
  const pipe=drain({scene,camera,canvas,film,dog,horse,sound,say,busy:()=>busy(),talking,quests,seen,audio,place,gait});

  // ── things to come across (wonders.js) ──
  const wild=wonders({scene,dog,horse,daylight,sound,say,aside,once,busy:()=>busy(),talking,quests,seen,prop,solid,camera,film,filmed,seat:digs.seat,digging:()=>digs.close,canvas,woods,gait,behind,place});

  // ── Walt's boat, out on the lake (boat.js) ──
  const rower=boat({scene,dog,horse,say,once,busy:()=>busy(),talking,quests,seen,camera,filmed,splash,sound});

  // ── what sets each one off ──
  const busy=()=>film.active || film.scene || show?.busy || quests.busy || quiet() || rower.o.mode!=='rest' && !rower.asking || !!s.crash || !!s.fall || !!wrecks()?.active;
  const T0={walk:0,stand:0,run:0};let hurt=false;
  function chatter(dt) {
    const D=dog.state,d=hypot(D.x-s.x,D.z-s.z),v=abs(s.v),with_=dog.ready && !dog.active && !dog.post && d<6;
    T0.walk=with_ && s.gait===1 && v>.4?T0.walk+dt:0;
    T0.stand=with_ && v<.05?T0.stand+dt:0;
    T0.run=v>8.5?T0.run+dt:0;
    if(s.crash || s.fall)hurt=true;
    if((rest-=dt)>0 || talking() || quests.cur || story2.mare.where==='following' || busy())return;
    if(T0.walk>3 && !seen.butt){once('butt');return aside('Do you sniff butt too? Or is that just me?',.4);}
    if(hurt && v<1 && dog.ready && !dog.active && d<14){hurt=false;if(once('fell'))aside('I saw that. I won’t tell anyone. Nobody ever asks me.',.4);return;}
    if(T0.run>7 && dog.ready && !dog.active && d<45 && !seen.chase){once('chase');say('The dog','WHAT ARE WE CHASING?',dogHead);say('The dog','I’M GOING TO BITE IT.',dogHead,.7);return;}
    if(T0.stand>22 && hypot(s.x,s.z)>200 && !seen.lost){once('lost');return aside('Are we lost? It’s fine. I’ve peed on everything since the farm.',.4);}
    // somebody else's horse (stable.js), and then his own again
    const as=seen.mount||'own';
    if((T0.walk>1.5 || T0.stand>1.5) && RODE[as] && (as!=='own' || Object.keys(seen).some(k=>k.startsWith('rode-'))) && once('rode-'+as))return aside(RODE[as],.3);
    if(with_ && (digs.talk(T0) || wild.talk(dt,T0)))return;
    const h=daylight.t*24;
    if(T0.stand>6 && (h>21 || h<4) && !seen.moon){once('moon');return aside('The moon’s back. I told you barking works.',.4);}
  }
  function strangers() {
    if(talking() || busy())return;
    const near=(p,r)=>hypot(p.x-s.x,p.z-s.z)<r;
    if(near(crow,4.4) && !seen.hat) {
      once('hat');const top=over(crow.x,crow.z,2.75);
      say('A scarecrow','Take the hat. Please. The crows have started bringing me food.',top);
      setTimeout(()=>{hat.visible=false;kept.hat=true;wear('hat',strawHat,true);say('A scarecrow','Oh, that’s much better on you.',top,1.1);},4600);
      return;
    }
    if(near(privy,6)) {
      const top=over(privy.x,privy.z,3);kept.in=(kept.in??0)+1/60;
      if(!seen.privy){once('privy');return say('Someone inside','Occupied.',top);}
      if(!seen.privy2 && kept.in>5){once('privy2');return say('Someone inside','Still occupied.',top);}
      if(!seen.privy3 && kept.away){once('privy3');return say('Someone inside','Have you got any paper? Not one of Walt’s.',top);}
    } else if(!near(privy,45) && seen.privy)kept.away=true;
    if(quests.cur)return;
    const cows=sites.get('pump')?.stock?.all,sheep=sites.get('fold')?.stock?.all;
    const closest=list=>[...list].sort((a,b)=>hypot(a.x-s.x,a.z-s.z)-hypot(b.x-s.x,b.z-s.z));
    if(cows && !seen.cows){const [a,b]=closest(cows);if(near(a,12)){once('cows');say('A cow','Has anyone told him about the milking?',v=>over(a.x,a.z,2.2)(v));say('Another cow','Nobody tell him about the milking.',v=>over(b.x,b.z,2.2)(v),.4);return;}}
    if(sheep && !seen.sheep){const a=sheep[3],b=closest(sheep).find(q=>q!==a);if(near(a,24)){once('sheep');const A=v=>over(a.x,a.z,1.5)(v);say('Linda','WOLF!',A);say('Another sheep','That’s a horse, Linda.',v=>over(b.x,b.z,1.5)(v),.3);say('Linda','WOLF!',A,.5);}}
  }
  if(seen.hat){hat.visible=false;kept.hat=true;wear('hat',strawHat,true);worn.hat.y=0;worn.hat.landed=true;}

  // One of the cows at the windpump lows now and then while he is about, and the sheep at the fold answer each other.
  const herds=[{at:'pump',calls:[['moo_a',1.75],['moo_b',1.3],['moo_c',1.85]],wait:1,rest:[13,24]},{at:'fold',calls:[['baa_a',1.05],['baa_b',.97],['baa_c',1.95]],wait:1,rest:[6,13]}];
  function lowing(dt) {
    for(const h of herds) {
      if((h.wait-=dt)>0)continue;
      h.wait=1.5;const herd=sites.get(h.at)?.stock;if(!herd || film.active)continue;
      const about=herd.all.map((a,i)=>[hypot(a.x-s.x,a.z-s.z),i]).filter(q=>q[0]<95);if(!about.length)continue;
      const [d,i]=about[Math.random()*about.length|0],[name,secs]=h.calls[Math.random()*3|0],rate=.92+.15*Math.random();
      herd.low(i,secs/rate);sound(name,.7*(1-d/100)**1.5,rate);h.wait=h.rest[0]+h.rest[1]*Math.random();
    }
  }

  function update(dt) {
    for(const p of [crow,privy,radar])p.g.visible=hypot(p.x-s.x,p.z-s.z)<380;
    if(radar.g.visible)speedSign(hypot(radar.x-s.x,radar.z-s.z));
    if((film.active && !shot && !quests.cur?.shot && !window.brushing?.open) || film.scene){el.hidden=true;} else {if(line)el.hidden=false;words(dt);}
    duckling(dt);water(dt);chatter(dt);strangers();messages(dt);digs.update(dt);wild.update(dt);rower.update(dt);pipe.update(dt);lowing(dt);
    dressing(dt);
  }
  return {update,call,seen,say,worn,digs,wild,rower,pipe,props:{crow,privy,radar},get bird(){return bird;},get line(){return line;},get message(){return message;},idle(){gap=0;rest=60;}};
}
