const key='legacy-catalog-shell-v1';
const assets=['./','./index.html','./manifest.webmanifest','./180.png','./192.png','./512.png'];
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{const u=new URL(e.request.url);u.search='';if(e.request.method==='GET'&&assets.some(p=>new URL(p,self.location.href).href===u.href))e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(u.href))))};