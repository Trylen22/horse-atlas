// The Valley Line: a steam train that goes round the lake twice a day, by the game's clock, and stops at the Siding and
// at the boathouse. The line is laid here, and the ground is cut and filled under it (valley.js `line`), so everything
// that asks for the height of the ground gets the bank it runs on. The train is one number, how far round it is; every
// car finds its own place on the curve from that. Out of sight it is only the number.
// It gives way to anything alive, nothing can get inside it, and he can ride on the flatcar.
import * as T from 'three';
import {line,trails,places,ground,bank,walkable,nearby,solid,release} from './valley.js';
import {hourLength} from './daynight.js';
import {story2} from './story.js';
import {saveStory} from './world.js';
import {race} from './race.js';

const {sin,cos,atan2,hypot,min,max,abs,sqrt,PI,floor,round,random,exp}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>atan2(sin(a),cos(a)),mix=(a,b,k)=>a+(b-a)*k;

// ───────── the line ─────────
// A closed curve through (well, near: it is a B-spline) these stakes, and the height of the bed every 24 m or so, worked
// out once so that it climbs no more than 1 in 24, meets the trails near the level and is flat through the Siding.
const STAKES=[[1052,-790],[1052,-840],[1052,-890],[1052,-950],[1038,-1040],[1042,-1130],[1050,-1250],[1052,-1383],[1022,-1504],[985,-1641],[858,-1716],[698,-1704],[559,-1668],[419,-1675],[284,-1669],[170,-1602],[31,-1556],[-119,-1530],[-273,-1559],[-431,-1523],[-546,-1423],[-600,-1295],[-607,-1169],[-571,-1044],[-486,-944],[-371,-880],[-240,-850],[-111,-807],[21,-794],[151,-792],[283,-770],[417,-844],[560,-852],[693,-794],[822,-729],[914,-666],[1016,-665],[1065,-730]];
const LEVELS=[17,18,18.8,19,19.2,19,18.5,18.7,19.2,19.4,18.8,17.8,16.8,15.7,15,15.6,16.6,17.6,18.5,18.7,17.8,16.8,15.9,16.1,17.1,18.1,19.1,20.1,21.1,21.9,21.8,20.9,19.9,18.9,17.9,16.9,15.9,14.9,13.9,12.9,12.2,12.1,12.5,13,13.2,12.9,12.5,12.5,12.9,13.1,12.8,12.4,12.7,13.6,14.6,15.6,16.7,17.7,18.7,19.6,20.2,20.1,19.3,18.3,17.3,16.3,15.3,14.3,13.3,12.3,11.3,10.3,9.3,8.3,7.3,6.3,6.1,6.5,6.8,6.3,5.3,4.7,4.9,5.8,6.8,7.8,8.8,9.8,10.8,11.8,12.8,13.8,14.8,15.8,16.8,17.8,18.8,19.6,19.1,18.1,17.1,16.1,15.1,14.1,13.1,12.1,11.1,10.1,9.1,8.1,7.1,6.1,5.2,4.8,5,5.8,6.8,7.8,8.8,9.8,10.8,11.8,12.8,13.8,14.9,15.9,16.9,17.9,18.9,19.9,20.7,20.5,19.5,18.5,17.5,16.7,16.5,16.8,17.3,17.9,18.5,19.4,20.4,21,20.8,19.8,18.8,17.8,16.8,15.8,14.8,13.8,12.8,11.8,10.8,9.8,8.7,7.7,6.8,6.7,7,7.1,7,7.3,8.1,9.1,10.1,11.1,12.1,13.1,14.1,15.1,16.1,17.1,18.1,19.1,19.8,19.4,18.5,17.4,16.4,15.4,14.4,13.4,12.4,11.4,10.4,9.5,10.1,11.1,12.1,13.1,14.1,15.2,16.2];
const STEP=2,GAUGE=.72,RAIL=.22,HALF=3.4,REACH=22;            // metres: between nodes; rail from the middle; rail top above the bed; half the level bed; how far from the rails the ground is touched
let N=0,LEN=0,DS=STEP;
const X=[],Z=[],Y=[],RAW=[],WIDE=[],SIDE=[],OPEN=[],END=[],FILL=[];
{
  const m=STAKES.length,pts=[],D=[0],U=60;
  for(let i=0;i<m;i++)for(let k=0;k<U;k++) {
    const u=k/U,b=[(1-u)**3/6,(3*u**3-6*u*u+4)/6,(-3*u**3+3*u*u+3*u+1)/6,u**3/6];let x=0,z=0;
    b.forEach((w,j)=>{const p=STAKES[(i+j-1+m)%m];x+=w*p[0];z+=w*p[1];});pts.push([x,z]);
  }
  pts.push(pts[0]);
  for(let i=1;i<pts.length;i++)D.push(D[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  LEN=D.at(-1);N=round(LEN/STEP);DS=LEN/N;
  const L=LEVELS.length;
  for(let i=0,k=1;i<N;i++) {
    const d=i*DS;while(D[k]<d)k++;
    const t=(d-D[k-1])/(D[k]-D[k-1]);X.push(mix(pts[k-1][0],pts[k][0],t));Z.push(mix(pts[k-1][1],pts[k][1],t));
    const q=i/N*L,j=floor(q),u=q-j,[a,b,c,e]=[-1,0,1,2].map(o=>LEVELS[(j+o+L)%L]);
    Y.push(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-e)*u*u+(3*b-a-3*c+e)*u**3));
  }
}
const at=i=>((i%N)+N)%N;                                       // node, any whole number
const go=p=>((p%LEN)+LEN)%LEN;                                 // metres round
// Where the trails cross it.
export const crossings=[];
for(const path of trails.slice(0,12))for(let j=1;j<path.length;j++) {
  const [ax,az]=path[j-1],[bx,bz]=path[j],ux=bx-ax,uz=bz-az;
  if(max(ax,bx)<-640 || min(ax,bx)>1100 || max(az,bz)<-1750 || min(az,bz)>-630)continue;
  for(let i=0;i<N;i+=4) {
    const k=at(i+4),vx=X[k]-X[i],vz=Z[k]-Z[i],det=ux*vz-uz*vx;if(abs(det)<1e-9)continue;
    const t=((X[i]-ax)*vz-(Z[i]-az)*vx)/det,w=((X[i]-ax)*uz-(Z[i]-az)*ux)/det;
    if(t>=0 && t<1 && w>=0 && w<1)crossings.push({i:at(i+round(4*w)),p:(i+4*w)*DS,x:ax+ux*t,z:az+uz*t,yaw:atan2(-uz,ux)});
  }
}
{
  for(let i=0;i<N;i++) {
    RAW[i]=ground(X[i],Z[i]);FILL[i]=Y[i]-RAW[i];
    const yardly=clamp((58-hypot(max(0,abs(Z[i]+858)-0),0))/12,0,1)*(X[i]>1040?1:0);
    WIDE[i]=mix(HALF,8.2,yardly*yardly*(3-2*yardly));
    const c=min(...crossings.map(q=>{const d=abs(q.i-i);return min(d,N-d)*DS;}));
    SIDE[i]=mix(.3,.56,clamp((c-10)/16,0,1));
    OPEN[i]=c>18 && (FILL[i]>3.3 || bank(X[i],Z[i])<2)?1:0;
  }
  // No bridge shorter than 16 m, and no bank shorter than that between two of them.
  for(const want of [0,1])for(let i=0;i<N;i++)if(OPEN[i]===want && OPEN[at(i-1)]!==want){let n=0;while(OPEN[at(i+n)]===want && n<N)n++;if(n*DS<16)for(let k=0;k<n;k++)OPEN[at(i+k)]=1-want;}
  for(let i=0;i<N;i++){END[i]=0;if(OPEN[i]){let a=0,b=0;while(OPEN[at(i-a)])a++;while(OPEN[at(i+b)])b++;END[i]=min(a,b)*DS;}}
}
// The nodes within reach of each 16 m square, so that asking costs nothing away from the line.
const C=16,GX=-700,GZ=-1790,GW=118,GH=76,cells=new Array(GW*GH).fill(null);
for(let i=0;i<N;i++) {
  const a=floor((X[i]-GX)/C),b=floor((Z[i]-GZ)/C);
  for(let u=a-2;u<=a+2;u++)for(let v=b-2;v<=b+2;v++) {
    const dx=max(0,GX+u*C-X[i],X[i]-GX-u*C-C),dz=max(0,GZ+v*C-Z[i],Z[i]-GZ-v*C-C);
    if(dx*dx+dz*dz<REACH*REACH && u>=0 && v>=0 && u<GW && v<GH)(cells[u+v*GW]??=[]).push(i);
  }
}
const F={d:0,s:0,i:0};                                          // the last answer: metres off, nodes along, nearest node
function find(x,z) {
  const u=floor((x-GX)/C),v=floor((z-GZ)/C);if(u<0 || v<0 || u>=GW || v>=GH)return false;
  const list=cells[u+v*GW];if(!list)return false;
  let best=1e9,n=0;
  for(let k=0;k<list.length;k++){const i=list[k],dx=X[i]-x,dz=Z[i]-z,d=dx*dx+dz*dz;if(d<best){best=d;n=i;}}
  if(best>REACH*REACH)return false;
  F.i=n;F.s=n;F.d=best;
  for(let q=-1;q<1;q++) {
    const a=at(n+q),b=at(n+q+1),dx=X[b]-X[a],dz=Z[b]-Z[a],t=((x-X[a])*dx+(z-Z[a])*dz)/(dx*dx+dz*dz);
    if(t<0 || t>1)continue;
    const d=(x-X[a]-t*dx)**2+(z-Z[a]-t*dz)**2;if(d<=F.d){F.d=d;F.s=n+q+t;}
  }
  F.d=sqrt(F.d);return true;
}
line.near=(x,z)=>find(x,z)?F.d:99;
line.worn=(x,z)=>find(x,z) && !OPEN[F.i]?F.d:99;
line.bed=(x,z,y)=>{
  if(!find(x,z))return y;
  const a=at(floor(F.s)),b=at(a+1),t=F.s-floor(F.s),h=Y[a]+(Y[b]-Y[a])*t,wide=WIDE[a]+(WIDE[b]-WIDE[a])*t,d=max(0,F.d-wide)*(SIDE[a]+(SIDE[b]-SIDE[a])*t);
  if(OPEN[F.i])return max(y,h-d-3*END[F.i]);                     // a bridge: the bank stops short, at a timber wall
  return y<h-d?h-d:y>h+d?h+d:y;
};
const place=(p,o)=>{const q=go(p)/DS,i=floor(q)%N,k=at(i+1),t=q-floor(q);o.x=X[i]+(X[k]-X[i])*t;o.y=Y[i]+(Y[k]-Y[i])*t;o.z=Z[i]+(Z[k]-Z[i])*t;return o;};
line.draw=(g,px,pz)=>{                                           // on the valley map: a black line with ties across it
  g.strokeStyle='#2b2622';g.lineWidth=1.3;g.beginPath();for(let i=0;i<N;i+=6)g[i?'lineTo':'moveTo'](px(X[i]),pz(Z[i]));g.closePath();g.stroke();
  g.lineWidth=3.4;g.setLineDash([.9,3.4]);g.stroke();g.setLineDash([]);
};

