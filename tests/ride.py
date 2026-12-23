"""What it is like between missions: python3 tests/ride.py <1|2|3|4> [port=8445] [gait=4] [straight]
Rides the way from each place in the story to the next, by the trails where there are any, and writes down everything that
speaks up, every place he got stuck, and the longest stretch with nothing in it.
straight: heads for the pin instead, as most people do, and only takes the way round once something has stopped him.
One or two of these at a time: each is a whole browser."""
import sys
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);port=opt.get('port','8445');gait=int(opt.get('gait','4'))
DONE=['gus','flyers','course','sheep','tail','ducks','storm','hay'];SECS=dict(gus=40,flyers=75,course=30,sheep=150,tail=90,ducks=80,storm=80,hay=70)
# name, where he sets off, missions done, papers read
P=['flyer','earl-log','letter-meadow','letter-pier','board','lily-lookout','letter-cleft']
LEGS=[('orchard to Dale’s Course',[757,-471],2,1),('course to Linda',[1,-50],3,1),('fold to homestead',[-429,-214],4,1),('tail to the meadow stone',[-904,-640],5,2),
 ('meadow to Ducks',[-870,-1230],5,3),('boathouse to the pier',[-430,-1225],6,3),('pier to the whiteboard',[-96,-1215],6,4),('whiteboard to Thunder',[-866,-1845],6,5),
 ('lookout to Hay',[-1030,-2345],7,6),('falls to Hidden Valley',[480,-2020],8,7)]
