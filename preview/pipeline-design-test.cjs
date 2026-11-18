/* Pipeline hierarchy pilot. Source injection is not a release build.
   node preview/pipeline-design-test.cjs --built tests the immutable generated artifact.
   Structural records exist only inside the browser through the existing vyrobData. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const out = path.resolve(process.env.ETALON_OUT || path.join(root, 'scratchpad/plan-1.0.1/design/pilot'));
const builtOnly = process.argv.includes('--built');
// Same motion-source contract as the maintained shoda gate, not a guessed delay.
const motion = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((motion.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const hash = crypto.createHash('sha256').update(html).digest('hex');
if (!builtOnly) {
  const view = html.indexOf('data-view="pipeline"');
  const start = html.indexOf('<div class="stage crm-shell">', view);
  const end = html.indexOf('<div class="dock ', start);
  const fragment = fs.readFileSync(path.join(__dirname, 'screens/45-pipeline.html'), 'utf8');
  const content = fragment.slice(fragment.indexOf('<div class="stage crm-shell">'), fragment.indexOf('<div class="dock">'));
  assert(view > 0 && start > view && end > start && content.endsWith('</div>'), 'Locate Pipeline source boundaries');
  html = html.slice(0, start) + content + html.slice(end);
  const cssStart = html.indexOf('body.app .s-klienti .q-btn');
  const last = 'body:is(.skin-den,.skin-noc) .crm-search { width: 100%; }\n}';
  const cssEnd = html.indexOf(last, cssStart);
  assert(cssStart > 0 && cssEnd > cssStart, 'Locate CRM stylesheet boundaries');
  html = html.slice(0, cssStart) + fs.readFileSync(path.join(__dirname, 'crm-console.css'), 'utf8') + html.slice(cssEnd + last.length);
  {
    const middle = html.indexOf('function crmKanban()');
    const moduleStart = html.lastIndexOf('window.Etalon = window.Etalon || {};', middle);
    const apiEnd = html.indexOf("O['klient-plus'] = O.kontakty;", middle);
    const moduleEnd = html.indexOf('})();', apiEnd);
    assert(middle > 0 && moduleStart > 0 && apiEnd > middle && moduleEnd > apiEnd, 'Locate CRM renderer boundaries');
    html = html.slice(0, moduleStart) + fs.readFileSync(path.join(__dirname, 'moduly/40-obchod.js'), 'utf8') + html.slice(moduleEnd + 5);
  }
}
const gate = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
const source = gate.slice(gate.indexOf('function vyrobData('), gate.indexOf('async function nasadZkusebni'));
// The shared fixture owns RAM-only startup/reload delivery.
const makeData = new Function('return (' + source.slice(0, source.lastIndexOf('/**')) + ');')();
const dataSource = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const seedOptions = {
  klic: (dataSource.match(/var KLIC = '([^']+)'/) || [])[1],
  verze: Number((dataSource.match(/var VERZE = (\d+)/) || [])[1]), klientu: 6
};
const navigationOnly = process.argv.includes('--navigation');
const results = [], failures = [];
function check(condition, message) { if (!condition) failures.push(message); }
/* D73: aktivní kresba pipeline je uvnitř React shellu. Legacy .view.on
   zůstává v DOM, ale appshell.css:12-18 ji skrývá, takže se podle ní už
   neměří ani neprochází. Všechny cíle proto sdílejí jeden kořen. */
const VSEL = '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view="pipeline"]';
const V = suffix => VSEL + ' ' + suffix;

/* The navigation contract is opt-in while the independently green hierarchy
   pilot is frozen for integration. It will become a required release check. */
