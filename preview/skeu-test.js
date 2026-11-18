/* Měření dodávaného vzhledu se sklem a standardními materiály.
   Všechny rozměry zahrnují i obsah pod ohybem.
   PAPAYAI_OUT mění kořen buildu, SKEU_OUT adresář reportu a snímků. */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const out = path.resolve(process.env.SKEU_OUT || '/tmp/papayai-skeu-audit');
const widths = [375, 402, 1440, 1920];
const skins = ['skin-den', 'skin-noc'];
const errors = [], results = [];

/* VYJIMKA 24 BODU, POJMENOVANA PO RODINACH. Latka 44 je citace Apple
   (buttons: "As a general rule, a button needs a hit region of at least
   44x44 pt"); vyjimka 24 x 24 neni Appleho, je to WCAG 2.2 AA 2.5.8 a
   smi se pouzit jen tam, kde Apple o velikosti nepridava, tedy u
   textoveho odkazu a popisku. U techto sedmi rodin vyzaduje Apple 44
   vyslovne, takze vyjimka pro ne neprojde a zaznam to rika jmenovite
   misto aby to zustalo v komentaru. */
const RODINY_BEZ_VYJIMKY_24 = [
  ['.q-btn', 'tlacitko'],
  ['.q-fab', 'plovuci tlacitko'],
  ['.q-segment', 'segment'],
  ['.q-tab', 'zalozka'],
  ['.q-vypinac', 'prepinac'],
  ['.q-zatrzitko', 'zatrzitko'],
  ['.q-radio', 'radio']
];
const VYJIMKA24_JE = 'odkaz nebo popisek';

// Zdrojovy inventar cteme pres Python AST bez spusteni build.py.
// Shoda jmen i poradi odhali chybejici, prebytecnou i duplicitni view;
// samotny pocet by mohl projit nad jinou sadou obrazovek.
function inventory() {
  const code = [
    'import ast, json, pathlib, sys',
    'tree = ast.parse(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))',
    'matches = [n.value for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "OBRAZOVKY" for t in n.targets)]',
    'assert len(matches) == 1, "build.py musi mit prave jeden inventar OBRAZOVKY"',
    'print(json.dumps(ast.literal_eval(matches[0])))'
  ].join('\n');
  const rows = JSON.parse(execFileSync('python3', ['-c', code, path.join(__dirname, 'build.py')], { encoding: 'utf8' }));
  assert(Array.isArray(rows) && rows.length > 0, 'Inventar obrazovek je prazdny');
  assert(rows.every(row => Array.isArray(row) && row.length === 3 && row.every(x => typeof x === 'string' && x.length)), 'Neplatny zaznam inventare');
  const views = rows.map(row => row[1]);
  assert.strictEqual(new Set(views).size, views.length, 'Zdrojovy inventar ma duplicitni view');
  return views;
}

// Shodny vyrez jako stul.js. Fixture se neudrzuje ve druhe kopii.
function fixture(jmeno = 'vyrobData', parametr = 'vstup') {
  const src = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
  const start = src.indexOf('function ' + jmeno + '(' + parametr + ') {');
  assert(start >= 0, 'Fixture ' + jmeno + ' chybi');
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return new Function('otiskWebu', 'return (' + src.slice(start, i + 1) + ')')(hostname => crypto.createHash('sha256').update(hostname).digest('hex'));
  }
  throw new Error('Fixture nema konec');
}

