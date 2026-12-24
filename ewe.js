// Suffolk ewes: what makes a sheep a sheep. How she is put together and how she moves is in beast.js.
// The body is grown by tools/cow/grow-small.mjs and kept in assets/ewe.bin. Wool in locks, and a black bare face and legs.
import * as T from 'three';
import {EWE} from './small-rig.js';
import {breed,skin,ribbons,brush,roots,unit,dice,mix,ease,num,v3} from './beast.js';

const {sin,cos,abs,min,max,random}=Math,TAU=2*Math.PI,{H,EYE}=EWE;
const eyeAt=H.at(EYE.u,EYE.v,EYE.z);
const coat=u=>skin(u,{key:'ewe',look:{anisotropy:.3},breath:{at:[-.04,.57,0],size:[.34,.22,.4]},uniforms:'uniform vec3 uWool,uFace,uSeed;float lock,fleece;',
  open:'mix(1.,.70,smoothstep(.1,-.9,vOut.y)*smoothstep(.22,.40,vAt.y)*smoothstep(.66,.55,vAt.y))',
  seen:'.0090,.0014',
  bump:'fleece*(lock*.0052+tall*.0016)+(1.-fleece)*(tall*.0007+wet*.0003*smoothstep(.25,.80,cloud(vAt*260.)))',
  rough:`
      float roughnessFactor=mix(mix(.64-tall*.42,.62,bareness),.94,fleece);
      roughnessFactor=mix(roughnessFactor,.34,wet);roughnessFactor=mix(roughnessFactor,.48,horn);roughnessFactor=mix(roughnessFactor,.05,isEye);`,
  paint:`
      {
        vec3 p=vAt,lie=normalize(vLie+1e-5);
        px=length(fwidth(p));
        float a=rough3(p*14.)-.5,b=rough3(p*55.+4.)-.5,z=abs(p.z);
        vec2 q=p.xy-vec2(${num(H.POLL[0])},${num(H.POLL[1])});
        float u=q.x*${num(H.C)}-q.y*${num(H.S)},v=q.x*${num(H.S)}+q.y*${num(H.C)};
        float ear=smoothstep(.060,.070,z)*step(.52,p.x)*step(.72,p.y);
        isEye=step(.8,vIs.w);float lid=step(.3,vIs.w)*(1.-isEye);horn=vIs.x;
        fleece=smoothstep(.40,.60,vIs.z+b*.25)*(1.-isEye)*(1.-lid)*(1.-horn);

        // wool: locks a finger wide, parted by dark seams, and the crimp along each
        vec3 o=mat3(.64,.48,-.60,-.60,.80,0.,.48,.36,.80)*p,o2=mat3(.36,-.80,.48,.80,.48,.36,-.48,.36,.80)*p;
        float n1=cloud(o*58.+uSeed),n2=cloud(o2*112.+uSeed*2.+7.);
        lock=(1.-abs(n1*2.-1.)*1.25)*.62+(1.-abs(n2*2.-1.)*1.2)*.38;lock=smoothstep(.05,.95,lock);lock=mix(.55,lock,smoothstep(.0100,.0022,px));
        tall=0.;float seen=smoothstep(.0040,.0008,px);
        if(seen>0.){
          if(fleece>.02)tall=(cloud(p*330.+lie*3.)-.5)*seen*fleece;
          else {float lod=max(0.,log2(px*1500.)-.6);for(int i=-3;i<=3;i++)tall+=textureLod(uNoise,p*24.+lie*float(i)*.012,lod).r;tall=(tall/7.-.5)*seen;}
        }
        vec3 wool=uWool*mix(vec3(.50,.43,.34),vec3(1.04,1.03,1.01),mix(.35,1.,lock))*(1.+.16*a+.10*b+tall*.55);
        // yellow with grease in the partings, brown where she lies and where the rain runs
        wool*=mix(vec3(1.),vec3(.78,.66,.50),clamp(smoothstep(.52,.34,p.y+a*.10)*.75+smoothstep(-.40,-.52,p.x+a*.06)*.35+smoothstep(.15,.75,a+.2)*.18,0.,1.));
        wool=mix(wool,vec3(.13,.095,.06),smoothstep(.60,.80,rough3(p*vec3(12.,8.,12.)+uSeed)+.30*smoothstep(.46,.33,p.y))*smoothstep(.56,.40,p.y)*.55);
        vec3 bare=uFace*(1.+.6*a+.4*b)*(1.+tall*1.9);
        bare=mix(bare,bare*vec3(2.0,1.45,1.12)+vec3(.006,.003,.001),max(0.,a)*.9+.25*smoothstep(.1,.9,vOut.y));
        bare=mix(bare,vec3(.10,.075,.05),smoothstep(.20,.03,p.y+a*.08)*.55);                               // dust on her feet
        vec3 c=mix(bare,wool,fleece);

        vec3 pink=vec3(.30,.175,.150)*(1.+.25*a+.2*b);
        float head=smoothstep(-.015,.015,u)*step(.55,p.x),nose=head*smoothstep(.252,.272,u-.30*max(0.,-v-.045)+a*.016)*(1.-ear);
        c=mix(c,vec3(.020,.016,.016)*(1.+b),nose*.9);
        float cup=ear*smoothstep(.95,.62,vIs.y)*smoothstep(.0,.5,vOut.x);
        c=mix(c,pink*.45*(.75+.5*cloud(p*110.)),cup*.8);
        vec3 e=vec3(p.xy,z)-${v3(eyeAt)};
        c=mix(c,vec3(.008,.006,.006),head*smoothstep(.0200,.0155,length(e*vec3(.88,1.1,1.)))*.95);
        c=mix(c,vec3(.010,.008,.008)*(1.+b),lid);
        bareness=clamp(max(max(nose,fleece),max(cup*.6,lid*.6)),0.,1.);
        wet=nose*smoothstep(-.060,-.040,v);
        vec3 h=mix(vec3(.030,.025,.022),vec3(.075,.060,.046),cloud(uSeed*3.+floor(p.xzz*5.)))*(.80+.30*cloud(vec3(p.y*330.+b*3.,2.,1.))+.4*b);
        c=mix(c,h*(.70+.30*smoothstep(0.,.015,p.y)),horn);

        // eye: amber, with the pupil lying across it
        if(isEye>.5){
          vec3 d=e/${num(EYE.r)};vec2 g=vec2(dot(d,${v3(EYE.axes.u)}),dot(d,${v3(EYE.axes.up)}));float r=length(g),t=atan(g.y,g.x);
          vec3 iris=mix(vec3(.30,.165,.045),vec3(.085,.040,.012),smoothstep(.25,.74,r))*(.80+.20*sin(t*37.+sin(t*9.)*3.));
          vec2 s=abs(g)/vec2(.50,.165);c=mix(iris,vec3(.003,.0035,.005),smoothstep(1.12,.92,pow(pow(s.x,3.5)+pow(s.y,3.5),1./3.5)));
          c=mix(c,vec3(.010,.007,.006),smoothstep(.72,.82,r));c=mix(c,vec3(.14,.11,.095),smoothstep(.88,.95,r));
        } else c*=mix(1.,smoothstep(0.,.60,vIs.y),head*.8*(1.-fleece));
        tall*=1.-max(horn,bareness*(1.-fleece));
        diffuseColor.rgb=max(c,vec3(.0015));
      }`});
