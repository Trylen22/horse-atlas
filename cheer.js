// When something goes right: he goes up on his hind legs against the sky, and the dog tears round him in circles.
// After a mission it has the camera (missions.js); after a strike it happens where he stands (bowl.js).
import * as T from 'three';
import {ground} from './valley.js';

const {hypot,max,min,cos,sin,PI,atan2}=Math,wait=ms=>new Promise(r=>setTimeout(r,ms));
const steady=matchMedia('(prefers-reduced-motion: reduce)');
export const able=horse=>{const s=horse.state;return !s.swim && !s.crash && !s.fall && !s.flight && !horse.motor && s.rear<0;};
export const up=horse=>{if(able(horse) && !steady.matches)horse.state.pendingRear=true;};

// Round and round him, flat out.
export function laps(dog,horse,secs=3.4) {
  if(!dog.ready || dog.active || dog.post || dog.guide || steady.matches)return;
  const s=horse.state,D=dog.state,me={x:D.x,z:D.z,v:7},t0=performance.now();let a=atan2(D.z-s.z,D.x-s.x);dog.guide=me;
  const t=setInterval(()=>{
    if(dog.guide!==me || performance.now()-t0>secs*1000){clearInterval(t);if(dog.guide===me)dog.guide=null;return;}
    const b=atan2(D.z-s.z,D.x-s.x);a=b+.95;me.x=s.x+3.1*cos(a);me.z=s.z+3.1*sin(a);
  },50);
}

export async function cheer({film,camera,horse,dog,gait,sound},card) {
  const s=horse.state;
  if(steady.matches || !able(horse) || film.active){card();return;}
  gait(0);for(let i=0;i<30 && s.v>.25;i++)await wait(80);
  // Low in front of him and to one side: whichever side the ground does not get in the way.
  const wide=max(1,1.05/camera.aspect),spot=(f,r,h)=>{const c=cos(s.yaw),n=sin(s.yaw),x=s.x+c*f+n*r,z=s.z-n*f+c*r;return new T.Vector3(x,max(ground(x,z)+.35,ground(s.x,s.z)+h),z);};
  const q=ground(spot(4,3,0).x,spot(4,3,0).z)<=ground(spot(4,-3,0).x,spot(4,-3,0).z)?1:-1,y=ground(s.x,s.z);
  // He stands to the right of the middle on a wide screen: the card is on the left.
  const off=camera.aspect>1.1?.75*q:0,look=h=>new T.Vector3(s.x+cos(s.yaw)*(.35+off*.55*q)-sin(s.yaw)*-off*.8,y+h,s.z-sin(s.yaw)*(.35+off*.55*q)-cos(s.yaw)*-off*.8);
  film.letterbox(true);
  film.play({from:{pos:spot(4.3*wide,3.1*wide*q,.5),look:look(1.35),fov:46},to:{pos:spot(4.7*wide,2.2*wide*q,.42),look:look(1.75),fov:48},secs:4.1,easeIn:.35,easeOut:.7}).catch(()=>{});
  await wait(260);up(horse);laps(dog,horse,4);sound('nicker',.6,1.06);
  await wait(1150);card();await wait(2450);
  film.letterbox(false);
}
