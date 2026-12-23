// Grows the cow: node tools/cow/grow.mjs [coarse]  ->  assets/cow.bin
// A Holstein, 1.45 m at the withers. The body is lofted cross-sections and muscle shapes, all distance fields, melted
// into one surface (surface nets on a grid that is finer at the head and feet). Every vertex keeps how shut-in it is,
// which way the hair lies there, what it is made of, and its bones. Only her right half is worked out; cow.js mirrors it.
// +x forward, +y up, +z her right, metres, feet at 0.
import {writeFileSync,readFileSync} from 'node:fs';
const {BONES,H,EYE}=await import('data:text/javascript;base64,'+readFileSync(new URL('../../cow-rig.js',import.meta.url)).toString('base64'));

const {abs,sqrt,min,max,hypot,exp,floor,ceil,cos,sin,PI,sign}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const names=Object.keys(BONES),slot=Object.fromEntries(names.map((n,i)=>[n,i])),NB=names.length;
const unit=v=>{const l=hypot(...v)||1;return v.map(q=>q/l);},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// ── shapes ──
// A smooth curve through [x,y] knots that never overshoots them, kept as a table.
function curve(knots) {
  const n=knots.length,X=knots.map(k=>k[0]),Y=knots.map(k=>k[1]),slope=[],m=[];
  for(let i=0;i<n-1;i++)slope.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
  for(let i=0;i<n;i++){const a=slope[i-1],b=slope[i];m.push(a===undefined?b:b===undefined?a:a*b<=0?0:2*a*b/(a+b));}
  const N=400,table=new Float64Array(N+2),lo=X[0],hi=X[n-1];
  for(let q=0,i=0;q<=N;q++) {
    const x=lo+(hi-lo)*q/N;while(i<n-2 && x>X[i+1])i++;
    const w=X[i+1]-X[i],t=(x-X[i])/w,t2=t*t,t3=t2*t;
    table[q]=(2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*w*m[i]+(3*t2-2*t3)*Y[i+1]+(t3-t2)*w*m[i+1];
  }
  table[N+1]=table[N];
  return x=>{const u=clamp((x-lo)/(hi-lo))*N,i=u|0;return table[i]+(table[i+1]-table[i])*(u-i);};
}
const shapes=[];
const add=(d,{k=.03,bone,flow=[0,-1,0],stuff=0,sub=false,bones,near=Infinity}={})=>{shapes.push({d,k,flow:unit(flow),stuff,sub,near,bones:bones??((x,y,z,w,q)=>{w[slot[bone]]+=q;})});};
// Cross-sections strung on a line. rows: [how far along 0..1, up, down, where it is widest, half width, roundness up, roundness down]
function loft({line,rows,ends:[capA,capB],stops,...o}) {
  const seg=[];let total=0;
  if(line.length>2)line=line.slice(0,-1).flatMap((b,i)=>{const a=line[max(0,i-1)],c=line[i+1],d=line[min(line.length-1,i+2)];return [0,1,2,3,4,5].map(q=>{const t=q/6;return [0,1].map(j=>b[j]+.5*t*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j]))));});}).concat([line.at(-1)]);
  for(let i=0;i<line.length-1;i++){const [a,b]=line[i],[c,d]=line[i+1],l=hypot(c-a,d-b);seg.push([a,b,(c-a)/l,(d-b)/l,l,total]);total+=l;}
  const [up,down,wide,half,ru,rd]=[1,2,3,4,5,6].map(j=>curve(rows.map(r=>[r[0],r[j]])));
  let S=0,V=0,E=0;
  const at=(x,y)=>{
    let best=1e9;
    seg.forEach(([a,b,u,w,l,s],i)=>{
      const p=x-a,q=y-b,t=p*u+q*w,c=clamp(t,0,l),v=q*u-p*w,e=t-c,d=e*e+v*v;
      if(d<best){best=d;S=(s+c)/total;const end=(i===0 && t<0)||(i===seg.length-1 && t>l);E=end?e:0;V=end?v:(v<0?-1:1)*sqrt(d);}
    });
  };
  add((x,y,z)=>{
    at(x,y);
    const c=wide(S),v=V-c,h=v>0?up(S)-c:c-down(S),w=half(S),n=v>0?ru(S):rd(S),a=abs(v)/h,b=abs(z)/w;
    let r=(a**n+b**n)**(1/n);const cap=E<0?capA:capB,R=sqrt(r*r+(E/cap)**2);
    if(R<.08)return -.9*min(h,w);
    const ga=r?(a/r)**(n-1)/h:0,gb=r?(b/r)**(n-1)/w:0;
    return (R-1)*R/max(1e-6,hypot(r*ga,r*gb,E/(cap*cap)));
  },{...o,bones:(x,y,z,w,q)=>{
    at(x,y);let i=0;while(i<stops.length-1 && S>stops[i+1][0])i++;
    if(S<=stops[0][0] || i===stops.length-1){w[slot[stops[S<=stops[0][0]?0:i][1]]]+=q;return;}
    const f=ramp(stops[i][0],stops[i+1][0],S);w[slot[stops[i][1]]]+=q*(1-f);w[slot[stops[i+1][1]]]+=q*f;
  }});
}
// An egg with its long axis, the way its second axis faces, and its three radii.
function egg(c,r,{axis=[1,0,0],face=[0,1,0],...o}) {
  const A=unit(axis),k=dot(A,face),B=unit(face.map((q,i)=>q-A[i]*k)),C=cross(A,B),small=min(...r);
  add((x,y,z)=>{
    const p=[x-c[0],y-c[1],z-c[2]],a=dot(p,A)/r[0],b=dot(p,B)/r[1],e=dot(p,C)/r[2],q=hypot(a,b,e);
    return q<.01?-small:max(-small,q*(q-1)/hypot(a/r[0],b/r[1],e/r[2]));
  },o);
}
// A limb: a cone with round ends.
function limb(a,b,ra,rb,o) {
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=hypot(...d),u=d.map(q=>q/L),s=(ra-rb)/L,c=sqrt(1-s*s);
  add((x,y,z)=>{
    const p=[x-a[0],y-a[1],z-a[2]],t=dot(p,u),r=hypot(p[0]-u[0]*t,p[1]-u[1]*t,p[2]-u[2]*t),q=t*c-r*s;   // along the slanted side
    if(q<=0)return hypot(r,t)-ra;if(q>=L*c)return hypot(r,t-L)-rb;
    return r*c+t*s-ra;
  },{flow:d,...o});
}
// One claw of a cloven hoof: long, flat-soled, sloping back up to the hairline.
const CLAW=.078;
function claw(toe,z,lean,bone) {
  add((x,y,w)=>{
    const h=clamp(y/CLAW,-.3,1.3),zc=z-lean*.007*(1-h),cx=toe-.060-.040*h,a=.060-.019*h,b=.0265-.0035*h,p=(x-cx)/a,q=(w-zc)/b;
    const n=p>0?1.75:2.5,r=(abs(p)**n+abs(q)**n)**(1/n);
    const side=r<.06?-b:(r-1)*b*sqrt(1+(a*a/b/b-1)*clamp(abs(p)/max(r,1e-6))**4*.8),flat=max(-y,y-CLAW),e=.006,s=side+e,f=flat+e;
    return min(max(s,f),0)+hypot(max(s,0),max(f,0))-e;
  },{k:.006,bone,stuff:1});
}

