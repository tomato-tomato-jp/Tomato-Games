'use strict';
const CACHE='diamond-legacy-shell-100100-editions';
const ROOT=new URL('./',self.location.href);
const INDEX=new URL('index.html',ROOT).href;
const ASSETS=['cards.js','cards.css','index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'].map(p=>new URL(p,ROOT).href);
const ART_ROOT=new URL('art-v2/',ROOT).pathname;
self.addEventListener('install',event=>event.waitUntil((async()=>{let c=await caches.open(CACHE);await Promise.all(ASSETS.map(async url=>{let r=await fetch(url,{cache:'reload'});if(!r.ok)throw Error('Offline asset '+url);await c.put(url,r);}));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(let k of await caches.keys())if(k.startsWith('diamond-legacy-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{let req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===new URL(INDEX).pathname)){event.respondWith((async()=>{let c=await caches.open(CACHE);try{let response=await fetch(req,{cache:'no-store'});if(response.ok){try{await c.put(INDEX,response.clone());}catch{}return response;}let cached=await c.match(INDEX);return cached||response;}catch(e){return await c.match(INDEX)||new Response('THE LEGACY: オンラインで一度ゲームを開いてください。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}})());return;}
 let clean=new URL(u.pathname,u.origin).href;if(u.pathname.startsWith(ART_ROOT)&&/\.webp$/i.test(u.pathname)){event.respondWith((async()=>{let c=await caches.open(CACHE);try{let hit=await c.match(clean);if(hit)return hit;let r=await fetch(req,{cache:"reload"});if(r.ok&&/^image\//i.test(r.headers.get('Content-Type')||'')){try{await c.put(clean,r.clone());}catch{}}return r;}catch(e){return await c.match(clean)||new Response('',{status:404});}})());return;}
 if(ASSETS.includes(clean))event.respondWith((async()=>{let c=await caches.open(CACHE);return await c.match(clean)||fetch(req);})());
});