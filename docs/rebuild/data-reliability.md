# Spolehlivost dat a webove regrese

Rozsah z 15. zari 2026 navazuje na pet pozadovanych balicku.

1. **Pravdivy vstup a nacitani.** `preview/spolehlivost.js` rozlisuje
   neprihlaseny ucet, prvni nacitani, nedostupna data, prazdnou databazi
   a posledni uspesne nactena data pri vypadku. Provozni obsah se pred
   prvnim uplnym stazenim nezobrazuje. Animace startu o dostupnosti dat
   nerozhoduje. Retry je dostupne z chyboveho stavu; prihlaseni a nastaveni
   zustavaji pristupne. Mistni soubor je oznaceny jako nahled bez dat serveru.
2. **Viditelne ukladani a ochrana odchodu.** Stav je dostupny napric appkou.
   U neodeslane fronty, kolize nebo rozepsaneho formulare varuje prohlizec
   pred zavrenim a reloadem. Navigace z rozpracovaneho formulare vyzaduje
   rozhodnuti o zahozeni. Odhlaseni se zmenami zustava zablokovane do jejich
   ulozeni nebo vyreseni kolize. Pri skryti karty se aplikace pokusi odeslat
   frontu. Provozni data ani fronta se nezapisuji na disk.
3. **Opakovatelne kontroly na PR.** `.github/workflows/web.yml` spousti
   `npm ci`, instalaci odpovidajiciho Chromium a `npm test` na PR i main.
   Playwright ma pevnou verzi a lockfile. `preview/web-regression.js`
   spousti brany postupne, zachovava jejich navratove kody a uklada logy
   do `test-results/`. Artefakt zustava 14 dni i pri selhani. Testy rozlozeni
   pouzivaji spolecny pocatecni cas, aby pulnoc nemenila obsah mezi sirkami.
4. **Kolize Jobs.** Posledni nactena hodnota `zmeneno` podminuje PATCH
   upravy i smazani. Nula vracenych radku zastavi zapis a zachova lokalni
   podobu ve fronte. Novy zaznam pouziva INSERT bez upsertu. Uzivatel muze
   prevzit serverovou verzi nebo po potvrzeni odeslat vlastni podobu proti
   prave nactene revizi. Dalsi soubezna zmena se zachyti znovu. Serverem
   smazana zakazka se nevzkrisi. Stejna ochrana plati pro rucni hromadne
   odeslani. Ostatni kolekce nadale pouzivaji posledni zapis celeho radku.
5. **GSC podle klienta a webu.** SEO studio vyzaduje vyber konkretniho
   klienta s webem. JSONB `seoData.gscWeby` oddeluje data podle dvojice
   id klienta a normalizovaneho webu. Dates a Queries zustavaji oddelene
   uvnitr kazdeho webu. Cil se zachyti pred asynchronnim ctenim souboru.
   Drivejsi globalni importy jsou samostatna polozka pouze pro cteni;
   neprirazuji se odhadem. Zmena nebo odebrani webu nesmaze stary import,
   ten zustane citelny jako archivovany web. Rucni SEO registry a externi
   audity touto zmenou nemenime.

## Overovani

Lokalne ze slozky repozitare:

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

`test-results/environment.json` zaznamena verze a pocatecni cas.
Opakovani konkretniho dne umoznuje promenna `PAPAYAI_TEST_TIME` s ISO casem.
Cilene overeni datove vrstvy je `node preview/sklad-nasucho.js`.
Cilene overeni skutecneho UI a izolovane site je
`node preview/spolehlivost-nasucho.js` po sestaveni.

Na zivem projektu byly jen ctenim overeny sloupce `id`, `smazano`,
`zmeneno` s presnosti 6, trigger `dotkni_zakazky`, funkce `dotkni_se`
a zapnute RLS s politikou `je_nas()`. Schema se nemeni. Izolovane testy
nejsou dukazem provedeneho prihlaseneho zapisu do produkce.

Nativni varovani pri zavreni muze prohlizec vynechat pri ukonceni procesu
nebo aplikace operacnim systemem. Viditelna fronta proto stale rika,
ze neodeslane zmeny vyzaduji otevrenou kartu a funkcni spojeni.
