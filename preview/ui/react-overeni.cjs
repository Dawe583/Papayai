/* Deterministický snímek React/MUI slupky pro D66, obdoba preview/apple-stav-overeni.cjs.
   ================================================================================

   PROČ TENHLE SOUBOR VZNIKL. Legacy snímkovač čte .view.on a dock legacy
   sestavení. Po návratu Reactu a MUI do sestavení (D73, preview/ui/entry.jsx:6)
   běží další vrstva, která má vlastní DOM: #papayai-vision-shell-root obsahuje
   [data-ui="vision-app-shell"] (preview/ui/AppShell.jsx:155) a na html i body
   visí třída papayai-vision-active (preview/ui/AppShell.jsx:103-104). Tento
   soubor nic nehodnotí, žádnou laťku nehlídá. Jen otevře sestavení, projde
   cesty D66 výhradně přes Etalon.app.jdi, uloží snímky a zapíše naměřené
   počítané hodnoty. Zpráva je strojová, aby šlo jednu zprávu porovnat s další.

   VSTUP. PAPAYAI_OUT je kořen sestavení, výchozí je kořen repozitáře, přesně
   jako v preview/apple-stav-overeni.cjs:41. REACT_REPORT (případně STAV_REPORT)
   je povinná cesta k JSON zprávě. REACT_OBRAZKY volitelně určuje adresář
   snímků, výchozí je adresář react-obrazky vedle zprávy. Žádný z těchto souborů
   není zdrojem aplikace a žádný se necommituje.

   DETERMINISMUS. Jeden prohlížeč, jeden kontext na kůži, pevné rozměry
   402 x 874 a 1440 x 900, DSF 2, reduced motion. Před měřením se zmrazí
   přechody a animace, aby se barva nečetla uprostřed CSSTransition (viz
   preview/vzhled-test.js:234-281, kde stejný jev dal z jedné lišty pět různých
   výsledků). Po jdi se čeká dva rámce, pak 120 ms a znovu dva rámce. Název
   souboru je react-kuze-rozmer-cesta.png.

   DATA. Žádné vymyšlené obchodní záznamy na disku. Fixture vzniká za běhu přes
   vlastní kontrakt Etalon.data, se slovy pojmenovanými podle pole a jednou
   částkou 10000, datumy z dneška (preview/apple-stav-overeni.cjs:136-145).
   Podle preview/projdi.js:286-301 se data do appky injektují její vlastní
   cestou, takže se neobchází start ani zmen(). Síť je zavřená přes preview/sit.js.

   SELEKTORY OVĚŘENÉ VE ZDROJI. Slupka
   '#papayai-vision-shell-root [data-ui="vision-app-shell"]' z
   preview/build.py:1758 a preview/ui/AppShell.jsx:155; MUI tlačítko
   '[data-ui="app-capture"]' z preview/ui/AppShell.jsx:258-266 a
   preview/ui/components/Controls.jsx:91; položka docku/tabbaru
   '[data-ui="app-tab"]' z preview/ui/AppShell.jsx:293; popisek tabulky
   '[data-ui="data-table-caption"]' z preview/ui/components/Data.jsx:170;
   textová alternativa grafu '[data-ui="chart-frame-plot"]' se
   'data-ui-text-alternative' z preview/ui/components/Data.jsx:516-521 a
   její tabulka '[data-ui="chart-frame-text-alt"]' z tamtéž :541.

   SELHÁNÍ. Chybějící uzel, neotevřená cesta, pageerror i prázdný snímek končí
   jedničkou a zpráva obsahuje chybu. Ticho není úspěch. Brány v prime/brany.js
   se nijak nemění. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('../sit');

const ROOT = path.resolve(__dirname, '..', '..');
const root = path.resolve(process.env.PAPAYAI_OUT || ROOT);
const indexHtml = path.join(root, 'index.html');
const url = 'file://' + indexHtml;
const reportPath = process.env.REACT_REPORT || process.env.STAV_REPORT;
const obrazky = process.env.REACT_OBRAZKY ||
  path.join(path.dirname(reportPath || path.join(ROOT)), 'react-obrazky');

/* Stabilní uzly. Každý je výčet ze zdroje výše, žádný není odvozen z CSS třídy,
   aby šlo selhání přisudit konkrétnímu kontraktu. */
