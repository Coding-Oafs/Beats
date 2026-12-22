import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {type Catalog,type Pattern,type Hit,fromPreset,presetPattern,validateProject,defaultKey,scaleIntervals,upgradeProject} from '../src/model.ts';
import {type Part,drumRoles,grooves,grooveHits,choicesFor,partHits,partTracks,replacePart,mutatePart,presetParts,capturePart,recallPart,progressions} from '../src/part-patterns.ts';

const cat=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
const sig=(hits:Hit[])=>hits.map(h=>h.trackId+':'+h.step+':'+(h.midi??'')).sort().join('|');
const rhythm=(hits:Hit[])=>[...new Set(hits.map(h=>h.trackId+':'+h.step))].sort().join('|');
test('styles and template variants differ in actual drum placements, bass rhythms and melodic motifs',()=>{
 assert.equal(grooves.length,24);
 assert.equal(new Set(grooves.map(g=>rhythm(grooveHits(g,2)))).size,24);
 assert.ok(new Set(grooves.flatMap(g=>[0,1,2].map(v=>rhythm(grooveHits(g,2,v))))).size>=68);
 for(const part of ['bass','tone','chords'] as Part[]){
  const choices=choicesFor(part),patterns=choices.map(c=>partHits(part,c.id,2,defaultKey));
  assert.equal(new Set(patterns.map(sig)).size,choices.length);
  assert.ok(new Set(patterns.map(rhythm)).size>=choices.length*.65);
 }
 assert.equal(new Set(grooves.map(g=>g.bpm)).size>=18,true);
 for(const g of grooves){const recipes=[0,1,2].map(v=>presetParts(g.genre,g.name,v));for(const lane of ['bass','lead','chords'] as const)assert.equal(new Set(recipes.map(r=>r[lane])).size,3)}
});
test('every original phrase respects all keys, note durations and paintable lane limits',()=>{
 for(const part of ['bass','tone','chords'] as Part[])for(const choice of choicesFor(part))for(const mode of ['minor','major','pentatonic'] as const)for(let root=0;root<12;root++)for(const bars of [1,2,4])for(const h of partHits(part,choice.id,bars,{root,mode},progressions[root%progressions.length].id)){
  assert.ok(h.step>=0&&h.step<bars*16&&h.lengthSteps!>=1&&h.step+h.lengthSteps!<=bars*16);
  assert.ok(h.midi!>=0&&h.midi!<=127&&scaleIntervals[mode].includes((h.midi!-root+120)%12));
 }
});
test('part replacement, mutation and recall preserve unrelated sounds, notes and sample placements',()=>{
 const p=fromPreset(cat.patterns[0]),original=presetPattern(p,cat.patterns[1]),source={...original,hits:[...original.hits,{trackId:'pads',step:7,pad:0,velocity:.8}]};
 for(const part of ['drums','kick','bass','tone','chords'] as Part[]){
  const lanes=partTracks(part),unrelated=source.hits.filter(h=>!lanes.includes(h.trackId));
  const next=replacePart(source,part,partHits(part,choicesFor(part)[1].id,2,defaultKey));
  assert.deepEqual(next.hits.filter(h=>!lanes.includes(h.trackId)),unrelated);assert.equal(next.sounds,source.sounds);
  const subtle=mutatePart(next,part,defaultKey,'subtle',42);
  assert.deepEqual(subtle.hits.filter(h=>!lanes.includes(h.trackId)),unrelated);
  const old=next.hits.filter(h=>lanes.includes(h.trackId)),slight=subtle.hits.filter(h=>lanes.includes(h.trackId));
  assert.equal(slight.length,old.length);assert.ok(old.filter(h=>slight.some(n=>n.trackId===h.trackId&&n.step===h.step&&n.midi===h.midi)).length>=old.length-1);
  const bold=mutatePart(next,part,defaultKey,'bold',12345);assert.notEqual(sig(bold.hits.filter(h=>lanes.includes(h.trackId))),sig(old));assert.deepEqual(bold.hits.filter(h=>!lanes.includes(h.trackId)),unrelated);
  const saved=capturePart(next,part,defaultKey,'Favorite '+part);assert.ok(saved.hits.length);const recalled=recallPart(saved,4,{root:2,mode:'major'});assert.ok(recalled.every(h=>lanes.includes(h.trackId)&&h.step+(h.lengthSteps||1)<=64));
  validateProject({...p,patterns:[next],sections:[],partLibrary:[saved]},cat);
 }
});
test('legacy chord-lane migration retains existing project audio and IDs, and saves validate',()=>{
 const p=fromPreset(cat.patterns[0]);p.tracks=p.tracks.filter(t=>t.id!=='chords');const before=structuredClone(p.patterns),next=upgradeProject(p);
 assert.deepEqual(next.patterns,before);assert.equal(next.id,p.id);assert.ok(next.tracks.some(t=>t.id==='chords'));
 const chords=replacePart(next.patterns[0],'chords',partHits('chords','phrase-0',1,defaultKey));
 const saved=capturePart(chords,'chords',defaultKey,'Pad');
 validateProject({...next,patterns:[chords],partLibrary:[saved]},cat);
 assert.throws(()=>validateProject({...next,partLibrary:[{...saved,hits:[{trackId:'kick',step:0,velocity:.5}]}]},cat));
});
