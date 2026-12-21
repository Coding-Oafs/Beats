import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fromPreset,arrangement,stepTime,validateProject} from '../src/model.ts';
const c=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8'));
test('each preset validates and compiles',()=>{for(const x of c.patterns){const p=fromPreset(x);validateProject(p,c);assert.equal(arrangement(p).steps,64);assert.equal(arrangement(p).events.length,x.events.length*4)}});
test('64 bars without drift and odd-step swing',()=>{for(let i=0;i<1024;i++)assert.equal(Math.round(stepTime(i,120,0)*44100),Math.round(i*5512.5));assert.equal(stepTime(16,120,0),2);assert.equal(stepTime(1,120,1),.1875);assert.equal(stepTime(2,120,1),.25)});
test('reject malformed edits',()=>{const p=fromPreset(c.patterns[0]);p.bpm=0;assert.throws(()=>validateProject(p,c));p.bpm=90;p.patterns[0].hits[0].step=16;assert.throws(()=>validateProject(p,c))});

import {presetPattern,songRecipe,resizePattern,soundFor,copyPattern,variation,addLoop,assetIds,upgradeProject} from '../src/model.ts';
test('presets append an isolated kit and add tempo-synced melody and bass',()=>{
 const p=fromPreset(c.patterns[0]), original=p.patterns[0], added=presetPattern(p,c.patterns[1]); p.patterns.push(added);
 assert.equal(soundFor(p,original,'kick'),'Ember-kick');
 assert.equal(soundFor(p,added,'kick'),'Glass-kick');
 assert.equal(soundFor(p,added,'loop'),'Tide');
 assert.ok(added.hits.some(h=>h.trackId==='bass'&&h.midi===33));assert.ok(added.hits.some(h=>h.trackId==='loop'));
 assert.equal(added.bars,2);validateProject(p,c);assert.ok(assetIds(p).includes('Tide'));assert.ok(assetIds(p).includes('Glass-kick'));
 const copy=copyPattern(p,added);copy.sounds!.kick='Dust-kick';assert.equal(soundFor(p,added,'kick'),'Glass-kick');
});
test('song recipe reuses main groove and preserves original content',()=>{
 const p=fromPreset(c.patterns[0]),original=p.patterns[0],q=songRecipe(p,c.patterns[1],true);
 assert.equal(q.patterns.length,p.patterns.length+4);assert.equal(q.patterns[0],original);assert.equal(q.bpm,120);
 assert.equal(q.sections[1].patternId,q.sections[4].patternId);
 const a=arrangement(q);assert.equal(a.steps,448);assert.equal(a.sections.length,6);
 assert.ok(a.events.every(e=>e.until>e.step&&q.patterns.some(p=>p.id===e.patternId)));
 validateProject(q,c);
});
test('resize repeats recorded hits and fitted clips without exceeding pattern',()=>{
 const p=fromPreset(c.patterns[0]);const pt={...p.patterns[0],hits:[{trackId:'pads',step:0,velocity:.8,pad:1,fitSteps:16}]};
 const expanded=resizePattern(pt,4);assert.deepEqual(expanded.hits.map(h=>h.step),[0,16,32,48]);
 assert.ok(expanded.hits.every(h=>h.fitSteps===16));
 const two=resizePattern(expanded,2);assert.deepEqual(two.hits.map(h=>h.step),[0,16]);
 const looped=addLoop(expanded,'loop',2);assert.deepEqual(looped.hits.filter(h=>h.trackId==='loop').map(h=>h.step),[0,32]);
});
test('variation keeps original and changes only its clone',()=>{
 const p=fromPreset(c.patterns[0]),pt=presetPattern(p,c.patterns[0]),intro=variation(p,pt,'intro'),fill=variation(p,pt,'fill');
 assert.ok(intro.hits.length<pt.hits.length);assert.notEqual(fill.id,pt.id);assert.ok(fill.hits.length>=pt.hits.length);
 assert.ok(pt.hits.some(h=>h.trackId==='kick'));assert.ok(variation(p,pt,'break').hits.every(h=>h.trackId!=='kick'));
});
test('legacy project upgrades without changing IDs or sound selections',()=>{
 const p=fromPreset(c.patterns[0]);p.tracks=p.tracks.filter(t=>t.id!=='bass');validateProject(p,c);const q=upgradeProject(p);assert.equal(q.id,p.id);assert.deepEqual(q.patterns,p.patterns);assert.equal(soundFor(q,q.patterns[0],'bass'),'Sub');validateProject(q,c);
});
test('invalid pattern sounds and fitted pad lengths rejected',()=>{
 const p=fromPreset(c.patterns[0]);p.patterns[0].sounds={kick:'missing'};assert.throws(()=>validateProject(p,c));p.patterns[0].sounds={kick:'Ember-kick'};p.patterns[0].hits.push({trackId:'pads',step:8,velocity:.5,pad:0,fitSteps:16});assert.throws(()=>validateProject(p,c))
});
import {snapshotArrangement,recallArrangement} from '../src/model.ts';
test('saved arrangement restoration preserves previous song, tempo and shared patterns',()=>{
 const p=fromPreset(c.patterns[0]),q=songRecipe(p,c.patterns[1],true);
 assert.equal(q.arrangements?.length,1);assert.equal(q.arrangements?.[0].bpm,p.bpm);
 const restored=recallArrangement(q,q.arrangements![0].id);
 assert.equal(restored.bpm,p.bpm);assert.deepEqual(restored.sections,p.sections);assert.equal(restored.patterns.length,q.patterns.length);
 assert.equal(restored.arrangements?.length,2);validateProject(restored,c);
 assert.equal(snapshotArrangement(restored),restored);
});
