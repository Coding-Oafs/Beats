import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fromPreset,arrangement,validateProject,defaultKey,scaleIntervals,uid,type Catalog} from '../src/model.ts';
import {sectionClips,compileTimeline,splitTimeline,creativePhrase,automatedTrack,synthDefault,synthPCM,eqDefault} from '../src/studio.ts';
import {analyzeSample,editSample} from '../src/sample-tools.ts';
import {exportMIDI,importMIDI} from '../src/midi.ts';
const cat=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
test('section arrangement converts to independent lanes without changing timing or events',()=>{
 const p=fromPreset(cat.patterns[0]),a=arrangement(p);p.timeline=sectionClips(p);const b=compileTimeline(p);
 assert.equal(b.steps,a.steps);const signature=(x:typeof a.events)=>x.map(e=>[e.step,e.patternId,e.hit.trackId,e.hit.velocity].join(':')).sort();assert.deepEqual(signature(b.events),signature(a.events));
 const c=p.timeline[0],parts=splitTimeline(c,c.start+8,p.bpm);assert.equal(parts[1].offset,8);p.timeline=[...p.timeline.slice(1),...parts];assert.deepEqual(signature(compileTimeline(p).events),signature(a.events));validateProject(p,cat);
});
test('audio clip has explicit source offset, duration and loop at exact song position',()=>{
 const p=fromPreset(cat.patterns[0]),id=uid();p.clips=[{id,name:'test',source:'original',sampleRate:44100,frames:44100,channels:1}];p.timeline=[{id:uid(),trackId:'pads',clipId:id,start:12,length:32,offset:.2,loop:true}];validateProject(p,cat);const a=compileTimeline(p);assert.equal(a.steps,44);assert.equal(a.events[0].hit.clipOffset,.2);assert.equal(a.events[0].hit.lengthSteps,32);assert.equal(a.events[0].step,12);assert.equal(a.events[0].hit.loopAudio,true);
 const parts=splitTimeline(p.timeline[0],16,120,1);assert.equal(parts[1].offset,.7);
});
test('MIDI roundtrip preserves tempo, pitched tracks, velocity and duration',()=>{
 const p=fromPreset(cat.patterns[0]);p.bpm=128;const pat=p.patterns[0];pat.hits.push({trackId:'tone',step:2,midi:64,velocity:.7,lengthSteps:6},{trackId:'bass',step:8,midi:36,velocity:.9,lengthSteps:4});const m=importMIDI(exportMIDI(p,pat));assert.equal(m.bpm,128);assert.equal(m.bars,1);assert.equal(m.hits.length,2);assert.equal(m.hits[0].midi,64);assert.equal(m.hits[0].lengthSteps,6);assert.equal(m.hits[1].trackId,'bass');assert.throws(()=>importMIDI(new Uint8Array(10)));
});
test('creative tools preserve drums and stay in scale; humanization is bounded',()=>{
 const p=fromPreset(cat.patterns[0]);const pat=p.patterns[0];
 for(const mode of ['chords','arp','counter'] as const){const next=creativePhrase(pat,defaultKey,mode);assert.deepEqual(next.hits.filter(h=>h.trackId!=='tone'),pat.hits);assert.ok(next.hits.filter(h=>h.midi!==undefined).every(h=>scaleIntervals.minor.includes((h.midi!-defaultKey.root+120)%12)))}
 const next=creativePhrase(pat,defaultKey,'humanize');assert.equal(next.hits.length,pat.hits.length);assert.ok(next.hits.every(h=>Math.abs(h.timing!)<=.25&&h.velocity<=1));
});
test('instrument, automation and effects settings validate; automation interpolates',()=>{
 const p=fromPreset(cat.patterns[0]);const s={...synthDefault,id:uid(),name:'Test'};p.synths=[s];p.patterns[0].sounds={tone:'synth:'+s.id};p.masterMode='loud';p.tracks[0].eq={...eqDefault,low:3,duck:.7};p.automation=[{trackId:'kick',param:'gain',step:0,value:.2},{trackId:'kick',param:'gain',step:8,value:1}];validateProject(p,cat);assert.ok(Math.abs(automatedTrack(p,p.tracks[0],4).gain-.6)<1e-8);const pcm=synthPCM(s,22050);assert.equal(pcm.length,44100);assert.ok(pcm.some(x=>Math.abs(x)>.1));p.automation[0].value=3;assert.throws(()=>validateProject(p,cat));
});
test('sample tools safely normalize, trim, fade, reverse and extract stereo center/side',()=>{
 const rate=8000,n=rate*2,x=new Float32Array(n);for(let i=1600;i<14400;i++)x[i]=.2*Math.sin(2*Math.PI*220*i/rate);const t=editSample([x],rate,'trim')[0];assert.ok(t.length<x.length);const norm=editSample([x],rate,'normalize')[0];assert.ok(Math.abs(Math.max(...norm)-.9)<.001);const fade=editSample([x],rate,'fade')[0];assert.equal(fade[0],0);assert.deepEqual(editSample([x],rate,'reverse')[0],x.slice().reverse());const opposite=x.map(v=>-v);assert.ok(editSample([x,opposite],rate,'center')[0].every(v=>v===0));assert.deepEqual(editSample([x,opposite],rate,'side')[0],x);assert.ok(analyzeSample([x],rate).peak>.1);
});
