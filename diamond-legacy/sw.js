"use strict";
const VERSION = "100515";
const CACHE = "diamond-legacy-shell-" + VERSION + "-editions";
const ART = "diamond-legacy-art-v2";
const ROOT = new URL("./", self.location.href);
const INDEX = new URL("index.html", ROOT).href;
const ASSETS = [
  "bug-report.js",
  "privacy.html",
  "welcome.js",
  "art-v2/events/event-04.webp",
  "original.js",
  "original-stars.webp",
  "cards.js",
  "wade-wbc-v1.bin",
  "accessories.js",
  "accessories.css",
  "art-v2/stadiums/stadium-pro-06.webp",
  "gear-1.webp",
  "gear-2.webp",
  "gear-3.webp",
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
].map((p) => new URL(/\.(js|css)$/.test(p) ? p + "?v=" + VERSION : p, ROOT).href);
const SHELL_PATHS = new Set(ASSETS.map(url => new URL(url).pathname));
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
          // Keep the installed offline HTML paired with its own versioned assets.
          if (response.ok) return response;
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
  if (!SHELL_PATHS.has(u.pathname) && u.pathname.startsWith(ART_ROOT) && /\.webp$/i.test(u.pathname)) {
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
  if (SHELL_PATHS.has(u.pathname))
    event.respondWith(
      (async () => {
        const c = await caches.open(CACHE);
        // The online page can be newer than its controlling worker.
        // Never serve an older script or stylesheet for a new version.
        const hit = await c.match(req.url);
        return hit || fetch(req, { cache: "no-cache" });
      })(),
    );
});