// ── the animal ──
const back=[-1,-.32,0],down=[-.3,-.95,0],face=H.along;
loft({line:[[-.95,0],[.73,0]],k:.05,ends:[.045,.075],flow:back,stops:[[.24,'pelvis'],[.50,'body'],[.74,'chest']],rows:[
  // at    top   bottom widest half   roof  keel
  [0,    1.405,1.18, 1.30, .085, 2.0,2.0],
  [.07,  1.432,1.06, 1.27, .165, 2.0,2.0],
  [.16,  1.440, .95, 1.27, .212, 2.1,2.0],
  [.26,  1.438, .85, 1.26, .232, 2.1,2.0],
  [.34,  1.428, .77, 1.12, .262, 2.0,2.0],
  [.44,  1.415, .69, 1.03, .318, 1.9,2.05],
  [.54,  1.408, .636,1.00, .347, 1.85,2.15],
  [.64,  1.412, .620,1.00, .336, 1.75,2.15],
  [.73,  1.425, .625,1.01, .296, 1.60,2.1],
  [.81,  1.440, .640,1.02, .255, 1.45,2.1],
  [.89,  1.415, .665,1.02, .222, 1.5,2.1],
  [.96,  1.31,  .72, 1.00, .178, 1.8,2.1],
  [1,    1.21,  .78,  .98, .140, 2.0,2.0]]});
const neckline=[[.36,1.06],[.50,1.12],[.64,1.185],[.78,1.265],[.90,1.345],[1.00,1.415],[1.09,1.475]];
loft({line:neckline,k:.11,ends:[.12,.05],flow:[-.7,-.7,0],stops:[[.12,'chest'],[.30,'neck1'],[.56,'neck2'],[.80,'neck3'],[.97,'head']],rows:[
  [0,  .30,-.33,-.03,.150,1.5,2.0],
  [.2, .265,-.32,-.03,.132,1.5,2.0],
  [.4, .208,-.262,-.03,.108,1.6,1.9],
  [.6, .165,-.212,-.03,.092,1.7,1.9],
  [.8, .130,-.176,-.03,.084,1.9,2.0],
  [1,  .100,-.150,-.03,.082,2.0,2.0]]});
