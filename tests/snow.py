"""Snow: python3 tests/snow.py [when|button|off|fall|halt|photo|yard|small] [port=8445] [shots=folder] [webkit=launcher]
when: by the date, the address and what was chosen before. button: on and off from the menu, kept, and shown only when it
should be. off: turning it off puts every light, fog, coat and count back. fall: flakes instead of rain, nothing wet, prints and
powder. halt: a scene, a mission, the storm. photo: it holds still. yard: the tree, the lights, the present. small: a phone."""
import sys
from playwright.sync_api import sync_playwright
arg=lambda k,d:next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d)
PORT,SHOTS,WK=arg('port','8445'),arg('shots',''),arg('webkit','')
PARTS=('when','button','off','fall','halt','photo','yard','small');names=[a for a in sys.argv[1:] if a in PARTS] or PARTS
# The player's clock, set to noon on some day. Only the day is moved: the hours still pass.
DAY="(()=>{const D=Date,go=new D(%d,%d,%d,12).getTime()-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+go)}static now(){return D.now()+go}}})()"
W="(({flakes,rain,damp,pools,phase})=>({flakes,rain,damp,pools,phase,seen:weather.parts.map(m=>m.visible)}))(weather.state)"
# What winter bends, worked out again at one fixed hour.
LOOK="""()=>{daylight.playing=false;daylight.set(.66);const o={},S=horse.scene,put=(k,v)=>{o[k]=v?.isColor||v?.toArray?v.toArray():v};
 S.traverse(l=>{if(l.isLight&&(l.isDirectionalLight||l.isHemisphereLight)){put(l.type,[l.intensity,...l.color.toArray(),...(l.groundColor?.toArray()??[]),l.shadow?.intensity])}});
 put('env',S.environmentIntensity);put('fog',[S.fog.near,S.fog.far]);put('exposure',horse.renderer.toneMappingExposure);
 for(const k in daylight.now){const v=daylight.now[k];if(typeof v==='number'||v?.toArray)put('now.'+k,v)}
 put('drawn',weather.parts.map(m=>m.visible));put('yard',[winter.all.visible,winter.onBarn.visible]);
 let prints=0;S.traverse(q=>{if(q.name==='hoofprints'&&q.geometry?.attributes.info)prints=q.geometry.instanceCount});put('prints',prints);return JSON.parse(JSON.stringify(o))}"""

def start(b,query='',day=(2026,11,26),kept=None,size=(1180,820,1),touch=False,**more):
    w,h,d=size;c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=d if not WK else 1,has_touch=touch,**more);c.add_init_script(DAY%day)
    if kept is not None:c.add_init_script("localStorage.horseAtlasSnow??=JSON.stringify(%s)"%kept)
    p=c.new_page();p.errors=[]
    p.on('pageerror',lambda e:p.errors.append((str(e)+' '+(e.stack or ''))[:600]));p.on('console',lambda m:p.errors.append(m.text[:600]) if m.type=='error' and 'favicon' not in m.text else None);p.set_default_timeout(30000)
    load(p,query);return p
def load(p,query=''):
    p.goto(f'http://127.0.0.1:{PORT}/{query}');p.wait_for_function("Number.isFinite(window.introDone)&&window.quests&&window.weather&&window.snow",timeout=90000);p.wait_for_selector('#loader',state='hidden')
    p.evaluate("()=>{horse.IDLE.auto=false;document.getElementById('begin')?.remove()}");p.wait_for_timeout(900)
def snap(p,name):
    if SHOTS:p.screenshot(path=f'{SHOTS}/{name}.jpg',type='jpeg',quality=88)
def done(p):assert not p.errors,p.errors;p.context.close()
def story(p):p.evaluate("()=>import('./story.js').then(m=>{const s=m.story2;s.opened=true;s.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start()})")

