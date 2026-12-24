// Things to come across. Three that stay where they are and say something about the people who lived here: the stone at
// the church, the marks on the oak, a sign at the windpump. A pay phone that rings. A goat with a toll (goat.js). A bowling lane (bowl.js). A garden gnome (gnome.js). Four that happen once: a man in a balloon, the crows'
// meeting, a star, and Gary (gary.js). None is a mission, and all of them wait while anything else is going on.
import * as T from 'three';
import {ground,places,trails} from './valley.js';
import {gary,CROSSING} from './gary.js';
import {goat,TOLL} from './goat.js';
import {bowl,LANE} from './bowl.js';
import {gnome,GNOME} from './gnome.js';
import {vista} from './vista.js';
import {PIPE} from './pipe.js';
import {ADRIFT} from './boat.js';
import {HOME as CAR} from './car.js';
import {BOW_AT} from './weather.js';
import {GIFT} from './winter.js';
import {snow} from './snow.js';
import {ECHO} from './neigh.js';
import {football,SPOT} from './ball.js';
import {story2} from './story.js';
import {saveStory} from './world.js';

const {hypot,min,max,PI,sin,cos,abs,random,round}=Math;
const at=(name,x,z)=>[places[name][0]+x,places[name][1]+z];
export const STONE=at('church',13.3,1),MARKS=at('camp',0,.0),NOTICE=at('pump',7.5,12.2),MEETING=[606,-333],PHONE=[632,-993];

// What the dog's nose makes of whatever is near and not found yet: where it is, and is it found.
const NOSE=[
  ['phone',PHONE,s=>s.phone1,'Can you hear ringing? It’s out in the fields, on the road to the creek.'],
  ['gary',CROSSING,s=>s.gary,'Somebody big lives in these trees. He’s shy. Stay on the road and act normal.'],
  ['goat',TOLL,s=>s.toll1,'I smell goat. She’s up on the high road. Watch your shoes.'],
  ['gnome',GNOME,s=>s.gnome,'There’s a little man by the road in the pines. Don’t turn your back on him.'],
  ['bowl',LANE,s=>s.bowl,'There’s a lane with milk cans, on the way up to the high meadow. You run at them. It’s allowed.'],
  ['car',CAR,s=>s.carSaw,'There’s something big under a sheet, near the sheep. I peed on it, so it’s important.'],
  ['pipe',PIPE,s=>s.pipeSeen,'There’s a green pipe behind Orchard Hill. It smells like somewhere else.'],
  ['boat',ADRIFT,s=>s.boat,'Something’s floating on the lake. It’s a boat, or a very calm cow.'],
  ['crows',MEETING,s=>s.crows,'The crows are having a meeting near here. I wasn’t invited.'],
  ['marks',MARKS,s=>s.marks,'I’m carved on a tree near here. At the camp. You can look, if you want.'],
  ['rainbow',BOW_AT,s=>!(BOW_AT.up>.45),'There’s a big stripe in the sky. I chased one once. It’s faster than me.'],
  ['ball',SPOT,s=>s.ballKick,'My ball’s in the home field, by the goal. You can kick it. Run at it.'],
  ['echo',ECHO,s=>s.echo,'There’s somebody behind this ridge who copies you. Shout something.'],
  ['stable',[-8.1,-26.6],s=>s.mount || s.stableIn,'There’s a stall in the barn with my name on it. And six horses I didn’t approve.'],
];

// Words on something: painted or cut, on a plane of w by h metres.
function lettering(w,h,draw,back) {
  const c=document.createElement('canvas');c.width=512;c.height=round(512*h/w);const g=c.getContext('2d');
  if(back){g.fillStyle=back;g.fillRect(0,0,c.width,c.height);}
  g.textAlign='center';g.textBaseline='middle';draw(g,c.width,c.height);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,transparent:!back}));
}

