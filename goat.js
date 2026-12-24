// The toll on the high road, between the lookout and Granite Ridge. A goat stands across it. She charges once each way,
// the dog does the talking, and after that she keeps to her rock at the side.
// How she is put together and how she moves is in nanny.js.
import * as T from 'three';
import {ground} from './valley.js';
import {goatsOf} from './nanny.js';

const {hypot,min,max,PI,sin,cos,atan2,abs}=Math;
export const TOLL=[-668,-2387.6,.27];                       // and which way the road runs
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k),clamp=(v,a,b)=>min(b,max(a,v));

export function goat({scene,horse,dog,say,talking,once,seen,camera,seat,filmed,send,prop,solid,gait,sound}) {
  const s=horse.state,D=dog.state,[X,Z,YAW]=TOLL,side=[sin(YAW),cos(YAW)],far=()=>hypot(s.x-X,s.z-Z);
  const RX=X+side[0]*3.7,RZ=Z+side[1]*3.7,HIGH=.78;
  const rock=prop([RX,RZ],b=>{b.part('boulder',0,.2,0,1.25,.66,1.05,0x8b8c83,0,.5);b.part('boulder',.85,.06,.55,.5,.34,.45,0x7c7e76,0,1.7);},o=>solid(o,0,0,1.7,1.5,.8));
  const she={x:X,z:Z,yaw:YAW+PI/2,s:1.1,down:0,nod:2,stare:true,cud:1.5,haste:1.15,air:0,tilt:0,dip:0},at=new T.Vector3(),ray=new T.Raycaster(),DOWN=new T.Vector3(0,-1,0),tops=new Map();
  let body=null,t=0,hop=-1,up=false,away=true,busy=0,cry=6;
  // The top of the rock under each of her feet, looked up once a place.
  function top(x,z) {
    const k=Math.round(x*40)+','+Math.round(z*40);
    if(!tops.has(k)){ray.set(at.set(x,ground(RX,RZ)+3,z),DOWN);const y=ray.intersectObject(rock.g,true)[0]?.point.y ?? -1e9;tops.set(k,max(y,ground(RX,RZ)+HIGH-.16));}
    return tops.get(k);
  }
  function stand(){she.x=up?RX:X;she.z=up?RZ:Z;she.yaw=YAW+PI/2+(up?PI*.75:0);she.air=she.tilt=she.dip=0;}
  // Where she is, whether or not her body is here yet.
  const here=v=>v.set(she.x,(up?top(RX,RZ):hop>=0?base():ground(X,Z))+she.air,she.z),rise=()=>smooth(clamp((hop-.35)/.62,0,1)),base=()=>{const k=rise();return ground(X,Z)*(1-k)+top(RX,RZ)*k;};
  function floor(x,z){return hop>=.35 && hop<.97?base():hop>=.97 || up?top(x,z):ground(x,z);}
  function update(dt,free) {
    const d=far(),near=d<190;rock.g.visible=near;body?.show(near);if(d>140){away=true;if(hop<0 && !seen.toll2)up=false;}
    if(!near)return false;
    if(!body){body=goatsOf(scene,1);body.show(true);up=!!seen.toll2;stand();}
    t+=dt;busy-=dt;
    if(hop>=0) {
      hop+=dt;const k=rise();
      she.x=X+(RX-X)*k;she.z=Z+(RZ-Z)*k;she.yaw=YAW+PI/2+k*(PI*.75);
      she.air=sin(k*PI)*.55;she.tilt=sin(k*PI*2)*.32;she.dip=hop<.35?sin(hop/.35*PI)*.10:hop>.97?sin(min(1,(hop-.97)/.3)*PI)*.08:0;
      if(hop>1.3){hop=-1;up=true;stand();sound('hoof_a',.25,1.6);}
    } else if(!up)stand();
    // Chewing, always. She looks at whoever is nearest, and blinks for nobody.
    she.haste=busy>0?.85:1.2;const e=hypot(D.x-she.x,D.z-she.z)<d && busy>0 && sin(t*.9)>0?D:s;
    if(body.herd[0])body.herd[0].floor=floor;
    body.draw([she],dt,e.x,e.z);
    if(up && d<70 && (cry-=dt)<0){cry=16+20*Math.random();if(!talking()){const rate=.93+.14*Math.random(),[name,secs]=Math.random()<.6?['goat_a',1.05]:['goat_b',.55];body.herd[0]?.moo(secs/rate);sound(name,.6*(1-d/75)**1.5,rate);}}
    if(!up && hop<0 && d<1.9){hop=0;return false;}                       // she knows what a horse weighs
    if(up || hop>=0 || !free || !away || d>8.5 || abs(s.v)>6.5 || hypot(D.x-s.x,D.z-s.z)>16)return false;
    const n=seen.toll1?2:1;once('toll'+n);away=false;busy=n===1?17:11;gait(0);
    let long=4.2;const over=v=>{here(v).y+=1.62;return v;},her=(q,w=.5)=>{long+=1.7+q.length*.062+w;say('A goat',q,over,w);},pup=(q,w=.5)=>{long+=1.7+q.length*.062+w;say('The dog',q,null,w);};
    // From the horse's side of the road, with the goat square in the middle of it.
    const a=atan2(-(s.z-Z),s.x-X);    
    if(n===1){her('Stop. This is a toll road.',.8);pup('Since when?');her('Since I stood on it.');pup('How much?');her('What have you got?');pup('Fleas.');her('Go on through.',.9);}
    else {her('There’s a toll for this direction too.',.8);pup('We already paid you.');her('You paid me in fleas. I haven’t slept.');pup('No refunds.');}
    // The camera stays on her, up onto the rock and all.
    const eye=seat(X,Z,5*max(1,1.1/camera.aspect),[.42,-.42,.1,.8,-.8,1.2].map(q=>a+q),1.15),aim=new T.Vector3(X,ground(X,Z)+.85,Z),on=new T.Vector3();
    const from=(k,w)=>()=>{here(on).y+=.8;aim.lerp(on,hop>=0||up?.07:0);return {pos:eye(k,w),look:aim.clone(),fov:42};};
    filmed({from:from(1,0),to:from(.88,-.1),secs:long,easeIn:.6});send(X+cos(a-.22)*1.75,Z-sin(a-.22)*1.75,long);leave=1;
    return true;
  }
  let leave=0;
  return {update(dt,free){if(leave && !talking()){leave=0;if(!up && hop<0)hop=0;}return update(dt,free);},get g(){return body?.herd[0]?.group ?? null;},get up(){return up;}};
}
