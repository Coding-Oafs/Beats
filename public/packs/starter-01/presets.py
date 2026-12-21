"""Original drum-pattern additions to the starter pack, using existing WAVs."""
import json
from pathlib import Path
GENRES={
    'Lantern':'Boom bap','Tide':'House','Porch':'Lo-fi',
    'Relay':'Breakbeat','Bloom':'Funk','Drift':'Downtempo'
}
RECIPES=[
    ('Dusk',76,'Dust','Trap',{'kick':'0 7 10 14','snare':'8','hat':'0 2 4 6 8 10 12 13 14 15','open':'6 14','rim':'3 11'}),
    ('Circuit',124,'Glass','House',{'kick':'0 4 8 12','clap':'4 12','hat':'0 3 4 7 8 11 12 15','open':'2 6 10 14','rim':'6 15'}),
    ('Neon',145,'Glass','Garage',{'kick':'0 6 10 13','snare':'4 12','hat':'1 3 6 7 9 11 14 15','open':'2 10','rim':'5 13'}),
    ('Afterglow',92,'Ember','Boom bap',{'kick':'0 3 8 10 14','snare':'4 12','hat':'0 2 3 6 8 10 11 14','rim':'7 15','clap':'12'}),
    ('Rush',168,'Glass','Drum & bass',{'kick':'0 10','snare':'4 12','hat':'0 1 2 6 7 8 9 10 14 15','open':'2 10','rim':'3 11 15'}),
    ('Mosaic',108,'Ember','Funk',{'kick':'0 3 6 9 11','snare':'4 12','hat':'0 2 5 6 8 10 13 14','open':'7 15','rim':'2 7 10 15','clap':'12'}),
]
def apply_presets(patterns):
    originals=[p for p in patterns if p['name'] in GENRES]
    for p in originals:p['genre']=GENRES[p['name']]
    for name,bpm,kit,genre,rows in RECIPES:
        events=[]
        for role,steps in rows.items():
            for i,step in enumerate(map(int,steps.split())):
                velocity=(.56 if i%2 else .75) if role=='hat' else (.52 if role=='rim' else .88)
                events.append(dict(asset=kit+'-'+role,step=step,velocity=velocity))
        originals.append(dict(name=name,bpm=bpm,kit=kit,genre=genre,steps=16,events=events,suggestedLoop=None))
    return originals
if __name__=='__main__':
    p=Path(__file__).with_name('catalog.json')
    data=json.loads(p.read_text())
    data['patterns']=apply_presets(data['patterns'])
    p.write_text(json.dumps(data,indent=2)+'\n')
