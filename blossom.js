// The old crabapple in the hollow, and the tall grass round it. One tree, seen from right underneath, so it is modelled
// for itself: a trunk that forks three times, flower clusters on small cards along the twigs, and its fallen petals.
import * as T from 'three';
import {petal,through} from './scenery.js';
import {veil} from './trees.js';

const {PI,sin,cos,sqrt,abs,max,min}=Math,TAU=2*PI,V=(x,y,z)=>new T.Vector3(x,y,z);

// Drawn once: two flower clusters side by side. The second is looser, with young leaves; one loose petal sits in its corner.
function* flowers(r) {
  const cv=document.createElement('canvas');cv.width=1024;cv.height=512;
  const g=cv.getContext('2d',{willReadFrequently:true});      // read back below
  const petalAt=(len,wide)=>{g.beginPath();g.moveTo(0,0);g.bezierCurveTo(len*.35,-wide,len*.95,-wide,len,-wide*.16);g.quadraticCurveTo(len*.93,0,len,wide*.16);g.bezierCurveTo(len*.95,wide,len*.35,wide,0,0);g.fill();};
  function flower(x,y,R,deep) {
    g.save();g.translate(x,y);g.rotate(r()*TAU);g.scale(1,.72+.28*r());
    for(let k=0;k<5;k++) {
      g.save();g.rotate(k*TAU/5+(r()-.5)*.16);
      const c=g.createRadialGradient(0,0,R*.1,0,0,R),l=r()*5;
      c.addColorStop(0,`hsl(338 72% ${70-deep*12}%)`);c.addColorStop(.45,`hsl(343 82% ${90-deep*13-l}%)`);c.addColorStop(1,`hsl(346 88% ${95-deep*15-l}%)`);
      g.fillStyle=c;petalAt(R,R*.50);g.restore();
    }
    for(let k=0;k<9;k++){const a=k*TAU/9,d=R*(.17+.10*r());g.fillStyle='#d9a63c';g.beginPath();g.arc(d*cos(a),d*sin(a),R*.045,0,TAU);g.fill();}
    g.fillStyle='#b9c46a';g.beginPath();g.arc(0,0,R*.075,0,TAU);g.fill();
    g.restore();
  }
  for(const [ox,count,leaves] of [[0,46,5],[512,27,15]]) {
    const spot=k=>{const a=r()*TAU,d=k*sqrt(r());return [ox+256+d*cos(a),256+d*sin(a)];};
    for(let i=0;i<leaves;i++) {
      const [x,y]=spot(190),len=54+30*r();g.save();g.translate(x,y);g.rotate(r()*TAU);
      g.fillStyle=`hsl(${78+22*r()} 46% ${33+13*r()}%)`;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.5,-len*.36,len,0);g.quadraticCurveTo(len*.5,len*.36,0,0);g.fill();g.restore();
    }
    for(let i=0;i<14;i++){const [x,y]=spot(208);g.fillStyle=`hsl(341 68% ${55+13*r()}%)`;g.beginPath();g.ellipse(x,y,12,9,r()*3,0,TAU);g.fill();}      // buds are deeper than the open flower
    for(let i=0;i<count;i++){const k=i/count,[x,y]=spot(198*(1-.35*k));flower(x,y,40+15*r(),max(0,.9-1.5*k));if(i%6===0)yield;}
  }
  g.clearRect(960,448,64,64);g.save();g.translate(966,480);g.fillStyle='#fbdce4';petalAt(52,27);g.restore();
  // Carry the pink out under the clear edge, so the small versions of the picture don't grey the outline.
  const im=g.getImageData(0,0,1024,512),d=im.data;for(let i=0;i<d.length;i+=4)if(d[i+3]<8){d[i]=240;d[i+1]=190;d[i+2]=204;}g.putImageData(im,0,0);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

