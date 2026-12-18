"use strict";
const CACHE = "diamond-legacy-shell-100300-editions";
const ART = "diamond-legacy-art-v2";
const ROOT = new URL("./", self.location.href);
const INDEX = new URL("index.html", ROOT).href;
const ASSETS = [
  "cards.js",
  "battle.js",
  "battle.css",
  "cards.css",
  "tournaments/wbc.png",
  "tournaments/wbc-mark.png",
  "tournaments/oly.png",
  "tournaments/oly-mark.png",
  "tournaments/cwc.png",
  "tournaments/cwc-mark.png",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "faces-v1.webp",
  "logos-v1.webp",
].map((p) => new URL(p, ROOT).href);
const ART_ROOT = new URL("art-v2/", ROOT).pathname;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      await Promise.all(
        ASSETS.map(async (url) => {
          let r = await fetch(url, { cache: "reload" });
          if (!r.ok) throw Error("Offline asset " + url);
          await c.put(url, r);
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const art = await caches.open(ART);
      await self.clients.claim();
      for (let k of await caches.keys())
        if (k.startsWith("diamond-legacy-shell-") && k !== CACHE) {
          const old = await caches.open(k);
          for (const key of await old.keys())
            if (new URL(key.url).pathname.startsWith(ART_ROOT)) {
              try {
                const r = await old.match(key);
                if (r) await art.put(key, r);
              } catch {}
            }
          await caches.delete(k);
        }
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (
    req.method !== "GET" ||
    u.origin !== ROOT.origin ||
    !u.pathname.startsWith(ROOT.pathname)
  )
    return;
  const clean = new URL(u.pathname, u.origin).href;
  if (req.mode === "navigate" && (clean === ROOT.href || clean === INDEX)) {
    event.respondWith(
      (async () => {
        const c = await caches.open(CACHE);
        try {
          const response = await fetch(req, { cache: "no-store" });
          if (response.ok) {
            try {
              await c.put(INDEX, response.clone());
            } catch {}
            return response;
          }
          return (await c.match(INDEX)) || response;
        } catch {
          return (
            (await c.match(INDEX)) ||
            new Response(
              "THE LEGACY: オンラインで一度ゲームを開いてください。",
              { status: 503 },
            )
          );
        }
      })(),
    );
    return;
  }
  if (u.pathname.startsWith(ART_ROOT) && /\.webp$/i.test(u.pathname)) {
    let save;
    const response = (async () => {
      const c = await caches.open(ART),
        hit = await c.match(clean);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok && /^image\//i.test(r.headers.get("Content-Type") || ""))
          save = c.put(clean, r.clone()).catch(() => {});
        return r;
      } catch {
        return new Response("", { status: 404 });
      }
    })();
    event.respondWith(response);
    event.waitUntil(response.then(() => save));
    return;
  }
  if (ASSETS.includes(clean))
    event.respondWith(
      (async () => {
        const c = await caches.open(CACHE);
        return (await c.match(clean)) || fetch(req);
      })(),
    );
});
