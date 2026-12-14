"""Run with Chrome and the farm served on 8445. Pass --sheet to refresh the study."""
import base64
import io
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8445/'
OUT = Path('docs/world/ragdoll')


def load(browser, manual=False):
    page = browser.new_page(viewport=dict(width=800, height=510) if manual else
                            dict(width=1600, height=960))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    def instrument(route):
        response = route.fetch()
        body = response.text().replace('function frame(now) {', '''
          window.field = () => {
            const {x,z}=PLAYER.animal.state;
            ground.update(x,z);
            updateLandscape(camera,grassQ.density);
            grassU.uCenter.value.set(x,z);
            updateGrass(x,z);
            updateField(camera,x,z,grassQ.density,sun.castShadow,PLAYER.animal.state.time,controls.target,true);
            sun.target.position.set(x,.9,z);
            sun.position.copy(sun.target.position).addScaledVector(sunDir,40+daylight.reach);
          };
          window.boxes=obstacles;
          window.tick = (hz=120) => updateAnimal(PLAYER.animal,1/hz);
          function frame(now) { if (window.manual) return;
        ''')
        route.fulfill(response=response, body=body)

    # The gentle collisions (Wrecks: off); tests/vetbill.py covers the wrecks.
    page.add_init_script("localStorage.setItem('horseAtlasWrecks','off')")
    if manual:
        page.route(URL, instrument)
    page.goto(URL)
    page.wait_for_function('Number.isFinite(window.introDone)')
    page.wait_for_selector('#loader', state='hidden')
    gpu = page.evaluate("""manual => {
        window.manual=manual;
        const gl=horse.renderer.getContext();
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }""", manual)
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu
    page.evaluate("""()=>{
      const {state:s,legs,camera,renderer,scene,B}=horse;
      window.place=([x,z,yaw,g])=>{
        if(s.crash || s.flight) throw Error('Previous motion unfinished');
        for(const L of legs) for(const p of [L.lock,L.gNow,L.p0]) {
          p.set(x+L.home.x*Math.cos(yaw)+L.home.z*Math.sin(yaw),0,
                z-L.home.x*Math.sin(yaw)+L.home.z*Math.cos(yaw));
        }
        s.fieldCap=Infinity; s.x=x; s.z=z; s.yaw=s.headF=yaw; s.bend=s.omegaF=0;
        horse.setGait(g,true,true);
        s.v=horse.PLAYER.animal.type.gaits[g].v;
      };
      window.shot=async([x,z,dx,dy,dz,h])=>{
        camera.position.set(x+dx,dy,z+dz);
        camera.lookAt(x,h,z);
        camera.fov=32; camera.updateProjectionMatrix();
        field();
        // Reject incomplete readbacks (solid black material patches
        // in daylight) before encoding the frozen pose.
        const gl=renderer.getContext(), w=gl.drawingBufferWidth, hgt=gl.drawingBufferHeight;
        const rgba=new Uint8Array(w*hgt*4);
        for(let i=0;i<50;i++){
          await new Promise(requestAnimationFrame);
          renderer.render(scene,camera);
          gl.readPixels(0,0,w,hgt,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
          let black=0;
          for(let k=0;k<rgba.length;k+=4) if(!(rgba[k]|rgba[k+1]|rgba[k+2])) black++;
          if(black<100) return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
        }
        throw Error('Incomplete GPU readback');
      };
      const p=new THREE_.Vector3();
      window.checkPose=()=>{
        for(const b of horse.PLAYER.animal.boneList) {
          b.getWorldPosition(p);
          if(!Number.isFinite(p.x+p.y+p.z) || p.y<-.01) throw Error('Bad pose '+b.name+' '+p.toArray());
          for(const box of boxes){
            if(box[5]?.down!=null || p.y>box[4]) continue;
            if(p.x>box[0] && p.x<box[1] && p.z>box[2] && p.z<box[3])
              throw Error('Penetration '+b.name+' '+p.toArray()+' '+box);
          }
        }
      };
    }""")
    return page, errors


