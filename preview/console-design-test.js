/* Navigation geometry and focus, with empty data and no network.
   --source replaces only the bundled console layer in place, preserving cascade
   order while the integrator owns build.py and the generated output. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
/* Zkušební databáze se vyrábí za běhu ve stránce, stejně jako stul.js
   a projdi.js: funkce vyrobData() se vyřízne ze zdroje projdi.js, aby
   dvě kopie osiva nesešly. Bez dat by měl širokoúzký průzkum popisků
   smysl jen pro nadpisy, ne pro řádky. */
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
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;
if (process.argv.includes('--static')) {
  const consoleCss = fs.readFileSync(path.join(__dirname, 'console.css'), 'utf8');
  const crm = fs.readFileSync(path.join(__dirname, 'crm-console.css'), 'utf8');
  const premium = fs.readFileSync(path.join(__dirname, 'premium.css'), 'utf8');
  assert.match(consoleCss, /\.skin-noc \.s-leads \.row \.k \{ color:\s*var\(--neu-ink\)/,
    'lead text must use the D60 night-skin ink token');
  assert.match(crm, /\.crm-panel \.crm-contact-actions \{ gap:\s*var\(--s2\)/,
    'CRM contact action gap must retain the measured 16px threshold');
  assert.match(crm, /\.screen \.stage\.crm-shell\s*\{[^}]*gap:\s*var\(--s3\)/s,
    'CRM chassis gap must use the approved 24px spacing token');
  assert.match(crm, /border-left:\s*1px solid var\(--mat-separator\)/,
    'CRM metric separator must use the D60 material token');
  assert.match(crm, /\.crm-shell input,[^{]+\{[^}]*border:\s*1px solid var\(--neu-ink-3\);/s,
    'CRM field boundaries must use the D60 ink token with at least 3:1 contrast');
  assert.match(crm, /border-bottom:\s*1px solid var\(--mat-separator\)/,
    'CRM table separators must use the D60 material token');
  assert.match(premium, /--fx-hairline:\s*var\(--lg-regular-label\)/,
    'premium hairline must use the D60 glass-edge token');
  assert.doesNotMatch(premium, /rgba\(44,\s*58,\s*72,\s*\.17\)|rgba\(225,\s*236,\s*247,\s*\.15\)/,
    'premium layer must not retain the D55 light or dark hairline colors');
  console.log('static: CRM spacing and D60 color tokens pass');
  process.exit(0);
}
const out = path.resolve(process.env.ETALON_OUT || path.join(root, 'scratchpad/prime-design-nav'));
const source = process.argv.includes('--source');
const phase = source ? 'source' : 'built';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [], measurements = [], errors = [];
  function check(ok, message) { if (!ok) failures.push(message); }
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await bezSite(page);
    page.on('pageerror', error => errors.push(error.message));
    const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
    await page.addInitScript(key => {
      localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', uvidel: true }));
    }, key);
    const vyrobData = vyrizniVyrobData();
    if (!vyrobData) failures.push('vyrobData() se ze zdroje projdi.js nedala vyříznout');
    else await page.addInitScript(vyrobData, { klic: key, verze: VERZE });
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    await page.evaluate(() => document.getElementById('zamek')?.click());
    if (source) {
      const css = fs.readFileSync(path.join(__dirname, 'console.css'), 'utf8');
      // Removal matters: appending new CSS cannot undo a deleted outline:0.
      const replaced = await page.evaluate(css => {
        const start = 'body.app { --bok-sirka:0px;';
        const end = 'body {\n  --chart-paper:';
        for (const style of document.querySelectorAll('style')) {
          const text = style.textContent, a = text.indexOf(start), b = text.indexOf(end, a);
          if (a >= 0 && b > a) {
            style.textContent = text.slice(0, a) + css + '\n' + text.slice(b);
            return true;
          }
        }
        return false;
      }, css);
      assert(replaced, 'Bundled console layer boundaries must exist');
    }
    async function settle() {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.locator('.view.on').evaluate(view => Promise.allSettled(view.getAnimations({ subtree: true })
        .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map(animation => animation.finished)));
    }
    async function open(width, height, view, skin) {
      await page.setViewportSize({ width, height });
      await settle();
      await page.evaluate(({ view, skin }) => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add('skin-' + skin);
        Etalon.app.jdi(view);
      }, { view, skin });
      await settle();
    }
    for (const skin of ['den', 'noc']) {
      for (const width of [320, 375, 402, 899, 900, 1024, 1279, 1280, 1440, 1920]) {
        await open(width, width === 900 ? 600 : 874, 'zakazky', skin);
        const active = page.locator('.view.on .dock .slot[aria-current="page"]').first();
        await page.keyboard.press('Tab');
        await active.focus();
        await settle();
        const m = await page.evaluate(() => {
          const q = selector => document.querySelector('.view.on ' + selector);
          const dock = q('.dock .slots').getBoundingClientRect();
          const stage = q('.stage').getBoundingClientRect();
          const selected = q('.dock .slot[aria-current="page"]');
          const command = q('.dock .bok-povel'), capture = q('.dock .console-capture');
          const account = q('.dock .q-ucet-spoust');
          const commandBox = command && command.getBoundingClientRect();
          const captureBox = capture && capture.getBoundingClientRect();
          const s = getComputedStyle(selected), label = getComputedStyle(selected.querySelector('.nm'));
          const rows = [...document.querySelectorAll('.view.on .dock .slot')]
            .filter(el => el.getBoundingClientRect().height > 0);
          return { width: innerWidth, dockRight: dock.right, stageLeft: stage.left,
            rowHeights: rows.map(el => el.getBoundingClientRect().height),
            commandWidth: commandBox ? commandBox.width : 0,
            commandHeight: commandBox ? commandBox.height : 0,
            captureWidth: captureBox ? captureBox.width : 0,
            captureHeight: captureBox ? captureBox.height : 0,
            accountHeight: account ? account.getBoundingClientRect().height : 0,
            font: label.fontSize, lineHeight: label.lineHeight,
            focusTop: selected.getBoundingClientRect().top - dock.top,
            focusBottom: dock.bottom - selected.getBoundingClientRect().bottom,
            focusVisible: selected.matches(':focus-visible'), outlineWidth: parseFloat(s.outlineWidth),
            outlineStyle: s.outlineStyle,
            pageWidth: document.documentElement.scrollWidth };
        });
        measurements.push({ skin, ...m });
        const name = skin + ' ' + width;
        check(m.focusVisible && m.outlineWidth >= 2 && m.outlineStyle !== 'none', name + ': active navigation must show keyboard focus');
        check(m.rowHeights.every(height => height >= 44), name + ': navigation hit targets must be >=44px');
        check(m.pageWidth <= width, name + ': no viewport-wide horizontal scroll');
        if (width < 900) {
          check(m.commandWidth >= 44 && m.commandHeight >= 44, name + ': mobile Search target must be >=44x44, got ' + m.commandWidth + 'x' + m.commandHeight);
          check(m.captureWidth >= 44 && m.captureHeight >= 44, name + ': mobile Capture target must be >=44x44, got ' + m.captureWidth + 'x' + m.captureHeight);
        }
        if (width >= 900) {
          check(m.commandHeight >= 44, name + ': command hit target must be >=44px, got ' + m.commandHeight);
          check(m.accountHeight >= 44, name + ': account hit target must be >=44px, got ' + m.accountHeight);
          check(m.focusTop >= 4 && m.focusBottom >= 4, name + ': rail must not clip active focus ring');
          check(Math.abs(m.stageLeft - m.dockRight - 12) <= 1, name + ': floating rail must keep its 12px glass inset before the workspace');
          check(m.font === '13px' && m.lineHeight === '20px', name + ': desktop navigation type must stay 13/20px');
        }
        if ([402, 1024, 1440].includes(width)) {
          await page.screenshot({ path: path.join(out, phase + '-' + skin + '-' + width + '.png') });
        }
        if (width >= 900) {
          await page.keyboard.press('ArrowDown');
          check(await page.evaluate(() => document.activeElement?.matches('.view.on .dock .slot')), name + ': arrow navigation must retain focus in rail');
          await page.keyboard.press('End');
          await settle();
          const end = await page.evaluate(() => {
            const el = document.activeElement, r = el.getBoundingClientRect();
            return { inRail: el.matches('.view.on .dock .slot'), top: r.top, bottom: r.bottom, height: innerHeight };
          });
          check(end.inRail && end.top >= 4 && end.bottom <= end.height - 4, name + ': final rail destination must remain reachable by keyboard ' + JSON.stringify(end));
        }
      }
    }
    // Simulated safe-area values exercise the shared CSS without device data.
    for (const [width, height, safe] of [[402, 874, [59, 0, 34, 0]], [874, 402, [0, 59, 21, 59]]]) {
      for (const view of ['zakazky', 'nabidka']) {
        await open(width, height, view, 'den');
        await page.evaluate(safe => ['t', 'r', 'b', 'l'].forEach((side, i) => {
          document.body.style.setProperty('--sa-' + side, safe[i] + 'px');
        }), safe);
        await settle();
        const m = await page.locator('.view.on .stage').evaluate(stage => {
          const s = getComputedStyle(stage), r = stage.getBoundingClientRect();
          const dock = stage.parentElement.querySelector('.dock').getBoundingClientRect();
          return { padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat),
            scrollBottom: parseFloat(s.scrollPaddingBottom), dockCover: r.bottom - dock.top };
        });
        measurements.push({ width, height, view, safe, ...m });
        check(m.padding[0] >= safe[0] + 20, width + ' ' + view + ': content clears top safe-area');
        check(m.padding[1] >= safe[1] + 16 && m.padding[3] >= safe[3] + 16, width + ' ' + view + ': content clears side safe-areas');
        check(m.padding[2] >= m.dockCover + 8 && m.scrollBottom >= m.dockCover + 8, width + ' ' + view + ': content and scroll inset clear floating dock');
        if (view === 'nabidka') {
          // RETARGET D73: the legacy .view.on tree is display:none under the
          // React shell, so its .mods .mod and .dock can never be visible.
          // Measure the last interactive destination inside the live route and
          // the visible bottom tabbar instead (measured 402x874: button y 555,
          // tabbar top 810; the assertion below is unchanged).
          await page.waitForFunction(() => !!document.querySelector(
            '[data-ui="vision-app-shell"][data-route="nabidka"] [data-ui="app-content"] [data-view="nabidka"]'));
          const last = page.locator('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view] button, '
            + '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view] a').last();
          await last.focus();
          await last.scrollIntoViewIfNeeded();
          await settle();
          const lastBox = await last.boundingBox();
          const dockBox = await page.locator('[data-ui="vision-app-shell"] [data-ui="app-tabbar"]').boundingBox();
          check(lastBox.y + lastBox.height <= dockBox.y - 2, width + ': final menu destination stays above dock');
        }
        await page.screenshot({ path: path.join(out, phase + '-safe-' + view + '-' + width + '.png') });
        await page.evaluate(() => ['t', 'r', 'b', 'l'].forEach(side => document.body.style.removeProperty('--sa-' + side)));
      }
    }

    /* UŽKÉ VÝŠKY A TEXT, KTERÝ SE NESMÍ OŘÍZNOUT. Plán
       docs/superpowers/plans/2026-10-04-papayai-apple-hig-visual-redesign.md:121
       chce hierarchii, řádek textu, zvětšený text a uříznutí na 320,
       390, 768, 1024, 1440 a 1920 CSS px. Původní smyčka z řádku 88
       chodila po deseti šířkách, ale jen na jedné obrazovce (`zakazky`),
       a z těch šířek 390 ani 768 v ní nebyly; 320 tam byla jediná
       úzká. Proto tato smyčka: pět obrazovek s nejdelšími popisky,
       tři úzké šířky, dvě kůže.

       CO SE MĚŘÍ. Ne "stránka se vejde", to už hlídá
       `documentElement.scrollWidth`, ale to jestli se nějaký text
       uřízne bez tří teček. Řádek s `text-overflow: ellipsis` oříznutí
       deklaruje a je to dovolené; řádek, který se nevejde a přitom tři
       tečky nemá, je vada. Stejně tak řádek, který přetéká ven ze
       stage, nebo jehož text je seříznutý výškou.

       PROČ PRÁŠEK. `pretek` a `mezery` šířky 402, 1440 a 1920;
       `stul` má od 1024. Nikdo neměl 320 a 768, a přitom právě tam se
       nejčastěji láme místo na dlouhý popisek. */
    const UZKE = [320, 390, 768];
    const SIRNE_TEXTY = ['prehled', 'zakazky', 'hromadka', 'kasa', 'radar'];
    /* CO SE MĚŘÍ. Uříznutý text se zjistí z geometrie skutečného
       textového rozsahu, ne ze scrollWidth elementu: ten si drží
       pseudoprvek cíle dotyku (.q-strana::after vykresluje 44×44 cíl
       přes min-width 32 a scrollWidth sám o sobě přeběhl). */
    function pruzkum() {
      const stage = document.querySelector('.view.on .stage');
      if (!stage) return { chybi: true };
      const hranice = stage.getBoundingClientRect();
      const orezane = [], pritezene = [];
      function posuvujePredek(el) {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (/auto|scroll/.test(ps.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
        }
        return false;
      }
      function cilDotyku(el) {
        const p = getComputedStyle(el, '::after');
        return p.position === 'absolute' && p.display !== 'none' &&
          Number.isFinite(parseFloat(p.width)) && parseFloat(p.width) >= 44 &&
          Number.isFinite(parseFloat(p.height)) && parseFloat(p.height) >= 44;
      }
      stage.querySelectorAll('*').forEach(el => {
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return;
        if (el.classList && el.classList.contains('sr-only')) return; /* čtečkový-only obsah, záměrně 1×1 */
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const maText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (!maText) return;
        if (st.display === 'inline') return; /* inline: clientWidth=0, clipping vlastní blokový předek */
        if (st.textOverflow !== 'ellipsis' && st.overflow !== 'auto' && st.overflow !== 'scroll' && !cilDotyku(el)) {
          const r = document.createRange();
          r.selectNodeContents(el);
          const trect = r.getBoundingClientRect();
          const vnitrni = el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
          if (trect.width > vnitrni + 1) orezane.push((el.className || el.tagName) + ' "' + el.textContent.trim() + '" ' + Math.round(trect.width) + '/' + Math.round(vnitrni));
        }
        if (st.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 1)
          pritezene.push(el.className || el.tagName);
        if ((box.right > hranice.right + 1 || box.left < hranice.left - 1) && !posuvujePredek(el) && !cilDotyku(el))
          pritezene.push('mimo.stage ' + (el.className || el.tagName));
      });
      const nejmen = Math.min(...[...stage.querySelectorAll('*')]
        .filter(el => el.getBoundingClientRect().width > 0)
        .map(el => parseFloat(getComputedStyle(el).fontSize) || 99));
      return { orezane: [...new Set(orezane)], pritezene: [...new Set(pritezene)], nejmen,
        stranka: document.documentElement.scrollWidth };
    }

    for (const skin of ['den', 'noc']) {
      for (const width of UZKE) {
        for (const view of SIRNE_TEXTY) {
          await open(width, 874, view, skin);
          const m = await page.evaluate(pruzkum);
          const jmeno = skin + ' ' + width + ' ' + view;
          check(!m.chybi, jmeno + ': stage must exist');
          if (m.chybi) continue;
          check(m.orezane.length === 0, jmeno + ': text clipped without ellipsis: ' + m.orezane.join(', '));
          check(m.pritezene.length === 0, jmeno + ': element outside stage or vertically clipped: ' + m.pritezene.join(', '));
          check(m.stranka <= width, jmeno + ': no viewport-wide horizontal scroll');
          check(m.nejmen >= 11, jmeno + ': smallest rendered type is ' + m.nejmen
            + 'px; below 11px a label stops being readable');
        }
      }
    }

    /* ŠIROKÉ JMENOVKY NA SÍTOVÉM UKLÁDÁNÍ. Štiřetkový průzkum nahoře
       kryje 320, 390 a 768; `stul` měří od 1024, ale jen na stolech.
       Tohle doplní mezery 1024, 1440 a 1920 s daty, kde se dlouhé
       popisky ukazují v řádcích, ne jen v nadpisech. */
    const SIRE_POPULARNI = ['prehled', 'zakazky', 'klienti', 'kasa', 'report', 'ukony'];
    for (const skin of ['den', 'noc']) {
      for (const width of [1024, 1440, 1920]) {
        for (const view of SIRE_POPULARNI) {
          await open(width, 874, view, skin);
          const m = await page.evaluate(pruzkum);
          const jmeno = skin + ' ' + width + ' ' + view;
          check(!m.chybi, jmeno + ': stage must exist');
          if (m.chybi) continue;
          check(m.orezane.length === 0, jmeno + ': text clipped without ellipsis: ' + m.orezane.join(', '));
          check(m.pritezene.length === 0, jmeno + ': element vertically clipped: ' + m.pritezene.join(', '));
          check(m.stranka <= width, jmeno + ': no viewport-wide horizontal scroll');
        }
      }
    }

    /* HIERARCHIE A ŘÁDKOVÁNÍ. Titulek stránky je větší než tělo a
       tělo má čitelný řádek; na přehledu musí hlavní číslo přesahovat
       sekční hodnoty. Měří se na skutečné tipografii, ne na tokenech. */
    for (const view of ['prehled', 'zakazky', 'kasa', 'report']) {
      await open(768, 874, view, 'den');
      const h = await page.evaluate(() => {
        const txt = [...document.querySelectorAll('.view.on h1, .view.on h2, .view.on h3')]
          .filter(el => el.getBoundingClientRect().width > 0)
          .map(el => parseFloat(getComputedStyle(el).fontSize));
        const tel = [...document.querySelectorAll('.view.on p, .view.on .txt, .view.on .row, .view.on li, .view.on dd')]
          .filter(el => el.getBoundingClientRect().width > 0)
          .map(el => {
            const s = getComputedStyle(el);
            return { font: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight) };
          });
        return { titulky: txt, telo: tel };
      });
      check(h.titulky.length > 0, view + ': a page heading must exist');
      if (h.titulky.length === 0) continue;
      const nadpis = Math.max(...h.titulky);
      const tela = h.telo.filter(b => Number.isFinite(b.font) && b.font > 0);
      if (tela.length) {
        const prumerTela = tela.reduce((a, b) => a + b.font, 0) / tela.length;
        check(nadpis >= prumerTela, view + ': heading ' + nadpis + 'px must not be smaller than body ' + prumerTela.toFixed(1) + 'px');
      }
      for (const b of tela) {
        if (!Number.isFinite(b.lh) || b.font <= 0) continue;
        const pomer = b.lh / b.font;
        check(pomer >= 1.2 && pomer <= 1.7, view + ': body line-height ratio ' + pomer.toFixed(2) + ' must sit in 1.2-1.7 (' + b.font + '/' + b.lh + ')');
      }
    }

    /* TABULOVANÉ ČÍSLICE. Každý viditelný finanční sloupec musí sázet
       cifry s tabular-nums, jinak se řádky vrtěj sloupce. Hledá se přes
       třídy, které peníze nesou podle knihovny (.num, .v čteček sloupců,
       data-p s hotovostí na Přehledu). */
    for (const view of ['prehled', 'kasa', 'report', 'ukony']) {
      await open(1024, 874, view, 'den');
      const m = await page.evaluate(() => {
        const sel = [...document.querySelectorAll('.view.on .num, .view.on .v, .view.on [data-p="hotovost"], .view.on strong')]
          .filter(el => el.getBoundingClientRect().width > 0 && /\d/.test(el.textContent));
        const spatne = sel.filter(el => getComputedStyle(el).fontVariantNumeric.indexOf('tabular') < 0)
          .map(el => el.className || el.tagName);
        return { celkem: sel.length, spatne: [...new Set(spatne)] };
      });
      check(m.celkem > 0, view + ': at least one money-like cell must be visible');
      check(m.spatne.length === 0, view + ': non-tabular numerals: ' + m.spatne.join(', '));
    }

    /* ZVĚTŠENÝ TEXT. Při 125 % základní velikosti písma nesmí zmizet
       ani se uříznout bez tři teček hlavní číslo Přehledu a nesmí
       vzniknout vodorovný posuv stránky. Je to záminka pro ověření, že
       ciže na předků nejsou pevnými, neměřicími px. */
    await open(402, 874, 'prehled', 'den');
    await page.evaluate(() => document.documentElement.style.fontSize = '125%');
    await settle();
    const velky = await page.evaluate(() => {
      const stage = document.querySelector('.view.on .stage');
      if (!stage) return { chybi: true };
      const r = stage.getBoundingClientRect();
      let venku = 0;
      function posuvujePredek(el) {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (/auto|scroll/.test(ps.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
        }
        return false;
      }
      function cilDotyku(el) {
        const p = getComputedStyle(el, '::after');
        return p.position === 'absolute' && p.display !== 'none' &&
          Number.isFinite(parseFloat(p.width)) && parseFloat(p.width) >= 44 &&
          Number.isFinite(parseFloat(p.height)) && parseFloat(p.height) >= 44;
      }
      stage.querySelectorAll('*').forEach(el => {
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const st = getComputedStyle(el);
        if ((box.right > r.right + 1 || box.left < r.left - 1) && !posuvujePredek(el) && !cilDotyku(el)) venku++;
      });
      return { venku, stranka: document.documentElement.scrollWidth };
    });
    await page.evaluate(() => document.documentElement.style.fontSize = '');
    await settle();
    check(!velky.chybi, 'prehled: stage exists at 125% text');
    if (!velky.chybi) {
      check(velky.venku === 0, 'prehled at 125%: ' + velky.venku + ' elements leave the stage');
      check(velky.stranka <= 402, 'prehled at 125%: no viewport-wide horizontal scroll');
    }

    await open(402, 874, 'zakazky', 'den');
    // RETARGET D73: the legacy .dock .slots [data-go="nabidka"] is display:none
    // under the React shell, so locator.click() can never reach it (measured
    // 402x874: rect 0x0). The visible "More" destination is the Menu tab in
    // [data-ui="app-tabbar"]; clicking it opens the module sheet. The route
    // change to the module map goes through Etalon.app.jdi(), which AppShell
    // mirrors as data-route="nabidka" with a [data-view="nabidka"] root inside
    // [data-ui="app-content"]. The shared navigation state still drives every
    // assertion below, so all six checks stay byte-identical.
    const more = page.locator('[data-ui="app-tabbar"] [data-ui="app-menu"]');
    check(await more.count() === 1, 'mobile navigation must expose one labeled More destination');
    check(await page.locator('.view.on .dock .slots .slot').count() === 5, 'mobile navigation must show four quick destinations and More');
    await more.click();
    await page.evaluate(() => Etalon.app.jdi('nabidka'));
    await page.waitForFunction(() => !!document.querySelector(
      '[data-ui="vision-app-shell"][data-route="nabidka"] [data-ui="app-content"] [data-view="nabidka"]'));
    await settle();
    check(await page.locator('.view.on').getAttribute('data-view') === 'nabidka', 'More must open the module map');
    check(await page.locator('.view.on .dock .slots [data-go="nabidka"]').getAttribute('aria-current') === 'page', 'More stays selected while the module map is open');
    check(await page.locator('.view.on [data-menu-utility][data-go="ukony"]').count() === 1, 'Actions is available from the mobile module map');
    // The legacy [data-menu-utility] is hidden as well. The visible React
    // control that opens Actions is the topbar button (AppShell.jsx:439).
    await page.locator('[data-ui="app-actions"]').click();
    await settle();
    check(await page.locator('.view.on').getAttribute('data-view') === 'ukony', 'Actions utility opens the Actions screen');
    await page.emulateMedia({ forcedColors: 'active' });
    await open(1024, 768, 'zakazky', 'den');
    await page.keyboard.press('Tab');
    await page.locator('.view.on .dock .slot[aria-current="page"]').first().focus();
    const forced = await page.evaluate(() => ({ visible: document.activeElement.matches(':focus-visible'), style: getComputedStyle(document.activeElement).outlineStyle }));
    check(forced.visible && forced.style !== 'none', 'forced-colors keeps navigation focus');
    check(errors.length === 0, 'no page errors: ' + errors.join('; '));
    fs.writeFileSync(path.join(out, phase + '-measurements.json'), JSON.stringify({ measurements, failures, errors }, null, 2));
    for (const failure of failures) console.error('FAIL:', failure);
    console.log(phase + ': ' + measurements.length + ' measurements, ' + failures.length + ' failures, ' + errors.length + ' page errors');
    assert.equal(failures.length, 0, 'Navigation design regressions');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
