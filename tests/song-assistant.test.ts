import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {type Catalog,type Pattern,validateProject,arrangement,scaleIntervals,defaultKey} from '../src/model.ts';
import {generateSongIdeas,labDefaults} from '../src/song-lab.ts';
import {acousticEnvelope,articulations,expressivePhrase,assistArrangement,harmonizePattern} from '../src/song-assistant.ts';
import {makeSampleSong,suggestedSampleFit} from '../src/sample-song.ts';
import {capturePart,progressions,isPitchedTrack} from '../src/part-patterns.ts';
import {validateStudioLibrary,mergeStudioLibraries,type StudioLibrary} from '../src/studio-library.ts';
const c=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
Object.assign(c.assets,JSON.parse(readFileSync('assets/acoustic/catalog.json','utf8')));
const idea=()=>generateSongIdeas(c,{...labDefaults,palette:'acoustic',root:0,bpm:90},11)[0];
test('expressive acoustic profiles change attack, release and velocity response without changing timing clock',()=>{
 for(const style of articulations)for(const length of [.02,.1,.5,2]){const a=acousticEnvelope(style,.3,length,'Bowed strings'),b=acousticEnvelope(style,.9,length,'Bowed strings');
 assert.ok(a.attack+a.release<a.duration);assert.ok(a.duration<=length);assert.ok(b.cutoff>a.cutoff);assert.ok(a.duration>0)}
 assert.ok(acousticEnvelope('staccato',.8,1).duration<acousticEnvelope('natural',.8,1).duration);
 assert.ok(acousticEnvelope('legato',.8,1).release>acousticEnvelope('natural',.8,1).release);
 const {hook}=idea(),next=expressivePhrase(hook,['tone'],.8);assert.notDeepEqual(next.hits,hook.hits);assert.deepEqual(next.hits.filter(h=>h.trackId!=='tone'),hook.hits.filter(h=>h.trackId!=='tone'));
 assert.deepEqual(next.hits.map(h=>[h.step,h.midi,h.lengthSteps]),hook.hits.map(h=>[h.step,h.midi,h.lengthSteps]));
});
test('harmonizing all progressions preserves drum and sample events, creates an independent counter layer, and validates',()=>{
 const {project:p,hook}=idea();const source:Pattern={...hook,hits:[...hook.hits,{trackId:'pads',step:3,pad:0,velocity:.7}]};p.patterns=p.patterns.map(x=>x.id===hook.id?source:x);const before=JSON.stringify(p);
 for(const h of progressions)for(const mode of ['adapt','fresh'] as const){
  const r=harmonizePattern(p,source,h.id,mode,true,c);validateProject(r.project,c);assert.equal(r.pattern.harmony,h.id);assert.equal(r.project.tracks.length,p.tracks.length+1);
  assert.deepEqual(r.pattern.hits.filter(h=>!isPitchedTrack(h.trackId)),source.hits.filter(h=>!isPitchedTrack(h.trackId)));
  for(const n of r.pattern.hits.filter(h=>h.midi!==undefined))assert.ok(scaleIntervals[p.key!.mode].includes((n.midi!-p.key!.root+120)%12));
 }assert.equal(JSON.stringify(p),before);
});
test('transitions maintain arrangement length, preserve originals and samples, and archive song',()=>{
 const {project:p,hook}=idea();p.patterns=p.patterns.map(pt=>pt.id===hook.id?{...pt,hits:[...pt.hits,{trackId:'pads',step:60,pad:0,velocity:.7}]}:pt);
 const before=JSON.stringify(p);
 for(const style of ['build','smooth','break'] as const){const r=assistArrangement(p,p.patterns[0],style);validateProject(r.project,c);assert.equal(arrangement(r.project).steps,arrangement(p).steps);assert.deepEqual(r.project.patterns.slice(0,p.patterns.length),p.patterns);assert.equal(r.transitions.length,p.sections.length-1);assert.deepEqual(r.project.arrangements?.at(-1)?.sections,p.sections);assert.ok(r.transitions.some(t=>t.hits.some(h=>h.trackId==='pads'&&h.step===60)));assert.equal(JSON.stringify(p),before)}
 const blank={...p,sections:[]};validateProject(assistArrangement(blank,hook,'build').project,c);
});
test('sample song uses one independent local clip, pitch-lock repeats, and support modes',()=>{
 const raw={rate:22050,data:[new Float32Array(22050*4).fill(.01)]};const fit=suggestedSampleFit(4,null,120);assert.equal(fit.bars,2);assert.equal(fit.bpm,120);
 for(const accompaniment of ['sparse','full','drums'] as const){const r=makeSampleSong(c,raw,'Test sample',{groove:'groove-8',palette:'acoustic',root:0,mood:'bright',bpm:120,bars:2,accompaniment},12);validateProject(r.project,c);assert.equal(r.project.clips[0].id,r.clipId);assert.equal(r.project.pads[0]?.semitones,0);assert.equal(r.project.pads[0]?.end,raw.rate*4);assert.equal(r.hook.hits.filter(h=>h.pad===0&&h.pitchLock&&h.fitSteps===32).length,2);assert.equal(arrangement(r.project).steps,512);
 if(accompaniment==='drums')assert.ok(r.project.patterns.every(pt=>pt.hits.every(h=>!isPitchedTrack(h.trackId))));
 }
 assert.throws(()=>makeSampleSong(c,{rate:22050,data:[new Float32Array(100)]},'Too short',{groove:'groove-8',palette:'acoustic',root:0,mood:'bright',bpm:120,bars:2,accompaniment:'sparse'},1),/stretch/);
});
test('library validation, deduplication, safe same-id collision and capacity',()=>{
 const {hook}=idea(),part=capturePart(hook,'tone',defaultKey,'My phrase'),current:StudioLibrary={version:1,parts:[part],favorites:['Clarinet']};
 assert.throws(()=>validateStudioLibrary({version:1,parts:[part,{...part,name:'Variation'}],favorites:['Clarinet']},c),/Invalid/);
 const incoming=validateStudioLibrary({version:1,parts:[{...part,name:'Variation'}],favorites:['Clarinet','Solo Violin']},c);
 const merged=mergeStudioLibraries(current,incoming);assert.equal(merged.added.length,1);assert.notEqual(merged.added[0].id,part.id);assert.equal(merged.addedFavorites,1);
 assert.equal(mergeStudioLibraries(current,current).added.length,0);
 assert.throws(()=>validateStudioLibrary({...current,favorites:['missing']},c),/Invalid/);
 assert.throws(()=>validateStudioLibrary({...current,parts:[{...part,hits:[{trackId:'tone',step:1000,velocity:1,midi:60}]}]},c),/Invalid/);
 assert.throws(()=>mergeStudioLibraries({...current,parts:Array.from({length:64},(_,i)=>({...part,id:String(i),name:'Part '+i}))},incoming),/room/);
});
