"""Christmas at the farm (yule.js): python3 tests/yule.py [open] [skip] [wear] [out] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820] [coat=black] [t=.8]
out: on an ordinary day in June there is none of it."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['open','wear','skip','out'];W,H=map(int,opt.get('size','1180x820').split('x'))
URL=opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/")
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    bad=[]
    def fresh(q,day=None):
        g=b.new_page(viewport=dict(width=W,height=H));g.on('pageerror',lambda e:bad.append(str(e)[:400]));g.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and bad.append(m.text[:600]))
        if day:g.add_init_script("{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(%s)}static now(){return D.now()}}}"%day)
        g.goto(URL+q,wait_until='domcontentloaded')
        try:g.wait_for_function("window.stall&&'noel' in window&&window.mire&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
        except Exception:print(bad);raise
        g.evaluate("""async([coat,t])=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;const {story2:st}=await import('./story.js');window.st=st;const {VIEWS}=await import('./vista.js');
          st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip','mount'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo','ball','mud','yule'])fun.seen['nose-'+k]=1;
          window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.who+': '+l.text);was=l;},60);daylight.playing=false;daylight.set(+t);if(coat)await stall.wear(coat);}""",[opt.get('coat'),opt.get('t','.8')]);return g
    def go(g):g.evaluate("()=>{placeHorse(-3.2,-23.4,1.3);dog.jump(-6,-20,1);horse.setGait(0,false,true)}");g.wait_for_function("!document.getElementById('parcels').hidden",timeout=20000)
    for k in todo:
        shot=lambda n:O and g.screenshot(path=f'{O}/yule-{n}.png')
        if k=='open':
            g=fresh('?christmas');ev=g.evaluate;ev("()=>{placeHorse(6,-6,2.4);dog.jump(8,-5,2.4)}");g.wait_for_timeout(3500);shot('0');go(g);shot('1');g.locator('#parcels').click();g.wait_for_function("noel.busy&&!film.black",timeout=5000)
            for i,t in enumerate((1700,1500,450,1900,1500,1400,1500)):g.wait_for_timeout(t);shot(f'2{i}')
            g.wait_for_function("!noel.busy",timeout=12000);assert ev("noel.on&&noel.crown.visible&&noel.seat.visible&&fun.seen.antlers===1&&!dog.guide");g.wait_for_timeout(2600);shot('3');g.wait_for_timeout(5500);print('open',ev("said"),'picture',ev("!!album.kept.xmas?.src"))
            ev("()=>{placeHorse(20,-8,0);dog.jump(18,-6,0);horse.setGait(2,false,true)}");g.wait_for_timeout(2500);shot('4');ev("horse.setGait(0,false,true)")
        elif k=='wear':
            go(g);assert 'off' in g.locator('#parcels').inner_text();g.locator('#parcels').click();g.wait_for_timeout(1200);assert not ev("noel.crown.visible") and ev("noel.seat.visible");go(g);g.locator('#parcels').click();g.wait_for_timeout(1500);assert ev("noel.crown.visible");ev("fun.call(true)");g.wait_for_timeout(1200);assert not ev("noel.crown.visible"),'not over the headset';ev("fun.call(false)");print('wear',ev("said.slice(-1)"))
            ev("st.mission.n=3;window.q0=quests.cur");g.close()
        elif k=='skip':
            g=fresh('?christmas');ev=g.evaluate;go(g);g.locator('#parcels').click();g.wait_for_timeout(1900);g.keyboard.press('Escape');g.wait_for_function("!noel.busy",timeout=9000);g.wait_for_timeout(900);print('skip',ev("[I.id,noel.on,film.black,film.scene,fun.seen.yule]"));assert ev("noel.on&&!film.scene&&film.black<.1");g.close()
        elif k=='told':                                                      # a save that is miles away
            g=fresh('?christmas');ev=g.evaluate;ev("()=>{placeHorse(740,-440,0);dog.jump(738,-438,0)}");g.wait_for_function("said.some(l=>/peed/.test(l))",timeout=60000);print('told',ev("said"));shot('told');g.close()
        elif k=='out':
            for day,on in (('2027,5,14',False),('2027,11,23,23,0',False),('2027,11,24',True),('2028,0,1',True),('2028,0,2',False)):
                g=fresh('',day);print(day,g.evaluate("[!!noel,fun.seen.yule??0]"));assert g.evaluate("!!noel")==on;g.close()
    assert not bad,bad;print('yule ok');b.close()
