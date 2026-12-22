// Farm animals: a flock that moves off as one when a horse comes at it, and cows that only step aside.
// Each kind is three instanced meshes (body, head, legs), placed by hand every frame while he is near.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ground,walkable,bank,nearby} from './valley.js';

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
// Facing +x, feet at 0. The head is modelled about the base of the neck, a leg about the hip.
const kinds={
  sheep:()=>({
    body:[lump('wool',0,.62,0,.5,.33,.31,0xf1ead9),lump('wool',.24,.67,0,.29,.29,.27,0xf6f0e1),lump('wool',-.28,.65,0,.29,.3,.29,0xece4d0),lump('wool',0,.79,0,.38,.19,.22,0xfaf5e8),lump('ball',-.56,.6,0,.06,.13,.06,0xe6dcc6)],
    head:[lump('ball',.17,.05,0,.17,.1,.09,0x35302d,-.45),lump('ball',.03,.09,0,.15,.13,.13,0xf1ead9),lump('ball',.09,.15,0,.09,.07,.1,0xf6f0e1),lump('box',.07,.1,.13,.05,.03,.12,0x35302d,0,.3),lump('box',.07,.1,-.13,.05,.03,.12,0x35302d,0,-.3)],
    leg:[lump('box',0,-.2,0,.07,.42,.07,0x37312d)],
    neck:[.44,.72],hips:[[.27,.42,.14],[.27,.42,-.14],[-.27,.42,.14],[-.27,.42,-.14]],stride:.75,walk:.55,run:5.2,shy:15,graze:-1.05,up:.28
  }),
  cow:()=>({
    body:[lump('ball',0,1.02,0,.86,.4,.36,0xf3ede0),lump('box',-.5,1.13,0,.56,.5,.55,0x4b3125),lump('ball',.5,1.05,0,.42,.43,.33,0x4b3125),lump('ball',.02,1.2,.12,.32,.22,.26,0x4b3125),lump('ball',-.36,.68,0,.17,.13,.15,0xe5b3a0),lump('box',-.86,.92,0,.05,.72,.05,0x4b3125,.1),lump('ball',-.9,.55,0,.06,.12,.06,0x2b1e18)],
    head:[lump('ball',.1,.08,0,.34,.2,.14,0x4b3125,.5),lump('ball',.36,.17,0,.17,.17,.13,0x4b3125),lump('box',.47,-.02,0,.19,.42,.18,0x4b3125,.45),lump('box',.53,-.0,0,.12,.4,.09,0xf3ede0,.45),lump('ball',.58,-.2,0,.12,.1,.12,0xe5b3a0),
      lump('box',.3,.24,.2,.07,.07,.2,0x4b3125,0,.35),lump('box',.3,.24,-.2,.07,.07,.2,0x4b3125,0,-.35),lump('box',.32,.36,.11,.04,.15,.04,0xe9e0c8),lump('box',.32,.36,-.11,.04,.15,.04,0xe9e0c8)],
    leg:[lump('box',0,-.2,0,.17,.46,.16,0xefe7d8),lump('box',0,-.55,0,.11,.36,.11,0xf3ede0),lump('box',0,-.75,0,.13,.08,.13,0x2b221d)],
    neck:[.8,1.2],hips:[[.5,.79,.19],[.5,.79,-.19],[-.56,.79,.19],[-.56,.79,-.19]],stride:1.5,walk:.7,run:1.9,shy:4.2,graze:-1.12,up:.1
  })
};

