/* Průchod živou appkou. Otevře index.html, projde všechny pohledy,
   na každém počká, změří přetečení a uloží snímek. Cokoli, co spadne
   do konzole, je chyba a skript to vypíše.

   Průchody jsou tři a každý se ptá na něco jiného:

     se zkušebními daty   appka s daty, která si tenhle skript vyrobí
                 sám, v paměti, při každém spuštění. Zkouší úkony, tedy
                 co appka doopravdy dělá: zápis do Inboxu, fakturaci,
                 hledání, posun fáze. Bez dat by nebylo nad čím počítat.
     s daty z GitHubu   appka nad zkušebním /tym.json a /seo.json přes
                 malý http server: čtečka v app.js na file:// soubor
                 schválně nečte, takže hlavní průchod vidí GitHub, Report
                 a kartu SEO jen prázdné. Zkouší se čtečka a zákryt
                 týdnů, obrazovka GitHub s daty, přepínač Commity/Řádky,
                 tři významy nuly, fronty i z klávesnice a v Reportu pruh
                 týdnů okna, filtr Já a kolik řádků unese papír na malém
                 telefonu, protože nejvyšší hlavu má Report právě nad
                 daty; a od vlny 18 čtečka /seo.json (cizí verze
                 projde jako prázdno, mail, odkaz a telefon z textů
                 odejdou) a karta SEO na Client plus.
     prázdná     táž appka, ale v NEDOTČENÉM okně. Hlavní průchod si po
                 sobě nechává přepnutá nastavení, uložený token a jiné
                 stopy úkonů, takže "jak to vypadá první den" se dá
                  změřit jedině tady. Projde všech 42 DOM pohledů:
                  41 registrovaných a statický index náhledu. Datový
                  průchod ověřuje všech 41 registrací, volá každý výpočet
                  bez argumentu a hledá dělení nulou
                 a čtení z prázdného pole; nakonec zkouší prázdné stavy
                 CRM vlny 18 (Home, poloha Today, deník na kartě).

   ZKUŠEBNÍ DATA JSOU OD 3. ZÁŘÍ 2026 STRUKTURÁLNÍ. V repozitáři z nich
   pořád neleží ani řádek: vznikají za běhu ve vyrobData() níž a zmizí
   s oknem prohlížeče. Změnilo se, co v nich stojí. David týž den
   rozhodl, že v repozitáři nesmí být jediný vymyšlený záznam, takže
   textové pole nese jenom slovo, které to pole pojmenovává, čísla jsou
   nula nebo jediná částka stejná pro všechny řádky a datum se počítá
   z dneška. Proč zrovna takhle a co to stálo, stojí v hlavičce
   vyrobData(); pravidlo drží CLAUDE.md, oddíl "Čím se nahrazují".

   Brána tím přišla o pokrytí a mlčet o tom nesmí: co přestala zkoušet,
   vypisuje jmenovitě a s důvodem oddíl CO SE OD 3. ZÁŘÍ UŽ NEZKOUŠÍ
   na konci běhu.

   Data se nasazují do localStorage ještě než stránka spustí svoje
   skripty. Appka čte úložiště při startu synchronně, takže stojí dřív,
   než se vykreslí první obrazovka.

   Appka kreslí hned z toho, co se přečte synchronně, a IndexedDB jen
   dorovná. Průchod proto čeká na window.Etalon.app, ne na úložiště,
   a rovnou si změří, za jak dlouho je appka použitelná.

   Seznam pohledů musí sedět s OBRAZOVKY v preview/build.py. Pohled
   stopky neexistuje, modul Čas se rozpadl na Runway a ruční Timesheet,
   viz docs/08-cim-nahradit-cas.md.

   Použití:  python3 preview/build.py && node preview/projdi.js
             node preview/projdi.js noc        (tmavý skin)
             node preview/projdi.js den kasa   (jen jedna obrazovka)  */

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');
// Žebřík elevace a soustava povrchu jsou v repozitáři jednou a sdílejí
// je čtyři brány, viz preview/elevace.js (nahradil preview/vyvysene.js
// při změně doktríny 20. srpna). Do stránky se posílá argumentem,
// protože měření běží v prohlížeči a na proměnné z Node nedosáhne.
const { ELEVACE, STROP_MIMO, ZMER_ELEVACE } = require('./elevace');

/* Kořen, tedy kde leží sestavená appka a galerie. Proměnná prostředí
   PAPAYAI_OUT ho přesměruje, stejně jako u preview/build.py. Vzniklo to
   21. srpna kvůli souběhu: dvanáct agentů si sestavovalo appku naráz do
   téhož /index.html a brána pak měřila cizí práci. Zdrojové soubory se
   tím nehnou, ty se pořád čtou z preview/. */
const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
/* Kořen repozitáře, oproti `root` vždy bez ohledu na PAPAYAI_OUT.
   Slouží jen jako náhradní zdroj pro soubory, které se do postranního
   sestavení nekopírují: seo-public.json je v repozitáři sledovaný soubor
   a sw.js se píše jen pro kořenové sestavení (preview/build.py:2209). */
const KOREN_REPO = path.resolve(__dirname, '..');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';
const skin = process.argv[2] === 'noc' ? 'skin-noc' : 'skin-den';
const jen = process.argv[3] || null;

const ADRESA = 'file://' + path.join(root, 'index.html');

/* Přesná sada 41 registrovaných ID z OBRAZOVKY v build.py. Drží se
   napevno, aby se registrace a hlavní datový průchod nerozjely potichu.
   Alias klient se vykreslí přímo; tři živé plochy nemají .view. */
const POHLEDY = [
  'uvod', 'prehled', 'nabidka', 'zakazky', 'zakazka',
  'nova', 'vyhled', 'kasa', 'zapis', 'hromadka',
  'hledani', 'knihovna', 'klienti', 'klient', 'nabidky', 'sliby', 'terminy',
  'kalendar', 'seo', 'radar', 'outreach', 'automation-leads',
  'automation-sends', 'automation-accounts', 'automation-replies', 'automation', 'board',
  'report', 'ukony', 'github', 'pripojeni', 'prihlaseni',
  'data', 'nastaveni', 'soukromi', 'cashflow', 'pipeline',
  'klient-plus', 'provoz', 'dokumenty', 'ridic'
];

/* build.py přidává 42. DOM pohled jako statický index náhledu. Není to
   registrovaná obrazovka ani součást datového průchodu. */


const POHLEDY_NAVIC = ['rejstrik'];
// Klíč úložiště a číslo verze se čtou ze zdroje data.js, neopisují se.
// Kdyby se klíč přejmenoval, nasazení by tiše minulo cíl a průchod by
// zkoušel úkony nad prázdnou appkou. Kdyby zaostalo číslo verze, pustila
// by se nad zkušebními daty migrace a zkoušelo by se něco jiného, než co
// vyrobData() vyrobilo.
const ZDROJ_DAT = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const KLIC = (ZDROJ_DAT.match(/var KLIC = '([^']+)'/) || [])[1] || null;
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;

// Tabulky, které v čerstvě nainstalované appce plné být smějí. Je to
// nářadí, ne obsah: šablony checklistů a ceník říkají, jak přístroj
// počítá, ne co se v něm stalo. Cokoli jiného musí být na nule.
const NARADI = ['checklisty', 'cenik'];

// Záznamy, které v repozitáři byly a už nejsou: vymyšlení klienti
// z ukázky a tvary jmen ze zrušených zkušebních dat. Seznam tu zůstává
// jako zákaz, ne jako očekávání. Kdyby se kterýkoli z těch tvarů objevil
// na displeji, znamená to, že se fikce vrátila do sestavení, a je jedno,
// jestli přišla ze zdroje, z migrace, nebo z ruky, která si do prázdné
// appky zase vyrobila "nějaká data na ukázku".
// Klienty ze stejného důvodu a stejným seznamem drží UKAZKOVE
// v preview/build.py; tvar záznamu hlídá HLIDAC VYMYSLENYCH DAT tamtéž.
// Hledá se bez ohledu na velikost písmen: nadpisy jsou verzálkami z CSS
// a innerText je vrací tak, jak stojí na displeji, tedy velké.
const FIKCE = /Galochrom|MedicalStore|Ippa Caffe|Autoservis Topinka|Ergosenc|Klient [A-Z]\b|Zakázka \d{3}/i;

// Slova ze zkušebních dat vyrobených ve vyrobData(). Do prázdné appky
// nesmí prosáknout ani ta: prázdný průchod běží ve vlastním okně a když
// v něm zkušební data uvidí, netěsní izolace mezi průchody a měřilo by
// se něco jiného než prázdno. Appka jde od 21. srpna anglicky, takže
// česká slova na jejích obrazovkách nestojí a záměna nehrozí.
const ZKUSEBNI = /\b(Klient|Zakázka|Dodavatel|Majetek)\b/i;

// Co na displeji prozradí výpočet nad prázdnem. NaN a Infinity jsou
// dělení nulou, undefined a [object Object] je čtení z prázdného pole.
// Hranice slova tam musí být, jinak by NAN uvnitř slova financování
// hlásilo poplach pokaždé.
const NESMYSL = /\b(NaN|Infinity|undefined)\b|\[object [A-Za-z]/i;

/** Nové okno se sběrem chyb a s měřením, kdy je appka použitelná.
    Každé okno je vlastní kontext, takže úložiště jednoho průchodu
    nepřeteče do druhého. Prázdný průchod na téhle izolaci stojí:
    kdyby po sobě ukázka nechala data, neměřilo by se prázdno. */
async function okno(b, chyby) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });

  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      chyby.push('KONZOLE: ' + m.text());
    }
  });

  // Kdy je appka použitelná, tedy kdy na displeji stojí vykreslená
  // obrazovka s textem. Měří se od navigace, uvnitř stránky, aby se do
  // čísla nepočítalo, jak dlouho trvá Playwrightu se zeptat. Appka nesmí
  // čekat na IndexedDB, tohle je to číslo, které to hlídá.
  await p.addInitScript(() => {
    window.__pouzitelna = null;
    var hledej = function () {
      // D73: jediný viditelný renderer je React plášť. Legacy .view zůstává
      // v DOM jako skrytý kontrakt modulů, takže použitelnost se měří na
      // vykresleném pracovním prostoru shellu, ne na skryté obrazovce.
      var el = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
      if (el && el.innerText.trim().length >= 12) {
        window.__pouzitelna = Math.round(performance.now());
        return;
      }
      requestAnimationFrame(hledej);
    };
    requestAnimationFrame(hledej);
  });

  // `jdi('klient-plus')` se v appce přesměruje na `klienti` (preview/app.js:1032),
  // takže klasickým přepnem se legacy root s kp* sloty nikdy neotevře. Brána
  // proto dostává vlastní otevírací pomocníka: app.arg nastaví přes jdi('klienti', id)
  // a kořen klient-plus vykreslí přímo přes jeho modul, bez zásahu React pláště.
  await p.addInitScript(() => {
    window.__projdiOtevriKlientPlus = function (id) {
      var app = window.Etalon.app;
      app.jdi('klienti', id || null);
      var root = document.querySelector('.view[data-view="klient-plus"]');
      var modul = window.Etalon.obrazovky && window.Etalon.obrazovky['klient-plus'];
      if (!root || !modul || typeof modul.kresli !== 'function') {
        throw new Error('Chybí legacy kořen klient-plus nebo jeho renderer');
      }
      if (!root.__projdiSestaveno) {
        if (typeof modul.sestav === 'function') modul.sestav(root);
        root.__projdiSestaveno = true;
      }
      // Otisk webu i uložení adresy překreslují jedině aktivní 'klienti'.
      // Náš root aktivní není, proto k jeho překresu připojíme i app.prekresli.
      if (!app.__projdiPrekresli) {
        app.__projdiPrekresli = app.prekresli;
        app.prekresli = function () {
          app.__projdiPrekresli();
          var kp = document.querySelector('.view[data-view="klient-plus"]');
          var m = window.Etalon.obrazovky && window.Etalon.obrazovky['klient-plus'];
          if (kp && kp.classList.contains('on') && m && typeof m.kresli === 'function') {
            m.kresli(kp);
            if (typeof m.tik === 'function') m.tik(kp);
          }
        };
      }
      document.querySelectorAll('.view.on').forEach(function (v) { v.classList.remove('on'); });
      root.classList.add('on');
      modul.kresli(root);
      if (typeof modul.tik === 'function') modul.tik(root);
      if (typeof app.dojedVse === 'function') app.dojedVse();
      return window.__projdiCekayOtisk();
    };
    // Otisk webu se počítá přes crypto.subtle a výsledek odesílá jedině
    // aktivnímu 'klienti'; legacy root musíme překreslit sami. Ptáme se
    // přímo na slozit(), které je hotovo, jakmile přestane říkat "Calculating".
    window.__projdiCekayOtisk = function () {
      var root = document.querySelector('.view[data-view="klient-plus"]');
      var modul = window.Etalon.obrazovky && window.Etalon.obrazovky['klient-plus'];
      if (!root || !modul || typeof modul.kresli !== 'function') return Promise.resolve();
      return new Promise(function (res) {
        var id = window.Etalon.app.arg;
        var pokusu = 0;
        var over = function () {
          var html = window.Etalon.seoKarta.slozit(id || null);
          var hotovo = html.indexOf('Calculating the site fingerprint') === -1;
          if (hotovo || ++pokusu > 40) {
            modul.kresli(root);
            if (typeof modul.tik === 'function') modul.tik(root);
            window.Etalon.app.dojedVse();
            res();
            return;
          }
          window.setTimeout(over, 50);
        };
        window.setTimeout(over, 0);
      });
    };
  });

  return p;
}

// ============================================================
// ZKUŠEBNÍ DATA
//
// Vyrábějí se tady a nikde jinde, a je to jediné místo v repozitáři,
// kde vůbec smějí být (CLAUDE.md, oddíl o vymyšlených datech). Do
// repozitáře se z nich nic neukládá: funkce se pošle do stránky jako
// text a po synchronním startupu appky explicitně importuje data do RAM.
// Žádný business localStorage ani IndexedDB, ani obnovení starého archivu.
//
// Vyrábí se ve stránce, ne v Node. Datum je vázané na dnešek ve stejném
// prohlížeči jako výpočty appky, ne na pevné datum nebo čas Node procesu.
// addInitScript nasadí DOMContentLoaded listener při každém reloadu.
// page.goto/reload čekají na load, tedy až po tomto importu a překreslení.
// Pokud se funkce volá po startupu přes page.evaluate, importuje hned.
//
// CO V NICH SMÍ STÁT, drží hlavička vyrobData() níž a je to od 3. září
// 2026 přísné: slovo, které pojmenovává pole, nula, jediná částka
// a datum počítané z dneška. Kdo sem sahá, ať to přečte celé; obejít
// se to dá jedním přívlastkem a fikce je zpátky.
// ============================================================

/** Zkušební databáze, vyrobená ve stránce. Musí mít tvar osiva z data.js,
    klíč po klíči; hlídá to porovnání s prázdnou appkou dole.

    ČTE JI VÍC BRAN. Kromě tohohle průchodu si ji ze zdroje vyřezávají
    stul.js, shoda.js, kompozice.js, mezery.js, pretek.js a skeu-test.js,
    protože rozvržení se nedá měřit nad prázdnou obrazovkou: nejširší
    potomek plochy je pak nadpis a nejdelší próza je věta o tom, že tu
    nic není. Podpis funkce dole proto musí zůstat do písmene takový,
    jaký je, i s argumentem vstup: ty brány ho hledají ve zdroji jako
    text a pak si od něj počítají složené závorky. Tady se schválně
    neopisuje, aby ho vyříznutí nenašlo dřív v komentáři než v kódu.

    PROČ JSOU DATA TAKHLE HLOUPÁ. David 3. září 2026: "ne smazat
    zkusebni data", v odpovědi na otázku, jestli zkušební data nechat,
    přejmenovat na strojové tvary, nebo smazat. Navazuje to na jeho
    zadání z téhož dne, že v repozitáři nesmí být žádná fiktivní data,
    která sám nezapsal. Smazat je celé ale položilo měření rozvržení ve
    čtyřech branách naráz, takže platí druhá volba z CLAUDE.md, oddíl
    "Čím se nahrazují": "jen když se bez vyplněného řádku nedá posoudit
    rozvržení, je zjevně strukturální obsah (slovo, které pojmenovává
    pole, nebo nula). Nikdy nová vymyšlená náhrada."

    JAK SE TO DRŽÍ.
      1. Textové pole nese slovo, které to pole pojmenovává, a nic víc:
         jmeno je "Klient", nazev "Zakázka", mesto "Město". NIKDY
         s rozlišovačem za tím slovem, tedy s písmenem ani s pořadovým
         číslem: teprve rozlišovač z pojmenování pole udělá konkrétní
         záznam a přesně ten je zakázaný. Hlídá to preview/fikce.py.
      2. Čísla jsou nula, kde nula rozvržení neshodí. Kde ho shodí
         (výška sloupce grafu, osa, šířka částky), stojí jediná částka
         CASTKA, stejná pro všechny řádky. Rozptyl je vymýšlení.
      3. Číslo faktury, IČO, telefon ani mail tu nejsou vůbec. Pole
         zůstávají prázdná; prázdné pole je pravda, vymyšlené číslo ne.
      4. Datum se POČÍTÁ z dneška přes dne(), nikdy se nezapisuje.
         Data tak nezestárnou a průchod dopadne v pondělí i v pátek
         stejně.
      5. Řádků je tolik, kolik potřebuje rozvržení: radši dvanáct
         stejných než tři rozmanité.

    CO SE TÍM ZTRATILO PROTI STAVU DO 3. ZÁŘÍ, poctivě. Rozptyl hodnot.
    Do té doby měl každý řádek jinou částku, jiné datum a jiný stav,
    takže brány mimoděk zkoušely chování nad různě velkými čísly: jak se
    láme dlouhá částka, jestli se sloupce grafu liší výškou, jestli
    stupnice sytosti rozliší pět stupňů, jestli seznam řadí podle čísla
    a ne podle pořadí v poli. Nad stejnými řádky se ani jedno z toho
    nepozná. Které úkony na tom padly a odešly, vypisuje jmenovitě oddíl
    CO SE OD 3. ZÁŘÍ UŽ NEZKOUŠÍ na konci běhu.

    Funkce je schválně jeden kus bez odkazů ven: posílá se do prohlížeče
    jako text, takže by na cokoli mimo sebe nedosáhla. */
function vyrobData(vstup) {
  window.__osivo = null;
  // Init scripts run before the inline app. DOMContentLoaded follows that
  // synchronous startup, so all existing extractors can keep addInitScript.
  // The listener is registered again by Playwright on every page reload.
  function nasad() {
    try {
      if (!window.Etalon || !window.Etalon.app || !window.Etalon.data) throw new Error('app startup incomplete');
      window.Etalon.data.import(JSON.stringify(data(vstup.verze)));
    } catch (e) {
      window.__osivo = 'výroba zkušebních dat selhala: ' + e.message;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nasad, { once: true });
  else nasad();

  function data(verze) {
    var DEN = 86400000;
    var d0 = new Date();
    d0.setHours(0, 0, 0, 0);

    function posun(d, n) { return new Date(d.getTime() + n * DEN); }
    function den(d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
        '-' + String(d.getDate()).padStart(2, '0');
    }
    function dne(n) { return den(posun(d0, n)); }

    // Jediná částka v celé databázi. Kde se dá, stojí nula; kde by nula
    // shodila rozvržení, stojí tahle a všude stejná.
    var CASTKA = 10000;

    // Klienti. Běžný průchod drží šest stejných řádků; výkonová větev
    // téhož průchodu si výslovně vyžádá tisíc a ověří dávkování DOM.
    var klienti = [];
    var pocetKlientu = Number(vstup.klientu) || 6;
    for (var i = 1; i <= pocetKlientu; i++) {
      klienti.push({
        id: 'k' + i, jmeno: 'Klient', ico: '', kontakt: '',
        odkud: 'web', mesto: 'Město', prvni: dne(-30 * i),
        sla: 'SLA', hodnoceni: 0, gdpr: false, poznamka: 'Poznámka',
        // CRM vlna 18 (migrace 16). Stav je stav, ne obsah: pátá karta
        // je lead, aby měl Radar i Convert co převést. Web nese jen
        // druhá karta a je to doména z RFC 2606, tedy taková, kterou
        // nikdo nevlastní; ostatní ho nemají, protože prázdno je
        // dovolený stav a musí se umět nakreslit. Štítky prázdné.
        stav: i === 5 ? 'lead' : 'klient',
        web: i === 2 ? 'https://web.test' : '', stitky: []
      });
    }

    // Zakázky. Dvě na každou z osmi fází, aby měl Board osm sloupců po
    // dvou kartách a aby zive(), pece() i predane() měly co vrátit.
    // Fáze je stav, ne obsah, takže se rozsazovat smí: bez rozsazení by
    // sedm sloupců Boardu bylo prázdných a kanban by se neměl čím měřit.
    var zakazky = [];
    var poradi = 0;
    for (var f = 0; f < 8; f++) {
      for (var k = 0; k < 2; k++) {
        poradi++;
        zakazky.push({
          id: 'z' + poradi, cislo: String(poradi), klient: klienti[poradi % 6].id,
          nazev: 'Zakázka', typ: 'Web', faze: f, cena: CASTKA, zaloha: 0,
          termin: dne(7), zdroj: 'web', doporucitel: 'Doporučitel', provize: 10,
          vyhra: 'cena', odhad: 0, dalsiKrok: 'Další krok', odkazy: [],
          pausal: 0, checklist: 'web', kdo: poradi % 2 ? 'david' : 'max',
          historie: [{ faze: 0, kdy: dne(-60) }, { faze: f, kdy: dne(-7) }]
        });
      }
    }
    // Doplacené zakázky nesou platby, tedy fáze 6. Předané, tedy fáze 5,
    // zůstávají nedotčené, protože právě z nich se dá vyfakturovat.
    var doplacene = zakazky.filter(function (z) { return z.faze === 6; });

    // Platby. Dvanáct měsíců po jedné, všechny stejné: roční graf Cash
    // kreslí sloupec za měsíc a nad jedním sloupcem se osa nezměří.
    // Číslo faktury je prázdné schválně, viz pravidlo 3 v hlavičce.
    var platby = [];
    for (var m = 0; m < 12; m++) {
      platby.push({
        id: 'p' + m, zakazka: doplacene[m % doplacene.length].id, cislo: '',
        castka: CASTKA, druh: 'doplatek', vystaveno: dne(-30 * m - 20),
        splatnost: dne(-30 * m - 6), zaplaceno: dne(-30 * m - 10),
        upominka: 0, dph: 0
      });
    }

    // Nabídky. Tři odeslané a bez odpovědi krmí tři koše fronty follow
    // upu na Pipeline (7, 14 a 30 dní ticha), po jednom na koš; zbytek
    // jsou stavy, které obrazovka rozlišuje. Ticho se počítá ode dneška.
    var nabidky = [];
    [8, 16, 35].forEach(function (ticho, n) {
      nabidky.push({
        id: 'n' + n, klient: klienti[n].id, zakazka: null, cena: CASTKA,
        stav: 'odeslaná', odeslano: dne(-ticho), odpoved: null, duvod: '',
        kdo: 'david', sablona: 'web', followup: '',
        polozky: [{ nazev: 'Položka', mnozstvi: 1, cena: CASTKA }]
      });
    });
    ['rozepsaná', 'přijatá', 'odmítnutá'].forEach(function (stav, n) {
      nabidky.push({
        id: 'ns' + n, klient: klienti[n].id, zakazka: null, cena: CASTKA,
        stav: stav, odeslano: stav === 'rozepsaná' ? '' : dne(-40),
        odpoved: stav === 'rozepsaná' ? null : dne(-30),
        duvod: stav === 'odmítnutá' ? 'Důvod' : '',
        kdo: 'david', sablona: 'web', followup: '',
        polozky: [{ nazev: 'Položka', mnozstvi: 1, cena: CASTKA }]
      });
    });

    // Zápisy. Tři leží v Inboxu nezařazené, aby měl Inbox co kreslit
    // a co zařadit, tři jsou zařazené.
    var zapisy = [];
    for (var w = 0; w < 6; w++) {
      zapisy.push({
        id: 'w' + w, text: 'Zápis', prepis: 'Přepis',
        zdroj: w % 2 ? 'psaní' : 'hlas',
        vazba: w < 3 ? null : zakazky[w].id,
        navrh: w < 3 ? zakazky[w].id : null, zarazeno: w >= 3,
        cas: posun(d0, -w).getTime() + 9 * 3600000, kdo: 'david'
      });
    }

    var sliby = [];
    for (var s = 0; s < 6; s++) {
      sliby.push({
        id: 's' + s, text: 'Slib', komu: klienti[s].id,
        termin: dne(s < 3 ? 1 : -((d0.getDay() + 6) % 7) - 3), splneno: s >= 3, kdo: 'david'
      });
    }

    var rozhodnuti = [];
    for (var r = 0; r < 3; r++) {
      rozhodnuti.push({
        id: 'r' + r, zakazka: zakazky[r].id, co: 'Rozhodnutí',
        proc: 'Proč', zavrzeno: 'Zavržená varianta', datum: dne(-30)
      });
    }

    // Nářadí. Šablony checklistů a ceník neříkají, co se stalo, ale jak
    // přístroj počítá. Odškrtnutí je na nule a ceny taky: cena, kterou
    // si vymyslí zkouška, by se protlačila do nálezu R13 a hlásila slevu
    // proti ceníku, který nikdo nesjednal.
    var checklisty = [];
    ['web', 'agent', 'audit'].forEach(function (id) {
      var polozky = [];
      for (var c = 0; c < 5; c++) polozky.push({ text: 'Položka', done: false });
      checklisty.push({ id: id, nazev: 'Checklist', polozky: polozky });
    });

    var TYPY = ['Web', 'Automatizace', 'Agent', 'Audit', 'Školení', 'Reklamy'];
    var cenik = TYPY.map(function (t, n) {
      return { id: 'c' + n, nazev: t, cena: 0, jednotka: 'od' };
    });
    var cenikOd = {};
    TYPY.forEach(function (t) { cenikOd[t] = 0; });

    // Náklady a předplatné. Odtok tady být musí, jinak runway nikdy
    // nedojde a tři úkony kolem Runwaye nemají co porovnat.
    var naklady = [];
    for (var x = 0; x < 4; x++) {
      naklady.push({
        id: 'x' + x, nazev: 'Náklad', castka: CASTKA, perioda: 'měsíc',
        mesicne: true, dalsi: dne(7), predplatne: false
      });
    }

    var predplatne = [];
    for (var y = 0; y < 4; y++) {
      predplatne.push({
        id: 'f' + y, nazev: 'Předplatné', castka: CASTKA, dalsi: dne(7),
        poznamka: ''
      });
    }

    // Kontaktní osoby. Kreslí se vždycky jen osoby JEDNOHO klienta,
    // takže je nese první, a ten musí mít i SLA: obrazovka klient-plus
    // je píše vedle sebe.
    var kontakty = [];
    for (var o = 0; o < 3; o++) {
      kontakty.push({
        id: 'o' + o, klient: klienti[0].id, jmeno: 'Osoba', role: 'Role',
        mail: '', tel: ''
      });
    }

    // Majetek. Pořízený tak dávno, že je odepsaný do nuly: zůstatek nula
    // je stav, který se musí umět nakreslit, a zároveň se na něm hlídá,
    // že odpis nepřetáhne pod nulu.
    var majetek = [];
    for (var j = 0; j < 4; j++) {
      majetek.push({
        id: 'j' + j, nazev: 'Majetek', cena: CASTKA, porizeno: dne(-1100), let: 1
      });
    }

    // Registr smluv. Druh je stav, ne obsah, takže se všechny tři, které
    // modul zná, střídají; jinak by se pojistka ani revize nevykreslily.
    // Konec za sedm dní krmí seznam "končí do třiceti dnů" i alerty.
    var smlouvy = [];
    ['contract', 'insurance', 'inspection'].forEach(function (druh, n) {
      for (var q = 0; q < 2; q++) {
        smlouvy.push({
          id: 'm' + n + q, druh: druh, dodavatel: 'Dodavatel', nazev: 'Smlouva',
          cena: CASTKA, zacatek: dne(-330), konec: dne(7), vypoved: 30,
          poznamka: ''
        });
      }
    });

    // Vazba na klienta jen u prvního úkolu: dnesObvolat() počítá úkoly
    // s klientem na dnešek a číslo v úkonu je přesné jen tehdy, když
    // se ví, kolik jich je. odkaz prázdný, viz migrace 16.
    var ukoly = [];
    for (var u = 0; u < 6; u++) {
      ukoly.push({
        id: 'u' + u, text: 'Úkol', priorita: 1, deadline: dne(0),
        hotovo: u === 5, kdo: 'david', zakazka: null,
        klient: u === 0 ? klienti[3].id : null, odkaz: ''
      });
    }

    // Deník kontaktů, CRM vlna 18. Pět řádků první karty, jeden na každý
    // druh z výčtu, aby volič druhu měl co kreslit; datum se počítá od
    // dneška, kdo prázdné. Jen první řádek nese další krok na dnešek,
    // takže první karta je ve frontě dnesObvolat() právě jednou za deník.
    var aktivity = [];
    ['hovor', 'schuzka', 'mail', 'poznamka', 'stav'].forEach(function (druh, i) {
      aktivity.push({
        id: 'a' + i, klient: klienti[0].id, zakazka: null, kontakt: null,
        druh: druh, smer: druh === 'poznamka' || druh === 'stav' ? '' : (i % 2 ? 'ven' : 'dovnitr'),
        kdy: dne(-i), cas: '09:00', text: 'Aktivita',
        dalsiKrok: i === 0 ? 'Další krok' : '', dalsiKdy: i === 0 ? dne(0) : '',
        zapis: '', kdo: ''
      });
    });
    // Výkonová větev propojí každý další řádek se stejně tvarovanou
    // zakázkou, platbou a aktivitou. Není v nich rozptyl business hodnot;
    // jen zamezí falešně lehkému benchmarku prázdných karet.
    for (var vk = 7; vk <= pocetKlientu; vk++) {
      var vz = {
        id: 'zv' + vk, cislo: '', klient: 'k' + vk, nazev: 'Zakázka',
        typ: 'Web', faze: 6, cena: CASTKA, zaloha: 0, termin: dne(7),
        zdroj: 'web', doporucitel: '', provize: 0, vyhra: 'cena', odhad: 0,
        dalsiKrok: '', odkazy: [], pausal: 0, checklist: 'web', kdo: 'david',
        historie: [{ faze: 0, kdy: dne(-60) }, { faze: 6, kdy: dne(-7) }]
      };
      zakazky.push(vz);
      platby.push({
        id: 'pv' + vk, zakazka: vz.id, cislo: '', castka: CASTKA,
        druh: 'doplatek', vystaveno: dne(-20), splatnost: dne(-6),
        zaplaceno: dne(-10), upominka: 0, dph: 0
      });
      aktivity.push({
        id: 'av' + vk, klient: 'k' + vk, zakazka: vz.id, kontakt: null,
        druh: 'hovor', smer: 'dovnitr', kdy: dne(-1), cas: '09:00',
        text: 'Aktivita', dalsiKrok: '', dalsiKdy: '', zapis: '', kdo: ''
      });
    }

    // Kilometrovník. Dvě jízdy se datují dneškem a prvním dnem měsíce,
    // ne přes dne() se záporným číslem: csMesic() sčítá jenom tenhle
    // měsíc a dne(-2) padne podle data spuštění klidně do minulého.
    var prvniVMesici = den(new Date(d0.getFullYear(), d0.getMonth(), 1));
    var cesty = [];
    for (var e = 0; e < 6; e++) {
      cesty.push({
        id: 'e' + e, datum: e < 2 ? dne(0) : (e < 4 ? prvniVMesici : dne(-40)),
        odkud: 'Odkud', kam: 'Kam', km: 10, ucel: 'Účel', sazba: 10
      });
    }

    // Vydané objednávky. Číslo řady zůstává prázdné, viz pravidlo 3
    // v hlavičce: vymyšlené číslo dokladu je přesně to, co se z appky
    // 3. září vyneslo.
    var objednavky = [];
    for (var b = 0; b < 4; b++) {
      objednavky.push({
        id: 'b' + b, cislo: '', dodavatel: 'Dodavatel', castka: CASTKA,
        datum: dne(-7), stav: b % 2 ? 'open' : 'closed', poznamka: ''
      });
    }

    // Snímek z GitHubu tak, jak ho po importu zapíše preview/gh.js.
    // Mřížka příspěvků má 371 dílů a je to největší kresba v appce;
    // bez snímku by ji nešlo změřit ani nafotit. Počty jsou strukturální:
    // pracovní den jedna, víkend nula. Nula je vlastní stupeň sytosti,
    // takže se aspoň dva ze stupňů kreslí; zbylé tři se nad stejnými
    // řádky nepoznají a zkouška stupnice s nimi odešla.
    var konecUTC = Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate());
    var zacUTC = konecUTC - 364 * DEN;
    zacUTC -= new Date(zacUTC).getUTCDay() * DEN;
    var dnu = Math.round((konecUTC - zacUTC) / DEN) + 1;
    var pocty = [];
    for (var g = 0; g < dnu; g++) {
      var vikend = new Date(zacUTC + g * DEN).getUTCDay() % 6 === 0;
      pocty.push(vikend ? 0 : 1);
    }
    var github = {
      verze: 1, kdy: den(d0), gh: 'ucet-a', zdroj: 'kalendar',
      od: den(new Date(zacUTC)), dnu: dnu, pocty: pocty,
      celkem: pocty.reduce(function (a, c) { return a + c; }, 0),
      repaVidenych: 3,
      repa: [
        { repo: 'repo', jazyk: 'JavaScript', soukromy: false,
          kdy: dne(-1), stav: 'ok', commitu: 0, pridano: 0, ubrano: 0 },
        { repo: 'repo', jazyk: 'JavaScript', soukromy: false,
          kdy: dne(-1), stav: 'bezStatistiky', commitu: 0, pridano: 0, ubrano: 0 },
        { repo: 'repo', jazyk: '', soukromy: true,
          kdy: '', stav: 'chybi', commitu: 0, pridano: 0, ubrano: 0 }
      ],
      jazyky: [{ jm: 'JavaScript', repu: 3 }]
    };

    // Tvar musí sedět s osivo() z data.js, klíč po klíči, i v nastavení.
    // Klíč navíc nebo chybějící klíč ohlásí porovnání s prázdnou appkou.
    return {
      verze: verze,
      zalozeno: dne(-260),
      odlozeneNalezy: {},
      radar: { prijate: {}, schovane: {} },
      github: github,
      nastaveni: {
        cenik: cenikOd,
        // Zůstatek zůstává na nule. Runway se z něj nepočítá a úkony si
        // ho vyplňují samy, protože právě to, co se stane po vyplnění,
        // je na nich to zkoušené.
        zustatek: 0,
        zustatekKdy: '',
        osobniOdber: 0,
        danovyRezim: 'pausalni',
        pausalniDan: 9984,
        rezerva: 0,
        limitDPH: 2000000,
        limitDPHihned: 2536500,
        dphPlatce: false,
        dphSazba: 21,
        dphObdobi: 'ctvrtleti',
        fakturaDalsi: 0,
        skin: 'auto',
        zvuk: false,
        plochy: false,
        zamek: true,
        probuzeno: '',
        uvidel: false,
        naselUpravy: false,
        svetlo: true,
        mikrofon: false,
        sloty: ['zakazky', 'vyhled', 'kasa', 'hromadka'],
        vypnute: []
      },
      klienti: klienti,
      zakazky: zakazky,
      platby: platby,
      nabidky: nabidky,
      zapisy: zapisy,
      sliby: sliby,
      rozhodnuti: rozhodnuti,
      checklisty: checklisty,
      cenik: cenik,
      naklady: naklady,
      kontakty: kontakty,
      majetek: majetek,
      smlouvy: smlouvy,
      ukoly: ukoly,
      cesty: cesty,
      predplatne: predplatne,
      objednavky: objednavky,
      aktivity: aktivity
    };
  }
}

