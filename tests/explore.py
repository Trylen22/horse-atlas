"""Drive Explore from the crossroads. Uses the existing static server."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import mkdtemp
from playwright.sync_api import sync_playwright

out = Path(mkdtemp(prefix='atlas-explore-'))
print('Test captures', out)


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
        page.wait_for_function('Number.isFinite(window.introDone)')
        assert page.locator('#mapRow .on').get_attribute('data-map') == map_id

    def wait(expr):
        try:
            page.wait_for_function('()=>{const s=horse.state; return '+expr+'}', timeout=18000)
        except Exception:
            shot('failed')
            print(errors)
            raise

    def place(x, z, yaw):
        page.evaluate('''([x,z,yaw])=>{
            Object.assign(horse.state,{x,z,yaw,headF:yaw});
            for (const leg of horse.legs) {
                leg.lock.copy(leg.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw);
                leg.lock.x+=x; leg.lock.z+=z;
                leg.gNow.copy(leg.lock);
            }
        }''', [x, z, yaw])
        page.wait_for_timeout(300)

    def shot(name):
        print(name, "phone" if phone else "desktop", page.evaluate('''()=>{const {x,z,yaw,v}=horse.state;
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
    assert page.locator('#mapRow button').all_text_contents() == ['Farm', 'Open pasture', 'Explore']
    shot('crossroads')
    if phone:
        page.tap('[data-g="4"]')
    else:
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
    page.wait_for_function("document.querySelector('#atlas')?.open && !document.querySelector('#atlas main').inert")
    assert page.locator('#atlas canvas').is_visible()
    shot('examine-hill')
    page.click('#return')
    page.wait_for_function("!document.querySelector('#atlas').open")
    wait('horse.controls.enabled && horse.PLAYER.animal.group.position.y>12.9')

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
    assert not inside and page.evaluate('horse.state.x > -23')

    # The pond beside the orchard trail blocks him too.
    start()
    place(33, 79, 1.2)
    press('2')
    page.wait_for_timeout(5000)
    press('1')
    wait('s.v===0')
    shot('pond')
    assert page.evaluate('''()=>{const {x,z}=horse.state; return !(Math.abs(x-38)<8.6 && Math.abs(z-65)<6)}''')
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
    page.evaluate('daylight.set(.9)')
    wait('daylight.now.lamps === 1')
    assert page.evaluate('''()=>{let lit=0;
        horse.scene.traverse(o=>{if(o.isPointLight && o.intensity>20) lit++});
        return lit===2}''')
    shot('aisle')
    measure('aisle')
    press('4')
    wait('s.z < -96')
    shot('exit')
    # Both rails must trigger full jumps on the centreline, without turning.
    start()
    place(0, 0, 3.141592653589793)
    press('5')
    for rail in (-32, -63):
        wait(f's.x <= {rail}')
        assert page.evaluate('''()=>{const s=horse.state;
            return s.flight?.lift > .3 && Math.abs(s.z)<.02 && Math.abs(s.yaw-Math.PI)<.002}''')
        wait('!s.flight')
    # Keep galloping into the western boundary, checking every frame.
    wait('s.x < -110')
    limit = page.evaluate('''()=>new Promise(resolve=>{
        let furthest=0, start=performance.now();
        function sample(now) {
            const {x,z}=horse.state;
            furthest=Math.max(furthest,Math.abs(x),Math.abs(z));
            if(now-start<5500) requestAnimationFrame(sample);
            else resolve(furthest);
        }
        requestAnimationFrame(sample);
    })''')
    print('Western approach', limit)
    assert 122 < limit <= 148.15
    assert not errors, errors
    page.close()


def run(phone):
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
        try:
            check(chrome, phone)
        finally:
            chrome.close()


if __name__ == '__main__':
    # Independent Chrome sessions keep both viewports foregrounded during the rides.
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(run, [False, True]))
