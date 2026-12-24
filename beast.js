// Animals grown whole: one skin, one set of ribbon hair, bones, a coat painted by position in the shader, and feet that
// are put down and stay down. What they share is here; what each one is lives in its own file (cow.js, ewe.js, nanny.js).
// The bodies are made by tools/cow/ and kept as her right half, mirrored on arrival.
import {steady} from './steady.js';
import * as T from 'three';
import {thin,dress} from './thin.js';
import {ground} from './valley.js';

const {sin,cos,hypot,atan2,acos,min,max,PI,exp,abs,random}=Math,TAU=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const near=(a,b,rate,dt)=>mix(a,b,1-exp(-rate*dt)),wrap=a=>atan2(sin(a),cos(a)),frac=x=>x-Math.floor(x);
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

export {clamp,mix,ease,near,dice};
const num=x=>x.toFixed(5),v3=a=>`vec3(${a.map(num)})`,change=(s,pairs)=>{for(const [a,b] of pairs){if(!s.includes(a))throw new Error('no '+a);s=s.replace(a,()=>b);}return s;};
export {num,v3,change};

// ── shaders ──
export const NOISE=`
      float cloud(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/64.,0.).r;}
      float rough3(vec3 p){return cloud(p)*.55+cloud(p*2.1+5.3)*.29+cloud(p*4.3+1.9)*.16;}`;
