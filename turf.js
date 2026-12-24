// What his feet do to the ground: dust off a dry trail, clods and torn grass
// at speed, wet lumps by the water, and the prints he leaves behind him.
// Two draw calls. Every particle's flight is worked out in the vertex shader
// from its launch, so nothing is updated per frame but the clock.
import * as T from 'three';
import {snow,frost} from './snow.js';

const DUST=0, CLOD=1, BLADE=2, DROP=3, LOTS=360, PRINTS=220, KEEP=75;   // KEEP: seconds a print lasts
const DEEP=900, STAY=420;                                              // the same two in snow, where he can come back and find where he went
const rnd=(a,b)=>a+(b-a)*Math.random(),min1=x=>Math.min(1,x),abs=Math.abs;

function hoofprint() {
  const c=document.createElement('canvas'); c.width=c.height=64;
  const g=c.getContext('2d');
  g.translate(32,32); g.lineCap='round';
  // toe toward +x; the open heel and the V of the frog behind it
  g.fillStyle='rgba(255,255,255,.34)'; g.beginPath(); g.ellipse(2,0,20,19,0,0,7); g.fill();
  g.strokeStyle='#fff'; g.lineWidth=7;
  g.beginPath(); g.ellipse(2,0,20,19,0,-2.45,2.45); g.stroke();
  g.lineWidth=4; g.beginPath(); g.moveTo(-15,-6); g.lineTo(2,0); g.lineTo(-15,6); g.stroke();
  const t=new T.CanvasTexture(c); t.anisotropy=4; return t;
}

