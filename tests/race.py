"""Racing the train (race.js): python3 tests/race.py [where] [win] [lose] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820]
Rides alongside, steering by the line, to the flag: flat out he wins, dawdling he does not."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['win','lose'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));ev=g.evaluate
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.rail&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    ev("""async()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;daylight.playing=false;daylight.set(.42);window.S=horse.PLAYER.animal.state;window.VA=await import('./valley.js');const {VIEWS}=await import('./vista.js');
      const {story2:st}=await import('./story.js');st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome'])fun.seen['nose-'+k]=1;
      window.said=[];setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},100);
      window.starts=()=>{const L=[];for(let q=0;q<rail.length;q+=30)for(const k of [1,-1]){let ok=rail.race.course(q,k)!==null;for(let d=-46;d<30&&ok;d+=2)for(const w of [8,9,10])if(!rail.race.open(...rail.race.along2((q+d+rail.length)%rail.length,k*w)))ok=false;if(ok)L.push([q,k])}return L};
      // steer him along the line, `lat` metres off it, round anything in the way
      window.follow=lat=>{clearInterval(window.F1);window.F1=setInterval(()=>{const r=rail.race,q=(r.on?.q??rail.race.along(window.Q??rail.p).q);window.Q=q;let best=null;
        const k=Math.sign(lat);for(let l=5.5;l<18;l+=.75){let bad=Math.abs(l-Math.abs(window.L??lat))*.8+Math.abs(l-9)*.15;for(let d=2;d<34;d+=2)for(const w of [-1.3,0,1.3])if(!r.open(...r.along2((q+d+rail.length)%rail.length,k*(l+w)).slice(0,2)))bad+=36-d;if(!best||bad<best[0])best=[bad,k*l];}window.L=best[1];
        const t=r.along2(q+9,best[1]),a=Math.atan2(-(t[1]-S.z),t[0]-S.x),e=Math.atan2(Math.sin(a-S.yaw),Math.cos(a-S.yaw));S.steer=Math.max(-1,Math.min(1,e*2.4));},40)}}""")
    if 'where' in todo:
        L=ev("starts()");print(len(L),'places to race from, of',int(ev("rail.length")/30)*2);print(L)
    for k in [t for t in todo if t in('win','lose')]:
        q=ev("k=>{const L=starts();return L[Math.floor(L.length*k)]}",float(opt.get('at','.8' if k=='win' else '.2')));print(k,'from',q)
        ev("""([q,k])=>{rail.put(q-20,10);const [x,z,f]=rail.race.along2(q-34,k*9);window.Q=q-34;window.L=undefined;placeHorse(x,z,Math.atan2(-f.w,f.u));dog.jump(x-3*f.u,z-3*f.w,S.yaw);horse.setGait(4,false,true);S.v=10;rail.race.ready();follow(k*9)}""",q)
        if 'why' in todo:
            for _ in range(12):g.wait_for_timeout(700);print(ev("()=>{const r=rail.race,m=r.along(rail.p-14);return [!!r.on,'v',rail.v.toFixed(1),S.v.toFixed(1),'lat',m.lat.toFixed(1),'rel',(m.q-rail.p).toFixed(1),'away',rail.away.toFixed(1),'course',r.course(rail.p,Math.sign(m.lat)),film.active,S.crash?'crash':'',fun.line?.text??'']}"))
        g.wait_for_function("rail.race.on",timeout=15000);g.wait_for_timeout(5000)
        if O:g.screenshot(path=f'{O}/race-{k}-1.png')
        if k=='lose':ev("horse.setGait(3,false,true)")
        g.wait_for_function("document.getElementById('result').classList.contains('on')||!rail.race.on",timeout=70000);g.wait_for_timeout(500)
        if O:g.screenshot(path=f'{O}/race-{k}-2.png')
        t=ev("document.getElementById('result').innerText");print(k,repr(t),ev("[fun.seen.race??0,fun.seen.raced??0]"),ev("said"));assert ('You beat' if k=='win' else 'The train has it') in t,t
        g.wait_for_timeout(3500)
        if O:g.screenshot(path=f'{O}/race-{k}-3.png')
        ev("clearInterval(F1);S.steer=0;horse.setGait(0,false,true)")
    assert not bad,bad;print('race ok')
    b.close()
