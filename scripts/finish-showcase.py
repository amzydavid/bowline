"""Finish the silent 15-second showcase as H.264 MP4 (optional PyAV)."""
from fractions import Fraction
from pathlib import Path
import tempfile
import av
ROOT=Path(__file__).resolve().parents[1]
work=Path(tempfile.gettempdir())/'bowline-showcase-render'
raw=next((p for p in [work/'recording.mp4',work/'recording.webm'] if p.exists()),None)
if raw is None:raise RuntimeError('Run record-showcase.py first')
source=av.open(str(raw));target=ROOT/'media/bowline-quickstart.mp4';temp=target.with_name('bowline-quickstart.rendering.mp4')
output=av.open(str(temp),'w',options={'movflags':'+faststart'});stream=output.add_stream('libx264',rate=30);stream.width=1280;stream.height=800;stream.pix_fmt='yuv420p';stream.options={'crf':'21','preset':'medium'}
index=0;origin=None;previous=None

def encode(frame):
 global index
 f=frame.reformat(width=1280,height=800,format='yuv420p');f.pts=index;f.time_base=Fraction(1,30)
 for packet in stream.encode(f):output.mux(packet)
 index+=1
for frame in source.decode(video=0):
 stamp=float(frame.time or 0)
 if origin is None:origin=stamp
 while index<450 and index/30<stamp-origin:encode(previous or frame)
 previous=frame
 if index>=450:break
if previous is None:raise RuntimeError('No movie frames')
while index<450:encode(previous)
for packet in stream.encode():output.mux(packet)
output.close();source.close();temp.replace(target)
with av.open(str(work/'poster.png')) as image:
 poster=next(image.decode(video=0));encoder=av.CodecContext.create('mjpeg','w');encoder.width=1280;encoder.height=800;encoder.pix_fmt='yuvj420p';encoder.options={'qmin':'3','qmax':'3'};packets=list(encoder.encode(poster.reformat(format='yuvj420p')))+list(encoder.encode());(ROOT/'media/bowline-quickstart.jpg').write_bytes(b''.join(bytes(p) for p in packets))
(ROOT/'media/bowline-quickstart.vtt').write_text('''WEBVTT

00:00.000 --> 00:01.100
See what changed.

00:01.100 --> 00:04.000
Two clips.

00:04.000 --> 00:07.000
See the movement.

00:07.000 --> 00:10.000
Slow it down.

00:10.000 --> 00:12.500
Compare your movement.

00:12.500 --> 00:15.000
Bowline.
''')
with av.open(str(target)) as movie:
 assert len(movie.streams.audio)==0
 assert len(movie.streams.video)==1
 assert abs(float(movie.duration/av.time_base)-15)<.05
print(f'Saved {target.name}: 15s, 1280×800, 30fps, no audio, {target.stat().st_size} bytes')
