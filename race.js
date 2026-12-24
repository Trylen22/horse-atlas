// Racing the train. Gallop alongside while it is moving and the driver takes him up on it: first to the flag, a bit over
// three hundred metres on. The train is not much slower than he is flat out, and eases or pushes on a little to stay in
// touch, so it is close: a clean gallop wins, a tree in the way loses. Win once and the railway owns up to it on the tender.
import * as T from 'three';
import {ground,walkable,bank,nearby} from './valley.js';

const {sin,cos,hypot,min,max,abs,sign,PI,round}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export const RUN=340;
const LANES=[5.5,7,8.5,10,11.5,13,14.5,16,17.5];              // metres off the rails
const WON=['Beaten by a horse. Nobody tell head office.','I had the brakes on. I had them on a bit.','Every time! What are they feeding you?'];
const LOST=['Hard luck! I’ve got four hundred horses in here.','Same time tomorrow?','You’d have had me but for the legs!'];
const by=m=>{m=abs(m);return m<.7?'By a nose':m<1.5?'By a neck':m<3.6?'By a length':`By ${round(m/2.4)} lengths`;};

// track: {at(p,o) the point p metres round, apart(a,b) how far a is ahead of b, go(p), limit(p) how fast it may go there, stops, own() the tender admits it}
export function race({scene,camera,film,horse,dog,fun,quests,woods,view,sound,toot,loco,track,seen,save,busy}) {
  const s=horse.state,{at,apart,go}=track,a={},b={},c={};
  const hud=document.createElement('div');hud.id='race';hud.hidden=true;hud.setAttribute('role','status');
  hud.innerHTML='<p>First to the flag</p><div><i class="train"><b>Train</b></i><i class="you"><b>You</b></i><u></u></div>';film.host.append(hud);
  const [words,bar]=hud.children,[them,you]=bar.children;
  const name=document.createElement('div');name.id='result';name.setAttribute('role','status');name.innerHTML='<h2></h2><p></p>';film.host.append(name);
  let on=null,look=0,beside=0,rest=0,arch=null,gone=0,off=0;
  const frame=q=>{at(q-1.5,a);at(q+1.5,b);const l=hypot(b.x-a.x,b.z-a.z)||1;return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,u:(b.x-a.x)/l,w:(b.z-a.z)/l};};
  // How far round he is and how far off the rails, from about where he was.
  function along(q) {let f;for(let k=0;k<4;k++){f=frame(q);q=go(q+clamp((s.x-f.x)*f.u+(s.z-f.z)*f.w,-40,40));}f=frame(q);return {q,lat:(s.z-f.z)*f.u-(s.x-f.x)*f.w,f};}
  const spot=(q,lat)=>{const f=frame(q);return [f.x-f.w*lat,f.z+f.u*lat,f];};
  const box=[],open=(x,z)=>{box.length=0;return walkable(x,z) && bank(x,z)>1 && !woods.blocked(x,z) && !nearby(x,z,1,box).length;};
  // A clear run on his side of the line all the way, and nowhere it has to slow for.
  function course(p,side) {
    for(const o of track.stops)if(go(o.p-p)<RUN+230)return null;
    let lane=null,shut=0;
    for(let d=0;d<RUN+34;d+=4) {
      const q=go(p+d);if(track.limit(q)<8.4)return null;
      // Four and a half metres clear, somewhere he can get to from the last bit that was.
      const free=LANES.map(l=>open(...spot(q,side*l).slice(0,2)));let best=null;
      for(let k=0;k+3<LANES.length;k++)if(free[k] && free[k+1] && free[k+2] && free[k+3]){const o=abs(LANES[k]-(lane??7.5));if(o<3.2 && (!best || o<best[0]))best=[o,LANES[k]];}
      if(best){lane=best[1];shut=0;}else if(++shut>2)return null;
    }
    // The flag goes where both posts can stand.
    for(let d=0;d<34;d+=2){const q=go(p+RUN+d),[x,z]=spot(q,side*5.6),[u,w]=spot(q,side*13.4),[m,n]=spot(q,side*9.5);if(open(x,z) && open(u,w) && open(m,n) && abs(ground(x,z)-ground(u,w))<1.6)return q;}
    return null;
  }
  function banner(q,side) {
    const g=new T.Group(),[x,z,f]=spot(q,side*5.6),[u,w]=spot(q,side*13.4),wood=new T.MeshLambertMaterial({color:0xf3ead6}),red=new T.MeshLambertMaterial({color:0xb8322a,side:T.DoubleSide});
    const cv=document.createElement('canvas');cv.width=512;cv.height=96;const k=cv.getContext('2d');for(let i=0;i<16;i++)for(let j=0;j<3;j++){k.fillStyle=(i+j)%2?'#1d1b19':'#f7f1e2';k.fillRect(i*32,j*32,32,32);}
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const top=max(ground(x,z),ground(u,w))+4.7;
    for(const [px,pz] of [[x,z],[u,w]]){const y=ground(px,pz),h=top-y+.9,o=new T.Mesh(new T.CylinderGeometry(.08,.11,h,10),wood);o.position.set(px,y+h/2-.2,pz);o.castShadow=true;g.add(o);
      const ball=new T.Mesh(new T.SphereGeometry(.17,12,9),red);ball.position.set(px,top+.75,pz);g.add(ball);
      const flag=new T.Mesh(new T.ShapeGeometry(new T.Shape([[0,0],[1.5,-.38],[0,-.76]].map(p=>new T.Vector2(...p)))),red);flag.position.set(px,top+1.9,pz);flag.rotation.y=Math.atan2(-f.w,f.u)+PI;const mast=new T.Mesh(new T.CylinderGeometry(.03,.04,1.4,7),wood);mast.position.set(px,top+1.3,pz);g.add(flag,mast);}
    const cloth=new T.Mesh(new T.PlaneGeometry(hypot(u-x,w-z),1.35,16,1),new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16}));
    const v=cloth.geometry.attributes.position;for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)-.35*(1-(2*v.getX(i)/hypot(u-x,w-z))**2));cloth.geometry.computeVertexNormals();
    cloth.position.set((x+u)/2,top-.4,(z+w)/2);cloth.rotation.y=Math.atan2(-(w-z),u-x);cloth.castShadow=true;g.add(cloth);
    g.traverse(o=>o.layers.enable(1));scene.add(g);return g;
  }
  const clearArch=()=>{if(arch){arch.removeFromParent();arch.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});arch=null;}};
  const cab=v=>{const q=loco();return v.set(q.x-2.6*q.c,q.y+4.3,q.z+2.6*q.n);};
  function begin(p,me,flag) {
    clearArch();on={flag,side:sign(me.lat),q:me.q,t:0,lost:0,shot:false};arch=banner(flag,on.side);
    toot([[.18,.1],[.18,.1],[.7,0]]);fun.say('The driver',seen.race?'You again! To the flag!':'Race you to the flag, horse!',cab);
    hud.hidden=false;view(true,on.side);
  }
  function stop(text) {if(on)view(false);on=null;hud.hidden=true;rest=70;gone=22;if(text)fun.say('The driver',text,cab);}
  // Low down beyond the flag, on the outside: the two of them come through together.
  function finish() {
    const {flag,side}=on,wide=max(8,abs(along(on.q).lat));let best=null;
    // The spot with the fewest trees about it, and none between it and the two of them.
    for(const on of [7,10,4.5,13])for(const k of [10.5,9,12.5,14.5]) {
      const lat=wide+k,[x,z]=spot(go(flag+on),side*lat);if(abs(ground(x,z)-ground(...spot(flag,side*9.5)))>2.2)continue;
      let bad=on===7?0:.5;for(let a=0;a<6.3;a+=.7)for(const r of [0,1.4,2.8,4])if(woods.blocked(x+r*cos(a),z+r*sin(a)))bad+=2;
      for(const back of [-14,-5,2]){const [u,w]=spot(go(flag+back),side*7);for(let e=.1;e<.95;e+=.06)if(woods.blocked(x+(u-x)*e,z+(w-z)*e))bad+=2;}
      if(!best || bad<best[0])best=[bad,on,lat];
    }
    if(!best || best[0]>2.4)return;                                // in among trees: ridden through, then
    const [,ahead,lat]=best;
    const [x,z]=spot(go(flag+ahead),side*lat),y=ground(x,z)+1.25,[mx,mz]=spot(flag,side*6.5),my=ground(mx,mz)+2.3,pos=new T.Vector3(x,y,z),aim=new T.Vector3();
    const pose=t=>({pos,look:aim.set(mx*.62+s.x*.38,my,mz*.62+s.z*.38),fov:54-5*smooth(t/2.4)});
    film.play({from:pose,to:pose,secs:2.7,easeIn:.25,easeOut:.7}).catch(()=>{});
  }
  function title(h,p) {name.children[0].textContent=h;name.children[1].textContent=p;setTimeout(()=>name.classList.add('on'),350);clearTimeout(off);off=setTimeout(()=>name.classList.remove('on'),4300);}
  // p: the front of the engine, metres round. v: its speed. calm: nothing else has him or the train.
  function update(dt,{p,v,away,calm}) {
    rest-=dt;
    if(!on) {
      if(arch && (gone-=dt)<0 && hypot(arch.children[0].position.x-s.x,arch.children[0].position.z-s.z)>45)clearArch();
      if(!calm || rest>0 || away>24 || v<5 || abs(s.v)<7 || s.swim || s.flight){beside=max(0,beside-dt);return;}
      const me=along(go(p-14)),rel=apart(me.q,p),same=cos(s.yaw)*me.f.u-sin(s.yaw)*me.f.w;
      beside=same>.8 && abs(me.lat)>2 && abs(me.lat)<20 && rel>-58 && rel<24?beside+dt:0;
      if(beside>1.1 && (look-=dt)<0){look=.7;const flag=course(p,sign(me.lat));if(flag!==null){beside=0;begin(p,me,flag);}}
      return;
    }
    const me=along(on.q),lead=apart(me.q,p)+1.2;on.q=me.q;on.t+=dt;on.lead=lead;
    const mine=apart(on.flag,me.q)-1.2,its=apart(on.flag,p),share=d=>100*clamp(1-d/(RUN+45),0,1);
    you.style.left=share(mine)+'%';them.style.left=share(its)+'%';words.textContent=lead>1?'You’re ahead':lead<-1?'The train’s ahead':'Neck and neck';
    on.lost=abs(s.v)<3 || abs(me.lat)>42 || s.crash || s.fall?on.lost+dt:0;
    if(quests.cur || busy() && !film.active || on.lost>3.5 || v<1.5 && on.t>4){stop(quests.cur?null:'Another day, then!');return;}
    if(!on.shot && min(mine,its)<13 && abs(lead)<26){on.shot=true;finish();}
    const left=lead<-95;                                        // out of it: racing calls that a distance
    if(min(mine,its)>0 && !left)return;
    const won=!left && mine<=its,n=seen.raced=(seen.raced??0)+1;
    if(won){seen.race=(seen.race??0)+1;sound('found',.6);title('You beat the train',by(lead)+'.');toot([[.25,.12],[.25,.12],[.25,.12],[1.5,0]]);stop(WON[(seen.race-1)%WON.length]);track.own();if(seen.race===1)fun.say('The dog','I’d have won. I was guarding the back.',null,.6);}
    else {title('The train has it',left?'By a distance.':by(lead)+'.');toot([[1.6,0]]);stop(LOST[(n-1)%LOST.length]);}
    save();
  }
  // What the driver will do about it: a cap on his speed while they race, or the timetable's own.
  const cap=was=>on?min(track.limit(on.q)*1.1,clamp(10.1+.045*(on.lead??0),8.5,11.4)):was;
  return {update,cap,course,open,along,along2:spot,get on(){return on;},get rest(){return rest;},ready(){rest=0;}};
}
