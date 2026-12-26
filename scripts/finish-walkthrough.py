"""Convert the browser recording to a 40-second, silent, seekable H.264 MP4.
Requires optional PyAV (python3 -m pip install av); not needed to run Bowline.
"""
from fractions import Fraction
from pathlib import Path
import av

ROOT=Path(__file__).resolve().parents[1]
source=av.open(str(ROOT/'media/bowline-quickstart.webm'))
target=ROOT/'media/bowline-quickstart.mp4';temporary=target.with_name('bowline-quickstart.rendering.mp4')
output=av.open(str(temporary),'w',options={'movflags':'+faststart'})
stream=output.add_stream('libx264',rate=24);stream.width=1280;stream.height=800;stream.pix_fmt='yuv420p';stream.options={'crf':'24','preset':'medium'}
index=0;origin=None;previous=None

def encode(frame):
 global index
 frame=frame.reformat(width=1280,height=800,format='yuv420p');frame.pts=index;frame.time_base=Fraction(1,24)
 for packet in stream.encode(frame):output.mux(packet)
 index+=1

for frame in source.decode(video=0):
 timestamp=float(frame.time or 0)
 if origin is None:origin=timestamp
 elapsed=timestamp-origin
 while index<960 and index/24<elapsed:encode(previous or frame)
 previous=frame
 if index>=960:break
if previous is None:raise RuntimeError('The browser recording has no video frames')
while index<960:encode(previous)
for packet in stream.encode():output.mux(packet)
output.close();source.close();temporary.replace(target)
poster=next(av.open(str(ROOT/'media/bowline-quickstart.png')).decode(video=0));encoder=av.CodecContext.create('mjpeg','w');encoder.width=1280;encoder.height=800;encoder.pix_fmt='yuvj420p';encoder.options={'qmin':'4','qmax':'4'}
packets=list(encoder.encode(poster.reformat(format='yuvj420p')))+list(encoder.encode());(ROOT/'media/bowline-quickstart.jpg').write_bytes(b''.join(bytes(p) for p in packets))
print(f'Saved {target.name}: {target.stat().st_size} bytes, 40 seconds, 24 fps, no audio')
