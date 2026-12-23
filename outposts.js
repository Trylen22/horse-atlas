// Seven places between the old ones, each with something tall or moving to ride toward: a church, a windpump and its
// cows, a rail siding, a mine, a camp under an oak, a boathouse, a sheepfold. They stream in like landmarks.js does,
// but from further off, so the steeple and the towers stand on the skyline. Positions live in valley.js.
import * as T from 'three';
import {builder} from './scenery.js';
import {local,motes} from './effects.js';
import {herdOf} from './stock.js';
import {solid,release,ground,places} from './valley.js';

const {sin,cos,atan2,hypot,PI,min,max}=Math;
const white=0xf3ede0,slate=0x46565e,oak=0xa06c44,dark=0x7a5840,honey=0xbc8550,iron=0x5b6266,rust=0xb5613b,red=0xb23a2c,grass=0x6f8f3c,stone=[0x8f8877,0x7d776a,0xa19882,0x716d63],cream=0xf3e3bd;
const REACH=820;

// A site's own tools. Heights are given above y, the ground at its centre; `at` is the ground anywhere on it.
function tools(site,r) {
  const b=builder(site),X=site.position.x,Z=site.position.z,y=ground(X,Z),at=(x,z)=>ground(X+x,Z+z);
  const {part}=b,box=(x,h,z,w,t,d,c,rz=0,ry=0,rx=0)=>part('box',x,y+h,z,w,t,d,c,rz,ry,rx);
  // a beam from one point to another
  function beam(a,c,w,tint,d=w) {
    const v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],l=hypot(...v),flat=hypot(v[0],v[2]);
    part('box',(a[0]+c[0])/2,y+(a[1]+c[1])/2,(a[2]+c[2])/2,w,l,d,tint,0,atan2(v[0],v[2]),atan2(flat,v[1]));
  }
  // walls laid course by course would cost thousands of boxes; boards every so often are enough to read as timber
  function boards(x,z,w,d,h,c,step=.62) {
    box(x,h/2,z,w,h,d,c);
    const line=new T.Color(c).multiplyScalar(.86).getHex();
    for(let k=step;k<h;k+=step){box(x,k,z,w+.03,.035,d+.03,line);}
  }
  function roof(x,h,z,w,d,rise,c,along='z') {
    const ry=along==='z'?0:PI/2;
    part('gable',x,y+h,z,w,rise,d,c,0,ry);
    const cap=new T.Color(c).multiplyScalar(.78).getHex();
    along==='z'?box(x,h+rise,z,.18,.1,d+.1,cap):box(x,h+rise,z,d+.1,.1,.18,cap);
  }
  const lit=[];                                        // panes and lamps: warm after dark
  function glow(x,h,z,w,t,d,geo='box') {
    const g=geo==='box'?new T.BoxGeometry(w,t,d):new T.SphereGeometry(w,8,6),m=local(site,g,new T.MeshBasicMaterial({color:0x31444a,toneMapped:false}));
    m.position.set(x,y+h,z);lit.push(m.material);return m;
  }
  const day=new T.Color(0x35484f),warm=new T.Color(0xffc566),off=new T.Color(0xe9e2cc);
  // Light lying on the ground round a lamp or a fire, draped over it. No real light: each one would cost every material.
  const pools=[];
  function pool(x,z,radius,power=.5,tint=0xffa04a) {
    const g=new T.PlaneGeometry(radius*2,radius*2,14,14).rotateX(-PI/2),p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,at(x+p.getX(i),z+p.getZ(i))+.07);
    const m=local(site,g,new T.ShaderMaterial({uniforms:{power:{value:0},tint:{value:new T.Color(tint)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;uniform float power;uniform vec3 tint;void main(){float f=max(0.,1.-length(q));gl_FragColor=vec4(tint*f*f*power,1.);\n#include <colorspace_fragment>\n}'}));
    m.position.set(x,0,z);m.renderOrder=2;pools.push([m,power]);return m;
  }
  const lamps=(now,flicker=1)=>{const k=now?.lamps??0;for(const [m,p] of pools){m.visible=k>.01;m.material.uniforms.power.value=p*k*flicker;}lit.forEach((m,i)=>m.color.copy(m.bulb?off:day).lerp(warm,k));};
  const wall=(x,z,w,d,h=3)=>{solid(site,x,z,w,d,h);(site.userData.rooms??=[]).push([X+x-w/2,X+x+w/2,Z+z-d/2,Z+z+d/2,y+h]);};
  const post=(x,z,h,c=oak,w=.14)=>part('box',x,at(x,z)+h/2-.1,z,w,h+.2,w,c);
  function fence(points,rails=[.5,.95,1.35],c=oak) {
    for(let i=1;i<points.length;i++) {
      const [a,e]=points[i-1],[u,v]=points[i],l=hypot(u-a,v-e),n=max(1,Math.round(l/2.6));
      for(let k=0;k<n;k++) {
        const x0=a+(u-a)*k/n,z0=e+(v-e)*k/n,x1=a+(u-a)*(k+1)/n,z1=e+(v-e)*(k+1)/n,y0=at(x0,z0),y1=at(x1,z1),s=hypot(x1-x0,z1-z0);
        post(x0,z0,1.5,c);
        for(const h of rails)part('box',(x0+x1)/2,(y0+y1)/2+h,(z0+z1)/2,.05,.13,hypot(s,y1-y0),c,0,atan2(x1-x0,z1-z0),-atan2(y1-y0,s));
        solid(site,(x0+x1)/2,(z0+z1)/2,max(.16,Math.abs(x1-x0)),max(.16,Math.abs(z1-z0)),1.4);
      }
      post(u,v,1.5,c);
    }
  }
  const own=(geometry,material)=>local(site,geometry,material);
  return {...b,site,r,X,Z,y,at,box,part,beam,boards,roof,glow,pool,lamps,lit,wall,post,fence,own,
    group(x,h,z){const g=new T.Group();g.position.set(x,y+h,z);site.add(g);return g;}};
}
const pick=(list,r)=>list[Math.floor(r()*list.length)];
const smoke=(k,x,h,z,size=.5)=>motes(k.site,Array.from({length:16},(_,i)=>[x,k.y+h,z,size,size,i/16]),`
  float u=fract(t*.09+k);p.y+=u*7.;p.x+=u*u*3.4+.25*sin(k*40.+t);scale*=.5+u*3.2;opacity*=smoothstep(0.,.12,u)*(1.-u)*.5;`,'f*f');

// ── the church, door to the road (north) ──
function church(k) {
  const {box,part,roof,glow,wall,beam,r,at}=k,H=4.7;
  box(0,-.3,1,7.2,1.3,12.4,0x9a9484);
  box(0,.35+H/2,1,6.6,H,11.6,white);
  for(let h=.8;h<H;h+=.42)box(0,h+.1,1,6.64,.03,11.64,0xdcd4c2);
  for(const s of [-1,1])for(const z of [-4.8,6.8])box(s*3.3,.35+H/2,z,.24,H,.24,0xfffaf0);
  roof(0,.35+H,1,7.7,12.6,3.5,slate);
  part('gable',0,k.y+.36+H,1,6.62,2.98,11.62+1.06,white);
  for(const s of [-1,1])for(const z of [-1.9,1.1,4.1]) {
    box(s*3.34,2.6,z,.1,2.5,1.25,0xfffaf0);glow(s*3.38,2.5,z,.06,2,.86);
    part('disc',s*3.38,k.y+3.52,z,.43,.07,.43,0xfffaf0,PI/2);
    box(s*3.42,2.5,z,.03,2.1,.06,white);box(s*3.42,2.4,z,.03,.06,.9,white);
    box(s*3.62,2.45,z-.95,.1,2.3,.5,0x3c5a4a);box(s*3.62,2.45,z+.95,.1,2.3,.5,0x3c5a4a);
  }
  // the tower, its louvred belfry and the spire
  const z=-6;
  box(0,4.7,z,3,9.4,3,white);for(let h=.7;h<9.2;h+=.42)box(0,h,z,3.04,.03,3.04,0xdcd4c2);
  box(0,9.45,z,3.5,.22,3.5,0xfffaf0);
  for(const a of [-1,1])for(const c of [-1,1])box(a*1.2,10.75,z+c*1.2,.32,2.5,.32,0xfffaf0);
  box(0,12.05,z,3.3,.24,3.3,0xfffaf0);
  part('spire',0,k.y+12.15,z,3.3,6.6,3.3,slate);
  box(0,19.2,z,.09,1.3,.09,0xd8b04c);box(0,19.4,z,.66,.09,.09,0xd8b04c);
  box(0,1.9,z-1.53,1.7,3,.1,0xfffaf0);box(0,1.75,z-1.58,1.36,2.7,.08,red);box(0,1.75,z-1.63,.05,2.7,.04,dark);
  part('disc',0,k.y+6.6,z-1.52,.55,.08,.55,0xfffaf0,0,0,PI/2);glow(0,6.6,z-1.57,.42,.42,.06);
  for(let i=0;i<4;i++)box(0,.5-i*.2,z-1.8-i*.36,2.6-.0*i,.22,.5,0xb0aa9a);
  const lamp=glow(1.15,2.9,z-1.7,.13,0,0,'ball');lamp.material.bulb=true;
  k.pool(.8,-9,5,.5);for(const s of [-1,1])k.pool(s*5.2,1.2,5,.28);
  wall(0,1,6.8,11.8,8);wall(0,z,3.1,3.1,16);
  const bell=k.group(0,11.8,z),bb=builder(bell);
  bb.part('pole',0,-.62,0,.52,.8,.52,0xc99a3c);bb.part('disc',0,-1.03,0,.6,.08,.6,0xb5872f);bb.part('sphere',0,-1.1,0,.11,.11,.11,iron);bb.box(0,-.1,0,1.9,.12,.12,dark);bb.finish(true);
  // the churchyard: a low wall with a gateway on the road side, and headstones in rows
  const wallRow=(x0,z0,x1,z1)=>{const l=hypot(x1-x0,z1-z0),n=Math.round(l/.8);for(let i=0;i<n;i++){const x=x0+(x1-x0)*(i+.5)/n,w=z0+(z1-z0)*(i+.5)/n,g=at(x,w),t=atan2(x1-x0,z1-z0);
    part('box',x,g+.26,w,.5,.62,.84,pick(stone,r),0,t+.06*r());part('box',x,g+.66,w,.44,.24,.84,pick(stone,r),0,t-.05*r());if(i%3===1)solid(k.site,x,w,Math.abs(x1-x0)>1?2.5:.5,Math.abs(z1-z0)>1?2.5:.5,.8);}};
  wallRow(5.4,-9.6,14.5,-9.6);wallRow(14.5,-9.6,14.5,9.2);wallRow(14.5,9.2,-6.6,9.2);wallRow(-6.6,9.2,-6.6,-9.6);wallRow(-6.6,-9.6,-2.2,-9.6);
  for(let i=0;i<15;i++) {
    const x=6.4+(i%3)*2.6+.3*r(),w=-7+Math.floor(i/3)*3.2+.4*r(),g=at(x,w),c=pick([0xb9b4a6,0x9c9889,0x868679],r),tip=.14*(r()-.5),h=.62+.36*r();
    if(i%5===4){part('box',x,g+.55,w,.13,1.2,.13,c,tip);part('box',x,g+.8,w,.13,.13,.66,c,tip);}
    else {part('box',x,g+h/2-.05,w,.16,h,.62,c,tip);part('disc',x,g+h-.05,w,.31,.16,.31,c,PI/2+tip);}
    part('box',x-.9,g+.02,w,1.5,.09,.72,grass);
    if(i%4===1)for(let j=0;j<7;j++)part('sphere',x-.32+.1*r(),g+.14+.08*r(),w-.24+.08*j,.06,.06,.06,[0xe8c83c,0xd9503c,0xf4f1e6][j%3]);
    solid(k.site,x,w,.2,.62,h);
  }
  k.finish(true);
  return (t,now)=>{k.lamps(now);bell.rotation.x=.07*sin(t*1.7)*(.6+.4*sin(t*.21));};
}

// ── a windpump over a stock tank ──
function pump(k) {
  const {box,part,beam,fence,wall,at}=k,H=10.6;
  for(const a of [-1,1])for(const c of [-1,1]) {
    beam([a*1.5,-.4,c*1.5],[a*.24,H,c*.24],.11,0xb9c0c0);
    box(a*1.5,.02,c*1.5,.4,.3,.4,0x9a9484);
  }
  for(let i=0;i<4;i++) {
    const h=.6+i*2.5,g=h+2.5,w=1.5-1.26*h/H,u=1.5-1.26*g/H;
    for(const s of [-1,1]) {
      beam([-w,h,s*w],[u,g,s*u],.05,0x9aa3a4);beam([w,h,s*w],[-u,g,s*u],.05,0x9aa3a4);
      beam([s*w,h,-w],[s*u,g,u],.05,0x9aa3a4);beam([s*w,h,w],[s*u,g,-u],.05,0x9aa3a4);
      box(0,h,s*w,w*2,.06,.06,0xb9c0c0);box(s*w,h,0,.06,.06,w*2,0xb9c0c0);
    }
  }
  box(0,H-.95,0,1.5,.09,1.5,oak);wall(0,0,2.6,2.6,9);
  part('disc',4.3,k.at(4.3,.4)+.34,.4,1.75,.8,1.75,0x8f999b);part('disc',4.3,k.at(4.3,.4)+.75,.4,1.8,.06,1.8,0xb9c0c0);
  const water=k.own(new T.CircleGeometry(1.64,24).rotateX(-PI/2),new T.MeshLambertMaterial({color:0x5d93a8,emissive:0x12303c}));water.position.set(4.3,k.at(4.3,.4)+.79,.4);
  solid(k.site,4.3,.4,3,3,.78);beam([.2,1.25,0],[3.1,1.15,.3],.09,iron);
  fence([[-9,-8],[-9,9],[4,10]]);fence([[13,3],[13,-6]]);
  for(const [x,z] of [[-6.4,6],[-4.6,7.1]]){part('disc',x,at(x,z)+.62,z,.72,1.3,.72,0xd49a46,PI/2);solid(k.site,x,z,1.3,1.4,1.2);}
  k.finish(true);
  const head=k.group(0,H+.1,0),turn=new T.Group();head.add(turn);
  const vane=builder(head);vane.box(1.5,0,0,2.9,.08,.08,0x9aa3a4);vane.box(3.1,.05,0,1.5,1.05,.05,red);vane.box(3.1,.05,.03,1.1,.2,.02,white);vane.box(-.3,0,0,.8,.4,.4,iron);vane.finish(true);
  const wheel=builder(turn);turn.position.x=-.85;
  for(let i=0;i<18;i++){const a=i*PI/9;wheel.part('box',0,1.55*cos(a),1.55*sin(a),.045,1.35,.4,i%6?0xd6dcda:0xc9473a,0,.0,a);}
  for(let i=0;i<24;i++){const a=i*PI/12;for(const q of [.86,2.2])wheel.part('box',.03,q*cos(a),q*sin(a),.04,.05,q*.275,0x9aa3a4,0,0,a);}
  wheel.finish(true);
  const rod=k.group(0,5,0),rb=builder(rod);rb.box(0,0,0,.05,8.6,.05,0xd6dcda);rb.finish();
  return t=>{turn.rotation.x=t*1.35+.6*sin(t*.31);head.rotation.y=.35*sin(t*.07)+.1*sin(t*.5);rod.position.y=k.y+5+.16*sin(t*2.7);};
}

// ── a siding with cars nobody came back for. The line itself (train.js) runs between them and the platform ──
function siding(k) {
  const {box,part,beam,wall,at,r,roof,boards,glow}=k,X0=-8.3,MAIN=-3;
  const line=z=>at(X0,z)*.5+at(X0-.8,z)*.25+at(X0+.8,z)*.25-k.y;
  for(let z=-31;z<31;z+=.78) {
    if(Math.abs(z)>26 && r()<.4)continue;
    part('box',X0+.1*(r()-.5),k.y+line(z)+.05,z,2.5,.16,.25,pick([0x5b4634,0x6c523c,0x4c3b2d],r),0,.05*(r()-.5));
  }
  for(let i=0;i<150;i++){const z=-30+60*r(),x=X0-1.9+3.8*r();part('rock',x,at(x,z)+.02,z,.1+.12*r(),.09,.12+.1*r(),pick(stone,r),r(),r()*6);}
  for(let z=-30;z<30;z+=3){const a=line(z)+.18,c=line(z+3)+.18;for(const s of [-1,1])beam([X0+s*.72,a,z],[X0+s*.72,c,z+3.04],.08,0x7b5a44,.13);}
  for(const z of [-30.6]){beam([X0-1,.1,z],[X0-1,1.5,z],.24,dark);beam([X0+1,.1,z],[X0+1,1.5,z],.24,dark);box(X0,1.2+line(z),z,2.7,.34,.3,red);}
  function truck(z,g){for(const s of [-1,1]){box(X0+s*.8,g+.52,z,.1,.22,1.9,iron);for(const q of [-.62,.62])part('disc',X0+s*.72,k.y+g+.45,z+q,.4,.11,.4,0x5a4a42,PI/2);}}
  function car(z,l,c,kind) {
    const g=line(z)+.18;truck(z-l/2+1.4,g);truck(z+l/2-1.4,g);
    box(X0,g+.98,z,2.7,.24,l,dark);
    for(const s of [-1,1])box(X0,g+.9,z+s*(l/2+.3),.24,.24,.6,iron);
    if(kind==='flat') {
      for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){part('disc',X0-.95+i*.64+j*.32,k.y+g+1.43+j*.55,z,.31,l-1.2,.31,[0x6a4a34,0x7a563b][i%2],0,0,PI/2);for(const s of [-1,1])part('disc',X0-.95+i*.64+j*.32,k.y+g+1.43+j*.55,z+s*(l/2-.58),.26,.04,.26,0xd8ab70,0,0,PI/2);}
      for(const s of [-1,1])for(const q of [-.36,0,.36])box(X0+s*1.32,g+1.8,z+q*l,.1,1.6,.1,dark);
      wall(X0,z,2.7,l,2.6);return;
    }
    const H=kind==='caboose'?2.3:2.75;
    box(X0,g+1.1+H/2,z,2.7,H,l-(kind==='caboose'?2:0),c);
    const line2=new T.Color(c).multiplyScalar(.8).getHex(),L=l-(kind==='caboose'?2:0);
    for(let q=-L/2+.3;q<L/2;q+=.46)for(const s of [-1,1])box(X0+s*1.36,g+1.1+H/2,z+q,.03,H,.05,line2);
    part('disc',X0,k.y+g+1.1+H-.55,z,1.52,L+.3,1.02,0x828b8a,0,0,PI/2);
    if(kind==='caboose') {
      box(X0,g+4.1,z,1.9,1.2,2,c);box(X0,g+4.75,z,2.2,.14,2.4,0x828b8a);
      for(const s of [-1,1]){glow(X0+s*.97,g+4.2,z,.04,.55,1.4);for(const q of [-1.9,1.9])glow(X0+s*1.38,g+2.5,z+q,.04,.7,.7);
        for(const e of [-1,1]){beam([X0+e*1.25,g+1.1,z+s*(l/2-.1)],[X0+e*1.25,g+3.3,z+s*(l/2-.1)],.07,0xe2b33c);}
        box(X0,g+2,z+s*(l/2-.1),2.5,.07,.07,0xe2b33c);box(X0,g+3.35,z+s*(l/2-.45),2.8,.1,1.1,0x828b8a);}
      part('pole',X0+.7,k.y+g+4.2,z+2.6,.12,1.2,.12,iron);
    } else for(const s of [-1,1]) {                     // doors: one side stands open on the dark
      box(X0+s*1.4,g+1.1+H/2,z+(s>0?1.75:0),.08,H-.3,1.9,line2);if(s>0)box(X0+1.37,g+1.1+H/2,z,.05,H-.35,1.75,0x1c1714);
      for(let q=0;q<4;q++)box(X0+s*1.4,g+1.7+q*.42,z-l/2+.25,.07,.05,.4,iron);
      box(X0+s*1.39,g+2.9,z-l/2+2,.03,.5,1.7,cream);box(X0+s*1.4,g+2.9,z-l/2+2,.03,.16,1.2,c);
    }
    wall(X0,z,2.75,l,4);
  }
  car(-20,10.5,0xb8513a,'box');car(-8.2,10.5,0x5a9280,'box');car(4,10.5,0,'flat');car(19,9,0xc4402f,'caboose');
  // water tower
  const wx=6.5,wz=-14,wy=at(wx,wz)-k.y;
  for(const a of [-1,1])for(const c of [-1,1])beam([wx+a*1.9,wy-.4,wz+c*1.9],[wx+a*1.5,wy+6.6,wz+c*1.5],.3,dark);
  for(const s of [-1,1]){beam([wx-1.9,wy+.4,wz+s*1.85],[wx+1.55,wy+6,wz+s*1.55],.12,oak);beam([wx+1.9,wy+.4,wz+s*1.85],[wx-1.55,wy+6,wz+s*1.55],.12,oak);beam([wx+s*1.85,wy+.4,wz-1.9],[wx+s*1.55,wy+6,wz+1.55],.12,oak);}
  box(wx,wy+6.7,wz,4.6,.3,4.6,dark);part('disc',wx,k.y+wy+8.7,wz,2.25,3.8,2.25,0xb87a4e);
  for(const h of [7.2,8.3,9.4,10.3])part('disc',wx,k.y+wy+h,wz,2.29,.1,2.29,iron);
  for(let i=0;i<22;i++){const a=i*PI/11;part('box',wx+2.25*cos(a),k.y+wy+8.7,wz+2.25*sin(a),.05,3.8,.05,0x94603c);}
  part('cone',wx,k.y+wy+10.6,wz,2.6,1.7,2.6,0x7d6656);part('sphere',wx,k.y+wy+12.3,wz,.2,.2,.2,iron);
  beam([wx-1.6,wy+7,wz],[MAIN+1.4,wy+5.3,wz],.24,iron);wall(wx,wz,3.6,3.6,6);
  // platform, shelter and name board
  const px=2.6,pz=6;box(px,.42,pz,3.4,.9,15,0x9b7a58);for(let q=-7;q<7.4;q+=.5)box(px,.89,pz+q,3.42,.03,.06,0x6f5238);
  for(const s of [-1,1])box(px+s*1.66,.88,pz,.1,.1,15,cream);
  boards(px+1.1,pz-2,.16,6,3.6,0x7ea08a);for(const s of [-1,1]){boards(px+.2,pz-2+s*3,1.9,.16,3.6,0x7ea08a);}
  roof(px+.1,3.55,pz-2,3.4,7,1,slate);box(px+.7,1.45,pz-2,.5,.1,4.6,honey);
  for(const s of [-1,1])box(px,2.2,pz+4.4+s*1.6,.14,2.7,.14,white);box(px,3.1,pz+4.4,.12,.75,3.5,white);box(px-.07,3.1,pz+4.4,.04,.55,3.3,0x2f4f48);box(px+.07,3.1,pz+4.4,.04,.55,3.3,0x2f4f48);
  const lamp=glow(px-1,3.3,pz-2,.15,0,0,'ball');lamp.material.bulb=true;
  k.pool(px-1.5,pz-2,5.5,.4);
  solid(k.site,px,pz,3.4,15,.9);wall(px+.4,pz-2,1.9,6.2,4);
  const arm=k.group(X0-3.2,6.4+line(25),25);
  box(X0-3.2,3.2+line(25),25,.2,7,.2,white);wall(X0-3.2,25,.3,.3,7);
  const ab=builder(arm);ab.box(0,0,.95,.08,.32,1.9,red);ab.box(.0,0,1.5,.09,.32,.22,white);ab.finish(true);arm.rotation.x=.72;
  k.finish(true);
  return (t,now)=>{k.lamps(now);arm.rotation.x=.72+.012*sin(t*2.1);};
}

// ── the mine: a headframe over a capped shaft ──
function mine(k) {
  const {box,part,beam,wall,at,r,roof,fence,glow}=k;
  for(const s of [-1,1]) {
    beam([s*1.7,-.4,-1.6],[s*1.05,11.6,-.4],.36,dark);beam([s*1.7,-.4,1.6],[s*1.05,11.6,.4],.36,dark);
    beam([s*2.3,-.6,8.6],[s*1.05,11.2,.5],.36,dark);
    for(const h of [2.4,5.2,8]){const q=1-h/11.6;beam([s*(1.05+.65*q),h,-(.4+1.2*q)],[s*(1.05+.65*q),h,.4+1.2*q],.2,oak);}
    beam([s*1.65,.6,-1.5],[s*1.3,5.2,1],.12,oak);beam([s*1.4,5.2,-1.1],[s*1.1,9.6,.6],.12,oak);
  }
  for(const h of [2.4,5.2,8,11.4]){const q=1-h/11.6,w=1.05+.65*q;for(const c of [-1,1])beam([-w,h,c*(.4+1.2*q)],[w,h,c*(.4+1.2*q)],.2,oak);}
  for(const h of [3.5,7]){const q=h/11.6;beam([-2.3+1.25*q,h-.6,8.6-8.1*q],[2.3-1.25*q,h-.6,8.6-8.1*q],.2,oak);}
  box(0,11.9,0,3,.2,2.2,oak);roof(0,13.7,0,3.4,2.8,.9,rust);for(const a of [-1,1])for(const c of [-1,1])box(a*1.35,12.8,c*1.0,.12,1.9,.12,dark);
  box(0,.1,0,3,.5,3,0x3b2e24);for(let i=-3;i<4;i++)box(i*.42,.38,0,.38,.1,3.1,i%2?oak:honey);
  wall(0,0,3.8,3.8,11);for(const s of [-1,1])wall(s*2.3,8.4,.6,.6,3);
  // winding house, its iron sheets gone to rust
  box(-.2,1.7,12.6,6.4,3.5,5,rust);for(let q=-3;q<3.2;q+=.4)for(const s of [-1,1])box(-.2+q,1.7,12.6+s*2.52,.08,3.5,.05,q%.8?0x94492a:0xcb7446);
  roof(-.2,3.4,12.6,5.7,7,1.5,0x8f5a40,'x');box(-.2,1.35,10.06,1.5,2.5,.1,0x1c1714);glow(2,2.1,10.06,.9,.8,.06);
  part('pole',2.4,k.y+4.9,13.6,.24,3.2,.24,iron);wall(-.2,12.6,6.5,5.1,4.5);
  // a short tramway, a cart on it, and the spoil it tipped
  for(let i=0;i<20;i++){const x=2.6+i*.62;part('box',x,at(x,-3)+.05,-3,.16,.1,1.2,dark);}
  for(let i=0;i<6;i++){const x=2.6+i*2.1;for(const s of [-1,1])beam([x,at(x,-3)-k.y+.15,-3+s*.4],[x+2.12,at(x+2.1,-3)-k.y+.15,-3+s*.4],.06,0x7b5a44);}
  const cx=8.6,cy=at(cx,-3)-k.y;box(cx,cy+.85,-3,1.6,.8,1.06,0x6b6f6c);box(cx,cy+1.25,-3,1.72,.09,1.18,iron);
  for(const a of [-1,1])for(const s of [-1,1])part('disc',cx+a*.5,k.y+cy+.33,-3+s*.42,.22,.08,.22,iron,PI/2);
  for(let i=0;i<14;i++)part('rock',cx-.6+1.2*r(),k.y+cy+1.3,-3.35+.7*r(),.18,.15,.18,pick([0x9a8f86,0x6f6a68,0xb98d4a],r),r(),r()*6);
  solid(k.site,cx,-3,1.6,1.1,1.3);
  for(let i=0;i<150;i++){const a=r()*6.3,q=Math.sqrt(r()),x=17+4.4*q*cos(a),z=-3+3.8*q*sin(a);part('rock',x,at(x,z)+2.1*(1-q)*(1-q*.3),z,.55+.5*r(),.4+.3*r(),.5+.4*r(),pick([0x8d867e,0x767069,0xa39a8c,0xa8834f],r),r(),r()*6);}
  solid(k.site,17,-3,7.4,6.4,.7);solid(k.site,17,-3,4.4,3.8,1.6);
  fence([[-5,-6],[-5,4]],[.55,1.15]);box(-5.1,1.5,-1,.06,.9,1.7,0xe8c24a);box(-5.14,1.5,-1,.03,.16,1.2,dark);box(-5.14,1.75,-1,.03,.12,.8,dark);
  k.finish(true);
  const wheel=k.group(0,12.75,0),wb=builder(wheel);
  for(let i=0;i<16;i++){const a=i*PI/8;wb.part('box',0,.82*cos(a),.82*sin(a),.12,.1,.34,iron,0,0,a);if(i%2)wb.part('box',0,.42*cos(a),.42*sin(a),.05,.8,.05,0x6b6f6c,0,0,a);}wb.finish(true);
  return (t,now)=>{k.lamps(now);wheel.rotation.x=.25*sin(t*.4);};
}

// ── a camp under a big oak, with a swing and a fire ──
function camp(k) {
  const {box,part,beam,wall,at,r,glow}=k,bark=0x6b5440;
  // The oak itself grows with the other trees (scenery.js); this is the bough the swing hangs from.
  beam([.2,5.2,0],[4.9,6.2,.4],.3,bark);wall(0,0,1.2,1.2,5);
  function tent(x,z,c,ry) {
    const g=at(x,z)-k.y,f=(a,b)=>[x+a*cos(ry)+b*sin(ry),z-a*sin(ry)+b*cos(ry)];
    part('gable',x,k.y+g-.02,z,3,2.15,4,c,0,ry);const [u,v]=f(0,2.02);part('gable',u,k.y+g,v,1.3,1.6,.06,0x33261d,0,ry);
    for(const s of [-1,1])for(const e of [-1.9,1.9]){const [a,b]=f(s*2.3,e),[m,n]=f(s*1.1,e);part('box',a,at(a,b)+.1,b,.07,.36,.07,oak);beam([m,g+.6,n],[a,at(a,b)-k.y+.2,b],.02,cream);}
    solid(k.site,x,z,2.9,3.2,1.9);
  }
  tent(-8.2,3.2,0xe9d9b0,1.35);tent(-6.8,-4.6,0xd9783a,.7);
  const fx=-2.4,fz=6.6,fy=at(fx,fz)-k.y;
  for(let i=0;i<11;i++){const a=i*PI/5.5;part('rock',fx+.78*cos(a),k.y+fy+.07,fz+.78*sin(a),.2,.17,.2,pick(stone,r),r(),a);}
  for(let i=0;i<5;i++){const a=i*1.26;beam([fx+.5*cos(a),fy+.08,fz+.5*sin(a)],[fx-.06*cos(a),fy+.55,fz-.06*sin(a)],.11,i%2?dark:0x2b211c);}
  for(const [x,z,ry] of [[-2.3,9.2,.1],[.6,7,1.4]]){part('disc',x,at(x,z)+.25,z,.27,2.2,.27,oak,0,ry,PI/2);solid(k.site,x,z,ry>1?2:.6,ry>1?.6:2.2,.5);}
  solid(k.site,fx,fz,1.3,1.3,.5);
  k.pool(fx,fz,9,.95,0xff7a2a);k.pool(-4.5,-.4,6,.25);
  // a kettle on a stand, a crate, a guitar left against it
  beam([fx-.9,fy,fz],[fx,fy+1.5,fz],.04,iron);beam([fx+.9,fy,fz],[fx,fy+1.5,fz],.04,iron);part('sphere',fx,k.y+fy+.92,fz,.2,.19,.2,0x2f3436);beam([fx,fy+1.05,fz],[fx,fy+1.5,fz],.02,iron);
  const gx=-5.4,gz=.4,gy=at(gx,gz)-k.y;box(gx,gy+.28,gz,.9,.56,.62,honey);part('disc',gx+.62,k.y+gy+.3,gz,.25,.1,.25,0xc07a34,PI/2-.25);part('disc',gx+.55,k.y+gy+.64,gz,.18,.1,.18,0xc07a34,PI/2-.25);beam([gx+.52,gy+.7,gz],[gx+.32,gy+1.35,gz],.05,dark);
  // strings of lamps from the oak to two poles
  const poles=[[-10.5,-1],[1.8,11.5]].map(([x,z])=>[x,at(x,z)-k.y+3.1,z]);
  for(const p of poles){beam([p[0],p[1]-3.3,p[2]],p,.12,oak);solid(k.site,p[0],p[2],.2,.2,3);}
  for(const p of poles){let was=[0,4.4,0];for(let i=1;i<=9;i++){const u=i/9,q=[p[0]*u,4.4+(p[1]-4.4)*u-1.1*sin(PI*u),p[2]*u];beam(was,q,.018,dark);if(i<9){const g=glow(q[0],q[1]-.12,q[2],.085,0,0,'ball');g.material.bulb=true;}was=q;}}
  k.finish(true);
  const swing=k.group(3.9,5.95,.3),sb=builder(swing);for(const s of [-1,1])sb.box(0,-2.35,s*.36,.035,4.7,.035,0xd8c08a);sb.box(0,-4.7,0,.3,.06,.95,honey);sb.finish(true);
  const flames=[0,1,2].map(i=>{const m=k.own(new T.ConeGeometry(.3-.07*i,1.1-.22*i,7).translate(0,.5,0),new T.MeshBasicMaterial({color:[0xff7a1c,0xffb02e,0xfff0a0][i],transparent:true,opacity:.9,depthWrite:false}));m.position.set(fx,k.y+fy+.1,fz);return m;});
  const plume=smoke(k,fx,.9+fy,fz,.42);
  return (t,now)=>{
    k.lamps(now,.88+.08*sin(t*9.3)+.06*sin(t*15.1));const fire=.45+.55*(now?.lamps??0);
    flames.forEach((m,i)=>{m.scale.set(fire*(1+.12*sin(t*11+i*2)),fire*(1+.22*sin(t*8.3+i)+.12*sin(t*17+i*3)),fire*(1+.12*sin(t*9.1+i)));m.rotation.y=t*(1+i);});
    plume(t,.7,now?.lamps>.5?0x5a5c66:0xc9c9c6);swing.rotation.z=.16*sin(t*1.42)*(.55+.45*sin(t*.13));
  };
}

// ── the boathouse, open to the lake (east) ──
function boathouse(k) {
  const {box,part,beam,wall,at,r,roof,boards,glow}=k,W=-1-k.y;                    // the water
  const f=max(.55,W+1.1);
  for(const x of [-3.6,0,3.6])for(const s of [-1,1])beam([x,-2.6,s*2.6],[x,f,s*2.6],.3,dark);
  box(0,f,0,8.2,.2,5.9,0x9b7a58);
  for(const s of [-1,1])boards2(0,s*2.8,8,.16);
  function boards2(x,z,w,d){box(x,f+1.5,z,w,3,d,red);for(let q=-w/2+.2;q<w/2;q+=.4)box(x+q,f+1.5,z,.05,3,d+.05,0x8f2c21);}
  box(-4,f+1.5,0,.16,3,5.6,red);for(let q=-2.6;q<2.8;q+=.4)box(-4,f+1.5,q,.21,3,.05,0x8f2c21);
  part('gable',0,k.y+f+3,0,5.72,2.04,7.98,red,0,PI/2);roof(0,f+2.96,0,6.6,9,2.35,slate,'x');
  for(const s of [-1,1]){box(-4.02,f+1.5,s*2.8,.3,3.05,.2,white);box(4,f+1.5,s*2.8,.24,3.05,.24,white);glow(1.2,f+1.7,s*2.9,1,.9,.05);box(1.2,f+1.7,s*2.93,1.2,.08,.05,white);box(1.2,f+1.7,s*2.93,.08,1.1,.05,white);for(const e of [-1,1])box(1.2,f+1.7+e*.52,s*2.92,1.24,.1,.06,white);}
  box(-4.1,f+1.15,-.9,.08,2.2,1.1,white);box(-4.15,f+1.15,-.9,.05,2,.9,0x3c5a4a);
  box(4,f+2.86,0,.2,.34,5.7,white);
  for(let i=0;i<3;i++)box(-4.6-i*.4,f-.12-i*.22,-.9,.5,.2,1.5,0x9b7a58);
  wall(0,0,8.2,5.9,5);
  // the jetty
  for(let q=4.2;q<17;q+=.36)box(q,f-.06+.02*sin(q*7),0,.32,.09,2,q%.72<.36?0xa98660:0x93714d);
  for(let q=5;q<17.5;q+=3)for(const s of [-1,1])beam([q,-4.5,s*1.05],[q,f+.55,s*1.05],.2,dark);
  wall(10.7,0,13,2.1,2.4);                                // nobody swims through it
  part('box',16.4,k.y+f+1.35,.95,.12,2.8,.12,dark);box(16.4,f+2.65,.7,.08,.08,.6,dark);
  const lamp=glow(16.4,f+2.35,.45,.17,0,0,'ball');lamp.material.bulb=true;
  function hull(b,c,trim) {                               // facing +x, waterline at 0
    for(let i=0;i<9;i++){const u=(i-4)/4,w=.62*(1-.72*Math.abs(u)**2.2),x=u*1.75;
      for(const s of [-1,1]){b.box(x,.14,s*w,.46,.42,.07,c,0,s*u*Math.abs(u)*.55);b.box(x,.37,s*(w+.02),.47,.07,.11,trim,0,s*u*Math.abs(u)*.55);}
      b.box(x,-.05,0,.46,.08,w*2,c);}
    for(const x of [-.8,.15,1])b.box(x,.24,0,.24,.05,1.05,honey);
    for(const s of [-1,1])b.box(.1,.42,s*.3,2.4,.045,.05,0xd8b27a);
  }
  const boats=[[8.2,2.3,0x3f7f93,.1],[11.8,-2.3,0xe0b13c,3.0]].map(([x,z,c,ry])=>{const g=k.group(x,W+.06,z),b=builder(g);g.rotation.y=ry;hull(b,c,white);b.finish(true);return g;});
  const up=k.group(-3,at(-3,6.6)-k.y+.55,6.6),ub=builder(up);hull(ub,0x7a9b57,white);ub.finish(true);up.rotation.set(PI,.5,0);solid(k.site,-3,6.6,3.2,1.8,.7);
  for(let i=0;i<4;i++)part('sphere',-1+i*.7,k.y+f+1.2+.2*(i%2),-2.98,.2,.24,.16,[red,white,0xe0b13c,red][i]);
  k.finish(true);
  return (t,now)=>{k.lamps(now);boats.forEach((g,i)=>{g.position.y=k.y+W+.06+.05*sin(t*1.1+i*2);g.rotation.x=.045*sin(t*.9+i);g.rotation.z=.03*sin(t*1.3+i);});};
}

// ── a sheepfold and the shepherd's hut ──
function fold(k) {
  const {box,part,beam,wall,at,r,glow}=k,R=6.4;
  function row(x0,z0,x1,z1){const l=hypot(x1-x0,z1-z0),n=Math.round(l/.7),t=atan2(x1-x0,z1-z0);for(let i=0;i<n;i++){const x=x0+(x1-x0)*(i+.5)/n,z=z0+(z1-z0)*(i+.5)/n,g=at(x,z);
    for(let j=0;j<3;j++)part('box',x+.05*(r()-.5),g+.18+j*.34,z+.05*(r()-.5),.66-.1*j,.36,.74,pick(stone,r),0,t+.1*(r()-.5));part('rock',x,g+1.16,z,.28,.16,.36,pick(stone,r),0,r()*6);}
    solid(k.site,(x0+x1)/2,(z0+z1)/2,max(.6,Math.abs(x1-x0)),max(.6,Math.abs(z1-z0)),1.2);}
  row(-R,-R,R,-R);row(-R,-R,-R,R);row(R,-R,R,R);row(-R,R,-1.7,R);row(1.7,R,R,R);
  {const g=at(1.7,R)-k.y;for(const h of [.3,.7,1.1])box(2.9*.0+1.75,g+h,R+1.5,.07,.12,2.9,honey);box(1.75,g+.7,R+.1,.12,1.4,.12,oak);box(1.75,g+.7,R+2.9,.1,1.1,.1,oak);beam([1.75,g+.3,R+.2],[1.75,g+1.1,R+2.8],.08,honey);}
  box(-3.5,.3,-4.6,3.4,.1,.6,oak);for(const s of [-1,1]){box(-3.5,.46,-4.6+s*.32,3.4,.34,.07,honey);box(-3.5+s*1.4,.12,-4.6,.1,.5,.8,dark);}
  for(let i=0;i<30;i++)part('box',-3.5+3*(r()-.5),k.y+.52+.1*r(),-4.6+.4*(r()-.5),.5,.03,.03,0xd9b754,r()*.4,r()*6);
  // the hut on its iron wheels
  const hx=12.5,hz=-1.5,g=at(hx,hz)-k.y,c=0x4f7c6e;
  for(const s of [-1,1])for(const q of [-1.5,1.5]){part('disc',hx+s*1.12,k.y+g+.42,hz+q,.44,.1,.44,iron,PI/2);part('disc',hx+s*1.18,k.y+g+.42,hz+q,.32,.06,.32,0x7b5a44,PI/2);}
  box(hx,g+.82,hz,2.2,.16,4.6,dark);box(hx,g+2,hz,2.3,2.3,4.6,c);for(let q=-2.2;q<2.3;q+=.3)box(hx,g+2,hz+q,2.34,2.3,.04,0x416a5d);
  part('disc',hx,k.y+g+3.02,hz,1.3,4.8,.62,0x8f999b,0,0,PI/2);
  box(hx,g+1.95,hz+2.33,.95,1.95,.06,cream);box(hx,g+1.4,hz+2.37,.8,.05,.03,oak);glow(hx,g+2.5,hz+2.37,.5,.45,.03);
  for(let i=0;i<3;i++)box(hx,g+.65-i*.24,hz+2.6+i*.3,.95,.08,.34,honey);
  for(const s of [-1,1]){glow(hx+s*1.17,g+2.2,hz-.4,.04,.66,.8);for(const e of [-1,1]){box(hx+s*1.18,g+2.2+e*.37,hz-.4,.06,.07,.94,cream);box(hx+s*1.18,g+2.2,hz-.4+e*.44,.06,.8,.07,cream);}}
  part('pole',hx+.6,k.y+g+4.2,hz-1.5,.1,1.3,.1,iron);part('disc',hx+.6,k.y+g+4.9,hz-1.5,.18,.05,.18,iron);
  beam([hx+.4,g+.8,hz-2.3],[hx,g+.2,hz-4],.09,iron);beam([hx-.4,g+.8,hz-2.3],[hx,g+.2,hz-4],.09,iron);
  for(let i=0;i<9;i++)part('disc',hx-1.9,at(hx-1.9,hz-1)+.16+.27*Math.floor(i/3),hz-1.7+(i%3)*.32+.16*(Math.floor(i/3)%2),.15,.8,.15,i%2?0xa87648:oak,PI/2);
  k.pool(hx,hz+4,4,.4);
  wall(hx,hz,2.5,4.8,3.6);
  k.finish(true);
  const plume=smoke(k,hx+.6,g+4.9,hz-1.5,.26);
  return (t,now)=>{k.lamps(now);plume(t,.75,now?.lamps>.5?0x5a5c66:0xd6d6d2);};
}

const build={church,pump,siding,mine,camp,boathouse,fold};
const flocks={pump:['cow',7,[-3,17]],fold:['sheep',17,[-6,17]]};

export function outposts(scene,random) {
  const sites=new Map(),rooms=[];let now,last=0;
  function update(x,z,t) {
    const dt=max(0,min(.1,t-last));last=t;
    for(const name in build) {
      const [u,v]=places[name],d=hypot(u-x,v-z);let site=sites.get(name);
      if(!site && d<REACH) {
        const group=new T.Group();group.name=name;group.position.set(u,0,v);
        const animate=build[name](tools(group,random(511)));scene.add(group);
        const f=flocks[name],stock=f?herdOf(scene,f[0],[u+f[2][0],v+f[2][1]],f[1],random(77)):null;
        sites.set(name,site={group,animate,stock});rooms.push(...group.userData.rooms??[]);
      }
      if(!site)continue;
      if(d>REACH+40) {
        release(site.group);scene.remove(site.group);site.stock?.dispose();
        site.group.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
        for(const res of site.group.userData.owned??[])res.dispose();
        for(const w of site.group.userData.rooms??[])rooms.splice(rooms.indexOf(w),1);
        sites.delete(name);continue;
      }
      if(d<420)site.animate(t,now,x,z);else if(site.lit!==now?.lamps){site.animate(t,now,x,z);site.lit=now?.lamps;}
      site.stock?.update(x,z,dt,t);
    }
  }
  return {sites,rooms,update,time(palette){now=palette;}};
}