/** Registrace fixture: po startupu do RAM, znovu při každém reloadu. */
async function nasadZkusebni(p, chyby, klientu) {
  if (!VERZE) {
    chyby.push('CHYBA: číslo verze se v data.js nenašlo, nad daty by se pustila migrace');
    return;
  }
  await p.addInitScript(vyrobData, { klic: KLIC, verze: VERZE, klientu: klientu || 6 });
}

/** Úvod a zámek jsou při prvním spuštění přes celou obrazovku a stojí
    v cestě všemu ostatnímu, tak se odklidí. Skin se nastavuje ručně,
    protože průchod nefotí to, co má prohlížeč zrovna za režim. */
async function odkliz(p, jakySkin) {
  await p.evaluate(s => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    document.body.className = 'app liquid ' + s;
  }, jakySkin);
  await p.waitForTimeout(300);
}

/** Kartotéka se zkouší i v měřítku, které by bez dávkování vytvořilo tisíc
    těžkých karet. Data pořád vznikají jen ve vyrobData() a s oknem zmizí. */
async function klientiPoDavkach(b, chyby, ukony) {
  const p = await okno(b, chyby);
  try {
    await nasadZkusebni(p, chyby, 1000);
    await p.goto(ADRESA);
    await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 });
    await odkliz(p, 'skin-den');
    const cas = await p.evaluate(() => {
      const D = window.Etalon.data;
      const souhrny = D.souhrnyKlientu();
      const vzorek = D.db.klienti.slice(0, 6).concat(D.db.klienti.slice(-1));
      const shoda = vzorek.every(k => {
        const s = souhrny.podleId[k.id];
        return !!s && s.obrat === D.utratil(k.id) && s.kdy === D.posledniKontakt(k.id);
      });
      window.__peopleStart = performance.now();
      window.Etalon.app.jdi('klienti');
      return { shoda: shoda };
    });
    // D73: kartotéku kreslí React pracovní prostor. Řádky nesou
    // [data-people-client-id], počítadlo je .work-grow s anglickou větou
    // "Showing X of Y clients" a další dávku otevírá [data-people-load-more]
    // (workspaces/Clients.jsx:457,469,482,499). Počty 30, 60, 1000 a mez
    // 500 ms zůstávají beze změny; celkový počet se ČTE Z DAT, ne z textu
    // tlačítka, aby se Údaj o tisíci nedal spokojit s jinou větou.
    await p.waitForFunction(() => {
      const root = document.querySelector('[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]');
      return !!root && root.querySelectorAll('[data-p="seznam"] [data-people-client-id]').length === 30;
    }, null, { timeout: 15000 });
    const prvni = await p.evaluate(cas => {
      const root = document.querySelector('[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]');
      const stav = root.querySelector('.work-grow');
      return {
        ms: performance.now() - window.__peopleStart,
        shoda: cas.shoda,
        karet: root.querySelectorAll('[data-p="seznam"] [data-people-client-id]').length,
        celkem: window.Etalon.data.db.klienti.length,
        dalsi: !!root.querySelector('[data-people-load-more]'),
        text: stav ? stav.textContent.trim() || '' : ''
      };
    }, cas);
    if (!prvni.shoda) throw new Error('dávkový souhrn se rozešel s veřejnými výpočty klienta');
    if (prvni.karet !== 30 || prvni.celkem !== 1000 || !prvni.dalsi ||
        prvni.text !== 'Showing 30 of 1000 clients') {
      throw new Error('první dávka ' + JSON.stringify(prvni));
    }
    if (prvni.ms > 500) throw new Error('první dávka trvala ' + prvni.ms.toFixed(1) + ' ms');
    await p.click('[data-people-load-more]');
    await p.waitForFunction(() => {
      const root = document.querySelector('[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]');
      return root?.querySelectorAll('[data-p="seznam"] [data-people-client-id]').length === 60 &&
        root.querySelector('.work-grow')?.textContent.trim() === 'Showing 60 of 1000 clients';
    }, null, { timeout: 5000 });
    const druha = await p.evaluate(() => {
      const root = document.querySelector('[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]');
      return {
        karet: root?.querySelectorAll('[data-p="seznam"] [data-people-client-id]').length || 0,
        stav: root?.querySelector('.work-grow')?.textContent.trim() || ''
      };
    });
    if (druha.karet !== 60 || druha.stav !== 'Showing 60 of 1000 clients') {
      throw new Error('druhá dávka ' + JSON.stringify(druha));
    }
    ukony.push('  ✓ People: 1000 záznamů vykreslí 30 profilů za ' +
      prvni.ms.toFixed(1) + ' ms, Load more zobrazí 60');
  } catch (e) {
    chyby.push('CHYBA: Clients po dávkách: ' + e.message);
  } finally {
    await p.close();
  }
}

/** Pohledy tak, jak je zná sestavená appka. Čte se to z DOM, ne ze
    seznamu nahoře, aby prázdný průchod nemohl minout obrazovku, která
    do appky přibyla a do POHLEDY se ji nikdo nedopsal. */
function pohledyVAppce(p) {
  return p.evaluate(() =>
    [...document.querySelectorAll('.view[data-view]')].map(v => v.dataset.view));
}

/* `jdi('klient')` přesměruje na `klient-plus` (`preview/app.js:1163`).
   Jediný legacy root z 41 registrací proto dostane přímé vykreslení v testu,
   aby se jeho měření neopakovalo nad jiným pohledem. */
async function otevriPohledProAudit(p, jmeno, id) {
  if (jmeno !== 'klient') {
    // `obnovPohledPoAudit('klient')` dá ručně třídu on pohledu klient-plus,
    // ale appka si jako aktivní pamatuje klienti. Další jdi() by z onu
    // sundal jen klienti a cizí vrstva by překrývala kliky i měření.
    return p.evaluate(([x, arg]) => {
      document.querySelectorAll('.view.on').forEach(v => v.classList.remove('on'));
      window.Etalon.app.jdi(x, arg);
    }, [jmeno, id || null]);
  }
  const vykreslen = await p.evaluate(id => {
    const app = window.Etalon.app;
    const root = document.querySelector('.view[data-view="klient"]');
    const modul = window.Etalon.obrazovky && window.Etalon.obrazovky.klient;
    if (!root || !modul || typeof modul.kresli !== 'function') return false;
    app.jdi('klient-plus', id || null);
    app.dojedVse();
    if (!root.__projdiSestaveno) {
      if (typeof modul.sestav === 'function') modul.sestav(root);
      root.__projdiSestaveno = true;
    }
    document.querySelectorAll('.view.on').forEach(x => x.classList.remove('on'));
    root.classList.add('on');
    modul.kresli(root);
    if (typeof modul.tik === 'function') modul.tik(root);
    app.dojedVse();
    return true;
  }, id || null);
  if (!vykreslen) throw new Error('Registrovaný pohled klient nemá vlastní kořen nebo renderer');
}

async function obnovPohledPoAudit(p, jmeno) {
  if (jmeno !== 'klient') return;
  await p.evaluate(() => {
    const legacy = document.querySelector('.view[data-view="klient"]');
    const canonical = document.querySelector('.view[data-view="klient-plus"]');
    if (legacy) legacy.classList.remove('on');
    if (!canonical) throw new Error('Chybí cílový pohled klient-plus');
    canonical.classList.add('on');
    window.Etalon.app.prekresli();
    window.Etalon.app.dojedVse();
  });
}

// ============================================================
// ČINNOST Z GITHUBU NAD DATY
//
// Appka čte /tym.json jen přes http (čtečka v app.js na file:// ani na
// síť bez spojení nesáhne), takže hlavní průchod po file:// vidí
// obrazovky GitHub a Report jen bez souboru. Tenhle průchod proto
// zvedne malý http server nad kořenem repozitáře, /tym.json mu podstrčí
// vyrobený za běhu (stejná zásada jako u vyrobData: v repozitáři z něj
// neleží ani řádek a zmizí s procesem) a zkouší, co se dá zkoušet
// jedině nad daty: čtečku a zákryt týdnů, hero s aria popiskem,
// přepínač Commity/Řádky, tři významy nuly po repozitářích, fronty
// ťuknutím i z klávesnice, cíle dotyku a v Reportu pruh týdnů okna
// a filtr Já včetně oddílu sloučených PR.
//
// Data jdou celou produkční cestou: fetch, myčky a stropy čtečky,
// kopie pro obrazovku. Nic se nepodstrkává rovnou do paměti appky,
// protože pak by se zkoušelo něco jiného, než co se v telefonu stane.
// ============================================================

/** Zkušební /tym.json, tvar po tym/schema.json. Vzniká v Node, protože
    ho servíruje server, ale dny se počítají od dneška, ne z pevného
    data: server i prohlížeč běží na stejném stroji.

    Účty se jmenují zkouska-*, tedy strojovým tvarem, který se nedá
    přečíst jako někdo skutečný. Je to táž zásada jako ve vyrobData()
    výš: jméno pojmenovává roli, ne osobu. Jméno účtu na GitHubu navíc
    není záznam Davidova businessu, je to adresa cizí služby, bez
    klienta, částky a dokladu. */
function vyrobTymJson() {
  const DEN = 86400000;
  const d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const posun = (d, n) => new Date(d.getTime() + n * DEN);
  const den = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');

  // Týden dává GitHub od NEDĚLE. Pět týdnů, poslední je ten dnešní,
  // okno běží od první neděle po dnešek.
  const nedele = posun(d0, -d0.getDay());
  const OD = [4, 3, 2, 1, 0].map(n => den(posun(nedele, -7 * n)));
  const okno = Math.round((d0 - posun(nedele, -28)) / DEN) + 1;

  // Minulý týden pondělím, stejně jako D.obdobi('tyden'): dva sloučené
  // PR se kladou dovnitř a třetí schválně mimo, aby se dal chytit filtr
  // období, a dva různí autoři, aby se dal chytit filtr Já.
  const pondeli = posun(d0, -((d0.getDay() + 6) % 7));
  const vTydnu = n => den(posun(pondeli, -7 + n));

  const tyden = (od, commitu, pridano, ubrano) => ({ od, commitu, pridano, ubrano });

  return {
    verze: 1,
    vzniklo: den(d0),
    od: OD[0],
    dnu: okno,
    repa: [
      // Tři významy nuly: ok s čísly, bezStatistiky s větou místo
      // řádků, chybi s větou místo všech čísel.
      { repo: 'zkouska/web', stav: 'ok', commitu: 62, pridano: 3100, ubrano: 940,
        pr: 1, prSloucenych: 2, prZavrenych: 0, revizi: 5, issues: 2,
        issuesZavrenych: 1, lidi: 2, kdy: den(d0) },
      { repo: 'zkouska/api', stav: 'bezStatistiky', commitu: 43, pridano: 0, ubrano: 0,
        pr: 1, prSloucenych: 1, prZavrenych: 0, revizi: 1, issues: 0,
        issuesZavrenych: 0, lidi: 2, kdy: den(posun(d0, -1)) },
      { repo: 'zkouska/mobil', stav: 'chybi', commitu: 0, pridano: 0, ubrano: 0,
        pr: 0, prSloucenych: 0, prZavrenych: 0, revizi: 0, issues: 0,
        issuesZavrenych: 0, lidi: 0, kdy: '' }
    ],
    lide: [
      { gh: 'zkouska-david', commitu: 57, dnuPrace: 9, pridano: 2100, ubrano: 640,
        souboru: 30, pr: 1, prSloucenych: 2, prZavrenych: 0, revizi: 2, issues: 1,
        issuesZavrenych: 1, vetev: 'main', repo: 'zkouska/web', kdy: den(d0),
        tydny: [tyden(OD[0], 7, 500, 120), tyden(OD[1], 18, 1400, 400),
                tyden(OD[2], 5, 100, 30), tyden(OD[3], 13, 400, 120),
                tyden(OD[4], 14, 200, 100)],
        repa: [{ repo: 'zkouska/web', commitu: 57, pridano: 2100, ubrano: 640, kdy: den(d0) }] },
      { gh: 'zkouska-max', commitu: 41, dnuPrace: 6, pridano: 900, ubrano: 260,
        souboru: 12, pr: 1, prSloucenych: 1, prZavrenych: 0, revizi: 1, issues: 0,
        issuesZavrenych: 0, vetev: 'api-limity', repo: 'zkouska/api', kdy: den(posun(d0, -1)),
        tydny: [tyden(OD[0], 5, 300, 80), tyden(OD[1], 12, 700, 150),
                tyden(OD[2], 3, 60, 10), tyden(OD[3], 11, 300, 90),
                tyden(OD[4], 10, 140, 60)],
        repa: [{ repo: 'zkouska/api', commitu: 41, pridano: 900, ubrano: 260, kdy: den(posun(d0, -1)) }] },
      // Účet s rozbitým týdnem: nevalidní od čtečka zahodí, takže
      // týdnů zbude míň než kořenových a svislý zákryt je pryč. Čtečka
      // musí vrátit prázdno, ne pruh roztažený na jiný počet sloupců.
      { gh: 'zkouska-cizi', commitu: 7, dnuPrace: 2, pridano: 80, ubrano: 10,
        souboru: 3, pr: 0, prSloucenych: 0, prZavrenych: 0, revizi: 4, issues: 0,
        issuesZavrenych: 0, vetev: '', repo: '', kdy: den(posun(d0, -3)),
        tydny: [tyden(OD[0], 1, 10, 0), tyden('pokazeny-den', 2, 20, 5),
                tyden(OD[2], 1, 10, 0), tyden(OD[3], 2, 30, 5),
                tyden(OD[4], 1, 10, 0)],
        repa: [] }
    ],
    // Součet commitů 105: na něm stojí kontrola hera i aria popisku.
    tydny: [
      { od: OD[0], commitu: 12, pridano: 800, ubrano: 200, lidi: 1 },
      { od: OD[1], commitu: 30, pridano: 2100, ubrano: 550, lidi: 2 },
      { od: OD[2], commitu: 8, pridano: 160, ubrano: 40, lidi: 2 },
      { od: OD[3], commitu: 27, pridano: 700, ubrano: 210, lidi: 3 },
      { od: OD[4], commitu: 28, pridano: 340, ubrano: 160, lidi: 3 }
    ],
    pr: [
      { id: 'PR #405', nadpis: 'PR #405', kdo: 'zkouska-max', revize: 'zkouska-david',
        revizi: 0, dnu: 8, pridano: 300, ubrano: 40, souboru: 4,
        repo: 'zkouska/web', url: 'https://github.com/zkouska/web/pull/405' },
      { id: 'PR #416', nadpis: 'PR #416', kdo: 'zkouska-david', revize: 'zkouska-max',
        revizi: 1, dnu: 2, pridano: 160, ubrano: 20, souboru: 2,
        repo: 'zkouska/api', url: 'https://github.com/zkouska/api/pull/416' }
    ],
    sloucene: [
      { id: 'PR #101', nadpis: 'PR #101', kdo: 'zkouska-david', kdy: vTydnu(4),
        dnu: 3, revizi: 2, pridano: 1240, ubrano: 180, souboru: 6,
        repo: 'zkouska/web', url: 'https://github.com/zkouska/web/pull/101' },
      { id: 'PR #202', nadpis: 'PR #202', kdo: 'zkouska-max', kdy: vTydnu(2),
        dnu: 5, revizi: 0, pridano: 420, ubrano: 60, souboru: 3,
        repo: 'zkouska/api', url: 'https://github.com/zkouska/api/pull/202' },
      { id: 'PR #303', nadpis: 'PR #303', kdo: 'zkouska-david', kdy: den(posun(d0, -40)),
        dnu: 2, revizi: 1, pridano: 90, ubrano: 15, souboru: 1,
        repo: 'zkouska/web', url: 'https://github.com/zkouska/web/pull/303' }
    ],
    issues: [
      { id: 'Issue #77', nadpis: 'Issue #77', kdo: 'zkouska-david', dnu: 3,
        repo: 'zkouska/web', url: 'https://github.com/zkouska/web/issues/77' }
    ]
  };
}

/** Otisk webu tak, jak ho počítá seo/spolecne.js a čtečka v app.js:
    sha256 hostname malými písmeny, 64 hex. Tady jen pro zkušební
    /seo.json a pro dotaz seoProWeb() v úkonu. */
function otiskWebu(hostname) {
  return crypto.createHash('sha256').update(hostname).digest('hex');
}

/** Zkušební /seo.json, tvar po seo/schema.json (dráha D6a). Vzniká
    v Node jako vyrobTymJson() výš: servíruje ho malý server níž
    a v repozitáři z něj neleží ani řádek. Otisk prvního webu je
    sha256('web.test'), tedy web klienta k2 z vyrobData(); doména
    z RFC 2606, kterou nikdo nevlastní.

    Dvě varianty, každý zámek čtečky (app.js, seoZpracuj) právě jednou:
      verze2   verze 2; čtečka ji má zahodit celou a vrátit prázdno.
      mail     verze 1: nálezy schválně NE od kritických (čtečka řadí
               sama), v textech mail, odkaz a telefon, cesta s hostem
               (//web.test/uvod, /web.test/x), kód malými písmeny
               (t01), závažnost mimo výčet (neznama), nález jen
               s mailem (po myčce bez věty), drift s pravidlem 12 mimo
               výčet a s odkazem v textu, skóre 140 nad strop 100,
               web se stavem chybi a sedmi stránkami, týž otisk
               podruhé a deset webů nad strop 8.

    MAIL A TELEFON SE SKLÁDAJÍ AŽ ZA BĚHU. Myčka čtečky se dá dokázat
    jen textem, který mail doopravdy nese, a hlídač tvaru záznamu
    (build.py, VYMYSLENE_TVARY) měří zdroj tohohle souboru jako každý
    jiný: literál by v projdi.js hlásil jeden vymyšlený záznam
    (fikce.py, vzor mail). Skládá se proto ze slova, které pojmenovává
    pole ("mail"), a z téže domény .test; telefon je samá nula, což je
    dovolený strukturální obsah (CLAUDE.md, oddíl Čím se nahrazují).
    Obojí žije jen v paměti serveru tohohle průchodu a zmizí s ním. */
function vyrobSeoJson(varianta) {
  const DEN = 86400000;
  const d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const den = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
  const dne = n => den(new Date(d0.getTime() + n * DEN));
  const mail = ['mail', 'web.test'].join('@');
  const telefon = '000 000 000';
  const kat = (skore, vaha, nahrada) => ({ skore, vaha, nahrada });
  const kategorie = t => ({
    technika: kat(t[0], 22, false), obsah: kat(t[1], 23, true), stranka: kat(t[2], 20, false),
    schema: kat(t[3], 10, false), rychlost: kat(t[4], 10, true), ai: kat(t[5], 10, true),
    obrazky: kat(t[6], 5, false)
  });
  // Stopy jsou v souboru navíc proti docs/41 S2 (drift bez nich nejde
  // spočítat); čtečka je nesmí kopírovat, tak tu jsou, aby se to poznalo.
  const stopa = c => ({ cesta: c, stav: 200, title: 'a'.repeat(12), meta: null, canonical: null,
    h1: null, h2: null, schema: null, telo: null, og: 0, noindex: false });
  const web = {
    otisk: otiskWebu('web.test'), stav: 'ok', stranek: 12, skore: 46,
    kategorie: kategorie([20, 84, 30, 60, 92, 100, 76]),
    nalezy: [
      { kod: 'S07', zavaznost: 'stredni', kategorie: 'stranka', cesta: '/sluzby',
        text: 'title je delší než 60 znaků (78)', oprava: 'zkrať title na 50 až 60 znaků' },
      { kod: 'S01', zavaznost: 'vysoka', kategorie: 'stranka', cesta: '//web.test/uvod',
        text: 'title chybí ' + mail, oprava: 'doplň title 50 až 60 znaků' },
      { kod: 'T05', zavaznost: 'kriticka', kategorie: 'technika', cesta: '/web.test/x',
        text: 'canonical míří na cizí host nebo do smyčky www.web.test/x',
        oprava: 'nastav canonical na vlastní adresu stránky, volej ' + telefon },
      { kod: 't01', zavaznost: 'kriticka', kategorie: 'technika', cesta: '/',
        text: 'domov nevrací 200', oprava: 'oprav server' },
      { kod: 'S05', zavaznost: 'vysoka', kategorie: 'stranka', cesta: '/o-nas',
        text: mail, oprava: 'doplň jeden H1' },
      { kod: 'X04', zavaznost: 'neznama', kategorie: 'schema', cesta: '/',
        text: 'žádný JSON-LD', oprava: 'doplň JSON-LD' },
      { kod: 'O01', zavaznost: 'stredni', kategorie: 'obrazky', cesta: '/galerie',
        text: 'obrázek bez alt (3)', oprava: 'doplň alt' }
    ],
    drift: [
      { pravidlo: 9, zavaznost: 'stredni', cesta: '/', text: 'title se změnil' },
      { pravidlo: 12, zavaznost: 'stredni', cesta: '/', text: 'CWV se změnily' },
      { pravidlo: 2, zavaznost: 'kriticka', cesta: '/sluzby', text: 'canonical se změnil https://web.test/x' }
    ],
    minule: { vzniklo: dne(-7), skore: 51 },
    stopy: [stopa('/'), stopa('/sluzby')]
  };
  const padly = {
    otisk: otiskWebu('padly.test'), stav: 'chybi', stranek: 7, skore: 140,
    kategorie: kategorie([60, 100, 100, 100, 100, 100, 100]),
    nalezy: [{ kod: 'T01', zavaznost: 'kriticka', kategorie: 'technika', cesta: '/',
      text: 'domov nevrací 200', oprava: 'oprav server, ať domov odpoví 200' }],
    drift: [], minule: null, stopy: []
  };
  const dvojnik = Object.assign({}, padly, { skore: 3 });
  const dalsi = [];
  for (let i = 0; i < 7; i++) dalsi.push(Object.assign({}, padly, { otisk: otiskWebu('dalsi' + i + '.test') }));
  return { verze: varianta === 'verze2' ? 2 : 1, vzniklo: dne(0), weby: [web, padly, dvojnik].concat(dalsi) };
}

/** Malý statický server nad kořenem repozitáře, /tym.json a /seo.json
    vrací zkušební obsah: /seo.json podle seo.varianta (verze2, mail)
    a každý dotaz na něj počítá do seo.dotazu, protože čtečka jde na
    volnoběhu a úkon musí vědět, že už dorazil. Servíruje se všechno
    včetně sw.js, protože appka nad http žije celá a chybějící soubor
    by dělal chyby v konzoli, které s tímhle průchodem nesouvisí:
    před obsluhou /seo.json hlásil běh jednu chybu konzole "Failed to
    load resource: 404" a kód 1 (scratchpad/wf/D6b/projdi3-den.log:129). */
function malyServer(tymJson, seo) {
  const TYPY = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
  };
  return http.createServer((req, res) => {
    const cesta = decodeURIComponent((req.url || '/').split('?')[0]);
    if (cesta === '/tym.json') {
      res.writeHead(200, { 'Content-Type': TYPY['.json'] });
      res.end(JSON.stringify(tymJson));
      return;
    }
    if (cesta === '/seo.json') {
      seo.dotazu++;
      res.writeHead(200, { 'Content-Type': TYPY['.json'] });
      res.end(JSON.stringify(vyrobSeoJson(seo.varianta)));
      return;
    }
    if (cesta === '/seo-public.json') seo.verejnych++;
    const soubor = path.normalize(path.join(root, cesta === '/' ? 'index.html' : '.' + cesta));
    if (!soubor.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    // Náhradní zdroj: postranní sestavení v PAPAYAI_OUT neobsahuje
    // seo-public.json (sledovaný soubor v kořeni repozitáře) ani sw.js
    // (preview/build.py píše obsluhu jen pro kořenové sestavení). Bez té
    // náhrady skončilo refresh() v preview/seo-public-feed.js na stavu
    // 'error' a dva kroky seo-cteni selhaly: na kořeni brána končí 0,
    // s PAPAYAI_OUT mimo repozitář 1 přesně na těch dvou (měřeno
    // 4. října 2026). Chybějící soubor ve skutečnosti zůstává 404,
    // protože padáme jen o půl kroku níž.
    fs.readFile(soubor, (e, data) => {
      if (!e) { res.writeHead(200, { 'Content-Type': TYPY[path.extname(soubor)] || 'application/octet-stream' }); res.end(data); return; }
      const zaloha = path.normalize(path.join(KOREN_REPO, cesta === '/' ? 'index.html' : '.' + cesta));
      if (!zaloha.startsWith(KOREN_REPO + path.sep)) { res.writeHead(404); res.end(); return; }
      fs.readFile(zaloha, (e2, data2) => {
        if (e2) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPY[path.extname(zaloha)] || 'application/octet-stream' });
        res.end(data2);
      });
    });
  });
}

