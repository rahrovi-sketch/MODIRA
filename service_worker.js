/* MODIRA PWA Service Worker
 * Scoped to the GitHub Pages /MODIRA/ application.
 * Does not modify application data or delete caches owned by other apps.
 */
const CACHE_PREFIX = 'modira-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}v50-safe-auto-update`;
const APP_ROOT = new URL('./', self.registration.scope);
const INDEX_URL = new URL('index.html', APP_ROOT).href;

// Only guaranteed core files are precached. Other same-origin static assets
// are cached on first successful request, avoiding installation failures
// caused by stale or optional asset paths.
const CORE_ASSETS = [
  APP_ROOT.href,
  INDEX_URL,
  new URL('manifest.json', APP_ROOT).href,
  new URL('icon-192.png', APP_ROOT).href,
  new URL('icon-512.png', APP_ROOT).href
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(CORE_ASSETS.map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok && response.type === 'basic') {
          await cache.put(url, response);
        }
      } catch (_) {
        // Optional/offline-unavailable core files must not block installation.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
    // Notify open app tabs that a new application worker is active.
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage({ type: 'MODIRA_SW_VERSION', version: CACHE_NAME });
    }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'MODIRA_GET_VERSION' && event.source) {
    event.source.postMessage({ type: 'MODIRA_SW_VERSION', version: CACHE_NAME });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(APP_ROOT.href)) return;

  // Always prefer the current published application shell; use the cached
  // index only when the network is unavailable.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(INDEX_URL, response.clone());
        }
        return response;
      } catch (_) {
        const cached = await caches.match(INDEX_URL);
        return cached || Response.error();
      }
    })());
    return;
  }

  // Cache only static resources and the web app manifest. Do not cache
  // arbitrary GET requests, which could contain dynamic application data.
  const isStatic = ['script', 'style', 'image', 'font'].includes(request.destination)
    || url.pathname.endsWith('/manifest.json');
  if (!isStatic) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    const refresh = fetch(request).then(async (response) => {
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    });

    if (cached) {
      event.waitUntil(refresh.catch(() => undefined));
      return cached;
    }

    try {
      return await refresh;
    } catch (_) {
      return Response.error();
    }
  })());
});
