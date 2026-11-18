/* Shared UX regressions against current sources, without writing a build.
   Network stays blocked; only the two source modules replace their bundled copies.
   node preview/ux-states-test.js --built checks the unchanged built artifact instead. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [file, marker, api] of (process.argv.includes('--built') ? [] : [
  ['povel.js', 'var S_SOUVISLE =', 'window.Etalon.povel = {'],
  ['app.js', 'var SPINAC_MENU =', 'window.Etalon.app = {']
])) {
  const middle = html.indexOf(marker);
  const start = html.lastIndexOf('window.Etalon = window.Etalon || {};', middle);
  const apiStart = html.indexOf(api, middle);
  const end = html.indexOf('})();', apiStart);
  assert(middle >= 0 && start >= 0 && apiStart > middle && end > apiStart, 'Locate bundled ' + file);
  html = html.slice(0, start) + fs.readFileSync(path.join(__dirname, file), 'utf8') + html.slice(end + 5);
}
/* Legacy .view.on je v React sestaveni skryty (namereno 0 viditelnych .view
   i po jdi klienti a hledani); selektory nize proto cti viditelny React obsah. */
const APP = '[data-ui="app-content"]';
let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { if (browser) await browser.close(); });
async function open(t) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, [], 'No browser errors'));
  await bezSite(page);
  await page.route('http://papayai.test/', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('http://papayai.test/');
  await page.waitForFunction(() => window.Etalon?.app && !document.querySelector('.start:not(.pryc)'));
  await page.evaluate(() => document.getElementById('zamek')?.click());
  return page;
}

test('IME confirmation and candidate navigation do not execute palette commands', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.povel.otevri());
  const input = page.getByRole('combobox', { name: 'Command' });
  assert(await page.evaluate(() => Etalon.povel.jeVenku()), 'Palette is open');
  const selected = await input.getAttribute('aria-activedescendant');
  for (const key of ['ArrowDown', 'End', 'Enter']) {
    const untouched = await input.evaluate((el, key) => el.dispatchEvent(new KeyboardEvent('keydown', {
      key, isComposing: true, bubbles: true, cancelable: true
    })), key);
    assert.equal(untouched, true, key + ' belongs to the IME');
    assert(await page.evaluate(() => Etalon.povel.jeVenku()));
    assert.equal(await input.getAttribute('aria-activedescendant'), selected);
  }
  await input.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Enter', keyCode: 229, bubbles: true, cancelable: true
  })));
  assert(await page.evaluate(() => Etalon.povel.jeVenku()), 'Legacy IME confirmation keeps the palette open');
  await input.press('ArrowDown');
  assert.notEqual(await input.getAttribute('aria-activedescendant'), selected, 'Normal navigation still works');
  await input.fill('New job');
  await input.press('Enter');
  assert.equal(await page.evaluate(() => Etalon.povel.jeVenku()), false);
  assert.equal(await page.evaluate(() => Etalon.app.aktualni), 'nova');
});

test('Empty palette results have a persistent accessible status outside the listbox', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.povel.otevri());
  const input = page.getByRole('combobox', { name: 'Command' });
  const status = page.locator('.povel [role="status"]');
  assert.equal(await status.count(), 1, 'Live region exists before a result update');
  await status.evaluate(el => { window.paletteStatus = el; });
  await input.fill('zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz');
  assert.equal(await page.locator('.povel [role="option"]').count(), 0);
  assert.equal(await input.getAttribute('aria-activedescendant'), null);
  assert.equal(await status.textContent(), 'No matches');
  assert.equal(await status.evaluate(el => !!el.closest('[role="listbox"]')), false);
  assert.match(await status.ariaSnapshot(), /No matches/);
  await input.fill('New job');
  assert(await page.locator('.povel [role="option"]').count() > 0);
  assert.equal(await status.textContent(), '', 'Stale empty-state announcement is cleared');
  assert(await status.evaluate(el => el === window.paletteStatus), 'Live region is not recreated');
});

test('Shared dialog keeps its field name after typing and saves the entered value', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.app.dialog('Next step', 'Write a note', value => { window.savedNote = value; }));
  const field = page.getByRole('textbox', { name: 'Next step', exact: true });
  assert.equal(await field.count(), 1, 'Dialog field is named by its visible title');
  await field.fill('Next step');
  assert.equal(await field.count(), 1, 'Field name survives a nonempty value');
  await page.locator('.sheet [data-ok]').click();
  await page.waitForFunction(() => window.savedNote === 'Next step');
  assert.equal(await page.evaluate(() => window.savedNote), 'Next step');
});

