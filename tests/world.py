"""Run against the working tree on port 8440. Capture views and time live frames."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('docs/world')
out.mkdir(parents=True, exist_ok=True)


def check(browser, phone):
    page = browser.new_page(viewport=dict(width=390, height=844) if phone else
                            dict(width=1600, height=960), is_mobile=phone,
                            device_scale_factor=2 if phone else 1, has_touch=phone)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto('http://127.0.0.1:8440/')
    page.wait_for_function('Number.isFinite(window.introDone)')
    page.wait_for_selector('#loader', state='hidden')
    gpu = page.evaluate("""() => {
        const gl = horse.renderer.getContext();
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu

    def view(x, y, z, height):
        page.evaluate("""([x,y,z,h])=>{
          const {camera,controls,state:s}=horse;
          controls.target.set(s.x,h,s.z);
          camera.position.set(s.x+x,y,s.z+z);
          controls.update();
        }""", [x, y, z, height])
        page.wait_for_timeout(400)

    def shot(name):
        page.screenshot(path=out / (name + '.jpg'), quality=94)

    def measure():
        result = page.evaluate("""() => new Promise(done=>{
          const calls=[], start=performance.now();
          function sample(now) {
            calls.push(horse.renderer.info.render.calls);
            if(now-start < 4000) requestAnimationFrame(sample);
            else done({fps:1000*calls.length/(now-start),
              calls:[Math.min(...calls),Math.max(...calls)], scale:horse.renderer.getPixelRatio()});
          }
          requestAnimationFrame(sample);
        })""")
        print(page.viewport_size, result, flush=True)

    if phone:
        shot('phone')
        page.tap('[data-g="4"]')
        page.evaluate('''() => {
          window.cleared = false;
          function checkFlight() {
            if (horse.state.flight?.u > .45) window.cleared = true;
            else if (horse.state.x < 26) requestAnimationFrame(checkFlight);
          }
          checkFlight();
        }''')
        measure()
        page.wait_for_function('horse.state.x>27')
        assert page.evaluate('window.cleared && horse.state.gait===4 && horse.state.v>10')
    else:
        view(10.8, 3.65, 16.3, 2.35)
        shot('wide')
        view(5.8, 1.92, 7.3, 1.33)
        page.click('[data-g="3"]')
        measure()
        page.wait_for_function('horse.state.flight?.u > .405')
        shot('jump')
        page.wait_for_function('horse.state.x>25')
        assert page.evaluate('!horse.state.flight && horse.state.v>5')
        page.click('[data-g="0"]')
        page.wait_for_function('horse.state.v===0')
        # Place the standing rig and its world-space hoof contacts together.
        page.evaluate("""()=>{
          const {state:s,legs}=horse;
          for(const leg of legs) for(const point of [leg.lock, leg.p0, leg.gNow]){
            point.x+=-8-s.x; point.z+=-19-s.z;
          }
          s.x=-8; s.z=-19;
        }""")
        page.wait_for_timeout(500)
        view(4.9, 2.25, 12.6, 2.81)
        shot('barn')
    page.close()
    assert not errors, errors


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
    check(chrome, False)
    check(chrome, True)
    chrome.close()
