import {FRONT,COVER} from './millyard.js';
import {herons} from './herons.js';
import {clues,loosePage,prop,cutFace} from './clues.js';
import {motes} from './effects.js';
import {falls} from './cascade.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {builder,rockContact} from './scenery.js';
import {solid,release,ground,bank,ramp,places,trailDistance,wear} from './valley.js';

const {sin,cos,PI}=Math;
const iron=0x393631,honey=0xbc8550,chestnut=0x774126,oak=0x925a36,cream=0xf7d697,slate=0x354748;

export function storm(fixtures,random,props=[]) {
  const r=random(740),{box,part,finish}=builder(fixtures);
  for(const side of [-1,1]) {
    const foot=3.25+side*3.25;
    box(foot-side*.13,.7,-36,.19,1.55,.2,0x745034,side*.18);
    box(foot-side*.27,1.47,-36,.21,.045,.21,honey,side*.18);
    for(const [i,y] of [.42,.86,1.30].entries()) {
      const span=side<0?[.53,.79,1.32][i]:[.87,1.09,.68][i];
      const tilt=side>0?[.32,.62,-.21][i]:[-.45,-.28,-.085][i];
      const x=foot-side*y*.18;
      box(foot-side*.08,y,-36,.41,.118,.075,0x966a46);
      if(side>0 && i===1) {
        const end=prop(fixtures,props,'rail-sawn',x-span*cos(tilt),y-span*sin(tilt),-35.94,({box})=>{
          box(span/2,0,0,span,.14,.083,oak);
          cutFace(box,0,1);
        });
        end.rotation.z=tilt;
        prop(fixtures,props,'rail-sawn',x-.38,y,-36,({box})=>{
          box(.19,0,0,.38,.14,.083,oak);
          cutFace(box,0,1,true);
        });
      } else {
        box(x-side*span*.5*cos(tilt),y-side*span*.5*sin(tilt),-35.94,span,.14,.083,oak,tilt);
        for(let k=-4;k<=4;k++) {
          const length=r()*.31;
          box(x-side*(span+length*.35)*cos(tilt),y-side*(span+length*.35)*sin(tilt)+.014*k,
            -35.94,length+.08,.015,.079,k%2?honey:0xd1a364,tilt+r()*.11);
        }
      }
      for(const h of [-.035,.035])part('sphere',x,y+h,-35.89,.021,.021,.012,iron);
    }
  }
  box(5.98,.075,-37.5,2.3,.113,.09,oak,0,1.08);
  box(.82,.064,-37.26,1.94,.12,.08,honey,0,.8);
  for(let i=0;i<155;i++) {
    const z=-32-r()*38,x=3.4+sin(i)*(.9+r()*1.4)+Math.max(0,-z-53)*.31;
    const h=.024+r()*.052;
    part('rock',x,ground(x,z)+.006,z,h*1.5,h*.48,h,i%3?0xb59876:0x84664b,r()*.4,r()*6);
  }
  // Broken pairs of shoes pressed into the dirt.
  for(let i=0;i<33;i++) {
    const z=-29-i*.71,x=3.22+sin(i*.49)*.31+(i%2?.23:-.23);
    for(let j=0;j<=12;j++) {
      const a=-.5+j*.34;
      box(x+.072*cos(a),.009,z-.083*sin(a),.034,.01,.022,0x744722,0,PI/2+a);
    }
  }
  finish();
  prop(fixtures,props,'post-faded',.199,1.08,-35.895,({box})=>{
    box(0,0,0,.168,.23,.012,0xc59968,-.18);
  });
}

