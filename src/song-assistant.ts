// Original, editable musical transformations. The active project is never modified in place.
import {type Project,type Pattern,type Hit,type Catalog,type MusicalKey,type Track,defaultKey,scaleIntervals,scaleNote,uid,snapshotArrangement,copyPattern,canAddLayer,makeTrack,soundFor,arrangement} from './model.ts';
import {isPitchedTrack,isMelodyLayer,progressions,defaultHarmony,partHits,drumRoles} from './part-patterns.ts';
import {buildFromPattern} from './creative.ts';
export type Articulation='natural'|'legato'|'staccato'|'accent';
export const articulations:Articulation[]=['natural','legato','staccato','accent'];
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
export function acousticEnvelope(style:Articulation,velocity:number,seconds:number,family=''){
 const pluck=/Plucked|Mallets|keys/i.test(family);
 const duration=style==='staccato'?seconds*.55:seconds;
 const attack=Math.min(duration*.28,style==='legato'&&!pluck?.043:style==='accent'?.003:pluck?.004:.014);
 const release=Math.min(duration*.32,style==='legato'?.09:style==='staccato'?.018:pluck?.012:.043);
 const cutoff=clamp((style==='accent'?6500:style==='legato'?3000:4200)+velocity*10500,1400,19000);
 return {duration,attack,release,cutoff,level:style==='accent'?1.13:style==='legato'?.93:1,sustain:style==='accent'?.76:style==='legato'?.97:.86};
}
export function expressivePhrase(pattern:Pattern,lanes:string[],strength:number):Pattern{
 const s=clamp(strength,0,1);
 return {...pattern,hits:pattern.hits.map(h=>{
  if(!lanes.includes(h.trackId)||h.midi===undefined)return h;
  const beat=h.step%16,phase=((h.midi*17+h.step*31+h.trackId.length*23)%29)/28,accent=beat===0?1.17:beat%4===0?1.06:beat%2===0?.91:.82;
  return {...h,velocity:clamp(h.velocity*(1+(accent-1)*s)+(phase-.5)*.12*s,.08,1),timing:clamp((h.timing||0)+(phase-.5)*.18*s+(beat%4!==0?.04*s:0),-.25,.25)};
 })};
}
const rootAt=(harmony:string,bars:number,step:number)=>{
 const roots=progressions.find(x=>x.id===harmony)?.degrees??progressions[1].degrees;
 return roots[(Math.floor(step/16)*(bars===2?2:1)+(bars===2&&step%16>=8?1:0))%roots.length];
};
const pc=(n:number)=>((n%12)+12)%12;
const chordClasses=(key:MusicalKey,degree:number)=>[0,2,4].map(d=>pc(scaleNote(key,3,degree+d)));
const scaleClasses=(k:MusicalKey)=>scaleIntervals[k.mode].map(x=>pc(k.root+x));
function nearest(midi:number,classes:number[],min=0,max=127){
 const notes=Array.from({length:max-min+1},(_,i)=>i+min).filter(n=>classes.includes(pc(n)));
 return notes.reduce((a,b)=>Math.abs(b-midi)<Math.abs(a-midi)?b:a,notes[0]??midi);
}
function degreeShift(key:MusicalKey,from:number,to:number){
 const a=scaleNote(key,3,from),b=scaleNote(key,3,to);return ((b-a+18)%12)-6;
}
export type HarmonyMode='adapt'|'fresh';
export function harmonizePattern(p:Project,source:Pattern,harmony:string,mode:HarmonyMode,answer:boolean,c:Catalog):{project:Project;pattern:Pattern}{
 if(!progressions.some(x=>x.id===harmony))throw Error('Choose a chord progression.');
 const key=p.key||defaultKey,old=source.harmony||defaultHarmony(key),tracks=[...p.tracks];
 let hits=source.hits.map(h=>{
  if(h.midi===undefined||!isPitchedTrack(h.trackId))return h;
  const to=rootAt(harmony,source.bars,h.step),from=rootAt(old,source.bars,h.step),midi=h.midi+degreeShift(key,from,to);
  const classes=h.trackId==='chords'||h.trackId==='bass'&&h.step%4===0||h.step%8===0?chordClasses(key,to):scaleClasses(key);
  return {...h,midi:nearest(midi,classes,Math.max(0,h.midi-12),Math.min(127,h.midi+12))};
 });
 if(mode==='fresh'){
  hits=hits.filter(h=>!['bass','chords'].includes(h.trackId));
  for(const [id,phrase] of [['bass','phrase-3'],['chords','phrase-0']] as const)if(tracks.some(t=>t.id===id))hits.push(...partHits(id,phrase,source.bars,key,harmony));
 }
 // Keep polyphony and rhythms, removing only duplicate pitched notes at the same position.
 const seen=new Set<string>();hits=hits.filter(h=>{if(h.midi===undefined||!isPitchedTrack(h.trackId))return true;const id=h.trackId+':'+h.step+':'+h.midi;if(seen.has(id))return false;seen.add(id);return true});
 if(answer){
  if(!canAddLayer(p))throw Error('No free melodic layer slot.');
  const id=Array.from({length:8},(_,i)=>'melody-'+(i+1)).find(x=>!tracks.some(t=>t.id===x))!;
  const used=new Set(tracks.map(t=>soundFor(p,source,t.id))),asset=['Concert Flute','Clarinet','Marimba','Glass Pluck','Bell'].find(a=>c.assets[a]&&!used.has(a))||'Velvet';
  const track:Track={...makeTrack(id,'Harmony answer',asset),gain:.46,pan:.3,...(c.assets[asset]?.recorded?{expression:'legato' as const}:{})};tracks.push(track);
  for(let bar=0;bar<source.bars;bar++)for(const offset of [6,14]){
   const possible=[offset,offset-1,offset-2].map(x=>bar*16+x),step=possible.find(s=>!hits.some(h=>h.trackId==='tone'&&h.step===s))??possible[0];
   const root=rootAt(harmony,source.bars,step),lead=hits.find(h=>h.trackId==='tone'&&h.step<=step&&h.step+(h.lengthSteps||1)>step)?.midi;
   const classes=chordClasses(key,root).filter(x=>lead===undefined||x!==pc(lead));const midi=nearest(65+(bar%2)*3,classes.length?classes:chordClasses(key,root),55,78);
   hits.push({trackId:id,step,midi,lengthSteps:Math.min(3,source.bars*16-step),velocity:offset===6?.5:.43});
  }
 }
 if(hits.length>2048)throw Error('Too many notes for one pattern. Try Adapt or turn off the answer layer.');
 const pattern={...source,hits,harmony};
 return {project:{...p,tracks,patterns:p.patterns.map(pt=>pt.id===source.id?pattern:pt)},pattern};
}
export type TransitionStyle='smooth'|'build'|'break';
export function makeTransition(p:Project,source:Pattern,style:TransitionStyle):Pattern{
 const start=(source.bars-1)*16,last=source.bars*16;
 // Leave every original sample hit, custom clip and melody unchanged. Only shape the drum tail.
 const drum=(h:Hit)=>(drumRoles as readonly string[]).includes(h.trackId)&&h.pad===undefined&&h.clipId===undefined;
 let hits=source.hits.flatMap(h=>{
  if(!drum(h)||h.step<start+8)return [h];
  const rel=h.step-start;
  if(style==='break'&&rel>=12&&['kick','open','hat','clap'].includes(h.trackId))return [];
  if(style==='smooth'&&h.trackId==='hat'&&rel%2===1)return [];
  return [{...h,velocity:clamp(h.velocity*(style==='build'?.85+(rel-8)*.055:.83),.05,1)}];
 });
 const fill=style==='build'?[8,10,12,13,14,15]:style==='break'?[10,12,15]:[12,14,15];
 for(const [i,s] of fill.entries()){
  const trackId=p.tracks.some(t=>t.id==='snare')?'snare':'rim';
  if(!p.tracks.some(t=>t.id===trackId))continue;
  const same=hits.find(h=>h.trackId===trackId&&h.step===start+s);if(!same)hits.push({trackId,step:start+s,velocity:.4+i*.5/Math.max(1,fill.length-1)});
 }
 if(style==='build'&&p.tracks.some(t=>t.id==='hat'))for(let s=start+10;s<last;s++)if(!hits.some(h=>h.trackId==='hat'&&h.step===s))hits.push({trackId:'hat',step:s,velocity:.38+(s-start-10)*.045});
 if(hits.length>2048)throw Error('Transition would exceed the note limit.');
 // Instrumental energy ramp without transposing or altering captured audio.
 if(style==='build'){
  const lead=source.hits.find(h=>h.trackId==='tone'&&h.midi!==undefined);
  if(lead){const key=p.key||defaultKey;for(const [i,step] of [start+12,start+14].entries()){
   if(hits.some(h=>h.trackId==='tone'&&h.step<=step&&h.step+(h.lengthSteps||1)>step))continue;
   const degree=rootAt(source.harmony||defaultHarmony(key),source.bars,step);
   const midi=nearest(lead.midi!+5+i*3,chordClasses(key,degree),48,88);
   hits.push({trackId:'tone',step,midi,velocity:.47+i*.13,lengthSteps:2});
  }}
 }
 if(hits.length>2048)throw Error('Transition would exceed the note limit.');
 if(style==='build')hits=hits.map(h=>isPitchedTrack(h.trackId)&&h.midi!==undefined&&h.step>=start?{...h,velocity:clamp(h.velocity*(.8+(h.step-start)/16*.31),0,1)}:h);
 return {...copyPattern(p,source,source.name+' · '+(style==='build'?'build':style==='break'?'break fill':'turnaround')),hits};
}
export function assistArrangement(p:Project,source:Pattern,style:TransitionStyle){
 const base=p.sections.length>=2?p:buildFromPattern(p,source,'short',{drums:false,bass:false,keys:false,samples:true});
 const count=base.sections.length-1;
 if(base.patterns.length+count>64||base.sections.length+count>128)throw Error('Not enough pattern or section slots. Remove unused patterns or shorten the arrangement.');
 const saved=snapshotArrangement(base),patterns=[...saved.patterns],sections:Project['sections']=[],transitions:Pattern[]=[];
 for(const [i,s] of base.sections.entries()){
  const pt=base.patterns.find(x=>x.id===s.patternId)!;
  if(i===base.sections.length-1){sections.push(s);continue}
  const next=base.patterns.find(x=>x.id===base.sections[i+1].patternId)!;
  const density=(a:Pattern)=>a.hits.filter(h=>h.midi!==undefined||(drumRoles as readonly string[]).includes(h.trackId)).length/a.bars;
  const kind=style==='build'&&density(next)<density(pt)*.65?'break':style;
  const fill=makeTransition({...base,patterns},pt,kind);patterns.push(fill);transitions.push(fill);
  if(s.repeats>1)sections.push({...s,repeats:s.repeats-1});
  sections.push({id:uid(),patternId:fill.id,repeats:1,name:(s.name||pt.name)+' → '+(base.sections[i+1].name||next.name)});
 }
 const project={...saved,patterns,sections};
 if(arrangement(project).steps!==arrangement(base).steps)throw Error('Arrangement length mismatch');
 return {project,transitions};
}
