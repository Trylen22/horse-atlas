"""Rides missions 2 to 9 through: python3 tests/missions.py [gus|flyers|course|sheep|tail|ducks|storm|hay] [fail] [shots]
Takes the call, plays it on an autopilot, and checks the win is saved. 'fail' first loses it once and checks the way back."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
exec((Path(__file__).parent/'story.py').read_text().split('def photos')[0])
which=sys.argv[1];OUT=Path('docs/bigworld/missions');OUT.mkdir(parents=True,exist_ok=True)
PILOT="""window.S=horse.PLAYER.animal.state;window.R=horse.region;
window.gaitTo=n=>{if(S.gait!==n)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(n+1),key:''+(n+1),bubbles:true}))};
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
 course="""let q=0;drive(()=>{if(S.x>-3)q=0;
   if(S.x>-54.6&&q===0){steer(S.x-8,-50,3.2);gaitTo(S.x>-37?2:S.x>-49?3:1)}
   else if(q===0){gaitTo(0);S.steer=0;if(S.v<.15){q=1;document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',key:'q',bubbles:true}))}}
   else if(q===1){if(Math.abs(Math.atan2(Math.sin(S.yaw+Math.PI/2),Math.cos(S.yaw+Math.PI/2)))<.12&&S.turnTo===null)q=2}
   else{steer(-56.8,S.z+7,3);gaitTo(S.z<-47?1:3)}})""",
 tail="""drive(c=>{const h=c.mare;if(!h)return;const d=Math.hypot(h.x-S.x,h.z-S.z);steer(h.x,h.z);gaitTo(c.wary?0:d>27?2:d>19?1:0)})""",
 storm="""drive(c=>{const w=c.way,[x,z]=w.at(w.along+9),[u,v]=w.at(w.along+10.5);let off=0;const n=Math.hypot(u-x,v-z)||1,nx=-(v-z)/n,nz=(u-x)/n;for(const b of c.rings){if(b.fork)continue;const ahead=(b.x-S.x)*Math.cos(S.yaw)-(b.z-S.z)*Math.sin(S.yaw);if(ahead<-3||ahead>22)continue;const side=(b.x-x)*nx+(b.z-z)*nz,mine=(S.x-x)*nx+(S.z-z)*nz;off=mine>side?side+4.4:side-4.4;if(Math.abs(off)>5.5)off=side>0?side-4.4:side+4.4;break}if(S.v<.4)window.jam=(window.jam||0)+1;else window.jam=0;if(jam>45){jam=0;document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',key:'q',bubbles:true}));return}if(S.turnTo!==null)return;steer(x+nx*off,z+nz*off,3.4);gaitTo(3)})""",
 flyers="""drive(c=>{const p=c.posts.find(p=>!p.up);if(p){const d=Math.hypot(p.x-S.x,p.z-S.z);if(!window.rd)import('./quests.js').then(m=>import('./valley.js').then(v=>{window.rd=m.road(v.trails[2].filter(q=>q[0]>=30))}));else{rd.track(S);steer(...rd.at(rd.along+13));gaitTo(3+(d>30))}}})""",
 sheep="""drive(c=>{const F=c.flock;if(!F)return;const J=window.jam??={n:0,go:0};if(J.go>0){J.go--;if(J.go<55){S.steer=0;gaitTo(1)}return}
   J.n=S.gait&&S.v<.3?J.n+1:0;if(J.n>25){J.n=0;J.go=75;gaitTo(0);document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',key:'q',bubbles:true}));return}
   const L=F.all[3];let m=c.mid,to=c.next;if(c.loose){to=m;m=[L.x,L.z]}
   const l=Math.hypot(to[0]-m[0],to[1]-m[1])||1,ux=(m[0]-to[0])/l,uz=(m[1]-to[1])/l,bx=m[0]+ux*10,bz=m[1]+uz*10,dx=S.x-m[0],dz=S.z-m[1],front=dx*ux+dz*uz,d=Math.hypot(dx,dz);
   if(front<2&&d<30){const side=(dx*-uz+dz*ux)<0?-1:1;steer(m[0]+ux*8-uz*side*19,m[1]+uz*8+ux*side*19);gaitTo(2)}
   else if(front<6){steer(bx,bz);gaitTo(1)}else{steer(m[0],m[1]);gaitTo(d>11?2:1)}})""",
 ducks="""drive(c=>{const a=c.all;if(!a.length)return;const P=c.fish,D=o=>Math.hypot(o.x-S.x,o.z-S.z);const out=a.filter(d=>d.mode==='out'&&d.job!=='extra').sort((p,q)=>D(p)-D(q));
   if(c.home===5){gaitTo(0);S.steer=0;return}
   const hunted=c.line.some(d=>d.job!=='extra')&&P.mode==='hunt'&&P.t>0&&D(P)<14,to=hunted?P:out[0]||{x:c.nest[0],z:c.nest[1]};steer(to.x,to.z);gaitTo(!S.swim?1:D(to)<6&&Math.abs(S.steer)>.7?1:4)})""",
 hay="""drive(c=>{const w=c.way,p=w.at(w.along+9);steer(...p,1.2);gaitTo(2)})""")