const hairs=u=>ribbons(u,{key:'ewe-hair',look:{roughness:.9},uniforms:'uniform vec3 uWool;',paint:`
      diffuseColor.rgb=vTone<-1.5?vec3(.006):uWool*vTone*mix(vec3(.62,.54,.43),vec3(1.06,1.05,1.03),smoothstep(0.,.7,vRib.z));`});

// ── the loose ends of the fleece, and lashes ──
function strands({geo}) {
  const r=dice(21),{all,grow}=brush(r);
  for(const q of roots(geo,r,6300,(p,is)=>is[2]>150?1:0)) {
    const t=[r()-.5,r()-.5,r()-.5],out=mix(.45,1.1,r()),low=ease(.55,.36,q.at[1]),to=q.n.map((n,j)=>n*mix(.05,.6,r())+q.lie[j]*.7+t[j]*1.5-(j===1?.30+.35*low:0));
    grow(q.at.map((a,j)=>a-q.n[j]*.004),q.n.map((n,j)=>n*out+q.lie[j]*.45+t[j]*.8),to,mix(.012,.027,r()**1.5)*(1+.25*low),.00115,mix(.58,.87,r())*(1-.14*low),()=>q.bones,4,.9,.55);
  }
  for(const s of [1,-1])for(let i=0;i<13;i++) {
    const side=v=>[v[0],v[1],v[2]*s],a=mix(-.75,.75,i/12),{c,u,up}=EYE.axes,q=H.at(EYE.u,EYE.v,EYE.z),d=[0,1,2].map(j=>u[j]*sin(a)+c[j]*cos(a)),f=d.map((g,j)=>g-up[j]*.12);
    grow(side(q.map((g,j)=>g+d[j]*EYE.r*1.07+up[j]*.0008)),side(f),side(d.map((g,j)=>g+up[j]*.45)),  .0045+.002*cos(a),.00035,-2,()=>['lid'+(s>0?'R':'L'),1],3);
  }
  return all;
}
// A docked tail has one thing to say, and says it quickly.
function tail(me,{t,dt,w,ph,pitch}) {
  if((me.swish-=dt)<-3 && random()<dt*.5)me.swish=.7;
  const wag=me.swish>0?sin(t*34)*min(1,me.swish*4)*.38:0;
  me.B.tail1.rotation.set(wag+w*.10*sin(ph),0,-pitch*.5);me.B.tail2.rotation.set(wag*.8,0,0);
}
const kind=breed({name:'Ewe',file:'assets/ewe.bin?v=1',...EWE,coat,hairs,strands,tail,
  size:.52,stance:[.085,.088],toe:[.300,-.352],lip:[.268,-.066],neck:[-.86,-.36,-.20],face:-.52,
  ball:[.10,.47,0,.95],levels:[[2.6,.0105],[5,.0165],[11,.026],[26,.046]],shade:.021,hairFar:15,hairGone:34,
  top:7,sees:[15,2.3,1.15],haste:1.35,trot:[.95,1.6],run:[2.5,3.4],stride:[.42,.36],slow:.7});
export const Ewe=kind.Animal,loadEwe=kind.load;
// Seventeen of them, none quite the same white, and one dark one: Linda.
export function looks(i,seed=0) {
  const r=dice(300+i*31+seed);for(let q=0;q<3;q++)r();
  const k=mix(.90,1.06,r()),w=r();
  return {wool:i===3?new T.Color(.060,.043,.032):new T.Color(.70*k,mix(.605,.632,w)*k,mix(.448,.508,w)*k),face:new T.Color(.0125,.0100,.0092),seed:new T.Vector3(r()*30,r()*30,r()*30)};
}
export const ewesOf=(scene,count)=>kind.herdIn(scene,count,looks);