def when(b):
    print('when')
    for day,query,kept,on,button in (((2026,11,22),'',None,0,0),((2026,11,23),'',None,1,1),((2027,0,1),'',None,1,1),((2027,0,2),'',None,0,0),((2026,6,4),'?snow',None,1,1),((2026,11,25),'?nosnow',None,0,1),
        ((2026,11,25),'','{winter:2026,on:false}',0,1),((2027,0,1),'','{winter:2026,on:false}',0,1),((2027,11,25),'','{winter:2026,on:false}',1,1),((2027,1,3),'','{winter:2026,on:true}',0,0),((2026,11,25),'?snow','{winter:2026,on:false}',1,1)):
        p=start(b,query,day,kept);r=p.evaluate("[snow.on,getComputedStyle(document.getElementById('snowing')).display!=='none']");assert r==[bool(on),bool(button)],(day,query,kept,r)
        print('  ',f'{day[0]}-{day[1]+1:02}-{day[2]:02}',query or '-',kept or '-','→','snow' if on else 'none','· button' if button else '');done(p)

def button(b):
    p=start(b);print('button');B=p.locator('#snowing');p.locator('#menuToggle').click();assert B.is_visible() and B.text_content()=='Snow: on' and B.get_attribute('aria-pressed')=='true';snap(p,'snow-menu')
    B.click();p.wait_for_timeout(1500);assert not p.evaluate("snow.on") and B.text_content()=='Snow: off' and not p.evaluate("winter.all.visible||weather.parts[0].visible")
    load(p);assert not p.evaluate("snow.on"),'the choice is kept'
    p.locator('#menuToggle').click();B.click();p.wait_for_timeout(3500);assert p.evaluate("snow.on&&winter.all.visible&&weather.parts[0].visible"),p.evaluate(W);load(p);assert p.evaluate("snow.on");print('   off and on, and kept both ways');done(p)

def off(b):
    p=start(b,'?nosnow');print('off');p.evaluate("placeHorse(-840,-1200,1)");p.wait_for_timeout(1500);was=p.evaluate(LOOK);assert not any(was['drawn']) and was['yard']==[False,False],was
    assert p.evaluate("!winter.tree"),'nothing is built for a winter that is off';p.evaluate("snow.set(true)");p.wait_for_timeout(4500);on=p.evaluate(LOOK);assert on['exposure']<was['exposure'] and on['HemisphereLight']!=was['HemisphereLight'] and on['prints']>was['prints']
    p.evaluate("snow.set(false)");p.wait_for_timeout(1800);now=p.evaluate(LOOK)
    for k in was:
        if k!='yard':assert was[k]==now[k],(k,was[k],now[k])
    print('   on, then off: all as it was, to the bit');done(p)

def fall(b):
    p=start(b);print('fall');p.evaluate("()=>{daylight.playing=false;daylight.set(.66);placeHorse(-840,-1200,1)}");p.wait_for_timeout(4200);s=p.evaluate(W);assert s['flakes']==1 and s['seen']==[True,False,False,False],s;thin=p.evaluate("weather.parts[0].material.uniforms.amount.value")
    p.evaluate("weather.at(130)");p.wait_for_timeout(700);s=p.evaluate(W);thick=p.evaluate("weather.parts[0].material.uniforms.amount.value");assert s['rain']>.5 and s['damp']==0 and s['pools']==0 and not s['seen'][1] and thick>1.5*thin,(s,thin,thick);snap(p,'snow-thick')
    assert p.evaluate("import('./weather.js').then(m=>m.wetness.rainfall.value)")==0;print('   a few flakes',round(thin,2),'· a shower of them',round(thick,2),'· nothing wet')
    COUNT="(n=>{let k=0;horse.scene.traverse(q=>{if(q.name===n&&q.geometry?.attributes.info){const a=q.geometry.attributes.info.array;for(let i=0;i<a.length;i+=4)k+=a[i]>-1e3}});return k})"
    p.evaluate("()=>{weather.stop();placeHorse(-840,-1150,1)}");a=p.evaluate(COUNT+"('hoofprints')");p.evaluate("horse.setGait(3)");p.wait_for_timeout(4000);n=p.evaluate(COUNT+"('hoofprints')")-a;assert n>15 and p.evaluate(COUNT+"('turf bits')")>60,n;snap(p,'snow-canter');print('   prints off the trail:',n);done(p)

