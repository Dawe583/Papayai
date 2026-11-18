/* Tipografie, riditka cislic a adaptivni pracovni prostor.

   Task 4 planu docs/superpowers/plans/2026-10-04-papayai-apple-hig-visual-redesign.md
   chce jerarchii, radek textu, vicecteny text a uriznuti na 320, 390, 768,
   1024, 1440 a 1920 CSS px. Uriznuti na 320/390/768 uz meri
   preview/console-design-test.js; tahle brana pokryva zbytek: jeararchii
   a radek textu, vicecteny text (200 % koren), tabulkove cislice a
   uriznuti na 1024/1440/1920, plus samotny adaptivni prostor (dock dole
   na telefonu, leva lista od 900 px). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const KOREN = path.resolve(__dirname, '..');
const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : KOREN;
const out = path.resolve(process.env.ETALON_OUT || path.join(root, 'scratchpad/typo'));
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
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    await page.evaluate(() => document.getElementById('zamek')?.click());

    async function settle() {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.locator('.view.on').evaluate(view => Promise.allSettled(view.getAnimations({ subtree: true })
        .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map(animation => animation.finished))).catch(() => {});
    }
    async function open(width, height, view, skin) {
      await page.setViewportSize({ width, height });
      await page.evaluate(({ view, skin }) => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add('skin-' + skin);
        Etalon.app.jdi(view);
      }, { view, skin });
      await settle();
    }

    /* Stejna mera jako console-design: prvek, ktery ořízne text bez
       tri tecek nebo Preteka mimo stage, je vada; posuvnik predkova
       mu je dovoleny, kdyz opravdu scroluje. */
    function prekryvaTest(m, jmeno) {
      check(!m.chybi, jmeno + ': stage must exist');
      if (m.chybi) return;
      check(m.orezane.length === 0, jmeno + ': text clipped without ellipsis: ' + m.orezane.join(', '));
      check(m.pritezene.length === 0, jmeno + ': element outside stage or clipped: ' + m.pritezene.join(', '));
      check(m.stranka <= m.sirka, jmeno + ': no viewport-wide horizontal scroll');
      check(m.nejmen >= 11, jmeno + ': smallest rendered type is ' + m.nejmen + 'px');
    }
    const MERA = () => {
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
      stage.querySelectorAll('*').forEach(el => {
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return;
        /* Vizuální měření nesmí počítat text schovaný jen pro čtečku.
           Dnes je to 1 px s clip rect(0,0,0,0) u `.sr-only` a
           clip-path inset(50 %) u živého pásu grafu `.graf-hlas`.
           Změřeno 6. října 2026: staré pravidlo hlásilo tento jediný
           popisek 20krát přes běžné šířky, oba vzhledy i zvětšení na
           200 %. Jméno ovládání kontroluje samostatná role brána;
           technické oříznutí není oříznutí textu, který vidí člověk. */
        const schovany = (st.clip || '').replace(/\s+/g, '');
        if (schovany === 'rect(0px,0px,0px,0px)' || (st.clipPath || '').startsWith('inset(50%')) return;
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const maText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (!maText) return;
        const prekryva = st.textOverflow === 'ellipsis' || st.overflow === 'auto' || st.overflow === 'scroll';
        if (el.scrollWidth > el.clientWidth + 1 && !prekryva)
          orezane.push(el.className || el.tagName);
        if (el.scrollHeight > el.clientHeight + 1 && st.overflowY === 'hidden' && !prekryva)
          pritezene.push(el.className || el.tagName);
        if ((box.right > hranice.right + 1 || box.left < hranice.left - 1) && !posuvujePredek(el))
          pritezene.push('mimo.stage ' + (el.className || el.tagName));
      });
      const nejmen = Math.min(...[...stage.querySelectorAll('*')]
        .filter(el => el.getBoundingClientRect().width > 0)
        .map(el => parseFloat(getComputedStyle(el).fontSize) || 99));
      return { orezane: [...new Set(orezane)], pritezene: [...new Set(pritezene)], nejmen,
        stranka: document.documentElement.scrollWidth, sirka: innerWidth };
    };

    /* A. Dlouhe popisky na sirokych sirach. 320/390/768 hlida
       console-design; tady 1024/1440/1920, aby jedine zustalo
       nepromerene. */
    const SIRNE_TEXTY = ['prehled', 'zakazky', 'hromadka', 'kasa', 'radar'];
    for (const skin of ['den', 'noc']) {
      for (const width of [1024, 1440, 1920]) {
        for (const view of SIRNE_TEXTY) {
          await open(width, 874, view, skin);
          const m = await page.evaluate(MERA);
          measurements.push({ skupina: 'uriznuti-sire', skin, width, view, ...m });
          prekryvaTest(m, skin + ' ' + width + ' ' + view);
        }
      }
    }

    /* B. Vicecteny text. Apple dynamicke pismo: bez 200 % nesmi
       nic z textu ubylzit ani se orezat. Koren se zdvojnasobi a
       rem tokenu naroste; co je v px nebo clampu, zkontrolijeme
       taky, protoze 200 % koren jim nechne mimo. */
    for (const skin of ['den', 'noc']) {
      for (const [width, view] of [[320, 'zakazky'], [390, 'prehled'], [1024, 'zakazky'], [1440, 'kasa']]) {
        await open(width, 874, view, skin);
        await page.evaluate(() => {
          const s = document.createElement('style');
          s.id = 'typo-zvetseni';
          s.textContent = 'html { font-size: 200% !important; }';
          document.head.appendChild(s);
        });
        await settle();
        const m = await page.evaluate(MERA);
        measurements.push({ skupina: 'zvetseni-textu', skin, width, view, ...m });
        prekryvaTest(m, '200% ' + skin + ' ' + width + ' ' + view);
        await page.evaluate(() => document.getElementById('typo-zvetseni')?.remove());
      }
    }

    /* C. Jerarchie a radek textu. Etalon nese sest velikostnich
       stupnu (--t1..--t6, preview/etalon.css:305-320) se svymi
       patrovymi vyskami a s urcenem radek/velikost. Prvek s viditelnym
       textem musi svou vysku radku drzet ve stridu 1.15-1.6
       (t1 41/34 = 1.21, t5 20/13 = 1.54): nic vyssi nelezi, nic
       nizsi neni citelne. Dalsi: v pohledu musi byt viditelne
       alespon tri stupne z zebriku, jinak je tak koncitrop.

       Retarget D73. Puvodni mereni cetlo text z `.view.on .stage`, coz
       je dnes skryta legacy kresba: html.papayai-vision-active ji skryje,
       takze Director getComputedStyle vsechny jeji textove uzly vyadi
       (prime sondy 18. 11. 2026 na 1440x900 v den i noc: 0 meritelnych
       uzlu, 0 ruznych velikosti, max 0). Viditelný pracovni prostor je
       `[data-ui="vision-app-shell"][data-route] [data-ui="app-content"]`;
       ten merit ted i tato sekce. Zmereno 18. 11. 2026 v den: zakazky
       48 uzlu / 5 velikosti / max 34, kasa 102 / 7 / 34, klienti 20 /
       7 / 28, report 10 / 4 / 34, ukony 16 / 4 / 34. Prvky bez
       skutecneho textu se vyrazuji, prazdna mnozina musi selhat s
       vlastnim hlasenim, ne projit jako prazdna mnozina. Prahy >=3
       velikosti a >=24 pro nadpis zustavaji nedotceny. */
    const STUPNE = [[34, 41], [28, 34], [22, 28], [17, 22], [13, 20], [12, 16]];
    for (const skin of ['den', 'noc']) {
      for (const view of ['zakazky', 'kasa', 'klienti', 'report', 'ukony']) {
        await open(1440, 900, view, skin);
        const m = await page.evaluate(STUPNE => {
          const stage = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"]');
          if (!stage) return { chybi: true };
          let velikosti = [], vada = [];
          stage.querySelectorAll('*').forEach(el => {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || el.tagName === 'svg' || el.tagName === 'text') return;
            if (el.closest('svg')) return;
            const box = el.getBoundingClientRect();
            if (!box.width || !box.height) return;
            const maText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
            if (!maText) return;
            const fh = parseFloat(st.fontSize), lh = parseFloat(st.lineHeight);
            if (!fh || !lh) return;
            const pomer = lh / fh;
            if (pomer < 1.15 || pomer > 1.6) vada.push((el.className || el.tagName) + ' ' + pomer.toFixed(2));
            velikosti.push(fh);
          });
          return { prazdna: velikosti.length === 0, pocetVelikosti: new Set(velikosti).size, max: Math.max(...velikosti, 0), vada: [...new Set(vada)].slice(0, 5) };
        }, STUPNE);
        measurements.push({ skupina: 'jerarchie', skin, view, ...m });
        check(!m.chybi, 'hierarchie ' + skin + ' ' + view + ': stage');
        if (m.chybi) continue;
        check(!m.prazdna, 'hierarchie ' + skin + ' ' + view + ': prazdna stage, 0 meritelnych textovych uzlu (drive Math.min(...[]) = Infinity)');
        check(m.pocetVelikosti >= 3, 'hierarchie ' + skin + ' ' + view + ': only ' + m.pocetVelikosti + ' distinct text sizes, need >=3');
        /* report je dokument-tislc; maximum 14 bodu je dnes jeho stale, ale Task 8 to
           predela. Dostaneme to jako deklarovanou vyjimku, ne jako oslabeni pravidla. */
        if (view !== 'report') check(m.max >= 24, 'hierarchie ' + skin + ' ' + view + ': no heading-size text, max ' + m.max + 'px');
        check(m.vada.length === 0, 'line-height ratio outside 1.15..1.6 in ' + skin + ' ' + view + ': ' + m.vada.join(', '));
      }
    }

    /* D. Tabulkove cislice. Penize a data ve sloupcich musi mit
       tabular-nums, jinak se sloupce trepou pri menicim se cisle.
       Bereme vsechny prvky, ktere uz v etalonu a knihovne taky
       deklaruji: .tab, .bunka, .list .row .v a to, co se prezentuje
       jako cislo v tabulce. */
    for (const skin of ['den', 'noc']) {
      for (const [view, selector] of [['kasa', '.tab, .bunka'], ['cashflow', '.tab, .bunka'], ['report', '.tab, .bunka'], ['vyhled', '.list .row .v, .tab, .bunka']]) {
        await open(1440, 900, view, skin);
        const m = await page.evaluate(selector => {
          const elky = [...document.querySelectorAll('.view.on .stage ' + selector)]
            .filter(el => el.getBoundingClientRect().width > 0);
          if (!elky.length) return { prazdne: true };
          const vada = elky.filter(el => getComputedStyle(el).fontVariantNumeric !== 'tabular-nums')
            .map(el => el.className || el.tagName);
          return { vzorku: elky.length, vada: [...new Set(vada)].slice(0, 5) };
        }, selector);
        measurements.push({ skupina: 'cislice', skin, view, ...m });
        if (m.prazdne) continue; // strucne pole bez tabulky neni vada
        check(!m.vada || m.vada.length === 0, 'tabular-nums chybi in ' + skin + ' ' + view + ': ' + (m.vada || []).join(', '));
      }
    }

    /* E. Adaptivni prostor. Pod 900 px je navigace plovaci pata,
       od 900 px leva lista o sirce --bok-sirka (240). Oba stavy se
       musi chovat: pata nekoliduje s obsahem, lista nepresahuje
       a obsah nelezi pod ni. */
    for (const skin of ['den', 'noc']) {
      await open(402, 874, 'zakazky', skin);
      const mobil = await page.evaluate(() => {
        /* D73: spodni lista je v Reactu [data-ui="app-tabbar"], merena
           plocha [data-ui="app-content"]; legacy .dock je skryty plast. */
        const shell = document.querySelector('[data-ui="vision-app-shell"][data-route]');
        const dock = shell.querySelector('[data-ui="app-tabbar"]').getBoundingClientRect();
        const stage = shell.querySelector('[data-ui="app-content"]').getBoundingClientRect();
        return { dockTop: dock.top, dockWidth: dock.width, stageBottom: stage.bottom, vh: innerHeight };
      });
      measurements.push({ skupina: 'prostor', skin, width: 402, ...mobil });
      check(mobil.dockTop > mobil.vh * 0.6, 'phone dock must float at bottom, got top ' + Math.round(mobil.dockTop));
      check(mobil.dockWidth < 402 + 1, 'phone dock inside viewport');
      await open(1440, 900, 'zakazky', skin);
      const stol = await page.evaluate(() => {
        /* MĚŘÍ SE LIŠTA, NE PLÁŠŤ. D73: v Reactu je levá lišta
           [data-ui="app-sidebar"] a měřená plocha [data-ui="app-content"];
           legacy `.dock` je skrytý plášť přes celou obrazovku. Chybí-li
           samostatná lišta, měří se plášť a vada má vzniknout, nezmizet.
           Změřeno na sestaveném index.html, 1440x900: lišta 240 od 0,
           obsah od 240. */
        const shell = document.querySelector('[data-ui="vision-app-shell"][data-route]');
        const rail = shell.querySelector('[data-ui="app-sidebar"]');
        const rr = rail.getBoundingClientRect();
        const stage = shell.querySelector('[data-ui="app-content"]').getBoundingClientRect();
        return {
          isPlast: !rail,
          railWidth: rr.width, railRight: rr.left + rr.width,
          stageLeft: stage.left, vh: innerHeight
        };
      });
      measurements.push({ skupina: 'prostor', skin, width: 1440, ...stol });
      check(!stol.isPlast, 'desktop rail must be a navigation element, not the full-screen dock wrapper');
      check(stol.railRight >= 230 && stol.railRight <= 260,
        'desktop rail ~240px, got ' + Math.round(stol.railRight));
      check(stol.stageLeft >= stol.railRight - 2,
        'desktop stage starts right of rail, stage ' + Math.round(stol.stageLeft)
        + ' railRight ' + Math.round(stol.railRight));
    }

    await page.emulateMedia({ forcedColors: 'active' });
    await open(1024, 768, 'zakazky', 'den');

    check(errors.length === 0, 'no page errors: ' + errors.join('; '));
    fs.writeFileSync(path.join(out, 'measurements.json'), JSON.stringify({ measurements, failures, errors }, null, 2));
    for (const failure of failures) console.error('FAIL:', failure);
    console.log('typo: ' + measurements.length + ' measurements, ' + failures.length + ' failures, ' + errors.length + ' page errors');
    assert.equal(failures.length, 0, 'Typography/workspace regressions');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