test('First proposal flow creates a client, then saves a linked draft', async t => {
  const page = await openS(t);
  await page.evaluate(() => {
    Etalon.data.db.klienti.splice(0);
    Etalon.data.db.nabidky.splice(0);
    Etalon.app.jdi('nabidky');
  });
  const addClient = page.getByRole('button', { name: 'Add a client', exact: true });
  assert.equal(await addClient.count(), 1, 'Empty proposal state guides the user to client setup');
  await addClient.click();
  await page.locator(APP + ' [data-view="klienti"]').waitFor();
  await page.locator(APP + ' [data-people-add-client]').click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Test client');
  await page.getByRole('button', { name: 'Create client', exact: true }).click();
  await page.waitForFunction(() => Etalon.data.db.klienti.length === 1);
  await page.locator(APP + ' [data-people-client-id]').first().click();

  await page.evaluate(() => Etalon.app.jdi('nabidky'));
  await page.getByRole('button', { name: 'Log a proposal', exact: true }).click();
  await page.getByRole('combobox', { name: 'Client', exact: true }).selectOption({ label: 'Test client' });
  await page.getByRole('spinbutton', { name: 'Amount', exact: true }).fill('5000');
  await page.getByRole('button', { name: 'Create draft', exact: true }).click();
  await page.waitForFunction(() => Etalon.data.db.nabidky.length === 1);
  const saved = await page.evaluate(() => ({
    client: Etalon.data.db.klienti[0],
    proposal: Etalon.data.db.nabidky[0]
  }));
  assert.equal(saved.client.jmeno, 'Test client');
  assert.equal(saved.proposal.klient, saved.client.id, 'Draft is linked to the client chosen in the flow');
  assert.equal(saved.proposal.cena, 5000);
  assert.equal(saved.proposal.stav, 'rozepsaná');
});

test('Empty subscriptions state opens the existing create sheet', async t => {
  const page = await openS(t);
  await page.evaluate(() => {
    Etalon.data.db.predplatne.splice(0);
    Etalon.app.jdi('cashflow');
  });
  const empty = page.locator(APP + ' [data-view="cashflow"]');
  const add = empty.getByRole('button', { name: 'Add subscription', exact: true });
  assert.equal(await add.count(), 1, 'Empty subscriptions state carries its existing create action');
  await add.click();
  const field = page.getByRole('textbox', { name: 'Subscription name', exact: true });
  assert.equal(await field.count(), 1, 'Create action opens the subscription sheet');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('plocha')?.classList.contains('on'));
});

test('Empty orders state opens the existing create sheet', async t => {
  const page = await openS(t);
  await page.evaluate(() => {
    Etalon.data.db.objednavky.splice(0);
    Etalon.app.jdi('dokumenty');
  });
  const empty = page.locator(APP + ' [data-view="dokumenty"] [data-p="objednavky"]');
  const add = empty.getByRole('button', { name: 'New order', exact: true });
  assert.equal(await add.count(), 1, 'Empty orders state carries its existing create action');
  await add.click();
  const field = page.getByRole('textbox', { name: 'Supplier', exact: true });
  assert.equal(await field.count(), 1, 'Create action opens the order sheet');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('plocha')?.classList.contains('on'));
});

/* Apple, alerts: "If there’s a destructive action, include a Cancel button
   to give people a clear, safe way to avoid the action." and "Always use the
   title “Cancel” for a button that cancels an alert’s action."

   Both sentences are measurable, so they are measured on the dialog that
   actually destroys something, the Erase confirmation on Data. The footer
   row is what the rule is about: a confirmation is a promise, and a promise
   with four ways out is not read. The acknowledgement checkbox in the body
   is not a button of the footer and is not counted as one; it is the
   consent, not an exit. */
test('Destructive confirmation keeps one cancel and at most two footer actions', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.app.jdi('data'));
  await page.locator(APP + ' [data-akce="vycisti"]').click();
  await page.waitForSelector('[data-p="potvrzeni"] .MuiDialog-paper');
  const dialog = await page.evaluate(() => {
    const okno = document.querySelector('[data-p="potvrzeni"] .MuiDialog-paper');
    const pata = okno.querySelector('.MuiDialogActions-root');
    return {
      role: okno.getAttribute('role'),
      modal: okno.getAttribute('aria-modal'),
      popisky: pata ? [...pata.querySelectorAll('button')].map(b => b.textContent.trim()) : [],
      vsech: okno.querySelectorAll('button').length
    };
  });
  assert.equal(dialog.role, 'dialog', 'Confirmation announces itself as a dialog');
  assert.equal(dialog.modal, 'true', 'Confirmation is modal');
  assert.ok(dialog.popisky.length >= 2 && dialog.popisky.length <= 2,
    'Destructive confirmation offers exactly two footer actions: ' + JSON.stringify(dialog));
  assert.equal(dialog.popisky.filter(t => t === 'Cancel').length, 1,
    'Exactly one footer action is titled Cancel: ' + JSON.stringify(dialog));
});

/* Apple, sheets: the grabber is the affordance, so the sheet has to answer
   the gesture it advertises. A sheet that can only be dismissed by hunting
   for a button does not drag. Real TouchEvents are dispatched on the sheet
   content, the same passive document listeners the app registers, and the
   sheet has to be gone afterwards, not merely moved. */
