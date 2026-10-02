/* Regrese mereni shody: zadna provozni data, pouze docasny DOM.
   Spusteni: node preview/shoda-test.js (playwright z node_modules) */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ZMER, DRUHY, VZOREK, DATOVE_MRIZKY } = require('./shoda');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 200 } });
    await page.evaluate(() => {
      window.preference = { plochy: false };
      window.Etalon = { data: { nastav: (k, v) => { window.preference[k] = v; } } };
      // KUZ SE PISE DVAKRAT: selektor skin-den.skin-den v neu.css a
      // etalon.css bez druhe instance nikdy nesestavil.
      document.body.className = 'app skin-den skin-den';
    });
    await page.evaluate(() => window.Etalon.data.nastav('plochy', false));
    assert.deepEqual(await page.evaluate(() => [window.preference.plochy, document.body.className]),
      [false, 'app skin-den skin-den'], 'Default preserves the glass fixture and existing classes');
    /* Skeleton: prepnuc vzhled nesmi vracet tridu plochy na telo. Ta
       trida zmizela s krokem 6, kuzi nese skin-den nebo skin-noc a
       prepinac zustava v nastaveni.plochy, kde true znamena sklo
       vypnute. Tvrzeni je tak silnejsi, nez bylo: kdyby se prepinac
       jednou vrátil k pridavani tridy, spadlo by tady. */
    await page.evaluate(() => window.Etalon.data.nastav('plochy', true));
    assert.equal(await page.evaluate(() => window.preference.plochy), true, 'nastaveni.plochy carries the actual appearance preference');
    assert.equal(await page.evaluate(() => document.body.className), 'app skin-den skin-den', 'appearance preference does not bring the removed plochy class back');
    const html = `<style>
      html, body { margin:0; height:200px; overflow:hidden; }
      .screen { height:200px; overflow:hidden; }
      .stage { height:200px; overflow:auto; }
      .spacer { height:400px; }
      button { height:44px; }
      .drawer { height:0; overflow:hidden; }
      .layout { display:grid; grid-template-columns:repeat(2,1fr); }
      .bars { display:flex; width:200px; }
      .bar { width:20px; height:60px; }
      .q-karta.deska-bok { width:120px; height:50px; }
      [data-grid] { display:grid; grid-template-columns:repeat(2,12px); }
      [data-grid] > i { width:12px; height:12px; }
      .horiz { width:15px; overflow-x:auto; overflow-y:hidden; }
      .horiz [data-grid] { width:28px; }
      .carousel { display:flex; width:120px; overflow-x:auto; }
      .carousel .q-karta { flex:0 0 120px; height:40px; }
      .paint { background-color:red; background-image:linear-gradient(blue,blue); }
      @media(min-width:900px) {
        .layout { grid-template-columns:repeat(3,1fr); }
        .hidden-wide { display:none; }
        .bar { width:30px; }
        .changed > i { width:16px; }
        .q-karta.deska-bok { height:70px; }
      }
    </style><div class="view on"><div class="screen"><div class="stage">
      <div class="layout"><button>A</button><button>B</button><button>C</button></div>
      <div class="drawer"><button>Closed drawer</button></div>
      <div class="deska-bok">Layout column</div><div class="q-karta deska-bok">Real card</div><div class="spacer"></div><button class="below">Below fold</button>
      <div class="carousel"><div class="carousel-on q-karta">Visible card</div><div class="carousel-off q-karta">Scrolled card</div></div>
      <button class="paint">Painted button</button>
      <button class="hidden-wide">Only on phone</button>
      <div data-p="sloupce"><div class="graf-prazdno-box">No measurements</div></div>
      <div class="sloupce"><div class="q-karta">Layout card</div></div>
      <div class="q-osa-sloupec">Timeline step</div>
      <div class="bars"><div class="bar"></div><div class="bar"></div></div>
      <div class="changed" data-grid="data"><i></i><i></i></div>
      <div class="horiz"><div data-grid="data"><i></i><i></i></div></div>
      <div class="hidden-wide" data-grid="data"><i></i></div>
      <svg class="mrizka" width="24" height="12"><rect width="12" height="12"/><rect x="12" width="12" height="12"/></svg>
    </div></div></div>`;
    await page.setContent(html);
    const zmer = () => page.evaluate(ZMER, { druhy: DRUHY, vzorek: VZOREK, datoveMrizky: DATOVE_MRIZKY });
    const phone = await zmer();
    assert.equal(phone.druhy['tlačítka'].pocet, 6, 'Below-fold button counts; closed drawer does not');
    assert.equal(phone.druhy['sloupce grafu'].pocet, 2, 'Empty chart, layout and timeline are not bars');
    assert.equal(phone.druhy['karty'].pocet, 4, 'Layout column is not a card; explicit and horizontally scrollable cards remain in inventory');
    assert.ok(phone.druhy['karty'].vzorky['div.carousel-on'], 'Card inside the horizontal viewport stays in inventory');
    assert.ok(phone.druhy['karty'].vzorky['div.carousel-off'], 'Card beyond a horizontal scroller stays in inventory');
    assert.match(phone.druhy['tlačítka'].vzorky['button.paint'].prvky[0].poz, /^linear-gradient/, 'Visible gradient is measured instead of its hidden background-color fallback');
    assert.equal(Object.keys(phone.mrizky).length, 4, 'Explicit data grids only, including SVG');
    assert.equal(phone.mrizky['div#1'].pocet, 2, 'Horizontal scroll does not hide a data cell from inventory');
    await page.evaluate(() => { document.querySelector('.stage').scrollTop = 350; });
    assert.deepEqual((await zmer()).druhy, phone.druhy, 'Inventory and shapes do not depend on scroll position');
    await page.setViewportSize({ width: 1440, height: 200 });
    const desktop = await zmer();
    assert.equal(desktop.druhy['tlačítka'].pocet, 5, 'A component truly hidden at a breakpoint still changes the count');
    assert.notEqual(phone.druhy['sloupce grafu'].vzorky['div.bar'].prvky[0].sir,
      desktop.druhy['sloupce grafu'].vzorky['div.bar'].prvky[0].sir, 'Actual bar width regression is measured');
    assert.notEqual(phone.mrizky['div.changed#1'].prvky[0].sir,
      desktop.mrizky['div.changed#1'].prvky[0].sir, 'Actual data cell width regression is measured');
    assert.equal(phone.druhy['karty'].vzorky['div.q-karta'].prvky[0].vys, 50, 'q-karta.deska-bok stays a measured card');
    assert.equal(desktop.druhy['karty'].vzorky['div.q-karta'].prvky[0].vys, 70, 'Real card height change stays visible to the gate');
    assert.equal(desktop.mrizky['div.hidden-wide#1'], undefined, 'Hidden data grid is absent, so count comparison reports it');
    console.log('shoda-test: 18 assertions passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
