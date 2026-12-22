import {type Project,type Pattern,type Catalog,type MusicalKey,type Hit,copyPattern,defaultKey,scaleNote,composePhrase,snapshotArrangement,uid,roles} from './model.ts';
export type Locks={drums:boolean;bass:boolean;keys:boolean;samples:boolean};
export type Energy='chill'|'bounce'|'hype';
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function hookVariation(source:Pattern,key:MusicalKey,energy:Energy,seed:number,locks:Locks):Pattern{
 let state=seed>>>0;const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const style=energy==='chill'?'laidback':energy==='hype'?'busy':'groove';
 const melody=composePhrase(source,key,style,'both',Math.floor(rnd()*8));
 const drum=roles;const hits=source.hits.filter(h=>drum.includes(h.trackId)?locks.drums:h.trackId==='bass'?locks.bass:h.trackId==='tone'?locks.keys:locks.samples||!['pads','loop'].includes(h.trackId));
 if(!locks.bass)hits.push(...melody.hits.filter(h=>h.trackId==='bass'));
 if(!locks.keys){
  // A repeating two-beat motif, call/response in later half-bars, scale-constrained.
  const degree=Array.from({length:4},()=>[0,1,2,4,5][Math.floor(rnd()*5)]), rhythm=energy==='chill'?[0,6,8,14]:energy==='hype'?[0,2,4,7,8,10,12,15]:[0,3,6,8,11,14];
  for(let bar=0;bar<source.bars;bar++)for(let i=0;i<rhythm.length;i++){
   const pos=rhythm[i],d=degree[i%degree.length]+(bar%2===1&&pos>=8?2:0);
   hits.push({trackId:'tone',step:bar*16+pos,midi:scaleNote(key,3,d),lengthSteps:Math.min(16-pos,energy==='chill'?3:2),velocity:pos%4===0?.82:.58+rnd()*.15});
  }
 }
 if(!locks.drums){for(let bar=0;bar<source.bars;bar++){
  const kick=energy==='hype'?[0,4,8,12]:energy==='chill'?[0,8,11]:[0,3,8,10],hat=energy==='hype'?Array.from({length:16},(_,i)=>i):energy==='chill'?[0,4,8,12]:[0,2,4,6,8,10,12,14];
  for(const [trackId,steps] of [['kick',kick],['snare',[4,12]],['hat',hat],['clap',energy==='hype'?[4,12]:[]],['open',[6,14]],['rim',energy==='chill'?[]:[7,15]]] as [string,number[]][])for(const step of steps)if(trackId!=='rim'||rnd()>.33)hits.push({trackId,step:bar*16+step,velocity:trackId==='kick'?.88:trackId==='snare'?.76:clamp(.32+rnd()*.35+(step%4===0?.15:0),0,1)})
 }}
 return {...source,hits:hits.slice(0,2048)};
}
export type Structure='pop'|'club'|'short';
export function buildFromPattern(p:Project,source:Pattern,structure:Structure,locks:Locks):Project{
 if(p.patterns.length+6>64)throw Error('Need six free pattern slots. Start a new project or remove unused patterns.');
 const original=copyPattern(p,source,source.name+' hook');
 const make=(label:string,fn:(h:Hit)=>Hit|null)=>({...copyPattern(p,source,source.name+' '+label),hits:source.hits.flatMap(h=>{const locked=roles.includes(h.trackId)?locks.drums:['tone','chords'].includes(h.trackId)?locks.keys:h.trackId==='bass'?locks.bass:locks.samples;const next=locked?{...h}:fn(h);return next?[next]:[]})});
 const intro=make('intro',h=>h.trackId==='bass'||h.trackId==='snare'||h.trackId==='clap'||h.trackId==='kick'&&h.step%16!==0?null:{...h,velocity:h.velocity*.66});
 const verse=make('verse',h=>h.trackId==='open'||h.trackId==='clap'||h.trackId==='tone'&&h.step%16>=8?null:{...h,velocity:h.velocity*.86});
 const bridge=make('bridge',h=>h.trackId==='kick'||h.trackId==='bass'||h.trackId==='rim'?null:{...h,velocity:h.velocity*.72});
 const build=make('build',h=>({...h,velocity:Math.min(1,h.velocity*(.7+.3*h.step/(source.bars*16)))}));
 if(!locks.drums)for(let s=source.bars*16-4;s<source.bars*16;s++)if(!build.hits.some(h=>h.trackId==='rim'&&h.step===s))build.hits.push({trackId:'rim',step:s,velocity:.7+(s%4)*.06});
 const outro=make('outro',h=>h.trackId==='bass'||h.trackId==='clap'||h.trackId==='kick'&&h.step%16!==0?null:{...h,velocity:h.velocity*.58});
 const specs:[Pattern,string,number][]=structure==='pop'?[[intro,'Intro',2],[verse,'Verse',4],[build,'Pre-chorus',1],[original,'Chorus',4],[verse,'Verse 2',4],[bridge,'Bridge',2],[original,'Final chorus',4],[outro,'Outro',2]]:structure==='club'?[[intro,'Intro',2],[verse,'Groove',4],[build,'Build',2],[original,'Drop',4],[bridge,'Breakdown',2],[build,'Build 2',1],[original,'Final drop',4],[outro,'Outro',2]]:[[intro,'Intro',1],[verse,'Verse',1],[original,'Hook',2],[build,'Fill',1],[original,'Hook reprise',1],[outro,'Outro',1]];
 return {...snapshotArrangement(p),patterns:[...p.patterns,intro,verse,build,original,bridge,outro],sections:specs.map(([pat,name,repeats])=>({id:uid(),patternId:pat.id,name,repeats}))};
}
export function rankedLoops(c:Catalog,p:Project){
 const key=p.key||defaultKey;
 return Object.entries(c.assets).filter(([,a])=>a.kind==='loops'&&a.bpm).map(([id,a])=>{const delta=a.key?((key.root-a.key.root+18)%12)-6:0,modeMatch=a.key?.mode===key.mode;
 return {id,asset:a,semitones:modeMatch?delta:0,quality:modeMatch?delta===0?'Same key':'Transpose '+(delta>0?'+':'')+delta+' st':a.key?'Different scale':'Key unknown',score:Math.abs(Math.log2(p.bpm/a.bpm!))*20+(modeMatch?Math.abs(delta)*.6:a.key?10:14)};
 }).sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
}
