/* Papayai, obsluha offline provozu.

   Stránka je na síti první, aby se nová verze objevila hned po nasazení.
   Když síť není, sáhne se do keše, takže appka funguje i v metru.
   Ikony a manifest jsou z keše první, ty se nemění.

   Data zvenku obsluha nekešuje vůbec, viz ZVENKU níž. */

/* Jméno keše odvozuje preview/build.py z otisku sestavené appky.
   Zdroj téhle obsluhy je preview/sw.js; kořenový sw.js je sestavený
   výstup stejně jako index.html. Ruční krok, na který se zapomíná,
   není pojistka: změna appky musí změnit i obsluhu, aby install znovu
   předkešoval aktuální stránku a activate odstranil starou keš. */
const KES = 'papayai-b13150d48646';

/* Předkešuje se appka, manifest a VŠECH PĚT ikon, které manifest
   deklaruje. Do 27. srpna 2026 tu byly jenom tři a chyběly
   /icons/favicon-32.png a /icons/icon-maskable.png. Změřeno nad živou
   appkou: hned po instalaci obsluhy měla keš 5 položek ze 7 a obě
   chybějící ikony se do ní dostaly jedině tehdy, když si je prohlížeč
   stihl vyžádat ještě online. Maskable je přitom jediná ikona, kterou
   si Android bere na plochu, takže právě ta se nesmí donášet až potom.
   Cena je 55 kB navíc v install, tedy 54 469 a 817 bajtů. */
const ZAKLAD = [
  '/',
  '/manifest.webmanifest',
  '/icons/favicon-32.png',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable.png',
];

/* Soubory, které vyrábí práce venku a appka je jen čte, jdou rovnou
   na síť. /tym.json se obnovuje každou hodinu a /seo.json týdně.
   Cache first by po prvním stažení zmrazila starou kopii. Network first
   s pádem do keše by zase offline vydával starý stav jako aktuální.
   cache: 'no-store' obchází jen HTTP keš, ne Cache Storage, kterou
   obsluhuje tenhle soubor. Výjimka na cestu je proto jediná záruka, že
   se nová verze ukáže hned a stará kopie nikde nezůstane. */
const ZVENKU = ['/tym.json', '/seo.json', '/seo-public.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(KES).then((k) => k.addAll(ZAKLAD)));
});

self.addEventListener('message', (e) => {
  if (e.data !== 'SKIP_WAITING') return;
  e.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((jmena) => Promise.all(jmena.filter((j) => (j.startsWith('papayai-') || j.startsWith('etalon-')) && j !== KES).map((j) => caches.delete(j))))
      .then(() => self.clients.claim())
  );
});

/* Do keše smí jenom odpověď, která doopravdy nese appku.

   PROČ TO VZNIKLO. Změřeno nad živou appkou: stačila JEDNA chybová
   odpověď ze serveru a obsluha jí v keši přepsala sestavenou appku,
   3 071 833 bajtů za 71. Po vypnutí sítě se pak místo appky otevřela
   ta chybová stránka, 25 znaků textu proti 15 090 při zdravé keši
   a window.Etalon.app v ní nebyl vůbec. Obsluha je na stránku síť
   první, takže se to samo nespraví: chybová stránka v keši zůstane,
   dokud server neožije A uživatel zrovna nebude online. Offline mu
   appka zmizí a nemá odkud ji vrátit.

   Podmínka je na dvě věci, ne na jednu. Status vyřadí 4xx a 5xx, typ
   'basic' odpovědi z cizího původu: sem se dostanou přesměrováním
   i přesto, že se cizí původ nahoře vyřazuje podle url.origin. */
function uloz(req, odpoved) {
  if (!odpoved || !odpoved.ok || odpoved.type !== 'basic') return odpoved;
  const kopie = odpoved.clone();
  caches.open(KES).then((k) => k.put(req, kopie));
  return odpoved;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Data zvenku jdou mimo obsluhu. Offline se požadavek nepovede a appka
  // pak poctivě ukáže, že externí snímek není dostupný.
  if (ZVENKU.indexOf(url.pathname) >= 0 || url.pathname.endsWith('/seo-public.json')) return;

  const jeStranka = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (jeStranka) {
    e.respondWith(
      fetch(req)
        .then((odpoved) => uloz(req, odpoved))
        .catch(() => caches.match(req).then((c) => c || caches.match('/')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((c) => c || fetch(req).then((odpoved) => uloz(req, odpoved)))
  );
});