// dewlap: a thin curtain from the throat to the brisket
loft({line:[[.665,.72],[.735,.815],[.80,.93],[.88,1.045],[.97,1.155],[1.05,1.235]],k:.055,ends:[.06,.05],flow:[.1,-1,0],stops:[[.1,'chest'],[.4,'neck1'],[.65,'neck2'],[.92,'neck3']],rows:[
  [0,.05,-.050,0,.050,2,2],[.16,.06,-.056,0,.034,2,1.8],[.30,.06,-.066,0,.024,2,1.6],[.42,.058,-.057,0,.021,2,1.6],[.55,.055,-.064,0,.019,2,1.6],[.68,.05,-.052,0,.019,2,1.6],[.82,.04,-.046,0,.021,2,1.7],[1,.03,-.028,0,.028,2,2]]});

// forehand
egg([.455,1.165,.168],[.235,.095,.046],{axis:[.32,-.52,.10],face:[.85,.53,0],k:.075,bone:'scapula',flow:down});
limb([.40,1.355,.105],[.575,1.04,.195],.030,.034,{k:.085,bone:'scapula',flow:down});           // the ridge of the shoulder blade
egg([.475,.945,.172],[.155,.115,.052],{axis:[.35,-.9,.05],face:[1,.3,0],k:.06,bone:'humerus',flow:down});
limb([.655,.985,.148],[.50,.845,.168],.072,.066,{k:.075,bone:'humerus',flow:down});
egg([.655,.735,0],[.155,.105,.112],{axis:[1,.35,0],k:.08,bone:'chest',flow:[-.5,-1,0]});
egg([.52,.70,.075],[.13,.075,.065],{axis:[1,.2,0],k:.06,bone:'chest',flow:[-.6,-1,0]});
limb([.445,.800,.168],[.466,.600,.157],.073,.046,{k:.04,bone:'radius'});
limb([.466,.600,.157],[.476,.450,.151],.046,.0385,{k:.03,bone:'radius'});
egg([.497,.685,.170],[.115,.030,.036],{axis:[-.08,1,0],face:[1,0,0],k:.026,bone:'radius'});
egg([.425,.690,.160],[.110,.030,.032],{axis:[.12,1,0],face:[1,0,0],k:.026,bone:'radius'});
egg([.392,.795,.170],[.050,.040,.032],{axis:[0,1,0],face:[1,0,0],k:.035,bone:'radius'});             // point of the elbow
egg([.484,.418,.151],[.060,.041,.0435],{axis:[0,1,0],face:[1,0,0],k:.02,bone:'cannon',bones:joint('radius','cannon',.44,.39)});
limb([.448,.440,.151],[.446,.395,.151],.022,.019,{k:.018,bone:'cannon',bones:joint('radius','cannon',.44,.39)});
limb([.480,.385,.151],[.471,.180,.151],.0295,.0290,{k:.022,bone:'cannon'});
limb([.446,.390,.151],[.439,.180,.151],.0160,.0175,{k:.014,bone:'cannon'});
egg([.463,.156,.151],[.041,.0415,.043],{axis:[0,1,0],face:[1,0,0],k:.018,bone:'pastern'});
// hindquarters
egg([-.66,1.265,.115],[.235,.115,.100],{axis:[1,.02,0],k:.06,bone:'pelvis',flow:[-.8,-.6,0]});
egg([-.475,1.358,.215],[.062,.037,.046],{axis:[.9,.3,.1],k:.062,bone:'pelvis',flow:[-.8,-.6,0]});    // hook bone
limb([-.475,1.366,.205],[-.46,1.412,.05],.028,.026,{k:.05,bone:'pelvis',flow:[-.8,-.6,0]});
egg([-.925,1.315,.082],[.040,.046,.036],{axis:[1,0,0],k:.045,bone:'pelvis',flow:[-.2,-1,0]});         // pin bone
limb([-.52,1.355,.205],[-.90,1.330,.090],.030,.028,{k:.055,bone:'pelvis',flow:[-.8,-.6,0]});          // the line between them
egg([-.535,1.03,.168],[.215,.125,.066],{axis:[.18,-1,.12],face:[1,0,0],k:.08,bone:'femur',flow:down});
egg([-.745,1.02,.082],[.185,.140,.078],{axis:[.05,-1,.05],face:[1,0,0],k:.07,bone:'femur',flow:down});
egg([-.655,1.03,.150],[.255,.165,.082],{axis:[.16,-1,.12],face:[1,0,0],k:.07,bone:'femur',flow:down});
limb([-.885,1.24,.092],[-.80,.82,.145],.070,.050,{k:.06,bone:'femur',flow:[-.05,-1,0]});
limb([-.80,.82,.145],[-.79,.72,.155],.050,.030,{k:.05,bone:'tibia',flow:[-.1,-1,0]});
limb([-.50,1.20,.160],[-.425,.905,.188],.092,.072,{k:.07,bone:'femur',flow:down});
egg([-.405,.870,.194],[.062,.048,.046],{axis:[0,1,0],face:[1,0,0],k:.04,bone:'tibia',flow:down});
egg([-.300,.875,.205],[.19,.070,.032],{axis:[.88,-.42,0],face:[.42,.88,0],k:.10,bone:'pelvis',flow:down});       // flank fold
limb([-.455,.850,.184],[-.690,.610,.166],.077,.044,{k:.05,bone:'tibia',flow:[-.4,-.9,0]});
limb([-.690,.610,.166],[-.775,.545,.161],.044,.036,{k:.03,bone:'tibia',flow:[-.4,-.9,0]});
egg([-.655,.780,.168],[.150,.075,.030],{axis:[.6,.8,0],face:[.8,-.6,0],k:.05,bone:'tibia',flow:[-.4,-.9,0]});
limb([-.765,.860,.150],[-.866,.615,.160],.036,.0175,{k:.034,bone:'tibia',flow:[-.3,-.9,0]});
egg([-.795,.665,.160],[.125,.056,.0185],{axis:[.16,1,0],face:[1,-.16,0],k:.028,bone:'tibia',flow:[-.3,-.9,0]});
egg([-.790,.522,.160],[.072,.044,.040],{axis:[.1,1,0],face:[1,0,0],k:.024,bone:'metatars',bones:joint('tibia','metatars',.555,.49)});
limb([-.815,.520,.160],[-.870,.602,.160],.0290,.0235,{k:.022,bone:'tibia',flow:[-.2,-1,0]});
limb([-.790,.490,.160],[-.777,.180,.156],.0305,.0300,{k:.022,bone:'metatars'});
limb([-.832,.505,.160],[-.812,.180,.156],.0165,.0175,{k:.014,bone:'metatars'});
egg([-.785,.156,.156],[.041,.0415,.043],{axis:[0,1,0],face:[1,0,0],k:.018,bone:'pasternH'});
function joint(a,b,hi,lo){return (x,y,z,w,q)=>{const f=ramp(hi,lo,y);w[slot[a]]+=q*(1-f);w[slot[b]]+=q*f;};}
for(const [fx,z,toe,p,h] of [[.463,.151,.582,'pastern','hoof'],[-.785,.156,-.668,'pasternH','hoofH']]) {
  for(const s of [-1,1]) {
    limb([fx,.150,z+s*.018],[toe-.090,.074,z+s*.0275],.0290,.0280,{k:.018,bone:p,flow:[.3,-1,0]});
    egg([fx-.036,.112,z+s*.0220],[.0215,.0150,.0135],{axis:[-.28,-.9,0],face:[1,0,0],k:.011,bone:p,stuff:1});       // dewclaw
    claw(toe,z+s*.0300,-s,h);
  }
}

