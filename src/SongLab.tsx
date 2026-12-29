import {useState,useRef,useEffect} from 'react';
import {type Catalog,type Project,arrangement} from './model';
import {grooves} from './part-patterns';
import {generateSongIdeas,labDefaults,type LabOptions,type SongIdea,type Palette,type Mood,type LabEnergy} from './song-lab';
import './song-lab.css';
const notes=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
export function SongLab({catalog,onPreview,onStop,onCreate,busy}:{catalog:Catalog;onPreview:(idea:SongIdea)=>Promise<void>;onStop:()=>void;onCreate:(p:Project)=>void;busy:boolean}){
 const [options,setOptions]=useState<LabOptions>(labDefaults),[ideas,setIdeas]=useState<SongIdea[]>(()=>generateSongIdeas(catalog,labDefaults,seed())),[selected,setSelected]=useState(0),[previewing,setPreviewing]=useState(''),[loading,setLoading]=useState(false),[dirty,setDirty]=useState(false);
 const token=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function stop(){token.current++;clearTimeout(timer.current);onStop();setLoading(false);setPreviewing('')}
 useEffect(()=>()=>{token.current++;clearTimeout(timer.current)},[]);
 function update(patch:Partial<LabOptions>){stop();setOptions(o=>({...o,...patch}));setDirty(true)}
 function generate(){stop();setIdeas(generateSongIdeas(catalog,options,seed()));setSelected(0);setDirty(false)}
 async function audition(idea:SongIdea){if(previewing===idea.project.id){stop();return}stop();const t=++token.current;setPreviewing(idea.project.id);setLoading(true);try{await onPreview(idea);if(t!==token.current)return;timer.current=setTimeout(()=>{if(t===token.current)setPreviewing('')},idea.hook.bars*240/idea.project.bpm*1000+150)}finally{if(t===token.current)setLoading(false)}}
 return <div className="song-lab">
  <div className="lab-hero"><div><h3>Find your next song.</h3><p>Choose a vibe and compare three original, fully editable songs.</p></div><span aria-hidden="true">♫</span></div>
  <div className="part-card lab-settings">
   <label className="field-label">Groove<select aria-label="Lab groove" value={options.groove} onChange={e=>update({groove:e.target.value,bpm:null})}>{grooves.map(g=><option key={g.id} value={g.id}>{g.genre} · {g.name}</option>)}</select></label>
   <label className="field-label">Instruments<select aria-label="Lab palette" value={options.palette} onChange={e=>update({palette:e.target.value as Palette})}><option value="hybrid">Acoustic + electronic</option><option value="acoustic">Traditional instruments</option><option value="electronic">Electronic</option></select></label>
   <div><b className="lab-label">Mood</b><div className="lab-pills">{(['bright','moody'] as Mood[]).map(x=><button key={x} aria-pressed={options.mood===x} className={options.mood===x?'on':''} onClick={()=>update({mood:x})}>{x==='bright'?'Bright · major':'Moody · minor'}</button>)}</div></div>
   <div><b className="lab-label">Energy</b><div className="lab-pills">{(['chill','bounce','hype'] as LabEnergy[]).map(x=><button key={x} aria-pressed={options.energy===x} className={options.energy===x?'on':''} onClick={()=>update({energy:x})}>{x[0].toUpperCase()+x.slice(1)}</button>)}</div></div>
   <div className="lab-fields"><label className="field-label">Key<select aria-label="Lab key" value={options.root??''} onChange={e=>update({root:e.target.value===''?null:+e.target.value})}><option value="">Auto</option>{notes.map((x,i)=><option key={x} value={i}>{x}</option>)}</select></label><label className="field-label">Tempo<select aria-label="Lab tempo" value={options.bpm??''} onChange={e=>update({bpm:e.target.value===''?null:+e.target.value})}><option value="">Auto · groove tempo</option>{Array.from({length:25},(_,i)=>60+i*5).map(bpm=><option key={bpm} value={bpm}>{bpm} BPM</option>)}</select></label></div>
   <button className="primary wide" onClick={generate}>✦ {dirty?'Generate song ideas':'Generate 3 new ideas'}</button>
  </div>
  <div className="section-head lab-results"><h3>Compare your ideas</h3>{dirty&&<small>Generate to apply new settings</small>}</div>
  {ideas.map((idea,i)=>{const p=idea.project,k=p.key!,length=arrangement(p).steps/16,duration=Math.round(length*240/p.bpm);return <div className={'lab-idea '+(selected===i?'chosen':'')} key={p.id}>
   <div className="lab-title"><button className="lab-select" aria-label={'Select idea '+(i+1)} aria-pressed={selected===i} onClick={()=>setSelected(i)}><strong>{p.title}</strong><small>{idea.description} · {notes[k.root]} {k.mode} · {p.bpm} BPM</small></button><button aria-label={'Preview idea '+(i+1)} className="lab-play" onClick={()=>void audition(idea)} disabled={busy}>{previewing===p.id?(loading?'…':'■'):'▶'}</button></div>
   <div className="lab-arrangement" aria-label={p.sections.map(s=>s.name).join(', ')}>{p.sections.map(s=>{const pt=p.patterns.find(x=>x.id===s.patternId)!;return <span key={s.id} style={{flex:s.repeats,background:pt.color}} title={s.name}>{s.name?.slice(0,3)}</span>})}</div>
   <p className="lab-instruments">{idea.instruments.join(' · ')}</p><small className="hint">{length} bars · {Math.floor(duration/60)}:{String(duration%60).padStart(2,'0')} · 4 melodic parts</small>
  </div>})}
  <div className="lab-save"><button className="primary wide" disabled={busy||dirty} onClick={()=>{stop();onCreate(ideas[selected].project)}}>{busy?'Saving…':'Create “'+ideas[selected].project.title+'”'}</button><p className="hint">Creates a separate song in Your projects. Your current work stays saved on this device.</p></div>
 </div>
}
