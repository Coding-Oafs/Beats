// Original editable musical patterns. No audio downloads, services or randomness at playback.
import type {Hit,Pattern,MusicalKey,Preset} from './model.ts';
export const drumRoles=['kick','snare','hat','open','clap','rim'] as const;
export type DrumRole=typeof drumRoles[number];
export type MelodyLayer=`melody-${number}`;
export const isMelodyLayer=(id:string):id is MelodyLayer=>/^melody-[1-8]$/.test(id);
export const isPitchedTrack=(id:string)=>['tone','bass','chords'].includes(id)||isMelodyLayer(id);
export type Part='drums'|DrumRole|'bass'|'tone'|'chords'|MelodyLayer;
export const partNames:Record<string,string>={drums:'Full drums',kick:'Kick',snare:'Snare',hat:'Closed hat',open:'Open hat',clap:'Clap',rim:'Percussion',bass:'Bass',tone:'Melody',chords:'Chords'};
export const partIds=Object.keys(partNames) as Part[];
export const partTracks=(part:Part):string[]=>part==='drums'?[...drumRoles]:[part];
const intervals={minor:[0,2,3,5,7,8,10],major:[0,2,4,5,7,9,11],pentatonic:[0,3,5,7,10]};
const note=(key:MusicalKey,octave:number,degree:number)=>12*(octave+1)+key.root+12*Math.floor(degree/intervals[key.mode].length)+intervals[key.mode][((degree%intervals[key.mode].length)+intervals[key.mode].length)%intervals[key.mode].length];
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const unique=(xs:number[])=>[...new Set(xs)].sort((a,b)=>a-b);
export const progressions=[
 {id:'lift',name:'Lift · I–V–vi–IV',degrees:[0,4,5,3]},
 {id:'night',name:'Night · i–VI–III–VII',degrees:[0,5,2,6]},
 {id:'soul',name:'Soul · ii–V–I–I',degrees:[1,4,0,0]},
 {id:'return',name:'Return · I–IV–V–I',degrees:[0,3,4,0]},
 {id:'tension',name:'Tension · i–iv–VI–V',degrees:[0,3,5,4]},
 {id:'drift',name:'Drift · i–VII–i–VI',degrees:[0,6,0,5]},
 {id:'bright',name:'Bright · I–iii–IV–V',degrees:[0,2,3,4]},
 {id:'pedal',name:'Pedal · I–I–I–I',degrees:[0,0,0,0]},
 {id:'turn',name:'Turnaround · vi–IV–I–V',degrees:[5,3,0,4]},
 {id:'blues',name:'Bluesy · I–IV–I–V',degrees:[0,3,0,4]},
] as const;
export const defaultHarmony=(key:MusicalKey)=>key.mode==='major'?'lift':'night';
const roots=(id:string)=>progressions.find(x=>x.id===id)?.degrees||progressions[1].degrees;
type DrumGrid=number[][];
type Groove={id:string;name:string;genre:string;bpm:number;swing:number;grid:DrumGrid;bass:number;lead:number;chords:number;harmony:string};
// Kick/snare/hat/open/clap/rim. Different backbeats, syncopations, densities and pocket.
const grids:[string,string,number,number,DrumGrid,number,number,number,string][]=[
 ['Lo-fi pocket','Lo-fi',76,.44,[[0,7,10],[4,12],[0,2,5,8,10,13],[14],[],[3,15]],4,2,4,'soul'],
 ['Trap bounce','Trap',142,.08,[[0,3,7,10,15],[8],[0,2,4,6,8,10,12,13,14,15],[11],[8],[6,14]],0,5,5,'night'],
 ['Two-step','UK garage',132,.42,[[0,6,10,15],[4,12],[2,5,8,11,14],[6,14],[12],[3,9,13]],2,7,1,'turn'],
 ['Afro sync','Afrobeats',110,.16,[[0,6,11],[4,14],[0,3,6,8,11,14],[10],[],[2,5,9,12,15]],5,8,2,'return'],
 ['Night drive','Synthwave',104,.03,[[0,4,8,12],[4,12],[0,2,4,6,8,10,12,14],[6,14],[12],[]],1,3,0,'night'],
 ['Air & space','Ambient',68,.04,[[0],[12],[4,12],[],[],[7]],3,0,3,'drift'],
 ['Pocket funk','Funk',112,.18,[[0,3,7,8,13],[4,12],[0,1,3,4,6,7,8,10,11,12,14,15],[6,14],[],[2,9,15]],6,9,2,'blues'],
 ['Disco floor','Disco',118,.10,[[0,4,8,12],[4,12],[0,4,8,12],[2,6,10,14],[4,12],[7,15]],7,4,1,'lift'],
 ['Velvet swing','R&B',90,.25,[[0,5,10],[4,12],[0,3,6,8,11,14],[],[12],[7,15]],8,6,4,'soul'],
 ['Epic pulse','Cinematic',82,.02,[[0,8,14],[12],[0,4,8,12],[15],[],[6,10]],3,10,3,'tension'],
 ['Club skip','Jersey club',150,.02,[[0,3,6,8,10,13,15],[4,12],[2,6,10,14],[14],[4,12],[7,11]],9,11,5,'pedal'],
 ['Dembow','Reggaeton',96,.10,[[0,4,8,12],[6,14],[0,2,4,6,8,10,12,14],[10],[6,14],[3,11]],10,8,2,'drift'],
 ['Machine pulse','Techno',135,0,[[0,4,8,12],[12],[1,3,5,7,9,11,13,15],[2,6,10,14],[4,12],[7,11,15]],11,12,5,'pedal'],
 ['House shuffle','House',124,.16,[[0,4,8,12],[4,12],[1,5,9,13],[2,6,10,14],[4,12],[3,11]],7,3,1,'lift'],
 ['Dusty break','Boom bap',93,.28,[[0,3,8,11],[4,12],[0,2,4,7,8,10,12,15],[14],[],[6,13]],4,13,4,'soul'],
 ['Half-time quake','Dubstep',140,.02,[[0,6,10],[8],[0,2,5,7,10,13,14],[15],[8],[3,12]],0,14,5,'tension'],
 ['Jazz brush','Jazz',108,.52,[[0,10],[4,12],[0,3,4,7,8,11,12,15],[],[],[2,6,14]],12,15,6,'soul'],
 ['Odd angles','Experimental',116,.25,[[0,5,9,14],[3,11],[1,4,7,10,13],[8],[15],[2,6,12]],13,16,7,'drift'],
 ['Clave motion','Latin',102,.10,[[0,6,8,14],[4,12],[0,2,5,8,10,13],[6,14],[12],[0,3,6,10,12]],5,17,6,'return'],
 ['Slow motion','Downtempo',84,.20,[[0,9],[4,12],[2,6,10,14],[11],[],[7,14]],14,18,3,'night'],
 ['High-speed break','Drum & bass',174,.06,[[0,5,10],[4,12],[0,2,3,6,8,10,11,14],[7,15],[12],[3,9,15]],15,19,2,'tension'],
 ['Motorik','Indie',126,.04,[[0,4,8,10,12],[4,12],[0,2,4,6,8,10,12,14],[15],[],[6,14]],1,20,0,'bright'],
 ['Bossa sway','Bossa nova',112,.20,[[0,6,8,14],[3,10],[0,2,4,6,8,10,12,14],[],[],[0,3,7,10,14]],12,17,6,'soul'],
 ['Breakbeat switch','Breakbeat',128,.12,[[0,6,10,13],[4,12],[0,2,4,6,9,11,14],[7,15],[12],[3,8,15]],2,13,2,'turn'],
];
export const grooves:Groove[]=grids.map(([name,genre,bpm,swing,grid,bass,lead,chords,harmony],i)=>({id:'groove-'+i,name,genre,bpm,swing,grid,bass,lead,chords,harmony}));
type Phrase={name:string;steps:number[];degrees:number[];lengths:number[];description:string};
const phrase=(name:string,steps:number[],degrees:number[],lengths:number[],description:string):Phrase=>({name,steps,degrees,lengths,description});
export const bassPhrases=[
 phrase('808 glide pulse',[0,6,11,15],[0,0,4,-1],[6,3,3,1],'Long low notes with a turnaround'),
 phrase('Driving eighths',[0,2,4,6,8,10,12,14],[0,0,0,0,4,0,4,0],[2],'Steady motor rhythm'),
 phrase('Offbeat bounce',[2,6,10,14],[0,0,4,2],[2],'Space for the kick'),
 phrase('Long foundation',[0,8],[0,0],[8,7],'Spacious sustained roots'),
 phrase('Broken pocket',[0,3,7,10,14],[0,0,2,4,-1],[3,2,2,3,2],'Syncopated low end'),
 phrase('Afro answer',[0,5,8,11,15],[0,4,0,2,4],[3,2,2,2,1],'Call and response'),
 phrase('Funk octave',[0,2,3,6,8,11,12,15],[0,7,0,4,0,6,2,4],[2,1,2,2,2,1,2,1],'Octave jumps and ghost notes'),
 phrase('Disco lift',[0,2,4,6,8,10,12,14],[0,7,0,7,0,7,4,7],[2],'Octave bounce'),
 phrase('Soul walk',[0,4,7,8,12,15],[0,2,3,4,2,-1],[4,3,1,4,3,1],'Walks into next chord'),
 phrase('Jersey skips',[0,3,6,8,10,13,15],[0,0,4,0,0,4,-1],[2,2,2,1,2,1,1],'Punchy triplet-like skips'),
 phrase('Dembow low',[0,4,6,10,12,14],[0,0,4,0,0,2],[3,2,2,2,2,2],'Syncopated root/fifth'),
 phrase('Rolling sixteenths',[1,2,3,5,6,7,9,10,11,13,14,15],[0,0,4,0,2,0,0,4,0,2,4,0],[1],'Fast dance engine'),
 phrase('Walking quarter',[0,4,8,12],[0,2,4,6],[4],'Harmonic walking line'),
 phrase('Broken signal',[0,5,9,14],[0,6,2,4],[2,3,1,2],'Angular accents'),
 phrase('Sub drift',[0,11],[0,-2],[10,4],'Deep, sparse movement'),
 phrase('Reese runner',[0,3,6,8,11,14],[0,4,0,2,0,6],[3,3,2,3,3,2],'Restless bass rhythm'),
 phrase('Root fifth',[0,4,8,12],[0,4,0,4],[3],'Classic driving bass'),
 phrase('Anticipation',[0,6,12,15],[0,2,4,-1],[5,4,2,1],'Pickup into next bar'),
];
export const leadPhrases=[
 phrase('Slow bloom',[0,8],[2,4],[7,7],'Long expressive notes'),
 phrase('Three-note hook',[0,3,8,11,14],[0,2,4,2,0],[3,2,3,2,2],'Memorable repeating motif'),
 phrase('Late-night motif',[2,6,10,15],[4,2,1,0],[3,3,4,1],'Behind the beat'),
 phrase('Neon arpeggio',[0,2,4,6,8,10,12,14],[0,2,4,7,4,2,4,6],[2],'Rising and falling arpeggio'),
 phrase('Octave sparkle',[0,4,6,8,12,14],[0,7,4,2,7,4],[4,2,2,4,2,2],'Big interval jumps'),
 phrase('Trap bell',[0,3,7,10,13,15],[4,2,0,4,1,2],[2,2,2,2,2,1],'Short icy notes'),
 phrase('Soul answer',[1,5,8,12],[2,4,6,4],[3,3,3,4],'Bent call-and-response feel'),
 phrase('Garage stabs',[2,5,9,12,14],[2,4,2,6,4],[2,1,2,2,2],'Offbeat syncopation'),
 phrase('Afro pluck',[0,3,6,10,13],[0,4,2,4,6],[2,2,1,2,2],'Interlocking rhythmic motif'),
 phrase('Funk lick',[1,3,6,7,10,12,15],[0,2,4,2,6,4,2],[1,2,1,1,2,2,1],'Perky syncopation'),
 phrase('Cinematic rise',[0,4,8,12],[0,2,4,7],[4],'Climbing melody'),
 phrase('Club chant',[0,3,6,8,10,13,15],[4,4,2,4,4,2,0],[1],'Rhythmic repeated note'),
 phrase('Mechanical sequence',[1,3,5,7,9,11,13,15],[0,4,2,6,0,4,1,2],[1],'Eight offbeat pulses'),
 phrase('Dusty keys',[0,5,8,11],[2,4,6,2],[4,3,2,4],'Loose melodic phrase'),
 phrase('Half-time riff',[0,6,10,14],[0,0,4,-1],[5,2,3,2],'Heavy low-register riff'),
 phrase('Jazz pickup',[1,4,7,9,12,15],[2,3,4,6,4,1],[2,3,1,2,2,1],'Swing-friendly contour'),
 phrase('Fractured melody',[0,5,7,11,14],[0,6,1,5,2],[3,1,3,2,2],'Unusual intervals'),
 phrase('Latin answer',[0,3,6,8,10,13],[4,2,0,2,4,6],[2,2,2,2,2,3],'Clave-inspired rhythm'),
 phrase('Float',[3,9,13],[4,2,6],[4,3,3],'Sparse airy hook'),
 phrase('Break runner',[0,2,3,6,8,10,11,14],[0,4,2,4,7,4,2,6],[2,1,2,2,2,1,2,2],'Fast looping phrase'),
 phrase('Indie singalong',[0,4,7,8,12],[0,2,4,4,2],[4,3,1,4,4],'Simple memorable shape'),
 phrase('Question & answer',[0,2,6,9,12,15],[0,2,4,4,2,-1],[2,3,2,2,2,1],'Two complementary motifs'),
 phrase('One-note rhythm',[0,1,4,7,10,11,14],[0,0,0,0,2,0,4],[1,2,2,1,1,2,2],'Rhythm drives the melody'),
 phrase('Descending hook',[0,3,6,8,11,14],[7,4,2,4,1,0],[3,2,2,3,2,2],'Descending call and response'),
];
const chordShapes=[
 phrase('Held triads',[0],[0,2,4],[16],'One long chord per bar'),
 phrase('Offbeat stabs',[2,6,10,14],[0,2,4],[2],'Bright rhythmic chord chops'),
 phrase('Syncopated voicings',[0,6,11],[0,2,4],[4,3,3],'Broken chord accents'),
 phrase('Floating pads',[0,8],[0,2,4,6],[8,8],'Slow seventh chords'),
 phrase('Soul sevenths',[0,5,10,14],[0,2,4,6],[4,3,3,2],'Warm extended harmony'),
 phrase('Power stabs',[0,4,8,12],[0,4,7],[2],'Open fifths and octaves'),
 phrase('Jazz comp',[1,4,10,13],[0,2,4,6],[2,3,2,2],'Syncopated seventh chords'),
 phrase('Odd stabs',[3,7,12,15],[0,2,4],[3,2,2,1],'Unexpected accents'),
 phrase('Half-bar swell',[1,9],[0,2,4],[7,7],'Wide sustained triads'),
 phrase('Clipped keys',[0,3,6,10,13],[0,2,4],[1,2,1,2,1],'Fast chord rhythm'),
 phrase('Sparse answer',[4,12],[0,2,4,6],[4,4],'Leave space for melody'),
 phrase('Arpeggiated chords',[0,2,4,6,8,10,12,14],[0,2,4],[2],'Broken chord voicing'),
];
export type PartChoice={id:string;name:string;description:string;genre?:string};
const phraseList=(part:Part)=>part==='bass'?bassPhrases:(part==='tone'||isMelodyLayer(part))?leadPhrases:chordShapes;
const isDrum=(part:Part)=>part==='drums'||drumRoles.includes(part as DrumRole);
const extraRhythms=[['Four on the floor',[0,4,8,12]],['Backbeat',[4,12]],['Half time',[8]],['Offbeat',[2,6,10,14]],['Eighths',[0,2,4,6,8,10,12,14]],['Sixteenths',Array.from({length:16},(_,i)=>i)],['Tresillo',[0,6,12]],['Clave',[0,3,6,10,12]],['Gallop',[0,3,4,7,8,11,12,15]],['Sparse',[0]],['Pickup',[7,15]],['Silence',[]]] as const;
export function choicesFor(part:Part):PartChoice[]{
 if(isDrum(part))return [...grooves.map(g=>({id:g.id,name:g.name,description:g.genre+' · '+g.bpm+' BPM',genre:g.genre})),...(part==='drums'?[]:extraRhythms.map(([name,steps],i)=>({id:'rhythm-'+i,name,description:steps.length+' hits each bar'})))];
 return phraseList(part).map((p,i)=>({id:'phrase-'+i,name:p.name,description:p.description}));
}
export function grooveHits(g:Groove,bars:number,variant=0):Hit[]{
 const hits:Hit[]=[];
 for(let b=0;b<bars;b++)g.grid.forEach((steps,i)=>{
  let grid=[...steps];const last=b%2===1;
  // Preserve the style but change actual note placements in the alternate version and second bar.
  if(variant===1){if(i===0&&grid.length>1)grid=grid.filter((_,j)=>j!==1);if(i===2)grid=grid.filter((_,j)=>j%2===0);if(i===4)grid=[];if(i===5&&last)grid.push(15)}
  if(variant===2){if(i===0)grid.push(last?14:11);if(i===2)grid.push(3,7,13,15);if(i===5)grid.push(last?14:9,15);if(i===3)grid.push(6)}
  if(last){if(i===0&&grid.length>1&&g.genre!=='House'&&g.genre!=='Techno'&&g.genre!=='Disco')grid[grid.length-1]=(grid[grid.length-1]+2)%16;if(i===5&&grid.length)grid.push(15)}
  for(const s of unique(grid))hits.push({trackId:drumRoles[i],step:b*16+s,velocity:i===0?(s%4===0?.88:.73):i===1?.78:i===4?.55:clamp(.36+(s%4===0?.22:.05)+((s+i+b)%3)*.045,.2,.82)});
 });return hits;
}
export function partHits(part:Part,id:string,bars:number,key:MusicalKey,harmony=defaultHarmony(key),variant=0):Hit[]{
 if(isMelodyLayer(part))return partHits('tone',id,bars,key,harmony,variant).map(h=>({...h,trackId:part}));
 const tracks=partTracks(part);
 if(isDrum(part)){
  const groove=grooves.find(g=>g.id===id);
  if(groove)return grooveHits(groove,bars,variant).filter(h=>tracks.includes(h.trackId));
  const rhythm=extraRhythms[Number(id.replace('rhythm-',''))];if(!rhythm||part==='drums')return [];
  return Array.from({length:bars},(_,b)=>rhythm[1].map(s=>({trackId:part,step:b*16+s,velocity:s%4===0?.84:.58}))).flat();
 }
 const arr=phraseList(part),p=arr[Number(id.replace('phrase-',''))];if(!p)return [];
 const chordRoots=roots(harmony),hits:Hit[]=[];
 for(let b=0;b<bars;b++){
  // One-bar loops stay on their first chord; two-bar patterns use two chords per bar for a complete turnaround.
  const steps=part==='chords'&&bars===2&&!p.steps.some(x=>x>=8)?[...p.steps,8]:p.steps;
  steps.forEach((s,i)=>{const root=chordRoots[(b*(bars===2?2:1)+(bars===2&&s>=8?1:0))%chordRoots.length],until=bars===2?(s<8?8:16):16;
   const length=clamp(p.lengths[i%p.lengths.length],1,until-s),velocity=part==='chords'?.45:part==='bass'?(i===0?.77:.61):i===0?.72:.53+(i%3)*.05;
   const degrees=part==='chords'?(id==='phrase-11'?[p.degrees[i%p.degrees.length]]:p.degrees):[p.degrees[(i+(b%2===1&&part==='tone'?1:0))%p.degrees.length]];
   for(const d of degrees){let midi=note(key,part==='bass'?1:part==='chords'?3:4,root+d);if(part==='bass')while(midi>48)midi-=12;else if(part==='chords')while(midi>84)midi-=12;else while(midi>84)midi-=12;
    hits.push({trackId:part,step:b*16+s,midi,lengthSteps:length,velocity:part==='chords'?velocity/Math.sqrt(degrees.length):velocity})}
  });
 }
 return hits;
}
export function replacePart(pattern:Pattern,part:Part,hits:Hit[]):Pattern{
 const lanes=partTracks(part),untouched=pattern.hits.filter(h=>!lanes.includes(h.trackId)),next=hits.filter(h=>lanes.includes(h.trackId)&&h.step>=0&&h.step<pattern.bars*16);
 if(untouched.length+next.length>2048)throw Error('Pattern has too many notes. Shorten one part first.');
 return {...pattern,hits:[...untouched,...next]};
}
export function mutatePart(pattern:Pattern,part:Part,key:MusicalKey,strength:'subtle'|'bold',seed:number,harmony=pattern.harmony||defaultHarmony(key)):Pattern{
 const lanes=partTracks(part),current=pattern.hits.filter(h=>lanes.includes(h.trackId)),choices=choicesFor(part);
 let state=seed>>>0;const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const sig=(hits:Hit[])=>hits.map(h=>h.trackId+':'+h.step+':'+(h.midi??'')).sort().join('|');
 if(strength==='bold'||!current.length){const distinct=choices.map(c=>partHits(part,c.id,pattern.bars,key,harmony)).filter(h=>h.length&&sig(h)!==sig(current));return replacePart(pattern,part,distinct[Math.floor(rng()*distinct.length)]||current)}
 // Keep the motif, accents and most onsets. Shift one non-downbeat hit and optionally change a pitch.
 const next=current.map(h=>({...h})),n=next.findIndex((h,i)=>h.step%4!==0&&i>=Math.floor(rng()*Math.max(1,next.length/2)));
 const j=n<0?Math.max(0,Math.floor(rng()*next.length)):n,h=next[j];
 if(h){const step=h.step+(h.step%16===15?-1:1);if(step<pattern.bars*16&&!next.some((t,i)=>i!==j&&t.trackId===h.trackId&&t.step===step&&t.midi===h.midi)){h.step=step;if(h.lengthSteps)h.lengthSteps=Math.min(h.lengthSteps,pattern.bars*16-step)}h.velocity=clamp(h.velocity*.85+.035,.05,1);if((part==='tone'||part==='bass'||isMelodyLayer(part))&&h.midi!==undefined){const delta=rng()<.5?-1:1;for(let n=1;n<=3;n++){const midi=h.midi+delta*n;if(midi>=0&&midi<=127&&intervals[key.mode].includes((midi-key.root+120)%12)&&!next.some((t,i)=>i!==j&&t.step===h.step&&t.midi===midi)){h.midi=midi;break}}}}
 return replacePart(pattern,part,next.map((h,i)=>i===j?h:{...h,velocity:clamp(h.velocity*(.96+rng()*.08),.05,1)}));
}
export type PresetParts={groove:string;variant:number;bass:string;lead:string;chords:string;harmony:string;swing:number};
export function presetParts(genre:string,name:string,variant=0):PresetParts{
 const alias:Record<string,string>={'Hip-hop':'Boom bap','Hip Hop':'Boom bap','Chillhop':'Lo-fi','Pop':'Indie','Electronic':'Synthwave','Rock':'Indie','Dance':'House','Drum and bass':'Drum & bass'};
 const g=grooves.find(g=>g.genre.toLowerCase()===(alias[genre]||genre).toLowerCase())||grooves[Math.abs([...name].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),0))%grooves.length];
 const bass=[g.bass,(g.bass+5)%bassPhrases.length,(g.bass+9)%bassPhrases.length][variant%3];
 const lead=[g.lead,(g.lead+7)%leadPhrases.length,(g.lead+13)%leadPhrases.length][variant%3];
 const chords=[g.chords,(g.chords+3)%chordShapes.length,(g.chords+6)%chordShapes.length][variant%3];
 return {groove:g.id,variant,bass:'phrase-'+bass,lead:'phrase-'+lead,chords:'phrase-'+chords,harmony:variant===1?'drift':variant===2?'turn':g.harmony,swing:g.swing};
}
export function presetNoteHits(preset:Preset,bars:number,key:MusicalKey,withChords:boolean):Hit[]{
 const r=preset.parts||presetParts(preset.genre||'',preset.name,[...preset.name].reduce((n,c)=>n+c.charCodeAt(0),0)%3);
 return [...partHits('bass',r.bass,bars,key,r.harmony),...partHits('tone',r.lead,bars,key,r.harmony),...(withChords?partHits('chords',r.chords,bars,key,r.harmony):[])];
}
export type SavedPart={id:string;name:string;part:Part;bars:number;key:MusicalKey;hits:Hit[]};
export function capturePart(pattern:Pattern,part:Part,key:MusicalKey,name:string):SavedPart{
 const savedPart=isMelodyLayer(part)?'tone':part;
 return {id:crypto.randomUUID(),name:name.trim().slice(0,48)||partNames[savedPart]+' phrase',part:savedPart,bars:pattern.bars,key:{...key},hits:pattern.hits.filter(h=>partTracks(part).includes(h.trackId)).map(({trackId,step,velocity,midi,lengthSteps,timing})=>({trackId:isMelodyLayer(part)?'tone':trackId,step,velocity,...(midi!==undefined?{midi}:{}),...(lengthSteps!==undefined?{lengthSteps}:{}),...(timing!==undefined?{timing}:{})}))};
}
export function recallPart(saved:SavedPart,bars:number,key:MusicalKey):Hit[]{
 const delta=((key.root-saved.key.root+18)%12)-6,notes=intervals[key.mode],hits:Hit[]=[];
 for(let offset=0;offset<bars*16;offset+=saved.bars*16)for(const h of saved.hits){const step=h.step+offset;if(step>=bars*16)continue;let midi=h.midi;
 if(midi!==undefined){midi=clamp(midi+delta,0,127);if(key.mode!==saved.key.mode&&!notes.includes((midi-key.root+120)%12)){for(let shift=1;shift<3;shift++){if(midi+shift<=127&&notes.includes((midi+shift-key.root+120)%12)){midi+=shift;break}if(midi-shift>=0&&notes.includes((midi-shift-key.root+120)%12)){midi-=shift;break}}}}
 hits.push({...h,step,...(midi!==undefined?{midi}:{}),...(h.lengthSteps!==undefined?{lengthSteps:Math.min(h.lengthSteps,bars*16-step)}:{})})
 }return [...new Map(hits.map(h=>[h.trackId+':'+h.step+':'+(h.midi??''),h])).values()];
}