// head
const h=H.at,hu=(a,b,z=0)=>H.way(a,b,z);
const jawed=(x,y,z,w,q)=>{const [u,v]=H.of(x,y),f=ramp(.12,.28,u)*ramp(-.088,-.122,v);w[slot.head]+=q*(1-f);w[slot.jaw]+=q*f;};
loft({line:[h(0,0).slice(0,2),h(.525,0).slice(0,2)],k:.045,ends:[.045,.030],flow:face,stops:[[0,'head']],rows:[
  [0,   .004,-.165,-.060,.082,2.4,2.0],
  [.10, .024,-.198,-.052,.098,2.9,2.1],
  [.24, .032,-.214,-.044,.106,3.1,2.2],
  [.37, .028,-.210,-.042,.105,3.1,2.2],
  [.50, .019,-.190,-.048,.091,2.8,2.2],
  [.64, .011,-.165,-.054,.079,2.6,2.3],
  [.78, .006,-.150,-.058,.0735,2.5,2.4],
  [.90, .001,-.144,-.060,.0745,2.5,2.4],
  [1,  -.012,-.134,-.066,.0700,2.4,2.3]]});
shapes.at(-1).bones=jawed;
const H0={bone:'head',flow:face};
egg(h(.006,-.016),[.056,.034,.080],{axis:hu(1,0),face:hu(0,1),k:.075,...H0});                                    // poll
egg(h(.150,-.122,.070),[.094,.078,.030],{axis:hu(1,-.15),face:hu(.15,1),k:.026,...H0});                         // cheek
limb(h(.090,.000,.082),h(.205,-.008,.0885),.022,.0150,{k:.040,...H0});                                          // brow
limb(h(.20,-.006,.024),h(.45,-.018,.022),.034,.028,{k:.036,...H0});                                             // nose bone
limb(h(.10,-.178,.052),h(.40,-.132,.034),.022,.018,{k:.022,bone:'jaw',flow:face,bones:jawed});                  // jaw bone
egg(h(.488,-.046,.034),[.056,.046,.052],{axis:hu(1,-.1),face:hu(.1,1),k:.020,stuff:2,...H0});                   // muzzle
egg(h(.522,-.060,0),[.038,.044,.060],{axis:hu(1,-.1),face:hu(.1,1),k:.022,stuff:2,...H0});
egg(h(.496,-.090,.038),[.056,.019,.044],{axis:hu(1,0),face:hu(0,1),k:.016,stuff:2,...H0});                      // upper lip
egg(h(.478,-.1235,0),[.060,.0185,.058],{axis:hu(1,.04),face:hu(-.04,1),k:.010,stuff:2,bone:'jaw',flow:face});      // lower lip
egg(h(.430,-.138,0),[.056,.022,.042],{axis:hu(1,.05),face:hu(0,1),k:.026,bone:'jaw',flow:face});                   // chin
for(const [lift,r] of [[.0172,.0058],[-.0150,.0048]])for(let i=0;i<8;i++){                                       // the rims of the lids, laid on the eyeball
  const q=j=>{const a=j/8*2-1,x=.0268*a,y=lift*(1-a*a)-.002*a;return h(EYE.u+x,EYE.v+y,EYE.z+sqrt(max(4e-5,(EYE.r+.0015)**2-x*x-y*y)));};limb(q(i),q(i+1),r,r,{k:.007,bone:'head',flow:face});}
