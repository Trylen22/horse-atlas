// Photo mode: the world holds still, the camera comes loose, and she keeps the picture.
//
// index.html hands the whole frame over while this is open (see frame()), so nothing in the game is stepped: the horse,
// the clock, the missions and the lines people are speaking all wait where they are. The riding camera is borrowed, not
// copied, because the scenery culls, fades and reflects for that one. It is given back to the bit on the way out.
//
// The looks are one small pass over the finished frame on the canvas, and the saved picture is that same canvas drawn
// larger, so what is on the screen is what is kept.
import * as T from 'three';
import {NAMES} from './minimap.js';

const {min,max,abs,hypot,sin,cos,tan,asin,atan2,round,exp,sqrt,PI}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
const NEAREST=1.1,FARTHEST=19,DRIFT=4.5;                    // metres; scenery stands ready about 25 m round the rider

// ── timers ── A few things in the game wait by setTimeout and not by the frame (a mission's card, a scarecrow's second
// line, the tail of a crash). Those stop with the rest of the world and go on from what was left. Loaded first, so every
// module's timers are known here. Our own use late() and run on.
const late=window.setTimeout.bind(window),drop=window.clearTimeout.bind(window),waiting=new Map();let held=false;
function arm(id,t) {
  t.at=performance.now()+t.left;
  t.real=late(()=>{waiting.delete(id);t.f(...t.args);},t.left);
}
window.setTimeout=(f,ms=0,...args)=>{
  if(typeof f!=='function')return late(f,ms,...args);
  const t={f,args,left:max(0,+ms||0),at:0,real:0};
  if(held){const id=late(()=>{},0);waiting.set(id,t);return id;}
  t.at=performance.now()+t.left;
  const id=t.real=late(()=>{waiting.delete(id);f(...args);},ms);
  waiting.set(id,t);return id;
};
window.clearTimeout=id=>{const t=waiting.get(id);waiting.delete(id);drop(t?t.real:id);};
function holdTimers(on) {
  if(on===held)return;
  held=on;const now=performance.now();
  for(const [id,t] of [...waiting])if(on){drop(t.real);t.left=max(0,t.at-now);}else arm(id,t);
}

// ── keys ── Heard before anyone else's, or W would set him walking the moment the world starts again. The browser's own
// use of a key (Tab, the slider's arrows, Enter on a button) is left alone. A key let go is only kept from the game if it
// went down in here: one held since before must still be seen to come up.
let keys=null;const down=new Set();
addEventListener('keydown',e=>{if(!keys)return;down.add(e.code);e.stopImmediatePropagation();keys(e);},true);
addEventListener('keyup',e=>{if(down.delete(e.code) && keys)e.stopImmediatePropagation();},true);

// ── looks ── Sizes are in shares of the picture's height, so a larger picture gets the same look and not a finer one.
const LOOKS={
  natural:['Natural',''],
  warm:['Warm',`
    c=pow(c,vec3(.93,1.,1.13)); float l=dot(c,W); c=mix(vec3(l),c,1.06);
    c=mix(c,c*c*(3.-2.*c),.12); c+=vec3(.050,.022,-.004)*(1.-l)*(1.-l);`],
  silver:['Silver',`
    float l=dot(c,vec3(.36,.54,.10)); l=mix(l,l*l*(3.-2.*l),.55); l=.025+.965*l;
    vec2 v=at-.5; l*=1.-.32*dot(v,v); c=l*mix(vec3(.985,1.,1.02),vec3(1.012,1.,.975),l);`],
  // Each spot takes the calmest of the four patches round it (Kuwahara): flat strokes, edges kept. Then paper.
  storybook:['Storybook',`
    vec2 s=vec2(1./aspect,1.)/760.; vec3 best=c; float least=9.;
    for(int k=0;k<4;k++) {
      vec2 way=vec2(k%2==0?1.:-1.,k<2?1.:-1.); vec3 m=vec3(0.); float q=0.;
      for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 t=texture2D(src,at+way*vec2(i,j)*s).rgb;m+=t;q+=dot(t*t,W);}
      m/=16.; float spread=q/16.-dot(m*m,W); if(spread<least){least=spread;best=m;}
    }
    c=mix(best,c,.12); float l=dot(c,W); c=mix(vec3(l),c,1.22);
    c=vec3(.055,.045,.04)+c*vec3(.95,.93,.875);
    vec2 v=abs(at-.5)*2.; float edge=smoothstep(.80,1.12,pow(pow(v.x,6.)+pow(v.y,6.),1./6.)); c=mix(c,vec3(.965,.935,.865),.6*edge);`]
};
const glass=code=>new T.ShaderMaterial({uniforms:{src:{value:null},aspect:{value:1}},depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader:`varying vec2 at; uniform sampler2D src; uniform float aspect; const vec3 W=vec3(.2126,.7152,.0722);
    void main(){ vec3 c=texture2D(src,at).rgb; ${code} gl_FragColor=vec4(clamp(c,0.,1.),1.); }`});

