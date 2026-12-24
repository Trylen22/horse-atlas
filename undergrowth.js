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

// A shuttlecock of arching fronds, about as wide as it is high (1). Each is a blade folded along its stalk, and the
// leaflets are cut out of it as it is drawn (`leaflets`): `uv` is how far along the frond, and how far out from the stalk
// (-1 to 1). `far`: 0 bends in more places, 1 is for a distance, 2 is
// not folded either.
export function fern(far) {
  const m=new Shape(),uv=[],fronds=9,bends=!far?[.03,.15,.29,.44,.60,.77,.90,1]:[.05,.46,1];
  for(let i=0;i<fronds;i++) {
    const a=i*2.39996+.35*sin(i*5.1),d=V(cos(a),0,sin(a)),w=V(-d.z,0,d.x),inner=i%3===0,steep=inner?1.5:i%3===1?1.15:.9,reach=(inner?.46:.68)*(.88+.06*(i%4)),lean=.10*sin(i*3.7);
    const on=t=>V(d.x*reach*(t+.15*t*t),steep*t-.86*steep*t*t*(inner?.72:.9),d.z*reach*(t+.15*t*t)).addScaledVector(w,lean*t*t);
    const wide=t=>(.225*sin(PI*Math.pow(.10+.90*t,.62))+.010)*(t<.1?.3:1);
    // The leaflets are held a little above the stalk near it, and hang at their ends.
    const out=(t,s)=>{const p=on(t).addScaledVector(w,s*wide(t));p.y-=.20*wide(t)+.10*t*wide(t)/.2*(.6+.4*sin(i*2.3+s));return p;},light=t=>.36+.78*Math.pow(t,.8);
    for(let k=0;far===2 && k<bends.length-1;k++) {
      const t=bends[k],u=bends[k+1],A=out(t,-1),B=out(t,1),C=out(u,1),D=out(u,-1);
      m.tri([A,B,C],[light(t)+.1,light(t)+.1,light(u)+.1],.55);uv.push(t,-1,t,1,u,1);
      m.tri([A,C,D],[light(t)+.1,light(u)+.1,light(u)+.1],.55);uv.push(t,-1,u,1,u,-1);
    }
    for(let k=0;far!==2 && k<bends.length-1;k++)for(const s of [-1,1]) {
      const t=bends[k],u=bends[k+1],A=on(t),B=out(t,s),C=out(u,s),D=on(u),end=light(u)+.22,far=light(t)+.22;
      m.tri([A,B,C],[light(t),far,end],.55);uv.push(t,0,t,s,u,s);
      m.tri([A,C,D],[light(t),end,light(u)],.55);uv.push(t,0,u,s,u,0);
    }
  }
  const g=m.geometry();g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g;
}
// Which part of the blade is leaf. Leaflets slant toward the tip, narrow to a point and are lobed; the two sides do not
// meet the stalk at the same places. Too far off to be told apart, they turn into an even thin cover.
export const leaflets=`
  float leaflets(vec2 at,inout vec3 c) {
    float v=abs(at.y),row=at.x*17.+(at.y>0.?.5:0.)-v*(1.5+.9*at.x),blur=max(fwidth(at.x)*17.+fwidth(v)*2.,1e-4);
    float across=fract(row)-.5,half_=.47*(1.-pow(v,2.4)),tooth=1.-abs(sin((v*8.-abs(across)*1.6)*3.1416));
    half_*=1.-.42*tooth*tooth*smoothstep(.35,.10,blur);
    float leaf=clamp((half_-abs(across))/blur+.5,0.,1.);
    leaf=mix(leaf,2.*half_,smoothstep(.45,1.1,blur))*smoothstep(.075,.12,at.x);
    float stalk=clamp((.055+.05*(1.-at.x)-v)/max(fwidth(v),1e-4)+.5,0.,1.);
    float rib=smoothstep(.10,.02,abs(across))*smoothstep(.40,.10,blur);
    c*=.93+.34*across+.16*rib+.12*sin(floor(row)*2.4);          // each leaflet is tilted: one edge to the light
    c=mix(c,c*vec3(1.15,.86,.55),stalk*.7);
    return max(leaf,stalk);
  }
`;

