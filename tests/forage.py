"""Left alone he eats (forage.js): grass, a flower, water.
  python3 tests/forage.py [grass|water] [port=8445] [url=] [webkit=launcher] [shots=folder] [coat=palomino]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['grass','water']
with sync_playwright() as p:
    b=p.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else p.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=1180,height=820));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]))
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    g.evaluate("""async()=>{document.getElementById('begin')?.remove();daylight.playing=false;daylight.set(.42);window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;window.VA=await import('./valley.js');const {VIEWS}=await import('./vista.js');
      const {story2:st}=await import('./story.js');st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome'])fun.seen['nose-'+k]=1;
      window.said=[];const say=()=>{const l=fun.line?.text??fun.line?.[1]??'';if(l&&said.at(-1)!==l)said.push(l);requestAnimationFrame(say)};say();
      window.spot=kind=>{const [cx,cz]=kind==='water'?[0,-560]:VA.places.meadow;for(let r=12;r<120;r+=2)for(let a=0;a<6.28;a+=.2)for(let y=0;y<6.28;y+=.5){const o={x:cx+r*Math.cos(a),z:cz+r*Math.sin(a),yaw:y};
        if(eats.fare(o)!==(kind==='water'?'drink':'graze')||VA.wet(o.x,o.z)||horse.activeField.woods.blocked(o.x,o.z))continue;if(kind==='grass'&&eats.flower(o.x+1.42*Math.cos(y),o.z-1.42*Math.sin(y))===null)continue;return [o.x,o.z,o.yaw]}};
      window.lips=()=>{const v=I.mB.position.clone();I.mB.getWorldPosition(v);return v.y-Math.max(-1,VA.ground(v.x,v.z))}}""")
    if 'coat' in opt:g.evaluate("k=>stall.wear(k)",opt['coat']);g.wait_for_function("stall.suit?.on",timeout=30000)
    # on the bare trail there is nothing to eat
    assert g.evaluate("(()=>{const t=VA.trails[1],[a,b]=t[0],[c,d]=t[1];return eats.fare({x:(a+c)/2,z:(b+d)/2,yaw:Math.atan2(b-d,c-a)})})()") is None
    for k in todo:
        q=g.evaluate("spot",k);g.evaluate("q=>{placeHorse(...q);dog.jump(q[0]-2,q[1]+2,0);I.last=0;I.still=0;I.next=99;I.id=0}",q)
        g.wait_for_function("k=>I.id===(k==='water'?18:17)",arg=k,timeout=15000);g.wait_for_function("I.t>3",timeout=15000)
        low=min(g.evaluate("()=>new Promise(r=>setTimeout(()=>r(lips()),180))") for _ in range(9));print(k,'lips',round(low,2),'m from it');assert -.12<low<.24,low
        if k=='grass':
            g.wait_for_function("eats.held&&I.t>10.6",timeout=20000)
            if O:g.screenshot(path=f'{O}/forage-flower.png')
        elif O:g.screenshot(path=f'{O}/forage-water.png')
        g.wait_for_function("k=>k==='water'?fun.seen.sip:fun.seen.ate&&fun.seen.bloom",arg=k,timeout=20000)
        if k=='water':assert not g.evaluate('!!eats.held'),'the flower should be gone'
        g.keyboard.press('w');g.wait_for_function("!I.id&&S.v>.6",timeout=4000)      # asked to walk, he leaves it
        g.keyboard.press('s');g.wait_for_function("S.v<.1",timeout=6000)
    print(g.evaluate("said"));assert not bad,bad;print('forage ok')
    b.close()
