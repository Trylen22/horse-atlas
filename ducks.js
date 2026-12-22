// Mission 7, Ducks in a Row: a duck at the boathouse has lost her ducklings out on the lake. He swims up to them and they
// follow on behind. There is a pike, who can be chased off, and one duckling more than there should be.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {places,ground} from './valley.js';
import {lump,skin} from './stock.js';

const {hypot,atan2,min,max,cos,sin,abs,random,floor,round,exp,PI}=Math;
const [BX,BZ]=places.boathouse,WATER=-1,START=[BX-4,BZ-16],NEST=[BX+20,BZ-23],COUNT=5,LIMIT=420;
const wrap=a=>atan2(sin(a),cos(a));
const chick=(tint,face)=>mergeGeometries([lump('ball',0,.07,0,.17,.1,.115,tint),lump('ball',-.15,.12,0,.06,.045,.05,tint,-.5),lump('ball',.11,.2,0,.088,.088,.082,face),lump('ball',.2,.185,0,.045,.018,.034,0xe08a24),
  lump('ball',.15,.225,.062,.015,.017,.012,0x14110f),lump('ball',.15,.225,-.062,.015,.017,.012,0x14110f),lump('ball',-.02,.1,.1,.09,.05,.026,face),lump('ball',-.02,.1,-.1,.09,.05,.026,face)]);
const hen=()=>mergeGeometries([lump('ball',0,.12,0,.34,.17,.2,0x9a7650),lump('ball',-.3,.2,0,.12,.06,.09,0x7b5b3c,-.5),lump('ball',.2,.26,0,.1,.16,.09,0xa9845c),lump('ball',.25,.42,0,.115,.1,.095,0x8a6846),lump('ball',.37,.4,0,.08,.024,.05,0xd98f2f),
  lump('ball',.29,.45,.077,.017,.02,.013,0x14110f),lump('ball',.29,.45,-.077,.017,.02,.013,0x14110f),lump('ball',-.05,.17,.17,.22,.1,.05,0x80603f),lump('ball',-.05,.17,-.17,.22,.1,.05,0x80603f),lump('box',-.12,.17,.215,.12,.05,.02,0x3f6fb0),lump('box',-.12,.17,-.215,.12,.05,.02,0x3f6fb0)]);
// Long, flat in the head, fins set right back; the top of him is just out of the water.
const pike=()=>mergeGeometries([lump('ball',0,-.05,0,1.0,.17,.17,0x4c5f33),lump('ball',.05,-.13,0,.95,.13,.15,0xc9c89a),lump('ball',.92,-.03,0,.42,.085,.13,0x56693a),lump('box',-.62,.12,0,.3,.24,.03,0x7a4a2a,.35),lump('box',-1.08,-.02,0,.3,.36,.03,0x7a4a2a),
  lump('ball',.86,.05,.085,.035,.035,.025,0xe8c33a),lump('ball',.86,.05,-.085,.035,.035,.025,0xe8c33a),lump('ball',.87,.055,.102,.016,.02,.014,0x14110f),lump('ball',.87,.055,-.102,.016,.02,.014,0x14110f),
  ...[-.6,-.3,0,.3,.55].flatMap((x,i)=>[1,-1].map(s=>lump('ball',x,.02,s*.13,.07,.03,.05,0xb9bf7c,0,s*(i%2?.4:-.3))))]);

