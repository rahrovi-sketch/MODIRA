/* MODIRA PWA Service Worker — update app cache, preserve all user records. */
const CACHE_PREFIX = 'modira-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}contractor-workflow-redesign-20261230-v3`;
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
      } catch (_) { /* Optional/offline asset: installation can still proceed. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Remove only obsolete MODIRA CacheStorage entries; never touch localStorage or IndexedDB.
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) client.postMessage({ type: 'MODIRA_SW_VERSION', version: CACHE_NAME });
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'MODIRA_ACTIVATE_UPDATE') self.skipWaiting();
  if (event.data?.type === 'MODIRA_GET_VERSION' && event.source) {
    event.source.postMessage({ type: 'MODIRA_SW_VERSION', version: CACHE_NAME });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(APP_ROOT.href)) return;

  if (request.mode === 'navigate' || url.pathname === INDEX_URL.replace(self.location.origin, '')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'reload' });
        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(INDEX_URL, response.clone());
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(INDEX_URL)) || Response.error();
      }
    })());
    return;
  }

  const isAppAsset = ['script', 'style', 'image', 'font'].includes(request.destination)
    || url.pathname.endsWith('/manifest.json');
  if (!isAppAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, { cache: 'reload' });
      if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
      return response;
    } catch (_) { return (await cache.match(request)) || Response.error(); }
  })());
});
