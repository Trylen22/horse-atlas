// What people put up for the winter (snow.js says when): lights along the barn's gable and eaves, a wreath on the loft door,
// a spruce in the yard with lights and glass balls, and under it something for the horse. Also his breath, and the dog's.
//
// None of the lights is a light. Each is a small card that brings its own glow, all of them in two draws; what they throw
// on the snow and on the boards is painted on, and so is the shade of the tree by day. They come on at dusk with the lamps.
import * as T from 'three';
import {solid,release} from './valley.js';
import {builder,through} from './scenery.js';
import {table} from './terrain.js';
import {snow,frost} from './snow.js';

const {min,max,abs,hypot,sin,cos,atan2,exp,random,round,PI}=Math;
export const TREE=[-.9,-22.3],TALL=7.6;
// The present: where it stands, and the group wonders.js shows and hides.
export const GIFT={at:[1.45,-20.5],g:new T.Group()};

const HUES=[[1,.70,.34],[1,.70,.34],[1,.62,.26],[1,.78,.46]],BALLS=[[.74,.045,.035],[.80,.50,.10],[.70,.74,.80],[.62,.03,.05]];
const SHADED=`#include <tonemapping_fragment>\n#include <colorspace_fragment>`;

export function winter({scene,stable,mats,daylight,horse,dog,mouth,turf,sound,warm}) {
  const s=horse.state,all=new T.Group(),onBarn=new T.Group(),ground=new T.Group();
  const u={frost,clock:through.clock,lit:{value:0},root:{value:new T.Vector3(TREE[0],0,TREE[1])},px:{value:.001},sky:{value:new T.Color()},sun:{value:new T.Vector3(0,1,0)},table};
  let built=false,tree=null,rehearse=0;

  // ── the lights ── look: radius, kind (0 bulb, 1 glass ball, 2 the star), a seed, and how far up the tree it hangs (0: on the barn).
  const bead=new T.ShaderMaterial({name:'Winter lights',uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec3 at,hue; attribute vec4 look; uniform float clock,px,lit; uniform vec3 root; varying vec2 q; varying vec3 c; varying vec3 k;
      void main(){
        vec4 p=modelMatrix*vec4(at,1.);
        if(look.w>0.) {                               // it hangs on a bough, and goes as the boughs go (trees.js)
          float bend=look.w*look.w;
          p.x+=.16*bend*sin(clock*.9+root.x*.11+root.z*.07)+.045*sin(clock*2.6+dot(p.xyz,vec3(.9,1.3,1.1)));
          p.y+=.03*sin(clock*2.1+dot(p.xyz,vec3(1.2,.7,.9)));
        }
        vec4 e=viewMatrix*p; float d=-e.z,ball=step(.5,look.y),star=step(1.5,look.y),r=max(look.x,d*px*(ball>.5?.5:1.1)),reach=star>.5?5.:ball>.5?1.:1.+6.*lit;
        q=position.xy*2.*reach; c=hue; k=vec3(look.y,lit*(.80+.20*sin(clock*(.7+1.1*fract(look.z*7.))+look.z*40.)),min(1.,look.x*look.x/(r*r)*2.));
        e.xy+=position.xy*2.*reach*r; e.z+=.10; gl_Position=projectionMatrix*e;
      }`,
    fragmentShader:`uniform vec3 sky,sun; uniform float lit; varying vec2 q; varying vec3 c,k;
      void main(){
        float d=length(q);
        if(k.x>1.5) {                                 // the star: five points, gold by day
          float a=abs(mod(atan(q.x,q.y)+.6283,1.2566)-.6283),edge=.46/max(.30,cos(a)*.46+sin(a)*1.05)*1.05,body=smoothstep(edge+.08,edge-.02,d/1.5);
          float ray=exp(-d*1.15)*(1.+.7*pow(max(abs(q.x),abs(q.y))/max(d,.01),24.));
          gl_FragColor=vec4(mix(vec3(.86,.62,.22)*(sky*.8+.2),vec3(1.,.90,.62),k.y)*body+vec3(1.,.72,.36)*ray*k.y*.62*(1.-smoothstep(3.6,5.,d)),body); return;
        }
        if(k.x>.5) {                                  // glass: the sky in the top of it, the bulbs in the side
          if(d>1.)discard; vec3 n=vec3(q,sqrt(1.-d*d)); float edge=1.-smoothstep(.86,1.,d);
          float over=.5+.5*n.y,spark=pow(max(0.,dot(n,normalize(vec3(-.38,.62,.70)))),42.),warm=pow(max(0.,dot(n,normalize(vec3(.62,-.10,.62)))),16.)+pow(max(0.,dot(n,normalize(vec3(-.70,-.35,.5)))),22.);
          vec3 col=c*(sky*(.30+.95*over)+vec3(.30,.20,.10)*lit)+sky*spark*.8+vec3(1.,.72,.38)*warm*lit*.75+sky*.10*pow(1.-n.z,2.);
          gl_FragColor=vec4(col*edge,edge); return;
        }
        float core=1.-smoothstep(.75,1.1,d),on=k.y;
        vec3 halo=c*(.55*exp(-d*.95)+.22*exp(-d*d*.10))*on*(1.-smoothstep(4.8,7.,d));
        gl_FragColor=vec4(mix(vec3(.80,.74,.62)*sky,mix(c,vec3(1.,.95,.84),.62)*1.05,on)*core*k.z+halo*mix(1.,k.z,.55),core*k.z);
      }`});
  function beads(parent,list) {
    const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);g.index=quad.index;g.setAttribute('position',quad.attributes.position);
    for(const [name,size,get] of [['at',3,b=>b.at],['look',4,b=>b.look],['hue',3,b=>b.hue]])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(list.flatMap(get)),size));
    g.instanceCount=list.length;const m=new T.Mesh(g,bead);m.frustumCulled=false;m.renderOrder=6;parent.add(m);return m;
  }
  const bulb=(x,y,z,up=0,r=.028)=>({at:[x,y,z],look:[r,0,random(),up],hue:HUES[random()*4|0]});
  const wire=(parent,lines)=>{const m=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3)),new T.LineBasicMaterial({color:0x1d2320}));parent.add(m);return m;};

  // Along the barn: up one side of the gable and down the other, then back under both eaves, in shallow swags from hook to hook.
  function string(list,lines,a,b,hooks,each,sag) {
    let last=null;const n=hooks*each;
    for(let i=0;i<=n;i++) {
      const t=i/n,h=(i%each)/each,p=[0,1,2].map(k=>a[k]+(b[k]-a[k])*t);p[1]-=sag*4*h*(1-h);
      if(last)lines.push([last,p]);last=p;list.push(bulb(p[0],p[1]-.045,p[2]));
    }
  }
  function barn() {
    const list=[],lines=[];
    for(const q of [-1,1]) {
      string(list,lines,[q*.10,7.02,.76],[q*5.52,3.70,.76],6,4,.10);
      string(list,lines,[q*5.60,3.72,.60],[q*5.60,3.72,-9.8],8,4,.12);
    }
    // The wreath on the loft door: a ring of short sprigs, each way out and a little round, berries, and a bow.
    const b=builder(onBarn),y=5.24,z=.47,R=.50;
    for(let i=0;i<96;i++){const a=i*2.39996,r=R+.09*sin(i*5.1),turn=a+PI/2+(i%2?1:-1)*(.45+.5*random());b.part('cone',r*cos(a),y+r*sin(a),z+.05*(i%3),.052,.24+.08*random(),.052,[0x1f4a2c,0x2c6138,0x183d28][i%3],turn-PI/2,0,(random()-.5)*.7);}
    for(let i=0;i<15;i++){const a=i*2.39996+.4;b.part('sphere',(R+.05*sin(i*3))*cos(a),y+(R+.05*sin(i*3))*sin(a),z+.17,.036,.036,.036,0xb3201c);}
    for(const q of [-1,1]){b.box(q*.13,y-R+.03,z+.19,.23,.13,.05,0xb01f22,q*.35);b.box(q*.07,y-R-.17,z+.17,.085,.32,.02,0x98181c,q*.24);}
    b.box(0,y-R+.02,z+.21,.09,.10,.07,0x8c1519);
    b.finish();
    for(let i=0;i<14;i++){const a=i*PI/7+.2;list.push(bulb(R*cos(a),y+R*sin(a),z+.20,0,.017));}
    beads(onBarn,list);wire(onBarn,lines);
    // The boards under the string, lit by it.
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-5.0,4.02,.45, 5.0,4.02,.45, 0,7.05,.45],3));
    const wash=new T.Mesh(g,new T.ShaderMaterial({name:'Lit boards',uniforms:u,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 q; void main(){q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float lit; varying vec2 q; void main(){float d=(7.05-.61*abs(q.x)-q.y)*.854; gl_FragColor=vec4(vec3(.42,.15,.055)*lit*(exp(-d*1.7)*.75+.10),1.);}'}));
    wash.renderOrder=5;wash.userData.night=true;onBarn.add(wash);
  }

  // ── the spruce ── One of the valley's own, close to: the same boughs and the same wind, but it never turns into a picture.
  function spruce() {
    const g=new T.Group(),h=TALL,[x,z]=TREE;g.position.set(0,0,0);
    const needles=mats.pine.clone(),key=mats.pine.customProgramCacheKey()+'yard';
    needles.color=mats.pine.color;needles.customProgramCacheKey=()=>key;
    needles.onBeforeCompile=(sh,r)=>{mats.pine.onBeforeCompile(sh,r);sh.vertexShader=sh.vertexShader.replace(/smoothstep\([\d.]+,[\d.]+,distance\(cameraPosition\.xz,root\.xz\)\)/,'smoothstep(420.,480.,distance(cameraPosition.xz,root.xz))');};
    const leaf=builder(g,needles),wood=builder(g);
    leaf.part('pineLeaf0',x,-.55,z,h*1.12,h,h*1.12,new T.Color(0x1d4a35),0,.6);leaf.finish();wood.part('pineWood0',x,-.55,z,h,h,h,0x4a3526,0,.6);wood.finish();
    // Where the boughs end at a height (conifer in trees.js: skirt, full and droop of its first kind).
    const list=[],out=up=>{const t=min(1,max(0,(up-.25)/.705))**1.075;return {r:(.235*(1-t)**.86+.016)*1.12*h,drop:.235*(1-t)**.86*.42*(1-.75*t)*h};};
    const hang=(up,a,k,r)=>{const o=out(up);return [x+o.r*k*cos(a),-.55+up*h-o.drop*k*k+r,z-o.r*k*sin(a)];};
    for(let i=0,n=190;i<n;i++){const t=i/(n-1),up=.275+.66*t**.86,a=t*2*PI*9.5;list.push({at:hang(up,a,.80+.10*sin(i*2.7),-.02),look:[.030,0,random(),up],hue:HUES[i%4]});}
    for(let i=0,n=58;i<n;i++){const t=(i+.5)/n,up=.27+.60*t**.92,a=i*2.39996+.3;list.push({at:hang(up,a,.84,-.09),look:[.070+.030*((i*7%5)/5)-.022*t,1,random(),up],hue:BALLS[i%4]});}
    list.push({at:[x,-.55+1.045*h,z],look:[.20,2,.3,1],hue:[1,.8,.4]});
    beads(g,list);
    // Two paintings on the ground: its shade by day, laid out from the sun, and the glow on the snow by night.
    const flat=new T.PlaneGeometry(1,1).rotateX(-PI/2),lay=(name,vertexShader,fragmentShader,more)=>{const m=new T.Mesh(flat,new T.ShaderMaterial({name,uniforms:u,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader,fragmentShader,...more}));m.frustumCulled=false;ground.add(m);return m;};
    const soft='uniform sampler2D table; float soft(vec2 p){ vec2 a=floor(p),f=fract(p); return textureLod(table,(a+f*f*(3.-2.*f)+.5)/128.,0.).r; }';
    shade=lay('Tree shade',`uniform vec3 sun,root; varying vec2 q; varying float len;
      void main(){ vec2 l=sun.xz/max(.001,length(sun.xz)); len=min(46.,${(h*.98).toFixed(2)}*length(sun.xz)/max(.05,sun.y)); q=vec2(position.x*5.2,mix(-2.4,len+.4,position.z+.5));
        vec2 at=root.xz-l*q.y+vec2(-l.y,l.x)*q.x; gl_Position=projectionMatrix*viewMatrix*vec4(at.x,.022,at.y,1.); }`,
      `${soft} uniform float dark; varying vec2 q; varying float len;
      void main(){
        // Tiers of boughs: a cone with a ragged edge, open at the foot where only the trunk stands.
        float t=clamp(q.y/max(1.,len),0.,1.),tier=fract(t*8.+.25*soft(q*2.)),wide=2.02*pow(1.-max(0.,(t-.17)/.83),.92)*(.76+.34*(1.-tier))*smoothstep(.02,.20,t+.05)+.10,edge=abs(q.x)+.55*(soft(q*3.1+7.)-.5)+.25*(soft(q*9.)-.5);
        float blur=.06+.30*t,a=(1.-smoothstep(wide-blur,wide+blur,edge))*smoothstep(1.02,.94,q.y/max(1.,len))*smoothstep(-.6,.1,q.y);
        float foot=1.-smoothstep(.3,2.3,length(q));
        gl_FragColor=vec4(.10,.155,.27,min(.62,dark*max(a*(.80+.25*soft(q*5.)),.55*foot)));
      }`,{uniforms:{...u,dark}});
    shade.renderOrder=0;
    glow=lay('Glow on the snow',`varying vec2 q; void main(){ q=vec2(position.x*34.-6.,position.z*25.-19.5); gl_Position=projectionMatrix*viewMatrix*vec4(q.x,.03,q.y,1.); }`,
      `${soft} uniform float lit; uniform vec3 root; varying vec2 q;
      void main(){
        float d=length(q-root.xz),k=.60*exp(-max(0.,d-.9)*.42)*smoothstep(-.4,1.5,d);
        vec2 b=vec2(max(0.,abs(q.x+9.)-4.6),max(0.,q.y+25.6)); k+=.24*exp(-length(b)*.40)*smoothstep(-26.2,-25.5,q.y);
        k*=(.86+.28*soft(q*1.7))*(1.-smoothstep(12.,17.,length(q-vec2(-6.,-19.5)))); gl_FragColor=vec4(vec3(1.,.60,.27)*k*lit*.62,1.);
      }`,{blending:T.AdditiveBlending});
    glow.renderOrder=1;glow.userData.night=true;
    all.add(g,ground);tree=g;
  }
  let shade,glow;const dark={value:0};

  // ── the present ── A box in brown paper with a red ribbon, and a carrot tied on top.
  const treat=new T.Group();let eaten=0,plain;
  function present() {
    const g=GIFT.g;plain=new T.MeshLambertMaterial({emissive:0xffffff});const b=builder(g,plain),c=builder(treat,plain),red=0xb5221f;
    g.position.set(GIFT.at[0],0,GIFT.at[1]);g.rotation.y=.42;
    b.box(0,.19,0,.62,.38,.46,0xb98a58);b.box(0,.385,0,.645,.05,.485,0xc49763);
    b.box(0,.20,0,.085,.392,.492,red);b.box(0,.20,0,.652,.392,.075,red);b.box(0,.412,0,.087,.008,.492,red);b.box(0,.412,0,.652,.008,.077,red);
    for(let i=0;i<9;i++)c.part('cone',.27-.012*i,.468-.003*i,0,.047-.0042*i,.11,.047-.0042*i,i%2?0xe8781c:0xdc6a14,PI/2+.03);       // rings, so it tapers and creases
    c.part('cone',.20,.46,0,.046,.42,.046,0xe57519,PI/2+.02);
    for(let i=0;i<9;i++)c.part('cone',.24,.47,0,.012,.20+.05*(i%3),.012,i%2?0x3f7d2c:0x5a9a38,-PI/2+.55*(i%3-1)*.6,.42*(i/3|0)-.42);
    for(const q of [-1,1]){c.box(q*.045,.525,q*.012,.12,.05,.045,red,q*.5);c.box(q*.04,.50,.075,.03,.012,.13,red,0,q*.4);}c.box(0,.508,0,.05,.05,.06,0x8f1618);
    b.finish(true);c.finish(true);g.add(treat);
    // The hollow it has made in the snow.
    const flat=new T.Mesh(new T.PlaneGeometry(1.5,1.3).rotateX(-PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{dark},vertexShader:'varying vec2 q; void main(){q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float dark; varying vec2 q; void main(){float d=length(max(vec2(0.),abs(q)-vec2(.36,.30))); gl_FragColor=vec4(.10,.155,.27,(.25+.5*dark)*exp(-d*d*22.));}'}));
    flat.position.y=.02;g.add(flat);scene.add(g);
  }

  // Put up the first time it is winter, behind the loading screen or when the button is pressed; then only shown and hidden.
  const body=new T.Group();
  snow.heard(on=>{
    if(on && !built){built=true;barn();spruce();present();scene.add(all);stable.add(onBarn);warm([all,onBarn,GIFT.g]);daylight.onTime(time);rehearse=2;}
    all.visible=onBarn.visible=GIFT.g.visible=on;
    release(body);body.userData.contacts=[];if(on){solid(body,TREE[0],TREE[1],.55,.55);solid(body,GIFT.at[0],GIFT.at[1],.72,.62,.42);}
  });
  function time(now) {
    const a=now.ambient,b=now.ambientMorning;u.lit.value=now.lamps;
    u.sky.value.setRGB(a.r/b.r,a.g/b.g,a.b/b.b).multiplyScalar(.95);
    u.sun.value.copy(now.light);plain?.emissive.setRGB(.055,.026,.008).multiplyScalar(now.lamps);dark.value=.86*now.shade*(now.moonlit?.55:1);
  }

  // ── breath ── Standing, slow and easy; at speed, once a stride, and more of it the harder he works.
  const nose=new T.Vector3();let next=1.2,stride=0,dogs=2,work=0;
  function breathe(dt) {
    const v=abs(s.v),dx=cos(s.yaw),dz=-sin(s.yaw);work+=((v>4?1:v>1.5?.45:0)-work)*(1-exp(-dt*(v>1.5?.25:.08)));
    const passed=s.phase%1<stride-.5;stride=s.phase%1;
    if(s.swim>.5 || s.crash || s.flight)next=max(next,.6);
    else if(v>4.5?passed:(next-=dt)<0) {
      next=3.3-1.7*work+.5*random();
      if(mouth()?.getWorldPosition(nose)){const on=.10+.022*v;nose.x+=dx*on;nose.z+=dz*on;turf.breath(nose,dx,dz,v*.86*(s.v<0?-1:1),v>4.5?.35:.35+.6*work);}
    }
    if(dog.ready && !dog.state.swim && dog.muzzle && (dogs-=dt)<0) {
      const D=dog.state;dogs=.9+.7*random();if(hypot(D.x-s.x,D.z-s.z)<25){dog.muzzle(nose);turf.breath(nose,cos(D.yaw),-sin(D.yaw),abs(D.v)*.92,.05);}
    }
  }
  function update(dt,camera,height) {
    if(!built || !snow.on)return;
    for(const o of [glow,...onBarn.children.filter(c=>c.userData.night)])o.visible=u.lit.value>.004 || rehearse>0;
    if(rehearse>0)rehearse--;
    u.px.value=2*Math.tan(camera.fov*PI/360)/height;
    shade.visible=dark.value>.01;
    if(!(dt>0))return;
    breathe(dt);
    // Left alone beside it he will put his head down (forage.js), and then the carrot is his.
    const I=horse.idle;
    if(!eaten && I.id===17 && I.t>1.7 && hypot(s.x+1.42*cos(s.yaw)-GIFT.at[0],s.z-1.42*sin(s.yaw)-GIFT.at[1])<1.15){eaten=1;treat.visible=false;sound();}
  }
  return {update,all,onBarn,treat,uniforms:u,get tree(){return tree;},get eaten(){return !!eaten;}};
}