// ───────── building in one piece: boxes and rounds, joined, coloured by corner ─────────
const unit={box:new T.BoxGeometry().toNonIndexed(),round:new T.CylinderGeometry(1,1,1,16).toNonIndexed(),flare:new T.CylinderGeometry(1,.62,1,16).toNonIndexed(),ball:new T.SphereGeometry(1,14,9).toNonIndexed(),pole:new T.CylinderGeometry(1,1,1,7).toNonIndexed()};
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),UP=new T.Vector3(0,1,0),NM=new T.Matrix3();
function kit() {
  const P=[],W=[],K=[],c=new T.Color();
  function add(kind,tint) {
    const g=unit[kind],p=g.attributes.position,n=g.attributes.normal;c.set(tint);NM.getNormalMatrix(M);
    for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i).applyMatrix4(M);P.push(V.x,V.y,V.z);V.fromBufferAttribute(n,i).applyMatrix3(NM).normalize();W.push(V.x,V.y,V.z);K.push(c.r,c.g,c.b);}
  }
  const part=(kind,x,y,z,w,h,d,tint,rz=0,ry=0,rx=0)=>{M.compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),S.set(w,h,d));add(kind,tint);};
  return {part,box:(...a)=>part('box',...a),
    along:(x,y,z,r,l,tint,kind='round')=>part(kind,x,y,z,r,l,r,tint,PI/2),        // a cylinder lying fore and aft
    across:(x,y,z,r,l,tint)=>part('round',x,y,z,r,l,r,tint,0,0,PI/2),
    beam(a,b,w,tint,t=w){V.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=V.length();Q.setFromUnitVectors(UP,V.divideScalar(l));M.compose(V.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),Q,S.set(w,l,t));add('box',tint);},
    done(){const g=new T.BufferGeometry();for(const [k,v] of [['position',P],['normal',W],['color',K]])g.setAttribute(k,new T.Float32BufferAttribute(v,3));return g;}};
}
const shade=(c,k)=>new T.Color(c).multiplyScalar(k).getHex();
const IRON=0x4a5054,BLACK=0x33393d,BRASS=0xc99a3c,OAK=0xa06c44,DARK=0x6b4c36,CREAM=0xf3e3bd,WHITE=0xf3ede0,RED=0xb23a2c,GREEN=0x3f7d5e,SLATE=0x5a6366;
const paint=new T.MeshLambertMaterial({vertexColors:true}),metal=new T.MeshPhongMaterial({vertexColors:true,shininess:46,specular:0x55585a});
const glass=new T.MeshBasicMaterial({color:0x35484f,toneMapped:false}),lamp=new T.MeshBasicMaterial({color:0xe9e2cc,toneMapped:false}),tail=new T.MeshBasicMaterial({color:0x6a1a14,toneMapped:false});

// ───────── the train, nose at +x, rails at y=0 ─────────
const DRIVE=.74,CRANK=.3,AXLES=[1.45,-.15,-1.75],WHEEL=.42;
const TRAIN=[
  {name:'loco',long:10.4,base:3,mat:metal,wheels:[3.15,4.35],build(b,w) {
    b.box(-.2,.98,0,9.6,.24,1.5,BLACK);
    b.along(1.2,2.12,0,.86,5.3,GREEN);for(const x of [-1.2,.3,1.8,3.2])b.along(x,2.12,0,.875,.09,BRASS);
    b.along(4.35,2.12,0,.9,1.15,BLACK);b.along(4.96,2.12,0,.8,.1,IRON);b.along(5.03,2.12,0,.3,.1,BRASS);
    b.box(4.3,1.35,0,1.1,.6,1.2,BLACK);
    b.part('round',4.35,3.35,0,.26,.8,.26,BLACK);b.part('flare',4.35,3.98,0,.46,.62,.46,BLACK);b.part('round',4.35,4.3,0,.48,.08,.48,BRASS);
    b.part('round',2.4,3.12,0,.34,.5,.34,GREEN);b.part('ball',2.4,3.36,0,.35,.22,.35,BRASS);
    b.part('round',.35,3.15,0,.42,.6,.42,BRASS);b.part('ball',.35,3.44,0,.43,.3,.43,BRASS);
    b.box(3.4,3.02,.0,.08,.34,.5,IRON);b.part('flare',3.4,3.25,0,.19,-.3,.19,BRASS);                      // the bell
    b.part('pole',-.75,3.2,.18,.06,.5,.06,BRASS);
    b.box(4.88,3.14,0,.42,.5,.5,BLACK);b.box(4.88,3.44,0,.5,.07,.58,BRASS);
    for(const s of [-1,1]) {
      b.box(1.1,1.5,s*1.18,7.2,.07,.56,BLACK);b.box(1.1,1.42,s*1.46,7.2,.14,.04,RED);
      b.along(3.62,.86,s*1.12,.4,1.25,GREEN);b.along(4.28,.86,s*1.12,.42,.07,BRASS);b.along(2.96,.86,s*1.12,.42,.07,BRASS);b.box(3.62,1.36,s*1.12,1.2,.34,.6,BLACK);
      b.beam([-1.6,2.75,s*.88],[4.6,2.75,s*.88],.05,BRASS);
      b.beam([4.8,1.5,s*1.2],[4.8,2.0,s*.75],.05,IRON);
      for(const x of [-2.55,-4.15])b.box(x,2.5,s*1.33,.24,2.3,.1,GREEN);b.box(-3.35,1.72,s*1.33,1.9,.86,.1,GREEN);b.box(-3.35,3.5,s*1.33,1.9,.3,.1,GREEN);
      b.box(-3.35,1.72,s*1.385,1.5,.5,.02,shade(GREEN,1.5));w.box(-3.35,2.76,s*1.3,1.4,1.18,.04);
      b.box(-4.0,.9,s*1.25,.5,.07,.4,IRON);b.box(-4.0,.55,s*1.25,.5,.07,.4,IRON);
    }
    b.box(-2.42,2.5,0,.1,2.3,2.7,GREEN);w.box(-2.36,2.95,.85,.03,.7,.5);w.box(-2.36,2.95,-.85,.03,.7,.5);
    b.box(-3.35,1.3,0,2,.12,2.7,BLACK);b.box(-3.4,3.72,0,2.6,.1,3,BLACK);b.part('round',-3.4,3.7,0,.34,2.55,1.42,BLACK,PI/2);
    b.box(-2.7,2,0,.5,1,1.3,IRON);b.box(-2.98,1.9,0,.06,.34,.5,0xff8a2c);                                   // the fire, seen through the door
    b.box(5.1,1,0,.26,.36,2.5,RED);                                                                       // buffer beam and cowcatcher
    for(let i=-5;i<=5;i++)b.beam([5.2,.86,i*.22],[5.86-.09*abs(i),.1,i*.17],.075,RED);b.box(5.5,.13,0,.12,.1,1.9,RED);
  }},
  {name:'tender',long:6.2,base:1.9,mat:metal,wheels:[-2.3,-1.3,1.3,2.3],build(b) {
    b.box(0,1,0,6.1,.22,2.4,BLACK);b.box(0,1.95,0,5.9,1.7,2.55,GREEN);b.box(0,2.86,0,6,.14,2.65,BLACK);
    for(const s of [-1,1]){b.box(0,1.95,s*1.29,5.3,1.15,.02,shade(GREEN,1.35));b.box(0,1.95,s*1.3,5.05,.9,.02,GREEN);b.beam([-2.9,3.2,s*1.2],[2.9,3.2,s*1.2],.05,BRASS);}
    for(let i=0;i<46;i++)b.part('box',-1.9+4.4*((i*.618)%1),2.95+.38*sin(PI*((i*.618)%1)),-.95+1.9*((i*.383)%1),.44,.36,.42,i%3?0x1b1c1e:0x2b2d30,i,i*1.7,i*.6);
    b.box(-2.5,3,0,.7,.2,.7,IRON);
  }},
  {name:'boxcar',long:10.5,base:3.7,wheels:[-4.3,-3.1,3.1,4.3],build(b) {boxcar(b,0x4d7a6c);}},
  {name:'gondola',long:10,base:3.5,wheels:[-4.1,-2.9,2.9,4.1],build(b) {
    b.box(0,1,0,9.9,.24,2.6,DARK);
    for(const s of [-1,1]){b.box(0,1.72,s*1.28,9.9,1.2,.1,RED);for(let x=-4.6;x<4.8;x+=1.15)b.box(x,1.7,s*1.35,.12,1.3,.07,shade(RED,.75));b.box(s*4.9,1.72,0,.1,1.2,2.6,RED);b.box(0,2.34,s*1.3,9.9,.08,.16,shade(RED,.7));}
    [[-.84,1.45],[-.28,1.45],[.28,1.45],[.84,1.45],[-.56,1.95],[0,1.95],[.56,1.95],[-.28,2.45],[.28,2.45],[0,2.92]].forEach(([z,y],i)=>{b.along(.1*(i%3-1),y,z,.28,8.6,i%2?0x7a563b:0x684934);for(const e of [-1,1])b.along(.1*(i%3-1)+e*4.31,y,z,.24,.03,0xd8ab70);});
    for(const x of [-2.6,2.6])b.box(x,2.75,0,.06,.05,1.2,IRON);
  }},
  {name:'flatcar',long:11.4,base:4.1,wheels:[-4.7,-3.5,3.5,4.7],build(b) {
    b.box(0,.95,0,11.3,.28,2.3,DARK);for(let x=-5.5;x<5.6;x+=.3)b.box(x,1.155,0,.28,.13,2.84,[0xa98660,0x93714d,0x9d7a55][round(x*10)%3&3]??0xa98660);
    for(const s of [-1,1]){b.box(0,1,s*1.36,11.3,.2,.08,shade(DARK,.8));for(const x of [-4.4,-2.2,0,2.2,4.4])b.box(x,1.02,s*1.42,.16,.24,.06,IRON);}
    // straw at the front end, and a rail across each end to lean on
    for(const e of [-1,1]){for(const s of [-1,1])b.box(e*5.55,1.75,s*1.3,.1,1.1,.1,OAK);b.box(e*5.55,2.26,0,.09,.1,2.7,OAK);b.box(e*5.55,1.76,0,.07,.08,2.6,OAK);}
    for(const [x,y,z,r] of [[4.75,1.5,-.72,0],[4.75,1.5,.72,.06],[4.7,2.08,.05,-.05]]){b.box(x,y,z,.78,.56,1.3,0xd79f3e,0,r);for(const s of [-.35,.35])b.box(x,y,z+s,.8,.58,.04,0x8d6530,0,r);}
  }},
  {name:'coach',long:12,base:4.2,wheels:[-5,-3.9,3.9,5],build(b,w) {
    const c=0x7a2f2a;b.box(0,1,0,11.9,.26,2.6,BLACK);b.box(0,1.75,0,10.4,1.3,2.7,c);b.box(0,3.42,0,10.4,.42,2.7,c);
    for(let i=0;i<=8;i++)for(const s of [-1,1])b.box(-5.1+i*1.275,2.8,s*1.31,.36,.9,.08,CREAM);
    for(const s of [-1,1]){b.box(0,2.42,s*1.37,10.4,.07,.05,BRASS);b.box(0,3.22,s*1.37,10.4,.07,.05,BRASS);w.box(0,2.8,s*1.27,10.2,.84,.03);b.box(0,1.5,s*1.36,10.2,.03,.02,BRASS);b.box(s*5.2,2.5,0,.08,2.6,2.7,c);b.box(s*5.25,2.25,0,.05,2,.8,CREAM);
      b.box(s*5.75,1.75,0,.05,.08,2.5,BRASS);for(const z of [-1.2,1.2]){b.box(s*5.75,2.4,z,.07,2.4,.07,BRASS);}}
    b.box(0,2.4,0,10,1.6,.04,0x4a2c22);
    b.part('round',0,3.62,0,.46,12,1.5,SLATE,PI/2);b.box(0,4.1,0,9.6,.3,1.2,SLATE);b.box(0,4.28,0,9.9,.08,1.4,shade(SLATE,.8));
  }},
  {name:'caboose',long:8.6,base:2.7,wheels:[-3.2,-2.2,2.2,3.2],build(b,w,g) {
    const c=0xc4402f,d=shade(c,.8);b.box(0,1,0,8.5,.26,2.6,BLACK);b.box(0,2.35,0,6.4,2.5,2.6,c);for(let x=-3;x<3.2;x+=.4)for(const s of [-1,1])b.box(x,2.35,s*1.31,.05,2.5,.03,d);
    b.part('round',0,3.55,0,.34,8.6,1.5,SLATE,PI/2);b.box(.2,4.2,0,2,1,2.2,c);b.box(.2,4.76,0,2.4,.12,2.5,SLATE);
    for(const s of [-1,1]) {
      for(const x of [-2,1.9]){w.box(x,2.7,s*1.31,.8,.75,.04);b.box(x,2.28,s*1.34,.95,.07,.06,WHITE);b.box(x,3.1,s*1.34,.95,.07,.06,WHITE);}
      w.box(.2,4.25,s*1.12,1.5,.5,.03);w.box(.2+s*1.02,4.25,0,.03,.5,1.5);
      b.box(s*3.22,2.2,0,.05,2,.8,WHITE);b.box(s*4.15,2,0,.06,.07,2.4,BRASS);for(const z of [-1.15,1.15])b.box(s*4.15,2.3,z,.07,2.4,.07,BRASS);
      g.box(-4.2,2.6,s*1,.16,.3,.2);
    }
    b.part('pole',-1.6,4.4,.7,.1,1.1,.1,IRON);
  }}
];
function boxcar(b,c) {
  const d=shade(c,.78);b.box(0,1,0,10.4,.26,2.5,DARK);b.box(0,2.45,0,10.3,2.7,2.7,c);
  for(let x=-4.9;x<5;x+=.45)for(const s of [-1,1])b.box(x,2.45,s*1.36,.05,2.7,.03,d);
  for(const s of [-1,1]){b.box(0,2.4,s*1.4,2,2.5,.08,d);b.beam([-.9,1.25,s*1.45],[.9,3.55,s*1.45],.12,shade(c,1.15),.04);b.beam([-1.6,3.72,s*1.42],[1.6,3.72,s*1.42],.08,IRON);
    for(let q=0;q<5;q++)b.box(-4.8,1.5+q*.48,s*1.41,.5,.05,.06,IRON);b.box(3.1,3,s*1.385,2.2,.55,.02,CREAM);b.box(3.1,3,s*1.4,1.5,.16,.02,d);b.box(s*5.17,2.45,0,.05,2.6,2.5,d);}
  b.part('round',0,3.76,0,.42,10.6,1.5,SLATE,PI/2);b.box(0,4.2,0,10.4,.07,.5,OAK);
}
const GAP=.9;let nose=0;
for(const c of TRAIN){c.off=nose+c.long/2;nose+=c.long+GAP;}
const LONG=nose-GAP,FLAT=TRAIN.findIndex(c=>c.name==='flatcar'),DECK=1.22,SPOT=-.7;     // height of its boards over the rails; where on it he stands

