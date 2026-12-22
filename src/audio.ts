import {arrangement,audible,stepTime,soundFor,type Catalog,type Project,type Hit,type Pad,type Pattern} from './model';
import {stretchSupported} from './dsp';
import {EffectsRack} from './effects';
const base=import.meta.env.BASE_URL;
export const catalogURL=base+'packs/starter-01/catalog.json';
export type PCM={rate:number;data:Float32Array[]};
export function wav(p:PCM){const n=p.data[0].length,c=p.data.length,b=new ArrayBuffer(44+n*c*2),v=new DataView(b);function s(o:number,t:string){for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))}
s(0,'RIFF');v.setUint32(4,b.byteLength-8,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,c,true);v.setUint32(24,p.rate,true);v.setUint32(28,p.rate*c*2,true);v.setUint16(32,c*2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*c*2,true);for(let i=0;i<n;i++)for(let k=0;k<c;k++){const x=Math.max(-1,Math.min(1,p.data[k][i]));v.setInt16(44+(i*c+k)*2,Math.round(x*(x<0?32768:32767)),true)}return new Uint8Array(b)}
export function pcm(b:AudioBuffer):PCM{return {rate:b.sampleRate,data:Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>b.getChannelData(i).slice())}}
export function toBuffer(ctx:BaseAudioContext,p:PCM){const b=ctx.createBuffer(p.data.length,p.data[0].length,p.rate);p.data.forEach((x,i)=>b.copyToChannel(new Float32Array(x),i));return b}
export function slicePCM(p:PCM,start:number,end:number){return {rate:p.rate,data:p.data.map(x=>x.slice(start,end))}}
export class Capture {
 node:AudioWorkletNode; silent:GainNode;
 constructor(ctx:AudioContext,source:AudioNode,seconds=8){this.node=new AudioWorkletNode(ctx,'rolling-capture',{processorOptions:{seconds,channels:2}});this.silent=ctx.createGain();this.silent.gain.value=0;source.connect(this.node);this.node.connect(this.silent).connect(ctx.destination)}
 grab():Promise<PCM>{return new Promise((resolve,reject)=>{const id=crypto.randomUUID();const timeout=setTimeout(()=>{this.node.port.removeEventListener('message',f);reject(new Error('Capture timed out'))},3000);const f=(e:MessageEvent)=>{if(e.data.id!==id)return;clearTimeout(timeout);this.node.port.removeEventListener('message',f);if(!e.data.data[0].length)reject(new Error('Play or record something first'));else resolve(e.data)};this.node.port.addEventListener('message',f);this.node.port.start();this.node.port.postMessage({type:'grab',id})})}
 clear(){this.node.port.postMessage({type:'clear'})}
 close(){this.node.disconnect();this.silent.disconnect();this.node.port.close()}
}
function master(ctx:BaseAudioContext){const gain=ctx.createGain();gain.gain.value=.56;const comp=ctx.createDynamicsCompressor();comp.threshold.value=-8;comp.ratio.value=8;gain.connect(comp);comp.connect(ctx.destination);return {gain,comp}}
export const stretchKey=(pad:Pad,bpm:number,steps:number)=>[pad.clipId,pad.start,pad.end,pad.reverse,pad.semitones,bpm,steps].join(':');
export function stretchSignature(p:Project){return [...new Set(p.patterns.flatMap(pat=>pat.hits.flatMap(h=>h.pitchLock&&h.fitSteps&&h.pad!==undefined&&p.pads[h.pad]?[stretchKey(p.pads[h.pad]!,p.bpm,h.fitSteps)]:[])))].sort().join('|')}
export class Engine{
 ctx?:AudioContext; bus?:GainNode; mixCapture?:Capture; worklet=false; buffers=new Map<string,AudioBuffer>(); clips=new Map<string,PCM>(); slices=new Map<string,AudioBuffer>(); voices=new Set<AudioBufferSourceNode>(); catalog:Catalog; playing=false; next=0; step=0; timer?:number; scheduled:{time:number;step:number;pid:string;sectionId?:string}[]=[]; currentBpm=90; preview?:AudioBufferSourceNode; activePatternId=''; private loading?:Promise<void>; private opening?:Promise<AudioContext>; private previewToken=0;private rack?:EffectsRack;private stretched=new Map<string,AudioBuffer>();private stretchJob=Promise.resolve();private processedRevision=0;
 constructor(c:Catalog){this.catalog=c}
 async unlock(){
  if(!this.ctx&&!this.opening)this.opening=(async()=>{const ctx=new AudioContext();this.ctx=ctx;const resume=ctx.resume();const m=master(ctx);this.bus=m.gain;if(ctx.audioWorklet){try{await ctx.audioWorklet.addModule(base+'capture-worklet.js');this.worklet=true;this.mixCapture=new Capture(ctx,m.comp)}catch{this.worklet=false}}await resume;return ctx})();
  const ctx=await (this.opening??Promise.resolve(this.ctx!));await ctx.resume();return ctx;
 }
 async preload(){const ctx=await this.unlock();if(this.buffers.size===Object.keys(this.catalog.assets).length)return;if(!this.loading)this.loading=Promise.all(Object.entries(this.catalog.assets).map(async ([id,a])=>{if(this.buffers.has(id))return;const r=await fetch(base+'packs/starter-01/'+a.path);if(!r.ok)throw new Error('Sound pack unavailable');this.buffers.set(id,await ctx.decodeAudioData(await r.arrayBuffer()))})).then(()=>{}).finally(()=>{this.loading=undefined});await this.loading}
 bufferFor(ctx:BaseAudioContext,pad:Pad){const raw=this.clips.get(pad.clipId);if(!raw)return;const key=[pad.clipId,pad.start,pad.end,pad.reverse,ctx.sampleRate].join(':');let b=this.slices.get(key);if(!b){const p=slicePCM(raw,pad.start,pad.end);if(pad.reverse)p.data.forEach(x=>x.reverse());b=toBuffer(ctx,p);if(this.slices.size>48)this.slices.clear();this.slices.set(key,b)}return b}
 clearProcessed(){this.processedRevision++;this.slices.clear();this.stretched.clear()}
 private workerStretch(raw:PCM,frames:number,semitones:number):Promise<PCM>{
  return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./stretch-worker.ts',import.meta.url),{type:'module'});
   const timeout=window.setTimeout(()=>{worker.terminate();reject(Error('Sample processing timed out'))},45000);
   const done=()=>{clearTimeout(timeout);worker.terminate()};
   worker.onmessage=ev=>{done();if(ev.data.error)reject(Error(ev.data.error));else resolve({rate:raw.rate,data:ev.data.result})};
   worker.onerror=()=>{done();reject(Error('Could not process this sample'))};
   worker.postMessage({id:1,data:raw.data,rate:raw.rate,frames,semitones},raw.data.map(x=>x.buffer));
  });
 }
 async prepareStretches(p:Project,patterns=p.patterns){
  const revision=this.processedRevision;const job=this.stretchJob.catch(()=>{}).then(async()=>{
   if(revision!==this.processedRevision)throw Error('Project changed during sample preparation');
   const required=new Map<string,{pad:Pad;raw:PCM;frames:number}>();let bytes=0;
   for(const pat of patterns)for(const h of pat.hits)if(h.pitchLock&&h.fitSteps&&h.pad!==undefined){
    const pad=p.pads[h.pad],raw=pad&&this.clips.get(pad.clipId);if(!pad||!raw)continue;
    const k=stretchKey(pad,p.bpm,h.fitSteps);if(required.has(k))continue;
    const seconds=h.fitSteps*15/p.bpm,frames=Math.round(seconds*raw.rate);
    if(!stretchSupported((pad.end-pad.start)/raw.rate,seconds,pad.semitones))throw Error('Pitch-locked pad '+(h.pad+1)+' cannot fit this interval. Adjust trim, tempo or choose Vinyl fit.');
    bytes+=frames*raw.data.length*4;if(bytes>72*1024*1024)throw Error('Too many pitch-locked loops. Shorten or remove some fitted samples.');
    required.set(k,{pad,raw,frames});
   }
   const retainedBytes=[...this.stretched.entries()].reduce((sum,[k,b])=>sum+(required.has(k)?0:b.length*b.numberOfChannels*4),0);
   if(bytes+retainedBytes>80*1024*1024)for(const k of this.stretched.keys())if(!required.has(k))this.stretched.delete(k);
   for(const [k,{pad,raw,frames}] of required)if(!this.stretched.has(k)){
    const cut=slicePCM(raw,pad.start,pad.end);if(pad.reverse)cut.data.forEach(x=>x.reverse());
    const output=await this.workerStretch(cut,frames,pad.semitones);
    if(revision!==this.processedRevision)throw Error('Project changed during sample preparation');if(!this.ctx)throw Error('Sound engine is not open');this.stretched.set(k,toBuffer(this.ctx,output));
   }
  });this.stretchJob=job;return job;
 }
 trigger(ctx:BaseAudioContext,bus:AudioNode,p:Project,h:Hit,when:number,live=false,pat?:Pattern,maxSteps?:number,rack?:EffectsRack){
  const t=p.tracks.find(t=>t.id===h.trackId);if(!t||!audible(t,p))return;
  const pad=h.pad===undefined?null:p.pads[h.pad],asset=soundFor(p,pat,t.id),a=this.catalog.assets[asset];
  const locked=!!(pad&&h.fitSteps&&h.pitchLock),b=locked?this.stretched.get(stretchKey(pad!,p.bpm,h.fitSteps!)):h.pad!==undefined?(pad?this.bufferFor(ctx,pad):undefined):this.buffers.get(asset);if(!b)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();src.buffer=b;
  let rate=pad?2**(pad.semitones/12):a?.bpm?p.bpm/a.bpm:h.midi!==undefined&&a?.rootMidi!==undefined?2**((h.midi-a.rootMidi)/12):1;
  if(pad&&h.fitSteps)rate=locked?1:b.duration/(h.fitSteps*15/p.bpm);
  if(!Number.isFinite(rate)||rate<.01||rate>100)return;
  src.playbackRate.value=rate;gain.gain.value=0;
  let natural=b.duration/rate;
  const intended=h.lengthSteps!==undefined?Math.min(h.lengthSteps,maxSteps??h.lengthSteps)*15/p.bpm:undefined;
  if(intended!==undefined&&a?.kind==='tones'&&intended>natural&&b.duration>.06){
   const period=1/(440*2**(((a.rootMidi??60)-69)/12));const start=Math.ceil(Math.min(.12,b.duration*.22)/period)*period,end=Math.floor(Math.min(.36,b.duration*.72)/period)*period;
   if(end>start+period*2){src.loop=true;src.loopStart=start;src.loopEnd=end;natural=intended}
  }
  const limit=intended??(maxSteps!==undefined&&(a?.kind==='loops'||h.fitSteps)?maxSteps*15/p.bpm:natural),duration=Math.min(natural,limit),fade=Math.min(.005,duration/2),level=t.gain*h.velocity*(pad?.gain??1);
  if(duration<=0)return;
  gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+fade);gain.gain.setValueAtTime(level,when+duration-fade);gain.gain.linearRampToValueAtTime(0,when+duration);
  pan.pan.value=t.pan;filter.type='lowpass';filter.frequency.value=t.cutoff;let output=bus;if((t.fx?.reverb||t.fx?.delay||t.fx?.drive)){
   if(live&&!this.rack)this.rack=new EffectsRack(ctx,bus);
   output=(rack||(live?this.rack:undefined))?.input(t,p.bpm,when)??bus;
  }
  const high=t.fx?.highpass?ctx.createBiquadFilter():undefined;
  if(high){high.type='highpass';high.frequency.value=t.fx!.highpass;src.connect(high).connect(filter)}else src.connect(filter);filter.connect(gain).connect(pan).connect(output);
  if(live)this.voices.add(src);src.onended=()=>{this.voices.delete(src);src.disconnect();high?.disconnect();filter.disconnect();gain.disconnect();pan.disconnect()};src.start(when);if(src.loop||duration<natural)src.stop(when+duration);
  return src;
 }
 stopPreview(){this.previewToken++;try{this.preview?.stop()}catch{}this.preview=undefined}
 async audition(id:string){const ctx=await this.unlock();this.stopPreview();const b=this.buffers.get(id);if(b){const s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=.45;s.buffer=b;s.connect(g).connect(ctx.destination);s.start();this.preview=s;s.onended=()=>{s.disconnect();g.disconnect();if(this.preview===s)this.preview=undefined}}}
 async auditionPattern(p:Project,pat:Pattern){this.stopPreview();const token=this.previewToken,ctx=await this.unlock();const b=await this.renderBuffer({...p,normalize:false},pat.id,false,pat);if(token!==this.previewToken)return;const s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start();this.preview=s;s.onended=()=>{s.disconnect();if(this.preview===s)this.preview=undefined}}
 async pad(p:Project,i:number,midi?:number,pat?:Pattern){const ctx=await this.unlock();this.trigger(ctx,this.bus!,p,{trackId:midi===undefined?'pads':'tone',step:0,velocity:.9,pad:midi===undefined?i:undefined,midi},ctx.currentTime,true,pat)}
 async note(p:Project,pat:Pattern,trackId:string,midi:number){const ctx=await this.unlock();this.trigger(ctx,this.bus!,p,{trackId,step:0,velocity:.75,midi,lengthSteps:2},ctx.currentTime,true,pat,2)}
 start(get:()=>{p:Project;patternId:string;song:boolean},onEnd:()=>void,fromStep=0){
  if(this.playing||!this.ctx)return;this.stopPreview();this.playing=true;this.step=fromStep;this.next=this.ctx.currentTime+.08;this.scheduled=[];this.currentBpm=get().p.bpm;this.activePatternId=get().patternId;
  let compiledProject:Project|undefined,compiled:ReturnType<typeof arrangement>|undefined;
  const tick=()=>{if(!this.playing||!this.ctx)return;const {p,patternId,song}=get();if(song&&compiledProject!==p){compiled=arrangement(p);compiledProject=p}
   if(!p.patterns.some(x=>x.id===this.activePatternId)){this.activePatternId=patternId;this.step=0}
   const a=song?compiled:undefined;
   while(this.next<this.ctx.currentTime+.1){
    let pat=p.patterns.find(x=>x.id===this.activePatternId)||p.patterns[0];let limit=a?a.steps:pat.bars*16;
    if(!limit){this.stop();onEnd();return}
    if(this.step>=limit){if(song&&!p.songLoop){if(this.ctx.currentTime>=this.next-.01){this.stop();onEnd()}break}
     this.step=0;if(!song){this.activePatternId=patternId;pat=p.patterns.find(x=>x.id===patternId)||p.patterns[0];limit=pat.bars*16}}
    const local=this.step;if(local%16===0)this.currentBpm=p.bpm;
    const delta=(local%2?p.swing*.5:0)*15/this.currentBpm,when=Math.max(this.ctx.currentTime,this.next+delta),tempoProject=p.bpm===this.currentBpm?p:{...p,bpm:this.currentBpm};
    const section=a?.sections.find(s=>local>=s.start&&local<s.end);
    if(a){for(const ev of a.events.filter(ev=>ev.step===local)){const pt=p.patterns.find(pt=>pt.id===ev.patternId);this.trigger(this.ctx,this.bus!,tempoProject,ev.hit,when,true,pt,ev.until-local)}}
    else for(const h of pat.hits.filter(h=>h.step===local))this.trigger(this.ctx,this.bus!,tempoProject,h,when,true,pat,limit-local);
    this.scheduled.push({time:when,step:local,pid:section?.patternId||pat.id,sectionId:section?.id});if(this.scheduled.length>64)this.scheduled.shift();this.next+=15/this.currentBpm;this.step++;
   }
  };tick();this.timer=window.setInterval(tick,25)
 }
 position(){return this.ctx?this.scheduled.filter(x=>x.time<=this.ctx!.currentTime).at(-1):undefined}
 playhead(){return this.position()?.step??0}
 stop(){this.playing=false;clearInterval(this.timer);for(const s of this.voices)try{s.stop()}catch{}this.voices.clear();this.rack?.disconnect();this.rack=undefined;this.scheduled=[];this.stopPreview()}
 async renderBuffer(p:Project,id:string,song:boolean,override?:Pattern){
  const pat=override||p.patterns.find(x=>x.id===id)||p.patterns[0];
  const a=song?arrangement(p):{steps:pat.bars*16,events:pat.hits.map(h=>({hit:h,step:h.step,patternId:pat.id,until:pat.bars*16}))};
  const duration=a.steps*15/p.bpm;if(duration<=0||duration>180)throw new Error('Export supports arrangements up to 3 minutes. Shorten the song or export a pattern.');
  await this.prepareStretches(p,song?p.patterns.filter(x=>p.sections.some(s=>s.patternId===x.id)):[pat]);
  const tail=song&&p.exportTail?2.5:0;const ctx=new OfflineAudioContext(2,Math.round((duration+tail)*44100),44100);const {gain}=master(ctx);const rack=p.tracks.some(t=>t.fx?.reverb||t.fx?.delay||t.fx?.drive)?new EffectsRack(ctx,gain):undefined;
  for(const ev of a.events)this.trigger(ctx,gain,p,ev.hit,stepTime(ev.step,p.bpm,p.swing),false,song?p.patterns.find(x=>x.id===ev.patternId):pat,ev.until-ev.step,rack);
  return await ctx.startRendering();
 }
 async render(p:Project,id:string,song:boolean){const data=pcm(await this.renderBuffer(p,id,song));if(p.normalize){let peak=0;for(const a of data.data)for(const v of a)peak=Math.max(peak,Math.abs(v));if(peak>.0001){const gain=Math.min(4,.89/peak);for(const a of data.data)for(let i=0;i<a.length;i++)a[i]*=gain}}return wav(data)}
}
