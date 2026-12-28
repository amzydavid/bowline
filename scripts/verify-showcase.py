"""Browser checks for the fast hero and product-video dialog. Chrome required."""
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
spec=importlib.util.spec_from_file_location('recorder',ROOT/'scripts/record-walkthrough.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
checks=[]
def check(ok,label):
 if not ok:raise AssertionError(label)
 checks.append(label)
with tempfile.TemporaryDirectory(prefix='bowline-showcase-check-') as folder:
 work=Path(folder);http=server.create_server(8003,work/'test.sqlite3');threading.Thread(target=http.serve_forever,daemon=True).start();log=(work/'chrome.log').open('w');chrome=subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless','--remote-debugging-port=0','--user-data-dir='+str(work/'profile'),'--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],stdout=log,stderr=log)
 status='failed'
 try:
  for _ in range(100):
   try:port=int((work/'profile/DevToolsActivePort').read_text().splitlines()[0]);target=next(x for x in json.load(urlopen(f'http://127.0.0.1:{port}/json/list')) if x['type']=='page');break
   except Exception:time.sleep(.1)
  c=module.CDP(target['webSocketDebuggerUrl']);c.call('Page.enable');c.call('Runtime.enable');c.call('Emulation.setDeviceMetricsOverride',{'width':1280,'height':1000,'deviceScaleFactor':1,'mobile':False});c.call('Page.navigate',{'url':'http://127.0.0.1:8003/'})
  c.wait("document.querySelectorAll('.score-flow svg').length===4&&document.getElementById('points-a')?.textContent==='3/3 points'&&!document.getElementById('reset-samples').disabled")
  check(c.js("document.querySelector('header').nextElementSibling.id==='hero-score'"),'Hero sits directly below header')
  check(c.js("parseFloat(getComputedStyle(document.querySelector('.score-flow')).animationDuration)<11"),'Hero travels 2.5x faster')
  check(c.js("document.querySelector('.score-flow').getBoundingClientRect().width>document.getElementById('hero-score').clientWidth+608"),'Repeated tiles cover the viewport through the loop')
  check(c.js("document.querySelectorAll('.score-copy').length===3"),'Four consecutive score tiles')
  c.js("window.beforeScore=getComputedStyle(document.querySelector('.score-flow')).transform");time.sleep(.25);check(c.js("getComputedStyle(document.querySelector('.score-flow')).transform!==window.beforeScore"),'Decorative score actually moves')
  c.js("document.getElementById('play').click()");c.wait("!document.getElementById('video-a').paused");c.js("document.getElementById('watch-demo').click()");c.wait("document.getElementById('showcase-video').readyState>=2")
  check(c.js("document.getElementById('showcase-dialog').open"),'Watch demo opens accessible video dialog')
  check(c.js("document.getElementById('video-a').paused&&document.getElementById('video-b').paused"),'Opening showcase pauses comparison clips')
  check(c.js("Math.abs(document.getElementById('showcase-video').duration-15)<.05"),'Replacement showcase is 15 seconds')
  check(c.js("document.getElementById('showcase-video').controls"),'Video retains playback controls')
  c.wait("document.getElementById('showcase-video').currentTime>.3")
  check(True,'Showcase actually plays')
  c.js("document.getElementById('showcase-video').pause();document.getElementById('showcase-video').currentTime=14")
  c.wait("!document.getElementById('showcase-video').seeking")
  image=c.call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})['data'];import base64;(Path(tempfile.gettempdir())/'bowline-showcase-dialog.png').write_bytes(base64.b64decode(image))
  c.js("document.getElementById('close-demo').click()")
  check(c.js("!document.getElementById('showcase-dialog').open&&document.getElementById('showcase-video').paused"),'Closing dialog pauses showcase')
  c.call('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
  check(c.js("getComputedStyle(document.querySelector('.score-flow')).animationName==='none'&&getComputedStyle(document.querySelector('.score-note')).animationName==='none'"),'OS reduced motion stops decorative animation')
  check(c.js("![...document.querySelectorAll('button')].some(b=>/pause.*animation|animation.*pause/i.test(b.textContent))"),'No decorative animation pause button')
  c.call('Emulation.setDeviceMetricsOverride',{'width':390,'height':1000,'deviceScaleFactor':1,'mobile':True});time.sleep(.2)
  check(c.js("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),'Phone layout avoids horizontal overflow')
  c.js("document.getElementById('watch-demo').click()")
  check(c.js("document.getElementById('showcase-dialog').getBoundingClientRect().width<=window.innerWidth"),'Phone showcase fits the viewport')
  c.js("document.getElementById('close-demo').click()")
  status='passed'
 finally:
  result={'status':status,'checks':checks};(ROOT/'tests/showcase-browser-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result),flush=True);chrome.terminate()
  try:chrome.wait(timeout=8)
  except subprocess.TimeoutExpired:chrome.kill();chrome.wait()
  http.shutdown();http.server_close();log.close()
