// Grows the cow: node tools/cow/grow.mjs [coarse]  ->  assets/cow.bin
// A Holstein, 1.45 m at the withers. The tools are in sculpt.mjs.
import {rigOf,sculptor,clamp,mix,ramp,unit,cross} from './sculpt.mjs';
const {BONES,H,EYE}=await rigOf('cow-rig.js'),{loft,egg,limb,claw,joint,shapes,slot,grow}=sculptor({BONES,H,EYE}),{sqrt,max,cos,PI}=Math;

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
grow({file:new URL('../../assets/cow.bin',import.meta.url),coarse:process.argv[2]==='coarse',surface:skin,
  slack:p=>p[0]>1.12?.25:clamp((p[1]-.35)/.4,.18,1),
  grid:(steps,G)=>({X:steps(-1.10,[.98,.0142],[1.29,.0102],[1.60,.0060]),Y:steps(-.02,[.14,.0080],[1.05,.0175],[1.24,.0062],[1.62,.0102]),Z:steps(-.0036*G,[.115,.0074],[.42,.0134])})});
