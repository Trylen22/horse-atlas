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
import {flyers} from './flyers.js';
import {sheep} from './sheep.js';
import {ducks} from './ducks.js';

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
  const {s}=c,SEE=19,WIDE=.6;let fan=null,mark=null,seen=0,got=false,ran=false,done=false;
  const covers=COVER.map(([x,z,w,d])=>{const [u,v]=world([x,z]);return [u-w/2,u+w/2,v-d/2,v+d/2];});
  covers.push([-20.2,-7.8,-580.2,-569.8]);
  const hidden=(a,b,u,v)=>covers.some(([l,r,n,f])=>{
    const dx=u-a||1e-9,dz=v-b||1e-9,p=(l-a)/dx,q=(r-a)/dx,k=(n-b)/dz,m=(f-b)/dz;
    const near=max(min(p,q),min(k,m)),far=min(max(p,q),max(k,m));return near<far && far>0 && near<1;});
  return {id:'gus',view:1.7,n:2,name:'Gus Varga',sub:'Get to his door without him seeing you. Keep to a walk: he can hear a trot.',at:[-3,-624,13],facing:-1.45,
    lead:'Cross the mill bridge and pull up past the yard, where the trail climbs.',
    talk:{who:'ann',name:'Ann Pruitt, on the phone',lines:[
      'It’s Ann again. Juniper was at that mill on the eighteenth of November, four days after she got out.',
      'It belongs to Gus Varga. He rang Dad about her before six that morning. He won’t tell me what happened, but he wrote Dad a bill for it and nailed it to his front door.',
      {ask:[['Can’t I just knock?','He met the last visitor with a shotgun. You can knock if you like.'],['What am I looking for?','The bill on his door, with Dad’s name on it. It’ll say what happened to Juniper there.']]},
      'He walks round the yard about now. Wait until he’s looking the other way, and hide behind the stacks of firewood.']},
    begin(){
      seen=0;got=ran=done=false;c.gus.patrol(ROUND);c.morning.ready();
      if(!fan) {
        const shape=new T.Shape();shape.moveTo(0,0);for(let i=0;i<=20;i++){const a=PI/2-WIDE+2*WIDE*i/20;shape.lineTo(SEE*cos(a),SEE*sin(a));}
        fan=flat(shape,glow(0xffd257,.3));fan.name='What Gus can see';c.scene.add(fan);
        // and where he is, seen over the woodpiles
        mark=new T.Mesh(new T.ConeGeometry(.24,.42,4).rotateX(PI),glow(0xffd257,.95));mark.material.depthTest=false;mark.renderOrder=20;c.scene.add(mark);
      }
      fan.visible=mark.visible=false;
    },
    tick(dt){
      if(done)return;
      const g=c.gus.at,dx=s.x-g.x,dz=s.z-g.z,d=hypot(dx,dz),live=c.gus.state==='round';
      fan.visible=mark.visible=live;fan.position.set(g.x,.3,g.z);mark.position.set(g.x,2.75+.08*sin(performance.now()/300),g.z);fan.rotation.y=g.yaw+PI;
      const off=abs(wrap(atan2(dx,dz)-g.yaw)),shut=hidden(g.x,g.z,s.x,s.z);
      let rate=-.22;
      if(live && d<SEE && off<WIDE && !shut)rate=1.5-.9*d/SEE;
      if(live && s.v>2.2 && d<26)rate=max(rate,.55);
      if(live && s.v>5 && d<40)rate=max(rate,1.1);
      if(live && d<3.4)rate=3;
      seen=min(1,max(0,seen+rate*dt));
      for(const m of [fan,mark])m.material.color.set(seen>.55?0xff5a3c:0xffd257);fan.material.opacity=.3+.2*seen;
      c.meter(seen>.02?rate>0 && (s.v>2.2 && (off>WIDE || shut))?'He can hear you':'He’s looking':'',seen>.02?seen:null);
      if(seen>=1 && got) {                                   // he has the bill already: now it is only a matter of leaving
        if(!ran){ran=true;c.gus.caught();}
        c.meter(null);
      } else if(seen>=1){done=true;c.meter(null);fan.visible=mark.visible=false;c.gus.caught();return {fail:'He saw you.',wait:4.4};}
      const door=hypot(s.x-DOOR[0],s.z-DOOR[1]);
      if(!got) {
        c.aim(this.name,'Read the bill on his front door. Keep off the yellow ground: that’s what he can see.',[...DOOR,2.4,2.4]);
        if(story2.papers.has('gus-bill') && door<4.2 && s.v<1.2){got=true;c.sound('paper',.12);}
      } else {
        c.aim(this.name,ran?'He’s seen you. Go!':'You have it. Get clear of the yard, any way you like.',null);
        if(door>31){done=true;return 'win';}
      }
    },
    stop(){c.gus.patrol(null);c.meter(null);free(fan);free(mark);fan=mark=null;},
    // What the bill says happened, seen (gusscene.js).
    scene:true,after:()=>c.morning.play(),
    win:()=>ran?'Out of the yard with the bill and most of your tail.':'You have his bill, and he never knew you were there.'};
}

