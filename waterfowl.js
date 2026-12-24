// The birds on the water: mallards and their ducklings, which swim about by themselves, and the shapes the herons and
// Mission 7's ducks are made from. Every bird faces +x with the water at y=0.
import * as T from 'three';
import {bank} from './valley.js';

const {PI,sin,cos,min,max,hypot,atan2,exp,abs,floor}=Math,TAU=2*PI;
const rgb=h=>new T.Color(h).toArray(),blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),step=(a,b,x)=>{const k=min(1,max(0,(x-a)/(b-a)));return k*k*(3-2*k);};
const BLACK=rgb(0x14110f),WHITE=rgb(0xf2eee2);

// Rounded shapes strung along the bird's middle: rows of [x, y, half width, half height]. paint(u,up,x,y) gives
// [colour, plumage 0..1, sheen 0..1]; up is -1 underneath and 1 on top.
class Bird {
  constructor(){this.p=[];this.c=[];this.w=[];this.i=[];}
  tube(rows,paint,rings=20,sides=16,z=0) {
    const path=new T.CatmullRomCurve3(rows.map(([x,y])=>new T.Vector3(x,y,0))),size=new T.CatmullRomCurve3(rows.map(([,,w,h])=>new T.Vector3(w,h,0))),from=this.p.length/3;
    for(let k=0;k<=rings;k++) {
      const u=k/rings,at=path.getPoint(u),s=size.getPoint(u),t=path.getTangent(u),l=hypot(t.x,t.y)||1,nx=-t.y/l,ny=t.x/l;
      for(let j=0;j<sides;j++) {
        const a=j*TAU/sides,H=max(.001,s.y)*sin(a),x=at.x+nx*H,y=at.y+ny*H;
        this.p.push(x,y,z+max(.001,s.x)*cos(a));
        const [c,plume=0,sheen=0]=paint(u,sin(a),x,y);this.c.push(...c);this.w.push(plume,sheen);
        if(k){const q=from+(k-1)*sides,e=q+sides,n=(j+1)%sides;this.i.push(q+j,e+j,q+n,q+n,e+j,e+n);}
      }
    }
    return this;
  }
  eyes(x,y,z,r,ring) {
    for(const s of [-1,1]) {
      if(ring)this.tube([[x-r*1.7,y,.001,.001],[x-r,y,r*.7,r*1.3],[x+r,y,r*.7,r*1.3],[x+r*1.7,y,.001,.001]],()=>[ring],6,8,s*(z-r*.25));
      this.tube([[x-r,y,.001,.001],[x-r*.6,y,r*.8,r*.8],[x+r*.6,y,r*.8,r*.8],[x+r,y,.001,.001]],()=>[BLACK,0,1],6,8,s*z);
      this.tube([[x+r*.1,y+r*.5,.001,.001],[x+r*.35,y+r*.5,r*.3,r*.3],[x+r*.6,y+r*.5,.001,.001]],()=>[[2,2,2]],4,6,s*(z+r*.62));
    }
    return this;
  }
  geometry() {
    const g=new T.BufferGeometry();g.setIndex(this.i);
    for(const [n,a,s] of [['position',this.p,3],['color',this.c,3],['wear',this.w,2]])g.setAttribute(n,new T.Float32BufferAttribute(a,s));
    g.computeVertexNormals();
    return g;
  }
}
const HULL=[[-.37,.150,.004,.003],[-.32,.128,.045,.012],[-.25,.090,.086,.046],[-.13,.048,.128,.100],[.02,.030,.146,.122],[.13,.036,.132,.122],[.21,.058,.098,.108],[.265,.088,.050,.072],[.285,.100,.004,.008]];
// The folded wing: a long drop lying along the flank, its tips crossing over the tail.
const wing=(b,paint)=>{for(const s of [-1,1])b.tube([[-.335,.142,.002,.004],[-.26,.128,.018,.026],[-.14,.105,.030,.058],[0,.088,.034,.072],[.10,.080,.026,.062],[.16,.078,.002,.006]],paint,16,10,s*.108);return b;};
const BILL=[[.050,.112,.020,.024],[.085,.104,.022,.017],[.125,.096,.026,.009],[.150,.094,.021,.007],[.160,.094,.003,.003]];
const SKULL=[[-.066,.118,.004,.006],[-.050,.124,.036,.040],[-.005,.133,.051,.055],[.036,.124,.043,.045],[.066,.110,.024,.026],[.072,.108,.004,.004]];
const NECK=[[-.045,-.075,.070,.075],[-.015,-.010,.060,.064],[-.006,.045,.045,.048],[-.004,.090,.043,.047],[.0,.125,.040,.044]];