LANES={'1':[0,1],'2':[2,3,4],'3':[5,6,7],'4':[8,9]}
ROUTE="""(to)=>{const V=VV,C=9,X0=-1500,Z0=-2800,W=334,H=334,at=(x,z)=>Math.round((x-X0)/C)+W*Math.round((z-Z0)/C),px=i=>[X0+C*(i%W),Z0+C*Math.floor(i/W)];
 const road=new Set();for(const t of V.trails)for(let i=1;i<t.length;i++){const a=t[i-1],b=t[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/4)||1;for(let k=0;k<=n;k++)road.add(at(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))}
 const D=new Float64Array(W*H).fill(1e9),from=new Int32Array(W*H).fill(-1),memo=new Map(),cost=i=>{if(memo.has(i))return memo.get(i);const [x,z]=px(i),h=V.ground(x,z);let c=road.has(i)?1:1.5;if(h<-.7)c=6;if(!V.walkable(x,z))c=h<-1.4?9:400;const g=Math.max(Math.abs(V.ground(x+4,z)-h),Math.abs(V.ground(x,z+4)-h));if(g>2.4)c*=6;if(!road.has(i)&&V.nearby(x,z,4,[]).length)c+=4;memo.set(i,c);return c};
 const q=[[0,at(S.x,S.z)]];D[q[0][1]]=0;const end=at(...to);const push=e=>{q.push(e);let i=q.length-1;while(i){const p=i-1>>1;if(q[p][0]<=q[i][0])break;[q[p],q[i]]=[q[i],q[p]];i=p}},pop=()=>{const r=q[0],l=q.pop();if(q.length){q[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=q.length)break;if(c+1<q.length&&q[c+1][0]<q[c][0])c++;if(q[i][0]<=q[c][0])break;[q[i],q[c]]=[q[c],q[i]];i=c}}return r};
 while(q.length){const [d,i]=pop();if(i===end)break;if(d>D[i])continue;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=i%W+a,y=Math.floor(i/W)+b;if(x<0||y<0||x>=W||y>=H)continue;const j=x+W*y,n=d+cost(j)*Math.hypot(a,b);if(n<D[j]){D[j]=n;from[j]=i;push([n,j])}}}
 const r=[to];for(let i=from[end];i>=0&&r.length<4000;i=from[i])r.push(px(i));return r.reverse()}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page(viewport=dict(width=1000,height=700));err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(60000)
    p.goto(f'http://127.0.0.1:{port}/');p.wait_for_function("window.quests&&window.fun&&Number.isFinite(window.introDone)&&dog.ready")
    p.evaluate("()=>Promise.all([import('./story.js'),import('./valley.js')]).then(([m,v])=>{window.st=m.story2;window.VV=v;st.opened=true;window.S=horse.PLAYER.animal.state;window.route="+ROUTE+"})")
    for k,i in enumerate(LANES[sys.argv[1]]):
        name,start,n,read=LEGS[i]
        p.evaluate("""([start,done,papers,first])=>{st.mission={n:2,step:'leads',done};st.papers.clear();papers.forEach(q=>st.papers.add(q));quests.start();placeHorse(...start,0);dog.jump(start[0]-2,start[1]+2,0);
          if(first)for(const k of ['butt','chase','bonesTold'])fun.seen[k]=1}""",[start,{d:SECS[d] for d in DONE[:n]},P[:read],i>0 and k==0])
        p.wait_for_timeout(1400)
        r=p.evaluate("""async ([gait,STRAIGHT])=>{const to=quests.aim;if(!to)return {bad:'no goal'};let way=STRAIGHT?[[S.x,S.z],[to[0],to[1]]]:route([to[0],to[1]]);let i=1,t=0,len=0,still=0,back=0,last=performance.now(),px=S.x,pz=S.z,line=null,quiet=0,since=0;const log=[],stuck=[],falls=[];let wasDown=false,hx=S.x,hz=S.z;const press=g=>{if(S.gait!==g)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(g+1),key:''+(g+1),bubbles:true}))};
          const far=quests.far;let end='ran out of time';const note=(w)=>{if(t-since>quiet)quiet=t-since;since=t;log.push(t.toFixed(0)+'s '+Math.round(quests.far)+'m '+w)};
          while(t<230){await new Promise(r=>requestAnimationFrame(r));const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;t+=dt;len+=Math.hypot(S.x-px,S.z-pz);px=S.x;pz=S.z;
            if(fun.line!==line){line=fun.line;if(line)note(line.who+': '+line.text)}
            if(quests.far<Math.max(6,(to[2]||9)-4)){end='there';break}
            while(i<way.length-1&&Math.hypot(way[i][0]-S.x,way[i][1]-S.z)<11)i++;
            const a=Math.atan2(-(way[i][1]-S.z),way[i][0]-S.x)-S.yaw,e=Math.atan2(Math.sin(a),Math.cos(a));S.steer=Math.max(-1,Math.min(1,2.2*e));press(quests.far<24?2:Math.abs(e)>1?2:gait);
            const down=!!(S.crash||S.fall);if(down&&!wasDown)falls.push([Math.round(S.x),Math.round(S.z)]);wasDown=down;still=down||S.gait<1?0:Math.hypot(S.x-hx,S.z-hz)<1.6?still+dt:0;if(!still){hx=S.x;hz=S.z}if(still>2.5){stuck.push([Math.round(S.x),Math.round(S.z),(S.swim?'swimming ':'')+VV.ground(S.x,S.z).toFixed(1)]);still=0;way=route([to[0],to[1]]);i=Math.min(way.length-1,2);const [u,w]=way[i];placeHorse(u,w,Math.atan2(-(to[1]-w),to[0]-u));px=S.x;pz=S.z}
          }
          S.steer=0;press(0);if(t-since>quiet)quiet=t-since;return {far:Math.round(far),rode:Math.round(len),secs:Math.round(t),quiet:Math.round(quiet),end,stuck,falls,log}}""",[gait,'straight' in sys.argv])
        print(f"== {name}: {r.get('far')} m straight, rode {r.get('rode')} m in {r.get('secs')} s, longest quiet {r.get('quiet')} s, {r.get('end')} {r.get('bad','')}, stuck {r.get('stuck')}, falls {r.get('falls')}")
        for l in r.get('log',[]):print('   ',l)
        sys.stdout.flush()
    print('errors',err[:3]);b.close()
