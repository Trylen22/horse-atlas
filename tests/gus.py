"""Gus at the mill: he loads near the door, comes out on a trigger, fires a warning shot, then rock salt."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).parent))
URL='http://127.0.0.1:8445/'
OUT=Path('docs/bigworld/gus'); OUT.mkdir(parents=True,exist_ok=True)
SETUP=open(Path(__file__).parent/'story.py').read().split("gpu=p.evaluate(\"\"\"")[1].split('"""')[0]

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    p=b.new_page(viewport={'width':1280,'height':800})
    errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text))
    p.goto(URL+'?gus-test');p.wait_for_function('Number.isFinite(window.introDone)',timeout=60000)
    p.wait_for_selector('#loader',state='hidden')
    p.evaluate(SETUP)
    def cam(x,y,z,tx,ty,tz):
        p.evaluate("""async a=>{const {camera,controls}=horse;controls.minDistance=.2;controls.target.set(a[3],a[4],a[5]);camera.position.set(a[0],a[1],a[2]);controls.update();await frames(6);}""",[x,y,z,tx,ty,tz])
    # Stand 16 m south of the door, facing the mill.
    p.evaluate("async()=>{daylight.set(.42);relocate(-10,-551,1.5708);await frames(30);}")
    p.wait_for_function('window.gus.rig',timeout=30000)
    p.evaluate("()=>{gus.trigger('loiter')}")
    shots={'door':1.2,'stare':4.2,'raise':6.6}
    t0=0
    for name,at in shots.items():
        p.wait_for_timeout(int((at-t0)*1000));t0=at
        cam(-4.5,1.9,-560.5,-10,1.1,-565.6)
        p.screenshot(path=str(OUT/f'{name}.png'))
        print(name,p.evaluate("()=>[gus.state,horse.state.gait,+horse.state.v.toFixed(2)]"),p.evaluate("()=>document.getElementById('say').textContent"))
    p.wait_for_timeout(1500)
    print('after warn',p.evaluate("()=>[gus.state,horse.state.gait,+horse.state.v.toFixed(2),[...horse.story?.clues??[]]]"))
    p.wait_for_function("gus.state==='inside'",timeout=30000)   # going in clears his plan, so wait for the door
    print('back in',p.evaluate("()=>gus.state"))
    # Salt: return, provoke again with a grudge.
    p.evaluate("async()=>{relocate(-10,-551,1.5708);horse.setGait?.(0);await frames(30);gus.trigger('salt')}")
    p.wait_for_timeout(6200)
    cam(-3,2.2,-552,-10,1.2,-561)
    p.screenshot(path=str(OUT/'aim.png'))
    p.wait_for_timeout(1800)
    assert p.evaluate("import('./world.js').then(m=>m.story.clues.has('gus-salted'))"),'no salt fired'
    print('salt',p.evaluate("()=>[gus.state,horse.state.gait,+horse.state.v.toFixed(2),+horse.state.yaw.toFixed(2)]"))
    p.screenshot(path=str(OUT/'bolt.png'))
    p.wait_for_timeout(5000)
    print('after bolt',p.evaluate("()=>[horse.state.gait,+horse.state.v.toFixed(2),Math.hypot(horse.state.x+10,horse.state.z+565.6).toFixed(1)]"))
    print('errors',errs[:5])
    b.close()
