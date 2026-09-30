/* Sdílená cesta šesti bran, které přebírají pravidla Appleho HIG.
   Zdroj pravidel je docs/apple-plans/ (Fáze C, bod 6), citace jsou
   ověřené proti JSONu Appleho webu, ne opsané z vykresleného HTML:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<slug>.json

   PROČ TENHLE SOUBOR EXISTUJE. Šest bran dělá stejnou cestu: otevřít
   SESTAVENOU appku přes file://, nasadit zkušební data, projet všechny
   obrazovky přes window.Etalon.app.jdi() a přečíst spočítané styly.
   Vzor této cesty je preview/mezery.js a preview/kompozice.js a je
   dodržený doslova: stejný chromium, stejná bezSite(), stejný
   vyrizniVyrobData() nad projdi.js, stejné KLIC a VERZE z data.js,
   stejná tlumení sítě a stejné zacházení s console.

   VyrizniVyrobData() je tu opsaná podruhe, stejně jako v mezery.js a
   v kompozici.js. Copí se záměrně: preview/elevace.js v hlavičce
   vysvětluje proč (brány jsou spustitelné skripty, které si na konci
   samy otevřou prohlížeč, takže si nemůžou brát konstanty jedna od
   druhé), a třetí kopie by byla stejně jako první dvě jinak než
   sdílený modul, který by se musel spustit vedle brány.

   RELOAD PŘED KAŽDÝM MĚŘENÍM. Toto je věc převzatá z preview/kompozice.js
   (funkce nacti) a je nutná: Runway při každém dalším příchodu naroste
   o 43 bodů a 68 znaků, protože blok div.graf se připisuje místo aby se
   překreslil. Bez nového načtení by dvě měření téže obrazovky nebyly
   srovnatelná. Zároveň se tím vypne pohyb, který by rozměry rozhodil.

   CO TU NENI. Žádná laťka, žádný cíl a žádný rohatka. Čísla patří do
   bran, která tyto pravidla vykonávají, ne do cesty, kterou všechny
   sdílejí. Tady jsou jen dvě šířky, dva skiny, výběr obrazovek a
   formát výstupu. */

'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const ADRESA = 'file://' + path.join(root, 'index.html');

/* Dvě šířky, ne pět. preview/mezery.js bere tři a preview/stul.js pět,
   protože ptají, kde se rozvržení láme. Tyto brány neptají na šířku,
   ptají se na vrstvu materiálu, počet výrazných tlačítek, velikost
   cíle a roli. 402 x 874 je iPhone 16 Pro, 1440 x 900 je MacBook Pro 15
   a to je celý telefon proti stolu. Sklo na skle se v plánu
   (01-materials.md, krok 5) popisuje jen na stole, takže 1440 nesmí
   chybět; 402 nesmí chybět, protože bez ní by se nikdo nepodíval na
   to, že telefon má jiný počet ovladačů. */

const SIRKY = [
  { sirka: 402, vyska: 874, jmeno: 'telefon' },
  { sirka: 1440, vyska: 900, jmeno: 'notebook' }
];

/* Skiny jsou dva a oba se měří. Materiál je ve dvou kůžích jiný a
   01-materials.md oddíl 2.0 to měří v obou. */
const SKINY = [
  ['skin-den plochy', 'Den'],
  ['skin-noc plochy', 'Noc']
];

/* Sklo žije pod body.plochy.liquid (preview/liquid-vrstva.css, oddíl
   ZAPINA SE JEDNOU TRIDOU), takže brána, která sklo měří, musí tu
   třídu nasadit. Toto je třetí seznam vedle SKINY a je od něj
   schválně jiný: přepínač v UI je jiná práce a preview/liquid-zapnuti.cjs
   ji měří. */
const SKINY_SKLO = [
  ['skin-den plochy liquid', 'Den'],
  ['skin-noc plochy liquid', 'Noc']
];

