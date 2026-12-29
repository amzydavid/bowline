"""Bowline loopback-only persistence and static server."""
from cloud_review import review as cloud_review, credentials, ReviewError
from motion_store import validate_motion
import argparse
import json
import math
import mimetypes
import re
import sqlite3
import uuid
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent
LIMIT = 2 * 1024 * 1024

def validate(report):
    if not isinstance(report, dict) or report.get('schemaVersion') != 1 or report.get('type') != 'bowline-passage-analysis':
        raise ValueError('Expected a Bowline passage analysis.')
    for name in ('source', 'range', 'context', 'model'):
        if not isinstance(report.get(name), dict): raise ValueError('Missing '+name)
    def finite(v): return isinstance(v, (int,float)) and not isinstance(v,bool) and math.isfinite(v)
    if not all(finite(report['source'].get(k)) and report['source'][k]>0 for k in ('width','height')): raise ValueError('Invalid video dimensions')
    if report.get('status') not in ('measured','insufficient-evidence'): raise ValueError('Invalid analysis status')
    if not isinstance(report.get('quality'),dict) or not all(finite(report['quality'].get(k)) and report['quality'][k]>=0 for k in ('sampledFrames','usableArmFrames')): raise ValueError('Invalid evidence counts')
    for name in ('observations','notAssessed'):
        if not isinstance(report.get(name),list) or not all(isinstance(item,str) for item in report[name]): raise ValueError('Invalid feedback')
    a,b = report['range'].get('startSeconds'),report['range'].get('endSeconds')
    if not finite(a) or not finite(b) or a<0 or b<a: raise ValueError('Invalid passage range')
    samples=report.get('samples')
    if not isinstance(samples,list) or len(samples)>2000: raise ValueError('Invalid samples')
    for sample in samples:
        if not isinstance(sample,dict) or not finite(sample.get('timestampSeconds')) or sample['timestampSeconds']<0: raise ValueError('Invalid sample timestamp')
        if not isinstance(sample.get('points'),list) or len(sample['points'])>33: raise ValueError('Invalid landmark list')
        for point in sample['points']:
            if point is not None:
                if not isinstance(point,dict) or not all(finite(point.get(k)) for k in ('x','y')): raise ValueError('Invalid landmark')
                if point.get('visibility') is not None and not finite(point['visibility']): raise ValueError('Invalid landmark confidence')
    def media_check(value,depth=0):
        if depth>24: raise ValueError('Report nesting is too deep')
        if isinstance(value,float) and not math.isfinite(value): raise ValueError('Invalid number')
        if isinstance(value,dict):
            if any(k.lower() in ('images','videobytes','frames','image','video','frame','base64') for k in value): raise ValueError('Media payloads are not accepted')
            for item in value.values(): media_check(item,depth+1)
        elif isinstance(value,list):
            if len(value)>10000: raise ValueError('Too many items')
            for item in value: media_check(item,depth+1)
        elif isinstance(value,str) and (value.startswith('data:') or len(value)>50000): raise ValueError('Media or oversized text is not accepted')
    media_check(report)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def reply(self,status,value):
        raw=json.dumps(value,allow_nan=False).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def db(self): return sqlite3.connect(self.server.database)
    def route(self): return urlsplit(self.path).path
    def identity(self):
        try: return str(uuid.UUID(self.route().split('/')[-1]))
        except ValueError: return None
    def allowed_write(self):
        host=self.headers.get('Host','')
        origin=self.headers.get('Origin')
        return host in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}') and (origin is None or origin in (f'http://{host}',)) and self.headers.get('Sec-Fetch-Site') not in ('cross-site',)
    def send_video(self,target):
        size=target.stat().st_size;start=0;end=size-1;partial=False
        value=self.headers.get('Range')
        if value:
            match=re.fullmatch(r'bytes=(\d*)-(\d*)',value.strip())
            try:
                if not match or not any(match.groups()): raise ValueError()
                first,last=match.groups()
                if first:start=int(first);end=min(int(last),size-1) if last else size-1
                else:
                    suffix=int(last)
                    if suffix<=0: raise ValueError()
                    start=max(0,size-suffix)
                if start>=size or start>end: raise ValueError()
                partial=True
            except ValueError:
                self.send_response(416);self.send_header('Content-Range',f'bytes */{size}');self.send_header('Content-Length','0');self.end_headers();return
        self.send_response(206 if partial else 200)
        self.send_header('Content-Type',mimetypes.guess_type(str(target))[0] or 'application/octet-stream')
        self.send_header('Accept-Ranges','bytes');self.send_header('Content-Length',str(end-start+1))
        self.send_header('Last-Modified',self.date_time_string(target.stat().st_mtime))
        if partial:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.end_headers()
        try:
            with target.open('rb') as source:
                source.seek(start);remaining=end-start+1
                while remaining:
                    chunk=source.read(min(65536,remaining))
                    if not chunk:break
                    self.wfile.write(chunk);remaining-=len(chunk)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        if self.headers.get('Host','') not in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'):
            return self.reply(403,{'error':'Local host required'})
        route=self.route()
        if route=='/api/cloud/status': return self.reply(200,{'configured':bool(credentials()),'provider':'OpenAI','model':'gpt-5.4-mini'})
        if route=='/api/health': return self.reply(200,{'status':'ok','storage':'sqlite','localOnly':True})
        if route=='/api/motion-reports':
            with self.db() as db:rows=db.execute('SELECT id,created_at,report FROM motion_reports ORDER BY created_at DESC LIMIT 50').fetchall()
            return self.reply(200,{'reports':[{'id':i,'createdAt':t,'source':json.loads(r)['source']} for i,t,r in rows]})
        if route.startswith('/api/motion-reports/'):
            with self.db() as db:row=db.execute('SELECT report,created_at FROM motion_reports WHERE id=?',(self.identity(),)).fetchone()
            return self.reply(200,{'id':self.identity(),'createdAt':row[1],'report':json.loads(row[0])}) if row else self.reply(404,{'error':'Report not found'})
        if route=='/api/reviews':
            with self.db() as db: rows=db.execute('SELECT id, created_at, report FROM reviews ORDER BY created_at DESC LIMIT 200').fetchall()
            return self.reply(200,{'reviews':[{'id':i,'createdAt':t,'source':json.loads(r).get('source'),'status':json.loads(r).get('status'),'context':json.loads(r).get('context'),'filename':json.loads(r).get('source',{}).get('filename'),'string':json.loads(r).get('context',{}).get('string'),'verdict':json.loads(r).get('judge',{}).get('verdict')} for i,t,r in rows]})
        if route.startswith('/api/reviews/'):
            with self.db() as db: row=db.execute('SELECT report,created_at FROM reviews WHERE id=?',(self.identity(),)).fetchone()
            return self.reply(200,{'id':self.identity(),'createdAt':row[1],'report':json.loads(row[0])}) if row else self.reply(404,{'error':'Review not found'})
        if route.startswith('/api/'): return self.reply(404,{'error':'Unknown endpoint'})
        decoded=unquote(route)
        target=(ROOT/decoded.lstrip('/')).resolve()
        if not target.is_relative_to(ROOT) or any(p.startswith('.') or p=='data' for p in (*Path(decoded).parts,*target.relative_to(ROOT).parts)) or target.is_dir() and decoded!='/': return self.reply(403,{'error':'Private path'})
        if target.is_file() and target.suffix.lower() in ('.mp4','.webm'):return self.send_video(target)
        if target.is_dir(): self.path='/index.html'
        return super().do_GET()
    def do_HEAD(self):
        # Avoid the base handler exposing private paths through HEAD.
        return self.reply(405,{'error':'Use GET'})
    def do_POST(self):
        if not self.allowed_write(): return self.reply(403,{'error':'Same-origin local requests only'})
        if self.route()=='/api/instrument-detection':
            from instrument_detection import detect_instrument
            try:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=LIMIT:return self.reply(413,{'error':'Detection request exceeds 2 MB'})
                if self.headers.get_content_type()!='application/json':return self.reply(415,{'error':'Use application/json'})
                data=json.loads(self.rfile.read(size));return self.reply(200,detect_instrument(data))
            except ReviewError as e:return self.reply(e.status,{'error':str(e),'state':getattr(e,'state','cloud-unavailable'),'code':getattr(e,'code',None)})
            except (ValueError,UnicodeError,TypeError,RecursionError):return self.reply(400,{'error':'Invalid instrument frames'})
        if self.route()=='/api/motion-reports':
            try:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=LIMIT:return self.reply(413,{'error':'Report exceeds 2 MB'})
                if self.headers.get_content_type()!='application/json':return self.reply(415,{'error':'Use application/json'})
                report=json.loads(self.rfile.read(size));validate_motion(report)
            except (ValueError,UnicodeError,TypeError,RecursionError):return self.reply(400,{'error':'Invalid motion report'})
            identity=str(uuid.uuid4());created=datetime.now(timezone.utc).isoformat()
            with self.db() as db:db.execute('INSERT INTO motion_reports VALUES(?,?,?)',(identity,created,json.dumps(report,allow_nan=False)))
            return self.reply(201,{'id':identity,'createdAt':created})
        if self.route()=='/api/cloud/review':
            try:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=LIMIT:return self.reply(413,{'error':'Cloud request exceeds 2 MB'})
                if self.headers.get_content_type()!='application/json':return self.reply(415,{'error':'Use application/json'})
                data=json.loads(self.rfile.read(size))
                return self.reply(200,cloud_review(data))
            except ReviewError as e:return self.reply(e.status,{'error':str(e)})
            except (ValueError,UnicodeError,TypeError,RecursionError):return self.reply(400,{'error':'Invalid cloud review request'})
        if self.route()!='/api/reviews': return self.reply(404,{'error':'Unknown endpoint'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=LIMIT: return self.reply(413,{'error':'Report size must be between 1 byte and 2 MB'})
            if self.headers.get_content_type()!='application/json': return self.reply(415,{'error':'Use application/json'})
            report=json.loads(self.rfile.read(size),parse_constant=lambda v: (_ for _ in ()).throw(ValueError('Invalid number')));validate(report)
        except (ValueError,UnicodeError,RecursionError): return self.reply(400,{'error':'Invalid analysis report'})
        identity=str(uuid.uuid4());created=datetime.now(timezone.utc).isoformat()
        with self.db() as db: db.execute('INSERT INTO reviews VALUES(?,?,?)',(identity,created,json.dumps(report,allow_nan=False)))
        return self.reply(201,{'id':identity,'createdAt':created})
    def do_PUT(self):
        if not self.allowed_write():return self.reply(403,{'error':'Same-origin local requests only'})
        if not self.route().startswith('/api/motion-reports/'):return self.reply(404,{'error':'Unknown endpoint'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=LIMIT:return self.reply(413,{'error':'Report exceeds 2 MB'})
            if self.headers.get_content_type()!='application/json':return self.reply(415,{'error':'Use application/json'})
            report=json.loads(self.rfile.read(size));validate_motion(report)
        except (ValueError,UnicodeError,TypeError,RecursionError):return self.reply(400,{'error':'Invalid motion report'})
        with self.db() as db:
            row=db.execute('SELECT report FROM motion_reports WHERE id=?',(self.identity(),)).fetchone()
            if not row:return self.reply(404,{'error':'Report not found'})
            if json.loads(row[0])['source']['id']!=report['source']['id']:return self.reply(409,{'error':'Source mismatch'})
            db.execute('UPDATE motion_reports SET report=? WHERE id=?',(json.dumps(report,allow_nan=False),self.identity()))
        return self.reply(200,{'id':self.identity(),'updated':True})
    def do_DELETE(self):
        if not self.allowed_write(): return self.reply(403,{'error':'Same-origin local requests only'})
        if self.route().startswith('/api/motion-reports/'):
            with self.db() as db:count=db.execute('DELETE FROM motion_reports WHERE id=?',(self.identity(),)).rowcount
            return self.reply(200,{'deleted':True}) if count else self.reply(404,{'error':'Report not found'})
        if not self.route().startswith('/api/reviews/'): return self.reply(404,{'error':'Unknown endpoint'})
        with self.db() as db: count=db.execute('DELETE FROM reviews WHERE id=?',(self.identity(),)).rowcount
        return self.reply(200,{'deleted':True}) if count else self.reply(404,{'error':'Review not found'})

def create_server(port=8000,database=None):
    path=Path(database) if database else ROOT/'data'/'bowline.sqlite3';path.parent.mkdir(parents=True,exist_ok=True)
    with sqlite3.connect(path) as db:
        db.execute('CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, report TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS motion_reports (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, report TEXT NOT NULL)')
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler);server.database=str(path);return server

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8000);args=parser.parse_args()
    server=create_server(args.port);print(f'Bowline: http://127.0.0.1:{server.server_port}',flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
