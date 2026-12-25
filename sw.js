// Keeps a copy of the app itself on the device so it opens with no internet.
// (The models are stored separately by web-llm, in the "webllm/*" caches.)
//
// App files are network-first: a new upload to GitHub shows up on the next online launch.
// The library and fonts are cache-first: they never change under the same file name.
const CACHE = "ai-test-app-v1";
const LIB = "vendor/web-llm-0.2.89.js";
const FONTS = ["plex-arabic-400", "plex-arabic-500", "plex-arabic-600", "plex-latin-400", "plex-latin-500", "plex-latin-600",
  "kufi-arabic-500", "kufi-latin-500"].map(n => "vendor/fonts/" + n + ".woff2");
const SHELL = ["./", "index.html", "rag.js", "worker.js", LIB, ...FONTS];
const NET_TIMEOUT = 4000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    // the origin is shared with other GitHub Pages projects: only touch our own caches
    for (const k of await caches.keys())
      if (k.startsWith("ai-test-app-") && k !== CACHE) await caches.delete(k);
    const c = await caches.open(CACHE);
    for (const r of await c.keys())
      if (r.url.includes("/vendor/") && ![LIB, ...FONTS].some(f => r.url.endsWith(f))) await c.delete(r);
    await self.clients.claim();
  })());
});

async function cacheFirst(req){
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

async function networkFirst(req){
  const c = await caches.open(CACHE);
  const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; });
  net.catch(() => {});
  const slow = new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), NET_TIMEOUT));
  try { return await Promise.race([net, slow]); }
  catch (e) { return (await c.match(req, { ignoreSearch: true })) || net; }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.includes("/vendor/")) {
    e.respondWith(cacheFirst(req));
  } else if (url.origin === location.origin) {
    e.respondWith(networkFirst(req));
  }
  // everything else (model downloads) goes straight to the network
});
