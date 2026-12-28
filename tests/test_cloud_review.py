import base64
import copy
import io
import json
import unittest
import urllib.error
from unittest.mock import patch
import cloud_review as cloud

def payload():
 image='data:image/jpeg;base64,'+base64.b64encode(b'\xff\xd8\xfftest\xff\xd9').decode()
 return {'label':'Test','context':{'exercise':'performance'},'frames':[{'time':i,'image':image} for i in range(4)]}
def result():
 return {'summary':'Review visible positions.','checks':[{'criterion':c,'status':'not-assessable','observation':'Hidden.','nextStep':'Use a clearer view.','timestamps':[]} for c in ['arm-coordination','bow-path','sounding-lane']]}
class CloudTests(unittest.TestCase):
 def test_valid_frame_sequence(self):self.assertEqual(len(cloud.validate_input(payload())[0]),4)
 def test_rejects_remote_images(self):
  p=payload();p['frames'][0]['image']='https://example.com/private';self.assertRaises(ValueError,cloud.validate_input,p)
 def test_rejects_unbounded_sequence(self):
  p=payload();p['frames'][-1]['time']=30;self.assertRaises(ValueError,cloud.validate_input,p)
 def test_rejects_unordered_sequence(self):
  p=payload();p['frames'][1]['time']=0;self.assertRaises(ValueError,cloud.validate_input,p)
 def test_rejects_non_jpeg(self):
  p=payload();p['frames'][0]['image']='data:image/jpeg;base64,aGVsbG8=';self.assertRaises(ValueError,cloud.validate_input,p)
 def test_rejects_extra_context(self):
  p=payload();p['context']['url']='http://localhost';self.assertRaises(ValueError,cloud.validate_input,p)
 def test_rejects_missing_evidence(self):
  r=result();r['checks'][0]['status']='looks-consistent';self.assertRaises(ValueError,cloud.validate_result,r,[0,1,2,3])
 def test_rejects_invented_timestamps(self):
  r=result();r['checks'][0]['timestamps']=[100];self.assertRaises(ValueError,cloud.validate_result,r,[0,1,2,3])
 def test_rejects_numeric_grades(self):
  r=result();r['checks'][0]['status']='95%';self.assertRaises(ValueError,cloud.validate_result,r,[0,1,2,3])
 def test_handles_abstention(self):self.assertEqual(cloud.validate_result(result(),[0,1,2,3])['checks'][0]['status'],'not-assessable')
 def test_quota_no_fabricated_result(self):
  error=urllib.error.HTTPError('https://api.openai.com',429,'Quota',{},io.BytesIO(json.dumps({'error':{'code':'credit_balance_exhausted'}}).encode()))
  with patch.object(cloud,'credentials',return_value='test'),patch.object(cloud.urllib.request,'urlopen',side_effect=error):
   with self.assertRaisesRegex(cloud.ReviewError,'API credit'):cloud.review(payload())
 def test_success_is_evidence_bounded(self):
  response={'status':'completed','model':'test-model','output':[{'content':[{'type':'output_text','text':json.dumps(result())}]}]}
  class Response(io.StringIO):
   def __enter__(self):return self
   def __exit__(self,*a):self.close()
  with patch.object(cloud,'credentials',return_value='test'),patch.object(cloud.urllib.request,'urlopen',return_value=Response(json.dumps(response))),patch.object(cloud.Path,'is_file',return_value=False),patch.object(cloud.Path,'mkdir'),patch.object(cloud.Path,'write_text') as save:
   r=cloud.review(payload());self.assertFalse(r['independentlyValidated']);self.assertEqual(r['kind'],'cloud-visual-review');self.assertNotIn('base64',save.call_args.args[0])
if __name__=='__main__':unittest.main()
