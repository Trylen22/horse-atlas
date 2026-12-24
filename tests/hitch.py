"""Slow frames riding up to the roadside things and in and out of the stable. Run it alone:
  python3 tests/hitch.py stable|goat|gary|phone|bowl ... [port=8460]"""
import sys
from playwright.sync_api import sync_playwright
port=next((a[5:] for a in sys.argv if a.startswith('port=')),'8460');W=[a for a in sys.argv[1:] if '=' not in a]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);g=b.new_page(viewport=dict(width=1180,height=820));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{port}/index.html',wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.fun&&Number.isFinite(window.introDone)&&dog.ready",timeout=45000)
    g.evaluate("""()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;daylight.playing=false;daylight.set(.42);window.S=horse.PLAYER.animal.state;return import('./story.js').then(({story2:st})=>{st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold','msg-gus','msg-sandra1','balloon','star','crows'])fun.seen[k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable'])fun.seen['nose-'+k]=1;fun.digs.give(['pump','camp','siding','mine','creek','upper','ridge']);fun.seen.bonesShown=1;
      window.G=[];let l=0;const f=t=>{if(l)G.push([t-l,performance.now()]);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)})}""")
    def run(name,do,secs):
        g.evaluate("()=>{G.length=0}");g.evaluate(do);g.wait_for_timeout(int(secs*1000))
        print(name.ljust(16),g.evaluate("()=>{const a=G.map(x=>x[0]);const t0=G[0][1];return a.length+' frames, over 25 ms: '+(G.filter(x=>x[0]>25).map(x=>Math.round(x[0])+'@'+((x[1]-t0)/1000).toFixed(1)).join(' ')||'none')}"),flush=True)
    ride=lambda x,z,tx,tz:f"()=>{{const y=Math.atan2(-({tz}-({z})),{tx}-({x}));placeHorse({x},{z},y);dog.jump({x}-2,{z}+1,y)}}"
    go="()=>{horse.setGait(4,false,true)}"
    J=dict(goat=((-850,-2372),(-668,-2388),"fun.wild.toll.g"),gary=((-640,-1792),(-523,-1707),"fun.wild.gary.him"),bowl=((-790,-760),(-820,-950),"1"),phone=((440,-1010),(632,-993),"1"))
    for n in W:
        if n in J:
            (x,z),(tx,tz),ok=J[n];run(n+' (put there)',ride(x,z,tx,tz),4);run(n+' ride in',go,9);print('   built:',g.evaluate(f"!!({ok})"),g.evaluate("[S.x|0,S.z|0]"));g.evaluate("horse.setGait(0,false,true)");g.wait_for_timeout(800)
        elif n=='stable':
            run('to the barn',"()=>placeHorse(-8,-31,1.57)",3);run('open the stable',"()=>stall.enter()",5);g.wait_for_function("stall.open&&!stall.going");run('along the stalls',"()=>stall.turn(1)",2);run('next stall',"()=>stall.turn(1)",2)
            run('take him out',"()=>stall.leave(stall.at)",6);run('ride him',go,4)
    print(bad);b.close()
