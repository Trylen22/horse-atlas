// The album: the first time something out of the ordinary happens to him, the game keeps a picture of it. It is the
// frame the player was looking at, taken off the canvas just after it was drawn, so every album is different; where he
// may be looking the other way, the picture is framed for him, with the horse in front of whatever it was. The
// print drops into the corner of the screen and develops; the journal's third page holds them all, and an empty
// frame with a hint for each one still to come.
// Pictures are kept in localStorage under KEY, apart from the save: about 40 kB each. A new story clears them (story.js).
import * as T from 'three';
import {story2,ALBUM as KEY} from './story.js';
import {ground} from './valley.js';
import {BOW_AT} from './weather.js';
import {MEETING} from './wonders.js';
import {yule} from './yule.js';

const W=480,H=360,{hypot,cos,sin,atan2,max,min}=Math,seen=story2.moments;
const kept0=()=>{try{return localStorage.getItem(KEY)??'';}catch{return '';}};
const closest=(g,site)=>[...g.sites.get(site)?.stock?.all??[]].sort((a,b)=>hypot(a.x-g.s.x,a.z-g.s.z)-hypot(b.x-g.s.x,b.z-g.s.z))[0];

// id, name, what is written under the picture, the hint while the frame is empty, how often it has happened, and how
// long after that the picture is best.
export const ITEMS=[
  ['race','Beat the train','He would like it known that he did.','Run beside the train. The driver is a betting man.',()=>seen.race,.7],
  ['train','Took the train','He had no ticket. Nobody asked him for one.','It stops at the Siding and the boathouse.',g=>seen.trainRide || g.rail?.riding,7],
  ['car','Drove a car','He has no licence. He can’t see over the wheel either.','There’s something under a sheet, near the sheep.',g=>g.car?.driving,5],
  ['boat','Towed a boat','The dog was captain.','Something is adrift on the lake. Swim out.',()=>seen.boat,5],
  ['swim','Went for a swim','He went in as a horse and came out as a wet one.','Walk into the lake and keep walking.',g=>g.s.swim>.8,3],
  ['duck','Carried a duck','She didn’t pay.','Somebody small wants a lift across the water.',()=>seen.duck,1.2],
  ['slept','Slept outside','The dog took first watch. He was asleep before the horse was.','Stand still somewhere quiet, after dark.',g=>g.bed?.asleep || seen.slept,0],
  ['star','Saw a star fall','It belongs to the dog. He saw it first.','Stay out late, and keep the dog close.',()=>seen.star,1.9],
  ['rainbow','Found a rainbow','He walked at it for some time. It kept its distance.','Wait for the rain to stop, early or late in the day.',()=>BOW_AT.up>.6,0,()=>({x:BOW_AT[0],z:BOW_AT[1]})],
  ['balloon','Met a man in a balloon','It wasn’t Ohio.','Somebody is lost, a long way up.',()=>seen.balloon,2.5],
  ['aloft','Went up in a balloon','Still not Ohio.','The man in the balloon has landed by the lake.',()=>seen.aloft,11],
  ['gary','Saw Gary','He didn’t see Gary.','Somebody big lives in the old pines. Stay on the road.',()=>seen.gary,3.4],
  ['gnome','Turned his back on the gnome','He has a passenger now.','There’s a little man by the road in the pines.',()=>seen.gnome>=4,1.5],
  ['goat','Paid the goat','It isn’t her road. Nobody has told her.','The high road by Granite Ridge isn’t free.',()=>seen.toll1,3],
  ['bowl','Went bowling','With his whole body.','Milk cans, on the way to the Upper Meadow. Run at them.',g=>g.fun.wild.bowl.mode==='rolling' || seen.bowl,.35],
  ['pipe','Came back up the pipe','He won’t say what was down there.','It’s green, and it’s behind Orchard Hill.',()=>seen.pipe?.won,3.2],
  ['phone','Took a call','It was about Walt’s car.','A phone is ringing in the fields, near the creek.',()=>seen.phone1,3],
  ['crows','Broke up a meeting','They were just getting to the scarecrow.','The crows have a stump. They think it’s private.',()=>seen.crows,.8,null,()=>({x:MEETING[0],z:MEETING[1]})],
  ['hat','Was given a hat','The scarecrow says it suits him.','The scarecrow wants a word.',()=>seen.hat,7,null,g=>g.fun.props.crow],
  ['privy','Found it occupied','Still occupied.','Somebody has been in the outhouse a long time.',()=>seen.privy,.8,null,g=>g.fun.props.privy],
  ['cows','Met the cows','They know something, and they aren’t telling him.','There are cows by the windpump.',()=>seen.cows,1,null,g=>closest(g,'pump')],
  ['sheep','Met Linda','She thought he was a wolf. The dog was very pleased.','Go and see the sheep. One of them shouts.',()=>seen.sheep,1,null,g=>closest(g,'fold')],
  ['bones','Unveiled a statue','The dog dug it all up himself. It’s of him.','The dog has buried things all over the valley.',()=>seen.bonesShown,2.5],
  ['echo','Was answered by the hills','He called once and got four back.','Go up to Granite Ridge and make some noise.',()=>seen.echo,.4],
  // Only in its season, or if he was there for it: nobody can be asked to find it in July.
  ...(yule() || kept0().includes('"xmas"')?[['xmas','Christmas','He got antlers. The dog got a hat. Nobody got what they asked for.','There are parcels under the tree by the barn.',()=>seen.antlers && seen.yule,.9]]:[]),
  ['mud','Got in the mud','It was a very good roll. The dog was standing in the wrong place.','There’s a wallow by the mill. Lie down in it.',()=>seen.mud,.9],
  ['ball','Beat the dog at soccer','The dog says the ball was flat.','There’s a ball in the home field. The dog will go in goal.',()=>seen.cup,.7],
  ['bloom','Ate a flower','He’d have another.','Let him stand in the long grass a while.',g=>g.eats?.held || seen.bloom,1.2],
  ['fell','Fell over','The dog says nobody saw.','This one will happen by itself.',g=>g.s.crash,1.1],
].map(([id,name,line,hint,count,wait,at,with_])=>({id,name,line,hint,count,wait,at,with_}));

