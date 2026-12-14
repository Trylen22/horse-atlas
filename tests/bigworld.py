"""Run from this worktree with the existing server. No other server or build needed.

python3 tests/bigworld.py [smoke] [ride] [contacts] [benchmark] [photos] [map]
"""
from pathlib import Path
import json
import sys
from playwright.sync_api import sync_playwright

OUT = Path('docs/bigworld')
URL = 'http://127.0.0.1:8445/'
modes = set(sys.argv[1:]) or {'smoke', 'ride', 'contacts', 'benchmark', 'photos', 'map'}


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
      // Long idle moves can hold the animal at the last stop for several
      // seconds, overriding a requested relocation. Keep him on his feet.
      horse.PLAYER.animal.idle.auto=false;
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
        if(Math.hypot(a.x-x,a.z-z)>1)throw Error('Missed camera stop '+[x,z]+' at '+[a.x,a.z]);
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
          if(k%60===0)activeField.update(horse.camera,s.x,s.z,1,false,s.time,null,true);
          else if(k%8===0)activeField.woods.update(s.x,s.z,s.time);
          advance();
        }
      });
    }""")
    for result in rides:
        print(result,flush=True)
        assert result and not result['crash'] and result['idx']>=result['n']-4, result


def contacts():
    def route(req):
        res=req.fetch()
        req.fulfill(response=res,body=res.text().replace('function frame(now) {','''window.driveStep=()=>updateAnimal(PLAYER.animal,1/60);
        window.autopilot=()=>assisted(PLAYER.animal);
        function frame(now) {'''))
    p.route(URL,route)
    p.goto(URL)
    ready()
    place(0,-560,0)
    guidance=p.evaluate("""()=>{
      const {state:s}=horse,button=document.querySelector('#assist');
      s.userGait=false;
      const result=[autopilot()];
      button.click(); result.push(autopilot()); button.click();
      s.steer=1;result.push(autopilot());s.steer=0;
      s.turnTo=1;result.push(autopilot());s.turnTo=null;
      horse.setGait(1,true,true);result.push(autopilot());
      horse.setGait(1,false,true);s.userGait=false;
      driveStep();
      result.push(Number.isFinite(s.fieldCap));
      horse.setGait(0,true,true);
      return result;
    }""")
    assert guidance==[True,False,False,False,False,True], guidance
    print('Assist toggle, steering, turn, user gait and riderless braking passed',flush=True)
    for name,x,z,yaw,gait in [
        ('Walk into parapet',0,-560,0,1),
        ('Bridge truss',0,-560,0,4),
        ('Mill',-3,-575,3.14159,3),
        ('Cabin',-916,-608,1.570796,4),
        ('Tower',-1040,-2360,0,3),
        ('Boulder',-300,-2480,0,3),
    ]:
        place(x,z,yaw)
        result=p.evaluate("""([name,gait])=>{
          const {state:s,PLAYER,region:r}=horse;
          if(name==='Boulder') {
            const b=r.nearby(s.x,s.z,40,[]).find(b=>{
              const x=b[0]-5,z=(b[2]+b[3])/2;
              return b[4]>1 && b[4]<3 && r.walkable(x,z) && !r.nearby(x,z,4,[]).length;
            });
            relocate(b[0]-5,(b[2]+b[3])/2,0);
          }
          const a=PLAYER.animal;
          s.omegaF=0;s.bend=0;s.steer=0;
          horse.setGait(gait,true,true);
          s.v=a.type.gaits[gait].v;
          let contact=null,maxError=0;
          for(let i=0;i<480;i++){
            driveStep();
            if(s.crash) {
              contact??={part:s.crash.part,box:s.crash.hit.slice(0,4),fall:s.crash.fall};
              maxError=Math.max(maxError,Math.abs(a.group.position.y-r.height(s.x,s.z)));
            } else if(!s.gait && !s.v)break;
          }
          return {x:s.x,z:s.z,stopped:!s.crash&&!s.v&&!s.gait,contact,maxError};
        }""",[name,gait])
        print(name,result,flush=True)
        assert result['stopped'] and bool(result['contact'])==(gait>1)
        assert result['maxError']<.05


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
                      ('meadow',(-876,-1248)),('forest',(-866,-1860,1.2,(-3,2.4,7,1.45,2,-1))),
                      ('falls',(496,-1980,1.6,(8,7,21,4.4,-4,-10))),
                      ('marsh',(-96,-1031,1.63,(-4,2.7,10,1.24,1,-3),.27)),
                      ('hidden',(480,-2330,1.9,(6,3,11,3,-3,-6),.73)),
                      ('phone',(-96,-1031,1.63,(-2,2.7,10,1.24,0,-3),.27))]:
        if name=='phone':
            p.set_viewport_size(dict(width=390,height=844))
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
    p.set_viewport_size(dict(width=1600,height=960))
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
            const pos=horse.PLAYER.animal.group.position;
            if(Math.hypot(a-pos.x,b-pos.z)>3)throw Error('Missed lap stop '+[a,b]+' at '+[pos.x,pos.z]);
          }
          return Math.round(distance);
        }""")
        print('Accelerated lap',i+1,distance,'m',flush=True)
        results['lap'+str(i+1)]=memory()
    print(json.dumps(results),flush=True)


