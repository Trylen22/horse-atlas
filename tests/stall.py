"""stall.py port: ride toward the ford; for every frame over 25 ms, say where he was and what the GL calls in it cost."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"]);p=b.new_page(viewport=dict(width=1180,height=820));p.add_init_script("""localStorage.horseAtlasCam='chase';
     window.G={};const P=WebGL2RenderingContext.prototype;for(const k of ['linkProgram','getProgramParameter','getProgramInfoLog','getShaderParameter','getUniformLocation','getActiveUniform','texImage2D','texSubImage2D','texStorage2D','generateMipmap','bufferData','drawElementsInstanced','drawArraysInstanced','drawElements','drawArrays']){const f=P[k];P[k]=function(...a){const t=performance.now(),r=f.apply(this,a),d=performance.now()-t;(G[k]??=[0,0])[0]++;G[k][1]+=d;return r}}""")
    p.goto(f"http://127.0.0.1:{sys.argv[1]}/",timeout=60000);p.wait_for_function("Number.isFinite(window.introDone)",timeout=40000)
    p.evaluate("()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;daylight.playing=false;daylight.set(.42);placeHorse(700,-1250,0)}");p.wait_for_timeout(3000)
    for l in p.evaluate("""async()=>{const out=[];let last=performance.now();const t0=last;for(;;){for(const k in G)G[k]=[0,0];const n=await new Promise(requestAnimationFrame);const g=n-last;last=n;const s=(n-t0)/1000;
      if(g>25)out.push(`${g.toFixed(0)} ms at x=${(700+18*s).toFixed(0)}: `+Object.entries(G).filter(e=>e[1][1]>1||(/link|mip|bufferD|texS/.test(e[0])&&e[1][0])).map(([k,v])=>k+' x'+v[0]+' '+v[1].toFixed(0)+'ms').join(', '));if(s>13)break;placeHorse(700+18*s,-1250+4*s,0)}return out}"""):print(l)
    b.close()
