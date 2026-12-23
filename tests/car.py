"""Walt and Martha's car (car.js): python3 tests/car.py [port=8445] [webkit=path to a launcher] [shots=folder]
Finds it, gets in, drives it by keys (or by touch in WebKit), then runs its physics fast into trees, water, steep ground, the farm
and across country; drives to a mission and answers the phone at the wheel; saves, reloads, and looks for it where it was left."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');shots=opt.get('shots');kit=opt.get('webkit')
SIM="""()=>{const c=car.car;window.trees=(n=3)=>{for(let i=0;i<n;i++)horse.activeField.woods.update(c.x,c.z,1)};
  window.put=(x,z,y)=>{car.put(x,z,y);trees(70)};
  window.run=(n,each)=>{for(let i=0;i<n;i++){if(i%8===0)trees(2);if(!car.driving)throw Error('put out of the car');car.drive(1/60);car.update(1/60);each?.();if(!Number.isFinite(c.x+c.y+c.z+c.yaw))throw Error('lost');}};
  let s=7;window.rnd=()=>(s=s*16807%2147483647)/2147483647;}"""
with sync_playwright() as pw:
    if kit:b=pw.webkit.launch(executable_path=kit);p=b.new_context(viewport=dict(width=1180,height=820),has_touch=True).new_page()
    else:b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1180,height=820))
    err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(60000)
    def shot(n):shots and p.screenshot(path=f'{shots}/car-{n}.jpg',type='jpeg',quality=85)
    def say(*a):print(*a,flush=True)
    def ready():
        p.wait_for_function("window.quests&&window.fun&&window.car&&Number.isFinite(window.introDone)&&dog.ready")
        p.evaluate("""()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.VV=v;window.st=m.story2;window.S=horse.PLAYER.animal.state;horse.IDLE.auto=false;daylight.playing=false;daylight.set(.42);document.getElementById('begin')?.remove()})""")
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));ready()
    p.evaluate("""()=>{st.opened=true;st.mission={n:2,step:'leads',done:{gus:40}};for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold'])fun.seen[k]=1;for(const k of ['gus','sandra1'])fun.seen['msg-'+k]=1;quests.start();
      window.said=[];setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.text)said.push(l.text)},100)}""")
    key=lambda k:p.locator(f'[data-g="{int(k)-1}"]').tap() if kit else p.keyboard.press(k)
    go=lambda:p.locator('#act').tap() if kit else p.keyboard.press('Enter')
    # found, and in
    p.evaluate("placeHorse(-336.6,-46.2,-1.2);dog.jump(-339,-47,-1.2)");p.wait_for_function("!act.hidden&&/Get in/.test(act.textContent)");p.wait_for_timeout(900);shot('found')
    go();p.wait_for_function("car.mode==='drive'");p.wait_for_timeout(900);shot('in');assert p.evaluate("st.moments.carUsed&&!!dog.ride&&!!horse.PLAYER.animal.motor")
    # along the ford road on real frames; hands off, it keeps to the trail
    p.evaluate("()=>{const t=VV.trails[5],i=8;car.put(...t[i],Math.atan2(-(t[i+1][1]-t[i][1]),t[i+1][0]-t[i][0]));window.x0=S.x;window.z0=S.z;window.fast=0;setInterval(()=>{fast=Math.max(fast,car.car.v)},50)}")
    key('5');p.wait_for_function("car.car.v>17",timeout=40000);p.wait_for_timeout(2500);shot('road')
    r=p.evaluate("[fast,Math.hypot(S.x-x0,S.z-z0),VV.trailDistance(S.x,S.z),S.x-car.car.x,said]");say('road: top %.1f m/s, %.0f m on, %.1f m off the trail'%tuple(r[:3]),r[4]);assert r[0]>15 and r[2]<4 and r[3]==0
    key('1');p.wait_for_function("Math.abs(car.car.v)<.3&&!act.hidden");assert 'Get out' in p.inner_text('#act')
    # hold the brake to back up
    x=p.evaluate("[S.x,S.z]")
    if kit:p.evaluate("()=>{const e=document.querySelector('[data-g=\"0\"]');e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,isPrimary:true}))}")
    else:p.keyboard.down('s')
    p.wait_for_function("car.car.v<-2");shot('back')
    if kit:p.evaluate("()=>{const e=document.querySelector('[data-g=\"0\"]');for(const t of ['pointerup','pointerleave'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,isPrimary:true}))}")
    else:p.keyboard.up('s')
    p.wait_for_function("Math.abs(car.car.v)<.1&&!act.hidden");go();p.wait_for_function("car.mode==='parked'");p.wait_for_timeout(700);shot('out')
    r=p.evaluate("({d:Math.hypot(S.x-car.car.x,S.z-car.car.z),motor:horse.PLAYER.animal.motor,crash:S.crash,fall:S.fall,label:document.querySelector('[data-g=\"4\"]').textContent,horn:document.getElementById('horn').hidden,ride:dog.ride})")
    assert 1.5<r['d']<6 and r['motor'] is None and not r['crash'] and not r['fall'] and r['label']=='Gallop' and r['horn'] and r['ride'] is None,r
    # his own legs work again
    p.evaluate("placeHorse(60,-300,0)");key('5');p.wait_for_function("S.v>6",timeout=30000);assert p.evaluate("S.v")<14;key('1');p.wait_for_function("S.v<.5");say('out, and galloping')
    # trouble, fast
    p.evaluate(SIM);p.evaluate("placeHorse(car.car.x+2.2,car.car.z,0)");p.wait_for_timeout(500);p.evaluate("car.getIn()");p.wait_for_function("car.mode==='drive'");p.wait_for_timeout(900)
    r=p.evaluate("""()=>{const c=car.car,V=VV,o={};
      let n=0,inside=0,shut=0;for(let x=-1000;x<1000&&n<30;x+=190)for(let z=-1800;z<100;z+=270){c.x=x;c.z=z;trees(40);const l=[];horse.activeField.woods.trunks(x,z,30,l);if(!l[0])continue;const X=(l[0][0]+l[0][1])/2,Z=(l[0][2]+l[0][3])/2;if(!car.open(X-14,Z,0))continue;n++;put(X-14,Z,0);S.gait=4;run(150,()=>{if(Math.hypot(c.x-X,c.z-Z)<1)inside++});if(!car.beside())shut++;}
      o.trees=[n,inside,shut];
      n=0;let deep=0,held=0;for(let x=-900;x<900;x+=60)for(let z=-1000;z<-100;z+=11)if(V.height(x,z)<-1.6&&V.height(x,z+16)>-.6&&car.open(x,z+16,Math.PI/2)){n++;put(x,z+16,Math.PI/2);S.gait=4;run(300,()=>{if(V.height(c.x,c.z)<-1.34)deep++});const a=c.x,b=c.z;let m=0;S.steer=1;S.gait=2;run(500,()=>{m=Math.max(m,Math.hypot(c.x-a,c.z-b))});if(m<2)held++;S.steer=0;break;}
      o.water=[n,deep,held];
      n=0;let tip=0;held=0;for(let i=0;i<40000&&n<30;i++){const x=(rnd()-.5)*2200,z=-rnd()*2400,h=V.height(x,z);if(h<-.5)continue;const g=[V.height(x+8,z)-h,V.height(x,z+8)-h],m=Math.hypot(...g)/8;if(m<.6||m>2.5)continue;const y=Math.atan2(-g[1],g[0]),X=x-Math.cos(y)*18,Z=z+Math.sin(y)*18;if(!car.open(X,Z,y))continue;n++;put(X,Z,y);S.gait=4;run(300,()=>{tip=Math.max(tip,Math.abs(c.pitch),Math.abs(c.roll))});const a=c.x,b=c.z;let far=0;S.steer=n%2?1:-1;S.gait=2;run(420,()=>{far=Math.max(far,Math.hypot(c.x-a,c.z-b))});S.steer=0;if(far<2)held++;}
      o.steep=[n,+tip.toFixed(2),held];
      const P=[];while(P.length<40){const x=(rnd()-.5)*2000,z=-rnd()*2000;if(car.open(x,z,0))P.push([x,z]);}
      put(...P[0],0);const r0=c.rescued||0;let i=1,far=0,px=c.x,pz=c.z,no=0,t=0,k=0;
      run(60*240,()=>{far+=Math.hypot(c.x-px,c.z-pz);px=c.x;pz=c.z;const e=Math.atan2(-(P[i][1]-c.z),P[i][0]-c.x)-c.yaw,a=Math.atan2(Math.sin(e),Math.cos(e));S.steer=c.pin>0?0:Math.abs(a)>.06?Math.sign(a):0;S.gait=Math.abs(a)>.9?1:4;if(++t%1200===0||Math.hypot(P[i][0]-c.x,P[i][1]-c.z)<25)i=i%39+1;if(t%300===0){k++;const b=car.beside();if(!b||Math.hypot(b[0]-c.x,b[1]-c.z)>14)no++;}});
      S.steer=S.gait=0;o.country=[Math.round(far),(c.rescued||0)-r0,k,no];
      put(...V.trails[5][8],0);run(60);return o;}""")
    say(r);assert r['trees'][0]>9 and r['trees'][1:]==[0,0] and r['water'][0]>9 and r['water'][1:]==[0,0] and r['steep'][1]<.9 and r['steep'][2]==0 and r['country'][0]>600 and r['country'][3]==0,r
    # after dark
    p.evaluate("()=>{daylight.set(.98);const t=VV.trails[5],i=8;car.put(...t[i],Math.atan2(-(t[i+1][1]-t[i][1]),t[i+1][0]-t[i][0]))}");p.wait_for_timeout(1500);shot('night');p.evaluate("daylight.set(.42)")
    # to a mission by car, and the phone answered at the wheel
    p.evaluate("()=>{const a=quests.offered.at;car.put(a[0],a[1],.3)}");p.wait_for_function("!act.hidden&&/Answer/.test(act.textContent)");go()
    p.wait_for_function("quests.busy");p.wait_for_timeout(900);shot('phone')
    r=p.evaluate("[car.mode,Math.hypot(S.x-car.car.x,S.z-car.car.z),VV.trailDistance(car.car.x,car.car.z)]");assert r[0]=='parked' and r[1]>12 and r[2]>6,r
    for _ in range(80):
        p.keyboard.press('Enter');p.wait_for_timeout(300)
        if p.evaluate("!!quests.cur&&!quests.busy"):break
    else:raise AssertionError('mission did not start')
    r=p.evaluate("()=>{const {x,z,yaw}=car.car;placeHorse(x+Math.sin(yaw)*2.4,z+Math.cos(yaw)*2.4,yaw);car.getIn();return [quests.cur.id,car.mode]}");say('mission',r);assert r[1]=='parked',r
    # it stays where it was left
    p.wait_for_timeout(4000);at=p.evaluate("[car.car.x,car.car.z,st.moments.car]");p.reload();ready();p.wait_for_timeout(1200)
    r=p.evaluate("[car.car.x,car.car.z,car.mode]");say('left at',at[2],'after reload',r);assert abs(r[0]-at[0])<.1 and abs(r[1]-at[1])<.1,(at,r)
    assert not err,err;print('car ok');b.close()
