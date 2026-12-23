// The other end of the pipe: a flat valley, seen from the side. Fetched the first time it is needed (pipe.js).
// The first half is the game and knows nothing of the page, so a test can play it by itself; the second half draws it,
// plays its tune and reads the keys and thumbs. One unit is one drawn pixel, y runs down, and time goes in 120ths.
const {min,max,abs,sin,cos,PI,floor,ceil,round,hypot,sign,sqrt}=Math;
export const T=16,DT=1/120;
export const TUNE={run:132,acc:430,air:400,stop:640,turn:980,jump:276,rise:600,cut:1750,fall:940,drop:330,coyote:.11,buffer:.14,step:7,half:8,tall:22};
const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};

// ─────────────────────────── the valley, laid out from left to right ───────────────────────────
// H is what he stands on, column by column (NaN: nothing there); G is the ground as drawn, without the things on it.
export function layout() {
  const W=9728,H=new Float32Array(W).fill(NaN),G=new Float32Array(W).fill(NaN),surf=new Uint8Array(W);
  const L={W,H,G,surf,zones:[],movers:[],items:[],posts:[],people:[],props:[],hazards:[],moods:[],covers:[]};
  let cx=0,gy=192,skin=0;
  const X=t=>round(cx+t*T),Y=t=>gy-t*T;
  const put=(w,dy)=>{for(let i=0;i<w;i++){H[cx+i]=G[cx+i]=gy+dy*(i+.5)/w;surf[cx+i]=skin;}cx+=w;gy+=dy;};
  const flat=t=>put(round(t*T),0),rise=(t,h)=>put(round(t*T),-h*T),step=h=>{gy-=h*T;};
  const gap=(t,kind,depth=10)=>{const w=round(t*T);L.zones.push({kind,x0:cx,x1:cx+w,y:gy+depth});if(kind==='bramble')for(let i=0;i<w;i++){H[cx+i]=G[cx+i]=gy+T;surf[cx+i]=3;}cx+=w;};
  const bump=(t,w,h,kind)=>{const a=X(t);for(let i=0;i<w;i++)H[a+i]=min(H[a+i],gy-h);L.props.push({kind,x:a,y:gy,w,h});};
  const prop=(kind,t,o={})=>L.props.push({kind,x:X(t),y:gy,...o});
  const carrot=(t,h)=>L.items.push({kind:'carrot',x:X(t),y:Y(h)}),shoe=(t,h)=>L.items.push({kind:'shoe',x:X(t),y:Y(h),n:L.items.filter(i=>i.kind==='shoe').length});
  const arc=(t,w,n,h,lift=1)=>{for(let i=0;i<n;i++){const k=n>1?i/(n-1):.5;carrot(t+w*k,lift+h*4*k*(1-k));}};
  const mover=o=>{L.movers.push({dx:0,dy:0,w:26,...o});return L.movers.length-1;};
  const post=t=>L.posts.push({x:X(t),y:gy});
  const person=(who,t,h,lines,o={})=>L.people.push({who,x:X(t),y:Y(h),lines,near:110,...o});
  const mood=(name,t=0)=>L.moods.push({name,x:X(t)});

  // ── the pasture: running, jumping, and what holding on does ──
  mood('pasture');
  L.left=24;flat(13);
  L.covers.push({kind:'hedge',x0:20,x1:cx-22,y:gy});            // he can go back the way he didn't come
  L.items.push({kind:'shoe',x:58,y:gy-20,n:0});for(const x of [92,112,132])L.items.push({kind:'carrot',x,y:gy-14});
  L.start={x:X(3.4),y:gy};prop('pipe',1.4);
  person('dog',7,0,['WE’RE FLAT.'],{self:'dog',near:60});
  flat(14);prop('sign',-4,{text:'HOLD IT TO JUMP HIGHER'});
  bump(2,5,14,'fence');arc(1,2.4,3,1.6,1);flat(9);bump(1,5,24,'fence');arc(-.4,3,3,2.2,1.2);flat(8);
  bump(0,5,34,'fence');arc(-1.6,3.4,3,2.6,1.5);flat(8);
  gap(3,'water');flat(6);rise(6,2);carrot(-1,1);flat(4);gap(4,'water');arc(-4.2,4.4,5,2.2,1.4);flat(4);rise(6,-2);flat(3);
  bump(1,32,16,'bale');bump(3,32,32,'bale');carrot(2,2.2);carrot(4,3.4);carrot(4,4.4);flat(12);

  // ── Linda: a flock is a road until somebody shouts ──
  post(-3.5);flat(6);
  const field=66;
  {
    person('linda',-1.2,0,['WOLF!'],{cue:'flock'});
    const x0=cx,x1=cx+field*T;
    mover({kind:'flock',x:0,y:gy,x0,x1,n:8,off:0,v:0,mode:'wait',t:0});
    for(let i=0;i<8;i++)mover({kind:'sheep',i,flock:L.movers.length-1-i,x:x0+15+i*25,y:gy,home:gy,w:27});
    for(const t of [17,29,39,43.5,55]){L.hazards.push({kind:'bar',x:X(t),y0:gy-25,y1:gy-7,w:16,foot:gy+T});arc(t-1.6,3.2,3,1.4,2.6);}
    for(const t of [23,34,49])L.props.push({kind:'puddle',x:X(t),y:gy+T});
  }
  prop('sign',-9.4,{text:'SHEEP UNDER. HORSES OVER.'});gap(field,'bramble');flat(9);person('earl',3.5-9,0,['SEVENTEEN.','THERE’S ALWAYS SEVENTEEN.'],{near:70});

  // ── the lake ──
  mood('lake',-4);post(-4);skin=1;flat(5);skin=0;
  {
    const lake=26;
    for(let i=0;i<5;i++){mover({kind:'duck',x:X(3.1+i*4.3),y:gy-2,home:gy-2,sink:0,w:30});carrot(3.1+i*4.3,i%2?2.4:1.4);}
    L.hazards.push({kind:'pike',x:X(9.5),y:gy+14,every:2.6,at:0,up:66},{kind:'pike',x:X(18.1),y:gy+14,every:2.6,at:1.3,up:66});
    gap(23.4,'water');L.zones.at(-1).d0=L.zones.at(-1).x0-80;flat(4);
    post(-2);
    // Up the ducks that are only passing, to somebody who would rather not be disturbed.
    mover({kind:'flyer',x:X(2),y:0,home:gy-46,sway:20,at:0,w:28});mover({kind:'flyer',x:X(-2.4),y:0,home:gy-98,sway:20,at:1.6,w:28});mover({kind:'flyer',x:X(2),y:0,home:gy-150,sway:18,at:3.1,w:28});
    L.movers.push({kind:'ledge',x:X(7.6),y:gy-188,w:78,dx:0,dy:0});L.props.push({kind:'privy',x:X(8.2),y:gy-188});shoe(9.2,13);carrot(6,12.6);carrot(7,12.6);
    L.people.push({who:'privy',x:X(8.2),y:gy-188,lines:['STILL OCCUPIED.'],near:46,level:60});
    flat(5);person('dog',-4,0,['I’LL SIT UPSTAIRS.'],{self:'dog',near:40});
    const w=lake;
    mover({kind:'ferry',x:X(1.7),y:gy-5,home:gy-5,x0:X(1.7),x1:X(w-1.9),w:50,mode:'wait',v:0,t:0});
    const ferry=L.movers.length-1;
    for(const k of [.3,.52,.76])L.hazards.push({kind:'leaper',ferry,k,x:0,y:gy+14,t:-1,done:false});
    for(const k of [.3,.52,.76])arc(1.7+(w-3.6)*k-1,2,2,.3,3);
    gap(w,'water');L.zones.at(-1).d1=L.zones.at(-1).x1+64;skin=1;flat(4);skin=0;
  }

  // ── the mill, and Gus ──
  mood('mill',-2);post(0);flat(8);
  {
    const race=10.8,wx=X(race/2-.1),wy=gy-58;
    L.wheel={x:wx,y:wy,r:62};
    for(let i=0;i<8;i++)mover({kind:'paddle',i,x:0,y:0,w:32});
    mover({kind:'eaves',x:wx-128,y:gy-126,w:92});for(let i=0;i<5;i++)L.items.push({kind:'carrot',x:wx-160+i*16,y:gy-140});
    L.props.unshift({kind:'mill',x:wx-128,y:gy,w:92,h:126});
    gap(race,'water');step(7);
  }
  flat(4);post(0);flat(27);
  person('gus',-4,1,['OFF MY PORCH.','AND STAY OFF.'],{near:300,throws:true});
  prop('porch',-7.5,{w:112});for(let i=0;i<112;i++)H[X(-7.5)+i]=gy-T;
  bump(-17,30,16,'bale');arc(-24,5,4,.6,1);arc(-14,4,4,.8,1);
  flat(3);prop('press',-1.7);
  // Lily's flyers have got loose.
  for(const [t,h] of [[3,0],[7.4,.9],[11.8,-.3],[16.2,.7]]){mover({kind:'paper',x:X(t),y:Y(h),x0:X(t),y0:Y(h),w:38,stood:0,fall:0,v:0});carrot(t,h+1.6);}
  gap(19.4,'pit');

  // ── Dale: up past the logs, and down the way they were meant to go ──
  mood('logs',-3);flat(4);post(-1);flat(3);gap(3,'pit');
  const low=cx;flat(5);rise(6,2);flat(5);arc(-4,3,3,.8,1.6);rise(6,2);flat(5);arc(-4,3,3,.8,1.6);rise(6,2);flat(9);
  L.logs={x0:low-3*T,x1:cx-2.5*T,top:gy-34,every:2.5};prop('truck',-2.2);
  person('dale',-5.4,0,['MIND THE LOGS, GREGORY.'],{near:430});
  flat(5);post(-3);prop('sign',-1.2,{text:'SKI JUMP. LOGS ONLY.'});
  rise(17,-8.5);for(let i=1;i<7;i++)L.items.push({kind:'carrot',x:cx-17*T+i*36,y:gy-8.5*T+i*18-14});
  skin=1;rise(4,1.6);skin=0;L.lip=cx;
  { const g=420,vx=218,vy=-290;L.launch={vx,vy,g};for(let i=1;i<11;i++){const t=i*.115;L.items.push({kind:'carrot',x:round(cx+vx*t),y:round(gy+vy*t+g*t*t/2-12)});} }
  person('dale2',-3,2,['THAT’S FOR LOGS!'],{near:60,unseen:true});
  gap(15,'pit');gy+=1.6*T;

  // ── the storm ──
  mood('storm',-7);flat(9);post(-3);flat(15);
  const bolt=(t,every,at)=>L.hazards.push({kind:'bolt',x:X(t),y:gy,every,at});
  bolt(-11,2.8,0);bolt(-7.5,2.8,.95);bolt(-4,2.8,1.9);carrot(-9.2,1);carrot(-5.8,1);
  person('dog',-14,0,['I DIDN’T DO THE SKY.'],{self:'dog',near:50});
  { const a=cx;gap(3,'pit');step(1);flat(5);carrot(-2.5,1);gap(3.2,'pit');arc(-3.2,3.2,3,1,2);step(1);flat(5);gap(3,'pit');flat(4);L.wind=[{x0:a-20,x1:cx,push:-46,gust:true}]; }
  flat(12);post(-11);
  prop('ruin',-7,{w:176});
  for(const [t,h,w] of [[-7.2,2.6,58],[-2.4,5.1,58],[-6.4,7.7,66]]){L.movers.push({kind:'stone',x:X(t),y:Y(h),w,dx:0,dy:0});carrot(t,h+1);}
  step(10);flat(7);post(-4.5);prop('flag',-.6);
  L.wind.push({x0:cx-30,x1:cx+8*T,push:62,gust:false});arc(.4,7,6,2.4,1.8);
  gap(7.6,'pit');flat(4);
  {
    // A shelf of rock. Most people run straight off the end of it.
    const w=12*T,deep=76;
    L.movers.push({kind:'shelf',x:cx+w/2,y:gy,w,dx:0,dy:0});
    L.covers.push({kind:'cave',x0:cx,x1:cx+w-26,y0:gy+13,y:gy+deep});gy+=deep;
    L.items.push({kind:'shoe',x:cx+30,y:gy-20,n:2});for(const t of [4.4,6,7.6,11])carrot(t,1);L.props.push({kind:'bones',x:cx+62,y:gy});
    flat(12);flat(17);bolt(-12,2.6,0);bolt(-7.5,2.6,1.3);carrot(-9.7,1);
  }
  // A last one for whoever looks up: the shoe on the lightning tree.
  L.movers.push({kind:'branch',x:X(-2.4),y:Y(3),w:44,dx:0,dy:0},{kind:'branch',x:X(1.6),y:Y(6),w:44,dx:0,dy:0});prop('tree',-.4);L.items.push({kind:'shoe',x:X(1.6),y:Y(7.2),n:3});
  flat(5);

  // ── the fair ──
  mood('fair',2);rise(12,-4);flat(3);post(0);flat(12);
  for(const [k,t] of [['stall',-9],['stall2',-3]])prop(k,t);
  person('gus2',-6,0,['IT’S A DAY OUT.'],{near:46});person('dale3',.2,0,['HOW WAS IT?'],{near:46});
  arc(0,5,4,.6,1.2);bump(3,32,16,'bale');bump(5,32,32,'bale');flat(10);
  L.pad=mover({kind:'pad',x:X(0),y:gy-12,w:34});L.striker={x:X(2.4),y:gy,h:112};
  flat(20);
  L.podium={x:X(-13.6),y:gy};L.crowd={x0:X(-11.8),x1:X(-3),y:gy};L.exit={x:X(-1.4),y:gy};L.props.push({kind:'pipe',x:L.exit.x,y:gy});
  L.deep=L.G.reduce((a,b)=>b>a?b:a,0)+180;L.end=cx;L.right=cx-20;L.carrots=L.items.filter(i=>i.kind==='carrot').length;
  L.shoes=L.items.filter(i=>i.kind==='shoe').length;
  return L;
}

// ─────────────────────────── the rules ───────────────────────────
// Everything that changes is plain data in the state, so a test can copy one and try things from it.
export function begin(L) {
  return {t:0,clock:0,h:{x:L.start.x-32,y:L.start.y-46,vx:62,vy:-215,dir:1,on:-1,base:0,coy:0,buf:0,was:false,cut:false,fly:0,land:0,air:0,gait:0},
    m:L.movers.map(m=>({...m})),z:L.hazards.map(z=>({...z})),got:L.items.map(()=>0),post:-1,dead:0,falls:0,carrots:0,shoes:[],
    logs:[],nextLog:0,boots:[],nextBoot:1,heard:{},flash:0,win:-1,hits:0,ev:[]};
}
const top=(L,x)=>{                                                // the ground under him, and a little either side of him
  const c=L.H[round(x)];let m=Infinity;for(let k=-5;k<=5;k++){const h=L.H[round(x)+k];if(h<m)m=h;}
  return m===Infinity?NaN:c===c && abs(c-m)<4?c:m;
};
export const windAt=(L,s)=>{let p=0;for(const w of L.wind)if(s.h.x>w.x0 && s.h.x<w.x1)p=w.gust?(sin(s.t*1.5)>-.1?w.push*min(1,(sin(s.t*1.5)+.1)*2):0):w.push;return p;};
const reset=s=>{for(const m of s.m){if(m.kind==='flock'){m.mode='wait';m.off=m.v=0;}if(m.kind==='ferry'){m.mode='wait';m.x=m.x0;m.v=0;}if(m.kind==='paper'){m.stood=m.fall=m.v=0;m.x=m.x0;m.y=m.y0;}if(m.kind==='duck')m.sink=0;}
  for(const z of s.z)if(z.kind==='leaper'){z.t=-1;z.done=false;}s.logs.length=s.boots.length=0;s.nextLog=1.1;s.nextBoot=1.2;};

