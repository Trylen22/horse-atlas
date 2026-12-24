"""The first two minutes of somebody who has never played, on a touch screen: title, opening, control hint, the ringing
phone, and the first call, going on by tapping the picture.  python3 tests/newcomer.py [port=8445] [url=] [webkit=launcher]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a)
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    p=b.new_context(viewport=dict(width=1180,height=820),has_touch=True,is_mobile=True).new_page();p.set_default_timeout(60000);bad=[];p.on('pageerror',lambda e:bad.append(str(e)[:200]))
    p.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/")+'?opening')
    p.wait_for_selector('#begin button');p.wait_for_timeout(1500);p.tap('#begin button');p.wait_for_timeout(6000 if 'long' in sys.argv else 1500)
    for i in range(80):
        if not p.evaluate("show.busy"):break
        if 'long' not in sys.argv:
            p.touchscreen.tap(590,400);k=p.query_selector('text=Skip')
            if k and k.is_visible():k.tap()
        p.wait_for_timeout(700)
    assert not p.evaluate("show.busy")
    p.wait_for_function("document.getElementById('rideHint')?.checkVisibility()",timeout=4000);print('hint: shown after the opening')
    p.evaluate("()=>{window.S=horse.PLAYER.animal.state;placeHorse(-4,-19,Math.atan2(4.6,-12.6))}");p.wait_for_timeout(700);p.tap('#bar [data-g="1"], [data-g="1"]')
    p.wait_for_function("()=>{if(!document.getElementById('stableIn').hidden)window.stableSeen=1;return S.gait===0&&S.v<.1&&Math.hypot(S.x+16.6,S.z+23.6)<5}",timeout=20000)
    assert not p.evaluate("window.stableSeen"),'the stable is offered on the way to the first call'
    r=p.evaluate("()=>{const e=document.getElementById('act'),q=e.getBoundingClientRect();return [e.hidden,q.left,q.top,q.right,q.bottom]}");assert not r[0] and r[1]>0 and r[2]>0 and r[3]<1180 and r[4]<820,r;print('phone: he pulls up, and Answer is on the screen')
    p.tap('#act');lines=set()
    for i in range(120):
        p.wait_for_timeout(250);t=p.evaluate("()=>{const t=document.getElementById('talk');return t&&!t.hidden?t.querySelector('p').textContent:''}")
        if t:lines.add(t[:12])
        n=p.query_selector('#talk nav button')
        if n:n.tap()
        else:p.touchscreen.tap(800,260)
        if lines and p.evaluate("import('./story.js').then(m=>m.story2.mission.step)")=='gap':break
    else:raise AssertionError('the call never ended')
    print('call:',len(lines),'lines, by tapping the picture');assert not bad,bad;print('newcomer ok');b.close()
