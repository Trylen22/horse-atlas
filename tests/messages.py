"""The messages people leave him on the long rides (moments.js): python3 tests/messages.py [port=8445] [shots]
Sets the story to each stretch of road, gallops, and checks who rings and that they are heard to the end, once only."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
port=next((a[5:] for a in sys.argv if a.startswith('port=')),'8445')
D=dict
LEGS=[('gus',D(gus=40,flyers=75),['flyer']),('sandra1',D(gus=40,flyers=75),['flyer']),('dale',D(gus=40,flyers=75,course=30),['flyer']),('sandra2',D(gus=40,flyers=75,course=30),['flyer']),
 ('earl',D(gus=40,flyers=75,course=30,sheep=150),['flyer']),('ann',D(gus=40,flyers=75,course=30,sheep=150,tail=90),['flyer','earl-log','letter-meadow']),
 ('lily',D(gus=40,flyers=75,course=30,sheep=150,tail=90,ducks=80),['flyer','earl-log','letter-meadow','letter-pier']),
 ('dale2',D(gus=40,flyers=75,course=30,sheep=150,tail=90,ducks=80,storm=80),['flyer','earl-log','letter-meadow','letter-pier','board','lily-lookout']),
 ('sandra3',D(gus=40,flyers=75,course=30,sheep=150,tail=90,ducks=80,storm=80),['flyer','earl-log','letter-meadow','letter-pier','board','lily-lookout'])]
half=next((a for a in sys.argv if a in('first','second')),None)
if half:LEGS=LEGS[:5] if half=='first' else LEGS[5:]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=D(width=1180,height=820));err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(40000)
    p.goto(f'http://127.0.0.1:{port}/');p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    p.evaluate("""()=>import('./story.js').then(m=>{window.st=m.story2;st.opened=true;window.S=horse.PLAYER.animal.state;st.mission={n:2,step:'leads',done:{gus:1}};quests.start();
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck'])fun.seen[k]=1;placeHorse(-478,-300,0);
      let jam=0;setInterval(()=>{jam=S.gait&&S.v<.4?jam+1:0;if(jam>12){jam=0;placeHorse(-478,-300,Math.random()*6)}S.steer=.42;      // (round in circles; a tree in the way sends him back)
      if(S.gait!==3&&!quests.cur)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit4',key:'4',bubbles:true}))},60)})""")
    for id,done,papers in LEGS:
        p.evaluate("([id,done,papers,others])=>{st.mission.done=done;st.papers.clear();papers.forEach(q=>st.papers.add(q));for(const o of others)if(o!==id)fun.seen['msg-'+o]=1;delete fun.seen['msg-'+id];placeHorse(-478,-300,0);fun.idle()}",[id,done,papers,[l[0] for l in LEGS]+['sandra1','sandra2','sandra3','gus','dale','dale2','earl','ann','lily']])
        try:p.wait_for_function("id=>fun.message===id",arg=id,timeout=20000)
        except Exception:print(id,'never came',p.evaluate("({msg:fun.message,far:quests.far,cur:quests.cur?.id,off:quests.offered?.id,busy:quests.busy,on:quests.on,v:S.v,gait:S.gait,swim:S.swim,x:S.x,z:S.z,crash:!!S.crash,fall:!!S.fall,line:fun.line?.text,goal:document.querySelector('#goal p').textContent,done:st.mission.done})"));raise
        p.wait_for_timeout(2600);head=p.evaluate("!!fun.worn.headset?.on")
        if 'shots' in sys.argv:p.screenshot(path=f'docs/bigworld/story/message-{id}.jpg',type='jpeg',quality=80)
        said=[]
        for _ in range(120):
            q=p.evaluate("[fun.message,fun.line?.who+': '+fun.line?.text]")
            if q[0]!=id:break
            if 'undefined' not in q[1] and q[1] not in said:said.append(q[1])
            p.wait_for_timeout(250)
        print(id,'headset',head,said,flush=True);assert head and len(said)>=2 and p.evaluate("!fun.message && !fun.worn.headset.on"),(id,said)
    assert not err,err;print('messages ok');b.close()
