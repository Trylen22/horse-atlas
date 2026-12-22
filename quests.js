// The missions after the first. Each is one thing to do in one place: {id,n,name,sub,at,lead,talk,begin,tick,stop,win}.
// missions.js runs them: the call, the title, going back to the start after a fail, the way past after three, saving.
// tick returns 'win', {fail:'why',wait:seconds} or nothing. None of them can leave a player stuck.
import * as T from 'three';
import {builder} from './scenery.js';
import {actor,dispose,drive} from './herd.js';
import {story2} from './story.js';
import {trails,ground} from './valley.js';
import {decks,deck,trough} from './course.js';
import {DOOR,ROUND,COVER,world} from './millyard.js';

const {hypot,atan2,min,max,abs,PI,round,sin,cos,random}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const glow=(color,opacity=.5)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,fog:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});

// A road as a line to ride along: how far down it he is, and where it is d metres on.
export function road(points) {
  const line=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));line.arcLengthDivisions=600;
  const length=line.getLength(),at=m=>{const p=line.getPointAt(min(1,max(0,m/length)));return [p.x,p.z];};
  let along=0;
  return {length,at,get along(){return along;},reset(){along=0;},
    track(s){let best=along,least=Infinity;for(let m=max(0,along-6);m<=min(length,along+30);m+=1.5){const [x,z]=at(m),d=hypot(x-s.x,z-s.z);if(d<least){least=d;best=m;}}along=max(along,best);return least;}};
}
const flat=(shape,mat)=>{const g=new T.ShapeGeometry(shape,24).rotateX(-PI/2);return new T.Mesh(g,mat);};
const free=o=>{if(!o)return;o.removeFromParent();o.traverse(m=>{if(m.isInstancedMesh)m.dispose();else m.geometry?.dispose();if(!m.isInstancedMesh)[].concat(m.material??[]).forEach(k=>{k.map?.dispose();k.dispose();});});};

// ── 2. Gus Varga: past him to his door ──
function varga(c) {
  const {s}=c,SEE=19,WIDE=.6;let fan=null,seen=0,got=false,ran=false,done=false;
  const covers=COVER.map(([x,z,w,d])=>{const [u,v]=world([x,z]);return [u-w/2,u+w/2,v-d/2,v+d/2];});
  covers.push([-20.2,-7.8,-580.2,-569.8]);
  const hidden=(a,b,u,v)=>covers.some(([l,r,n,f])=>{
    const dx=u-a||1e-9,dz=v-b||1e-9,p=(l-a)/dx,q=(r-a)/dx,k=(n-b)/dz,m=(f-b)/dz;
    const near=max(min(p,q),min(k,m)),far=min(max(p,q),max(k,m));return near<far && far>0 && near<1;});
  return {id:'gus',view:1.7,n:2,name:'Gus Varga',sub:'Get to his door without him seeing you. Keep to a walk: he can hear a trot.',at:[-3,-624,13],facing:-1.45,
    lead:'Cross the mill bridge and pull up past the yard, where the trail climbs.',
    talk:{who:'ann',name:'Ann Pruitt, on the phone',lines:[
      'You’re at the mill. Good. Gus had her down there, the eighteenth. He rang Dad before six in the morning.',
      'He won’t talk to me. He writes everything up, though, and he nails it to his front door.',
      {ask:[['Can’t I just knock?','He met the feed rep with a shotgun. You can knock if you like.'],['What am I looking for?','A bill. It’ll have Dad’s name on it.']]},
      'He walks the yard about now. Wait until he’s looking the other way, and stay behind the cordwood.']},
    begin(){
      seen=0;got=ran=done=false;c.gus.patrol(ROUND);
      if(!fan) {
        const shape=new T.Shape();shape.moveTo(0,0);for(let i=0;i<=20;i++){const a=PI/2-WIDE+2*WIDE*i/20;shape.lineTo(SEE*cos(a),SEE*sin(a));}
        fan=flat(shape,glow(0xffd257,.2));fan.name='What Gus can see';c.scene.add(fan);
      }
      fan.visible=false;
    },
    tick(dt){
      if(done)return;
      const g=c.gus.at,dx=s.x-g.x,dz=s.z-g.z,d=hypot(dx,dz),live=c.gus.state==='round';
      fan.visible=live;fan.position.set(g.x,.07,g.z);fan.rotation.y=g.yaw+PI;
      const off=abs(wrap(atan2(dx,dz)-g.yaw)),shut=hidden(g.x,g.z,s.x,s.z);
      let rate=-.22;
      if(live && d<SEE && off<WIDE && !shut)rate=1.5-.9*d/SEE;
      if(live && s.v>2.2 && d<26)rate=max(rate,.55);
      if(live && s.v>5 && d<40)rate=max(rate,1.1);
      if(live && d<3.4)rate=3;
      seen=min(1,max(0,seen+rate*dt));
      fan.material.color.set(seen>.55?0xff5a3c:0xffd257);fan.material.opacity=.17+.22*seen;
      c.meter(seen>.02?rate>0 && (s.v>2.2 && (off>WIDE || shut))?'He can hear you':'He’s looking':'',seen>.02?seen:null);
      if(seen>=1 && got) {                                   // he has the bill already: now it is only a matter of leaving
        if(!ran){ran=true;c.gus.caught();}
        c.meter(null);
      } else if(seen>=1){done=true;c.meter(null);fan.visible=false;c.gus.caught();return {fail:'He saw you.',wait:4.4};}
      const door=hypot(s.x-DOOR[0],s.z-DOOR[1]);
      if(!got) {
        c.aim(this.name,'Read the bill on his front door. Stay out of the light he’s looking down.',[...DOOR,2.4,2.4]);
        if(story2.papers.has('gus-bill') && door<4.2 && s.v<1.2){got=true;c.sound('paper',.12);}
      } else {
        c.aim(this.name,ran?'He’s seen you. Go!':'You have it. Get clear of the yard, any way you like.',null);
        if(door>31){done=true;return 'win';}
      }
    },
    stop(){c.gus.patrol(null);c.meter(null);free(fan);fan=null;},
    win:()=>ran?'Out of the yard with the bill and most of your tail. She choked on his apples; he stood in the pond holding her until it cleared.':'He never knew. She choked on his apples, and he stood in the pond holding her until it cleared.'};
}

