"""The album's pictures that need staging (album.js): python3 tests/prints.py [port=8445] [shots=folder]. A flower, a fall, a duck, a rainbow."""
import sys,base64
from playwright.sync_api import sync_playwright
opt=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);O=opt.get('shots')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);g=b.new_page(viewport=dict(width=1180,height=820));ev=g.evaluate;miss=[]
    g.goto(opt.get('url',f"http://127.0.0.1:{opt.get('port','8445')}/"),wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.album&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    ev("""async()=>{document.getElementById('begin')?.remove();window.S=horse.PLAYER.animal.state;window.I=horse.PLAYER.animal.idle;window.WX=await import('./weather.js');window.VA=await import('./valley.js');const {story2:st}=await import('./story.js');st.opened=true;st.mission={n:2,step:'leads',done:{gus:40,flyers:75}};quests.start();const {VIEWS}=await import('./vista.js');for(const k in VIEWS)fun.seen['nose-'+k]=fun.seen['vista-'+k]=1;for(const k of ['balloon','star','moon','trainSeen','nose-rainbow','butt','sip'])fun.seen[k]=1;daylight.playing=false;daylight.set(.42)}""")
    def got(id,secs):
        try:g.wait_for_function("id=>album.kept[id]?.src",arg=id,timeout=secs*1000)
        except Exception:miss.append(id);print(id,'NO PICTURE',ev("[S.x|0,S.z|0,S.v,S.swim,I.id,I.t]"));return
        O and open(f'{O}/print-{id}.jpg','wb').write(base64.b64decode(ev("id=>album.kept[id].src",id).split(',')[1]));print(id,'ok')
    ev("""()=>{const f=(x,z,y)=>eats.fare({x,z,yaw:y})==='graze'&&eats.flower(x+1.42*Math.cos(y),z-1.42*Math.sin(y))!==null;for(let r=0;r<120;r+=2){const x=-905+r,z=-1230;if(f(x,z,.4)){placeHorse(x,z,.4);dog.jump(x-2,z+2,.4);break;}}horse.setGait(0,false,true);I.last=0;I.id=0}""");got('bloom',30)
    ev("()=>{const w=WX.BOW_AT;daylight.set(.72);weather.start();weather.at(weather.TIMES.GATHER+weather.TIMES.RAIN+weather.TIMES.CLEAR+25)}");g.wait_for_timeout(2500);ev("()=>{const a=Math.atan2(-(WX.BOW_AT[1]-S.z),WX.BOW_AT[0]-S.x);placeHorse(S.x,S.z,a-1.45)}");got('rainbow',12);ev("weather.stop();daylight.set(.45)")
    ev("()=>{placeHorse(-312,-1160,-.54);dog.jump(-315,-1160,-.54);horse.setGait(2,false,true);window.sw=setInterval(()=>{const e=Math.atan2(-(-1024-S.z),-99-S.x)-S.yaw;S.steer=Math.max(-1,Math.min(1,2*Math.atan2(Math.sin(e),Math.cos(e))));if(S.gait!==2)horse.setGait(2,false,true)},100)}");got('duck',60);ev("clearInterval(sw);S.steer=0")
    ev("""()=>{const go=()=>{const a=Math.random()*6.28,r=60*Math.random();for(let i=0;i<60;i++){const x=-866+r*Math.cos(a+i),z=-1860+r*Math.sin(a+i);if(VA.walkable(x,z)&&!horse.activeField.woods.blocked(x,z)){placeHorse(x,z,a);break;}}horse.setGait(4,false,true)};go();window.sw=setInterval(()=>{if(!S.crash&&(S.v<2||Math.random()<.12))go()},1500)}""");got('fell',60);ev("clearInterval(sw)")
    assert not miss,miss;print('prints ok');b.close()
