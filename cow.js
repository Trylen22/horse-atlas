// Holstein cows. The body is grown by tools/cow/grow.mjs and kept in assets/cow.bin (her right half: mirrored here).
// All of them share one body and one set of hairs; each has her own bones, patches and thoughts.
// The coat is painted by position in the shader: patches, hair by hair along the way it lies, bare skin, horn and eyes.
import * as T from 'three';
import {BONES,SIDED,H,EYE} from './cow-rig.js';
import {thin,dress} from './thin.js';
import {ground} from './valley.js';

const {sin,cos,hypot,atan2,acos,min,max,PI,exp,abs,random}=Math,TAU=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const near=(a,b,rate,dt)=>mix(a,b,1-exp(-rate*dt)),wrap=a=>atan2(sin(a),cos(a)),frac=x=>x-Math.floor(x);
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

// ── bones ──
const slots={},rest={};
for(const n in BONES)for(const s of SIDED.has(n)?['R','L']:['']){const [,x,y,z]=BONES[n];slots[n+s]=Object.keys(slots).length;rest[n+s]=[x,y,s==='L'?-z:z];}
function skeleton() {
  const B={},list=[];
  for(const n in BONES)for(const s of SIDED.has(n)?['R','L']:['']) {
    const b=B[n+s]=new T.Bone(),up=BONES[n][0],p=up&&(SIDED.has(up)?up+s:up),r=rest[n+s],q=p?rest[p]:[0,0,0];
    b.name=n+s;b.position.set(r[0]-q[0],r[1]-q[1],r[2]-q[2]);if(p)B[p].add(b);list.push(b);
  }
  return {B,list};
}

// ── body ──
let grown=null;
export const loadCow=(url='assets/cow.bin?v=1')=>grown??=fetch(url).then(r=>{if(!r.ok)throw new Error('cow.bin '+r.status);return r.arrayBuffer();}).then(raise).catch(e=>{grown=null;throw e;});
const pause=()=>new Promise(r=>setTimeout(r));
async function raise(file) {
  const [magic,n,t]=new Uint32Array(file,0,4);if(magic!==0x31574f43)throw new Error('not a cow');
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
  for(const [from,size] of [[4.5,.017],[9,.027],[20,.043],[45,.075]]){await pause();kit.levels.push([from,thin(geo,size)]);}
  await pause();kit.shade=thin(geo,.034);await pause();kit.hair=strands();kit.noise=noise();return kit;
}
function noise() {
  const r=dice(11),a=new Uint8Array(64**3);for(let i=0;i<a.length;i++)a[i]=r()*256;
  const t=new T.Data3DTexture(a,64,64,64);t.format=T.RedFormat;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;return t;
}

