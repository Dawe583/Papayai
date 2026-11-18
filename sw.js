/* Etalon, obsluha offline provozu.

   Stránka je na síti první, aby se nová verze objevila hned po nasazení.
   Když síť není, sáhne se do keše, takže appka funguje i v metru.
   Ikony a manifest jsou z keše první, ty se nemění.

   Data zvenku obsluha nekešuje vůbec, viz ZVENKU níž. */

/* Jméno keše odvozuje preview/build.py z otisku sestavené appky.
   Zdroj téhle obsluhy je preview/sw.js; kořenový sw.js je sestavený
   výstup stejně jako index.html. Ruční krok, na který se zapomíná,
   není pojistka: změna appky musí změnit i obsluhu, aby install znovu
   předkešoval aktuální stránku a activate odstranil starou keš. */
const KES = 'etalon-7bc88caa7324';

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

/* N3: 2,5 s je hranice, kterou telefon ještě považuje za načítání
   a ne za zamrznutou appku. Po vypršení se vydá keš, pozdější úspěšný
   fetch se ale stejně zapíše, takže čerstvost se neztratí. */
const CAS_SITE = 2500;

self.addEventListener('install', (e) => {
  /* N2: addAll byl all or nothing. Jedna 404 u ikony nebo nestabilní síť
     v okamžiku install zrušila celou registraci, takže offline nebylo nic.
     Každou položku zkusíme zvlášť, aby '/' a manifest prošly i bez okrajové
     ikony. Chybu ikony ignorujeme, prohlížeč ji dožene při dalším online. */
  e.waitUntil(
    caches.open(KES)
      .then((k) => Promise.all(ZAKLAD.map((p) => k.add(p).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((jmena) => Promise.all(jmena.filter((j) => j.startsWith('etalon-') && j !== KES).map((j) => caches.delete(j))))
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
function uloz(req, odpoved, e) {
  if (!odpoved || !odpoved.ok || odpoved.type !== 'basic') return odpoved;
  const kopie = odpoved.clone();
  /* N1: zápis je samostatný promise. Bez waitUntil jej mobilní prohlížeč
     ukončí dřív, než put doběhne, a čerstvá stránka se do keše nedostane.
     Odpověď vracíme hned, selhání zápisu nesmí zdržet vykreslení. */
  const zapis = caches.open(KES).then((k) => k.put(req, kopie));
  e.waitUntil(zapis.catch(() => {}));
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
    let casovac;
    const limit = new Promise((_, odmit) => {
      casovac = setTimeout(() => odmit(new Error('cas site vyprsel')), CAS_SITE);
    });
    const online = fetch(req).then((odpoved) => uloz(req, odpoved, e));
    /* N1: waitUntil přihlásíme hned, ne až po vypršení. Drží obsluhu
       při životě, aby se pozdější fetch stihl zapsat i tehdy, kdy už
       respondWith vrátil keš kvůli timeoutu. */
    e.waitUntil(online.catch(() => {}));
    /* N3: Promise.race. Pomalá síť nesmí blokovat první vykreslení,
       když je v keši čerstvá kopie stránky. */
    e.respondWith(
      Promise.race([online, limit])
        .catch(() => caches.match(req).then((c) => c || caches.match('/')))
        .finally(() => clearTimeout(casovac))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((c) => c || fetch(req).then((odpoved) => uloz(req, odpoved, e)))
  );
});
