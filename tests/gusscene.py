"""Gus's scene: python3 tests/gusscene.py [watch|skip] [port=8445]. Plays it by itself (?scene=gus), whole or skipped, and checks
that the horse, the clock, Gus and the camera are given back as they were."""
import sys,time
from playwright.sync_api import sync_playwright
part='skip' if 'skip' in sys.argv else 'watch';PORT=next((a[5:] for a in sys.argv if a.startswith('port=')),'8445')
STATE="[horse.PLAYER.animal.group.visible,film.scene,film.active,gus.state,!!gus.root?.visible,document.getElementById('when').classList.contains('on'),horse.scene.children.length]"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio","--autoplay-policy=no-user-gesture-required"])
    p=b.new_page(viewport=dict(width=1280,height=720));errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None);p.set_default_timeout(40000)
    p.goto(f'http://127.0.0.1:{PORT}/?scene=gus');p.wait_for_selector('#begin');p.wait_for_function("window.quests && Number.isFinite(window.introDone)")
    was=p.evaluate("(()=>{const s=horse.PLAYER.animal.state;return [s.x,s.z,daylight.t]})()");p.click('#begin button')
    p.wait_for_function("document.getElementById('when').classList.contains('on')");t=time.time()
    if part=='skip':p.wait_for_timeout(22000);p.keyboard.press('Escape')
    p.wait_for_function("!quests.morning.busy",timeout=60000);took=time.time()-t;p.wait_for_timeout(1500)
    now=p.evaluate("(()=>{const s=horse.PLAYER.animal.state;return [s.x,s.z,daylight.t]})()");s=p.evaluate(STATE);print(round(took,1),'s',s,was,now)
    assert (took<25 if part=='skip' else 37<took<44),took
    assert s[:6]==[True,False,False,'inside',False,False],s
    assert abs(was[0]-now[0])<1 and abs(was[1]-now[1])<1 and abs(was[2]-now[2])<.02,(was,now)
    assert not errors,errors;print(part,'ok');b.close()