def photos():
    folder = OUT/'pass2'
    folder.mkdir(exist_ok=True)
    # Real gameplay camera. The two lights at each stop share their framing.
    views = {
        'farm': (0,0,0,(5.55,1.52,5.2,1.12,.15)),
        'gap': (3.25,-33,1.57,(.5,2.22,7.5,1.14)),
        'mill': (-3,-540,1.57,(6,4.35,13,2,-3,-9)),
        'bridge': (0,-560,1.57,(1.3,2.4,7,1.36)),
        'homestead': (-905,-607,2.4,(9,4.7,13,1.72,-2,-6)),
        'orchard': (757,-466,1.64,(-3.5,2.2,8,1.05)),
        'meadow': (-876,-1248,1.1,(4,1.52,7,1.12)),
        'lake': (-96,-1031,1.63,(-4,2.7,10,1.24,1,-3)),
        'creek': (915,-1210,0,(-5,2.5,10,1.4,0,-2)),
        'west-ford': (-570,-538,1.57,(-8,2.8,8,1.07,0,-2)),
        'south-ford': (224,-830,0,(7,2.74,-9,1.2,3,0)),
        'north-ford': (275,-1720,0,(-4,2.3,9,1.17,2,-3)),
        'forest': (-866,-1860,1.2,(-3,2.4,7,1.45,2,-1)),
        'lookout': (-1040,-2342,1.63,(-8,4.3,15,3.55,0,-4)),
        'ridge': (-302,-2478,1.57,(8,4.6,16,3.2)),
        'upper': (1070,-1888,2,(5,1.51,7,1.12)),
        'approach': (461,-1939,1.56,(10,4,19,11.5,12.5,0)),
        'falls': (496,-1980,1.6,(8,6,23,8.4,-5,-12)),
        'pool': (461,-1995,1,(2,4,14,3,7,-8)),
        'passage': (486,-2038,1.9,(0,2,6,1.6)),
        'hidden': (480,-2330,1.9,(6,3,11,3,-3,-6)),
    }
    def shot(name, args, time):
        place(*args,tod=time)
        p.screenshot(path=folder/(name+'.jpg'),quality=91)
        print(name,flush=True)

    for name,args in views.items():
        shot(name+'-day',args,.46 if name=='forest' else .38)
        shot(name+'-gold',args,.723 if name in ('meadow','upper','ridge','hidden') else .278)
    shot('well',(-900,-605,1.57,(2.9,1.52,1.8,1,2,-4)),.38)
    shot('saddle',(-900,-613,1.57,(3,1.6,1,1.19,2,-3)),.38)
    shot('bark',(749,-469,2.4,(-1.1,1.26,1.3,.96,-2,-2)),.38)
    shot('dusk',views['hidden'],.742)
    shot('view',(-1040,-2342,-1.57,(3,3,-9,1.25)),.713)
    shot('midnight',views['lake'],.96)
    p.set_viewport_size(dict(width=390,height=844))
    shot('phone',(-96,-1031,1.63,(-2,2.7,10,1.24,0,-3)),.27)
    p.set_viewport_size(dict(width=1600,height=960))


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
    if 'contacts' in modes:
        contacts()
        p.unroute(URL)
    if 'ride' in modes:
        ride()
    assert not errors,errors
    browser.close()
