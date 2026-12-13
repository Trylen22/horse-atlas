"""Run from this worktree with the existing server. No other server or build needed.

python3 tests/bigworld.py [smoke] [ride] [benchmark] [photos] [map]
"""
from pathlib import Path
import json
import sys
from playwright.sync_api import sync_playwright

OUT = Path('docs/bigworld')
URL = 'http://127.0.0.1:8445/'
modes = set(sys.argv[1:]) or {'smoke', 'ride', 'benchmark', 'photos', 'map'}


def ready():
    p.wait_for_function('Number.isFinite(window.introDone)', timeout=90000)
    p.wait_for_selector('#loader', state='hidden')
    gpu = p.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu
    p.evaluate("""()=>{
      window.relocate=(x,z,yaw=1.57079632679)=>{
        const {state:s,legs}=horse;
        Object.assign(s,{x,z,yaw,headF:yaw,fieldCap:Infinity});
        for(const l of legs) for(const a of [l.lock,l.gNow,l.p0]) {
          a.copy(l.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw);
          a.x+=x;a.z+=z;
        }
      };
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
    }""")


def place(x,z,yaw=1.57079632679,view=(6,4,10,1.4),tod=.38):
    p.evaluate("""async ([x,z,yaw,view,tod])=>{
        daylight.playing=false;daylight.set(tod);
        const {camera,controls}=horse;
        relocate(x,z,yaw);
        await frames(3);
        const [u,v,w,h,tx=0,tz=0]=view;
        const a=horse.PLAYER.animal.group.position;
        controls.target.set(a.x+tx,a.y+h,a.z+tz);camera.position.set(a.x+u,a.y+v,a.z+w);
        controls.update();
        await frames(58);
    }""",[x,z,yaw,view,tod])


def smoke():
    assert 'map=' not in p.url and not p.locator('[data-map=explore]').count()
    issues = p.evaluate("""()=>{
      const r=horse.region, bad=[];
      for(const [i,path] of r.trails.entries())for(let j=1;j<path.length;j++){
        const [u,v]=path[j-1],[a,b]=path[j],n=Math.ceil(Math.hypot(u-a,v-b));
        for(let k=0;k<n;k++){
          const x=u+(a-u)*k/n,z=v+(b-v)*k/n;
          if(!r.walkable(x,z))bad.push([i,x,z]);
        }
      }
      for(let z=-2035;z>=-2198;z--)if(!r.walkable(r.passage(z),z))bad.push(['pass',z]);
      return bad;
    }""")
    assert not issues, issues[:8]
    for x,z,yaw,target in [(3.25,-28,1.570796,'s.z < -46'),
                            (0,-541,1.570796,'s.z < -576'),
                            (906,-1210,0,'s.x > 932')]:
        place(x,z,yaw)
        p.keyboard.press('5')
        p.wait_for_function('()=>{const s=horse.state;return '+target+'}',timeout=16000)
        assert p.evaluate('!horse.state.crash')
        p.keyboard.press('1')
        p.wait_for_function('horse.state.v===0')
    place(-865,-1860)
    p.keyboard.press('Space')
    p.wait_for_function('horse.state.flight?.u>0')
    p.wait_for_function('!horse.state.flight')
    assert p.evaluate('horse.PLAYER.animal.group.position.y>20')
    p.keyboard.press('e')
    p.wait_for_selector('#atlas[open] main:not([inert])')
    assert p.locator('#regions button').count() == 177
    p.click('#return')
    p.wait_for_function("!document.querySelector('#atlas').open && horse.controls.enabled")
    p.reload()
    ready()
    assert p.evaluate('Math.hypot(horse.state.x+865,horse.state.z+1860)<.05')
    p.set_viewport_size(dict(width=390,height=844))
    p.click('#menuToggle')
    assert p.locator('#panel').evaluate("el=>el.scrollWidth<=el.clientWidth")
    with p.expect_navigation():
        p.click('#homeFarm')
    ready()
    assert p.evaluate('Math.hypot(horse.state.x,horse.state.z)<.05')
    p.set_viewport_size(dict(width=1600,height=960))
    print('Trail survey, gap, bridge, ford, slope jump, Examine, reload and phone reset passed',flush=True)


