"""Usage: python3 tests/story.py [photos] [read] [props] [meet]   (no argument: all of them, one after another).
Each part starts from its own fresh browser, so the parts can also run side by side.

Ride the story and photograph the streamed props using the live WebGL camera."""
import math
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL='http://127.0.0.1:'+__import__('os').environ.get('HORSE_PORT','8445')+'/'
OUT=Path('docs/bigworld/story')
OUT.mkdir(exist_ok=True)

def ready():
    p.wait_for_function('Number.isFinite(window.introDone)',timeout=60000)
    p.wait_for_selector('#loader',state='hidden')
    gpu=p.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      daylight.playing=false;
      horse.IDLE.auto=false;
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.relocate=(x,z,yaw)=>{
        const {state:s,legs}=horse;
        Object.assign(s,{x,z,yaw,headF:yaw,fieldCap:Infinity,omegaF:0,bend:0});
        for(const l of legs) for(const a of [l.lock,l.gNow,l.p0]) {
          a.copy(l.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw);
          a.x+=x;a.z+=z;
        }
      };
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu,flush=True)
    assert 'NVIDIA' in gpu

def ride(x,z,t=.38,yaw=1.570796):
    p.evaluate("""async ([x,z,t,yaw])=>{
      daylight.set(t);relocate(x,z,yaw);await frames(42);
    }""",[x,z,t,yaw])

def view(x,z,h,u,v,w):
    p.evaluate("""async ([x,z,h,u,v,w])=>{
      const {camera,controls,region:r}=horse;
      controls.minDistance=.25;
      controls.target.set(x,r.ground(x,z)+h,z);
      camera.position.copy(controls.target).add(new THREE_.Vector3(u,v,w));
      controls.update();await frames(12);
    }""",[x,z,h,u,v,w])

def shot(name,*camera):
    if camera:view(*camera)
    p.screenshot(path=OUT/(name+'.jpg'),quality=91)

def photos():
    ride(3,-29)
    shot('faded-post',.199,-35.895,1.08,.74,.43,2.54)
    ride(-3,-575.4)
    shot('shoe',-7.55,-575.45,4.05,2.65,.08,.51)
    shot('gus',-7.47,-575.45,2.08,2.97,.09,.36)
    ride(-910,-611)
    shot('earl',-914.83,-615.83,1.55,.2,.23,2.78)
    ride(-902,-605)
    shot('well',-898,-608.46,.92,.43,.42,2.32)
    ride(751,-467)
    shot('flyer',747,-470.74,1.53,.51,.22,3.46)
    shot('bark',747,-470.74,1.01,.75,.09,1.32)
    ride(-870,-1228)
    shot('ring',-870,-1240,.4,5,28,19)
    shot('circle',-866,-1233,.4,1.4,2.7,2.4)
    ride(-96,-1031,.267)
    shot('marsh',-103,-1029.42,0,3.4,2.71,1.24)
    ride(-866,-1857,.45)
    shot('board',-857.4,-1863.06,1.64,.45,.25,3.81)
    shot('hair',-860.34,-1862.19,1.52,.73,.2,2.96)
    ride(-1040,-2349)
    shot('lookout',-1039,-2354.45,1.6,1.1,1.3,5.3)
    ride(487,-2036)
    shot('halter',482.87,-2038.82,1.83,1.72,1.17,2.48)

def progress():
    return p.evaluate("JSON.parse(localStorage.horseAtlasValley1).story2")

def menu():
    p.click('#menuToggle')
    p.click('#openJournal')

def paper_data():
    return p.evaluate("async ()=>Object.fromEntries((await import('./papers.js')).papers.filter(q=>!q.when).map(q=>[q.id,q]))")