function drake() {
  const grey=rgb(0xb9b4a6),back=rgb(0x7d6a55),brown=rgb(0x5a3a26),rump=rgb(0x16181a),tail=rgb(0xe9e4d6),dusk=rgb(0x8a7a66),blue=rgb(0x27408a),green=rgb(0x0c4a30),bill=rgb(0xd0b43a);
  const body=new Bird().tube(HULL,(u,up,x)=>{
    if(x<-.285)return [tail,.3];
    if(x<-.215)return [rump,.2,.5];
    const side=blend(grey,back,step(.35,.85,up));return [blend(side,brown,step(.115,.165,x)),.55+.3*step(.3,.8,up)];
  },30,20);
  wing(body,(u,up,x)=>x<-.125 && x>-.185 && up<.1 && up>-.75?[x<-.173 || x>-.137?WHITE:blue,.1,.8]:[x<-.2?rgb(0x4a4038):blend(dusk,grey,step(.2,-.6,up)),.8]);
  body.tube([[-.27,.140,.012,.010],[-.31,.172,.010,.008],[-.30,.198,.007,.006],[-.275,.192,.002,.002]],()=>[rump,0,.6],8,6);      // the curl above his tail
  const head=new Bird().tube(NECK,(u,up,x,y)=>y<.018?[brown,.5]:y<.036?[WHITE]:[green,0,1],34,16).tube(SKULL,()=>[green,0,1],16,16).tube(BILL,(u)=>[u>.86?BLACK:bill,0,.3],10,10).eyes(.024,.143,.0465,.0062);
  return {body:body.geometry(),head:head.geometry()};
}
function mallardHen() {
  const buff=rgb(0xa98253),dark=rgb(0x5c3f27),pale=rgb(0xcaa878),blue=rgb(0x27408a),bill=rgb(0xc77a32),crown=rgb(0x4a3524);
  const body=wing(new Bird().tube(HULL,(u,up,x)=>[x<-.29?pale:blend(blend(pale,buff,step(-.9,-.1,up)),dark,.55*step(.3,.95,up)),1],30,20),
    (u,up,x)=>x<-.125 && x>-.185 && up<.1 && up>-.75?[x<-.173 || x>-.137?WHITE:blue,.1,.8]:[blend(dark,buff,.45),1]);
  const head=new Bird().tube(NECK,(u,up,x,y)=>[blend(buff,pale,step(0,.10,y)*.6),.7],22,16).tube(SKULL,(u,up,x,y)=>[y>.158 || abs(y-.137)<.007 && x<.05?crown:blend(pale,buff,.4),.35],20,20).tube(BILL,(u,up)=>[up>.4&&u<.7?rgb(0x6b4a2a):bill,0,.3],10,10).eyes(.024,.144,.0465,.0062);
  return {body:body.geometry(),head:head.geometry()};
}
// Down, not feathers. fluff on the breast and face, cap over the crown and back.
export function duckling(fluff=0xf2cf55,cap=0x6a5130) {
  const f=rgb(fluff),c=rgb(cap),b=rgb(0x8a6a4a);
  const body=new Bird().tube([[-.135,.075,.004,.004],[-.115,.066,.030,.026],[-.06,.040,.062,.056],[.01,.030,.070,.064],[.065,.040,.056,.058],[.10,.056,.026,.034],[.11,.060,.003,.004]],(u,up,x)=>[blend(f,c,step(.35,.75,up)*step(.08,.02,x)),.25],18,14);
  for(const s of [-1,1])body.tube([[-.055,.062,.002,.003],[-.03,.058,.010,.018],[.02,.054,.011,.020],[.04,.054,.002,.003]],()=>[blend(f,c,.45),.25],8,8,s*.062);
  const head=new Bird().tube([[-.02,-.045,.036,.038],[0,-.005,.030,.032],[.004,.03,.028,.030],[.006,.05,.02,.02]],()=>[f,.2],10,12).tube([[-.046,.052,.003,.004],[-.034,.056,.028,.031],[0,.062,.042,.044],[.030,.056,.034,.034],[.048,.048,.012,.014]],(u,up,x,y)=>[y>.088?c:f,.2],16,16)
    .tube([[.040,.047,.012,.013],[.060,.043,.012,.007],[.082,.040,.011,.004],[.088,.040,.002,.002]],()=>[b,0,.3],8,8).eyes(.020,.071,.0365,.0052);
  return {body:body.geometry(),head:head.geometry()};
}
// Where each head is hung, in the body's frame.
export const nape={drake:[.205,.115],hen:[.205,.115],chick:[.072,.085]};

