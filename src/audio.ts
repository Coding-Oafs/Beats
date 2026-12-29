import {acousticEnvelope} from './song-assistant';
import {arrangement,audible,stepTime,soundFor,assetIds,nearestZone,type Catalog,type Project,type Hit,type Pad,type Pattern} from './model';
import {stretchSupported} from './dsp';
import {EffectsRack,hasEffects} from './effects';
import {compileTimeline,automatedTrack,synthPCM,eqDefault,type MasterMode} from './studio';
import {appleMobile,selectAudioSession,audioSessionInfo,deadline} from './audio-session';
const base=import.meta.env.BASE_URL;
export const catalogURL=base+'packs/starter-01/generated/catalog.json';
export type PCM={rate:number;data:Float32Array[]};
export function wav(p:PCM){const n=p.data[0].length,c=p.data.length,b=new ArrayBuffer(44+n*c*2),v=new DataView(b);function s(o:number,t:string){for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))}
s(0,'RIFF');v.setUint32(4,b.byteLength-8,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,c,true);v.setUint32(24,p.rate,true);v.setUint32(28,p.rate*c*2,true);v.setUint16(32,c*2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*c*2,true);for(let i=0;i<n;i++)for(let k=0;k<c;k++){const x=Math.max(-1,Math.min(1,p.data[k][i]));v.setInt16(44+(i*c+k)*2,Math.round(x*(x<0?32768:32767)),true)}return new Uint8Array(b)}
export function pcm(b:AudioBuffer):PCM{return {rate:b.sampleRate,data:Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>b.getChannelData(i).slice())}}
export function toBuffer(ctx:BaseAudioContext,p:PCM){const b=ctx.createBuffer(p.data.length,p.data[0].length,p.rate);p.data.forEach((x,i)=>b.copyToChannel(new Float32Array(x),i));return b}
export function slicePCM(p:PCM,start:number,end:number){return {rate:p.rate,data:p.data.map(x=>x.slice(start,end))}}
export class Capture {
 node:AudioWorkletNode; silent:GainNode;
 constructor(ctx:AudioContext,private source:AudioNode,seconds=8){this.node=new AudioWorkletNode(ctx,'rolling-capture',{processorOptions:{seconds,channels:2}});this.silent=ctx.createGain();this.silent.gain.value=0;source.connect(this.node);this.node.connect(this.silent).connect(ctx.destination)}
 grab():Promise<PCM>{return new Promise((resolve,reject)=>{const id=crypto.randomUUID();const timeout=setTimeout(()=>{this.node.port.removeEventListener('message',f);reject(new Error('Capture timed out'))},3000);const f=(e:MessageEvent)=>{if(e.data.id!==id)return;clearTimeout(timeout);this.node.port.removeEventListener('message',f);if(!e.data.data[0].length)reject(new Error('Play or record something first'));else resolve(e.data)};this.node.port.addEventListener('message',f);this.node.port.start();this.node.port.postMessage({type:'grab',id})})}
 clear(){this.node.port.postMessage({type:'clear'})}
 close(){try{this.source.disconnect(this.node)}catch{}this.node.disconnect();this.silent.disconnect();this.node.port.close()}
}
function master(ctx:BaseAudioContext,mode:MasterMode='clean'){const gain=ctx.createGain(),comp=ctx.createDynamicsCompressor(),limit=ctx.createDynamicsCompressor();gain.connect(comp).connect(limit).connect(ctx.destination);limit.threshold.value=-1;limit.knee.value=0;limit.ratio.value=20;limit.attack.value=.001;limit.release.value=.08;const result={gain,comp,limit};setMaster(result,mode);return result}
function setMaster(m:ReturnType<typeof master>,mode:MasterMode){m.gain.gain.value=mode==='loud'?.8:mode==='warm'?.62:.56;m.comp.threshold.value=mode==='loud'?-15:mode==='warm'?-11:-8;m.comp.ratio.value=mode==='warm'?4:mode==='loud'?10:8}