def clean_jumps(page):
    count = page.evaluate("""()=>{
      const {state:s}=horse;
      let count=0;
      for(const box of boxes) {
        const j=box[5];
        if(!j) continue;
        for(const hz of [20,30,60,120]) for(const yaw of [0,Math.PI,.28]) {
          place([j.x-10*Math.cos(yaw),j.z+10*Math.sin(yaw),yaw,3]);
          let air=false;
          for(let i=0;i<4*hz;i++){
            tick(hz);
            if(s.crash || j.down!=null || s.gait!==3) throw Error('False hit '+[j.x,hz,yaw,s.x,s.crash?.part]);
            if(s.flight?.u>.4) air=true;
            if(air && !s.flight) break;
          }
          if(!air || s.flight || (s.x-j.x)*Math.cos(yaw)<1 || s.v<5) throw Error('No clean landing');
          count++;
        }
      }
      return count;
    }""")
    assert count == 36
    print(count, 'clean canter jumps', flush=True)


def impact(page, start, fall=False, jump=True):
    page.evaluate('place', start)
    if jump:
        page.keyboard.press('Space')
    result = page.evaluate("""()=>{
      const {state:s}=horse;
      for(let i=0;i<180 && !s.crash;i++) tick();
      checkPose();
      const d=s.crash;
      return d && [d.fall,d.part,d.hind,!!d.hit[5],d.land];
    }""")
    assert result and result[0] == fall, (start, result)
    print(start, result, flush=True)
    return result


def advance(page, time):
    return page.evaluate("""t=>{
      const {state:s,B}=horse;
      for(let i=0;i<750 && s.crash && s.crash.time<t;i++) { tick(); checkPose(); }
      return [B.body.position.y,B.body.rotation.x,B.body.rotation.z];
    }""", time)


def finish(page):
    y, roll, pitch = advance(page, 6)
    assert 1.22 < y < 1.34 and abs(roll)+abs(pitch) < .06, (y, roll, pitch)
    ready = page.evaluate("""()=>{
      const s=horse.state;
      if(s.crash || s.flight || s.gait || s.v) return false;
      place([0,0,0,0]);
      for(let i=0;i<100;i++) tick(30);
      return boxes.every(box=>box[5]?.down==null);
    }""")


