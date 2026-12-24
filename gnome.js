// A garden gnome who only moves when nobody is looking. He is beside the forest road. Then he is further up it, nearer
// the middle. Then he is standing in it. Then he is on your back, and stays there until you jump, or until there is
// something serious to do. After that he lives at the farm, and he is always facing you.
import * as T from 'three';
import {ground,trails} from './valley.js';
import {story2} from './story.js';

const {hypot,min,max,PI,sin,cos,atan2,abs,random}=Math;
export const GNOME=[-815,-1536],YARD=[-9.9,-23.1];
const OFF=[3,1.7,0];                                       // how far from the middle of the road, each time he is met

function build() {
  const g=new T.Group(),glaze=c=>new T.MeshStandardMaterial({color:c,roughness:.34,metalness:0});
  const red=glaze(0xb3261e),blue=glaze(0x2f5c8f),skin=glaze(0xdf9f7c),white=glaze(0xeae6da),dark=glaze(0x2a1d16),gold=glaze(0xcf9f3a);
  const turn=(pts,m)=>{const o=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),22),m);o.castShadow=true;g.add(o);return o;};
  const ball=(m,x,y,z,a,b,c)=>{const o=new T.Mesh(new T.SphereGeometry(1,18,12),m);o.position.set(x,y,z);o.scale.set(a,b,c);o.castShadow=true;g.add(o);return o;};
  // (he faces along x)
  for(const q of [-1,1])ball(dark,.045,.035,q*.065,.085,.045,.05);
  turn([[0,.05],[.12,.05],[.148,.09],[.15,.17],[.135,.25],[.1,.32],[.05,.35],[0,.355]],blue);
  turn([[.151,.14],[.156,.145],[.156,.172],[.15,.177]],dark);ball(gold,.155,.159,0,.01,.021,.024);
  ball(skin,.005,.39,0,.088,.085,.085);ball(skin,.098,.388,0,.026,.023,.025);
  for(const q of [-1,1]){ball(dark,.079,.413,q*.033,.009,.012,.009);ball(white,.072,.437,q*.034,.014,.008,.022);ball(white,.09,.362,q*.03,.02,.014,.034);ball(blue,.05,.25,q*.14,.075,.04,.038).rotation.z=-.5;ball(skin,.118,.225,q*.112,.026,.026,.024);}
  const beard=ball(white,.066,.3,0,.062,.105,.078);beard.rotation.z=.18;
  const hat=turn([[.103,.43],[.108,.436],[.1,.455],[.078,.53],[.048,.62],[.02,.7],[0,.715]],red);hat.rotation.z=.05;
  g.scale.setScalar(1.12);return g;
}

