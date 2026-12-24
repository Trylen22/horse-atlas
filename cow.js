// Holstein cows: what makes a cow a cow. How she is put together and how she moves is in beast.js.
// The body is grown by tools/cow/grow.mjs and kept in assets/cow.bin.
// The coat is painted by position in the shader: patches, hair by hair along the way it lies, bare skin, horn and eyes.
import * as T from 'three';
import {BONES,SIDED,H,EYE} from './cow-rig.js';
import {breed,skin,ribbons,brush,dice,mix,ease,clamp,num,v3} from './beast.js';

const {sin,cos,hypot,abs,min,max,random}=Math,TAU=2*Math.PI;
const eyeAt=H.at(EYE.u,EYE.v,EYE.z);
const coat=u=>skin(u,{key:'cow',breath:{at:[-.10,1.02,0],size:[.42,.34,.6]},uniforms:'uniform vec3 uDark,uSeed;uniform float uCover,uBlaze,uPink;',
  open:'mix(1.,.66,smoothstep(.1,-.9,vOut.y)*smoothstep(.35,.7,vAt.y)*smoothstep(1.3,1.1,vAt.y))',
  bump:'tall*.0012+wet*.00055*smoothstep(.25,.80,cloud(vAt*150.))+bareness*(1.-wet)*.0005*cloud(vAt*170.)',
  rough:`
      float roughnessFactor=mix(.50-tall*.42+(rough3(vAt*vec3(15.,28.,15.))-.5)*.2,.62,bareness);
      roughnessFactor=mix(roughnessFactor,.30+.25*cloud(vAt*90.),wet);roughnessFactor=mix(roughnessFactor,.46,horn);roughnessFactor=mix(roughnessFactor,.05,isEye);`,
  paint:`
      {
        vec3 p=vAt,lie=normalize(vLie+1e-5);
        px=length(fwidth(p));
        float a=rough3(p*8.)-.5,b=rough3(p*31.+4.)-.5,z=abs(p.z);
        vec2 q=p.xy-vec2(${num(H.POLL[0])},${num(H.POLL[1])});
        float u=q.x*${num(H.C)}-q.y*${num(H.S)},v=q.x*${num(H.S)}+q.y*${num(H.C)};      // down the face, out of the forehead
        float head=smoothstep(-.03,.03,u)*smoothstep(-.25,-.20,v)*step(1.02,p.x);
        float ear=smoothstep(.112,.130,z)*step(1.02,p.x)*step(1.25,p.y);
        isEye=step(.8,vIs.w);float lid=step(.3,vIs.w)*(1.-isEye);horn=vIs.x;

        // Every hair: grain smeared along the way the coat lies. It is let go of when a hair is far under a pixel.
        tall=0.;float seen=smoothstep(.0052,.0012,px);
        if(seen>0.){float lod=max(0.,log2(px*830.)-.6);for(int i=-3;i<=3;i++)tall+=textureLod(uNoise,p*13.+lie*float(i)*.021,lod).r;tall=(tall/7.-.5)*seen;}

        // Patches. Black (or red) over the neck, head and top; white under the belly, down the legs and in the switch.
        float s=cloud(p*vec3(2.05,1.75,2.2)+uSeed)*.66+cloud(p*vec3(4.4,3.9,4.6)+uSeed*1.7)*.24+cloud(p*10.+uSeed)*.10;
        s+=uCover+.13*smoothstep(.85,1.30,p.y)-.42*smoothstep(.80,.60,p.y)*step(p.x,.9)+.26*smoothstep(.62,.95,p.x)*smoothstep(.9,1.15,p.y);
        s-=.30*smoothstep(.62,.40,p.y);s-=.5*smoothstep(-.985,-1.01,p.x)*smoothstep(1.02,.78,p.y);
        s=mix(s,.95,max(head,ear));
        float dark=smoothstep(.555,.575,s+tall*.034+b*.010);
        float w=mix(.012,.052,uBlaze)*smoothstep(.0,.06,u)*mix(1.,.42,smoothstep(.16,.33,u))+uBlaze*.05*smoothstep(.36,.47,u);
        dark*=1.-head*(1.-ear)*smoothstep(.006,-.006,z-w+a*.022+tall*.02)*smoothstep(-.075,-.05,v+.7*max(0.,u-.38))*step(.05,uBlaze);
        vec3 white=vec3(.690,.655,.595)*(1.+.10*a+.10*b),black=uDark*(1.+.5*a+.3*b);
        // the sun takes the black toward brown along the back
        black=mix(black,black*vec3(1.9,1.35,1.05)+vec3(.006,.002,0.),smoothstep(1.2,1.45,p.y)*.5+max(0.,a)*.5);
        vec3 c=mix(white,black,dark);
        c=mix(c,c*vec3(.80,.70,.56),smoothstep(.62,.08,p.y+a*.35)*.55);                                        // the yard, on her legs
        c=mix(c,vec3(.17,.125,.082),(1.-horn)*smoothstep(.50,.92,rough3(p*vec3(10.,6.,10.)+uSeed)+.30*smoothstep(.42,.08,p.y))*smoothstep(.75,.35,p.y)*.75);
        c*=1.+tall*mix(1.0,1.9,dark);

        // bare skin: udder, muzzle, the inside of the ear, round the eye
        float vein=smoothstep(.055,.0,abs(cloud(p*vec3(9.,7.,9.)+2.)-.5));
        vec3 pink=vec3(.64,.375,.305)*(1.+.25*a+.2*b);
        float udder=smoothstep(.34,.80,vIs.z+a*.12);
        c=mix(c,pink*mix(vec3(1.),vec3(.86,.80,.90),vein*.5)*(1.-.14*smoothstep(.56,.50,p.y)),udder*.92);
        float nose=head*smoothstep(.438,.478,u-.30*max(0.,-v-.075)+a*.030+.05*step(z,.0));
        vec3 leather=mix(vec3(.020,.017,.017),pink*vec3(.95,.86,.86),smoothstep(.46,.56,cloud(p*17.+uSeed)*.55+cloud(p*41.+uSeed)*.25+uPink*.42-.10));
        c=mix(c,leather,nose*.96);
        float cup=ear*smoothstep(.93,.62,vIs.y)*smoothstep(.0,.5,vOut.x);
        c=mix(c,vec3(.27,.150,.118)*(.75+.5*cloud(p*60.)),cup*.85);
        vec3 e=vec3(p.xy,z)-${v3(eyeAt)};
        c=mix(c,vec3(.010,.008,.008),head*smoothstep(.0385,.0300,length(e*vec3(.88,1.1,1.))+b*.004)*.93);
        c=mix(c,vec3(.014,.011,.011)*(1.+b),lid);
        bareness=clamp(max(max(udder*.8,nose),max(cup*.6,lid*.6)),0.,1.);
        wet=nose*smoothstep(-.105,-.075,v);

        // horn: grey-brown, ringed, worn pale at the ground
        vec3 h=mix(vec3(.085,.070,.058),vec3(.21,.165,.12),cloud(uSeed*3.+floor(p.xzz*3.))*.7);
        h*=.80+.30*cloud(vec3(p.y*190.+b*3.,2.,1.))+.4*b;h*=.70+.30*smoothstep(0.,.03,p.y);
        c=mix(c,h,horn);

        // eye: a wide slot of a pupil in dark brown
        if(isEye>.5){
          vec3 d=e/${num(EYE.r)};vec2 g=vec2(dot(d,${v3(EYE.axes.u)}),dot(d,${v3(EYE.axes.up)}));float r=length(g),t=atan(g.y,g.x);
          vec3 iris=mix(vec3(.085,.036,.014),vec3(.020,.009,.005),smoothstep(.25,.74,r))*(.82+.18*sin(t*41.+sin(t*9.)*3.));
          c=mix(iris,vec3(.003,.0035,.006),smoothstep(1.1,.9,length(g/vec2(.50,.25))));
          c=mix(c,vec3(.010,.007,.006),smoothstep(.70,.80,r));c=mix(c,vec3(.16,.125,.11),smoothstep(.88,.95,r));
        } else c*=mix(1.,smoothstep(0.,.60,vIs.y),head*.8);                   // nostril and mouth stay dark
        tall*=1.-max(horn,bareness);
        diffuseColor.rgb=max(c,vec3(.0015));
      }`});
