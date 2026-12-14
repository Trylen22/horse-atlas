"""The Lab's body skeleton in his study view. Run from the site folder with it served on port 8444 (or pass the URL).
Headless Chrome on the real GPU. Writes docs/world/lab-skeleton/.

Standing, at the trot and at the gallop: plays the Lab, presses E mid-stride, and photographs the skeleton alone and
inside the coat from the side, front, top and rear. Then the flow at the gallop: Whole dog, a vertebra, a rib, the
left femur and a carpal bone selected from the catalog, Back, and he runs again. Also checks the bone counts, that
every bone stays with its neighbours in the frozen pose, the frame rate, and the phone layout."""
import os, sys, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8444/"
OUT = "docs/world/lab-skeleton"
READY = "dog.study() && dog.study().isOpen && !document.querySelector('#labStudy main').inert"
GAITS = {"standing": 0, "trot": 2, "gallop": 4}
# camera: [direction to the eye, target (a bone's name or a point), distance]; the frame is his own (z to his nose)
AIM = """([dir, target, dist, coat]) => { const s = dog.study(), THREE = s.camera.position.constructor;
  if (s.shell.visible !== coat) document.querySelector('#labStudy #coat').click();
  const at = typeof target === 'string' ? s.body.parts.find(p => p.id === target).part.sphere.center.clone().applyMatrix4(s.stage.group.matrixWorld) : new THREE(...target);
  s.orbit.target.copy(at); s.camera.position.copy(at).add(new THREE(...dir).setLength(dist)); s.orbit.update(); }"""
FPS = "new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t > 2000) r(n / 2); else requestAnimationFrame(f); }; requestAnimationFrame(f); })"