export const stretchKey=(pad:Pad,bpm:number,steps:number)=>[pad.clipId,pad.start,pad.end,pad.reverse,pad.semitones,bpm,steps].join(':');
export function stretchSignature(p:Project){return [...new Set(p.patterns.flatMap(pat=>pat.hits.flatMap(h=>h.pitchLock&&h.fitSteps&&h.pad!==undefined&&p.pads[h.pad]?[stretchKey(p.pads[h.pad]!,p.bpm,h.fitSteps)]:[])))].sort().join('|')}
export class Engine{
 ctx?:AudioContext; bus?:GainNode; mixCapture?:Capture; worklet=false; buffers=new Map<string,AudioBuffer>(); clips=new Map<string,PCM>(); slices=new Map<string,AudioBuffer>(); voices=new Set<AudioBufferSourceNode>(); catalog:Catalog; playing=false; next=0; step=0; timer?:number; scheduled:{time:number;step:number;pid:string;sectionId?:string}[]=[]; currentBpm=90; preview?:AudioBufferSourceNode; activePatternId=''; private loading?:Promise<void>;private pinned=new Set<string>();private zoneBuffers=new Map<string,Map<string,AudioBuffer>>();private clicks=new Set<OscillatorNode>();metronome=false; private captureTask?:Promise<boolean>;private recording=false;private meterTap?:AudioNode;private mediaTest?:HTMLAudioElement;onAudioProblem?:(message:string)=>void; private previewToken=0;private rack?:EffectsRack;private stretched=new Map<string,AudioBuffer>();private stretchJob=Promise.resolve();private processedRevision=0;private masterNodes?:ReturnType<typeof master>;private meters:AnalyserNode[]=[];private synthCache=new Map<string,AudioBuffer>();private lastMaster?:MasterMode;
 constructor(c:Catalog){this.catalog=c}
 // This method is called from the original Play/pad gesture. Resume and a zero-valued
 // one-frame source are started synchronously, before any fetch or worklet promise.
 async unlock(){
  selectAudioSession(this.recording?'play-and-record':'playback');
  if(!this.ctx||this.ctx.state==='closed'){
   this.resetAudio();
   selectAudioSession(this.recording?'play-and-record':'playback');
   const ctx=new AudioContext();this.ctx=ctx;
   const m=master(ctx);this.masterNodes=m;this.bus=m.gain;this.lastMaster=undefined;
  }
  const ctx=this.ctx;
  if(ctx.state!=='running'){
   try{
    const silent=ctx.createBufferSource();silent.buffer=ctx.createBuffer(1,1,ctx.sampleRate);silent.connect(ctx.destination);silent.onended=()=>silent.disconnect();silent.start();
    const resuming=ctx.resume();await deadline(resuming,3500,'Audio output did not resume. Tap Play again or Restart audio.');
    if(ctx!==this.ctx||String(ctx.state)!=='running')throw Error('Audio output is interrupted. Tap Play again.');
   }catch(err){
    if(ctx===this.ctx){this.resetAudio();this.onAudioProblem?.('Audio could not start. Tap Play again, or use Restart audio in Project.')}
    throw err;
   }
  }
  if(ctx!==this.ctx)throw Error('Audio was restarted. Tap Play again.');
  // A rejected/hanging AudioWorklet must never prevent music playback.
  void this.ensureCapture();
  return ctx;
 }
 ensureCapture():Promise<boolean>{
  const ctx=this.ctx,m=this.masterNodes;
  if(!ctx||!m||!ctx.audioWorklet)return Promise.resolve(false);
  if(this.mixCapture&&this.worklet)return Promise.resolve(true);
  if(!this.captureTask){
   const task=Promise.resolve().then(()=>ctx.audioWorklet.addModule(base+'capture-worklet.js')).then(()=>{
    if(ctx!==this.ctx)return false;
    this.mixCapture=new Capture(ctx,m.limit);this.worklet=true;return true;
   }).catch(()=>{if(ctx===this.ctx)this.worklet=false;return false});
   this.captureTask=task;
  }
  return deadline(this.captureTask,1800,'Recording setup timed out').catch(()=>false);
 }
 setRecording(active:boolean){this.recording=active;selectAudioSession(active?'play-and-record':'playback')}
 resetAudio(){
  this.stop();this.stopMeters();this.mediaTest?.pause();this.mediaTest=undefined;
  try{this.mixCapture?.close()}catch{}
  this.mixCapture=undefined;this.captureTask=undefined;this.worklet=false;
  const old=this.ctx;this.ctx=undefined;this.bus=undefined;this.masterNodes=undefined;this.lastMaster=undefined;this.recording=false;
  if(old&&old.state!=='closed'){try{void old.close().catch(()=>{})}catch{}}
  // Preserve decoded pack buffers and every project PCM clip; invalidate only
  // disposable processed caches and live graph. AudioBuffers can be reused across contexts.
  this.clearProcessed();
 }
 audioInfo(){return {context:this.ctx?.state||'not started',session:audioSessionInfo(),loaded:this.buffers.size,total:Object.keys(this.catalog.assets).length,capture:this.worklet?'ready':'not ready'}}
 async testSound(){
  const ctx=await this.unlock();this.stopPreview();const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime+.025;osc.frequency.value=523.25;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.14,now+.02);gain.gain.setValueAtTime(.14,now+.27);gain.gain.linearRampToValueAtTime(0,now+.33);osc.connect(gain).connect(this.bus!);osc.start(now);osc.stop(now+.34);osc.onended=()=>{osc.disconnect();gain.disconnect()};
 }
 async testDevice(){
  // Plain media-element playback tests the device's output independently of the Web Audio graph.
  this.mediaTest?.pause();selectAudioSession('playback');const asset=Object.values(this.catalog.assets).find(a=>a.kind==='tones');if(!asset)throw Error('No test sound is available');
  const audio=new Audio(base+'packs/starter-01/'+asset.path);this.mediaTest=audio;audio.volume=.5;audio.onended=()=>{if(this.mediaTest===audio)this.mediaTest=undefined};await deadline(audio.play(),3500,'Device playback did not start. Check media volume and audio route.');
 }
 // Load the small starter pack once; load expanded sounds only as needed.
 async preload(project?:Project,extra:string[]=[]){
  const ctx=await this.unlock();
  if(project)this.pinned=new Set(assetIds(project));
  const required=[...new Set([...Object.keys(this.catalog.assets).filter(id=>!this.catalog.assets[id].path.startsWith('generated/')&&!this.catalog.assets[id].recorded),...(project?assetIds(project):[]),...extra])];
  const job=(this.loading||Promise.resolve()).catch(()=>{}).then(async()=>{
   const pending=required.filter(id=>this.catalog.assets[id]&&!this.buffers.has(id));
   const load=async()=>{while(pending.length){const id=pending.shift()!,a=this.catalog.assets[id];const decode=async(path:string)=>{const r=await deadline(fetch(base+'packs/starter-01/'+path),12000,'Sound pack download timed out. Try again.');if(!r.ok)throw Error('Sound pack unavailable. Reconnect and try again.');return await deadline(ctx.decodeAudioData(await r.arrayBuffer()),12000,'Sound decoding timed out. Try Restart audio.')};if(a.zones?.length){const zones=new Map<string,AudioBuffer>();for(const z of a.zones)zones.set(z.path,await decode(z.path));this.zoneBuffers.set(id,zones);this.buffers.set(id,zones.get(a.path)!)}else this.buffers.set(id,await decode(a.path))}};
   await Promise.all(Array.from({length:appleMobile()?4:8},load));
   const evictable=[...this.buffers.entries()].filter(([id])=>(this.catalog.assets[id]?.path.startsWith('generated/')||this.catalog.assets[id]?.recorded)&&!this.pinned.has(id)&&!extra.includes(id));const bytesFor=(id:string,b:AudioBuffer)=>this.zoneBuffers.has(id)?[...this.zoneBuffers.get(id)!.values()].reduce((n,b)=>n+b.length*b.numberOfChannels*4,0):b.length*b.numberOfChannels*4;let bytes=evictable.reduce((n,[id,b])=>n+bytesFor(id,b),0);for(const [id,b] of evictable){if(bytes<=12*1024*1024)break;bytes-=bytesFor(id,b);this.buffers.delete(id);this.zoneBuffers.delete(id)}
  });
  this.loading=job;try{await job}finally{if(this.loading===job)this.loading=undefined}
 }
 bufferFor(ctx:BaseAudioContext,pad:Pad){const raw=this.clips.get(pad.clipId);if(!raw)return;const key=[pad.clipId,pad.start,pad.end,pad.reverse,ctx.sampleRate].join(':');let b=this.slices.get(key);if(!b){const p=slicePCM(raw,pad.start,pad.end);if(pad.reverse)p.data.forEach(x=>x.reverse());b=toBuffer(ctx,p);if(this.slices.size>48)this.slices.clear();this.slices.set(key,b)}return b}
 clearProcessed(){this.processedRevision++;this.slices.clear();this.stretched.clear();this.synthCache.clear()}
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
 meter(){
  const ctx=this.ctx,m=this.masterNodes;if(!ctx||!m)return [0,0];if(!this.meters.length){
   try{const split=ctx.createChannelSplitter(2);m.limit.connect(split);this.meterTap=split;this.meters=[ctx.createAnalyser(),ctx.createAnalyser()];this.meters.forEach((a,i)=>{a.fftSize=256;split.connect(a,i)})}catch{this.stopMeters();return [0,0]}
  }
  return this.meters.map(a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);let peak=0;for(const v of x)peak=Math.max(peak,Math.abs(v));return peak})
 }
 stopMeters(){if(this.meterTap){try{this.masterNodes?.limit.disconnect(this.meterTap)}catch{}try{this.meterTap.disconnect()}catch{}}for(const a of this.meters)try{a.disconnect()}catch{}this.meters=[];this.meterTap=undefined}
 private dynamicBuffer(ctx:BaseAudioContext,p:Project,asset:string){if(asset.startsWith('sample:')){const id=asset.slice(7),raw=this.clips.get(id);return raw?this.bufferFor(ctx,{clipId:id,start:0,end:raw.data[0].length,name:'',reverse:false,semitones:0,gain:1}):undefined}
  const synth=p.synths?.find(s=>'synth:'+s.id===asset);if(!synth)return;const key=JSON.stringify(synth)+':'+ctx.sampleRate;let b=this.synthCache.get(key);if(!b){b=toBuffer(ctx,{rate:44100,data:[synthPCM(synth)]});if(this.synthCache.size>24)this.synthCache.clear();this.synthCache.set(key,b)}return b}
 trigger(ctx:BaseAudioContext,bus:AudioNode,p:Project,h:Hit,when:number,live=false,pat?:Pattern,maxSteps?:number,rack?:EffectsRack,songStep?:number,kicks?:number[]){
  const original=p.tracks.find(t=>t.id===h.trackId);if(!original||!audible(original,p))return;const t=songStep===undefined?original:automatedTrack(p,original,songStep);
  const pad=h.pad===undefined?null:p.pads[h.pad],asset=soundFor(p,pat,t.id),synth=h.clipId?undefined:p.synths?.find(s=>'synth:'+s.id===asset),sampleRoot=asset.startsWith('sample:')?p.clips.find(c=>'sample:'+c.id===asset)?.rootMidi:undefined,a=this.catalog.assets[asset]||(synth?{kind:'tones',rootMidi:60,bpm:undefined}:sampleRoot!==undefined?{kind:'tones',rootMidi:sampleRoot,bpm:undefined}:undefined);
  const zone=h.midi!==undefined&&!h.clipId&&h.pad===undefined&&this.catalog.assets[asset]?nearestZone(this.catalog.assets[asset],h.midi):undefined;const direct=h.clipId?this.dynamicBuffer(ctx,p,'sample:'+h.clipId):undefined;const locked=!!(pad&&h.fitSteps&&h.pitchLock),b=h.clipId?direct:locked?this.stretched.get(stretchKey(pad!,p.bpm,h.fitSteps!)):h.pad!==undefined?(pad?this.bufferFor(ctx,pad):undefined):((zone?this.zoneBuffers.get(asset)?.get(zone.path):undefined)||this.buffers.get(asset)||this.dynamicBuffer(ctx,p,asset));if(!b)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();src.buffer=b;
  let rate=h.clipId?1:pad?2**(pad.semitones/12):a?.bpm?p.bpm/a.bpm:h.midi!==undefined&&a?.rootMidi!==undefined?2**((h.midi-(zone?.rootMidi??a.rootMidi))/12):1;
  if(pad&&h.fitSteps)rate=locked?1:b.duration/(h.fitSteps*15/p.bpm);
  if(!Number.isFinite(rate)||rate<.01||rate>100)return;
  src.playbackRate.value=rate;gain.gain.value=0;
  const offset=h.clipId?Math.max(0,h.clipOffset||0):0;if(offset>=b.duration)return;let natural=(b.duration-offset)/rate;
  const intended=h.lengthSteps!==undefined?Math.min(h.lengthSteps,maxSteps??h.lengthSteps)*15/p.bpm:undefined;
  if(h.clipId&&h.loopAudio&&intended!==undefined){src.loop=true;src.loopStart=0;src.loopEnd=b.duration;natural=intended}
  if(intended!==undefined&&zone?.loopStart!==undefined&&zone.loopEnd!==undefined&&intended>natural){src.loop=true;src.loopStart=zone.loopStart;src.loopEnd=zone.loopEnd;natural=intended}
  else if(!zone&&intended!==undefined&&a?.kind==='tones'&&sampleRoot===undefined&&!h.clipId&&intended>natural&&b.duration>.06){
   const period=1/(440*2**(((a.rootMidi??60)-69)/12));const start=Math.ceil(Math.min(.12,b.duration*.22)/period)*period,end=Math.floor(Math.min(.36,b.duration*.72)/period)*period;
   if(end>start+period*2){src.loop=true;src.loopStart=start;src.loopEnd=end;natural=intended}
  }
  const limit=intended??(maxSteps!==undefined&&(a?.kind==='loops'||h.fitSteps)?maxSteps*15/p.bpm:natural),originalDuration=Math.min(natural,limit),expression=zone&&t.expression?acousticEnvelope(t.expression,h.velocity,originalDuration,this.catalog.assets[asset]?.family):undefined,duration=expression?.duration??originalDuration,fade=Math.min(zone?.loopEnd!==undefined?.018:.005,duration/2),level=t.gain*h.velocity*(pad?.gain??1)*(expression?.level??1);
  if(duration<=0)return;
  if(synth){const attack=Math.min(synth.attack,duration*.4),release=Math.min(synth.release,duration*.4),decay=Math.min(synth.decay,Math.max(0,duration-attack-release));gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+attack);gain.gain.linearRampToValueAtTime(level*synth.sustain,when+attack+decay);gain.gain.setValueAtTime(level*synth.sustain,when+duration-release);gain.gain.linearRampToValueAtTime(0,when+duration)}
  else if(expression){gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+expression.attack);gain.gain.linearRampToValueAtTime(level*expression.sustain,when+duration-expression.release);gain.gain.linearRampToValueAtTime(0,when+duration)}
  else {gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+fade);gain.gain.setValueAtTime(level,when+duration-fade);gain.gain.linearRampToValueAtTime(0,when+duration)}
  pan.pan.value=t.pan;filter.type='lowpass';filter.frequency.value=Math.min(t.cutoff,expression?.cutoff??t.cutoff);let output=bus;if(hasEffects(t)){
   if(live&&!this.rack)this.rack=new EffectsRack(ctx,bus);
   output=(rack||(live?this.rack:undefined))?.input(t,p.bpm,when)??bus;
  }
  const high=t.fx?.highpass?ctx.createBiquadFilter():undefined;
  if(high){high.type='highpass';high.frequency.value=t.fx!.highpass;src.connect(high).connect(filter)}else src.connect(filter);
  const extra:AudioNode[]=[];let chain:AudioNode=filter;const eq=t.eq||eqDefault;
  for(const [type,f,db] of [['lowshelf',180,eq.low],['peaking',1100,eq.mid],['highshelf',5500,eq.high]] as [BiquadFilterType,number,number][]){if(!db)continue;const node=ctx.createBiquadFilter();node.type=type;node.frequency.value=f;node.gain.value=db;chain.connect(node);chain=node;extra.push(node)}
  if(eq.compress>0){const node=ctx.createDynamicsCompressor();node.threshold.value=-12-eq.compress*18;node.ratio.value=1+eq.compress*9;chain.connect(node);chain=node;extra.push(node)}
  chain.connect(gain);let post:AudioNode=gain;
  if(eq.duck>0&&t.id!=='kick'){const duck=ctx.createGain(),unit=15/p.bpm,at=songStep??h.step,positions=kicks??(pat?.hits.filter(k=>k.trackId==='kick').map(k=>k.step)||[]),intervals=positions.map(k=>(k-at)*unit).filter(x=>x>=-.12&&x<duration);duck.gain.value=1;for(const delta of intervals){const a=Math.max(0,delta);duck.gain.setValueAtTime(1-eq.duck*.85,when+a);duck.gain.linearRampToValueAtTime(1,when+Math.min(duration,a+.12))}gain.connect(duck);post=duck;extra.push(duck)}
  post.connect(pan).connect(output);
  if(live)this.voices.add(src);src.onended=()=>{this.voices.delete(src);src.disconnect();high?.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();extra.forEach(n=>n.disconnect())};src.start(when,offset);if(src.loop||duration<natural)src.stop(when+duration);
  return src;
 }
 stopPreview(){this.previewToken++;try{this.preview?.stop()}catch{}this.preview=undefined}
 async audition(id:string){await this.preload(undefined,[id]);const ctx=await this.unlock();this.stopPreview();const b=this.buffers.get(id);if(b){const s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=.45;s.buffer=b;s.connect(g).connect(ctx.destination);s.start();this.preview=s;s.onended=()=>{s.disconnect();g.disconnect();if(this.preview===s)this.preview=undefined}}}
 async auditionMatched(id:string,bpm:number,semitones:number){
  this.stopPreview();const token=this.previewToken,ctx=await this.unlock();await this.preload(undefined,[id]);const a=this.catalog.assets[id],buffer=this.buffers.get(id);if(!a?.bars||!buffer)throw Error('Loop not available');
  const duration=a.bars*240/bpm;if(!stretchSupported(buffer.duration,duration,semitones))throw Error('Loop cannot be matched at this tempo');const raw=pcm(buffer),fit=await this.workerStretch(raw,Math.round(raw.rate*duration),semitones);if(token!==this.previewToken)return;
  const s=ctx.createBufferSource(),gain=ctx.createGain();s.buffer=toBuffer(ctx,fit);gain.gain.value=.48;s.connect(gain).connect(ctx.destination);this.preview=s;s.onended=()=>{s.disconnect();gain.disconnect();if(this.preview===s)this.preview=undefined};s.start()
 }
 async auditionPattern(p:Project,pat:Pattern){this.stopPreview();const token=this.previewToken,ctx=await this.unlock();const b=await this.renderBuffer({...p,normalize:false},pat.id,false,pat);if(token!==this.previewToken)return;const s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start();this.preview=s;s.onended=()=>{s.disconnect();if(this.preview===s)this.preview=undefined}}
 async pad(p:Project,i:number,midi?:number,pat?:Pattern){const ctx=await this.unlock();this.trigger(ctx,this.bus!,p,{trackId:midi===undefined?'pads':'tone',step:0,velocity:.9,pad:midi===undefined?i:undefined,midi},ctx.currentTime,true,pat)}
 async note(p:Project,pat:Pattern,trackId:string,midi:number){await this.preload(p,[soundFor(p,pat,trackId)]);const ctx=await this.unlock();this.trigger(ctx,this.bus!,p,{trackId,step:0,velocity:.75,midi,lengthSteps:2},ctx.currentTime,true,pat,2)}
 private click(when:number,accent=false){if(!this.ctx)return;const ctx=this.ctx,osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=accent?1320:880;gain.gain.setValueAtTime(.001,when);gain.gain.linearRampToValueAtTime(.075,when+.005);gain.gain.exponentialRampToValueAtTime(.001,when+.055);osc.connect(gain).connect(ctx.destination);this.clicks.add(osc);osc.start(when);osc.stop(when+.06);osc.onended=()=>{this.clicks.delete(osc);osc.disconnect();gain.disconnect()}}
 start(get:()=>{p:Project;patternId:string;song:boolean;timeline?:boolean},onEnd:()=>void,fromStep=0,countIn=false){
  if(this.playing)return;if(!this.ctx||this.ctx.state!=='running')throw Error('Audio is not running. Tap Play again.');this.stopPreview();this.playing=true;this.step=fromStep;this.next=this.ctx.currentTime+.08;this.scheduled=[];this.currentBpm=get().p.bpm;this.activePatternId=get().patternId;if(countIn){for(let i=0;i<4;i++)this.click(this.next+i*60/this.currentBpm,i===0);this.next+=240/this.currentBpm}
  let compiledProject:Project|undefined,compiled:ReturnType<typeof arrangement>|undefined,compiledTimeline=false,eventsByStep=new Map<number,ReturnType<typeof arrangement>['events']>(),kickSteps:number[]=[];
  let lastClock=this.ctx.currentTime,lastAdvance=performance.now();
  const abort=(message:string)=>{this.stop();onEnd();this.onAudioProblem?.(message)};
  const tick=()=>{if(!this.playing||!this.ctx)return;
   if(this.ctx.state!=='running'){abort('Audio was interrupted. Tap Play to resume.');return}
   if(this.ctx.currentTime>lastClock){lastClock=this.ctx.currentTime;lastAdvance=performance.now()}
   else if(performance.now()-lastAdvance>2500){abort('Audio clock stopped. Tap Restart audio in Project, then Play.');return}
   try{const {p,patternId,song,timeline}=get();const mode=p.masterMode||'clean';if(mode!==this.lastMaster&&this.masterNodes){setMaster(this.masterNodes,mode);this.lastMaster=mode}if(song&&(compiledProject!==p||compiledTimeline!==!!timeline)){compiled=timeline?compileTimeline(p):arrangement(p);compiledProject=p;compiledTimeline=!!timeline;eventsByStep=new Map();for(const ev of compiled.events){const list=eventsByStep.get(ev.step)||[];list.push(ev);eventsByStep.set(ev.step,list)}kickSteps=compiled.events.filter(ev=>ev.hit.trackId==='kick').map(ev=>ev.step)}
   if(!p.patterns.some(x=>x.id===this.activePatternId)){this.activePatternId=patternId;this.step=0}
   const a=song?compiled:undefined;
   while(this.next<this.ctx.currentTime+.1){
    let pat=p.patterns.find(x=>x.id===this.activePatternId)||p.patterns[0];let limit=a?a.steps:pat.bars*16;
    if(!limit){this.stop();onEnd();return}
    if(this.step>=limit){if(song&&!p.songLoop){if(this.ctx.currentTime>=this.next-.01){this.stop();onEnd()}break}
     this.step=0;if(!song){this.activePatternId=patternId;pat=p.patterns.find(x=>x.id===patternId)||p.patterns[0];limit=pat.bars*16}}
    const local=this.step;if(local%16===0)this.currentBpm=p.bpm;
    const delta=(local%2?p.swing*.5:0)*15/this.currentBpm,when=Math.max(this.ctx.currentTime,this.next+delta),tempoProject=p.bpm===this.currentBpm?p:{...p,bpm:this.currentBpm};
    if(this.metronome&&local%4===0)this.click(when,local%16===0);
    const section=a?.sections.find(s=>local>=s.start&&local<s.end);
    if(a){for(const ev of (eventsByStep.get(local)||[])){const pt=p.patterns.find(pt=>pt.id===ev.patternId);this.trigger(this.ctx,this.bus!,tempoProject,ev.hit,Math.max(this.ctx.currentTime,when+(ev.hit.timing||0)*15/this.currentBpm),true,pt,ev.until-local,undefined,local,kickSteps)}}
    else for(const h of pat.hits.filter(h=>h.step===local))this.trigger(this.ctx,this.bus!,tempoProject,h,Math.max(this.ctx.currentTime,when+(h.timing||0)*15/this.currentBpm),true,pat,limit-local);
    this.scheduled.push({time:when,step:local,pid:section?.patternId||pat.id,sectionId:section?.id});if(this.scheduled.length>64)this.scheduled.shift();this.next+=15/this.currentBpm;this.step++;
   }
   }catch(err){abort('Audio scheduling stopped. '+(err instanceof Error?err.message:String(err)))}
  };tick();if(this.playing)this.timer=window.setInterval(tick,25)
 }
 position(){return this.ctx?this.scheduled.filter(x=>x.time<=this.ctx!.currentTime).at(-1):undefined}
 playhead(){return this.position()?.step??0}
 stop(){for(const click of this.clicks)try{click.stop()}catch{}this.clicks.clear();this.mediaTest?.pause();this.mediaTest=undefined;this.playing=false;clearInterval(this.timer);for(const s of this.voices)try{s.stop()}catch{}this.voices.clear();this.rack?.disconnect();this.rack=undefined;this.scheduled=[];this.stopPreview()}
 async renderBuffer(p:Project,id:string,song:boolean,override?:Pattern,timeline=false){
  const pat=override||p.patterns.find(x=>x.id===id)||p.patterns[0];
  const a=song?(timeline?compileTimeline(p):arrangement(p)):{steps:pat.bars*16,events:pat.hits.map(h=>({hit:h,step:h.step,patternId:pat.id,until:pat.bars*16}))};
  const duration=a.steps*15/p.bpm,max=appleMobile()?240:360;if(duration<=0||duration>max)throw new Error('Export supports arrangements up to '+max/60+' minutes on this device. Shorten the song or export a pattern.');
  if(a.events.length>60000)throw Error('Too many events for a single export. Simplify or export sections.');
  await this.preload(p,Object.values(pat.sounds||{}));
  await this.prepareStretches(p,song?p.patterns.filter(x=>timeline?p.timeline?.some(s=>s.patternId===x.id):p.sections.some(s=>s.patternId===x.id)):[pat]);
  const tail=song&&p.exportTail?2.5:0;const ctx=new OfflineAudioContext(2,Math.round((duration+tail)*44100),44100);const {gain}=master(ctx,p.masterMode);const rack=(p.tracks.some(hasEffects)||song&&p.automation?.some(x=>x.param==='reverb'||x.param==='delay'))?new EffectsRack(ctx,gain):undefined;
  const kicks=a.events.filter(ev=>ev.hit.trackId==='kick').map(ev=>ev.step);for(const ev of a.events)this.trigger(ctx,gain,p,ev.hit,Math.max(0,stepTime(ev.step,p.bpm,p.swing)+(ev.hit.timing||0)*15/p.bpm),false,song?p.patterns.find(x=>x.id===ev.patternId):pat,ev.until-ev.step,rack,song?ev.step:undefined,kicks);
  return await ctx.startRendering();
 }
 async analyze(p:Project,id:string,song:boolean,timeline=false){
  const b=await this.renderBuffer(p,id,song,undefined,timeline);let peak=0,energy=0,side=0,mid=0,n=b.length;const left=b.getChannelData(0),right=b.getChannelData(1);
  for(let i=0;i<n;i++){const l=left[i],r=right[i];peak=Math.max(peak,Math.abs(l),Math.abs(r));energy+=(l*l+r*r)/2;side+=(l-r)**2;mid+=(l+r)**2}
  return {peakDb:20*Math.log10(Math.max(1e-8,peak)),rmsDb:10*Math.log10(Math.max(1e-16,energy/n)),width:100*Math.sqrt(side/(mid+side+1e-12)),clipped:peak>=.999};
 }
 async render(p:Project,id:string,song:boolean,timeline=false){const buffer=await this.renderBuffer(p,id,song,undefined,timeline),data={rate:buffer.sampleRate,data:Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))};if(p.normalize){let peak=0;for(const a of data.data)for(const v of a)peak=Math.max(peak,Math.abs(v));if(peak>.0001){const gain=Math.min(4,.89/peak);for(const a of data.data)for(let i=0;i<a.length;i++)a[i]*=gain}}return wav(data)}
}
