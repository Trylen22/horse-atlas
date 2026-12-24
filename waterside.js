// What grows by the water: cattails, water lilies, and the weeping willows at the fords.
import * as T from 'three';
import {reed,through} from './scenery.js';
import {gust} from './terrain.js';
import {veil} from './trees.js';
import {Shape,limb,bark,haze} from './blossom.js';

const {PI,sin,cos,sqrt,max,min}=Math,TAU=2*PI,V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);

// Plants in the flowers' material: every corner has its own colour (`part` 1), and height 0..1 is how far it bows.
class Plant {
  constructor(){this.p=[];this.n=[];this.c=[];this.k=[];}
  tri(corners,colours,soft=.6) {
    const [a,b,c]=corners,n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();if(n.y<0)n.negate();n.lerp(up,soft).normalize();
    corners.forEach((v,i)=>{this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(...colours[i]);this.k.push(1);});
  }
  geometry() {
    const g=new T.BufferGeometry();
    for(const [name,list,size] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['part',this.k,1]])g.setAttribute(name,new T.Float32BufferAttribute(list,size));
    return g;
  }
}
const tone=(c,l)=>c.map(v=>v*l);

function cattails() {
  const m=new Plant(),leaf=[.17,.30,.055],dry=[.46,.36,.13],head=[.115,.042,.014],straw=[.62,.46,.20];
  for(let i=0;i<13;i++) {                                  // long blades, some folded over at the top
    const a=i*2.39996,d=V(cos(a),0,sin(a)),w=V(-d.z,0,d.x),R=.02+.012*i,h=.62+.36*((i*5)%7)/6,lean=.10+.035*((i*3)%5),fold=i%4===2;
    const on=t=>V(d.x*(R+lean*t*t+(fold&&t>.7?.10*(t-.7)/.3:0)),h*(fold&&t>.7?.7-(t-.7)*.45:t),d.z*(R+lean*t*t+(fold&&t>.7?.10*(t-.7)/.3:0))),c=i%5===4?dry:leaf;
    const cuts=[0,.4,.72,1],wide=[.011,.014,.011,0];
    for(let k=0;k<3;k++) {
      const p=on(cuts[k]),q=on(cuts[k+1]),s=w.clone().multiplyScalar(wide[k]),e=w.clone().multiplyScalar(wide[k+1]),l=tone(c,.45+.85*cuts[k]),L=tone(c,.45+.85*cuts[k+1]);
      m.tri([p.clone().sub(s),p.clone().add(s),q.clone().add(e)],[l,l,L]);if(k<2)m.tri([p.clone().sub(s),q.clone().add(e),q.clone().sub(e)],[l,L,L]);
    }
  }
  for(const [i,h] of [.98,.86,.76].entries()) {            // the brown heads, on stalks, with a dry spike above
    const a=i*2.1+.4,d=V(cos(a),0,sin(a)),on=y=>V(d.x*(.05+.05*y*y),y,d.z*(.05+.05*y*y)),n=5;
    const tube=(y0,y1,r0,r1,c0,c1)=>{for(let k=0;k<n;k++){const e=k*TAU/n,f=(k+1)*TAU/n,at=(y,r,b)=>on(y).add(V(cos(b)*r,0,sin(b)*r)),A=at(y0,r0,e),B=at(y0,r0,f),C=at(y1,r1,f),D=at(y1,r1,e);if(r0)m.tri([A,B,C],[c0,c0,c1],.15);if(r1)m.tri([A,C,D],[c0,c1,c1],.15);}};
    const w=V(-d.z,0,d.x).multiplyScalar(.005);m.tri([on(0).sub(w),on(0).add(w),on(h*.8)],[tone(leaf,.5),tone(leaf,.5),straw]);
    tube(h*.785,h*.80,.004,.0165,head,head);tube(h*.80,h*.93,.0165,.0165,tone(head,.85),tone(head,1.5));tube(h*.93,h*.945,.0165,.003,tone(head,1.7),head);
    m.tri([on(h*.94).sub(w),on(h*.94).add(w),on(h*1.03)],[straw,straw,straw]);
  }
  return m.geometry();
}
// Four round leaves lying on the water, each with its notch; `open` adds the flower.
function lily(open) {
  const m=new Plant();
  for(const [i,[x,z,R]] of [[0,0,.27],[.44,.16,.21],[-.20,.42,.24],[-.32,-.30,.17]].entries()) {
    const n=11,a0=i*1.9,c=V(x,.010+.003*i,z),rim=k=>{const a=a0+.16+k*(TAU-.32)/n;return V(x+cos(a)*R,.016+.003*i+.010*sin(k*2.1+i),z+sin(a)*R);};
    for(let k=0;k<n;k++){const l=.85+.30*(k%2);m.tri([c,rim(k),rim(k+1)],[tone([.10,.20,.045],1),tone([.15,.29,.06],l),tone([.15,.29,.06],l)],.9);}
  }
  if(open)for(const [ring,n,len,rise,c] of [[0,8,.17,.045,[.95,.66,.74]],[1,7,.145,.10,[1,.84,.88]],[2,5,.09,.13,[1,.95,.93]]])
    for(let k=0;k<n;k++) {
      const a=k*TAU/n+ring*.4,d=V(cos(a),0,sin(a)),w=V(-d.z,0,d.x).multiplyScalar(.036-.006*ring),o=V(.10,.03,.02),mid=o.clone().addScaledVector(d,len*.6).add(V(0,rise*.75,0)),tip=o.clone().addScaledVector(d,len).add(V(0,rise*1.35,0));
      m.tri([o,mid.clone().sub(w),mid.clone().add(w)],[[.9,.72,.30],c,c],.6);m.tri([mid.clone().sub(w),tip,mid.clone().add(w)],[c,tone(c,1.1),c],.6);
    }
  return m.geometry();
}

