/* سرویس‌ورکر ساده: باز شدن سریع برنامه و نمایش صفحه‌ی اصلی هنگام قطع اینترنت.
   فقط فایل‌های همین سایت ذخیره می‌شوند؛ فونت‌ها، ایمیل و ... دست‌نخورده می‌مانند. */
const CACHE = 'nojavan-shokoofa-v21';
// مسیرها نسبت به محل سرویس‌ورکر (برای کار روی هر آدرسی، از جمله GitHub Pages)
const ROOT = new URL('./', self.location).pathname;
const SHELL = [ROOT, ROOT + 'manifest.webmanifest', ROOT + 'icons/icon-192.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // صفحه‌ها: اول اینترنت (تا نسخه‌ی جدید زود دیده شود)، در قطعی از حافظه
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(ROOT, copy));
          return res;
        })
        .catch(() => caches.match(ROOT))
    );
    return;
  }

  // فایل‌های ثابت: از حافظه بخوان و در پس‌زمینه تازه کن
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
