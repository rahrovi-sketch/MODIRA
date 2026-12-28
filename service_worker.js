/* MODIRA PWA Service Worker — fresh app files, preserved user data.
 * Only caches owned by MODIRA are managed here.
 * localStorage, IndexedDB and application records are never cleared or reset.
 */
const CACHE_PREFIX = 'modira-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}v52-dashboard-ledger-sample-refresh`;
const APP_ROOT = new URL('./', self.registration.scope);
const INDEX_URL = new URL('index.html', APP_ROOT).href;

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
        if (response.ok && response.type === 'basic') await cache.put(url, response);
      } catch (_) {
        // Keep installation available when an optional asset is temporarily offline.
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
  if (url.origin !== self.location.origin || !url.href.startsWith(APP_ROOT.href)) return;

  // On every app launch, navigation is fetched from the network while bypassing
  // the browser HTTP cache. The last good shell remains as an offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'reload' });
        if (response && response.ok && response.type === 'basic') {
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

  const isStatic = ['script', 'style', 'image', 'font'].includes(request.destination)
    || url.pathname.endsWith('/manifest.json');
  if (!isStatic) return;

  // Network-first for app code and visual assets: new deployments become visible
  // immediately instead of showing a stale cache-first copy. Cached files are
  // used only when the network is unavailable.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, { cache: 'reload' });
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      const cached = await cache.match(request);
      return cached || Response.error();
    }
  })());
});
