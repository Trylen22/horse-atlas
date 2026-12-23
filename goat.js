// The toll on the high road, between the lookout and Granite Ridge. A goat stands across it. She charges once each way,
// the dog does the talking, and after that she keeps to her rock at the side.
import * as T from 'three';
import {ground} from './valley.js';

const {hypot,min,max,PI,sin,cos,atan2,abs}=Math;
export const TOLL=[-668,-2387.6,.27];                       // and which way the road runs
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k),clamp=(v,a,b)=>min(b,max(a,v));

// One smooth skin through a row of rings: [x, y, half height, half width] and a colour each, from tail to nose.
function loft(rows,color,z=0,across=18) {
  const pos=[],col=[],ix=[],c=new T.Color(),curve=[0,1,2,3].map(k=>rows.map(r=>r[k])),steps=(rows.length-1)*5;
  const at=(a,u)=>{const i=min(a.length-2,Math.floor(u)),f=u-i,p=a[max(0,i-1)],q=a[i],r=a[i+1],s=a[min(a.length-1,i+2)];return .5*((2*q)+(r-p)*f+(2*p-5*q+4*r-s)*f*f+(3*q-p-3*r+s)*f*f*f);};
  for(let i=0;i<=steps;i++) {
    const u=i/5,[x,y,h,w]=curve.map(a=>at(a,u)),e=.02,dx=at(curve[0],min(rows.length-1,u+e))-at(curve[0],max(0,u-e)),dy=at(curve[1],min(rows.length-1,u+e))-at(curve[1],max(0,u-e)),l=hypot(dx,dy)||1;
    for(let k=0;k<across;k++){const a=k/across*2*PI,s=max(.001,h)*cos(a);pos.push(x-dy/l*s,y+dx/l*s,z+max(.001,w)*sin(a));c.set(typeof color==='function'?color(u/(rows.length-1),a):color);col.push(c.r,c.g,c.b);}
  }
  for(let i=0;i<steps;i++)for(let k=0;k<across;k++){const a=i*across+k,b=i*across+(k+1)%across;ix.push(a,b,a+across,b,b+across,a+across);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
function build() {
  const g=new T.Group(),coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide}),horn=new T.MeshStandardMaterial({color:0x8d7a62,roughness:.6}),dark=new T.MeshStandardMaterial({color:0x17130f,roughness:.35}),gold=new T.MeshStandardMaterial({color:0xd9a63a,roughness:.3}),pink=new T.MeshStandardMaterial({color:0xb98672,roughness:.8});
  const mesh=(p,geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o;};
  const joint=(p,x,y,z=0)=>{const j=new T.Group();j.position.set(x,y,z);p.add(j);return j;};
  const WHITE=0xecd9b8,RED=0x7d4225,DUSK=0x5a2e1a;
  const body=joint(g,0,0);
  mesh(body,loft([[-.44,.66,.02,.02],[-.41,.655,.12,.09],[-.3,.645,.17,.135],[-.1,.61,.205,.175],[.1,.6,.205,.17],[.26,.62,.19,.135],[.37,.655,.14,.1],[.43,.68,.03,.03]],(u,a)=>u>.86?0xb8855f:WHITE),coat);
  // A coat that hangs: locks over her sides, longest along the belly and down the back of her thighs.
  const lock=new T.ConeGeometry(.013,.1,4);lock.rotateX(PI);lock.translate(0,-.045,0);
  const skin=body.children[0].geometry.attributes,N=900,fleece=new T.InstancedMesh(lock,new T.MeshStandardMaterial({roughness:1}),N),mm=new T.Matrix4(),qq=new T.Quaternion(),pp=new T.Vector3(),nn=new T.Vector3(),down=new T.Vector3(0,-1,0),big=new T.Vector3(),tint=new T.Color();
  let seed=11;
  for(let i=0,n;i<N;i++) {
    do{seed=(seed*48271)%2147483647;n=seed%skin.position.count;pp.fromBufferAttribute(skin.position,n);nn.fromBufferAttribute(skin.normal,n);}while(pp.x>.36 || pp.x<-.42);
    const r=((i*37)%19)/19,low=clamp((.72-pp.y)/.3,0,1);if(nn.dot(new T.Vector3(0,pp.y-.62,pp.z))<0)nn.negate();
    pp.x+=(r-.5)*.03;qq.setFromUnitVectors(down,nn.multiplyScalar(.16).add(down).add(new T.Vector3(-.35-.2*r,0,0)).normalize());big.set(1,.55+.75*low+.3*r,1);
    fleece.setMatrixAt(i,mm.compose(pp,qq,big));fleece.setColorAt(i,tint.set(WHITE).multiplyScalar(.84+.2*r));
  }
  fleece.castShadow=fleece.receiveShadow=true;body.add(fleece);
  // legs: straight in front, a hock behind
  for(const q of [-1,1]) {
    mesh(body,loft([[.26,.62,.03,.03],[.265,.55,.075,.055],[.26,.4,.05,.038],[.262,.29,.036,.032],[.258,.16,.022,.02],[.262,.06,.027,.025],[.27,.035,.027,.025]],WHITE,q*.095),coat);
    mesh(body,loft([[-.3,.66,.05,.04],[-.29,.55,.12,.07],[-.26,.41,.072,.045],[-.33,.29,.036,.028],[-.325,.16,.022,.02],[-.315,.06,.027,.025],[-.305,.035,.027,.025]],WHITE,q*.1),coat);
    for(const x of [.275,-.3]){const o=mesh(body,new T.CylinderGeometry(.027,.036,.05,10),dark,x,.025,q*(x>0?.095:.1));o.scale.x=1.2;}
  }
  const tail=joint(body,-.41,.74);mesh(tail,loft([[0,0,.03,.03],[-.05,.05,.04,.045],[-.07,.13,.03,.035],[-.06,.17,.004,.004]],WHITE),coat);
  const neck=joint(body,.3,.68);
  mesh(neck,loft([[-.06,-.06,.12,.08],[.02,.03,.12,.085],[.1,.15,.09,.066],[.165,.27,.075,.058],[.2,.35,.05,.045],[.21,.38,.01,.01]],u=>u<.3?0xb8855f:RED),coat);
  const head=joint(neck,.185,.34);
  // her face: chestnut, with a white blaze down the front of it
  mesh(head,loft([[-.085,.035,.01,.01],[-.06,.035,.065,.05],[0,.025,.08,.062],[.07,-.005,.066,.054],[.14,-.045,.047,.04],[.195,-.078,.04,.035],[.222,-.095,.024,.024],[.23,-.1,.004,.004]],(u,a)=>cos(a)>.8 && u>.25?0xf3ead8:u>.9?0xb98672:u<.2?RED:RED),coat);
  const jaw=joint(head,.03,-.035);mesh(jaw,loft([[-.02,.0,.02,.02],[.04,-.035,.032,.032],[.11,-.07,.024,.027],[.155,-.095,.018,.022],[.165,-.1,.003,.003]],DUSK),coat);
  for(let i=0;i<16;i++){const o=mesh(jaw,new T.ConeGeometry(.009,.13+.05*((i*7)%3)/2,5),coatless(WHITE),.1+.03*sin(i*2.4),-.15,.016*cos(i*2.4));o.rotation.set(PI+.12*cos(i*3),0,.1*sin(i*5));}
  for(const q of [-1,1]) {
    const line=new T.CatmullRomCurve3([[.0,.07,q*.026],[-.03,.17,q*.04],[-.1,.25,q*.066],[-.2,.27,q*.1],[-.27,.23,q*.13]].map(v=>new T.Vector3(...v))),geo=new T.TubeGeometry(line,24,.021,9),P=geo.attributes.position,c=new T.Vector3(),v=new T.Vector3();
    for(let i=0;i<=24;i++){line.getPointAt(i/24,c);const k=(1-.86*i/24)*(1+.1*sin(i*2.1));for(let j=0;j<=9;j++){const n=i*10+j;v.fromBufferAttribute(P,n).sub(c).multiplyScalar(k).add(c);P.setXYZ(n,v.x,v.y,v.z);}}
    geo.computeVertexNormals();mesh(head,geo,horn);
    const ear=joint(head,-.035,.05,q*.045);ear.rotation.set(q*.5,q*-.35,0);const e=mesh(ear,new T.SphereGeometry(1,12,8),coatless(RED),0,0,q*.065);e.scale.set(.026,.012,.075);const inn=mesh(ear,new T.SphereGeometry(1,10,6),pink,.006,-.004,q*.065);inn.scale.set(.016,.011,.058);
    const eye=mesh(head,new T.SphereGeometry(.0165,14,10),gold,.05,.035,q*.049),slot=mesh(head,new T.SphereGeometry(1,10,8),dark,.052,.036,q*.0635);slot.scale.set(.0095,.0038,.0035);eye.castShadow=slot.castShadow=false;
    const nose=mesh(head,new T.SphereGeometry(1,8,6),dark,.214,-.078,q*.014);nose.scale.set(.007,.004,.006);nose.castShadow=false;
    g[q<0?'earL':'earR']=ear;
  }
  function coatless(color){return new T.MeshStandardMaterial({color,roughness:.95});}
  return Object.assign(g,{body,neck,head,jaw,tail});
}

