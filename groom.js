// Brushing him. He picks up dust as he is ridden; standing in the yard at Home Farm he can be brushed. The camera comes in
// beside him, a finger is a body brush, and the coat comes up clean behind it, exactly where it went. He likes it.
//   dusty(material)   the dust and the shine, added to a coat's shader (index.html's coat, and guest.js for the other six)
//   grooming(...)     the button, the brush, the view, and what he and the dog make of it
// How much dust he carries (d) and how much of the last brushing is left (k) are two numbers. Where he was brushed is a
// byte on every vertex of his coat, so riding never touches it: only the two numbers change. The save keeps the bytes in
// 4 cm cells, one letter each: story2.moments.coat[horse]={d,k,c}.
import * as T from 'three';
import {ground,wear,trailDistance,nearby,walkable} from './valley.js';
import {story2} from './story.js';
import {saveStory,obstacles} from './world.js';
import {wetness} from './weather.js';
import {thin} from './thin.js';
import {COAT} from './coat.js';

const {sin,cos,abs,min,max,hypot,exp,ceil,round,PI,random}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},wrap=a=>Math.atan2(sin(a),cos(a));

// ── the coat ── on: dust carried, brushing left, brushed all over (the last of it, when he is done). at: where the brush
// is, in the coat's own space, and how hard it presses. A horse who shares the shader but not the bytes has neither.
const coats=new WeakMap();
export function dusty(m) {
  const u={uGroom:{value:new T.Vector3()},uGroomAt:{value:new T.Vector4()}},was=m.onBeforeCompile,key=m.customProgramCacheKey();
  coats.set(m,u);
  m.onBeforeCompile=(sh,r)=>{was.call(m,sh,r);Object.assign(sh.uniforms,u);
    const put=(where,a,b)=>{if(!sh[where].includes(a))throw Error('coat: no '+a);sh[where]=sh[where].replace(a,b);};
    put('vertexShader','#include <common>','#include <common>\nattribute vec2 aGroom;varying vec2 vGroom;');
    // (the second byte says these are his: 127. One that is missing reads as 0, or as whatever was left there, 1.)
    put('vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvGroom=vec2(aGroom.x,step(abs(aGroom.y-.5),.2));');
    put('fragmentShader','#include <common>','#include <common>\nvarying vec2 vGroom;uniform vec3 uGroom;uniform vec4 uGroomAt;float gShine,gKept,gFine,gMud;vec3 gClean;float gRough;');
    // Mud goes on at this line (coat.js, laid on after this): what is under it is remembered, and is there again where he has been brushed.
    put('fragmentShader','#include <metalnessmap_fragment>',`gClean=diffuseColor.rgb;gRough=roughnessFactor;
      #include <metalnessmap_fragment>
      gKept=0.;gFine=.5;gMud=clamp(distance(diffuseColor.rgb,gClean)*9.,0.,1.);
      if(vGroom.y>.5) {
        gFine=.5*vn(vRest*vec3(31.,67.,59.)+1.3)+.3*vn(vRest*vec3(83.,151.,139.))+.2*vn(vRest*310.);
        gKept=smoothstep(.1,.88,max(vGroom.x,uGroom.z)*(.78+.44*gFine))*uGroom.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,gClean,gKept);roughnessFactor=mix(roughnessFactor,gRough,gKept);
      }`);
    put('fragmentShader','#include <lights_physical_fragment>',`gShine=0.;
      if(vGroom.y>.5) {
        vec3 q=vRest;float up=normalize(vRestN).y,broad=vn(q*vec3(6.,9.,8.)+3.7),fine=gFine,kept=gKept;
        float low=smoothstep(.95,.2,q.y),under=smoothstep(.15,-.7,up)*smoothstep(.72,.95,q.y),top=smoothstep(.2,.95,up)*smoothstep(1.2,1.42,q.y)*smoothstep(1.,.55,q.x);
        float bare=smoothstep(-.98,-.86,q.x)*(1.-.8*smoothstep(1.02,1.2,q.x)*smoothstep(1.3,1.5,q.y));   // little on his face, none on the dock
        float film=(.36+.34*low+.26*under+.38*top)*(.45+.62*broad+.35*(fine-.5))*bare;
        float pale=smoothstep(.07,.24,dot(diffuseColor.rgb,vec3(.3,.6,.1)));                       // on a pale coat dust shows by being brown, on a dark one by being light
        float dust=min(.5+.12*pale,film*uGroom.x*(.86+.5*pale))*(1.-kept)*(1.-gMud);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.34,.235,.135),vec3(.235,.125,.05),pale)*(.85+.3*fine),dust);
        roughnessFactor=mix(roughnessFactor,.97,min(1.,dust*1.7))-.07*kept+.12*(fine-.5)*kept;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,1.05,.98)*(.94+.12*smoothstep(.35,.7,vn(q*vec3(19.,21.,19.)))),kept);
        vec3 b=q-uGroomAt.xyz;diffuseColor.rgb*=1.-uGroomAt.w*exp(-dot(b,b)*150.);
        gShine=kept;
      }
      #include <lights_physical_fragment>`);
    put('fragmentShader','#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=1.+.18*gShine;reflectedLight.indirectSpecular*=1.+.3*gShine;');
  };
  m.customProgramCacheKey=()=>key+'-dust';
  return m;
}

const CELL=.04,LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const NEW=.32,RIDDEN=.62;                                  // what he has on him the first time; the most that riding puts there (a roll can do more)
const YARD=[-9,-24],NEAR=26,BARN=[-14.3,-3.7,-35.7,-24.4,5];
const LONG=.115,WIDE=.068;                                 // half the brush, in metres
const WITHERS=[.34,1.52],POLL=[1.12,1.95],FLANK=[-.36,1.08];
// What the dog says: when it starts, somewhere in the middle, when it tickles, when he is done. One of each at the most, and three in all.
const SAY={
  start:['You missed a bit. All of it.','That’s most of the farm, on him.','I’m next. I’m not next. I never am.'],
  middle:['I do mine on the sofa.','He’ll fall asleep. Then he’ll fall over.','I’d leave some. He was saving it.'],
  tickle:['That’s the tickly bit. Everybody knows that.'],
  done:['Very shiny. He’ll be in mud by four.','I can see myself in him. I look good.','Now nobody touch him. Or lean on him. Or look.'],
  clean:['He’s clean. You just like it.'],
};

