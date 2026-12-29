import copy,json,threading,unittest,urllib.request,urllib.error,tempfile,uuid
from pathlib import Path
from server import create_server
from motion_store import validate_motion

def report():
 return {'schemaVersion':1,'type':'bowline-motion-analysis','source':{'id':str(uuid.uuid4()),'name':'any-subject.bin','width':640,'height':480,'duration':2},'analysis':{'timeline':[]},'samples':[{'timestampSeconds':0,'points':[None]*33,'personCount':0}]}
class MotionStore(unittest.TestCase):
 def test_non_violin_reports_accepted(self):validate_motion(report())
 def test_media_rejected(self):
  r=report();r['image']='data:image/jpeg;base64,AAA';self.assertRaises(ValueError,validate_motion,r)
 def test_invalid_numbers(self):
  r=report();r['source']['width']=float('nan');self.assertRaises(ValueError,validate_motion,r)
  r['source']['width']=10**1000;self.assertRaises(ValueError,validate_motion,r)
 def test_bad_source(self):
  r=report();r['source']['id']='not-an-id';self.assertRaises(ValueError,validate_motion,r)
 def test_outside_time(self):
  r=report();r['samples'][0]['timestampSeconds']=5;self.assertRaises(ValueError,validate_motion,r)
 def test_http_roundtrip_and_delete(self):
  with tempfile.TemporaryDirectory() as tmp:
   srv=create_server(0,Path(tmp)/'test.sqlite3');threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{srv.server_port}'
   def request(path,method='GET',data=None,origin=None):
    headers={'Content-Type':'application/json'}
    if origin:headers['Origin']=origin
    return urllib.request.urlopen(urllib.request.Request(base+path,method=method,data=json.dumps(data).encode() if data else None,headers=headers))
   try:
    r=report()
    with request('/api/motion-reports','POST',r) as res:saved=json.load(res);self.assertEqual(res.status,201)
    with request('/api/motion-reports/'+saved['id']) as res:self.assertEqual(json.load(res)['report'],r)
    with request('/api/motion-reports') as res:self.assertEqual(len(json.load(res)['reports']),1)
    r['instrument']={'status':'complete','violinPresent':'no'}
    with request('/api/motion-reports/'+saved['id'],'PUT',r) as res:self.assertTrue(json.load(res)['updated'])
    with request('/api/motion-reports/'+saved['id']) as res:self.assertEqual(json.load(res)['report']['instrument']['violinPresent'],'no')
    wrong=copy.deepcopy(r);wrong['source']['id']=str(uuid.uuid4())
    with self.assertRaises(urllib.error.HTTPError) as mismatch:request('/api/motion-reports/'+saved['id'],'PUT',wrong)
    self.assertEqual(mismatch.exception.code,409)
    with self.assertRaises(urllib.error.HTTPError) as blocked:request('/api/motion-reports','POST',r,'https://untrusted.example')
    self.assertEqual(blocked.exception.code,403)
    with request('/api/motion-reports/'+saved['id'],'DELETE') as res:self.assertTrue(json.load(res)['deleted'])
    with self.assertRaises(urllib.error.HTTPError):request('/api/motion-reports/'+saved['id'])
   finally:srv.shutdown();srv.server_close()
if __name__=='__main__':unittest.main()