// The coat. paint sets diffuseColor and tall, bareness, horn, wet and isEye, which the rest goes by.
export function skin(u,{key,look={},uniforms='',breath,paint,rough,bump,seen='.0042,.0007',open='1.'}) {
  const m=new T.MeshPhysicalMaterial({roughness:.5,anisotropy:.42,sheen:.3,sheenRoughness:.5,sheenColor:0xffffff,...look});
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=change(sh.vertexShader,[['#include <common>',`#include <common>
      attribute vec4 mask;varying vec3 vAt,vLie,vOut;varying vec4 vIs;uniform float uBreath;`],['#include <begin_vertex>',`#include <begin_vertex>
      vAt=position;vOut=normal;vLie=cross(normal,tangent.xyz);vIs=mask;
      { vec3 q=(position-${v3(breath.at)})/${v3(breath.size)};transformed+=normal*uBreath*exp(-dot(q,q)*1.5)*smoothstep(.03,.2,abs(position.z)); }`]]);
    sh.fragmentShader=change(sh.fragmentShader,[['#include <common>',`#include <common>
      varying vec3 vAt,vLie,vOut;varying vec4 vIs;
      uniform highp sampler3D uNoise;${uniforms}${NOISE}
      float tall,bareness,horn,wet,isEye,px;`],['#include <color_fragment>',paint],['#include <roughnessmap_fragment>',rough],['#include <normal_fragment_maps>',`
      if(isEye<.5){                                                          // hair stands up a little; a wet nose is pebbled
        float keep=smoothstep(${seen},px),bump=${bump};
        vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),R1=cross(Y,normal),R2=cross(normal,X);float D=dot(X,R1);
        normal=normalize(abs(D)*normal-keep*sign(D)*(dFdx(bump)*R1+dFdy(bump)*R2));
      }`],['#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      material.sheenColor=(diffuseColor.rgb*.45+.012)*(1.-max(max(horn,bareness),isEye));
      material.anisotropy*=1.-max(max(horn,bareness),isEye);material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy));`],['#include <aomap_fragment>',`
      {
        float open=vIs.y*${open};
        reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open*open;
        reflectedLight.directDiffuse*=mix(1.,smoothstep(0.,.7,open),.6);reflectedLight.directSpecular*=smoothstep(.15,.7,open);sheenSpecularIndirect*=open;
      }`]]);
  };
  return m;
}
// Hair that stands clear of the body, each ribbon always facing the eye.
export function ribbons(u,{key,look={},uniforms='',paint}) {
  const m=new T.MeshStandardMaterial({roughness:.62,side:T.DoubleSide,envMapIntensity:.6,...look});
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=change(sh.vertexShader,[['#include <common>',`#include <common>
      attribute vec4 rib;attribute float tone;varying vec4 vRib;varying float vTone;varying vec3 vWay;uniform vec3 uSway;uniform float uPixel;`],['#include <skinning_vertex>',`#include <skinning_vertex>
      vRib=rib;vTone=tone;if(tone>0.)transformed+=uSway*rib.z*rib.z*(.6+.8*rib.w);`],['#include <project_vertex>',`#include <project_vertex>
      { vec3 w=normalize(transformedNormal);vWay=w;vec2 d=normalize(vec2(-w.y,w.x)+1e-5);
        float wide=max(rib.y*(.7+.6*rib.w)*(1.-.8*rib.z*rib.z),-mvPosition.z*uPixel*.5);
        mvPosition.xy+=d*rib.x*wide;gl_Position=projectionMatrix*mvPosition; }`]]);
    sh.fragmentShader=change(sh.fragmentShader,[['#include <common>',`#include <common>
      varying vec4 vRib;varying float vTone;varying vec3 vWay;${uniforms}`],['#include <color_fragment>',paint],['#include <normal_fragment_maps>',`
      { vec3 w=normalize(vWay),V=normalize(vViewPosition);normal=normalize(normalize(V-w*dot(V,w))+(viewMatrix*vec4(0.,.75,0.,0.)).xyz); }`]]);
  };
  return m;
}
// Ribbons a millimetre or two wide. grow() lays one; pack() shuffles them, so drawing fewer thins them evenly.
// bones: a bone's name, or [bone numbers, their shares of 255].
export const unit=v=>{const l=hypot(...v)||1;return v.map(q=>q/l);};
export function brush(r) {
  const all=[];all.r=r;
  const grow=(from,dir,to,len,width,tone,bones,steps=6,turn=1,curl=.10)=>{
    const p=[...from],pts=[],h=len/steps,w1=r()*TAU,w2=(turn===1?0:curl)*(.5+r());let d=unit(dir);const end=unit(to);
    for(let i=0;i<=steps;i++){pts.push([...p,...d]);const f=ease(0,turn,(i+1)/steps);d=unit(dir.map((q,j)=>mix(q,end[j],f)+(j===1?0:w2*sin(w1+j*1.3+i*1.35))));for(let j=0;j<3;j++)p[j]+=d[j]*h;}
    all.push({pts,width,tone,bones,rnd:r()});
  };
  return {all,grow};
}
export function roots(geo,r,count,want) {
  const A=geo.attributes,ix=geo.index.array,P=A.position.array,N=A.normal.array,L=A.tangent.array,K=A.mask.array,B=A.skinIndex.array,W=A.skinWeight.array,sum=[],who=[];let all=0;
  for(let t=0;t<ix.length;t+=3){
    const [a,b,c]=[ix[t]*3,ix[t+1]*3,ix[t+2]*3],mid=[0,1,2].map(j=>(P[a+j]+P[b+j]+P[c+j])/3),k=want(mid,K.subarray(ix[t]*4,ix[t]*4+4),N[ix[t]*4+1]/127);if(!(k>0))continue;
    const u=[0,1,2].map(j=>P[b+j]-P[a+j]),v=[0,1,2].map(j=>P[c+j]-P[a+j]);all+=k*hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);sum.push(all);who.push(t);
  }
  return Array.from({length:count},()=>{
    const q=r()*all;let lo=0,hi=sum.length-1;while(lo<hi){const m=lo+hi>>1;if(sum[m]<q)lo=m+1;else hi=m;}
    const t=who[lo],i=ix[t],[a,b,c]=[ix[t]*3,ix[t+1]*3,ix[t+2]*3];let u=r(),v=r();if(u+v>1){u=1-u;v=1-v;}
    const n=unit([0,1,2].map(j=>N[i*4+j])),x=[0,1,2].map(j=>L[i*4+j]);
    return {at:[0,1,2].map(j=>P[a+j]+u*(P[b+j]-P[a+j])+v*(P[c+j]-P[a+j])),n,lie:unit([n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]]),is:[...K.subarray(i*4,i*4+4)].map(q=>q/255),bones:[[...B.subarray(i*4,i*4+4)],[...W.subarray(i*4,i*4+4)]]};
  });
}
function pack(all,slots) {
  const r=all.r;
  for(let i=all.length-1;i>0;i--){const j=r()*(i+1)|0;[all[i],all[j]]=[all[j],all[i]];}
  let nv=0,nt=0;for(const s of all){nv+=s.pts.length*2;nt+=(s.pts.length-1)*6;}
  const pos=new Float32Array(nv*3),dir=new Float32Array(nv*3),rib=new Float32Array(nv*4),tone=new Float32Array(nv),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4),ix=new (nv>65535?Uint32Array:Uint16Array)(nt),stops=[];let v=0,t=0;
  for(const s of all) {
    const n=s.pts.length,own=s.bones(),b=typeof own[0]==='string'?[[slots[own[0]]],[255]]:own;
    s.pts.forEach((p,i)=>{for(const e of [-1,1]){pos.set(p.slice(0,3),v*3);dir.set(p.slice(3),v*3);rib.set([e,s.width,i/(n-1),s.rnd],v*4);tone[v]=s.tone;for(let q=0;q<b[0].length;q++){si[v*4+q]=b[0][q];sw[v*4+q]=b[1][q];}
      if(i<n-1 && e===1)ix.set([v-1,v,v+1,v,v+2,v+1],(t+=6)-6);v++;}});
    stops.push(t);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(dir,3));g.setAttribute('rib',new T.BufferAttribute(rib,4));g.setAttribute('tone',new T.BufferAttribute(tone,1));
  g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));g.setIndex(new T.BufferAttribute(ix,1));g.userData.stops=stops;return g;
}

function noise() {
  const r=dice(11),a=new Uint8Array(64**3);for(let i=0;i<a.length;i++)a[i]=r()*256;
  const t=new T.Data3DTexture(a,64,64,64);t.format=T.RedFormat;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;return t;
}

// ── one kind of animal ──
export function breed(S) {
  const {BONES,SIDED,H,EYE}=S,slots={},rest={};
for(const n in BONES)for(const s of SIDED.has(n)?['R','L']:['']){const [,x,y,z]=BONES[n];slots[n+s]=Object.keys(slots).length;rest[n+s]=[x,y,s==='L'?-z:z];}
function skeleton() {
  const B={},list=[];
  for(const n in BONES)for(const s of SIDED.has(n)?['R','L']:['']) {
    const b=B[n+s]=new T.Bone(),up=BONES[n][0],p=up&&(SIDED.has(up)?up+s:up),r=rest[n+s],q=p?rest[p]:[0,0,0];
    b.name=n+s;b.position.set(r[0]-q[0],r[1]-q[1],r[2]-q[2]);if(p)B[p].add(b);list.push(b);
  }
  return {B,list};
}


let grown=null;
const load=(url=S.file)=>grown??=steady(url).then(raise).catch(e=>{grown=null;throw e;});
const pause=()=>new Promise(r=>setTimeout(r));
async function raise(file) {
  const [magic,n,t]=new Uint32Array(file,0,4);if(magic!==0x31574f43)throw new Error('not a body');
  let o=16;const take=(A,c)=>{const a=new A(file,o,c);o+=a.byteLength;return a;};
  const nor=take(Int8Array,n*4),lie=take(Int8Array,n*4),is=take(Uint8Array,n*4),bi=take(Uint8Array,n*4),bw=take(Uint8Array,n*4),at=take(Int16Array,n*3),tri=take(Uint16Array,t);
  const twin=new Uint16Array(n);let m=n;for(let v=0;v<n;v++)twin[v]=at[v*3+2]?m++:v;
  const pos=new Float32Array(m*3),normal=new Int8Array(m*4),tangent=new Int8Array(m*4),mask=new Uint8Array(m*4),si=new Uint8Array(m*4),sw=new Uint8Array(m*4),names=Object.keys(BONES);
  const f=[0,0,0],g=[0,0,0];
  for(let v=0;v<n;v++)for(const s of twin[v]===v?[1]:[1,-1]) {
    const d=s>0?v:twin[v],a=v*4,b=d*4,z=at[v*3+2]/16000;
    pos.set([at[v*3]/16000,at[v*3+1]/16000,z*s],d*3);
    normal.set([nor[a],nor[a+1],nor[a+2]*s,0],b);mask.set(is.subarray(a,a+4),b);
    // The highlight runs across the hair: tangent = hair × normal.
    for(let i=0;i<3;i++){f[i]=lie[a+i]*(i===2?s:1);g[i]=nor[a+i]*(i===2?s:1);}
    const c=[f[1]*g[2]-f[2]*g[1],f[2]*g[0]-f[0]*g[2],f[0]*g[1]-f[1]*g[0]],l=hypot(...c)||1;
    tangent.set([c[0]/l*127,c[1]/l*127,c[2]/l*127,127],b);
    // Near the midline a limb's pull is shared with the limb on the other side.
    const own=.5+.5*min(1,z/.04),w=[];
    for(let i=0;i<4;i++){const q=bw[a+i];if(!q)continue;const name=names[bi[a+i]];
      if(!SIDED.has(name))w.push([q,slots[name]]);else{w.push([q*own,slots[name+(s>0?'R':'L')]]);if(own<1)w.push([q*(1-own),slots[name+(s>0?'L':'R')]]);}}
    w.sort((p,q)=>q[0]-p[0]);w.length=min(4,w.length);const sum=w.reduce((p,q)=>p+q[0],0);let left=255;
    w.forEach(([q,j],i)=>{const u=i===w.length-1?left:Math.round(q/sum*255);left-=u;si[b+i]=j;sw[b+i]=u;});
  }
  await pause();
  const index=new Uint16Array(t*2);index.set(tri);
  for(let i=0;i<t;i+=3){index[t+i]=twin[tri[i]];index[t+i+1]=twin[tri[i+2]];index[t+i+2]=twin[tri[i+1]];}
  const geo=new T.BufferGeometry(),put=(k,a,c,norm)=>geo.setAttribute(k,new T.BufferAttribute(a,c,norm));
  put('position',pos,3);put('normal',normal,4,true);put('tangent',tangent,4,true);put('mask',mask,4,true);put('skinIndex',si,4);put('skinWeight',sw,4,true);
  geo.setIndex(new T.BufferAttribute(index,1));
  const kit={geo,full:geo.index,levels:[]};
  for(const [from,size] of S.levels){await pause();kit.levels.push([from,thin(geo,size)]);}
  await pause();kit.shade=thin(geo,S.shade);await pause();kit.hair=pack(S.strands({slots,geo}),slots);kit.noise=noise();return kit;
}

// ── moving ──
// Her legs, in the order they fall at a walk: left hind, left fore, right hind, right fore.
const LEGS=[['L',1,0,0,0],['L',0,.25,.5,.42],['R',1,.5,.5,.12],['R',0,.75,0,.55]].map(([s,hind,walk,trot,run])=>({s,hind,walk,trot,run,z:(hind?S.stance[1]:S.stance[0])*(s==='R'?1:-1)}));
const sub=(a,b)=>({x:rest[a][0]-rest[b][0],y:rest[a][1]-rest[b][1]}),turn=(v,a)=>({x:v.x*cos(a)-v.y*sin(a),y:v.x*sin(a)+v.y*cos(a)}),way=v=>atan2(v.y,v.x);
const PIVOT=[{x:S.toe[0],y:0},{x:S.toe[1],y:0}],SZ=S.size;                                   // the toe, front and hind: feet are kept by it and roll over it
const fore={hum:sub('radiusR','humerusR'),rad:sub('cannonR','radiusR'),can:sub('pasternR','cannonR'),scap:sub('humerusR','scapulaR')};
const hind={fem:sub('tibiaR','femurR'),tib:sub('metatarsR','tibiaR'),met:sub('pasternHR','metatarsR')};
const FET=[{x:rest.pasternR[0]-PIVOT[0].x,y:rest.pasternR[1]},{x:rest.pasternHR[0]-PIVOT[1].x,y:rest.pasternHR[1]}];
const LIP=H.at(...S.lip),BY=S.neck,DOWN=BY[0]+BY[1]+BY[2],NECK=['neck1','neck2','neck3','head'];
// Two rods from (0,0) that must end at (x,y): the angle of each. Beyond their reach they point straight at it.
function rods(x,y,a,b,bend) {
  const d=clamp(hypot(x,y),abs(a-b)*1.001,(a+b)*.9995),u=atan2(y,x),q=u+bend*acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)),l=hypot(x,y)||1;
  return [q,atan2(y/l*d-a*sin(q),x/l*d-a*cos(q))];
}
const V=new T.Vector3(),M=new T.Matrix4();

class Animal {
  constructor(scene,kit,look) {
    const {B,list}=skeleton(),g=this.group=new T.Group();this.B=B;g.rotation.order='YZX';g.name=S.name;g.add(B.body);g.updateMatrixWorld(true);
    this.u={uNoise:{value:kit.noise},...Object.fromEntries(Object.entries(look).map(([k,value])=>['u'+k[0].toUpperCase()+k.slice(1),{value}])),uBreath:{value:0},uSway:{value:new T.Vector3()},uPixel:{value:.001}};
    this.skel=new T.Skeleton(list);
    const make=(geo,mat)=>{const m=new T.SkinnedMesh(geo,mat);m.bind(this.skel,new T.Matrix4());m.boundingSphere=new T.Sphere(new T.Vector3(...S.ball),S.ball[3]);m.receiveShadow=true;m.layers.enable(1);g.add(m);return m;};
    const body=this.body=make(kit.geo,S.coat(this.u)),hair=this.hair=make(kit.hair,S.hairs(this.u));body.castShadow=true;
    dress(body,kit.full,kit.levels,kit.shade,g);
    const stops=kit.hair.userData.stops;
    hair.onBeforeRender=(renderer,_,camera)=>{
      const d=camera.position.distanceTo(g.position),f=camera.isPerspectiveCamera?camera.projectionMatrix.elements[5]:2.6,z=d*2.6/f;
      kit.hair.setDrawRange(0,stops[Math.floor((stops.length-1)*clamp(1.15-z/S.hairFar,.16,1))]);
      this.u.uPixel.value=2/(f*renderer.domElement.height)*1.2;
    };
    // Her bones are placed once a frame, by pose(); the scene's own round of updates passes her by.
    this.settle=()=>T.Group.prototype.updateMatrixWorld.call(g,true);g.updateMatrixWorld=()=>{};
    scene.add(g);
    Object.assign(this,{t:random()*50,phase:random(),feet:null,floor:ground,v:0,look:0,lookUp:0,ears:[0,0],earGoal:[0,0],earIn:1,blink:3*random(),swish:0,side:1,chew:random()*9,sway:0,swayV:0,roll:0,fit:1,wander:0,long:1,lead:random()<.5?'L':'R',air:random()*6,call:-1,callFor:2.4});
  }
  // Where a foot belongs under her, on the ground.
  // Grazing, she stands with one front foot out ahead.
  home(l,a,ahead=0) {
    const x=(PIVOT[l.hind].x+(l.hind || this.v>.06 || a.down<.5?0:(l.s===this.lead?.15:-.05)*SZ))*a.s+ahead,z=l.z*a.s,c=cos(a.yaw),n=sin(a.yaw);return [a.x+c*x+n*z,a.z-n*x+c*z];
  }
  plant(a){this.feet=LEGS.map(l=>{const [x,z]=this.home(l,a);return {x,z,y:this.floor(x,z),up:0,fly:false,u:0,x0:x,z0:z,y0:0,T:.5};});this.was=[a.x,a.z];}
  // In the air the feet go with her, folded, forelegs first; coming down they are put where they land.
  leap(a,dt) {
    if(!this.feet)this.plant(a);
    this.v=near(this.v,min(S.top,hypot(a.x-this.was[0],a.z-this.was[1])/max(dt,.004)),12,dt);this.was=[a.x,a.z];this.beat=0;this.moving=near(this.moving??0,1,6,dt);this.trot=1;this.run=near(this.run??0,1,8,dt);
    // Going up, the hind legs trail from the push; coming down they are gathered under her and the forelegs reach.
    const fold=ease(0,.30*SZ,a.air),down=this.down=near(this.down??0,clamp(.5-(a.air-(this.high??0))/max(dt,.004)/3),14,dt);this.high=a.air;this.lean=near(this.lean??0,(.5-down)*.6*fold,14,dt);
    LEGS.forEach((l,i)=>{const f=this.feet[i],near2=l.s===this.lead?1:.8,[x,z]=this.home(l,a,(l.hind?mix(-.34,.10,down):mix(.10,.26,down)*near2)*SZ*fold);Object.assign(f,{fly:true,u:l.hind?mix(.16,.62,down):mix(.45,.84,down),T:.2,far:.4*SZ,x,z,x0:x,z0:z,y0:this.floor(a.x,a.z),up:a.air+(l.hind?mix(.05,.30,down):mix(.40,.10,down)*near2)*SZ*fold,y:this.floor(a.x,a.z),back:0});});
  }
  // Down at a run: on the forelegs, with the hind ones still coming through.
  land(a) {
    const old=this.feet;this.plant(a);if(!S.run || this.v<S.run[0])return;
    const v=this.v,beat=max(v/((S.stride[0]+S.stride[1]*v)*a.s),S.slow),duty=.36;this.phase=.5;
    LEGS.forEach((l,i)=>{const f=this.feet[i],p=frac(1.5-l.run),far=v*duty/beat/2,[x,z]=this.home(l,a,p<duty?far*(1-2*p/duty):0);
      if(p<duty)Object.assign(f,{x,z,y:this.floor(x,z)});else Object.assign(f,{fly:true,u:(p-duty)/(1-duty),T:(1-duty)/beat,far:.4*SZ,x:old[i].x,z:old[i].z,x0:old[i].x,z0:old[i].z,y0:this.floor(old[i].x,old[i].z)});});
  }
  step(a,dt) {
    if(a.air>.03){this.flown=true;return this.leap(a,dt);}
    if(this.lean)this.lean=abs(this.lean)<.002?0:near(this.lean,0,10,dt);
    if(this.flown){this.flown=false;this.high=this.down=undefined;this.land(a);}
    if(!this.feet || hypot(a.x-this.was[0],a.z-this.was[1])>1.2)this.plant(a);
    this.v=near(this.v,min(S.top,hypot(a.x-this.was[0],a.z-this.was[1])/max(dt,.004)),12,dt);this.was=[a.x,a.z];   // by the ground she covers
    const v=this.v,go=v>.06,trot=ease(S.trot[0],S.trot[1],v),run=S.run?ease(S.run[0],S.run[1],v):0,stride=(S.stride[0]+S.stride[1]*v)*a.s,beat=go?max(v/stride,S.slow):0,duty=mix(mix(.67,.52,trot),.36,run);
    this.phase=frac(this.phase+beat*dt);this.beat=beat;this.trot=trot;this.run=run;this.moving=near(this.moving??0,go?1:0,5,dt);
    LEGS.forEach((l,i)=>{
      const f=this.feet[i],p=frac(this.phase+1-(run?mix(mix(l.walk,l.trot,trot),l.run,run):mix(l.walk,l.trot,trot))),reach=go?v*duty/beat/2:0;
      if(!f.fly) {
        const [hx,hz]=this.home(l,a),off=hypot(f.x-hx,f.z-hz);
        // Walking, a foot leaves when its turn comes. Standing, one foot at a time is put back under her.
        const lift=go?p>=duty && p<duty+.5*(1-duty)||off>.62*SZ*a.s:off>.075*SZ*a.s && !this.feet.some(q=>q.fly);
        if(lift)Object.assign(f,{fly:true,u:0,x0:f.x,z0:f.z,y0:f.y,T:go?(1-duty)/beat:.55,far:off});
      }
      if(f.fly) {
        f.u=min(1,f.u+dt/f.T);
        const left=(1-f.u)*f.T,[tx,tz]=this.home(l,a,go?reach+v*left:0),k=ease(0,1,f.u),y1=this.floor(tx,tz);
        f.x=mix(f.x0,tx,k);f.z=mix(f.z0,tz,k);f.up=SZ*(go?mix(.075,.13,trot):.05)*(l.hind?.85:1)*sin(PI*f.u**.8)**1.3;f.y=mix(f.y0,y1,k);
        if(f.u>=1){f.fly=false;f.up=0;f.y=this.floor(f.x,f.z);}
      }
      // How far through standing on it she is, for the roll over the toe.
      f.back=clamp(((a.x+(PIVOT[l.hind].x*cos(a.yaw)+l.z*sin(a.yaw))*a.s-f.x)*cos(a.yaw)-(a.z+(-PIVOT[l.hind].x*sin(a.yaw)+l.z*cos(a.yaw))*a.s-f.z)*sin(a.yaw))/(.45*SZ*a.s),-1,1);
    });
  }
  leg(l,f,pitch) {
    const {B}=this,{s}=l,T=V.set(f.x,f.y+f.up,f.z),root=l.hind?'pelvis':'chest';
    B[root].worldToLocal(T);const X=T.x+rest[root][0],Y=T.y+rest[root][1],Z=T.z;
    // The hoof tips up behind as it leaves, hangs in the air, and comes level to land.
    const flip=f.fly?(f.u<.3?mix(.42,l.hind?.75:.95,ease(0,.3,f.u)):mix(l.hind?.75:.95,-.04,ease(.3,.9,f.u)))*clamp(f.far===undefined?1:f.far/(.2*SZ),.25,1):.42*ease(.66,1,f.back)*(this.moving??0);
    const tip=-flip-pitch,knee=l.hind?0:(f.fly?(.35+.75*clamp(f.far/(.35*SZ)))*sin(PI*min(1,f.u/.92))**2:0),k=turn(FET[l.hind],tip),hip=rest[(l.hind?'femur':'scapula')+s],zr=l.z;
    const dz=Z-zr,lean=atan2(dz,hip[1]-Y-k.y),x=X+k.x,y=hip[1]-hypot(dz,hip[1]-Y-k.y);
    if(l.hind) {
      const a={x:hind.fem.x+hind.met.x,y:hind.fem.y+hind.met.y},[p,q]=rods(x-hip[0],y-hip[1],hypot(a.x,a.y),hypot(hind.tib.x,hind.tib.y),1),A=wrap(p-way(a)),Q=wrap(q-way(hind.tib));
      B['femur'+s].rotation.set(-lean,0,A);B['tibia'+s].rotation.z=Q-A;B['metatars'+s].rotation.z=A-Q;B['pasternH'+s].rotation.z=tip-A;
    } else {
      const c=clamp((x-FET[0].x-PIVOT[0].x)*.44/SZ,-.22,.22),o=turn(fore.scap,c),n=turn(fore.can,-knee),b={x:fore.rad.x+n.x,y:fore.rad.y+n.y};
      const [p,q]=rods(x-hip[0]-o.x,y-hip[1]-o.y,hypot(fore.hum.x,fore.hum.y),hypot(b.x,b.y),-1),A=wrap(p-way(fore.hum)),Q=wrap(q-way(b));
      B['scapula'+s].rotation.set(-lean,0,c);B['humerus'+s].rotation.z=A-c;B['radius'+s].rotation.z=Q-A;B['cannon'+s].rotation.z=-knee;B['pastern'+s].rotation.z=tip-Q+knee;
    }
  }
  // Head out and up, jaw down, for as long as the sound lasts.
  moo(seconds=2.4){this.call=0;this.callFor=seconds;}
  // How low the lips come with the neck let down by k, over ground that lies at `floor` there.
  reach(k,pitch,y0) {
    let a=pitch,x=rest.neck1[0],y=y0;const long=this.long;
    for(let i=0;i<4;i++){const n=NECK[i],to=i<3?rest[NECK[i+1]]:LIP;a+=i<3?BY[i]*k:S.face-pitch-DOWN*k;const far=i<3?long:1,dx=(to[0]-rest[n][0])*far,dy=(to[1]-rest[n][1])*far;x+=dx*cos(a)-dy*sin(a);y+=dx*sin(a)+dy*cos(a);}
    return [x,y];
  }
  // a: her place, speed and mind (stock.js); (hx,hz): the horse.
  pose(a,dt,hx,hz) {
    const {B,group:g}=this,t=this.t+=dt,c=cos(a.yaw),n=sin(a.yaw),r=.55*SZ*a.s,at=this.floor(a.x,a.z),slope=atan2(this.floor(a.x+c*r,a.z-n*r)-this.floor(a.x-c*r,a.z+n*r),2*r);
    g.position.set(a.x,at+(a.air||0),a.z);g.rotation.set(0,a.yaw,slope);g.scale.setScalar(a.s);
    this.step(a,dt);
    const w=this.moving,ph=this.phase*TAU,eat=ease(0,1,a.down),trot=this.trot,run=this.run??0,breath=sin(this.air+=dt*TAU*(.42+.25*w));
    this.u.uBreath.value=.0045+.0055*breath*(this.call<0?1:.2);
    // trunk
    const bob=SZ*w*mix(.010*sin(2*ph+1.1),.022*sin(2*ph+.4),trot),pitch=-(S.bow??.065)*eat+w*.010*sin(2*ph+2)+(a.tilt ?? this.lean ?? 0)+(run?run*w*(a.air>.03?0:.085*cos(ph-.5)):0),hoist=run?SZ*w*run*.045*cos(ph+.2):0;
    this.roll=near(this.roll,w*(1-trot)*.022*sin(ph+.6),12,dt);
    const shift=SZ*(1-w)*.010*sin(t*.31+a.nod);
    B.body.position.set(rest.body[0],rest.body[1]+bob-SZ*w*mix(.022,.040,trot)-SZ*.034*eat+hoist-(a.dip||0),shift+SZ*w*(1-trot)*.012*sin(ph));
    B.body.rotation.set(this.roll,w*(1-trot)*.018*cos(ph),pitch);
    B.pelvis.rotation.set(w*(1-trot)*.045*sin(ph-.5),0,0);B.chest.rotation.set(-w*(1-trot)*.03*sin(ph-.5),0,-.02*eat);
    if(B.udder)B.udder.rotation.set(w*.07*sin(ph-1),0,w*.05*sin(2*ph-1));
    B.body.updateWorldMatrix(true,false);B.pelvis.updateWorldMatrix(false,false);B.chest.updateWorldMatrix(false,false);
    LEGS.forEach((l,i)=>this.leg(l,this.feet[i],pitch+(l.hind?0:B.chest.rotation.z)));
    // neck and head: down to the grass wherever it is, or up and looking
    const dx=hx-a.x,dz=hz-a.z,d=hypot(dx,dz),to=wrap(atan2(-dz,dx)-a.yaw),sees=d<S.sees[0] && abs(to)<S.sees[1] && eat<.5;
    this.look=near(this.look,sees?clamp(to,-S.sees[2],S.sees[2]):.22*sin(t*.21+a.nod*3)*(1-w),sees?2.6:1.2,dt);
    this.wander=near(this.wander,eat*(.26*sin(t*.37+a.nod)+.12*sin(t*.93)),2,dt);
    const P=pitch+B.chest.rotation.z,y0=B.body.position.y+(rest.neck1[1]-rest.body[1])+(rest.neck1[0]-rest.body[0])*pitch;
    const long=this.long=1+(S.reach??.15)*eat;                                             // the neck reaches as well as turns
    for(let i=1;i<4;i++){const q=rest[NECK[i]],o=rest[NECK[i-1]];B[NECK[i]].position.set((q[0]-o[0])*long,(q[1]-o[1])*long,0);}
    if(eat>.02) {
      const [fx]=this.reach(this.fit,P,y0),ax=a.x+c*fx*a.s,az=a.z-n*fx*a.s,floor=(this.floor(ax,az)-at)/a.s-fx*Math.tan(slope)+.022;
      let lo=.2,hi=1.9;for(let i=0;i<9;i++){const k=(lo+hi)/2;if(this.reach(k,P,y0)[1]>floor)lo=k;else hi=k;}
      this.fit=near(this.fit,(lo+hi)/2,8,dt);
    }
    let moo=0;if(this.call>=0){this.call+=dt;const q=this.call/this.callFor;moo=ease(0,.16,q)*ease(1.12,.72,q);if(q>1.12)this.call=-1;}
    const tug=eat*max(0,sin(t*1.9+a.nod))**6,nod=w*(1-eat)*mix(.045*sin(2*ph+.5),.05*sin(2*ph),trot),idle=(1-eat)*(1-w)*.022*sin(t*.53+a.nod),yaw=this.look*(1-eat),cry=moo*(1-.7*eat);
    const K=this.fit*eat-tug*.05,set=(b,z,y=0,x=0)=>B[b].rotation.set(x,y,z,'YZX');
    const low=-.10*w*(1-eat)-(run?run*(.12+.10*cos(ph-.5)):0);
    set('neck1',BY[0]*K+low+nod*.5+idle-.10*cry,yaw*.24+this.wander*.4);set('neck2',BY[1]*K+nod*.3+idle-low*.3+.04*cry,yaw*.26+this.wander*.3);set('neck3',BY[2]*K-low*.3+.12*cry,yaw*.24+this.wander*.2);
    set('head',(S.face-P)*eat-DOWN*this.fit*eat-nod*.6+tug*.13+.05*(1-eat)*(sees?1:0)+.34*cry,yaw*.26+this.wander*.2,-yaw*.10);
    // jaw: short bites at grass; the cud when her head is up, round and round, with a rest now and then
    const cud=(1-eat)*ease(-.75,-.5,sin(t*.13+a.nod))*(1-.6*trot);this.chew+=dt*TAU*mix(1.05,1.45,eat)*(a.haste||S.haste);
    const bite=max(eat*.8,cud,a.cud||0)*(1-moo);B.jaw.rotation.set(0,bite*.085*cos(this.chew),-bite*.055*(1+sin(this.chew))-moo*(.25+.025*sin(t*31)),'YZX');B.jaw.position.z=SZ*bite*.007*cos(this.chew);
    // ears
    if((this.earIn-=dt)<0){this.earIn=.5+3.2*random();const q=(random()-.4)*1.1,w=random();if(w<.7)this.earGoal[0]=q;if(w>.3)this.earGoal[1]=q*(random()<.5?1:-.4);if(random()<.4)this.earGoal=[0,0];}
    [1,-1].forEach((s,i)=>{const q=this.ears[i]=near(this.ears[i],sees && random()>.02?.42:this.earGoal[i],11,dt);B[s>0?'earR':'earL'].rotation.set(s*(.10-.12*sin(t*.4+i)*.2+.25*eat),-s*q*.75,.12*q,'YXZ');});
    // lids
    if(a.stare)this.blink=1;else if((this.blink-=dt)<-.24)this.blink=1.4+5*random();
    const shut=max(this.blink<0?sin(PI*clamp(-this.blink/.24)):0,.20*eat);
    for(const [b,s] of [['lidR',1],['lidL',-1]]){const u=EYE.axes.u;B[b].quaternion.setFromAxisAngle(V.set(u[0]*s,u[1]*s,u[2]),mix(-.42,.92,shut)*1);}
    S.tail(this,{a,t,dt,w,ph,trot,pitch,slope});
    this.settle();
  }
  dispose(){this.group.removeFromParent();this.skel.dispose();this.body.material.dispose();this.hair.material.dispose();}
}


function herdIn(scene,count,looks) {
  let kit=null,gone=false,shown=false,turn=0,warming=null;const herd=[];
  load().then(k=>{if(gone)return;kit=k;for(let i=0;i<count;i++){const c=new Animal(scene,k,looks(i));c.group.visible=false;herd.push(c);}warming=scene.userData.warm?.([herd[0].group]);}).catch(e=>console.error(S.name+': did not load',e));
  return {herd,get ready(){return !!kit;},show(on){shown=on;if(!on)for(const c of herd)c.group.visible=false;},
    // Past fifty metres each is moved every other frame.
    draw(all,dt,x,z){turn++;if(kit)herd.forEach((c,i)=>{const a=all[i];c.owed=(c.owed??0)+dt;c.group.visible=shown;c.hair.visible=hypot(a.x-x,a.z-z)<S.hairGone;if(c.feet && turn+i&1 && hypot(a.x-x,a.z-z)>50*SZ)return;c.pose(a,min(.05,c.owed),x,z);c.owed=0;});return !!kit;},
    // Ridden away from before their shaders are ready: out of sight now, thrown away once the compiler is done with them.
    dispose(){gone=true;const all=herd.splice(0),end=()=>{for(const c of all)c.dispose();};for(const c of all)c.group.removeFromParent();if(warming)warming.then(end,end);else end();}};
}
return {Animal,load,herdIn,slots,rest};
}