const CSS=`
body.photoing > :not(#view,#photo), body.photoing > :not(#view,#photo) *,
body.photoing #view > :not(#c), body.photoing #view > :not(#c) * { visibility:hidden !important }
body.photoing #c { filter:none !important; transition:none }
#photo { position:fixed; inset:0; z-index:40; display:flex; flex-direction:column; color:var(--paper); font:14px/1.4 system-ui,sans-serif;
  -webkit-user-select:none; user-select:none; -webkit-touch-callout:none }
#photo[hidden], #photo [hidden] { display:none !important }
#photo .stage { position:relative; flex:1; min-height:0; margin:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left); touch-action:none; cursor:grab }
#photo .stage:active { cursor:grabbing }
#photo .rim { position:absolute; inset:0; box-sizing:border-box; border:solid #fbf9f4; pointer-events:none }
#photo .rim div { position:absolute; left:0; right:0; top:100%; display:flex; align-items:center; justify-content:space-between; font-family:Georgia,serif; color:#3a3d3f; white-space:nowrap; line-height:1 }
#photo .rim span:last-child { color:#85898b }
#photo .flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none }
#photo .tray { background:var(--ink); display:grid; align-items:center; gap:6px 18px; grid-template-columns:auto minmax(150px,1fr) auto auto auto;
  padding:8px max(18px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left)) }
#photo button { min-height:44px; min-width:44px; color:var(--paper); background:none; font-weight:500; font-size:14px; border-radius:22px; padding:0 16px; touch-action:manipulation }
#photo .looks { display:flex; gap:2px }
#photo .looks button, #photo .edge { position:relative }
#photo :is(.looks button,.edge)[aria-pressed=true] { color:var(--lamp); background:radial-gradient(ellipse 60% 90% at 50% 108%,#87decc4d,#87decc00) }
#photo :is(.looks button,.edge)[aria-pressed=true]::after { content:''; position:absolute; left:50%; bottom:7px; width:20px; height:2px; margin-left:-10px; border-radius:2px; background:var(--lamp) }
#photo .hour { display:flex; align-items:center; gap:12px; min-width:0 }
#photo .hour output { min-width:66px; text-align:right; font-variant-numeric:tabular-nums; color:var(--tan) }
#photo input { -webkit-appearance:none; appearance:none; flex:1; min-width:0; height:44px; margin:0; background:none; cursor:pointer; touch-action:none;
  --track:linear-gradient(90deg,#3a3f55 18%,#c9793e 26%,#eadcb8 38%,#eadcb8 64%,#c9793e 77%,#3a3f55 86%) }
#photo input::-webkit-slider-runnable-track { height:4px; border-radius:4px; background:var(--track) }
#photo input::-moz-range-track { height:4px; border-radius:4px; background:var(--track) }
#photo input::-webkit-slider-thumb { -webkit-appearance:none; width:24px; height:24px; margin-top:-10px; border-radius:50%; background:var(--lamp); box-shadow:0 0 0 3px var(--ink) }
#photo input::-moz-range-thumb { width:24px; height:24px; border:0; border-radius:50%; background:var(--lamp); box-shadow:0 0 0 3px var(--ink) }
#photo .shutter { width:60px; height:60px; padding:0; border-radius:50%; border:3px solid var(--paper); background:var(--paper) content-box; padding:4px }
#photo .shutter:active { background-color:var(--lamp) }
#photo .shutter:disabled { opacity:.45 }
#photo .word { grid-column:1/-1; margin:0; text-align:center; color:var(--tan) }
#photo .print { position:absolute; inset:0; display:flex; flex-direction:column; background:var(--ink);
  padding:max(18px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left)) }
#photo .print figure { flex:1; min-height:0; margin:0; display:grid; place-items:center }
#photo .print img { max-width:100%; max-height:100%; min-height:0; box-shadow:0 10px 40px #000a; -webkit-touch-callout:default; -webkit-user-select:auto; user-select:auto }
#photo .print figure { grid-template:minmax(0,1fr)/minmax(0,1fr) }
#photo .print nav { display:flex; justify-content:center; gap:12px; padding-top:12px }
#photo .print nav button { min-width:120px; background:#c4d3da14 }
#photo .print nav .keep { color:var(--ink); background:var(--lamp) }
@media (hover:hover) { #photo button:not(.shutter,.keep):hover { background-color:#c4d3da1f } #photo .shutter:hover { border-color:var(--lamp) } }
body.kb #photo :focus-visible { outline:2px solid var(--lamp); outline-offset:2px }
/* A phone or a small tablet held upright: looks, then the hour, then the shutter between the other two. */
@media (max-width:860px) {
  #photo .tray { grid-template-columns:1fr auto 1fr; padding-inline:max(12px,env(safe-area-inset-left)) }
  #photo .looks { grid-column:1/-1; justify-content:space-between; max-width:460px; width:100%; margin:auto }
  #photo .looks button { padding:0 12px }
  #photo .hour { grid-column:1/-1; padding:0 6px }
  #photo .edge { order:3; justify-self:end } #photo .shut { order:1; justify-self:start } #photo .shutter { order:2 }
  #photo .tray .word { order:4 }
}
/* A phone on its side has no height to give away: the controls stand beside the picture. */
@media (max-height:480px) and (orientation:landscape) {
  #photo { flex-direction:row }
  #photo .stage { margin-right:0 }
  #photo .tray { width:216px; box-sizing:border-box; align-content:center; overflow-y:auto; grid-template-columns:1fr auto 1fr; gap:4px; padding:6px max(10px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) 10px }
  #photo .looks { display:grid; grid-template-columns:1fr 1fr; grid-column:1/-1 } #photo .looks button { padding:0 6px }
  #photo .hour { grid-column:1/-1; flex-wrap:wrap; gap:0; justify-content:flex-end } #photo .hour input { flex:1 0 100% } #photo .hour output { margin-top:-10px }
  #photo .edge { order:3; padding:0 8px } #photo .shut { order:1; padding:0 8px } #photo .shutter { order:2 } #photo .tray .word { order:4 }
}`;