LOSE=dict(flyers="drive(()=>{gaitTo(0);S.steer=0;quests.cur.tick(4)})",gus="drive(()=>{const g=gus.at;steer(g.x,g.z);gaitTo(3)})",course="drive(()=>{steer(-20,-50);gaitTo(2);if(S.x<-14)steer(-14,-70)})",
 tail="drive(c=>{if(c.mare)steer(c.mare.x,c.mare.z);gaitTo(4)})",storm="drive(c=>{const b=c.rings.find(b=>!b.fork);if(b){S.x=b.x;S.z=b.z}gaitTo(0)})",
 sheep="drive(()=>{gaitTo(0);S.steer=0;if(quests.cur.time<470)quests.cur.tick(4)})",
 ducks="drive(()=>{gaitTo(0);S.steer=0;if(quests.cur.time<416)for(let i=0;i<60;i++)quests.cur.tick(.05)})",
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
    ch=p.evaluate("id=>{const c=quests.list.find(q=>q.id===id);placeHorse(c.at[0]+2,c.at[1]+1,c.facing??0);return c.name}",which);p.wait_for_timeout(1500)
    p.evaluate("id=>{quests.go(id)}",which);p.wait_for_selector('#talk:not([hidden])');p.wait_for_timeout(900);shot('call')
    for _ in range(90):
        if p.locator('#talk').is_hidden():break
        p.keyboard.press('1' if p.locator('#talk nav button').count() else 'Enter');p.wait_for_timeout(70)
    p.wait_for_function('quests.cur && !quests.busy');p.wait_for_timeout(1300);shot('start')
    if 'fail' in sys.argv:
        p.evaluate(LOSE[which]);p.wait_for_function("document.querySelector('#banner h2').textContent==='Not that time' && !document.getElementById('banner').hidden",timeout=45000)
        print(which,'lost:',p.evaluate("document.querySelector('#banner p').textContent"));shot('lost');p.evaluate("clearInterval(__p);S.steer=0")
        
        for _ in range(60):                                 # a crash on the way: skip its replay and shut the bill, as a player would
            if p.evaluate("quests.busy || quests.cur && Math.hypot(S.x-quests.cur.at[0],S.z-quests.cur.at[1])<4"):break
            if p.evaluate("!!S.crash"):p.keyboard.press('Space')   # (on his feet it would only make him jump, and the start waits for that)
            p.wait_for_timeout(250);b_=p.locator('button:visible',has_text='Close')
            if b_.count():b_.first.click(timeout=2000)
        p.wait_for_function("quests.cur && !quests.busy",timeout=20000);p.wait_for_timeout(500)
        at=p.evaluate("[S.x,S.z,quests.cur.at[0],quests.cur.at[1]]");assert abs(at[0]-at[2])<4 and abs(at[1]-at[3])<4,at;print(which,'back at the start')
        if 'only' in sys.argv:assert not errors,errors;b.close();sys.exit()
    p.evaluate(DRIVE[which])
    won=False
    for k in range(120 if which in('sheep','ducks') else 60):        # (a drive takes about three minutes)
        if p.locator('#talk nav button').count():p.keyboard.press('1')
        p.wait_for_timeout(2000);q=p.evaluate("()=>[quests.cur?.id??null,+S.x.toFixed(1),+S.z.toFixed(1),+S.v.toFixed(1),document.querySelector('#meter b').textContent,document.getElementById('meter').hidden,document.querySelector('#clock b').textContent,document.querySelector('#banner h2').textContent,window.leg??null]")
        if 'log' in sys.argv:print(k,q,sorted(set(errors))[:3],flush=True)
        if k in(1,3,6,10,16,24,32):shot(f'{k*2}s')
        if q[0] is None:won=True;break
    p.wait_for_timeout(900);shot('end')
    m=p.evaluate("import('./story.js').then(m=>m.story2.mission)");print(which,m,p.evaluate("document.querySelector('#banner p').textContent"),errors)
    assert won and m['done'][which]>0 and not errors;print(which,'ok');b.close()
