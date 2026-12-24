// A shower, now and then: cloud gathers, a light rain comes over for a few minutes, the sun comes back in under it, and
// for a while a rainbow stands across from the sun.
//
// Everything here is a layer over the day (daynight.js). air() bends the finished palette, and only while there is a
// shower; without one the palette is worked out afresh and nothing of the shower is left in it. The rain, the splashes,
// the mist and the bow are one draw each, moved in the vertex shader, and none of them is drawn when it is dry. Time comes
// from the frame, never from a timer, so all of it holds still in photo mode, where the bow goes by the hour chosen there.
//
// In winter (snow.js) the same streaks are flakes. A few are always coming down, and a shower is when they come thick: it
// leaves nothing wet and is not heard.
import * as T from 'three';
import {table} from './terrain.js';
import {hourLength} from './daynight.js';
import {snow,frost} from './snow.js';

const {min,max,abs,hypot,exp,sin,cos,asin,floor,random,round,PI}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,k)=>a+(b-a)*k,ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};

// Seconds: the cloud coming over, the rain, the sun coming back, the bow, and how long before that is counted done.
const GATHER=42,RAIN=150,CLEAR=26,BOW=125,GONE=GATHER+RAIN+CLEAR+BOW;
const FIRST=330,REST=[300,420],SOONEST=75,PATIENCE=[420,240];     // ridden time before the first, and from the end of one to the next; how long the first and the others wait for a low sun
const KEY='horseAtlasRain';

// Where the bow's top stands for him, as a place to run to: what the dog can smell (wonders.js). up: how strong it is.
export const BOW_AT=Object.assign([0,0],{up:0});

// ── what the ground and the water know of it (terrain.js) ── damp: how wet the ground is. pools: how full the puddles.
// All nought when it is dry, and then each shader passes by on one test.
export const wetness={damp:{value:0},pools:{value:0},rainfall:{value:0},rainClock:{value:0},
  airSun:{value:new T.Color()},airFar:{value:new T.Color()},airHigh:{value:new T.Color()},airToward:{value:new T.Vector2(1,0)}};
// Rings where drops fall, as the slope of the surface. One drop to a cell, somewhere new each time.
export const rings=`
  uniform float damp,pools,rainfall,rainClock; uniform vec3 airSun,airFar,airHigh; uniform vec2 airToward;
  vec2 ringsOf(vec2 p,float size,float seed){
    vec2 q=p/size,i=floor(q); vec3 h=fract(i.xyx*vec3(.1031,.103,.0973)+seed); h+=dot(h,h.yzx+33.33); h=fract((h.xxy+h.yzz)*h.zyx);
    float t=rainClock*(1.1+.5*h.x)+h.z*9.,n=floor(t),k=t-n;
    vec2 c=.29+.42*fract(h.xy+n*vec2(.618,.383)),d=q-i-c; float l=length(d)+1e-4,w=(l-.04-.24*k)*size;
    return d/l*(sin(w*88.)*exp(-abs(w)*30.)*(1.-k)*step(fract(h.x*7.3+n*.271),rainfall*.9));
  }
  vec2 rainRings(vec2 p){return rainfall>0.?ringsOf(p,.62,.0)+ringsOf(p.yx+3.7,.41,.37)+ringsOf(p+9.1,.93,.71):vec2(0.);}
`;
// Puddles: worn, level ground where a slow noise runs low. The same sum in the shader and here, so a hoof knows of them.
export const puddles=`
  float hollow(vec2 p){return .64*soft(p*.43+11.)+.36*soft(p*1.31+3.);}
  float puddleAt(vec2 p,float trail,float level){float brim=mix(.80,.585,pools);return pools*smoothstep(brim,brim+.04,hollow(p))*smoothstep(.56,.80,trail)*smoothstep(.972,.992,level);}
`;
function soft(x,z) {
  const d=table.value.image.data,a=floor(x),b=floor(z),at=(i,j)=>d[((b+j)&127)*128+((a+i)&127)]/255,u=x-a,v=z-b,s=u*u*(3-2*u),t=v*v*(3-2*v);
  return mix(mix(at(0,0),at(1,0),s),mix(at(0,1),at(1,1),s),t);
}

