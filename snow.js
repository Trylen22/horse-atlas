// Winter, from the 23rd of December to New Year's Day: whether it is on, and how snow lies on things.
//
// The snow is not a layer over the world. Each surface whitens itself in the shader it already has, so nothing is drawn
// twice: the ground and its grass in terrain.js, and here the crowns, the far ranges and whatever is built of boxes and
// stones. All of them read `frost`. With frost.x at nought every one passes by on a single test, as they do when it is dry
// (wetness, weather.js). What falls is in weather.js, the prints in turf.js, their breath in winter.js. The tree and the lights are Christmas's (yule.js).
import * as T from 'three';

const {min,max,abs,hypot}=Math;
const KEY='horseAtlasSnow';

// x: how far it has settled, 0..1. y: how much it glitters, in a low light. z: how much of the light is day.
export const frost={value:new T.Vector4(0,0,0,0)};
// The roof he is nearest: no snow under it. Its footprint, then where its ridge runs (always along z), how high, and how steep.
const shed={value:new T.Vector4(1e6,-1e6,1e6,-1e6)},ridge={value:new T.Vector3()};
const ROOFS=[[-14.6,-3.4,-36.2,-25.9,-9,7.05,.61],[-4.2,4.2,-571,-549,0,5.9,.48],[-20.9,-7.1,-581,-569,-14,10.1,.59]];

// ── whether ── The address first, then what the player chose this winter, then the date by their own clock.
const today=new Date(),month=today.getMonth(),day=today.getDate(),winter=today.getFullYear()-(month?0:1);
const season=month===11 && day>=23 || month===0 && day===1;
function decide() {
  const q=new URLSearchParams(location.search);
  if(q.has('nosnow'))return false;
  if(q.has('snow'))return true;
  if(!season)return false;
  try{const kept=JSON.parse(localStorage.getItem(KEY));if(kept?.winter===winter)return !!kept.on;}catch(e){}
  return true;
}
const hooks=[];
export const snow={season,winter,on:decide(),
  heard(f){hooks.push(f);f(snow.on);},                       // told now, and whenever it is turned on or off
  set(on,keep=true) {
    if(on===snow.on)return;
    snow.on=on;if(keep)try{localStorage.setItem(KEY,JSON.stringify({winter,on}));}catch(e){}
    for(const f of hooks)f(on);
  },
  // The snow settles over two seconds when it is turned on, and is there from the first frame when it was on already.
  update(dt,camera) {
    const f=frost.value;f.x=snow.on?min(1,f.x+dt/2):max(0,f.x-dt/.8);
    if(!f.x)return;
    const p=camera.position;let best=90,r=null;
    for(const q of ROOFS){const d=hypot(max(q[0]-p.x,p.x-q[1],0),max(q[2]-p.z,p.z-q[3],0));if(d<best){best=d;r=q;}}
    if(r){shed.value.set(r[0],r[1],r[2],r[3]);ridge.value.set(r[4],r[5],r[6]);}else shed.value.set(1e6,-1e6,1e6,-1e6);
  },
  // White ground throws the light back up, and the eye closes a little against it. Called with each new palette (weather.js).
  light(now,hemi,renderer) {
    const k=frost.value.x;if(!k)return;
    const d=now.day,g=hemi.groundColor;
    g.r+=((.05+.31*d)-g.r)*k;g.g+=((.07+.35*d)-g.g)*k;g.b+=((.12+.36*d)-g.b)*k;
    renderer.toneMappingExposure*=1-.06*k*d;
    frost.value.y=k*(now.moonlit?.45:.25+.75*now.rake)*min(1,now.lightPower);frost.value.z=d;
  }
};
if(snow.on)frost.value.x=1;

// ── how it looks ── One white, a little blue: the sun makes it warm and the sky makes its shadows cold.
export const white='vec3(.86,.92,1.01)';
const lump=`float lump(vec2 p){ vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(a,vec2(12.99,78.23)),dot(a+vec2(1.,0.),vec2(12.99,78.23)),dot(a+vec2(0.,1.),vec2(12.99,78.23)),dot(a+1.,vec2(12.99,78.23))))*4375.85); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }\n`;
// Adds to whatever a material's shader has already been turned into.
function after(mat,name,change) {
  const build=mat.onBeforeCompile,key=mat.customProgramCacheKey()+name;
  mat.customProgramCacheKey=()=>key;
  mat.onBeforeCompile=function(sh,r){build.call(mat,sh,r);sh.uniforms.frost=frost;change(sh);};
  return mat;
}

