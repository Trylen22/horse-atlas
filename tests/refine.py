"""Run python3 tests/refine.py benchmark | photos | ride against port 8450."""
import json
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

def photos(prefix):
    for name,args in {
        'view':(-1040,-2342,-1.57,(3,3,-9,1.25),.38),
        'marsh':poses['marsh'],
        'north':(-96,-1036,1.57,(0,2.34,8,2.15),.38),
        'ridge':(-302,-2478,3.14,(10,2.6,1,2),.38)
    }.items():
        place(*args)
        p.screenshot(path=OUT/(prefix+name+'.jpg'),quality=92)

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
        p.goto(URL)
        ready()
        if 'photos' in sys.argv:
            photos('before-' if 'before' in sys.argv else '')
        if 'benchmark' in sys.argv:
            benchmark()
        assert not errors,errors
        browser.close()