// ───────── the timetable ─────────
const nodeNear=(x,z)=>{let b=1e9,n=0;for(let i=0;i<N;i++){const d=hypot(X[i]-x,Z[i]-z);if(d<b){b=d;n=i;}}return n;};
const lakeside=crossings.reduce((a,b)=>hypot(b.x-places.boathouse[0],b.z-places.boathouse[1])<hypot(a.x-places.boathouse[0],a.z-places.boathouse[1])?b:a);
const STOPS=[{id:'siding',p:nodeNear(1052,-888)*DS,wait:52},{id:'boathouse',p:go(lakeside.p+LONG+18),wait:30}];
const HOME=STOPS[0].p,PULL=.42,BRAKE=.6;                        // metres a second, each second: gathering way, and slowing for a stop
const CLOCK=[0];for(let i=0;i<960;i++)CLOCK.push(CLOCK[i]+24*hourLength((i+.5)/960)/960);
const DAY=CLOCK[960],LAP=DAY/2;                                  // real seconds in a day, and in a lap: two trains a day
const real=t=>{const q=t*960,i=min(959,floor(q));return CLOCK[i]+(CLOCK[i+1]-CLOCK[i])*(q-i);};
const hour=r=>{r=((r%DAY)+DAY)%DAY;let a=0,b=960;while(b-a>1){const m=(a+b)>>1;CLOCK[m]<=r?a=m:b=m;}return 24*(a+(r-CLOCK[a])/(CLOCK[b]-CLOCK[a]))/960;};
const FIRST=real(8/24);                                          // the morning train leaves the Siding at eight
const LIMIT=new Float32Array(N+1),WHEN=new Float32Array(N+1);     // counted from the Siding: how fast here, how long since it left
STOPS[1].q=go(STOPS[1].p-HOME);
{
  const base=round(HOME/DS),bend=i=>{const a=at(i-5),b=at(i),c=at(i+5),q=abs(wrap(atan2(Z[c]-Z[b],X[c]-X[b])-atan2(Z[b]-Z[a],X[b]-X[a])))/(5*DS);return sqrt(.95/max(q,1e-4));};
  const lap=top=>{
    for(let i=0;i<=N;i++)LIMIT[i]=min(top,bend(base+i));
    const v=Float32Array.from(LIMIT),k=round(STOPS[1].q/DS);v[0]=v[N]=v[k]=0;
    for(let i=1;i<=N;i++)v[i]=min(v[i],sqrt(v[i-1]**2+2*PULL*DS));for(let i=N-1;i>=0;i--)v[i]=min(v[i],sqrt(v[i+1]**2+2*BRAKE*DS));
    WHEN[0]=0;for(let i=1;i<=N;i++)WHEN[i]=WHEN[i-1]+2*DS/max(.2,v[i]+v[i-1])+(i-1===k?STOPS[1].wait:0);
    STOPS[1].leaves=WHEN[k]+STOPS[1].wait;return WHEN[N]+STOPS[0].wait;
  };
  let a=6,b=30;for(let k=0;k<24;k++){const m=(a+b)/2;lap(m)>LAP?a=m:b=m;}lap(b);
  STOPS[0].leaves=0;STOPS[0].q=0;
}
// Where it should be, `t` seconds after the Siding, in metres from the Siding.
function due(t) {
  if(t>=WHEN[N])return LEN;
  let a=0,b=N;while(b-a>1){const m=(a+b)>>1;WHEN[m]<=t?a=m:b=m;}
  const k=round(STOPS[1].q/DS);if(a===k && t<STOPS[1].leaves)return STOPS[1].q;
  const from=a===k?STOPS[1].leaves:WHEN[a];return (a+(t-from)/max(.01,WHEN[b]-from))*DS;
}
export const times=STOPS.map(s=>[0,1].map(k=>hour(FIRST+k*LAP+s.leaves)).sort((a,b)=>a-b));
const oclock=h=>{let m=round(h*12)*5;const a=m%1440<720;m%=720;return `${floor(m/60)||12}:${String(m%60).padStart(2,'0')} ${a?'AM':'PM'}`;};

