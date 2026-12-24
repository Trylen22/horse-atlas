// The dog's ball, in the home field, and a goal for him to stand in. The horse runs at it and it goes where he was going,
// harder the faster he comes; the dog keeps goal, and dives. A horse takes a long way to turn round, so it is penalties:
// after every goal, save or miss he is put back behind the ball. First to three, and he can wander off whenever he likes.
// story2.moments.cup is how many the horse has won.
import * as T from 'three';
import {ground} from './valley.js';
import {story2} from './story.js';
import {up,laps} from './cheer.js';

const {hypot,min,max,PI,sin,cos,abs,sign,exp,atan2,random}=Math,clamp=(v,a,b)=>min(b,max(a,v)),wrap=a=>atan2(sin(a),cos(a));
export const GOAL=[43,13],SPOT=[27,13],RUN=[12,13];                    // the middle of the goal mouth, which faces west, and where the ball starts
const [GX,GZ]=GOAL,HALF=3.5,TALL=3.15,R=.47,WALL=[49.6,34.6],TO=3;
const HURDLES=[[20,0],[3,16],[-23,-10]].flatMap(([x,z])=>[[x,z-2.4],[x,z+2.4]]);
const SAVED=['NO.','Mine.','You looked at where you were going to kick it.','I do this for free.','Tell the others.'];
const WIDE=['The goal’s the bit with the flags.','I had that covered. I was covering all of outside.','I’ll get it. No I won’t.'];
const SCORED=['I was looking at a bird.','That one doesn’t count. You can count it if you want.','I let you have that.','The wind did that.','I’ve got short legs. Nobody ever mentions it.'];

