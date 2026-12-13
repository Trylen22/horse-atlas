import * as T from 'three';

export const extent = 150;
export const places = {
  hill: [98,0], stable: [0,-80], pip: [40,-3.6], orchard: [-14,74], pond: [38,65]
};
export const walls = [
  [-160,-150,-160,160],[150,160,-160,160],[-160,160,-160,-150],[-160,160,150,160]
];
export const jumps = [[-32,0,0x27746b],[-63,0,0xb24b32]];

// A smooth shoulder and a level crest. The same profile drives the grass shader.
export function height(x,z) {
  return 13*(1-T.MathUtils.smoothstep(Math.hypot(x-98,z),5,53));
}
const up = new T.Vector3(0,1,0), normal = new T.Vector3(), tilt = new T.Quaternion();
export function align(group) {
  const {x,z} = group.position;
  const y = height(x,z);
  if (!y) return;
  normal.set(height(x-.5,z)-height(x+.5,z),1,height(x,z-.5)-height(x,z+.5)).normalize();
  group.position.y += y;
  group.quaternion.premultiply(tilt.setFromUnitVectors(up,normal));
  group.updateMatrixWorld(true);
}
// The steering rays handle normal approaches. Also bound forced motion
// (a skid, reverse or pivot) before solving the feet.
export function contain(s) {
  const limit = extent - 1.85;
  s.x = T.MathUtils.clamp(s.x,-limit,limit);
  s.z = T.MathUtils.clamp(s.z,-limit,limit);
}
export function pace(s) {
  const grade = height(s.x+Math.cos(s.yaw),s.z-Math.sin(s.yaw))-height(s.x,s.z);
  return 1-.42*Math.max(0,grade);
}
export function terrain() {
  const g = new T.PlaneGeometry(320,320,320,320), p = g.attributes.position;
  for(let i=0;i<p.count;i++) p.setZ(i,height(p.getX(i),-p.getY(i)));
  g.computeVertexNormals();
  return g;
}

