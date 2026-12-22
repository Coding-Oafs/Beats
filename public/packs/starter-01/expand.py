"""Append original instruments, kits and genre templates without altering existing assets."""
import hashlib, json, math
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
R=44100
rng=np.random.default_rng(40404)
root=Path(__file__).parent
catalog=root/'catalog.json'
data=json.loads(catalog.read_text())
def save(name,x,kind,target=.55,**extra):
    x=np.asarray(x,dtype=np.float64);fade=min(len(x)//4,220)
    x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
    x*=target/max(1e-6,np.max(np.abs(x)))
    slug=name.replace(' ','-')
    path=root/kind/(slug+'.wav')
    path.parent.mkdir(exist_ok=True)
    wavfile.write(path,R,np.rint(x*32767).astype('<i2'))
    data['assets'][name]=dict(path=str(path.relative_to(root)),frames=len(x),kind=kind,origin='Original synthesis via expand.py',sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**extra)
def sin(x):return np.sin(2*np.pi*x)
def wave(m,t,partials):
    f=440*2**((m-69)/12)
    return sum(a*sin(f*t*(j+1)) for j,a in enumerate(partials) if f*(j+1)<R*.45)
def make_tone(name,m,d,partials,attack,decay,family,style='add'):
    t=np.arange(round(R*d))/R;f=440*2**((m-69)/12)
    x=wave(m,t,partials)
    if style=='fm':x=np.sin(2*np.pi*f*t+2.2*np.exp(-t*3)*sin(f*2*t))+.16*x
    if style=='detune':x=.58*x+.24*wave(m,t*1.003,partials)+.24*wave(m,t*.997,partials)
    if style=='pluck':x+=.16*rng.standard_normal(len(t))*np.exp(-t*90)
    if style=='acid':x=np.tanh(2.3*x)*(.8+.2*sin(t*3))
    env=(1-np.exp(-t/attack))*np.exp(-t*decay)*np.minimum(1,(d-t)*10)
    save(name,x*env,'tones',rootMidi=m,family=family)
for args in [
 ('FM Keys',60,1.7,[1,.25,.15],.008,2.1,'Keys','fm'),
 ('Mellow Piano',60,1.6,[1,.52,.24,.13,.09],.006,2.8,'Keys','add'),
 ('Organ',60,1.25,[1,.63,.08,.3,.09,.15],.018,.4,'Keys','add'),
 ('Glass Pluck',60,.85,[1,.5,.18,.12,.09],.003,5.2,'Pluck','pluck'),
 ('Chime',72,1.3,[1,.12,.45,.15,.08],.005,3.2,'Pluck','fm'),
 ('Saw Lead',60,1.35,[1,.5,.33,.25,.2,.16,.14,.125],.012,.8,'Lead','detune'),
 ('Warm Pad',60,1.8,[1,.45,.12,.07],.09,.45,'Pad','detune'),
 ('String Pad',60,1.8,[1,.5,.3,.2,.12,.08],.08,.65,'Pad','detune'),
 ('Electric Bass',36,1.2,[1,.5,.23,.1,.07],.008,2.2,'Bass','pluck'),
 ('Acid Bass',36,1.1,[1,.6,.33,.2,.16,.13],.004,1.7,'Bass','acid'),
]:make_tone(*args)
for k,(kit,f) in enumerate([('Pulse',52),('Noir',46)]):
    t=np.arange(R//2)/R;n=rng.normal(size=len(t));bright=sosfilt(butter(2,2200 if k==0 else 1300,'high',fs=R,output='sos'),n)
    hat=sosfilt(butter(2,7000 if k==0 else 5200,'high',fs=R,output='sos'),rng.normal(size=len(t)))
    kick=np.tanh((1.5+k*.4)*sin(f*t+3.6*(1-np.exp(-t*70))))*np.exp(-t*(8+k*2))+.1*bright*np.exp(-t*150)
    snare=(.42*sin((184-25*k)*t)+.17*sin(338*t))*np.exp(-t*24)+.55*bright*np.exp(-t*(17-k*4))
    clap=sum(np.where(t>=d,bright*np.exp(-np.maximum(0,t-d)*45),0) for d in [0,.009,.019,.028])+.18*bright*np.exp(-t*10)
    rim=(sin((720-100*k)*t)+.24*sin(990*t))*np.exp(-t*65)
    for role,x,g in zip(['kick','snare','hat','open','clap','rim'],[kick,snare,hat*np.exp(-t*(63-k*14)),hat*np.exp(-t*(9+k*3)),clap,rim],[.78,.61,.28,.27,.46,.32]):
        save(kit+'-'+role,x,'drums',g,kit=kit,role=role)
recipes=[
 ('Mirage',110,'Pulse','Afrobeats','Glass Pluck','Electric Bass','groove',9,'minor',{'kick':'0 3 6 10 14','snare':'4 12','hat':'0 2 5 7 8 10 13 15','rim':'3 7 11 14','open':'6 14'}),
 ('Lowlight',74,'Noir','Trip-hop','Mellow Piano','Electric Bass','laidback',2,'minor',{'kick':'0 6 11','snare':'4 12','hat':'0 2 5 8 10 13 15','rim':'7 15'}),
 ('Horizon',112,'Pulse','Synthwave','Saw Lead','Acid Bass','groove',0,'minor',{'kick':'0 4 8 12','snare':'4 12','hat':'0 2 4 6 8 10 12 14','open':'2 6 10 14','clap':'4 12'}),
 ('Solstice',94,'Noir','Reggaeton','FM Keys','Electric Bass','groove',7,'minor',{'kick':'0 4 8 12','snare':'3 6 11 14','hat':'0 2 4 6 8 10 12 14','rim':'7 15'}),
 ('Overpass',140,'Pulse','Dubstep','Saw Lead','Acid Bass','busy',2,'minor',{'kick':'0 6 10','snare':'8','hat':'0 2 3 6 7 10 11 14 15','open':'6 14'}),
 ('Prism',128,'Pulse','Disco','Organ','Electric Bass','groove',5,'major',{'kick':'0 4 8 12','clap':'4 12','hat':'0 2 4 6 8 10 12 14','open':'2 6 10 14','rim':'3 7 11 15'}),
 ('Cloudroom',68,'Noir','Ambient','Warm Pad','Sub','laidback',0,'major',{'kick':'0 8','hat':'4 10 14','rim':'12','open':'6'}),
 ('Bounce',150,'Pulse','Jersey club','Chime','Acid Bass','busy',5,'minor',{'kick':'0 4 8 11 14','clap':'4 12','hat':'0 2 6 8 10 14','rim':'3 7 11 15'}),
]
names={r[0] for r in recipes}
data['patterns']=[p for p in data['patterns'] if p['name'] not in names]
for name,bpm,kit,genre,instrument,bass,feel,k,mode,rows in recipes:
    events=[]
    for role,steps in rows.items():
        for i,step in enumerate(map(int,steps.split())):
            velocity=(.54 if i%2 else .78) if role=='hat' else (.52 if role=='rim' else .88)
            events.append(dict(asset=kit+'-'+role,step=step,velocity=velocity))
    data['patterns'].append(dict(name=name,bpm=bpm,kit=kit,genre=genre,steps=16,events=events,suggestedLoop=None,instrument=instrument,bassInstrument=bass,feel=feel,key={'root':k,'mode':mode}))
catalog.write_text(json.dumps(data,indent=2)+'\n')
