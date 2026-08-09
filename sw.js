/* Etalon, obsluha offline provozu.

   Stránka je na síti první, aby se nová verze objevila hned po nasazení.
   Když síť není, sáhne se do keše, takže appka funguje i v metru.
   Ikony a manifest jsou z keše první, ty se nemění.

   Data zvenku obsluha nekešuje vůbec, viz ZVENKU níž. */

/* Verze se zvedá při každé změně téhle obsluhy. Aktivace maže všechny
   keše, které se nejmenují jako KES, takže právě tím se z telefonu, kde
   už appka běží, odinstaluje i zamrazený /nalezy.json po verzi v1.
   Bez zvednutí verze by stará obsluha běžela dál a oprava níž by se
   projevila jen na zařízeních, která appku ještě neviděla. */
const KES = 'etalon-v2';

const ZAKLAD = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

/* Soubory, které vyrábí Lovec venku (docs/09-agent.md) a appka je jen čte.
   Obsluha se jich nedotkne a nechá je jít rovnou na síť.

   Proč zrovna výjimka na cestu, a ne zbylé dvě možnosti: cache first bez
   revalidace je správná strategie u věcí, které se nemění, a nejhorší
   možná u věci, která se mění každý týden. /nalezy.json by se po prvním
   stažení zamrazil navždy a tvářilo by se to, že to funguje.

   - Network first s pádem do keše by offline vrátil týden staré nálezy.
     Jenže appka má být offline bez nálezů, ne se starými, a seznam firem,
     které sleduju, by zůstal ležet v keši telefonu. Nálezy jsou navíc
     věc, bez které appka funguje celá, takže si místo v keši nezaslouží.
   - cache: 'no-store' se nastavuje v appce a obchází jen HTTP keš.
     Cache Storage je něco jiného a tenhle handler by pod ním dál
     servíroval zamrazenou kopii, takže by to opravu jen předstíralo.
     (V appce je stejně, ale jako druhý zámek, ne jako ten hlavní.)

   Zbývá výjimka na cestu. Je to jediná z těch tří, po které je nová verze
   souboru vidět hned a stará kopie nikde nezbyde. */
const ZVENKU = ['/nalezy.json'];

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
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Data zvenku jdou mimo obsluhu. Offline se požadavek nepovede a to je
  // v pořádku: appka se pak chová, jako by nálezy nebyly.
  if (ZVENKU.indexOf(url.pathname) >= 0) return;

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
