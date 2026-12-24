"""Photo mode: python3 tests/photo.py [desk|ipad|phone|side|places|mission] [port=8445] [shots=folder] [webkit=launcher]
Enters from the menu, circles, pinches, shifts, changes the look and the hour, shoots, checks the picture, leaves, and
looks for anything not put back. places: no tree missing, all the way round. mission: the same in the middle of the storm, and every place it must not open."""
import base64,io,sys
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
arg=lambda k,d:next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d)
PORT,SHOTS,WK=arg('port','8445'),arg('shots',''),arg('webkit','')
SIZES=dict(desk=(1440,900,1,False),ipad=(1180,820,2,True),phone=(390,844,3,True),side=(844,390,3,True))
names=[a for a in sys.argv[1:] if a in SIZES or a in ('places','mission')] or [*SIZES,'places','mission']
STATE="""()=>{const s=horse.PLAYER.animal.state,c=horse.camera;return {x:s.x,z:s.z,yaw:s.yaw,v:s.v,time:s.time,phase:s.phase,gait:s.gait,t:daylight.t,playing:daylight.playing,
 cam:c.position.toArray(),turn:c.quaternion.toArray(),fov:c.fov,aim:horse.controls.target.toArray(),fade:horse.CAMF.U.uFadeOn.value,pr:horse.renderer.getPixelRatio(),samples:horse.look.view.samples}}"""
FINGERS="""async steps=>{const e=document.querySelector('#photo .stage'),r=e.getBoundingClientRect();
 const send=(t,id,[x,y])=>e.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',isPrimary:id===21,bubbles:true,cancelable:true,clientX:r.left+x*r.width,clientY:r.top+y*r.height,buttons:t==='pointerup'?0:1}));
 steps[0].forEach((p,i)=>send('pointerdown',21+i,p));for(const s of steps.slice(1)){s.forEach((p,i)=>send('pointermove',21+i,p));await new Promise(requestAnimationFrame)}steps.at(-1).forEach((p,i)=>send('pointerup',21+i,p))}"""
line=lambda a,b,n=8:[[[p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n] for p,q in zip(a,b)] for i in range(n+1)]
FILE="async()=>{const b=new Uint8Array(await photo.file.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}"
AIM="()=>({...photo.aim,off:photo.off.toArray(),d:horse.camera.position.distanceTo(photo.him),up:horse.camera.position.y-horse.region.height(horse.camera.position.x,horse.camera.position.z)})"

def start(b,k):
    w,h,d,touch=SIZES[k];c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=d if not WK else 1,has_touch=touch,is_mobile=touch and not WK,accept_downloads=True);p=c.new_page();p.errors=[]
    p.on('pageerror',lambda e:p.errors.append((str(e)+' '+(e.stack or ''))[:600]));p.on('console',lambda m:p.errors.append(m.text[:300]) if 'photo at' in m.text or m.type=='error' and 'favicon' not in m.text else None);p.set_default_timeout(30000)
    p.goto(f'http://127.0.0.1:{PORT}/');p.wait_for_function("Number.isFinite(window.introDone)&&window.quests",timeout=90000);p.wait_for_selector('#loader',state='hidden')
    p.evaluate("()=>{horse.IDLE.auto=false;document.getElementById('begin')?.remove()}");return p
def snap(p,name):
    if SHOTS:p.screenshot(path=f'{SHOTS}/{name}.jpg',type='jpeg',quality=88)
def enter(p):
    p.locator('#menuToggle').click()
    p.evaluate("()=>{const b=document.getElementById('takePhoto');b.addEventListener('click',()=>{window.entered=("+STATE+")()},{capture:true,once:true})}")
    p.locator('#takePhoto').click();p.wait_for_function('photo.open');p.wait_for_timeout(700);return p.evaluate('entered')
def picture(p,name,frame):
    p.locator('#photo .shutter').click();p.wait_for_selector('#photo .print:not([hidden])')
    raw=base64.b64decode(p.evaluate(FILE));im=Image.open(io.BytesIO(raw)).convert('RGB')
    if SHOTS:open(f'{SHOTS}/{name}.jpg','wb').write(raw)
    view=p.evaluate("()=>[horse.renderer.domElement.clientWidth,horse.renderer.domElement.clientHeight,Math.min(devicePixelRatio,2)]")
    st=ImageStat.Stat(im.convert('L'));k=im.width/view[0]
    assert k>=view[2]*.999,('not as sharp as the screen',im.size,view)
    assert st.stddev[0]>8 and 12<st.mean[0]<243,('black or blank',st.mean,st.stddev)
    if not frame:assert abs(im.width/im.height-view[0]/view[1])<.01,(im.size,view)
    print(f'  {name}: {im.width}x{im.height}, {k/view[2]:.2f} of the screen, {len(raw)//1024} KB, mean {st.mean[0]:.0f}');return im
