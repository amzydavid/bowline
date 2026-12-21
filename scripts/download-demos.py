"""Restore the two credited CC BY demo videos in a fresh checkout."""
from pathlib import Path
import shutil
import urllib.request

root = Path(__file__).resolve().parents[1] / 'media'
root.mkdir(exist_ok=True)
clips = {
    'swallowtail-jig.webm': 'https://upload.wikimedia.org/wikipedia/commons/transcoded/2/24/Swallowtail_Jig_-_Irish_Fiddle_Tune%21.webm/Swallowtail_Jig_-_Irish_Fiddle_Tune%21.webm.480p.vp9.webm',
    'paganini-caprice.webm': 'https://upload.wikimedia.org/wikipedia/commons/transcoded/9/9b/Alexandre_Dubach_Caprice_No_21.ogv/Alexandre_Dubach_Caprice_No_21.ogv.480p.vp9.webm',
}
for filename, url in clips.items():
    target = root / filename
    if target.exists() and target.stat().st_size > 1000000:
        print(f'Already present: {filename}')
        continue
    request = urllib.request.Request(url, headers={'User-Agent': 'Bowline-demo-setup/1.0'})
    temporary = target.with_suffix('.download')
    with urllib.request.urlopen(request, timeout=60) as response:
        if 'text/html' in response.headers.get('Content-Type', ''):
            raise RuntimeError('Expected a video, received an HTML page. Use the credited source link.')
        with temporary.open('wb') as output:
            shutil.copyfileobj(response, output)
    with temporary.open('rb') as downloaded:
        if downloaded.read(4) != b'\x1a\x45\xdf\xa3':
            raise RuntimeError(f'{filename} is not a WebM container; original file was not replaced.')
    temporary.replace(target)
    print(f'Downloaded: {filename}')
print('See media/ATTRIBUTION.md for creators, licenses, and modifications.')
