// Boulders, cobbles, stumps and sawn logs: the shapes, and what their surfaces look like close to. scenery.js makes the
// materials and lets any builder place them by name.
import * as T from 'three';
import {table} from './terrain.js';
const {PI,sin,cos,max,min,sqrt,exp}=Math,TAU=2*PI;

// A rock split along flat planes, its edges worn round.
function chiselled(detail,seed,cuts) {
  const planes=[];let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<cuts;i++){const y=1-2*(i+.5)/cuts,a=i*2.39996+r()*.8,k=sqrt(1-y*y);planes.push([new T.Vector3(k*cos(a),y+.3*(r()-.5),k*sin(a)).normalize(),.62+.26*r()]);}
  const ball=new T.IcosahedronGeometry(1,detail).attributes.position,index=[],pos=[],normal=[],seen=new Map(),v=new T.Vector3(),n=new T.Vector3();
  for(let i=0;i<ball.count;i++) {
    v.fromBufferAttribute(ball,i).normalize();const key=v.toArray().map(q=>q.toFixed(3)).join();
    if(!seen.has(key)) {
      seen.set(key,pos.length/3);
      const reach=planes.map(([p,d])=>{const c=p.dot(v);return c>.05?d/c:99;}),near=min(...reach);
      n.set(0,0,0);planes.forEach(([p],j)=>n.addScaledVector(p,exp((near-reach[j])*38)));n.normalize();   // a face's own normal, blended with its neighbour's along an edge
      v.multiplyScalar(min(1,near));pos.push(v.x,v.y,v.z);normal.push(n.x,n.y,n.z);
    }
    index.push(seen.get(key));
  }
  // Filled out to the size of the plain `rock`, .93 each way, so whatever kept clear of that keeps clear of this.
  for(let a=0;a<3;a++) {
    let lo=9,hi=-9;for(let i=a;i<pos.length;i+=3){lo=min(lo,pos[i]);hi=max(hi,pos[i]);}
    const k=1.86/(hi-lo);for(let i=a;i<pos.length;i+=3){pos[i]=(pos[i]-(lo+hi)/2)*k;normal[i]/=k;}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setIndex(index);g.normalizeNormals();
  return g;
}

