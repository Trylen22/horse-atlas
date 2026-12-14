from playwright.sync_api import sync_playwright
S='/home/wavyjones/Desktop/school/personal/horse-atlas/site-bigworld/tests/story.py'
SETUP=open(S).read().split('gpu=p.evaluate("""')[1].split('"""')[0]
O='docs/bigworld/'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--autoplay-policy=no-user-gesture-required'])
    p=b.new_page(viewport={'width':1100,'height':700}); errs=[]; got=[]
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.on('response',lambda r:'sound/pip/' in r.url and got.append(r.status))
    p.goto('http://127.0.0.1:8445/?pip');p.wait_for_function('Number.isFinite(window.introDone)',timeout=60000)
    p.wait_for_selector('#loader',state='hidden');p.evaluate(SETUP)
    p.mouse.click(550,350)
    p.evaluate("async()=>{daylight.set(.4);relocate(-1040,-2340,1.5708);await frames(40);}")
    print('day: pip present',p.evaluate("()=>!!pip.rig"))
    p.evaluate("async()=>{daylight.set(.9);relocate(-1040,-2340,1.5708);await frames(40);}")
    print('night far: pip present',p.evaluate("()=>!!pip.rig"),'bubble hidden',p.evaluate("()=>document.getElementById('pip').hidden"))
    p.evaluate("async()=>{relocate(-1040,-2357,1.5708);await frames(40);}")
    print('journal open first',p.evaluate("()=>!document.getElementById('journal').hidden"),'pip bubble',p.evaluate("()=>!document.getElementById('pip').hidden"))
    p.evaluate("async()=>{document.getElementById('paperClose').click();await frames(10);}")
    print('inside: bubble',p.evaluate("()=>[document.getElementById('pip').hidden,document.querySelector('#pip span').textContent.slice(0,50)]"))
    p.evaluate("async()=>{const {camera,controls}=horse;controls.target.set(-1040,1.1+horse.region.ground(-1040,-2362),-2362);camera.position.set(-1039,horse.region.ground(-1040,-2357)+2.6,-2355.6);controls.update();await frames(5);}")
    p.screenshot(path=O+'pip.png')
    p.evaluate("async()=>{const {camera,controls}=horse;controls.target.set(-1040,2,-2361);camera.position.set(-1040,horse.region.ground(-1040,-2300)+9,-2300);controls.update();await frames(5);}")
    p.screenshot(path=O+'pip-far.png')
    p.keyboard.press('KeyN'); p.wait_for_timeout(300)
    print('after N',p.evaluate("()=>[pip.said,document.querySelector('#pip span').textContent.slice(0,50)]"))
    print('voice files',len(got),set(got),'errors',errs)
    b.close()

    