// Original deterministic synthesis; no external audio, services or model downloads.
// The immutable starter WAVs/catalog remain unchanged for existing backups.
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {grooves,grooveHits,presetParts} from '../src/part-patterns.ts';
const dir='public/packs/starter-01',out=dir+'/generated',sr=22050;
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const c=JSON.parse(await readFile(dir+'/catalog.json','utf8'));
await import('./prepare-acoustic.mjs');
const acoustic=JSON.parse(await readFile(dir+'/acoustic/catalog.json','utf8'));Object.assign(c.assets,acoustic);
const roles=['kick','snare','hat','open','clap','rim'],styles=['Lo-fi','Trap','UK garage','Afrobeats','Synthwave','Ambient','Funk','Disco','R&B','Cinematic','Jersey club','Reggaeton','Techno','House','Boom bap','Dubstep','Jazz','Experimental','Latin','Downtempo'];
const kitNames=['Cinder','Dusk','Alley','Coral','Neon','Mist','Velour','Mirror','Honey','Atlas','Metro','Sol','Forge','Circuit','Ashen','Rift','Blue','Orbit','Palma','Drift'];
const toneNames=['Glass','Silk','Copper','Vapor','Velvet','Amber','Ivory','Crystal','Night','Sunset','Satin','Cloud','Marble','Cedar','Quartz','Orchid','Moon','Lunar','Echo','Halo','Coral','Solstice','Ember','Fern','Nova'];
const tau=Math.PI*2;
const osc=(phase,shape)=>shape===0?Math.sin(phase):shape===1?2/Math.PI*Math.asin(Math.sin(phase)):shape===2?Math.sin(phase)+.32*Math.sin(phase*2)+.16*Math.sin(phase*3):Math.sin(phase)+.22*Math.sin(phase*3)+.07*Math.sin(phase*5);
function noise(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}}
async function asset(id,kind,frames,fn,extra={}){
 if(c.assets[id])throw Error('Duplicate sound ID: '+id);
 const b=Buffer.alloc(44+frames*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*2,40);
 let peak=0;const data=new Float32Array(frames);for(let i=0;i<frames;i++){const t=i/sr;data[i]=fn(t,i)*Math.min(1,i/44,(frames-1-i)/Math.min(220,Math.floor(frames/2)));peak=Math.max(peak,Math.abs(data[i]))}
 for(let i=0;i<frames;i++)b.writeInt16LE(Math.round(data[i]*Math.min(1.5,.79/Math.max(.01,peak))*32767),44+i*2);
 const path='generated/'+id.replaceAll(' ','_')+'.wav';await writeFile(dir+'/'+path,b);
 c.assets[id]={path,frames,kind,origin:'Beats original procedural synthesis',sha256:createHash('sha256').update(b).digest('hex'),...extra};
}
for(let k=0;k<kitNames.length;k++){for(let j=0;j<roles.length;j++){const role=roles[j],rnd=noise(k*31+j+2),length=[.42,.28,.085,.38,.26,.13][j]*(.85+(k%5)*.12),hz=43+(k%7)*5;let last=0;
 await asset(kitNames[k]+'-'+role,'drums',Math.round(length*sr),(t)=>{const n=rnd(),high=n-last;last=n;const env=Math.exp(-t/(length*.18));if(j===0)return (.9*Math.sin(tau*(hz*t+(95+k*4)*.022*(1-Math.exp(-t/.022))))+.12*n*Math.exp(-t/.015))*env;
 if(j===1)return (.65*n+.35*Math.sin(tau*(145+k*6)*t))*env;if(j===2||j===3)return high*.64*env*(.85+.15*Math.sin(tau*(6300-k*55)*t));if(j===4)return n*.7*(Math.exp(-t/.022)+.55*Math.exp(-Math.abs(t-.019)/.012)+.5*Math.exp(-Math.abs(t-.041)/.012));return Math.sin(tau*(550+k*24)*t)*env*.65+high*.2*Math.exp(-t/.012)},{kit:kitNames[k],role,family:styles[k]});}}
for(let k=0;k<toneNames.length;k++){for(let j=0;j<2;j++){const bass=j===1,id=toneNames[k]+(bass?' Bass':' Keys'),root=bass?36:60,freq=440*2**((root-69)/12),len=bass?1.2:1.65;
 await asset(id,'tones',Math.round(sr*len),t=>{const env=Math.min(1,t/(.008+(k%5)*.004))*(.22+.78*Math.exp(-t/(.22+(k%5)*.17)));return .62*env*(osc(tau*freq*t,k%4)+.21*osc(tau*freq*t*1.003+(k%7)*.1,(k+1)%4))/(1.22)},{rootMidi:root,family:bass?'Bass':['Keys','Pluck','Pad','Lead','Organ'][k%5]});}}
