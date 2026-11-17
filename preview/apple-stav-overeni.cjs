/* Snímek stavu legacy sestavení pro D66, opakovatelné před a po změně.
   ==================================================================

   Proč tenhle soubor vznikl. D67 (docs/rebuild/decisions.md:80-112) udělal
   z legacy vrstvy jediný renderer a D66 (tamže :56-78) je obsahový model
   osmi pracovních skupin. Když se mění Apple vrstva, je potřeba důkaz,
   který se dá spočíst dvakrát nad stejným vstupem a porovnat. Tahle brána
   nic nehodnotí, žádnou laťku nehlídá. Jen otevře sestavení, projde cesty
   přes Etalon.app.jdi, uloží snímky a zapíše naměřené počítané hodnoty.

   Vstup. PAPAYAI_OUT je kořen sestavení, výchozí je kořen repozitáře,
   přesně jako v preview/vzhled-test.js:10. STAV_REPORT je povinná cesta
   k JSON zprávě, STAV_OBRAZKY volitelně adresář snímků, výchozě soubor
   obrazky vedle zprávy. Žádný z těchto souborů není zdroj aplikace.

   Determinismus. Jeden prohlížeč, jeden kontext na kůži, pevné rozměry
   402 x 874 a 1440 x 900, DSF 2. Před měřením se zmrazí přechody a animace,
   aby se barva nečetla uprostřed CSSTransition (viz vzhled-test.js:234-281,
   kde stejný jev dělal z jedné lišty pět různých výsledků). Po jdi se čeká
   dva rámce, pak 120 ms a znovu dva rámce. Název souboru je skin-rozmer-cesta.png,
   takže dvě zprávy jdou
   porovnat soubor za souborem.

   Data. Žádné vymyšlené obchodní záznamy na disku. Fixture vzniká za běhu
   přes vlastní kontrakt Etalon.data.nastav/novyKlient/rucnaFaktura/
   novyNaklad/novaZakazka, se slovy pojmenovanými podle pole a jednou
   částkou 10000, datumy z dneška. Stejný vzor jako vzhled-test.js:1006-1022.
   Podle projdi.js:286-301 se data do appky injektují její vlastní cestou,
   takže se neobchází start ani zmen(). Síť je zavřená přes preview/sit.js.

   Selhání. Chybějící uzel, neotevřená cesta, pageerror i chybějící vstup
   končí jedničkou a zpráva obsahuje chybu. Ticho není úspěch. Laťky,
   rohatky a brány v prime/brany.js se nijak nemění. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const indexHtml = path.join(root, 'index.html');
const url = 'file://' + indexHtml;
const reportPath = process.env.STAV_REPORT || process.env.STAV_OUT;
const obrazky = process.env.STAV_OBRAZKY ||
  path.join(path.dirname(reportPath || path.join(__dirname, '..')), 'obrazky');

/* Cesty jsou kotvy D66 v legacy registru. Každá se v izolovaném sestavení
   overila 17. listopadu 2026 v obou kuzich a obou sirich: .view.on nese
   data-view, dock ma .console-toolbar s blur(42px) a popisku .slot .nm.
   Zapis je záměrně venku, je to doplňkový tok bez lišty. */
const CESTY = [
  { cesta: 'prehled', skupina: 'Today' },
  { cesta: 'zakazky', skupina: 'Work' },
  { cesta: 'kasa', skupina: 'Money' },
  { cesta: 'vyhled', skupina: 'Money' },
  { cesta: 'klienti', skupina: 'People' },
  { cesta: 'hledani', skupina: 'Capture' },
  { cesta: 'hromadka', skupina: 'Capture' },
  { cesta: 'seo', skupina: 'Growth' },
  { cesta: 'radar', skupina: 'Growth' },
  { cesta: 'outreach', skupina: 'Growth' },
  { cesta: 'ukony', skupina: 'Operations' },
  { cesta: 'report', skupina: 'Operations' },
  { cesta: 'github', skupina: 'Operations' },
  { cesta: 'nastaveni', skupina: 'Settings' },
  { cesta: 'pripojeni', skupina: 'Settings' },
  { cesta: 'soukromi', skupina: 'Settings' },
  { cesta: 'data', skupina: 'Settings' }
];
const KUZE = ['light', 'dark'];
const ROZMER = [{ width: 402, height: 874 }, { width: 1440, height: 900 }];

/* Prázdný snímek se pozná podle velikosti. Změřeno na tomhle sestavení:
   jednobarevné PNG 804 x 1748 i 2880 x 1800 má zhruba 7,7 kB, kdežto
   neprázdný pohled má přes 150 kB. Playwright občas vrátí snímek dřív,
   než kompozitor stihne první rámec po jdi. Takový soubor není důkaz,
   proto se počká a snímek se zopakuje. */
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

