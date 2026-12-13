import * as T from 'three';

const M=T.Matrix4, V=T.Vector3;
const shift=(x,y,z=0)=>new M().makeTranslation(x,y,z);
const scale=(x,y=x,z=x)=>new M().makeScale(x,y,z);
const rotate=a=>new M().makeRotationZ(a);

// Map endpoints exactly while preserving the transverse section of a long bone.
function segment(a,b,c,d,width) {
  const from=b.clone().sub(a), to=d.clone().sub(c);
  const align=v=>new M().makeRotationFromQuaternion(
    new T.Quaternion().setFromUnitVectors(new V(0,-1,0),v.clone().normalize()));
  return shift(...c.toArray()).multiply(align(to))
    .multiply(scale(width,to.length()/from.length(),width))
    .multiply(align(from).invert()).multiply(shift(-a.x,-a.y,-a.z));
}

// Transform from SA metres to a procedural joint's rest frame, once.
function bind(A,meshes) {
  const byName=Object.fromEntries(meshes.map(m=>[m.name,m]));
  function attach(m,joint,registration) {
    const [x,y,z]=A.REST[joint];
    m.binding={joint,offset:shift(-x,-y,-z).multiply(registration)};
  }
  const trunk=shift(.247,.258).multiply(scale(.866,.787,.91));
  const skull=shift(1.125,1.884).multiply(rotate(.058)).multiply(scale(.923,.87,.74))
    .multiply(shift(-.976,-1.708));
  for(const m of meshes) {
    const id=m.name, [x,y]=m.bone.centroid;
    if(m.bone.region==='skull') attach(m,'head',skull);
    else if(/^c\d/.test(id)) {
      const i=Number(id[1])-1;
      const [tx,ty]=[[1.075,1.85],[.991,1.775],[.906,1.69],[.823,1.604],
        [.749,1.516],[.68,1.422],[.62,1.34]][i];
      attach(m,['neck3','neck3','neck3','neck2','neck2','neck1','neck1'][i],
        shift(tx,ty).multiply(rotate(.19)).multiply(scale(.97,.85,.78)).multiply(shift(-x,-y)));
    } else if(id.startsWith('cd')) {
      const t=(Number(id.slice(2))-1)/14;
      attach(m,t<.32?'tail0':t<.7?'tail1':'tail2',
        shift(-.87-.15*(1-(1-t)**3),1.46-.51*t).multiply(rotate(.61)).multiply(scale(.88)).multiply(shift(-x,-y)));
    } else if(id==='sacrum') {
      attach(m,'hips',shift(-.56,1.425).multiply(scale(1.28,.92,.91)).multiply(shift(.78,-1.45)));
    } else if(id.startsWith('os_coxae')) {
      attach(m,'hips',shift(-.66,1.27).multiply(scale(.92,.98,.91)).multiply(shift(1.014,-1.28)));
    } else if(/^(rib_|t\d|l\d)/.test(id)) {
      const vertebra=id.startsWith('rib')?byName['t'+id.slice(-2)]:m;
      const u=vertebra.bone.centroid[0];
      const spine=shift(Math.min(0,u+.35)*.31,Math.max(0,-u-.3)*.06).multiply(trunk);
      attach(m,u>.14?'chest':u>-.34?'ribs':u>-.68?'loin':'hips',spine);
    }
  }
  for(const s of [-1,1]) {
    const side=s<0?'L':'R';
    const point=(x,y,z)=>new V(x,y,s*z);
    const rest=n=>new V(...A.REST[n+side]);
    function link(names,joint,a,b,c,d,width=1) {
      const transform=segment(a,b,c,d,width);
      for(const name of names.split(' ')) attach(byName[name+'_'+side.toLowerCase()],joint+side,transform);
    }
    const shoulder=point(.421,1.15,.157), elbow=point(.288,.908,.18);
    const hip=point(-1.014,1.28,.15), stifle=point(-.824,.894,.16);
    link('scapula','scap',point(.23,1.41,.102),shoulder,rest('scap'),rest('hum'),.85);
    link('humerus','hum',shoulder,elbow,rest('hum'),rest('rad'),.86);
    link('femur patella','fem',hip,stifle,rest('fem'),rest('tib'),.9);
    for(const front of [true,false]) {
      const prefix=front?'':'h', part=front?'fore':'hind';
      const x=front?.32:-1.024;
      const wrist=point(x,front?.46:.48,.155), fetlock=point(x,.154,.154);
      const foot=point(x+.051,.055,.154);
      const can=prefix+'can',pas=prefix+'pas',hoof=prefix+'hoof';
      if(front) link('radius_ulna','rad',elbow,wrist,rest('rad'),rest(can),.85);
      else link('tibia','tib',stifle,wrist,rest('tib'),rest(can),.89);
      link(front?'carpal_radial carpal_intermediate carpal_ulnar carpal_2 carpal_3 carpal_4 metacarpal_3':
        'talus calcaneus tarsal_central tarsal_3 tarsal_4 metatarsal_3',can,wrist,fetlock,rest(can),rest(pas),.9);
      link('phalanx_prox_'+part+' phalanx_mid_'+part,pas,fetlock,foot,rest(pas),rest(hoof),.94);
      link('phalanx_dist_'+part,hoof,foot,point(x+.082,.01,.154),
        rest(hoof),rest(hoof).add(new V(.038,-.055,0)));
    }
  }
}

