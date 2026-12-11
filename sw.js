// עבודה בלי אינטרנט. קודם מנסים את הרשת כדי לקבל עדכונים, ואם אין, את המטמון.
const CACHE = 'pump-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'css/glass.css', 'js/exercises.js', 'js/figures.js', 'js/core.js', 'js/app.js', 'js/screen.js', 'js/glass.js',
  'display.html', 'js/display.js', 'css/display.css',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: תמיד בודקים מול השרת, אחרת הדפדפן מגיש עותק ישן עד 10 דקות אחרי עדכון
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
