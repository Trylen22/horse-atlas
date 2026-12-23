"""Is each letter where the pin says? python3 tests/pins.py [port=8445] [url=]
Walks the story's reading steps and measures from the pin the player is given to the paper itself."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a)
DONE=['gus','flyers','course','sheep','tail','ducks','storm','hay']
STEPS=[('flyer',2),('earl-log',4),('letter-meadow',5),('letter-pier',6),('board',6),('lily-lookout',7),('letter-cleft',8)]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=700,height=500));p.set_default_timeout(40000)
    p.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"));p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    p.evaluate("()=>Promise.all([import('./story.js'),import('three')]).then(([m,t])=>{window.st=m.story2;window.TT=t;st.opened=true})")
    bad=[]
    for i,(id,n) in enumerate(STEPS):
        p.evaluate("([d,r])=>{st.mission={n:2,step:'leads',done:d};st.papers.clear();r.forEach(q=>st.papers.add(q));quests.start()}",[{k:50 for k in DONE[:n]},[s[0] for s in STEPS[:i]]])
        p.wait_for_timeout(700);to=p.evaluate("quests.aim");p.evaluate("t=>placeHorse(t[0]+12,t[1]+16,0)",to)
        r=p.wait_for_function("([id,x,z])=>{let q=horse.PLAYER.animal.group,m=null;while(q.parent)q=q.parent;q.traverse(o=>{if(o.userData.paper===id)m=o});if(!m)return null;const v=m.getWorldPosition(new TT.Vector3());return {d:Math.hypot(v.x-x,v.z-z)}}",arg=[id,to[0],to[1]]).json_value()['d']
        print(f'{id}: {r:.1f} m from its pin',flush=True)
        if r>16:bad.append(id)
    assert not bad,bad;print('pins ok');b.close()