function greyHeron() {
  const slate=rgb(0x71899b),pale=rgb(0xc9d0d2),ink=rgb(0x232b33),white=rgb(0xf0ede2),gold=rgb(0xe0a032);
  const body=new Bird().tube([[-.56,-.115,.006,.004],[-.44,-.065,.052,.026],[-.24,.012,.120,.098],[0,.046,.158,.148],[.15,.070,.138,.138],[.25,.118,.084,.092],[.31,.165,.045,.050]],(u,up,x)=>[blend(blend(white,pale,step(-.8,-.2,up)),slate,step(-.25,.25,up)),.85],30,20);
  for(const s of [-1,1])body.tube([[-.50,-.070,.003,.010],[-.34,-.010,.022,.070],[-.10,.040,.036,.118],[.08,.070,.032,.100],[.17,.090,.003,.012]],(u,up,x)=>[u<.42?blend(ink,slate,step(.05,.42,u)):x>.09?ink:slate,1],18,12,s*.128);
  for(let k=0;k<5;k++)body.tube([[.24,.10-.02*k,.010,.012],[.25-.02*k,.0-.02*k,.008,.010],[.20-.03*k,-.13-.02*k,.001,.001]],()=>[white,.2],8,5,(k-2)*.026);      // loose plumes on his breast
  const head=new Bird().tube([[-.075,-.012,.006,.006],[-.050,0,.034,.038],[.010,.008,.044,.047],[.070,-.002,.033,.034],[.125,-.012,.018,.019]],(u,up,x,y)=>[y>.022 && x<.06?ink:white,.2],18,16)
    .tube([[.090,-.010,.020,.022],[.20,-.020,.0135,.0155],[.34,-.032,.0075,.0085],[.47,-.042,.001,.001]],(u,up)=>[blend(gold,rgb(0x8a6a35),step(.2,.8,up)*.6),0,.35],14,10).eyes(.052,.012,.036,.0085,rgb(0xf0c838));
  for(const s of [-1,1])head.tube([[0,.045,.010,.008],[-.10,.036,.008,.007],[-.20,.004,.005,.004],[-.31,-.060,.001,.001]],()=>[ink,0,.3],10,6,s*.012);
  return {body:body.geometry(),head:head.geometry()};
}