// ── 4. Dale's course against Dale's time ──
export const DALE=46;
function course(c) {
  const {s}=c,by=Object.fromEntries(decks.map(d=>[d.name,d])),mid=n=>{const d=by[n];return [(d.x0+d.x1)/2,(d.z0+d.z1)/2,d.a+.2];};
  const marks=[mid('stack'),mid('towerA'),mid('towerB'),mid('roof1'),mid('nest'),[-56.8,-28,.6]],START=[-1.5,-50];
  let i=0,t=0,going=false,ground0=0,rings=[],done=false;
  return {id:'course',view:1.3,n:4,name:'Dale’s Course',sub:`Up the bales, along the beam, off the ski jump. Dale says ${DALE} seconds.`,at:[1,-50,8],facing:PI,
    lead:'Dale’s crew built something behind the farm on their lunch breaks. Go and look at it.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'You’re the one with the gelding. We built that on our lunch breaks. It’s not inspected.',
      `I’ve been round it in ${DALE} seconds. On foot. I had a sandwich in one hand.`,
      {ask:[['Has a horse ever done it?','A horse has never been asked.'],['What happens if we fall off?','You go round and start again. The trough’s softer than it looks. No, it isn’t.']]},
      'Clock starts when you hit the first bale.']},
    begin(){
      i=0;t=0;going=false;ground0=0;done=false;
      if(!rings.length)rings=marks.map(([x,z,y],k)=>{const m=new T.Mesh(new T.TorusGeometry(1.5,.09,8,36),glow(0xffb938,.9));m.position.set(x,(k===5?ground(x,z)+1.3:y+1.4),z);m.rotation.y=k===5?0:PI/2;c.scene.add(m);return m;});
      rings.forEach((m,k)=>m.visible=k===0);c.clock(0);
    },
    tick(dt){
      if(done)return;
      const up=deck(s.x,s.z);
      if(!going && up>.5)going=true;
      if(going)t+=dt;
      c.clock(t,DALE);
      const [x,z]=marks[i];
      c.aim(this.name,!going?'Take the bale steps at a trot or a canter. The clock starts on the first one.':i<5?i===4?'There’s a gap in the roof. Jump it, then climb to the crow’s nest.':'Keep going west. Follow the rings.':'Down the ski jump and land it.',[x,z,2,i<5?marks[i][2]+3:3]);
      const m=rings[i];m.material.opacity=.65+.3*sin(performance.now()/160);
      if(hypot(s.x-x,s.z-z)<(i===5?7:2.6) && (i===5?s.z>trough.z0-6 && !s.flight && !s.fall:up>2.5)) {
        m.visible=false;i++;c.sound('bell',.3,1+.06*i);
        if(i===marks.length){done=true;c.clock(null);return 'win';}
        rings[i].visible=true;
      }
      // Down on the grass before the jump: round again.
      if(going && i<5 && up<0 && !s.flight)ground0+=dt;else ground0=0;
      if(ground0>1.1 || s.crash){done=true;return {fail:'Off the edge. Round again.',wait:s.crash?3.5:.8};}
    },
    get time(){return t;},
    stop(){c.clock(null);rings.forEach(free);rings=[];},
    win:()=>t<=DALE?`${t.toFixed(1)} seconds. Dale wants to know who was timing.`:`${t.toFixed(1)} seconds. Dale says the sandwich slowed him down, too.`};
}