def verify_copy():
    papers=paper_data()
    for id in progress()['papers']:
        paper=papers[id]
        p.click('[data-page="'+id+'"]')
        assert p.locator('#paperTitle').text_content()==paper['title']
        expected=[]
        for line in paper['lines']:
            if line=='*Ballpoint*' or line.startswith('|---'):
                continue
            if line.startswith('|'):
                expected.append([cell.strip() for cell in line[1:-1].split('|')])
            else:
                expected.append(line.replace('**',''))
        actual=p.locator('#paperBody p, #paperBody tr').evaluate_all(
            "els=>els.map(e=>e.cells?[...e.cells].map(c=>c.textContent):e.textContent)")
        assert expected==actual,(id,expected,actual)
        p.click('#paperBack')

def read_route():
    order=[]
    def pickup(id,site,x,z,dx=0,dz=2,tap=False):
        ride(x,z)
        u,v,h=p.evaluate("""([site,id])=>{
          const mesh=horse.activeField.sites.get(site).papers.find(m=>m.userData.paper===id);
          const pos=mesh.getWorldPosition(new THREE_.Vector3());
          return [pos.x,pos.z,pos.y-horse.region.ground(pos.x,pos.z)];
        }""",[site,id])
        ride(u+dx,v+dz,yaw=math.atan2(dz,-dx))
        assert progress()['papers']==order
        assert p.locator('#journal').is_hidden()
        if tap:
            # Aim the camera straight at this sheet; papers that share a board are told apart by the tap.
            view(u,v,h,dx*.6,.12,dz*.6+.01)
            p.mouse.click(800,480)
        else:
            p.keyboard.press('Enter')
        p.wait_for_selector('#journal:not([hidden])')
        order.append(id)
        assert progress()['papers']==order
        assert id in progress()['evidence']
        p.click('#paperClose')

    ride(-9,-23.4,yaw=-math.pi/2)
    p.keyboard.press('Enter')
    assert progress()['papers']==[]
    pickup('ann','farm',-9,-23.4,tap=True)
    pickup('journal','farm',-10,-33,2.7,0)
    pickup('exam-oct','farm',-10,-31.5,2.6,0)
    pickup('invoice-nov','farm',-8,-34,-2.7,0)
    pickup('gus-bill','mill',-5.4,-575.4,2,0)
    pickup('flyer','orchard',749,-468)
    pickup('earl-log','homestead',-915,-613,tap=True)
    pickup('county-letter','homestead',-915,-613,tap=True)
    pickup('earl-record','homestead',-915,-613,tap=True)
    pickup('letter-well','homestead',-897,-607)
    ride(-96,-1025)
    ride(-101,-1027)
    assert 'lake' not in progress()['evidence']
    assert not p.evaluate("horse.activeField.sites.get('lake').group.getObjectByName('hoofprints').visible")
    p.evaluate('daylight.set(.26)')
    p.wait_for_function("JSON.parse(localStorage.horseAtlasValley1).story2.evidence.includes('lake')")
    assert p.evaluate("horse.activeField.sites.get('lake').group.getObjectByName('hoofprints').visible")
    pickup('letter-pier','lake',-101,-1027,0,-2)
    pickup('letter-meadow','meadow',-870,-1230)
    pickup('board','forest',-859,-1860)
    pickup('lily-lookout','lookout',-1040,-2352)
    pickup('letter-cleft','falls',486,-2036)
    papers=paper_data()
    assert set(order)==set(papers)
    assert knowledge()==[True,True,True]
    p.reload()
    ready()
    ride(3.25,-24)
    menu()
    assert p.locator('#paperBody button[data-page]').evaluate_all('els=>els.map(e=>e.dataset.page)')==order
    assert p.locator('.torn').count()==0
    verify_copy()
    p.evaluate('frames(24)')
    p.mouse.move(40,400)
    shot('papers',10,-32,1.22,-2.8,1.25,8.4)
    p.set_viewport_size(dict(width=390,height=844))
    p.click('[data-page=exam-oct]')
    assert p.locator('#paperBody').evaluate('el=>el.scrollWidth<=el.clientWidth')
    p.locator('.see').scroll_into_view_if_needed()
    assert p.locator('.see').bounding_box()['y']<790
    p.set_viewport_size(dict(width=1600,height=960))
    p.click('#paperClose')
    for id,paper in papers.items():
        if 'see' not in paper:continue
        name=paper['see']
        menu()
        p.click('[data-page="'+id+'"]')
        p.click('.see')
        p.wait_for_selector('#atlas[open] main:not([inert])')
        text=p.locator('#facts h2').inner_text()
        print(id,text,flush=True)
        assert name in text
        assert p.locator('#actions button').nth(1).get_attribute('aria-pressed')=='true'
        p.click('#return')
        p.wait_for_function('!document.querySelector("#atlas").open && horse.controls.enabled')

