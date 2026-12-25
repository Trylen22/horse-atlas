"""Examine's soft tissue: layers, picking, facts, hiding, search, labels and the muscle quiz.
   python3 tests/anatomy.py [port|url] [webkit] [out dir]"""
import re
import os,sys
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; wk='webkit' in a; a=[x for x in a if x!='webkit']
url=(a[0] if a and a[0].startswith('http') else f"http://127.0.0.1:{a[0] if a else 8440}/"); out=a[1] if len(a)>1 else None
with sync_playwright() as pw:
    b=(pw.webkit.launch(executable_path=os.environ.get('webkit')) if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu']))
    p=b.new_page(viewport={'width':820,'height':1180} if wk else {'width':1440,'height':900}); p.set_default_timeout(20000); errs=[]
    p.on('pageerror',lambda e:(errs.append(str(e)),print('ERR',e))); p.on('console',lambda m:(errs.append(m.text),print('CON',m.text)) if m.type=='error' else None)
    shot=lambda n:out and p.screenshot(path=f"{out}/{'wk-' if wk else ''}{n}.png")
    p.goto(url,timeout=60000); p.wait_for_function('Number.isFinite(window.introDone)',timeout=90000)
    A=p.locator('#atlas'); st=lambda:p.evaluate("document.querySelector('#atlas').atlasState()"); btn=lambda t:A.get_by_role('button',name=t,exact=True)
    p.keyboard.press('e'); p.wait_for_selector('#atlas[open] main:not([inert])',timeout=60000)
    p.wait_for_function("document.querySelector('#atlas').atlasState().shown>200",timeout=8000); p.wait_for_timeout(1400); s=st(); assert all(v for k,v in s['on'].items() if k not in('synovial','skin','landmark')) and s['glass']==0,s; shot('all')
    V=('artery','vein','nerve','organ','lymph','hoof'); N=s['shown']      # both sides of everything
    # peel by layer
    p.click('#layers [data-layer=muscle_sup]'); assert not st()['on']['muscle_sup'] and st()['shown']<N; shot('deep')
    p.click('#layers [data-layer=muscle_deep]'); p.click('#layers [data-layer=tendon]'); p.wait_for_timeout(200); shot('vessels'); [p.click(f'#layers [data-layer={k}]') for k in V[:3]]; p.wait_for_timeout(200); shot('organs'); btn('Right').click(); p.wait_for_timeout(800); shot('organs-right'); btn('Left').click(); p.wait_for_timeout(800); [p.click(f'#layers [data-layer={k}]') for k in V[:3]]
    for k in V:p.click(f'#layers [data-layer={k}]')
    assert st()['shown']==0; shot('bones')
    for k in ('muscle_sup','muscle_deep','tendon',*V):p.click(f'#layers [data-layer={k}]')
    assert st()['shown']==N
    # from the list: a deep muscle shows through the ones above it
    p.fill('#atlas input','brachialis'); btn('Brachialis').click(); p.wait_for_timeout(900); s=st(); assert s['choice']=='brachialis_l' and s['glass']>0,s
    t=p.inner_text('#facts'); assert all(x in t for x in('Origin','Insertion','Action','Nerve','Musculocutaneous')),t; shot('through')
    btn('Isolate region').click(); p.wait_for_timeout(700); shot('region'); btn('Show all').click(); p.wait_for_timeout(800); assert st()['glass']==0
    # by its nerve
    p.fill('#atlas input','suprascapular'); assert p.locator('#regions button:visible').count()==4; p.fill('#atlas input','')
    # a bone from the list shows through too
    p.fill('#atlas input','scapula, left'); p.locator('#regions button:visible').first.click(); p.wait_for_timeout(800); assert st()['glass']==N-32,st(); shot('bone'); btn('Show all').click(); p.wait_for_timeout(800)      # the 32 hoof parts are nowhere near it, and stay solid
    # click one on the body, then take it off
    r=p.locator('#atlas article').bounding_box(); x,y=r['x']+r['width']*.5,r['y']+r['height']*.42; p.mouse.click(x,y); c=st()['choice']; print('clicked',c); assert c and c.endswith('_l')
    btn('Hide').click(); assert st()['shown']==N-2; p.mouse.click(x,y); c2=st()['choice']; print('under it',c2); assert c2!=c; btn('Show all').click(); p.wait_for_timeout(800)
    p.click('#labels'); p.wait_for_timeout(200); n=p.locator('.tag').count(); print('labels',n); assert n>5; shot('labels'); p.click('#labels')
    # quiz on muscles
    p.click('#quiz'); assert p.input_value('[data-q=subject]')=='muscle_sup'; p.wait_for_timeout(700); shot('quiz')
    p.click('[data-q=name]'); p.wait_for_timeout(800); q=p.evaluate("document.querySelector('#atlas').quizState()"); p.click(f".qopts [data-id={q['target']}]"); assert p.evaluate("document.querySelector('#atlas').quizState().score")==1; shot('quiz-name')
    p.select_option('[data-q=region]','skull'); p.wait_for_timeout(700); shot('quiz-head')
    for sub in('muscle_sup','muscle_deep','nerve'):
        p.select_option('[data-q=subject]',sub)
        for g in('thorax','skull','vertebral column','thoracic limb','pelvic limb'): p.select_option('[data-q=region]',g); assert p.locator('.qopts button').count()==4,(sub,g)
    p.select_option('[data-q=region]','thoracic limb'); p.wait_for_timeout(700); assert st()['on']['vein'] and not st()['on']['tendon']; shot('quiz-nerves')
    p.select_option('[data-q=subject]','muscle_deep'); p.wait_for_timeout(300); assert not st()['on']['muscle_sup']
    p.select_option('[data-q=subject]','bone'); p.wait_for_timeout(300); assert st()['shown']==0; p.click('[data-q=stop]'); p.wait_for_timeout(700); assert st()['shown']==N,st()
    # vessels and nerves: one on the surface leaves the muscles solid, a deep one shows through them
    p.fill('#atlas input','jugular'); btn('External jugular vein').click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert s['glass']==0 and 'Into' in t and 'Cranial vena cava' in t and 'Origin' not in t,(s,t); shot('jugular')
    p.fill('#atlas input','facial nerve'); btn('Facial nerve (VII)').click(); p.wait_for_timeout(900); shot('facial')
    p.fill('#atlas input','radial nerve'); btn('Radial nerve').click(); p.wait_for_timeout(900); s=st(); assert s['glass']>0,s; shot('radial')
    p.click('[data-supply]'); p.wait_for_timeout(900); s=st(); assert s['shown']==12,s; shot('radial-supply')      # the nerve and the eleven muscles it works
    p.locator('#supplied button').nth(1).click(); p.wait_for_timeout(500); assert st()['choice']!='radial_nerve_l'; btn('Show all').click(); p.wait_for_timeout(800)
    p.fill('#atlas input','sciatic nerve'); btn('Sciatic nerve').click(); p.wait_for_timeout(900); shot('sciatic')
    p.click('[data-supply]'); p.wait_for_timeout(900); shot('sciatic-supply')
    p.fill('#atlas input','aorta'); btn('Aorta').click(); p.wait_for_timeout(900); assert st()['glass']>200; shot('aorta'); btn('Show all').click(); p.wait_for_timeout(800)
    p.fill('#atlas input','palmar vein'); btn('Medial and lateral palmar veins').click(); p.wait_for_timeout(900); shot('palmar'); btn('Show all').click(); p.wait_for_timeout(800)
    # organs: seen through everything over them but the backbone
    for q,n,f in(('left ventricle','Left ventricle','heart'),('caecum','Caecum','caecum'),('stomach','Stomach','stomach'),('left lung','Left lung','lung'),('liver','Liver','liver'),('left kidney','Left kidney','kidney'),('pelvic flexure','Pelvic flexure','flexure'),('brain','Brain','brain'),('parotid','Parotid gland','parotid')):
        p.fill('#atlas input',q); btn(n).click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert all(x in t for x in('Position','Form','Function')) and (s['glass']>150)==(n!='Parotid gland'),(n,s,t); shot(f)
    btn('Show all').click(); p.wait_for_timeout(800); assert st()['glass']==0
    p.fill('#atlas input','phrenic nerve'); btn('Phrenic nerve').click(); p.wait_for_timeout(700); p.click('[data-supply]'); p.wait_for_timeout(800); assert st()['shown']==2; shot('diaphragm'); btn('Show all').click(); p.wait_for_timeout(700)
    p.click('#quiz'); p.select_option('[data-q=subject]','organ'); p.wait_for_timeout(700); shot('quiz-organs'); p.click('[data-q=name]'); p.wait_for_timeout(700); shot('quiz-organs-name')
    for g in p.locator('[data-q=region] option').evaluate_all('o=>o.map(x=>x.value)'): p.select_option('[data-q=region]',g); assert p.locator('.qopts button').count()==4,g
    p.click('[data-q=stop]'); p.wait_for_timeout(700); assert st()['shown']==N and st()['glass']==0,st()
    # the small bones, the joints and the leftover muscles
    for q,n,f,w in(('navicular','Navicular (distal sesamoid) bone, forelimb','navicular','Position'),('distal sesamoidean','Distal sesamoidean ligaments, forelimb','sesamoidean','Origin'),('hyoid app','Hyoid apparatus','hyoid','Form'),('sternum','Sternum','sternum','Form'),('cruciate','Cruciate ligaments of the stifle','cruciate','Origin'),('femoral head','Ligament of the femoral head and accessory ligament','hip','Origin'),('fibula','Fibula','fibula','Form'),('mylohyoideus','Mylohyoideus','mylohyoideus','Nerve'),('multifidus','Multifidus','multifidus','Nerve'),('obturator internus','Obturator internus','obturator','Nerve')):
        p.fill('#atlas input',q); btn(n).click(); p.wait_for_timeout(900); t=p.inner_text('#facts'); assert n in t and w in t,(n,t); shot('j-'+f)
        assert (st()['glass']>150)==(f in('hyoid','cruciate','hip','mylohyoideus','obturator')) or f not in('hyoid','cruciate','hip'),(n,st())
        btn('Isolate region').click(); p.wait_for_timeout(700); f in('sesamoidean','hyoid') and shot('j-'+f+'-region'); btn('Show all').click(); p.wait_for_timeout(700)
    # the hoof: a part inside it turns it to glass, its own outside does not, and the ground surface is seen from below
    for q,n,f,seen in(('hoof wall','Hoof wall and bars, forelimb','wall',0),('frog','Frog, forelimb','frog',0),('sensitive','Lamellar corium (sensitive laminae), forelimb','laminae',1),('digital cushion','Digital cushion, hindlimb','cushion',1),('coronary venous','Coronary venous plexus, forelimb','plexus',1)):
        p.fill('#atlas input',q); btn(n).click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert n in t and ('Role' in t or 'Drains' in t) and (s['glass']>0)==bool(seen),(n,s,t); assert (A.get_by_role('button',name='Ventral',exact=True).get_attribute('aria-pressed')=='true')==(f=='frog'); shot('hoof-'+f); btn('Show all').click(); p.wait_for_timeout(700)
    # joint pouches: off until asked for; choosing one turns them on, with the bones solid behind it and a sheath's own tendons solid inside it
    assert not st()['on']['synovial'] and st()['shown']==N
    # the skin muscles stay off until asked for; choosing one brings them, and the horn in the skin says what it is
    for q,n,w in(('panniculus','Cutaneus trunci','flies'),('chestnut','Chestnut, forelimb','Horn in the skin'),('ergot','Ligaments of the ergot, hindlimb','Digital fascia'),('perineal reflex','External anal sphincter','Closes the anus')):
        p.fill('#atlas input',q); r=btn(n); r.count() or p.fill('#atlas input',n.split(',')[0]); btn(n).first.click(); p.wait_for_timeout(900); t=p.inner_text('#facts'); assert n in t and w in t,t; shot(q.split()[0]); assert st()['on']['skin']
    btn('Show all').click(); p.wait_for_timeout(500); p.click('#layers [data-layer=skin]'); p.wait_for_timeout(400); assert st()['shown']==N and st()['glass']==0,st()
    for q,n,f,w in(('bog spavin','Tarsocrural joint pouch','tarsocrural','bog spavin'),('digital sheath','Digital sheath, forelimb','sheath','windgalls'),('navicular bursa','Navicular bursa, forelimb','navbursa','emergency'),('cunean','Cunean bursa','cunean','bone spavin'),('poll','Cranial nuchal bursa (atlantal)','poll','poll evil')):
        p.fill('#atlas input',q); r=btn(n); r.count() or p.fill('#atlas input',n.split(' (')[0].split(',')[0]); btn(n).click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert all(x in t for x in(n,w,'Communicates with')) and s['on']['synovial'] and s['glass']>100,(n,s,t); shot('syn-'+f)
    btn('Show all').click(); p.wait_for_timeout(700); p.click('#layers [data-layer=synovial]'); p.wait_for_timeout(500); assert st()['shown']==N and st()['glass']==0,st()
    # the small muscles: what one moves stays solid beside it
    for q,n,f,w in(('roars','Dorsal cricoarytenoid','cad','tie-back'),('LR6','Lateral rectus','lateral-rectus','Abducent'),('trochlear','Dorsal oblique','dorsal-oblique','Trochlear'),('parotidoauricularis','Parotidoauricularis','parotidoauricularis','Facial nerve'),('intercostales interni','Internal intercostals','internal-intercostals','breathing out')):
        p.fill('#atlas input',q); btn(n).count() or p.fill('#atlas input',n); btn(n).click(); p.wait_for_timeout(900); t=p.inner_text('#facts'); assert n in t and w in t and 'Origin' in t,(n,t); shot('small-'+f)
    p.fill('#atlas input','recurrent'); btn('Left recurrent laryngeal nerve').click(); p.wait_for_timeout(700); p.click('[data-supply]'); p.wait_for_timeout(900); assert p.locator('#supplied button').count()==5,p.inner_text('#facts'); shot('roarer')
    btn('Show all').click(); p.wait_for_timeout(700); assert st()['shown']==N and st()['glass']==0,st()
    # the deep vessels and nerves: what one feeds stays half clear beside it, and a nerve lights the muscles it works
    for q,n,f,w in(('redworm','Cranial mesenteric artery and jejunal arteries','jejunal','thromboembolic colic'),('mycosis','Internal carotid artery','internal-carotid','guttural pouch'),('coronaria','Coronary arteries','coronary','Wall of the heart'),('portae','Portal vein','portal','Everything taken up'),('trigeminal','Maxillary nerve (V2)','v2','upper teeth'),('vertebralis','Vertebral artery','vertebral','transverse processes'),('mitral','Heart valves','valves','5th'),('foal','Thymus (as in a young foal)','thymus','thin remnant'),('stapes','Eardrum and ossicles','ossicles','smallest bones'),('Cushing','Pituitary gland','pituitary','PPID')):
        p.fill('#atlas input',q); btn(n).count() or p.fill('#atlas input',n.split(' (')[0]); btn(n).click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert n in t and w in t and s['glass']>100 and (s['shown']==N or s['half']),(n,s,t); shot('deep-'+f)
    # the limbs: the rest of the vessels and nerves fade beside a chosen one, so it can be found
    for q,n,f,w in(('terminalis','Arteries inside the foot, forelimb','foot','terminal arch'),('profunda brachii','Deep brachial artery','deep-brachial','radial nerve'),('iliacofemoralis','Iliacofemoral and lateral circumflex femoral artery','iliacofemoral','shaft of the ilium'),('suspensory','Deep branch of the lateral plantar nerve','deep-plantar','splint bone'),('trunci','Lateral thoracic nerve','lateral-thoracic','twitch'),('medianus','Median nerve','median','')):
        p.fill('#atlas input',q); btn(n).count() or p.fill('#atlas input',n); btn(n).click(); p.wait_for_timeout(900); s=st(); t=p.inner_text('#facts'); assert n in t and w in t and s['glass']>90,(n,s,t); shot('limb-'+f)
    btn('Show all').click(); p.wait_for_timeout(700)
    for n,c in(('Oculomotor nerve (III)',5),('Abducent nerve (VI)',2),('Trochlear nerve (IV)',1),('Thoracodorsal nerve',1),('Subscapular nerves',1),('Cranial and caudal pectoral nerves',4),('Hypoglossal nerve (XII)',5),('Mandibular nerve (V3)',7)):
        p.fill('#atlas input',n.split(' (')[0]); btn(n).click(); p.wait_for_timeout(700); p.click('[data-supply]'); p.wait_for_timeout(700); k=p.locator('#supplied button').count()-1; assert k==c,(n,k,p.inner_text('#facts')); shot('works-'+n.split()[0].lower())
    btn('Show all').click(); p.wait_for_timeout(700); assert st()['shown']==N and st()['glass']==0,st()
    # recall: the right answer scores, and only one of the four is right
    p.click('#quiz')
    for sub in('muscle_sup','muscle_deep','nerve','organ','lymph','hoof','synovial'):
        p.select_option('[data-q=subject]',sub); p.click('[data-q=recall]')
        for g in p.locator('[data-q=region] option').evaluate_all('o=>o.map(x=>x.value)'):
            p.select_option('[data-q=region]',g); o=p.locator('.qopts button').all_inner_texts(); assert len(set(o))==4,(sub,g,o)
        p.wait_for_timeout(500); shot('recall-'+sub); k=p.evaluate("document.querySelector('#atlas').quizState()"); p.click(f".qopts [data-id={k['target']}]"); assert 'Correct' in p.inner_text('.qresult'); print(sub,p.inner_text('.qname'),'|',p.inner_text('.qask'),o)
    # typed answers: right, right with a slip, half right, wrong side, wrong; a missed one comes round again after four others
    Q=lambda:p.evaluate("document.querySelector('#atlas').quizState()"); name=lambda:p.evaluate("document.querySelector('#atlas').quizName()"); say=lambda s:(p.fill('.qtype input',s),p.press('.qtype input','Enter')); after=lambda:p.click('[data-q=next]')
    p.select_option('[data-q=subject]','muscle_sup'); p.click('[data-q=type]'); p.select_option('[data-q=region]','all'); p.wait_for_timeout(700); assert Q()['mode']=='type'
    while Q()['target'].endswith('_m'): p.click('[data-q=type]')      # a midline part has no side to get wrong
    s0=Q()['score']
    p.click('.qtype input'); p.keyboard.type('fe f'); assert p.input_value('.qtype input')=='fe f' and A.is_visible(); shot('type')
    say('right '+name()); assert 'Check the side' in p.inner_text('.qhint') and Q()['asked']==0; say(name().upper()); assert 'Correct' in p.inner_text('.qresult') and Q()['score']==s0+1; shot('type-right'); after()
    n=name(); say('liver'); assert 'Not that one' in p.inner_text('.qresult') and n in p.inner_text('.qresult') and 'come up again' in p.inner_text('.qresult'); shot('type-wrong'); after()
    for i in range(4): assert name()!=n; p.click('[data-q=shown]'); assert name() in p.inner_text('.qresult'); after()
    assert name()==n,(name(),n); plain=re.sub(r' \([^)]*\)','',n); w=max(plain.replace(',','').split(),key=len); say(plain.replace(w,w[:3]+w[4]+w[3]+w[5:] if w[3]!=w[4] else w[:-1])); assert 'Correct' in p.inner_text('.qresult') and n in p.inner_text('.qresult'),(n,p.inner_text('.qresult')); after()
    p.select_option('[data-q=subject]','bone'); assert Q()['mode']=='type'; p.wait_for_timeout(500); shot('type-bone'); say(name()); assert 'Correct' in p.inner_text('.qresult'); p.click('[data-q=name]')
    p.select_option('[data-q=subject]','bone'); assert p.locator('[data-q=recall]').count()==0 and p.locator('.qopts button').count()==4; p.click('[data-q=stop]'); p.wait_for_timeout(700); assert st()['shown']==N,st()
    # the inside of a limb, from the other side with that side's limb out of the way
    p.fill('#atlas input','gracilis'); btn('Gracilis').click(); p.wait_for_timeout(900); s=st(); assert s['half'] and s['choice']=='gracilis_l',s; shot('gracilis'); p.fill('#atlas input','subscapularis'); btn('Subscapularis').click(); p.wait_for_timeout(900); shot('subscap'); assert st()['glass']>=9,st(); btn('Show all').click(); p.wait_for_timeout(700)
    p.fill('#atlas input','nuchal'); btn('Nuchal ligament, funicular part').click(); p.wait_for_timeout(900); t=p.inner_text('#facts'); assert 'Nerve' not in t and 'Midline' in t,t; shot('nuchal'); btn('Show all').click(); p.wait_for_timeout(700)
    p.fill('#atlas input','masseter'); btn('Masseter').click(); p.wait_for_timeout(900); shot('head'); btn('Show all').click(); p.wait_for_timeout(700)
    # every part has a note, a word found only in the notes is found, and a quiz answer shows the note
    assert p.evaluate("async()=>{const m=await import('./soft.js');const s=await m.loadSoft('');return s.items.filter(x=>!x.bone.note).map(x=>x.name)}")==[]
    p.fill('#atlas input','sweeney'); assert btn('Supraspinatus').is_visible() and p.locator('#regions button:visible').count()<6; p.fill('#atlas input','subscapularis'); btn('Subscapularis').click(); p.wait_for_timeout(700); assert 'collateral ligaments' in p.inner_text('#facts'); shot('note'); p.fill('#atlas input','zzz'); assert p.get_by_text('Nothing matches').is_visible(); btn('Show all').click(); p.wait_for_timeout(700)
    p.click('#quiz'); p.select_option('[data-q=subject]','nerve'); p.click('[data-q=type]'); p.click('[data-q=shown]'); assert len(p.inner_text('.qnote'))>15; shot('quiz-note'); p.click('[data-q=stop]'); p.wait_for_timeout(700)
    btn('Medial').click(); p.wait_for_timeout(900); s=st(); assert s['half'] and s['shown']<N,s; shot('medial'); btn('Left').click(); p.wait_for_timeout(800); assert not st()['half'] and st()['shown']==N,(st(),N)
    # the section: a cut in each plane, its faces chosen and named, the slider, and nothing left behind
    cut=lambda:p.evaluate("document.querySelector('#atlas').sectionState()"); slide=lambda v:p.evaluate("v=>{const i=document.querySelector('#cut input');i.value=v;i.dispatchEvent(new Event('input'))}",v); find='#atlas input[type=search]'
    p.click('#section'); p.wait_for_timeout(1000); c=cut(); assert c['on'] and c['name']=='Transverse' and {'left_ventricle_m','longissimus_l','longissimus_r'}<=set(c['faces']),c; assert 'Level of T' in p.inner_text('#cut small'); shot('cut-chest')
    p.click('#labels'); p.wait_for_timeout(300); tags=p.locator('.tag').all_inner_texts(); assert 'Longissimus' in tags and 'Left ventricle' in tags and 'Left lung' in tags+[x.replace('Right','Left') for x in tags],tags
    g=p.locator('.tag',has_text='Left ventricle').first.bounding_box(); p.click('#labels'); p.mouse.click(g['x']+g['width']/2,g['y']+g['height']/2); p.wait_for_timeout(300); assert st()['choice']=='left_ventricle_m',st()
    slide(400); d=cut(); assert d['at']<c['at'] and 'left_ventricle_m' not in d['faces'],d; shot('cut-belly')
    for q,n,plane,say in(('frog','Frog, forelimb','Sagittal','left of the midline'),('encephalon','Brain','Sagittal','On the midline'),('median nerve','Median nerve','Dorsal','above the ground')):
        p.click(f'#cut [data-plane={plane}]'); p.fill(find,q); btn(n).click(); p.wait_for_timeout(1000); c=cut(); assert c['name']==plane and st()['choice'] in c['faces'] and say in p.inner_text('#cut small'),(n,c,p.inner_text('#cut small')); shot('cut-'+q.split()[0])
    btn('Isolate').click(); p.wait_for_timeout(500); assert cut()['faces']==['median_nerve_l'],cut(); btn('Show all').click(); p.wait_for_timeout(800); assert not cut()['on'] and p.locator('#cut').is_hidden() and st()['shown']==N,(cut(),st())
    p.click('#section'); btn('Medial').click(); p.wait_for_timeout(900); assert cut()['name']=='Sagittal' and not st()['half']; p.click('#quiz'); p.wait_for_timeout(500); assert not cut()['on']; p.click('[data-q=stop]'); p.wait_for_timeout(700)
    p.click('#section'); p.wait_for_timeout(900); p.click('#section'); p.wait_for_timeout(300); assert not cut()['on'] and st()['shown']==N; btn('Left').click(); p.wait_for_timeout(700)
    for v in('Cranial','Caudal','Dorsal'):
        btn(v).click(); p.wait_for_timeout(800); shot(v.lower())
    if not wk:
        p.set_viewport_size({'width':390,'height':844}); p.wait_for_timeout(600); btn('Left').click(); p.wait_for_timeout(800); shot('phone'); assert A.locator('header').evaluate('e=>e.scrollWidth<=e.clientWidth')
    p.click('#return'); p.wait_for_selector('#atlas',state='hidden',timeout=60000)
    assert not errs,errs; print('ok',st()['on']); b.close()
