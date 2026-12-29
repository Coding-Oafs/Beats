import {type Catalog,type Project,type Pattern,uid} from './model.ts';
import {generateSongIdeas,labDefaults,type Palette,type Mood} from './song-lab.ts';
import {isPitchedTrack} from './part-patterns.ts';
import {stretchSupported} from './dsp.ts';
export type SampleAccompaniment='sparse'|'full'|'drums';
export type SampleSongOptions={groove:string;palette:Palette;mood:Mood;root:number;bpm:number;bars:1|2|4;accompaniment:SampleAccompaniment};
export type AudioSelection={rate:number;data:Float32Array[]};
export function suggestedSampleFit(seconds:number,estimatedBpm:number|null,fallbackBpm:number){
 const bpm=estimatedBpm??fallbackBpm;
 const bars=([1,2,4] as const).reduce((best,n)=>Math.abs(n*240/bpm-seconds)<Math.abs(best*240/bpm-seconds)?n:best,1);
 return {bars,bpm:Math.max(60,Math.min(180,Math.round(estimatedBpm??bars*240/seconds)))};
}
export function makeSampleSong(c:Catalog,raw:AudioSelection,label:string,options:SampleSongOptions,seed:number):{project:Project;hook:Pattern;clipId:string}{
 const frames=raw.data[0]?.length||0,seconds=frames/raw.rate,target=options.bars*240/options.bpm;
 if(!frames||seconds>30||!stretchSupported(seconds,target,0))throw Error('Sample fit is outside the supported stretch range. Adjust the bar count, BPM or trim selection.');
 const {project:p,hook}=generateSongIdeas(c,{...labDefaults,...options,energy:'bounce'},seed)[0];
 const id=uid();p.title=(label.replace(/\.[^.]+$/,'').slice(0,38)||'Sample')+' · Song';p.clips=[{id,name:label.slice(0,64),source:'User selection',sampleRate:raw.rate,frames,channels:raw.data.length}];p.pads[0]={name:label.slice(0,18)||'Sample',clipId:id,start:0,end:frames,gain:.76,reverse:false,semitones:0};
 p.tracks=p.tracks.map(t=>t.id==='pads'?{...t,name:'Your sample',gain:.8}:t);
 p.patterns=p.patterns.map(pt=>{
  const focus=pt.name==='Chorus'||pt.name==='Verse'||pt.name==='Break'||pt.name==='Intro'&&options.accompaniment==='drums';
  const hits=pt.hits.filter(h=>{
   if(!isPitchedTrack(h.trackId)||h.midi===undefined)return true;
   if(options.accompaniment==='drums')return false;
   if(options.accompaniment==='sparse'&&focus)return h.trackId==='bass'||h.trackId==='chords'&&h.step%16===0||h.trackId==='melody-1';
   return true;
  });
  if(options.accompaniment==='drums'&&pt.name==='Outro')hits.push(...p.patterns.find(x=>x.name==='Chorus')!.hits.filter(h=>h.midi===undefined&&h.step<32&&['kick','hat','snare'].includes(h.trackId)).map(h=>({...h,velocity:h.velocity*.6})));
  if(focus)for(let step=0;step<pt.bars*16;step+=options.bars*16)hits.push({trackId:'pads',step,pad:0,velocity:1,fitSteps:Math.min(options.bars*16,pt.bars*16-step),pitchLock:true});
  return {...pt,hits};
 });
 return {project:p,hook:p.patterns.find(pt=>pt.id===hook.id)!,clipId:id};
}
