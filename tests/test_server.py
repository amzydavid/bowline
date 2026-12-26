import importlib.util
import json
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
from pathlib import Path
spec=importlib.util.spec_from_file_location('bowline_server',Path(__file__).resolve().parents[1]/'server.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class BackendTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.server=module.create_server(0,Path(self.temp.name)/'test.sqlite3');self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start();self.base=f'http://127.0.0.1:{self.server.server_port}'
    def tearDown(self):self.server.shutdown();self.server.server_close();self.thread.join();self.temp.cleanup()
    def request(self,path,method='GET',body=None,headers=None):
        h={'Content-Type':'application/json',**(headers or {})};data=json.dumps(body).encode() if body is not None else None
        try:
            with urllib.request.urlopen(urllib.request.Request(self.base+path,data=data,headers=h,method=method)) as r:return r.status,json.load(r)
        except urllib.error.HTTPError as e:return e.code,json.load(e)
    def report(self):return {'schemaVersion':1,'type':'bowline-passage-analysis','source':{'filename':'local.mp4','width':640,'height':480},'model':{'name':'pose_landmarker_full'},'context':{'string':'D'},'range':{'startSeconds':0,'endSeconds':5},'samples':[{'timestampSeconds':0,'points':[None,{'x':.5,'y':.4,'visibility':.8}]}],'status':'measured','quality':{'sampledFrames':1,'usableArmFrames':1},'observations':['test observation'],'notAssessed':['test limit'],'judge':{'verdict':'review-needed'}}
    def test_roundtrip_and_delete(self):
        status,saved=self.request('/api/reviews','POST',self.report());self.assertEqual(status,201)
        status,listing=self.request('/api/reviews');self.assertEqual(listing['reviews'][0]['filename'],'local.mp4')
        status,loaded=self.request('/api/reviews/'+saved['id']);self.assertEqual(loaded['report'],self.report())
        self.assertEqual(self.request('/api/reviews/'+saved['id'],'DELETE')[0],200)
        self.assertEqual(self.request('/api/reviews/'+saved['id'])[0],404)
    def test_invalid_and_cross_origin(self):
        self.assertEqual(self.request('/api/reviews','POST',{})[0],400)
        self.assertEqual(self.request('/api/reviews','POST',self.report(),{'Origin':'https://evil.example'})[0],403)
        report=self.report();report['source']['width']=0;self.assertEqual(self.request('/api/reviews','POST',report)[0],400)
        report=self.report();report['images']=['data:image/png;base64,abc'];self.assertEqual(self.request('/api/reviews','POST',report)[0],400)
    def test_private_static_paths(self):
        for path in ['/.git/config','/data/bowline.sqlite3','/%2e%2e/etc/passwd']:
            self.assertEqual(self.request(path)[0],403)
        self.assertEqual(self.request('/api/health')[1]['storage'],'sqlite')
    def test_limits_and_host(self):
        self.assertEqual(self.request('/api/reviews',headers={'Host':'evil.example'})[0],403)
        report=self.report();report['source']['width']=float('inf');self.assertEqual(self.request('/api/reviews','POST',report)[0],400)
        self.assertEqual(self.request('/api/reviews','POST',self.report(),{'Content-Length':str(module.LIMIT+1)})[0],413)
        self.assertEqual(self.request('/api/reviews/not-a-uuid')[0],404)
        report=self.report();report['extra']={};node=report['extra']
        for _ in range(30):node['next']={};node=node['next']
        self.assertEqual(self.request('/api/reviews','POST',report)[0],400)
    def test_public_video_ranges(self):
        path=module.ROOT/'media'/'bowline-quickstart.mp4'
        if not path.exists():self.skipTest('Published walkthrough asset not present')
        contents=path.read_bytes()
        for header,expected in [('bytes=0-63',contents[:64]),('bytes=64-127',contents[64:128]),('bytes=-32',contents[-32:])]:
            request=urllib.request.Request(self.base+'/media/bowline-quickstart.mp4',headers={'Range':header})
            with urllib.request.urlopen(request) as response:
                self.assertEqual(response.status,206);self.assertEqual(response.headers['Accept-Ranges'],'bytes');self.assertEqual(response.read(),expected)
        for header in ['bytes=999999999-','bytes=10-1','bytes=-0','bytes=0-1,4-5']:
            with self.assertRaises(urllib.error.HTTPError) as caught:
                urllib.request.urlopen(urllib.request.Request(self.base+'/media/bowline-quickstart.mp4',headers={'Range':header}))
            self.assertEqual(caught.exception.code,416)
            self.assertEqual(caught.exception.headers['Content-Range'],'bytes */'+str(len(contents)))
if __name__=='__main__':unittest.main()