const SHELL = '#papayai-vision-shell-root [data-ui="vision-app-shell"]';
const TLACITKO = '[data-ui="app-capture"]';
const TAB = '[data-ui="app-tab"]';
const CAPTION = '[data-ui="data-table-caption"]';
const GRAF_ALT = '[data-ui="chart-frame-text-alt"]';
const GRAF_PLOT = '[data-ui="chart-frame-plot"]';

/* Cesty D66 z preview/ui/AppShell.jsx:26-35, osm skupin. Každá cesta existuje
   i v legacy registru preview/build.py:144-231, takže jdi ji otevře. Pořadí
   je pořadí menu, výběr obsahuje kasa, vyhled, cashflow a report, kde jsou
   tabulky a grafy, aby se naměřily i další čtyři uzly. */
const CESTY = [
  { cesta: 'prehled', skupina: 'Today' },
  { cesta: 'ridic', skupina: 'Today' },
  { cesta: 'zakazky', skupina: 'Work' },
  { cesta: 'pipeline', skupina: 'Work' },
  { cesta: 'nabidky', skupina: 'Work' },
  { cesta: 'kasa', skupina: 'Money' },
  { cesta: 'vyhled', skupina: 'Money' },
  { cesta: 'cashflow', skupina: 'Money' },
  { cesta: 'klienti', skupina: 'People' },
  { cesta: 'zapis', skupina: 'Capture' },
  { cesta: 'hromadka', skupina: 'Capture' },
  { cesta: 'hledani', skupina: 'Capture' },
  { cesta: 'seo', skupina: 'Growth' },
  { cesta: 'radar', skupina: 'Growth' },
  { cesta: 'ukony', skupina: 'Operations' },
  { cesta: 'report', skupina: 'Operations' },
  { cesta: 'nastaveni', skupina: 'Settings' },
  { cesta: 'data', skupina: 'Settings' }
];
const KUZE = ['light', 'dark'];
const ROZMER = [{ width: 402, height: 874 }, { width: 1440, height: 900 }];

/* Prázdný snímek se pozná podle velikosti. Změřeno na legacy sestavení:
   jednobarevné PNG má zhruba 7,7 kB, neprázdný pohled přes 150 kB. Playwright
   občas vrátí snímek dřív, než kompozitor stihne první rámec po jdi, proto
   se počká a snímek se zopakuje. */
async function ulozSnimku(page, soubor, kde) {
  let pokusu = 0;
  for (; pokusu < 4; pokusu++) {
    await page.screenshot({ path: soubor, animations: 'disabled', caret: 'hide' });
    if (fs.statSync(soubor).size > 20000) return pokusu + 1;
    await page.waitForTimeout(200);
    await page.evaluate(() => new Promise(res =>
      requestAnimationFrame(() => requestAnimationFrame(res))));
  }
  assert.fail(kde + ': snímek zůstal prázdný i po ' + pokusu +
    ' pokusech, velikost ' + fs.statSync(soubor).size + ' B');
}

/* Všechny hodnoty se čtou v prohlížeči. Předpis je stejný pro všech pět uzlů,
   takže zpráva nemá rozdílné jednotky mezi tlačítkem, tabem a tabulkou. */