export function herdOf(scene,kind,home,count,random) {
  const k=kinds[kind](),meshes=[],make=(parts,n)=>{const m=new T.InstancedMesh(mergeGeometries(parts),skin,n);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.layers.enable(1);scene.add(m);meshes.push(m);parts.forEach(g=>g.dispose());return m;};
  const body=make(k.body,count),head=make(k.head,count),leg=make(k.leg,count*4);
  const spread=kind==='sheep'?1.5:3.6,all=[];
  for(let i=0;i<count;i++) {
    const a=i*2.4,d=spread*Math.sqrt(i+1),s=kind==='sheep'?.9+.2*random():.94+.14*random();
    all.push({x:home[0]+d*cos(a),z:home[1]+d*sin(a),yaw:random()*6.3,v:0,s,step:random()*6,nod:random()*20,down:1,idle:random()*9,go:null});
    // Brown or black and white cows; one dark sheep in the flock.
    const c=kind==='cow'?new T.Color(1,1,1).multiplyScalar(.9+.14*random()):i===3?new T.Color(.3,.27,.25):new T.Color(1,1,1).multiplyScalar(.93+.1*random());
    body.setColorAt(i,c);head.setColorAt(i,c);
  }
  const o=new T.Object3D(),root=new T.Matrix4(),m=new T.Matrix4(),q=new T.Quaternion(),flat=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),one=new T.Vector3(),boxes=[];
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
    for(const b of all)if(b!==a){const ex=a.x-b.x,ez=a.z-b.z,l=hypot(ex,ez),r=kind==='sheep'?.95:2.3;if(l<r && l>1e-4){const f=(r-l)/r*1.6;u+=ex/l*f;w+=ez/l*f;if(l<r*.75)want=max(want,k.walk*.7);}}
    if(a.slide){if((a.slide[1]-=dt)<0)a.slide=null;else{u=cos(a.slide[0]);w=-sin(a.slide[0]);}}
    a.v+=(want-a.v)*(1-exp(-(want>a.v?4:2.4)*dt));
    if(a.v>.03 && (u||w)) {
      let turn=atan2(-w,u)-a.yaw;turn=atan2(sin(turn),cos(turn));
      a.yaw+=turn*(1-exp(-(kind==='sheep'?6:2.2)*dt));
      const pace=a.v*max(.25,cos(turn)),nx=a.x+cos(a.yaw)*pace*dt,nz=a.z-sin(a.yaw)*pace*dt;
      if(a.over || open(nx,nz)){a.x=nx;a.z=nz;a.step+=pace*dt/k.stride*2*PI;}
      else {                                                  // a wall: take the open way along it that leads furthest from the horse
        let best=-1,way=0;
        for(const q of [.6,-.6,1.2,-1.2,1.8,-1.8,2.6,-2.6]){const h=a.yaw+q,ax=a.x+cos(h)*.9,az=a.z-sin(h)*.9;if(open(ax,az)){const e=herd.steer?cos(h)*u-sin(h)*w+2-.1*Math.abs(q):hypot(ax-x,az-z)-.25*Math.abs(q);if(e>best){best=e;way=q;}}}
        a.yaw+=way*(1-exp(-9*dt));a.slide=[a.yaw+way*.6,herd.steer?.3:.7];if(d>k.shy)a.go=null;
      }
    }
    const watch=d<k.shy*2.1 || a.v>.35 || sin(t*.23+a.nod)>.86;
    a.down+=((watch?0:1)-a.down)*(1-exp(-(watch?5:2)*dt));
  }
  let drawn=false;
  return Object.assign(herd,{all,meshes,update(x,z,dt,t) {
    const d=hypot(x-all[0].x,z-all[0].z),show=d<460;
    for(const mesh of meshes)mesh.visible=show;
    if(!show || d>170 && drawn)return;                       // too far off to see them move
    drawn=true;dt=min(dt,.05);
    all.forEach((a,i)=>{
      if(d<=170)think(a,i,x,z,dt,t);
      const c=cos(a.yaw),n=sin(a.yaw),r=k.hips[0][0]*a.s,g=ground(a.x,a.z);
      const pitch=atan2(ground(a.x+c*r,a.z-n*r)-ground(a.x-c*r,a.z+n*r),2*r),run=min(1,a.v/3);
      flat.setFromEuler(e.set(0,a.yaw,pitch,'YXZ'));
      const hop=a.hop>0?(a.hop-=dt,6*a.hop*max(0,.42-a.hop)):0;
      root.compose(p.set(a.x,g+hop+(a.lift||0)+(kind==='sheep'?.1:.05)*run*Math.abs(sin(a.step)),a.z),flat,one.setScalar(a.s));
      body.setMatrixAt(i,root);
      const nod=k.up*(1-a.down)+k.graze*a.down+(a.down>.7?.06*sin(t*3.1+a.nod):.05*sin(a.step*2)*run);
      m.compose(p.set(k.neck[0],k.neck[1],0),q.setFromEuler(e.set(0,0,nod,'YXZ')),one.setScalar(1)).premultiply(root);
      // A grazing neck reaches down as well as turns.
      if(a.down>.05){m.elements[12]+=.1*a.down*c*a.s;m.elements[14]-=.1*a.down*n*a.s;m.elements[13]-=(kind==='sheep'?.36:.5)*a.down*a.s;}
      head.setMatrixAt(i,m);
      k.hips.forEach(([hx,hy,hz],j)=>{
        const swing=min(.62,a.v*.55)*sin(a.step+(j===1||j===2?PI:0));
        m.compose(p.set(hx,hy,hz),q.setFromEuler(e.set(0,0,swing,'YXZ')),one.setScalar(1)).premultiply(root);leg.setMatrixAt(i*4+j,m);
      });
    });
    for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
  },dispose(){for(const mesh of meshes){scene.remove(mesh);mesh.geometry.dispose();mesh.dispose();}}});
}
