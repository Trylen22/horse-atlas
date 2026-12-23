// Walt's rowing boat, adrift in the middle of the lake. The dog gets in and the horse tows him ashore, once. Where it
// is left is in story2.moments.boat. The water is at -1; the boat follows its rope and nothing else.
import * as T from 'three';
import {ground,solid,release} from './valley.js';
import {builder} from './scenery.js';
import {story2} from './story.js';
import {saveStory} from './world.js';

const {hypot,atan2,min,max,PI,sin,cos,abs,exp}=Math;
export const ADRIFT=[-252,-1114,.5];
const WATER=-1,ROPE=2.6,BOW=1.75,HOLD=[.98,.27];               // metres; where in the boat he sits: along, up
const wrap=a=>atan2(sin(a),cos(a));

export function boat({scene,dog,horse,say,once,busy,talking,quests,seen,camera,filmed,splash,sound}) {
  const s=horse.state,D=dog.state,kept=story2.moments??={},o={x:0,z:0,yaw:0,mode:'rest',t:0,v:0},api={asking:false,get towing(){return o.mode==='tow';},get fish(){return fish;}};
  [o.x,o.z,o.yaw]=Array.isArray(kept.boat) && kept.boat.every(Number.isFinite)?kept.boat:ADRIFT;
  const g=new T.Group();g.visible=false;scene.add(g);
  {
    const b=builder(g),paint=0xb8483a,trim=0xf0e6cf,wood=0xb58a58;
    for(let i=0;i<9;i++) {
      const u=(i-4)/4,w=.64*(1-.72*abs(u)**2.2),x=u*BOW;
      for(const q of [-1,1]){b.box(x,.14,q*w,.46,.44,.07,paint,0,q*u*abs(u)*.55);b.box(x,.38,q*(w+.02),.47,.07,.11,trim,0,q*u*abs(u)*.55);}
      b.box(x,-.05,0,.46,.08,w*2,0x8a6a45);
    }
    for(const x of [-.95,.05,.98])b.box(x,.24,0,.26,.05,1.02-.3*abs(x),wood);
    b.part('pole',-.45,.5,.12,.018,2.3,.018,0x5a3d26,.95,.12);                   // his rod, over the stern
    b.part('pole',.45,.12,.24,.13,.22,.13,0x9aa3a4);b.part('pole',.45,.235,.24,.11,.01,.11,0x4a3524);   // worms
    b.finish(true);
    const c=document.createElement('canvas');c.width=512;c.height=112;const k=c.getContext('2d');k.fillStyle='#f6ecd6';k.font='600 92px Georgia,serif';k.textAlign='center';k.textBaseline='middle';k.fillText('MARTHA',256,60);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    for(const q of [-1,1]){const m=new T.Mesh(new T.PlaneGeometry(.86,.19),new T.MeshLambertMaterial({map,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(0,.17,q*.682);if(q<0)m.rotation.y=PI;g.add(m);}
  }
  // the rope: eight short lengths, hanging
  const N=8,strand=new T.InstancedMesh(new T.CylinderGeometry(.017,.017,1,5),new T.MeshLambertMaterial({color:0xcdb98f}),N);strand.frustumCulled=false;strand.visible=false;scene.add(strand);
  const A=new T.Vector3(),B=new T.Vector3(),P=new T.Vector3(),Q=new T.Vector3(),M=new T.Matrix4(),R=new T.Quaternion(),UP=new T.Vector3(0,1,0),ONE=new T.Vector3(1,1,1);
  const tail=()=>[s.x-cos(s.yaw)*1.35,s.z+sin(s.yaw)*1.35];
  function rope() {
    const [x,z]=tail();A.set(x,WATER+.12,z);B.set(o.x+cos(o.yaw)*BOW,g.position.y+.3,o.z-sin(o.yaw)*BOW);
    const slack=max(.05,.5-A.distanceTo(B)*.12);P.copy(A);
    for(let i=1;i<=N;i++){const k=i/N;Q.copy(A).lerp(B,k);Q.y-=slack*4*k*(1-k);R.setFromUnitVectors(UP,A.copy(Q).sub(P).normalize());M.compose(B.clone().copy(P).add(Q).multiplyScalar(.5),R,ONE.set(1,P.distanceTo(Q),1));strand.setMatrixAt(i-1,M);P.copy(Q);A.set(x,WATER+.12,z);}
    strand.instanceMatrix.needsUpdate=true;
  }
  // nobody swims through it while it lies still
  const base=new T.Group();
  function moor(){release(base);base.userData.contacts=[];base.position.set(o.x,0,o.z);const c=abs(cos(o.yaw)),n=abs(sin(o.yaw));solid(base,0,0,3.3*c+1.2*n,3.3*n+1.2*c,.7);}
  function cast(){release(base);base.userData.contacts=[];}
  moor();

  // ── the fish ──
  let fish=null;
  function leap() {
    const f=new T.Group(),skin=new T.MeshStandardMaterial({color:0x6f7f5c,roughness:.35}),pale=new T.MeshStandardMaterial({color:0xd8cfa6,roughness:.4}),dark=new T.MeshBasicMaterial({color:0x14160f}),ball=new T.SphereGeometry(1,14,10);
    const add=(m,x,y,z,a,b,c)=>{const e=new T.Mesh(ball,m);e.position.set(x,y,z);e.scale.set(a,b,c);f.add(e);return e;};
    add(skin,0,0,0,.42,.15,.085);add(pale,.03,-.045,0,.36,.11,.078);add(skin,-.46,.07,0,.13,.045,.02).rotation.z=-.7;add(skin,-.46,-.07,0,.13,.045,.02).rotation.z=.7;add(skin,-.03,.15,0,.13,.07,.015);
    for(const q of [-1,1]){add(pale,.29,.045,q*.062,.032,.032,.018);add(dark,.3,.046,q*.075,.017,.017,.01);}
    const lip=add(pale,.39,-.035,0,.055,.02,.05);
    scene.add(f);fish={g:f,t:0,lip,mode:'up'};sound('splash',.25,1.5);
  }
  const beside=(along,out)=>[o.x+cos(o.yaw)*along+sin(o.yaw)*out,o.z-sin(o.yaw)*along+cos(o.yaw)*out];
  function swimfish(dt) {
    if(!fish)return;const f=fish;f.t+=dt;
    if(f.mode==='up') {                                        // over the water in an arc, level with the boat
      const k=min(1,f.t/1.05),[x,z]=beside(-1.6+3.1*k,1.75);f.g.position.set(x,WATER-.35+1.5*sin(k*PI),z);f.g.rotation.set(0,o.yaw,1.1*cos(k*PI));
      if(k===1){f.mode='talk';f.t=0;splash({x,z});const him=v=>v.copy(f.g.position).setY(WATER+.75);say('A fish','Is Walt coming? I’ve grown.',him,.5);say('The dog','He isn’t. It’s my boat now.',null,.5);say('A fish','What size are you?',him,.5);}
    } else if(f.mode==='talk') {
      const [x,z]=beside(1.05,1.6);f.g.position.set(x,WATER-.12+.18*min(1,f.t*2)+.03*sin(f.t*3),z);f.g.rotation.set(0,o.yaw+.55+.35*sin(f.t*.7),.6);f.lip.position.y=-.045+.014*sin(f.t*13);
      if(f.t>1 && !talking()){f.mode='down';f.t=0;}
    } else {f.g.position.y-=dt*.9;f.g.rotation.z-=dt*2;if(f.t>.9){splash({x:f.g.position.x,z:f.g.position.z});f.g.removeFromParent();fish=null;}}
  }

  // ── what the camera sees ──
  const low=(x,z,h)=>max(WATER,ground(x,z))+h;
  function spot() {                                           // over his shoulder, at the boat
    const from=k=>()=>{const u=o.x-s.x,w=o.z-s.z,l=hypot(u,w)||1,r=(4.6-k)*max(1,.9/camera.aspect),x=s.x-u/l*r+w/l*2.5,z=s.z-w/l*r-u/l*2.5;return {pos:new T.Vector3(x,low(x,z,1.75),z),look:new T.Vector3(o.x*.72+s.x*.28,WATER+.35,o.z*.72+s.z*.28),fov:40-3*k};};
    filmed({from:from(0),to:from(1),secs:5.6,easeIn:.7});
  }
  function along(secs,side,ahead,r,on=1.3) {                         // beside the two of them as they go
    const from=k=>()=>{const wide=max(1,1.15/camera.aspect),x0=(o.x*on+s.x*(2-on))/2,z0=(o.z*on+s.z*(2-on))/2,q=(r-k)*wide,x=x0+sin(o.yaw)*side*q+cos(o.yaw)*ahead,z=z0+cos(o.yaw)*side*q-sin(o.yaw)*ahead;return {pos:new T.Vector3(x,low(x,z,1.15),z),look:new T.Vector3(x0,WATER+.5,z0),fov:42};};
    filmed({from:from(0),to:from(.7),secs,easeIn:.7});
  }

  // ── aboard ──
  const hop=new T.Vector3(),sit=new T.Vector3();let hopped=0,guide=null;
  function ride(group,state) {
    sit.set(HOLD[0],HOLD[1],0).applyEuler(g.rotation).add(g.position);const k=min(1,hopped/.65);
    group.position.copy(hop).lerp(sit,k);group.position.y+=.75*sin(k*PI);group.rotation.set(0,o.yaw+PI/2,k<1?0:-g.rotation.x);
    Object.assign(state,{x:group.position.x,z:group.position.z,yaw:o.yaw,v:0});
  }
  function off(line) {
    if(dog.ride===ride) {
      dog.ride=null;const c=cos(s.yaw),n=sin(s.yaw);dog.jump(s.x-c*1.9+n*1.5,s.z+n*1.9+c*1.5,s.yaw);
      if(line)say('The dog','I steered really well.',null,.8);
    }
    if(guide && dog.guide===guide)dog.guide=null;guide=null;strand.visible=false;o.mode='rest';o.v=0;o.t=0;kept.boat=[+o.x.toFixed(2),+o.z.toFixed(2),+o.yaw.toFixed(3)];saveStory();moor();
  }
  function idle(){api.asking=true;const b=busy();api.asking=false;return !b;}
  function update(dt) {
    const free=o.mode==='rest' && quests.on && !quests.cur && !story2.ending && story2.mare.where!=='following' && !dog.active && !dog.post && !dog.guide && !dog.ride && !talking() && idle();
    const d=hypot(o.x-s.x,o.z-s.z);g.visible=d<260;o.t+=dt;
    const stop=!!quests.cur || quests.busy || story2.ending || story2.mare.where==='following' || dog.active || !!s.crash;
    if(o.mode==='rest') {
      if(free && !seen.boat && s.swim>.8 && d<24 && dog.ready && hypot(D.x-s.x,D.z-s.z)<18 && o.t>3){o.mode='seen';o.t=0;spot();say('The dog','That’s Walt’s boat. He untied it and forgot to get in.',null,1);}
    } else if(o.mode==='seen') {
      if(stop || d>45 || s.swim<.3)off();
      else if(!talking() || o.t>5) {
        if(!guide){guide={x:o.x,z:o.z,v:5.2};cast();}if(dog.guide!==guide)dog.guide=guide;const [x,z]=beside(.6,1.1),[u,w]=beside(.6,-1.1),near=hypot(D.x-x,D.z-z)<hypot(D.x-u,D.z-w);[guide.x,guide.z]=near?[x,z]:[u,w];
        if(hypot(D.x-guide.x,D.z-guide.z)<2) {
          dog.guide=guide=null;hop.set(D.x,dog.height(),D.z);hopped=0;dog.ride=ride;once('boat');sound('wood',.35);splash({x:D.x,z:D.z});
          o.mode='tow';o.t=0;o.v=0;along(8.5,1,1.2,5.4);say('The dog','I’ve tied us to your tail. Don’t ask how.',null,1.2);
        } else if(o.t>25)off();
      }
    } else {
      hopped+=dt;
      // The bow is drawn along the rope, and the boat swings in behind it.
      const [x,z]=tail(),bx=o.x+cos(o.yaw)*BOW,bz=o.z-sin(o.yaw)*BOW,l=hypot(x-bx,z-bz),over=max(0,l-ROPE);
      o.v+=(min(5.2,over*2.2)-o.v)*min(1,dt*2.5);
      const pull=o.v*dt;if(l>.2 && pull>0){const turn=wrap(atan2(-(z-o.z),x-o.x)-o.yaw);o.yaw+=turn*(1-exp(-dt*.75*min(3,o.v)));o.x+=(x-bx)/l*pull;o.z+=(z-bz)/l*pull;}
      strand.visible=o.t>.7;
      if((o.wash=(o.wash??0)-dt*min(1,o.v/2))<0){o.wash=.5;const [u,w]=beside(-1.5,0);splash({x:u,z:w});}
      if(!o.met && o.t>17 && o.v>1 && !talking() && idle() && ground(...beside(0,1.7))<-1.9){o.met=true;leap();along(11.5,1,.2,4.9,1.75);}
      if(stop)off();
      else if(ground(o.x+cos(o.yaw)*1.2,o.z-sin(o.yaw)*1.2)>-1.42 || (!s.swim && (o.dry=(o.dry??0)+dt)>2.5) || l>30)off(true);
    }
    swimfish(dt);
    const t=performance.now()/1000,dry=ground(o.x,o.z)>-1.15;
    g.position.set(o.x,max(WATER,ground(o.x,o.z)+.1)+(dry?0:.045*sin(t*1.1)),o.z);g.rotation.set(dry?.06:.045*sin(t*.9)+(o.mode==='tow'?.03*sin(t*2.7):0),o.yaw,dry?0:.03*sin(t*1.3)+.02*min(3,o.v),'YXZ');
    if(strand.visible)rope();
  }
  Object.assign(api,{update,o});return api;
}
