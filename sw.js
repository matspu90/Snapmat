// Fyller inn versjon og filliste under bygging, se vite.config.ts.
// Kameratesten ligger på samme opphav og har egne cacher, så bare snapmat-* ryddes.
const CACHE = 'snapmat-69a363718d';
const FILES = ["assets/anybody-Ct9LYHlc.woff2","assets/backup-D_lXFyoc.js","assets/bodoni-C96dhFNJ.woff2","assets/bricolage-CNGeSGEq.woff2","assets/browser-CmAh6Q7N.js","assets/climate-BPqwOTTl.woff2","assets/empty-Gxv9UHE7.js","assets/film-BViETilM.js","assets/fraunces-CEWtCEUB.woff2","assets/fredoka-B6PLm4DS.woff2","assets/index-BQ-uk0G4.js","assets/index-CuwJxOm8.css","assets/more-BWlKNJhM.js","assets/mosaic-CEyHVHyl.js","assets/pdf-C6Ej5_7u.js","assets/poster-Za9GPE0L.js","assets/recursive-CaEwFOR_.woff2","assets/schibsted-A39Lt6bW.woff2","assets/shantell-Dy5RNtFZ.woff2","assets/shoulders-Dr50Clk2.woff2","assets/unbounded-DltGkdxa.woff2","icon-180.png","icon-512.png","./","manifest.webmanifest"];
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
