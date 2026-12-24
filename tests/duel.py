"""duel.py spot,spot t name=port ... : every build open in one browser, taking turns; ms of card time per drawn view, flat out."""
import sys,statistics as st
from playwright.sync_api import sync_playwright
SP=dict(willow=(936,-1200,2.4),pier=(-96,-1024,1.57),bankl=(-88,-1012,1.2),wood=(-866,-1840,1.2),forest=(-700,-1700,1.8),wood2=(-640,-1740,.4),meadow=(-840,-1200,1),crab=(474,-2323,1.57),farm=(3,-60,1.57),creek=(905,-1205,.4),look=(-1040,-2370,1.2),hollow=(480,-2290,1.57),mill=(8,-600,-1.57),lake=(-60,-960,1.9))
spots=sys.argv[1].split(',');t=float(sys.argv[2]);builds=[a.split('=') for a in sys.argv[3:]]
RUN="""async()=>{const r=horse.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');r.setPixelRatio(1.5);horse.look.render(horse.scene,horse.camera);
 await new Promise(requestAnimationFrame);r.setPixelRatio(1.5);const Q=[];for(let i=0;i<30;i++){const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);horse.look.render(horse.scene,horse.camera);gl.endQuery(ext.TIME_ELAPSED_EXT);Q.push(q)}
 gl.flush();const T=[];for(const q of Q){while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await new Promise(f=>setTimeout(f,1));T.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}
 window.BUF=gl.drawingBufferWidth+'x'+gl.drawingBufferHeight;return T.slice(10).sort((a,b)=>a-b)[10]}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"]);c=b.new_context(viewport=dict(width=1180,height=820),device_scale_factor=2);c.add_init_script("localStorage.horseAtlasCam='chase';localStorage.horseAtlasRidden='1'")
    P={}
    for n,port in builds:
        p=c.new_page();p.goto(f"http://127.0.0.1:{port}/",timeout=25000);p.wait_for_function("Number.isFinite(window.introDone)",timeout=30000);p.evaluate("()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;daylight.playing=false}");P[n]=p
    for s in spots:
        for p in P.values():p.bring_to_front();p.evaluate("([x,z,y,t])=>{daylight.set(t);placeHorse(x,z,y)}",[*SP[s],t]);p.wait_for_timeout(2300)
        R={n:[] for n in P}
        for k in range(5):
            for n,p in P.items():p.bring_to_front();R[n].append(p.evaluate(RUN))
        print(f'{s:7}','  '.join(f'{n} {st.median(v):.2f} ({min(v):.2f}-{max(v):.2f})' for n,v in R.items()),flush=True)
    print({n:p.evaluate('BUF') for n,p in P.items()});b.close()
