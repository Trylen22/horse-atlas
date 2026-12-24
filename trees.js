// The valley's trees. Six shapes (three conifers, then round oak, maple, birch), each modelled once at
// height 1: a trunk with limbs, and a crown of small leaf cards whose normals follow the crown, so the whole
// tree takes the light as one soft mass. Near trees are instances of the models. Far ones are pictures of the
// same models, taken once at the start, so nothing changes shape as you ride up to it.
import * as T from 'three';

export const KINDS=3, WIDE={pine:.62,broad:1.02};      // pictures per sheet; picture width over tree height
export const NEAR=[66,88];                             // metres: models fade out, pictures fade in
const {PI,sin,cos,sqrt,abs,max,min}=Math, TAU=2*PI;

export const kindOf=(x,z,needle)=>{
  const n=abs(sin(x*12.9898+z*78.233)*43758.5453)%1;
  return needle ? n<.45?0:n<.8?1:2 : n<.5?0:n<.78?1:2;
};
// Fading by coverage: lens.js samples each pixel four times, and `veil` says how many of the four a half-faded leaf
// keeps, with a little noise between the steps. For materials with alphaToCoverage; it reads as glass, not as a mesh.
export const veil=`float veil(float a){return a>.995?1.:clamp(a+.10*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5),0.,1.);}\n`;
export const barkOf=(needle,kind)=>!needle && kind===2 ? 0xd9d3c4 : needle ? 0x5b4231 : 0x5f4a38;

// ---------- drawn once: a tuft of leaves, and a conifer's bough ----------
function sheet(w,h,draw) {
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
  const g=cv.getContext('2d'); g.lineCap='round'; draw(g);
  // Bleed colour under the transparent edge, so mipmaps don't darken the outline.
  const im=g.getImageData(0,0,w,h),d=im.data; for(let i=0;i<d.length;i+=4)if(d[i+3]<8)d[i]=d[i+1]=d[i+2]=150; g.putImageData(im,0,0);
  const t=new T.CanvasTexture(cv); t.anisotropy=4; return t;
}
const grey=v=>`rgb(${v|0},${v|0},${v|0})`;
function tuft(r) {         // short leafy twigs lying every way, none from the middle, or each card would read as a star
  return sheet(512,512,g=>{
    const n=74;
    for(let i=0;i<n;i++) {
      const k=i/n,a0=i*2.39996,d=200*sqrt(r())*(1-.25*k),x=256+d*cos(a0),y=256+d*sin(a0),dir=a0+(r()-.5)*2.6,len=60+34*r(),bend=(r()-.5)*1.2;
      const X=u=>x+cos(dir+bend*u)*len*(u-.5),Y=u=>y+sin(dir+bend*u)*len*(u-.5),low=96+92*k;
      g.strokeStyle=grey(low*.55);g.lineWidth=2.5;g.beginPath();g.moveTo(X(0),Y(0));for(let u=.2;u<=1;u+=.2)g.lineTo(X(u),Y(u));g.stroke();
      for(let j=0;j<9;j++) {
        const u=.08+j*.115,q=j===8?0:j%2?1:-1,l=(27+13*r())*(1.05-.25*u),v=low+30*u+30*(r()-.5)-22*(y/512);
        g.save();g.translate(X(u),Y(u));g.rotate(dir+bend*u+q*(.65+.5*r()));g.fillStyle=grey(v);
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.42,-l*.52,l*1.1,0);g.quadraticCurveTo(l*.42,l*.52,0,0);g.fill();
        g.fillStyle=grey(v*1.12);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.42,-l*.52,l*1.1,0);g.fill();g.restore();      // one half catches more light
      }
    }
  });
}
function bough(r) {        // the stem runs along the bottom edge from left (trunk) to right (tip)
  return sheet(256,128,g=>{
    for(let i=0;i<330;i++) {
      const k=i/330,u=r(),x=6+236*u,reach=(112*(1-u)**.62+10)*(.55+.45*r())*(1-.45*k),lean=.55+.5*u;
      g.strokeStyle=grey(92+118*k+34*r()); g.lineWidth=5.5-2*k;
      g.beginPath(); g.moveTo(x,126); g.quadraticCurveTo(x+reach*lean*.25,126-reach*.6,x+reach*lean*.75,126-reach); g.stroke();
    }
  });
}