// ears: out to the side, a little back and down, open to the front
const E0=h(.040,-.052,.088),EA=unit([-.20,-.10,.95]),EF=unit([.90,-.36,.16]),ea=(a,f=0,s=0)=>{const C=cross(EA,EF);return E0.map((q,i)=>q+EA[i]*a+EF[i]*f+C[i]*s);};
limb(ea(-.02),ea(.045),.026,.0245,{k:.022,bone:'ear',flow:EA});
egg(ea(.112),[.094,.0170,.0475],{axis:EA,face:EF,k:.018,bone:'ear',flow:EA});
// udder: four quarters, and it does not melt into the thighs
const U={bone:'udder',stuff:3,flow:[0,-1,0]};
egg([-.55,.705,.062],[.215,.145,.092],{axis:[1,.04,0],k:.030,...U});
egg([-.745,.800,.052],[.090,.200,.070],{axis:[1,0,0],k:.045,...U});
egg([-.40,.700,.060],[.170,.080,.085],{axis:[1,-.18,0],k:.045,...U});
for(const [x,y,z] of [[-.465,.578,.066],[-.655,.572,.056]]){egg([x,y+.045,z],[.082,.060,.060],{axis:[1,0,0],k:.035,...U});limb([x,y+.005,z],[x+.004,y-.062,z+.004],.0175,.0125,{k:.016,...U});}
// tail: a rope to below the hock, and the core the switch grows round
const T=[[-.88,1.418,.044],[-.955,1.385,.037],[-1.002,1.30,.030],[-1.015,1.12,.0225],[-1.015,.94,.0175],[-1.015,.76,.0140],[-1.015,.62,.0130]];
for(let i=0;i<6;i++)limb([T[i][0],T[i][1],0],[T[i+1][0],T[i+1][1],0],T[i][2],T[i+1][2],{k:i?.002:.035,bone:'tail'+(i+1),bones:i?tailed:undefined,flow:[-.1,-1,0],stuff:i>4?4:0});
for(const [a,b,ra,rb] of [[.63,.57,.0130,.0230],[.57,.49,.0230,.0270],[.49,.42,.0270,.0200],[.42,.35,.0200,.0070]])limb([-1.016,a,0],[-1.016,b,0],ra,rb,{k:.003,bone:'tail6',stuff:4});
function tailed(x,y,z,w,q){let i=1;while(i<5 && y<BONES['tail'+(i+1)][2])i++;const top=BONES['tail'+i][2],low=BONES['tail'+(i+1)]?.[2]??0,f=.5*ramp(mix(top,low,.4),low,y);w[slot['tail'+i]]+=q*(1-f);w[slot['tail'+(i+1)]]+=q*f;}

