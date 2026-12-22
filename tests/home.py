"""Mission 10 from start to finish: python3 tests/home.py [walk|scene|lost] [log] [port=8445]
He rides into the hollow at dusk, meets her, walks away and leads her home on an autopilot that only steers and picks a gait.
walk: every step of the 2.6 km, with the game's clock run fast (each frame is a thirtieth of a second, drawn one time in
thirty). scene: as far as the cleft, then the 'Walk her home' button, in real time. Ends when she is in her stall.
lost: he gallops off and loses her; the aim has to say where she went, and he fetches her again."""
import sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
part=next((a for a in sys.argv[1:] if a in('walk','scene','lost')),'walk')
PORT=next((a[5:] for a in sys.argv if a.startswith('port=')),'8445');OUT=Path('docs/bigworld/missions');OUT.mkdir(parents=True,exist_ok=True)
FAST="""(()=>{let q=[],id=0,t=0,on=false;const real=window.requestAnimationFrame.bind(window),ch=new MessageChannel();window.FRAMES=0;
 ch.port1.onmessage=()=>{const run=q;q=[];if(window.FAST){t+=33.34;FRAMES++;for(const [,f] of run)f(t);if(q.length)ch.port2.postMessage(0);else on=false}else{on=false;for(const e of run)real(f=>e[1](f))}};
 window.requestAnimationFrame=f=>{if(!window.FAST)return real(n=>{t=n;f(n)});q.push([++id,f]);if(!on){on=true;ch.port2.postMessage(0)}return id};})()"""
