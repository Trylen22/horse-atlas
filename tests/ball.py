"""The dog's ball (ball.js): python3 tests/ball.py [play] [win] [lose] [port=8445] [url=] [webkit=launcher] [shots=folder] [size=1180x820] [gait=3]
play: a rider who lines up behind the ball and runs at the goal, until the shoot-out is over. win, lose: the last point of one."""
import sys,time
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots');todo=[a for a in sys.argv[1:] if '=' not in a] or ['play','win','lose'];W,H=map(int,opt.get('size','1180x820').split('x'))
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio'])
    g=b.new_page(viewport=dict(width=W,height=H));bad=[];g.on('pageerror',lambda e:bad.append(str(e)[:300]));ev=g.evaluate
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.fun?.wild?.ball&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    ev("""async()=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;const {story2:st}=await import('./story.js');window.st=st;const {VIEWS}=await import('./vista.js');window.M=fun.wild.ball;
      st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();for(const k of ['balloon','star','hat','cows','sheep','butt','chase','lost','moon','fell','bonesTold','bonesShown','privy','duck','msg-gus','msg-sandra1','stone','marks','notice','phone1','phone2','gary','toll1','toll2','crows','trainSeen','trainStop','dared','ate','bloom','sip'])fun.seen[k]=1;for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['phone','gary','goat','bowl','car','pipe','boat','crows','marks','stable','gnome','echo','ball'])fun.seen['nose-'+k]=1;
      window.said=[];let was=null;setInterval(()=>{const l=fun.line;if(l&&l!==was)said.push(l.who+': '+l.text);was=l;},60);daylight.playing=false;daylight.set(.42);placeHorse(12,12,-.05);dog.jump(9,14,0);horse.setGait(0,false,true);
      // A rider: round behind the ball first, on the line from the goal through it, then straight at it.
      window.ride=gait=>{let aim=0,w='';window.bot=setInterval(()=>{const m=M.mode+M.score;if(m!==w){w=m;aim=(Math.random()-.5)*5.6;}
        const B=M.ball,tx=S.x<B.x-1?B.x+.0:43,tz=S.x<B.x-1?B.z-aim*.13:13+aim,a=Math.atan2(-(tz-S.z),tx-S.x)-S.yaw,e=Math.atan2(Math.sin(a),Math.cos(a));S.steer=Math.max(-1,Math.min(1,2.4*e));const want=M.mode!=='play'||film.black||S.x>36?0:gait;if(S.gait!==want&&!S.crash)horse.setGait(want,false,true);},60)};}""")
    def shot(n):O and g.screenshot(path=f'{O}/ball-{n}.png')
    for k in todo:
        if k=='rate':                                                        # how often a fair shot goes in
            ev("window.tally={goal:0,save:0};{let p=[0,0];setInterval(()=>{const q=M.score;if(q[0]>p[0])tally.goal++;if(q[1]>p[1])tally.save++;p=q},50)}");ev(f"ride({opt.get('gait','3')})");n=0
            for _ in range(int(float(opt.get('secs','100'))*10)):
                g.wait_for_timeout(100)
                if n<3 and ev("M.diving"):n+=1;shot(f'dive{n}')
            ev("clearInterval(bot);S.steer=0;horse.setGait(0,false,true)");print('gait',opt.get('gait','3'),ev("[tally,fun.seen.cup??0]"));g.wait_for_timeout(6000)
        elif k=='play':
            g.wait_for_timeout(1200);shot('0');ev(f"ride({opt.get('gait','3')})");t0=time.time();n=0;goals=saves=0
            while time.time()-t0<float(opt.get('secs','110')):
                g.wait_for_timeout(250);m=ev("[M.mode,...M.score,M.speed.x,M.ball.x]")
                if m[3]>4 and n<4 and m[4]>28:n+=1;shot(f'shot{n}')
                if m[1]>goals:goals=m[1];g.wait_for_timeout(500);shot(f'goal{goals}')
                if m[2]>saves:saves=m[2];shot(f'save{saves}')
                if max(m[1:3])>=3:break
            ev("clearInterval(bot);S.steer=0;horse.setGait(0,false,true)");print('score',goals,saves,'in',round(time.time()-t0),'s; crash',ev("!!S.crash"));print(ev("said"));assert goals+saves>2
            g.wait_for_timeout(9000)
        else:
            won=k=='win';ev("()=>{placeHorse(-40,-10,-.6);dog.jump(-42,-8,0)}");g.wait_for_timeout(1500);ev("clearInterval(window.bot);S.steer=0;placeHorse(12,13,0);dog.jump(15,16,0);said.length=0;fun.seen.cup=0")
            g.wait_for_function("M.on",timeout=9000);g.wait_for_timeout(1500)
            if won:ev("M.set(2,1);M.shoot(38,.6,15.6,13,3,0)")
            else:ev("M.set(1,2)");g.wait_for_timeout(2500);ev("()=>{const z=dog.state.z;M.shoot(33,.6,z,9,1,0)}")
            if won:
                g.wait_for_function("M.score[0]>=3",timeout=9000);g.wait_for_timeout(900);shot('win');g.wait_for_timeout(2600);shot('win2');assert ev("fun.seen.cup")==1;g.wait_for_function("M.score[0]===0",timeout=12000);print('won',ev("said"),'picture',ev("!!album.kept.ball?.src"))
            else:g.wait_for_function("M.score[1]>=3",timeout=9000);g.wait_for_timeout(1200);shot('lose');print('lost',ev("said"))
    ev("placeHorse(-60,-120,2)");g.wait_for_function("!M.on&&!dog.guide",timeout=9000)                       # left alone, he lets the dog go
    assert not bad,bad;print('ball ok');b.close()
