import * as T from 'three';
import {wear,ground,bank,forest,meadow,noise,ramp,trailDistance,gorge} from './valley.js';
import {wetness,rings,puddles} from './weather.js';
import {frost,white} from './snow.js';

// Fixed 96 m cells, power-of-two sample spacing. Keep a single, indexed 16 m
// survey behind them. Only its replaced cells need holes, never a second terrain
// surface sticking through the stream bed. Skirts close unmatched edge samples.
export const SIZE=96;
const stride=256, key=(i,j)=>i+j*stride;
function* geometry(x,z,step,n,skirt=true) {
  const count=(n+1)**2+(skirt?4*(n+1):0);
  const pos=new Float32Array(count*3),uv=new Float32Array(count*2),color=new Float32Array(count*3),wooded=new Float32Array(count);
  const indices=[];
  for(let i=0,k=0;i<=n;i++) for(let j=0;j<=n;j++,k++) {
    const a=x+j*step,b=z+i*step,y=ground(a,b);
    if(skirt && k%1024===1023)yield;
    pos[k*3]=a;pos[k*3+1]=y;pos[k*3+2]=b;
    uv[k*2]=a/14;uv[k*2+1]=-b/14;
    const trail=step>4?0:Math.max(0,1-Math.min(wear(a,b),trailDistance(a,b))/5);
    const soil=ramp(6,-1,bank(a,b));
    const woods=forest(a,b),gold=meadow(a,b);
    wooded[k]=woods;
    const tint=ramp(0,53,Math.max(Math.abs(a)-53,Math.abs(b)-37));
    color[3*k]=trail; color[3*k+1]=soil;
    color[3*k+2]=tint*(.52+gold*.4-woods*.49+.18*(noise(a,b,24)-.5));
    if(i<n && j<n) indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute('wooded',new T.BufferAttribute(wooded,1));
  g.setIndex(indices); g.computeVertexNormals();
  if(skirt) {
    const normal=g.attributes.normal.array;
    let k=(n+1)**2;
    for(const [base,d] of [[0,1],[n,n+1],[(n+1)**2-1,-1],[n*(n+1),-n-1]]) {
      for(let i=0;i<=n;i++,k++) {
        const v=base+i*d;
        for(const a of [pos,color,normal]) a.copyWithin(3*k,3*v,3*v+3);
        uv.copyWithin(2*k,2*v,2*v+2);wooded[k]=wooded[v];
        pos[3*k+1]-=step*5;
        if(i<n) indices.push(v,v+d,k,k,v+d,k+1);
      }
    }
    g.setIndex(indices);
  }
  // Project onto successively coarser triangles in the same diagonal
  // convention as the index buffer. No more calls to the height function.
  const levels=new Float32Array(count*4);
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++) {
    const k=i*(n+1)+j;
    for(let l=0;l<4;l++) {
      const q=(2<<l)/step;
      if(q<=1){levels[k*4+l]=pos[k*3+1];continue;}
      const u=j%q,v=i%q;
      let base=k-u-v*(n+1),d=q;
      let a=u/q,b=v/q;
      if(a+b>1){base+=q*(n+2);d=-d;a=1-a;b=1-b;}
      let y=(1-a-b)*pos[3*base+1];
      if(a)y+=a*pos[3*(base+d)+1];
      if(b)y+=b*pos[3*(base+d*(n+1))+1];
      levels[k*4+l]=y;
    }
  }
  if(skirt) {
    let k=(n+1)**2;
    for(const [base,d] of [[0,1],[n,n+1],[(n+1)**2-1,-1],[n*(n+1),-n-1]])
      for(let i=0;i<=n;i++,k++)for(let l=0;l<4;l++)
        levels[k*4+l]=levels[(base+i*d)*4+l]-step*5;
  }
  g.setAttribute('levels',new T.BufferAttribute(levels,4));
  return g;
}

// The grass and the soil share path wear and tree shade. A local floating point
// survey covers all 49 grass cells. Snap in 8 m steps, not every frame.
export function survey() {
  const size=73, data=new Float32Array(size*size*4);
  const texture=new T.DataTexture(data,size,size,T.RGBAFormat,T.FloatType);
  const origin=new T.Vector2(Infinity,Infinity),center=new T.Vector2();
  const previous=new Float32Array(data.length);
  function refresh(x,z) {
    const a=Math.round(x/8)*8-36,b=Math.round(z/8)*8-36;
    center.set(x,z);
    if(origin.x===a && origin.y===b)return;
    const dx=a-origin.x,dz=b-origin.y;
    previous.set(data);
    origin.set(a,b);
    for(let i=0,k=0;i<size;i++)for(let j=0;j<size;j++,k+=4) {
      if(i+dz>=0 && i+dz<size && j+dx>=0 && j+dx<size) {
        const old=k+(dz*size+dx)*4;
        for(let c=0;c<4;c++) data[k+c]=previous[old+c];
        continue;
      }
      const u=a+j,v=b+i;
      data[k]=ground(u,v);
      data[k+1]=Math.min(wear(u,v),trailDistance(u,v));
      data[k+2]=ramp(0,2,bank(u,v))*(v<-2031 && v>-2190 && Math.abs(u-485)<13?0:1);
      data[k+3]=forest(u,v);
    }
    texture.needsUpdate=true;
  }
  return {texture,origin,center,refresh};
}

