// What a horse does when he is left alone: he eats. Standing still on grass his head goes down and he grazes, by water
// he drinks, and now and then he comes up out of a drift of flowers with one still in his lips.
//   fare(s)          what is under his nose: 'drink', 'graze' or null
//   neck(A,w,tools)  the neck and head for it, called where the other standing idles bend him (index.html, ids 17, 18)
//   leg(A,L,w)       one front hoof forward, the other back, as they stand to reach the ground
//   update(dt)       the flower, the drips and the rings on the water
import * as T from 'three';
import {ground,wet,height,wear,trailDistance,bank,inPass,yard,line,forest,meadow,noise} from './valley.js';

const {sin,cos,abs,min,max,PI,random}=Math,ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const GRAZE=17,DRINK=18;
const nose=(s,d=1.42)=>[s.x+d*cos(s.yaw),s.z-d*sin(s.yaw)];
// The same drifts scenery.js sows, and the colour each has there.
const glade=(x,z)=>Math.hypot(x-480,z+2330)<150;
function flower(x,z) {
  if(noise(x+12,z-7,8)<.42 || forest(x,z)>.6 || !(glade(x,z) || meadow(x,z)>.12))return null;
  const t=noise(x+3*sin(z*.23),z,13);
  return glade(x,z)?(t<.5?0xffede6:0xf692ae):t<.32?0xffb116:t<.46?0xfff4cc:t<.61?0x9477ff:t<.7?0xf25c86:0xff4732;
}

export function forage({horse,blocked=()=>false,sound,crunch,splash}) {
  const s=horse.state,I=horse.idle,at=new T.Vector3();
  let held=null,left=0,bite=0,drip=0;
  function fare(o=s) {
    const [x,z]=nose(o),here=height(o.x,o.z);
    if(wet(x,z))return here>-1.42 && here<.6?'drink':null;
    if(yard(x,z) || blocked(x,z,.35) || abs(x)<14 && abs(z)<14 || height(x,z)-ground(x,z)>.03 || abs(ground(x,z)-ground(o.x,o.z))>.7)return null;
    return trailDistance(x,z)>1.9 && wear(x,z)>1.95 && bank(x,z)>.1 && !inPass(x,z) && line.near(x,z)>4 && ground(x,z)<150?'graze':null;
  }
  // The slope he stands on, nose to tail.
  const lean=o=>{const [a,b]=nose(o,.55),[c,d]=nose(o,-.55);return (max(height(a,b),-1.6)-max(height(c,d),-1.6))/1.1;};
  // How far his head is down: all the way for a while, up for a look round with his mouth full, and down again.
  const up=t=>I.id===DRINK?ease(6.2,7,t)*(1-ease(8.6,9.5,t)):ease(9.4,10.3,t)*(1-ease(13,14,t));
  const down=t=>ease(0,1.5,t)*(1-.8*up(t))*(1-ease(I.dur-1.2,I.dur-.1,t));
  function neck(A,w,{bend,reach,mouths}) {
    const t=I.t,d=down(t)*w,chew=ease(.5,1,1-down(t)),sway=I.id===GRAZE?.16*sin(t*.55+I.side)*d:0;
    bend(A.B,sway,-1.08*d,-.3*d,.04*d,.3*d);
    if(!mouths(A))return;
    const nip=I.id===GRAZE?max(0,sin(t*3.1))**3:0;
    // His pose is worked out on the flat and set on the hill afterwards, so the ground is measured from his own feet: how far
    // it lies under a straight line through his hooves.
    const out=1.3+.08*sin(t*.4),[x,z]=nose(s,out),line=height(s.x,s.z)+lean(s)*out;
    const y=(I.id===DRINK?-1:ground(x,z)+.04+.05*nip)-line;
    A.group.localToWorld(at.set(out,max(-.5,min(.4,y)),I.id===GRAZE?.2*sin(t*.55+I.side):0));
    reach(A.B,A.idle.mB,at.clone(),ease(.45,.95,down(t))*w,[.6,.45,.5,.75]);
    A.B.head.rotation.z+=(I.id===GRAZE?.05*sin(t*3.1)*d+.035*sin(t*8.5)*chew*w:.012*sin(t*5)*d);
    A.B.head.rotation.x+=I.id===GRAZE?.05*sin(t*4.2)*chew*w:0;A.B.neck1.updateMatrixWorld(true);
  }
  // How far his shoulders dip to get it there, in metres.
  const dip=w=>.16*down(I.t)*w;
  function leg(L,w) {
    if(!L.front)return null;
    const f=L.s===I.side,k=ease(.3,1.2,I.t)*w,lift=sin(PI*min(1,max(0,(I.t-.3)/.9)))*w;
    return f?{x:.3*k,y:.06*lift,k:.45*lift,psi:0}:{x:-.15*k,y:0,k:0,psi:0};
  }
  function pick(c) {
    const g=new T.Group();g.userData.dressing=true;
    const green=new T.MeshLambertMaterial({color:0x5d8c34}),petal=new T.MeshLambertMaterial({color:c,side:T.DoubleSide,emissive:c,emissiveIntensity:.22}),eye=new T.MeshLambertMaterial({color:0xe9b52c});
    const stem=new T.Mesh(new T.CylinderGeometry(.005,.007,.24,5),green);stem.rotation.x=PI/2;stem.position.z=.07;g.add(stem);
    const head=new T.Group();head.position.z=.19;head.rotation.x=.25;head.scale.setScalar(1.5);g.add(head);
    for(let i=0;i<9;i++){const p=new T.Mesh(new T.SphereGeometry(1,7,5),petal);const a=i/9*2*PI;p.scale.set(.03,.0125,.006);p.position.set(.034*cos(a),.034*sin(a),0);p.rotation.z=a;head.add(p);}
    const m=new T.Mesh(new T.SphereGeometry(.016,8,6),eye);m.scale.z=.6;head.add(m);
    horse.idle.mB.add(g);g.position.set(-.05,.0,.015);g.rotation.set(-.35,.3,0);held=g;left=26;
  }
  function update(dt) {
    if(held && I.id===DRINK)left=min(left,.3);               // swallowed before he drinks
    if(held && ((left-=dt)<0 || s.swim || s.crash)){held.removeFromParent();held.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});held=null;if(left<0)crunch(.25,.5);}
    if(!(I.id===GRAZE || I.id===DRINK) || I.w<.6)return;
    const t=I.t,low=down(t)>.85;
    if(I.id===GRAZE) {
      if((bite-=dt)<0){bite=low?.95+random()*.5:.62;crunch(low?.16:.1,low?.35:.8);}
      const u=up(t);if(!held && u>.02 && u<.5 && I.mB){const c=flower(...nose(s));if(c!==null && !I.bloom){I.bloom=true;pick(c);}}
      if(t<1)I.bloom=false;
    } else if(low){if((drip-=dt)<0){drip=.75;I.mB?.getWorldPosition(at);splash(at);sound('sip',.12,.9+.2*random());}}
    else if(up(t)>.3 && (drip-=dt)<0){drip=.4;I.mB?.getWorldPosition(at);at.y=-1;splash(at);}
  }
  return {fare,neck,leg,dip,update,flower,get held(){return held;}};
}