test('Sheet is draggable and a downward drag dismisses it', async t => {
  const page = await open(t);
  // The grabber is the phone affordance; preview/app.css:2305 hides it on
  // the desk layout, so the sheet is measured at the width that shows it.
  await page.setViewportSize({ width: 402, height: 874 });
  await page.evaluate(() => Etalon.app.dialog('Next step', 'Write a note', () => {}));
  await page.waitForSelector('#plocha.on .uchyt');
  const uchyt = await page.evaluate(() => {
    const u = document.querySelector('#plocha.on .uchyt');
    const r = u.getBoundingClientRect();
    return { viditelny: r.width > 0 && r.height > 0, vyska: Math.round(r.height * 10) / 10 };
  });
  assert.ok(uchyt.viditelny, 'Sheet advertises the drag with a visible grabber: ' + JSON.stringify(uchyt));
  await page.evaluate(() => {
    const plachta = document.getElementById('plocha');
    const cil = plachta.querySelector('.stage') || plachta;
    const r = plachta.getBoundingClientRect();
    const y0 = r.top + 12;
    const udalost = (typ, y) => {
      const t = new Touch({ identifier: 1, target: cil, clientX: r.left + 20, clientY: y });
      return new TouchEvent(typ, {
        touches: typ === 'touchend' ? [] : [t],
        targetTouches: typ === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true
      });
    };
    cil.dispatchEvent(udalost('touchstart', y0));
    cil.dispatchEvent(udalost('touchmove', y0 + 60));
    cil.dispatchEvent(udalost('touchmove', y0 + 140));
    cil.dispatchEvent(udalost('touchend', y0 + 140));
  });
  await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'),
    null, { timeout: 5000 });
  const poTahu = await page.evaluate(() => {
    const plachta = document.getElementById('plocha');
    return {
      on: plachta.classList.contains('on'),
      inert: plachta.inert === true,
      zavitrany: [...document.querySelectorAll('.view')].some(v => v.inert === true)
    };
  });
  assert.equal(poTahu.on, false, 'A dragged sheet is dismissed, not left half open');
  assert.equal(poTahu.zavitrany, false, 'A dismissed sheet hands the view back to the keyboard');
});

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

async function openS(t, opts = {}) {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    reducedMotion: opts.reducedMotion ? 'reduce' : 'no-preference'
  });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, [], 'No browser errors'));
  await bezSite(page);
  await page.route('http://papayai.test/', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.addInitScript(key => {
    localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', uvidel: true }));
  }, KLIC);
  const vyrobData = vyrizniVyrobData();
  assert.ok(vyrobData, 'vyrobData() se ze zdroje projdi.js nedala vyříznout');
  await page.addInitScript(vyrobData, { klic: KLIC, verze: VERZE });
  await page.goto('http://papayai.test/');
  await page.waitForFunction(() => window.Etalon?.app && !document.querySelector('.start:not(.pryc)'));
  await page.evaluate(() => document.getElementById('zamek')?.click());
  return page;
}

async function plochaOtevrena(page, jmeno, id) {
  await page.evaluate(({ jmeno, id }) => {
    if (id) Etalon.app.jdi(jmeno, id);
    else Etalon.app.jdi(jmeno);
  }, { jmeno, id });
  await page.waitForSelector('#plocha.on');
  await page.waitForFunction(() => {
    const stage = document.getElementById('plocha').querySelector('.stage');
    return stage && stage.getBoundingClientRect().height > 200;
  });
}

test('Runway sheet opens with content, takes focus, dismisses with Escape, returns it', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  await page.evaluate(() => document.querySelector('.view.on button')?.focus());
  const odkud = await page.evaluate(() => document.activeElement);
  await plochaOtevrena(page, 'scenarios');
  const stav = await page.evaluate(() => {
    const stage = document.getElementById('plocha').querySelector('.stage');
    return {
      vyska: Math.round(stage.getBoundingClientRect().height),
      nadpis: document.getElementById('plocha-nadpis')?.textContent || '',
      fokusUvnitr: !!document.activeElement?.closest('#plocha'),
      pretek: document.documentElement.scrollWidth
    };
  });
  assert.ok(stav.vyska > 200, 'scenarios: sheet has visible content, stage ' + stav.vyska + 'px');
  assert.ok(stav.nadpis.length > 0, 'scenarios: sheet carries its title');
  assert.ok(stav.fokusUvnitr, 'scenarios: keyboard focus lands inside the sheet');
  assert.ok(stav.pretek <= 402, 'scenarios: no viewport-wide horizontal scroll');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'));
  const zavrena = await page.evaluate(() => ({
    inert: document.getElementById('plocha').inert === true,
    zpet: document.activeElement
  }));
  assert.equal(zavrena.inert, true, 'scenarios: closed sheet is inert');
  assert.equal(zavrena.zpet, odkud, 'scenarios: focus returns to the element focused before the sheet opened');
});


