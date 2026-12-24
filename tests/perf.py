"""What a frame costs, place by place: python3 tests/perf.py [port=8445] [size=1180x820@2] [slow=1] [profile] [parts]
He rides at a canter for two seconds in each place at full quality. cpu: our script per frame (ms, median and worst twentieth);
gpu: the card's own timer (ms), all passes of a frame together; draws and triangles count every pass (shadows and the reflection too).
slow=N slows the processor N times. profile: the costliest functions. parts: what one frame draws, by pass and object."""
import sys
from collections import Counter
from playwright.sync_api import sync_playwright
arg=lambda k,d:next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d)
wh,dpr=arg('size','1180x820@2').split('@');W,H=map(int,wh.split('x'))
SPOTS=dict(wood=(-866,-1840,1.2),crab=(474,-2323,1.57),shore=(-20,-985,1.75),farm=(3,-60,1.57),mill=(8,-640,-1.57),orchard=(700,-430,.6),meadow=(-840,-1200,1),forest=(-700,-1700,1.8),lake=(-60,-960,1.9),falls=(505,-1960,1.6),hollow=(480,-2290,1.57))
only=arg('at','');SPOTS={k:v for k,v in SPOTS.items() if not only or k in only.split(',')}
SETUP="""()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;const q=document.getElementById('autoQ');if(q?.classList.contains('on'))q.click();
 window.S=horse.PLAYER.animal.state;const r=horse.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');window.M={cpu:[],gpu:[],n:[],gap:[]};window.HASGPU=!!ext;
 r.info.autoReset=false;let depth=0,open=[],F=0,sumF=-1,sumMs=0;const draw=r.render.bind(r);
 r.render=(...a)=>{if(depth)return draw(...a);depth++;let q=null;if(ext&&open.length<60){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q)}draw(...a);if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);open.push([q,F])}depth--;};
 const raf=window.requestAnimationFrame.bind(window);let lastT=0;window.requestAnimationFrame=f=>raf(t=>{if(f.name!=='frame')return f(t);r.info.reset();F++;const t0=performance.now();f(t);M.cpu.push(performance.now()-t0);M.gap.push(t-lastT);lastT=t;M.n.push([r.info.render.calls,r.info.render.triangles]);
   while(open.length&&gl.getQueryParameter(open[0][0],gl.QUERY_RESULT_AVAILABLE)){const [q,k]=open.shift();if(k!==sumF){if(sumF>=0)M.gpu.push(sumMs);sumF=k;sumMs=0}sumMs+=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q)}});
 window.sum=()=>{const s=a=>[...a].sort((x,y)=>x-y),q=(a,p)=>a.length?+s(a)[Math.floor(p*(a.length-1))].toFixed(1):null;return {cpu:q(M.cpu,.5),cpu95:q(M.cpu,.95),gpu:q(M.gpu,.5),gpu95:q(M.gpu,.95),gap95:q(M.gap,.95),draws:q(M.n.map(n=>n[0]),.5),tris:Math.round(q(M.n.map(n=>n[1]),.5)/1000)}};
 window.zero=()=>{for(const k in M)M[k].length=0}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"]);c=b.new_context(viewport=dict(width=W,height=H),device_scale_factor=float(dpr));c.add_init_script("localStorage.horseAtlasCam='chase';localStorage.horseAtlasRidden='1'")
    p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f"http://127.0.0.1:{arg('port','8445')}/");p.wait_for_function("Number.isFinite(window.introDone)",timeout=60000);p.wait_for_selector('#loader',state='hidden');p.evaluate(SETUP)
    if arg('mount',''):p.evaluate("k=>stall.wear(k)",arg('mount',''));p.wait_for_function('stall.suit?.on');p.wait_for_timeout(500)
    cdp=c.new_cdp_session(p)
    if arg('slow','1')!='1':cdp.send('Emulation.setCPUThrottlingRate',dict(rate=float(arg('slow','1'))))
    if 'profile' in sys.argv:cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',dict(interval=500))
    tot=Counter();N=0
    for k,(x,z,yaw) in SPOTS.items():
        p.evaluate("([x,z,y,t])=>{daylight.playing=false;daylight.set(t);placeHorse(x,z,y);horse.setGait?.(0)}",[x,z,yaw,float(arg('t','.42'))]);p.wait_for_timeout(1500)
        p.keyboard.press('4');p.wait_for_timeout(700)
        if 'parts' in sys.argv:
            rows=p.evaluate("""async()=>{const r=horse.renderer,was=r.renderBufferDirect,T={};
              const label=o=>{let q=o,names=[];while(q&&q.type!=='Scene'){if(q.name)names.unshift(q.name);q=q.parent}let top=o;while(top.parent&&top.parent.type!=='Scene')top=top.parent;
                return (names.join('/')||'?')+' #'+(top.parent?top.parent.children.indexOf(top):-1)+(o.isInstancedMesh?' instanced':'')+' '+(o.material?.type||'').replace('Mesh','').replace('Material','')};
              r.renderBufferDirect=function(cam,sc,g,m,o,grp){const n=(g.drawRange.count<Infinity?Math.min(g.drawRange.count,(g.index||g.attributes.position).count):(grp?.count??(g.index||g.attributes.position).count))/3*(o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?g.instanceCount:1);
                const pass=cam.isOrthographicCamera?'shadow':r.getRenderTarget()?'mirror':'view',k=pass+' | '+label(o);(T[k]??=[0,0])[0]++;T[k][1]+=n;return was.apply(this,arguments)};
              await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);for(const k in T)T[k]=[0,0];await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);r.renderBufferDirect=was;
              return Object.entries(T).filter(e=>e[1][0]).map(([k,v])=>[k,v[0]/2,Math.round(v[1]/2000)])}""")
            by=Counter();dr=Counter()
            for n,d,t in rows:by[n.split(' ')[0]]+=t;dr[n.split(' ')[0]]+=d
            print('==',k,{q:f'{by[q]}k in {dr[q]:.0f}' for q in by})
            for n,d,t in sorted(rows,key=lambda r:-r[2])[:14]:print(f'   {t:5}k  {d:4.0f} draws  {n}')
            p.keyboard.press('1');continue
        if 'profile' in sys.argv:cdp.send('Profiler.start')
        p.evaluate("zero()");p.wait_for_timeout(2000);r=p.evaluate("sum()");n=p.evaluate("M.cpu.length")
        if 'profile' in sys.argv:
            pr=cdp.send('Profiler.stop')['profile'];by={q['id']:q for q in pr['nodes']};N+=n
            for i,d in zip(pr['samples'],pr['timeDeltas']):
                f=by[i]['callFrame'];tot[(f['functionName'] or '(anon)',f['url'].split('/')[-1].split('?')[0],f['lineNumber']+1)]+=d/1000
        print(f"{k:8} cpu {r['cpu']:5} (95% {r['cpu95']})  gpu {r['gpu']} (95% {r['gpu95']})  draws {r['draws']:.0f}  tris {r['tris']}k  frames {n}  gap95 {r['gap95']}",flush=True);p.keyboard.press('1')
    if N:
        print('ms a frame, by function:')
        for (f,u,l),ms in tot.most_common(45):
            if f not in('(idle)','(program)'):print(f'  {ms/N:6.3f}  {f}  {u}:{l}')
    print('gpu timer',p.evaluate('HASGPU'),'errors',errors[:3]);b.close()
