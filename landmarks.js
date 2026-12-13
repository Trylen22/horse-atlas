import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {builder} from './scenery.js';
import {ground,bank,passage,places,trailDistance} from './valley.js';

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
