// The car Walt and Martha drove away from the church in. It stands under a tarp behind some trees south of the fold, and
// the horse can get in and drive it: the quick way round the valley. Where it was left is in story2.moments.car.
// While he drives, index.html hands his whole frame over to drive() (A.motor): none of his own physics runs at all.
import * as T from 'three';
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as V from './valley.js';
import {deck} from './course.js';
import {story2} from './story.js';
import {saveStory,obstacles} from './world.js';

const {hypot,atan2,asin,acos,min,max,PI,sin,cos,tan,abs,sign,exp,random,floor,ceil}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,k)=>a+(b-a)*k,wrap=a=>atan2(sin(a),cos(a)),ease=k=>k*k*(3-2*k);
export const HOME=[-334,-44,1.92];                             // where it is found: nose toward the church road
const TRACKS=[[-349,-205],[-352,-176],[-345,-146],[-341,-118],[-346,-92],[-350,-70],[-346,-55],[-339.5,-46.5]];
const LONG=2.45,WIDE=.96,AXLE=1.45,TRACK=.79,RIM=.38;          // half length, half width, axles, wheels, metres
const TOP=[0,6,12,19,27],BACK=4.2,OFFROAD=.66;                 // m/s for each of the five buttons, on a trail
const GEARS=['Brake','1st','2nd','3rd','Top'];
const PHONE=[-16.6,-23.6];

// #act is the missions' own button (missions.js, "Answer"). While it is showing something of ours, a tap or Enter comes
// here first: this module loads before the game adds its own listeners.
let mine=null,leaving=null,driving=null;
const act=()=>document.getElementById('act');
addEventListener('click',e=>{
  if(!e.target.closest?.('#act'))return;
  if(mine){e.stopImmediatePropagation();e.preventDefault();mine();}
  else leaving?.();                                            // he answers the phone: out of the car first
},true);
addEventListener('keydown',e=>{
  if(e.ctrlKey || e.metaKey || e.altKey)return;
  if(e.key==='Enter' && !act()?.hidden && !e.target.closest?.('button,input,[contenteditable]')) {
    if(e.repeat)return;
    if(mine){e.stopImmediatePropagation();e.preventDefault();mine();}else leaving?.();
    return;
  }
  // The gait keys and steering keys reach him as usual and are read from his state. These would make him do horse things.
  if(!driving || document.getElementById('view').matches('.scene') || e.target.matches?.('input:not([type=range]):not([type=checkbox]),textarea,[contenteditable]'))return;
  if(e.code==='Space' || e.code==='KeyH'){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)driving.horn();}
  else if(['KeyQ','KeyR','KeyT','KeyC','KeyX','KeyE'].includes(e.code))e.stopImmediatePropagation();
},true);

