/* Etalon, obsluha offline provozu.

   Stránka je na síti první, aby se nová verze objevila hned po nasazení.
   Když síť není, sáhne se do keše, takže appka funguje i v metru.
   Ikony a manifest jsou z keše první, ty se nemění.

   Data zvenku obsluha nekešuje vůbec, viz ZVENKU níž. */

/* Verze se zvedá při každé změně téhle obsluhy. Aktivace maže všechny
   keše, které se nejmenují jako KES, takže právě tím se z telefonu, kde
   už appka běží, odinstaluje zamrazený /nalezy.json po verzi v1
   a zamrazený /tym.json po verzi v2.
   Bez zvednutí verze by stará obsluha běžela dál i se svým starým
   seznamem ZVENKU, ta níž doplněná cesta by se do ní nikdy nedostala
   a oprava by se projevila jen na zařízeních, která appku ještě
   neviděla. Právě proto se verze zvedá spolu se seznamem, ne zvlášť.

   Verze v4 seznam nemění: zvedla se s přibalením písma Space Grotesk
   do index.html, aby se předkešovaná stránka '/' v ZAKLAD na zařízeních
   obnovila hned při instalaci nové obsluhy, ne až první online
   návštěvou. */
/* Jméno keše sem píše preview/build.py z otisku sestavené appky, viz
   orazitkuj_obsluhu(). Ručně se nemění a smí tu být PRÁVĚ JEDNOU:
   přepis běží přes re.sub(count=1), takže druhá deklarace by si držela
   starý otisk a stará keš by se v activate nikdy nesmazala. */
const KES = 'etalon-7df17f60842c';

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

/* Soubory, které vyrábí práce venku a appka je jenom čte, každý jedním
   směrem dovnitř: /nalezy.json od Lovce (docs/09-agent.md) a /tym.json
   ze sběru na GitHubu (docs/15-rozdelovnik-reporty-github.md).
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
   souboru vidět hned a stará kopie nikde nezbyde.

   U /tym.json platí totéž, a ještě ostřeji, protože sběr venku běží
   každou hodinu. Zamrazená kopie nejdřív tiše ukazuje staré počty, což
   je lež o cizí práci (změřeno: appka hlásila 5 commitů, venku jich
   bylo 42), a po sedmi dnech ji kontrola stáří v app.js zahodí, takže
   GitHubová část na tom zařízení zmizí nadobro a už se nemá odkud
   vrátit. Chybějící cesta v tomhle seznamu je proto vada, ne detail.

   U /seo.json (vlna 18, docs/42-seo.md) je to táž vada s týdenní
   kadencí: zamrazená kopie by u klienta ukazovala skóre z minulého
   běhu a po čtrnácti dnech ji kontrola stáří v app.js (SEO_STARI)
   označí za starou, po šedesáti zahodí, takže by karta SEO na tom
   zařízení zmizela, i když venku běh každé pondělí doběhl. Cesta se
   sem dopisuje rukou, build.py mění jen řádek KES (orazitkuj_obsluhu). */
const ZVENKU = ['/nalezy.json', '/tym.json', '/seo.json'];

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

  // Data zvenku jdou mimo obsluhu. Offline se požadavek nepovede a to je
  // v pořádku: appka se pak chová, jako by nálezy nebyly.
  if (ZVENKU.indexOf(url.pathname) >= 0) return;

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