const merFunkce = ({ shellSel, btnSel, tabSel, capSel, altSel, plotSel, cesta }) => {
  const shell = document.querySelector(shellSel);
  if (!shell) return { chyba: 'chybi slupka ' + shellSel };
  const popis = (el, max = 80) => {
    if (!el) return null;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const zaok = x => Math.round(x * 100) / 100;
    return {
      text: (el.textContent || '').trim().slice(0, max),
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      color: s.color,
      backgroundColor: s.backgroundColor,
      backgroundImage: s.backgroundImage,
      minHeight: s.minHeight,
      minWidth: s.minWidth,
      sirka: zaok(r.width),
      vyska: zaok(r.height),
      cil44: r.width >= 44 && r.height >= 44
    };
  };

  const tlacitko = shell.querySelector(btnSel);
  const taby = Array.from(shell.querySelectorAll(tabSel));
  const tab = taby.find(item => item.dataset.route === cesta) || taby[0] || null;
  const cap = shell.querySelector(capSel);
  const plot = shell.querySelector(plotSel);
  const tabulkaAlt = shell.querySelector(altSel);
  const capAlt = tabulkaAlt && tabulkaAlt.querySelector('[data-ui="chart-frame-text-alt-caption"]');

  return {
    view: shell.dataset.route || null,
    aktivni: {
      html: document.documentElement.classList.contains('papayai-vision-active'),
      body: document.body.classList.contains('papayai-vision-active')
    },
    kuze: {
      den: document.body.classList.contains('skin-den'),
      noc: document.body.classList.contains('skin-noc')
    },
    tlacitko: tlacitko ? Object.assign(popis(tlacitko), {
      muiVariant: tlacitko.className,
      ariaBusy: tlacitko.getAttribute('aria-busy')
    }) : null,
    tab: tab ? Object.assign(popis(tab), {
      selected: tab.getAttribute('aria-selected'),
      tabRoute: tab.dataset.route || null,
      tabu: taby.length
    }) : null,
    popisekTabulky: popis(cap),
    graf: {
      plot: plot ? {
        role: plot.getAttribute('role'),
        ariaLabel: plot.getAttribute('aria-label'),
        textAlternative: plot.getAttribute('data-ui-text-alternative'),
        fontSize: getComputedStyle(plot).fontSize,
        color: getComputedStyle(plot).color
      } : null,
      tabulka: tabulkaAlt ? {
        caption: capAlt ? (capAlt.textContent || '').trim() : '',
        fontSize: getComputedStyle(tabulkaAlt).fontSize,
        radku: tabulkaAlt.querySelectorAll('[data-ui="chart-frame-text-alt-row"]').length
      } : null
    },
    prvku: shell.querySelectorAll('*').length,
    pretok: document.documentElement.scrollWidth - window.innerWidth
  };
};