SETUP="""async()=>{const {trails,passage}=await import('./valley.js'),{story2}=await import('./story.js'),q=await import('./quests.js');
 window.S=horse.PLAYER.animal.state;window.R=horse.region;window.story2=story2;horse.IDLE.auto=false;
 story2.opened=true;story2.mission={n:2,step:'leads',done:{gus:40,flyers:75,course:50,sheep:90,tail:60,ducks:90,storm:70,hay:80}};quests.start();
 const near=(p,a)=>p.reduce((b,q,i)=>Math.hypot(q[0]-a[0],q[1]-a[1])<Math.hypot(p[b][0]-a[0],p[b][1]-a[1])?i:b,0);
 const between=(p,a,b)=>{const i=near(p,a),j=near(p,b);return i<=j?p.slice(i,j+1):p.slice(j,i+1).reverse()};
 const cleft=[];for(let z=-2210;z<=-2036;z+=6)cleft.push([passage(z),z]);cleft.unshift([484,-2240],[482,-2280]);cleft.sort((a,b)=>a[1]-b[1]);   // hollow end first
 const T=trails,far=T[9].at(-1);
 window.IN=q.road([...cleft].reverse().concat([[480,-2316]]));
 window.WAY=q.road([[480,-2316],...cleft.filter(p=>p[1]>-2312),...between(T[7],cleft.at(-1),[352,-1740]).slice(1),...between(T[9],[340,-1709],T[9][0]),
   ...between(T[5],T[9][0],T[5][0]).slice(1),...between(T[0],T[5][0],T[0][0]).slice(1)]);
 window.gaitTo=n=>{if(S.gait!==n)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(n+1),key:''+(n+1),bubbles:true}))};
 window.steer=(x,z,k=2.4)=>{const w=Math.atan2(-(z-S.z),x-S.x)-S.yaw,d=Math.atan2(Math.sin(w),Math.cos(w));S.steer=Math.max(-1,Math.min(1,k*d));return d};
 window.LEG='in';window.LOG=[];window.CARDS=[];let last='',calls=0,wait=0,far0=0;
 window.pilot=dt=>{const c=document.querySelector('#banner'),h=c&&!c.hidden?c.querySelector('h2').textContent+'|'+c.innerText.split('\\n')[0]:'';if(h&&h!==last)CARDS.push(h);last=h;
   const m=oldMare.h,herd=horse.activeField.herd;
   if(LEG==='in'){IN.track(S);const mare=herd.mare,d=mare?Math.hypot(mare.x-S.x,mare.z-S.z):99;
     if(herd.phase==='met'){LEG='wait';wait=0;return}
     if(d<30)steer(mare.x,mare.z);else steer(...IN.at(IN.along+5));
     if(herd.phase!=='approach'||d>5.1)gaitTo(1);else S.steer=0;}
   else if(LEG==='wait'){gaitTo(0);S.steer=0;if((wait+=dt)>2)LEG='home'}
   else if(LEG==='home'){WAY.track(S);
     if(oldMare.homing){LEG='stand';return}
     const gap=m?Math.hypot(m.x-S.x,m.z-S.z):0;far0=Math.max(far0,gap);window.FAR=far0;
     // a player looks back: he waits when she calls
     if(oldMare.waiting||gap>24){window.HELD=(window.HELD||0)+dt;gaitTo(0);S.steer=0;return}
     steer(...WAY.at(WAY.along+(Math.abs(S.x)<20&&S.z>-70?2.5:5)));gaitTo(1);}
   else {if(S.z<-14&&Math.abs(S.x)<9){steer(3,8);gaitTo(1)}else{gaitTo(0);S.steer=0}}};}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"])
    p=b.new_page(viewport=dict(width=960,height=600));errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None);p.set_default_timeout(60000)
    p.add_init_script(FAST);p.goto(f'http://127.0.0.1:{PORT}/');p.wait_for_function("window.quests && Number.isFinite(window.introDone)");p.wait_for_selector('#loader',state='hidden')
    p.evaluate(SETUP);p.evaluate("daylight.playing=true;daylight.set(.78);{const a=IN.at(4),c=IN.at(9);placeHorse(...a,Math.atan2(a[1]-c[1],c[0]-a[0]))}")
    p.wait_for_timeout(1500)
    print('way',p.evaluate("[IN.length,WAY.length].map(Math.round)"),flush=True)
    p.evaluate("""()=>{const r=horse.renderer,draw=r.render.bind(r);let n=0;r.render=(...a)=>{if(!FAST||FRAMES%30===0)return draw(...a)};
      const step=()=>{if(!window.OFF)pilot(1/30);requestAnimationFrame(step)};window.FAST=true;requestAnimationFrame(step)}""")
    t0=time.time();shots=0;last=None;still=0
    def look():return p.evaluate("()=>({leg:LEG,x:+S.x.toFixed(1),z:+S.z.toFixed(1),v:+S.v.toFixed(2),along:Math.round(WAY.along),mare:oldMare.h?[+oldMare.h.x.toFixed(1),+oldMare.h.z.toFixed(1),+oldMare.h.speed.toFixed(2)]:null,where:story2.mare.where,wait:oldMare.waiting,breath:+oldMare.breath.toFixed(2),phase:horse.activeField.herd.phase,hour:+(daylight.t*24).toFixed(2),goal:document.getElementById('goal')?.innerText??'',done:story2.mission.done.home??null,crash:!!S.crash,secs:Math.round(FRAMES/30)})")
    if part=='lost':
        p.wait_for_function("LEG==='home'&&WAY.along>330")
        p.evaluate("window.OFF=true;window.AWAY=setInterval(()=>{WAY.track(S);steer(...WAY.at(WAY.along+9));gaitTo(3)},1)")
        p.wait_for_function("story2.mare.where==='hollow'");p.evaluate("clearInterval(AWAY);gaitTo(0);S.steer=0;daylight.set(.4)");p.wait_for_timeout(900)
        assert 'in the evening' in look()['goal'],look()
        p.evaluate("daylight.set(.8)");p.wait_for_timeout(300);assert 'Fetch her' in look()['goal'] and not p.evaluate("document.getElementById('pin').hidden"),look()
        p.evaluate("{const a=IN.at(4),c=IN.at(9);IN.reset();WAY.reset();placeHorse(...a,Math.atan2(a[1]-c[1],c[0]-a[0]));LEG='in';OFF=false}")
        p.wait_for_function("LEG==='home'&&story2.mare.where==='following'&&WAY.along>60");assert not errors,errors
        print('lost ok');b.close();sys.exit()
    while time.time()-t0<540:
        p.wait_for_timeout(1500);q=look()
        if 'log' in sys.argv:print(round(time.time()-t0),q,errors[:2],flush=True)
        if part=='scene' and q['leg']=='home' and p.locator('#walkHome').is_visible():
            p.evaluate("window.FAST=false;window.OFF=true;S.steer=0");p.wait_for_timeout(300);t1=time.time();p.keyboard.press('y');p.wait_for_function("dawnTales.busy");p.wait_for_function("!dawnTales.busy",timeout=90000)
            print('scene ran',round(time.time()-t1),'s; now at',p.evaluate("[S.x,S.z].map(Math.round)"),flush=True);p.evaluate("import('./quests.js').then(q=>{window.WAY=q.road([[6,-64],[4,-56],[3.25,-40],[3,-23]]);window.OFF=false;window.FAST=true})");part='done'
        if q['done']==1:break
        moved=(q['leg'],q['along'],q['z']);still=still+1 if moved==last and q['leg']!='stand' else 0;last=moved
        if still>14:print('STUCK',q);break
    p.evaluate("window.FAST=false");p.wait_for_timeout(1200);q=look();print('end',q);print('cards',p.evaluate("CARDS"));print('furthest she fell back',p.evaluate("+(window.FAR||0).toFixed(1)"),'m; he stood waiting',p.evaluate("Math.round(window.HELD||0)"),'s; game time',q['secs'],'s; real',round(time.time()-t0),'s')
    p.screenshot(path=str(OUT/f'home-{sys.argv[1] if len(sys.argv)>1 else "walk"}.jpg'),type='jpeg',quality=80)
    assert q['done']==1 and q['where']=='barn' and not errors,errors
    print(sys.argv[1] if len(sys.argv)>1 else 'walk','ok');b.close()