// ── coat ──
const num=x=>x.toFixed(5),v3=a=>`vec3(${a.map(num)})`,change=(s,pairs)=>{for(const [a,b] of pairs){if(!s.includes(a))throw new Error('no '+a);s=s.replace(a,()=>b);}return s;};
const eyeAt=H.at(EYE.u,EYE.v,EYE.z);
function coat(u) {
  const m=new T.MeshPhysicalMaterial({roughness:.5,anisotropy:.42,sheen:.3,sheenRoughness:.5,sheenColor:0xffffff});
  m.customProgramCacheKey=()=>'cow';
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=change(sh.vertexShader,[['#include <common>',`#include <common>
      attribute vec4 mask;varying vec3 vAt,vLie,vOut;varying vec4 vIs;uniform float uBreath;`],['#include <begin_vertex>',`#include <begin_vertex>
      vAt=position;vOut=normal;vLie=cross(normal,tangent.xyz);vIs=mask;
      { vec3 q=(position-vec3(-.10,1.02,0.))/vec3(.42,.34,.6);transformed+=normal*uBreath*exp(-dot(q,q)*1.5)*smoothstep(.03,.2,abs(position.z)); }`]]);
    sh.fragmentShader=change(sh.fragmentShader,[['#include <common>',`#include <common>
      varying vec3 vAt,vLie,vOut;varying vec4 vIs;
      uniform highp sampler3D uNoise;uniform vec3 uDark,uSeed;uniform float uCover,uBlaze,uPink;
      float cloud(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/64.,0.).r;}
      float rough3(vec3 p){return cloud(p)*.55+cloud(p*2.1+5.3)*.29+cloud(p*4.3+1.9)*.16;}
      float tall,bareness,horn,wet,isEye,px;`],['#include <color_fragment>',`
      {
        vec3 p=vAt,lie=normalize(vLie+1e-5);
        px=length(fwidth(p));
        float a=rough3(p*8.)-.5,b=rough3(p*31.+4.)-.5,z=abs(p.z);
        vec2 q=p.xy-vec2(${num(H.POLL[0])},${num(H.POLL[1])});
        float u=q.x*${num(H.C)}-q.y*${num(H.S)},v=q.x*${num(H.S)}+q.y*${num(H.C)};      // down the face, out of the forehead
        float head=smoothstep(-.03,.03,u)*smoothstep(-.25,-.20,v)*step(1.02,p.x);
        float ear=smoothstep(.112,.130,z)*step(1.02,p.x)*step(1.25,p.y);
        isEye=step(.8,vIs.w);float lid=step(.3,vIs.w)*(1.-isEye);horn=vIs.x;

        // Every hair: grain smeared along the way the coat lies. It is let go of when a hair is far under a pixel.
        tall=0.;float seen=smoothstep(.0052,.0012,px);
        if(seen>0.){float lod=max(0.,log2(px*830.)-.6);for(int i=-3;i<=3;i++)tall+=textureLod(uNoise,p*13.+lie*float(i)*.021,lod).r;tall=(tall/7.-.5)*seen;}

        // Patches. Black (or red) over the neck, head and top; white under the belly, down the legs and in the switch.
        float s=cloud(p*vec3(2.05,1.75,2.2)+uSeed)*.66+cloud(p*vec3(4.4,3.9,4.6)+uSeed*1.7)*.24+cloud(p*10.+uSeed)*.10;
        s+=uCover+.13*smoothstep(.85,1.30,p.y)-.42*smoothstep(.80,.60,p.y)*step(p.x,.9)+.26*smoothstep(.62,.95,p.x)*smoothstep(.9,1.15,p.y);
        s-=.30*smoothstep(.62,.40,p.y);s-=.5*smoothstep(-.985,-1.01,p.x)*smoothstep(1.02,.78,p.y);
        s=mix(s,.95,max(head,ear));
        float dark=smoothstep(.555,.575,s+tall*.034+b*.010);
        float w=mix(.012,.052,uBlaze)*smoothstep(.0,.06,u)*mix(1.,.42,smoothstep(.16,.33,u))+uBlaze*.05*smoothstep(.36,.47,u);
        dark*=1.-head*(1.-ear)*smoothstep(.006,-.006,z-w+a*.022+tall*.02)*smoothstep(-.075,-.05,v+.7*max(0.,u-.38))*step(.05,uBlaze);
        vec3 white=vec3(.690,.655,.595)*(1.+.10*a+.10*b),black=uDark*(1.+.5*a+.3*b);
        // the sun takes the black toward brown along the back
        black=mix(black,black*vec3(1.9,1.35,1.05)+vec3(.006,.002,0.),smoothstep(1.2,1.45,p.y)*.5+max(0.,a)*.5);
        vec3 c=mix(white,black,dark);
        c=mix(c,c*vec3(.80,.70,.56),smoothstep(.62,.08,p.y+a*.35)*.55);                                        // the yard, on her legs
        c=mix(c,vec3(.17,.125,.082),(1.-horn)*smoothstep(.50,.92,rough3(p*vec3(10.,6.,10.)+uSeed)+.30*smoothstep(.42,.08,p.y))*smoothstep(.75,.35,p.y)*.75);
        c*=1.+tall*mix(1.0,1.9,dark);

        // bare skin: udder, muzzle, the inside of the ear, round the eye
        float vein=smoothstep(.055,.0,abs(cloud(p*vec3(9.,7.,9.)+2.)-.5));
        vec3 pink=vec3(.64,.375,.305)*(1.+.25*a+.2*b);
        float udder=smoothstep(.34,.80,vIs.z+a*.12);
        c=mix(c,pink*mix(vec3(1.),vec3(.86,.80,.90),vein*.5)*(1.-.14*smoothstep(.56,.50,p.y)),udder*.92);
        float nose=head*smoothstep(.438,.478,u-.30*max(0.,-v-.075)+a*.030+.05*step(z,.0));
        vec3 leather=mix(vec3(.020,.017,.017),pink*vec3(.95,.86,.86),smoothstep(.46,.56,cloud(p*17.+uSeed)*.55+cloud(p*41.+uSeed)*.25+uPink*.42-.10));
        c=mix(c,leather,nose*.96);
        float cup=ear*smoothstep(.93,.62,vIs.y)*smoothstep(.0,.5,vOut.x);
        c=mix(c,vec3(.27,.150,.118)*(.75+.5*cloud(p*60.)),cup*.85);
        vec3 e=vec3(p.xy,z)-${v3(eyeAt)};
        c=mix(c,vec3(.010,.008,.008),head*smoothstep(.0385,.0300,length(e*vec3(.88,1.1,1.))+b*.004)*.93);
        c=mix(c,vec3(.014,.011,.011)*(1.+b),lid);
        bareness=clamp(max(max(udder*.8,nose),max(cup*.6,lid*.6)),0.,1.);
        wet=nose*smoothstep(-.105,-.075,v);

        // horn: grey-brown, ringed, worn pale at the ground
        vec3 h=mix(vec3(.085,.070,.058),vec3(.21,.165,.12),cloud(uSeed*3.+floor(p.xzz*3.))*.7);
        h*=.80+.30*cloud(vec3(p.y*190.+b*3.,2.,1.))+.4*b;h*=.70+.30*smoothstep(0.,.03,p.y);
        c=mix(c,h,horn);

        // eye: a wide slot of a pupil in dark brown
        if(isEye>.5){
          vec3 d=e/${num(EYE.r)};vec2 g=vec2(dot(d,${v3(EYE.axes.u)}),dot(d,${v3(EYE.axes.up)}));float r=length(g),t=atan(g.y,g.x);
          vec3 iris=mix(vec3(.085,.036,.014),vec3(.020,.009,.005),smoothstep(.25,.74,r))*(.82+.18*sin(t*41.+sin(t*9.)*3.));
          c=mix(iris,vec3(.003,.0035,.006),smoothstep(1.1,.9,length(g/vec2(.50,.25))));
          c=mix(c,vec3(.010,.007,.006),smoothstep(.70,.80,r));c=mix(c,vec3(.16,.125,.11),smoothstep(.88,.95,r));
        } else c*=mix(1.,smoothstep(0.,.60,vIs.y),head*.8);                   // nostril and mouth stay dark
        tall*=1.-max(horn,bareness);
        diffuseColor.rgb=max(c,vec3(.0015));
      }`],['#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(.50-tall*.42+(rough3(vAt*vec3(15.,28.,15.))-.5)*.2,.62,bareness);
      roughnessFactor=mix(roughnessFactor,.30+.25*cloud(vAt*90.),wet);roughnessFactor=mix(roughnessFactor,.46,horn);roughnessFactor=mix(roughnessFactor,.05,isEye);`],['#include <normal_fragment_maps>',`
      if(isEye<.5){                                                          // hair stands up a little; a wet nose is pebbled
        float keep=smoothstep(.0042,.0007,px),bump=tall*.0012+wet*.00055*smoothstep(.25,.80,cloud(vAt*150.))+bareness*(1.-wet)*.0005*cloud(vAt*170.);
        vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),R1=cross(Y,normal),R2=cross(normal,X);float D=dot(X,R1);
        normal=normalize(abs(D)*normal-keep*sign(D)*(dFdx(bump)*R1+dFdy(bump)*R2));
      }`],['#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      material.sheenColor=(diffuseColor.rgb*.45+.012)*(1.-max(max(horn,bareness),isEye));
      material.anisotropy*=1.-max(max(horn,bareness),isEye);material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy));`],['#include <aomap_fragment>',`
      {
        float open=vIs.y*mix(1.,.66,smoothstep(.1,-.9,vOut.y)*smoothstep(.35,.7,vAt.y)*smoothstep(1.3,1.1,vAt.y));
        reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open*open;
        reflectedLight.directDiffuse*=mix(1.,smoothstep(0.,.7,open),.6);reflectedLight.directSpecular*=smoothstep(.15,.7,open);sheenSpecularIndirect*=open;
      }`]]);
  };
  return m;
}