// taken away: nostrils, mouth, eye socket, ear cup, the hollow of the flank and the one before the pin bones
const cut=(...a)=>{egg(...a);};
cut(h(.515,-.038,.058),[.0195,.0088,.021],{axis:hu(.50,-.85,-.35),face:hu(.75,.55,.60),k:.011,sub:true});
cut(h(.505,-.026,.071),[.0170,.0062,.014],{axis:hu(1,-.25,.1),face:hu(.25,1,.6),k:.013,sub:true});
cut(h(.500,-.1060,.070),[.058,.0050,.030],{axis:hu(1,.05),face:hu(-.05,1),k:.011,sub:true});
cut(h(.556,-.1035,0),[.018,.0044,.060],{axis:hu(1,.05),face:hu(-.05,1),k:.008,sub:true});
cut(h(EYE.u,EYE.v+.0005,EYE.z+.020),[.0245,.0138,.032],{axis:hu(1,-.08),face:hu(.08,1),k:.004,sub:true});
cut(h(.118,.026,.092),[.030,.012,.020],{axis:hu(1,0),face:hu(0,1),k:.040,sub:true});
cut(ea(.104,.0165),[.078,.0135,.0345],{axis:EA,face:EF,k:.008,sub:true});
cut([-.325,1.265,.345],[.125,.075,.048],{axis:[.75,-.65,0],face:[.65,.75,0],k:.10,sub:true});
cut([-.80,1.265,.245],[.095,.075,.045],{axis:[1,-.15,0],face:[0,1,0],k:.09,sub:true});

// The last word on the surface: ribs, faintly, and the knobs of the spine.
function skin(x,y,z,d) {
  if(d>.05 || d<-.05 || y<.7)return d;
  const side=ramp(.17,.27,z),rib=side*ramp(-.31,-.22,x)*ramp(.40,.28,x)*ramp(.76,.90,y)*ramp(1.30,1.18,y);
  if(rib>0)d-=.0017*rib*cos((x+.34*(y-1))*2*PI/.079);
  const spine=ramp(.055,.015,z)*ramp(1.34,1.38,y)*ramp(-.86,-.72,x)*ramp(.50,.36,x);
  if(spine>0)d-=.0024*spine*cos(x*2*PI/.066);
  return d;
}
const solid=shapes.filter(s=>!s.sub),holes=shapes.filter(s=>s.sub);shapes.length=0;shapes.push(...solid,...holes);const SOLID=solid.length;
function field(x,y,z,list) {
  z=abs(z);let r=1e3;
  for(const i of list) {
    const s=shapes[i],d=s.d(x,y,z),k=s.k;
    if(!s.sub){const q=max(k-abs(r-d),0);r=min(r,d)-q*q/(4*k);}else{const q=max(k-abs(r+d),0);r=max(r,-d)+q*q/(4*k);}
  }
  return skin(x,y,z,r);
}