def same(a,b,why):
    for k in a:
        u,v=a[k],b[k];assert u==v,(why,k,u,v)

def tour(b,k):
    p=start(b,k);touch=SIZES[k][3];print(k)
    p.evaluate("()=>{daylight.playing=true;placeHorse(-20,-985,1.75)}");p.wait_for_timeout(1500);p.evaluate("horse.setGait(3)");p.wait_for_timeout(1300)
    a=enter(p);assert a['v']>2,a
    p.keyboard.press('w');p.keyboard.press('Space')               # Space is the shutter, not a jump
    p.wait_for_selector('#photo .print:not([hidden])');p.keyboard.press('Escape');p.wait_for_timeout(500);c=p.evaluate(STATE);skip=('cam','turn','fade');same({q:a[q] for q in a if q not in skip},c,'the world moved')
    snap(p,k+'-in')
    small=p.evaluate("()=>[...document.querySelectorAll('#photo .tray button,#photo input')].map(e=>[e.textContent||e.ariaLabel,e.getBoundingClientRect()]).filter(([n,r])=>r.width<43.5||r.height<43.5||r.left<0||r.right>innerWidth||r.bottom>innerHeight||r.top<0).map(([n,r])=>[n,r.width,r.height,r.left,r.top])");assert not small,small
    seen=p.evaluate("()=>[...document.querySelectorAll('#view>*:not(#c),#playMenu,#minimap')].filter(e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})).map(e=>e.id)");assert not seen,seen
    q0=p.evaluate(AIM)
    if touch:p.evaluate(FINGERS,line([[.5,.5]],[[.15,.45]]))
    else:
        r=p.locator('#photo .stage').bounding_box();X,Y=r['x']+r['width']/2,r['y']+r['height']/2
        p.mouse.move(X,Y);p.mouse.down();p.mouse.move(X-260,Y-40,steps=8);p.mouse.up()
    p.wait_for_timeout(200);q1=p.evaluate(AIM);assert abs(q1['yaw']-q0['yaw'])>.5,(q0,q1)
    if touch:p.evaluate(FINGERS,line([[.4,.5],[.6,.5]],[[.25,.4],[.75,.4]]))
    else:
        p.mouse.wheel(0,-300);p.mouse.down(button='right');p.mouse.move(X-200,Y-120,steps=8);p.mouse.up(button='right')
    p.wait_for_timeout(200);q2=p.evaluate(AIM);assert q2['yaw']==q1['yaw'] and q2['far']<q1['far']*.9 and q2['off']!=q1['off'],(q1,q2)
    snap(p,k+'-moved');picture(p,k+'-natural',False);snap(p,k+'-preview');p.locator('#photo .again').click()
    # As near, as far and as low as it goes, all the way round.
    worst=p.evaluate("""async()=>{const o={up:9,near:9,far:0};const bones=[];const A=horse.PLAYER.animal,V=THREE_.Vector3;for(const k in A.B)if(A.B[k]?.isObject3D)bones.push(A.B[k].getWorldPosition(new V()));const f=photo.aim.far;
      photo.off.set(0,0,0);for(const far of [.1,99])for(let i=0;i<16;i++)for(const pitch of [-2,.3,2]){Object.assign(photo.aim,{far,pitch,yaw:i*Math.PI/8});photo.draw();const c=horse.camera.position;
      o.up=Math.min(o.up,c.y-horse.region.ground(c.x,c.z));o.far=Math.max(o.far,c.distanceTo(photo.him));for(const b of bones)o.near=Math.min(o.near,c.distanceTo(b))}Object.assign(photo.aim,{far:f,pitch:.12,yaw:2.4});return o}""")
    print('  limits',{q:round(v,2) for q,v in worst.items()});assert worst['up']>.2 and worst['near']>.42 and worst['far']<25,worst
    p.locator('#photo .edge').click()
    for look,t in (('warm',18.6),('silver',12),('storybook',9.5)):
        p.locator(f'[data-look={look}]').click();p.locator('#photo input').evaluate("(e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))}",t);p.wait_for_timeout(500)
        snap(p,f'{k}-{look}-screen')
        r=p.locator('#photo .stage').bounding_box();screen=Image.open(io.BytesIO(p.screenshot(clip=r))).convert('RGB');im=picture(p,f'{k}-{look}',True)
        far=ImageStat.Stat(ImageChops.difference(screen.resize((300,300),1),im.resize((300,300),1))).mean;assert max(far)<4,('the saved picture is not what was on the screen',look,far)
        if look=='silver':m=ImageStat.Stat(im).mean;assert max(m)-min(m)<8,m
        if look=='warm':
            with p.expect_download() as d:p.evaluate("navigator.canShare=()=>false");p.locator('#photo .keep').click()
            assert d.value.suggested_filename.endswith('.jpg');snap(p,k+'-framed-preview')
        if look=='silver':
            p.evaluate("()=>{navigator.canShare=()=>true;navigator.share=d=>{window.shared=[d.files[0].type,d.files[0].size,navigator.userActivation?.isActive];return Promise.resolve()}}");p.locator('#photo .keep').click();s=p.evaluate('shared');assert s[0]=='image/jpeg' and s[2] is not False,s
        p.locator('#photo .again').click()
    p.evaluate("()=>{const g=horse.renderer.getContext(),old=g.getError;g.getError=()=>g.drawingBufferWidth>g.canvas.clientWidth*Math.min(devicePixelRatio,2)+2?0x505:old.call(g);window.mend=()=>{g.getError=old}}")
    n=len(p.errors);im=picture(p,k+'-short',True);assert len(p.errors)>n and all('photo at' in e for e in p.errors[n:]),p.errors;del p.errors[n:];p.evaluate('mend()');p.locator('#photo .again').click()
    p.locator('[data-look=natural]').click();p.locator('#photo .edge').click();leave(p,a);p.close()