export class Shape {
  constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[];}
  corner(p,n,c,u){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(...c);this.u.push(...u);return this.p.length/3-1;}
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d);}
  geometry() {
    const g=new T.BufferGeometry();g.setIndex(this.i);
    for(const [k,a,s] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.u,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
    g.computeBoundingSphere();return g;
  }
}
// A limb through some points, round and tapering; `u` is the way round and the way along, for the bark.
export function limb(m,points,r0,r1,sides,flare=0) {
  const path=new T.CatmullRomCurve3(points),steps=points.length*3,length=path.getLength(),frames=path.computeFrenetFrames(steps);
  let last;
  for(let j=0;j<=steps;j++) {
    const t=j/steps,at=path.getPointAt(t),ring=[];
    for(let i=0;i<=sides;i++) {
      const a=TAU*i/sides,out=frames.normals[j].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[j],sin(a));
      const swell=1+flare*(1-t)**5*(1+.45*sin(a*5+1)),R=(r0+(r1-r0)*t**.8)*swell*(1+.07*sin(a*3+t*9)),l=.72+.35*t;
      ring.push(m.corner(at.clone().addScaledVector(out,R),out,[l,l,l],[i/sides*7,t*length]));
    }
    if(last)for(let i=0;i<sides;i++)m.quad(last[i],last[i+1],ring[i+1],ring[i]);
    last=ring;
  }
}

export const haze='gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.69,.77,.84),.7*smoothstep(30.,375.,vFogDepth));';
export function bark(color=0xa58a72,strips=1) {      // strips: how many times narrower the plates are
  const m=new T.MeshLambertMaterial({color,vertexColors:true});
  m.customProgramCacheKey=()=>'crabapple bark'+strips;
  m.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec2 turn;varying float sky;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n turn=uv*vec2('+strips.toFixed(1)+',1.);sky=normal.y;');
    sh.fragmentShader='varying vec2 turn;varying float sky;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float strip=floor(turn.x),edge=abs(fract(turn.x+.12*sin(turn.y*5.))-.5)*2.;
      float plate=fract(sin(strip*12.99+floor(turn.y*2.6+fract(strip*.618)*7.)*78.23)*43758.5);
      diffuseColor.rgb*=(.72+.60*plate)*(1.-.5*smoothstep(.70,.98,edge));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.22,.05),.75*smoothstep(.25,.8,sky+.5*plate-.25));   // moss on top`).replace('#include <fog_fragment>',haze);
  };
  return m;
}
function bloom(map,base) {              // base: a height just under the crown; nothing below it sways
  const m=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.42,side:T.DoubleSide,alphaToCoverage:true});m.shadowSide=T.DoubleSide;
  m.customProgramCacheKey=()=>'crabapple bloom';
  m.onBeforeCompile=sh=>{
    sh.uniforms.breeze=through.clock;sh.uniforms.focus=through.focus;
    sh.vertexShader='uniform vec2 focus;uniform float breeze;varying float open;\n'+through.glsl+sh.vertexShader.replace('#include <project_vertex>',`
      vec3 at=(modelMatrix*vec4(transformed,1.)).xyz; float up=max(0.,position.y-${base.toFixed(2)});
      transformed.x+=.006*up*sin(breeze*.9+at.z*.12)+.035*min(1.,up)*sin(breeze*2.3+dot(at,vec3(.9,1.3,1.1)));
      transformed.y+=.028*min(1.,up)*sin(breeze*1.9+dot(at,vec3(1.2,.7,.9)));
      // Only what hangs between the rider and the lens thins out.
      open=min(max(clearView(at.xz,1.5),smoothstep(2.,5.,at.y-cameraPosition.y)),smoothstep(1.5,4.5,distance(at,cameraPosition)));
      if(up<=0.)open=1.;
      #include <project_vertex>`);
    sh.fragmentShader='varying float open;\n'+veil+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(open<.02)discard;`).replace('#include <opaque_fragment>','diffuseColor.a*=veil(open);\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        // Petals are thin: the shaded side still takes some sun, and the crown glows when the sun is behind it.
        vec3 sun=directionalLights[0].direction; float behind=max(0.,dot(sun,-geometryViewDir));
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*(.30*(1.-max(0.,dot(normal,sun)))+.9*behind*behind*behind);
      #endif`).replace('#include <fog_fragment>',haze);
  };
  return m;
}

