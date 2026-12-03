const CACHE_NAME = 'modira-pwa-cache-v1';

const LOCAL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './fonts/Vazirmatn-Regular.woff2',
  './fonts/Vazirmatn-Medium.woff2',
  './fonts/Vazirmatn-SemiBold.woff2',
  './fonts/Vazirmatn-Bold.woff2',
  './fonts/Vazirmatn-ExtraBold.woff2',
  './modira_assets/modira_logo.png',
  './modira_assets/modira_banner.png',
  './modira_assets/icons/01_dashboard_home.png',
  './modira_assets/icons/02_buildings.png',
  './modira_assets/icons/04_charge_electricity.png',
  './modira_assets/icons/05_payments_wallet.png',
  './modira_assets/icons/08_financial_reports.png',
  './modira_assets/icons/09_maintenance_tools.png',
  './modira_assets/icons/11_settings.png',
  './modira_assets/icons/12_calendar.png'
];

// نصب Service Worker و کش کردن فایل‌های محلی
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        LOCAL_ASSETS.map((url) =>
          cache.add(url).catch(() => {
            // جلوگیری از توقف نصب در صورت نبود موقت یکی از فایل‌های اختیاری
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// فعال‌سازی و حذف کش‌های قدیمی در نسخه‌های بعدی
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// پاسخ‌دهی آفلاین (Cache-First با به‌روزرسانی پس‌زمینه برای درخواست‌های هم‌دامنه)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});