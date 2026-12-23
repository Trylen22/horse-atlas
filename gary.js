// Bigfoot, once. On the forest road between the big trees and the old mine he crosses ahead of the horse, looks round,
// and goes on in among the firs. The picture turns into the footage everyone has seen: far off, shaking, out of focus.
// The dog knows him.
import * as T from 'three';
import {ground,trails} from './valley.js';

const {hypot,min,max,PI,sin,cos,atan2,abs}=Math;
export const CROSSING=[-523,-1707];
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k);

function body() {
  const g=new T.Group(),skin=new T.MeshStandardMaterial({color:0x3b281b,roughness:1}),fur=new T.MeshStandardMaterial({color:0x4a3322,roughness:1}),face=new T.MeshStandardMaterial({color:0x6d5140,roughness:.9});
  const ball=new T.SphereGeometry(1,14,10),tuft=new T.ConeGeometry(.022,.2,4);tuft.translate(0,-.07,0);tuft.rotateX(PI);
  const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),n=new T.Vector3(),down=new T.Vector3(0,-1,0),one=new T.Vector3(1,1,1);
  // A lump of him, and the hair on it: each tuft leans out from the skin and hangs.
  function lump(p,x,y,z,a,b,c,hairs,mat=skin) {
    const o=new T.Mesh(ball,mat);o.position.set(x,y,z);o.scale.set(a,b,c);o.castShadow=true;p.add(o);
    if(!hairs)return;
    const h=new T.InstancedMesh(tuft,fur,hairs);
    for(let i=0;i<hairs;i++){
      const u=1-2*(i+.5)/hairs,r=Math.sqrt(1-u*u),t=i*2.39996;v.set(cos(t)*r*a,u*b,sin(t)*r*c);n.set(v.x/a/a,v.y/b/b,v.z/c/c).normalize();
      q.setFromUnitVectors(down,n.multiplyScalar(.55).add(down).normalize());h.setMatrixAt(i,m.compose(v.add(new T.Vector3(x,y,z)),q,one));
    }
    h.castShadow=true;p.add(h);
  }
  const joint=(p,x,y,z)=>{const j=new T.Group();j.position.set(x,y,z);p.add(j);return j;};
  const hips=joint(g,0,1.12,0);lump(hips,0,.06,0,.23,.24,.27,90);
  const chest=joint(hips,0,.2,0);lump(chest,.02,.3,0,.27,.4,.36,220);lump(chest,.0,.55,0,.22,.2,.42,130);
  const head=joint(chest,.16,.74,0);lump(head,0,.12,0,.16,.2,.15,90);lump(head,-.02,.27,0,.09,.12,.08,40);lump(head,.12,.08,0,.07,.11,.1,0,face);
  for(const s of [-1,1])lump(head,.185,.12,s*.045,.012,.014,.014,0,new T.MeshStandardMaterial({color:0x0d0b0a,roughness:.2}));
  const arms=[-1,1].map(s=>{const a=joint(chest,.04,.55,s*.4);lump(a,0,-.28,0,.105,.34,.1,80);const f=joint(a,0,-.56,0);lump(f,0,-.24,0,.085,.3,.08,70);lump(f,.02,-.58,0,.06,.11,.06,0,face);return {a,f};});
  const legs=[-1,1].map(s=>{const a=joint(hips,0,-.02,s*.15);lump(a,0,-.26,0,.15,.34,.15,90);const f=joint(a,0,-.54,0);lump(f,0,-.24,0,.105,.3,.105,80);lump(f,.08,-.51,0,.2,.055,.09,20);return {a,f};});
  return Object.assign(g,{hips,chest,head,arms,legs});
}

