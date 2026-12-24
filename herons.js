import * as T from 'three';
import {ramp} from './valley.js';
import {shapes,plumage} from './waterfowl.js';

const {sin,cos,PI,hypot}=Math;
const ink=0x28363e,slate=0x526c7d,blue=0x8da6b4,white=0xeee9d8,gold=0xefaa37;

// Body and head are modelled (waterfowl.js); neck, legs, flight feathers and the fish are one dynamic batch. The
// reflected camera sees exactly the same strokes and neck motion as the riding camera.
export function herons(site) {
  const birds=[[-5,208],[5,213.5],[-12,205]].map(([x,z],i)=>
    ({x,z,i,air:-1,next:0,dive:-1,side:Math.sign(x)}));
  const geometry=new T.SphereGeometry(1,10,7);
  const body=new T.Object3D(),part=new T.Object3D(),color=new T.Color();
  const paint=new T.MeshLambertMaterial();
  (site.userData.owned??=[]).push(geometry,paint);
  const flock=new T.InstancedMesh(geometry,paint,150);
  flock.name='Fishing herons';
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flock.layers.enable(1);
  flock.boundingSphere=new T.Sphere(new T.Vector3(0,4,179),57);
  site.add(flock);
  const parts=['body','head'].map(k=>{const m=new T.InstancedMesh(shapes().heron[k],plumage,birds.length);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.castShadow=true;m.layers.enable(1);m.boundingSphere=flock.boundingSphere;site.add(m);return m;});
  flock.castShadow=true;
  // The necks: one soft tube each, bent afresh every frame.
  const RINGS=13,SIDES=10,necks=new T.BufferGeometry(),bones=RINGS*SIDES*birds.length,np=new Float32Array(bones*3),nn=new Float32Array(bones*3),nc=new Float32Array(bones*3),ni=[],v=new T.Vector3();
  for(let b=0;b<birds.length;b++)for(let k=0;k<RINGS;k++)for(let j=0;j<SIDES;j++) {
    const q=(b*RINGS+k)*SIDES,i=q+j,n=q+(j+1)%SIDES,dash=k>1 && k<10 && k%2 && (j===SIDES-1 || j===0 || j===1);
    color.setHex(dash?0x3a434b:k<2?0xd5d8d6:0xf0ede2).toArray(nc,i*3);
    if(k<RINGS-1)ni.push(i,i+SIDES,n,n,i+SIDES,n+SIDES);
  }
  necks.setIndex(ni);necks.setAttribute('position',new T.BufferAttribute(np,3).setUsage(T.DynamicDrawUsage));necks.setAttribute('normal',new T.BufferAttribute(nn,3).setUsage(T.DynamicDrawUsage));necks.setAttribute('color',new T.BufferAttribute(nc,3));
  necks.boundingSphere=flock.boundingSphere;
  const skin=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),neck=new T.Mesh(necks,skin);neck.castShadow=true;neck.layers.enable(1);site.add(neck);
  site.userData.owned.push(necks,skin);
  let count=0;
  function oval(tint,x,y,z,w,h,d,tilt=0,roll=0,turn=0) {
    part.position.set(x,y,z);
    part.rotation.set(roll,turn,tilt,'YXZ');
    part.scale.set(w,h,d);
    part.updateMatrix();
    part.matrix.premultiply(body.matrix);
    flock.setMatrixAt(count,part.matrix);
    flock.setColorAt(count++,color.setHex(tint));
  }
  function link(c,x,y,u,v,r,z=0) {
    oval(c,(x+u)/2,(y+v)/2,z,hypot(u-x,v-y)*.65,r,r,Math.atan2(v-y,u-x));
  }

  let last=0,px=0,pz=0;
  return (t,x,z)=>{
    x-=site.position.x;z-=site.position.z;
    const dt=t-last,step=hypot(x-px,z-pz);
    const rushing=dt>0 && step<1 && step>dt*2.65;
    last=t;px=x;pz=z;
    flock.visible=parts[0].visible=parts[1].visible=neck.visible=hypot(x,z-205)<155;
    if(!flock.visible)return;
    count=0;
    for(const b of birds) {
      const distance=hypot(x-b.x,z-b.z);
      if(t>=b.air+16)b.air=-1;
      if(b.air<0 && rushing && distance<19-b.i*1.6) {
        b.air=t;b.dive=-1;b.next=t+20;
      }
      if(b.air<0 && !rushing && distance<16 && t>b.next) {
        b.dive=t+.7+b.i*.86;
        b.next=t+6+b.i;
      }
      const age=b.air<0?0:t-b.air;
      const a=(age-1.88*sin(age*PI/8))*PI/8,flying=ramp(0,.9,age)*ramp(16,14.9,age);
      const reach=19+2*b.i,beat=age*16+b.i;
      const lift=(6+b.i*1.25)*sin(age*PI/16)+flying*.087*sin(beat);
      body.position.set(b.x+b.side*reach*sin(a),-.38+lift,b.z-26*(1-cos(a)));
      body.rotation.y=Math.atan2(26*sin(a),b.side*reach*cos(a)) + b.side*(1-flying)*1.24;
      body.rotation.x=.17*b.side*flying;
      body.updateMatrix();

      part.position.set(0,0,0);part.rotation.set(0,0,.12*(1-flying));part.scale.set(1,1,1);part.updateMatrix();part.matrix.premultiply(body.matrix);
      parts[0].setMatrixAt(b.i,part.matrix);
      // The neck unfolds on the strike, then folds against the chest in flight.
      const wait=t-b.dive;
      const strike=b.dive<0?0:ramp(0,.19,wait)*ramp(.89,.32,wait);
      const tip=.41+.26*strike+.12*flying;
      const head=.65-.99*strike-.44*flying+.024*sin(2*t+b.i);
      const bend=.13+.37*strike,mid=.38-.44*strike-.19*flying;
      // A smooth S from the breast through the bend to the back of the head, slimmer as it goes.
      const cx=bend*2-(.27+tip)/2+.06,cy=mid*2-(.13+head)/2,P=[[.25,.12],[.40+.1*strike,.13+(mid-.13)*.6],[cx*.55+bend*.3,cy*.5+mid*.5],[tip-.02,head-.004]];
      for(let k=0;k<RINGS;k++) {
        const f=k/(RINGS-1),g=1-f,w=[g*g*g,3*g*g*f,3*g*f*f,f*f*f],e=[-g*g,g*g-2*g*f,2*g*f-f*f,f*f],R=.084-.050*f**.7;
        let x=0,y=0,u=0,q=0;for(let i=0;i<4;i++){x+=w[i]*P[i][0];y+=w[i]*P[i][1];u+=e[i]*P[i][0];q+=e[i]*P[i][1];}
        const l=hypot(u,q)||1;u/=l;q/=l;
        for(let j=0;j<SIDES;j++) {
          const a=j*2*PI/SIDES,i=((b.i*RINGS+k)*SIDES+j)*3,ax=q*cos(a),ay=-u*cos(a),az=sin(a);
          v.set(x+ax*R,y+ay*R,az*R*.9).applyMatrix4(body.matrix).toArray(np,i);v.set(ax,ay,az).transformDirection(body.matrix).toArray(nn,i);
        }
      }
      const pitch=-.11-.87*strike;
      const bill=tip+.49*cos(pitch),height=head+.49*sin(pitch);
      part.position.set(tip,head,0);part.rotation.set(0,0,pitch);part.scale.set(1.04,1.04,1.04);part.updateMatrix();part.matrix.premultiply(body.matrix);
      parts[1].setMatrixAt(b.i,part.matrix);
      if(wait>.26 && wait<1.62 && b.dive>=0) {
        oval(0xd6ede8,bill-.086,height,0,.046,.056,.184,0,sin(t*24)*.39);
        oval(slate,bill-.086,height+.17*sin(t*24)*.39,.17,.048,.076,.068);
      }
      for(const side of [-1,1]) {
        const knee=-.48+.40*flying;
        link(0x7a6a45,.02,-.07,.05-.45*flying,knee,.021,side*.06);link(0x7a6a45,.05-.45*flying,knee,-.90*flying,-.91+.78*flying,.015,side*.06);oval(0x7a6a45,.05-.45*flying,knee,side*.06,.024,.03,.024);
        if(!flying)continue;
        const stroke=.87*sin(beat),spread=.91*flying;
        const wrist=side*(.12+spread*.55*cos(stroke)),up=.1+spread*.55*sin(stroke);
        oval(blue,-.015,(.1+up)/2,(side*.12+wrist)/2,.285,.088,.38*spread,-.09,-side*stroke);
        for(let k=0;k<9;k++) {
          const curl=stroke-.25+.18*cos(beat);
          const length=(.57-.024*k)*spread;
          oval(k<4?ink:slate,.19-.069*k,up+length*.44*sin(curl),
            wrist+side*length*.44*cos(curl),.091,.047,length*.71,0,-side*curl,side*(.2-k*.082));
        }
      }
    }
    flock.count=count;
    flock.instanceMatrix.needsUpdate=flock.instanceColor.needsUpdate=true;
    for(const m of parts)m.instanceMatrix.needsUpdate=true;
    necks.attributes.position.needsUpdate=necks.attributes.normal.needsUpdate=true;
  };
}
