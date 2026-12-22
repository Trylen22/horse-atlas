"""A new player: Begin, the opening (skipped after a moment, or watched whole with 'watch'), the phone, the rail, the tracks."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
exec((Path(__file__).parent/'story.py').read_text().split('def photos')[0])
STATE="import('./story.js').then(m=>({mission:m.story2.mission,opened:m.story2.opened,evidence:[...m.story2.evidence],where:m.story2.mare.where}))"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--autoplay-policy=no-user-gesture-required"])
    p=b.new_page(viewport=dict(width=1280,height=800));errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(30000)
    p.goto(URL.split('?')[0]+'?opening');p.wait_for_selector('#begin');p.keyboard.press('Enter');p.wait_for_function('show.busy && show.track.currentTime>1')
    if 'watch' in sys.argv:p.wait_for_function('!show.busy',timeout=60000)
    else:p.keyboard.press('Escape')
    p.wait_for_function('quests.on && !show.busy && !film.scene');p.wait_for_timeout(1500)
    s=p.evaluate(STATE);assert s['opened'] and s['mission']['step']=='phone',s
    p.evaluate("placeHorse(-13.6,-20.6,2.3)");p.wait_for_selector('#act:not([hidden])');p.keyboard.press('Enter');p.wait_for_selector('#talk:not([hidden])')
    for _ in range(80):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(120)
    s=p.evaluate(STATE);assert s['mission']['step']=='gap',s
    p.evaluate("placeHorse(5.2,-33.8,1.57)");p.wait_for_selector('#reach:not([hidden])');p.keyboard.press('Enter')
    p.wait_for_function("import('./story.js').then(m=>m.story2.mission.step==='tracks')")
    p.evaluate("""()=>{const s=horse.PLAYER.animal.state;placeHorse(3.3,-39,1.6);const L=quests.tracks.line,N=quests.tracks.length;let u=0;window.__r=setInterval(()=>{
      let b=u,m=1e9;for(let k=u;k<=Math.min(1,u+.1);k+=.004){const q=L.getPointAt(k),d=Math.hypot(q.x-s.x,q.z-s.z);if(d<m){m=d;b=k}}u=b;
      const q=L.getPointAt(Math.min(1,u+9/N)),w=Math.atan2(-(q.z-s.z),q.x-s.x)-s.yaw;s.steer=Math.max(-1,Math.min(1,3*Math.atan2(Math.sin(w),Math.cos(w))))},40)}""")
    p.keyboard.press('5');p.wait_for_function('quests.busy',timeout=70000);p.evaluate('clearInterval(__r)')
    p.wait_for_function('!quests.busy');s=p.evaluate(STATE)
    assert s['mission']['n']==2 and s['where']=='hollow' and 'phone' in s['evidence'],s
    p.wait_for_function("document.getElementById('goal').textContent.includes('mill bridge')");assert not errors,errors
    print('mission ok',round(s['mission']['best']),'s');b.close()
