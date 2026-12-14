"""X-ray break moment (xray.js): screenshots from several angles and on a phone, frame rate, clean exit.
Real GPU only (asserts NVIDIA). Run with the static server on :8449:  python3 tests/xray.py"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8449/?xraytest'
OUT = Path('docs/xray')
OUT.mkdir(parents=True, exist_ok=True)
SAMPLE = [
    {'bone': 'Third metacarpal bone', 'kind': 'fracture', 'side': 'left'},
    {'bone': 'scapula_r', 'kind': 'fissure', 'side': 'right'},
    {'bone': 'rib_l_07', 'kind': 'fracture', 'side': 'left'},
]
HEAVY = [
    {'bone': 'tibia_l', 'kind': 'open fracture', 'side': 'left'},
    {'bone': 'Radius and ulna (fused), left', 'kind': 'comminuted', 'side': None},
    {'bone': 'femur_r', 'kind': 'luxation', 'side': 'right'},
    {'bone': 'c5', 'kind': 'contusion', 'side': None},
]


def ready(p):
    p.wait_for_function('Number.isFinite(window.introDone)', timeout=60000)
    p.wait_for_selector('#loader', state='hidden')
    gpu = p.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      daylight.playing=false; daylight.set(.4);
      horse.IDLE.auto=false;
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu, gpu


def view(p, u, v, w, h=1.0):
    """Camera offset (u, v, w) in the horse's frame (u forward, w to his right), aimed at the body."""
    p.evaluate("""async ([u,v,w,h])=>{
      const {camera,controls,PLAYER}=horse, A=PLAYER.animal, V=THREE_.Vector3;
      A.group.updateMatrixWorld(true);
      const yaw=A.group.rotation.y, at=new V(.1,h,0).applyAxisAngle(new V(0,1,0),yaw).add(A.group.position);
      controls.minDistance=.25;
      controls.target.copy(at);
      camera.position.copy(at).add(new V(u,v,w).applyAxisAngle(new V(0,1,0),yaw));
      controls.update(); await frames(4);
    }""", [u, v, w, h])


def moment(p, injuries, hold=60):
    p.evaluate("""([inj,hold])=>{ window.xrDone=false; XRAY.show(horse.PLAYER.animal,inj,{hold}).then(()=>window.xrDone=true); }""",
               [injuries, hold])
    p.wait_for_timeout(1500)


def shot(p, name):
    p.screenshot(path=str(OUT / (name + '.jpg')), quality=90)
    print('shot', name, flush=True)


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
        errors = []
        for phone in (False, True):
            ctx = b.new_context(**({'viewport': {'width': 390, 'height': 844}, 'device_scale_factor': 3, 'is_mobile': True, 'has_touch': True}
                                   if phone else {'viewport': {'width': 1440, 'height': 900}}))
            p = ctx.new_page()
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('console', lambda m: m.type == 'error' and errors.append(m.text))
            p.goto(URL)
            ready(p)
            if phone:
                view(p, .3, .3, -6.2)   # his left side
                moment(p, SAMPLE)
                shot(p, 'phone-left')
                p.evaluate('XRAY.fx.hide()')
                ctx.close()
                continue
            view(p, .2, .25, -5.2)
            p.wait_for_timeout(400)
            shot(p, 'before-left')
            moment(p, SAMPLE)
            shot(p, 'sample-left')
            view(p, 3.6, .6, -3.6)
            p.wait_for_timeout(300)
            shot(p, 'sample-front-left')
            view(p, .3, .2, 5.2)
            p.wait_for_timeout(300)
            shot(p, 'sample-right')
            view(p, .9, -.25, -1.6, .35)
            p.wait_for_timeout(300)
            shot(p, 'closeup-cannon-left')
            p.evaluate('XRAY.fx.hide()')
            p.wait_for_timeout(300)
            assert p.evaluate('xrDone'), 'show() did not resolve on hide()'
            view(p, -.6, .25, -5.2)
            moment(p, HEAVY)
            shot(p, 'heavy-left')
            view(p, -1.4, -.1, -2.0, .6)
            p.wait_for_timeout(300)
            shot(p, 'heavy-closeup-tibia')
            view(p, .2, .9, -2.4, .9)
            p.wait_for_timeout(300)
            shot(p, 'heavy-closeup-radius')
            view(p, -1.0, .4, 4.6)
            p.wait_for_timeout(300)
            shot(p, 'heavy-right')
            p.evaluate('XRAY.fx.hide()')
            # posed rig: mid-gallop and rearing, slowed by the moment itself
            p.evaluate("horse.setGait(4, true)")
            p.wait_for_timeout(2500)
            view(p, .4, .3, -5.6)
            moment(p, HEAVY[:2] + SAMPLE[:1])
            view(p, .4, .3, -5.6)
            p.wait_for_timeout(200)
            shot(p, 'gallop-left')
            p.evaluate('XRAY.fx.hide()')
            p.evaluate("horse.setGait(0, true)")
            p.wait_for_timeout(2500)
            p.evaluate("horse.rearUp(horse.PLAYER.animal)")
            p.wait_for_timeout(700)
            view(p, .4, .6, -6.0, 1.3)
            moment(p, SAMPLE, 60)
            shot(p, 'rear-left')
            p.evaluate('XRAY.fx.hide()')
            p.wait_for_timeout(3000)
            # full default timeline from the K key, with a frame-time sample in the middle
            view(p, .2, .25, -5.2)
            p.evaluate('window.xrDone=false')
            p.keyboard.press('k')
            fps = p.evaluate("""async()=>{ await new Promise(r=>setTimeout(r,700)); let n=0; const t0=performance.now();
              while(performance.now()-t0<1500){ await new Promise(requestAnimationFrame); n++; } return n/((performance.now()-t0)/1000); }""")
            print('fps during x-ray', round(fps, 1), flush=True)
            p.wait_for_function('!XRAY.fx.busy', timeout=8000)
            p.wait_for_timeout(300)
            state = p.evaluate("""()=>({slow:XRAY.slow, layer:!!document.querySelector('.xr-layer'),
              meshMask:horse.PLAYER.animal.mesh.layers.mask, onBefore:String(horse.scene.onBeforeRender).length})""")
            print('after', state, flush=True)
            assert state['slow'] == 1 and not state['layer'] and state['meshMask'] == 1, state
            shot(p, 'after-left')
            ctx.close()
        b.close()
        print('errors', errors)
        if errors:
            sys.exit(1)


main()