def study(browser):
    page, errors = load(browser, True)
    page.evaluate('daylight.playing=false; daylight.set(.39)')
    clean_jumps(page)
    sheet = Image.new('RGB', (1650, 1282), '#172b25')
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype('/usr/share/fonts/truetype/lato/Lato-Bold.ttf', 22)
    small = ImageFont.truetype('/usr/share/fonts/truetype/lato/Lato-Regular.ttf', 18)

    def row(i, title, times, view):
        y = 15 + i*316
        draw.text((18, y), title, font=font, fill='#faf5df')
        for k, t in enumerate(times):
            pose = advance(page, t)
            if '--sheet' in sys.argv:
                data = page.evaluate('shot', view)
                frame = Image.open(io.BytesIO(base64.b64decode(data)))
                x = 16+405*k
                sheet.paste(frame.resize((400, 255), Image.Resampling.LANCZOS), (x, y+35))
                draw.text((x+399, y+4), f'{t:.2f} s', font=small, fill='#bad6b5', anchor='ra')
            yield pose

    # Take off early enough for the trailing hoof to meet the top pole.
    hit = impact(page, [14.8, 0, 0, 3])
    assert hit[2] and hit[3]
    poses = list(row(0, 'Hind hoof catch', [0, .18, .43, .95], [22.02, 0, 1.3, 1.85, 6.3, 1.1]))
    assert poses[1][2] < -.13
    finish(page)

    hit = impact(page, [16.6, .85, 0, 3])
    assert not hit[2] and hit[3]
    list(row(1, 'Late takeoff', [0, .23, .41, .86], [19.65, .85, -2.55, 2.2, 5.85, 1.1]))
    assert page.evaluate("""()=>horse.state.crash.hit[5].poles.every(p=>
      p.a<.07 && p.b<.07 && p.dx>.4)""")
    finish(page)

    impact(page, [44, 8, 0, 4], fall=True)
    view = [49.98, 8, -.95, 2.05, 6.1, 1.15]
    poses = list(row(2, 'Gallop into the fence', [0, .36, .63, 1.55], view))
    assert poses[-1][0] < .55 and abs(poses[-1][1]) > 1.1
    poses = list(row(3, 'Back to standing', [2.45, 3.2, 3.64, 4.35], view))
    assert poses[2][2] > .25 and poses[-1][0] > 1.2
    finish(page)

    for start in [[-8, -19, math.pi/2, 3], [48, 32, -math.pi/4, 4], [49, 10, 0, 3]]:
        impact(page, start)
        finish(page)
    # Outside the automatic jump line the standards must hold at every gait.
    for gait in range(2, 5):
        hit = impact(page, [17, 2.22, 0, gait], fall=gait == 4, jump=False)
        assert not hit[3]
        finish(page)
    # Walked into: he stops against the standard. No stumble, no pole down.
    assert page.evaluate("""()=>{
      const s=horse.state;
      place([17,2.22,0,1]);
      for(let i=0;i<600 && s.gait;i++) { tick(); checkPose(); }
      return !s.crash && !s.gait && !s.v && s.x<20 && boxes.every(b=>b[5]?.down==null);
    }"""), 'Expected a walking bump'
    print('walk bump at the standard', flush=True)
    page.evaluate('()=>{for(let i=0;i<240;i++) tick(); place([0,0,0,0]); for(let i=0;i<100;i++) tick(30)}')
    assert not errors, errors
    if '--sheet' in sys.argv:
        OUT.mkdir(parents=True, exist_ok=True)
        sheet.save(OUT/'contacts.jpg', quality=94)
    page.close()


def live(browser):
    page, errors = load(browser)
    page.wait_for_timeout(1000)
    page.evaluate("""()=>{
      place([44,8,0,4]);
      window.timings=[];
      function sample(now) {
        if(horse.state.crash) timings.push(now);
        else if(timings.length) return;
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }""")
    page.keyboard.press('Space')
    page.wait_for_function('timings.length>0', timeout=5000)
    page.wait_for_function('!horse.state.crash')
    fps = page.evaluate('1000*(timings.length-1)/(timings.at(-1)-timings[0])')
    print(f'{fps:.1f} fps during fall and get-up at 1600 × 960', flush=True)
    page.click('[data-g="1"]')
    page.wait_for_function('horse.state.v>.5')
    page.click('#examine')
    page.wait_for_function("document.querySelector('#atlas')?.open && !document.querySelector('#atlas main').inert")
    page.click('#return')
    page.wait_for_function("!document.querySelector('#atlas').open")
    print('Examine and return passed', flush=True)
    page.click('#menuToggle')
    with page.expect_navigation():
        page.click('[data-map="roam"]')
    page.wait_for_selector('#loader', state='hidden')
    page.wait_for_function('Number.isFinite(window.introDone)')
    page.evaluate("""()=>{
      daylight.playing=false;
      daylight.set(.92);
      const {state:s,legs}=horse;
      for(const L of legs) for(const p of [L.lock,L.gNow,L.p0]) p.x+=50-s.x;
      s.x=50;
      horse.setGait(3,true,true);
    }""")
    page.wait_for_function("horse.state.x>53", timeout=7500)
    assert page.evaluate("!horse.state.crash && document.querySelector('#view').classList.contains('night')")
    print('Open pasture at night passed', flush=True)
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--use-angle=gl', '--enable-gpu'])
    study(chrome)
    live(chrome)
    chrome.close()