def ride():
    # Exercise the actual gait, steering and collision code with a fixed 30 Hz
    # clock. Only the starting pose of each independent ride is relocated.
    def route(req):
        res=req.fetch()
        req.fulfill(response=res,body=res.text().replace('function frame(now) {','''window.advance = ()=> updateAnimal(PLAYER.animal,1/30);
        function frame(now) { if(window.freeze)return;'''))
    p.route(URL,route)
    p.goto(URL)
    ready()
    rides=p.evaluate("""()=>{
      window.freeze=true;
      const {state:s,legs,region:r,activeField}=horse;
      const tracks=[r.trails[0],Array.from({length:170},(_,i)=>[r.passage(-2035-i),-2035-i])];
      return tracks.map((points,i)=>{
        const [x,z]=points[0],yaw=i===0?Math.PI/2:1.92;
        Object.assign(s,{x,z,yaw,headF:yaw,v:2.5,steer:0,omegaF:0,bend:0});
        for(const L of legs)for(const p of [L.lock,L.p0,L.gNow]){
           p.copy(L.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw);p.x+=x;p.z+=z}
        horse.setGait(i===0?4:2,true,true);
        let idx=0,last=0;
        const path=[];
        for(let j=1;j<points.length;j++) {
          const [a,b]=points[j-1],[c,d]=points[j],n=Math.ceil(Math.hypot(c-a,d-b));
          for(let k=0;k<n;k++)path.push([a+(c-a)*k/n,b+(d-b)*k/n]);
        }
        const distance=([a,b])=>Math.hypot(s.x-a,s.z-b);
        for(let k=0;k<9000;k++) {
          while(idx<path.length-1 && distance(path[idx+1])<=distance(path[idx])) {idx++;last=k;}
          if(idx>=path.length-4 || k-last>90 || s.crash) return {idx,n:path.length,k,x:s.x,z:s.z,crash:!!s.crash};
          const [a,b]=path[Math.min(path.length-1,idx+(i===0?7:3))];
          const goal=Math.atan2(s.z-b,a-s.x),err=goal-s.headF;
          s.steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(err),Math.cos(err))*5));
          if(k%8===0)activeField.woods.update(s.x,s.z,s.time);
          advance();
        }
      });
    }""")
    for result in rides:
        print(result,flush=True)
        assert result and not result['crash'] and result['idx']>=result['n']-4, result


def memory():
    p.evaluate('frames(80)')
    # Allow weak references and graphics driver callbacks to clear.
    for _ in range(3):
        session.send('HeapProfiler.collectGarbage')
        p.evaluate('frames(3)')
    session.send('HeapProfiler.collectGarbage')
    heap = session.send('Runtime.getHeapUsage')
    result = p.evaluate("""()=>({
      ...horse.renderer.info.memory,programs:horse.renderer.info.programs.length,
      tiles:horse.ground.live.size,stands:horse.activeField.woods.cells.size
    })""")
    result.update(heapMiB=round(heap['usedSize']/1048576,2),
                  buffersMiB=round(heap['backingStorageSize']/1048576,2))
    print(result,flush=True)
    return result


