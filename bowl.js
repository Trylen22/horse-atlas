// Milk can bowling, on the flat beside the road from the homestead to the high meadow. Ten of Walt's old cans at the end
// of a lane, and the horse is the ball. They are real loose bodies: how many go over depends on how he hits them.
// The best score is kept (story2.moments.bowl). When he has gone back up the lane the cans stand themselves up again.
import * as T from 'three';
import {ground} from './valley.js';
import {up,laps} from './cheer.js';

const {hypot,min,max,PI,sin,cos,abs,random,round,floor}=Math;
export const LANE=[-836,-968,2.34];                        // the head can, and the way he runs at it
const R=.19,H=.74,MID=.34,G=9.81,I=.055;                   // a can: radius, height, middle of its weight, inertia over mass
const SAYS={
  0:['You went round them.','They’re right there. I’ll wait.'],
  1:['That one had it coming.','One. I’d have got one by accident.'],
  4:['Not bad, for somebody with no thumbs.','I’m counting the ones that looked scared.'],
  7:['So close. One of them is laughing at you.','I’d have got them all. I’m just saying.'],
  10:['STRIKE! I’M SO PROUD I PEED!','ALL OF THEM! DO IT AGAIN! DO IT AGAIN!'],
};

export function bowl({scene,horse,dog,say,sound,once,seen,talking,quests,prop,solid,save,camera,filmed,gait}) {
  const s=horse.state,D=dog.state,[X,Z,YAW]=LANE,C=cos(YAW),N=sin(YAW),at=(f,r)=>[X+C*f+N*r,Z-N*f+C*r];   // f along the run, r to its right
  // ── the lane: a rail each side, a plank to start from, and the board ──
  const paint=document.createElement('canvas');paint.width=512;paint.height=352;const map=new T.CanvasTexture(paint);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  function board(big,small) {
    const c=paint.getContext('2d');c.fillStyle='#2c4a3a';c.fillRect(0,0,512,352);c.strokeStyle='#f3ead2';c.lineWidth=8;c.strokeRect(14,14,484,324);
    c.textAlign='center';c.fillStyle='#f3ead2';c.font='bold 46px Georgia,serif';c.fillText('MILK CAN BOWLING',256,74,450);
    c.fillStyle='#ffd873';c.font=`bold ${big.length>3?84:150}px Georgia,serif`;c.fillText(big,256,big.length>3?192:222,450);c.fillStyle='#f3ead2';c.font='italic 36px Georgia,serif';c.fillText(small,256,300,450);map.needsUpdate=true;
  }
  const best=()=>seen.bowl?`Best so far: ${seen.bowl}`:'Horses only';board('RUN AT IT',best());
  const [bx,bz]=at(3.4,-4.3);
  const lane=prop([X,Z],(b,g)=>{
    const y=(x,z)=>ground(x,z)-g.position.y;
    for(const q of [-1,1])for(let f=-19;f<=3;f+=2){const [x,z]=at(f+1,q*2.5);b.box(x-X,y(x,z)+.09,z-Z,2.02,.16,.16,f%4?0xcdb48c:0xd9c39d,0,YAW);}
    const [px,pz]=at(-20,0);b.box(px-X,y(px,pz)+.02,pz-Z,.34,.07,5,0xf0e6cd,0,YAW);
    const a=YAW-PI/2,top=y(bx,bz),post=q=>[bx-X+cos(a)*q,bz-Z-sin(a)*q];
    for(const q of [-.95,.95]){const [x,z]=post(q);b.box(x,top+1.05,z,.12,2.1,.12,0x7a5840,0,a);}
    b.box(bx-X,top+1.65,bz-Z,2.2,1.5,.07,0x5c4330,0,a);
    const show=new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.35});   // on both sides: he sees it coming, and going
    for(const q of [1,-1]){const face=new T.Mesh(new T.PlaneGeometry(2.08,1.43),show);face.rotation.y=q>0?a:a+PI;face.position.set(bx-X+sin(a)*.045*q,top+1.65,bz-Z+cos(a)*.045*q);g.add(face);}
  },()=>{});
  // ── the cans ──
  const shape=new T.LatheGeometry([[0,0],[.165,0],[.18,.02],[.18,.06],[.172,.07],[.172,.4],[.184,.41],[.184,.44],[.17,.46],[.105,.57],[.1,.62],[.128,.645],[.13,.68],[.098,.69],[.09,.725],[0,.735]].map(p=>new T.Vector2(...p)),22);shape.translate(0,-MID,0);
  const tin=new T.MeshStandardMaterial({color:0xb9c0c2,roughness:.36,metalness:.55}),cans=new T.InstancedMesh(shape,tin,10);cans.castShadow=cans.receiveShadow=true;cans.frustumCulled=false;cans.visible=false;scene.add(cans);
  const list=[];for(let row=0;row<4;row++)for(let k=0;k<=row;k++){const [x,z]=at(row*.82,(k-row/2)*.94);list.push({home:new T.Vector3(x,ground(x,z)+MID,z),p:new T.Vector3(x,ground(x,z)+MID,z),q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),still:9,back:-1,from:new T.Vector3(),turn:new T.Quaternion()});}
  const rim=[];for(const y of [-MID,.1,H-MID-.05])for(let k=0;k<6;k++)rim.push(new T.Vector3(cos(k/3*PI)*(y>.2?.13:.18),y,sin(k/3*PI)*(y>.2?.13:.18)));
  const m=new T.Matrix4(),one=new T.Vector3(1,1,1),r=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3(),t=new T.Vector3(),J=new T.Vector3(),dq=new T.Quaternion(),up=new T.Vector3();
  let mode='ready',clock=0,quiet=0,said=-1,pull=false,count=0,last=[s.x,s.z],shown=false;
  const awake=c=>c.still<.5;
  // A knock at r from the middle of a can, along n, hard enough to leave the two parting at the bounce given.
  function hit(c,push) {c.v.add(push);c.w.add(t.crossVectors(r,push).multiplyScalar(1/I));}
  const speedAt=c=>u.crossVectors(c.w,r).add(c.v);
  function clank(hard){if(quiet>0 || hard<.8)return;quiet=.045;sound('can',min(.6,.08+hard*.07),.82+random()*.42);}
  function step(c,h) {
    c.v.y-=G*h;c.p.addScaledVector(c.v,h);
    const a=c.w.length()*h;if(a>1e-6)c.q.premultiply(dq.setFromAxisAngle(t.copy(c.w).normalize(),a)).normalize();
    const floor=ground(c.p.x,c.p.z);let deep=0,on=0;
    for(const q of rim) {
      r.copy(q).applyQuaternion(c.q);const d=floor-(c.p.y+r.y);if(d<=0)continue;
      on++;deep=max(deep,d);speedAt(c);const down=u.y,k=1/(1+(r.x*r.x+r.z*r.z)/I);
      if(down<0) {
        const j=-down*(down<-.7?1.28:1)*k;J.set(-u.x,0,-u.z);const slide=J.length(),grip=min(slide/(1+r.y*r.y/I),j*.55);if(slide>1e-4)J.multiplyScalar(grip/slide);J.y=j;hit(c,J);if(down<-1.4)clank(-down);
      }
    }
    if(on){c.p.y+=deep*.6;c.v.multiplyScalar(1-1.1*h);c.w.multiplyScalar(1-2.6*h);}
    c.still=c.v.lengthSq()<.012 && c.w.lengthSq()<.06?c.still+h:0;if(awake(c))return;c.v.set(0,0,0);c.w.set(0,0,0);
  }
  // Two cans touch where their middles or their shoulders come within a width of each other.
  function pair(a,b) {
    if(!awake(a) && !awake(b) || a.p.distanceToSquared(b.p)>1.1)return;
    for(const ya of [-.18,.14])for(const yb of [-.18,.14]) {
      const A=t.set(0,ya,0).applyQuaternion(a.q).clone(),B=up.set(0,yb,0).applyQuaternion(b.q).clone();n.copy(a.p).add(A).sub(b.p).sub(B);const d=n.length();if(d>=2*R-.02 || d<1e-4)continue;
      n.multiplyScalar(1/d);r.copy(A);const va=speedAt(a).clone();r.copy(B);const go=va.sub(speedAt(b)).dot(n),gap=(2*R-.02-d)*.5;
      a.p.addScaledVector(n,gap);b.p.addScaledVector(n,-gap);if(go>=0)continue;
      const ia=t.crossVectors(A,n).lengthSq()/I,ib=t.crossVectors(B,n).lengthSq()/I,j=-1.62*go/(2+ia+ib);a.still=b.still=0;clank(-go);
      J.copy(n).multiplyScalar(j);r.copy(A);hit(a,J);J.negate();r.copy(B);hit(b,J);
    }
  }
  // Him: four rounds down the length of his body, legs and all, moving as he moves.
  function body(c,x,z,yaw,vx,vz,wide) {
    if(abs(c.p.y-ground(x,z)-.4)>1.3)return;
    for(const f of wide?[2.1,1.2,.3,-.6,-1.5]:[1.05,.5,-.05,-.6]) {
      const ex=c.p.x-(x+cos(yaw)*f),ez=c.p.z-(z-sin(yaw)*f),d=hypot(ex,ez),reach=(wide?.95:.42)+R;if(d>=reach || d<1e-4)continue;
      n.set(ex/d,0,ez/d);c.p.addScaledVector(n,reach-d);
      r.set(-n.x*R*.8,.12+.1*random(),-n.z*R*.8);speedAt(c);const go=(u.x-vx)*n.x+(u.z-vz)*n.z;if(go>=0)continue;
      const j=min(7.5,-1.3*go)/(1+.45);c.still=0;J.copy(n).multiplyScalar(j);J.y=j*(.18+.14*random());hit(c,J);clank(-go);return;
    }
  }
  // From behind the pins, looking back up the lane: him coming through them, and then the board.
  function watch() {
    const wide=max(1,.72/camera.aspect),[ex,ez]=at(camera.aspect<1?7.6*wide:8.8,camera.aspect<1?2.9:4.1),y=ground(X,Z),pos=new T.Vector3(ex,ground(ex,ez)+1.25,ez),[ax,az]=at(1,-.7),[cx,cz]=at(2.4,-2.6);
    filmed({from:{pos,look:new T.Vector3(ax,y+.8,az),fov:52},to:{pos,look:new T.Vector3(cx,y+1.15,cz),fov:44},secs:6.4,easeIn:.12,easeOut:.6});pull=true;
  }
  const fallen=()=>list.filter(c=>up.set(0,1,0).applyQuaternion(c.q).y<.75 || hypot(c.p.x-c.home.x,c.p.z-c.home.z)>.7).length;
  function score() {
    const k=fallen(),was=seen.bowl??0,free=dog.ready && !dog.active && !dog.post && hypot(D.x-s.x,D.z-s.z)<45 && !talking() && !quests.cur && !quests.busy;
    if(k>was){seen.bowl=k;save();}
    board(`${k}`,k===10?'STRIKE!':k>was && was?'A new best':best());if(k===10 && !horse.motor){up(horse);laps(dog,horse,4);}if(k===10)[0,.16,.32].forEach((q,i)=>setTimeout(()=>sound('bell',.4,1+.25*i),q*1000));
    const lines=SAYS[k===10?10:k>6?7:k>3?4:k?1:0];if(free){said++;say('The dog',lines[said%2],null,.3);}
  }
  function update(dt) {
    const d=hypot(s.x-X,s.z-Z),near=d<210;lane.g.visible=cans.visible=near;
    const vx=(s.x-last[0])/max(dt,.004),vz=(s.z-last[1])/max(dt,.004),x0=last[0],z0=last[1];last=[s.x,s.z];
    if(!near)return;
    quiet-=dt;clock+=dt;
    const moved=hypot(vx,vz),him=d<14 && moved<45 && !s.flight;                   // (faster than that he has been put somewhere)
    let live=!shown;shown=true;
    if((him && moved>.3 || list.some(awake)) && mode!=='setting') {
      const h=min(.04,dt)/4;
      for(let i=1;i<=4;i++) {
        const k=i/4;if(him)for(const c of list)body(c,x0+(s.x-x0)*k,z0+(s.z-z0)*k,s.yaw,vx,vz,!!horse.motor);
        for(let a=0;a<10;a++)for(let b=a+1;b<10;b++)pair(list[a],list[b]);
        for(const c of list)if(awake(c))step(c,h);
      }
      live=true;
      if(mode==='ready' && list.some(awake)){mode='rolling';clock=0;if(!quests.cur && !quests.busy && !horse.motor && moved>4)watch();}
    }
    if(mode==='rolling'){const k=fallen();if(k!==count){count=k;board(`${k}`,best());}}
    // Nobody is steering while the picture is of the cans: he pulls up by himself.
    if(pull && (s.x-X)*C-(s.z-Z)*N>5){pull=false;if(s.gait>1)gait(1);}
    if(mode==='rolling' && clock>1.2 && (clock>3.6 || !list.some(awake))){mode='scored';clock=0;score();}
    // Back up the lane, or off about his business: they get up, the far ones first.
    if(mode==='scored' && clock>3 && d>13){mode='setting';clock=0;[...list].sort((a,b)=>b.p.distanceTo(b.home)-a.p.distanceTo(a.home)).forEach((c,i)=>{c.back=i*.13;c.from.copy(c.p);c.turn.copy(c.q);c.v.set(0,0,0);c.w.set(0,0,0);c.still=9;});}
    if(mode==='setting') {
      live=true;let left=0;
      for(const c of list){const k=min(1,max(0,(clock-c.back)/.7)),e=k*k*(3-2*k);if(k<1)left++;else if(c.back>=0){c.back=-1;if(d<60)sound('can',.12,1.2);}c.p.lerpVectors(c.from,c.home,e);c.p.y+=sin(e*PI)*min(2.4,.5+.12*c.from.distanceTo(c.home));c.q.slerpQuaternions(c.turn,dq.identity(),e);}
      if(!left){mode='ready';count=0;pull=false;board('RUN AT IT',best());}
    }
    if(live){list.forEach((c,i)=>cans.setMatrixAt(i,m.compose(c.p,c.q,one)));cans.instanceMatrix.needsUpdate=true;}
  }
  return {update,list,at,get mode(){return mode;},fallen};
}
