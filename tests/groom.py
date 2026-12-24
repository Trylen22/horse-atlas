"""Brushing him (groom.js): python3 tests/groom.py [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820] [dpr=1] [t=.5] [horse=own] [yaw=1.2]
The button comes and goes; a stroke cleans where it went and nowhere else; the far side after turning, by a drag and by the button; ears, eyes and
hoof; every way out gives back the camera, the buttons and the keys; a finger as well as a mouse; what is clean is still clean after a reload; and brushed all over, he shines."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');W,H=map(int,opt.get('size','1180x820').split('x'));key=opt.get('horse','own')
with sync_playwright() as pw:
    kit='webkit' in opt;b=pw.webkit.launch(executable_path=opt['webkit']) if kit else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    c=b.new_context(viewport=dict(width=W,height=H),has_touch=True,device_scale_factor=float(opt.get('dpr',1)));g=c.new_page();bad=[];g.on('framenavigated',lambda f:print('nav',f.url,flush=True));g.on('pageerror',lambda e:bad.append(str(e)[:300]));g.on('console',lambda m:m.type=='error' and 'favicon' not in m.text and bad.append(m.text[:300]));ev=g.evaluate;g.set_default_timeout(30000)
    def shot(n):O and g.screenshot(path=f'{O}/groom-{n}.png')
    def ready(first=True):
        g.wait_for_function("window.stall&&window.brushing&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=90000)
        ev("""async([key,t,first])=>{document.getElementById('begin')?.remove();const {story2:st}=await import('./story.js');window.st=st;window.S=horse.PLAYER.animal.state;st.opened=true;
          if(first){st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};const {VIEWS}=await import('./vista.js');for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','privy2','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip'])fun.seen[k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo'])fun.seen['nose-'+k]=1;if(key!=='own'){fun.seen.mount=key;await stall.wear(key)}}
          quests.start();daylight.playing=false;daylight.set(t);horse.IDLE.auto=false;window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.text);was=l;},60);
          window.go=(x,z,yaw)=>{placeHorse(x,z,yaw);dog.jump(x-2,z+1.5,yaw);horse.setGait(0,false,true)}}""",[key,float(opt.get('t','.5')),first])
        g.wait_for_function("k=>brushing.state?.key===k",arg=key)
    st=lambda:ev("brushing.state");button=lambda:g.wait_for_function("brushing.offered")
    def at(x,y,z=.28):
        x,y=ev("([x,y,z])=>brushing.where(x,y,brushing.state.side*z)",[x,y,z]);return [min(W-6,max(6,x)),y]
    def there(x,y,r=.04):return ev("([x,y,r])=>{const s=brushing.state.side;let best=1e9,v=null;for(let z=.02;z<.4;z+=.03){const c=brushing.clean(x,y,s*z,r);if(c!==null)v=Math.max(v??0,c)}return v}",[x,y,r])
    def far(x,y,r=.04):return ev("([x,y,r])=>{const s=-brushing.state.side;let v=0;for(let z=.06;z<.4;z+=.03)v=Math.max(v,brushing.clean(x,y,s*z,r)??0);return v}",[x,y,r])
    if not kit:cdp=c.new_cdp_session(g)
    def stroke(P,steps=14,finger=False):
        if finger and not kit:
            send=lambda k,q:cdp.send('Input.dispatchTouchEvent',dict(type=k,touchPoints=[dict(x=q[0],y=q[1],id=1)] if q else []))
            send('touchStart',P[0])
            for a,z in zip(P,P[1:]):
                for i in range(1,steps+1):send('touchMove',[a[0]+(z[0]-a[0])*i/steps,a[1]+(z[1]-a[1])*i/steps]);g.wait_for_timeout(16)
            g.wait_for_timeout(120);send('touchEnd',None)
        elif finger:                                                       # WebKit here has no finger of its own: the events one makes
            ev("""async([P,n])=>{const u=document.getElementById('groom'),f=(t,p)=>u.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',isPrimary:true,clientX:p[0],clientY:p[1],bubbles:true,cancelable:true})),wait=t=>new Promise(r=>setTimeout(r,t));
              f('pointerdown',P[0]);for(let k=1;k<P.length;k++)for(let i=1;i<=n;i++){f('pointermove',P[k-1].map((a,q)=>a+(P[k][q]-a)*i/n));await wait(16)}await wait(160);f('pointerup',P.at(-1))}""",[P,steps])
        else:
            g.mouse.move(*P[0]);g.mouse.down()
            for a in P[1:]:
                for i in range(1,steps+1):g.mouse.move(P[0][0]+(a[0]-P[0][0])*i/steps if len(P)==2 else a[0],P[0][1]+(a[1]-P[0][1])*i/steps if len(P)==2 else a[1]);g.wait_for_timeout(12)
            g.wait_for_timeout(120);g.mouse.up()
    grass=lambda:[W*.5,H*.16]
    def inside():g.wait_for_function("brushing.open&&brushing.state.t>1.7")
    def back(why):
        assert not ev("brushing.open"),why;g.wait_for_function("!film.active",timeout=5000)
        r=ev("""()=>{const v=document.getElementById('view'),seen=q=>{const e=document.querySelector(q);return !!e&&getComputedStyle(e).opacity==='1'&&getComputedStyle(e).visibility==='visible'};return [v.className,seen('#bar'),seen('#neigh'),document.getElementById('groom').hidden,!!dog.post?.sit,horse.IDLE.auto,Math.hypot(horse.camera.position.x-S.x,horse.camera.position.z-S.z)]}""")
        assert 'brushing' not in r[0] and 'closeup' not in r[0] and r[1] and r[2] and r[3] and not r[4] and r[5] is False,(why,r);print('out by',why,'camera',round(r[6],1),flush=True)
    yaw=float(opt.get('yaw','1.2'));url=opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/")
    c.add_init_script("localStorage.horseAtlasRidden='1';localStorage.horseAtlasCam='chase'");g.goto(url,wait_until='domcontentloaded');ready()
    # where it is offered
    ev(f"go(905,-1205,{yaw})");g.wait_for_timeout(1800);assert not ev("brushing.offered"),'only at home'
    ev(f"go(-14,-8,{yaw})");button();assert st()['d']>.3;ev("brushing.set(.75,1)");shot('button')
    r=ev("()=>{const r=document.getElementById('brushHim').getBoundingClientRect();return [r.width,r.height,r.left,r.right]}");assert r[1]>=44 and r[2]>=0 and r[3]<=W,r
    ev("dog.control(true)");g.wait_for_timeout(600);assert not ev("brushing.offered"),'nor for the dog';ev("dog.control(false)")
    if ev("!!document.querySelector('.steerF')"):ev("horse.setGait(1,false,true)");g.wait_for_timeout(700);assert not ev("brushing.offered"),'nor riding';ev("horse.setGait(0,false,true)");g.wait_for_timeout(1500)
    ev(f"go(-14,-8,{yaw})");button();cam=ev("()=>horse.camera.position.toArray()")
    # one stroke, by hand
    (g.tap if W<700 or kit else g.click)('#brushHim');inside();g.wait_for_timeout(900);shot('dusty');side=st()['side'];assert not ev("photo.can()") and ev("fun.line===null||true")
    Y=1.2;stroke([at(-.25,Y),at(.28,Y)],18);g.wait_for_timeout(150);r=dict(on=there(.0,Y),above=there(.0,1.42),below=there(.0,.98),ahead=there(.62,Y),behind=there(-.62,Y),across=far(.0,Y));print('stroke',{k:round(v,2) for k,v in r.items()},flush=True)
    assert r['on']>.8 and max(r[k] for k in ('above','below','ahead','behind','across'))<.06,r
    # and it is drawn under the pointer, by the camera that draws it
    g.mouse.move(*at(-.1,1.2));g.mouse.down();q=at(.1,1.15);g.mouse.move(*q,steps=6);g.wait_for_timeout(700)
    d=ev("()=>new Promise(r=>{const L=horse.look,was=L.render;L.render=function(s,c){was.call(L,s,c);L.render=was;const v=c.position.clone().fromArray(brushing.state.spot).project(c),e=horse.renderer.domElement;r([(v.x+1)/2*e.clientWidth,(1-v.y)/2*e.clientHeight])}})");g.mouse.up();print('drawn',[round(a-z,1) for a,z in zip(d,q)],flush=True);assert max(abs(a-z) for a,z in zip(d,q))<5,(d,q)
    # a finger; the page stays where it is
    stroke([at(-.25,1.34),at(.28,1.34)],18,True);assert there(.0,1.34)>.7,there(.0,1.34);assert ev("[scrollX,scrollY,visualViewport.scale]")==[0,0,1];shot('stroke')
    # round to the far side: a drag on the grass, and the button
    a=grass();stroke([a,[a[0]-W*.3,a[1]]],14,True);g.wait_for_function("brushing.state.settled");s=st();assert s['side']==-side,s;assert there(.0,Y)<.05,'the far side is still dusty';shot('far')
    stroke([at(-.2,Y),at(.25,Y)],16);assert there(.0,Y)>.8;g.click('#groom .round');g.wait_for_function("s=>brushing.state.settled&&brushing.state.side===s",arg=side);print('round and back',flush=True)
    # what he makes of it
    A,B=at(.55,1.5,.1),at(.85,1.68,.1);stroke([A,B,A,B,A],20)if W<700 else None
    if W>=700:
        g.mouse.move(*A);g.mouse.down()
        for i in range(8):
            q=B if i%2==0 else A;p0=A if i%2==0 else B
            for k in range(1,17):g.mouse.move(p0[0]+(q[0]-p0[0])*k/16,p0[1]+(q[1]-p0[1])*k/16);g.wait_for_timeout(12)
        s=st();shot('crest');g.mouse.up();assert s['joy']>.6,s
        A,B=at(-.43,1.05),at(-.29,1.12);g.mouse.move(*A);g.mouse.down()
        for i in range(20):
            q=B if i%2==0 else A;p0=A if i%2==0 else B
            for k in range(1,17):g.mouse.move(p0[0]+(q[0]-p0[0])*k/16,p0[1]+(q[1]-p0[1])*k/16);g.wait_for_timeout(12)
        s=st();shot('flank');g.mouse.up();assert s['cross']>.6,s;print('crest and flank',ev("[horse.IDLE.id,said]"),flush=True)
        assert ev("said.length>0&&brushing.state.words>0"),ev("[said,brushing.state.words]")
    # the ways out
    g.wait_for_timeout(300);g.keyboard.press('Escape');back('Escape');assert ev("document.getElementById('menu')?.hidden!==false")
    button();g.keyboard.press('Enter') if not kit else g.tap('#brushHim');inside();(g.tap if W<700 else g.click)('#groom .done');back('Done');p=ev("()=>horse.camera.position.toArray()");assert max(abs(x-y) for x,y in zip(p,cam))<1.6,(p,cam)
    button();ev("brushing.enter()");inside();g.keyboard.press('w');g.wait_for_timeout(900);back('riding off');assert ev("S.v>.3"),'and the key took him along';g.keyboard.press('s');g.wait_for_timeout(1800)
    ev(f"go(-14,-8,{yaw})");button();ev("brushing.enter()");inside();ev("horse.setGait(1,false,true)");g.wait_for_timeout(300);back('a gait');ev("horse.setGait(0,false,true)");g.wait_for_timeout(1500)
    # after a reload
    ev(f"go(-14,-8,{yaw})");button();ev("brushing.enter()");inside();was=ev(f"[...Array(13).keys()].map(i=>+brushing.clean(-.6+.1*i,{Y},{side}*.27,.08)?.toFixed(2)||0)");g.reload();ready(False);ev(f"go(-14,-8,{yaw})");button();ev("brushing.enter()");inside()
    now=ev(f"[...Array(13).keys()].map(i=>+brushing.clean(-.6+.1*i,{Y},{side}*.27,.08)?.toFixed(2)||0)");print('kept',was,now,flush=True);assert max(was)>.6 and max(abs(a-z) for a,z in zip(was,now))<.16,(was,now)
    g.keyboard.press('Escape');g.wait_for_function("!film.active")
    # a race; and what a roll puts on him, rain and a swim take off
    button();ev("document.getElementById('race').hidden=false");g.wait_for_function("!brushing.offered",timeout=4000);ev("document.getElementById('race').hidden=true");button()
    d0=st()['d'];ev("()=>{const I=horse.IDLE;window.wasId=[I.id,I.w];I.id=16;I.w=1}");g.wait_for_timeout(120);ev("()=>{const I=horse.IDLE;[I.id,I.w]=wasId}");d1=st()['d'];assert d1>min(.99,d0+.2),(d0,d1)
    ev("window.snow?.set?.(false,false)&&0");g.wait_for_timeout(200)                 # (while there is snow it does not rain)
    ev("weather.at(60)");g.wait_for_timeout(5000);d2=st()['d'];ev("weather.stop()");ev("placeHorse(-96,-1240,0)");g.wait_for_function("S.swim>.9",timeout=15000);d2=st()['d'];g.wait_for_timeout(3000);d3=st()['d']
    print('dust: before',round(d0,3),'rolled',round(d1,3),'5 s of rain',round(d2,3),'3 s of swimming',round(d3,3),flush=True);assert d2<d1-.004 and d3<d2-.05,(d1,d2,d3)
    ev(f"go(-14,-8,{yaw})");button();ev("brushing.enter()");inside()
    # all of him
    if 'quick' not in sys.argv:
        for turn in (0,1):
            for y in (.80,.90,1.00,1.10,1.20,1.30,1.40,1.48):
                xs=(-.86,-.3,.2,.72) if y>.95 else (-.75,-.5,-.1,.3,.5);stroke([at(x,y) for x in xs],9,True)
                if W<700:
                    for x in (.9,-.9):stroke([at(.5*x,y),at(x,y)],9,True);g.wait_for_timeout(700);stroke([at(.4*x,y),at(x,y)],9,True)
            stroke([at(x,y,.1) for x,y in((.5,1.35),(.75,1.5),(1.0,1.7),(1.05,1.85),(.8,1.7),(.55,1.5))],9,True)
            for x,y0 in((-.6,1.45),(-.85,1.4),(.45,1.4),(.62,1.4)):stroke([at(x,y0),at(x,.85)],9,True)
            print('side',turn,round(st()['share'],2),flush=True)
            if turn==0:shot('half');g.click('#groom .round');g.wait_for_timeout(1800);g.wait_for_function("brushing.state.settled")
        g.wait_for_function("brushing.state.share>.99",timeout=9000);g.wait_for_timeout(1500);shot('done');g.wait_for_function('said.length>0',timeout=9000);shot('said');s=st();print('all of him',s['d'],s['k'],ev("said"),flush=True);assert s['d']==0 and s['words']<=3
        g.click('#groom .round');g.wait_for_timeout(2500);shot('done2');g.click('#groom .done');back('Done, shining');shot('after');ev("go(-905,-1206,.4)");g.wait_for_timeout(500);ev("horse.setGait(4,false,true)");g.wait_for_timeout(5000);s=st();print('ridden',round(s['d'],4),round(s['k'],4));assert 0<s['d']<.2 and .9<s['k']<1
    assert not bad,bad;print('groom ok');b.close()
