"""Run from the site root. Serve local files through Playwright's route handler."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

def verify(browser, mobile):
    page = browser.new_page(viewport=dict(width=390 if mobile else 1060, height=760),
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def serve(route):
        file = Path(unquote(urlsplit(route.request.url).path)[1:] or 'index.html')
        if file.is_file() and Path.cwd() in file.resolve().parents:
            return route.fulfill(path=file)
        route.fulfill(status=404)
    page.route('http://localhost/**', serve)
    page.goto('http://localhost/?gus-test', wait_until='domcontentloaded')
    page.wait_for_function('Number.isFinite(window.introDone) && dog.ready', timeout=60000)
    page.set_default_timeout(8000)
    click = page.tap if mobile else page.click
    click('#menuToggle')
    click('#extras summary')
    click('#gusToggle')
    page.wait_for_function('horse.gusPlayer.active')
    page.evaluate('window.startGus = horse.gusPlayer.group.position.clone()')
    if mobile:
        click('[data-g="1"]')
    else:
        page.keyboard.press('w')
    page.wait_for_function('horse.gusPlayer.group.position.distanceTo(startGus) > .5')
    if mobile:
        click('[data-g="0"]')
    else:
        page.keyboard.down('a')
        page.wait_for_function('Math.abs(horse.gusPlayer.state.yaw - horse.state.yaw) > .2')
        page.keyboard.up('a')
        page.keyboard.press('Space')
    page.wait_for_function('horse.gusPlayer.state.v === 0')
    if not mobile:
        for gait in [2, 3, 4]:
            click(f'[data-g="{gait}"]')
            page.wait_for_function(f'horse.gusPlayer.state.v > { [0,0,2,4,5.8][gait] }')
        page.keyboard.press('Space')
        page.wait_for_function('horse.gusPlayer.state.v === 0')
    click('#menuToggle')
    click('[data-as=lab]')
    assert page.evaluate('dog.active && !horse.gusPlayer.group.visible')
    click('[data-as=gus]')
    page.wait_for_function('horse.gusPlayer.active && !dog.active')
    click('#menuToggle')
    click('[data-as=horse]')
    assert page.evaluate('!dog.active && !horse.gusPlayer.active')
    assert page.inner_text('[data-g="2"]') == 'Trot'
    assert page.locator('#playAs .on').count() == 1
    assert not errors, errors
    print('PASS', 'touch' if mobile else 'desktop', flush=True)
    page.close()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--use-angle=gl','--enable-gpu'])
    for mobile in [False, True]:
        verify(browser, mobile)
