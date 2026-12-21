import json,wave,hashlib
from pathlib import Path
from array import array
import sys
c=json.loads(Path('catalog.json').read_text())
for name,a in c['assets'].items():
    p=Path(a['path'])
    assert hashlib.sha256(p.read_bytes()).hexdigest()==a['sha256']
    with wave.open(str(p)) as w:
        assert (w.getframerate(),w.getsampwidth(),w.getnchannels(),w.getnframes())==(44100,2,1,a['frames'])
        pcm=array('h',w.readframes(a['frames']))
        if sys.byteorder!='little':pcm.byteswap()
        assert 100<max(map(abs,pcm))<32767
    if a['kind']=='loops':assert abs(a['frames']-44100*240*a['bars']/a['bpm'])<=1
for b in c['patterns']:
    assert all(e['asset'] in c['assets'] and 0<=e['step']<16 and 0<e['velocity']<=1 for e in b['events'])
    if b['suggestedLoop']:assert c['assets'][b['suggestedLoop']]['bpm']==b['bpm']
print(len(c['assets']),'verified WAVs and',len(c['patterns']),'patterns')
