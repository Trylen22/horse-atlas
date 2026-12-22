"""Sound under Safari's rule: it may start only inside a finished tap, a click or a key press.
python3 tests/safari_sound.py [click|tap] [url]. Engine: Chrome with the rule enforced here (stricter than Safari's own),
or WebKit itself when WEBKIT names its launcher."""
import os,sys
from playwright.sync_api import sync_playwright
how=sys.argv[1] if len(sys.argv)>1 else 'click';url=sys.argv[2] if len(sys.argv)>2 else 'http://127.0.0.1:8445/'
RULE="""(()=>{let ok=false;for(const t of ['touchend','click','keydown','mousedown'])window.addEventListener(t,e=>{if(!e.isTrusted)return;ok=true;setTimeout(()=>ok=false,0)},true);
const P=HTMLMediaElement.prototype,play=P.play,blessed=new WeakSet();P.play=function(){if(!ok&&!blessed.has(this))return Promise.reject(new DOMException('no tap','NotAllowedError'));blessed.add(this);return play.call(this)};
const A=window.AudioContext,resume=A.prototype.resume,susp=A.prototype.suspend;let open=false;
A.prototype.resume=function(){if(!ok&&!open)return new Promise(()=>{});open=true;return resume.call(this)};
window.AudioContext=class extends A{constructor(...a){super(...a);window.__ac=this;if(ok)open=true;else{open=false;susp.call(this)}}};
const C=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode&&!window.__an){__an=this.context.createAnalyser();C.call(this,__an)}return C.call(this,d,...a)};
window.level=()=>{if(!window.__an||__ac.state!=='running')return 0;const b=new Float32Array(__an.fftSize);__an.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((s,v)=>s+v*v,0)/b.length)}})()"""
with sync_playwright() as pw:
    wk=os.environ.get('WEBKIT')
    b=pw.webkit.launch(executable_path=wk) if wk else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--autoplay-policy=no-user-gesture-required'])
    c=b.new_context(viewport=dict(width=844,height=390) if how=='tap' else dict(width=1100,height=700),has_touch=how=='tap')
    p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(45000);p.add_init_script(RULE)
    p.goto(url+'?opening');p.wait_for_selector('#begin');p.wait_for_timeout(500)
    (p.touchscreen.tap if how=='tap' else p.mouse.click)(420,190)
    p.wait_for_timeout(5000);track=p.evaluate("[show.track.paused,show.track.currentTime,show.track.muted]")
    p.keyboard.press('Escape') if how=='click' else p.get_by_text('Skip',exact=True).first.tap()
    p.wait_for_function('quests.on&&!show.busy');seen=0
    for _ in range(12):p.wait_for_timeout(250);seen=max(seen,p.evaluate('level()'))
    off=p.evaluate('show.track.paused');state=p.evaluate("window.__ac?__ac.state:'none'")
    print(how,'opening music','PLAYS' if not track[0] and track[1]>1 else 'SILENT',track,'| game sound',state,round(seen,3),'| music stops after',off,errors);b.close()
    assert not track[0] and track[1]>1 and state=='running' and seen>.003 and off and not errors
