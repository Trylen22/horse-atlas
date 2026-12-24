// Farm animals: a flock that moves off as one when a horse comes at it, and cows that only step aside.
// Here is what they do; how they look and move is in ewe.js and cow.js.
import * as T from 'three';
import {walkable,bank,nearby} from './valley.js';
import {cowsOf} from './cow.js';
import {ewesOf} from './ewe.js';

const {sin,cos,hypot,atan2,min,max,PI,exp}=Math;
export const skin=new T.MeshLambertMaterial({vertexColors:true});
export function lump(kind,x,y,z,w,h,d,tint,rz=0,ry=0) {
  let g=kind==='box'?new T.BoxGeometry(1,1,1,2,2,2):kind==='wool'?new T.IcosahedronGeometry(1,1):new T.SphereGeometry(1,10,7);
  if(g.index)g=g.toNonIndexed();
  g.deleteAttribute('uv');
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,ry,rz)),new T.Vector3(w,h,d)));
  if(kind==='wool')g.computeVertexNormals();
  const n=g.attributes.position.count,c=new T.Color(tint),a=new Float32Array(n*3);
  for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);
  g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
const kinds={
  sheep:{of:ewesOf,walk:.55,run:5.2,shy:15},
  cow:{of:cowsOf,walk:.7,run:1.9,shy:4.2}
};

export function herdOf(scene,kind,home,count,random) {
  const k=kinds[kind],bodies=k.of(scene,count);
  const spread=kind==='sheep'?1.5:3.6,all=[];
  for(let i=0;i<count;i++) {
    const a=i*2.4,d=spread*Math.sqrt(i+1),s=kind==='sheep'?.9+.2*random():.94+.14*random();
    all.push({x:home[0]+d*cos(a),z:home[1]+d*sin(a),yaw:random()*6.3,v:0,s,step:random()*6,nod:random()*20,down:1,idle:random()*9,go:null});
    if(kind==='cow' || i!==3)random();                      // (it once tinted them; the places that follow are drawn from the same run of numbers)
  }
  const boxes=[];
  function open(x,z) {
    if(!walkable(x,z) || bank(x,z)<3)return false;
    boxes.length=0;return !nearby(x,z,.45,boxes).length;
  }
  // `steer` (sheep.js) thinks for them when it is set: which way, and how fast. The walls and each other are still minded here.
  const herd={home,room:kind==='sheep'?7:13,steer:null,place(x,z,room,apart=spread) {
    herd.home=[x,z];herd.room=room;
    all.forEach((a,i)=>{const b=i*2.4,r=apart*Math.sqrt(i+1);a.x=x+r*cos(b);a.z=z+r*sin(b);a.v=0;a.go=a.slide=null;a.idle=random()*9;});drawn=false;
  }};
  function think(a,i,x,z,dt,t) {
    const home=herd.home,dx=a.x-x,dz=a.z-z,d=hypot(dx,dz)||1,far=hypot(a.x-home[0],a.z-home[1]);
    let u=0,w=0,want=0;
    if(herd.steer)({u,w,want}=herd.steer(a,i,dt));
    else if(d<k.shy) {                                            // away from the horse, and in among the others
      const f=1-d/k.shy;u=dx/d;w=dz/d;want=k.walk+(k.run-k.walk)*min(1,f*1.7);a.go=null;a.idle=2+3*random();
      if(kind==='sheep'){let cx=0,cz=0;for(const b of all){cx+=b.x;cz+=b.z;}u+=.045*(cx/count-a.x);w+=.045*(cz/count-a.z);}
    } else if((a.idle-=dt)<0) {
      if(!a.go){const r=herd.room*Math.sqrt(random()),b=random()*6.3;a.go=[home[0]+r*cos(b)*1.4,home[1]+r*sin(b)*1.4];}
      u=a.go[0]-a.x;w=a.go[1]-a.z;const l=hypot(u,w);
      if(l<.8){a.go=null;a.idle=6+16*random();}else{u/=l;w/=l;want=far>30?k.walk*2:k.walk;}
    }
    for(const b of all)if(b!==a){const ex=a.x-b.x,ez=a.z-b.z,l=hypot(ex,ez),r=kind==='sheep'?.95:2.7;if(l<r && l>1e-4){const f=(r-l)/r*1.6;u+=ex/l*f;w+=ez/l*f;if(l<r*.75)want=max(want,k.walk*.7);}}
    if(a.slide){if((a.slide[1]-=dt)<0)a.slide=null;else{u=cos(a.slide[0]);w=-sin(a.slide[0]);}}
    a.v+=(want-a.v)*(1-exp(-(want>a.v?4:2.4)*dt));
    if(a.v>.03 && (u||w)) {
      let turn=atan2(-w,u)-a.yaw;turn=atan2(sin(turn),cos(turn));
      a.yaw+=turn*(1-exp(-(kind==='sheep'?6:2.2)*dt));
      const pace=a.v*max(.25,cos(turn)),nx=a.x+cos(a.yaw)*pace*dt,nz=a.z-sin(a.yaw)*pace*dt;
      if(a.over || open(nx,nz)){a.x=nx;a.z=nz;}
      else {                                                  // a wall: take the open way along it that leads furthest from the horse
        let best=-1,way=0;
        for(const q of [.6,-.6,1.2,-1.2,1.8,-1.8,2.6,-2.6]){const h=a.yaw+q,ax=a.x+cos(h)*.9,az=a.z-sin(h)*.9;if(open(ax,az)){const e=herd.steer?cos(h)*u-sin(h)*w+2-.1*Math.abs(q):hypot(ax-x,az-z)-.25*Math.abs(q);if(e>best){best=e;way=q;}}}
        a.yaw+=way*(1-exp(-9*dt));a.slide=[a.yaw+way*.6,herd.steer?.3:.7];if(d>k.shy)a.go=null;
      }
    }
    const watch=d<k.shy*2.1 || a.v>.35 || a.low>0 && (a.low-=dt)>0 || sin(t*.23+a.nod)>.86;
    a.down+=((watch?0:1)-a.down)*(1-exp(-(watch?5:2)*dt));
  }
  let drawn=false;
  return Object.assign(herd,{all,get bodies(){return bodies.herd;},update(x,z,dt,t) {
    const d=hypot(x-all[0].x,z-all[0].z),show=d<460;
    bodies.show(show);
    if(!show || d>170 && drawn)return;                       // too far off to see them move
    dt=min(dt,.05);
    if(d<=170)all.forEach((a,i)=>{think(a,i,x,z,dt,t);a.air=(a.lift||0)+(a.hop>0?(a.hop-=dt,6*a.hop*max(0,.42-a.hop)):0);});
    drawn=bodies.draw(all,dt,x,z);
  },low(i,seconds){if(bodies.herd[i]){all[i].low=seconds+.4;bodies.herd[i].moo(seconds);}},          // a moo or a bleat, for as long as the sound lasts
  dispose(){bodies.dispose();}});
}