const hairs=u=>ribbons(u,{key:'cow-hair',uniforms:'uniform vec3 uDark;',paint:`
      diffuseColor.rgb=vTone>0.?vec3(.70,.655,.575)*vTone*mix(.62,1.,smoothstep(0.,.35,vRib.z))*mix(vec3(1.),vec3(.72,.60,.46),smoothstep(.35,1.,vRib.z)*.8)
        :vTone<-1.5?vec3(.008):vTone>-.95?mix(uDark*2.,vec3(.20,.16,.13),smoothstep(.55,.9,vRib.w))*(.5+.6*vRib.z):uDark*(1.4+1.2*vRib.w)*(.6+.6*vRib.z);`});

// ── hair that stands clear of the body: the switch, the ears' fringe, the tuft on the poll, lashes ──
function strands() {
  const r=dice(5),unit=v=>{const l=hypot(...v)||1;return v.map(q=>q/l);},{all,grow}=brush(r);
  for(let i=0;i<640;i++) {                                                     // switch: full in the middle, drawn in to a loose point
    const t=r(),y=mix(.72,.38,t**.85),a=r()*TAU,R=.012+.017*ease(.66,.54,y)*ease(.34,.44,y),out=.34*(1-t*.5);
    grow([-1.016+cos(a)*R,y,sin(a)*R],[cos(a)*out,-1,sin(a)*out],[-cos(a)*.17,-1,-sin(a)*.17],mix(.13,.36,r()**1.3)*(1-.25*t),.0016,.70+.35*r(),()=>['tail6',1],8,.75);
  }
  const {C,S}=H,E0=H.at(.040,-.052,.088),EA=unit([-.20,-.10,.95]),raw=[.90,-.36,.16],k=raw[0]*EA[0]+raw[1]*EA[1]+raw[2]*EA[2],EF=unit(raw.map((q,i)=>q-EA[i]*k)),EC=[EA[1]*EF[2]-EA[2]*EF[1],EA[2]*EF[0]-EA[0]*EF[2],EA[0]*EF[1]-EA[1]*EF[0]];
  for(const s of [1,-1]) {
    const side=v=>[v[0],v[1],v[2]*s],b=s>0?'R':'L';
    for(let i=0;i<420;i++) {                                                   // from the rim of the ear, in over the cup and past its edge
      const a=mix(-2.75,2.75,r()),rim=[.112+.088*cos(a),.0445*sin(a)],at=E0.map((q,j)=>q+EA[j]*rim[0]+EC[j]*rim[1]+EF[j]*.004),out=EA.map((q,j)=>q*cos(a)+EC[j]*sin(a));
      const inward=r()<.6,d=out.map((q,j)=>(inward?-.55:.5)*q+EF[j]*.7+EA[j]*.35);
      grow(side(at),side(d),side(d.map((q,j)=>q+EA[j]*.5+(j===1?-.6:0))),mix(.016,.046,r()**1.4),.00062,-.5-.4*r(),()=>['ear'+b,1],4);
    }
    for(let i=0;i<20;i++) {                                                    // lashes, on the edge of the lid
      const a=mix(-.75,.75,i/19),{c,u,up}=EYE.axes,q=H.at(EYE.u,EYE.v,EYE.z),d=[0,1,2].map(j=>u[j]*sin(a)+c[j]*cos(a)),f=d.map((g,j)=>g-up[j]*.12);
      grow(side(q.map((g,j)=>g+d[j]*EYE.r*1.07+up[j]*.0015)),side(f),side(d.map((g,j)=>g+up[j]*.55)),.012+.006*cos(a),.0008,-2,()=>['lid'+b,1],3);
    }
  }
  for(let i=0;i<340;i++) {                                                     // tuft
    const u=mix(-.030,.052,r()),z=(r()-.5)*.090,q=H.at(u,.036-abs(u-.015)*.16-z*z*5,z),s=(r()-.5)*.9;
    grow(q,[S+C*.7,C-S*.7,z*3+s*.4],[C*.95-S*.1,-S*.95-C*.1,z*4+s],mix(.022,.052,r()),.0010,-1,()=>['head',1],5,.8);
  }
  return all;
}
// It hangs, swings with her hips, and goes after flies.
function tail(me,{a,t,dt,w,ph,trot,pitch,slope}) {
  const {B}=me;
  // tail: hangs, swings with her hips, and goes after flies
  if(me.swish<=0 && random()<dt*.24){me.swish=1;me.side=random()<.5?-1:1;me.beats=1+(random()*2|0);}
  me.swish=max(0,me.swish-dt/(1.25*(me.beats??1)));
  const q=me.swish?sin((1-me.swish)*TAU*(me.beats??1))*me.side*ease(0,.2,me.swish)*ease(1,.85,me.swish):0,hang=w*.05*sin(ph-.8)+.02*sin(t*.8+a.nod);
  const goal=q*.62+hang;me.swayV+=((goal-me.sway)*95-me.swayV*11)*min(dt,.033);me.sway+=me.swayV*min(dt,.033);
  const late=me.swayV*.028,lift=-abs(me.sway)*.30-.10*trot;
  B.tail1.rotation.set(me.sway*.35,0,lift*.6-pitch-slope*.5);
  for(let i=2;i<7;i++)B['tail'+i].rotation.set(me.sway*(.42+.03*i)-late*(.10+.05*i),0,i<4?lift*.25:-lift*.12);
  me.u.uSway.value.set(0,0,0);me.u.uSway.value.z=clamp(me.swayV*.018,-.08,.08);
}

