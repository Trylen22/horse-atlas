"""Bad wifi: python3 tests/wifi.py [code]. A server of its own cuts the dog's file off a third of the way in, then goes silent
on it, then answers properly. He turns up all the same, and nothing already sent is sent again.
code: a piece of the game itself never comes, the first time. The page notices and starts again (about 40 s)."""
import os,sys,threading,time
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
asked=[];stuck=[];code='code' in sys.argv
class Bad(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a):pass
    def do_GET(self):
        if code and 'landmarks.js' in self.path and not stuck:stuck.append(1);time.sleep(75);return
        if code or 'labrador.glb' not in self.path:return super().do_GET()
        d=open('assets/dog/labrador.glb','rb').read();r=self.headers.get('Range');at=int(r[6:].split('-')[0]) if r else 0;asked.append(at);n=len(asked)
        self.send_response(206 if r else 200);self.send_header('Content-Length',str(len(d)-at));self.send_header('Content-Type','model/gltf-binary')
        if r:self.send_header('Content-Range',f'bytes {at}-{len(d)-1}/{len(d)}')
        self.end_headers();third=len(d)//3
        try:
            if n==1:self.wfile.write(d[:third]);self.wfile.flush();time.sleep(1.5);self.connection.shutdown(1);self.close_connection=True
            elif n==2:self.wfile.write(d[at:at+third]);self.wfile.flush();time.sleep(40)
            else:self.wfile.write(d[at:])
        except OSError:pass
s=ThreadingHTTPServer(('127.0.0.1',0),Bad);s.daemon_threads=True;threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=gl','--enable-gpu','--mute-audio']);p=b.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)[:300]))
    t=time.time();p.goto(f'http://127.0.0.1:{s.server_port}/index.html',wait_until='commit');
    if code:
        for _ in range(80):
            p.wait_for_timeout(1000)
            try:
                if p.evaluate("!!(window.dog&&dog.ready)"):break
            except Exception:pass                               # it is just starting again
        else:raise AssertionError('never loaded')
        print('loaded after %.0f s'%(time.time()-t));assert stuck and time.time()-t>28;assert not err,err;assert p.evaluate("!sessionStorage.loadStalls");print('wifi code ok');b.close();sys.exit()
    p.wait_for_function("window.dog&&dog.ready",timeout=60000)
    print('he came after %.0f s, asked for from'%(time.time()-t),asked);assert len(asked)==3 and 0<asked[1]<asked[2],asked;assert not err,err;print('wifi ok');b.close()