def benchmark():
    results={}
    # Count all explicit scene renders in a frame, including the mirrored bank
    # and the occasional farm shadow projection. Three resets at every render.
    p.evaluate("""()=>{
      const r=horse.renderer,render=r.render.bind(r);
      window.tally=0;
      r.render=(scene,camera)=>{render(scene,camera);tally+=r.info.render.calls;};
    }""")
    for name,args in [('farm',(0,0,0,(5.55,1.52,5.2,1.12,.15))),
                      ('mill',(-3,-540,1.57,(6,4.35,13,2,-3,-9))),
                      ('meadow',(-876,-1248)),('forest',(-866,-1860,1.2,(-3,2.4,7,1.45,2,-1)))]:
        place(*args)
        result=p.evaluate("""async ()=>{
          daylight.playing=true;
          await frames(12);
          const start=await new Promise(requestAnimationFrame);
          let now=start; tally=0; const calls=[];
          while(now-start<4000){
            now=await new Promise(requestAnimationFrame);
            calls.push(tally);tally=0;
          }
          return {fps:+(1000*calls.length/(now-start)).toFixed(2),
                  calls:[Math.min(...calls),Math.max(...calls)],scale:horse.renderer.getPixelRatio()};
        }""")
        print(name,result,flush=True)
        results[name]=result
    place(0,0)
    results['before']=memory()
    for i in range(3):
        distance=p.evaluate("""async ()=>{
          const route=[[0,0],[3,-48],[0,-560],[-904,-612],[-870,-1240],[-866,-1860],
            [-1040,-2350],[-295,-2500],[480,-2330],[486,-2036],[1080,-1880],
            [920,-1210],[757,-467],[0,-560],[-96,-1040],[0,-560],[0,0]];
          let distance=0;
          for(let j=1;j<route.length;j++){
            const [u,v]=route[j-1],[a,b]=route[j],d=Math.hypot(u-a,v-b);
            distance+=d;
            const n=Math.ceil(d/16);
            for(let k=1;k<=n;k++) {
              relocate(u+(a-u)*k/n,v+(b-v)*k/n);
              await frames(2);
            }
            await frames(20);
          }
          return Math.round(distance);
        }""")
        print('Accelerated lap',i+1,distance,'m',flush=True)
        results['lap'+str(i+1)]=memory()
    print(json.dumps(results),flush=True)


def photos():
    def shot(name,*args):
        place(*args)
        p.screenshot(path=OUT/(name+'.jpg'),quality=91)
        print(name,flush=True)
    shot('farm',0,0,0,(5.55,1.52,5.2,1.12,.15))
    shot('gap',3.25,-33,1.57,(.5,2.22,7.5,1.14))
    shot('rope',2.44,-34.5,1.76,(-1.92,1.26,1.6,.92,-1.34,-1.35))
    shot('mill',-3,-540,1.57,(6,4.35,13,2,-3,-9))
    shot('wheel',-12,-546,2,(-4,3.15,11,1.91,-1,-7),.35)
    shot('bridge',0,-560,1.57,(1.3,2.4,7,1.36))
    shot('evening',0,-541,1.57,(4,3,11,2,-5,-10),.765)
    shot('homestead',-905,-607,2.4,(9,4.7,12,1,-3,-6))
    shot('orchard',757,-466,1.64,(-3.5,2.2,8,1.05))
    shot('meadow',-876,-1248,1.1,(4,1.52,7,1.12))
    shot('lake',-96,-1025,1.63,(-5,2.61,9,1.26,1,-3),.31)
    shot('creek',915,-1210,0,(-9,3.2,7,1,1,0))
    shot('forest',-866,-1860,1.2,(-3,2.4,7,1.45,2,-1),.46)
    shot('lookout',-1040,-2342,1.63,(-8,4.3,15,3.55,0,-4),.333)
    shot('ridge',-302,-2478,1.57,(8,4.6,16,3.2),.39)
    shot('upper',1080,-1880,2,(5,2.3,9,1.27))
    shot('falls',496,-1980,1.6,(8,7,21,4.4,-4,-10))
    shot('passage',486,-2038,1.9,(0,2,6,1.6))
    shot('hidden',480,-2330,1.57,(-6,3,9,1.4),.312)


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu"])
    p=browser.new_page(viewport=dict(width=1600,height=960))
    session=p.context.new_cdp_session(p)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.goto(URL+'?map=explore')
    ready()
    if 'smoke' in modes:
        smoke()
    if 'benchmark' in modes:
        benchmark()
    if 'photos' in modes:
        photos()
    if 'map' in modes:
        import base64
        url=p.evaluate(Path('tests/valley-map.js').read_text())
        (OUT/'map.jpg').write_bytes(base64.b64decode(url.split(',')[1]))
    if 'ride' in modes:
        ride()
    assert not errors,errors
    browser.close()
