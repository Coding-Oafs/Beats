import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {type Catalog,type Asset,fromPreset,presetPattern,validateProject,defaultKey,assetFiles,nearestZone,addMelodyLayer,removeMelodyLayer,canAddLayer,soundFor} from '../src/model.ts';
import {partHits,replacePart,mutatePart,capturePart,recallPart,isMelodyLayer} from '../src/part-patterns.ts';
import {exportMIDI,importMIDI} from '../src/midi.ts';
const base=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
const acoustic=JSON.parse(readFileSync('assets/acoustic/catalog.json','utf8')) as Record<string,Asset>;
const c={...base,assets:{...base.assets,...acoustic}};
test('17 recorded instrument presets, 58 source samples, independently tuned zones',()=>{
 assert.equal(Object.keys(acoustic).length,17);
 const zones=Object.values(acoustic).flatMap(a=>a.zones!);assert.equal(zones.length,58);
 assert.equal(new Set(zones.map(z=>z.sha256)).size,58);
 assert.equal(new Set(zones.map(z=>z.source)).size,58);
 for(const a of Object.values(acoustic)){
  assert.equal(a.recorded,true);assert.ok(a.zones!.length>=3);
  assert.equal(assetFiles(a).length,a.zones!.length);
  for(const z of a.zones!)assert.equal(nearestZone(a,z.rootMidi),z);
  assert.equal(nearestZone(a,0),a.zones![0]);assert.equal(nearestZone(a,127),a.zones!.at(-1));
 }
});
test('layer notes, instruments and volume are independent; save/recall and mutations remain valid',()=>{
 const p=fromPreset(c.patterns[0]);const pat={...presetPattern(p,c.patterns[0]),id:p.patterns[0].id};p.patterns=[pat];
 const a=addMelodyLayer(p,pat.id,'Solo Violin','Violin','phrase','tone','phrase-3'),b=addMelodyLayer(a.project,pat.id,'Clarinet','Clarinet','copy',a.id);
 assert.ok(isMelodyLayer(a.id)&&a.id!==b.id);
 assert.equal(soundFor(b.project,b.project.patterns[0],a.id),'Solo Violin');
 assert.equal(soundFor(b.project,b.project.patterns[0],b.id),'Clarinet');
 assert.deepEqual(b.project.patterns[0].hits.filter(h=>h.trackId!==a.id&&h.trackId!==b.id),pat.hits);
 assert.deepEqual(b.project.patterns[0].hits.filter(h=>h.trackId===b.id).map(h=>({...h,trackId:a.id})),a.project.patterns[0].hits.filter(h=>h.trackId===a.id));
 const pattern=b.project.patterns[0],next=replacePart(pattern,b.id,partHits(b.id,'phrase-12',pattern.bars,defaultKey));
 assert.deepEqual(next.hits.filter(h=>h.trackId!==b.id),pattern.hits.filter(h=>h.trackId!==b.id));
 const changed=mutatePart(next,b.id,defaultKey,'bold',42);assert.deepEqual(changed.hits.filter(h=>h.trackId!==b.id),pattern.hits.filter(h=>h.trackId!==b.id));
 const saved=capturePart(changed,b.id,defaultKey,'Reed hook');assert.equal(saved.part,'tone');assert.ok(saved.hits.every(h=>h.trackId==='tone'));
 const recalled=recallPart(saved,changed.bars,defaultKey).map(h=>({...h,trackId:a.id}));
 validateProject({...b.project,patterns:[replacePart(changed,a.id,recalled)],partLibrary:[saved]},c);
 const midi=importMIDI(exportMIDI(b.project,changed));assert.ok(midi.hits.some(h=>h.trackId===a.id));assert.ok(midi.hits.some(h=>h.trackId===b.id));
});
test('layer limits, removal, timeline cleanup and empty-preset preservation',()=>{
 let p=fromPreset(c.patterns[0]);const id=p.patterns[0].id;
 for(let i=0;i<8;i++){const next=addMelodyLayer(p,id,'Concert Harp','Harp','blank');p=next.project;assert.equal(next.id,'melody-'+(i+1));}
 assert.equal(canAddLayer(p),false);assert.throws(()=>addMelodyLayer(p,id,'Clarinet','Extra','blank'));
 const lane='melody-1',pt=p.patterns[0];p.patterns=[{...pt,sounds:{[lane]:'Oboe'},hits:[...pt.hits,...partHits(lane,'phrase-3',pt.bars,defaultKey)]}];p.automation=[{trackId:lane,param:'gain',step:0,value:.5}];p.timeline=[{id:crypto.randomUUID(),trackId:lane,patternId:id,start:0,length:16,offset:0,loop:false} as any];
 const result=removeMelodyLayer(p,lane);assert.ok(!result.tracks.some(t=>t.id===lane));assert.ok(!result.patterns[0].sounds?.[lane]);assert.ok(!result.patterns[0].hits.some(h=>h.trackId===lane));assert.deepEqual(result.automation,[]);assert.deepEqual(result.timeline,[]);validateProject(result,c);
 assert.ok(canAddLayer(result));validateProject(addMelodyLayer(result,id,'Oboe','Oboe','phrase').project,c);
});
