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

import {defaultKey,scaleIntervals,scaleNote,composePhrase,fillTrack,mixProfile,type ScaleMode} from '../src/model.ts';
test('generated melodic phrases respect every key and scale and preserve drums and samples',()=>{
 const p=fromPreset(c.patterns[0]),pat=resizePattern(p.patterns[0],4);
 pat.hits.push({trackId:'pads',step:0,velocity:.8,pad:0});
 for(const mode of ['minor','major','pentatonic'] as ScaleMode[])for(let root=0;root<12;root++){
  const key={mode,root},q=composePhrase(pat,key,'groove','both',3);
  assert.deepEqual(q.hits.filter(h=>!['tone','bass'].includes(h.trackId)),pat.hits);
  assert.ok(q.hits.filter(h=>['tone','bass'].includes(h.trackId)).every(h=>scaleIntervals[mode].includes(((h.midi!-root)%12+12)%12)&&h.step<64));
  validateProject({...p,key,patterns:[q]},c);
 }
 const first=composePhrase(pat,defaultKey,'busy','both'),second=composePhrase(first,defaultKey,'laidback','tone',2);
 assert.deepEqual(first.hits.filter(h=>h.trackId==='bass'),second.hits.filter(h=>h.trackId==='bass'));
 assert.equal(scaleNote({root:0,mode:'major'},4,7),72);
 assert.throws(()=>validateProject({...p,key:{root:12,mode:'minor'}},c));
});
test('quick-fill rhythms replace only the selected track and bar',()=>{
 const p=fromPreset(c.patterns[0]),pt=resizePattern(p.patterns[0],2),q=fillTrack(pt,'hat','offbeat',1);
 assert.deepEqual(q.hits.filter(h=>h.trackId==='hat'&&h.step>=16).map(h=>h.step),[18,22,26,30]);
 assert.deepEqual(q.hits.filter(h=>h.trackId!=='hat'||h.step<16),pt.hits.filter(h=>h.trackId!=='hat'||h.step<16));
 validateProject({...p,patterns:[q]},c);
});
test('mix profiles do not change samples, patterns, or mute and solo choices',()=>{
 const p=fromPreset(c.patterns[0]);p.tracks[0].solo=true;p.tracks[1].mute=true;
 const q=mixProfile(p,'wide');assert.equal(q.patterns,p.patterns);assert.equal(q.tracks[0].solo,true);assert.equal(q.tracks[1].mute,true);
 assert.ok(q.tracks.some(t=>t.pan!==0));assert.equal(q.tracks[0].pan,0);validateProject(q,c);
 assert.equal(mixProfile(p,'warm').tracks.find(t=>t.id==='hat')?.cutoff,6500)
});

test('pitch-lock metadata, duration and FX validate, and note length clamps during resize',()=>{
 const p=fromPreset(c.patterns[0]);const pat={...p.patterns[0],bars:2,hits:[{trackId:'tone',step:14,midi:57,lengthSteps:6,velocity:.8},{trackId:'pads',step:0,pad:0,fitSteps:32,pitchLock:true,velocity:.8}]};
 p.patterns=[pat];p.tracks[0].fx={reverb:.5,delay:.6,drive:.7,highpass:80};p.exportTail=true;validateProject(p,c);
 const q=resizePattern(pat,1);assert.equal(q.hits[0].lengthSteps,2);assert.equal(q.hits[1].fitSteps,16);assert.ok(q.hits[1].pitchLock);
 p.tracks[0].fx!.delay=5;assert.throws(()=>validateProject(p,c));
});
test('expanded genre templates contain original instruments, bass and editable notes',()=>{
 const p=fromPreset(c.patterns[0]);const newer=c.patterns.filter((x:any)=>x.instrument);
 assert.equal(newer.length,8);assert.equal(Object.keys(c.assets).length,47);
 for(const preset of newer){const q=songRecipe(p,preset,true,true);validateProject(q,c);const main=q.patterns.find(pt=>pt.id===q.sections[1].patternId)!;assert.equal(soundFor(q,main,'tone'),preset.instrument);assert.ok(main.hits.some(h=>h.trackId==='tone'&&h.lengthSteps));assert.ok(main.hits.some(h=>h.trackId==='bass'))}
});