// One survey texture for the whole valley. Red wears down grass and exposes soil,
// green holds soft contact shadows under the trees and eaves.
function trails(r) {
  const cv=document.createElement('canvas');
  cv.width=cv.height=2048;
  const g=cv.getContext('2d');
  g.setTransform(6.4,0,0,6.4,1024,1024);
  g.fillStyle='#00ff00'; g.fillRect(-160,-160,320,320);
  g.lineCap=g.lineJoin='round';
  g.beginPath();
  g.moveTo(-90,0); g.lineTo(98,0);
  g.moveTo(0,-105); g.lineTo(0,24);
  g.bezierCurveTo(0,45,-20,44,-14,74);
  g.bezierCurveTo(-8,107,72,82,98,0);
  g.moveTo(-14,74); g.bezierCurveTo(-50,73,-90,58,-90,0);
  g.bezierCurveTo(-90,-62,-40,-105,0,-105);
  g.bezierCurveTo(56,-105,31,-20,40,0);
  for(let i=0;i<9;i++) {
    g.lineWidth=5.6-i*.4; g.strokeStyle='rgba(255,255,0,.27)'; g.stroke();
  }
  g.fillStyle='#ffff00'; g.fillRect(-8,-89,16,18);
  g.beginPath(); g.ellipse(...places.pond,10.4,7.6,0,0,7); g.fill();
  for(let i=0;i<90000;i++) {
    g.fillStyle=r()<.5?'#00ff0022':'#ffff0022';
    g.fillRect(320*r()-160,320*r()-160,.12+r()*.2,.11+r()*.18);
  }
  const texture=new T.CanvasTexture(cv);
  texture.flipY=false;
  function shadow(x,z,w,d) {
    g.save(); g.translate(x,z); g.scale(w,d);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'#ff44ff'); grad.addColorStop(1,'#ffffff');
    g.globalCompositeOperation='multiply'; g.fillStyle=grad;
    g.fillRect(-1,-1,2,2); g.restore();
  }
  const enabled={value:true};
  function apply(mat) {
    const projection=this.projection;
    const compile=mat.onBeforeCompile;
    mat.onBeforeCompile=sh=>{
      compile.call(mat,sh);
      sh.uniforms.footprint={value:projection.texture};
      sh.uniforms.shadeDepth=projection.strength;
      sh.uniforms.trails={value:texture}; sh.uniforms.contact=enabled;
      sh.vertexShader='uniform sampler2D trails; varying vec2 survey;\n'+sh.vertexShader.replace('#include <project_vertex>',`
        #ifdef USE_INSTANCING
          survey=ipos.xz/320.+.5;
          transformed*=1.-smoothstep(.17,.69,texture2D(trails,survey).r);
          float hill=13.*(1.-smoothstep(5.,53.,length(ipos.xz-vec2(98.,0.))));
          transformed.y+=(hill-ipos.y)/instanceMatrix[1].y;
        #else
          survey=(modelMatrix*vec4(transformed,1.)).xz/320.+.5;
        #endif
        #include <project_vertex>`);
      sh.fragmentShader='uniform sampler2D trails, footprint; uniform float shadeDepth; uniform bool contact; varying vec2 survey;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 trail=texture2D(trails,survey).rg;
        #ifdef USE_MAP
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.234,.102)*(.35+3.1*diffuseColor.g),smoothstep(.15,1.,trail.r));
        #endif
        if(contact) diffuseColor.rgb*=trail.g*mix(1.,texture2D(footprint,survey).r,shadeDepth);`);
    };
  }
  return {apply,shadow,enabled};
}

// Bucket static parts by geometry and district for automatic frustum culling.
function scenery(scene) {
  const shapes={
    timber:new T.BoxGeometry(), stone:new T.DodecahedronGeometry(1),
    pine:new T.ConeGeometry(1,1,8), limb:new T.CylinderGeometry(.68,1,1,9)
  };
  const batches=new Map(), dummy=new T.Object3D();
  function part(kind,x,y,z,w,h,d,c,roll=0,yaw=0) {
    const key=kind+Math.floor(x/80)+','+Math.floor(z/80);
    if(!batches.has(key)) batches.set(key,{kind,parts:[]});
    dummy.position.set(x,y,z); dummy.rotation.set(0,yaw,roll); dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    batches.get(key).parts.push([dummy.matrix.clone(),new T.Color(c)]);
  }
  function finish() {
    const mat=new T.MeshLambertMaterial();
    const bounce={value:.17};
    // Faces turned from the sun (canopy undersides, the roof seen from the aisle) keep some colour.
    mat.onBeforeCompile=sh=>{
      sh.uniforms.bounce=bounce;
      sh.fragmentShader='uniform float bounce;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*bounce;');
    };
    for(const {kind,parts} of batches.values()) {
      const mesh=new T.InstancedMesh(shapes[kind],mat,parts.length);
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.receiveShadow=true; scene.add(mesh);
    }
    return bounce;
  }
  return {part,finish};
}

function woodland(part,r,shadow) {
  function pine(x,z,h) {
    part('limb',x,h*.22,z,h*.035,h*.46,h*.035,0x573b27);
    const c=new T.Color(0x173d38).lerp(new T.Color(0x577345),r());
    for(let i=0;i<3;i++) {
      const w=h*(.235-i*.045);
      part('pine',x,h*(.41+i*.18),z,w,h*.49,w,c,0,r()*4);
      c.multiplyScalar(1.18);
    }
    shadow(x,z,h*.32,h*.27);
  }
  for(const s of [-1,1]) for(let i=0;i<235;i++) {
    const t=r()*320-160, d=s*(151+r()*15), h=5+12*r();
    pine(t,d,h); pine(d,t,h*.9);
    if(i<100) {
      const a=3*i-149;
      part('stone',a,.4,s*151,2.9,.7+r()*2,2,0x737765,r()-.5);
      part('stone',s*151,.4,a,2,.7+r()*2,2.9,0x676e62,r()-.5);
    }
  }
  for(const [x,z] of [[-44,-43],[-62,32],[29,37],[99,81],[87,-93],[-105,-83],[-97,92],[14,117],[-24,-61]]) {
    for(let i=0;i<17;i++) pine(x+r()*19-10,z+r()*17-8,4+8*r());
    walls.push([x-10,x+10,z-8,z+9]);
  }
  function apple(x,z,size) {
    const y=height(x,z);
    part('limb',x,y+1.52*size,z,.35*size,3.2*size,.35*size,0x583623);
    for(let j=0;j<8;j++) {
      const a=j*2.4, u=Math.cos(a), v=Math.sin(a), k=j===7?0:1;
      part('limb',x+.76*u*size,y+2.35*size,z+.76*v*size,.16*size,2.35*size,.16*size,0x704328,-.82,-a);
      const bx=x+1.65*u*k*size,bz=z+1.65*v*k*size,by=y+(3.45+r()*.7+1.4*(1-k))*size;
      part('stone',bx,by,bz,1.95*size,1.55*size,1.7*size,j%2?0x71962e:0x537928,.2,a);
      for(let i=0;i<12;i++) {
        const t=r()*6.28;
        part('stone',bx+1.48*Math.cos(t)*size,by-(.78+r()*.53)*size,bz+1.42*Math.sin(t)*size,.105,.12,.105,i%2?0xcf321b:0xf25426);
      }
    }
    shadow(x,z,5*size,4*size);
    walls.push([x-.45,x+.45,z-.45,z+.45]);
  }
  apple(99,-6,1.65); apple(43,-8,1.15);
  for(const x of [-21,-9]) for(const z of [62,71]) apple(x,z,1);
}

function sign(scene,part,x,z,yaw,lines) {
  const y=height(x,z);
  part('timber',x,y+1.48,z,.1,2.96,.1,0x664428);
  const cv=document.createElement('canvas');
  cv.width=768;cv.height=128*lines.length;
  const g=cv.getContext('2d');
  lines.forEach((line,i)=>{
    g.fillStyle=i%2?'#23514a':'#1a403b';
    g.fillRect(0,i*128,768,128);
    g.strokeStyle='#dfbf76';g.lineWidth=4;g.strokeRect(6,6+i*128,756,116);
    g.fillStyle='#fff2c9';g.textAlign='center';g.font='bold 76px Georgia';
    g.fillText(line,384,90+i*128);
  });
  const map=new T.CanvasTexture(cv); map.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.BoxGeometry(2.55,.425*lines.length,.12),new T.MeshBasicMaterial({map}));
  board.rotation.y=yaw;board.position.set(x,y+3-.2125*lines.length,z);
  scene.add(board);
  walls.push([x-.15,x+.15,z-.15,z+.15]);
  return board.material;
}

// Still water in a stone-edged hollow beside the orchard trail.
function pond(scene,part,r) {
  const [x,z]=places.pond;
  // Broad sky reflection with short wind ripples and a softer edge at the bank.
  const surface=new T.MeshLambertMaterial({color:0x326779});
  const clock={value:0}, sky={value:new T.Color()};
  surface.onBeforeCompile=sh=>{
    sh.uniforms.pondTime=clock;
    sh.uniforms.pondSky=sky;
    sh.vertexShader='varying vec2 lake;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lake=position.xy;');
    sh.fragmentShader='varying vec2 lake; uniform float pondTime; uniform vec3 pondSky;\n'+
      sh.fragmentShader.replace('#include <opaque_fragment>', `
        float ripple=sin(lake.y*173.+sin(lake.x*31.+pondTime)+pondTime*1.4)
                    *sin(lake.y*97.-lake.x*19.-pondTime)
                    *sin(lake.x*26.+lake.y*51.+pondTime*.6);
        float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        float edge=smoothstep(.72,1.,length(lake));
        outgoingLight=mix(outgoingLight,pondSky,(.13+.39*fresnel+.08*ripple)*(1.-edge));
        outgoingLight+=pondSky*(.56*smoothstep(.66,1.,ripple)+.28*edge);
        #include <opaque_fragment>`);
  };
  const water=new T.Mesh(new T.CircleGeometry(1,64),surface);
  water.rotation.x=-Math.PI/2; water.scale.set(8.6,6,1); water.position.set(x,.05,z);
  scene.add(water);
  for(let i=0;i<34;i++) {
    const a=i*6.283/34+r()*.1, s=.35+r()*.5;
    part('stone',x+8.9*Math.cos(a),.08,z+6.3*Math.sin(a),s*1.3,s*.6,s,i%3?0x7d8173:0x676e62,r()-.5,r()*3);
  }
  for(const a of [.5,.9,2.6,3.5,3.8,5.6]) for(let i=0;i<7;i++) {
    const u=a+r()*.3, k=.84+r()*.1, h=.9+r()*.9;
    part('limb',x+8.6*k*Math.cos(u),h/2,z+6*k*Math.sin(u),.035,h,.035,0x6f8a3a,r()*.3-.15);
    if(i%3===0) part('limb',x+8.6*k*Math.cos(u),h,z+6*k*Math.sin(u),.07,.34,.07,0x5a3a22);
  }
  for(const [u,v,s] of [[-3,1,.55],[-2.1,1.7,.4],[2.4,-1.6,.5],[3.4,-.8,.36],[.4,2.6,.45]])
    part('limb',x+u,.065,z+v,s,.02,s,0x4f8a3d);
  walls.push([x-8.6,x+8.6,z-6,z+6]);
  return {clock,sky};
}

