"""How the atlas loads: a percentage that climbs, everything fetched ahead during play, and a dropped file that can be tried again.
    python3 tests/feed.py [port|url]"""
import sys,time
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else '8460'; U=U if U.startswith('http') else f'http://127.0.0.1:{U}/'; W=120000
OPEN='#atlas[open] main:not([inert])'; big=lambda u:any(n in u for n in('soft.bin','skull.bin','skeleton-bones.glb'))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    def page():
        p=b.new_page(viewport={'width':1440,'height':900}); p.goto(U,timeout=W); p.wait_for_function('Number.isFinite(window.introDone)',timeout=W); return p
    # pressed at once, on a slow line: the figure climbs
    p=page(); n=p.context.new_cdp_session(p); n.send('Network.enable'); n.send('Network.emulateNetworkConditions',{'offline':False,'latency':40,'downloadThroughput':1.2e6,'uploadThroughput':1e6})
    p.evaluate("()=>{ window.said=[]; new MutationObserver(()=>said.push(document.getElementById('examine').textContent)).observe(document.getElementById('examine'),{childList:true,characterData:true,subtree:true}); }")
    p.keyboard.press('e'); p.wait_for_selector(OPEN,timeout=W); said=[int(s.split()[-1][:-1]) for s in p.evaluate('said') if s.endswith('%')]; print('said',said[::max(1,len(said)//12)]); assert len(set(said))>4 and said==sorted(said) and said[-1]>60,said; p.close()
    # left to play first: nothing big is still to come when E is pressed
    p=page(); seen=[]; p.on('requestfinished',lambda r:seen.append(r.url)); t=time.time()
    while not all(any(n in u for u in seen) for n in('assets/soft.bin','skull.jpg')) and time.time()-t<90: p.wait_for_timeout(300)
    assert time.time()-t<90,'not fetched ahead'; p.wait_for_timeout(600); late=[]; p.on('request',lambda r:late.append(r.url)); t=time.time(); p.keyboard.press('e'); p.wait_for_selector(OPEN,timeout=W); print('open after playing',round(time.time()-t,1),'s'); assert not [u for u in late if big(u) and 'cow' not in u],late
    p.close()
    # one file dropped: it says so, and the next press works
    p=page(); hits=[]; p.route('**/assets/skull.bin*',lambda r:(hits.append(1),r.abort() if len(hits)==1 else r.continue_())[-1]); p.keyboard.press('e'); p.wait_for_function("document.getElementById('examine').textContent.includes('Retry')",timeout=W); p.keyboard.press('e'); p.wait_for_selector(OPEN,timeout=W); print('recovered'); p.close()
    print('ok'); b.close()
