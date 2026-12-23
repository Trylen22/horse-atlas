// The dog's seven bones. He buried one at each of the seven places no mission goes to, and has forgotten where. He says
// where he thinks one is, digs it up when they get there, and builds something out of them at the farm.
// Not a mission: no clock, no way to lose, and it waits whenever a mission is on. What is found is in story2.moments.bones.
import * as T from 'three';
import {ground,solid} from './valley.js';
import {story2} from './story.js';
import {saveStory,region,obstacles} from './world.js';

const {hypot,atan2,min,max,PI,sin,cos,abs,random}=Math;
export const SPOTS={
  pump:[429,-380,'One’s at the windpump, between the mill and the orchard. The cows saw me do it.','Still here. You can trust a cow.'],
  siding:[1064,-865,'One’s at the Siding, out past the orchard. I was waiting for a train and I got bored.','The train came. I was busy.'],
  mine:[-144,-1621,'One’s at the old mine, north of the lake. Somebody had already started the hole.','This is my best hole. Don’t look in the other one.'],
  camp:[354,-1306,'One’s at the oak camp, east of the lake. They told me to stay. I stayed, and I dug.','It’s a tent peg. No. No, it’s a bone.'],
  creek:[906,-1210,'One’s beside Willow Creek, north of the Siding. I tried burying it in the water first.','It’s gone soggy. I like soggy.'],
  upper:[1072,-1876,'One’s in the Upper Meadow, north of the creek. It’s under a flower.','It was this flower. I said it was a flower.'],
  ridge:[-303,-2496,'One’s up on Granite Ridge, at the top of the valley. I wanted it near the moon.','You can see everything I’ve ever peed on from up here.'],
};
export const STATUE=[9,-43.5,2.6];   // outside the farm gate, looking up the road he comes home by
const COUNT=['','one','two','three','four','five','six','seven'],IDS=Object.keys(SPOTS);

const ivory=new T.MeshStandardMaterial({color:0xf0e6cb,roughness:.7}),soil=new T.MeshStandardMaterial({color:0x5b3f2a,roughness:1});
const knob=new T.SphereGeometry(1,12,9),shaft=new T.CylinderGeometry(1,1,1,12);
// A bone the way a dog would draw one, along x.
function bone(long=.34,thick=.028) {
  const g=new T.Group(),add=(geo,x,y,a,b,c)=>{const o=new T.Mesh(geo,ivory);o.position.set(x,y,0);o.scale.set(a,b,c);o.castShadow=true;g.add(o);return o;};
  add(shaft,0,0,thick,long*.86,thick).rotation.z=PI/2;
  for(const q of [-1,1])for(const r of [-1,1])add(knob,q*long*.46,r*thick*1.05,thick*1.5,thick*1.45,thick*1.4);
  return g;
}