// ── the surface ──
const G=process.argv[2]==='coarse'?1.7:1;
const steps=(from,...runs)=>{const a=[from];for(const [to,s] of runs)while(a.at(-1)<to-1e-9)a.push(a.at(-1)+s*G);return Float64Array.from(a);};
const X=steps(-1.10,[.98,.0142],[1.29,.0102],[1.60,.0060]),Y=steps(-.02,[.14,.0080],[1.05,.0175],[1.24,.0062],[1.62,.0102]),Z=steps(-.0036*G,[.115,.0074],[.42,.0134]);
const nx=X.length,ny=Y.length,nz=Z.length,at=(i,j,k)=>i+nx*(j+ny*k),F=new Float32Array(nx*ny*nz).fill(1);
const B=6,bx=ceil(nx/B),by=ceil(ny/B),bz=ceil(nz/B),lists=new Array(bx*by*bz);
for(let c=0;c<bz;c++)for(let b=0;b<by;b++)for(let a=0;a<bx;a++) {
  const i0=a*B,j0=b*B,k0=c*B,i1=min(nx-1,i0+B),j1=min(ny-1,j0+B),k1=min(nz-1,k0+B);
  const x=(X[i0]+X[i1])/2,y=(Y[j0]+Y[j1])/2,z=max(0,(Z[k0]+Z[k1])/2),R=hypot(X[i1]-X[i0],Y[j1]-Y[j0],Z[k1]-Z[k0])/2,list=[];
  for(let s=0;s<shapes.length;s++)if(shapes[s].d(x,y,z)<R*3+.20)list.push(s);
  if(!list.some(s=>s<SOLID))continue;
  lists[a+bx*(b+by*c)]=list;
  for(let k=k0;k<min(nz,k0+B);k++)for(let j=j0;j<min(ny,j0+B);j++)for(let i=i0;i<min(nx,i0+B);i++)F[at(i,j,k)]=field(X[i],Y[j],Z[k],list);
}
const P=[],near=[],cell=new Int32Array(nx*ny*nz).fill(-1);
for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++) {
  let inside=0;const f=[];
  for(let c=0;c<8;c++){f[c]=F[at(i+(c&1),j+(c>>1&1),k+(c>>2))];if(f[c]<0)inside++;}
  if(!inside || inside===8)continue;
  let a=0,b=0,c=0,n=0;
  for(let p=0;p<8;p++)for(const bit of [1,2,4]){const q=p|bit;if(q===p || f[p]<0===f[q]<0)continue;const t=f[p]/(f[p]-f[q]);a+=(p&1)+(bit===1?t:0);b+=(p>>1&1)+(bit===2?t:0);c+=(p>>2)+(bit===4?t:0);n++;}
  cell[at(i,j,k)]=P.length;
  P.push([X[i]+(X[i+1]-X[i])*a/n,Y[j]+(Y[j+1]-Y[j])*b/n,k?Z[k]+(Z[k+1]-Z[k])*c/n:0]);
  near.push([...new Set([0,1].flatMap(u=>[0,1].flatMap(v=>[0,1].flatMap(w=>lists[floor((i+u)/B)+bx*(floor((j+v)/B)+by*floor((k+w)/B))]??[]))))].sort((p,q)=>p-q));
}
const tris=[];
function quad(a,b,c,d,flip) {
  if(min(a,b,c,d)<0)throw new Error('hole in the surface');
  const l=(p,q)=>hypot(P[p][0]-P[q][0],P[p][1]-P[q][1],P[p][2]-P[q][2]),t=l(a,c)<l(b,d)?[a,b,c,a,c,d]:[a,b,d,b,c,d];
  if(flip)for(const i of [0,3])[t[i+1],t[i+2]]=[t[i+2],t[i+1]];
  tris.push(...t);
}
for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++) {
  const s=F[at(i,j,k)]<0,c=(a,b,e)=>cell[at(i-a,j-b,k-e)];
  if(s!==F[at(i+1,j,k)]<0)quad(c(0,1,1),c(0,0,1),c(0,0,0),c(0,1,0),!s);
  if(s!==F[at(i,j+1,k)]<0)quad(c(1,0,1),c(1,0,0),c(0,0,0),c(0,0,1),!s);
  if(s!==F[at(i,j,k+1)]<0)quad(c(1,1,0),c(0,1,0),c(0,0,0),c(1,0,0),!s);
}
// pull every point onto the true surface, then read off what is there
const N=P.length,nor=[],flow=[],mask=[],W=new Float32Array(N*NB),g=[0,0,0];
const grad=(x,y,z,l,e)=>{g[0]=field(x+e,y,z,l)-field(x-e,y,z,l);g[1]=field(x,y+e,z,l)-field(x,y-e,z,l);g[2]=field(x,y,z+e,l)-field(x,y,z-e,l);const q=hypot(...g)||1e-9;g[0]/=q;g[1]/=q;g[2]/=q;return q/(2*e);};
for(let v=0;v<N;v++) {
  const p=P[v],l=near[v],mid=p[2]===0;
  for(let n=0;n<3;n++){const s=grad(...p,l,.0022),d=clamp(field(...p,l)/max(s,.35),-.004,.004);for(let i=0;i<3;i++)p[i]-=g[i]*d;p[2]=mid?0:max(p[2],2e-4);}
  grad(...p,l,.0032);if(mid){g[2]=0;const q=hypot(g[0],g[1])||1;g[0]/=q;g[1]/=q;}
  const n=[...g];nor.push(n);
  let shut=0;for(const [r,w] of [[.014,.30],[.04,.36],[.10,.34]])shut+=w*clamp(1-field(p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r,l)/r);
  const w=new Float64Array(NB),f=[0,0,0],D=[];let lo=1e3,sum=0,horn=1e3,rest=1e3,bare=0;
  for(const i of l)if(i<SOLID){const d=shapes[i].d(...p);D.push([i,d]);lo=min(lo,d);if(shapes[i].stuff===1)horn=min(horn,d);else rest=min(rest,d);}
  for(const [i,d] of D){const q=exp((lo-d)/.017);if(q<.002)continue;const s=shapes[i];s.bones(...p,w,q);sum+=q;for(let a=0;a<3;a++)f[a]+=s.flow[a]*q;if(s.stuff===3)bare+=q;}
  for(let b=0;b<NB;b++)W[v*NB+b]=w[b]/sum;
  const lie=dot(f,n);for(let a=0;a<3;a++)f[a]-=n[a]*lie;flow.push(unit(f));
  mask.push([horn<.03?clamp(.5+(rest-horn)/.005):0,1-shut,bare/sum,0]);
}
// let the bones' shares spread through the skin, so nothing creases
const ring=Array.from({length:N},()=>new Set());for(let t=0;t<tris.length;t+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){ring[tris[t+a]].add(tris[t+b]);ring[tris[t+b]].add(tris[t+a]);}
const ease=P.map((p,v)=>mask[v][0]>.5?0:p[0]>1.12?.25:clamp((p[1]-.35)/.4,.18,1));
for(let n=0;n<(G>1?6:11);n++) {
  const next=W.slice();
  for(let v=0;v<N;v++){const r=ring[v],s=ease[v]*.85;if(!s)continue;for(let b=0;b<NB;b++){let q=0;for(const u of r)q+=W[u*NB+b];next[v*NB+b]=W[v*NB+b]*(1-s)+q/r.size*s;}}
  W.set(next);
}
// eyes, and lids that can shut over them
const [ex,ey,ez]=h(EYE.u,EYE.v,EYE.z);
function ball(r,rows,cols,arc,bone,code) {
  const from=P.length,{c,u,up}=EYE.axes;
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++) {
    // rows run from the front pole of the eye outward; a lid is the upper part of a shell
    const a=arc?-PI*.62+PI*1.24*j/cols:2*PI*j/cols,b=arc?mix(.05,1.45,i/rows):PI*.62*i/rows;
    const q=arc?[sin(a)*cos(b),sin(b),cos(a)*cos(b)]:[sin(b)*cos(a),sin(b)*sin(a),cos(b)],n=[0,1,2].map(e=>u[e]*q[0]+up[e]*q[1]+c[e]*q[2]);
    P.push([ex+n[0]*r,ey+n[1]*r,ez+n[2]*r]);nor.push(n);flow.push(unit(up));mask.push([0,arc?mix(.75,1,i/rows):1,0,code]);
  }
  const w=new Float32Array(NB);w[slot[bone]]=1;extra.push([from,P.length,w]);
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=from+i*(cols+1)+j,b=a+1,d=a+cols+1,e=d+1;
    for(const t of [[a,b,d],[b,e,d]]){const q=cross([0,1,2].map(i=>P[t[1]][i]-P[t[0]][i]),[0,1,2].map(i=>P[t[2]][i]-P[t[0]][i]));if(hypot(...q)<1e-12)continue;if(dot(q,nor[t[0]])+dot(q,nor[t[1]])<0)[t[1],t[2]]=[t[2],t[1]];tris.push(...t);}}
}
const extra=[];
ball(EYE.r,10,22,false,'head',1);ball(EYE.r*1.07,7,16,true,'lid',.5);