// The mill and bridge share the creek datum. Coordinates below are relative to
// the middle bent. The deck profile matches height() including both ramps.
function mill(site,r) {
  solid(site,-14,-15,12.35,10.35);
  solid(site,-15,-5.8,8,4);
  for(const s of [-1,1])solid(site,s*3.45,0,.56,20.55);
  const {box,part,finish}=builder(site);
  const wheel=new T.Group();wheel.position.set(-15,1.84,-5);site.add(wheel);
  const moving=builder(wheel);
  const lampMaterial=new T.MeshStandardMaterial({emissive:0xff942f});
  site.userData.dispose=()=>lampMaterial.dispose();
  const lit=builder(site,lampMaterial);
  const brick=[0x857664,0x978978,0xa59785,0x978471,0xb39f84,0x897e72];
  const stone=()=>brick[Math.floor(r()*brick.length)];
  const wood=()=>[0x844124,0x9c4b2a,0x884023,0xa45231][Math.floor(r()*4)];
  function roof(x,y,z,w,d,pitch) {
    const a=Math.atan(pitch),len=w/Math.cos(a);
    for(const s of [-1,1]) {
      box(x+s*w*.5,y-w*pitch*.5,z,len,.22,d,slate,-s*a);
      for(let k=0;k<d*2;k++)box(x+s*w*.5,y-w*pitch*.5+.134,z+k*.5-d/2,len,.067,.057,0x657574,-s*a);
      for(const e of [-1,1])box(x+s*w*.5,y-w*pitch*.5,z+e*d*.5,len,.25,.19,cream,-s*a);
      box(x+s*w,y-w*pitch,z,.22,.25,d,honey);
    }
    box(x,y+.12,z,.31,.24,d+.28,0x52605f);
  }
  // Rubble masonry with staggered beds, darker lime joints and corner quoins.
  box(-14,2.8,-15,11.93,7.6,9.94,0x594f47);
  for(let j=0;j<19;j++) {
    const y=-.81+j*.398;
    for(const s of [-1,1])for(let i=0;i<14;i++) {
      const x=-19.55+i*.836+(j%2?-.14:.14),z=-19.63+i*.71;
      box(x,y,-15+s*4.94,.823,.382,.23+r()*.08,stone(),(r()-.5)*.024);
      box(-14+s*5.95,y,z,.22+r()*.09,.383,.697,stone());
    }
    for(const x of [-19.81,-8.19]) for(const z of [-19.82,-10.18])
      box(x,y,z,j%2?.79:.58,.39,j%2?.58:.79,0xc3ae8c);
  }
  for(const s of [-1,1]) {
    for(let k=-24;k<=24;k++) {
      const h=3.62-Math.abs(k)*.14;
      box(-14+k*.245,6.62+h*.5,-15+5*s,.239,h,.19,wood());
    }
    box(-14,6.61,-15+s*5.12,12.3,.27,.21,chestnut);
    box(-14,7.05,-15+s*5.17,11,.11,.13,honey);
  }
  roof(-14,10.35,-15,6.8,11.9,.59);
  for(let k=0;k<15;k++)box(-18,7.45+k*.31,-16.8,1.23,.3,1.08,stone());
  box(-18,12,-16.8,1.51,.22,1.37,iron);
  box(-18,12.21,-16.8,1.31,.19,1.21,0xc4ab88);
  for(const x of [-18,-14,-10])for(const y of [1.95,5.12]) {
    box(x,y,-9.77,1.6,2,.13,0x392f25);
    for(const u of [-1,1])for(const v of [-1,0,1])
      lit.box(x+u*.305,y+v*.53,-9.68,.55,.47,.08,0x293d40);
    for(const u of [-1,1]) {
      box(x+u*.72,y,-9.65,.13,1.9,.16,honey);
      for(let k=0;k<4;k++)box(x+u*(.88+k*.127),y,-9.72,.119,1.82,.09,0x385d55);
      for(const v of [-1,1])box(x+u*1.09,y+.63*v,-9.63,.55,.113,.078,iron);
    }
    box(x,y-.96,-9.55,1.91,.17,.64,0xc4ae8c);
    box(x,y+1,-9.61,1.85,.16,.33,chestnut);
  }
  for(const z of [-17.6,-13.3])for(const y of [1.83,5.1]) {
    box(-7.76,y,z,.16,1.88,1.61,chestnut);
    for(const u of [-1,1])for(const v of [-1,0,1])
      lit.box(-7.66,y+v*.53,z+u*.31,.06,.47,.54,0x293d40);
    box(-7.65,y-.93,z,.45,.14,1.8,honey);
  }
  // His front door. It opens on the yard and the trail, on the east wall between the two windows: the river
  // side has three metres of bank, too little for a horse to stand on.
  const front=new T.Group();front.position.set(...FRONT);front.rotation.y=PI/2;site.add(front);
  { const {box,finish}=builder(front),glow=builder(front,lampMaterial);
    for(let i=0;i<12;i++)box(-1.02+.185*i,1.45,.32,.176,2.94,.19,wood());
    for(const x of [-1.2,1.2])box(x,1.45,.45,.22,3.1,.27,chestnut);
    box(0,3,.46,2.87,.29,.39,chestnut);
    for(const y of [.54,2.46])box(0,y,.48,2.22,.13,.1,iron);
    box(0,1.48,.5,2.65,.14,.11,honey,.74);
    box(0,-.02,.86,3.1,.2,.7,0xb3a184);
    for(let i=0;i<9;i++)for(let j=0;j<3;j++)box(-2.3+i*.58+(j%2?.2:0),-.015,1.55+j*.6,.55,.07,.56,stone(),0,(r()-.5)*.06);
    for(const x of [-1.62,1.62]) {
      glow.box(x,2.52,.64,.29,.48,.31,0xffcc7e);
      for(const y of [2.22,2.8])box(x,y,.64,.43,.11,.44,iron);
    }
    finish(true);glow.finish(); }
  // What a man keeps in his yard: cordwood under tin, a wagon bed of sacks, a rick of rails. Each hides a horse.
  for(const [x,z,w,d,kind] of COVER) {
    solid(site,x,z,w,d,2.1);
    if(kind==='wood') {
      const n=Math.round(w/.34);
      for(let k=0;k<6;k++)for(let i=0;i<n;i++)part('disc',x-w/2+.2+i*(w-.4)/(n-1)+(k%2?.05:-.05),.2+k*.31,z,.165,d,.165,[0x8a6242,0x7a5438,0x9a7350][(i+k)%3],0,0,PI/2);
      for(const s of [-1,1])box(x+s*w/2,1.1,z,.14,2.3,.14,oak);
      box(x,2.24,z,w+.5,.07,d+.5,0x6f7c7b,0,0,.05);
    } else {
      box(x,.86,z,w,.16,d,honey);for(const s of [-1,1])box(x,1.16,z+s*d/2,w,.46,.09,chestnut);
      for(const s of [-1,1])for(const e of [-1,1])part('disc',x+s*w*.32,.5,z+e*(d/2+.09),.5,.12,.5,oak,0,0,PI/2);
      for(let k=0;k<3;k++)for(let i=0;i<5-k;i++)for(const e of [-.42,.42])box(x+(i-(4-k)/2)*.76,1.17+k*.42,z+e,.7,.42,.76,k%2?0xd9c9a0:0xcbb88c,(r()-.5)*.09,(r()-.5)*.1);
    }
  }
  box(-14,8.22,-9.8,1.78,1.78,.19,0x2f2722);
  for(let i=0;i<8;i++)box(-14,7.54+.198*i,-9.65,1.56,.12,.24,honey,0,0,.3);
  // Axle, iron bands, double timber rims, paddles and pegged spokes.
  part('disc',-15,1.84,-7,.29,6,.29,iron,0,0,PI/2);
  for(let i=0;i<36;i++) {
    const a=i*PI/18;
    moving.box(2.84*cos(a),2.84*sin(a),0,.58,.11,2.33,i%2?oak:honey,a);
    for(const s of [-1,1]) {
      for(const [rad,w,c] of [[2.61,.31,chestnut],[2.8,.09,iron],[2.45,.075,honey],[.56,.2,oak]])
        moving.box(rad*cos(a),rad*sin(a),s*1.02,w,rad*.18,.23,c,a);
      if(i%3===0) {
        moving.box(1.32*cos(a),1.32*sin(a),s*.94,2.65,.195,.17,honey,a);
        moving.part('disc',2.62*cos(a),2.62*sin(a),s*1.18,.072,.12,.072,iron,0,0,PI/2);
      }
    }
  }
  moving.part('disc',0,0,0,.48,2.42,.48,chestnut,0,0,PI/2);
  moving.part('disc',0,0,1.27,.27,.19,.27,iron,0,0,PI/2);
  moving.finish(true);
  for(const x of [-18.9,-11.1])for(const z of [-7.6,-4]) {
    box(x,-.44,z,.28,2.7,.28,chestnut);box(x,.87,z,.34,.13,.34,iron);
  }
  // King posts with paired diagonal braces over a pegged plank road.
  roof(0,6.05,0,4.22,21.6,.48);
  for(let i=-40;i<=40;i++) {
    const z=i*.32,h=.23*Math.min(1,(13-Math.abs(z))/3);
    box(0,h-.092,z,7.25,.18,.318,i%3?0xaf8055:0x9e704c,0,0,Math.abs(z)>10?Math.sign(z)*.076:0);
    for(const s of [-1,1])box(s*3,h,z,.075,.012,.073,iron);
  }
  for(const s of [-1,1]) {
    const x=3.44*s;
    for(const y of [-.15,1.43,3.99])box(x,y,0,.37,.32,20.5,chestnut);
    for(let i=-2;i<=2;i++) {
      box(x,2.15,i*5,.36,4.17,.37,oak);
      box(0,4.03,i*5,7.2,.23,.3,honey);
      box(0,4.97,i*5,.24,1.96,.22,oak);
      box(s*2.98,3.48,i*5,1.63,.21,.27,honey,-s*.81);
      box(s*1.82,5.04,i*5,4.16,.19,.21,honey,-s*.46);
      if(i===2)continue;
      for(const e of [-1,1])box(x+e*.09,2.27,i*5+2.5,.17,.22,6.06,honey,0,0,e*.586);
      for(let j=0;j<20;j++)box(x+s*.18,.73,i*5+j*.25+.12,.155,1.27,.243,wood());
      for(const h of [.24,1.35])box(x+s*.25,h,i*5+2.5,.16,.18,5.01,chestnut);
    }
    for(let k=-13;k<=13;k++) {
      const h=1.74-.126*Math.abs(k);
      box(k*.26,4.11+h/2,s*10.1,.25,h,.2,wood());
    }
    box(0,4.21,s*10.2,7.36,.2,.26,cream);
    for(const x of [-3.45,3.45]) {
      box(x,2.14,s*10.21,.24,4.08,.26,cream);
      for(const y of [.5,3.64])box(x,y,s*10.25,.38,.21,.3,iron);
      lit.box(x,3.16,s*10.52,.32,.52,.31,0xffcd7b);
      for(const y of [2.87,3.45])box(x,y,s*10.52,.45,.1,.46,iron);
    }
    for(let k=0;k<6;k++)for(let j=-5;j<=5;j++)
      box(j*.72,-2.24+k*.392,s*9.14,.706,.386,1.83,stone());
  }
  // A low landing at the door and timber sills for the wheel bearings.
  for(let i=0;i<11;i++)box(-10,-.44,-7+i*.26,3.5,.15,.25,i%2?oak:honey);
  for(const x of [-18.9,-11.1])box(x,.64,-5.8,.25,.28,4.3,chestnut);
  // Bank stones, cattails, reed rafts and five mallards.
  for(let i=0;i<740;i++) {
    const x=r()*114-42,z=r()*74-45,d=bank(x,z-560);
    if(Math.abs(x)<4 || Math.abs(d)>2.6)continue;
    const y=ground(x,z-560),a=r()*.5+.14;
    part('rock',x,y,z,a*1.4,a*.73,a,stone(),r(),r()*5);
    if(d>0 && i%3)for(let j=0;j<10;j++) {
      const u=x+r()-.5,v=z+r()-.5,h=.6+r();
      part('pole',u,y+h/2,v,.034,h,.041,0x7c8530,r()*.34-.17);
      if(j%4===1)part('pole',u,y+h,v,.071,.32,.069,0x6d361b);
    }
  }
  const ducks=new T.Group();site.add(ducks);
  const birds=builder(ducks);
  for(const [x,z] of [[6,1],[8,2],[10,1],[7,-1],[33,13]]) {
    birds.part('sphere',x,-.91,z,.39,.145,.2,0x9e8061);
    birds.part('sphere',x,-.81,z,.25,.1,.16,0x655443);
    birds.part('sphere',x-.28,-.7,z,.148,.155,.147,0x155542);
    birds.box(x-.47,-.724,z,.19,.043,.125,0xf6ac2c);
    for(const s of [-1,1])birds.part('sphere',x-.343,-.667,z+s*.126,.021,.021,.021,iron);
  }
  birds.finish();finish(true);lit.finish();
  const splash=builder(site);
  for(let i=0;i<130;i++)splash.part('sphere',-15.85+r()*3,-.98+r()*.093,-6.15+2.3*r(),.11,.055,.066,0xcee4d7);
  splash.finish();
  return (t,now)=>{
    wheel.rotation.z=-t*.28;
    ducks.position.set(1.8*sin(t*.18),.029*sin(3*t),.5*cos(.28*t));
    lampMaterial.emissiveIntensity=now.lamps*2.7;
  };
}

