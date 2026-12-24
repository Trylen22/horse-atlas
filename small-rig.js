// The bones at rest of the ewe and the goat, shared by the page (ewe.js, nanny.js) and the tool that grows them (tools/cow/grow-small.mjs).
// name: [parent, x, y, z]; the ones in SIDED come in pairs, R at +z and L at -z.
export const SIDED=new Set(['ear','lid','scapula','humerus','radius','cannon','pastern','hoof','femur','tibia','metatars','pasternH','hoofH']);
// The head's own frame: u down the face from the poll, v out of the forehead. The eye looks out to the side: across (u), up and out (c).
function rig(BONES,[deg,...POLL],eye,look) {
  const A=deg*Math.PI/180,C=Math.cos(A),S=Math.sin(A),H={
    POLL,C,S,along:[C,-S,0],
    at:(u,v,z=0)=>[POLL[0]+C*u+S*v,POLL[1]-S*u+C*v,z],
    way:(u,v,z=0)=>[C*u+S*v,-S*u+C*v,z],
    of:(x,y)=>{const p=x-POLL[0],q=y-POLL[1];return [C*p-S*q,S*p+C*q];}
  };
  const unit=v=>{const l=Math.hypot(...v);return v.map(q=>q/l);},x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],c=unit(look),u=unit(x([-.12,1,0],c));
  const EYE={...eye,axes:{c,u,up:x(c,u)}},put=(u,v,z=0)=>['head',...H.at(u,v,z)];
  BONES.jaw=put(...BONES.jaw);BONES.ear=put(...BONES.ear);BONES.lid=put(EYE.u,EYE.v,EYE.z);
  return {BONES,SIDED,H,EYE};
}
export const EWE=rig({
  body:[null,-.03,.56,0],pelvis:['body',-.26,.62,0],chest:['body',.16,.55,0],
  neck1:['chest',.315,.60,0],neck2:['neck1',.405,.68,0],neck3:['neck2',.480,.765,0],head:['neck3',.545,.850,0],
  jaw:[.045,-.088],ear:[.024,-.026,.044],lid:null,
  tail1:['pelvis',-.485,.690,0],tail2:['tail1',-.520,.610,0],
  scapula:['chest',.250,.680,.070],humerus:['scapula',.360,.500,.095],radius:['humerus',.245,.415,.095],cannon:['radius',.262,.235,.085],pastern:['cannon',.255,.085,.085],hoof:['pastern',.275,.040,.085],
  femur:['pelvis',-.320,.560,.080],tibia:['femur',-.215,.430,.110],metatars:['tibia',-.400,.275,.090],pasternH:['metatars',-.395,.085,.088],hoofH:['pasternH',-.375,.040,.088]
},[47,.575,.905],{u:.098,v:-.0185,z:.0462,r:.0172},[.34,.05,1]);
export const GOAT=rig({
  body:[null,-.04,.66,0],pelvis:['body',-.28,.745,0],chest:['body',.19,.65,0],
  neck1:['chest',.330,.740,0],neck2:['neck1',.410,.840,0],neck3:['neck2',.475,.945,0],head:['neck3',.530,1.050,0],
  jaw:[.045,-.090],ear:[.026,-.024,.046],lid:null,
  tail1:['pelvis',-.500,.825,0],tail2:['tail1',-.550,.865,0],udder:['pelvis',-.330,.520,0],
  scapula:['chest',.285,.825,.060],humerus:['scapula',.395,.615,.085],radius:['humerus',.275,.505,.085],cannon:['radius',.292,.285,.080],pastern:['cannon',.285,.100,.080],hoof:['pastern',.308,.046,.080],
  femur:['pelvis',-.345,.700,.075],tibia:['femur',-.225,.530,.100],metatars:['tibia',-.435,.335,.085],pasternH:['metatars',-.430,.100,.084],hoofH:['pasternH',-.405,.046,.084]
},[42,.555,1.115],{u:.099,v:-.0190,z:.0452,r:.0174},[.32,.06,1]);