function cairn(part,x,z) {
  const y=height(x,z);
  [[.62,.2,0],[.5,.56,.5],[.4,.86,1.3],[.3,1.1,.4],[.19,1.29,2]].forEach(([s,h,a],i)=>
    part('stone',x+.05*Math.sin(a*5),y+h,z+.05*Math.cos(a*3),s,s*.55,s*.9,i%2?0x8a8d80:0x73776a,0,a));
  walls.push([x-.6,x+.6,z-.6,z+.6]);
}

export function build(scene,random) {
  const r=random(93), shade=trails(r), {part,finish}=scenery(scene);
  woodland(part,r,shade.shadow);
  const lake=pond(scene,part,r);
  cairn(part,103,4);
  // Forest floor beyond the survey, so the view from the hill never runs out of ground.
  const floor=new T.Mesh(new T.CircleGeometry(900,48),new T.MeshLambertMaterial({color:0x2f4a31,polygonOffset:true,polygonOffsetFactor:4,polygonOffsetUnits:40}));
  floor.rotation.x=-Math.PI/2; floor.position.y=-.3; scene.add(floor);
  const signs=[
    sign(scene,part,30,76,-1.2,['Still Pond']),
    sign(scene,part,7,-3.1,-1.37,['←  North Stable','↑  Pip & Hill','Orchard  →','↓  Jump Run']),
    sign(scene,part,96,4,-1.57,['Clover Hill']),
    sign(scene,part,-18,78,0,['Pip’s Orchard'])
  ];
  const lamps=stable(scene,part,shade.shadow);
  const bounce=finish();
  function time(now) {
    lamps(Math.sqrt(now.lamps));
    bounce.value=.025+.145*now.day;
    lake.sky.value.copy(now.horizonFar).lerp(now.horizonSun,.45);
    for(const sign of signs) sign.color.setScalar(.28+.72*now.day);
  }
  const residents=[], speak=conversation(), [px,pz]=places.pip;
  let pip;
  walls.push([px-1,px+1,pz-.65,pz+.65]);
  shade.shadow(px,pz,2,.93);
  function populate(make) {
    pip=resident(make,px,pz,-2.36,0xe4ad5e);
    residents.push(resident(make,-4.96,-80,0,0xd8c5aa),resident(make,4.96,-86,Math.PI,0x472c27),
      resident(make,4.96,-74,Math.PI,0xc06736));
  }
  const eye=new T.Vector3(), focus=new T.Vector3();
  function update(camera,x,z,q,shadow,time,target,examining) {
    lake.clock.value=time;
    const distance=Math.hypot(px-x,pz-z), nearby=distance<8;
    speak(nearby && !examining);
    pip?.(time,x,z,distance<11);
    eye.copy(camera.position);
    if (!examining) {
      camera.position.y=Math.max(height(eye.x,eye.z)+.6,eye.y+.72*(height(eye.x,eye.z)-height(x,z)));
      aisle(camera,target);
      focus.copy(target);
      const interest=.46*(1-T.MathUtils.smoothstep(distance,5,10));
      focus.x+=(px-x)*interest;
      focus.z+=(pz-z)*interest;
      camera.lookAt(focus);
    }
    for(const animate of residents) animate(time,x,z,false);
    shade.enabled.value=shadow;
  }
  // Preserve the requested orbit distance even when terrain shortens the view.
  function restore(camera,target) {
    camera.position.copy(eye); camera.lookAt(target);
  }
  return {update,shade,restore,populate,time};
}

