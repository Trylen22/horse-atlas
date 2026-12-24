// Grows the ewe and the goat: node tools/cow/grow-small.mjs ewe|goat [coarse]  ->  assets/ewe.bin, assets/goat.bin
// A Suffolk, black bare head and legs in a thick white fleece; and a horned doe, long in the leg and neck. Tools: sculpt.mjs.
import {rigOf,sculptor,clamp,mix,ramp,unit,cross} from './sculpt.mjs';
const which=process.argv[2],rigs=await rigOf('small-rig.js'),ewe=which==='ewe',R=ewe?rigs.EWE:rigs.GOAT;
const {BONES,H,EYE}=R,{loft,egg,limb,claw,joint,shapes,slot,grow}=sculptor(R),{sqrt,max,cos,sin,abs,PI}=Math;
const h=H.at,hu=(a,b,z=0)=>H.way(a,b,z),face=H.along,back=[-1,-.32,0],down=[-.3,-.95,0],p2=(u,v)=>h(u,v).slice(0,2),at=n=>BONES[n].slice(1);
const WOOL=3;

// Legs below the body: the same for both, by their own bones.
function legs(g) {
  const [,,zf]=at('cannon'),[ex,ey]=at('radius'),[kx,ky]=at('cannon'),[fx,fy]=at('pastern'),[sx,sy,sz]=at('tibia'),[hx,hy,hz]=at('metatars'),[px,py,pz]=at('pasternH');
  limb([ex+.004,ey,zf+.006],[kx-.003,ky+.07,zf+.002],.034*g,.0245*g,{k:.022,bone:'radius'});
  limb([kx-.003,ky+.07,zf+.002],[kx,ky+.018,zf],.0245*g,.0200*g,{k:.015,bone:'radius'});
  egg([ex+.020,ey-.055,zf+.008],[.060*g,.0155,.0185],{axis:[-.08,1,0],face:[1,0,0],k:.014,bone:'radius'});
  egg([ex-.024,ey-.004,zf+.010],[.026,.021,.017],{axis:[0,1,0],face:[1,0,0],k:.018,bone:'radius'});              // point of the elbow
  egg([kx+.004,ky,zf],[.031*g,.0212*g,.0222*g],{axis:[0,1,0],face:[1,0,0],k:.010,bone:'cannon',bones:joint('radius','cannon',ky+.014,ky-.014)});
  limb([kx-.013,ky+.010,zf],[kx-.013,ky-.014,zf],.0115*g,.0100*g,{k:.009,bone:'cannon',bones:joint('radius','cannon',ky+.014,ky-.014)});
  limb([kx+.002,ky-.018,zf],[fx+.003,fy+.012,zf],.0152*g,.0148*g,{k:.011,bone:'cannon'});
  limb([kx-.013,ky-.015,zf],[fx-.011,fy+.012,zf],.0086*g,.0092*g,{k:.007,bone:'cannon'});
  egg([fx,fy,zf],[.0215*g,.0212*g,.0215*g],{axis:[0,1,0],face:[1,0,0],k:.009,bone:'pastern'});
  limb([sx-.055,sy-.015,sz-.012],[hx+.018,hy+.040,hz+.003],.044*g,.0235*g,{k:.028,bone:'tibia',flow:[-.4,-.9,0]});
  limb([hx+.018,hy+.040,hz+.003],[hx+.008,hy+.008,hz],.0235*g,.0195*g,{k:.015,bone:'tibia',flow:[-.4,-.9,0]});
  egg([hx+.002,hy,hz],[.037*g,.0225*g,.0205*g],{axis:[.1,1,0],face:[1,0,0],k:.012,bone:'metatars',bones:joint('tibia','metatars',hy+.014,hy-.016)});
  limb([hx-.012,hy-.002,hz],[hx-.037,hy+.042,hz],.0150*g,.0118*g,{k:.011,bone:'tibia',flow:[-.2,-1,0]});                   // point of the hock
  limb([hx+.012,sy-.020,hz+.002],[hx-.035,hy+.045,hz],.0190*g,.0090*g,{k:.016,bone:'tibia',flow:[-.3,-.9,0]});             // and the string above it
  egg([hx-.004,hy+.068,hz],[.064,.034,.0140],{axis:[.16,1,0],face:[1,-.16,0],k:.014,bone:'tibia',flow:[-.3,-.9,0]});
  limb([hx+.003,hy-.018,hz],[px+.003,py+.012,pz],.0160*g,.0153*g,{k:.011,bone:'metatars'});
  limb([hx-.019,hy-.010,hz],[px-.012,py+.012,pz],.0088*g,.0092*g,{k:.007,bone:'metatars'});
  egg([px,py,pz],[.0215*g,.0212*g,.0215*g],{axis:[0,1,0],face:[1,0,0],k:.009,bone:'pasternH'});
  for(const [x,y,z,toe,p,f] of [[fx,fy,zf,at('hoof')[0]+.037,'pastern','hoof'],[px,py,pz,at('hoofH')[0]+.035,'pasternH','hoofH']])for(const s of [-1,1]) {
    limb([x,y-.003,z+s*.0085],[toe-.046*g,.037*g,z+s*.0140*g],.0150*g,.0142*g,{k:.009,bone:p,flow:[.3,-1,0]});
    egg([x-.019*g,y-.022,z+s*.0110],[.0105,.0072,.0066],{axis:[-.28,-.9,0],face:[1,0,0],k:.005,bone:p,stuff:1});           // dewclaw
    claw(toe,z+s*.0152*g,-s,f,{high:.038*g,long:.51*g,k:.003});
  }
}
// The head: outline rows down the face, then the soft parts. L is its length, poll to nose.
const jawed=L=>(x,y,z,w,q)=>{const [u,v]=H.of(x,y),f=ramp(L*.23,L*.53,u)*ramp(-L*.168,-L*.232,v);w[slot.head]+=q*(1-f);w[slot.jaw]+=q*f;};
const H0={bone:'head',flow:face};
function headOf(L,rows,{brow=1,nose=1,wide=1}) {
  const j=jawed(L);
  loft({line:[p2(0,0),p2(L,0)],k:.024,ends:[.024,.014],flow:face,stops:[[0,'head']],rows});shapes.at(-1).bones=j;
  egg(h(L*.285,-L*.235,.0365*wide),[L*.175,L*.140,.0165],{axis:hu(1,-.15),face:hu(.15,1),k:.016,...H0});                   // cheek
  limb(h(EYE.u-.045,.002,EYE.z-.006),h(EYE.u+.016,.0005,EYE.z-.001),.0120*brow,.0088*brow,{k:.020,...H0});                  // brow
  limb(h(L*.40,-.004*nose,.010),h(L*.84,-.013,.010),.0185*nose,.0135,{k:.020,...H0});                                       // nose bone
  limb(h(L*.18,-L*.335,.028*wide),h(L*.74,-L*.248,.016),.0115,.0090,{k:.012,bone:'jaw',flow:face,bones:j});                 // jaw bone
  egg(h(L*.925,-L*.095,.0145),[.0270,.0235,.0190],{axis:hu(1,-.1),face:hu(.1,1),k:.010,stuff:2,...H0});                    // muzzle
  egg(h(L*.985,-L*.120,0),[.0165,.0215,.0215],{axis:hu(1,-.1),face:hu(.1,1),k:.011,stuff:2,...H0});
  egg(h(L*.935,-L*.170,.0145),[.0260,.0098,.0165],{axis:hu(1,0),face:hu(0,1),k:.008,stuff:2,...H0});                       // upper lip
  egg(h(L*.900,-L*.232,0),[.0285,.0092,.0205],{axis:hu(1,.04),face:hu(-.04,1),k:.005,stuff:2,bone:'jaw',flow:face});         // lower lip
  egg(h(L*.815,-L*.258,0),[.0280,.0115,.0165],{axis:hu(1,.05),face:hu(0,1),k:.013,bone:'jaw',flow:face});                    // chin
  const r=EYE.r,q=r/.0300;
  for(const [lift,w] of [[.0172*q,.0058*q],[-.0150*q,.0048*q]])for(let i=0;i<8;i++) {                                      // the rims of the lids, laid on the eyeball
    const e=n=>{const a=n/8*2-1,x=.0268*q*a,y=lift*(1-a*a)-.002*q*a;return h(EYE.u+x,EYE.v+y,EYE.z+sqrt(max(1e-5,(r+.0008)**2-x*x-y*y)));};limb(e(i),e(i+1),w,w,{k:.0035,bone:'head',flow:face});}
}
function headCuts(L) {
  const q=EYE.r/.0300,cut={sub:true};
  egg(h(L*.960,-L*.082,.0190),[.0112,.0050,.0120],{axis:hu(.66,-.70,-.25),face:hu(.70,.62,.36),k:.0065,...cut});          // nostril: a slanting comma
  egg(h(L*.935,-L*.2015,.0215),[.0330,.0034,.0150],{axis:hu(1,.05),face:hu(-.05,1),k:.005,...cut});                       // mouth
  egg(h(L*1.045,-L*.197,0),[.0090,.0030,.0240],{axis:hu(1,.05),face:hu(-.05,1),k:.004,...cut});
  egg(h(L*1.045,-L*.140,0),[.0085,.0120,.0022],{axis:hu(1,.05),face:hu(-.05,1),k:.005,...cut});                            // the split in the upper lip
  egg(h(EYE.u,EYE.v+.0003,EYE.z+.020*q),[.0245*q,.0138*q,.032*q],{axis:hu(1,-.08),face:hu(.08,1),k:.002,...cut});
}
function earOf(E0,A,F,[len,thick,wide],k=.009) {
  const EA=unit(A),EF=unit(F),C=cross(EA,EF),ea=(a,f=0,s=0)=>E0.map((q,i)=>q+EA[i]*a+EF[i]*f+C[i]*s);
  limb(ea(-.012),ea(len*.42),.0140,.0130,{k:.012,bone:'ear',flow:EA});
  egg(ea(len*1.08),[len*.92,thick,wide],{axis:EA,face:EF,k,bone:'ear',flow:EA});
  return ()=>egg(ea(len*1.10,thick*.98),[len*.70,thick*.62,wide*.64],{axis:EA,face:EF,k:.004,sub:true});
}