def halt(b):
    p=start(b);print('halt');p.evaluate("placeHorse(-840,-1200,1)");p.wait_for_timeout(3800);assert p.evaluate(W)['seen'][0]
    p.evaluate("film.host.classList.add('scene')");p.wait_for_timeout(2200);s=p.evaluate(W);assert s['flakes']==0 and not any(s['seen']),s;p.evaluate("film.host.classList.remove('scene')");p.wait_for_timeout(3600);assert p.evaluate(W)['flakes']==1;print('   a scene: waits')
    p.evaluate("()=>import('./story.js').then(m=>{const s=m.story2;s.opened=true;s.mission={n:2,step:'leads',done:{}};quests.start();quests.go('storm')})");p.wait_for_selector('#talk:not([hidden])')
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(100)
    p.wait_for_function('quests.cur&&!quests.busy&&!film.black');p.wait_for_timeout(600);s=p.evaluate(W);assert s['flakes']==0 and not any(s['seen']) and p.evaluate("snow.on"),s;snap(p,'snow-storm');print('   the storm: no flakes, and the snow lies');done(p)

def photo(b):
    p=start(b,size=(1180,820,2),touch=True);print('photo');p.evaluate("()=>{daylight.playing=false;daylight.set(.78);placeHorse(6,-4,1.9)}");p.wait_for_timeout(4200)
    p.locator('#menuToggle').click();p.locator('#takePhoto').click();p.wait_for_function('photo.open');p.wait_for_timeout(600)
    HOLD="[weather.state.clock,winter.uniforms.clock.value,winter.uniforms.lit.value]";a=p.evaluate(HOLD);p.wait_for_timeout(1500);assert a==p.evaluate(HOLD) and a[2]>.5 and p.evaluate("weather.parts[0].visible"),a;snap(p,'snow-photo')
    p.locator('#photo input').evaluate("e=>{e.value=12;e.dispatchEvent(new Event('input'))}");p.wait_for_timeout(300);assert p.evaluate("winter.uniforms.lit.value")==0,'the lights go by the hour chosen';p.locator('#photo .shut').click();p.wait_for_function('!photo.open');p.wait_for_timeout(400);assert p.evaluate("weather.state.clock")>a[0];print('   holds still, and goes on');done(p)

def yard(b):
    p=start(b);print('yard');story(p);p.evaluate("()=>{daylight.playing=false;daylight.set(.5);for(const k of ['bones','bonesTold','bonesShown','butt','lost','moon','stable'])fun.seen[k]=1;placeHorse(20,10,1.9)}");p.wait_for_timeout(1500);G="fun.seen['gift'+snow.winter]"
    assert p.evaluate("winter.uniforms.lit.value")==0 and not p.evaluate(G)
    p.evaluate("()=>{placeHorse(2.9,-18.9,2.35);dog.jump(4.5,-18,1)}")
    p.wait_for_function(G,timeout=60000);p.wait_for_function("/It’s a carrot/.test(document.body.textContent)",timeout=9000);p.wait_for_timeout(800);snap(p,'snow-present');print('   the present: found, and the dog says so')
    p.wait_for_function("!film.active&&!fun.line",timeout=20000);p.evaluate("horse.IDLE.auto=true");p.wait_for_function("winter.eaten",timeout=60000);assert not p.evaluate("winter.treat.visible");print('   left alone beside it, he eats the carrot')
    p.evaluate("daylight.set(.79)");p.wait_for_timeout(500);assert p.evaluate("winter.uniforms.lit.value")>.9;n=p.evaluate("()=>{let n=0;horse.scene.traverse(o=>{if(o.isLight)n++});return n}")
    p.evaluate("snow.set(false)");p.wait_for_timeout(1500);assert p.evaluate("()=>{let n=0;horse.scene.traverse(o=>{if(o.isLight)n++});return n}")==n,'none of it is a light';done(p)

def small(b):
    p=start(b,size=(390,844,3),touch=True,reduced_motion='reduce');print('small');p.evaluate("()=>{daylight.playing=false;daylight.set(.77);placeHorse(6,0,1.9)}");p.wait_for_timeout(4000);snap(p,'snow-phone');assert p.evaluate("weather.parts[0].material.uniforms.quiet.value")<.5
    p.locator('#menuToggle').click();p.wait_for_timeout(500);b_=p.locator('#snowing').bounding_box();assert b_ and b_['height']>=36 and b_['x']>=0 and b_['x']+b_['width']<=390,b_;snap(p,'snow-phone-menu');done(p)

with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=WK) if WK else pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"])
    for k in names:globals()[k](b)
    b.close();print('snow ok')
