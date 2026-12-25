"""Run from site/ against the existing server. Regenerates docs/atlas screenshots."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--use-angle=gl", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: (errors.append(error), print(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(8000)
    page.goto("http://127.0.0.1:8440/")
    page.wait_for_function("Number.isFinite(window.introDone)", timeout=30000)
    gpu = page.evaluate("""()=>{
        const gl = document.querySelector('#c').getContext('webgl2');
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }""")
    print(gpu)
    assert "swiftshader" not in gpu.lower()

    def shot(name):
        page.screenshot(path=f"docs/atlas/{name}.jpg", quality=92)

    def button(text):
        page.locator("#atlas").get_by_role("button", name=text, exact=True).click()

    def ready():
        page.wait_for_selector("#atlas[open] main:not([inert])")

    page.click('[data-g="2"]')
    page.wait_for_function("horse.state.v > 2")
    shot("01-trot")
    page.click("#examine")
    page.wait_for_function("parseFloat(document.querySelector('#atlas')?.style.getPropertyValue('--catalog')) > .49")
    shot("02-transition")
    ready()
    assert page.evaluate("horse.state.v===0 && horse.state.gait===0")
    assert page.locator("#regions button").count() == 736
    shot("03-left")
    page.mouse.move(161, 223)
    page.wait_for_selector("#atlas output:visible")
    assert "Skull" in page.inner_text("#atlas output b")
    page.mouse.move(192, 259)
    page.wait_for_selector("#atlas output:visible")
    shot("04-hover")
    page.mouse.click(192, 259)
    assert "Mandible" in page.inner_text("#facts h2")
    page.keyboard.press("f")
    page.wait_for_timeout(620)
    assert "Mandible" in page.inner_text("#facts h2")
    button("Isolate")
    page.wait_for_timeout(650)
    shot("05-isolate")
    button("Show all")
    page.locator("#atlas input").press_sequentially("femur")
    button("Femur, left")
    page.wait_for_timeout(650)
    shot("06-search")
    button("Isolate region")
    page.wait_for_timeout(650)
    button("Labels")
    assert page.locator(".tag").count() > 1
    shot("07-region")
    button("Show all")
    for view in ["Right", "Cranial", "Caudal", "Dorsal", "Left"]:
        button(view)
        page.wait_for_timeout(620)
        assert page.inner_text("#atlas nav [aria-pressed=true]") == view
        if view == "Dorsal":
            shot("08-dorsal")
    for side in ["left", "right"]:
        page.mouse.move(550, 480)
        page.mouse.down(button=side)
        page.mouse.move(660, 505, steps=8)
        page.mouse.up(button=side)
    page.mouse.wheel(0, -160)
    page.wait_for_timeout(200)
    shot("09-orbit")
    button("Fit")
    page.wait_for_timeout(620)
    assert page.locator("#atlas nav [aria-pressed=true]").count() == 0
    page.fill("#atlas input", "incisor")
    page.locator("#regions button:visible").first.click()
    page.wait_for_timeout(620)
    assert "incisor" in page.inner_text("#facts h2").lower()
    button("Show all")
    button("Skull detail")
    page.wait_for_selector("#facts h2:text('Skull detail')")
    shot("10-ct")
    button("Skeleton")
    button("About this model")
    shot("11-credits")
    button("Close")
    button("← Back to horse")
    page.wait_for_selector("#atlas", state="hidden")
    page.keyboard.press("3")
    page.wait_for_function("horse.state.gait===2 && horse.state.v>2")
    shot("12-return")
    page.keyboard.press("e")
    page.click("#skip")
    ready()
    page.keyboard.press("Escape")
    page.click("#skip")
    page.wait_for_selector("#atlas", state="hidden")
    page.set_viewport_size({"width": 390, "height": 844})
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_timeout(600)
    shot("13-phone")
    page.click("#examine")
    ready()
    shot("14-phone-study")
    assert page.locator("#atlas header").evaluate("el=>el.scrollWidth<=el.clientWidth")
    page.fill("#atlas input", "t9")
    page.locator("#regions button:visible").first.click()
    shot("15-phone-selection")
    button("← Back to horse")
    page.wait_for_selector("#atlas", state="hidden")
    assert not errors, errors
    browser.close()
