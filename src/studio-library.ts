import {type Catalog,uid,scaleIntervals} from './model.ts';
import {type SavedPart,partIds,partTracks} from './part-patterns.ts';
export type StudioLibrary={version:1;parts:SavedPart[];favorites:string[]};
const KEY='beats.instrument-favorites.v1';
export function loadInstrumentFavorites():string[]{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,200):[]}catch{return []}}
export function saveInstrumentFavorites(ids:string[]){try{localStorage.setItem(KEY,JSON.stringify(ids.slice(0,200)));return true}catch{return false}}
const number=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function validateStudioLibrary(value:unknown,c:Catalog):StudioLibrary{
 const q=value as StudioLibrary,bad=()=>{throw Error('Invalid reusable studio library')};
 if(!q||q.version!==1||!Array.isArray(q.parts)||q.parts.length>64||!Array.isArray(q.favorites)||q.favorites.length>200)bad();
 if(q.favorites.some(id=>typeof id!=='string'||!Object.hasOwn(c.assets,id)||c.assets[id].kind!=='tones'))bad();
 const ids=new Set<string>();
 for(const s of q.parts){
  if(!s||typeof s.id!=='string'||s.id.length>80||!s.id||ids.has(s.id)||typeof s.name!=='string'||s.name.length>48||!partIds.includes(s.part)||![1,2,4].includes(s.bars)||!s.key||!Number.isInteger(s.key.root)||!number(s.key.root,0,11)||!Object.hasOwn(scaleIntervals,s.key.mode)||!Array.isArray(s.hits)||s.hits.length>1024)bad();
  ids.add(s.id);
  for(const h of s.hits)if(!h||!partTracks(s.part).includes(h.trackId)||!Number.isInteger(h.step)||!number(h.step,0,s.bars*16-1)||!number(h.velocity,0,1)||h.midi!==undefined&&(!Number.isInteger(h.midi)||!number(h.midi,0,127))||h.lengthSteps!==undefined&&(h.midi===undefined||!Number.isInteger(h.lengthSteps)||!number(h.lengthSteps,1,s.bars*16-h.step))||h.timing!==undefined&&!number(h.timing,-.25,.25)||Object.keys(h).some(k=>!['trackId','step','velocity','midi','lengthSteps','timing'].includes(k)))bad();
 }
 // Materialize only recognized fields, making imported data independent of the source shape.
 return {version:1,favorites:[...new Set(q.favorites)],parts:q.parts.map(s=>({id:s.id,name:s.name,part:s.part,bars:s.bars,key:{root:s.key.root,mode:s.key.mode},hits:s.hits.map(h=>({...h}))}))};
}
const signature=(s:SavedPart)=>JSON.stringify([s.name,s.part,s.bars,s.key,s.hits.map(h=>[h.trackId,h.step,h.velocity,h.midi??null,h.lengthSteps??null,h.timing??null])]);
export function mergeStudioLibraries(current:StudioLibrary,incoming:StudioLibrary){
 const ids=new Set(current.parts.map(s=>s.id)),signatures=new Set(current.parts.map(signature)),added:SavedPart[]=[];
 for(const p of incoming.parts){const sig=signature(p);if(signatures.has(sig))continue;let id=uid();while(ids.has(id))id=uid();ids.add(id);signatures.add(sig);added.push({...p,id})}
 const favorites=[...new Set([...current.favorites,...incoming.favorites])];
 if(current.parts.length+added.length>64||favorites.length>200)throw Error('Not enough room in the reusable library. Remove parts or favorites before importing.');
 return {added,favorites,addedFavorites:favorites.length-current.favorites.length};
}
