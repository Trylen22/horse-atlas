"""Works out how a stable horse's mane and tail hang at rest and writes hang.js.
Run it again if the guides in fireship.js or the body in fireship-body.js change:  python3 tools/hang.py [port]"""
import sys,base64,pathlib
from playwright.sync_api import sync_playwright
port=sys.argv[1] if len(sys.argv)>1 else '8460';out=pathlib.Path(__file__).parent.parent/'hang.js'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);g=b.new_page(viewport=dict(width=900,height=600))
    g.goto(f'http://127.0.0.1:{port}/index.html',wait_until='domcontentloaded');g.wait_for_function("window.stall&&window.dog?.ready&&Number.isFinite(window.introDone)",timeout=60000)
    g.evaluate("()=>{document.getElementById('begin')?.remove();placeHorse(-8,-31,1.57);stall.enter()}");g.wait_for_function("stall.open&&!stall.going",timeout=60000)
    d=g.evaluate("()=>{const p=stall.room.pool[0];p.hair.reset(true);const a=p.hair.hang();return btoa(String.fromCharCode(...new Uint8Array(a.buffer)))}");b.close()
out.write_text("// How a stable horse's mane and tail hang at rest, each guide hair against his own body, in tenths of a millimetre. Made by tools/hang.py.\n"
  f"export const HANG=new Int16Array(Uint8Array.from(atob('{d}'),c=>c.charCodeAt(0)).buffer);\n")
print(len(base64.b64decode(d))//6,'points',out.stat().st_size,'bytes')
