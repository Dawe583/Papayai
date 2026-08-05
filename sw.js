/* Etalon, obsluha offline provozu.

   Stránka je na síti první, aby se nová verze objevila hned po nasazení.
   Když síť není, sáhne se do keše, takže appka funguje i v metru.
   Ikony a manifest jsou z keše první, ty se nemění. */

const KES = 'etalon-v1';
const ZAKLAD = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(KES).then((k) => k.addAll(ZAKLAD)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((jmena) => Promise.all(jmena.filter((j) => j !== KES).map((j) => caches.delete(j))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  const jeStranka = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (jeStranka) {
    e.respondWith(
      fetch(req)
        .then((odpoved) => {
          const kopie = odpoved.clone();
          caches.open(KES).then((k) => k.put(req, kopie));
          return odpoved;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('/')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((c) => c || fetch(req).then((odpoved) => {
      const kopie = odpoved.clone();
      caches.open(KES).then((k) => k.put(req, kopie));
      return odpoved;
    }))
  );
});
