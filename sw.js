// Wayfinder offline cache: versioned files are cache-first, the app shell is network-first and skips the browser cache so new deploys show up at once.
const CACHE = "wayfinder-v37";
const PINNED = /cdn\.jsdelivr\.net\/npm\/.+@\d|data\/(geo|nature|places)\.json\?v=|data\/earth\/.+\.webp\?v=/;
const SHELL = /\/(index\.html|app\.js(\?.*)?|fsrs\.js(\?.*)?|learn-data\.js(\?.*)?|spot-data\.js(\?.*)?|names-data\.js(\?.*)?|daily-data\.js(\?.*)?|manifest\.webmanifest|icon[^/]*)?$/;
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = req.url;
  if (PINNED.test(url)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }))));
  } else if (new URL(url).origin === location.origin && SHELL.test(new URL(url).pathname)) {
    e.respondWith(fetch(url, { cache: "no-cache", credentials: "same-origin" }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req)));
  }
});
