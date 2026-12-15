// Offline support: the newest copy is fetched when online; the saved copy is used when offline.
const CACHE = 'airsense-v3';
const KEEP = /fonts\.g|cdn\.jsdelivr\.net|unpkg\.com/;
const DATA = /airsense-india@([0-9a-f]{40})\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

async function save(req, res) {
  const cache = await caches.open(CACHE);
  await cache.put(req, res);
  const ref = (req.url.match(DATA) || [])[1];
  if (!ref || !req.url.endsWith('recent.bin')) return;
  // a newer day's data has arrived: drop the older days
  for (const k of await cache.keys()) {
    const old = (k.url.match(DATA) || [])[1];
    if (old && old !== ref) await cache.delete(k);
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const keep = new URL(req.url).origin === location.origin || KEEP.test(req.url);
  if (!keep) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) e.waitUntil(save(req, res.clone()).catch(() => {}));
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true, ignoreVary: true })) || Response.error()));
});
