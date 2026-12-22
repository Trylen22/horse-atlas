import * as T from 'three';
import {align,ramp} from './valley.js';
import {saveStory} from './world.js';
import {story2} from './story.js';

const {sin,cos,hypot,atan2,min,max}=Math;
// Juniper is an old farm mare living among them; the other five are the band. Six in Lily's binoculars.
const coats=[
  ['Juniper',0x74462f,0x5b3a29,1],
  ['Foal',0xd28b51,0x522d1c,.63],
  ['Grey',0xdddcd4,0x999792,.99],
  ['Bay',0x652916,0x191613,1.035],
  ['Dun',0xb99160,0x2a211b,.97],
  ['Black',0x2c2523,0x141110,1.02]
];
const pasture=[[480,-2326,-.55],[486.6,-2335.4,-1.4],[475,-2331,2.95],[487,-2334,.7],[470.6,-2325.4,.9],[491.5,-2327,2.2]];
const nose=new T.Vector3(),other=new T.Vector3();
export function muzzle(a,out) {
  // Face line at the front of the muzzle, relative to the head joint.
  return a.B.head.localToWorld(out.set(.513,-.414,0));
}
function dress(a,i) {
  const [name,tint,hair]=coats[i];
  a.wrap.name=name;
  // Keep the generated markings and the dapple in the player's coat.
  // Only the body and the ears change material, never the shared vertices.
  const mat=new T.MeshStandardMaterial({color:tint,roughness:i?.76:.93,vertexColors:true});
  const old=!i;
  mat.customProgramCacheKey=()=>old?'old-mare':'herd';
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 atRest;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\natRest=position;');
    sh.fragmentShader='varying vec3 atRest;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      float value=clamp(.57+vColor.r*2.8,.58,1.48);
      float point=smoothstep(.004,.05,vColor.r);
      ${old?`
      // Twenty-six winters: a dull coat, grey through the face, hollows over the eyes, ribs and hips showing,
      // one white sock (left hind) with a black spot at the coronet.
      vec3 p=atRest;float side=smoothstep(.05,.17,abs(p.z));
      diffuseColor.rgb*=mix(value,1.,.35)*mix(.62,1.,point);
      float barrel=smoothstep(-.47,-.36,p.x)*smoothstep(.31,.2,p.x)*smoothstep(1.0,1.1,p.y)*smoothstep(1.5,1.41,p.y)*side;
      float rib=sin((p.x+.30*(p.y-1.2))*78.);
      diffuseColor.rgb*=1.+barrel*(.17*rib-.12);
      float hip=exp(-pow(length((p-vec3(-.52,1.43,sign(p.z)*.2))*vec3(1.,1.15,1.))/.075,2.));
      float flank=exp(-pow(length((p-vec3(-.43,1.26,sign(p.z)*.25))*vec3(1.,.8,.5))/.1,2.));
      float spine=smoothstep(.06,.012,abs(p.z))*smoothstep(1.4,1.46,p.y)*smoothstep(.3,.1,p.x)*smoothstep(-.9,-.7,p.x);
      diffuseColor.rgb*=1.+.34*hip-.4*flank+.22*spine;
      float face=smoothstep(1.10,1.26,p.x)*smoothstep(2.02,1.93,p.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.235,.22),face*.68);
      float eye=exp(-pow(length((p-vec3(1.2,1.9,sign(p.z)*.075))*vec3(1.,1.,.7))/.026,2.));
      diffuseColor.rgb*=1.-.5*eye;
      float sock=step(p.z,-.02)*step(p.x,-.55)*smoothstep(.34,.30,p.y+.02*sin(p.x*60.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.67,.61),sock);
      float spot=sock*smoothstep(.027,.019,length(p-vec3(-.70,.105,-.225)*vec3(1.,1.,1.)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),spot);
      `:`
      diffuseColor.rgb*=value*mix(.31,1.,point);
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,smoothstep(.29,.66,vColor.g));`}`);
  };
  a.own.push(mat);
  a.group.traverse(m=>{if(m===a.mesh || m.material===a.coatMat)m.material=mat;});
  for(const m of a.hairMeshes) {
    m.material.vertexColors=false;
    m.material.color.setHex(hair);
  }
  if(i===1) {
    // Lengthen the cannon and forearm below the barrel on the young rig.
    for(const l of a.legs)for(const joint of l.bones.slice(-3,-1))joint.position.y-=.088;
    a.B.head.scale.setScalar(1.08);
  }
}
export function dispose(h) {
  const a=h.rig;
  a.wrap.removeFromParent();
  a.skel.dispose();
  for(const resource of a.own)resource.dispose();
}
export function actor(create,i,x,z,yaw) {
  const rig=create(x,z,yaw,coats[i][3]);
  dress(rig,i);
  rig.state.time=i*3.8;
  return {rig,k:i,mare:!i,x,z,yaw,speed:0,graze:1,eat:true,low:0};
}
// Walk one of them toward (u,v): turn, speed, stride and neck. Everyone who isn't ridden moves through here.
//   turn: the way to face once there; eat: head down; stoop: 0..1 her own slow lowering of the muzzle;
//   lift: 0..1 head up; idle: a standing or lying pose of the ridden horse's (index.html), or null.
export function drive(h,pose,s,dt,{u=h.x,v=h.z,pace=0,turn=h.yaw,eat=false,keep=false,lift=0,stoop=0,rate=1.6,idle=null}) {
  const a=h.rig,gap=hypot(u-h.x,v-h.z);
  if(gap>.05 && !keep)turn=atan2(h.z-v,u-h.x);
  const delta=atan2(sin(turn-h.yaw),cos(turn-h.yaw));
  const step=T.MathUtils.clamp(delta,-dt*rate,dt*rate);
  h.yaw+=step;
  const backing=keep && (u-h.x)*cos(h.yaw)-(v-h.z)*sin(h.yaw)<0;
  const goal=(backing?-1:1)*min(pace,Math.sqrt(6*gap),gap*4)*max(0,cos(delta));
  h.speed+=T.MathUtils.clamp(goal-h.speed,-dt*5,dt*3.8);
  const dx=cos(h.yaw)*h.speed*dt,dz=-sin(h.yaw)*h.speed*dt;
  h.x+=dx;h.z+=dz;
  h.graze=T.MathUtils.damp(h.graze,eat?1:0,eat?1.9:5,dt);
  h.low=T.MathUtils.damp(h.low,stoop,1.3,dt);
  const distance=hypot(h.x-s.x,h.z-s.z);
  for(const m of a.hairMeshes) {
    const density=(distance>22?.09:distance>10?.17:.34)*(m.userData.mane?1:.7)*(h.mare?.72:1);
    m.geometry.setDrawRange(0,6*Math.floor(m.geometry.index.count*density/6));
    m.castShadow=distance<18;
  }
  if(idle)Object.assign(a.idle,{flat:0,lean:1},idle);
  else if(a.idle.id)Object.assign(a.idle,{id:0,w:0,out:false,flat:0});
  a.wrap.position.set(h.x,0,h.z);a.wrap.quaternion.identity();
  pose(a,dt,h.yaw,step/max(dt,1e-3),dx/a.scale,dz/a.scale,h.speed/a.scale);
  const b=a.B,k=h.graze;
  // An old horse carries her neck lower at every pace.
  const droop=h.mare && !idle ? .2+.07*sin(a.state.time*.6) : 0;
  b.neck1.rotation.z+=-1.49*k+.14*lift*(1-k)-droop*(1-k)*(1-.7*lift)-1.33*h.low*(1-k);
  b.neck2.rotation.z-=.38*k+.3*h.low*(1-k);
  b.neck3.rotation.z-=.19*k+.1*h.low*(1-k);
  b.head.rotation.z+=(1.16+.045*sin(a.state.time*4))*k+(droop*.55+.92*h.low)*(1-k);
  if(h.mare){b.ribs.scale.z*=.9;b.ribs.scale.y*=.97;}
  if(h.k===1)b.body.position.y+=.176;
  align(a.wrap);
  return distance;
}

export function encounter(create,pose,stop,sound) {
  const horses=[];
  let phase='grazing',age=0,touch=0,far=false;
  function change(next) { phase=next;age=touch=0; }
  function clear() {
    while(horses.length)dispose(horses.pop());
    change('grazing');far=false;
  }
  // She has left them for the player (juniper.js drives her from here).
  function release() {
    const i=horses.findIndex(h=>h.mare);
    if(i<0)return null;
    change('grazing');
    return horses.splice(i,1)[0];
  }
  function update(player,dt,time) {
    const s=player.state;
    const range=hypot(s.x-480,s.z+2330);
    const evening=time>=16/24 || time<6/24;
    player.meeting=false;
    if(horses.length && range>=166)clear();
    if(!horses.length) {
      if(!evening || range>=166)return;
      const home=story2.mare.where==='hollow';
      pasture.forEach((p,i)=>{if(i || home)horses.push(actor(create,i,...p));});
      if(home && !story2.evidence.has('hollow')) {
        story2.evidence.add('hollow');saveStory();
      }
    }
    age+=dt;
    // First light: they go up the hollow together and are gone.
    if(!evening && phase!=='leaving')change('leaving');
    else if(evening && phase==='leaving')change('grazing');
    const mare=horses.find(h=>h.mare);
    if(phase==='leaving' && age>4 && (age>26 || horses.every(h=>h.z<-2388)))return clear();
    const lead=mare ?? horses[0],d=hypot(s.x-lead.x,s.z-lead.z);
    const fast=s.gait>=3 || s.v>4.5,slow=s.gait<=1 && s.v<2.1;
    if(phase!=='met' && phase!=='leaving') {
      if(phase==='fleeing') {
        if(horses.every(h=>h.speed<.1) && age>2)change('wary');
      } else if(d<38 && fast) {
        far=s.z>lead.z;
        if(Math.abs(lead.z+2330)>41)far=lead.z>-2330;
        change('fleeing');sound('snort',.88);
      } else if(d>33)change('grazing');
      else if(!slow || s.crash || s.flight || s.rear>=0)change('wary');
      else if(mare && phase!=='approach' && d<23 && s.gait===1 && s.v>.12) {
        change('approach');sound('nicker',.82);
      }
      if(phase==='approach') {
        player.meeting=true;
        if(d<5.1 && s.gait)stop();
      }
    }
    muzzle(player,nose);
    const greeting=mare && (phase==='approach' || phase==='met' && d<5);
    for(const h of horses) {
      const a=h.rig,i=h.k;
      let u=h.x,v=h.z,pace=0,turn=h.yaw;
      if(phase==='leaving' && age>.4*i) {
        u=[484,489,466,496,472,500][i];v=-2398+[0,3,-5,-2,4,-6][i];pace=h.mare?1.5:2.6;
        if(i===2 && h.z>-2341) {u=468;v=-2343;}
      } else if(phase==='fleeing' && age>.47) {
        // Fan out to clear the old tree on the way up the hollow. She runs too, badly, and gives up long before them.
        u=[484,489,466,496,472,500][i];v=(far?-2398:-2265)+[0,3,-5,-2,4,-6][i];pace=7.6;
        if(i===2 && far && h.z>-2341) {u=468;v=-2343;}
        if(h.mare) {
          pace=4.4;
          h.from??=[h.x,h.z];
          if(hypot(h.x-h.from[0],h.z-h.from[1])>25) {u=h.x;v=h.z;pace=0;turn=atan2(h.z-s.z,s.x-h.x);
            if(!h.blown){h.blown=true;sound('snort',.7,.72);}}
        }
      } else if(greeting && age>.78 && h.mare) {
        const x=nose.x,z=nose.z;
        turn=atan2(h.z-z,x-h.x);
        const reach=h.reach??1.63;
        u=x-reach*cos(turn);v=z+reach*sin(turn);
        pace=1.2;
      } else if(phase==='wary' || phase==='approach')turn=atan2(h.z-s.z,s.x-h.x);
      if(phase!=='fleeing'){h.from=null;h.blown=false;}
      drive(h,pose,s,dt,{u,v,pace,turn,keep:greeting && h.mare,rate:phase==='fleeing'?2.5:1.6,
        eat:phase==='grazing' || phase==='met' && !(greeting && h.mare),
        lift:phase==='wary'||phase==='fleeing'?1:0});
      if(h.mare && greeting && d<5.1) {
        // Match the two animated muzzles on uneven ground. The touch is
        // measured on the rig, never inferred from a timeout or root radius.
        muzzle(a,other);
        const blend=ramp(5.1,3.45,d);
        a.B.neck1.rotation.z+=blend*T.MathUtils.clamp((nose.y-other.y)*.96,-.42,.5);
        a.wrap.updateMatrixWorld(true);
        const separation=muzzle(a,other).distanceTo(nose);
        // Ground tilt and head angle change the horizontal reach by several
        // centimetres. Keep a slight overlap at the soft ends of the noses.
        h.reach=hypot(other.x-h.x,other.z-h.z)-.046;
        if(phase==='approach') {
          touch=separation<.1 && s.v<.13 ? touch+dt : 0;
          if(touch>1.15) {
            change('met');
            story2.mare.met=true;saveStory();
          }
        }
      }
    }
  }
  return {update,release,horses,get mare(){return horses.find(h=>h.mare)??null;},
    get phase(){return phase;},get touch(){return touch;}};
}
