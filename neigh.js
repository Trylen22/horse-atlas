// His voice, on a key and a button. He puts his head up and calls, and whatever is in earshot answers: the hills, the
// dog, the cows, the sheep, a train. Then he looks toward whoever it was.
//   call()      once; three in a row, standing, and he goes up on his hind legs
//   pose(A)     the neck and head for it, added to what they are doing (index.html, the neck pose)
//   ANSWERS     who can hear him: where they are, how far it carries, how long they take, what they do about it
import * as T from 'three';
import {ground} from './valley.js';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {CROSSING} from './gary.js';
import {TOLL} from './goat.js';
import {up as rear} from './cheer.js';

const {sin,cos,hypot,atan2,min,max,PI,exp,random,round}=Math;
export const ECHO=[-295,-2500],PINES=170;
const EARL=[-898,-608],BARN=[-8,-29],ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);},wrap=a=>atan2(sin(a),cos(a));
const HILLS=[ECHO,[-1040,-2360],[1080,-1880],[480,-2330],[480,-2040]],HOURS=['midnight','one','two','three','four','five','six','seven','eight','nine','ten','eleven'];

export function neigh({canvas,camera,scene,horse,dog,fun,quests,sites,rail,herd,daylight,sound,busy,playing}) {
  const s=horse.state,D=dog.state,I=horse.idle,seen=story2.moments,wild=()=>fun.wild;
  const once=id=>{if(seen[id])return false;seen[id]=1;saveStory();return true;};
  const far=p=>p?hypot((p.x??p[0])-s.x,(p.z??p[1])-s.z):1e9,over=(x,z,h)=>v=>v.set(x,ground(x,z)+h,z);
  let t=9,rest=0,row=0,since=9,turn=0,toward=null,was=-1,puffs=0;const later=[];
  const free=()=>!quests.cur && !quests.busy && !fun.line;
  const near=(at,r)=>{const all=sites.get(at)?.stock?.all;if(!all)return null;let i=-1,best=r;all.forEach((a,k)=>{const d=far(a);if(d<best){best=d;i=k;}});return i<0?null:{i,d:best,a:all[i],all,low:(...q)=>sites.get(at).stock.low(...q)};};
  const quiet=(d,r,v)=>v*max(0,1-d/r)**1.2;
  // Several of a herd, one after another.
  function chorus(h,calls,n,r,vol) {
    const order=h.all.map((a,i)=>[far(a),i]).sort((a,b)=>a[0]-b[0]).slice(0,n);
    order.forEach(([d,i],k)=>after(k*(.32+.3*random()),()=>{const [name,secs]=calls[(k+(random()*3|0))%calls.length],rate=.9+.2*random();h.low(i,secs/rate);sound(name,quiet(d,r*1.25,vol),rate);}));
  }
  const after=(secs,go)=>later.push({t:secs,go});
  const ANSWERS=[
    {id:'mare',wait:1.3,at:()=>story2.mare.where==='following' && story2.mare.x!=null?[story2.mare.x,story2.mare.z]:null,r:170,go(d){sound('nicker',max(.15,.7-d/200),.84);}},
    {id:'cows',wait:1.2,at:()=>near('pump',85)?.a,r:85,go() {
      const h=near('pump',95);if(!h)return;chorus(h,[['moo_a',1.75],['moo_b',1.3],['moo_c',1.85]],3,95,.75);
      if(free() && seen.cows && once('callCows')){fun.say('A cow','He’s doing the voice again.',over(h.a.x,h.a.z,2.2),1.9);fun.say('Another cow','Don’t encourage him.',over(h.a.x,h.a.z,2.2),.4);}
    }},
    {id:'sheep',wait:.9,at:()=>near('fold',95)?.a,r:95,go() {
      const h=near('fold',105);if(!h)return;chorus(h,[['baa_a',1.05],['baa_b',.97],['baa_c',1.95]],6,105,.75);
      if(free() && seen.sheep && once('callSheep')){const A=over(h.a.x,h.a.z,1.5);fun.say('Linda','WOLF!',A,1.6);fun.say('Another sheep','Same horse, Linda.',A,.3);}
    }},
    {id:'goat',wait:1.1,at:()=>TOLL,r:75,go(d){sound('goat_a',quiet(d,95,.7),.95);after(1.5,()=>sound('goat_b',quiet(d,95,.6),1));}},
    {id:'train',wait:1.5,at:()=>rail && !rail.riding && rail.away<800 && rail.v>1?rail.where:null,r:800,go(){rail.hail();if(free() && once('callTrain'))fun.say('The dog','You said hello to a train. It said it back.',null,2);}},
    {id:'balloon',wait:1,at:()=>wild().ship && wild().ship.mode!=='talk'?wild().ship:null,r:220,go(){const o=wild().ship;if(o && free() && once('callShip'))fun.say('A man in a balloon','IS THAT A YES?',v=>v.set(o.x,o.y+2.3,o.z),.2);}},
    {id:'privy',wait:.9,at:()=>seen.privy?fun.props.privy:null,r:26,go(){const p=fun.props.privy;if(free() && once('callPrivy'))fun.say('Someone inside','There’s a line. Get in it.',over(p.x,p.z,3),.1);}},
    {id:'crow',wait:.9,at:()=>seen.hat?fun.props.crow:null,r:24,go(){const p=fun.props.crow;if(free() && once('callCrow'))fun.say('A scarecrow','Bless you.',over(p.x,p.z,2.75),.1);}},
    {id:'duck',wait:.5,at:()=>fun.bird?.mode==='ride'?s:null,r:9,go(){if(free() && once('callDuck'))fun.say('A duck','Not in my ear.',v=>(horse.B.hips??horse.group).getWorldPosition(v).setY(v.y+.8),.1);}},
    // Gary does a horse. It isn't a bad one.
    {id:'gary',wait:3.1,at:()=>seen.gary && !wild().gary?.out?CROSSING:null,r:PINES,go(d){sound('whinny',.42*(1-.6*d/PINES),.56);if(free() && once('callGary'))fun.say('The dog','That was Gary. He’s been practising.',null,2.9);}},
    {id:'earl',wait:1.4,at:()=>daylight.night>.7?EARL:null,r:110,go() {
      if(!free() || seen.callEarl)return;const h=round(daylight.t*24)%24;seen.callEarl=1;saveStory();
      sound('door',.2,1.1);fun.say('Earl',h===0?'It’s midnight!':h<5?`It’s ${HOURS[h]} in the morning!`:`It’s ${HOURS[h%12]} at night!`,over(...EARL,3.4),.6);
    }},
    {id:'herd',wait:1.6,at:()=>herd()?.horses?.length?herd().horses[0].state??herd().horses[0]:null,r:210,go(d){[.9,1.12,.82].forEach((k,i)=>after(i*.55,()=>sound('nicker',quiet(d,240,.5),k)));}},
    {id:'barn',wait:1.3,at:()=>BARN,r:62,go(d){[1.1,.88,1.24].forEach((k,i)=>after(i*.6,()=>sound(i===1?'whinny':'nicker',quiet(d,85,i===1?.16:.4),k)));if(free() && once('callBarn'))fun.say('The dog','That’s the six in the barn. One of them said a word.',null,2.4);}},
  ];
  // The hills give it back, high up more than once. On Granite Ridge there is one more than there should be.
  function hills() {
    const d=min(...HILLS.map(far)),own=far(ECHO)<150,n=d<170?3:1;
    for(let i=0;i<n;i++)after(1.15+1.05*i,()=>sound('whinny',(n>1?.2:.055)*.52**i,.985-.012*i));
    if(!own)return;
    after(5.6,()=>{sound('whinny',.3,.74);toward={x:ECHO[0]+60,z:ECHO[1]-190,t:3.4};
      if(free() && once('echo')){fun.say('The dog','You called once.',null,2.3);fun.say('The dog','That was four.',null,.7);}});
  }
  const DOG=[[1,'What? What is it? Who’s there?'],[5,'I can do that. Mine’s shorter.'],[12,'You’ve got a good one. I tell people.']];
  function answer() {
    seen.neighs=(seen.neighs??0)+1;later.length=0;hills();
    const heard=ANSWERS.map(o=>{let p=null;try{p=o.at();}catch{}return {o,p,d:far(p)};}).filter(q=>q.d<q.o.r).sort((a,b)=>a.d/a.o.r-b.d/b.o.r).slice(0,3);
    for(const {o,p,d} of heard)after(o.wait+min(.9,d/340),()=>{o.go(d);if(o.id!=='duck' && toward===null)toward={x:p.x??p[0],z:p.z??p[1],t:3};});
    if(dog.ready && !dog.active && far(D)<26) {
      const next=DOG[seen.callDog??0],word=!heard.length && next && seen.neighs>=next[0]?next:null;                    // (his own remarks only when nobody else has any)
      if(word || !heard.length && random()<.75)after(.95,()=>{if(!dog.post && !dog.guide)dog.speak();if(word && free()){seen.callDog=(seen.callDog??0)+1;fun.say('The dog',word[1],null,.5);}});
    }
    return heard.map(q=>q.o.id);
  }
  // ── the breath of it ──
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),fade=g.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(255,255,255,.75)');fade.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=fade;g.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(c),steam=[...Array(9)].map(()=>{const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,opacity:0}));o.visible=false;o.userData={t:9,v:new T.Vector3()};scene.add(o);return o;});
  const mouth=v=>horse.B.head.localToWorld(v.set(.53,-.36,0));
  function puff() {
    const o=steam.find(o=>!o.visible);if(!o)return;mouth(o.position);const a=s.yaw;
    o.userData.v.set(cos(a)*(.9+s.v)+.3*(random()-.5),.25+.2*random(),-sin(a)*(.9+s.v)+.3*(random()-.5));o.userData.t=0;o.visible=true;
  }
  function breath(dt) {
    if(puffs>0 && t>.12 && (puffs-=dt*11)%1<dt*11)puff();
    for(const o of steam){if(!o.visible)continue;const u=o.userData;u.t+=dt;u.v.multiplyScalar(exp(-1.6*dt));o.position.addScaledVector(u.v,dt);const k=u.t/1.5;o.scale.setScalar(.1+.5*k);o.material.opacity=(cold()?.5:.2)*(1-k)*min(1,u.t*9);if(k>=1)o.visible=false;}
  }
  const cold=()=>{const h=daylight.t*24;return h<8.5 || h>19.5;};

  // ── the call ──
  const able=()=>!busy() && !s.crash && !s.fall;
  function call() {
    if(!able() || rest>0)return false;
    row=since<4.2?row+1:1;since=0;
    if(row>=3 && s.v<.1 && !s.gait && !I.id && !s.swim){row=0;rest=3.4;rear(horse);if(s.pendingRear)return true;}          // his own whinny goes with it, and update() hears that
    if(I.id===17 || I.id===18)I.dur=min(I.dur,I.t+1.3);                                             // up out of the grass
    rest=1.75;t=0;puffs=7;toward=null;sound('whinny',.62,.97+.06*random());answer();return true;
  }
  let on=0;
  function pose(A) {
    if(A!==horse || t>7 && on<.002)return;
    const k=ease(0,.22,t)*(1-ease(1.35,1.9,t)),listen=toward?1:0,B=A.B,shake=sin(t*41)*k;on=max(k,Math.abs(turn));
    B.neck1.rotation.z+=.3*k;B.neck2.rotation.z+=.1*k;B.head.rotation.z+=.4*k+.035*shake;B.head.rotation.x+=.03*shake;
    B.neck1.rotation.y+=.34*turn;B.neck2.rotation.y+=.3*turn;B.neck3.rotation.y+=.24*turn;B.head.rotation.y+=.16*turn;
    if(listen)B.neck1.rotation.z+=.1;
  }
  const button=document.createElement('button');button.id='neigh';button.type='button';button.setAttribute('aria-label','Neigh');button.setAttribute('aria-keyshortcuts','N');button.title='Neigh (N)';
  button.innerHTML='<svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 25c-.6-7 1-13.500 6.200-17.200L10.600 4l2.700 2.500c3 .2 4.600 1.700 5.600 3.900l2.500 4.300c.6 1.200-.2 2.700-1.600 2.900l-1.700.2-3.800-1.700c-.8 2 .2 5.200 1.300 8.900z" fill="currentColor"/><path d="M22.600 8.600c1 .9 1.600 2.100 1.700 3.500M21.600 5.200c2.700 1.300 4.700 3.800 5 6.900" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg>';
  canvas.after(button);button.addEventListener('pointerdown',e=>e.stopPropagation());
  button.addEventListener('click',()=>{if(playing()){call();button.blur();}});
  function update(dt) {
    t+=dt;since+=dt;rest-=dt;button.hidden=!playing();
    if(s.rear>=0 && was<0 && !busy()){puffs=7;toward=null;answer();}was=s.rear;                             // he does it going up as well
    for(let i=later.length-1;i>=0;i--)if((later[i].t-=dt)<=0){const [o]=later.splice(i,1);o.go();}
    if(toward && (toward.t-=dt)<0)toward=null;
    const to=toward && s.v<2.4 && !I.id?max(-1.15,min(1.15,wrap(atan2(-(toward.z-s.z),toward.x-s.x)-s.yaw))):0;turn+=(to-turn)*(1-exp(-3.2*dt));
    breath(dt);
  }
  return {call,pose,update,answer,ANSWERS,get resting(){return rest>0;},get waiting(){return later.length;},get looking(){return turn;}};
}
