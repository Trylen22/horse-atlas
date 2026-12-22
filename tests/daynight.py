"""Day and night: capture the five times of day, then play, scrub, study and return.
Run against the working tree: python3 tests/daynight.py [http://127.0.0.1:8440/]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8440/'
out = Path('docs/world/daynight')
out.mkdir(parents=True, exist_ok=True)
wide = [10.8, 3.65, 16.3, 2.35]
times = [('dawn', .243, wide), ('noon', .5, wide), ('golden-hour', .735, [0, 3.2, 18, 2.2]),
         ('dusk', .759, wide), ('night', .9, wide)]
state = """() => ({t: +daylight.t.toFixed(3), playing: daylight.playing, speed: daylight.speed,
  night: document.querySelector('#view').classList.contains('night'),
  label: document.querySelector('#todV').value})"""
lights = """() => { const o = {}; horse.scene.traverse(l => { if (l.isLight) o[l.type] = l.intensity; }); return o }"""


def load(browser, phone):
    context = browser.new_context(viewport=dict(width=390, height=844) if phone else dict(width=1600, height=960),
                                  is_mobile=phone, device_scale_factor=2 if phone else 1, has_touch=phone)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(url)
    page.wait_for_function('Number.isFinite(window.introDone)')
    page.wait_for_selector('#loader', state='hidden')
    return context, page, errors


def views(browser):
    context, page, errors = load(browser, False)
    gpu = page.evaluate("""() => { const gl = horse.renderer.getContext();
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu
    page.evaluate('daylight.playing = false')

    def shot(name, t, camera):
        page.evaluate("""([t,x,y,z,h]) => { daylight.set(t);
          const {camera,controls,state:s} = horse;
          controls.target.set(s.x,h,s.z); camera.position.set(s.x+x,y,s.z+z); controls.update(); }""", [t] + camera)
        page.wait_for_timeout(1800)
        page.screenshot(path=out / (name + '.jpg'), quality=92)

    for name, t, camera in times:
        shot(name, t, camera)
        glow = page.evaluate(lights)
        print(name, {k: round(v, 2) for k, v in glow.items()}, flush=True)
        # Never pitch black, and the barn lamp is lit exactly when the sun is down.
        assert glow['HemisphereLight'] > .7
        assert (glow['PointLight'] > 20) == (name in ('dawn', 'dusk', 'night'))
    # Look at the rising moon over the horse's back.
    mx, my, mz = page.evaluate('daylight.set(.775), daylight.now.moon.toArray()')
    shot('moonrise', .775, [-12 * mx, 1.2, -12 * mz, 1.2 + 12 * (my - .16)])
    assert not errors, errors
    context.close()


def flow(browser, phone):
    context, page, errors = load(browser, phone)
    press = page.tap if phone else page.click
    name = 'phone' if phone else 'desktop'
    start = page.evaluate(state)
    assert abs(start['t'] - .35) < .01 and start['playing'] and start['speed'] == 1 and not start['night']
    press('[data-g="1"]')
    page.wait_for_timeout(1500)
    assert page.evaluate('daylight.t') > start['t'] + .001   # midday runs at 38 s an hour
    press('#menuToggle')
    page.locator('#timeOfDay').scroll_into_view_if_needed()
    press('[data-tods="4"]')
    press('#todPlay')
    paused = page.evaluate(state)
    page.wait_for_timeout(500)
    assert page.evaluate(state) == paused and not paused['playing'] and paused['speed'] == 4
    page.evaluate("""() => { const s = document.querySelector('#tod'); s.value = 21.5;
      s.dispatchEvent(new Event('input', {bubbles: true})); s.dispatchEvent(new Event('change', {bubbles: true})); }""")
    page.wait_for_timeout(1800)
    night = page.evaluate(state)
    assert abs(night['t'] - 21.5 / 24) < 1e-3 and night['night'] and night['label'] == '9:30 pm'
    page.screenshot(path=out / (name + '-panel.jpg'), quality=92)
    press('#menuToggle')
    press('#examine')
    page.wait_for_function("document.querySelector('#atlas')?.open && !document.querySelector('#atlas main').inert")
    page.wait_for_timeout(600)
    page.screenshot(path=out / (name + '-examine.jpg'), quality=92)
    press('#return')
    page.wait_for_function("!document.querySelector('#atlas').open")
    page.wait_for_timeout(1200)
    assert page.evaluate(state) == night
    page.screenshot(path=out / (name + '-return.jpg'), quality=92)
    page.reload()
    page.wait_for_function('Number.isFinite(window.introDone)')
    assert page.evaluate(state) == night
    assert not errors, errors
    context.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
    views(chrome)
    flow(chrome, False)
    flow(chrome, True)
    chrome.close()
    print('ok')