export function terrain(scene,material) {
  const n=240, far=geometry(-1920,-3072,16,n,false).next().value;
  const atlas=new T.Mesh(far,material);atlas.layers.enable(2);
  scene.add(atlas);
  const live=new Map();
  const index=far.index, original=index.array.slice();
  function cover(i,j,hide) {
    const col=(i+20)*6,row=(j+32)*6;
    if(col<0||row<0||col>=n||row>=n)return;
    for(let v=row;v<row+6;v++) {
      const k=6*(v*n+col);
      if(hide) index.array.fill(0,k,k+36);
      else index.array.set(original.subarray(k,k+36),k);
      index.addUpdateRange(k,36);
    }
    index.needsUpdate=true;
  }
  let lastX=Infinity,lastZ=Infinity,queue=[];
  function update(x,z) {
    const jump=Math.hypot(x-lastX,z-lastZ)>90;
    if(jump || Math.hypot(x-lastX,z-lastZ)>9) {
      lastX=x;lastZ=z; queue=[];
      for(const [id,m] of live) {
        const {i,j}=m.userData;
        if(Math.hypot(i*SIZE+48-x,j*SIZE+48-z)>479) {
          cover(i,j,false); scene.remove(m);m.geometry.dispose();live.delete(id);
        }
      }
      for(let i=Math.floor(x/SIZE)-5;i<=Math.floor(x/SIZE)+5;i++)
        for(let j=Math.floor(z/SIZE)-5;j<=Math.floor(z/SIZE)+5;j++) {
          const dx=Math.abs(i*SIZE+48-x), dz=Math.abs(j*SIZE+48-z);
          if(Math.hypot(dx,dz)>460)continue;
          const d=Math.hypot(Math.max(0,dx-48),Math.max(0,dz-48));
          const step=d<55?1:d<144?2:d<245?4:8;
          if(live.get(key(i,j))?.userData.step!==step)queue.push({i,j,step,d});
        }
      queue.sort((a,b)=>a.d-b.d);
    }
    const until=performance.now()+(jump?20:2.4);
    while(queue.length && (queue[0].d<36||performance.now()<until)) {
      const item=queue[0],{i,j,step}=item,id=key(i,j);
      item.work??=geometry(i*SIZE,j*SIZE,step,SIZE/step);
      const {done,value:g}=item.work.next();
      if(!done) continue;
      queue.shift();
      let m=live.get(id);
      if(m) {m.geometry.dispose();m.geometry=g;}
      else {
        m=new T.Mesh(g,material);m.receiveShadow=true;
        scene.add(m);live.set(id,m);cover(i,j,true);
      }
      m.userData={i,j,step};
    }
  }
  return {update,live};
}

