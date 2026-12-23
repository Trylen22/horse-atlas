// The cow's bones at rest, shared by the page (cow.js) and the tool that grows her (tools/cow/grow.mjs).
// name: [parent, x, y, z]; the ones in SIDED come in pairs, R at +z and L at -z.
export const BONES={
  body:[null,-.10,1.12,0],pelvis:['body',-.50,1.24,0],chest:['body',.28,1.10,0],
  neck1:['chest',.53,1.135,0],neck2:['neck1',.70,1.22,0],neck3:['neck2',.88,1.33,0],head:['neck3',1.05,1.445,0],
  jaw:['head',1.085,1.365,0],ear:['head',1.093,1.480,.082],lid:['head',0,0,0],
  tail1:['pelvis',-.90,1.412,0],tail2:['tail1',-.985,1.335,0],tail3:['tail2',-1.012,1.16,0],tail4:['tail3',-1.015,.98,0],tail5:['tail4',-1.015,.80,0],tail6:['tail5',-1.015,.62,0],
  udder:['pelvis',-.55,.86,0],
  scapula:['chest',.41,1.31,.120],humerus:['scapula',.655,.975,.165],radius:['humerus',.435,.800,.168],cannon:['radius',.476,.418,.151],pastern:['cannon',.463,.158,.151],hoof:['pastern',.500,.074,.151],
  femur:['pelvis',-.620,1.150,.140],tibia:['femur',-.425,.870,.190],metatars:['tibia',-.795,.530,.160],pasternH:['metatars',-.785,.158,.156],hoofH:['pasternH',-.748,.074,.156]
};
export const SIDED=new Set(['ear','lid','scapula','humerus','radius','cannon','pastern','hoof','femur','tibia','metatars','pasternH','hoofH']);
// The head's own frame: u down the face from the poll, v out of the forehead.
const A=44*Math.PI/180,C=Math.cos(A),S=Math.sin(A),POLL=[1.100,1.540];
export const H={
  POLL,C,S,along:[C,-S,0],
  at:(u,v,z=0)=>[POLL[0]+C*u+S*v,POLL[1]-S*u+C*v,z],
  way:(u,v,z=0)=>[C*u+S*v,-S*u+C*v,z],
  of:(x,y)=>{const p=x-POLL[0],q=y-POLL[1];return [C*p-S*q,S*p+C*q];}
};
export const EYE={u:.178,v:-.024,z:.0790,r:.0300};
// The eye looks out to the side, a little forward: across (u), up and out (c).
{const unit=v=>{const l=Math.hypot(...v);return v.map(q=>q/l);},x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],c=unit([.30,.03,1]),u=unit(x([-.12,1,0],c));EYE.axes={c,u,up:x(c,u)};}
{const [x,y]=H.at(EYE.u,EYE.v);BONES.lid=['head',x,y,EYE.z];}
