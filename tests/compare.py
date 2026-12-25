"""Horse against cow: the same part in the other animal, its text and the way across.   python3 tests/compare.py [port|url] [webkit] [outdir]"""
import sys,os
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']; U=a[0] if a else '8460'; U=U if U.startswith('http') else f'http://127.0.0.1:{U}/'; out=a[1] if len(a)>1 else None; errs=[]
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ['webkit']) if wk and os.environ.get('webkit') else pw.webkit.launch() if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']); p=b.new_page(viewport={'width':1440,'height':900}); p.on('pageerror',lambda e:errs.append(str(e)))
    shot=lambda n:out and p.screenshot(path=f'{out}/{n}.png'); W=90000
    p.goto(U,timeout=W); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=W); p.wait_for_timeout(1500)
    def pick(n): p.fill('#atlas input[type=search]',n); p.locator('#regions').get_by_role('button',name=n,exact=True).first.click(); p.wait_for_timeout(900)
    animal=lambda:p.inner_text('#atlas h1'); st=lambda:p.evaluate("document.querySelector('#atlas').atlasState()")
    def across(name):
        p.click('[data-across]'); p.wait_for_function("n=>document.querySelectorAll('#atlas').length===1 && document.querySelector('#atlas h1').textContent===n && document.querySelector('#atlas #other')",arg=name,timeout=W); p.wait_for_timeout(900)
    pick('Masseter'); p.wait_for_selector('[data-other]',timeout=W); assert p.inner_text('[data-other]')=='In the cow' and p.locator('#other section').is_hidden()
    p.click('[data-other]'); assert 'Smaller than in the horse' in p.inner_text('#other'); shot('masseter-horse')
    pick('Guttural pouch'); assert 'no pouch' in p.inner_text('#other section') and not p.locator('[data-across]').count(); shot('only-horse')      # stays open; nothing to go to
    pick('Middle gluteal'); p.wait_for_timeout(300); assert not p.locator('#other').count()      # her body is not made yet
    pick('Masseter'); across('Cow Atlas'); assert st()['choice'].startswith('masseter') and p.inner_text('#facts h2')=='Masseter' and p.locator('#other section').is_visible() and p.inner_text('[data-other]')=='In the horse'; shot('masseter-cow')
    pick('Dermis of the horn (corium)'); assert 'no horns' in p.inner_text('#other section'); shot('only-cow')
    pick('Dental pad'); across('Horse Atlas'); assert 'ncisor' in p.inner_text('#facts h2'); assert 'Dental pad' in p.inner_text('#other h3'); shot('incisor-horse')
    pick('Skull (cranium and facial bones)'); assert 'horns' in p.inner_text('#other section'); across('Cow Atlas'); assert st()['choice']=='skull'; shot('skull-cow')
    if not wk: p.set_viewport_size({'width':390,'height':844}); p.wait_for_timeout(800); assert p.evaluate("document.querySelector('#other').scrollWidth<=document.querySelector('#other').clientWidth"); p.locator('#other').scroll_into_view_if_needed(); shot('phone')
    # every pair leads somewhere
    miss=p.evaluate("""async()=>{ const j=u=>fetch(u).then(r=>r.json()), t=await fetch(new URL('compare.js',location)).then(r=>r.text()); const m=await import('./compare.js'); const h=new Set([...Object.keys(await j('data/soft-facts.json')),...(await j('data/bones.json')).bones.map(b=>b.id)]), c=new Set([...Object.keys(await j('data/cow-soft-facts.json')),...(await j('data/cow-bones.json')).bones.map(b=>b.id)]);
      return [...m.PAIRS.filter(([a,b])=>!h.has(a)||!c.has(b)).map(String),...Object.keys(m.ONLY.horse).filter(k=>!h.has(k)),...Object.keys(m.ONLY.cow).filter(k=>!c.has(k))]; }"""); assert not miss,miss
    assert not errs,errs; print('ok'); b.close()
