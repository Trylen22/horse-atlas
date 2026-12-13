import * as T from 'three';
import { X,Z,FARM } from './world.js';

const tau = 2*Math.PI;

// Precompute cloud density once, rather than sampling several octaves per screen pixel.
function atmosphere(scene, sun, noise) {
  const size=512, pixels=new Uint8Array(size*size);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let n=0;
    for (let f=4; f<=128; f*=2) {
      const a=x*f/size, b=y*f/size;
      // The noise wraps at integral octave boundaries.
      const u=x/size,v=y/size;
      n+=((noise(a,b,2)*(1-u)+noise(a-f,b,2)*u)*(1-v)
        +(noise(a,b-f,2)*(1-u)+noise(a-f,b-f,2)*u)*v)*2/f;
    }
    pixels[y*size+x]=Math.min(255,n*256);
  }
  const clouds = new T.DataTexture(pixels,size,size,T.RedFormat);
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  clouds.generateMipmaps=true;
  clouds.minFilter=T.LinearMipMapLinearFilter;
  clouds.magFilter=T.LinearFilter;
  clouds.needsUpdate=true;
  const dome=new T.Mesh(new T.SphereGeometry(3500,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{sun:{value:sun},field:{value:clouds}},
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray; uniform vec3 sun; uniform sampler2D field;
    void main(){
      vec3 d=normalize(ray);
      float y=max(.001,d.y), a=max(0.,dot(d,sun));
      vec3 sky=mix(vec3(.91,.90,.81),vec3(.36,.63,.80),1.-exp(-3.6*y));
      vec2 uv=.24*d.xz/(y+.055);
      float n=texture2D(field,uv).r;
      float c=smoothstep(.49,.69,n)*smoothstep(.04,.21,y);
      vec3 cloud=mix(vec3(.78,.82,.84),vec3(1.,.985,.91),smoothstep(.48,.65,n));
      sky=mix(sky,cloud,.86*c);
      sky+=vec3(.22,.17,.10)*pow(a,12.)+vec3(.34,.26,.15)*pow(a,280.);
      gl_FragColor=vec4(mix(sky,vec3(1.,.99,.88),smoothstep(.99980,.99985,a)),1.);
    }`
  }));
  dome.renderOrder=100;
  scene.add(dome);
  return dome;
}

function ranges(scene,noise) {
  const pos=[], colors=[], indices=[];
  const n=1200;
  // Sloping spurs catch light on one face and dissolve into valley mist below.
  for (const [k,R,base,height,ink,haze] of [
    [3,1280,.125,.205,0x849eb5,0xe4e2d6],
    [2,760,.075,.165,0x607e95,0xc7d4d8],
    [1,410,.045,.114,0x496e74,0xb6c6c5],
    [0,238,.022,.085,0x40655b,0x92aaa0]
  ]) {
    const start=pos.length/3, mist=new T.Color(haze);
    function profile(a) {
      let value=0;
      for(let f=4;f<=256;f*=2)
        value+=(noise(Math.cos(a)*f,Math.sin(a)*f,k*9)-.43)*Math.pow(4/f,.85);
      return base+height*(.45+value);
    }
    for(let i=0;i<=n;i++) {
      const a=tau*i/n, h=profile(a);
      for(let j=0;j<=5;j++) {
        const t=j/5, b=a+(1-t)*.115, radius=R*(.78+t*.22);
        const slope = profile(b+.022)-profile(b-.022);
        const light = slope*.58+.026*(noise(38*Math.cos(b),38*Math.sin(b),j*.45)-.5);
        const y=t===1?h:t*(h*.56+profile(b)*.44)-.04*(1-t);
        pos.push(radius*Math.cos(a+.065*(1-t)),R*y*.60,radius*Math.sin(a+.065*(1-t)));
        const c=new T.Color(ink).multiplyScalar(1+Math.max(-.18,Math.min(.3,light*7)));
        c.lerp(mist,.14+.78*(1-t)**2);
        colors.push(c.r,c.g,c.b);
        if(i<n && j<5) {
          const p=start+i*6+j;
          indices.push(p,p+1,p+6,p+6,p+1,p+7);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false}));
  mesh.frustumCulled=false;
  scene.add(mesh);
  return mesh;
}

// A branch silhouette for the far stand. The quad rotates around the trunk in the vertex shader.
function pineCard(r) {
  const cv=document.createElement('canvas');cv.width=128;cv.height=256;
  const g=cv.getContext('2d');
  g.fillStyle='#544536';g.fillRect(62,12,5,244);
  for(let i=214;i>0;i--) {
    const side=r()<.5?-1:1, span=side*(4+i*(.1+.17*r()));
    const v=130+Math.floor(55*r()+45*(1-i/214));
    g.fillStyle='rgb('+v+','+v+','+v+')';
    g.beginPath();g.moveTo(64,i);g.lineTo(64+span,i+Math.abs(span)*.53);
    g.lineTo(64,i+8+i*.06);g.fill();
  }
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),alphaTest:.36,side:T.DoubleSide,toneMapped:false});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,position.y,0.,1.);
      mvPosition.x+=position.x*instanceMatrix[0].x;
      gl_Position=projectionMatrix*mvPosition;`);
  };
  return mat;
}