/* Obrazovky, které se do počtu nepočítají, ale vejdou se do výpisu.
   Dvě, obě s důvodem, oba důvody v grepu:

     rejstrik   rozcestník náhledu, ne obrazovka appky. Vynechává ho
                už preview/mezery.js a zdůvodňuje to slovy "sám o
                sobě říká, že je rozcestník náhledu a ne obrazovka
                appky".
     knihovna   katalog součástek. Je to obrazovka, ale její úkol je
                ukázat vedle sebe všechny varianty, a to je přesně
                ten případ, kde Apple počet prominentních prvků na
                jednom displeji nemíří: katalog není volba, je to
                výklad. Zbytek sady ho obchází, tady by jeho 22 plné
                tlačítka byla nález proti 06-components.md, který
                takhle nestojí. */
const MIMO_POCIT = {
  rejstrik: 'rozcestník náhledu, ne obrazovka appky',
  knihovna: 'katalog součástek, ne volba pro člověka'
};

/* Vyříznutí vyrobData() z projdi.js. Kopie z preview/mezery.js:118 a
   preview/kompozice.js:343, se stejným důvodem. Zkušební data smějí být
   jen tady (CLAUDE.md, odstavec "Kde zkušební data smí být") a bráda
   je potřebuje, protože prázdná appka nemá ani jedno tlačítko. */
function vyrizniVyrobData() {
  const src = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
  const zac = src.indexOf('function vyrobData(vstup) {');
  if (zac < 0) return null;
  let hloubka = 0, konec = -1;
  for (let i = src.indexOf('{', zac); i < src.length; i++) {
    const c = src[i];
    if (c === '{') hloubka++;
    else if (c === '}') { hloubka--; if (!hloubka) { konec = i + 1; break; } }
  }
  if (konec < 0) return null;
  try {
    const f = new Function('return (' + src.slice(zac, konec) + ')')();
    return typeof f === 'function' ? f : null;
  } catch (e) {
    return null;
  }
}

const ZDROJ_DAT = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const KLIC = (ZDROJ_DAT.match(/var KLIC = '([^']+)'/) || [])[1] || null;
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;

const ZDROJ_POHYBU = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((ZDROJ_POHYBU.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;

/** Otevře prohlížeč, ztlumí síť a připraví stránku k chůzi.

    Vrací { b, p, chyby }. Chyby jsou chyby stránky a chyby konzole,
    stejně jako v preview/mezery.js: brána, která spadne na chybu
    aplikace, musí padnout, ne mlčet. */
async function otevri() {
  const chyby = [];
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: SIRKY[0].sirka, height: SIRKY[0].vyska },
    deviceScaleFactor: 1
  });
  await bezSite(p);
  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      chyby.push('KONZOLE: ' + m.text());
    }
  });

  const vyrobData = vyrizniVyrobData();
  if (!vyrobData) {
    chyby.push('CHYBA: vyrobData() se ze zdroje projdi.js nedala vyříznout, '
      + 'měřilo by se nad prázdnou appkou');
  } else if (!KLIC || !VERZE) {
    chyby.push('CHYBA: klíč úložiště nebo číslo verze se v data.js nenašly');
  } else {
    await p.addInitScript(vyrobData, { klic: KLIC, verze: VERZE });
  }

  await p.goto(ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForTimeout(600);

  const nasazeno = await p.evaluate(() => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    return {
      zakazky: (window.Etalon.data.db.zakazky || []).length,
      chyba: window.__osivo || null
    };
  });
  if (nasazeno.chyba) chyby.push('CHYBA: ' + nasazeno.chyba);
  if (!nasazeno.zakazky) {
    chyby.push('CHYBA: zkušební data se nenasadila, měřilo by se prázdno');
  }

  const pohledy = await p.evaluate(() =>
    [...document.querySelectorAll('.view[data-view]')]
      .filter(v => v.dataset.view !== 'rejstrik')
      .map(v => ({ v: v.dataset.view, nazev: v.dataset.nazev || v.dataset.view })));

  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null,
      'klient-plus': (D.db.klienti[0] || {}).id || null
    };
  });

  return { b, p, pohledy, ARG, chyby };
}

/** Nové načtení a usazení. Vzor z preview/kompozice.js, funkce nacti.

    Znovu načíst je drahé, ale levné: 0,4 vteřiny na měření, tedy
    zhruba 80 vteřin na běh, a zaručuje, že každé měření je první
    příchod na obrazovku. Pohyb se vypne, protože brány čtou
    geometrii a probíhající animace by do ní přimíchala snímek, který
    v živém běhu neplatí. */
