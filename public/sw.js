/* Kuan-Hsien Wu Studio & Portfolio — Offline-First Service Worker (Track F)
 * - Network-first for HTML & dynamic /api/* routes (never breaks fresh builds or live Studio editing)
 * - Cache-first for immutable /_astro/* hashed bundles, /pagefind/* offline search, icons & static images
 */

const CACHE_NAME = 'khw-studio-v6';
const CORE_PRECACHE = ['/', '/notes/', '/work/', '/resume/', '/manifest.webmanifest', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // Always live network for APIs & auth

  if (url.pathname === '/studio' || url.pathname.startsWith('/studio/')) return;

  // Cache-first for immutable hashed build assets & Pagefind chunks
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/pagefind/') || url.pathname === '/favicon.svg') {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req)
            .then((res) => {
              if (res && res.status === 200) {
                const copy = res.clone();
                caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
              }
              return res;
            })
            .catch(() => cached)
      )
    );
    return;
  }

  // Network-first with offline cache fallback for HTML pages & media
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && (req.mode === 'navigate' || url.pathname.startsWith('/images/'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('/')))
  );
});
