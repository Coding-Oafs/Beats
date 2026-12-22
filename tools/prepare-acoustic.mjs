// Vendored CC0 samples; no network access at build or playback.
import {readFile,mkdir,writeFile,copyFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
const src='assets/acoustic',out='public/packs/starter-01/acoustic';
const assets=JSON.parse(await readFile(src+'/catalog.json','utf8'));
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const [name,a] of Object.entries(assets)){
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const files=unzipSync(new Uint8Array(await readFile(src+'/'+slug+'.zip')));
 for(const z of a.zones){
  const file=z.path.split('/').at(-1),bytes=files[file];
  if(!bytes||createHash('sha256').update(bytes).digest('hex')!==z.sha256)throw Error('Acoustic checksum failure: '+z.path);
  await writeFile(out+'/'+file,bytes);
 }
}
for(const name of ['catalog.json','LICENSE-VSCO.txt','LICENSE-VCSL.txt','LICENSE-Meta.txt','CREDITS.md'])await copyFile(src+'/'+name,out+'/'+(name==='CREDITS.md'?'CREDITS.txt':name));
console.log(Object.keys(assets).length+' acoustic instruments prepared from '+Object.values(assets).reduce((n,a)=>n+a.zones.length,0)+' recorded notes');
