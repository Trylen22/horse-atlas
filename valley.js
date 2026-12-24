// Metres in the farm's frame. North is -Z. All the streams meet at -1 m.
import * as T from 'three';
import {deck,near as onCourse} from './course.js';

export const places = {
  farm:[0,0], mill:[0,-560], homestead:[-904,-612], orchard:[757,-471],
  meadow:[-870,-1240], lake:[-96,-1240], creek:[920,-1210],
  forest:[-866,-1860], lookout:[-1040,-2360], falls:[480,-2040],
  hidden:[480,-2330], upper:[1080,-1880], ridge:[-295,-2500],
  church:[-226,-408], pump:[425,-388], siding:[1055,-860], mine:[-148,-1613],
  camp:[348,-1312], boathouse:[-442,-1240], fold:[-429,-230]
};
// Room around the places of outposts.js: no trees, boulders, bales or old walls inside.
const yards=[['church',4,0,17],['pump',2,4,24],['siding',0,0,17],['siding',-2,-20,15],['siding',-2,20,15],['mine',6,3,21],['camp',-3,2,15],['boathouse',2,0,16],['fold',0,8,27]];
export const yard=(x,z)=>yards.some(([n,a,b,r])=>(x-places[n][0]-a)**2+(z-places[n][1]-b)**2<r*r);
// The railway (train.js) fills this in: metres from its rails, the cut and fill it makes in the ground under them, and
// the deck of the flatcar while he is riding on it.
export const line={near:()=>99,worn:()=>99,bed:null,deck:null};
const {sin,cos,abs,min,max,sqrt}=Math;
const mix=(a,b,k)=>a+(b-a)*k;
export function ramp(a,b,x) {
  const k=min(1,max(0,(x-a)/(b-a)));
  return k*k*(3-2*k);
}
function hill(x,z,a,b,w,d=w) {
  const u=(x-a)/w,v=(z-b)/d;
  return ramp(1,0,sqrt(u*u+v*v));
}
function hash(x,z) {
  let h=Math.imul(x,374761393)+Math.imul(z,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export function noise(x,z,size) {
  x/=size; z/=size;
  const a=Math.floor(x),b=Math.floor(z),u=ramp(0,1,x-a),v=ramp(0,1,z-b);
  return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
export function forest(x,z) {
  return max(ramp(140,290,z),ramp(.08,.38,hill(x,z,-830,-1860,790,535)),
    .94*hill(x,z,1250,-850,330,760),.88*hill(x,z,-1250,-290,360,690));
}
export function meadow(x,z) {
  return max(hill(x,z,-870,-1240,600,515),hill(x,z,1080,-1880,425,390));
}
export function gorge(z) { return -1460+34*sin(z*.009)+19*sin(z*.025); }
export function east(z) { return 1460+48*cos(z*.008)+25*sin(z*.027); }
export function north(x) { return -2630+65*cos(x*.009)+25*sin(x*.03); }

// The pond widens upstream (east) of the wheel. Gentle banks mark the fords.
export function millRun(x) {
  return -560+ramp(28,160,abs(x))*(52*sin(x/138)+19*sin(x/41)+6*sin(x/17));
}
export function willow(z) {
  return 920+ramp(8,90,abs(z+1210))*(69*sin(z/112)+22*sin(z/37)+9*cos(z/14));
}
function outlet(z) {return -96+88*sin((z+1240)/310)+29*sin(z/51)+370*ramp(-1090,-631,z);}
function inlet(z) {const u=z+1720;return 480-ramp(-1995,-1350,z)*(520+ramp(38,150,abs(u))*(48*sin(z/72)+7*sin(z/18)));}
export function lake(x,z) {
  const u=(x+96)/302,v=(z+1240)/232;
  return (sqrt(u*u+v*v)-1)*242+18*sin(x*.022+z*.014)+10*sin(z*.042)+8*cos(x*.051);
}
// Signed metres from the closest bank. Distance fields also drive rushes, mud and sound.
export function bank(x,z) {
  let d=lake(x,z);
  if (z>-1180) {
    d=min(d,max(abs(z-millRun(x))-7,x-960),
      (Math.hypot((x-59)*.66,z+545)-26),max(abs(x-outlet(z))-6,z-millRun(x),-1160-z));
  }
  if(z<-1080) d=min(d,max(abs(x-inlet(z))-5,-2031-z,z+1240),Math.hypot(x-480,z+2014)-23);
  return min(d,max(abs(x-willow(z))-8,-1580-z,z-millRun(x)),Math.hypot(x-willow(-1580),z+1580)-16);
}
Object.assign(places,{westFord:[-570,millRun(-570)],southFord:[outlet(-830),-830],northFord:[inlet(-1720),-1720]});
export function ford(x,z) {
  return max(hill(x,z,920,-1210,45,25),hill(x,z,-570,millRun(-570),30,60),
    hill(x,z,outlet(-830),-830,55,22),hill(x,z,inlet(-1720),-1720,52,21));
}
export const inBridge=(x,z)=>abs(x)<3.6 && abs(z+560)<13;
export function passage(z) {return 486+7*sin((z+2040)*.052);}
export const inPass=(x,z)=>z<-2034 && z>-2200 && abs(x-passage(z))<4;

// Bare terrain and the walkable surface differ only under the bridge, jetty and course.
export function ground(x,z) {
  const apron=max(abs(x)-55,abs(z)-39);
  if(apron<=0) return 0;
  const wall=max(x-east(z),north(x)-z);
  const rock=noise(x,z,109)*.59+noise(x,z,42)*.28+noise(x,z,15)*.13;
  const highland=ramp(-1770,-2540,z);
  const folds=wall>-183?Math.abs(noise(x,z,71)-.5)+.52*Math.abs(noise(x,z,29)-.5):0;
  let y=2+23*noise(x,z,220)+6*noise(x,z,85)+1.3*noise(x,z,24)
    +.26*noise(x,z,7)+17*sin(x*.009)*sin(z*.007)*noise(x,z,410);
  y*=1-.86*meadow(x,z);
  y+=56*hill(x,z,890,-466,392,340)+31*hill(x,z,-550,-220,397,215)
    +19*hill(x,z,190,-294,147,238)+highland*(55+32*noise(x,z,175)+9*rock)
    +95*hill(x,z,-1040,-2360,440,346)+72*hill(x,z,-295,-2500,540,204)
    +ramp(-183,193,wall)*(56+365*rock-158*folds)+ramp(300,730,z)*(80+160*rock);
  // Shallow branching cuts in the foothill pastures. Ease them out before
  // the marshes, where even a small depression would become open water.
  if(y>4 && z<-90 && z>-1980) {
    const rill=abs(noise(x+9*sin(z*.043),z,123)-.46);
    y-=3.14*ramp(4,12,y)*ramp(.078,0,rill)*ramp(-90,-180,z)*ramp(-1980,-1910,z)
      *(1-meadow(x,z))*ramp(108,186,Math.hypot(x-757,z+471));
  }
  // Ring of granite around the hanging pasture. A winding cleft is roofed with stone.
  if(z<-1980 && abs(x-480)<410) {
    const rim=Math.hypot((x-480)*1.05,(z+2330)*.86);
    const floor=4+5*noise(x,z,110)+.4*noise(x,z,12);
    const notch=ramp(119,54,abs(x-485))*ramp(-2130,-2050,z);
    const ridge=mix(76+rock*84,38+rock*17,notch);
    y=mix(y,mix(floor,ridge,ramp(127,208,rim)),ramp(366,240,rim)*ramp(-2027,-2042,z));
    if(z>-2200) y=mix(y,mix(0,floor,ramp(-2070,-2180,z)),ramp(8,3,abs(x-passage(z))));
  }
  const mill=max(abs(x)-32,abs(z+560)-33);
  y*=ramp(0,80,mill);
  y*=ramp(0,65,apron);
  const d=bank(x,z);
  const shelf=mix(-2.45,-1.18,ramp(.12,.72,ford(x,z)));
  const edge=mix(shelf,-1,ramp(-4,0,d))+ramp(0,5,d);
  if (d<205) {
    // Keep the lip above the falls and flatten the apron on either side of the bridge.
    const cut=125+75*highland;
    y=mix(edge,y,ramp(2,cut,d)+(1-ramp(2,cut,d))*ramp(-2031,-2042,z));
  }
  if(z<-2016 && z>-2080) {
    const lip=ramp(-2016,-2034,z)*ramp(-2080,-2060,z);
    y=mix(y,0,lip*ramp(18,9,abs(x-490)));
  }
  const w=x-gorge(z);
  y=mix(-45+6*rock,y,ramp(0,28,w));
  if(w<-46) y+=ramp(-46,-184,w)*(55+196*rock);
  return line.bed?line.bed(x,z,y):y;
}
export const onPier=(x,z)=>abs(x+96)<1.9 && z>=-1052 && z<=-972;
export function bare(x,z) {
  if(inBridge(x,z)) return .23*ramp(13,10,abs(z+560));
  if(onPier(x,z)) return max(-.09,ground(x,z));
  return ground(x,z);
}
// Dale's course (course.js) is folded into the walkable surface like the bridge deck.
export function height(x,z) {
  const y=bare(x,z),k=line.deck?line.deck(x,z):deck(x,z);
  return k>y?k:y;
}
export function wet(x,z) {return height(x,z)<-1;}
export function waterSound(x,z) {
  return max(.54*ramp(48,-3,bank(x,z)),ramp(98,8,Math.hypot(x-480,z+2040)),ramp(90,20,x-gorge(z)));
}
export function pace(s) {
  const {x,z,yaw}=s;
  const grade=height(x+cos(yaw),z-sin(yaw))-height(x,z);
  return (wet(x,z)?.46:1)*max(.42,1-.56*max(0,grade));
}
// Water is at -1 m. Only the riding horse can cross a submerged bank.
// Keep the gorge, cliffs, bridge trusses and mill machinery solid.
export function immersion(x,z) {
  const h=height(x,z);
  return h< -1.45 && bank(x,z)<0 ? ramp(-1.45,-2.15,h) : 0;
}
export function walkable(x,z,swimmer=false) {
  if(z>298 || x<gorge(z)+25 || x>east(z) || z<north(x)) return false;
  // Buildings, trusses and the wheel pit are solid in either direction.
  if(x>-20.8 && x<-7.4 && z>-581 && z<-569 ||
     x>-18.8 && x<-11.2 && z>-570 && z<-562 ||
     abs(abs(x)-3.43)<.64 && abs(z+560)<10.38 ||
     abs(x+916)<5 && abs(z+620)<4.1 ||
     abs(Math.hypot(x+1040,z+2360)-5)<1 && (abs(x+1040)>1.16 || z<-2360)) return false;
  if(height(x,z)<-1.58) return swimmer && bank(x,z)<0 && x>gorge(z)+30;
  // On the course an edge is a drop he can take (or a side the boxes hold), not a slope.
  if(onCourse(x,z,2)) return true;
  const dx=height(x+.7,z)-height(x-.7,z),dz=height(x,z+.7)-height(x,z-.7);
  // Half in the water he can climb a bank he couldn't walk up dry: without this he swims to the edge and is held there.
  return dx*dx+dz*dz<(swimmer && height(x,z)<.35 ? 5.3 : 1.21);
}
export function contain(s,oldX,oldZ,blocked,swimmer=false) {
  if(blocked?.(s.x,s.z) && !blocked(oldX,oldZ)) {
    const want=Math.hypot(s.x-oldX,s.z-oldZ);
    if(!blocked(oldX,s.z))s.x=oldX;
    else if(!blocked(s.x,oldZ))s.z=oldZ;
    else {s.x=oldX;s.z=oldZ;s.v=0;}
    // Pressed square against a trunk he stops, instead of galloping on the spot.
    if(Math.hypot(s.x-oldX,s.z-oldZ)<.35*want)s.v*=.7;
  }
  if(walkable(s.x,s.z,swimmer)) return;
  if(walkable(oldX,s.z,swimmer)) s.x=oldX;
  else if(walkable(s.x,oldZ,swimmer)) s.z=oldZ;
  else {s.x=oldX;s.z=oldZ;s.v=0;}
}
// Rise over 1 m along (dx,dz). Across a ledge (a step of over .45 m in half
// a metre) only the side he stands on counts, so he doesn't tilt over an edge.
function slope(x,z,dx,dz) {
  if(!onCourse(x,z,1)) return height(x+dx,z+dz)-height(x-dx,z-dz);
  const c=height(x,z),a=c-height(x-dx,z-dz),b=height(x+dx,z+dz)-c;
  if(abs(a)>.45) return abs(b)>.45 ? 0 : 2*b;
  if(abs(b)>.45) return 2*a;
  return a+b;
}
const up=new T.Vector3(0,1,0), normal=new T.Vector3(), tilt=new T.Quaternion();
export function align(group,flight,swim=0,stroke=0) {
  const {x,z}=group.position;
  let y=height(x,z);
  // Use the takeoff-to-landing chord while airborne: don't follow hollows mid-jump.
  if(flight && flight.t>=0 && flight.t<=flight.air) {
    const u=flight.u;
    y=mix(flight.launch,flight.land,u);
  }
  normal.set(-slope(x,z,.5,0),1,-slope(x,z,0,.5)).normalize();
  // Once the water carries his forequarters, the bottom no longer
  // dictates the body's full pitch. Ease out before the muzzle dips.
  if(swim || (!flight && y< -1.2 && bank(x,z)<0))
    normal.lerp(up,max(swim,.65*ramp(-1.2,-1.84,y))).normalize();
  if(swim) {
    // Float at chest depth. Fade the stream bed's tilt as the hooves unload.
    y=mix(y,-2.27+.036*sin(stroke*2),swim);
  }
  group.position.y+=y;
  group.quaternion.premultiply(tilt.setFromUnitVectors(up,normal));
  group.updateMatrixWorld(true);
}

// Survey stakes. Subdivide twice with corner cutting, retaining the ends at junctions.
const orchard=[757,-467],lookout=[-1040,-2350];
const {mill,homestead,meadow:flowers,forest:pines,upper,ridge}=places;
export const trails=[
  [[3,-23],[3.25,-40],[4,-56],[19,-91],[-15,-172],[-58,-260],[-22,-345],[24,-444],[0,-501],[0,-538],mill,[0,-615],[-46,-716],[-55,-856],[-96,-994],[-96,-1047]],
  [[0,-538],[-65,-528],[-192,-420],[-371,-435],[-570,millRun(-570)+67],[-570,millRun(-570)-64],[-704,-677],homestead],
  [[0,-538],[58,-503],[181,-417],[345,-397],[517,-320],[711,-375],orchard],
  [homestead,[-942,-796],[-786,-967],[-918,-1124],flowers,[-782,-1480],[-888,-1705],pines,[-1000,-2060],[-939,-2182],lookout],
  [flowers,[-650,-1254],[-494,-1308],[-432,-1165],[-397,-1005],[-248,-918],[-96,-994]],
  [[-55,-856],[95,-829],[outlet(-830)-74,-830],[outlet(-830)+82,-830],[537,-947],[710,-1043],[850,-1210],[990,-1210],[1150,-1340],[1094,-1670],upper],
  [orchard,[1010,-350],[1180,-420],[1200,-735],[1065,-901],[1097,-1107],[990,-1210]],
  [pines,[-639,-1805],[-520,-1690],[-220,-1623],[47,-1689],[inlet(-1720)-65,-1720],[inlet(-1720)+63,-1720],[503,-1857],[517,-1982],[513,-2026],[494,-2035],[486,-2036]],
  [[517,-1982],[702,-1864],[928,-1811],upper],
  [[537,-947],[348,-1111],[317,-1360],[339,-1537],[inlet(-1720)+63,-1720]],
  [lookout,[-801,-2334],[-623,-2411],[-459,-2372],ridge],
  // Added with outposts.js. Keep new ones at the end: missions and tracks find theirs by number.
  [[-55,-268],[-150,-236],[-300,-206],[-429,-208],[-560,-250],[-600,-345],[-545,-450]],
  [[-222,-434],[-226,-418]],[[1062,-905],[1057,-886],[1052,-868]],[[-142,-1643],[-146,-1626]],[[324,-1316],[338,-1311]],[[-463,-1241],[-448,-1241]],[[425,-362],[424,-374]]
].map(points=>{
  for(let i=0;i<2;i++) {
    const result=[points[0]];
    for(let j=1;j<points.length;j++) for(const k of [.25,.75]) {
      const a=points[j-1],b=points[j];
      result.push([mix(a[0],b[0],k),mix(a[1],b[1],k)]);
    }
    result.push(points.at(-1)); points=result;
  }
  return points;
});
const grid=new Map();
for(const path of trails) for(let i=1;i<path.length;i++) {
  const [x,z]=path[i-1],[a,b]=path[i],dx=a-x,dz=b-z;
  if(!dx && !dz)continue;
  for(let u=Math.floor((min(x,a)-12)/64);u<=(max(x,a)+12)/64;u++)
    for(let v=Math.floor((min(z,b)-12)/64);v<=(max(z,b)+12)/64;v++) {
      const key=u+v*256;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push([x,z,dx,dz,1/(dx*dx+dz*dz)]);
    }
}
export const ring={radius:8};
export const WALLOW=[-26,-542];                       // the mud by the mill (mud.js): no grass in it
export const marshTrail=x=>-1026.9+.36*(x+96);
export function wear(x,z) {
  if(abs(x-WALLOW[0])<13 && abs(z-WALLOW[1])<13)return min(12,laneDistance(x,z)*1.35,max(0,Math.hypot(x-WALLOW[0],z-WALLOW[1])-2.7)*1.35);
  if(abs(x+870)<13 && abs(z+1240)<13)
    return abs(Math.hypot(x+870,z+1240)-ring.radius)*1.72;
  if(x>=-110 && x<=-99)return abs(z-marshTrail(x))*1.6;
  return min(12,laneDistance(x,z)*1.35,line.worn(x,z)*.8);
}
export function trailDistance(x,z) {
  const lines=grid.get(Math.floor(x/64)+256*Math.floor(z/64));
  if(!lines)return 12;
  let best=144;
  for(const [a,b,u,v,k] of lines) {
    const t=min(1,max(0,((x-a)*u+(z-b)*v)*k));
    best=min(best,(x-a-t*u)**2+(z-b-t*v)**2);
  }
  return sqrt(best);
}

// Stream contact shapes with their owner. Coordinates are local to the site,
// tops measured above the surface for the level-space hoof and ragdoll solves.
const solids=new Map();
export function solid(owner,x,z,w,d,top=Infinity,bottom=0) {
  x+=owner.position.x; z+=owner.position.z;
  const box=[x-w/2,x+w/2,z-d/2,z+d/2,top];
  if(bottom)box.bottom=bottom;
  for(let i=Math.floor(box[0]/32);i<=Math.floor(box[1]/32);i++)
    for(let j=Math.floor(box[2]/32);j<=Math.floor(box[3]/32);j++) {
      const id=i+j*256;
      if(!solids.has(id))solids.set(id,new Set());
      solids.get(id).add(box);
      (owner.userData.contacts??=[]).push([id,box]);
    }
  return box;
}
export function release(owner) {
  for(const [id,box] of owner.userData.contacts??[]) {
    const cell=solids.get(id);
    cell.delete(box);
    if(!cell.size)solids.delete(id);
  }
}
export function nearby(x,z,r,out) {
  for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)
    for(let j=Math.floor((z-r)/32);j<=Math.floor((z+r)/32);j++) {
      const cell=solids.get(i+j*256);
      if(!cell)continue;
      for(const b of cell)if(b[0]<x+r && b[1]>x-r && b[2]<z+r && b[3]>z-r && !out.includes(b))out.push(b);
    }
  return out;
}

// The field lanes use metres along the course and metres to the rider's
// right. Both ends work as a start. Keep the main bridle paths clear.
export const lanes=[
  {id:'barrels',x:32,z:-98,length:108,marks:[0,18,36,54,72,90,108]},
  {id:'timber',x:-851,z:-1215,length:120,marks:[0,30,60,90,120]}
];
export function lineAt(lane,d) {
  return lane.id==='barrels'?4*Math.cos(Math.PI*d/18)*ramp(0,18,d)*ramp(lane.length,lane.length-18,d):0;
}
export function laneDistance(x,z) {
  let best=99;
  for(const lane of lanes) {
    const east=lane.id==='timber',dx=x-lane.x,dz=z-lane.z;
    const d=east?dx:-dz,side=east?dz:dx;
    if(d< -25 || d>lane.length+25 || Math.abs(side)>25)continue;
    const u=Math.max(0,Math.min(lane.length,d));
    best=Math.min(best,Math.hypot(d-u,side-lineAt(lane,u)));
  }
  return best;
}
