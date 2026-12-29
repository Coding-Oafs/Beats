import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {type Catalog,type Hit,validateProject,arrangement,scaleIntervals,assetIds} from '../src/model.ts';
import {grooves} from '../src/part-patterns.ts';
import {generateSongIdeas,labDefaults,type Palette,type Mood,type LabEnergy} from '../src/song-lab.ts';
const c=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8')) as Catalog;
// Test against the pinned recorded-instrument manifest even on clean checkouts.
Object.assign(c.assets,JSON.parse(readFileSync('assets/acoustic/catalog.json','utf8')));
const sig=(hits:Hit[])=>hits.map(h=>[h.trackId,h.step,h.midi??'',h.lengthSteps??0].join(':')).sort().join('|');
test('Song Lab creates valid, distinct editable songs for every genre, palette, mood and energy',()=>{
 for(const g of grooves)for(const palette of ['acoustic','hybrid','electronic'] as Palette[])for(const mood of ['bright','moody'] as Mood[])for(const energy of ['chill','bounce','hype'] as LabEnergy[]){
  const ideas=generateSongIdeas(c,{...labDefaults,groove:g.id,palette,mood,energy},13);assert.equal(ideas.length,3);
  const signatures=ideas.map(i=>sig(i.hook.hits));assert.equal(new Set(signatures).size,3);
  for(const {project:p,hook,instruments} of ideas){
   validateProject(p,c);assert.equal(p.patterns.length,5);assert.equal(p.sections.length,7);assert.equal(arrangement(p).steps,32*16);
   assert.equal(p.clips.length,0);assert.ok(p.pads.every(x=>x===null));assert.equal(new Set(instruments).size,4);
   assert.ok(assetIds(p).every(id=>c.assets[id]));
   for(const lane of ['bass','tone','chords','melody-1'])assert.ok(hook.hits.some(h=>h.trackId===lane&&h.midi!==undefined));
   assert.equal(new Set(p.patterns.map(pt=>sig(pt.hits))).size,5);
   for(const h of p.patterns.flatMap(pt=>pt.hits))if(h.midi!==undefined)assert.ok(scaleIntervals[p.key!.mode].includes((h.midi-p.key!.root+120)%12));
   if(palette==='acoustic')assert.ok(instruments.every(id=>c.assets[id].recorded));
   if(palette==='electronic')assert.ok(instruments.every(id=>!c.assets[id].recorded));
   if(palette==='hybrid')assert.ok(instruments.some(id=>c.assets[id].recorded)&&instruments.some(id=>!c.assets[id].recorded));
  }
 }
});
test('custom tempo and key are consistent; generation leaves catalog and previous song unchanged',()=>{
 const catalog=JSON.stringify(c),options={...labDefaults,bpm:105,root:6};
 const first=generateSongIdeas(c,options,300),snap=JSON.stringify(first);
 const next=generateSongIdeas(c,options,301);
 assert.equal(JSON.stringify(first),snap);assert.equal(JSON.stringify(c),catalog);
 assert.ok(next.every(i=>i.project.bpm===105&&i.project.key?.root===6));
 assert.notEqual(sig(first[0].hook.hits),sig(next[0].hook.hits));
 assert.notEqual(first[0].project.id,next[0].project.id);
});
