"""Run python3 tests/refine.py benchmark | photos [before] | ride | checks against port 8450."""
import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8450/'
OUT = Path('docs/refine')
poses = {
    'farm': (0,0,0,(5.55,1.52,5.2,1.12,.15)),
    'mill': (-3,-540,1.57,(6,4.35,13,2,-3,-9)),
    'meadow': (-876,-1248),
    'forest': (-866,-1860,1.2,(-3,2.4,7,1.45,2,-1)),
    'falls': (496,-1980,1.6,(8,7,21,4.4,-4,-10)),
    'marsh': (-96,-1031,1.63,(-4,2.7,10,1.24,1,-3),.27),
    'hidden': (480,-2330,1.9,(6,3,11,3,-3,-6),.73),
    'phone': (-96,-1031,1.63,(-2,2.7,10,1.24,0,-3),.27)
}

def ready():
    p.wait_for_function('Number.isFinite(window.introDone)', timeout=90000)
    p.wait_for_selector('#loader',state='hidden')
    gpu = p.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      horse.IDLE.auto=false;
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.relocate=(x,z,yaw=Math.PI/2)=>{
        const {state:s,legs}=horse;
        Object.assign(s,{x,z,yaw,headF:yaw,fieldCap:Infinity,omegaF:0,bend:0});
        for(const l of legs) for(const a of [l.lock,l.gNow,l.p0]) {
          a.copy(l.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw);
          a.x+=x;a.z+=z;
        }
      };
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu,flush=True)
    assert 'NVIDIA' in gpu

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
        if(Math.hypot(a.x-x,a.z-z)>1)throw Error('Missed camera stop '+[x,z]);
    }""",[x,z,yaw,view,tod])

def benchmark():
    p.evaluate("""()=>{
      const r=horse.renderer,render=r.render.bind(r),gl=r.getContext();
      const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if(!ext)throw Error('No WebGL2 GPU timer');
      let frame=null;
      r.render=(...args)=>{
        if(!frame)return render(...args);
        const q=gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        render(...args);
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        frame.queries.push(q);
        frame.calls+=r.info.render.calls;
        frame.triangles+=r.info.render.triangles;
      };
      window.measure=async ()=>{
        daylight.playing=true;
        await frames(12);
        const tick=()=>new Promise(requestAnimationFrame);
        const start=await tick(),data=[];
        let now=start;
        gl.getParameter(ext.GPU_DISJOINT_EXT);
        while(now-start<4000){
          frame={queries:[],calls:0,triangles:0};
          const last=now;
          now=await tick();
          data.push({...frame,dt:now-last});
          frame=null;
        }
        const last=data.at(-1).queries.at(-1);
        while(!gl.getQueryParameter(last,gl.QUERY_RESULT_AVAILABLE))await tick();
        if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint timer');
        for(const f of data){
          f.gpu=0;
          for(const q of f.queries){
            f.gpu+=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
            gl.deleteQuery(q);
          }
        }
        const sorted=key=>data.map(f=>f[key]).sort((a,b)=>a-b);
        const quant=(key,q)=>+sorted(key)[Math.floor(q*data.length)].toFixed(3);
        return {fps:+(1000*data.length/(now-start)).toFixed(2),frame:+((now-start)/data.length).toFixed(3),
          gpu:quant('gpu',.5),gpu95:quant('gpu',.95),draws:[sorted('calls')[0],sorted('calls').at(-1)],
          tris:quant('triangles',.5),scale:r.getPixelRatio()};
      };
    }""")
    for name,args in poses.items():
        if name=='phone':
            p.set_viewport_size(dict(width=390,height=844))
        place(*args)
        print(name,json.dumps(p.evaluate('measure()')),flush=True)

def baseline():
    # Compare against the exact starting revision without checking it out.
    for name in ('index.html','landmarks.js','scenery.js','world.js','terrain.js',
                 'landscape.js','sound.js','valley.js'):
        data=subprocess.check_output(['git','show','0269975:'+name])
        path=URL if name=='index.html' else URL+name+'*'
        kind='text/html' if name=='index.html' else 'text/javascript'
        p.route(path,lambda route,request,data=data,kind=kind:route.fulfill(body=data,content_type=kind+'; charset=utf-8'))

def photos(prefix):
    for name,args in {
        'view':(-1040,-2342,-1.57,(3,3,-9,1.25),.38),
        'marsh':poses['marsh'],
        'north':(-96,-1036,1.57,(0,2.34,8,2.15),.38),
        'ridge':(-302,-2478,3.14,(10,2.6,1,2),.38)
    }.items():
        place(*args)
        p.wait_for_function("!document.getElementById('mmToast').classList.contains('on')")
        p.evaluate('frames(25)')
        p.screenshot(path=OUT/(prefix+name+'.jpg'),quality=92)

def checks():
    # Only a quiet approach gets a fish. More instances mean spread wings.
    place(-96,-1031)
    p.wait_for_function("horse.scene.getObjectByName('Fishing herons').count>39")
    assert p.evaluate("horse.scene.getObjectByName('Fishing herons').count<60")
    place(-96,-1012)
    p.keyboard.press('5')
    p.wait_for_function("horse.scene.getObjectByName('Fishing herons').count>=62")
    p.keyboard.press('1')
    p.wait_for_function("horse.state.v===0")
    print('Fish and takeoff passed',flush=True)

    place(-226,-2479)
    p.wait_for_function("horse.activeField.sites.get('ridge').group.children.some(c=>c.isGroup && c.visible)")
    place(-296,-2480)
    assert not p.evaluate("horse.activeField.sites.get('ridge').group.children.some(c=>c.isGroup && c.visible)")
    print('Ridge perch and departure passed',flush=True)

    # The repaired rail opens for a canter now. A running gallop meets it shut.
    p.evaluate("""async ()=>{
      const {story,saveStory}=await import('./world.js');
      story.ended=true;
      story.pages.add('farm');
      story.pages.add('hidden');
      saveStory();
    }""")
    place(3.25,-10)
    assert p.evaluate("horse.scene.getObjectByName('North rail').visible")
    p.keyboard.press('5')
    p.wait_for_function("horse.state.crash?.hit?.perimeter",timeout=10000)
    p.wait_for_function("!horse.state.crash")
    assert p.evaluate('horse.state.z > -36')
    place(3.25,-24)
    p.keyboard.press('4')
    p.wait_for_function("horse.state.z < -40",timeout=10000)
    assert p.evaluate('!horse.state.crash')
    p.keyboard.press('1')
    p.once('dialog',lambda dialog:dialog.accept())
    with p.expect_navigation():
        p.click('#menuToggle')
        p.click('#resetStory')
    ready()
    assert p.evaluate("horse.scene.getObjectByName('Storm gap').visible")
    assert not p.evaluate("JSON.parse(localStorage.horseAtlasValley1).story.ended")
    print('Gallop, canter, story reset passed',flush=True)

def ride():
    # One fixed simulation tick at a time, like bigworld. No relocation during a run.
    def instrument(route):
        response=route.fetch()
        body=response.text().replace('function frame(now) {','''window.stepRide=()=>{
          const s=horse.state;
          updateAnimal(PLAYER.animal,1/60);
          rideLanes(s,1/60);
        };
        window.hop=()=>manualJump(PLAYER.animal);
        function frame(now) { if(window.freeze)return;''')
        route.fulfill(response=response,body=body)
    p.route(URL,instrument)
    p.goto(URL)
    ready()
    for lane,reverse in [('barrels',False),('timber',False),('timber',True),('barrels',True)]:
        east=lane=='timber'
        place(*(((-722 if reverse else -860),-1215,3.14159265 if reverse else 0) if east else
                (32,(-215 if reverse else -89),-1.570796 if reverse else 1.570796)))
        result=p.evaluate("""([name,reverse])=>{
          window.freeze=true;
          const {region:r,state:s}=horse;
          const lane=r.lanes.find(l=>l.id===name),east=name==='timber',dir=reverse?-1:1;
          const from=reverse?lane.length:0;
          horse.setGait(3,true,true);
          let jumps=0;
          for(let i=0;i<3000;i++){
            const d=east?s.x-lane.x:lane.z-s.z;
            if(dir*(d-from)>lane.length+2 || s.crash)break;
            if(east) {
              const to=30*(jumps+1)-dir*(d-from);
              if(jumps<3 && to<4.55 && !s.flight){hop();jumps++;}
            } else {
              const goal=lane.x+r.lineAt(lane,d+5*dir);
              const err=Math.atan2(dir*5,goal-s.x)-s.headF;
              s.steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(err),Math.cos(err))*4));
            }
            stepRide();
          }
          const score=localStorage['horseAtlasTime1.'+name];
          horse.setGait(0,true,true);
          s.steer=0;
          window.freeze=false;
          return {name,reverse,x:s.x,z:s.z,jumps,score,crash:s.crash?.part};
        }""",[lane,reverse])
        print(result,flush=True)
        assert result.get('score') and not result.get('crash')
        p.wait_for_function('horse.state.v===0')
        p.reload()
        ready()
        assert p.evaluate("lane=>localStorage['horseAtlasTime1.'+lane]",lane)==result['score']
        p.evaluate("lane=>localStorage.removeItem('horseAtlasTime1.'+lane)",lane)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu"])
        p=browser.new_page(viewport=dict(width=1600,height=960))
        errors=[]
        def error(e):
            errors.append(str(e))
            print(e,flush=True)
        p.on('pageerror',error)
        p.on('console',lambda m:error(m.text) if m.type=='error' else None)
        if 'before' in sys.argv:
            baseline()
        p.goto(URL)
        ready()
        if 'photos' in sys.argv:
            photos('before-' if 'before' in sys.argv else '')
        if 'benchmark' in sys.argv:
            benchmark()
        if 'checks' in sys.argv:
            checks()
        if 'ride' in sys.argv:
            ride()
        assert not errors,errors
        browser.close()
