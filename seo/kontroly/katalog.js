/* SEO, katalog kontrol.

   Jediný seznam kódů, závažností a kategorií. Čtou ho kontroly (aby nález
   nesl závažnost z jednoho místa), hodnoceni.js (penalizace po kategoriích),
   overit.js (uzavřený výčet kódů ve schématu se ověřuje proti tomuhle
   seznamu, ne proti opsanému) a nasucho.js (každý kód právě jednou na
   špatném vzorku). Kdo přidá kontrolu, přidá řádek sem, jinak ji ověření
   zahodí jako neznámý kód.

   Kódy a závažnosti jsou doslova z docs/41-vlna18.md, S4; závažnost se řídí
   Priority Definitions z claude-seo (kritická blokuje indexaci, vysoká
   výrazně sráží pořadí, střední je příležitost, nízká je do zásobníku,
   info je jen na vědomí). R01 (TTFB) v seznamu schválně není: čas odezvy
   z runneru GitHubu je hodnota sítě runneru, ne webu, a drift by hlásil
   šum; zůstává jen jako informační pole extraktu (ms). */

'use strict';

const ZAVAZNOSTI = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];

/* Sedm kategorií z claude-seo seo-audit s váhami 22/23/20/10/10/10/5. */
const KATEGORIE = ['technika', 'obsah', 'stranka', 'schema', 'rychlost', 'ai', 'obrazky'];

const VAHY = {
  technika: 22, obsah: 23, stranka: 20, schema: 10, rychlost: 10, ai: 10, obrazky: 5,
};

/* Kategorie, jejichž skóre je jen náhrada za skutečné měření, a soubor to
   přiznává polem nahrada: true. Rychlost bez Lighthouse a CWV se odhaduje
   z počtu blokujících skriptů a velikosti HTML; obsah bez modelu jen ze
   struktury nadpisů; AI bez modelu jen z robots.txt a llms.txt. Technika,
   stránka, schéma a obrázky se měří doopravdy. */
const NAHRADA = { obsah: true, rychlost: true, ai: true };

/* Kód: [závažnost, kategorie, věta nálezu, věta opravy]. Věty jsou pevné,
   z cizí stránky se do nich nedostane ani slovo, jen čísla; to je zámek
   proti tomu, aby cizí text došel na veřejnou adresu. Délky hlídá
   overit.js (text 160, oprava 200), tady se to drží kratší schválně. */
