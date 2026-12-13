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
        for(let i=0;i<5;i++){await new Promise(requestAnimationFrame);renderer.render(scene,camera);}
        return renderer.domElement.toDataURL().split(',')[1];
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
    for case in [[44,8,0,4],[46,8,.785,4],[-8,-19,1.5708,3],[48,10,0,4],[48,32,-.785,4],[18,0,0,3],[12,0,0,4],[15,0,0,3],[16,0,0,2]]:
        page.evaluate('place',case)
        if case[1] or case[0]==18: page.keyboard.press('Space')
        print(case,page.evaluate("""()=>{
          const {state:s,B,PLAYER:{animal:A}}=horse;
          let low=100,high=0,air=0,max=0,wall=0,fall=false,vel=0,rot=0;
          const prev=new THREE_.Vector3(),p=prev.clone(),q=new THREE_.Quaternion();
          for(let i=0;i<820;i++) {
            tick();
            if(s.flight)air++;
            if(!s.crash){if(fall)break;continue}
            const t=s.crash.time;
            B.body.getWorldPosition(p);
            if(fall){
              const v=p.distanceTo(prev)*120;
              if(v>vel){vel=v;max=t}
              rot=Math.max(rot,q.angleTo(B.body.getWorldQuaternion(new THREE_.Quaternion())));
            }
            prev.copy(p); B.body.getWorldQuaternion(q);fall=true;
            for(const n of A.boneList){
              n.getWorldPosition(p);
              if (p.y<low){low=p.y;window.lp=[n.name,t]}high=Math.max(high,p.y);
              if (p.y<1.42) wall=Math.max(wall,Math.abs(p.x)-52,Math.abs(p.z)-36);
            }
          }
          return [window.lp,air,fall,+s.x.toFixed(1),+s.z.toFixed(1),...([low,high,wall,vel,max,rot].map(x=>+x.toFixed(3)))];
        }"""))
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    study(chrome)
    chrome.close()
