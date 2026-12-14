import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {builder} from './scenery.js';
import {solid,release,ground,bank,passage,places,trailDistance} from './valley.js';

const {sin,cos,PI}=Math;
const iron=0x393631,honey=0xbc8550,chestnut=0x774126,oak=0x925a36,cream=0xf7d697,slate=0x354748;

export function storm(fixtures,random) {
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
      box(x-side*span*.5*cos(tilt),y-side*span*.5*sin(tilt),-35.94,span,.14,.083,oak,tilt);
      for(let k=-4;k<=4;k++) {
        const length=r()*.31;
        box(x-side*(span+length*.35)*cos(tilt),y-side*(span+length*.35)*sin(tilt)+.014*k,
          -35.94,length+.08,.015,.079,k%2?honey:0xd1a364,tilt+r()*.11);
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
  // Three twisted strands and loose fibres on the ragged end. Merge once.
  const points=[[.84,.58,-36.09],[.87,1.18,-36.06],[.94,1.31,-35.96],[1,1.24,-35.84],
    [1,1.14,-35.97],[.96,1.24,-36.04],[1.03,1.31,-35.94],[1.1,1.22,-35.84],
    [1.06,1.09,-35.8],[.9,.9,-35.72],[1.06,.7,-35.68],[1.3,.88,-35.73],
    [1.18,1.09,-35.82],[1.02,1.08,-35.74],[1.1,.81,-35.59],[1.17,.48,-35.57]];
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const fibres=[],frame=curve.computeFrenetFrames(240,false);
  function strand(pts,radius,c) {
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length*2,radius,6,false);
    const a=new Float32Array(g.attributes.position.count*3),tint=new T.Color(c);
    for(let i=0;i<a.length;i+=3)tint.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));fibres.push(g);
  }
  for(let j=0;j<3;j++) {
    const pts=[];
    for(let i=0;i<=240;i++){
      const a=i*.91+j*2.094;
      pts.push(curve.getPointAt(i/240).addScaledVector(frame.normals[i],.015*sin(a)).addScaledVector(frame.binormals[i],.015*cos(a)));
    }
    strand(pts,.019,[0xff3720,0xb3100d,0xe91c0c][j]);
    for(let k=0;k<11;k++) {
      const p=pts.at(-1),loose=[p];
      for(let a=1;a<=5;a++)loose.push(p.clone().add(new T.Vector3((r()-.25)*a*.025,-a*(.019+r()*.02),(r()-.5)*a*.028)));
      strand(loose,.0045,k%4?0xde1e12:0xff7842);
    }
  }
  const rope=new T.Mesh(mergeGeometries(fibres),new T.MeshStandardMaterial({vertexColors:true,roughness:.87}));
  rope.castShadow=true;fixtures.add(rope);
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
    if(y<3 && x===-10)continue;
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
  for(let i=0;i<12;i++)box(-11.02+.185*i,1.45,-9.74,.176,2.94,.19,wood());
  for(const x of [-11.2,-8.8])box(x,1.45,-9.61,.22,3.1,.27,chestnut);
  box(-10,3,-9.6,2.87,.29,.39,chestnut);
  for(const y of [.54,2.46])box(-10,y,-9.58,2.22,.13,.1,iron);
  box(-10,1.48,-9.56,2.65,.14,.11,honey,.74);
  for(let k=0;k<5;k++)box(-10,.03-k*.18,-9.1+k*.43,3.2,.25,.53,stone());
  // Forged shoe above the loading door.
  for(let i=0;i<=20;i++) {
    const a=PI*.9*(i/10-1);
    box(-10+.3*sin(a),3.64-.32*cos(a),-9.57,.108,.073,.08,iron,a);
  }
  for(const x of [-11.5,-8.5]) {
    lit.box(x,2.52,-9.42,.29,.48,.31,0xffcc7e);
    for(const y of [2.22,2.8])box(x,y,-9.42,.43,.11,.44,iron);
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

export function landmarks(scene,random) {
  const sites=new Map();
  const build={mill,homestead,orchard,forest,lookout,lake,creek,falls,hidden};
  let now;
  function update(x,z,t) {
    for(const [name,make] of Object.entries(build)) {
      const [u,v]=places[name],distance=Math.hypot(u-x,v-z);
      if(distance<430 && !sites.has(name)) {
        const group=new T.Group();group.position.set(u,0,v);
        const animate=make(group,random(937));scene.add(group);
        sites.set(name,{group,animate});
      }
      const site=sites.get(name);
      if(!site) continue;
      if(distance>460) {
        release(site.group);scene.remove(site.group);
        site.group.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
        site.group.userData.dispose?.();
        sites.delete(name);
      } else site.animate?.(t,now,x,z);
    }
  }
  return {update,time(palette){now=palette;}};
}

// The remaining sites establish scale, silhouettes and routes for the next art pass.
function homestead(site,r) {
  solid(site,-12,-8,9.35,7.5);
  solid(site,6,2,2.8,2.8,1.3);
  const {box,part,finish}=builder(site);
  const y=ground(-916,-620);
  for(let i=0;i<13;i++) {
    for(const s of [-1,1]) {
      box(-12,y+.23*i,-8+s*3.6,9.3,.21,.23,i%2?oak:chestnut,i>7?.12:0);
      box(-12+s*4.4,y+.23*i,-8,.25,.22,7.53,oak);
    }
  }
  for(let i=-7;i<=7;i++) if(i!==3)
    box(-12+i*.65,y+3.22,-8,.62,.2,8.7,i%3?slate:0x58655a,r()*.38,0,-.32+r()*.29);
  box(-13,y+1.12,-4.29,1.8,2.36,.13,0x241d16);
  for(let i=0;i<13;i++)box(-15,y+i*.39,-8,1.39,.4,1.43,0x867966);
  for(let i=0;i<10;i++) {
    const x=4+i*2;
    box(x,ground(-904+x,-623)+.62,-11,.17,1.4,.16,oak,r()*.22);
    if(i<9)box(x+1,ground(-903+x,-623)+.83,-11,2.13,.125,.09,honey);
  }
  for(let k=0;k<4;k++)for(let i=0;i<18;i++){
    const a=2*PI*i/18;
    box(6+1.25*cos(a),ground(-898,-610)+k*.32,2+1.25*sin(a),.43,.31,.46,0x948977,0,-a);
  }
  for(const s of [-1,1])box(6+s*1.2,ground(-898,-610)+1.34,2,.18,2.7,.18,oak);
  part('pole',6,ground(-898,-610)+2.56,2,.16,3.5,.16,chestnut,PI/2);
  for(let i=0;i<44;i++) {
    const x=6+r()*18,z=-6-r()*4;
    part('rock',x,ground(x-904,z-612),z,.55,.56,.44,0x627833);
  }
  box(-6,ground(-909,-608)+.45,4,2,.21,.25,0x844323,.34);
  part('disc',-5,ground(-909,-608)+.44,4,.44,.2,.44,0x744131,0,0,PI/2);
  finish(true);
}
function orchard(site) {
  solid(site,0,0,3.1,2,.94);
  const {box,finish}=builder(site),y=ground(757,-471);
  for(const s of [-1,1]) {
    for(const a of [-1,1])box(s*1,y+.34,a*.48,.15,1.04,.13,oak,0,0,-a*.66);
    box(0,y+.49,s*.88,3.1,.11,.36,honey);
    box(s,y+.38,0,.16,.19,2.06,chestnut);
  }
  for(let k=-2;k<=2;k++)box(0,y+.88,k*.196,3.1,.09,.187,honey);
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
    part('disc',x,y+.54,z,.34,.04,.34,honey);
  }
  finish(true);
}
function lookout(site,r) {
  for(let j=0;j<32;j++) {
    const a=PI*j/16;
    if(sin(a)<.94)solid(site,5*cos(a),5*sin(a),1.2,1.2);
  }
  const {box,part,finish}=builder(site),y=ground(-1040,-2360);
  for(let k=-7;k<18;k++)for(let j=0;j<32;j++) {
    const a=PI*2*(j+.5*(k%2))/32;
    if(k>10+4*sin(a*3)+1.7*cos(a*13) || k>=0 && k<6 && sin(a)>.96) continue;
    box(5*cos(a),y+k*.52,5*sin(a),1.16,.51,1.04,r()>.5?0x898677:0x9e9785,0,-a);
  }
  for(let j=0;j<55;j++) {
    const x=r()*21-10,z=r()*19-12;
    if(z>0 && Math.abs(x)<3)continue;
    part('rock',x,ground(x-1040,z-2360),z,.68,r()*.88,.69,0x7e7767,r(),r());
  }
  finish(true);
}
function lake(site,r) {
  const {box,part,finish}=builder(site);
  for(let k=0;k<72;k++)box(0,-.18,188+k*.4,3.81,.18,.391,k%2?oak:honey);
  for(let k=0;k<=7;k++)for(const s of [-1,1])
    box(s*1.79,-1.04,188+k*4,.16,3.52,.16,oak);
  for(let i=0;i<15000;i++) {
    const a=r()*PI*2,d=.82+r()*.4,x=302*d*cos(a),z=232*d*sin(a);
    const u=x-96,v=z-1240;
    if(Math.abs(bank(u,v))>2 || Math.abs(x)<2)continue;
    const y=ground(u,v);
    for(let k=0;k<5;k++) {
      const h=1+r()*1.6,w=x+r(),p=z+r();
      part('pole',w,y+h*.5,p,.043,h,.04,0x758033,r()*.17);
      if(k===0)part('pole',w,y+h,p,.083,.42,.08,0x763f21);
    }
  }
  finish(true);
}
function creek(site,r) {
  const {part,finish}=builder(site);
  for(const s of [-1,1])for(let k=0;k<15;k++) {
    const x=k*1.4-10,z=s*(6+r()*1.9);
    part('rock',x,-1.34,z,r()*.61+.21,.54,.5,0x8b8d85,r());
  }
  for(const s of [-1,1]) {
    const x=s*14,z=s*9,y=ground(920+x,-1210+z);
    part('pole',x,y+2.3,z,.65,4.8,.61,0x604331);
    for(let k=0;k<90;k++) {
      const a=k*2.4,d=r()*4.3,h=r()*4;
      part('rock',x+d*cos(a),y+5-h*.5,z+d*sin(a),1,h+1,.95,k%2?0x697d33:0x89a54c);
    }
  }
  finish(true);
}
function falls(site,r) {
  const {part,finish}=builder(site);
  for(let j=1;j<50;j++) {
    const z=-j*3.05,x=passage(z-2040)-480;
    const y=ground(x+480,z-2040);
    part('rock',x,y+10,z,12,4+r()*.71,6,0x5b5b54,0,r());
  }
  for(const s of [-1,1])for(let i=0;i<50;i++) {
    const x=5+s*(14+r()*42),z=-1+r()*4;
    part('rock',x,14+r()*8,z,4+r()*4,29+r()*19,4+r()*3,0x77766a,r()*.13,r()*2);
  }
  finish(true);
  const mat=new T.MeshLambertMaterial({transparent:true,opacity:.78,depthWrite:false});
  const flow={value:0};
  mat.onBeforeCompile=sh=>{
    sh.uniforms.flow=flow;
    sh.vertexShader='varying vec3 sheet;\n'+sh.vertexShader.replace('#include <project_vertex>', `
      sheet=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    sh.fragmentShader='varying vec3 sheet; uniform float flow;\n'+sh.fragmentShader.replace('#include <opaque_fragment>', `
      float band=sin(sheet.x*22.+sheet.z*7.+sin(sheet.y*.31+flow*3.));
      float streak=sin(sheet.y*1.32+flow*14.+sheet.x*4.+band);
      outgoingLight=mix(outgoingLight,vec3(.62,.83,.91)*max(.04,outgoingLight.g*1.6),.54+.25*streak);
      diffuseColor.a*=.77+.13*band+.1*streak;
      #include <opaque_fragment>`);
  };
  const water=builder(site,mat),spray=new T.Group();site.add(spray);
  const mist=builder(spray,mat);
  for(let i=0;i<46;i++) {
    const x=-6+r()*21,h=60+r()*14;
    water.part('pole',x,h/2,8+r()*2,.35+r()*.62,h+2,.46,i%3?0xc5e7f1:0x77bccc,0,0,-.024);
  }
  for(let i=0;i<125;i++)mist.part('rock',r()*24-7,r()*1.6,10+r()*4,.3+r(),1.1,.75,0xe4f3ff);
  water.finish();mist.finish();
  site.userData.dispose=()=>mat.dispose();
  return (t,now,x,z)=>{
    flow.value=t;
    mat.opacity=.78*Math.min(1,Math.max(0,Math.hypot(x-486,z+2034)/10-.21));
    spray.position.y=.65*sin(t*4.7);spray.position.x=sin(t*3);};
}
function hidden(site,r) {
  const {part,finish}=builder(site);
  for(let i=0;i<140;i++) {
    const a=i*2.4,d=95+r()*54,x=d*cos(a),z=d*sin(a);
    part('rock',x,ground(x+480,z-2330),z,2,3+r()*5,2,r()>.5?0x747a62:0x717457,r(),a);
  }
  finish(true);
}