export function createScan(A,meshes,plane) {
  bind(A,meshes);
  const shell=new T.Group(), opacity={value:1};
  function surface(vertexColors,hair=false) {
    const mat=new T.MeshStandardMaterial({vertexColors, color:vertexColors?0xffffff:0x392d29,
      roughness:.61, transparent:true,depthWrite:true});
    mat.customProgramCacheKey=()=>hair?"strand":"shell";
    mat.onBeforeCompile=shader=>{
      shader.uniforms.cut=plane;
      shader.uniforms.shellAlpha=opacity;
      shader.vertexShader='varying float axial;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        axial=(modelMatrix*vec4(transformed,1.)).x;
        #include <project_vertex>`);
      shader.fragmentShader='varying float axial; uniform float cut,shellAlpha;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          float d=axial-cut;
          ${hair?'if(d>0.) discard;':''}
          float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.2);
          float pulse=exp(-abs(d)*64.);
          float revealed=smoothstep(-.006,.006,d);
          outgoingLight=mix(outgoingLight,vec3(.09,.46,.48)+edge*vec3(.36,.63,.63),revealed);
          outgoingLight+=pulse*vec3(.52,2.,1.75);
          diffuseColor.a=mix(1.,min(1.,.065+.59*edge+pulse),revealed)*shellAlpha;
          #include <opaque_fragment>`);
    };
    return mat;
  }
  // Copy only the joint matrices. The game retains its scene, skin and materials.
  const coat=new T.SkinnedMesh(A.mesh.geometry,surface(true));
  const joints=A.skel.bones.map(()=>new T.Bone());
  coat.bind(new T.Skeleton(joints,A.skel.boneInverses),A.mesh.bindMatrix);
  coat.frustumCulled=false;
  shell.add(coat);
  const hoofMat=surface(false);
  const hairMat=surface(true,true);
  for(const child of A.group.children) {
    if(child.skeleton!==A.skel || !child.geometry.attributes.hair) continue;
    const strands=new T.SkinnedMesh(child.geometry,hairMat);
    strands.bind(coat.skeleton,child.bindMatrix);
    strands.frustumCulled=false;
    shell.add(strands);
  }
  const rigid=[...A.hoofMeshes,...A.eyeMeshes];
  for(const ear of [A.B.earL,A.B.earR]) ear.traverse(m=>{
    if(m.isMesh && m.material===A.coatMat) rigid.push(m);
  });
  const accessories=rigid.map(m=>{
    const foot=new T.Mesh(m.geometry,m.geometry.attributes.color?coat.material:hoofMat);
    foot.matrixAutoUpdate=false;
    shell.add(foot);
    return foot;
  });
  const inverse=new M(), identity=new M(), temp=new M();
  return {
    shell, animal:A,
    pose(weight) {
      A.group.updateMatrixWorld(true);
      inverse.copy(A.group.matrixWorld).invert();
      joints.forEach((b,i)=>b.matrixWorld.multiplyMatrices(inverse,A.skel.bones[i].matrixWorld));
      accessories.forEach((m,i)=>m.matrix.multiplyMatrices(inverse,rigid[i].matrixWorld));
      opacity.value=weight;
      shell.visible=weight>0;
      for(const m of meshes) {
        m.matrixAutoUpdate=false;
        const {joint,offset}=m.binding;
        temp.multiplyMatrices(inverse,A.B[joint].matrixWorld).multiply(offset);
        for(let i=0;i<16;i++) m.matrix.elements[i]=T.MathUtils.lerp(identity.elements[i],temp.elements[i],weight);
        m.matrixWorldNeedsUpdate=true;
      }
    },
    dispose() {
      shell.removeFromParent();
      coat.skeleton.dispose();
      coat.material.dispose();
      hoofMat.dispose();
      hairMat.dispose();
    }
  };
}
