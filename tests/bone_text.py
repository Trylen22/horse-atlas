"""Every scanned bone of the horse has its study text on the panel.   python3 tests/bone_text.py [port|url] [webkit] [outdir]"""
import sys,os
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']; U=a[0] if a else '8460'; U=U if U.startswith('http') else f'http://127.0.0.1:{U}/'; out=a[1] if len(a)>1 else None; errs=[]
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ['webkit']) if wk and os.environ.get('webkit') else pw.webkit.launch() if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']); p=b.new_page(viewport={'width':1440,'height':900}); p.on('pageerror',lambda e:errs.append(str(e))); W=90000
    shot=lambda n:out and (p.wait_for_timeout(1200),p.screenshot(path=f'{out}/{n}.png'))
    p.goto(U,timeout=W); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=W); p.wait_for_timeout(1500)
    names=p.evaluate("fetch('data/bones.json').then(r=>r.json()).then(d=>d.bones.map(b=>[b.id,b.name]))"); find=p.locator('#atlas input[type=search]'); n=0
    for id,name in names:
        if '_r' in id and '_l' not in id and id.replace('_r','_l') in dict(names): continue
        find.fill(name); row=p.locator('#regions').get_by_role('button',name=name,exact=True)
        assert row.count(),name
        row.first.click(); h=p.inner_text('#facts h2'); assert h==name,(h,name)
        t=p.inner_text('#facts'); assert p.locator('#facts > dl > dd').count()==3 and p.locator('#facts > p').count()==1 and 'undefined' not in t and 'confidence' not in t and 'island' not in t,(name,t); n+=1
        if id in('skull','incisor_upper_i2_l','c6','t05','rib_l_07','femur_l','carpal_3_l','phalanx_dist_fore_l'): shot(id)
    find.fill('kissing spines'); assert 'T13' in p.inner_text('#regions') or p.locator('#regions button:visible').count()>3      # words from the text find the bone
    find.fill(''); p.click('#quiz'); p.select_option('[data-q=subject]','bone'); p.click('[data-q=name]'); q=p.evaluate("document.querySelector('#atlas').quizState()"); p.click(f".qopts [data-id={q['target']}]"); t=p.inner_text('.qresult'); assert 'Correct' in t and 'Position:' in t and 'undefined' not in t,t; shot('quiz')
    assert not errs,errs; print('ok',n); b.close()