// A flower's head on a disc of radius 1: a ring of petals over another set between them, round an eye. What flower it is
// goes by its colour: white is a daisy, yellow has a dozen pointed rays, red is a poppy, the rest are notched and broad.
export const petals=`
  // One floret of a lupin, on a kite from its stalk (0,0) to its top (0,2), 1 wide each way at the middle: two round
  // wings below, a folded banner standing behind them with a pale blaze, darker toward the stalk.
  float floret(vec2 p,inout vec3 c) {
    float x=abs(p.x),blur=max(length(fwidth(p))*.8,1e-4);
    float wing=1.-length((vec2(x,p.y)-vec2(.27,.80))/vec2(.33,.52)),banner=1.-length((vec2(x,p.y)-vec2(.14,1.30))/vec2(.44,.50));
    float a=clamp(wing/(blur*2.4)+.5,0.,1.),b=clamp(banner/(blur*2.2)+.5,0.,1.);
    vec3 tint=c; vec3 back=mix(tint*.86,mix(tint,vec3(1.,.93,.88),.62),smoothstep(.26,.05,length(vec2(x,(p.y-1.32)*.6))))*(1.+.16*sin(x*26.));
    vec3 front=tint*mix(.62,1.22,smoothstep(.25,1.25,p.y))*(1.-.30*smoothstep(.10,.0,x));
    c=mix(back,front,a); return max(a,b);
  }
  float petals(vec2 p,inout vec3 c) {
    float r=length(p),blur=max(length(fwidth(p))*.75,1e-4),far=smoothstep(.10,.38,blur);
    bool white=min(c.r,c.g)>.62,yellow=!white && c.g>.35 && c.b<.06,red=!white && c.g<.2 && c.b<.06;
    float n=white?14.:yellow?12.:red?5.:8.,turn=(atan(p.y,p.x)/6.28318+.5)*n,broad=(white?1.16:yellow?1.42:red?1.34:1.24)*2.05/n,heart=red?.17:white?.25:.20;
    vec3 tint=c; float cover=0.;
    for(int k=1;k>=0;k--) {                                    // the ones behind, then the ones in front
      float f=turn+.5*float(k),i=mod(floor(f),n),h=fract(sin(i*12.9+float(k)*4.1+n)*43.7),across=r*sin((fract(f)-.5)*6.28318/n)/broad;
      float reach=(k==1?.93:1.)-.10*h-(white||yellow||red?0.:.10*exp(-across*across*60.))-(red?.05*sin(across*19.+h*6.):0.);
      float u=(r-.53*reach)/(.47*reach),shape=yellow?across*across*(1.+1.1*max(u,0.))*4.+u*u*u*u:across*across*4.+pow(abs(u),white?5.:3.4);
      float in_=clamp((1.-shape)/(blur*(3.6/broad*.35+2.4))+.5,0.,1.);
      vec3 col=tint*mix(red?.62:.80,1.22,smoothstep(.12,.80,r))*(1.+.30*across*(h>.5?1.:-1.)+.12*(h-.5));
      col*=1.-(1.-far)*(.13*exp(-across*across*420.)+.07*(.5+.5*sin(across*62.)));      // the midrib, and fine veins
      if(k==1)col*=.80;
      c=mix(c,col,in_);cover=max(cover,in_);
    }
    // The eye is domed and stippled. A yellow flower and a poppy have a dark one.
    float eye=clamp((heart-r)/blur+.5,0.,1.),dome=r/heart;
    vec3 mid=(yellow||red?vec3(.10,.040,.016):vec3(.80,.40,.030))*(1.18-.55*dome*dome);
    vec2 q=p*34.; mid*=1.+(1.-far)*.40*(fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5)-.4);
    c=mix(c*(1.-.35*smoothstep(heart*1.7,heart,r)),mid,eye);
    return max(cover,eye);
  }
`;

// Three red caps with pale spots on cream stems, the tallest 1 high.
export function toadstools(fine=true) {
  const m=new Shape(),cream=[.86,.76,.58],shade=[.50,.42,.30],red=[.62,.035,.018],deep=[.30,.014,.010],spot=[.95,.88,.76];
  for(const [x,z,h,R] of [[0,0,1,.52],[.62,.30,.62,.36],[-.30,.58,.42,.27]]) {
    const at=(a,r,y)=>V(x+cos(a)*r,y,z+sin(a)*r),n=fine?9:5,foot=fine?6:3,dome=t=>[R*sin(t*PI/2),h-.42*R*(1-cos(t*PI/2))*2.0];
    for(let i=0;i<foot;i++){const a=i*TAU/foot,b=(i+1)*TAU/foot,r=R*.24;m.tri([at(a,r*1.35,0),at(b,r*1.35,0),at(b,r,h*.9)],[shade,shade,cream],.2);m.tri([at(a,r*1.35,0),at(b,r,h*.9),at(a,r,h*.9)],[shade,cream,cream],.2);}
    for(let i=0;i<n;i++) {
      const a=i*TAU/n,b=(i+1)*TAU/n,[r1,y1]=dome(.5),[r2,y2]=dome(1),lip=y2-.02;
      m.tri([V(x,h,z),at(a,r1,y1),at(b,r1,y1)],[red,red,red],.35);
      m.tri([at(a,r1,y1),at(a,r2,y2),at(b,r2,y2)],[red,deep,deep],.35);m.tri([at(a,r1,y1),at(b,r2,y2),at(b,r1,y1)],[red,deep,red],.35);
      if(!fine)continue;
      m.tri([at(a,R*.2,lip+.06),at(a,r2,lip),at(b,r2,lip)],[shade,cream,cream],.1);m.tri([at(a,R*.2,lip+.06),at(b,r2,lip),at(b,R*.2,lip+.06)],[shade,cream,shade],.1);
    }
    for(let i=0;i<(fine?7:3);i++) {
      const t=i?.42+.3*(i%2):.05,a=i*2.4+x*9,[r,y]=dome(t),c=at(a,r,y+.022*R/.5),s=R*(i%2?.10:.13),e=V(-sin(a),0,cos(a)).multiplyScalar(s),f=V(cos(a)*.85,-.55*t,sin(a)*.85).multiplyScalar(s);
      const q=[c.clone().add(e),c.clone().add(f),c.clone().sub(e),c.clone().sub(f)];
      m.tri([q[0],q[1],q[2]],[spot,spot,spot],.5);m.tri([q[0],q[2],q[3]],[spot,spot,spot],.5);
    }
  }
  return m.geometry();
}