// ── to disc ──  header, then the half: position, normal, hair, what it is, bones, triangles
const M=P.length,weights=v=>{const e=extra.find(q=>v>=q[0] && v<q[1]);return e?e[2]:W.subarray(v*NB,v*NB+NB);};
if(M*2-P.filter(p=>p[2]===0).length>65535)throw new Error(`${M} points a side: too many for short indices once she is mirrored`);
const pos=new Int16Array(M*3),n8=new Int8Array(M*4),f8=new Int8Array(M*4),m8=new Uint8Array(M*4),si=new Uint8Array(M*4),sw=new Uint8Array(M*4),ix=Uint16Array.from(tris);
for(let v=0;v<M;v++) {
  for(let i=0;i<3;i++){pos[v*3+i]=Math.round(P[v][i]*16000);n8[v*4+i]=Math.round(nor[v][i]*127);f8[v*4+i]=Math.round(flow[v][i]*127);}
  for(let i=0;i<4;i++)m8[v*4+i]=Math.round(clamp(mask[v][i])*255);
  const top=[...weights(v)].map((q,b)=>[q,b]).filter(q=>q[0]>.004).sort((a,b)=>b[0]-a[0]).slice(0,4),s=top.reduce((a,q)=>a+q[0],0);let left=255;
  top.forEach(([q,b],i)=>{const u=i===top.length-1?left:Math.round(q/s*255);left-=u;si[v*4+i]=b;sw[v*4+i]=u;});
}
const head=new Uint32Array([0x31574f43,M,ix.length,0]),out=Buffer.concat([head,n8,f8,m8,si,sw,pos,ix].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)));
writeFileSync(new URL('../../assets/cow.bin',import.meta.url),out);
const lowest=min(...P.map(p=>p[1])),box=[0,1,2].map(i=>[min(...P.map(p=>p[i])),max(...P.map(p=>p[i]))].map(q=>q.toFixed(3)));
console.log(`half: ${M} points, ${ix.length/3} triangles, ${(out.length/1024).toFixed(0)} KB; box ${JSON.stringify(box)}; lowest ${lowest.toFixed(4)}`);