function distantBand(site) {
  const band=new T.Group();
  site.add(band);band.visible=false;
  const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false});
  (site.userData.owned??=[]).push(mat);
  const {box,finish}=builder(band,mat);
  for(const [x,z,s] of [[481,-2329,1],[485,-2334,-1],[476,-2324,1],[478,-2338,-1]]) {
    const u=x-site.position.x,v=z-site.position.z,y=ground(x,z),coat=0x433b39;
    box(u,y+1.23,v,.64,.83,1.86,coat);
    box(u,y+1.72,v+s*.78,.43,1.17,.47,coat,0,0,s*.44);
    box(u,y+2.09,v+s*1.16,.4,.46,.75,coat);
    for(const a of [-1,1])for(const b of [-1,1])
      box(u+a*.21,y+.53,v+b*.63,.13,1.06,.15,coat);
    box(u,y+.98,v-s*1.03,.19,1.04,.2,coat,0,0,-s*.23);
  }
  finish();
  return band;
}

export function landmarks(scene,random) {
  const sites=new Map();
  const build={ridge,mill,homestead,orchard,forest,lookout,lake,creek,falls,hidden,meadow,upper:meadow,westFord:creek,southFord:creek,northFord:creek};
  let now;
  function update(x,z,t) {
    for(const [name,make] of Object.entries(build)) {
      const [u,v]=places[name],distance=Math.hypot(u-x,v-z);
      const reach=name==='lake'?625:430;
      if(distance<reach && !sites.has(name)) {
        const group=new T.Group();group.position.set(u,0,v);
        const animate=make(group,random(937));scene.add(group);
        const props=[],evidence=clues(group,name,random(408),props);
        const band=name==='lookout'?distantBand(group):null;
        sites.set(name,{group,animate,evidence,papers:loosePage(group,name),props,band});
      }
      const site=sites.get(name);
      if(!site) continue;
      if(distance>reach+30) {
        release(site.group);scene.remove(site.group);
        site.group.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
        site.group.userData.dispose?.();
        for(const res of site.group.userData.owned??[])res.dispose();
        sites.delete(name);
      } else {
        site.animate?.(t,now,x,z);
        site.evidence?.(now);
      }
    }
  }
  return {sites,update,time(palette){now=palette;}};
}

