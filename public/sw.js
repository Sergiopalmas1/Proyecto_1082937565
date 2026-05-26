// SIGBOVINO Service Worker — shell cache + offline fallback + background sync hook
const CACHE_VERSION = 'sigbovino-v1';
const PRECACHE = [
  '/',
  '/dashboard',
  '/cattle',
  '/milk',
  '/offline.html',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.addAll(PRECACHE).catch(() => {
        // No bloquear instalación si algún recurso falla
      })
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Solo GET. Las mutaciones se gestionan en cliente con IndexedDB + sync.
  if (req.method !== 'GET') return;

  // No interceptar requests cross-origin.
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API requests: network-first con fallback a caché si falla.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached ?? new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } })))
    );
    return;
  }

  // Navegaciones: network-first con fallback a /offline.html.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((c) => c ?? caches.match('/offline.html')))
    );
    return;
  }

  // Recursos estáticos: cache-first.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      });
    })
  );
});

// Background sync: re-trigger desde el cliente cuando vuelve la red.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'PING') {
    event.source?.postMessage({ type: 'PONG' });
  }
});