// ── 5. Behind her at dusk: near enough to see, never near enough to push her ──
function tail(c) {
  const {s}=c,way=road(trails[3].filter(([,z])=>z<-640 && z>-872)),NEAR=11,FAR=48;
  const rests=[70,140];let h=null,m=0,wait=0,k=0,nerve=0,lost=0,done=false,call=3;
  return {id:'tail',view:1.35,n:5,name:'Don’t Crowd Her',sub:'Follow her and see where she goes. Too close and she’ll run.',at:[-909,-632,13],facing:1.45,
    lead:'Back to the homestead at dusk. Earl says she drinks at his well.',
    talk:{who:'earl',name:'Earl, on the phone',lines:[
      'She’s been at my well again. Eleven-sixteen to eleven-forty, by the kitchen clock.',
      'Then she goes off up the trail. White sock behind, with a black spot down against the hoof.',
      {ask:[['Why hasn’t anyone caught her?','You walk up to her and she goes. She’s not frightened of you. She’s just not finished.'],['Where does she go?','I keep a rain gauge. I don’t keep a horse. Follow her and see.']]},
      'Keep well back. When she stops, you stop.']},
    async begin(){
      c.daylight.set(.752);
      m=16;k=0;wait=1.5;nerve=lost=0;done=false;call=3;
      if(h)dispose(h);const [x,z]=way.at(m),[u,v]=way.at(m+3);h=actor(c.create,0,x,z,atan2(z-v,u-x));
    },
    tick(dt){
      if(!h)return;
      const d=hypot(h.x-s.x,h.z-s.z);
      if(done){const [u,v]=way.at(m+=dt*6);drive(h,c.pose,s,dt,{u:u+8,v,pace:6.5,rate:2.6});return;}
      const [px,pz]=way.at(m);
      if(wait>0) {
        wait-=dt;drive(h,c.pose,s,dt,{eat:wait>1.4 && d>NEAR+3,lift:d<NEAR+4?1:wait<1.4?.6:0});
        if(wait<=0)call=1;
      } else {
        if(hypot(px-h.x,pz-h.z)<3)m+=dt*4;
        drive(h,c.pose,s,dt,{u:px,v:pz,pace:3.1,rate:1.8});
        if(m>rests[k]){k++;wait=5.5;if(random()<.7)c.sound('snort',.3,.8);}
      }
      const fast=s.v>4.4;
      nerve=min(1,max(0,nerve+dt*(d<NEAR?.6+(NEAR-d)*.09:d<20 && fast?.55:-.2)));
      lost=min(1,max(0,lost+dt*(d>FAR?.2:-.4)));
      c.aim(this.name,wait>0?'She’s stopped. Stop with her.':'Follow her. Walk and trot, and keep well back.',null);
      c.point([h.x,h.z,d>FAR?0:1e9,3]);
      if(nerve>.02)c.meter('Too close',nerve);else if(lost>.02)c.meter('You’re losing her',lost);else c.meter(null);
      if(nerve>=1){done=true;c.sound('snort',.7,.8);return {fail:'You crowded her, and she went.',wait:2.6};}
      if(lost>=1){done=true;return {fail:'She’s gone on without you.',wait:1};}
      if(m>way.length-8){done=true;return 'win';}
    },
    get mare(){return h;},
    stop(){c.meter(null);if(h)dispose(h);h=null;},
    win:()=>'She was heading for the Wildflower Meadow, the way you’d walk home from work.'};
}