// ── hair that stands clear of the body: the switch, the ears' fringe, the tuft on the poll, lashes ──
// Ribbons a millimetre or two wide that always face the eye. Shuffled, so drawing fewer of them thins them evenly.
function strands() {
  const r=dice(5),all=[],down=[0,-1,0],unit=v=>{const l=hypot(...v)||1;return v.map(q=>q/l);};
  const grow=(from,dir,to,len,width,tone,bones,steps=6,turn=1)=>{
    const p=[...from],pts=[],h=len/steps,w1=r()*TAU,w2=(turn===1?0:.10)*(.5+r());let d=unit(dir);const end=unit(to);
    for(let i=0;i<=steps;i++){pts.push([...p,...d]);const f=ease(0,turn,(i+1)/steps);d=unit(dir.map((q,j)=>mix(q,end[j],f)+(j===1?0:w2*sin(w1+j*1.3+i*1.35))));for(let j=0;j<3;j++)p[j]+=d[j]*h;}
    all.push({pts,width,tone,bones,rnd:r()});
  };
  for(let i=0;i<640;i++) {                                                     // switch: full in the middle, drawn in to a loose point
    const t=r(),y=mix(.72,.38,t**.85),a=r()*TAU,R=.012+.017*ease(.66,.54,y)*ease(.34,.44,y),out=.34*(1-t*.5);
    grow([-1.016+cos(a)*R,y,sin(a)*R],[cos(a)*out,-1,sin(a)*out],[-cos(a)*.17,-1,-sin(a)*.17],mix(.13,.36,r()**1.3)*(1-.25*t),.0016,.70+.35*r(),()=>['tail6',1],8,.75);
  }
  const {C,S}=H,E0=H.at(.040,-.052,.088),EA=unit([-.20,-.10,.95]),raw=[.90,-.36,.16],k=raw[0]*EA[0]+raw[1]*EA[1]+raw[2]*EA[2],EF=unit(raw.map((q,i)=>q-EA[i]*k)),EC=[EA[1]*EF[2]-EA[2]*EF[1],EA[2]*EF[0]-EA[0]*EF[2],EA[0]*EF[1]-EA[1]*EF[0]];
  for(const s of [1,-1]) {
    const side=v=>[v[0],v[1],v[2]*s],b=s>0?'R':'L';
    for(let i=0;i<420;i++) {                                                   // from the rim of the ear, in over the cup and past its edge
      const a=mix(-2.75,2.75,r()),rim=[.112+.088*cos(a),.0445*sin(a)],at=E0.map((q,j)=>q+EA[j]*rim[0]+EC[j]*rim[1]+EF[j]*.004),out=EA.map((q,j)=>q*cos(a)+EC[j]*sin(a));
      const inward=r()<.6,d=out.map((q,j)=>(inward?-.55:.5)*q+EF[j]*.7+EA[j]*.35);
      grow(side(at),side(d),side(d.map((q,j)=>q+EA[j]*.5+(j===1?-.6:0))),mix(.016,.046,r()**1.4),.00062,-.5-.4*r(),()=>['ear'+b,1],4);
    }
    for(let i=0;i<20;i++) {                                                    // lashes, on the edge of the lid
      const a=mix(-.75,.75,i/19),{c,u,up}=EYE.axes,q=H.at(EYE.u,EYE.v,EYE.z),d=[0,1,2].map(j=>u[j]*sin(a)+c[j]*cos(a)),f=d.map((g,j)=>g-up[j]*.12);
      grow(side(q.map((g,j)=>g+d[j]*EYE.r*1.07+up[j]*.0015)),side(f),side(d.map((g,j)=>g+up[j]*.55)),.012+.006*cos(a),.0008,-2,()=>['lid'+b,1],3);
    }
  }
  for(let i=0;i<340;i++) {                                                     // tuft
    const u=mix(-.030,.052,r()),z=(r()-.5)*.090,q=H.at(u,.036-abs(u-.015)*.16-z*z*5,z),s=(r()-.5)*.9;
    grow(q,[S+C*.7,C-S*.7,z*3+s*.4],[C*.95-S*.1,-S*.95-C*.1,z*4+s],mix(.022,.052,r()),.0010,-1,()=>['head',1],5,.8);
  }
  for(let i=all.length-1;i>0;i--){const j=r()*(i+1)|0;[all[i],all[j]]=[all[j],all[i]];}
  let nv=0,nt=0;for(const s of all){nv+=s.pts.length*2;nt+=(s.pts.length-1)*6;}
  const pos=new Float32Array(nv*3),dir=new Float32Array(nv*3),rib=new Float32Array(nv*4),tone=new Float32Array(nv),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4),ix=new Uint16Array(nt),stops=[];let v=0,t=0;
  for(const s of all) {
    const n=s.pts.length,b=slots[s.bones()[0]];
    s.pts.forEach((p,i)=>{for(const e of [-1,1]){pos.set(p.slice(0,3),v*3);dir.set(p.slice(3),v*3);rib.set([e,s.width,i/(n-1),s.rnd],v*4);tone[v]=s.tone;si[v*4]=b;sw[v*4]=255;
      if(i<n-1 && e===1)ix.set([v-1,v,v+1,v,v+2,v+1],(t+=6)-6);v++;}});
    stops.push(t);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(dir,3));g.setAttribute('rib',new T.BufferAttribute(rib,4));g.setAttribute('tone',new T.BufferAttribute(tone,1));
  g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));g.setIndex(new T.BufferAttribute(ix,1));g.userData.stops=stops;return g;
}
function hairs(u) {
  const m=new T.MeshStandardMaterial({roughness:.62,side:T.DoubleSide,envMapIntensity:.6});
  m.customProgramCacheKey=()=>'cow-hair';
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader=change(sh.vertexShader,[['#include <common>',`#include <common>
      attribute vec4 rib;attribute float tone;varying vec4 vRib;varying float vTone;varying vec3 vWay;uniform vec3 uSway;uniform float uPixel;`],['#include <skinning_vertex>',`#include <skinning_vertex>
      vRib=rib;vTone=tone;if(tone>0.)transformed+=uSway*rib.z*rib.z*(.6+.8*rib.w);`],['#include <project_vertex>',`#include <project_vertex>
      { vec3 w=normalize(transformedNormal);vWay=w;vec2 d=normalize(vec2(-w.y,w.x)+1e-5);
        float wide=max(rib.y*(.7+.6*rib.w)*(1.-.8*rib.z*rib.z),-mvPosition.z*uPixel*.5);
        mvPosition.xy+=d*rib.x*wide;gl_Position=projectionMatrix*mvPosition; }`]]);
    sh.fragmentShader=change(sh.fragmentShader,[['#include <common>',`#include <common>
      varying vec4 vRib;varying float vTone;varying vec3 vWay;uniform vec3 uDark;`],['#include <color_fragment>',`
      diffuseColor.rgb=vTone>0.?vec3(.70,.655,.575)*vTone*mix(.62,1.,smoothstep(0.,.35,vRib.z))*mix(vec3(1.),vec3(.72,.60,.46),smoothstep(.35,1.,vRib.z)*.8)
        :vTone<-1.5?vec3(.008):vTone>-.95?mix(uDark*2.,vec3(.20,.16,.13),smoothstep(.55,.9,vRib.w))*(.5+.6*vRib.z):uDark*(1.4+1.2*vRib.w)*(.6+.6*vRib.z);`],['#include <normal_fragment_maps>',`
      { vec3 w=normalize(vWay),V=normalize(vViewPosition);normal=normalize(normalize(V-w*dot(V,w))+(viewMatrix*vec4(0.,.75,0.,0.)).xyz); }`]]);
  };
  return m;
}

