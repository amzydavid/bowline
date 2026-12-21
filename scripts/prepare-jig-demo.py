"""Prepare a playing-only Swallowtail Jig excerpt, source seconds 3–77.

Requires PyAV: python3 -m pip install av
Source and CC BY 3.0 attribution: media/ATTRIBUTION.md
"""
from fractions import Fraction
from pathlib import Path
import av

media = Path(__file__).resolve().parents[1] / 'media'
source, target = media / 'swallowtail-jig.webm', media / 'jig-performance.mp4'
start, end, rate = 3, 77, Fraction(30000, 1001)
temporary = target.with_name('jig-performance.building.mp4')

with av.open(str(source)) as incoming:
    original = incoming.streams.video[0]
    incoming.seek(int(start / original.time_base), stream=original)
    with av.open(str(temporary), mode='w', format='mp4', options={'movflags': '+faststart'}) as outgoing:
        stream = outgoing.add_stream('libx264', rate=rate)
        stream.width, stream.height = 854, 480
        stream.pix_fmt = 'yuv420p'
        stream.options = {'crf': '20', 'preset': 'fast'}
        outgoing.metadata['title'] = 'Swallowtail Jig — Bowline playing-only excerpt'
        outgoing.metadata['artist'] = 'Katy Adelson'
        outgoing.metadata['copyright'] = 'CC BY 3.0; source excerpt 3–77s, silent transcode; see media/ATTRIBUTION.md'
        count = 0
        for frame in incoming.decode(video=0):
            if frame.time < start:
                continue
            if frame.time >= end:
                break
            frame = frame.reformat(width=854, height=480, format='yuv420p')
            frame.pts, frame.time_base = count, Fraction(1, rate)
            for packet in stream.encode(frame):
                outgoing.mux(packet)
            count += 1
        for packet in stream.encode():
            outgoing.mux(packet)
temporary.replace(target)
print(f'Prepared {target.name}: {count} frames at {float(rate):.3f} FPS, {float(count / rate):.3f} seconds.')
