import * as T from 'three';
import {SIZE} from './terrain.js';
import {laneDistance,wear,solid,release,ground,noise,ramp,bank,forest,meadow,trailDistance,inPass,trails} from './valley.js';
import {keepClear} from './course.js';

// All chunks borrow these shapes. Release instance buffers on eviction, never
// dispose the shared geometries, textures or shader programs with a chunk.
const forms={
  box:new T.BoxGeometry(), rock:new T.DodecahedronGeometry(1), sphere:new T.SphereGeometry(1,9,6),
  pole:new T.CylinderGeometry(.75,1,1,7), disc:new T.CylinderGeometry(1,1,1,16)
};
const paint=new T.MeshLambertMaterial();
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
      const mesh=new T.InstancedMesh(forms[kind],mat,parts.length);
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.receiveShadow=true; mesh.castShadow=shadow; mesh.layers.enable(1);
      parent.add(mesh);
    }
    batches.clear();
  }
  return {part,box:(...args)=>part('box',...args),finish};
}

// Sample the actual rotated dodecahedron, including its off-centre
// crown. Two overlapping tiers keep a hoof from catching empty air
// above the sloping shoulders of a rock.
const rockPoints=forms.rock.attributes.position, rockVertex=new T.Vector3();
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
function fade(mat,start,end,wind=false,bark=false) {
  mat.customProgramCacheKey=()=>[start,end,wind,bark].join('/');
  mat.onBeforeCompile=sh=>{
    sh.uniforms.breeze=clock; sh.uniforms.focus=focus; sh.uniforms.lightAt=crown.lightAt;
    sh.vertexShader='uniform vec2 focus;'+occlusion+'uniform float breeze; uniform vec3 lightAt; varying float depthFade; varying vec4 grainAt;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
      depthFade=1.-smoothstep(${start}.,${end}.,distance(cameraPosition.xz,root.xz));
      if(depthFade<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      ${start===67?'depthFade*=clearView(root.xz,.85);':''}
      ${wind?'transformed.x+=.12*sin(root.x*2.+root.z+breeze*1.7)*position.y;':''}
      ${bark?`grainAt=vec4(position.xz,position.y*instanceMatrix[1].y+root.x,
        1.+.42*dot(normalize(mat3(instanceMatrix)*vec3(position.x,0.,position.z)+1e-4).xz,normalize(lightAt.xz)));`:''}
      #include <project_vertex>`);
    // Bark: ragged vertical plates, and a side toward the light even in deep shade.
    if(bark)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float turn=atan(grainAt.y,grainAt.x)*4.6,strip=floor(turn),edge=abs(fract(turn)-.5)*2.;
      float plate=fract(sin(strip*12.99+floor(grainAt.z*1.1+fract(strip*.618)*7.)*78.23)*43758.5);
      diffuseColor.rgb*=grainAt.w*(1.02+.75*plate)*(1.-.5*smoothstep(.72,.98,edge));`);
    sh.fragmentShader='varying float depthFade; varying vec4 grainAt;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(depthFade<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;`).replace('#include <fog_fragment>',`
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.69,.77,.84),.7*smoothstep(30.,375.,vFogDepth));`);
  };
  return mat;
}
const detail=fade(new T.MeshLambertMaterial(),67,99,false,true);

const petal=fade(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),36,62,true);
const far=fade(new T.MeshLambertMaterial(),265,346);

