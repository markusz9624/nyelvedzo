// Net nélküli működés. A __BUILD__ helyére a közzététel az aktuális változatot írja.
const NAME = 'nyelvedzo-__BUILD__';
const FILES = ['./', 'style.css', 'app.js', 'core.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const DATA = 'nyelvedzo-szavak';

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  try { const r = await fetch('api/content', { cache: 'reload' }); if (r.ok) await (await caches.open(DATA)).put(new URL('api/content', self.registration.scope).href, r); } catch { /* később is letölthető */ }
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nyelvedzo-') && k !== NAME && k !== DATA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/api/content')) return e.respondWith(words(e, url));
  if (url.pathname.includes('/api/')) return;
  e.respondWith((async () => (await (await caches.open(NAME)).match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request))());
});
// Szavak: a friss az első, de ha 4 másodpercig nem jön meg, a mentett indul.
async function words(e, url) {
  const c = await caches.open(DATA), key = url.origin + url.pathname, saved = await c.match(key);
  const net = fetch(e.request).then(async (r) => { if (r.ok) await c.put(key, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  if (!saved) return net;
  const late = new Promise((ok) => setTimeout(() => ok(saved.clone()), 4000));
  return Promise.race([net.then((r) => (r.ok ? r : saved.clone()), () => saved.clone()), late]);
}
