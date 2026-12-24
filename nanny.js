// The goat with the toll: what makes a goat a goat. How she is put together and how she moves is in beast.js; what she
// says is in goat.js. The body is grown by tools/cow/grow-small.mjs and kept in assets/goat.bin.
// A long white coat, a chestnut head with a blaze, ringed horns, a beard, and eyes that miss nothing.
import * as T from 'three';
import {GOAT} from './small-rig.js';
import {breed,skin,ribbons,brush,roots,unit,dice,mix,ease,clamp,num,v3} from './beast.js';

const {sin,cos,abs,min,max,random}=Math,TAU=2*Math.PI,{H,EYE}=GOAT;
const eyeAt=H.at(EYE.u,EYE.v,EYE.z),NAPE=[.300,.800];                      // where the chestnut gives way to white
const coat=u=>skin(u,{key:'goat',breath:{at:[-.05,.66,0],size:[.32,.22,.4]},uniforms:'uniform vec3 uSeed;',
  open:'mix(1.,.68,smoothstep(.1,-.9,vOut.y)*smoothstep(.30,.48,vAt.y)*smoothstep(.76,.62,vAt.y))',
  bump:'tall*.0011+horn*(cloud(vAt*210.)*.0006)+wet*.0003*smoothstep(.25,.80,cloud(vAt*260.))',
  rough:`
      float roughnessFactor=mix(.52-tall*.42+(rough3(vAt*vec3(24.,40.,24.))-.5)*.2,.62,bareness);
      roughnessFactor=mix(roughnessFactor,.36,wet);roughnessFactor=mix(roughnessFactor,.52,horn);roughnessFactor=mix(roughnessFactor,.05,isEye);`,
  paint:`
      {
        vec3 p=vAt,lie=normalize(vLie+1e-5);
        px=length(fwidth(p));
        float a=rough3(p*13.)-.5,b=rough3(p*50.+4.)-.5,z=abs(p.z);
        vec2 q=p.xy-vec2(${num(H.POLL[0])},${num(H.POLL[1])});
        float u=q.x*${num(H.C)}-q.y*${num(H.S)},v=q.x*${num(H.S)}+q.y*${num(H.C)};
        isEye=step(.8,vIs.w);float lid=step(.3,vIs.w)*(1.-isEye);horn=vIs.x;
        float ear=smoothstep(.062,.072,z)*step(.48,p.x)*step(.98,p.y)*(1.-horn),head=smoothstep(-.015,.015,u)*step(.53,p.x);
        tall=0.;float seen=smoothstep(.0034,.0007,px);
        if(seen>0.){float lod=max(0.,log2(px*1300.)-.6);for(int i=-3;i<=3;i++)tall+=textureLod(uNoise,p*20.+lie*float(i)*.021,lod).r;tall=(tall/7.-.5)*seen;}

        float up=(p.x-${num(NAPE[0])})*.62+(p.y-${num(NAPE[1])})*.78;                                        // up her neck
        float red=smoothstep(-.012,.012,up+a*.07+b*.03+tall*.02);
        vec3 white=vec3(.620,.542,.422)*(1.+.12*a+.10*b),chest=mix(vec3(.265,.098,.034),vec3(.165,.052,.018),smoothstep(-.02,.20,up+a*.1))*(1.+.5*a+.3*b);
        float w=mix(.010,.024,smoothstep(.02,.10,u))*mix(1.,.72,smoothstep(.10,.18,u))+.018*smoothstep(.20,.26,u);
        float blaze=head*(1.-ear)*smoothstep(.0035,-.0035,z-w+a*.014+tall*.01)*smoothstep(-.050,-.034,v+.5*max(0.,u-.20));
        red*=1.-blaze;
        vec3 c=mix(white,chest,red);
        c=mix(c,c*vec3(.74,.62,.46),smoothstep(.40,.04,p.y+a*.2)*.55*(1.-red));
        c=mix(c,vec3(.15,.11,.07),(1.-horn)*smoothstep(.56,.90,rough3(p*vec3(14.,9.,14.)+uSeed)+.30*smoothstep(.24,.05,p.y))*smoothstep(.42,.20,p.y)*.7);
        c=mix(c,vec3(.085,.060,.040),smoothstep(.018,.008,abs(p.y-.285))*step(.2,p.x)*smoothstep(.285,.305,p.x)*.55);   // knees she kneels on
        c*=1.+tall*mix(1.0,1.6,red);

        vec3 pink=vec3(.52,.300,.245)*(1.+.25*a+.2*b);
        float udder=smoothstep(.34,.80,vIs.z);c=mix(c,pink,udder*.9);
        float nose=head*(1.-ear)*smoothstep(.258,.278,u-.30*max(0.,-v-.045)+a*.016);
        c=mix(c,mix(pink*.75,vec3(.030,.022,.020),smoothstep(.48,.58,cloud(p*46.)*.6+cloud(p*90.)*.4)),nose*.94);
        float cup=ear*smoothstep(.95,.62,vIs.y)*smoothstep(.0,.5,vOut.x);
        c=mix(c,pink*.62*(.75+.5*cloud(p*110.)),cup*.85);
        vec3 e=vec3(p.xy,z)-${v3(eyeAt)};
        c=mix(c,vec3(.012,.008,.007),head*smoothstep(.0205,.0165,length(e*vec3(.88,1.1,1.))+b*.002)*.93);
        c=mix(c,vec3(.020,.012,.010)*(1.+b),lid);
        bareness=clamp(max(max(udder*.8,nose),max(cup*.6,lid*.6)),0.,1.);
        wet=nose*smoothstep(-.060,-.040,v);

        // horn: hooves dark, and the horns ringed, dark at the root and worn at the tips
        float high=step(1.,p.y),back=smoothstep(.02,-.20,u);
        vec3 h=mix(vec3(.060,.046,.036),vec3(.115,.088,.062),cloud(p*30.))*(.80+.30*cloud(vec3(p.y*330.+b*3.,2.,1.)));
        vec3 t0=mix(vec3(.120,.086,.056),vec3(.235,.180,.118),back)*(.66+.50*smoothstep(-.6,.8,cos(length(q)*300.+a*3.)))*(.8+.4*cloud(vec3(length(q)*210.,z*30.,3.)))*(1.+.5*b);
        c=mix(c,mix(h,t0*mix(.45,1.,smoothstep(.25,.85,vIs.y)),high),horn);

        // eye: gold, with the pupil lying across it like a slot for coins
        if(isEye>.5){
          vec3 d=e/${num(EYE.r)};vec2 g=vec2(dot(d,${v3(EYE.axes.u)}),dot(d,${v3(EYE.axes.up)}));float r=length(g),t=atan(g.y,g.x);
          vec3 iris=mix(vec3(.62,.385,.075),vec3(.30,.145,.022),smoothstep(.25,.76,r))*(.82+.18*sin(t*37.+sin(t*9.)*3.));
          vec2 s=abs(g)/vec2(.54,.150);c=mix(iris,vec3(.003,.0035,.005),smoothstep(1.10,.94,pow(pow(s.x,4.)+pow(s.y,4.),.25)));
          c=mix(c,vec3(.012,.008,.006),smoothstep(.76,.86,r));c=mix(c,vec3(.17,.13,.11),smoothstep(.90,.96,r));
        } else c*=mix(1.,smoothstep(0.,.60,vIs.y),head*.8);
        tall*=1.-max(horn,bareness);
        diffuseColor.rgb=max(c,vec3(.0015));
      }`});