# Watch the first frame after closing: everything as it was, to the bit, and then he rides on.
def leave(p,a,ride=True):
    p.evaluate("""()=>{const get="""+STATE+""",f=photo.frame,u=daylight.update;window.after=window.given=null;
      photo.frame=n=>{const held=f(n);if(!held&&!given){given=get();photo.frame=f}return held};
      daylight.update=d=>{if(given&&!after){after=get();after.dt=d;daylight.update=u}return u(d)}}""")
    p.locator('#photo .shut').click();p.wait_for_function('window.after&&!photo.open');b=p.evaluate('after')
    same(a,p.evaluate('given'),'not put back')               # to the bit: him, the hour, the camera, the buffers
    assert abs(b['time']-a['time'])<.06 and abs(b['x']-a['x'])<1 and abs(b['z']-a['z'])<1 and 0<b['dt']<=.05,(a,b)
    p.wait_for_timeout(700);c=p.evaluate(STATE);assert p.evaluate("!document.body.classList.contains('photoing')&&document.getElementById('view').getBoundingClientRect().height===innerHeight")
    if ride:assert c['time']>a['time']+.4 and abs(c['x']-a['x'])+abs(c['z']-a['z'])>1.5,(a,c)
    assert not p.errors,p.errors;print('  back: moved',round(abs(b['x']-a['x'])+abs(b['z']-a['z']),2),'m in the first frame, riding on')

# Round him in places with trees, water and walls. Each view is drawn again with every tree sent, none left out for being
# out of sight: any difference is a tree the picture was missing. (Without shadows: their casters are the front of the list,
# which sending every tree loses.)
ALL="""()=>{const W=horse.activeField.woods,old=W.cull,c=document.createElement('canvas'),d=document.createElement('canvas');c.width=d.width=360;c.height=d.height=206;const read=x=>{const g=x.getContext('2d',{willReadFrequently:true});g.drawImage(horse.renderer.domElement,0,0,360,206);return g.getImageData(0,0,360,206).data};
 let sun;horse.scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow)sun=o});const dark=sun.shadow.intensity;sun.shadow.intensity=0;
 photo.draw();const a=read(c);W.cull=()=>{for(const q of W.cells.values())if(q.near)for(const m of q.near.children){const A=m.userData.all;if(!A)continue;m.instanceMatrix.array.set(A.m.subarray(0,16*A.n));m.instanceColor.array.set(A.c.subarray(0,3*A.n));m.count=A.n;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}};
 photo.draw();const b=read(d);W.cull=old;sun.shadow.intensity=dark;let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>60)n++;return n/(360*206)}"""
def places(b):
    p=start(b,'desk');print('places');p.evaluate("daylight.playing=false");wrong=0
    for name,x,z,yaw in (('lake',-60,-960,1.9),('wood',-866,-1840,1.2),('farm',3,-14,1.57),('mill',8,-600,-1.57),('meadow',-840,-1200,1)):
        p.evaluate("([x,z,y])=>{daylight.set(.4);placeHorse(x,z,y)}",[x,z,yaw]);p.wait_for_timeout(2500);enter(p);worst=0
        for i in range(8):
            p.evaluate("i=>{photo.off.set(0,0,0);Object.assign(photo.aim,{yaw:i*Math.PI/4,pitch:.16,far:i%2?16:7})}",i);p.evaluate("()=>{for(let i=0;i<40;i++)photo.draw()}");worst=max(worst,p.evaluate(ALL))
            if i in (1,4) and SHOTS:p.evaluate("photo.draw()");p.locator('#photo .shutter').click();p.wait_for_selector('#photo .print:not([hidden])');open(f'{SHOTS}/{name}-{i}.jpg','wb').write(base64.b64decode(p.evaluate(FILE)));p.locator('#photo .again').click()
        # The same measure with the trees still chosen for the view behind, to know that it would show.
        lost=max(p.evaluate("i=>{const W=horse.activeField.woods,c=W.cull;photo.aim.yaw=i*Math.PI/2;photo.draw();W.cull=()=>{};photo.aim.yaw+=Math.PI;const n=("+ALL+")();W.cull=c;return n}",i) for i in range(4));wrong=max(wrong,lost)
        print(f'  {name}: with every tree drawn {100*worst:.2f}% of a view differs at worst (chosen for the wrong way: {100*lost:.1f}%)');assert worst<.001,(name,worst)
        p.locator('#photo .shut').click();p.wait_for_function('!photo.open')
    assert wrong>.02,wrong;assert not p.errors,p.errors;p.close()

