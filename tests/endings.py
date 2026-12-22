"""The old mare and first light: walk | stayed | left | hollow. Name parts to run only those (they can run side by side)."""
import json,re,sys
from pathlib import Path
src=(Path(__file__).parent/'story.py').read_text()
exec(src.split('def photos')[0])
from playwright.sync_api import sync_playwright

def story(js='{}'):
    return json.loads(p.evaluate("""async js=>{const {story2}=await import('./story.js');
      const {mare,evidence,...o}=JSON.parse(js);Object.assign(story2,o);Object.assign(story2.mare,mare??{});
      for(const e of evidence??[])story2.evidence.add(e);
      return JSON.stringify({mare:story2.mare,ending:story2.ending,day:story2.day,papers:[...story2.papers]})}""",js))
def dawn():
    p.evaluate("daylight.playing=true;daylight.set(.2496)")
def skip():
    p.wait_for_function("dawnTales.busy");p.wait_for_timeout(1500);p.keyboard.press('Escape')
    p.wait_for_function("!dawnTales.busy",timeout=25000)
HOME=json.dumps(dict(mare=dict(where='barn',met=True,halter='carried')))

def walk():
    ride(480,-2307,.74);p.wait_for_timeout(500)
    assert p.evaluate("horse.activeField.herd.horses.length")==6
    story('{"mare":{"met":true}}')
    p.evaluate("void oldMare.take(horse.activeField.herd.release(),horse.PLAYER.animal.state)")
    ride(515,-1990,.74,-1.4);story('{"mare":{"where":"following"}}')
    p.evaluate("void oldMare.put(515,-1995,-1.4);oldMare.crumbs([[515,-1995],[515,-1990]])")
    p.wait_for_selector("#walkHome:not([hidden])");p.keyboard.press('y');skip()
    x,z=p.evaluate("[horse.PLAYER.animal.state.x,horse.PLAYER.animal.state.z]");assert abs(x-6)<1 and abs(z+64)<1,(x,z)
    # Ridden in through the gap, she finds her own stall.
    ride(3,-20,.14,-1.5708)
    p.evaluate("void oldMare.put(2.8,-33.5,-1.5708)")
    p.wait_for_function("oldMare.homing",timeout=8000)
    ride(-20,-10,.14);p.wait_for_function("!oldMare.homing",timeout=60000)
    s=story();assert s['mare']['where']=='barn',s
def stayed():
    ride(-9,-20,.2);story(HOME);p.wait_for_timeout(500);dawn();skip()
    s=story();assert s['ending']=='home-stayed' and s['mare']['where']=='gone',s
    p.wait_for_selector('#journal:not([hidden])');assert 'invoice-stayed' in story()['papers']
def left():
    ride(0,60,.2);story(HOME);p.wait_for_timeout(500);dawn();p.wait_for_timeout(1500)
    s=story();assert s['ending']=='home-left' and not p.evaluate("dawnTales.busy"),s
    dawn();p.wait_for_timeout(1500);assert story()['day']==1
def hollow():
    ride(480,-2318,.8);story('{"evidence":["exam-oct","mare-teeth","journal","letter-pier","bed","calendar"]}')
    p.evaluate("daylight.playing=true;daylight.set(.8)");p.wait_for_timeout(500)
    p.evaluate("daylight.set(.97)");p.wait_for_function("dawnTales.vigil");dawn();skip()
    s=story();assert s['ending']=='hollow' and s['mare']['where']=='down',s
def reset():
    # A finished story puts everything back.
    ride(-9,-20,.4);story(json.dumps(dict(ending='home-left',day=2,mare=dict(where='gone'))))
    p.evaluate("import('./world.js').then(m=>m.saveStory())");p.on('dialog',lambda d:d.accept())
    p.evaluate("document.getElementById('resetStory').click()");p.wait_for_timeout(1500)
    s=story();assert s['ending'] is None and s['mare']['where']=='hollow' and not s['papers'],s

parts=sys.argv[1:] or ['walk','stayed','left','hollow','reset']
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu"])
    for name in parts:
        p=b.new_page(viewport=dict(width=1280,height=800));errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(15000);p.goto(URL);ready()
        globals()[name]();assert not errors,errors
        print(name,'ok',flush=True);p.close()
    b.close()