def knowledge():
    return p.evaluate("""async ()=>{
      const {knows}=await import('./story.js');
      return ['cut','why','martha'].map(knows);
    }""")

def props_route():
    def reset():
        p.evaluate("""async ()=>{
          const {resetStory2,writeCheckpoint}=await import('./story.js');
          resetStory2();writeCheckpoint({});
        }""")
        p.reload()
        ready()
        assert knowledge()==[False,False,False]

    def inspect(id,x,z,aim=None,yaw=math.pi/2):
        ride(x,z,yaw=yaw)
        assert id not in progress()['evidence']
        if aim:
            view(*aim)
            p.mouse.click(800,480)
        else:
            p.keyboard.press('Enter')
        assert p.locator('#journal').is_hidden(),id
        assert progress()['papers']==[]
        assert id in progress()['evidence'],(id,progress())
        p.wait_for_function('!film.active')

    calendar=(-5.2,-35.35,2.69,-1.15,.1,1.8)
    bed=(-12.58,-34.85,.72,1.05,.29,1.8)
    carving=(-898,-608.34,.86,.1,.1,1.4)
    reset()
    inspect('rail-sawn',5.2,-33.8)
    inspect('rail-trestle',-8.36,-32.7)
    inspect('calendar',-8.3,-33.2,calendar)
    inspect('bed',-10.1,-33.4,bed)
    inspect('buckets',-10,-31.5,(-13.47,-31.72,.38,.61,1.05,.24))
    inspect('halter-cleft',485.1,-2038.82,(482.87,-2038.82,1.83,1.1,.5,.6),yaw=math.pi)   # a tap: Enter takes the letter under it
    assert knowledge()==[True,True,False]
    inspect('well-carving',-898,-606,carving)
    assert knowledge()==[True,True,True]

    reset()
    inspect('well-carving',-898,-606,carving)
    inspect('bed',-10.1,-33.4,bed)
    inspect('saw',-10.1,-33,(-13.75,-33,2.063,1.6,.03,.01))
    inspect('rail-sawn',5.2,-33.8)
    inspect('quid',-6.65,-566.1)
    inspect('calendar',-8.3,-33.2,calendar)
    assert knowledge()==[True,True,True]
    ride(-1040,-2352,.5)
    assert 'lookout-view' not in progress()['evidence']
    ride(-1040,-2352,.72)
    assert 'lookout-view' in progress()['evidence']
    reset()

