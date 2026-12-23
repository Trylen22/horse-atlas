"""The Valley Line (train.js): python3 tests/train.py [port=8445] [shots=folder] [webkit=path to a WebKit launcher]
It keeps its timetable, stops short of him and of the dog, cannot be run into badly, takes him for a ride and puts him
down on good ground, and stands aside while the story needs him. With webkit= the button is tapped, not keyed."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');shots=opt.get('shots');kit=opt.get('webkit')
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=kit) if kit else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    p=b.new_context(viewport=dict(width=1180,height=820),has_touch=bool(kit)).new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(60000 if kit else 40000)
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));p.wait_for_function("window.quests&&window.fun&&window.rail&&Number.isFinite(window.introDone)&&dog.ready")
    ev=p.evaluate
    def shot(n):shots and p.screenshot(path=f'{shots}/train-{n}.jpg',type='jpeg',quality=85)
    def press():
        if kit:
            q=p.locator('#board').bounding_box();p.touchscreen.tap(q['x']+q['width']/2,q['y']+q['height']/2)
        else:p.keyboard.press('Enter')
    ev("""()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.VV=v;window.st=m.story2;st.opened=true;window.S=horse.PLAYER.animal.state;st.mission={n:2,step:'leads',done:{gus:40}};quests.start();window.said=[];
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold'])fun.seen[k]=1;for(const k of ['gus','sandra1'])fun.seen['msg-'+k]=1;
      setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},100);
      // where a point `f` ahead of the nose and `r` to the right is, with the nose at q
      window.by=(q,f,r)=>{rail.put(q);rail.update(1e-6);const c=rail.cars[0],k=Math.cos(c.yaw),n=Math.sin(c.yaw);return [c.x+(5.2+f)*k+r*n,c.z-(5.2+f)*n+r*k,c.yaw]};
      // how far the nearest part of him is outside the nearest car
      window.gap=()=>{let w=99;const c=Math.cos(S.yaw),n=Math.sin(S.yaw);for(const k of rail.cars)for(const f of [1.1,0,-1]){const x=S.x+c*f-k.x,z=S.z-n*f-k.z,u=Math.abs(x*k.c-z*k.n)-k.long/2,l=Math.abs(x*k.n+z*k.c)-1.45;w=Math.min(w,Math.max(u,l))}return w}})""")
    # The timetable, from across the valley: it is wherever the clock says.
    ev("placeHorse(260,60,0);dog.jump(257,62,0)");p.wait_for_timeout(1200)
    for t in (.3,.45,.7,.95):
        ev("t=>daylight.set(t)",t);p.wait_for_timeout(1100);d=ev("Math.abs(rail.p-rail.should())");assert min(d,abs(ev("rail.length")-d))<8,(t,d)
    print('keeps time; leaves',ev("rail.times"))
    # He stands on the line, then the dog does.
    ev("()=>{const [x,z,a]=by(3000,0,0);placeHorse(x,z,a+1.5);const [u,w]=by(3000,6,9);dog.jump(u,w,0);rail.put(2930,12.5);window.least=99;window.t0=setInterval(()=>least=Math.min(least,gap()),30)}")
    p.wait_for_function("rail.v<.05",timeout=40000);p.wait_for_timeout(600);shot('waits');r=ev("[least,!!(S.crash||S.fall),3000-rail.p]");print('stopped short of him by',r);assert r[0]>1 and not r[1]
    p.wait_for_function("said.some(l=>/scared of me/.test(l))",timeout=20000)
    ev("()=>{const [x,z,a]=by(3000,0,0);window.D={x,z,yaw:a,v:0};dog.jump(x,z,a);dog.pace=()=>D;const [u,w]=by(3000,4,10);placeHorse(u,w,0);rail.put(2950,12)}")
    p.wait_for_function("rail.v<.05",timeout=30000);r=ev("3000-rail.p");print('and of the dog by',r);assert r>1;ev("dog.pace=null")
    # Flat out into its side: stopped, not hurt, and never inside.
    ev("()=>{const q=3040;rail.put(q);rail.update(1e-6);const c=rail.cars[3];placeHorse(c.x+22*c.n,c.z+22*c.c,c.yaw+Math.PI/2);dog.jump(c.x+26*c.n,c.z+26*c.c,0);rail.put(q-26,11);least=99;window.fast=0;window.t1=setInterval(()=>fast=Math.max(fast,S.v),30);window.t2=setInterval(()=>fast>7&&S.v<.5&&(clearInterval(t2),window.hit=1),30)}")
    for _ in range(4):p.keyboard.press('w')
    p.wait_for_function("window.hit",timeout=20000);p.wait_for_timeout(500);shot('side');r=ev("[least,!!(S.crash||S.fall),fast]");print('ran into it at',r[2],'m/s; nearest',r[0]);assert r[0]>-.25 and not r[1]
    ev("clearInterval(t0);clearInterval(t1)")
    # Up at the Siding, off to the north of it, and down again where he asks.
    ev("()=>{rail.put(rail.stops[0].p);rail.update(1e-6);const f=rail.flat;placeHorse(f.x+4*f.n,f.z+4*f.c,f.yaw);dog.jump(f.x+5.5*f.n-2*f.c,f.z+5.5*f.c+2*f.n,f.yaw)}")
    p.wait_for_function("!rail.ask.hidden",timeout=15000);p.wait_for_timeout(500);shot('siding');press();p.wait_for_function("rail.riding&&!rail.moving");p.wait_for_function("said.some(l=>/I caught it/.test(l))",timeout=20000);shot('aboard')
    # one whole lap with him on it, stepped through quickly: never off his spot
    r=ev("""()=>{const go=rail.length;rail.put(200,9);let far=0,secs=0,was=rail.p,round=0,dts=.05;while(round<go&&secs<900){rail.update(dts);secs+=dts;round+=(rail.p-was+go)%go;was=rail.p;const f=rail.flat;far=Math.max(far,Math.hypot(S.x-f.x,S.z-f.z));if(!rail.riding)break}return [rail.riding,round/go,secs,far]}""");print('a lap aboard',r);assert r[0] and r[1]>=1 and r[3]<1
    ev("rail.put(300,8)");p.wait_for_timeout(4000);r=ev("()=>{const f=rail.flat;return [Math.hypot(S.x-f.x,S.z-f.z),Math.hypot(dog.state.x-f.x,dog.state.z-f.z),VV.height(S.x,S.z)-f.y,rail.riding,rail.v]}");shot('riding');print('riding',r);assert r[0]<1 and r[1]<3 and 1<r[2]<1.5 and r[3]
    press();p.wait_for_function("!rail.riding&&!rail.moving",timeout=40000);p.wait_for_timeout(700);shot('down')
    r=ev("[VV.walkable(S.x,S.z),VV.line.near(S.x,S.z),VV.bank(S.x,S.z),Math.hypot(dog.state.x-S.x,dog.state.z-S.z),!!(S.crash||S.fall),VV.line.deck===null,gap()]");print('down',r);assert r[0] and r[1]>3 and r[2]>2 and r[3]<4 and not r[4] and r[5] and r[6]>.3
    x=ev("[S.x,S.z]");p.keyboard.press('w');p.wait_for_timeout(3000);r=ev("([x,z])=>Math.hypot(S.x-x,S.z-z)",x);print('and walked',r);assert r>1
    # From the halt by the boathouse; then a scene begins while he is over a bridge, and he is put down safely all the same.
    ev("()=>{rail.put(rail.stops[1].p);rail.update(1e-6);const f=rail.flat;placeHorse(f.x+4*f.n,f.z+4*f.c,f.yaw);dog.jump(f.x+5.5*f.n,f.z+5.5*f.c,f.yaw)}")
    p.wait_for_function("!rail.ask.hidden",timeout=15000);p.wait_for_timeout(300);press();p.wait_for_function("rail.riding&&!rail.moving")
    ev("()=>{const b=rail.track.spans.reduce((a,b)=>b.n>a.n?b:a);rail.put((b.i+b.n/2)*rail.length/Math.round(rail.length/2)+46,10)}");p.wait_for_timeout(1200);shot('bridge')
    ev("film.letterbox(true)");p.wait_for_function("!rail.riding",timeout=8000);ev("film.letterbox(false)");p.wait_for_timeout(600)
    r=ev("[VV.walkable(S.x,S.z),VV.line.near(S.x,S.z),VV.bank(S.x,S.z),!!(S.crash||S.fall)]");print('put down for a scene',r);assert r[0] and r[1]>3 and r[2]>2 and not r[3]
    # Walt's car: left across the rails it stops the train, and is moved off them once he is far away; driven at the train, it stays outside.
    ev("()=>{const [x,z,a]=by(3000,0,0);car.put(x,z,a+1.5);const [u,w]=by(3000,0,12);placeHorse(u,w,0);dog.jump(u+2,w,0);rail.put(2950,12)}")
    p.wait_for_function("rail.v<.05",timeout=30000);r=ev("3000-rail.p");print('stopped short of the car by',r);assert r>3
    ev("placeHorse(260,60,0);dog.jump(257,62,0)");p.wait_for_function("VV.line.near(car.car.x,car.car.z)>5",timeout=5000)
    ev("()=>{rail.put(3040);rail.update(1e-6);const c=rail.cars[3];window.sp=[c.x+24*c.n,c.z+24*c.c,c.yaw+Math.PI/2];car.put(...sp);placeHorse(sp[0]+3*c.c,sp[1]-3*c.n,sp[2]);rail.put(3010,0)}")
    p.wait_for_timeout(500);ev("car.getIn()");p.wait_for_function("car.mode==='drive'")
    ev("""()=>{car.put(...sp);rail.put(3004,11);window.least=99;window.fast=0;setInterval(()=>{const c=car.car,co=Math.cos(c.yaw),n=Math.sin(c.yaw);fast=Math.max(fast,c.v);for(const q of rail.cars)for(const f of [2.4,1.2,0,-1.2,-2.4]){const x=c.x+co*f-q.x,z=c.z-n*f-q.z;
      least=Math.min(least,Math.max(Math.abs(x*q.c-z*q.n)-q.long/2,Math.abs(x*q.n+z*q.c)-2.4))}},25)}""")
    p.keyboard.press('5');p.wait_for_timeout(4500);shot('car');r=ev("[fast,least,rail.ask.hidden,car.driving]");print('drove into it at %.1f m/s; nearest %.2f'%tuple(r[:2]));assert r[0]>8 and r[1]>-.5 and r[2] and r[3]
    p.keyboard.press('1');p.wait_for_timeout(1500);ev("car.leave(true)")
    ev("()=>{let t=performance.now();for(let i=0;i<600;i++)rail.update(1/60);window.cost=(performance.now()-t)/600}");print('ms a frame beside it',ev("cost"))
    # It stands aside at the Siding while Juniper is with him (last, because the story then sets the dog to wait by her).
    ev("placeHorse(260,60,0)")
    ev("window.where0=st.mare.where;st.mare.where='following'");p.wait_for_timeout(1300);assert ev("rail.stop==='siding'&&rail.v===0"),'should wait at the Siding'
    ev("st.mare.where=where0;daylight.set(.45)");p.wait_for_timeout(1200);assert ev("rail.v>5"),'should run again'
    kept=ev("[st.moments.trainSeen??0,st.moments.trainStop,st.moments.trainRide]");assert kept[1:]==[1,1],kept
    assert not err,err;print('train ok');b.close()
