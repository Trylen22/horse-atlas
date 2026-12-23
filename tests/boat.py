"""Walt's boat on the lake (boat.js): python3 tests/boat.py [port=8445] [url=] [webkit=launcher] [shots=folder]
He swims for the pier, the dog finds the boat and gets in, a fish comes up, and the boat ends on the shore and stays there."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);shots=opt.get('shots');kit=opt.get('webkit')
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=kit) if kit else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1180,height=820));err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(40000)
    ready=lambda:p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    p.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"));ready()
    def shot(n):shots and p.screenshot(path=f'{shots}/boat-{n}.jpg',type='jpeg',quality=85)
    p.evaluate("""()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.VV=v;window.st=m.story2;st.opened=true;window.S=horse.PLAYER.animal.state;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();window.said=[];
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold','msg-gus','msg-sandra1','stone','marks','notice','crows','balloon','star','dogswam','duckpaid'])fun.seen[k]=1;st.moments.duck=1;
      daylight.playing=false;daylight.set(.45);placeHorse(-312,-1160,-.54);dog.jump(-315,-1160,-.54);
      setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},80);
      window.go=setInterval(()=>{if(S.gait!==2)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit3',key:'3',bubbles:true}));const e=Math.atan2(-(-1024-S.z),-99-S.x)-S.yaw,a=Math.atan2(Math.sin(e),Math.cos(e));S.steer=Math.abs(a)>.05?Math.sign(a)*.6:0;},60)})""")
    p.wait_for_function("fun.rower.o.mode==='seen'",timeout=60000);p.wait_for_timeout(3000);shot('seen')
    for _ in range(24):
        p.wait_for_timeout(1000);r=p.evaluate("()=>{const o=fun.rower.o;return [o.mode,+Math.hypot(o.x-S.x,o.z-S.z).toFixed(1),+Math.hypot(o.x-dog.state.x,o.z-dog.state.z).toFixed(1),+dog.state.v.toFixed(1),+S.v.toFixed(1),!!dog.guide]}")
        if r[0]!='seen':break
        print('  going for it',r,flush=True)
    assert r[0]=='tow',r;p.wait_for_timeout(2600);shot('aboard');p.wait_for_timeout(9000);shot('tow')
    p.wait_for_function("fun.rower.fish",timeout=30000);p.wait_for_timeout(600);shot('leap');p.wait_for_timeout(2200);shot('fish');p.wait_for_function("!fun.rower.fish",timeout=30000)
    r=p.evaluate("()=>{const o=fun.rower.o;return {rope:Math.hypot(o.x-S.x,o.z-S.z),dog:Math.hypot(dog.state.x-o.x,dog.state.z-o.z),ride:!!dog.ride}}");print('towing',r,flush=True);assert r['rope']<9 and r['dog']<1.6 and r['ride'],r
    # the rest of the way, from nearer in
    p.evaluate("()=>{const o=fun.rower.o;o.x=-182;o.z=-1083;o.yaw=-.54;placeHorse(-178,-1080,-.54)}");p.wait_for_function("fun.rower.o.mode==='rest'",timeout=70000);p.wait_for_timeout(2500);shot('ashore');p.wait_for_function("!fun.line")
    print(p.evaluate("said"));r=p.evaluate("[fun.rower.o.x,fun.rower.o.z,!!dog.ride,!!dog.guide,st.moments.boat,VV.ground(fun.rower.o.x,fun.rower.o.z)]");print('left',r);assert not r[2] and not r[3] and r[4]
    n=p.evaluate("said.length");assert n==6,n
    p.evaluate("clearInterval(go)");p.reload();ready();p.wait_for_timeout(500);q=p.evaluate("[fun.rower.o.x,fun.rower.o.z,fun.seen.boat]");assert abs(q[0]-r[0])<.05 and abs(q[1]-r[1])<.05 and q[2],q
    assert not err,err;print('boat ok');b.close()
