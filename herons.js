import * as T from 'three';
import {ramp} from './valley.js';

const {sin,cos,PI,hypot}=Math;
const ink=0x28363e,slate=0x526c7d,blue=0x8da6b4,white=0xeee9d8,gold=0xefaa37;

// One dynamic batch, including the flight feathers. The reflected camera
// sees exactly the same strokes and neck motion as the riding camera.
export function herons(site) {
  const birds=[[-5,208],[5,213.5],[-12,205]].map(([x,z],i)=>
    ({x,z,i,air:-1,next:0,dive:-1,side:Math.sign(x)}));
  const geometry=new T.IcosahedronGeometry(1,0);
  const paint=new T.MeshLambertMaterial({flatShading:true});
  (site.userData.owned??=[]).push(geometry,paint);
  const flock=new T.InstancedMesh(geometry,paint,150);
  flock.name='Fishing herons';
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flock.layers.enable(1);
  flock.boundingSphere=new T.Sphere(new T.Vector3(0,4,179),57);
  site.add(flock);
  const body=new T.Object3D(),part=new T.Object3D(),color=new T.Color();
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
    flock.visible=hypot(x,z-205)<155;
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

      oval(blue,0,0,0,.47,.25,.215,.17);
      oval(white,.18,-.038,0,.26,.16,.18,.24);
      oval(ink,-.36,.04,0,.26,.086,.15,-.26);
      // The neck unfolds on the strike, then folds against the chest in flight.
      const wait=t-b.dive;
      const strike=b.dive<0?0:ramp(0,.19,wait)*ramp(.89,.32,wait);
      const tip=.41+.26*strike+.12*flying;
      const head=.65-.99*strike-.44*flying+.024*sin(2*t+b.i);
      const bend=.13+.37*strike,mid=.38-.44*strike-.19*flying;
      link(white,.23,.03,bend,mid,.106);
      link(white,bend,mid,tip,head,.079);
      oval(white,tip,head,0,.19,.111,.103,-strike*.62);
      oval(ink,tip-.12,head+.063,0,.21,.034,.08,.18);
      const pitch=-.11-.87*strike;
      const bill=tip+.49*cos(pitch),height=head+.49*sin(pitch);
      link(gold,tip+.09,head-.015,bill,height,.041);
      if(wait>.26 && wait<1.62 && b.dive>=0) {
        oval(0xd6ede8,bill-.086,height,0,.046,.056,.184,0,sin(t*24)*.39);
        oval(slate,bill-.086,height+.17*sin(t*24)*.39,.17,.048,.076,.068);
      }
      for(const side of [-1,1]) {
        oval(ink,tip+.062,head+.036,side*.087,.024,.024,.019);
        link(0x66523d,0,-.07,-.86*flying,-.91+.78*flying,.025,side*.08);
        oval(slate,-.09,.041,side*.132,.395,.19,.106,.14);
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
  };
}