// ───────── everything that stands still ─────────
function works(scene) {
  const all=new T.Group();all.name='The Valley Line';scene.add(all);
  const mesh=(g,m,cast=true)=>{const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;all.add(o);return o;};
  const side=(i,lat,o={})=>{const a=at(i-1),b=at(i+1),dx=X[b]-X[a],dz=Z[b]-Z[a],l=hypot(dx,dz);o.x=X[at(i)]-dz/l*lat;o.z=Z[at(i)]+dx/l*lat;return o;};   // lat: metres to the right
  const yaw=i=>atan2(-(Z[at(i+1)]-Z[at(i-1)]),X[at(i+1)]-X[at(i-1)]);
  // The bed is one strip all the way round. Its edges run down under the bank, so that from far off, where the ground is
  // drawn coarsely, it still stands on something.
  {
    const P=[],K=[],I=[],stone=new T.Color(0x8d867a),grass=new T.Color(0x5f7a35),q={};let rows=0;
    for(let k=0;k<=N;k+=2) {
      const i=at(k),f=max(0,FILL[i]);
      for(const [lat,y] of [[-2.7-f/.56,-f-.5],[-2.6,-.14],[-1.75,.07],[1.75,.07],[2.6,-.14],[2.7+f/.56,-f-.5]]){side(i,lat,q);P.push(q.x,Y[i]+y,q.z);const c=abs(lat)>2.65?grass:stone;K.push(c.r,c.g,c.b);}
      if(k && !OPEN[i] && !OPEN[at(k-2)])for(let j=0;j<5;j++){const a=6*(rows-1)+j,b=6*rows+j;I.push(a,a+1,b,b,a+1,b+1);}
      rows++;
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);g.computeVertexNormals();
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    m.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec2 bedAt;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbedAt=position.xz;');
      sh.fragmentShader='varying vec2 bedAt;\nfloat grit(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.62+.5*grit(floor(bedAt*9.))+.24*grit(floor(bedAt*3.1+7.));');
    };
    mesh(g,m,false).name='Bed';
  }
  // Bridges: a trestle under every gap in the bank.
  const spans=[];
  for(let i=0;i<N;i++)if(OPEN[i] && !OPEN[at(i-1)]){let n=0;while(OPEN[at(i+n)])n++;spans.push({i,n});}
  const legs=new T.Group();legs.position.set(0,0,0);const posts=[];
  for(const span of spans) {
    const {i,n}=span,ox=X[at(i+(n>>1))],oz=Z[at(i+(n>>1))],b=kit(),q={},o={},v=(lat,k,y)=>{side(k,lat,q);return [q.x-ox,y,q.z-oz];};
    for(let k=-2;k<n+2;k+=2)for(const lat of [-GAUGE,GAUGE,-1.75,1.75]){const w=abs(lat)>1?.18:.36,h=abs(lat)>1?.02:-.32;b.beam(v(lat,i+k,Y[at(i+k)]+h),v(lat,i+k+2,Y[at(i+k+2)]+h),abs(lat)>1?.2:.3,shade(DARK,abs(lat)>1?1.1:.9),w);}
    for(const e of [-1,n])for(let r=0;r<11;r++){const k=e<0?i-1:i+n,y=Y[at(k)]-.35-r*.36;b.beam(v(-2.5,k+(e<0?1:-1)*.0,y),v(2.5,k,y),.42,r%2?0x6d5138:0x5c442f,.34);}  // the timber wall at each end
    const count=max(1,round((n*DS-3)/4.6));
    for(let c=0;c<=count;c++) {
      const k=i+1+round((n-2)*c/count),y=Y[at(k)]-.5,tint=[0x745739,0x6a4f35,0x7c5f40][c%3];
      b.beam(v(-1.8,k,y-.18),v(1.8,k,y-.18),.36,tint);
      const feet=[-1.35,-.55,.55,1.35].map(lat=>{let l=lat;for(let t=0;t<3;t++){side(k,l,o);l=lat+(abs(lat)>1?sign(lat)*.17*max(0,y-ground(o.x,o.z)):0);}side(k,l,o);const g=ground(o.x,o.z);return {lat,l,g,x:o.x,z:o.z};});
      if(y-feet[1].g<.7)continue;
      for(const f of feet){b.beam(v(f.lat,k,y-.3),v(f.l,k,f.g-.5),.3,tint);if(abs(f.lat)>1)posts.push([f.x,f.z]);}
      const low=max(...feet.map(f=>f.g)),deep=y-low,lat=h=>1.35+.17*(y-h);
      for(let h=y-3.2,s=1;h>low+.5;h-=3.2,s=-s) {
        b.beam(v(-lat(h)-.2,k,h),v(lat(h)+.2,k,h),.16,shade(tint,.85),.24);
        b.beam(v(-s*lat(h),k,h),v(s*lat(h+3),k,h+3),.09,shade(tint,.9),.22);b.beam(v(s*lat(h),k,h),v(-s*lat(h+3),k,h+3),.09,shade(tint,.9),.22);
      }
      if(c && deep>3)for(const s of [-1,1]){const p=i+1+round((n-2)*(c-1)/count);b.beam(v(s*1.5,p,Y[at(p)]-1),v(s*1.5,k,y-min(3.4,deep-.4)),.09,shade(tint,.95),.2);}
    }
    const m=mesh(b.done(),paint);m.position.set(ox,0,oz);m.name='Trestle';span.m=m;span.x=ox;span.z=oz;m.layers.enable(1);
  }
  const stand=()=>posts.forEach(([x,z])=>solid(legs,x,z,.42,.42));stand();
  // Level crossings, the halt by the boathouse, and two boards with the times on.
  const b=kit(),base=new T.Group();
  for(const c of crossings) {
    const y=Y[c.i],a=yaw(c.i),n=[sin(a),cos(a)],f=[cos(a),-sin(a)],put=(u,l,h,w,t,d,col,r=0)=>b.box(X[c.i]+f[0]*u+n[0]*l,y+h,Z[c.i]+f[1]*u+n[1]*l,w,t,d,col,r,a);
    for(const l of [-1.25,-.98,-.44,-.15,.15,.44,.98,1.25])put(0,l,.08,4.4,.12,.27,[0x8a6a4a,0x7c5e41,0x95744f][round(abs(l)*7)%3]);
    for(const s of [-1,1]) {                                        // on his right as he comes up to it, square to the trail
      let u=cos(c.yaw)*s,w=-sin(c.yaw)*s;const x=c.x-u*5.4-w*2.6,z=c.z-w*5.4+u*2.6,g=ground(x,z),r=atan2(-u,-w);
      b.box(x,g+1.45,z,.14,3.1,.14,WHITE);b.box(x,g+.35,z,.15,.5,.15,0x2b2622);
      for(const t of [-1,1])b.box(x+.09*sin(r)*(1+.4*t),g+2.65,z+.09*cos(r)*(1+.4*t),1.5,.2,.04,WHITE,t*.72,r);
      b.box(x+.1*sin(r),g+1.95,z+.1*cos(r),.62,.24,.04,RED,0,r);solid(base,x,z,.2,.2,3);
    }
  }
  const halt=round(go(STOPS[1].p-TRAIN[FLAT].off+15)/DS);
  for(let k=-4;k<=4;k++) {
    const i=halt+k,q=side(i,-3.05),r=yaw(i),y=Y[at(i)];b.box(q.x,y-.5,q.z,2.12,2.8,2.3,0x8a6a4a,0,r);b.box(q.x,y+.92,q.z,2.12,.07,2.44,0xa98660,0,r);
    const e=side(i,-1.9);b.box(e.x,y+.97,e.z,2.12,.04,.12,CREAM,0,r);solid(base,q.x,q.z,2.4,2.4,1.35);
  }
  for(const k of [-3,3]){const q=side(halt+k,-3.9),y=Y[at(halt+k)];b.box(q.x,y+1.9,q.z,.12,2.2,.12,WHITE);}
  const board=(x,z,top,r,title,list,w=2.2)=>{
    const c=document.createElement('canvas');c.width=512;c.height=300;const g=c.getContext('2d');
    g.fillStyle='#f6efdd';g.fillRect(0,0,512,300);g.fillStyle='#2f5a45';g.fillRect(0,0,512,86);g.fillStyle='#f6efdd';g.textAlign='center';g.font='bold 50px Georgia,serif';g.fillText(title,256,60,480);
    g.fillStyle='#23282b';g.font='bold 58px Georgia,serif';g.fillText(list.map(oclock).join('   '),256,170,480);g.font='italic 27px Georgia,serif';g.fillText('Stand on the line and it will stop for you.',256,226,470);g.fillText('Please don’t stand on the line.',256,264,470);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    const m=new T.Mesh(new T.PlaneGeometry(w,w*.586),new T.MeshLambertMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.28}));m.position.set(x+.06*sin(r),top,z+.06*cos(r));m.rotation.y=r;all.add(m);
    b.box(x,top,z,w+.14,w*.586+.14,.08,DARK,0,r);return m;
  };
  {
    const q=side(halt,-4.05),y=Y[at(halt)];board(q.x,q.z,y+2.7,yaw(halt)+PI,'BOATHOUSE HALT',times[1],2.4);
    const x=1057.3,z=-863.6,g=ground(x,z);for(const s of [-1,1]){b.box(x+s*1,g+1.3,z,.12,2.9,.12,WHITE);}board(x,z,g+2.05,PI,'TRAINS',times[0]);solid(base,x,z,2.2,.3,2.8);
  }
  mesh(b.done(),paint).name='Crossings';
  // Sleepers and rails, 72 m at a time, near him only.
  const PIECE=36,pieces=Array.from({length:Math.ceil(N/PIECE)},(_,k)=>{const i=min(N-1,k*PIECE+PIECE/2);return {k,x:X[i],z:Z[i],m:null};});
  function lay(p) {
    const b=kit(),from=p.k*PIECE,to=min(N,from+PIECE),q={};let left=0;
    for(let i=from;i<to;i++) {
      const j=at(i+1),r=yaw(i);
      const gap=OPEN[at(i)]?.5:.72;
      for(;left<DS;left+=gap){const t=left/DS;b.box(mix(X[i],X[j],t)-p.x,mix(Y[i],Y[j],t)+.04,mix(Z[i],Z[j],t)-p.z,.24,.15,OPEN[at(i)]?3:2.5,[0x5b4634,0x6c523c,0x4c3b2d,0x64503f][(i*7+round(left*9))&3],0,r+.04*sin(i*37+left*9));}
      left-=DS;
      for(const lat of [-GAUGE,GAUGE]){side(i,lat,q);const a=[q.x-p.x,Y[i]+RAIL-.06,q.z-p.z];side(j,lat,q);b.beam(a,[q.x-p.x,Y[j]+RAIL-.06,q.z-p.z],.07,0x8b8480,.12);}
    }
    p.m=mesh(b.done(),paint,false);p.m.position.set(p.x,0,p.z);
  }
  let turn=0;
  function update(x,z) {
    let made=false;
    for(const s of spans)s.m.visible=hypot(s.x-x,s.z-z)<950;
    for(let n=0;n<8;n++) {                                           // a few of them looked at each frame
      const p=pieces[turn++%pieces.length],d=hypot(p.x-x,p.z-z);
      if(!p.m && d<300 && !made){lay(p);made=true;}else if(p.m && d>380){all.remove(p.m);p.m.geometry.dispose();p.m=null;}
    }
  }
  return {update,spans,halt,clear(on){on?release(legs):stand();if(on)legs.userData.contacts=[];}};
}
const sign=v=>v<0?-1:1;

