import * as T from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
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
  // The Sky addon's Preetham scattering paints the dome. Night gradient, stars, moon and
  // clouds are composited onto its radiance before tone mapping. daynight.js mirrors the
  // gradient on the CPU for fog and ridge colours, so keep the two in step.
  const base=Sky.SkyShader, hook='gl_FragColor = vec4( retColor, 1.0 );';
  if(!base.fragmentShader.includes(hook)) throw new Error('Sky shader changed: update landscape.js');
  const uniforms=Object.assign(T.UniformsUtils.clone(base.uniforms),{
    field:{value:clouds},drift:{value:new T.Vector2()},daylight:{value:1},
    nightZenith:{value:new T.Color(0)},nightHorizon:{value:new T.Color(0)},
    cloudLit:{value:new T.Color(2,1.9,1.6)},cloudShade:{value:new T.Color(1.4,1.4,1.45)},
    cloudGlow:{value:new T.Color(0)},warm:{value:new T.Color(1,1,1)},
    stars:{value:0},moonDir:{value:new T.Vector3(0,-1,0)},moon:{value:new T.Color(0)}
  });
  uniforms.sunPosition.value.copy(sun);
  const dome=new T.Mesh(new T.SphereGeometry(3500,48,24),new T.ShaderMaterial({
    name:'DayNightSky',side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:base.vertexShader,
    fragmentShader:base.fragmentShader.replace('void main() {',`
    uniform sampler2D field; uniform vec2 drift; uniform float daylight, stars;
    uniform vec3 nightZenith, nightHorizon, cloudLit, cloudShade, cloudGlow, warm, moonDir, moon;
    float cell(vec3 p){p=fract(p*.3183099+.1)*17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    vec3 nightSky(vec3 d){
      // One star at most per cell of a grid on the unit sphere.
      vec3 p=d*150., i=floor(p);
      float h=cell(i), r=length(p-i-.5-.3*(vec3(cell(i+7.),cell(i+13.),cell(i+29.))-.5));
      float glint=step(.955,h)*smoothstep(.2,.02,r)*(.25+.75*cell(i+3.))*smoothstep(.0,.16,d.y);
      vec3 hue=mix(vec3(1.,.86,.7),vec3(.75,.86,1.),cell(i+5.));
      float m=dot(d,moonDir);
      float disc=smoothstep(.99978,.99984,m);
      float seas=.55+.45*smoothstep(.4,.62,texture2D(field,d.xy*2.3+d.zx*1.7).r);
      return stars*glint*hue*(1.-disc)+moon*(1.5*disc*seas+.10*pow(max(0.,m),900.)+.035*pow(max(0.,m),40.));
    }
    vec3 dayNight(vec3 air,vec3 d,float toSun){
      float y=max(.001,d.y);
      vec3 sky=air*daylight*mix(vec3(1.),warm,exp(-2.*y))+mix(nightHorizon,nightZenith,1.-exp(-4.*y))+nightSky(d);
      float n=texture2D(field,.24*d.xz/(y+.055)+drift).r;
      float c=smoothstep(.49,.69,n)*smoothstep(.04,.21,y);
      vec3 cloud=mix(cloudShade,cloudLit,smoothstep(.48,.65,n));
      cloud+=cloudGlow*pow(max(0.,toSun),5.)*(1.-.6*smoothstep(.55,.8,n));
      return mix(sky,cloud,.86*c);
    }
    void main() {`).replace(hook,'gl_FragColor = vec4( dayNight( retColor, direction, cosTheta ), 1.0 );')
  }));
  dome.renderOrder=100;
  scene.add(dome);
  dome.time=now=>{
    uniforms.cloudLit.value.copy(now.cloudLit); uniforms.cloudShade.value.copy(now.cloudShade);
    uniforms.cloudGlow.value.copy(now.cloudGlow); uniforms.drift.value.copy(now.drift);
  };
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
  // The baked haze is a daytime colour. Scale it toward the sky behind each ridge.
  const tint={tintSun:{value:new T.Color(1,1,1)},tintFar:{value:new T.Color(1,1,1)},tintToward:{value:new T.Vector2(1,0)}};
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,tint);
    sh.vertexShader='uniform vec3 tintSun,tintFar; uniform vec2 tintToward;\n'+sh.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      float facing=.5+.5*dot(normalize(position.xz),tintToward);
      vColor.rgb*=mix(tintFar,tintSun,facing*facing);`);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;
  scene.add(mesh);
  // Hue follows only part of the way: the rock keeps some of its own colour.
  const haze=new T.Color().setRGB(.91,.90,.81,T.SRGBColorSpace);   // the horizon these were painted for
  function match(out,sky) {
    const r=sky.r/haze.r, g=sky.g/haze.g, b=sky.b/haze.b, grey=.3*r+.5*g+.2*b;
    out.setRGB(Math.min(1.5,grey+.6*(r-grey)),Math.min(1.5,grey+.6*(g-grey)),Math.min(1.5,grey+.6*(b-grey)));
  }
  const time=now=>{
    match(tint.tintSun.value,now.horizonSun); match(tint.tintFar.value,now.horizonFar);
    tint.tintToward.value.copy(now.toward);
  };
  time.mesh=mesh;
  return time;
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
  const ridge=ranges(scene,noise);
  // Open pasture: no forest ring, and the ridges stay on the horizon however far he goes.
  if (!FARM) {
    const roam=camera=>{
      dome.position.copy(camera.position);
      ridge.mesh.position.set(camera.position.x,0,camera.position.z);
    };
    roam.sky=dome.material.uniforms;
    roam.time=now=>{ dome.time(now); ridge(now); };
    return roam;
  }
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
  // For daynight.js: the dome's uniforms, and what this map does with the time of day.
  // Forest cards are unlit, so they take the light the pasture is getting, a little
  // deeper at night because their painted haze is pale.
  update.sky=dome.material.uniforms;
  update.time=now=>{
    dome.time(now); ridge(now);
    const a=now.ambient, m=now.ambientMorning, k=.45+.55*now.day;
    card.material.color.setRGB(Math.min(1.12,k*a.r/m.r),Math.min(1.12,k*a.g/m.g),Math.min(1.12,k*a.b/m.b));
    crown.material.color.copy(card.material.color);
  };
  return update;
  function update(camera,q) {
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
  }
}
