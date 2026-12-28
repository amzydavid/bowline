"""Capture the current comparison UI and render a concise silent showcase.
Chrome + stdlib; run finish-showcase.py with optional PyAV for final H.264 output.
"""
import base64
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time
from urllib.request import urlopen
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
import server
spec=importlib.util.spec_from_file_location('legacy_recorder',ROOT/'scripts/record-walkthrough.py');legacy=importlib.util.module_from_spec(spec);spec.loader.exec_module(legacy);CDP=legacy.CDP

def record():
 with tempfile.TemporaryDirectory(prefix='bowline-showcase-') as folder:
  work=Path(folder);frames=[];manifest={'duration':15,'frames':frames,'liveUI':True};complete=threading.Event();errors=[]
  class Studio(server.Handler):
   def do_GET(self):
    route=self.route()
    if route=='/__showcase/manifest':return self.reply(200,manifest)
    if route.startswith('/__showcase/frames/'):
     name=route.rsplit('/',1)[-1]
     if not (name.startswith('f') and name.endswith('.jpg') and name[1:-4].isdigit()):return self.reply(404,{})
     data=(work/name).read_bytes();self.send_response(200);self.send_header('Content-Type','image/jpeg');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
    return super().do_GET()
   def do_POST(self):
    route=self.route()
    if not route.startswith('/__showcase/'):return super().do_POST()
    if not self.allowed_write():return self.reply(403,{})
    n=int(self.headers.get('Content-Length','0'))
    if not 0<n<40000000:return self.reply(413,{})
    data=self.rfile.read(n)
    if route=='/__showcase/error':errors.append(data.decode());complete.set();return self.reply(200,{})
    output={'/__showcase/poster':work/'poster.png','/__showcase/endcard':work/'endcard.png','/__showcase/rendered':work/('recording.mp4' if self.headers.get_content_type()=='video/mp4' else 'recording.webm')}.get(route)
    if not output:return self.reply(404,{})
    output.write_bytes(data);self.reply(200,{'ok':True})
    if route=='/__showcase/rendered':complete.set()
  http=server.create_server(8002,work/'isolated.sqlite3');http.RequestHandlerClass=Studio;threading.Thread(target=http.serve_forever,daemon=True).start()
  log=(work/'chrome.log').open('w');browser=subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless','--remote-debugging-port=0','--user-data-dir='+str(work/'profile'),'--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],stdout=log,stderr=log)
  try:
   for _ in range(100):
    try:
     port=int((work/'profile/DevToolsActivePort').read_text().splitlines()[0]);target=next(t for t in json.load(urlopen(f'http://127.0.0.1:{port}/json/list')) if t['type']=='page');break
    except Exception:time.sleep(.1)
   else:raise RuntimeError('Chrome did not start')
   c=CDP(target['webSocketDebuggerUrl']);c.call('Page.enable');c.call('Runtime.enable');c.call('Emulation.setDeviceMetricsOverride',{'width':1280,'height':800,'deviceScaleFactor':1,'mobile':False});c.call('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]});c.call('Page.navigate',{'url':'http://127.0.0.1:8002/'})
   c.wait("document.getElementById('points-a')?.textContent==='3/3 points' && document.getElementById('points-b')?.textContent==='3/3 points' && !document.getElementById('reset-samples').disabled")
   # Record only public samples, no stored reports or private uploads.
   c.js("document.getElementById('watch-demo').style.visibility='hidden';document.querySelector('footer').style.display='none';document.querySelector('.help').style.display='none';document.getElementById('hero-score').style.maxHeight='40px';document.querySelector('header').style.paddingBottom='12px';document.querySelector('main').style.paddingTop='18px';document.getElementById('video-a').currentTime=10;document.getElementById('video-b').currentTime=10")
   c.wait("[...document.querySelectorAll('.video-stage video')].every(v=>!v.seeking)")
   def capture(scene,seconds):
    started=time.monotonic()
    while time.monotonic()-started<seconds:
     stamp=time.monotonic();name=f'f{len(frames):05d}.jpg';raw=c.call('Page.captureScreenshot',{'format':'jpeg','quality':86,'captureBeyondViewport':False})['data'];(work/name).write_bytes(base64.b64decode(raw));frames.append({'scene':scene,'file':name});time.sleep(max(0,.1-(time.monotonic()-stamp)))
    print('Captured',scene,flush=True)
   c.js("document.getElementById('play').click()");c.wait("!document.getElementById('video-a').paused");capture('compare',.001)
   capture('motion',.001)
   c.js("document.getElementById('speed').value='0.5';document.getElementById('speed').dispatchEvent(new Event('change'))");capture('slow',.001)
   c.js("document.getElementById('speed').value='1';document.getElementById('speed').dispatchEvent(new Event('change'))");capture('full',.001)
   c.js("document.getElementById('play').click()")
   print('Rendering 15-second showcase from',len(frames),'real UI frames',flush=True)
   c.call('Page.navigate',{'url':'http://127.0.0.1:8002/scripts/showcase-encoder.html'})
   if not complete.wait(150):raise RuntimeError('Renderer timed out')
   if errors:raise RuntimeError(str(errors))
   quality=c.js('window.showcaseComplete')
   if not quality or not quality.get('liveUI') or not all(n>30 for n in quality.get('liveVideoFrameCounts',[])):raise RuntimeError('Live footage did not advance enough during render')
   export=Path(tempfile.gettempdir())/'bowline-showcase-render';export.mkdir(exist_ok=True)
   for name in ['poster.png','endcard.png','recording.mp4','recording.webm']:
    if (work/name).exists():(export/name).write_bytes((work/name).read_bytes())
   metadata={'duration':15,'scenes':[{'start':0,'end':1.1,'title':'See what changed.'},{'start':1.1,'end':4,'title':'Two clips.'},{'start':4,'end':7,'title':'See the movement.'},{'start':7,'end':10,'title':'Slow it down.'},{'start':10,'end':12.5,'title':'Compare.'},{'start':12.5,'end':15,'title':'Bowline.'}],'captureFrames':len(frames),'render':quality,'note':'Actual current comparison UI, actual MediaPipe predictions on authorized silent samples; edited timing, crops and overlays. Not technique grading.','samples':['Katy Adelson — Swallowtail Jig (CC BY 3.0)','St Cecilia’s Hall; performer Luisa Brown — Stroh violin (CC BY 3.0)']}
   (ROOT/'media/bowline-quickstart-manifest.json').write_text(json.dumps(metadata,indent=2)+'\n');print('Saved raw movie to',export,flush=True)
  finally:
   browser.terminate()
   try:browser.wait(timeout=8)
   except subprocess.TimeoutExpired:browser.kill();browser.wait()
   http.shutdown();http.server_close();log.close()
if __name__=='__main__':record()