let kept={};
try{const was=JSON.parse(localStorage.getItem(KEY));if(was && typeof was==='object')kept=was;}catch{}
const write=()=>{try{localStorage.setItem(KEY,JSON.stringify(kept));return true;}catch{return false;}};
const save=id=>{if(!write()){delete kept[id].src;write();}};                                  // no room: the entry without its picture
export const fresh=()=>ITEMS.some(o=>kept[o.id]?.fresh),have=()=>ITEMS.filter(o=>kept[o.id]).length;
const hour=t=>{const m=Math.round(t*1440)%1440,h=m/60|0;return `${h%12||12}.${String(m%60).padStart(2,'0')} in the ${h<12?h<4?'night':'morning':h<18?'afternoon':h<21?'evening':'night'}`.replace('in the night','at night');};

function print(o,big=false) {
  const k=kept[o.id],f=document.createElement('figure'),box=document.createElement('div'),cap=document.createElement('figcaption');
  f.className='print'+(k?'':' empty')+(k?.fresh?' new':'');
  if(k?.src){const i=new Image(W,H);i.src=k.src;i.alt=o.name;box.append(i);}else box.textContent=k?'Nobody had a camera.':o.hint;
  cap.textContent=k?o.name:'';f.append(box);if(k)f.append(cap);
  if(big && k){const p=document.createElement('p');p.textContent=o.line;f.append(p);if(k.t!=null){const w=document.createElement('small');w.textContent=hour(k.t);f.append(w);}}
  return f;
}
// The journal's page of them: the latest first, then the empty frames.
export function pages(show) {
  const out=[],n=have(),head=document.createElement('p');head.className='tally';
  head.textContent=n===ITEMS.length?'That’s all of them. The dog is in most of them.':n?`${n} of ${ITEMS.length}`:'Nothing yet. It fills itself.';out.push(head);
  const grid=document.createElement('div');grid.className='prints';
  const done=ITEMS.filter(o=>kept[o.id]).sort((a,b)=>(kept[b.id].n??0)-(kept[a.id].n??0));
  for(const o of done){const b=document.createElement('button');b.dataset.print=o.id;b.setAttribute('aria-label',o.name);b.append(print(o));b.onclick=()=>show(o.id);grid.append(b);}
  for(const o of ITEMS)if(!kept[o.id])grid.append(print(o));
  out.push(grid);
  let was=false;for(const o of done)if(kept[o.id].fresh){delete kept[o.id].fresh;was=true;}if(was)write();
  return out;
}
export const page=id=>{const o=ITEMS.find(o=>o.id===id);return {title:o.name,node:print(o,true)};};

