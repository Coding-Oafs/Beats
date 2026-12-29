import {useState} from 'react';
import {type Catalog,type Project} from './model';
import {instrumentGroups} from './InstrumentOptions';
const KEY='beats.instrument-favorites.v1';
export function loadInstrumentFavorites():string[]{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,200):[]}catch{return []}}
export function saveInstrumentFavorites(ids:string[]){try{localStorage.setItem(KEY,JSON.stringify(ids.slice(0,200)))}catch{/* In private browsing, keep the session's selection. */}}
export function InstrumentBrowser({c,p,value,onChange,favorites,onFavorite,label}:{c:Catalog;p:Project;value:string;onChange:(id:string)=>void;favorites:string[];onFavorite:(id:string)=>void;label:string}){
 const scope=label==='New layer instrument'?'Layer':'Sound';
 const [query,setQuery]=useState(''),[family,setFamily]=useState('all');
 const groups=instrumentGroups(c,p);
 const filtered=groups.filter(g=>family==='all'||family==='favorites'||g.name===family).map(g=>({...g,options:g.options.filter(o=>(family!=='favorites'||favorites.includes(o.id))&&(!query.trim()||(g.name+' '+o.name).toLowerCase().includes(query.trim().toLowerCase())))})).filter(g=>g.options.length);
 const count=filtered.reduce((n,g)=>n+g.options.length,0),included=filtered.some(g=>g.options.some(o=>o.id===value));
 const selected=groups.flatMap(g=>g.options).find(o=>o.id===value);
 return <div className="lab-sound-tools">
  <input type="search" aria-label={scope+' instrument search'} placeholder="Search piano, strings, reeds…" value={query} onChange={e=>setQuery(e.target.value)}/>
  <div className="lab-filter-row"><select aria-label={scope+' instrument family'} value={family} onChange={e=>setFamily(e.target.value)}><option value="all">All families</option><option value="favorites">★ Favorites</option>{groups.map(g=><option key={g.name} value={g.name}>{g.name}</option>)}</select><small className="hint">{count} sounds</small></div>
  <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">Choose a sound…</option>{!included&&selected&&<option value={value}>{selected.name} (selected)</option>}{filtered.map(g=><optgroup key={g.name} label={g.name}>{g.options.map(o=><option key={o.id} value={o.id}>{favorites.includes(o.id)?'★ ':''}{o.name}</option>)}</optgroup>)}</select>
  {!count&&<span className="lab-empty">No matching instruments. Try another family or search.</span>}
  {value&&c.assets[value]?.kind==='tones'&&<button aria-pressed={favorites.includes(value)} onClick={()=>onFavorite(value)}>{favorites.includes(value)?'★ Remove from favorites':'☆ Favorite this instrument'}</button>}
 </div>
}
