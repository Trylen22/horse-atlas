import * as T from 'three';

// The scan is welded across the bite. Partition its index buffer along the
// lateral occlusal line (mm in scan space), keeping UVs and normals continuous.
export function splitHead(scan, bones, jaw) {
  const g=scan.geometry, p=g.attributes.position, index=g.index.array;
  const faces=[[],[]];
  for(let i=0;i<index.length;i+=3) {
    const triangle=i/3;
    const part=(jaw[triangle>>3]>>(triangle&7))&1;
    faces[part].push(index[i],index[i+1],index[i+2]);
  }
  const skull=bones.find(b=>b.id==='skull'), mandible=bones.find(b=>b.id==='mandible');
  const atlas=bones.find(b=>b.id==='c1_atlas');
  const incisor=bones.find(b=>b.id==='incisor_upper_i1');
  const rear=new T.Vector3(atlas.bbox[1][0]-.006,atlas.centroid[1],0);
  const axis=new T.Vector3(...incisor.centroid).sub(rear);
  const scanRear=new T.Vector3(-.278,.092,0);
  const baseline=new T.Vector3(.287,-.148,0).sub(scanRear);
  // Anchor at the condyles. Least-squares sagittal similarity from the
  // incisor and orbit offsets, with the incisor defining the longer baseline.
  const socket=new T.Vector3(-.057,.085,0).sub(scanRear);
  const orbit=new T.Vector3(skull.centroid[0],skull.centroid[1]+.033,0).sub(rear);
  const dot=baseline.dot(axis)+socket.dot(orbit);
  const cross=baseline.x*axis.y-baseline.y*axis.x+socket.x*orbit.y-socket.y*orbit.x;
  const scale=Math.hypot(dot,cross)/(baseline.lengthSq()+socket.lengthSq());
  const halfWidth=Math.max(skull.bbox[1][2],mandible.bbox[1][2]);
  g.computeBoundingBox();
  g.translate(...scanRear.negate().toArray()).scale(scale,scale,halfWidth/g.boundingBox.max.z)
    .rotateZ(Math.atan2(cross,dot))
    .translate(...rear.toArray());
  return faces.map(indices=>{
    const part=new T.BufferGeometry();
    for(const [key,attr] of Object.entries(g.attributes)) part.setAttribute(key,attr);
    part.setIndex(indices);
    part.boundingBox=new T.Box3();
    const v=new T.Vector3();
    for(const i of indices) part.boundingBox.expandByPoint(v.fromBufferAttribute(p,i));
    return part;
  });
}