let made;
export function shapes() {
  return made??={drake:drake(),hen:mallardHen(),chick:duckling(),heron:greyHeron()};
}
// Feathers lie in rows, each with a paler edge; a drake's head turns from green to violet as the light slides over it.
export const plumage=new T.MeshLambertMaterial({vertexColors:true});
plumage.customProgramCacheKey=()=>'plumage';
plumage.onBeforeCompile=sh=>{
  sh.vertexShader='attribute vec2 wear;varying vec2 coat;varying vec3 lain;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coat=wear;lain=position;');
  sh.fragmentShader='varying vec2 coat;varying vec3 lain;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(coat.x>.01) {
      vec2 q=vec2(-lain.x*34.,atan(lain.z,lain.y-.02)*6.4);float row=floor(q.x);q.y+=.5*mod(row,2.);
      float along=fract(q.x),d=length(vec2((fract(q.y)-.5)*1.5,along)),rim=smoothstep(.62,.80,d)*smoothstep(1.02,.86,d);
      float shaft=smoothstep(.09,.0,abs(fract(q.y)-.5))*(1.-along);
      float near=coat.x*(1.-smoothstep(9.,20.,vFogDepth));
      diffuseColor.rgb*=1.+near*(.75*rim-.42*(1.-along)*smoothstep(.75,.2,d)-.16*shaft);
    }`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    float skim=1.-saturate(dot(normal,geometryViewDir));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*RECIPROCAL_PI*.35*skim;
    #if NUM_DIR_LIGHTS > 0
      vec3 half_=normalize(directionalLights[0].direction+geometryViewDir);float gleam=pow(saturate(dot(normal,half_)),26.);
      reflectedLight.directDiffuse+=directionalLights[0].color*coat.y*gleam*mix(vec3(.10,.42,.22),vec3(.22,.14,.55),smoothstep(.25,.7,skim))*.35;
    #endif`);
};
// What a swimming bird does to the water: two lines spreading behind, small rings when it only sits there.
const clock={value:0};
const wash=new T.MeshLambertMaterial({transparent:true,depthWrite:false});wash.customProgramCacheKey=()=>'wash';
wash.onBeforeCompile=sh=>{
  sh.uniforms.clock=clock;
  sh.vertexShader='varying vec2 behind;varying vec3 how;\n'+sh.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n behind=position.xz;how=instanceColor;vColor=vec3(1.);');
  sh.fragmentShader='uniform float clock;varying vec2 behind;varying vec3 how;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    float x=-behind.x,z=abs(behind.y),arm=.11+.34*max(0.,x),wide=.018+.028*max(0.,x);
    float line=exp(-pow((z-arm)/wide,2.))+.5*exp(-pow((z-arm*.62)/wide,2.));
    line*=smoothstep(-.12,.15,x)*smoothstep(2.3,.5,x)*(.75+.25*sin(x*17.-clock*3.));
    float d=length(vec2(behind.x*.72,behind.y*1.25)),ring=smoothstep(.55,1.,sin(d*34.-clock*4.6+how.z*6.))*smoothstep(.95,.22,d)*smoothstep(.12,.2,d);
    diffuseColor=vec4(.82,.90,.92,clamp(line*how.x*.75+ring*how.y*.30,0.,.8)*(1.-smoothstep(30.,55.,vFogDepth)));
    if(diffuseColor.a<.004)discard;`);
};
let sheet;

// birds: [kind, x, z] in the site's frame; ducklings swim after the hen named before them. Call the result every frame.
export function mallards(site,birds) {
  const kinds=shapes(),scale={drake:1.12,hen:1.04,chick:1},all=[],meshes=[];let seed=4177,last=-1,shown=false;
  const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;},wet=(x,z)=>bank(x+site.position.x,z+site.position.z)<-1.15;
  let lead=null;
  for(const [kind,x,z] of birds) {
    const d={kind,x,z,home:[x,z],yaw:r()*TAU,v:0,goal:null,until:r()*6,dab:-9,look:0,seek:0,phase:r()*TAU,after:kind==='chick'?lead:null};
    if(kind!=='drake')lead=d;all.push(d);
  }
  const put={};
  for(const kind of new Set(all.map(d=>d.kind)))put[kind]=['body','head'].map(part=>{
    const m=new T.InstancedMesh(kinds[kind][part],plumage,all.filter(d=>d.kind===kind).length);m.castShadow=true;m.layers.enable(1);meshes.push(m);return m;});
  sheet??=(()=>{const g=new T.PlaneGeometry(3,2,1,1).rotateX(-PI/2).translate(-.95,0,0);return g;})();
  const wake=new T.InstancedMesh(sheet,wash,all.length);wake.renderOrder=3;meshes.push(wake);
  const middle=new T.Vector3(all.reduce((s,d)=>s+d.x,0)/all.length,-1,all.reduce((s,d)=>s+d.z,0)/all.length);
  const spread=max(...all.map(d=>hypot(d.x-middle.x,d.z-middle.z)))+16;
  for(const m of meshes){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.boundingSphere=new T.Sphere(middle,spread);m.visible=false;}
  const body=new T.Object3D(),head=new T.Object3D(),tone=new T.Color();body.rotation.order=head.rotation.order='YZX';
  const turn=(d,to,k)=>{const a=atan2(sin(to-d.yaw),cos(to-d.yaw));d.yaw+=a*k;return abs(a);};

  function swim(d,t,dt,hx,hz) {
    const u=d.x-hx,w=d.z-hz,near=hypot(u,w);let tx,tz,fast=0;
    if(d.after) {                                          // ducklings: the tail of whoever is in front
      const L=d.after,gap=L.kind==='chick'?.34:.52;tx=L.x-cos(L.yaw)*gap;tz=L.z+sin(L.yaw)*gap;const l=hypot(tx-d.x,tz-d.z);
      fast=l<.07?0:min(2.4,l*2.2);
    } else if(near<6.5) {                                  // make room for the horse
      tx=d.x+u/near*4;tz=d.z+w/near*4;fast=near<3?2.1:1.15;d.dab=-9;d.until=t+1;d.goal=null;
      if(!wet(d.x+u/near*1.2,d.z+w/near*1.2)){const s=sin(d.phase)>0?1:-1;tx=d.x-s*w/near*4;tz=d.z+s*u/near*4;}
    } else if(t>d.until) {
      if(!d.goal){for(let k=0;k<6 && !d.goal;k++){const a=r()*TAU,l=1.5+5*r(),x=d.home[0]+cos(a)*l,z=d.home[1]+sin(a)*l;if(wet(x,z)&&wet((x+d.x)/2,(z+d.z)/2))d.goal=[x,z];}if(!d.goal)d.goal=d.home;}
      [tx,tz]=d.goal;fast=.42;
      if(hypot(tx-d.x,tz-d.z)<.35){d.goal=null;d.until=t+3+7*r();if(r()<.55)d.dab=t+.8;fast=0;}
    }
    if(fast) {
      const off=turn(d,atan2(-(tz-d.z),tx-d.x),1-exp(-(d.after?6:fast>1?5:1.5)*dt));fast*=max(.25,cos(min(1.4,off)));
    }
    d.v+=(fast-d.v)*(1-exp(-(fast>d.v?3:1.3)*dt));
    let x=d.x+cos(d.yaw)*d.v*dt,z=d.z-sin(d.yaw)*d.v*dt;
    for(const o of all)if(o!==d && !d.after && !o.after){const a=x-o.x,b=z-o.z,l=hypot(a,b);if(l<.75 && l>.001){x+=a/l*(.75-l)*.06;z+=b/l*(.75-l)*.06;}}
    if(wet(x,z) || d.after){d.x=x;d.z=z;}
    else {d.v*=.8;d.goal=d.home;turn(d,atan2(-(d.home[1]-d.z),d.home[0]-d.x),1-exp(-3*dt));if(!wet(d.x,d.z)){d.x+=(d.home[0]-d.x)*dt*.4;d.z+=(d.home[1]-d.z)*dt*.4;}}
    // Turn an eye on him as he comes by; otherwise look about.
    let want=near<15?atan2(sin(atan2(w,-u)-d.yaw),cos(atan2(w,-u)-d.yaw))*.75:t>d.seek?(d.seek=t+1.5+4*r(),d.glance=(r()-.5)*2.2):d.glance??0;
    want=max(-1.35,min(1.35,want));d.look+=(want*(d.v>.9?.2:1)-d.look)*(1-exp(-5*dt));
  }
  return (t,hx,hz)=>{
    if(!shown) {
      shown=true;const add=()=>{for(const m of meshes)site.add(m);},warm=site.parent?.userData.warm;
      if(warm && !plumage.userData.warm){plumage.userData.warm=true;warm(meshes).then(add,add);}else add();
    }
    hx-=site.position.x;hz-=site.position.z;const near=hypot(hx-middle.x,hz-middle.z)<120+spread;
    for(const m of meshes)m.visible=near;
    const dt=last<0?0:min(.05,max(0,t-last));last=t;if(!near)return;
    clock.value=t;const n={drake:0,hen:0,chick:0};
    all.forEach((d,i)=>{
      swim(d,t,dt,hx,hz);
      const s=scale[d.kind],k=n[d.kind]++,small=d.kind==='chick',e=t-d.dab,dab=small?0:step(0,.55,e)*step(3.2,2.5,e),run=min(1,d.v);
      body.position.set(d.x,-1-(small?.022:.040)+.012*sin(t*1.9+d.phase)+.012*run*sin(t*9+d.phase)-.055*dab,d.z);
      body.rotation.set(.035*sin(t*1.3+d.phase)+.10*dab*sin(t*7),d.yaw,.02*sin(t*2.3+d.phase)+.09*max(0,run-.6)-1.42*dab);body.scale.setScalar(s);body.updateMatrix();
      const [a,b]=nape[d.kind];
      head.position.set(a+.012*run*sin(t*8.5+d.phase),b-.012*run,0);head.rotation.set(0,d.look*(1-dab),-.16*run+.05*sin(t*.8+d.phase)-.5*dab);head.updateMatrix();head.matrix.premultiply(body.matrix);
      put[d.kind][0].setMatrixAt(k,body.matrix);put[d.kind][1].setMatrixAt(k,head.matrix);
      body.position.y=-.972;body.rotation.set(0,d.yaw,0);body.scale.setScalar(small?.42:1);body.updateMatrix();wake.setMatrixAt(i,body.matrix);
      wake.setColorAt(i,tone.setRGB(min(1,d.v*1.5),max(.25,dab)*(1-.7*run),d.phase/TAU));
    });
    for(const m of meshes)m.instanceMatrix.needsUpdate=true;wake.instanceColor.needsUpdate=true;
  };
}
