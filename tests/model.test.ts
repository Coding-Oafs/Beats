import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fromPreset,arrangement,stepTime,validateProject} from '../src/model.ts';
const c=JSON.parse(readFileSync('public/packs/starter-01/catalog.json','utf8'));
test('each preset validates and compiles',()=>{for(const x of c.patterns){const p=fromPreset(x);validateProject(p,c);assert.equal(arrangement(p).steps,64);assert.equal(arrangement(p).events.length,x.events.length*4)}});
test('64 bars without drift and odd-step swing',()=>{for(let i=0;i<1024;i++)assert.equal(Math.round(stepTime(i,120,0)*44100),Math.round(i*5512.5));assert.equal(stepTime(16,120,0),2);assert.equal(stepTime(1,120,1),.1875);assert.equal(stepTime(2,120,1),.25)});
test('reject malformed edits',()=>{const p=fromPreset(c.patterns[0]);p.bpm=0;assert.throws(()=>validateProject(p,c));p.bpm=90;p.patterns[0].hits[0].step=16;assert.throws(()=>validateProject(p,c))});
