"""Weather: python3 tests/weather.py [shower|when|photo|halt|small|dog] [port=8445] [shots=folder] [webkit=launcher]
shower: gathers, peaks, clears, the bow, dries, and every light, fog and coat is back to the bit. when: how long it waits
and that it comes by itself. photo: it holds still and the bow goes by the hour. halt: missions, the storm, the opening,
Examine. small: a phone and reduced motion. dog: what he says about the bow, once, and what hooves do in a puddle."""
import sys
from playwright.sync_api import sync_playwright
arg=lambda k,d:next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d)
PORT,SHOTS,WK=arg('port','8445'),arg('shots',''),arg('webkit','')
PARTS=('shower','when','photo','halt','small','dog');names=[a for a in sys.argv[1:] if a in PARTS] or PARTS
# Everything a shower bends. The palette is worked out again at one fixed hour, so any trace left in it shows. (Not the fog's
# colour: world.js mixes that each frame from now.hazeFar and now.hazeSun, which are here, by where the camera looks.)
LOOK="""()=>{daylight.playing=false;daylight.set(.66);const o={},S=horse.scene,put=(k,v)=>{o[k]=v?.isColor?v.toArray():v?.toArray?v.toArray():v};
 S.traverse(l=>{if(l.isLight&&(l.isDirectionalLight||l.isHemisphereLight)){put(l.type,[l.intensity,...l.color.toArray(),l.shadow?.intensity])}});
 put('env',S.environmentIntensity);put('fog',[S.fog.near,S.fog.far]);put('exposure',horse.renderer.toneMappingExposure);
 for(const k in daylight.now){const v=daylight.now[k];if(typeof v==='number'||v?.toArray)put('now.'+k,v)}
 const seen=new Set();S.traverse(q=>{const u=q.material?.uniforms;if(u?.pall)for(const k of ['pall','glare','ember','rose','stars','moon','cloudLit','cloudShade','cloudGlow'])put('sky.'+k,u[k].value)});
 let n=0;for(const g of [horse.PLAYER.animal.group,dog.group])g.traverse(q=>{const m=q.material;if(m?.isMeshStandardMaterial&&!seen.has(m)){seen.add(m);put('coat'+n++,[...m.color.toArray(),m.roughness,m.envMapIntensity,m.specularIntensity??0])}});
 put('drawn',weather.parts.map(m=>m.visible));put('wet',weather.wet);return JSON.parse(JSON.stringify(o))}"""
W="(({phase,age,gloom,rain,damp,pools,bow,bowPower,stand,ridden,due})=>({phase,age,gloom,rain,damp,pools,bow,bowPower,stand,ridden,due,seen:weather.parts.map(m=>m.visible)}))(weather.state)"

def start(b,size=(1180,820,1),touch=False,**more):
    w,h,d=size;c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=d if not WK else 1,has_touch=touch,**more);p=c.new_page();p.errors=[]
    p.on('pageerror',lambda e:p.errors.append((str(e)+' '+(e.stack or ''))[:600]));p.on('console',lambda m:p.errors.append(m.text[:600]) if m.type=='error' and 'favicon' not in m.text else None);p.set_default_timeout(30000)
    p.goto(f'http://127.0.0.1:{PORT}/?nosnow');p.wait_for_function("Number.isFinite(window.introDone)&&window.quests&&window.weather",timeout=90000);p.wait_for_selector('#loader',state='hidden')
    p.evaluate("()=>{horse.IDLE.auto=false;document.getElementById('begin')?.remove()}");p.wait_for_timeout(1200);return p
def snap(p,name):
    if SHOTS:p.screenshot(path=f'{SHOTS}/{name}.jpg',type='jpeg',quality=88)
def same(a,b,why):
    assert a.keys()==b.keys(),(why,a.keys()^b.keys())
    for k in a:assert a[k]==b[k],(why,k,a[k],b[k])
def done(p):assert not p.errors,p.errors;p.context.close()