export function football({scene,horse,dog,say,sound,once,seen,talking,quests,prop,save,camera,film,filmed,behind,place,gait}) {
  const s=horse.state,D=dog.state;
  // ── the goal: two posts, a rope with flags on it, and the board on the fence behind ──
  const paint=document.createElement('canvas');paint.width=640;paint.height=300;const map=new T.CanvasTexture(paint);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  let me=0,him=0;
  function board(under) {
    const c=paint.getContext('2d');c.fillStyle='#2b3f55';c.fillRect(0,0,640,300);c.strokeStyle='#f3ead2';c.lineWidth=8;c.strokeRect(14,14,612,272);c.textAlign='center';
    c.fillStyle='#f3ead2';c.font='bold 44px Georgia,serif';c.fillText('HORSE',180,76);c.fillText('DOG',460,76);c.fillStyle='#ffd873';c.font='bold 128px Georgia,serif';c.fillText(me,180,196);c.fillText(him,460,196);
    c.fillStyle='#f3ead2';c.font='bold 70px Georgia,serif';c.fillText('–',320,172);c.font='italic 34px Georgia,serif';c.fillText(under,320,258,580);map.needsUpdate=true;
  }
  const record=()=>seen.cup?`First to three. Horse has won ${seen.cup}`:'First to three';board(record());
  const pitch=prop([GX,GZ],(b,g)=>{
    for(const q of [-1,1]){b.box(0,TALL/2,q*HALF,.17,TALL,.17,0xe9e2cf);b.box(0,TALL+.04,q*HALF,.24,.09,.24,0xb24a35);b.box(0,.09,q*HALF,.4,.18,.4,0x7a5840);}
    for(const q of [-1.45,1.45])b.box(5.7,2.7,q,.14,5.4,.14,0x7a5840);b.box(5.72,4.55,0,.07,1.66,3.46,0x5c4330);
    const face=new T.Mesh(new T.PlaneGeometry(3.3,1.55),new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.35}));face.rotation.y=-PI/2;face.position.set(5.67,4.55,0);g.add(face);
  });
  const N=11,rope=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({color:0xcdb890})),flags=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  {const p=[],c=[],t=new T.Color();for(let i=0;i<N;i++){t.set([0xc8402f,0xf3ead2,0x3f6b8a,0xe8b93c][i%4]);for(let k=0;k<3;k++){p.push(0,0,0);c.push(t.r,t.g,t.b);}}flags.geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));flags.geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));flags.geometry.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3?0:-1),3));
    const P=[],I=[];for(let i=0;i<=24;i++){for(let k=0;k<4;k++)P.push(0,0,0);if(i)for(let k=0;k<4;k++){const a=i*4-4+k,b=i*4-4+(k+1)%4;I.push(a,b,a+4,b,b+4,a+4);}}rope.geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));rope.geometry.setAttribute('normal',new T.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));rope.geometry.setIndex(I);}
  rope.frustumCulled=flags.frustumCulled=false;pitch.g.add(rope,flags);
  let shake=0,time=0;
  function bunting() {
    const y=q=>TALL-.16-.34*(1-q*q)+shake*.22*sin(time*17+q*5)*(1-q*q),x=q=>(.03*sin(time*1.7+q*3)+shake*.3*sin(time*13+q*4))*(1-q*q),a=rope.geometry.attributes.position,f=flags.geometry.attributes.position;
    for(let i=0;i<=24;i++){const q=i/12-1;for(let k=0;k<4;k++)a.setXYZ(i*4+k,x(q)+.016*cos(k*PI/2),y(q)+.016*sin(k*PI/2),q*HALF);}
    for(let i=0;i<N;i++){const q=(i+.5)/N*2-1,w=.2/HALF,sw=.09*sin(time*2.3+i*1.3)+shake*.3*sin(time*15+i);f.setXYZ(i*3,x(q-w),y(q-w),(q-w)*HALF);f.setXYZ(i*3+1,x(q+w),y(q+w),(q+w)*HALF);f.setXYZ(i*3+2,x(q)+sw,y(q)-.42,q*HALF);}
    a.needsUpdate=f.needsUpdate=true;
  }
  // ── the ball ──
  const skin=document.createElement('canvas');skin.width=256;skin.height=128;{const c=skin.getContext('2d');['#d8452f','#f6efe0','#2f6ea8','#f6efe0','#f0b52e','#f6efe0'].forEach((q,i)=>{c.fillStyle=q;c.fillRect(i*256/6,0,43,128);});c.fillStyle='#f6efe0';c.fillRect(0,0,256,9);c.fillRect(0,119,256,9);c.fillStyle='#0000001c';for(let i=0;i<90;i++)c.fillRect(random()*256,20+random()*88,1+random()*5,1+random()*2);}
  const tex=new T.CanvasTexture(skin);tex.colorSpace=T.SRGBColorSpace;const b=new T.Mesh(new T.SphereGeometry(R,28,20),new T.MeshStandardMaterial({map:tex,roughness:.5}));b.castShadow=b.receiveShadow=true;b.visible=false;scene.add(b);
  const floor=(x,z)=>ground(x,z)+R,P=b.position,V=new T.Vector3(),W=new T.Vector3(),ax=new T.Vector3(),dq=new T.Quaternion();
  P.set(SPOT[0],floor(...SPOT),SPOT[1]);b.quaternion.set(.3,.2,.5,.7).normalize();
  let mode='rest',clock=0,hit=0,since=99,shot=null,still=0,on=false,guide=null,dive=0,said=[0,0,0],kicked=false,turn=null,told=0,last=[s.x,s.z],quiet=0;
  const free=()=>dog.ready && !dog.active && !dog.post && (!dog.guide || dog.guide===guide) && quests.on && !quests.cur && !quests.busy && story2.mare.where!=='following';
  const remark=(list,i)=>{if(!talking() && quests.on && !quests.cur){say('The dog',list[said[i]%list.length],null,.35);said[i]++;}};
  const bump=hard=>{if(hard>.7 && quiet<=0){quiet=.07;sound('thud_b',min(.5,.05+hard*.045),1.5+random()*.25);}};
  // Him, as four rounds from his forelegs to his quarters. In front, it goes the way he is going.
  function kick(x,z,vx,vz) {
    if(P.y-ground(x,z)>1.9 || horse.motor)return;
    const c=cos(s.yaw),n=-sin(s.yaw),v=hypot(vx,vz);
    for(const f of [1.02,.45,-.2,-.85]) {
      const ex=P.x-(x+c*f),ez=P.z-(z+n*f),d=hypot(ex,ez),reach=R+.33;if(d>=reach)continue;
      const u=d>1e-3?ex/d:c,w=d>1e-3?ez/d:n;P.x+=u*(reach-d);P.z+=w*(reach-d);
      const ahead=u*c+w*n>.15 && f>.2;if((V.x-vx)*u+(V.z-vz)*w>0 && hit>0)return;
      if(ahead && v>.25) {
        let a=u*.42+c*.66,e=w*.42+n*.66;const go=min(17,v*1.32+1.5);
        // Only just wide is a little less wide.
        if(a>.3 && P.x<GX-3){const at=P.z+(GX-P.x)*e/a-GZ,off=abs(at)-(HALF-.7);if(off>0 && off<3.2)e=a*(GZ+sign(at)*(HALF-.7+off*.45)-P.z)/(GX-P.x);}
        const l=hypot(a,e);
        V.x=a/l*go;V.z=e/l*go;if(v>2.6)V.y=max(V.y,.9+.27*v*(.75+.5*random()));
      } else {const go=max(1.1,v*.8);V.x+=u*go;V.z+=w*go;}
      hit=.16;still=0;bump(v+1);if(mode==='rest')mode='play';since=0;kicked=true;
      if(V.x>3)shot={t:0};return;
    }
  }
  const bounce=(u,w,k)=>{const go=V.x*u+V.z*w;if(go<0){V.x-=(1+k)*go*u;V.z-=(1+k)*go*w;bump(-go);}};
  function step(h) {
    const x0=P.x,air=P.y>floor(P.x,P.z)+.02;
    V.y-=9.81*h;P.addScaledVector(V,h);const y=floor(P.x,P.z);
    if(P.y<y){P.y=y;if(V.y<-.9){bump(-V.y);V.y*=-.6;}else V.y=0;}
    const v=hypot(V.x,V.z);if(!air && v>0){const k=max(0,v-(.4+.17*v)*h)/v;V.x*=k;V.z*=k;}
    // rolling
    if(!air){W.set(V.z/R,0,-V.x/R);}const a=W.length()*h;if(a>1e-5)b.quaternion.premultiply(dq.setFromAxisAngle(ax.copy(W).normalize(),a));
    // the fence all round (over it is out), the hurdles, the posts, the front of the barn
    if(P.y<2.1){const i=abs(P.x)<WALL[0]+1,j=abs(P.z)<WALL[1]+1;if(i && j){if(abs(P.x)>WALL[0]-R){P.x=sign(P.x)*(WALL[0]-R);bounce(-sign(P.x),0,.55);}if(abs(P.z)>WALL[1]-R && !(P.z<0 && P.x>.4 && P.x<6.2)){P.z=sign(P.z)*(WALL[1]-R);bounce(0,-sign(P.z),.55);}}}
    if(P.y<1.9)for(const [x,z] of HURDLES){const u=P.x-x,w=P.z-z,d=hypot(u,w);if(d<R+.42 && d>1e-3){P.x=x+u/d*(R+.42);P.z=z+w/d*(R+.42);bounce(u/d,w/d,.5);}}
    if(P.y<TALL+.1)for(const q of [-HALF,HALF]){const u=P.x-GX,w=P.z-GZ-q,d=hypot(u,w);if(d<R+.09 && d>1e-3){P.x=GX+u/d*(R+.09);P.z=GZ+q+w/d*(R+.09);if(hypot(V.x,V.z)>2){shake=.5;sound('board',.3,1.5);}bounce(u/d,w/d,.6);}}
    if(P.x>-14.4 && P.x<-3.6 && P.z<-25.6 && P.z>-37){P.z=-25.6;bounce(0,1,.5);}
    if(mode==='play' && x0<GX && P.x>=GX){if(abs(P.z-GZ)<HALF && P.y<TALL-.1)goal();else if(on)missed();}
  }
  function goal() {
    if(!on){mode='rest';shake=1;sound('found',.4);return;}                                  // nobody in goal: it doesn't count
    me++;mode='goal';clock=0;shake=1;shot=null;const won=me>=TO;sound('found',.5,won?1.2:1);board(won?'THE HORSE HAS IT':'GOAL!');
    // From behind it: the ball, the dog, and him coming after it.
    const wide=max(1,.8/camera.aspect),eye=new T.Vector3(GX+4.6*wide,ground(GX+5,GZ)+1.75,clamp(GZ+(GZ-P.z)*.7,GZ-2.6,GZ+2.6));
    filmed({from:()=>({pos:eye,look:new T.Vector3((P.x+s.x*2)/3,ground(GX,GZ)+1.35,(P.z+s.z*2)/3),fov:50}),to:()=>({pos:eye,look:new T.Vector3(s.x,ground(s.x,s.z)+1.3,s.z),fov:44}),secs:won?4.4:2.3,easeIn:.15,easeOut:.5});
    if(won){seen.cup=(seen.cup??0)+1;save();over(true);}else remark(SCORED,0);
  }
  function lost(word,list,i) {
    shot=null;him++;mode='goal';clock=0;board(him>=TO?'THE DOG HAS IT':word);if(him>=TO)over(false);else remark(list,i);
  }
  const saved=()=>{dog.speak();lost('SAVED',SAVED,1);},missed=()=>lost('WIDE',WIDE,2);
  function over(won) {
    drop();gait(0);if(won)setTimeout(()=>up(horse),500);setTimeout(()=>{laps(dog,horse,won?3.5:5);},won?1700:300);
    if(!talking())say('The dog',won?(seen.cup>1?'Best of a hundred.':'Best of three.'):'I’M THE BEST GOALKEEPER IN THE WORLD! I DON’T EVEN HAVE HANDS!',null,won?1.8:.4);
  }
  const drop=()=>{if(guide){if(dog.guide===guide)dog.guide=null;guide=null;}};
  // ── the goalkeeper ──
  function keep(dt) {
    if(!on || !free() || me>=TO || him>=TO){drop();return;}
    if(!guide){guide={x:GX-1.5,z:GZ,v:6};}dog.guide=guide;
    const away=GX-1.5-P.x,coming=V.x>2.2 && away>-.3,t=coming?away/V.x:9;let z=GZ+(P.z-GZ)*.34;
    if(shot)shot.t+=dt;
    if(coming && t<2.2 && (shot?.t??1)>.28)z=P.z+V.z*t+(shot?shot.off??=(random()-.5)*(2.9-.45*me):0);                 // he has read it, near enough
    guide.x=GX-1.5;guide.z=clamp(z,GZ-HALF+.5,GZ+HALF-.5);guide.v=hypot(D.x-GX,D.z-GZ)>5?8:coming?4.6:3.4;
    const dx=P.x-D.x,dz=P.z-D.z,d=hypot(dx,dz);dive-=dt;
    if(hypot(guide.x-D.x,guide.z-D.z)<1.2 && !coming){const a=wrap(atan2(-dz,dx)-D.yaw);D.yaw+=a*min(1,5*dt);}
    // Too far to walk to: he goes full length.
    const need=P.z+V.z*t-D.z;if(coming && dive<0 && t<.5 && abs(need)>.75 && abs(need)<2.6 && abs(D.x-GX)<3){dive=1.6;D.yaw=need>0?-PI/2:PI/2;dog.leap();}
    const reach=R+(dive>.7?.75:.5);
    // On his way there he goes round it.
    if(!coming && D.x<P.x+1 && P.x<GX-6 && abs(D.z-P.z)<2.4)guide.z=P.z+(D.z>=P.z?3.2:-3.2);
    if(d<reach && D.x>GX-5 && P.y-ground(P.x,P.z)<(dive>.7?1.7:1.25) && hit<=0) {
      const was=V.x,u=dx/max(d,.01),w=dz/max(d,.01);hit=.3;if(V.x>0)V.x*=-.42;V.x-=1.6;V.z=V.z*.3+w*2.6;V.y=max(V.y,1.6);P.x=min(P.x,D.x+u*reach);bump(4);
      if(was>.5 && shot && mode==='play')saved();shot=null;
    }
  }
  // Back behind the ball for another, the dog on his line. A blink, no more.
  async function again() {
    if(turn)return;turn=true;const end=me>=TO || him>=TO;
    if(!film.scene)await film.fade(1,.22);
    if(on && free() && hypot(SPOT[0]-s.x,SPOT[1]-s.z)<31) {
      if(end){me=him=0;board(record());}
      place(RUN[0],RUN[1],0);gait(0);last=[s.x,s.z];spot();dog.jump(GX-1.5,GZ,PI);behind?.(true,1.45,.42);mode='play';kicked=false;since=0;
      if(end)stop();
    } else {spot();if(on)stop();mode='rest';}
    film.fade(0,.3);turn=null;
  }
  const spot=()=>{P.set(SPOT[0],floor(...SPOT),SPOT[1]);V.set(0,0,0);W.set(0,0,0);still=0;};
  function update(dt) {
    const d=hypot(s.x-GX,s.z-GZ),near=d<230;pitch.g.visible=b.visible=near;
    const vx=(s.x-last[0])/max(dt,.004),vz=(s.z-last[1])/max(dt,.004),x0=last[0],z0=last[1];last=[s.x,s.z];
    if(!near){if(on)stop();return;}
    time+=dt;clock+=dt;quiet-=dt;since+=dt;shake*=exp(-1.5*dt);if(d<90)bunting();
    const far=hypot(P.x-s.x,P.z-s.z),moved=hypot(vx,vz)<40;
    const h=min(.05,dt)/3;
    for(let i=1;i<=3;i++){hit-=h;if(far<7 && moved && !s.flight && mode!=='goal')kick(x0+(s.x-x0)*i/3,z0+(s.z-z0)*i/3,vx,vz);if(V.lengthSq()>1e-4 || P.y>floor(P.x,P.z)+.01)step(h);}
    still=V.lengthSq()<.02?still+dt:0;
    const out=abs(P.x)>WALL[0]+.5 || abs(P.z)>WALL[1]+.5;
    if(on && !turn) {
      const end=me>=TO || him>=TO;
      // Stopped, and he has run past it (or missed it altogether) or left it lying: take it again, and it costs nothing.
      if(mode==='goal'?clock>(end?6.4:2.3):still>1.6 && (s.x>P.x+(kicked?-1.5:4) || kicked && still>5) || out && since>1.5)again();
    } else if(!on && far>40 && hypot(P.x-SPOT[0],P.z-SPOT[1])>2)spot();
    // It is a game while he is at it, and not when he has gone.
    const at=hypot(SPOT[0]-s.x,SPOT[1]-s.z);
    if(at>34)told=0;
    // Riding up to it starts one; so does kicking it again afterwards.
    const rematch=!on && told && since<.2 && at<17;
    if(!on && (!told || rematch) && at<17 && free() && !film.active && !turn){told=1;on=true;me=him=0;since=0;kicked=rematch;if(!rematch)spot();mode='play';board(record());behind?.(true,1.45,.42);if(!talking())say('The dog',once('ballKick')?'That’s my ball. Run at it. I’m in goal, and it’s first to three.':'I’m in goal. First to three.',null,.4);}
    else if(on && !turn && (at>31 || quests.cur || quests.busy || mode!=='goal' && (since>30 || !free())))stop();                    // he has wandered off, or something else has begun
    keep(dt);
  }
  function stop(){on=false;drop();if(!quests.cur && !quests.busy)behind?.(false,1.15,0);mode='rest';}
  return {update,ball:P,speed:V,get score(){return [me,him];},get mode(){return mode;},get on(){return on;},get diving(){return dive>.9;},shoot(x,y,z,u,v,w){P.set(x,y,z);V.set(u,v,w);shot={t:0};kicked=true;since=0;},set(h,k){me=h;him=k;board(record());}};
}
