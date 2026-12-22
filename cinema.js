// A small director. The game keeps running underneath; a shot only borrows the camera for the frames it is on,
// then hands it back exactly where the player had it. Shots, the letterbox and the fade are all it does.
import * as T from 'three';

const {min,max,exp}=Math;
const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};
export const wait=s=>new Promise(r=>setTimeout(r,s*1000));

export function cinema(host,ground) {
  const veil=document.createElement('div');veil.id='veil';
  const bars=document.createElement('div');bars.id='letterbox';
  const skip=document.createElement('button');skip.id='skipScene';skip.textContent='Skip';skip.hidden=true;
  host.append(bars,veil,skip);
  const pos=new T.Vector3(),quat=new T.Quaternion(),q=new T.Quaternion(),p=new T.Vector3(),look=new T.Vector3();
  const rig=new T.PerspectiveCamera(),saved={pos:new T.Vector3(),quat:new T.Quaternion(),fov:0};
  let shot=null,held=false,skipper=null,black=0;

  // from/to are {pos,look,fov}. A pose may be a function of the shot's own time so it can follow someone.
  function play({from,to=from,secs=4,easeIn=0,easeOut=0}) {
    shot?.done(false);
    return new Promise(done=>{shot={from,to,secs,easeIn,easeOut,t:0,done:v=>{done(v);}};});
  }
  function end(){const s=shot;shot=null;s?.done(false);}
  const value=(v,t)=>typeof v==='function'?v(t):v;
  // Called once per frame, before the world decides what to draw. True while a shot has the camera.
  function shoot(camera,dt) {
    if(!shot)return false;
    const s=shot,t=s.t+=dt;
    saved.pos.copy(camera.position);saved.quat.copy(camera.quaternion);saved.fov=camera.fov;
    const k=smooth(t/s.secs),a=value(s.from,t),b=value(s.to,t);
    pos.copy(a.pos).lerp(b.pos,k);look.copy(a.look).lerp(b.look,k);
    if(ground)pos.y=max(pos.y,ground(pos.x,pos.z)+.18);
    rig.position.copy(pos);rig.up.set(0,1,0);rig.lookAt(look);
    let fov=(a.fov??38)+((b.fov??a.fov??38)-(a.fov??38))*k;
    // Shots are framed for a wide window; a tall phone needs a taller lens to keep the same width in frame.
    if(camera.aspect<1.5)fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov/2))*1.5/max(.55,camera.aspect)));
    let w=1;
    if(s.easeIn)w=min(w,smooth(t/s.easeIn));
    if(s.easeOut)w=min(w,smooth((s.secs-t)/s.easeOut));
    camera.position.lerpVectors(saved.pos,rig.position,w);
    camera.quaternion.copy(q.copy(saved.quat).slerp(rig.quaternion,w));
    camera.fov=saved.fov+(min(88,fov)-saved.fov)*w;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    if(t>=s.secs && !s.hold){s.over=true;}
    held=true;
    return true;
  }
  // After the frame is drawn: give the player's camera back untouched.
  function release(camera) {
    if(!held)return;
    held=false;
    camera.position.copy(saved.pos);camera.quaternion.copy(saved.quat);camera.fov=saved.fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    if(shot?.over){const s=shot;s.over=false;s.done(true);if(shot===s && !s.keep)shot=null;}
  }
  async function fade(to,secs=.8) {
    black=to;veil.style.transition=`opacity ${secs}s ease-in-out`;veil.style.opacity=to;
    await wait(secs);
  }
  function letterbox(on,onSkip=null) {
    host.classList.toggle('scene',on);
    skipper=onSkip;skip.hidden=!onSkip;
  }
  skip.onclick=()=>{const f=skipper;skipper=null;skip.hidden=true;f?.();};
  // A close-up gives way to any key: riding on is the way out of it.
  const yieldShot=()=>{if(shot && !host.classList.contains('scene'))shot.t=max(shot.t,shot.secs-shot.easeOut);};
  host.addEventListener('pointerdown',yieldShot);
  addEventListener('keydown',e=>{
    if(!skipper){yieldShot();return;}
    if(e.key==='Escape'){skip.click();}
    if(!e.ctrlKey && !e.metaKey && !e.altKey){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  return {host,play,end,shoot,release,fade,letterbox,get shot(){return shot;},get active(){return !!shot;},
    get scene(){return host.classList.contains('scene');},get black(){return black;}};
}

// A close look at one prop: ease in from wherever the camera is, hold, ease back.
export function closeUp(film,mesh,rider,ground) {
  const box=new T.Box3().setFromObject(mesh),c=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
  const r=max(.16,size.length()/2);
  const dir=new T.Vector3(rider.x-c.x,0,rider.z-c.z).normalize();
  const far=min(2.4,max(.62,r*2.5));
  // Come at it a little from the side, so his own nose is not in the way.
  dir.applyAxisAngle(new T.Vector3(0,1,0),.42);
  const pos=c.clone().addScaledVector(dir,far).add(new T.Vector3(0,far*.36,0));
  const push=c.clone().addScaledVector(dir,far*.86).add(new T.Vector3(0,far*.31,0));
  film.host.classList.add('closeup');
  return film.play({from:{pos,look:c,fov:36},to:{pos:push,look:c,fov:34},secs:3.1,easeIn:.75,easeOut:.7}).finally(()=>film.host.classList.remove('closeup'));
}
