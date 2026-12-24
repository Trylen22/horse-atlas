"""Things to come across (wonders.js): python3 tests/wonders.py [port=8445] [first|second|phone|gary|goat|bowl|nose|gnome] [webkit=launcher] [shots=folder] [size=820x1180]
first: the stone, the marks, the notice, the phone, the goat and the bowling. second: Gary, the crows, the balloon and the star."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');shots=opt.get('shots')
first,second=not {'second','phone','gary','goat','bowl','nose','gnome'}&set(sys.argv),not {'first','phone','gary','goat','bowl','nose','gnome'}&set(sys.argv)
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=opt['webkit']) if 'webkit' in opt else pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);W,H=map(int,opt.get('size','1180x820').split('x'));p=b.new_page(viewport=dict(width=W,height=H));err=[];p.on('pageerror',lambda x:err.append((getattr(x,'stack',None) or str(x))[:700]));p.set_default_timeout(40000)
    p.goto(opt.get('url',f'http://127.0.0.1:{port}/'));p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    def shot(n):shots and p.screenshot(path=f'{shots}/w-{n}.jpg',type='jpeg',quality=85)
    p.evaluate("""()=>Promise.all([import('./story.js'),import('./wonders.js')]).then(([m,w])=>{window.st=m.story2;window.WW=w;st.opened=true;window.S=horse.PLAYER.animal.state;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();window.said=[];
      for(const k of ['hat','cows','sheep','butt','chase','lost','moon','fell','privy','duck','bonesTold','msg-gus','msg-sandra1','gary','toll1','toll2'])fun.seen[k]=1;for(const k of ['stone','marks','notice','crows','balloon','star'])delete fun.seen[k];
      fun.digs.give(['pump','camp','siding','mine','creek','upper','ridge']);fun.seen.bonesShown=1;
      setInterval(()=>{const l=fun.line;if(l&&said.at(-1)!==l.who+': '+l.text)said.push(l.who+': '+l.text)},80)})""")
    key="g=>{if(S.gait!==g)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(g+1),key:''+(g+1),bubbles:true}))}"
    def heard(name,n,extra=''):
        p.wait_for_function("n=>said.length>=n&&!fun.line",arg=n,timeout=30000);print(name,p.evaluate("said"),flush=True);p.evaluate("said.length=0")
    if first:
        for id,where,off,yaw,n in [('stone','STONE',(5.2,3),2.6,2),('marks','MARKS',(2,5.5),1.9,2),('notice','NOTICE',(1,6),1.7,2)]:
            p.evaluate("([w,dx,dz,yaw])=>{const [x,z]=WW[w];placeHorse(x+dx,z+dz,yaw);dog.jump(x+dx+1.6,z+dz+1.2,yaw)}",[where,off[0],off[1],yaw])
            p.wait_for_function("id=>fun.seen[id]",arg=id,timeout=15000);p.wait_for_timeout(4300);shot(id);heard(id,n)
    if first or 'phone' in sys.argv:
        # it rings until he walks up to it, once now and once when he has been away
        for n,lines in ((1,5),(2,2)):
            p.evaluate("()=>{const [x,z]=WW.PHONE;placeHorse(x-3,z-22,-1.2);dog.jump(x-5,z-21,-1.2)}");p.wait_for_timeout(1500);p.evaluate("()=>{const [x,z]=WW.PHONE,m=fun.wild.booth.g.rotation.y;placeHorse(x+Math.sin(m)*3.6,z+Math.cos(m)*3.6,m+1.2);dog.jump(x+Math.sin(m)*5,z+Math.cos(m)*5,m)}")
            p.wait_for_function("n=>fun.seen['phone'+n]",arg=n,timeout=15000);p.wait_for_timeout(3000);shot(f'phone{n}');heard('phone',lines);p.evaluate("placeHorse(300,-700,0)");p.wait_for_timeout(1500)
    if first or 'nose' in sys.argv:
        # strolling two hundred metres off, he smells each thing once and trots a few steps toward it
        for id,x,z in (('phone',500,-900),('goat',-520,-2390)):
            p.evaluate("([x,z,id])=>{for(const k in fun.seen)if(k.startsWith('nose-'))delete fun.seen[k];for(const k of ['phone1','toll1','toll2','mount'])delete fun.seen[k];fun.seen.balloon=1;placeHorse(x,z,0);dog.jump(x-2,z+1.5,0);horse.setGait(0,true,true)}",[x,z,id])
            p.wait_for_timeout(5200);p.evaluate("fun.wild.hurry()");p.wait_for_function("id=>fun.seen['nose-'+id]",arg=id,timeout=30000);p.wait_for_timeout(2600);shot(f'nose-{id}');heard('nose',1);p.wait_for_function("!film.active")
    if first or 'bowl' in sys.argv:
        # down the middle at a gallop, then a walk round the outside; the cans get up again in between
        for n,gait,off,least,most in ((1,4,.15,6,10),(2,1,3.4,0,0)):
            p.evaluate("([g,off])=>{const L=fun.wild.bowl,[x,z]=L.at(g>2?-24:-5,off);placeHorse(x,z,2.34);const [a,b]=L.at(-6,-4);dog.jump(a,b,2.34);window.go=setInterval(()=>{if(fun.wild.bowl.mode==='ready')("+key+")(g)},60)}",[gait,off])
            if gait>2:
                p.wait_for_function("fun.wild.bowl.mode==='rolling'",timeout=15000);
                for i in range(4):shot(f'bowl{i}');p.wait_for_timeout(150)
                p.wait_for_function("fun.wild.bowl.mode==='scored'",timeout=9000);p.wait_for_timeout(500);k=p.evaluate("fun.wild.bowl.fallen()");print('cans over:',k);assert least<=k<=most and p.evaluate("fun.seen.bowl")==k
                shot('bowl-score');p.evaluate("clearInterval(go)");p.evaluate("("+key+")(0)");heard('bowl',1);p.wait_for_function("fun.wild.bowl.mode==='ready'",timeout=20000);assert p.evaluate("fun.wild.bowl.fallen()")==0
            else:p.wait_for_timeout(5000);p.evaluate("clearInterval(go)");p.evaluate("("+key+")(0)");assert p.evaluate("fun.wild.bowl.mode")=='ready'
            shot(f'bowl-after{n}')
    if first or 'goat' in sys.argv:
        # she stands across the road, charges each way once, and is on her rock from then on
        for n,x,lines in ((1,-13,7),(2,13,4)):
            p.evaluate("()=>{for(const k of ['toll1','toll2'])if(+k.at(-1)>=%d)delete fun.seen[k];placeHorse(-668+(%d),-2387.6-(%d)*.277,%s);dog.jump(-668+(%d)*1.2,-2386.5-(%d)*.33,0);window.go=setInterval(()=>{fun.seen.toll%d?clearInterval(go):(%s)(1)},60)}"%(n,x,x,'.27' if x<0 else '.27+Math.PI',x,x,n,key))
            p.wait_for_function("n=>fun.seen['toll'+n]",arg=n,timeout=20000);p.evaluate("clearInterval(go)");assert not p.evaluate("fun.wild.toll.up");p.wait_for_timeout(2600);shot(f'goat{n}');p.wait_for_timeout(5000);shot(f'goat{n}b')
            heard('goat',lines);p.wait_for_timeout(650);shot(f'goat{n}h');p.wait_for_function("fun.wild.toll.up",timeout=9000);p.wait_for_timeout(700);shot(f'goat{n}c');p.evaluate("placeHorse(-400,-2380,0)");p.wait_for_timeout(1500)
    if first or 'gnome' in sys.argv:
        # ride up to him, ride on, and he is there again; the third time he gets on; a jump gets him off; then he lives at the farm
        p.evaluate("()=>{fun.seen.balloon=1;delete fun.seen.gnome;window.GN=fun.wild.gnome;import('./valley.js').then(m=>{const t=m.trails[3];window.near=(x,z,back,q=1)=>{let b=[1e9];for(let i=1;i<t.length;i++){const [ax,az]=t[i-1],u=t[i][0]-ax,w=t[i][1]-az,L=Math.hypot(u,w);for(let k=0;k<L;k++){const d=Math.hypot(ax+u*k/L-x,az+w*k/L-z);if(d<b[0])b=[d,ax+u*k/L,az+w*k/L,Math.atan2(-w*q,u*q)]}}const [,X,Z,a]=b,c=Math.cos(a),n=Math.sin(a);placeHorse(X-c*back,Z+n*back,Math.atan2(-(z-(Z+n*back)),x-(X-c*back)));dog.jump(X-c*(back+3),Z+n*(back+3),a)};near(-815,-1536,45)})}")
        for n in (1,2):
            p.wait_for_function("GN.where==='road'",timeout=20000);far=p.evaluate("Math.hypot(GN.at[0]-S.x,GN.at[1]-S.z)");p.evaluate("()=>{near(GN.at[0],GN.at[1],12);horse.setGait(2,false,true)}");p.wait_for_function("n=>fun.seen.gnome>=n",arg=n,timeout=12000);shot(f'gnome{n}');print('gnome',n,'was %.0f m off'%far)
            p.wait_for_function("GN.where===''",timeout=15000)
        p.wait_for_function("GN.where==='road'",timeout=20000);p.evaluate("()=>{near(GN.at[0],GN.at[1],14);horse.setGait(2,false,true)}");p.wait_for_function("film.active",timeout=12000);p.wait_for_timeout(1700);shot('gnome3');p.wait_for_function("GN.where==='back'",timeout=9000)
        for i in range(4):shot(f'gnome-on{i}');p.wait_for_timeout(1500)
        heard('gnome',2);p.wait_for_function("!film.active");shot('gnome-ride');p.evaluate("horse.setGait(3,false,true)");p.wait_for_timeout(1200);p.keyboard.press('Space');p.wait_for_function("GN.where==='air'",timeout=6000);p.wait_for_timeout(350);shot('gnome-air');p.wait_for_function("fun.seen.gnome===5",timeout=30000)
        p.evaluate("horse.setGait(0,true,true)");p.evaluate("()=>{placeHorse(-9.4,-17.2,0);dog.jump(-11,-18.4,0)}");p.wait_for_function("GN.where==='yard'");p.wait_for_timeout(1500);shot("gnome-home");print('gnome at home, in the picture at',p.evaluate("GN.view.map(v=>+v.toFixed(2))"));
        if W<H:p.evaluate("()=>{placeHorse(-13.4,-15,0);dog.jump(-15,-16,0)}")   # a narrow screen has to stand further along to see him
        p.wait_for_function("fun.seen.gnomeHome",timeout=12000);p.wait_for_timeout(900);shot("gnome-home2")
    p.evaluate("delete fun.seen.balloon")
    if second or 'gary' in sys.argv:
        p.evaluate("()=>{delete fun.seen.gary;placeHorse(-560,-1730,-.57);dog.jump(-563,-1732,-.57);window.go=setInterval(()=>{("+key+")(1)},60)}")
        p.wait_for_function("fun.wild.gary.out",timeout=20000);p.evaluate("clearInterval(go)")
        for i in range(6):p.wait_for_timeout(1430);shot(f'gary{i}')
        heard('gary',3);p.wait_for_function("!document.querySelector('canvas.footage') && !fun.wild.gary.out",timeout=20000);assert p.evaluate("document.getElementById('footage').hidden && !film.active")
    if second:
        p.evaluate("()=>{const [x,z]=WW.MEETING;placeHorse(x-16,z+10,.55);dog.jump(x-19,z+11,0)}");p.wait_for_function("fun.wild.crows.length",timeout=15000);p.wait_for_function("said.some(l=>/Next item/.test(l))",timeout=25000);p.wait_for_timeout(1800);shot('crows')
        p.wait_for_function("said.some(l=>/Caw/.test(l))",timeout=25000);p.wait_for_function("fun.seen.crows",timeout=12000);p.wait_for_timeout(800);shot('crows-off');heard('crows',4)
        p.evaluate("()=>{placeHorse(-222,-300,0);dog.jump(-225,-298,0);window.go=setInterval(()=>{("+key+")(2);S.steer=.25},60);fun.wild.hurry()}")
        p.wait_for_function("fun.wild.ship",timeout=15000);p.wait_for_timeout(6500);shot('balloon-far');p.wait_for_function("said.some(l=>/OHIO/.test(l))",timeout=45000);p.wait_for_timeout(1900);shot('balloon')
        p.wait_for_timeout(5200);shot('balloon-2');heard('balloon',4);p.evaluate("clearInterval(go);S.steer=0;("+key+")(0)");p.wait_for_timeout(5000);shot('balloon-up')
        p.evaluate("horse.setTime?.(.93)??window.daylight?.set(.93)")
        p.evaluate("fun.wild.hurry()");p.wait_for_function("fun.seen.star",timeout=20000);p.wait_for_timeout(2050);shot('star');heard('star',1)
    assert not err,err;print('wonders ok');b.close()