def meet():
    ride(480,-2300,.5)
    assert p.evaluate('horse.activeField.herd.horses.length')==0
    ride(480,-2300,.715)
    assert p.evaluate('horse.activeField.herd.horses.length')==6
    shot('herd',481,-2329,1.8,6,3.1,19)
    print('Herd fps',p.evaluate("""async ()=>{
        const start=performance.now();await frames(180);return 180000/(performance.now()-start)
    }"""),flush=True)
    p.keyboard.press('5')
    p.wait_for_function("horse.activeField.herd.phase==='fleeing'")
    p.evaluate('frames(78)')
    p.keyboard.press('1')
    p.wait_for_function('horse.state.v===0')
    shot('spook',481,-2334,1.3,10,3.8,19)
    print('spooked',p.evaluate('horse.activeField.herd.horses.map(h=>[h.x,h.z,h.speed])'),flush=True)
    assert p.evaluate("horse.activeField.herd.horses[0].z < -2328")
    p.wait_for_function("horse.activeField.herd.phase!=='fleeing'",timeout=16000)
    assert p.evaluate("horse.activeField.herd.horses.every(h=>h.mare ? h.z > -2360 : h.z < -2390)")   # the old mare gives up long before the band
    ride(480,-2300,.5)
    ride(480,-2307,.705)
    p.keyboard.press('3')
    p.wait_for_function("horse.activeField.herd.phase==='wary'")
    p.evaluate('frames(48)')
    assert p.evaluate('horse.activeField.herd.horses[0].speed===0')
    p.keyboard.press('2')
    p.wait_for_function("horse.activeField.herd.phase==='approach'")
    p.wait_for_function('horse.state.v===0',timeout=16000)
    print('stopped',p.evaluate('[horse.state.x,horse.state.z,horse.activeField.herd.phase]'),flush=True)
    view(480,p.evaluate('horse.state.z-1.72'),1.18,8.92,1.18,1.43)
    p.wait_for_function('horse.activeField.herd.touch>.65',timeout=4000)
    shot('touch')
    p.wait_for_function("horse.activeField.herd.phase==='met'")
    p.evaluate('frames(23)')
    state=progress()
    assert state['mare']['met'] is True
    assert state['ending'] is None
    assert p.locator('#journal').is_hidden()
    assert p.evaluate("horse.scene.getObjectByName('Storm gap').visible")
    assert p.evaluate('''async ()=>{
        const ctx=new AudioContext();
        const data=await (await fetch('assets/sound/nicker.mp3')).arrayBuffer();
        const nicker=await ctx.decodeAudioData(data);
        await ctx.close();
        // The touch no longer opens a page, so no paper sound (.36 s); the nicker must still play.
        return voices.includes(nicker.duration) && !voices.some(t=>Math.abs(t-.36)<.001)
    }''')
    p.reload()
    ready()
    with p.expect_navigation():
        p.click('#menuToggle')
        p.click('#homeFarm')
    ready()
    ride(3.25,-24)
    assert progress()['mare']['met'] is True
    assert p.evaluate("horse.scene.getObjectByName('Storm gap').visible")
    menu()
    assert p.locator('[data-page]').evaluate_all('els=>els.map(e=>e.dataset.page)')==progress()['papers']
    p.click('#paperClose')
    ride(3.25,-24)
    p.keyboard.press('2')
    p.wait_for_function('horse.state.z < -39',timeout=16000)
    p.keyboard.press('1')
    p.once("dialog",lambda dialog:dialog.accept())
    with p.expect_navigation():
        p.click('#menuToggle')
        p.click('#resetStory')
    ready()
    assert progress()==dict(papers=[],evidence=[],ending=None,day=0,
                            cards={},mission=None,opened=False,mare=dict(where='hollow',met=False,x=None,z=None,halter='cleft'))
    assert p.evaluate("horse.scene.getObjectByName('Storm gap').visible")

with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu"])
    p=b.new_page(viewport=dict(width=1600,height=960))
    errors=[]
    def error(e):
        errors.append(str(e))
        print(e,flush=True)
    p.on('pageerror',error)
    p.on('console',lambda m:error(m.text) if m.type=='error' else None)
    p.set_default_timeout(12000)
    p.add_init_script('''window.voices=[];
        const start=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
            if(this.buffer)voices.push(this.buffer.duration);
            return start.apply(this,args);
        };''')
    p.goto(URL)
    ready()
    parts=dict(photos=photos,read=read_route,props=props_route,meet=meet)
    for name in sys.argv[1:] or parts:
        parts[name]()
        print(name,'ok',flush=True)
    assert not errors,errors
    b.close()
