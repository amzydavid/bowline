"""Record Bowline's real local UI and render a silent 40-second captioned tour.
Optional asset-production tool; standard-library Python + installed Chrome only.
Uses an isolated browser profile/database. It never records personal saved data.
"""
import base64
import hashlib
import json
import os
from pathlib import Path
import socket
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import urlsplit
from urllib.request import urlopen

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server as bowline
SCENES=[
 {'id':'upload','seconds':4,'title':'Choose your clip','caption':'Click Choose a video and select a local MP4 or WebM. Your video stays in the browser.'},
 {'id':'play','seconds':4,'title':'Play, pause, and scrub','caption':'Use the timeline to find a clear passage. Keep your shoulder, elbow, and wrist visible.'},
 {'id':'context','seconds':4,'title':'Tell Bowline what you intended','caption':'Choose your intended string and exercise. The string is your selection, not something the AI recognizes.'},
 {'id':'analyze','seconds':5,'title':'Analyze five seconds','caption':'Bowline samples the passage and adds arm tracking. Analysis is sped up here; uncertain points are withheld.'},
 {'id':'feedback','seconds':6,'title':'Understand the feedback','caption':'Movement facts describe the video. Review means inspect the evidence. Not assessed means no reliable judgment.'},
 {'id':'evidence','seconds':4,'title':'Go straight to the evidence','caption':'Click a timestamp to revisit its original frame. Movement measurements are not an overall technique pass.'},
 {'id':'save','seconds':5,'title':'Save, reopen, or export','caption':'Save a report to your local database, reopen it from history, or export JSON for a backup. Video is not stored.'},
 {'id':'reference','seconds':5,'title':'Compare only with a suitable reference','caption':'An optional teacher-supplied range checks elbow angle only. No suitable range means no reference grade.'},
 {'id':'advanced','seconds':3,'title':'Use manual review when you need it','caption':'Advanced tools let you mark bow and string positions for review. Automatic arm analysis needs no manual dots.'},
]