// tone: up to 2 white hair, from 2 chestnut, under 0 lashes
const hairs=u=>ribbons(u,{key:'goat-hair',look:{roughness:.58},paint:`
      diffuseColor.rgb=vTone<0.?vec3(.008):vTone<2.?vec3(.672,.584,.448)*vTone*mix(.50,1.,smoothstep(0.,.55,vRib.z))*mix(vec3(1.),vec3(.88,.79,.64),smoothstep(.5,1.,vRib.z)*.7)
        :mix(vec3(.150,.050,.017),vec3(.245,.092,.033),vRib.z)*(vTone-2.);`});

function strands({geo}) {
  const r=dice(33),{all,grow}=brush(r);
  // The coat hangs: short along her back, long down her sides and the backs of her thighs, a ruff at the base of the neck.
  const long=p=>{const [x,y]=p,trunk=ease(-.52,-.44,x)*ease(.42,.30,x);return trunk*mix(.030,.105,ease(.86,.56,y))*ease(.36,.47,y)+ease(.24,.31,x)*ease(.49,.56,y)*.056*ease(1.03,.84,y)+(x<-.36 && y>.40?.045*ease(.36,.52,y):0);};
  for(const q of roots(geo,r,8600,(p,is,ny)=>is[0]>40 || is[2]>60 || p[1]<.40 || p[0]>.50 || p[1]>1.03?0:long(p)>.012?.35+long(p)*9:0)) {
    const l=long(q.at)*mix(.65,1.15,r()),up=(q.at[0]-NAPE[0])*.62+(q.at[1]-NAPE[1])*.78,red=up+(r()-.5)*.03>0,t=[r()-.5,r()-.5,r()-.5],lock=.5+.5*sin(q.at[0]*95+3*sin(q.at[1]*31))*cos(q.at[1]*52+q.at[2]*40),top=ease(.35,.9,q.n[1]);
    grow(q.at.map((a,j)=>a-q.n[j]*.002),q.n.map((n,j)=>n*.42+q.lie[j]+t[j]*.45),[-.28+t[0]*.5+q.n[0]*.12,-1+top*.55,q.n[2]*mix(.16,.75,top)+t[2]*.35],l*mix(.8,1.08,lock),.00085,(red?2.72:.72)+.24*lock+(r()-.5)*.26,()=>q.bones,5,.75);
  }
  // beard: off the chin and the jaw behind it
  for(let i=0;i<360;i++) {
    const f=r(),u=mix(.175,.252,f),z=(r()-.5)*.030*(1-.4*f),q=H.at(u,mix(-.086,-.078,f)+abs(z)*.25,z),l=mix(.055,.150,ease(0,.75,f))*mix(.6,1.1,r());
    grow(q,[H.S*-.25+(r()-.5)*.3,-1,z*9+(r()-.5)*.3],[-.10+(r()-.5)*.22,-1,-z*4+(r()-.5)*.20],l,.0010,1+(r()-.5)*.3,()=>['jaw',1],6,.8);
  }
  // a forelock between the horns, and the tail's plume
  for(let i=0;i<150;i++){const z=(r()-.5)*.034,q=H.at(mix(-.004,.030,r()),.016-z*z*8,z);grow(q,[H.S*.6+.4,.5,z*8],[H.C,-H.S-.2,z*10+(r()-.5)*.5],mix(.022,.050,r()),.0009,3+(r()-.5)*.4,()=>['head',1],5,.8);}
  for(let i=0;i<300;i++){const f=r(),b=GOAT.BONES,A=b.tail1.slice(1),C=[-.590,.925,0],q=[0,1,2].map(j=>mix(A[j]-(j===0?.02:0),C[j],f)),s=(r()-.5);grow(q,[-.7,.3,s*1.6],[-.6,-.3+.5*f,s*1.2],mix(.030,.062,r()),.0010,1+(r()-.5)*.3,()=>[f<.45?'tail1':'tail2',1],5,.8);}
  for(const s of [1,-1])for(let i=0;i<14;i++) {
    const side=v=>[v[0],v[1],v[2]*s],a=mix(-.75,.75,i/13),{c,u,up}=EYE.axes,q=H.at(EYE.u,EYE.v,EYE.z),d=[0,1,2].map(j=>u[j]*sin(a)+c[j]*cos(a)),f=d.map((g,j)=>g-up[j]*.12);
    grow(side(q.map((g,j)=>g+d[j]*EYE.r*1.07+up[j]*.0008)),side(f),side(d.map((g,j)=>g+up[j]*.5)),.0052+.002*cos(a),.0004,-2,()=>['lid'+(s>0?'R':'L'),1],3);
  }
  return all;
}
// Up, and never still for long.
function tail(me,{t,w,ph,pitch}) {
  const wag=.5*sin(t*13)*(sin(t*.6)>.6?1:0)+w*.12*sin(ph);
  me.B.tail1.rotation.set(wag*.7,0,-pitch*.5);me.B.tail2.rotation.set(wag*.6,0,.08*sin(t*1.7));
  me.u.uSway.value.set(-.05*w*min(1,(me.v||0)*.4),0,w*.012*sin(ph));
}
const kind=breed({name:'Goat',file:'assets/goat.bin?v=1',...GOAT,coat,hairs,strands,tail,
  size:.60,stance:[.080,.084],toe:[.334,-.381],lip:[.272,-.066],neck:[-.74,-.42,-.30],face:-.46,
  ball:[.08,.62,0,1.02],levels:[[2.8,.0105],[5.5,.0165],[12,.027],[28,.048]],shade:.021,hairFar:20,hairGone:60,
  top:7,bow:.19,reach:.27,sees:[30,2.6,1.5],haste:1.25,trot:[1.0,1.7],run:[2.8,3.8],stride:[.50,.38],slow:.7});
export const Goat=kind.Animal,loadGoat=kind.load,looks=()=>({seed:new T.Vector3(4,9,17)}),goatsOf=(scene,count)=>kind.herdIn(scene,count,looks);