export function step(L,s,input) {
  const dt=DT,h=s.h,K=TUNE,ev=s.ev;s.t+=dt;
  if(s.win<0)s.clock+=dt;
  moveAll(L,s,dt);
  if(s.dead>0) {                                                 // over he goes, and up again at the last post
    const was=s.dead;s.dead-=dt;if(was>.42){h.x+=h.vx*dt;h.vy+=700*dt;h.y+=h.vy*dt;}
    if(was>.42 && s.dead<=.42){const p=s.post<0?L.start:L.posts[s.post];Object.assign(h,{x:p.x+(s.post<0?0:10),y:p.y,vx:0,vy:0,dir:1,on:-2,base:0,coy:0,buf:0,fly:0,air:0});reset(s);ev.push(['back']);}
    if(s.dead<=0){s.dead=0;h.was=true;}
    return;
  }
  let dir=input.dir|0,jump=!!input.jump;
  if(s.win>=0){s.win+=dt;const to=L.podium.x-46;dir=s.win>2 && h.x<to-4?1:0;jump=false;if(dir)h.vx=min(h.vx,70);}

  // ── along ──
  const m=h.on>=0?s.m[h.on]:null,ground=h.on!==-1,wind=windAt(L,s);
  if(ground)h.base=m?m.dx/dt:0;
  let goal=h.base+dir*K.run+(ground?wind*.4*(dir?1:0):wind),down=0;
  if(h.on===-2){const a=L.H[round(h.x)-3],b=L.H[round(h.x)+3];down=(b-a)/6;if(down===down && abs(down)<1.2 && dir)goal*=1+dir*down*(dir*down>0?1.05:.3);else down=0;}
  const rate=ground?(dir?(sign(h.vx-h.base)===-dir?K.turn:K.acc):K.stop):(dir?(sign(h.vx-h.base)===-dir?K.turn*.62:K.air):wind?K.air*.5:60);
  if(h.fly && !dir)goal=h.vx;
  if(h.fly && dir>0)goal=max(goal,h.vx);
  h.vx+=max(-rate*dt,min(rate*dt,goal-h.vx));
  if(dir)h.dir=dir;

  // ── up ──
  if(jump && !h.was)h.buf=K.buffer;else h.buf=max(0,h.buf-dt);
  h.was=jump;
  h.coy=ground?K.coyote:max(0,h.coy-dt);
  if(h.buf>0 && h.coy>0){h.buf=h.coy=0;h.vy=-K.jump+(m?min(0,m.dy/dt)*.5:0);h.on=-1;h.cut=true;h.fly=0;h.land=0;ev.push(['jump']);}
  else if(ground && h.on===-2 && L.lip && h.x<L.lip && h.x+h.vx*dt>=L.lip-2 && h.vx>30){h.vx=L.launch.vx;h.vy=L.launch.vy;h.on=-1;h.coy=0;h.fly=1;h.cut=false;h.base=L.launch.vx-K.run;ev.push(['launch']);}
  const air=h.on===-1;
  if(air) {
    const g=h.fly?L.launch.g:h.vy<0?(jump || !h.cut?K.rise:K.cut):K.fall;
    h.vy=min(K.drop,h.vy+g*dt);h.air+=dt;
  }

  // ── into things ──
  const px=h.x,py=h.y;h.x+=h.vx*dt;
  if(h.x<L.left){h.x=L.left;h.vx=max(0,h.vx);}if(h.x>L.right){h.x=L.right;h.vx=min(0,h.vx);}
  const face=sign(h.x-px);
  if(face){const lead=round(h.x+face*K.half),w=L.H[lead];
    if(w<h.y-K.step || (air && h.vy<0 && w<h.y)) {
      if(w<h.y-K.step || h.vy>=0){let c=lead;while(L.H[c-face]===w && abs(c-lead)<K.half+4)c-=face;h.x=min(max(h.x,min(px,c-face*(K.half+1))),max(px,c-face*(K.half+1)));if((h.x-px)*face<0)h.x=px;h.vx=h.base;}
    } else if(air && w<h.y && h.vy>=0){h.y=w;}                    // a hoof over the edge is enough
  }
  if(air) {
    h.y+=h.vy*dt;h.on=-1;
    if(h.vy>=0) {
      const g=top(L,h.x);
      if(g===g && h.y>=g && py<=g+K.step+2){land(-2,g);}
      else for(let i=0;i<s.m.length;i++){const p=s.m[i];if(p.gone || p.w===undefined || p.kind==='flock')continue;if(abs(h.x-p.x)<p.w/2+6 && h.y>=p.y && py<=p.y-min(0,p.dy)+3){land(i,p.y);break;}}
    }
  } else if(h.on>=0) {
    const p=s.m[h.on];h.x+=p.dx;h.y=p.y;
    const g=top(L,h.x);if(g===g && g<=h.y+1 && g>h.y-K.step){h.on=-2;h.y=g;}
    else if(p.gone || abs(h.x-p.x)>p.w/2+6){h.on=-1;h.vy=max(0,p.dy/dt);h.cut=false;}
  } else {
    const g=top(L,h.x);
    if(g===g && abs(g-h.y)<=K.step+abs(h.vx)*dt*2+1)h.y=g;else {h.on=-1;h.vy=0;h.cut=false;}
    if(h.on===-1)for(let i=0;i<s.m.length;i++){const p=s.m[i];if(!p.gone && p.kind!=='flock' && abs(h.x-p.x)<p.w/2+6 && abs(h.y-p.y)<5){h.on=i;h.y=p.y;break;}}
  }
  function land(on,y){h.y=y;h.land=min(1,h.vy/K.drop);ev.push(['land',h.land,on]);if(on>=0 && s.m[on].kind==='pad' && s.win<0){s.win=0;s.force=h.vy;ev.push(['strike']);}h.vy=0;h.on=on;h.fly=0;h.air=0;h.cut=false;}
  h.land=max(0,h.land-(h.on!==-1?dt*5:0));
  h.gait+=abs(h.vx-(h.on>=0?h.base:0))*dt;

  // ── what he comes across ──
  if(s.win>=0)return;
  for(let i=0;i<L.items.length;i++)if(!s.got[i]){const o=L.items[i];if(abs(o.x-h.x-h.dir*3)<17 && abs(o.y-(h.y-13))<20){s.got[i]=1;if(o.kind==='carrot')s.carrots++;else s.shoes.push(o.n);ev.push([o.kind,o.x,o.y,o.n]);}}
  for(let i=0;i<L.posts.length;i++)if(i>s.post && h.on!==-1 && abs(h.x-L.posts[i].x)<14){s.post=i;ev.push(['post',i]);}
  for(const z of L.zones)if(h.x>z.x0 && h.x<z.x1){if(z.kind==='bramble'?h.on===-2 && h.y>z.y-2:h.y>z.y+(z.kind==='pit'?90:4))return hit(z.kind==='water'?'splash':z.kind);}
  if(h.y>L.deep)return hit('pit');
  const box=(x,y,rx,ry)=>abs(x-h.x)<rx+6 && abs(y-(h.y-11))<ry+9;
  for(const z of s.z) {
    if(z.kind==='bar'){if(abs(z.x-h.x)<z.w/2+6 && h.y>z.y0+4 && h.y-K.tall<z.y1)return hit('bar');}
    else if(z.kind==='pike' || z.kind==='leaper'){if(z.up_>10 && box(z.px,z.py,z.kind==='pike'?4:10,z.kind==='pike'?10:3))return hit('pike');}
    else if(z.kind==='bolt'){if(z.on>0 && abs(z.x-h.x)<15 && h.y>z.y-150)return hit('bolt');}
  }
  for(const b of s.boots)if(box(b.x,b.y,4,4))return hit('boot');
  for(const l of s.logs)if(abs(l.x-h.x)<14 && abs(l.y-8-(h.y-8))<14){if(h.vy>0 && h.y<l.y-7){h.vy=-215;h.cut=true;h.y=l.y-17;h.on=-1;ev.push(['bounce']);}else return hit('log');}
  function hit(kind){s.dead=1.15;s.falls++;h.vx=kind==='splash'||kind==='pit'?h.vx*.2:-70*h.dir;h.vy=kind==='pit'?120:-210;h.on=-1;ev.push(['hit',kind]);}
}

function moveAll(L,s,dt) {
  const h=s.h,t=s.t;let flock=null;
  for(let i=0;i<s.m.length;i++) {
    const m=s.m[i],x=m.x,y=m.y,stood=h.on===i && !s.dead;
    switch(m.kind) {
      case 'flock': {
        flock=m;const on=h.on>=0 && s.m[h.on].kind==='sheep',far=m.x1-m.x0-30-(m.n-1)*25;m.t+=dt;
        if(m.mode==='wait' && on){m.mode='go';m.t=0;s.ev.push(['wolf']);}
        if(m.mode==='go'){if(m.t>.55)m.v=min(94,m.v+170*dt);if(m.off>far-30)m.v=max(12,m.v-260*dt);if(m.off>=far){m.off=far;m.v=0;m.mode='there';m.t=0;}}
        if(m.mode==='there'){if(h.x>m.x0+40)m.t=0;if(m.t>1.5)m.mode='back';}
        if(m.mode==='go' && m.off>120 && h.x<m.x0+4 && !s.dead)m.mode='back';
        if(m.mode==='back'){m.v=-190;if(m.off<=0){m.off=0;m.v=0;m.mode='wait';}}
        m.off+=m.v*dt;continue;
      }
      case 'sheep': {
        m.x=flock.x0+15+m.i*25+flock.off;let hop=0;
        for(const p of L.props)if(p.kind==='puddle'){const d=m.x-p.x;if(abs(d)<34)hop=max(hop,1-(d/34)**2);}
        m.y=m.home-15*hop+(flock.v?-1.4*abs(sin(t*13+m.i*2)):0);break;
      }
      case 'duck':m.sink=stood?m.sink+8.5*dt:max(0,m.sink-24*dt);m.y=m.home+m.sink+1.3*sin(t*2.2+m.x);break;
      case 'flyer':m.y=m.home+m.sway*sin(t*1.25+m.at);break;
      case 'ferry':
        if(m.mode==='wait' && stood){m.mode='go';m.t=0;}
        if(m.mode==='go'){m.t+=dt;if(m.t>.4)m.v=min(60,m.v+80*dt);if(m.x>m.x1-26)m.v=max(10,m.v-120*dt);m.x+=m.v*dt;if(m.x>=m.x1){m.x=m.x1;m.v=0;m.mode='there';m.t=0;}if(!stood && h.x<m.x0-24 && m.x>m.x0+90)m.mode='back';}
        else if(m.mode==='there'){m.t=h.x>m.x0?0:m.t+dt;if(m.t>1)m.mode='back';}
        else if(m.mode==='back'){m.v=0;m.x-=130*dt;if(m.x<=m.x0){m.x=m.x0;m.mode='wait';for(const z of s.z)if(z.kind==='leaper'){z.t=-1;z.done=false;}}}
        m.y=m.home+1.2*sin(t*2)+(stood?2:0);break;
      case 'paddle': {const a=PI+m.i*PI/4+t*.55;m.x=L.wheel.x+cos(a)*L.wheel.r;m.y=L.wheel.y+sin(a)*L.wheel.r;break;}
      case 'paper':
        if(m.fall>0){m.fall+=dt;m.v=min(150,m.v+190*dt);m.y+=m.v*dt;m.x+=sin(m.fall*5)*30*dt;m.gone=m.fall>.9;if(m.fall>2.4){m.fall=m.stood=m.v=0;m.gone=false;m.x=m.x0;m.y=m.y0;m.dx=m.dy=0;continue;}}
        else {if(stood)m.stood+=dt;m.y=m.y0+3*sin(t*1.7+m.x0)+min(6,m.stood*8);m.x=m.x0+4*sin(t*.9+m.x0);if(m.stood>1.05)m.fall=.001;}
        break;
    }
    m.dx=m.x-x;m.dy=m.y-y;if(s.t<=dt*1.5)m.dx=m.dy=0;
  }
  for(const z of s.z) {
    if(z.kind==='pike'){const u=((t+z.at)%z.every)/1.05;z.soon=u>(z.every-.7)/1.05;z.px=z.x;z.up_=u<1?z.up*4*u*(1-u):0;z.py=z.y-z.up_;z.turn=u<1?u-.5:9;}
    else if(z.kind==='leaper') {
      const f=s.m[z.ferry],k=(f.x-f.x0)/(f.x1-f.x0);
      if(!z.done && f.mode==='go' && k>z.k-.16){z.done=true;z.t=0;}
      if(z.t>=0){z.t+=dt;const u=(z.t-.8)/.95;z.soon=u<0;z.x=f.x+64-(u>0?u*128:0);z.px=z.x;z.up_=u>0 && u<1?50*4*u*(1-u):0;z.py=z.y-z.up_;z.turn=u-.5;if(u>1)z.t=-1;}else{z.up_=0;z.soon=false;}
    }
    else if(z.kind==='bolt'){const u=(t+z.at)%z.every;z.warn=u>z.every-.95?(u-z.every+.95)/.95:0;const on=u<.2;if(on && !(z.on>0) && abs(h.x-z.x)<260)s.ev.push(['thunder',z.x]);z.on=on?1-u/.2:0;}
  }
  const G=L.logs;
  if(h.x>G.x0-120 && h.x<G.x1-10) {if((s.nextLog-=dt)<0){s.nextLog=G.every;s.logs.push({x:G.x1,y:G.top,v:-52,vy:0,a:0});s.ev.push(['log']);}}
  for(const l of s.logs) {
    const g=L.H[round(l.x)];l.vy+=700*dt;l.y+=l.vy*dt;
    if(l.y>=g){const n=L.H[round(l.x)-4];if(l.vy>90)s.ev.push(['thud',l.x]);l.y=g;l.vy=0;const d=n>g?(n-g)/4:0;l.v+=((-64-60*d)-l.v)*min(1,3*dt);}
    l.x+=l.v*dt;l.a+=l.v*dt/8;
  }
  s.logs=s.logs.filter(l=>l.y<L.posts[0].y+400 && l.x>G.x0-60);
  const gus=L.people.find(p=>p.throws);
  if(h.x>gus.x-290 && h.x<gus.x-26 && h.y<gus.y+60){if((s.nextBoot-=dt)<0){s.nextBoot=1.65;const f=1.15,x=max(gus.x-280,min(gus.x-52,h.x+h.vx*.35));s.boots.push({x:gus.x-6,y:gus.y-26,to:x,vx:(x-gus.x+6)/f,vy:(26-T-f*f*260)/f,a:0});s.ev.push(['throw']);}}
  for(const b of s.boots){b.x+=b.vx*dt;b.vy+=520*dt;b.y+=b.vy*dt;b.a+=dt*11;if(b.y>top(L,b.x)-3){b.gone=true;s.ev.push(['bootland',b.x,b.y]);}}
  if(s.boots.some(b=>b.gone))s.boots=s.boots.filter(b=>!b.gone);
}

// ─────────────────────────── drawing: every picture is made here, dot by dot ───────────────────────────
const LINE='#2a1a20';
const sheetOf=(w,h)=>{const c=document.createElement('canvas');c.width=max(1,w);c.height=max(1,h);return c;};
// A small picture from a few shapes with no soft edges, then a dark line drawn round whatever is there.
// (ox,oy) is the dot that is put down at the place it is drawn.
function art(w,h,ox,oy,paint,line=LINE) {
  const c=sheetOf(w+2,h+2),g=c.getContext('2d');let R=0,ax=0,ay=0;
  const at=(x,y)=>{if(!R)return [x,y];const n=sin(R),k=cos(R);x-=ax;y-=ay;return [ax+x*k-y*n,ay+x*n+y*k];};
  const dot=(x,y,col)=>{g.fillStyle=col;g.fillRect(round(x)+1,round(y)+1,1,1);};
  const p={dot(x,y,col){[x,y]=at(x,y);dot(x,y,col);},
    turn(a,x=ox,y=oy){R=a;ax=x;ay=y;},
    box(x,y,a,b,col){g.fillStyle=col;if(!R){g.fillRect(round(x)+1,round(y)+1,round(a),round(b));return;}p.poly([[x,y],[x+a-1,y],[x+a-1,y+b-1],[x,y+b-1]],col);},
    limb(x0,y0,x1,y1,a,b,col){
      [x0,y0]=at(x0,y0);[x1,y1]=at(x1,y1);const r=max(a,b)/2+1,dx=x1-x0,dy=y1-y0,l=dx*dx+dy*dy||1e-6;
      for(let y=floor(min(y0,y1)-r);y<=max(y0,y1)+r;y++)for(let x=floor(min(x0,x1)-r);x<=max(x0,x1)+r;x++){const k=max(0,min(1,((x-x0)*dx+(y-y0)*dy)/l));if(hypot(x-x0-k*dx,y-y0-k*dy)<=(a+(b-a)*k)/2)dot(x,y,col);}
    },
    disc(x,y,a,b,col){
      const q=at(x,y),r=max(a,b)+1,n=sin(-R),k=cos(-R);
      for(let v=floor(q[1]-r);v<=q[1]+r;v++)for(let u=floor(q[0]-r);u<=q[0]+r;u++){const X=u-q[0],Y=v-q[1],i=X*k-Y*n,j=X*n+Y*k;if((i/a)**2+(j/b)**2<=1)dot(u,v,col);}
    },
    poly(pts,col){
      const q=pts.map(v=>at(...v)),ys=q.map(v=>v[1]),xs=q.map(v=>v[0]);
      for(let y=round(min(...ys));y<=round(max(...ys));y++)for(let x=round(min(...xs));x<=round(max(...xs));x++){let n=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const [a,b]=q[i],[e,f]=q[j];if(b>y!==f>y && x<(e-a)*(y-b)/(f-b)+a+.01)n=!n;}if(n)dot(x,y,col);}
      for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],n=max(1,ceil(hypot(a[0]-b[0],a[1]-b[1])));for(let k=0;k<=n;k++)dot(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,col);}
    }};
  paint(p);
  if(line) {
    const im=g.getImageData(0,0,w+2,h+2),d=im.data,W=w+2,on=(x,y)=>x>=0 && y>=0 && x<W && y<h+2 && d[(y*W+x)*4+3]>0,edge=[];
    for(let y=0;y<h+2;y++)for(let x=0;x<W;x++)if(!on(x,y) && (on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)))edge.push([x,y]);
    g.fillStyle=line;for(const [x,y] of edge)g.fillRect(x,y,1,1);
  }
  return {c,ox:ox+1,oy:oy+1,w:w+2,h:h+2};
}
const mirror=s=>{if(!s.back){const c=s.back=sheetOf(s.w,s.h),g=c.getContext('2d');g.translate(s.w,0);g.scale(-1,1);g.drawImage(s.c,0,0);}return s.back;};
const spun=(n,w,h,ox,oy,paint)=>Array.from({length:n},(_,i)=>art(w,h,ox,oy,p=>{p.turn(i/n*2*PI,ox,oy);paint(p);}));

