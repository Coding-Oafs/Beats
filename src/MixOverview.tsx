import {useState} from 'react';
import {type Project,type Pattern,type Track,soundFor} from './model';
import {isPitchedTrack} from './part-patterns';
export function MixOverview({p,pattern,onEdit,onSelect}:{p:Project;pattern:Pattern;onEdit:(id:string,patch:Partial<Track>)=>void;onSelect:(id:string)=>void}){
 const [all,setAll]=useState(false);
 const tracks=p.tracks.filter(t=>all||isPitchedTrack(t.id));
 return <div className="part-card"><div className="section-head"><div><h3>Quick layer mix</h3><p>Balance instruments without opening them one by one.</p></div><button aria-pressed={all} onClick={()=>setAll(x=>!x)}>{all?'Melody only':'All tracks'}</button></div>
 {p.tracks.some(t=>t.solo)&&<p className="hint">Solo is active. Other channels are temporarily quiet.</p>}
 {tracks.map(t=><div className="lab-mix-row" key={t.id}><div><b>{t.name}</b><small>{soundFor(p,pattern,t.id)||'No sound'}</small></div><button aria-label={'Edit '+t.name+' track'} onClick={()=>onSelect(t.id)}>Edit</button><button className={t.mute?'on':''} aria-label={'Mute '+t.name} aria-pressed={t.mute} onClick={()=>onEdit(t.id,{mute:!t.mute})}>M</button><button className={t.solo?'on':''} aria-label={'Solo '+t.name} aria-pressed={t.solo} onClick={()=>onEdit(t.id,{solo:!t.solo})}>S</button>
 <label><span>Level</span><input aria-label={t.name+' quick gain'} type="range" min="0" max="2" step=".01" value={t.gain} onChange={e=>onEdit(t.id,{gain:+e.target.value})}/><span className="lab-percent">{Math.round(t.gain*100)}%</span></label></div>)}
 </div>
}
