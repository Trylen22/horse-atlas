// The Fireship horse in our valley: Fireship's body, coat and hair (fireship.js) on our horse's bones, so everything
// he already does (gallop, jump, swim, fall, drive) works without knowing which horse it is.
import * as T from 'three';
import {thin,dress} from './thin.js';
import {muddy,COAT} from './coat.js';
import {Horse,Hair,coats,noise,joints,order,buildBody} from './fireship.js';
import {dusty} from './groom.js';

// Which of our bones carries each of theirs, and where their joint sits on ours at rest.
const along={body:['body',[-.1,1.25]],pelvis:['hips',[-.49,1.335]],chest:['chest',[.27,1.29]],
  neck1:['neck1',[.52,1.375]],neck2:['neck2',[.725,1.53]],neck3:['neck3',[.895,1.70]],neck4:['neck3',[1.035,1.82]],head:['head'],
  ear:['ear'],tail1:['tail0',[-.86,1.455]],tail2:['tail0',[-.945,1.375]],tail3:['tail0',[-.98,1.28]],
  scapula:['scap'],humerus:['hum'],radius:['rad'],carpus:['can'],cannon:['can'],pastern:['pas'],hoof:['hoof'],
  femur:['fem'],tibia:['tib'],hock:['hcan'],metatars:['hcan'],pasternH:['hpas'],hoofH:['hhoof']};
const next={scapula:'humerus',humerus:'radius',radius:'cannon',cannon:'pastern',pastern:'hoof',
  femur:'tibia',tibia:'metatars',metatars:'pasternH',pasternH:'hoofH'};
const half={carpus:'can',hock:'hcan'};                 // a knee and a hock that bend half as far as the leg below them
const LAYER=31;                                        // no camera looks at this one: our own body waits here

export function build(fine) {
  return new Promise(done=>{
    const size=fine?[.0062,.0105]:[.0085,.0145];
    const here=()=>done(buildBody(...size));
    try {
      const w=new Worker(new URL('./fireship-body.js',import.meta.url),{type:'module'});
      w.onmessage=e=>{done(e.data);w.terminate();};
      w.onerror=()=>{w.terminate();here();};
      w.postMessage(size);
    } catch { here(); }
  });
}
let shape=null,grain=null;
export const body=fine=>shape??=build(fine);
export const speckle=()=>grain??=noise();
// Under our sky Fireship's black swallowed every muscle: ours is a shade up from it, the rest are as they came.
Object.assign(coats.black,{body:'#2a2220',top:'#1d1817',belly:'#352b28',point:'#171312',tip:'#2b211d'});
export {coats};

// Fewer strands when he is small on the screen: whole strands are shuffled once, then only the first part is drawn.
export function strands(hair) {
  const g=hair.mesh.geometry,ix=g.index.array,n=90,count=ix.length/n,one=new Uint32Array(n);let r=7;
  for(let i=count-1;i>0;i--){r=(r*16807)%2147483647;const j=r%(i+1);one.set(ix.subarray(i*n,i*n+n));ix.copyWithin(i*n,j*n,j*n+n);ix.set(one,j*n);}
  const wide=hair.u.uWidth.value;
  return part=>{g.setDrawRange(0,Math.round(count*part)*n);hair.u.uWidth.value=wide/Math.sqrt(part);};
}
// Our sky is bluer and brighter than Fireship's, and turned the shaded side grey: less of it is mirrored in the coat.
export function calmHair(material) {
  const was=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(sh,r)=>{was(sh,r);
    // The strands carry no normals, and this three.js turns a missing one into no light at all wherever shadows fall.
    const n='#include <beginnormal_vertex>';if(!sh.vertexShader.includes(n))throw Error('hair: no normal line');
    sh.vertexShader=sh.vertexShader.replace(n,'vec3 objectNormal=vec3(0.,1.,0.);');
    const a='reflectedLight.indirectDiffuse *= occ;';if(!sh.fragmentShader.includes(a))throw Error('hair: no sky line');
    sh.fragmentShader=sh.fragmentShader.replace(a,a+`
          { float grey=dot(reflectedLight.indirectDiffuse,vec3(.333));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(grey/max(.01,dot(diffuseColor.rgb,vec3(.333)))),.75)*.9; }`);};
  material.customProgramCacheKey=()=>key+'-calm';
}
export function calm(material,mirror) {
  const was=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(sh,r)=>{was(sh,r);
    const a='reflectedLight.indirectSpecular *= ao * ao;';if(!sh.fragmentShader.includes(a))throw Error('coat: no sky line');
    sh.fragmentShader=sh.fragmentShader.replace(a,`reflectedLight.indirectSpecular *= ao * ao * ${mirror.toFixed(2)};
        float grey=dot(reflectedLight.indirectDiffuse,vec3(.333));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(grey/max(.02,dot(diffuseColor.rgb,vec3(.333)))),.6)*1.12;`);};
  material.customProgramCacheKey=()=>key+'-calm'+mirror;
}

