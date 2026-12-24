// Going to sleep. After dark, standing somewhere quiet, he can lie down till morning: the dog turns round and lies down
// beside him, the night goes over in a few seconds, and there is a line about what he dreamt. The same clock takes him
// to the next train when he is waiting at a station (train.js `next`).
import * as T from 'three';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {wait} from './cinema.js';
import {ground,wet,nearby,walkable,line as rails} from './valley.js';

const {sin,cos,PI,hypot,abs,min,max}=Math,smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};
const WAKE=.2625,DAWN=Math.atan2(-.97,-.24);                    // when he wakes, and the heading the sun comes up on (daynight.js)
// What he dreamt. The first that is true and has not been told; then the ones that are always true, round and round.
const DREAMS=[
  [s=>s.race,'He dreamt about the train. He won again.'],
  [s=>s.gary,'He dreamt he was very small, and Gary was the usual size.'],
  [s=>s.toll2,'He dreamt he had to pay a goat to wake up.'],
  [s=>s.phone2,'He dreamt the phone was ringing. It was for the dog.'],
  [s=>s.gnome,'He dreamt somebody was standing very still behind him.'],
  [s=>s.bloom,'He dreamt he ate the whole meadow, and it said thank you.'],
  [s=>s.fell,'He dreamt he fell off something. He has had practice.'],
];
const ALWAYS=['He dreamt he was a slightly bigger horse.','He dreamt there was one gate, and it was open.','He dreamt of a field exactly like this one, but with a better view of the other field.',
  'He dreamt he could talk. Nobody asked him anything.','He dreamt about hay. It was a good one.','He dreamt he was late, and had no idea for what.'];
const UP=['You run in your sleep. You never get anywhere.','I kept watch. Mostly I watched my eyelids.','You snore. Don’t stop. It keeps the owls off.'];
const WAITED=['He waited for the train. A fly waited with him.','He read the timetable. He can’t read. It took a while.','He stood there. He is very good at it.'];