// The remaining sites establish scale, silhouettes and routes for the next art pass.
function homestead(site,r) {
  const {box,part,finish}=builder(site);
  const at=(x,z)=>ground(x-904,z-612);
  const wood=()=>[0x6d4a32,0x896143,0x856348,0x9a7551,0x654632][Math.floor(r()*5)];
  const stone=()=>[0x877967,0x655f56,0x99876f,0xa59376,0x6f7261][Math.floor(r()*5)];
  const y=at(-12,-8),dark=0x352a22;
  solid(site,-12,-8,9.35,7.5);
  // The eastern sill has rotted out. The rafters have slipped and split
  // around it, taking part of the gable and the porch down with them.
  for(let j=0;j<4;j++)for(let i=0;i<13;i++)for(const s of [-1,1]) {
    box(-16.32+i*.72,y-.75+j*.28,-8+s*3.57,.71,.27,.46,stone());
    box(-12+s*4.38,y-.75+j*.28,-11.36+i*.56,.42,.27,.55,stone());
  }
  box(-12,y+.16,-8,8.9,.19,7.3,dark);
  for(let i=0;i<13;i++){
    const h=y+.34+i*.222;
    for(const s of [-1,1]){
      const z=-8+s*3.59;
      const window=i>=4 && i<=8;
      if(i<10) {
        if(window)for(const a of [-16.18,-13.27])box(a,h,z,1.01,.214,.25,wood());
        else box(-14.75,h,z,3.94,.215,.25,wood());
      } else box(-13.98,h,z,5.72,.21,.24,wood());
      const length=i<4?4.18:3.84-r()**2*2.64;
      box(-11.37+length*.5,h-.021*i,z,length,.212,.25,wood(),-.014*i);
      if(s<0 || i<6)box(-12+s*4.4,h,-8,.29,.214,7.67,wood(),0,0,s>0?.02*i:0);
    }
  }
  for(const s of [-1,1]){
    for(const x of [-15.61,-13.82])box(x,y+1.67,-8+s*3.77,.118,1.3,.135,0x496154);
    for(const h of [1.1,2.28])box(-14.73,y+h,-8+s*3.77,2.14,.117,.26,0xad9469);
    box(-14.8,y+1.69,-8+s*3.74,.067,1.14,.12,oak,.21);
  }
  for(const x of [-12.8,-11.34])box(x,y+1.38,-4.29,.18,2.53,.23,chestnut);
  box(-12.1,y+2.51,-4.22,1.94,.24,.24,honey);
  for(let i=0;i<7;i++)box(-11.29+.18*i,y+1.17-i*.08,-4.01,.17,2.15,.12,wood(),.47);
  for(const h of [.31,1.84])box(-10.74,y+h,-3.93,1.28,.103,.12,iron,-.45);
  for(let j=0;j<3;j++)box(-12.1,y+.18-j*.21,-4.08+j*.39,2.27,.21,.48,wood(),-.014*j);
  for(let i=0;i<31;i++) {
    const x=-16.95+i*.327,sag=Math.max(0,x+13)**1.6*.199;
    const h=y+5.03-sag;
    for(const side of [-1,1]) {
      if(i>15 && r()<.27)continue;
      const pitch=.49+.07*r()-.063*sag,span=i>14?2.45+r()*2.18:4.85;
      box(x,h-span*.5*sin(pitch),-8+side*span*.5*cos(pitch),.32,.151,span,wood(),-.06*sag,0,pitch*side);
      for(let j=0;j<span-.12;j+=.48) {
        if(i>14 && r()<.19)continue;
        box(x,h+.106-j*sin(pitch),-8+side*j*cos(pitch),.324,.077,.59,
          r()<.16?0x606135:r()<.42?0x514d44:0x62594a,0,0,(pitch-.072)*side);
      }
    }
  }
  for(let i=0;i<18;i++){
    const x=-10+r()*4.7,z=-11+r()*9;
    box(x,at(x,z)+.18,z,.16,.137,.85+r()*2.7,wood(),.12,r()*3,r()*.54);
  }
  for(let i=0;i<23;i++)for(let j=0;j<2;j++)for(const s of [-1,1]) {
    const a=i%2?.89:.93;
    box(-15.12+(j-.5)*a,y+.14+i*.295,-8.55+s*.39,a-.014,.284,.775,stone());
  }
  box(-15.12,y+6.92,-8.55,2.06,.22,1.92,dark);
  box(-15.12,y+7.1,-8.55,1.86,.19,1.61,stone());

  // The well has a rope wound on a windlass, a banded bucket, and an
  // incised J on the facing stone, picked out by the worn edge of the cut.
  const base=at(6,2);
  solid(site,6,2,2.94,2.94,1.38);
  part('disc',6,base+.59,2,1.19,.21,1.19,0x191f20);
  for(let k=-1;k<4;k++)for(let i=0;i<18;i++) {
    const a=2*PI*(i+.5*(k%2))/18,w=k===3?.64:.49;
    box(6+1.23*cos(a),base+.15+k*.29,2+1.23*sin(a),w,.278,.461,stone(),0,-a);
  }
  for(const s of [-1,1]){
    box(6+s*1.23,base+1.67,2,.18,3.38,.19,wood());
    box(6+s*.88,base+2.83,2,.84,.13,.15,honey,s*.79);
  }
  part('disc',6,base+2.33,2,.125,3.29,.125,chestnut,PI/2);
  for(let i=0;i<16;i++)part('disc',5.69+i*.038,base+2.33,2,.153,.035,.153,0xd0ad71,PI/2);
  box(7.67,base+2.12,2,.092,.48,.093,iron);
  box(7.81,base+1.88,2,.36,.077,.081,honey);
  box(6.12,base+1.93,2.15,.036,.79,.036,0xb09153);
  part('pole',6.12,base+1.39,2.15,.23,.39,.23,oak,PI);
  for(const h of [1.26,1.53])part('disc',6.12,base+h,2.15,.231,.045,.231,iron);
  for(const s of [-1,1])for(let i=0;i<14;i++)
    box(4.36+i*.25,base+3.48,2+s*.67,.244,.118,1.57,wood(),0,0,s*.43);
  // Kitchen garden. Split rails, brass stirrups on a sun-bleached saddle,
  // bolting cabbages and bean poles leaning out over the rows.
  for(let i=0;i<=10;i++) {
    const x=3+i*2,z=-4,h=at(x,z);
    box(x,h+.65,z,.17,1.43,.17,wood(),i>4?r()*.27:0);
    solid(site,x,z,.17,.17,1.365);
    if(i===10 || i===6)continue;
    for(const v of [.51,1.14])solid(site,x+1,z,2.13,.107,v+.074,v-.074);
    for(const v of [.51,1.14])box(x+1,at(x+1,z)+v,z,2.13,.147,.107,wood(),i===5?-.31:-.04);
  }
  solid(site,6,-4,1.3,.68,1.48,.89);
  const seat=at(6,-4)+1.23;
  part('sphere',6,seat,-4,.68,.18,.33,0x663421);
  for(const s of [-1,1]) {
    part('sphere',6+s*.49,seat+.11,-4,.155,.21,.34,0x74391d,s*.42);
    part('sphere',6,seat-.21,-4+s*.324,.39,.37,.075,0x955734);
    box(6,seat-.34,-4+s*.407,.08,.74,.047,0x4b2417);
    for(const e of [-1,1])box(6+e*.098,seat-.77,-4+s*.427,.031,.23,.04,0xd6a55a,e*.44);
    box(6,seat-.87,-4+s*.427,.32,.048,.076,0xd6a55a);
  }
  for(let k=0;k<5;k++)for(let i=0;i<21;i++) {
    const x=4+i*.84,z=-6-k*1.2,h=at(x,z);
    part('rock',x,h,z,.61,.18,.46,0x694227);
    for(let j=0;j<8;j++)part('sphere',x+.17*sin(j*2.4),h+.2,z+.17*cos(j*2.4),.097,.12+r()*.32,.21,
      j%2?0x657b32:0x81923b,.79,j*2.4);
    if(k===4 && i%2)for(const s of [-1,1])part('pole',x+s*.28,h+.91,z,.036,2.14,.036,wood(),s*.32);
  }

  const h=at(-5,4),rust=0x8a4829;
  solid(site,-5,4,3,.94,1.1);
  box(-5,h+.63,4,3.4,.144,.162,rust,.156);
  for(const s of [-1,1]){
    box(-6.39,h+.93,4+s*.31,.114,1.67,.12,wood(),.63);
    box(-6.94,h+1.59,4+s*.31,.53,.09,.124,wood(),-.16);
  }
  for(let i=0;i<32;i++) {
    const a=i*PI/16;
    box(-4+.57*cos(a),h+.56+.57*sin(a),4.17,.063,.121,.109,rust,a);
    if(i%4===0)box(-4+.27*cos(a),h+.56+.27*sin(a),4.17,.54,.046,.056,iron,a);
  }
  part('disc',-4,h+.56,4.17,.113,.34,.113,rust,0,0,PI/2);
  for(let i=0;i<9;i++)box(-5.69+i*.092,h+.17+.014*i,4,.106,.42,.75, i%4?rust:0x6e3320,.24,0,-.87+i*.083);
  finish(true);
}
function orchard(site,r) {
  solid(site,0,0,3.1,1.95,.93);
  const {box,part,finish}=builder(site),y=ground(757,-471);
  for(const s of [-1,1]) {
    for(const a of [-1,1])box(s*1,y+.34,a*.48,.15,1.04,.13,oak,0,0,-a*.66);
    box(0,y+.49,s*.88,3.1,.11,.36,honey);
    box(s,y+.38,0,.16,.19,2.06,chestnut);
  }
  for(let k=-2;k<=2;k++)box(0,y+.88,k*.196,3.1,.09,.187,honey);
  for(let i=0;i<14;i++) {
    const a=i*2.4;
    part('disc',.84+.209*cos(a),y+1.068,.209*sin(a),.053,.32,.053,i%2?honey:oak);
  }
  for(let i=0;i<12;i++)part('sphere',.84+.137*sin(i*2.4),y+1.23+r()*.073,.137*cos(i*2.4),.085,.079,.082,i%2?0xbc2517:0xe35925);
  for(const s of [-1,1]) {
    for(const v of [-1,1])part('disc',s*1,y+.42,v*1.05,.032,.038,.032,iron,0,0,PI/2);
    box(0,y+.48,s*.88,3.15,.03,.39,oak);
  }
  for(let i=0;i<45;i++) {
    const x=-10+4*r()-2,z=5*r()-2.5;
    part('sphere',x,ground(757+x,-471+z)+.072,z,.095,.092,.091,i%3?0xcb3e23:0xdd922d);
  }
  finish(true);
}
function forest(site,r) {
  solid(site,8.67,-6,4,5,2.35);
  const {box,part,finish}=builder(site),y=ground(-858,-1866);
  for(let k=0;k<4;k++)for(let j=0;j<6-k;j++) {
    const x=7+j*.67+k*.335,z=-6+r()*.27;
    part('disc',x,y+.32+k*.56,z,.32,5,.32,0x573826,0,0,PI/2);
    part('disc',x,y+.32+k*.56,z+2.51,.277,.035,.277,0xd2a064,0,0,PI/2);
  }
  for(let i=0;i<40;i++) {
    const x=r()*60-30,z=r()*52-26;
    if(trailDistance(x-866,z-1860)<2.5)continue;
    const y=ground(x-866,z-1860);
    part('pole',x,y+.24,z,.47,.57,.46,chestnut);
    solid(site,x,z,.85,.84,.56);
    for(let j=0;j<5;j++)part('disc',x,y+.54+j*.003,z,.349-.065*j,.04,.349-.065*j,j%2?0xbc8950:0xe2b479);
  }
  for(let i=0;i<210;i++) {
    const x=r()*62-31,z=r()*64-32;
    if(trailDistance(x-866,z-1860)<1.9)continue;
    const y=ground(x-866,z-1860);
    for(let j=0;j<9;j++) {
      const a=j*2.4,l=.21+r()*.52;
      part('pole',x+l*.5*cos(a),y+.19,z-l*.5*sin(a),.087,l*1.36,.038,j%2?0x507332:0x869638,-1.02,a);
    }
    if(i%3===0) {
      part('pole',x,y+.13,z,.041,.29,.039,cream);
      part('sphere',x,y+.29,z,.157,.092,.156,0xbf5026);
    }
  }
  finish(true);
  const seeds=[],dust=[];
  for(let i=0;i<19;i++) {
    const x=r()*32-16,z=r()*31-23,y=ground(x-866,z-1860);
    for(let j=0;j<4;j++)seeds.push([x+r()*2,y,z+r(),.25+r()*.81,7+r()*6,r()*15]);
    for(let j=0;j<38;j++)dust.push([x+r()*5,y+r()*6,z+r()*5,.021,.021,r()*8]);
  }
  const shafts=motes(site,seeds,`
    float u=(uv.y+1.)*.5;
    p+=sun*(u*seed.y*2.);
    scale.y=0.;
    scale.x*=1.3-u*.63;
    opacity*=.73+.2*sin(k+t*.73);
  `,'f*f',true);
  const pollen=motes(site,dust,'p.x+=sin(k+t*.62);p.y+=.52*cos(k+t);','f',true);
  return (t,now)=>{
    shafts(t,.146*now.day,0xffedab,now.light);
    pollen(t,.65*now.day,0xfce692);
  };
}
function lookout(site,r) {
  const {box,part,finish}=builder(site),y=ground(-1040,-2360);
  const stone=()=>[0x837f70,0xa89e87,0x9d9988,0x736b5b,0x888b7c][Math.floor(5*r())];
  for(let j=0;j<40;j++) {
    const a=PI*j/20;
    if(sin(a)<.94)solid(site,5*cos(a),5*sin(a),1.13,1.13);
  }
  for(let k=-5;k<21;k++)for(let j=0;j<40;j++) {
    const a=PI*2*(j+.5*(k%2))/40;
    const x=5*cos(a),z=5*sin(a),h=k*.408;
    const edge=5.23+1.85*cos(a-.56)+1.36*sin(a*3)+.5*cos(a*12);
    if(h>edge || z>0 && Math.abs(x)<1.69 && h<4.7 ||
       h>1.53 && h<3.7 && (Math.abs(z)<.49 || z<0 && Math.abs(x)<.52))continue;
    const lipped=k===1 || k===11;
    box(x,y+h,z,lipped?1.42:1.13+r()*.11,.396,.844,lipped?0x695f55:stone(),r()*.038,-a);
    if(h+.42>edge && r()>.33)part('rock',x,y+h+.19,z,.65,.24,.53,0x74763b,.04,a);
    if(h>0 && r()<.05)for(let i=0;i<20;i++) {
      const b=a+.034*sin(i*.6);
      part('rock',5.62*cos(b),y+h-i*.082,5.62*sin(b),.15,.23,.16,i%2?0x4f6c2f:0x778333,r(),a);
    }
  }
  // Dressed voussoirs and a keystone above an open, horse-height arch.
  for(const s of [-1,1]) {
    for(let i=-3;i<7;i++)box(s*1.68,y+i*.41,4.79,.51,.4,1.51,stone());
    box(s*1.68,y+2.63,4.79,.79,.19,1.68,0xb9ac92);
    for(let i=-4;i<12;i++)box(s*4.31,y+i*.39,3.18,1.29,.38,2.39-i*.08,stone(),0,s*.91);
    solid(site,s*4.31,3.18,1.43,1.63);
  }
  for(let i=0;i<17;i++) {
    const a=(i+.5)*PI/17;
    box(1.68*cos(a),y+2.73+1.68*sin(a),4.79,i===8?.86:.59,.344,1.51,i===8?0xd1bc92:stone(),a);
  }
  for(let j=0;j<175;j++) {
    const x=r()*24-12,z=r()*21-12;
    if(Math.hypot(x,z)<6 || z>0 && Math.abs(x)<3)continue;
    const s=.16+r()**2*.86;
    const rock=part('rock',x,ground(x-1040,z-2360),z,s,s*.86,s,stone(),r(),r());
    if(s>.49)rockContact(site,rock);
  }
  finish(true);
}
// Sedge fans grow both below the waterline and on the mud above it.
function rush(b,r,x,y,z,h) {
  for(let i=0;i<10;i++) {
    const a=i*2.4,l=h*(.35+r()*.54),w=.12+r()*.35;
    b.part('pole',x+w*cos(a),y+l*.36,z-w*sin(a),.048,l,.024,
      [0x89933b,0x525f28,0xc0af4f,0x708738][i%4],-.15-r()*.46,a);
  }
  for(let i=0;i<3;i++) {
    const u=x+r()*.44-.22,v=z+r()*.44-.22,l=h*(.79+r()*.3);
    b.part('pole',u,y+l*.46,v,.018,l*1.22,.018,0x808338);
    b.part('pole',u,y+l*.93,v,.052,.284,.052,0x652e18);
    b.part('pole',u,y+l*1.07+.06,v,.013,.15,.013,0xdfbe75);
  }
}

