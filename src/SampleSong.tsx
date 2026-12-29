import {useState,useEffect,useRef} from 'react';
import {type Catalog,type Project,type Pattern} from './model';
import {grooves} from './part-patterns';
import {analyzeSample} from './sample-tools';
import {stretchSupported} from './dsp';
import {makeSampleSong,suggestedSampleFit,type SampleSongOptions,type AudioSelection,type SampleAccompaniment} from './sample-song';
import {type Palette,type Mood} from './song-lab';
const notes=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
type Result=ReturnType<typeof makeSampleSong>;
export function SampleSong({catalog,raw,name,bpm,root,mood,onPreview,onCreate,onStop,notify,busy}:{catalog:Catalog;raw:AudioSelection;name:string;bpm:number;root:number;mood:Mood;onPreview:(r:Result,raw:AudioSelection)=>Promise<void>;onCreate:(r:Result,raw:AudioSelection)=>void;onStop:()=>void;notify:(s:string)=>void;busy:boolean}){
 const seconds=raw.data[0].length/raw.rate;
 const [info,setInfo]=useState<ReturnType<typeof analyzeSample>|null>(null),[options,setOptions]=useState<SampleSongOptions>(()=>({groove:'groove-3',palette:'hybrid',root,mood,...suggestedSampleFit(seconds,null,bpm),accompaniment:'sparse'})),[result,setResult]=useState<Result|null>(null),[loading,setLoading]=useState(false);
 const token=useRef(0),previous=useRef(raw);useEffect(()=>()=>{token.current++},[]);
 useEffect(()=>{if(previous.current===raw)return;previous.current=raw;reset();setInfo(null);setOptions(o=>({...o,...suggestedSampleFit(seconds,null,bpm)}))},[raw]);
 function reset(){token.current++;onStop();setResult(null);setLoading(false)}
 function patch(x:Partial<SampleSongOptions>){reset();setOptions(o=>({...o,...x}))}
 function detect(){try{const a=analyzeSample(raw.data,raw.rate);setInfo(a);patch({...suggestedSampleFit(seconds,a.bpm,bpm),...(a.key?{root:a.key.root,mood:a.key.mode==='major'?'bright':'moody'}:a.root!==null?{root:a.root}:{})});notify('Sample analyzed · review the tempo and key')}catch(e){notify(String(e))}}
 const target=options.bars*240/options.bpm,valid=stretchSupported(seconds,target,0);
 function make(){return makeSampleSong(catalog,raw,name,options,crypto.getRandomValues(new Uint32Array(1))[0])}
 async function preview(){reset();try{const r=make();setResult(r);setLoading(true);const t=++token.current;await onPreview(r,raw);if(t===token.current)setLoading(false)}catch(e){notify(String(e));setLoading(false)}}
 return <div className="sample-songwriter"><h3>Build a song around this sample</h3><p className="hint">Generate new, original accompaniment and keep your selected audio pitch-locked to the groove. No audio is uploaded.</p><button className="wide" onClick={detect}>✦ Suggest tempo & key</button>{info&&<p className="hint">Estimate: {info.bpm?info.bpm+' BPM':'tempo uncertain'} · {info.key?notes[info.key.root]+' '+info.key.mode:info.root!==null?'pitch center '+notes[info.root]+'; mode uncertain':'key uncertain'}. Adjust below by ear.</p>}
 <label className="field-label">Groove<select aria-label="Sample song groove" value={options.groove} onChange={e=>patch({groove:e.target.value})}>{grooves.map(g=><option key={g.id} value={g.id}>{g.genre} · {g.name}</option>)}</select></label>
 <div className="lab-fields"><label className="field-label">Tempo <input aria-label="Sample song tempo" type="number" min="60" max="180" value={options.bpm} onChange={e=>patch({bpm:Math.max(60,Math.min(180,+e.target.value||60))})}/></label><label className="field-label">Fit sample<select aria-label="Sample song bars" value={options.bars} onChange={e=>patch({bars:+e.target.value as 1|2|4})}>{[1,2,4].map(n=><option key={n} value={n}>{n} bar{n===1?'':'s'}</option>)}</select></label></div>
 <div className="lab-fields"><label className="field-label">Root<select aria-label="Sample song root" value={options.root} onChange={e=>patch({root:+e.target.value})}>{notes.map((n,i)=><option key={i} value={i}>{n}</option>)}</select></label><label className="field-label">Scale<select aria-label="Sample song scale" value={options.mood} onChange={e=>patch({mood:e.target.value as Mood})}><option value="bright">Major</option><option value="moody">Minor</option></select></label></div>
 <label className="field-label">Instruments<select aria-label="Sample song palette" value={options.palette} onChange={e=>patch({palette:e.target.value as Palette})}><option value="hybrid">Hybrid</option><option value="acoustic">Traditional instruments</option><option value="electronic">Electronic</option></select></label>
 <label className="field-label">Accompaniment<select aria-label="Sample accompaniment" value={options.accompaniment} onChange={e=>patch({accompaniment:e.target.value as SampleAccompaniment})}><option value="sparse">Sample forward · sparse instruments</option><option value="full">Full melodic arrangement</option><option value="drums">Drums only · no key assumptions</option></select></label>
 <div className="assistant-caption"><b>{seconds.toFixed(2)}s → {target.toFixed(2)}s</b><span>{valid?'Pitch-preserving fit':'Adjust tempo, bars or trim'}</span></div>
 <div className="part-actions"><button disabled={!valid||loading||busy} onClick={()=>void preview()}>{loading?'Preparing…':'▶ Preview sample song'}</button><button onClick={()=>{token.current++;onStop();setLoading(false)}}>■ Stop</button><button className="primary" disabled={!valid||loading||busy} onClick={()=>{try{onStop();onCreate(result||make(),raw)}catch(e){notify(String(e))}}}>Create sample song</button></div><p className="hint">Creates a separate song; your existing project remains saved.</p></div>
}