def open_study(browser, gait, mobile=False):
    width, height = (390, 844) if mobile else (1400, 860)
    page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.goto(URL)
    page.wait_for_function("Number.isFinite(window.introDone) && window.dog && window.dog.ready", timeout=90000)
    page.wait_for_selector("#loader", state="hidden", timeout=30000)
    gpu = page.evaluate("""() => { const gl = document.createElement('canvas').getContext('webgl2');
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); }""")
    assert not any(name in gpu.lower() for name in ["swiftshader", "llvmpipe", "software"]), gpu
    page.keyboard.press("Shift"); page.mouse.click(width // 2, height // 2); time.sleep(.5)
    page.evaluate("dog.control(true)"); time.sleep(1.2)
    play = page.evaluate(FPS)
    if gait:
        page.evaluate(f"dog.setGait({gait})"); time.sleep(3.2 if gait == 4 else 2.0)
        assert page.evaluate("dog.state.v") > (3 if gait == 4 else 1.5)
    if mobile: page.evaluate("document.getElementById('examine').click()")
    else: page.keyboard.press("KeyE")
    page.wait_for_function(READY, timeout=60000)
    return page, errors, play


def joints_hold(page):
    """In the frozen pose each long bone still reaches its neighbours: the gap between the two bones' ends at a
    joint, in metres of the dog."""
    return page.evaluate("""() => { const s = dog.study(), out = {}, V = s.camera.position.constructor;
      const end = (id, key) => { const p = s.body.parts.find(p => p.id === id); return new V(...p.g.userData[key]).multiplyScalar(0.023).applyMatrix4(p.world); };
      for (const side of ['l', 'r']) for (const [a, b] of [['humerus', 'radius'], ['femur', 'tibia']]) out[a + side] = +end(a + side, 'd').distanceTo(end(b + side, 'p')).toFixed(4);
      return out; }""")


def run(browser):
    os.makedirs(OUT, exist_ok=True)
    for name, gait in GAITS.items():
        page, errors, play = open_study(browser, gait)
        page.add_style_tag(content="#labStudy footer small{display:none}")
        clip = dict(x=0, y=0, width=1050, height=860)

        def shot(file, direction, target=(0, .36, 0), dist=2.6, coat=True):
            page.evaluate(AIM, [list(direction), target if isinstance(target, str) else list(target), dist, coat]); time.sleep(.5)
            page.screenshot(path=f"{OUT}/{file}.jpg", type="jpeg", quality=86, clip=clip)

        gaps = joints_hold(page)
        assert max(gaps.values()) < 0.004, gaps
        for view, direction in [("side", (1, .05, 0)), ("front", (0, .05, 1)), ("top", (.001, 1, 0)), ("rear", (0, .1, -1))]:
            shot(f"fit-{name}-{view}", direction)
        if name == "standing":
            for view, direction in [("side", (1, .05, 0)), ("front", (0, .05, 1)), ("three-quarter", (.8, .3, .7)), ("top", (.001, 1, 0))]:
                shot(f"skeleton-{view}", direction, coat=False)
            shot("close-forelimb", (1, .1, .35), "radiusl", .95, False)
            shot("close-pelvis-hindlimb", (1, .1, -.3), "femurl", 1.0, False)
            shot("close-ribcage-thoracic-spine", (1, .25, .1), "rib6l", .8, False)
            shot("close-paw", (1, .5, .6), "metacarpal-3l", .3, False)
            shot("close-neck", (1, .2, .2), "c4", .55, False)
        if name == "gallop":                                   # the flow
            fps = page.evaluate(FPS)
            page.click("#labStudy nav button:text-is('Whole dog')"); time.sleep(1); page.screenshot(path=f"{OUT}/flow-whole-dog.jpg", type="jpeg", quality=86)
            for term, file in [("Thoracic vertebra 11", "vertebra"), ("Left rib 6", "rib"), ("Left femur", "femur"), ("Left accessory carpal", "carpal")]:
                page.fill("#labStudy input[type=search]", term)
                page.click(f"#labStudy #regions button:not([hidden]):has-text('{term}')"); time.sleep(1.2)
                r = page.evaluate("""() => { const s = dog.study(), t = s.app.byId.get(s.selected), tag = document.querySelector('#labStudy .tag.sel');
                    return { body: !!t.body, layer: t.layer, parts: s.stage.selParts.size, label: tag && tag.textContent }; }""")
                assert r["body"] and r["layer"] == "bone" and r["parts"] >= 1 and term in r["label"], (term, r)
                page.screenshot(path=f"{OUT}/flow-selected-{file}.jpg", type="jpeg", quality=86)
            a = page.evaluate("({x: dog.state.x, z: dog.state.z})")
            page.keyboard.press("Escape")
            page.wait_for_function("!dog.open && !dog.study().isOpen", timeout=15000)
            page.evaluate("dog.setGait(4)"); time.sleep(2.5)
            c = page.evaluate("({x: dog.state.x, z: dog.state.z, v: dog.state.v})")
            assert c["v"] > 3 and abs(c["x"] - a["x"]) + abs(c["z"] - a["z"]) > 2, (a, c)
            after = page.evaluate(FPS)
            print(f"fps: play {play:.0f}, study {fps:.0f}, play again {after:.0f}", flush=True)
            assert fps > 45 and after > 45, (fps, after)
        assert not errors, errors
        page.close(); print(name, "ok", gaps, flush=True)
    # phone
    page, errors, _ = open_study(browser, 2, mobile=True)
    page.click("#labStudy nav button:text-is('Whole dog')"); time.sleep(1.2)
    page.screenshot(path=f"{OUT}/phone-whole-dog.jpg", type="jpeg", quality=86)
    page.fill("#labStudy input[type=search]", "Left scapula"); page.click("#labStudy #regions button:not([hidden]):has-text('Left scapula')"); time.sleep(1.3)
    assert page.evaluate("document.querySelector('#labStudy .tag.sel').textContent") == "Left scapula"
    page.screenshot(path=f"{OUT}/phone-selected-scapula.jpg", type="jpeg", quality=86)
    assert not errors, errors
    page.close(); print("phone ok", flush=True)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=gl", "--enable-gpu"])
    run(browser)
    browser.close()