// ── moving ──
// Her legs, in the order they fall at a walk: left hind, left fore, right hind, right fore.
const LEGS=[['L',1,0,0],['L',0,.25,.5],['R',1,.5,.5],['R',0,.75,0]].map(([s,hind,walk,trot])=>({s,hind,walk,trot,z:(hind?.156:.151)*(s==='R'?1:-1)}));
const sub=(a,b)=>({x:rest[a][0]-rest[b][0],y:rest[a][1]-rest[b][1]}),turn=(v,a)=>({x:v.x*cos(a)-v.y*sin(a),y:v.x*sin(a)+v.y*cos(a)}),way=v=>atan2(v.y,v.x);
const PIVOT=[{x:.568,y:0},{x:-.682,y:0}];                                   // the toe, front and hind: feet are kept by it and roll over it
const fore={hum:sub('radiusR','humerusR'),rad:sub('cannonR','radiusR'),can:sub('pasternR','cannonR'),scap:sub('humerusR','scapulaR')};
const hind={fem:sub('tibiaR','femurR'),tib:sub('metatarsR','tibiaR'),met:sub('pasternHR','metatarsR')};
const FET=[{x:rest.pasternR[0]-PIVOT[0].x,y:rest.pasternR[1]},{x:rest.pasternHR[0]-PIVOT[1].x,y:rest.pasternHR[1]}];
const LIP=H.at(.505,-.125),NECK=['neck1','neck2','neck3','head'];
// Two rods from (0,0) that must end at (x,y): the angle of each. Beyond their reach they point straight at it.
function rods(x,y,a,b,bend) {
  const d=clamp(hypot(x,y),abs(a-b)*1.001,(a+b)*.9995),u=atan2(y,x),q=u+bend*acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)),l=hypot(x,y)||1;
  return [q,atan2(y/l*d-a*sin(q),x/l*d-a*cos(q))];
}
const V=new T.Vector3(),M=new T.Matrix4();