const kind=breed({name:'Cow',file:'assets/cow.bin?v=2',BONES,SIDED,H,EYE,coat,hairs,strands,tail,
  size:1,stance:[.151,.156],toe:[.568,-.682],lip:[.505,-.125],neck:[-.80,-.44,-.24],face:-.50,       // neck: how each bone of it bends to graze
  ball:[.2,.85,0,1.75],levels:[[4.5,.017],[9,.027],[20,.043],[45,.075]],shade:.034,hairFar:34,
  top:3,sees:[17,2.3,1.15],haste:1,hairGone:1e9,trot:[1.15,1.7],stride:[.74,.42],slow:.42});
export const Cow=kind.Animal,loadCow=kind.load;

// The looks of a herd: mostly black and white, now and then a red one.
export function looks(i,seed=0) {
  const r=dice(900+i*37+seed);for(let q=0;q<3;q++)r();
  const red=i%4===3;
  return {dark:red?new T.Color(.150,.043,.018):new T.Color(.0135,.0112,.0105),seed:new T.Vector3(r()*40,r()*40,r()*40),cover:mix(-.045,.085,r()),blaze:i%3===2?0:mix(.25,1,r()),pink:red?.9:r()*.75};
}
export const cowsOf=(scene,count)=>kind.herdIn(scene,count,looks);