function measure(rodiny24) {
  const rodiny44 = rodiny24 || [];
  const vyjimkaJe = 'odkaz nebo popisek';
  // Rodina se pta po skutecnem jmenovite zapsanem vyjimkou: kazdy ovladac
  // si nese, komu vyjimka 24 vubec pripadne. Bez toho by vypocet pod 44
  // a vypocet pod 24 byly dva stejne nevinne sloupce a nikdo by nevidel,
  // ktera rodina si 24 odpustila.
  const rodina = el => {
    const nalezena = rodiny44.find(r => el.matches(r[0]));
    return nalezena ? nalezena[1] : vyjimkaJe;
  };
  const stage = document.querySelector('.view.on .stage');
  if (!stage) return { error: 'Aktivni obrazovka nema stage' };
  const round = n => Math.round(n * 10) / 10;
  const label = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '') +
    (el.dataset.p ? '[data-p=' + el.dataset.p + ']' : ''));
  function visible(el) {
    if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden], [aria-hidden="true"]')) return false;
    // Native closed details can retain text Range geometry. Only their first
    // direct summary is rendered; an open-details scenario measures the body.
    for (let d = el.closest('details:not([open])'); d; d = d.parentElement?.closest('details:not([open])')) {
      const summary = [...d.children].find(x => x.tagName === 'SUMMARY');
      if (!summary || (el !== summary && !summary.contains(el))) return false;
    }
    const rect = el.getBoundingClientRect();
    for (let x = el.parentElement; x && x !== stage; x = x.parentElement) {
      const css = getComputedStyle(x), clip = x.getBoundingClientRect();
      if (/(hidden|clip)/.test(css.overflowY) && (clip.height < .5 || rect.bottom <= clip.top || rect.top >= clip.bottom)) return false;
      if (/(hidden|clip)/.test(css.overflowX) && (clip.width < .5 || rect.right <= clip.left || rect.left >= clip.right)) return false;
    }
    return true;
  }
  // Horizontalni posuv ma vlastni vyrez. Presah jeho obsahu neni presah
  // obrazovky; obal samotny ale musi zustat uvnitr stage.
  function scroller(el) {
    for (let x = el; x && x !== stage; x = x.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(x).overflowX)) return x;
    }
    return null;
  }
  function clipping(el) {
    for (let x = el; x && x !== stage; x = x.parentElement) {
      if (/(hidden|clip)/.test(getComputedStyle(x).overflowX)) return x;
    }
    return null;
  }
  const stageRect = stage.getBoundingClientRect();
  const screenRect = stage.closest('.screen').getBoundingClientRect();
  const textOverflow = [], elementOverflow = [], clipped = [], controls = [], stageBleeds = [];
  const documentOverflow = Math.max(0, document.documentElement.scrollWidth - innerWidth, document.body.scrollWidth - innerWidth);
  const stageScrollOverflow = Math.max(0, stage.scrollWidth - stage.clientWidth);
  const stageOverflow = Math.max(0, stageScrollOverflow - Math.max(0, screenRect.right - stageRect.right));
  let widestText = 0, textNodes = 0, scrollAreas = 0;
  for (const el of stage.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const rect = el.getBoundingClientRect();
    const scroll = scroller(el);
    if (scroll === el) scrollAreas++;
    if ((!scroll || scroll === el) && (rect.left < stageRect.left - 1.5 || rect.right > stageRect.right + 1.5)) {
      if (!clipping(el.parentElement)) {
        const item = { element: label(el), left: round(stageRect.left - rect.left), right: round(rect.right - stageRect.right), text: el.textContent.trim().slice(0, 90) };
        if (rect.left < screenRect.left - 1.5 || rect.right > screenRect.right + 1.5) elementOverflow.push(item);
        else stageBleeds.push(item);
      }
    }
    if (el.matches('button, a[href], input:not([type="hidden"]), textarea, select, [role="button"], [role="checkbox"], [role="switch"]')) {
      let width = rect.width, height = rect.height;
      // Radio muze mit kruh20, ale skutecny cil44 pres pseudoprvek nebo
      // asociovany label. Meri se oboji a v reportu zustava i kresba.
      for (const pseudo of ['::before', '::after']) {
        const css = getComputedStyle(el, pseudo);
        if (css.content === 'none' || css.content === 'normal' || css.pointerEvents === 'none' || css.display === 'none') continue;
        width = Math.max(width, parseFloat(css.width) || 0);
        height = Math.max(height, parseFloat(css.height) || 0);
      }
      for (const associated of el.labels || []) {
        if (!visible(associated)) continue;
        const labelRect = associated.getBoundingClientRect();
        width = Math.max(width, labelRect.width); height = Math.max(height, labelRect.height);
      }
      controls.push({ element: label(el), rodina: rodina(el), visualWidth: round(rect.width), visualHeight: round(rect.height), width: round(width), height: round(height), text: (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 80) });
    }
  }
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const el = node.parentElement;
    if (!node.textContent.trim() || !visible(el) || el.closest('svg, script, style') || scroller(el)) continue;
    const box = el.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    textNodes++;
    for (const r of rects) widestText = Math.max(widestText, r.width);
    const outside = rects.find(r => r.left < box.left - 1.5 || r.right > box.right + 1.5);
    if (!outside) continue;
    const item = { element: label(el), width: round(box.width), textWidth: round(outside.width), text: node.textContent.trim().slice(0, 100) };
    if (clipping(el)) clipped.push(item);
    else textOverflow.push(item);
  }
  const loadedJobs = stage.closest('.view').dataset.view === 'zakazky' &&
    [...stage.querySelectorAll('[data-p="seznam"] [data-id]')].some(visible);
  const staleLoading = loadedJobs ? [...stage.querySelectorAll('[data-p="nacitani"], .q-kostra, .q-pruh.neurcity')]
    .filter(visible).map(label) : [];
  const detailsBodyElements = [...stage.querySelectorAll('details > :not(summary), details > :not(summary) *')].filter(visible).length;
  return { staleLoading, documentOverflow: round(documentOverflow), stageOverflow: round(stageOverflow), stageScrollOverflow: round(stageScrollOverflow), stageBleeds, elementOverflow, textOverflow,
    clipped, textNodes, detailsBodyElements, widestText: round(widestText), scrollAreas, controlCount: controls.length,
    controlsBelow44: controls.filter(c => c.width < 43.5 || c.height < 43.5), controlsBelow24: controls.filter(c => c.width < 23.5 || c.height < 23.5),
    // Vyjimka 24 se nesmi pouzit u sedmi rodin, ktere Apple 44 vyzaduje
    // vyslovne. Tento sloupec je prave ta vyjimka odmerena: prazdny je
    // jediny spravny stav a nejde o nulu krasy, protoze kazdy ovladac
    // nese svou rodinu.
    pod44BezVyjimky: controls.filter(c => (c.width < 43.5 || c.height < 43.5) && c.rodina !== vyjimkaJe),
    bodyClasses: document.body.className, stageWidth: round(stageRect.width) };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const expectedViews = inventory();
  let publicSeoRequests = 0, rawSeoRequests = 0;
  const source = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
  const klic = (source.match(/var KLIC = '([^']+)'/) || [])[1];
  const verze = Number((source.match(/var VERZE = (\d+)/) || [])[1]);
  assert(klic && verze, 'Klic nebo verze dat chybi');
  const buildHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'index.html'))).digest('hex');
  // HTTP dovoluje skutecnou registraci service workeru. file:// by hlasil
  // chybu protokolu, kterou bychom jinak museli ze zaznamu vyhazovat.
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    // Only the reviewed aggregate is public. A raw crawl request is a test failure.
    if (pathname === '/seo-public.json') publicSeoRequests++;
    if (pathname === '/seo.json') {
      rawSeoRequests++;
      res.writeHead(410, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end('{"disabled":true}');
      return;
    }
    const file = path.resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (error, bytes) => {
      if (error) { res.writeHead(404); res.end(); return; }
      const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  let current = 'boot';
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ summary: { status: 'running', buildHash }, errors, results }, null, 2));
  try {
    const page = await browser.newPage({ viewport: { width: widths[0], height: 900 }, deviceScaleFactor: 1 });
    await bezSite(page);
    // Jedina povolena sitova cesta je tento testovaci server.
    await page.route(origin + '/**', route => route.continue());
    page.on('pageerror', e => errors.push({ at: current, message: e.message }));
    page.on('console', m => { if (m.type() === 'error') errors.push({ at: current, message: m.text(), location: m.location() }); });
    await page.addInitScript(fixture(), { klic, verze });
    await page.goto(origin + '/index.html');
    await page.waitForFunction(() => window.Etalon && window.Etalon.app);
    await page.evaluate(() => {
      if (window.__osivo) throw new Error(window.__osivo);
      if (!Etalon.data.db.zakazky.length) throw new Error('Fixture se nenasadila');
      Etalon.data.nastav('uvidel', true);
      document.getElementById('zamek')?.click();
    });
    await page.waitForFunction(() => window.Etalon.zvenku && Etalon.zvenku.seo().weby.length > 0, null, { timeout: 15000 });
    assert(publicSeoRequests > 0, 'Verejny SEO aggregate neprosel serverem');
    assert.strictEqual(rawSeoRequests, 0, 'Appka pozadala o soukromy raw SEO crawl');
    const views = await page.evaluate(() => [...document.querySelectorAll('.view[data-view]')]
      .filter(v => v.dataset.view !== 'rejstrik').map(v => v.dataset.view));
    assert.deepStrictEqual(views, expectedViews, 'Sestavene view neodpovidaji inventari OBRAZOVKY v build.py');
    console.log('Inventar: ' + views.length + ' view presne odpovida build.py');
    const args = await page.evaluate(() => ({ zakazka: Etalon.data.db.zakazky[0].id, klient: Etalon.data.db.klienti[0].id, 'klient-plus': (Etalon.data.db.klienti.find(k => k.web) || Etalon.data.db.klienti[0]).id }));
    async function check(view, width, skin, variant) {
      current = [view, variant || 'default', width, skin].join('/');
      await page.evaluate(([v, id, s]) => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add('app', 'liquid', s);
        Etalon.app.jdi(v, id);
        const stage = document.querySelector('.view.on .stage');
        if (stage) stage.scrollTop = 0;
      }, [view, args[view] || null, skin]);
      await page.evaluate(() => Etalon.app.dojedVse());
      if (view === 'vyhled') {
        const detailCount = await page.locator('.view.on details').count();
        assert(detailCount > 0, 'Runway must retain its native data details');
        await page.locator('.view.on details').evaluateAll((xs, open) => xs.forEach(x => { x.open = open; }), variant === 'open-details');
        assert.strictEqual(await page.locator('.view.on details[open]').count(), variant === 'open-details' ? detailCount : 0);
      }
      if (view === 'nastaveni') {
        const selector = variant === 'expanded' ? '[aria-expanded="false"]' : '[aria-expanded="true"]';
        const headers = page.locator('.view.on .q-harmonika-hlava' + selector);
        const count = await headers.count();
        for (let i = 0; i < count; i++) {
          // Rendering an accordion can replace its siblings. Resolve a fresh
          // locator after every transition instead of keeping ElementHandles.
          await page.evaluate(() => Etalon.app.dojedVse());
          const header = headers.first();
          await header.scrollIntoViewIfNeeded();
          await header.click();
          await page.evaluate(() => Etalon.app.dojedVse());
          await page.waitForFunction(([selector, expected]) => document.querySelectorAll('.view.on .q-harmonika-hlava' + selector).length === expected, [selector, count - i - 1]);
        }
        await page.evaluate(() => { document.querySelector('.view.on .stage').scrollTop = 0; });
      }
      if (variant === 'web') await page.locator('.view.on [data-akce="poloha"][data-id="web"]').click();
      if (view === 'radar' && !variant) await page.locator('.view.on [data-akce="poloha"][data-id="zvenku"]').click();
      await page.waitForTimeout(500);
      // D66 (tasks/todo.md:1062): oba stare nazvy detailu, 'klient' i
      // 'klient-plus', vedi pres jediny alias v app.js:1032 na 'klienti'.
      // .view.on[data-view] je proto 'klienti', ne jmeno pohledu.
      const ocekavany = view === 'klient' ? 'klienti' : view;
      assert.strictEqual(await page.locator('.view.on').getAttribute('data-view'), ocekavany, 'Navigace nedosla na pozadovanou obrazovku: ' + current);
      const measurements = await page.evaluate(measure, RODINY_BEZ_VYJIMKY_24);
      assert(!measurements.error, current + ': ' + measurements.error);
      assert(measurements.bodyClasses.includes('liquid'), 'Sklo se behem auditu vypnulo');
      assert(measurements.bodyClasses.includes(skin), 'Pozadovany skin se behem auditu zmenil');
      if (view === 'vyhled') {
        if (variant === 'open-details') assert(measurements.detailsBodyElements > 0, 'Expanded Runway body must actually enter the measurement');
        else assert.strictEqual(measurements.detailsBodyElements, 0, 'Closed Runway details must not contribute hidden body geometry');
      }
      const row = { view, variant: variant || 'default', width, skin, ...measurements };
      results.push(row);
      const failures = measurements.documentOverflow > 1 || measurements.stageOverflow > 1 || measurements.elementOverflow.length || measurements.textOverflow.length || measurements.staleLoading.length || measurements.pod44BezVyjimky.length;
      console.log(current + ': doc=' + measurements.documentOverflow + ', stage=' + measurements.stageOverflow +
        ', prvky=' + measurements.elementOverflow.length + ', text=' + measurements.textOverflow.length +
        ', loading=' + measurements.staleLoading.length + ', orez=' + measurements.clipped.length + ', cile<44=' + measurements.controlsBelow44.length +
        ', cile<44 bez vyjimky 24=' + measurements.pod44BezVyjimky.length + (failures ? ' FAIL' : ' OK'));
      if ([402, 1440].includes(width) && (['prehled', 'sliby', 'nastaveni'].includes(view) || variant === 'web')) {
        await page.screenshot({ path: path.join(out, view + (variant ? '-' + variant : '') + '-' + width + '-' + skin + '.png') });
      }
    }
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const skin of skins) {
        for (const view of views) await check(view, width, skin);
        await check('vyhled', width, skin, 'open-details');
        await check('radar', width, skin, 'web');
        await check('nastaveni', width, skin, 'expanded');
      }
    }
    // Dlouha slova a velka cisla musi projit skutecnymi renderery, ne
    // vymenou textu v DOM, ktera by preskocila zkracovani a formatovani.
    await page.evaluate(() => Etalon.data.zmen(d => {
      d.klienti[0].jmeno = 'VelmiDlouhyNazevKlientaBezMezer'.repeat(3);
      d.zakazky[0].nazev = 'VelmiDlouhyNazevZakazkyBezMezer'.repeat(3);
      d.zakazky[0].cena = 9876543210;
      d.zakazky[0].dalsiKrok = 'DlouhyDalsiKrokBezMezer'.repeat(5);
    }));
    for (const width of [375, 402]) {
      await page.setViewportSize({ width, height: 900 });
      for (const skin of skins) await check('prehled', width, skin, 'long-content');
    }
    const failed = results.filter(r => r.error || r.documentOverflow > 1 || r.stageOverflow > 1 || r.elementOverflow.length || r.textOverflow.length || r.staleLoading.length || r.pod44BezVyjimky.length);
    // Vyjimka 24 se pocita po rodinach, aby se v reportu dalo rict, ktera
    // si ji odpustila. Zadna z tech sedmi rodin si ji odpustit nesmi.
    const vyjimkou = {};
    for (const r of results) for (const c of r.controlsBelow44) vyjimkou[c.rodina] = (vyjimkou[c.rodina] || 0) + 1;
    const bezVyjimky = results.flatMap(r => r.pod44BezVyjimky.map(c => r.view + '/' + r.width + '/' + r.skin + ' ' + c.rodina + ' ' + c.element + ' ' + c.width + 'x' + c.height));
    assert.strictEqual(bezVyjimky.length, 0,
      'Apple 44 nesmi vyjimku 24 u rodiny, kterou jmenuje vyslovne: ' + bezVyjimky.slice(0, 8).join(' | '));
    assert.strictEqual(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'index.html'))).digest('hex'), buildHash, 'Build se behem auditu zmenil, vysledek by michal dve verze');
    const expectedMeasurements = widths.length * skins.length * (expectedViews.length + 3) + 2 * skins.length;
    assert.strictEqual(results.length, expectedMeasurements, 'Audit neprovedl vsechny obrazovky a varianty');
    const summary = { buildHash, publicSeoRequests, rawSeoRequests, inventory: expectedViews, views: views.length, measurements: results.length, failures: failed.length, consoleErrors: errors.length,
      controlsBelow44: results.reduce((n, r) => n + r.controlsBelow44.length, 0), controlsBelow24: results.reduce((n, r) => n + r.controlsBelow24.length, 0),
      vyjimka24PodleRodiny: vyjimkou, bezVyjimky24: bezVyjimky.length };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ summary, errors, results }, null, 2));
    console.log(JSON.stringify(summary));
    if (failed.length || errors.length) process.exitCode = 1;
  } catch (error) {
    errors.push({ at: current, message: error.message });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ summary: { status: 'interrupted', buildHash, measurements: results.length, consoleErrors: errors.length }, errors, results }, null, 2));
    throw error;
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
