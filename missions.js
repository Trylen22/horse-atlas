// What to do next, always on screen: a mission has a name, an aim and a place on the map. The first one is here in
// full (the phone, the gap, the tracks); after it the places in the valley are pointed out one at a time.
// Progress is story2.mission {n, step}. Nothing here decides an ending.
import * as T from 'three';
import {builder} from './scenery.js';
import {actor,dispose,drive} from './herd.js';
import {story2} from './story.js';
import {places,ground,trails} from './valley.js';
import {saveStory} from './world.js';
import {meetPeople} from './cards.js';

const {hypot,atan2,min,max,PI,round,sin,cos}=Math;
const PHONE=[-16.6,-23.6],GAP=[3.25,-36.5],MARE=[27,-497];
const read=id=>story2.papers.has(id),has=id=>story2.evidence.has(id);
const LEADS=[
  ['mill','Ask at the Old Mill. Gus Varga sees the whole creek from his porch.',()=>read('gus-bill')],
  ['homestead','Earl keeps a weather book at the north well. Find out what he saw that night.',()=>read('earl-log')],
  ['orchard','Lily put flyers up. There is one on the orchard gate.',()=>read('flyer')],
  ['meadow','Something has been going round and round in the Wildflower Meadow.',()=>read('letter-meadow')],
  ['lake','Look along the pier at Juniper Lake.',()=>read('letter-pier')],
  ['forest','Dale’s crew log the pines. Check their whiteboard.',()=>read('board')],
  ['lookout','Climb to the Lookout Ruins and look north.',()=>read('lily-lookout') || has('lookout-view')],
  ['falls','Find a way behind Cascade Falls.',()=>read('letter-cleft')],
  ['hidden','Wait for evening. Go in slowly.',()=>story2.mare.met],
];
const TALK=[
  'Hello? You found the phone, then. It’s Ann Pruitt.',
  'The gelding and the dog were my dad’s. They’re yours to look after until the place sells.',
  'There’s a third one. Juniper. Old chestnut mare, one white sock. She went out through the north fence the night of the storm and she hasn’t been in since.',
  {ask:[['Where would she go?','Dad walked the creek both sides and couldn’t tell you.'],['Is she hurt?','She’s twenty-six. That’s the trouble.']]},
  'Dale swears he heard her down by the fence last night. Start at the gap. See what you can see.',
  'And shut the truck up at night. The dog’ll sleep in it if you leave it open.',
];

function printMap() {
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  g.translate(32,32);g.lineCap='round';g.strokeStyle='#fff';g.lineWidth=9;
  g.beginPath();g.ellipse(2,0,20,19,0,-2.4,2.4);g.stroke();
  g.lineWidth=5;g.beginPath();g.moveTo(-13,-6);g.lineTo(3,0);g.lineTo(-13,6);g.stroke();
  return new T.CanvasTexture(c);
}

export function missions({scene,camera,canvas,film,minimap,sound,horse,dog,daylight,create,pose,place,gait}) {
  const s=horse.state,host=film.host,el=(tag,id,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;e.hidden=true;host.append(e);return e;};
  const goal=el('div','goal','<b></b><p></p>'),pin=el('div','pin','<i></i><span></span>'),banner=el('div','banner','<small></small><h2></h2><p></p>');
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
    pin.style.transform=`translate(${X}px,${Y}px)`;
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
  talk.addEventListener('click',e=>{if(!e.target.closest('nav'))say?.();});
  function speak(text) {
    const p=talk.querySelector('p');let i=0;
    return new Promise(done=>{
      const t=setInterval(()=>{i+=1;p.textContent=text.slice(0,i);if(i>=text.length)clearInterval(t);},24);
      say=()=>{if(i<text.length){i=text.length;p.textContent=text;clearInterval(t);return;}say=()=>{};done();};
    });
  }
  async function converse(id,name,linesOf) {
    talk.querySelector('img').src=`portraits/${id}.webp`;talk.querySelector('b').textContent=name;
    talk.hidden=false;
    const nav=talk.querySelector('nav');
    for(const l of linesOf) {
      if(typeof l==='string'){await speak(l);continue;}
      const answer=await new Promise(done=>{
        say=()=>{};talk.classList.add('asking');
        nav.replaceChildren(...l.ask.map(([q,a],i)=>{const b=document.createElement('button');b.innerHTML=`<kbd>${i+1}</kbd> `;b.append(q);b.onclick=()=>done(a);return b;}));
        nav.firstChild.focus({preventScroll:true});
      });
      nav.replaceChildren();talk.classList.remove('asking');document.activeElement?.blur?.();
      await speak(answer);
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
      await converse('ann','Ann Pruitt',TALK);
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

  act.onclick=()=>{if(!act.hidden && !hold)answer();};
  addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.repeat && !act.hidden && !hold && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();answer();}
  },true);

  function leads() {
    const m=story2.mare;
    if(story2.ending){target=null;goal.hidden=true;minimap.mark(null);return;}
    if(m.where==='following')return aim('Juniper','She’s following. Take her home, at a walk.',[3.25,-36,14]);
    if(m.where==='barn')return aim('Juniper','She’s in her stall. First light is at six.',null);
    if(m.met)return aim('Juniper','Walk away slowly. See if she comes.',null);
    const next=LEADS.find(([,,done])=>!done());
    if(next)aim('Find Juniper',next[1],[...places[next[0]],22,6]);
  }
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
        if(near){at.set(PHONE[0],post.position.y+2.35,PHONE[1]).project(camera);act.style.left=(at.x+1)*canvas.clientWidth/2+'px';act.style.top=(1-at.y)*canvas.clientHeight/2+'px';}
      } else if(step==='gap') {
        aim(N1,'Ride to the gap in the north fence and look at the broken rail.',[...GAP,4.5,2]);
        if(has('rail-sawn') && !film.active) {
          go('tracks');along=0;ran=0;
          card('The rail','It didn’t break','The others snapped. This end was cut with a saw.',4.4);
          if(dog.ready)dog.speak?.();
        }
      } else {
        prints.visible=true;
        const off=follow(),p=line.getPointAt(min(1,along+.045)),e=line.getPointAt(1);
        if(along>.01)ran+=dt;
        aim(N1,'Fresh tracks, and the dog has the scent. Follow them.',null);
        target=[p.x,p.z,off>30?0:1e9,2];                       // the pin only comes back if he loses them
        if(shown && (tick-=dt)<0){tick=1;minimap.mark([p.x,p.z]);}
        const g=line.getPointAt(min(1,along+16/length));
        if(!dog.active)dog.guide={x:g.x,z:g.z,v:max(4,min(12.5,s.v+2.5))};
        if(along>.985 || hypot(e.x-s.x,e.z-s.z)<9){prints.visible=false;dog.guide=null;reached();}
        return;
      }
      prints.visible=false;
    } else if((tick-=dt)<0){tick=.5;leads();}
  }
  function hide(h){goal.classList.toggle('away',h);}
  return {update(dt){update(dt);if(on && !hold)pointer();},hide,
    start(){
      if(story2.ending || story2.papers.size && !story2.mission)story2.mission={n:2,step:'leads'};
      mission();on=true;shown='';
    },
    get busy(){return hold;},get on(){return on;},get tracks(){return {along,length,line};}};
}