class CDP:
 def __init__(self,url):
  u=urlsplit(url);self.sock=socket.create_connection((u.hostname,u.port));self.sock.settimeout(120);self.id=0
  key=base64.b64encode(os.urandom(16)).decode();self.sock.sendall((f'GET {u.path} HTTP/1.1\r\nHost: {u.hostname}:{u.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode());header=b''
  while not header.endswith(b'\r\n\r\n'):header+=self.sock.recv(1)
  if header.split(b' ',2)[1]!=b'101':raise RuntimeError(header.decode())
  expected=base64.b64encode(hashlib.sha1((key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest())
  if expected not in header:raise RuntimeError('Invalid browser websocket handshake')
 def read(self,n):
  data=b''
  while len(data)<n:
   part=self.sock.recv(n-len(data))
   if not part:raise RuntimeError('Browser closed the connection')
   data+=part
  return data
 def send(self,data,opcode=1):
  raw=data.encode() if isinstance(data,str) else data;mask=os.urandom(4);size=len(raw)
  header=bytes([128|opcode,128|size]) if size<126 else bytes([128|opcode,128|126])+struct.pack('!H',size) if size<65536 else bytes([128|opcode,128|127])+struct.pack('!Q',size)
  self.sock.sendall(header+mask+bytes(value^mask[i%4] for i,value in enumerate(raw)))
 def message(self):
  data=b''
  while True:
   a,b=self.read(2);size=b&127
   if size==126:size=struct.unpack('!H',self.read(2))[0]
   elif size==127:size=struct.unpack('!Q',self.read(8))[0]
   mask=self.read(4) if b&128 else None;part=self.read(size)
   if mask:part=bytes(value^mask[i%4] for i,value in enumerate(part))
   if a&15==8:raise RuntimeError('Browser websocket closed')
   if a&15==9:self.send(part,10);continue
   if a&15 in (0,1):data+=part
   if a&128 and data:return json.loads(data)
 def call(self,method,params=None):
  self.id+=1;identity=self.id;self.send(json.dumps({'id':identity,'method':method,'params':params or {}}))
  while True:
   result=self.message()
   if result.get('id')==identity:
    if 'error' in result:raise RuntimeError(result['error'])
    return result.get('result',{})
 def js(self,code):
  result=self.call('Runtime.evaluate',{'expression':code,'returnByValue':True,'awaitPromise':True})
  if 'exceptionDetails' in result:raise RuntimeError(result['exceptionDetails'])
  return result.get('result',{}).get('value')
 def wait(self,condition,limit=120):
  start=time.monotonic()
  while not self.js(condition):
   if time.monotonic()-start>limit:raise RuntimeError('Timed out: '+condition)
   time.sleep(.15)

def record():
 with tempfile.TemporaryDirectory(prefix='bowline-film-') as directory:
  work=Path(directory);frames=[];complete=threading.Event();render_errors=[];render_only='--render-only' in sys.argv;cache=Path(tempfile.gettempdir())/'bowline-walkthrough-frames';manifest={'duration':40,'scenes':SCENES,'frames':frames}
  if render_only:
   manifest=json.loads((cache/'manifest.json').read_text());frames=manifest['frames']
   for frame in frames:shutil.copy2(cache/frame['file'],work/frame['file'])
  class Studio(bowline.Handler):
   def do_GET(self):
    route=self.route()
    if route=='/__studio/manifest':return self.reply(200,manifest)
    if route.startswith('/__studio/frames/'):
     name=route.rsplit('/',1)[-1]
     if not (name.startswith('f') and name.endswith('.jpg') and name[1:-4].isdigit()):return self.reply(404,{'error':'Unknown frame'})
     raw=(work/name).read_bytes();self.send_response(200);self.send_header('Content-Type','image/jpeg');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw);return
    return super().do_GET()
   def do_POST(self):
    route=self.route()
    if route=='/__studio/error':
     render_errors.append(self.rfile.read(int(self.headers['Content-Length'])).decode());self.reply(200,{'ok':True});complete.set();return
    outputs={'/__studio/rendered':ROOT/'media'/'bowline-quickstart.webm','/__studio/poster':ROOT/'media'/'bowline-quickstart.png'}
    if route not in outputs:return super().do_POST()
    if not self.allowed_write():return self.reply(403,{'error':'Local origin only'})
    size=int(self.headers.get('Content-Length','0'))
    if not 0<size<30000000:return self.reply(413,{'error':'Asset too large'})
    outputs[route].write_bytes(self.rfile.read(size));self.reply(200,{'ok':True})
    if route=='/__studio/rendered':complete.set()
  http=bowline.create_server(8002,work/'recording.sqlite3');http.RequestHandlerClass=Studio;threading.Thread(target=http.serve_forever,daemon=True).start()
  log=(work/'chrome.log').open('w');chrome=subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+str(work/'profile'),'--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],stdout=log,stderr=log)
  try:
   target=None
   for _ in range(100):
    try:
     browser_port=int((work/'profile'/'DevToolsActivePort').read_text().splitlines()[0]);target=next(t for t in json.load(urlopen(f'http://127.0.0.1:{browser_port}/json/list')) if t['type']=='page');break
    except Exception:time.sleep(.1)
   if not target:raise RuntimeError('Could not start Chrome recording session')
   c=CDP(target['webSocketDebuggerUrl']);c.call('Page.enable');c.call('Runtime.enable');c.call('Emulation.setDeviceMetricsOverride',{'width':1280,'height':800,'deviceScaleFactor':1,'mobile':False});c.call('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]});c.call('Page.navigate',{'url':'http://127.0.0.1:8002/'})
   if not render_only:
    c.wait("document.querySelectorAll('.score-flow svg').length===2 && document.getElementById('storage-status').textContent.includes('connected')")
    c.wait("[...document.querySelectorAll('[data-inline-status]')].every(e=>e.textContent.includes('Live tracking'))")
    c.js("document.querySelector('.quickstart-tour')?.remove();document.querySelectorAll('[data-inline-demo] video').forEach(v=>v.pause());let cursor=document.createElement('div');cursor.id='film-cursor';cursor.style.cssText='position:fixed;width:22px;height:22px;border:3px solid #82dfff;border-radius:50%;z-index:99999;pointer-events:none;left:0;top:0;box-shadow:0 0 0 5px #82dfff22;transform:translate(-80px,-80px)';document.body.append(cursor)")
    def focus(selector):c.js(f"document.querySelector({json.dumps(selector)}).scrollIntoView({{block:'center',behavior:'instant'}})");time.sleep(.15)
    def pointer(selector,click=False):
     location=c.js(f"(()=>{{const r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;document.getElementById('film-cursor').style.transform=`translate(${{x-11}}px,${{y-11}}px)`;return {{x,y}};}})()")
     c.call('Input.dispatchMouseEvent',{'type':'mouseMoved',**location})
     if click:
      for kind in ('mousePressed','mouseReleased'):c.call('Input.dispatchMouseEvent',{'type':kind,'button':'left','clickCount':1,**location})
    def capture(scene,seconds=None,until=None):
     start=time.monotonic();seconds=seconds or 0
     while True:
      stamp=time.monotonic();name=f'f{len(frames):05d}.jpg';image=c.call('Page.captureScreenshot',{'format':'jpeg','quality':83,'captureBeyondViewport':False})['data'];(work/name).write_bytes(base64.b64decode(image));frames.append({'scene':scene,'file':name})
      if until and c.js(until):break
      if not until and time.monotonic()-start>=seconds:break
      if time.monotonic()-start>120:raise RuntimeError('Recording timed out: '+scene)
      time.sleep(max(0,.16-(time.monotonic()-stamp)))
    focus('.workspace');pointer('label[for=upload]');capture('upload',1.2)
    doc=c.call('DOM.getDocument');node=c.call('DOM.querySelector',{'nodeId':doc['root']['nodeId'],'selector':'#upload'})['nodeId'];c.call('DOM.setFileInputFiles',{'nodeId':node,'files':[str(ROOT/'media'/'jig-performance.mp4')]});c.wait("document.getElementById('video').readyState>=2");focus('#video');capture('upload',2)
    c.js("document.getElementById('video').muted=true;document.getElementById('video').play()");capture('play',2)
    c.js("document.getElementById('video').pause();document.getElementById('video').currentTime=10");c.wait("!document.getElementById('video').seeking");focus('#seek');pointer('#seek');capture('play',1.5)
    focus('#analysis-context');c.js("let form=document.getElementById('analysis-context');form.elements.namedItem('string').value='D';form.elements.namedItem('exercise').value='other';form.dispatchEvent(new Event('change'))");pointer('#analysis-context select[name=string]');capture('context',3)
    focus('#analyze-passage');pointer('#analyze-passage',True);capture('analyze',until="!document.getElementById('analysis-report').hidden || document.getElementById('analysis-status').textContent.includes('could not complete')")
    c.wait("!document.getElementById('analysis-report').hidden");focus('#reference-assessment');capture('feedback',2)
    focus('#technique-checks article:nth-child(2)');capture('feedback',2)
    focus('#technique-checks article:last-child');capture('feedback',1)
    focus('#technique-checks button');pointer('#technique-checks button',True);c.wait("!document.getElementById('video').seeking");focus('#video');capture('evidence',3)
    focus('#save-analysis');pointer('#save-analysis',True);c.wait("document.getElementById('storage-status').textContent.includes('Analysis saved locally')");capture('save',1.5)
    pointer('#analysis-history button',True);c.wait("!document.getElementById('analysis-report').hidden");capture('save',1)
    focus('#export-analysis');pointer('#export-analysis');capture('save',1)
    c.js("document.querySelector('.reference-settings').open=true");focus('.reference-settings');capture('reference',2)
    focus('.reference-fields');capture('reference',1.5)
    c.js("document.querySelector('.manual-review-tools').open=true");focus('#review-title');capture('advanced',2)
    c.js("document.getElementById('film-cursor').style.display='none'")
    (ROOT/'media'/'bowline-quickstart-manifest.json').write_text(json.dumps({'duration':40,'scenes':SCENES,'note':'Recorded actual local UI with a licensed silent sample. Analysis timing compressed; reference fields deliberately blank.','sample':'Katy Adelson — Swallowtail Jig (CC BY 3.0)'},indent=2)+'\n')
   cache.mkdir(exist_ok=True)
   for frame in frames:shutil.copy2(work/frame['file'],cache/frame['file'])
   (cache/'manifest.json').write_text(json.dumps(manifest))
   print('Captured',len(frames),'real UI frames; rendering 40-second film',flush=True)
   c.call('Page.navigate',{'url':'http://127.0.0.1:8002/scripts/walkthrough-encoder.html'})
   if not complete.wait(100):raise RuntimeError('Walkthrough renderer did not finish')
   if render_errors:raise RuntimeError('Renderer failed: '+str(render_errors))
   print('Saved media/bowline-quickstart.webm and poster',flush=True)
  finally:
   chrome.terminate()
   try:chrome.wait(timeout=10)
   except subprocess.TimeoutExpired:chrome.kill();chrome.wait()
   http.shutdown();http.server_close();log.close()

if __name__=='__main__':record()