function lake(site,r) {
  const b=builder(site),{box,part}=b;
  const plank=()=>[0xab764f,0x926244,0x997553,0x865736][Math.floor(4*r())];
  for(let k=0;k<72;k++) {
    const z=188+k*.4;
    box(0,-.18,z,3.81,.18,.391,plank());
    for(const s of [-1,1]) {
      box(s*1.55,-.089,z,.052,.012,.052,iron);
      box(s*(.7+r()),-.089,z+r()*.2,.35+r()*.72,.005,.013,0x775035);
    }
  }
  for(const s of [-1,1]) {
    const x=s*1.78;
    solid(site,x,202,.22,28.3,1.13);
    box(x,-.36,202,.27,.27,28.4,chestnut);
    box(x,.05,202,.15,.17,28.4,oak);
    for(let k=0;k<=7;k++){
      const z=188+4*k;
      part('disc',x,-.83,z,.146,3.66,.146,plank());
      part('disc',x,1,z,.119,.012,.119,honey);
      for(let j=0;j<5;j++)part('disc',x,.71+.042*j,z,.167,.038,.167,j%2?0xc79a64:0xe1bc80);
      if(k===7)continue;
      // Paired catenaries, spliced around each pile.
      for(let i=0;i<12;i++)for(const level of [.83,.55]) {
        const f=(i+.5)/12;
        box(x,level-f*(1-f)*.86,z+4*f,.041,.043,.35,0xe5bf85,0,0,(1-2*f)*.215);
      }
    }
  }
  // An old clinker dinghy tied up at the outside post.
  const boat=new T.Group();site.add(boat);
  const hull=builder(boat);
  for(let i=-12;i<=12;i++) {
    const z=i*.18,w=.83-.0049*i*i;
    hull.box(0,-.91,z,w*2,.15,.184,chestnut);
    for(const s of [-1,1])for(let j=0;j<4;j++)
      hull.box(s*(w+.027*j),-.89+j*.094+.00065*i*i,z,.08,.112,.207,j===3?cream:0x33655e,0,-s*i*.054);
    if(i%7===0)hull.box(0,-.64,z,w*2,.067,.32,honey);
  }
  hull.finish(true);boat.position.set(3.07,0,194);
  for(let i=0;i<3200;i++) {
    const a=r()*PI*2,d=.86+r()*.26;
    const x=302*d*cos(a),z=232*d*sin(a),u=x-96,v=z-1240;
    if(wear(u,v)<2 || Math.abs(bank(u,v))>2.6 || Math.abs(x)<3)continue;
    rush(b,r,x,ground(u,v),z,1.25+r()*1.3);
  }
  // Follow the actual undulating edge at the landing, with a channel left
  // open around the posts. Lily pads, iris flowers and rounded gravel.
  for(let i=0;i<850;i++) {
    const x=(i%2?1:-1)*(2.5+r()**2*40),z=198+r()*29;
    const d=bank(x-96,z-1240),y=ground(x-96,z-1240);
    if(wear(x-96,z-1240)<2 || d>4)continue;
    if(d>-2.2) {
      const k=.08+r()*.37;
      part('rock',x,y,z,k,k*.55,k*.91,i%2?0x82776a:0x605f52,r()*.42,r()*6);
      if(i%3===0)rush(b,r,x,y,z,1.1+r()*1.35);
    } else if(d>-8 && i%3 && Math.sin(x*1.1+z*.54)>.15) {
      part('disc',x,-.98,z,.19,.024,.16,0x496930);
      if(i%7===1)for(let j=0;j<8;j++)part('sphere',x+.065*cos(j*2.4),-.929,z+.065*sin(j*2.4),.041,.056,.084,0xffeada,.3,j*2.4);
    }
  }
  const fish=herons(site);
  const flock=new T.Group();site.add(flock);
  const ducks=builder(flock);
  for(const [x,z] of [[-6,204],[-4.2,202],[-6.5,201],[5,197],[6,198]]) {
    ducks.part('sphere',x,-.92,z,.367,.153,.21,0x997455);
    ducks.part('sphere',x+.07,-.823,z,.295,.115,.188,0x635c52);
    ducks.part('disc',x-.23,-.778,z,.108,.109,.108,cream);
    ducks.part('sphere',x-.25,-.636,z,.158,.171,.154,0x175447);
    ducks.box(x-.45,-.659,z,.18,.048,.131,0xffb43c);
    for(const s of [-1,1])ducks.part('sphere',x-.31,-.602,z+s*.134,.027,.027,.027,iron);
  }
  ducks.finish();b.finish(true);
  const seeds=[];
  for(let i=0;i<430;i++) {
    const a=i*2.4,d=.66+r()*.28;
    seeds.push([d*302*cos(a),.1+r()*1.7,d*232*sin(a),10+r()*19,1.3+r()*3,r()*6]);
  }
  const fog=motes(site,seeds,'p.x+=sin(k+t*.074)*9.;opacity*=.65+.32*cos(k+t*.12);','f*f');
  return (t,now,x,z)=>{
    fish(t,x,z);
    fog(t,.32*ramp(.204,.258,now.t)*ramp(.342,.272,now.t),now.horizonSun);
    flock.position.set(.93*sin(t*.18),.021*sin(t*3),.69*cos(t*.27));
    boat.position.y=.033*sin(t*1.67);boat.rotation.z=.032*cos(t*1.23);
  };
}