// Him. Bay, as he is upstairs: black legs, mane and tail. Feet and joints are worked out, so any gait can be asked for.
const COAT='#96532f',LIT='#b06a3d',DIM='#6e3a24',BLACK='#221a20',GOLD='#ffd257';
function horse({feet,pitch=0,neck=0,low=0,tail=0,ears=0,blink=false,shod=0,ribbon=false,flat=false}) {
  return art(54,50,24,47,p=>{
    const y=47,x=24;if(flat)p.turn(PI,x+1,y-13);else p.turn(pitch,x,y-14);
    const hip=[x-8,y-13+low],sh=[x+7,y-13+low];
    const leg=(i,col)=>{
      const front=i>1,[a,b]=front?sh:hip,fx=x+feet[i][0]+(front?7:-8),fy=y+feet[i][1],dx=fx-a,dy=fy-b,d=min(13.6,hypot(dx,dy)||1),k=sqrt(max(0,49-d*d/4))*(front?1:-1);
      const ux=dx/hypot(dx,dy),uy=dy/hypot(dx,dy),mx=a+ux*d/2+uy*k,my=b+uy*d/2-ux*k,ex=a+ux*d,ey=b+uy*d;
      p.limb(a,b,mx,my,front?4.4:5.6,3,col);p.limb(mx,my,ex,ey-1,2.6,2.2,BLACK);if(!i)p.limb((mx+ex)/2,(my+ey)/2,ex,ey-1,2.2,2.2,'#efe6da');p.box(ex-1,ey-1,3,1,shod>i?GOLD:'#4b4045');
    };
    leg(1,DIM);leg(3,DIM);
    p.limb(x-13,y-19+low,x-17-tail*.4,y-14-tail+low,3,3.6,BLACK);p.limb(x-17-tail*.4,y-14-tail+low,x-19-tail,y-6-tail*1.7+low,3.4,1.6,BLACK);
    p.disc(x-8,y-17+low,6.6,5.8,COAT);p.disc(x,y-16.5+low,9,5,COAT);p.disc(x+6,y-17+low,5.8,5.6,COAT);
    p.disc(x-7,y-20+low,4.4,2,LIT);p.disc(x+3,y-19.6+low,6,1.6,LIT);p.disc(x,y-12.6+low,6,1.2,DIM);
    const nx=x+15-neck*.5,ny=y-29+neck+low;
    p.limb(x+7,y-19+low,nx-1,ny+2,8.4,5.2,COAT);p.limb(x+4,y-22+low,nx-4,ny,3.4,3,BLACK);
    p.limb(nx-1,ny+1,nx+7,ny+6,6.2,4.2,COAT);p.disc(nx+7.4,ny+6.4,2.6,2.2,DIM);p.limb(nx+2,ny,nx+6,ny+3.4,1.4,1.2,'#f2e7d6');
    p.limb(nx-2,ny-2,nx-3-ears,ny-6+ears,2.4,1,COAT);p.limb(nx+1,ny-3,nx+1-ears,ny-6.5+ears,2.2,1,COAT);p.limb(nx+1,ny-3,nx+3,ny,1.8,1.4,BLACK);
    if(blink)p.box(nx+1,ny+1,2,1,DIM);else{p.box(nx+1,ny,2,2,'#120c10');p.dot(nx+1,ny,'#fff');}
    p.dot(nx+8,ny+6,'#1a1014');
    leg(0,COAT);leg(2,COAT);
    if(ribbon){p.limb(x+8,y-15+low,x+6,y-9+low,2,2,'#2f62b8');p.limb(x+10,y-15+low,x+11,y-9+low,2,2,'#2f62b8');p.disc(x+9,y-17+low,3.6,3.6,'#3d7ae0');p.disc(x+9,y-17+low,1.7,1.7,GOLD);}
  });
}
const stride=(f,off,A,lift,stance=.42)=>off.map(o=>{const q=(f+o)%1;return q<stance?[A-2*A*q/stance,0]:[-A+2*A*(q-stance)/(1-stance),-lift*sin((q-stance)/(1-stance)*PI)];});
const STAND=[[-1,0],[2,0],[-1,0],[2,0]];
function stable(shod,ribbon) {
  const o={shod,ribbon};
  return {stand:horse({feet:STAND,...o}),blink:horse({feet:STAND,blink:true,low:0,...o}),breath:horse({feet:STAND,neck:1,tail:1,...o}),graze:horse({feet:STAND,neck:15,tail:0,...o}),
    walk:Array.from({length:8},(_,i)=>horse({feet:stride(i/8,[0,.5,.25,.75],5,4,.6),neck:round(1+sin(i/8*4*PI)),tail:i%4>1?1:0,...o})),
    run:Array.from({length:8},(_,i)=>{const a=i/8*2*PI;return horse({feet:stride(i/8,[0,.1,.52,.64],11,7,.34),pitch:.07*sin(a+.6),neck:round(4+2*sin(a)),low:round(sin(a+2)),tail:4+round(sin(a)),ears:1,...o});}),
    up:horse({feet:[[-8,3],[-5,2],[4,-7],[1,-6]],pitch:-.36,neck:1,tail:-2,...o}),over:horse({feet:[[-3,-6],[0,-5],[4,-7],[1,-6]],pitch:-.04,neck:3,tail:4,...o}),
    down:horse({feet:[[-6,-5],[-3,-6],[5,-1],[8,-2]],pitch:.24,neck:3,tail:7,...o}),land:horse({feet:[[-3,0],[0,0],[1,0],[4,0]],low:4,neck:4,tail:4,...o}),over_he_goes:horse({feet:[[4,-3],[1,-1],[2,-3],[-2,-1]],flat:true,ears:1,...o})};
}
const FUR='#e2bd78',FURL='#f1d59b',FURD='#b98d4c';
function lab({feet,sit=0,leg=false,up=0,tongue=false,pitch=0}) {
  return art(36,28,16,25,p=>{
    const x=16,y=25;p.turn(pitch,x,y-8);
    const hip=[x-5,y-8+sit*3],sh=[x+4,y-8];
    const l=(i,c)=>{const [a,b]=i>1?sh:hip;p.limb(a,b,a+feet[i][0],y+feet[i][1],3,2,c);};
    l(1,FURD);l(3,FURD);
    p.limb(x-9,y-10+sit*4,x-14,y-13+sit*3-up,2.2,1.6,FUR);
    p.limb(x-6,y-9+sit*3.4,x+4,y-10,7.4,7,FUR);p.limb(x-4,y-12+sit*3,x+3,y-13,2,2,FURL);
    p.limb(x+5,y-11,x+9,y-16,5,5,FUR);p.disc(x+10,y-17,4,3.6,FUR);p.limb(x+11,y-16,x+15,y-15,3.4,3,FURL);p.box(x+15,y-17,2,2,BLACK);p.box(x+10,y-18,2,2,'#1a1014');
    p.limb(x+7,y-19,x+6.6,y-14,3,2.6,FURD);if(tongue)p.box(x+13,y-13,2,3,'#e8788a');
    if(leg)p.limb(...hip,x-12,y-12,3,2,FUR);else l(0,FUR);l(2,FUR);
  });
}
const kennel=()=>({stand:lab({feet:[[-1,0],[1,0],[0,0],[2,0]]}),wag:lab({feet:[[-1,0],[1,0],[0,0],[2,0]],up:3,tongue:true}),sit:lab({feet:[[3,0],[4,0],[0,0],[2,0]],sit:1.3,up:-3,tongue:true}),leg:lab({feet:[[0,0],[1,0],[0,0],[2,0]],leg:true,up:4}),
  run:Array.from({length:6},(_,i)=>lab({feet:stride(i/6,[0,.12,.5,.62],6,5,.36),up:i%3,pitch:.08*sin(i/6*2*PI),tongue:i>2})),air:lab({feet:[[-6,-2],[-4,-1],[5,-4],[4,-3]],up:4,pitch:-.12})});

const WOOL='#f5f0e3',WOOLD='#d6ccb8',FACE='#332c30';
const ewe=(f,linda=false,mouth=false)=>art(36,26,16,8,p=>{         // put down by the middle of her back
  const x=16,y=8;for(const [i,l] of [[-7,0],[-4,1],[5,1],[8,0]])p.limb(x+i,y+9,x+i+(f===1?(l?-2:2):f===2?(l?2:-2):0),y+15,2,2,FACE);
  for(const [a,b,r] of [[-8,5,5.6],[-3,3.6,5],[3,3.6,5],[8,5,5],[-5,7.6,5],[4,7.6,5]])p.disc(x+a,y+b,r,r-.6,WOOL);p.limb(x-9,y+10,x+7,y+10.4,2.4,2,WOOLD);p.disc(x-4,y+6,1.6,1,WOOLD);p.disc(x+4,y+4.6,1.6,1,WOOLD);
  p.limb(x+12,y+1.6,x+16,y+5,5.4,4,FACE);p.limb(x+10,y,x+8,y+2,2.4,1.6,FACE);p.disc(x+11,y-1.4,3,1.8,WOOL);
  if(linda){p.disc(x+13,y+1,2,2.2,'#fff');p.disc(x+17,y+1.4,1.6,2,'#fff');p.dot(x+14,y+1,'#000');p.dot(x+17,y+1,'#000');if(mouth)p.box(x+14,y+5,4,3,'#c7485a');}else p.box(x+13,y+2,1,1,'#fff');
});
const drake=(f=0)=>art(38,24,16,9,p=>{                             // likewise, afloat
  const x=16,y=9;p.disc(x,y+5,14,5.6,'#a08a70');p.disc(x+7,y+5.6,7,5,'#7d4a33');p.limb(x-12,y+3,x-16,y-1,4,2,'#f3efe4');p.disc(x-2,y+4,8.6,3.4,'#8b765f');p.limb(x-8,y+5,x+3,y+6,1.6,1,'#5d7fae');
  p.limb(x+11,y+3,x+12,y-4,5,4.6,'#1e6e4a');p.disc(x+12.6,y-5+f,4.4,4,'#218055');p.limb(x+11,y+1,x+14,y+1,1.6,1.6,'#f3efe4');p.limb(x+16,y-4+f,x+20,y-3.4+f,2.6,2,'#eeb13a');p.box(x+13,y-7+f,2,2,'#120c10');
});
const wing=f=>art(48,36,20,13,p=>{
  const x=20,y=13;p.disc(x,y+4,13,4.6,'#a08a70');p.limb(x-11,y+4,x-17,y+2,4,2,'#f3efe4');p.limb(x+11,y+3,x+17,y,4,4,'#1e6e4a');p.disc(x+18,y-.6,3.8,3.4,'#218055');p.limb(x+21,y,x+25,y+.6,2.4,1.6,'#eeb13a');p.box(x+18,y-2,2,2,'#120c10');
  const k=[-10,2,12][f];p.poly([[x-7,y+3],[x+6,y+3],[x-1,y+4+k],[x-8,y+3+k]],'#75604a');p.limb(x-7,y+3+k*.9,x-1,y+4+k*.9,1.6,1.6,'#5d7fae');
});
const captain=f=>art(64,40,28,20,p=>{                              // the ferry
  const x=28,y=20;p.disc(x-2,y+8,24,9,'#a5815a');p.disc(x+12,y+8,11,8,'#8d6a48');p.limb(x-22,y+5,x-28,y-2,6,2,'#8d6a48');p.disc(x-6,y+7,14,5,'#8f6d4b');for(let i=0;i<4;i++)p.limb(x-16+i*5,y+7,x-12+i*5,y+9,1.6,1.4,'#6f5238');
  p.limb(x+20,y+5,x+22,y-7,8,7,'#a5815a');p.disc(x+23,y-9+f,6.6,6,'#a5815a');p.limb(x+28,y-8+f,x+34,y-6.6+f,3.6,3,'#e39a34');p.box(x+24,y-11+f,2,2,'#120c10');
  p.box(x+17,y-16+f,13,3,'#23345e');p.box(x+18,y-19+f,11,3,'#f7f3e8');p.box(x+23,y-16+f,2,2,GOLD);
});
const jack=a=>art(48,48,23,23,p=>{                                 // the pike, nose along +x and turned by a
  p.turn(a,23,23);p.disc(23,23,15,4.4,'#6d8a3c');p.limb(12,24.6,34,25,2.6,2.6,'#e8e2b4');p.limb(34,22.6,43,22,5,2,'#6d8a3c');p.limb(34,25.4,42,26,3,1.6,'#8da34e');p.poly([[10,23],[3,17],[5,23],[3,29]],'#a86a34');p.poly([[13,20],[17,14],[20,20]],'#a86a34');
  for(const q of [16,20,24,28])p.limb(q,20.6,q+1,23,1.4,1.4,'#c5cf7e');for(const q of [36,38,40])p.dot(q,24,'#fff');p.box(34,20,2,2,'#ffe680');p.dot(35,20,'#000');
});
const man=({hat,top:shirt,trim,beard,skin='#e2a884',legs='#4c4a63',arm=0,hold=null,cap=false,crook=false})=>art(34,46,15,44,p=>{
  const x=15,y=44;p.limb(x-3,y-12,x-4,y-1,4.6,4,legs);p.limb(x+3,y-12,x+4,y-1,4.6,4,legs);p.box(x-7,y-2,6,3,'#3a2622');p.box(x+2,y-2,6,3,'#3a2622');
  p.limb(x,y-15,x,y-23,12,11,shirt);for(let i=0;i<3;i++)p.box(x-5,y-24+i*4,11,1,trim);if(shirt==='#e8752c'){p.box(x-4,y-26,2,14,'#f3e24a');p.box(x+3,y-26,2,14,'#f3e24a');}
  p.limb(x-5,y-24,x-8,y-15,3.6,3.2,shirt);p.disc(x-8,y-14,2,2,skin);
  p.disc(x+1,y-31,5.4,5.6,skin);p.disc(x+6.6,y-30,1.8,1.6,skin);p.box(x+3,y-33,2,2,'#1a1014');if(beard){p.disc(x+2,y-27,5,3.8,beard);p.box(x+3,y-29,3,1,'#8d3c36');}
  if(cap){p.limb(x-3,y-36,x+5,y-36,4.6,4,hat);p.box(x+4,y-36,7,2,hat);}else{p.box(x-7,y-36,17,2,hat);p.limb(x-2,y-38.6,x+4,y-38.6,5,5,hat);p.box(x-4,y-37,10,1,'#7a2c2c');}
  const hx=x+7+(arm?0:2),hy=arm?y-36:y-15;p.limb(x+5,y-24,arm?x+9:x+8,arm?y-28:y-19,3.6,3.4,shirt);p.limb(arm?x+9:x+8,arm?y-28:y-19,hx+2,hy,3.4,3,shirt);p.disc(hx+2,hy,2.2,2.2,skin);
  if(crook){p.limb(hx+3,y-1,hx+3,y-34,1.8,1.8,'#8a5a34');p.limb(hx+3,y-34,hx+8,y-36,1.8,1.8,'#8a5a34');p.limb(hx+8,y-36,hx+9,y-31,1.8,1.6,'#8a5a34');}
  if(hold)p.limb(hx+1,hy-4,hx+5,hy-4,4,3,hold);
});
const bootArt=p=>{p.box(6,4,6,9,'#7b4a2c');p.box(6,11,11,4,'#7b4a2c');p.box(5,15,12,2,'#38221c');p.box(6,4,6,2,'#a2683d');};
const logArt=p=>{p.disc(9,9,8.4,8.4,'#7a4a2c');p.disc(9,9,6.6,6.6,'#d9a566');p.disc(9,9,4.6,4.6,'#c48c50');p.disc(9,9,2.8,2.8,'#dcae72');p.disc(9,9,1.2,1.2,'#a56c3a');p.limb(9,2.4,9,6,1.2,1.2,'#8d5b33');};
const carrotArt=f=>art(13,16,6,8,p=>{const k=[1,.72,.4,.72][f];p.limb(6,5,6,13,6*k,1,'#f08a2c');p.limb(6-1.4*k,5,6-.4*k,10,1.6,1,'#ffb35a');p.limb(6,3,6-3*k,0,1.6,1.4,'#6cab3a');p.limb(6,3,6,0,1.8,1.4,'#86c44a');p.limb(6,3,6+3*k,0,1.6,1.4,'#5a9632');});
const shoeArt=(f=0,dull=false)=>art(17,18,8,9,p=>{const c=dull?'#6d6a78':GOLD,l=dull?'#8b8896':'#fff0a8',k=[1,.7,.3,.7][f];for(let i=0;i<=26;i++){const a=PI*(.86+i/26*1.28+.0),x=8+6.4*k*cos(a-.0),y=8.4+6.4*sin(a);p.disc(x,y,1.9,1.9,c);}p.limb(8-6*k,9,8-4.6*k,15,3.6,3,c);p.limb(8+6*k,9,8+4.6*k,15,3.6,3,c);if(k>.5){p.limb(3,6,6,2.6,1.4,1.2,l);for(const [x,y] of [[2,9],[3,13],[14,9],[13,13]])p.dot(x,y,LINE);}});

