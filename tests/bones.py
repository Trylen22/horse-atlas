"""The dog's seven bones (bones.js): python3 tests/bones.py [port=8445] [first|second] [shots=folder]
Hears the first clue, rides up to each spot at a trot and waits for the dog to dig it up, then looks at what he built.
first and second each do half the places, so they can run side by side."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');shots=opt.get('shots')
IDS=['pump','siding','mine','camp','creek','upper','ridge']
HALF=IDS[:4] if 'first' in sys.argv else IDS[4:] if 'second' in sys.argv else IDS
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1180,height=820));err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(40000)
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    def shot(n):shots and p.screenshot(path=f'{shots}/bones-{n}.jpg',type='jpeg',quality=85)
    p.evaluate("""()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.VV=v;window.st=m.story2;st.opened=true;window.S=horse.PLAYER.animal.state;st.mission={n:2,step:'leads',done:{gus:40}};quests.start();window.B=fun.digs;window.said=[];
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','stone','marks','notice','crows','balloon','star'])fun.seen[k]=1;for(const k of ['gus','sandra1'])fun.seen['msg-'+k]=1;
      setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},100)})""")
    p.evaluate("placeHorse(60,-300,0);dog.jump(57,-298,0)")
    p.wait_for_function("said.some(l=>l.includes('seven bones'))",timeout=30000);p.wait_for_timeout(1500);shot('told')
    p.wait_for_function("said.some(l=>/One’s/.test(l))",timeout=15000);print('told:',p.evaluate("said"));p.wait_for_function("!fun.line")
    for n,id in enumerate(HALF,1):
        # from 34 m away on the open side, at a trot, the dog beside him; he stops when he is close
        p.evaluate("""id=>{const [x,z]=B.SPOTS[id];said.length=0;const V=window.VV;let best=null;for(let a=0;a<16;a++){const u=x+34*Math.cos(a*.393),w=z+34*Math.sin(a*.393),h=V.ground(u,w);let rough=0;for(let k=0;k<1;k+=.05){const g=V.ground(u+(x-u)*k,w+(z-w)*k);rough=Math.max(rough,Math.abs(g-V.ground(x,z))+(g<-.6?50:0)+(V.nearby(u+(x-u)*k,w+(z-w)*k,1,[]).some(b=>u+(x-u)*k>b[0]-.9&&u+(x-u)*k<b[1]+.9&&w+(z-w)*k>b[2]-.9&&w+(z-w)*k<b[3]+.9)?40:0))}const t=Math.min(...V.trails.flat().map(c=>Math.hypot(c[0]-u,c[1]-w)));if(!best||rough+t*.3<best[2])best=[u,w,rough+t*.3]}
          const [u,w]=best,yaw=Math.atan2(-(z-w),x-u);placeHorse(u,w,yaw);dog.jump(u-2,w+1.5,yaw);window.goal=[x,z]}""",id)
        p.evaluate("""()=>{clearInterval(window.go);window.go=setInterval(()=>{const d=Math.hypot(goal[0]-S.x,goal[1]-S.z),a=Math.atan2(-(goal[1]-S.z),goal[0]-S.x)-S.yaw;S.steer=Math.max(-1,Math.min(1,2*Math.atan2(Math.sin(a),Math.cos(a))));const g=d>9?2:0;if(S.gait!==g)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(g+1),key:''+(g+1),bubbles:true}));if(!g)S.steer=0},60)}""")
        try:
            p.wait_for_function("B.dig?.mode==='dig'",timeout=22000);p.wait_for_timeout(1100);shot(id+'-dig')
            p.wait_for_function("n=>B.found.length===n",arg=n,timeout=8000);p.wait_for_timeout(1500);shot(id+'-up')
            p.wait_for_function("said.some(l=>/That’s/.test(l))",timeout=12000)
        except Exception:
            print(id,'FAILED',p.evaluate("({at:[S.x,S.z],goal,v:S.v,dog:[dog.state.x,dog.state.z,dog.state.v],guide:dog.guide,dig:B.dig,found:B.found,said,act:document.getElementById('act').hidden,cur:quests.cur?.id})"));shot(id+'-failed');raise
        print(id,p.evaluate("said"),flush=True);p.wait_for_function("!fun.line")
    p.evaluate("clearInterval(window.go);S.steer=0")
    if len(HALF)<7:p.evaluate("ids=>B.give(ids)",IDS)
    p.evaluate("said.length=0;placeHorse(B.STATUE[0]-7,B.STATUE[1]+5,.6);dog.jump(B.STATUE[0]-5,B.STATUE[1]+4,.6)")
    p.evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1',key:'1',bubbles:true}))")
    p.wait_for_function("said.some(l=>/It’s me/.test(l))",timeout=15000);p.wait_for_timeout(1300);shot('statue')
    p.wait_for_function("said.some(l=>/eat it/.test(l))",timeout=12000);print('home',p.evaluate("said"))
    p.wait_for_function("!fun.line");p.wait_for_timeout(3500);shot('after')
    kept=p.evaluate("[st.moments.bones.length,st.moments.bonesShown,!!dog.guide]");assert kept==[7,1,False],kept
    assert not err,err;print('bones ok');b.close()