function creek(site,r) {
  const b=builder(site),{part}=b;
  const cross=site.position.x!==920 && site.position.z>-710;
  for(const side of [-1,1])for(let i=0;i<320;i++) {
    const a=r()*29-14.5,d=side*(3.9+r()**1.6*16);
    const x=cross?d:a,z=cross?a:d,u=x+site.position.x,v=z+site.position.z;
    const y=ground(u,v),k=.09+r()**3*.64;
    if(y<-1.49 || bank(u,v)>3)continue;
    const rock=part('rock',x,y,z,k*1.27,k*.61,k,[0x63594b,0x8a806d,0x948c7d][i%3],r()*.42,r()*6);
    if(k>.5)rockContact(site,rock);
    if(y>-.99 && i%5===1)rush(b,r,x,y,z,1+r()*.81);
    if(y<-1 && k>.4)for(let j=0;j<8;j++)
      part('rock',x+k*sin(j),-.98,z+.71*k*cos(j),.12,.038,.057,0xdbf3eb,0,j);
  }
  for(const s of [-1,1]) {
    const x=s*13,z=s*10,y=ground(site.position.x+x,site.position.z+z);
    solid(site,x,z,1,1);
    part('pole',x,y+2.3,z,.65,4.8,.61,0x604331);
    for(let k=0;k<11;k++) {
      const a=k*2.4;
      part('pole',x+1.4*cos(a),y+4,z-1.4*sin(a),.24,3.9,.24,0x5a4836,-.88,a);
      for(let j=0;j<10;j++){
        const u=x+3*cos(a)+r()*2-1,v=z-3*sin(a)+r()*2-1,h=2+r()*3;
        part('rock',u,y+5.25,v,1,.85,1,j%2?0x80993a:0x69793b,0,j);
        for(let l=0;l<4;l++)part('pole',u+r()*.82,y+5.28-h*.5,v+r()*.63,.079,h,.047,l%2?0x819635:0x628335,.12*sin(j));
      }
    }
  }
  b.finish(true);
}
function hidden(site,r) {
  const {part,finish}=builder(site);
  for(let i=0;i<180;i++) {
    const a=i*2.4,d=93+r()*48,x=d*cos(a),z=d*sin(a);
    if(Math.abs(x)<14 && z>0)continue;
    const s=1+r()*2;
    part('rock',x,ground(x+480,z-2330),z,s,2+r()*4,s,r()>.5?0x747a62:0x717457,r(),a);
    solid(site,x,z,1.57*s,1.57*s);
  }
  // An ancient flowering crabapple. Roots radiate from the split trunk.
  const x=-6,z=-12,y=ground(480+x,z-2330);
  solid(site,x,z,1.55,1.55);
  part('pole',x,y+1.64,z,.87,4.06,.74,0x645342,.17);
  for(let i=0;i<11;i++){
    const a=i*2.4,h=2.6+r()*2.4,d=2.6+r()*3;
    const u=x-.34+d*cos(a),v=z-d*sin(a);
    part('pole',x+cos(a),y+.12,z-sin(a),.28,2.4,.32,0x5c4c38,-1.78,a);
    part('pole',x-.34+.5*d*cos(a),y+2.12+.5*h,z-.5*d*sin(a),.32,Math.hypot(h,d)+.52,.33,0x685342,-Math.atan2(d,h),a);
    for(let j=0;j<134;j++) {
      const b=j*2.4,l=r()**.61*2.82;
      part('rock',u+l*cos(b),y+h+3-l*.42+r()*.83,v+l*sin(b),.52,.43,.53,
        [0xf0c8ba,0xeea598,0xffe1d9,0xffeee1,0xa96368][j%5],r(),b);
    }
  }
  const sparks=[],petals=[];
  for(let i=0;i<1100;i++) {
    const a=i*2.4,d=1+r()**1.5*83,u=d*cos(a),v=d*sin(a),h=ground(480+u,v-2330);
    sparks.push([u,h+.43+r()*2.5,v,.088,.088,i*.37]);
    if(i<430)petals.push([x+r()*18-9,y,v*.11+z,.059,.036,i*.048]);
    if(i<190)for(let j=0;j<6;j++)part('pole',u+.17*cos(j),h+.16,v-.17*sin(j),.072,.52,.033,0x87973b,-.92,j);
  }
  finish(true);
  const drift=motes(site,petals,'p.y+=7.*fract(k-t*.085);p.x+=sin(t+k)*1.6;p.z+=1.3*cos(t*.74+k);','f');
  const fireflies=motes(site,sparks,`
    p.x+=1.2*sin(t*.59+k);p.y+=.37*sin(t*1.18+k);
    opacity*=pow(.5+.5*sin(t*2.+k*5.),3.);
  `,'f*f',true);
  return (t,now)=>{
    drift(t,.93*now.day,0xffc6af);
    fireflies(t,(1.-ramp(.72,.94,now.day))*.68+.49*now.golden,0xffdc69);
  };
}