// ── 6. The ruins before the storm is on top of you ──
function storm(c) {
  const {s}=c,way=road(trails[3].filter(([,z])=>z<-1898 && z>-2325));
  let rain=null,bolts=[],next=0,hits=0,t=0,done=false,flash=null,drops=0,shake=0;const N=1100;
  function strike(x,z) {
    const y=ground(x,z),disc=new T.Mesh(new T.CircleGeometry(4.2,40).rotateX(-PI/2),glow(0xbfe6ff,.0)),rim=new T.Mesh(new T.RingGeometry(3.9,4.2,48).rotateX(-PI/2),glow(0xe8f7ff,.95));
    const g=new T.Group();g.add(disc,rim);g.position.set(x,y+.22,z);
    const e=.8;g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize());
    c.scene.add(g);bolts.push({x,z,y,t:0,g,disc,rim,fork:null});
  }
  function fork(b) {
    const pts=[];let x=b.x+14*(random()-.5),z=b.z+14*(random()-.5);
    for(let i=0;i<=11;i++){const k=i/11;pts.push(new T.Vector3(x+(b.x-x)*k+(i&&i<11?5*(random()-.5):0),b.y+90*(1-k),z+(b.z-z)*k+(i&&i<11?5*(random()-.5):0)));}
    const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'catmullrom',.02),44,.24,5),glow(0xf2fbff,1));m.frustumCulled=false;c.scene.add(m);return m;
  }
  return {id:'storm',view:1.35,n:6,name:'Thunder',sub:'Reach the Lookout Ruins. Lightning marks the ground before it hits.',at:[-893,-1893,14],facing:2.0,
    lead:'The Lookout is up past the pines. Take the trail north from Dale’s whiteboard.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'If you’re going up to the ruins, go now. There’s weather coming over the ridge.',
      {ask:[['Can’t it wait?','The kid saw six horses from up there. One of them had a white sock. You tell me.'],['How bad?','I’ve got the crew sitting in the truck with the windows up.']]},
      'There’s a roof on one end. Get under it, and don’t stop beneath anything tall.']},
    begin(){
      c.daylight.set(.885);hits=0;t=0;next=2.4;done=false;way.reset();c.rain(1);
      if(!rain) {
        const g=new T.BufferGeometry(),p=new Float32Array(N*6);g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
        rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0xb9cede,transparent:true,opacity:.42,depthWrite:false,fog:false}));rain.frustumCulled=false;
        rain.userData.d=Array.from({length:N},()=>[(random()-.5)*46,random()*24,(random()-.5)*46,20+random()*9]);c.scene.add(rain);
        flash=document.createElement('div');flash.id='flash';c.film.host.append(flash);
      }
    },
    tick(dt){
      const cam=c.camera.position,p=rain.geometry.attributes.position,d=rain.userData.d;
      for(let i=0;i<N;i++) {
        const r=d[i];r[1]-=r[3]*dt;if(r[1]<0)r[1]+=24;
        const x=cam.x+((r[0]-cam.x)%46+69)%46-23,z=cam.z+((r[2]-cam.z)%46+69)%46-23,y=cam.y-9+r[1];
        p.setXYZ(2*i,x,y,z);p.setXYZ(2*i+1,x+.13,y+.85,z+.05);
      }
      p.needsUpdate=true;
      for(const b of bolts) {
        b.t+=dt;const k=min(1,b.t/1.55);
        b.disc.material.opacity=.42*k*k;b.rim.scale.setScalar(1.9-.9*k);
        if(k>=1 && !b.fork) {
          b.fork=fork(b);b.rim.visible=false;b.disc.material.opacity=.7;flash.animate([{opacity:.62},{opacity:0}],{duration:460,easing:'ease-out'});
          c.sound('thunder',max(.35,1-hypot(b.x-s.x,b.z-s.z)/110),.85+.3*random());
          if(!done && hypot(b.x-s.x,b.z-s.z)<4.3 && !s.crash){hits++;c.sound('whinny',.8,1.2);c.spook();c.card(`${hits} of 3`,'Too close','He’s still running. Keep off the marked ground.',1.6);}
        }
        if(b.fork){b.fork.material.opacity=max(0,1-(b.t-1.55)*3.6);b.disc.material.opacity=max(0,.7-(b.t-1.55)*.9);}
      }
      bolts=bolts.filter(b=>{if(b.t<2.5)return true;free(b.g);free(b.fork);return false;});
      if(done)return;
      t+=dt;way.track(s);
      if((next-=dt)<0 && way.along<way.length-40) {
        next=1.5+random()*1.3;
        const [x,z]=way.at(way.along+max(5,s.v*1.6)+(random()-.35)*7);strike(x+(random()-.5)*3,z+(random()-.5)*3);
        if(random()<.4){const a=random()*6.3;strike(x+13*cos(a),z+13*sin(a));}
      }
      const [x,z]=way.at(way.along+38);
      c.aim(this.name,'Ride for the ruins. Get off the rings before they close.',null);c.point([x,z,0,3]);c.clock(t);
      if(hits>=3){done=true;return {fail:'He’s had enough. Find your nerve and go again.',wait:1.6};}
      if(way.along>way.length-9 || hypot(s.x+1040,s.z+2350)<30){done=true;return 'win';}
    },
    get rings(){return bolts;},get way(){return way;},get time(){return t;},
    stop(){c.rain(0);c.clock(null);for(const b of bolts){free(b.g);free(b.fork);}bolts=[];free(rain);rain=null;flash?.remove();flash=null;},
    after(){c.daylight.set(.29);},
    win:()=>`Up in ${round(t)} seconds. You sat it out under the wall, and in the morning there were six horses behind the falls.`};
}

