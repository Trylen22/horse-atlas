"""The pin exam, labels that name only what is in sight, and full screen.
    python3 tests/pin_exam.py [port or url] [webkit] [folder for screenshots]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
arg = sys.argv[1:]; kit = 'webkit' in arg; arg = [a for a in arg if a != 'webkit']
at = arg[0] if arg else '8460'; url = at if at.startswith('http') else f'http://127.0.0.1:{at}/'
out = pathlib.Path(arg[1]) if len(arg) > 1 else None
errors = []
with sync_playwright() as pw:
    import os
    b = pw.webkit.launch(executable_path=os.environ.get('webkit')) if kit else pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
    p = b.new_page(viewport={'width': 1440, 'height': 900}); p.on('pageerror', lambda e: errors.append(str(e)))
    shot = lambda n: out and p.screenshot(path=str(out/f'{n}.png'))
    p.goto(url); p.wait_for_function('Number.isFinite(window.introDone)', timeout=120000)
    p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])', timeout=90000); p.wait_for_timeout(2500)
    btn = lambda n: p.get_by_role('button', name=n, exact=True).first
    state = lambda: p.evaluate("document.querySelector('#atlas').quizState()")
    # labels: surface muscles named, hidden organs not, and more names closer in
    p.click('#labels'); p.wait_for_timeout(500); far = p.locator('.tag:visible').all_inner_texts(); shot('labels'); print(len(far), far[:8])
    assert len(far) > 10 and not any(x in far for x in ('Left lung', 'Stomach', 'Spinal cord')), far
    p.mouse.move(480, 380)
    for _ in range(6): p.mouse.wheel(0, -240); p.wait_for_timeout(90)
    p.wait_for_timeout(700); shot('labels-near'); near = p.locator('.tag:visible').all_inner_texts(); print(len(near), sorted(set(near)-set(far))[:8]); assert set(near) - set(far)
    tag = p.locator('.tag:visible').first; name = tag.inner_text(); tag.click(); p.wait_for_timeout(400); assert name.split(',')[0] in p.inner_text('#facts h2'), (name, p.inner_text('#facts h2')); shot('labels-chosen')
    btn('Show all').click(); p.wait_for_timeout(900); 
    if p.get_attribute('#labels', 'aria-pressed') == 'true': p.click('#labels')
    assert p.locator('.tag').count() == 0
    # pins: one right, one Latin, one wrong, the rest blank
    p.click('#quiz'); p.click('[data-q=pins]'); p.wait_for_timeout(500); pins = state()['pins']; print(pins); shot('pins'); assert 6 <= len(pins) <= 10 and len(set(pins)) == len(pins)
    f = p.locator('.qsheet input'); f.nth(0).fill(pins[0]); f.nth(0).press('Enter'); now = p.evaluate("document.activeElement.outerHTML.slice(0,120)"); assert 'Name of pin 2' in now, now
    f.nth(1).fill(pins[1].upper()); f.nth(2).fill('zebra'); btn('Check the sheet').click(); p.wait_for_timeout(300); shot('pins-marked')
    assert state()['score'] == 2 and state()['asked'] == len(pins), state(); assert p.locator('.qsheet li.right').count() == 2 and pins[2] in p.inner_text('.qsheet li:nth-child(3)')
    p.click('.qsheet li:nth-child(3) > button'); p.wait_for_timeout(200); shot('pins-lit')
    p.click('[data-q=pins2]'); p.wait_for_timeout(400); again = state()['pins']; print(again); assert not set(again) & set(pins), set(again) & set(pins)
    # turned round: the old pins fade, and new ones come from that side
    p.mouse.move(500, 420); p.mouse.down(); p.mouse.move(900, 420, steps=8); p.mouse.up(); p.wait_for_timeout(500); shot('pins-turned'); print('behind', p.locator('#pins .behind').count())
    for subject in ('bone', 'muscle_deep', 'nerve', 'organ', 'lymph', 'hoof', 'synovial'):
        p.select_option('[data-q=subject]', subject); p.wait_for_timeout(500); n = len(state()['pins']); print(subject, n, state()['pins'][:4]); shot('pins-'+subject); assert n >= 3, subject
    p.select_option('[data-q=subject]', 'muscle_sup'); p.select_option('[data-q=region]', 'skull'); p.wait_for_timeout(600); shot('pins-head'); assert len(state()['pins']) >= 4
    p.set_viewport_size({'width': 412, 'height': 915}); p.wait_for_timeout(600); shot('pins-phone')
    p.set_viewport_size({'width': 1440, 'height': 900}); p.click('[data-q=stop]'); p.wait_for_timeout(700); assert p.locator('#pins button').count() == 0
    # full screen
    if p.locator('#full').is_visible():
        p.click('#labels'); p.mouse.move(480, 380); p.mouse.wheel(0, -600); p.wait_for_timeout(600); p.click('#full'); p.wait_for_timeout(700); assert p.locator('.tag:visible').count() > 5; assert p.evaluate("!!(document.fullscreenElement||document.webkitFullscreenElement)"); shot('full'); p.click('#atlas #about'); p.wait_for_timeout(200); assert p.locator('#atlas dialog').is_visible(); btn('Close').click()
        p.click('#full'); p.wait_for_timeout(500); assert not p.evaluate("!!(document.fullscreenElement||document.webkitFullscreenElement)"); p.click('#labels'); print('full screen ok')
    else: print('no full screen here')
    # the cow has them too
    p.click('[data-animal=cow]'); p.wait_for_function("document.querySelector('#atlas[open]')?.getAttribute('aria-label')==='Cow Atlas'", timeout=60000); p.wait_for_timeout(2500)
    p.click('#labels'); p.wait_for_timeout(600); print('cow', p.locator('.tag:visible').all_inner_texts()[:6]); assert p.locator('.tag:visible').count() > 5; p.click('#labels')
    p.click('#quiz'); p.click('[data-q=pins]'); p.wait_for_timeout(500); print(state()['pins']); assert len(state()['pins']) >= 5; shot('cow-pins')
    b.close()
assert not errors, errors
print('ok')
