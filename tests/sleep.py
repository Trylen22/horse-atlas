"""Sleeping till morning and waiting for the train (sleep.js): python3 tests/sleep.py [night] [skip] [wait] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['night','skip','wait'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));ev=g.evaluate
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.bed&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    ev("""async()=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;window.VA=await import('./valley.js');const {VIEWS}=await import('./vista.js');
      const {story2:st}=await import('./story.js');window.st=st;st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome'])fun.seen['nose-'+k]=1}""")
    def shot(n):O and g.screenshot(path=f'{O}/sleep-{n}.png')
    ev("k=>{window.STOP=k}",int(opt.get("stop","0")))
    for k in todo:
        if k in('night','skip'):
            ev("k=>{daylight.playing=true;daylight.set(k==='night'?.9:.06);placeHorse(-905,-1206,.4);dog.jump(-908,-1204,0);horse.setGait(0,false,true)}",k)
            ev("daylight.set(.5)");g.wait_for_timeout(3800);assert ev("bed.offer") is None,'not by day'
            ev("k=>daylight.set(k==='night'?.9:.06)",k);g.wait_for_function("bed.offer==='Sleep till morning'&&!document.getElementById('bed').hidden",timeout=15000);shot(k+'-0')
            if 'webkit' in opt:g.locator('#bed').click()
            else:g.keyboard.press('Enter')
            g.wait_for_function("bed.busy")
            if k=='skip':g.wait_for_timeout(2500);g.keyboard.press('Escape')
            else:
                for i,t in enumerate([4600,3200,2600,2600,2600]):g.wait_for_timeout(t);shot(f'{k}-{i+1}')
                assert ev("I.id")==15
            g.wait_for_function("!bed.busy",timeout=25000);h=ev("daylight.t*24");print(k,'woke at',round(h,2),ev("[fun.seen.slept,I.id,daylight.playing,film.active,film.scene]"),repr(ev("document.getElementById('dream').innerText")));assert 6<h<6.8,h
            g.wait_for_timeout(1500);shot(k+'-up');ev("horse.setGait(1,false,true)");g.wait_for_function("S.v>.6",timeout=9000);print('  up and walking');ev("horse.setGait(0,false,true)");g.wait_for_timeout(1500)
        else:
            q=ev("""()=>{daylight.set(.5);const o=rail.stops[window.STOP??0];let best=null;for(let r=5;r<16&&!best;r+=1.5)for(const k of [-1,1]){const [x,z,f]=rail.race.along2(o.p-24,k*r);if(rail.race.open(x,z)&&bed.room.call(null)!==undefined){best=[x,z,Math.atan2(-f.w,f.u)];break;}}placeHorse(...best);dog.jump(best[0]-2,best[1]+1,0);horse.setGait(0,false,true);return best}""")
            g.wait_for_timeout(1500);ev("rail.resync()");g.wait_for_function("bed.offer==='Wait for the train'",timeout=20000);n=ev("rail.next(S.x,S.z)");print('next',n);shot('wait-0')
            g.keyboard.press('Enter');g.wait_for_timeout(5200);shot('wait-1');g.wait_for_function("!bed.busy",timeout=20000);print('it is',round(ev("daylight.t*24"),2),ev("[rail.away|0,rail.v,rail.stop]"));shot('wait-2')
            g.wait_for_function("rail.stop&&rail.away<40",timeout=60000);g.wait_for_timeout(1500);print('it came: ',ev("[rail.away|0,rail.stop]"),'button',ev("document.getElementById('board').innerText"));shot('wait-3')
    assert not bad,bad;print('sleep ok')
    b.close()
