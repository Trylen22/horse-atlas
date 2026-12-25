"""Quiz, Horse or cow: one fact about a part both animals have, and whose it is.   python3 tests/differ.py [port|url] [webkit] [outdir]"""
import sys,os
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']; U=a[0] if a else '8460'; U=U if U.startswith('http') else f'http://127.0.0.1:{U}/'; out=a[1] if len(a)>1 else None; errs=[]
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ['webkit']) if wk and os.environ.get('webkit') else pw.webkit.launch() if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']); p=b.new_page(viewport={'width':1440,'height':900}); p.on('pageerror',lambda e:errs.append(str(e))); W=90000
    shot=lambda n:out and p.screenshot(path=f'{out}/{n}.png'); Q=lambda:p.evaluate("document.querySelector('#atlas').quizState()")
    p.goto(U,timeout=W); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=W); p.wait_for_timeout(1500)
    n=p.evaluate("import('./differ.js').then(m=>m.DIFFER.length)")
    def run(animal):
        before=p.evaluate("document.querySelector('#atlas').atlasState().shown"); p.click('#quiz'); p.click('[data-q=differ]'); seen={}
        assert p.locator('#quizbox select').count()==0
        for i in range(n):      # the whole deck, all right: each part once, each with something lit
            q=Q(); assert q['mode']=='differ' and q['target'],q; seen[q['fact']]=1
            assert p.locator('#catalog').is_hidden() and p.locator('#facts').is_hidden(); text=p.inner_text('.qfact').lower(); assert not any(w in text.split() for w in('horse','cow','ox','cattle')),text      # the fact doesn't give the animal away
            p.wait_for_timeout(700 if out and i<40 else 60)
            if out: shot(f'{animal}-{q["fact"]}')
            p.click(f"[data-kind={q['whose']}]"); assert 'Correct' in p.inner_text('.qresult') and 'Horse:' in p.inner_text('.qresult') and 'Cow:' in p.inner_text('.qresult'); p.click('[data-q=next]')
        assert len(seen)==n and Q()['score']==n,(len(seen),Q())
        q=Q(); p.click(f"[data-kind={'cow' if q['whose']=='horse' else 'horse'}]"); assert f"That's the {q['whose']}" in p.inner_text('.qresult') and Q()['score']==n and Q()['asked']==n+1; shot(animal+'-wrong')
        p.keyboard.press('Enter'); again=[]
        for _ in range(5): k=Q(); again.append(k['fact']); p.click(f"[data-kind={k['whose']}]"); p.keyboard.press('Enter')
        assert q['fact'] in again,again      # a missed one comes round again
        p.click('[data-q=name]'); assert p.locator('#quizbox select').count()==2 and p.locator('.qopts button').count()==4      # back to the other kinds
        p.click('[data-q=differ]'); p.click('[data-q=stop]'); p.wait_for_timeout(700); assert p.evaluate("document.querySelector('#atlas').atlasState().shown")==before
    run('horse')
    p.fill('#atlas input[type=search]','Masseter'); p.locator('#regions').get_by_role('button',name='Masseter',exact=True).first.click(); p.wait_for_selector('[data-other]',timeout=W); p.click('[data-other]'); p.click('[data-across]')
    p.wait_for_function("document.querySelectorAll('#atlas').length===1 && document.querySelector('#atlas h1').textContent==='Cow Atlas' && document.querySelector('#atlas #other')",timeout=W); p.wait_for_timeout(900); run('cow')
    if not wk: p.set_viewport_size({'width':820,'height':1180}); p.wait_for_timeout(600); p.click('#quiz'); p.click('[data-q=differ]'); p.wait_for_timeout(900); shot('tablet'); p.set_viewport_size({'width':390,'height':844}); p.wait_for_timeout(900); assert p.evaluate("document.querySelector('#quizbox').scrollWidth<=document.querySelector('#quizbox').clientWidth"); shot('phone')
    assert not errs,errs; print('ok',n); b.close()