const stalls=[[-8.2,-3.8,-89.2,-70.8],[3.8,8.2,-89.2,-70.8]];
function stable(scene,part,shadow) {
  walls.push(...stalls);
  const cream=0xffe4ae, roof=0x354b51, iron=0x2d302e, oak=0x975532;
  function box(x,y,z,w,h,d,c,angle=0) {
    part('timber',x,y,z-80,w,h,d,c,angle);
  }
  shadow(0,-80,14,16);
  for(const s of [-1,1]) {
    box(s*6,.02,0,4,.04,18,0xd5a254);
    box(s*8,1,0,.2,2,18,oak);
    box(s*8,4,0,.2,2,18,oak);
    box(s*4.25,6.37,0,9.33,.23,19.7,roof,-s*.36);
    box(s*8.55,4.8,0,.18,.24,19.7,cream);
    for(let i=-9;i<=9;i++) {
      box(s*8,2.5,i,.24,1.18,.1,cream);
      box(s*4.25,6.51,i,9.33,.05,.059,0x586b6c,-s*.36);
    }
    for(let z=-9;z<=9;z+=6) {
      box(s*4,2.5,z,.24,5,.24,0x542f1f);
      box(s*8,2.5,z,.25,5,.25,cream);
      box(s*6,.75,z,4,1.5,.14,oak);
      box(s*6,1.51,z,4,.14,.21,cream);
      box(s*4.8,4.3,z,2.35,.19,.19,oak,s*.75);
    }
    for(const z of [-6,0,6]) {
      for(let i=-12;i<=12;i++)
        box(s*4,.58,z+i*.235,.14,1.16,.23,i%2?oak:0x844929);
      for(const y of [.14,1.14]) box(s*4,y,z,.2,.13,6,cream);
      for(const a of [-1,1]) {
        box(s*4,.6,z+a*1.35,.22,1.2,.11,iron);
        box(s*4,1.5,z+a*2.18,.14,.78,1.56,oak);
        for(const y of [.31,.89]) box(s*3.9,y,z+a*1.19,.08,.09,.37,iron);
      }
      box(s*3.9,.73,z,.09,.23,.51,0xe0ae57);
    }
    for(const e of [-1,1]) {
      for(let i=0;i<32;i++) {
        const x=.125+i*.25, top=7.95-x*.375, low=x<4?5:0;
        box(s*x,(top+low)/2,e*9,.246,top-low,.19,i%2?0x923e2e:0xac5033);
      }
      box(s*4.25,6.37,e*9.85,9.34,.26,.17,cream,-s*.36);
      box(s*4,2.5,e*9.18,.31,5,.19,cream);
      for(const a of [-1,1]) {
        box(s*6,2.44,e*9.17,5.84,.15,.14,cream,a*.87);
        box(s*6,2.44+a*2.32,e*9.17,4,.17,.15,cream);
      }
    }
    box(0,5,s*9.17,16,.25,.19,cream);
  }
  box(0,8.04,0,.3,.21,19.8,roof);
  const glass=new T.MeshBasicMaterial({toneMapped:false});
  const bulb=new T.BoxGeometry(.31,.23,.31);
  for(const z of [-9,-3,3,9]) {
    box(0,5,z,16,.23,.23,oak);
    box(0,4.75,z,.055,.58,.055,iron);
    box(0,4.52,z,.65,.12,.65,iron);
    const lamp=new T.Mesh(bulb,glass);
    lamp.position.set(0,4.37,z-80); scene.add(lamp);
  }
  const lights=[-85,-75].map(z=>{
    const lamp=new T.PointLight(0xffbe72,0,14,1.7);
    lamp.position.set(0,4,z); scene.add(lamp);
    return lamp;
  });
  for(const s of [-1,1]) {
    const x=6*s;
    box(x,.32,10.2,2.75,.64,1,0x556962);
    box(x,.65,10.2,2.66,.04,.98,0x5babb8);
    for(const a of [-1,1]) {
      box(x,.68,10.2+a*.5,2.84,.11,.085,0xb5b9a9);
      box(x+a*1.38,.68,10.2,.085,.11,1,0xb5b9a9);
    }
    walls.push([x-1.45,x+1.45,-70.4,-69.2]);
  }
  const unlit=new T.Color(0xd1b582), lit=new T.Color(0xffe1a0);
  return strength=>{
    glass.color.copy(unlit).lerp(lit,strength);
    for(const light of lights) light.intensity=5+35*strength;
  };
}