// Built things, stones and limbs: it lies on whatever looks up, thick where that is level, with a ragged edge.
export const dust=mat=>after(mat,'dust',sh=>{
  sh.uniforms.shed=shed;sh.uniforms.ridge=ridge;
  const at=sh.fragmentShader.includes('#include <lights_physical_fragment>')?'#include <lights_physical_fragment>':'#include <lights_lambert_fragment>';
  sh.fragmentShader='uniform vec4 frost,shed; uniform vec3 ridge;\n'+lump+sh.fragmentShader.replace(at,`
    if(frost.x>0.) {
      float level=(vec4(normal,0.)*viewMatrix).y;
      vec3 spot=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      // Metres above that roof's rafters, or 9 where there is no roof. It lies over the ribs of the roof in one blanket.
      float over=spot.x>shed.x && spot.x<shed.y && spot.z>shed.z && spot.z<shed.w ? spot.y-ridge.y+ridge.z*abs(spot.x-ridge.x) : 9.;
      if(over>0. && over<.45)level=max(level,.62+.38*smoothstep(-.1,.3,level));
      if(level>.18) {
        if(over>0.) {
          float ragged=.6*lump(spot.xz*2.3)+.4*lump(spot.xz*9.+spot.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,${white},smoothstep(.0,.22,level-1.02+.55*frost.x+.34*(ragged-.4)));
        }
      }
    }
    ${at}`);
});

// The tree by the barn: caught here and there in the boughs, more of it out at their ends, and green between.
export const caught=(mat,x,z)=>after(mat,'caught',sh=>{
  sh.uniforms.trunk={value:new T.Vector2(x,z)};
  sh.fragmentShader='uniform vec4 frost; uniform vec2 trunk;\n'+lump+sh.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(frost.x>0.) {
      vec3 spot=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;vec2 out2=spot.xz-trunk;
      float a=atan(out2.y,out2.x),clump=.62*lump(vec2(a*4.2+spot.y*.9+9.,spot.y*3.4))+.38*lump(vec2(a*13.+spot.y,spot.y*10.));
      float tier=1.-fract((spot.y-.30)/.46);                 // 1 at the skirt of each row of boughs, 0 where the next one covers it
      diffuseColor.rgb=mix(diffuseColor.rgb,${white},.94*frost.x*smoothstep(.60,.72,clump+.26*tier));
    }
    #include <lights_physical_fragment>`);
});

// Reeds and long grass, the winter's colour, paler toward the tips of what the frost has caught.
export const straw=mat=>after(mat,'straw',sh=>{
  sh.fragmentShader='uniform vec4 frost;\n'+sh.fragmentShader.replace('#include <lights_lambert_fragment>',`
    if(frost.x>0.)diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.4,.5,.1))*vec3(1.75,1.35,.85)+vec3(.05,.05,.055),.85*frost.x);
    #include <lights_lambert_fragment>`);
});

// Crowns (trees.js): conifers carry it along the top of each bough and stay dark beneath; a broad crown is white with rime all through.
export function crowns(mats) {
  for(const [name,mat] of Object.entries(mats))after(mat,'crown',sh=>{
    const far=name.startsWith('far'),broad=/broad/i.test(name);
    sh.uniforms.rime={value:broad?1:0};
    const lay=(up,tone)=>`mix(smoothstep(.30,.80,${up}+.55*(${tone}-.62)),.50+.42*smoothstep(-.3,.8,${up}),rime)*smoothstep(.10,.55,${tone})`;
    if(far)sh.fragmentShader='uniform vec4 frost; uniform float rime;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      if(frost.x>0.)outgoingLight=mix(outgoingLight,diffuse*mix(vec3(1.),lamp,.55)*${white}*(.62+.45*tone),frost.x*leaf*${lay('n.y','tone')});
      #include <opaque_fragment>`);
    else {
      sh.vertexShader='varying float upward;\n'+sh.vertexShader.replace('tone=shade;','tone=shade; upward=normalize(mat3(instanceMatrix)*normal).y;');
      sh.fragmentShader='uniform vec4 frost; uniform float rime; varying float upward;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      if(frost.x>0.){float leafy=sampledDiffuseColor.g*tone*1.3;outgoingLight=mix(outgoingLight,diffuse*mix(vec3(1.),crownLight,.55)*${white}*(.62+.45*leafy),frost.x*${lay('upward','leafy')});}
      #include <opaque_fragment>`);
    }
  });
}

// The far ranges (landscape.js): white down to their feet but for the steepest faces.
export const summits=mat=>after(mat,'summits',sh=>{
  sh.fragmentShader='uniform vec4 frost;\n'+sh.fragmentShader.replace('#include <alphamap_fragment>',`
    if(frost.x>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.85,.95),frost.x*smoothstep(.20,.62,slope.y+.45*(vColor.r-.35)+.25*(vColor.g-.5))*.88);
    #include <alphamap_fragment>`);
});