export function ducks(c) {
  const {s}=c;let all=[],mother=null,fish=null,flock=null,path=[],line=[],t=0,home=0,ending=0,done=false,told={},met=0,film=false;
  const head=[0,0],P={};
  const over=(a,up=.62)=>v=>v.set(a.x,WATER+up+(a.y||0),a.z);
  const once=(id,...say)=>{if(told[id])return;told[id]=1;c.say(...say);};
  const boat=[BX+11.8,BZ-2.3];

  function build() {
    flock=new T.Group();flock.name='Ducklings';c.scene.add(flock);
    const mesh=g=>{const m=new T.Mesh(g,skin);m.castShadow=true;m.frustumCulled=false;flock.add(m);return m;};
    all=[[...boat,'boat'],[BX+39,BZ-14,'still'],[BX+52,BZ-34,'still'],[BX+72,BZ-6,'run'],[0,0,'pike'],[0,0,'extra']].map(([x,z,job],i)=>(
      {i,job,x,z,y:job==='boat'?.36:0,yaw:random()*6,v:0,mode:'out',m:mesh(chick(job==='extra'?0x8d7a52:0xf4cd45,job==='extra'?0xb49a63:0xf9dc6e)),tired:0,n:random()*6}));
    mother={x:NEST[0],z:NEST[1],yaw:.4,m:mesh(hen())};
    Object.assign(P,{x:BX+66,z:BZ-46,yaw:0,v:.7,mode:'idle',t:0});fish=mesh(pike());
    all[5].m.visible=false;
  }
  // Swim toward a point, no quicker than `most`.
  function swim(d,x,z,most,dt,near=.08) {
    const u=x-d.x,w=z-d.z,l=hypot(u,w),want=l<near?0:min(most,l*2.6);
    d.v+=(want-d.v)*(1-exp(-6*dt));
    if(l>near){const a=wrap(atan2(-w,u)-d.yaw);d.yaw+=a*(1-exp(-7*dt));}
    const q=l>1e-4?d.v*dt/l:0;if(q<1){d.x+=u*q;d.z+=w*q;}
    return l;
  }
  function trail(d) {                                        // where the horse was, d metres of swimming ago
    return path[min(path.length-1,round(d/.2))];
  }
  function gather(d) {
    d.mode='line';d.y=0;const k=line.findIndex(q=>q.job==='extra');k<0?line.push(d):line.splice(k,0,d);
    c.sound('hoof_a',.14,2.2);
    if(d.met)return;d.met=true;met++;
    if(d.job==='boat')c.say('A duckling','I was the captain.',over(d));
    else if(d.job==='run')c.say('A duckling','Fine. But I was winning.',over(d));
    else if(d.job==='pike'){c.say('A duckling','It’s a really good boat.',over(d));c.say('The pike','I am not a boat.',over(P,.5),.2);P.mode='hunt';P.t=-5;}
    else if(!told.mother){told.mother=1;c.say('A duckling','Are you my mother?',over(d));}
    else {c.say('A duckling','That’s not our mother.',over(d));c.say('Another duckling','He might be.',over(line[0]),.2);}
    // While nobody is counting, somebody tags on at the back.
    if(met===3){const e=all[5],p=trail(9);e.x=p[0]-4;e.z=p[1]-5;e.mode='line';e.m.visible=true;line.push(e);}
  }
  function loose(d,dt) {
    const a=hypot(head[0]-d.x,head[1]-d.z);
    if(d.bolt>0) {d.bolt-=dt;d.x+=cos(d.yaw)*4.6*dt;d.z-=sin(d.yaw)*4.6*dt;return;}
    if(d.job==='pike' && !d.met) {d.x=P.x+cos(P.yaw)*-.1;d.z=P.z+sin(P.yaw)*.1;d.y=.1;d.yaw=P.yaw;}
    else if(d.job==='boat' && !d.met){d.yaw=-.4+.3*sin(t*.4);d.y=.34+.05*sin(t*1.1+2);}
    else if(d.job==='run' && !d.met && a<11 && s.swim>.5) {
      // Off he goes, round a corner of the lake he has decided is his. He tires before the horse does.
      once('run','A duckling','YOU’LL NEVER CATCH ME!',over(d));
      d.tired+=dt;const away=atan2(-(d.z-head[1]),d.x-head[0])+.75*sin(t*1.3),far=hypot(d.x-BX-74,d.z-BZ+12);
      const back=atan2(-(BZ-12-d.z),BX+74-d.x),to=far>24?back:away;
      d.yaw+=wrap(to-d.yaw)*(1-exp(-4*dt));d.v=max(.7,2.9-.17*d.tired);d.x+=cos(d.yaw)*d.v*dt;d.z-=sin(d.yaw)*d.v*dt;
    } else {const r=.5;d.yaw+=.5*dt*(d.i%2?1:-1);d.x+=cos(d.yaw)*r*dt*.6;d.z-=sin(d.yaw)*r*dt*.6;}
    if(a<(d.job==='boat'?3.6:2.7) && s.swim>.2)gather(d);
  }
  function hunter(dt) {
    P.t+=dt;const last=[...line].reverse().find(d=>d.job!=='extra'),a=hypot(head[0]-P.x,head[1]-P.z);
    let x=BX+66+7*cos(t*.12),z=BZ-46+7*sin(t*.12),most=.9;
    if(P.mode!=='idle') {
      if(P.mode==='hunt' && P.t>0 && a<3.6 && s.swim>.5){P.mode='away';P.t=0;P.to=atan2(-(P.z-head[1]),P.x-head[0]);c.splash?.(new T.Vector3(P.x,WATER,P.z));c.sound('water',.4,.8);once('shoo','The pike','I was only looking.',over(P,.5),.2);}
      if(P.mode==='away') {
        x=P.x+cos(P.to)*8;z=P.z-sin(P.to)*8;most=P.t<2.4?5:1.2;
        if(ground(x,z)<-2.4){}else P.to+=2.4*dt;
        if(P.t>10){P.mode='hunt';P.t=0;}
      } else if(P.t>0 && last && hypot(last.x-NEST[0],last.z-NEST[1])>17) {
        x=last.x;z=last.z;most=1.95;
        if(hypot(P.x-x,P.z-z)<1.25) {                          // he never gets one. They go off like fireworks
          line.splice(line.indexOf(last),1);last.mode='out';last.bolt=2.1;last.yaw=P.yaw+(random()-.5)*1.6;c.sound('water',.5,1.4);c.splash?.(new T.Vector3(x,WATER,z));
          c.say('A duckling',told.shark?'NOT AGAIN!':'BIG FISH! BIG FISH!',over(last));told.shark=1;P.mode='away';P.t=0;P.to=P.yaw+PI*.8;
        }
      }
    }
    swim(P,x,z,most,dt,.4);
  }

  // Low over the water beside the two of them while she counts.
  function watch() {
    const eye=new T.Vector3(),mid=new T.Vector3(),from=k=>()=>{
      const u=head[0]-mother.x,w=head[1]-mother.z,l=hypot(u,w)||1,side=u>0?1:-1,far=max(3.8,l*1.08)-k;   // from the lake side of the line between them
      mid.set(mother.x+u*.54,WATER+.55,mother.z+w*.54);const put=q=>eye.set(mid.x-q*w/l*far,WATER+.95,mid.z+q*u/l*far);put(side);
      if(ground(eye.x,eye.z)>WATER-.3)put(-side);
      return {pos:eye.clone(),look:mid.clone(),fov:42};
    };
    film=true;c.film.play({from:from(0),to:from(.5),secs:11,easeIn:.6}).catch(()=>{}).finally(()=>{film=false;});
  }

  return {id:'ducks',view:2.1,n:7,name:'Ducks in a Row',sub:'Swim out to the ducklings. They’ll follow you back to their mother.',at:[...START,12],facing:0,
    lead:'Lily wants help with a duck. Go to the boathouse on Juniper Lake, and she’ll ring you there.',
    talk:{who:'lily',name:'Lily Pruitt, on the phone',lines:[
      'Hi, it’s Lily again. Are you at the boathouse? Is the duck there?',
      'She’s lost her ducklings. I counted five on Sunday. I know it’s December. Nobody told the duck.',
      {ask:[['How do I catch them?','You don’t. Just swim up to them. They’ll follow anything.'],['Can horses swim?','Grandpa said they can. He said it’s the horse’s idea that matters.']]},
      'There’s a pike as well. He’s massive. If he goes after them, swim straight at him and he’ll clear off.',
      'Grandpa fed that duck every time he went to the pier. He always had a letter in his pocket when he went, and never when he came back.']},
    begin(){
      this.stop();build();t=home=ending=met=0;done=false;told={};line=[];path=[];
      for(let i=0;i<90;i++)path.push([s.x-cos(s.yaw)*i*.2,s.z+sin(s.yaw)*i*.2]);
    },
    tick(dt){
      if(!flock)return;
      dt=min(dt,.05);t+=dt;head[0]=s.x+cos(s.yaw)*1.25;head[1]=s.z-sin(s.yaw)*1.25;
      if(hypot(s.x-path[0][0],s.z-path[0][1])>.2){path.unshift([s.x,s.z]);if(path.length>90)path.pop();}
      hunter(dt);
      const near=hypot(s.x-mother.x,s.z-mother.z);
      for(const d of all) {
        if(d.mode==='out'){if(d.job!=='extra')loose(d,dt);}
        else if(d.mode==='line') {
          const k=line.indexOf(d),[x,z]=trail(2.3+.78*k);
          if(ground(x,z)<WATER-.12)swim(d,x,z,4.1,dt);
          if(near<8 && (d.job!=='extra' || home===COUNT)) {
            line.splice(k,1);d.mode='home';
            if(d.job!=='extra'){d.slot=home++;c.sound('thud_b',.3,1.4+home*.08);}else d.slot=5;
          }
        } else if(d.slot===5){const u=mother.x-head[0],w=mother.z-head[1],l=hypot(u,w)||1;swim(d,head[0]+u/l*.9,head[1]+w/l*.9,3.4,dt);}   // right under the horse's nose
        else {const a=.6+d.slot*1.1+t*.05;swim(d,mother.x+cos(a)*.95,mother.z+sin(a)*.95,1.6,dt);}
      }
      mother.yaw+=wrap(atan2(-(s.z-mother.z),s.x-mother.x)-mother.yaw)*(1-exp(-2*dt));
      const place=(m,d,y,roll=0,pitch=0)=>{m.position.set(d.x,WATER+y,d.z);m.rotation.set(roll,d.yaw,pitch,'YXZ');};
      for(const d of all)place(d.m,d,(d.y||0)+.012*sin(t*3+d.n)+(d.bolt>0?.12*abs(sin(t*13)):0),.09*sin(t*(d.v>.4?11:2)+d.n),d.bolt>0?.35:0);
      place(mother.m,mother,.015*sin(t*2.1),.03*sin(t*1.7));
      place(fish,P,-.02+(P.mode==='away' && P.t<2.4?-.16:0),0,0);fish.rotation.y+=.09*sin(t*(2+3*P.v));
      if(ending) {
        ending+=dt;c.clock(null);c.meter(null);c.point(null);
        if(ending>11.5){done=true;return 'win';}
        return;
      }
      if(t>1.5)once('hen','The duck','I only turned round for a second.',over(mother,.85));
      const out=all.filter(d=>d.mode==='out' && d.job!=='extra').sort((a,b)=>hypot(a.x-s.x,a.z-s.z)-hypot(b.x-s.x,b.z-s.z)),held=line.some(d=>d.job!=='extra');
      const hunted=held && P.mode==='hunt' && P.t>0 && hypot(P.x-s.x,P.z-s.z)<20;
      c.clock(t);if(home)c.meter(`With their mother: ${home} of ${COUNT}`,home/COUNT,true);else c.meter(null);
      if(hunted){c.aim(this.name,'The pike’s after them. Swim straight at him and he’ll clear off.',null);c.point([P.x,P.z,0,.6]);}
      else if(out.length){c.aim(this.name,'Swim up to the ducklings, and they’ll follow you.',null);c.point([out[0].x,out[0].z,0,.9]);}
      else {c.aim(this.name,'That’s everyone. Take them back to their mother, by the boathouse.',null);c.point([...NEST,0,1.1]);}
      if(home===COUNT) {
        ending=.01;c.gait(0);watch();c.aim(this.name,'She’s counting them.',null);
        c.say('The duck','One, two, three, four, five... six.',over(mother,.85));c.say('The duck','I only had five.',over(mother,.85),.3);c.say('The sixth one','I’m with the horse.',over(all[5]),.4);
      }
      if(t>LIMIT && !done){done=true;return {fail:'She’s gone out to look for them herself.',wait:.8};}
    },
    get all(){return all;},get line(){return line;},get fish(){return P;},get home(){return home;},get time(){return t;},get shot(){return film;},nest:NEST,
    after(){c.place(...START,0);},
    stop(){c.clock(null);c.meter(null);if(flock){flock.removeFromParent();flock.traverse(m=>m.geometry?.dispose());flock=null;}all=[];line=[];},
    win:()=>`Five ducklings home in ${t>=71.5?`${floor((t-11.5)/60)} min ${round((t-11.5)%60)} s`:`${round(t-11.5)} seconds`}. The sixth won’t say where he came from.`};
}