test('Faktura surface opens from a job and returns focus to its Cash host', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  const id = await page.evaluate(() => Etalon.data.db.zakazky[0].id);
  await page.evaluate(id => Etalon.app.jdi('zakazka', id), id);
  /* Legacy .view.on je v React sestaveni skryty; spoustec ctime z viditelneho
     React detailu zakazky (JobDetail.jsx:520, data-akce=fakturovat). */
  const trigger = page.locator(APP + ' [data-view="zakazka"] [data-akce="fakturovat"]');
  assert.equal(await trigger.count(), 1, 'Job detail exposes its invoice action');
  await page.evaluate(() => {
    window.lastFocusOutsideInvoice = null;
    document.addEventListener('focusin', event => {
      if (!event.target.closest('#plocha')) window.lastFocusOutsideInvoice = event.target;
    }, true);
  });
  for (let i = 0; i < 40; i++) {
    if (await trigger.evaluate(el => el === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  assert.equal(await trigger.evaluate(el => el === document.activeElement), true,
    'Keyboard can reach the invoice action');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#plocha.on');
  await page.waitForFunction(() => document.querySelector('#plocha.on .stage')?.getBoundingClientRect().height > 200);
  const stav = await page.evaluate(() => {
    const hlavni = document.getElementById('plocha').querySelector('[data-akce="hlavni"]');
    return {
      view: Etalon.app.aktualni,
      nadpis: document.getElementById('plocha-nadpis')?.textContent || '',
      hlavni: !!hlavni && hlavni.getBoundingClientRect().height > 0,
      fokusUvnitr: !!document.activeElement?.closest('#plocha'),
      vratnyFokusInCash: !!window.lastFocusOutsideInvoice?.closest('[data-ui="app-content"] [data-view="kasa"]')
    };
  });
  assert.equal(stav.view, 'kasa', 'Invoice remains hosted by Cash');
  assert.match(stav.nadpis, /Invoice/, 'faktura sheet carries its title');
  assert.ok(stav.hlavni, 'faktura sheet shows its main action');
  assert.ok(stav.fokusUvnitr, 'faktura: keyboard focus lands inside the sheet');
  assert.equal(stav.vratnyFokusInCash, true,
    'Invoice sheet records a focus target in its Cash host');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'));
  const returned = await page.evaluate(() => document.activeElement === window.lastFocusOutsideInvoice);
  assert.equal(returned, true, 'Invoice dismissal returns focus to its Cash host target');
});

test('Invoice draft moves through loading, issued, and empty states', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  const id = await page.evaluate(() => {
    const D = Etalon.data;
    const candidate = D.db.zakazky.find(z => D.kFakturaci(z) > 0);
    if (!candidate) return null;
    D.db.zakazky = [candidate];
    D.db.platby = [];
    return candidate.id;
  });
  assert.ok(id, 'Structural fixture supplies one billable job');
  await plochaOtevrena(page, 'faktura', id);
  const stubbed = await page.evaluate(() => {
    const sklad = Etalon.sklad;
    if (!sklad || typeof sklad.cisloFaktury !== 'function') return false;
    sklad.cisloFaktury = hotovo => { window.fakturaHotovo = hotovo; };
    return true;
  });
  assert.equal(stubbed, true, 'Invoice number service can be held in the structural fixture');
  await page.locator('#plocha.on [data-akce="hlavni"]').click();
  await page.waitForFunction(() => {
    const kostra = document.querySelector('#plocha.on [data-p="ceka"]');
    return kostra && !kostra.hidden && typeof window.fakturaHotovo === 'function';
  });
  const loading = await page.evaluate(() => ({
    kostra: !document.querySelector('#plocha.on [data-p="ceka"]').hidden,
    telo: !document.querySelector('#plocha.on [data-p="telo"]').hidden,
    veta: !document.querySelector('#plocha.on [data-p="cekamMysli"]').hidden,
    live: document.querySelector('#plocha.on [data-p="cekamMysli"]').getAttribute('aria-live')
  }));
  assert.equal(loading.kostra, true, 'Loading state exposes the invoice skeleton');
  assert.equal(loading.telo, false, 'Loading hides the draft until its number arrives');
  assert.equal(loading.veta, true, 'Loading keeps its status message visible');
  assert.equal(loading.live, 'polite', 'Loading status is announced politely');
  await page.evaluate(() => window.fakturaHotovo('2026-999', ''));
  await page.waitForFunction(() => {
    const status = document.querySelector('#plocha.on [data-p="stav"]');
    return status && !status.hidden && status.textContent === 'Waiting';
  });
  const issued = await page.evaluate(() => ({
    action: document.querySelector('#plocha.on [data-akce="hlavni"]')?.textContent.trim(),
    skeleton: document.querySelector('#plocha.on [data-p="ceka"]').hidden
  }));
  assert.match(issued.action, /Mark paid/, 'Issued state offers the payment action');
  assert.equal(issued.skeleton, true, 'Issued state removes its loading skeleton');
  await page.locator('#plocha.on [data-akce="hlavni"]').click();
  await page.waitForFunction(() => {
    const empty = document.querySelector('#plocha.on [data-p="prazdno"]');
    return empty && !empty.hidden;
  });
  const empty = await page.evaluate(() => ({
    text: document.querySelector('#plocha.on [data-p="prazdno"]').textContent,
    teloHidden: document.querySelector('#plocha.on [data-p="telo"]').hidden
  }));
  assert.match(empty.text, /Nothing to invoice/, 'Paid invoice returns to the empty state');
  assert.equal(empty.teloHidden, true, 'Empty state hides the invoice body');
});

test('Invoice share actions open, dismiss with Escape, and meet 44px targets', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  const id = await page.evaluate(() => Etalon.data.db.zakazky[0].id);
  await plochaOtevrena(page, 'faktura', id);
  const share = page.locator('#plocha.on [data-sdileni]').first();
  assert.equal(await share.getAttribute('aria-expanded'), 'false');
  await share.locator('.q-sdileni-hlavni').evaluate(el => el.click());
  await page.waitForFunction(() => document.querySelector('#plocha.on [data-sdileni]')
    ?.getAttribute('aria-expanded') === 'true');
  const state = await page.evaluate(() => {
    const share = document.querySelector('#plocha.on [data-sdileni]');
    const row = share.querySelector('.q-sdileni-rada');
    const stage = document.querySelector('#plocha.on .stage');
    const box = row.getBoundingClientRect(), boundary = stage.getBoundingClientRect();
    return {
      buttons: [...row.querySelectorAll('button')].map(button => {
        const rect = button.getBoundingClientRect();
        return { width: rect.width, height: rect.height, tabIndex: button.tabIndex };
      }),
      row: { left: box.left, right: box.right },
      stage: { left: boundary.left, right: boundary.right },
      overflow: document.documentElement.scrollWidth - innerWidth
    };
  });
  assert.equal(state.buttons.length, 3, 'Invoice exposes Copy, PDF, and e-mail actions');
  assert.ok(state.buttons.every(button => button.width >= 43.5 && button.height >= 43.5),
    'Each share action has a 44x44px target within subpixel tolerance: ' + JSON.stringify(state.buttons));
  assert.equal(state.buttons.filter(button => button.tabIndex === 0).length, 1,
    'Open share row has one keyboard entry point');
  assert.ok(state.row.left >= state.stage.left - 1 && state.row.right <= state.stage.right + 1,
    'Share row stays inside the surface: ' + JSON.stringify(state));
  assert.ok(state.overflow <= 0, 'Opening share actions does not add horizontal page overflow');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('#plocha.on [data-sdileni]')
    ?.getAttribute('aria-expanded') === 'false');
  assert.equal(await page.locator('#plocha.on').count(), 1,
    'Escape closes the share row without dismissing the invoice surface');
  assert.equal(await share.locator('.q-sdileni-hlavni').evaluate(el => el === document.activeElement), true,
    'Focus returns to Share after the row closes');
});

