// The flat level by itself (flat.js), without a page: node tests/flat.mjs [run|weak|gaps|secrets] (all four if none is named)
// run: looks for a way from the pipe to the fair and writes it to tests/flat-run.txt, which tests/pipe.py plays in the game.
// weak: does it again with a horse who jumps 6% less hard, runs 8% slower, and gets none of the help at ledges.
// gaps: how long he has to press jump at each plain gap, at a full run, whatever the wind is doing.
// secrets: gets to each of the four horseshoes and back to a post.
import fs from 'fs';import os from 'os';import path from 'path';import {fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)),tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'flat-')),'flat.mjs');
fs.copyFileSync(path.join(here,'../flat.js'),tmp);const f=await import(tmp);fs.rmSync(path.dirname(tmp),{recursive:true});
const L=f.layout(),want=process.argv.slice(2),does=k=>!want.length || want.includes(k),usual={...f.TUNE},N=12;let bad=0;
const clone=s=>({...s,h:{...s.h},m:s.m.map(m=>({...m})),z:s.z.map(m=>({...m})),got:s.got.slice(),shoes:s.shoes.slice(),logs:s.logs.map(m=>({...m})),boots:s.boots.map(m=>({...m})),ev:[]});
const MOVES=[[1,0],[1,1],[0,0],[-1,0],[0,1],[-1,1]];
// Many tries side by side, a tenth of a second at a time; the ones that are furthest on, and different from each other, go on.
function search(first,score,won,{wide=130,secs=140,patience=16}={}) {
  let beam=[{s:first,sup:first.h.y,path:null}],best=-Infinity,stuck=0;
  for(let n=0;n<secs*10;n++) {
    const next=new Map();
    for(const b of beam)for(const [dir,j] of MOVES) {
      const s=clone(b.s);for(let i=0;i<N && !s.dead;i++)f.step(L,s,{dir,jump:!!j});if(s.dead)continue;
      const h=s.h,key=[h.x>>3,h.y>>3,h.on,h.vx/40|0,h.vy/60|0,h.was].join();if(next.has(key))continue;
      const node={s,sup:h.on===-1?b.sup:h.y,path:[dir,j,b.path]};node.score=score(node);next.set(key,node);
    }
    const all=[...next.values()].sort((a,b)=>b.score-a.score),win=all.find(b=>won(b.s));
    if(win){const p=[];for(let q=win.path;q;q=q[2])p.push([q[0],q[1]]);return {s:win.s,path:p.reverse()};}
    if(!all.length)return {best};
    const cell=new Map();for(const b of all){const k=(b.s.h.x/20|0)+','+(b.s.h.y/24|0)+','+(b.sup/30|0);(cell.get(k) ?? cell.set(k,[]).get(k)).push(b);}
    beam=[];for(let i=0,any=true;beam.length<wide && any;i++){any=false;for(const c of [...cell.values()].slice(0,44))if(c[i]){beam.push(c[i]);any=true;}}
    if(all[0].score>best+2){best=all[0].score;stuck=0;}else if(++stuck>patience*10)return {best};
  }
  return {best};
}
// Along, except at the tower, where the way on is up.
const tower=L.movers.filter(m=>m.kind==='stone'),T0=Math.min(...tower.map(m=>m.x))-70,T1=Math.max(...tower.map(m=>m.x))+40;
const on=b=>{const {x}=b.s.h;return x>T0 && x<T1?T0+(88-b.sup)*.9+x*1e-4:x;};
const tell=(name,ok,text)=>{console.log(name.padEnd(9),ok?'ok ':'BAD',text);if(!ok)bad++;};
if(does('run')) {
  const r=search(f.begin(L),on,s=>s.win>=0);
  if(r.path){let out='',i=0;while(i<r.path.length){let k=i;while(k<r.path.length && r.path[k].join()===r.path[i].join())k++;out+=(out?' ':'')+(k-i)+'lsr'[r.path[i][0]+1]+(r.path[i][1]?'j':'');i=k;}fs.writeFileSync(path.join(here,'flat-run.txt'),out+'\n');}
  tell('run',!!r.path,r.path?`home in ${r.s.clock.toFixed(1)} s with ${r.s.carrots} of ${L.carrots} carrots`:`stopped at ${r.best}`);
}
if(does('weak')) {
  Object.assign(f.TUNE,{jump:usual.jump*.94,run:usual.run*.92,coyote:.009,buffer:.009,step:2});
  const r=search(f.begin(L),on,s=>s.win>=0);Object.assign(f.TUNE,usual);
  tell('weak',!!r.path,r.path?`${r.s.clock.toFixed(1)} s`:`stopped at ${r.best}`);
}
if(does('gaps'))for(const z of L.zones) {
  if(z.kind==='bramble' || L.movers.some(m=>m.x>z.x0 && m.x<z.x1 && m.kind!=='branch') || Math.abs(z.x0-L.lip)<4 || L.wheel.x>z.x0 && L.wheel.x<z.x1)continue;
  let room=20;while(room<100 && Math.abs(L.H[z.x0-room-6]-L.H[z.x0-1])<1)room++;
  let least=1e9;
  for(let wind=0;wind<8;wind++) {
    let good=0;
    for(let k=0;k<120;k++) {                                     // press at 0, 1/120, 2/120 s ... before he would run off the edge
      const s=f.begin(L);s.t=wind*.53;s.z=[];const x=z.x0-room;Object.assign(s.h,{x,y:L.H[x],on:-2,vx:usual.run*.8,vy:0});s.logs.length=0;s.nextLog=99;
      const edge=(z.x0+8-x)/usual.run,when=edge+.24-k/120;let t=0,ok=false;if(when<0)break;
      for(;t<4;t+=f.DT){f.step(L,s,{dir:1,jump:t>=when && t<when+.42});s.nextLog=99;s.logs.length=0;if(s.dead)break;if(s.h.x>z.x1+2 && s.h.on!==-1){ok=true;break;}}
      if(ok)good++;
    }
    least=Math.min(least,good/120);
  }
  tell('gap',least>=.12,`${z.kind} at ${z.x0}, ${((z.x1-z.x0)/f.T).toFixed(1)} tiles: ${Math.round(least*1000)} ms to press jump in`);
}
if(does('secrets'))for(const o of L.items.filter(i=>i.kind==='shoe').sort((a,b)=>a.n-b.n)) {
  const s=f.begin(L),post=L.posts.reduce((a,p,i)=>p.x<o.x+40 && (a<0 || p.x>L.posts[a].x)?i:a,-1),i=L.items.indexOf(o);
  if(o.n===2){const m=L.movers.find(m=>m.kind==='shelf');Object.assign(s.h,{x:m.x-m.w/2+20,y:m.y,vx:0,vy:0,on:L.movers.indexOf(m)});}
  else if(post>=0){s.post=post;Object.assign(s.h,{x:L.posts[post].x,y:L.posts[post].y,vx:0,vy:0,on:-2});}
  const near=b=>{const h=b.s.h;return o.n===1 || o.n===3?-Math.abs(b.sup-o.y)*2-Math.abs(h.x-o.x)*.2:o.n===2 && h.y<o.y-30?h.x-1e4:-Math.abs(h.x-o.x);};
  const r=search(s,near,q=>q.got[i],{secs:60,wide:120});tell('shoe '+o.n,!!r.path,r.path?`found in ${(r.path.length/10).toFixed(1)} s`:`stopped at ${r.best}`);
}
process.exit(bad?1:0);
