
/* =========================================================
   MODIRA PWA - Service Worker
   ========================================================= */

const CACHE_PREFIX = 'modira-pwa-';
const CACHE_VERSION = 'v1';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

/*
  فایل‌های ضروری برنامه که باید در اولین اجرای آنلاین
  در Cache ذخیره شوند.
*/
const CORE_ASSETS = [
  './',
  './manifest.json',
  './modira-modern.css?v=3'
];

/*
  آیکون‌ها به‌صورت اختیاری Cache می‌شوند؛
  نبودن آن‌ها نباید مانع نصب Service Worker شود.
*/
const OPTIONAL_ASSETS = [
  './icon-192.png',
  './icon-512.png'
];


/* =========================================================
   INSTALL
   ========================================================= */

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // فایل‌های اصلی باید با موفقیت Cache شوند.
      await cache.addAll(CORE_ASSETS);

      // آیکون‌ها اختیاری هستند.
      await Promise.allSettled(
        OPTIONAL_ASSETS.map(asset => cache.add(asset))
      );

      // فعال‌سازی نسخه جدید بدون انتظار برای بسته شدن تب‌ها
      await self.skipWaiting();
    })()
  );
});


/* =========================================================
   ACTIVATE
   حذف Cache نسخه‌های قدیمی مدیرا
   ========================================================= */

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(cacheName => {
          if (
            cacheName.startsWith(CACHE_PREFIX) &&
            cacheName !== CACHE_NAME
          ) {
            return caches.delete(cacheName);
          }
        })
      );

      await self.clients.claim();
    })()
  );
});


/* =========================================================
   FETCH
   ========================================================= */

self.addEventListener('fetch', event => {
  const request = event.request;

  // فقط درخواست‌های GET پردازش شوند.
  if (request.method !== 'GET') return;

  const requestURL = new URL(request.url);

  // فایل‌های خارجی اینترنتی Cache نمی‌شوند.
  if (requestURL.origin !== self.location.origin) return;

  /*
    درخواست صفحات:
    ابتدا شبکه و در صورت آفلاین بودن Cache.
  */
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);

          if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(CACHE_NAME);

            await cache.put('./', networkResponse.clone());
          }

          return networkResponse;

        } catch (error) {
          const cachedPage = await caches.match('./');

          if (cachedPage) return cachedPage;

          const cachedIndex = await caches.match('./index.html');

          if (cachedIndex) return cachedIndex;

          return new Response(
            'برای اولین بار برنامه باید با اتصال اینترنت باز شود.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  /*
    سایر فایل‌های محلی:
    ابتدا Cache و سپس شبکه.
  */
  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request, {
        ignoreSearch: true
      });

      if (cachedResponse) return cachedResponse;

      try {
        const networkResponse = await fetch(request);

        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(request, networkResponse.clone());
        }

        return networkResponse;

      } catch (error) {
        return new Response('', {
          status: 503,
          statusText: 'Offline'
        });
      }
    })()
  );
});
