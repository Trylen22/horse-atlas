// What grows on the forest floor: ferns and toadstools. Shapes only; scenery.js scatters them with the flowers' material,
// so they carry its `part` (1: takes the instance's tint) and bow to the same wind.
import * as T from 'three';
const {PI,sin,cos,max}=Math,TAU=2*PI,V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);

class Shape {
  constructor(){this.p=[];this.n=[];this.c=[];this.k=[];}
  tri(corners,colours,soft=.7) {           // normals lean to the sky, so a bank of ferns is lit as one soft surface
    const [a,b,c]=corners,n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();if(n.y<0)n.negate();n.lerp(up,soft).normalize();
    corners.forEach((v,i)=>{const l=colours[i];this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(...(l.length?l:[l,l,l]));this.k.push(1);});
  }
  geometry() {
    const g=new T.BufferGeometry();
    for(const [name,list,size] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['part',this.k,1]])g.setAttribute(name,new T.Float32BufferAttribute(list,size));
    return g;
  }
}

// A shuttlecock of arching fronds, about as wide as it is high (1). `fine` has every leaflet; the other is for a distance.
export function fern(fine) {
  const m=new Shape(),fronds=9;
  for(let i=0;i<fronds;i++) {
    const a=i*2.39996,d=V(cos(a),0,sin(a)),w=V(-d.z,0,d.x),steep=i%3===0?1.5:i%3===1?1.15:.9,reach=(i%3===0?.46:.68)*(.9+.05*(i%4));
    const on=t=>V(d.x*reach*(t+.15*t*t),steep*t-.86*steep*t*t*(i%3===0?.72:.9),d.z*reach*(t+.15*t*t)),wide=t=>.21*sin(PI*Math.pow(.10+.90*t,.62))+.012;
    if(!fine) {
      for(const s of [-1,1]) {
        const mid=on(.42).addScaledVector(w,s*.17);mid.y-=.03;
        m.tri([on(.05),mid,on(.62)],[.42,.85,.9]);m.tri([mid,on(1),on(.62)],[.85,1.15,.9]);
      }
      continue;
    }
    for(let k=0;k<4;k++){const s=w.clone().multiplyScalar(.010*(1-k*.2));m.tri([on(k/4).sub(s),on(k/4).add(s),on((k+1)/4)],[.45,.45,.6]);}
    for(let k=0;k<11;k++) {
      const t=.13+.082*k,l=wide(t);
      for(const s of [-1,1]) {
        const tip=on(Math.min(1,t+.06)).addScaledVector(w,s*l);tip.y-=.05*l/.2+.01*(k%2);
        m.tri([on(t-.032),on(t+.040),tip],[.50+.35*t,.62+.40*t,1.0+.28*t]);
      }
    }
    m.tri([on(.96).addScaledVector(w,-.012),on(.96).addScaledVector(w,.012),on(1.05)],[1.1,1.1,1.3]);
  }
  return m.geometry();
}

// Three red caps with pale spots on cream stems, the tallest 1 high.
export function toadstools() {
  const m=new Shape(),cream=[.86,.76,.58],shade=[.50,.42,.30],red=[.62,.035,.018],deep=[.30,.014,.010],spot=[.95,.88,.76];
  for(const [x,z,h,R] of [[0,0,1,.52],[.62,.30,.62,.36],[-.30,.58,.42,.27]]) {
    const at=(a,r,y)=>V(x+cos(a)*r,y,z+sin(a)*r),n=9,dome=t=>[R*sin(t*PI/2),h-.42*R*(1-cos(t*PI/2))*2.0];
    for(let i=0;i<6;i++){const a=i*TAU/6,b=(i+1)*TAU/6,r=R*.24;m.tri([at(a,r*1.35,0),at(b,r*1.35,0),at(b,r,h*.9)],[shade,shade,cream],.2);m.tri([at(a,r*1.35,0),at(b,r,h*.9),at(a,r,h*.9)],[shade,cream,cream],.2);}
    for(let i=0;i<n;i++) {
      const a=i*TAU/n,b=(i+1)*TAU/n,[r1,y1]=dome(.5),[r2,y2]=dome(1),lip=y2-.02;
      m.tri([V(x,h,z),at(a,r1,y1),at(b,r1,y1)],[red,red,red],.35);
      m.tri([at(a,r1,y1),at(a,r2,y2),at(b,r2,y2)],[red,deep,deep],.35);m.tri([at(a,r1,y1),at(b,r2,y2),at(b,r1,y1)],[red,deep,red],.35);
      m.tri([at(a,R*.2,lip+.06),at(a,r2,lip),at(b,r2,lip)],[shade,cream,cream],.1);m.tri([at(a,R*.2,lip+.06),at(b,r2,lip),at(b,R*.2,lip+.06)],[shade,cream,shade],.1);
    }
    for(let i=0;i<7;i++) {
      const t=i?.42+.3*(i%2):.05,a=i*2.4+x*9,[r,y]=dome(t),c=at(a,r,y+.022*R/.5),s=R*(i%2?.10:.13),e=V(-sin(a),0,cos(a)).multiplyScalar(s),f=V(cos(a)*.85,-.55*t,sin(a)*.85).multiplyScalar(s);
      const q=[c.clone().add(e),c.clone().add(f),c.clone().sub(e),c.clone().sub(f)];
      m.tri([q[0],q[1],q[2]],[spot,spot,spot],.5);m.tri([q[0],q[2],q[3]],[spot,spot,spot],.5);
    }
  }
  return m.geometry();
}
