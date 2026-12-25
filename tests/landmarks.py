"""Bony landmarks: every one opens from the list with its pin in sight, and can be pressed and quizzed.
   python3 tests/landmarks.py [port|url] [webkit] [outdir]"""
import sys,os
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']; U=a[0] if a else '8460'; U=U if U.startswith('http') else f'http://127.0.0.1:{U}/'; out=a[1] if len(a)>1 else None; W=90000; errs=[]
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.environ['webkit']) if wk and os.environ.get('webkit') else pw.webkit.launch() if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']); p=b.new_page(viewport={'width':1440,'height':900}); p.on('pageerror',lambda e:errs.append(str(e)))
    shot=lambda n:out and p.screenshot(path=f'{out}/{n}.png'); st=lambda:p.evaluate("document.querySelector('#atlas').atlasState()"); Q=lambda:p.evaluate("document.querySelector('#atlas').quizState()"); where=lambda id:p.evaluate("id=>document.querySelector('#atlas').pinAt(id)",id)
    p.goto(U,timeout=W); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=W); p.wait_for_timeout(1500)
    F=p.evaluate("fetch('data/soft-facts.json').then(r=>r.json())"); marks={k:v for k,v in F.items() if v.get('on')}; N=st()['shown']; assert len(marks)>90 and not st()['on']['landmark']; find=p.locator('#atlas input[type=search]'); hidden=[]
    for id,f in marks.items():
        find.fill(f['name']); p.locator('#regions').get_by_role('button',name=f['name'],exact=True).first.click(); s=st(); assert s['choice'][:-2]==id and s['on']['landmark'],(id,s); p.wait_for_timeout(750)
        t=p.inner_text('#facts'); assert all(r in t for r in f['rows']) and f['note'] in t and 'undefined' not in t,(id,t); w=where(s['choice'])
        if not w['seen']: hidden.append((id,w))
        shot(id)
    print('opened',len(marks),'not in plain sight:',hidden); assert not hidden,hidden
    # from the bone to a landmark and back
    find.fill('Femur, left'); p.locator('#regions').get_by_role('button',name='Femur, left',exact=True).click(); links=p.locator('#supplied button'); n=links.count(); assert n==sum(f['on']=='femur' for f in marks.values()),n; p.wait_for_timeout(700); shot('_femur-panel')
    links.filter(has_text='Third trochanter').click(); assert st()['choice']=='third_trochanter_l'; p.locator('#supplied button',has_text='On the femur').click(); assert st()['choice']=='femur_l'
    p.click('#labels'); p.wait_for_timeout(700); tags=p.locator('#tags .tag').all_inner_texts(); assert 'Third trochanter' in tags,tags; shot('_labels'); p.click('#labels')
    p.locator('#actions button',has_text='Isolate').first.click(); p.wait_for_timeout(700); shot('_isolated')
    # pressed on the bone itself, a few pixels off
    w=where('tibial_tuberosity_l'); find.fill('Tibial tuberosity'); p.locator('#regions').get_by_role('button',name='Tibial tuberosity',exact=True).first.click(); p.wait_for_timeout(900); w=where('patella_apex_l'); p.mouse.click(w['x']+6,w['y']+3); assert st()['choice']=='patella_apex_l',(w,st()['choice'])
    p.locator('#actions button',has_text='Show all').click(); p.click('#layers [data-layer=landmark]'); assert st()['shown']==N,(st()['shown'],N)
    # quizzes
    p.click('#quiz'); p.select_option('[data-q=subject]','landmark')
    for mode in('name','recall'):
        p.click(f'[data-q={mode}]')
        for i in range(8):
            q=Q(); assert q['target'][:-2] in marks; p.wait_for_timeout(700); assert where(q['target'])['seen'] or marks[q['target'][:-2]].get('deep'),q; i or shot('_quiz-'+mode); p.click(f".qopts [data-id={q['target']}]"); assert 'Correct' in p.inner_text('.qresult'); p.click('[data-q=next]')
    p.click('[data-q=type]'); q=Q(); p.fill('.qtype input',marks[q['target'][:-2]]['name']); p.click('.qtype button'); assert 'Correct' in p.inner_text('.qresult')
    p.click('[data-q=find]'); ok=0
    for i in range(12):
        q=Q(); t=q['target']; assert not marks[t[:-2]].get('deep'); v=marks[t[:-2]].get('view') or ('Medial' if marks[t[:-2]].get('inner') else 'Left'); v={'Belly':'Ventral'}.get(v,v); p.locator('#atlas nav button',has_text=v).click(); p.wait_for_timeout(800); w=where(t)
        if i==0: shot('_quiz-find')
        n=Q()['asked']
        if not w['seen']: print('unseen',t,v,w); shot('_unseen-'+t)
        if w['seen']: p.mouse.click(w['x'],w['y']); r=p.inner_text('.qresult') if Q()['asked']>n else ''; ok+='Correct' in r; print(t,v,r.split('\n')[0] if 'Correct' not in r else 'ok')
        if Q()['asked']>n: p.click('[data-q=next]')
        else: p.click('[data-q=find]')
    print('found',ok); assert ok>=11,ok
    p.click('[data-q=pins]'); seen=set()
    for i in range(9):
        p.wait_for_timeout(500); q=Q(); on={next(f['on'] for f in marks.values() if f['name']==n) for n in q['pins']}; assert len(q['pins'])>=2 and len(on)==1,(q,on); seen|=on; i in(0,1,2) and shot(f'_pins{i}'); p.click('[data-q=pins2]')
    print('pin sheets on',seen); assert len(seen)>=6
    p.click('[data-q=stop]'); assert st()['shown']==N and not st()['on']['landmark']
    assert not errs,errs; print('ok',len(marks)); b.close()
