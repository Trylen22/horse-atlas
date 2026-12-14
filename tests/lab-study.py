"""The Lab's study view. Run from the site folder with it served on port 8444 (or pass the URL).
Headless Chrome on the real GPU. Writes docs/world/lab-study/.

Plays the Lab, trots, presses E mid-stride (he must freeze where he is), looks from each side, selects terms from
different layers, goes back (he must move again), then checks the horse's own Examine still opens and closes."""
import os, sys, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8444/"
OUT = "docs/world/lab-study"
READY = "dog.study() && dog.study().isOpen && !document.querySelector('#labStudy main').inert"
CLOSED = "!dog.open && !dog.study().isOpen"


def run(browser, mobile):
    tag = "phone" if mobile else "desktop"
    width, height = (390, 844) if mobile else (1400, 860)
    page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=2 if mobile else 1,
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.goto(URL)
    page.wait_for_function("Number.isFinite(window.introDone) && window.dog && window.dog.ready", timeout=90000)
    page.wait_for_selector("#loader", state="hidden", timeout=30000)
    gpu = page.evaluate("""() => { const gl = document.createElement('canvas').getContext('webgl2');
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); }""")
    print(tag, gpu, flush=True)
    assert not any(name in gpu.lower() for name in ["swiftshader", "llvmpipe", "software"])
    page.keyboard.press("Shift"); page.mouse.click(width // 2, height // 2); time.sleep(.5)   # ends the opening camera

    def shot(name):
        time.sleep(.9)
        page.screenshot(path=f"{OUT}/{tag}-{name}.jpg", type="jpeg", quality=86)

    page.evaluate("dog.control(true)"); time.sleep(1.2)
    page.evaluate("dog.setGait(2)"); time.sleep(2.0)
    assert page.evaluate("dog.state.v") > 1.5
    if mobile: page.evaluate("document.getElementById('examine').click()")
    else: page.keyboard.press("KeyE")
    page.wait_for_function("dog.study()", timeout=60000)
    time.sleep(1.1); page.screenshot(path=f"{OUT}/{tag}-scan.jpg", type="jpeg", quality=86)
    page.wait_for_function(READY, timeout=20000)
    a = page.evaluate("({x: dog.state.x, z: dog.state.z, v: dog.state.v, t: dog.state.time, open: dog.open})"); time.sleep(.5)
    b = page.evaluate("({x: dog.state.x, z: dog.state.z, v: dog.state.v, t: dog.state.time})")
    assert a["open"] and a["v"] == 0 and a["x"] == b["x"] and a["t"] == b["t"], (a, b)      # frozen: no time passes for him
    assert page.evaluate("document.querySelectorAll('iframe').length") == 0
    shot("three-quarter")
    if not mobile:
        for view in ["Left", "Front", "Top", "Whole dog", "Head"]:
            page.click(f"#labStudy nav button:text-is('{view}')")
            if view != "Head": shot(view.lower().replace(" ", "-"))

    def select(term, layer, name):
        page.fill("#labStudy input[type=search]", term)
        page.click(f"#labStudy #regions button:not([hidden]):has-text('{term}')")
        time.sleep(.3)
        r = page.evaluate("""() => { const s = dog.study(), t = s.app.byId.get(s.selected);
            return { layer: t.layer, on: s.stage.layers[t.layer].visible, parts: s.stage.selParts.size, marker: !!s.stage.marker }; }""")
        assert r["layer"] == layer and r["on"] and (r["parts"] or r["marker"]), (term, r)
        shot(name)

    select("Frontal bone", "bone", "bone-region")
    select("Infraorbital foramen", "bone", "foramen-pin")
    select("Auriculopalpebral", "nv_sup", "nerve")
    select("Masseter m", "ms_sup", "muscle")
    select("Lingual a", "nv_deep", "deep-artery")
    # the body skeleton: bones of each new section, selected from the catalog like any head term
    sections = page.evaluate("[...new Set(dog.study().app.terms.filter(t => t.body).map(t => t.section))]")
    assert sections == ["Vertebral column", "Ribs and sternum", "Thoracic limb", "Pelvic limb"], sections
    counts = page.evaluate("""() => { const s = dog.study(), n = re => s.body.parts.filter(p => re.test(p.id)).length;
        return { c: n(/^c\\d$/), t: n(/^t\\d+$/), l: n(/^l\\d$/), cd: n(/^cd\\d+$/), ribs: n(/^rib/), sternebrae: n(/^st\\d/), carpals: n(/^carpal-/), tarsals: n(/^tarsal-/) }; }""")
    assert counts == dict(c=7, t=13, l=7, cd=20, ribs=26, sternebrae=8, carpals=14, tarsals=14), counts
    for term, name in [("Thoracic vertebra 11", "body-vertebra"), ("Left rib 6", "body-rib"), ("Left femur", "body-femur"), ("Left accessory carpal", "body-carpal")]:
        select(term, "bone", name)
        assert page.evaluate("dog.study().app.byId.get(dog.study().selected).body && document.querySelector('#labStudy .tag.sel') !== null"), term
    page.fill("#labStudy input[type=search]", "humerus")
    assert page.evaluate("[...document.querySelectorAll('#labStudy #regions button:not([hidden])')].map(b => b.textContent)") == ["Left humerus", "Right humerus"]
    if not mobile:
        page.click("#labStudy nav button:text-is('Whole dog')"); shot("body-whole-dog")
    page.fill("#labStudy input[type=search]", "")
    link = page.evaluate("(() => { const a = document.querySelector('#labStudy #more a'); return [a.href, a.target]; })()")
    assert "canine-head-atlas" in link[0] and link[1] == "_blank"
    if mobile: page.click("#labStudy #return")
    else: page.keyboard.press("Escape")
    page.wait_for_function(CLOSED, timeout=15000)
    page.evaluate("dog.setGait(2)"); time.sleep(2.0)
    c = page.evaluate("({x: dog.state.x, z: dog.state.z, v: dog.state.v})")
    assert c["v"] > 1.5 and abs(c["x"] - a["x"]) + abs(c["z"] - a["z"]) > 1, (a, c)          # he moves again

    # the horse's Examine, unchanged
    page.evaluate("dog.setGait(0)"); time.sleep(.6); page.evaluate("dog.control(false)"); time.sleep(1.5)
    page.evaluate("document.getElementById('examine').click()")
    page.wait_for_function("document.querySelector('#atlas')?.open && !document.querySelector('#atlas main').inert", timeout=60000)
    shot("horse-atlas")
    page.evaluate("document.querySelector('#atlas #return').click()")
    page.wait_for_function("!document.querySelector('#atlas').open", timeout=20000)
    assert not errors, errors
    page.close()
    print(tag, "ok", flush=True)


os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=gl", "--enable-gpu"])
    for mobile in (False, True):
        run(browser, mobile)
    browser.close()