if(ewe) {
  const W={stuff:WOOL,flow:[-.35,-.9,0]};
  // the fleece, a hand deep
  loft({line:[[-.495,0],[.435,0]],k:.05,ends:[.045,.055],...W,stops:[[.24,'pelvis'],[.50,'body'],[.76,'chest']],rows:[
    // at   top  bottom widest half  roof  keel
    [0,   .705,.500,.605,.075,2.0,2.0],
    [.06, .760,.445,.600,.130,2.1,2.0],
    [.16, .790,.405,.590,.170,2.2,2.0],
    [.30, .800,.368,.570,.200,2.3,2.1],
    [.48, .796,.338,.550,.220,2.3,2.2],
    [.64, .797,.328,.550,.216,2.2,2.2],
    [.78, .803,.330,.550,.193,2.1,2.2],
    [.88, .790,.345,.560,.168,2.0,2.1],
    [.95, .745,.380,.565,.138,2.0,2.0],
    [1,   .685,.430,.560,.100,2.0,2.0]]});
  loft({line:[[.23,.600],[.335,.655],[.420,.730],[.490,.812]],k:.075,ends:[.05,.018],...W,flow:[-.7,-.7,0],stops:[[.10,'chest'],[.38,'neck1'],[.66,'neck2'],[.93,'neck3']],rows:[
    [0,  .170,-.215,-.02,.140,1.9,2.0],[.35,.142,-.185,-.015,.122,1.9,1.9],[.7,.112,-.140,-.01,.103,2,1.9],[.92,.095,-.112,0,.090,2,2],[1,.082,-.096,0,.078,2,2]]});
  // under it, the bare neck running up into the head
  loft({line:[[.40,.715],[.480,.800],[.552,.872]],k:.028,ends:[.03,.02],flow:[-.7,-.7,0],stops:[[.2,'neck2'],[.6,'neck3'],[.95,'head']],rows:[[0,.055,-.080,0,.056,2,2],[.5,.053,-.078,0,.052,2,2],[1,.046,-.080,-.01,.045,2,2]]});
  egg([.250,.590,.120],[.150,.090,.055],{axis:[.32,-.52,.10],face:[.85,.53,0],k:.06,bone:'scapula',...W});
  limb([.330,.535,.118],[.255,.425,.108],.075,.066,{k:.05,bone:'humerus',...W});
  limb([.250,.415,.104],[.260,.318,.094],.064,.047,{k:.035,bone:'radius',...W});                                          // wool to just above the knee
  egg([.375,.460,0],[.090,.085,.100],{axis:[1,.35,0],k:.06,bone:'chest',...W});
  egg([-.325,.545,.105],[.175,.140,.082],{axis:[.10,-1,.05],face:[1,0,0],k:.06,bone:'femur',...W});
  limb([-.250,.510,.122],[-.335,.395,.110],.088,.066,{k:.05,bone:'tibia',...W});
  limb([-.335,.400,.108],[-.385,.340,.096],.060,.042,{k:.035,bone:'tibia',...W});                                         // and above the hock
  limb([-.440,.620,.065],[-.425,.450,.085],.066,.048,{k:.05,bone:'femur',...W});
  limb([-.478,.705,0],[-.522,.610,0],.040,.036,{k:.022,bone:'tail1',...W});limb([-.522,.610,0],[-.530,.555,0],.036,.026,{k:.012,bone:'tail2',...W});
  legs(1);
  const L=.285;
  headOf(L,[
    [0,   .002,-.086,-.030,.0420,2.2,2.0],
    [.12, .012,-.104,-.028,.0505,2.5,2.0],
    [.28, .018,-.114,-.027,.0545,2.7,2.1],
    [.42, .020,-.109,-.028,.0510,2.6,2.1],
    [.56, .017,-.094,-.030,.0425,2.4,2.2],
    [.72, .010,-.078,-.030,.0365,2.3,2.2],
    [.88, .000,-.067,-.032,.0335,2.2,2.2],
    [1,  -.013,-.058,-.036,.0265,2.1,2.1]],{nose:1.08});
  egg(h(.002,-.018),[.032,.022,.042],{axis:hu(1,0),face:hu(0,1),k:.035,...H0});
  const cup=earOf(h(.024,-.026,.044),[-.10,-.24,.95],[.90,-.32,.06],[.068,.0088,.0250]);
  headCuts(L);cup();
} else {
  loft({line:[[-.500,0],[.415,0]],k:.03,ends:[.028,.040],flow:back,stops:[[.24,'pelvis'],[.50,'body'],[.76,'chest']],rows:[
    [0,   .822,.690,.755,.045,2.0,2.0],
    [.07, .858,.620,.735,.088,1.9,2.0],
    [.18, .878,.560,.720,.118,1.8,2.0],
    [.32, .872,.515,.680,.145,1.8,2.0],
    [.48, .864,.472,.640,.170,1.75,2.1],
    [.64, .872,.462,.640,.162,1.65,2.1],
    [.78, .897,.470,.650,.132,1.5,2.0],
    [.88, .890,.492,.655,.110,1.6,2.0],
    [.95, .835,.525,.660,.088,1.8,2.0],
    [1,   .775,.575,.660,.066,2.0,2.0]]});
  loft({line:[[.215,.700],[.320,.765],[.400,.860],[.465,.960],[.528,1.062]],k:.055,ends:[.05,.022],flow:[-.7,-.7,0],stops:[[.12,'chest'],[.34,'neck1'],[.58,'neck2'],[.80,'neck3'],[.97,'head']],rows:[
    [0,.165,-.180,-.02,.088,1.8,2],[.3,.108,-.130,-.01,.068,1.8,2],[.55,.080,-.090,0,.054,1.9,2],[.8,.064,-.071,0,.046,2,2],[1,.055,-.066,0,.044,2,2]]});
  egg([.295,.720,.098],[.140,.058,.030],{axis:[.32,-.62,.10],face:[.85,.53,0],k:.045,bone:'scapula',flow:down});
  limb([.390,.620,.082],[.295,.520,.090],.050,.044,{k:.045,bone:'humerus',flow:down});
  egg([.352,.585,0],[.080,.058,.058],{axis:[1,.35,0],k:.06,bone:'chest',flow:[-.5,-1,0]});
  egg([-.355,.735,.060],[.135,.075,.062],{axis:[1,.02,0],k:.04,bone:'pelvis',flow:[-.8,-.6,0]});
  egg([-.475,.770,.046],[.024,.026,.021],{axis:[1,0,0],k:.026,bone:'pelvis',flow:[-.2,-1,0]});
  egg([-.345,.625,.092],[.150,.098,.048],{axis:[.12,-1,.10],face:[1,0,0],k:.045,bone:'femur',flow:down});
  limb([-.460,.735,.052],[-.410,.500,.082],.040,.028,{k:.04,bone:'femur',flow:[-.05,-1,0]});
  limb([-.270,.700,.088],[-.228,.545,.102],.052,.042,{k:.045,bone:'femur',flow:down});
  egg([-.160,.545,.110],[.095,.036,.018],{axis:[.88,-.42,0],face:[.42,.88,0],k:.05,bone:'pelvis',flow:down});               // flank fold
  egg([-.345,.505,.036],[.075,.062,.046],{axis:[1,.04,0],k:.020,bone:'udder',stuff:3,flow:[0,-1,0]});
  limb([-.330,.462,.040],[-.326,.420,.046],.0135,.0085,{k:.012,bone:'udder',stuff:3,flow:[0,-1,0]});
  limb([-.485,.835,0],[-.555,.870,0],.026,.019,{k:.018,bone:'tail1',flow:[-1,.4,0]});limb([-.555,.870,0],[-.590,.925,0],.019,.008,{k:.006,bone:'tail2',flow:[-.4,1,0]});
  legs(1.06);
  const L=.290;
  headOf(L,[
    [0,   .000,-.088,-.030,.0440,2.2,2.0],
    [.12, .014,-.106,-.028,.0520,2.5,2.0],
    [.28, .020,-.114,-.027,.0550,2.7,2.1],
    [.42, .016,-.106,-.028,.0500,2.6,2.1],
    [.56, .010,-.091,-.030,.0415,2.4,2.2],
    [.72, .004,-.076,-.030,.0355,2.3,2.2],
    [.88, -.002,-.066,-.032,.0330,2.2,2.2],
    [1,  -.012,-.058,-.036,.0265,2.1,2.1]],{brow:1.1});
  egg(h(.004,-.012),[.034,.024,.046],{axis:hu(1,0),face:hu(0,1),k:.035,...H0});
  const cup=earOf(h(.030,-.030,.046),[-.12,-.10,.95],[.92,-.22,.12],[.086,.0088,.0265]);
  // horns: up off the poll, back over the neck, tips turned out; ringed
  const G=[[.018,.004,.021],[.006,.050,.026],[-.018,.094,.033],[-.052,.130,.043],[-.095,.152,.057],[-.140,.158,.074],[-.182,.150,.093],[-.216,.132,.112]],n=40;
  const on=t=>{const u=t*(G.length-1),i=Math.min(G.length-2,u|0),f=u-i,a=G[max(0,i-1)],b=G[i],c=G[i+1],d=G[Math.min(G.length-1,i+2)];return h(...[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f*f+(3*b[j]-a[j]-3*c[j]+d[j])*f**3)));};
  for(let i=0;i<n;i++){const a=on(i/n),b=on((i+1)/n),w=t=>(.0205*(1-t)**.72+.0045)*(1+.105*cos(t*2*PI*15)*(1-t*.7));limb(a,b,w(i/n),w((i+1)/n),{k:.004,bone:'head',stuff:1,flow:[b[0]-a[0],b[1]-a[1],b[2]-a[2]]});}
  headCuts(L);cup();
}