// The letters: five dots by seven, each row of a letter one digit in base 32.
const LETTERS={A:'ehhvhhh',B:'uhhuhhu',C:'ehggghe',D:'uhhhhhu',E:'vgguggv',F:'vgguggg',G:'ehgnhhe',H:'hhhvhhh',I:'e44444e',J:'72222ic',K:'hikokih',L:'ggggggv',M:'hrllhhh',N:'hpljhhh',O:'ehhhhhe',P:'uhhuggg',Q:'ehhhlid',R:'uhhukih',S:'fgge11u',T:'v444444',U:'hhhhhhe',V:'hhhhha4',W:'hhhllla',X:'hha4ahh',Y:'hha4444',Z:'v1248gv',
  0:'ehjlphe',1:'4c4444e',2:'eh1248v',3:'v2421he',4:'26aiv22',5:'vgu11he',6:'68guhhe',7:'v124888',8:'ehhehhe',9:'ehhf12c','.':'00000cc',',':'0000c48','!':'4444404','?':'eh12404','’':'c480000','-':'000v000','/':'01248g0',':':'0cc0cc0','×':'0ha4ah0'};
const wide=ch=>ch===' '?4:'.,!’:'.includes(ch)?4:ch==='I' || ch==='1'?5:6,inset=ch=>ch==='I' || ch==='1' || ch==='!'?1:'.,’:'.includes(ch)?(1):0;
const written=new Map();
const across=s=>[...s].reduce((n,c)=>n+wide(c),0)-1;
function words(text,col='#2a1a20') {
  const key=col+text;if(written.has(key))return written.get(key);
  if(written.size>240)written.clear();
  const c=sheetOf(across(text)+1,8),g=c.getContext('2d');g.fillStyle=col;let x=0;
  for(const ch of text){const rows=LETTERS[ch];if(rows)for(let r=0;r<7;r++){const n=parseInt(rows[r],32);for(let b=0;b<5;b++)if(n>>(4-b)&1)g.fillRect(x+b-inset(ch),r,1,1);}x+=wide(ch);}
  written.set(key,c);return c;
}
const wrap=(text,w)=>{const out=[];let l='';for(const q of text.split(' ')){const n=l?l+' '+q:q;if(l && across(n)>w){out.push(l);l=q;}else l=n;}out.push(l);return out;};

// One day passes on the way across: morning at the pasture, night at the fair.
const MOODS={
  pasture:{sky:['#7cc0ea','#99d0ee','#b9e0ef','#d9eee9','#f7f2d8'],far:['#a4c3d0','#8fb1c2'],mid:['#93bd86','#7dab73'],near:['#6fa552','#5b9145'],grass:['#b7dc5a','#7fb63e','#558c35'],soil:['#9a6643','#825136','#6a402c','#53312a'],water:['#cdeef2','#58b3cf','#2f86ad'],sun:[.78,.2,'#fff6c9',11],trees:'round'},
  lake:{sky:['#58b0d8','#78c2df','#9dd4e2','#c4e6e0','#edf4d8'],far:['#8bb6c9','#77a3ba'],mid:['#7db49a','#659d86'],near:['#4f9270','#3f7d60'],grass:['#b2d75e','#76ad43','#4e8238'],soil:['#94694a','#7c553e','#644334','#4d342d'],water:['#d9f4f0','#4aa9c4','#23749c'],sun:[.6,.12,'#fffbe0',12],trees:'reed'},
  mill:{sky:['#7fa9cf','#a9bfcf','#d5cfbd','#f2d6a0','#fbe3a4'],far:['#b1a7ad','#9b919e'],mid:['#b49a62','#9a8452'],near:['#8a8a44','#737638'],grass:['#d2cf5a','#9ba63e','#6d7f35'],soil:['#96613d','#7f4f33','#673e2b','#503029'],water:['#e9ecd2','#6fa3ab','#3d7486'],sun:[.3,.34,'#fff0b4',14],trees:'round'},
  logs:{sky:['#4c4a8c','#8a5594','#cf6a86','#f3946a','#fdcf86'],far:['#8b6590','#744f80'],mid:['#7d4b66','#663b58'],near:['#4d3450','#3d2a45'],grass:['#d3a452','#98873c','#646735'],soil:['#7d4a38','#683a31','#532d2b','#402427'],water:['#f8c79a','#a8657c','#6e3f68'],sun:[.72,.52,'#ffe9a8',17],trees:'pine'},
  storm:{sky:['#0e1428','#161e39','#202b4b','#2d3a5a','#40506a'],far:['#27334f','#1f2943'],mid:['#1f2b40','#182235'],near:['#17212f','#111925'],grass:['#7f9c74','#4c7257','#305046'],soil:['#4e4048','#41343f','#342a37','#28212e'],water:['#8fb0bd','#3a5f77','#223d57'],trees:'dead'},
  fair:{sky:['#090d2a','#11163c','#1c1e50','#312a63','#573d72'],far:['#2b2b58','#232349'],mid:['#262750','#1d1f42'],near:['#1d2440','#161b33'],grass:['#8fb55c','#54834a','#355a3f'],soil:['#574049','#48343f','#3a2a36','#2c212d'],water:['#a9c3d8','#41628a','#273f66'],moon:[.74,.18],trees:'round'}
};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function skyOf(m,h) {                                             // bands of colour, worked into each other dot by dot
  const c=sheetOf(16,h),g=c.getContext('2d'),im=g.createImageData(16,h),cols=m.sky.map(rgb),n=cols.length-1;
  for(let y=0;y<h;y++){const k=min(n-.001,max(0,(y/h-.02)/.7*n));for(let x=0;x<16;x++){const f=k%1,s=max(0,min(1,(f-.25)*2)),q=cols[min(n,floor(k)+(s*16>BAYER[(y&3)*4+(x&3)]+.5?1:0))],i=(y*16+x)*4;im.data.set([...q,255],i);}}
  g.putImageData(im,0,0);return c;
}
const LW=640;                                                     // the far country repeats every 640 dots
function range(m,layer,kind) {
  const h=230,c=sheetOf(LW,h),g=c.getContext('2d'),[a,b]=m[layer],n=layer==='far'?1:layer==='mid'?2:3,w=k=>2*PI*k/LW,y0=[0,26,60,70][n];
  const at=x=>{x=(x+LW)%LW;if(n===1){let v=0;for(const [k,s] of [[3,1],[7,.55],[13,.3],[29,.13],[61,.05]])v+=s*abs(sin(w(k)*x/2+k*1.7));return y0+64-v*34;}return y0+(n===2?15*sin(w(2)*x+1)+8*sin(w(5)*x)+4*sin(w(11)*x+2):12*sin(w(3)*x+2)+7*sin(w(7)*x+1))+20;};
  for(let x=0;x<LW;x++){const y=round(at(x)),e=round(at(x+3)-at(x-3));g.fillStyle=a;g.fillRect(x,y,1,h);g.fillStyle=b;
    if(n===1){if(e<0)for(let k=0;k<60;k++)if((k*7+x*3)%11<8-k/9)g.fillRect(x,y+k,1,1);if(y<y0+6){g.fillStyle=m===MOODS.storm || m===MOODS.fair?'#4b5877':'#f6f7f0';g.fillRect(x,y,1,max(1,round((y0+8-y)*.7+hash(x,5)*3)));}}
    else for(let k=8;k<h-y;k++)if(hash(x>>1,(y+k)>>1)<min(.8,(k-8)/50))g.fillRect(x,y+k,1,1);}
  const many=n===1?0:n===2?46:34;
  for(let i=0;i<many;i++){const x=round(hash(i,n*7)*LW),y=round(at(x))+2,s=(n===2?5:10)+hash(i,n+90)*(n===2?5:11);
    for(const q of [-LW,0,LW]) {
      const put=(u,v,r,t,col)=>{g.fillStyle=col;for(let j=-r;j<=r;j++){const l=round(sqrt(max(0,1-(j/r)**2))*t);g.fillRect(round(x+q+u-l),round(y+v+j),l*2+1,1);}};
      if(kind==='pine' || kind==='dead' && i%2){g.fillStyle=b;for(let j=0;j<s*2.6;j++){const l=round((j%7)/7*3+j*.24);g.fillRect(x+q-l,round(y-s*2.6+j),l*2+1,1);}}
      else if(kind==='dead'){g.fillStyle=b;for(let j=0;j<s*2;j++)g.fillRect(x+q+round(sin(j*.3+i)),round(y-j),n===3?2:1,1);for(let j=0;j<s;j++){g.fillRect(x+q+round(j*.6),round(y-s-j*.7),1,1);g.fillRect(x+q-round(j*.5),round(y-s*.8-j*.6),1,1);}}
      else if(kind==='reed' && n===3){g.fillStyle=b;for(let r=0;r<7;r++){const l=8+hash(i,r)*14;for(let j=0;j<l;j++)g.fillRect(x+q+r*2+round(j*j*.012*(r%2?1:-1)),round(y-j),1,1);g.fillRect(x+q+r*2-1,round(y-l),2,4);}}
      else {g.fillStyle=b;g.fillRect(x+q-1,round(y-s*.9),n===3?3:2,round(s));put(0,-s*1.3,round(s*.62),s*.8,b);put(-s*.24,-s*1.5,max(2,round(s*.36)),s*.46,n===3?a:m.far[1]===b?a:a);}
    }}
  return c;
}

// The ground is painted a stretch at a time, as he comes to it: turf, then earth with stones and a few old bones in it.
const CW=256;
function stretch(L,n) {
  const x0=n*CW;let hi=Infinity,lo=-Infinity;
  for(let x=0;x<CW;x++){const y=L.G[x0+x];if(y===y){hi=min(hi,y);lo=max(lo,y);}}
  if(hi===Infinity)return null;
  hi=floor(hi)-10;const h=ceil(lo)+430-hi,c=sheetOf(CW,h),g=c.getContext('2d'),im=g.createImageData(CW,h),d=im.data;
  const moodAt=x=>{let i=0;while(i+1<L.moods.length && L.moods[i+1].x<=x+(hash(x,3)-.5)*90)i++;return MOODS[L.moods[i].name];},cache=new Map();
  const cols=m=>cache.get(m) ?? cache.set(m,{grass:m.grass.map(rgb),soil:m.soil.map(rgb)}).get(m);
  const line=rgb(LINE),plank=['#c79a62','#a87a48','#7b5636'].map(rgb),rock=['#a6a2a8','#837f8a','#625f6c'].map(rgb),mud=['#6b5a3c','#54472f'].map(rgb);
  const set=(i,q,k=1)=>{d[i]=q[0]*k;d[i+1]=q[1]*k;d[i+2]=q[2]*k;d[i+3]=255;};
  for(let x=0;x<CW;x++) {
    const X=x0+x,y=L.G[X];if(y!==y)continue;
    const yy=round(y),{grass,soil}=cols(moodAt(X)),s=L.surf[X],l=L.G[X-1],r=L.G[X+1],turf=4+round(hash(X>>1,1)*3+hash(X>>3,2)*3),blade=hash(X,9);
    if(s===0 && blade>.62)for(let k=1;k<=1+(blade>.86?2:0)+(blade>.96?1:0);k++)set(((yy-hi-k)*CW+x)*4,grass[blade>.8?0:1]);
    for(let v=yy;v<hi+h;v++) {
      const i=((v-hi)*CW+x)*4,k=v-yy;
      if((!(l<=v) && !(l<=y+4) || !(r<=v) && !(r<=y+4)) && k<(s===1?9:400)){set(i,line);continue;}   // an edge he could fall off
      if(s===1){if(k<9){set(i,k===0?plank[0]:k>7?line:(X%22===0)?plank[2]:hash(X>>3,k)>.7?plank[2]:plank[1]);continue;}if(X%44<5){set(i,X%44===0||X%44===4?line:plank[k%19<2?1:2]);continue;}continue;}
      if(s===3){set(i,k===0?mud[0]:mud[1],1-min(.6,k*.012));continue;}
      if(k<turf){set(i,k===0?grass[0]:k<turf-2?grass[1]:grass[2]);continue;}
      if(k===turf && hash(X,4)>.4){set(i,grass[2],.8);continue;}
      const cx=floor(X/19),cy=floor(v/14),hx=hash(cx,cy),u=(X-cx*19-9-hx*5+2)/(3+hx*4),w=(v-cy*14-7)/(2+hash(cy,cx)*3),stone=hx>.74 && u*u+w*w<1 && k>12;
      const b=min(3,k/62+hash(X>>2,v>>2)*.8+(sin(X*.05+v*.11)*.3));let q=soil[max(0,floor(b))];
      if(stone)q=w<-.35?soil[0]:soil[min(3,floor(b)+1)];
      set(i,q,(stone && w<-.35?1.14:1)*(hash(X,v)>.93?.9:1)*(1-min(.55,max(0,k-90)*.0026)));
    }
  }
  g.putImageData(im,0,0);
  for(let i=0;i<3;i++)if(hash(n,i+40)>.5){                         // somebody has been burying things here for years
    const x=20+round(hash(n,i)*200),y=L.G[x0+x];if(y!==y || L.G[x0+x+14]!==L.G[x0+x-4])continue;const v=round(y)-hi+34+round(hash(n,i+7)*60);
    g.fillStyle='#e9dfc6';g.fillRect(x,v,9,2);for(const [a,b] of [[-1,-1],[-1,1],[8,-1],[8,1]])g.fillRect(x+a,v+b,2,2);
  }
  return {c,y:hi};
}

