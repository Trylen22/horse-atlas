"""Where the brush button must stay away, and brushing him muddy: python3 tests/groom_mud.py [port=8445] [webkit=launcher] [out=prefix] [guards=0]"""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:]);O=opt.get('out');W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));g.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and bad.append(m.text[:400]));ev=g.evaluate
    g.add_init_script("localStorage.horseAtlasCam='chase';localStorage.horseAtlasRidden='1'")
    g.goto(f"http://127.0.0.1:{opt.get('port','8445')}/",wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.mire&&window.brushing&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=80000)
    ev("""async()=>{document.getElementById('begin')?.remove();const {story2:st}=await import('./story.js');window.S=horse.PLAYER.animal.state;st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};
      const {VIEWS}=await import('./vista.js');for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;quests.start();daylight.playing=false;daylight.set(.46);horse.IDLE.auto=false;
      window.go=()=>{placeHorse(-14,-8,1.2);dog.jump(-16,-6.5,1.2);horse.setGait(0,false,true)};go()}""")
    on=lambda:g.wait_for_function("brushing.offered",timeout=12000)
    def off(why):
        g.wait_for_timeout(700);r=ev("()=>{const e=document.getElementById('brushHim'),c=getComputedStyle(e);return [brushing.offered,e.offsetWidth>0&&c.opacity!=='0'&&c.visibility!=='hidden']}");print('away for',why,r,flush=True);assert not r[1],why
    on()
    if 'guards' not in opt or opt['guards']!='0':
        g.evaluate("document.getElementById('takePhoto').click()");g.wait_for_function("photo.open");off('photo');ev("document.querySelector('#photo .shut').click()");g.wait_for_function("!photo.open");on()
        ev("document.getElementById('journal').hidden=false");off('journal');ev("document.getElementById('journal').hidden=true");on()
        ev("film.play({from:{pos:horse.camera.position.clone(),look:horse.controls.target.clone()},secs:60})&&0");off('a camera shot');ev("film.end()");on()
        ev("daylight.set(.9)");ev("placeHorse(-905,-1206,.4)");g.wait_for_function("bed.offer&&!document.getElementById('bed').hidden",timeout=15000);g.wait_for_timeout(600);print('night: both buttons',ev("[brushing.offered,document.getElementById('brushHim').getBoundingClientRect().toJSON(),document.getElementById('bed').getBoundingClientRect().toJSON()]"))
        O and g.screenshot(path=f'{O}'+'-night.png');ev("document.getElementById('bed').click()");g.wait_for_function("bed.busy");off('sleep');g.wait_for_function("!bed.busy",timeout=25000);ev("daylight.set(.46)")
        ev("placeHorse(-8,-18.5,1.57)");g.wait_for_timeout(3000);print('stall',ev("[document.getElementById('stableIn').hidden,S.v,film.active,film.scene,horse.IDLE.id,fun.line,brushing.offered,horse.PLAYER.animal.pos]"),flush=True);g.wait_for_function("!document.getElementById('stableIn').hidden");g.wait_for_timeout(1500);ev("document.getElementById('stableIn').click()");g.wait_for_function("stall.open&&!stall.going");off('the stable');g.keyboard.press('Escape');g.wait_for_function("!stall.open&&!stall.going&&!film.active");ev("go()");on()
    # muddy, and a brush
    ev("()=>{brushing.set(0,1);brushing.fill(255);mire.set(.3,.9)}");g.wait_for_timeout(200);ev("mire.set(1,.9)");g.wait_for_timeout(400);print('shine under mud',ev("brushing.state.k"));assert ev("brushing.state.k")<.05
    O and g.screenshot(path=f'{O}'+'-0.png');ev("brushing.enter()");g.wait_for_timeout(2600);O and g.screenshot(path=f'{O}'+'-1.png')
    at=lambda x,y:ev("([x,y])=>brushing.where(x,y,brushing.state.side*.28)",[x,y]);cl=lambda v:[min(W-6,max(6,v[0])),v[1]]
    def side(rows):
        for y in rows:
            for x0,x1 in ((-.86,-.2),(-.3,.3),(.2,.72)):
                p,q=cl(at(x0,y)),cl(at(x1,y));g.mouse.move(*p);g.mouse.down()
                for i in range(1,15):g.mouse.move(p[0]+(q[0]-p[0])*i/14,p[1]+(q[1]-p[1])*i/14);g.wait_for_timeout(10)
                g.wait_for_timeout(110);g.mouse.up()
    side((1.3,1.2,1.1));g.wait_for_timeout(300);O and g.screenshot(path=f'{O}'+'-2.png');print('part',ev("[brushing.state.share,mire.mud]"));assert ev("mire.mud")>.5
    ev("brushing.fill(255)");side((1.2,));g.wait_for_function("mire.mud===0",timeout=9000);g.wait_for_timeout(900);O and g.screenshot(path=f'{O}'+'-3.png');print('done',ev("[brushing.state,mire.mud,fun.seen.muddy]"));assert not ev("fun.seen.muddy")
    print('bad',bad);assert not bad;b.close()
