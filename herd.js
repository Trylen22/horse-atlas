import * as T from 'three';
import {align,ramp} from './valley.js';
import {story} from './world.js';

const {sin,cos,hypot,atan2,min,max}=Math;
const coats=[
  ['Juniper',0xb84b23,0x762b13,1],
  ['Foal',0xd28b51,0x522d1c,.63],
  ['Grey',0xdddcd4,0x999792,.99],
  ['Bay',0x652916,0x191613,1.035]
];
const pasture=[[480,-2326,-.55],[483.5,-2328,-1.4],[475,-2331,2.95],[487,-2334,.7]];
const nose=new T.Vector3(),other=new T.Vector3();
function muzzle(a,out) {
  // Face line at the front of the muzzle, relative to the head joint.
  return a.B.head.localToWorld(out.set(.513,-.414,0));
}
function dress(a,i) {
  const [name,tint,hair]=coats[i];
  a.wrap.name=name;
  // Keep the generated markings and the dapple in the player's coat.
  // Only the body and the ears change material, never the shared vertices.
  const mat=new T.MeshStandardMaterial({color:tint,roughness:.76,vertexColors:true});
  mat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      float value=clamp(.57+vColor.r*2.8,.58,1.48);
      float point=smoothstep(.004,.05,vColor.r);
      diffuseColor.rgb*=value*mix(.31,1.,point);
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,smoothstep(.29,.66,vColor.g));`);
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
function dispose(h) {
  const a=h.rig;
  a.wrap.removeFromParent();
  a.skel.dispose();
  for(const resource of a.own)resource.dispose();
}

export function encounter(create,pose,stop,sound,book) {
  const horses=[];
  let phase='grazing',age=0,touch=0,home=false,far=false;
  function change(next) { phase=next;age=touch=0; }
  function add(i,x,z,yaw) {
    const rig=create(x,z,yaw,coats[i][3]);
    dress(rig,i);
    rig.state.time=i*3.8;
    horses.push({rig,x,z,yaw,speed:0,graze:1});
  }
  function update(player,dt,time) {
    const s=player.state;
    const range=hypot(s.x-480,s.z+2330);
    const atHome=story.ended && hypot(s.x-9,s.z+32)<115;
    const here=range<166 && (time>=16/24 || time<6/24) && (!story.ended || phase==='met');
    player.meeting=false;
    if(atHome!==home || horses.length && !here && !atHome) {
      while(horses.length)dispose(horses.pop());
      change('grazing');far=false;home=atHome;
    }
    if(!atHome && !here)return;
    if(!horses.length) {
      if(home)add(0,9,-32,-2.84);
      else pasture.forEach((p,i)=>add(i,...p));
    }
    const mare=horses[0],d=hypot(s.x-mare.x,s.z-mare.z);
    const fast=s.gait>=3 || s.v>4.5,slow=s.gait<=1 && s.v<2.1;
    age+=dt;
    if(!home && phase!=='met') {
      if(phase==='fleeing') {
        if(horses.every(h=>h.speed<.1) && age>2)change('wary');
      } else if(d<38 && fast) {
        far=s.z>mare.z;
        if(Math.abs(mare.z+2330)>41)far=mare.z>-2330;
        change('fleeing');sound('snort',.88);
      } else if(d>33)change('grazing');
      else if(!slow || s.crash || s.flight || s.rear>=0)change('wary');
      else if(phase!=='approach' && d<23 && s.gait===1 && s.v>.12) {
        change('approach');sound('nicker',.82);
      }
      if(phase==='approach') {
        player.meeting=true;
        if(d<5.1 && s.gait)stop();
      }
    }
    muzzle(player,nose);
    const greeting=phase==='approach' || phase==='met' && d<5;
    for(const [i,h] of horses.entries()) {
      const a=h.rig;
      let u=h.x,v=h.z,pace=0,turn=h.yaw;
      if(phase==='fleeing' && age>.47) {
        // Fan out to clear the old tree on the way up the hollow.
        u=[484,489,466,496][i];v=(far?-2398:-2265)+[0,3,-5,-2][i];pace=7.6;
        if(i===2 && far && h.z>-2341) {u=468;v=-2343;}
      } else if(greeting && age>.78 && i===0) {
        const x=nose.x,z=nose.z;
        turn=atan2(h.z-z,x-h.x);
        const reach=h.reach??1.63;
        u=x-reach*cos(turn);v=z+reach*sin(turn);
        pace=1.48;
      } else if(greeting && age>1.22 && i===1) {
        u=mare.x+1.66*sin(-mare.yaw)-1.42*cos(mare.yaw);
        v=mare.z-1.66*cos(mare.yaw)+1.42*sin(mare.yaw);pace=1.82;
      } else if(phase==='wary' || phase==='approach')turn=atan2(h.z-s.z,s.x-h.x);
      const gap=hypot(u-h.x,v-h.z);
      if(gap>.05 && !(greeting && i===0))turn=atan2(h.z-v,u-h.x);
      const delta=atan2(sin(turn-h.yaw),cos(turn-h.yaw));
      const rate=phase==='fleeing'?2.5:1.6;
      const step=T.MathUtils.clamp(delta,-dt*rate,dt*rate);
      h.yaw+=step;
      const backing=greeting && !i && (u-h.x)*cos(h.yaw)-(v-h.z)*sin(h.yaw)<0;
      const goal=(backing?-1:1)*min(pace,Math.sqrt(6*gap),gap*4)*max(0,cos(delta));
      h.speed+=T.MathUtils.clamp(goal-h.speed,-dt*5,dt*3.8);
      const dx=cos(h.yaw)*h.speed*dt,dz=-sin(h.yaw)*h.speed*dt;
      h.x+=dx;h.z+=dz;
      const eat=home || phase==='grazing' || phase==='met' && (!greeting || i>=2);
      h.graze=T.MathUtils.damp(h.graze,eat?1:0,eat?1.9:5,dt);
      const distance=hypot(h.x-s.x,h.z-s.z);
      for(const m of a.hairMeshes) {
        const density=(distance>22?.09:distance>10?.17:.34)*(m.userData.mane?1:.7);
        m.geometry.setDrawRange(0,6*Math.floor(m.geometry.index.count*density/6));
        m.castShadow=distance<18;
      }
      a.wrap.position.set(h.x,0,h.z);a.wrap.quaternion.identity();
      pose(a,dt,h.yaw,step/dt,dx/a.scale,dz/a.scale,h.speed/a.scale);
      const b=a.B,k=h.graze;
      b.neck1.rotation.z+=-1.49*k+.14*(1-k)*(phase==='wary'||phase==='fleeing'?1:0);
      b.neck2.rotation.z-=.38*k;
      b.neck3.rotation.z-=.19*k;
      b.head.rotation.z+=(1.16+.045*sin(a.state.time*4))*k;
      if(i===1)b.body.position.y+=.176;
      align(a.wrap);
      if(i===0 && greeting && d<5.1) {
        // Match the two animated muzzles on uneven ground. The touch is
        // measured on the rig, never inferred from a timeout or root radius.
        muzzle(a,other);
        const blend=ramp(5.1,3.45,d);
        b.neck1.rotation.z+=blend*T.MathUtils.clamp((nose.y-other.y)*.96,-.42,.42);
        a.wrap.updateMatrixWorld(true);
        const separation=muzzle(a,other).distanceTo(nose);
        // Ground tilt and head angle change the horizontal reach by several
        // centimetres. Keep a slight overlap at the soft ends of the noses.
        h.reach=hypot(other.x-h.x,other.z-h.z)-.046;
        if(phase==='approach') {
          touch=separation<.078 && s.v<.13 ? touch+dt : 0;
          if(touch>1.15) {
            change('met');book.collect('hidden');
          }
        }
      }
    }
  }
  return {update,horses,get phase(){return phase;},get touch(){return touch;}};
}