// ── the car itself: +x forward, y up from the road, the wheel on the left (-z) ──
function build() {
  const bins={paint:[],plain:[],chrome:[]},M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler();
  function add(bin,g,tint,x=0,y=0,z=0,rx=0,ry=0,rz=0,a=1,b=1,c=1) {
    if(g.index)g=g.toNonIndexed();else g=g.clone();
    for(const k of Object.keys(g.attributes))if(k!=='position' && k!=='normal')g.deleteAttribute(k);
    g.applyMatrix4(M.compose(new T.Vector3(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),new T.Vector3(a,b,c)));
    const n=g.attributes.position.count,col=new T.Color(tint),d=new Float32Array(n*3);for(let i=0;i<n;i++)d.set([col.r,col.g,col.b],i*3);
    g.setAttribute('color',new T.BufferAttribute(d,3));g.morphAttributes={};bins[bin].push(g);
  }
  const block=(w,h,d,r=.05)=>new RoundedBoxGeometry(w,h,d,3,min(r,w/2-.001,h/2-.001,d/2-.001)),ball=(n=18)=>new T.SphereGeometry(1,n,ceil(n*.7)),rod=(r,l,n=12)=>new T.CylinderGeometry(r,r,l,n),pill=(r,l)=>new T.CapsuleGeometry(r,l,4,12);
  // a side view, given thickness across the car
  function slab(draw,width,bevel=.06){const s=new T.Shape();draw(s);const g=new T.ExtrudeGeometry(s,{depth:width-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:18});g.translate(0,0,-width/2+bevel);return toCreasedNormals(g,.75);}
  const sky=0x4f7f86,sun=0x5f9093,primer=0x74402f,cream=0xe9dfc4,hide=0x6e2f27,hideLight=0x86402f,black=0x1c1d1f,wood=0x7a5236;
  // bonnet, nose and the scuttle in front of the windscreen
  add('paint',slab(s=>{s.moveTo(.72,.46);s.lineTo(.72,.93);s.bezierCurveTo(1.2,.95,1.7,.93,1.98,.86);s.bezierCurveTo(2.14,.8,2.2,.7,2.2,.46);s.closePath();},.98,.13),sky);
  add('paint',slab(s=>{s.moveTo(.56,.4);s.lineTo(.56,.92);s.quadraticCurveTo(.8,.96,1.02,.88);s.lineTo(1.02,.4);s.closePath();},1.66,.08),sky);
  add('paint',block(1.5,.03,.05,.012),sun,1.36,1.055,0,0,0,-.03);
  // the sides, cut low at the doors; the near one was painted with whatever there was
  const side=s=>{s.moveTo(.68,.36);s.lineTo(.68,.94);s.bezierCurveTo(.5,.94,.46,.79,.2,.78);s.lineTo(-.5,.79);s.bezierCurveTo(-.85,.8,-.9,.95,-1.2,.96);s.lineTo(-1.42,.95);s.lineTo(-1.42,.36);s.closePath();};
  for(const q of [-1,1]) {
    add('paint',slab(side,.11,.035),sky,0,0,q*.79);
    add('paint',slab(s=>{s.moveTo(.44,.42);s.lineTo(.44,.83);s.bezierCurveTo(.4,.79,.3,.755,.16,.755);s.lineTo(-.46,.765);s.lineTo(-.46,.42);s.closePath();},.03,.012),q<0?sun:primer,0,0,q*.855);
    add('chrome',pill(.014,.11),0xffffff,-.34,.68,q*.885,0,0,PI/2);
    add('chrome',block(1.42,.028,.02,.008),0xffffff,.02,.56,q*.872);
    // wings: over the front wheel and down into the running board, and a rounder one behind
    add('paint',slab(s=>{s.moveTo(-.98,.3);s.bezierCurveTo(-.62,.36,-.56,.86,-.05,.88);s.bezierCurveTo(.4,.89,.66,.72,.66,.44);s.lineTo(.5,.42);s.absarc(0,.38,.47,.1,PI-.1,false);s.lineTo(-.54,.27);s.lineTo(-.98,.24);s.closePath();},.38,.085),sun,AXLE,0,q*.83);
    add('paint',slab(s=>{s.moveTo(-.7,.42);s.bezierCurveTo(-.72,.78,-.4,.9,-.02,.9);s.bezierCurveTo(.4,.9,.56,.62,.62,.3);s.lineTo(.46,.3);s.absarc(0,.38,.47,-.1,PI-.1,false);s.closePath();},.36,.085),sun,-AXLE,0,q*.83);
    add('plain',block(1.3,.05,.26,.02),0x2a2b2c,-.18,.27,q*.93);
    for(let i=0;i<4;i++)add('chrome',block(1.24,.012,.014,.004),0xffffff,-.18,.3,q*(.84+i*.06));
    // lamps on stalks
    add('paint',ball(),sun,1.84,.86,q*.6,0,0,0,.17,.135,.135);add('chrome',new T.TorusGeometry(.128,.02,8,22),0xffffff,1.98,.862,q*.6,0,PI/2);
    add('chrome',rod(.02,.22),0xffffff,1.84,.72,q*.6);
    add('chrome',ball(12),0xffffff,-2.27,.66,q*.6,0,0,0,.05,.07,.055);add('plain',ball(12),0xa32018,-2.3,.66,q*.6,0,0,0,.05,.052,.04);
  }
  // the boot, falling away behind
  add('paint',slab(s=>{s.moveTo(-1.28,.4);s.lineTo(-1.28,.9);s.bezierCurveTo(-1.7,.92,-2.2,.84,-2.26,.4);s.closePath();},1.46,.12),sky);
  add('chrome',pill(.016,.16),0xffffff,-2.1,.88,0,PI/2);
  add('plain',block(2.2,.07,1.56,.02),0x33302b,-.3,.34,0);add('plain',block(.06,.42,1.5,.02),0x2b2825,.7,.5,0,0,0,-.32);
  // seat and back: one bench, split down a seam
  for(const q of [-1,1]) {
    add('plain',block(.72,.2,.74,.08),hide,-.74,.53,q*.375);add('plain',block(.2,.5,.74,.085),hide,-1.17,.78,q*.375,0,0,.16);
    for(let i=-2;i<=2;i++){add('plain',block(.66,.02,.018,.008),hideLight,-.74,.632,q*.375+i*.13);add('plain',block(.018,.42,.018,.008),hideLight,-1.065,.79,q*.375+i*.13,0,0,.16);}
  }
  // the hood, folded, and never put up again
  for(const [x,y,r] of [[-1.42,.98,.085],[-1.52,1.0,.07],[-1.44,1.07,.06]])add('plain',pill(r,1.3),cream,x,y,0,PI/2,0,0,1.25,1,1);
  // dashboard, dials, column and pedals
  add('plain',block(.09,.24,1.5,.03),wood,.56,.83,0,0,0,.12);
  for(const [z,r] of [[-.42,.085],[-.2,.05],[-.05,.05]]){add('chrome',new T.TorusGeometry(r,.012,8,20),0xffffff,.508,.85,z,0,PI/2);add('plain',rod(r,.012,20),cream,.51,.85,z,0,0,PI/2);add('plain',block(.004,r*1.3,.01,.001),black,.5,.86,z,.6);}
  add('plain',rod(.022,.62),black,.5,.84,-.42,0,0,.9);
  for(const z of [-.55,-.4])add('plain',block(.03,.1,.08,.01),black,.6,.46,z,0,0,-.4);
  // windscreen: two panes in a frame, laid back
  const tilt=.3,wx=.66,wy=.93,at=(h,z)=>[wx-sin(tilt)*h,wy+cos(tilt)*h,z];
  for(const z of [-.76,0,.76])add('chrome',rod(z?.022:.014,.44),0xffffff,...at(.22,z),0,0,tilt);
  for(const h of [.01,.44])add('chrome',pill(.02,1.5),0xffffff,...at(h,0),PI/2);
  add('chrome',rod(.01,.12),0xffffff,.42,1.0,-.93,.6);add('chrome',ball(14),0xffffff,.42,1.06,-.98,0,0,0,.025,.065,.075);
  // grille, bumpers, a bird on the bonnet
  add('plain',block(.05,.34,.52,.05),black,2.315,.63,0);for(let i=-4;i<=4;i++)add('chrome',block(.05,.32,.016,.006),0xffffff,2.33,.63,i*.056);
  add('chrome',new T.TorusGeometry(1,.05,8,28),0xffffff,2.325,.63,0,0,PI/2,0,.29,.2,.4);
  add('chrome',pill(.052,1.62),0xffffff,2.52,.43,0,PI/2);for(const q of [-.36,.36]){add('chrome',pill(.036,.14),0xffffff,2.57,.46,q);add('plain',rod(.02,.3),black,2.38,.43,q,0,0,PI/2);}
  add('chrome',pill(.048,1.5),0xffffff,-2.5,.45,0,PI/2);for(const q of [-.4,.4])add('plain',rod(.02,.3),black,-2.38,.45,q,0,0,PI/2);
  add('chrome',ball(12),0xffffff,2.02,1.03,0,0,0,.25,.09,.026,.026);for(const q of [-1,1])add('chrome',ball(10),0xffffff,1.98,1.05,q*.055,0,q*.7,.3,.07,.008,.035);
  add('plain',rod(.03,.24),0x6b6e6f,-2.5,.27,-.5,0,0,PI/2);

  const g=new T.Group();g.name='Walt’s car';
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.05,envMapIntensity:.55}),plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,envMapIntensity:.3}),chrome=new T.MeshStandardMaterial({color:0xc9ced0,vertexColors:true,roughness:.24,metalness:.95});
  // Fifty years of weather: rust coming up from the sills and in blots through the paint, chalky on top.
  paint.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 bodyAt;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbodyAt=position;');
    sh.fragmentShader=`varying vec3 bodyAt;
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
      `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float blot=.4*n3(bodyAt*2.6+4.)+.33*n3(bodyAt*9.)+.27*n3(bodyAt*31.),sill=1.-smoothstep(.3,.62,bodyAt.y);
      float rust=smoothstep(.64-.17*sill,.7-.13*sill,blot);
      diffuseColor.rgb*=.86+.22*n3(bodyAt*vec3(2.,2.,2.)+9.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*1.25,.3+.25*smoothstep(.8,1.05,bodyAt.y)*n3(bodyAt*5.));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.04,.018),vec3(.2,.078,.028),n3(bodyAt*29.)),rust*.92);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,rust);');
  };
  const body=new T.Group();g.add(body);
  const mesh=(list,m,to=body)=>{const o=new T.Mesh(mergeGeometries(list),m);o.castShadow=o.receiveShadow=true;to.add(o);return o;};
  mesh(bins.paint,paint);mesh(bins.plain,plain);mesh(bins.chrome,chrome);
  const glass=new T.MeshStandardMaterial({color:0xdcefee,transparent:true,opacity:.2,roughness:.08,metalness:.1,side:T.DoubleSide,depthWrite:false});
  for(const q of [-1,1]){const p=new T.Mesh(new T.PlaneGeometry(.72,.4),glass);p.position.set(...at(.225,q*.38));p.rotation.set(0,PI/2,0);p.rotateX(tilt);p.renderOrder=6;body.add(p);}
  const lens=new T.MeshStandardMaterial({color:0xf4efd8,emissive:0xffe2a0,emissiveIntensity:.08,roughness:.2});
  const lenses=[-1,1].map(q=>{const p=new T.Mesh(new T.SphereGeometry(.118,16,10),lens);p.scale.x=.4;p.position.set(1.985,.862,q*.6);body.add(p);return p;});
  // what somebody painted on the back of it that morning
  const c=document.createElement('canvas');c.width=512;c.height=192;const q=c.getContext('2d');q.textAlign='center';q.fillStyle='#fffaf0';q.font='italic 700 74px Georgia,serif';q.save();q.translate(256,84);q.rotate(-.03);q.fillText('Just Married',0,0);q.restore();q.font='italic 700 58px Georgia,serif';q.fillText('W + M',250,160);
  q.globalCompositeOperation='destination-out';for(let i=0;i<420;i++){q.globalAlpha=.25+.6*random();q.fillRect(random()*512,random()*192,2+random()*7,1+random()*4);}
  const words=new T.CanvasTexture(c);words.colorSpace=T.SRGBColorSpace;words.anisotropy=4;
  const note=new T.PlaneGeometry(1.24,.46,1,8),np=note.attributes.position;
  for(let i=0;i<np.count;i++){const v=(np.getY(i)+.23)/.46;const k=.62+.3*(1-v),u=1-k,X=u*u*u*-1.28+3*u*u*k*-1.7+3*u*k*k*-2.2+k*k*k*-2.26,Y=u*u*u*.9+3*u*u*k*.92+3*u*k*k*.84+k*k*k*.4,dX=3*u*u*-.42+6*u*k*-.5+3*k*k*-.06,dY=3*u*u*.02+6*u*k*-.08+3*k*k*-.44,l=hypot(dX,dY);np.setXYZ(i,X+dY/l*.128,Y-dX/l*.128,np.getX(i));}   // wrapped to the boot
  note.computeVertexNormals();body.add(new T.Mesh(note,new T.MeshStandardMaterial({map:words,transparent:true,roughness:.9,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})));
  // wheels
  bins.plain=[];bins.chrome=[];
  const tyre=new T.TorusGeometry(RIM-.095,.095,12,28);add('plain',tyre,0x1d1c1b,0,0,0,0,0,0,1,1,.95);add('plain',new T.RingGeometry(.2,.29,28),0xcfc6ae,0,0,.086);add('plain',rod(.2,.09,24),0x5f9093,0,0,0,PI/2);
  add('chrome',ball(16),0xffffff,0,0,.05,0,0,0,.12,.12,.05);for(let i=0;i<10;i++)add('plain',block(.02,.09,.02,.004),0x5d7f80,.16*cos(i*PI/5),.16*sin(i*PI/5),.045,0,0,i*PI/5+PI/2);
  const rubber=mergeGeometries(bins.plain),cap=mergeGeometries(bins.chrome);
  const wheels=[[AXLE,-1],[AXLE,1],[-AXLE,-1],[-AXLE,1]].map(([x,s],i)=>{
    const hub=new T.Group(),spin=new T.Group();hub.position.set(x,RIM,s*TRACK);if(s<0)spin.rotation.y=PI;hub.add(spin);g.add(hub);
    for(const [geo,m] of [[rubber,plain],[cap,chrome]]){const o=new T.Mesh(geo,m);o.castShadow=true;spin.add(o);}
    return {hub,spin,x,s,front:i<2,h:0};
  });
  // the steering wheel turns
  bins.plain=[];add('plain',new T.TorusGeometry(.215,.017,8,30),0x26211d);for(let i=0;i<3;i++)add('plain',block(.2,.014,.03,.005),0x3a322b,.1*cos(i*2.094+PI/2),.1*sin(i*2.094+PI/2),0,0,0,i*2.094+PI/2);add('plain',ball(10),0xb9b4a6,0,0,.0,0,0,0,.035,.035,.03);
  const helm=new T.Group(),turn=mesh(bins.plain,plain,helm);helm.position.set(.3,1.09,-.42);helm.rotation.set(0,-PI/2,0);helm.rotateX(-.72);body.add(helm);
  g.traverse(o=>{if(o.isMesh)o.layers.enable(1);});
  return {g,body,wheels,turn,helm,lens,lenses};
}

// The tarp: thrown over the back of the car and the seat, down to the grass on both sides, with the nose left out.
function tarp() {
  const n=26,m=22,g=new T.PlaneGeometry(1,1,n,m),p=g.attributes.position,shape=x=>x>.92?1.1:x>.3?mix(1.47,1.1,clamp((x-.72)/.2,0,1)):x>-.9?mix(1.3,1.47,(x+.9)/1.2):x>-1.6?1.28:mix(1.24,.74,clamp((-x-1.6)/1,0,1)**1.7);
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i)+.5,v=(p.getY(i))*2,x=mix(-2.78,1.02+.24*sin(v*5),u),across=abs(v)*1.95,top=shape(x),bend=1.13,over=max(0,across-bend);
    let y=top-.05*(across/bend)**2+.02*sin(x*7+v*3),z=min(across,bend)+over*.16;y-=over*1.25;
    y+=.03*sin(x*9+across*4)*min(1,over*2);z+=.05*sin(x*8.3)*min(1,over*2.4);
    if(x<-2.55)y=min(y,.8-(-x-2.55)*3.2);
    p.setXYZ(i,x,max(.03,y),sign(v)*z);
  }
  g.computeVertexNormals();
  const o=new T.Mesh(g,new T.MeshStandardMaterial({color:0x7d7a5b,roughness:.95,side:T.DoubleSide,flatShading:false}));o.castShadow=o.receiveShadow=true;o.layers.enable(1);o.userData.rest=p.array.slice();return o;
}

