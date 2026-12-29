import type {Articulation} from './song-assistant.ts';
import {type PresetParts,type SavedPart,grooves,grooveHits,presetParts,presetNoteHits,partIds,partTracks,progressions,isMelodyLayer,isPitchedTrack,type MelodyLayer,partHits,defaultHarmony} from './part-patterns.ts';
import type {TimelineClip,Automation,Synth,MasterMode,EQ} from './studio.ts';
export type FX={reverb:number;delay:number;drive:number;highpass:number;chorus?:number;tremolo?:number;crush?:number;phaser?:number};
export const defaultFX:FX={reverb:0,delay:0,drive:0,highpass:0,chorus:0,tremolo:0,crush:0,phaser:0};
export type SampleZone={path:string;frames:number;rootMidi:number;sha256:string;loopStart?:number;loopEnd?:number;source?:string;sourceSha256?:string};
export type Asset = {path:string; frames:number; kind:string; origin:string; sha256:string; kit?:string; role?:string; rootMidi?:number; bpm?:number; bars?:number;family?:string;key?:MusicalKey;recorded?:boolean;zones?:SampleZone[]};
export type Preset={name:string;bpm:number;kit:string;steps:number;events:{asset:string;step:number;velocity:number}[];suggestedLoop?:string;genre?:string;instrument?:string;bassInstrument?:string;chordInstrument?:string;feel?:PhraseStyle;key?:MusicalKey;parts?:PresetParts};
export type Catalog={version:number;sampleRate:number;assets:Record<string,Asset>;patterns:Preset[]};
export type Track={id:string;name:string;asset:string;gain:number;pan:number;mute:boolean;solo:boolean;cutoff:number;role?:string;fx?:FX;eq?:EQ;expression?:Articulation};
export type Hit={trackId:string;step:number;velocity:number;pad?:number;midi?:number;fitSteps?:number;pitchLock?:boolean;lengthSteps?:number;timing?:number;clipId?:string;clipOffset?:number;loopAudio?:boolean};
export type Pattern={id:string;name:string;bars:number;hits:Hit[];sounds?:Record<string,string>;color?:string;harmony?:string};
export type Clip={id:string;name:string;sampleRate:number;frames:number;channels:number;source:string;rootMidi?:number};
export type Pad={name:string;clipId:string;start:number;end:number;reverse:boolean;semitones:number;gain:number};
export type Section={id:string;patternId:string;repeats:number;name?:string};
export type SavedArrangement={id:string;name:string;sections:Section[];bpm:number;swing:number};
export type ScaleMode='minor'|'major'|'pentatonic';
export type MusicalKey={root:number;mode:ScaleMode};
export type Project={schemaVersion:1;title:string;id:string;reference?:string;bpm:number;swing:number;tracks:Track[];patterns:Pattern[];sections:Section[];pads:(Pad|null)[];clips:Clip[];favorites:string[];songLoop?:boolean;normalize?:boolean;exportTail?:boolean;arrangements?:SavedArrangement[];key?:MusicalKey;timeline?:TimelineClip[];automation?:Automation[];synths?:Synth[];masterMode?:MasterMode;customKits?:{id:string;name:string;sounds:Record<string,string>}[];partLibrary?:SavedPart[]};
export const uid=()=>crypto.randomUUID();
export const roles=['kick','snare','hat','open','clap','rim'];
export const names=['Kick','Snare','Closed hat','Open hat','Clap','Rim'];
export const makeTrack=(id:string,name:string,asset:string,role?:string):Track=>({id,name,asset,role,gain:role==='hat'?.65:.85,pan:0,mute:false,solo:false,cutoff:20000});
export function fromPreset(p:Preset):Project{
 const pid=uid();return {schemaVersion:1,title:p.name,id:uid(),bpm:p.bpm,swing:0,tracks:[...roles.map((r,i)=>makeTrack(r,names[i],p.kit+'-'+r,r)),makeTrack('tone','Keys','Velvet'),makeTrack('bass','Bass','Sub'),{...makeTrack('chords','Chords','Velvet'),gain:.58},makeTrack('loop','Melody',p.suggestedLoop||''),makeTrack('pads','Sampler','')],patterns:[{id:pid,name:'Pattern A',bars:1,hits:p.events.map(e=>({trackId:e.asset.split('-').slice(1).join('-'),step:e.step,velocity:e.velocity}))}],sections:[{id:uid(),patternId:pid,repeats:4}],pads:Array(16).fill(null),clips:[],favorites:[]};
}
export const defaultKey:MusicalKey={root:9,mode:'minor'};
export const scaleIntervals:Record<ScaleMode,number[]>={minor:[0,2,3,5,7,8,10],major:[0,2,4,5,7,9,11],pentatonic:[0,3,5,7,10]};
export const scaleNote=(key:MusicalKey,octave:number,degree:number)=>12*(octave+1)+key.root+12*Math.floor(degree/scaleIntervals[key.mode].length)+scaleIntervals[key.mode][((degree%scaleIntervals[key.mode].length)+scaleIntervals[key.mode].length)%scaleIntervals[key.mode].length];
export const assetFiles=(a:Asset)=>a.zones?.length?a.zones:[a];
export function nearestZone(a:Asset,midi:number){return a.zones?.reduce((best,z)=>Math.abs(z.rootMidi-midi)<Math.abs(best.rootMidi-midi)?z:best)}
export const canAddLayer=(p:Project)=>p.tracks.filter(t=>isMelodyLayer(t.id)).length<8&&p.tracks.length<(p.tracks.some(t=>t.id==='audio')?20:19);
export function addMelodyLayer(p:Project,patternId:string,asset:string,name:string,start:'blank'|'copy'|'phrase',source='tone',phrase='phrase-11'): {project:Project;id:MelodyLayer}{
 if(!canAddLayer(p))throw Error('No free melody tracks in this project.');
 const id=Array.from({length:8},(_,i)=>('melody-'+(i+1)) as MelodyLayer).find(id=>!p.tracks.some(t=>t.id===id))!;
 const pattern=p.patterns.find(pt=>pt.id===patternId);if(!pattern)throw Error('Pattern not found');
 const key=p.key||defaultKey;
 const notes=start==='copy'?pattern.hits.filter(h=>h.trackId===source&&h.midi!==undefined).map(h=>({...h,trackId:id})):start==='phrase'?partHits(id,phrase,pattern.bars,key,pattern.harmony||defaultHarmony(key)):[];
 if(pattern.hits.length+notes.length>2048)throw Error('Pattern has too many notes. Try an empty layer.');
 const label=name.trim().slice(0,32)||'Melody '+id.slice(7),used=new Set(p.tracks.map(t=>t.name));let title=label;for(let n=2;used.has(title);n++)title=label.slice(0,28)+' '+n;
 const t={...makeTrack(id,title,asset),gain:.55,pan:0.08*(Number(id.slice(7))%2?1:-1)};
 const project={...p,tracks:[...p.tracks,t],patterns:p.patterns.map(pt=>pt.id===patternId?{...pt,hits:[...pt.hits,...notes]}:pt)};
 return {project,id};
}
export function removeMelodyLayer(p:Project,id:string):Project{
 if(!isMelodyLayer(id))return p;
 return {...p,tracks:p.tracks.filter(t=>t.id!==id),patterns:p.patterns.map(pt=>{const sounds={...pt.sounds};delete sounds[id];return {...pt,sounds,hits:pt.hits.filter(h=>h.trackId!==id)}}),timeline:p.timeline?.filter(t=>t.trackId!==id),automation:p.automation?.filter(t=>t.trackId!==id)};
}
export type PhraseStyle='laidback'|'groove'|'busy';
export type PhraseTarget='tone'|'bass'|'both';
// Replaces only the chosen melodic lane(s). Every generated note belongs to the chosen scale.
export function composePhrase(pat:Pattern,key:MusicalKey,style:PhraseStyle,target:PhraseTarget,seed=0):Pattern{
 const progression=key.mode==='major'?[0,4,5,3]:key.mode==='minor'?[0,5,2,6]:[0,3,1,4];
 const rhythms={laidback:[0,8,12],groove:[0,3,6,10,14],busy:[0,2,4,7,8,11,13,15]};
 const bassRhythms={laidback:[0,8],groove:[0,6,8,12],busy:[0,3,6,8,10,14]};
 const tracks=target==='both'?['tone','bass']:[target],hits=pat.hits.filter(h=>!tracks.includes(h.trackId));
 for(let b=0;b<pat.bars;b++){
  const root=progression[b%progression.length], degrees=[0,2,4,2,0,4,1,2], scale=scaleIntervals[key.mode].length;
  if(tracks.includes('tone'))rhythms[style].forEach((step,i)=>hits.push({trackId:'tone',step:b*16+step,midi:scaleNote(key,3,root+degrees[(i+seed+b)%degrees.length]),lengthSteps:Math.min(16-step,style==='laidback'?4:style==='groove'?2:1),velocity:i===0?.82:.55+((i+seed)%3)*.09}));
  if(tracks.includes('bass'))bassRhythms[style].forEach((step,i)=>hits.push({trackId:'bass',step:b*16+step,midi:scaleNote(key,1,root+(i%3===2?Math.min(4,scale-1):0)),lengthSteps:Math.min(16-step,style==='laidback'?5:style==='groove'?3:2),velocity:i===0?.86:.62}));
 }
 return {...pat,hits};
}
export type DrumFill='quarters'|'eighths'|'sixteenths'|'backbeat'|'offbeat'|'syncopated';
export function fillTrack(pat:Pattern,trackId:string,shape:DrumFill,bar?:number):Pattern{
 const rhythms:Record<DrumFill,number[]>={quarters:[0,4,8,12],eighths:[0,2,4,6,8,10,12,14],sixteenths:Array.from({length:16},(_,i)=>i),backbeat:[4,12],offbeat:[2,6,10,14],syncopated:[0,3,7,10,14]};
 const first=bar??0,last=bar!==undefined?bar+1:pat.bars;
 const hits=pat.hits.filter(h=>h.trackId!==trackId||h.step<first*16||h.step>=last*16);
 for(let b=first;b<last;b++)for(const step of rhythms[shape])hits.push({trackId,step:b*16+step,velocity:step%4===0?.9:step%2===0?.7:.52});
 return {...pat,hits};
}
export type MixProfile='balanced'|'punch'|'warm'|'wide';
export function mixProfile(p:Project,profile:MixProfile):Project {
 const levels:Record<MixProfile,Record<string,number>>={
  balanced:{kick:.9,snare:.76,hat:.55,open:.48,clap:.6,rim:.55,tone:.68,bass:.76,loop:.62,pads:.72},
  punch:{kick:1.1,snare:.95,hat:.46,open:.42,clap:.77,rim:.58,tone:.58,bass:.88,loop:.58,pads:.75},
  warm:{kick:.85,snare:.67,hat:.45,open:.36,clap:.54,rim:.55,tone:.78,bass:.83,loop:.79,pads:.72},
  wide:{kick:.85,snare:.72,hat:.56,open:.5,clap:.65,rim:.64,tone:.69,bass:.77,loop:.75,pads:.75}
 };
 const spread:Record<string,number>={hat:-.24,open:.24,clap:.15,rim:-.15,tone:.22,loop:-.16};
 return {...p,tracks:p.tracks.map(t=>({...t,gain:levels[profile][t.id]??t.gain,pan:profile==='wide'?(spread[t.id]??0)*2:profile==='balanced'||profile==='warm'?spread[t.id]??0:0,cutoff:profile==='warm'&&['hat','open','clap','rim','tone','loop'].includes(t.id)?6500:20000}))}
}
export function upgradeProject(p:Project):Project{
 let next=p;if(!next.tracks.some(t=>t.id==='bass')&&next.tracks.length<20)next={...next,tracks:[...next.tracks.slice(0,-2),makeTrack('bass','Bass','Sub'),...next.tracks.slice(-2)]};
 if(!next.tracks.some(t=>t.id==='chords')&&next.tracks.length<20)next={...next,tracks:[...next.tracks.slice(0,-2),{...makeTrack('chords','Chords','Velvet'),gain:.58},...next.tracks.slice(-2)]};return next
}
// Old projects inherit track defaults. Every new/copy pattern freezes its own instrument selection.
export const soundFor=(p:Project,pat:Pattern|undefined,id:string)=>pat?.sounds?.[id]??p.tracks.find(t=>t.id===id)?.asset??'';
export const soundsFor=(p:Project,pat:Pattern)=>Object.fromEntries(p.tracks.map(t=>[t.id,soundFor(p,pat,t.id)]));
export function assetIds(p:Project){return [...new Set([...p.tracks.map(t=>t.asset),...p.patterns.flatMap(pat=>Object.values(pat.sounds||{})),...(p.customKits||[]).flatMap(k=>Object.values(k.sounds))].filter(x=>x&&!x.startsWith("synth:")&&!x.startsWith("sample:")))]}
export function uniquePatternName(p:Project,name:string){const names=new Set(p.patterns.map(x=>x.name));if(!names.has(name))return name;for(let i=2;;i++){if(!names.has(name+' '+i))return name+' '+i}}
export function copyPattern(p:Project,pat:Pattern,name=pat.name+' copy'):Pattern{return {...structuredClone(pat),id:uid(),name:uniquePatternName(p,name),sounds:soundsFor(p,pat)}}
export function boundHit(h:Hit,step:number,limit:number):Hit{
 return {...h,step,...(h.fitSteps!==undefined?{fitSteps:Math.min(h.fitSteps,limit-step)}:{}),...(h.lengthSteps!==undefined?{lengthSteps:Math.min(h.lengthSteps,limit-step)}:{})};
}
export function resizePattern(pat:Pattern,bars:number,repeat=true):Pattern {
 const hits=pat.hits.filter(h=>h.step<bars*16).map(h=>boundHit(h,h.step,bars*16));
 if(repeat&&bars>pat.bars)for(let offset=pat.bars*16;offset<bars*16;offset+=pat.bars*16)for(const h of pat.hits)if(h.step+offset<bars*16)hits.push(boundHit(h,h.step+offset,bars*16));
 return {...pat,bars,hits};
}
export function presetPattern(p:Project,preset:Preset,melody=true):Pattern{
 // Existing WAVs and projects are not touched; generated presets now use original note sequences instead of a baked repeating loop.
 const withLoop=!!preset.suggestedLoop&&melody&&!preset.parts,bars=2,r=preset.parts||presetParts(preset.genre||'',preset.name,[...preset.name].reduce((n,c)=>n+c.charCodeAt(0),0)%3);
 const sounds=Object.fromEntries(p.tracks.map(t=>[t.id,t.role?preset.kit+'-'+t.role:t.asset]));
 if(withLoop)sounds.loop=preset.suggestedLoop!;if(melody&&p.tracks.some(t=>t.id==='bass'))sounds.bass=preset.bassInstrument||'Sub';if(melody&&preset.instrument)sounds.tone=preset.instrument;
 if(melody&&p.tracks.some(t=>t.id==='chords'))sounds.chords=preset.chordInstrument||preset.instrument||'Velvet';
 let hits:Hit[]=[];const groove=preset.parts&&grooves.find(g=>g.id===r.groove);
 if(groove)hits=grooveHits(groove,bars,r.variant);else for(let b=0;b<bars;b++)for(const event of preset.events)hits.push({trackId:event.asset.split('-').slice(1).join('-'),step:event.step+b*16,velocity:event.velocity});
 if(withLoop)hits.push({trackId:'loop',step:0,velocity:.54});
 if(melody)hits.push(...presetNoteHits(preset,bars,p.key||preset.key||defaultKey,p.tracks.some(t=>t.id==='chords')));
 hits=hits.filter(h=>p.tracks.some(t=>t.id===h.trackId));
 return {id:uid(),name:uniquePatternName(p,preset.name),bars,hits,sounds,harmony:r.harmony};
}
export type Variation='intro'|'main'|'break'|'fill';
export function variation(p:Project,source:Pattern,kind:Variation,name=source.name+' '+kind):Pattern{
 const pat=copyPattern(p,source,name);
 if(kind==='intro')pat.hits=pat.hits.filter(h=>h.trackId==='loop'||h.trackId==='tone'||h.trackId==='chords'||isMelodyLayer(h.trackId)||h.trackId==='pads'||h.trackId==='hat'&&h.step%4===0||h.trackId==='kick'&&h.step%16===0).map(h=>({...h,velocity:h.velocity*.8}));
 if(kind==='break')pat.hits=pat.hits.filter(h=>h.trackId!=='kick'&&h.trackId!=='bass'&&h.trackId!=='clap'&&!(h.trackId==='snare'&&h.step%16===4)).map(h=>({...h,velocity:h.velocity*.8}));
 if(kind==='fill'){
 const end=pat.bars*16;for(const step of [end-4,end-3,end-2,end-1])if(!pat.hits.some(h=>h.trackId==='rim'&&h.step===step))pat.hits.push({trackId:'rim',step,velocity:step===end-1?.85:.55});
 }
 return pat;
}
export function snapshotArrangement(p:Project,name?:string):Project{
 if(!p.sections.length)return p;
 const saved=p.arrangements||[],same=(a:SavedArrangement)=>a.bpm===p.bpm&&a.swing===p.swing&&JSON.stringify(a.sections)===JSON.stringify(p.sections);
 if(!name&&saved.some(same))return p;
 if(saved.length>=32)throw new Error('Maximum 32 saved arrangements. Remove one or export a project backup.');
 const label=name?.trim().slice(0,64)||p.title+' · '+arrangement(p).steps/16+' bars · '+(saved.length+1);
 return {...p,arrangements:[...saved,{id:uid(),name:label,sections:structuredClone(p.sections),bpm:p.bpm,swing:p.swing}]};
}
export function recallArrangement(p:Project,id:string):Project{
 const saved=p.arrangements?.find(a=>a.id===id);if(!saved)return p;
 const archived=snapshotArrangement(p);
 return {...archived,sections:structuredClone(saved.sections),bpm:saved.bpm,swing:saved.swing};
}
export function songRecipe(p:Project,preset:Preset,matchTempo=false,melody=true){
 const groove=presetPattern(preset.key&&melody?{...p,key:preset.key}:p,preset,melody),intro=variation(p,groove,'intro',preset.name+' intro'),brk=variation(p,groove,'break',preset.name+' break'),fill=variation(p,groove,'fill',preset.name+' fill');
 const specs:[Pattern,string,number][]=preset.feel==='busy'?[[intro,'Intro',1],[groove,'Drop',4],[fill,'Fill',1],[brk,'Breakdown',2],[groove,'Second drop',4],[intro,'Outro',1]]:preset.feel==='laidback'?[[intro,'Intro',2],[groove,'Verse',3],[brk,'Interlude',2],[groove,'Hook',4],[fill,'Turnaround',1],[intro,'Outro',2]]:[[intro,'Intro',2],[groove,'Main',4],[fill,'Transition',1],[brk,'Breakdown',2],[groove,'Return',4],[intro,'Outro',1]];
 const patterns=[intro,groove,brk,fill], sections=specs.map(([pat,name,repeats])=>({id:uid(),patternId:pat.id,name,repeats}));
 return {...snapshotArrangement(p),bpm:matchTempo?preset.bpm:p.bpm,swing:matchTempo?(preset.parts?.swing??p.swing):p.swing,...(melody&&preset.key?{key:preset.key}:{}),patterns:[...p.patterns,...patterns],sections};
}
export function addLoop(pat:Pattern,trackId:string,assetBars:number,replace=true):Pattern {
 const hits=replace?pat.hits.filter(h=>h.trackId!==trackId):pat.hits.slice();
 for(let step=0;step<pat.bars*16;step+=Math.max(1,assetBars)*16)hits.push({trackId,step,velocity:.8});
 return {...pat,hits};
}
export function stepTime(step:number,bpm:number,swing:number){return (step+(step%2?swing*.5:0))*15/bpm}
export function audible(t:Track,p:Project){return !t.mute&&(!p.tracks.some(t=>t.solo)||t.solo)}
export function arrangement(p:Project){
 let offset=0;const events:{hit:Hit;step:number;patternId:string;until:number}[]=[],sections:{id:string;start:number;end:number;patternId:string}[]=[];
 for(const s of p.sections){const pat=p.patterns.find(x=>x.id===s.patternId);if(!pat)continue;const start=offset;for(let i=0;i<s.repeats;i++){for(const hit of pat.hits)events.push({hit,step:offset+hit.step,patternId:pat.id,until:offset+pat.bars*16});offset+=pat.bars*16}sections.push({id:s.id,start,end:offset,patternId:pat.id})}
 return {events,steps:offset,sections};
}
export function validateProject(p:unknown,c:Catalog):asserts p is Project{
 const bad=()=>{throw new Error('Invalid or unsupported Beats project')};const q=p as Project;
 if(!q||q.schemaVersion!==1||typeof q.title!=='string'||!q.id||!Number.isFinite(q.bpm)||q.bpm<60||q.bpm>180||!Number.isFinite(q.swing)||q.swing<0||q.swing>1||!Array.isArray(q.tracks)||!Array.isArray(q.patterns)||!q.patterns.length||!Array.isArray(q.sections)||!Array.isArray(q.clips)||!Array.isArray(q.pads)||q.pads.length!==16||!Array.isArray(q.favorites))bad();
 if(q.reference!==undefined&&(typeof q.reference!=='string'||q.reference!==''&&!/^https:\/\/open\.spotify\.com\/(track|album|playlist)\/[A-Za-z0-9]+(?:\?[^#]*)?$/.test(q.reference)))bad();
 const finite=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
 const distinct=(a:{id:string}[])=>a.every(x=>typeof x.id==='string'&&x.id.length>0)&&new Set(a.map(x=>x.id)).size===a.length;
 if(!distinct(q.tracks)||!distinct(q.patterns)||!distinct(q.sections)||!distinct(q.clips)||q.tracks.length>20||q.patterns.length>64||q.sections.length>128||q.clips.length>64)bad();
 if(q.key!==undefined&&(!q.key||!Number.isInteger(q.key.root)||q.key.root<0||q.key.root>11||!Object.hasOwn(scaleIntervals,q.key.mode)))bad();
 if(q.songLoop!==undefined&&typeof q.songLoop!=='boolean'||q.normalize!==undefined&&typeof q.normalize!=='boolean'||q.exportTail!==undefined&&typeof q.exportTail!=='boolean')bad();
 const validAsset=(id:string)=>!id||!!c.assets[id]||(id.startsWith('synth:')&&(q.synths||[]).some(x=>'synth:'+x.id===id))||(id.startsWith('sample:')&&q.clips.some(x=>'sample:'+x.id===id));
 if(q.synths!==undefined&&(!Array.isArray(q.synths)||q.synths.length>24||!distinct(q.synths)||q.synths.some(s=>typeof s.name!=='string'||!['sine','triangle','square','sawtooth'].includes(s.wave)||(s.layerWave!==undefined&&!['sine','triangle','square','sawtooth'].includes(s.layerWave))||!finite(s.layer,0,1)||!finite(s.detune,-50,50)||!finite(s.attack,.005,1)||!finite(s.decay,.005,1)||!finite(s.sustain,0,1)||!finite(s.release,.005,1)||!finite(s.cutoff,100,12000)||!finite(s.vibrato,0,1))))bad();
 if(q.customKits!==undefined&&(!Array.isArray(q.customKits)||q.customKits.length>24||!distinct(q.customKits)||q.customKits.some(k=>typeof k.name!=='string'||!k.sounds||Object.entries(k.sounds).some(([id,a])=>!q.tracks.some(t=>t.id===id&&t.role)||typeof a!=='string'||!validAsset(a)))))bad();
 if(q.masterMode!==undefined&&!['clean','warm','loud'].includes(q.masterMode))bad();
 if(q.timeline!==undefined&&(!Array.isArray(q.timeline)||q.timeline.length>512||!distinct(q.timeline)||q.timeline.some(t=>!q.tracks.some(x=>x.id===t.trackId)||!Number.isInteger(t.start)||!Number.isInteger(t.length)||t.start<0||t.length<1||t.start+t.length>1536||!finite(t.offset,0,1536)||!!t.patternId===!!t.clipId||(t.patternId!==undefined&&(!q.patterns.some(p=>p.id===t.patternId)||!Number.isInteger(t.offset)))||(t.clipId!==undefined&&!q.clips.some(c=>c.id===t.clipId))||(t.loop!==undefined&&typeof t.loop!=='boolean'))))bad();
 const ranges:Record<string,[number,number]>={gain:[0,2],pan:[-1,1],cutoff:[100,20000],reverb:[0,1],delay:[0,1]};
 if(q.automation!==undefined&&(!Array.isArray(q.automation)||q.automation.length>512||q.automation.some(a=>!q.tracks.some(t=>t.id===a.trackId)||!Object.hasOwn(ranges,a.param)||!Number.isInteger(a.step)||a.step<0||a.step>1535||!finite(a.value,...ranges[a.param]))))bad();
 for(const t of q.tracks){if(t.expression!==undefined&&!['natural','legato','staccato','accent'].includes(t.expression))bad();if(t.eq!==undefined&&(!t.eq||!finite(t.eq.low,-12,12)||!finite(t.eq.mid,-12,12)||!finite(t.eq.high,-12,12)||!finite(t.eq.compress,0,1)||!finite(t.eq.duck,0,1)))bad();if(t.fx!==undefined&&(!t.fx||!finite(t.fx.reverb,0,1)||!finite(t.fx.delay,0,1)||!finite(t.fx.drive,0,1)||!finite(t.fx.highpass,0,2000)||(['chorus','tremolo','crush','phaser'] as const).some(k=>t.fx![k]!==undefined&&!finite(t.fx![k]!,0,1))))bad();if(!finite(t.gain,0,2)||!finite(t.pan,-1,1)||!finite(t.cutoff,20,22000)||typeof t.name!=='string'||!validAsset(t.asset))bad();}
 for(const clip of q.clips)if(!finite(clip.sampleRate,8000,192000)||!Number.isInteger(clip.frames)||clip.frames<1||clip.frames>clip.sampleRate*30||![1,2].includes(clip.channels)||typeof clip.name!=='string'||(clip.rootMidi!==undefined&&(!Number.isInteger(clip.rootMidi)||!finite(clip.rootMidi,0,127))))bad();
 for(const pad of q.pads)if(pad){const clip=q.clips.find(x=>x.id===pad.clipId);if(!clip||!Number.isInteger(pad.start)||!Number.isInteger(pad.end)||pad.start<0||pad.end<=pad.start||pad.end>(clip?.frames??0)||!finite(pad.semitones,-24,24)||!finite(pad.gain,0,2))bad()}
 for(const pat of q.patterns){if(![1,2,4].includes(pat.bars)||!Array.isArray(pat.hits)||typeof pat.name!=='string'||pat.hits.length>2048)bad();if(pat.sounds!==undefined&&(typeof pat.sounds!=='object'||pat.sounds===null||Array.isArray(pat.sounds)||Object.entries(pat.sounds).some(([k,v])=>!q.tracks.some(t=>t.id===k)||typeof v!=='string'||!validAsset(v))))bad();
 for(const h of pat.hits){if(!q.tracks.some(t=>t.id===h.trackId)||!Number.isInteger(h.step)||h.step<0||h.step>=16*pat.bars||!finite(h.velocity,0,1)||(h.timing!==undefined&&!finite(h.timing,-.25,.25))|| (h.pad!==undefined&&(!Number.isInteger(h.pad)||h.pad<0||h.pad>15))||(h.midi!==undefined&&(!Number.isInteger(h.midi)||!finite(h.midi,0,127)))||(h.pitchLock!==undefined&&(typeof h.pitchLock!=='boolean'||h.fitSteps===undefined))||(h.lengthSteps!==undefined&&(!Number.isInteger(h.lengthSteps)||h.midi===undefined||!isPitchedTrack(h.trackId)||h.lengthSteps<1||h.lengthSteps>pat.bars*16-h.step))||(h.fitSteps!==undefined&&(!Number.isInteger(h.fitSteps)||h.pad===undefined||h.fitSteps<1||h.fitSteps>pat.bars*16-h.step)))bad()}}
 if(q.partLibrary!==undefined){
  if(!Array.isArray(q.partLibrary)||q.partLibrary.length>64||!distinct(q.partLibrary))bad();
  for(const item of q.partLibrary){
   if(!partIds.includes(item.part)||typeof item.name!=='string'||item.name.length>48||![1,2,4].includes(item.bars)||!item.key||!Number.isInteger(item.key.root)||item.key.root<0||item.key.root>11||!Object.hasOwn(scaleIntervals,item.key.mode)||!Array.isArray(item.hits)||item.hits.length>1024)bad();
   for(const h of item.hits)if(!partTracks(item.part).includes(h.trackId)||!Number.isInteger(h.step)||h.step<0||h.step>=item.bars*16||!finite(h.velocity,0,1)||h.pad!==undefined||h.clipId!==undefined||h.fitSteps!==undefined||h.pitchLock!==undefined||(h.midi!==undefined&&(!Number.isInteger(h.midi)||!finite(h.midi,0,127)))||(h.lengthSteps!==undefined&&(!Number.isInteger(h.lengthSteps)||h.midi===undefined||h.lengthSteps<1||h.lengthSteps>item.bars*16-h.step))||(h.timing!==undefined&&!finite(h.timing,-.25,.25)))bad();
  }
 }
 for(const pat of q.patterns)if(pat.harmony!==undefined&&!progressions.some(x=>x.id===pat.harmony))bad();
 const validSection=(s:Section)=>q.patterns.some(p=>p.id===s.patternId)&&Number.isInteger(s.repeats)&&s.repeats>=1&&s.repeats<=16&&(s.name===undefined||typeof s.name==='string');
 for(const s of q.sections)if(!validSection(s))bad();
 if(q.arrangements!==undefined){if(!Array.isArray(q.arrangements)||q.arrangements.length>32||!distinct(q.arrangements))bad();for(const a of q.arrangements){if(typeof a.name!=='string'||!finite(a.bpm,60,180)||!finite(a.swing,0,1)||!Array.isArray(a.sections)||a.sections.length>128||!distinct(a.sections)||!a.sections.every(validSection))bad()}}
}
