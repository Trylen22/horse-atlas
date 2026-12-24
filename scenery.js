import * as T from 'three';
import {SIZE,gust,table} from './terrain.js';
import {line,yard,laneDistance,wear,solid,release,ground,noise,ramp,bank,forest,meadow,trailDistance,inPass,trails} from './valley.js';
import {keepClear as onCourse} from './course.js';
import {fern,leaflets,petals,toadstools} from './undergrowth.js';
import {shapes,surface,soft} from './stonework.js';
import {snow,dust,straw} from './snow.js';
import {makeTrees,kindOf,barkOf,veil,NEAR} from './trees.js';

// All chunks borrow these shapes. Release instance buffers on eviction, never
// dispose the shared geometries, textures or shader programs with a chunk.
const keepClear=(x,z)=>onCourse(x,z) || yard(x,z);
const forms={
  box:new T.BoxGeometry(), rock:new T.DodecahedronGeometry(1), sphere:new T.SphereGeometry(1,9,6),
  pole:new T.CylinderGeometry(.75,1,1,7), disc:new T.CylinderGeometry(1,1,1,16),
  // both stand on y=0, one unit across and one high: a pitched roof along z, a four-sided spire, a round cone of radius 1
  gable:(()=>{const g=new T.BufferGeometry(),a=[-.5,0,.5],b=[.5,0,.5],c=[0,1,.5],d=[-.5,0,-.5],e=[.5,0,-.5],f=[0,1,-.5];
    g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,e,d,f,b,e,f,b,f,c,d,a,c,d,c,f,d,e,b,d,b,a].flat(),3));g.computeVertexNormals();return g;})(),
  spire:(()=>{const g=new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4).translate(0,.5,0).toNonIndexed();g.computeVertexNormals();return g;})(),
  cone:new T.ConeGeometry(1,1,16).translate(0,.5,0)
};
Object.assign(forms,shapes);
// An apple, dimpled at the top, with its stalk; and one leaf, for those coming down (leaffall below).
forms.apple=(()=>{
  const g=new T.LatheGeometry([[.001,-.80],[.34,-.90],[.78,-.62],[1,.02],[.90,.58],[.50,.86],[.16,.70],[.05,.62],[.045,1.15],[.001,1.17]].map(p=>new T.Vector2(...p)),9),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){const y=p.getY(i),q=Math.hypot(p.getX(i),p.getZ(i));c.push(...(q<.1&&y>.5?[.25,.16,.08]:q<.6&&y>.5?[1.1,1.9,.9]:[1,1,1]));}
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;
})();
forms.fallen=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1.25,0,0, -.62,0,.34, .05,0,.46, .62,0,.27, 1.1,0,0, .62,0,-.27, .05,0,-.46, -.62,0,-.34],3));g.setAttribute('normal',new T.Float32BufferAttribute(Array(8).fill([0,1,0]).flat(),3));g.setIndex([0,1,7,1,2,7,2,6,7,2,3,6,3,5,6,3,4,5]);return g;})();
const paint=dust(new T.MeshLambertMaterial());
export function builder(parent,mat=paint) {
  const dummy=new T.Object3D(), batches=new Map();
  function part(kind,x,y,z,w,h,d,tint,rz=0,ry=0,rx=0) {
    if(!batches.has(kind))batches.set(kind,[]);
    dummy.position.set(x,y,z); dummy.rotation.set(rx,ry,rz,'YXZ'); dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    batches.get(kind).push([dummy.matrix.clone(),new T.Color(tint)]);
    return dummy.matrix;
  }
  function finish(shadow=false) {
    for(const [kind,parts] of batches) {
      const mesh=new T.InstancedMesh(forms[kind],kind==='apple'?fruit:kind==='fallen'?leaffall:kind==='fern'?frond:kind in shapes?kind==='stump' || kind==='log'?sawn:mat===far?scree:granite:mat,parts.length);
      if(kind==='fallen')mesh.frustumCulled=false;
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.receiveShadow=true; mesh.castShadow=shadow;
      // Loose stones out on the hills stay out of the water's mirror: it has no hills, so they hung in it as dark smudges.
      if(mat!==far)mesh.layers.enable(1);
      parent.add(mesh);
    }
    batches.clear();
  }
  return {part,box:(...args)=>part('box',...args),finish};
}

// Sample the actual rotated boulder, including its off-centre
// crown. Two overlapping tiers keep a hoof from catching empty air
// above the sloping shoulders of a rock.
const rockPoints=forms.boulder.attributes.position, rockVertex=new T.Vector3();
export function rockContact(owner,matrix) {
  const bounds=new T.Box3(), crown=new T.Box3(), base=matrix.elements[13];
  for(let i=0;i<rockPoints.count;i++)bounds.expandByPoint(rockVertex.fromBufferAttribute(rockPoints,i).applyMatrix4(matrix));
  const top=bounds.max.y-base;
  for(let i=0;i<rockPoints.count;i++) {
    rockVertex.fromBufferAttribute(rockPoints,i).applyMatrix4(matrix);
    if(rockVertex.y>=base+top*.48)crown.expandByPoint(rockVertex);
  }
  for(const box of [bounds,crown]) {
    const {min,max}=box;
    solid(owner,(min.x+max.x)/2,(min.z+max.z)/2,max.x-min.x,max.z-min.z,box===bounds?top*.56:top);
  }
}

