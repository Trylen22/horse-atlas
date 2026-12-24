// What to do next, always on screen: a mission has a name, an aim and a place on the map. The first one is here in
// full (the phone, the gap, the tracks); after it the places in the valley are pointed out one at a time.
// Progress is story2.mission {n, step}. Nothing here decides an ending.
import {cheer} from './cheer.js';
import * as T from 'three';
import {builder} from './scenery.js';
import {actor,dispose,drive} from './herd.js';
import {story2} from './story.js';
import {places,ground,trails} from './valley.js';
import {saveStory} from './world.js';
import {meetPeople} from './cards.js';
import {chapters} from './quests.js';
import {gusScene} from './gusscene.js';

const {hypot,atan2,min,max,PI,round,sin,cos}=Math;
const PIN={lake:[-95,-1027]};                                 // where to look, when that isn't the middle of the place: the letter is on the pier
const PHONE=[-16.6,-23.6],GAP=[3.25,-36.5],MARE=[27,-497];
const read=id=>story2.papers.has(id),has=id=>story2.evidence.has(id);
// The order of things after the first mission. A string is a mission (quests.js); a row is a place with something to read.
const PLAN=[
  'gus',
  'flyers',
  ['orchard','Lily made a flyer about Juniper. There is one on the orchard gate.',()=>read('flyer')],
  'course',
  'sheep',
  ['homestead','Earl has left his weather book out at the north well. See what he wrote for 14 November, the night Juniper got out.',()=>read('earl-log')],
  'tail',
  ['meadow','Juniper has worn a ring in the grass of the Wildflower Meadow. Look at the stone on its edge.',()=>read('letter-meadow')],
  'ducks',
  ['lake','Walt wrote letters to his wife, Martha, after she died, and hid them round the valley. Look along the pier at Juniper Lake.',()=>read('letter-pier')],
  ['forest','Dale’s logging crew keep a whiteboard up in the pines. Check it for news of Juniper. Dale calls her Gregory.',()=>read('board')],
  'storm',
  ['lookout','You’re at the ruins. Look north to the falls, then read what Lily left in the visitors’ book.',()=>read('lily-lookout') || has('lookout-view')],
  'hay',
  ['falls','Juniper is living with the wild horses behind Cascade Falls. Find the way in behind the water.',()=>read('letter-cleft')],
  ['hidden','The horses come here in the evening. Wait for them, then go to Juniper slowly.',()=>story2.mare.met],
];
const TALK=[
  'Hello? You must be the new farm hand. It’s Ann Pruitt. I hired you.',
  'This was my dad’s farm. Walt Pruitt. He died on the fourth of December. I need you to look after his horse and his dog until I can sell the place.',
  'There’s a second horse, and she’s missing. Her name’s Juniper. She’s an old chestnut mare with one white back foot. She was my mother’s.',
  'She got out through the north fence on the night of the fourteenth of November. Dad said a storm broke it.',
  {ask:[['Where is she now?','Somewhere in the valley. People keep seeing her, but nobody can catch her.'],['Is she hurt?','Not that I know of. But she’s twenty-six and her teeth are worn out. She can’t eat properly on her own.']]},
  'Dale, who logs up in the pines, thinks he heard her by that fence last night. Start at the gap and see if you can find her tracks.',
  'And shut the truck up at night. The dog’ll sleep in it if you leave it open.',
];

function printMap() {
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  g.translate(32,32);g.lineCap='round';g.strokeStyle='#fff';g.lineWidth=9;
  g.beginPath();g.ellipse(2,0,20,19,0,-2.4,2.4);g.stroke();
  g.lineWidth=5;g.beginPath();g.moveTo(-13,-6);g.lineTo(3,0);g.lineTo(-13,6);g.stroke();
  return new T.CanvasTexture(c);
}

