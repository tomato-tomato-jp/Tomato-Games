'use strict';
// Exercise the shipping worker with synthetic fetch events and local asset responses.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base='https://example.test/game/',events={},entries=new Map(),names=new Set(['diamond-legacy-shell-0945-hide-art-import','unrelated']);
let offline=false,requests=0;
const context={URL,Response,self:{location:{href:base+'sw.js'},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(k,v)=>events[k]=v},
 caches:{open:async k=>{names.add(k);return {put:async(k,r)=>entries.set(k,r.clone()),match:async k=>entries.get(k)?.clone()}},keys:async()=>Array.from(names),delete:async k=>names.delete(k)},
 fetch:async req=>{if(offline)throw Error('offline');requests++;const name=(req.url||req).slice(base.length)||'index.html';return new Response(fs.readFileSync(path.join(__dirname,'..',name)),{headers:{'Content-Type':name.endsWith('.webp')?'image/webp':'text/html'}})}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),context);
function dispatch(type,file='',mode='cors'){return new Promise(resolve=>events[type]({waitUntil:resolve,respondWith:resolve,request:{method:'GET',url:base+file,mode}}))}
(async()=>{
 await dispatch('install');await dispatch('activate');
 assert(!names.has('diamond-legacy-shell-0945-hide-art-import')&&names.has('unrelated'));
 assert.equal(requests,5);assert(![...entries.keys()].some(k=>k.endsWith('.webp')));
 const f='art-v2/players/east-001.webp';
 const bytes=await (await dispatch('fetch',f)).arrayBuffer();
 await dispatch('fetch',f);assert.equal(requests,6);
 offline=true;
 assert.deepEqual(await (await dispatch('fetch',f)).arrayBuffer(),bytes);
 assert.equal((await dispatch('fetch','art-v2/events/event-01.webp')).status,404);
 const shell=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.equal(await (await dispatch('fetch','','navigate')).text(),shell);
 console.log('Cache lifecycle, lazy loading, offline navigation, cache hit and miss passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
