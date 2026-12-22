"""The game by touch in Safari's engine: python3 tests/touch.py land|port|phone [shots folder]
Plays the start of Linda by taps, and lists anything small, covered or overlapping. WEBKIT= names another launcher if
Playwright's own will not start. The map's empty box overlaps other things without covering them, so it is left out."""
import os,sys
from playwright.sync_api import sync_playwright
SHOTS=sys.argv[2] if len(sys.argv)>2 else None;mode=sys.argv[1]   # land | port | phone
AUDIT="""()=>{const vis=e=>{if(e.closest('[hidden]'))return null;const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(c.visibility==='hidden'||c.display==='none'||+c.opacity<.05||r.width<2||r.height<2||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return null;return r};
 const out=[];const name=e=>(e.id||e.className||e.tagName)+':'+(e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,22);
 for(const e of document.querySelectorAll('button,a[href],input,select')){const r=vis(e);if(!r)continue;const x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);if(Math.min(r.width,r.height)<40)out.push('small '+name(e)+' '+Math.round(r.width)+'x'+Math.round(r.height));if(t&&!e.contains(t)&&!t.contains(e))out.push('covered '+name(e)+' by '+name(t))}
 const H=['goal','pin','banner','clock','meter','talk','act','aside','reach','minimap','gaits','tod','walkHome','playHeader','rideHint'].map(i=>document.getElementById(i)).filter(e=>e&&vis(e));const bars=[...document.querySelectorAll('#playBar,#gaitBar,.gaits,#steer button,#examine,#menuBtn')].filter(vis);const A=[...H,...bars];
 for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){if(A[i].contains(A[j])||A[j].contains(A[i]))continue;const a=vis(A[i]),b=vis(A[j]);const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>4&&h>4)out.push('overlap '+(A[i].id||A[i].className)+' / '+(A[j].id||A[j].className)+' '+Math.round(w)+'x'+Math.round(h))}
 for(const k of document.querySelectorAll('kbd'))if(vis(k))out.push('key hint shown: '+name(k.parentElement));
 if(document.documentElement.scrollWidth>innerWidth+1)out.push('page wider than screen');return [...new Set(out)]}"""
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ.get('WEBKIT'));n={'land':'iPad Pro 11 landscape','port':'iPad (gen 7)','phone':'iPhone 13'}[mode];d=dict(pw.devices[n]);d.pop('default_browser_type',None);d['device_scale_factor']=1
    p=b.new_context(**d).new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)[:200]));p.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' else None);p.set_default_timeout(25000)
    def look(tag):
        SHOTS and p.screenshot(path=f'{SHOTS}/{mode}-{tag}.jpg',type='jpeg');print(f'[{tag}]',*[l for l in p.evaluate(AUDIT) if 'minimap' not in l],sep='\n   ',flush=True)
    p.goto('http://127.0.0.1:8445/');p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready",timeout=60000);p.wait_for_timeout(1200)
    print('frame ms',p.evaluate("()=>new Promise(r=>{const g=[];let l=performance.now();const t0=l;(function f(){const n=performance.now();g.push(n-l);l=n;n-t0<3000?requestAnimationFrame(f):(g.sort((a,b)=>a-b),r([g.length,Math.round(g[g.length>>1])]))})()})"))
    look('first')
    p.evaluate("()=>import('./story.js').then(m=>{window.st=m.story2;st.opened=true;for(const i of ['flyer','earl-log','letter-meadow'])st.papers.add(i);st.mission={n:2,step:'leads',done:{gus:40,flyers:75,course:30}};document.getElementById('begin')?.remove();quests.start();window.S=horse.PLAYER.animal.state;fun.seen.sheep=1;placeHorse(-222,-434,-2.6)})");p.wait_for_timeout(3000)
    look('offer');p.locator('#act').tap();p.wait_for_selector('#talk:not([hidden])');p.wait_for_timeout(1500);look('talk')
    for _ in range(60):
        if p.locator('#talk').is_hidden():break
        if p.locator('#talk nav button').count():look('choice');p.locator('#talk nav button').first.tap()
        else:p.locator('#talk').tap()
        p.wait_for_timeout(160)
    p.wait_for_function('quests.cur&&!quests.busy');p.wait_for_timeout(1200);look('card');p.wait_for_timeout(4200)
    p.locator('button',has_text='Trot').first.tap();p.wait_for_timeout(2500);print('trot by tap: v',p.evaluate("+S.v.toFixed(1)"));look('ride')
    p.evaluate("()=>{const F=quests.cur.flock.all;for(let i=0;i<8;i++){F[i].x=-429+i*.5-2;F[i].z=-230}}");p.wait_for_timeout(1500);look('meter')
    print('two fingers',p.evaluate('''async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),b=[...document.querySelectorAll('button')],L=b.find(e=>e.getAttribute('aria-label')?.match(/left/i)&&e.offsetParent&&e.getBoundingClientRect().bottom>innerHeight-120),C=b.find(e=>e.textContent.trim()==='Canter');
      const ev=(e,t,id)=>{const r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',isPrimary:id===11,bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0,buttons:t==='pointerup'?0:1}))};
      if(!L||!C)return ['no button',!!L,!!C];const y0=S.yaw;ev(L,'pointerdown',11);await w(500);const s1=S.steer;ev(C,'pointerdown',12);ev(C,'pointerup',12);C.click();await w(900);const s2=S.steer,g=S.gait;ev(L,'pointerup',11);await w(300);return {steerBefore:s1,steerDuring:s2,gait:g,steerAfter:S.steer,turned:+(S.yaw-y0).toFixed(2)}}'''))
    print('errors',err[:6]);b.close()
