import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir='public/packs/starter-01',old=JSON.parse(await readFile(dir+'/catalog.json','utf8')),c=JSON.parse(await readFile(dir+'/generated/catalog.json','utf8'));
if(Object.keys(c.assets).length!==317||c.patterns.length!==92)throw Error('Unexpected expanded catalog count');
for(const [id,a] of Object.entries(old.assets))if(c.assets[id].sha256!==a.sha256||c.assets[id].path!==a.path)throw Error('Old asset was replaced: '+id);
for(const [id,a] of Object.entries(c.assets)){const b=await readFile(dir+'/'+a.path);if(createHash('sha256').update(b).digest('hex')!==a.sha256)throw Error('Checksum mismatch '+id);if(b.toString('ascii',0,4)!=='RIFF'||b.readUInt16LE(22)!==1||b.readUInt16LE(34)!==16||b.length!==44+2*a.frames)throw Error('Invalid PCM '+id);if(a.kind==='loops'&&Math.abs(a.frames-b.readUInt32LE(24)*240*a.bars/a.bpm)>1)throw Error('Invalid loop duration '+id);let peak=0;for(let i=44;i<b.length;i+=2)peak=Math.max(peak,Math.abs(b.readInt16LE(i)));if(peak<100||peak>=32767)throw Error('Invalid peak '+id)}
for(const p of c.patterns){if(p.events.some(e=>!c.assets[e.asset]||e.step<0||e.step>=16||e.velocity<=0||e.velocity>1)||p.suggestedLoop&&c.assets[p.suggestedLoop]?.bpm!==p.bpm)throw Error('Invalid pattern '+p.name)}
const actual=c.patterns.filter(p=>p.parts);
if(actual.length!==72||new Set(actual.map(p=>p.events.map(e=>e.asset.split('-').at(-1)+':'+e.step).sort().join('|'))).size<60||new Set(actual.map(p=>p.parts.bass)).size<15||new Set(actual.map(p=>p.parts.lead)).size<20)throw Error('Insufficient musical variation in expanded presets');
for(const p of actual)if(!c.assets[p.instrument]||!c.assets[p.bassInstrument])throw Error('Missing instrument '+p.name);
console.log('Verified 317 original WAV assets, 92 templates, legacy checksums and exact loop durations');