// ── 4. Dale's course against Dale's time ──
export const DALE=32;
function course(c) {
  const {s}=c,by=Object.fromEntries(decks.map(d=>[d.name,d])),mid=n=>{const d=by[n];return [(d.x0+d.x1)/2,(d.z0+d.z1)/2,d.a+.2];};
  const marks=[mid('stack'),mid('towerA'),mid('towerB'),mid('roof1'),mid('nest'),[-56.8,-28,.6]],START=[-1.5,-50];
  let i=0,t=0,going=false,ground0=0,rings=[],done=false;
  return {id:'course',view:1.3,n:4,name:'Dale’s Course',sub:`Up the bales, along the beam, off the ski jump. Dale says ${DALE} seconds.`,at:[1,-50,8],facing:PI,
    lead:'Dale’s logging crew built a jumping course behind the farm. Go and look at it.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'This is Dale. I’m on the logging crew up in the pines. If you’re going after Juniper, that horse of Walt’s will need to jump.',
      'So try our course. We built it on our lunch breaks. It’s not inspected.',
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
      // The gap between the sheds wants the jump three metres early, which no one would guess: with enough speed he takes it himself.
      if(i===4 && !s.flight && s.v>=5 && abs(s.z+50)<2 && cos(s.yaw)<-.9) {
        const lead=(.135+min(.14,.76/s.v)+min(.19,1.04/s.v))*s.v;
        if(s.x<-46.75+lead && s.x>-46.4)c.jump();
      }
      const [x,z]=marks[i];
      c.aim(this.name,!going?'Take the bale steps at a trot or a canter. The clock starts on the first one.':i===4?s.x>-49?'Canter at the gap in the roof. He’ll jump it if he’s going fast enough.':'Whoa. Pull him up on the crow’s nest.':i<4?i===3?'Now canter. There’s a gap in the roof ahead, and he’ll jump it.':'Keep going west. Follow the rings.':'Turn left at a walk, then go down the ski jump and land it.',[x,z,2,i<5?marks[i][2]+3:3]);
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

// ── 6. Behind her at dusk: near enough to see, never near enough to push her ──
function tail(c) {
  const {s}=c,way=road(trails[3].filter(([,z])=>z<-640 && z>-872)),NEAR=11,FAR=48;
  // She walks a little way, pricks up, and looks round. While she is looking he has to stand still.
  const TELL=1.1,GRACE=.55;let clock=true,h=null,m=0,walk=0,stop=0,look=0,k=0,nerve=0,lost=0,done=false;
  return {id:'tail',view:1.35,n:6,name:'Don’t Crowd Her',sub:'Follow her and see where she goes. When she looks round, stand still.',at:[-909,-632,13],facing:1.45,
    lead:'Go back to the homestead. Earl says Juniper comes to his well at night to drink.',
    talk:{who:'earl',name:'Earl, on the phone',lines:[
      'This is Earl again. I look after the north well, and Juniper’s been drinking at it.',
      'Eleven-sixteen to eleven-forty at night, by the kitchen clock. It’s her, all right: one white back foot, with a black spot down against the hoof.',
      'Then she goes off up the trail. If we knew where she goes, you’d have a chance of bringing her home.',
      {ask:[['Why hasn’t anyone caught her?','You walk up to her and she leaves. She’s not frightened of you. She just doesn’t want to be brought in.'],['Where does she go?','I don’t know. I keep a rain gauge. I don’t keep a horse. You’ll have to follow her.']]},
      'Keep well back. She looks round every little while. When she does, stand still, and she’ll take you for scenery.']},
    async begin(){
      if(h===null){clock=c.daylight.playing;c.daylight.playing=false;}
      c.daylight.set(.752);
      m=16;k=0;walk=5;stop=look=0;nerve=lost=0;done=false;
      if(h)dispose(h);const [x,z]=way.at(m),[u,v]=way.at(m+3);h=actor(c.create,0,x,z,atan2(z-v,u-x));
    },
    tick(dt){
      if(!h)return;
      const d=hypot(h.x-s.x,h.z-s.z);
      if(done){const [u,v]=way.at(m+=dt*6);drive(h,c.pose,s,dt,{u:u+8,v,pace:6.5,rate:2.6});return;}
      const [px,pz]=way.at(m);
      const back=atan2(h.z-s.z,s.x-h.x),seen=stop>1.1 && look-stop>TELL+GRACE;   // from a moment after her head is round
      if(stop>0) {
        stop-=dt;const t=look-stop;
        drive(h,c.pose,s,dt,t<TELL?{lift:.55}:stop>1?{turn:back,lift:1}:{eat:k%2===0 && d>NEAR+3,lift:.2});
        if(t>=TELL && t-dt<TELL){c.sound('snort',.35,.85);if(k===1)c.say('The dog','Act natural.',null);if(k===3)c.say('The dog','I’m a bush.',null);}
        if(stop<=0)walk=7+5*random();
      } else {
        if(hypot(px-h.x,pz-h.z)<3)m+=dt*4;
        drive(h,c.pose,s,dt,{u:px,v:pz,pace:3.1,rate:1.8});
        if((walk-=dt)<0 && m<way.length-22){k++;look=stop=TELL+GRACE+2+1.3*random()+1;}
      }
      const fast=s.v>4.4,moving=seen && s.v>.45;
      nerve=min(1,max(0,nerve+dt*(moving?.42+.2*s.v:d<NEAR?.6+(NEAR-d)*.09:d<20 && fast?.55:-.13)));
      lost=min(1,max(0,lost+dt*(d>FAR?.2:-.4)));
      c.aim(this.name,stop>1?'She’s looking round. Stand still.':'Follow her at a walk or a trot, and keep well back.',null);
      c.point([h.x,h.z,d>FAR?0:1e9,3]);
      if(nerve>.02)c.meter(moving?'She can see you moving':d<NEAR?'Too close':'She’s uneasy',nerve);else if(lost>.02)c.meter('You’re losing her',lost);else c.meter(null);
      if(nerve>=1){done=true;c.sound('snort',.7,.8);return {fail:d<NEAR?'You crowded her, and she went.':'She saw you coming, and she went.',wait:2.6};}
      if(lost>=1){done=true;return {fail:'She’s gone on without you.',wait:1};}
      if(m>way.length-8){done=true;return 'win';}
    },
    get mare(){return h;},get wary(){return stop>1;},
    stop(){c.daylight.playing=clock;c.meter(null);if(h)dispose(h);h=null;},
    win:()=>'She went to the Wildflower Meadow. She knew the way, as if she goes there every night.'};
}

// ── 8. The ruins before the storm is on top of you ──
function storm(c) {
  const {s}=c,way=road(trails[3].filter(([,z])=>z<-1960 && z>-2325));
  let clock=true,rain=null,bolts=[],next=0,far=4,hits=0,t=0,done=false,flash=null,pines=[],later=[];const N=1100,LIFE=2.05,calm=matchMedia('(prefers-reduced-motion: reduce)');
  function strike(x,z) {
    const y=ground(x,z),disc=new T.Mesh(new T.CircleGeometry(3,40).rotateX(-PI/2),glow(0xbfe6ff,.0)),rim=new T.Mesh(new T.RingGeometry(2.7,3,48).rotateX(-PI/2),glow(0xe8f7ff,.95));
    const g=new T.Group();g.add(disc,rim);g.position.set(x,y+.22,z);
    const e=.8;g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize());
    c.scene.add(g);bolts.push({x,z,y,t:0,life:LIFE,power:1,g,disc,rim,fork:null});
  }
  // A bolt nobody has to dodge: on a pine by the trail, or away over the ridge.
  const away=(x,z,power,y=ground(x,z))=>{const b={x,z,y,t:0,life:0,power,g:null,fork:null};bolts.push(b);return b;};

  // Lightning breaks its way down: each stretch is split and knocked sideways, seven times over. Side branches leave it
  // downward and give out in the air.
  function crooked(a,b,knock) {
    let line=[a,b];
    for(let k=0;k<7;k++,knock*=.6) {
      const next=[line[0]];
      for(let i=1;i<line.length;i++)next.push(line[i-1].clone().lerp(line[i],.4+.2*random()).add(new T.Vector3((random()-.5)*knock,(random()-.5)*knock*.3,(random()-.5)*knock)),line[i]);
      line=next;
    }
    return line;
  }
  function ribbon(line,r0,r1,pos,ix) {                        // four-sided, thinning toward its end
    const o=pos.length/3;
    line.forEach((p,i)=>{const r=r0+(r1-r0)*i/(line.length-1);for(let q=0;q<4;q++)pos.push(p.x+r*cos(q*PI/2),p.y,p.z+r*sin(q*PI/2));});
    for(let i=1;i<line.length;i++)for(let q=0;q<4;q++){const a=o+4*(i-1)+q,b=o+4*(i-1)+(q+1)%4;ix.push(a,b,a+4,b,b+4,a+4);}
  }
  function fork(b) {
    const big=b.power<1?3.4:1,high=95*big,g=new T.Group();
    const from=new T.Vector3(b.x+34*big*(random()-.5),b.y+high,b.z+34*big*(random()-.5)),line=crooked(from,new T.Vector3(b.x,b.y,b.z),17*big),twigs=[];
    for(let n=0;n<5;n++) {
      const i=12+Math.floor(random()*(line.length*.68)),p=line[i],a=random()*6.3,l=high*(.14+.2*random());
      twigs.push(crooked(p,new T.Vector3(p.x+cos(a)*l*.8,p.y-l*.75,p.z+sin(a)*l*.8),7*big));
    }
    for(const [r,color,o] of [[.032,0xffffff,1],[.075,0xc4dcff,.3],[.2,0x8fb8ff,.1]]) {
      const pos=[],ix=[];ribbon(line,r*big*1.25,r*big,pos,ix);for(const w of twigs)ribbon(w,r*big*.6,r*big*.12,pos,ix);
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ix);
      const m=new T.Mesh(geo,glow(color,o));m.material.userData.full=o;m.material.blending=T.AdditiveBlending;m.frustumCulled=false;g.add(m);
    }
    c.scene.add(g);return g;
  }
  // How bright it is a moment after: the stroke, and a second one down the same path. Once and softly if less motion is asked for.
  const stroke=u=>u<0?0:calm.matches?.35*Math.exp(-u*5):Math.exp(-u*15)+(u>.13?.75*Math.exp(-(u-.13)*7):0);

  // ── two dead pines by the trail. As he comes up to one it is hit, and comes down across his way ──
  function pine(m) {
    const [x,z]=way.at(m),[u,v]=way.at(m+2),n=hypot(u-x,v-z)||1,dx=(u-x)/n,dz=(v-z)/n,side=random()<.5?-1:1,L=9.5;
    const px=-dz*side,pz=dx*side,bx=x-px*3.9,bz=z-pz*3.9,g=new T.Group(),trunk=new T.Group();
    g.position.set(bx,ground(bx,bz)-.1,bz);g.rotation.y=atan2(-pz,px);g.add(trunk);                    // +x of the group points across the trail
    const wood=builder(trunk);
    for(let i=0;i<6;i++)wood.part('pole',0,.8+i*1.55,0,.3-.034*i,1.6,.3-.034*i,i%2?0x5d4a3a:0x665243);
    for(let i=0;i<13;i++){const a=i*2.4,h=2.4+i*.55,l=.95-.045*i;wood.part('pole',cos(a)*l*.45,h+.1,sin(a)*l*.45,.045,l,.045,0x57463a,-cos(a)*1.25,0,sin(a)*1.25);}
    wood.finish(true);
    const fire=new T.Group();fire.visible=false;for(let i=0;i<4;i++){const f=new T.Mesh(new T.ConeGeometry(.17-.02*i,.75-.1*i,6).translate(0,.3,0),glow([0xff6a1c,0xffa02e,0xffd23c,0xfff0a0][i],.85));f.position.set((i-1.5)*.16,.1,(i%2-.5)*.2);fire.add(f);}g.add(fire);
    c.scene.add(g);
    const tip=ground(bx+px*L*.8,bz+pz*L*.8)-ground(bx,bz);
    return {m,x,z,dx,dz,g,trunk,fire,flat:PI/2-atan2(tip+.12,L*.8),t:-1,angle:0,spin:0,rest:false};
  }
  function falling(p,dt) {
    if(p.t<0) {
      if(way.along<p.m-max(20,s.v*3.1))return;
      p.t=0;p.fire.visible=true;const [x,z]=[p.g.position.x,p.g.position.z],b=away(x,z,1,p.g.position.y+9);b.near=true;c.sound('crack',.8,.7);
    }
    p.t+=dt;p.fire.children.forEach((f,i)=>f.scale.setScalar(.8+.25*sin(p.t*(13+3*i)+i)));
    if(p.t<.22)return;
    if(!p.rest) {
      p.spin+=(.25+2.6*sin(p.angle))*dt;p.angle+=p.spin*dt;
      if(p.angle>=p.flat){p.angle=p.flat;if(p.spin>.5)c.sound('thud_a',min(1,p.spin*.5),.75);p.spin*=-.2;if(abs(p.spin)<.12)p.rest=true;}
      p.trunk.rotation.z=-p.angle;
    }
    // He takes it himself at a trot or better, like a hurdle.
    const ahead=(p.x-s.x)*p.dx+(p.z-s.z)*p.dz,straight=cos(s.yaw)*p.dx-sin(s.yaw)*p.dz;
    if(!p.over && ahead<s.v*.42+.25 && ahead>.4 && straight>.7 && s.v>2.3 && abs((p.x-s.x)*p.dz-(p.z-s.z)*p.dx)<5.5){p.over=true;c.jump();}
  }
  return {id:'storm',view:1.35,n:8,name:'Thunder',sub:'Reach the Lookout Ruins. The ground lights up where lightning is about to hit. Go round it.',at:[-934,-1956,14],facing:2.0,
    lead:'Lily saw wild horses from the Lookout Ruins, up past the pines. Take the trail north from Dale’s whiteboard, and stop where it starts to climb.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'It’s Dale. Walt’s granddaughter, Lily, went up to the old ruins last month with his binoculars. She saw six horses down behind the falls.',
      'I’ve seen them too, and one’s got a white back foot. That’ll be Juniper. You can see where they live from up there.',
      'If you’re going, go now. There’s a storm coming over the ridge.',
      {ask:[['Can’t it wait?','She’s an old horse and it’s December. I wouldn’t.'],['How bad?','I’ve got the crew sitting in the truck with the windows up.']]},
      'There’s a roof on one end. Get under it, and don’t stop beneath anything tall.']},
    begin(){
      if(!rain)clock=c.daylight.playing;c.daylight.playing=false;c.daylight.set(.768);hits=0;t=0;next=3;far=1.2;done=false;way.reset();c.rain(1);
      for(const p of pines)free(p.g);pines=[.36,.7].map(k=>pine(way.length*k));later=[];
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
      let light=0;
      for(const b of bolts) {
        b.t+=dt;const k=b.life?min(1,b.t/b.life):1,u=b.t-b.life;
        if(b.g){b.disc.material.opacity=.42*k*k;b.rim.scale.setScalar(1.9-.9*k);}
        const d=hypot(b.x-s.x,b.z-s.z);
        if(k>=1 && !b.fork) {
          b.fork=fork(b);
          if(b.g)b.rim.visible=false;
          if(b.power===1 && d<60 && !calm.matches)flash.animate([{opacity:.3},{opacity:0}],{duration:380,easing:'ease-out'});
          later.push({in:d/343,vol:b.power<1?.34:max(.4,1-d/110),rate:b.power<1?.55+.15*random():.85+.3*random()});       // the sound comes after the light
          if(b.g && !done && d<2.6 && !s.crash){hits++;c.sound('whinny',.8,1.2);c.spook();c.card(`${hits} of 5`,'Too close','He’s still running. Go round the lit ground.',1.6);}
        }
        if(b.fork) {
          const l=stroke(u);light+=l*(b.power<1?.42:max(.45,1-d/160));
          for(const m of b.fork.children)m.material.opacity=m.material.userData.full*min(1,l*1.5);
          b.fork.visible=l>.02;if(b.g)b.disc.material.opacity=max(0,.7-u*.9);
        }
      }
      bolts=bolts.filter(b=>{if(b.t<b.life+1)return true;free(b.g);free(b.fork);return false;});
      c.daylight.flash(light<.012?0:round(min(1.15,light)*60)/60);
      later=later.filter(q=>{if((q.in-=dt)>0)return true;c.sound('thunder',q.vol,q.rate);return false;});
      for(const p of pines)falling(p,dt);
      if((far-=dt)<0){                                         // over the ridge, in front of him where it can be seen
        far=4+5*random();const a=s.yaw+(random()-.5)*1.1,d=420+380*random();away(s.x+cos(a)*d,s.z-sin(a)*d,.5,ground(s.x,s.z)+30);
      }
      if(done)return;
      t+=dt;way.track(s);
      if((next-=dt)<0 && way.along<way.length-40) {
        const up=way.along/way.length;next=3.1-1.1*up+random()*1.1;         // closer together the higher he gets
        const m=way.along+max(8,s.v*LIFE)+(random()-.4)*6;
        if(!pines.some(p=>p.t<2.5 && p.m>way.along-4 && abs(p.m-m)<13)) {   // one thing at a time
          const [x,z]=way.at(m);strike(x+(random()-.5)*4,z+(random()-.5)*4);
          if(random()<.4+.3*up){const a=random()*6.3;strike(x+16*cos(a),z+16*sin(a));}
        }
      }
      const [x,z]=way.at(way.along+38);
      c.aim(this.name,'Ride for the ruins. Go round the lit ground before the ring closes.',null);c.point([x,z,0,3]);c.clock(t);
      if(hits>=5){done=true;return {fail:'He’s had enough. Find your nerve and go again.',wait:1.6};}
      if(way.along>way.length-9 || hypot(s.x+1040,s.z+2350)<30){done=true;return 'win';}
    },
    get rings(){return bolts.filter(b=>b.g);},get pines(){return pines;},get way(){return way;},get time(){return t;},
    stop(){c.daylight.flash(0);c.daylight.playing=clock;c.rain(0);c.clock(null);for(const b of bolts){free(b.g);free(b.fork);}bolts=[];for(const p of pines)free(p.g);pines=[];later=[];free(rain);rain=null;flash?.remove();flash=null;},
    after(){c.daylight.set(.29);},
    win:()=>`Up in ${round(t)} seconds. You sat out the storm under the wall. In the morning you could see six horses behind the falls, and one of them is Juniper.`};
}