export function goat({scene,horse,dog,say,talking,once,seen,camera,seat,filmed,send,prop,solid,gait,sound}) {
  const s=horse.state,D=dog.state,[X,Z,YAW]=TOLL,side=[sin(YAW),cos(YAW)],far=()=>hypot(s.x-X,s.z-Z);
  const RX=X+side[0]*3.7,RZ=Z+side[1]*3.7,HIGH=.78;
  const rock=prop([RX,RZ],b=>{b.part('rock',0,.26,0,1.15,.62,.95,0x77786f,.0,.5);b.part('rock',.75,.08,.5,.5,.32,.45,0x6a6c64,0,1.7);b.box(0,.6,0,1.05,.3,.8,0x84857b,0);},o=>solid(o,0,0,1.7,1.5,.8));
  let g=null,t=0,hop=-1,up=false,away=true,chew=0,turn=0,busy=0;
  function stand(){g.position.set(up?RX:X,up?ground(RX,RZ)+HIGH:ground(X,Z),up?RZ:Z);}
  function update(dt,free) {
    const d=far(),near=d<190;rock.g.visible=near;if(g)g.visible=near;if(d>140){away=true;if(hop<0 && !seen.toll2)up=false;}
    if(!near)return false;
    if(!g){g=build();g.scale.setScalar(1.18);g.rotation.y=YAW+PI/2;scene.add(g);up=!!seen.toll2;stand();}
    t+=dt;busy-=dt;
    if(hop>=0) {
      hop+=dt;const k=smooth(clamp((hop-.35)/.62,0,1)),y0=ground(X,Z),y1=ground(RX,RZ)+HIGH,dip=hop<.35?sin(hop/.35*PI)*.07:hop>.97?sin(min(1,(hop-.97)/.3)*PI)*.06:0;
      g.position.set(X+(RX-X)*k,y0+(y1-y0)*k+sin(k*PI)*.55-dip,Z+(RZ-Z)*k);g.body.rotation.z=sin(k*PI*2)*.32;g.rotation.y=YAW+PI/2+k*(PI*.75);
      if(hop>1.3){hop=-1;up=true;g.body.rotation.z=0;stand();sound('hoof_a',.25,1.6);}
    } else if(!up){stand();g.rotation.y=YAW+PI/2;}
    // Chewing, always. She looks at whoever is nearest, and blinks for nobody.
    chew+=dt*(busy>0?5:7.5);g.jaw.rotation.z=-.1-.09*sin(chew);g.jaw.position.z=.008*sin(chew*.5+1);
    const e=hypot(D.x-g.position.x,D.z-g.position.z)<d && busy>0 && sin(t*.9)>0?D:s,to=atan2(-(e.z-g.position.z),e.x-g.position.x)-g.rotation.y,want=d<30?clamp(atan2(sin(to),cos(to)),-1.5,1.5):.4*sin(t*.3);
    turn+=(want-turn)*(1-Math.exp(-dt*3.5));g.neck.rotation.set(0,turn*.55,-.08+.03*sin(t*1.3));g.head.rotation.set(0,turn*.45,.02*sin(t*.8));
    const flick=max(0,sin(t*1.7)-.93)*9;g.earL.rotation.x=-.5-flick*.6;g.earR.rotation.x=.5+max(0,sin(t*1.3+2)-.94)*7;g.tail.rotation.x=.5*sin(t*13)*(sin(t*.6)>.6?1:0);
    if(!up && hop<0 && d<1.9){hop=0;return false;}                       // she knows what a horse weighs
    if(up || hop>=0 || !free || !away || d>8.5 || abs(s.v)>6.5 || hypot(D.x-s.x,D.z-s.z)>16)return false;
    const n=seen.toll1?2:1;once('toll'+n);away=false;busy=n===1?17:11;gait(0);
    let long=4.2;const she=v=>v.copy(g.position).setY(g.position.y+1.62),her=(q,w=.5)=>{long+=1.7+q.length*.062+w;say('A goat',q,she,w);},pup=(q,w=.5)=>{long+=1.7+q.length*.062+w;say('The dog',q,null,w);};
    // From the horse's side of the road, with the goat square in the middle of it.
    const a=atan2(-(s.z-Z),s.x-X);    
    if(n===1){her('Stop. This is a toll road.',.8);pup('Since when?');her('Since I stood on it.');pup('How much?');her('What have you got?');pup('Fleas.');her('Go on through.',.9);}
    else {her('There’s a toll for this direction too.',.8);pup('We already paid you.');her('You paid me in fleas. I haven’t slept.');pup('No refunds.');}
    // The camera stays on her, up onto the rock and all.
    const eye=seat(X,Z,5*max(1,1.1/camera.aspect),[.42,-.42,.1,.8,-.8,1.2].map(q=>a+q),1.15),aim=new T.Vector3(X,ground(X,Z)+.85,Z),on=new T.Vector3();
    const from=(k,w)=>()=>{aim.lerp(on.copy(g.position).setY(g.position.y+.8),hop>=0||up?.07:0);return {pos:eye(k,w),look:aim.clone(),fov:42};};
    filmed({from:from(1,0),to:from(.88,-.1),secs:long,easeIn:.6});send(X+cos(a-.22)*1.75,Z-sin(a-.22)*1.75,long);leave=1;
    return true;
  }
  let leave=0;
  return {update(dt,free){if(leave && !talking()){leave=0;if(!up && hop<0)hop=0;}return update(dt,free);},get g(){return g;},get up(){return up;}};
}
