"""The balloon by the lake (loft.js): python3 tests/loft.py [fly] [story] [edge] [unmet] [rate] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820] [coat=black] [t=.7]
fly: up, steer, geese, land, out. story: a scene takes him out of the air. edge: it turns back at the end of the valley. unmet: not there until they have met."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['fly','story','edge','unmet'];W,H=map(int,opt.get('size','1180x820').split('x'))
URL=opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/")
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    bad=[]
    def fresh(q,day=None):
        g=b.new_page(viewport=dict(width=W,height=H));g.on('pageerror',lambda e:bad.append(str(e)[:400]));g.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and bad.append(m.text[:600]))
        if day:g.add_init_script("{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(%s)}static now(){return D.now()}}}"%day)
        g.goto(URL+q,wait_until='domcontentloaded')
        try:g.wait_for_function("window.stall&&window.loft&&window.mire&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
        except Exception:print(bad);raise
        g.evaluate("""async([coat,t])=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;const {story2:st}=await import('./story.js');window.st=st;const {VIEWS}=await import('./vista.js');
          st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip','mount'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo','ball','mud','yule'])fun.seen['nose-'+k]=1;
          window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.who+': '+l.text);was=l;},60);daylight.playing=false;daylight.set(+t);if(coat)await stall.wear(coat);}""",[opt.get('coat'),opt.get('t','.7')]);return g
    def go(g):
        g.evaluate("()=>{const b=loft.state;placeHorse(b.x+4.4,b.z-1,2.6);dog.jump(b.x+6,b.z,2.6);horse.setGait(0,false,true)}");g.wait_for_function("!document.getElementById('loft').hidden",timeout=30000)
    def up(g):g.keyboard.press('Enter');g.wait_for_function("loft.riding&&!film.black",timeout=9000)
    for k in todo:
        shot=lambda n:O and g.screenshot(path=f'{O}/loft-{n}.png')
        if k=='fly':
            g=fresh('');ev=g.evaluate;ev("()=>{placeHorse(-50,-850,2.4);dog.jump(-48,-849,2.4)}");g.wait_for_timeout(3000);shot('0');go(g);g.wait_for_timeout(1500);shot('1')
            up(g);assert ev("!!dog.ride&&document.body.classList.contains('aloft')");g.wait_for_timeout(2600);shot('2');g.wait_for_timeout(6500);shot('3')
            h0=ev("loft.state.y");g.keyboard.down('KeyW');g.wait_for_timeout(9000);shot('4');g.keyboard.up('KeyW');h1=ev("loft.state.y");assert h1>h0+18,(h0,h1)
            a0=ev("S.yaw");g.keyboard.down('KeyA');g.wait_for_timeout(3000);g.keyboard.up('KeyA');assert abs(ev("S.yaw")-a0)>.5,(a0,ev("S.yaw"))
            ev("daylight.night<.55") and g.wait_for_function("loft.geese",timeout=25000);g.wait_for_timeout(9000);shot('5');g.wait_for_timeout(4000);shot('6')
            b_=g.locator('#loftBar [data-b=down]').bounding_box();g.mouse.move(b_['x']+20,b_['y']+20);g.mouse.down();g.wait_for_timeout(3000);h2=ev("loft.state.y");g.mouse.up();assert h2<h1,(h1,h2)
            assert ev("S.gait===0&&!S.flight&&S.v>4");shot('7')
            g.wait_for_function("!document.querySelector('[data-b=land]').disabled",timeout=60000);g.locator('[data-b=land]').click();g.wait_for_timeout(4000);shot('8');g.wait_for_function("!loft.riding&&!film.black",timeout=60000);g.wait_for_timeout(2500);shot('9')
            print('fly',[round(x) for x in (h0,h1,h2)],ev("said"),ev("[S.x,S.z,Math.hypot(S.x-loft.state.x,S.z-loft.state.z),dog.ride,document.body.classList.contains('aloft'),!!album.kept?.aloft]"));p=ev("[S.x,S.z]")
            g.keyboard.press('KeyW');g.wait_for_timeout(2600);assert ev("S.gait===1&&S.v>.8"),ev("[S.gait,S.v]");d=ev("([x,z])=>Math.hypot(S.x-x,S.z-z)",p);assert d>.8,d;shot('10');g.close()
        elif k=='story':
            g=fresh('');ev=g.evaluate;go(g);up(g);g.wait_for_timeout(9000);y=ev("loft.state.y");ev("film.letterbox(true)");g.wait_for_timeout(500);print('story',round(y),ev("[loft.riding,loft.mode,S.x,S.z,horse.PLAYER.animal.group.position.y]"));assert not ev("loft.riding");assert ev("async()=>{const V=await import('./valley.js');return Math.abs(PLAYERY()-V.height(S.x,S.z))<.6}".replace('PLAYERY()','horse.PLAYER.animal.group.position.y'));ev("film.letterbox(false)");g.wait_for_timeout(600)
            go(g);up(g);g.wait_for_timeout(3000);ev("placeHorse(0,-30,0)");g.wait_for_timeout(500);print('moved',ev("[loft.riding,loft.mode,S.x,S.z]"));g.wait_for_timeout(700);assert ev("!loft.riding&&Math.hypot(S.x,S.z+30)<3&&!S.fall&&!S.crash&&!dog.ride");g.close()
        elif k=='edge':
            g=fresh('');ev=g.evaluate;go(g);up(g);g.wait_for_timeout(7000);low=[]
            for x,z,a in ((1330,-900,0),(-1330,-1500,3.14),(480,-2540,1.57),(480,-1900,1.57),(-295,-2350,1.57),(100,160,-1.57)):
                ev("async([x,z,a])=>{const V=window.V=await import('./valley.js');loft.put(x,Math.max(V.ground(x,z),-1)+20,z,a);}",[x,z,a])
                m=99
                for i in range(40):g.wait_for_timeout(250);m=min(m,ev("loft.state.y-V.ground(loft.state.x,loft.state.z)"))
                r=ev("[loft.riding,loft.state.x,loft.state.z,loft.state.yaw,loft.state.v].map(q=>typeof q==='number'?+q.toFixed(1):q)");print('edge',(x,z),'least',round(m,1),r);low.append((m,r[0]));shot(f'e{len(low)}')
            assert all(q>5 and r for q,r in low),low;g.close()
        elif k=='unmet':
            g=fresh('');ev=g.evaluate;ev("()=>{delete fun.seen.balloon;}");print('unmet, forced',ev("loft.mode"));g.close()
        elif k=='rate':
            g=fresh('');ev=g.evaluate;go(g);up(g);g.keyboard.down('KeyW');g.wait_for_timeout(12000);g.keyboard.up('KeyW');print('rate',ev("()=>new Promise(r=>{const a=[];let l=performance.now();(function f(){const n=performance.now();a.push(n-l);l=n;a.length<400?requestAnimationFrame(f):r((a.sort((x,y)=>x-y),[a[200],a[380],a[396]].map(q=>+q.toFixed(1))))})()})"));g.close()
    assert not bad,bad;print('loft ok');b.close()
