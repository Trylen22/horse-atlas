"""The cow's atlas: opened from the horse's, every part chosen, quiz, and back again.
   python3 tests/cow_atlas.py [port|url] [webkit] [out dir]"""
import os,sys
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']
url=(a[0] if a and a[0].startswith('http') else f"http://127.0.0.1:{a[0] if a else 8440}/"); out=a[1] if len(a)>1 else None
with sync_playwright() as pw:
    b=(pw.webkit.launch(executable_path=os.environ.get('webkit')) if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']))
    p=b.new_page(viewport={'width':820,'height':1180} if wk else {'width':1440,'height':900}); p.set_default_timeout(20000); errs=[]
    p.on('pageerror',lambda e:(errs.append(str(e)),print('ERR',e))); p.on('console',lambda m:(errs.append(m.text),print('CON',m.text)) if m.type=='error' else None)
    shot=lambda n:out and p.screenshot(path=f"{out}/{'wk-' if wk else ''}cow-{n}.png")
    p.goto(url,timeout=60000); p.wait_for_function('Number.isFinite(window.introDone)',timeout=90000)
    A=p.locator('#atlas'); st=lambda:p.evaluate("document.querySelector('#atlas').atlasState()"); btn=lambda t:A.get_by_role('button',name=t,exact=True)
    def to(kind,title):
        p.click(f'#atlas [data-animal={kind}]'); p.wait_for_function(f"document.querySelector('#atlas h1').textContent=='{title}' && document.querySelectorAll('#atlas').length==1",timeout=60000); p.wait_for_timeout(1700)
    p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=60000); p.wait_for_function("document.querySelector('#atlas').atlasState().shown>200"); p.wait_for_timeout(500); shot('from-horse')
    to('cow','Cow Atlas'); s=st(); N=s['shown']; print('cow',s,p.inner_text('#count')); assert N>70 and all(v for k,v in s['on'].items() if k not in('synovial','skin','landmark')); shot('all')
    for v in('Right','Cranial','Caudal','Dorsal','Medial'): btn(v).click(); p.wait_for_timeout(800); shot(v.lower())
    btn('Left').click(); p.wait_for_timeout(800)
    p.click('#layers [data-layer=muscle_sup]'); p.wait_for_timeout(200); shot('deep'); p.click('#layers [data-layer=muscle_deep]'); p.wait_for_timeout(200); shot('vessels'); [p.click(f'#layers [data-layer={k}]') for k in('artery','vein','nerve')]; p.wait_for_timeout(200); shot('organs'); p.click('#layers [data-layer=organ]'); p.click('#layers [data-layer=lymph]'); assert p.locator('#layers [data-layer=tendon]').count()==0; p.wait_for_timeout(200); assert st()['shown']==0; shot('bones')
    for k in('muscle_sup','muscle_deep','lymph','artery','vein','nerve','organ'):p.click(f'#layers [data-layer={k}]')
    assert st()['shown']==N
    rows=p.locator('#regions button'); n=rows.count(); print('rows',n)
    for i in range(n):      # every row opens with facts and the part in view
        t=rows.nth(i).evaluate("e=>{e.closest('details').open=true;return e.textContent}"); rows.nth(i).click(); p.wait_for_timeout(620); f=p.inner_text('#facts'); assert t in f and (len(f)>90),(t,f); shot('p-'+''.join(c if c.isalnum() else '-' for c in t.lower())[:28])
    btn('Show all').click(); assert st()['on']['skin'] and st()['on']['synovial']; p.click('#layers [data-layer=skin]'); p.click('#layers [data-layer=synovial]'); p.wait_for_timeout(800); assert st()['glass']==0 and st()['shown']==N      # her skin muscle came with its row
    p.fill('#atlas input','facial nerve'); btn('Facial nerve (VII)').click(); p.wait_for_timeout(700); print('supply',p.inner_text('[data-supply]')); p.click('[data-supply]'); p.wait_for_timeout(800); shot('supply'); btn('Show all').click(); p.wait_for_timeout(700)
    p.click('#labels'); p.wait_for_timeout(200); assert p.locator('.tag').count()>5; shot('labels'); p.click('#labels')
    p.click('#section'); p.wait_for_timeout(900); shot('cut'); p.click('#cut [data-plane=Sagittal]'); p.wait_for_timeout(900); c=p.evaluate("document.querySelector('#atlas').sectionState()"); assert c['on'] and {'skull','brain_m'}<=set(c['faces']),c; shot('cut-mid'); p.click('#section'); p.wait_for_timeout(300); assert st()['shown']==N and st()['glass']==0; btn('Left').click(); p.wait_for_timeout(700)
    p.click('#quiz'); offered=p.locator('[data-q=subject] option').evaluate_all('a=>a.map(o=>o.value)'); assert offered==['bone','muscle_sup','muscle_deep','nerve','organ','lymph'],offered      # she has no feet yet and only one joint
    for sub in('bone','muscle_sup','muscle_deep','nerve','organ','lymph'):
        p.select_option('[data-q=subject]',sub)
        for q in('find','name') if sub=='bone' else ('find','name','recall'):
            p.click(f'[data-q={q}]'); p.wait_for_timeout(350); k=p.evaluate("document.querySelector('#atlas').quizState()")
            for _ in range(25 if q=='recall' and not wk else 0):      # many draws: always four answers, never two that name the same nerve
                t=p.locator('.qopts button').all_inner_texts(); assert len(set(t))==4,(sub,t)
                if 'Which nerve' in p.inner_text('.qask') or 'WHICH NERVE' in p.inner_text('.qask'): assert sum('acial' in x for x in t)<2 and sum('andibular' in x for x in t)<2,t
                k=p.evaluate("document.querySelector('#atlas').quizState()"); wrong=next(b for b in p.locator('.qopts button').all() if b.get_attribute('data-id')!=k['target']); wrong.click(); assert "It's" in p.inner_text('.qresult'); p.click('[data-q=next]') if p.locator('[data-q=next]').count() else p.locator('#quizbox').get_by_role('button',name='Next',exact=True).click(); p.wait_for_timeout(60)
            k=p.evaluate("document.querySelector('#atlas').quizState()")
            if q!='find': assert len(set(p.locator('.qopts button').all_inner_texts()))==4,(sub,q); p.click(f".qopts [data-id={k['target']}]"); assert 'Correct' in p.inner_text('.qresult'); shot(f'quiz-{sub}-{q}')
    for sub in('bone','muscle_deep','organ'):
        p.select_option('[data-q=subject]',sub); p.click('[data-q=type]'); n=p.evaluate("document.querySelector('#atlas').quizName()"); p.fill('.qtype input',n.split(' (')[0]); p.press('.qtype input','Enter'); assert 'Correct' in p.inner_text('.qresult'),(n,p.inner_text('#quizbox'))
    p.click('[data-q=stop]'); p.wait_for_timeout(700); assert st()['shown']==N
    p.click('#atlas #about'); assert 'Polish Academy' in p.inner_text('#atlas dialog'); shot('about'); p.locator('#atlas dialog button').click()
    if not wk: p.set_viewport_size({'width':390,'height':844}); p.wait_for_timeout(900); shot('phone'); assert A.locator('header').evaluate('e=>e.scrollWidth<=e.clientWidth'); p.set_viewport_size({'width':1440,'height':900}); p.wait_for_timeout(500)
    to('horse','Horse Atlas'); assert st()['shown']>400; to('cow','Cow Atlas'); assert st()['shown']==N
    # out from the cow into the game, and E is the horse again
    p.click('#return'); p.wait_for_selector('#atlas',state='hidden',timeout=60000); p.wait_for_timeout(400); p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=60000); assert p.inner_text('#atlas h1')=='Horse Atlas'
    p.click('#return'); p.wait_for_selector('#atlas',state='hidden',timeout=60000)
    assert not errs,errs; print('ok'); b.close()
