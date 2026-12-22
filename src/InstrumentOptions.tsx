import type {Catalog,Project} from './model';

export function instrumentGroups(c:Catalog,p:Project){
 const recorded=Object.entries(c.assets).filter(([,a])=>a.kind==='tones'&&a.recorded);
 const families=['Bowed strings','Plucked strings','Reeds','Woodwinds','Brass','Acoustic keys','Mallets'];
 const groups=families.map(family=>({name:family+' · recorded',options:recorded.filter(([,a])=>a.family===family).map(([id])=>({id,name:id})).sort((a,b)=>a.name.localeCompare(b.name))}));
 groups.push({name:'Electronic & synthesized',options:Object.entries(c.assets).filter(([,a])=>a.kind==='tones'&&!a.recorded).map(([id,a])=>({id,name:id+(a.family?' · '+a.family:'')})).sort((a,b)=>a.name.localeCompare(b.name))});
 groups.push({name:'My samples & synths',options:[...p.clips.map(c=>({id:'sample:'+c.id,name:c.name+' · sample'})),...(p.synths||[]).map(s=>({id:'synth:'+s.id,name:s.name+' · synth'}))]});
 return groups.filter(g=>g.options.length);
}
export function InstrumentOptions({c,p}:{c:Catalog;p:Project}){
 return <>{instrumentGroups(c,p).map(g=><optgroup key={g.name} label={g.name}>{g.options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>)}</>
}
