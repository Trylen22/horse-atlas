"""Drive Explore from the crossroads. Uses the existing static server."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('docs/world/explore')
out.mkdir(parents=True, exist_ok=True)


def check(browser, phone):
    page = browser.new_page(viewport=dict(width=390, height=844) if phone else
                            dict(width=1600, height=960), is_mobile=phone,
                            device_scale_factor=2 if phone else 1, has_touch=phone)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    press = page.keyboard.press

    def start(map_id='explore'):
        page.goto('http://127.0.0.1:8442/?map=' + map_id)
        page.wait_for_selector('#loader', state='hidden')
        gpu = page.evaluate("""() => {
            const gl = horse.renderer.getContext();
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
        }""")
        assert 'NVIDIA' in gpu, gpu
        assert page.locator('#mapRow .on').get_attribute('data-map') == map_id

    def wait(expr):
        try:
            page.wait_for_function('()=>{const s=horse.state; return '+expr+'}', timeout=18000)
        except Exception:
            shot('failed')
            print(errors)
            raise

    def place(x, z, yaw):
        page.evaluate('([x,z,yaw])=>Object.assign(horse.state,{x,z,yaw,headF:yaw})', [x, z, yaw])
        page.wait_for_timeout(300)

    def shot(name):
        print(name, page.evaluate('''()=>{const {x,z,yaw,v}=horse.state;
            return [x,z,yaw,v,horse.PLAYER.animal.group.position.y]}'''), flush=True)
        page.screenshot(path=out / (name + ('-phone' if phone else '') + '.jpg'), quality=91)

    def measure(name):
        print(name, phone, page.evaluate("""() => new Promise(done=>{
          let count=0;
          const start=performance.now();
          function sample(now) {
            count++;
            if(now-start < 3000) requestAnimationFrame(sample);
            else done({fps:1000*count/(now-start), calls:horse.renderer.info.render.calls,
                       scale:horse.renderer.getPixelRatio()});
          }
          requestAnimationFrame(sample);
        })"""), flush=True)

    start()
    shot('crossroads')
    press('5')
    measure('trail')
    wait('s.x>22')
    press('3')
    wait('s.x>34')
    press('1')
    wait('s.v===0')
    bubble=page.locator('#pip')
    bubble.wait_for()
    first=bubble.inner_text()
    shot('pip')
    press('n')
    assert bubble.inner_text()!=first
    if phone:
        bubble.tap()
    else:
        bubble.click()
    assert 'stable' in bubble.inner_text()
    press('5')
    wait('s.x>60')
    assert not bubble.is_visible()
    wait('s.x>69')
    shot('ascent')
    assert page.evaluate('horse.state.v<10 && horse.PLAYER.animal.group.position.y>3')
    press('Space')
    wait('s.flight?.u>.3')
    wait('!s.flight')
    press('3')
    wait('s.x>95')
    press('1')
    wait('s.v===0')
    shot('summit')
    assert page.evaluate('horse.PLAYER.animal.group.position.y>12.9')
    press('r')
    wait('s.turnTo===null && s.yaw>3')
    shot('valley')
    press('e')
    page.wait_for_timeout(2500)
    shot('examine-hill')
    press('e')
    page.wait_for_timeout(1500)

    # Gallop at the stable's west wall: he must steer round it, never through a stall.
    start()
    place(-30, -80, 0)
    press('5')
    inside = page.evaluate('''() => new Promise(done => {
        let inside = false; const t0 = performance.now();
        (function poll(now) {
            const {x, z} = horse.state;
            inside ||= Math.abs(x) < 8 && Math.abs(x) > 4 && Math.abs(z + 80) < 9;
            now - t0 < 7000 ? requestAnimationFrame(poll) : done(inside);
        })(t0);
    })''')
    shot('stable-wall')
    assert not inside

    # The pond beside the orchard trail blocks him too.
    start()
    place(33, 79, 1.2)
    press('2')
    page.wait_for_timeout(5000)
    press('1')
    wait('s.v===0')
    shot('pond')
    assert page.evaluate('''()=>{const {x,z}=horse.state; return !(Math.abs(x-38)<7.6 && Math.abs(z-65)<5.2)}''')
    start()
    press('q')
    wait('s.turnTo===null && s.yaw>1.5')
    press('5')
    wait('s.z < -49')
    shot('north-stable')
    press('3')
    wait('s.z < -76')
    press('1')
    wait('s.v===0')
    shot('aisle')
    measure('aisle')
    press('4')
    wait('s.z < -96')
    shot('exit')
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
    check(chrome, False)
    check(chrome, True)
    chrome.close()