// Made a few milliseconds at a time while the rider is still far off, and kept for the next visit.
// x,y,z: the foot, in the site's frame. at(x,z): the ground's height there. Call what it returns once a frame until it is true.
let kept,job;
export function crabapple(site,x,y,z,at) {
  let put=false;
  return ()=>{
    if(put)return true;
    if(!kept) {
      job??=make(x,y,z,at);
      const from=performance.now();let step;
      do step=job.next(); while(!step.done && performance.now()-from<2.5);
      if(!step.done)return false;
      kept=step.value;job=null;
    }
    put=true;
    const show=()=>{for(const o of kept)site.add(o);},warm=site.parent?.userData.warm;
    if(warm && !kept.warm){kept.warm=true;warm(kept).then(show,show);}else show();
    return true;
  };
}
function* make(x,y,z,at) {
  let seed=937;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const wood=new Shape(),leaf=new Shape(),tips=[],foot=V(x,y-.25,z),spread=(k)=>(r()-.5)*k;
  const fork=V(x+.18,y+1.75,z-.1);
  limb(wood,[foot,V(x-.10,y+.55,z+.05),V(x+.12,y+1.2,z-.08),fork],.62,.44,14,.75);
  for(let i=0;i<6;i++) {                                  // roots that run out along the ground
    const a=i*TAU/6+spread(.5),d=1.5+r()*1.1,p=k=>V(x+cos(a+k*.2)*d*k,0,z+sin(a+k*.2)*d*k),A=p(.22),B=p(.6),C=p(1);
    A.y=y+.30;B.y=at(B.x,B.z)+.07;C.y=at(C.x,C.z)-.12;limb(wood,[A,B,C],.2,.05,6);
  }
  yield;
  function* grow(from,dir,len,R,depth) {
    const side=V(spread(1),spread(.5),spread(1)).multiplyScalar(len*.22),mid=from.clone().addScaledVector(dir,len*.5).add(side),end=from.clone().addScaledVector(dir,len);
    end.y+=len*.06;
    limb(wood,[from,mid,end],R,R*.58,depth?8-depth*2:9);
    yield;
    if(depth>=1)tips.push([mid.clone().lerp(end,.35),.72]);
    if(depth===2){tips.push([end,1]);return;}
    const n=depth?3:3,turn=r()*TAU;
    for(let k=0;k<n;k++) {
      const a=turn+k*TAU/n+spread(.7),d=dir.clone().multiplyScalar(.95).add(V(cos(a)*.78,.12+spread(.42),sin(a)*.78));
      d.y=max(d.y*.82,-.05);yield* grow(end,d.normalize(),len*(.70+.16*r()),R*.56,depth+1);
    }
  }
  for(let i=0;i<5;i++) {
    const a=i*TAU/5+spread(.5),lift=i===4?1.5:.62+.35*r();
    yield* grow(fork.clone().add(V(cos(a)*.12,-.15,sin(a)*.12)),V(cos(a),lift,sin(a)).normalize(),2.5+.5*r(),.25,0);
  }
  const lowest=min(...tips.map(t=>t[0].y)),highest=max(...tips.map(t=>t[0].y)),heart=V(x,lowest+.2,z);
  const e=V(),f=V(),A=V(),B=V();
  function card(p,n,face,size,tone,cell) {
    e.set(0,1,0);if(abs(face.y)>.9)e.set(1,0,0);e.crossVectors(face,e).normalize();f.crossVectors(face,e);
    const t=r()*TAU;A.copy(e).multiplyScalar(cos(t)*size).addScaledVector(f,sin(t)*size);B.copy(f).multiplyScalar(cos(t)*size).addScaledVector(e,-sin(t)*size);
    const [u0,v0,u1,v1]=cell,c=(a,b,u,v)=>leaf.corner(p.clone().addScaledVector(A,a).addScaledVector(B,b),n,tone,[u,v]);
    leaf.quad(c(-1,-1,u0,v0),c(1,-1,u1,v0),c(1,1,u1,v1),c(-1,1,u0,v1));
  }
  for(const [tip,k] of tips){yield;for(let i=0;i<17;i++) {
    const v=1-2*(i+.5)/17,q=sqrt(1-v*v),a=i*2.39996+tip.x,d=V(q*cos(a),v,q*sin(a)),p=tip.clone().addScaledVector(d,k*(.62+.35*r()));p.y-=.1*k;
    const n=p.clone().sub(heart).multiplyScalar(.22).add(d.clone().multiplyScalar(.75)).setY(d.y*.75+(p.y-heart.y)*.22+.15).normalize();
    const face=d.clone().add(V(spread(1.2),spread(1.2),spread(1.2))).normalize(),h=(p.y-lowest)/(highest-lowest+1);
    const l=min(1.12,max(.5,.66+.30*h+.22*d.y+.08*spread(1))),loose=r()<.33;
    card(p,n,face,(.36+.17*r())*(.8+.2*k),[l,l*(.93+.05*h),l*(.96+.03*h)],loose?[.5,0,1,1]:[0,0,.5,1]);
  }}
  for(let i=0;i<1500;i++) {if(i%100===0)yield;                           // what has come down already, thickest near the trunk
    const a=r()*TAU,d=.7+7.4*r()**.72,u=x+d*cos(a),v=z+d*sin(a),l=.82+.3*r();
    card(V(u,at(u,v)+.035+.10*r(),v),V(0,1,0),V(spread(.8),1,spread(.8)).normalize(),.032+.02*r(),[l,l*.80,l*.86],[.9375,0,1,.125]);
  }
  const map=yield* flowers(r),wear=bark(),flower=bloom(map,y+1.2);yield;
  const meshes=[];
  for(const [shape,m] of [[wood,wear],[leaf,flower]]) {
    const o=new T.Mesh(shape.geometry(),m);o.castShadow=true;o.receiveShadow=m===wear;o.layers.enable(1);meshes.push(o);yield;
  }
  return meshes;
}

