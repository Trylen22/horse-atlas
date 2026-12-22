"""He swims: across Willow Creek and back out, floats, and keeps to his depth at the fords. Run from the site root. Serve local files through Playwright's route handler."""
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
    page.on('console',lambda m: errors.append(m.text[:250]) if m.type=='error' else None)
    ev = page.evaluate
    wait = page.wait_for_function
    ev("()=>{"+Path('tests/story.py').read_text().split('gpu=p.evaluate("""()=>{')[1].split('"""')[0])
    # Cross Willow Creek away from its ford. Track the muzzle through both banks.
    ev("""()=>{
      relocate(983,-1310,0);
      window.crossing={minY:Infinity,deep:false,done:false,fall:false};
      function sample(){
        const s=horse.state;
        const muzzle=horse.B.head.localToWorld(new THREE_.Vector3(.337,-.51,0));
        crossing.minY=Math.min(crossing.minY,muzzle.y);
        crossing.deep ||= s.swim===1;
        crossing.fall ||= !!s.fall;
        if(s.x<1008) requestAnimationFrame(sample);
        else crossing.done=true;
      }
      sample();
    }""")
    page.keyboard.press('5')
    wait('crossing.done',timeout=45000)
    assert ev('crossing.deep && !crossing.fall && crossing.minY> -1 && !horse.state.swim'),ev('crossing')
    print('Crossing passed',ev('crossing'),flush=True)
    ev('horse.setGait(0,true,true)')
    wait('horse.state.v===0')
    ev('relocate(-96,-1240,0)')
    wait('horse.state.swim===1')
    stroke = ev('horse.state.stroke')
    wait(f'horse.state.stroke > {stroke+6}')
    page.keyboard.press('Space')
    assert ev('!horse.state.flight && horse.state.x===-96 && horse.PLAYER.animal.group.position.y > -2.33')
    page.keyboard.press('3')
    wait('horse.state.x > -93')
    assert ev('horse.state.swim===1 && horse.state.v<=2.15')
    assert ev('!horse.region.walkable(-96,-1240) && horse.region.walkable(-96,-1240,true)')
    assert ev('horse.region.immersion(0,-560)===0 && horse.region.immersion(920,-1210)===0')
    print('Float, swim and shallow crossings passed')
    assert not errors, errors[:3]
    page.close()

with sync_playwright() as pw:
    verify(pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']),False)