// game: what the counts read from. quiet(): something else has the screen, so the print waits.
export function album({canvas,camera,game,daylight,sound,quiet,talking,filming,woods,draw,open}) {
  const due=[],show=[],card=document.createElement('button');
  card.id='snap';card.type='button';card.hidden=true;canvas.after(card);
  let tick=0,up=0,asked=null;const times=o=>{const c=o.count(game);return typeof c==='number'?c:c?1:0;};       // a count, or whether it is so
  card.onclick=()=>{const id=asked;put();open(id);};
  const put=()=>{up=0;card.classList.remove('on');setTimeout(()=>{if(!up)card.hidden=true;},500);};
  // What this save had already done before there was an album, or while the picture could not be taken.
  let n=Math.max(0,...Object.values(kept).map(k=>k.n??0));
  for(const o of ITEMS){let c=0;try{c=times(o);}catch{}o.was=c;if(c && !kept[o.id]){kept[o.id]={n:0};}}
  const facing=p=>{const e=camera.matrixWorld.elements,x=p.x-camera.position.x,z=p.z-camera.position.z;return (x*-e[8]+z*-e[10])/(hypot(x,z)*hypot(e[8],e[10])||1)>.9;};
  // Framed for him: from behind his shoulder, on whichever side is clear, with the other one beyond him.
  const eye=new T.Vector3(),turn=new T.Quaternion(),look=new T.Vector3();
  function framed(o) {
    const s=game.s,p=o.with_?.(game),d=p?hypot(p.x-s.x,p.z-s.z):0;if(!p || d<1.5 || d>40)return take(o);
    const a=atan2(p.z-s.z,p.x-s.x),far=5.6,at=k=>{const b=a+Math.PI+k;return [s.x+far*cos(b),s.z+far*sin(b)];};
    let best=null,least=1e9;
    for(const k of [.62,-.62,.85,-.85,.4,-.4,1.15,-1.15]) {
      const [x,z]=at(k);let n=Math.abs(k)*.3;
      for(let q=0;q<1;q+=.12)if(woods?.blocked(x+(s.x-x)*q,z+(s.z-z)*q))n+=1;
      for(let q=.1;q<.95;q+=.1)if(woods?.blocked(x+(p.x-x)*q,z+(p.z-z)*q))n+=.6;
      if(n<least){least=n;best=[x,z];}
    }
    const [x,z]=best,near=min(d,9)/d*.5,fov=camera.fov,y=ground(s.x,s.z);eye.copy(camera.position);turn.copy(camera.quaternion);
    camera.position.set(x,max(ground(x,z)+1.5,y+1.9),z);look.set(s.x+(p.x-s.x)*near,y*.5+ground(p.x,p.z)*.5+1.15,s.z+(p.z-s.z)*near);camera.lookAt(look);
    camera.fov=camera.aspect<W/H?50/camera.aspect:46;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    try{draw();take(o);}
    finally{camera.position.copy(eye);camera.quaternion.copy(turn);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();draw();}
  }
  function take(o) {
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const w=canvas.width,h=canvas.height,k=Math.min(w/W,h/H)*(w/h<1?1:.86),g=c.getContext('2d');       // a little closer than he was seen
    g.drawImage(canvas,(w-W*k)/2,(h-H*k)*(w/h<1?.5:.56),W*k,H*k,0,0,W,H);
    const entry=kept[o.id]={n:++n,t:+daylight.t.toFixed(4),fresh:1};
    c.toBlob(b=>{
      if(!b)return save(o.id);
      const r=new FileReader();r.onload=()=>{if(kept[o.id]!==entry)return;entry.src=r.result;save(o.id);show.push(o);};r.readAsDataURL(b);
    },'image/jpeg',.74);
  }
  // Called straight after the frame is drawn, while the canvas still has it.
  function frame(dt) {
    if((tick-=dt)<0) {
      tick=.2;
      for(const o of ITEMS) {
        if(kept[o.id]?.src)continue;
        const c=times(o);
        if(c>o.was && !due.some(d=>d.o===o))due.push({o,t:o.wait});
        o.was=c;
      }
      if(show.length && !up && !quiet() && !talking()) {
        const o=show.shift();asked=o.id;card.replaceChildren(print(o));card.setAttribute('aria-label',`New in the album: ${o.name}`);card.hidden=false;void card.offsetWidth;card.classList.add('on');up=5.5;sound('paper',.05);
      }
    }
    if(up && (quiet() || (up-=dt)<=0))put();
    for(let i=due.length-1;i>=0;i--) {
      const d=due[i];if((d.t-=dt)>0)continue;
      if(d.o.at && !facing(d.o.at())){if(!d.o.count(game)){due.splice(i,1);d.o.was=0;}continue;}          // he has to be looking at it
      due.splice(i,1);if(d.o.with_ && !filming())framed(d.o);else take(d.o);return;                                                              // one a frame
    }
  }
  return {frame,game,ITEMS,get kept(){return kept;},get showing(){return up>0;},get due(){return due.map(d=>d.o.id);}};
}