class Cow {
  constructor(scene,kit,look) {
    const {B,list}=skeleton(),g=this.group=new T.Group();this.B=B;g.rotation.order='YZX';g.name='Cow';g.add(B.body);g.updateMatrixWorld(true);
    this.u={uNoise:{value:kit.noise},uDark:{value:look.dark},uSeed:{value:look.seed},uCover:{value:look.cover},uBlaze:{value:look.blaze},uPink:{value:look.pink},uBreath:{value:0},uSway:{value:new T.Vector3()},uPixel:{value:.001}};
    this.skel=new T.Skeleton(list);
    const make=(geo,mat)=>{const m=new T.SkinnedMesh(geo,mat);m.bind(this.skel,new T.Matrix4());m.boundingSphere=new T.Sphere(new T.Vector3(.2,.85,0),1.75);m.receiveShadow=true;m.layers.enable(1);g.add(m);return m;};
    const body=this.body=make(kit.geo,coat(this.u)),hair=this.hair=make(kit.hair,hairs(this.u));body.castShadow=true;
    dress(body,kit.full,kit.levels,kit.shade,g);
    const stops=kit.hair.userData.stops;
    hair.onBeforeRender=(renderer,_,camera)=>{
      const d=camera.position.distanceTo(g.position),f=camera.isPerspectiveCamera?camera.projectionMatrix.elements[5]:2.6,z=d*2.6/f;
      kit.hair.setDrawRange(0,stops[Math.floor((stops.length-1)*clamp(1.15-z/34,.16,1))]);
      this.u.uPixel.value=2/(f*renderer.domElement.height)*1.2;
    };
    // Her bones are placed once a frame, by pose(); the scene's own round of updates passes her by.
    this.settle=()=>T.Group.prototype.updateMatrixWorld.call(g,true);g.updateMatrixWorld=()=>{};
    scene.add(g);
    Object.assign(this,{t:random()*50,phase:random(),feet:null,v:0,look:0,lookUp:0,ears:[0,0],earGoal:[0,0],earIn:1,blink:3*random(),swish:0,side:1,chew:random()*9,sway:0,swayV:0,roll:0,fit:1,wander:0,long:1,lead:random()<.5?'L':'R',air:random()*6,call:-1,callFor:2.4});
  }
  // Where a foot belongs under her, on the ground.
  // Grazing, she stands with one front foot out ahead.
  home(l,a,ahead=0) {
    const x=(PIVOT[l.hind].x+(l.hind || this.v>.06 || a.down<.5?0:l.s===this.lead?.15:-.05))*a.s+ahead,z=l.z*a.s,c=cos(a.yaw),n=sin(a.yaw);return [a.x+c*x+n*z,a.z-n*x+c*z];
  }
  plant(a){this.feet=LEGS.map(l=>{const [x,z]=this.home(l,a);return {x,z,y:ground(x,z),up:0,fly:false,u:0,x0:x,z0:z,y0:0,T:.5};});this.was=[a.x,a.z];}
  step(a,dt) {
    if(!this.feet || hypot(a.x-this.was[0],a.z-this.was[1])>1.2)this.plant(a);
    this.v=near(this.v,min(3,hypot(a.x-this.was[0],a.z-this.was[1])/max(dt,.004)),12,dt);this.was=[a.x,a.z];   // by the ground she covers
    const v=this.v,go=v>.06,trot=ease(1.15,1.7,v),stride=(.74+.42*v)*a.s,beat=go?max(v/stride,.42):0,duty=mix(.67,.52,trot);
    this.phase=frac(this.phase+beat*dt);this.beat=beat;this.trot=trot;this.moving=near(this.moving??0,go?1:0,5,dt);
    LEGS.forEach((l,i)=>{
      const f=this.feet[i],p=frac(this.phase+1-mix(l.walk,l.trot,trot)),reach=go?v*duty/beat/2:0;
      if(!f.fly) {
        const [hx,hz]=this.home(l,a),off=hypot(f.x-hx,f.z-hz);
        // Walking, a foot leaves when its turn comes. Standing, one foot at a time is put back under her.
        const lift=go?p>=duty && p<duty+.5*(1-duty)||off>.62*a.s:off>.075*a.s && !this.feet.some(q=>q.fly);
        if(lift)Object.assign(f,{fly:true,u:0,x0:f.x,z0:f.z,y0:f.y,T:go?(1-duty)/beat:.55,far:off});
      }
      if(f.fly) {
        f.u=min(1,f.u+dt/f.T);
        const left=(1-f.u)*f.T,[tx,tz]=this.home(l,a,go?reach+v*left:0),k=ease(0,1,f.u),y1=ground(tx,tz);
        f.x=mix(f.x0,tx,k);f.z=mix(f.z0,tz,k);f.up=(go?mix(.075,.13,trot):.05)*(l.hind?.85:1)*sin(PI*f.u**.8)**1.3;f.y=mix(f.y0,y1,k);
        if(f.u>=1){f.fly=false;f.up=0;f.y=ground(f.x,f.z);}
      }
      // How far through standing on it she is, for the roll over the toe.
      f.back=clamp(((a.x+(PIVOT[l.hind].x*cos(a.yaw)+l.z*sin(a.yaw))*a.s-f.x)*cos(a.yaw)-(a.z+(-PIVOT[l.hind].x*sin(a.yaw)+l.z*cos(a.yaw))*a.s-f.z)*sin(a.yaw))/(.45*a.s),-1,1);
    });
  }
  leg(l,f,pitch) {
    const {B}=this,{s}=l,T=V.set(f.x,f.y+f.up,f.z),root=l.hind?'pelvis':'chest';
    B[root].worldToLocal(T);const X=T.x+rest[root][0],Y=T.y+rest[root][1],Z=T.z;
    // The hoof tips up behind as it leaves, hangs in the air, and comes level to land.
    const flip=f.fly?(f.u<.3?mix(.42,l.hind?.75:.95,ease(0,.3,f.u)):mix(l.hind?.75:.95,-.04,ease(.3,.9,f.u)))*clamp(f.far===undefined?1:f.far/.2,.25,1):.42*ease(.66,1,f.back)*(this.moving??0);
    const tip=-flip-pitch,knee=l.hind?0:(f.fly?(.35+.75*clamp(f.far/.35))*sin(PI*min(1,f.u/.92))**2:0),k=turn(FET[l.hind],tip),hip=rest[(l.hind?'femur':'scapula')+s],zr=l.z;
    const dz=Z-zr,lean=atan2(dz,hip[1]-Y-k.y),x=X+k.x,y=hip[1]-hypot(dz,hip[1]-Y-k.y);
    if(l.hind) {
      const a={x:hind.fem.x+hind.met.x,y:hind.fem.y+hind.met.y},[p,q]=rods(x-hip[0],y-hip[1],hypot(a.x,a.y),hypot(hind.tib.x,hind.tib.y),1),A=wrap(p-way(a)),Q=wrap(q-way(hind.tib));
      B['femur'+s].rotation.set(-lean,0,A);B['tibia'+s].rotation.z=Q-A;B['metatars'+s].rotation.z=A-Q;B['pasternH'+s].rotation.z=tip-A;
    } else {
      const c=clamp((x-FET[0].x-PIVOT[0].x)*.44,-.22,.22),o=turn(fore.scap,c),n=turn(fore.can,-knee),b={x:fore.rad.x+n.x,y:fore.rad.y+n.y};
      const [p,q]=rods(x-hip[0]-o.x,y-hip[1]-o.y,hypot(fore.hum.x,fore.hum.y),hypot(b.x,b.y),-1),A=wrap(p-way(fore.hum)),Q=wrap(q-way(b));
      B['scapula'+s].rotation.set(-lean,0,c);B['humerus'+s].rotation.z=A-c;B['radius'+s].rotation.z=Q-A;B['cannon'+s].rotation.z=-knee;B['pastern'+s].rotation.z=tip-Q+knee;
    }
  }
  // Head out and up, jaw down, for as long as the sound lasts.
  moo(seconds=2.4){this.call=0;this.callFor=seconds;}
  // How low the lips come with the neck let down by k, over ground that lies at `floor` there.
  reach(k,pitch,y0) {
    let a=pitch,x=rest.neck1[0],y=y0;const by=[-.80,-.44,-.24],long=this.long;
    for(let i=0;i<4;i++){const n=NECK[i],to=i<3?rest[NECK[i+1]]:LIP;a+=i<3?by[i]*k:-.50-pitch-(by[0]+by[1]+by[2])*k;const far=i<3?long:1,dx=(to[0]-rest[n][0])*far,dy=(to[1]-rest[n][1])*far;x+=dx*cos(a)-dy*sin(a);y+=dx*sin(a)+dy*cos(a);}
    return [x,y];
  }
  // a: her place, speed and mind (stock.js); (hx,hz): the horse.
  pose(a,dt,hx,hz) {
    const {B,group:g}=this,t=this.t+=dt,c=cos(a.yaw),n=sin(a.yaw),r=.55*a.s,at=ground(a.x,a.z),slope=atan2(ground(a.x+c*r,a.z-n*r)-ground(a.x-c*r,a.z+n*r),2*r);
    g.position.set(a.x,at,a.z);g.rotation.set(0,a.yaw,slope);g.scale.setScalar(a.s);
    this.step(a,dt);
    const w=this.moving,ph=this.phase*TAU,eat=ease(0,1,a.down),trot=this.trot,breath=sin(this.air+=dt*TAU*(.42+.25*w));
    this.u.uBreath.value=.0045+.0055*breath*(this.call<0?1:.2);
    // trunk
    const bob=w*mix(.010*sin(2*ph+1.1),.022*sin(2*ph+.4),trot),pitch=-.065*eat+w*.010*sin(2*ph+2);
    this.roll=near(this.roll,w*(1-trot)*.022*sin(ph+.6),12,dt);
    const shift=(1-w)*.010*sin(t*.31+a.nod);
    B.body.position.set(rest.body[0],rest.body[1]+bob-w*mix(.022,.040,trot)-.034*eat,shift+w*(1-trot)*.012*sin(ph));
    B.body.rotation.set(this.roll,w*(1-trot)*.018*cos(ph),pitch);
    B.pelvis.rotation.set(w*(1-trot)*.045*sin(ph-.5),0,0);B.chest.rotation.set(-w*(1-trot)*.03*sin(ph-.5),0,-.02*eat);
    B.udder.rotation.set(w*.07*sin(ph-1),0,w*.05*sin(2*ph-1));
    B.body.updateWorldMatrix(true,false);B.pelvis.updateWorldMatrix(false,false);B.chest.updateWorldMatrix(false,false);
    LEGS.forEach((l,i)=>this.leg(l,this.feet[i],pitch+(l.hind?0:B.chest.rotation.z)));
    // neck and head: down to the grass wherever it is, or up and looking
    const dx=hx-a.x,dz=hz-a.z,d=hypot(dx,dz),to=wrap(atan2(-dz,dx)-a.yaw),sees=d<17 && abs(to)<2.3 && eat<.5;
    this.look=near(this.look,sees?clamp(to,-1.15,1.15):.22*sin(t*.21+a.nod*3)*(1-w),sees?2.6:1.2,dt);
    this.wander=near(this.wander,eat*(.26*sin(t*.37+a.nod)+.12*sin(t*.93)),2,dt);
    const P=pitch+B.chest.rotation.z,y0=B.body.position.y+(rest.neck1[1]-rest.body[1])+(rest.neck1[0]-rest.body[0])*pitch;
    const long=this.long=1+.15*eat;                                             // the neck reaches as well as turns
    for(let i=1;i<4;i++){const q=rest[NECK[i]],o=rest[NECK[i-1]];B[NECK[i]].position.set((q[0]-o[0])*long,(q[1]-o[1])*long,0);}
    if(eat>.02) {
      const [fx]=this.reach(this.fit,P,y0),ax=a.x+c*fx*a.s,az=a.z-n*fx*a.s,floor=(ground(ax,az)-at)/a.s-fx*Math.tan(slope)+.022;
      let lo=.2,hi=1.9;for(let i=0;i<9;i++){const k=(lo+hi)/2;if(this.reach(k,P,y0)[1]>floor)lo=k;else hi=k;}
      this.fit=near(this.fit,(lo+hi)/2,8,dt);
    }
    let moo=0;if(this.call>=0){this.call+=dt;const q=this.call/this.callFor;moo=ease(0,.16,q)*ease(1.12,.72,q);if(q>1.12)this.call=-1;}
    const tug=eat*max(0,sin(t*1.9+a.nod))**6,nod=w*(1-eat)*mix(.045*sin(2*ph+.5),.05*sin(2*ph),trot),idle=(1-eat)*(1-w)*.022*sin(t*.53+a.nod),yaw=this.look*(1-eat),cry=moo*(1-.7*eat);
    const K=this.fit*eat-tug*.05,set=(b,z,y=0,x=0)=>B[b].rotation.set(x,y,z,'YZX');
    const low=-.10*w*(1-eat);
    set('neck1',-.80*K+low+nod*.5+idle-.10*cry,yaw*.24+this.wander*.4);set('neck2',-.44*K+nod*.3+idle-low*.3+.04*cry,yaw*.26+this.wander*.3);set('neck3',-.24*K-low*.3+.12*cry,yaw*.24+this.wander*.2);
    set('head',(-.50-P)*eat+1.48*this.fit*eat-nod*.6+tug*.13+.05*(1-eat)*(sees?1:0)+.34*cry,yaw*.26+this.wander*.2,-yaw*.10);
    // jaw: short bites at grass; the cud when her head is up, round and round, with a rest now and then
    const cud=(1-eat)*ease(-.75,-.5,sin(t*.13+a.nod))*(1-.6*trot);this.chew+=dt*TAU*mix(1.05,1.45,eat);
    const bite=max(eat*.8,cud)*(1-moo);B.jaw.rotation.set(0,bite*.085*cos(this.chew),-bite*.055*(1+sin(this.chew))-moo*(.25+.025*sin(t*31)),'YZX');B.jaw.position.z=bite*.007*cos(this.chew);
    // ears
    if((this.earIn-=dt)<0){this.earIn=.5+3.2*random();const q=(random()-.4)*1.1,w=random();if(w<.7)this.earGoal[0]=q;if(w>.3)this.earGoal[1]=q*(random()<.5?1:-.4);if(random()<.4)this.earGoal=[0,0];}
    [1,-1].forEach((s,i)=>{const q=this.ears[i]=near(this.ears[i],sees && random()>.02?.42:this.earGoal[i],11,dt);B[s>0?'earR':'earL'].rotation.set(s*(.10-.12*sin(t*.4+i)*.2+.25*eat),-s*q*.75,.12*q,'YXZ');});
    // lids
    if((this.blink-=dt)<-.24)this.blink=1.4+5*random();
    const shut=max(this.blink<0?sin(PI*clamp(-this.blink/.24)):0,.20*eat);
    for(const [b,s] of [['lidR',1],['lidL',-1]]){const u=EYE.axes.u;B[b].quaternion.setFromAxisAngle(V.set(u[0]*s,u[1]*s,u[2]),mix(-.42,.92,shut)*1);}
    // tail: hangs, swings with her hips, and goes after flies
    if(this.swish<=0 && random()<dt*.24){this.swish=1;this.side=random()<.5?-1:1;this.beats=1+(random()*2|0);}
    this.swish=max(0,this.swish-dt/(1.25*(this.beats??1)));
    const q=this.swish?sin((1-this.swish)*TAU*(this.beats??1))*this.side*ease(0,.2,this.swish)*ease(1,.85,this.swish):0,hang=w*.05*sin(ph-.8)+.02*sin(t*.8+a.nod);
    const goal=q*.62+hang;this.swayV+=((goal-this.sway)*95-this.swayV*11)*min(dt,.033);this.sway+=this.swayV*min(dt,.033);
    const late=this.swayV*.028,lift=-abs(this.sway)*.30-.10*trot;
    B.tail1.rotation.set(this.sway*.35,0,lift*.6-pitch-slope*.5);
    for(let i=2;i<7;i++)B['tail'+i].rotation.set(this.sway*(.42+.03*i)-late*(.10+.05*i),0,i<4?lift*.25:-lift*.12);
    this.u.uSway.value.set(0,0,0);this.u.uSway.value.z=clamp(this.swayV*.018,-.08,.08);
    this.settle();
  }
  dispose(){this.group.removeFromParent();this.skel.dispose();this.body.material.dispose();this.hair.material.dispose();}
}