export function wonders({scene,dog,horse,daylight,sound,say,aside,once,busy,talking,quests,seen,prop,solid,camera,film,filmed,seat,digging,canvas,woods,gait,behind,place}) {
  const s=horse.state,D=dog.state,far=(x,z)=>hypot(s.x-x,s.z-z),fixed=[];
  const over=(x,z,up)=>v=>v.set(x,ground(x,z)+up,z);
  // The camera rides beside him, so what he is looking at is mostly out of the picture: each of these gets a look of its own.
  // It stands r metres off, facing the front of the thing (its turn is ry), at the first angle with nothing in the way.
  function look(x,z,ry,r,h,up,secs,fov=38,spread=.35) {
    const wide=max(1,1.1/camera.aspect),a=ry-PI/2,eye=seat(x,z,r*wide,[spread,-spread,0,.8,-.8,1.2,-1.2].map(q=>a+q),h),to=new T.Vector3(x,ground(x,z)+up,z);
    filmed({from:{pos:eye(1,0),look:to,fov},to:{pos:eye(.86,-.12),look:to,fov},secs,easeIn:.6});
  }
  let guide=null,sent=0;
  const send=(x,z,secs)=>{guide={x,z,v:3.2};dog.guide=guide;sent=secs;};       // the dog goes and stands by it

  // ── Walt and Martha's stone ──
  const stone=prop(STONE,(b,g)=>{
    g.rotation.y=-PI/2;                                        // between two rows, by the far wall
    b.box(0,.5,0,1.5,1.1,.2,0xb3aea0);b.part('disc',0,1.05,0,.75,.2,.3,0xb3aea0,0,0,PI/2);b.box(0,.05,.02,1.8,.2,.5,0x99958a);
    b.part('sphere',.38,.02,1.35,.42,.16,.95,0x5b3f2a);          // his side is new
    b.box(-.38,.02,1.3,.72,.09,1.7,0x5f7f3f);
    for(let i=0;i<9;i++)b.part('sphere',-.38+.3*sin(i*2.4),.16,.72+.11*i,.05,.05,.05,[0xe8c83c,0xf4f1e6,0xd9503c][i%3]);
    b.part('pole',.42,.21,1.25,.028,.62,.028,0x7a5a3c,PI/2-.08,.5);b.part('pole',.6,.24,1.16,.016,.2,.016,0x7a5a3c,.7,.2);   // the stick
    const words=lettering(1.4,1,(c,w,h)=>{
      c.fillStyle='#3d3a34';c.font='600 66px Georgia,serif';c.fillText('PRUITT',w/2,h*.2);
      c.font='500 44px Georgia,serif';c.fillText('MARTHA   WALTER',w/2,h*.47);
      c.font='italic 34px Georgia,serif';c.fillText('married 8 June 1974',w/2,h*.7);
    });words.position.set(0,.58,.106);g.add(words);
  },o=>solid(o,0,0,.6,1.7,1.3));
  fixed.push({at:STONE,p:stone,id:'stone',near:6.5,slow:2.4,go(){look(...STONE,-PI/2,3.9,1.15,.5,9.5);send(STONE[0]-1.5,STONE[1]+1.25,9.5);say('The dog','That’s Walt. I brought him a stick.',null,2.2);say('The dog','It’s a good one.',null,1.1);}});

  // ── how tall Lily was ──
  const marks=prop(MARKS,(b,g)=>{
    g.rotation.y=-.35;b.box(0,1.02,.86,.44,1.9,.05,0xc2a070);
    for(const y of [.14,1.9])b.box(0,y,.89,.05,.05,.02,0x3a3d40);
    const words=lettering(.42,1.86,(c,w,h)=>{
      const up=(m,t,hand)=>{const y=h*(1-(m-.09)/1.86);c.fillRect(24,y-4,w*.32,8);c.font=hand;c.textAlign='left';c.fillText(t,w*.42,y,w*.55);};
      c.fillStyle='#4a2f1b';
      up(1.02,'LILY ’17','600 62px Georgia,serif');up(1.2,'LILY ’19','600 62px Georgia,serif');up(1.37,'LILY ’21','600 62px Georgia,serif');up(1.54,'LILY ’23','600 62px Georgia,serif');up(1.66,'LILY ’25','600 62px Georgia,serif');
      up(.57,'DOG ’25','600 62px Georgia,serif');
    });words.position.set(0,1.02,.888);g.add(words);
  });
  fixed.push({at:MARKS,p:marks,id:'marks',near:7,slow:2.4,go(){look(MARKS[0]-.3,MARKS[1]+.83,-.35,3,1.15,.98,10.5,38,.2);send(MARKS[0]-1.6,MARKS[1]+.2,10.5);say('The dog','That’s Lily, getting taller. The one at the bottom is me.',null,1.6);say('The dog','They only did me the once. I came out perfect.',null,.7);}});

  // ── Walt's notice ──
  const notice=prop(NOTICE,(b,g)=>{
    for(const q of [-.75,.75])b.box(q,.75,-.05,.1,1.6,.1,0x7a5840);
    b.box(0,1.2,0,1.9,1.05,.05,0xf0ead8);
    const words=lettering(1.84,1,(c,w,h)=>{
      c.fillStyle='#23302b';c.font='bold 62px Arial,sans-serif';c.fillText('HORSES DRINK FREE',w/2,h*.24,w*.92);
      c.fillText('COWS SEE WALT',w/2,h*.52,w*.92);c.font='italic 34px Georgia,serif';c.fillText('Swimming is not drinking.',w/2,h*.8);
    },'#f3eddc');words.position.set(0,1.2,.03);g.add(words);
  },o=>solid(o,0,0,1.9,.3,1.7));
  fixed.push({at:NOTICE,p:notice,id:'notice',near:8,slow:4.5,go(){look(...NOTICE,0,4.4,1.4,1.05,8,40,.3);say('A cow','We’ve been waiting to see Walt.',over(NOTICE[0]-15,NOTICE[1]-6,.6),2);say('Another cow','Nobody’s told us anything.',over(NOTICE[0]+13,NOTICE[1]-8,.6),.5);}});

  // ── a present by the tree in the yard (winter.js) ── Once each winter, and only while there is snow.
  fixed.push({at:GIFT.at,p:GIFT,id:'gift'+snow.winter,near:4.6,slow:2.4,when:()=>snow.on,go(){look(...GIFT.at,.42,3.6,1.05,.55,7,40,.4);send(GIFT.at[0]+1.2,GIFT.at[1]+.5,7);say('The dog','That one’s yours. I didn’t open it. It’s a carrot.',null,1.3);}});

  // ── the pay phone on the creek road, a long way from anything ──
  let road=[1e9,0,0];for(const t of trails)for(let i=1;i<t.length;i++){const [a,b]=t[i-1],u=t[i][0]-a,w=t[i][1]-b,k=max(0,min(1,((PHONE[0]-a)*u+(PHONE[1]-b)*w)/(u*u+w*w))),d=hypot(a+u*k-PHONE[0],b+w*k-PHONE[1]);if(d<road[0])road=[d,a+u*k,b+w*k];}
  const front=Math.atan2(road[1]-PHONE[0],road[2]-PHONE[1]),hand=new T.Group(),cord=new T.Mesh(new T.CylinderGeometry(.007,.007,1,6),new T.MeshLambertMaterial({color:0x8d9396}));
  const booth=prop(PHONE,(b,g)=>{
    g.rotation.y=front;
    b.box(0,.04,0,.7,.1,.6,0x9a978c);b.box(0,.62,-.06,.13,1.2,.13,0x8d9396);
    b.box(0,1.5,-.14,.74,.98,.05,0x58a6e0);for(const q of [-1,1])b.box(q*.36,1.52,.04,.04,.94,.38,0x58a6e0);
    b.box(0,2.03,.02,.8,.09,.46,0x3f86bd);
    b.box(0,1.48,-.03,.36,.6,.18,0x24272a);b.box(.06,1.62,.065,.17,.07,.01,0xd9dcd2);b.box(-.03,1.23,.065,.14,.09,.01,0x565c60);
    for(let i=0;i<12;i++)b.box(.02+(i%3)*.045,1.535-(i/3|0)*.048,.068,.032,.034,.016,0xc9cdc6);
    const sign=lettering(.74,.2,(c,w,h)=>{c.fillStyle='#f6f1e2';c.font='bold 104px Arial,sans-serif';c.fillText('PHONE',w/2,h*.54);},'#2f6f9f');sign.position.set(0,2.18,.12);g.add(sign);b.box(0,2.18,.09,.78,.24,.05,0x3f86bd);
    const black=new T.MeshStandardMaterial({color:0x15171a,roughness:.45}),bit=(y,r,h)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,12),black);o.position.set(0,y,.02);o.rotation.x=PI/2;hand.add(o);};
    const grip=new T.Mesh(new T.BoxGeometry(.04,.2,.04),black);hand.add(grip);bit(.1,.034,.07);bit(-.1,.034,.07);g.add(hand,cord);
  },o=>solid(o,0,0,.8,.7,2.2));
  let ring=0,up=0,off=false,away=true;
  function lift(dt) {
    up=max(0,min(1,up+(off?dt*3:-dt*2.5)));const swing=off?sin(performance.now()*.003)*.14*up:0;
    hand.position.set(-.12-.1*up+swing*.5,1.55-.72*up,.15);hand.rotation.set(0,0,swing+.1*up);
    const y0=1.24,y1=hand.position.y-.1+.2*up,l=max(.05,hypot(hand.position.x+.12,y0-y1));cord.position.set((hand.position.x-.12)/2,(y0+y1)/2,.15);cord.scale.y=l;cord.rotation.z=Math.atan2(hand.position.x+.12,y0-y1)*(y0>y1?1:-1);cord.visible=booth.g.visible;
  }
  function phone(dt,free) {
    const d=far(...PHONE),n=seen.phone1?2:1;booth.g.visible=d<260;if(d>150)away=true;
    if(!booth.g.visible)return;
    if(off && !talking())off=false;
    lift(dt);
    if(seen.phone2 || !away || !free || d>75 || hypot(D.x-s.x,D.z-s.z)>16)return;
    if((ring-=dt)<0){ring=3.7;sound('phone',.34*(1-d/85));}
    if(d>5.6 || abs(s.v)>2.4)return;
    once('phone'+n);off=true;away=false;ring=0;sound('phone_up',.5);
    const him=over(...PHONE,2.62),man=(t,w)=>say('A man on the phone',t,him,w),pup=(t,w)=>say('The dog',t,null,w);
    look(...PHONE,front,6,1.5,1.45,n===1?15:7,40,.5);send(PHONE[0]+sin(front)*1.5+cos(front)*1.1,PHONE[1]+cos(front)*1.5-sin(front)*1.1,n===1?16:8);
    if(n===1) {
      man('Walt Pruitt! We’ve been trying to reach you about your car’s warranty.',.9);
      pup(seen.carSaw?'Walt’s dead. The horse drives it now.':'Walt’s dead. His car’s under a sheet, near the sheep.',.5);
      man('So that’s a yes?',.6);pup('I’m a dog.',.4);man('Wonderful. Could you spell that for me?',.6);
    } else {man('This is your final notice, Mr. Dog.',.9);pup('I’m going to bite it.',.6);}
  }

  // ── the crows' meeting ──
  const black=new T.MeshStandardMaterial({color:0x15171c,roughness:.5}),horn=new T.MeshStandardMaterial({color:0x3b3f46,roughness:.4}),ball=new T.SphereGeometry(1,10,8),cone=new T.ConeGeometry(1,1,6);
  function crow() {
    const g=new T.Group(),add=(p,geo,m,x,y,z,a,b,c)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(a,b,c);o.castShadow=true;p.add(o);return o;};
    add(g,ball,black,0,.19,0,.19,.092,.085).rotation.z=.2;add(g,ball,black,-.25,.13,0,.15,.018,.045).rotation.z=.22;
    for(const q of [-1,1])add(g,ball,horn,.01,.06,q*.04,.01,.07,.01);
    const head=new T.Group();head.position.set(.17,.28,0);g.add(head);add(head,ball,black,0,.02,0,.07,.065,.058);add(head,cone,horn,.1,.01,0,.022,.11,.022).rotation.z=-PI/2;
    const wings=[-1,1].map(q=>{const w=new T.Group();w.position.set(-.02,.235,q*.055);add(w,ball,black,-.05,0,q*.17,.12,.012,.2);g.add(w);return w;});
    g.userData={head,wings};g.scale.setScalar(1.15);scene.add(g);g.visible=false;return g;
  }
  const crows=[];let flown=-1,meeting=0;
  const [CX,CZ]=MEETING,stump=prop(MEETING,b=>{b.part('pole',0,.22,0,.34,.5,.34,0x6b4d35);b.part('disc',0,.475,0,.27,.02,.27,0xc9a877);},o=>solid(o,0,0,.6,.6,.5));
  function gather() {
    for(let i=0;i<8;i++) {
      const g=crow(),a=i*PI*2/7,r=1.5+.2*(i%2);crows.push(g);
      if(i===7)g.position.set(CX,ground(CX,CZ)+.48,CZ);else {const x=CX+cos(a)*r,z=CZ-sin(a)*r;g.position.set(x,ground(x,z),z);g.rotation.y=a+PI;}
      g.userData.way=[cos(a+.6)*(3+random()),2.4+random()*1.4,-sin(a+.6)*(3+random())];g.userData.late=random()*.5;
    }
  }
  function council(dt,free) {
    if(seen.crows && flown<0){stump.g.visible=far(CX,CZ)<200;return;}
    const d=far(CX,CZ);stump.g.visible=d<200;
    if(d<160 && !crows.length)gather();
    for(const g of crows)g.visible=d<200 || flown>=0;
    if(!crows.length || d>200)return;
    meeting+=dt;
    if(flown<0) {
      crows.forEach((g,i)=>{const {head,wings}=g.userData;head.rotation.set(0,.5*sin(meeting*1.3+i*2)*(sin(meeting*.7+i)>.2?1:.1),i===7?.18*sin(meeting*7)*(sin(meeting*.9)>0?1:0):0);wings.forEach((w,k)=>{w.rotation.set((k?1:-1)*1.42,0,.2);w.scale.z=.42;});});
      if(free && d<26 && !seen.crows && !kept.called) {
        kept.called=true;look(CX,CZ,Math.atan2(s.x-CX,s.z-CZ),4.8,.95,.5,16.5,40,.25);const chair=over(CX,CZ,1.15),other=over(CX+1.6,CZ,.95);
        say('A crow','Next item. The scarecrow. He’s stopped eating.',chair,.2);say('Another crow','Horse.',other,.5);say('A crow','Everyone be birds.',chair,.3);say('All the crows','Caw.',chair,.7);
      }
      if(kept.called && (d<4.5 || (!talking() && (kept.after=(kept.after??0)+dt)>.4))){flown=0;once('crows');sound('thud_b',.2,2.2);}
      return;
    }
    flown+=dt;
    crows.forEach((g,i)=>{
      const t=max(0,flown-g.userData.late),[x,y,z]=g.userData.way;if(!t)return;
      g.position.x+=x*dt*min(1,t*2);g.position.y+=y*dt*min(1,t*3);g.position.z+=z*dt*min(1,t*2);g.rotation.set(0,Math.atan2(-z,x),.1);
      g.userData.wings.forEach((w,k)=>{w.rotation.set((k?1:-1)*(-.2+.95*sin(flown*22+i)),0,0);w.scale.z=1.25;});
    });
    if(flown>7){for(const g of crows)g.removeFromParent();crows.length=0;flown=-1;}
  }

  // ── the man in the balloon ──
  let ship=null;const kept={};
  function balloon() {
    const g=new T.Group(),mat=(color,o={})=>new T.MeshLambertMaterial({color,...o});
    // eight gores, red and cream
    const pts=[[.05,9.4],[1.7,9.15],[3.1,8.2],[3.75,6.8],[3.6,5.3],[2.7,3.7],[1.5,2.3],[.85,1.6]].map(p=>new T.Vector2(...p)).reverse();
    for(let i=0;i<8;i++){const o=new T.Mesh(new T.LatheGeometry(pts,3,i*PI/4,PI/4),mat(i%2?0xc8402f:0xf0e3c4,{side:T.DoubleSide}));o.castShadow=true;g.add(o);}
    const basket=new T.Mesh(new T.BoxGeometry(1.2,.85,1.2),mat(0x9a7044)),rim=new T.Mesh(new T.BoxGeometry(1.32,.12,1.32),mat(0x6d4c2e));rim.position.y=.44;g.add(basket,rim);
    for(const a of [-.55,.55])for(const b of [-.55,.55]){const r=new T.Mesh(new T.CylinderGeometry(.018,.018,1.35,5),mat(0x3b3128));r.position.set(a*1.1,1.05,b*1.1);g.add(r);}
    const fire=new T.Mesh(new T.ConeGeometry(.16,.8,8),new T.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.9}));fire.position.y=1.75;g.add(fire);
    // him: a shirt, a face, a hat, one arm up
    const man=new T.Group(),part=(geo,c,x,y,z,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(geo,mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);man.add(o);return o;};
    part(ball,0x3f6b8a,0,.62,0,.24,.36,.2);part(ball,0xd9a983,0,1.1,0,.14,.17,.14);part(new T.CylinderGeometry(.13,.15,.13,12),0x54422e,0,1.26,0);part(new T.CylinderGeometry(.24,.24,.025,14),0x54422e,0,1.2,0);
    const arm=new T.Group();arm.position.set(.05,.82,.2);const up=new T.Mesh(new T.CylinderGeometry(.05,.05,.55,7),mat(0x3f6b8a));up.position.y=.27;const hand=new T.Mesh(ball,mat(0xd9a983));hand.scale.setScalar(.065);hand.position.y=.58;arm.add(up,hand);man.add(arm);
    man.position.y=.42;g.add(man);g.userData={fire,arm,man};scene.add(g);return g;
  }
  // From just behind him, looking up past his ears.
  function watch(o) {
    const from=k=>()=>{const u=o.x-s.x,w=o.z-s.z,l=hypot(u,w)||1,r=(5.2-k)*max(1,.9/camera.aspect),ex=s.x-u/l*r-w/l*2.6,ez=s.z-w/l*r+u/l*2.6;
      return {pos:new T.Vector3(ex,max(ground(ex,ez),-1)+1.3,ez),look:new T.Vector3(o.x*.8+s.x*.2,(o.y+2.3)*.8+(ground(s.x,s.z)+1.6)*.2,o.z*.8+s.z*.2),fov:46};};
    filmed({from:from(0),to:from(1.2),secs:14.5,easeIn:.9});
  }
  function sail(dt,free) {
    if(!ship) {
      kept.road=abs(s.v)>2.4 && !s.swim?(kept.road??0)+dt:max(0,(kept.road??0)-dt*.5);
      const h=daylight.t*24;
      if(seen.balloon || !free || kept.road<38 || h<7.5 || h>17.2 || !('flyers' in (story2.mission?.done ?? {})) || quests.far<260)return;
      const a=s.yaw+.5;ship={g:balloon(),t:0,x:s.x+cos(a)*150,z:s.z-sin(a)*150,y:ground(s.x,s.z)+62,mode:'come'};
    }
    const o=ship,{fire,arm,man}=o.g.userData;o.t+=dt;
    // Down and alongside, ahead of his right shoulder, where the camera has him; and never into a tree.
    const c=cos(s.yaw),n=sin(s.yaw),tx=s.x+c*12+n*6.5,tz=s.z-n*12+c*6.5;
    if(o.mode==='come' || o.mode==='talk') {
      const k=min(1,dt*(o.mode==='come'?.42:.9));o.x+=(tx-o.x)*k;o.z+=(tz-o.z)*k;o.y+=(max(ground(o.x,o.z),-1)+(o.mode==='come' && hypot(tx-o.x,tz-o.z)>40?24:5.4)-o.y)*min(1,dt*.6);
      if(o.mode==='come' && hypot(tx-o.x,tz-o.z)<14 && o.y<ground(o.x,o.z)+15) {
        if(free){
          o.mode='talk';once('balloon');watch(o);const him=v=>v.set(o.x-(s.z-o.z)*.16,o.y+2.3,o.z+(s.x-o.x)*.16);
          say('A man in a balloon','EXCUSE ME. IS THIS OHIO?',him,.2);say('The dog','No.',null,.6);say('A man in a balloon','What did he say?',him,.5);say('A man in a balloon','I’m asking a horse. All right. Up we go.',him,1.1);
        } else if(o.t>45)o.mode='go';
      }
      if(o.t>70)o.mode='go';
      if(o.mode==='talk' && o.t>1 && !talking()){o.mode='go';o.t=0;}
    } else {
      o.rise=min(5,(o.rise??0)+dt*1.1);o.y+=o.rise*dt;o.x+=3.5*dt;o.z-=2.2*dt;
      if(o.y>ground(s.x,s.z)+190){o.g.removeFromParent();o.g.traverse(q=>{q.geometry!==ball && q.geometry?.dispose();q.material?.dispose?.();});ship=null;seen.balloon||once('balloon');return;}
    }
    const burn=o.mode==='go' || sin(o.t*.9)>.55;fire.visible=burn;fire.scale.set(1,.8+.3*sin(o.t*31),1);
    o.g.position.set(o.x,o.y,o.z);o.g.rotation.set(.03*sin(o.t*.8),.1*sin(o.t*.2),.03*sin(o.t*.67));
    man.rotation.y=Math.atan2(-(s.z-o.z),s.x-o.x);arm.rotation.z=o.mode==='talk'?-.2+.45*sin(o.t*7):-.9;
  }

  // ── a star ──
  const trail=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xf4f8ff,transparent:true,opacity:0,depthWrite:false,fog:false,blending:T.AdditiveBlending,side:T.DoubleSide}));trail.visible=false;trail.frustumCulled=false;scene.add(trail);
  let star=null;const A=new T.Vector3(),B=new T.Vector3();
  function shooting(dt,free) {
    if(star===null) {
      const h=daylight.t*24,dark=h>21.3 || h<4.2;kept.night=dark?(kept.night??0)+dt:0;
      if(!dark || seen.star || !free || kept.night<14 || hypot(D.x-s.x,D.z-s.z)>14)return;
      star=-1.3;once('star');
      const c=cos(s.yaw),n=sin(s.yaw);A.set(s.x+c*300-n*130,ground(s.x,s.z)+190,s.z-n*300-c*130);B.set(s.x+c*320+n*120,ground(s.x,s.z)+105,s.z-n*320+c*120);
      say('The dog','That one’s mine. I saw it first.',null,2.9);
      // Low beside the two of them, with most of the picture sky.
      const m=A.clone().add(B).multiplyScalar(.5),u=m.x-s.x,w=m.z-s.z,l=hypot(u,w),ex=s.x-u/l*5.5+w/l*1.5,ez=s.z-w/l*5.5-u/l*1.5,pos=new T.Vector3(ex,max(ground(ex,ez)+.6,ground(s.x,s.z)+.8),ez);
      const to=y=>new T.Vector3(ex+u/l*60,pos.y+y,ez+w/l*60);filmed({from:{pos,look:to(17),fov:58},to:{pos,look:to(20),fov:56},secs:6.5,easeIn:.9});
    }
    star+=dt;if(star<0)return;
    trail.visible=true;const k=min(1,star/1.15),tail=max(0,k-.3),dir=B.clone().sub(A),len=dir.length()*(k-tail);
    trail.position.copy(A).addScaledVector(dir,(k+tail)/2);trail.scale.set(max(.01,len),1.5,1);
    dir.normalize();const face=new T.Vector3(s.x,ground(s.x,s.z),s.z).sub(trail.position).normalize(),up=face.clone().cross(dir).normalize();
    trail.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir,up,face));
    trail.material.opacity=star<1.15?1:max(0,1-(star-1.15)*3);if(star>1.6){trail.visible=false;star=null;}
  }

  const big=gary({scene,canvas,horse,dog,say,once,seen,quests,camera,filmed,woods,gait,sound});
  const toll=goat({scene,horse,dog,say,talking,once,seen,camera,seat,filmed,send,prop,solid,gait,sound});
  const skittles=bowl({scene,horse,dog,say,sound,once,seen,talking,quests,prop,solid,save:saveStory,camera,filmed,gait});
  const match=football({scene,horse,dog,say,sound,once,seen,talking,quests,prop,save:saveStory,camera,film,filmed,behind,place,gait});
  const little=gnome({scene,camera,horse,dog,say,seen,quests,woods,filmed,gait,sound,save:saveStory,talking});
  const view=vista({camera,film,filmed,horse,woods,seen,once,sound});
  function update(dt) {
    skittles.update(dt);match.update(dt);
    if(guide && (sent-=dt)<0){if(dog.guide===guide)dog.guide=null;guide=null;}
    const free=quests.on && !quests.cur && !story2.ending && story2.mare.where!=='following' && !dog.active && !dog.post && !busy() && !talking();
    kept.calm=free && !digging()?(kept.calm??0)+dt:0;          // a few quiet seconds between one thing and the next
    little.update(dt,kept.calm>1);
    if(big.update(dt,kept.calm>2.5) || toll.update(dt,kept.calm>1.5))return;
    if(view.update(dt,kept.calm>1.2))return;
    // Lunch (forage.js): what the dog makes of it, once each.
    const eats=window.eats,I=horse.idle;
    if(kept.calm>1.5 && !I.out && hypot(D.x-s.x,D.z-s.z)<12) {
      if(eats?.held && !seen.bloom && I.t>11){once('bloom');aside('You’ve got something in your teeth. Leave it. It suits you.');return;}
      if(I.id===17 && !seen.ate && I.t>4){once('ate');aside('It’s just the ground. You’re eating the ground.');return;}
      if(I.id===18 && !seen.sip && I.t>4){once('sip');aside('That’s duck water, that is. Good, though.');return;}
    }
    for(const f of fixed) {
      const d=far(...f.at),off=f.when && !f.when();f.p.g.visible=d<220 && !off;if(off)continue;
      if(kept.calm>2.5 && d<f.near && abs(s.v)<f.slow && !seen[f.id] && hypot(D.x-s.x,D.z-s.z)<16){once(f.id);f.go();return;}
    }
    phone(dt,free);council(dt,free);sail(dt,free);shooting(dt,free);
  }
  // Strolling, or stopped for a while, with something not far off that he has not found: the dog says so and shows the way.
  // Once for each, and never two close together.
  let sniffed=40;
  function talk(dt,{stand,walk}) {
    if(!(story2.mission?.n>1))return false;                  // not over the first ringing phone: one thing to do at a time
    if(BOW_AT.up>.45 && !seen['nose-rainbow'])sniffed=min(sniffed,0);   // that won't wait
    if((sniffed-=dt)>0 || (stand<5 && walk<4) || !(kept.calm>4))return false;
    const [id,p,,text]=NOSE.filter(([id,p,found])=>!seen['nose-'+id] && !found(seen) && far(...p)>70 && far(...p)<430).sort((a,b)=>far(...a[1])-far(...b[1]))[0]??[];
    sniffed=id?140:6;if(!id)return false;
    once('nose-'+id);aside(text,.4);const d=far(...p);send(s.x+(p[0]-s.x)/d*4.5,s.z+(p[1]-s.z)/d*4.5,6);return true;
  }
  return {update,talk,booth,gary:big,toll,bowl:skittles,ball:match,gnome:little,view,get ship(){return ship;},get crows(){return crows;},get star(){return star;},hurry(){sniffed=0;kept.road=60;kept.night=60;}};
}