const clock={value:0},focus={value:new T.Vector2()};
// Crowns are unlit cards. While the light is low they take a lit and a shaded side from it.
const crown={rake:{value:0},lightAt:{value:new T.Vector3(0,1,0)},lit:{value:new T.Color()},dim:{value:new T.Color()}};
// Fade only stems and foliage between the orbit camera and the rider.
const occlusion=`
  float clearView(vec2 p,float width) {
    vec2 eye=cameraPosition.xz;
    vec2 ray=focus-eye;
    float t=clamp(dot(p-eye,ray)/max(.01,dot(ray,ray)),0.,1.);
    return smoothstep(width,width+1.2,distance(p,eye+ray*t));
  }
`;
export const through={clock,focus,glsl:occlusion};      // for other modules' foliage: the wind's clock and the rider's place
function fade(mat,start,end,bloom=false,bark=false,skin='') {
  mat.alphaToCoverage=true;
  mat.customProgramCacheKey=()=>['fade',start<68&&!bloom,bloom,bark,skin].join('/');
  mat.onBeforeCompile=sh=>{
    sh.uniforms.breeze=clock; sh.uniforms.focus=focus; sh.uniforms.lightAt=crown.lightAt; sh.uniforms.reach={value:new T.Vector2(start,end)};
    sh.vertexShader='uniform vec2 focus,reach;'+occlusion+'uniform float breeze; uniform vec3 lightAt; varying float depthFade; varying vec4 grainAt; varying float foot;\n'+(bloom?'attribute float part;'+gust:'')+sh.vertexShader.replace('#include <project_vertex>',`
      vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
      depthFade=1.-smoothstep(reach.x,reach.y,distance(cameraPosition.xz,root.xz));
      if(depthFade<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      ${start<68&&!bloom?'depthFade*=clearView(root.xz,.85);':''}
      ${bloom?`
        // Stems and leaves are green and the eye is yellow whatever the petals are; a yellow flower has a brown eye.
        if(part<.5)vColor=color*vec3(.15,.31,.06);
        else if(part>1.5)vColor=color*mix(vec3(.86,.44,.03),vec3(.16,.065,.02),step(instanceColor.b,.05)*step(.35,instanceColor.g));
        // They nod on their own, and bow with the gusts that cross the grass.
        vec3 push=vec3(.83,0.,.56)*gust(root.xz)*.42+vec3(.10,0.,.05)*sin(root.x*2.+root.z+breeze*1.7);
        // The horse parts them as he wades through.
        vec2 aside=root.xz-focus; push.xz+=aside/(.2+length(aside))*.75*(1.-smoothstep(.35,1.35,length(aside)));
        push*=position.y*position.y*length(instanceMatrix[1].xyz);
        transformed.x+=dot(instanceMatrix[0].xyz,push)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
        transformed.z+=dot(instanceMatrix[2].xyz,push)/dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz);`:''}
      ${bark?`foot=position.y*length(instanceMatrix[1].xyz); grainAt=vec4(position.xz,position.y*instanceMatrix[1].y+root.x,
        1.+.42*dot(normalize(mat3(instanceMatrix)*vec3(position.x,0.,position.z)+1e-4).xz,normalize(lightAt.xz)));`:''}
      #include <project_vertex>`);
    // Bark: ragged vertical plates, and a side toward the light even in deep shade.
    if(bark)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 round_=normalize(grainAt.xy+1e-4);
      float broad_=soft(round_*1.9+vec2(grainAt.z*.55,grainAt.z*.31)),fine_=soft(round_*6.+grainAt.z*2.3);
      float turn=atan(grainAt.y,grainAt.x)*4.6155+1.5*broad_+.35*fine_,strip=floor(turn),edge=abs(fract(turn)-.5)*2.;
      // A plate narrows to a ragged point above and below, where the furrows on either side of it run together.
      float along=grainAt.z*.9+fract(strip*.618)*7.+.8*fine_,plate=fract(sin(strip*12.99+floor(along)*78.23)*43758.5);
      float furrow=smoothstep(.55,1.02,edge+.72*smoothstep(.45,1.,abs(fract(along)-.5)*2.)),grain_=soft(vec2(turn*2.7,grainAt.z*2.1));
      diffuseColor.rgb*=grainAt.w*(1.36+.42*plate)*mix(vec3(1.),vec3(.50,.47,.45),furrow)*(.80+.40*grain_);
      if(vColor.r>.5) {
        // Birch: pale paper, dark marks running across it, more of them toward the foot.
        float row=grainAt.z*5.2,mark=fract(sin(floor(row)*91.7+floor(turn*.75+floor(row)*.37)*17.3)*4375.5);
        float cell_=turn*.75+floor(row)*.37,wide_=.30+.65*fract(mark*7.3),oval=length(vec2((fract(cell_)-.5)*2./wide_,(fract(row)-.5)*2./(.28+.35*fract(mark*3.1))));
        float dark=step(.60-.32*smoothstep(2.6,0.,foot),mark)*smoothstep(1.05,.75,oval);
        diffuseColor.rgb=vColor.rgb*grainAt.w*(.86+.22*soft(vec2(turn*.6,grainAt.z*9.)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.030,.028),.92*max(dark,smoothstep(.55,.0,foot-.35*soft(vec2(turn*2.,3.)))*.8));
      }
      // Moss climbs a dark trunk from the ground, higher on one side.
      float climb=.35+.5*sin(turn*.217+1.)+.75*fine_+.40*grain_;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.135,.022)*(.80+.95*grain_)*(1.-.45*furrow),.86*smoothstep(.0,.60,climb-foot*.62)*smoothstep(.3,.2,vColor.r));
      // Where it goes into the ground: litter and earth against the bark, or a bank of drifted snow, deeper on one side.
      float bank_=.5+.5*sin(turn*.217+2.6),heap=.10+.16*fine_+.10*bank_;
      if(frost.x>0.) {
        float drift=heap+(.10+.34*bank_*bank_)*frost.x,lie_=smoothstep(drift+.05,drift-.07,foot);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,1.01)*(1.02+.26*smoothstep(drift,-.05,foot)),lie_*frost.x);
      } else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.090,.036)*(.75+.7*grain_),.92*smoothstep(heap+.10,heap-.10,foot));`);
    // A petal is lit the same from both sides: light comes through it.
    if(bloom)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);');
    sh.fragmentShader='varying float depthFade; varying vec4 grainAt; varying float foot;\n'+veil+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(depthFade<.02)discard;`).replace('#include <opaque_fragment>','diffuseColor.a*=veil(depthFade);\n#include <opaque_fragment>').replace('#include <fog_fragment>',`
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.69,.77,.84),.7*smoothstep(30.,375.,vFogDepth));`);
    if(skin==='fern' || skin==='flower') {
      sh.vertexShader='varying vec2 blade;\n'+sh.vertexShader.replace('#include <project_vertex>','blade=uv;\n#include <project_vertex>');
      sh.fragmentShader='varying vec2 blade;\n'+(skin==='fern'?leaflets:petals)+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        ${skin==='fern'?'diffuseColor.a*=leaflets(blade,diffuseColor.rgb);':'if(blade.y>18.)diffuseColor.a*=floret(blade-vec2(8.,24.),diffuseColor.rgb);else if(blade.x>4.)diffuseColor.a*=petals(blade-8.,diffuseColor.rgb);'}
        if(diffuseColor.a<.06)discard;`);
    }
    else if(skin)surface(sh,skin==='wood');
    if(bark){sh.uniforms.table=table;sh.fragmentShader=soft+sh.fragmentShader;}
  };
  (bloom?straw:dust)(mat);
  return mat;
}
const detail=fade(new T.MeshLambertMaterial(),67,99,false,true);
const stem=fade(new T.MeshLambertMaterial(),NEAR[0],NEAR[1]-4,false,true);      // the trees' own wood goes as their pictures come

export const petal=fade(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),36,62,true,false,'flower');
const frond=fade(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),36,62,true,false,'fern');
export const reed=fade(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),150,195,true);      // the same for what stands along the water, seen from further off
const far=fade(new T.MeshLambertMaterial(),265,346);
const fruit=fade(new T.MeshPhongMaterial({vertexColors:true,specular:0x3a3a34,shininess:46}),67,99);
// Leaves off the turned trees. An instance stands where the leaf lands; its height is how far it falls, 0 for one already down.
const leaffall=new T.MeshLambertMaterial({side:T.DoubleSide});leaffall.customProgramCacheKey=()=>'leaffall';
leaffall.onBeforeCompile=sh=>{
  sh.uniforms.breeze=clock;
  sh.vertexShader='uniform float breeze;'+gust+sh.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <project_vertex>',`
    vec3 root=instanceMatrix[3].xyz;float size=length(instanceMatrix[0].xyz),drop=instanceMatrix[1].y,seed=fract(root.x*3.71+root.z*5.13)*6.283;
    float range=distance(cameraPosition.xz,root.xz);if(range>58.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float life=fract(breeze*(.052+.02*fract(seed*3.1))+seed),down=min(1.,life/.86),up=1.-down;if(drop<.1)up=0.;
    size*=(1.-smoothstep(44.,58.,range))*(drop<.1?1.:smoothstep(0.,.05,life)*smoothstep(1.,.95,life));
    float swing=breeze*1.7+seed,air=min(1.,up*drop);
    // It rocks from side to side and turns as it comes; the wind carries it.
    vec3 flat_=mat3(instanceMatrix)*vec3(position.x,0.,position.z)/length(instanceMatrix[0].xyz);
    float a=air*(.9*sin(swing*1.9)+.5),b=air*(swing*1.3);
    flat_.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*flat_.xz; flat_=vec3(flat_.x*cos(a),flat_.x*sin(a)+flat_.y,flat_.z);
    vec3 at=root+flat_*size+vec3(0.,up*drop+.075+(drop<.1?.35*position.x*size:0.),0.);
    at.xz+=air*(vec2(sin(swing),cos(swing*.83))*.45)-up*drop*vec2(.30,.20);
    if(drop<.1)at.y+=.05*gust(root.xz)*abs(position.x);
    vec4 mvPosition=viewMatrix*vec4(at,1.);gl_Position=projectionMatrix*mvPosition;`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);');
};
// Stone and sawn wood (stonework.js), whatever the rest of a builder is painted with.
const scree=fade(new T.MeshLambertMaterial(),265,346,false,false,'stone'),granite=fade(new T.MeshLambertMaterial(),900,1000,false,false,'stone'),sawn=fade(new T.MeshLambertMaterial(),900,1000,false,false,'wood');

// Build a sprig once, then scatter it in large drifts. Four stems: open flowers with rounded, cupped petals round an
// eye, or lupins, whose florets climb from open and pale-lipped to tight buds. `part` says what a corner belongs to
// (0 green, 1 petal, 2 eye), since the instance's tint is for the petals only. `fine` is the one seen from close by.
function sprig(spike,fine,far=false) {
  const pos=[],colors=[],normals=[],parts=[],face_=[],V=(x,y,z)=>new T.Vector3(x,y,z),n=V(),e=V(),up=V(0,1,0);
  // light: brightness at each corner. Normals lean to the sky, so a drift of flowers is lit as one soft surface.
  function tri(kind,a,b,c,light,soft=.72,on=null) {
    n.subVectors(b,a).cross(e.subVectors(c,a)).normalize();if(n.y<0)n.negate();n.lerp(up,soft).normalize();
    [a,b,c].forEach((p,i)=>{pos.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);parts.push(kind);const l=light[i]??light;colors.push(l,l,l);face_.push(...(on?[on[i][0]+8,on[i][1]+(on[i][2]??8)]:[0,0]));});
  }
  for(let i=0;i<4;i++) {
    const x=Math.sin(i*4)*.35,z=Math.cos(i*4)*.38,h=.65+.12*i,a0=i*1.9,out=V(Math.cos(a0),0,Math.sin(a0));
    const foot=V(x-.05*out.x,0,z-.05*out.z),top=V(x,h,z),side=V(-out.z,0,out.x).multiplyScalar(fine?.011:far?.024:.017);
    tri(0,foot.clone().sub(side),foot.clone().add(side),top,[.55,.55,1.15]);
    if(fine) {
      const s2=out.clone().multiplyScalar(.011);
      tri(0,foot.clone().sub(s2),foot.clone().add(s2),top,[.55,.55,1.15]);
    }
    for(let k=0;k<(far?0:spike?4:2);k++) {      // long leaves that rise and fall over
      const a=a0+1.3+k*(spike?1.6:2.9),d=V(Math.cos(a),0,Math.sin(a)),w=V(-d.z,0,d.x).multiplyScalar(.028),y=h*(spike?.10+.09*k:.12+.2*k),l=spike?.19:.15;
      const root=V(x,y,z).lerp(foot,1-y/h),bend=root.clone().addScaledVector(d,l*.6).setY(y+l*.62),tip=root.clone().addScaledVector(d,l*1.25).setY(y+l*.45);
      tri(0,root,bend.clone().sub(w),bend.clone().add(w),[.6,1,1]);
      if(fine)tri(0,bend.clone().sub(w),tip,bend.clone().add(w),[1,1.35,1]);
    }
    if(spike) {
      const rows=fine?13:far?4:8;
      for(let j=0;j<rows;j++) {
        const u=j/(rows-1),y=h-.44+.47*u,l=(fine?.105:far?.20:.185)*(1-.70*u),k=fine?3:2;
        for(let q=0;q<k;q++) {
          const a=j*1.1+q*Math.PI*2/k,d=V(Math.cos(a),0,Math.sin(a)),w=V(-d.z,0,d.x).multiplyScalar(l*(fine?.62:.46));
          const hold=V(x,y-(far?.05:.012),z),lip=V(x,y+(far?.055:.035*(1-u)+.012),z).addScaledVector(d,l),hood=V(x,y+.098-.03*u,z).addScaledVector(d,l*.62);
          tri(1,hold,lip.clone().sub(w),lip.clone().add(w),fine?[.62,1.5-.7*u,1.5-.7*u]:far?[.95,1.35-.4*u,1.35-.4*u]:[.8,1.3-.4*u,1.3-.4*u],far?.9:fine?.62:.4,fine?[[0,0,24],[-1,1,24],[1,1,24]]:null);
          if(fine)tri(1,lip.clone().sub(w),hood,lip.clone().add(w),[1.5-.7*u,1.3-.4*u,1.5-.7*u],.7,[[-1,1,24],[0,2,24],[1,1,24]]);
        }
      }
      continue;
    }
    // The flower faces up and a little outward.
    const face=V(out.x*.34,1,out.z*.34).normalize(),u=V(-out.z,0,out.x),v=face.clone().cross(u);
    const at=(a,r,lift,w=0)=>top.clone().addScaledVector(u,Math.cos(a)*r-Math.sin(a)*w).addScaledVector(v,Math.sin(a)*r+Math.cos(a)*w).addScaledVector(face,lift);
    if(far) {                              // a square is enough to cut it from
      const c=[[1.42,0],[0,1.42],[-1.42,0],[0,-1.42]],R=.150+.022*(i%2),q=c.map(([a,b])=>top.clone().addScaledVector(u,a*R).addScaledVector(v,b*R).addScaledVector(face,.02));
      tri(1,q[0],q[1],q[2],1,.72,[c[0],c[1],c[2]]);tri(1,q[0],q[2],q[3],1,.72,[c[0],c[2],c[3]]);
      continue;
    }
    // One cupped disc, cut into petals as it is drawn (undergrowth.js, `petals`). No two of the four are open alike.
    const R=.150+.022*(i%2),cup=.026+.020*((i*3)%4)/3,n=fine?9:6,rings=fine?[[.52,cup],[1,cup*(i%2?.35:1.25)]]:[[1,cup]];
    const p=(k,[r,lift])=>{const a=(k%n)*Math.PI*2/n+i;return {at:at(a,R*r,lift+(r===1?.010*((k*5+i)%3-1):0)),on:[Math.cos(a)*r,Math.sin(a)*r]};},heart={at:at(0,0,0),on:[0,0]};
    for(let k=0;k<n;k++)rings.forEach((ring,j)=>{
      const A=p(k,ring),B=p(k+1,ring);
      if(!j){tri(1,heart.at,A.at,B.at,1,.72,[heart.on,A.on,B.on]);return;}
      const C=p(k,rings[0]),D=p(k+1,rings[0]);
      tri(1,C.at,A.at,B.at,1,.72,[C.on,A.on,B.on]);tri(1,C.at,B.at,D.at,1,.72,[C.on,B.on,D.on]);
    });
  }
  const g=new T.BufferGeometry();
  for(const [name,list,size] of [['position',pos,3],['color',colors,3],['normal',normals,3],['part',parts,1],['uv',face_,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(list,size));
  return g;
}
forms.sprig=sprig(false,true);forms.spike=sprig(true,true);
// A patch well away from the eye wears the plain ones.
forms.fern=fern(0);forms.toadstool=toadstools();
const dots=toadstools(false),plain=new Map([[forms.sprig,[sprig(false,false),sprig(false,false,true)]],[forms.spike,[sprig(true,false),sprig(true,false,true)]],[forms.fern,[fern(1),fern(2)]],[forms.toadstool,[dots,dots]]]);
// Which of them a patch wears, by how far off its near edge is.
export function dress(m,ex,ez) {
  if(!m.boundingSphere)m.computeBoundingSphere();
  const {center,radius}=m.boundingSphere,away=Math.hypot(ex-center.x,ez-center.z)-radius;
  m.userData.fine??=m.geometry;m.geometry=away<5?m.userData.fine:plain.get(m.userData.fine)[away<21?0:1];
  return away;
}
// The same for flowers that stand outside the cells: looked to as they are drawn, for the next time they are.
export function dressSelf(m) {
  const at=new T.Vector3();
  m.onBeforeRender=(_,__,camera)=>{if(!m.boundingSphere)m.computeBoundingSphere();const c=m.boundingSphere.center;at.copy(c).applyMatrix4(m.matrixWorld);dress(m,camera.matrixWorld.elements[12]-at.x+c.x,camera.matrixWorld.elements[14]-at.z+c.z);};
}

forms.leaves=new T.PlaneGeometry().translate(0,.5,0);
// Two static draws cover the valley. Each instance is a root, a height and a
// tint. The streamer replays the same survey for trunks and collision tests.
function treeLine(scene,pine,oak,survey) {
  const stands=[[],[]],colors=[[],[]],kinds=[[],[]];
  function add(x,z,y,h,c,needle,kind) {
    const i=needle?1:0;
    stands[i].push(x,y,z,h);
    colors[i].push(c.r,c.g,c.b);
    kinds[i].push(kind);
  }
  for(let i=-17;i<=16;i++)for(let j=-30;j<=4;j++)survey(i,j,add);
  for(const [i,mat] of [oak,pine].entries()) {
    const g=new T.InstancedBufferGeometry();
    g.setIndex(forms.leaves.index);
    for(const [name,attr] of Object.entries(forms.leaves.attributes))g.setAttribute(name,attr);
    g.setAttribute('tree',new T.InstancedBufferAttribute(new Float32Array(stands[i]),4));
    g.setAttribute('color',new T.InstancedBufferAttribute(new Float32Array(colors[i]),3));
    g.setAttribute('kind',new T.InstancedBufferAttribute(new Float32Array(kinds[i]),1));
    g.instanceCount=stands[i].length/4;
    const mesh=new T.Mesh(g,mat);mesh.layers.enable(2);
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    scene.add(mesh);
  }
}
export function scenery(scene,random) {
  const trees=makeTrees(random,{clock,focus,...crown},occlusion),{mats}=trees;
  trees.pines.forEach((m,k)=>{forms['pineWood'+k]=m.wood;forms['pineLeaf'+k]=m.leaf;});
  trees.broads.forEach((m,k)=>{forms['broadWood'+k]=m.wood;forms['broadLeaf'+k]=m.leaf;});
  treeLine(scene,mats.farPine,mats.farBroad,survey);
  const cells=new Map(),markers=[];
  // Place painted blazes along each route using the local trail tangent.
  for(const path of trails) {
    let stretch=120;
    for(let k=1;k<path.length;k++){
      const [a,b]=path[k-1],[u,v]=path[k],d=Math.hypot(u-a,v-b);
      stretch+=d;
      if(!d || stretch<235)continue;
      const x=u+4.9*(b-v)/d,z=v+4.9*(u-a)/d;
      if(laneDistance(x,z)<9 || line.near(x,z)<9 || bank(x,z)<10 || trailDistance(x,z)<4 || Math.hypot(x,z)<90)continue;
      markers.push([x,z,Math.atan2(b-v,u-a)]);stretch=0;
    }
  }
  // Keep the herd's run between the two ends of the glade free of
  // scattered boulders and trunks. The flowering tree stands to the west.
  function herdRun(x,z) {
    return Math.abs(x-480)<22 && Math.abs(z+2330)<78;
  }
  function survey(i,j,add) {
    const x0=i*SIZE,z0=j*SIZE,r=random((i+87)*7919+j*1301);
    function tree(x,z,h,needle,c) {
      if(laneDistance(x,z)<12 || line.near(x,z)<7.5)return;
      const orchard=Math.abs(x-757)<80 && Math.abs(z+471)<62,kind=orchard?0:kindOf(x,z,needle);
      // Birches run yellow; one maple in four has turned.
      if(!needle && kind===2)c=new T.Color(0x9fae3e).lerp(new T.Color(0xdcb43a),kindOf(z,x,false)/2);
      else if(!needle && kind===1 && kindOf(z+5,x,false)===2)c=new T.Color(0xc8742a);
      add(x,z,ground(x,z)-.24,h,c,needle,kind);
    }
    for(let k=0;k<310;k++) {
      const x=x0+r()*SIZE,z=z0+r()*SIZE;
      if(Math.abs(x)<59 && Math.abs(z)<44 || Math.abs(x)<32 && Math.abs(z+560)<36 ||
         Math.hypot(x+904,z+612)<24 || Math.abs(x-757)<80 && Math.abs(z+471)<62 ||
         Math.abs(x+96)<10 && Math.abs(z+1024)<43 || Math.hypot(x+1040,z+2360)<17 || Math.abs(x-480)<34 && z<-1970 && z>-2190)continue;
      const wood=forest(x,z),field=meadow(x,z),grove=noise(x,z,46);
      const water=bank(x,z);
      if(herdRun(x,z) || Math.hypot(x-480,z+2330)<37 || Math.abs(x-480)<7 && z<-2180 && z>-2240)continue;
      const chance=(.012+.37*ramp(.46,.84,grove)+wood*.61)*(1-ramp(.12,.58,field));
      if(water<.9||r()>chance || trailDistance(x,z)<4.9 || ground(x,z)>152 || keepClear(x,z))continue;
      const needle=r()<.49+wood*.61;
      const h=(needle?9+9*r():5+7*r())*(1+wood*.42);
      const c=needle?new T.Color(0x174338).lerp(new T.Color(0x567442),r()):
        new T.Color(0x42672e).lerp(new T.Color(0x9caf44),r());
      tree(x,z,h,needle,c);
    }
    // The oak at the camp (outposts.js hangs a swing from it).
    if(348>=x0 && 348<x0+SIZE && -1312>=z0 && -1312<z0+SIZE)add(348,-1312,ground(348,-1312)-.24,17,new T.Color(0x6d8f3a),false,0);
    // Scattered windbreaks, fruit rows, the dry stone southern boundary.
    for(let x=687;x<=827;x+=10)for(let z=-521;z<=-421;z+=10) {
      if(x===747 && z===-471)continue; // The bitten tree has its own trunk and crown.
      if(x>=x0 && x<x0+SIZE && z>=z0 && z<z0+SIZE && trailDistance(x,z)>3 && Math.hypot(x-757,z+471)>8)
        tree(x,z,5+r()*1.8,false,new T.Color(0x739532));
    }
    const cx=x0+48,cz=z0+48,single=random(933+i*1769+j);
    if(forest(cx,cz)<.25 && meadow(cx,cz)<.2 && cz<-120 && cz>-1890 &&
       ground(cx,cz)<91 && bank(cx,cz)>7 && trailDistance(cx,cz)>9 &&
       Math.hypot(cx-757,cz+471)>138 && Math.hypot(cx+904,cz+612)>84 && single()<.33)
      tree(cx,cz,12+single()*6,false,new T.Color(0x678537));
    return r;
  }
  function stands(i,j) {
    const x0=i*SIZE,z0=j*SIZE,group=new T.Group(),trees=[],stone=builder(group,far);
    const r=survey(i,j,(x,z,y,h,c,needle,kind)=>trees.push({x,z,y,h,c,needle,kind}));
    if(z0<=300 && z0+SIZE>300)for(let x=x0;x<x0+SIZE;x+=1.5)
      for(let k=0;k<4;k++) stone.box(x,ground(x,300)+k*.49,300,1.52,.52,1.6-k*.17,k%2?0x777765:0x99947d,0,r()*.09);
    for(let k=0;k<36;k++) {
      const x=x0+r()*SIZE,z=z0+r()*SIZE;
      if(herdRun(x,z) || Math.abs(x-757)<82 && Math.abs(z+471)<55 || Math.abs(x-480)<60 && Math.abs(z+2040)<120 || Math.abs(x)<56 && Math.abs(z)<40 || trailDistance(x,z)<3 || inPass(x,z))continue;
      const y=ground(x,z),s=.2+r()**3*(y>80?3.6:1.35);
      if(keepClear(x,z))continue;
      if(y>202 || Math.abs(ground(x+2,z)-y)>1.8 || Math.abs(ground(x,z+2)-y)>1.8)continue;
      if(noise(x,z,48)<.56 && y<70 && bank(x,z)>3)continue;
      if(laneDistance(x,z)<11)continue;
      // Its edge has to clear the path, not just its middle: a big one used to lie half across. (The two draws keep the rest of the cell as it was.)
      if(trailDistance(x,z)<2.4+1.4*s || line.near(x,z)<4.5+1.4*s){r();r();continue;}
      // On a bank it is bedded down to its downhill edge: set by its middle, a big one hung in the air there.
      const e=s*1.1,drop=y-Math.min(y,ground(x+e,z),ground(x-e,z),ground(x,z+e),ground(x,z-e)),bed=y-.9*drop;
      if(drop>.6*e){r();r();continue;}                       // too steep for a loose rock to lie on
      const rock=stone.part(s>.42?'boulder':'cobble',x,bed,z,s*1.4,s*.85,s,[0x8a8779,0x7d7f7c,0x968d7b,0x84877a][k%4],r(),r()*6);
      if(s>.42 && y>-1.4)rockContact(group,rock);
    }
    if(z0>-551 && z0<-70 && Math.abs(x0)<1180 && r()<.53) {
      for(let k=0;k<6;k++) {
        const x=x0+9+r()*78,z=z0+9+r()*78;
        if(laneDistance(x,z)<11 || trailDistance(x,z)<5 || bank(x,z)<6 || forest(x,z)>.3 || noise(x,z,46)>.52 || keepClear(x,z) || line.near(x,z)<8)continue;
        const y=ground(x,z);
        solid(group,x,z,1.59,1.66,1.13);
        solid(group,x,z,1.59,1.14,1.53);
        stone.part('disc',x,y+.7,z,.83,1.59,.83,0xd49a46,Math.PI/2);
        for(const s of [-1,1])stone.part('disc',x+s*.46,y+.7,z,.839,.047,.839,0x896440,Math.PI/2);
      }
    }
    // Remnants of former fields. Keep the grass verges and the full width
    // of every bridle path clear, including where the old walls cross them.
    const cx=x0+48,cz=z0+48;
    if(r()<.49 && cz<85 && cz>-1990 && Math.abs(cx)<1360 &&
       meadow(cx,cz)<.35 && forest(cx,cz)<.68 && Math.hypot(cx,cz)>142 &&
       Math.hypot(cx-757,cz+471)>151 && Math.hypot(cx+904,cz+612)>98 &&
       Math.hypot(cx,cz+560)>120) {
      const wall=r()>.57,across=r()<.5;
      let prior;
      for(let l=0;l<25;l++) {
        const x=cx+(across?l*3-36:0),z=cz+(across?0:l*3-36),y=ground(x,z);
        if(laneDistance(x,z)<13 || bank(x,z)<11 || trailDistance(x,z)<6 || noise(x,z,46)>.56 || r()<.08 || yard(x,z) || line.near(x,z)<7.5) {
          prior=null;continue;
        }
        if(!wall)solid(group,x,z,.17,.17,1.325);
        if(!wall)stone.box(x,y+.63,z,.17,1.39,.17,0x845735,r()*.15-.075);
        if(prior && Math.abs(y-prior.y)<1.35) {
          const u=(x+prior.x)/2,v=(z+prior.z)/2,h=(y+prior.y)/2;
          const a=Math.atan((y-prior.y)/3),b=across?0:-Math.PI/2;
          if(wall) {
            for(let j=0;j<4;j++)for(let k=-1;k<=1;k++) {
              const f=k+.18*(j%2);
              stone.box(u+f*Math.cos(b),h+.24*j+f*Math.sin(a),v-f*Math.sin(b),
                .986,.27,.62-j*.073,j===3 && r()<.29?0x74773e:r()<.5?0x8b8372:0x646357,a,b);
            }
          } else for(const k of [.52,1.07])stone.box(u,h+k,v,3.08/Math.cos(a),.14,.093,0xa87748,a,b);
          if(wall)solid(group,u,v,across?3:.62,across?.62:3,.855);
          else for(const k of [.52,1.07])solid(group,u,v,across?3.08:.093,across?.093:3.08,k+.07,k-.07);
        }
        prior={x,y,z};
      }
    }
    for(const [x,z,a] of markers)if(x>=x0 && x<x0+SIZE && z>=z0 && z<z0+SIZE) {
      const y=ground(x,z);
      stone.box(x,y+1.14,z,.168,2.42,.165,0x694128);
      stone.box(x,y+2.34,z,.21,.094,.21,0xa56b38);
      stone.box(x,y+1.93,z,1.63,.364,.235,0x764124,0,a);
      for(const s of [-1,1]) {
        const offset=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
        const [u,v]=offset(0,s*.123);
        stone.box(u,y+1.93,v,1.08,.044,.019,0xffde9d,0,a);
        for(const d of [-1,1]) {
          const [i,j]=offset(.433,s*.123);
          stone.box(i,y+1.93+d*.059,j,.267,.046,.021,0xffde9d,-d*.53,a);
        }
      }
      solid(group,x,z,.17,.17);
    }
    stone.finish();
    scene.add(group);
    return {x0,z0,group,trees,i,j};
  }
  function* thicket(cell) {
    const {trees,x0,z0}=cell,g=new T.Group();
    const conifer=builder(g,mats.pine),broad=builder(g,mats.broad),trunk=builder(g,stem),leaves=builder(g,leaffall),patches=new Map(),tone=new T.Color();
    const r=random(371+x0*753+z0);
    for(const {x,z,y,h,c,needle,kind} of trees) {
      const turn=(x*3.7+z*1.9)%6.283,name=needle?'pine':'broad';
      trunk.part(name+'Wood'+kind,x,y,z,h,h,h,barkOf(needle,kind),0,turn);
      (needle?conifer:broad).part(name+'Leaf'+kind,x,y,z,h,h,h,c,0,turn);
      const apple=!needle && Math.abs(x-757)<80 && Math.abs(z+471)<62;
      if(apple)for(let l=0;l<34;l++) {
        const a=l*2.4,v=y+h*(.42+r()*.3),d=h*(.36-.5*Math.max(0,(v-y)/h-.58))*(.92+.16*r());
        trunk.part('apple',x+d*Math.sin(a),v,z+d*Math.cos(a),.078,.078,.078,l%4?l%3?0xc4261a:0xa81c22:0xd9a531,.3*Math.sin(l*7),l);
      }
      // Under a tree that has turned: leaves lying about, and a few on their way down.
      const s=random(x*13+z*7|0);
      if(!needle && !apple && (kind===2 || c.r>c.g*1.25))for(let l=0;l<64;l++) {
        const a=s()*6.283,d=h*(.06+.50*Math.sqrt(s())),u=x+d*Math.cos(a),v=z+d*Math.sin(a),falls=l<11;
        if(bank(u,v)<.4)continue;
        leaves.part('fallen',u,ground(u,v),v,.09+.05*s(),falls?h*(.45+.3*s()):.01,.09+.05*s(),tone.copy(c).multiplyScalar(.85+.6*s()),0,s()*6.283);
      }
    }
    const glade=Math.hypot(x0+48-480,z0+48+2330)<162;
    const lush=glade || meadow(x0+48,z0+48)>.12;
    for(let k=0;k<(lush?8200:1100);k++) {
      if(k%560===559)yield;
      const x=x0+r()*SIZE,z=z0+r()*SIZE;
      if(Math.abs(x)<53 && Math.abs(z)<36 || trailDistance(x,z)<1.9 || wear(x,z)<1.95 || bank(x,z)<.1 || inPass(x,z))continue;
      const drift=noise(x+12,z-7,8);
      if(drift<.36 || forest(x,z)>.74) continue;
      const tint=noise(x+3*Math.sin(z*.23),z,13)+.18*(r()-.5),h=.28+r()*.41;
      const spire=lush && drift>.58 && tint>.43;
      const c=glade?(spire?0xba94ff:r()<.54?0xffede6:0xf692ae):
        tint<.32?0xffb116:tint<.46?0xfff4cc:tint<.61?0x9477ff:tint<.7?0xf25c86:0xff4732;
      const id=Math.floor((x-x0)/32)+3*Math.floor((z-z0)/32);
      if(!patches.has(id))patches.set(id,builder(g,petal));
      patches.get(id).part(spire?'spike':'sprig',x,ground(x,z)-.03,z,h,spire?h*1.65:h,h,c,0,r()*6);
    }
    // The forest floor: banks of fern, wood anemones between them, toadstools about the feet of some of the pines.
    const wild=random(977+x0*31+z0);
    if([0,48,96].some(a=>[0,48,96].some(b=>forest(x0+a,z0+b)>.3))) {
      const plant=(kind,x,z,w,h,c)=>{
        const id=9+Math.floor((x-x0)/32)+3*Math.floor((z-z0)/32);
        if(!patches.has(id))patches.set(id,builder(g,petal));
        patches.get(id).part(kind,x,ground(x,z)-.03,z,w,h,w,c,0,wild()*6);
      };
      for(let k=0;k<2600;k++) {
        if(k%300===299)yield;
        const x=x0+wild()*SIZE,z=z0+wild()*SIZE,s=wild(),q=wild();
        if(q>forest(x,z) || trailDistance(x,z)<1.7 || wear(x,z)<1.9 || bank(x,z)<.6 || inPass(x,z) || laneDistance(x,z)<7 || line.near(x,z)<4 || keepClear(x,z) || ground(x,z)>150)continue;
        const bankOf=noise(x+40,z-9,11)*.7+noise(x,z,4)*.3;
        if(bankOf>.52){const h=.55+.65*s*(.6+bankOf*.6);plant('fern',x,z,h*1.05,h,[0x6f9a35,0x5a8a30,0x86a63c,0x4c7d34][k%4]);}
        else if(bankOf<.40 && s<.62){const h=.20+.14*s;plant('sprig',x,z,h*1.1,h,k%5?0xfff6ee:0xd9c4ff);}
      }
      for(const {x,z,h,needle} of trees)if(needle && wild()<.30)for(let k=0;k<3;k++) {
        const a=wild()*6.28,d=.35+h*.036+wild()*.7,u=x+d*Math.cos(a),v=z+d*Math.sin(a),s=.13+.13*wild();
        if(trailDistance(u,v)>1.6 && bank(u,v)>.6)plant('toadstool',u,v,s,s*(.9+.4*wild()),0xffffff);
      }
    }
    for(const b of [trunk,...patches.values(),conifer,broad,leaves])b.finish();
    for(const mesh of g.children) {
      if(mesh.material===petal || mesh.material===frond) {
        mesh.layers.disable(1);
        mesh.computeBoundingSphere();
        continue;
      }
      mesh.castShadow=true;
      // Kept whole here; cull() below copies the trees in sight to the front of the list.
      mesh.computeBoundingSphere();
      mesh.userData.all={m:mesh.instanceMatrix.array.slice(),c:mesh.instanceColor.array.slice(),n:mesh.count,shade:mesh.count};
      mesh.onBeforeShadow=()=>{mesh.userData.seen=mesh.count;mesh.count=mesh.userData.all.shade;};
      mesh.onAfterShadow=()=>{mesh.count=mesh.userData.seen;};
    }
    cell.culled=null;cell.near=g;scene.add(g);
  }
  function drop(group) {
    if(!group)return;
    release(group);scene.remove(group);
    for(const m of group.children)m.dispose();
  }
  // A cell is 96 m of trees in one draw. Only those the camera can see, or whose shade falls round the horse, are worth
  // sending: they go to the front of the list, the shade casters first, and the draw stops after them. Called with the
  // camera about to be used, whatever placed it; redone when it has turned or moved enough to matter.
  const view={x:Infinity,z:0,yaw:0,wide:0,fx:0,fz:0,lx:0,lz:0,id:0},ahead=new T.Vector3();
  function cull(camera) {
    if(!camera)return;
    const e=camera.matrixWorld.elements;camera.updateMatrixWorld();camera.getWorldDirection(ahead);
    const x=e[12],z=e[14],level=Math.hypot(ahead.x,ahead.z),yaw=Math.atan2(ahead.z,ahead.x),fx=focus.value.x,fz=focus.value.y;
    // Half the width of what it sees, as an angle on the ground; looking steeply down it sees all round.
    const up=Math.tan(camera.fov*Math.PI/360),wide=level<.55?4:Math.atan(up*camera.aspect/Math.max(.2,level-up*Math.sqrt(1-level*level)))+.3;
    const l=crown.lightAt.value,flat=Math.hypot(l.x,l.z)||1,turn=Math.abs(Math.atan2(Math.sin(yaw-view.yaw),Math.cos(yaw-view.yaw)));
    if(Math.hypot(x-view.x,z-view.z)>3 || turn>.12 || wide>view.wide+.05 || wide<view.wide-.4 || Math.hypot(fx-view.fx,fz-view.fz)>3 || Math.hypot(l.x/flat-view.lx,l.z/flat-view.lz)>.05)
      Object.assign(view,{x,z,yaw,wide,fx,fz,lx:l.x/flat,lz:l.z/flat,id:view.id+1});
    for(const c of cells.values()) {
      if(!c.near?.visible || c.culled===view.id)continue;
      c.culled=view.id;
      for(const mesh of c.near.children) {
        const all=mesh.userData.all;if(!all)continue;
        const shade=[],sight=[];
        for(let i=0;i<all.n;i++) {
          const u=all.m[16*i+12],v=all.m[16*i+14],h=Math.hypot(all.m[16*i+4],all.m[16*i+5],all.m[16*i+6]);
          const a=(u-view.fx)*view.lx+(v-view.fz)*view.lz,b=(v-view.fz)*view.lx-(u-view.fx)*view.lz;   // toward the light, and across it
          if(Math.abs(b)<34+.6*h && a>-38-.6*h && a<96){shade.push(i);continue;}
          const p=u-view.x,q=v-view.z,d=Math.hypot(p,q);
          if(d>NEAR[1]+14)continue;
          if(d<20 || Math.abs(Math.atan2(Math.sin(Math.atan2(q,p)-view.yaw),Math.cos(Math.atan2(q,p)-view.yaw)))<view.wide+.7*h/d)sight.push(i);
        }
        all.shade=shade.length;mesh.count=shade.length+sight.length;
        const M=mesh.instanceMatrix.array,C=mesh.instanceColor.array;let k=0;
        for(const list of [shade,sight])for(const i of list) {
          M.set(all.m.subarray(16*i,16*i+16),16*k);C.set(all.c.subarray(3*i,3*i+3),3*k);k++;
        }
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
    }
  }
  let lx=Infinity,lz=Infinity,todo=[];
  function update(x,z,t,eye=focus.value) {
    clock.value=t;focus.value.set(x,z);
    if(Math.hypot(lx-x,lz-z)>10) {
      lx=x;lz=z;todo=[];
      for(let i=Math.floor(x/SIZE)-5;i<=Math.floor(x/SIZE)+5;i++)
        for(let j=Math.floor(z/SIZE)-5;j<=Math.floor(z/SIZE)+5;j++) {
          const d=Math.hypot(Math.max(0,Math.abs(x-i*SIZE-48)-48),Math.max(0,Math.abs(z-j*SIZE-48)-48));
          if(d<385)todo.push({i,j,d});
        }
      todo.sort((a,b)=>a.d-b.d);
      for(const [key,c] of cells) {
        const d=Math.hypot(x-c.x0-48,z-c.z0-48);
        if(d>195 && c.near){drop(c.near);c.near=null;}
        if(d>458){drop(c.group);cells.delete(key);}
      }
    }
    // Reject whole batches outside the shader fade. Leave room for nearby shadows.
    const ex=eye.x,ez=eye.z??eye.y;
    for(const c of cells.values()) {
      const d=Math.hypot(Math.max(0,Math.abs(ex-c.x0-48)-48),Math.max(0,Math.abs(ez-c.z0-48)-48));
      c.group.visible=d<350;
      if(!c.near)continue;
      c.near.visible=d<103 || Math.hypot(x-c.x0-48,z-c.z0-48)<85;
      for(const m of c.near.children)if(m.material===petal || m.material===frond) {
        m.visible=dress(m,ex,ez)<63 && !snow.on;              // the flowers and ferns are under it
      }
    }
    // Pictures step aside for models only once every model around the eye is standing.
    let ready=true;
    for(let i=Math.floor((ex-NEAR[1])/SIZE);i<=Math.floor((ex+NEAR[1])/SIZE);i++)
      for(let j=Math.floor((ez-NEAR[1])/SIZE);j<=Math.floor((ez+NEAR[1])/SIZE);j++)
        if(Math.hypot(Math.max(0,Math.abs(ex-i*SIZE-48)-48),Math.max(0,Math.abs(ez-j*SIZE-48)-48))<NEAR[1] && !cells.get(i+j*256)?.near)ready=false;
    trees.near.value=Math.min(1,Math.max(0,trees.near.value+(ready?.06:-1)));
    const end=performance.now()+1.8;
    while(todo.length && performance.now()<end) {
      const {i,j,d}=todo[0],key=i+j*256;
      if(!cells.has(key))cells.set(key,stands(i,j));
      const cell=cells.get(key);
      if(!cell.near && d<121) {
        cell.work??=thicket(cell);
        if(!cell.work.next().done)continue;
        cell.work=null;
      }
      todo.shift();
    }
  }
  function time(now) {
    const a=now.ambient,b=now.ambientMorning;
    trees.photograph(now.renderer);
    for(const mat of Object.values(mats))
      mat.color.setRGB(a.r/b.r,a.g/b.g,a.b/b.b).multiplyScalar(.8+.27*now.day);
    crown.rake.value=Math.min(1,now.rake*1.6);
    crown.lightAt.value.copy(now.light);
    if(now.moonlit){crown.lit.value.setRGB(2.3,2.7,3.1);crown.dim.value.setRGB(.8,.8,.85);}
    else {
      const k=Math.min(1,now.lightPower/2.4);
      crown.lit.value.setRGB(1+1.5*k,1+.65*k,1-.1*k);crown.dim.value.setRGB(.66,.72,.95);
    }
  }
  function blocked(x,z) {
    for(let i=Math.floor((x-1.5)/SIZE);i<=Math.floor((x+1.5)/SIZE);i++)
      for(let j=Math.floor((z-1.5)/SIZE);j<=Math.floor((z+1.5)/SIZE);j++) {
        const cell=cells.get(i+j*256);
        if(cell?.trees.some(p=>(x-p.x)**2+(z-p.z)**2<(.53+p.h*.022)**2))return true;
      }
    return false;
  }
  // Trunks near a point as boxes, for the wreck physics.
  function trunks(x,z,reach,out) {
    for(let i=Math.floor((x-reach)/SIZE);i<=Math.floor((x+reach)/SIZE);i++)
      for(let j=Math.floor((z-reach)/SIZE);j<=Math.floor((z+reach)/SIZE);j++)
        for(const p of cells.get(i+j*256)?.trees ?? []) if(Math.abs(p.x-x)<reach && Math.abs(p.z-z)<reach) {
          const r=.1+p.h*.021;
          out.push(p.box ??= Object.assign([p.x-r,p.x+r,p.z-r,p.z+r],{tree:true}));
        }
    return out;
  }
  return {time,update,cull,cells,blocked,trunks,mats};
}