// ───────── the sound of it: made here, all through one bus that dies away with distance ─────────
function voice(audio) {
  let A=null,ctx=null,next=0,bellIn=0;
  function open(a) {
    ctx=a.ctx;const rate=ctx.sampleRate,buf=(secs,f)=>{const b=ctx.createBuffer(1,floor(rate*secs),rate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=f(i/rate,i);return b;};
    const gain=(v,to)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;},filter=(type,f,q,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;};
    const loop=(b,to)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.connect(to);s.start();return s;};
    const pan=ctx.createStereoPanner?ctx.createStereoPanner():gain(1,a.out);if(ctx.createStereoPanner)pan.connect(a.out);
    const air=filter('lowpass',9000,.3,pan),bus=gain(0,air),far=gain(0,air);
    const hiss=buf(2,()=>random()*2-1);
    // Four beats to a turn of the wheels, the first of them the heaviest. The wheels' speed plays the loop.
    const beats=buf(1,t=>{const k=floor(t*4),u=t*4-k;return (k?.8:1)*min(1,u*14)*exp(-u*5.2);}),joints=buf(1,t=>exp(-t*26)+(t>.17?.8*exp(-(t-.17)*26):0));
    const chuff=gain(0,bus),body=filter('bandpass',620,.55,chuff),low=filter('lowpass',190,.8,chuff);loop(hiss,body);loop(hiss,low);const pulse=gain(0,chuff.gain),turn=loop(beats,pulse);
    const roll=gain(0,bus);loop(hiss,filter('lowpass',120,.7,roll));
    const clack=gain(0,bus);loop(hiss,filter('bandpass',330,1.4,clack));const tick=gain(0,clack.gain),rail=loop(joints,tick);
    const squeal=gain(0,bus);loop(hiss,filter('bandpass',2350,22,squeal));
    const steam=gain(0,bus);loop(hiss,filter('highpass',2600,.4,steam));
    // A whistle of five notes that slides up as the steam gets to it.
    const notes=[293,370,440,554,740],ph=notes.map(()=>0);let br=0;
    const whistle=buf(3.4,t=>{const up=1-.07*exp(-t*16)+.0025*sin(t*31);let v=0;notes.forEach((f,i)=>{ph[i]+=2*PI*f*up/rate;v+=[.24,.24,.2,.17,.08][i]*(sin(ph[i])+.22*sin(2*ph[i]));});br+=.3*((random()*2-1)-br);return .55*v*(1+.05*sin(t*39))+.16*br;});
    const bell=buf(1.5,t=>{const w=2*PI*t*588;return min(1,t*500)*(.5*sin(w)*exp(-2.6*t)+.3*sin(2.41*w)*exp(-4*t)+.18*sin(3.9*w)*exp(-7*t));});
    A={pan,air,bus,far,pulse,turn,roll,tick,rail,squeal,steam,whistle,bell,gain};
  }
  const near=(d,r,k=1.7)=>1/(1+(d/r)**k);
  function once(b,at,secs,vol,to) {const s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+at;s.buffer=b;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.05);g.gain.setValueAtTime(vol,t+max(.06,secs-.1));g.gain.linearRampToValueAtTime(0,t+secs);s.connect(g).connect(to);s.start(t);s.stop(t+secs+.05);}
  return {
    toot(list,d){if(!A || !audio() || d>1500)return;let t=0;for(const [secs,rest] of list){once(A.whistle,t,secs,.5,A.far);t+=secs+rest;}},
    ring(dt,d){if(!A || !audio() || d>420)return;if((bellIn-=dt)<0){bellIn=.68;once(A.bell,0,1.4,.42,A.bus);}},
    // Set ten times a second to fade out on its own, so it falls silent if the game stops calling.
    update(dt,d,side,v,work,slowing) {
      const a=audio();if(!a){return;}
      if(!A){if(d>1200)return;open(a);}
      if((next-=dt)>0)return;next=.1;
      const t=ctx.currentTime,set=(p,v,hold=true)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.08);if(hold)p.setTargetAtTime(0,t+.5,.12);};
      set(A.bus.gain,d>1000?0:.95*near(d,42));set(A.far.gain,.8*near(d,190,1.9));set(A.air.frequency,max(500,9500*near(d,170,1.5)),false);if(A.pan.pan)set(A.pan.pan,side*.7*min(1,d/30),false);
      const turns=v/(2*PI*DRIVE);A.turn.playbackRate.setTargetAtTime(max(.02,turns),t,.1);A.rail.playbackRate.setTargetAtTime(max(.02,v/9.6),t,.1);
      set(A.pulse.gain,v<.15?0:(.35+.9*work)*(1-.35*min(1,v/13)));set(A.roll.gain,.75*min(1,v/11));set(A.tick.gain,1.3*min(1,v/7));set(A.squeal.gain,slowing*.5);set(A.steam.gain,v<.2?.05:.012+.05*max(0,1-v/3)*work);
    }
  };
}