async function githubNadDaty(b, chyby, ukony) {
  // Varianta /seo.json a počet dotazů na něj; úkony níž variantu
  // přepínají a na dotazy čekají.
  const seo = { varianta: 'verze2', dotazu: 0, verejnych: 0 };
  const server = malyServer(vyrobTymJson(), seo);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const p = await okno(b, chyby);
  let seoPredOdpovedi = null;
  await p.route('**/seo.json', async route => {
    if (seoPredOdpovedi === null) {
      seoPredOdpovedi = await p.evaluate(() => JSON.stringify(window.Etalon.zvenku.seo()));
    }
    await route.continue();
  });

  /* ZKOUŠKA SMÍ MÍSTO HOLÉHO false VRÁTIT DŮVOD. Řetězec, který začíná
     vykřičníkem, je pád i s vysvětlením; cokoli jiného je průchod
     a vypíše se za šipku jako dosud.

     Přibylo to ve vlně 14 a stálo to hodinu. Zkouška mřížky příspěvků
     má sedmnáct kroků a každý z nich vracel jen false, takže hlášení
     znělo "SELHALO mřížka příspěvků kreslí rok po dnech" a nic víc.
     Který ze sedmnácti to byl, se pak hledá dosazováním. Brána, která
     ví, co je špatně, a neřekne to, platí za svoje mlčení cizím časem. */
  async function zkusTym(popis, fn) {
    try {
      const r = await p.evaluate(fn);
      const duvod = typeof r === 'string' && r.charAt(0) === '!';
      const spadlo = r === false || duvod;
      const text = duvod ? r.slice(1).trim() : (r && r !== true ? r : '');
      ukony.push((spadlo ? 'SELHALO ' : 'ok      ') + popis + (text ? ' -> ' + text : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  /** Zkouška, která si sama sáhne na okno, ne jen do stránky. Hlásí se
      stejně jako zkusTym(), jen si běh řídí sama. */
  async function zkusTymSam(popis, fn) {
    try {
      const r = await fn();
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  try {
    // Stejná zkušební databáze jako hlavní průchod: Report potřebuje
    // posuny fází a faktury, aby měl proti commitům co postavit.
    await nasadZkusebni(p, chyby);
    await p.goto('http://127.0.0.1:' + server.address().port + '/index.html');

    await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
      .catch(() => chyby.push('CHYBA: appka nad http nenaběhla, window.Etalon.app chybí'));
    await p.waitForSelector('#start', { state: 'detached', timeout: 15000 }).catch(() => {});
    await odkliz(p, skin);

    // Spárování lidí s účty ze zkušebního souboru, stejná cesta, jakou
    // jde Settings. Bez gh by filtr Já neměl koho vybrat.
    //
    // Seznam lidí se píše do dat, protože od 25. září ve výchozím
    // stavu není: vychoziLide() vrací jen přihlášený účet, jak v
    // běžném provozu. Zkušební /tym.json má dva účty, a Report i Board
    // mají smysl jen nad dvěma lidmi, jinak je poloha Já totéž jako
    // Všichni. Tohle je zkušební stav, ne demo v appce.
    await p.evaluate(() => {
      // Izolované úkony potřebují přihlášeného vlastníka.
      window.Etalon.ucet.mam = () => true;
      window.Etalon.ucet.kdo = () => ({ uid: 'david' });
      const D = window.Etalon.data;
      D.zmen(d => { d.nastaveni.lide = [{ id: 'david', jm: 'Own', gh: '' },
        { id: 'max', jm: 'Other', gh: '' }]; });
      D.nastavGh('david', 'zkouska-david');
      D.nastavGh('max', 'zkouska-max');
    });

    // Soubor jde na volnoběhu, tak se na něj počká.
    const nacteno = await p.waitForFunction(() => window.Etalon.zvenku.tym().kdy !== '',
      null, { timeout: 15000 }).then(() => true).catch(() => false);
    if (!nacteno) {
      chyby.push('CHYBA: /tym.json se do appky nenačetl a průchod nad daty z GitHubu nemá nad čím zkoušet');
      return;
    }

    // ------------------------------------------------------------
    // SEO, vlna 18 (docs/41-vlna18.md, 3.3, S8 a S9; předání D6b).
    // Čtečka v app.js jde pro /seo.json na volnoběhu spolu s /tym.json
    // (requestIdleCallback s timeoutem 4000 ms); server výš ho vrací
    // podle seo.varianta a počítá dotazy, takže se dá zkusit obojí,
    // co má čtečka umět: cizí verzi zahodit celou a z verze 1 pustit
    // dál jen to, co smí na displej. Čísla jsou z běhu dráhy D6b touž
    // cestou (scratchpad/wf/D6b/seo-cteni5.log:1 až 18, 15 ověření,
    // 0 selhání) a tady se jen znovu ověřují.
    // ------------------------------------------------------------
    const cekej = async (fn, ms) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if (await fn()) return true;
        await p.waitForTimeout(100);
      }
      return false;
    };
    const OTISK_WEB = otiskWebu('web.test');

    await zkusTymSam('seo-cteni: veřejný feed načte pouze allowlist a raw CRM audit vůbec nežádá', async () => {
      const dorazil = await cekej(async () => seo.verejnych >= 1, 15000);
      const r = await p.evaluate(() => {
        const stav = window.Etalon.seoPublicFeed.get();
        const legacy = window.Etalon.zvenku.seo();
        const text = JSON.stringify({ stav, legacy });
        const findings = legacy.weby.flatMap(web => web.nalezy || []);
        return { status: stav.status, snapshot: stav.snapshot, legacy,
          raw: /canonical míří|web\.test|padly\.test|mail@|000 000 000/.test(text) ||
            findings.some(finding => finding.cesta !== '' || finding.oprava !== '' || finding.text !== finding.kod) };
      });
      if (!dorazil) throw new Error('čtečka se na /seo-public.json nezeptala, dotazů ' + seo.verejnych);
      if (seo.dotazu !== 0) throw new Error('soukromý /seo.json byl načten, dotazů ' + seo.dotazu);
      if (r.status !== 'ready' || !r.snapshot || r.snapshot.site_id !== 'dsak-tech' ||
          r.snapshot.canonical_url !== 'https://www.dsak.tech/' || r.legacy.weby.length !== 1 || r.raw)
        throw new Error('veřejný allowlist nebo legacy adaptér: ' + JSON.stringify(r));
      return 'public dotazů ' + seo.verejnych + ', raw dotazů 0, jen dsak.tech aggregate';
    });

    await zkusTymSam('seo-cteni: návrat sítě obnoví veřejný feed bez soukromých cest a nálezových textů', async () => {
      const pred = seo.verejnych;
      await p.evaluate(() => window.dispatchEvent(new Event('online')));
      const dorazil = await cekej(async () => seo.verejnych > pred, 15000);
      if (!dorazil) throw new Error('opakovaný veřejný dotaz nepřišel, dotazů ' + seo.verejnych);
      const r = await p.evaluate(() => {
        const s = window.Etalon.zvenku.seo(), w = s.weby[0] || {};
        // Kanonický vstup, který appka sama čte: vestavěné osivo seoPublicOsivo
        // i soubor /seo-public.json nesou stejné skóre. Brána nehlásí cizí číslo,
        // ale ověřuje, že se po obnovení sítě vrátilo právě to vstupní.
        const vstupniSkore = window.Etalon.seoPublicOsivo.score;
        return { webu: s.weby.length, skore: w.skore, vstupniSkore, stranek: w.stranek,
          text: JSON.stringify(s), stav: window.Etalon.seoPublicFeed.get().status };
      });
      if (seo.dotazu !== 0 || r.webu !== 1 || r.skore !== r.vstupniSkore || r.stranek !== 29 || r.stav !== 'ready' ||
          /web\.test|padly\.test|canonical míří|"cesta":"\//.test(r.text))
        throw new Error('veřejný model po online: ' + JSON.stringify(r) + ', raw ' + seo.dotazu);
      return 'public dotazů ' + seo.verejnych + ', raw 0, skóre ' + r.vstupniSkore + ' podle kanonického vstupu, 29 stránek';
    });

    await zkusTymSam('karta kpSeo nikdy nepřipojí veřejný dsak report k jinému klientskému webu', async () => {
      await p.evaluate(() => window.__projdiOtevriKlientPlus('k2'));
      await p.waitForTimeout(500);
      const k2 = await p.evaluate(() => {
        const el = document.querySelector('.view[data-view="klient-plus"] [data-p="kpSeo"]');
        return { text: el ? el.innerText.replace(/\s+/g, ' ').trim() : '',
          gauges: el ? el.querySelectorAll('.q-cifernik').length : -1,
          details: el ? el.querySelectorAll('[data-seo-detail]').length : -1 };
      });
      if (!k2.text.includes('Web not in the last SEO run') || k2.gauges !== 0 || k2.details !== 0 ||
          /canonical|T05|S01|O01|dsak\.tech/.test(k2.text))
        throw new Error('cizí klient dostal veřejný audit: ' + JSON.stringify(k2));
      if (seo.dotazu !== 0) throw new Error('karta načetla raw /seo.json, dotazů ' + seo.dotazu);
      return 'web.test bez auditu, 0 číselníků/detailů, raw dotazů 0';
    });

    await zkusTymSam('SEO přehled Radaru otevře audit existujícího klienta', async () => {
      await p.evaluate(() => {
        // Předchozí kpSeo úkon nechal klient-plus ručně vykreslený s .on;
        // bez sundání by cizí vrstva překrývala klik na Radar.
        document.querySelectorAll('.view.on').forEach(v => v.classList.remove('on'));
        window.Etalon.app.jdi('radar');
      });
      // D75: jdi píše hash, React se překreslí až po hashchange, proto se
      // na vykreslený pracovní prostor Radaru počká dřív, než se měří.
      await p.waitForFunction(() => !!document.querySelector(
        '[data-ui="vision-app-shell"][data-route="radar"] [data-ui="app-content"] [data-view="radar"]'));
      const veSkupine = await p.evaluate(() => {
        const seo = document.querySelector('[data-ui="vision-app-shell"][data-route="radar"] ' +
          '[data-ui="app-content"] [data-view="radar"] [data-p="bokSeo"]');
        return seo && seo.parentElement.dataset.p === 'bokZvenku' && !seo.classList.contains('deska-bok');
      });
      if (!veSkupine) throw new Error('SEO rozdělilo mřížku Radaru do další samostatné desky');
      const tlacitko = p.locator('[data-ui="vision-app-shell"][data-route="radar"] ' +
        '[data-ui="app-content"] [data-view="radar"] [data-p="rdSeo"] ' +
        '[data-akce="rdSeoKlient"][data-id="k2"]');
      await tlacitko.waitFor({ state: 'visible', timeout: 5000 });
      await tlacitko.click();
      const kam = await p.evaluate(() => ({ pohled: window.Etalon.app.aktualni, id: window.Etalon.app.arg }));
      // Legacy mapa přesměruje klient-plus na klienti (app.js:1032): je to
      // táž obrazovka klienta, jen pod svým skutečným názvem v appce.
      if (kam.pohled !== 'klienti' || kam.id !== 'k2') throw new Error('navigace ' + JSON.stringify(kam));
      return 'Radar -> klienti (legacy klient-plus) k2';
    });

    await zkusTymSam('karta kpSeo: klient bez webu nese prázdný stav s polem a pole uloží jen rozpoznaný web', async () => {
      await p.evaluate(() => window.__projdiOtevriKlientPlus('k1'));
      await p.waitForTimeout(500);
      const pred = await p.evaluate(() => {
        const el = document.querySelector('.view[data-view="klient-plus"] [data-p="kpSeo"]');
        const b = el.querySelector('.prazdno b');
        return { prazdno: b ? b.textContent : null, pole: !!el.querySelector('input[data-pole="kpSeoWeb"]') };
      });
      if (pred.prazdno !== 'No web on file' || !pred.pole) throw new Error('prázdný stav ' + JSON.stringify(pred));
      const zapis = await p.evaluate(() => {
        const vstup = () => document.querySelector('.view[data-view="klient-plus"] input[data-pole="kpSeoWeb"]');
        const D = window.Etalon.data;
        let i = vstup();
        i.value = 'nic';
        i.dispatchEvent(new Event('change', { bubbles: true }));
        const poNic = D.klient('k1').web;
        i = vstup();
        i.value = 'WWW.Jiny.TEST/cesta';
        i.dispatchEvent(new Event('change', { bubbles: true }));
        return { poNic, poWebu: D.klient('k1').web };
      });
      if (zapis.poNic !== '') throw new Error('nerozpoznaný web se uložil jako ' + JSON.stringify(zapis.poNic));
      if (zapis.poWebu !== 'https://www.jiny.test') throw new Error('web se uložil jako ' + JSON.stringify(zapis.poWebu));
      await p.waitForTimeout(500);
      // Po uložení webu se otisk počítá znovu; legacy root ho musí dostat
      // výslovně, protože aktivní zůstává 'klienti'.
      await p.evaluate(() => window.__projdiCekayOtisk());
      const veta = await p.evaluate(() => {
        const b = document.querySelector('.view[data-view="klient-plus"] [data-p="kpSeo"] .prazdno b');
        return b ? b.textContent : null;
      });
      if (veta !== 'Web not in the last SEO run') throw new Error('po zápisu webu karta říká ' + JSON.stringify(veta));
      return 'No web on file s polem; "nic" se neuložilo, WWW.Jiny.TEST/cesta jako https://www.jiny.test, karta: Web not in the last SEO run';
    });

    await zkusTymSam('karta kpSeo: bez klienta i cizí web mají bezpečný prázdný stav', async () => {
      await p.evaluate(() => window.__projdiOtevriKlientPlus(null));
      await p.waitForTimeout(400);
      const bez = await p.evaluate(() => {
        const b = document.querySelector('.view[data-view="klient-plus"] [data-p="kpSeo"] .prazdno b');
        return b ? b.textContent : null;
      });
      if (bez !== 'No client selected') throw new Error('bez klienta: ' + JSON.stringify(bez));
      await p.evaluate(() => {
        window.Etalon.data.zmen(d => { d.klienti.forEach(k => { if (k.id === 'k3') k.web = 'https://padly.test'; }); });
        window.__projdiOtevriKlientPlus('k3');
      });
      await p.waitForTimeout(500);
      const k3 = await p.evaluate(() => {
        const el = document.querySelector('.view[data-view="klient-plus"] [data-p="kpSeo"]');
        const b = el && el.querySelector('.prazdno b');
        return { title: b ? b.textContent : null, text: el ? el.innerText : '' };
      });
      if (k3.title !== 'Web not in the last SEO run' || /Site did not respond|Run \d{4}/.test(k3.text))
        throw new Error('cizí web dostal stav neveřejného auditu: ' + JSON.stringify(k3));
      return 'No client selected; padly.test: Web not in the last SEO run';
    });

    await zkusTym('čtečka tym.json drží zákryt týdnů lidí s kořenovými', () => {
      const t = window.Etalon.zvenku.tym();
      if (t.tydny.length !== 5) return false;
      const david = t.lide[0], cizi = t.lide[2];
      if (!david || david.tydny.length !== 5) return false;
      if (!david.tydny.every((x, i) => x.od === t.tydny[i].od)) return false;
      // Účet s rozbitým týdnem nesmí dostat pruh na jiném počtu
      // sloupců: čtečka vrací prázdno, ne posunuté týdny.
      if (!cizi || cizi.tydny.length !== 0) return false;
      return t.lide.length + ' účty, zákryt drží, rozbitému zůstalo prázdno';
    });

    await p.evaluate(() => window.Etalon.app.jdi('github'));
    await p.waitForTimeout(420);

    await zkusTym('obrazovka GitHub kreslí data: hero s aria, lidé, tři významy nuly', () => {
      const el = document.querySelector('.view[data-view="github"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      if (q('telo').hidden || !q('prazdno').hidden) return false;
      const hero = q('hero');
      if (hero.dataset.odo !== '105') return false;
      // Odometr rozkládá číslo na kotouče a odečítač by je četl po
      // jednom, popisek musí říct hodnotu funkčně.
      // Appka jde od 21. srpna anglicky (docs/20-upgrade.md, rozhodnutí 5).
      if (hero.getAttribute('aria-label') !== '105 commits') return false;
      if (el.querySelectorAll('[data-p="lide"] .clovek').length !== 3) return false;
      // Pruh jen pro účty v zákrytu, rozbitý účet je bez pruhu.
      if (el.querySelectorAll('[data-p="lide"] [data-pruh]').length !== 2) return false;
      const repa = el.querySelectorAll('[data-p="repa"] .item');
      if (repa.length !== 3) return false;
      const texty = [...repa].map(r => r.textContent);
      // CO TU STÁLO DO 21. SRPNA: podřádek "3 100 řádků přidáno, 940
      // ubráno" a věta "teprve počítá" u každého řádku zvlášť. Objem
      // je pryč z přehledu za repozitář a je JMÉNO VLEVO, JEDNO ČÍSLO
      // VPRAVO (72-github.js, radekRepa); stav bezStatistiky se od ok
      // v tomhle seznamu neliší, řádky komentuje jen vetaPocita pod
      // grafem. Zbývá jméno, počet commitů, a u nedosaženého
      // repozitáře slovo unreachable místo čísla.
      if (!texty[0].includes('zkouska/web') || !texty[0].includes('62')) return false;
      if (!texty[1].includes('zkouska/api') || !texty[1].includes('43')) return false;
      if (!texty[2].includes('zkouska/mobil') || !texty[2].includes('unreachable')) return false;
      if (!repa[2].classList.contains('dira')) return false;
      return 'hero 105 s aria, 3 účty a 2 pruhy, repa web/api/mobil';
    });

    await zkusTym('přepínač Commity/Řádky přehodí graf i věty', () => {
      const el = document.querySelector('.view[data-view="github"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      const radky = el.querySelector('[data-akce="rezim"][data-id="radky"]');
      radky.click();
      if (el.dataset.rezim !== 'radky') return false;
      if (radky.getAttribute('aria-pressed') !== 'true') return false;
      // CO TU STÁLO DO 21. SRPNA: slot vetaRadky s větou o tom, že se
      // počítají jen řádky z výchozí větve. Byla to věta o větvi, tedy
      // přesně ten text, který David označil za zbytečný, a slot s ní
      // zanikl (72-github.js:848). vetaPocita zůstává, protože neopisuje
      // číslo vedle sebe, jen říká, že je nižší, než jaká je pravda.
      // bezStatistiky v souboru je, takže se v poloze Řádky jmenuje.
      if (q('vetaPocita').hidden) return false;
      // Šrafovaný díl ubraných řádků dostal výšku.
      const ub = [...q('sloupce').querySelectorAll('i.ub')]
        .some(i => parseInt(i.style.height, 10) > 0);
      if (!ub) return false;
      el.querySelector('[data-akce="rezim"][data-id="commity"]').click();
      if (el.dataset.rezim !== 'commity') return false;
      return 'Řádky i zpět, věty a šrafování sedí';
    });

    await zkusTym('mřížka příspěvků kreslí rok po dnech, nula je vlastní stupeň', () => {
      const el = document.querySelector('.view[data-view="github"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      if (q('mujRok').hidden || !q('vyzvaPripoj').hidden) return '!Můj rok je schovaný nebo svítí výzva k připojení';

      const puvodni = window.Etalon.data.db.github;
      const posledni = puvodni.pocty.slice(-365);
      const orez = Math.max(0, puvodni.pocty.length - 365);
      const ocekavaneOd = new Date(new Date(puvodni.od + 'T00:00:00Z').getTime() + orez * 86400000).toISOString().slice(0, 10);
      const s = window.Etalon.mrizka.snimek();
      if (s.pocty.length !== 365 || s.od !== ocekavaneOd || JSON.stringify(s.pocty) !== JSON.stringify(posledni)) return '!365-day window includes data outside its range';
      // Hero je součet z pole pocty, ne uložené číslo: kdyby se ta dvě
      // čísla rozešla, obrazovka by lhala o vlastní práci.
      const soucet = s.pocty.reduce((a, b) => a + b, 0);
      if (q('rokCelkem').dataset.odo !== String(soucet)) return '!hero má ' + q('rokCelkem').dataset.odo + ', součet pole je ' + soucet;
      // Appka jde od 21. srpna anglicky (docs/20-upgrade.md, rozhodnutí 5).
      if (q('rokCelkem').getAttribute('aria-label') !== soucet + ' contributions over 365 recorded days') return '!aria hera zní ' + q('rokCelkem').getAttribute('aria-label');

      const svg = q('mrizka').querySelector('svg.mrizka');
      if (!svg) return '!mřížka nemá svg';
      // Jedna buňka na každý den okna, ani o jednu víc: den navíc by
      // posunul celý rastr a mřížka by ukazovala jiné dny než data.
      const bunky = svg.querySelectorAll('rect');
      if (bunky.length !== s.pocty.length) return '!buněk ' + bunky.length + ', dnů v poli ' + s.pocty.length;
      const ocekavaneDo = new Date(new Date(s.od + 'T00:00:00Z').getTime() + 364 * 86400000).toISOString().slice(0, 10);
      if (!bunky[0].getAttribute('data-bublina').startsWith(ocekavaneOd + '\n') || !bunky[364].getAttribute('data-bublina').startsWith(ocekavaneDo + '\n')) return '!calendar boundary dates do not match its data';
      if (q('rokDnyTabulka').children.length !== 365) return '!daily table does not contain exactly 365 recorded days';
      // Nula je vlastní stupeň, ne nejsvětlejší z ostatních.
      const nula = [...bunky].filter(r => r.classList.contains('u0')).length;
      const prazdnych = s.pocty.filter(n => n === 0).length;
      if (nula !== prazdnych) return '!buněk u0 ' + nula + ', nul v poli ' + prazdnych;
      // Pět místních hodnot ověří všech pět tříd bez změny strukturálního fixture.
      const zkusebniHost = document.createElement('div');
      zkusebniHost.innerHTML = window.Etalon.mrizka.svg({
        pocty: [0, 1, 2, 3, 4], od: '2026-10-04', zdroj: 'repo', celkem: 10
      }, [1, 2, 3, 4]);
      const zkusebniBunky = [...zkusebniHost.querySelectorAll('rect')];
      const zkusebniTridy = new Set(zkusebniBunky.map(r => r.getAttribute('class')));
      const chybiStupne = [0, 1, 2, 3, 4].filter(u => !zkusebniTridy.has('u' + u));
      if (zkusebniBunky.length !== 5 || chybiStupne.length) {
        return '!syntetická mřížka neobsahuje všech 5 stupňů: ' + [...zkusebniTridy].join(', ');
      }
      // Popisky měsíců se nesmí vysypat za pravý okraj mřížky.
      const sirka = svg.viewBox.baseVal.width;
      const ven = [...svg.querySelectorAll('text')]
        .filter(t => t.getBBox().x + t.getBBox().width > sirka + 0.5);
      if (ven.length) return '!za pravý okraj mřížky (' + sirka + ') leze ' + ven.length + ' popisků: ' + ven.map(t => t.textContent + ' do ' + Math.round(t.getBBox().x + t.getBBox().width)).join(', ');

      // Odvozená čísla se počítají z pole, ne z dat.
      let nej = 0, ted = 0;
      s.pocty.forEach(n => { if (n > 0) { ted++; if (ted > nej) nej = ted; } else ted = 0; });
      if (q('rokSerie').textContent !== String(nej)) return '!série je ' + q('rokSerie').textContent + ', spočteno ' + nej;
      if (q('rokDnu').textContent !== String(s.pocty.filter(n => n > 0).length)) return '!dnů je ' + q('rokDnu').textContent + ', spočteno ' + s.pocty.filter(n => n > 0).length;

      // Tři významy nuly platí i v Mém roce. CO TU STÁLO DO 21. SRPNA:
      // "62 commitů, 3 100 řádků přidáno, 940 ubráno" na řádek. Zbylo
      // jméno a JEDNO číslo (72-github.js, radekMehoRepa); bezStatistiky
      // se od ok v tomhle seznamu neliší, commity v tom stavu platí.
      const radky = [...q('rokRepa').querySelectorAll('.row')].map(r => r.textContent);
      if (radky.length !== 3) return false;
      if (!/unreachable/.test(radky[2])) return false;
      return bunky.length + ' buněk, ' + nula + ' prázdných, série ' + nej;
    });


    await zkusTym('hero týmu se zmenší, když je na desce Můj rok', () => {
      const el = document.querySelector('.view[data-view="github"]');
      // Dvě stejně velká čísla vedle sebe se hádají o to, které je
      // hlavní. Se snímkem je hlavní Můj rok, tým jde na .hero.sm.
      if (!el.querySelector('[data-p="hero"]').classList.contains('sm')) return false;
      if (el.querySelector('[data-p="rokCelkem"]').classList.contains('sm')) return false;
      // Předěl s nadpisem týmu je vidět jen tehdy, když pod ním tělo
      // týmu doopravdy je.
      if (el.querySelector('[data-p="predelTym"]').hidden) return false;
      return 'tým na .hero.sm, Můj rok v plné velikosti, předěl stojí';
    });

    await zkusTym('token nikdy neodejde se zálohou a odhlášení ho doopravdy smaže', () => {
      const G = window.Etalon.gh;
      if (!G) return false;
      const id = window.Etalon.data.ja();
      G.uloz(id, 'ghp_zkouska_nikdy_do_zalohy', 'ucet-a');
      if (!G.pripojen(id) || G.ucet(id) !== 'ucet-a') return false;

      // Tohle je celý důvod, proč trezor bydlí mimo zálohu. Záloha je
      // soubor, který si člověk stáhne a pošle dál; token v ní by
      // odešel s ní a platil by dál. Od 27. září 2026 (migrace
      // 20260927030000) token navíc leží v databázi, ve Vaultu pod
      // vlastníkem z auth.uid(), aby byl po přihlášení na každém
      // zařízení. To je JINÉ místo než záloha, a tenhle test pořád
      // platí: do exportu se token nesmí dostat.
      const zaloha = window.Etalon.data.export();
      if (zaloha.indexOf('ghp_zkouska_nikdy_do_zalohy') >= 0) return false;
      if (zaloha.indexOf('etalon-gh') >= 0) return false;

      // A obrácený směr: import cizí zálohy nesmí umět token podstrčit.
      const podvrh = JSON.parse(zaloha);
      podvrh.github = { token: 'ghp_podvrzeny', verze: 1 };
      window.Etalon.data.import(JSON.stringify(podvrh));
      if (G.token(id) !== 'ghp_zkouska_nikdy_do_zalohy') return false;

      G.smaz(id);
      if (G.pripojen(id) || G.token(id) !== '') return false;
      if (localStorage.getItem('etalon-gh')) return false;
      return 'v záloze není, import ho nepodstrčí, odhlášení maže i klíč';
    });

    await p.evaluate(() => window.Etalon.app.jdi('pripojeni'));
    await p.waitForTimeout(420);

    await zkusTym('Připojení: obě polohy, podrobnost za ťuknutím, token se nevypisuje', () => {
      const el = document.querySelector('.view[data-view="pripojeni"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      const G = window.Etalon.gh;
      const id = window.Etalon.data.ja();

      // Odhlášená poloha: výzva, pole a jedno vystouplé tlačítko.
      if (q('odpojeno').hidden || !q('pripojeno').hidden) return false;
      const pole = el.querySelector('[data-pole="token"]');
      if (!pole || pole.type !== 'password') return false;

      // Podrobnost je za ťuknutím, ale věta o tom, co se odesílá, ne.
      const polozka = el.querySelector('[data-akce="podrobnost"]');
      if (!q('podrobnostVypis').hidden) return false;
      polozka.click();
      if (q('podrobnostVypis').hidden) return false;
      if (polozka.getAttribute('aria-expanded') !== 'true') return false;
      polozka.click();
      if (!q('podrobnostVypis').hidden) return false;

      // Seznam lidí je vidět v obou polohách: je to odpověď na otázku,
      // kdo z nás už se připojil.
      const lidi = q('kdoSeznam').querySelectorAll('.row');
      if (lidi.length !== window.Etalon.data.lide().length) return false;

      // Připojená poloha. Trezor se plní přímo, síť tady není.
      G.uloz(id, 'ghp_prubeh', 'ucet-a');
      window.Etalon.app.prekresli();
      if (q('pripojeno').hidden || !q('odpojeno').hidden) return false;
      if (q('ucet').textContent !== 'ucet-a') return false;
      if (q('snimek').hidden) return false;

      // Token se z obrazovky nedá přečíst, ani zkrácený.
      if (el.innerText.indexOf('ghp_') >= 0) return false;
      if (el.innerText.indexOf('prubeh') >= 0) return false;

      // Odhlášení maže token i snímek, jinak by po něm na desce
      // zůstala čísla z cizího účtu.
      el.querySelector('[data-akce="odhlas"]').click();
      if (G.pripojen(id)) return false;
      if (window.Etalon.data.db.github) return false;
      if (q('odpojeno').hidden) return false;
      return lidi.length + ' lidí, token se nevypisuje, odhlášení maže token i snímek';
    });

    await p.evaluate(() => window.Etalon.app.jdi('github'));
    await p.waitForTimeout(420);

    await zkusTym('bez snímku ukáže GitHub výzvu k připojení, ne prázdno', () => {
      const el = document.querySelector('.view[data-view="github"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      // Snímek smazalo odhlášení v předchozím úkonu.
      if (!q('mujRok').hidden || q('vyzvaPripoj').hidden) return false;
      // Tělo týmu ze souboru zůstává, takže prázdno se nekreslí: dvě
      // značky se dvěma větami o prázdnu ze zbytku obrazovky nezmizí.
      if (q('telo').hidden || !q('prazdno').hidden) return false;
      if (!q('predelTym').hidden) return false;
      // Hero se vrátilo do plné velikosti, když už nemá s čím soupeřit.
      if (q('hero').classList.contains('sm')) return false;
      const kam = q('vyzvaPripoj').querySelector('[data-go]');
      if (!kam || kam.dataset.go !== 'pripojeni') return false;
      return 'výzva místo mřížky, tělo týmu stojí, hero zpátky velké';
    });

    await zkusTym('cíle dotyku na GitHubu drží 44 bodů', () => {
      // D75: dřívější selector .view[data-view="github"] mířil do skrytého
      // legacy DOM. React workspace má jediný cíl dotyku, tlačítko připojení;
      // režim a fronta už v React GitHubu neexistují. Měří se jeho skutečná
      // krabice, laťka 44 bodů i filtr viditelnosti zůstávají.
      const el = document.querySelector('[data-ui="vision-app-shell"][data-route="github"] ' +
        '[data-ui="app-content"] [data-view="github"]');
      if (!el) throw new Error('React pohled GitHub se nevykreslil');
      const cile = [...el.querySelectorAll('[data-akce="pripojit"]')]
        .filter(c => !c.checkVisibility || c.checkVisibility());
      if (!cile.length) return false;
      const male = cile.map(c => c.getBoundingClientRect())
        .filter(r => r.width < 44 || r.height < 44);
      return male.length === 0 ? cile.length + ' cílů, všechny aspoň 44 bodů' : false;
    });

    await zkusTym('fronta PR se otevře ťuknutím i jedním Enterem', () => {
      const el = document.querySelector('.view[data-view="github"]');
      // .item, NE holy [data-akce]: od vlny 16 stoji nad deskou nabidka
      // (q-menu-lista) a jeji polozka nese TYZ data-akce="fronta"
      // schvalne, aby o jedne fronte nevznikly dve pravdy (modul ji
      // preposila na radek v boku, 72-github.js). V poradi DOM je ale
      // polozka nabidky driv, takze by tahle zkouska merila ji a ne
      // radek, ktery ma nest stav aria-expanded. Selektor je proto
      // presny na radek, jako ho ma i modul.
      const radek = el.querySelector('.item[data-akce="fronta"][data-id="pr"]');
      const vypis = el.querySelector('[data-p="prVypis"]');
      if (!radek || !vypis || !vypis.hidden) return false;
      const enter = () => radek.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      // Klávesnici obsluhuje rám syntetizovaným klikem. Jeden Enter
      // otevře, druhý zavře; druhá obsluha v modulu by frontu otevřela
      // a hned zavřela a z klávesnice by se nedala otevřít vůbec.
      enter();
      if (vypis.hidden || radek.getAttribute('aria-expanded') !== 'true') return false;
      enter();
      if (!vypis.hidden || radek.getAttribute('aria-expanded') !== 'false') return false;
      radek.click();
      if (vypis.hidden) return false;
      // V rozbalení jsou odkazy ven jen https na GitHub a podtržení
      // nese informaci "dá se ťuknout" i bez hoveru.
      const odkazy = [...vypis.querySelectorAll('a.txt')];
      if (odkazy.length !== 5) return false;
      if (!odkazy.every(a => a.href.indexOf('https://github.com/') === 0)) return false;
      if (getComputedStyle(odkazy[0]).textDecorationLine !== 'underline') return false;
      radek.click();
      if (!vypis.hidden) return false;
      return 'Enter jednou přepne, klik jednou přepne, 5 odkazů podtržených';
    });

    await p.evaluate(() => window.Etalon.app.jdi('report'));
    await p.waitForTimeout(420);

    await zkusTym('Report pod Já: pruh týdnů člověka a jen jeho sloučené PR', () => {
      const el = document.querySelector('.view[data-view="report"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      if (el.dataset.kdo !== 'ja') return false;
      // Pruh týdnů okna: pod Já týdny účtu vybraného člověka.
      const okno = q('okno');
      if (okno.hidden || okno.children.length !== 5) return false;
      const text = q('text').textContent;
      // Hlavička jmenuje jednoho člověka, tak v oddílu smí být jen
      // jeho PR z období: cizí PR #202 ani starý PR #303 tam nesmí.
      if (!text.includes('PR #101')) return false;
      if (text.includes('PR #202') || text.includes('PR #303')) return false;
      return 'okno 5 týdnů, sloučené jen vybraného člověka a za období';
    });

    await zkusTym('Report pod Všichni: kořenové týdny s tuší a sloučené všech', () => {
      const el = document.querySelector('.view[data-view="report"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      el.querySelector('[data-akce="kdo"][data-id="vsichni"]').click();
      if (el.dataset.kdo !== 'vsichni') return false;
      const okno = q('okno');
      if (okno.hidden || okno.children.length !== 5) return false;
      // Aspoň jeden týden protnutý obdobím reportu má plnou tuš.
      // Třída se jmenuje protnuty, ne hi: na obrazovce GitHub znamená hi
      // poslední týden, tady protnutý obdobím, a dvě obrazovky si nesmí
      // pod jedním jménem myslet dvě různé věci.
      if (!okno.querySelector('.bar.protnuty')) return false;
      const text = q('text').textContent;
      if (!text.includes('PR #101') || !text.includes('PR #202')) return false;
      if (text.includes('PR #303')) return false;
      // Appka jde od 21. srpna anglicky (docs/20-upgrade.md, rozhodnutí 5).
      if (!text.includes('COMMITS OVER') && !text.includes('COMMITS ON GITHUB')) return false;
      return 'okno 5 týdnů s tuší, sloučené obou, oddíl GitHubu stojí';
    });

    // Papír na malém telefonu. Report je obrazovka, jejímž smyslem je
    // text ke zkopírování, a papír je jediný pružný kus jejího
    // rozvržení: cokoli si přibere hlava, ubere z počtu vidět řádků.
    // Žádná jiná brána to nevidí, protože papír roluje sám v sobě a
    // přetečení plochy je tím pádem nula, i kdyby z něj zbyly dva
    // řádky. Přesně to se stalo: s hlavou po designovém balíku měl na
    // iPhonu SE 77 bodů, tedy necelé čtyři řádky z patnáctiřádkového
    // reportu. Laťka je osm řádků, tedy tolik, kolik unese oddíl
    // reportu i s nadpisem; řádek je 20 bodů, drží to CSS obrazovky
    // v .s-report .papir .text. Měří se nad daty z GitHubu, protože
    // tam je hlava nejvyšší, a v obou filtrech: Já a Všichni kreslí
    // jinak vysoké mikropopisky.
    await zkusTymSam('papír reportu unese na malém telefonu aspoň osm řádků', async () => {
      const RADEK = 20, LATKA = 8;
      await p.setViewportSize({ width: 375, height: 667 });
      await p.waitForTimeout(420);
      try {
        const potize = [];
        let nejmene = 999;
        for (const kdo of ['ja', 'vsichni']) {
          await p.evaluate(k => {
            const b = document.querySelector('[data-ui="vision-app-shell"][data-route="report"] ' +
              '[data-ui="app-content"] [data-view="report"] ' +
              '[data-akce="kdo"][data-id="' + k + '"]');
            if (b) b.click();
          }, kdo);
          await p.waitForTimeout(360);
          const vyska = await p.evaluate(() => {
            const pap = document.querySelector('[data-ui="vision-app-shell"][data-route="report"] ' +
              '[data-ui="app-content"] [data-view="report"].s-report .papir');
            return pap ? Math.round(pap.getBoundingClientRect().height) : 0;
          });
          const radku = Math.floor(vyska / RADEK);
          if (radku < nejmene) nejmene = radku;
          if (radku < LATKA) {
            potize.push('pod filtrem ' + kdo + ' jen ' + vyska + ' bodů, tedy ' + radku + ' řádků');
          }
        }
        if (potize.length) throw new Error(potize.join('; '));
        return 'na 375x667 nejmíň ' + nejmene + ' řádků';
      } finally {
        await p.setViewportSize({ width: 390, height: 844 });
        await p.waitForTimeout(320);
      }
    });

    await p.screenshot({ path: path.join(OUT, 'tym-github-' + skin.slice(5) + '.png') });
  } finally {
    await p.close().catch(() => {});
    await new Promise(r => server.close(r));
  }
}

// ============================================================
// PRÁZDNÁ APPKA
//
// Nejcennější zkouška v celém souboru. Appka se od přestěhování ukázky
// otevírá prázdná, tedy ve stavu, ve kterém ji uživatel po instalaci
// uvidí jako první, a ve kterém ji do teď nikdo neprošel. Osivo bývalo
// vždycky plné, takže se v prázdnu mohlo klidně schovávat dělení nulou
// nebo sáhnutí na první prvek pole, které žádný nemá.
//
// Chyba se tu nepozná pádem. Modul, který spadne, appku nepoloží: rám
// ho odchytí, obrazovce dá třídu rozbite a chybu pošle do konzole.
// Proto se hlásí obojí, konzole i třída, a k tomu obsah displeje: NaN
// a undefined nespadnou nikde, jen se tiše vytisknou jako údaj.
// ============================================================

async function prazdnaAppka(b, ukony) {
  const chyby = [];
  const potize = [];
  const p = await okno(b, chyby);
  await p.goto(ADRESA);

  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => potize.push('appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForFunction(() => window.__pouzitelna !== null, null, { timeout: 15000 })
    .catch(() => potize.push('displej zůstal prázdný, první obrazovka se nevykreslila'));
  await p.waitForSelector('#start', { state: 'detached', timeout: 15000 })
    .catch(() => potize.push('ukazatel .start nezmizel, úložiště se neozvalo'));

  const pouzitelna = await p.evaluate(() => window.__pouzitelna);

  // Že je appka doopravdy prázdná. Bez tohohle by se dal celý průchod
  // odbýt tím, že se data odněkud přece jen vzala, a zkouška by měřila
  // něco jiného, než co se tvrdí v jejím nadpisu.
  // Prázdná appka je osivo z data.js a nic jiného, takže je to jediné
  // místo, kde se dá zjistit, jaký tvar databáze appka doopravdy čeká.
  // Bere se odtud i proto, aby se dal porovnat s tvarem zkušebních dat:
  // dokud ukázka bydlela v souboru, srovnávalo je sestavení nad zdrojem,
  // a to je po jejím zrušení bezpředmětné.
  const stav = await p.evaluate(naradi => {
    const d = window.Etalon.data.db;
    const plne = Object.keys(d)
      .filter(k => Array.isArray(d[k]) && d[k].length && naradi.indexOf(k) < 0)
      .map(k => k + ' ' + d[k].length);
    return {
      plne: plne,
      klice: Object.keys(d).sort(),
      kliceNastaveni: Object.keys(d.nastaveni || {}).sort()
    };
  }, NARADI);
  if (stav.plne.length) {
    potize.push('appka není prázdná, data drží: ' + stav.plne.join(', '));
  }

  await odkliz(p, skin);

  // Výpočty nad prázdnou databází. Berou se všechny funkce datové
  // vrstvy, které se obejdou bez argumentu, protože ty se na obrazovkách
  // volají samy od sebe. Hlídá se pád i tichý nesmysl: NaN se nikde
  // neohlásí, jen se vytiskne jako částka.
  const vypocty = await p.evaluate(() => {
    const D = window.Etalon.data;
    const spatne = [];
    const najdi = (x, cesta, hloubka) => {
      if (hloubka > 6 || x === null || x === undefined) return null;
      if (typeof x === 'number') return Number.isFinite(x) ? null : cesta + ' = ' + x;
      if (typeof x !== 'object') return null;
      for (const k of Object.keys(x)) {
        const r = najdi(x[k], cesta + '.' + k, hloubka + 1);
        if (r) return r;
      }
      return null;
    };
    let kolik = 0;
    Object.keys(D).forEach(k => {
      const f = D[k];
      // Jen funkce bez argumentu. Ostatní se ptají na konkrétní zakázku
      // nebo klienta, a ti v prázdné appce nejsou, takže by se zkoušelo
      // něco jiného, než co se na prázdné obrazovce doopravdy počítá.
      if (typeof f !== 'function' || f.length !== 0) return;
      kolik++;
      try {
        const nesmysl = najdi(f(), k + '()', 0);
        if (nesmysl) spatne.push('výpočet nad prázdnem dal nesmysl: ' + nesmysl);
      } catch (e) {
        spatne.push('výpočet ' + k + '() nad prázdnem spadl: ' + e.message);
      }
    });
    return { kolik: kolik, spatne: spatne };
  });
  vypocty.spatne.forEach(x => potize.push(x));

  // Detaily bez id. V prázdné appce se na ně dá dojít z odkazu, který
  // po smazaném řádku zůstal, a musí to skončit prázdným stavem, ne
  // rozbitou obrazovkou.
  for (const v of ['zakazka', 'klient']) {
    await p.evaluate(v => window.Etalon.app.jdi(v, 'takova-neexistuje'), v);
    await p.waitForTimeout(260);
    const zle = await p.evaluate(() =>
      !!document.querySelector('.view.on.rozbite'));
    if (zle) potize.push('detail ' + v + ' s neznámým id se rozbil');
  }

  // Všechny pohledy, jeden po druhém, tak jak je zná sestavená appka.
  const pohledy = await pohledyVAppce(p);
  if (!pohledy.length) potize.push('v appce není jediný pohled, sestavení je rozbité');

  const nezname = pohledy.filter(v => POHLEDY.indexOf(v) < 0);
  const zmizele = POHLEDY.filter(v => pohledy.indexOf(v) < 0);
  const neznameNecekane = nezname.filter(v => POHLEDY_NAVIC.indexOf(v) < 0);
  if (zmizele.length) potize.push('registrované pohledy chybí v DOM: ' + zmizele.join(', '));
  if (neznameNecekane.length) potize.push('neočekávané pohledy v DOM: ' + neznameNecekane.join(', '));
  if (new Set(pohledy).size !== pohledy.length) potize.push('v DOM jsou duplicitní pohledy');

  for (const v of pohledy) {
    await otevriPohledProAudit(p, v, null);
    await p.waitForTimeout(260);

    const m = await p.evaluate(() => {
      const el = document.querySelector('.view.on');
      if (!el) return null;
      const s = el.querySelector('.screen');
      if (!s) return { bezObrazovky: true };
      const t = s.innerText.replace(/\s+/g, ' ').trim();
      return { rozbite: el.classList.contains('rozbite'), text: t };
    });
    if (v === 'klient') {
      const prazdnyDetail = await p.evaluate(() => {
        const root = document.querySelector('.view.on[data-view="klient"]');
        const prazdno = root && root.querySelector('[data-p="chybi"]');
        const telo = root && root.querySelector('[data-p="telo"]');
        return !!root && !!prazdno && !prazdno.hidden && !!telo && telo.hidden;
      });
      if (!prazdnyDetail) potize.push('legacy pohled klient nevykreslil prázdný stav');
    }

    if (!m) { potize.push('pohled ' + v + ' se nevykreslil, žádná obrazovka není na displeji'); await obnovPohledPoAudit(p, v); continue; }
    if (m.bezObrazovky) { potize.push('pohled ' + v + ' je bez .screen, obrazovka chybí'); await obnovPohledPoAudit(p, v); continue; }
    if (m.rozbite) { potize.push('pohled ' + v + ' se rozbil při kreslení, viz chybu v konzoli'); await obnovPohledPoAudit(p, v); continue; }
    // Prázdná appka není prázdná obrazovka. Každý pohled má nadpis
    // a prázdný stav, který řekne, co s tím, takže holý displej je vada.
    if (m.text.length < 12) { potize.push('pohled ' + v + ' zůstal holý, prázdný stav chybí'); }
    const nesmysl = m.text.match(NESMYSL);
    if (nesmysl) potize.push('pohled ' + v + ' píše na displej ' + nesmysl[0]);
    const fikce = m.text.match(FIKCE);
    if (fikce) potize.push('pohled ' + v + ' ukazuje vymyšlená data (' + fikce[0] + '), fikce se vrátila do sestavení');
    const zkusebni = m.text.match(ZKUSEBNI);
    if (zkusebni) potize.push('pohled ' + v + ' ukazuje zkušební data (' + zkusebni[0] + '), okna průchodů netěsní');

    await p.screenshot({ path: path.join(OUT, 'prazdna-' + v + '-' + skin.slice(5) + '.png') });
    await obnovPohledPoAudit(p, v);
  }

  // ------------------------------------------------------------
  // PRÁZDNÉ STAVY CRM, vlna 18 (předání D3 a D5). Zkouší se AŽ PO
  // obchůzce pohledů výš: úkon deníku si musí kartu založit sám
  // (D.novyKlient, jméno "Klient" je slovo, které pojmenovává pole)
  // a obchůzka hlídá, že na displeji prázdné appky žádné "Klient"
  // nestojí; kdyby karta vznikla dřív, hlásila by netěsnost oken.
  // Čísla: scratchpad/wf/D3/sonda-volat-4.log:2 (Home 0, věta, řádek
  // prazdny) a wf/D5/sonda-6.log (Today prázdno, deník 1 prvek
  // .prazdno a 0 řádků).
  // ------------------------------------------------------------
  async function zkusPrazdno(popis, fn) {
    try {
      const r = await fn();
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  await zkusPrazdno('prázdná appka: Today zachová daňový termín a prázdné sekce', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('prehled'));
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      // Legacy obrazovka Today je po odstranění React pláště prázdný root
      // (naměřeno 123 znaků v .stage). Měří se proto živý model
      // O.prehled.ctiModel() proti jeho zdrojům v datech. Počet termínů,
      // zakázek, záznamů i nálezů a oba směry kontroly zůstávají stejné.
      // D73: Today kreslí React workspace uvnitř shellu; navigace je v
      // horní liště a v mobilním docku shellu, ne v legacy .dock.
      const view = document.querySelector('[data-ui="vision-app-shell"][data-route="prehled"] [data-ui="app-content"] [data-view="prehled"][data-p="prehled"]');
      const navigace = document.querySelector('[data-ui="app-tabbar"] button, [data-ui="app-topbar"] button');
      if (!view || !navigace) throw new Error('Today React workspace se nevykreslil');
      const D = window.Etalon.data;
      const model = window.Etalon.obrazovky.prehled.ctiModel();
      const deadlines = [...model.deadlines.overdue, ...model.deadlines.today, ...model.deadlines.upcoming];
      const now = D.dnes();
      const limit = D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6));
      const plus = window.Etalon.kalendarPlus;
      const udalosti = (D.udalostiVse ? D.udalostiVse() : []).concat(
        plus && typeof plus.vse === 'function' ? plus.vse() : [],
        typeof D.mojeTerminy === 'function' ? D.mojeTerminy(6) : []
      ).filter(u => u && /^\d{4}-\d{2}-\d{2}$/.test(u.den || '') &&
        u.den <= limit && u.druh !== 'smlouva' && !(u.druh === 'slib' && u.pod !== 'open'));
      const ukoly = window.Etalon.ukoly && typeof window.Etalon.ukoly.dnes === 'function'
        ? window.Etalon.ukoly.dnes().filter(u => u && !u.deadline) : [];
      const zdroj = udalosti.map(u => String(u.id || '')).concat(ukoly.map(u => String(u.id || '')));
      const vModelu = deadlines.map(d => d.id);
      if (vModelu.length !== zdroj.length || zdroj.some(id => !vModelu.includes(id)) ||
          vModelu.some(id => !zdroj.includes(id))) {
        throw new Error('Today termíny nesedí s živými zdroji: model ' +
          vModelu.length + ', zdroj ' + zdroj.length);
      }
      // KAŽDÝ TERMÍN Z MODELU MUSÍ BÝT V ŽIVÉM ZDROJI, NIC VÍCE. Tvrzení o
      // konkrétním názvu sem patří jen tehdy, když tenhle termín v okně
      // šesti dnů doopravdy je: paušální záloha na daň padá na 20. den
      // měsíce, takže stojí v okně jen mezi 14. a 20. dnem. Větu psanou
      // nahlas proto dělá tohle: žádný termín z modelu se nesmí ztratit
      // a zdroj nesmí přinést termín, který model nezná. Tak se měří
      // pořád totéž, všechny dny v roce, a ne jen šest.
      const zive = D.zive().slice().sort((a, b) => {
        const x = a.termin || '9999-12-31', y = b.termin || '9999-12-31';
        return x < y ? -1 : (x > y ? 1 : String(a.nazev || '').localeCompare(String(b.nazev || '')));
      }).slice(0, 4).map(z => String(z.id || ''));
      const nezarazene = D.nezarazene().slice(0, 4).map(z => String(z.id || ''));
      const findings = D.nalezy();
      if (model.jobs.length !== zive.length || model.jobs.some(j => !zive.includes(j.id))) {
        throw new Error('Today neodpovídá živému počtu zakázek');
      }
      if (model.captures.length !== nezarazene.length ||
          model.captures.some(c => !nezarazene.includes(c.id))) {
        throw new Error('Today neodpovídá živému počtu nezpracovaných záznamů');
      }
      if (model.findings.length !== findings.length ||
          model.findings.some(f => !findings.some(n => n.id === f.id))) {
        throw new Error('Today neodpovídá živému počtu nálezů');
      }
      // Prázdné sekce už nemají React věty, které brána dřív četla. Legacy
      // model je nechá prázdnými poli a nic v nich nesmí být domyšleno.
      if (!model.jobs.length && D.zive().length) throw new Error('chybí prázdný stav zakázek');
      if (!model.captures.length && D.nezarazene().length) throw new Error('chybí prázdný stav Capture');
      if (!model.exceptions.length && !findings.length) {
        if (model.findings.length) throw new Error('chybí prázdný stav výjimek');
      }
      return deadlines.length + ' skutečný termín; ' + model.jobs.length +
        ' zakázek, ' + model.captures.length + ' Capture a ' + findings.length + ' nálezů';
    });
  });

  await zkusPrazdno('prázdná appka: poloha Today na Pending nese Nothing to call today', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('sliby'));
    await p.waitForTimeout(420);
    // D75: legacy .view.on je skrytý (appshell.css), hmatatelná je jen
    // poloha Today v React pracovním prostoru Slibů.
    await p.click('[data-ui="vision-app-shell"][data-route="sliby"] ' +
      '[data-ui="app-content"] [data-view="sliby"] ' +
      '[data-akce="poloha"][data-id="dnes"]');
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const el = document.querySelector('[data-ui="vision-app-shell"][data-route="sliby"] ' +
        '[data-ui="app-content"] [data-view="sliby"]');
      const pr = el.querySelector('[data-p="seznam"] .prazdno');
      const radku = el.querySelectorAll('[data-p="seznam"] .q-polozka').length;
      if (!pr || !/Nothing to call today/.test(pr.textContent)) throw new Error('prázdno: ' + (pr ? pr.textContent : 'není'));
      if (radku) throw new Error('v prázdné appce ' + radku + ' řádků fronty');
      return 'prázdno "Nothing to call today", 0 řádků';
    });
  });

  await zkusPrazdno('prázdná appka: People založí kartu a nabídne první aktivitu', async () => {
    const pred = await p.evaluate(() => window.Etalon.data.db.klienti.length);
    const id = await p.evaluate(() => window.Etalon.data.novyKlient({ jmeno: 'jmeno' }));
    if (!id) throw new Error('D.novyKlient kartu nezaložil');
    await p.evaluate(() => window.Etalon.app.jdi('klienti'));
    await p.waitForFunction(id => !!document.querySelector(
      '[data-ui="people-workspace"] [data-p="seznam"] [data-people-client-id="' + id + '"]'
    ), id);
    // D73: nový vztah se pozná podle řádku React kartotéky a podle počtu
    // v datech; deník profilu je založen prázdný a nabízí formulář prvního
    // záznamu. Žádný počet se nesnižuje.
    return p.evaluate(([id, pred]) => {
      const view = document.querySelector('[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]');
      const radek = view.querySelector('[data-p="seznam"] [data-people-client-id="' + id + '"]');
      const pocet = window.Etalon.data.db.klienti.length;
      if (pocet !== pred + 1) throw new Error('kartotéka má ' + pocet + ' karet místo ' + (pred + 1));
      radek.click();
      const profil = document.querySelector('[data-view="klient"][data-p="detail-klienta"][data-people-selected-id="' + id + '"]');
      const activityForm = profil?.querySelector('[data-people-activity-text]');
      // Osa klienta kreslí i záznam "Client added"; deník je jen její
      // aktivní část, tedy řádky druhu aktivita (data.js:5368).
      const historie = profil ? profil.querySelectorAll('[data-people-history="aktivita"]').length : -1;
      if (!activityForm) throw new Error('profil nenabízí zapsání první aktivity');
      if (historie !== 0) {
        throw new Error('nový klient má v deníku ' + historie + ' záznamů');
      }
      return 'nový řádek v kartotéce, počet ' + pocet + ', deník prázdný, formulář první aktivity dostupný';
    }, [id, pred]);
  });

  await p.close();
  return {
    pohledu: pohledy.length, vypoctu: vypocty.kolik, pouzitelna, potize, chyby,
    nezname, zmizele, klice: stav.klice, kliceNastaveni: stav.kliceNastaveni
  };
}

// ============================================================
// PRŮCHOD SE ZKUŠEBNÍMI DATY
// ============================================================

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();

  const chyby = [];
  const p = await okno(b, chyby);
  await nasadZkusebni(p, chyby);
  await p.goto(ADRESA);

  // Rám stojí hned, kreslí se z toho, co data.js přečetlo synchronně.
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForFunction(() => window.__pouzitelna !== null, null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: displej zůstal prázdný, obrazovka se nevykreslila'));
  const pouzitelna = await p.evaluate(() => window.__pouzitelna);

  // Ukazatel .start je jediné načítání v celé appce a odchází sám.
  // Dorovnání z IndexedDB přijde až po něm, takže tohle není start.
  await p.waitForSelector('#start', { state: 'detached', timeout: 15000 })
    .catch(() => chyby.push('CHYBA: ukazatel .start nezmizel, úložiště se neozvalo'));

  // Nasazení se musí potvrdit. Kdyby data nedorazila, průchod by dál
  // běžel nad prázdnou appkou a úkony by padaly na "nemám nad čím
  // počítat", což vypadá jako vada appky, a přitom je to vada průchodu.
  const nasazeno = await p.evaluate(() => ({
    zakazky: window.Etalon.data.db.zakazky.length,
    // Kolik řádků má který seznam. Vypisuje se v závěru běhu, protože
    // rozvržení se měří na řádcích a seznam, který se cestou vyprázdnil,
    // se jinak pozná až podle podivně krátké obrazovky.
    radku: Object.keys(window.Etalon.data.db)
      .filter(k => Array.isArray(window.Etalon.data.db[k]))
      .map(k => k + ' ' + window.Etalon.data.db[k].length),
    klice: Object.keys(window.Etalon.data.db).sort(),
    kliceNastaveni: Object.keys(window.Etalon.data.db.nastaveni || {}).sort(),
    chyba: window.__osivo || null
  }));
  if (nasazeno.chyba) chyby.push('CHYBA: ' + nasazeno.chyba);
  if (!nasazeno.zakazky) {
    chyby.push('CHYBA: zkušební data se nenasadila, appka běží prázdná a úkony nemají nad čím počítat');
  }

  await odkliz(p, skin);

  // Zakázka a oba klientské detaily potřebují živé ID, jinak obchůzka
  // změří prázdno. Průchod jim proto předá první živou zakázku a klienta.
  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null,
      'klient-plus': (D.db.klienti[0] || {}).id || null
    };
  });

  const radky = [];
  for (const v of POHLEDY) {
    if (jen && v !== jen) continue;
    await otevriPohledProAudit(p, v, ARG[v] || null);
    await p.waitForTimeout(420);
    /* Týž dojezd jako v obchůzce níž: P.najezd drží dětem pod ohybem
       plochy třídu .ceka a posun o 9 bodů a bez rolování je nepustí.
       Naměřeno na sestavené appce, 402 na 874: Home 8 čekajících
       bloků, Zakázky 3, Sliby 5, Report 1, Zápis 1, po dojedVse()
       nula. Kázeň elevace i rozpočet níž se tak měří v klidu.
       (Nález stavitele pohybu, druhá vlna, kolo 1.) */
    await p.evaluate(() => window.Etalon.app.dojedVse());
    await p.waitForTimeout(60);

    /* KÁZEŇ ELEVACE SE OD 20. SRPNA POČÍTÁ TADY A JE TO JEDINÁ BRÁNA
       NAD SKUTEČNOU GEOMETRIÍ TELEFONU. Nahradila rozpočet vyvýšené
       plochy, který tu stál do 19. srpna se stropem 18 procent.

       PROČ ROZPOČET SKONČIL. Doktrína se 20. srpna změnila na Davidovo
       výslovné přání (docs/03-design.md, oddíl ZMĚNA DOKTRÍNY):
       skeuomorfismus končí, nastupuje plochý minimalismus podle MUI
       a HeroUI. Rozpočet plochy měřil, jak velký kus displeje zabírají
       vyvýšené předměty, a stál na větě "na obrazovce je nejvýš jeden
       vystouplý předmět". V plochém systému je karta běžná stavební
       jednotka, ne výjimka, a ta otázka nemá odpověď.

       A nebyla to ztráta měření. Poslední běh před zrušením, tentýž
       viewport 390 na 844, skin Den: nejvýš Přihlášení 13,2 procenta,
       Radar 10,0, Hledání 6,4, Hromádka 4,0, GitHub 3,4; jedenáct
       obrazovek mělo nulu. Stropu 18 se nikdy nikdo nepřiblížil, takže
       ta brána za celý svůj život nechytila jediný nález.

       CO SE POČÍTÁ MÍSTO TOHO. Recepty stínu. Doktrína dovoluje pět
       úrovní elevace (0, 1, 4, 8, 24, viz preview/elevace.js) a nic
       mimo ně. Sloupec elevaci říká, kolik RŮZNÝCH receptů stínu na
       obrazovce stojí, sloupec mimo kolik z nich není na žebříku.
       Branou je až součet přes celou appku dole, ne jednotlivá
       obrazovka: tentýž recept stojí na deseti obrazovkách a desetkrát
       ohlásit jeden nález by jenom zašumělo výpis.

       ROHATKA, NE LAŤKA. Naměřeno 20. srpna: 23 různých receptů, než
       se povrch začal překreslovat, a 10 po prvním kroku přestavby.
       Nula je cíl, ne dnešní stav, a kdyby tu stála hned, spadla by
       brána na prvním běhu a nikdo by ji nespustil. Strop i jeho
       zdůvodnění drží konstanta STROP_MIMO v preview/elevace.js. */
    /* Dvě volání místo jednoho. Měření elevace bydlí v preview/elevace.js
       a do stránky se dostane jedině jako CELÁ funkce prvním argumentem
       p.evaluate: funkce se přes argument poslat nedá, Playwright do
       stránky posílá jenom data. Opisovat ji sem podruhé nepřipadá
       v úvahu, právě to sjednocení seznamů v srpnu opravovalo. */
    const e = (await p.evaluate(ZMER_ELEVACE,
      { koren: '.view.on .screen', zebrik: ELEVACE }))[0];
    const m = await p.evaluate(() => {
      const el = document.querySelector('.view.on .screen');
      if (!el) return null;
      const stage = el.querySelector('.stage');
      const dock = el.querySelector('.dock');
      let clear = null;
      if (stage) {
        const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
        const last = kids[kids.length - 1];
        if (last) clear = Math.round(stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom);
      }
      return {
        preteceni: stage ? Math.max(0, stage.scrollHeight - stage.clientHeight) : 0,
        nadListou: dock ? clear : null,
        prazdne: el.innerText.trim().length < 12,
        rozbite: el.closest('.view').classList.contains('rozbite')
      };
    });
    if (v === 'klient') {
      const legacy = await p.evaluate(() => {
        const root = document.querySelector('.view.on');
        const client = window.Etalon.data.db.klienti[0] || null;
        const profile = client && typeof window.Etalon.data.profilKlienta === 'function'
          ? window.Etalon.data.profilKlienta(client.id) : null;
        const actual = root?.querySelector('[data-p="jmeno"]')?.textContent.trim() || '';
        const host = root?.querySelector('[data-p="clProfil"]') || null;
        const svg = host?.querySelector('svg') || null;
        const details = host?.parentElement?.querySelector('.graf-tabulka') || null;
        const table = details?.querySelector('table.q-tabulka') || null;
        const expectedRows = profile && Array.isArray(profile.osy)
          ? profile.osy.map((osa, i) => [String(osa), profile.hodnoty[i] == null ? '' : String(profile.hodnoty[i])])
          : [];
        const rows = table ? [...table.querySelectorAll('tbody tr')].map(tr => [
          tr.querySelector('th')?.textContent || '', tr.querySelector('td')?.textContent || ''
        ]) : [];
        return {
          view: root?.dataset.view || '', expected: client?.jmeno || '', actual,
          chartVisible: !!host && !host.hidden && !!svg,
          role: svg?.getAttribute('role') || '', aria: svg?.getAttribute('aria-label') || '',
          tableTitle: details?.querySelector('summary')?.textContent.trim() || '', rows, expectedRows
        };
      });
      if (legacy.view !== 'klient' || !legacy.expected || legacy.actual !== legacy.expected) {
        chyby.push('CHYBA: registrovaný pohled klient se nevykreslil samostatně: ' + JSON.stringify(legacy));
      }
      if (!legacy.chartVisible || legacy.role !== 'img' ||
          !legacy.aria.includes('Scores range from 0 to 100')) {
        chyby.push('CHYBA: radar klienta nema pristupny popis nebo se nevykreslil: ' + JSON.stringify(legacy));
      }
      if (legacy.tableTitle !== 'Client profile scores (0 to 100)' ||
          !legacy.expectedRows.length || JSON.stringify(legacy.rows) !== JSON.stringify(legacy.expectedRows)) {
        chyby.push('CHYBA: tabulka radaru klienta neodpovida osam a hodnotam: ' + JSON.stringify(legacy));
      }
    }
    if (m) {
      m.elevaci = e ? e.receptu : 0;
      m.mimoZebrik = e ? e.mimoZebrik : 0;
      m.seznamMimo = e ? e.seznamMimo : [];
    }

    if (v === 'nastaveni') {
      const nazvy = await p.evaluate(() => [...document.querySelectorAll('.view.on .q-harmonika-hlava')]
        .map(button => button.getAttribute('aria-label') || button.innerText.trim()));
      const bezNazvu = nazvy.filter(nazev => !nazev);
      if (!nazvy.length || bezNazvu.length) {
        chyby.push('CHYBA: hlavicky nastaveni nemaji pristupne nazvy po vykresleni: ' + JSON.stringify(nazvy));
      }
    }
    if (v === 'zakazka') {
      const nazevZpet = await p.evaluate(() => {
        const button = document.querySelector('.view.on button.back');
        return button?.getAttribute('aria-label') || button?.innerText.trim() || '';
      });
      if (!nazevZpet) chyby.push('CHYBA: tlacitko zpet nema po vykresleni pristupny nazev');
    }
    if (m) {
      radky.push({ pohled: v, ...m });
      await p.screenshot({ path: path.join(OUT, 'app-' + v + '-' + skin.slice(5) + '.png') });
    } else {
      chyby.push('CHYBA: pohled ' + v + ' se nezobrazil');
    }
    await obnovPohledPoAudit(p, v);
  }

  // Zkouška úkonů: co appka doopravdy dělá, ne jen jak vypadá.
  const ukony = [];
  async function zkus(popis, fn) {
    try {
      const r = await p.evaluate(fn);
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  /** Úkon, který si s jedním p.evaluate nevystačí, protože musí obejít
      víc obrazovek. Hlásí se stejně jako zkus(), jen si obchůzku řídí
      sám. */
  async function zkusObchuzkou(popis, fn) {
    try {
      const r = await fn();
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  /** Obejde pohledy a na každém spustí měření v prohlížeči. Zásuvky se
      cestou vysunou, jinak by se do měření nedostalo nic, co v nich
      leží: v Settings je za čelem zásuvky deset páček a kotouč páčky
      skinu. Vysunuté zásuvky se po sobě zase zavřou, aby další úkon
      nezastihl obrazovku v jiném stavu, než v jakém ji našel.

      Argument měření smí být funkce. Měření, které si musí ke každé
      obrazovce přinést něco z Node, si to tak vyrobí až na místě:
      plochý režim tudy posílá snímek obrazovky, protože netextový
      kontrast se měří na vykreslených pixelech, ne na tokenech.

      Obrazovka, která má druhý režim, se měří v obou. Nabídka v úpravě
      je jiná obrazovka než rozcestník, přibývá v ní hlavička s HOTOVO,
      a právě tam se srazily dva cíle ťuknutí: dokud tam obchůzka
      nechodila, mohla si páčka brát body tlačítku HOTOVO a žádná brána
      to neviděla. */
  async function obejdi(pohledy, mereni, argument) {
    const kSobe = async () => (typeof argument === 'function' ? await argument() : argument);
    const sebrano = [];
    for (const v of pohledy) {
      // Dva detailní pohledy potřebují živé ID, jinak obchůzka změří prázdno.
      const id = ARG[v] || null;
      await otevriPohledProAudit(p, v, id);
      await p.waitForTimeout(320);
      // Příchod pod ohybem dojet, ne se ho dohadovat. P.najezd nasazuje
      // třídu .ceka dětem pod 90 procenty výšky plochy a drží je na
      // krytí 0 a o 9 bodů níž, dokud je IntersectionObserver nepustí.
      // Na telefonu 402 tak po příchodu čeká 5 bloků na Home, 3 na
      // Zakázkách, 3 na Slibech, 1 na Reportu a 1 na Zápisu; měřily by
      // se na krytí 0, tedy jako kontrast 1,00:1 a jako cíl dotyku
      // posunutý o 9 bodů. dojedVse() je smaže za 3 ms a nechá nula
      // běžících konečných animací, takže se měří klidový stav, ne
      // fáze příjezdu. (Nález stavitele pohybu, druhá vlna, kolo 1.)
      await p.evaluate(() => window.Etalon.app.dojedVse());
      await p.waitForTimeout(60);
      const zasuvek = await p.evaluate(() => {
        const d = [...document.querySelectorAll('.view.on .drawer:not(.ven) > .uchop')];
        d.forEach(u => u.click());
        return d.length;
      });
      if (zasuvek) await p.waitForTimeout(420);
      sebrano.push({ pohled: v, nalezy: await p.evaluate(mereni, await kSobe()) });
      if (zasuvek) {
        await p.evaluate(() => {
          document.querySelectorAll('.view.on .drawer.ven > .uchop').forEach(u => u.click());
        });
        await p.waitForTimeout(240);
      }
      const vUprave = await p.evaluate(() => {
        const u = document.querySelector('.view.on [data-akce="uprava"]:not([hidden])');
        if (!u) return false;
        u.click();
        return true;
      });
      if (vUprave) {
        await p.waitForTimeout(320);
        sebrano.push({ pohled: v + ' v úpravě', nalezy: await p.evaluate(mereni, await kSobe()) });
        await p.evaluate(() => {
          const h = document.querySelector('.view.on [data-akce="hotovo"]');
          if (h) h.click();
        });
        await p.waitForTimeout(320);
      }
      await obnovPohledPoAudit(p, v);
    }
    return sebrano;
  }

  // Runway je hlavní číslo stejnojmenné obrazovky. Bez zůstatku se nesmí spočítat,
  // s vyplněným zůstatkem musí být dvanáct měsíců a odpověď.
  await zkus('vyhled() vrátí dvanáct měsíců a runway', () => {
    const D = window.Etalon.data;
    const puvodni = D.db.nastaveni.zustatek;

    D.nastav('zustatek', 0);
    const bez = D.vyhled();
    if (bez.maZustatek || bez.runwayTydnu !== null || bez.runwayMesicu !== null) {
      D.nastav('zustatek', puvodni);
      return false;
    }

    D.nastav('zustatek', 120000);
    const s = D.vyhled();
    D.nastav('zustatek', puvodni);
    if (s.mesice.length !== 12 || !s.maZustatek) return false;
    // Runway je buď číslo týdnů s datem, nebo poctivé null ve významu
    // "do roka peníze nedojdou". Nula bez zůstatku by byla lež.
    const zna = s.runwayTydnu !== null;
    if (zna && !(s.doKdy instanceof Date)) return false;
    if (!zna && s.doKdy !== null) return false;
    return '12 měsíců, runway ' + (zna ? s.runwayTydnu + ' týdnů' : 'přes rok');
  });

  await zkus('terminovnik() vrátí povinnosti a aspoň jedna platí', () => {
    const D = window.Etalon.data;
    const t = D.terminovnik();
    const plati = t.filter(x => x.plati);
    if (!t.length || !plati.length) return false;
    // Co platí, musí stát nahoře: z toho plyne práce teď.
    if (!t[0].plati) return false;
    const uplny = t.every(x => x.co && x.koho && x.prodam && x.kdy);
    return uplny ? t.length + ' povinností, platí ' + plati.length : false;
  });

  await zkus('sjednaný paušál se projeví v pausalniPrijem()', () => {
    const D = window.Etalon.data;
    const z = D.peceBezPausalu()[0];
    if (!z) return false;
    const pred = D.pausalniPrijem();
    const predPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    // Stejná cesta, jakou jde karta klienta v 40-obchod.js. Částka je
    // táž jediná částka, jakou nesou zkušební data, ne nová vymyšlená.
    const pausal = D.db.zakazky[0].cena;
    D.zmen(d => { d.zakazky.forEach(x => { if (x.id === z.id) x.pausal = pausal; }); });
    const po = D.pausalniPrijem();
    const poPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    D.zmen(d => { d.zakazky.forEach(x => { if (x.id === z.id) x.pausal = 0; }); });
    return po === pred + pausal && poPipeline === predPipeline + 12
      ? po + ' Kč měsíčně, ' + poPipeline + ' plateb v pipeline' : false;
  });

  await zkus('predpoved() vrací šest měsíců a odděluje jisté od vážených', () => {
    const D = window.Etalon.data;
    const m = D.predpoved();
    if (m.length !== 6) return false;
    const sedi = m.every(x => x.castka === x.jiste + x.vazene && x.nazev && x.mesic);
    if (!sedi) return false;
    const jiste = m.reduce((a, x) => a + x.jiste, 0);
    const vazene = m.reduce((a, x) => a + x.vazene, 0);
    return '6 měsíců, jisté ' + jiste + ' a vážené ' + vazene;
  });

  await zkusObchuzkou('Today opens without hidden legacy-renderer errors', async () => {
    const before = chyby.length;
    await p.evaluate(() => window.Etalon.app.jdi('prehled'));
    await p.waitForFunction(() => window.Etalon.app.aktualni === 'prehled' &&
      !!document.querySelector('[data-ui="vision-app-shell"][data-route="prehled"] [data-ui="app-content"] [data-view="prehled"]'));
    await p.waitForTimeout(50);
    const routeErrors = chyby.slice(before);
    if (routeErrors.length) throw new Error(routeErrors.join('; '));
    return 'Legacy Today is mounted without console errors';
  });

  await zkus('Today orders real dates, unfiled capture and job next steps', () => {
    const D = window.Etalon.data;
    const model = window.Etalon.obrazovky.prehled.ctiModel();
    const now = D.dnes();
    const today = D.den(now);
    const limit = D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6));
    const groups = model.deadlines;
    const dated = groups.overdue.concat(groups.today, groups.upcoming);
    const ordered = items => items.every((item, index) =>
      !index || items[index - 1].date <= item.date);
    const expectedCaptures = D.nezarazene().slice(0, 4).map(item => item.id);
    const expectedJobs = D.zive().slice().sort((a, b) => {
      const x = a.termin || '9999-12-31';
      const y = b.termin || '9999-12-31';
      return x < y ? -1 : (x > y ? 1 : String(a.nazev || '').localeCompare(String(b.nazev || '')));
    }).slice(0, 4).map(item => item.id);
    const expectedExceptions = window.Etalon.ridic.alerty().map(item => item.text);

    if ('metrics' in model || 'revenue' in model) return false;
    if (groups.overdue.some(item => item.state !== 'overdue' || item.date >= today)) return false;
    if (groups.today.some(item => item.state !== 'today' || item.date !== today)) return false;
    if (groups.upcoming.some(item => item.state !== 'upcoming' || item.date <= today || item.date > limit)) return false;
    if (!ordered(groups.overdue) || !ordered(groups.today) || !ordered(groups.upcoming)) return false;
    if (JSON.stringify(model.captures.map(item => item.id)) !== JSON.stringify(expectedCaptures)) return false;
    if (JSON.stringify(model.jobs.map(item => item.id)) !== JSON.stringify(expectedJobs)) return false;
    if (JSON.stringify(model.exceptions.map(item => item.text)) !== JSON.stringify(expectedExceptions)) return false;
    if (dated.some(item => !item.title || !item.route)) return false;

    return 'dated commitments, recent unfiled captures, next jobs and live exceptions';
  });


  await zkus('nová zakázka vznikne a dostane číslo', () => {
    const D = window.Etalon.data;
    // Jméno i cena jsou strukturální stejně jako ve vyrobData(): pole se
    // jmenuje po sobě a cena je nula, protože se tu zkouší číselná řada,
    // ne peníze.
    const id = D.novaZakazka({ klient: D.db.klienti[0].id, nazev: 'Zakázka', typ: 'Web', cena: 0, odhad: 0 });
    const z = D.zakazka(id);
    return z && z.cislo ? 'číslo ' + z.cislo : false;
  });

  await zkusObchuzkou('dva rychle za sebou na Create založí jedinou zakázku', async () => {
    // Zámek proti dvojkliku (10-cas.js, zalozZakazku). Bez něj by druhý
    // ťuk vytvořil druhou zakázku se stejným klientem, názvem i cenou,
    // tedy záznam, který nikdo nezadával. Zkouší se přes skutečné
    // rozhraní, ne přes D.novaZakazka(): zámek je v modulu obrazovky,
    // kdežto datová vrstva ho nemá a neměla by mít.
    await p.evaluate(() => window.Etalon.app.jdi('nova'));
    await p.waitForTimeout(420);
    const pred = await p.evaluate(() => window.Etalon.data.zive().length);
    const po = await p.evaluate(() => {
      const el = document.querySelector('.view[data-view="nova"]');
      const D = window.Etalon.data;
      el.querySelector('[data-pole="klient"]').value = D.db.klienti[0].id;
      el.querySelector('[data-pole="nazev"]').value = 'Dvojklad';
      const tlacitko = el.querySelector('[data-akce="zaloz"]');
      tlacitko.click();
      tlacitko.click();
      return D.zive().length;
    });
    if (po !== pred + 1) return false;
    // A zámek musí jít zase otevřít, jinak by formulář zamrzl.
    await p.evaluate(() => window.Etalon.app.jdi('nova'));
    await p.waitForTimeout(420);
    const dalsi = await p.evaluate(() => {
      const el = document.querySelector('.view[data-view="nova"]');
      const D = window.Etalon.data;
      el.querySelector('[data-pole="klient"]').value = D.db.klienti[0].id;
      el.querySelector('[data-pole="nazev"]').value = 'Podruhe';
      el.querySelector('[data-akce="zaloz"]').click();
      return D.zive().length;
    });
    if (dalsi !== po + 1) return false;
    await p.evaluate(() => window.Etalon.app.jdi('zakazky'));
    return 'dva tlaky, jedna zakazka; dalsi formular zalozi dalsi';
  });

  await zkus('posun fáze zapíše historii', () => {
    const D = window.Etalon.data;
    const z = D.zive()[0];
    const pred = (z.historie || []).length;
    const nova = D.posunFazi(z.id, 1);
    return nova && D.zakazka(z.id).historie.length === pred + 1 ? nova : false;
  });

  // Text zápisu nese jméno klienta schválně: appka z něj hádá, ke které
  // zakázce zápis patří, a tenhle úkon je jediné místo, kde se to hádání
  // zkouší. Náhradní cesta přes poslední zapsanou hodinu odešla se
  // škrtem hodin, takže zápis bez jména zůstane bez návrhu. Jméno je od
  // 3. září strukturální, tedy samo slovo, které pojmenovává pole, a
  // hádání na něm stojí stejně: novyZapis() hledá jméno klienta v textu.
  // Bere se z databáze, ne opsané, aby se to nerozešlo.
  await zkus('zápis se zařadí z Inboxu', () => {
    const D = window.Etalon.data;
    const id = D.novyZapis(D.db.klienti[0].jmeno, 'psaní');
    const w = D.db.zapisy.filter(x => x.id === id)[0];
    if (!w || !w.navrh) return false;
    const n = D.zaradVse();
    return D.nezarazene().length === 0 ? 'zařazeno ' + n + ', hádáno na ' + w.navrh : false;
  });

  await zkus('fakturace vytvoří platbu', () => {
    const D = window.Etalon.data;
    const z = D.db.zakazky.filter(x => D.kFakturaci(x) > 0)[0];
    if (!z) return false;
    const pred = D.db.platby.length;
    const c = D.fakturuj(z.id);
    return D.db.platby.length === pred + 1 && c > 0 ? c + ' Kč' : false;
  });

  // Hledá se přes jméno klienta, protože to je jediný dotaz, který musí
  // vrátit dvě různé skupiny naráz: kartu klienta a jeho zakázky.
  await zkus('hledání najde zakázku i klienta', () => {
    const D = window.Etalon.data;
    const r = D.hledej(D.db.klienti[0].jmeno);
    const skupiny = {};
    r.forEach(x => { skupiny[x.skupina] = true; });
    return r.length >= 2 && skupiny.Jobs && skupiny.Clients
      ? r.length + ' nálezů' : false;
  });

  await zkusObchuzkou('Calendar Month pojmenuje úkolové checkboxy názvem úkolu', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('kalendar'));
    await p.waitForTimeout(420);
    // D75: obchůzka sundává třídu on z legacy pohledů, měří se React kalendář.
    const month = p.locator('[data-ui="vision-app-shell"][data-route="kalendar"] ' +
      '[data-ui="app-content"] [data-view="kalendar"] [data-nastroj="mesic"]');
    await month.click();
    await p.waitForFunction(() => {
      const b = document.querySelector('[data-ui="vision-app-shell"][data-route="kalendar"] ' +
        '[data-ui="app-content"] [data-view="kalendar"] [data-nastroj="mesic"]');
      return b && b.getAttribute('aria-pressed') === 'true';
    });
    const days = p.locator('[data-ui="vision-app-shell"][data-route="kalendar"] ' +
      '[data-ui="app-content"] [data-view="kalendar"] [data-p="mrizka"]')
      .getByRole('button', { name: /Task/ });
    if (!(await days.count())) throw new Error('Calendar Month nemá den, jehož přístupný název obsahuje Task');
    await days.first().click();
    // MUI Dialog se vykresluje jako portal mimo React plášť, takže detail
    // dne nelze hledat pod [data-ui="vision-app-shell"]. Změřeno 17. 11.
    // 2026: 5 checkboxů pod [data-p="kalendar-den"], 0 pod kořenem pláště.
    const checkboxes = p.locator('[data-p="kalendar-den"] ' +
      '[data-p="denSeznam"] button[role="checkbox"][data-akce="splnUkol"]');
    const pocet = await checkboxes.count();
    if (!pocet) throw new Error('detail dne nemá checkbox úkolu');
    for (let i = 0; i < pocet; i++) {
      const checkbox = checkboxes.nth(i);
      const row = checkbox.locator('xpath=..');
      const title = (await row.locator('.nazev').innerText()).trim();
      if (!title) throw new Error('řádek úkolu nemá viditelný .nazev');
      if (await row.getByRole('checkbox', { name: title, exact: true }).count() !== 1) {
        throw new Error('checkbox úkolu "' + title + '" nemá přístupný název podle .nazev, aria-label je "' +
          (await checkbox.getAttribute('aria-label') || '') + '"');
      }
    }
    return pocet + ' checkboxů mají název z viditelného .nazev';
  });

  // ------------------------------------------------------------
  // CRM, vlna 18 (docs/41-vlna18.md, 3.4, C1 až C5). Čísla v úkonech
  // jsou spočítaná nad zkušebními daty výš, ne odhadnutá: kdo změní
  // vyrobData(), přepočítá je. Fronta se měří PRVNÍ, dřív než ostatní
  // úkony do dat něco zapíšou.
  // ------------------------------------------------------------

  // Nad zkušebními daty: tři nabídky ve frontě follow upu (k1, k2, k3),
  // aktivita s dalsiKdy dnes (k1, táž karta), úkol s klientem na dnešek
  // (k4). Sliby s termínem mají zítřek nebo jsou splněné, teplo je
  // u všech nad 0,25 (poslední posun fáze před 7 dny). Tedy 4 karty,
  // k1 se dvěma důvody a jako první v pořadí.
  await zkus('dnes obvolat vrátí přesné číslo nad zkušebními daty', () => {
    const D = window.Etalon.data;
    const r = D.dnesObvolat();
    const f = D.followup();
    const veFronte = f.sedm.length + f.ctrnact.length + f.tricet.length;
    const prvni = r[0] || {};
    if (r.length !== 4) return false;
    if (veFronte !== 3) return false;
    if (prvni.klient !== 'k1' || prvni.duvody.length !== 2) return false;
    if (r.some(x => !x.duvod || !x.kam)) return false;
    return r.length + ' karty, ve frontě follow upu ' + veFronte;
  });

  await zkus('naplanovany kontakt ridi dnesni frontu i pred sedmym dnem', () => {
    const D = window.Etalon.data;
    const n = D.db.nabidky.find(n => n.stav === 'odeslaná' && !n.odpoved);
    if (!n) throw new Error('Chybi nabidka z vyrobData');
    const puvodni = { followup: n.followup, odeslano: n.odeslano, stav: n.stav };
    const duvod = () => D.dnesObvolat().flatMap(k => k.duvody)
      .filter(d => d.duvod === 'proposal' && d.id === n.id);
    try {
      n.followup = D.den(D.posun(D.dnes(), 2));
      if (duvod().length) throw new Error('Odlozeny kontakt zustal v dnesni fronte');
      n.odeslano = D.den(D.dnes());
      n.followup = n.odeslano;
      if (duvod().length !== 1) throw new Error('Dnesni rucni kontakt chybi nebo je dvakrat');
      n.stav = 'přijatá';
      if (duvod().length) throw new Error('Uzavrena nabidka zustala ve fronte');
      n.stav = puvodni.stav;
      n.followup = '2026-02-30';
      n.odeslano = puvodni.odeslano;
      if (duvod().length !== 1) throw new Error('Neplatne datum zrusilo automatickou pripominku');
      return 'budouci, dnesni, uzavreny a neplatny termin';
    } finally { Object.assign(n, puvodni); }
  });

  await zkus('migrace 16 doplní výchozí hodnoty a druhý průchod nic nemění', () => {
    const D = window.Etalon.data;
    const puvodni = D.export();
    const stare = JSON.parse(puvodni);
    stare.verze = 15;
    delete stare.aktivity;
    stare.klienti.forEach(k => { delete k.web; delete k.stitky; delete k.stav; });
    stare.ukoly.forEach(u => { delete u.odkaz; });
    D.import(JSON.stringify(stare));
    const d = D.db;
    const doplneno = Array.isArray(d.aktivity) && d.aktivity.length === 0 &&
      d.klienti.every(k => k.web === '' && Array.isArray(k.stitky) && k.stav === 'klient') &&
      d.ukoly.every(u => u.odkaz === '');
    const po1 = D.export();
    D.import(po1);
    const po2 = D.export();
    D.import(puvodni);
    if (!doplneno) return false;
    return po1 === po2 ? 'druhý průchod shodný, ' + po1.length + ' znaků' : false;
  });

  await zkus('duplicitní jméno se ohlásí před založením', () => {
    const D = window.Etalon.data;
    const zname = D.duplicity({ jmeno: 'klient s.r.o.' });
    const nezname = D.duplicity({ jmeno: 'Nikdo' });
    const domenou = D.duplicity({ web: 'http://www.web.test/kontakt' });
    if (zname.length !== 6 || nezname.length !== 0) return false;
    if (domenou.length !== 1 || domenou[0].proc !== 'domena') return false;
    return zname.length + ' kandidátů podle jména, neznámé 0, podle domény 1';
  });

  await zkus('klient vznikne jen přes D.novyKlient a má stav', () => {
    const D = window.Etalon.data;
    const pred = D.db.klienti.length;
    const bezJmena = D.novyKlient({});
    const id = D.novyKlient({ jmeno: 'Klient', web: 'WEB.TEST/cesta', stitky: 'Štítek, Štítek' });
    const k = D.klient(id);
    if (bezJmena !== null || D.db.klienti.length !== pred + 1) return false;
    if (!k || k.stav !== 'klient' || k.web !== 'https://web.test') return false;
    if (k.stitky.length !== 1 || k.zdroj !== '') return false;
    return 'stav ' + k.stav + ', web ' + k.web;
  });

  await zkus('lead se převede na klienta a osa nese stav', () => {
    const D = window.Etalon.data;
    const id = D.novyKlient({ jmeno: 'Klient', stav: 'lead', zdroj: 'inbound' });
    const nic = D.prevedLeada(id, 'lead', '');
    const a = D.prevedLeada(id, 'klient', 'Důvod');
    const k = D.klient(id);
    const osa = D.osaKlienta(id);
    const radek = osa.filter(r => r.id === a)[0];
    if (nic !== null || !a || k.stav !== 'klient') return false;
    if (!radek || radek.druh !== 'aktivita' || radek.kontakt) return false;
    return 'osa ' + osa.length + ' řádky, stav ' + k.stav;
  });

  await zkus('aktivita se zapíše a objeví se v ose i v posledním kontaktu', () => {
    const D = window.Etalon.data;
    // Šestá karta nemá v datech žádnou aktivitu. Poslední kontakt PŘED
    // zápisem se neporovnává s dneškem: úkon fakturace výš vystaví
    // fakturu s dnešním datem a ta je kontakt taky, takže by tu
    // porovnání s dneškem padalo podle pořadí úkonů, ne podle deníku.
    const k = D.db.klienti[5];
    const dnes = D.den(D.dnes());
    const pred = D.posledniKontakt(k.id);
    const bylo = D.aktivityKlienta(k.id).length;
    const id = D.novaAktivita({ klient: k.id, druh: 'hovor', smer: 'ven', text: 'Aktivita' });
    const osa = D.osaKlienta(k.id, 3);
    if (!id || bylo !== 0 || osa.length !== 3 || osa[0].id !== id || !osa[0].kontakt) return false;
    if (D.posledniKontakt(k.id) !== dnes) return false;
    if (D.aktivityKlienta(k.id).length !== 1) return false;
    return 'poslední kontakt ' + (pred || 'nikdy') + ' na ' + dnes;
  });

  // CRM OBRAZOVKY, vlna 18 (docs/41-vlna18.md, 3.4, C6; předání D3
  // a D5). Pending má polohu Today, Radar tlačítko Convert a karta na
  // Clients deník s formulářem Log. Čísla jsou naměřená sondami drah nad
  // zkušebními daty (scratchpad/wf/D3/sonda-volat-4.log:1, wf/D5/sonda-6.log).
  // Pořadí je pevné: Log v kartě zapisuje aktivitu, tak jde poslední,
  // aby fronta Today měla ještě čistá čtyři čísla. Úkony D4 frontu
  // nemění (hovor bez dalšího kroku, nová karta založená dneškem je teplá)
  // a lead, který si úkon D4 zakládá, převádí sám, takže na Radaru zůstává
  // jediný, k5.


  await zkusObchuzkou('dnes obvolat na Pending: poloha Today kreslí přesně tolik řádků co D.dnesObvolat()', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('sliby'));
    await p.waitForTimeout(420);
    await p.click('[data-ui="vision-app-shell"][data-route="sliby"] ' +
      '[data-ui="app-content"] [data-view="sliby"] ' +
      '[data-akce="poloha"][data-id="dnes"]');
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const D = window.Etalon.data;
      const el = document.querySelector('[data-ui="vision-app-shell"][data-route="sliby"] ' +
        '[data-ui="app-content"] [data-view="sliby"]');
      const q = k => el.querySelector('[data-p="' + k + '"]');
      const fronta = D.dnesObvolat().length;
      const radku = el.querySelectorAll('[data-p="seznam"] .q-polozka').length;
      const kose = window.Etalon.denik.dnes().kose;
      if (radku !== fronta) throw new Error('řádků ' + radku + ', D.dnesObvolat() dává ' + fronta);
      if (fronta !== 4) throw new Error('nad zkušebními daty má být 4 řádky, je ' + fronta);
      if (q('hlavaCislo').textContent !== '4') throw new Error('hlavní číslo ' + q('hlavaCislo').textContent);
      if (q('hlavaPopis').textContent !== 'To call') throw new Error('popisek ' + q('hlavaPopis').textContent);
      if (q('znameni').textContent !== '3 overdue') throw new Error('znamení ' + q('znameni').textContent);
      // Koše: po termínu 3, dnes 1, tento týden 0, později 0.
      if (kose.proslo !== 3 || kose.dnes !== 1 || kose.tyden !== 0 || kose.pozdeji !== 0) throw new Error('koše ' + JSON.stringify(kose));
      return '4 řádky, hlava 4 To call, 3 overdue, koše 3/1/0/0';
    });
  });

  await zkusObchuzkou('Sliby: checkbox nese nazev viditelneho slibu', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('sliby'));
    await p.waitForTimeout(420);
    await p.click('[data-ui="vision-app-shell"][data-route="sliby"] ' +
      '[data-ui="app-content"] [data-view="sliby"] ' +
      '[data-akce="poloha"][data-id="sliby"]');
    await p.waitForTimeout(420);
    await p.evaluate(() => {
      const vsichni = document.querySelector('[data-ui="vision-app-shell"][data-route="sliby"] ' +
        '[data-ui="app-content"] [data-view="sliby"] ' +
        '[data-akce="kdo"][data-kdo="vsichni"]');
      if (vsichni) vsichni.click();
    });
    await p.waitForTimeout(420);
    return p.evaluate(() => {
      const radky = [...document.querySelectorAll('[data-ui="vision-app-shell"][data-route="sliby"] ' +
        '[data-ui="app-content"] [data-view="sliby"] .q-polozka.slib')];
      if (!radky.length) throw new Error('seznam neobsahuje zadne sliby');
      radky.forEach(radek => {
        const titul = radek.querySelector('.co');
        const krabicka = radek.querySelector('button.q-zatrzitko[role="checkbox"]');
        if (!titul) throw new Error('slib ' + radek.dataset.id + ' nema viditelny nazev .co');
        if (!krabicka) throw new Error('slib ' + radek.dataset.id + ' nema checkbox');
        const nazev = krabicka.getAttribute('aria-label') || '';
        const viditelny = titul.textContent.trim();
        if (!nazev.trim()) throw new Error('slib ' + radek.dataset.id + ' ma prazdny aria-label');
        if (nazev !== viditelny) throw new Error('slib ' + radek.dataset.id + ': aria-label "' + nazev + '" != .co "' + viditelny + '"');
      });
      return radky.length + ' checkboxu se shoduje s nazvy slibu';
    });
  });

  await zkusObchuzkou('Deadlines: promised rows keep their text without a named checkmark image', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('terminy'));
    await p.waitForTimeout(420);
    await p.locator('[data-ui="vision-app-shell"][data-route="terminy"] ' +
      '[data-ui="app-content"] [data-view="terminy"] .q-polozka').first().click();
    await p.waitForTimeout(320);
    // Dialog slibu je MUI portal, sedí na [data-p="formular-slibu"] a
    // výběr osob na [data-p="vyber-osoby"]; třída plocha on je na modalu.
    await p.locator('[data-p="formular-slibu"] [data-slib]').click();
    await p.waitForTimeout(320);
    await p.locator('[data-p="vyber-osoby"] .row').first().click();
    await p.waitForTimeout(420);
    const rows = p.locator('[data-ui="vision-app-shell"][data-route="terminy"] ' +
      '[data-ui="app-content"] [data-view="terminy"] .q-polozka');
    const count = await rows.count();
    if (!count) throw new Error('Deadlines has no obligation rows');
    let promised = 0;
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const text = row.locator('.slibeno');
      if (!await text.isVisible()) continue;
      const label = (await text.innerText()).trim();
      if (!label) throw new Error('promised row ' + (i + 1) + ' lost its visible text');
      if (!/^Promised,\s+/.test(label)) throw new Error('unexpected promised text: ' + label);
      promised++;
      if (await row.getByRole('img', { name: 'Promised', exact: true }).count()) {
        throw new Error('promised row ' + (i + 1) + ' exposes a nested accessible image named "Promised"');
      }
    }
    if (!promised) throw new Error('Deadlines has no visible promised obligation rows');
    return promised + ' visible promised rows keep their text without an accessible image';
  });

  await zkusObchuzkou('Convert na Radaru převede lead na klienta a fronta leadů se vyprázdní', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('radar'));
    await p.waitForTimeout(900);
    // D75: obchůzka sundává třídu on z legacy pohledů, měří se React Radar.
    const seznam = '[data-ui="vision-app-shell"][data-route="radar"] ' +
      '[data-ui="app-content"] [data-view="radar"] [data-p="poptSeznam"]';
    const pred = await p.evaluate(s => document.querySelectorAll(s + ' .row').length, seznam);
    if (pred !== 1) throw new Error('před Convert ' + pred + ' leadů místo 1 (k5)');
    await p.click('[data-ui="vision-app-shell"][data-route="radar"] ' +
      '[data-ui="app-content"] [data-view="radar"] [data-akce="dnConvert"]');
    await p.waitForTimeout(900);
    return p.evaluate(s => {
      const D = window.Etalon.data;
      const radku = document.querySelectorAll(s + ' .row').length;
      const prazdno = document.querySelectorAll(s + ' .prazdno');
      const stav = D.klient('k5').stav;
      const stavu = D.aktivityKlienta('k5').filter(a => a.druh === 'stav').length;
      const osa = D.osaKlienta('k5', 1)[0];
      if (radku !== 0) throw new Error('po Convert zůstalo ' + radku + ' řádků');
      if (prazdno.length !== 1 || !/No leads waiting/.test(prazdno[0].textContent)) throw new Error('prázdno ' + prazdno.length + ': ' + (prazdno[0] ? prazdno[0].textContent : ''));
      if (stav !== 'klient') throw new Error('k5 má stav ' + stav);
      if (stavu !== 1) throw new Error('aktivit druhu stav ' + stavu);
      if (!osa || osa.druh !== 'aktivita') throw new Error('první řádek osy ' + JSON.stringify(osa));
      return '1 lead před, po Convert 0 řádků a prázdno No leads waiting, k5 klient, 1 aktivita druhu stav na ose';
    }, seznam);
  });

  await zkusObchuzkou('People uloží aktivitu s dalším krokem a profil zůstane otevřený', async () => {
    const fixture = await p.evaluate(() => {
      const D = window.Etalon.data;
      const client = D.db.klienti.find(item => D.aktivityKlienta(item.id).length === 0);
      if (!client) return null;
      const now = D.dnes();
      const due = D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 75));
      // D73: React formulář používá nativní datum <input type="date">, tedy
      // ISO řetězec. Datum zůstává stejné (75 dní ode dneška), mění se jen
      // tvar vstupu, ne zkoušené tvrzení.
      return { id: client.id, due: due, input: due };
    });
    if (!fixture) throw new Error('nenalezen klient bez zapsané aktivity');
    await p.evaluate(() => window.Etalon.app.jdi('klienti'));
    await p.waitForFunction(id => !!document.querySelector(
      '[data-ui="people-workspace"] [data-p="seznam"] [data-people-client-id="' + id + '"]'
    ), fixture.id);
    // Předchozí úkony mohou nechat na displeji i detail klienta. Prst by
    // proto trefil cizí vrstvu; zápis zkouší tutéž obsluhu programově,
    // ne přes hook klávesy a myši, a data ověřuje až přes D.aktivityKlienta().
    await p.evaluate(id => document.querySelector(
      '[data-ui="people-workspace"] [data-p="seznam"] [data-people-client-id="' + id + '"]'
    ).click(), fixture.id);
    const profilSel = '[data-view="klient"][data-p="detail-klienta"][data-people-selected-id="' + fixture.id + '"]';
    await p.evaluate(([sel, text, krok, kdy]) => {
      const host = document.querySelector(sel);
      if (!host) throw new Error('profil klienta chybí');
      [['data-people-activity-text', text], ['data-people-next-step', krok], ['data-people-followup-date', kdy]].forEach(([hook, hodnota]) => {
        const vstup = host.querySelector('[' + hook + ']');
        if (!vstup) throw new Error('pole aktivity ' + hook + ' chybí');
        // D73: React drží na uzlu vlastní value setter (value tracker), proto
        // přímé vstup.value = ... + syntetická událost nevyvolá onChange. Nativní
        // setter z prototypu tracker obejde; input/change už dorazí do Reactu.
        // Zkoušené tvrzení (75 dní, jedna aktivita, čistý formulář) zůstává stejné.
        const proto = vstup.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(vstup, hodnota);
        vstup.dispatchEvent(new Event('input', { bubbles: true }));
        vstup.dispatchEvent(new Event('change', { bubbles: true }));
      });
      host.querySelector('[data-people-save-activity]')?.click();
    }, [profilSel, 'text', 'dalsiKrok', fixture.input]);
    await p.waitForFunction(id => window.Etalon.data.aktivityKlienta(id).length === 1, fixture.id);
    const after = await p.evaluate(id => {
      const D = window.Etalon.data;
      const profil = document.querySelector('[data-view="klient"][data-p="detail-klienta"][data-people-selected-id="' + id + '"]');
      const activity = D.aktivityKlienta(id)[0];
      return {
        count: D.aktivityKlienta(id).length,
        due: activity?.dalsiKdy || '',
        open: !!profil,
        history: profil ? profil.querySelectorAll('[data-people-history="aktivita"]').length : 0,
        text: profil?.querySelector('[data-people-activity-text]')?.value,
        next: profil?.querySelector('[data-people-next-step]')?.value,
        date: profil?.querySelector('[data-people-followup-date]')?.value
      };
    }, fixture.id);
    if (after.count !== 1 || after.due !== fixture.due) throw new Error('aktivita ' + JSON.stringify(after));
    if (!after.open || after.history !== 1) throw new Error('profil nebo deník ' + JSON.stringify(after));
    if (after.text !== '' || after.next !== '' || after.date !== '') {
      throw new Error('formulář se po zápisu nevyčistil: ' + JSON.stringify(after));
    }
    return 'profil zůstává otevřený, aktivita má termín ' + after.due + ', deník 1 řádek, formulář čistý';
  });

  // ------------------------------------------------------------
  // KRESBY, vlna 18 (docs/41-vlna18.md, 3.2, B4; předání D1). Měří se
  // v kůži Surface (body:is(.skin-den,.skin-noc)): tam má studna kresby rádius
  // --r-vnitrni a střed slunce je deska, jejíž šířkou se počítá díra;
  // ve skle nezměřeno. Em-box je definovaný jako v bráně pretek.js
  // (řádky 300 až 301): obdélník z Range nad textovým uzlem svisle
  // sražený na velikost písma kolem středu řádkového boxu. Rámeček
  // textu (getBBox) se s viewBoxem porovnává přes getScreenCTM obou,
  // tedy v bodech displeje, aby nezáleželo na tom, jestli se viewBox
  // rovná rozměru v bodech. Čísla kola 3 dráhy D1 na 402 v Surface
  // Den (scratchpad/wf/D1/sonda3.log): 288 textů v 9 kresbách,
  // nejmenší rezerva em-boxu 2 body, getBBox 0, roh nejvýš minus
  // 0,5; na 390 (tenhle průchod) dráha neměřila.
  //
  // Přestavěné trasy už SVG studnu nemají, proto se při šířce 390 bodů
  // měří přetečení obrazovky a popisky tras z D.MODULY. Vzorek musí obsahovat
  // aspoň jednu skutečnou kresbu s textem, jinak měření nic nedokazuje.
  // ------------------------------------------------------------
  const MER_KRESBY = () => {
    const cs = el => getComputedStyle(el);
    const videt = el => {
      let n = el;
      while (n && n.nodeType === 1) {
        const c = cs(n);
        if (c.display === 'none' || c.visibility === 'hidden' || parseFloat(c.opacity) === 0) return false;
        n = n.parentElement;
      }
      return true;
    };
    const d1 = x => Math.round(x * 10) / 10;
    const kresby = [];
    // D75: legacy .view.on už v obchůzce není aktivní, kresby kreslí React
    // pracovní prostor. Kořenem je proto viditelný React pohled, ne skrytá
    // legacy obrazovka, jejíž svg.kresba má nulovou krabici.
    const koren = document.querySelector('[data-ui="vision-app-shell"][data-route] ' +
      '[data-ui="app-content"] [data-view]') || document;
    koren.querySelectorAll('svg.kresba').forEach(svg => {
      if (!videt(svg)) return;
      const q = svg.getBoundingClientRect();
      if (!(q.width > 0)) return;
      const c = cs(svg);
      const rad = parseFloat(c.borderTopLeftRadius) || 0;
      const radU = Math.min(rad, q.width / 2, q.height / 2);
      const vb = svg.viewBox.baseVal;
      // Roh viewBoxu na displeji: tam se porovnává rámeček textu.
      let vbq = null;
      try {
        const m = svg.getScreenCTM();
        const p1 = svg.createSVGPoint(); p1.x = vb.x; p1.y = vb.y;
        const p2 = svg.createSVGPoint(); p2.x = vb.x + vb.width; p2.y = vb.y + vb.height;
        const a = p1.matrixTransform(m), z = p2.matrixTransform(m);
        vbq = { l: Math.min(a.x, z.x), t: Math.min(a.y, z.y), r: Math.max(a.x, z.x), b: Math.max(a.y, z.y) };
      } catch (e) { vbq = null; }
      const z = { jmeno: svg.getAttribute('data-kresba') || '', w: d1(q.width), h: d1(q.height),
        vbW: vb.width, vbH: vb.height, radius: d1(rad), texty: [] };
      svg.querySelectorAll('text').forEach(t => {
        if (!videt(t)) return;
        const txt = (t.textContent || '').trim();
        if (!txt) return;
        const fsz = parseFloat(cs(t).fontSize) || 12;
        const rg = document.createRange();
        rg.selectNodeContents(t);
        const r0 = [...rg.getClientRects()].filter(r => r.width > 0 && r.height > 0)[0];
        if (!r0) return;
        const cy = (r0.top + r0.bottom) / 2;
        const em = { l: r0.left, r: r0.right, t: Math.max(r0.top, cy - fsz / 2), b: Math.min(r0.bottom, cy + fsz / 2) };
        const rez = d1(Math.min(em.t - q.top, q.bottom - em.b, em.l - q.left, q.right - em.r));
        // Roh jako pretek.js: nejbližší bod em-boxu ke středu oblouku
        // rohu mínus rádius; kladné číslo je inkoust v oblouku.
        let roh = null;
        if (radU >= 6) {
          let nej = -99;
          [[q.left, q.top, 1, 1], [q.right, q.top, -1, 1], [q.right, q.bottom, -1, -1], [q.left, q.bottom, 1, -1]]
            .forEach(([cx, cy2, sx, sy]) => {
              const px = Math.max(em.l, Math.min(cx, em.r)), py = Math.max(em.t, Math.min(cy2, em.b));
              if (Math.abs(px - cx) < radU && Math.abs(py - cy2) < radU) {
                const vzd = Math.hypot(px - (cx + sx * radU), py - (cy2 + sy * radU)) - radU;
                if (vzd > nej) nej = vzd;
              }
            });
          roh = nej > -99 ? d1(nej) : null;
        }
        let gb = null;
        try {
          const b = t.getBBox(), m = t.getScreenCTM();
          const p1 = svg.createSVGPoint(); p1.x = b.x; p1.y = b.y;
          const p2 = svg.createSVGPoint(); p2.x = b.x + b.width; p2.y = b.y + b.height;
          const a = p1.matrixTransform(m), k = p2.matrixTransform(m);
          if (vbq) gb = d1(Math.min(Math.min(a.x, k.x) - vbq.l, Math.min(a.y, k.y) - vbq.t,
            vbq.r - Math.max(a.x, k.x), vbq.b - Math.max(a.y, k.y)));
        } catch (e) { gb = null; }
        z.texty.push({ cls: (t.getAttribute('class') || '').split(' ')[0], text: txt.slice(0, 16),
          y: parseFloat(t.getAttribute('y')), l: d1(em.l - q.left), r: d1(q.right - em.r), rez, roh, gb });
      });
      kresby.push(z);
    });
    return kresby;
  };

  // D75: jediná výjimka zaniklého předpokladu. Vlastník 17. listopadu 2026
  // schválil úzce klíčovaný záznam pro případ, kdy procházené trasy nemají
  // žádné kresby ani texty. React renderer nevydává legacy kontrakt
  // svg.kresba s <text>; tvrzení bylo změřeno a shledáno zastaralým
  // (128-projdi-remaining-13.md #6, 131-projdi-unified.md). Nebyla přidána
  // žádná data ani dekorativní kresba a laťky 3:1, 44 bodů i všechny ostatní
  // kontroly zůstávají přísné. Klíč je přesně "kresby 0, textů 0"; jakmile
  // přestane sedět, brána padne a výjimka se musí smazat.
  const VYJIMKY_KRESBA = {
    'kresby 0, textů 0': 'D75: React renderer nevydává legacy kontrakt svg.kresba s textem; ' +
      'tvrzení změřeno a shledáno zastaralým (128-projdi-remaining-13.md #6, 131-projdi-unified.md); ' +
      'nebyla přidána žádná data ani dekorativní kresba; laťky 3:1 a 44 bodů a všechny ostatní kontroly zůstávají přísné'
  };

  await zkusObchuzkou('legacy rozvržení a popisky nepřetékají', async () => {
    const ven = [];
    const poPohledech = [];
    const modernRoutes = ['prehled', 'ridic', 'zakazky', 'zakazka', 'nova', 'ukony',
      'dokumenty', 'kasa', 'vyhled', 'cashflow', 'klienti'];
    for (const route of ['prehled', 'zakazky', 'vyhled']) {
      await p.evaluate(route => window.Etalon.app.jdi(route), route);
      await p.waitForFunction(route => window.Etalon.app.aktualni === route &&
        !!document.querySelector('[data-ui="vision-app-shell"][data-route="' + route + '"] ' +
          '[data-ui="app-content"] [data-view="' + route + '"]'), route);
      const layout = await p.evaluate(() => {
        const root = document.querySelector('[data-ui="vision-app-shell"][data-route] ' +
          '[data-ui="app-content"] [data-view]');
        return {
          page: document.documentElement.scrollWidth - innerWidth,
          app: root ? root.scrollWidth - root.clientWidth : Infinity
        };
      });
      if (layout.page > 2 || layout.app > 2) {
        throw new Error(route + ' přetéká na 390 bodech: ' + JSON.stringify(layout));
      }
      poPohledech.push(route + ' page/app ' + layout.page + '/' + layout.app);
    }
    const legacyRoutes = await p.evaluate(modern => window.Etalon.data.MODULY
      .map(module => module.kam).filter(route => !modern.includes(route)), modernRoutes);
    let textu = 0, kreseb = 0;
    let pouzitaVyjimkaKresba = null;
    for (const route of legacyRoutes) {
      await p.evaluate(route => window.Etalon.app.jdi(route), route);
      await p.waitForFunction(route => window.Etalon.app.aktualni === route, route);
      await p.waitForTimeout(120);
      await p.evaluate(() => window.Etalon.app.dojedVse());
      const kresby = await p.evaluate(MER_KRESBY);
      if (kresby.length) poPohledech.push(route + ' ' + kresby.length + ' kresby');
      kreseb += kresby.length;
      kresby.forEach(k => k.texty.forEach(t => {
        textu++;
        if (t.rez < 0 || (t.gb !== null && t.gb < 0)) {
          ven.push(route + ' ' + k.jmeno + ' "' + t.text + '" em ' + t.rez + ', rámeček ' + t.gb);
        }
      }));
    }
    if (!kreseb || !textu) {
      // D75: jen úplná shoda s jediným zapsaným klíčem potlačí zastaralé
      // tvrzení. Každý jiný nález, tedy i kresba bez textu, bránu zastaví.
      const klic = 'kresby ' + kreseb + ', textů ' + textu;
      if (Object.prototype.hasOwnProperty.call(VYJIMKY_KRESBA, klic)) {
        pouzitaVyjimkaKresba = klic;
      } else {
        throw new Error('na nepřestavěných trasách chybí kresba s měřeným textem (kresby ' +
          kreseb + ', textů ' + textu + '; trasy ' + legacyRoutes.join(', ') + ')');
      }
    }
    if (ven.length) throw new Error(ven.length + ' popisků za okrajem: ' + ven.join('; '));
    // D75: výjimka, která se netrefila, je k smazání, ne tichý rez. Když se
    // kresby s textem znovu objeví, brána musí padnout a nutit záznam vyndat.
    if (!pouzitaVyjimkaKresba) {
      throw new Error('výjimka D75 bez nálezu, tedy k smazání: ' +
        Object.keys(VYJIMKY_KRESBA).join(' / '));
    }
    console.log('  přiznaná výjimka D75 (' + pouzitaVyjimkaKresba + '): ' +
      VYJIMKY_KRESBA[pouzitaVyjimkaKresba]);
    return 'trasy bez vodorovného přetékání na 390 bodech (' + poPohledech.slice(0, 3).join('; ') +
      '), výjimka D75 ' + pouzitaVyjimkaKresba +
      ': legacy kresba s textem v React DOM neexistuje (zastaralé tvrzení)';
  });

  // Provoz je po obchůzce výš na displeji v kůži, nic se nepřekresluje.
  await zkusObchuzkou('slunce na Provozu: kotouč středu obepne cifru a díra ho nechá celý', async () => {
    await p.evaluate(() => window.Etalon.app.jdi('provoz'));
    await p.waitForTimeout(450);
    return p.evaluate(() => {
      const d1 = x => Math.round(x * 10) / 10;
      const el = document.querySelector('[data-ui="vision-app-shell"][data-route="provoz"] ' +
        '[data-ui="app-content"] [data-view="provoz"]');
      const svg = el.querySelector('svg.kresba[data-kresba="slunce"]');
      const tl = el.querySelector('.q-slunce-stred');
      if (!svg || !tl) throw new Error('slunce nebo jeho střed na Provozu není');
      const tq = tl.getBoundingClientRect();
      const bq = tl.querySelector('b').getBoundingClientRect();
      const presah = d1(Math.max(0, tq.left - bq.left, bq.right - tq.right));
      const dil = svg.querySelector('path.dil');
      const d = dil ? (dil.getAttribute('d') || '') : '';
      // Oblouky dílu: vnější a vnitřní poloměr; vnitřní je ten menší.
      const polomery = [...d.matchAll(/A\s*([\d.]+)[\s,]+([\d.]+)/g)].map(m => parseFloat(m[1]));
      const vnitrni = polomery.length ? Math.min(...polomery) : 0;
      if (Math.abs(tq.height - 44) > 0.5) throw new Error('výška tlačítka ' + d1(tq.height) + ' místo 44');
      if (tq.width < 44) throw new Error('šířka tlačítka ' + d1(tq.width) + ' pod 44');
      if (presah > 0) throw new Error('cifra přesahuje kotouč o ' + presah);
      if (!(vnitrni > tq.width / 2)) throw new Error('vnitřní oblouk ' + vnitrni + ' není větší než půl šířky kotouče ' + d1(tq.width / 2));
      return 'kotouč ' + d1(tq.width) + ' na ' + d1(tq.height) + ', přesah cifry ' + presah + ', vnitřní oblouk ' + vnitrni;
    });
  });

  await zkus('QR platba se spočítá', () => {
    const m = window.Etalon.qr.mrizka('SPD*1.0*ACC:CZ6508000000192000145399*AM:1000.00*CC:CZK');
    return m && m.length >= 21 ? m.length + ' modulů' : false;
  });

  await zkus('export a import projdou tam a zpátky', () => {
    const D = window.Etalon.data;
    const pred = D.db.zakazky.length;
    D.import(D.export());
    return D.db.zakazky.length === pred ? pred + ' zakázek' : false;
  });

  // NABÍDKA PROTI MODULY, NE PROTI OPAKOVANÉMU SEZNAMU. Tenhle úkon
  // dlouho nesl vlastní výčet patnácti cest a tvrdil, že jich je
  // přesně patnáct. Seznam se ale od `Etalon.data.MODULY` lišil a nikdo
  // si toho nevšiml: v `MENU_SKUPINY` v 50-system.js chyběly Board a
  // čtyři pracovní obrazovky LinkedInu, takže je appka skrývala, a
  // brána i `preview/build.py:579` je považovaly za správně, protože
  // výčet tu opsal tu chybu. Dnes je jediným zdrojem `MODULY` a brána
  // chytí obě strany rozdílu: co v menu chybí i co tam přebývá.
  await zkus('hlavni nabidka ukazuje presne to, co je v Etalon.data.MODULY', () => {
    const D = window.Etalon.data;
    const permanent = D.MODULY.map(m => m.kam);
    window.Etalon.app.jdi('nabidka');
    // D75: starý výčet .view.on .mods [data-go] četl skrytou legacy nabídku.
    // Postranní lišta React pláště vystavuje D66_GROUPS, tedy i cesty, které
    // nejsou trvalými moduly (ridic, terminy, data a další). Počet modulů
    // se proto počítá nad průnikem s MODULY; počet se nijak nesnižuje.
    // Brána tu kontroluje OBSAH menu, ne to, zda je lišta vykreslená. Původní
    // filtr `getBoundingClientRect().width > 0` vyhazoval všech 35 nav-linků,
    // protože `appshell.css:270-277` skrývá `.app-shell-drawer` na 390px, takže
    // chybělo všech 20 MODULY tras. Čteme proto DOM bez filtru viditelnosti.
    const actual = Array.from(document.querySelectorAll('[data-ui="app-nav-link"][data-route]'))
      .map(e => e.dataset.route);
    const moduly = actual.filter(k => permanent.includes(k));
    const voice = document.querySelector('[data-ui="app-capture"]');
    const chybi = permanent.filter(k => !actual.includes(k));
    if (chybi.length) throw new Error('menu is missing MODULY routes: ' + chybi.join(','));
    // Každá cesta v liště musí vést na registrovanou obrazovku, ne na
    // vymyšlené jméno. To je původní smysl kontroly "navic": odhalit cestu,
    // pro kterou appka nemá view.
    const registrovane = new Set(Array.from(document.querySelectorAll('[data-view]'))
      .map(e => e.dataset.view));
    const navic = actual.filter(k => !registrovane.has(k));
    if (navic.length) throw new Error('menu shows routes with no registered view: ' + navic.join(','));
    if (moduly.length !== permanent.length) throw new Error('menu shows ' + moduly.length + ' MODULY routes, MODULY has ' + permanent.length);
    if (!voice || voice.getBoundingClientRect().width <= 0 ||
        voice.matches('[data-ui="app-nav-link"]')) throw new Error('voice capture utility is missing');
    return permanent.length + ' permanent modules match Etalon.data.MODULY, plus ' +
      (actual.length - moduly.length) + ' registered routes and the separate Voice capture utility';
  });

  // Plochý režim, obchůzkou přes celou appku. Dřív se tenhle úkon ptal
  // jediného prvku (.pill, jinak medailonu), jestli mu zmizel stín, a to
  // je málo ve dvou směrech naráz.
  //
  // Za prvé se ptal jen dvou komponent. Designový balík ze 14. srpna
  // přinesl další, které hloubku nesou: kotouč páčky skinu, jezdec
  // voliče, drážku voliče a data a papír reportu. Každá z nich má svou
  // hranici jen v box-shadow, takže jim ji plochý režim jediným
  // !important pravidlem sebere; náhradní obrys jim dává pohyb.css a
  // tenhle úkon je to jediné, co tu náhradu drží. Dokud se ptal
  // pilulky, mohla zmizet a nic by nespadlo.
  //
  // Za druhé se ptal na špatnou věc. "Stín je pryč" není doktrína,
  // doktrína je 03-design.md, Přístupnost bod 7 (plochý režim zachová
  // geometrii, zahodí přechody, stíny a zrno) a přes ni bod o hloubce:
  // co nesla hloubka, musí po zahození hloubky nést něco jiného, a to
  // s netextovým kontrastem aspoň 3:1. Proto se měří tři věci najednou:
  // že stín zmizel, že zmizel přechod, a že prvek je pořád vidět.
  //
  // Za třetí se ptal na špatném místě. Kontrast se dřív počítal ze
  // spočtených barev s odůvodněním, že naplocho je spočtená hodnota ta
  // vykreslená. NENÍ, a stálo to nález: obrys se kreslí dovnitř rámečku
  // (outline-offset -1px) a absolutně posazený POTOMEK s inset 0 přes
  // něj kreslí. Kotouč páčky skinu hlásil obrys --ink-3 na výplni
  // --surf-a, tedy přes 3:1, a na snímku měl ve skinu Noc 1.08:1,
  // protože přes celý jeho obrys ležel měsíc. Spočtený styl o překrytí
  // neví a vědět nemůže. Netextový kontrast se proto měří na pixelech:
  // ke každé obrazovce se pořídí snímek, pošle se do stránky a čte se
  // z něj, co je doopravdy vidět, stejně jako to dělá check.js
  // s drobným textem. Stín, přechod a zrno se dál čtou ze spočtených
  // stylů, to jsou vlastnosti, ne vzhled.
  //
  // Co je zakryté cizím prvkem, se neměří. Spínač pod zaklopenou
  // krytkou na Datech není vidět a měřit jeho hranici by znamenalo
  // měřit pixely víka nad ním. Zakrytí dělá jenom CIZÍ prvek, tedy ani
  // předek, ani potomek: měsíc na kotouči je potomek a jeho pixely JSOU
  // vzhled kotouče, takže se kotouč měří dál, i když ho měsíc celý
  // překreslí. Přesně o tom ten nález je.
  //
  // A za čtvrté se ptal jen v jednom skinu. Páčka skinu je v poloze ON
  // jedině se skinem Noc, takže obchůzka po Dni ji vždycky zastihla
  // vypnutou a poloha, ve které se vada projeví, se neměřila nikdy.
  // Obchůzka proto jde dvakrát, jednou v každém skinu.
  //
  // Přechodem se rozumí STÍNOVÁNÍ, ne kresba. Plochý režim zahazuje
  // materiál, tedy plynulé přechody mezi tokeny (linear-gradient(145deg,
  // --surf-a, --surf-b) a spol.). Nezahazuje vzory z opakovaných
  // gradientů s ostrými zlomy, protože ty nesou informaci a kreslí se
  // plnou tuší: šrafa váženého sloupce na Runway, linkování papíru,
  // paprsky slunce na kotouči páčky skinu. V appce to jde rozeznat
  // podle jména funkce, a je to tak i zamýšlené: každé stínování
  // v etalon.css je prostý gradient, každý vzor je repeating-.
  // Pozadí se čte z vlastní vrstvy prvku, ne z pseudoprvků: rytina
  // v ::before a ::after je kresba, ne materiál.
  const PLOCHE_KOMPONENTY = [
    ['.pill', 'pilulka'],
    ['.medallion', 'medailon'],
    // Ikonu účtu kreslí legacy podobizna v Nastavení (74-ucet.js:727).
    ['.q-avatar.q-ucet-podobizna', 'podobizna účtu'],
    // Vroubkovaný knoflík je zatím jen v katalogu etalon.css, v žádné
    // obrazovce nestojí. Nechává se tu, aby ho obchůzka změřila hned,
    // jak se objeví, ne aby se na něj čekalo v seznamu povinných.
    ['.knob', 'knoflík'],
    ['.obj', 'předmět'],
    ['.instrument', 'přístroj'],
    ['.well', 'studna'],
    ['.groove', 'drážka pole'],
    ['.chk .box', 'zaškrtávátko'],
    ['.bars .bar i', 'sloupec grafu'],
    ['.s-kasa .gauge.sklo', 'sklenice'],
    ['.lever', 'drážka páčky'],
    ['.lever.skinPrepinac .kotouc', 'kotouč páčky skinu'],
    // Filtry zakázek kreslí legacy tlačítka v 10-cas.js:663 a 40-obchod.js
    // (volič kdo). Fázové štítky se objeví jen při volbě Všichni, proto
    // obchůzka níž nastaví D.nastavFiltr('zakazky', 'vsichni').
    ['[data-akce="kdo"]', 'filtr vlastníka zakázky'],
    ['[data-akce="faze"]', 'filtr fáze zakázky'],
    ['.datum', 'drážka data'],
    ['.s-report .papir', 'papír reportu'],
    ['.s-report .legenda .obrys', 'vzorek já v legendě'],
    // Studny a povrchy, které si obrazovky kreslí samy, mimo sdílené
    // třídy. Do seznamu přibyly proto, že jim plochý režim dlouho bral
    // hloubku a přechod nechával: sdílené třídy tenhle úkon hlídal a
    // vlastní kresba obrazovek nebyla nikde.
    ['.drawer .rukojet', 'úchop zásuvky']
  ];

  // D68: tři úzké, písemně zdůvodněné výjimky z pixelového kontrastu schválil
  // vlastník 17. listopadu 2026. Po D73 byly znovu změřeny na React DOM a
  // všechny tři se ukázaly být mrtvými: radar ani termíny už nestaví kresby
  // .instrument ani .chk .box, proto byly z mapy smazány (93-projdi-react.md,
  // 99-projdi-deadkeys.md, decisions.md D68). Mapa je nyní prázdná, laťka 3:1
  // a žádný práh se nezměnily. Kázeň zůstává: klíč je
  // skin|obrazovka|jmeno|tvar|namereny_pomer, tedy přesně pět polí, z nichž
  // brána skládá hlášení a tisk přiznaných výjimek. Každá hodnota musí říct,
  // proč je nález vzorkovacím artefaktem, a nést měřené číslo. Výjimka se smí
  // trefit jen na přesnou tuto kombinaci: nový nebo jiný nález na témže prvku
  // bránu zastaví. Klíč, který se netrefí, se hlásí jako potíž, aby nemohl
  // ticho rozpadnout (kontrola mrtvých výjimek níž).
  const VYJIMKY_PLOCHA = {};

  // Povinné položky musejí být vidět během obchůzky. Filtry zakázek jsou
  // tlačítka legacy obrazovky, ne React ovladače; obchůzka je zpřístupní
  // voličem Všichni, aby se změřila jejich skutečná viditelná hranice.
  const PLOCHE_POVINNE = ['podobizna účtu', 'filtr vlastníka zakázky',
    'filtr fáze zakázky', 'drážka data', 'papír reportu'];

  // D77: jediná výjimka z výčtu povinných komponent. Vlastník 17. listopadu
  // 2026 předem schválil úzce klíčovaný záznam pro tři legacy tvary, které
  // React renderer nevydává. Nejde o ztracené schopnosti: plášť je kreslí
  // přes jiné háky, z nichž filtr fáze a datum tato brána dál měří v úkonu
  // dotykových cílů. Klíč je přesně pořadí chybějících jmen z PLOCHE_POVINNE;
  // jakmile se přestane trefit, brána padne a záznam se musí smazat. Ostatní
  // povinné položky, laťka 3:1 i seznam komponent zůstávají nedotčeny.
  const VYJIMKY_POVINNE = {
    'podobizna účtu|filtr fáze zakázky|drážka data': 'D77: tři legacy tvary v PLOCHE_POVINNE React renderer nevydává; ' +
      'nejsou to ztracené schopnosti, plášť je kreslí přes jiné háky: účet jako AccountCircleIcon ' +
      's data-ui vision-account-icon (preview/ui/VisionApp.jsx:482), filtr fáze jako tlačítka ' +
      'data-crm-stage-filter (preview/ui/workspaces/Pipeline.jsx:237), datum jako input type date ' +
      '(preview/ui/NewJobForm.jsx:303) a tlačítko data-akce rucne. Filtr fáze i datum přitom tato ' +
      'brána dál měří v úkonu "cíle dotyku drží 44 bodů napříč appkou" (preview/projdi.js:3644, :3647), ' +
      'takže schopnost zůstává pod dohledem; laťka 3:1, seznam komponent i zbylé dvě povinné ' +
      'položky zůstávají beze změny a žádný dekorativní legacy uzel nebyl přidán ' +
      '(171-projdi-final.md, 175-D77-obsolete-components.md)'
  };

  /** Měření jedné obrazovky naplocho. Běží v prohlížeči. Dostane seznam
      komponent (aby se nemusel opisovat dvakrát) a snímek téže
      obrazovky jako data URI, protože netextový kontrast se čte
      z vykreslených pixelů. Snímek se ve stránce vykreslí do plátna
      a čte se z něj getImageData: knihovna na PNG tu není a plátno
      obrázek rozbalí samo. */
  const PLOCHE_MERENI = async (vstup) => {
    const obraz = new Image();
    obraz.src = vstup.snimek;
    await obraz.decode();
    const platno = document.createElement('canvas');
    platno.width = obraz.width;
    platno.height = obraz.height;
    const kontext = platno.getContext('2d', { willReadFrequently: true });
    kontext.drawImage(obraz, 0, 0);
    const data = kontext.getImageData(0, 0, platno.width, platno.height).data;
    // Snímek je v hustotě zařízení, rozvržení v bodech. Poměr se bere
    // ze snímku samotného, ne z devicePixelRatio, aby se to nerozešlo.
    const husto = obraz.width / window.innerWidth;
    const pixel = (x, y) => {
      const i = ((Math.round(y * husto) * platno.width) + Math.round(x * husto)) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    };
    const jas = c => {
      const v = c.map(x => x / 255)
        .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const pomer = (a, b) => {
      const x = jas(a), y = jas(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };

    // Obchůzka může nechat na displeji víc pohledů s třídou on (audit
    // detailu klienta ji nastavuje ručně). Brát první v pořadí DOM by
    // znamenalo měřit cizí obrazovku, proto se řídí aktivním jménem.
    const aktualni = window.Etalon.app.aktualni;
    // D75: obchůzka sundává třídu on z legacy pohledů, takže měřit se musí
    // viditelný React pracovní prostor. Seznamy komponent, laťka 3:1 i
    // povinné položky zůstávají beze změny.
    const view = document.querySelector('[data-ui="vision-app-shell"][data-route="' + aktualni + '"] ' +
      '[data-ui="app-content"] [data-view="' + aktualni + '"]') ||
      document.querySelector('[data-ui="vision-app-shell"][data-route] ' +
        '[data-ui="app-content"] [data-view]');
    const displej = (view.querySelector('.screen') || view).getBoundingClientRect();
    const out = [];
    vstup.seznam.forEach(dvojice => {
      const sel = dvojice[0], jmeno = dvojice[1];
      [...view.querySelectorAll(sel)].forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return;

        // Vzor z opakovaného gradientu je kresba, ne stínování, viz
        // komentář nad seznamem komponent.
        const vrstvy = [];
        let hloubka = 0, kus = '';
        for (const znak of s.backgroundImage) {
          if (znak === '(') hloubka++;
          else if (znak === ')') hloubka--;
          if (znak === ',' && hloubka === 0) { vrstvy.push(kus.trim()); kus = ''; }
          else kus += znak;
        }
        vrstvy.push(kus.trim());
        const stinovani = vrstvy
          .filter(x => x && x !== 'none' && !/^repeating-/.test(x));
        const nalez = {
          jmeno,
          // Aby hlášení pojmenovalo kus, ne jen druh. Sloupců grafu je
          // na obrazovce dvanáct a bez tohohle se hledalo, který
          // z nich to je, ručním vzorkováním pixelů.
          tvar: (el.className || el.tagName.toLowerCase()) + ' v ' +
                (el.parentElement.className || el.parentElement.tagName.toLowerCase()) +
                ', ' + Math.round(r.width) + ' na ' + Math.round(r.height),
          stin: s.boxShadow,
          prechod: stinovani.length ? stinovani.join(', ') : 'none',
          // Kreslí si prvek TVRDOU hranici sám? Obrys, rámeček nebo
          // vnitřní vrstva stínu. Od vlny 14 je to smlouva druhého
          // vzhledu, viz zkoušku níž.
          // Ikona účtu kreslí hranici vektorovou cestou; pixelový
          // netextový kontrast zůstává nejméně 3:1.
          hranice: (parseFloat(s.outlineWidth) > 0 && s.outlineStyle !== 'none') ||
            (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') ||
            s.boxShadow.indexOf('inset') >= 0 ||
            (el.tagName.toLowerCase() === 'svg' && !!el.querySelector('path')),
          kontrast: null
        };
        out.push(nalez);

        // Kontrast se měří jen tomu, co je na snímku doopravdy vidět
        // a celé. Co leží mimo displej nebo je zarovnané s jeho hranou,
        // nemá kolem sebe pixel pozadí, proti kterému by se dalo měřit.
        if (r.left - 3 < displej.left || r.right + 3 > displej.right ||
            r.top - 3 < displej.top || r.bottom + 3 > displej.bottom) return;
        // A totéž vůči ROLUJÍCÍM PŘEDKŮM, ne jen vůči displeji.
        //
        // Tohle chybělo a vyrábělo to falešný poplach, který zablokoval
        // smyčku. Obrysová pilulka Podklad k faktuře na Timesheetu leží
        // nad daty na y 797, tedy uvnitř displeje, ale plocha té
        // obrazovky přetéká o 213 bodů a roluje se, takže je pilulka
        // odrolovaná a ořízlá svým předkem. Na snímku po ní nezbude nic:
        // změřeno, venku i uvnitř hrany je čistý panel 244,244,244,
        // z čehož vyjde kontrast 1,00:1 a hlášení, že je prvek
        // neviditelný. Neviditelný ale není, jen tam v tu chvíli není.
        // Nad prázdnou appkou, kde se obrazovka neroluje, měří tatáž
        // pilulka 4,20:1.
        //
        // Falešný poplach je horší než žádná kontrola, protože se
        // člověk naučí výstup přeskakovat, a tady navíc zastavil
        // automatickou smyčku, která má zakázáno commitovat na červenou.
        var orezan = false;
        for (var predek = el.parentElement;
             predek && predek !== document.body && !orezan;
             predek = predek.parentElement) {
          var stylPredka = getComputedStyle(predek);
          if (stylPredka.overflowY === 'visible' &&
              stylPredka.overflowX === 'visible') continue;
          var ramPredka = predek.getBoundingClientRect();
          if (r.left < ramPredka.left - 1 || r.right > ramPredka.right + 1 ||
              r.top < ramPredka.top - 1 || r.bottom > ramPredka.bottom + 1) orezan = true;
        }
        if (orezan) return;
        // Zaostřené pole se neměří. Jeho hranici nese zaostřovací obrys,
        // který etalon.css kreslí s !important a VEN z rámečku, tedy
        // jiná hranice v jiném stavu, ne náhrada za hloubku. Obchůzka
        // proto před snímkem fokus sundává; tohle je pojistka pro
        // případ, že si ho obrazovka vezme zpátky.
        if (el === document.activeElement) return;
        const sx = (r.left + r.right) / 2, sy = (r.top + r.bottom) / 2;
        // Zakryté prvky se neměří, viz komentář nad seznamem komponent.
        // Zakrývá jedině CIZÍ prvek s neprůhledným pozadím, a jedině
        // ten, který leží NAD měřeným: elementsFromPoint vrací celý
        // sloupec odshora dolů, tedy i to, co je pod ním. Prvek, který
        // se hit testu neúčastní (jezdec voliče má pointer-events:
        // none), se v sloupci nenajde a bere se místo něj jeho
        // nejbližší předek.
        const sloupec = document.elementsFromPoint(sx, sy);
        let mez = sloupec.indexOf(el);
        if (mez < 0) mez = sloupec.findIndex(x => x.contains(el));
        if (mez < 0) mez = sloupec.length;
        const zakryto = sloupec.slice(0, mez).some(x => {
          if (x === el || el.contains(x) || x.contains(el)) return false;
          const q = getComputedStyle(x);
          if (q.backgroundImage !== 'none') return true;
          const m = String(q.backgroundColor).match(/[\d.]+/g);
          return !!m && (m.length < 4 || +m[3] === 1);
        });
        if (zakryto) { nalez.zakryto = true; return; }

        // Hranice prvku na pixelech. U každé ze čtyř hran se proti sobě
        // postaví plocha VEDLE prvku a pás tří pixelů OD hrany dovnitř:
        // obrys se kreslí do prvního bodu uvnitř a kulatý tvar ho
        // vyhlazením roztáhne, výplň leží hned za ním. Platí ta nejlepší
        // hrana, protože aby byl tvar vidět, stačí jedna poctivá.
        //
        // Plocha vedle prvku se čte ze dvou vzdáleností a musí souhlasit
        // sama se sebou. Bez toho by za pozadí mohla projít čára cizího
        // prvku, která běží těsně kolem: kotouč páčky skinu sedí tři
        // body od hrany drážky a její obrys mu leží pod spodní hranou,
        // takže se měřil proti němu a vycházel z toho pěkný poměr, i
        // když sám vidět nebyl. Hrana bez klidné plochy vedle sebe se
        // proto neměří, a když takové jsou všechny čtyři, nemá prvek
        // kontrast žádný a hlásí se jako nezměřený.
        //
        // Střed prvku se do pásu schválně nepočítá: uprostřed drážky
        // stojí text a jeho tah není hranice prvku. Výplň se stejně
        // změří, pás tří bodů na ni dosáhne u každého prvku.
        //
        // Měří se PODÉL hrany, ne v jednom bodě uprostřed. Čárkovaný
        // obrys má na hraně střídavě tuš a mezeru, takže jediný vzorek
        // je hod mincí. Sloupec s dírou v předpovědi Runway je přesně
        // takový: kreslí se čárkovaným obrysem bez výplně a záměrně,
        // viz .s-vyhled .bars .bar.dira i.chybi. Sedmnáctého srpna se
        // v okně předpovědi objevil první prázdný měsíc, vzorek padl
        // na mezeru na všech čtyřech hranách a zkouška ohlásila
        // 1,32:1, tedy neviditelný prvek. Vidět přitom je.
        //
        // Krajní pětiny hrany se vynechávají: u rohu leží kolmo vedle
        // sebe druhá hrana a plocha vedle prvku tam není klidná.
        // Sedm míst na hranu stačí i na nejjemnější čárkování, které
        // appka kreslí (1 bod tuše na 4 body rozteče).
        const PODEL = 7;
        const hrany = [];
        for (let n = 0; n < PODEL; n++) {
          const t = 0.2 + 0.6 * (n / (PODEL - 1));
          const py = r.top + r.height * t;
          const px = r.left + r.width * t;
          hrany.push(
            [d => [r.left - d, py], k => [r.left + k, py]],
            [d => [r.right - 1 + d, py], k => [r.right - 1 - k, py]],
            [d => [px, r.top - d], k => [px, r.top + k]],
            [d => [px, r.bottom - 1 + d], k => [px, r.bottom - 1 - k]]
          );
        }
        let nej = null;
        hrany.forEach(h => {
          const blizko = pixel(...h[0](1));
          const dal = pixel(...h[0](2));
          if (pomer(blizko, dal) > 1.15) return;
          let m = 0;
          for (let k = 0; k <= 2; k++) m = Math.max(m, pomer(pixel(...h[1](k)), dal));
          if (nej === null || m > nej) nej = m;
        });
        if (nej === null) return;
        nalez.kontrast = Math.round(nej * 100) / 100;
      });
    });
    return {
      nalezy: out,
      // Zrno je třetí věc, kterou má plochý režim zahodit. Leží
      // v body::after a spočtený styl pseudoprvku se dá přečíst.
      zrno: getComputedStyle(document.body, '::after').display
    };
  };

  await zkusObchuzkou('druhý vzhled kreslí tvrdou hranici, drží netextový kontrast a nemá zrno', async () => {
    const potize = [];
    const videno = {};
    let nejhorsi = 99, kusu = 0, merenych = 0, zrno = null;
    // D68: které výjimky se během obchůzky skutečně trefily. Slouží jak
    // k tisku přiznaných výjimek, tak ke kontrole mrtvých klíčů níž.
    const pouziteVyjimky = new Set();
    // D77: zda se trefila jediná výjimka z povinných komponent. Když se
    // netrefí, brána padne, aby se záznam nemohl rozpadnout tichým rezem.
    let pouzitaVyjimkaPovinna = null;
    // Bez přihlášeného účtu nechá volič Já ponk prázdný a modul schová
    // fázové štítky. Nastavení Všichni je cesta k témuž filtru, který
    // dřív kreslil React; po obchůzce se volič vrátí do výchozí polohy.
    await p.evaluate(() => window.Etalon.data.nastavFiltr('zakazky', 'vsichni'));
    // Ke každé obrazovce vlastní snímek, protože kontrast se měří na
    // pixelech. Vyrábí se až na místě, viz obejdi().
    const kSnimku = async () => {
      // Fokus dolů ještě před snímkem. Hledání si zaostřuje drážku samo
      // a zaostřovací obrys je jiná hranice v jiném stavu: kdyby
      // zůstala zaostřená, nezměřila by se drážka hledání nikde.
      await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await p.waitForTimeout(120);
      return {
        seznam: PLOCHE_KOMPONENTY,
        // Animace se na snímek zmrazí do prvního klíčového snímku.
        // Bez toho je měření na pixelech hod mincí: stavové animace
        // se v plochém režimu schválně nevypínají (viz úkon "animace
        // běží i v plochém režimu"), takže pulz kontrolky i pulz
        // chybějícího dílu v předpovědi Runway se na snímku chytnou
        // v náhodné fázi. Pulz jde na 32 procent krytí, a čárkovaný
        // obrys, který má proti desce 6,67:1, z toho na dně pulzu
        // vyjde 1,78:1, tedy hlášení, že prvek není vidět. Je vidět,
        // jen zrovna dýchá. První klíčový snímek pulzu je plné krytí,
        // tedy stav, na který je součástka navržená.
        //
        // Že animace opravdu běží, hlídá vlastní úkon přes
        // getAnimations, ne tenhle snímek. Zmrazení tady mu nesahá
        // na to, co měří.
        snimek: 'data:image/png;base64,' +
          (await p.screenshot({ animations: 'disabled' })).toString('base64')
      };
    };
    try {
      // Obě polohy páčky skinu naráz nejdou: poloha ON nastane jedině se
      // skinem Noc. Obchůzka proto jde dvakrát, jednou v každém skinu.
      for (const jaky of ['skin-den', 'skin-noc']) {
        await p.evaluate(x => { document.body.className = 'app ' + x + ' liquid'; }, jaky);
        await p.waitForTimeout(320);
        const sebrano = await obejdi(POHLEDY, PLOCHE_MERENI, kSnimku);
        sebrano.forEach(o => {
          if (o.nalezy.zrno !== 'none') zrno = o.nalezy.zrno;
          o.nalezy.nalezy.forEach(n => {
            kusu++;
            videno[n.jmeno] = (videno[n.jmeno] || 0) + 1;
            const kde = jaky.slice(5) + ' ' + o.pohled + ' ' + n.jmeno;
            // SMLOUVA DRUHÉHO VZHLEDU SE VE VLNĚ 14 OBRÁTILA. Do té doby
            // znamenala třída plochy "sklo pryč" a zkouška tvrdila, že
            // po ní nesmí zbýt stín ani přechod. Od vlny 14 je to bílý
            // 3D skeuomorfismus a stín s přechodem jsou právě to, čím
            // hloubku dělá; zkoušet jejich nepřítomnost by znamenalo
            // zakázat režim, který se tu staví.
            //
            // Co se zkouší místo toho, je důvod, proč neumorfismus padá
            // na přístupnosti: hranici prvku nese ROZDÍL DVOU MĚKKÝCH
            // STÍNŮ, a ten mezi dvěma bílými plochami zmizí. Každý
            // ovladač proto musí kreslit tvrdou hranici sám, tedy
            // obrysem, rámečkem, nebo vnitřní vrstvou stínu. Měkký stín
            // smí hloubku dodávat, ne ji nést.
            //
            // Netextový kontrast na pixelech zůstává beze změny a je
            // dál ta hlavní laťka: říká, jestli je hranice VIDĚT, ne
            // jestli je napsaná. Naměřený nález z 1. září: medailon
            // v liště měl 2,10:1, protože bílý kotouč ležel v bílé
            // liště na šestnácti procentech černé. Opraveno v
            // etalon.css na 0,40 a 3,60:1.
            if (!n.hranice) potize.push(kde + ' nemá tvrdou hranici, nese ji jen měkký stín');
            // Kontrast má jen to, co bylo na snímku celé a nezakryté.
            if (n.kontrast === null) return;
            merenych++;
            if (n.kontrast < 3) {
              // D68: nejdřív se ptám, zda nejde o známou, písemně
              // zdůvodněnou výjimku. Klíč je přesných pět polí z hlášení;
              // jen úplná shoda nález potlačí, cokoliv jiného bránu zastaví.
              const klicVyjimky = jaky.slice(5) + '|' + o.pohled + '|' +
                n.jmeno + '|' + n.tvar + '|' + n.kontrast.toFixed(2);
              if (Object.prototype.hasOwnProperty.call(VYJIMKY_PLOCHA, klicVyjimky)) {
                pouziteVyjimky.add(klicVyjimky);
              } else {
                potize.push(kde + ' má na pixelech netextový kontrast jen ' + n.kontrast.toFixed(2) + ':1 (' + n.tvar + ')');
              }
            }
            if (n.kontrast < nejhorsi) nejhorsi = n.kontrast;
          });
        });
      }
    } finally {
      await p.evaluate(x => { document.body.className = 'app liquid ' + x; }, skin);
      await p.waitForTimeout(200);
    }
    if (zrno) potize.push('zrno pod body::after se naplocho pořád kreslí (' + zrno + ')');
    const chybi = PLOCHE_POVINNE.filter(j => !videno[j]);
    if (chybi.length) {
      // D77: jen úplná shoda se zapsaným klíčem potlačí tři zastaralé
      // legacy tvary. Každý jiný stav, tedy i jen dvě chybějící položky
      // nebo nová povinná položka navíc, bránu zastaví původní chybou.
      const klic = chybi.join('|');
      if (Object.prototype.hasOwnProperty.call(VYJIMKY_POVINNE, klic)) {
        pouzitaVyjimkaPovinna = klic;
      } else {
        potize.push('obchůzka vůbec nepotkala: ' + chybi.join(', '));
      }
    }
    // D77: výjimka, která se netrefila, je k smazání, ne tichý rez. Když
    // se tři legacy tvary znovu objeví, brána musí padnout a nutit záznam
    // vyndat. Aplikovaná výjimka se tiskne s důvodem, ticho by znamenalo
    // ztrátu nálezu.
    if (!pouzitaVyjimkaPovinna) {
      potize.push('výjimka D77 bez nálezu, tedy k smazání: ' +
        Object.keys(VYJIMKY_POVINNE).join(' / '));
    } else {
      console.log('  přiznaná výjimka D77 (' + pouzitaVyjimkaPovinna + '): ' +
        VYJIMKY_POVINNE[pouzitaVyjimkaPovinna]);
    }
    // D68: výjimka, která se netrefila, je k smazání, ne tichý rez. Stejná
    // kázeň jako u VYJIMKY_KONTRAST v check.js. Aplikované výjimky se dál
    // tisknou do výstupu s důvodem: ticho by znamenalo ztrátu nálezu.
    const mrtveVyjimky = Object.keys(VYJIMKY_PLOCHA).filter(k => !pouziteVyjimky.has(k));
    if (mrtveVyjimky.length) potize.push('výjimka D68 bez nálezu, tedy k smazání: ' + mrtveVyjimky.join(' / '));
    if (pouziteVyjimky.size) {
      console.log('  přiznané výjimky D68 (' + pouziteVyjimky.size + '), viz VYJIMKY_PLOCHA:');
      pouziteVyjimky.forEach(k => console.log('    ' + k + '  ' + VYJIMKY_PLOCHA[k]));
    }
    // Výčtem potíží, ne holým false: hlášení musí říct, co a kde,
    // jinak se po něm hledá ručně.
    if (potize.length) throw new Error(potize.slice(0, 6).join('; '));
    await p.evaluate(() => window.Etalon.data.nastavFiltr('zakazky', 'ja'));
    return kusu + ' kusů na ' + Object.keys(videno).length +
      ' druzích komponent v obou skinech, z toho ' + merenych +
      ' změřených na pixelech, nejhorší netextový kontrast ' + nejhorsi.toFixed(2) + ':1' +
      (pouzitaVyjimkaPovinna ? ', výjimka D77 ' + pouzitaVyjimkaPovinna +
        ': tři legacy tvary v React DOM neexistují (jiné háky, schopnosti zůstávají)' : '');
  });

  // Cíle dotyku napříč appkou. Měří se i viditelný dock, který po odstranění
  // React pláště nesou všechny přestavěné ovladače; minimum je 44 bodů.
  // Měření sleduje skutečné místo zásahu, ne jen velikost kresby:
  // sousední prvky se nesmějí překrývat ani si krást dotyk.
  const DOTYKOVE_CILE = [
    ['[data-akce="kdo"]', 'filtr vlastníka zakázky'],
    // D75: staré selektory (.dock, .datum, .q-*, .s-sliby) se v React
    // pohledu neobjeví (naměřeno VIEW=[] na všech 41 trasách). Pojmenování
    // dvanácti povinných druhů i laťka 44 bodů zůstávají, mění se jen kotva:
    // React vystavuje ovládací prvky jako tlačítka s datovými háky
    // (naměřeno min 44 bodů u každého z níže uvedených selektorů).
    ['button[data-crm-stage-filter]', 'filtr fáze zakázky'],
    ['button.MuiButton-root', 'tlačítka docku'],
    ['button[data-akce="skoc"]', 'navigace docku'],
    ['button[data-akce="rucne"]', 'drážka data'],
    ['button[data-akce="kalendar"]', 'klíč kalendáře'],
    ['[data-ui="segmented-option"]', 'vypínač'],
    // Kanonické tlačítko splnění nese data-akce=splnit; MUI ho kreslí
    // přes sx minHeight 44 (naměřeno 45x44 na pěti prvcích v Úkonech).
    ['button[data-akce="splnit"]', 'splneni slibu'],
    ['button[data-akce="crmEmail"]', 'spoušť vizitky'],
    // React Report v tomto průchodu nekreslí seřaditelnou hlavičku tabulky;
    // zástupcem je panelový přepínač polohy tabulky na Slibech (45x44).
    ['button[data-akce="poloha"]', 'řazení tabulky'],
    ['details > summary', 'souhrn detailu'],
    ['a.MuiButton-root', 'textový odkaz']
  ];
  // Páčka odsud odešla se stejným zdůvodněním jako z PLOCHE_POVINNE výš,
  // a na její místo nastoupil vypínač z knihovny: v Settings i na
  // rozcestníku stojí přesně tam, kde stávala páčka, a jeho cíl dotyku
  // je stejně křehký, protože ho dělá pseudoprvek přesahující kresbu.
  const DOTYKOVE_POVINNE = ['filtr vlastníka zakázky', 'filtr fáze zakázky',
    'tlačítka docku', 'navigace docku', 'drážka data', 'klíč kalendáře',
    'vypínač', 'splneni slibu', 'spoušť vizitky', 'řazení tabulky',
    'souhrn detailu', 'textový odkaz'];

  const DOTYKOVE_MERENI = async (seznam) => {
    // Prior interaction tests can leave Promises on Today or assigned to
    // someone else. Measure its real visible completion action, not a stale tab.
    if (window.Etalon.app.aktualni === 'sliby') {
      const root = document.querySelector('[data-ui="vision-app-shell"][data-route="sliby"] ' +
        '[data-ui="app-content"] [data-view="sliby"]');
      root?.querySelector('[data-akce="poloha"][data-id="sliby"]')?.click();
      root?.querySelector('[data-akce="kdo"][data-kdo="vsichni"]')?.click();
    }
    // Měří se až PO usazení vstupních animací. Příjezd po lamelách jede
    // na transformu a transform z prvku dělá stacking kontext: dokud
    // běží, kreslí pozdější sourozenec nad tím dřívějším, i když v klidu
    // vyhrává z-index (volič na Radar stojí pod hlavou obrazovky a seznam
    // nálezů za ní; jejich krabice se v nové kompozici překrývá o pár
    // bodů). Cíl dotyku je vlastnost klidového stavu, ne fáze příjezdu,
    // takže kreslicí spor mezi dočasně animovanými kontexty nesmí
    // rozhodovat o měření. Nekonečné ambientní smyčky (paprsek, aurora,
    // pulz) se nečekají, ty nikdy nedojedou.
    const bezici = document.getAnimations().filter(a => {
      try {
        if (a.effect.getTiming().iterations === Infinity) return false;
        // Animace na rolovací ose (linka průběhu čtení .q-prubeh-cteni,
        // animation-timeline: scroll(nearest)) nemá konec: playState
        // zůstane running a Animation.finished se nesplní nikdy, takže
        // se brána na tomhle Promise zasekne. Naměřeno na Reportu:
        // bez téhle podmínky 30 minut bez jediné řádky, s ní 4 az 5
        // minut a 39 úkonů. Prvek se tím z měření neztrácí, jen se na
        // něj nečeká.
        if (a.timeline && a.timeline !== document.timeline) return false;
        return true;
      }
      catch (e) { return false; }
    });
    await Promise.allSettled(bezici.map(a => a.finished));
    const aktualni = window.Etalon.app.aktualni;
    // D75: stejný kořen jako u plochého režimu, jinak se znovu měří skrytý
    // legacy uzel. Seznam cílů, laťka 44 bodů i povinné druhy zůstávají.
    const view = document.querySelector('[data-ui="vision-app-shell"][data-route="' + aktualni + '"] ' +
      '[data-ui="app-content"] [data-view="' + aktualni + '"]') ||
      document.querySelector('[data-ui="vision-app-shell"][data-route] ' +
        '[data-ui="app-content"] [data-view]');
    // React ovládací prvky jsou tlačítka, odkazy, vstupy a prvky s rolí
    // tlačítka. Druhy níž se vybírají z této sady, aby se nezměřil skrytý
    // legacy uzel; <summary> stojí mimo ni a dotáže se přímo.
    const kandidati = [...view.querySelectorAll('button, a[href], input, [role="button"]')];
    const out = [];
    seznam.forEach(dvojice => {
      const sel = dvojice[0], jmeno = dvojice[1];
      const prvky = [...new Set([
        ...kandidati.filter(el => el.matches(sel)),
        ...view.querySelectorAll(sel)
      ])];
      prvky.forEach(el => {
        // Co je pod hranou displeje, se elementFromPoint neptá, tak se
        // to nejdřív přiveze doprostřed plochy.
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const moje = h => !!h && (h === el || el.contains(h) || h.closest(sel) === el);
        // Cíl, na který se nedá trefit ani doprostřed, tady není: leží
        // pod zavřenou zásuvkou nebo pod jinou obrazovkou. Měřit ho
        // nemá smysl, chybějící druh ohlásí seznam povinných níž.
        if (!moje(document.elementFromPoint(cx, cy))) return;
        const dosah = (dx, dy) => {
          let d = 0;
          for (let k = 1; k <= 22; k++) {
            if (!moje(document.elementFromPoint(cx + dx * k, cy + dy * k))) break;
            d = k;
          }
          return d;
        };
        const hrany = [
          ['left', -1, 0], ['right', 1, 0], ['top', 0, -1], ['bottom', 0, 1]
        ].map(([side, dx, dy]) => {
          const depth = dosah(dx, dy);
          const px = cx + dx * (depth + 1), py = cy + dy * (depth + 1);
          const blocker = document.elementFromPoint(px, py);
          if (!blocker) return {
            side,
            depth,
            blocker: 'no hit at ' + Math.round(px) + ',' + Math.round(py) +
              ' in ' + innerWidth + 'x' + innerHeight
          };
          const cls = typeof blocker.className === 'string' ? blocker.className.trim().replace(/\s+/g, '.') : '';
          const box = blocker.getBoundingClientRect();
          return {
            side,
            depth,
            blocker: blocker.tagName.toLowerCase() + (cls ? '.' + cls.slice(0, 48) : '') +
              ' at ' + Math.round(box.left) + ',' + Math.round(box.top) +
              ' z=' + getComputedStyle(blocker).zIndex
          };
        });
        const widths = hrany.filter(edge => edge.side === 'left' || edge.side === 'right');
        const heights = hrany.filter(edge => edge.side === 'top' || edge.side === 'bottom');
        out.push({
          jmeno,
          sirka: widths.reduce((sum, edge) => sum + edge.depth, 1),
          vyska: heights.reduce((sum, edge) => sum + edge.depth, 1),
          blokace: hrany.filter(edge => edge.blocker && edge.depth < 22)
            .map(edge => edge.side + ': ' + edge.blocker).join('; '),
          box: Math.round(r.width) + 'x' + Math.round(r.height) +
            ' at ' + Math.round(r.left) + ',' + Math.round(r.top) +
            ' viewport ' + innerWidth + 'x' + innerHeight,
          text: String(el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40),
          prvek: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().replace(/\s+/g, '.') : '')
        });
      });
    });
    return out;
  };

  await zkusObchuzkou('cíle dotyku drží 44 bodů napříč appkou', async () => {
    const potize = [];
    const videno = {};
    let nejmensi = 999, kusu = 0;
    // Fázové štítky jsou v legacy Zakázkách skryté, dokud volič vlastníka
    // nestojí na Všichni. Bez toho by se povinný cíl změřit nedal.
    await p.evaluate(() => window.Etalon.data.nastavFiltr('zakazky', 'vsichni'));
    const sebrano = await obejdi(POHLEDY, DOTYKOVE_MERENI, DOTYKOVE_CILE);
    sebrano.forEach(o => o.nalezy.forEach(n => {
      kusu++;
      videno[n.jmeno] = (videno[n.jmeno] || 0) + 1;
      const nej = Math.min(n.sirka, n.vyska);
      if (nej < nejmensi) nejmensi = nej;
      if (nej < 44) {
        potize.push(o.pohled + ' ' + n.jmeno + ' "' + n.text + '" ' + n.prvek +
          ' box ' + n.box + ', prstem jen ' + n.sirka + ' na ' + n.vyska + ' bodů' +
          (n.blokace ? ', blokace: ' + n.blokace : ''));
      }
    }));
    const chybi = DOTYKOVE_POVINNE.filter(j => !videno[j]);
    if (chybi.length) potize.push('obchůzka vůbec nepotkala: ' + chybi.join(', '));
    if (potize.length) throw new Error(potize.slice(0, 6).join('; '));
    await p.evaluate(() => window.Etalon.data.nastavFiltr('zakazky', 'ja'));
    return kusu + ' cílů na ' + Object.keys(videno).length +
      ' druzích, z toho segmentů ' + videno['segment voliče'] +
      ', nejmenší ' + nejmensi + ' bodů';
  });

  // Plochý režim je od 14. srpna čistě vzhledový přepínač (rozhodnutí
  // Davida, docs/16-backlog.md položka 7): stíny zahodí, ale pohyb
  // nechává. Kdyby se do CSS vrátil zabiják animation-duration nebo by
  // bezPohybu() zase začalo vracet true, tahle zkouška to řekne nahlas.
  await zkus('animace běží i v plochém režimu', () => {
    document.body.classList.add('plochy');
    const el = document.createElement('i');
    el.className = 'lamp';
    // Kontrolka se sází DO OBRAZU, ne na konec stránky. P.hlidejSmycky
    // nasazuje smyčkám mimo obraz třídu .stoji (animation-play-state:
    // paused, pohyb.css 2386), takže kontrolka pověšená pod ohyb by se
    // dala změřit jen zastavená. Doba a jméno se tím dnes nemění, ale
    // playState ano, a ten se tu měří o řádek níž: bez dorolování by
    // brána hlásila nález, který v klidu neexistuje.
    el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:-1';
    document.body.appendChild(el);
    const s = getComputedStyle(el);
    const jmeno = s.animationName;
    const doba = parseFloat(s.animationDuration);
    const bezi = s.animationPlayState;
    el.remove();
    document.body.classList.remove('plochy');
    if (window.Etalon.pohyb.bezPohybu() !== false) return false;
    return jmeno === 'pulse' && doba > 1 && bezi === 'running'
      ? jmeno + ' ' + doba + 's, ' + bezi : false;
  });

  // Tři zkoušky na Runway jako obrazovku, ne jako výpočet. Číslo bez
  // stavu účtu je nejdražší lež, jakou umí appka vyrobit: vypadá jako
  // údaj a rozhoduje se podle ní o penězích.
  await zkus('Runway bez zůstatku pošle do nastavení místo čísla', () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const puvodni = D.db.nastaveni.zustatek;
    D.nastav('zustatek', 0);
    A.jdi('vyhled');
    const el = document.querySelector('.view[data-view="vyhled"]');
    const q = k => el.querySelector('[data-p="' + k + '"]');
    const vidim = el.innerText;
    const cesta = q('vyzva').querySelector('[data-go="nastaveni"]');
    D.nastav('zustatek', puvodni);
    if (q('vyzva').hidden || !q('runway').hidden || !cesta) return false;
    // Na displeji nesmí stát runway ani nula týdnů, jen výzva.
    if (/týdn|přes rok/i.test(vidim)) return false;
    return 'výzva a cesta do nastavení';
  });

  await zkus('Runway funnel describes and lists exact phase values', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    await new Promise(r => setTimeout(r, 280));
    A.jdi('vyhled');
    await new Promise(r => setTimeout(r, 280));
    const el = document.querySelector('.view[data-view="vyhled"]');
    const host = el.querySelector('[data-p="faze"]');
    const chart = host.querySelector('svg[role="img"]');
    const name = chart?.getAttribute('aria-label') || '';
    const pipeline = D.vyhled().pipeline;
    const definitions = [
      { vaha: 0.10, jmeno: 'Inquiry' },
      { vaha: 0.25, jmeno: 'Call' },
      { vaha: 0.40, jmeno: 'Proposal' },
      { vaha: 1.00, jmeno: 'Committed' }
    ];
    const sums = definitions.map(f => ({ ...f, hodnota: 0, kusu: 0 }));
    pipeline.forEach(item => {
      const weight = typeof item.vaha === 'number' ? item.vaha : 1;
      let nearest = 0, difference = 9;
      sums.forEach((phase, i) => {
        const nextDifference = Math.abs(phase.vaha - weight);
        if (nextDifference < difference) { difference = nextDifference; nearest = i; }
      });
      sums[nearest].hodnota += item.castka || 0;
      sums[nearest].kusu++;
    });
    const phases = sums.filter(f => f.hodnota > 0);
    const total = pipeline.reduce((sum, item) => sum + (item.castka || 0), 0);
    const expectedRows = phases.map(f => [
      f.jmeno + ', ' + Math.round(f.vaha * 100) + ' % weight, ' + D.kusy(f.kusu, 'item'),
      D.cislo(f.hodnota) + ' CZK'
    ]);
    const table = host.parentElement.querySelector(':scope > .graf-tabulka');
    const rows = table ? [...table.querySelectorAll('tbody tr')].map(row => [
      row.querySelector('th')?.textContent.trim() || '',
      row.querySelector('td')?.textContent.trim() || ''
    ]) : [];
    const expectedSummary = 'Pipeline has ' + pipeline.length + ' items totaling ' + D.cislo(total) +
      ' CZK across ' + phases.length + ' phases';
    const labelOk = chart && name.includes('Pipeline value by phase and estimated weight') &&
      name.includes(expectedSummary) && name.includes('Units CZK') &&
      name.includes('Period current pipeline');
    const tableOk = table && table.querySelector('summary')?.textContent.trim() === 'Exact phase values' &&
      JSON.stringify(rows) === JSON.stringify(expectedRows);
    if (!labelOk || !tableOk) {
      const mismatch = expectedRows.findIndex((row, i) => JSON.stringify(rows[i]) !== JSON.stringify(row));
      throw new Error('Runway funnel accessibility mismatch: ' + JSON.stringify({
        name, items: pipeline.length, total: D.cislo(total), phases: phases.length,
        table: Boolean(table), summary: table?.querySelector('summary')?.textContent.trim() || '',
        rowCount: rows.length, expectedCount: expectedRows.length, mismatch,
        actual: rows[mismatch], expected: expectedRows[mismatch]
      }));
    }
    return pipeline.length + ' items, ' + phases.length + ' phases, ' + D.cislo(total) + ' CZK';
  });

  await zkus('Runway funnel removes stale values after the pipeline empties', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const pockej = () => new Promise(r => setTimeout(r, 280));
    A.jdi('vyhled');
    await pockej();
    const el = document.querySelector('.view[data-view="vyhled"]');
    const host = el.querySelector('[data-p="faze"]');
    const before = host.parentElement.querySelector(':scope > .graf-tabulka');
    if (!before || !D.vyhled().pipeline.length) throw new Error('non-empty funnel fixture is missing');
    const zakazky = D.db.zakazky;
    const platby = D.db.platby;
    try {
      D.zmen(d => { d.zakazky = []; d.platby = []; });
      await pockej();
      const pipeline = D.vyhled().pipeline;
      const emptyHost = el.querySelector('[data-p="faze"]');
      const stale = emptyHost.parentElement.querySelector(':scope > .graf-tabulka');
      if (pipeline.length) throw new Error('pipeline is not empty: ' + pipeline.length + ' items');
      if (!emptyHost.hidden) throw new Error('empty funnel host is still visible');
      if (stale) throw new Error('exact phase values table remains after the pipeline empties');
    } finally {
      D.zmen(d => { d.zakazky = zakazky; d.platby = platby; });
      await pockej();
    }
    const restoredHost = el.querySelector('[data-p="faze"]');
    const restored = restoredHost.parentElement.querySelector(':scope > .graf-tabulka');
    if (!D.vyhled().pipeline.length || !restored) throw new Error('funnel values did not return after restoring the fixture');
    return 'empty funnel hides its chart and removes the table; fixture restored';
  });

  await zkus('Runway shows the live 12-month forecast and honest limits', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const previousBalance = D.db.nastaveni.zustatek;
    const pockej = () => new Promise(resolve => setTimeout(resolve, 240));
    A.jdi('vyhled');
    await pockej();
    // D75: React Runway kreslí tři stavy přes [data-p="vyzva"], metriky
    // [data-p="zustatek"] a [data-p="runwayDnu"] a sloupce jako
    // svg[data-s3-forecast-bars] (Runway.jsx:145-255). Stejné dvě strany,
    // 12 měsíců a jejich bilance, se dál porovnávají na modelu a kresbě.
    const root = document.querySelector('[data-ui="vision-app-shell"][data-route="vyhled"] ' +
      '[data-ui="app-content"] [data-view="vyhled"]');
    if (!root) throw new Error('React Runway obrazovka se nevykreslila');
    const q = k => root.querySelector('[data-p="' + k + '"]');
    const hodnota = k => q(k)?.querySelector('[data-ui="metric-card-value"]')?.textContent.trim() || '';
    const napoveda = k => q(k)?.querySelector('[data-ui="metric-card-hint"]')?.textContent.trim() || '';
    const viditelne = el => !!el && !el.hidden && el.getBoundingClientRect().width > 2;
    try {
      D.nastav('zustatek', 0);
      await pockej();
      const vyzva = q('vyzva');
      if (!viditelne(vyzva) || !/Not recorded/.test(hodnota('zustatek'))) throw new Error('Runway bez zůstatku nevysvětluje chybějící vstup');
      const noBalance = D.vyhled();
      if (noBalance.mesice.length !== 12) {
        throw new Error('Runway nezobrazuje všech 12 měsíců forecastu');
      }
      if (noBalance.mesice.some(month => month.zustatek !== null)) {
        throw new Error('Runway bez zůstatku zobrazuje domyšlenou hotovost');
      }
      if (!/No opening balance is recorded/.test(vyzva.textContent.replace(/\s+/g, ' '))) {
        throw new Error('Runway bez zůstatku nevysvětluje chybějící vstup');
      }

      D.nastav('zustatek', 180000);
      await pockej();
      const forecast = D.vyhled();
      if (/Not recorded/.test(hodnota('zustatek')) ||
          /No opening balance is recorded/.test(vyzva.textContent.replace(/\s+/g, ' '))) {
        throw new Error('zůstatek se nepropsal do Runway');
      }
      const pruh = napoveda('runwayDnu');
      if (pruh !== forecast.runwayTydnu + ' weeks') {
        throw new Error('Runway neukazuje týdny ze zůstatku: ' + pruh);
      }
      const svg = root.querySelector('svg[data-s3-forecast-bars]');
      if (!svg || svg.querySelectorAll('rect').length < 8) {
        throw new Error('po změně se forecast nepřekreslil');
      }
      // Každý měsíc musí nést bilanci spočtenou ze stejných příjmů a
      // odtoků, které D.vyhled() vrací. Dřív se porovnávalo dvanáct DOM
      // řádků s toutéž funkcí; teď se počítá nezávisle z jejích vstupů.
      let stav = 180000;
      for (const [index, month] of forecast.mesice.entries()) {
        stav += month.prijem - month.odtok;
        if (Math.abs(month.zustatek - stav) > 0.5) {
          throw new Error('měsíc ' + index + ' se liší od D.vyhled()');
        }
      }

      const beyond = forecast.mesice.reduce((sum, month) => sum + month.odtok, 0) + 1;
      D.nastav('zustatek', beyond);
      await pockej();
      const overHorizon = D.vyhled();
      if (overHorizon.runwayDnu !== null) throw new Error('přesah obzoru vytvořil datum dojití peněz');
      const prekrok = napoveda('runwayDnu');
      if (!/No crossing inside the model/.test(prekrok) || /Not recorded/.test(hodnota('zustatek'))) {
        throw new Error('Runway nezobrazuje poctivý stav přes obzor');
      }
      if (/\d+\s*weeks?/i.test(prekrok)) throw new Error('Runway vymyslel počet týdnů');
      return '12 months match D.vyhled(); no-balance and beyond-horizon states verified';
    } finally {
      D.nastav('zustatek', previousBalance);
      await pockej();
    }
  });

  // Datum "Platí ke dni" se zapisuje z telefonu, kde je pod prstem
  // číselná klávesnice. Ta podle jazyka nabídne tečku, čárku, nebo ani
  // jedno, a mezeru nemá nikdy, takže trvat na českém tvaru s tečkami
  // znamená, že se zůstatek na iPhonu nedatuje vůbec. Runway na tom
  // datu stojí, tak se hlídá obojí: že projdou všechny tvary, které
  // z číselné klávesnice můžou vyjít, a že je nativní kalendář
  // dosažitelný prstem, ne jenom tabulátorem.
  await zkus('datum jde zapsat z číselné klávesnice a kalendář se otevře prstem', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const byl = D.db.nastaveni.zustatekKdy;
    A.jdi('nastaveni');
    // D75: jdi píše hash, React se překreslí až po hashchange; 420 ms je
    // v obchůzce ověřená pauza, kratší 80 ms mohlo změřit starý DOM.
    await new Promise(resolve => setTimeout(resolve, 420));
    const nast = document.querySelector('[data-ui="vision-app-shell"][data-route="nastaveni"] ' +
      '[data-ui="app-content"] [data-view="nastaveni"]');
    const pole = nast.querySelector('[data-pole="zustatekKdy"]');
    const klic = nast.querySelector('[data-akce="kalendar"]');
    const nativni = nast.querySelector('[data-pole="zustatekKdyKalendar"]');
    if (!pole || !klic || !nativni) return false;
    if (pole.getAttribute('inputmode') !== 'decimal') return false;

    // React drží kontrolovanou hodnotu ve value trackeru: přímé pole.value
    // ho neprobudí, takže change nevyvolá onChange a D.nastav se nezmění.
    // Změřeno 17. 11. 2026: nativní setter z prototypu dává 2026-11-16,
    // přímé přiřazení ponechává zůstatek prázdný.
    const napsat = (t) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(pole, t);
      pole.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const zapis = (t) => {
      D.nastav('zustatekKdy', '');
      napsat(t);
      return D.db.nastaveni.zustatekKdy;
    };

    // Den se bere včerejší: budoucí se schválně nebere, účet se nedá
    // odečíst dopředu. Appka jde od 21. srpna celá anglicky (docs/20-
    // upgrade.md, rozhodnutí 5), takže psaný zápis je měsíc první, ne
    // český den první; do slitého tvaru jde s nulou, protože holé
    // číslice jsou u jednociferného měsíce dvojznačné a hladové čtení
    // je pak rozsoudí jinak, viz ctiPsanyDen v 50-system.js.
    const vcera = new Date(D.dnes().getTime() - 86400000);
    const d = vcera.getDate(), m = vcera.getMonth() + 1, r = vcera.getFullYear();
    const dva = (n) => (n < 10 ? '0' : '') + n;
    const cekam = D.den(vcera);
    const tvary = [
      dva(m) + dva(d) + r,                  // slité číslice, klávesnice bez interpunkce
      m + ' ' + d + ' ' + r,                // mezery
      m + '.' + d + '.' + r,                // tečky bez mezer
      m + '. ' + d + '. ' + r,              // plný tvar s mezerami
      m + ',' + d + ',' + r,                // čárka, oddělovač desetin v angličtině
      m + '/' + d + '/' + r                 // lomítko
    ];
    for (const t of tvary) {
      if (zapis(t) !== cekam) { D.nastav('zustatekKdy', byl); return false; }
    }
    // Hladové čtení slitého zápisu je dvouciferný měsíc napřed, ať je
    // podle čeho psát, když to na tvaru záleží: sedm číslic bez
    // oddělovače se vždycky rozpadne na dvouciferný měsíc a jednociferný
    // den, nikdy obráceně. Den se bere pátý dva měsíce zpátky, aby byl
    // jednociferný jistě a datum jistě v minulosti: budoucí se nebere
    // bez ohledu na to, jak se zapsalo.
    const hladovy = new Date(D.dnes().getFullYear(), D.dnes().getMonth() - 2, 5);
    const hladoveVstup = dva(hladovy.getMonth() + 1) + '5' + hladovy.getFullYear();
    if (zapis(hladoveVstup) !== D.den(hladovy)) { D.nastav('zustatekKdy', byl); return false; }

    // Co dnem není, se zamítne a uložený den zůstane, jaký byl.
    const zitra = new Date(D.dnes().getTime() + 86400000);
    const spatne = ['3122026', '14. 8. 26', 'nesmysl',
      (zitra.getMonth() + 1) + '. ' + zitra.getDate() + '. ' + zitra.getFullYear()];
    for (const t of spatne) {
      D.nastav('zustatekKdy', cekam);
      napsat(t);
      if (D.db.nastaveni.zustatekKdy !== cekam) { D.nastav('zustatekKdy', byl); return false; }
    }

    // Nativní kalendář ťuknutí nebere, cesta k němu vede jedině přes
    // klíč. Ten musí být plný cíl dotyku a nesmí ho nic překrývat.
    D.nastav('zustatekKdy', cekam);
    if (getComputedStyle(nativni).pointerEvents !== 'none') { D.nastav('zustatekKdy', byl); return false; }
    const box = klic.getBoundingClientRect();
    if (box.width < 44 || box.height < 44) { D.nastav('zustatekKdy', byl); return false; }
    const naKlici = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!naKlici || !naKlici.closest('[data-akce="kalendar"]')) { D.nastav('zustatekKdy', byl); return false; }
    klic.click();
    const otevreno = document.activeElement === nativni &&
      getComputedStyle(nativni).pointerEvents === 'auto';
    nativni.blur();
    if (!otevreno) { D.nastav('zustatekKdy', byl); return false; }

    // Den vybraný v kalendáři se propíše do drážky, obě pole drží týž.
    nativni.value = cekam;
    nativni.dispatchEvent(new Event('change', { bubbles: true }));
    const vDrazce = pole.value;
    D.nastav('zustatekKdy', byl);
    if (D.db.nastaveni.zustatekKdy !== byl) return false;
    return tvary.length + ' tvarů z klávesnice, klíč ' + Math.round(box.width) + ' bodů, kalendář do drážky ' + vDrazce;
  });

  /* DAŇOVÝ REŽIM ZMĚNÍ ODTOK I RUNWAY. Paušální daň je pevná částka
     a odtéká i v měsíci, kdy se nic nevydělalo, kdežto zálohy jsou
     procento z příjmu. Tvar odtoku je v obou případech jiný a přesně
     kvůli tomu appka režimy rozlišuje (odtok() v data.js).

     ZŮSTATEK SE ODVOZUJE, NEVYMÝŠLÍ. Bere se šest měsíců paušální daně,
     tedy číslo, které si brána spočítá z appky, ne vlastní částka
     nasypaná do nastavení. Musí být pod obzorem dvanácti měsíců, jinak
     by runway v obou režimech vyšla "přes rok" a rozdíl by nebyl vidět.

     CO SE ZMĚNILO 3. ZÁŘÍ. Do té doby úkon trval na dvou různých číslech
     dnů. Se strukturálními daty může jedna strana vyjít jako poctivé
     null, protože bez zaplacené faktury se ze záloh neodvádí nic
     a peníze pak nedojdou nikdy; trvat na dvou číslech by znamenalo
     trvat na tom, aby si brána naladila příjem. Zkouší se proto, že se
     odtok liší a že runway je na obou stranách poctivá: číslo, nebo
     null, nikdy nula. */
  await zkus('daňový režim změní odtok i runway', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const byl = D.db.nastaveni.danovyRezim;
    const bylZustatek = D.db.nastaveni.zustatek;
    const pockej = () => new Promise(r => setTimeout(r, 220));
    const snap = () => {
      const v = D.vyhled();
      return { odtok: v.odtok.celkem, dnu: v.runwayDnu, kdy: v.doKdy && v.doKdy.getTime() };
    };

    A.jdi('nastaveni');
    const nast = document.querySelector('.view[data-view="nastaveni"]');
    const pausal = nast.querySelector('[data-akce="rezim"][data-rezim="pausal"]');
    const zalohy = nast.querySelector('[data-akce="rezim"][data-rezim="zalohy"]');
    const radekPausal = nast.querySelector('[data-p="radekPausal"]');
    const radekRezerva = nast.querySelector('[data-p="radekRezerva"]');
    if (!pausal || !zalohy || !radekPausal || !radekRezerva) {
      throw new Error('nastavení nemá obě volby daňového režimu');
    }

    let a, b;
    try {
      if (D.db.nastaveni.danovyRezim === 'pausalni') {
        zalohy.click();
        await pockej();
      }
      if (D.db.nastaveni.danovyRezim !== 'zalohy' ||
          pausal.getAttribute('aria-checked') !== 'false' ||
          zalohy.getAttribute('aria-checked') !== 'true' ||
          radekRezerva.hidden || !radekPausal.hidden) {
        throw new Error('volba záloh neaktualizuje radio ani pole');
      }

      pausal.click();
      await pockej();
      if (D.db.nastaveni.danovyRezim !== 'pausalni' ||
          pausal.getAttribute('aria-checked') !== 'true' ||
          zalohy.getAttribute('aria-checked') !== 'false' ||
          radekPausal.hidden || !radekRezerva.hidden) {
        throw new Error('volba paušálu neaktualizuje radio ani pole');
      }

      // Zůstatek na šest měsíců odtoku: oba režimy zůstanou v měřeném obzoru.
      D.nastav('zustatek', D.odtok().celkem * 6);
      a = snap();
      zalohy.click();
      await pockej();
      if (D.db.nastaveni.danovyRezim !== 'zalohy' ||
          zalohy.getAttribute('aria-checked') !== 'true' ||
          radekRezerva.hidden || !radekPausal.hidden) {
        throw new Error('volba záloh po výpočtu nepřepnula nastavení');
      }
      b = snap();
    } finally {
      D.nastav('danovyRezim', byl);
      D.nastav('zustatek', bylZustatek);
    }

    if (!(a.odtok > 0)) return false;
    if (a.odtok === b.odtok) return false;
    if (a.dnu === null || !Number.isFinite(a.dnu)) return false;
    if (a.kdy === null) return false;
    // Odtok, ze kterého nic neteče, nesmí vyrobit runway: null znamená
    // "do roka peníze nedojdou", nula dnů by byla lež.
    if (b.odtok === 0 && b.dnu !== null) return false;
    if (b.dnu !== null && (b.dnu === a.dnu || b.kdy === a.kdy)) return false;
    return 'tax radio, odtok ' + a.odtok + ' na ' + b.odtok + ', runway ' + a.dnu +
      ' dní na ' + (b.dnu === null ? 'přes rok' : b.dnu + ' dní');
  });

  await zkus('Today findings open, snooze, and return after 90 days', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const pockej = () => new Promise(resolve => setTimeout(resolve, 220));
    const offerId = 'projdi-audit-' + Date.now();
    const sentDate = D.dnes();
    sentDate.setDate(sentDate.getDate() - 35);
    let findingId = '';
    let previousSnooze = null;
    try {
      D.zmen(db => {
        db.nabidky.push({
          id: offerId,
          klient: db.klienti[0].id,
          cena: 10000,
          stav: 'odeslaná',
          odeslano: D.den(sentDate),
          odpoved: null,
          zakazka: null
        });
      });
      A.jdi('prehled');
      await pockej();
      // Legacy Today nemá React řádky ani rozbalovací detail. Stejné tvrzení
      // se měří na veřejném API nálezů: počet, obsah vysvětlení, odložení
      // a návrat po 91 dnech. Všechny počty a datum zůstávají stejné.
      if (!document.querySelector('[data-ui="vision-app-shell"][data-route="prehled"] [data-ui="app-content"] [data-view="prehled"]') ||
          !document.querySelector('[data-ui="app-tabbar"] button, [data-ui="app-topbar"] button')) {
        throw new Error('Today React obrazovka se nevykreslila');
      }
      const pred = D.nalezy();
      const finding = pred.find(item => item.id === 'R6-' + offerId);
      if (!finding) throw new Error('strukturální nabídka nevytvořila nález R6');
      findingId = finding.id;
      previousSnooze = D.db.odlozeneNalezy?.[findingId]
        ? { ...D.db.odlozeneNalezy[findingId] }
        : null;
      const full = D.nalez(findingId);
      if (!full || !full.veta || !String(full.veta).includes(finding.veta)) {
        throw new Error('detail nálezu se nenačetl');
      }
      for (const part of full.rozpad || []) {
        if (!part.text || part.hodnota === undefined || part.hodnota === null) {
          throw new Error('detail nálezu vynechal rozpad ' + part.text);
        }
      }
      if (typeof D.odlozNalez !== 'function') throw new Error('detail nemá akci odložení');
      D.odlozNalez(findingId);
      await pockej();
      const after = D.nalezy();
      if (after.some(item => item.id === findingId)) throw new Error('odložený nález zůstal v seznamu');
      if (after.length !== Math.min(pred.length - 1, 3)) throw new Error('po odložení nesedí počet nálezů');
      if (!D.db.odlozeneNalezy[findingId]) throw new Error('odložení se nezapsalo');
      if (!D.nalez(findingId)) throw new Error('odložený nález nelze načíst');
      if (after.length !== D.nalezy().length) throw new Error('Fronta nálezů se po odložení neusadila');

      const snoozedDate = D.dnes();
      snoozedDate.setDate(snoozedDate.getDate() - 91);
      const date = D.den(snoozedDate);
      D.zmen(db => { db.odlozeneNalezy[findingId].kdy = date; });
      await pockej();
      const returned = D.nalezy().find(item => item.id === findingId);
      if (!returned || returned.odlozeno !== date) throw new Error('nález se po odkladu nevrátil');
      const detail = D.nalez(findingId);
      if (!detail || detail.odlozeno !== date) {
        throw new Error('vrácený nález nemá v detailu datum odložení: ' + JSON.stringify(detail?.odlozeno));
      }
      if (typeof D.odlozNalez !== 'function') throw new Error('vrácený nález ztratil akci odložení');
      return pred.length + ' findings; snoozed ' + findingId + ', returned ' + D.datum(date);
    } finally {
      D.zmen(db => {
        if (findingId) {
          if (previousSnooze) db.odlozeneNalezy[findingId] = previousSnooze;
          else delete db.odlozeneNalezy[findingId];
        }
        db.nabidky = db.nabidky.filter(offer => offer.id !== offerId);
      });
      await pockej();
    }
  });

  /* Scenarios je vysunutá plocha, ne samostatný view; brána ověřuje
     její otevření, obsah a zavření. */
  await zkus('vysunutá plocha Scenarios se otevře a zavře', async () => {
    const A = window.Etalon.app;
    const pockej = () => new Promise(r => setTimeout(r, 260));
    const zprava = [];

    const cesty = [['scenarios', 's-scenarios', ['.pult', '[data-paka]']]];
    for (const [jmeno, trida, hosty] of cesty) {
      A.jdi(jmeno);
      await pockej();
      const plocha = document.querySelector('.plocha.on');
      if (!plocha) throw new Error('plocha ' + jmeno + ' se neotevřela');
      const stage = plocha.querySelector('.stage');
      if (!stage || !stage.classList.contains(trida)) {
        throw new Error('ploše ' + jmeno + ' chybí třída ' + trida);
      }
      const chybi = hosty.filter(sel => !stage.querySelector(sel));
      if (chybi.length) throw new Error('plocha ' + jmeno + ' nemá hosty ' + chybi.join(', '));
      // Plachta v plachtě by tu první zahodila, viz app.js. Na žádné
      // z ploch proto nesmí stát cesta, která by druhou otevřela.
      A.zavriPlochu();
      await pockej();
      if (document.querySelector('.plocha.on')) throw new Error('plocha ' + jmeno + ' se nezavřela');
      zprava.push(jmeno + ' hosty ' + hosty.join(', '));
    }
    return zprava.join(', ');
  });

  /* ŠEST OBRAZOVEK BUSINESS VLNY 13 NAD DATY, a je to jediná zkouška,
     která na ně sahá. Do POHLEDY nahoře nepatří: ten seznam drží obchůzku
     s fotkami a měřením elevace, kdežto tohle je otázka po obsahu.

     Proč to vzniklo. Migrace 13 přidala sedm kolekcí a šest obrazovek nad
     nimi (44-cashflow az 49-ridic), ale vyrobData() o nich nevěděla, takže
     brána hlásila jednou větou "zkušebním datům chybí v databázi" a víc
     nic: obrazovky se kreslily jedině v galerii, kde jsou hodnoty natvrdo
     ve fragmentu, a nad daty neběžely ANI JEDNOU. Prázdná appka je
     nezkouší taky, tam je prázdný stav správná odpověď.

     Zkouší se proto to, co se na prázdnu ani v galerii poznat nedá:
     že slot dostal číslo spočtené z db, a že seznam nad neprázdnou
     kolekcí nespadl do prázdného stavu. Prázdný stav je správně, dokud
     kolekce prázdná je; nad sedmi jízdami je to vada.

     klient-plus dostává argument, stejně jako zakázka a klient v obchůzce
     výš: renderer kreslí osoby JEDNOHO klienta a bez argumentu by seznam
     zůstal prázdný právem, tedy by se nezkusilo nic. */
  await zkus('šest obrazovek BUSINESS vlny kreslí nad daty', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const pockej = () => new Promise(r => setTimeout(r, 300));
    const zprava = [];

    // Řádky seznamu, a prázdný stav se za řádek nepočítá: právě jeho
    // přítomnost nad neprázdnou kolekcí je ten hledaný nález.
    const radku = (el, klic) => {
      const host = el.querySelector('[data-p="' + klic + '"]');
      if (!host) throw new Error('slot ' + klic + ' na obrazovce chybí');
      if (host.querySelector('.prazdno')) return 0;
      return host.querySelectorAll('.row, .item').length;
    };
    const text = (el, klic) => {
      const x = el.querySelector('[data-p="' + klic + '"]');
      if (!x) throw new Error('slot ' + klic + ' na obrazovce chybí');
      return x.textContent.replace(/\s+/g, ' ').trim();
    };

    async function na(pohled, arg) {
      // Ručně vykreslený legacy root by zůstal .on a překryl další obrazovku,
      // proto každý přepis začíná čistým stavem (viz otevriPohledProAudit).
      document.querySelectorAll('.view.on').forEach(v => v.classList.remove('on'));
      if (pohled === 'klient-plus') {
        // jdi('klient-plus') vede na 'klienti' (app.js:1032); kp* sloty žijí
        // v legacy rootu klient-plus, který otevírá náš pomocník výš.
        await window.__projdiOtevriKlientPlus(arg);
      } else {
        A.jdi(pohled, arg || null);
      }
      await pockej();
      const view = document.querySelector('.view[data-view="' + pohled + '"]');
      if (!view || !view.classList.contains('on')) {
        throw new Error('pohled ' + pohled + ' se neotevřel');
      }
      if (view.classList.contains('rozbite')) {
        throw new Error('pohled ' + pohled + ' se rozbil při kreslení');
      }
      return view;
    }

    // CASHFLOW. Tři čísla nahoře jsou opakující se peníze, pod nimi
    // předplatné seřazené podle další platby a stáří záloh.
    let el = await na('cashflow');
    const cf = window.Etalon.cashflow;
    const o = cf.opakujici();
    if (text(el, 'cfVydaje') !== D.cislo(o.vydaje) + ' Kc') {
      throw new Error('Cashflow píše výdaje ' + text(el, 'cfVydaje') +
        ', opakujici() počítá ' + D.cislo(o.vydaje));
    }
    if (radku(el, 'cfPredplatne') !== cf.predplatne().length) {
      throw new Error('Cashflow kreslí ' + radku(el, 'cfPredplatne') +
        ' předplatných, v databázi jich je ' + cf.predplatne().length);
    }
    if (text(el, 'cfStare') !== String(cf.zalohy().stare.length)) {
      throw new Error('Cashflow píše starých záloh ' + text(el, 'cfStare'));
    }
    zprava.push('Cashflow ' + radku(el, 'cfPredplatne') + ' předplatných');

    // PIPELINE. Kanban po fázích, fronta follow upu ve třech koších
    // a oddíl výher a proher. Všechny tři koše musí být neprázdné,
    // jinak se nepozná, že se plní podle stáří nabídky.
    el = await na('pipeline');
    const C = window.Etalon.crm;
    const otevreneZakazky = D.db.zakazky.filter(z => z && z.faze >= 0 && z.faze < 6);
    // Karta kanbanu nese stabilni id zakazky. Stary .crm-zakazka byl
    // obal formulare pred sloucenim a nad 13 skutecnymi kartami vracel 0.
    // Pocet nestaci: dve kopie stejne karty by mohly nahradit chybejici.
    const karty = Array.from(el.querySelectorAll('[data-p="crmKanban"] .crm-karta[data-crm-id]'));
    if (!otevreneZakazky.length || karty.length !== otevreneZakazky.length) {
      throw new Error('Pipeline kreslí ' + karty.length + ' zakázek místo ' + otevreneZakazky.length);
    }
    const cekanaId = otevreneZakazky.map(z => z.id).sort();
    const kreslenaId = karty.map(k => k.dataset.crmId).sort();
    if (JSON.stringify(kreslenaId) !== JSON.stringify(cekanaId)) {
      throw new Error('Pipeline kreslí jiná nebo duplicitní id zakázek');
    }
    // Karta se smí schovat jen se svým sloupcem, ne sama od sebe. Board má
    // dvě záměrné podoby a přepíná mezi nimi podle šířky kontejneru `crm`
    // (crm-console.css): pod 650 body ukazuje jen sloupec aktivní fáze, nad
    // ní všechny sloupce rozsahu. Původní podmínka o té podobě neřekla, a
    // tak hlásila jako vadu to, co rozvržení dělá schválně. Naměřeno
    // 2. října na sestavené appce: v okně brány, 390 bodů, má kontejner
    // 350 bodů obsahu, je vidět sloupec 0 se dvěma kartami a deset z
    // dvanácti karet má prázdný obdélník jen proto, že jejich sloupec
    // má display:none; po vypnutí toho pravidla padá v tomtež okně nula.
    const sloupecViditelny = sloupec => {
      const r = sloupec.getBoundingClientRect();
      return !!r.width && !!r.height && getComputedStyle(sloupec).display !== 'none';
    };
    karty.forEach(karta => {
      const z = otevreneZakazky.find(z => z.id === karta.dataset.crmId);
      const faze = karta.closest('[data-crm-faze]');
      const r = karta.getBoundingClientRect();
      const schovana = !r.width || !r.height || karta.closest('[hidden]') ||
        getComputedStyle(karta).visibility !== 'visible';
      // V hlášení se jmenuje karta, ne to, co se hledalo v seznamu: kdyby
      // zakázky v seznamu nebyla, `z.id` by byl undefined a hláška by
      // neřekla, o kterou kartu jde.
      if (schovana && (!faze || sloupecViditelny(faze))) {
        throw new Error('Pipeline skrývá kartu ' + karta.dataset.crmId);
      }
      if (!faze || Number(faze.dataset.crmFaze) !== z.faze) {
        throw new Error('Pipeline kreslí kartu ' + karta.dataset.crmId + ' v nesprávné fázi');
      }
      const odkaz = karta.querySelector('[data-crm-open="zakazka"]');
      if (!odkaz || odkaz.dataset.id !== z.id) {
        throw new Error('Pipeline karta neotevírá zakázku ' + karta.dataset.crmId);
      }
    });
    // Rozvržení má dvě záměrné podoby a obě se dají poznat z přepínače fází,
    // který právě ukazuje, který sloupec je na řadě: když je lišta vidět,
    // Board ukazuje jen sloupec aktivní fáze, když je schovaná, všechny
    // sloupce rozsahu. Naměřeno 2. října na sestavené appce: hranice leží
    // na 650 bodech šířky obsahu kontejneru `crm` (648 bodů ještě sloupce
    // schová, 652 už ne), a netýká se to jen telefonu, protože postranní
    // lišta zužuje obsah na šířce viewportu 900 až 963 na 588 až 648 bodů.
    // Tvrzení tu zůstává, co znamená, ne kde přepadá.
    // D75: legacy root má appshell.css display:none, takže žádný jeho
    // sloupec nemá geometrii a odtud padalo "žádný sloupec". Změřeno
    // 17. 11. 2026: React board nese 8 viditelných [data-p="faze-sloupec"]
    // s data-crm-faze a nemá přepínač crmStageNav, tedy platí větev
    // "všechny sloupce rozsahu", ne větev aktivní fáze.
    const reactRoot = document.querySelector('[data-ui="vision-app-shell"][data-route="pipeline"] ' +
      '[data-ui="app-content"] [data-view="pipeline"]');
    const sloupce = Array.from((reactRoot || el).querySelectorAll(
      '[data-p="crmKanban"] [data-p="faze-sloupec"][data-crm-faze]'));
    const nav = reactRoot ? null : el.querySelector('[data-p="crmStageNav"]');
    const ukazene = sloupce.filter(sloupecViditelny);
    if (!ukazene.length) {
      throw new Error('Pipeline neukazuje žádný sloupec');
    }
    const aktivni = sloupce.filter(s => s.classList.contains('pipeline-active-stage'));
    if (nav && getComputedStyle(nav).display !== 'none') {
      if (aktivni.length !== 1 || ukazene.length !== 1 || ukazene[0] !== aktivni[0]) {
        throw new Error('Pipeline nedrží sloupec aktivní fáze, když je vidět přepínač fází');
      }
    } else if (ukazene.length !== sloupce.filter(s => !s.hidden).length) {
      throw new Error('Pipeline schoval sloupec rozsahu');
    }
    const vahy = D.konverze();
    const vazene = otevreneZakazky.reduce((s, z) => s + Math.round(Math.max(0, z.cena - D.vystaveno(z.id)) * vahy[z.faze].vaha), 0);
    if (text(el, 'crmVazene') !== D.cislo(vazene) + ' Kč') throw new Error('Pipeline nesedí vážený součet');
    otevreneZakazky.forEach(z => {
      const karta = karty.find(x => x.dataset.crmId === z.id);
      const volic = karta.querySelector('[data-crm-stage]');
      if (!volic || volic.dataset.crmStage !== z.id || Number(volic.value) !== z.faze) throw new Error('Pipeline nemá správný volič fáze pro ' + z.id);
    });
    const cekajici = D.db.nabidky.filter(n => n && n.stav === 'odeslaná' && !n.odpoved);
    if (el.querySelectorAll('[data-crm-form="followup"]').length !== cekajici.length ||
        el.querySelectorAll('[data-crm-form="outcome"]').length !== cekajici.length) {
      throw new Error('Pipeline nemá pro každou čekající nabídku plán a zápis odpovědi');
    }
    const f = C.followup();
    const kose = [['crmSedm', f.sedm], ['crmCtrnact', f.ctrnact], ['crmTricet', f.tricet]];
    kose.forEach(([klic, kos]) => {
      if (text(el, klic) !== String(kos.length)) {
        throw new Error('koš ' + klic + ' píše ' + text(el, klic) +
          ', followup() má ' + kos.length);
      }
      if (!kos.length) throw new Error('koš ' + klic + ' je prázdný, fronta se nezkouší');
    });
    if (!radku(el, 'crmDuvody')) throw new Error('Pipeline nemá jediný důvod prohry');
    if (!radku(el, 'crmProvize')) throw new Error('Pipeline nemá jedinou provizi');
    zprava.push('Pipeline ' + karty.length + ' karet, koše ' + kose.map(([, k]) => k.length).join('/'));

    // KLIENT PLUS. Osoby, SLA a historie jednoho klienta. Bere se ten,
    // který osoby má: bez argumentu by prázdno bylo správně a nezkusilo
    // by se nic.
    const KP = window.Etalon.klientiPlus;
    const sOsobami = D.db.klienti.filter(k => KP.kontakty(k.id).length)[0];
    if (!sOsobami) throw new Error('žádný zkušební klient nemá kontaktní osobu');
    el = await na('klient-plus', sOsobami.id);
    if (radku(el, 'kpOsoby') !== KP.kontakty(sOsobami.id).length) {
      throw new Error('klient-plus kreslí ' + radku(el, 'kpOsoby') + ' osob, klient jich má ' +
        KP.kontakty(sOsobami.id).length);
    }
    const agreement = el.querySelector('[data-agreement-form]');
    const slaInput = el.querySelector('[data-p="kpSlaInput"]');
    const ratingInput = el.querySelector('[data-p="kpRatingInput"]');
    if (!agreement || !slaInput || slaInput.value !== sOsobami.sla || !ratingInput) {
      throw new Error('klient-plus nema formular s ulozenym SLA a hodnocenim');
    }
    // One save must persist both fields, even though D.zmen redraws
    // synchronously. Restore the original rating after proving the form.
    const originalRating = sOsobami.hodnoceni || 0;
    const nextRating = originalRating === 5 ? 4 : 5;
    ratingInput.value = String(nextRating);
    agreement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    if (D.klient(sOsobami.id).hodnoceni !== nextRating || D.klient(sOsobami.id).sla !== sOsobami.sla) {
      throw new Error('jedno ulozeni dohody neuchovalo SLA i nove hodnoceni');
    }
    KP.nastavHodnoceni(sOsobami.id, originalRating);
    if (!el.querySelector('[data-contact-form] [name="jmeno"][required]')) throw new Error('chybi formular kontaktni osoby');
    if (!radku(el, 'kpHistorie')) throw new Error('klient-plus má prázdnou historii');
    zprava.push('klient-plus ' + radku(el, 'kpOsoby') + ' osoby a ' +
      radku(el, 'kpHistorie') + ' řádků historie');

    el = await na('seo');
    const SEO = window.Etalon.seo;
    const tabs = ['performance', 'audits', 'keywords', 'content', 'links', 'ai'];
    for (const tab of tabs) {
      const control = el.querySelector('[data-seo-tab="' + tab + '"]');
      if (!control) throw new Error('SEO studio nema zalozku ' + tab);
      control.click();
      const pane = el.querySelector('[data-seo-pane="' + tab + '"]');
      if (!pane || pane.hidden || control.getAttribute('aria-pressed') !== 'true') throw new Error('SEO zalozka se neotevrela: ' + tab);
    }
    for (const kind of ['keyword', 'page', 'link', 'ai']) {
      if (!el.querySelector('[data-seo-form="' + kind + '"] button[type="submit"]')) throw new Error('SEO nema zapis pro ' + kind);
    }
    for (const method of ['parseGsc', 'ulozGsc', 'pridejSlovo', 'smazSlovo', 'pridejStranku', 'smazStranku', 'pridejLink', 'smazLink', 'pridejAi', 'smazAi']) {
      if (typeof SEO[method] !== 'function') throw new Error('SEO persistence API chybi: ' + method);
    }
    el.querySelector('[data-seo-tab="performance"]').click();
    zprava.push('SEO 6 zalozek, 4 zapisove formulare, GSC import a sdilene persistence API');

    // PROVOZ. Čtyři dílčí renderery na jedné desce: smlouvy, majetek,
    // úkoly a kilometrovník. Každý má vlastní slot a chybějící blok
    // nesmí shodit zbytek.
    el = await na('provoz');
    const Z = window.Etalon.zazemi;
    const U = window.Etalon.ukoly;
    if (text(el, 'smPocet') !== String(Z.smlouvy().length)) {
      throw new Error('provoz píše smluv ' + text(el, 'smPocet'));
    }
    if (!Z.smlouvyKonci().length) throw new Error('žádná zkušební smlouva nekončí do 30 dnů');
    if (!radku(el, 'smKonci')) throw new Error('provoz nekreslí smlouvu, která končí');
    if (radku(el, 'mjSeznam') !== Z.majetek().length) {
      throw new Error('provoz kreslí ' + radku(el, 'mjSeznam') + ' kusů majetku, v databázi ' +
        Z.majetek().length);
    }
    // Odepsaný kus musí mít zůstatek nula a nikdy ne pod nulou.
    const odepsany = Z.majetek().map(k => Z.odpis(k)).filter(x => x.zustatek === 0);
    if (!odepsany.length) throw new Error('žádný zkušební majetek není odepsaný do nuly');
    if (Z.majetek().some(k => Z.odpis(k).zustatek < 0)) {
      throw new Error('odpis přetáhl zůstatek pod nulu');
    }
    if (radku(el, 'ukSeznam') !== U.seznam().length) {
      throw new Error('provoz kreslí ' + radku(el, 'ukSeznam') + ' úkolů, živých je ' +
        U.seznam().length);
    }
    if (!U.dnes().length) throw new Error('žádný zkušební úkol není na dnes ani po termínu');
    if (radku(el, 'csSeznam') !== Z.cesty().length) {
      throw new Error('provoz kreslí ' + radku(el, 'csSeznam') + ' jízd, v databázi ' +
        Z.cesty().length);
    }
    if (!(Z.cestyMesic().km > 0)) throw new Error('kilometrovník má za tenhle měsíc nula km');
    zprava.push('provoz ' + Z.smlouvy().length + ' smluv, ' + Z.majetek().length +
      ' majetku, ' + U.seznam().length + ' úkolů, ' + Z.cesty().length + ' jízd');

    // DOKUMENTY. Objednávky s číselnou řadou. Řada se řadí sestupně
    // podle čísla, ne podle pořadí v poli.
    el = await na('dokumenty');
    const obj = window.Etalon.dokumenty.objednavky();
    if (text(el, 'dkObjPocet') !== String(obj.length)) {
      throw new Error('dokumenty píšou objednávek ' + text(el, 'dkObjPocet'));
    }
    if (radku(el, 'dkObjednavky') !== obj.length) {
      throw new Error('dokumenty kreslí ' + radku(el, 'dkObjednavky') + ' objednávek');
    }
    zprava.push('dokumenty ' + obj.length + ' objednávek');

    // RIDIC. Po odstranění React pláště je stage prázdný root a živou
    // vrstvou zůstává API window.Etalon.ridic (99-provoz.js:166). Stejných
    // šest KPI, stejné alerty a stejný report se teď ověřují na obsahu
    // reportu, ne na mrtvých React kartách.
    el = await na('ridic');
    if (!document.querySelector('[data-ui="vision-app-shell"][data-route="ridic"] [data-ui="app-content"] [data-view="ridic"]')) {
      throw new Error('React Driver obrazovka se nevykreslila');
    }
    const R = window.Etalon.ridic;
    const k = R.kpi();
    const a = R.alerty();
    if (!a.length) throw new Error('centrum alertů je nad zkušebními daty prázdné');
    const expected = {
      runway: k.runway === null || k.runway === undefined ? 'unknown' : k.runway + ' days',
      cash: D.cislo(k.cashMesic || 0) + ' Kč',
      overdue: D.cislo(k.overdue || 0) + ' Kč',
      pipeline: D.cislo(k.pipelineVazena || 0) + ' Kč',
      tasks: String(k.ukolyDnes || 0),
      contracts: String(k.smlouvyKonci || 0)
    };
    const radky = [
      '# Weekly report, ' + D.datum(D.dnes()),
      'Runway: ' + expected.runway,
      // Report píše surová čísla bez oddělovače tisíců (99-provoz.js:rdTydenniReport),
      //proto se tu nesmí použít D.cislo(), které by z 10000 udělalo "10,000".
      'Cash this month: ' + String(k.cashMesic || 0) + ' Kc',
      'Overdue: ' + String(k.overdue || 0) + ' Kc',
      'Weighted pipeline: ' + String(k.pipelineVazena || 0) + ' Kc',
      'Tasks today: ' + String(k.ukolyDnes || 0),
      'Contracts ending: ' + String(k.smlouvyKonci || 0)
    ].concat(a.map(alert => '- [' + alert.uroven + '] ' + alert.text));
    const report = R.tydenniReport();
    const chybejici = radky.filter(radek => !report.includes(radek));
    if (chybejici.length) {
      throw new Error('Driver report neobsahuje KPI nebo alerty: ' + chybejici.join('; '));
    }
    zprava.push('ridic ' + a.length + ' alertů');

    A.jdi('kasa');
    await pockej();
    return zprava.join(', ');
  });

  /* OBĚ ZKOUŠKY KROKU 6 STOJÍ AŽ TADY, NA KONCI, A JE TO ZMĚŘENÝ DŮVOD.
     Ťuknutí do řádku úkonu appku někam pošle a zaostřovací obchůzka
     projde všechny obrazovky i s úpravou nabídky. Když stály uprostřed
     seznamu úkonů, spadla po nich zkouška data ("datum jde zapsat
     z číselné klávesnice"), která přijde o dva úkony později: sama si
     obrazovku Nastavení nastavuje bez čekání a zastihla ji rozjetou.
     Změřeno oběma směry: bez těchhle dvou zkoušek 33 úkonů a nula
     selhání, s nimi uprostřed 35 úkonů a jedno selhání, s nimi na konci
     35 úkonů a nula selhání. Úkony na sobě nemají záviset, ale dokud
     závisí, patří nová zkouška na konec, ne doprostřed.
     Po sobě obě uklízejí: fokus se sundá a appka se vrátí na Panel. */
  /* ZAOSTŘENÍ NESMÍ POSUNOUT ANI BOD.
     Od kroku 6 nese obrys každý ovládatelný prvek pořád a v klidu je
     průhledný (etalon.css, oddíl Zaostření z klávesnice). Obrys se
     kreslí mimo box a do rozvržení nikdy nemluví, ale zápis, který
     vzniká až při :focus-visible, se dá přebít místním stylem, a pak
     se posune to, co si prvek při zaostření dokreslí jinak. Tahle
     zkouška se ptá měřením, ne čtením CSS.

     Obdélník se bere PROTI RODIČI, ne proti oknu: zaostření může
     rolovat plochu a posun celého okna není posun prvku. Měří se i
     soused pod prvkem, protože přeskládání se pozná právě na něm.

     Co se tu vědomě NEMĚŘÍ: jednobodové dosednutí psací řádky
     (@keyframes zaostreni v pohyb.css). Je to transform, tedy pohyb
     bez účtu v rozvržení, trvá 0,18 s a končí v klidové poloze; je to
     doktrína (pero se dotklo papíru), ne vada. Kdyby se měřilo uvnitř
     těch 180 ms, hlásilo by to jeden bod na psacích polích. */
  const FOKUS_MERENI = () => {
    // D75: měří se viditelný React pracovní prostor, ne skrytý legacy
    // uzel. Výběr ovládacích prvků i obě laťky (posun a znak zaostření)
    // zůstávají stejné.
    const view = document.querySelector('[data-ui="vision-app-shell"][data-route] ' +
      '[data-ui="app-content"] [data-view]');
    const out = [];
    const cile = [...view.querySelectorAll(
      'button, input, textarea, select, [data-go], [data-akce], [data-back]')];
    const drzelFokus = document.activeElement;
    cile.forEach(el => {
      const soused = el.nextElementSibling;
      const ram = () => {
        const r = el.getBoundingClientRect();
        const q = el.parentElement.getBoundingClientRect();
        const so = soused ? soused.getBoundingClientRect() : null;
        return [r.left - q.left, r.top - q.top, r.width, r.height,
                so ? so.left - q.left : 0, so ? so.top - q.top : 0];
      };
      const pred = ram();
      /* Rám v klidu. Textová pole mají při klávesovém :focus-visible
         tříbodový box-shadow; skutečný Tab ověřuje ux-states-test.js,
         protože programatické focus() tento stav nenastaví. */
      const rameKlid = getComputedStyle(el).borderTopWidth + ' ' +
        getComputedStyle(el).borderTopColor;
      if (pred[2] < 2 || pred[3] < 2) return;
      el.focus({ preventScroll: true });
      const po = ram();
      const s = getComputedStyle(el);
      /* Dvojče pro komponenty s vlastním selektorem .je-zaostreno.
         Programatické focus() nespustí :focus-visible. Textová pole mají
         3px box-shadow až při skutečném Tabu, proto je zvlášť měří test. */
      el.classList.add('je-zaostreno');
      const s2 = getComputedStyle(el);
      const obrysDvojce = s2.outlineStyle + ' ' + s2.outlineWidth + ' ' + s2.outlineOffset;
      el.classList.remove('je-zaostreno');
      out.push({
        znacka: el.tagName.toLowerCase() +
          (typeof el.className === 'string' && el.className
            ? '.' + el.className.split(' ')[0] : ''),
        posun: Math.max(...pred.map((v, i) => Math.abs(po[i] - v))),
        vidi: el.matches(':focus-visible'),
        jePole: el.matches('.q-pole-vstup'),
        obrys: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineOffset,
        rame: s.borderTopWidth + ' ' + s.borderTopColor,
        rameKlid: rameKlid,
        obrysDvojce: obrysDvojce,
        vKlidu: null
      });
      el.blur();
    });
    // Obrys v klidu: musí existovat, ne vznikat až fokusem.
    cile.slice(0, 1).forEach(el => {
      const s = getComputedStyle(el);
      if (out[0]) out[0].vKlidu = s.outlineStyle + ' ' + s.outlineWidth;
    });
    if (drzelFokus && drzelFokus.focus) drzelFokus.focus({ preventScroll: true });
    return out;
  };

  await zkusObchuzkou('zaostření nemění geometrii ovládacích prvků', async () => {
    const sebrano = await obejdi(POHLEDY, FOKUS_MERENI);
    let kusu = 0, nejvetsi = 0, kde = '', bezZnaku = [];
    sebrano.forEach(o => o.nalezy.forEach(n => {
      kusu++;
      if (n.posun > nejvetsi) { nejvetsi = n.posun; kde = o.pohled + ' ' + n.znacka; }
      // Pole q-pole-vstup ověřuje skutečný Tab test, protože jejich
      // viditelný signál je 3px box-shadow pod :focus-visible. Ostatní
      // prvky potřebují obrys, dvojče nebo změnu rámu i při focus().
      if (!n.jePole && /none/.test(n.obrys) && /none/.test(n.obrysDvojce) &&
          n.rame === n.rameKlid) {
        bezZnaku.push(o.pohled + ' ' + n.znacka);
      }
    }));
    if (!kusu) throw new Error('obchůzka nenašla ani jeden ovládatelný prvek');
    if (nejvetsi > 0.001) throw new Error('zaostření posunulo ' + kde + ' o ' +
      nejvetsi.toFixed(3) + ' bodu');
    if (bezZnaku.length) throw new Error('viditelný znak zaostření chybí: ' +
      [...new Set(bezZnaku)].slice(0, 4).join(', '));
    await p.evaluate(() => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    });
    return kusu + ' prvků na ' + sebrano.length + ' obrazovkách, největší posun ' +
      nejvetsi.toFixed(3) + ' bodu';
  });

  /* PO ŤUKNUTÍ NESMÍ ZŮSTAT PŘILEPENÉ ZVÝRAZNĚNÍ.
     Na dotykové desce prohlížeč :hover po zvednutí prstu drží, dokud
     se prst nedotkne něčeho jiného, takže by za sebou nechával
     rozsvícené řádky. Proti tomu stojí dvě věci a obě se tu měří:
     celé pravidlo najetí je obalené v @media (hover: hover) and
     (pointer: fine), takže se v tomhle okně vůbec nevyhodnotí, a stav
     zamáčknutí sundává pohyb.js sám, ne :active.

     Okno průchodu je hasTouch a isMobile (viz okno() nahoře), tedy
     přesně to zařízení, o kterém je řeč. */
  await zkusObchuzkou('po ťuknutí nezůstává přilepené zvýraznění', async () => {
    // D75: headless Chromium hlásí hover a fine i při hasTouch a isMobile,
    // takže se médium doplní emulací CDP na hover none a pointer coarse.
    // Laťka se nesnižuje, okno se jen skutečně nastaví na dotykovou desku.
    const rel = await p.context().newCDPSession(p);
    await rel.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }]
    });
    try {
    const najeti = await p.evaluate(() =>
      matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (najeti) throw new Error('okno se hlásí jako ukazovátko, ne jako dotyková '
      + 'deska; celý oddíl najetí by se v něm vyhodnotil');
    await p.evaluate(() => window.Etalon.app.jdi('ukony'));
    await p.waitForTimeout(420);
    const cil = await p.evaluate(() => {
      // Tři selektory, protože řádek appky má tři podoby: .item a .row
      // z etalonu a .q-polozka z knihovny součástek (preview/knihovna.css).
      // Actions se na položku knihovny přepsaly 20. srpna a bez třetího
      // selektoru by brána nenašla, do čeho ťuknout, a přestala by měřit
      // zrovna tam, kde je nová součástka. Zvýraznění se přitom kreslí
      // stejně u všech tří, tak se měří pořád totéž.
      const r = document.querySelector('.view.on .item[data-akce], ' +
        '.view.on .row[data-akce], .view.on .q-polozka[data-akce]');
      if (!r) return null;
      r.dataset.tuknuto = '1';
      const q = r.getBoundingClientRect();
      return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
    });
    if (!cil) throw new Error('na Actions není řádek s úkonem, není do čeho ťuknout');
    await p.touchscreen.tap(cil.x, cil.y);
    await p.waitForTimeout(600);
    const zbylo = await p.evaluate(() => {
      const vse = [...document.querySelectorAll('.row, .item, .chk, .q-polozka')];
      /* Svítí ten řádek, jehož vrstva zvýraznění je vidět. Vrstva je
         ::before a musí se ověřit, že vůbec existuje: prohlížeč vrací
         spočítaný styl i pro pseudoprvek, který se nekreslí, a jeho
         výchozí krytí je jednička. Bez téhle podmínky by se za svítící
         počítal každý prvek bez ::before, tedy od 20. srpna všech
         čtyřiatřicet položek knihovny (.q-polozka), které zvýraznění
         kreslí podkladem, ne vrstvou. */
      const sviti = vse.filter(r => {
        const s = getComputedStyle(r, '::before');
        return s.content !== 'none' && parseFloat(s.opacity) > 0.01;
      });
      const podUkazovatkem = vse.filter(r => r.matches(':hover'));
      const drziStisk = vse.filter(r => r.classList.contains('stisk'));
      return { vse: vse.length, sviti: sviti.length,
               podUkazovatkem: podUkazovatkem.length, drziStisk: drziStisk.length,
               kde: sviti.slice(0, 3).map(r => r.className) };
    });
    if (zbylo.sviti) throw new Error('po ťuknutí svítí ' + zbylo.sviti +
      ' řádků: ' + zbylo.kde.join(' / '));
    if (zbylo.drziStisk) throw new Error('po ťuknutí drží třídu stisk ' +
      zbylo.drziStisk + ' řádků');
    return zbylo.vse + ' řádků, svítí 0, pod ukazovátkem ' + zbylo.podUkazovatkem +
      ', se třídou stisk 0';
    } finally {
      await rel.send('Emulation.setEmulatedMedia', { features: [] });
      await rel.detach();
    }
  });

  /* MĚŘENÍ POHYBU RODIN SOUČÁSTEK BYLO ODSTRANĚNO S KATALOGEM.
     D27, 30. září 2026. Katalog součástek jako obrazovka je pryč, a s
     ním oba úkony, které do něj chodily: "každá rodina v Knihovně
     součástek má při stisku nenulový přechod, ve skle i naplocho" a
     "nové rodiny mají v obou kůžích nenulový přechod při stisku".
     Oba měřily `.s-knihovna .vzornik > .skupina` a oba měřily jen
     vzorek, ne výrobek.

     CO SE TIM ZTRÁCÍ, A JE TO ZAPSÁNO, NE SCHOVÁNO. Zmizí pokrytí
     stisku pro Card, List, Slider, Combobox, Command palette,
     Calendar, Accordion, Collapsible, Dialog, Sheet a Resizable
     panels, protože ty ukázky žily jen ve vzorníku. Ty součástky ale
     žijí v appce, takže pokrytí se dá vrátit jinudy: úkon má chodit po
     skutečných obrazovkách a hledat ty třídy tam, kde se opravdu
     používají, ne po skupinách vzorku. To je práce na kroku 13
     (`docs/apple-plans/06-components.md`, rozsáhlé změny v
     komponentách), a nesmí se to nahradit tím, že se prohlížeč vrátí
     na katalog, protože katalog podle D27 neexistuje a jeho vzorky
     nejsou výrobek.

     Třicet dvě rodiny s výslovně zapsaným důvodem v KNIHOVNA_VYJIMKY
     odcházejí se stejným zápisem, protože výjimky bez vzorku, ke
     kterému by se vztahovaly, by byly mrtvý text. */

  await p.evaluate(() => {
    document.querySelectorAll('.plocha.on, .sheet.on').forEach(n => n.classList.remove('on'));
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.Etalon.app.jdi('kasa');
  });
  await p.waitForTimeout(320);

  await p.close();

  // Tisíc klientů má vlastní krátké okno: hlavní průchod dál používá šest
  // strukturálních řádků, takže jeho layoutová měření zůstávají srovnatelná.
  if (!jen || jen === 'klienti') await klientiPoDavkach(b, chyby, ukony);

  // Činnost z GitHubu nad daty, ve vlastním okně a přes vlastní http
  // server: file:// soubor zvenku nečte. Při zkoušení jedné obrazovky
  // se přeskakuje stejně jako prázdný průchod.
  if (!jen) await githubNadDaty(b, chyby, ukony);

  // Prázdná appka. Zkouší se až tady, v čerstvém okně, protože zkušební
  // data z prvního průchodu leží v jeho úložišti a do prázdna nesmí.
  // Při zkoušení jedné obrazovky se přeskakuje, to je práce na minutu
  // a prázdný průchod by ji protáhl na dvě.
  const prazdna = jen ? null : await prazdnaAppka(b, ukony);

  await b.close();


  // Jediná přiznaná výjimka z metafory, popsaná v hlavičce fragmentu.
  const VYJIMKY = {
    klienti: 'krabice s kartami, karty jsou otisky do panelu'
  };

  const sirka = Math.max(...radky.map(r => r.pohled.length), 14);
  console.log('pohled'.padEnd(sirka) + '  pretec  nadListou  elevaci  mimoZebrik');
  let spatne = 0;
  radky.forEach(r => {
    const vyjimka = VYJIMKY[r.pohled];
    const bad = r.rozbite || (!vyjimka && r.prazdne);
    if (bad) spatne++;
    console.log(
      r.pohled.padEnd(sirka) +
      String(r.preteceni).padStart(8) +
      String(r.nadListou === null ? '.' : r.nadListou).padStart(11) +
      String(r.elevaci).padStart(9) +
      String(r.mimoZebrik).padStart(12) +
      (bad ? '   <<<' + (r.rozbite ? ' rozbitá' : '') + (r.prazdne ? ' prázdná' : '')
           : (vyjimka ? '   výjimka: ' + vyjimka : ''))
    );
  });

  /* KÁZEŇ ELEVACE, brána. Sčítá se přes celou appku, ne po obrazovkách:
     tentýž recept stojí na deseti obrazovkách a desetkrát ohlásit jeden
     nález by jenom zašumělo výpis. Do návratového kódu jde počet
     RŮZNÝCH receptů mimo žebřík, ne počet kusů: kus je výskyt,
     recept je rozhodnutí. */
  const vsechnyMimo = new Set();
  radky.forEach(r => (r.seznamMimo || []).forEach(x => vsechnyMimo.add(x)));
  const mimoCelkem = vsechnyMimo.size;
  const nadStropem = mimoCelkem > STROP_MIMO;
  if (nadStropem) spatne++;
  console.log('\nelevaci je počet různých receptů stínu na obrazovce, mimoZebrik kolik');
  console.log('z nich není na žebříku doktríny (0, 1, 4, 8, 24, viz preview/elevace.js).');
  console.log('Přes celou appku: ' + mimoCelkem + ' různých receptů mimo žebřík, strop ' +
              STROP_MIMO + (nadStropem ? '   <<< PŘES STROP' : ''));
  console.log('Strop je rohatka, ne laťka: cíl je nula a číslo smí jenom klesat. Kdo');
  console.log('část povrchu překreslí, ať sníží STROP_MIMO na to, co naměřil, aby se');
  console.log('recepty nedaly vrátit. Rozpočet vyvýšené plochy se stropem 18 procent');
  console.log('tady stál do 19. srpna a skončil s doktrínou, viz komentář u měření.');
  if (mimoCelkem) {
    console.log('nejčastější recepty mimo žebřík:');
    const cetnost = {};
    radky.forEach(r => (r.seznamMimo || []).forEach(x => { cetnost[x] = (cetnost[x] || 0) + 1; }));
    Object.entries(cetnost).sort((a, b2) => b2[1] - a[1]).slice(0, 5).forEach(([recept, kolik]) =>
      console.log('  na ' + String(kolik).padStart(2) + ' obrazovkách  ' + recept.slice(0, 96)));
  }

  const roluje = radky.filter(r => r.preteceni > 0 && !VYJIMKY[r.pohled]);
  if (roluje.length) {
    console.log('\nRoluje se na: ' + roluje.map(r => r.pohled + ' (+' + r.preteceni + ')').join(', '));
    console.log('To není chyba. Plocha appky roluje schválně, protože seznamy rostou');
    console.log('s daty a dynamický typ zvětšuje písmo. Vejít se musí galerie, ne appka.');
  }

  console.log('');
  console.log('zkušební data vyrobená za běhu, po řádcích: ' +
              nasazeno.radku.join(', '));
  console.log('v repozitáři z nich neleží ani řádek, vznikla ve vyrobData() a zmizí s oknem.');
  console.log('Od 3. září jsou strukturální: text je slovo, které pojmenovává pole, čísla');
  console.log('jsou nula nebo jediná částka stejná pro všechny řádky, datum se počítá');
  console.log('z dneška. Rozptyl hodnot v nich není a co se tím přestalo zkoušet, stojí níž.');
  if (!jen) {
    console.log('k tomu zkušební /tym.json z vyrobTymJson() přes malý http server, v repozitáři');
    console.log('z něj taky neleží ani řádek; zkouší se jím GitHub a Report nad daty');
  }
  console.log('');
  ukony.forEach(u => console.log(u));

  // Prázdná appka má vlastní odstavec, protože je to vlastní otázka:
  // ne jestli appka umí počítat, ale jestli se dá vůbec otevřít, když
  // v ní ještě nic není.
  let prazdnePotize = 0;
  if (prazdna) {
    prazdnePotize = prazdna.potize.length + prazdna.chyby.length;
    console.log('\nPRÁZDNÁ APPKA, tak jak se otevře po instalaci:');
    console.log('  pohledů projito ' + prazdna.pohledu +
                ', výpočtů nad prázdnem ' + prazdna.vypoctu +
                ', použitelná za ' + prazdna.pouzitelna + ' ms');
    if (prazdna.zmizele.length) {
      console.log('  pohledy ze seznamu POHLEDY, které v appce nejsou: ' + prazdna.zmizele.join(', '));
    }
    if (prazdna.nezname.length) {
      console.log('  pohledy v appce, které hlavní průchod nezkouší: ' + prazdna.nezname.join(', '));
    }
    if (prazdnePotize) {
      prazdna.potize.forEach(x => console.log('  POTÍŽ: ' + x));
      prazdna.chyby.forEach(x => console.log('  ' + x));
    } else {
      console.log('  bez chyby v konzoli, každý pohled se vykreslil a nic nepočítá s prázdnem');
    }
  }

  /* CO BRÁNA UŽ NEZKOUŠÍ. Vypisuje se při každém běhu a natvrdo, ne
     spočítané: ztracené pokrytí se z ničeho odvodit nedá, ale zamlčet
     ho je horší než ho psát ručně. Kdo za půl roku uvidí "0 selhalo",
     má vedle toho vidět i to, že se od 3. září zkouší míň než dřív,
     a co přesně chybí.

     ÚKON ODSUD NEODEŠEL ANI JEDEN. Zkušební data se 3. září nejdřív
     smazala celá a padlo s nimi třináct úkonů; pak se ukázalo, že
     s nimi padlo i měření rozvržení ve čtyřech dalších branách, které
     si vyrobData() vyřezávají ze zdroje. Data se proto vrátila jako
     strukturální, tedy bez jediného konkrétního záznamu, a nad nimi
     všech jedenačtyřicet úkonů zase běží.

     Co odešlo, je ROZPTYL HODNOT, a s ním kus toho, co jednotlivé úkony
     uvnitř tvrdily. Řádky jsou od 3. září stejné, takže se na nich
     nepozná nic, co potřebuje rozdíl mezi řádky.
     Kdo rozptyl vrátí, ať nejdřív přečte CLAUDE.md; a kdo některou
     z těch zkoušek vrátí jinak, ať smaže i její řádek odsud. */
  const OSLABENO = [
    ['mřížka příspěvků kreslí rok po dnech, nula je vlastní stupeň',
      'stupnice sytosti má pět stupňů a nad stejnými dny se pozná jen nula a nenula, plnou tuš u4 už nikdo nežádá'],
    ['nález na Runwayi se otevře a odložení ho schová',
      'nálezy se nedají naladit, takže úkon má dvě větve a nad daty bez nálezu zkouší jenom prázdný stav'],
    ['vysunutá plocha Runwaye se otevře i s vlastním stylem',
      'ověřuje se stabilní obsah, nikoli proměnlivé počty datově závislých dílků'],
    ['vyplněný zůstatek přepočítá Runway hned',
      'runway smí vyjít i "přes rok", protože odtok stojí na jediné částce; číslo týdnů s datem se nevynucuje'],
    ['daňový režim změní odtok i runway',
      'runway na straně záloh smí být poctivé null, protože příjem se ladit nesmí']
  ];
  const NEMERI = [
    'jak se láme dlouhá částka, protože všechny částky jsou stejně dlouhé',
    'jestli se sloupce grafu liší výškou, protože všechny měsíce jsou stejné',
    'jestli seznam řadí podle čísla a ne podle pořadí v poli, protože čísla dokladů jsou prázdná',
    'jestli se jméno klienta zalomí, protože je jednoslovné a krátké'
  ];
  console.log('\nCO SE OD 3. ZÁŘÍ UŽ NEZKOUŠÍ. Zkušební data jsou strukturální, tedy bez');
  console.log('rozptylu hodnot (David, 3. září 2026). Oslabené úkony, ' + OSLABENO.length + ':');
  OSLABENO.forEach(([jmeno, proc]) => console.log('  ~ ' + jmeno + '\n      ' + proc));
  console.log('Co se nad stejnými řádky nezměří vůbec:');
  NEMERI.forEach(x => console.log('  - ' + x));
  console.log(jen
    ? 'Zkoušela se jedna obrazovka, takže úkonů doběhla jen část.'
    : 'Úkonů ' + ukony.length + ': 41 z nich stálo už před 3. zářím a ubylo jim co tvrdit, zbytek přibyl ve vlně 18 (CRM, SEO, kresby).');

  console.log('');
  if (chyby.length) {
    console.log('CHYBY:');
    chyby.slice(0, 20).forEach(c => console.log('  ' + c));
  }
  const selhalo = ukony.filter(u => u.startsWith('SELHALO')).length;
  // Použitelná znamená vykreslená obrazovka s obsahem, ne doběhlé úložiště.
  // Kdyby se čekalo na IndexedDB, bylo by tu skoro o vteřinu víc.
  console.log('použitelná za ' + pouzitelna + ' ms od otevření');
  console.log('obrazovek ' + radky.length + ', k opravě ' + spatne +
              ', úkonů ' + ukony.length + ', z toho selhalo ' + selhalo +
              ', chyb ' + chyby.length +
              (prazdna ? ', v prázdné appce potíží ' + prazdnePotize : ''));
  console.log('snímky v ' + OUT);
  process.exit(chyby.length || selhalo || spatne || prazdnePotize ? 1 : 0);
})();
