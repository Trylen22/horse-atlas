"""The wallow by the mill (mud.js): python3 tests/mud.py [roll] [skip] [wash] [talk] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820] [coat=black]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['roll','wash','skip','talk'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:400]));g.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and bad.append(m.text[:500]));ev=g.evaluate
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded')
    try:g.wait_for_function("window.stall&&window.mire&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    except Exception:print(bad);raise
    ev("""async coat=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;const {story2:st}=await import('./story.js');window.st=st;window.V=await import('./valley.js');const {VIEWS}=await import('./vista.js');
      st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip','mount'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo','ball','mud'])fun.seen['nose-'+k]=1;
      window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.who+': '+l.text);was=l;},60);daylight.playing=false;daylight.set(.42);if(coat)await stall.wear(coat);}""",opt.get('coat'))
    def shot(n):O and g.screenshot(path=f'{O}/mud-{n}.png')
    def go():ev("()=>{placeHorse(-27,-540.5,.2);dog.jump(-24,-537,0);horse.setGait(0,false,true)}");g.wait_for_function("!document.getElementById('wallow').hidden",timeout=20000)
    for k in todo:
        if k=='roll':
            go();g.wait_for_timeout(800);shot('0');g.locator('#wallow').click();g.wait_for_function("I.id===16&&I.t>1",timeout=5000);assert ev("mire.mud")==0,'clean until he is in it'
            for t in (1.8,4.6,6.6,8.4,9.8,12.0,12.75,13.2):
                g.wait_for_function(f"I.id!==16||I.t>={t}",timeout=9000);shot(f'{t:04}')
            g.wait_for_function("!mire.busy",timeout=9000);assert ev("mire.mud>.9&&fun.seen.mud===1&&fun.seen.muddy===1&&!dog.guide");g.wait_for_timeout(1500);shot('after');g.wait_for_timeout(1200);print('roll',ev("said"),'picture',ev("!!album.kept.mud?.src"))
        elif k=='skip':
            go();g.locator('#wallow').click();g.wait_for_timeout(2600);g.keyboard.press('Escape');g.wait_for_function("!mire.busy",timeout=9000);print('skip',ev("[I.id,mire.mud,film.black,film.scene]"));assert ev("mire.mud>.9&&I.id===0")
        elif k=='wash':
            ev("()=>{mire.set(1,.5);placeHorse(-42,-551,1.4)}");g.wait_for_timeout(1500);shot('dirty');ev("()=>{const z=[-552,-553,-554,-555,-556].find(z=>V.ground(-42,z)<-1.55)??-556;placeHorse(-42,z,1.4)}");g.wait_for_timeout(5000);print('wading',ev("[V.ground(S.x,S.z),mire.wash,mire.mud]"));shot('wade')
            ev("placeHorse(-42,-560,0)");g.wait_for_function("mire.mud===0",timeout=15000);g.wait_for_timeout(1500);shot('clean');print('clean',ev("said.slice(-1)"));assert ev("!fun.seen.muddy")
        elif k=='talk':
            for name,x,z,r in (('fold',-429,-230,14),('goat',-668,-2387.6,8),('pump',425,-388,14)):
                ev("([x,z,r])=>{mire.set(1,.7);said.length=0;placeHorse(x+r,z+r*.6,0)}",[x,z,r]);g.wait_for_timeout(1500)
                if name!='goat':ev("n=>{const a=horse.activeField.posts.sites.get(n)?.stock?.all?.[0];a&&placeHorse(a.x+7,a.z+3,3.4)}",name)
                g.wait_for_timeout(7000);shot(f'talk-{name}');print(name,ev("said"));assert ev("n=>fun.seen[n]",dict(fold='mudSheep',goat='mudGoat',pump='mudCows')[name]),name
    assert not bad,bad;print('mud ok');b.close()