def shower(b):
    p=start(b);print('shower');p.evaluate("placeHorse(-840,-1200,1)");p.wait_for_timeout(1500);dry=p.evaluate(LOOK);assert not any(dry['drawn']) and dry['wet']==0,dry['drawn']
    T=p.evaluate("weather.TIMES");p.evaluate("weather.start()");p.wait_for_timeout(1500);s=p.evaluate(W);assert s['phase']=='gather' and 0<s['gloom']<.2 and s['rain']==0,s
    ages=[('gather',T['GATHER']-4),('rain',T['GATHER']+T['RAIN']*.5),('clear',T['GATHER']+T['RAIN']+8),('bow',T['GATHER']+T['RAIN']+T['CLEAR']+25)];seen={}
    for name,at in ages:
        p.evaluate("a=>weather.at(a)",at);p.wait_for_timeout(700);s=seen[name]=p.evaluate(W);snap(p,'shower-'+name);assert s['phase']==name,(name,s)
        print('  ',name,{k:round(v,2) for k,v in s.items() if k in ('gloom','rain','damp','pools','bow','bowPower')})
    assert seen['rain']['rain']>.55 and all(seen['rain']['seen'][:3]) and not seen['rain']['seen'][3],seen['rain']
    assert seen['clear']['rain']<seen['rain']['rain'] and seen['bow']['bowPower']>.9 and seen['bow']['seen']==[False,False,True,True],seen
    wet=p.evaluate(LOOK);assert wet['coat0']!=dry['coat0'] and wet['now.skyFar']!=dry['now.skyFar'],'nothing was wet'
    p.evaluate("a=>weather.at(a)",T['GONE']-.2);p.wait_for_function("!weather.state.showing");s=p.evaluate(W);assert s['phase']=='drying' and 300<=s['due']<=420 and not any(s['seen']),s
    # Dry the ground at sixty times the pace, by the same path as a frame.
    p.evaluate("()=>{for(let i=0;i<8000&&weather.wet>0;i++)weather.update(.05)}");p.wait_for_timeout(300);same(dry,p.evaluate(LOOK),'after drying');print('   dried by itself: all as it was, to the bit')
    p.evaluate("weather.set(1)");p.wait_for_timeout(500);p.evaluate("weather.stop()");same(dry,p.evaluate(LOOK),'after stop()');print('   stopped at its height: the same')
    p.evaluate("placeHorse(-55,-840,1.35)");p.wait_for_timeout(1500);p.evaluate("weather.at(150)");p.wait_for_timeout(300)
    n=p.evaluate("()=>{let n=0;const s=horse.PLAYER.animal.state;for(let x=-20;x<20;x+=.5)for(let z=-20;z<20;z+=.5)n+=weather.puddle(s.x+x,s.z+z)>.5;return n}");assert 20<n<2500,n;print('   puddles near the trail:',n/4,'square metres');done(p)

def when(b):
    p=start(b);print('when');p.evaluate("()=>{placeHorse(-840,-1200,1);daylight.playing=true;daylight.set(.3)}")
    assert p.evaluate("weather.state.due")==330
    # The clock and the weather alone, stepped: the hours a shower picks, with him counted as riding.
    r=p.evaluate("""()=>{const out=[],s=horse.PLAYER.animal.state,v=s.v;s.v=4;daylight.set(8.39/24);let t=0,was=false,bow=0;
      while(t<9000){const dt=.05;weather.update(dt);daylight.update(dt);t+=dt;const w=weather.state;if(w.showing&&!was){out.push([t]);bow=0}if(w.showing)bow=Math.max(bow,w.bowPower);if(!w.showing&&was)out.at(-1).push(t,bow);was=w.showing}
      s.v=v;weather.stop();return out}""")
    for a in r:print('   began',f'{a[0]/60:.1f} min','ended '+f'{a[1]/60:.1f}, bow {a[2]:.2f}' if len(a)>1 else '')
    gaps=[(y[0]-x[0])/60 for x,y in zip(r,r[1:])];full=[a for a in r if len(a)>1]
    assert r[0][0]>=300 and all(10<=g<=17 for g in gaps) and 10<=sum(gaps)/len(gaps)<=15,(r[0],gaps);assert full[0][2]>.9 and sum(a[2]>.5 for a in full)>=.6*len(full),full;print('   between:',[round(g,1) for g in gaps],'min');done(p)

def photo(b):
    p=start(b,(1180,820,2),True);print('photo');p.evaluate("()=>{daylight.playing=false;daylight.set(.66);placeHorse(-840,-1200,1);weather.at(120)}");p.wait_for_timeout(1200)
    enter=lambda:(p.locator('#menuToggle').click(),p.locator('#takePhoto').click(),p.wait_for_function('photo.open'),p.wait_for_timeout(600))
    hour=lambda t:(p.locator('#photo input').evaluate("(e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))}",t),p.wait_for_timeout(300))
    def leave():p.locator('#photo .shut').click();p.wait_for_function('!photo.open')
    enter();a=p.evaluate(W);p.wait_for_timeout(1500);assert a==p.evaluate(W) and a['phase']=='rain','it rained on';snap(p,'photo-rain');leave()
    age=p.evaluate("weather.state.age");p.wait_for_timeout(500);assert p.evaluate("weather.state.age")>age,'and goes on'
    p.evaluate("weather.at(245)");p.wait_for_timeout(500);enter()
    # The bow stands opposite the sun at any hour, and is gone at noon and by night.
    OFF="()=>{const l=weather.parts[3].material.uniforms.light.value,s=daylight.now.sun;return l.distanceTo(s)}"
    for t,up in ((8,1),(12,0),(16,1),(17.5,1),(23,0)):
        hour(t);k=p.evaluate("weather.parts[3].visible?weather.parts[3].material.uniforms.power.value:0");assert (k>.5)==bool(up) and p.evaluate(OFF)<1e-6,(t,k);snap(p,f'photo-bow-{t}')
        print('  ',t,'h: bow',round(k,2))
    leave();s=p.evaluate(W);assert s['bowPower']>.9,s;done(p)