const jas = barva => {
  const v = barva.map(x => x / 255)
    .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const pomer = (a, b) => {
  const x = jas(a), y = jas(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

(async () => {
  assert.ok(reportPath, 'Chybi STAV_REPORT: cesta k JSON zprave.');
  assert.ok(fs.existsSync(indexHtml),
    'Nenalezeno sestaveni ' + indexHtml + '. Neprve sestav do PAPAYAI_OUT.');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.mkdirSync(obrazky, { recursive: true });

  const zprava = {
    ok: false,
    cas: new Date().toISOString(),
    zdroj: url,
    sestaveni: indexHtml,
    navigace: 'window.Etalon.app.jdi(cesta)',
    reducedMotion: 'reduce',
    poznamenani: 'Pomer je informativni, vypocteny z plne barvy pozadi. ' +
      'Sklo ma jeste gradient, takze se z toho nesmi odvozovat latka. ' +
      'Reduced motion je zapnuty, aby se odometr nestihl rozjet uprostred snimku.',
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
      await page.waitForFunction(() => window.Etalon?.app);
      await page.waitForSelector('#start', { state: 'detached' });

      const fixture = await page.evaluate(() => {
        const D = Etalon.data;
        const dnes = D.den(D.dnes());
        D.nastav('zustatek', 10000);
        const klient = D.novyKlient({ jmeno: 'jmeno' });
        D.rucnaFaktura({ klient: klient, castka: 10000, nazev: 'nazev', splatnost: dnes }, '');
        D.novyNaklad({ castka: 10000, popis: 'popis', druh: 'Other', datum: dnes });
        D.novaZakazka({ nazev: 'nazev', typ: 'Web', cena: 10000, termin: dnes });
        return { klientu: D.db.klienti.length, mesicu: D.vyhled().mesice.length };
      });
      assert.ok(fixture.klientu > 0 && fixture.mesicu === 12,
        'Vlastni fixture se navalila do datoveho kontraktu: ' + JSON.stringify(fixture));

      /* Přechody se musí zmrazit až po fixture a po startu. Globální
         addStyleTag je v dokumentu jen jednou, takže při přepínání rozměrů
         ani při jízdě mezi cestami nevzniká second copy. */
      await page.addStyleTag({ content:
        '*, *::before, *::after { animation-duration: 0s !important;' +
        ' animation-delay: 0s !important; transition-duration: 0s !important;' +
        ' transition-delay: 0s !important; scroll-behavior: auto !important; }' });

      for (const rozmer of ROZMER) {
        await page.setViewportSize(rozmer);
        await page.evaluate(() => document.fonts.ready);
        for (const polozka of CESTY) {
          const cesta = polozka.cesta;
          await page.evaluate(kam => Etalon.app.jdi(kam), cesta);
          await page.waitForFunction(
            kam => document.querySelector('.view.on')?.dataset.view === kam,
            cesta, { timeout: 5000 });
          /* Dva rámce nestačily: na sestavení se občas stalo, že se uzel
             v DOM už tvářil jako hotový, ale kompozitor ještě nenakreslil
             první snímek po změně rozměru, takže PNG vyšlo prázdné. Proto
             se čeká na dva rámce, pak na krátký čas a znovu na rámec. */
          await page.evaluate(() => new Promise(res =>
            requestAnimationFrame(() => requestAnimationFrame(res))));
          await page.waitForTimeout(120);
          await page.evaluate(() => new Promise(res =>
            requestAnimationFrame(() => requestAnimationFrame(res))));

          const mereni = await page.evaluate(() => {
            const v = document.querySelector('.view.on');
            const dock = v.querySelector('.dock .console-toolbar');
            const nm = v.querySelector('.dock .slots .slot .nm');
            const chleb = dock.querySelector('[aria-current="page"]');
            const th = v.querySelector('.graf-tabulka table.q-tabulka th[scope="row"]');
            const cap = v.querySelector('.graf-tabulka table.q-tabulka caption');
            const td = v.querySelector('.graf-tabulka table.q-tabulka td');
            const popis = el => {
              if (!el) return null;
              const s = getComputedStyle(el);
              return {
                text: (el.textContent || '').trim().slice(0, 40),
                color: s.color,
                backgroundColor: s.backgroundColor,
                backgroundImage: s.backgroundImage,
                fontSize: s.fontSize,
                fontWeight: s.fontWeight
              };
            };
            /* Barvy se skládají v prohlížeči, ne v Node. resolve() nechá
               prohlížeč převést libovolnou CSS barvu včetně rgba na rgb,
               canvas pak vrátí jeden bod po source-over. */
            const resolve = c => {
              const n = document.createElement('div');
              n.style.backgroundColor = c;
              document.body.append(n);
              const hod = getComputedStyle(n).backgroundColor;
              n.remove();
              return hod;
            };
            const sloz = (vrstva, podklad) => {
              const pl = document.createElement('canvas');
              pl.width = pl.height = 1;
              const g = pl.getContext('2d', { willReadFrequently: true });
              g.fillStyle = resolve(podklad);
              g.fillRect(0, 0, 1, 1);
              g.fillStyle = resolve(vrstva);
              g.fillRect(0, 0, 1, 1);
              return Array.from(g.getImageData(0, 0, 1, 1).data).slice(0, 3);
            };
            const label = popis(nm);
            const ds = dock ? getComputedStyle(dock) : null;
            const pozadi = label && label.backgroundColor !== 'rgba(0, 0, 0, 0)'
              ? label.backgroundColor
              : (ds ? ds.backgroundColor : 'rgb(255, 255, 255)');
            return {
              view: v.dataset.view,
              /* Ink je poloprůhledný, proto se nejdřív složí na pozadí
                 a teprve výsledek se porovná s pozadím. first je tedy
                 BARVA GLYFU na displeji, pozadiRGB je podklad pod ním. */
              first: label && nm ? sloz(label.color, pozadi) : null,
              pozadi: pozadi,
              pozadiRGB: label && nm
                ? String(resolve(pozadi)).match(/[\d.]+/g).slice(0, 3).map(Number)
                : null,
              dock: ds ? {
                blur: ds.backdropFilter,
                backgroundColor: ds.backgroundColor,
                backgroundImage: ds.backgroundImage
              } : null,
              popisek: label,
              chlebova: chleb ? popis(chleb) : null,
              tabulka: th ? {
                caption: popis(cap),
                rowHeader: popis(th),
                value: popis(td)
              } : null,
              prvku: v.querySelectorAll('*').length,
              pretok: document.documentElement.scrollWidth - innerWidth,
              kuze: {
                den: document.body.classList.contains('skin-den'),
                noc: document.body.classList.contains('skin-noc'),
                liquid: document.body.classList.contains('liquid')
              }
            };
          });

          /* Tvrdé selhání, ne tiché prázdno. Každá z těchto cest měla
             v izolovaném sestavení lištu i popisku; chart tabulka je jen
             na kasa a vyhled, ta se ověří jednou na konci souboru. */
          assert.equal(mereni.view, cesta,
            kuze + ' ' + rozmer.width + ': cesta se neotevřela ' + cesta);
          assert.ok(mereni.dock && mereni.dock.blur !== 'none',
            kuze + ' ' + rozmer.width + ': chybi sklo lišty na ' + cesta);
          assert.ok(mereni.popisek && mereni.popisek.text,
            kuze + ' ' + rozmer.width + ': chybi popiska lišty na ' + cesta);
          assert.ok(mereni.kuze.den !== mereni.kuze.noc,
            kuze + ' ' + rozmer.width + ': telo nese prave jednu kuzi na ' + cesta);
          assert.ok(mereni.pretok <= 2,
            kuze + ' ' + rozmer.width + ': vodorovny pretok na ' + cesta);
          if (mereni.first && mereni.pozadiRGB) {
            mereni.kontrast = pomer(mereni.first, mereni.pozadiRGB);
          }

          const soubor = path.join(obrazky,
            kuze + '-' + rozmer.width + 'x' + rozmer.height + '-' + cesta + '.png');
          const pokusu = await ulozSnimku(page, soubor,
            kuze + ' ' + rozmer.width + ': ' + cesta);
          zprava.zachyty.push({
            pokusu: pokusu,
            url: url,
            cesta: cesta,
            skupina: polozka.skupina,
            navigace: "Etalon.app.jdi('" + cesta + "')",
            sirka: rozmer.width,
            vyska: rozmer.height,
            skin: kuze,
            obrazek: soubor,
            mereni: mereni
          });
        }
      }
      assert.deepEqual(chyby, [],
        kuze + ': stranka hlásí běhovou chybu: ' + JSON.stringify(chyby));
      await context.close();
    }
    const sTabulkou = zprava.zachyty.filter(z => z.mereni.tabulka &&
      z.mereni.tabulka.rowHeader && z.mereni.tabulka.rowHeader.text);
    assert.ok(sTabulkou.length > 0,
      'Nikde se neobjevil popisek tabulky grafu. Over kasa a vyhled.');
    zprava.pocet = zprava.zachyty.length;
    zprava.ok = true;
  } catch (e) {
    zprava.chyba = e.message;
    throw e;
  } finally {
    await browser.close();
    /* Zpráva se píše i při selhání, aby se dalo přečíst, kde to stálo.
       Návratová hodnota z catch níže stejně skončí jedničkou. */
    fs.writeFileSync(reportPath, JSON.stringify(zprava, null, 2) + '\n');
  }
  console.log('OK ' + zprava.pocet + ' zaznamu, zprava ' + reportPath);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
