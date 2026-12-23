"""The pipe behind Orchard Hill and the flat level in it (pipe.js, flat.js): python3 tests/pipe.py [port=8445] [whole] [shots=folder]
Goes in by the button, has the way through in tests/flat-run.txt played to the end (the last third of it, or all of it with
whole), comes back with the ribbon, goes in again and leaves early. While he is down there nothing in the valley may move.
In Safari's engine, by touch: python3 tests/pipe.py land|port|phone (WEBKIT= names another launcher). There he is
played by real touches: two thumbs at once, a slide from one arrow to the other, and the way out in the corner.
node tests/flat.mjs checks the level itself: every jump, a weaker horse, and the four horseshoes."""
import os,re,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');shots=opt.get('shots');mode=next((m for m in ('land','port','phone') if m in sys.argv),None)
RUN=[(' lsr'.index(m[2])-2,bool(m[3])) for m in re.finditer(r'(\d+)([lsr])(j?)',(Path(__file__).parent/'flat-run.txt').read_text()) for _ in range(int(m[1]))]
SETUP="""()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.VV=v;window.st=m.story2;st.opened=true;document.getElementById('begin')?.remove();window.S=horse.ANIMALS[0].state;st.mission={n:2,step:'leads',done:{gus:40}};quests.start();window.said=[];window.D=fun.pipe;
  for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold'])fun.seen[k]=1;for(const k of ['gus','sandra1'])fun.seen['msg-'+k]=1;
  setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},100);
  window.near=()=>{placeHorse(D.PIPE[0]+3.6,D.PIPE[1]-2.6,2.5);dog.jump(D.PIPE[0]+7,D.PIPE[1]-4,2.5)};window.world=()=>[daylight.t,S.x,S.z,S.yaw,S.time,dog.state.x,dog.state.z,st.mare.where].join()})"""
