import * as T from 'three';

// Site-specific geometry and materials are freed on eviction. Instanced props
// made by scenery.builder instead borrow their shapes from the shared library.
export function local(site,geometry,material) {
  const m=new T.Mesh(geometry,material);
  site.add(m);
  (site.userData.owned??=[]).push(geometry,material);
  return m;
}

// One camera-facing quad per particle. Positions, phases and motion are in
// metres and seconds so spray and drifting vapour also work on narrow screens.
export function motes(site,seeds,motion,fragment,add=false) {
  const pos=[],uv=[],index=[],data=[];
  for(const [x,y,z,width,height,phase] of seeds) {
    const i=pos.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(x,y,z);uv.push(u,v);data.push(width,height,phase);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const g=new T.BufferGeometry();
  g.setIndex(index);
  for(const [name,a,size] of [['position',pos,3],['uv',uv,2],['seed',data,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(a,size));
  g.computeBoundingSphere();g.boundingSphere.radius+=25;
  const uniforms={t:{value:0},power:{value:1},tint:{value:new T.Color()},sun:{value:new T.Vector3()}};
  const m=local(site,g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      attribute vec3 seed;
      varying vec2 q; varying float opacity;
      uniform float t,power; uniform vec3 sun;
      void main(){
        float k=seed.z;
        q=uv;
        vec3 p=position;
        opacity=power;
        vec2 scale=seed.xy;
        ${motion}
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=uv*scale;
        opacity*=smoothstep(0.3,2.,-eye.z)*(1.-smoothstep(82.,184.,-eye.z));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 q; varying float opacity;
      uniform vec3 tint;
      void main(){
        float f=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(tint,opacity*(${fragment}));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  m.renderOrder=5;
  return (time,amount,color,sun)=>{
    uniforms.t.value=time;uniforms.power.value=amount;uniforms.tint.value.set(color);
    if(sun)uniforms.sun.value.copy(sun);
    m.visible=amount>.001;
  };
}

export const turbulence=`
  float hash(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
  }
  float clouds(vec2 p) {
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
  }
`;