// Things that stand on the ground.
function propArt() {
  const P={};
  P.pipe=art(54,64,26,62,p=>{                                     // a length of ribbed drain, stood on end
    const x=26,y=62,row=(v,w,k)=>{for(let u=-w;u<=w;u++){const q=u/w,c=q<-.86?0:q<-.62?2:q<-.36?4:q<-.1?3:q<.45?2:q<.78?1:0;p.box(x+u,v,1,1,['#1b5a37','#26774a','#379a5c','#62c27a','#a6eaa6'][max(0,c-k)]);}};
    for(let v=y-36;v<=y;v++){const k=(v-y+36)%6;row(v,k<1?16:k<4?18:17,k===0?2:k===4?1:0);}
    for(let v=y-45;v<y-36;v++)row(v,20,v===y-37?2:v===y-45?-1:0);for(let i=0;i<5;i++)p.box(x-16+i*7.6,y-42,3,3,i%4?'#c9b27a':'#8f7a4c');
    p.box(x+6,y-24,2,9,'#a8683a');p.box(x+7,y-17,1,6,'#a8683a');for(const [u,v] of [[-18,0],[-14,0],[12,0],[17,0]])p.limb(x+u,y,x+u-1,y-5-v,1.4,1,'#6fa843');
  });
  P.bale=art(34,17,0,15,p=>{p.box(0,0,32,16,'#dcb24e');for(let i=0;i<40;i++)p.box(hash(i,1)*28,hash(i,2)*15,2+hash(i,3)*4,1,hash(i,4)>.5?'#f3d47c':'#b88a34');p.box(8,0,2,16,'#a34a36');p.box(22,0,2,16,'#a34a36');});
  P.fence=h=>art(23,h+3,9,h+1,p=>{const y=h+1;for(const x of [1,18])p.box(x,y-h,4,h+1,'#b98a5a');for(let k=h-3;k>3;k-=9){p.box(0,y-k-2,23,4,'#e2c08c');p.box(0,y-k+1,23,1,'#a87a4c');}});
  P.post=on=>art(26,40,8,38,p=>{p.box(6,10,5,29,'#a57c52');p.box(6,10,2,29,'#c89b6a');p.box(5,8,7,3,'#8a6442');if(on){p.poly([[11,10],[25,14],[11,21]],'#ffd257');p.limb(14,15,19,15,1.6,1.6,'#fff');}});
  P.sign=text=>{const l=wrap(text,72),w=max(...l.map(across))+10,h=l.length*9+7,s=art(w+2,h+20,w/2|0,h+18,p=>{p.box(w/2-9,h-2,4,22,'#8a6442');p.box(w/2+6,h-2,4,22,'#8a6442');p.box(0,0,w,h,'#f2e6c8');p.box(0,h-2,w,2,'#c9b68c');}),g=s.c.getContext('2d');l.forEach((q,i)=>g.drawImage(words(q),round((w-across(q))/2)+1,5+i*9));return s;};
  P.privy=art(40,60,19,58,p=>{p.box(3,12,32,47,'#a0764c');for(let i=0;i<6;i++)p.box(3+i*5.6,12,1,47,'#7d5a3a');p.box(8,20,22,39,'#b23a2c');p.box(26,38,2,5,'#2b2e31');p.disc(19,28,4,4,'#241a1c');p.disc(21,27,3.4,3.4,'#b23a2c');p.poly([[0,12],[38,8],[38,4],[0,8]],'#6d7478');});
  P.stack=art(84,30,41,0,p=>{p.box(3,0,78,6,'#8fae5a');p.box(3,5,78,8,'#8b8590');p.poly([[6,12],[76,12],[60,24],[22,24]],'#6d6876');p.poly([[24,22],[58,22],[46,29],[36,29]],'#5a5664');});
  P.log=spun(8,19,19,9,9,logArt);P.boot=spun(8,20,20,10,10,bootArt);P.carrot=[0,1,2,3].map(carrotArt);P.shoe=[0,1,2,3].map(f=>shoeArt(f));P.noshoe=shoeArt(0,true);
  P.truck=art(82,52,40,50,p=>{p.box(26,20,50,22,'#4c7f8c');p.box(30,8,26,16,'#4c7f8c');p.box(33,11,20,11,'#cfe7ea');p.box(0,30,30,8,'#6b5b4a');for(let i=0;i<3;i++)p.disc(6+i*9,25,4.6,4.6,'#c48c50');p.disc(10.5,18,4.6,4.6,'#d9a566');p.box(72,28,6,6,'#ffe9a0');p.box(26,34,50,3,'#33606c');for(const x of [14,60]){p.disc(x,44,6.6,6.6,'#2b2529');p.disc(x,44,2.6,2.6,'#a8a4a8');}});
  P.press=art(50,40,24,38,p=>{p.box(4,16,40,23,'#6d7478');p.box(8,10,30,8,'#535a60');p.disc(12,12,6,6,'#8b9298');p.disc(32,12,6,6,'#8b9298');p.box(36,20,12,3,'#f4efe0');p.box(10,24,16,8,'#3a4046');p.box(30,26,4,4,'#d8503c');});
  P.tree=art(120,150,60,148,p=>{const c='#4a3f4c',l='#6d5f6a';p.limb(60,148,58,96,14,10,c);p.limb(58,98,44,64,9,6,c);p.limb(58,100,76,52,9,5,c);p.limb(44,64,30,40,5,2,c);p.limb(44,66,50,34,4,2,c);p.limb(76,54,94,34,4,2,c);p.limb(74,60,72,26,4,1.6,c);p.limb(56,140,55,98,3,2,l);p.limb(62,104,74,60,2,1.4,l);p.poly([[56,146],[60,120],[66,146]],'#241d28');});
  P.flag=art(30,60,4,58,p=>{p.box(3,2,3,57,'#b9b2b8');});
  P.bones=art(40,16,4,14,p=>{const c='#e9dfc6';for(const [x,y,a] of [[6,11,0],[20,12,.3],[30,9,-.4]]){const u=6*cos(a),v=6*sin(a);p.limb(x-u,y-v,x+u,y+v,2.2,2.2,c);p.disc(x-u,y-v-1,1.8,1.8,c);p.disc(x-u,y-v+1.4,1.8,1.8,c);p.disc(x+u,y+v-1,1.8,1.8,c);p.disc(x+u,y+v+1.4,1.8,1.8,c);}});
  const stall=(a,b,sign)=>{const s=art(92,72,45,70,p=>{p.box(6,34,80,3,'#7b5636');for(const x of [8,82])p.box(x,18,3,53,'#8a6442');p.box(10,46,72,25,'#a87a48');for(let i=0;i<9;i++)p.box(10+i*8,46,1,25,'#7b5636');for(let i=0;i<9;i++)p.poly([[2+i*10,8],[11+i*10,8],[11+i*10,22],[6.5+i*10,26],[2+i*10,22]],i%2?a:b);p.box(8,42,76,5,'#d9b27a');}),g=s.c.getContext('2d');g.drawImage(words(sign,'#fff3d0'),round(46-across(sign)/2),55);return s;};
  P.stall=stall('#d8503c','#f7efdc','PIES');P.stall2=stall('#3f7fb0','#f7efdc','LOGS 5C');
  P.podium=art(60,26,29,24,p=>{p.box(2,6,55,19,'#e9ddc0');p.box(2,6,55,3,'#fff7e2');p.box(6,12,47,9,'#3d7ae0');});
  P.mother=[0,1].map(f=>captain(f));P.duck=[0,1].map(f=>drake(f));P.wing=[0,1,2,1].map(wing);P.sheep=[0,1,2].map(f=>ewe(f));P.linda=[0,1].map(f=>ewe(0,true,!!f));
  P.pike=Array.from({length:16},(_,i)=>jack(i/16*2*PI));
  const gus={hat:'#6a5a46',top:'#a9483c',trim:'#7b2f2a',beard:'#ece6dc'},dale={hat:'#e8752c',cap:true,top:'#e8752c',trim:'#c25a1c',beard:'#6b4a34'},earl={hat:'#6d7466',cap:true,top:'#5f7f6a',trim:'#4a6654',crook:true};
  P.gus=[man(gus),man({...gus,arm:1,hold:'#7b4a2c'})];P.dale=[man(dale),man({...dale,arm:1})];P.earl=[man(earl),man(earl)];
  const paper=(sag)=>{const s=art(42,14,20,3,p=>{for(let x=0;x<40;x++){const y=3+round(sag*(1-((x-19.5)/20)**2));p.box(x,y,1,6,x%9===4?'#e6dec8':'#fbf6e6');p.box(x,y+5,1,2,'#cfc4a8');}});return s;};
  P.paper=[0,2,4].map(paper);
  P.stone=w=>art(w+2,20,w/2|0,0,p=>{p.box(0,0,w,12,'#8d8a98');p.box(0,0,w,2,'#b8b6c2');for(let i=0;i*13<w;i++){p.box(i*13,2,1,10,'#5f5c6b');p.box(i*13+6,7,1,5,'#5f5c6b');}p.box(0,7,w,1,'#6f6c7a');for(let i=0;i<w;i+=7)p.box(i,12,4+hash(i,1)*3,hash(i,2)*6,'#6f6c7a');});
  P.branch=art(48,14,23,2,p=>{p.limb(1,4,45,4,5,4,'#6a5866');p.limb(4,3,42,3,1.6,1.6,'#93808c');p.limb(8,5,3,12,2,1.4,'#6a5866');p.limb(36,5,43,11,2,1.4,'#6a5866');});
  P.paddle=art(34,10,16,1,p=>{p.box(0,0,33,6,'#b98a5a');p.box(0,0,33,2,'#dcb282');p.box(8,0,1,6,'#7b5636');p.box(24,0,1,6,'#7b5636');p.box(12,6,8,3,'#6d4c34');});
  P.pad=art(38,14,18,1,p=>{p.box(1,0,35,5,'#d8503c');p.box(1,0,35,2,'#ff8a6a');p.box(12,5,12,8,'#6d7478');});
  P.bar=art(26,20,12,1,p=>{p.box(0,0,25,17,'#f7efdc');for(let i=-3;i<5;i++)for(let k=0;k<17;k++)for(let u=0;u<4;u++){const x=i*9+u+k*.5;if(x>=0 && x<25)p.dot(x,k,'#d8503c');}});
  P.puddle=art(44,8,21,5,p=>{p.disc(21,5,20,2.6,'#6fb6cc');p.disc(17,4.4,10,1,'#c5e8ee');},null);
  P.bramble=(()=>{const c=sheetOf(96,34),g=c.getContext('2d');for(let i=0;i<34;i++){const x=hash(i,1)*96,r=5+hash(i,2)*13,k=hash(i,3)>.5;for(let a=0;a<PI;a+=.05){const u=round(x+r*1.4*cos(a)),v=round(33-r*1.5*sin(a));for(const q of [-96,0,96]){g.fillStyle=k?'#5e3550':'#3f2740';g.fillRect(u+q,v,2,2);if(round(a*20)%7===0){g.fillStyle='#c9a0b4';g.fillRect(u+q,v-1,1,1);}if(round(a*20)%11===3){g.fillStyle=i%3?'#4f8a3c':'#6fae4a';g.fillRect(u+q-1,v+1,3,2);}}}}return c;})();
  return P;
}

// ─────────────────────────── the tune, and the noises ───────────────────────────
// One reel, sixteen bars, in eighths. Each part of the valley plays it on something else.
const REEL=`d5 b4 d5 g5 - d5 b4 -|c5 e5 - c5 a4 - f4 a4|b4 d5 b4 g4 - a4 b4 c5|d5 - a4 - - - f4 a4|d5 b4 d5 g5 - d5 b4 -|e5 g5 - e5 c5 - a4 c5|b4 a4 g4 b4 a4 g4 f4 a4|g4 - d4 - g4 - - -|e5 - - g5 e5 d5 c5 e5|g5 - e5 - c5 - - -|d5 - - g5 d5 b4 g4 b4|d5 - b4 - g4 - - -|c5 - - e5 c5 a4 f4 a4|c5 b4 c5 d5 e5 - c5 -|b4 g4 a4 b4 c5 a4 f4 d4|g4 - b4 - g4 - - -`.split('|').map(b=>b.split(' '));
const CHORDS='G C G D G C D G C C G G D C D G'.split(' '),ROOT={G:43,C:48,D:50},SEMI={c:0,d:2,e:4,f:6,g:7,a:9,b:11};   // (every f here is sharp)
const midi=n=>12*(+n[1]+1)+SEMI[n[0]],hz=n=>440*2**((n-69)/12);
const BANDS={pasture:{bpm:126,lead:'square',vol:.05,oct:0,clop:1,pick:1},lake:{bpm:112,lead:'sine',vol:.11,oct:12,clop:0,pick:1},mill:{bpm:120,lead:'triangle',vol:.12,oct:0,clop:1,pick:1,saw:1},logs:{bpm:140,lead:'square',vol:.045,oct:0,clop:2,pick:1},storm:{bpm:108,lead:'triangle',vol:.1,oct:-12,clop:0,pick:0,minor:1,drone:1},fair:{bpm:132,lead:'square',vol:.045,oct:0,clop:2,pick:1,third:1}};
function band(audio) {
  let bus=null,ctx=null,noise=null,at=0,n=0,mode='pasture',live=true;
  const ready=()=>{
    const a=audio?.();if(!a?.ctx)return false;
    if(ctx!==a.ctx){ctx=a.ctx;bus=ctx.createGain();bus.gain.value=1;bus.connect(a.out);noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;at=0;}
    return a.on && live && ctx.state==='running';
  };
  function tone(f,t,len,vol,type='square',to=0,soft=.006) {
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+soft);g.gain.setValueAtTime(vol,t+max(soft,len*.35));g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(bus);o.start(t);o.stop(t+len+.02);return o;
  }
  function hiss(t,len,vol,f,q=1,type='bandpass',to=0) {
    const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(to)b.frequency.exponentialRampToValueAtTime(to,t+len);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(b).connect(g).connect(bus);s.start(t,Math.random()*.6);s.stop(t+len+.02);
  }
  function beat(i,t,q) {
    const B=BANDS[mode],bar=REEL[(i>>3)%16],k=i%8,note=bar[k],chord=CHORDS[(i>>3)%16],root=ROOT[chord],flat=v=>B.minor && [4,9,11].includes((v-43+120)%12)?v-1:v;   // the storm has it in the minor
    if(note!=='-'){let len=1;while(k+len<8 && bar[k+len]==='-' && len<3)len++;const v=flat(midi(note))+B.oct;tone(hz(v),t,q*len*.92,B.vol,B.lead,0,B.lead==='square'?.006:.015);
      if(B.third)tone(hz(v+([0,2,9].includes((v-43+120)%12)?3:4)),t,q*len*.8,B.vol*.5,'triangle');if(B.saw)tone(hz(v+12),t,q*len*.4,.012,'sawtooth');}
    if(k%4===0)tone(hz(flat(root+(k?7:0))-12*(root>47)),t,q*1.7,.17,'triangle');
    else if(B.pick && k%2===0)for(const c of [12,16,19])tone(hz(root+c-(root>47?12:0)),t,q*.55,.026,'triangle',0,.003);
    if(B.drone && k===0)tone(hz(31),t,q*8,.05,'sawtooth',0,.4);
    if(B.clop && (B.clop>1 || k%2===0)){const hi=k%4===0;tone(hi?760:560,t,.045,k%2?.03:.07,'sine',hi?420:330,.002);}   // hooves
    if(B.clop>1 && k%4===2)hiss(t,.07,.05,5200,.8,'highpass');
  }
  const FX={
    jump:t=>{tone(210,t,.13,.07,'triangle',430);hiss(t,.05,.08,500);},launch:t=>{hiss(t,.7,.2,400,1.2,'bandpass',2400);tone(180,t,.5,.09,'sawtooth',520);},
    land:(t,k)=>{tone(120,t,.08,.08+.22*k,'sine',52);if(k>.4)hiss(t,.08,.12*k,420);},carrot:(t)=>{for(const d of [0,.055,.12])hiss(t+d,.04,.17,1700+d*5000,1.6);tone(330,t,.05,.03,'triangle',240);},
    shoe:t=>{for(const [f,v] of [[1240,.11],[2010,.07],[3320,.045],[4480,.03]])tone(f,t,.9,v,'sine',0,.002);for(const [f,v] of [[1240,.06],[2010,.04]])tone(f*1.26,t+.13,1.2,v,'sine',0,.002);},
    hit:t=>{const o=tone(760,t,.62,.09,'sawtooth',230);const l=ctx.createOscillator(),g=ctx.createGain();l.frequency.value=19;g.gain.value=70;l.connect(g).connect(o.frequency);l.start(t);l.stop(t+.64);tone(95,t,.16,.22,'sine',45);},
    splash:t=>{hiss(t,.5,.34,900,.6,'lowpass',260);hiss(t+.05,.3,.12,3200);},post:t=>{for(const d of [0,.13]){tone(430,t+d,.09,.1,'sawtooth',250);hiss(t+d,.06,.08,900);}hiss(t+.3,.22,.05,2600);},
    baa:t=>{const o=tone(430,t,.5,.06,'sawtooth',330),l=ctx.createOscillator(),g=ctx.createGain();l.type='square';l.frequency.value=14;g.gain.value=34;l.connect(g).connect(o.frequency);l.start(t);l.stop(t+.5);},
    quack:t=>{for(const d of [0,.14])tone(560,t+d,.1,.07,'sawtooth',300);},throw:t=>hiss(t,.25,.09,700,2,'bandpass',1500),bootland:t=>{tone(160,t,.07,.16,'sine',70);hiss(t,.06,.1,600);},
    thud:t=>{tone(88,t,.12,.18,'sine',46);},log:t=>{tone(150,t,.09,.13,'sine',80);tone(120,t+.12,.09,.1,'sine',70);},bounce:t=>tone(170,t,.16,.12,'triangle',380),
    thunder:t=>{hiss(t,.12,.4,2600,.4,'highpass');hiss(t+.03,1.5,.5,190,.5,'lowpass',60);},pike:t=>{hiss(t,.22,.14,1200,.7);},strike:t=>{tone(120,t,.2,.3,'sine',50);tone(260,t+.05,1.05,.05,'triangle',1250);},
    ding:t=>{for(const [f,v] of [[880,.16],[1318,.1],[2217,.08],[2960,.05]])tone(f,t,2.2,v,'sine',0,.002);},pop:t=>{hiss(t,.35,.16,1600,.5,'bandpass',300);tone(300,t,.1,.06,'triangle',90);},
    talk:t=>tone(300,t,.05,.03,'triangle',360),pipe:t=>{hiss(t,.3,.12,300,3,'bandpass',900);tone(110,t+.2,.4,.16,'sine',190);},cheer:t=>{for(let i=0;i<9;i++)hiss(t+i*.07,.5,.05,700+i*170,2);}
  };
  return {
    fx(name,...a){if(ready() && FX[name])try{FX[name](ctx.currentTime+.005,...a);}catch(e){}},
    mode(m){if(BANDS[m])mode=m;},
    tick(music){                                                  // a little ahead of time, so a slow frame doesn't trip it
      if(!ready() || !music){at=0;return;}
      const q=60/BANDS[mode].bpm/2;if(at<ctx.currentTime){at=ctx.currentTime+.06;}
      while(at<ctx.currentTime+.18){beat(n,at,q);at+=q;n=(n+1)%128;}
    },
    stop(){live=false;if(bus){const b=bus;b.gain.setTargetAtTime(0,ctx.currentTime,.05);setTimeout(()=>b.disconnect(),500);}},hold(on){live=!on;at=0;if(bus)bus.gain.value=on?0:1;}
  };
}