// A clump of tall grass gone to seed. It wears the flowers' material, so it bows with the same gusts.
let clump;
export function tallGrass(site,spots) {
  if(!clump) {
    const pos=[],nor=[],col=[],part=[];
    const tri=(kind,n,...c)=>{for(const [p,l] of c){pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);col.push(l,l,l);part.push(kind);}};
    for(let i=0;i<17;i++) {
      const a=i*2.39996,d=V(cos(a),0,sin(a)),w=V(-d.z,0,d.x),seed=i%6===1,h=seed?.82+.05*(i%3):.5+.32*((i*7)%5)/4,lean=(seed?.16:.30)+.05*(i%3),R=.012*i;
      const on=t=>V(d.x*(R+lean*t*t),h*t*(1-(seed?0:.22)*t*t),d.z*(R+lean*t*t)),n=V(d.x*.3,1,d.z*.3).normalize(),wide=t=>w.clone().multiplyScalar((seed?.0085:.017)*(1-t*(seed?.4:.75)));
      for(let k=0;k<3;k++) {
        const t=k/3,u=(k+1)/3,p=on(t),q=on(u),s=wide(t),e=wide(u),l=.55+.75*t,m=.55+.75*u;
        tri(seed&&k?1:0,n,[p.clone().sub(s),l],[p.clone().add(s),l],[q.clone().add(e),m]);if(k<2||seed)tri(seed&&k?1:0,n,[p.clone().sub(s),l],[q.clone().add(e),m],[q.clone().sub(e),m]);
      }
      if(seed)for(let k=0;k<5;k++) {
        const c=on(.84+.035*k),s=(k%2?w:d).clone().multiplyScalar(.013*(1-k*.13));
        tri(1,n,[c.clone().sub(s),.6],[c.clone().add(s),.6],[on(.91+.035*k),1.05]);
      }
    }
    clump=new T.BufferGeometry();
    for(const [k,a,s] of [['position',pos,3],['normal',nor,3],['color',col,3],['part',part,1]])clump.setAttribute(k,new T.Float32BufferAttribute(a,s));
  }
  const mesh=new T.InstancedMesh(clump,petal,spots.length),o=new T.Object3D(),tint=new T.Color();
  spots.forEach(([x,y,z,s,turn],i)=>{o.position.set(x,y-.02,z);o.rotation.y=turn;o.scale.setScalar(s);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,tint.set(i%3?0xa8925a:0x9a7a68));});
  mesh.receiveShadow=true;site.add(mesh);
}