// region: the valley, or null on the open pasture. firm(x,z): boards, stone, water.
// wet(): how wet a shower has left everything (weather.js).
export function turf(scene,region,firm,wet=()=>0) {
  const quad=new T.PlaneGeometry(2,2);
  const make=(geometry,count,fields,material,name)=>{
    const g=new T.InstancedBufferGeometry();
    g.index=geometry.index;
    for(const k of ['position','uv']) g.setAttribute(k,geometry.attributes[k]);
    const a={};
    for(const [k,n] of Object.entries(fields)) {
      a[k]=new T.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage);
      g.setAttribute(k,a[k]);
    }
    a.info.array.fill(-1e4);
    g.instanceCount=count;
    const m=new T.Mesh(g,material); m.frustumCulled=false; m.name=name; scene.add(m);
    return {m,a,count,next:0,dirty:false};
  };
  const u={now:{value:0},light:{value:new T.Color(1,1,1)}};
  const tail=`#include <tonemapping_fragment>
    #include <colorspace_fragment>`;

  const bits=make(quad,LOTS,{from:3,speed:3,info:4,shade:4},new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 from,speed; attribute vec4 info,shade; uniform float now;
      varying vec2 q; varying vec4 c; varying float kind;
      void main(){
        float t=now-info.x, k=t/info.y; kind=info.w; q=uv*2.-1.;
        if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p; float size, a=shade.a;
        if(kind<.5){                                  // dust: stops in its own drag, then drifts up and thins
          float d=1.-exp(-3.2*t);
          p=from+speed*d/3.2+vec3(.22,.16,.1)*t;
          size=info.z*(.35+1.5*sqrt(k)); a*=smoothstep(0.,.08,k)*(1.-k)*(1.-k);
        }else{                                        // thrown: a plain arc, then it lies where it fell
          float land=info.y-.7, s=min(t,land);
          p=from+speed*s-vec3(0.,4.905*s*s,0.);
          size=info.z; a*=1.-smoothstep(land,info.y,t);
          float w=s*(9.+7.*fract(from.x*13.1)), co=cos(w), si=sin(w);
          vec2 o=position.xy*(kind>1.5?vec2(.22,1.):vec2(1.,.72));
          vec4 e=viewMatrix*vec4(p,1.);
          if(kind>2.5){                               // water: drawn out along its flight, and gone where it falls
            vec2 go=(viewMatrix*vec4(speed-vec3(0.,9.81*s,0.),0.)).xy; float fast=length(go); go=fast>.01?go/fast:vec2(0.,1.);
            o=go*position.y*(1.+.45*fast)+vec2(go.y,-go.x)*position.x; co=1.; si=0.; a*=step(t,land);
          }
          e.xy+=mat2(co,si,-si,co)*o*size;
          c=vec4(shade.rgb,a); gl_Position=projectionMatrix*e; return;
        }
        vec4 e=viewMatrix*vec4(p,1.); e.xy+=position.xy*size;
        a*=smoothstep(.4,2.2,-e.z);
        c=vec4(shade.rgb,a); gl_Position=projectionMatrix*e;
      }`,
    fragmentShader:`uniform vec3 light; varying vec2 q; varying vec4 c; varying float kind;
      void main(){
        float a=c.a; vec3 col=c.rgb;
        if(kind<.5){float f=max(0.,1.-dot(q,q)); a*=f*f; col*=1.+.18*q.y;}
        else if(kind>2.5){float f=dot(q,q); if(f>1.)discard; a*=1.-smoothstep(.35,1.,f); col*=.82+.42*smoothstep(-.6,.7,q.y);}
        else if(kind<1.5){if(abs(q.x)+abs(q.y)*.8+.35*q.x*q.y>.98)discard; col*=.78+.34*step(0.,q.y+.4*q.x);}
        gl_FragColor=vec4(col*light,a);
        ${tail}
      }`
  }),'turf bits');
  bits.m.renderOrder=6;

  const keep={value:KEEP},lean2={value:new T.Vector2(1,0)};
  const flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const prints=make(flat,DEEP,{from:3,info:4,lean:3},new T.ShaderMaterial({
    uniforms:{...u,map:{value:hoofprint()},frost,keep,lean2},transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:`attribute vec3 from,lean; attribute vec4 info; uniform float now,keep; uniform vec2 lean2; varying vec2 q,low; varying float a;
      void main(){
        float t=now-info.x; q=uv; a=info.w*(1.-smoothstep(keep*.6,keep,t));
        if(t<0.||a<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float co=cos(info.y), si=sin(info.y);
        vec3 o=position*info.z; o=vec3(co*o.x+si*o.z,0.,-si*o.x+co*o.z);
        low=vec2(co*lean2.x-si*lean2.y,-(si*lean2.x+co*lean2.y));                // where the light comes from, in the print's own frame
        o.y=-(lean.x*o.x+lean.z*o.z)/lean.y;
        vec4 e=viewMatrix*vec4(from+o,1.);
        a*=1.-smoothstep(22.,38.,-e.z);
        gl_Position=projectionMatrix*e;
      }`,
    fragmentShader:`uniform sampler2D map; uniform vec3 light; uniform vec4 frost; varying vec2 q,low; varying float a;
      void main(){
        if(frost.x>0.) {
          // In snow it is a hole: blue shade in the bottom and under the wall nearest the light, and the far wall lit.
          float d=length((q-.5)*vec2(1.,1.06))*2.,hole=smoothstep(.78,.60,d),rim=smoothstep(.98,.80,d)*smoothstep(.56,.74,d),side=dot(normalize(q-.5+1e-4),low),shoe=texture2D(map,q).r;
          float dark=hole*(.50+.30*smoothstep(-.6,.9,side)+.22*shoe)+rim*.5*max(0.,side),pale=rim*max(0.,-side)*.75;
          gl_FragColor=vec4(mix(vec3(.20,.30,.50),vec3(.95,.97,1.),pale/(pale+dark+.001))*light,a*min(.92,max(dark,pale)));
          ${tail}
          return;
        }
        gl_FragColor=vec4(vec3(.055,.034,.018)*light,a*texture2D(map,q).r);
        ${tail}
      }`
  }),'hoofprints');
  prints.m.renderOrder=1;

  function put(pool,values) {
    const i=pool.next++%pool.count;
    for(const [k,v] of Object.entries(values)) pool.a[k].array.set(v,i*pool.a[k].itemSize);
    pool.dirty=true;
  }
  const height=(x,z)=>region?region.height(x,z):0;
  const soil=new T.Color(0x6f4a2b), mud=new T.Color(0x3a2a1b), dry=new T.Color(0xb08a5f), green=new T.Color(0x5f8426), dark=new T.Color(0x38561a),powder=new T.Color(0xdfe8f4);
  prints.count=PRINTS;prints.m.geometry.instanceCount=PRINTS;
  snow.heard(on=>{keep.value=on?STAY:KEEP;prints.count=prints.m.geometry.instanceCount=on?DEEP:PRINTS;prints.next%=prints.count;});
  const c=new T.Color();
  function bit(kind,x,y,z,vx,vy,vz,life,size,colour,alpha) {
    c.copy(colour).multiplyScalar(rnd(.82,1.15));
    put(bits,{from:[x,y,z],speed:[vx,vy,vz],info:[u.now.value+rnd(0,.02),life,size,kind],shade:[c.r,c.g,c.b,alpha]});
  }
  // How bare the ground is here (0 grass .. 1 trail) and how wet.
  function ground(x,z) {
    if(!region) return {bare:0,wet:0,mire:0};
    const t=Math.min(region.wear(x,z),region.trailDistance(x,z)),mire=region.ramp(5,1,region.bank(x,z));
    return {bare:region.ramp(3.4,1.5,t),wet:Math.max(wet(),mire),mire};
  }

  // A hoof meets the ground, or leaves it (off: it digs in and throws). under: it came down in standing water, which keeps no print.
  function hoof(p,yaw,v,{off=false,skid=0,under=false}={}) {
    const {x,z}=p;
    if(firm(x,z)) return;
    const {bare,wet,mire}=ground(x,z), y=height(x,z), fx=Math.cos(yaw), fz=-Math.sin(yaw);
    const k=region?region.ramp(2.2,10.5,v):Math.min(1,Math.max(0,(v-2.2)/8.3));
    if(snow.on) return wade(x,y,z,fx,fz,yaw,v,k,bare,off,skid);
    if(!off) {
      const e=.2;
      if(!under && (bare>.12 || mire>.2)) put(prints,{from:[x,y+.022,z],info:[u.now.value,yaw,.155+.02*k,Math.min(.85,.35+.5*Math.max(bare,wet)+.2*k)],
        lean:[height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)]});
      const puffs=Math.round((bare*(1-wet)*(.6+3.4*k)+(1-bare)*(1-wet)*1.3*k)*rnd(.7,1.3));
      for(let i=0;i<puffs;i++) bit(DUST,x+rnd(-.12,.12),y+rnd(.03,.12),z+rnd(-.12,.12),
        fx*v*.16+rnd(-.7,.7),rnd(.25,.8)*(.5+k),fz*v*.16+rnd(-.7,.7),rnd(.7,1.5)*(.7+.5*k),rnd(.3,.55)*(.55+.75*k),dry,(.1+.3*bare)*(.5+.5*k));
      return;
    }
    const dig=Math.max(k,skid);
    const lumps=Math.round(rnd(.5,1)*(5.2*dig*(1-.45*bare)+2.5*wet*dig));
    const back=1.1+.24*v;
    for(let i=0;i<lumps;i++) {
      const up=rnd(1.4,3.4)*(.55+.55*dig), s=rnd(-.75,.75);
      bit(CLOD,x,y+.05,z,-fx*back*rnd(.1,1)+fz*s,up,-fz*back*rnd(.1,1)-fx*s,2*up/9.81+.7,rnd(.012,.034)*(.8+.5*dig),mire>.3?mud:soil,1);
    }
    const torn=Math.round((1-bare)*(1-wet)*5*dig*rnd(.4,1));
    for(let i=0;i<torn;i++) {
      const up=rnd(1.2,3.1)*(.6+.4*dig);
      bit(BLADE,x+rnd(-.08,.08),y+.06,z+rnd(-.08,.08),-fx*back*rnd(0,.7)+rnd(-.8,.8),up,-fz*back*rnd(0,.7)+rnd(-.8,.8),2*up/9.81+.7,rnd(.03,.06),Math.random()<.5?green:dark,1);
    }
    if(skid>.2) for(let i=0;i<2;i++) bit(DUST,x,y+.08,z,fx*v*.3+rnd(-.5,.5),rnd(.4,1),fz*v*.3+rnd(-.5,.5),rnd(.9,1.7),rnd(.45,.8),dry,.16+.22*bare);
  }

  // In snow: a print wherever he treads, powder off his toes even at a walk, and lumps of it thrown up at speed.
  function wade(x,y,z,fx,fz,yaw,v,k,bare,off,skid) {
    const deep=1-.6*bare,go=min1(abs(v)/4),e=.2;
    if(!off) {
      put(prints,{from:[x,y+.024,z],info:[u.now.value,yaw,.25+.03*k,.9*deep],lean:[height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)]});
      for(let i=Math.round(deep*(1+6*k)*rnd(.7,1.4));i>0;i--) bit(DUST,x+rnd(-.12,.12),y+rnd(.02,.1),z+rnd(-.12,.12),
        fx*v*.2+rnd(-.6,.6),rnd(.2,.7)*(.4+k),fz*v*.2+rnd(-.6,.6),rnd(.7,1.4)*(.7+.5*k),rnd(.22,.5)*(.45+1.1*k),powder,(.10+.38*k)*deep);
    }
    const dig=Math.max(k,skid,.22*go);
    for(let i=Math.round(rnd(.6,1.2)*(off?15:4)*dig*deep);i>0;i--) {
      const up=rnd(.7,2.9)*(.4+.7*dig),back=(off?-1:.8)*(.6+.2*v)*rnd(.1,1),s=rnd(-.7,.7);
      bit(CLOD,x+rnd(-.06,.06),y+.05,z+rnd(-.06,.06),fx*back+fz*s,up,fz*back-fx*s,2*up/9.81+.7,rnd(.008,.030)*(.7+.5*dig),powder,.95);
    }
    if(skid>.2) for(let i=0;i<2;i++) bit(DUST,x,y+.08,z,fx*v*.3+rnd(-.5,.5),rnd(.4,1),fz*v*.3+rnd(-.5,.5),rnd(.9,1.7),rnd(.45,.8),powder,.3);
  }
  // Breath in the cold: a small cloud from the nose, slowing at once and drifting up.
  const cloud=new T.Color(1.15,1.2,1.3);
  function breath(p,dx,dz,v,much) {
    for(let i=0;i<6+4*much;i++)bit(DUST,p.x+rnd(-.02,.02),p.y+rnd(-.02,.02),p.z+rnd(-.02,.02),
      dx*(v+rnd(.5,1.7))+rnd(-.12,.12),rnd(-.30,.05),dz*(v+rnd(.5,1.7))+rnd(-.12,.12),rnd(1.1,2.1),rnd(.11,.21)*(.8+.6*much),cloud,.29+.10*much);
  }

  // Into a puddle: drops thrown up and outward, and a breath of spray.
  const drop=new T.Color(0xa9bcc4), spray=new T.Color(0xc3d0d4);
  function puddle(p,yaw,v,deep) {
    const {x,z}=p,y=height(x,z),fx=Math.cos(yaw),fz=-Math.sin(yaw),k=Math.min(1,.25+v/9)*deep,n=Math.round(9+25*k);
    for(let i=0;i<n;i++) {
      const a=rnd(0,6.283),out=rnd(.4,1.5)*(.6+1.5*k),up=rnd(.9,2.5)*(.55+.75*k);
      bit(DROP,x+.09*Math.cos(a),y+.03,z+.09*Math.sin(a),Math.cos(a)*out+fx*v*.18,up,Math.sin(a)*out+fz*v*.18,2*up/9.81+.7,rnd(.003,.0105)*(.7+.5*k),drop,.9);
    }
    for(let i=0;i<1+2*k;i++)bit(DUST,x,y+.06,z,rnd(-.7,.7)+fx*v*.12,rnd(.5,1.2),rnd(-.7,.7)+fz*v*.12,rnd(.35,.6),rnd(.16,.30),spray,.26*k);
  }

  // A body sliding over the ground (wreck.js): v its velocity there, amount 0..1.
  function plough(p,vx,vz,amount) {
    const {x,z}=p;
    if(firm(x,z)) return;
    const {bare,wet}=ground(x,z),y=height(x,z),n=Math.round(2+6*amount);
    if(snow.on) {
      for(let i=0;i<n;i++){const up=rnd(1,3.2)*(.5+.6*amount),k=rnd(.35,1.05);bit(i%3?CLOD:DUST,x+rnd(-.25,.25),y+.05,z+rnd(-.25,.25),vx*k+rnd(-1,1),up*(i%3?1:.3),vz*k+rnd(-1,1),2*up/9.81+.8,i%3?rnd(.012,.045):rnd(.35,.8),powder,i%3?.95:.3);}
      return;
    }
    for(let i=0;i<n;i++) {
      const up=rnd(1.2,3.6)*(.5+.6*amount),k=rnd(.35,1.05),kind=Math.random()<.35*(1-bare)?BLADE:CLOD;
      bit(kind,x+rnd(-.25,.25),y+.05,z+rnd(-.25,.25),vx*k+rnd(-1,1),up,vz*k+rnd(-1,1),2*up/9.81+.8,kind===CLOD?rnd(.016,.05):rnd(.035,.07),kind===BLADE?(Math.random()<.5?green:dark):wet>.3?mud:soil,1);
    }
    if(wet<.5 && Math.random()<.3+.7*bare) bit(DUST,x+rnd(-.3,.3),y+.12,z+rnd(-.3,.3),vx*.35+rnd(-.5,.5),rnd(.4,1.1),vz*.35+rnd(-.5,.5),rnd(1,2),rnd(.35,.7)*(.6+.5*amount),dry,.07+.05*amount+.2*bare);
  }

  return {
    hoof,plough,puddle,breath,light:u.light.value,
    // now: the day/night palette. Hidden while a recorded frame is on screen.
    update(dt,now,live) {
      u.now.value+=dt;
      const a=now.ambient,b=now.ambientMorning;
      // Sky light alone stays high and very blue after sunset, so follow the sun's strength too and
      // take only a hint of the sky's colour: dust never outshines the ground it came from.
      const sky=k=>a[k]/b[k], even=.21*sky('r')+.72*sky('g')+.07*sky('b'), sun=.38+.62*Math.min(1,now.lightPower/5.3);
      const lit=k=>sun*(even+.3*(sky(k)-even));
      u.light.value.setRGB(lit('r'),lit('g'),lit('b'));
      if(snow.on)for(const q of ['r','g','b'])u.light.value[q]**=.42;                    // powder and breath are as pale as the snow they hang over
      const l=now.light,flat_=Math.hypot(l.x,l.z)||1;lean2.value.set(l.x/flat_,l.z/flat_);
      bits.m.visible=live; prints.m.visible=live;
      for(const pool of [bits,prints]) if(pool.dirty) {
        for(const k in pool.a) pool.a[k].needsUpdate=true;
        pool.dirty=false;
      }
    }
  };
}
