const key='legacy-catalog-gallery-v6',root=new URL('../54c63397e2af9bb0ef3eef025f731ce8/',self.location.href);
const assets=['./','./index.html','./manifest.webmanifest','./180.png?v=logo2','./192.png?v=logo2','./512.png?v=logo2'];
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.delete('legacy-catalog-gallery-v5').then(()=>self.clients.claim()));
self.onfetch=e=>{let r=e.request,u=new URL(r.url);if(r.method!=='GET'||!(u.href.startsWith(root.href)||u.href.startsWith(self.registration.scope)))return;
const task=caches.open(key).then(async c=>{try{const res=await fetch(r);if(res.ok)await c.put(r,res.clone()).catch(()=>{});return res}catch{return await c.match(r)||new Response('',{status:503})}});e.respondWith(task)};