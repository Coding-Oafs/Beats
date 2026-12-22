import type {Project,Pattern,Hit,Track,MusicalKey} from './model.ts';
import {uid,scaleNote,boundHit,arrangement,copyPattern} from './model.ts';
export type TimelineClip={id:string;trackId:string;start:number;length:number;offset:number;patternId?:string;clipId?:string;loop?:boolean};
export type AutoParam='gain'|'pan'|'cutoff'|'reverb'|'delay';
export type Automation={trackId:string;param:AutoParam;step:number;value:number};
export type Synth={id:string;name:string;wave:'sine'|'triangle'|'sawtooth'|'square';layerWave?:'sine'|'triangle'|'sawtooth'|'square';layer:number;detune:number;attack:number;decay:number;sustain:number;release:number;cutoff:number;vibrato:number};
export const synthDefault:Omit<Synth,'id'|'name'>={wave:'triangle',layerWave:'sine',layer:.25,detune:7,attack:.03,decay:.2,sustain:.65,release:.15,cutoff:4200,vibrato:0};
export type MasterMode='clean'|'warm'|'loud';
export type EQ={low:number;mid:number;high:number;compress:number;duck:number};
export const eqDefault:EQ={low:0,mid:0,high:0,compress:0,duck:0};
export const autoLimits:Record<AutoParam,[number,number]>={gain:[0,2],pan:[-1,1],cutoff:[100,20000],reverb:[0,1],delay:[0,1]};
export const MAX_TIMELINE_STEPS=16*96;
export function sectionClips(p:Project):TimelineClip[]{
 const a=arrangement(p);return a.sections.flatMap(s=>{const pat=p.patterns.find(x=>x.id===s.patternId)!;return p.tracks.filter(t=>pat.hits.some(h=>h.trackId===t.id)).map(t=>({id:uid(),trackId:t.id,start:s.start,length:Math.min(s.end-s.start,MAX_TIMELINE_STEPS-s.start),offset:0,patternId:pat.id})).filter(x=>x.length>0)});
}
export function compileTimeline(p:Project){
 const events:{hit:Hit;step:number;patternId:string;until:number}[]=[],clips=p.timeline||[];
 let steps=0;
 for(const c of clips){steps=Math.max(steps,c.start+c.length);const pat=p.patterns.find(x=>x.id===c.patternId);
  if(c.clipId){events.push({step:c.start,until:c.start+c.length,patternId:p.patterns[0].id,hit:{trackId:c.trackId,step:0,velocity:1,clipId:c.clipId,clipOffset:c.offset,lengthSteps:c.length,loopAudio:!!c.loop}});continue}
  if(!pat)continue;const period=pat.bars*16;
  const byStep=new Map<number,Hit[]>();for(const h of pat.hits)if(h.trackId===c.trackId){const list=byStep.get(h.step)||[];list.push(h);byStep.set(h.step,list)}
  for(let i=0;i<c.length;i++){const n=(i+c.offset)%period;for(const h of byStep.get(n)||[]){const until=Math.min(c.start+c.length,c.start+i+period-n);events.push({hit:h,step:c.start+i,patternId:pat.id,until});if(events.length>100000)throw Error('Timeline contains too many overlapping events; shorten or simplify it.')}}
 }
 events.sort((a,b)=>a.step-b.step);return {events,steps,sections:[] as ReturnType<typeof arrangement>['sections']};
}
export function splitTimeline(c:TimelineClip,at:number,bpm:number,seconds?:number):TimelineClip[]{
 const left=Math.round(at-c.start);if(left<1||left>=c.length)return [c];
 let offset=c.offset+left*(c.clipId?15/bpm:1);if(c.clipId&&c.loop&&seconds)offset%=seconds;
 return [{...c,length:left},{...c,id:uid(),start:c.start+left,length:c.length-left,offset}];
}
export function automatedTrack(p:Project,t:Track,step:number):Track{
 let res={...t};for(const param of Object.keys(autoLimits) as AutoParam[]){const pts=(p.automation||[]).filter(x=>x.trackId===t.id&&x.param===param).sort((a,b)=>a.step-b.step);if(!pts.length||step<pts[0].step)continue;
  const a=pts.filter(x=>x.step<=step).at(-1)!,b=pts.find(x=>x.step>step);const value=b?a.value+(b.value-a.value)*(step-a.step)/(b.step-a.step):a.value;
  if(param==='reverb'||param==='delay')res.fx={reverb:0,delay:0,drive:0,highpass:0,...res.fx,[param]:value};else res={...res,[param]:value};
 }return res;
}
export type CreativeMode='chords'|'arp'|'counter'|'humanize';
export function creativePhrase(pat:Pattern,key:MusicalKey,mode:CreativeMode,seed=1):Pattern{
 let hits=pat.hits.slice();let state=seed+17;const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 if(mode==='humanize')return {...pat,hits:hits.map(h=>({...h,velocity:Math.max(.05,Math.min(1,h.velocity*(.82+rnd()*.32))),timing:Math.round((rnd()-.5)*.36*100)/100}))};
 if(mode!=='counter')hits=hits.filter(h=>h.trackId!=='tone');
 const progression=key.mode==='major'?[0,4,5,3]:[0,5,2,6];
 for(let b=0;b<pat.bars;b++){const root=progression[b%4];if(mode==='chords')for(const step of [0,8])for(const degree of [0,2,4])hits.push({trackId:'tone',step:b*16+step,midi:scaleNote(key,3,root+degree),velocity:.55,lengthSteps:7});
 else for(let i=0;i<(mode==='arp'?8:4);i++){const step=mode==='arp'?i*2:i*4+2;hits.push({trackId:'tone',step:b*16+step,midi:scaleNote(key,mode==='counter'?4:3,root+[0,2,4,2,0,4,6,4][(i+seed)%8]),velocity:.42+rnd()*.2,lengthSteps:mode==='arp'?2:3})}}
 return {...pat,hits:hits.slice(0,2048)};
}
// Single-cycle additive oscillator layered with a detuned sine. A short, bounded waveform is generated on demand.
export function synthPCM(s:Synth,rate=44100):Float32Array{
 const n=Math.round(rate*2),out=new Float32Array(n),freq=261.625565,layerFreq=freq*2**(s.detune/1200);let filtered=0;
 const alpha=1-Math.exp(-2*Math.PI*s.cutoff/rate),wave=(phase:number,type=s.wave)=>{const x=phase-Math.floor(phase);return type==='sine'?Math.sin(2*Math.PI*x):type==='triangle'?1-4*Math.abs(x-.5):type==='square'?(x<.5?1:-1):2*x-1};
 for(let i=0;i<n;i++){const t=i/rate;const vib=s.vibrato*freq*.012/(2*Math.PI*5)*Math.sin(2*Math.PI*5*t);let v=wave(t*freq+vib)+s.layer*wave(t*layerFreq+vib,s.layerWave||'sine');filtered+=alpha*(v/(1+s.layer)-filtered);out[i]=filtered*.65}
 return out;
}
export function compareProjects(a:Project,b:Project){return {barsA:arrangement(a).steps/16,barsB:arrangement(b).steps/16,notesA:a.patterns.reduce((s,p)=>s+p.hits.length,0),notesB:b.patterns.reduce((s,p)=>s+p.hits.length,0)}}