export function missions({scene,camera,canvas,film,minimap,sound,horse,dog,daylight,create,pose,place,gait,gus,wrecks,rain,behind,jump,cue,load,splash,sites,say:aloud=()=>{},headset=()=>{}}) {
  const s=horse.state,host=film.host,el=(tag,id,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;e.hidden=true;host.append(e);return e;};
  const goal=el('div','goal','<b></b><p></p>'),pin=el('div','pin','<i></i><span></span>'),banner=el('div','banner','<small></small><h2></h2><p></p>');
  const clockEl=el('div','clock','<b></b><small></small>'),meterEl=el('div','meter','<b></b><i><u></u></i>');
  const talk=el('div','talk','<img alt=""><div><b></b><p aria-live="polite"></p><nav></nav><kbd>Enter</kbd></div>'),act=el('button','act','Answer <kbd>Enter</kbd>');
  goal.setAttribute('role','status');
  let on=false,target=null,ring=0,hold=false,shown='',ran=0,cameo=null,lead=null,tick=0;
  const mission=()=>story2.mission??=({n:1,step:'phone'});
  const go=step=>{mission().step=step;saveStory();shown='';};

  // ── the phone, on its post by the barn ──
  const post=new T.Group();post.name='Farm phone';post.position.set(PHONE[0],ground(...PHONE),PHONE[1]);scene.add(post);
  { const b=builder(post),red=0xd6382b;
    b.box(0,.95,0,.13,1.9,.13,0x5b3a24);b.box(0,1.98,.05,.62,.05,.5,0x3a4044,.0);b.box(0,1.55,.1,.44,.62,.12,0xe8dfc8);
    b.box(0,1.56,.2,.24,.36,.1,red);b.box(0,1.77,.27,.34,.07,.08,red);for(const x of [-.14,.14])b.box(x,1.73,.27,.08,.1,.1,red);
    b.part('disc',0,1.52,.26,.075,.02,.075,0xf3efe2,PI/2,0,0);b.finish(true); }
  const bell=post.children;

  // ── her tracks, from the gap to the mill ──
  const path=[[3.25,-38]];
  for(const [x,z] of trails[0]) if(z<-42 && z>-470)path.push([x,z]);
  const line=new T.CatmullRomCurve3(path.map(([x,z],i)=>new T.Vector3(x+(i?1.1*sin(i*.55):0),0,z))),length=line.getLength();
  const prints=(()=>{
    const n=(length/.62)|0,g=new T.PlaneGeometry(1,1).rotateX(-PI/2);
    const mat=new T.MeshBasicMaterial({map:printMap(),color:0xffc35a,transparent:true,depthWrite:false,toneMapped:false,fog:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    const m=new T.InstancedMesh(g,mat,n),o=new T.Object3D(),up=new T.Vector3(0,1,0),nrm=new T.Vector3(),q=new T.Quaternion();
    for(let i=0;i<n;i++) {
      const u=i/n,p=line.getPointAt(u),d=line.getTangentAt(u),a=atan2(-d.z,d.x),k=(i%2?1:-1)*.17+(i%4>1?.05:0);
      const x=p.x+sin(a)*k,z=p.z+cos(a)*k,e=.25;
      nrm.set(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize();
      o.position.set(x,ground(x,z)+.035,z);o.quaternion.setFromUnitVectors(up,nrm).multiply(q.setFromAxisAngle(up,a));
      o.scale.setScalar(.36);o.updateMatrix();m.setMatrixAt(i,o.matrix);
    }
    m.frustumCulled=false;m.visible=false;m.name='Her tracks';scene.add(m);return m;
  })();
  let along=0;                       // how far down them he has come, 0..1
  function follow() {
    let best=along,least=Infinity;
    for(let u=max(0,along-.03);u<=min(1,along+.12);u+=.004){const p=line.getPointAt(u),d=hypot(p.x-s.x,p.z-s.z);if(d<least){least=d;best=u;}}
    if(least<30)along=max(along,best);
    else for(let u=along;u<=1;u+=.01){const p=line.getPointAt(u);if(hypot(p.x-s.x,p.z-s.z)<14){along=u;return 0;}}   // he cut a corner
    return least;
  }

  // ── on screen ──
  let turn=0;
  async function card(small,name,text,secs=4.2) {
    const mine=++turn;                                       // a newer card takes the place of an older one
    banner.children[0].textContent=small;banner.children[1].textContent=name;banner.children[2].textContent=text;
    banner.hidden=false;banner.classList.remove('off');sound('thud_a',.5,.8);
    await new Promise(r=>setTimeout(r,secs*1000));if(mine!==turn)return;
    banner.classList.add('off');await new Promise(r=>setTimeout(r,450));if(mine===turn)banner.hidden=true;
  }
  function aim(name,text,to) {
    target=to;
    const key=name+text;if(key===shown)return;
    shown=key;goal.children[0].textContent=name;goal.children[1].textContent=text;goal.hidden=false;
    goal.classList.remove('fresh');void goal.offsetWidth;goal.classList.add('fresh');
    minimap.mark(to);
  }
  const at=new T.Vector3();
  function pointer() {
    const d=target?hypot(target[0]-s.x,target[1]-s.z):0;
    pin.hidden=!target || film.active || film.scene || d<(target[2]??5);
    if(pin.hidden)return;
    at.set(target[0],ground(target[0],target[1])+(target[3]??2.6),target[1]).project(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight,back=at.z>1;
    let x=(at.x+1)*w/2,y=(1-at.y)*h/2;
    if(back){x=w-x;y=h;}
    const X=min(w-40,max(40,x)),Y=min(h-190,max(150,y));
    pin.classList.toggle('edge',X!==x || back);
    // (clear of his voice's button, over the right arrow)
    pin.style.transform=`translate(${X}px,${X>w-90 && Y>h-250?h-250:Y}px)`;
    pin.lastChild.textContent=d<1000?`${round(d/5)*5} m`:`${(d/1000).toFixed(1)} km`;
  }

  // ── talking ──
  let say=null;
  const press=e=>{
    if(!say || e.ctrlKey || e.metaKey || e.altKey)return;
    if(e.key==='Tab')return;
    if(e.target.closest?.('#talk nav') && (e.key==='Enter' || e.key===' ')){e.stopImmediatePropagation();return;}
    e.preventDefault();e.stopImmediatePropagation();
    const nav=[...talk.querySelectorAll('nav button')];
    if(nav.length && /^[1-9]$/.test(e.key))nav[e.key-1]?.click();
    else if(!e.repeat && !nav.length && ['Enter',' ','Escape'].includes(e.key))say();
  };
  addEventListener('keydown',press,true);
  // A tap anywhere goes on, not only one on the words. (Buttons elsewhere still do what they say.) Safari sends no click for
  // a tap on the picture, so it goes by the finger lifting; the click that may follow must not pick an answer that has just come up.
  let on1=null,went=0;
  document.addEventListener('pointerdown',e=>{on1=say && !talk.hidden && (talk.contains(e.target)?!e.target.closest('nav'):!e.target.closest('button,a,input,summary,aside'))?[e.clientX,e.clientY]:null;},true);
  document.addEventListener('pointerup',e=>{if(on1 && say && hypot(e.clientX-on1[0],e.clientY-on1[1])<14){went=e.timeStamp;say();}on1=null;},true);
  talk.addEventListener('click',e=>{if(e.detail && e.timeStamp-went<350){e.stopPropagation();e.preventDefault();}},true);
  function speak(text) {
    const p=talk.querySelector('p');let i=0;talk.classList.remove('more');const whole=()=>talk.classList.add('more');
    return new Promise(done=>{
      const t=setInterval(()=>{i+=1;p.textContent=text.slice(0,i);if(i>=text.length){clearInterval(t);whole();}},24);
      say=()=>{if(i<text.length){i=text.length;p.textContent=text;clearInterval(t);whole();return;}say=()=>{};done();};
    });
  }
  async function converse(id,name,linesOf,first='',chose=null) {
    if(id)talk.querySelector('img').src=`portraits/${id}.webp`;talk.querySelector('b').textContent=name;talk.querySelector('p').textContent=first;
    talk.hidden=false;
    const nav=talk.querySelector('nav');
    for(const l of linesOf) {
      if(typeof l==='string'){await speak(l);continue;}
      const answer=await new Promise(done=>{
        say=()=>{};talk.classList.remove('more');talk.classList.add('asking');
        nav.replaceChildren(...l.ask.map(([q,a],i)=>{const b=document.createElement('button');b.innerHTML=`<kbd>${i+1}</kbd> `;b.append(q);b.onclick=()=>{chose?.(i);done(a);};return b;}));
        nav.firstChild.focus({preventScroll:true});
      });
      nav.replaceChildren();talk.classList.remove('asking');document.activeElement?.blur?.();
      if(answer)await speak(answer);
    }
    say=null;talk.hidden=true;
  }

  // ── the first mission ──
  const N1='The North Gap';
  async function scenePlay(f){hold=true;pin.hidden=act.hidden=true;gait(0);film.letterbox(true);try{await f();}catch(e){console.error(e);}film.end();film.letterbox(false);hold=false;}
  async function answer() {
    await scenePlay(async()=>{
      sound('phone_up',.5);
      const y=post.position.y,v=(a,b,c)=>new T.Vector3(PHONE[0]+a,y+b,PHONE[1]+c),d=hypot(s.x-PHONE[0],s.z-PHONE[1])||1;
      const a=(s.x-PHONE[0])/d,c=(s.z-PHONE[1])/d;
      film.play({from:{pos:v(a*1.2-c*2.4,1.9,c*1.2+a*2.4),look:v(a*.6,1.5,c*.6),fov:44},to:{pos:v(a*1-c*2,1.85,c*1+a*2),look:v(a*.6,1.55,c*.6),fov:40},secs:90,easeIn:.9});
      await new Promise(r=>setTimeout(r,1300));
      // From beside the phone, back at him: the headset comes down as Ann starts talking.
      const face=k=>()=>{const h=horse.B.head.getWorldPosition(new T.Vector3());return {pos:new T.Vector3(h.x-a*(2.5-k)-c*1.5,h.y+.12,h.z-c*(2.5-k)+a*1.5),look:new T.Vector3(h.x+a*.25,h.y-.12,h.z+c*.25),fov:40};};
      film.play({from:face(0),to:face(.3),secs:90});
      headset(true);
      await converse('ann','Ann Pruitt',TALK);
      headset(false);
    });
    meetPeople('ann');story2.evidence.add('phone');go('gap');
    card('Mission 1',N1,'Find out how Juniper got out.');
  }
  async function reached() {
    const [x,z]=MARE,y=ground(x,z),mare=cameo=actor(create,0,x,z,PI*.62);let t=0,off=false;
    lead=(dt)=>{t+=dt;drive(mare,pose,s,dt,off?{u:x+34,v:z-26,pace:1.7}:{turn:atan2(z-s.z,s.x-x),eat:t<2.6,lift:t>2.6?1:0});};
    await scenePlay(async()=>{
      dog.guide=null;
      const a=atan2(z-s.z,x-s.x),bx=s.x-cos(a)*3.6-sin(a)*1.7,bz=s.z-sin(a)*3.6+cos(a)*1.7,eye=new T.Vector3(bx,ground(bx,bz)+2.35,bz),to=new T.Vector3(x,y+1.1,z);
      s.look=null;
      film.play({from:{pos:eye,look:to,fov:40},to:{pos:eye.clone().lerp(to,.05),look:to,fov:20},secs:4.6,easeIn:1});
      await new Promise(r=>setTimeout(r,4300));
      sound('nicker',.6,.84);
      const c=()=>new T.Vector3(mare.x,y+1.5,mare.z);
      film.play({from:()=>({pos:c().add(new T.Vector3(-3.6,.15,3.4)),look:c(),fov:34}),to:()=>({pos:c().add(new T.Vector3(-2.9,.2,2.9)),look:c().add(new T.Vector3(0,.12,0)),fov:28}),secs:4});
      await new Promise(r=>setTimeout(r,700));
      name.hidden=false;await new Promise(r=>setTimeout(r,2700));name.hidden=true;
      off=true;
      film.play({from:{pos:eye,look:to,fov:24},to:{pos:eye,look:new T.Vector3(x+14,y+1.4,z-10),fov:27},secs:6.5});
      await new Promise(r=>setTimeout(r,5200));
      await film.fade(1,.8);
    });
    lead=null;dispose(cameo);cameo=null;
    meetPeople('juniper');story2.mission={n:2,step:'leads',best:ran};saveStory();shown='';
    film.fade(0,.9);
    card('Mission 1 complete',N1,`You followed her in ${round(ran)} seconds. She’s alive, and she won’t be caught.`,5.2);
  }
  const name=el('div','nameplate','<small>Chestnut mare, 26</small><h2>Juniper</h2>');

  // ── the missions after it (quests.js) ──
  function clock(t,par) {
    clockEl.hidden=t===null;if(t===null)return;
    const v=Math.floor(max(0,t)*10)/10;clockEl.firstChild.textContent=`${v/60|0}:${(v%60).toFixed(1).padStart(4,'0')}`;
    clockEl.lastChild.textContent=par?`Dale ${par}`:'';clockEl.classList.toggle('late',!!par && t>par);
  }
  function meter(label,v=null,good=false) {
    meterEl.hidden=v===null;if(v===null)return;
    meterEl.firstChild.textContent=label;meterEl.lastChild.firstChild.style.transform=`scaleX(${v})`;meterEl.classList.toggle('hot',!good && v>.6);
  }
  const point=to=>{target=to;if(to && (tick-=1/60)<0){tick=1;minimap.mark(to);}};
  const withers=new T.Vector3();
  const morning=gusScene({film,scene,create,pose,horse,dog,daylight,gus,place,gait,sound,cue,load,ground,splash,step(f){lead=f;}});
  const list=chapters({s,morning,scene,camera,film,sound,daylight,dog,create,pose,place,gait,gus,rain,jump,splash,sites,say:aloud,aim,card,clock,meter,point,converse,scenePlay,
    back(){(horse.B.ribs ?? horse.group).getWorldPosition(withers);withers.y=max(withers.y,ground(s.x,s.z)+1)+.24;return withers;},
    spook(){s.v*=.5;}});
  let was=[0,0],cur=null,start=null,tries=0,spent=0,ending=false,offered=null;
  const done=()=>mission().done??={};
  const reading=()=>!document.getElementById('journal').hidden;
  const pause=secs=>new Promise(r=>setTimeout(r,secs*1000));
  const cold=()=>s.v<4 && !s.crash && !s.flight && !s.fall && !wrecks?.()?.active;
  async function open(ch) {
    act.hidden=true;sound('phone_up',.5);
    const [x,z]=ch.at;
    await scenePlay(async()=>{
      const y=ground(s.x,s.z),f=(a,b,u)=>new T.Vector3(s.x+cos(s.yaw)*a+sin(s.yaw)*b,y+u,s.z-sin(s.yaw)*a+cos(s.yaw)*b);
      film.play({from:{pos:f(3.4,2.6,1.75),look:f(.7,0,1.45),fov:38},to:{pos:f(3.1,2.2,1.8),look:f(.8,0,1.5),fov:34},secs:80,easeIn:.9});
      headset(true);
      await converse(ch.talk.who,ch.talk.name,ch.talk.lines);
      headset(false);
      await film.fade(1,.5);
    });
    meetPeople(ch.talk.who);saveStory();
    start=[x,z,ch.facing ?? s.yaw];tries=0;
    await begin(ch);
    card(`Mission ${ch.n}`,ch.name,ch.sub,4.6);
  }
  async function begin(ch) {
    hold=true;shown='';
    place(...start);gait(0);dog.jump?.(start[0]-cos(start[2])*3,start[1]+sin(start[2])*3,start[2]);
    try {await ch.begin();cur=ch;spent=0;was=[s.x,s.z];} catch(e) {console.error(e);ch.stop();cur=null;}
    behind(!!cur,ch.view);
    hold=false;await film.fade(0,.7);
  }
  async function finish(ch,why=null) {
    if(ending)return;
    ending=true;
    if(why) {
      tries++;clock(null);card(`Mission ${ch.n}`,'Not that time',why.fail,2.2);
      await pause(max(1.2,why.wait ?? 1.5));
      for(let i=0;i<480 && (s.crash || s.fall || s.flight || wrecks?.()?.active);i++)await pause(.25);
      while(reading())await pause(.3);
      let go=true;
      if(tries>=3) {
        hold=true;gait(0);talk.classList.add('plain');
        const pick=await choose('You can have another go, or leave it and carry on.',['Another go','Carry on']);
        talk.classList.remove('plain');hold=false;go=pick===0;if(go)tries=0;
      }
      if(go){hold=true;await film.fade(1,.45);cur=null;ending=false;await begin(ch);return;}
    }
    const text=why?'Left for another day.':ch.win(spent);
    if(ch.after){hold=true;await film.fade(1,.8);}
    cur=null;ch.stop();point(null);behind(false);
    done()[ch.id]=why?-1:+spent.toFixed(1);
    if(ch.after){saveStory();if(!why || !ch.scene)await ch.after();await pause(.3);hold=false;film.fade(0,1.1);}
    saveStory();shown='';minimap.mark(null);
    const tell=()=>card(why?`Mission ${ch.n}`:`Mission ${ch.n} complete`,ch.name,text,5.2);
    if(!why && !ch.after){hold=true;await cheer({film,camera,horse,dog,gait,sound},tell);hold=false;}else{if(!why)sound('nicker',.4);tell();}
    ending=false;
  }
  async function choose(text,options) {
    let picked=0;
    await converse('','',[{ask:options.map((o,i)=>[o,''])}],text,i=>{picked=i;});
    return picked;
  }

  const enter=()=>{if(act.hidden || hold)return;if(offered)open(offered);else answer();};
  act.onclick=enter;
  addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.repeat && !act.hidden && !hold && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();enter();}
  },true);

  function leads() {
    const m=story2.mare;offered=null;
    if(story2.ending){target=null;goal.hidden=true;minimap.mark(null);return;}
    if(m.where==='following') {
      if(!('home' in done())){done().home=0;saveStory();card('Mission 10','Bring Her Home','At a walk. She tires, and she won’t be hurried.',4.6);}
      return aim('Bring Her Home','She’s following. Take her home, at a walk.'+(s.z>-2034 && hypot(s.x-3,s.z+36)>170?' It’s a long way: the yellow button skips ahead to the farm.':''),[3.25,-36,14]);
    }
    if(m.where==='barn' && done().home===0){done().home=1;saveStory();card('Mission 10 complete','Bring Her Home','She went to her own stall without being shown.',5.2);}
    if(m.where==='barn')return aim('Juniper','She’s in her stall. First light is at six.',null);
    if(m.met) {
      // Left behind, she goes back to the others, and they are only in the hollow from four in the afternoon until six.
      const [x,z]=places.hidden,h=daylight.t*24;
      if(h>=6 && h<16)return aim('Juniper','She went back to the others. They come down to the hollow in the evening.',[x,z,22,6]);
      if(hypot(s.x-x,s.z-z)<70)return aim('Juniper','Go to her at a walk. Then walk away slowly and see if she comes.',null);
      return aim('Juniper','She went back to the others. Fetch her from the hollow.',[x,z,22,6]);
    }
    for(const step of PLAN) {
      if(typeof step!=='string') {
        if(step[2]())continue;
        return aim('Find Juniper',step[1],[...(PIN[step[0]] ?? places[step[0]]),22,6]);
      }
      const ch=list.find(q=>q.id===step);
      if(!ch || step in done())continue;
      offered=ch;return aim(ch.name,ch.lead,[ch.at[0],ch.at[1],ch.at[2],4]);
    }
  }
  function offer() {
    const near=offered && hypot(offered.at[0]-s.x,offered.at[1]-s.z)<offered.at[2] && cold() && !reading() && !dog.active;
    if(act.hidden===!!near){act.hidden=!near;if(near)sound('phone',.22);}
    if(near)over();
  }
  // The button goes over his head: he is always in the picture, whatever he has walked up to is not.
  function over() {
    at.set(s.x,ground(s.x,s.z)+2.75,s.z).project(camera);act.style.left=(at.x+1)*canvas.clientWidth/2+'px';let top=max(196,(1-at.y)*canvas.clientHeight/2);   // clear of the name of the place
      const g=document.getElementById('goal').getBoundingClientRect(),b=act.getBoundingClientRect(),o=canvas.getBoundingClientRect(),up=b.top-o.top-(parseFloat(act.style.top)||0);   // and, on a phone, of the box that says what to do
      if(g.width && b.left<g.right+6 && top+up<g.bottom-o.top+8)top=g.bottom-o.top+8-up;act.style.top=top+'px';
  }
  let came=false;
  function update(dt) {
    lead?.(dt);
    if(!on || hold)return;
    const {n,step}=mission();
    if(n===1) {
      if(step==='phone') {
        const d=hypot(s.x-PHONE[0],s.z-PHONE[1]);
        aim(N1,'The farm phone is ringing. Answer it.',[...PHONE,3.4,2.5]);
        if((ring-=dt)<0){ring=4.2;sound('phone',max(.08,min(.55,9/(d+6))));}
        post.rotation.z=ring>2.2?.012*sin(ring*90):0;
        const near=d<5.4 && s.v<4 && !s.crash && !s.flight;
        act.hidden=!near;
        if(d>12)came=false;else if(near && d<4 && !came){came=true;if(s.gait)gait(0);}      // he knows what a ringing phone is: he pulls up beside it
        if(near)over();
      } else if(step==='gap') {
        aim(N1,'Ride to the gap in the north fence and look at the broken rail.',[...GAP,4.5,2]);
        if(has('rail-sawn') && !film.active) {
          go('tracks');along=0;ran=0;
          card('The rail','It didn’t break','The others snapped. This end was cut with a saw.',4.4);
          if(dog.ready)dog.speak?.();
        }
      } else {
        if(!prints.visible){prints.visible=true;behind(true);}
        const off=follow(),p=line.getPointAt(min(1,along+.045)),e=line.getPointAt(1);
        if(along>.01)ran+=dt;
        aim(N1,'Fresh tracks, and the dog has the scent. Follow them.',null);
        target=[p.x,p.z,off>30?0:1e9,2];                       // the pin only comes back if he loses them
        if(shown && (tick-=dt)<0){tick=1;minimap.mark([p.x,p.z]);}
        const g=line.getPointAt(min(1,along+16/length));
        if(!dog.active)dog.guide={x:g.x,z:g.z,v:max(4,min(12.5,s.v+2.5))};
        if(along>.985 || hypot(e.x-s.x,e.z-s.z)<9){prints.visible=false;dog.guide=null;behind(false);reached();}
        return;
      }
      prints.visible=false;
    } else if(cur) {
      act.hidden=true;
      if(ending){cur.tick(dt);return;}
      if(reading())return;                                  // a paper is open: everyone waits
      // A bad enough crash ends with him back at the farm (index.html, onGrave): the mission starts over instead.
      const leap=hypot(s.x-was[0],s.z-was[1]);was=[s.x,s.z];
      if(leap>40){finish(cur,{fail:'That was a bad one. From the start.',wait:.6});return;}
      spent+=dt;
      const out=cur.tick(dt);
      if(out==='win')finish(cur);else if(out?.fail)finish(cur,out);
    } else if(!ending) {
      if((tick-=dt)<0){tick=.5;leads();for(const q of list)q.tend?.(offered===q,done()[q.id]);}
      offer();
    }
  }
  function hide(h){goal.classList.toggle('away',h);}
  return {update(dt){update(dt);if(on && !hold)pointer();},hide,
    start(){
      if(story2.ending || story2.papers.size && !story2.mission)story2.mission={n:2,step:'leads'};
      mission();on=true;shown='';
    },
    get aim(){return target;},get far(){return target?hypot(target[0]-s.x,target[1]-s.z):0;},get cur(){return cur;},get list(){return list;},get offered(){return offered;},go(id){offered=list.find(q=>q.id===id);return open(offered);},
    win:(text='')=>cheer({film,camera,horse,dog,gait,sound},()=>card('Mission complete','Dale’s Course',text,5.2)),get busy(){return hold;},get ending(){return ending;},get on(){return on;},morning,get tracks(){return {along,length,line};}};
}