// ─────────────────────────── the screen, the keys and the thumbs ───────────────────────────
const CSS=`#flat{position:fixed;inset:0;z-index:2147483000;background:#0b1020;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
#flat canvas{position:absolute;left:0;top:0;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated;touch-action:none}
#flat button{position:absolute;box-sizing:border-box;padding:0;border:0;color:#fff8e6;background:#14171acc;touch-action:none;display:grid;place-items:center;font:600 15px system-ui,sans-serif}
#flat button svg{width:46%;height:46%;pointer-events:none}
#flat .out{right:calc(14px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));height:48px;padding:0 18px;border-radius:24px;cursor:pointer}
#flat .pad{display:none;width:clamp(76px,11vmin,104px);aspect-ratio:1;border-radius:50%;background:#14171a8c;border:3px solid #fff8e680;bottom:calc(clamp(20px,5vh,64px) + env(safe-area-inset-bottom))}
#flat.touch .pad{display:grid}#flat .pad.on{background:#ffd98ad9;color:#14171a;border-color:#fff8e6}
#flat .l{left:calc(18px + env(safe-area-inset-left))}#flat .r{left:calc(34px + env(safe-area-inset-left) + clamp(76px,11vmin,104px))}#flat .j{right:calc(22px + env(safe-area-inset-right));width:clamp(92px,14vmin,128px)}
@media (max-width:430px){#flat .l{left:12px}#flat .r{left:98px}#flat .j{right:14px}}
#flat i{position:absolute;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}`;
let kit=null;
// Shows the level and plays it. audio() gives {ctx,out,on}; music() whether music is wanted; best is what was saved.
// Settles with {won,clock,carrots,shoes,falls} when he comes out again.
export function play({audio=null,music=()=>true,best=null,host=document.body,hands=null,touch=false}={}) {
  const L=layout(),s=begin(L),P=kit??=propArt();
  if(best?.shoes)L.items.forEach((o,i)=>{if(o.kind==='shoe' && best.shoes.includes(o.n)){s.got[i]=1;}});
  const had=new Set(best?.shoes??[]),shod=()=>had.size+s.shoes.length;
  const root=document.createElement('div');root.id='flat';root.setAttribute('role','application');root.setAttribute('aria-label','A flat valley. Arrow keys to run, space to jump, Escape to leave.');
  const arrow=d=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  root.innerHTML=`<style>${CSS}</style><canvas></canvas><i></i><button class="pad l" aria-label="Run left" tabindex="-1">${arrow('M14 2v16L3 10z')}</button><button class="pad r" aria-label="Run right" tabindex="-1">${arrow('M6 2v16l11-8z')}</button><button class="pad j" aria-label="Jump" tabindex="-1">${arrow('M10 2l8 10h-5v6H7v-6H2z')}</button><button class="out" tabindex="-1">Leave</button>`;
  host.append(root);
  const cv=root.querySelector('canvas'),g=cv.getContext('2d',{alpha:false}),probe=root.querySelector('i'),[bl,br,bj,out]=root.querySelectorAll('button');
  if(touch || navigator.maxTouchPoints>0 && matchMedia('(hover:none)').matches)root.classList.add('touch');
  let vw=300,vh=200,S=3,inset=[0,0,0,0],skies=new Map(),tall=false;
  function fit() {                                                // whole screen dots to a drawn dot, and at least 232 across
    const d=max(1,devicePixelRatio||1),w=max(1,root.clientWidth)*d,h=max(1,root.clientHeight)*d;tall=h>w;
    S=max(1,floor(min(w/232,h/(tall?250:188))));vw=ceil(w/S);vh=ceil(h/S);cv.width=vw;cv.height=vh;cv.style.width=vw*S/d+'px';cv.style.height=vh*S/d+'px';g.imageSmoothingEnabled=false;skies.clear();
    const c=getComputedStyle(probe);inset=['Top','Right','Bottom','Left'].map(k=>ceil(parseFloat(c['padding'+k])*d/S)||0);
  }
  fit();const watch=new ResizeObserver(fit);watch.observe(root);

  // ── keys and thumbs ──
  const keys=new Set(),held=new Map();let paused=false,over=false,since=0,done;
  const way={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',Space:'j',KeyW:'j',ArrowUp:'j'};
  const input=()=>{let l=keys.has('l'),r=keys.has('r'),j=keys.has('j');for(const v of held.values()){if(v==='l')l=true;if(v==='r')r=true;if(v==='j')j=true;}return {dir:(r?1:0)-(l?1:0),jump:j};};
  const lights=()=>{const i=[...held.values()];bl.classList.toggle('on',i.includes('l'));br.classList.toggle('on',i.includes('r'));bj.classList.toggle('on',i.includes('j'));};
  function key(e,down) {                                          // pipe.js hands these over; nothing else hears them
    if(down && (e.ctrlKey || e.metaKey || e.altKey))return;
    const k=way[e.code];
    if(!down){if(k)keys.delete(k);return;}
    e.preventDefault();
    if(e.repeat)return;
    if(e.code==='Escape')return leave(false);
    if(e.code==='Enter' && results>0)return leave(true);
    if(paused)resume();
    if(k){root.classList.remove('touch');keys.add(k);if(k==='j')press();}
  }
  const press=()=>{if(results>.8)leave(true);};
  // The left thumb slides between its two buttons without lifting; anywhere on the right half is the jump.
  const side=e=>{const w=root.clientWidth;if(e.clientX>w*.5)return 'j';const a=bl.getBoundingClientRect(),b=br.getBoundingClientRect();return e.clientX<(a.right+b.left)/2?'l':'r';};
  const down=e=>{if(out.contains(e.target))return;               // an iPhone's own switch may be lying on the button
    e.preventDefault();if(e.pointerType==='mouse'){if(paused)resume();else press();return;}root.classList.add('touch');if(paused){resume();return;}const k=side(e);held.set(e.pointerId,k);if(k==='j')press();lights();};
  const move=e=>{const k=held.get(e.pointerId);if(k && k!=='j'){held.set(e.pointerId,e.clientX>root.clientWidth*.6?k:side(e)==='j'?'r':side(e));lights();}};
  const lift=e=>{if(held.delete(e.pointerId))lights();};
  root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',lift);root.addEventListener('pointercancel',lift);
  for(const t of ['touchstart','touchmove','touchend','gesturestart','gesturechange','dblclick','contextmenu','selectstart','wheel'])root.addEventListener(t,e=>{if(!out.contains(e.target))e.preventDefault();},{passive:false});
  for(const t of ['pointerdown','pointermove','pointerup','click','touchstart','touchend','wheel'])root.addEventListener(t,e=>e.stopPropagation());
  out.addEventListener('click',()=>leave(results>0));
  const sleep=()=>{paused=true;keys.clear();held.clear();lights();snd.hold(true);},resume=()=>{paused=false;last=performance.now();snd.hold(false);};
  const away=()=>{if(document.hidden && !over)sleep();};document.addEventListener('visibilitychange',away);
  const gone=()=>{keys.clear();held.clear();lights();};addEventListener('blur',gone);

  // ── what is on the screen ──
  const snd=band(audio),bits=[],talk=[],chunks=new Map(),hills=new Map(),him=new Map(),D=kennel();
  const stable_=(ribbon)=>{const k=shod()+(ribbon?10:0);return him.get(k) ?? him.set(k,stable(shod(),ribbon)).get(k);};stable_(false);
  const cam={x:0,y:s.h.y-vh*.66,lead:30,ref:s.h.y,shake:0};
  const trail=[],dog={x:s.h.x,y:s.h.y,on:-1,dir:1,v:0,pee:0,still:0,air:false,first:false};
  let last=performance.now(),spare=0,iris=.001,opening=true,results=0,mood='pasture',mix=1,was='pasture',flash=0,shown={},ribbon=false,puck=0,rang=false,stage=0,blink=0,raf=0,now=0,hop=0,carrotPop=0,lastSmall='',noted=false,closing=-1;
  const put=(q,x,y,back=false)=>g.drawImage(back?mirror(q):q.c,round(x)-(back?q.w-1-q.ox:q.ox),round(y)-q.oy);
  const puff=(x,y,n,col,up=30,wide_=50,size=2,grav=60)=>{for(let i=0;i<n && bits.length<260;i++)bits.push({x:x+(Math.random()-.5)*10,y:y-Math.random()*4,vx:(Math.random()-.5)*wide_*2,vy:-Math.random()*up,g:grav,t:0,life:.3+Math.random()*.4,c:Array.isArray(col)?col[i%col.length]:col,s:size});};
  function speak(who,text,where,wait=0){talk.push({who,text,where,wait,t:0,secs:1.1+text.length*.055});}
  const manAt=p=>()=>[p.x,p.y-(p.who==='linda'?24:50)],dogAt=()=>[dog.x+4,dog.y-26];
  function hear() {
    const h=s.h;
    for(const p of L.people) {
      if(p.cue || p.unseen)continue;
      if(!shown[p.who+p.x] && abs(h.x-p.x)<p.near && (!p.level || abs(h.y-p.y)<p.level) && (h.on!==-1 || p.near<60)){shown[p.who+p.x]=1;speak(p.who,p.lines[0],p.self?dogAt:manAt(p));if(p.who==='earl')speak('earl',p.lines[1],manAt(p),.4);}
      if(p.throws && h.x>p.x+34 && !shown.off){shown.off=1;speak('gus',p.lines[1],manAt(p));}
    }
  }
  function news() {
    for(const [k,a,b,c] of s.ev) {
      if(k==='jump'){snd.fx('jump');puff(s.h.x,s.h.y,3,'#e8dcc0',12,24);}
      else if(k==='land'){if(a>.25){snd.fx('land',a);puff(s.h.x-6,s.h.y,2+round(a*4),'#e8dcc0',14,40);}if(b>=0){const m=s.m[b].kind;if(m==='duck'||m==='ferry'||m==='flyer')snd.fx('quack');if(m==='sheep')snd.fx('land',.5);}}
      else if(k==='carrot'){snd.fx('carrot');carrotPop=.25;puff(a,b,5,['#f08a2c','#ffb35a','#86c44a'],50,34,2,170);}
      else if(k==='shoe'){snd.fx('shoe');puff(a,b,14,[GOLD,'#fff6c9'],80,60,2,120);}
      else if(k==='hit'){snd.fx(a==='splash'?'splash':'hit');cam.shake=.25;if(a==='splash')puff(s.h.x,s.h.y,16,['#e6f6f8','#8fd0e0'],150,46,2,340);else puff(s.h.x,s.h.y-10,8,'#fff6e0',70,70,2,120);}
      else if(k==='back'){Object.assign(dog,{x:s.h.x-22,y:s.h.y,on:-2,dir:1});trail.length=0;cam.x=s.h.x-vw/2+30;cam.ref=s.h.y;cam.y=s.h.y-vh*(tall?.5:.66);cam.lead=30;}
      else if(k==='post'){snd.fx('post');dog.owe=L.posts[a].x;const p=L.posts[a];puff(p.x+12,p.y-24,6,[GOLD,'#fff'],40,40);}
      else if(k==='wolf'){const l=L.people.find(p=>p.who==='linda');speak('linda','WOLF!',manAt(l));snd.fx('baa');hop=1;}
      else if(k==='launch'){snd.fx('launch');speak('dale','THAT’S FOR LOGS!',()=>[max(cam.x+60,L.lip-60),L.H[L.lip-60]-50]);puff(s.h.x,s.h.y,10,'#f0d8a0',60,80);}
      else if(k==='thunder'){flash=1;cam.shake=.18;snd.fx('thunder');puff(a,L.H[round(a)]||s.h.y,8,['#fff','#b9d4ff'],90,60);}
      else if(k==='strike'){snd.fx('strike');puff(s.h.x,s.h.y,8,'#ffd98a',60,60);}
      else if(k==='bootland')puff(a,b,4,'#e8dcc0',20,30),snd.fx(k);
      else if(k==='thud'){if(abs(a-s.h.x)<vw)snd.fx('thud');}
      else if(k==='bounce')snd.fx(k);else if(k==='throw')snd.fx(k),(gusArm=.45);else if(k==='log'){if(L.logs.x1-s.h.x<vw)snd.fx('log');}
    }
    s.ev.length=0;
  }
  let gusArm=0;
  function follow() {                                             // the dog goes exactly where he went, a little later
    const h=s.h;if(!s.dead)trail.push({x:h.x,y:h.y,on:h.on,ox:h.on>=0?h.x-s.m[h.on].x:0,dir:h.dir});
    if(trail.length>900)trail.splice(0,trail.length-900);
    if(s.t<.75)return;                                           // still in the pipe
    if(dog.pee>0){dog.pee-=DT;dog.v=0;if(trail.length>200)trail.shift();return;}
    const d=hypot(h.x-dog.x,h.y-dog.y),x=dog.x;
    let n=trail.length?(dog.on===-1?1:d>80?2:d>36?1:0):0;
    while(n-->0 && trail.length){const p=trail.shift();dog.on=p.on;dog.ox=p.ox;dog.x=p.x;dog.y=p.y;dog.dir=p.dir;if(dog.owe && abs(dog.x-dog.owe)<4 && p.on!==-1){dog.pee=.95;dog.x=dog.owe+11;dog.owe=0;}}
    if(dog.on>=0){const m=s.m[dog.on];dog.x=m.x+dog.ox;dog.y=m.y;if(m.gone)dog.on=-1;}
    dog.v+=(abs(dog.x-x)/DT-dog.v)*.12;dog.still=dog.v<4 && dog.on!==-1?dog.still+DT:0;
  }
  function show() {                                               // the prize giving
    const w=s.win,h=s.h;if(w<0)return;
    puck=min(1,w/1.15);if(puck===1 && !rang){rang=true;snd.fx('ding');flash=.7;cam.shake=.3;puff(L.striker.x,L.striker.y-L.striker.h,30,[GOLD,'#ff8a6a','#7fd0ff','#fff'],150,110,2,150);}
    const linda=()=>[L.podium.x,L.podium.y-44],there=h.x>L.podium.x-56 || w>7;
    if(there && !stage){stage=w;speak('linda','THE JUDGE HAS DECIDED.',linda,.3);speak('linda','BEST WOLF.',linda,.35);}
    if(stage && w>stage+3.4 && !ribbon){ribbon=true;hop=1;snd.fx('cheer');snd.fx('shoe');puff(h.x,h.y-16,20,['#3d7ae0',GOLD,'#fff'],100,80,2,130);speak('dog','HE’S A HORSE.',dogAt,.8);speak('linda','WOLF!',linda,.4);}
    if(ribbon && Math.random()<DT*2.2){const x=cam.x+vw*(.15+.7*Math.random()),y=cam.y+vh*(.12+.25*Math.random()),c=['#ff8a6a',GOLD,'#7fd0ff','#c9a0ff','#9bec9c'][Math.random()*5|0];snd.fx('pop');for(let i=0;i<26;i++){const a=i/26*2*PI,v=50+30*(i%2);bits.push({x,y,vx:cos(a)*v,vy:sin(a)*v,g:40,t:0,life:.8+.3*Math.random(),c,s:2});}}
    if(stage && w>stage+7.4)results=results||.001;
  }

  const seen=(x,r=60)=>x>cam.x-r && x<cam.x+vw+r;
  function backdrop(name,alpha) {
    const m=MOODS[name];g.globalAlpha=alpha;
    let sky=skies.get(name);if(!sky)skies.set(name,sky=skyOf(m,vh));
    for(let x=0;x<vw;x+=16)g.drawImage(sky,x,0);
    const base=round(vh*(tall?.5:.6)-60),dy=round(max(-24,min(34,(192-cam.y-vh*.66)*.05)));
    if(name==='fair' || name==='storm')for(let i=0;i<(name==='fair'?70:0);i++){const x=(hash(i,1)*LW*1.4-cam.x*.02+LW*4)%(LW*1.4),y=hash(i,2)*vh*.55;if(x<vw){g.fillStyle=sin(now*2+i)>-.7?'#dfe6ff':'#7f8ac0';g.fillRect(round(x),round(y),1,1);}}
    if(m.sun || m.moon){const [u,v,c='#f2eedd',r=10]=m.sun??m.moon,x=round(vw*u),y=round(vh*v)+dy;g.fillStyle=c;for(const [k,al] of [[r+5,.16],[r+2,.25],[r,1]]){g.globalAlpha=alpha*al;for(let j=-k;j<=k;j++){const l=round(sqrt(k*k-j*j));g.fillRect(x-l,y+j,l*2+1,1);}}if(m.moon){g.globalAlpha=alpha;g.fillStyle=m.sky[1];for(let j=-9;j<=9;j++){const l=round(sqrt(81-j*j));g.fillRect(x+5-l,y-3+j,l*2+1,1);}}g.globalAlpha=alpha;}
    if(name!=='fair')for(let i=0;i<6;i++){const k=.05+.02*(i%3),x=round(((hash(i,11)*900-cam.x*k-now*(name==='storm'?14:3)*(1+i%2))%900+900)%900)-80,y=round(vh*(.06+.3*hash(i,12))),w=26+hash(i,13)*40;g.fillStyle=name==='storm'?'#33405e':name==='logs'?'#ffc79a':'#ffffff';g.globalAlpha=alpha*(name==='storm'?.8:.75);for(let q=0;q<4;q++){const r=round(5+hash(i,q+20)*6);for(let j=-r;j<=2;j++){const l=round(sqrt(r*r-min(0,j)**2)*1.3);g.fillRect(round(x+q*w/4)-l,y+j,l*2,1);}}g.globalAlpha=alpha;}
    [['far',.07,0],['mid',.18,-22],['near',.36,-16]].forEach(([n,k,q],i)=>{const id=name+n;let r=hills.get(id);if(!r)hills.set(id,r=range(m,n,m.trees));const x=-(((cam.x*k)%LW+LW)%LW),y=base+q+round(dy*(1+i));for(let u=round(x);u<vw;u+=LW)g.drawImage(r,u,y);g.fillStyle=m[n][1];if(y+230<vh)g.fillRect(0,y+230,vw,vh-y-230);});
    g.globalAlpha=1;
  }
  const line=(x0,y0,x1,y1,w,c)=>{g.fillStyle=c;const n=ceil(max(abs(x1-x0),abs(y1-y0)));for(let i=0;i<=n;i++)g.fillRect(round(x0+(x1-x0)*i/n-w/2),round(y0+(y1-y0)*i/n-w/2),w,w);};
  function thing(p) {
    const {x,y}=p;
    switch(p.kind) {
      case 'pipe':put(P.pipe,x,y+1);break;case 'fence':{const q=P['fence'+p.h]??=P.fence(p.h);put(q,x+1,y);break;}case 'bale':for(let k=16;k<=p.h;k+=16)put(P.bale,x,y-k+15);break;
      case 'sign':{const q=P['sign'+p.text]??=P.sign(p.text);put(q,x,y);break;}case 'puddle':put(P.puddle,x,y+1);break;
      case 'privy':put(P.stack,x-10,y);put(P.privy,x,y);if(abs(s.h.x-x)<46 && abs(s.h.y-y)<30 && sin(now*30)>.3)g.fillRect(0,0,0,0);break;
      case 'mill':{const a=x-p.w/2,t=y-p.h;for(let v=0;v<p.h+60;v+=8)for(let u=-14;u<p.w;u+=14){const o=(v>>3)%2*7,w=min(13,p.w-u-o);if(u+o<0){if(!o)continue;g.fillStyle='#968d90';g.fillRect(a,t+v,6,7);g.fillStyle='#5d555c';g.fillRect(a+6,t+v,1,7);continue;}if(w>0){g.fillStyle=['#a8a0a0','#968d90','#b5adab','#8a8186'][hash(u+v*3,v)*4|0];g.fillRect(a+u+o,t+v,w,7);}g.fillStyle='#5d555c';g.fillRect(a+u+o+w,t+v,1,7);}g.fillStyle=LINE;g.fillRect(a-1,t,1,p.h+60);g.fillRect(a+p.w,t,1,p.h+60);for(const [u,v] of [[14,30],[56,30],[14,74],[56,74]]){g.fillStyle=LINE;g.fillRect(a+u-1,t+v-1,20,24);g.fillStyle='#ffd98a';g.fillRect(a+u,t+v,18,22);g.fillStyle='#7b5636';g.fillRect(a+u+8,t+v,2,22);g.fillRect(a+u,t+v+10,18,2);}
        g.fillStyle='#8a4a3c';g.fillRect(a-8,t,p.w+16,7);g.fillStyle='#b5654e';g.fillRect(a-8,t,p.w+16,2);g.fillStyle=LINE;g.fillRect(a-8,t+7,p.w+16,1);break;}
      case 'porch':{const w=p.w,u=x;g.fillStyle='#7b5636';g.fillRect(u,y-T,w,T);g.fillStyle='#c79a62';g.fillRect(u,y-T,w,4);g.fillStyle=LINE;g.fillRect(u,y-T+4,w,1);g.fillRect(u-1,y-T,1,T);g.fillRect(u+w,y-T,1,T);for(let i=6;i<w;i+=12)g.fillRect(u+i,y-T+5,1,11);
        g.fillStyle='#8d6f5a';g.fillRect(u+w-52,y-78,50,62);g.fillStyle='#6f5546';for(let i=0;i<62;i+=7)g.fillRect(u+w-52,y-78+i,50,1);g.fillStyle='#b23a2c';g.fillRect(u+w-26,y-54,18,38);g.fillStyle='#ffd98a';g.fillRect(u+w-46,y-52,13,14);g.fillStyle=LINE;g.fillRect(u+w-46,y-46,13,1);g.fillRect(u+w-40,y-52,1,14);
        g.fillStyle='#c89b6a';for(const i of [3,w-6])g.fillRect(u+i,y-74,4,58);for(let j=0;j<9;j++){g.fillStyle=j<2?'#c06a50':j%3?'#9a4c3e':'#823d34';g.fillRect(u-8+j,y-88+j,w+16-j,2);}g.fillStyle=LINE;g.fillRect(u-2,y-78,w+8,1);
        const r=u+30,k=round(2*sin(now*2));line(r,y-T-2,r+16,y-T-2+k*.3,2,'#7b5636');line(r+3,y-T-3,r+3-k,y-T-20,2,'#a87a48');line(r+2,y-T-9,r+14,y-T-9,2,'#a87a48');break;}
      case 'press':put(P.press,x,y);if(sin(now*3)>.6 && Math.random()<.04)bits.push({x:x+14,y:y-22,vx:40+Math.random()*30,vy:-30-Math.random()*30,g:14,t:0,life:1.6,c:'#fbf6e6',s:3});break;
      case 'truck':put(P.truck,x,y);break;
      case 'ruin':{for(const [u,w,h] of [[0,14,150],[150,16,118],[60,12,64]]){for(let v=0;v<h;v+=9)for(let i=0;i<w;i+=8){g.fillStyle=['#4b4d63','#434559','#54566d'][hash(v+u,i)*3|0];g.fillRect(x+u+i-w/2,y-v-9,min(8,w-i)-1,8);}}for(let a=0;a<PI;a+=.09){g.fillStyle='#4b4d63';g.fillRect(round(x+75-75*cos(a)),round(y-112-44*sin(a)),8,7);}break;}
      case 'tree':put(P.tree,x,y);break;case 'bones':put(P.bones,x,y);break;
      case 'flag':put(P.flag,x,y);for(let i=0;i<24;i++){g.fillStyle=i%8<4?'#e8752c':'#f7efdc';const o=round(3*sin(now*11-i*.5)*i/24);g.fillRect(x+4+i,y-56+o,1,10-i*.12);}break;
      case 'stall':case 'stall2':put(P[p.kind],x,y);break;
    }
  }
  function creature(m) {
    const y=m.y;if(!seen(m.x) || m.gone && m.kind!=='paper')return;
    switch(m.kind) {
      case 'sheep':{const f=s.m[m.flock],go=abs(f.v)>8;put(P.sheep[go?1+((now*10+m.i)|0)%2:0],m.x,y,f.v<0);break;}
      case 'duck':put(P.duck[sin(now*1.7+m.x)>.8?1:0],m.x,y);break;case 'flyer':put(P.wing[(now*9+m.at*3|0)%4],m.x,y);break;
      case 'ferry':for(const i of [1,2,3])if(m.x-30-i*24>m.x0-8)put(P.duck[0],m.x-30-i*24,y+7+1.5*sin(now*2.4+i));put(P.mother[m.mode==='there'?1:0],m.x,y,m.mode==='back');break;
      case 'ledge':break;case 'eaves':break;case 'paddle':put(P.paddle,m.x,y);break;
      case 'paper':{if(m.gone)break;const q=P.paper[m.stood>0?min(2,1+(m.stood>.5?1:0)):0];put(q,m.x,y);if(m.stood>.55 && !m.fall && sin(now*50)>0)puff(m.x,y,1,'#fff',8,30,1);break;}
      case 'stone':{const q=P['stone'+m.w]??=P.stone(m.w);put(q,m.x,y);break;}case 'branch':put(P.branch,m.x,y);break;
      case 'shelf':{const a=m.x-m.w/2;for(let u=0;u<m.w;u++){const h=11+round(2*sin(u*.16)+hash(u>>2,8)*3),e=u>m.w-3 || u<1;g.fillStyle='#7f9c74';g.fillRect(a+u,y,1,1);g.fillStyle='#4c7257';g.fillRect(a+u,y+1,1,3);g.fillStyle=e?LINE:hash(u>>2,3)>.5?'#4e4048':'#41343f';g.fillRect(a+u,y+4,1,h);g.fillStyle=LINE;g.fillRect(a+u,y+4+h,1,1);}break;}
      case 'pad':put(P.pad,m.x,y+(s.win>=0?3:0));break;
    }
  }
  function hero() {
    const h=s.h,K=stable_(ribbon);let f;
    if(s.dead>.42)f=K.over_he_goes;
    else if(h.on===-1)f=h.vy<-70?K.up:h.vy<90?K.over:K.down;
    else if(h.land>.45)f=K.land;
    else {const v=abs(h.vx-h.base);if(v<5){f=now-since>9?K.graze:(now%3.1<.12?K.blink:sin(now*2.4)>.5?K.breath:K.stand);}else {since=now;f=v<62?K.walk[(h.gait/5.2|0)%8]:K.run[(h.gait/8.2|0)%8];if(v>105 && h.on===-2 && Math.random()<.1)puff(h.x-h.dir*14,h.y,1,'#e8dcc0',14,14);}}
    if(h.on===-1 || h.land>0)since=now;
    if(s.dead>.42 || !s.dead)put(f,h.x,h.y+1,h.dir<0);
  }
  function hound() {
    let f=D.stand;if(dog.pee>0){f=D.leg;if(dog.pee<.75 && dog.pee>.2)bits.push({x:dog.x-10,y:dog.y-10,vx:-16-Math.random()*8,vy:-8,g:190,t:0,life:.28,c:'#ffe27a',s:1});}
    else if(dog.on===-1)f=D.air;else if(dog.v>14)f=D.run[(now*13|0)%6];else if(dog.still>1.4)f=D.sit;else f=sin(now*9)>0?D.wag:D.stand;
    put(f,dog.x,dog.y+1,dog.pee>0?false:dog.dir<0);
  }
  function wet(z) {
    const m=MOODS[mood],a=max(z.d0??z.x0,floor(cam.x)-1),b=min(z.d1??z.x1,floor(cam.x)+vw+1),y=z.y;if(a>=b)return;
    g.globalAlpha=.74;g.fillStyle=m.water[2];g.fillRect(a,y+3,b-a,max(0,cam.y+vh-y));g.globalAlpha=.9;
    for(let x=a;x<b;x++){const w=round(1.4*sin(x*.09+now*2.1)+.8*sin(x*.21-now*3));g.fillStyle=m.water[1];g.fillRect(x,y+w,1,5-w);g.fillStyle=m.water[0];g.fillRect(x,y+w,1,1);}
    g.globalAlpha=.4;g.fillStyle=m.water[0];for(let i=0;i<14;i++){const x=z.x0+(hash(i,z.x0)*(z.x1-z.x0)+now*5*(i%2?1:-1)+4000)%(z.x1-z.x0),l=5+hash(i,3)*9;g.fillRect(round(x),y+9+i*7,min(l,z.x1-x),1);}
    g.globalAlpha=1;
  }
  function bubble(t) {
    const [wx,wy]=t.where(),l=wrap(t.text,min(118,vw-40)),w=max(...l.map(across))+12,h=l.length*9+7,x=round(max(cam.x+4+inset[3],min(cam.x+vw-w-4-inset[1],wx-w/2))),y=round(max(cam.y+inset[0]+30,wy-h-5)),k=min(1,t.t*9);
    if(k<1 && k<.5)return;
    g.fillStyle=LINE;g.fillRect(x+1,y-1,w-2,h+2);g.fillRect(x-1,y+1,w+2,h-2);g.fillRect(x,y,w,h);g.fillStyle='#fff8e6';g.fillRect(x+1,y,w-2,h);g.fillRect(x,y+1,w,h-2);
    const u=round(max(x+5,min(x+w-6,wx)));if(u>x && abs(u-wx)<30){g.fillStyle=LINE;g.fillRect(u-3,y+h,7,2);g.fillRect(u-2,y+h+2,5,1);g.fillRect(u-1,y+h+3,3,2);g.fillStyle='#fff8e6';g.fillRect(u-2,y+h-1,5,2);g.fillRect(u-1,y+h+1,3,2);g.fillRect(u,y+h+3,1,1);}
    const n=ceil(t.t*46);let i=0;l.forEach((q,r)=>{const part=q.slice(0,max(0,n-i));i+=q.length+1;if(part)g.drawImage(words(part),x+6,y+5+r*9);});
  }
  const print=(text,x,y,c='#fff8e6',shade=LINE)=>{if(shade){const q=words(text,shade);for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])g.drawImage(q,round(x)+a,round(y)+b);}g.drawImage(words(text,c),round(x),round(y));};
  const mid=(text,y,c,shade)=>print(text,round((vw-across(text))/2),y,c,shade);
  const time=t=>`${t/60|0}:${String(floor(t%60)).padStart(2,'0')}`;

  function draw() {
    const m=(()=>{let k=0;const x=cam.x+vw*.55;while(k+1<L.moods.length && L.moods[k+1].x<=x)k++;return L.moods[k].name;})();
    if(m!==mood){was=mood;mood=m;mix=0;snd.mode(m);}
    backdrop(mix<1?was:mood,1);if(mix<1)backdrop(mood,mix);
    const jolt=cam.shake>0?round((Math.random()-.5)*5*cam.shake*4):0,X=round(cam.x)+jolt,Y=round(cam.y);
    g.save();g.translate(-X,-Y);
    for(const z of L.zones)if(z.kind==='pit' && seen(z.x0,z.x1-z.x0+40)){for(let i=0;i<9;i++){g.globalAlpha=.14+i*.1;g.fillStyle='#120c18';g.fillRect(z.x0,z.y+8+i*9,z.x1-z.x0,9);}g.globalAlpha=1;g.fillStyle='#120c18';g.fillRect(z.x0,z.y+89,z.x1-z.x0,max(0,Y+vh-z.y-89));}
    for(const p of L.props)if((p.kind==='mill' || p.kind==='ruin' || p.kind==='tree') && seen(p.x,190))thing(p);
    const W=L.wheel;if(seen(W.x,90)){const a=now0*.55;for(let i=0;i<8;i++){const q=PI+i*PI/4+a,q2=q+PI/4;line(W.x,W.y,W.x+cos(q)*W.r,W.y+sin(q)*W.r,4,'#6d4c34');line(W.x+cos(q)*W.r*.94,W.y+sin(q)*W.r*.94,W.x+cos(q2)*W.r*.94,W.y+sin(q2)*W.r*.94,4,'#8a6442');line(W.x+cos(q)*W.r*.6,W.y+sin(q)*W.r*.6,W.x+cos(q2)*W.r*.6,W.y+sin(q2)*W.r*.6,3,'#7b5636');}g.fillStyle=LINE;g.fillRect(W.x-6,W.y-6,12,12);g.fillStyle='#8b9298';g.fillRect(W.x-4,W.y-4,8,8);line(W.x,W.y,W.x,W.y+90,5,'#5d4636');}
    for(let n=max(0,floor(X/CW));n<=floor((X+vw)/CW);n++){if(!chunks.has(n))chunks.set(n,stretch(L,n));const c=chunks.get(n);if(c)g.drawImage(c.c,n*CW,c.y);}
    if(chunks.size>7)for(const k of chunks.keys())if(abs(k-X/CW)>4)chunks.delete(k);
    for(const p of L.props)if(p.kind!=='mill' && p.kind!=='ruin' && p.kind!=='tree' && seen(p.x,140))thing(p);
    if(seen(L.striker.x,80))tower();
    for(let i=0;i<L.posts.length;i++)if(seen(L.posts[i].x))put(i<=s.post?(P.on??=P.post(true)):(P.off??=P.post(false)),L.posts[i].x,L.posts[i].y+1);
    for(const p of L.people)if(seen(p.x,70) && !p.self && p.who!=='privy' && !p.unseen){const k=p.who.replace(/\d/,'');
      if(k==='linda')put(P.linda[talk[0]?.who==='linda'?1:0],p.x-24,p.y-15-(hop>0?abs(sin(hop*9))*7:0));
      else {const a=k==='gus' && p.throws && gusArm>0?1:0;put(P[k][a],p.x,p.y+1,k==='gus' || k==='dale' || s.h.x<p.x);}}
    if(seen(L.podium.x,160))fair();
    for(const z of s.z)if(z.kind==='bar' && seen(z.x)){for(const u of [-9,7]){g.fillStyle=LINE;g.fillRect(z.x+u-1,z.y0+14,5,z.foot-z.y0-14);g.fillStyle='#8a6442';g.fillRect(z.x+u,z.y0+14,3,z.foot-z.y0-14);}put(P.bar,z.x,z.y0);}
    for(const mv of s.m)if(mv.kind!=='flock' && mv.kind!=='sheep')creature(mv);
    for(const z of L.zones)if(z.kind==='bramble')for(let x=z.x0+6;x<z.x1-6;x+=96)if(seen(x+48,60)){const w=min(96,z.x1-6-x);g.drawImage(P.bramble,0,0,w,34,x,z.y-28,w,34);}
    // Sheep run in front of the thorns, not in them.
    for(let i=s.m.length;i--;)if(s.m[i].kind==='sheep')creature(s.m[i]);
    for(let i=0;i<L.items.length;i++)if(!s.got[i]){const o=L.items[i];if(seen(o.x)){const b=round(1.6*sin(now*3+o.x*.05)),f=(now*7+o.x*.03|0)%4;put(P[o.kind][f],o.x,o.y+b,f===3);if(o.kind==='shoe' && Math.random()<.05)bits.push({x:o.x-8+Math.random()*16,y:o.y-8+Math.random()*16,vx:0,vy:-8,g:0,t:0,life:.4,c:'#fff6c9',s:1});}}
    for(const b of s.boots){put(P.boot[floor(((b.a/(2*PI))%1+1)%1*8)%8],b.x,b.y);const y=L.H[round(b.to)];g.fillStyle='#2a1a2066';for(let i=-6;i<=6;i+=2)g.fillRect(round(b.to)+i,y-1,1,2);}
    for(const l of s.logs)put(P.log[floor(((l.a/(2*PI))%1+1)%1*8)%8],l.x,l.y-8);
    for(const z of s.z)if((z.kind==='pike' || z.kind==='leaper') && seen(z.x)){
      if(z.soon && Math.random()<.4)bits.push({x:z.x+(Math.random()-.5)*14,y:z.y-3,vx:0,vy:-24,g:-10,t:0,life:.35,c:'#e6f6f8',s:2});
      if(z.up_>0){const a=z.kind==='pike'?(z.turn<0?-PI/2:PI/2):-PI+PI*.42*(-z.turn*2)*-1;put(P.pike[round(((a/(2*PI))%1+1)%1*16)%16],z.px,z.py);}}
    if(s.t>.78)hound();hero();
    for(const z of L.zones)if(z.kind==='water' && seen(z.x0,z.x1-z.x0+90))wet(z);
    for(const z of s.z)if(z.kind==='bolt' && seen(z.x)){
      if(z.warn>0){g.fillStyle=(now*20|0)%2?'#fff6c0':'#9fc0ff';for(let i=0;i<8;i++){g.fillRect(z.x-15+i*4,z.y-1-round(hash(i,now*20|0)*10*z.warn),1,2);}g.globalAlpha=.12+.2*z.warn;g.fillRect(z.x-14,z.y-2,28,3);g.fillRect(z.x-1,Y,1,z.y-Y);g.globalAlpha=1;}
      if(z.on>0){let x=z.x;for(let y=z.y;y>Y-10;y-=9){const n=z.x+(hash(y,now*24|0)-.5)*26;line(x,y,n,y-9,5,'#9fc0ff');line(x,y,n,y-9,2,'#ffffff');x=n;}}}
    for(const c of L.covers)if(seen(c.x0,c.x1-c.x0+30)){const inn=s.h.x>c.x0-4 && s.h.x<c.x1+(c.kind==='cave'?-2:4) && s.h.y>(c.y0??-999)+20;c.a=(c.a??1)+((inn?.12:1)-(c.a??1))*.12;g.globalAlpha=c.a>.97?1:c.a;
      if(c.kind==='hedge'){for(let x=c.x0-22;x<c.x1;x+=9){const t=26+round(hash(x,2)*12);g.fillStyle='#3f6f30';g.fillRect(x-1,c.y-t,14,t);g.fillStyle='#548c3a';g.fillRect(x+2,c.y-t-3,9,6);g.fillStyle='#6fa843';g.fillRect(x+4,c.y-t-4,4,2);for(let i=0;i<5;i++){g.fillStyle=i%2?'#548c3a':'#345e2a';g.fillRect(x+hash(i,x)*10,c.y-hash(x,i)*t,4,2);}}}
      else for(let y=c.y0;y<c.y;y+=8)for(let x=c.x0;x<c.x1;x+=12){const o=(y>>3)%2*5,e=x+12>c.x1-6*hash(y,1)?0:0;g.fillStyle=['#4e4048','#463941','#574852','#3d3239'][hash(x,y)*4|0];g.fillRect(x+o-(x===c.x0?o:0),y,12+(x===c.x0?o:0)+e,8);g.fillStyle='#2f262d';g.fillRect(x+o,y+7,12,1);}
      g.globalAlpha=1;}
    g.fillStyle='#fff';for(const b of bits){g.fillStyle=b.c;g.fillRect(round(b.x),round(b.y),b.s,b.s);}
    g.restore();
    weather();
    g.save();g.translate(-X,-Y);for(const t of talk)if(t.wait<=0){bubble(t);break;}g.restore();
    if(flash>0){g.globalAlpha=min(.75,flash*.8);g.fillStyle='#eef3ff';g.fillRect(0,0,vw,vh);g.globalAlpha=1;}
    hud();
    if(iris<1 || closing>=0){const k=closing>=0?1-min(1,closing/.55):iris,r=round(k*k*hypot(vw,vh)*.62),cx=round(s.h.x-X),cy=round(s.h.y-12-Y);g.fillStyle='#0b1020';for(let y=0;y<vh;y++){const d=abs(y-cy);if(d>=r){g.fillRect(0,y,vw,1);continue;}const l=round(sqrt(r*r-d*d));g.fillRect(0,y,max(0,cx-l),1);g.fillRect(cx+l,y,max(0,vw-cx-l),1);}}
    if(paused){g.globalAlpha=.6;g.fillStyle='#0b1020';g.fillRect(0,0,vw,vh);g.globalAlpha=1;mid('PAUSED',round(vh*.42),GOLD);mid(root.classList.contains('touch')?'TAP TO CARRY ON':'ANY KEY TO CARRY ON',round(vh*.42)+14);}
  }
  let now0=0;
  function tower() {
    const {x,y,h}=L.striker;g.fillStyle=LINE;g.fillRect(x-8,y-h,17,h);g.fillStyle='#f7efdc';g.fillRect(x-7,y-h,15,h);
    for(let i=0;i*17<h-8;i++){g.fillStyle=i%2?'#d8503c':'#3f7fb0';g.fillRect(x-7,y-h+i*17,4,9);g.fillRect(x+4,y-h+i*17,4,9);}g.fillStyle=LINE;g.fillRect(x-1,y-h,3,h);
    g.fillStyle='#d8503c';const k=puck<1?1-(1-puck)**2.2:max(0,1-(s.win-1.5)*.7)**2;g.fillRect(x-4,round(y-10-(h-16)*k),9,5);
    for(let j=-7;j<=5;j++){const l=round(sqrt(max(0,64-(j<0?j*j:j*j*.4))));g.fillStyle=j>3?'#b98a2c':GOLD;g.fillRect(x-l,y-h-6+j,l*2+1,1);}g.fillStyle='#fff0a8';g.fillRect(x-4,y-h-11,3,5);
  }
  function fair() {
    const {x,y}=L.podium,C=L.crowd,up=i=>ribbon||hop>0?round(abs(sin(now*7+i*1.3))*7):0;
    put(P.podium,x,y);put(P.linda[talk[0]?.who==='linda'?1:0],x-2,y-34-(hop>0?abs(sin(hop*9))*8:0),true);
    const list=['sheep','sheep','duck','earl','sheep','gus','duck','dale','sheep'];list.forEach((k,i)=>{const u=C.x0+22+i*(C.x1-C.x0-40)/list.length;if(k==='sheep')put(P.sheep[0],u,y-15-up(i),true);else if(k==='duck')put(P.duck[0],u,y-9-up(i),true);else put(P[k][0],u,y+1-up(i),true);});
  }
  function weather() {
    if(mood==='storm' || was==='storm' && mix<1) {
      const a=mood==='storm'?mix:1-mix,w=windAt(L,s),sl=w/46;g.globalAlpha=a*.2;g.fillStyle='#0a1030';g.fillRect(0,0,vw,vh);g.globalAlpha=a*.6;g.fillStyle='#9fb8d8';
      for(let i=0;i<90;i++){const v=260+hash(i,4)*160,y=(hash(i,1)*400+now*v)%(vh+20)-10,x=((hash(i,2)*900+now*sl*90+y*sl*.35-cam.x*.6)%(vw+40)+vw+40)%(vw+40)-20;for(let k=0;k<4;k++)g.fillRect(round(x+k*sl*.6),round(y+k*2),1,2);}
      if(abs(w)>8){g.globalAlpha=a*.75;for(let i=0;i<9;i++){const x=((hash(i,6)*700+now*w*(4+i%3))%(vw+40)+vw+40)%(vw+40)-20,y=vh*(.1+.8*hash(i,7))+5*sin(now*5+i);g.fillStyle=i%2?'#8fae5a':'#b98a4a';g.fillRect(round(x),round(y),3,2);}}
      g.globalAlpha=1;
    }
    if(mood==='fair'){const a=mix,q=y=>y;for(let row=0;row<2;row++){const y0=round(vh*(tall?.2:.13)+row*16);for(let x=-(round(cam.x*(.6+row*.2))%72)-72;x<vw+72;x+=72){for(let i=0;i<72;i+=1){const y=y0+round(12*(1-((i-36)/36)**2));g.globalAlpha=a;g.fillStyle='#4a3f58';g.fillRect(x+i,y,1,1);if(i%18===9){const on=(now*2+i+row|0)%5;g.fillStyle=['#ffd98a','#ff9a7a','#9bd8ff','#c9f09a'][(i/18|0)%4];g.globalAlpha=a*.2;g.fillRect(x+i-4,y-1,9,9);g.globalAlpha=a;g.fillRect(x+i-1,y+1,3,4);}}}}g.globalAlpha=1;}
  }
  function hud() {
    if(results>0)return card();
    const x=7+inset[3],y=7+inset[0];put(P.carrot[0],x+6,y+7-(carrotPop>0?2:0));print(`×${s.carrots}`,x+15,y+2);
    for(let i=0;i<4;i++){g.save();put(had.has(i) || s.shoes.includes(i)?P.shoe[0]:P.noshoe,x+8+i*17,y+25);g.restore();}
  }
  function card() {
    const w=min(vw-20,190),h=118,x=round((vw-w)/2),y=round(max(inset[0]+8,vh*(tall?.2:.5)-(tall?0:h/2)))-round(max(0,1-results*3)*40);
    g.fillStyle=LINE;g.fillRect(x-2,y-2,w+4,h+4);g.fillStyle='#fff8e6';g.fillRect(x,y,w,h);g.fillStyle='#3d7ae0';g.fillRect(x,y,w,17);mid('BEST WOLF',y+5,'#fff8e6',null);
    const row=(i,a,b,c=LINE)=>{g.drawImage(words(a,'#7a5a52'),x+12,y+26+i*13);const q=words(b,c);g.drawImage(q,x+w-13-q.width,y+26+i*13);};
    const quick=!best?.time || s.clock<best.time;row(0,'TIME',time(s.clock));row(1,'CARROTS',`${s.carrots}/${L.carrots}`);row(2,'FELL OVER',`${s.falls}`);
    g.drawImage(words('SHOES','#7a5a52'),x+12,y+68);for(let i=0;i<4;i++)put(had.has(i) || s.shoes.includes(i)?P.shoe[0]:P.noshoe,x+w-70+i*17,y+71);
    if(best?.time)mid(quick?'YOUR FASTEST YET':`YOUR BEST IS ${time(best.time)}`,y+86,quick?'#2f8a4c':'#7a5a52',null);
    if(results>.8 && now%1<.66)mid(root.classList.contains('touch')?'TAP TO GO HOME':'JUMP TO GO HOME',y+102,'#c2452f',null);
  }

  // ── the clock ──
  function tick(t) {
    raf=requestAnimationFrame(tick);
    const dt=min(.05,max(0,(t-last)/1000));last=t;
    if(paused){draw();return;}
    now+=dt;spare+=dt;let n=0;const i=input();
    while(spare>=DT && n++<8){spare-=DT;if(closing<0){step(L,s,hands?hands(s):opening && now<1.1?{dir:0,jump:false}:i);now0=s.t;follow();show();}}
    if(spare>DT)spare=0;
    news();hear();
    if(opening && now>1.1)opening=false;
    iris=min(1,iris+dt*(iris<.12?.35:1.7));if(s.dead>0)iris=s.dead>.42?min(1,max(0,(s.dead-.42)/.24)):min(1,(.42-s.dead)/.3+.02);
    mix=min(1,mix+dt*.8);flash=max(0,flash-dt*4);cam.shake=max(0,cam.shake-dt);hop=max(0,hop-dt*.8);gusArm=max(0,gusArm-dt);carrotPop=max(0,carrotPop-dt);if(results>0)results+=dt;
    for(const b of bits){b.t+=dt;b.vy+=b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;}for(let k=bits.length;k--;)if(bits[k].t>bits[k].life)bits.splice(k,1);
    const q=talk[0];if(q){if(q.wait>0)q.wait-=dt;else {if(!q.t)snd.fx(q.who==='linda' && q.text==='WOLF!'?'baa':'talk');q.t+=dt;if(q.t>q.secs*(talk.length>1?.8:1))talk.shift();}}
    aim(dt);snd.tick(music());draw();
    if(closing>=0){closing+=dt;if(closing>.6)end();}
  }
  function aim(dt) {                                              // looks where he is going, and keeps the ground still while he jumps
    const h=s.h,want=s.win>1?0:h.dir*24+max(-34,min(34,(h.vx)*.26));cam.lead+=(want-cam.lead)*(1-Math.exp(-2.6*dt));
    const x=max(0,min(L.end-vw,h.x-vw/2+cam.lead+(s.win>=0?min(30,s.win*20):0)));cam.x+=(x-cam.x)*(1-Math.exp(-14*dt));
    if(s.dead)return;
    if(h.on!==-1)cam.ref=h.y;else if(h.y>cam.ref)cam.ref=h.y;else if(h.y<cam.ref-58)cam.ref=h.y+58;
    const y=cam.ref-vh*(tall?.5:.66)-(s.win>=0?20:0);cam.y+=(y-cam.y)*(1-Math.exp(-(h.on===-1 && h.vy>150?9:5)*dt));
  }
  let finished=false;
  function leave(){if(closing>=0)return;closing=0;snd.fx('pipe');}
  function end() {
    if(over)return;over=true;cancelAnimationFrame(raf);snd.stop();watch.disconnect();document.removeEventListener('visibilitychange',away);removeEventListener('blur',gone);
    root.remove();done({won:s.win>=0,clock:s.clock,carrots:s.carrots,total:L.carrots,shoes:[...new Set([...had,...s.shoes])],falls:s.falls});
  }
  snd.mode('pasture');snd.fx('pipe');raf=requestAnimationFrame(t=>{last=t;tick(t);});
  const promise=new Promise(r=>{done=r;});
  // For the test: somebody else's hands on it, from the beginning.
  const drive=(f,from=0)=>{hands=f;Object.assign(s,begin(L));while(s.t<from){step(L,s,hands(s));s.ev.length=0;}trail.length=0;Object.assign(dog,{x:s.h.x-20,y:s.h.y});};
  return {promise,key,leave,drive,s,L,root,cam,get paused(){return paused;},get size(){return [vw,vh,S];}};
}
