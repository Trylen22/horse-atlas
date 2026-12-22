"""Rides missions 2 and 4 to 7 through: python3 tests/missions.py [gus|course|tail|storm|hay] [fail] [shots]
Takes the call, plays it on an autopilot, and checks the win is saved. 'fail' first loses it once and checks the way back."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
exec((Path(__file__).parent/'story.py').read_text().split('def photos')[0])
which=sys.argv[1];OUT=Path('docs/bigworld/missions');OUT.mkdir(parents=True,exist_ok=True)
PILOT="""window.S=horse.PLAYER.animal.state;window.R=horse.region;
window.gaitTo=n=>{if(S.gait!==n)dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(n+1),key:''+(n+1),bubbles:true}))};
window.steer=(x,z,k=2.4)=>{const w=Math.atan2(-(z-S.z),x-S.x)-S.yaw,d=Math.atan2(Math.sin(w),Math.cos(w));S.steer=Math.max(-1,Math.min(1,k*d));return d};
window.drive=f=>{clearInterval(window.__p);window.__p=setInterval(()=>{if(quests.cur)f(quests.cur);else S.steer=0},33)};0"""
DRIVE=dict(
 gus="""let leg=0,go=false;drive(()=>{const g=gus.at,D=(x,z)=>Math.hypot(x-S.x,z-S.z);window.leg=leg;
   if(leg===0){steer(-9.5,-600);gaitTo(1);if(D(-9.5,-600)<2.5){leg=1;gaitTo(0)}}
   else if(leg===1){gaitTo(0);S.steer=0;if(g.x>4.4&&g.z<-588)go=true;else go=false;if(go)leg=2}
   else if(leg===2){steer(-9.6,-585);gaitTo(1);if(D(-9.6,-585)<2){leg=3}}
   else if(leg===3){steer(-5.2,-578.2);gaitTo(1);if(D(-5.2,-578.2)<1.6)leg=4}
   else if(leg===4){steer(-7.2,-575.4);if(D(-7.2,-575.4)<2.1){gaitTo(0);S.steer=0;leg=5}}
   else if(leg===5){gaitTo(0);const d=steer(-7.7,-575.4);const b=document.getElementById('reach');if(b&&!b.hidden&&b.dataset.word==='Read'){b.click();leg=6;setTimeout(()=>{document.getElementById('paperClose').click();leg=7},700)}else if(Math.abs(d)>1){gaitTo(1)}}
   else if(leg===7){steer(6,-590);gaitTo(3)}})""",
 course="""const P=[[-9,-50],[-17,-50],[-27,-50],[-39,-50],[-46,-50],[-56.6,-50],[-56.8,-46],[-56.8,-20]];let k=0;const c0=quests.cur;drive(()=>{
   if(S.x>-3&&k>2)k=0;const p=P[k];steer(...p,3.2);if(Math.hypot(p[0]-S.x,p[1]-S.z)<(k===5?1.3:2.2)&&k<P.length-1)k++;
   gaitTo(k<4?2:S.x>-49?3:k<6?2:k===6?1:3);if(S.x<-44.6&&S.x>-46.4&&!S.flight&&!window.jumped){window.jumped=1;dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))}if(S.x>-40)window.jumped=0})""",
 tail="""drive(c=>{const h=c.mare;if(!h)return;const d=Math.hypot(h.x-S.x,h.z-S.z);steer(h.x,h.z);gaitTo(d>27?2:d>19?1:0)})""",
 storm="""drive(c=>{const w=c.way,p=w.at(w.along+12);let [x,z]=p;for(const b of c.rings){if(b.fork)continue;const d=Math.hypot(b.x-S.x,b.z-S.z);if(d<20){const nx=-Math.sin(S.yaw),nz=-Math.cos(S.yaw),side=((b.x-S.x)*nx+(b.z-S.z)*nz)>0?-1:1;x+=side*nx*7;z+=side*nz*7;break}}steer(x,z);gaitTo(3)})""",
 hay="""drive(c=>{const w=c.way,p=w.at(w.along+9);steer(...p,1.2);gaitTo(2)})""")
LOSE=dict(gus="drive(()=>{const g=gus.at;steer(g.x,g.z);gaitTo(3)})",course="drive(()=>{steer(-20,-50);gaitTo(2);if(S.x<-14)steer(-14,-70)})",
 tail="drive(c=>{if(c.mare)steer(c.mare.x,c.mare.z);gaitTo(4)})",storm="drive(c=>{const b=c.rings.find(b=>!b.fork);if(b){S.x=b.x;S.z=b.z}gaitTo(0)})",
 hay="drive(()=>{S.steer=Math.sin(performance.now()/700)>0?1:-1;gaitTo(3)})")
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu"])
    p=b.new_page(viewport=dict(width=1280,height=800));errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None);p.set_default_timeout(40000)
    p.goto(URL.split('?')[0]);p.wait_for_function("window.quests && Number.isFinite(window.introDone)");p.wait_for_selector('#loader',state='hidden')
    p.evaluate("import('./story.js').then(m=>{m.story2.opened=true;m.story2.mission={n:2,step:'leads',done:{}};quests.start()})");p.evaluate(PILOT)
    n=0
    def shot(tag):
        global n
        if 'shots' in sys.argv:p.screenshot(path=str(OUT/f'{which}{n}-{tag}.jpg'),type='jpeg',quality=80);n+=1
    ch=p.evaluate("id=>{const c=quests.list.find(q=>q.id===id);placeHorse(c.at[0]+2,c.at[1]+1,c.facing);return c.name}",which);p.wait_for_timeout(1500)
    p.evaluate("id=>{quests.go(id)}",which);p.wait_for_selector('#talk:not([hidden])');p.wait_for_timeout(900);shot('call')
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(70)
    p.wait_for_function('quests.cur && !quests.busy');p.wait_for_timeout(1300);shot('start')
    if 'fail' in sys.argv:
        p.evaluate(LOSE[which]);p.wait_for_function("document.querySelector('#banner h2').textContent==='Not that time' && !document.getElementById('banner').hidden",timeout=45000)
        print(which,'lost:',p.evaluate("document.querySelector('#banner p').textContent"));shot('lost');p.evaluate("clearInterval(__p);S.steer=0")
        p.wait_for_function("quests.busy",timeout=30000);p.wait_for_function("quests.cur && !quests.busy",timeout=20000);p.wait_for_timeout(500)
        at=p.evaluate("[S.x,S.z,quests.cur.at[0],quests.cur.at[1]]");assert abs(at[0]-at[2])<4 and abs(at[1]-at[3])<4,at;print(which,'back at the start')
        if 'only' in sys.argv:assert not errors,errors;b.close();sys.exit()
    p.evaluate(DRIVE[which])
    won=False
    for k in range(60):
        p.wait_for_timeout(2000);q=p.evaluate("()=>[quests.cur?.id??null,+S.x.toFixed(1),+S.z.toFixed(1),+S.v.toFixed(1),document.querySelector('#meter b').textContent,document.getElementById('meter').hidden,document.querySelector('#clock b').textContent,document.querySelector('#banner h2').textContent,window.leg??null]")
        if 'log' in sys.argv:print(k,q,flush=True)
        if k in(1,3,6,10,16,24,32):shot(f'{k*2}s')
        if q[0] is None:won=True;break
    p.wait_for_timeout(900);shot('end')
    m=p.evaluate("import('./story.js').then(m=>m.story2.mission)");print(which,m,p.evaluate("document.querySelector('#banner p').textContent"),errors)
    assert won and m['done'][which]>0 and not errors;print(which,'ok');b.close()
