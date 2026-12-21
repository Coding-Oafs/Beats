export type Asset = {path:string; frames:number; kind:string; origin:string; sha256:string; kit?:string; role?:string; rootMidi?:number; bpm?:number; bars?:number};
export type Preset={name:string;bpm:number;kit:string;steps:number;events:{asset:string;step:number;velocity:number}[];suggestedLoop?:string};
export type Catalog={version:number;sampleRate:number;assets:Record<string,Asset>;patterns:Preset[]};
export type Track={id:string;name:string;asset:string;gain:number;pan:number;mute:boolean;solo:boolean;cutoff:number;role?:string};
export type Hit={trackId:string;step:number;velocity:number;pad?:number;midi?:number};
export type Pattern={id:string;name:string;bars:number;hits:Hit[]};
export type Clip={id:string;name:string;sampleRate:number;frames:number;channels:number;source:string};
export type Pad={name:string;clipId:string;start:number;end:number;reverse:boolean;semitones:number;gain:number};
export type Section={id:string;patternId:string;repeats:number};
export type Project={schemaVersion:1;title:string;id:string;bpm:number;swing:number;tracks:Track[];patterns:Pattern[];sections:Section[];pads:(Pad|null)[];clips:Clip[];favorites:string[]};
export const uid=()=>crypto.randomUUID();
export const roles=['kick','snare','hat','open','clap','rim'];
export const names=['Kick','Snare','Closed hat','Open hat','Clap','Rim'];
export const makeTrack=(id:string,name:string,asset:string,role?:string):Track=>({id,name,asset,role,gain:role==='hat'?.65:.85,pan:0,mute:false,solo:false,cutoff:20000});
export function fromPreset(p:Preset):Project{
 const pid=uid();return {schemaVersion:1,title:p.name,id:uid(),bpm:p.bpm,swing:0,tracks:[...roles.map((r,i)=>makeTrack(r,names[i],p.kit+'-'+r,r)),makeTrack('tone','Keys','Velvet'),makeTrack('loop','Melody',p.suggestedLoop||''),makeTrack('pads','Sampler','')],patterns:[{id:pid,name:'Pattern A',bars:1,hits:p.events.map(e=>({trackId:e.asset.split('-').slice(1).join('-'),step:e.step,velocity:e.velocity}))}],sections:[{id:uid(),patternId:pid,repeats:4}],pads:Array(16).fill(null),clips:[],favorites:[]};
}
export function stepTime(step:number,bpm:number,swing:number){return (step+(step%2?swing*.5:0))*15/bpm}
export function audible(t:Track,p:Project){return !t.mute&&(!p.tracks.some(t=>t.solo)||t.solo)}
export function arrangement(p:Project){let offset=0;const events:{hit:Hit;step:number}[]=[];for(const s of p.sections){const pat=p.patterns.find(x=>x.id===s.patternId);if(!pat)continue;for(let i=0;i<s.repeats;i++){for(const hit of pat.hits)events.push({hit,step:offset+hit.step});offset+=pat.bars*16}}return {events,steps:offset}}
export function validateProject(p:unknown,c:Catalog):asserts p is Project{
 const bad=()=>{throw new Error('Invalid or unsupported Beats project')};const q=p as Project;
 if(!q||q.schemaVersion!==1||typeof q.title!=='string'||!q.id||!Number.isFinite(q.bpm)||q.bpm<60||q.bpm>180||!Number.isFinite(q.swing)||q.swing<0||q.swing>1||!Array.isArray(q.tracks)||!Array.isArray(q.patterns)||!q.patterns.length||!Array.isArray(q.sections)||!Array.isArray(q.clips)||!Array.isArray(q.pads)||q.pads.length!==16||!Array.isArray(q.favorites))bad();
 const finite=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
 const distinct=(a:{id:string}[])=>a.every(x=>typeof x.id==='string'&&x.id.length>0)&&new Set(a.map(x=>x.id)).size===a.length;
 if(!distinct(q.tracks)||!distinct(q.patterns)||!distinct(q.sections)||!distinct(q.clips)||q.tracks.length>20||q.patterns.length>64||q.sections.length>128||q.clips.length>64)bad();
 for(const t of q.tracks)if(!finite(t.gain,0,2)||!finite(t.pan,-1,1)||!finite(t.cutoff,20,22000)||typeof t.name!=='string'||(t.asset&&!c.assets[t.asset]))bad();
 for(const clip of q.clips)if(!finite(clip.sampleRate,8000,192000)||!Number.isInteger(clip.frames)||clip.frames<1||clip.frames>clip.sampleRate*30||![1,2].includes(clip.channels)||typeof clip.name!=='string')bad();
 for(const pad of q.pads)if(pad){const clip=q.clips.find(x=>x.id===pad.clipId);if(!clip||!Number.isInteger(pad.start)||!Number.isInteger(pad.end)||pad.start<0||pad.end<=pad.start||pad.end>(clip?.frames??0)||!finite(pad.semitones,-24,24)||!finite(pad.gain,0,2))bad()}
 for(const pat of q.patterns){if(![1,2,4].includes(pat.bars)||!Array.isArray(pat.hits)||typeof pat.name!=='string'||pat.hits.length>2048)bad();for(const h of pat.hits){if(!q.tracks.some(t=>t.id===h.trackId)||!Number.isInteger(h.step)||h.step<0||h.step>=16*pat.bars||!finite(h.velocity,0,1)|| (h.pad!==undefined&&(!Number.isInteger(h.pad)||h.pad<0||h.pad>15))||(h.midi!==undefined&&!finite(h.midi,0,127)))bad()}}
 for(const s of q.sections)if(!q.patterns.some(p=>p.id===s.patternId)||!Number.isInteger(s.repeats)||s.repeats<1||s.repeats>16)bad();
}
