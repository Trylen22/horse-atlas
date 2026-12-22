"""Jumps him down open slopes at a gallop, canter and trot: python3 tests/downhill.py [port=8445]. He has to take off, land and go on."""
import sys
from playwright.sync_api import sync_playwright
PORT=next((a[5:] for a in sys.argv if a.startswith('port=')),'8445')
FIND="""()=>{const G=horse.region,W=horse.activeField.woods,o=[];let seed=5;const r=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<60000&&o.length<300;i++){const x=-1100+2200*r(),z=-2300+2200*r(),a=r()*6.283,c=Math.cos(a),n=-Math.sin(a);let ok=true,p=G.ground(x,z),g=[];
  for(let d=0;d<=60;d+=3){const u=x+c*d,w=z+n*d,t=[];W.trunks(u,w,5,t);if(!G.walkable(u,w)||G.wet(u,w)||t.length||G.nearby(u,w,5,[]).length){ok=false;break}const y=G.ground(u,w);if(d)g.push((y-p)/3);p=y}
  if(ok){const m=g.reduce((a,b)=>a+b)/g.length;if(m<-.05&&Math.max(...g)<m*.5&&Math.min(...g)>m*1.6)o.push([x,z,a,m])}}return o}"""
RIDE="""async([x,z,a,gait])=>{const S=horse.PLAYER.animal.state,fr=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};placeHorse(x,z,a);await fr(5);
 const key=c=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c,bubbles:true}));key('Digit'+(gait+1));S.v=[0,1.5,3.5,7,12][gait];await fr(45);key('Space');
 let air=0,far=0,at=null,bad=false;for(let i=0;i<150;i++){await fr(1);const f=S.flight;if(f&&f.t>0&&f.t<f.air){at??=[S.x,S.z,S.time];air=S.time-at[2];far=Math.hypot(S.x-at[0],S.z-at[1])}bad||=!!(S.fall||S.crash)}
 return [+air.toFixed(2),+far.toFixed(1),bad,+S.v.toFixed(1)]}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",args=["--use-angle=gl","--enable-gpu","--mute-audio"]);p=b.new_page(viewport=dict(width=960,height=600));errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{PORT}/');p.wait_for_function("Number.isFinite(window.introDone)",timeout=60000);p.wait_for_selector('#loader',state='hidden')
    spots=p.evaluate(FIND);bad=0
    for want in (-.3,-.18,-.08):
        s=min(spots,key=lambda r:abs(r[3]-want))
        for gait in (4,3,2):
            r=p.evaluate(RIDE,s[:3]+[gait]);print('slope %.2f'%s[3],['','','trot','canter','gallop'][gait],'air %ss, %sm'%(r[0],r[1]),'CRASHED' if r[2] else 'on at %s'%r[3],flush=True);bad+=r[2] or r[0]<.3
    assert not bad and not errors,errors;print('downhill ok');b.close()