// Periodic grain. RG encode surface slopes, B mineral stain, A pits.
export function grainMap() {
  const n=512, data=new Uint8Array(n*n*4), height=new Float32Array(n*n);
  const stain=new Float32Array(n*n);
  let seed=798;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let grid=4;grid<=n;grid*=2) {
    const field=Float32Array.from({length:grid*grid},()=>random()-.5);
    const at=(x,y)=>field[(y%grid)*grid+x%grid];
    for(let i=0;i<n*n;i++) {
      const x=i%n*grid/n,y=Math.floor(i/n)*grid/n,a=x|0,b=y|0;
      const f=T.MathUtils.lerp(T.MathUtils.lerp(at(a,b),at(a+1,b),x-a),
        T.MathUtils.lerp(at(a,b+1),at(a+1,b+1),x-a),y-b);
      stain[i]+=f*(grid<32?.64:.29);
      height[i]+=f*(grid<128?.56:.2);
    }
  }
  const id=(x,y)=>(y+n)%n*n+(x+n)%n;
  for(let i=0;i<4100;i++){
    const x=random()*n|0,y=random()*n|0,r=1+3*random()**4;
    for(let a=-4;a<=4;a++) for(let b=-4;b<=4;b++){
      const k=id(x+a,y+b),pit=Math.max(0,1-(a*a+b*b)/(r*r));
      height[k]-=.86*pit;
      data[k*4+3]=Math.max(data[k*4+3],255*pit);
    }
  }
  const byte=v=>T.MathUtils.clamp(128+v*126,0,255);
  for(let i=0;i<n*n;i++){
    const x=i%n,y=i/n|0;
    data[i*4]=byte(height[id(x-1,y)]-height[id(x+1,y)]);
    data[i*4+1]=byte(height[id(x,y-1)]-height[id(x,y+1)]);
    data[i*4+2]=byte(stain[i]);
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function boneMaterial(mesh, ao, grain, photo, plane) {
  const g=mesh.geometry;
  const hash=[...mesh.name].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
  const tint=new T.Color(0xc4ae90).lerp(new T.Color(0xd1ccc4),hash/4294967296);
  const mat=new T.MeshStandardMaterial({color:photo?0xffeed9:tint, map:photo,
    roughness:.76,side:T.DoubleSide});
  if(!photo) {
    const p=g.attributes.position, n=g.attributes.normal;
    const attr=new T.BufferAttribute(new Float32Array(p.count*3),3);
    g.computeBoundingBox();
    const size=g.boundingBox.getSize(new T.Vector3());
    const long=size.y>.16 && /femur|tibia|humerus|radius|metacarpal|metatarsal/.test(mesh.name);
    for(let i=0;i<p.count;i++){
      const y=(p.getY(i)-g.boundingBox.min.y)/size.y;
      const end=long?T.MathUtils.smoothstep(Math.abs(y-.5),.21,.44):.35;
      attr.setXYZ(i,ao?ao[i]/255:0,end,end*T.MathUtils.smoothstep(Math.abs(n.getY(i)),.64,.96));
    }
    g.setAttribute('tissue',attr);
  }
  // halved: nothing is drawn to the right of this. porous: 0 for teeth and horn.
  mat.userData.halved={value:9}; mat.userData.porous={value:1};
  mat.customProgramCacheKey=()=>photo?'scan':'cortex';
  mat.onBeforeCompile=s=>{
    s.uniforms.cut=plane;
    s.uniforms.halved=mat.userData.halved; s.uniforms.porous=mat.userData.porous;
    s.uniforms.grain={value:grain};
    const varying='varying float axial,across;\n'+(photo?'':'varying vec3 vBone,vN,vT; varying mat3 basis;\n');
    s.vertexShader=varying+(photo?'':'attribute vec3 tissue;\n')+s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       axial=(modelMatrix*vec4(position,1.)).x; across=(modelMatrix*vec4(position,1.)).z;
       ${photo?'':'basis=mat3(modelViewMatrix); vBone=position; vN=normal; vT=tissue;'}`);
    s.fragmentShader=varying+'uniform float cut,halved,porous; uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif(axial<cut || across>halved) discard;');
    if(photo) {
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb*=1.46;`);
      return;
    }
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      vec3 w=pow(abs(normalize(vN)),vec3(5.));
      w/=dot(w,vec3(1.));
      vec3 p=vBone*8.;
      vec4 a=texture2D(grain,p.zy), b=texture2D(grain,p.xz), c=texture2D(grain,p.xy);
      vec4 grainTex=w.x*a+w.y*b+w.z*c;
      float pores=porous*grainTex.a*(.55+vT.y*1.2)*(1.-vT.z*.85);
      float stain=(grainTex.b-.5)*(.35+.65*porous);
      diffuseColor.rgb*=vec3(1.,.97,.93)+stain*vec3(.49,.61,.76)-min(.84,pores*.43);
      diffuseColor.rgb*=1.-vec3(.76,.84,.9)*vT.x;
      diffuseColor.rgb*=1.-vec3(.06,.12,.19)*(vT.y-vT.z);
      if(halved<1. && !gl_FrontFacing) diffuseColor.rgb*=vec3(.42,.36,.32);      // the inside of a cut bone
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(.76+.22*stain+.14*pores-.32*vT.z,.38,.94);
    `).replace('#include <normal_fragment_maps>',`
      vec3 slope=w.x*vec3(0.,a.g-.5,a.r-.5)+w.y*vec3(b.r-.5,0.,b.g-.5)+w.z*vec3(c.rg-.5,0.);
      normal=normalize(normal+basis*slope*(.76+vT.y-.99*vT.z)*(.2+.8*porous)*faceDirection);
    `);
  };
  return mat;
}
