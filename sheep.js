// Mission 5, Linda: Earl's seventeen sheep are at the church, and have to be walked home to the fold.
// The flock is the one that lives at the fold (outposts.js, stock.js); here it is only told where to be and what to think.
import {places,ground} from './valley.js';
import {story2} from './story.js';

const {hypot,min,max,cos,sin,abs,random,floor,round,exp}=Math;
const [FX,FZ]=places.fold,GATE=[FX,FZ+6.4],MOUTH=[FX,FZ+9.2],LAWN=[-263,-409],COUNT=17,LINDA=3,LIMIT=480;   // the gate is on the far side from the church
const inside=a=>abs(a.x-FX)<5.6 && a.z<GATE[1]-.7 && a.z>FZ-5.6;

export function sheep(c) {
  const {s}=c;let flock=null,t=0,done=false,won=false,home=0,loose=false,bolts=0,calm=0,spree=0,off=[0,0],mid=[0,0],began=0,panics=0,told={};
  const over=a=>v=>v.set(a.x,ground(a.x,a.z)+1.5,a.z);
  const herd=()=>c.sites?.get('fold')?.stock;
  function put(f,where) {
    f.steer=null;f.where=where;
    if(where==='church')f.place(...LAWN,7);
    else if(where==='pen')f.place(FX,FZ,2.6,.95);
    else f.place(FX-6,FZ+17,7);
  }
  // Where a sheep that is minding the horse would like to end up: round the east end of the fold, then its gate.
  const toward=a=>a.z<FZ+3 && a.x>FX-9?[FX+15+max(0,FZ-40-a.z)*.12,FZ+17]:MOUTH;

  function mind(a,i,dt) {
    const dx=a.x-s.x,dz=a.z-s.z,d=hypot(dx,dz)||1;
    if(a.home) {                                               // in: find a place to stand, and stay there
      const u=a.spot[0]-a.x,w=a.spot[1]-a.z,l=hypot(u,w);
      return l>.7 && a.wait>0?{u:u/l,w:w/l,want:1.5}:{u:0,w:0,want:0};
    }
    // Nearly everybody is in and she isn't: a few seconds of that and she runs for it, straight over the wall.
    if(home>=COUNT-3 && !loose && hypot(a.x-FX,a.z-FZ)<70) {
      a.alone=(a.alone??0)+dt;
      if(a.alone>5+2*(i%3)) {
        if(!told.wait){told.wait=1;c.say('A sheep','WAIT FOR ME!',over(a));}
        const q=max(abs(a.x-FX),abs(a.z-FZ))-6.4,l=hypot(FX-a.x,FZ-a.z)||1;a.over=true;a.lift=1.5*exp(-1.1*q*q);return {u:(FX-a.x)/l,w:(FZ-a.z)/l,want:q>3?4.8:3.2};
      }
    }
    // Close to the gate they see it, and go in one behind another.
    const gx=a.x-GATE[0],gz=a.z-GATE[1];
    if(!(loose && i===LINDA) && gz>-1.2 && hypot(gx,gz)<15 && (d<20 || home>0)) {
      // Linda has never used a gate, and anyone who can't get at it after a while goes over the wall as well.
      a.queue=(a.queue??0)+dt;
      if((i===LINDA && hypot(gx,gz)<9) || a.queue>8)a.over=true;
      if(a.over){const q=max(abs(a.x-FX),abs(a.z-FZ))-6.4,l=hypot(FX-a.x,FZ-a.z)||1;a.lift=1.5*exp(-1.1*q*q);return {u:(FX-a.x)/l,w:(FZ-a.z)/l,want:3.2};}
      const to=abs(gx)<1.05 || gz<.4?[GATE[0]+gx*.3,GATE[1]-3]:[MOUTH[0],MOUTH[1]+(gx>1.2?1.6:min(4,abs(gx)*.35)-1.4)],u=to[0]-a.x,w=to[1]-a.z,l=hypot(u,w)||1;
      return {u:u/l,w:w/l,want:2.6};
    }
    const fast=s.v>7.2,shy=fast?19:14,f=max(0,1-d/shy),cx=mid[0]-a.x,cz=mid[1]-a.z,cl=hypot(cx,cz)||1;
    if(i===LINDA && loose) {
      if(spree>0)return {u:off[0],w:off[1],want:5};
      if(f>0)return {u:dx/d+.75*cx/cl,w:dz/d+.75*cz/cl,want:1.2+4*min(1,f*1.6)};
      return {u:0,w:0,want:0};
    }
    if(fast && d<11 && !(a.scared>0)) {
      a.scared=1.8+random();a.wild=(random()<.5?-1:1)*(.7+.8*random());
      if(t-panics>12){panics=t;if(!told.panic){told.panic=1;c.say('A sheep','EVERY SHEEP FOR HERSELF!',over(a));}}
    }
    if(a.scared>0){const k=cos(a.wild),n=sin(a.wild);return {u:dx/d*k-dz/d*n,w:dx/d*n+dz/d*k,want:5.4};}
    // They go as one: away from him, a little toward home, and in to the middle. The ones at the back hurry, the ones in
    // front dawdle, and each has her own idea of a straight line, so they bunch and shuffle instead of marching in a row.
    const ox=mid[0]-s.x,oz=mid[1]-s.z,ol=hypot(ox,oz)||1,press=max(f,min(1,max(0,(shy+5-ol)/14)));
    if(press>0)a.push=1.6;
    if(a.push>0) {
      const [gx1,gz1]=toward(a),hx=gx1-a.x,hz=gz1-a.z,hl=hypot(hx,hz)||1,k=press>0?.8:.3,pull=min(1.5,cl/4.5);
      let u=k*ox/ol+.65*hx/hl,w=k*oz/ol+.65*hz/hl;const l=hypot(u,w)||1;u/=l;w/=l;
      const lag=(cx*u+cz*w-3.4*sin(i*1.9))/4,wide=(cz*u-cx*w)*.22,sway=.35*sin(t*.7+i*2.4)+max(-1.3,min(1.3,wide));   // how far behind her place she is, and how far out to the side
      return {u:u+pull*cx/cl*.7+f*.25*dx/d-w*sway,w:w+pull*cz/cl*.7+f*.25*dz/d+u*sway,want:(press>0?1.2+3.4*press:1.2*min(1,a.push))*min(1.55,max(.5,1+.6*lag))};
    }
    if(cl>7)return {u:cx/cl,w:cz/cl,want:1.7};                 // nobody likes to be left on her own
    return {u:0,w:0,want:0};
  }

  return {id:'sheep',view:1.5,n:5,name:'Linda',sub:'Walk Earl’s sheep home from the church. Gallop at them and they’ll scatter.',at:[-222,-434,13],facing:-2.6,
    lead:'Earl, the neighbour, has lost his sheep. They’re at the church, on the road from the mill to the homestead. He’ll ring you there.',
    talk:{who:'earl',name:'Earl, on the phone',lines:[
      'This is Earl. I’m your neighbour, up at the homestead. My sheep got out.',
      'There are seventeen. They’re at the church, eating the flowers off the graves.',
      {ask:[['How did they get out?','I tied the gate shut with string. Linda ate the string.'],['Which one is Linda?','The dark one. You won’t need telling.']]},
      'Walk them back to my fold. It’s stone, with a green hut beside it. Stay behind them and don’t gallop, or you’ll have seventeen separate problems.',
      'Do that and I’ll leave my weather book out for you. I wrote down what I saw the evening Juniper got out.']},
    // Between times: at the church while Earl is waiting for him, in the fold once he has brought them back. Never moved in sight.
    tend(offered,result) {
      const f=herd();if(!f)return;
      const want=offered?'church':result>0?'pen':'out';
      if((f.where??'out')===want || hypot(f.all[0].x-s.x,f.all[0].z-s.z)<110)return;
      const [x,z]=want==='church'?LAWN:places.fold;
      if(hypot(x-s.x,z-s.z)>(want==='church'?45:110))put(f,want);
    },
    begin(){
      flock=herd();if(!flock)throw Error('no flock');
      put(flock,'church');for(const a of flock.all){a.home=a.over=false;a.push=a.scared=a.wait=a.queue=a.alone=a.lift=0;}
      t=home=bolts=spree=calm=0;panics=-99;done=won=loose=false;told={};mid=[...LAWN];began=hypot(LAWN[0]-MOUTH[0],LAWN[1]-MOUTH[1]);
      (story2.moments??={}).sheep=1;                         // they have met him now (moments.js)
      flock.steer=mind;
    },
    tick(dt){
      if(!flock || done)return;
      t+=dt;spree-=dt;
      let x=0,z=0,n=0,far=null,least=0;const linda=flock.all[LINDA];
      for(const a of flock.all) {
        a.push-=dt;a.scared-=dt;a.wait-=dt;
        if(!a.home && inside(a)) {
          a.home=true;a.over=false;a.lift=0;a.wait=7;a.hop=.42;home++;a.spot=[FX+(random()-.5)*8.4,FZ+(random()-.62)*8];
          c.sound('thud_b',.3,1.3+home*.03);
          if(home===12)c.say('The dog','Don’t count them. You’ll fall asleep.',null);
          if(a===linda)c.say('Linda','He was quite nice, for a wolf.',over(a));
        }
        if(!a.home && !(a===linda && loose)){x+=a.x;z+=a.z;n++;}
      }
      if(n)mid=[x/n,z/n];
      for(const a of flock.all)if(!a.home){const d=hypot(a.x-mid[0],a.z-mid[1]);if(d>least){least=d;far=a;}}
      // Linda has other ideas, twice on the way.
      const along=1-hypot(mid[0]-MOUTH[0],mid[1]-MOUTH[1])/began;
      if(!loose && !linda.home && n>1 && bolts<2 && t>calm && along>[.24,.56][bolts] && linda.v>.5) {
        const hx=MOUTH[0]-mid[0],hz=MOUTH[1]-mid[1],l=hypot(hx,hz)||1,side=((linda.x-mid[0])*-hz+(linda.z-mid[1])*hx)<0?-1:1;
        off=[side*-hz/l+.25*hx/l,side*hx/l+.25*hz/l];loose=true;spree=4.4;
        c.say('Linda',['I’m going back for the lilies.','I’ve left something on the stove.'][bolts],over(linda));bolts++;
      }
      if(loose && spree<0 && (n===0 || hypot(linda.x-mid[0],linda.z-mid[1])<6.5)){loose=false;calm=t+14;if(bolts===1)c.say('Another sheep','Welcome back, Linda.',over(flock.all[5]));}
      if(!told.wolf && t>2.2 && hypot(linda.x-s.x,linda.z-s.z)<34){told.wolf=1;c.say('Linda','WOLF!',over(linda));c.say('Another sheep','It’s the horse again, Linda.',over(flock.all[5]),.3);}
      c.clock(t);
      if(home)c.meter(`In the fold: ${home} of ${COUNT}`,home/COUNT,true);else c.meter(null);
      if(loose){c.aim(this.name,'Linda has wandered off. Get round the far side of her and bring her back.',null);c.point([linda.x,linda.z,0,1.7]);}
      else if(home && n<3 && far){c.aim(this.name,n===1?'One left.':'Two left.',null);c.point([far.x,far.z,0,1.7]);}
      else if(far && least>19){c.aim(this.name,'One’s been left behind. Go back for her.',null);c.point([far.x,far.z,0,1.7]);}
      else {c.aim(this.name,'Stay behind them, at a walk or a trot, and move them to the stone fold.',null);c.point([...MOUTH,0,3]);}
      if(home===COUNT){done=won=true;return 'win';}
      if(t>LIMIT){done=true;return {fail:'They’ve gone back for the rest of the flowers.',wait:.8};}
    },
    get flock(){return flock;},get mid(){return mid;},get loose(){return loose;},stay(){bolts=2;},get home(){return home;},get time(){return t;},get next(){return toward({x:mid[0],z:mid[1]});},
    stop(){
      for(const a of flock?.all ?? []){a.over=false;a.lift=0;}
      c.clock(null);c.meter(null);
      if(flock){if(won){flock.home=[FX,FZ];flock.room=2.6;flock.where='pen';}else flock.where='lost';flock.steer=null;}
      flock=null;
    },
    win:()=>`Seventeen sheep in ${floor(t/60)?`${floor(t/60)} min ${round(t%60)} s`:`${round(t)} seconds`}. Earl has left his weather book out for you at the north well.`};
}