test('Collapsed invoice stack reads one card and reveals all cards when expanded', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => Etalon.app.jdi('kasa'));
  /* data-stoh v React Cash.jsx zatim neexistuje (grep: 0 v preview/ui/workspaces).
     Selector se proto private na viditelny React kasa workspace; chybejici
     struktura je skutecna regrese, ne stale selector, a neni zde simulovana. */
  const stoh = page.locator(APP + ' [data-stoh]');
  await stoh.waitFor({ state: 'visible' });
  assert.equal(await stoh.getAttribute('aria-expanded'), 'false');
  const opacity = async () => stoh.locator('.q-stoh-karta > :is(.q-stoh-udaje, .q-stoh-titulek, .q-stoh-pod)')
    .evaluateAll(nodes => nodes.map(node => getComputedStyle(node).opacity));
  const collapsed = await opacity();
  assert.equal(collapsed.length, 12, 'Four invoice cards each retain their three text groups');
  assert.deepEqual(collapsed.slice(0, 3), ['1', '1', '1'], 'Front invoice stays fully readable');
  assert.deepEqual(collapsed.slice(3), Array(9).fill('0'), 'Covered invoice text does not overlap');
  await stoh.click();
  await stoh.waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('[data-ui="app-content"] [data-stoh]')
    ?.getAttribute('aria-expanded') === 'true');
  await page.waitForFunction(() => [...document.querySelectorAll(
    '[data-ui="app-content"] [data-stoh] .q-stoh-karta > :is(.q-stoh-udaje, .q-stoh-titulek, .q-stoh-pod)'
  )].every(node => getComputedStyle(node).opacity === '1'));
  assert.deepEqual(await opacity(), Array(12).fill('1'), 'Expanded stack reveals all invoice details');
});

test('Reduced motion: sheet opens without running animations', async t => {
  const page = await openS(t, { reducedMotion: true });
  await page.setViewportSize({ width: 402, height: 874 });
  assert.ok(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),
    'context reports reduced motion');
  await plochaOtevrena(page, 'scenarios');
  await page.waitForTimeout(100);
  const behy = await page.evaluate(() =>
    document.getElementById('plocha').getAnimations({ subtree: true })
      .filter(a => a.playState === 'running').length);
  assert.equal(behy, 0, 'no animations run on the sheet under reduced motion');
});

test('Forced colors: sheet focus keeps a visible outline', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  await page.emulateMedia({ forcedColors: 'active' });
  await plochaOtevrena(page, 'scenarios');
  const obrys = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return { styl: s.outlineStyle, sirka: parseFloat(s.outlineWidth) };
  });
  assert.ok(obrys.styl !== 'none' && obrys.sirka >= 1,
    'forced colors keep a visible focus outline: ' + JSON.stringify(obrys));
});