async function nacti(p, trida) {
  await p.goto(ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 });
  await p.evaluate(s => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    document.body.className = 'app ' + s;
  }, trida);
  await p.addStyleTag({ content: `
    * { animation:none !important; transition:none !important; }
    :is(.stage,.celo-tok) > .ceka > *,
    .ceka:not(:is(.stage,.celo-tok) > *) { translate:none !important; }
    [data-motion="graf"] { transform:none !important; }
  ` });
}

/** Projde obrazovky, skiny a šířky a zavolá měření v prohlížeči.

    `mereni` je funkce, která se posílá do stránky, takže si nesmí
    sáhnout na nic z Node: všechno si musí nést v `vstup`. Klíč ve
    výsledku je "sirka|skin|obrazovka".

    Vrací { data, chyby }. Obrazovka, která se nevykreslila, je chyba,
    ne nula, jinak by brána hlásila, že je všechno v pořádku. */
async function prechod(p, { cile, mereni, vstup, sirky, skiny, jenPohled, po }) {
  const chyby = [];
  // Schránka na měření, kluč pod klicem "sirka|skin|obrazovka". Bez toho
  // řádku padla brána na ReferenceError dřív, než změřila cokoli, a
  // pět z šesti bran Apple neříkalo nic. Deklarace patří k návratové
  // hodnotě, kterou popisuje hlavička na řádku 221.
  const data = {};
  for (const zar of sirky) {
    await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
    await p.waitForTimeout(350);
    for (const [trida, jmenoSkinu] of skiny) {
      for (const { v } of cile) {
        await nacti(p, trida);
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, (vstup && vstup.arg && vstup.arg[v]) || null]);
        await p.waitForTimeout(USAZENI);
        const m = await p.evaluate(mereni, vstup || {});
        if (!m) {
          chyby.push('CHYBA: obrazovka ' + v + ' se na ' + zar.sirka + ' nevykreslila');
          continue;
        }
        data[zar.sirka + '|' + jmenoSkinu + '|' + v] = m;
        /* Vetřev, která umí říct víc, než měření ve stránce. Používá ji
           brána `role`, která si po každé obrazovce musí spočítat
           referenční počet ze stromu přístupnosti, a ten jde jen přes
           Playwright. */
        if (po) await po(p, v, jmenoSkinu, zar, m);
      }
    }
  }
  return { data, chyby };
}

/** Výběr obrazovek, který umí vynechat jednu. Jméno obrazovky jako
    argument je vzor z preview/mezery.js:282, kvůři ladění na jedné
    obrazovce bez dvouhodinového běhu. */
function vyber(pohledy, jenPohled) {
  if (!jenPohled) return pohledy;
  const vybrane = pohledy.filter(x => x.v === jenPohled);
  if (!vybrane.length) {
    console.error('obrazovka ' + jenPohled + ' v appce není.');
    process.exit(1);
  }
  return vybrane;
}

/** Poslední neprázdný řádek je závěr brány, tedy jediný řádek,
    který dává smysl v tabulce runneru (prime/brany.js, funkce
    posledniRadek). Bez toho by se tam propísla nějaká tabulka. */
function ukonci(nalez, veta) {
  console.log(veta);
  process.exit(nalez ? 1 : 0);
}

/** České desetinné číslo s tečkou. kompozice.js i mezery.js takhle
    tisknou a runner to taky chce, ne českou komu. */
function cislo(x) {
  const n = Number(x);
  if (!isFinite(n)) return '-';
  return n.toFixed(1).replace('.', ',');
}

/** Tři místa za desetinnou tečkou, když je číslo id. */
function tri(x) {
  const n = Number(x);
  if (!isFinite(n)) return '-';
  return n.toFixed(3).replace('.', ',');
}

module.exports = {
  ADRESA, SIRKY, SKINY, SKINY_SKLO, MIMO_POCIT, USAZENI,
  otevri, nacti, prechod, vyber, ukonci, cislo, tri
};