// ───────── running it ─────────
export function railway({scene,camera,canvas,horse,dog,daylight,quests,fun,film,woods,gus,tales,sound,audio,place:put,gait,seat,motor,view}) {
  const s=horse.state,track=works(scene),seen=story2.moments,horn=voice(audio);

  // ── the cars ──
  const root=new T.Group();root.name='Train';scene.add(root);
  const cars=TRAIN.map(c=>{
    const g=new T.Group();g.rotation.order='YZX';const b=kit(),w=kit(),r=kit();
    const trucks=c.wheels.length>2?[c.wheels.slice(0,2),c.wheels.slice(-2)]:[c.wheels];
    c.build(b,{box:(x,y,z,a,h,d)=>w.box(x,y,z,a,h,d,0xffffff)},{box:(x,y,z,a,h,d)=>r.box(x,y,z,a,h,d,0xffffff)});
    for(const t of trucks)for(const s of [-1,1]){b.box((t[0]+t[1])/2,.5,s*.92,t[1]-t[0]+.7,.16,.1,IRON);for(const x of t)b.box(x,.43,s*.93,.26,.3,.14,0x2b2e30);}
    if(c.name!=='loco')b.box(c.long/2+GAP/2,.86,0,GAP+.3,.16,.18,0x2b2e30);
    const mesh=(k,m)=>{const q=k.done();if(!q.attributes.position.count)return;const o=new T.Mesh(q,m);o.castShadow=o.receiveShadow=m===paint||m===metal;o.layers.enable(1);g.add(o);};
    mesh(b,c.mat??paint);mesh(w,glass);mesh(r,tail);root.add(g);
    return {...c,g,x:0,y:0,z:0,yaw:0,pitch:0,c:1,n:0};
  });
  let own;const [loco]=cars,tender=cars[1],flat=cars[FLAT];
  { // the name on the tender, the lamp, and its beam and the light it throws along the line
    const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');g.fillStyle='#f0d79a';g.font='bold 66px Georgia,serif';g.textAlign='center';g.fillText('VALLEY LINE',256,70,500);
    const t=new T.CanvasTexture(c);
    // Once he has beaten it (race.js) it says so, underneath.
    own=()=>{if(!seen.race)return;g.clearRect(0,0,512,96);g.font='bold 50px Georgia,serif';g.fillText('VALLEY LINE',256,46,500);g.font='italic 30px Georgia,serif';g.fillText('beaten by a horse',256,84,500);t.needsUpdate=true;};own();t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;const m=new T.MeshLambertMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    for(const q of [-1,1]){const o=new T.Mesh(new T.PlaneGeometry(4.2,.79),m);o.position.set(0,1.96,q*1.325);o.rotation.y=q>0?0:PI;tender.g.add(o);}
  }
  const eye=new T.Mesh(new T.CylinderGeometry(.2,.2,.06,18).rotateZ(PI/2),lamp);eye.position.set(5.1,3.14,0);loco.g.add(eye);
  const beamMat=(frag)=>new T.ShaderMaterial({uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
    vertexShader:'varying vec2 q;varying float face;void main(){q=uv;vec4 e=modelViewMatrix*vec4(position,1.);face=abs(dot(normalize(normalMatrix*normal),normalize(e.xyz)));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;varying float face;uniform float power;void main(){${frag}\n#include <colorspace_fragment>\n}`});
  const beam=new T.Mesh(new T.CylinderGeometry(.18,2.6,24,20,1,true).rotateZ(PI/2).translate(12,0,0),beamMat('float f=q.y;gl_FragColor=vec4(vec3(1.,.8,.5)*f*f*f*face*face*.05*power,1.);'));beam.position.set(5.1,3.14,0);beam.rotation.z=-.09;loco.g.add(beam);
  const pool=new T.Mesh(new T.PlaneGeometry(34,8).rotateX(-PI/2).translate(17,0,0),beamMat('float a=smoothstep(0.,.16,q.x)*(1.-q.x),b=max(0.,1.-abs(q.y*2.-1.)/(.35+.65*q.x));gl_FragColor=vec4(vec3(1.,.72,.4)*a*b*b*.22*power,1.);'));pool.position.set(6,-RAIL+.2,0);loco.g.add(pool);
  beam.renderOrder=pool.renderOrder=3;
  // Wheels: one shape for the drivers, one for all the rest, turned by how far it has gone.
  const wheelShape=(r,spokes,rim,face)=>{const b=kit();b.across(0,0,0,.07,1.5,IRON);for(const q of [-1,1]){b.across(0,0,q*GAUGE,r,.12,rim);b.across(0,0,q*(GAUGE+.03),r*.86,.1,shade(face,.45));for(let i=0;i<spokes;i++)b.box(0,0,q*(GAUGE+.075),.07,r*1.66,.04,face,i*PI/spokes);b.across(0,0,q*(GAUGE+.08),r*.24,.08,face);if(spokes>4)b.box(0,-r*.55,q*(GAUGE+.08),r*.8,r*.34,.06,face);}return b.done();};
  const small=[];cars.forEach(c=>c.wheels.forEach(x=>small.push([c,x])));
  const rounds=new T.InstancedMesh(wheelShape(WHEEL,2,0x4b4a48,0x7a5a48),paint,small.length),drivers=new T.InstancedMesh(wheelShape(DRIVE,6,0x55585a,RED),metal,3);
  const steel=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshPhongMaterial({color:0xc9ced0,shininess:60,specular:0x888888}),8);
  for(const m of [rounds,drivers,steel]){m.frustumCulled=false;m.castShadow=true;root.add(m);}
  const L=new T.Matrix4(),R=new T.Matrix4(),half=new T.Vector3(),one=new T.Vector3(1,1,1),Zax=new T.Vector3(0,0,1);
  const local=(m,c,i,x,y,z,turn,w=one)=>{L.compose(V.set(x,y,z),Q.setFromAxisAngle(Zax,turn),w);m.setMatrixAt(i,R.multiplyMatrices(c.g.matrixWorld,L));};
  function turnWheels() {
    small.forEach(([c,x],i)=>local(rounds,c,i,x,WHEEL,0,-gone/WHEEL));
    const a=-gone/DRIVE;AXLES.forEach((x,i)=>local(drivers,loco,i,x,DRIVE,0,a));
    for(const q of [0,1]) {
      const side=q?1:-1,f=a+q*PI/2,cx=CRANK*cos(f),cy=CRANK*sin(f),px=AXLES[1]+cx,py=DRIVE+cy,l=2.45,by=.86,hx=px+sqrt(l*l-(by-py)**2);
      local(steel,loco,q*4,AXLES[1]+cx,DRIVE+cy,side*.93,0,half.set(3.45,.13,.06));
      local(steel,loco,q*4+1,(px+hx)/2,(py+by)/2,side*1.02,atan2(by-py,hx-px),half.set(l,.11,.06));
      local(steel,loco,q*4+2,hx,by,side*1.06,0,half.set(.26,.3,.2));
      local(steel,loco,q*4+3,hx+.75,by,side*1.1,0,half.set(1.4,.06,.06));
    }
    for(const m of [rounds,drivers,steel])m.instanceMatrix.needsUpdate=true;
  }

  // ── smoke and steam: each puff is written once and drifts by itself ──
  const PUFFS=130,puffU={now:{value:0},light:{value:new T.Color()}},puffA={from:new T.InstancedBufferAttribute(new Float32Array(PUFFS*3),3),speed:new T.InstancedBufferAttribute(new Float32Array(PUFFS*3),3),info:new T.InstancedBufferAttribute(new Float32Array(PUFFS*4),4)};
  const smoke=(()=>{
    const q=new T.PlaneGeometry(2,2),g=new T.InstancedBufferGeometry();g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
    puffA.info.array.fill(-1e4);for(const k in puffA){puffA[k].setUsage(T.DynamicDrawUsage);g.setAttribute(k,puffA[k]);}g.instanceCount=PUFFS;
    const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:puffU,transparent:true,depthWrite:false,
      vertexShader:`attribute vec3 from,speed;attribute vec4 info;uniform float now;varying vec2 q;varying float a,tone;
        void main(){float t=now-info.x,k=t/info.y;q=uv*2.-1.;tone=info.w;if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float d=1.-exp(-1.7*t);vec3 p=from+speed*d/1.7+vec3(.5,.55,.25)*t;float size=info.z*(.5+3.2*sqrt(k)),w=from.x*3.+t*.5;
          a=smoothstep(0.,.06,k)*(1.-k)*(1.-k)*.62;vec4 e=viewMatrix*vec4(p,1.);e.xy+=mat2(cos(w),sin(w),-sin(w),cos(w))*position.xy*size;a*=smoothstep(.6,5.,-e.z);gl_Position=projectionMatrix*e;}`,
      fragmentShader:`uniform vec3 light;varying vec2 q;varying float a,tone;
        void main(){float r=dot(q,q),f=max(0.,1.-r-.22*sin(q.x*5.+1.)*sin(q.y*6.));gl_FragColor=vec4(light*tone*(1.+.16*q.y),a*f*min(1.,f*1.6));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`}));
    m.frustumCulled=false;m.renderOrder=5;m.name='Smoke';scene.add(m);return m;
  })();
  let puffAt=0,smoking=0;
  function puff(x,y,z,vx,vy,vz,life,size,tone) {
    const i=puffAt++%PUFFS;puffA.from.array.set([x,y,z],i*3);puffA.speed.array.set([vx,vy,vz],i*3);puffA.info.array.set([puffU.now.value,life,size,tone],i*4);
    for(const k in puffA)puffA[k].needsUpdate=true;smoking=9;
  }
  const from=(c,x,y,z)=>V.set(x,y,z).applyMatrix4(c.g.matrixWorld);

  // ── how it moves ──
  let p=HOME,v=0,gone=0,waited=0,at_=null,left=null,fresh=true,tick=0,worry=0,scared=0,keep=false,work=0,slowing=0,told=-1,beat=0,late=0,look=0,stood=0;
  let riding=false,asked=null,moving=false,away=1e9,lastT=-1;
  const point={x:0,y:0,z:0},front={x:0,y:0,z:0},rear={x:0,y:0,z:0};
  const since=()=>{const t=real(daylight.t)-FIRST;return ((t%LAP)+LAP)%LAP;};                                  // seconds since a train should have left the Siding
  const should=()=>go(HOME+due(since()));
  const apart=(a,b)=>{const d=go(a-b);return d>LEN/2?d-LEN:d;};                                               // a ahead of b
  function pose() {
    for(const c of cars) {
      place(p-c.off+c.base,front);place(p-c.off-c.base,rear);
      const dx=front.x-rear.x,dz=front.z-rear.z;
      c.x=(front.x+rear.x)/2;c.y=(front.y+rear.y)/2+RAIL;c.z=(front.z+rear.z)/2;c.yaw=atan2(-dz,dx);c.pitch=atan2(front.y-rear.y,hypot(dx,dz));c.c=cos(c.yaw);c.n=sin(c.yaw);
    }
  }
  const range=(x,z,q=p)=>{let d=1e9;for(let k=0;k<=LONG;k+=LONG/4){place(q-k,point);d=min(d,hypot(point.x-x,point.z-z));}return d;};
  // Those who might be on the line. On a trestle he passes underneath.
  // Walt's car (car.js) counts as one of them, at both ends and in the middle.
  const bodies=[],ends=[-2.2,0,2.2].map(u=>({u,x:0,z:0}));
  const onLine=c=>{let on=false;for(const e of ends){e.x=c.x+e.u*cos(c.yaw);e.z=c.z-e.u*sin(c.yaw);if(find(e.x,e.z) && F.d<2.9 && !under(e,Y[F.i]))on=true;}return on;};
  function who() {
    bodies.length=0;
    if(!riding){bodies.push(s);if(dog.ready)bodies.push(dog.state);}
    const g=gus?.();if(g?.active)bodies.push(g.state);
    const m=tales?.mare?.h;if(m)bodies.push(m);
    const c=motor?.()?.car;if(c && onLine(c))bodies.push(...ends);
  }
  const under=(b,y)=>y-ground(b.x,b.z)>2.7;
  // Metres of clear line in front of the engine.
  function clear() {
    let best=1e9;
    for(const b of bodies) {
      if(!find(b.x,b.z) || F.d>2.9 || under(b,Y[F.i]))continue;
      const d=apart(F.s*DS,p);if(d>-1 && d<best)best=d;
    }
    // Lying where he fell, close by it: it waits for him to get up.
    if((s.crash || s.fall) && find(s.x,s.z) && F.d<6 && away<20)best=0;
    return best;
  }
  function snap() {                                              // to where the timetable has it, but never onto him
    p=should();v=0;at_=null;waited=0;
    for(let k=0;k<6 && find(s.x,s.z) && F.d<14;k++){const d=apart(F.s*DS,p);if(d>-LONG-20 && d<70)p=go(p-60);else break;}
    const stop=STOPS.find(q=>abs(apart(q.p,p))<.6);if(stop){at_=stop;p=stop.p;}
    else {const q=go(p-HOME);v=min(LIMIT[floor(q/DS)],sqrt(2*BRAKE*min(...STOPS.map(o=>go(o.p-p)))));}
    left=null;asked=null;
  }
  function drive(dt) {
    const held=quests.cur || story2.mare.where==='following' || tales?.dawn?.busy;
    // Every half second, and only well out of sight: put right whatever has made it late.
    if((tick-=dt)<0 || fresh) {
      tick=.5;const now=range(s.x,s.z),k=motor?.();
      // A car left on the rails is moved off them once he is well away, or the train would wait there for good.
      if(k && !k.driving && hypot(k.car.x-s.x,k.car.z-s.z)>260 && onLine(k.car)){const c=k.car;
        out:for(let r=4;r<40;r+=2)for(let a=0;a<12;a++){const x=c.x+r*cos(a*PI/6),z=c.z+r*sin(a*PI/6);if(line.near(x,z)>5.5 && bank(x,z)>4 && k.open(x,z,c.yaw)){k.put(x,z,c.yaw);break out;}}}
      if(fresh){snap();fresh=false;}
      else if(!riding && now>560) {
        const to=held?HOME:should();
        if(abs(apart(to,p))>6 && range(s.x,s.z,to)>560){if(held){p=HOME;v=0;at_=STOPS[0];waited=0;}else snap();}
      }
    }
    // The next stop, and how fast it may be going here.
    let gap=1e9,next=null;for(const q of STOPS)if(q!==left){const d=go(q.p-p);if(d<gap){gap=d;next=q;}}
    if(left && abs(apart(p,left.p))>20)left=null;
    const q=go(p-HOME)/DS;let cap=dare.cap(LIMIT[floor(q)]*(late>4?1.07:1)),free=1e9;
    if(at_) {
      waited+=dt;cap=0;
      const over=(()=>{let t=since()-at_.leaves;t=((t%LAP)+LAP)%LAP;return t>LAP/2?t-LAP:t;})(),running=daylight.t!==lastT;
      if(!held && !keep && waited>9 && (over>=0 || !running && waited>40 || waited>110)){left=at_;late=over;at_=null;waited=0;horn.toot([[.35,.2],[.5,0]],away);}
    } else {
      cap=min(cap,sqrt(2*BRAKE*max(0,gap-.05))+.05);
      if(asked!==null){const d=go(asked-p);cap=min(cap,d>LEN-30?0:sqrt(2*1.1*max(0,d-.05))+.05);}
      free=clear();if(free<200)cap=min(cap,sqrt(2*2.4*max(0,free-5)));
      if(held && away<260 || keep)cap=0;
    }
    const was=v;
    if(v<cap)v=min(cap,v+PULL*(riding && v<3?1.6:1)*dt);else v=max(cap,v-(free<200?max(2.6,v*v/(2*max(.4,free-4))):1.25)*dt);
    slowing=was-v>.3*dt && v>.2 && v<7?min(1,(7-v)/5):0;work=mix(work,v>was+.05*dt?1:v>1?.35:.1,min(1,2*dt));
    let step=v*dt;if(free<200)step=min(step,max(0,free-2.4));if(step<v*dt)v=0;
    if(!at_ && gap<.12 && next){at_=next;p=next.p;v=0;step=0;waited=0;stood=0;}
    p=go(p+step);gone+=step;lastT=daylight.t;
    // Whistle: at a trail, at anyone on the line.
    const near=crossings.findIndex(c=>{const d=go(c.p-p);return d<150 && d>40;});
    if(near>=0 && near!==told && v>3){told=near;horn.toot([[1.1,.35],[1.1,.35],[.4,.3],[1.7,0]],away);}else if(near<0)told=-1;
    worry-=dt;
    if(free<95 && !at_){if(worry<0){worry=v>1?2.6:9;horn.toot(v>1?[[.3,.12],[.3,.12],[.3,.12],[.6,0]]:[[.4,.2],[.4,0]],away);}if(v<.3)scared+=dt;}
    else scared=max(0,scared-dt*.2);
    if((v>.2 && v<4.5 && (gap<60 || left)) || free<60 && !at_)horn.ring(dt,away);
  }

  // ── nothing gets inside it ──
  // Pushed out to the side he is on. Running into it stops him, the way a wall does at a walk: it is never a wreck.
  const PROBES=[1.15,.55,0,-.6,-1];let bump=0;
  function fend(b,reach,wide,isHorse) {
    if(under(b,loco.y) && hypot(b.x-loco.x,b.z-loco.z)<LONG+10 && find(b.x,b.z) && under(b,Y[F.i]))return;
    const c=cos(b.yaw),n=sin(b.yaw);let ox=0,oz=0,most=0;
    for(let i=0;i<cars.length;i++) {
      const k=cars[i];if(hypot(k.x-b.x,k.z-b.z)>k.long/2+4)continue;
      const lat0=(b.x-k.x)*k.n+(b.z-k.z)*k.c,a=k.long/2+(i?GAP/2:.55),e=k.long/2+(i<cars.length-1?GAP/2:.1);
      for(const f of PROBES) {
        const x=b.x+c*f*reach-k.x,z=b.z-n*f*reach-k.z,u=x*k.c-z*k.n,w=x*k.n+z*k.c,r=1.46+wide;
        if(u>a+wide || u<-e-wide || abs(w)>r)continue;
        const out=r-abs(w),fore=i?1e9:a+wide-u,aft=i<cars.length-1?1e9:u+e+wide,deep=min(out,fore,aft);
        if(deep<=most)continue;most=deep;
        const g=deep===out?sign(lat0||w):0,h=deep===fore?1:deep===aft && !g?-1:0;
        ox=deep*(g*k.n+h*k.c);oz=deep*(g*k.c-h*k.n);
      }
    }
    if(!most)return;
    if(b.vx!==undefined) {                                                 // the car: shoved off sideways, with a knock
      const x=ox/most,z=oz/most,hit=-(b.vx*x+b.vz*z);b.x+=ox;b.z+=oz;
      if(hit>0){b.vx+=1.15*hit*x;b.vz+=1.15*hit*z;if(hit>1.5 && bump<=0){bump=.8;sound('thud_b',min(.7,.2+hit*.05),.7);}}
      return;
    }
    const into=-(c*ox-n*oz)/most*b.v;                                      // how fast he was going at it
    b.x+=ox;b.z+=oz;
    if(into>.7) {
      if(!isHorse){b.v=0;return;}
      b.v=0;gait(0);if(bump<=0){bump=1.2;sound('thud_b',min(.7,.2+into*.06),.8);if(into>3)sound('snort',.6);}
    }
  }

  // The camera usually looks at him from one side, and a train can come between: then it goes round to his side of the line.
  let dragging=false;canvas.addEventListener('pointerdown',()=>{dragging=true;});for(const e of ['pointerup','pointercancel'])addEventListener(e,()=>{dragging=false;});
  function unhide(dt) {
    if(dragging || film.active || film.scene || s.crash || s.fall)return;
    const e=camera.position,hy=ground(s.x,s.z)+1.4;if(hypot(e.x-s.x,e.z-s.z)>30)return;
    for(const k of cars) {
      if(hypot(k.x-s.x,k.z-s.z)>k.long/2+20 || k.y-hy>1.3)continue;
      const w0=(s.x-k.x)*k.n+(s.z-k.z)*k.c,q=sign(w0),w1=((e.x-k.x)*k.n+(e.z-k.z)*k.c)*q;if(w1>2)continue;
      const t=clamp((abs(w0)-1.5)/max(.1,abs(w0)-w1),0,1),x=s.x+(e.x-s.x)*t-k.x,z=s.z+(e.z-s.z)*t-k.z;
      if(abs(x*k.c-z*k.n)>k.long/2+.8 || hy+(e.y-hy)*t>k.y+4.5)continue;
      const now=atan2(e.z-s.z,e.x-s.x),d=wrap(atan2(q*k.c,q*k.n)-now),a=sign(d)*min(abs(d),2.6*dt),c=cos(a),n=sin(a),dx=e.x-s.x,dz=e.z-s.z;
      e.x=s.x+dx*c-dz*n;e.z=s.z+dx*n+dz*c;e.y=max(e.y,ground(e.x,e.z)+.8);return;
    }
  }

  // ── riding on the flatcar ──
  const ask=document.createElement('button');ask.id='board';ask.className='act';ask.hidden=true;film.host.append(ask);
  const label=t=>{if(ask.dataset.t!==t){ask.dataset.t=t;ask.innerHTML=t+(t.endsWith('…')?'':' <kbd>Enter</kbd>');}};
  const deckAt=(x,z)=>{
    const u=(x-flat.x)*flat.c-(z-flat.z)*flat.n,w=(x-flat.x)*flat.n+(z-flat.z)*flat.c;
    return abs(u)<flat.long/2+.8 && abs(w)<1.9?flat.y+DECK+u*Math.tan(flat.pitch):-Infinity;
  };
  const him={x:0,z:0,yaw:0};
  const spotOn=(u,w,o)=>{const k=cos(flat.pitch);o.x=flat.x+flat.c*u*k+flat.n*w;o.z=flat.z-flat.n*u*k+flat.c*w;o.yaw=flat.yaw;return o;};
  function carry() {
    spotOn(SPOT,0,him);
    if(hypot(s.x-ride.x,s.z-ride.z)>4)return drop();                                                          // something else has moved him
    if((film.scene || quests.cur) && !moving) {                                                               // the story wants him: straight down, wherever that can be
      for(let d=0;d<160;d+=4)for(const q of [p-d,p+d]){const to=landing(go(q));if(to){const both=dog.pace===dogsPlace;drop();put(to.x,to.z,to.yaw);s.supY=null;if(both)dog.jump(to.x-1.9*cos(to.yaw),to.z+1.9*sin(to.yaw),to.yaw);return;}}
    }
    const dx=him.x-s.x,dz=him.z-s.z,a=wrap(him.yaw-s.yaw),c=cos(a),n=sin(a);
    // His feet are planted in the world, so they are carried along with the boards they are on.
    for(const l of horse.legs)for(const q of [l.lock,l.gNow,l.p0]){const x=q.x-s.x,z=q.z-s.z;q.x=s.x+x*c+z*n+dx;q.z=s.z-x*n+z*c+dz;}
    s.x=him.x;s.z=him.z;s.headF+=a;s.yaw=him.yaw;s.v=0;s.steer=0;s.flight=null;s.turnTo=null;s.omegaF=0;s.supY=null;
    if(s.gait){gait(0);if(v<1.2)off();}
    horse.idle.still=0;if(horse.idle.id)Object.assign(horse.idle,{id:0,w:0,out:false,hold:null,next:12});
    ride.x=s.x;ride.z=s.z;
  }
  const ride={x:0,z:0},beside={x:0,z:0,yaw:0,v:0};
  const dogsPlace=()=>{spotOn(1.75,.55,beside);beside.yaw+=.35;beside.v=0;return beside;};
  const able=()=>!motor?.()?.driving && !quests.cur && !quests.busy && !film.active && !film.scene && story2.mare.where!=='following' && !(story2.mare.where==='barn' && !story2.ending) && !s.crash && !s.fall && !s.flight && !s.swim && !dog.active && !gus?.()?.active && !fun.digs?.dig && document.getElementById('journal').hidden && document.getElementById('act').hidden;
  const pause=secs=>new Promise(r=>setTimeout(r,secs*1000));
  async function board() {
    if(moving || riding)return;
    moving=keep=true;ask.hidden=true;gait(0);await film.fade(1,.3);
    if(able()) {
      for(let i=0;i<120 && v>0;i++)await pause(.03);
      riding=true;asked=null;track.clear(true);line.deck=deckAt;pose();spotOn(SPOT,0,him);put(him.x,him.z,him.yaw);Object.assign(ride,{x:him.x,z:him.z});s.supY=null;
      if(dog.ready && !dog.post && !dog.pace)dog.pace=dogsPlace;        // unless he has been told to wait somewhere
      seat(true);sound('board',.5);await pause(.15);
    }
    moving=keep=false;await film.fade(0,.5);
    if(riding && dog.pace===dogsPlace && !seen.trainRide){seen.trainRide=1;saveStory();speech='I caught it. I don’t know what happens now.';}
  }
  // Clear, walkable ground beside where the flatcar is, or would be: null if there is none.
  const box=[];
  function landing(q) {
    place(q-flat.off+flat.base,front);place(q-flat.off-flat.base,rear);
    const x=(front.x+rear.x)/2,z=(front.z+rear.z)/2,y=(front.y+rear.y)/2,l=hypot(front.x-rear.x,front.z-rear.z),c=(front.x-rear.x)/l,n=(front.z-rear.z)/l,keepDeck=line.deck;line.deck=null;
    let best=null,least=1e9;
    for(const lat of [3.9,-3.9,5,-5,6.5,-6.5,8.5,-8.5])for(const u of [0,-3,3,-6,6,-9]) {
      const a=x+c*u-n*lat,b=z+n*u+c*lat,g=ground(a,b),cost=abs(lat)+.3*abs(u)+2*abs(g-y);
      if(cost>=least || abs(g-y)>2.4 || bank(a,b)<3 || line.near(a,b)<3.3)continue;
      let ok=true;for(const [i,j] of [[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]])if(!walkable(a+i,b+j) || woods.blocked(a+i,b+j) || line.near(a+i,b+j)<2.4)ok=false;
      box.length=0;if(!ok || nearby(a,b,1.5,box).length)continue;
      // and a way on from there, not a pen
      let ways=0;for(let k=0;k<8;k++){const e=a+4*cos(k*PI/4),f=b+4*sin(k*PI/4);box.length=0;if(walkable(e,f) && !nearby(e,f,.7,box).length && !woods.blocked(e,f))ways++;}
      if(ways<4)continue;
      best={x:a,z:b,lat,yaw:atan2(-n,c)-sign(lat)*.8};least=cost;
    }
    line.deck=keepDeck;return best;
  }
  function drop() {riding=false;asked=null;line.deck=null;track.clear(false);if(dog.pace===dogsPlace)dog.pace=null;seat(false);ask.hidden=true;}
  async function off() {
    if(moving || !riding)return;
    if(v<1.2) {
      const spot=landing(p);
      if(spot) {
        moving=keep=true;ask.hidden=true;await film.fade(1,.3);
        for(let i=0;i<200 && v>0;i++)await pause(.03);
        if(riding){const to=landing(p)??spot,both=dog.pace===dogsPlace;drop();put(to.x,to.z,to.yaw);s.supY=null;
          if(both){const c=cos(to.yaw),n=sin(to.yaw);let d=[to.x-c*1.9,to.z+n*1.9];for(const [f,w] of [[-1.9,1.2],[-1.9,-1.2],[1.6,1.5],[1.6,-1.5],[0,1.5]]){const x=to.x+c*f+n*w,z=to.z-n*f+c*w;box.length=0;if(walkable(x,z) && line.near(x,z)>2.4 && !nearby(x,z,.5,box).length){d=[x,z];break;}}dog.jump(d[0],d[1],to.yaw);}
          sound('hoof_a',.5,.9);save();}
        keep=false;moving=false;await film.fade(0,.45);return;
      }
    }
    // Still going: the driver pulls up at the first place with good ground beside it.
    if(asked===null){const stop=v*v/2.2+4;for(let d=stop;d<1400;d+=4)if(landing(go(p+d))){asked=go(p+d);break;}}
  }
  const save=()=>saveStory();
  ask.onclick=e=>{e.stopPropagation();riding?off():board();};
  addEventListener('keydown',e=>{if(e.key==='Enter' && !e.repeat && !ask.hidden && !moving && !e.target.closest?.('button,input,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();riding?off():board();}},true);
  const spot=new T.Vector3();
  function button() {
    let on=false;
    if(!moving && !film.scene) {
      if(riding){on=true;label(asked!==null?'Stopping…':'Get off');}
      else if(away<30 && v<1.2 && abs(s.v)<3 && (at_ && since2()>4 || !at_) && able()) {
        const x=s.x-flat.x,z=s.z-flat.z,u=x*flat.c-z*flat.n,w=x*flat.n+z*flat.c;on=abs(u)<flat.long/2+1.5 && abs(w)<6.5 && abs(ground(s.x,s.z)-flat.y)<2.2;label('Ride the train');
      }
    }
    if(ask.hidden===on)ask.hidden=!on;
    if(on){spot.set(s.x,(riding?flat.y+DECK:ground(s.x,s.z))+2.75,s.z).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight;ask.style.left=clamp((spot.x+1)*w/2,90,w-90)+'px';ask.style.top=clamp((1-spot.y)*h/2,196,h-140)+'px';}
  }
  // Not when it is just about to go.
  const since2=()=>{let t=at_.leaves-since();t=((t%LAP)+LAP)%LAP;return t>LAP/2?99:t;};

  // ── what the dog has to say about it ──
  let speech=null;
  function remarks(dt) {
    if(quests.cur || quests.busy || film.active || film.scene || fun.line || dog.active || !dog.ready || motor?.()?.driving)return;
    if(speech){if(!moving && (look+=dt)>1.2){fun.say('The dog',speech,null);speech=null;look=0;}return;}
    if(riding || moving)return;
    const d=hypot(dog.state.x-s.x,dog.state.z-s.z);if(d>14)return;
    if(!seen.trainSeen && away<75 && v>3){seen.trainSeen=1;saveStory();fun.say('The dog','I’ve decided not to chase that one.',null,.3);}
    else if(seen.trainSeen && !seen.raced && !seen.dared && away<45 && v>6 && (dare.course(p,1)!==null || dare.course(p,-1)!==null)){seen.dared=1;saveStory();fun.say('The dog','I bet you’re faster than that. Not into it. Next to it.',null,.3);}
    else if(!seen.trainStop && scared>2.5 && away<40){seen.trainStop=1;saveStory();fun.say('The dog','It stopped. It’s scared of me.',null,.2);}
  }

  // ── how it looks ──
  const day=new T.Color(0x35484f),warm=new T.Color(0xffc566),off_=new T.Color(0xe9e2cc),bright=new T.Color(0xfff0c8),dim=new T.Color(0x5a1a15),hot=new T.Color(0xff3a22);
  function show(dt) {
    const seenFrom=away<1100;root.visible=seenFrom;puffU.now.value+=dt;
    if((smoking-=dt)<0)smoke.visible=false;else smoke.visible=true;
    if(!seenFrom)return;
    for(const c of cars){c.g.position.set(c.x,c.y,c.z);c.g.rotation.set(0,c.yaw,c.pitch);if(v>.5){c.g.rotation.x=.006*sin(gone*.31+c.off);c.g.position.y+=.012*sin(gone*.7+c.off*2);}c.g.updateMatrixWorld(true);}
    const close=away<210;rounds.visible=drivers.visible=steel.visible=close;if(close)turnWheels();
    const now=daylight.now,k=now?.lamps??0,l=puffU.light.value;
    glass.color.copy(day).lerp(warm,k);lamp.color.copy(off_).lerp(bright,k);tail.color.copy(dim).lerp(hot,k);
    beam.visible=pool.visible=k>.02;beam.material.uniforms.power.value=pool.material.uniforms.power.value=k;
    if(now){const d=now.day??1;l.setRGB(.11+.8*d,.12+.79*d,.15+.79*d).lerp(warm,.12*d*(now.golden??0));}
    // One puff to every beat while they can be told apart, then a steady trail.
    const beats=gone*4/(2*PI*DRIVE);
    if(floor(beats)!==beat && v>.1) {
      if(floor(beats)%max(1,round(v/3.4))===0){from(loco,4.35,4.45,0);const d=.72-.22*work;puff(V.x+.1*random(),V.y,V.z,loco.c*v*.55+random()-.5,3.2+2.4*work,-loco.n*v*.55+random()-.5,3.4+2*random(),.5+.2*work,d+.12*random());}
      beat=floor(beats);
      if(v<3 && work>.6 && away<160)for(const q of [-1,1]){from(loco,4.2,.5,q*1.3);puff(V.x,V.y,V.z,loco.n*q*3.2,.5,loco.c*q*3.2,1.1,.32,.95);}
    } else if(v<.1 && (look2-=dt)<0){look2=.55+.4*random();from(loco,4.35,4.4,0);puff(V.x,V.y,V.z,.1,.9,.1,3.6,.34,.7);if(at_ && away<120 && random()<.35){from(loco,3.6,.5,random()<.5?1.5:-1.5);puff(V.x,V.y,V.z,.3*random(),.4,.3*random(),1.8,.4,.95);}}
  }
  let look2=0;

  // ── first to the flag ──
  const dare=race({scene,camera,film,horse,dog,fun,quests,woods,view,sound,toot:list=>horn.toot(list,away),loco:()=>loco,seen,save,busy:()=>!!(quests.busy || film.scene || story2.ending),
    track:{at:place,apart,go,stops:STOPS,limit:q=>LIMIT[floor(go(q-HOME)/DS)],own:()=>own()}});
  function update(dt) {
    if(!(dt>0))return;
    bump-=dt;who();
    drive(dt);pose();
    away=1e9;for(const c of cars)away=min(away,max(0,hypot(c.x-s.x,c.z-s.z)-c.long/2));
    if(riding)carry();
    if(riding && !moving && asked!==null && v<.05 && abs(apart(asked,p))<1){if(!landing(p))asked=null;off();}          // pulled up where he asked: down he gets
    const auto=motor?.(),driving=!!auto?.driving;
    if(!riding && !driving && away<40){if(!s.crash && !s.fall)fend(s,1,.42,true);}
    if(driving && away<60)fend(auto.car,2.1,.95,false);
    if(!riding && !driving && dog.ready && away<120)fend(dog.state,.42,.22,false);
    const g=gus?.();if(g?.active)fend(g.state,.2,.35,false);
    if(!riding && !moving && !driving && away<30)unhide(dt);
    track.update(s.x,s.z);show(dt);
    const ex=loco.x-camera.position.x,ez=loco.z-camera.position.z,e=camera.matrixWorld.elements,far=hypot(ex,ez);
    horn.update(dt,far,far>1?(ex*e[0]+ez*e[2])/far:0,v,work,slowing);
    button();dare.update(dt,{p,v,away,calm:!riding && !moving && !driving && !quests.cur && !quests.busy && !film.active && !film.scene && !dog.active && !story2.ending && story2.mare.where!=='following' && !(s.crash || s.fall)});if(!dare.on)remarks(dt);
  }
  // For sleep.js: the station he is standing at, and when to be there for the next train: how many real seconds off, that
  // hour as a fraction of the day, and a point up the line it comes from. And the train put back where the clock has it.
  function next(x,z) {
    if(riding || moving || v<.1 && away<70)return null;
    for(const o of STOPS) {
      place(o.p-20,point);if(hypot(point.x-x,point.z-z)>34)continue;
      const lead=o.wait+26,secs=(((o.leaves-lead-since())%LAP)+LAP)%LAP;
      if(away<260 && v>.1 || secs>LAP-lead-6)return null;                                   // it is here, or as good as
      const t=hour(real(daylight.t)+secs)/24;place(o.p-90,point);return {id:o.id,secs,t,from:[point.x,point.z]};
    }
    return null;
  }
  const resync=()=>{fresh=true;tick=0;};
  const hail=()=>horn.toot([[.34,.16],[.34,.16],[.95,0]],away);                               // back to a horse who called (neigh.js)
  return {update,next,resync,hail,get where(){return loco.g.position;},race:dare,get riding(){return riding;},get near(){return riding || away<260;},get p(){return p;},get v(){return v;},get away(){return away;},get stop(){return at_?.id??null;},get asked(){return asked;},get scared(){return scared;},get moving(){return moving;},
    cars,times,stops:STOPS,crossings,track,should,landing,length:LEN,long:LONG,flat,ask,put(q,speed=0){p=go(q);v=speed;at_=STOPS.find(o=>abs(apart(o.p,p))<.3)??null;waited=0;left=null;asked=null;fresh=false;tick=3;},          // (put, and the rest here: for the tests)
    near2:(x,z)=>line.near(x,z)};
}