export function gary({scene,canvas,horse,dog,say,once,seen,quests,camera,filmed,woods,gait,sound}) {
  const s=horse.state,D=dog.state,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let him=null,t=0,path=null,ph=0,dist=0,tape=null,look=0;const at=new T.Vector3();
  // A way across the road ahead with no tree in it, and nothing between it and the camera.
  function crossing() {
    let best=null;
    for(const road of trails)for(let i=1;i<road.length;i++) {
      const [ax,az]=road[i-1],u=road[i][0]-ax,w=road[i][1]-az,L=hypot(u,w);
      for(let k=0;k<L;k+=2) {
        const x=ax+u*k/L,z=az+w*k/L,d=hypot(x-s.x,z-s.z),ahead=((x-s.x)*cos(s.yaw)-(z-s.z)*sin(s.yaw))/d;
        if(d<19 || d>34 || ahead<.5)continue;
        for(const turn of [0,.3,-.3,.55,-.55])for(const side of [1,-1]) {
          const a=atan2(w,u)+side*PI/2+turn,c=cos(a),n=sin(a);let ok=true,from=0;
          for(let q=-9;q<=13 && ok;q+=.5)ok=!woods.blocked(x+c*q,z+n*q) && !woods.blocked(x+c*q-n*.5,z+n*q+c*.5) && !woods.blocked(x+c*q+n*.5,z+n*q-c*.5);
          if(!ok)continue;
          for(let q=-6;q<=6;q+=2)for(let e=.12;e<.95;e+=.06)if(woods.blocked(s.x+(x+c*q-s.x)*e,s.z+(z+n*q-s.z)*e)){from++;break;}
          // Hidden to the knee is fine; behind a rise is not.
          const y0=ground(s.x,s.z)+1.75;let hill=0;
          for(let q=-6;q<=6;q+=2){const u=x+c*q,w=z+n*q,y=ground(u,w)+.55;for(let e=.15;e<.97;e+=.07)if(ground(s.x+(u-s.x)*e,s.z+(w-s.z)*e)>y0+(y-y0)*e){hill++;break;}}
          if(hill>1)continue;
          const score=ahead*4-abs(d-24)*.08-from*1.2-abs(turn);
          if(!best || score>best.score)best={x,z,c,n,score};
        }
      }
    }
    return best;
  }
  function start() {
    path=crossing();if(!path)return false;
    him??=body();scene.add(him);t=0;ph=0;dist=-9;once('gary');gait(0);sound('snort',.5);
    const u=path.x-s.x,w=path.z-s.z,l=hypot(u,w),ex=s.x+u/l*2.4-w/l*1.1,ez=s.z+w/l*2.4+u/l*1.1,eye=new T.Vector3(ex,max(ground(ex,ez),ground(s.x,s.z)-.4)+1.75,ez),aim=new T.Vector3(path.x-path.c*4,ground(path.x,path.z)+1.3,path.z-path.n*4),look=new T.Vector3();
    let seenAt=performance.now();
    // Whoever is holding it finds him late, loses him, and finds him again.
    const hold=wide=>()=>{
      const now=performance.now(),dt=min(.1,(now-seenAt)/1000);seenAt=now;aim.lerp(look.set(him.position.x,him.position.y+1.35,him.position.z),1-Math.exp(-dt*3.2));
      const j=calm?0:1,k=t*1.9,far=l*.02;
      look.copy(aim);look.y+=j*far*(.55*sin(k*3.1)+.35*sin(k*7.7+1)+.9*Math.exp(-((t-2.1)**2)*6));const y=j*far*(.6*sin(k*2.3+2)+.35*sin(k*6.1)-1.3*Math.exp(-((t-6.2)**2)*5));look.x-=w/l*y;look.z+=u/l*y;
      return {pos:eye,look:look.clone(),fov:wide};
    };
    const wide=max(1,.8/camera.aspect);filmed({from:hold(24*wide),to:hold(15*wide),secs:10.6,easeIn:.5});
    if(!tape){tape=document.createElement('div');tape.id='footage';tape.innerHTML='<b></b><i>REC</i>';canvas.after(tape);}
    canvas.classList.add('footage');tape.hidden=false;
    const over=v=>v.copy(him.position).setY(him.position.y+2.75);
    const by=v=>{v.copy(aim).sub(eye).normalize().multiplyScalar(6).add(eye);v.y-=6*Math.tan(camera.fov*PI/360)*.5;return v;};   // from behind the camera
    say('The dog','Oh. That’s Gary.',by,2);say('Gary','You didn’t see me.',over,.6);say('The dog','He says that every time.',by,.7);
    return true;
  }
  function walk(dt) {
    t+=dt;
    const flee=t>10.6?max(6,abs(s.v)+4):0,stop=smooth((t-4.4)/.5)*(1-smooth((t-6.5)/.5)),v=flee || 1.75*(1-.65*stop);
    dist+=v*dt;ph+=dt*v*(flee?1.35:2.15);
    const x=path.x+path.c*dist,z=path.z+path.n*dist;him.position.set(x,ground(x,z)-.03+.035*cos(ph*2),z);him.rotation.y=atan2(-path.n,path.c);
    // Long slow steps with the knees never straight, arms swinging low, and the whole top half turning to look round.
    const a=min(.75,.3+.14*v);
    him.legs.forEach((g,i)=>{const p=ph+i*PI;g.a.rotation.z=.16+a*sin(p);g.f.rotation.z=-.3-.62*max(0,cos(p));});
    him.arms.forEach((g,i)=>{const p=ph+i*PI+PI;g.a.rotation.z=.12+a*1.15*sin(p);g.f.rotation.z=.25+.2*max(0,sin(p));});
    const to=atan2(-(s.z-z),s.x-x)-him.rotation.y,turn=atan2(sin(to),cos(to))*stop;
    him.hips.rotation.y=.12*sin(ph);him.chest.rotation.set(0,turn*.42-.2*sin(ph),-.2);him.head.rotation.set(0,turn*.42,.14);
    if(t>10.6 && tape && !tape.hidden){tape.hidden=true;canvas.classList.remove('footage');}
    if(dist>75){him.removeFromParent();path=null;}
  }
  function update(dt,free) {
    if(path){walk(dt);return true;}
    if(seen.gary || !free || !woods || abs(s.v)>6.5 || abs(s.v)<.4 || hypot(s.x-CROSSING[0],s.z-CROSSING[1])>85 || hypot(D.x-s.x,D.z-s.z)>14)return false;
    if((look-=dt)>0)return false;look=.8;
    return start();
  }
  return {update,get out(){return !!path;},get him(){return him;}};
}