// The looks of a herd: mostly black and white, now and then a red one.
export function looks(i,seed=0) {
  const r=dice(900+i*37+seed);for(let q=0;q<3;q++)r();
  const red=i%4===3;
  return {dark:red?new T.Color(.150,.043,.018):new T.Color(.0135,.0112,.0105),seed:new T.Vector3(r()*40,r()*40,r()*40),cover:mix(-.045,.085,r()),blaze:i%3===2?0:mix(.25,1,r()),pink:red?.9:r()*.75};
}
export function cowsOf(scene,count) {
  let kit=null,gone=false,shown=false,turn=0,warming=null;const herd=[];
  loadCow().then(k=>{if(gone)return;kit=k;for(let i=0;i<count;i++){const c=new Cow(scene,k,looks(i));c.group.visible=false;herd.push(c);}warming=scene.userData.warm?.([herd[0].group]);}).catch(e=>console.error('The cows did not load:',e));
  return {herd,get ready(){return !!kit;},show(on){shown=on;if(!on)for(const c of herd)c.group.visible=false;},
    // Past fifty metres each is moved every other frame.
    draw(all,dt,x,z){turn++;if(kit)herd.forEach((c,i)=>{const a=all[i];c.owed=(c.owed??0)+dt;c.group.visible=shown;if(c.feet && turn+i&1 && hypot(a.x-x,a.z-z)>50)return;c.pose(a,min(.05,c.owed),x,z);c.owed=0;});return !!kit;},
    // Ridden away from before their shaders are ready: out of sight now, thrown away once the compiler is done with them.
    dispose(){gone=true;const all=herd.splice(0),end=()=>{for(const c of all)c.dispose();};for(const c of all)c.group.removeFromParent();if(warming)warming.then(end,end);else end();}};
}
export {Cow};