test('Sheet controls keep 44px touch targets', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  for (const jmeno of ['scenarios', 'faktura']) {
    const id = jmeno === 'faktura' ? await page.evaluate(() => Etalon.data.db.zakazky[0].id) : null;
    await plochaOtevrena(page, jmeno, id);
    const cile = await page.evaluate(() => {
      const p = document.getElementById('plocha');
      return [...p.querySelectorAll('button')]
        .filter(b => b.getBoundingClientRect().height > 0)
        .map(b => {
          const r = b.getBoundingClientRect();
          const pseudoTargets = ['::before', '::after'].map(pseudo => getComputedStyle(b, pseudo))
            .filter(hit => hit.position === 'absolute' && hit.display !== 'none' &&
              hit.visibility !== 'hidden' && hit.pointerEvents !== 'none' && hit.content !== 'none');
          return {
            width: Math.round(Math.max(r.width, ...pseudoTargets.map(hit => parseFloat(hit.width) || 0))),
            height: Math.round(Math.max(r.height, ...pseudoTargets.map(hit => parseFloat(hit.height) || 0))),
            label: b.getAttribute('aria-label') || b.textContent.trim()
          };
        });
    });
    assert.ok(cile.length > 0, jmeno + ': sheet has visible buttons');
    assert.ok(cile.every(h => h.width >= 44 && h.height >= 44),
      jmeno + ': every sheet button has a 44x44px hit target: ' + JSON.stringify(cile));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'));
  }
});

test('Search keeps live results primary and clears from the field', async t => {
  const page = await open(t);
  await page.setViewportSize({ width: 402, height: 874 });
  await page.evaluate(() => Etalon.app.jdi('hledani'));
  /* Vse v tomto testu cte viditelny React workspace. Legacy .view.on je v
     React sestaveni skryty, takze puvodni .view.on/.q-pole/.celo-tok selektory
     nemerily nic. React hooky: Search.jsx:355,403-441,455,494,526. */
  const view = page.locator(APP + ' [data-view="hledani"]');
  await view.waitFor();
  const field = view.locator('[data-pole="dotaz"]');
  const clear = view.locator('[data-akce="dotazVypni"]');

  assert.equal(await view.locator('.povel, [data-povel]').count(), 0,
    'Search does not repeat the global command palette as a second primary action');
  /* React Search nema vubec .q-naseptavac-pata ani .console-aside > .deska-bok;
     oba puvodni selektory proto na telefonu nic nenalezou a tvrzeni o absenci
     platí. Stolni protějšek .q-naseptavac-pata nize nema v Reactu ekvivalent
     a je nahlasen jako skutecna chybejici vlastnost, ne zde simulovan. */
  assert.equal(await view.locator('.q-naseptavac-pata').isVisible(), false,
    'Keyboard hints do not displace results on a phone');
  assert.equal(await view.locator('.console-aside > .deska-bok:visible').count(), 0,
    'Supporting search details do not push the primary results below phone navigation');
  assert.equal(await clear.count(), 1, 'Search field has one named clear control');
  assert.equal(await clear.getAttribute('aria-label'), 'Clear search');
  assert.equal(await clear.isVisible(), false, 'Empty search does not show a clear control');

  await field.fill('papayai-no-match-7f4e2');
  await page.waitForFunction(() => !!document.querySelector(
    '[data-ui="app-content"] [data-view="hledani"] [data-p="hledaniPrazdno"]'
  ));
  assert.equal(await clear.isVisible(), true, 'Typing reveals the clear control');
  /* GEOMETRIE SE MĚŘÍ NA USTÁLENÉMU SNÍMKU, NE UPROSTŘED PŘECHODU.
     Přechod obrazovky dojede až po vykreslení výsledků a jeden snímek
     běžícího přechodu dal tlačítku Smaz 43,9999847 px místo 44, tedy
     1,5e-5 pod laťkou. Laťka 44 zůstává stejná; čeká se jen na to, až
     dva po sobě jdoucí snímky souhlasí. Změřeno 9. října 2026 na
     sestaveném index.html ve dvou šířkách: ve stabilním stavu je tlačítko
     přesně 44 na 1440 i 1280. */
  await page.waitForFunction(() => {
    const b = document.querySelector('[data-ui="app-content"] [data-view="hledani"] [data-akce="dotazVypni"]');
    if (!b) return false;
    const h = b.getBoundingClientRect().height;
    if (window.__rozmerStabilni === h) return true;
    window.__rozmerStabilni = h;
    return false;
  }, null, { timeout: 3000, polling: 'raf' });
  const fit = await page.evaluate(() => {
    const input = document.querySelector('[data-ui="app-content"] [data-view="hledani"] [data-pole="dotaz"]');
    /* React ma ikonu i tlacitko jako sourozence TextFieldu uvnitr
       [role=search] (Search.jsx:399-442), ne v input.parentElement. */
    const radek = input.closest('[role="search"]');
    const icon = radek.querySelector('.s1-search-mark').getBoundingClientRect();
    const button = radek.querySelector('[data-akce="dotazVypni"]');
    const inputRect = input.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const style = getComputedStyle(input);
    // Match the project's integer CSS-pixel target check. Chromium can report
    // 43.9999847 for this 44px box after translateY(-50%) floating-point math.
    return {
      textStart: inputRect.left + parseFloat(style.paddingLeft),
      iconRight: icon.right,
      textEnd: inputRect.right - parseFloat(style.paddingRight),
      clearLeft: buttonRect.left,
      clearWidth: Math.round(buttonRect.width),
      clearHeight: Math.round(buttonRect.height),
      clearWidthRaw: buttonRect.width,
      clearHeightRaw: buttonRect.height
    };
  });
  assert.ok(fit.textStart >= fit.iconRight + 8,
    'Search text clears the magnifier: ' + JSON.stringify(fit));
  assert.ok(fit.textEnd <= fit.clearLeft - 8,
    'Search text clears the trailing button: ' + JSON.stringify(fit));
  assert.ok(fit.clearWidth >= 44 && fit.clearHeight >= 44,
    'Clear control meets the 44px touch target: ' + JSON.stringify(fit));

  await clear.click();
  assert.equal(await field.inputValue(), '', 'Clear removes the query');
  assert.equal(await clear.isVisible(), false, 'Clear control hides after use');
  assert.equal(await field.evaluate(el => el === document.activeElement), true,
    'Focus returns to the search field after clearing');
  await page.setViewportSize({ width: 1440, height: 900 });
  /* .q-naseptavac-pata (stolni klavesove napovedy) v React Searchu neexistuje;
     ponechavam puvodni tvrzeni a nahlasuji chybejici vlastnost, ne abych ji
     zde nahradil cizim prvkem ci oslabil. Podpurne detaily jsou v Reactu
     .s1-rail (Search.jsx:526-559, today.css:107-110). */
  assert.equal(await view.locator('.q-naseptavac-pata').isVisible(), true,
    'Keyboard hints remain available on a desktop');
  assert.ok(await view.locator('.s1-rail:visible').count() > 0,
    'Supporting search details remain available on a desktop');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
    'Search stays within the desktop viewport');
});