def halt(b):
    p=start(b,(1280,800,1));print('halt');p.evaluate("()=>{placeHorse(-840,-1200,1)}");p.wait_for_timeout(800);dry=p.evaluate(LOOK)
    p.evaluate("()=>{weather.at(120);film.play({from:{pos:horse.camera.position.clone(),look:horse.controls.target.clone()},secs:60})}");p.wait_for_timeout(1200);assert p.evaluate("weather.state.stand")==1,'a shot while riding is not a scene';p.evaluate('film.end()')
    p.evaluate("film.host.classList.add('scene')");p.wait_for_timeout(2000);s=p.evaluate(W);assert s['stand']==0 and not any(s['seen']) and s['age']<125,s;print('   a scene: waits')
    p.evaluate("film.host.classList.remove('scene')");p.wait_for_function("weather.state.stand===1");assert p.evaluate("weather.state.age")<130
    p.evaluate("weather.at(120)");p.locator('#examine').click();p.wait_for_timeout(2600);p.keyboard.press('Escape');p.wait_for_timeout(2600);print('   Examine: opened and closed')
    # The storm has rain and a sky of its own.
    p.evaluate("()=>import('./story.js').then(m=>{const s=m.story2;s.opened=true;s.mission={n:2,step:'leads',done:{}};quests.start();weather.at(120);quests.go('storm')})");p.wait_for_selector('#talk:not([hidden])')
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(100)
    p.wait_for_function('quests.cur&&!quests.busy&&!film.black');p.wait_for_timeout(300);s=p.evaluate(W);assert s['phase']=='dry' and not any(s['seen']) and s['damp']==0,s
    p.evaluate("()=>{weather.start();weather.at(120)}");p.wait_for_timeout(600);s=p.evaluate(W);assert s['phase']=='dry' and s['damp']==0,('it rained in the storm',s);snap(p,'halt-storm');print('   the storm: called off, and cannot start')
    p.evaluate("weather.skipTo(9999)");p.wait_for_timeout(3000);assert not p.evaluate("weather.state.showing");done(p)
    p=start(b,(1280,800,1));p.evaluate("weather.at(120)");p.wait_for_timeout(500);p.evaluate("document.getElementById('watchOpening').click()");p.wait_for_function('show.busy');p.wait_for_timeout(3500);s=p.evaluate(W);assert s['phase'] in ('dry','drying') and not any(s['seen']) and s['damp']<.05,s;print('   the opening: called off');done(p)
    p=start(b,(1280,800,1));p.evaluate("()=>{weather.at(120);stall.enter()}");p.wait_for_function('stall.open',timeout=60000);p.wait_for_timeout(1200);s=p.evaluate(W);assert s['stand']==0 and not any(s['seen']),s;snap(p,'halt-stable');print('   the stable: waits');done(p)

def small(b):
    p=start(b,(390,844,3),True,reduced_motion='reduce');print('small');p.evaluate("()=>{daylight.playing=false;daylight.set(.66);placeHorse(-55,-840,1.35);weather.at(120)}");p.wait_for_timeout(1200)
    q=p.evaluate("(u=>[u.quiet.value,u.fall.value])(weather.parts[0].material.uniforms)");assert q[0]<.5 and q[1]<8,q;snap(p,'small-rain');print('   reduced motion: share of streaks',q[0],'speed',q[1]);done(p)

def dog(b):
    p=start(b);print('dog');p.evaluate("()=>import('./story.js').then(m=>{const s=m.story2;s.opened=true;s.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();daylight.playing=false;daylight.set(.66);placeHorse(-840,-1200,1);dog.jump(-838,-1198,1)})")
    p.wait_for_timeout(3000);assert not p.evaluate("fun.seen['nose-rainbow']");p.evaluate("()=>{for(const k of ['bones','bonesTold','bonesShown','butt','lost','moon'])fun.seen[k]=1;weather.at(205)}")
    # He may have a line or two about his bones first.
    p.wait_for_function("fun.seen['nose-rainbow']",timeout=95000);p.wait_for_function("/stripe/.test(document.getElementById('aside')?.textContent||'')",timeout=4000);print('  ',p.evaluate("document.getElementById('aside').textContent"))
    # A canter along a wet stretch throws water; the same dry does not.
    p.evaluate("()=>{placeHorse(-45,-856,3.2);window.W0=0;const f=weather.puddle;weather.puddle=(x,z)=>{const v=f(x,z);if(v>.3)W0++;return v}}");p.wait_for_timeout(800);p.evaluate("weather.at(200)");p.evaluate("horse.setGait(3)");p.wait_for_timeout(2200);wet=p.evaluate("W0")
    p.evaluate("()=>{horse.setGait(0,false,true);weather.stop();placeHorse(-45,-856,3.2);W0=0}");p.wait_for_timeout(600);p.evaluate("horse.setGait(3)");p.wait_for_timeout(2200);assert wet>0 and p.evaluate("W0")==0,wet;print('   hooves in puddles:',wet,'and none when dry');done(p)

with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=WK) if WK else pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"])
    for k in names:globals()[k](b)
    b.close();print('weather ok')