// The last word on the surface: a fleece parts into locks; a goat shows her spine and ribs.
const noise=(s=>{const v=new Float32Array(32768).map(()=>{s=(s*48271)%2147483647;return s/2147483647;}),g=(x,y,z)=>v[(x&31)+32*(y&31)+1024*(z&31)];return (x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),e=q=>q*q*(3-2*q),a=e(x-X),b=e(y-Y),c=e(z-Z),m=(p,q,t)=>p+(q-p)*t;
  return m(m(m(g(X,Y,Z),g(X+1,Y,Z),a),m(g(X,Y+1,Z),g(X+1,Y+1,Z),a),b),m(m(g(X,Y,Z+1),g(X+1,Y,Z+1),a),m(g(X,Y+1,Z+1),g(X+1,Y+1,Z+1),a),b),c);};})(77);
// turned three ways and averaged, so the lumps follow no grid
const locks=(x,y,z,f)=>{let s=0;z=sqrt(z*z+.0012);                                                  // (level across the middle, or it creases there)
  for(const [a,b,o] of [[.7,.4,0],[2.1,1.1,11],[3.9,-.8,23]]){const c=cos(a),n=sin(a),X=x*c-z*n,Z=x*n+z*c,C=cos(b),N=sin(b),Y=y*C-X*N;s+=noise((y*N+X*C)*f+o,Y*f*.8+o,Z*f+o);}return clamp((s/3-.5)*1.9+.5);};