// Gusts rolling across the open ground. Blades lean and flash their pale sides as one passes, and the ground beyond the
// blades brightens with the same wave, so the wind is seen crossing the whole meadow. One clock with the water.
const breeze={value:0};
export const gust=`
  float gustCell(vec2 p){ vec3 v=fract(p.xyx*vec3(.1031,.103,.0973)); v+=dot(v,v.yzx+33.33); return fract((v.x+v.y)*v.z); }
  float gust(vec2 p){
    vec2 q=vec2(dot(p,vec2(.83,.56)),dot(p,vec2(-.56,.83)))*vec2(.085,.034)-vec2(.62,.05)*breeze;
    q.x+=.55*sin(q.y*2.1);
    vec2 a=floor(q),f=fract(q); f=f*f*(3.-2.*f);
    float n=mix(mix(gustCell(a),gustCell(a+vec2(1,0)),f.x),mix(gustCell(a+vec2(0,1)),gustCell(a+1.),f.x),f.y);
    return smoothstep(.42,.95,n);
  }
`;
// The forest floor. litter: where fallen needles lie bare and the grass thins out. dapple: spots of sun that have found a
// way down between the boughs, shifting as the crowns sway.
// `soft` is smooth noise with one random value per unit of p: one look at a small table, where working out four hashes a
// time took a third of the ground's cost.
export const table=(()=>{
  const d=new Uint8Array(128*128);let s=77;for(let i=0;i<d.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;d[i]=s>>>24;}
  const t=new T.DataTexture(d,128,128,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return {value:t};
})();
const floorOf=`
  uniform sampler2D table;
  float soft(vec2 p){ vec2 a=floor(p),f=fract(p); return textureLod(table,(a+f*f*(3.-2.*f)+.5)/128.,0.).r; }
  float litter(vec2 p){ return smoothstep(.40,.62,.62*soft(p*.21+7.)+.38*soft(p*.83)); }
  float dapple(vec2 p){ vec2 s=vec2(sin(breeze*.7+p.y*.13),cos(breeze*.55+p.x*.11))*.22;
    return smoothstep(.54,.70,.30*soft(p*.31+3.)+.42*soft(p*1.05+s)+.28*soft(p*2.5+s*2.1)); }
`;
export function surfaceShader(mat,shade) {
  const build=mat.onBeforeCompile;
  mat.onBeforeCompile=sh=>{
    build.call(mat,sh);
    sh.uniforms.breeze=breeze;sh.uniforms.table=table;Object.assign(sh.uniforms,wetness);sh.uniforms.frost=frost;
    sh.uniforms.shade={value:shade.texture};
    sh.uniforms.shadeOn=shade.enabled;
    sh.uniforms.shadeDepth=shade.strength;
    sh.uniforms.rake=shade.rake;
    sh.uniforms.localGrid={value:shade.grid.texture};
    sh.uniforms.rider={value:shade.grid.center};
    sh.uniforms.gridOrigin={value:shade.grid.origin};
    sh.vertexShader=`varying vec2 fieldXZ; varying float woods,upward;
      #ifdef USE_MAP
        attribute vec4 levels; attribute float wooded;
        uniform vec2 rider;
      #endif
      uniform sampler2D localGrid; uniform vec2 gridOrigin;
      uniform float breeze; uniform vec4 frost; ${gust}${floorOf}
    `+sh.vertexShader.replace('#include <project_vertex>',`
      #ifdef USE_INSTANCING
        fieldXZ=ipos.xz; upward=position.y;
        vec2 q=fieldXZ-gridOrigin;
        ivec2 cell=ivec2(floor(q));
        vec2 f=fract(q);
        if(f.x+f.y>1.){cell+=ivec2(1);f-=1.;}
        vec4 s=texelFetch(localGrid,cell,0);
        vec4 dx=texelFetch(localGrid,cell+ivec2(int(sign(f.x)),0),0);
        vec4 dz=texelFetch(localGrid,cell+ivec2(0,int(sign(f.y))),0);
        s+=abs(f.x)*(dx-s)+abs(f.y)*(dz-s);
        // Lean with the wind. The blade is turned and scaled by its instance, so the push is taken back into its own axes.
        float blow=gust(fieldXZ),up=position.y;
        vec3 push=vec3(.83,0.,.56)*(blow*up*up*.95*length(instanceMatrix[1].xyz));
        transformed.x+=dot(instanceMatrix[0].xyz,push)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
        transformed.z+=dot(instanceMatrix[2].xyz,push)/dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz);
        transformed.y*=1.-.24*blow;
        // Dark at the root, light at the tip, paler where it lies over.
        vColor.rgb*=mix(.62,1.16,up)*(1.+.42*blow*up);
        woods=s.a;
        transformed*=smoothstep(.72,2.,s.g+gpatch*.4)*s.b*(1.-.72*s.a*litter(fieldXZ));
        transformed.y+=(s.r-ipos.y)/instanceMatrix[1].y;
        vColor.rgb*=1.-s.a*.57;
        // In snow only the ends of the longest stand out of it, gone to straw, each with a little rime.
        if(frost.x>0.) {
          float root_=(s.r-ipos.y)/instanceMatrix[1].y,out_=smoothstep(.50,.74,gpatch+.3*(fract(ipos.x*7.3+ipos.z*3.1)-.5));
          transformed=vec3(transformed.x*.62,transformed.y-root_,transformed.z)*mix(1.,1.3*out_,frost.x); transformed.y+=root_;
          vColor.rgb=mix(vColor.rgb,mix(vec3(.60,.51,.36),vec3(.92,.92,.92),.8*up*up)*(.8+.4*gpatch),.9*frost.x);
        }
      #else
        fieldXZ=position.xz; woods=wooded; upward=0.;
        // Blend before the CPU swaps topology. At the outside edge the
        // elevations are already exactly those of the static 16 m survey.
        float range=distance(fieldXZ,rider);
        transformed.y=mix(transformed.y,levels.x,smoothstep(31.,43.,range));
        transformed.y=mix(transformed.y,levels.y,smoothstep(95.,130.,range));
        transformed.y=mix(transformed.y,levels.z,smoothstep(174.,230.,range));
        transformed.y=mix(transformed.y,levels.w,smoothstep(280.,376.,range));
      #endif
      #include <project_vertex>`);
    sh.fragmentShader='uniform float breeze; uniform vec4 frost;'+gust+floorOf+rings+puddles+`varying vec2 fieldXZ; varying float woods,upward; uniform sampler2D shade; uniform bool shadeOn; uniform float shadeDepth,rake; vec4 hewn;
      float grain(vec2 p) {
        vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float chipping(vec2 q){return soft(q*.37)+soft(q*.084)+.54*soft(q*.029);}
    `+sh.fragmentShader.replace('#include <color_fragment>',`
      #ifdef USE_MAP
        vec2 p=fieldXZ;
        float fleck=grain(floor(p*54.));
        float t=vColor.b;
        float country=smoothstep(0.,34.,max(abs(p.x)-53.,abs(p.y)-37.));
        float altitude=cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y;
        float mountain=smoothstep(96.,211.,altitude);
        float grade=(vec4(normalize(vNormal),0.)*viewMatrix).y;
        float crag=max(mountain,1.-smoothstep(.57,.89,(vec4(normalize(vNormal),0.)*viewMatrix).y));
        vec3 greens=mix(vec3(.26,.30,.32),vec3(1.46,1.,.85),smoothstep(.0,.85,t));
        diffuseColor.rgb*=mix(vec3(1.),greens,country);
        vec3 stone=vec3(.232,.23,.208)*(.58+1.9*diffuseColor.g+.16*fleck);
        diffuseColor.rgb*=1.+.26*gust(p)*(1.-smoothstep(260.,520.,vFogDepth))*country;
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,crag);
        // Blue-grey scree in the shade, bands of snow on the high shoulders. On a steep face the pattern is laid on
        // the wall itself, from its two sides: laid from above it smears into streaks.
        vec3 lie=(vec4(normalize(vNormal),0.)*viewMatrix).xyz;
        float wall=crag*smoothstep(.90,.66,lie.y);
        float chips=chipping(p),ledges=1.; hewn=vec4(0.);
        if(wall>.01) {
          float across=smoothstep(.3,.7,abs(lie.x)/(abs(lie.x)+abs(lie.z)+.001));
          vec2 a=vec2(p.x,altitude*1.25),b=vec2(p.y+61.,altitude*1.25);
          chips=mix(chips,across<.02?chipping(a):across>.98?chipping(b):mix(chipping(a),chipping(b),across),wall);
          // Beds of rock, gently folded: each its own tone, with a dark seam under it, and cracks that stop at the seams.
          float bed=altitude*.11+2.7*soft(vec2(altitude*.085,4.))+1.1*soft(p*.017)+.5*soft(p*.09),layer=floor(bed),up=bed-layer,tone=grain(vec2(layer,layer*1.7+3.));
          float along=(across>.5?p.y:p.x)*(.16+.12*tone)+7.*tone+.26*chips+.35*up*(tone-.5),crack=abs(fract(along)-.5)*2.;
          float close=1.-smoothstep(170.,460.,vFogDepth),broken=smoothstep(.22,.72,soft(p*.055+layer*3.7));      // a seam comes and goes along its length
          ledges=(.72+.56*tone)*(1.-close*(.50*broken*smoothstep(.05+.16*broken,.0,up)+.30*smoothstep(.90,1.,crack)*step(.35,grain(vec2(floor(along),layer))))+.16*close*smoothstep(.72,1.,up));
          // Every block between the cracks faces its own way and stands out by its own amount: its top catches the sky and
          // its foot is in shadow. The light is worked out from that further down (hewn).
          float cell=floor(along),at=along-cell,r1=grain(vec2(cell+3.,layer)),r2=grain(vec2(cell+37.,layer+5.));
          float lip=smoothstep(.76,.93,up),foot=1.-smoothstep(.0,.20,up),side=(smoothstep(.86,1.,at)-smoothstep(.14,.0,at));
          vec3 sideways=normalize(vec3(lie.z,0.,-lie.x)+1e-4);
          vec3 face=vec3(lie.x,lie.y*.45,lie.z)+sideways*((r1-.5)*1.25+.55*side*(sideways.x+sideways.z>0.?1.:-1.))+vec3(0.,(r2-.5)*.7+1.15*lip-.55*foot,0.);
          hewn=vec4(normalize(face),wall*(1.-smoothstep(260.,620.,vFogDepth)));
          ledges*=mix(1.,.80+.42*r2,close);
          ledges=mix(1.,ledges,wall);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.09,1.,.87),vec3(.92,.98,1.07),tone),wall*.8);
        }
        grade=mix(grade,abs(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)))*mat3(viewMatrix)).y,.56);
        float snow=smoothstep(242.,274.,altitude+chips*32.+145.*(grade-.92)+12.*sin(p.x*.06)+7.*sin(p.y*.18));
        diffuseColor.rgb*=mix(1.,.36+.38*chips,crag)*ledges;
        // Moss and small grass along the ledges, thinning with height.
        if(hewn.a>.01)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.150,.036)*(.6+.7*fleck),hewn.a*smoothstep(.45,.85,hewn.y)*smoothstep(.30,.62,soft(p*.11+altitude*.05))*(1.-smoothstep(70.,150.,altitude))*.85);
        float stand=smoothstep(175.,580.,vFogDepth)*(1.-smoothstep(88.,181.,altitude));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.103,.063)*(.45+chips*.44),stand*.54);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.88,.92),snow);
        // Under the pines: a carpet of brown needles, moss where it stays damp.
        if(woods>.02) {
          float bare=litter(p)*woods*(1.-crag);
float close=1.-smoothstep(3.,11.,vFogDepth);      // single needles, lying two ways, only where they can be told apart
          float strewn=mix(.5,mix(grain(floor(vec2(p.x+p.y,p.x-p.y)*vec2(17.,85.))),grain(floor(vec2(p.x*.4+p.y,p.x-p.y*.4)*vec2(79.,15.))),step(.5,grain(floor(p*7.)))),close);
          vec3 needles=mix(vec3(.088,.050,.026),vec3(.215,.122,.058),.30*fleck+.35*strewn+.35*soft(p*1.9));
          diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.80,1.06,.62),.6*woods),needles,.86*bare);
        }
        float grit=.72+fleck*.33+.23*grain(floor(p*6.));
        float wear=smoothstep(.54,.85,vColor.r+.12*(fleck-.5)+.1*sin(p.x*4.+p.y*3.));
        vec3 earth=vec3(.355,.213,.096)*grit;
        diffuseColor.rgb=mix(diffuseColor.rgb,earth*.62,vColor.g*.89);
        diffuseColor.rgb=mix(diffuseColor.rgb,earth,wear*.94);
        // After rain (weather.js): earth goes dark, grass a little, and water stands in the worn, level places.
        float puddle=0.;
        if(damp>0.) {
          if(vColor.r>.56 && vFogDepth<260.)puddle=puddleAt(p,vColor.r,lie.y);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.86,.90,.80),vec3(.47,.44,.44),max(wear,vColor.g)),damp*(1.-.8*snow));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.038,.024),.80*puddle);
        }
        // Snow (snow.js): soft-edged, sliding off what is steep, trodden to slush and earth along the trails, thin at the water
        // and under the pines, where the needles show.
        float deep=0.;
        if(frost.x>0.) {
          float broad_=soft(p*.31+5.),small=soft(p*1.7+2.),rough_=.6*broad_+.4*small;
          float worn=smoothstep(.40,.86,vColor.r+.16*(rough_-.5));
          deep=smoothstep(.0,.20,lie.y-.52-.27*crag+.30*(mix(rough_,chips*.55,crag)-.5)+.44*crag*smoothstep(1.2,1.75,chips));
          deep=max(deep,hewn.a*smoothstep(.42,.72,hewn.y)*(.62+.38*small));                 // along the ledges of the cliffs
          deep*=1.-smoothstep(.45,.95,vColor.g+.35*(small-.5));
          // A trail is trodden: packed and greyed in the middle, broken through to earth only in flecks where hooves have been.
          float churn=.42*soft(p*4.3+3.)+.34*soft(p*9.7)+.24*soft(p*21.),tread=smoothstep(.54,.40,churn+.22*(broad_-.5));
          deep*=1.-worn*(.24+.62*mix(.34,tread,1.-smoothstep(14.,46.,vFogDepth)));
          if(woods>.02)deep*=1.-.62*woods*smoothstep(.30,.62,.55*soft(p*.83+7.)+.45*broad_);
          deep*=smoothstep(0.,.25,frost.x*1.25-rough_*.8*(1.-frost.x));
          deep*=1.-.42*smoothstep(175.,580.,vFogDepth)*(1.-smoothstep(88.,181.,altitude))*smoothstep(.55,1.1,chips);
          // What shows through is the winter's: straw and dull earth.
          diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.35,.5,.15))*vec3(1.18,.98,.74),.7*frost.x*(1.-crag));
          diffuseColor.rgb=mix(diffuseColor.rgb,${white}*(.90+.14*broad_)*mix(vec3(1.),vec3(.86,.82,.78),worn),deep);
        }
      #else
        #include <color_fragment>
        if(damp>0.)diffuseColor.rgb*=mix(vec3(1.),vec3(.88,.93,.82),damp);
      #endif
      vec2 fieldUV=fieldXZ/vec2(128.,96.)+.5;
      if(shadeOn && max(abs(fieldUV.x-.5),abs(fieldUV.y-.5))<.5)
        diffuseColor.rgb*=mix(1.,texture2D(shade,fieldUV).r,shadeDepth);`)
    // Drifts: the light finds long low swells in the snow, and small ones close to.
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef USE_MAP
        if(hewn.a>.01)normal=normalize(mix(normal,(viewMatrix*vec4(hewn.xyz,0.)).xyz,hewn.a));
        if(deep>.02 && vFogDepth<70.) {
          vec2 q=p*.62+9.,r=p*2.9; float a=soft(q),b=soft(r),near_=1.-smoothstep(8.,24.,vFogDepth);
          vec2 tilt=.62*(a-vec2(soft(q+vec2(.5,0.)),soft(q+vec2(0.,.5))))+.26*near_*(b-vec2(soft(r+vec2(.5,0.)),soft(r+vec2(0.,.5))));
          normal=normalize(normal+(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz*deep*(1.-smoothstep(38.,70.,vFogDepth)));
        }
      #endif`)
    // A low sun skims flat ground but strikes standing grass full on, and shines through it
    // toward the viewer. directLight still holds the sun or moon, with its shadow.
    .replace('#include <lights_fragment_begin>',`
      #include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        float into=max(0.,-dot(geometryViewDir,directLight.direction));
        float skim=rake*(1.-saturate(dot(geometryNormal,directLight.direction)));
        #ifdef USE_MAP
          skim*=1.-.8*crag;
        #endif
        reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(diffuseColor.rgb)*skim*(.17+.6*into*into*into);
        #ifdef USE_MAP
          if(deep>0.)reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(diffuseColor.rgb)*skim*deep*vec3(.20,.17,.15);      // and snow passes it on from grain to grain
        #endif
        // Glitter: here and there a crystal lies just so, and another when he has moved on.
        #ifdef USE_MAP
          if(deep>.3 && frost.y>0. && vFogDepth<26.) {
            float h=grain(floor(p*46.)),k=grain(floor(p*17.)+3.),lean_=dot(cameraPosition,vec3(2.1,1.3,1.7));
            float fine=smoothstep(.988,1.,h)*smoothstep(.90,1.,sin(h*7400.+lean_*(.6+h)))*(1.-smoothstep(5.,13.,vFogDepth));
            float coarse=smoothstep(.985,1.,k)*smoothstep(.93,1.,sin(k*5900.+lean_*.7))*smoothstep(5.,11.,vFogDepth)*(1.-smoothstep(16.,26.,vFogDepth))*.35;
            reflectedLight.directDiffuse+=directLight.color*(frost.y*deep*(fine+coarse)*1.1);
          }
        #endif
        // Drops on the blades after a shower: now one and now another catches the sun as he goes by. A bead somewhere up the blade.
        #ifndef USE_MAP
          if(damp>0.) {
            float far=length(vViewPosition);
            if(far<15.) {
              float h=grain(floor(fieldXZ*64.+.5)),bead=.42+.44*fract(h*17.);
              reflectedLight.directDiffuse+=directLight.color*(smoothstep(1.6,4.,far)*(1.-smoothstep(6.,15.,far))*damp*(1.-.85*rainfall)*(1.-smoothstep(.02,.045+.004*far,abs(upward-bead)))*smoothstep(.93,1.,sin(h*740.+dot(cameraPosition.xz,vec2(2.1,1.7))+breeze*(.6+h)))*.75);
            }
          }
        #endif
        // In the shade of the wood, the sun that gets through.
        if(woods>.02) {
          float spots=mix(dapple(fieldXZ),.30,smoothstep(26.,70.,vFogDepth));
          vec3 lost=max(vec3(0.),directionalLights[0].color-directLight.color);
          reflectedLight.directDiffuse+=lost*BRDF_Lambert(diffuseColor.rgb)*(woods*spots*(.35+.65*saturate(directLight.direction.y+.4)));
        }
      #endif`);
    // Extend aerial perspective on high ground so the actual relief reads through the haze.
    if(mat.map) sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`
      float veil=1.-exp(-.00127*(1.+1.5*rainfall)*max(0.,vFogDepth-30.));
      vec3 haze=fogColor*mix(vec3(.82,.90,.97),vec3(.56,.72,.89),mountain);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,veil*(1.-.3*mountain)*.88);`).replace('#include <opaque_fragment>',`
      if(damp>0. && max(wear,vColor.g)+puddle>.01 && vFogDepth<260.) {
        // Wet earth takes the sky at a low angle, and a puddle holds it: what the open water does (water, below), on a small scale.
        vec3 look=(vec4(-vViewPosition,0.)*viewMatrix).xyz; float away=length(look); look/=away;
        vec2 dent=puddle>.01?rainRings(p)*(1.-smoothstep(9.,26.,away)):vec2(0.);
        float lap=.012*(1.-smoothstep(3.,11.,away)),wide=soft(p*6.3)-.5,fine=soft(p.yx*23.)-.5;
        vec3 face=normalize(vec3(.16*dent.x+lap*sin(p.x*9.+breeze*2.1),1.,.16*dent.y+lap*sin(p.y*11.-breeze*1.7))),rough=normalize(lie+vec3(.22*wide+.16*fine,0.,.22*fine-.16*wide));
        float graze=1.-max(0.,dot(-look,mix(rough,face,puddle))),shine=.03+.97*graze*graze*graze*graze*graze;
        vec3 up=reflect(look,face); up.y=abs(up.y); float facing=.5+.5*dot(up.xz,airToward)/max(.001,length(up.xz));
        vec3 over=mix(mix(airFar,airSun,facing*facing),airHigh,1.-exp(-3.4*up.y))*mix(.42,1.,smoothstep(.03,.20,up.y));   // hills and trees stand in the lowest of it
        outgoingLight=mix(outgoingLight,over,puddle*min(.80,.09+1.1*shine));
        outgoingLight+=over*(damp*(1.-puddle)*max(wear,.8*vColor.g)*(.05+.16*shine)*(.8+1.1*wide+.7*fine)*(1.-.8*smoothstep(10.,60.,away)));
        outgoingLight+=airHigh*puddle*max(0.,dent.x+dent.y)*.10;
        #if NUM_DIR_LIGHTS > 0
          float glance=max(0.,dot(normalize((viewMatrix*vec4(mix(rough,face,puddle),0.)).xyz),normalize(directLight.direction+geometryViewDir)));
          outgoingLight+=directLight.color*(puddle*pow(glance,700.)*1.6+damp*wear*(1.-puddle)*pow(glance,60.)*.10);
        #endif
      }
      #include <opaque_fragment>`);
  };
}

export function water(scene,grid) {
  const swimmer={value:new T.Vector4()}, travel={value:new T.Vector2()};
  function wake(s) {
    swimmer.value.set(s.x,s.z,s.swim||0,Math.min(1,Math.abs(s.v)/1.7));
    travel.value.set(Math.cos(s.yaw),-Math.sin(s.yaw)).multiplyScalar(s.v<0?-1:1);
  }
  const clock=breeze,sky={value:new T.Color()};
  // A small second view of the bank, sky and structures only. Project in
  // world space so ripples slide across the image as the horse moves.
  const reflection=new T.WebGLRenderTarget(640,384);
  const reflected=new T.PerspectiveCamera(),aim=new T.Vector3(),matrix=new T.Matrix4();
  const strength={value:0},rake={value:0},toward={value:new T.Vector2(1,0)};
  const skySun={value:new T.Color()},skyFar={value:new T.Color()},skyHigh={value:new T.Color()},black=new T.Color(0),kept=new T.Color();
  const mat=new T.MeshLambertMaterial({color:0x24595c});
  // And a third, of what stands beyond the lake: the far woods, the hills and the mountains. So far off, it hardly
  // changes as he moves, so it is drawn one frame in three, a little wider than the view, and looked up by the place on
  // the water it was seen through.
  const vista=new T.WebGLRenderTarget(768,384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),beyond=new T.PerspectiveCamera(),through=new T.Matrix4(),clear={value:0};
  const warmed=new WeakSet();let beat=0,vistaReady=0;
  function across(renderer,camera,d) {
    clear.value=vistaReady===2 && camera.position.y>-1?ramp(210,120,d):0;
    if(d>330 || camera.position.y<=-1)return;
    if(!vistaReady) {                                        // its programs first, in the background, on the way there
      if(busy)return;
      let next;scene.traverseVisible(o=>{if(!next && o.isMesh && o.layers.mask&4 && !warmed.has(o.material))next=o;});
      if(!next){vistaReady=2;return;}
      warmed.add(next.material);busy=true;beyond.layers.set(2);const old=renderer.getRenderTarget(),done=()=>{busy=false;};
      renderer.setRenderTarget(vista);try{renderer.compileAsync(next,beyond,scene).then(done,done);}catch(e){done();}
      renderer.setRenderTarget(old);return;
    }
    if(!clear.value || beat++%3)return;
    beyond.copy(camera,false);beyond.layers.set(2);beyond.near=30;beyond.far=8000;beyond.fov=Math.min(100,camera.fov*1.22);
    paint(renderer,camera,beyond,vista,through);
  }
  function mirror(renderer,camera,x,z) {
    const d=bank(x,z);
    strength.value=ramp(59,22,d);across(renderer,camera,d);
    if(camera.position.y<=-1){strength.value=0;return 0;}
    if(!strength.value){if(d<190)rehearse(renderer,camera);return 0;}
    return draw(renderer,camera);
  }
  // The card gets each material ready for the mirror the first time it is drawn there. All of them at once held up a frame
  // as he came near any water, so on the way there they are drawn one a frame, unseen.
  const ready=new WeakSet(),compiled=new WeakSet();let rest=0,busy=false;
  function rehearse(renderer,camera) {
    if(busy || rest-->0)return;
    const all=[];let next;
    scene.traverseVisible(o=>{if(o.isMesh && o.layers.mask&2){all.push(o);if(!next && !ready.has(o.material) && !Array.isArray(o.material))next=o;}});
    if(!next){rest=40;return;}
    if(!compiled.has(next.material)) {                     // its program first, in the background
      const old=renderer.getRenderTarget(),m=next.material,done=()=>{busy=false;};
      compiled.add(m);busy=true;reflected.layers.set(1);renderer.setRenderTarget(reflection);
      try{renderer.compileAsync(next,reflected,scene).then(done,done);}catch(e){done();}
      renderer.setRenderTarget(old);return;
    }
    ready.add(next.material);
    for(const o of all)if(o!==next)o.layers.disable(1);
    const culled=next.frustumCulled;next.frustumCulled=false;
    draw(renderer,camera);
    next.frustumCulled=culled;for(const o of all)o.layers.enable(1);
  }
  function draw(renderer,camera) {
    reflected.copy(camera,false); reflected.layers.set(1);
    reflected.far=110;
    return paint(renderer,camera,reflected,reflection,matrix);
  }
  function paint(renderer,camera,eye,target,matrix) {
    eye.updateProjectionMatrix();
    eye.position.y=-2-camera.position.y;
    camera.getWorldDirection(aim); aim.y*=-1;
    eye.lookAt(aim.add(eye.position));
    eye.updateMatrixWorld();
    matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    const old=renderer.getRenderTarget(), background=scene.background,shadow=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    // Empty where there is only sky: the water works that part out for itself, ripple by ripple.
    const alpha=renderer.getClearAlpha();renderer.getClearColor(kept);
    scene.background=null;renderer.setClearColor(black,0);
    renderer.setRenderTarget(target);
    renderer.render(scene,eye);
    renderer.setClearColor(kept,alpha);
    renderer.setRenderTarget(old);
    renderer.shadowMap.autoUpdate=shadow;
    scene.background=background;
    return renderer.info.render.calls;
  }
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,wetness,{swimmer,travel,rake,toward,skySun,skyFar,skyHigh,localGrid:{value:grid.texture},gridOrigin:{value:grid.origin},gridCenter:{value:grid.center},waterTime:clock,skyLight:sky,mirrorMatrix:{value:matrix},
      reflectedView:{value:reflection.texture},bankStrength:strength,vista:{value:vista.texture},vistaMatrix:{value:through},vistaStrength:clear});
    sh.vertexShader='varying vec3 waterAt; varying vec4 projected,beyond; uniform mat4 mirrorMatrix,vistaMatrix;\n'+
      sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        waterAt=(modelMatrix*vec4(position,1.)).xyz;
        projected=mirrorMatrix*modelMatrix*vec4(position,1.);beyond=vistaMatrix*modelMatrix*vec4(position,1.);`);
    sh.fragmentShader=rings+`varying vec3 waterAt; varying vec4 projected,beyond; uniform sampler2D vista; uniform float vistaStrength;
      uniform sampler2D localGrid; uniform vec2 gridOrigin,gridCenter;
      uniform sampler2D reflectedView; uniform vec4 swimmer; uniform vec2 travel;
      uniform float waterTime,bankStrength; uniform vec3 skyLight,skySun,skyFar,skyHigh; uniform vec2 toward; uniform float rake;
      float wave(vec2 v){
        vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
      }
      float ripple(vec2 p){
        vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(wave(a),wave(a+vec2(1.,0.)),f.x),
                   mix(wave(a+vec2(0.,1.)),wave(a+1.),f.x),f.y);
      }
      // How deep it is here, from the survey of the ground round the rider; farther off, just deep.
      float depthAt(vec3 at){
        vec2 q=at.xz-gridOrigin; float near=1.-smoothstep(24.,34.,distance(at.xz,gridCenter));
        if(near<=0.)return 4.;
        ivec2 c=ivec2(floor(q)); vec2 f=fract(q);
        float g=mix(mix(texelFetch(localGrid,c,0).r,texelFetch(localGrid,c+ivec2(1,0),0).r,f.x),
          mix(texelFetch(localGrid,c+ivec2(0,1),0).r,texelFetch(localGrid,c+ivec2(1,1),0).r,f.x),f.y);
        return mix(4.,max(0.,at.y-g),near);
      }
    `+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=waterAt.xz; float t=waterTime;
      vec3 look=(vec4(-vViewPosition,0.)*viewMatrix).xyz; float far=length(look); look/=far;
      // Wavelets: two crossing sets, read as the slope of the surface. They flatten with distance, where a pixel holds many.
      float a=ripple(p*vec2(1.5,3.4)+vec2(.48,-.85)*t),b=ripple(p.yx*vec2(1.2,2.9)+vec2(-.40,.62)*t+9.),
        c=ripple(p*vec2(6.1,9.7)+vec2(-.9,.7)*t);
      float calm=1./(1.+far*.022),r=a+.5*c-.75;
      vec3 wavelet=normalize(vec3(((a-.5)*.20+(c-.5)*.10)*calm,1.,((b-.5)*.22+(c-.5)*.10)*calm));
      vec2 dent=vec2(0.);
      if(rainfall>0. && far<44.){dent=rainRings(p)*(1.-smoothstep(16.,44.,far));wavelet=normalize(wavelet+vec3(.17*dent.x,0.,.17*dent.y));}
      float fresnel=.03+.97*pow(1.-max(0.,dot(-look,wavelet)),5.);
      // The sky the wavelet faces: glowing low toward the sun, cooler away from it, deep overhead.
      // Far off, the faces of the chop that show are the ones tipped this way, and they hold a higher, bluer sky.
      vec3 up=reflect(look,wavelet); float low=min(1.,1.6*rake); up.y=abs(up.y)+mix(.46,.045,low)*(1.-calm);
      float facing=.5+.5*dot(up.xz,toward)/max(.001,length(up.xz));
      vec3 reflected=mix(mix(skyFar,skySun,facing*facing),skyHigh,1.-exp(-3.4*up.y));
      // The far shore and the mountains, drawn out down the water: the farther off, the more each pixel holds of the chop,
      // whose faces show anything from the shoreline up.
      if(vistaStrength>0. && waterAt.y>-2.) {
        vec2 q=.5+.5*beyond.xy/beyond.w+vec2(.012,.05)*(r+.10)*(.35+.65*calm); float drawn=.055*(1.-calm),blur=4.4*(1.-calm);
        vec4 there=.42*texture2D(vista,q,blur)+.33*texture2D(vista,q+vec2(0.,drawn),blur)+.25*texture2D(vista,q+vec2(0.,2.2*drawn),blur+.5);
        reflected=mix(reflected,reflected*(1.-there.a)+there.rgb*vec3(.80,.91,.95),vistaStrength*mix(.86,.42,low));   // a low sun keeps the lake alight
      }
      vec2 uv=.5+.5*projected.xy/projected.w;
      vec4 bankView=texture2D(reflectedView,uv+vec2(.010,.05)*(r+.12)*(.35+.65*calm))*bankStrength*(1.-smoothstep(46.,125.,far));
      reflected=reflected*(1.-bankView.a)+bankView.rgb*vec3(.80,.93,.97);
      // The water's own colour: dark green-blue where it is deep, over pale sand at the edge.
      vec3 lit=outgoingLight/max(diffuseColor.rgb,vec3(.001));
      float depth=depthAt(waterAt);
      vec3 body=mix(lit*vec3(.30,.27,.17),lit*vec3(.055,.21,.185),1.-exp(-3.6*depth));
      body=mix(body,lit*vec3(.012,.085,.125),1.-exp(-.9*depth));
      outgoingLight=mix(body,reflected,fresnel*mix(1.,.62+.38*calm,1.-.75*low));
      outgoingLight+=skyHigh*max(0.,dent.x+dent.y)*.14;
      // A thin line of foam laps in and out along the bank.
      float lap=.075+.05*sin(t*.9+4.*ripple(p*.35))+.07*(c-.5);
      outgoingLight+=lit*.34*(1.-smoothstep(lap*.55,lap,depth))*smoothstep(-.1,.35,c-.2);
      #if NUM_DIR_LIGHTS > 0
        float chop=ripple(p*vec2(3.1,2.3)-vec2(.3,.6)*t)-.5;
        vec3 crest=normalize((viewMatrix*vec4(.34*chop,1.,.3*r,0.)).xyz);
        float glint=pow(max(0.,dot(crest,normalize(directLight.direction+geometryViewDir))),260.);
        outgoingLight+=directLight.color*glint*mix(.45,1.,min(1.,2.5*rake))*.85*smoothstep(3.,40.,far);
      #endif
      // Ripples while treading, and two broken foam trails behind the shoulders.
      vec2 delta=p-swimmer.xy;
      if(swimmer.z>0. && dot(delta,delta)<49.) {
        float back=-dot(delta,travel);
        float side=abs(dot(delta,vec2(-travel.y,travel.x)));
        float radius=length(delta*1.25)+.12*r;
        float rings=pow(.5+.5*cos(14.*radius-6.*t),5.)*(1.-smoothstep(.6,2.7,radius));
        float edge=side-.34-.29*(back+.65)+.18*r;
        float wake=(1.-smoothstep(.0,.32,abs(edge)))*smoothstep(-.95,-.45,back)*(1.-smoothstep(.0,6.,back));
        outgoingLight+=skyLight*swimmer.z*(.19*rings+swimmer.w*wake*(.32+.42*r));
      }
      vec2 pool=p-vec2(485.,-2025.);
      if(dot(pool,pool)<900.) {
        float l=length(vec2(max(abs(pool.x)-6.,0.),pool.y));
        float boil=ripple(p*1.86+vec2(t,-t))+r*.5;
        float foam=1.-smoothstep(1.2,6.5,l+boil*3.);
        float front=sin(l*4.-t*4.+boil*2.);
        foam+=smoothstep(.75,1.,front)*(.25+boil*.63)*(1.-smoothstep(3.,18.,l));
        outgoingLight=mix(outgoingLight,skyLight*vec3(.12,.61,.64),.61*(1.-smoothstep(6.,26.,l)));
        outgoingLight=mix(outgoingLight,skyLight*1.72,clamp(foam,0.,1.));
      }
      #include <opaque_fragment>`).replace('#include <fog_fragment>',`
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.68,.79,.85),.34*smoothstep(120.,640.,vFogDepth));`);
  };
  const sheet=new T.PlaneGeometry(3200,3200,1,400);
  const edge=sheet.attributes.position;
  for(let i=0;i<edge.count;i+=2) edge.setX(i,gorge(-1150-edge.getY(i))+34-200);
  const lake=new T.Mesh(sheet,mat);
  lake.rotation.x=-Math.PI/2;lake.position.set(200,-1,-1150);
  lake.receiveShadow=true;scene.add(lake);
  const river=new T.Mesh(new T.PlaneGeometry(400,3300),mat);
  river.rotation.x=-Math.PI/2;river.position.set(-1490,-35,-1150);scene.add(river);
  return {clock,mirror,wake,time(now){
    sky.value.copy(now.horizonFar).lerp(now.sunward,.35);
    skySun.value.copy(now.skySun);skyFar.value.copy(now.skyFar);skyHigh.value.copy(now.skyHigh);
    toward.value.copy(now.toward);rake.value=now.rake;
  }};
}
