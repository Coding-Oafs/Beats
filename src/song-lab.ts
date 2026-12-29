// Original editable patterns. No streaming, generated recordings or third-party service.
import {type Catalog,type Project,type Pattern,type Hit,type MusicalKey,fromPreset,makeTrack,uid,scaleNote} from './model.ts';
import {grooves,grooveHits,partHits,progressions,bassPhrases,leadPhrases,drumRoles} from './part-patterns.ts';
export type Palette='acoustic'|'hybrid'|'electronic';
export type Mood='bright'|'moody';
export type LabEnergy='chill'|'bounce'|'hype';
export type LabOptions={groove:string;palette:Palette;mood:Mood;energy:LabEnergy;root:number|null;bpm:number|null};
export type SongIdea={project:Project;hook:Pattern;description:string;instruments:string[];groove:string};
export const labDefaults:LabOptions={groove:'groove-3',palette:'hybrid',mood:'bright',energy:'bounce',root:null,bpm:null};
const pick=<T>(items:readonly T[],n:number)=>items[((n%items.length)+items.length)%items.length]!;
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const recordedLead=['Concert Flute','Clarinet','Solo Violin','Tenor Saxophone','Nylon Guitar','Oboe','Marimba','Trumpet','Steel String Guitar','Pizzicato Violin'];
const recordedChord=['Upright Piano','Nylon Guitar','Concert Harp','Viola Ensemble','Steel String Guitar'];
const recordedAnswer=['Cello Ensemble','Concert Flute','Clarinet','French Horn','Marimba','Bassoon','Pizzicato Violin'];
const electricLead=['Glass Pluck','Bell','FM Keys','Saw Lead','Chime','Reed'];
const electricChord=['Warm Pad','Velvet','Organ','String Pad','Mellow Piano'];
const electricBass=['Sub','Electric Bass','Acid Bass'];
const electricAnswer=['Chime','Glass Pluck','Reed','FM Keys','Bell'];
const firstNames={bright:['Sunlit','Peach','Golden','Dawn','Honey','Coral','Daybreak','Amber'],moody:['Midnight','Velvet','Indigo','Shadow','Afterglow','Moonlit','Dusk','Violet']};
const secondNames=['Motion','Current','Horizon','Echo','Pocket','Signal','Bloom','Orbit','Rhythm','Drift','Pulse','Trail'];
function chooseSound(c:Catalog,ids:readonly string[],n:number,recorded:boolean,fallback:string,exclude:string[]=[]){
 const valid=ids.filter(id=>c.assets[id]?.kind==='tones'&&!exclude.includes(id));if(valid.length)return pick(valid,n);
 const all=Object.keys(c.assets).filter(id=>c.assets[id].kind==='tones'&&!!c.assets[id].recorded===recorded&&!exclude.includes(id));return all.length?pick(all,n):fallback;
}
const section=(name:string,bars:number,hits:Hit[],harmony:string,color:string):Pattern=>({id:uid(),name,bars,hits:hits.map(h=>({...h})),harmony,color});
function closeNote(key:MusicalKey,degree:number,low:number,high:number){let midi=scaleNote(key,3,degree);while(midi<low)midi+=12;while(midi>high)midi-=12;return midi}
export function generateSongIdeas(c:Catalog,options:LabOptions,seed:number):SongIdea[]{
 const g=grooves.find(g=>g.id===options.groove)||grooves[0],keys=options.mood==='bright'?['lift','return','bright','soul','turn']:['night','tension','drift','turn','pedal'];
 const mode=options.mood==='bright'?'major':'minor';
 const preset=c.patterns.find(p=>p.genre===g.genre)||c.patterns[0];const allKits=[...new Set(Object.values(c.assets).filter(a=>a.kind==='drums'&&a.kit).map(a=>a.kit!))].filter(k=>drumRoles.every(r=>c.assets[k+'-'+r]));
 const matchingKits=[...new Set(c.patterns.filter(p=>p.genre===g.genre).map(p=>p.kit))].filter(k=>allKits.includes(k));
 const kits=[...matchingKits,...allKits.filter(k=>!matchingKits.includes(k))];
 return [0,1,2].map(i=>{
  const n=((seed>>>0)%100000)*7+i,variant=(n+(options.energy==='chill'?1:options.energy==='hype'?2:0))%3;
  const key:MusicalKey={root:options.root??pick([0,2,4,5,7,9,10],Math.floor(n/3)+i),mode};
  const harmony=pick(keys,n),roots=progressions.find(p=>p.id===harmony)!.degrees;
  const kit=pick(kits,n),bpm=clamp(Math.round(options.bpm??g.bpm+(options.energy==='chill'?-8:options.energy==='hype'?8:0)+(i-1)*4),60,180);
  const acoustic=options.palette!=='electronic',leadAcoustic=options.palette==='acoustic'||options.palette==='hybrid'&&i!==1,chordAcoustic=acoustic;
  const lead=chooseSound(c,leadAcoustic?recordedLead:electricLead,n,leadAcoustic,'Bell');
  const chords=chooseSound(c,chordAcoustic?recordedChord:electricChord,n*3+1,chordAcoustic,'Velvet',[lead]);
  const bass=chooseSound(c,options.palette==='acoustic'?['Upright Bass','Cello Ensemble']:electricBass,n,options.palette==='acoustic','Sub',[lead,chords]);
  const answerAcoustic=options.palette==='acoustic'||options.palette==='hybrid'&&i===1;
  const answer=chooseSound(c,answerAcoustic?recordedAnswer:electricAnswer,n*2+1,answerAcoustic,'Reed',[lead,chords,bass]);
  const project=fromPreset({...preset,kit,suggestedLoop:undefined}),bars=4;
  const bassId=(g.bass+(i===0?0:1+i+Math.floor(n/3)%5))%bassPhrases.length,leadId=(g.lead+(i===0?0:3*i+Math.floor(n/3)%7))%leadPhrases.length;
  const chordId=(g.chords+i*2+(options.energy==='chill'?3:0))%12;
  const drums=grooveHits(g,bars,variant),low=partHits('bass','phrase-'+bassId,bars,key,harmony);
  const comp=partHits('chords','phrase-'+chordId,bars,key,harmony),melody=partHits('tone','phrase-'+leadId,bars,key,harmony);
  // Sparse chord-tone responses, deliberately avoiding the lead's attacks.
  const responses:Hit[]=roots.flatMap((degree,bar)=>{
   const step=[10,12,14,6,8].find(s=>!melody.some(h=>h.step===bar*16+s))??14;
   return [{trackId:'melody-1',step:bar*16+step,midi:closeNote(key,degree+pick([2,4,0],i+bar),60,71),lengthSteps:Math.min(16-step,3),velocity:.52}];
  });
  const hook=section('Chorus',bars,[...drums,...low,...comp,...melody,...responses],harmony,'#d58e68');
  const intro=section('Intro',bars,[...comp,...melody.filter(h=>h.step<16||h.step>=48).map(h=>({...h,velocity:h.velocity*.8})),...drums.filter(h=>h.trackId==='hat'&&h.step>=32)],harmony,'#8b759e');
  const verse=section('Verse',bars,[...drums.filter(h=>!['open','clap'].includes(h.trackId)),...low,...comp,...melody.filter((h,j)=>j%2===0)],harmony,'#8277b8');
  const bridge=section('Break',bars,[...comp,...responses,...drums.filter(h=>h.trackId==='rim'||h.trackId==='kick'&&h.step>=48)],harmony,'#6d9b9e');
  const outroNotes=[...comp,...low,...melody].filter(h=>h.step<48).filter(h=>h.step<32||h.trackId==='chords'||h.step%16===0);
  const ending:Hit[]=[0,2,4].map(degree=>({trackId:'chords',step:48,midi:closeNote(key,degree,48,71),lengthSteps:14,velocity:.3}));
  ending.push({trackId:'bass',step:48,midi:closeNote(key,0,30,48),lengthSteps:12,velocity:.58},{trackId:'tone',step:48,midi:closeNote(key,0,60,83),lengthSteps:12,velocity:.56});
  const outro=section('Outro',bars,[...outroNotes,...ending],harmony,'#8b759e');
  const levels:Record<string,number>={kick:.82,snare:.68,hat:.43,open:.39,clap:.47,rim:.43,tone:.63,bass:.73,chords:.52,loop:.55,pads:.65,'melody-1':.43};
  const pan:Record<string,number>={hat:-.18,open:.22,clap:.14,rim:-.18,tone:.13,chords:-.22,'melody-1':.34};
  const inst:Record<string,string>={tone:lead,bass,chords,'melody-1':answer};
  project.title=pick(firstNames[options.mood],Math.floor(n/3)+i)+' '+pick(secondNames,n);
  project.bpm=bpm;project.swing=g.swing;project.key=key;project.masterMode='clean';project.exportTail=true;
  project.tracks=[...project.tracks,makeTrack('melody-1','Counter melody',answer)].map(t=>({...t,asset:inst[t.id]??t.asset,gain:levels[t.id]??.55,pan:pan[t.id]??0,...(c.assets[inst[t.id]]?.recorded?{expression:'natural' as const}:{}),name:t.id==='tone'?'Lead melody':t.name}));
  project.patterns=[intro,verse,hook,bridge,outro];project.sections=[intro,verse,hook,verse,bridge,hook,outro].map((p,j)=>({id:uid(),patternId:p.id,name:p.name,repeats:j===2?2:1}));
  return {project,hook,description:['Signature groove','Alternate pocket','Fresh hook'][i],instruments:[lead,chords,bass,answer],groove:g.name};
 });
}