export function gnome({scene,camera,horse,dog,say,seen,quests,woods,filmed,gait,sound,save,talking}) {
  const s=horse.state,D=dog.state,g=build(),v=new T.Vector3(),fall=new T.Vector3(),spin=new T.Vector3();
  g.userData.dressing=true;
  let where='',stared=0,away=0,hunt=0,flying=null,aired=false;const at=[0,0];
  const step=n=>{seen.gnome=n;save();};
  const face=()=>{g.rotation.set(0,atan2(-(s.z-at[1]),s.x-at[0]),0);};
  function stand(x,z,how) {where=how;at[0]=x;at[1]=z;scene.add(g);g.scale.setScalar(1.12);g.position.set(x,ground(x,z)-.01,z);face();stared=away=0;}
  // Is he in the picture? Generous at the edges when he wants to move, strict when it has to count as being seen.
  function shown(edge) {v.copy(g.position);v.y+=.4;v.project(camera);return v.z<1 && abs(v.x)<edge && abs(v.y)<edge;}
  // Up the road, whichever way he is going, where he is not looking yet or it is too far to tell.
  function ahead(off) {
    let best=null;
    for(const road of trails)for(let i=1;i<road.length;i++) {
      const [ax,az]=road[i-1],u=road[i][0]-ax,w=road[i][1]-az,L=hypot(u,w);if(min(hypot(ax-s.x,az-s.z),hypot(road[i][0]-s.x,road[i][1]-s.z))>L+50)continue;
      for(let k=0;k<L;k+=2)for(const q of off?[1,-1]:[1]) {
        const x=ax+u*k/L-w/L*off*q,z=az+w*k/L+u/L*off*q,d=hypot(x-s.x,z-s.z);if(d<26 || d>48)continue;
        const way=((x-s.x)*cos(s.yaw)-(z-s.z)*sin(s.yaw))/d;if(way<.55 || woods.blocked(x,z))continue;
        v.set(x,ground(x,z)+.4,z).project(camera);const open=v.z<1 && abs(v.x)<1.05 && abs(v.y)<1.05;if(open && d<37)continue;
        // the camera rides beside him, so the far side of the road is the one in the picture
        const score=way*2-abs(d-34)*.05+(q*off*((camera.position.x-s.x)*-w+(camera.position.z-s.z)*u)<0?1.5:0);if(!best || score>best[2])best=[x,z,score];
      }
    }
    return best;
  }
  // Just behind the withers. His rib bone lies square to the ground when he stands, so the gnome goes with that.
  function mount() {where='back';flying=null;aired=!!s.flight;horse.B.ribs.add(g);g.position.set(.06,.255,0);g.rotation.set(0,0,0);g.scale.setScalar(1.12);}
  // Nose to nose in the road, from behind the gnome. And then not in the road.
  let met=null;
  function reveal() {
    met=0;gait(0);face();const q=(camera.position.x-s.x)*sin(s.yaw)+(camera.position.z-s.z)*cos(s.yaw)>0?1:-1,wide=max(1,1/camera.aspect);
    const p=new T.Vector3(),l=new T.Vector3(),put=(o,f,r,h,yaw,x0,z0)=>{const c=cos(yaw),n=sin(yaw),x=x0+c*f+n*r*q,z=z0-n*f+c*r*q;return o.set(x,ground(x,z)+h,z);};
    const cut=t=>{
      if(t<2.6){const a=atan2(-(s.z-at[1]),s.x-at[0]);put(p,-1.9*wide-.1*t,-.55,.62,a,...at);put(l,1.6,0,.85,a,...at);return {pos:p,look:l,fov:44};}
      const k=min(1,(t-2.6)/4.4);put(p,2.5*wide-.5*k,2.7*wide,2.15,s.yaw,s.x,s.z);put(l,.1,0,1.62,s.yaw,s.x,s.z);return {pos:p,look:l,fov:38-5*k};
    };
    filmed({from:cut,to:cut,secs:7,easeIn:.01,easeOut:.6});
  }
  function thrown() {
    where='air';g.getWorldPosition(v);const way=s.yaw;g.removeFromParent();scene.add(g);g.scale.setScalar(1.12);g.position.copy(v);
    fall.set(cos(way)*s.v*.55-sin(way)*1.3,4.6,-sin(way)*s.v*.55-cos(way)*1.3);spin.set(2+3*random(),random()*2,5+3*random());flying=0;sound('can',.14,2.2);
  }
  function tumble(dt) {
    if(flying===null)return;flying+=dt;fall.y-=9.81*dt;g.position.addScaledVector(fall,dt);g.rotation.x+=spin.x*dt;g.rotation.y+=spin.y*dt;g.rotation.z+=spin.z*dt;
    const y=ground(g.position.x,g.position.z)+.13;
    if(g.position.y<y){g.position.y=y;if(fall.y<-1.6){sound('can',.16,2.3+.3*random());fall.y*=-.36;fall.x*=.6;fall.z*=.6;spin.multiplyScalar(.6);}else{flying=null;g.rotation.set(0,g.rotation.y,PI/2);at[0]=g.position.x;at[1]=g.position.z;away=0;}}
  }
  const home=()=>{step(5);where='';g.removeFromParent();};
  function update(dt,free) {
    const n=seen.gnome??0;
    if(met!==null){met+=dt;if(met<2.6)return;met=null;step(4);mount();sound('can',.1,2.5);say('The dog','Don’t turn round.',null,1.1);say('The dog','He likes you.',null,.9);return;}
    if(n===4) {
      if(!where)mount();
      if(quests.cur || story2.ending || story2.mare.where==='following'){home();return;}
      if(where==='back'){if(s.flight && !aired)thrown();aired=!!s.flight;}
      else if(where==='air'){tumble(dt);if(flying===null){away=shown(1.1)?0:away+dt;if(away>1.5 && hypot(at[0]-s.x,at[1]-s.z)>5)home();}}
      return;
    }
    if(n===5) {
      const d=hypot(YARD[0]-s.x,YARD[1]-s.z);if(d>120){if(where){where='';g.removeFromParent();}return;}
      if(where!=='yard')stand(...YARD,'yard');
      if(!shown(1.1))face();
      if(free && d<11 && !seen.gnomeHome && shown(.8)){stared+=dt;if(stared>1.2 && hypot(D.x-s.x,D.z-s.z)<14){seen.gnomeHome=1;save();say('The dog','He lives here now.',null,.2);say('The dog','I don’t want to talk about it.',null,.8);}}
      return;
    }
    // on the road
    if(!where) {
      if(n===0){const d=hypot(GNOME[0]-s.x,GNOME[1]-s.z);if(d<110 && d>30)stand(...first(),'road');return;}
      if(!free || (hunt-=dt)>0)return;hunt=.7;const p=ahead(OFF[min(n,2)]);if(p)stand(p[0],p[1],'road');return;
    }
    const d=hypot(at[0]-s.x,at[1]-s.z);
    if(n<2 && d<16 && shown(.92) && stared>=0){stared+=dt;if(stared>.6){stared=-1;step(n+1);if(n===1 && free && !talking())say('The dog','Wasn’t he back there?',null,.5);}}
    if(n===2 && stared>=0 && free && !talking() && d<3.4+abs(s.v)*1.1 && (at[0]-s.x)*cos(s.yaw)-(at[1]-s.z)*sin(s.yaw)>.6*d && !s.flight && !s.crash && !horse.motor)return reveal();
    // Not in the picture for a moment, and he is gone.
    if(shown(1.12))away=0;else if((away+=dt)>1.3 && (stared<0 || d>130 || n===2 && behind()) && d>5){where='';g.removeFromParent();hunt=.4;}
    else if(away>.4)face();
  }
  const behind=()=>(at[0]-s.x)*cos(s.yaw)-(at[1]-s.z)*sin(s.yaw)<-6;
  function first() {
    const [x0,z0]=GNOME;let best=[x0,z0],top=-1e9;
    for(let a=0;a<6.28;a+=.3)for(const r of [2.6,3.1,3.6]){const x=x0+cos(a)*r,z=z0+sin(a)*r;if(woods.blocked(x,z))continue;let near=99;for(const t of trails)for(let i=1;i<t.length;i++){const [ax,az]=t[i-1],u=t[i][0]-ax,w=t[i][1]-az,q=max(0,min(1,((x-ax)*u+(z-az)*w)/(u*u+w*w)));near=min(near,hypot(ax+u*q-x,az+w*q-z));}const score=-abs(near-2.7)+((x-x0)*(camera.position.x-s.x)+(z-z0)*(camera.position.z-s.z)<0?1:0);if(score>top){top=score;best=[x,z];}}
    return best;
  }
  return {update,g,at,mount,reveal,get where(){return where;},get view(){shown(1);return [v.x,v.y,v.z];}};
}
