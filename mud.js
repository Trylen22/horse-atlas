// The wallow, on the grass between the west road and the mill stream. He gets down in it, goes right over with his legs in
// the air, and gets up another colour; the shake covers the dog and the glass. He stays like that, drying paler, until he
// has been in water (as high as the water came) or out in the rain, and people pass remarks.
//   story2.moments   mud: how many times he has. muddy: that he is, now
import * as T from 'three';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {wait} from './cinema.js';
import {ground,height,noise,places,WALLOW} from './valley.js';
import {wetness} from './weather.js';
import {TOLL} from './goat.js';
import {COAT,DOG} from './coat.js';

const {sin,cos,PI,hypot,abs,min,max,random,exp,atan2}=Math,smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const steady=matchMedia('(prefers-reduced-motion: reduce)');

const [X,Z]=WALLOW,R=4.1;
export function wallow({canvas,camera,film,scene,horse,dog,fun,quests,sites,sound,splash,gait,place,quiet,tales}) {
  const s=horse.state,D=dog.state,I=horse.idle,seen=story2.moments,at=new T.Vector3();
  let mud=seen.muddy?1:0,dry=mud,wash=-1,busy=false,skip=false,release=[],near=0,sampled=0;
  // ── the mud itself: lumps round the edge, wet in the middle ──
  const rim=a=>1+.13*sin(a*2+.6)+.09*sin(a*3+2.1)+.05*sin(a*7);
  const pit=new T.Group();scene.add(pit);
  {
    const N=72,M=26,p=[],uv=[],c=[],I=[];
    for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const a=i/N*2*PI,k=j/M,r=k*R*rim(a),x=X+r*cos(a),z=Z+r*sin(a);
      const lump=(noise(x*3+7,z*3,1.3)-.5)*.10+(noise(x*9,z*9+4,1.1)-.5)*.05,bank=.10*smooth(.62,.84,k)*(1-smooth(.86,1,k));
      p.push(x,ground(x,z)+.045+(j===M?-.05:max(-.02,lump*(.25+.75*smooth(.3,.8,k)))+bank),z);uv.push(.5+.5*k*cos(a),.5+.5*k*sin(a));const e=1-smooth(.86,1,k+.1*(noise(x*5,z*5,1)-.5));c.push(1,1,1,e);}
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;I.push(a,a+1,b,a+1,b+1,b);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,4));g.setIndex(I);g.computeVertexNormals();
    // Straight numbers and no canvas: in Safari's engine a canvas filled this way came out empty.
    const W=256,fi=new Uint8Array(W*W*4),wi=new Uint8Array(W*W*4),tex=d=>{const t=new T.DataTexture(d,W,W);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;};
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,k=hypot(x-W/2,y-W/2)/(W/2),big=noise(x+300,y+40,34),mid=noise(x,y,11),few=noise(x+9,y+90,3.2),pool=smooth(.56,.66,big+.16*(mid-.5))*(1-smooth(.55,.8,k));
      const b=(.72+.42*mid+.3*few)*(1-.42*pool);fi[i]=min(255,74*b);fi[i+1]=min(255,53*b);fi[i+2]=min(255,36*b);wi[i+1]=255*(pool>.5?.06:.42+.3*few);fi[i+3]=wi[i+3]=255;}
    const map=tex(fi);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const m=new T.Mesh(g,new T.MeshStandardMaterial({map,roughnessMap:tex(wi),roughness:1,vertexColors:true,transparent:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;m.renderOrder=1;pit.add(m);
  }
  {   // and somebody has put a sign up
    const c=document.createElement('canvas');c.width=512;c.height=300;const g=c.getContext('2d');g.fillStyle='#b99a6b';g.fillRect(0,0,512,300);g.strokeStyle='#8d6f45';g.lineWidth=2;for(let i=0;i<16;i++){g.beginPath();g.moveTo(0,i*20+6);g.bezierCurveTo(150,i*20+random()*12,330,i*20-random()*10,512,i*20+8);g.stroke();}
    g.fillStyle='#2c2019';g.textAlign='center';g.font='bold 118px Georgia,serif';g.fillText('MUD',256,130);g.font='italic 52px Georgia,serif';g.fillText('Free to horses',256,214);g.font='30px Georgia,serif';g.fillText('Millers by appointment',256,266);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const wood=new T.MeshLambertMaterial({color:0x7a5a3a}),sx=X-4.9,sz=Z-.9,o=new T.Group();o.position.set(sx,ground(sx,sz),sz);o.rotation.set(0,.3,.045);
    const post=new T.Mesh(new T.BoxGeometry(.1,1.35,.1),wood);post.position.y=.6;const board=new T.Mesh(new T.BoxGeometry(1.12,.66,.05),wood);board.position.set(0,1.12,.06);const face=new T.Mesh(new T.PlaneGeometry(1.1,.64),new T.MeshLambertMaterial({map}));face.position.set(0,1.12,.0875);
    post.castShadow=board.castShadow=true;o.add(post,board,face);pit.add(o);
  }
  // ── what flies ──
  const COUNT=110,bits=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x3a291b,roughness:.5}),COUNT),fly=[...Array(COUNT)].map(()=>({on:false,p:new T.Vector3(),v:new T.Vector3(),r:0,t:0})),M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),sc=new T.Vector3();
  bits.frustumCulled=false;bits.castShadow=true;bits.visible=false;scene.add(bits);let live=0,next=0;
  function fling(n,from,out,up,wide=.5) {
    for(let i=0;i<n;i++){const o=fly[next++%COUNT],a=random()*2*PI,k=random();o.on=true;o.t=0;o.r=.012+.034*random()**2;o.p.set(from.x+(random()-.5)*wide,from.y+(random()-.5)*.25,from.z+(random()-.5)*wide);o.v.set(cos(a)*out*(.4+k),up*(.35+.9*random()),sin(a)*out*(.4+k));}
    bits.visible=true;live=1;
  }
  function flying(dt) {
    if(!live)return;live=0;
    fly.forEach((o,i)=>{if(o.on){o.t+=dt;o.v.y-=9.81*dt;o.p.addScaledVector(o.v,dt);if(o.p.y<ground(o.p.x,o.p.z)-.02 || o.t>4)o.on=false;}
      if(o.on){live++;const l=min(2.2,1+.12*o.v.length());M.compose(o.p,q.setFromEuler(e.set(o.t*5+i,o.t*7,i)),sc.set(o.r*l,o.r,o.r));}else M.makeScale(0,0,0);bits.setMatrixAt(i,M);});
    bits.instanceMatrix.needsUpdate=true;bits.visible=live>0;
  }
  // ── what hits the glass ──
  const glass=document.createElement('canvas');glass.id='splat';glass.hidden=true;glass.setAttribute('aria-hidden','true');film.host.append(glass);
  let drops=[],wiped=0;
  function hit(n) {
    const w=canvas.clientWidth,h=canvas.clientHeight,k=min(1.5,devicePixelRatio||1);if(glass.hidden){glass.width=w*k;glass.height=h*k;drops=[];}
    glass.hidden=false;wiped=0;const u=min(w,h);
    for(let i=0;i<n;i++){const edge=i%3<2,r=u*(edge?.035+.06*random():.012+.02*random());let x=random()*w,y=random()*h*.8;if(edge){const a=random()*2*PI;x=w*(.5+.40*cos(a)*(.8+.3*random()));y=h*(.45+.38*sin(a)*(.8+.3*random()));}
      drops.push({x:x*k,y:y*k,r:r*k,run:(.2+random())*u*.05*k,t:-random()*.16,arms:[...Array(9+(random()*6|0))].map(()=>[random()*2*PI,.7+random()**2*1.5,.10+.2*random()]),c:26+random()*16|0});}
  }
  function smear(dt) {
    if(glass.hidden)return;wiped+=dt;if(wiped>5.2){glass.hidden=true;return;}
    const g=glass.getContext('2d');g.clearRect(0,0,glass.width,glass.height);glass.style.opacity=1-smooth(3.2,5.1,wiped);
    for(const o of drops){o.t+=dt;if(o.t<0)continue;const grow=min(1,.35+o.t*9),slide=steady.matches?0:o.run*max(0,o.t-.5)**.7,r=o.r*grow;g.fillStyle=`rgb(${o.c*2.1|0},${o.c*1.5|0},${o.c})`;
      g.beginPath();g.ellipse(o.x,o.y+slide*.5,r*.82,r*.9+slide*.5,0,0,2*PI);g.fill();if(slide>1){g.beginPath();g.ellipse(o.x+r*.2,o.y+slide+r*.5,r*.2,r*.3+slide*.35,0,0,2*PI);g.fill();}
      for(const [a,l,w] of o.arms){g.beginPath();g.ellipse(o.x+cos(a)*r*l*.72,o.y+sin(a)*r*l*.72,r*l*.42,r*w,a,0,2*PI);g.fill();if(l>1.5){g.beginPath();g.arc(o.x+cos(a)*r*l*1.35,o.y+sin(a)*r*l*1.35,r*w*.8,0,2*PI);g.fill();}}
      g.fillStyle='#ffffff16';g.beginPath();g.ellipse(o.x-r*.25,o.y-r*.3,r*.32,r*.16,-.6,0,2*PI);g.fill();}
  }

  // ── getting in it ──
  const ask=document.createElement('button');ask.id='wallow';ask.className='act';ask.hidden=true;ask.innerHTML='Roll in it <kbd>Enter</kbd>';film.host.append(ask);
  const calm=()=>quests.on && !quests.cur && !quests.busy && !film.active && !film.scene && story2.mare.where!=='following' && !tales?.vigil && !tales?.busy && !quiet() && !(s.swim || s.crash || s.fall || s.flight || s.rear>=0) && !horse.motor && ![...film.host.querySelectorAll('.act')].some(b=>b!==ask && !b.hidden);
  const beat=secs=>skip?Promise.resolve():Promise.race([wait(secs),new Promise(r=>release.push(r))]);
  let stage=0,down=false;
  async function roll() {
    if(busy)return;busy=true;skip=false;release=[];stage=0;down=false;ask.hidden=true;gait(0);
    const first=!seen.mud,y=ground(X,Z),spot={x:X+1.9,z:Z-2.35,v:4};let mine=false;
    film.letterbox(true,()=>{skip=true;for(const r of release)r();});document.activeElement?.blur?.();
    try {
      await film.fade(1,.3);
      place(X-.2,Z,0);s.yaw=s.headF=0;if(dog.ready && !dog.active && !dog.post){dog.jump(spot.x,spot.z,-1.9);dog.guide=spot;mine=true;}
      Object.assign(I,{id:16,last:16,t:0,w:1,out:false,over:true,swapped:false,lieT:0,lieNext:1e9,dur:1e9,side:1,hold:null});
      const wide=max(1,.62/camera.aspect),v=(x,h,z,X1,y1,Z1,fov)=>({pos:new T.Vector3(X+x*wide,y+h+1.1*(wide-1),Z+z*wide),look:new T.Vector3(X+X1,y+y1,Z+Z1),fov});
      film.play({from:v(-1.4,1.7,7.2,.1,1,0,42),to:v(.6,1.05,5.6,.1,.6,0,42),secs:4.6,easeIn:.01}).catch(()=>{});film.fade(0,.35);
      await beat(4.5);
      // His face, upside down.
      if(!skip)film.play({from:v(3.5,.55,2.1,.7,.45,.1,44),to:v(3.0,.42,2.6,.4,.5,0,44),secs:5,easeIn:.01}).catch(()=>{});
      await beat(4.9);
      if(!skip)film.play({from:v(5.0,.85,3.9,.5,.8,.4,46),to:v(4.7,1.05,3.7,.5,1.05,.4,46),secs:9,easeIn:.01}).catch(()=>{});
      await beat(4.75);
      if(skip){await film.fade(1,.2);Object.assign(I,{id:0,w:0,out:false,hold:null,still:0,next:14});if(stage<9 && mine)DOG.uMud.value=.75;stage=9;}
      mud=1;dry=0;wash=-1;seen.mud=(seen.mud??0)+1;seen.muddy=1;saveStory();
      if(skip)film.fade(0,.4);
      if(mine)dog.shake();await beat(1.6);
    } catch(err){console.error(err);}
    finally {
      film.end();film.letterbox(false);busy=false;near=-4;if(mine && dog.guide===spot)dog.guide=null;I.lieNext=0;
      fun.say('The dog',mine?first?'Now I’m wearing it too. Thank you.':['I was standing in the exact same place last time.','You could do that facing the other way.','I had one clean ear.'][(seen.mud-2)%3]:'You look like a hill.',null,.4);
    }
  }
  // Told by the roll's own clock (index.html, RL): down 3.6, over 4.25, on his back 5.5, off it 9.6, up from 9.9, shakes at 12.3.
  function rolling(dt) {
    if(I.id===16)down=true;else if(!down)return;
    const t=I.id===16?I.t:99;mud=max(mud,.95*smooth(4,9.4,t<99?t:9.4));if(t<99){dry=max(0,dry-dt);wash=-1;}
    if(t<99 && t>8.7)I.out=true;                                      // up from here, and not back to lying there
    const low=()=>at.set(X+(random()-.5)*1.4,ground(X,Z)+.12,Z+(random()-.5)*.9),step=(k,when,go)=>{if(stage===k && t<99 && t>=when){stage++;go();}};
    step(0,3.0,()=>{sound('squelch',.5,.8);fling(10,low(),1.2,1.7);});
    step(1,4.3,()=>{sound('squelch',.7,.65);fling(22,low(),2.1,2.8,1.4);});
    step(2,5.4,()=>{sound('squelch',.6,.9);sound('snort',.4,.9);fling(16,low(),1.7,2.4,1.2);});
    step(3,6.4,()=>{sound('squelch',.45,1.1);fling(10,low(),1.4,2.2,1);});
    step(4,7.4,()=>{sound('squelch',.5,.85);fling(12,low(),1.6,2.3,1);});
    step(5,9.4,()=>{sound('squelch',.7,.7);fling(18,low(),1.9,2.1,1.2);});
    step(6,12.25,()=>{sound('shake',.6,.8);sound('snort',.45,1.05);});
    if(stage===7 && t<99){for(let i=0;i<4;i++)if(random()<dt*30)fling(3,at.set(X+(random()-.4)*1.6,ground(X,Z)+1.2+.5*random(),Z),3.6,2.2,.5);}
    step(7,12.55,()=>{fling(26,at.set(X+.4,ground(X,Z)+1.4,Z),4.2,2.4,.8);hit(9);sound('squelch',.5,1.5);if(dog.ready && !dog.active)DOG.uMud.value=.75;});
    step(8,12.85,()=>hit(6));
  }

  // ── what people say ──
  const herdAt=(id,r)=>{const all=sites.get(id)?.stock?.all;let b=null,d=r;if(all)for(const a of all){const q=hypot(a.x-s.x,a.z-s.z);if(q<d){d=q;b=a;}}return b;},over=(a,h)=>v=>v.set(a.x??a[0],ground(a.x??a[0],a.z??a[1])+h,a.z??a[1]);
  const TALK=[
    ['mudCows',()=>herdAt('pump',19),2.2,[['A cow','Is he one of ours?'],['Another cow','He’s brown now. Let him in.']]],
    ['mudSheep',()=>herdAt('fold',19),1.5,[['Linda','BEAR!'],['Another sheep','That’s a dirty horse, Linda.']]],
    ['mudGoat',()=>hypot(s.x-TOLL[0],s.z-TOLL[1])<13?TOLL:null,2.1,[['The goat','It’s extra for mud.']]],
  ];
  function remarks() {
    if(mud<.6 || fun.line || !quests.on || quests.cur || quests.busy || film.scene || abs(s.v)>9)return;
    for(const [id,who,h,lines] of TALK){if(seen[id])continue;const a=who();if(!a)continue;seen[id]=1;saveStory();lines.forEach(([n,text],i)=>fun.say(n,text,over(a,h),i?.4:.2));return;}
  }
  let wetTime=0;
  function update(dt) {
    const d=hypot(s.x-X,s.z-Z);pit.visible=d<260;flying(dt);smear(dt);
    if(busy)rolling(dt);
    else {
      near=d<3.3 && abs(s.v)<1.2 && calm()?near+dt:min(0,near);const on=near>.35;if(ask.hidden===on)ask.hidden=!on;
      if(on){at.set(s.x,ground(s.x,s.z)+2.75,s.z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight;ask.style.left=min(w-90,max(90,(at.x+1)*w/2))+'px';ask.style.top=min(h-140,max(w<600?312:196,(1-at.y)*h/2))+'px';}
      if(mud>0) {
        dry=min(1,dry+dt/200);
        // The water takes it off up to where it reached him; swimming, all of it. Rain, slowly.
        const deep=s.swim>.3?2.6:max(0,-1-height(s.x,s.z));
        if(deep>.05){wetTime+=dt;const to=deep+(abs(s.v)>1?.22:.06);if(to>wash){wash=max(wash,-.05);wash+=(to-wash)*(1-exp(-1.5*dt));}dry=max(0,dry-dt/3);}
        const rain=wetness.rainfall.value;if(rain>.2){mud-=dt*rain/45;dry=max(0,dry-dt/8);}
        if(wash>2.05 || mud<=0)clean(rain<=.2);
      }
      if((sampled-=dt)<0){sampled=.7;remarks();}
    }
    if(DOG.uMud.value>0 && !busy){DOG.uDry.value=min(1,DOG.uDry.value+dt/90);DOG.uMud.value=max(0,DOG.uMud.value-dt*(height(D.x,D.z)<-1.15?.5:.75/150));if(!DOG.uMud.value)DOG.uDry.value=0;}else if(busy && I.id===16 && I.t<12)DOG.uDry.value=0;
    COAT.uMud.value=mud;COAT.uDry.value=dry;COAT.uWash.value=wash;
  }
  // The brush takes it off too (groom.js): k, how much of him is done.
  function brushed(k){if(mud>0){mud=min(mud,1-k);if(mud<=0)clean(false);}}
  function clean(swum) {
    mud=0;wash=-1;dry=0;seen.muddy=0;saveStory();
    if(swum && !seen.washed && !fun.line && !quests.cur && !quests.busy){seen.washed=1;saveStory();fun.say('The dog','Oh, it’s you.',null,.8);}
  }
  ask.onclick=ev=>{ev.stopPropagation();if(!busy)roll();};
  addEventListener('keydown',ev=>{if(ev.key==='Enter' && !ev.repeat && !ask.hidden && !busy && !ev.target.closest?.('button,input,[contenteditable]')){ev.preventDefault();ev.stopImmediatePropagation();ask.click();}},true);
  return {update,roll,hit,brushed,get busy(){return busy;},get shake(){return busy?3.4:1;},pit,get mud(){return mud;},get wash(){return wash;},set(m,d=0){mud=m;dry=d;wash=-1;}};
}
