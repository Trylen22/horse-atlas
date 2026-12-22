"""Run from site/ with the local server on port 8440. Writes docs/ui/."""
from playwright.sync_api import sync_playwright


def verify(browser, width, height, scale):
    mobile = width == 390
    page = browser.new_page(viewport=dict(width=width, height=height),
                            device_scale_factor=scale, is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(15000)
    page.goto("http://127.0.0.1:8440/")
    page.wait_for_selector("#loader", state="hidden", timeout=30000)
    gpu = page.evaluate("""() => {
        const gl = horse.renderer.getContext();
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }""")
    print(width, height, scale, gpu, flush=True)
    assert not any(name in gpu.lower() for name in ["swiftshader", "llvmpipe", "software"])
    click = page.tap if mobile else page.click
    menu = page.locator("#playMenu")

    def shot(name):
        page.screenshot(path=f"docs/ui/{width}x{height}-{name}.jpg", quality=92)

    def full_view():
        assert menu.is_hidden()
        assert page.locator("#c").bounding_box() == dict(x=0, y=0, width=width, height=height)

    full_view()
    shot("play")
    click("#menuToggle")
    assert menu.is_visible() and not page.is_visible("#tack")
    assert menu.bounding_box()["y"] + menu.bounding_box()["height"] < page.locator("#bar").bounding_box()["y"]
    shot("menu")
    page.keyboard.press("Escape")
    full_view()
    click("#menuToggle")
    click("#c", position=dict(x=24, y=300))
    full_view()

    for gait in (1, 2, 3, 4, 0):
        click(f'[data-g="{gait}"]')
        page.wait_for_function(f"horse.state.gait === {gait}")
        assert page.is_visible(f'[data-g="{gait}"].on')
        page.wait_for_timeout(400)
    page.wait_for_function("horse.state.v === 0")
    click("#menuToggle")
    click("#wire")
    page.wait_for_function("horse.PLAYER.animal.xray && !horse.PLAYER.animal.xrayBusy")
    click("#wire")
    assert not page.evaluate("horse.PLAYER.animal.xray")
    click("#extras summary")
    click("#tack")
    page.wait_for_function("horse.PLAYER.animal.riderAdded")
    page.wait_for_selector("#toast.show", state="hidden")
    shot("rider")
    click("#tack")
    page.wait_for_function("!horse.PLAYER.animal.riderAdded")
    click("#extras summary")
    click("#playInfo summary")
    click("#autoQ")
    page.focus("#qGr")
    before = page.input_value("#qGr")
    page.keyboard.press("ArrowUp")
    assert page.evaluate("horse.state.gait === 1")
    assert page.input_value("#qGr") == before
    page.keyboard.press("1")
    click("#autoQ")
    click("#playInfo summary")
    click("#devBtn")
    assert page.is_visible("#bRec")
    assert page.eval_on_selector("#panel", "p => p.scrollWidth <= p.clientWidth")
    click("#devBtn")
    page.wait_for_function("horse.state.v === 0")
    click("#tK")
    page.wait_for_function("horse.state.spookT >= 0")
    click('[data-g="2"]')
    full_view()
    page.wait_for_function("horse.state.spookT < 0")
    click("#menuToggle")
    if mobile:
        click("#examine")
    else:
        page.keyboard.press("e")
    page.wait_for_selector("#atlas[open] main:not([inert])", timeout=30000)
    assert page.locator("#regions button").count() == 177
    shot("examine")
    click("#return")
    page.wait_for_selector("#atlas", state="hidden")
    full_view()
    assert page.evaluate("horse.state.gait === 0 && horse.state.v === 0")
    shot("return")
    page.close()
    assert not errors, errors


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel="chrome", args=["--use-angle=gl", "--enable-gpu"])
    for dimensions in [(1440, 860, 1), (1138, 711, 1.5), (390, 844, 1)]:
        verify(chrome, *dimensions)
    chrome.close()