// ---------- the models ----------
class Mesh {
  constructor(){this.p=[];this.n=[];this.u=[];this.s=[];this.i=[];}
  quad(a,b,c,d,n,s,uv=[0,0,1,0,1,1,0,1]) {              // four corners; one normal and shade each, or shared
    const k=this.p.length/3;
    [a,b,c,d].forEach((v,j)=>{this.p.push(...v);this.n.push(...(Array.isArray(n[0])?n[j]:n));this.s.push(Array.isArray(s)?s[j]:s);});
    this.u.push(...uv); this.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  geometry() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2)); g.setAttribute('shade',new T.Float32BufferAttribute(this.s,1));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const unit=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];

function limb(m,a,b,r0,r1,sides=7) {
  const d=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]),e=unit(...cross(d,abs(d[1])>.9?[1,0,0]:[0,1,0])),f=cross(d,e);
  for(let i=0;i<sides;i++) {
    const n=j=>{const t=TAU*j/sides;return [0,1,2].map(q=>e[q]*cos(t)+f[q]*sin(t));},n0=n(i),n1=n(i+1);
    m.quad(add(a,n0,r0),add(a,n1,r0),add(b,n1,r1),add(b,n0,r1),[n0,n1,n1,n0],1);
  }
}
// A limb through several points, one ring at each joint, so there is no seam where it bends.
function branch(m,points,radii,sides) {
  let e=null,last=null;
  points.forEach((p,k)=>{
    const a=points[max(0,k-1)],b=points[min(points.length-1,k+1)],d=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const f=unit(...cross(d,e??(abs(d[0])>.8?[0,0,1]:[1,0,0])));e=unit(...cross(f,d));
    const ring=Array.from({length:sides+1},(_,i)=>{const t=TAU*i/sides,n=[0,1,2].map(q=>e[q]*cos(t)+f[q]*sin(t));return [add(p,n,radii[k]),n];});
    if(last)for(let i=0;i<sides;i++)m.quad(last[i][0],last[i+1][0],ring[i+1][0],ring[i][0],[last[i][1],last[i+1][1],ring[i+1][1],ring[i][1]],1);
    last=ring;
  });
}
function conifer(r,{skirt,full,rows,droop,ragged}) {
  const wood=new Mesh(),leaf=new Mesh();
  limb(wood,[0,-.03,0],[0,.06,0],.036,.025); limb(wood,[0,.06,0],[0,.62,0],.025,.012); limb(wood,[0,.62,0],[0,.95,0],.012,.003,5);
  for(let k=0;k<rows;k++) {
    const t=k/(rows-1),y=skirt+(.955-skirt)*t**.93,n=t>.8?4:t>.45?6:7,turn=k*2.4;
    const R=(full*(1-t)**.86+.016);
    for(let j=0;j<n;j++) {
      const a=turn+TAU*(j+.35*(r()-.5))/n,len=R*(1+ragged*(r()-.62)),drop=len*(droop*(1-t*.75)+.16*(r()-.5));
      if(ragged>.6 && r()<.12)continue;
      const o=[cos(a),0,-sin(a)],w=[sin(a),0,cos(a)],h=y+(r()-.5)*.018,from=[0,h+len*.1,0],tip=[o[0]*len,h-drop,o[2]*len];
      const wide=len*(.5+.1*r()),lip=wide*.62;           // each bough is a small roof: two cards from one ridge
      for(const q of [-1,1]) {
        const lo=add(from,w,q*wide),hi=add(tip,w,q*wide); lo[1]-=lip; hi[1]-=lip;
        const up=unit(o[0]*.75+w[0]*q*.4,.75,o[2]*.75+w[2]*q*.4),dn=unit(o[0]+w[0]*q*.6,.1,o[2]+w[2]*q*.6);
        const s=.62+.38*t;
        leaf.quad(from,tip,hi,lo,[up,up,dn,dn],[.42*s,1.12*s,.86*s,.34*s]);
      }
    }
  }
  for(let j=0;j<3;j++) {                                // the leader
    const a=j*PI/3;
    for(const q of [-1,1]){const w=[cos(a)*.034*q,-.012,sin(a)*.034*q];leaf.quad([0,.885,0],[0,1.02,0],add([0,1.02,0],w,1),add([0,.885,0],w,1),unit(w[0]*20,.7,w[2]*20),[.6,1.1,1.0,.6]);}
  }
  return {wood:wood.geometry(),leaf:leaf.geometry()};
}
function broadleaf(r,{blobs,centre,cards,size,trunk,thick,hang=0}) {
  const wood=new Mesh(),leaf=new Mesh(),bow=(r()-.5)*.05,sway=(r()-.5)*.05;
  // The trunk spreads into the ground, leans a little one way and back, and hands its girth over to the limbs.
  const stem=t=>[bow*sin(t*PI)+sway*t*.4,-.03+(trunk+.03)*t,sway*sin(t*PI*.8)],girth=t=>thick*(t<.1?2.3-9*t:t<.3?1.4-1.7*(t-.1):1.06-.5*(t-.3));
  const cuts=[0,.05,.12,.3,.55,.8,1];branch(wood,cuts.map(stem),cuts.map(girth),9);
  for(const [x,y,z,R] of blobs) {
    const L=Math.hypot(x,z); if(L<.03 && y<trunk+.1)continue;
    const t=L>.12?.72+.24*r():.97,from=stem(t),end=[x*.9,y-R*.1,z*.9],side=[(r()-.5)*.05,0,(r()-.5)*.05];
    const at=u=>[from[0]+(end[0]-from[0])*u**1.15+side[0]*sin(u*PI),from[1]+(end[1]-from[1])*u**.85,from[2]+(end[2]-from[2])*u**1.15+side[2]*sin(u*PI)];
    branch(wood,[0,.3,.65,1].map(at),[.62,.40,.25,.08].map(k=>k*thick),6);
    for(const q of [-1,1]){const f=at(.55),d=unit(-z*q+x*.8,.09,x*q+z*.8);limb(wood,f,add(f,d,R*.85),thick*.2,thick*.05,4);}
  }
  const lowest=min(...blobs.map(b=>b[1]-b[3])),highest=max(...blobs.map(b=>b[1]+b[3]));
  blobs.forEach(([cx,cy,cz,R],b)=>{
    const count=Math.round(cards*(R/.17)**2);
    for(let i=0;i<count;i++) {
      const v=1-2*(i+.5)/count,q=sqrt(1-v*v),a=i*2.39996+b,dir=[q*cos(a),v,q*sin(a)],out=.8+.24*r();
      const p=[cx+dir[0]*R*out,cy+dir[1]*R*out*.88,cz+dir[2]*R*out];
      if(blobs.some(([x,y,z,s],o)=>o!==b && Math.hypot(p[0]-x,(p[1]-y)/.88,p[2]-z)<s*.72))continue;   // buried
      const n=unit(dir[0]+(p[0]-centre[0])*2.2,dir[1]+(p[1]-centre[1])*2.2+.12,dir[2]+(p[2]-centre[2])*2.2);
      const face=unit(dir[0]+(r()-.5)*1.1,dir[1]*.8+(r()-.5)*1.1,dir[2]+(r()-.5)*1.1),roll=r()*TAU;
      const e=unit(...cross(face,abs(face[1])>.9?[1,0,0]:[0,1,0])),f=cross(face,e),s=size*(.8+.45*r());
      const A=[0,1,2].map(k=>(e[k]*cos(roll)+f[k]*sin(roll))*s),B=[0,1,2].map(k=>(f[k]*cos(roll)-e[k]*sin(roll))*s*(1+hang));
      const lift=(p[1]-lowest)/(highest-lowest),deep=min(1,Math.hypot(p[0]-centre[0],p[2]-centre[2])/.27),tone=(.40+.40*lift+.34*dir[1]+.20*deep)*(.88+.24*r());
      const at=(x,y)=>[p[0]+A[0]*x+B[0]*y,p[1]+A[1]*x+B[1]*y,p[2]+A[2]*x+B[2]*y];
      leaf.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1),n,max(.26,tone));
    }
  });
  return {wood:wood.geometry(),leaf:leaf.geometry()};
}
function ring(r,n,rad,y,R,wob) {
  const from=r()*TAU; return Array.from({length:n},(_,i)=>{const a=from+TAU*(i+.4*(r()-.5))/n;return [rad*cos(a)*(1+wob*(r()-.5)),y+wob*.12*(r()-.5),rad*sin(a)*(1+wob*(r()-.5)),R*(1+.35*(r()-.5))];});
}

