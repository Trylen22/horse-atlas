"""Helpers for tests/parkour.py (same as tests/vetbill.py's, importable)."""
from playwright.sync_api import sync_playwright  # noqa: F401

READY = """()=>{
  const gl=horse.renderer.getContext();
  daylight.playing=false; horse.IDLE.auto=false;
  window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
  window.relocate=(x,z,yaw)=>{
    const {state:s,legs}=horse;
    Object.assign(s,{x,z,yaw,headF:yaw,fieldCap:Infinity,omegaF:0,bend:0,supY:undefined,supX:undefined,supZ:undefined});
    for(const l of legs) for(const a of [l.lock,l.gNow,l.p0]) {
      a.copy(l.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw); a.x+=x; a.z+=z;
    }
  };
  window.fps={on:false,t:[]};
  (function tick(now){ if(fps.on){ if(fps.last) fps.t.push(now-fps.last); fps.last=now; } else fps.last=0;
    requestAnimationFrame(tick); })();
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
}"""


def ready(p):
    p.wait_for_function('Number.isFinite(window.introDone)', timeout=90000)
    p.wait_for_selector('#loader', state='hidden', timeout=90000)
    gpu = p.evaluate(READY)
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu or 'AMD' in gpu or 'Intel' in gpu, gpu
    assert 'SwiftShader' not in gpu, gpu


def until(p, js, timeout=15000):
    p.wait_for_function(js, timeout=timeout, polling=50)


def fps_start(p):
    p.evaluate('()=>{fps.t=[];fps.on=true}')


def fps_stop(p):
    t = p.evaluate('()=>{fps.on=false;return fps.t}')
    if len(t) < 10:
        return None
    t.sort()
    return [round(1000 * len(t) / sum(t), 1), round(1000 / t[int(len(t) * .99) - 1], 1), len(t)]


def launch(pw):
    return pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
