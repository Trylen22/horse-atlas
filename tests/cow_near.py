"""Beside a cow at the windpump, E opens the cow's atlas; away from them it opens the horse's.   python3 tests/cow_near.py [port|url] [webkit] [outdir]"""
import os,sys
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; url=next((x for x in a if x.startswith('http')),f"http://127.0.0.1:{next((x for x in a if x.isdigit()),'8464')}/"); wk='webkit' in a; out=next((x for x in a if '/' in x and not x.startswith('http')),None); W=120000
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ['webkit']) if wk and os.environ.get('webkit') else pw.webkit.launch() if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    p=b.new_page(viewport={'width':1280,'height':800}); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.set_default_timeout(W)
    p.goto(url); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); p.wait_for_timeout(1500)
    label=lambda:p.inner_text('#examine').strip(); shot=lambda n:out and p.screenshot(path=f'{out}/{n}.png')
    go="(x,z,yaw)=>{placeHorse(x,z,yaw);dog.jump(x-2,z+1.5,yaw);horse.setGait(0,false,true)}"
    def atlas(kind):
        p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=W); p.wait_for_timeout(700)
        assert p.get_attribute('#atlas[open]','aria-label')==kind,(kind,p.get_attribute('#atlas[open]','aria-label'))
    home=p.evaluate("[horse.PLAYER.animal.state.x,horse.PLAYER.animal.state.z]"); first=label(); assert 'cow' not in first,first
    p.evaluate("(%s)(465,-348,1)"%go); p.wait_for_function("horse.activeField.posts.sites.get('pump')?.stock?.all?.length",timeout=W); p.wait_for_timeout(800)
    near="()=>{const c=horse.activeField.posts.sites.get('pump').stock.all[0];(%s)(c.x+4,c.z+3.2,2.4)}"%go; p.evaluate(near)
    p.wait_for_function("document.querySelector('#examine').innerText.includes('cow')",timeout=20000); p.wait_for_timeout(1200); print(first,'->',label()); shot('beside')
    atlas('Cow Atlas'); print(p.inner_text('#count')); shot('cow')
    p.click('#return'); p.wait_for_selector('#atlas',state='hidden'); p.wait_for_timeout(1200); assert 'cow' in label(),label(); shot('back')
    p.evaluate("([x,z])=>(%s)(x,z,0)"%go,home); p.wait_for_function("!document.querySelector('#examine').innerText.includes('cow')",timeout=20000); assert label()==first,(label(),first)
    atlas('Horse Atlas'); p.click('#return'); p.wait_for_selector('#atlas',state='hidden')
    assert not errs,errs; print('ok'); b.close()
