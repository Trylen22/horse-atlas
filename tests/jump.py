"""Side-on jump study. Run from site/ with the working tree on port 8440."""
import base64
import io
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

url = 'http://127.0.0.1:8440/'
width, height = 350, 255
labels = ['Collect', 'Hind push', 'Ascent', 'Bascule', 'Reach', 'Forefeet', 'Recovery']
sheet = Image.new('RGB', (width*len(labels)+40, 4*(height+42)+74), '#172b25')
draw = ImageDraw.Draw(sheet)


def label(x, y, text, size=21, color='#faf5df'):
    font = ImageFont.truetype('/usr/share/fonts/truetype/lato/Lato-Bold.ttf', size)
    draw.text((x, y), text, fill=color, font=font)


def study(browser):
    page = browser.new_page(viewport=dict(width=width*2, height=height*2))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Stop the display clock and step the live simulation at 120 Hz between captures.
    def instrument(route):
        response = route.fetch()
        body = response.text().replace('function frame(now) {', '''
          window.field = () => {
            const {x,z}=PLAYER.animal.state;
            updateGrass(x,z);
            updateField(camera,x,z,grassQ.density,sun.castShadow,PLAYER.animal.state.time,controls.target,true);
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
      const {state:s,legs,camera,renderer,scene}=horse;
      window.shot=async()=>{
        camera.position.set(s.x+.69,1.37,s.z+5);
        camera.lookAt(s.x+.15,1.37,s.z);
        camera.fov=36; camera.updateProjectionMatrix();
        field();
        // Require two identical GPU readbacks of the frozen pose.
        const frames=new Set();
        for(let i=0;i<10;i++) {
          await new Promise(requestAnimationFrame);
          renderer.render(scene,camera);
          const frame=renderer.domElement.toDataURL().split(',')[1];
          if(frames.has(frame)) return frame;
          frames.add(frame);
        }
        throw Error("Unstable render");
      };
      window.place=(x,z)=>{
        for(const L of legs) for(const p of [L.lock,L.gNow,L.p0]) {
          p.x+=x-s.x; p.z+=z-s.z;
        }
        s.x=x; s.z=z;
      };
      window.samples=[];
      window.step=()=>{
        tick();
        const f=s.flight;
        if(!f) return;
        const feet=legs.map(L=>{
          const bone=L.bones.at(-1);
          const pt=x=>bone.localToWorld(new THREE_.Vector3(x,-.08,0));
          const toe=pt(.078),heel=pt(-.05);
          const low=toe.y<heel.y?toe:heel;
          return [L.stance,low.y,low.x-s.x,low.x-L.lock.x-Math.cos(s.yaw)*(low===toe ? .066 : -.062)];
        });
        samples.push([f.t,f.air,s.x,horse.B.body.position.y,...feet]);
      };
    }""")
    for row,(gait,name) in enumerate([(3,'Canter'),(4,'Gallop'),(2,'Trot'),(0,'Stand')]):
        page.evaluate("""g=>{
          place(-26,-15);
          const s=horse.state;
          s.yaw=s.headF=s.bend=s.omegaF=0;
          horse.setGait(g,true,true);
          for(let i=0;i<360;i++) tick();
          place(12,-15);
          samples.length=0;
        }""",gait)
        page.keyboard.press('Space')
        times=page.evaluate("""()=>{
          const {air:a,support:d}=horse.state.flight;
          return [-d-.06,-.022,.21*a,.5*a,.83*a,a+.029,a+d+.046];
        }""")
        y=66+row*(height+42)
        label(20,y,name)
        for col,time in enumerate(times):
            data=page.evaluate("""t=>{
              while(horse.state.flight.t<t) step();
              return shot();
            }""",time)
            image=Image.open(io.BytesIO(base64.b64decode(data)))
            sheet.paste(image.resize((width-4,height),Image.Resampling.LANCZOS),(20+col*width,y+32))
        samples=page.evaluate('()=>{while(horse.state.flight) step();return samples}')
        check(samples,name)
        if gait>=3:
            beats=page.evaluate('''()=>{
              place(0,-15);
              const beats=[];
              for(let i=0;i<72;i++) {
                const old=horse.legs.map(l=>l.stance);
                tick();
                horse.legs.forEach((l,j)=>{if(l.front && l.stance && !old[j]) beats.push(j)});
              }
              return beats;
            }''')
            assert beats[:2]==[0,1], beats
        air=samples[0][1]
        distance=air*(samples[1][2]-samples[0][2])*120
        label(170,y+2,f'{air:.2f} s airborne    /    {distance:.2f} m horizontal travel',18,'#acc9b7')

    page.evaluate("()=>{place(6,-15); horse.setGait(1,true); for(let i=0;i<240;i++) tick(); samples.length=0}")
    page.keyboard.press('Space')
    check(page.evaluate('()=>{while(horse.state.flight) step();return samples}'),'Walk')

    # Ride each vertical without Space. Check the track, then measure each
    # sole as it crosses the plane of the top rail.
    for gait in (3,4,2):
        for x,z,angle in [(20,0,0),(-23,-10,0),(3,16,0),(20,0,35)]:
            samples=page.evaluate("""([g,x,z,angle])=>{
              const s=horse.state, h=angle*Math.PI/180;
              s.yaw=s.headF=h;
              place(x-19*Math.cos(h),z+19*Math.sin(h));
              horse.setGait(g,true,true);
              s.v=horse.PLAYER.animal.type.gaits[g].v;
              samples.length=0;
              for(let i=0;i<1200;i++) {
                step();
                if(Math.abs(s.yaw-h)>1e-6 || s.fieldCap<s.v)
                  throw Error("Deflected or braking at hurdle");
                if(samples.length && !s.flight) break;
              }
              return samples;
            }""",[gait,x,z,angle])
            check(samples,f'Automatic {gait} at {x},{z} / {angle}°')
            for i in range(4):
                near=[f[i][1] for t,a,pos,y,*f in samples if abs(pos+f[i][2]-x)<.09]
                assert near and min(near)>.92, (gait,i,near)

    # Space just before automatic takeoff used to shorten the stride at this angle.
    page.evaluate("""()=>{
      const s=horse.state;
      s.yaw=s.headF=35*Math.PI/180;
      place(20-4.2*Math.cos(s.yaw),4.2*Math.sin(s.yaw));
      horse.setGait(3,true,true);
      s.v=6;
    }""")
    page.keyboard.press('Space')
    assert page.evaluate("""()=>{
      const s=horse.state;
      if (!(s.flight?.speed>5.6)) return false;
      while(s.flight) tick();
      return s.x>20;
    }""")

    # Nobody driving (the opening run): steering assist turns him inside the fence.
    assert page.evaluate("""()=>{
      const s=horse.state;
      place(25,10);
      s.yaw=s.headF=0;
      horse.setGait(4,true,true);
      s.userGait=false;
      for(let i=0;i<600;i++) {
        tick();
        if(s.x>=52) return false;
      }
      return Math.abs(s.yaw)>1;
    }"""), 'Expected a turn inside the outer fence'
    # Ridden at it: no swerve, no braking. He meets the rail and stays inside.
    assert page.evaluate("""()=>{
      const s=horse.state;
      horse.setGait(0,true,true); s.v=0;
      for(let i=0;i<240;i++) tick();
      place(25,10);
      s.yaw=s.headF=0;
      horse.setGait(4,true,true);
      s.v=11;
      let hit=false;
      for(let i=0;i<1200;i++) {
        if(!s.crash && Math.abs(s.yaw)>1e-3) throw Error('swerved '+[i,s.yaw,s.x]);
        tick();
        if(s.x>=52) throw Error('out '+s.x);
        if(s.crash) hit=true;
        if(hit && !s.crash) break;
      }
      if(!hit || s.crash) throw Error('no crash '+[s.x,s.v,s.gait,!!s.crash]);
      return true;
    }"""), 'Expected the ridden gallop to crash into the outer fence'
    assert not errors,errors
    page.close()


def check(samples,name):
    assert samples
    air=samples[0][1]
    airborne=[r for r in samples if 0<r[0]<air]
    heights=[r[3] for r in airborne]
    for i in range(1,len(heights)-1):
        acceleration=(heights[i+1]-2*heights[i]+heights[i-1])*120**2
        assert abs(acceleration+9.81)<.001, acceleration
    for i in range(4):
        contacts=[r[4+i] for r in samples if r[4+i][0]]
        assert contacts and max(max(abs(c[1]),abs(c[3])) for c in contacts)<.005, (name,i,max(contacts,key=lambda c:abs(c[1])+abs(c[3])))
    assert all(not foot[0] for r in airborne for foot in r[4:])
    landing=[next(r[0] for r in samples if r[0]>=air and r[i+4][0]) for i in range(4)]
    assert landing==sorted(landing) and landing[3]-landing[2]<.03
    peak=max(r[4][1] for r in airborne)
    print(name,round(air,3),round(peak,3),flush=True)


label(20,10,'Horse Atlas   /   Jump mechanics',27)
for i,phase in enumerate(labels):
    label(20+i*width,46,phase,17,'#d9ba82')
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    study(chrome)
    chrome.close()
sheet.save('docs/world/jump-phases.png')