// Keep the eye on the aisle side of stall fronts, including oblique threshold crossings.
function aisle(camera,target) {
  const p=camera.position;
  if(Math.abs(target.z+80)>42) return;
  const dx=p.x-target.x,dz=p.z-target.z;
  for(const [l,r,b,f] of stalls) {
    const a=(l-.35-target.x)/(dx||1e-9),c=(r+.35-target.x)/(dx||1e-9);
    const u=(b-.35-target.z)/(dz||1e-9),v=(f+.35-target.z)/(dz||1e-9);
    const near=Math.max(0,Math.min(a,c),Math.min(u,v));
    if(near<1 && near<=Math.min(Math.max(a,c),Math.max(u,v))) p.lerp(target,1-near);
  }
  const clearance=Math.min(Math.max(Math.abs(p.x)-9,Math.abs(p.z+80)-10.3),
    Math.max(Math.abs(target.x)-4,Math.abs(target.z+80)-10.3));
  p.y=T.MathUtils.lerp(Math.min(3.94,p.y),p.y,T.MathUtils.smoothstep(clearance,0,5));
}

function resident(make,x,z,yaw,coat) {
  const {group,B,mesh,hairMeshes}=make();
  group.matrixAutoUpdate=true;
  group.position.set(x,0,z); group.rotation.y=yaw;
  // Preserve the star, stockings and muzzle while recolouring the bay hairs.
  const colors=mesh.geometry.attributes.color.clone(), tint=new T.Color(coat);
  for(let i=0;i<colors.count;i++) {
    const red=colors.getX(i),green=colors.getY(i);
    if(red>green*1.7) {
      const light=.42+red*2.15;
      colors.setXYZ(i,tint.r*light,tint.g*light,tint.b*light);
    }
  }
  mesh.geometry.setAttribute('color',colors);
  group.traverse(o=>{
    o.castShadow=false;
    if(o.isSkinnedMesh) {
      o.frustumCulled=true;
      o.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2);
    }
  });
  for(const m of hairMeshes) m.geometry.setDrawRange(0,6*Math.floor(m.geometry.index.count/24));
  const sin=Math.sin;
  let gaze=0;
  return function animate(time,px,pz,look) {
    const dx=px-x,dz=pz-z;
    group.visible=dx*dx+dz*dz<55*55;
    if(!group.visible) return;
    const t=time+x+z;
    const angle=Math.atan2(-dz,dx)-yaw;
    const toward=Math.atan2(sin(angle),Math.cos(angle));
    gaze+=.09*((look?T.MathUtils.clamp(toward,-1.08,1.08):.19*sin(.73*t))-gaze);
    B.ribs.scale.set(1,1+.013*sin(2*t),1+.027*sin(2*t));
    B.neck1.rotation.set(0,.24*gaze,.052*sin(1.2*t));
    B.neck2.rotation.y=.23*gaze;
    B.neck3.rotation.y=.21*gaze;
    B.head.rotation.set(0,.32*gaze,.055*sin(1.7*t)-.08);
    B.earL.rotation.x=.37*sin(3*t);
    B.earR.rotation.z=.28*sin(2*t);
    B.tail0.rotation.x=.35*sin(3*t)*Math.pow(.5+.5*sin(t),4);
  };
}

