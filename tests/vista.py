"""Arriving somewhere for the first time (vista.js): ride up to places and look.
  python3 tests/vista.py [mill falls ...] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=820x1180]"""
from playwright.sync_api import sync_playwright
import sys
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');ids=[a for a in sys.argv[1:] if '=' not in a] or ['mill','hidden'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as p:
    b=p.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else p.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]))
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    g.evaluate("""async()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;daylight.playing=false;daylight.set(.42);window.S=horse.PLAYER.animal.state;window.VA=await import('./valley.js');window.VW=(await import('./vista.js')).VIEWS;
      const {story2:st}=await import('./story.js');st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows'])fun.seen[k]=1;fun.digs.give(['pump','camp','siding','mine','creek','upper','ridge']);for(const k in VW)fun.seen['nose-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome'])fun.seen['nose-'+k]=1}""")
    for id in ids:
        # come up the nearest trail towards it, from outside the ring
        r=g.evaluate("""id=>{const [x,z]=VA.places[id],near=VW[id][1];let b=null;for(const t of VA.trails)for(let i=1;i<t.length;i++)for(const [A,B] of [[t[i-1],t[i]],[t[i],t[i-1]]]){const d=Math.hypot(A[0]-x,A[1]-z),e=Math.hypot(B[0]-x,B[1]-z);if(e<d-3){const q=Math.abs(d-near-8);if(!b||q<b[0])b=[q,A[0],A[1],Math.atan2(-(B[1]-A[1]),B[0]-A[0]),d]}}
          for(const k in VW)fun.seen['vista-'+k]=1;delete fun.seen['vista-'+id];placeHorse(b[1],b[2],b[3]);dog.jump(b[1]-3,b[2],b[3]);if(id==='hidden'){placeHorse(480,-2222,Math.PI/2);dog.jump(481,-2219,1.57);b=[0,0,0,0,108]}horse.setGait(2,false,true);return b.map(v=>+v.toFixed(1))}""",id)
        g.wait_for_function("id=>fun.seen['vista-'+id]",arg=id,timeout=30000);d=g.evaluate("id=>Math.hypot(VA.places[id][0]-S.x,VA.places[id][1]-S.z)|0",id);x=g.evaluate("[S.x,S.z]")
        g.wait_for_function("document.getElementById('vista').classList.contains('on')");g.wait_for_timeout(1800);assert g.evaluate("([x,z])=>Math.hypot(S.x-x,S.z-z)>1.5",x),'he should keep going'
        if O:g.screenshot(path=f'{O}/v-{id}.png')
        g.wait_for_function("!film.active",timeout=12000);print(id,'at',d,'m')
    # a key gives the picture back at once, and in a mission it keeps out of the way
    r="()=>{const p=VA.places.mill;delete fun.seen['vista-mill'];fun.wild.view.show('mill')}"
    g.evaluate(r);g.wait_for_timeout(1500);g.keyboard.press('a');g.wait_for_function("!film.active&&!document.getElementById('vista').classList.contains('on')",timeout=2500)
    assert not bad,bad;print('vista ok')
    b.close()