// Round timber standing on y=0, one high. `cut` is 1 on sawn wood. A stump spreads into roots at the ground.
function timber(roots) {
  const n=roots?24:14,pos=[],normal=[],cut=[],index=[],rows=roots?[[0,1.62],[.10,1.36],[.28,1.14],[.55,1.03],[1,1]]:[[0,1],[1,1]];
  const lobe=a=>.5+.5*sin(a*5+.9*sin(a*2+1));
  rows.forEach(([y,w])=>{for(let i=0;i<=n;i++){const a=i*TAU/n,R=roots?1+(w-1)*(.35+1.1*lobe(a))+.045*(lobe(a)-.5):1;pos.push(cos(a)*R,y,sin(a)*R);normal.push(cos(a),roots?(w-1)*.9:0,sin(a));cut.push(0);}});
  for(let k=0;k<rows.length-1;k++)for(let i=0;i<n;i++){const a=k*(n+1)+i,b=a+n+1;index.push(a,b,a+1,a+1,b,b+1);}
  for(const y of roots?[1]:[0,1]) {
    const base=pos.length/3,up=y?1:-1,from=y?(rows.length-1)*(n+1):0;
    pos.push(0,y,0);normal.push(0,up,0);cut.push(1);
    for(let i=0;i<=n;i++){pos.push(...pos.slice((from+i)*3,(from+i)*3+3));normal.push(0,up,0);cut.push(1);}
    for(let i=1;i<=n;i++)index.push(...(y?[base,base+i+1,base+i]:[base,base+i,base+i+1]));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('cut',new T.Float32BufferAttribute(cut,1));g.setIndex(index);
  return g;
}
export const shapes={boulder:chiselled(3,4177,11),cobble:chiselled(1,911,11),stump:timber(true),log:timber(false)};

export const soft=`
  uniform sampler2D table;
  float soft(vec2 p){ vec2 a=floor(p),f=fract(p); return textureLod(table,(a+f*f*(3.-2.*f)+.5)/128.,0.).r; }
`;
// inside: metres in the thing's own frame. foot: metres above where it meets the ground. sky: how far a face looks up.
const vary=`varying vec3 inside,facing,stood; varying float sky,cutting,girth;`;
export function surface(sh,wood) {
  sh.uniforms.table=table;
  sh.vertexShader=(wood?'attribute float cut;':'')+vary+sh.vertexShader.replace('#include <project_vertex>',`
    mat3 turned=mat3(modelMatrix)*mat3(instanceMatrix);
    vec3 size=vec3(length(turned[0]),length(turned[1]),length(turned[2]));
    inside=position*size; facing=normal/size; girth=size.x;
    vec3 out_=turned*(normal/(size*size)); sky=normalize(out_).y;
    stood=turned*position; cutting=${wood?'cut':'0.'};
    #include <project_vertex>`);
  sh.fragmentShader=soft+vary+sh.fragmentShader.replace('#include <color_fragment>',wood?`
    #include <color_fragment>
    float close=1.-smoothstep(9.,34.,vFogDepth),r=length(inside.xz)/girth;
    vec2 round_=inside.xz/max(1e-4,length(inside.xz));
    if(cutting>.5) {
      // Sawn: rings round an off-centre heart, darker heartwood, cracks running out as it dried.
      vec2 e=inside.xz-girth*.13*vec2(cos(girth*900.),sin(girth*900.)); float R=length(e)/girth+.05*soft(round_*1.7+3.)+.012*soft(inside.xz*31.);
      float ring=.5+.5*sin(R*66.+4.*soft(vec2(R*9.,1.)));
      float a=atan(e.y,e.x),split=smoothstep(.93,1.,sin(a*2.+girth*700.+2.2*soft(vec2(R*4.,5.))))*smoothstep(.12,.45,R)*(1.-smoothstep(.55,1.05,R));
      vec3 sawn=mix(vec3(.50,.235,.085),vec3(.80,.545,.27),smoothstep(.35,.72,R))*mix(1.,.72+.36*ring,.35+.65*close);
      sawn*=.84+.3*soft(inside.xz*5.);
      diffuseColor.rgb=mix(sawn*(1.-.72*split),vec3(.085,.05,.03),smoothstep(.93,.96,r));
    } else {
      float h=inside.y,turn=atan(inside.z,inside.x)*4.+1.5*soft(round_*2.+vec2(h*2.1,h*1.3)),edge=abs(fract(turn)-.5)*2.;
      float plate=soft(vec2(floor(turn)*7.3,h*5.+floor(turn)*3.1));
      diffuseColor.rgb*=(.62+.85*plate)*(1.-.62*smoothstep(.55,.98,edge));
      float climb=.10+.34*soft(round_*1.6+9.)+.16*plate;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.14,.022)*(.6+.9*plate),.85*smoothstep(0.,.16,climb-stood.y));
    }`:`
    #include <color_fragment>
    // The pattern is laid on from whichever side a face looks to; faces meet at edges, so the join never shows.
    vec3 side=abs(facing); float seed=fract(dot(vColor.rgb,vec3(17.1,31.7,11.3))+girth*3.7)*40.;
    vec2 q=(side.y>max(side.x,side.z)?inside.xz:side.x>side.z?inside.zy:inside.xy)+seed;
    float close=1.-smoothstep(12.,46.,vFogDepth),broad=soft(q*1.3),mid=soft(q*4.7),fine=mix(.5,soft(q*23.),close);
    float speck=mix(.5,soft(q*71.),1.-smoothstep(4.,15.,vFogDepth));
    float bed=abs(soft(vec2(q.x*.8,q.y*2.6))-.5)*2.,crack=smoothstep(.10,.0,bed)*smoothstep(.35,.6,soft(q*.9+11.));
    diffuseColor.rgb*=(.50+.42*broad+.30*mid+.30*fine)*(.80+.40*speck)*(1.-.55*crack*(.4+.6*close));
    diffuseColor.rgb*=mix(vec3(1.06,.99,.90),vec3(.92,1.,1.08),soft(q*.55+5.));
    // Lichen in pale and rusty rounds where the weather reaches, moss on the damp tops, dark where it goes into the ground.
    float grown=soft(q*2.9+21.)+.22*fine,open_=smoothstep(-.35,.5,sky);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.53,.40)*(.75+.5*fine),.62*open_*smoothstep(.80,.88,grown));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.215,.065)*(.75+.5*fine),.5*open_*smoothstep(.93,.99,soft(q*3.7+47.)+.18*fine));
    float moss=smoothstep(.54,.76,.55*soft(q*1.1+31.)+.30*mid+.20*fine+.30*(sky-.55)-.10*max(0.,stood.y-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.060,.105,.018),vec3(.17,.25,.045),fine*.6+speck*.4),.9*moss*smoothstep(.1,.6,sky));
    diffuseColor.rgb*=mix(.50,1.,smoothstep(-.02,.10+.22*girth,stood.y));`);
  // Relief from the same patterns, felt by the light.
  if(!wood)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    if(close>.01) {
      vec2 gx=dFdx(q),gy=dFdy(q);
      #define RELIEF(p) (.060*soft((p)*4.7)+.016*soft((p)*23.))
      float here=.060*mid+.016*soft(q*23.);
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
      float det=dot(px,r1);
      vec3 lean=sign(det)*((RELIEF(q+gx)-here)*r1+(RELIEF(q+gy)-here)*r2);
      normal=normalize(mix(normal,normalize(abs(det)*normal-lean),close*.9));
    }`);
}
