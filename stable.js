// The stable at Home Farm: walk up to the barn, press the button, and choose who to be. Inside it is a room of its own,
// longer than the barn has any right to be, with the valley stopped outside. Six of the horses are Fireship's
// (fireship.js, guest.js); the seventh is ours, and the eighth is a dog. The choice is story2.moments.mount.
import * as T from 'three';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {Horse,Move,Hair,coats} from './fireship.js';
import {guest,body,speckle,strands,calm,calmHair} from './guest.js';

const {PI,min,max,abs,sin,cos,exp,tan,atan}=Math;
const DOOR=[-8.1,-24.4],GAP=4.6,OUT=[-8.1,-26.6];
const smooth=k=>{k=min(1,max(0,k));return k*k*(3-2*k);};

// key, name, lines for the board on the right. The facts are plain; the last line is not.
export const ROSTER=[
  {key:'own',name:'The gelding',what:'Bay, 16 hands, one white sock',from:'Home Farm. He was Walt’s.',
    likes:'Gates left open',about:'Yours to ride until the place sells. Jumps anything, and thinks about it afterwards.'},
  {key:'bay',name:'Biscuit',what:'Bay, 16 hands, black mane',from:'Boarding here since spring',
    likes:'Being told he is good',about:'Steady on roads and polite at gates. Has never once been first out of the field, and has never minded.'},
  {key:'chestnut',name:'Copper',what:'Chestnut, 15.3 hands, three white socks',from:'Two farms over',
    likes:'Puddles, from a distance',about:'Quick to start and quick to stop. Washes his hay before he eats it and will not discuss why.'},
  {key:'black',name:'Midnight',what:'Black, 16.1 hands',from:'Nobody is certain',
    likes:'Two in the morning',about:'Very hard to find after dark. This has been pointed out to him. He considers it a strength.'},
  {key:'grey',name:'Pewter',what:'Dapple grey, 16.2 hands',from:'A riding school in town',
    likes:'Rolling in mud, once clean',about:'Taught eleven children to ride and remembers all of their names. Goes a shade whiter each winter.'},
  {key:'palomino',name:'Custard',what:'Palomino, 15.2 hands, pale mane',from:'Won in a raffle',
    likes:'Cameras',about:'Knows which side is the good one. It is both. Stops in front of windows.'},
  {key:'pinto',name:'Patches',what:'Pinto, 15 hands, bay and white',from:'Three owners, all of them sorry',
    likes:'Latches',about:'Can open every door in this building, including yours. Stays because the hay is decent.'},
  {key:'dog',name:'The dog',what:'Yellow Labrador, 70 pounds',from:'Home Farm',
    likes:'You. Also bones.',about:'Not a horse. Part wolf, he says. Asked for a stall anyway, and got one.'},
];

