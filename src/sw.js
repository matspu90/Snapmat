// Fyller inn versjon og filliste under bygging, se vite.config.ts.
// Kameratesten ligger på samme opphav og har egne cacher, så bare snapmat-* ryddes.
const CACHE = 'snapmat-__VERSION__';
const FILES = ['__FILES__'];
const SCOPE = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('snapmat-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'oppdater') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(SCOPE) || u.pathname.startsWith(`${SCOPE}kameratest`)) return;
  const home = e.request.mode === 'navigate' && (u.pathname === SCOPE || u.pathname === `${SCOPE}index.html`);
  e.respondWith((async () => (await (await caches.open(CACHE)).match(home ? SCOPE : e.request, { ignoreSearch: home, ignoreVary: true })) ?? fetch(e.request))());
});
