import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function walk(dir){return (await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?walk(dir+'/'+e.name):dir+'/'+e.name))).flat()}
const paths=(await walk('dist')).filter(p=>!p.endsWith('sw.js')&&!/\.(py|md)$/.test(p)).sort();const h=createHash('sha256');for(const p of paths)h.update(await readFile(p));const files=['./',...paths.map(p=>'./'+p.slice(5))];const hash=h.digest('hex').slice(0,16);
await writeFile('dist/sw.js',`const CACHE='beats-${hash}';const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('beats-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data.type==='CHECK')e.waitUntil((async()=>{const c=await caches.open(CACHE);if((await Promise.all(FILES.map(f=>c.match(f)))).every(Boolean))e.source?.postMessage({type:'READY'})})())});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;e.respondWith((async()=>{const c=await caches.open(CACHE);const r=await c.match(e.request);if(r)return r;if(e.request.mode==='navigate'){try{return await fetch(e.request)}catch{return await c.match('./')}}return fetch(e.request)})())});
`);
