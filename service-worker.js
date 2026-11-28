
'use strict';

/* =========================================
   Modira PWA - Service Worker
   ========================================= */

// با تغییر این شماره، Cache نسخه جدید ساخته می‌شود.
const CACHE_NAME = 'modira-pwa-v1';

// فایل‌های محلی موردنیاز برنامه
const APP_SHELL = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

/* =========================================
   نصب و ذخیره فایل‌های اولیه
   ========================================= */

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

/* =========================================
   فعال‌سازی و حذف Cache قدیمی
   ========================================= */

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(name =>
              name.startsWith('modira-pwa-') &&
              name !== CACHE_NAME
            )
            .map(name => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

/* =========================================
   مدیریت درخواست‌ها و حالت آفلاین
   ========================================= */

self.addEventListener('fetch', event => {

  const request = event.request;

  // فقط درخواست‌های GET مدیریت می‌شوند.
  if (request.method !== 'GET') return;

  const requestURL = new URL(request.url);
  const appScope = new URL(self.registration.scope);

  // منابع خارجی اینترنتی وارد Cache نمی‌شوند.
  if (requestURL.origin !== appScope.origin) return;

  // درخواست صفحات HTML
  if (request.mode === 'navigate') {

    event.respondWith(
      fetch(request)
        .then(response => {

          if (response && response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put('./index.html', copy);
              });
          }

          return response;
        })
        .catch(async () => {

          const cachedPage = await caches.match('./index.html');

          if (cachedPage) return cachedPage;

          return new Response(
            'برنامه مدیرا در حال حاضر آفلاین است.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        })
    );

    return;
  }

  // درخواست سایر فایل‌های محلی
  event.respondWith(
    caches.match(request)
      .then(cachedResponse => {

        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(request)
          .then(response => {

            if (
              response &&
              response.ok &&
              response.type === 'basic'
            ) {

              const copy = response.clone();

              caches.open(CACHE_NAME)
                .then(cache => {
                  cache.put(request, copy);
                });
            }

            return response;
          });
      })
  );

});
