"""Create a clear, silent 65-second 720p performance excerpt (CC BY 3.0).

Requires PyAV: python3 -m pip install av
Source and licensing: media/ATTRIBUTION.md
"""
from fractions import Fraction
from pathlib import Path
import av

media = Path(__file__).resolve().parents[1] / 'media'
source = media / 'stroh-violin.webm'
target = media / 'stroh-performance.mp4'
start, end, rate = 100, 165, 30

with av.open(str(source)) as incoming:
    original = incoming.streams.video[0]
    incoming.seek(int(start / original.time_base), stream=original)
    with av.open(str(target), mode='w', format='mp4', options={'movflags': '+faststart'}) as outgoing:
        stream = outgoing.add_stream('libx264', rate=rate)
        stream.width, stream.height = 1280, 720
        stream.pix_fmt = 'yuv420p'
        stream.options = {'crf': '20', 'preset': 'fast'}
        outgoing.metadata['title'] = 'Stroh violin at St Cecilia’s Hall — Bowline demonstration excerpt'
        outgoing.metadata['artist'] = 'St Cecilia’s Hall: all things musical instruments; performer Luisa Brown'
        outgoing.metadata['copyright'] = 'CC BY 3.0; excerpt 100–165s, silent transcode; see media/ATTRIBUTION.md'
        count = 0
        for frame in incoming.decode(video=0):
            if frame.time < start:
                continue
            if frame.time >= end:
                break
            frame = frame.reformat(width=1280, height=720, format='yuv420p')
            frame.pts, frame.time_base = count, Fraction(1, rate)
            for packet in stream.encode(frame):
                outgoing.mux(packet)
            count += 1
        for packet in stream.encode():
            outgoing.mux(packet)
print(f'Prepared {target.name}: {count} frames at {rate} FPS, {count / rate:.1f} seconds.')