// ── 9. Hay up the falls track, on his back ──
function hay(c) {
  const {s}=c,way=road(trails[7].filter(([x,z])=>x>430 && z>-2020 && z<-1795)),LIMIT=90;
  let load=null,lean=0,rate=0,t=0,done=false,yaw=0;
  return {id:'hay',view:1.15,n:9,name:'Six Mouths',sub:'Get Dale’s hay up to the falls. Steady hands: it slides when he turns hard or hurries.',at:[438,-1800,14],facing:-.8,
    lead:'Dale takes hay to Juniper every morning. Meet his truck at the bottom of the falls track.',
    talk:{who:'dale',name:'Dale, on the phone',lines:[
      'It’s Dale. Every morning I take hay up to the falls, for Juniper and the five wild horses she’s living with.',
      'You’ll have to do it today. My knee’s gone. It’s the course. Don’t say anything. I’ve put two bales on the bank for you.',
      {ask:[['Why do you call her Gregory?','I named her before I got a proper look. Turns out she’s a mare.'],['Can she even eat it?','Not really. Her teeth are too worn. She chews it up and drops it. I bring it anyway.']]},
      `Rope’s old, so ride it level. You’ve got about a minute and a half before they go back in behind the falls.`]},
    begin(){
      lean=rate=t=0;done=false;yaw=s.yaw;way.reset();
      if(!load) {
        load=new T.Group();const b=builder(load);
        for(const e of [-1,1]) {
          b.box(0,-.2,e*.37,.86,.42,.3,0xd9a545,0,0,e*.2);for(const x of [-.24,.24])b.box(x,-.2,e*.37,.035,.44,.32,0x7c5a2c,0,0,e*.2);
          for(let i=0;i<26;i++)b.box((random()-.5)*.86,-.2+(random()-.5)*.44,e*(.52+.03*random()),.2,.014,.014,i%2?0xf0c869:0xb98a36,random()*3);
        }
        for(const x of [-.24,.24])b.box(x,.03,0,.05,.03,.72,0x8a6b3c);
        b.finish(true);c.scene.add(load);
      }
    },
    tick(dt){
      const back=c.back();
      const turn=wrap(s.yaw-yaw)/max(dt,.001);yaw=s.yaw;
      if(!done) {
        t+=dt;way.track(s);
        const bounce=s.v>7.5?3.1:s.v>4.4?1.75:s.v>2?.5:.08;
        rate+=dt*(-7*lean-1.5*rate+1.05*turn*min(7,s.v)+bounce*2*sin(t*3.05)*(.7+.5*sin(t*.83)));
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
    win:()=>`${round(LIMIT-t)} seconds to spare. Six sets of hoofprints go in behind the waterfall. One of them is Juniper’s.`};
}

export const chapters=c=>[varga(c),Object.assign(flyers(c),{facing:-.61,view:1.3}),course(c),sheep(c),tail(c),ducks(c),storm(c),hay(c)];