export function sleeping({camera,canvas,film,horse,dog,daylight,quests,fun,woods,rail,tales,sound,hush,gait,place,quiet}) {
  const s=horse.state,I=horse.idle,seen=story2.moments;
  const ask=document.createElement('button');ask.id='bed';ask.className='act';ask.hidden=true;film.host.append(ask);
  const line=document.createElement('div');line.id='dream';line.setAttribute('role','status');line.innerHTML='<p></p>';film.host.append(line);
  let still=0,look=0,offer=null,busy=false,skip=false,release=[];const at=new T.Vector3(),box=[];
  const beat=secs=>skip?Promise.resolve():Promise.race([wait(secs),new Promise(r=>release.push(r))]);
  const dark=()=>{const h=daylight.t*24;return h>20.4 || h<4.7;};
  const room=()=>{box.length=0;if(wet(s.x,s.z) || nearby(s.x,s.z,1.9,box).length)return false;for(let a=0;a<6.3;a+=.8){const x=s.x+1.7*cos(a),z=s.z+1.7*sin(a);if(!walkable(x,z) || woods.blocked(x,z) || abs(ground(x,z)-ground(s.x,s.z))>.75)return false;}return true;};
  const calm=()=>quests.on && !quests.cur && !quests.busy && !film.active && !film.scene && (story2.ending || !['following','barn'].includes(story2.mare.where)) && !tales?.vigil && !(tales?.busy) && !fun.line && !quiet() && dog.ready && !dog.post
    && !(s.swim || s.crash || s.fall || s.flight) && !horse.motor && !(quests.aim && quests.far<14) && ![...film.host.querySelectorAll('.act')].some(b=>b!==ask && !b.hidden);

  // Where to look from: low, the light coming up behind him, and nothing much in the way.
  function seat(h,far) {
    let best=null;
    for(const turn of [0,.3,-.3,.6,-.6,.95,-.95,1.4,-1.4]) {
      const a=h+turn,u=cos(a),w=-sin(a),x=s.x-u*far,z=s.z-w*far;let bad=abs(turn)*2.2;
      for(let e=0;e<1;e+=.1)if(woods.blocked(x+(s.x-x)*e*.8,z+(s.z-z)*e*.8))bad+=4;
      for(let q=0;q<6.3;q+=.8)if(woods.blocked(x+1.6*cos(q),z+1.6*sin(q)))bad+=2;
      for(let d=-far+1;d<9;d+=1.5)if(abs(d)>1.6){box.length=0;bad+=1.5*min(1,nearby(s.x+u*d,s.z+w*d,.6,box).length);}
      box.length=0;bad+=3*nearby(x,z,1,box).length+3*max(0,abs(ground(x,z)-ground(s.x,s.z))-1.2);
      for(let d=6;d<60;d+=6){if(woods.blocked(s.x+u*d,s.z+w*d))bad+=.4;if(ground(s.x+u*d,s.z+w*d)>ground(s.x,s.z)+1.5+d*.16)bad+=.6;}
      if(!best || bad<best.bad)best={bad,a,u,w};
    }
    return best;
  }
  // The clock run on from one hour to another while the scene plays, slow at both ends.
  function run(to,secs) {
    const from=daylight.t,go=(to-from+1)%1,t0=performance.now();
    return new Promise(done=>{const step=()=>{if(!busy || skip)return done();const k=(performance.now()-t0)/1000/secs;daylight.set((from+go*smooth(k))%1);if(k<1)requestAnimationFrame(step);else done();};step();});
  }
  const tell=(text,secs)=>{line.children[0].textContent=text;line.classList.add('on');return beat(secs).then(()=>line.classList.remove('on'));};
  function dream() {
    const told=seen.dreams??=[],i=DREAMS.findIndex(([ok],i)=>!told.includes(i) && ok(seen));
    if(i>=0){told.push(i);return DREAMS[i][1];}
    const n=seen.slept??0;return ALWAYS[n%ALWAYS.length];
  }
  let asleep=false,hold=0;                                                     // seconds more the dog keeps his place, once the scene is over
  async function scene(play) {
    if(busy)return;busy=true;skip=false;release=[];ask.hidden=true;gait(0);
    const running=daylight.playing;daylight.playing=false;
    film.letterbox(true,()=>{skip=true;for(const r of release)r();});document.activeElement?.blur?.();
    try{await play();}catch(e){console.error(e);}
    finally{line.classList.remove('on');film.end();film.letterbox(false);if(!hold)dog.post=null;daylight.playing=running;busy=false;still=-3;film.fade(0,.8);saveStory();}
  }
  const lie=()=>{Object.assign(I,{id:15,last:15,t:0,w:0,out:false,over:false,swapped:false,lieT:0,lieNext:1e9,dur:1e9,side:1,hold:null});};
  function bed() {
    return scene(async()=>{
      await film.fade(1,.55);hush(true);
      const v=seat(DAWN,7.2),yaw=v.a+PI/2+.22;place(s.x,s.z,yaw);s.yaw=s.headF=yaw;
      // The dog, on this side of him, by his shoulder.
      const c=cos(yaw),n=sin(yaw),dx=s.x+c*.95-v.u*1.35,dz=s.z-n*.95-v.w*1.35;dog.jump(dx-v.u*.2,dz-v.w*.2,yaw+2.6);dog.post={x:dx,z:dz,yaw:yaw+2.7};
      const y=ground(s.x,s.z),t0=performance.now();
      const pose=()=>{const k=smooth((performance.now()-t0)/15000),b=7.2+1.1*k,up=1.6+.6*smooth(((performance.now()-t0)/1000-3)/3)-.4*smooth(((performance.now()-t0)/1000-11)/3);
        return {pos:at.set(s.x-v.u*b,max(y,ground(s.x-v.u*b,s.z-v.w*b))+1.15,s.z-v.w*b).clone(),look:new T.Vector3(s.x+v.u*3,y+up,s.z+v.w*3),fov:44};};
      film.play({from:pose,to:pose,secs:60}).catch(()=>{});
      lie();film.fade(0,.9);sound('breath',.3,.7);await beat(4.6);
      beat(1.6).then(()=>{if(!skip){tell(dream(),5);asleep=true;}});
      await run(WAKE,8.6);asleep=false;
      if(skip){await film.fade(1,.25);daylight.set(WAKE);}
      hush(false);seen.slept=(seen.slept??0)+1;
      I.out=true;sound('snort',.35,.9);run(WAKE+.006,5);film.fade(0,.8);
      await beat(4.3);
      if(skip && I.id===15)Object.assign(I,{id:0,w:0,out:false,hold:null,still:0,next:14});
      I.lieNext=0;fun.say('The dog',UP[(seen.slept-1)%UP.length],null,.5);
    });
  }
  function platform(n) {
    return scene(async()=>{
      const h=Math.atan2(-(n.from[1]-s.z),n.from[0]-s.x),v=seat(h,6.4),y=ground(s.x,s.z),side=[-v.w*1.6,v.u*1.6];
      const pose=()=>({pos:at.set(s.x-v.u*6.4+side[0],y+1.75,s.z-v.w*6.4+side[1]).clone(),look:new T.Vector3(s.x+v.u*6,y+1.9,s.z+v.w*6),fov:42});
      film.play({from:pose,to:pose,secs:60,easeIn:1.2}).catch(()=>{});
      // The dog off the line, or the train will stop for him.
      let clear=null;for(let a=0;a<6.3;a+=.4){const x=s.x+2.2*cos(a),z=s.z+2.2*sin(a),d=rails.near(x,z);box.length=0;if(d>3.9 && walkable(x,z) && !nearby(x,z,.4,box).length && (!clear || d>clear[2]))clear=[x,z,d];}
      if(clear){dog.jump(clear[0],clear[1],h);dog.post={x:clear[0],z:clear[1],yaw:h};}
      await beat(1.1);const k=seen.waited=(seen.waited??0)+1;beat(.4).then(()=>{if(!skip)tell(WAITED[(k-1)%WAITED.length],4.2);});
      await run(n.t,6);if(skip){await film.fade(1,.25);daylight.set(n.t);}
      rail.resync();hold=55;film.fade(0,.6);await beat(1.6);
    });
  }
  function update(dt) {
    if(busy)return;
    if(hold>0 && ((hold-=dt)<=0 || abs(s.v)>.4 || rail.riding || rail.stop && rail.away<30)){hold=0;dog.post=null;}
    still=abs(s.v)<.05 && calm()?still+dt:min(0,still);
    if((look-=dt)<0) {
      look=.35;offer=null;
      if(still>1.2 && rails.near(s.x,s.z)>3){const n=rail?.next?.(s.x,s.z);if(n && n.secs>40)offer={text:'Wait for the train',go:()=>platform(n)};}
      if(!offer && still>2.4 && dark() && room())offer={text:'Sleep till morning',go:bed};
    }
    const on=!!offer && still>1;
    if(ask.hidden===on){ask.hidden=!on;if(on)ask.innerHTML=offer.text+' <kbd>Enter</kbd>';}
    if(on){at.set(s.x,ground(s.x,s.z)+2.75,s.z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight;ask.style.left=min(w-110,max(110,(at.x+1)*w/2))+'px';ask.style.top=min(h-140,max(w<600?312:196,(1-at.y)*h/2))+'px';}
  }
  ask.onclick=e=>{e.stopPropagation();const o=offer;if(o && !busy)o.go();};
  addEventListener('keydown',e=>{if(e.key==='Enter' && !e.repeat && !ask.hidden && !busy && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();ask.click();}},true);
  return {update,bed,platform,get busy(){return busy;},get asleep(){return asleep;},get holding(){return busy || hold>0;},get offer(){return offer?.text??null;},room};
}