export function grooming({scene,camera,canvas,film,horse,dog,fun,quests,rail,sound,wake,audio,daylight,stall,quiet,off}) {
  const s=horse.state,I=horse.idle,B=horse.B,seen=story2.moments;
  let on=null,open=false,look=0,still=0,offered=false,far=0,rolled=false,kept=null;

  // ── his coat, as numbers ──
  const bodies=new Map();
  function fit(mesh,coarse) {                              // the bytes: x how clean, y that they are his
    const g=mesh.geometry,n=g.attributes.position.count,a=new T.BufferAttribute(new Uint8Array(n*4),4,true);
    for(let i=1;i<n*4;i+=4)a.array[i]=127;
    a.setUsage(T.DynamicDrawUsage);g.setAttribute('aGroom',a);
    const b={mesh,n,a,c:a.array,p:g.attributes.position.array,nor:g.attributes.normal.array,u:coats.get(mesh.material),coarse,key:null,net:null,got:0};
    bodies.set(mesh,b);return b;
  }
  // Which vertices are in which cell, and how much each counts towards being done: the ones a brush can reach, by the dust there.
  function net(b) {
    if(b.net)return b.net;
    const {p,nor,n}=b,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(let i=0;i<n*3;i++){const k=i%3;if(p[i]<lo[k])lo[k]=p[i];if(p[i]>hi[k])hi[k]=p[i];}
    const nx=ceil((hi[0]-lo[0])/CELL)+1,ny=ceil((hi[1]-lo[1])/CELL)+1,nz=ceil((hi[2]-lo[2])/CELL)+1,start=new Int32Array(nx*ny*nz+1),order=new Int32Array(n),cell=new Int32Array(n),w=new Float32Array(n);
    let all=0;
    for(let i=0;i<n;i++) {
      const x=p[i*3],y=p[i*3+1],up=nor[i*3+1];
      cell[i]=((x-lo[0])/CELL|0)+nx*(((y-lo[1])/CELL|0)+ny*((p[i*3+2]-lo[2])/CELL|0));start[cell[i]+1]++;
      const out=nor[i*3+2]*Math.sign(p[i*3+2]);w[i]=x<1.12 && y>.78 && abs(p[i*3+2])>.04 && (out>.45 || up>.35 && out>.12)?1:0;
    }
    const full=[],rank=new Int32Array(nx*ny*nz).fill(-1);
    for(let i=0;i<nx*ny*nz;i++){if(start[i+1]){rank[i]=full.length;full.push(i);}start[i+1]+=start[i];}
    const next=start.slice();for(let i=0;i<n;i++)order[next[cell[i]]++]=i;
    for(let i=0;i<n;i++)if(w[i])all+=w[i]/=start[cell[i]+1]-start[cell[i]];              // by the patch, not by the vertex: elbows are finely made
    return b.net={lo,nx,ny,nz,start,order,w,all,full,rank};
  }
  const touched=(b,from,to)=>{b.a.addUpdateRange(from*4,(to-from+1)*4);b.a.needsUpdate=true;};
  function fill(b,v){for(let i=0;i<b.n*4;i+=4)b.c[i]=v;b.a.clearUpdateRanges();touched(b,0,b.n-1);tally(b);}
  function tally(b){if(!b.net)return;b.got=0;for(let i=0;i<b.n;i++)b.got+=b.net.w[i]*b.c[i*4]/255;}
  function pack(b) {
    if(!b.net)return b.key && record(b.key).c || '';
    const {full,start,order}=b.net;let t='',any=0,most=1;
    for(const c of full){let v=0;for(let i=start[c];i<start[c+1];i++)v+=b.c[order[i]*4];v=round(v/(start[c+1]-start[c])/255*63);any=max(any,v);most=min(most,v/63);t+=LETTERS[v];}
    return !any?'':most===1?'*':t;
  }
  function unpack(b,t) {
    if(!t)return fill(b,0);
    if(t==='*')return fill(b,255);
    const {lo,nx,ny,nz,full,rank}=net(b),v=new Float32Array(full.length);
    if(t.length!==v.length){let k=0;for(const l of t)k+=max(0,LETTERS.indexOf(l));return fill(b,round(k/t.length*255/63));}    // a body of another fineness: evenly, then
    for(let i=0;i<v.length;i++)v[i]=max(0,LETTERS.indexOf(t[i]))*255/63;
    for(let i=0;i<b.n;i++) {
      const x=(b.p[i*3]-lo[0])/CELL-.5,y=(b.p[i*3+1]-lo[1])/CELL-.5,z=(b.p[i*3+2]-lo[2])/CELL-.5,X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let sum=0,by=0;
      for(let q=0;q<8;q++) {
        const u=X+(q&1),h=Y+(q>>1&1),e=Z+(q>>2);if(u<0 || h<0 || e<0 || u>=nx || h>=ny || e>=nz)continue;
        const r=rank[u+nx*(h+ny*e)];if(r<0)continue;const k=(1-abs(x-u))*(1-abs(y-h))*(1-abs(z-e));sum+=k*v[r];by+=k;
      }
      b.c[i*4]=by?round(sum/by):0;
    }
    b.a.clearUpdateRanges();touched(b,0,b.n-1);tally(b);
  }
  const record=key=>(seen.coat??={})[key]??={d:NEW,k:1,c:''};
  let R=null,dirt=0,clock=0,mud=null;
  function keep(){if(!on || !on.key)return;const r=record(on.key);r.c=pack(on);}
  function show(all=0){const r=R;on.u.uGroom.value.set(r.d,r.k,all);}
  // Whose coat it is now: his own, or the one he has on from the stable.
  function whose() {
    if(!horse.mesh)return false;
    const suit=stall()?.suit,key=stall()?.mount ?? 'own',other=suit?.on && key!=='own',mesh=other?suit.it.mesh:horse.mesh;
    if(!other && key!=='own' && key!=='dog')return false;                     // his body is still being made
    const b=bodies.get(mesh)??fit(mesh,other?suit.coarse:horse.thin.levels[1][1]),k=other?key:'own';
    if(b===on && b.key===k && R===seen.coat?.[k])return true;
    const swap=on;if(on && on.key && seen.coat?.[on.key])keep();
    on=b;b.key=k;R=record(k);if(swap)R.k=min(R.k,1-COAT.uMud.value);unpack(b,R.c);show();return true;
  }
  // Riding: the dust comes back slowly, faster where the ground is bare, and the shine goes with it. Rain and swimming take some off.
  function ride(dt) {
    const v=abs(s.v),go=v*dt*(horse.motor || rail?.riding?0:1),rain=wetness.rainfall.value;
    if((clock-=dt)<0){clock=.5;dirt=wear(s.x,s.z)<1.95 || trailDistance(s.x,s.z)<1.9?1:0;}
    if(I.id===16 && I.w>.9){if(!rolled){rolled=true;R.d=min(1,R.d+.3);R.k*=.3;}}else rolled=false;
    if(s.swim>.4){R.d=max(min(R.d,.06),R.d-.035*dt);R.k=max(0,R.k-.006*dt);}
    else if(rain>.1)R.d=max(min(R.d,.12),R.d-.0045*rain*dt);
    else if(go>0 && R.d<RIDDEN)R.d=min(RIDDEN,R.d+go*(1/9000+dirt*min(1,v/11)/2600)*(1-.8*wetness.damp.value));
    if(go>0)R.k=max(0,R.k-go/5200);
    const m=COAT.uMud.value;if(mud!==null && m>mud)R.k=min(R.k,1-m);mud=m;      // the wallow (mud.js): no shine under that
    show();
  }

  // ── the button ──
  const ask=document.createElement('button');ask.id='brushHim';ask.type='button';ask.hidden=true;ask.innerHTML='Brush him <kbd>Enter</kbd>';film.host.append(ask);
  const ui=document.createElement('div');ui.id='groom';ui.hidden=true;ui.innerHTML='<p role="status"></p><button type="button" class="round">Other side</button><button type="button" class="done">Done</button>';film.host.append(ui);
  const css=document.createElement('style');css.textContent=`
#brushHim { position:absolute; z-index:4; transform:translate(-50%,-100%); min-height:44px; padding:8px 18px; border-radius:24px; border:1px solid #c4d3da26; background:var(--hud); color:var(--paper); font:600 17px system-ui,sans-serif; box-shadow:0 3px 14px #0005; white-space:nowrap; touch-action:manipulation }
#brushHim kbd { margin-left:6px; font-size:10px; opacity:.65 } #brushHim.second kbd, #brushHim[hidden], #groom[hidden] { display:none }
#view:is(.scene,.closeup) #brushHim { opacity:0; pointer-events:none }
#view.brushing > :is(#rideHint,#snap,#goal,#pin,#clock,#meter,#photoBtn) { visibility:hidden }
#groom { position:absolute; inset:0; z-index:5; touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; cursor:grab }
#groom.on { cursor:none } #groom.turning { cursor:grabbing }
#groom button { position:absolute; bottom:var(--bottom); min-width:96px; min-height:50px; padding:8px 22px; border-radius:32px; border:1px solid #c4d3da26; background:var(--hud); color:var(--paper); font:600 17px system-ui,sans-serif; cursor:pointer; touch-action:manipulation }
#groom button:active { color:var(--ink); background:var(--lamp) } #groom .round { left:var(--edge) } #groom .done { right:var(--edge) }
#groom p { position:absolute; left:50%; top:calc(20px + env(safe-area-inset-top)); transform:translateX(-50%); width:max-content; max-width:min(620px,86vw); margin:0; padding:9px 18px; border-radius:22px; background:var(--hud); color:var(--paper); font:17px/1.35 system-ui,sans-serif; text-align:center; transition:opacity .6s; pointer-events:none }
#groom p.bye { opacity:0 }
@media (hover:none) { #brushHim kbd { display:none } }`;document.head.append(css);
  const [hint,round2,done]=ui.children,at=new T.Vector3(),box=[];
  // Room to walk round him. The view goes round at arm's length, further off past his nose. shut[i]: one of 24 ways it cannot stand.
  const shut=new Uint8Array(24),reach=a=>1+.34*max(0,cos(a))**2;
  const solid=(x,z,r)=>{for(const o of obstacles)if((o[4]??2)>.5 && x>o[0]-r && x<o[1]+r && z>o[2]-r && z<o[3]+r)return true;if(x>BARN[0]-r && x<BARN[1]+r && z>BARN[2]-r && z<BARN[3]+r)return true;box.length=0;return !walkable(x,z) || nearby(x,z,r,box).length>0;};
  function room() {
    const c=cos(s.yaw),n=sin(s.yaw);let open=0;
    for(let i=0;i<24;i++) {
      const a=i*PI/12,r=3.3*reach(a),u=cos(a),w=sin(a);shut[i]=0;
      for(const k of [.55,.8,1]){const x=s.x+(u*c+w*n)*r*k,z=s.z+(w*c-u*n)*r*k;if(solid(x,z,.3) || abs(ground(x,z)-ground(s.x,s.z))>.7){shut[i]=1;break;}}
      open+=1-shut[i];
    }
    const side=i=>!shut[i-1] && !shut[i] && !shut[i+1];
    let front=true,back=true;for(let i=-6;i<=6;i++)if(shut[(i+24)%24])front=false;for(let i=6;i<=18;i++)if(shut[i])back=false;
    return side(6) && side(18) && (front || back);
  }
  const can=()=>!open && !quiet() && !off() && !quests.cur && !quests.busy && !film.active && !film.scene && !film.black && !fun.line && dog.ready && !s.swim && !s.crash && !s.fall && !s.flight && !s.gait && !horse.motor
    && s.rear<0 && !s.pendingRear && (!I.id || I.id===12 || I.id===13 || I.id===17 || I.id===11) && !(quests.aim && quests.far<14) && story2.mission?.n!==1 && (story2.ending || !['following','barn'].includes(story2.mare.where)) && hypot(s.x-YARD[0],s.z-YARD[1])<NEAR;
  const others=()=>{let r=null;for(const b of film.host.querySelectorAll('.act,#stableIn'))if(!b.hidden){const q=b.getBoundingClientRect();if(q.width)r=q;}return r;};
  function button(dt) {
    still=abs(s.v)<.05 && can()?still+dt:0;
    if((look-=dt)<0){look=.3;offered=still>1 && room();}
    const yes=offered && still>1;if(ask.hidden===yes)ask.hidden=!yes;if(!yes)return;
    at.set(s.x,ground(s.x,s.z)+2.75,s.z).project(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight,half=ask.offsetWidth/2+10,tall=ask.offsetHeight,r=others(),x=clamp((at.x+1)*w/2,half,w-half);let y=clamp((1-at.y)*h/2,196,h-140);
    const o=canvas.getBoundingClientRect(),card=document.getElementById('goal');
    for(const q of [card && !card.hidden?card.getBoundingClientRect():null,r])if(q?.width && x+half>q.left-o.left && x-half<q.right-o.left && y>q.top-o.top-10 && y-tall<q.bottom-o.top+10)y=q.bottom-o.top+10+tall;
    ask.classList.toggle('second',!!r);ask.style.left=x+'px';ask.style.top=y+'px';
  }

  // ── the brush ──
  const tool=new T.Group();tool.visible=false;tool.scale.setScalar(1.35);scene.add(tool);
  const bristles=(() => {
    const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
    const oval=(a,b)=>new T.Shape().absellipse(0,0,a,b,0,2*PI);
    const plate=(a,b,deep,round,y,m)=>{const g=new T.ExtrudeGeometry(oval(a-round,b-round),{depth:deep-2*round,bevelThickness:round,bevelSize:round,bevelSegments:4,curveSegments:40});g.rotateX(-PI/2);g.translate(0,y+round,0);const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;tool.add(o);return o;};
    // beech, with the grain along it
    const grain=paint(256,128,g=>{g.fillStyle='#8d5128';g.fillRect(0,0,256,128);for(let i=0;i<150;i++){const y=128*random();g.strokeStyle=`rgba(${random()<.6?'58,28,11':'190,126,72'},${.08+.2*random()})`;g.lineWidth=.6+1.6*random();g.beginPath();g.moveTo(0,y);g.bezierCurveTo(80,y+8*(random()-.5),170,y+8*(random()-.5),256,y+5*(random()-.5));g.stroke();}});
        const dome=[[.0001,1],[.3,.985],[.55,.93],[.75,.83],[.89,.66],[.965,.44],[1,.2],[.985,.05],[.95,0]].reverse().map(([r,y])=>new T.Vector2(r,y)),back=new T.Mesh(new T.LatheGeometry(new T.SplineCurve(dome).getPoints(26),64),new T.MeshStandardMaterial({map:grain,roughness:.3}));
    { const g=back.geometry,q=g.attributes.position,uv=g.attributes.uv;q.needsUpdate=true;for(let i=0;i<q.count;i++){uv.setXY(i,q.getX(i)*.5+.5,q.getZ(i)*.5+.5);}g.scale(.09,.021,.053);g.computeVertexNormals();g.translate(0,.021,0); }
    back.castShadow=back.receiveShadow=true;tool.add(back);
    plate(.085,.049,.006,.0015,.0165,new T.MeshStandardMaterial({color:0xe3cda4,roughness:.7}));
    // the strap a hand goes under
    const hide=paint(64,256,g=>{g.fillStyle='#4a2917';g.fillRect(0,0,64,256);for(let i=0;i<500;i++){g.fillStyle=`rgba(${random()<.5?'20,9,4':'150,96,58'},.12)`;g.fillRect(64*random(),256*random(),2,2);}g.strokeStyle='#d9b98a';g.lineWidth=2.4;g.setLineDash([8,6]);for(const x of [8,56]){g.beginPath();g.moveTo(x,0);g.lineTo(x,256);g.stroke();}});
    const band=new T.BoxGeometry(.044,.0036,1,1,1,24),q=band.attributes.position;
    for(let i=0;i<q.count;i++){const t=q.getZ(i)*2,a=t*1.32,y=q.getY(i);q.setY(i,.030+.0185*(cos(a)-cos(1.32))/(1-cos(1.32))+y);q.setZ(i,sin(a)/sin(1.32)*(.0525+y*.4));}
    band.computeVertexNormals();const strap=new T.Mesh(band,new T.MeshStandardMaterial({map:hide,roughness:.55}));strap.castShadow=true;tool.add(strap);
    const brass=new T.MeshStandardMaterial({color:0xc79a45,roughness:.3,metalness:.75}),stud=new T.SphereGeometry(.0042,10,8);
    for(const x of [-.012,.012])for(const z of [-.0535,.0535]){const o=new T.Mesh(stud,brass);o.position.set(x,.0335,z);o.scale.z=.5;tool.add(o);}
    // the bristles, in tufts, splayed a little at the rim
    const tufts=[];for(let i=-17;i<=17;i++)for(let k=-11;k<=11;k++){const x=i*.0052+(k&1)*.0026,z=k*.0046;if((x/.087)**2+(z/.050)**2<1)tufts.push([x,z]);}
    const hair=new T.InstancedMesh(new T.CylinderGeometry(.0024,.0031,.021,5,1),new T.MeshStandardMaterial({roughness:.8}),tufts.length),o=new T.Object3D(),tone=new T.Color();
    tufts.forEach(([x,z],i)=>{o.position.set(x*1.02,.006,z*1.04);o.rotation.set(-z*6+.2*(random()-.5),0,x*3.4+.2*(random()-.5));o.updateMatrix();hair.setMatrixAt(i,o.matrix);hair.setColorAt(i,tone.setHex(0x2a1a10).lerp(at2.setHex(0x7a5530),.55*random()));});
    hair.castShadow=true;hair.frustumCulled=false;tool.add(hair);return hair;
  });
  const at2=new T.Color();bristles();

  // ── dust in the air ──
  const puffs=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);
    f.addColorStop(0,'rgba(255,255,255,.6)');f.addColorStop(.5,'rgba(255,255,255,.22)');f.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=f;g.fillRect(0,0,64,64);
    const map=new T.CanvasTexture(c);return [...Array(34)].map(()=>{const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,opacity:0}));o.visible=false;o.userData={t:0,secs:1,big:.1,k:.3,v:new T.Vector3()};scene.add(o);return o;});
  })();
  let owed=0;
  function puff(speck) {
    const o=puffs.find(o=>!o.visible);if(!o)return;const u=o.userData,out=speck?.35+.5*random():.16+.14*random();
    o.position.copy(spot).addScaledVector(face,.02).addScaledVector(across,(random()-.5)*.2).addScaledVector(going,-.05*random());
    u.v.copy(face).multiplyScalar(out).addScaledVector(going,.25*random());u.v.y+=speck?.15:.08;u.v.x+=.1*(random()-.5);u.v.z+=.1*(random()-.5);
    u.t=0;u.secs=speck?.5+.3*random():1+.6*random();u.big=speck?.010+.012*random():.16+.16*random();u.k=speck?.75:.26;u.speck=speck;
    const l=1-.8*daylight.night;o.material.color.setRGB(.56*l,.44*l,.30*l);o.material.rotation=6*random();o.visible=true;
  }
  function air(dt) {
    for(const o of puffs){if(!o.visible)continue;const u=o.userData;u.t+=dt;const k=u.t/u.secs;if(k>=1){o.visible=false;continue;}
      u.v.multiplyScalar(exp(-2.6*dt));u.v.y-=(u.speck?.9:.07)*dt;o.position.addScaledVector(u.v,dt);o.scale.setScalar(u.speck?u.big:u.big*(.35+.65*Math.sqrt(k)));o.material.opacity=u.k*min(1,k*9)*(1-k)**1.4;}
  }

  // ── the sound of it ── noise through a narrow door that opens with the speed, and something lower under it: his ribs
  let hiss=null;
  function stroke(dt,v) {
    const a=audio();if(!a){hiss=null;return;}
    if(!hiss || hiss.ctx!==a.ctx) {
      if(!(v>0))return;
      const {ctx,out}=a,rate=ctx.sampleRate,n=rate*2|0,seam=rate*.15|0,b=ctx.createBuffer(1,n,rate),d=b.getChannelData(0),raw=new Float32Array(n+seam);let lo=0,g=0;
      for(let i=0;i<raw.length;i++){const x=random()*2-1;lo+=.5*(x-lo);if(random()<.012)g=.5+random();g*=.994;raw[i]=lo*(.55+.6*g);}
      for(let i=0;i<n;i++){const k=i<seam?i/seam:1;d[i]=raw[i]*Math.sqrt(k)+(i<seam?raw[n+i]*Math.sqrt(1-k):0);}
      const src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),h=ctx.createGain(),l=ctx.createGain(),all=ctx.createGain();
      src.buffer=b;src.loop=true;band.type='bandpass';band.Q.value=.55;band.frequency.value=1500;low.type='lowpass';low.frequency.value=260;h.gain.value=.8;l.gain.value=.9;all.gain.value=0;
      src.connect(band).connect(h).connect(all);src.connect(low).connect(l).connect(all);all.connect(out);src.start();hiss={ctx,src,band,all};
    }
    const k=min(1,v/1.3);hiss.all.gain.setTargetAtTime(.34*k**.7,hiss.ctx.currentTime,v>0?.035:.07);hiss.band.frequency.setTargetAtTime(1150+1500*k,hiss.ctx.currentTime,.05);
  }
  function hushed(){if(!hiss)return;const h=hiss;hiss=null;h.all.gain.setTargetAtTime(0,h.ctx.currentTime,.06);h.src.stop(h.ctx.currentTime+.5);}

  // ── where a finger is on him ── The light list of his triangles (thin.js) is bent by his bones as they were last drawn,
  // laid flat on the screen, and searched there. That is done once a frame, and only while something points at him.
  const eye=new T.PerspectiveCamera(),flat=new T.Matrix4(),m4=new T.Matrix4();let pts=null;
  function points(b) {
    if(b.pts)return b.pts;
    const ix=b.coarse?.array ?? thin(b.mesh.geometry,.028).array,to=new Map(),tri=new Uint32Array(ix.length),ids=[],g=b.mesh.geometry.attributes;
    for(let i=0;i<ix.length;i++){let k=to.get(ix[i]);if(k===undefined){k=ids.length;to.set(ix[i],k);ids.push(ix[i]);}tri[i]=k;}
    const n=ids.length,rest=new Float32Array(n*3),nor=new Float32Array(n*3),bone=new Uint16Array(n*4),by=new Float32Array(n*4),v=new T.Vector3();
    ids.forEach((id,k)=>{
      v.fromArray(b.p,id*3).applyMatrix4(b.mesh.bindMatrix).toArray(rest,k*3);nor.set(b.nor.subarray(id*3,id*3+3),k*3);
      let sum=0;for(let q=0;q<4;q++){bone[k*4+q]=g.skinIndex.getComponent(id,q);sum+=by[k*4+q]=g.skinWeight.getComponent(id,q);}for(let q=0;q<4;q++)by[k*4+q]/=sum||1;
    });
    return b.pts={n,tri,ids,rest,nor,bone,by,out:new Float32Array(n*3)};
  }
  const M=new Float32Array(12);
  function blend(k) {                                      // one vertex's own matrix: three rows of four
    const e=on.mesh.skeleton.boneMatrices;M.fill(0);
    for(let q=0;q<4;q++){const w=pts.by[k*4+q];if(!w)continue;const o=pts.bone[k*4+q]*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)M[r*4+c]+=w*e[o+c*4+r];}
  }
  function lay() {
    const e=on.mesh.skeleton.boneMatrices,f=flat.elements,{n,rest,bone,by,out}=pts;
    for(let k=0;k<n;k++) {
      const x=rest[k*3],y=rest[k*3+1],z=rest[k*3+2];let X=0,Y=0,Z=0;
      for(let q=0;q<4;q++){const w=by[k*4+q];if(!w)continue;const o=bone[k*4+q]*16;X+=w*(e[o]*x+e[o+4]*y+e[o+8]*z+e[o+12]);Y+=w*(e[o+1]*x+e[o+5]*y+e[o+9]*z+e[o+13]);Z+=w*(e[o+2]*x+e[o+6]*y+e[o+10]*z+e[o+14]);}
      const W=f[3]*X+f[7]*Y+f[11]*Z+f[15];out[k*3]=(f[0]*X+f[4]*Y+f[8]*Z+f[12])/W;out[k*3+1]=(f[1]*X+f[5]*Y+f[9]*Z+f[13])/W;out[k*3+2]=W;
    }
  }
  const hit={a:0,b:0,c:0,u:0,v:0,w:0};
  function pick(px,py) {
    const {tri,out}=pts;let best=1e9,found=false;
    for(let t=0;t<tri.length;t+=3) {
      const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3,ax=out[a]-px,bx=out[b]-px,cx=out[c]-px;
      if(ax>0 && bx>0 && cx>0 || ax<0 && bx<0 && cx<0)continue;
      const ay=out[a+1]-py,by=out[b+1]-py,cy=out[c+1]-py,u=bx*cy-cx*by,v=cx*ay-ax*cy,w=ax*by-bx*ay;
      if(!(u>=0 && v>=0 && w>=0 || u<=0 && v<=0 && w<=0))continue;
      const all=u+v+w;if(!all)continue;const U=u/all/out[a+2],V=v/all/out[b+2],W=w/all/out[c+2],d=1/(U+V+W);
      if(d<best && d>.1){best=d;found=true;hit.a=tri[t];hit.b=tri[t+1];hit.c=tri[t+2];hit.u=U*d;hit.v=V*d;hit.w=W*d;}
    }
    return found;
  }
  // The brush sits where it was last put, on a coat that breathes.
  const spot=new T.Vector3(),face=new T.Vector3(0,0,1),want=new T.Vector3(),rest=new T.Vector3(),restN=new T.Vector3(),across=new T.Vector3(0,1,0),along=new T.Vector3(),going=new T.Vector3(),was=new T.Vector3(),tmp=new T.Vector3();
  const mount=new Float32Array(9);
  function land() {
    spot.set(0,0,0);want.set(0,0,0);rest.set(0,0,0);restN.set(0,0,0);mount.fill(0);
    for(const [k,w] of [[hit.a,hit.u],[hit.b,hit.v],[hit.c,hit.w]]) {
      blend(k);const o=k*3,x=pts.rest[o],y=pts.rest[o+1],z=pts.rest[o+2],a=pts.nor[o],b=pts.nor[o+1],c=pts.nor[o+2],i=pts.ids[k]*3;
      spot.x+=w*(M[0]*x+M[1]*y+M[2]*z+M[3]);spot.y+=w*(M[4]*x+M[5]*y+M[6]*z+M[7]);spot.z+=w*(M[8]*x+M[9]*y+M[10]*z+M[11]);
      want.x+=w*(M[0]*a+M[1]*b+M[2]*c);want.y+=w*(M[4]*a+M[5]*b+M[6]*c);want.z+=w*(M[8]*a+M[9]*b+M[10]*c);
      rest.x+=w*on.p[i];rest.y+=w*on.p[i+1];rest.z+=w*on.p[i+2];restN.x+=w*a;restN.y+=w*b;restN.z+=w*c;
      for(let r=0;r<3;r++)for(let q=0;q<3;q++)mount[r*3+q]+=w*M[r*4+q];
    }
    want.normalize();restN.normalize();
  }
  // Clean what is under it. along: which way it lies, in the coat's own space.
  function stamp(power) {
    const {lo,nx,ny,nz,start,order,w}=on.net,{p,nor,c}=on,r=LONG*1.12;let from=1e9,to=-1,dust=0;
    const cx=restN.y*along.z-restN.z*along.y,cy=restN.z*along.x-restN.x*along.z,cz=restN.x*along.y-restN.y*along.x;
    const x0=max(0,(rest.x-r-lo[0])/CELL|0),x1=min(nx-1,(rest.x+r-lo[0])/CELL|0),y0=max(0,(rest.y-r-lo[1])/CELL|0),y1=min(ny-1,(rest.y+r-lo[1])/CELL|0),z0=max(0,(rest.z-r-lo[2])/CELL|0),z1=min(nz-1,(rest.z+r-lo[2])/CELL|0);
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const q=x+nx*(y+ny*z);
      for(let k=start[q];k<start[q+1];k++) {
        const i=order[k],o=i*3;if(nor[o]*restN.x+nor[o+1]*restN.y+nor[o+2]*restN.z<.25)continue;
        const dx=p[o]-rest.x,dy=p[o+1]-rest.y,dz=p[o+2]-rest.z,a=(dx*along.x+dy*along.y+dz*along.z)/LONG,b=(dx*cx+dy*cy+dz*cz)/WIDE,e=a*a+b*b;
        if(e>1.15 || c[i*4]===255)continue;
        const lane=sin(round(a*17)*12.9898)*43758.5453,f=power*(1-ease(.62,1.15,e))*(.6+.8*(lane-Math.floor(lane))),before=c[i*4],after=min(255,before+ceil(255*f));
        c[i*4]=after;dust+=after-before;on.got+=w[i]*(after-before)/255;if(i<from)from=i;if(i>to)to=i;
      }
    }
    if(to>=0)touched(on,from,to);
    return dust/255;
  }

  // ── the view ── angle round him (his right is +90), and how far along him it looks
  const view={a:PI/2,to:PI/2,x:.3,goal:.3,far:3.1,fov:41,t:0,shot:null,half:1.4,spare:0},pose={pos:new T.Vector3(),look:new T.Vector3(),fov:41};
  function stand() {
    const k=max(.3,camera.aspect),tall=k<1;view.fov=tall?62:41;const h=2*Math.tan(view.fov*PI/360);
    view.far=clamp(2.95/(h*k),3.05,3.6);view.half=view.far*h*k/2;view.spare=max(0,1.5-view.half);
    const c=cos(s.yaw),n=sin(s.yaw),r=view.far*reach(view.a),u=cos(view.a),w=sin(view.a),y=horse.group.position.y,X=view.x*abs(w)**2+.35*(1-abs(w));
    pose.pos.set(s.x+c*(X+u*r)+n*w*r,y+.98,s.z-n*(X+u*r)+c*w*r);pose.look.set(s.x+c*X,y+(tall?1.02:1.06),s.z-n*X);pose.fov=camera.aspect<1.5?2*Math.atan(h/2*max(.55,camera.aspect)/1.5)*180/PI:view.fov;   // (cinema.js widens the lens on a tall screen: allowed for)
   
    eye.fov=view.fov;eye.aspect=camera.aspect;eye.near=.1;eye.far=40;eye.updateProjectionMatrix();eye.position.copy(pose.pos);eye.position.y=max(eye.position.y,ground(eye.position.x,eye.position.z)+.18);eye.lookAt(pose.look);eye.updateMatrixWorld();
    flat.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
  }
  const free=a=>!shut[(round(a*12/PI)%24+24)%24];
  function settle(way=0) {                                 // to one side of him or the other: the nearest, or on the way it was going
    const k=(view.a-PI/2)/PI,n=way>0?ceil(k-.12):way<0?Math.floor(k+.12):round(k);view.to=PI/2+n*PI;
  }
  function about() {                                       // the other side, by whichever end is clear; round behind him if both are
    const from=PI/2+PI*round((view.to-PI/2)/PI);
    for(const d of sin(from)>0?[1,-1]:[-1,1]){let ok=true;for(let i=1;i<12;i++)if(!free(from+d*i*PI/12))ok=false;if(ok){view.to=from+d*PI;return;}}
  }

  // ── fingers ──
  const finger={id:null,mode:null,x:0,y:0,px:0,py:0,sx:0,turn:0,way:0,over:false,mouse:false,fresh:false,near:false};
  const ndcX=x=>x/canvas.clientWidth*2-1,ndcY=y=>1-y/canvas.clientHeight*2,place=e=>{const r=canvas.getBoundingClientRect();finger.x=e.clientX-r.left;finger.y=e.clientY-r.top;};
  const aim=()=>{stand();lay();return pick(ndcX(finger.x),ndcY(finger.y));};
  ui.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;e.preventDefault();e.stopPropagation();wake();
    if(!open || finger.id!==null)return;                   // a second finger is a hand resting
    finger.id=e.pointerId;finger.mouse=e.pointerType==='mouse';place(e);finger.px=finger.x;finger.py=finger.y;try{ui.setPointerCapture(e.pointerId);}catch{}
    if(view.t>.5 && aim()){finger.mode='brush';finger.fresh=true;land();if(!tool.visible || !finger.mouse){face.copy(want);lift=.06;}}
    else{finger.mode='turn';finger.sx=finger.x;finger.turn=view.a;finger.way=0;ui.classList.add('turning');}
  });
  ui.addEventListener('pointermove',e=>{
    if(!open || finger.id!==null && e.pointerId!==finger.id)return;e.preventDefault();const x=finger.x;place(e);
    if(finger.id===null){finger.mouse=e.pointerType==='mouse';finger.over=finger.mouse;}
    else if(finger.mode==='turn') {
      if(finger.x!==x)finger.way=finger.x<x?1:-1;
      // (a finger's width along the ground turns him as a hand on a globe would)
      const goal=finger.turn-(finger.x-finger.sx)/canvas.clientWidth*max(2.6,3.4*min(1,camera.aspect));let a=view.a;const d=Math.sign(goal-a)*.08;
      while(abs(goal-a)>.08 && free(a+d*2))a+=d;view.a=view.to=abs(goal-a)<=.08?goal:a;
    }
  });
  const lost=e=>{if(e.pointerId!==finger.id)return;finger.id=null;ui.classList.remove('turning');if(finger.mode==='turn')settle(abs(finger.x-finger.sx)>40?-Math.sign(finger.x-finger.sx):0);finger.mode=null;finger.over=finger.mouse;rested=0;};
  ui.addEventListener('pointerup',lost);ui.addEventListener('pointercancel',lost);ui.addEventListener('lostpointercapture',lost);ui.addEventListener('pointerleave',()=>{finger.over=false;});
  for(const type of ['touchstart','touchmove','touchend','gesturestart','gesturechange','dblclick','contextmenu','wheel'])ui.addEventListener(type,e=>{if(!e.target.closest('button') || type!=='touchstart' && type!=='touchend')e.cancelable && e.preventDefault();e.stopPropagation();},{passive:false});
  done.onclick=()=>leave();round2.onclick=()=>{about();round2.blur();};ask.onclick=e=>{e.stopPropagation();if(can()){wake();enter();}};ask.addEventListener('pointerdown',e=>e.stopPropagation());
  addEventListener('keydown',e=>{
    if(!open) {
      if(e.key==='Enter' && !e.repeat && !ask.hidden && !ask.classList.contains('second') && can() && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();enter();}
      return;
    }
    if(e.ctrlKey || e.metaKey || e.altKey || e.key==='Tab')return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return;}
    if(/^(Enter|Space)$/.test(e.code) && ui.contains(e.target) && e.target!==ui){e.stopImmediatePropagation();return;}      // the button he is on
    if(/^(Key[WASDQRTF]|Arrow\w+|Digit[1-5]|Space)$/.test(e.code)){leave(true);return;}                                     // riding off, and the key does what it does
    e.stopImmediatePropagation();
  },true);

  // ── him ── bliss comes on slowly and stays a while; joy is a favourite spot; cross is the flank, for too long
  const mood={bliss:0,joy:0,cross:0,on:0,side:1,tickle:0,lids:0,wink:3};let lift=0,rested=0,stroked=0,words=0,told={},ending=0,all=0,first=0;
  const lids=[];
  function lid(k) {                                        // our own horse has no eyelids that move: half a globe over each eye, let down from the brow
    const suit=stall()?.suit;if(suit?.on){suit.doze(k);return;}
    if(!(k>0) && !lids.length)return;
    if(!lids.length) {
      const g=new T.SphereGeometry(.0315,22,10,0,2*PI,0,PI/2),m=new T.MeshStandardMaterial({color:0x3a2115,roughness:.78,side:T.DoubleSide});
      for(const e of horse.eyeMeshes){const h=new T.Group(),o=new T.Mesh(g,m);h.position.copy(e.position);h.quaternion.copy(e.quaternion);h.scale.copy(e.scale);h.add(o);e.parent.add(h);lids.push([o,e,Math.sign(e.position.z)]);}
    }
    for(const [o,e,z] of lids){o.visible=k>.01;o.layers.mask=e.layers.mask;o.rotation.x=z*(-1.5+1.9*k);}
  }
  function bend(A) {
    if(A!==horse || mood.on<.002)return;
    const k=mood.on,t=s.time,{bliss,joy,cross,side}=mood,doze=I.id===12?I.w:0,low=k*bliss*(1-joy)*(1-.8*doze);
    // the crest is being done: neck out and up into it, nose forward, and the lip going
    B.neck1.rotation.z+=-.2*low-.17*k*joy;B.neck2.rotation.z+=-.08*low+.02*k*joy;B.neck3.rotation.z+=.10*k*joy;
    B.head.rotation.z+=.1*low+k*joy*(.27+.022*sin(t*11.5)*(.6+.4*sin(t*2.1)));B.head.rotation.x+=k*(-side*.13*joy+.05*joy*sin(t*3.1));
    B.neck1.rotation.y-=side*k*(.05*bliss+.12*joy+.18*cross);B.neck2.rotation.y-=side*k*(.05*bliss+.07*joy+.16*cross);B.head.rotation.y-=side*k*.16*cross;
    // soft ears hang out to the side; a cross one goes back, on the side it is cross with
    for(const [bone,z] of [[B.earR,1],[B.earL,-1]]) {
      const soft=k*(.35+.65*bliss)*(1-.6*joy)*(1-.7*cross),pin=k*cross*(z===side?1:.35),r=bone.rotation;
      r.x+=z*(.62*soft+.1*pin);r.y+=z*(.42*soft+.95*pin);r.z+=.16*soft+.6*pin;
    }
  }
  function nap(yes) {                                      // a hind hoof rested, his weight come over to the side being brushed
    if(yes && !I.id)Object.assign(I,{id:12,last:12,t:0,w:0,out:false,over:false,swapped:false,lieT:0,dur:1e9,side:-mood.side});
    else if(!yes && I.id===12 && I.dur>1e8)I.dur=I.t+2.9;
  }
  function tell(kind,wait=.2) {
    const list=SAY[kind];if(told[kind] || words>=3 || fun.line)return;told[kind]=1;words++;
    const said=seen.brushSaid??={},n=said[kind]??0;said[kind]=n+1;fun.say('The dog',list[n%list.length],null,wait);
  }
  // He sits by the horse's head, where he can be seen from either side.
  function sit() {
    const c=cos(s.yaw),n=sin(s.yaw);let best=null;
    for(const [u,w] of [[1.5,0],[1.45,.5],[1.45,-.5],[-1.9,0]]){const x=s.x+c*u+n*w,z=s.z-n*u+c*w;if(!solid(x,z,.3)){best={x,z,yaw:s.yaw+(u>0?PI-.25:.25),sit:true};break;}}
    dog.post=best;
  }

  // ── in and out ──
  function enter() {
    if(open || !whose() || !room())return false;
    pts=points(on);net(on);
    if(R.k<1){for(let i=0;i<on.n*4;i+=4)on.c[i]=round(on.c[i]*R.k);R.k=1;on.a.clearUpdateRanges();touched(on,0,on.n-1);}tally(on);show();   // what is left of the last time is what there is now
    open=true;still=0;ask.hidden=true;offered=false;kept={auto:I.auto};I.auto=false;if(I.id && I.id!==12)I.out=true;if(I.id===12)I.dur=1e9;
    const side=(camera.position.x-s.x)*sin(s.yaw)+(camera.position.z-s.z)*cos(s.yaw)<0?-1:1;
    Object.assign(view,{a:side*PI/2,to:side*PI/2,x:.42,goal:.42,t:0});Object.assign(finger,{id:null,mode:null,over:false});Object.assign(mood,{bliss:0,joy:0,cross:0,tickle:0,side,wink:3});
    words=0;told={};stroked=0;ending=0;all=0;owed=0;first=on.got/on.net.all;rested=0;
    // the brush waits on his shoulder
    stand();lay();tool.visible=false;if(pick(ndcXOf(.12,1.22,side*.3),py)){land();face.copy(want);tool.visible=true;lift=.01;across.set(0,1,0);}
    film.play({from:()=>pose,to:()=>pose,secs:1e6,easeIn:1.5}).catch(()=>{});view.shot=film.shot;
    film.host.classList.add('closeup','brushing');ui.hidden=false;ui.className='';document.activeElement?.blur?.();
    const n=seen.brushes=(seen.brushes??0)+1;hint.textContent=matchMedia('(pointer:coarse)').matches?'Brush him with your finger. Drag on the grass to see his other side.':'Drag over him to brush. Drag on the grass to see his other side.';hint.classList.toggle('bye',n>3);
    sit();saveStory();return true;
  }
  let py=0;function ndcXOf(x,y,z){at.set(x,y,z).applyMatrix4(horse.group.matrixWorld).project(eye);py=at.y;return at.x;}
  function leave(off=false) {
    if(!open)return;open=false;
    if(all>0 || ending){fill(on,255);R.d=0;window.mire?.brushed(1);}show();on.u.uGroomAt.value.w=0;
    ui.hidden=true;film.host.classList.remove('closeup','brushing');document.activeElement?.blur?.();
    I.auto=kept.auto;I.still=0;if(I.id===12){I.dur=min(I.dur,I.t+2.9);if(off)I.out=true;}
    tool.visible=false;finger.id=null;finger.mode=null;hushed();dog.post=null;mood.tickle=0;
    const q=view.shot;if(film.shot===q && q){q.t=view.t;q.easeIn=0;q.easeOut=off?.7:1.1;q.secs=q.t+q.easeOut;}view.shot=null;
    keep();saveStory();
  }
  addEventListener('pagehide',()=>{if(on){keep();saveStory();}});

  // ── a frame of it ──
  let speed=0;
  function brush(dt) {
    const b=finger.mode==='brush',hover=finger.mouse && finger.over && finger.id===null && view.t>.5;let moved=0,taken=0;
    if(b || hover) {
      lay();const k=1-exp(-30*dt),x0=finger.px,y0=finger.py;finger.px+=(finger.x-x0)*k;finger.py+=(finger.y-y0)*k;
      const w=canvas.clientWidth,h=canvas.clientHeight,step=max(3,.022*w/(2*view.half)),n=clamp(ceil(hypot(finger.px-x0,finger.py-y0)/step),1,12);let any=false;
      for(let i=1;i<=n;i++) {
        const x=x0+(finger.px-x0)*i/n,y=y0+(finger.py-y0)*i/n;if(!pick(ndcX(x),ndcY(y)))continue;
        was.copy(spot);land();any=true;if(finger.fresh){finger.fresh=false;was.copy(spot);}
        tmp.subVectors(spot,was);const d=tmp.length();if(d>.35)continue;
        if(d>.0004) {
          moved+=d;going.lerp(tmp.divideScalar(d),1-exp(-d*26));at.crossVectors(want,going);
          if(at.lengthSq()>.05){at.normalize();if(at.dot(across)<0)at.negate();across.lerp(at,1-exp(-d*16));}
        }
        across.addScaledVector(want,-across.dot(want));if(across.lengthSq()<1e-4)across.set(want.y,-want.x,0);across.normalize();
        if(b && lift<.02) {                                // his own space: the bones' turn undone
          along.set(mount[0]*across.x+mount[3]*across.y+mount[6]*across.z,mount[1]*across.x+mount[4]*across.y+mount[7]*across.z,mount[2]*across.x+mount[5]*across.y+mount[8]*across.z);
          along.addScaledVector(restN,-along.dot(restN)).normalize();if(d>.0004)taken+=stamp(min(.5,d*17));
        }
      }
      if(hover)ui.classList.toggle('on',any);if(any || b){tool.visible=true;rested=0;}else if(hover)tool.visible=false;
    } else if(tool.visible)land0();
    if(!b && !hover && stroked>0 && tool.visible && (rested+=dt)>1.1)tool.visible=false;
    const v=b?min(3,moved/dt):0;speed+=(v-speed)*(1-exp(-14*dt));stroke(dt,b?speed:0);
    if(b){stroked+=moved;const R0=R.d;owed+=taken*(.004+.05*R0)*.5;if(taken>0 && R0>.08)while(owed>1){owed-=1;puff(random()<.55);}owed=min(owed,3);}
    lift+=((b?0:hover?.03:.004)-lift)*(1-exp(-18*dt));face.lerp(want,1-exp(-16*dt)).normalize();
    if(tool.visible) {
      // lying on the coat, bristles in it, tipped a little the way it goes
      at.copy(across).addScaledVector(face,-across.dot(face)).normalize();tmp.crossVectors(at,face);m4.makeBasis(at,face,tmp);tool.quaternion.setFromRotationMatrix(m4);
      tool.rotateX((going.dot(tmp)>0?1:-1)*.1*min(1,speed));tool.position.copy(spot).addScaledVector(face,lift+.001);
    }
    on.u.uGroomAt.value.set(rest.x,rest.y,rest.z,tool.visible?.55*max(0,1-lift/.03):0);
    return b && moved>0;
  }
  const land0=()=>{if(hit.u+hit.v+hit.w>0)land();};
  function feel(dt,busy) {
    const to=(k,v,r)=>{mood[k]+=(v-mood[k])*(1-exp(-r*dt));},z=rest.z<0?-1:1;
    if(busy && abs(rest.z)>.04 && z!==mood.side){mood.side=z;if(I.id===12 && I.side===z)nap(false);}
    mood.bliss=clamp(mood.bliss+(busy?dt*.075:-dt*.03),0,1);
    // how near the crest, from his withers to his poll
    const u=clamp(((rest.x-WITHERS[0])*(POLL[0]-WITHERS[0])+(rest.y-WITHERS[1])*(POLL[1]-WITHERS[1]))/((POLL[0]-WITHERS[0])**2+(POLL[1]-WITHERS[1])**2),0,1),d=hypot(rest.x-WITHERS[0]-u*(POLL[0]-WITHERS[0]),rest.y-WITHERS[1]-u*(POLL[1]-WITHERS[1]));
    const good=busy && d<.19;to('joy',good?1:0,good?2.6:1.3);
    const flank=busy && hypot(rest.x-FLANK[0],rest.y-FLANK[1])<.2;mood.tickle=clamp(mood.tickle+(flank?dt:-1.4*dt),0,4.5);
    const cross=mood.tickle>2.6;if(cross && mood.cross<.1 && !told.swish){told.swish=1;s.nextSwish=0;sound('snort',.22,1.1);tell('tickle',.7);}to('cross',cross?1:0,cross?5:2);
    mood.wink-=dt;if(mood.wink<-.3)mood.wink=2.5+4*random();const wink=mood.wink<0?sin(PI*min(1,-mood.wink/.3)):0;
    to('lids',.2+.42*ease(.15,.7,mood.bliss)*(1-.5*mood.joy)-.2*mood.cross,2.2);lid(max(mood.lids,wink)*mood.on);
    if(mood.bliss>.42 && !I.id && mood.joy<.5)nap(true);
    s.lookYaw*=exp(-12*dt);s.lookPitch*=exp(-12*dt);
    if(busy && stroked>14 && random()<dt*.03)sound('breath',.3,.62);
  }
  let warm=0;
  function warmth() {                                      // every piece drawn once behind the loading page, out of sight, so that nothing is made ready in the middle of a ride
    if(++warm===1){lid(.5);tool.visible=true;tool.position.set(s.x,ground(s.x,s.z)-3,s.z);tool.traverse(o=>{o.frustumCulled=false;});puffs[0].visible=true;puffs[0].frustumCulled=false;puffs[0].userData.t=0;puffs[0].position.copy(tool.position);}
    else if(warm===4){lid(0);tool.visible=false;}
  }
  function update(dt) {
    if(!whose())return;
    if(warm<4)warmth();air(dt);
    if(!open){ride(dt);button(dt);if(mood.on>0 && !(mood.on=max(0,mood.on-dt*1.2))){mood.bliss=mood.joy=mood.cross=0;lid(0);}else if(mood.on>0)lid(mood.lids*mood.on);if(view.shot===null && film.active)stand();return;}
    if(off() || quests.cur || quests.busy || film.scene || film.shot!==view.shot || s.gait || abs(s.v)>.06 || s.swim || s.crash || s.fall || s.flight || s.rear>=0 || horse.motor)return leave(true);
    view.t+=dt;view.shot.t=view.t;mood.on=min(1,mood.on+dt*.9);
    // round to the side it is going to, and along him after the brush when he does not all fit
    if(finger.mode!=='turn')view.a+=(view.to-view.a)*(1-exp(-4.2*dt));
    if(finger.mode==='brush'){const x=rest.x-view.x,e=.42*view.half;if(abs(x)>e)view.goal=clamp(view.x+x-Math.sign(x)*e,.42-view.spare,.42+view.spare);}view.x+=(view.goal-view.x)*(1-exp(-1.7*dt));
    stand();const busy=brush(dt);feel(dt,busy);
    if(stroked>1.2)hint.classList.add('bye');
    const share=on.got/on.net.all;
    if(stroked>1.6 && view.t>4)tell(first>.8?'clean':'start');
    if(stroked>6 && share>.42 && view.t>22)tell('middle');
    // Nearly all of it: the rest comes up by itself.
    if(!ending && first<.8 && share>.74 && !busy){ending=.001;sound('nicker',.45,.94);tell('done',1.6);s.nextSwish=.4;}
    if(ending && all<1){ending+=dt;all=ease(0,1.8,ending);window.mire?.brushed(all);if(all>=1){fill(on,255);R.d=0;keep();saveStory();}}
    show(all<1?all:0);
  }
  // A copy of him in his stall has the same coat (stable.js).
  const same=N=>{const b=bodies.get(horse.mesh);if(b && N.mesh)N.mesh.geometry.setAttribute('aGroom',b.a);return N;};
  return {update,enter,leave,pose:bend,same,room,get open(){return open;},get offered(){return !ask.hidden;},get state(){return R && {d:R.d,k:R.k,share:on.net?on.got/on.net.all:0,key:on.key,bliss:mood.bliss,joy:mood.joy,cross:mood.cross,side:sin(view.a)>0?1:-1,settled:abs(view.a-view.to)<.03,t:view.t,all,words,x:rest.x,y:rest.y,z:rest.z,tool:tool.visible,spot:spot.toArray()};},
    // for the tests: how clean he is round a point of his coat, and where that point is on the screen
    clean(x,y,z,r=.05){const {p,c,n}=on;let v=0,k=0;for(let i=0;i<n;i++)if(hypot(p[i*3]-x,p[i*3+1]-y,p[i*3+2]-z)<r){v+=c[i*4]/255;k++;}return k?v/k:null;},
    where(x,y,z){let best=1e9,i=0;for(let k=0;k<pts.n;k++){const o=pts.ids[k]*3,d=hypot(on.p[o]-x,on.p[o+1]-y,on.p[o+2]-z);if(d<best){best=d;i=k;}}stand();lay();return [(pts.out[i*3]+1)/2*canvas.clientWidth,(1-pts.out[i*3+1])/2*canvas.clientHeight];},
    set(d,k){R.d=d;if(k!==undefined)R.k=k;show();},fill:v=>fill(on,v)};
}