export function landscape(scene,sun,noise,random) {
  const r=random(723), dome=atmosphere(scene,sun,noise);
  const ridges=ranges(scene,noise);
  // Open pasture: no forest ring, and the ridges stay on the horizon however far he goes.
  if (!FARM) return camera=>{
    dome.position.copy(camera.position);
    ridges.position.set(camera.position.x,0,camera.position.z);
  };
  const trees=[], ob=new T.Object3D();
  for (let i=0;i<1700;i++) {
    const a=r()*tau, distance=1.18+2.6*r()**1.4;
    const x=X*Math.cos(a), z=Z*Math.sin(a);
    const scale=distance/Math.max(Math.abs(x/X),Math.abs(z/Z));
    const clump=noise(x*.12,z*.12,0);
    if (clump<.34 && distance<1.9) continue;
    trees.push([x*scale,z*scale,(3+9*r())*(.45+clump),r()]);
  }
  const card=new T.InstancedMesh(new T.PlaneGeometry(),pineCard(r),trees.length);
  // Nearby trees have depth from three crossing branch planes and a tapered trunk.
  const crown=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:card.material.map,alphaTest:.36,side:T.DoubleSide,toneMapped:false
  }),trees.length*3);
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.5,1,1,6),new T.MeshLambertMaterial({color:0x573f2b}),trees.length);
  for(const mesh of [card,crown,trunk]) {mesh.frustumCulled=false;scene.add(mesh);}
  function add(mesh,x,y,z,w,h,c,angle=0) {
    ob.rotation.y=angle;
    ob.position.set(x,y,z);ob.scale.set(w,h,w);ob.updateMatrix();
    if(c)mesh.setColorAt(mesh.count,c);
    mesh.setMatrixAt(mesh.count++,ob.matrix);
  }
  let lx=Infinity,lz=Infinity,lq;
  return (camera,q)=>{
    dome.position.copy(camera.position);
    const {x,z}=camera.position, tier=q>.65?2:q>.32?1:0;
    if(Math.hypot(x-lx,z-lz)<2 && tier===lq)return;
    lx=x;lz=z;lq=tier;
    card.count=crown.count=trunk.count=0;
    for(const [tx,tz,h,tint] of trees) {
      const d=Math.hypot(tx-x,tz-z);
      const col=new T.Color(0x193c30).lerp(new T.Color(0x546631),tint);
      col.lerp(new T.Color(0x759899),Math.min(.93,d/245));
      if (d>24+10*tier) {
        add(card,tx,h*.5,tz,h*.48,h,col);
      } else {
        add(trunk,tx,h*.21,tz,.015*h,h*.42);
        for(let i=0;i<3;i++) {
          add(crown,tx,h*.5,tz,h*.49,h,col,tint*tau+i*Math.PI/3);
          col.multiplyScalar(1.05);
        }
      }
    }
    for(const m of [card,crown,trunk]) {
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  };
}