export function bones({scene,dog,horse,sound,say,aside,busy,talking,quests,filmed,camera,seen}) {
  const s=horse.state,D=dog.state,found=seen.bones??=[],left=()=>IDS.filter(id=>!found.includes(id));
  const far=(x,z,p=s)=>hypot(p.x-x,p.z-z),away=(id,p)=>far(SPOTS[id][0],SPOTS[id][1],p);

  // ── a patch of turned earth at each spot, a hole once he has been at it ──
  const patch={};
  for(const id of IDS) {
    const [x,z]=SPOTS[id],g=new T.Group(),lump=(u,w,a,b,c)=>{const o=new T.Mesh(knob,soil);o.position.set(u,0,w);o.scale.set(a,b,c);o.receiveShadow=true;g.add(o);return o;};
    g.position.set(x,ground(x,z),z);g.visible=false;scene.add(g);
    const heap=lump(0,0,.46,.15,.4);lump(.3,.24,.16,.09,.14);lump(-.34,.12,.14,.08,.16);
    const pit=new T.Mesh(new T.CircleGeometry(.3,20),new T.MeshBasicMaterial({color:0x1d130c}));pit.rotation.x=-PI/2;pit.position.y=.045;pit.visible=false;g.add(pit);
    patch[id]={g,heap,dug(){heap.position.set(-.5,0,.1);heap.scale.set(.34,.2,.42);pit.visible=true;}};
    if(found.includes(id))patch[id].dug();
  }

  // ── what he is making ──
  const work=new T.Group();work.position.set(STATUE[0],ground(STATUE[0],STATUE[1]),STATUE[1]);work.rotation.y=STATUE[2];work.visible=false;scene.add(work);
  const LEG=.62,parts=[[.42,LEG/2,.17,0,0,PI/2],[-.42,LEG/2,-.17,0,0,PI/2],[.42,LEG/2,-.17,0,0,PI/2],[-.42,LEG/2,.17,0,0,PI/2],[0,LEG+.06,0,0,0,0],[.66,LEG+.36,0,0,0,.95],[-.68,LEG+.27,0,0,0,-.85]]
    .map(([x,y,z,a,b,c],i)=>{const o=bone([LEG,LEG,LEG,LEG,1.1,.62,.5][i],i===4?.075:i===5?.07:.05);o.position.set(x,y,z);o.rotation.set(a,b,c);o.visible=false;work.add(o);return o;});
  // The head goes on with the last of them, and it is only a head because he says so.
  const nose=new T.Mesh(knob,new T.MeshStandardMaterial({color:0x17181a,roughness:.35}));nose.scale.setScalar(.05);nose.position.set(.94,LEG+.6,0);nose.visible=false;work.add(nose);
  const build=()=>{parts.forEach((o,i)=>{o.visible=i<found.length;});nose.visible=found.length===IDS.length;if(found.length>3 && !stands){stands=true;solid(work,0,0,1.3,.6,1.2);}};let stands=false;build();

  // ── earth in the air ──
  const N=70,bits=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0x5b3f2a,size:.07}));
  const P=new Float32Array(N*3).fill(-99),V=new Float32Array(N*3);let next=0,air=0;
  bits.geometry.setAttribute('position',new T.BufferAttribute(P,3));bits.frustumCulled=false;bits.visible=false;scene.add(bits);
  function throwEarth(x,y,z,yaw,n) {                           // out behind him, between his back legs
    air=1.4;bits.visible=true;
    while(n--){const i=3*(next++%N),a=yaw+PI+(random()-.5)*.9,f=1.2+random()*2.2;P[i]=x;P[i+1]=y+.06;P[i+2]=z;V[i]=cos(a)*f;V[i+1]=1.6+random()*1.9;V[i+2]=-sin(a)*f;}
  }
  function falling(dt) {
    if(air<=0)return;
    air-=dt;for(let i=0;i<N*3;i+=3){V[i+1]-=9.8*dt;for(let k=0;k<3;k++)P[i+k]+=V[i+k]*dt;}
    bits.geometry.attributes.position.needsUpdate=true;if(air<=0){bits.visible=false;P.fill(-99);}
  }

  // ── digging one up ──
  const prize=bone(.3,.026),mouth=new T.Vector3(),hole=new T.Vector3();prize.visible=false;scene.add(prize);
  let dig=null,guide=null,held=0,clue=0,smelt=null;
  const letGo=()=>{if(guide && dog.guide===guide)dog.guide=null;guide=null;};
  function begin(id) {
    const [x,z]=SPOTS[id],a=atan2(-(z-D.z),x-D.x);
    dig={id,x,z,t:0,mode:'go',scrape:0};prize.visible=false;
    if(!dog.active){guide={x:x-cos(a)*.75,z:z+sin(a)*.75,v:5.2};dog.guide=guide;}
  }
  // Somewhere to film (x,z) from, r metres off: the first of these angles with nothing solid and no animal in the way.
  function seat(x,z,r,angles,h) {
    const list=region.nearby(x,z,r+3,obstacles.slice()),y0=ground(x,z);
    const clear=a=>{
      const ex=x+cos(a)*r,ez=z-sin(a)*r;
      if(far(ex,ez)<2 || ground(ex,ez)>y0+1.2)return false;
      for(let k=.25;k<=1.01;k+=.125){const u=x+(ex-x)*k,w=z+(ez-z)*k;if(list.some(b=>u>b[0]-.3 && u<b[1]+.3 && w>b[2]-.3 && w<b[3]+.3 && (b[4]??9)>.35) || (k>.4 && far(u,w)<1.1))return false;}
      return true;
    };
    const a=angles.find(clear) ?? angles[0];
    return (k,t)=>{const ex=x+cos(a+t)*r*k,ez=z-sin(a+t)*r*k;return new T.Vector3(ex,max(ground(ex,ez)+.45,y0+h),ez);};
  }
  // Down at the dog's height and a little ahead of him. Not while the horse is going too fast to be left to himself.
  function watch(x,z) {
    const mx=(D.x*2+x)/3,mz=(D.z*2+z)/3,wide=max(1,1.15/camera.aspect),eye=seat(mx,mz,3.3*wide,[1.1,-1.1,1.6,-1.6,.6,-.6,2.2,-2.2].map(q=>D.yaw+q),.85),look=new T.Vector3(mx,ground(mx,mz)+.42,mz);
    filmed({from:{pos:eye(1,0),look,fov:40},to:{pos:eye(.84,.06),look,fov:40},secs:7.2,easeIn:.45});
  }
  function digging(dt) {
    const {id,x,z}=dig;dig.t+=dt;
    if(quests.cur || quests.busy || far(x,z)>70 || (dig.mode==='go' && !dig.there && dig.t>14) || (!dog.active && dog.guide!==guide)){letGo();dig=null;return;}
    if(dig.mode==='go') {
      if(hypot(D.x-x,D.z-z)<1.9 && D.v<.25)dig.there=true;     // and he waits there to be looked at
      if(dig.there && ((s.gait<2 && abs(s.v)<2.2) || dog.active)){dig.mode='dig';dig.t=0;dog.bow();}
      else if(!dig.there && dig.t>7 && !dig.moved && !dog.active){dig.moved=true;dog.jump(guide.x,guide.z,atan2(-(z-guide.z),x-guide.x));}   // no way round for him
      return;
    }
    hole.set(x,ground(x,z)+.05,z);
    if(dig.mode==='dig') {
      if(!dig.shown){dig.shown=true;watch(x,z);}
      if((dig.scrape-=dt)<0 && dig.t<2.3 && dig.t>.35){dig.scrape=.17;throwEarth(x,hole.y,z,D.yaw,6);sound('hoof_a',.1,1.7+random()*.5);}
      if(dig.t>2.5) {
        dig.mode='up';dig.t=0;patch[id].dug();prize.visible=true;prize.scale.setScalar(1);sound('thud_b',.4,1.6);
        found.push(id);build();saveStory();
        const n=found.length;
        say('The dog',SPOTS[id][3],null,.5);
        say('The dog',n===1?'That’s one. I’m making something with them at the farm. Don’t look yet.':n<IDS.length?`That’s ${COUNT[n]}.`:'That’s seven. Come back to the farm. I want to show you what I made.',null,.4);
      }
    } else if(dig.t>1.6){letGo();held=11;clue=70;dig=null;}
  }
  function carrying(dt) {
    if(!prize.visible)return;
    dog.muzzle(mouth);
    if(dig){const k=min(1,dig.t/.7);prize.position.lerpVectors(hole,mouth,k);prize.position.y+=1.1*sin(k*PI);prize.rotation.set(0,D.yaw+PI/2+(1-k)*7,(1-k)*5);}
    else {held-=dt;prize.position.copy(mouth);prize.rotation.set(0,D.yaw+PI/2,0);if(held<1)prize.scale.setScalar(max(.01,held));if(held<0)prize.visible=false;}
  }

  // ── what he says about it ──
  const nearest=()=>left().sort((a,b)=>away(a)-away(b))[0];
  // Called when nothing else is going on and he is beside the horse; true if he had something to say.
  function talk({stand,walk}) {
    if(!seen.bonesTold) {
      if(!('gus' in (story2.mission?.done ?? {})) || (stand<3 && walk<4))return false;
      seen.bonesTold=1;saveStory();clue=150;
      aside('I buried seven bones. I hid them so well that I can’t find them.',.4);say('The dog',SPOTS[nearest()][2],null,.6);return true;
    }
    if(clue>0 || !left().length || (stand<8 && walk<7))return false;
    clue=170;aside(SPOTS[nearest()][2],.4);return true;
  }
  function show() {                                             // the finished thing, from the front, for as long as he talks
    const [x,z,a]=STATUE,wide=max(1,1.1/camera.aspect),eye=seat(x,z,3.5*wide,[.95,-.95,.5,-.5,1.5,-1.5].map(q=>a+q),1.05),look=new T.Vector3(x,ground(x,z)+.62,z);
    say('The dog','It’s a dog.',null,1.1);say('The dog','It’s me. I did the nose myself.',null,.7);say('The dog','Nobody’s allowed to eat it. I’ve already told me.',null,.6);
    filmed({from:{pos:eye(1,0),look,fov:38},to:{pos:eye(.84,-.3),look,fov:38},secs:11,easeIn:.6});
  }

  function update(dt) {
    clue-=dt;
    for(const id of IDS)patch[id].g.visible=away(id)<130;
    const home=far(STATUE[0],STATUE[1]);work.visible=found.length>0 && home<240;
    falling(dt);carrying(dt);
    if(dig)return digging(dt);
    if(!dog.ready || quests.cur || story2.ending || story2.mare.where==='following' || dog.post || busy() || talking() || !('gus' in (story2.mission?.done ?? {})))return;
    if(home<13 && found.length===IDS.length && !seen.bonesShown && abs(s.v)<4){seen.bonesShown=1;saveStory();return show();}
    if(home<8 && found.length>1 && found.length<IDS.length && !seen.bonesPeek){seen.bonesPeek=1;saveStory();return say('The dog','You said you wouldn’t look.',null);}
    if(dog.active) {                                            // as the dog, he has to stand on the spot himself
      const id=left().find(i=>away(i,D)<1.7);if(id && D.v<.1)begin(id);return;
    }
    const id=left().find(i=>away(i)<60);if(!id){smelt=null;return;}
    const d=away(id);
    if(smelt!==id && far(D.x,D.z)<30){smelt=id;say('The dog',seen.bonesTold?'I can smell it. Or I can smell me. It’s one of those.':'Stop. I know this place. I buried something here.',null);if(!seen.bonesTold){seen.bonesTold=1;saveStory();}return;}
    if(d<27 && !dog.guide && abs(s.v)<6.5 && far(D.x,D.z)<40)begin(id);
  }
  return {update,talk,seat,found,work,give(ids){for(const id of ids)if(!found.includes(id)){found.push(id);patch[id].dug();}build();},   // (give: for the test)
    get dig(){return dig;},get close(){return !!dig || left().some(id=>away(id)<45);},SPOTS,STATUE};
}
