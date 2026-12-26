const CACHE_NAME = 'modira-pwa-cache-v32-charge-collection-chart-cssfix';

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
  './modira_assets/icons/12_calendar.png',
  './modira_assets/icons3d/01_dashboard.png',
  './modira_assets/icons3d/02_buildings.png',
  './modira_assets/icons3d/03_building_charge.png',
  './modira_assets/icons3d/04_payments_wallet.png',
  './modira_assets/icons3d/05_expenses_invoices.png',
  './modira_assets/icons3d/06_reports.png',
  './modira_assets/icons3d/07_smart_assistant.png',
  './modira_assets/icons3d/08_settings_support.png',
  './modira_assets/icons3d/09_logout.png',
  './modira_assets/icons3d/10_building_management.png',
  './modira_assets/icons3d/11_unit_management.png',
  './modira_assets/icons3d/12_residents.png',
  './modira_assets/icons3d/13_contractors_vendors.png',
  './modira_assets/icons3d/14_bank_accounts.png',
  './modira_assets/icons3d/15_expense_groups.png',
  './modira_assets/icons3d/16_issue_charge.png',
  './modira_assets/icons3d/17_auto_charge_calendar.png',
  './modira_assets/icons3d/18_charge_history.png',
  './modira_assets/icons3d/19_payment_received.png',
  './modira_assets/icons3d/20_payment_made.png',
  './modira_assets/icons3d/21_account_transfer.png',
  './modira_assets/icons3d/22_resident_transfer.png',
  './modira_assets/icons3d/23_expense_invoice_entry.png',
  './modira_assets/icons3d/24_daily_logbook.png',
  './modira_assets/icons3d/25_unit_financial_report.png',
  './modira_assets/icons3d/26_contractor_report.png',
  './modira_assets/icons3d/27_bank_fund_report.png',
  './modira_assets/icons3d/28_expense_report.png',
  './modira_assets/icons3d/29_income_report.png',
  './modira_assets/icons3d/30_charge_collection_report.png',
  './modira_assets/icons3d/31_office_documents.png',
  './modira_assets/icons3d/32_expense_distribution.png',
  './modira_assets/icons3d/33_revenue_trend.png',
  './modira_assets/icons3d/34_notifications.png',
  './modira_assets/icons3d/35_maintenance_requests.png',
  './modira_assets/icons3d/36_announcements.png',
  './modira_assets/icons3d/37_documents_attachments.png',
  './modira_assets/icons3d/38_rules_regulations.png',
  './modira_assets/icons3d/39_general_settings.png',
  './modira_assets/icons3d/40_data_backup.png',
  './modira_assets/icons3d/41_sample_database.png',
  './modira_assets/icons3d/Contact_Sheet.png'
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