// Build a sprig once, then scatter it in large drifts.
function sprig(spike=false) {
  const pos=[],colors=[];
  function tri(a,b,c,light) {
    pos.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(light,light,light);
  }
  for(let i=0;i<4;i++) {
    const x=Math.sin(i*4)*.35,z=Math.cos(i*4)*.38,h=.65+.12*i;
    const base=[x,h,z];
    tri([x-.04,0,z],[x+.005,0,z],base,.16);
    tri([x,h*.43,z],[x-.09,h*.56,z+.04],[x-.14,h*.79,z+.07],.32);
    if(spike) {
      for(let j=0;j<10;j++) {
        const l=.11-j*.007,a=j*2.4,w=x+l*Math.cos(a),v=z+l*Math.sin(a),b=h-.42+j*.047;
        tri([x,b,z],[w-l*.38,b+.065,v],[w+l*.38,b+.096,v+.039],1.4);
        tri([x,b,z],[w,b+.083,v-.047],[w,b+.083,v+.047],.9);
      }
      continue;
    }
    function rim(k,r,dy){
      const a=k*Math.PI/5;
      return [x+r*Math.cos(a),h+dy,z+r*Math.sin(a)];
    }
    for(let j=0;j<10;j++) {
      const edge=k=>k%2?rim(k,.075,.026):rim(k,.15,.071);
      tri(base,edge(j+1),edge(j),j%2?1.21:.95);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}
forms.sprig=sprig();forms.spike=sprig(true);

// Hand-drawn branch fans and loose leaf clusters, with internal shading. A
// rotating silhouette stays in place at all ranges; near it gains crossing
// planes and a tapered trunk, feathered in with screen-door coverage.
function canopy(random,pine) {
  const r=random(pine?713:545),cv=document.createElement('canvas');
  cv.width=512;cv.height=1024;
  const g=cv.getContext('2d');
  function line(x,y,u,v,w,c) {
    g.strokeStyle=c; g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  line(256,1024,256,pine?100:390,17,'#5d4832');
  if(pine) {
    for(let i=0;i<270;i++) {
      const y=775-i*2.83,side=r()<.5?-1:1,span=(8+y*.29)*(.35+r()*.72);
      const lift=(r()-.65)*.45;
      const base=75+80*r()+65*(1-y/800);
      line(256,y,256+side*span,y+span*lift,5,'#443b2b');
      for(let j=0;j<span;j+=1.6) {
        const k=j/span,x=256+side*j,v=y+j*lift+sinPi(k)*10;
        const len=(10+(1-k)*span*.27)*(.5+r());
        const c=base*(.78+r()*.37);
        line(x,v,x+side*len*.44,v+len,4,`rgb(${c*.75},${c},${c*.9})`);
        line(x,v,x+side*len*.37,v-len*.35,3,`rgb(${c*.97},${c*1.23},${c*.9})`);
      }
    }
  } else {
    for(let i=0;i<20;i++) {
      const x=256+(r()-.5)*280,y=166+r()*396;
      line(256,770,x,y,12,'#574131');
      for(let j=0;j<96;j++) {
        const a=r()*6.28,d=r()**.6*80,u=x+d*Math.cos(a),v=y+1.43*d*Math.sin(a);
        const c=90+90*r()+55*(1-y/600)-d*Math.sin(a)*.52;
        g.fillStyle=`rgb(${c},${c*1.09},${c*.85})`;
        g.beginPath();g.arc(u,v,7+r()*17,0,6.29);g.fill();
        for(let k=0;k<9;k++)g.fillRect(u-36+r()*72,v-28+r()*56,5+r()*7,7);
      }
    }
  }
  const map=new T.CanvasTexture(cv);
  function card(cross) {
    const mat=new T.MeshBasicMaterial({map,alphaTest:.43,side:T.DoubleSide,vertexColors:!cross});
    mat.shadowSide=T.DoubleSide;
    mat.customProgramCacheKey=()=>[cross,pine].join('/');
    mat.onBeforeCompile=sh=>{
      sh.uniforms.focus=focus;Object.assign(sh.uniforms,crown);
      sh.vertexShader='uniform vec2 focus;uniform float rake;uniform vec3 lightAt,lit,dim;varying vec3 crownLight;'+occlusion+'varying float alphaLOD;\n'+
        (cross?'':'attribute vec4 tree;\n')+sh.vertexShader.replace('#include <project_vertex>',`
        ${cross?'vec3 root=instanceMatrix[3].xyz; float h=instanceMatrix[1].y;':
          'vec3 root=tree.xyz; float h=tree.w;'}
        float range=distance(cameraPosition.xz,root.xz);
        alphaLOD=clearView(root.xz,h*.18);
        ${cross?`
        alphaLOD*=1.-smoothstep(58.,92.,range);
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(transformed,1.);`:`
        // Sink the foot into the coarse survey without moving the crown.
        float skirt=smoothstep(120.,380.,range)*(1.-position.y)*2.4;
        vec4 mvPosition=modelViewMatrix*vec4(root+vec3(0.,position.y*h-skirt,0.),1.);
        mvPosition.x+=position.x*h*${pine?'.51':'.89'};`}
        gl_Position=projectionMatrix*mvPosition;
        // A round crown: outward from its axis, up at the top, bulging toward the eye.
        vec3 view=normalize(vec3(cameraPosition.x-root.x,0.,cameraPosition.z-root.z));
        vec3 side=${cross?'normalize(mat3(instanceMatrix)*vec3(1.,0.,0.))':'vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])'};
        vec3 out3=normalize(side*position.x*2.+vec3(0.,(position.y-.45)*1.3,0.)+view*.35);
        crownLight=mix(vec3(1.),mix(dim,lit,smoothstep(-.35,.85,dot(out3,lightAt))),rake);`);
      sh.fragmentShader='varying float alphaLOD;varying vec3 crownLight;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=crownLight;`).replace('#include <alphatest_fragment>',`
        if(alphaLOD<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
        #include <alphatest_fragment>`).replace('#include <fog_fragment>',`
        float air=1.-exp(-.00138*max(0.,vFogDepth-48.));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.71,.82,.91),air);`);
    };
    return mat;
  }
  return {bill:card(false),cross:card(true)};
}
const sinPi=k=>Math.sin(Math.PI*k);
forms.leaves=new T.PlaneGeometry().translate(0,.5,0);
// Two static draws cover the valley. Each instance is a root, a height and a
// tint. The streamer replays the same survey for trunks and collision tests.
function treeLine(scene,pine,oak,survey) {
  const stands=[[],[]],colors=[[],[]];
  function add(x,z,y,h,c,needle) {
    const i=needle?1:0;
    stands[i].push(x,y,z,h);
    colors[i].push(c.r,c.g,c.b);
  }
  for(let i=-17;i<=16;i++)for(let j=-30;j<=4;j++)survey(i,j,add);
  for(const [i,mat] of [oak.bill,pine.bill].entries()) {
    const g=new T.InstancedBufferGeometry();
    g.setIndex(forms.leaves.index);
    for(const [name,attr] of Object.entries(forms.leaves.attributes))g.setAttribute(name,attr);
    g.setAttribute('tree',new T.InstancedBufferAttribute(new Float32Array(stands[i]),4));
    g.setAttribute('color',new T.InstancedBufferAttribute(new Float32Array(colors[i]),3));
    g.instanceCount=stands[i].length/4;
    const mesh=new T.Mesh(g,mat);
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    scene.add(mesh);
  }
}
export function scenery(scene,random) {
  const pine=canopy(random,true),oak=canopy(random,false);
  treeLine(scene,pine,oak,survey);
  const cells=new Map(),markers=[];
  // Place painted blazes along each route using the local trail tangent.
  for(const path of trails) {
    let stretch=120;
    for(let k=1;k<path.length;k++){
      const [a,b]=path[k-1],[u,v]=path[k],d=Math.hypot(u-a,v-b);
      stretch+=d;
      if(!d || stretch<235)continue;
      const x=u+4.9*(b-v)/d,z=v+4.9*(u-a)/d;
      if(laneDistance(x,z)<9 || bank(x,z)<10 || trailDistance(x,z)<4 || Math.hypot(x,z)<90)continue;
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
      if(laneDistance(x,z)<12)return;
      add(x,z,ground(x,z)-.24,h,c,needle);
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
    const r=survey(i,j,(x,z,y,h,c,needle)=>trees.push({x,z,y,h,w:h*(needle?.51:.89),c,needle}));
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
      const rock=stone.part('rock',x,y,z,s*1.4,s*.85,s,0x787867,r(),r()*6);
      if(s>.42 && y>-1.4)rockContact(group,rock);
    }
    if(z0>-551 && z0<-70 && Math.abs(x0)<1180 && r()<.53) {
      for(let k=0;k<6;k++) {
        const x=x0+9+r()*78,z=z0+9+r()*78;
        if(laneDistance(x,z)<11 || trailDistance(x,z)<5 || bank(x,z)<6 || forest(x,z)>.3 || noise(x,z,46)>.52 || keepClear(x,z))continue;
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
        if(laneDistance(x,z)<13 || bank(x,z)<11 || trailDistance(x,z)<6 || noise(x,z,46)>.56 || r()<.08) {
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
    const conifer=builder(g,pine.cross),broad=builder(g,oak.cross),trunk=builder(g,detail),patches=new Map();
    const r=random(371+x0*753+z0);
    for(const {x,z,y,w,h,c,needle} of trees) {
      trunk.part('pole',x,y+h*.26,z,h*.024,h*.55,h*.024,0x594331);
      for(let l=0;l<3;l++)(needle?conifer:broad).part('leaves',x,y,z,w,h,w,c,0,x+l*1.047);
      const apple=!needle && Math.abs(x-757)<80 && Math.abs(z+471)<62;
      if(apple || !needle && h>10) {
        const w=apple?.28:.4;
        trunk.part('pole',x,y+1,z,w,2.3,w,0x513629);
        for(let i=0;i<6;i++){
          const a=i*2.4+x,l=h*.39;
          trunk.part('pole',x+l*.36*Math.cos(a),y+h*.35,z-l*.36*Math.sin(a),w*.54,l,w*.53,0x563c2a,-.87,a);
          trunk.part('pole',x+.44*Math.cos(a),y+.41,z-.44*Math.sin(a),w*.47,1.26,w*.45,0x65422e,-2,a);
        }
      }
      if(apple)for(let l=0;l<34;l++) {
        const a=l*2.4,d=h*(.169+r()*.18),v=y+h*(.46+r()*.26);
        trunk.part('rock',x+d*Math.sin(a),v,z+d*Math.cos(a),.117,.129,.11,l%4?0xcd331b:0xee8a24);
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
    for(const b of [trunk,...patches.values(),conifer,broad])b.finish();
    for(const mesh of g.children) {
      if(mesh.material===petal) {
        mesh.layers.disable(1);
        mesh.computeBoundingSphere();
        continue;
      }
      mesh.castShadow=true;
    }
    cell.near=g;scene.add(g);
  }
  function drop(group) {
    if(!group)return;
    release(group);scene.remove(group);
    for(const m of group.children)m.dispose();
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
      for(const m of c.near.children)if(m.material===petal) {
        const {center,radius}=m.boundingSphere;
        m.visible=Math.hypot(ex-center.x,ez-center.z)<63+radius;
      }
    }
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
    for(const mat of [oak.bill,oak.cross,pine.bill,pine.cross])
      mat.color.setRGB(a.r/b.r,a.g/b.g,a.b/b.b).multiplyScalar(.52+.55*now.day);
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
  return {time,update,cells,blocked};
}