(async () => {
  assert.ok(reportPath, 'Chybi REACT_REPORT: cesta k JSON zprave.');
  assert.ok(fs.existsSync(indexHtml),
    'Nenalezeno sestaveni ' + indexHtml + '. Neprve sestav do PAPAYAI_OUT.');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.mkdirSync(obrazky, { recursive: true });

  const zprava = {
    ok: false,
    cas: new Date().toISOString(),
    zdroj: url,
    sestaveni: indexHtml,
    navigace: 'window.Etalon.app.jdi(route)',
    reducedMotion: 'reduce',
    selektory: {
      slupka: SHELL,
      tlacitko: TLACITKO,
      tab: TAB,
      popisekTabulky: CAPTION,
      grafPlot: GRAF_PLOT,
      grafTabulka: GRAF_ALT
    },
    poznamenani: 'Hodnoty jsou pocitane v prohlizeci po jdi a po dvou ramcich. ' +
      'Zadne latky se nevyhodnocuji, zprava je podklad pro porovnani.',
    zachyty: []
  };
  const browser = await chromium.launch();
  try {
    for (const kuze of KUZE) {
      const context = await browser.newContext({
        colorScheme: kuze, viewport: ROZMER[0], deviceScaleFactor: 2,
        reducedMotion: 'reduce'
      });
      const page = await context.newPage();
      const chyby = [];
      page.on('pageerror', e => chyby.push(e.message));
      await bezSite(page);
      await page.goto(url);
      await page.waitForFunction(() => window.Etalon && window.Etalon.app &&
        typeof window.Etalon.app.jdi === 'function');
      await page.waitForSelector(SHELL, { timeout: 15000 });

      /* Fixture přes vlastní kontrakt, žádný záznam na disku. Když kontrakt
         v sestavení není, zpráva to říká a silné uzly se ověří bez dat. */
      const fixture = await page.evaluate(() => {
        const D = window.Etalon.data;
        if (!D || typeof D.novyKlient !== 'function') return { preset: false };
        const dnes = D.den(D.dnes());
        D.nastav('zustatek', 10000);
        const klient = D.novyKlient({ jmeno: 'jmeno' });
        D.rucnaFaktura({ klient: klient, castka: 10000, nazev: 'nazev', splatnost: dnes }, '');
        D.novyNaklad({ castka: 10000, popis: 'popis', druh: 'Other', datum: dnes });
        D.novaZakazka({ nazev: 'nazev', typ: 'Web', cena: 10000, termin: dnes });
        return { preset: true, klientu: D.db.klienti.length, mesicu: D.vyhled().mesice.length };
      });
      zprava.fixture = fixture;

      /* Přechody se musí zmrazit až po fixture a po startu. Globální
         addStyleTag je v dokumentu jen jednou, takže při přepínání rozměru
         ani při jízdě mezi cestami nevznikne second copy. */
      await page.addStyleTag({ content:
        '*, *::before, *::after { animation-duration: 0s !important;' +
        ' animation-delay: 0s !important; transition-duration: 0s !important;' +
        ' transition-delay: 0s !important; scroll-behavior: auto !important; }' });

      for (const rozmer of ROZMER) {
        await page.setViewportSize(rozmer);
        await page.evaluate(() => document.fonts.ready);
        for (const polozka of CESTY) {
          const cesta = polozka.cesta;
          /* Jediná cesta navigace. Žádný klik, žádný hash, žádné page.goto. */
          await page.evaluate(kam => window.Etalon.app.jdi(kam), cesta);
          await page.waitForFunction(
            ([sel, kam]) => {
              const el = document.querySelector(sel);
              return el && el.dataset.route === kam &&
                window.Etalon.app.aktualni === kam;
            },
            [SHELL, cesta], { timeout: 5000 });

          await page.evaluate(() => new Promise(res =>
            requestAnimationFrame(() => requestAnimationFrame(res))));
          await page.waitForTimeout(120);
          await page.evaluate(() => new Promise(res =>
            requestAnimationFrame(() => requestAnimationFrame(res))));

          const mereni = await page.evaluate(merFunkce, {
            shellSel: SHELL, btnSel: TLACITKO, tabSel: TAB, capSel: CAPTION,
            altSel: GRAF_ALT, plotSel: GRAF_PLOT, cesta: cesta
          });

          /* Tvrdé selhání, ne tiché prázdno. Slupka, třída, tlačítko a tab
             musí být na každé cestě; popisek a graf se ověří součtem níže. */
          assert.equal(mereni.view, cesta,
            kuze + ' ' + rozmer.width + ': cesta se neotevrela ' + cesta);
          assert.ok(mereni.aktivni.html && mereni.aktivni.body,
            kuze + ' ' + rozmer.width + ': chybi papayai-vision-active na ' + cesta);
          assert.ok(mereni.kuze.den !== mereni.kuze.noc,
            kuze + ' ' + rozmer.width + ': telo nese pravu jednu kuzi na ' + cesta);
          assert.equal(mereni.kuze.noc, kuze === 'dark',
            kuze + ' ' + rozmer.width + ': kuze nesedi na ' + cesta);
          assert.ok(mereni.tlacitko,
            kuze + ' ' + rozmer.width + ': chybi MUI tlacitko ' + TLACITKO + ' na ' + cesta);
          assert.ok(mereni.tab,
            kuze + ' ' + rozmer.width + ': chybi polozka tabbaru ' + TAB + ' na ' + cesta);

          const soubor = path.join(obrazky,
            'react-' + kuze + '-' + rozmer.width + 'x' + rozmer.height + '-' + cesta + '.png');
          const pokusu = await ulozSnimku(page, soubor,
            kuze + ' ' + rozmer.width + ': ' + cesta);
          zprava.zachyty.push({
            pokusu: pokusu,
            url: url,
            cesta: cesta,
            skupina: polozka.skupina,
            navigace: "window.Etalon.app.jdi('" + cesta + "')",
            sirka: rozmer.width,
            vyska: rozmer.height,
            skin: kuze,
            obrazek: soubor,
            mereni: mereni
          });
        }
      }
      assert.deepEqual(chyby, [],
        kuze + ': stranka hlasi behovou chybu: ' + JSON.stringify(chyby));
      await context.close();
    }

    const sTabulkou = zprava.zachyty.filter(z => z.mereni.popisekTabulky &&
      z.mereni.popisekTabulky.text);
    assert.ok(sTabulkou.length > 0,
      'Nikde se neobjevil popisek tabulky. Over kasa, vyhled, cashflow a report.');
    const sGrafem = zprava.zachyty.filter(z => z.mereni.graf &&
      z.mereni.graf.plot && z.mereni.graf.plot.textAlternative);
    assert.ok(sGrafem.length > 0,
      'Nikde se neobjevila textova alternativa grafu. Over kasa a report.');
    zprava.pocet = zprava.zachyty.length;
    zprava.ok = true;
  } catch (e) {
    zprava.chyba = e.message;
    throw e;
  } finally {
    await browser.close();
    /* Zpráva se píše i při selhání, aby se dalo přečíst, kde to stálo. */
    fs.writeFileSync(reportPath, JSON.stringify(zprava, null, 2) + '\n');
  }
  console.log('OK ' + zprava.pocet + ' zaznamu, zprava ' + reportPath);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
