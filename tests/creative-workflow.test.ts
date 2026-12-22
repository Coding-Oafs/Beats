import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fromPreset,defaultKey,scaleIntervals,validateProject,arrangement,type Catalog} from '../src/model.ts';
import {hookVariation,buildFromPattern,rankedLoops} from '../src/creative.ts';
import {crossfadeLoop,granularTexture} from '../src/sample-tools.ts';
const c=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
const locks={drums:true,keys:false,bass:false,samples:true};
test('hook generation locks drums, stays in scale, and is repeatable but varies with seed',()=>{
 const p=fromPreset(c.patterns[0]),source=p.patterns[0],before=structuredClone(source);
 const a=hookVariation(source,defaultKey,'bounce',1,locks),b=hookVariation(source,defaultKey,'bounce',2,locks);
 assert.deepEqual(a.hits.filter(h=>h.midi===undefined),source.hits);assert.deepEqual(source,before);assert.notDeepEqual(a.hits,b.hits);assert.deepEqual(a,hookVariation(source,defaultKey,'bounce',1,locks));
 assert(a.hits.filter(h=>h.midi!==undefined).every(h=>scaleIntervals.minor.includes((h.midi!-defaultKey.root+120)%12)));validateProject({...p,patterns:[a]},c)
});
test('song from beat archives the original with independent variants and repeating hook',()=>{
 const p=fromPreset(c.patterns[0]);const next=buildFromPattern(p,p.patterns[0],'pop',locks);validateProject(next,c);
 assert.equal(next.patterns.length,7);assert.equal(next.sections.length,8);assert.equal(next.arrangements?.length,1);assert.equal(next.sections[3].patternId,next.sections[6].patternId);assert.equal(arrangement(next).steps/16,23);assert.deepEqual(next.patterns[0],p.patterns[0])
});
test('loop matching prioritizes compatible known keys and suggests bounded transpose',()=>{
 const p=fromPreset(c.patterns[0]);p.key={root:9,mode:'minor'};
 const testCat={...c,assets:{...c.assets,match:{...Object.values(c.assets).find(a=>a.kind==='loops')!,bpm:p.bpm,key:p.key},other:{...Object.values(c.assets).find(a=>a.kind==='loops')!,bpm:p.bpm,key:{root:7,mode:'minor'}}}};
 const ranked=rankedLoops(testCat,p);assert.equal(ranked[0].id,'match');assert.equal(ranked.find(x=>x.id==='other')!.semitones,2)
});
test('sample loop crossfade is finite and granular texture preserves frame count and input',()=>{
 const rate=8000,x=Float32Array.from({length:8000},(_,i)=>Math.sin(i*.06)*.7),original=x.slice();const y=crossfadeLoop([x],rate)[0],z=granularTexture([x],rate)[0];assert.equal(y.length,7800);assert.equal(z.length,x.length);assert.deepEqual(x,original);assert(z.every(Number.isFinite));assert.notDeepEqual(x,z)
});