const clockText=t=>{const m=round(t*1440)%1440,h=m/60|0;return `${(h+11)%12+1}:${String(m%60).padStart(2,'0')} ${h<12?'am':'pm'}`;};

// world: what index.html lends us. can() says whether now is a moment that may be stopped.
export function photoMode({camera,renderer,look,canvas,view,controls,region,daylight,sun,sunDir,fade,can,body,settle,draw:drawWorld,audio,hear}) {
  let open=false,leaving=false,ui=null,was=null,name='natural',edge=false,wake=0,seen=0,last=0,shooting=false,file=null,url='';
  const him=new T.Vector3(),pivot=new T.Vector3(),off=new T.Vector3(),aim={yaw:0,pitch:0,far:6};
  const a=new T.Vector3(),b=new T.Vector3(),stand=[];
  const stir=(ms=2500)=>{wake=performance.now()+ms;};

  // ── the camera ──
  const floor=(x,z)=>region?max(region.height(x,z),-1):0;    // -1 is the water
  // Out of him along the shortest way: the line of his barrel is fat, a leg or his head is not.
  function clear(p) {
    for(let k=0;k<4;k++) {
      let deep=0;
      for(const q of stand){const d=q.r-p.distanceTo(q.at);if(d>deep){deep=d;a.copy(q.at);}}
      if(!deep)return;
      b.subVectors(p,a);if(b.lengthSq()<1e-6)b.set(0,1,0);
      p.addScaledVector(b.normalize(),deep+.002);
      p.y=max(p.y,floor(p.x,p.z)+.3);
    }
  }
  function pose() {
    const flat=hypot(off.x,off.z);if(flat>DRIFT){off.x*=DRIFT/flat;off.z*=DRIFT/flat;}
    off.y=clamp(off.y,-1.1,3.5);
    pivot.copy(him).add(off);pivot.y=max(pivot.y,floor(pivot.x,pivot.z)+.25);
    aim.far=clamp(aim.far,NEAREST,FARTHEST);aim.pitch=clamp(aim.pitch,-.5,1.45);
    camera.position.set(sin(aim.yaw)*cos(aim.pitch),sin(aim.pitch),cos(aim.yaw)*cos(aim.pitch)).multiplyScalar(aim.far).add(pivot);
    camera.position.y=max(camera.position.y,floor(camera.position.x,camera.position.z)+.3);
    clear(camera.position);camera.lookAt(pivot);camera.updateMatrixWorld(true);
  }
  function begin() {
    camera.updateMatrixWorld(true);
    him.copy(controls.target);camera.getWorldDirection(a);
    const d=clamp(b.subVectors(him,camera.position).dot(a),1.5,FARTHEST);
    pivot.copy(camera.position).addScaledVector(a,d);off.subVectors(pivot,him);
    a.negate();aim.yaw=atan2(a.x,a.z);aim.pitch=asin(clamp(a.y,-1,1));aim.far=d;
    stand.length=0;for(const q of body())stand.push(q);
  }

  // ── one picture on the canvas ──
  const stage3=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1),tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const quad=new T.Mesh(tri);quad.frustumCulled=false;stage3.add(quad);
  const mats={};let copy=null;const size=new T.Vector2();
  function tint() {
    if(name==='natural')return;
    renderer.getDrawingBufferSize(size);
    if(copy && (copy.image.width!==size.x || copy.image.height!==size.y)){copy.dispose();copy=null;}
    copy??=Object.assign(new T.FramebufferTexture(size.x,size.y),{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(copy);
    const m=mats[name]??=glass(LOOKS[name][1]);m.uniforms.src.value=copy;m.uniforms.aspect.value=size.x/size.y;quad.material=m;
    const clean=renderer.autoClear;renderer.autoClear=false;renderer.render(stage3,eye);renderer.autoClear=clean;
  }
  function draw() {
    pose();
    // As frame() places the light, which an hour chosen here has moved.
    const half=daylight.reach+was.reach,sc=sun.shadow.camera;
    if(sc.right!==half){sc.left=sc.bottom=-half;sc.right=sc.top=half;sc.far=80+half*2;sc.updateProjectionMatrix();}
    sun.position.copy(sun.target.position).addScaledVector(sunDir,40+half);
    settle(pivot);                                         // walls and rises between him and the camera may bring it closer
    clear(camera.position);camera.lookAt(pivot);camera.updateMatrixWorld(true);
    drawWorld();tint();
  }

  // ── in and out ──
  function enter() {
    if(open || !can())return false;
    ui??=build();begin();
    was={pos:camera.position.clone(),quat:camera.quaternion.clone(),fov:camera.fov,t:daylight.t,reach:sun.shadow.camera.right-daylight.reach,fade:fade.value,gain:null};
    open=true;leaving=false;holdTimers(true);keys=press;
    fade.value=0;                                          // the coat's close-up fade is for riding
    const s=audio();if(s){was.gain=[s.out.gain,s.out.gain.value];s.out.gain.setTargetAtTime(.6*s.out.gain.value,s.ctx.currentTime,.25);}
    ui.hour.value=daylight.t*24;ui.said.value=clockText(daylight.t);
    ui.place.textContent=placeName();ui.word.hidden=true;ui.root.hidden=false;document.body.classList.add('photoing');
    choose(name);last=performance.now();fit();stir();
    ui.shutter.focus({preventScroll:true});
    return true;
  }
  function leave(){if(open && !shooting){back();leaving=true;}}
  // Done at the top of a frame, so the game draws the very next picture and nothing half restored is seen.
  function restore() {
    open=leaving=false;keys=null;
    daylight.set(was.t);daylight.t=was.t;                  // set() rounds in the last place
    fade.value=was.fade;
    camera.position.copy(was.pos);camera.quaternion.copy(was.quat);camera.fov=was.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    if(was.gain)was.gain[0].setTargetAtTime(was.gain[1],audio()?.ctx.currentTime ?? 0,.25);
    copy?.dispose();copy=null;
    document.activeElement?.blur?.();ui.root.hidden=true;document.body.classList.remove('photoing');view.style.inset='';
    holdTimers(false);
  }
  function placeName() {
    if(!region)return 'Open Pasture';
    let best='The Valley',least=260;
    for(const k in region.places){const [x,z]=region.places[k],d=hypot(x-him.x,z-him.z);if(d<least && NAMES[k]){least=d;best=NAMES[k];}}
    return best;
  }
  // Called for every frame while open. True while the game should stay as it is.
  function frame(now) {
    if(leaving){restore();return false;}
    hear(min(.05,max(0,(now-last)/1000)));last=now;
    // Still, it is drawn four times a second, which is enough for scenery that is still arriving.
    if(!ui.print.hidden || now>wake && now-seen<250)return true;
    seen=now;draw();return true;
  }

  // ── the picture ── The view shrinks to what the controls leave free, so nothing in the picture is hidden behind them.
  const rim=(w,h)=>{const m=min(w,h);return {b:round(m*.028),foot:round(m*.082),type:round(min(m*.031,w*.034))};};
  function fit() {
    const r=ui.stage.getBoundingClientRect(),{b:e,foot,type}=rim(r.width,r.height),k=edge?1:0;
    ui.rim.hidden=!edge;ui.rim.style.borderWidth=`${e}px ${e}px ${foot}px`;ui.foot.style.height=foot+'px';ui.foot.style.fontSize=type+'px';
    view.style.inset=`${r.top+k*e}px ${innerWidth-r.right+k*e}px ${innerHeight-r.bottom+k*foot}px ${r.left+k*e}px`;
    stir();
  }
  function choose(k){name=k;for(const q of ui.looks)q.setAttribute('aria-pressed',q.dataset.look===k);stir();}

  function click() {
    const s=audio();if(!s)return;
    const {ctx,out}=s,n=ctx.sampleRate*.05|0,buf=ctx.createBuffer(1,n,ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*exp(-i/(ctx.sampleRate*.006));
    // The mirror up, then the curtain: two dry ticks, the second lower.
    for(const [wait,tone,vol] of [[0,2600,.5],[.075,1500,.7]]) {
      const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
      src.buffer=buf;f.type='bandpass';f.frequency.value=tone;f.Q.value=.8;g.gain.value=vol;
      src.connect(f).connect(g).connect(out);src.start(ctx.currentTime+wait);
    }
  }
  const page=()=>document.createElement('canvas');
  // All one tone means the draw failed quietly, as it does when memory is short.
  function blank(c) {
    const t=page();t.width=t.height=24;const g=t.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,24,24);
    const d=g.getImageData(0,0,24,24).data;let lo=255,hi=0;
    for(let i=0;i<d.length;i+=4){const l=(d[i]+d[i+1]+d[i+2])/3;lo=min(lo,l);hi=max(hi,l);if(d[i+3]<255)return true;}
    return hi-lo<3;
  }
  function develop() {
    const gl=renderer.getContext(),w=view.clientWidth,h=view.clientHeight,before=renderer.getPixelRatio();
    const screen=max(before,min(devicePixelRatio,2)),touch=navigator.maxTouchPoints>0;
    // Up to twice the screen each way, within what a tablet's browser can hold for a moment.
    const top=min(screen*2,sqrt((touch?8e6:16e6)/(w*h)),4096/max(w,h),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)/max(w,h));
    const tries=[...new Set([max(screen,top),max(screen,.75*top),screen,before,1])].filter((r,i)=>i>3 || r>=before);
    let out=null;
    for(const r of tries) {
      try {
        if(gl.isContextLost())break;
        for(let i=0;i<8 && gl.getError();i++);
        // At this size two samples a pixel are as smooth as four on the screen, at half the memory.
        look.view.samples=r>1.25*before?2:4;
        renderer.setPixelRatio(r);
        if(gl.drawingBufferWidth!==canvas.width || gl.drawingBufferHeight!==canvas.height)throw Error('smaller buffer than asked');
        draw();
        const bad=gl.getError();if(bad)throw Error('GL '+bad);
        out=mount(canvas,canvas.width/w);
        if(blank(canvas))throw Error('blank');
        break;
      } catch(e){console.warn('photo at',r,e.message);if(out){out.width=out.height=0;out=null;}}
    }
    // The large buffers go now, by being drawn over at the usual size.
    copy?.dispose();copy=null;look.view.samples=4;look.view.dispose();renderer.setPixelRatio(before);draw();
    if(!out)throw Error('no picture');
    return out;
  }
  // The canvas keeps its picture only until this task ends, so it is copied here, straight after the draw.
  function mount(c,k) {
    const o=page(),g=o.getContext('2d',{alpha:false});
    if(!edge){o.width=c.width;o.height=c.height;g.drawImage(c,0,0);return o;}
    const r=ui.stage.getBoundingClientRect(),m=rim(r.width,r.height),e=round(m.b*k),foot=round(m.foot*k);
    o.width=c.width+2*e;o.height=c.height+e+foot;
    g.fillStyle='#fbf9f4';g.fillRect(0,0,o.width,o.height);g.drawImage(c,e,e);
    g.font=`${m.type*k}px Georgia, serif`;g.textBaseline='middle';const y=e+c.height+foot/2;
    g.fillStyle='#3a3d3f';g.fillText(ui.place.textContent,e,y);
    g.fillStyle='#85898b';g.textAlign='right';g.fillText('Horse Atlas',o.width-e,y);
    return o;
  }
  const beat=ms=>new Promise(r=>late(r,ms));
  async function shoot() {
    if(shooting || !open || leaving || !ui.print.hidden)return;
    shooting=true;ui.shutter.disabled=true;ui.word.hidden=true;let sheet=null;
    click();
    ui.flash.animate([{opacity:matchMedia('(prefers-reduced-motion: reduce)').matches?.25:.9},{opacity:0}],{duration:380,easing:'ease-out'});
    try {
      await beat(60);                                      // the flash is seen first: the large picture takes a moment
      sheet=develop();
      const blob=await new Promise(r=>sheet.toBlob(r,'image/jpeg',.93));
      if(!blob)throw Error('no file');
      const d=new Date(),two=n=>String(n).padStart(2,'0');
      file=new File([blob],`horse-atlas-${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`,{type:'image/jpeg'});
      url=URL.createObjectURL(file);ui.img.src=url;await ui.img.decode().catch(()=>{});
      ui.note.hidden=true;ui.print.hidden=false;ui.keep.focus({preventScroll:true});
    } catch(e) {
      console.error(e);file=null;ui.word.textContent='The picture did not come out. Try again.';ui.word.hidden=false;
    } finally {
      if(sheet)sheet.width=sheet.height=0;                 // Safari holds a canvas's memory until it is made empty
      shooting=false;ui.shutter.disabled=false;stir();
    }
  }
  function tell(text){ui.note.textContent=text;ui.note.hidden=false;}
  function download() {
    const l=document.createElement('a');l.href=url;l.download=file.name;l.click();
    tell('Saved with your downloads.');
  }
  // The share sheet only opens straight from a tap, so nothing here waits before asking for it: the file is ready.
  function keep() {
    if(!file)return;
    if(!navigator.canShare?.({files:[file]}))return download();
    navigator.share({files:[file]}).catch(e=>{
      if(e.name==='AbortError' || e.name==='InvalidStateError')return;   // she closed it, or it is already open
      if(navigator.maxTouchPoints)tell('That did not open. Hold a finger on the picture to save it.');else download();
    });
  }
  function back() {
    ui.print.hidden=true;ui.img.removeAttribute('src');if(url)URL.revokeObjectURL(url);url='';file=null;stir();
  }

  // ── controls ──
  function press(e) {
    if(e.key!=='Escape' || e.repeat)return;
    e.preventDefault();ui.print.hidden?leave():back();
  }
  function build() {
    const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
    const root=document.createElement('div');root.id='photo';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Photo');
    root.innerHTML=`<div class="stage"><div class="rim"><div><span></span><span>Horse Atlas</span></div></div><div class="flash"></div></div>
      <div class="tray"><div class="looks" role="group" aria-label="Look">${Object.entries(LOOKS).map(([k,[n]])=>`<button data-look="${k}">${n}</button>`).join('')}</div>
        <label class="hour"><input type="range" min="0" max="24" step="0.05" aria-label="Time of day"><output></output></label>
        <button class="edge" aria-pressed="false">Frame</button><button class="shutter" aria-label="Take the picture"></button><button class="shut">Close</button>
        <p class="word" role="status" hidden></p></div>
      <div class="print" hidden><figure><img alt="Your picture"></figure><p class="word" role="status" hidden></p><nav><button class="again">Back</button><button class="keep">Save</button></nav></div>`;
    document.body.append(root);
    const q=s=>root.querySelector(s),u={root,stage:q('.stage'),rim:q('.rim'),foot:q('.rim div'),place:q('.rim span'),flash:q('.flash'),looks:[...root.querySelectorAll('.looks button')],
      hour:q('input'),said:q('output'),edge:q('.edge'),shutter:q('.shutter'),word:q('.tray .word'),print:q('.print'),img:q('img'),note:q('.print .word'),keep:q('.keep')};
    for(const l of u.looks)l.onclick=()=>choose(l.dataset.look);
    u.hour.oninput=()=>{const t=u.hour.value/24;daylight.set(t);u.said.value=clockText(t);u.hour.setAttribute('aria-valuetext',u.said.value);stir();};
    u.edge.onclick=()=>{edge=!edge;u.edge.setAttribute('aria-pressed',edge);fit();};
    u.shutter.onclick=shoot;q('.shut').onclick=leave;q('.again').onclick=back;u.keep.onclick=keep;

    // One finger or the left button circles him. Two fingers move the frame and pinch; the right button and the wheel do the same.
    const at=new Map(),s=u.stage;
    const slide=(dx,dy)=>{
      const k=2*aim.far*tan(camera.fov*PI/360)/max(1,view.clientHeight);
      off.subVectors(pivot,him);
      off.addScaledVector(a.setFromMatrixColumn(camera.matrixWorld,0),-dx*k).addScaledVector(b.setFromMatrixColumn(camera.matrixWorld,1),dy*k);
    };
    const pair=()=>{const [p,r]=at.values();return {x:(p.x+r.x)/2,y:(p.y+r.y)/2,d:max(12,hypot(p.x-r.x,p.y-r.y))};};
    s.onpointerdown=e=>{if(at.size>1)return;try{s.setPointerCapture(e.pointerId);}catch(_){}at.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2 || e.shiftKey});};
    s.onpointermove=e=>{
      const p=at.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y,before=at.size>1?pair():null;p.x=e.clientX;p.y=e.clientY;
      if(before){const n=pair();aim.far=clamp(aim.far*before.d/n.d,NEAREST,FARTHEST);slide(n.x-before.x,n.y-before.y);}
      else if(p.pan)slide(dx,dy);
      else{const k=2*PI/max(1,view.clientHeight);aim.yaw-=dx*k*.8;aim.pitch=clamp(aim.pitch+dy*k*.6,-.5,1.45);}
      stir();
    };
    s.onpointerup=s.onpointercancel=s.onlostpointercapture=e=>at.delete(e.pointerId);
    s.addEventListener('wheel',e=>{e.preventDefault();aim.far=clamp(aim.far*exp(clamp(e.deltaY*(e.deltaMode?16:1),-160,160)*(e.ctrlKey?.008:.0014)),NEAREST,FARTHEST);stir();},{passive:false});
    s.oncontextmenu=e=>e.preventDefault();
    for(const t of ['gesturestart','gesturechange'])root.addEventListener(t,e=>e.preventDefault());   // Safari's own page zoom
    new ResizeObserver(()=>{if(open)fit();}).observe(u.stage);
    return u;
  }
  document.addEventListener('visibilitychange',()=>stir());
  // daynight.js writes the hour down when the page goes. It gets the real one, not the one chosen for a picture.
  addEventListener('pagehide',()=>{if(open){daylight.set(was.t);daylight.t=was.t;}},true);
  addEventListener('pageshow',()=>{if(open){daylight.set(ui.hour.value/24);stir();}});

  return {enter,leave,frame,draw,shoot,can,get open(){return open;},get file(){return file;},get aim(){return aim;},get off(){return off;},him,get look(){return name;},get waiting(){return waiting.size;}};
}
