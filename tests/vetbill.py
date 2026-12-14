"""The Vet Bill on the real GPU. Serve this folder on 8448 (or pass a URL), then
   python3 tests/vetbill.py [url]
Rides four wrecks (gallop into the paddock fence, gallop into the mill, a trot
bump, a clipped jump), photographs each mid-tumble, the slow-motion replay, the
bill, the Vet bills list, the barn door and a phone-size bill into docs/vetbill/,
and prints frame rates."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8448/'
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'vetbill'
OUT.mkdir(parents=True, exist_ok=True)
RESULTS = {}


def ready(p):
    p.wait_for_function('Number.isFinite(window.introDone)', timeout=90000)
    p.wait_for_selector('#loader', state='hidden', timeout=90000)
    gpu = p.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      daylight.playing=false; horse.IDLE.auto=false;
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.relocate=(x,z,yaw)=>{
        const {state:s,legs}=horse;
        Object.assign(s,{x,z,yaw,headF:yaw,fieldCap:Infinity,omegaF:0,bend:0});
        for(const l of legs) for(const a of [l.lock,l.gNow,l.p0]) {
          a.copy(l.home).applyAxisAngle(new THREE_.Vector3(0,1,0),yaw); a.x+=x; a.z+=z;
        }
      };
      // frame times, from requestAnimationFrame
      window.fps={on:false,t:[]};
      (function tick(now){ if(fps.on){ if(fps.last) fps.t.push(now-fps.last); fps.last=now; } else fps.last=0;
        requestAnimationFrame(tick); })();
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu, gpu


def fps_start(p):
    p.evaluate('()=>{fps.t=[];fps.on=true}')


def fps_stop(p, name):
    t = p.evaluate('()=>{fps.on=false;return fps.t}')
    if not t:
        return
    t.sort()
    mean = 1000 * len(t) / sum(t)
    worst = 1000 / t[int(len(t) * .99) - 1] if len(t) > 10 else 0
    RESULTS.setdefault('fps', {})[name] = [round(mean, 1), round(worst, 1), len(t)]
    print(f'  fps {name}: mean {mean:.1f}, 1% low {worst:.1f} ({len(t)} frames)', flush=True)


def run(p, x, z, yaw, gait, cam, jump=False, t=.42):
    """Start a run; cam = offset of the camera from the horse (side view)."""
    p.evaluate("""async ([x,z,yaw,gait,cam,t])=>{
      daylight.set(t); relocate(x,z,yaw); await frames(40);
      const {camera,controls,state:s}=horse;
      controls.target.set(x,horse.region.ground(x,z)+1.2,z);
      camera.position.copy(controls.target).add(new THREE_.Vector3(...cam)); controls.update();
      await frames(20);
      horse.setGait(gait,true,true); s.v=[0,1.5,3.4,6,11][gait];
    }""", [x, z, yaw, gait, cam, t])
    if jump:
        p.keyboard.press('Space')


def until(p, js, timeout=15000):
    p.wait_for_function(js, timeout=timeout, polling=50)


def wreck(p, name, x, z, yaw, gait, cam, jump=False, bill=True, t=.42):
    print(name, flush=True)
    fps_start(p)
    run(p, x, z, yaw, gait, cam, jump, t)
    until(p, '()=>horse.state.crash')
    crash = p.evaluate('()=>{const d=horse.state.crash;return {fall:d.fall,violence:d.violence,part:d.part,impact:d.impact}}')
    print('  crash', crash, flush=True)
    until(p, '()=>!horse.state.crash || horse.state.crash.time>.55')
    p.screenshot(path=OUT / f'{name}-tumble.jpg', quality=88)
    if not bill:
        until(p, '()=>!horse.state.crash', 20000)
        fps_stop(p, name)
        shown = p.evaluate("()=>!document.getElementById('vetBill').hidden")
        assert not shown, 'a bill for a bump'
        RESULTS[name] = {'crash': crash, 'bill': None}
        return
    until(p, "()=>horse.wrecks.state && ['replay','peak','bill'].includes(horse.wrecks.state.phase)", 20000)
    until(p, "()=>horse.wrecks.state.phase==='peak' || horse.wrecks.state.phase==='bill'", 30000)
    if p.evaluate("()=>horse.wrecks.state.phase==='peak'"):
        p.wait_for_timeout(450)
        p.screenshot(path=OUT / f'{name}-peak.jpg', quality=88)
    # slow motion, a third of a second (wreck time) after the worst impact
    until(p, "()=>{const w=horse.wrecks.state,R=horse.REC;return w.phase==='bill' || R.pos>=0 && R.frames[R.pos].id>=w.peakFid+10}", 30000)
    p.screenshot(path=OUT / f'{name}-replay.jpg', quality=88)
    until(p, "()=>!document.getElementById('vetBill').hidden", 40000)
    fps_stop(p, name)
    p.wait_for_timeout(600)
    p.screenshot(path=OUT / f'{name}-bill.jpg', quality=90)
    # where he lies while the bill is open (fractured limb off-line, marks)
    p.evaluate("""async ()=>{document.getElementById('vetBill').style.visibility='hidden';
      const {camera,controls,B}=horse, v=new THREE_.Vector3(); B.body.getWorldPosition(v);
      window._cam=[camera.position.clone(),controls.target.clone()];
      controls.target.copy(v); camera.position.copy(v).add(new THREE_.Vector3(2.6,1.7,2.4)); controls.update(); await frames(8);}""")
    p.screenshot(path=OUT / f'{name}-down.jpg', quality=90)
    p.evaluate("""async ()=>{document.getElementById('vetBill').style.visibility='';
      const {camera,controls}=horse; camera.position.copy(_cam[0]); controls.target.copy(_cam[1]); controls.update();}""")
    last = p.evaluate('()=>({injuries:horse.wrecks.last.injuries, lines:horse.wrecks.last.bill.items.map(i=>[i.label,i.fee]), total:horse.wrecks.last.bill.total, note:horse.wrecks.last.bill.note})')
    print('  bill', json.dumps(last['lines']), last['total'], last['note'], flush=True)
    for i in last['injuries']:
        assert set(i) == {'bone', 'kind', 'side'}, i
    RESULTS[name] = {'crash': crash, **last}
    # close with a tap; he gets up
    p.mouse.click(30, 400)
    until(p, '()=>!horse.state.crash', 20000)


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
        p = b.new_page(viewport=dict(width=1440, height=900))
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        p.add_init_script("""if(!sessionStorage.vb){sessionStorage.vb=1;localStorage.removeItem('horseAtlasVetBills');}
          localStorage.setItem('horseAtlasAssist','off');""")
        p.goto(URL)
        ready(p)
        # baseline: a gallop across the paddock with nothing in the way
        fps_start(p)
        run(p, -40, 20, 0, 4, [-3, 2, 6])
        p.wait_for_timeout(3000)
        fps_stop(p, 'gallop')
        p.evaluate('()=>{horse.setGait(0,true,true)}')
        p.wait_for_timeout(1500)

        wreck(p, 'trot-bump', 46, 8, 0, 2, [-3, 1.6, 6], bill=False)
        # the X-ray slot: a stand-in hook that checks what it is handed and holds the replay 0.4 s
        p.evaluate("""()=>{horse.wrecks.onPeak=async (A,injuries,{signal})=>{
          window._peak={rig:A===horse.PLAYER.animal, replayFrame:horse.REC.pos, injuries, signal:signal instanceof AbortSignal};
          await new Promise(r=>setTimeout(r,400)); }}""")
        wreck(p, 'fence', 31, 8, 0, 4, [-4, 1.8, 7.5])
        peak = p.evaluate('()=>{const k=window._peak; horse.wrecks.onPeak=null; return k}')
        print('  onPeak', json.dumps(peak)[:300], flush=True)
        assert peak and peak['rig'] and peak['signal'] and peak['replayFrame'] >= 0 and peak['injuries']
        for i in peak['injuries']:
            assert set(i) == {'bone', 'kind', 'side'}, i
        RESULTS['onPeak'] = peak
        wreck(p, 'clipped-jump', 16, 0, 0, 4, [-1, 1.8, 7.5], jump=True)
        wreck(p, 'mill', 8, -575.5, 3.14159, 4, [4, 1.8, 7], t=.36)

        # skip: a canter into the barn, Space during the replay goes straight to the bill
        print('barn-skip', flush=True)
        run(p, -4.3, -14, 1.5708, 3, [5, 1.8, 4])
        until(p, '()=>horse.state.crash')
        until(p, "()=>!horse.state.crash || horse.wrecks.state && ['replay','peak','bill','up'].includes(horse.wrecks.state.phase)", 20000)
        phase = p.evaluate("()=>horse.wrecks.state && horse.wrecks.state.phase")
        if phase in ('replay', 'peak'):
            p.keyboard.press('Space')
            until(p, "()=>!document.getElementById('vetBill').hidden", 3000)
            assert p.evaluate('()=>horse.REC.pos') == -1
            p.screenshot(path=OUT / 'barn-skip-bill.jpg', quality=88)
            p.keyboard.press('Space')
            RESULTS['skip'] = 'ok'
        else:
            RESULTS['skip'] = 'no bill at a canter: ' + str(phase)
        print('  skip', RESULTS['skip'], flush=True)
        until(p, '()=>!horse.state.crash', 20000)

        # the list and the barn door
        p.evaluate("()=>{document.getElementById('menuToggle').click()}")
        p.click('#vetBills')
        p.wait_for_timeout(500)
        p.screenshot(path=OUT / 'vet-bills.jpg', quality=90)
        p.click('#vetBill [data-k="0"]')
        p.wait_for_timeout(500)
        p.screenshot(path=OUT / 'reread.jpg', quality=90)
        p.click('#vetBill .shut')
        p.evaluate("""async ()=>{
          daylight.set(.45); relocate(-12,-18,Math.PI/2); await frames(40);
          const {camera,controls}=horse;
          controls.minDistance=.25;
          controls.target.set(-12.09,1.6,-25.6); camera.position.set(-11.6,1.75,-23.9); controls.update();
          await frames(30);
        }""")
        p.screenshot(path=OUT / 'barn-door.jpg', quality=92)
        p.evaluate("""async ()=>{const {camera,controls}=horse;
          controls.target.set(-12.09,1.62,-25.6); camera.position.set(-12.05,1.66,-24.85); controls.update(); await frames(20);}""")
        p.screenshot(path=OUT / 'barn-door-close.jpg', quality=92)

        # a tap on a line opens Examine on that bone
        p.evaluate("()=>{horse.vetBills.list()}")
        p.click('#vetBill [data-k="0"]')
        bone = p.evaluate("()=>document.querySelector('#vetBill [data-bone]').dataset.bone")
        p.click('#vetBill [data-bone]')
        p.wait_for_function("()=>document.querySelector('#atlas #facts h2')", timeout=60000)
        p.wait_for_timeout(3500)
        shown = p.evaluate("()=>document.querySelector('#atlas #facts h2').textContent")
        print('Examine opened on', shown, flush=True)
        assert shown == bone, (shown, bone)
        p.screenshot(path=OUT / 'examine-from-bill.jpg', quality=88)
        RESULTS['examine'] = shown

        # phone
        saved = p.evaluate('()=>JSON.parse(localStorage.horseAtlasVetBills).bills[0]')
        ph = b.new_page(viewport=dict(width=390, height=844), device_scale_factor=3, is_mobile=True, has_touch=True)
        ph.goto(URL)
        ready(ph)
        ph.evaluate("b=>{horse.vetBills.show(b)}", saved)
        ph.wait_for_timeout(700)
        ph.screenshot(path=OUT / 'phone-bill.jpg', quality=88)
        ph.evaluate("()=>{const r=document.getElementById('vetBill');r.scrollTop=r.scrollHeight}")
        ph.wait_for_timeout(200)
        ph.screenshot(path=OUT / 'phone-bill-end.jpg', quality=88)
        b.close()
    RESULTS['errors'] = errors
    (OUT / 'results.json').write_text(json.dumps(RESULTS, indent=1))
    print('errors', errors)
    assert not errors


main()