export function weather({scene,camera,renderer,sun,hemi,sunDir,sky,daylight,region,grid,sounds,ride,halted,coats,heard=()=>true}) {
  const calm=matchMedia('(prefers-reduced-motion: reduce)'),on=!!region;
  // age: seconds into the shower, or null. stand: how much of it shows, eased away while a scene or a mission has the screen.
  const S={age:null,stand:1,gloom:0,far:0,rain:0,damp:0,pools:0,bow:0,flakes:0,held:null,clock:0,ridden:0,here:0,due:FIRST,roll:0,seed:0,under:1};
  try{const kept=JSON.parse(localStorage.getItem(KEY));if(kept?.ridden>0){S.ridden=min(kept.ridden,FIRST);S.due=FIRST;}}catch(e){}
  addEventListener('pagehide',()=>{try{localStorage.setItem(KEY,JSON.stringify({ridden:round(S.ridden)}));}catch(e){}});

  // ── the rain ── Streaks in a box round the camera that wraps as it moves. Two in five fall farther off, longer and fainter.
  const cells=(count,shape,material,order)=>{
    const g=new T.InstancedBufferGeometry(),seed=new Float32Array(count*4);g.index=shape.index;g.setAttribute('position',shape.attributes.position);
    for(let i=0;i<seed.length;i++)seed[i]=random();
    g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=count;
    const m=new T.Mesh(g,material);m.frustumCulled=false;m.renderOrder=order;m.visible=false;scene.add(m);return m;
  };
  const u={frost,amount:{value:0},clock:wetness.rainClock,wind:{value:new T.Vector2(1.1,.55)},eyeGo:{value:new T.Vector3()},ahead:{value:new T.Vector2()},px:{value:.001},
    tint:{value:new T.Color()},roof:{value:new T.Vector4(1e6,-1e6,1e6,-1e6)},roofTop:{value:0},fall:{value:8.5},localGrid:{value:grid?.texture},gridOrigin:{value:grid?.origin},gridCenter:{value:grid?.center},quiet:{value:1}};
  const indoors='bool indoors(vec3 p){return p.x>roof.x && p.x<roof.y && p.z>roof.z && p.z<roof.w && p.y<roofTop;}';
  const streaks=cells(5400,new T.PlaneGeometry(1,1),new T.ShaderMaterial({name:'Rain',uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`attribute vec4 seed; uniform float amount,clock,px,roofTop,fall,quiet; uniform vec2 wind,ahead; uniform vec3 eyeGo; uniform vec4 frost; uniform vec4 roof; varying vec2 q; varying float a;
      ${indoors}
      void main(){
        gl_Position=vec4(2.,2.,2.,1.); a=0.; q=vec2(position.x*2.,position.y+.5);
        float off=step(.6,fract(seed.w*7.31)),pick=fract(seed.w*31.7+seed.x);
        if(pick>amount*quiet)return;
        if(frost.x>0.) {
          // A flake comes down at a walk and wanders, no two alike. It is drawn a little long when he hurries past it.
          vec3 room=mix(vec3(13.,8.,13.),vec3(44.,22.,44.),off),here=cameraPosition+vec3(ahead.x,0.,ahead.y)*mix(5.,19.,off);
          vec3 sink=vec3(wind.x*.5,-(.75+.55*seed.w)*fall/8.5,wind.y*.5),roam=vec3(sin(clock*(.6+.5*seed.x)+seed.w*40.),.25*sin(clock*1.3+seed.y*40.),cos(clock*(.5+.6*seed.z)+seed.x*40.))*.32;
          vec3 p=mod(seed.xyz*room+sink*clock+roam-here+.5*room,room)-.5*room+here;
          if(indoors(p))return;
          vec3 to=p-cameraPosition; float d=length(to),r=mix(.0095,.0165,seed.y*seed.y*seed.y)*(1.+.7*off),wide=max(r,d*px*1.05);
          vec3 go=(sink-eyeGo)*.012,over=normalize(cross(to,vec3(.01,1.,0.))),top=cross(over,to/max(d,.01)),lie=go-to*dot(go,to)/max(d*d,.01);
          a=min(1.,r/wide*1.25)*smoothstep(.5,2.,d)*mix(1.-smoothstep(5.2,7.,d),smoothstep(5.,8.,d)*(1.-smoothstep(16.,23.,d)),off)*(.70+.30*seed.x);
          q=position.xy*2.; gl_Position=projectionMatrix*viewMatrix*vec4(p+(over*q.x+top*q.y)*wide+lie*q.y,1.);
          return;
        }
        vec3 box=mix(vec3(15.,10.,15.),vec3(42.,22.,42.),off),mid=cameraPosition+vec3(ahead.x,0.,ahead.y)*mix(6.,19.,off);
        vec3 v=vec3(wind.x,-fall,wind.y)*(.88+.24*seed.w);
        vec3 p=mod(seed.xyz*box+v*clock-mid+.5*box,box)-.5*box+mid;
        if(indoors(p))return;
        // A drop is seen as the line it draws while the eye blinks, and he is moving through it.
        vec3 go=v-eyeGo,along=normalize(go),to=p-cameraPosition; float d=length(to);
        vec3 side=cross(along,to/max(d,.01)); side/=max(length(side),.05);
        float thin=.0034+.0020*seed.x,wide=max(thin,d*px*1.5);
        a=min(1.,thin/wide*2.2)*smoothstep(.7,2.6,d)*mix(1.-smoothstep(6.5,8.5,d),smoothstep(6.,10.,d)*(1.-smoothstep(16.,23.,d)),off)*(.55+.45*seed.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*wide-along*position.y*length(go)*mix(.034,.062,off),1.);
      }`,
    fragmentShader:`uniform vec3 tint; uniform vec4 frost; varying vec2 q; varying float a;
      void main(){ if(frost.x>0.){float r=dot(q,q); if(r>1.)discard; gl_FragColor=vec4(tint*1.12,a*(1.-r)*(1.+.6*r)*.95); return;} float e=smoothstep(0.,.35,q.y)*(1.-smoothstep(.72,1.,q.y)); gl_FragColor=vec4(tint*(.92+.2*q.y),a*e*(1.-q.x*q.x)*.62); }`}),7);

  // ── splashes ── Where a drop lands: a bead thrown straight up and three outward, no two alike. The ground's height comes from the grass's survey.
  const splashes=cells(620,new T.PlaneGeometry(1,1),new T.ShaderMaterial({name:'Splashes',uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`attribute vec4 seed; uniform float amount,clock,roofTop,quiet; uniform vec2 ahead,gridOrigin,gridCenter; uniform vec4 roof; uniform sampler2D localGrid; varying vec2 q; varying vec3 k;
      ${indoors}
      void main(){
        gl_Position=vec4(2.,2.,2.,1.); q=position.xy+vec2(0.,.5); k=vec3(0.);
        if(fract(seed.w*31.7+seed.x)>amount*quiet)return;
        float t=clock*(2.5+seed.x)+seed.y*7.,n=floor(t); k.x=t-n; k.z=fract(seed.x*13.7+n*.381);
        vec2 spot=fract(seed.zw*vec2(5.3,9.1)+n*vec2(.7548,.5698))-.5; float reach=mix(7.,24.,seed.z*seed.z);
        vec2 at=cameraPosition.xz+ahead*(reach*.5+1.5)+spot*reach;
        if(max(abs(at.x-gridCenter.x),abs(at.y-gridCenter.y))>31.)return;
        vec2 g=at-gridOrigin,f=fract(g); ivec2 c=ivec2(floor(g));
        vec4 s0=texelFetch(localGrid,c,0),s1=texelFetch(localGrid,c+ivec2(1,0),0),s2=texelFetch(localGrid,c+ivec2(0,1),0),s3=texelFetch(localGrid,c+ivec2(1),0);
        vec4 s=mix(mix(s0,s1,f.x),mix(s2,s3,f.x),f.y);
        vec3 p=vec3(at.x,max(s.r,-1.),at.y); if(indoors(p))return;
        // It shows on bare earth and on water. Grass swallows most of it.
        float open=s.r<-1.?1.:1.-smoothstep(1.,2.4,s.g);
        vec4 e=viewMatrix*vec4(p,1.); float d=-e.z,size=(.05+.045*seed.y)*(.8+.4*open);
        k.y=(.22+.78*open)*smoothstep(1.,2.5,d)*(1.-smoothstep(10.,20.,d));
        e.xy+=vec2(position.x*2.,position.y+.5)*size; gl_Position=projectionMatrix*e;
      }`,
    fragmentShader:`uniform vec3 tint; varying vec2 q; varying vec3 k;
      void main(){
        float a=0.;
        for(int i=0;i<4;i++){
          float o=fract(k.z*(3.1+float(i)*5.7)+float(i)*.37),w=i==0?.12*(o-.5):(float(i)-2.)*.42+.34*(o-.5),up=i==0?.95:.35+.45*o,s=min(1.,k.x*(1.+.5*o)),r=(.030+.032*o)*(1.-.4*s);
          a+=smoothstep(r,r*.35,length((q-vec2(w*s,4.*up*s*(1.-s)+.05))*vec2(1.,.62)))*step(s,.999);
        }
        // the first instant: the drop breaking up
        a+=.8*smoothstep(.16,.0,length((q-vec2(0.,.07))*vec2(1.,1.6)))*(1.-smoothstep(.0,.30,k.x));
        gl_FragColor=vec4(tint*1.08,min(1.,a)*k.y*(1.-k.x*k.x)*.75);
      }`}),4);

  // ── mist ── Rain between here and the mountains: greyer with distance, hanging in slanted sheets. It stands behind the trees
  // near him and in front of the ranges.
  const mist=new T.Mesh(new T.CylinderGeometry(1,1,1,40,6,true),new T.ShaderMaterial({name:'Rain mist',transparent:true,depthWrite:false,side:T.BackSide,toneMapped:false,
    uniforms:{thick:{value:new T.Vector2()},near:{value:new T.Color()},far:{value:new T.Color()},toward:wetness.airToward,clock:wetness.rainClock,table},
    vertexShader:`varying vec3 way; void main(){ way=vec3(position.x*620.,position.y*560.+110.,position.z*620.); gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+way,1.); }`,
    fragmentShader:`uniform vec2 thick,toward; uniform vec3 near,far; uniform float clock; uniform sampler2D table; varying vec3 way;
      float line(float x,float s){ return textureLod(table,vec2(x/128.,s),0.).r; }
      void main(){
        vec3 d=normalize(way); float f=.5+.5*dot(normalize(d.xz),toward),a=atan(d.z,d.x)*20.3718+d.y*3.5;   // 128 round the sky: the table repeats there
        float sheet=.55*line(a-clock*.05,.13)+.45*line(a*4.+clock*.16,.57),k=mix(thick.y,thick.x,f);
        float up=1.-smoothstep(.02,.34,d.y),low=smoothstep(-.30,-.02,d.y);
        gl_FragColor=vec4(mix(far,near,f*f)*(.95+.09*sheet),k*up*low*(.60+.28*smoothstep(.2,.8,sheet)));
      }`}),);
  mist.frustumCulled=false;mist.renderOrder=-12;mist.visible=false;scene.add(mist);

  // ── the bow ── 42 degrees round the point opposite the sun, wherever the camera is, so it needs no moving: a band of sky
  // set out from that point, violet inside and red outside. The second bow is at 51, the other way about, and between them
  // the sky is a little darker. It stands about 900 m off, in front of the far hills and behind the near ones.
  const bow=new T.Mesh(new T.PlaneGeometry(1,1,72,5),new T.ShaderMaterial({name:'Rainbow',transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{light:{value:new T.Vector3(0,1,0)},glow:{value:new T.Color()},power:{value:0},table,clock:wetness.rainClock},
    vertexShader:`uniform vec3 light; varying vec3 way;
      void main(){
        vec3 c=-light,r=normalize(cross(c,vec3(0.,1.,0.))),t=cross(r,c); float th=radians(mix(22.,57.,position.y+.5)),ph=position.x*6.2831853;
        way=c*cos(th)+(r*sin(ph)+t*cos(ph))*sin(th);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+way*900.,1.);
      }`,
    fragmentShader:`uniform vec3 light,glow; uniform float power,clock; uniform sampler2D table; varying vec3 way;
      float hump(float x,float w){x/=w;return exp(-x*x);}
      vec3 hues(float x){vec3 c=vec3(hump(x-.86,.62)+.42*hump(x+1.05,.42),.90*hump(x-.20,.62),hump(x+.52,.62));return c*.74+.26*max(c.r,max(c.g,c.b))*hump(x,1.5);}   // x: -1 violet .. 1 red
      void main(){
        vec3 d=normalize(way); float th=degrees(acos(clamp(-dot(d,light),-1.,1.)));
        vec3 one=hues((th-41.35)/1.05),two=hues((51.9-th)/1.8);
        // It is only there where rain is: not one strength all along, and drifting.
        vec2 at=vec2(atan(d.z,d.x)*20.3718+clock*.10,.31*128.); float patchy=mix(.72,1.12,textureLod(table,at/128.,0.).r)*smoothstep(-.10,.03,d.y)*mix(.62,1.,smoothstep(.0,.16,d.y));
        vec3 c=one*.42+two*.080+vec3(.050,.052,.056)*smoothstep(41.,34.,th)*smoothstep(22.,33.,th);
        float dark=.10*smoothstep(42.7,44.2,th)*smoothstep(50.6,49.,th),k=power*patchy;
        gl_FragColor=vec4(c*glow*k,(max(one.r,max(one.g,one.b))*.44+max(two.r,max(two.g,two.b))*.11+dark)*k);
      }`}));
  bow.frustumCulled=false;bow.renderOrder=-11;bow.visible=false;scene.add(bow);
  const parts=[streaks,splashes,mist,bow];
  // Ready before it is wanted: compiled in the background now, and each drawn once with nothing in it, behind the loading screen.
  let rehearse=on?2:0;
  if(on)scene.userData.warm?.(parts);

  // ── the light ── Called by daynight.js each time it has worked out the palette, before anyone hears of it.
  const grey=(c,k,lift=.80,cool=.05)=>{const l=(.2126*c.r+.7152*c.g+.0722*c.b)*lift;c.r=mix(c.r,l*(1-cool),k);c.g=mix(c.g,l,k);c.b=mix(c.b,l*(1+1.5*cool),k);};
  const near0=scene.fog?.near,far0=scene.fog?.far,pale=new T.Color(1,1,1),tmp=new T.Color();
  function air(now) {
    snow.light(now,hemi,renderer);
    const g=S.gloom*S.stand,f=S.far*S.stand,o=scene.fog;
    if(g>0 || f>0) {
      if(!now.moonlit)sun.color.lerp(tmp.copy(pale).multiplyScalar(.86),.55*g);
      sun.intensity*=1-.74*g;sun.shadow.intensity*=1-.55*g;
      sun.intensity*=1+.16*S.bow*S.stand*(1-g);              // the sun through washed air
      now.lightPower=sun.intensity;now.shade*=1-.62*g;now.rake*=1-.9*g;now.golden*=1-.75*g;now.fire*=1-.8*f;
      grey(hemi.color,.62*g,1.02,.03);hemi.intensity*=1+.85*g*now.day;
      for(const c of [now.skySun,now.sunward,now.hazeSun])grey(c,.88*g,.74);
      for(const c of [now.skyFar,now.horizonFar,now.hazeFar])grey(c,.88*f,mix(.42,.70,g));
      grey(now.horizonSun,.88*max(g,.5*f),.72);grey(o.color,.88*g,.74);
      grey(now.skyHigh,.9*f,mix(1.5,1.9,g));
      for(const c of [now.ambient])c.multiplyScalar(1-.10*g);
      grey(now.cloudLit,.75*max(g,.6*f),mix(.85,.58,g));grey(now.cloudShade,.8*max(g,.6*f),.72);now.cloudGlow.multiplyScalar(1-.85*g);
      sky.glare.value.multiplyScalar(1-.96*g);sky.ember.value.multiplyScalar(1-.8*g);sky.rose.value.multiplyScalar(1-.8*f);
      sky.stars.value*=1-g;sky.moon.value.multiplyScalar(1-.9*g);
      sky.pallFar.value.copy(now.skyFar);sky.pallSun.value.copy(now.skySun);
    }
    sky.pall.value.set(g,f);
    if(o){o.near=g>0?mix(near0,14,g*S.rainy):near0;o.far=g>0?mix(far0,430,g*S.rainy):far0;}
    if(S.age===null && !(S.damp>0) && !(S.flakes>0))return;
    wetness.airSun.value.copy(now.skySun);wetness.airFar.value.copy(now.skyFar);wetness.airHigh.value.copy(now.skyHigh);wetness.airToward.value.copy(now.toward);
    u.tint.value.copy(now.horizonFar).lerp(now.horizonSun,.5).lerp(pale,.34*now.day+.05).multiplyScalar(1+.10*now.day);
    if(snow.on)u.tint.value.setRGB(.66+.32*now.day,.71+.26*now.day-.05*now.golden*now.day,.86+.11*now.day-.12*now.golden*now.day);   // a flake is as pale as the ground
    mist.material.uniforms.near.value.copy(now.sunward);mist.material.uniforms.far.value.copy(now.horizonFar);
    // The bow by the sun as it stands, at whatever hour. Late light has less blue and green to give it.
    const h=asin(clamp(now.sun.y,-1,1))*180/PI,b=bow.material.uniforms,k=S.bow*S.stand*ramp(-.6,4,h)*(1-ramp(41,43.5,h))*(1-.9*g);
    b.light.value.copy(now.sun);b.power.value=k;b.glow.value.setRGB(1,mix(.62,1,ramp(0,13,h)),mix(.38,1,ramp(1,16,h)));
    bow.visible=k>.004;BOW_AT.up=k;
  }

  // ── the coat ── Wet hair lies flat: darker, and it shines. Only numbers on his materials, each put back as it was.
  const dressed=new Map();let look=0;
  function coat(k) {
    if(!(k>0)) {
      if(!dressed.size)return;
      for(const [m,o] of dressed){if(m.color.r===o.put)m.color.setRGB(...o.color,T.LinearSRGBColorSpace);m.roughness=o.roughness;m.envMapIntensity=o.env;if('specularIntensity' in m)m.specularIntensity=o.spec;}
      dressed.clear();look=0;return;
    }
    if(--look<0){look=90;for(const g of coats())g?.traverse(q=>{const m=q.material;if(m?.isMeshStandardMaterial && !dressed.has(m) && q.visible)dressed.set(m,{color:[m.color.r,m.color.g,m.color.b],roughness:m.roughness,env:m.envMapIntensity,spec:m.specularIntensity});});}
    for(const [m,o] of dressed) {
      if(o.put!==undefined && m.color.r!==o.put)o.color=[m.color.r,m.color.g,m.color.b];      // he has changed coats at the stable
      const hair=o.env<.5?.35:1;                             // mane and tail are mostly highlight already
      m.color.setRGB(o.color[0]*(1-.36*k),o.color[1]*(1-.37*k),o.color[2]*(1-.38*k),T.LinearSRGBColorSpace);o.put=m.color.r;
      m.roughness=o.roughness*(1-.40*k*hair);m.envMapIntensity=o.env*(1+.25*k*(hair-.35));if('specularIntensity' in m)m.specularIntensity=min(1,o.spec*(1+.4*k));
    }
  }

  // ── roofs ── Where it does not rain: the barn, the mill and its bridge. The nearest one is enough.
  const ROOFS=[[-14.1,-3.9,-35.6,-25.3,7.3],[-3.8,3.8,-571,-549,6.2],[-20.9,-7.1,-581,-569,10.4]];
  function shelter() {
    const p=camera.position;let best=60,r=null;
    for(const q of ROOFS){const d=hypot(max(q[0]-p.x,p.x-q[1],0),max(q[2]-p.z,p.z-q[3],0));if(d<best){best=d;r=q;}}
    if(r){u.roof.value.set(r[0],r[1],r[2],r[3]);u.roofTop.value=r[4];}else u.roofTop.value=-1e6;
    return region.inPass(p.x,p.z)?0:1;
  }

  // ── when ── The sun's height some seconds from now, by the clock's own changing pace.
  const HEIGHT=t=>asin(sin(2*PI*(t-.25))*cos(32*PI/180))*180/PI;
  function later(secs) {
    let t=daylight.t;if(daylight.playing)for(let s=0;s<secs;s+=4)t=(t+min(4,secs-s)*daylight.speed*(daylight.rate??1)/(24*hourLength(t)))%1;
    return HEIGHT(t);
  }
  // Begun s seconds from now, would it end in a bow? There are two such spells in a day. If one is near it waits for that, else it just rains.
  const good=s=>{const a=later(s+GATHER+RAIN+10),b=later(s+GATHER+RAIN+75);return a>3 && a<38 && b>7 && b<41;};
  const soon=()=>{const most=PATIENCE[S.due===FIRST?0:1]-(S.ridden-S.due);for(let s=20;s<=most;s+=20)if(good(s))return true;return false;};
  function start() {
    Object.assign(S,{age:0,held:null,stand:1,rainy:0,seed:random()*9,roll:random()<.8?GATHER+RAIN*(.25+.4*random()):Infinity});look=0;u.eyeGo.value.set(0,0,0);last.copy(camera.position);
  }
  function over(wait=REST[0]+random()*(REST[1]-REST[0])){S.age=S.held=null;S.gloom=S.far=S.rain=S.rainy=S.bow=0;S.stand=1;S.ridden=0;S.due=wait;}
  const wipe=()=>{S.damp=S.pools=0;};
  S.rainy=0;

  // What a shower looks like at each moment of it.
  function read(a) {
    if(S.held!==null){const h=S.held;S.gloom=S.far=ramp(0,.6,h);S.rain=S.rainy=h;S.bow=0;return;}
    const end=GATHER+RAIN,gust=.80+.20*sin(a*.071+S.seed)*sin(a*.113+2*S.seed);
    S.gloom=ramp(0,GATHER,a)*(1-ramp(end-10,end+CLEAR-6,a));
    S.far=ramp(4,GATHER+6,a)*mix(1,.90,ramp(end,end+CLEAR,a))*(1-ramp(GONE-75,GONE,a));             // it goes away from the sun, and is dark behind the bow
    S.rainy=ramp(GATHER-8,GATHER+24,a)*(1-ramp(end-14,end+22,a));S.rain=S.rainy*gust;
    S.bow=ramp(end-2,end+CLEAR,a)*(1-ramp(GONE-42,GONE-4,a));
  }

  const last=new T.Vector3(),go=new T.Vector3(),ahead=new T.Vector3();
  let bent=false;
  function update(dt) {
    if(rehearse>0){rehearse--;for(const m of parts)m.visible=rehearse>0;}
    if(!on || !(dt>0))return;
    if(frost.value.x>0 || snow.on){const was=frost.value.x;snow.update(dt,camera);if(was!==frost.value.x)daylight.stir();}
    // halted: 0 no; 1 a scene, it waits; 1.5 the same with the screen dark, so at once; 2 a mission or the opening, it is called off; 3 that, at once.
    const why=halted();S.here+=dt;
    const flurry=snow.on && !why?1:0,flew=S.flakes;S.flakes=why===3 || why===1.5?0:S.flakes+clamp(flurry-S.flakes,-dt/(snow.on?1.6:.8),dt/3);if(!flew && S.flakes)daylight.stir();
    if(snow.on)wipe();
    if(S.age===null) {
      if(S.damp>0 || S.pools>0){if(why===3)wipe();else dry(why===2?70*dt:dt);show(dt);}
      else if(S.flakes || flew)show(dt);
      if(why)return;
      if(ride())S.ridden+=dt;
      if(S.ridden>S.due && S.here>SOONEST && (S.look=(S.look??0)-dt)<0){S.look=2;if(good(0) || !soon())start();}
      return;
    }
    if(why)S.stand=why===3 || why===1.5?0:max(0,S.stand-dt/(why===2?2.5:1.4));else S.stand=min(1,S.stand+dt/2.2);
    if(why>=2 && !S.stand){over(300);wipe();show(dt);return;}
    if(!why && S.held===null)S.age+=dt;
    read(S.age);
    if(S.held===null && S.age>=GONE)over();
    if(S.rain>0 && !snow.on){S.damp=min(1,S.damp+dt*S.rain/26);S.pools=min(1,S.pools+dt*S.rain/85);}else dry(dt);
    if(S.age>S.roll && !why){S.roll=Infinity;if(heard() && !snow.on)sounds.play('roll',.42,.85+.2*random());}
    show(dt);
  }
  function dry(dt){S.damp=max(0,S.damp-dt/150);S.pools=max(0,S.pools-dt/190);}
  // Hand the numbers round. With every one at nought this puts everything back.
  function show(dt) {
    const k=S.rain*S.stand,off=S.age!==null && halted()>=2?S.stand:1;
    wetness.damp.value=S.damp*off;wetness.pools.value=S.pools*off;wetness.rainfall.value=snow.on?0:k;
    S.clock+=dt;wetness.rainClock.value=S.clock%4096;
    const live=S.age!==null && S.stand>0,inn=shelter();S.under+=(inn-S.under)*(1-exp(-3*dt));
    // Between showers the snow comes and goes by itself, slowly.
    const thin=S.flakes*(.27+.15*sin(S.clock*.047)*sin(S.clock*.031+1)),fall=(snow.on?max(k,thin):max(k,S.flakes*.2))*S.under*(1-.35*daylight.now.cover);
    streaks.visible=fall>.004;splashes.visible=streaks.visible && !frost.value.x;
    if(streaks.visible) {
      // Eased, and a cut is not a movement.
      go.subVectors(camera.position,last);if(go.length()<40*dt+.4)u.eyeGo.value.lerp(go.multiplyScalar(.75/max(dt,.004)),1-exp(-7*dt));
      camera.getWorldDirection(ahead);const flat=hypot(ahead.x,ahead.z)||1;u.ahead.value.set(ahead.x/flat,ahead.z/flat).multiplyScalar(min(1,flat*1.3));
      u.px.value=2*Math.tan(camera.fov*PI/360)/renderer.domElement.height;u.amount.value=frost.value.x?fall:.12+.88*fall;
      u.quiet.value=calm.matches?.4:1;u.fall.value=calm.matches?6:8.5;
    }
    last.copy(camera.position);
    const t=mist.material.uniforms.thick.value.set(S.rainy*S.stand*S.under,max(S.rainy,.34*S.bow)*S.stand*S.under);mist.visible=t.x>.004 || t.y>.004;
    if(!live)bow.visible=false;
    coat(max(0,S.damp*1.15-.15)*off);
    sounds.shower(snow.on?0:k*(.55+.45*S.under));
    // The palette is bent once a frame while there is something to bend, and once more after to find it straight.
    const bend=live || S.damp>0;if(bend || bent)daylight.stir();bent=bend;
    if(live && S.bow>0){const s=now.sun,l=hypot(s.x,s.z)||1,p=camera.position;BOW_AT[0]=p.x-s.x/l*95;BOW_AT[1]=p.z-s.z/l*95;}else BOW_AT.up=0;
  }
  const now=daylight.now;
  daylight.air=air;

  return {update,start,at:a=>{if(S.age===null)start();S.age=a;S.held=null;if(a>GATHER){S.damp=1;S.pools=1;}},
    stop(){over();wipe();S.under=1;show(0);daylight.update(0);},
    set(v){if(v===null){if(S.held!==null){S.held=null;S.age=GATHER+RAIN-10;}return;}if(S.age===null)start();S.age=max(S.age,GATHER);S.held=clamp(v,0,1);S.damp=max(S.damp,S.held);S.pools=max(S.pools,S.held);},
    puddle(x,z) {                                            // 0..1: is there standing water under this hoof
      if(!(wetness.pools.value>.05) || !region)return 0;
      const trail=max(0,1-min(region.wear(x,z),region.trailDistance(x,z))/5),brim=mix(.80,.585,wetness.pools.value);
      return trail<.5?0:ramp(brim,brim+.04,.64*soft(x*.43+11,z*.43+11)+.36*soft(x*1.31+3,z*1.31+3))*ramp(.56,.80,trail);
    },
    TIMES:{GATHER,RAIN,CLEAR,BOW,GONE},parts,dressed,
    get wet(){return wetness.damp.value;},get state(){return {...S,showing:S.age!==null,phase:S.age===null?S.damp>0?'drying':'dry':S.age<GATHER?'gather':S.age<GATHER+RAIN?'rain':S.age<GATHER+RAIN+CLEAR?'clear':'bow',bowPower:BOW_AT.up};},
    skipTo(secs){S.ridden=secs;S.here=1e4;}};
}