with sync_playwright() as pw:
    err=[]
    if mode:
        b=pw.webkit.launch(executable_path=os.environ.get('WEBKIT'));d=dict(pw.devices[{'land':'iPad Pro 11 landscape','port':'iPad (gen 7)','phone':'iPhone 13'}[mode]]);d.pop('default_browser_type',None);p=b.new_context(**d).new_page()
    else:
        b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1180,height=820))
    p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(40000)
    def shot(n):shots and p.screenshot(path=f'{shots}/pipe-{mode or "keys"}-{n}.jpg',type='jpeg',quality=85)
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready",timeout=60000);p.evaluate(SETUP)
    assert p.locator('#pipeIn').is_hidden()
    p.evaluate("near()");p.wait_for_selector('#pipeIn:not([hidden])');p.wait_for_function("said.some(l=>/hole with sides/.test(l))");p.wait_for_timeout(500);shot('button')
    def go():p.locator('#pipeIn').tap() if mode else p.keyboard.press('Enter')
    def inside():
        p.wait_for_function("D.open",timeout=15000);p.wait_for_timeout(1500)
    hour=p.evaluate("daylight.t");go();inside();before=p.evaluate("world()");shot('in')
    if mode:
        size=p.evaluate("[innerWidth,innerHeight,D.game.size,devicePixelRatio,document.querySelector('#flat canvas').getBoundingClientRect().toJSON()]");c=size[4];print('screen',size[:4],'canvas',round(c['width'],1),round(c['height'],1));assert c['width']>=size[0] and c['height']>=size[1]
        r=p.evaluate("""async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),root=D.game.root,h=D.game.s.h,q=c=>{const r=root.querySelector(c).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]},L=q('.l'),R=q('.r'),J=q('.j'),O=q('.out');
          const ev=(t,id,[x,y])=>(document.elementFromPoint(x,y)??root).dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',bubbles:true,cancelable:true,clientX:x,clientY:y}));
          await w(400);const out={sizes:[L[2],R[2],J[2],O[2]].map(Math.round)};ev('pointerdown',1,R);await w(500);out.right=h.vx;ev('pointerdown',2,J);let up=0;for(let i=0;i<14;i++){await w(40);up=Math.max(up,D.game.L.start.y-h.y)}out.both=[h.vx,up];ev('pointerup',2,J);await w(500);
          ev('pointermove',1,L);await w(700);out.slid=h.vx;ev('pointerup',1,L);await w(500);out.stopped=h.vx;ev('pointerdown',3,J);await w(50);ev('pointerup',3,J);up=0;for(let i=0;i<14;i++){await w(40);up=Math.max(up,D.game.L.start.y-h.y)}out.tap=up;return out}""")
        print('touch',{k:[round(x) for x in v] if isinstance(v,list) else round(v) for k,v in r.items()});assert r['right']>90 and r['both'][0]>90 and r['both'][1]>45 and r['slid']<-60 and abs(r['stopped'])<5 and 12<r['tap']<45 and min(r['sizes'])>=48;shot('touch')
        assert p.evaluate("getSelection().isCollapsed&&scrollY===0&&visualViewport.scale===1")
    else:
        p.keyboard.down('ArrowRight');p.wait_for_timeout(700);v=p.evaluate("D.game.s.h.vx");p.keyboard.press('Space',delay=300);p.keyboard.up('ArrowRight');p.keyboard.press('Digit4');p.keyboard.press('KeyP');assert v>100,v
        p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))");t=p.evaluate("[D.game.paused,D.game.s.t]");p.wait_for_timeout(400);assert t[0] and p.evaluate("D.game.s.t")==t[1];shot('paused')
        p.evaluate("delete document.hidden");p.keyboard.press('KeyA');p.wait_for_timeout(300);assert p.evaluate("!D.game.paused")
    skip=0 if 'whole' in sys.argv else len(RUN)/10-(16 if mode else 24)
    p.evaluate("([run,from])=>{let n=0;D.game.drive(()=>{const [dir,jump]=run[Math.floor(n++/12)]??[0,false];return {dir,jump}},from)}",[RUN,skip]);n=0
    while p.evaluate("D.game.s.win")<0:
        p.wait_for_timeout(4000);n+=1;shot(f'play{n:02}');assert n<30 and p.evaluate("D.game.s.falls")==0,p.evaluate("[D.game.s.t,D.game.s.h.x,D.game.s.falls]")
    print('home in',p.evaluate("[+D.game.s.clock.toFixed(1),D.game.s.carrots]"));p.wait_for_timeout(6500);shot('ribbon');p.wait_for_function("D.game.s.win>12");shot('card')
    after=p.evaluate("world()");assert after==before,(before,after)
    if mode:
        w,h=p.evaluate("[innerWidth,innerHeight]");p.touchscreen.tap(w*.7,h*.6)
    else:p.keyboard.press('Space')
    p.wait_for_function("!D.open&&D.trip?.mode==='out'");p.wait_for_timeout(900);shot('out');p.wait_for_function("!D.trip");kept=p.evaluate("[fun.seen.pipe,!!D.ribbon?.parent,S.crash,film.scene,Math.hypot(S.x-D.PIPE[0],S.z-D.PIPE[1])]");print('kept',kept)
    assert kept[0]['won']==1 and kept[1] and not kept[2] and not kept[3] and kept[4]<4;assert abs(p.evaluate("daylight.t")-hour)<.02
    assert 'won' in p.evaluate("localStorage.getItem('horseAtlasValley1')");p.wait_for_function("said.some(l=>/part wolf/.test(l))",timeout=15000);shot('home');print(p.evaluate("said"))
    p.wait_for_function("!fun.line");p.wait_for_selector('#pipeIn:not([hidden])');go();inside()
    if mode:p.locator('#flat .out').tap()
    else:p.keyboard.press('Escape')
    p.wait_for_function("!D.open&&!D.trip");a=p.evaluate("[S.x,S.z]")
    p.locator('button',has_text='Trot').first.tap() if mode else p.keyboard.press('Digit3');p.wait_for_function("S.v>2.5",timeout=9000);p.wait_for_timeout(1200);z=p.evaluate("[S.x,S.z,S.v,!!S.crash]");assert ((z[0]-a[0])**2+(z[1]-a[1])**2)**.5>2 and not z[3],z
    assert p.locator('#flat').count()==0 and p.evaluate("fun.seen.pipe.been")==2
    p.evaluate("st.mare.where='following';near()");p.wait_for_timeout(700);assert p.locator('#pipeIn').is_hidden()
    assert not err,err;print('pipe ok');b.close()