function meadow(site,r) {
  const wings=[];
  for(let i=0;i<290;i++) {
    const a=i*2.4,d=r()**1.4*54,x=d*cos(a),z=d*sin(a);
    wings.push([x,ground(x+site.position.x,z+site.position.z)+.86,z,.083,.071,r()*128]);
  }
  const flight=motes(site,wings,`
    p.x+=sin(k+t)*.8;p.z+=cos(k+t*.65);p.y+=sin(t*2.78+k)*.29;
    scale.x*=.3+.7*abs(sin(t*16.+k));
  `,'f*smoothstep(0.,.45,abs(q.x))');
  return (t,now)=>flight(t,now.day,0xffc042);
}

// Beyond the last painted arrow on Granite Ridge. The crew's missing hard
// hat is still up here, but something else is using it now.
function ridge(site,r) {
  const {box,part,finish}=builder(site);
  const at=(x,z)=>ground(site.position.x+x,site.position.z+z);
  for(const [x,z] of [[-13,15],[6,23],[25,19],[42,14],[60,12]]) {
    const y=at(x,z);
    for(let i=0;i<5;i++){
      const a=.71-.102*i;
      part('rock',x+.12*sin(i*4),y+.13+i*.29,z,a,.23,a*.9,
        [0x685b4d,0x978876,0x726d67,0xc5ac85,0xe6cd99][i],.045,r()*6);
    }
    solid(site,x,z,1.1,1.07,1.45);
  }
  const x=69,z=17,y=at(x,z);
  solid(site,x,z,1.18,1.13,1.48);
  part('rock',x,y+.31,z,.89,.91,.8,0x695e53);
  part('rock',x,y+.98,z,.71,.29,.59,0x968678);
  const h=y+1.19;
  const shell=new T.MeshLambertMaterial({color:0xffb609,side:T.DoubleSide});
  const bowl=new T.SphereGeometry(.257,24,10,0,2*PI,PI/2,PI/2);
  const m=new T.Mesh(bowl,shell);
  m.scale.set(1.11,.89,1);
  m.position.set(x,h+.21,z);site.add(m);
  (site.userData.owned??=[]).push(bowl,shell);
  part('disc',x-.045,h+.222,z,.376,.029,.304,0xffbe1b);
  // Four letters in black marker, upside down on the near lip.
  const cv=document.createElement('canvas');
  cv.width=256;cv.height=96;
  const g=cv.getContext('2d');
  g.fillStyle='#efd798';g.fillRect(0,0,256,96);
  g.font='bold 78px monospace';g.fillStyle='#33281c';g.fillText('DALE',32,74);
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  const label=new T.Mesh(new T.PlaneGeometry(.19,.069),new T.MeshLambertMaterial({map}));
  label.position.set(x,h+.15,z+.25);
  label.rotation.set(.31,0,PI+.055);
  site.add(label);site.userData.owned.push(label.geometry,label.material,map);
  for(let i=0;i<94;i++) {
    const a=i*2.4,d=.167+.072*r();
    box(x+d*cos(a),h+.24+r()*.077,z+d*sin(a),.12+r()*.145,.017,.016,
      [oak,honey,cream,chestnut][i%4],r()*.42-.21,PI/2-a);
  }
  for(let i=0;i<3;i++) {
    const a=i*2*PI/3;
    part('sphere',x+.073*cos(a),h+.29,z+.073*sin(a),.057,.076,.057,0x80c9c8,.32,a);
  }
  finish(true);
  const perch=new T.Group();site.add(perch);
  const bird=builder(perch);
  bird.part('sphere',0,0,0,.158,.109,.092,0x4e473d,.27);
  bird.part('sphere',.047,-.021,0,.114,.092,.089,0xc56630,.31);
  bird.part('sphere',.106,.102,0,.082,.083,.078,0x39332d);
  bird.part('pole',.211,.092,0,.014,.104,.021,0xe9a128,-1.72);
  for(const s of [-1,1]) {
    bird.part('sphere',-.046,.019,s*.067,.122,.071,.035,0x635d55,.29);
    bird.part('sphere',.141,.112,s*.065,.013,.013,.013,0xe3cb9e);
    bird.part('sphere',.144,.112,s*.07,.01,.01,.01,0x141311);
    bird.box(-.19,-.034,s*.026,.18,.022,.052,0x453d34,.18);
    bird.box(0,-.126,s*.036,.013,.083,.014,0x472e1b);
  }
  bird.finish(true);
  const wings=[-1,1].map(side=>{
    const hinge=new T.Group(),wing=builder(hinge);
    hinge.position.set(0,.06,side*.061);
    perch.add(hinge);
    wing.part('sphere',-.06,0,side*.13,.108,.025,.17,0x4a413b);
    wing.part('sphere',-.105,0,side*.29,.082,.016,.144,0x36312c);
    wing.finish();
    return hinge;
  });
  let still=0,prev=0,lastX,lastZ,k=0;
  return (t,now,u,v)=>{
    const dt=Math.min(.1,Math.max(0,t-prev));
    const watching=Math.hypot(u-x-site.position.x,v-z-site.position.z)<12;
    if(watching && Math.hypot(u-lastX,v-lastZ)<.004 && now.day>.25)still+=dt;
    else still=0;
    lastX=u;lastZ=v;prev=t;
    k=T.MathUtils.clamp(k+(still>2?dt:-dt*2),0,1);
    perch.visible=k>0;
    for(const [i,wing] of wings.entries()) {
      wing.visible=k<1;
      wing.rotation.x=(i?1:-1)*sin(57*t);
    }
    perch.position.set(x-.37-5*(1-k),h+.41+7*(1-k)**2+.017*sin(t*9),z-2*(1-k));
    perch.rotation.y=k<1 && still<=2?PI:.42*sin(t*3);
  };
}
