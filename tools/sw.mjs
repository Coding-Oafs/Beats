import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function walk(dir){return (await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?walk(dir+'/'+e.name):dir+'/'+e.name))).flat()}
const paths=(await walk('dist')).filter(p=>!p.endsWith('sw.js')&&!/\.(py|md)$/.test(p)).sort();const h=createHash('sha256');h.update(await readFile(new URL(import.meta.url)));for(const p of paths)h.update(await readFile(p));const files=['./',...paths.map(p=>'./'+p.slice(5))];const hash=h.digest('hex').slice(0,16);
await writeFile('dist/sw.js',`const CACHE='beats-${hash}';const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{for(let i=0;i<FILES.length;i+=12)await c.addAll(FILES.slice(i,i+12).map(f=>new Request(f,{cache:'reload'})))}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const old=(await caches.keys()).filter(key=>key.startsWith('beats-')&&key!==CACHE);for(const key of old.slice(0,-1))await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data.type==='CHECK')e.waitUntil((async()=>{const c=await caches.open(CACHE);if((await Promise.all(FILES.map(f=>c.match(f)))).every(Boolean))e.source?.postMessage({type:'READY'})})())});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;e.respondWith((async()=>{const c=await caches.open(CACHE);const r=await c.match(e.request);if(r)return r;if(e.request.mode==='navigate'){try{return await fetch(e.request)}catch{return await c.match('./')}}const old=await caches.match(e.request);if(old)return old;return fetch(e.request)})())});
`);