test('Command shortcut focuses search and returns focus on Escape', async t => {
  const page = await open(t);
  const trigger = page.locator('[data-ui="app-search"]').first();
  assert.equal(await trigger.count(), 1, 'Current view offers a keyboard focus target');
  await trigger.focus();
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox', { name: 'Command' });
  await input.waitFor({ state: 'visible' });
  assert.equal(await input.evaluate(el => document.activeElement === el), true,
    'Keyboard entry sends focus into command search');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !Etalon.povel.jeVenku());
  assert.equal(await trigger.evaluate(el => document.activeElement === el), true,
    'Escape returns focus to the control that opened search');
});
test('Text fields show their focus ring after real Tab navigation in both skins', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 402, height: 874 });
  const fields = [
    ['uvod', 'input.q-pole-vstup'],
    ['zakazka', 'textarea.q-pole-vstup'],
    ['nova', 'input.q-pole-vstup'],
    ['hledani', 'input.q-pole-vstup']
  ];
  for (const [view, selector] of fields) {
    const id = view === 'zakazka'
      ? await page.evaluate(() => Etalon.data.db.zakazky[0]?.id) : null;
    await page.evaluate(({ view, id }) => Etalon.app.jdi(view, id), { view, id });
    await page.waitForFunction(view => document.querySelector('.view.on')?.dataset.view === view, view);
    await page.evaluate(() => Etalon.app.dojedVse());
    const field = page.locator('.view.on ' + selector).first();
    assert.equal(await field.count(), 1, view + ': text field exists');
    assert.equal(await field.isVisible(), true, view + ': text field is visible');
    await field.scrollIntoViewIfNeeded();
    for (const skin of ['skin-den', 'skin-noc']) {
      await page.evaluate(skin => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add(skin);
        document.activeElement?.blur();
      }, skin);
      let reached = false;
      for (let step = 0; step < 100; step++) {
        await page.keyboard.press('Tab');
        reached = await field.evaluate(el => document.activeElement === el);
        if (reached) break;
      }
      assert.equal(reached, true, skin + ' ' + view + ': Tab reaches the text field');
      const ring = await field.evaluate(el => ({
        focusVisible: el.matches(':focus-visible'),
        shadow: getComputedStyle(el).boxShadow
      }));
      assert.equal(ring.focusVisible, true, skin + ' ' + view + ': keyboard focus is visible to CSS');
      assert.ok(ring.shadow !== 'none' && /\b3px\b/.test(ring.shadow),
        skin + ' ' + view + ': 3px focus ring is visible, got ' + ring.shadow);
      await field.evaluate(el => el.blur());
    }
  }
});

