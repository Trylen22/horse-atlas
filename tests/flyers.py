"""Mission 3 by itself, against the contract quests.js gives a mission: `ride` puts up all eight, `wait` lets the clock run out and
tries again, `miss` rides past one and goes back. Needs a server on the port in URL."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
exec((Path(__file__).parent/'story.py').read_text().split('def photos')[0])
SHOTS=Path(sys.argv[2]) if len(sys.argv)>2 else None
SETUP="""async()=>{const {flyers}=await import('./flyers.js'),s=horse.PLAYER.animal.state;let scene=horse.PLAYER.animal.group;while(scene.parent)scene=scene.parent;
  const log=window.LOG={aims:[],clock:null,end:null,t:0};
  const m=window.M=flyers({s,scene,sound:()=>{},aim:(n,t,to)=>log.aims.push([t,to]),clock:v=>log.clock=v});
  daylight.playing=false;daylight.set(.42);placeHorse(m.at[0],m.at[1],.45);m.begin();
  let l=performance.now();window.RUN=()=>{const n=performance.now(),dt=Math.min(.1,(n-l)/1000);l=n;if(!log.end){log.t+=dt;const r=m.tick(dt*(window.FAST||1));if(r){log.end=r;m.stop()}}requestAnimationFrame(RUN)};RUN();
  const {trails}=await import('./valley.js');const L=trails[2].filter(p=>p[0]>=30);let i=L.findIndex(q=>q[0]>m.at[0]+6);
  window.riding=setInterval(()=>{if(log.end||!window.GO)return;let want=null;
    const back=window.BACK&&m.posts.find(p=>!p.up);if(back)want=[back.x,back.z];
    else{while(i<L.length-1&&Math.hypot(L[i][0]-s.x,L[i][1]-s.z)<11)i++;want=L[i]}
    const w=Math.atan2(-(want[1]-s.z),want[0]-s.x)-s.yaw;s.steer=Math.max(-1,Math.min(1,3*Math.atan2(Math.sin(w),Math.cos(w))))},40)}"""
def ride(p,mode):
    p.evaluate(SETUP);state=lambda:p.evaluate("({up:M.posts.filter(q=>q.up).length,shown:M.posts.filter(q=>q.m.visible).length,left:M.left,end:LOG.end,t:LOG.t,clock:LOG.clock,crash:!!horse.PLAYER.animal.state.crash})")
    if mode=='wait':
        p.evaluate("FAST=30");p.wait_for_function('LOG.end');r=state();assert r['end']['fail'].startswith('Lily had') and r['shown']==0 and r['clock'] is None,r
        p.evaluate("()=>{FAST=1;LOG.end=null;M.begin()}");p.wait_for_timeout(300);r=state();assert r['left']>93 and not r['end'],r
        return print('fail and retry ok')
    if mode=='miss':p.evaluate("()=>{const q=M.posts[1];q.far=[q.x,q.z];q.x+=9e3}")
    p.evaluate('GO=true');p.keyboard.press('5');n=0
    if mode=='miss':
        p.wait_for_function('M.posts[2].up',timeout=60000);p.evaluate("()=>{const q=M.posts[1];[q.x,q.z]=q.far;BACK=true}");p.keyboard.press('4')
        p.wait_for_function('M.posts[1].up',timeout=40000);r=state();assert r['up']>=3 and not r['end'],r
        return print('went back for one ok',round(r['t']),'s')
    for _ in range(900):
        r=state()
        if SHOTS and r['up']>n and n in (0,3,6):p.wait_for_timeout(120);p.screenshot(path=str(SHOTS/f'fl{n}.jpg'),type='jpeg')
        n=r['up']
        if r['end']:break
        p.wait_for_timeout(100)
    if SHOTS:p.screenshot(path=str(SHOTS/'fl-end.jpg'),type='jpeg')
    assert r['end']=='win' and r['shown']==8,r
    print('ride ok',round(r['t'],1),'s, clock left',round(r['left'],1))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--autoplay-policy=no-user-gesture-required"])
    p=b.new_page(viewport=dict(width=1280,height=720));errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(30000)
    if SHOTS:p.add_init_script("localStorage.setItem('horseAtlasCam','chase')")
    p.goto(URL);p.wait_for_function('Number.isFinite(window.introDone)');p.wait_for_selector('#loader',state='hidden');p.wait_for_timeout(500)
    ride(p,sys.argv[1] if len(sys.argv)>1 else 'ride');assert not errors,errors;b.close()