const wool=(x,y,z)=>ramp(.565,.500,x+.55*(y-.80))*ramp(.300,.345,y);
function skin(x,y,z,d) {
  if(d>.04 || d<-.04)return d;
  if(ewe){const w=wool(x,y,z);return w>0?d-w*(.016*(locks(x,y,z,15)-.5)+.013*(locks(x+3,y,z,27)-.5)):d;}
  if(y<.6)return d;
  const rib=ramp(.085,.135,z)*ramp(-.17,-.11,x)*ramp(.22,.15,x)*ramp(.58,.66,y)*ramp(.82,.74,y),spine=ramp(.030,.008,z)*ramp(.835,.86,y)*ramp(-.45,-.36,x)*ramp(.28,.18,x);
  return d-.0009*rib*cos((x+.34*(y-.6))*2*PI/.043)-.0013*spine*cos(x*2*PI/.036);
}
grow({file:new URL(`../../assets/${which}.bin`,import.meta.url),coarse:process.argv[3]==='coarse',surface:skin,
  slack:ewe?p=>p[0]>.60?.25:clamp((p[1]-.20)/.2,.18,1):p=>p[0]>.56?.25:clamp((p[1]-.25)/.2,.18,1),
  // finest where the eye, the nostril and the mouth are
  grid:ewe?(steps,G)=>({X:steps(-.60,[.48,.0112],[.595,.0066],[.690,.0028],[.715,.0044],[.79,.0030]),Y:steps(-.015,[.075,.0044],[.655,.0112],[.712,.0033],[.790,.0070],[.868,.0028],[.96,.0054]),Z:steps(-.0016*G,[.030,.0036],[.068,.0029],[.105,.0050],[.26,.0106])})
         :(steps,G)=>({X:steps(-.63,[.36,.0118],[.585,.0070],[.675,.0028],[.705,.0044],[.79,.0030]),Y:steps(-.015,[.085,.0046],[.86,.0118],[.925,.0033],[.985,.0055],[1.075,.0028],[1.16,.0050],[1.39,.0066]),Z:steps(-.0016*G,[.030,.0038],[.068,.0030],[.105,.0054],[.21,.0096])})});
