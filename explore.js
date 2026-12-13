import * as T from 'three';

export const extent = 150;
export const places = {
  hill: [98,0], stable: [0,-80], pip: [40,-4], orchard: [-14,74]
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
    const compile=mat.onBeforeCompile;
    mat.onBeforeCompile=sh=>{
      compile.call(mat,sh);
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
      sh.fragmentShader='uniform sampler2D trails; uniform bool contact; varying vec2 survey;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 trail=texture2D(trails,survey).rg;
        #ifdef USE_MAP
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.234,.102)*(.35+3.1*diffuseColor.g),smoothstep(.15,1.,trail.r));
        #endif
        if(contact) diffuseColor.rgb*=trail.g;`);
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
    for(const {kind,parts} of batches.values()) {
      const mesh=new T.InstancedMesh(shapes[kind],mat,parts.length);
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.receiveShadow=true; scene.add(mesh);
    }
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
  for(const [x,z] of [[-44,-43],[-62,32],[29,37],[99,81],[87,-93],[-105,-83],[-97,92],[14,117],[-22,-84]]) {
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
}

export function build(scene,random) {
  const r=random(93), shade=trails(r), {part,finish}=scenery(scene);
  woodland(part,r,shade.shadow);
  sign(scene,part,7,-3.1,-1.37,['←  North Stable','↑  Pip & Hill','Orchard  →','↓  Jump Run']);
  sign(scene,part,96,4,-1.57,['Clover Hill']);
  sign(scene,part,-18,78,0,['Pip’s Orchard']);
  finish();
  const eye=new T.Vector3();
  function update(camera,x,z,q,shadow,time,target,examining) {
    eye.copy(camera.position);
    if (!examining) {
      camera.position.y=Math.max(height(eye.x,eye.z)+.6,eye.y+.72*(height(eye.x,eye.z)-height(x,z)));
      camera.lookAt(target);
    }
    shade.enabled.value=shadow;
  }
  // Preserve the requested orbit distance even when terrain shortens the view.
  function restore(camera,target) {
    camera.position.copy(eye); camera.lookAt(target);
  }
  return {update,shade,restore};
}