const tempos=[76,142,132,110,104,68,112,118,90,82,150,96,135,124,93,140,108,116,102,84];
for(let i=0;i<100;i++){const k=i%20,v=Math.floor(i/20),bpm=tempos[k]+v*2,root=(k*5+v*2)%12,mode=v%2?'major':'minor',scale=mode==='major'?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10],bar=240/bpm,beat=60/bpm,name=kitNames[k]+' Loop '+(v+1),frames=Math.round(bar*2*sr);
 await asset(name,'loops',frames,t=>{const pos=t/(beat/2),step=Math.floor(pos),age=(pos-step)*beat/2,degree=[0,2,4,2,5,4,2,6,0,4,2,4,3,2,6,4][(step+v)%16],f=440*2**((48+root+scale[degree]-69)/12),env=Math.min(1,age/.012)*Math.exp(-age/(beat*.19));return .38*env*(osc(tau*f*age,(k+v)%4)+.24*Math.sin(tau*f*2*age))+.06*Math.sin(tau*f/2*t)*Math.min(1,age/.03)*Math.exp(-age/.16)},{bpm,bars:2,family:styles[k],key:{root,mode}});
 if(v<3){const kit=kitNames[k],parts=presetParts(styles[k],kit,v),groove=grooves.find(g=>g.id===parts.groove),events=grooveHits(groove,1,v).map(h=>({asset:kit+'-'+h.trackId,step:h.step,velocity:h.velocity}));
 c.patterns.push({name:kit+' '+['Essentials','Afterhours','Elevated'][v],bpm,kit,steps:16,events,suggestedLoop:name,genre:styles[k],instrument:toneNames[k]+' Keys',bassInstrument:toneNames[k]+' Bass',feel:['groove','laidback','busy'][v],key:{root,mode},parts})}
}
// Additional styles use existing original instruments, but their own rhythms, tempos and harmony.
for(const [genre,kit,keys,bass,names,bpm] of [
 ['Drum & bass','Rift','Copper Keys','Quartz Bass',['Velocity','Night runner','Skyline'],174],
 ['Indie','Mirror','Ivory Keys','Silk Bass',['Daybreak','Polaroid','Wide open'],126],
 ['Bossa nova','Blue','Amber Keys','Velvet Bass',['Café','Sunlit terrace','Soft breeze'],112],
 ['Breakbeat','Alley','Quartz Keys','Copper Bass',['Switchback','Cut & run','After the rain'],128],
]) for(let v=0;v<3;v++){
 const name=names[v],parts=presetParts(genre,name,v),g=grooves.find(g=>g.id===parts.groove);
 c.patterns.push({name,bpm:bpm+[-2,0,2][v],kit,steps:16,events:grooveHits(g,1,v).map(h=>({asset:kit+'-'+h.trackId,step:h.step,velocity:h.velocity})),genre,instrument:keys,bassInstrument:bass,feel:['groove','laidback','busy'][v],key:{root:[0,5,9][v],mode:v===1?'major':'minor'},parts});
}
// A few hand-matched acoustic arrangements demonstrate the new recorded library.
for(const [name,genre,style,bpm,kit,instrument,bassInstrument,chordInstrument,root,mode,v] of [
 ['Chamber at dusk','Chamber','Cinematic',82,'Mist','Solo Violin','Upright Bass','Cello Ensemble',2,'minor',0],
 ['Sunday on strings','Acoustic','Indie',102,'Velour','Nylon Guitar','Upright Bass','Upright Piano',0,'major',1],
 ['Midnight sax','Jazz','Jazz',94,'Blue','Tenor Saxophone','Upright Bass','Upright Piano',5,'minor',0],
 ['Woodland reeds','Chamber','Downtempo',78,'Drift','Clarinet','Bassoon','Concert Harp',7,'major',1],
 ['Courtyard guitar','Acoustic','Latin',110,'Palma','Steel String Guitar','Upright Bass','Nylon Guitar',9,'minor',2],
 ['Golden hour brass','Jazz','Funk',112,'Velour','Trumpet','Upright Bass','French Horn',0,'major',2],
]){
 const parts=presetParts(style,name,v),g=grooves.find(g=>g.id===parts.groove);
 c.patterns.push({name,genre,bpm,kit,steps:16,events:grooveHits(g,1,v).map(h=>({asset:kit+'-'+h.trackId,step:h.step,velocity:h.velocity})),instrument,bassInstrument,chordInstrument,feel:['groove','laidback','busy'][v],key:{root,mode},parts});
}
await writeFile(out+'/catalog.json',JSON.stringify(c));
console.log(Object.keys(c.assets).length+' sounds · '+c.patterns.length+' song templates (baseline retained)');
