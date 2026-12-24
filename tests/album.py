"""The album (album.js): python3 tests/album.py [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820]
Rides to a few odd things, sees a print of each drop in, opens the page, reloads, and starts a new story."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');W,H=map(int,opt.get('size','1180x820').split('x'))
URL=opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/")
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));g.on('dialog',lambda d:d.accept());ev=g.evaluate
    def ready():
        g.goto(URL,wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.album&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
        ev("""async()=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;const {story2:st}=await import('./story.js');window.st=st;const {VIEWS}=await import('./vista.js');window.PL=await import('./moments.js').catch(()=>({}));
          if(!st.opened){st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome'])fun.seen['nose-'+k]=1}}""")
    def shot(n):O and g.screenshot(path=f'{O}/album-{n}.png')
    ready();assert ev("Object.keys(album.kept).length")==0,'a new save has an empty album'
    ev("daylight.playing=true;daylight.set(.42)")
    def visit(id,js,secs=30):
        ev(js);g.wait_for_function("id=>album.kept[id]?.src",arg=id,timeout=secs*1000);k=ev("id=>album.kept[id]",id);O and open(f'{O}/print-{id}.jpg','wb').write(__import__('base64').b64decode(k['src'].split(',')[1]));print(id,'%d kB'%(len(k['src'])/1024),'at',round(k['t']*24,2))
    go="(x,z,yaw)=>{placeHorse(x,z,yaw);dog.jump(x-2,z+1.5,yaw);horse.setGait(0,false,true)}"
    visit('privy',"()=>{const p=fun.props.privy;(%s)(p.x+4,p.z+3,2.4)}"%go);g.wait_for_function("album.showing",timeout=15000);g.wait_for_timeout(1300);shot('drop0');g.wait_for_timeout(2300);shot('drop')
    visit('hat',"()=>{const p=fun.props.crow;(%s)(p.x+3,p.z+2.4,2.4)}"%go)
    ev("(%s)(-389,-190,1)"%go);g.wait_for_function("album.game.sites.get('fold')?.stock?.all?.length",timeout=20000)
    visit('sheep',"()=>{const a=album.game.sites.get('fold').stock.all[3];(%s)(a.x+9,a.z+8,2.4)}"%go)
    ev("(%s)(465,-348,1)"%go);g.wait_for_function("album.game.sites.get('pump')?.stock?.all?.length",timeout=20000)
    visit('cows',"()=>{const a=album.game.sites.get('pump').stock.all[0];(%s)(a.x+7,a.z+6,2.4)}"%go)
    if 'crows' in sys.argv:visit('crows',"()=>{(%s)(606+16,-333+9,2.6);setTimeout(()=>horse.setGait(1,false,true),400)}"%go,60)
    ev("daylight.set(.92)");ev("(%s)(-905,-1206,.4)"%go);g.wait_for_function("bed.offer",timeout=25000);g.keyboard.press('Enter')
    visit('slept',"0",25);g.wait_for_function("!bed.busy",timeout=40000)
    g.wait_for_timeout(2500);g.wait_for_function("!album.showing",timeout=40000)
    g.locator('#menuToggle').click();g.locator('#openJournal').click();g.wait_for_timeout(500);assert g.locator('[data-tab=album] i').count()==1,'a dot on the tab';shot('papers')
    g.locator('[data-tab=album]').click();g.wait_for_timeout(700);shot('page0');g.wait_for_timeout(2600);shot('page');n=g.locator('[data-print]').count();print('prints',n,'empty',g.locator('.print.empty').count(),repr(g.locator('.tally').inner_text()));assert n>=5
    g.locator('[data-print=slept]').click();g.wait_for_timeout(600);shot('one');print(repr(g.locator('#paperBody').inner_text()));g.locator('#paperBack').click();assert g.locator('[data-print]').count()==n
    g.locator('#paperBody').evaluate("e=>e.scrollTop=e.scrollHeight");g.wait_for_timeout(300);shot('hints');g.locator('#paperClose').click()
    # a save from before the album: what he had done is listed, without a picture, and a repeat gets one
    ev("()=>{for(const k of ['race','gary'])fun.seen[k]=1;horse.PLAYER.animal.state.v=0;}");g.wait_for_timeout(600)
    ev("async()=>{(await import('./world.js')).saveStory();const k=JSON.parse(localStorage.horseAtlasAlbum1);delete k.race;delete k.gary;localStorage.horseAtlasAlbum1=JSON.stringify(k)}")
    ready();print('after a reload',ev("Object.entries(album.kept).map(([k,o])=>k+(o.src?'':' (no picture)'))"));assert ev("album.kept.slept?.src?.length>5000&&!!album.kept.race&&!album.kept.race.src")
    ev("fun.seen.race=2");g.wait_for_function("album.kept.race.src",timeout=5000);print('a second race got its picture');print('stored',ev("Math.round(localStorage.horseAtlasAlbum1.length/1024)"),'kB')
    ev("async()=>{(await import('./story.js')).resetStory2()}");assert ev("localStorage.getItem('horseAtlasAlbum1')") is None
    assert not bad,bad;print('album ok');b.close()
