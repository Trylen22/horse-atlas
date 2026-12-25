// What the atlas downloads: counted as it comes in, unpacked, and fetched ahead while the game is being played.
import * as T from 'three';
const stamp=new URL(import.meta.url).search, waiting=new Map(), got=new Map();
// Each file with its size in kB once unzipped, for the progress figure.
const FILES={
  horse:[['data/bones.json',138],['data/soft.json',58],['data/soft-facts.json',267],['assets/skeleton-bones.glb',1431],['assets/occlusion.bin',35],['assets/jaw.bin',16],['assets/soft.bin',4099],['assets/skull.bin',3525],['assets/skull.jpg',205]],
  cow:[['data/cow-bones.json',5],['data/cow-soft.json',15],['data/cow-soft-facts.json',70],['assets/cow-bones.glb',2759],['assets/cow-soft.bin',811]],
};
async function read(url,quiet) {
  const r=await fetch(url+stamp,quiet?{priority:'low'}:undefined); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (!r.body?.getReader) return r.arrayBuffer();
  const reader=r.body.getReader(), bits=[]; let n=0;
  for (;;) { const {done,value}=await reader.read(); if (done) break; bits.push(value); n+=value.length; got.set(url,n); }
  const all=new Uint8Array(n); let at=0; for (const b of bits) { all.set(b,at); at+=b.length; } return all.buffer;
}
function start(url,quiet) {
  if (!waiting.has(url)) { const p=read(url,quiet); waiting.set(url,p); p.catch(()=>{ waiting.delete(url); got.delete(url); }); }
  return waiting.get(url);
}
// A file is handed over once: the atlas keeps what it makes of it, not the bytes.
export async function bytes(url) { const b=await start(url); waiting.delete(url); return b; }
export const json=async url=>JSON.parse(new TextDecoder().decode(await bytes(url)));
export const percent=kind=>{ let have=0,all=0; for (const [url,kb] of FILES[kind]) { all+=kb; have+=Math.min(kb,(got.get(url)||0)/1000); } return Math.min(99,Math.floor(100*have/all)); };
export function forget(kind) { for (const [url] of FILES[kind]) got.delete(url); }
export async function ahead(kind) {      // one file at a time, and never on a connection that asks to be spared
  const net=navigator.connection; if (net?.saveData || /2g/.test(net?.effectiveType||'')) return;
  for (const [url] of FILES[kind]) try { await start(url,true); } catch { return; }
}

// tools/soft/pack.py: whole numbers as three runs of bytes, each number a difference from the last.
function numbers(b,at,n) {
  const a=new Uint8Array(b,at,3*n), out=new Int32Array(n);
  for (let i=0;i<n;i++) { const z=a[i]|a[n+i]<<8|a[2*n+i]<<16; out[i]=z>>>1^-(z&1); }
  return out;
}
export function points(buffer,set) {
  const n=set.count, d=numbers(buffer,0,3*n), xyz=new Int16Array(3*n);
  for (const p of set.parts) for (const [nu,nr,at] of [[p.nu,p.nr,p.at],...(p.more||[])]) for (let c=0;c<3;c++)
    for (let i=0;i<nu;i++) for (let j=0,sum=0;j<nr;j++) { const k=at+i*nr+j; sum+=d[c*n+k]; xyz[k*3+c]=sum+(i?xyz[(k-nr)*3+c]:0); }
  return {xyz,tendon:new Uint8Array(buffer,9*n,n)};
}
export async function photoSkull() {
  const [b,jpg]=await Promise.all([bytes('assets/skull.bin'),bytes('assets/skull.jpg')]), [n,faces]=new Uint32Array(b,0,2), [x,y,z,size,uvs]=new Float32Array(b,8,6), lo=[x,y,z];
  let at=32; const run=(count,k,out,make)=>{ const d=numbers(b,at,count*k); at+=3*count*k; for (let c=0;c<k;c++) for (let i=0,sum=0;i<count;i++) { sum+=d[c*count+i]; out[i*k+c]=make(sum,c); } return out; };
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(run(n,3,new Float32Array(3*n),(v,c)=>lo[c]+v*size),3));
  g.setAttribute('normal',new T.BufferAttribute(run(n,3,new Float32Array(3*n),v=>v/127),3));
  g.setAttribute('uv',new T.BufferAttribute(run(n,2,new Float32Array(2*n),v=>v*uvs),2));
  g.setIndex(new T.BufferAttribute(run(faces,1,new Uint32Array(faces),v=>v),1));
  const url=URL.createObjectURL(new Blob([jpg],{type:'image/jpeg'})), map=await new T.TextureLoader().loadAsync(url); URL.revokeObjectURL(url);
  map.flipY=false; map.colorSpace=T.SRGBColorSpace; map.wrapS=map.wrapT=T.RepeatWrapping;
  return {geometry:g,map};
}
