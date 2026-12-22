"""Backing up: python3 tests/backup.py [port=8445] [shots=DIR]. S or the down arrow held at a stand, Stand held on touch; he stops short of what is behind him."""
import sys
from playwright.sync_api import sync_playwright
arg=lambda k,d=None:next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d)
URL=f"http://127.0.0.1:{arg('port','8445')}/";SHOTS=arg('shots')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"]);p=b.new_page(viewport=dict(width=1100,height=700));errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL);p.wait_for_function("Number.isFinite(window.introDone)",timeout=60000);p.wait_for_selector('#loader',state='hidden')
    p.evaluate("""()=>{document.getElementById('begin')?.remove();horse.IDLE.auto=false;window.S=horse.PLAYER.animal.state;window.at=()=>[S.x,S.z,S.v,S.gait,S.yaw,S.headF];
      window.put=async(x,z,yaw)=>{placeHorse(x,z,yaw);S.v=0;for(let i=0;i<30;i++)await new Promise(requestAnimationFrame)};
      window.back=(a)=>-((S.x-a[0])*Math.cos(a[4])-(S.z-a[1])*Math.sin(a[4]))}""")
    G=lambda:p.evaluate("at()");went=lambda a:p.evaluate("a=>back(a)",a)
    OPEN=p.evaluate("""()=>{const G=horse.region,W=horse.activeField.woods;let seed=3;const r=()=>(seed=seed*16807%2147483647)/2147483647;
      for(;;){const x=-600+1200*r(),z=-1400+1300*r(),t=[];W.trunks(x,z,16,t);if(t.length||G.nearby(x,z,16,[]).length)continue;let ok=true;for(let a=0;a<6.3&&ok;a+=.5)for(let d=0;d<16;d+=2){const u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;if(!G.walkable(u,v)||G.wet(u,v)||W.blocked(u,v)||Math.abs(G.height(u,v)-G.height(x,z))>1.2){ok=false;break}}if(ok)return [x,z,.6]}}""");print('open ground at',[round(v) for v in OPEN[:2]])
    put=lambda q:p.evaluate("q=>put(...q)",q)
    put(OPEN);a=G()
    for key in ('ArrowDown','KeyS'):
        a=G();p.keyboard.down(key);p.wait_for_timeout(2600)
        if SHOTS and key=='KeyS':
            p.evaluate("()=>{const V=THREE_.Vector3,y=horse.region.ground(S.x,S.z);film.play({from:()=>({pos:new V(S.x+Math.sin(S.yaw)*4.6,y+1.3,S.z+Math.cos(S.yaw)*4.6),look:new V(S.x,y+1,S.z),fov:42}),secs:99}).catch(()=>{});for(const e of document.querySelectorAll('#view>*:not(canvas)'))e.style.visibility='hidden'}")
            for i in range(6):p.wait_for_timeout(120);p.screenshot(path=f'{SHOTS}/back{i}.png')
            p.evaluate("()=>{film.end();for(const e of document.querySelectorAll('#view>*'))e.style.visibility=''}")
        mid=G();p.keyboard.up(key);p.wait_for_timeout(900);d=went(a);print(key,'back %.2f m at %.2f m/s, then %.2f'%(d,mid[2],G()[2]));assert d>1.4 and mid[2]<-.8 and abs(G()[2])<.03
    a=G();p.keyboard.down('ArrowDown');p.keyboard.down('ArrowLeft');p.wait_for_timeout(2500);p.keyboard.up('ArrowLeft');p.keyboard.up('ArrowDown');p.wait_for_timeout(900);z=G();print('turning: yaw %+.2f, moved %.2f'%(z[4]-a[4],((z[0]-a[0])**2+(z[1]-a[1])**2)**.5));assert abs(z[4]-a[4])>.3
    # a tap at a walk only stops him; held, he stops and then backs
    p.keyboard.press('1');p.wait_for_timeout(300);put(OPEN);p.keyboard.press('2');p.wait_for_timeout(1500);p.keyboard.press('KeyS');p.wait_for_timeout(1800);z=G();print('tap at a walk: v %.2f'%z[2]);assert abs(z[2])<.03
    p.keyboard.press('2');p.wait_for_timeout(1500);p.keyboard.down('KeyS');p.wait_for_timeout(2200);v=G()[2];print('held at a walk: v %.2f'%v);assert v<-.8
    p.keyboard.press('KeyW');p.wait_for_timeout(1300);v=G()[2];print('W while held: v %.2f'%v);assert v>.8;p.keyboard.up('KeyS');p.keyboard.press('1');p.wait_for_timeout(1200)
    p.keyboard.down('KeyS');p.wait_for_timeout(1500);p.keyboard.press('Space');p.keyboard.up('KeyS');p.wait_for_timeout(1700);z=p.evaluate("[S.v,!!S.crash,!!S.fall]");print('jump out of it',z);assert z[0]>-.05 and not z[1] and not z[2]
    # touch: Stand held
    put(OPEN);a=G();q=p.locator('#bar [data-g="0"]').bounding_box();p.mouse.move(q['x']+q['width']/2,q['y']+q['height']/2);p.mouse.down();p.wait_for_timeout(2400);p.mouse.up();p.wait_for_timeout(800);d=went(a);print('Stand held: back %.2f'%d);assert d>1.2 and abs(G()[2])<.03
    a=G();p.locator('#bar [data-g="0"]').click();p.wait_for_timeout(700);assert abs(went(a))<.05
    # something behind him: a tree, a wall or rail, water, a drop
    spots=p.evaluate("""()=>{const G=horse.region,W=horse.activeField.woods,o={};let seed=9;const r=()=>(seed=seed*16807%2147483647)/2147483647;
      const free=(x,z)=>G.walkable(x,z)&&!W.blocked(x,z)&&!G.wet(x,z)&&!G.nearby(x,z,2.5,[]).length;
      for(let i=0;i<400000&&Object.keys(o).length<3;i++){const x=-1000+2000*r(),z=-2200+2400*r(),a=r()*6.283,dx=-Math.cos(a),dz=Math.sin(a);if(![0,1,2].every(d=>free(x+dx*d,z+dz*d)))continue;
        for(let d=2.5;d<5;d+=.25){const u=x+dx*d,v=z+dz*d,k=W.blocked(u,v)?'tree':G.height(u,v)<-1.58?'water':G.nearby(u,v,.1,[]).length?'wall':!G.walkable(u,v)?'other':null;if(k){if(!o[k]&&k!=='other')o[k]=[x,z,a,d];break}}}return o}""")
    for k,(x,z,yaw,d) in spots.items():
        put([x,z,yaw]);a=G();p.keyboard.down('KeyS');p.wait_for_timeout(6200);p.keyboard.up('KeyS');w=went(a);s=p.evaluate("[!!S.crash,!!S.fall]");print(f'{k} {d:.1f} m behind: went {w:.2f}',s);assert w<d-.6 and not any(s)
    assert 'tree' in spots and not errors,errors;print('backup ok');b.close()