// a: one of our animals. sun: unit vector to the sun, kept up to date by the day.
export async function guest(a,{sun,scene,fine=true}) {
  const it=new Horse(await body(fine),speckle()),g=a.group,rest=a.REST;calm(it.material,.3);dusty(it.material);muddy(it.material,COAT);
  const v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion(),one=new T.Vector3(1,1,1);
  const ours=(name,x)=>{                               // where their joint belongs on our horse
    const [bone,p]=along[name];
    return p?[p[0],p[1],0]:rest[rest[bone]?bone:bone+x];
  };
  const bones=[],inverses=[],bent=[];
  const inv=new T.Matrix4();
  for(const name of order)for(const x of joints[name][4]?['R','L']:['']) {
    const j=joints[name],side=x==='L'?-1:1,theirs=new T.Vector3(j[1],j[2],side*j[3]),mine=new T.Vector3(...ours(name,x));
    const to=new T.Matrix4();
    if(name.startsWith('hoof'))mine.y=theirs.y;        // the sole stays on the ground
    const n=next[name];
    if(n) {
      const k=joints[n];
      v.set(k[1],k[2],side*k[3]).sub(theirs);w.set(...ours(n,x)).sub(mine);
      const long=w.length()/v.length();v.normalize();w.normalize();
      q.setFromUnitVectors(v,w);
      // stretch along the segment only: S = 1 + (long-1) v v'
      const s=long-1,m=new T.Matrix4().set(1+s*v.x*v.x,s*v.x*v.y,s*v.x*v.z,0, s*v.x*v.y,1+s*v.y*v.y,s*v.y*v.z,0, s*v.x*v.z,s*v.y*v.z,1+s*v.z*v.z,0, 0,0,0,1);
      to.makeRotationFromQuaternion(q).multiply(m);
    }
    to.setPosition(0,0,0);
    to.premultiply(new T.Matrix4().makeTranslation(mine)).multiply(new T.Matrix4().makeTranslation(-theirs.x,-theirs.y,-theirs.z));
    const ourName=rest[along[name][0]]?along[name][0]:along[name][0]+x,r=rest[ourName];
    let bone=a.B[ourName];
    if(half[name]) {
      const mid=new T.Bone();mid.matrixWorldAutoUpdate=false;bent.push([mid,bone]);bone=mid;
    }
    inv.makeTranslation(-r[0],-r[1],-r[2]);
    bones.push(bone);inverses.push(inv.clone().multiply(to));
  }
  const skeleton=new T.Skeleton(bones,inverses);
  it.mesh.removeFromParent();
  it.mesh.bind(skeleton,new T.Matrix4());
  // the eyes, lids and lashes sit on their head joint: ours is in the same place
  const face=new T.Group();face.matrixAutoUpdate=false;
  const stand=new T.Group();stand.matrixAutoUpdate=false;    // beside him in the scene, never inside him: other horses are copied from him
  for(const c of [...it.bones.head.children])if(!c.isBone)face.add(c);
  // the hair is worked out in the horse's own space
  const near=bones.map(()=>({matrixWorld:new T.Matrix4()}));
  const local=()=>{
    inv.copy(g.matrixWorld).invert();
    for(let i=0;i<bones.length;i++)near[i].matrixWorld.multiplyMatrices(inv,bones[i].matrixWorld);
  };
  const place=()=>{
    g.updateMatrixWorld(true);
    for(const [mid,b] of bent){mid.matrixWorld.compose(b.position,q.identity().slerp(b.quaternion,.5),one).premultiply(b.parent.matrixWorld);}
    local();
    stand.matrix.copy(g.matrixWorld);face.matrix.multiplyMatrices(inv,a.B.head.matrixWorld);stand.updateMatrixWorld(true);
  };
  place();
  const hair=new Hair({mesh:it.mesh,skeleton:{bones:near,boneInverses:inverses},group:{updateMatrixWorld(){}}},sun);calmHair(hair.mesh.material);muddy(hair.mesh.material,COAT,1,true);
  const some=strands(hair);let part=0;
  stand.add(it.mesh,hair.mesh,face);
  const full=it.mesh.geometry.index,levels=[[5,thin(it.mesh.geometry,.014)],[12,thin(it.mesh.geometry,.028)]];
  dress(it.mesh,full,levels,levels[1][1],g);
  const hidden=[];
  let on=false,blink=2,slow=0,drowsy=0;
  const size=new T.Vector2();
  function cover() {
    if(hidden.length)return;                           // twice would save 'hidden' as his real state, and lose him
    (function put(o) {                                 // everything but what he is wearing
      if(o.userData.dressing)return;
      if(o.isMesh || o.isPoints || o.isLine){hidden.push([o,o.layers.mask]);o.layers.set(LAYER);}
      o.children.forEach(put);
    })(g);
  }
  function uncover(){for(const [o,m] of hidden)o.layers.mask=m;hidden.length=0;}
  // For anything that needs his own body for a moment: copying him for the herd.
  function bare(yes){if(!on)return;if(yes)uncover();else cover();}
  function show(coat='bay') {
    const c=coats[coat];it.setCoat(c);hair.setColor(c.mane,c.tip);
    if(on)return;on=true;
    cover();
    place();hair.reset();(g.parent??scene).add(stand);
  }
  function hide() {
    if(!on)return;on=false;
    uncover();stand.removeFromParent();
  }
  function update(dt,{camera,renderer,speed=0}) {
    if(!on)return;
    stand.visible=a.mesh.layers.mask!==0;                // the slow X-ray of a bad fall has his body off (xray.js)
    place();                                             // even with the clock stopped: a replay moves him without it
    if(!dt)return;
    const far=v.setFromMatrixPosition(g.matrixWorld).distanceTo(camera.position),want=(fine?1:.5)*(far<5?1:far<12?.5:.25);
    if(want!==part)some(part=want);
    hair.share=far>9?4:2;                         // how many frames the strands take turns over
    renderer.getDrawingBufferSize(size);
    hair.u.uPixel.value=Math.tan(camera.fov*Math.PI/360)*2/size.y;
    const u=it.uniforms;u.uTime.value+=dt;u.uBreath.value=(.5+.5*Math.sin(u.uTime.value*1.6))*.007;
    blink-=dt;if(blink<-.26)blink=1.6+Math.random()*4.5;
    it.setBlink(Math.max(drowsy,blink<0?Math.sin(Math.min(1,-blink/.26)*Math.PI):0));
    hair.update(Math.min(dt,.05),speed);
  }
  return {show,hide,update,bare,hair,it,skeleton,coarse:levels[1][1],doze(k){drowsy=k;},get on(){return on;}};
}
