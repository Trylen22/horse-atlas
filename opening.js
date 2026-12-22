// The opening: thirty-six seconds before the game, cut to the bars of assets/sound/opening.mp3 (tools/make_opening.py).
// Nothing is recorded. The game's own horse, dog and valley play it live in the Wildflower Meadow, so a new head,
// a new tree or a new sky is in the opening the day it is in the game.
import * as T from 'three';
import {actor,dispose,drive} from './herd.js';
import {story2} from './story.js';

const {sin,cos,min,max,PI,random}=Math;
const BAR=4*60/144,CAST=[
  ['walt','Walt Pruitt','#d8452e'],['martha','Martha Pruitt','#e9a13b'],['reyes','Rosa Reyes','#2f9e8f'],['gus','Gus Varga','#7a4bc2'],
  ['earl','Earl','#2f78c4'],['lily','Lily Pruitt','#e8628f'],['dale','Dale','#4f9a3c'],['ann','Ann Pruitt','#3a4fb0']];
const FIELD=[-1010,-1186];             // where the gallop starts: an open mile of flowers, no fences or stones
const DUSK=[-800,-1158];

export function opening({film,ground,region,scene,horse,dog,daylight,create,pose,place,gait,sound,wake,heard,music}) {
  const s=horse.state,calm=matchMedia('(prefers-reduced-motion: reduce)');
  const track=new Audio('assets/sound/opening.mp3');track.preload='auto';
  const stage=document.createElement('div');stage.id='show';stage.hidden=true;
  stage.innerHTML='<canvas id="showLines"></canvas><div id="showCast"></div><h2 id="showTitle" hidden><span>Horse</span><span>Atlas</span></h2><div id="showFlash"></div>';
  film.host.append(stage);
  const lines=stage.querySelector('canvas'),ink=lines.getContext('2d'),cast=stage.querySelector('#showCast'),title=stage.querySelector('#showTitle'),flash=stage.querySelector('#showFlash');
  const faces=CAST.map(([id])=>{const i=new Image();i.src=`portraits/${id}.webp`;return i;});

  let busy=false,skipped=false,band=[],streak=null,clock=0,t0=0,step=null,cuts=[];
  const at=async bar=>{                                    // wait for a bar line of the music
    while(!skipped) {
      const now=playing()?track.currentTime:(performance.now()-t0)/1000,left=bar*BAR-now;
      if(left<=.012)return;
      await new Promise(r=>{cuts.push(r);setTimeout(r,min(left*1000,120));});
      cuts.length=0;
    }
  };
  const playing=()=>!track.paused && track.currentTime>0;
  const pop=()=>{if(calm.matches)return;flash.getAnimations().forEach(a=>a.cancel());flash.animate([{opacity:.85},{opacity:0}],{duration:190,easing:'ease-out'});};

  // A camera carried with him. fwd, side, up: metres from him; the look point the same way.
  const rig=(fwd,side,h,lf,ls,lh,fov,shake=0)=>t=>{
    const c=cos(s.headF??s.yaw),n=-sin(s.headF??s.yaw),y=ground(s.x,s.z),j=calm.matches?0:shake;
    return {pos:new T.Vector3(s.x+c*fwd-n*side,y+h+j*sin(t*31)*.6,s.z+n*fwd+c*side+j*sin(t*23)),
      look:new T.Vector3(s.x+c*lf-n*ls,y+lh+j*sin(t*27),s.z+n*lf+c*ls),fov};
  };
  const shot=(from,to,secs)=>{if(!skipped)film.play({from,to,secs}).catch(()=>{}),film.shot.hold=true;};
  function run(x,z,yaw=0,g=4,v=11) {place(x,z,yaw);gait(g);s.v=v;}
  const beside=(fwd,side)=>()=>{const c=cos(s.yaw),n=-sin(s.yaw);return {x:s.x+c*fwd-n*side,z:s.z+n*fwd+c*side,yaw:s.yaw,v:s.v};};

  // Speed lines, drawn a dozen times a second like cel animation. 'in': out of the centre; 'by': streaming past.
  function streaks() {
    const W=lines.width=lines.clientWidth/2|0,H=lines.height=lines.clientHeight/2|0;
    if(!streak || calm.matches)return;
    ink.fillStyle='#fff';
    if(streak==='in')for(let i=0;i<54;i++) {
      const a=random()*2*PI,w=.004+.014*random(),r=(.52+.3*random())*Math.hypot(W,H)/2,R=Math.hypot(W,H);
      ink.globalAlpha=.25+.55*random();ink.beginPath();ink.moveTo(W/2+cos(a)*r,H/2+sin(a)*r);
      ink.lineTo(W/2+cos(a-w)*R,H/2+sin(a-w)*R);ink.lineTo(W/2+cos(a+w)*R,H/2+sin(a+w)*R);ink.fill();
    } else for(let i=0;i<26;i++) {
      const edge=random()**2*.34,y=(random()<.5?edge:1-edge)*H,l=(.2+.6*random())*W,x=random()*(W+l)-l;
      ink.globalAlpha=.16+.4*random();ink.beginPath();ink.moveTo(x,y);ink.lineTo(x+l,y-.6-1.6*random());ink.lineTo(x+l,y+.8);ink.fill();
    }
  }
  function face(i) {
    const [,name,colour]=CAST[i],el=document.createElement('div');
    el.className='face'+(i%2?' turn':'');el.style.setProperty('--c',colour);
    const slab=document.createElement('div'),b=document.createElement('b');slab.append(faces[i]);b.textContent=name;
    el.append(slab,b);cast.replaceChildren(el);
  }

  async function cut() {
    // ── before the drums: the valley, then him ──
    daylight.set(.262);
    run(FIELD[0]+60,FIELD[1],0,0,0);dog.pace=()=>({x:s.x-6,z:s.z+3,yaw:0,v:0});
    const [x,z]=[s.x,s.z],y=ground(x,z),p=(a,b,c)=>new T.Vector3(x+a,y+b,z+c);
    shot({pos:p(-19,.55,7),look:p(20,4.5,2),fov:40},{pos:p(-15,2.7,6),look:p(20,4.2,1.4),fov:36},2*BAR+.4);
    film.fade(0,1.6);
    await at(2);
    shot({pos:p(3.6,.5,2.5),look:p(.7,1.55,0),fov:36},{pos:p(3.1,.75,2.2),look:p(.95,1.8,0),fov:29},2*BAR);
    await at(3.45);if(!skipped)sound('whinny',.55);
    // ── the drums: he goes ──
    await at(4);if(skipped)return;
    daylight.set(.30);run(...FIELD);dog.pace=beside(-2.2,-2.3);pop();
    shot(rig(.9,2.5,.42,.55,0,.42,40,.035),rig(1.5,2.2,.36,.7,0,.5,36,.035),BAR);
    await at(5);pop();
    shot(rig(-4.6,.75,.36,2,-.1,1.1,44,.05),rig(-3.5,.6,.42,2,-.1,1.15,48,.05),BAR);
    await at(6);streak='by';
    dog.pace=beside(.4,2.5);
    shot(rig(1.6,10.5,1.0,.6,0,1.25,33),rig(3.4,8.6,1.25,.5,0,1.2,33),2*BAR);
    // ── the people ──
    for(let i=0;i<8;i++) {
      await at(8+i/2);if(skipped)return;
      streak=null;face(i);pop();
      if(i===4)gather();
    }
    // ── flat out ──
    await at(12);if(skipped)return;
    cast.replaceChildren();pop();streak='in';
    daylight.set(.33);run(...FIELD);dog.pace=beside(-1.5,1.9);
    shot(rig(12,.7,.75,0,0,1.35,22,.03),rig(6.2,.55,.95,0,0,1.5,26,.03),BAR);
    await at(13);streak=null;
    shot(rig(-1,.2,13,.8,0,0,40),rig(1.5,.1,8,.8,0,0,42),BAR);
    await at(14);streak='by';
    shot(rig(-3.4,-3.1,1.9,6,.5,1.5,50,.03),rig(-1.2,-2.5,1.75,7,.3,1.7,54,.03),BAR*.98);
    await at(15);if(skipped)return;
    // Over the top of us.
    streak='in';pop();dog.pace=beside(-9,3);
    const hop=[s.x+17,s.z];
    shot({pos:new T.Vector3(hop[0],ground(...hop)+.3,hop[1]+.75),look:new T.Vector3(hop[0]-9,ground(...hop)+1.5,hop[1]),fov:62},
      ()=>({pos:new T.Vector3(hop[0]+.6,ground(...hop)+.3,hop[1]+.9),look:new T.Vector3(min(s.x,hop[0]-1.2),ground(...hop)+1.7,s.z),fov:66}),BAR);
    await at(15.62);if(!skipped)jump();
    // ── dusk: the wild ones, and the one who stops ──
    await at(16);if(skipped)return;
    streak=null;daylight.set(.737);
    place(DUSK[0]+2,DUSK[1]+21,0);gait(0);dog.pace=()=>({x:s.x-3,z:s.z+2,yaw:0,v:0});
    clock=0;step=wild;
    const g=ground(...DUSK),q=(a,b,c)=>new T.Vector3(DUSK[0]+a,g+b,DUSK[1]+c);
    shot({pos:q(-4,.5,10.5),look:q(-6,1.7,-1),fov:46},{pos:q(2,.6,9.5),look:q(5,1.75,-1),fov:44},1.62*BAR);
    await at(17.6);
    const m=()=>band[0]??{x:DUSK[0],z:DUSK[1],yaw:0};
    shot(()=>({pos:new T.Vector3(m().x+3.4,g+1.0,m().z+4.4),look:new T.Vector3(m().x+.35,g+1.45,m().z),fov:33}),
      ()=>({pos:new T.Vector3(m().x+2.9,g+1.15,m().z+3.7),look:new T.Vector3(m().x+.5,g+1.6,m().z),fov:27}),1.2*BAR);
    // ── the name ──
    await at(18.55);if(skipped)return;
    step=null;clear();
    daylight.set(.742);run(DUSK[0]-20,DUSK[1],.35,0,0);dog.pace=beside(-1.4,2.6);
    dog.pace=(f=>()=>({...f(),v:0}))(dog.pace);
    shot(rig(4.2,6,.42,-2.1,0,1.95,44),rig(4.5,6.6,.5,-2.2,0,2.05,44),3.4*BAR);
    s.rear=0;sound('whinny',.7,1.05);
    await at(19);if(skipped)return;
    title.hidden=false;pop();
    if(!calm.matches){streak='in';stage.animate([{transform:'translate(9px,-7px)'},{transform:'translate(-7px,5px)'},{transform:'translate(4px,3px)'},{transform:'none'}],{duration:260});}
    await at(19.8);streak=null;
    await at(21.3);
    if(!skipped)await film.fade(1,1.3);
  }
  function jump() {jumping?.(horse);}
  let jumping=null;
  function gather() {for(let i=0;i<6;i++)band.push(actor(create,i,DUSK[0]-(i?9:12)-i*2.7,DUSK[1]+[0,-2.6,-5,1.6,-7.5,-3.8][i],0));}
  function wild(dt) {
    clock+=dt;
    for(const h of band) {
      const old=h.mare,stop=old && clock>1.5;
      if(clock<dt*1.5)h.speed=old?6.2:9;
      drive(h,pose,{x:DUSK[0],z:DUSK[1]+10},dt,{u:stop?h.x:DUSK[0]+90,v:h.z,pace:stop?0:old?6.4:9.6,turn:stop && clock>2.4?-1.02:h.yaw,lift:stop?1:0,rate:1.7});
    }
  }
  function clear() {while(band.length)dispose(band.pop());}

  async function play({jump:leap,then}={}) {
    if(busy)return;
    busy=true;skipped=false;jumping=leap;
    const was={t:daylight.t,on:daylight.playing,x:s.x,z:s.z,yaw:s.yaw};
    daylight.playing=false;music(true);
    wake?.();
    stage.hidden=false;film.host.classList.add('showing');
    film.letterbox(true,()=>{skipped=true;cuts.forEach(r=>r());});
    await film.fade(1,.01);
    t0=performance.now();track.currentTime=0;track.volume=heard()?.8:0;
    track.play().catch(()=>{});
    try {await cut();} catch(e){console.error(e);}
    if(skipped)await film.fade(1,.3);
    film.end();streak=null;step=null;clear();cast.replaceChildren();title.hidden=true;stage.hidden=true;dog.pace=null;
    if(s.rear>=0)s.rear=-1;
    gait(0);place(was.x,was.z,was.yaw);dog.jump?.(was.x-3,was.z+2.5,was.yaw);
    daylight.set(was.t);daylight.playing=was.on;
    const out=track.volume,f=setInterval(()=>{track.volume=max(0,track.volume-out/12);if(track.volume<=0){clearInterval(f);track.pause();}},60);
    story2.opened=true;music(false);
    await new Promise(r=>setTimeout(r,350));
    film.letterbox(false);film.host.classList.remove('showing');
    busy=false;
    await then?.();
    if(film.black && !film.scene)film.fade(0,1.2);
  }

  // Before it: the name, and one thing to do. The tap or key is also what lets a browser play sound.
  function door(begin) {
    const el=document.createElement('div');el.id='begin';
    el.innerHTML='<h2><span>Horse</span><span>Atlas</span></h2><button>Begin</button>';
    document.body.append(el);
    const b=el.querySelector('button');b.focus({preventScroll:true});
    const go=e=>{
      if(e.type==='keydown' && (e.ctrlKey || e.metaKey || e.altKey || e.key==='Tab'))return;
      e.preventDefault();e.stopImmediatePropagation();
      removeEventListener('keydown',go,true);el.removeEventListener('click',go);
      wake?.();begin();el.classList.add('gone');setTimeout(()=>el.remove(),700);
    };
    addEventListener('keydown',go,true);el.addEventListener('click',go);
  }

  let drawn=0;
  function update(dt) {
    if(!busy)return;
    step?.(dt);
    if((drawn+=dt)>1/14){drawn=0;streaks();}
  }
  return {play,door,update,get busy(){return busy;},get track(){return track;}};
}