export function stable({scene,camera,canvas,renderer,film,horse,dog,quests,sun,busy,place,gait,copy,pose,sound,rail,car,gus}) {
  const s=horse.state,touch=matchMedia('(pointer:coarse)').matches,calmly=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mount=story2.moments.mount||'own',suit=null,suiting=null,room=null,open=false,going=false,at=0;

  // ── him, in the valley ──
  const suited=()=>suiting??=guest(horse,{sun,scene,fine:!touch}).then(g=>suit=g).catch(e=>{console.error(e);suiting=null;return null;});
  async function wear(key) {
    mount=key;
    if(coats[key]){const g=await suited();if(g && mount===key)g.show(key);}
    else if(key==='own')suit?.hide();
  }
  if(coats[mount])wear(mount);

  // ── the button, the same as the one that answers the phone ──
  const act=document.createElement('button');act.id='stableIn';act.hidden=true;act.innerHTML='Open the stable <kbd>Enter</kbd>';film.host.append(act);
  const who=()=>dog.active?dog.state:s;
  const can=()=>{const p=who();return !open && !going && !quests.cur && !quests.busy && !story2.ending && story2.mare.where!=='following' && story2.mare.where!=='barn' && !busy() && !film.active
    && document.getElementById('parcels')?.hidden!==false && !s.flight && !s.crash && !s.swim && !rail?.()?.riding && !car?.()?.driving && !gus?.()?.active && Math.hypot(p.x-DOOR[0],p.z-DOOR[1]-1)<6.4 && abs(p.v)<4;};
  const spot=new T.Vector3();
  function button() {
    const near=can() && story2.mission?.n!==1;        // not on the way to the first phone call
    if(act.hidden===near)act.hidden=!near;if(!near)return;
    body(!touch);                                        // the horses are built while he stands there
    spot.set(DOOR[0],3.5,DOOR[1]).project(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight,o=canvas.getBoundingClientRect(),q=document.getElementById('goal')?.getBoundingClientRect(),half=act.offsetWidth/2+10;
    if(spot.z>1){spot.x=0;spot.y=.5;}
    const x=min(w-half,max(half,(spot.x+1)*w/2));let y=min(h-190,max(196,(1-spot.y)*h/2));
    if(q?.width && x-half<q.right-o.left+6 && y-act.offsetHeight<q.bottom-o.top+8)y=q.bottom-o.top+12+act.offsetHeight;
    const b=document.getElementById('aside'),r=b && !b.hidden?b.getBoundingClientRect():null;
    if(r?.width && x+half>r.left-o.left && x-half<r.right-o.left && y>r.top-o.top-8 && y-act.offsetHeight<r.bottom-o.top+8){const low=r.bottom-o.top+10+act.offsetHeight;y=low<h-120?low:r.top-o.top-10;}
    const read=document.getElementById('reach'),n=read && !read.hidden?read.getBoundingClientRect():null;           // nor on Ann's note
    if(n && x+half>n.left-o.left && x-half<n.right-o.left && y>n.top-o.top-8 && y-act.offsetHeight<n.bottom-o.top+8){const up=n.top-o.top-10;y=up-act.offsetHeight>110?up:n.bottom-o.top+10+act.offsetHeight;}
    act.classList.toggle('second',!!n);                  // Enter reads the note while it is offered
    act.style.left=x+'px';act.style.top=y+'px';
  }
  act.onclick=()=>{if(can())enter();};

  // ── the page over the room ──
  const ui=document.createElement('div');ui.id='stable';ui.hidden=true;ui.tabIndex=-1;ui.setAttribute('role','dialog');ui.setAttribute('aria-label','The stable');
  ui.innerHTML=`<header><h2>The stable</h2><button class="back">Back outside <kbd>Esc</kbd></button></header>
    <button class="turn prev" aria-label="Previous stall"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button class="turn next" aria-label="Next stall"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    <section aria-live="polite"><p class="stall"></p><h3></h3><p class="what"></p><p class="about"></p><dl><dt>From</dt><dd></dd><dt>Likes</dt><dd></dd></dl><button class="ride"></button><p class="credit"></p></section>
    <div class="curtain"></div>`;
  document.body.append(ui);
  const $=q=>ui.querySelector(q),panel=$('section'),curtain=$('.curtain');
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const dim=(v,ms)=>{curtain.style.transition=`opacity ${ms}ms ease`;curtain.style.opacity=v;return wait(ms);};
  function write() {
    const r=ROSTER[at],now=mount===r.key && !(r.key==='dog');
    $('.stall').textContent=`Stall ${at+1} of ${ROSTER.length}`;$('h3').textContent=r.name;$('.what').textContent=r.what;$('.about').textContent=r.about;
    const [a,b]=ui.querySelectorAll('dd');a.textContent=r.from;b.textContent=r.likes;
    $('.ride').textContent=now?'Take him out':r.key==='dog'?'Be the dog':r.key==='own'?'Take the gelding out':`Take ${r.name} out`;
    $('.credit').innerHTML=coats[r.key]?'Horse by Fireship, from <a href="https://www.terminal.dev/" target="_blank" rel="noopener">terminal.dev</a>':'';
    $('.prev').disabled=at===0;$('.next').disabled=at===ROSTER.length-1;
    panel.classList.remove('in');void panel.offsetWidth;panel.classList.add('in');
  }

  // ── the room ──
  async function build() {
    const R={scene:new T.Scene(),cam:new T.PerspectiveCamera(34,1,.1,90),pool:[],bulbs:[],x:0,t:0,look:new T.Vector3(),free:null};
    const w=R.scene;w.background=new T.Color(0x070504);w.fog=new T.Fog(0x070504,9,34);
    w.environment=scene.environment;w.environmentIntensity=.16;
    const N=ROSTER.length,L=GAP*N,x0=-GAP/2-5,x1=L-GAP/2+5;
    // boards: one box, many places
    const boards=[],tint=new T.Color(),rnd=(()=>{let r=41;return()=>(r=r*16807%2147483647)/2147483647;})();
    const box=(x,y,z,a,b,c,color,rz=0,rx=0)=>boards.push([x,y,z,a,b,c,color,rz,rx]);
    const wood=(base,by=.16)=>tint.setHex(base).multiplyScalar(1-by+2*by*rnd()).getHex();
    for(let x=x0;x<x1;x+=.24)box(x+.12,2.1,-2.75,.232,4.2,.05,wood(0x5b3520,.2));                       // the back wall
    for(let x=x0;x<x1;x+=2.3){box(x,3.62,-.6,.16,.2,4.6,wood(0x3d2616));}                                 // rafters
    box((x0+x1)/2,3.46,.95,x1-x0,.2,.2,0x4a2f1b);box((x0+x1)/2,1.02,-2.68,x1-x0,.13,.06,0x432a18);
    for(let i=0;i<=N;i++) {
      const x=(i-.5)*GAP;
      box(x,1.75,.95,.2,3.5,.2,wood(0x54341d));box(x,1.75,-2.6,.16,3.5,.16,wood(0x54341d));
      for(let y=0;y<6;y++)box(x,.13+y*.225,-.85,.06,.215,3.45,wood(0x6a4326));                           // the partition
      box(x,1.44,-.85,.12,.07,3.5,0x7d5330);
      for(let k=0;k<11;k++)box(x,1.83,-2.35+k*.3,.022,.74,.022,0x20201f);box(x,2.22,-.85,.05,.045,3.4,0x20201f);
    }
    for(let i=0;i<N;i++) {
      const x=i*GAP;
      if(i<N-1){box(x-1.72,.23,-2.25,.36,.46,.36,0x33444a);box(x-1.72,.44,-2.25,.3,.02,.3,0x16262c);}      // a bucket
      for(let k=0;k<3;k++)box(x+1.55+.05*k,.1+.13*k,-2.2,.9-.16*k,.14,.62-.1*k,wood(0xb98f3c,.1),(rnd()-.5)*.1); // hay
      for(let k=0;k<150;k++)box(x+(rnd()-.5)*4.2,.012+.02*rnd(),-2.5+3.2*rnd(),.2+.2*rnd(),.008,.012,wood(0xc39a4a,.22),0,rnd()*PI);
    }
    const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.86}),boards.length),o=new T.Object3D();
    boards.forEach(([x,y,z,a,b,c,color,rz,ry],i)=>{o.position.set(x,y,z);o.rotation.set(0,ry,rz);o.scale.set(a,b,c);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,tint.setHex(color));});
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;w.add(mesh);
    const floor=new T.Mesh(new T.PlaneGeometry(x1-x0,14).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x4a3423,roughness:.95}));floor.position.set((x0+x1)/2,0,3);floor.receiveShadow=true;w.add(floor);
    // a name over each stall, painted
    ROSTER.forEach((r,i)=>{
      const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');
      g.fillStyle='#2a1c12';g.fillRect(0,0,512,128);g.strokeStyle='#c9a66b';g.lineWidth=5;g.strokeRect(9,9,494,110);
      g.fillStyle='#ecd9b0';g.font='600 66px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText(r.name,256,68);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const m=new T.Mesh(new T.BoxGeometry(1.16,.29,.03),new T.MeshStandardMaterial({map,roughness:.7}));m.position.set(i*GAP,2.86,-2.68);w.add(m);
    });
    // one warm lamp to a stall; only the one you are looking at throws a shadow
    const glow=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),k=g.createRadialGradient(32,32,0,32,32,32);k.addColorStop(0,'rgba(255,205,130,.9)');k.addColorStop(.3,'rgba(255,170,80,.28)');k.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=k;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);})();
    const shade=new T.MeshStandardMaterial({color:0x1d2422,roughness:.5,metalness:.4,side:T.DoubleSide});
    for(let i=0;i<N;i++) {
      const x=i*GAP,g=new T.Group(),bulb=new T.Mesh(new T.SphereGeometry(.055,16,12),new T.MeshBasicMaterial({color:0x2a1c10}));
      const hood=new T.Mesh(new T.ConeGeometry(.25,.17,24,1,true),shade),cord=new T.Mesh(new T.CylinderGeometry(.008,.008,.42),shade),halo=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,opacity:0}));
      hood.position.y=.07;cord.position.y=.36;halo.scale.setScalar(1.5);g.add(bulb,hood,cord,halo);g.position.set(x,2.98,.75);w.add(g);
      R.bulbs.push({on:0,to:0,set(v){this.on=v;bulb.material.color.setRGB(.16+3*v,.1+2*v,.06+1.05*v);halo.material.opacity=.75*v;}});
    }
    const key=new T.SpotLight(0xffd3a6,0,14,1.02,.65,1.6);key.castShadow=true;key.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);key.shadow.bias=-.0006;key.shadow.normalBias=.015;key.shadow.radius=3;key.shadow.camera.near=.5;key.shadow.camera.far=10;
    const side=[new T.PointLight(0xffab63,0,7.5,1.7),new T.PointLight(0xffab63,0,7.5,1.7)];
    const cold=new T.DirectionalLight(0x8fb0e8,.5);cold.position.set(-3,3,6);
    w.add(key,key.target,...side,cold,new T.HemisphereLight(0x5d6b86,0x4a2e18,.62));
    Object.assign(R,{key,side,lamp:new T.Vector3(.4,1,.5).normalize()});
    // dust in the lamplight
    const dots=new Float32Array(260*3);for(let i=0;i<260;i++)dots.set([x0+rnd()*(x1-x0),.3+2.9*rnd(),-2.4+5*rnd()],i*3);
    const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dots,3)),new T.PointsMaterial({map:glow,size:.022,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));w.add(dust);R.dust=dust;
    // three of Fireship's bodies are enough for six stalls: whoever is in view wears the right coat
    const data=await body(!touch);
    for(let i=0;i<3;i++) {
      const h=new Horse(data,speckle());calm(h.material,.5);
      const hair=new Hair(h,R.lamp),some=strands(hair);calmHair(hair.mesh.material);hair.mesh.receiveShadow=false;some(touch?.4:.85);
      const g=new T.Group(),move=new Move(h);w.add(h.group,hair.mesh);
      R.pool.push({h,hair,move,g,stall:-1,x:0});await wait(0);
    }
    // ours: a copy of him, idling by the same clock
    const me=copy(0,0,0,1);w.add(me.wrap);me.wrap.position.set(0,0,-.95);R.me=me;
    return R;
  }
  const YAW=-.42;                                        // they stand a little towards you
  // Fireship's legs are worked out at the middle of the world, so he takes each step there and is then stood in his stall.
  function stride(p,dt) {
    const g=p.h.group;g.position.set(0,0,0);g.rotation.y=0;g.updateMatrixWorld(true);
    p.move.update(dt);p.move.footfalls.length=0;
    g.position.set(p.stall*GAP-.12,0,-.95);g.rotation.y=YAW;g.updateMatrixWorld(true);
  }
  function settle(R) {                                   // who stands where, for a camera at x
    const want=[];for(let i=1;i<=6;i++)want.push([abs(i*GAP-R.x),i]);
    want.sort((a,b)=>a[0]-b[0]);const near=want.slice(0,3).map(v=>v[1]);
    for(const p of R.pool)if(!near.includes(p.stall))p.stall=-1;
    for(const i of near)if(!R.pool.some(p=>p.stall===i)) {
      const p=R.pool.find(p=>p.stall<0),c=coats[ROSTER[i].key];p.stall=i;
      p.h.setCoat(c);p.hair.setColor(c.mane,c.tip);p.move.graze=0;p.move.grazing=false;stride(p,.016);p.hair.reset();
    }
  }
  const size=new T.Vector2(),aim=new T.Vector3(),from=new T.Vector3();
  function draw(R,dt) {
    const w=canvas.clientWidth,h=canvas.clientHeight,tall=w<760 || w/h<1.05,cam=R.cam;
    R.t+=dt;
    const goal=at*GAP;R.x+=(goal-R.x)*(1-exp(-dt*(R.free?0:3.4)));
    const speed=(goal-R.x);
    // the seat: square on to the stall, swinging back a little as it slides along
    cam.aspect=w/h;cam.fov=tall?50:34;
    const back=tall?max(5.4,3.3/(2*tan(25*PI/180)*w/h)):max(5.5,5.6*1.5/max(1,(w-360)/h)/1.12),sway=sin(R.t*.5)*.05,small=ROSTER[at].key==='dog'?.62:1;
    R.near=(R.near??1)+(small-(R.near??1))*(1-exp(-dt*3));
    from.set(R.x+min(1.3,max(-1.3,-speed*.35))+sway,1.05+.5*R.near+.02*sin(R.t*.8),-.95+back*R.near);aim.set(R.x+speed*.12,.42+.66*R.near,-.95);
    if(R.free) {                                         // the way in: low down the aisle, past the lamps as they come on
      const k=R.free.t=min(1,R.free.t+dt/R.free.secs),e=smooth(k),turn=smooth((k-.42)/.58);
      cam.position.set(R.free.x+(from.x-R.free.x)*e,1.62+(from.y-1.62)*e,3.5+(from.z-3.5)*turn);
      const ahead=cam.position.x-R.free.dir*7;R.look.set(ahead+(aim.x-ahead)*turn,1.5+(aim.y-1.5)*turn,.2+(aim.z-.2)*turn);
      R.x=goal;
      if(k===1){R.free=null;R.arrived?.();}
    } else { cam.position.copy(from);R.look.copy(aim); }
    cam.lookAt(R.look);
    // keep the animal clear of the page beside (or under) it
    const slide=R.free?smooth((R.free.t-.6)/.4):1;
    if(tall)cam.setViewOffset(w,h,0,h*.2*slide,w,h);else cam.setViewOffset(w,h,180*slide,0,w,h);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const seen=R.free?cam.position.x-R.free.dir*5.2*(1-smooth((R.free.t-.42)/.58)):R.x,here=min(ROSTER.length-1,max(0,Math.round(seen/GAP)));
    R.lit=(R.lit??seen)+(seen-(R.lit??seen))*(1-exp(-dt*7));
    R.bulbs.forEach((b,i)=>b.set(b.on+(b.to-b.on)*(1-exp(-dt*16))));
    const lx=R.lit,power=R.bulbs[here].on;
    R.key.position.set(lx+.55,3.0,1.55);R.key.target.position.set(lx,.75,-1.05);R.key.intensity=62*power;
    R.side[0].position.set((here-1)*GAP,2.75,.5);R.side[1].position.set((here+1)*GAP,2.75,.5);
    const wide=R.free?1+2.2*(1-smooth((R.free.t-.5)/.5)):1;R.side[0].intensity=here>0?9*wide*R.bulbs[here-1].on:0;R.side[1].intensity=here<ROSTER.length-1?9*wide*R.bulbs[here+1].on:0;
    R.lamp.subVectors(R.key.position,R.key.target.position).normalize();
    R.dust.position.set(sin(R.t*.07)*.4,sin(R.t*.11)*.12,0);
    renderer.getDrawingBufferSize(size);const pixel=tan(cam.fov*PI/360)*2/size.y;
    settleAt(R,R.free?seen:R.x);
    for(const p of R.pool) {
      const front=p.stall===at,m=p.move;p.hair.u.uPixel.value=pixel;
      m.lookGoal.set(front?-.55+.12*sin(R.t*.4):.1*sin(R.t*.23+p.stall),front?.05:0);
      if(!front && !m.grazing && Math.random()<dt*.05)m.grazing=true;if(front && m.grazing)m.grazing=false;
      stride(p,dt);p.hair.update(dt,0);
    }
    const me=R.me;me.wrap.visible=abs(cam.position.x)<GAP*2.4 || !!R.free;
    if(me.wrap.visible){pose(me,dt,YAW,0,0,0,0);}
    if(dog.ready)dog.update(dt);
    const auto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=true;
    renderer.setRenderTarget(null);const look=window.horse?.look;look?.render?look.render(R.scene,cam):renderer.render(R.scene,cam);
    renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=true;
  }
  const settleAt=(R,x)=>{const keep=R.x;R.x=x;settle(R);R.x=keep;};

  // ── in and out ──
  let last=0,kennel=null;
  function loop(now) {
    if(!open)return;
    draw(room,min(.05,max(.001,(now-last)/1000)));last=now;requestAnimationFrame(loop);
  }
  function hush(on){film.host.classList.toggle('instable',on);}
  async function enter(quick=calmly) {
    if(going || open)return;going=true;act.hidden=true;const p=who();
    if(dog.active)dog.setGait(0);else gait(0);
    ui.hidden=false;curtain.style.transition='none';curtain.style.opacity=0;ui.className='arriving';sound('door',.6,.9);
    if(!quick) {
      // through the doors at his own height, and on into the dark
      const a=new T.Vector3().copy(camera.position),far=new T.Vector3(DOOR[0],1.5,-32),door=new T.Vector3(DOOR[0]+.1,2.1,-20.4),deep=new T.Vector3(DOOR[0]-.1,1.75,-27.2),v=new T.Vector3();
      film.play({from:t=>{const k=smooth(t/1.15);return {pos:v.copy(a).lerp(door,k),look:far,fov:44};},to:t=>({pos:deep,look:far,fov:38}),secs:2.3,easeIn:.7}).catch(()=>{});
      if(film.shot)film.shot.hold=true;
      await wait(1450);await dim(1,650);
    } else await dim(1,200);
    try { room??=await build(); } catch(e) { console.error(e);film.end();await dim(0,300);ui.hidden=true;going=false;return; }
    film.end();
    at=max(0,ROSTER.findIndex(r=>r.key===(dog.active?'dog':mount)));
    // the dog comes in too, and sits in the end stall
    const g=dog.group;kennel={parent:g.parent,ride:dog.ride,active:dog.active};if(dog.active)dog.control(false);
    room.scene.add(g);dog.ride=(group,st)=>{group.position.set(7*GAP-.1,0,-.75);group.rotation.set(0,-.95,0);};
    const right=at<ROSTER.length/2;                      // come in from the far end, so there is an aisle to come down
    room.x=at*GAP;room.free=quick?null:{t:0,secs:4.2,x:at*GAP+(right?1:-1)*3.5*GAP,dir:right?1:-1};
    room.lit=undefined;room.near=undefined;
    for(const b of room.bulbs){b.to=quick?1:0;b.set(b.to);}
    open=true;hush(true);last=performance.now();
    await renderer.compileAsync?.(room.scene,room.cam).catch(()=>{});
    draw(room,.016);last=performance.now();requestAnimationFrame(loop);
    const ready=new Promise(r=>{room.arrived=r;});dim(0,quick?200:420);
    if(!quick) {
      const order=room.bulbs.map((b,i)=>i);if(right)order.reverse();
      const behind=order.filter(i=>(i*GAP-room.free.x)*room.free.dir>-GAP*.4);for(const i of behind){room.bulbs[i].to=1;order.splice(order.indexOf(i),1);}
      order.forEach((i,k)=>setTimeout(()=>{if(open){room.bulbs[i].to=1;sound('gunbreak',.16,1.5+.05*k);}},60+k*210));
      await ready;
    }
    ui.className='ready';going=false;write();ui.focus({preventScroll:true});
  }
  function hurry(){if(room?.free){room.free.t=1;for(const b of room.bulbs)b.to=1;}}
  function turn(by) {
    if(!open || going)return;const to=min(ROSTER.length-1,max(0,at+by));if(to===at)return;
    at=to;write();sound('hoof_a',.3,.9);
  }
  async function leave(pick=null) {
    if(!open || going)return;going=true;story2.moments.stableIn=1;const r=pick===null?null:ROSTER[pick];
    if(r) {
      ui.className='chosen';
      const p=room.pool.find(p=>p.stall===pick);if(p){p.move.nuzzle=1;p.move.swish=1;}
      if(r.key!=='dog')sound('nicker',.55,1);await wait(520);
    }
    await dim(1,480);
    open=false;hush(false);const was=kennel;kennel.parent.add(dog.group);dog.ride=kennel.ride;kennel=null;
    if(r && r.key!=='dog'){story2.moments.mount=r.key;await wear(r.key);}
    const dogOut=r?r.key==='dog':was.active;
    if(r && !dogOut)place(...OUT,-PI/2);
    if(dogOut){if(r)dog.jump(OUT[0]+.2,OUT[1]+2.2,-PI/2);dog.control(true);}
    if(r)saveStory();
    ui.className='';panel.classList.remove('in');
    const done=()=>{ui.hidden=true;going=false;};
    if(r && !calmly) {
      // out through the doors into the yard, and the camera waiting there
      const me=dogOut?dog.state:s,low=dogOut?.5:1.35,v=new T.Vector3(),l=new T.Vector3();
      const see=(x,y,z)=>()=>({pos:v.set(x,y,z),look:l.set(me.x,low,me.z),fov:40});
      if(dogOut)dog.setGait(1);else gait(1);
      film.play({from:see(-5.9,.9,-17.2),to:see(-3.9,1.9,-15.4),secs:3.6,easeOut:.9}).catch(()=>{}).finally(()=>{if(dogOut)dog.setGait(0);else if(!dog.active)gait(0);});
    }
    await wait(60);await dim(0,520);done();
  }
  const by=n=>e=>{turn(n);if(e.detail)ui.focus({preventScroll:true});};      // after a click, Enter still means him, not the arrow
  $('.prev').onclick=by(-1);$('.next').onclick=by(1);$('.back').onclick=()=>leave();$('.ride').onclick=()=>leave(at);
  let down=null;
  ui.addEventListener('pointerdown',e=>{hurry();down=e.target.closest('button,a')?null:[e.clientX,e.clientY];});
  ui.addEventListener('pointerup',e=>{
    if(!down || !open || going)return;const dx=e.clientX-down[0],dy=e.clientY-down[1];down=null;
    if(abs(dx)>46 && abs(dx)>abs(dy)*1.4)return turn(dx<0?1:-1);
    if(abs(dx)+abs(dy)<9 && !e.target.closest('section')){const p=room.pool.find(p=>p.stall===at);if(p){p.move.nuzzle=1;p.move.blinkT=0;sound('nicker',.3,1.05);}}   // a scratch on the nose
  });
  addEventListener('keydown',e=>{
    if(!open && !going) {
      if(e.key==='Enter' && !e.repeat && !act.hidden && !act.classList.contains('second') && can() && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();enter();}
      return;
    }
    if(e.ctrlKey || e.metaKey || e.altKey)return;
    e.stopImmediatePropagation();if(e.key!=='Tab')e.preventDefault();
    if(room?.free)return hurry();
    if(e.repeat && !/Arrow|^[ad]$/i.test(e.key))return;
    if(e.key==='ArrowLeft' || e.key==='a' || e.key==='A')turn(-1);
    else if(e.key==='ArrowRight' || e.key==='d' || e.key==='D')turn(1);
    else if(e.key==='Escape')leave();
    else if(e.key==='Enter' || e.key===' '){const b=document.activeElement?.closest?.('#stable button,#stable a');if(b?.matches(':focus-visible') && !b.classList.contains('ride'))b.click();else leave(at);}
  },true);

  // once a frame, last thing before the valley is drawn
  function update(dt,own,slow=0) {                              // own: Examine opens our own horse, so he is himself for that
    button();
    if(suit && coats[mount] && suit.on===own){if(own)suit.hide();else suit.show(mount);}
    suit?.update(dt || slow,{camera,renderer,speed:s.v});
  }
  return {update,enter,leave,turn,wear,hurry,bare:v=>suit?.bare(v),get open(){return open;},get going(){return going;},get mount(){return mount;},get suit(){return suit;},get room(){return room;},get at(){return at;}};
}
