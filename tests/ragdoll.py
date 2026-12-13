"""Side-on jump study. Run from site/ with the working tree on port 8443."""
import base64
import io
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

url = 'http://127.0.0.1:8443/'
width, height = 350, 255
def study(browser):
    page = browser.new_page(viewport=dict(width=800, height=510))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Stop the display clock and step the live simulation at 120 Hz between captures.
    def instrument(route):
        response = route.fetch()
        body = response.text().replace('function frame(now) {', '''
          window.field = () => {
            const {x,z}=PLAYER.animal.state;
            updateGrass(x,z);
            updateField(camera,x,z,grassQ.density,sun.castShadow);
            sun.target.position.set(x,.9,z);
            sun.position.copy(sun.target.position).addScaledVector(sunDir,43.6);
          };
          window.tick = () => updateAnimal(PLAYER.animal,1/120);
          function frame(now) { if (window.manual) return;
        ''')
        route.fulfill(response=response, body=body)

    page.route(url, instrument)
    page.goto(url)
    page.wait_for_selector('#loader', state='hidden')
    gpu = page.evaluate("""() => {
        window.manual=true;
        const gl = horse.renderer.getContext();
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    print(gpu, flush=True)
    assert 'NVIDIA' in gpu
    page.evaluate("""()=>{
      const {state:s,legs,camera,renderer,scene,B}=horse;
      window.shot=async()=>{
        camera.position.set(s.x-1.6,2.1,s.z+5.8);
        camera.lookAt(s.x+.25,1.14,s.z);
        camera.fov=32; camera.updateProjectionMatrix();
        field();
        const seen=new Set();
        for(let i=0;i<16;i++){
          await new Promise(requestAnimationFrame);
          renderer.render(scene,camera);
          const frame=renderer.domElement.toDataURL().split(',')[1];
          if(seen.has(frame)) return frame;
          seen.add(frame);
        }
        throw Error('Unstable GPU readback');
      };
      window.place=([x,z,yaw,g])=>{
        for(const L of legs) for(const p of [L.lock,L.gNow,L.p0]) {
          p.set(x+L.home.x*Math.cos(yaw)+L.home.z*Math.sin(yaw),0,
                z-L.home.x*Math.sin(yaw)+L.home.z*Math.cos(yaw));
        }
        s.x=x; s.z=z; s.yaw=s.headF=yaw; s.bend=s.omegaF=0;
        horse.setGait(g,true,true);
        s.v=horse.PLAYER.animal.type.gaits[g].v;
      };
      window.advance=n=>{
        for(let i=0;i<n;i++) tick();
        return [s.x,s.z,s.yaw,s.v,s.flight?.t,s.crash?.time,B.body.position.y,
          B.body.rotation.x,B.body.rotation.z].map(v=>v?.toFixed(2));
      };
    }""")
    page.evaluate("place([44,8,0,4])")
    page.keyboard.press('Space')
    print(page.evaluate("advance(1)"))
    print(page.evaluate("()=>{for(let i=0;i<150&&!horse.state.crash;i++)tick();return advance(0)}"))
    sheet=Image.new('RGB',(1200,1020))
    for i,time in enumerate([0,.14,.32,.5,.76,1.65,2.1,2.4,2.7,3.3,4.2,5.1]):
        print(time,page.evaluate("t=>{while(horse.state.crash?.time<t) tick(); return advance(0)}",time))
        data=page.evaluate('shot()')
        sheet.paste(Image.open(io.BytesIO(base64.b64decode(data))).resize((400,255)),(i%3*400,i//3*255))
    sheet.save('check.jpg',quality=91)
    for case in [[46,8,.785,4],[-8,-19,1.5708,3],[12,0,0,4],[15,0,0,3],[16,0,0,2]]:
        page.evaluate('place',case)
        if case[1]: page.keyboard.press('Space')
        print(case,page.evaluate("()=>{let a=[];for(let i=0;i<12;i++)a.push(advance(25)); return a}"))
        page.evaluate("()=>{while(horse.state.crash)tick()}")
    print(errors)

with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    study(chrome)
    chrome.close()
