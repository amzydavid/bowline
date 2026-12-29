"""Media-free motion reports, independent of the archived technique-grading schema."""
import json
import math
import uuid

def validate_motion(report):
 if not isinstance(report,dict) or report.get('schemaVersion')!=1 or report.get('type')!='bowline-motion-analysis':raise ValueError('Expected a motion report')
 source=report.get('source');analysis=report.get('analysis')
 if not isinstance(source,dict) or not isinstance(analysis,dict):raise ValueError('Missing source or analysis')
 try:uuid.UUID(source['id'])
 except (ValueError,KeyError,TypeError,AttributeError):raise ValueError('Invalid source identity')
 def finite(x):
  if not isinstance(x,(int,float)) or isinstance(x,bool):return False
  try:return math.isfinite(x)
  except OverflowError:return False
 if not all(finite(source.get(k)) and source[k]>0 for k in ['width','height','duration']):raise ValueError('Invalid video metadata')
 if not isinstance(source.get('name'),str) or len(source['name'])>300:raise ValueError('Invalid filename')
 samples=report.get('samples');timeline=analysis.get('timeline')
 if not isinstance(samples,list) or not 1<=len(samples)<=2000 or not isinstance(timeline,list) or len(timeline)>2000:raise ValueError('Invalid motion samples')
 for sample in samples:
  if not isinstance(sample,dict) or not finite(sample.get('timestampSeconds')) or not 0<=sample['timestampSeconds']<=source['duration']+.1:raise ValueError('Invalid timestamp')
  points=sample.get('points')
  if not isinstance(points,list) or len(points)>33:raise ValueError('Invalid pose')
  for p in points:
   if p is not None and (not isinstance(p,dict) or not all(finite(p.get(k)) for k in ['x','y'])):raise ValueError('Invalid landmark')
 def media_free(value,depth=0):
  if depth>22:raise ValueError('Too much nesting')
  if isinstance(value,dict):
   if any(k.lower() in ['image','images','video','videobytes','base64','frames'] for k in value):raise ValueError('Media is not stored in reports')
   for v in value.values():media_free(v,depth+1)
  elif isinstance(value,list):
   if len(value)>10000:raise ValueError('Too many values')
   for v in value:media_free(v,depth+1)
  elif isinstance(value,float) and not math.isfinite(value):raise ValueError('Nonfinite number')
  elif isinstance(value,str) and (len(value)>10000 or value.startswith('data:')):raise ValueError('Oversized text or media')
 media_free(report)
 if len(json.dumps(report))>2*1024*1024:raise ValueError('Report too large')
