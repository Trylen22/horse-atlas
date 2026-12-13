from playwright.sync_api import sync_playwright

url='http://127.0.0.1:8443/'
def live(browser, phone):
    page=browser.new_page(viewport=dict(width=390,height=844) if phone else
                          dict(width=1600,height=960),is_mobile=phone,
                          has_touch=phone,device_scale_factor=2 if phone else 1)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.goto(url)
    page.wait_for_function('Number.isFinite(window.introDone)')
    page.wait_for_selector('#loader',state='hidden')
    print(page.evaluate("""()=>{
      const gl=horse.renderer.getContext();
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }"""))
    page.wait_for_timeout(1000)
    page.evaluate("""()=>{
      const {state:s,legs}=horse;
      for(const L of legs) for(const p of [L.lock,L.p0,L.gNow]) {
        p.x+=44-s.x; p.z+=8-s.z;
      }
      s.x=44; s.z=8; s.v=11; horse.setGait(4,true,true);
      window.frames=[];
      function sample(now) {
        if (s.crash) frames.push(now);
        else if (frames.length) return;
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }""")
    page.keyboard.press('Space')
    page.wait_for_function('frames.length>0',timeout=5000)
    page.wait_for_function('!horse.state.crash')
    print(page.viewport_size,page.evaluate("""()=>{
      const s=horse.state;
      return [1000*(frames.length-1)/(frames.at(-1)-frames[0]),horse.renderer.getPixelRatio(),
        s.x,s.z,s.gait,s.v,s.yaw,horse.B.body.position.y];
    }"""),errors)
    page.click('[data-g="1"]')
    page.wait_for_function('horse.state.v>.5')
    page.close()
    assert not errors,errors

with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu'])
    live(chrome,False)
    live(chrome,True)
    chrome.close()
