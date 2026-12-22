import {isPitchedTrack} from './part-patterns';
import {InstrumentOptions} from './InstrumentOptions';
import React,{useEffect,useRef,useState} from 'react';
import {boundHit,defaultKey,scaleIntervals,soundFor,type Catalog,type Hit,type Pattern,type Project} from './model';
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const label=(m:number)=>names[m%12]+(Math.floor(m/12)-1);
type PitchedTrack=string;
type Selected={step:number;midi:number};
type Props={project:Project;pattern:Pattern;catalog:Catalog;playhead:number;playing:boolean;onEdit:(fn:(p:Pattern)=>Pattern)=>void;onSound:(id:string,asset:string)=>void;onNote:(id:PitchedTrack,midi:number)=>void;onAddLayer:()=>void};
const same=(h:Hit,track:PitchedTrack,s:Selected)=>h.trackId===track&&h.step===s.step&&h.midi===s.midi;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function PianoRoll({project,pattern,catalog,playhead,playing,onEdit,onSound,onNote,onAddLayer}:Props){
 const [multi,setMulti]=useState(false),[group,setGroup]=useState<string[]>([]),[copied,setCopied]=useState<Hit[]>([]);
 const [track,setTrack]=useState<PitchedTrack>('tone'),[bar,setBar]=useState(0),[base,setBase]=useState(48),[selected,setSelected]=useState<Selected>(),[defaultLength,setDefaultLength]=useState(2),[defaultVelocity,setDefaultVelocity]=useState(.8),[ghost,setGhost]=useState<Hit|null>(null);
 const grid=useRef<HTMLDivElement>(null),scroll=useRef<HTMLDivElement>(null);
 const drag=useRef<{hit:Hit;x:number;y:number;width:number;resize:boolean;next:Hit;moved:boolean}|null>(null);
 useEffect(()=>{if(!project.tracks.some(t=>t.id===track))setTrack('tone')},[project.tracks,track]);
 const hits=pattern.hits.filter(h=>h.trackId===track&&h.midi!==undefined);
 const active=selected?hits.find(h=>same(h,track,selected)):undefined,limit=pattern.bars*16,currentBar=Math.min(bar,pattern.bars-1),first=currentBar*16,last=first+16;
 const key=project.key||defaultKey;
 const inScale=(m:number)=>scaleIntervals[key.mode].includes((m-key.root+120)%12);
 function resetRange(id:PitchedTrack){const note=pattern.hits.find(h=>h.trackId===id&&h.midi!==undefined)?.midi??(id==='bass'?33:57);setBase(clamp(Math.floor(note/12)*12,0,104));requestAnimationFrame(()=>{if(scroll.current)scroll.current.scrollTop=310})}
 useEffect(()=>{setGroup([]);setMulti(false);setSelected(undefined);setBar(0);resetRange(track)},[pattern.id,track]);
 function setNote(h:Hit,patch:Partial<Hit>){const next=boundHit({...h,...patch},patch.step??h.step,limit);
  if(next.midi===undefined)return;
  if((next.step!==h.step||next.midi!==h.midi)&&hits.some(z=>same(z,track,{step:next.step,midi:next.midi!})))return;
  onEdit(pt=>({...pt,hits:pt.hits.map(z=>same(z,track,{step:h.step,midi:h.midi!})?next:z)}));
  setSelected({step:next.step,midi:next.midi});if(next.step<first||next.step>=last)setBar(Math.floor(next.step/16));
 }
 function add(midi:number,step:number){const hit=hits.find(h=>h.midi===midi&&h.step===step);setSelected({midi,step});onNote(track,midi);
  if(hit||pattern.hits.length>=2048)return;
  onEdit(pt=>({...pt,hits:[...pt.hits,{trackId:track,midi,step,lengthSteps:Math.min(defaultLength,limit-step),velocity:defaultVelocity}]}));
 }
 function remove(){if(!active)return;onEdit(pt=>({...pt,hits:pt.hits.filter(h=>!same(h,track,{step:active.step,midi:active.midi!}))}));setSelected(undefined)}
 function duplicate(){if(!active||pattern.hits.length>=2048)return;let step=active.step+(active.lengthSteps??1);if(step>=limit)return;while(step<limit&&hits.some(h=>h.step===step&&h.midi===active.midi))step++;if(step>=limit)return;const copy=boundHit(active,step,limit);onEdit(pt=>({...pt,hits:[...pt.hits,copy]}));setSelected({step,midi:copy.midi!});setBar(Math.floor(step/16))}
 function groupKey(h:Hit){return h.step+':'+h.midi}
 function chooseGroup(h:Hit){const key=groupKey(h);setGroup(g=>g.includes(key)?g.filter(x=>x!==key):[...g,key])}
 function transposeGroup(delta:number){const chosen=hits.filter(h=>group.includes(groupKey(h)));if(!chosen.length||chosen.some(h=>h.midi!+delta<0||h.midi!+delta>127))return;const next=chosen.map(h=>({...h,midi:h.midi!+delta}));const outside=hits.filter(h=>!group.includes(groupKey(h)));if(next.some(h=>outside.some(t=>groupKey(t)===groupKey(h))))return;onEdit(pt=>({...pt,hits:pt.hits.map(h=>h.trackId===track&&group.includes(groupKey(h))?{...h,midi:h.midi!+delta}:h)}));setGroup(next.map(groupKey))}
 function pasteGroup(){if(!copied.length)return;const base=Math.min(...copied.map(h=>h.step)),candidate=copied.map(h=>boundHit({...h,trackId:track},first+h.step-base,limit)).filter(h=>h.step<limit);const fresh=candidate.filter(h=>!hits.some(t=>groupKey(t)===groupKey(h)));if(pattern.hits.length+fresh.length>2048)return;onEdit(pt=>({...pt,hits:[...pt.hits,...fresh]}));setGroup(fresh.map(groupKey))}
 function beginDrag(ev:React.PointerEvent<HTMLButtonElement>,hit:Hit){
  if(ev.button!==0)return;if(multi){ev.preventDefault();chooseGroup(hit);return;}ev.preventDefault();ev.currentTarget.focus();ev.currentTarget.setPointerCapture(ev.pointerId);setSelected({step:hit.step,midi:hit.midi!});
  drag.current={hit,x:ev.clientX,y:ev.clientY,width:Math.max(1,((grid.current?.getBoundingClientRect().width||680)-56)/16),resize:(ev.target as HTMLElement).closest('.note-handle')!==null,next:hit,moved:false};
 }
 function moveDrag(ev:React.PointerEvent<HTMLButtonElement>){
  const d=drag.current;if(!d)return;const dx=Math.round((ev.clientX-d.x)/d.width),dy=Math.round((ev.clientY-d.y)/30);
  if(!dx&&!dy&&!d.moved)return;
  d.moved=true;
  d.next=d.resize?{...d.hit,lengthSteps:clamp((d.hit.lengthSteps??1)+dx,1,limit-d.hit.step)}:boundHit({...d.hit,midi:clamp(d.hit.midi!-dy,base,base+23)},clamp(d.hit.step+dx,first,last-1),limit);
  setGhost(d.next);
 }
 function endDrag(){const d=drag.current;drag.current=null;setGhost(null);if(!d)return;if(d.moved)setNote(d.hit,d.next);else onNote(track,d.hit.midi!)}
 function keyEdit(ev:React.KeyboardEvent<HTMLButtonElement>,hit:Hit){
  if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();onEdit(pt=>({...pt,hits:pt.hits.filter(h=>!same(h,track,{step:hit.step,midi:hit.midi!}))}));setSelected(undefined)}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();setNote(hit,{step:clamp(hit.step+(ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0),0,limit-1),midi:clamp(hit.midi!+(ev.key==='ArrowUp'?1:ev.key==='ArrowDown'?-1:0),0,127)})}
 }
 const pitches=Array.from({length:24},(_,i)=>base+23-i);
 return <section className="panel roll-panel">
  <div className="section-head"><div><h2>Piano roll</h2><p>{pattern.name} · {names[key.root]} {key.mode}</p></div><div className="seg"><button className={track==='tone'?'on':''} onClick={()=>setTrack('tone')}>Keys</button><button className={track==='bass'?'on':''} onClick={()=>setTrack('bass')}>Bass</button>{project.tracks.some(t=>t.id==='chords')&&<button className={track==='chords'?'on':''} onClick={()=>setTrack('chords')}>Chords</button>}</div></div>
  <div className="line"><select className="roll-layer-select" aria-label="Piano roll track" value={track} onChange={e=>setTrack(e.target.value)}>{project.tracks.filter(t=>isPitchedTrack(t.id)).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><button onClick={onAddLayer}>＋ Layer</button></div>
  <div className="roll-tools"><select aria-label="Piano roll instrument" value={soundFor(project,pattern,track)} onChange={ev=>onSound(track,ev.target.value)}><InstrumentOptions c={catalog} p={project}/></select><button aria-label="Piano roll lower octave" disabled={base===0} onClick={()=>setBase(x=>Math.max(0,x-12))}>Oct −</button><button aria-label="Piano roll higher octave" disabled={base===104} onClick={()=>setBase(x=>Math.min(104,x+12))}>Oct ＋</button></div>
  <div className="line roll-group"><button className={multi?'on':''} aria-pressed={multi} onClick={()=>{setMulti(x=>!x);setGroup([])}}>Multi-select</button>{multi&&<><button onClick={()=>setGroup(hits.filter(h=>h.step>=first&&h.step<last).map(groupKey))}>Select bar</button><button disabled={!group.length} onClick={()=>transposeGroup(-1)}>Pitch −</button><button disabled={!group.length} onClick={()=>transposeGroup(1)}>Pitch ＋</button><button disabled={!group.length} onClick={()=>setCopied(hits.filter(h=>group.includes(groupKey(h))).map(h=>({...h})))}>Copy group</button><button disabled={!copied.length} onClick={pasteGroup}>Paste to bar</button><button disabled={!group.length} onClick={()=>{onEdit(pt=>({...pt,hits:pt.hits.filter(h=>h.trackId!==track||!group.includes(groupKey(h)))}));setGroup([])}}>Delete group</button></>}</div><div className="roll-bars">{Array.from({length:pattern.bars},(_,i)=><button key={i} className={currentBar===i?'on':''} onClick={()=>setBar(i)}>Bar {i+1}</button>)}<small>{label(base)}–{label(base+23)} · 1/16 grid</small></div>
  <div className="roll-scroll" ref={scroll} aria-label="Scrollable piano roll">
   <div className="roll-grid" ref={grid}>
    <div className="roll-corner" style={{gridRow:1,gridColumn:1}}>NOTE</div>
    {Array.from({length:16},(_,i)=><div key={i} className={'roll-time '+(playing&&playhead===first+i?'roll-live':'')} style={{gridRow:1,gridColumn:i+2}}>{i%4===0?i/4+1:'·'}</div>)}
    {pitches.map((m,i)=><React.Fragment key={m}>
     <button className={'roll-key '+(names[m%12].includes('♯')?'black-key':'')+(inScale(m)?' scale-key':'')} aria-label={'Audition '+label(m)} style={{gridRow:i+2,gridColumn:1}} onClick={()=>onNote(track,m)}>{label(m)}</button>
     {Array.from({length:16},(_,j)=><button key={j} aria-label={'Add '+label(m)+' at step '+(first+j+1)} className={'roll-cell '+(inScale(m)?'in-scale ':'')+(j%4===0?'beat-line ':'')+(playing&&playhead===first+j?'roll-live':'')} style={{gridRow:i+2,gridColumn:j+2}} onClick={()=>add(m,first+j)}/>)}
    </React.Fragment>)}
    {hits.map((original,i)=>{
     const h=ghost&&drag.current&&same(original,track,{step:drag.current.hit.step,midi:drag.current.hit.midi!})?ghost:original,m=h.midi!,length=h.lengthSteps??1;
     if(m<base||m>base+23||h.step>=last||h.step+length<=first)return null;
     const from=Math.max(h.step,first),to=Math.min(h.step+length,last),isActive=multi?group.includes(groupKey(original)):selected&&same(original,track,selected);
     return <button key={i} className={'roll-note '+(isActive?'note-selected':'')} style={{gridRow:base+23-m+2,gridColumn:`${from-first+2} / ${to-first+2}`,opacity:.62+h.velocity*.38}} aria-label={label(m)+' note at step '+(h.step+1)} aria-pressed={!!isActive} onPointerDown={ev=>beginDrag(ev,original)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={()=>{drag.current=null;setGhost(null)}} onClick={ev=>{if(ev.detail===0){if(multi){chooseGroup(original);return}setSelected({step:h.step,midi:m});onNote(track,m)}}} onKeyDown={ev=>keyEdit(ev,original)}>{label(m)}{h.step<first?'‹':''}{h.step+length>last?'›':''}<span className="note-handle" aria-hidden="true"/></button>
    })}
   </div>
  </div>
  <div className="roll-inspector">
   <div className="section-head"><h3>{active?label(active.midi!)+' · step '+(active.step+1):'New note settings'}</h3>{active&&<button aria-label="Deselect note" onClick={()=>setSelected(undefined)}>×</button>}</div>
   <div className="roll-settings"><label>Length <input aria-label="Note length in steps" type="number" min="1" max={active?limit-active.step:limit} value={active?.lengthSteps??(active?1:defaultLength)} onChange={ev=>{const n=clamp(Math.round(+ev.target.value||1),1,active?limit-active.step:limit);active?setNote(active,{lengthSteps:n}):setDefaultLength(n)}}/></label><label>Velocity <input aria-label="Piano roll velocity" type="range" min=".05" max="1" step=".05" value={active?.velocity??defaultVelocity} onChange={ev=>active?setNote(active,{velocity:+ev.target.value}):setDefaultVelocity(+ev.target.value)}/></label></div>
   {active&&<><div className="roll-edit-buttons"><button aria-label="Move note earlier" disabled={active.step<=0} onClick={()=>setNote(active,{step:active.step-1})}>←</button><button aria-label="Move note later" disabled={active.step>=limit-1} onClick={()=>setNote(active,{step:active.step+1})}>→</button><button aria-label="Lower note" disabled={active.midi===0} onClick={()=>setNote(active,{midi:active.midi!-1})}>Pitch −</button><button aria-label="Raise note" disabled={active.midi===127} onClick={()=>setNote(active,{midi:active.midi!+1})}>Pitch ＋</button><button onClick={duplicate} disabled={active.step+(active.lengthSteps??1)>=limit}>Copy</button><button onClick={remove}>Delete</button></div>{active.lengthSteps===undefined&&<p className="hint">Existing note rings naturally until you set a length.</p>}</>}
   <p className="hint">Tap empty cells to add notes or chords. Drag a note to move it and drag its right edge to resize. Use the inspector for precise edits.</p>
  </div>
 </section>
}
