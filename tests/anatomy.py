"""Examine's soft tissue: layers, picking, facts, hiding, search, labels and the muscle quiz.
   python3 tests/anatomy.py [port|url] [webkit] [out dir]"""
import os,sys
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']
url=(a[0] if a and a[0].startswith('http') else f"http://127.0.0.1:{a[0] if a else 8440}/"); out=a[1] if len(a)>1 else None
with sync_playwright() as pw:
    b=(pw.webkit.launch(executable_path=os.environ.get('webkit')) if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']))
    p=b.new_page(viewport={'width':820,'height':1180} if wk else {'width':1440,'height':900}); p.set_default_timeout(20000); errs=[]
    p.on('pageerror',lambda e:(errs.append(str(e)),print('ERR',e))); p.on('console',lambda m:(errs.append(m.text),print('CON',m.text)) if m.type=='error' else None)
    shot=lambda n:out and p.screenshot(path=f"{out}/{'wk-' if wk else ''}{n}.png")
    p.goto(url); p.wait_for_function('Number.isFinite(window.introDone)',timeout=90000)
    A=p.locator('#atlas'); st=lambda:p.evaluate("document.querySelector('#atlas').atlasState()"); btn=lambda t:A.get_by_role('button',name=t,exact=True)
    p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=60000)
    p.wait_for_function("document.querySelector('#atlas').atlasState().shown===102",timeout=8000); p.wait_for_timeout(1400); s=st(); assert all(s['on'].values()) and s['glass']==0,s; shot('all')
    # peel by layer
    p.click('#layers [data-layer=muscle_sup]'); assert not st()['on']['muscle_sup'] and st()['shown']<102; shot('deep')
    p.click('#layers [data-layer=muscle_deep]'); p.click('#layers [data-layer=tendon]'); assert st()['shown']==0; shot('bones')
    for k in ('muscle_sup','muscle_deep','tendon'):p.click(f'#layers [data-layer={k}]')
    assert st()['shown']==102
    # from the list: a deep muscle shows through the ones above it
    p.fill('#atlas input','brachialis'); btn('Brachialis').click(); p.wait_for_timeout(900); s=st(); assert s['choice']=='brachialis_l' and s['glass']>0,s
    t=p.inner_text('#facts'); assert all(x in t for x in('Origin','Insertion','Action','Nerve','Musculocutaneous')),t; shot('through')
    btn('Isolate region').click(); p.wait_for_timeout(700); shot('region'); btn('Show all').click(); p.wait_for_timeout(800); assert st()['glass']==0
    # by its nerve
    p.fill('#atlas input','suprascapular'); assert p.locator('#regions button:visible').count()==2; p.fill('#atlas input','')
    # a bone from the list shows through too
    p.fill('#atlas input','scapula, left'); p.locator('#regions button:visible').first.click(); p.wait_for_timeout(800); assert st()['glass']==102,st(); shot('bone'); btn('Show all').click(); p.wait_for_timeout(800)
    # click one on the body, then take it off
    r=p.locator('#atlas article').bounding_box(); x,y=r['x']+r['width']*.5,r['y']+r['height']*.42; p.mouse.click(x,y); c=st()['choice']; print('clicked',c); assert c and c.endswith('_l')
    btn('Hide').click(); assert st()['shown']==100; p.mouse.click(x,y); c2=st()['choice']; print('under it',c2); assert c2!=c; btn('Show all').click(); p.wait_for_timeout(800)
    p.click('#labels'); p.wait_for_timeout(200); n=p.locator('.tag').count(); print('labels',n); assert n>5; shot('labels'); p.click('#labels')
    # quiz on muscles
    p.click('#quiz'); assert p.input_value('[data-q=subject]')=='muscle_sup'; p.wait_for_timeout(700); shot('quiz')
    p.click('[data-q=name]'); p.wait_for_timeout(800); q=p.evaluate("document.querySelector('#atlas').quizState()"); p.click(f".qopts [data-id={q['target']}]"); assert p.evaluate("document.querySelector('#atlas').quizState().score")==1; shot('quiz-name')
    p.select_option('[data-q=subject]','muscle_deep'); p.wait_for_timeout(300); assert not st()['on']['muscle_sup']
    p.select_option('[data-q=subject]','bone'); p.wait_for_timeout(300); assert st()['shown']==0; p.click('[data-q=stop]'); p.wait_for_timeout(700); assert st()['shown']==102,st()
    for v in('Cranial','Caudal','Dorsal'):
        btn(v).click(); p.wait_for_timeout(800); shot(v.lower())
    if not wk:
        p.set_viewport_size({'width':390,'height':844}); p.wait_for_timeout(600); btn('Left').click(); p.wait_for_timeout(800); shot('phone'); assert A.locator('header').evaluate('e=>e.scrollWidth<=e.clientWidth')
    p.click('#return'); p.wait_for_selector('#atlas',state='hidden',timeout=60000)
    assert not errs,errs; print('ok',st()['on']); b.close()
