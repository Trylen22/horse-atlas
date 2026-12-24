"""His voice (neigh.js): python3 tests/neigh.py [home] [cows] [sheep] [ridge] [train] [night] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['home','cows','sheep','ridge','train','night','rest'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));ev=g.evaluate
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.voice&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    ev("""async()=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;const {story2:st}=await import('./story.js');window.st=st;const {VIEWS}=await import('./vista.js');
      st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','privy2','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo'])fun.seen['nose-'+k]=1;
      window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.who+': '+l.text);was=l;},60);daylight.playing=true;daylight.set(.42);
      window.go=(x,z,yaw)=>{placeHorse(x,z,yaw);dog.jump(x-2,z+1.5,yaw);horse.setGait(0,false,true)};}""")
    def shot(n):O and g.screenshot(path=f'{O}/neigh-{n}.png')
    def call(k,secs=7):
        ev("said.length=0");g.wait_for_function("!voice.resting&&!fun.line",timeout=30000)
        if 'webkit' in opt or k=='home':g.locator('#neigh').click()
        else:g.keyboard.press('n')
        assert ev("voice.resting"),'he called';g.wait_for_timeout(650);shot(k);g.wait_for_timeout(int(secs*1000));print(k,ev("said"));return ev("said")
    for k in todo:
        if k=='home':
            ev("go(20,-60,.6)");g.wait_for_timeout(1500);call('home',2.6);shot('home2')
            for i in range(2):g.wait_for_function("!voice.resting",timeout=9000);g.keyboard.press('n');g.wait_for_timeout(200)
            g.wait_for_function("!voice.resting",timeout=9000)
            r=0
            for i in range(3):
                g.wait_for_function("!voice.resting",timeout=9000);g.keyboard.press('n');g.wait_for_timeout(300)
                if ev("S.rear>=0||S.pendingRear"):r=1;g.wait_for_timeout(900);shot('rear');break
            assert r,'three in a row and he rears';g.wait_for_timeout(3000);ev("go(-905,-1206,.4)");g.wait_for_timeout(800);ev("horse.setGait(3,false,true)");g.wait_for_function("S.v>4");g.wait_for_function("!voice.resting");g.keyboard.press('n');g.wait_for_timeout(500);shot('canter');assert ev("S.v")>4,'and it does not stop him';ev("horse.setGait(0,false,true)")
        elif k in('cows','sheep'):
            at,x,z,line=('pump',425,-388,'encourage') if k=='cows' else ('fold',-429,-230,'Linda')
            ev(f"go({x+30},{z+30},1)");g.wait_for_function(f"album.game.sites.get('{at}')?.stock?.all?.length",timeout=20000);ev(f"()=>{{const a=album.game.sites.get('{at}').stock.all[1];go(a.x+17,a.z+15,2.4)}}");g.wait_for_timeout(2500)
            s=call(k,8);assert any(line in l for l in s),s
        elif k=='ridge':
            ev("go(-295,-2500,1.2)");g.wait_for_timeout(5000);g.wait_for_function("()=>{window.q=fun.line?0:(window.q??0)+1;return q>260}",timeout=60000);
            for _ in range(4):                                             # (he may have something else to say up here first)
                s=call(k,13)
                if any('four' in l for l in s):break
            assert ev("fun.seen.echo")==1,s
        elif k=='train':
            ev("""()=>{daylight.set(.36);rail.resync()}""");g.wait_for_function("rail.v>1",timeout=90000);ev("()=>{for(let q=60;q<400;q+=10)for(const k of [35,-35,60,-60]){const [x,z]=rail.race.along2(rail.p+q,k);if(rail.race.open(x,z)){go(x,z,1);return}}}");g.wait_for_function("rail.v>1&&rail.away<700",timeout=40000);s=call(k,7);assert any('train' in l for l in s),s
        elif k=='rest':                                                      # everybody else: how each is reached, and that they do answer
            ev("window.heard=[];for(const o of voice.ANSWERS){const go=o.go;o.go=d=>{heard.push(o.id);go(d)}}")
            for id,js in dict(goat="go(-668+14,-2387+12,1)",privy="const p=fun.props.privy;go(p.x+9,p.z+8,1)",crow="const p=fun.props.crow;go(p.x+8,p.z+8,1)",barn="go(6,-6,1)",herd="daylight.set(.8);go(480,-2390,1)",mare="daylight.set(.5);go(-905,-1206,1);Object.assign(st.mare,{x:-880,z:-1180});st.mare.where='following'").items():
                ev("()=>{%s}"%js);g.wait_for_timeout(3500)
                if id=='mare':ev("window.keep=setInterval(()=>Object.assign(st.mare,{x:-880,z:-1180,where:'following'}),5);Object.assign(st.mare,{x:-880,z:-1180,where:'following'});heard.length=0;voice.answer()")
                else:g.wait_for_function("!voice.resting",timeout=9000);ev("heard.length=0;said.length=0");g.keyboard.press('n')
                g.wait_for_timeout(4500);h=ev("heard");print(id,h,ev("said"));assert id in h,(id,h)
            ev("()=>{clearInterval(keep);Object.assign(st.mare,{where:'hollow',x:null,z:null});go(430,-560,.6);delete fun.seen.balloon;fun.wild.hurry()}");g.wait_for_function("fun.wild.ship&&Math.hypot(fun.wild.ship.x-S.x,fun.wild.ship.z-S.z)<200&&!fun.line&&!voice.resting",timeout=40000)
            ev("heard.length=0;said.length=0;voice.call()");g.wait_for_timeout(4000);h=ev("heard");print('balloon',h,ev("said"));assert 'balloon' in h
            g.wait_for_function("!fun.line&&!voice.resting",timeout=30000);ev("()=>{const o=voice.ANSWERS.find(o=>o.id==='duck');o.at=()=>S;heard.length=0;said.length=0;voice.call()}");g.wait_for_timeout(3500);h=ev("heard");print('duck (as if one were on him)',h,ev("said"));assert 'duck' in h
        else:
            ev("daylight.set(.95);go(-880,-560,1.6)");g.wait_for_timeout(1500);s=call(k,6);assert any(l.startswith('Earl') for l in s),s;ev("go(-523,-1640,1.6)");g.wait_for_timeout(1500);s=call('gary',8);assert any('Gary' in l for l in s),s
    assert not bad,bad;print('neigh ok');b.close()