def mission(b):
    p=start(b,'desk');print('mission')
    p.evaluate("()=>import('./story.js').then(m=>{const s=m.story2;s.opened=true;s.mission={n:2,step:'leads',done:{}};quests.start();quests.go('storm')})");p.wait_for_selector('#talk:not([hidden])')
    can=lambda:p.evaluate('photo.can()')
    assert not can(),'on the phone'
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(100)
    p.wait_for_function('quests.cur&&!quests.busy&&!film.black');p.evaluate("horse.setGait(2)");p.wait_for_timeout(2500)
    p.evaluate("()=>{window.told=[];setTimeout(()=>told.push(performance.now()),1500);const id=setTimeout(()=>told.push('never'),1600);setTimeout(()=>clearTimeout(id),1400);fun.say('Test','Still here.',v=>v.copy(photo.him))}");p.wait_for_function('fun.line')
    a=enter(p);M="()=>({t:quests.cur?.time,id:quests.cur?.id,said:fun.line?.text,told:told.length,rings:quests.cur?.rings.map(r=>r.t),card:document.getElementById('banner')?.hidden})"
    m=p.evaluate(M);snap(p,'mission-in');p.locator('#photo input').evaluate("e=>{e.value=8;e.dispatchEvent(new Event('input'))}");p.wait_for_timeout(6000)
    p.evaluate("clearTimeout(setTimeout(()=>told.push('dropped'),10))");n=p.evaluate(M);assert m==n and m['told']==0,(m,n);picture(p,'mission',False);p.locator('#photo .again').click()
    leave(p,a);assert p.evaluate("quests.cur?.id==='storm'&&!daylight.playing");p.wait_for_function('told.length',timeout=4000);p.wait_for_timeout(500);t=p.evaluate(M);assert t['told']==1 and p.evaluate("typeof told[0]==='number'") and t['t']>m['t'],(m,t)
    print('  the storm waited at',round(m['t'],2),'s and goes on; a timer and a spoken line kept')
    # A fail puts him back at the start on a timer: not a moment to stop.
    p.evaluate("quests.cur.tick=()=>({fail:'Test.'})");p.wait_for_function('quests.ending');assert not can(),'failing';p.close()
    p=start(b,'desk');shut=lambda why:(p.wait_for_function("document.getElementById('takePhoto').classList.contains('na')",timeout=6000),print('  shut:',why))
    assert p.evaluate("photo.can()&&!document.getElementById('takePhoto').classList.contains('na')")
    p.evaluate("()=>{film.play({from:{pos:horse.camera.position.clone(),look:horse.controls.target.clone()},secs:60})}");p.wait_for_timeout(200);assert not p.evaluate('photo.can()||photo.enter()');shut('a shot');p.evaluate('film.end()');p.wait_for_function('photo.can()')
    p.locator('#examine').click();p.wait_for_timeout(300);assert not p.evaluate('photo.can()||photo.enter()');print('  shut: Examine');p.close()
    p=start(b,'desk');p.evaluate("()=>{stall.enter()}");p.wait_for_function('stall.open||stall.going');assert not p.evaluate('photo.can()||photo.enter()');print('  shut: the stable');p.close()
    p=start(b,'desk');p.evaluate("()=>{document.getElementById('watchOpening').click()}");p.wait_for_function('show.busy');assert not p.evaluate('photo.can()||photo.enter()');print('  shut: the opening');p.close()
    p=start(b,'desk');p.evaluate("()=>{fun.pipe.enter()}");p.wait_for_function('fun.pipe.trip||fun.pipe.open');assert not p.evaluate('photo.can()||photo.enter()');p.wait_for_function('fun.pipe.open');assert not p.evaluate('photo.can()||photo.enter()');print('  shut: the pipe');p.close()

with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=WK) if WK else pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"])
    for k in names:{'mission':mission,'places':places}[k](b) if k not in SIZES else tour(b,k)
    b.close();print('photo ok')
