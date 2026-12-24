import * as T from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { summits } from './snow.js';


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
  // The Milky Way stands over the north, across the sky from the moon: `core` is its bright middle, `pole` the axis it circles.
  const core=new T.Vector3(.16,.40,-.90).normalize(),pole=core.clone().cross(new T.Vector3(.62,.70,.34)).normalize();
  const glsl=v=>`vec3(${v.toArray().map(x=>x.toFixed(5)).join(',')})`;
  const base=Sky.SkyShader, hook='gl_FragColor = vec4( retColor, 1.0 );';
  if(!base.fragmentShader.includes(hook)) throw new Error('Sky shader changed: update landscape.js');
  const uniforms=Object.assign(T.UniformsUtils.clone(base.uniforms),{
    field:{value:clouds},drift:{value:new T.Vector2()},daylight:{value:1},
    nightZenith:{value:new T.Color(0)},nightHorizon:{value:new T.Color(0)},
    cloudLit:{value:new T.Color(2,1.9,1.6)},cloudShade:{value:new T.Color(1.4,1.4,1.45)},
    cloudGlow:{value:new T.Color(0)},warm:{value:new T.Color(1,1,1)},
    ember:{value:new T.Color(0)},rose:{value:new T.Color(0)},toward:{value:new T.Vector2(1,0)},
    sunFlat:{value:new T.Vector2()},clear:{value:1},glare:{value:new T.Color(0)},
    stars:{value:0},twinkle:{value:0},pall:{value:new T.Vector2()},pallSun:{value:new T.Color(0)},pallFar:{value:new T.Color(0)},moonDir:{value:new T.Vector3(0,-1,0)},moon:{value:new T.Color(0)}
  });
  uniforms.sunPosition.value.copy(sun);
  const dome=new T.Mesh(new T.SphereGeometry(3500,48,24),new T.ShaderMaterial({
    name:'DayNightSky',side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:base.vertexShader,
    fragmentShader:base.fragmentShader.replace('void main() {',`
    uniform sampler2D field; uniform vec2 drift; uniform float daylight, stars, twinkle;
    uniform vec3 nightZenith, nightHorizon, cloudLit, cloudShade, cloudGlow, warm, moonDir, moon, ember, rose;
    uniform vec2 toward, sunFlat, pall; uniform float clear; uniform vec3 glare, pallSun, pallFar;
    float cell(vec3 p){p=fract(p*.3183099+.1)*17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    vec3 nightSky(vec3 d){
      vec3 light=vec3(0.); float m=dot(d,moonDir), up=smoothstep(.0,.16,d.y);
      if(stars>.001){
        // The Milky Way: a soft band, brightest and warmest at its core, torn by lanes of dust.
        float b=dot(d,${glsl(pole)}),heart=pow(.5+.5*dot(d,${glsl(core)}),3.);
        float cloudy=texture2D(field,d.xy*.62+d.zx*.41).r,torn=texture2D(field,d.zy*1.35+d.xz*.9+.31).r;
        float wide=exp(-b*b/(.030+.022*heart)),dust=smoothstep(.40,.66,torn+.16*exp(-b*b/.0022));
        float fineDust=texture2D(field,d.xy*3.3+d.zx*2.4).r;
        float way=wide*(.18+.82*heart)*(.10+1.0*cloudy+.85*fineDust)*(1.-.72*dust*exp(-b*b/.016));
        light+=stars*up*way*mix(vec3(.030,.040,.085),vec3(.100,.078,.084),heart*exp(-b*b/.012));
        // One star at most per cell of a grid on the unit sphere, and more of them along the band. A few are bright.
        vec3 p=d*150., i=floor(p);
        float h=cell(i), r=length(p-i-.5-.3*(vec3(cell(i+7.),cell(i+13.),cell(i+29.))-.5));
        float lead=step(.9945,h),glint=step(.952-.13*way,h)*smoothstep(.2+.16*lead,.02,r)*(.22+.75*cell(i+3.)+2.2*lead);
        glint*=1.-(.18+.30*lead)*(.5+.5*sin(twinkle*(1.3+2.4*cell(i+11.))+h*900.));
        vec3 hue=mix(vec3(1.,.80,.60),vec3(.68,.82,1.),cell(i+5.));
        light+=stars*glint*up*hue*(1.-smoothstep(.9988,.9993,m));
      }
      // The moon: a storybook size, with its seas, a little darker at the limb, and a halo in the thin air.
      if(m>.0){
        float edge=clamp((1.-m)/.00048,0.,1.),disc=1.-smoothstep(.90,1.,edge);
        vec3 q=(d-moonDir)*17.; float seas=texture2D(field,q.xy*.23+q.zx*.17+.62).r,pits=texture2D(field,q.xz*.9+q.yy*.7).r;
        float face=(1.-.62*smoothstep(.42,.56,seas))*(.82+.36*pits)*(1.-.30*edge*edge);
        light=light*(1.-disc)+moon*(disc*.78*face*vec3(1.,.97,.90)+(1.-disc)*(.16*pow(m,2600.)+.075*pow(m,420.)+.030*pow(m,40.)));
      }
      return light;
    }
    // Sunset bands: embers along the horizon under the sun, rose above them and right around the sky.
    vec3 twilight(vec3 d,float y){
      float f=.5+.5*dot(d.xz,toward)/max(.001,length(d.xz)), k=(y-.17)/.15;
      return ember*exp(-8.*y)*f*f*f+rose*exp(-k*k)*(.3+.7*f);
    }
    vec3 dayNight(vec3 air,vec3 d,float toSun){
      float y=max(.001,d.y);
      float f=.5+.5*dot(d.xz,toward)/max(.001,length(d.xz)), low=(1.-warm.b)/.68;
      vec3 tint=mix(vec3(1.-.26*low,1.-.24*low,1.+.1*low),warm,f*f);   // slate away from the sun
      vec3 sky=air*daylight*mix(vec3(1.),tint,exp(-mix(.7,2.,f)*y))+mix(nightHorizon,nightZenith,1.-exp(-4.*y))+twilight(d,y)+nightSky(d);
      // Clear air: Preetham's zenith is nearly white once tone mapped. Deepen it with height, by day only, and leave
      // the strip above the hills alone, because fog and haze are matched to it (horizon() in daynight.js).
      float high=smoothstep(.02,.42,y)*clear;
      sky*=mix(vec3(1.),vec3(.17,.44,.90),high);
      // The sun's own glare, wide and soft, then tight.
      float near=max(0.,toSun);
      sky+=glare*(.30*pow(near,14.)+.9*pow(near,220.)+5.*pow(near,2600.));
      // Heaped clouds: a broad shape, broken up by a finer one. The same field read a step toward the sun tells how
      // much cloud the light has come through, so each heap has a bright side, a shaded belly and a thin lit rim.
      vec2 at=.155*d.xz/(y+.10), lean=.019*sunFlat;
      float broad=texture2D(field,at+drift).r, fine=texture2D(field,at*3.3+2.*drift).r;
      float n=broad+.34*(fine-.5);
      float toward1=texture2D(field,at+drift+lean).r+.34*(texture2D(field,(at+lean)*3.3+2.*drift).r-.5);
      float gone=min(1.,stars*.5), body=smoothstep(.50+.045*gone,.605+.035*gone,n), lit=clamp(.66+4.6*(n-toward1)-.50*smoothstep(.58,.78,n),0.,1.);
      vec3 cloud=mix(cloudShade,cloudLit*mix(1.,.62+.6*f*f,low),lit);
      cloud+=cloudGlow*pow(near,5.)*(1.-.75*body)*1.6;
      // By night a cloud is a dark shape with stars showing at its thin edge, and silver where it passes near the moon.
      float moonward=max(0.,dot(d,moonDir));
      cloud+=moon*vec3(.62,.80,1.12)*(.50*pow(moonward,26.)+.10*pow(moonward,5.))*(1.-.80*body*smoothstep(.56,.74,n))*gone;
      // Thin high streaks behind them.
      float wisp=texture2D(field,vec2(at.x*.55+at.y*.2,at.y*1.9)+drift+.37).r;
      sky=mix(sky,cloudLit*mix(1.,.55+.6*f,low)*(1.+.9*gone*pow(moonward,12.)),(.20+.22*low)*(1.-.35*gone)*smoothstep(.50,.78,wisp)*smoothstep(.08,.35,y));
      float c=body*smoothstep(.03,.17,y);
      sky=mix(sky,cloud,(.94-.10*gone)*c);
      // A shower coming over (weather.js): grey cloud that grows together from its thickest parts. pall: how far it has
      // got toward the sun and away from it, so it can clear on one side first.
      if(pall.x+pall.y>0.) {
        vec2 low2=.62*at+1.7*drift+.13; float shut=mix(pall.y,pall.x,smoothstep(.25,.85,f));
        float m=texture2D(field,low2).r,k=texture2D(field,low2*2.9+.4).r,heap=m+.30*(k-.5);
        float shutter=smoothstep(.80-.72*shut,.92-.52*shut,heap)*min(1.,5.*shut);
        vec3 tone=mix(pallFar,pallSun,f*f),belly=tone*mix(1.16,.52,smoothstep(.36,.66,heap))*mix(1.,.84,smoothstep(.10,.55,y));
        sky=mix(sky,mix(belly,tone,exp(-9.*y)),shutter);
      }
      return sky;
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

function ranges(scene,noise,field) {
  // Three closed rings of mountains, one behind another. Each has a crest that wanders in and out, and along it peaks:
  // pyramids with a few sharp ridges coming off each summit, their flanks cut by gullies. Most rows of the mesh lie on
  // the side that faces the valley, closest together near the crest; the far side only has to close the skyline.
  const pos=[],color=[],along=[],indices=[],n=1152,rows=34,front=29,{abs,min,max,cos,sin,atan2}=Math;
  const rand=k=>{const v=sin(k*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  for(const [seed,R,height,count,steep] of [[17,5160,1190,19,1.02],[3,3320,527,23,.80],[8,2190,214,25,.55]]) {
    const crest=a=>R*(.90+.085*(noise(cos(a)*3,sin(a)*3,seed)-.5)*2+.03*(noise(cos(a)*11,sin(a)*11,seed+5)-.5)*2);
    const peaks=Array.from({length:count},(_,k)=>{
      const q=j=>rand(seed*31+k*7.3+j),a=(k+.7*(q(1)-.5))*tau/count,r=crest(a)+R*.05*(q(2)-.6),h=height*(.62+.62*q(3)**1.4);
      return {a,x:r*cos(a),z:r*sin(a),h,wide:h/steep*(1.45+.4*q(4)),arms:3+Math.floor(q(5)*2.99),turn:q(6)*tau,lean:(q(7)-.5)*.9,ribs:13+Math.floor(q(8)*7)};
    });
    // Sharp-crested noise: the creases are ridges, and each finer octave bites hardest on what already stands up.
    const cut=(x,z)=>{let v=0,amp=.55,keep=1;for(let o=0,f=5.2/R;o<4;o++,f*=2.07){const w=(1-abs(noise(x*f,z*f,seed+11+o)*2-1))**2*keep;v+=w*amp;amp*=.52;keep=min(1,w*1.6);}return v;};
    const at=(c0,s0,mid,base,off)=>{
      const r=mid+off,x=r*c0,z=r*s0,k=4.4/R;let wander=-1;
      const wx=x+R*.045*(noise(x*k*2,z*k*2,seed+21)-.5)*2,wz=z+R*.045*(noise(x*k*2,z*k*2,seed+22)-.5)*2;
      let h=base-abs(off)*steep*.62;
      for(const p of peaks) {
        const dx=wx-p.x,dz=wz-p.z,d2=dx*dx+dz*dz;if(d2>p.wide*p.wide*2.56)continue;const d=Math.sqrt(d2);
        const t=atan2(dz,dx)+p.turn+p.lean*d/p.wide,arm=1-abs((((t*p.arms/tau)%1+1)%1)*2-1),far=d/p.wide*(1.30-.62*arm**1.5);
        // Ribs with gullies between them, fanning down from the summit; they wander, and fork lower down.
        if(wander<0)wander=noise(wx*k*3,wz*k*3,seed+31);
        const w=t*p.ribs/tau+2.6*(wander-.5),tri=v=>abs(((v%1+1)%1)*2-1),held=d*n/(p.ribs*R),hold=v=>min(1,max(0,(v-4)/5)),fork=min(1,max(0,d/p.wide*2.6-.7))*hold(held/2);      // held: how many columns of the mesh a rib spans
        const flute=(tri(w)-.5)*(1-.4*fork)+(tri(w*2+.3)-.5)*.42*fork,room=hold(held)*max(0,1-far*.8);
        h=max(h,p.h*1.12*((far<1?(1-far)**1.42:1-far)+.125*flute*room*(off<-.045*R?1:.42)));      // softer where they would only notch the skyline
      }
      const c=cut(wx,wz);
      return [x,h+height*.40*(c-.42)*min(1,.30+abs(h)/height*.9),z];
    };
    for(let i=0;i<=n;i++) {
      const a=i%n*tau/n,c0=cos(a),s0=sin(a),mid=crest(a),base=height*(.30+.30*noise(c0*7,s0*7,seed+3));
      for(let j=0;j<=rows;j++) {
        const off=j<front?-.36*R*(1-j/front)**1.45:.10*R*((j-front)/(rows-front))**1.2,p=at(c0,s0,mid,base,off),idx=pos.length/3;
        pos.push(...p); color.push(p[1]/height,.5,R/5160); along.push(i/n);
        // Wound to face up, and listed from the outer edge in: see the depth below.
        if(i<n && j<rows){const q=idx+rows-1-2*j;indices.push(q,q+rows+1,q+1,q+1,q+rows+1,q+rows+2);}
      }
    }
    // How far each spot stands out of its surroundings: ridges catch light, gullies hold shade and snow.
    const from=pos.length/3-(n+1)*(rows+1),y=(i,j)=>pos[3*(from+((i%n+n)%n)*(rows+1)+max(0,min(rows,j)))+1];
    // No lone teeth: a point may stand only so far above the columns either side of it.
    const tame=[];for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++)tame.push(min(y(i,j),(y(i-2,j)+y(i+2,j))/2+.035*height,(y(i-1,j)+y(i+1,j))/2+.018*height));
    tame.forEach((v,k)=>{pos[3*(from+k)+1]=v;color[3*(from+k)]=v/height;});
    for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++)
      color[3*(from+i*(rows+1)+j)+1]=max(0,min(1,.5+(y(i,j)-(y(i-2,j)+y(i+2,j)+y(i-4,j)+y(i+4,j))/4)/height*7.5));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setAttribute('along',new T.Float32BufferAttribute(along,1));g.setIndex(indices);
  g.computeVertexNormals();
  const tint={sunHaze:{value:new T.Color()},farHaze:{value:new T.Color()},toward:{value:new T.Vector2()},alpen:{value:0},field:{value:field}};
  const mat=new T.MeshLambertMaterial({vertexColors:true,fog:false});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,tint);
    // Keep this distant relief behind the survey even across the diagonal
    // of the valley. Preserve depth between peaks in the last strip of sky.
    // That strip is only fine enough to tell slopes about 60 m apart, so the far side of a ridge is not drawn at
    // all (it used to flicker through the summits), and of two slopes level in it the nearer, drawn later, wins.
    sh.vertexShader='attribute float along; varying vec2 wall; varying vec3 stood;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      wall=vec2(along,position.y/5160.); stood=normal;
      gl_Position.z=gl_Position.w*(.999982+.000000002*length(position));`);
    sh.fragmentShader='uniform sampler2D field; varying vec2 wall; varying vec3 stood; uniform vec3 sunHaze,farHaze; uniform vec2 toward; uniform float alpen;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        vec3 p=-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float distanceBand=vColor.b, near=1.-distanceBand;
        // Ribs and gullies finer than the mesh, running down the fall of the slope; read a step to either side for their relief.
        vec2 bend=vec2(texture2D(field,vec2(wall.x*23.,wall.y*5.)).r,texture2D(field,vec2(wall.x*29.+wall.y*3.,wall.y*7.)+.6).r)-.5;
        vec2 q=vec2(wall.x*128.+wall.y*9.,wall.y*8.)+bend*1.5, t=vec2(wall.x*211.-wall.y*17.,wall.y*19.)+bend.yx*2.6+.31, e=vec2(.0060,0.);
        float rib=texture2D(field,q).r, ribL=texture2D(field,q-e).r, fine=texture2D(field,t).r, fineL=texture2D(field,t-e*1.6).r;
        float bite=(rib-ribL)*12.+(fine-fineL)*8.;
        vec3 side=normalize(vec3(-p.z,0.,p.x)), slope=normalize(normalize(stood)-side*bite*.55+vec3(0.,(fine-.5)*.5,0.));
        float hollow=1.-vColor.g, altitude=vColor.r;
        // Snow lies where it can: high up, on anything not too steep, and down the gullies in tongues.
        float lie=(altitude-.47-.16*near)*1.25+(slope.y-.66)*1.15+(hollow-.5)*.95+(rib-.5)*.42+(fine-.5)*.60;
        float snow=smoothstep(-.035,.055,lie);
        // Rock in beds that dip a little, over a skirt of forest that gives out raggedly.
        float bed=texture2D(field,vec2(wall.x*5.,wall.y*46.+wall.x*21.+bend.x*1.6)).r;
        vec3 rock=mix(vec3(.115,.112,.125),vec3(.30,.275,.265),smoothstep(.30,.70,bed*.5+rib*.5))*(.72+.56*vColor.g);
        float wooded=smoothstep(.05,-.05,altitude-.27-.35*near+(fine-.5)*.34+(rib-.5)*.3-(slope.y-.6)*.25);
        vec3 forest=mix(vec3(.018,.050,.040),vec3(.050,.105,.062),fine);
        diffuseColor.rgb=mix(mix(rock,forest,wooded),vec3(.86,.91,1.)*(.86+.22*vColor.g),snow*(1.-.85*wooded));
        // The last sun is on the summits after it has left the valley: rose on the snow that faces it.
        float lastSun=alpen*smoothstep(.26,.70,vColor.r)*smoothstep(-.15,.75,dot(slope,normalize(vec3(toward.x,.12,toward.y))));
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(mat3(viewMatrix)*slope);
      `).replace('#include <opaque_fragment>',`
        outgoingLight=outgoingLight*mix(vec3(1.),vec3(.95,.62,.60),lastSun)+lastSun*mix(vec3(.30,.075,.045),vec3(.95,.20,.17),snow);
        #include <opaque_fragment>`).replace('#include <tonemapping_fragment>',`
        float face=.5+.5*dot(normalize(p.xz),toward);
        vec3 air=mix(farHaze,sunHaze,face*face)*vec3(.59,.72,.89);
        float haze=(1.-.45*lastSun)*clamp(.23+.27*distanceBand+.50*(1.-smoothstep(-.05,.64,vColor.r)),0.,.96);
        #include <tonemapping_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,air,haze);`);
  };
  summits(mat);
  // Cull the folded ranges by azimuth. Share all vertex attributes, and
  // use exact bounds per sweep so a downward view can reject every peak.
  const mesh=new T.Group(),sectors=12;
  for(let k=0;k<sectors;k++) {
    const sector=new T.BufferGeometry(),span=n*rows*6/sectors;
    for(const [name,attr] of Object.entries(g.attributes))sector.setAttribute(name,attr);
    const index=new Uint32Array(3*span),bounds=new T.Box3(),p=new T.Vector3();
    for(let band=0;band<3;band++) {
      const start=(band*sectors+k)*span;
      index.set(g.index.array.subarray(start,start+span),band*span);
    }
    for(const i of index)bounds.expandByPoint(p.fromBufferAttribute(g.attributes.position,i));
    sector.setIndex(new T.BufferAttribute(index,1));
    const ball=sector.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    let radius2=0;
    for(const i of index)radius2=Math.max(radius2,p.fromBufferAttribute(g.attributes.position,i).distanceToSquared(ball.center));
    ball.radius=Math.sqrt(radius2);
    const sweep=new T.Mesh(sector,mat);
    sweep.renderOrder=90;sweep.layers.enable(2);          // 2: what the lake mirrors from far off (terrain.js vista)
    mesh.add(sweep);
  }
  scene.add(mesh);
  const time=now=>{
    tint.sunHaze.value.copy(now.sunward);tint.farHaze.value.copy(now.horizonFar);
    tint.toward.value.copy(now.toward);tint.alpen.value=now.fire;
  };
  time.mesh=mesh;
  return time;
}
// Light through the canopy: soft bars standing along the sun, only under trees. The bars sit on a
// repeating patch of world, so they stay put while the rider passes, and fade before they wrap.
function shafts(scene) {
  const count=30,patch=56,g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
  g.setIndex(quad.index);g.setAttribute('position',quad.attributes.position);
  const seeds=new Float32Array(count*4);
  for(let i=0;i<count*4;i++)seeds[i]=(Math.sin(i*127.1+3.7)*43758.5453%1+1)%1;
  g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));g.instanceCount=count;
  const uniforms={light:{value:new T.Vector3(0,1,0)},glow:{value:new T.Color()}};
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`attribute vec4 seed; uniform vec3 light; varying vec2 at; varying float strength;
    void main() {
      vec2 p=mod(seed.xy*${patch}.-cameraPosition.xz+${patch/2}.,${patch}.)-${patch/2}.;
      vec3 root=cameraPosition+vec3(p.x,-3.,p.y),eye=normalize(-vec3(p.x,2.,p.y));
      vec3 across=normalize(cross(light,eye));
      at=vec2(position.x*2.,position.y+.5);
      float away=length(p),into=max(0.,-dot(eye,light));
      strength=smoothstep(5.,12.,away)*(1.-smoothstep(${patch/2-7}.,${patch/2}.,away))*(.45+.55*seed.w)*(.3+.9*into*into);
      gl_Position=projectionMatrix*viewMatrix*vec4(root+light*(at.y*34.-16.)+across*position.x*(.7+2.1*seed.z),1.);
    }`,
    fragmentShader:`uniform vec3 glow; varying vec2 at; varying float strength;
    void main() {
      float side=1.-at.x*at.x;
      gl_FragColor=vec4(glow*(strength*side*side*smoothstep(0.,.42,at.y)*(1.-smoothstep(.5,1.,at.y))),1.);
    }`}));
  mesh.frustumCulled=false;mesh.renderOrder=110;mesh.visible=false;
  scene.add(mesh);
  return now=>{
    const k=Math.max(0,now.cover-.3)/.7*Math.min(1,now.lightPower/3)*(now.moonlit ? .5 : 1);
    mesh.visible=k>.02;
    uniforms.light.value.copy(now.light);
    uniforms.glow.value.copy(now.lightColor).multiplyScalar(.62*k);
  };
}
export function landscape(scene,sun,noise) {
  const dome=atmosphere(scene,sun,noise);
  const ridge=ranges(scene,noise,dome.material.uniforms.field.value),bars=shafts(scene);

  function update(camera) {
    dome.position.copy(camera.position);dome.material.uniforms.twinkle.value=performance.now()*.001%1000;
    ridge.mesh.position.copy(camera.position);
  }
  update.sky=dome.material.uniforms;
  update.time=now=>{ dome.time(now); ridge(now); bars(now); };
  return update;
}
