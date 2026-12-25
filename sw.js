// עבודה בלי אינטרנט. קודם מנסים את הרשת כדי לקבל עדכונים, ואם אין, את המטמון.
// בכל פרסום מעלים את המספר גם כאן וגם ב-js/update.js
const CACHE = 'pump-v23';
// האיורים בנפרד: הם לא משתנים, ולכן לא מורידים אותם מחדש בכל גרסה
const ART = 'pump-art-v1';
importScripts('js/art.js');
const FILES = ['./', 'index.html', 'css/style.css', 'css/glass.css', 'js/exercises.js', 'js/art.js', 'js/core.js', 'js/app.js', 'js/relay.js', 'js/youtube.js', 'js/screen.js', 'js/cast.js', 'js/glass.js', 'js/update.js',
  'display.html', 'display.webmanifest', 'js/display.js', 'js/sound.js', 'css/display.css',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => caches.open(ART))
    // איור שלא ירד עכשיו יישמר בפעם הראשונה שיוצג, וההתקנה לא נכשלת בגללו
    .then(c => Promise.allSettled(self.EXERCISE_ART_FILES.map(async f => (await c.match(f)) || c.add(f))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== ART).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.includes('/img/ex/')) {
    e.respondWith(caches.open(ART).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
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
