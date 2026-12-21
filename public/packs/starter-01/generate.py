"""Run from this folder with Python 3, numpy and scipy. Regenerates all audio and catalog."""
import numpy as np, json, hashlib
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
from pathlib import Path
R=44100
rng=np.random.default_rng(29)
assets={}
def save(name,x,gain,kind,**extra):
    path=Path(kind+'/'+name+'.wav')
    path.parent.mkdir(exist_ok=True)
    x=x.copy()
    x[-120:]*=np.linspace(1,0,120)
    x*=gain/max(abs(x))
    wavfile.write(path,R,np.rint(x*32767).astype('<i2'))
    assets[name]=dict(path=str(path),frames=len(x),kind=kind,origin='Original synthesis via generate.py',sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**extra)
    return x
def sin(p):return np.sin(2*np.pi*p)
def noise(t,hz):return sosfilt(butter(2,hz,'high',fs=R,output='sos'),rng.normal(size=len(t)))
kits={}
for k,(kit,f) in enumerate(zip(['Ember','Glass','Dust'],[49,57,43])):
    t=np.arange(R//2)/R
    exp=np.exp
    a=sin(f*t+2.4*(1-exp(-t*75)))
    n=noise(t,1400+k*500)
    h=noise(t,7200)
    drum=[np.tanh(1.6*a)*exp(-t*(9+k*1.5))+.13*n*exp(-300*t),
    (.66*sin((180+20*k)*t)+.26*sin(334*t))*exp(-27*t)+n*exp(-16*t)*.48,
    h*exp(-t*(55+10*k)),h*exp(-11*t),
    n*sum(np.where(t>=d,exp(-40*(t-d)),0) for d in [0,.011,.023])+.22*n*exp(-12*t),
    (sin((435+30*k)*t)+.6*sin(681*t))*exp(-55*t)]
    kits[kit]={}
    for label,x,g in zip(['kick','snare','hat','open','clap','rim'],drum,[.75,.58,.27,.24,.46,.33]):
        name=kit+'-'+label
        kits[kit][label]=save(name,x,g,'drums',kit=kit,role=label)
tones={'Sub':[1,.25,.08],'Bell':[1,.16,.29,.08,.11],'Reed':[1,.45,.17,.14],'Velvet':[1,.1,.07]}
def note(m,d,tone):
    t=np.arange(round(R*d))/R
    phase=440*2**((m-69)/12)*t
    return sum(a*sin(phase*(j+1)) for j,a in enumerate(tones[tone]))*(1-exp(-400*t))*exp(-t*(4 if tone=='Bell' else 1.7))*np.minimum(1,(d-t)*33)
for tone in tones:save(tone,note(36 if tone=='Sub' else 60,1.5,tone),.56,'tones',rootMidi=36 if tone=='Sub' else 60)
patterns=[]
for i,(title,bpm,kit,kick,hat) in enumerate([
('Lantern',90,'Ember','0 6 10','0 2 4 6 8 10 12 14'),
('Tide',120,'Glass','0 4 8 12','2 6 10 14'),
('Porch',84,'Dust','0 3 9 11','0 2 5 6 8 10 13 14'),
('Relay',132,'Glass','0 7 10','0 2 4 6 8 10 11 12 14 15'),
('Bloom',100,'Ember','0 5 8 11','0 3 4 7 8 11 12 15'),
('Drift',75,'Dust','0 10 13','0 2 4 6 7 8 10 12 14')]):
    beat=60/bpm
    L=round(R*beat*4)
    def add(buf,x,s,g):
        ix=(round(s*beat*R/4)+np.arange(len(x)))%len(buf)
        buf[ix]+=x*g
    if i<3:
        melody=np.zeros(2*L)
        for step,chord in zip([0,6,16,22],[[57,60,64,71],[55,59,64],[53,57,60,64],[55,59,62,69]]):
            for m in chord:add(melody,note(m,beat*1.3,['Velvet','Bell','Reed'][i]),step,.32)
        for s,m in [(3,76),(10,72),(14,71),(19,69),(26,71),(29,74)]:add(melody,note(m,beat*.65,'Bell'),s,.5)
        loop=save(title,melody,.47,'loops',bpm=bpm,bars=2,key='A minor')
    rows={'kick':kick,'hat':hat,'snare':'4 12' if i!=3 else '8','rim':['3 15','7 15','6 14','3 14','2 10','5 15'][i]}
    events=[]
    mix=np.zeros(L)
    for role,steps in rows.items():
        for j,s in enumerate(map(int,steps.split())):
            v=.62 if role=='hat' and j%2 else .9
            events.append(dict(asset=kit+'-'+role,step=s,velocity=v))
            add(mix,kits[kit][role],s,v)
    patterns.append(dict(name=title,bpm=bpm,kit=kit,steps=16,events=events,suggestedLoop=title if i<3 else None))
    if i==0:
        demo=np.tile(mix,8)
        demo[2*L:]+=np.tile(loop,3)*.82
        for b in range(2,8):
            for s,m in [(0,33 if b%2==0 else 29),(6,40 if b%2==0 else 31)]:add(demo,note(m,beat*1.4,'Sub'),b*16+s,.34)
        save('Lantern-demo',demo,.88,'preview')
        del assets['Lantern-demo']
from presets import apply_presets
patterns=apply_presets(patterns)
Path('catalog.json').write_text(json.dumps(dict(version=1,sampleRate=R,assets=assets,patterns=patterns),indent=2)+'\n')