function conversation() {
  const lines=[
    'Oh good, a vet student. Can you write me a note excusing me from hills?',
    'Clover Hill is just east of me. The apples at the top are technically high in fibre.',
    'Head north from the signpost for the stable. My friends are on strict stall rest until lunch.',
    'There’s a pond south of here, off the orchard trail. I checked my reflection. Still sound, still handsome.',
    'I can tell you my resting heart rate, but first you’ll have to put that carrot away.',
    'If you see a missing apple in the orchard, please respect patient confidentiality.'
  ];
  const bubble=document.createElement('button');
  bubble.id='pip'; bubble.hidden=true;
  bubble.setAttribute('aria-live','polite');
  bubble.setAttribute('aria-keyshortcuts','N');
  bubble.innerHTML='<strong>Pip</strong><span></span><small>Tap or press N  →</small>';
  document.getElementById('view').append(bubble);
  let line=0;
  const words=bubble.querySelector('span');
  words.textContent=lines[0];
  function next() {
    line=(line+1)%lines.length;
    words.textContent=lines[line];
    bubble.blur(); // Space must keep jumping after a tap
  }
  bubble.onclick=next;
  window.addEventListener('keydown',e=>{
    if(!bubble.hidden && e.code==='KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) next();
  });
  return visible=>{
    if(bubble.hidden===visible) bubble.hidden=!visible;
  };
}
