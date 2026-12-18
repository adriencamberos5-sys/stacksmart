// Offline support for the aisle. Pages and deals.json: network first, cache fallback.
// Built JS/CSS/icons (fingerprinted, never change): cache first.
const CACHE = "stacksmart-v2";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/deals.json", "/manifest.webmanifest"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  const immutable = url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|woff2?)$/.test(url.pathname);
  if (immutable) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetchAndCache(e.request)));
    return;
  }
  e.respondWith(
    fetchAndCache(e.request).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || (e.request.mode === "navigate" ? caches.match("/") : Response.error())),
    ),
  );
});

async function fetchAndCache(req) {
  const res = await fetch(req);
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}