// Collects plants, then makes one draw for each kind in each 48 m square, so a long shore is drawn only where he looks.
let shapes;
export function bank(site) {
  shapes??={cattail:cattails(),lily:lily(false),lotus:lily(true)};
  const cells=new Map(),o=new T.Object3D();let turn=0;
  return {
    plant(kind,x,y,z,size,height,tint) {
      const id=kind+Math.floor(x/48)+','+Math.floor(z/48);if(!cells.has(id))cells.set(id,[kind,[]]);
      o.position.set(x,y,z);o.rotation.y=turn+=2.39996;o.scale.set(size,height,size);o.updateMatrix();cells.get(id)[1].push([o.matrix.clone(),new T.Color(tint)]);
    },
    finish() {
      for(const [kind,list] of cells.values()) {
        const mesh=new T.InstancedMesh(shapes[kind],reed,list.length);list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
        mesh.castShadow=kind==='cattail';mesh.receiveShadow=true;mesh.layers.enable(1);site.add(mesh);
      }
      cells.clear();
    }
  };
}

// Willow leaves on their hanging twigs, two curtains side by side.
function* leaves(r) {
  const cv=document.createElement('canvas');cv.width=512;cv.height=1024;const g=cv.getContext('2d',{willReadFrequently:true});
  for(const ox of [0,256])for(let s=0;s<6;s++) {
    const x0=ox+34+s*37+8*r(),end=1010-(s%3)*120-90*r(),w=5+7*r(),p=r()*6,X=y=>x0+w*sin(y*.007+p)*min(1,y/200);
    g.strokeStyle='#6f6a2c';g.lineWidth=2.6;g.beginPath();g.moveTo(X(0),0);for(let y=20;y<end;y+=20)g.lineTo(X(y),y);g.stroke();
    for(let y=6;y<end;y+=11+5*r()) {
      const side=r()<.5?-1:1,len=(38+22*r())*(1-.35*(y/end)**3),a=PI/2-side*(.28+.42*r()),l=33+17*r()+7*y/1024;
      g.save();g.translate(X(y),y);g.rotate(a);g.fillStyle=`hsl(${72+17*r()} ${40+12*r()}% ${l-4}%)`;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.4,-6.5,len,0);g.quadraticCurveTo(len*.4,6.5,0,0);g.fill();g.restore();
    }
    yield;
  }
  const im=g.getImageData(0,0,512,1024),d=im.data;for(let i=0;i<d.length;i+=4)if(d[i+3]<8){d[i]=124;d[i+1]=140;d[i+2]=48;}g.putImageData(im,0,0);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function curtain(map) {
  const m=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.40,side:T.DoubleSide,alphaToCoverage:true});m.shadowSide=T.DoubleSide;
  m.customProgramCacheKey=()=>'willow curtain';
  m.onBeforeCompile=sh=>{
    sh.uniforms.breeze=through.clock;sh.uniforms.focus=through.focus;
    sh.vertexShader='attribute float hang;uniform vec2 focus;uniform float breeze;varying float open;\n'+through.glsl+gust+sh.vertexShader.replace('#include <project_vertex>',`
      vec3 at=(modelMatrix*vec4(transformed,1.)).xyz;
      // Each strand swings from where it is tied, and the whole curtain streams when a gust comes through.
      vec2 sway=vec2(.83,.56)*(gust(at.xz*.6)*.16+.018*sin(breeze*1.3+at.x*.8+at.z*.5))+vec2(-.56,.83)*.022*sin(breeze*.9+at.z*1.1);
      sway*=hang;
      // It parts for him as he walks through.
      vec2 aside=at.xz-focus;float d=length(aside);sway+=aside/(.3+d)*1.1*(1.-smoothstep(.3,1.9,d))*min(1.,hang*.6);
      transformed.xz+=transpose(mat2(modelMatrix[0].xz,modelMatrix[2].xz))*sway; transformed.y+=.10*dot(sway,sway);
      open=min(clearView(at.xz,1.1),smoothstep(.8,3.,distance(at,cameraPosition)));
      #include <project_vertex>`);
    sh.fragmentShader='varying float open;\n'+veil+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(open<.02)discard;`)
      // Small copies of the picture thin the leaves away; give the far curtain its body back.
      .replace('#include <alphatest_fragment>',`
      vec2 px=vMapUv*vec2(512.,1024.); float small=.5*log2(max(1.,max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));
      diffuseColor.a*=1.+.32*small;
      #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>','diffuseColor.a*=veil(open);\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        vec3 sun=directionalLights[0].direction; float behind=max(0.,dot(sun,-geometryViewDir));
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*(.26*(1.-max(0.,dot(normal,sun)))+1.1*behind*behind*behind);
      #endif`).replace('#include <fog_fragment>',haze);
  };
  return m;
}
function* willow() {
  let seed=4409;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const wood=new Shape(),leaf=new Shape(),hang=[],crown=d=>7.1-.105*d*d;
  limb(wood,[V(0,-.3,0),V(.10,.8,.04),V(-.06,1.9,.05),V(.05,2.9,0),V(.02,3.9,.04),V(.10,5.2,0)],.60,.16,14,.8);yield;
  for(let i=0;i<7;i++) {
    const a=i*TAU/7+.4*r(),R=2.4+1.2*r(),p=(d,y)=>V(cos(a+d*.08)*d,y,sin(a+d*.08)*d);
    limb(wood,[p(-.05,1.9+.16*(i%4)),p(.62,3.7+.4*r()),p(R*.55,crown(R*.55)-.75),p(R,crown(R)-.35)],.25,.02,8);
    const b=a+.45;limb(wood,[p(.5,3.7),V(cos(b)*1.2,5,sin(b)*1.2),V(cos(b)*2,crown(2)-.3,sin(b)*2)],.12,.015,6);yield;
  }
  const count=250;
  for(let i=0;i<count;i++) {
    if(i%25===0)yield;
    const a=i*2.39996,d=4.1*sqrt((i+.5)/count),out=V(cos(a),0,sin(a)),side=V(-out.z,0,out.x),y0=crown(d)+.25*r(),low=d>2.4?.55+1.7*r()*r():2.6+1.6*r(),L=y0-low,far=.55+.55*r();
    const twist=(r()-.5)*1.3,wide=.36+.16*r(),flat=side.clone().multiplyScalar(cos(twist)).addScaledVector(out,sin(twist)),cell=i%2*.5,l0=(.36+.60*(d/4.1)**1.7)*(.80+.32*r()),n=out.clone().multiplyScalar(.75).add(up.clone().multiplyScalar(.65)).normalize();
    let last;const steps=7;
    for(let k=0;k<=steps;k++) {
      const t=k/steps,p=out.clone().multiplyScalar(d-.25+far*(1-Math.exp(-3.4*t)));p.y=y0+.30*sin(min(1,t*3.2)*PI)*(1-t)-L*t**1.25;p.addScaledVector(side,.16*sin(t*3+i));
      const w=wide*(.55+.45*min(1,t*4)),l=l0*(1.10-.32*sin(t*PI)+.10*t),c=[l,l*(1-.02*(i%3)),l*(.92+.1*(i%2))];
      const A=leaf.corner(p.clone().addScaledVector(flat,-w),n,c,[cell+.02,1-t]),B=leaf.corner(p.clone().addScaledVector(flat,w),n,c,[cell+.48,1-t]);hang.push(t*L,t*L);
      if(last)leaf.quad(last[0],last[1],B,A);last=[A,B];
    }
  }
  const map=yield* leaves(r),g=leaf.geometry();g.setAttribute('hang',new T.Float32BufferAttribute(hang,1));yield;
  return [[wood.geometry(),bark(0x9c8a70,3)],[g,curtain(map)]];
}
// Made a little at a time, once, for all the fords. Call what it returns once a frame.
let kept,job;
export function willows(site,spots) {
  let put=false;
  return ()=>{
    if(put)return;
    if(!kept) {
      job??=willow();const from=performance.now();let step;
      do step=job.next(); while(!step.done && performance.now()-from<2.5);
      if(!step.done)return;
      kept=step.value;job=null;
    }
    put=true;
    const meshes=spots.flatMap(([x,y,z,turn,size])=>kept.map(([g,m],i)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=turn;o.scale.setScalar(size);o.castShadow=true;o.receiveShadow=i===0;o.layers.enable(1);return o;}));
    const show=()=>{for(const o of meshes)site.add(o);},warm=site.parent?.userData.warm;
    if(warm && !kept.warm){kept.warm=true;warm(meshes).then(show,show);}else show();
  };
}