const KONTROLY = {
  T01: ['kriticka', 'technika', 'domov nevrací 200', 'oprav server, ať domov odpoví 200'],
  T02: ['kriticka', 'technika', 'http nepřesměruje na https', 'nastav přesměrování 301 z http na https'],
  T03: ['kriticka', 'technika', 'robots.txt zakazuje celý web', 'odstraň Disallow: / pro * nebo Googlebot'],
  T04: ['kriticka', 'technika', 'domov nese noindex', 'odstraň noindex z domova'],
  T05: ['kriticka', 'technika', 'canonical míří na cizí host nebo do smyčky', 'nastav canonical na vlastní adresu stránky'],
  T06: ['kriticka', 'technika', 'přesměrování nad 2 skoky nebo smyčka', 'přesměruj rovnou na cílovou adresu'],
  T07: ['stredni', 'technika', 'přesměrování o 2 skocích', 'zkrať řetěz na jeden skok'],
  S01: ['vysoka', 'stranka', 'title chybí', 'doplň title 50 až 60 znaků'],
  S02: ['vysoka', 'stranka', 'title je stejný jako na jiné stránce', 'dej každé stránce vlastní title'],
  S03: ['vysoka', 'stranka', 'meta description chybí', 'doplň meta description 120 až 160 znaků'],
  S04: ['vysoka', 'stranka', 'meta description je stejná jako na jiné stránce', 'dej každé stránce vlastní popis'],
  S05: ['vysoka', 'stranka', 'H1 chybí', 'doplň jeden H1'],
  S06: ['vysoka', 'stranka', 'víc než jeden H1', 'nech jeden H1, ostatní sniž na H2'],
  S07: ['stredni', 'stranka', 'title je delší než 60 znaků', 'zkrať title na 50 až 60 znaků'],
  S08: ['stredni', 'stranka', 'meta description je delší než 160 znaků', 'zkrať popis na 120 až 160 znaků'],
  S09: ['stredni', 'obsah', 'přeskočená úroveň nadpisu', 'řaď nadpisy bez vynechané úrovně'],
  S10: ['stredni', 'stranka', 'og značky chybí', 'doplň og:title, og:description a og:image'],
  S11: ['stredni', 'stranka', 'atribut lang na html chybí', 'doplň lang na značku html'],
  S12: ['nizka', 'stranka', 'title je kratší než 30 znaků', 'prodluž title na 50 až 60 znaků'],
  S13: ['nizka', 'stranka', 'meta description je kratší než 120 znaků', 'prodluž popis na 120 až 160 znaků'],
  M01: ['vysoka', 'technika', 'meta viewport chybí', 'doplň meta viewport width=device-width'],
  M02: ['info', 'technika', 'viewport zakazuje zvětšení', 'odstraň user-scalable=no a maximum-scale'],
  X01: ['vysoka', 'schema', 'JSON-LD není platný JSON', 'oprav JSON-LD, ať se dá přečíst'],
  X02: ['vysoka', 'schema', 'JSON-LD bez @context', 'doplň @context schema.org'],
  X03: ['vysoka', 'schema', 'JSON-LD nese zastaralý typ', 'odstraň HowTo a spol., Google je nečte'],
  X04: ['stredni', 'schema', 'stránka nemá JSON-LD', 'doplň JSON-LD Organization nebo WebPage'],
  X05: ['info', 'schema', 'JSON-LD nese FAQPage', 'FAQPage už nedává bohatý výsledek, zvaž QAPage'],
  I01: ['vysoka', 'technika', 'interní odkaz vede na chybu', 'oprav nebo odstraň odkaz'],
  L01: ['vysoka', 'technika', 'hreflang bez odkazu na sebe', 'doplň hreflang na vlastní adresu'],
  C01: ['vysoka', 'rychlost', 'HTML je větší než 2 MB', 'zmenši HTML, přesuň data mimo stránku'],
  P02: ['vysoka', 'technika', 'smíšený obsah, http zdroj na https', 'načítej skripty a obrázky přes https'],
  G01: ['vysoka', 'technika', 'sitemapa chybí', 'vystav sitemap.xml a uveď ji v robots.txt'],
  G02: ['vysoka', 'technika', 'sitemapa nese adresu s chybou', 'odstraň adresy 4xx a 5xx ze sitemapy'],
  G03: ['stredni', 'technika', 'sitemapa nese přesměrovanou adresu', 'uveď v sitemapě cílovou adresu'],
  G04: ['nizka', 'technika', 'sitemapa není v robots.txt', 'přidej řádek Sitemap do robots.txt'],
  G05: ['info', 'technika', 'sitemapa nese priority nebo changefreq', 'značky se ignorují, dají se odstranit'],
  O01: ['stredni', 'obrazky', 'obrázek bez alt', 'doplň alt 10 až 125 znaků'],
  O02: ['stredni', 'obrazky', 'obrázek bez rozměrů', 'doplň width a height proti skoku rozvržení'],
  O03: ['stredni', 'obrazky', 'obrázek bez loading=lazy', 'doplň loading=lazy mimo první obrázek'],
  O04: ['nizka', 'obrazky', 'alt mimo 10 až 125 znaků', 'uprav délku alt na 10 až 125 znaků'],
  O05: ['nizka', 'obrazky', 'obrázek bez srcset', 'doplň srcset s více velikostmi'],
  R02: ['stredni', 'rychlost', 'tři a víc blokujících skriptů v head', 'přidej defer nebo async'],
  H01: ['nizka', 'technika', 'hlavička Strict-Transport-Security chybí', 'nastav HSTS na serveru'],
  H02: ['nizka', 'technika', 'hlavička X-Content-Type-Options chybí', 'nastav X-Content-Type-Options nosniff'],
  H03: ['nizka', 'technika', 'hlavička X-Frame-Options chybí', 'nastav X-Frame-Options nebo CSP frame-ancestors'],
  H04: ['nizka', 'technika', 'hlavička Referrer-Policy chybí', 'nastav Referrer-Policy'],
  U01: ['stredni', 'technika', 'adresa je delší než 100 znaků nebo nese velká písmena', 'zkrať adresu a piš ji malými písmeny'],
  A01: ['info', 'ai', 'robots.txt blokuje roboty AI', 'jen na vědomí, seznam robotů je v textu'],
  A02: ['info', 'ai', 'llms.txt chybí', 'zvaž llms.txt, je to nepovinné'],
};

const KODY = Object.keys(KONTROLY);

/** Nález ze katalogu. Text a oprava jsou pevné věty, k textu se smí připojit
    jen krátký dovětek z čísel (počet, délka), nikdy slovo ze stránky. */
function nalez(kod, cesta, dovetek) {
  const k = KONTROLY[kod];
  if (!k) throw new Error('neznámý kód kontroly ' + kod);
  return {
    kod,
    zavaznost: k[0],
    kategorie: k[1],
    cesta: cesta || '/',
    text: k[2] + (dovetek ? ' (' + dovetek + ')' : ''),
    oprava: k[3],
  };
}

module.exports = { ZAVAZNOSTI, KATEGORIE, VAHY, NAHRADA, KONTROLY, KODY, nalez };
