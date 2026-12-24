// A file, however bad the wifi is. A download that drops, or goes quiet for a while, is picked up from where it had got
// to and tried again until it is all here: without this one blink of the connection left the valley with no dog in it.
export async function steady(url,quiet=15) {
  let parts=[],got=0,tries=0;
  for(;;) {
    const stop=new AbortController();let idle;
    const beat=()=>{clearTimeout(idle);idle=setTimeout(()=>stop.abort(),quiet*1000);};
    try {
      beat();
      const r=await fetch(url,{signal:stop.signal,headers:got?{Range:`bytes=${got}-`}:{}});
      if(!r.ok)throw Object.assign(new Error(`${url}: ${r.status}`),{gone:r.status<500 && ![408,416,429].includes(r.status)});
      if(got && r.status!==206){parts=[];got=0;}                 // it would only send the whole thing again
      for(const reader=r.body.getReader();;) {
        const {done,value}=await reader.read();if(done)break;
        beat();parts.push(value);got+=value.length;tries=0;
      }
      const all=new Uint8Array(got);let at=0;for(const p of parts){all.set(p,at);at+=p.length;}
      return all.buffer;
    } catch(e) {
      if(e.gone)throw e;
      if(++tries>3){parts=[];got=0;}                              // not getting on from there: start clean
      console.info(`${url}: ${e.message}; again from ${got}`);
      await new Promise(go=>{const t=setTimeout(go,Math.min(12,.8*2**tries)*1000);addEventListener('online',()=>{clearTimeout(t);go();},{once:true});});
    } finally {clearTimeout(idle);}
  }
}