export function motorcar({scene,camera,canvas,film,horse,dog,quests,show,say,talking,sound,splash,daylight,minimap,sites,woods,audio,secondary,gait,place,view,chase,turnedOff,blockedFor,reversing}) {
  const s=horse.state,B=horse.B,kept=story2.moments,P=build(),{g,body,wheels}=P;
  const c={x:HOME[0],z:HOME[1],y:0,yaw:HOME[2],vx:0,vz:0,v:0,side:0,vy:0,air:false,pitch:0,roll:0,steer:0,lean:0,squat:0,rate:0,rev:0,load:0,trail:1,bump:0,hop:0,dip:0,accel:0};
  g.rotation.order='YZX';scene.add(g);
  const saved=kept.car;if(saved && [saved.x,saved.z,saved.yaw].every(Number.isFinite))Object.assign(c,{x:saved.x,z:saved.z,yaw:saved.yaw});

  // ── the ground and what stands on it ──
  const near=[],WHEELS=[[AXLE,-TRACK],[AXLE,TRACK],[-AXLE,-TRACK],[-AXLE,TRACK]];
  const POINTS=[];for(const u of [LONG,1.2,0,-1.2,-LONG])for(const w of [-WIDE,WIDE])POINTS.push([u,w]);POINTS.push([LONG,0],[LONG,.5],[LONG,-.5],[-LONG,0]);
  // 0 fit to drive on; 1 water; 2 too steep; 3 somewhere a car doesn't go (the cleft behind the falls and what is past it, Dale's course)
  function bad(x,z,y0,d) {
    const h=V.height(x,z);
    if(h<-1.33)return 1;
    if(!V.walkable(x,z))return 2;
    if(z<-2030 && (V.inPass(x,z) || hypot(x-480,z+2330)<175))return 3;
    if(deck(x,z)>V.ground(x,z)+.25)return 3;
    return (h-y0)>.82*d+.12 || (y0-h)>1.05*d+.2?2:0;
  }
  let seenAt=[1e9,1e9],fresh=0;
  function look(x,z,force) {
    if(!force && fresh>0 && hypot(x-seenAt[0],z-seenAt[1])<1.5)return near;
    near.length=0;if(abs(x)<75 && abs(z)<60)for(const b of obstacles)near.push(b);
    V.nearby(x,z,6.5,near);woods.trunks(x,z,6.5,near);seenAt=[x,z];fresh=.12;
    for(const name of ['pump','fold'])for(const a of sites.get(name)?.stock?.all ?? [])if(hypot(a.x-x,a.z-z)<6.5)near.push([a.x-.5,a.x+.5,a.z-.5,a.z+.5,1]);
    return near;
  }
  // How far (and which way) to move the car to clear a box: separating axes of the two rectangles. Null when they are apart.
  const out={x:0,z:0,d:0};
  function overlap(b,x,z,co,si,pad=0) {
    if((b[4]??9)<.22 || b.bottom>1.5 || (b[5] && b[5].down!=null))return null;
    const hx=(b[1]-b[0])/2,hz=(b[3]-b[2])/2,dx=(b[0]+b[1])/2-x,dz=(b[2]+b[3])/2-z,L=LONG+pad,W=WIDE+pad;
    let best=1e9;
    for(let i=0;i<4;i++) {
      const ax=i===0?co:i===1?si:i===2?1:0,az=i===0?-si:i===1?co:i===2?0:1;
      const reach=L*abs(ax*co-az*si)+W*abs(ax*si+az*co)+hx*abs(ax)+hz*abs(az),d=dx*ax+dz*az,o=reach-abs(d);
      if(o<=0)return null;
      if(o<best){best=o;const k=d>0?-1:1;out.x=ax*k;out.z=az*k;out.d=o;}
    }
    return out;
  }
  // Nothing at all in the way of the car standing here, with room to spare, and near enough level.
  function open(x,z,yaw,pad=.35,level=.34) {
    const co=cos(yaw),si=sin(yaw),y=V.height(x,z);
    for(const [u,w] of POINTS){const k=1+pad/2,px=x+co*u*k+si*w*k,pz=z-si*u*k+co*w*k,d=hypot(u,w)*k,h=V.height(px,pz);if(h<-.9 || bad(px,pz,y,d) || abs(h-y)>level*d)return false;}
    return !look(x,z,true).some(b=>overlap(b,x,z,co,si,pad));
  }
  function clearing(x,z,yaw,from=0,to=60,ok=()=>true) {
    for(let r=from;r<=to;r+=r<8?1.5:3)for(let i=0;i<(r?16:1);i++) {
      const a=yaw+PI+i*PI/8,u=x+cos(a)*r,w=z-sin(a)*r;if(!ok(u,w))continue;
      for(const t of [0,.8,-.8,PI/2])if(open(u,w,yaw+t))return [u,w,yaw+t];
    }
    return null;
  }

  // ── standing: something solid to walk round ──
  let owner=null;
  function harden(on) {
    if(owner){V.release(owner);owner=null;}
    if(!on)return;
    owner=new T.Group();owner.position.set(c.x,0,c.z);
    const co=cos(c.yaw),si=sin(c.yaw);
    for(let u=-1.9;u<2;u+=.76)V.solid(owner,co*u,-si*u,.76*abs(co)+1.7*abs(si),.76*abs(si)+1.7*abs(co),1.02);
  }
  function remember() {kept.car={x:+c.x.toFixed(2),z:+c.z.toFixed(2),yaw:+c.yaw.toFixed(3)};}
  const spot={x:c.x,z:c.z};
  function mark(){spot.x=c.x;spot.z=c.z;if(kept.carSaw)minimap.spot('car',spot,'Walt’s Car');}

  // ── on the wheels ──
  const heights=[0,0,0,0];
  function settle(dt,snap=false) {
    const co=cos(c.yaw),si=sin(c.yaw);let sum=0;
    WHEELS.forEach(([u,w],i)=>{sum+=heights[i]=max(-1.4,V.height(c.x+co*u+si*w,c.z-si*u+co*w));});
    const y=max(sum/4,V.height(c.x,c.z)-.14),pitch=atan2((heights[0]+heights[1]-heights[2]-heights[3])/2,2*AXLE),roll=-atan2((heights[1]+heights[3]-heights[0]-heights[2])/2,2*TRACK);
    if(snap){Object.assign(c,{y,vy:0,air:false,pitch,roll,ground:y});}
    else {
      const last=c.ground??y;c.ground=y;
      const fall=c.y+c.vy*dt,gap=fall-c.ground;
      if(gap>0 && (c.air || hypot(c.vx,c.vz)>7)) {              // over a crest: the springs hold the wheels down for the first of it
        c.air=gap>(c.air?.05:.13);c.y=fall;c.vy-=(c.air?9.8:20)*dt;
      } else {
        if(c.air) {
          const hit=-c.vy-max(0,-(c.ground-last)/dt);
          if(hit>2){c.hop-=min(1.6,hit*.22);sound('thud_b',min(.6,hit*.09),.9);sound('thud_a',min(.3,hit*.05),1.5);dust(6,1);chase().jolt=min(1,hit*.12);}
          c.air=false;c.vy=(c.ground-last)/dt;
        }
        c.vy=mix(c.vy,clamp((c.ground-last)/dt,-14,9),1-exp(-dt*25));c.y=c.ground;
      }
      if(c.air)c.pitch+=(clamp(atan2(c.vy,abs(c.v)+4)*sign(c.v||1),-.5,.5)-c.pitch)*(1-exp(-dt*3.5));   // nose follows it over
      else {const k=1-exp(-dt*18);c.pitch+=(pitch-c.pitch)*k;c.roll+=(roll-c.roll)*k;}
    }
  }
  // Everything that shows, from c.
  function draw(dt) {
    c.bump+=dt*(-160*c.dip-13*c.bump);c.bump+=c.hop*3;c.hop=0;c.dip=clamp(c.dip+c.bump*dt,-.14,.12);
    const sp=sin(c.pitch),sr=sin(c.roll);let lift=0;            // however it is tilted, no wheel goes further into the ground than its spring allows
    for(const [i,w] of wheels.entries())lift=max(lift,heights[i]-c.y-w.x*sp+w.s*TRACK*sr-.14);
    c.lift=lift;g.position.set(c.x,c.y+lift,c.z);g.rotation.set(c.roll,c.yaw,c.pitch,'YZX');
    body.position.y=c.dip;body.rotation.set(c.lean,0,c.squat);
    for(const [i,w] of wheels.entries()) {
      const flat=c.y+lift+w.x*sp-w.s*TRACK*sr,h=clamp(heights[i]-flat,-.17,.15);w.h+=(h-w.h)*(1-exp(-dt*30));
      w.hub.position.y=RIM+w.h;if(w.front)w.hub.rotation.y=c.steer;
      w.spin.rotation.z=(w.spin.rotation.z-(w.s<0?-1:1)*c.v*dt/RIM)%(2*PI);
    }
    P.turn.rotation.z=c.steer*2.6;g.updateMatrixWorld(true);
  }

  // ── dust ──
  const N=70,cloud=(()=>{
    const a=new T.BufferGeometry(),pos=new Float32Array(N*3).fill(-99),life=new Float32Array(N*2);
    a.setAttribute('position',new T.BufferAttribute(pos,3));a.setAttribute('life',new T.BufferAttribute(life,2));
    const m=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(0xcdb68c)},scale:{value:600}},transparent:true,depthWrite:false,
      vertexShader:'attribute vec2 life;uniform float scale;varying float a;void main(){vec4 e=modelViewMatrix*vec4(position,1.);a=life.x<=0.?0.:life.x*(1.-life.x)*2.2*smoothstep(2.,7.,-e.z);gl_PointSize=a<=0.?0.:scale*(.4+1.5*life.y*(1.-life.x))/max(.4,-e.z);gl_Position=projectionMatrix*e;}',
      fragmentShader:'uniform vec3 tint;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,a*.85*smoothstep(1.,.1,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
    const o=new T.Points(a,m);o.frustumCulled=false;o.visible=false;o.renderOrder=5;scene.add(o);
    return {o,pos,life,vel:new Float32Array(N*3),next:0,left:0,owed:0};
  })();
  const DRY=new T.Color(0xcdb68c),GREEN=new T.Color(0x9a9866);
  function dust(n,power=.5) {
    const co=cos(c.yaw),si=sin(c.yaw);cloud.left=1.6;cloud.o.visible=true;
    while(n-->0){const i=cloud.next++%N,w=(i%2?1:-1)*TRACK,u=-AXLE-.2;
      cloud.pos.set([c.x+co*u+si*w+(random()-.5)*.3,heights[2+i%2]+.12,c.z-si*u+co*w+(random()-.5)*.3],i*3);
      cloud.vel.set([c.vx*.22+(random()-.5)*1.4,.5+random()*1.1*power,c.vz*.22+(random()-.5)*1.4],i*3);cloud.life[i*2]=1;cloud.life[i*2+1]=(.8+random()*1.1)*(.6+power);}
  }
  function drift(dt) {
    if(!cloud.o.visible)return;
    if((cloud.left-=dt)<0){cloud.o.visible=false;return;}
    const {pos,life,vel}=cloud;for(let i=0;i<N;i++)if(life[i*2]>0){life[i*2]=max(0,life[i*2]-dt*.72);for(let k=0;k<3;k++){pos[i*3+k]+=vel[i*3+k]*dt;vel[i*3+k]*=1-1.3*dt;}}
    cloud.o.geometry.attributes.position.needsUpdate=cloud.o.geometry.attributes.life.needsUpdate=true;
    const light=.07+.93*(1-daylight.night);cloud.o.material.uniforms.tint.value.copy(GREEN).lerp(DRY,c.trail).multiplyScalar(light);
    cloud.o.material.uniforms.scale.value=canvas.height/(2*tan(camera.fov*PI/360));
  }

  // ── cans on strings ──
  const CANS=5,cans=[],tins=new T.InstancedMesh(new T.CylinderGeometry(.045,.045,.12,10),new T.MeshStandardMaterial({color:0xb9b2a0,roughness:.4,metalness:.7}),CANS),strings=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x4c4336}));
  tins.frustumCulled=strings.frustumCulled=false;tins.castShadow=true;scene.add(tins,strings);strings.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(CANS*6),3));
  for(let i=0;i<CANS;i++)cans.push({p:new T.Vector3(),o:new T.Vector3(),w:(i-2)*.24,l:.75+.55*((i*37)%5)/4,yaw:0,set:false});
  const hook=new T.Vector3(),m4=new T.Matrix4(),q1=new T.Quaternion(),e1=new T.Euler(),one=new T.Vector3(1,1,1);let rattle=0;
  function trailing(dt) {
    const line=strings.geometry.attributes.position;let busy=0;
    for(const [i,k] of cans.entries()) {
      hook.set(-2.4,.4,k.w);body.localToWorld(hook);
      if(!k.set || k.p.distanceToSquared(hook)>25){k.p.set(-2.4-k.l*.8,.05,k.w*1.4);g.localToWorld(k.p);k.o.copy(k.p);k.set=true;}
      const vx=(k.p.x-k.o.x)*.93,vy=(k.p.y-k.o.y)*.97,vz=(k.p.z-k.o.z)*.93;k.o.copy(k.p);
      k.p.x+=vx;k.p.y+=vy-9.8*dt*dt;k.p.z+=vz;
      const dx=k.p.x-hook.x,dy=k.p.y-hook.y,dz=k.p.z-hook.z,d=hypot(dx,dy,dz);
      if(d>k.l)k.p.addScaledVector(hook2.set(dx,dy,dz),k.l/d-1);
      const y=max(-1,V.height(k.p.x,k.p.z))+.05;if(k.p.y<y){k.p.y=y;if(abs(c.v)>2 && random()<abs(c.v)*.012){k.o.y=y-dt*(.5+random()*.9);busy++;}}
      if(d>.2)k.yaw=atan2(-dz,dx);
      m4.compose(k.p,q1.setFromEuler(e1.set(i*2+k.p.x*3,k.yaw,PI/2,'YXZ')),one);tins.setMatrixAt(i,m4);
      line.setXYZ(i*2,hook.x,hook.y,hook.z);line.setXYZ(i*2+1,k.p.x,k.p.y,k.p.z);
    }
    tins.instanceMatrix.needsUpdate=line.needsUpdate=true;
    if(busy && (rattle-=dt)<0){rattle=.07+random()*.12;clink(min(.05,.008+abs(c.v)*.003));}
  }
  const hook2=new T.Vector3();

  // ── the sound of it: all made here, and it dies away by itself when the frames stop (a pause, a menu) ──
  let motor=null;
  function engine() {
    const a=audio();if(!a){return null;}
    if(motor)return motor;
    const {ctx,to}=a,o=ctx.createOscillator(),o2=ctx.createOscillator(),lump=ctx.createOscillator(),lumpK=ctx.createGain(),lp=ctx.createBiquadFilter(),gain=ctx.createGain(),grit=ctx.createBufferSource(),gritK=ctx.createGain(),band=ctx.createBiquadFilter(),mixer=ctx.createGain();
    const len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=random()*2-1;
    o.type='sawtooth';o2.type='square';lump.type='triangle';grit.buffer=buf;grit.loop=true;band.type='bandpass';band.frequency.value=900;band.Q.value=.7;gritK.gain.value=.05;
    lp.type='lowpass';lp.frequency.value=320;lp.Q.value=1.4;gain.gain.value=0;lumpK.gain.value=.35;mixer.gain.value=.65;
    const h=ctx.createGain();h.gain.value=.5;o.connect(mixer);o2.connect(h).connect(mixer);grit.connect(band).connect(gritK).connect(mixer);lump.connect(lumpK).connect(mixer.gain);mixer.connect(lp).connect(gain).connect(to);
    for(const n of [o,o2,lump,grit])n.start();
    return motor={ctx,to,o,o2,lump,lp,gain,gritK,noise:buf};
  }
  function hum(level) {
    const m=engine();if(!m)return;
    const t=m.ctx.currentTime,rpm=780+2900*c.rev,f=rpm/60*2*(1+.012*sin(s.time*31));                    // four cylinders fire twice a turn
    m.o.frequency.setTargetAtTime(f,t,.03);m.o2.frequency.setTargetAtTime(f/2,t,.03);m.lump.frequency.setTargetAtTime(f/4,t,.03);
    m.lp.frequency.setTargetAtTime(230+900*c.rev+420*c.load,t,.06);m.gritK.gain.setTargetAtTime(.03+.16*c.rev,t,.1);
    m.gain.gain.cancelScheduledValues(t);m.gain.gain.setTargetAtTime(level*(.15+.13*c.rev+.07*c.load),t,.05);m.gain.gain.setTargetAtTime(0,t+.2,.09);
  }
  function burst(freq,secs,vol,type='bandpass',q=6,rate=1) {
    const m=engine();if(!m || audio()===null)return;
    const t=m.ctx.currentTime,n=m.ctx.createBufferSource(),b=m.ctx.createBiquadFilter(),k=m.ctx.createGain();n.buffer=m.noise;n.playbackRate.value=rate;b.type=type;b.frequency.value=freq;b.Q.value=q;
    k.gain.setValueAtTime(vol,t);k.gain.exponentialRampToValueAtTime(.0008,t+secs);n.connect(b).connect(k).connect(m.to);n.start(t,random()*1.5,secs+.02);
  }
  const clink=v=>burst(2600+random()*2600,.09,v*9,'bandpass',22);
  function starter() {
    const m=engine();if(!m)return;
    for(let i=0;i<5;i++)setTimeout(()=>{burst(210+12*i,.13,.5,'bandpass',3,.5);},i*130);
  }
  let blown=0;
  function horn() {                                             // ah-OO-gah
    if(blown>0)return;blown=1.05;
    const m=engine();if(!m)return;
    const t=m.ctx.currentTime,k=m.ctx.createGain(),b=m.ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=1050;b.Q.value=.8;
    k.gain.setValueAtTime(.0001,t);k.gain.exponentialRampToValueAtTime(.3,t+.04);k.gain.setValueAtTime(.3,t+.2);k.gain.linearRampToValueAtTime(.12,t+.25);k.gain.linearRampToValueAtTime(.42,t+.36);k.gain.setValueAtTime(.42,t+.72);k.gain.exponentialRampToValueAtTime(.001,t+1);
    for(const [type,r] of [['sawtooth',1],['square',1.006]]){const o=m.ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(190*r,t);o.frequency.setValueAtTime(205*r,t+.22);o.frequency.exponentialRampToValueAtTime(425*r,t+.38);o.frequency.setValueAtTime(425*r,t+.66);o.frequency.exponentialRampToValueAtTime(150*r,t+1);o.connect(b);o.start(t);o.stop(t+1.02);}
    b.connect(k).connect(m.to);
  }
  const spaceDoes=t=>{const e=document.querySelector('.forKeys[data-do="jump"]')?.lastChild;if(e)e.textContent=' '+t;};   // the hint for new players
  const honk=document.createElement('button');honk.id='horn';honk.textContent='Horn';honk.hidden=true;
  honk.style.cssText='position:absolute;z-index:3;right:var(--edge);bottom:calc(var(--bottom) + 62px);min-height:44px;padding:8px 16px;border-radius:24px;background:var(--hud);color:#dfe4e6;font:500 16px system-ui,sans-serif;touch-action:manipulation';
  honk.onpointerdown=()=>horn();film.host.append(honk);

  // ── how he sits ──
  // Planar angles in his own frame, legs hanging straight down at 0: the same convention as the leg solver in index.html.
  const S={x:-.7,y:.93,z:-.42,back:.96,loin:-.12,chest:-.14,neck:[-.3,-.34,-.22],head:.1,tail:[3.2,-.25,-.6,-.6,-.35]};
  const [qp,qx,qz,vec,gq]=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion(),new T.Vector3(),new T.Quaternion()],XA=new T.Vector3(1,0,0),ZA=new T.Vector3(0,0,1);
  function limb(L,ang,phi) {
    L.bones[0].parent.updateWorldMatrix(true,false);L.bones[0].parent.getWorldQuaternion(qp);qp.premultiply(gq).invert();qx.setFromAxisAngle(XA,phi);
    L.bones[0].position.copy(L.restPos);
    ang.forEach((a,i)=>{if(i)qz.setFromAxisAngle(ZA,a-ang[i-1]);else qz.setFromAxisAngle(ZA,a).premultiply(qx).premultiply(qp);L.bones[i].quaternion.copy(qz);});
  }
  const shoulder=new T.Vector3(),rim=new T.Vector3();
  function reachWheel(L,trunk) {
    const a0=trunk*.82;L.bones[0].parent.updateWorldMatrix(true,false);
    shoulder.copy(L.restPos);L.bones[0].parent.localToWorld(shoulder);horse.group.worldToLocal(shoulder);
    // his hoof goes on the rim at ten to two, and round with it
    const a=PI/2-L.s*1.02+clamp(c.steer*1.5,-.6,.6);rim.set(.215*cos(a),.215*sin(a),-.02);P.helm.localToWorld(rim);horse.group.worldToLocal(rim);
    const dx=rim.x-shoulder.x,dy=rim.y-shoulder.y,dz=rim.z-shoulder.z,down=-Math.sqrt(max(1e-6,dy*dy+dz*dz-L.z0*L.z0)),phi=wrap(atan2(dz,dy)-atan2(L.z0,down));
    const sx=L.sv[0]*cos(a0)-L.sv[1]*sin(a0),sy=L.sv[0]*sin(a0)+L.sv[1]*cos(a0),hum=-1.98;           // upper arm down and back against his ribs
    const ex=sx+L.L1*cos(hum),ey=sy+L.L1*sin(hum),hoof=1.12,pas=1.0;
    const fx=dx-(L.pv[0]*cos(pas)-L.pv[1]*sin(pas))-.02,fy=down-(L.pv[0]*sin(pas)+L.pv[1]*cos(pas))+.05;
    const D=clamp(hypot(fx-ex,fy-ey),abs(L.a-L.b)+.02,(L.a+L.b)*.999),dir=atan2(fy-ey,fx-ex),A=acos(clamp((L.a*L.a+D*D-L.b*L.b)/(2*L.a*D),-1,1)),K=PI-acos(clamp((L.a*L.a+L.b*L.b-D*D)/(2*L.a*L.b),-1,1));
    const rad=dir+A;limb(L,[a0,wrap(hum-L.rHum),wrap(rad-L.rRad),wrap(rad-K-L.rCan),pas,hoof],phi);
  }
  const stood=new Map();                                        // how every bone of his was before he got in
  function keepPose(){stood.clear();for(const b of horse.boneList)stood.set(b,[b.position.clone(),b.quaternion.clone()]);}
  const from={x:0,y:0,z:0,yaw:0},off=new T.Vector3(),q2=new T.Quaternion(),lurch={x:0,v:0,z:0,w:0,y:0,u:0};
  function sit(dt,k) {
    secondary(horse,dt);                                       // mane, tail, eyes, ears and breath go on as they were
    // thrown about: forward under the brake, out of the turn, up off the seat
    lurch.v+=dt*(-90*lurch.x-11*lurch.v+clamp(-c.accel*.75,-14,14));lurch.x+=lurch.v*dt;lurch.w+=dt*(-80*lurch.z-10*lurch.w+clamp(c.rate*c.v*.62,-12,12));lurch.z+=lurch.w*dt;
    lurch.u+=dt*(-150*lurch.y-9*lurch.u-c.dip*90);lurch.y=clamp(lurch.y+lurch.u*dt,-.02,.12);
    const t=s.time,fast=clamp(abs(c.v)/20,0,1),shake=.012*(.25+c.rev)*sin(t*47),lean=clamp(-lurch.x,-.16,.13),pitch=S.back+lean,roll=clamp(lurch.z,-.2,.2);
    const R=horse.group;body.updateWorldMatrix(true,false);
    off.set(0,0,S.z);body.localToWorld(off);R.position.copy(off);body.getWorldQuaternion(R.quaternion);
    if(k<1){R.position.set(mix(from.x,off.x,ease(k)),mix(from.y,off.y,ease(k))+.95*sin(PI*k),mix(from.z,off.z,ease(k)));R.quaternion.slerpQuaternions(q2.setFromAxisAngle(vec.set(0,1,0),from.yaw),R.quaternion.clone(),ease(k));}
    R.updateMatrixWorld(true);gq.copy(R.getWorldQuaternion(gq)).invert();
    // hips on the seat; everything else follows from there
    const hx=-.62,hy=.08,co=cos(pitch),si=sin(pitch);
    B.body.rotation.set(roll,0,pitch);B.body.position.set(S.x-(hx*co-hy*si),S.y+max(0,lurch.y)-(hx*si+hy*co)+shake*.3,0);
    B.loin.rotation.set(0,0,S.loin);B.hips.rotation.set(0,0,0);B.chest.rotation.set(0,0,S.chest);
    const into=clamp(c.steer*1.6,-.6,.6)*(c.v<-.2?-1:1)+s.lookYaw*.35,back=c.v<-.2?1:0;c.glance=mix(c.glance??0,back,1-exp(-dt*5));
    const swing=into*(1-c.glance)+1.25*c.glance;                // backing up, he looks round
    B.neck1.rotation.set(-roll*.5,swing*.24,S.neck[0]-lean*.5-.05*fast);B.neck2.rotation.set(0,swing*.24,S.neck[1]-lean*.3);B.neck3.rotation.set(0,swing*.22,S.neck[2]);
    B.head.rotation.set(-roll*.3,swing*.34,S.head-lean*.4+.03*sin(t*2.1)+shake);
    for(const [b,q] of [[B.earR,1],[B.earL,-1]]) {              // flat back in the wind, and never still in it
      const w=fast,f=w*(.16*sin(t*39+q)+.1*sin(t*23+q*2));b.rotation.set(q*(.1*w+f*.5),q*(1.05*w)+(1-w)*b.rotation.y,.85*w+(1-w)*b.rotation.z+f);
    }
    // the tail comes up behind him and out over the back of the seat
    for(let i=0;i<5;i++){const r=B['tail'+i].rotation,f=fast*(i+1)*.05;r.set(clamp(r.x,-.5,.5)*.5+f*sin(t*13-i*.9),0,-S.tail[i]+f*sin(t*17-i*1.1)+(i>1?-.12*fast*(i-1):0));}
    R.updateMatrixWorld(true);
    for(const L of horse.legs) {
      if(L.front)reachWheel(L,pitch+S.chest);
      else {const pedal=.05*(L.s>0?c.load:s.gait?0:1)+.02*sin(t*3+L.s);limb(L,[.86,1.5-pedal*2,1.28+pedal*3,.75,.62],L.s*-.16);}
    }
    if(k<1)for(const b of horse.boneList){const [p,q]=stood.get(b),e=ease(clamp(k*1.15,0,1));if(e<1){b.position.lerpVectors(p,vec.copy(b.position),e);b.quaternion.slerpQuaternions(q,q2.copy(b.quaternion),e);}}
    R.updateMatrixWorld(true);
    for(const u of horse.hairU){u.uTime.value=s.time;u.uWind.value=s.wind;}
  }

  // ── the dog beside him, with his head out ──
  const D={x:-.62,y:.84,z:.79,yaw:.85,pitch:-.33,roll:0,neck:[.75,0,0],head:[-.55,0,0]};   // haunches on the seat, paws on the door, nose outside
  let bones=null,hopped=0;const dogFrom=new T.Vector3(),dq=new T.Quaternion(),de=new T.Euler();
  function ride(grp,st) {
    hopped=min(1,hopped+1/42);const fast=clamp(abs(c.v)/16,0,1),t=s.time,k=ease(hopped);
    off.set(D.x,D.y+max(0,lurch.y)*.8+.02*fast*sin(t*21),D.z);body.localToWorld(off);
    grp.position.lerpVectors(dogFrom,off,k);grp.position.y+=.9*sin(PI*hopped);
    body.getWorldQuaternion(grp.quaternion);grp.quaternion.multiply(dq.setFromEuler(de.set(D.pitch,PI/2-D.yaw,D.roll+clamp(lurch.z,-.12,.12),'YXZ')));
    Object.assign(st,{x:grp.position.x,z:grp.position.z,yaw:c.yaw-.5,v:0});
    if(!bones){bones={};grp.traverse(b=>{if(b.isBone && /^(neck01|neck02|head|earL|earR|ear_tipL|ear_tipR|tongue|jaw)$/.test(b.name))bones[b.name]={b,base:b.quaternion.clone(),last:new T.Quaternion(9,9,9,9)};});}
  }
  // After his clip has been played for the frame (dog.js): what the wind does to him.
  function flap() {
    if(!bones || !dog.ride)return;
    const w=clamp((abs(c.v)-2)/14,0,1),t=s.time,f=sin(t*34),h=sin(t*27+1);
    const add=(name,x,y,z)=>{const k=bones[name];if(!k)return;if(!k.b.quaternion.equals(k.last))k.base.copy(k.b.quaternion);k.b.quaternion.copy(k.base).multiply(dq.setFromEuler(de.set(x,y,z,'XYZ')));k.last.copy(k.b.quaternion);};
    const n=D.neck,o=D.head;add('neck01',n[0],n[1],n[2]);add('neck02',n[0],n[1],n[2]);add('head',o[0]+.02*f*w,o[1],o[2]+.02*h*w);add('jaw',.3*w+.05*h*w,0,0);add('tongue',.1*w*h,.3*w,0);
    for(const [n,q] of [['earL',1],['earR',-1]]){add(n,-.9*w+.22*f*w,0,q*(.5*w+.2*h*w));add('ear_tip'+n[3],-.5*w+.35*h*w,0,q*.2*f*w);}
  }

  // ── getting in and out ──
  let labels=null,mode='parked',board=0,exit=null,wedged=0,still=[0,0],good=[],own=[0,0],jump=null,met=0,dusted=0,hold=0;
  const buttons=[...document.querySelectorAll('[data-g]')].sort((a,b)=>a.dataset.g-b.dataset.g);
  const tracks=()=>story2.mission?.n===1 && story2.mission.step==='tracks';
  // A mission, a call, a scene, Juniper following, or somebody else being played: he isn't in the car for any of those.
  const elsewhere=()=>!!(quests.cur || quests.busy || film.scene || show?.busy || story2.mare.where==='following' || tracks() || dog.active || blockedFor());
  const answering=()=>{const o=quests.offered,m=story2.mission;return abs(s.v)<4 && !quests.cur && (o && hypot(o.at[0]-s.x,o.at[1]-s.z)<o.at[2] || quests.on && m?.n===1 && m.step==='phone' && hypot(PHONE[0]-s.x,PHONE[1]-s.z)<5.4);};
  function offer(text,run) {
    const el=act();if(!el)return;
    if(!run){if(mine){mine=null;el.hidden=true;el.innerHTML='Answer <kbd>Enter</kbd>';}return;}
    if(!mine || el.dataset.car!==text){el.dataset.car=text;el.innerHTML=`${text} <kbd>Enter</kbd>`;}
    mine=run;el.hidden=false;
    vec.set(c.x,c.y+(mode==='parked'?1.95:3.05),c.z);if(mode==='parked')vec.set(mix(c.x,s.x,.4),c.y+2.2,mix(c.z,s.z,.4));vec.project(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight;let x=clamp((vec.x+1)*w/2,90,w-90),y=clamp((1-vec.y)*h/2,196,h-140);
    const a=document.getElementById('goal').getBoundingClientRect(),o=canvas.getBoundingClientRect();if(a.width && x-80<a.right-o.left+6 && y-50<a.bottom-o.top+8)y=a.bottom-o.top+60;   // clear of what he has been asked to do
    el.style.left=x+'px';el.style.top=y+'px';
  }
  function getIn() {
    offer();
    if(mode!=='parked' || elsewhere())return;
    if(!open(c.x,c.z,c.yaw,-.12,.6)){const p=clearing(c.x,c.z,c.yaw,0,40);if(p)[c.x,c.z,c.yaw]=p;}   // something has come to stand in it since
    s.turnTo=null;s.turnWait=false;s.steerSpot=false;s.sliding=s.slidePend=null;s.pendingRear=false;s.rear=-1;s.rearR=s.rearOff=0;s.skid=0;
    gait(0);keepPose();const p=horse.group.position;Object.assign(from,{x:p.x,y:p.y,z:p.z,yaw:s.yaw});
    harden(false);settle(0,true);mode='in';board=0;exit=null;wedged=0;good=[];Object.assign(c,{vx:0,vz:0,v:0,side:0,rate:0,accel:0,rev:0,load:0,steer:0,assist:0});Object.assign(lurch,{x:0,v:0,z:0,w:0,y:0,u:0});
    own=[s.x,s.z];horse.motor=drive;driving=api;leaving=()=>leave(true);
    labels=buttons.map(b=>b.textContent);buttons.forEach((b,i)=>{b.textContent=GEARS[i];});honk.hidden=false;spaceDoes('horn');
    view(true,1.12);
    if(dog.ready && !dog.active && !dog.post && !dog.guide){if(hypot(dog.state.x-c.x,dog.state.z-c.z)>9)dog.jump(c.x+sin(c.yaw)*3.4,c.z+cos(c.yaw)*3.4,c.yaw);hopped=0;dogFrom.set(dog.state.x,dog.height(),dog.state.z);dog.ride=ride;}
    if(cover.visible && !kept.carUsed)cover.userData.t=0;
    kept.carUsed=kept.carSaw=1;remember();mark();saveStory();sound('door',.25,1.7);
  }
  // Clear ground for him beside it: the driver's side first, then the other, then further and further off.
  const lying=[-1.05,-.5,.1,.7,1.25];
  function room(x,z,yaw) {
    const co=cos(yaw),si=sin(yaw),y=V.height(x,z),list=look(x,z,true);
    if(woods.blocked(x,z))return false;
    for(const u of lying){const px=x+co*u,pz=z-si*u,h=V.height(px,pz);if(!V.walkable(px,pz) || h<-1.05 || abs(h-y)>.7*abs(u)+.1 || deck(px,pz)>V.ground(px,pz)+.25)return false;
      for(const b of list)if((b[4]??9)>.2 && px>b[0]-.42 && px<b[1]+.42 && pz>b[2]-.42 && pz<b[3]+.42)return false;
      const dx=px-c.x,dz=pz-c.z,cc=cos(c.yaw),cs=sin(c.yaw);if(abs(dx*cc-dz*cs)<LONG+.4 && abs(dx*cs+dz*cc)<WIDE+.4)return false;}
    return true;
  }
  function beside() {
    const co=cos(c.yaw),si=sin(c.yaw),at=(u,w)=>[c.x+co*u+si*w,c.z-si*u+co*w];
    for(const w of [-1.75,1.75,-2.6,2.6])for(const u of [-.4,-1.6,1.2]){const [x,z]=at(u,w);if(room(x,z,c.yaw))return [x,z,c.yaw];}
    for(let r=3.4;r<40;r+=1.2)for(let i=0;i<20;i++){const a=c.yaw+PI+i*PI/10,x=c.x+cos(a)*r,z=c.z-sin(a)*r;for(const t of [0,PI/2,.8])if(room(x,z,c.yaw+t))return [x,z,c.yaw+t];}
    return null;
  }
  function unload() {                                          // everything that was borrowed goes back
    mode='parked';horse.motor=null;driving=null;leaving=null;jump=null;c.v=c.vx=c.vz=c.side=c.rate=0;c.air=false;c.lean=c.squat=0;settle(0,true);
    for(const [b,[p,q]] of stood){b.position.copy(p);b.quaternion.copy(q);}
    Object.assign(s,{flight:null,fall:null,crash:null,rear:-1,rearR:0,rearOff:0,pendingRear:false,turnTo:null,turnWait:false,swim:0,v:0,pitch:0,skid:0,sliding:null,slidePend:null,windV:null,idle:true,act:0,omegaF:0,omega:0,dropF:0,dropH:0,accel:0});
    if(s.tailS)s.tailS.init=false;
    buttons.forEach((b,i)=>{b.textContent=labels[i];});honk.hidden=true;spaceDoes('jump');view(false);offer();
    if(!dog.active)gait(0);
    if(dog.ride){dog.ride=null;const a=c.yaw,x=c.x-cos(a)*.8+sin(a)*1.7,z=c.z+sin(a)*.8+cos(a)*1.7,ok=V.walkable(x,z)&&!look(x,z,true).some(b=>x>b[0]-.3&&x<b[1]+.3&&z>b[2]-.3&&z<b[3]+.3);dog.jump(ok?x:s.x-cos(s.yaw)*1.9,ok?z:s.z+sin(s.yaw)*1.9,a);}
    harden(true);draw(1/60);remember();mark();saveStory();
  }
  function leave(now=false,hide=true) {
    if(mode==='parked' || mode==='out' && !now)return;
    if(jump){Object.assign(c,{x:jump.to[0],z:jump.to[1],yaw:jump.to[2]});jump=null;}
    let p=exit ?? beside();
    if(!p && good.length){[c.x,c.z,c.yaw]=good.at(-1);p=beside();}
    if(!p){[c.x,c.z,c.yaw]=HOME;p=beside() ?? [HOME[0]+3,HOME[1],HOME[2]];}
    if(!now && !film.scene){exit=p;mode='out';board=1;Object.assign(from,{x:p[0],y:V.height(p[0],p[1]),z:p[1],yaw:p[2]});offer();c.vx=c.vz=0;sound('door',.2,1.9);return;}
    exit=null;place(...p);unload();s.supY=V.height(p[0],p[1]);horse.group.position.set(p[0],s.supY,p[1]);horse.group.rotation.set(0,p[2],0);
    if(hide)tuck(p[0],p[1]);
  }
  const getOut=()=>leave();
  // Out of the way of a mission that starts here: off the trail and out of the camera's way, but still in sight.
  function tuck(x,z,r=17) {
    const at=quests.cur?.at ?? quests.offered?.at,free=(u,w)=>hypot(u-x,w-z)>r && V.trailDistance(u,w)>7 && (!at || hypot(u-at[0],w-at[1])>r) && hypot(u-s.x,w-s.z)>9 && !(abs(u)<56 && abs(w)<40);
    if(free(c.x,c.z))return;
    const p=clearing(c.x,c.z,c.yaw,6,90,free);if(!p)return;
    harden(false);[c.x,c.z,c.yaw]=p;settle(0,true);for(const k of cans)k.set=false;draw(1/60);harden(true);remember();mark();
  }

  // ── driving ──
  const segs=[];for(const path of V.trails)for(let i=1;i<path.length;i++){const [x,z]=path[i-1],[a,b]=path[i],l=hypot(a-x,b-z);if(l>.01)segs.push([x,z,(a-x)/l,(b-z)/l,l]);}
  const way={x:0,z:0,d:99,t:0};
  function road(dt) {                                          // the nearest bit of trail, looked up eight times a second
    if((way.t-=dt)>0)return;way.t=.12;way.d=99;
    for(const [x,z,dx,dz,l] of segs){const u=clamp((c.x-x)*dx+(c.z-z)*dz,0,l),d=hypot(x+dx*u-c.x,z+dz*u-c.z);if(d<way.d){way.d=d;way.dx=dx;way.dz=dz;way.x=x+dx*u;way.z=z+dz*u;}}
  }
  function knock(force,kind) {
    if(force<1.2 || met>0)return;met=.35;const k=min(1,force/14);
    if(kind===1){sound('water',.5*k+.1,.8);splash({x:c.x+cos(c.yaw)*2.3,z:c.z-sin(c.yaw)*2.3});}
    sound('thud_a',.25+.6*k,.85+random()*.2);sound(kind===2?'thud_b':'board',.2+.4*k,.8);burst(1700,.16,.35*k,'bandpass',4);for(let i=0;i<3;i++)setTimeout(()=>clink(.05*k),60+i*70);
    c.hop+=.5*k;c.bump+=.8*k;lurch.v-=3.6*k*sign(c.v||1);chase().jolt=min(1,.4+k);dust(5,.6);c.knocks=(c.knocks??0)+1;c.last={kind,force:+force.toFixed(1)};
  }
  function step(h,rate) {
    const ox=c.x,oz=c.z,oy=c.yaw;c.x+=c.vx*h;c.z+=c.vz*h;c.yaw=wrap(c.yaw+rate*h);
    const list=look(c.x,c.z);let co=cos(c.yaw),si=sin(c.yaw);
    for(let pass=0;pass<3;pass++) {
      let hit=false;
      for(const b of list) {
        const o=overlap(b,c.x,c.z,co,si);if(!o)continue;hit=true;c.x+=o.x*(o.d+.003);c.z+=o.z*(o.d+.003);
        const into=-(c.vx*o.x+c.vz*o.z);
        if(into>0){const w=((b[0]+b[1])/2-c.x)*si+((b[2]+b[3])/2-c.z)*co;c.pin=.6;c.away=b.tree || !c.away?sign(w)||1:c.away;knock(into,b.tree?0:2);c.vx+=o.x*into*1.3;c.vz+=o.z*into*1.3;
          const g1=(o.x*si+o.z*co)*sign(c.v||1);if(abs(o.x*co-o.z*si)<.93)c.yaw=wrap(c.yaw-g1*min(.09,into*.01));}   // glancing, it is turned aside
      }
      if(!hit)break;
      co=cos(c.yaw);si=sin(c.yaw);
    }
    const y=V.height(c.x,c.z);
    for(const [u,w] of POINTS) {
      const px=c.x+co*u+si*w,pz=c.z-si*u+co*w,k=bad(px,pz,y,hypot(u,w));if(!k)continue;
      c.x=ox;c.z=oz;c.yaw=oy;
      const l=hypot(u,w)||1,dx=(co*u+si*w)/l,dz=(-si*u+co*w)/l,into=c.vx*dx+c.vz*dz;
      c.pin=.6;if(w)c.away=sign(w);if(into>0){knock(into,k);c.vx-=dx*into*1.35;c.vz-=dz*into*1.35;}else {c.vx*=.5;c.vz*=.5;}
      return;
    }
  }
  // Back to good ground, in one hop, when it can't get there by itself.
  function rescue() {
    let p=null;                                                // facing somewhere there is room to go, if there is such a place near
    for(let r=2;r<34 && !p;r+=r<8?1.5:4)for(let i=0;i<14 && !p;i++) {
      const a=c.yaw+PI+(i%2?1:-1)*ceil(i/2)*PI/7,u=c.x+cos(a)*r,w=c.z-sin(a)*r;if(!open(u,w,a))continue;
      for(const t of [c.yaw,c.yaw+.8,c.yaw-.8,c.yaw+1.6,c.yaw-1.6,c.yaw+2.4,c.yaw-2.4,c.yaw+PI])if(open(u,w,t) && [6,12].every(f=>open(u+cos(t)*f,w-sin(t)*f,t,.2,.5))){p=[u,w,t];break;}
    }
    p ??= clearing(c.x,c.z,c.yaw,2,46,(u,w)=>hypot(u-c.x,w-c.z)>1.5) ?? good.find(q=>open(...q)) ?? HOME;
    jump={from:[c.x,c.z,c.yaw],to:p,t:0,y:c.y};c.vx=c.vz=c.v=0;c.rescued=(c.rescued??0)+1;gait(0);sound('grunt',.3);dust(12,1);
  }
  function drive(dt) {
    s.time+=dt;fresh-=dt;met-=dt;blown-=dt;
    if(hypot(s.x-own[0],s.z-own[1])>3){const at=[s.x,s.z,s.yaw];exit=null;unload();place(...at);return;}      // something else has put him somewhere
    if(elsewhere()){leave(true);return;}
    if(s.pendingRear || s.flight || s.rear>=0){s.pendingRear=false;s.flight=null;s.rear=-1;s.rearR=0;horn();}             // a tap on him, or the jump: the horn
    s.crash=s.fall=null;s.swim=s.waterHead=0;s.turnTo=null;s.turnWait=false;s.sliding=s.slidePend=null;s.skid=0;s.supY=c.y;
    const g0=s.gait,v0=c.v;let steer=s.steer;
    if(mode!=='drive') {                                       // climbing in or out
      board=clamp(board+dt/(mode==='in'?.85:-.6),0,1);
      if(mode==='in' && board===1){mode='drive';starter();hold=.65;}
      if(mode==='out' && board===0){leave(true,false);return;}
      c.rev*=.9;c.accel=0;draw(dt);sit(dt,board);if(mode==='out')hum(max(0,board-.3));own=[s.x=c.x,s.z=c.z];s.v=0;return;
    }
    hold-=dt;road(dt);c.trail+=((way.d<2.9 || abs(c.x)<54 && abs(c.z)<38 || V.inBridge(c.x,c.z)?1:clamp(1-(way.d-2.9)/2.5,0,1))-c.trail)*(1-exp(-dt*4));
    if(jump) {
      jump.t+=dt/.75;const k=ease(min(1,jump.t)),[a,b]=[jump.from,jump.to];c.x=mix(a[0],b[0],k);c.z=mix(a[1],b[1],k);c.yaw=a[2]+wrap(b[2]-a[2])*k;c.y=mix(jump.y,V.height(b[0],b[1]),k)+1.7*sin(PI*min(1,jump.t));
      if(jump.t>=1){jump=null;settle(0,true);c.hop-=1;sound('thud_b',.5,.9);dust(10,1);wedged=0;}
    } else {
      const n0=max(1,ceil(hypot(c.vx,c.vz)*dt/.3));let co=cos(c.yaw),si=sin(c.yaw);
      c.v=c.vx*co-c.vz*si;c.side=c.vx*si+c.vz*co;
      const back=!g0 && reversing() && c.v<.6,full=mix(OFFROAD,1,c.trail),want=hold>0?0:back?-BACK*full:TOP[g0]*full,wet=c.y<-.95;
      let a;
      if(back)a=c.v>want?-4.5:3;else if(!g0)a=-sign(c.v)*(c.air?0:mix(10,14,c.trail));
      else a=c.v<want?mix(8.5,2.6,clamp(c.v/TOP[4],0,1)):-min(7,(c.v-want)*1.6+1);
      if(c.air)a*=.1;
      if(wet)a-=c.v*.9;
      const slope=sin(c.pitch)*9.8*.62;
      let v=c.v+a*dt;if(!g0 && !back && sign(v)!==sign(c.v))v=0;
      if(!c.air && (g0 || back || abs(c.v)>.4 || abs(c.pitch)>.5))v-=slope*dt;
      // steering: quick at a crawl, long and heavy at speed
      const lock=mix(.6,.085,clamp(abs(v)/24,0,1)**.6);
      if(steer)c.assist=-.6;else c.assist=min(1,(c.assist??0)+dt*1.4);
      let aim=steer*lock;
      if(!steer && c.assist>0 && way.d<4.5 && v>5) {           // hands off on a trail, it keeps to the ruts
        const dir=way.dx*co-way.dz*si>=0?1:-1,far=5+v*.55,tx=way.x+way.dx*dir*far-c.x,tz=way.z+way.dz*dir*far-c.z,err=wrap(atan2(-tz,tx)-c.yaw);
        if(abs(err)<.62)aim=clamp(err*1.5*c.assist,-lock*.8,lock*.8);
      }
      c.steer+=clamp(aim-c.steer,-dt*(steer?1.9:2.4),dt*(steer?1.9:2.4));
      c.pin=max(0,(c.pin??0)-dt);
      const heave=c.pin>0 && abs(v)<2.5 && (g0 || back);         // nose against something: it backs off and comes round, his way or the clearer way
      if(heave)v=back?1.1:-1.3;
      const rate=heave?(steer||(c.away||1)*(back?-1:1))*1.15:c.air?c.rate:clamp(v*tan(c.steer)/(2*AXLE),-1.7,1.7);c.rate=rate;
      const grip=c.air?0:mix(3.1,6.2,c.trail)*(1-.35*clamp(abs(v)/27,0,1));c.side*=exp(-grip*dt);
      c.vx=v*co+c.side*si;c.vz=-v*si+c.side*co;
      for(let i=0;i<n0;i++)step(dt/n0,rate);
      settle(dt);co=cos(c.yaw);si=sin(c.yaw);c.v=c.vx*co-c.vz*si;c.side=c.vx*si+c.vz*co;
      if(!g0 && !back && abs(c.v)<.25 && abs(c.pitch)<.5)c.vx=c.vz=c.v=0;
      const slip=abs(c.side)>2.2 || !g0 && abs(c.v)>7;
      if(!c.air && !wet && (abs(c.v)>3 || slip)){cloud.owed+=dt*(abs(c.v)*.55*mix(.35,1,c.trail)+(slip?16:0));if(cloud.owed>1){dust(floor(cloud.owed),slip?.9:.25+abs(c.v)*.025);cloud.owed%=1;}}
      if(slip && !wet && (dusted-=dt)<0){dusted=.13;burst(500,.2,.12,'bandpass',1.2,.6);}
      if(wet && abs(c.v)>1 && (dusted-=dt)<0){dusted=.16;for(const w of [-1,1])splash({x:c.x+co*AXLE+si*w,z:c.z-si*AXLE+co*w});sound('water',.3,.8+random()*.3);}
      // wedged: it is being asked to move and it isn't
      if((g0 || back) && hold<=0){wedged+=dt;if(hypot(c.x-still[0],c.z-still[1])>1.4){still=[c.x,c.z];wedged=0;}if(wedged>4){wedged=0;rescue();}}else {wedged=0;still=[c.x,c.z];}
      if((c.log=(c.log??0)-dt)<0){c.log=.7;if(!c.air && open(c.x,c.z,c.yaw,.1,.4)){good.push([c.x,c.z,c.yaw]);if(good.length>14)good.shift();}}
    }
    // revs, through four gears nobody has to change
    const v=abs(c.v),i=v<6.5?0:v<13?1:v<20?2:3,lo=[0,4,9,15][i],hi=[7,13.6,20.5,29][i],turnover=clamp((v-lo)/(hi-lo),0,1);
    c.accel=mix(c.accel??0,(c.v-v0)/dt,1-exp(-dt*12));c.load=mix(c.load,g0 && TOP[g0]>v?1:0,1-exp(-dt*6));c.rev=mix(c.rev,max(turnover,g0||v>1?.12+.2*c.load:0),1-exp(-dt*7));
    c.lean=mix(c.lean,clamp(-c.rate*c.v*.0052,-.085,.085),1-exp(-dt*6));c.squat=mix(c.squat,clamp(c.accel*.0042,-.05,.035),1-exp(-dt*7));
    draw(dt);
    // he goes where the car goes, and the rest of the game goes on looking at him
    own=[s.x=c.x,s.z=c.z];s.yaw=s.headF=c.yaw;s.v=c.v;s.omega=c.rate;s.bend=0;s.idle=true;s.act=0;s.pitch=S.back;s.wind=clamp(abs(c.v)/14,0,1);s.windV={x:-c.v,z:0,bx:0,bz:0};
    sit(dt,1);hum(1);
    const seen=chase(),far=1+.5*clamp(abs(c.v)/26,0,1);seen.far=mix(seen.far??1,far,1-exp(-dt*1.5));
    if(!kept.carFast && dog.ride && abs(c.v)>16 && !talking()){kept.carFast=1;saveStory();say('The dog','I’m driving. You just hold the wheel.',null);}
    if((c.save=(c.save??0)-dt)<0){c.save=1;remember();mark();}
  }

  // ── where it was left, and how it is found ──
  const cover=tarp();cover.visible=!kept.carUsed;scene.add(cover);cover.userData.t=-1;
  const ruts=(()=>{                                            // two worn lines from the road through the fold
    const line=new T.CatmullRomCurve3(TRACKS.map(([x,z])=>new T.Vector3(x,0,z))),n=150,pos=[],uv=[],ix=[];
    for(let i=0;i<=n;i++){const p=line.getPointAt(i/n),d=line.getTangentAt(i/n);for(const q of [-1,1])for(const e of [-1,1]){const o=q*TRACK+e*.17,x=p.x-d.z*o,z=p.z+d.x*o;pos.push(x,V.ground(x,z)+.045,z);uv.push((e+1)/2,i/n*60);}
      if(i<n)for(const k of [0,2]){const a=i*4+k;ix.push(a,a+1,a+4,a+1,a+5,a+4);}}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
    const m=new T.MeshLambertMaterial({color:0x7a5a38,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    m.onBeforeCompile=sh=>{sh.vertexShader='varying vec2 rut;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrut=uv;');sh.fragmentShader='varying vec2 rut;\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=smoothstep(0.,.3,rut.x)*smoothstep(1.,.7,rut.x)*(.62+.38*sin(rut.y*2.7)*sin(rut.y*.83+2.));');};
    m.defines={USE_UV:''};
    const o=new T.Mesh(geo,m);o.receiveShadow=true;o.renderOrder=1;scene.add(o);return o;
  })();
  const flare=cross=>{const k=document.createElement('canvas');k.width=k.height=64;const q=k.getContext('2d'),r=q.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.12,'#fff8');r.addColorStop(.5,'#fff1');r.addColorStop(1,'#fff0');q.fillStyle=r;q.fillRect(0,0,64,64);if(cross){q.fillStyle='#fff9';q.fillRect(31,4,2,56);q.fillRect(4,31,56,2);}return new T.CanvasTexture(k);};
  const shine=map=>new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,fog:false});
  const gleam=new T.Sprite(shine(flare(true)));gleam.position.set(2.05,1.0,-.58);g.add(gleam);          // the sun on the lamp that isn't covered
  const halo=flare(false),beams=[-1,1].map(q=>{const o=new T.Sprite(shine(halo));o.material.color.set(0xffdf9e);o.position.set(2.06,.86,q*.6);o.scale.setScalar(1.5);g.add(o);return o;});
  // Light on the road ahead after dark, laid over the ground. No real light: every material would pay for one.
  const pool=(()=>{const geo=new T.PlaneGeometry(1,1,8,14),m=new T.ShaderMaterial({uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
      vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;uniform float power;void main(){float w=.16+.34*q.y,a=exp(-pow((q.x-.5+.1*q.y)/w*1.7,2.))+exp(-pow((q.x-.5-.1*q.y)/w*1.7,2.));gl_FragColor=vec4(vec3(1.,.8,.5)*a*power*smoothstep(0.,.1,q.y)*pow(1.-q.y,1.6),1.);\n#include <colorspace_fragment>\n}'});
    const o=new T.Mesh(geo,m);o.frustumCulled=false;o.visible=false;o.renderOrder=2;scene.add(o);return o;})();
  function lights() {
    const k=mode==='drive'?clamp(daylight.night*1.5,0,1):0;P.lens.emissiveIntensity=.08+2.2*k;for(const b of beams){b.visible=k>.02;b.material.opacity=k;}
    pool.visible=k>.02;if(!pool.visible)return;
    pool.material.uniforms.power.value=.5*k;const p=pool.geometry.attributes.position,co=cos(c.yaw),si=sin(c.yaw);
    for(let j=0;j<=14;j++)for(let i=0;i<=8;i++){const v=1-j/14,u=2.3+34*v,w=(i/8-.5)*(3+17*v),x=c.x+co*u+si*w,z=c.z-si*u+co*w;p.setXYZ(j*9+i,x,max(-1,V.height(x,z))+.07,z);}
    p.needsUpdate=true;
  }
  function uncover(dt) {
    if(!cover.visible)return;
    const t=cover.userData.t;
    if(t<0){cover.position.copy(g.position);cover.quaternion.copy(g.quaternion);return;}
    if(t>1.2)return;
    const k=min(1,(cover.userData.t+=dt)/1.2),p=cover.geometry.attributes.position,r=cover.userData.rest,e=k*k*(3-2*k);              // dragged off the back, into a heap
    for(let i=0;i<p.count;i++)p.setXYZ(i,mix(r[i*3],-3.6+r[i*3]*.34,e),mix(r[i*3+1],.05+.24*abs(sin(i*1.7+r[i*3]*3)),e)+.35*sin(PI*k)*min(1,r[i*3+1]),r[i*3+2]*mix(1,.62,e));
    p.needsUpdate=true;if(k===1){cover.geometry.computeVertexNormals();cover.userData.t=2;}
  }

  let first=true,check=0,was=false;
  function update(dt) {
    const d=hypot(c.x-s.x,c.z-s.z);
    if(first) {
      first=false;
      if(!open(c.x,c.z,c.yaw,-.2,.7) && hypot(c.x-HOME[0],c.z-HOME[1])>.1)[c.x,c.z,c.yaw]=HOME;   // nowhere a car can stand: back where it was
      settle(0,true);harden(true);draw(1/60);mark();
      const dx=s.x-c.x,dz=s.z-c.z,co=cos(c.yaw),si=sin(c.yaw);                                   // saved at the wheel: he starts beside it
      if(abs(dx*co-dz*si)<LONG+1.3 && abs(dx*si+dz*co)<WIDE+1){const p=beside();if(p)place(...p);}
    }
    drift(dt);
    g.visible=d<520;tins.visible=strings.visible=d<90;
    const home=hypot(HOME[0]-s.x,HOME[1]-s.z);ruts.visible=home<330;cover.visible=home<330 && (!kept.carUsed || cover.userData.t>=0);
    if(d<90)trailing(dt);
    uncover(dt);lights();flap();
    if(mode!=='parked'){                                       // (here, not in drive: missions.js has had its say about the button by now)
      gleam.visible=false;offer('Get out',mode==='drive' && !jump && abs(c.v)<2.2 && !answering()?getOut:null);return;
    }
    const seen=chase();if(seen.far!==1)seen.far=abs(seen.far-1)<.01?1:mix(seen.far,1,1-exp(-dt*3));
    gleam.visible=!kept.carUsed && daylight.night<.3 && d<260;
    if(gleam.visible){const k=max(0,sin(s.time*.9))**9;gleam.material.opacity=k;gleam.scale.setScalar(max(.01,(.7+d*.012)*k));gleam.material.rotation=s.time*.12;}
    // A mission has started with the car standing in it.
    const on=!!(quests.cur || quests.busy);if(on && !was)tuck(s.x,s.z);was=on;
    if((check-=dt)<0) {                                        // now and then: is it still somewhere he can walk up to?
      check=6;if(d>60 && d<200 && !on && !open(c.x,c.z,c.yaw,-.3,.9)){harden(false);[c.x,c.z,c.yaw]=HOME;settle(0,true);for(const k of cans)k.set=false;draw(1/60);harden(true);remember();mark();}
    }
    if(!kept.carSaw && d<24 && !elsewhere()){kept.carSaw=1;mark();saveStory();if(dog.ready && !dog.post && !talking() && hypot(dog.state.x-s.x,dog.state.z-s.z)<30)say('The dog','That’s Walt and Martha’s car, from their wedding. I’ve peed on every wheel.',null,.4);}
    const ready=d<3.9 && abs(s.v)<3.5 && !elsewhere() && !answering() && !s.crash && !s.fall && !s.flight && !s.swim && !(s.rear>=0) && !horse.cart?.on && !horse.long?.n && !horse.pm?.on && !horse.idle?.id && !s.ridden && !turnedOff();
    offer('Get in',ready?getIn:null);
  }
  const api={update,horn,drive,car:c,group:g,parts:P,sit:S,dogSeat:D,getIn,leave,open,beside,tuck,get driving(){return mode!=='parked';},get mode(){return mode;},HOME,
    put(x,z,yaw){harden(false);Object.assign(c,{x,z,yaw,vx:0,vz:0,v:0});settle(0,true);for(const k of cans)k.set=false;draw(1/60);if(mode==='parked')harden(true);else own=[s.x=x,s.z=z];remember();mark();}};   // (put: for the test)
  return api;
}
