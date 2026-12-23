"""The small things that happen once: python3 tests/moments.py [port=8445]. Each is set off the way a rider would, says what it should, and only once.
The headset goes on for a call and comes off after."""
import sys
from playwright.sync_api import sync_playwright
PORT=next((a[5:] for a in sys.argv if a.startswith('port=')),'8445')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1180,height=820));e=[]
    p.on('pageerror',lambda x:e.append(str(x)[:300]));p.on('console',lambda m:m.type=='error' and e.append(m.text[:300]))
    p.add_init_script("localStorage.horseAtlasCam='chase';localStorage.horseAtlasRidden='1'")
    p.goto(f'http://127.0.0.1:{PORT}/');p.wait_for_function('Number.isFinite(window.introDone) && dog.ready',timeout=30000);p.wait_for_selector('#loader',state='hidden')
    p.evaluate("""()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;window.S=horse.PLAYER.animal.state;daylight.playing=false;daylight.set(.42);
      window.heard=[];setInterval(()=>{const a=document.getElementById('aside');if(!a.hidden){const t=a.lastChild.textContent;if(heard.at(-1)!==t)heard.push(t);}},100)}""")
    def hear(text,secs=20):
        try:p.wait_for_function("t=>heard.includes(t)",arg=text,timeout=secs*1000)
        except Exception:raise AssertionError(('not said',text,p.evaluate("[heard,S.x,S.z,S.v,fun.seen]")))
        print('said:',text,flush=True)
    front=lambda n,d:p.evaluate("([n,d])=>{const m=fun.props[n],a=m.g.rotation.y;placeHorse(m.x+Math.sin(a)*d,m.z+Math.cos(a)*d,Math.atan2(Math.cos(a),-Math.sin(a)))}",[n,d])
    front('crow',3.4);hear('Oh, that’s much better on you.',12);assert p.evaluate("fun.worn.hat.on && !!fun.worn.hat.g.parent")
    p.wait_for_function("document.getElementById('aside').hidden")
    front('privy',4.6);hear('Occupied.');hear('Still occupied.')
    p.evaluate("placeHorse(425,-374,1.57)");hear('Nobody tell him about the milking.')
    p.wait_for_function("document.getElementById('aside').hidden")
    front('privy',4.6);hear('Have you got any paper? Not one of Walt’s.')
    p.wait_for_function("document.getElementById('aside').hidden")
    p.evaluate("placeHorse(-435,-190,1.57)");hear('That’s a horse, Linda.')
    p.wait_for_function("document.getElementById('aside').hidden",timeout=15000);p.wait_for_timeout(2500);p.evaluate("()=>{placeHorse(20,-90,1.57);dog.jump(18,-88,1.57)}");p.wait_for_timeout(600);p.keyboard.press('2');hear('Do you sniff butt too? Or is that just me?',28)
    p.wait_for_function("!film.active",timeout=9000)
    said=p.evaluate("heard.filter(t=>t.startsWith('Occupied')).length");assert said==1
    # out on somebody else's horse, and back on his own: one remark each, never twice
    p.evaluate("horse.setGait(0,true,true)")
    for key,text in (('palomino','You look like a dessert. I mean that as a friend.'),('own','Oh good, it’s you again. The others don’t share.')):
        p.wait_for_function("document.getElementById('aside').hidden && !film.active",timeout=15000)
        p.evaluate("k=>{fun.seen.mount=k;stall.wear(k);placeHorse(20,-90,1.57);dog.jump(18,-88,1.57)}",key);hear(text,30)
    p.wait_for_function("document.getElementById('aside').hidden && !film.active",timeout=15000);p.wait_for_timeout(3000)
    assert p.evaluate("heard.filter(t=>t.startsWith('You look like a dessert')).length")==1
    p.evaluate("()=>{horse.setGait(0,true,true);quests.start();quests.go('gus')}");p.wait_for_function("fun.worn.headset?.landed");p.wait_for_timeout(500)
    assert p.evaluate("fun.worn.headset.on && !fun.worn.hat.on")
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(100)
    p.wait_for_function("!fun.worn.headset.g.parent && fun.worn.hat.on",timeout=6000)
    p.wait_for_timeout(300);assert p.evaluate("JSON.parse(localStorage.horseAtlasValley1).story2.moments.butt")==1
    assert not e,e[:3];print('moments ok');b.close()