// uniforms: {clock,focus,rake,lightAt,lit,dim} shared with scenery.js; clearView: its GLSL for seeing the rider through stems
export function makeTrees(random,uniforms,clearView) {
  const r=random(4127),shared={...uniforms,near:{value:0}};
  const pines=[
    conifer(r,{skirt:.25,full:.235,rows:16,droop:.42,ragged:.35}),
    conifer(r,{skirt:.31,full:.175,rows:17,droop:.62,ragged:.3}),
    conifer(r,{skirt:.36,full:.25,rows:12,droop:.24,ragged:.8})];
  const broads=[
    broadleaf(r,{centre:[0,.62,0],cards:40,size:.082,trunk:.36,thick:.03,blobs:[[0,.79,0,.18],...ring(r,5,.2,.68,.17,.5),...ring(r,6,.285,.54,.145,.4),[0,.6,0,.2]]}),
    broadleaf(r,{centre:[0,.6,0],cards:42,size:.075,trunk:.33,thick:.026,blobs:[[0,.87,0,.12],...ring(r,4,.12,.75,.145,.5),...ring(r,5,.2,.58,.15,.5),...ring(r,5,.2,.43,.12,.5),[0,.6,0,.19]]}),
    broadleaf(r,{centre:[0,.62,0],cards:46,size:.058,trunk:.6,thick:.0165,hang:.35,blobs:[[.01,.9,0,.09],...ring(r,3,.085,.78,.11,.6),...ring(r,4,.14,.63,.115,.7),...ring(r,4,.15,.47,.1,.8)]})];
  const maps={pine:bough(random(77)),broad:tuft(random(78))};

  const light=`uniform float rake;uniform vec3 lightAt,lit,dim;varying vec3 crownLight;
    vec3 leafLight(vec3 n,vec3 away){
      float s=smoothstep(-.5,.9,dot(n,lightAt)),through=max(0.,dot(away,lightAt)); through*=through*through;
      return mix(mix(vec3(.56,.69,.77),vec3(1.42,1.34,1.04),s),mix(dim,lit,s),rake)*(1.+through*vec3(.85,.80,.25));
    }\n`;
  // Across one crown: the hollows go cool and deep, the outer leaves warm.
  const depth=v=>`mix(vec3(.80,.98,1.10),vec3(1.10,1.03,.82),smoothstep(.25,.95,${v}))`;
  const dither='fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))';
  const air=`float air=1.-exp(-.00138*max(0.,vFogDepth-48.));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.71,.82,.91),air);`;
  function model(map,key) {
    const mat=new T.MeshBasicMaterial({map,alphaTest:.46,side:T.DoubleSide,alphaToCoverage:true}); mat.shadowSide=T.DoubleSide;
    mat.customProgramCacheKey=()=>'tree model';
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,shared);
      sh.vertexShader='uniform vec2 focus;uniform float clock;attribute float shade;varying float alphaLOD,tone,seen;'+light+clearView+sh.vertexShader.replace('#include <project_vertex>',`
        vec3 root=instanceMatrix[3].xyz; float h=length(instanceMatrix[1].xyz);
        alphaLOD=(1.-smoothstep(${NEAR[0]}.,${NEAR[1]}.,distance(cameraPosition.xz,root.xz)));
        if(alphaLOD<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec4 at=instanceMatrix*vec4(transformed,1.);
        float bend=position.y*position.y;
        at.x+=.16*bend*sin(clock*.9+root.x*.11+root.z*.07)+.045*sin(clock*2.6+dot(at.xyz,vec3(.9,1.3,1.1)));
        at.y+=.03*sin(clock*2.1+dot(at.xyz,vec3(1.2,.7,.9)));
        // Only the boughs actually in the way of the rider thin out, and any that would brush the lens.
        float clear=max(clearView(at.xz,1.5),smoothstep(2.,5.,at.y-cameraPosition.y));
        seen=min(clear,smoothstep(2.,5.5,distance(at.xyz,cameraPosition)));
        vec4 mvPosition=viewMatrix*at; gl_Position=projectionMatrix*mvPosition;
        tone=shade; crownLight=leafLight(normalize(mat3(instanceMatrix)*normal),normalize(at.xyz-cameraPosition));`);
      sh.fragmentShader='varying float alphaLOD,tone,seen;varying vec3 crownLight;\n'+veil+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=crownLight*tone*${depth('sampledDiffuseColor.g*tone')};`).replace('#include <alphatest_fragment>',`
        if(alphaLOD<${dither})discard;
        #include <alphatest_fragment>
        diffuseColor.a*=veil(seen); if(diffuseColor.a<.02)discard;`).replace('#include <fog_fragment>',air);
    };
    return mat;
  }
  // The picture holds shade in red and leaf-or-wood in green, so each tree keeps its own leaf colour.
  function picture(name) {
    const wide=WIDE[name],needle=name==='pine';
    const mat=new T.MeshBasicMaterial({map:new T.Texture(),alphaTest:.36,side:T.DoubleSide,vertexColors:true,alphaToCoverage:true});
    mat.customProgramCacheKey=()=>'tree picture '+name;
    const bark=[0,1,2].map(k=>new T.Color(barkOf(needle,k)).multiplyScalar(1.5));
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,shared,{bark:{value:bark}});
      sh.vertexShader='uniform vec2 focus;uniform float near;uniform vec3 bark[3];attribute vec4 tree;attribute float kind;varying float alphaLOD;varying vec3 wood;'+light+clearView+sh.vertexShader.replace('#include <project_vertex>',`
        vec3 root=tree.xyz; float h=tree.w,range=distance(cameraPosition.xz,root.xz);
        // The exact other half of the model's dither, once the models around the rider are built.
        alphaLOD=mix(1.,smoothstep(${NEAR[0]}.,${NEAR[1]}.,range),near);
        if(alphaLOD<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vMapUv=vec2((kind+.5+(fract(root.x*7.3)<.5?1.:-1.)*position.x)/${KINDS}.,position.y);
        // Sink the foot into the coarse survey without moving the crown.
        float skirt=smoothstep(120.,380.,range)*(1.-position.y)*2.4;
        vec4 mvPosition=modelViewMatrix*vec4(root+vec3(0.,position.y*h*1.03-skirt,0.),1.);
        mvPosition.x+=position.x*h*${wide.toFixed(3)};
        gl_Position=projectionMatrix*mvPosition;
        vec3 view=normalize(vec3(cameraPosition.x-root.x,0.,cameraPosition.z-root.z));
        vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        crownLight=leafLight(normalize(side*position.x*2.+vec3(0.,(position.y-.45)*1.3,0.)+view*.35),-view);
        wood=bark[int(kind)];`);
      sh.fragmentShader='varying float alphaLOD;varying vec3 crownLight,wood;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        vec4 pic=texture2D(map,vMapUv); diffuseColor.a*=pic.a;`).replace('#include <color_fragment>',`
        diffuseColor.rgb*=pic.r*crownLight*mix(wood,vColor.rgb*${depth('pic.r')},smoothstep(.25,.75,pic.g));`).replace('#include <alphatest_fragment>',`
        if(1.-alphaLOD>=${dither})discard;
        #include <alphatest_fragment>`).replace('#include <fog_fragment>',air);
    };
    return mat;
  }
  const mats={pine:model(maps.pine),broad:model(maps.broad),farPine:picture('pine'),farBroad:picture('broad')};

  let taken=false;
  function photograph(renderer) {
    if(taken)return; taken=true;
    const old={target:renderer.getRenderTarget(),clear:renderer.getClearColor(new T.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};
    renderer.shadowMap.autoUpdate=false; renderer.autoClear=true; renderer.setClearColor(new T.Color(.5,1,0),0);
    const shot=(map,leaf)=>new T.ShaderMaterial({uniforms:{map:{value:map}},side:T.DoubleSide,
      vertexShader:`attribute float shade; varying vec2 q; varying float s; void main(){q=uv; s=${leaf?'shade':'.55+.35*normal.x'}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:leaf?`uniform sampler2D map; varying vec2 q; varying float s; void main(){vec4 c=texture2D(map,q); if(c.a<.46)discard; gl_FragColor=vec4(min(1.,c.r*s),1.,0.,1.);}`
        :`varying float s; void main(){gl_FragColor=vec4(s,0.,0.,1.);}`});
    for(const [name,set] of [['pine',pines],['broad',broads]]) {
      const wide=WIDE[name],tall=768,rt=new T.WebGLRenderTarget(Math.round(tall*wide)*KINDS,tall,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:4,samples:4});
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-wide/2,wide*(KINDS-.5),1.03,0,-5,5);
      const leafy=shot(maps[name],true),woody=shot(maps[name],false);
      set.forEach((m,k)=>{for(const [g,mat] of [[m.wood,woody],[m.leaf,leafy]]){const o=new T.Mesh(g,mat);o.position.x=k*wide;scene.add(o);}});
      renderer.setRenderTarget(rt); renderer.render(scene,cam);
      mats[name==='pine'?'farPine':'farBroad'].map=rt.texture; leafy.dispose(); woody.dispose();
    }
    renderer.setRenderTarget(old.target); renderer.setClearColor(old.clear,old.alpha); renderer.autoClear=old.auto; renderer.shadowMap.autoUpdate=old.shadow;
  }
  return {pines,broads,mats,photograph,near:shared.near};
}
