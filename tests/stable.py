"""The stable (stable.js, guest.js, fireship.js): python3 tests/stable.py [port=8445] [url=] [webkit=path to a launcher] [shots=folder]
Goes in at the barn doors, past every stall, and comes out as a palomino; gallops and jumps him, opens and closes Examine, reloads and is
still him; copies the herd from him; goes back in and leaves as the dog, then as the gelding, then without choosing."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');kit=opt.get('webkit');shots=opt.get('shots')
with sync_playwright() as pw:
    if kit:b=pw.webkit.launch(executable_path=kit);p=b.new_context(viewport=dict(width=1080,height=810),has_touch=True).new_page()
    else:b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1080,height=760))
    err=[];p.on('pageerror',lambda e:err.append(str(e)));p.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and err.append(m.text[:300]));p.set_default_timeout(20000)
    def shot(n):shots and p.screenshot(path=f'{shots}/stable-{n}.jpg',type='jpeg',quality=85)
    def say(*a):print(*a,flush=True)
    def ready():
        p.wait_for_function("window.stall&&window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
        p.evaluate("()=>import('./story.js').then(m=>{window.st=m.story2;st.opened=true;document.getElementById('begin')?.remove();window.S=horse.ANIMALS[0].state;horse.IDLE.auto=false;daylight.pause?.(true)})")
    def enter():
        p.evaluate("placeHorse(-8,-18.5,1.57)");p.wait_for_function("!document.getElementById('stableIn').hidden")
        p.tap('#stableIn') if kit else p.keyboard.press('Enter')
        p.wait_for_function("stall.open");p.wait_for_function("!stall.going")
    def pick(key):
        for _ in range(9):
            at,to=p.evaluate("k=>[stall.at,['own','bay','chestnut','black','grey','palomino','pinto','dog'].indexOf(k)]",key)
            if at==to:break
            (p.tap if kit else p.click)('#stable .next' if to>at else '#stable .prev')
        p.wait_for_timeout(900);assert p.evaluate("stall.at")==to;p.keyboard.press('Enter') if not kit else p.tap('#stable .ride')
        p.wait_for_function("!stall.open&&!stall.going");p.wait_for_function("!film.active")
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));ready()
    t=p.evaluate("[horse.renderer.info.memory.geometries,daylight.t]");enter();shot('in')
    where=p.evaluate("[S.x,S.z,S.time]")
    for i in range(7):p.keyboard.press('ArrowRight');p.wait_for_timeout(120)
    p.wait_for_timeout(900);assert p.evaluate("stall.at")==7 and p.is_disabled('#stable .next');assert p.evaluate("[S.x,S.z,S.time]")==where,'the valley moved'
    shot('dog');pick('palomino');say('out as',p.evaluate("[st.moments.mount,stall.suit.on,S.x,S.z]"));assert p.evaluate("stall.suit.on&&st.moments.mount==='palomino'");shot('out')
    p.evaluate("placeHorse(-20,20,-.6);horse.setGait(4,false,true)");p.wait_for_timeout(2200);v=p.evaluate("S.v");p.keyboard.press('Space');p.wait_for_timeout(350);shot('jump');assert v>7,v
    off=p.evaluate("""()=>{const T=stall.suit.skeleton,A=horse.ANIMALS[0],i=T.bones.findIndex(b=>b.name==='hoofR'),m=T.bones[i].matrixWorld.elements,o=A.B.hoofR.matrixWorld.elements;return [Math.hypot(m[12]-o[12],m[13]-o[13],m[14]-o[14]),A.mesh.layers.mask&1,stall.suit.it.mesh.visible]}""");assert off[0]<.001 and not off[1],off
    p.evaluate("horse.setGait(0)");p.wait_for_timeout(1500)
    p.evaluate("document.getElementById('examine').click()");p.get_by_text('Back to horse').wait_for(state='visible',timeout=90000);p.wait_for_timeout(3200);assert not p.evaluate("stall.suit.on"),'Examine should open his own body';shot('examine')
    p.keyboard.press('Escape');p.wait_for_function("stall.suit.on");p.wait_for_timeout(3200);say('examine ok')
    p.reload();ready();p.wait_for_function("stall.suit?.on");assert p.evaluate("stall.mount")=='palomino';say('still him after a reload')
    enter();assert p.evaluate("stall.at")==5;
    r=p.evaluate("()=>{let hid=0,n=0;stall.room.me.group.traverse(o=>{if(o.isMesh){n++;if(!(o.layers.mask&1))hid++;}});return [n,hid,stall.room.me.hairMeshes.length,horse.ANIMALS[0].mesh.layers.mask&1]}");say('the gelding in his stall, copied while he was a palomino',r);assert r[0]>9 and r[1]==0 and r[3]==0,r
    pick('dog');d=p.evaluate("[dog.active,dog.group.parent===horse.scene,stall.suit.on,!!dog.ride]");assert d==[True,True,True,False],d;shot('asdog')
    p.evaluate("dog.jump(-8,-20,1.57)");p.wait_for_function("!document.getElementById('stableIn').hidden");p.tap('#stableIn') if kit else p.keyboard.press('Enter');p.wait_for_function("stall.open&&!stall.going");assert p.evaluate("stall.at")==7
    pick('own');d=p.evaluate("[dog.active,stall.suit.on,horse.ANIMALS[0].mesh.layers.mask&1,st.moments.mount]");assert d==[False,False,1,'own'],d;say('himself again')
    enter();p.keyboard.press('Escape') if not kit else p.tap('#stable .back');p.wait_for_function("!stall.open&&!stall.going");assert p.evaluate("st.moments.mount==='own'&&!dog.ride&&document.getElementById('stable').hidden")
    assert not err,err[:3];say('stable ok');b.close()