async function navigationContract(page, label, width) {
  const result = { label, navigation: true, controlsPresent: false };
  results.push(result);
  const stateBefore = await page.evaluate(() => JSON.stringify([Etalon.data.db.zakazky, Etalon.data.db.nabidky, Etalon.data.db.platby]));
  const scope = value => page.locator(V('[data-crm-scope="' + value + '"]'));
  const layout = value => page.locator(V('[data-crm-layout="' + value + '"]'));
  const required = [scope('all'), scope('sales'), scope('delivery'), layout('board'), layout('list')];
  const present = await Promise.all(required.map(control => control.count()));
  check(present.every(count => count === 1), label + ': All/Sales/Delivery and Board/List controls exist once');
  if (!present.every(count => count === 1)) return;
  result.controlsPresent = true;
  check(await layout('board').getAttribute('aria-pressed') === 'true', label + ': default layout is Board');
  if (width === 1440) check(!(await page.locator(V('[data-crm-stage-filter]')).first().isVisible()), label + ': desktop has no redundant mobile stage switcher');
  // W1/D79: aplikace i CSS/shell maji od 900 px desktop rozvrzeni (drive 700).
  // Brana drzela stary prah 700, takze na 768 ocekavala desktop, zatimco
  // React ukazoval mobilni board. Zarovname prah s aplikaci, tvrzeni nemeni.
  const mobileBoard = width < 900;
  const phasesFor = { all: [0, 1, 2, 3, 4, 5], sales: [0, 1, 2, 3], delivery: [4, 5] };
  const snapshot = () => page.evaluate(sel => {
    const view = document.querySelector(sel);
    const visible = el => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' ||
            style.visibility === 'collapse' || Number(style.opacity) === 0) return false;
      }
      return true;
    };
    /* React renders board and list conditionally (Pipeline.jsx:163-175);
       in list layout the kanban node is absent, so read the active container. */
    const board = view.querySelector('[data-p="crmKanban"]')
      || view.querySelector('[data-p="faze-seznam"]')?.parentElement
      || view;
    const readMoney = key => Number(view.querySelector('[data-p="' + key + '"]').textContent.replace(/[^0-9]/g, ''));
    const unbilled = Number(view.querySelector('[data-p="pipeline-metrika"] .work-fact strong').textContent.replace(/[^0-9]/g, ''));
    return { phases: Array.from(board.querySelectorAll('[data-crm-faze]')).filter(visible).map(el => Number(el.dataset.crmFaze)),
      cards: Array.from(board.querySelectorAll('[data-crm-id]')).filter(visible).map(el => el.dataset.crmId).sort(),
      unbilled, weighted: readMoney('crmVazene'),
      pageWidth: document.documentElement.scrollWidth, viewport: innerWidth,
      jobColumns: Etalon.crm.kanban().filter(s => s.faze < 6).map(s => ({ phase: s.faze,
        ids: s.radky.map(r => r.zakazka.id), unbilled: s.radky.reduce((n,r) => n+r.zbyva,0), weighted: s.vazene })) };
  }, VSEL);
  for (const [name, phases] of Object.entries(phasesFor)) {
    await scope(name).click();
    check(await scope(name).getAttribute('aria-pressed') === 'true', label + ': selected scope is exposed ' + name);
    await layout('list').click();
    let list = await snapshot();
    const expected = list.jobColumns.filter(s => phases.includes(s.phase));
    const ids = expected.flatMap(s => s.ids).sort();
    check(JSON.stringify(list.cards) === JSON.stringify(ids), label + ': List contains exactly ' + name + ' jobs');
    check(list.unbilled === expected.reduce((n,s) => n+s.unbilled,0) && list.weighted === expected.reduce((n,s) => n+s.weighted,0), label + ': scoped totals match ' + name);
    check(list.pageWidth <= list.viewport, label + ': List never overflows the page');
    await layout('board').click();
    check(await layout('board').getAttribute('aria-pressed') === 'true', label + ': selected layout is exposed');
    const board = await snapshot();
    check(board.unbilled === list.unbilled && board.weighted === list.weighted, label + ': Board/List totals agree ' + name);
    if (mobileBoard) {
      check(board.phases.length === 1 && phases.includes(board.phases[0]), label + ': mobile board shows one in-scope stage');
      const reached = [];
      for (const phase of phases) {
        const button = page.locator(V('[data-crm-stage-filter="' + phase + '"]'));
        check(await button.count() === 1, label + ': stage is keyboard reachable ' + phase);
        if (await button.count() !== 1) continue;
        await button.focus();
        await button.press('Enter');
        check(await button.getAttribute('aria-pressed') === 'true', label + ': stage selection exposed ' + phase);
        check(await button.evaluate(el => document.activeElement === el), label + ': stage keeps keyboard focus ' + phase);
        const selected = await snapshot();
        check(selected.unbilled === list.unbilled && selected.weighted === list.weighted, label + ': stage preserves scoped totals ' + name + '/' + phase);
        check(JSON.stringify(selected.phases) === JSON.stringify([phase]), label + ': only chosen stage is displayed ' + phase);
        reached.push(...selected.cards);
      }
      check(JSON.stringify(reached.sort()) === JSON.stringify(ids), label + ': every scoped mobile card is reachable ' + name);
    } else {
      check(JSON.stringify(board.phases) === JSON.stringify(phases), label + ': desktop board shows every scoped stage ' + name);
      check(JSON.stringify(board.cards) === JSON.stringify(ids), label + ': desktop board and list contain the same jobs ' + name);
    }
  }
  await scope('sales').click();
  await layout('list').click();
  await page.evaluate(() => Etalon.app.prekresli());
  check(await scope('sales').getAttribute('aria-pressed') === 'true' && await layout('list').getAttribute('aria-pressed') === 'true', label + ': render preserves view state');
  const stateAfter = await page.evaluate(() => JSON.stringify([Etalon.data.db.zakazky, Etalon.data.db.nabidky, Etalon.data.db.platby]));
  check(stateAfter === stateBefore, label + ': navigation never mutates business data or phase history');
  await scope('all').click();
  await layout('board').click();
  result.businessDataUnchanged = stateAfter === stateBefore;
  await page.screenshot({ path: path.join(out, label + '-navigation.png'), timeout: 120000 });
  const populated = (await snapshot()).jobColumns.some(s => s.ids.length > 0);
  if (populated) {
    // A remote client-label change must not silently clear a draft's chosen client.
    const client = page.locator(V('[data-p="crmKlienti"]'));
    const chosen = await client.evaluate(el => el.options[1].value);
    await client.selectOption(chosen);
    const price = page.locator(V('[data-crm-form="draft"] [name="cena"]'));
    const amount = await page.evaluate(() => String(Etalon.data.db.zakazky[0].cena));
    await price.fill(amount);
    await page.evaluate(() => Etalon.data.zmen(d => { d.klienti[0].jmeno += ' '; }));
    check(await client.inputValue() === chosen, label + ': sync preserves draft client while price is focused');
    check(await price.inputValue() === amount, label + ': sync preserves draft price');
    await scope('all').click();
    await layout('board').click();
    if (mobileBoard) await page.locator(V('[data-crm-stage-filter="0"]')).click();
    const move = page.locator(V('[data-p="crmKanban"] [data-p="faze-sloupec"][data-crm-faze="0"] [data-crm-stage]')).first();
    await move.focus();
    const jobId = await move.getAttribute('data-crm-stage');
    await move.selectOption('5');
    const focusAfterMove = await page.evaluate(() => ({ stage: document.activeElement.dataset.crmStage,
      nav: document.activeElement.dataset.crmStageFilter, visible: !!document.activeElement.getClientRects().length }));
    check(focusAfterMove.visible && (mobileBoard ? focusAfterMove.nav === '0' : focusAfterMove.stage === jobId),
      label + ': moving outside mobile stage leaves focus on a visible control');
    check(await page.evaluate(id => Etalon.data.zakazka(id).faze, jobId) === 5, label + ': Move uses the existing numeric phase command');
    await layout('list').click();
    const moved = page.locator(V('[data-crm-stage="' + jobId + '"]'));
    await moved.focus();
    await page.setViewportSize({ width: mobileBoard ? 1440 : 390, height: 1000 });
    check(await moved.evaluate(el => document.activeElement === el && !!el.getClientRects().length), label + ': List focus survives resize');
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await scope('sales').click();
    const salesMove = page.locator(V('[data-p="crmKanban"] [data-p="faze-sloupec"][data-crm-faze="0"] [data-crm-stage]')).first();
    if (await salesMove.count()) {
      await salesMove.focus();
      await salesMove.selectOption('5');
      check(await scope('sales').evaluate(el => document.activeElement === el), label + ': moving out of a List scope focuses the scope control');
    }
    await scope('all').click();
    await layout('board').click();
    if (!mobileBoard) {
      await moved.focus();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => document.activeElement.getClientRects().length > 0);
      check(await moved.evaluate(el => document.activeElement === el && !!el.getClientRects().length), label + ': Board resize selects the focused stage');
      await page.setViewportSize({ width, height: 1000 });
    }

  }
  await page.screenshot({ path: path.join(out, label + '-interaction.png') });
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of (process.argv.includes('--responsive') ? [320, 360, 768, 1024, 1920] : [390, 1440])) for (const skin of ['den', 'noc']) for (const populated of [true, false]) {
      const label = `${width}-${skin}-${populated ? 'populated' : 'empty'}`;
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 }, hasTouch: width === 390, serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        page.on('pageerror', error => failures.push(label + ': ' + error.message));
        await bezSite(page);
        const url = 'file://' + path.join(root, 'index.html');
        await page.route(url, route => route.fulfill({ contentType: 'text/html', body: html }));
        if (populated) await page.addInitScript(makeData, seedOptions);
        await page.goto(url);
        await page.waitForFunction(() => window.Etalon?.app);
        if (populated) {
          const fixtureState = await page.evaluate(key => ({ error: window.__osivo,
            jobs: Etalon.data.db.zakazky.length, disk: localStorage.getItem(key) }), seedOptions.klic);
          assert.equal(fixtureState.error, null, label + ': RAM fixture imported');
          assert(fixtureState.jobs > 0, label + ': populated means actual in-memory jobs');
          assert.equal(fixtureState.disk, null, label + ': no business fixture persisted to disk');
        }
        await page.evaluate(skin => {
          document.querySelector('#zamek')?.classList.remove('on');
          Etalon.data.nastav('uvidel', true);
          document.body.className = 'app skin-' + skin;
          Etalon.app.jdi('pipeline');
        }, skin);
        await page.waitForTimeout(USAZENI);
        await page.evaluate(() => Etalon.app.dojedVse());
        await page.waitForTimeout(60);
        // Test-only negative controls prove the maintained navigation gate catches
        // incomplete mobile stage access and a missing card in the shared List.
        if (process.env.PIPELINE_TEST_FAULT) await page.evaluate((fault, sel) => {
          if (fault === 'missing-stage') document.querySelector(sel + ' [data-crm-stage-filter="3"]')?.remove();
          else if (fault === 'missing-card') document.querySelector(sel + ' [data-crm-id]')?.remove();
          else if (['hidden-board', 'transparent-board', 'hidden-board-parent'].includes(fault)) {
            const style = document.createElement('style');
            const target = fault === 'hidden-board-parent' ? '.work-stage-body' : '.work-card-item';
            const property = fault === 'transparent-board' ? 'opacity:0' : 'visibility:hidden';
            style.textContent = sel + ' [data-p="crmKanban"] [data-p="faze-sloupec"][data-crm-faze="3"] ' + target + '{' + property + '!important}';
            document.head.appendChild(style);
          } else if (fault === 'stage-money') {
            document.addEventListener('click', event => {
              if (event.target.closest('[data-crm-stage-filter="3"]')) queueMicrotask(() => {
                document.querySelector(sel + ' [data-p="pipeline-metrika"] .work-fact strong').textContent = '0';
                document.querySelector(sel + ' [data-p="crmVazene"]').textContent = '0';
              });
            });
          } else throw new Error('Unknown Pipeline test fault');
        }, process.env.PIPELINE_TEST_FAULT, VSEL);
        if (navigationOnly) { await navigationContract(page, label, width); continue; }
        const measured = await page.evaluate(sel => {
          const view = document.querySelector(sel);
          const rect = el => el ? el.getBoundingClientRect().toJSON() : null;
          const board = view.querySelector('[data-p="crmKanban"]');
          const card = board.querySelector('[data-crm-id]');
          const item = card || board.querySelector('[data-p="prazdno"]');
          const dock = document.querySelector('[data-ui="app-tabbar"]');
          const columns = Etalon.crm.kanban().filter(s => s.faze < 6);
          const expected = columns.reduce((a, s) => ({ count: a.count + s.radky.length, weighted: a.weighted + s.vazene,
            unbilled: a.unbilled + s.radky.reduce((v, r) => v + r.zbyva, 0) }), { count: 0, weighted: 0, unbilled: 0 });
          const money = key => Number(view.querySelector('[data-p="' + key + '"]').textContent.replace(/[^0-9]/g, ''));
          const unbilled = Number(view.querySelector('[data-p="pipeline-metrika"] .work-fact strong').textContent.replace(/[^0-9]/g, ''));
          const actionEl = card && card.querySelector('[data-crm-stage]');
          const actionBox = actionEl && actionEl.closest('.MuiInputBase-root');
          return { stageOverflow: view.scrollWidth - view.clientWidth, board: rect(board), item: rect(item), action: rect(actionBox),
            dock: rect(dock), pageWidth: document.documentElement.scrollWidth, viewport: innerWidth,
            phases: Array.from(board.querySelectorAll('[data-p="faze-sloupec"]')).map(el => Number(el.dataset.crmFaze)).filter(f => f < 6),
            count: board.querySelectorAll('[data-crm-id]').length, expected,
            totals: { unbilled, weighted: money('crmVazene') },
            visibleForms: Array.from(view.querySelectorAll('button')).some(b => /New opportunity/.test(b.textContent || '')) ? ['draft'] : [],
            fieldFont: actionBox ? getComputedStyle(actionBox).fontSize : null };
        }, VSEL);
        results.push({ label, ...measured });
        check(measured.pageWidth <= width, label + ': no document overflow');
        check(measured.stageOverflow <= 1, label + ': no internal stage overflow');
        check(JSON.stringify(measured.phases) === '[0,1,2,3,4,5]', label + ': preserve all six phases');
        check(measured.count === measured.expected.count, label + ': preserve every active job');
        check(measured.totals.unbilled === measured.expected.unbilled && measured.totals.weighted === measured.expected.weighted, label + ': preserve financial populations');
        check(measured.visibleForms.includes('draft'), label + ': proposal creation remains available');
        check(measured.item && measured.item.y <= (width === 390 ? 420 : 640), label + ': first working item starts in the viewport');
        if (width === 1440) check(measured.board.y <= 320, label + ': desktop board starts by y320');
        if (width === 390) {
          check(!!measured.dock, label + ': measure the visible active dock');
          const safeBottom = measured.dock ? measured.dock.y : 844;
          check(measured.item && measured.item.bottom <= safeBottom, label + ': first complete item above dock');
          if (populated) check(measured.action && measured.action.bottom <= safeBottom && measured.action.height >= 44, label + ': first move action visible and at least 44px');
        }
        await page.screenshot({ path: path.join(out, label + '.png') });
        if (populated) {
          const move = page.locator(V('[data-crm-stage]')).first();
          await move.focus();
          check(await move.evaluate(el => document.activeElement === el), label + ': move control accepts keyboard focus');
          const lastStage = page.locator(V('[data-p="crmKanban"] [data-p="faze-sloupec"][data-crm-faze="5"]'));
          const stageChoice = page.locator(V('[data-crm-stage-filter="5"]'));
          if (await stageChoice.isVisible()) await stageChoice.click();
          await lastStage.scrollIntoViewIfNeeded();
          check(await lastStage.evaluate(el => {
            const r = el.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth;
          }), label + ': last phase remains reachable');
          for (const sibling of ['klienti', 'nabidky', 'sliby', 'seo']) {
            await page.evaluate(route => Etalon.app.jdi(route), sibling);
            await page.waitForTimeout(350);
            const smoke = await page.evaluate(() => ({ route: Etalon.app.aktualni,
              width: document.documentElement.scrollWidth, viewport: innerWidth }));
            check(smoke.route === sibling && smoke.width <= smoke.viewport, label + ': sibling smoke ' + sibling);
            await page.screenshot({ path: path.join(out, label + '-' + sibling + '.png') });
          }
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'geometry.json'), JSON.stringify({ mode: builtOnly ? 'built' : 'source-injected', hash, results, failures }, null, 2));
  console.log(JSON.stringify({ mode: builtOnly ? 'built' : 'source-injected', hash, cases: results.length, failures }, null, 2));
  assert.deepEqual(failures, [], 'Pipeline hierarchy regression checks');
})().catch(error => { console.error(error); process.exitCode = 1; });