test('Command search keeps visible keyboard focus in both skins', async t => {
  const page = await open(t);
  const trigger = page.locator('[data-ui="app-search"]').first();
  await trigger.focus();
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox', { name: 'Command' });
  await input.waitFor({ state: 'visible' });
  for (const skin of ['skin-den', 'skin-noc']) {
    await page.evaluate(skin => {
      document.body.classList.remove('skin-den', 'skin-noc');
      document.body.classList.add(skin);
    }, skin);
    const obrys = await input.evaluate(el => {
      const style = getComputedStyle(el);
      return {
        active: document.activeElement === el,
        focusVisible: el.matches(':focus-visible'),
        outline: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
        color: style.outlineColor,
        offset: style.outlineOffset,
        shadow: style.boxShadow,
        token: getComputedStyle(document.body).getPropertyValue('--neu-focus'),
        body: document.body.className
      };
    });
    assert.equal(obrys.active, true, skin + ': command search owns keyboard focus');
    assert.equal(obrys.focusVisible, true, skin + ': keyboard focus matches :focus-visible');
    const outlineVisible = obrys.outline !== 'none' && obrys.width >= 1;
    assert.ok(outlineVisible || obrys.shadow !== 'none',
      skin + ': keyboard focus has a visible ring ' + JSON.stringify(obrys));
  }
});
test('Account menu dismisses with Escape and outside pointer, returning focus', async t => {
  const page = await openS(t);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => Etalon.app.jdi('prehled'));
  /* React port uctu z legacy docku: AppShell.jsx:518-582. Spoustec je jeden
     v topbaru, ma aria-controls i aria-expanded; legacy .q-ucet-spoust zustava
     ve skrytem docku. */
  const trigger = page.locator('[data-ui="app-account-trigger"]');
  assert.equal(await trigger.count(), 1, 'Active view has one visible account-menu trigger');
  const menuId = await trigger.getAttribute('aria-controls');
  assert.ok(menuId, 'Active account trigger references its menu');
  const menu = page.locator('#' + menuId);
  await trigger.focus();

  for (const reason of ['escape', 'outside']) {
    await trigger.click();
    await menu.waitFor({ state: 'visible' });
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true', reason + ': menu is open');
    if (reason === 'escape') {
      await page.keyboard.press('Escape');
    } else {
      /* Klik mimo nabidku nesmi zmenit trasu, aby fokus zustal na spousteci;
         proto cilime na trvaly titulek v topbaru, ne na nahodny ovladac v view. */
      const box = await page.locator('[data-ui="app-title"]').boundingBox();
      assert.ok(box, 'Active stage provides an outside pointer target');
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.waitForFunction(() => {
      const button = document.querySelector('[data-ui="app-account-trigger"]');
      const panel = document.querySelector('[data-ui="app-account-menu"]');
      return panel?.hidden === true && button?.getAttribute('aria-expanded') === 'false';
    }, null, { timeout: 5000 });
    assert.equal(await trigger.evaluate(el => document.activeElement === el), true,
      reason + ': focus returns to the account trigger');
  }
});
test('Shared dialog Cancel discards the value and returns focus', async t => {
  const page = await open(t);
  const trigger = page.locator('[data-ui="app-search"]').first();
  assert.equal(await trigger.count(), 1, 'Current view offers a focus target');
  await trigger.focus();
  await page.evaluate(() => {
    window.savedNote = null;
    Etalon.app.dialog('Next step', 'Write a note', value => { window.savedNote = value; });
  });
  const field = page.getByRole('textbox', { name: 'Next step', exact: true });
  await field.fill('Discard this note');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'));
  assert.equal(await page.evaluate(() => window.savedNote), null,
    'Cancel closes the sheet without committing the draft');
  assert.equal(await trigger.evaluate(el => document.activeElement === el), true,
    'Cancel returns keyboard focus to the control that opened the sheet');
});
test('Invalid amount feedback is associated with its field', async t => {
  const page = await openS(t);
  await page.evaluate(() => Etalon.app.jdi('kasa'));
  await page.getByRole('button', { name: 'Add expense', exact: true }).click();
  /* Castka je v Reactu v UiSheet (Cash.jsx:676-693), ne v legacy #plocha.on.
     Jeden data-pole=castka je v celem Reactu prave v tomto plachte. */
  const field = page.locator('[data-ui="ui-sheet"]:visible [data-pole="castka"]');
  await field.waitFor();
  await field.evaluate(el => {
    const hint = document.createElement('span');
    hint.id = 'test-amount-hint';
    hint.textContent = 'Optional amount hint';
    el.setAttribute('aria-describedby', hint.id);
    el.after(hint);
  });
  await field.fill('12x');
  assert.equal(await field.getAttribute('aria-invalid'), 'true');
  const described = (await field.getAttribute('aria-describedby') || '').split(/\s+/);
  assert.ok(described.length > 1, 'The input keeps its existing hint and adds an error description');
  const linkedText = await page.evaluate(ids => ids.map(id => document.getElementById(id)?.textContent || ''), described);
  assert.ok(linkedText.includes('Optional amount hint'));
  assert.ok(linkedText.some(text => text.includes('An amount takes digits')),
    'The error message is connected to the invalid amount field');
  await field.fill('12.3');
  assert.equal(await field.getAttribute('aria-invalid'), null);
  assert.equal(await field.getAttribute('aria-describedby'), 'test-amount-hint',
    'Correcting the value removes only the error description');
});

/* Apple, alerts: "If there’s a destructive action, include a Cancel button
   to give people a clear, safe way to avoid the action." and "Always use the
   title “Cancel” for a button that cancels an alert’s action."

   Both sentences are measurable, so they are measured on the dialog that
   actually destroys something, the Erase confirmation on Data. The footer
   row is what the rule is about: a confirmation is a promise, and a promise
   with four ways out is not read. The acknowledgement checkbox in the body
   is not a button of the footer and is not counted as one; it is the
   consent, not an exit. */