// ── 7. Hay up the falls track, on his back ──
function hay(c) {
  const {s}=c,way=road(trails[7].filter(([x,z])=>x>430 && z>-2020 && z<-1795)),LIMIT=105;
  let load=null,lean=0,rate=0,t=0,done=false,yaw=0;
  return {id:'hay',view:1.15,n:7,name:'Six Mouths',sub:'Get Dale’s hay up to the falls. Steady hands: it slides when he turns hard or hurries.',at:[438,-1800,14],facing:-.8,
    lead:'Dale takes hay up the falls track every morning. Meet his truck at the bottom.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'I’ve put two bales on the bank for you. My knee’s gone. It’s the course. Don’t say anything.',
      {ask:[['Who’s it for?','Gregory. Well. She’s a mare, it turns out. And the five she’s taken up with.'],['Can she even eat it?','She chews it up and drops it. I bring it anyway.']]},
      `Rope’s old, so ride it level. And get it there before the frost’s off, or they’ll have gone back in. Call it a hundred seconds.`]},
    begin(){
      lean=rate=t=0;done=false;yaw=s.yaw;way.reset();
      if(!load) {
        load=new T.Group();const b=builder(load);
        for(const e of [-1,1]) {
          b.box(0,-.12,e*.52,.98,.46,.44,0xd9a545,0,0,e*.12);for(const x of [-.27,.27])b.box(x,-.12,e*.52,.035,.48,.46,0x7c5a2c,0,0,e*.12);
          for(let i=0;i<26;i++)b.box((random()-.5)*.98,-.12+(random()-.5)*.48,e*(.74+.03*random()),.2,.014,.014,i%2?0xf0c869:0xb98a36,random()*3);
        }
        for(const x of [-.27,.27])b.box(x,.2,0,.05,.03,1.1,0x8a6b3c);
        b.finish(true);c.scene.add(load);
      }
    },
    tick(dt){
      const back=c.back();
      const turn=wrap(s.yaw-yaw)/max(dt,.001);yaw=s.yaw;
      if(!done) {
        t+=dt;way.track(s);
        const bounce=s.v>7.5?3.1:s.v>4.4?1.75:s.v>2?.5:.08;
        rate+=dt*(-7*lean-1.5*rate+1.05*turn*min(7,s.v)*.5+bounce*2.2*sin(t*5.3)*(.7+.5*sin(t*1.7)));
        lean+=rate*dt;
      } else {lean+=dt*3*Math.sign(lean||1);}
      load.position.copy(back);load.rotation.set(lean*.85,s.yaw,0,'YXZ');
      if(done && abs(lean)>1){load.position.y=max(ground(s.x,s.z)+.3,back.y-(abs(lean)-1)*1.4);}
      if(done)return;
      const [x,z]=way.at(way.along+34);
      c.aim(this.name,'Take the hay up to the falls. Slow down before the bends.',null);c.point([x,z,0,3]);
      c.clock(LIMIT-t);c.meter(abs(lean)>.34?'It’s slipping':'The load',min(1,abs(lean)));
      if(abs(lean)>=1 || s.crash || s.flight){done=true;c.sound('thud_a',.7,.7);return {fail:'The hay’s on the ground.',wait:1.8};}
      if(t>LIMIT){done=true;return {fail:'The frost’s gone, and so have they.',wait:.8};}
      if(way.along>way.length-7){done=true;return 'win';}
    },
    get lean(){return lean;},get way(){return way;},get time(){return t;},
    stop(){c.clock(null);c.meter(null);free(load);load=null;},
    win:()=>`${round(LIMIT-t)} seconds to spare. Six sets of prints go in behind the water. One of them has a chip in it.`};
}

export const chapters=c=>[varga(c),course(c),tail(c),storm(c),hay(c)];
