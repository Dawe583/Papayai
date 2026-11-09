/* BRÁNA PRÁZDNA, docs/apple-plans/09-patterns.md, krok 8:
   "Tlačítko tam, kde prázdno znamená `ještě nezačalo`, žádné tam,
   kde znamená `je čistě`." Měří SESTAVENÝ index.html, ne fragmenty:
   build.py některé ukázky vyprazdňuje a automatizace mění tlačítko až za běhu.

   Dvě smlouvy: .prazdno má <b> a vlastní text, .q-prazdno má .nadpis
   a .telo. U první musí být <b>, u druhé obě pojmenované části.
   Akce se počítá jen uvnitř stavu: sousední tlačítko ve stejném panelu
   skrytá věta nenese, a nemůže být její cestou dál.

   Čisté stavy, jednotlivé doložené volby, nikoli pravidlo podle slova.
   Nové jsou z 2. října 2026 a každá má důvod, proč akce nemá:
   98-bydleni.js:400-402 No contracts yet: dodavatel, pojištění ani
     prohlídka nejsou na souboru, takže není co hlídat; výzva "Add the
     first supplier" mluvila o zápisu, který nikdo v repu nevolá.
   41-seo.js:249-251 SEO reading unavailable: web na kartě je, chybí
     jen uložené čtení, a běh se z obrazovky spustit nedá.
   41-seo.js:238 Offline: spojení je pryč, čekat musí člověk, ne
     tlačítko.
   Starší zůstávají: 49-ridic.html:253 No alerts, 40-obchod.js:2869
   You owe nobody, :2882 All done, 30-zapis.js:1469 All clear,
   99-provoz.js:471 No tasks, 20-penize.js:3937 Nothing overdue
   (řádek 3749 je zastaralý, stav je dnes na 3937),
   23-vyhled.html:540 Nothing on the way a :705 Nothing found,
   36-prehled.html:183 Nothing in the next 7 days.
   13-nastaveni.html je jen <span> v hlavičce harmoniky, není stav.

   Začínající stavy mají akci UVNITŘ stavu, a to je volané na
   existující kód, ne na nový. Nové z 2. října 2026:
   40-obchod.js:1637 No clients yet (novaKarta), :1632 Nobody matches
   (nová akce filtrVypni, :1536), :2708 No proposals na Nabídkách a
   :3436 totéž v Pro slibích (zapisNabidku, :2497),
   41-seo.js:513 No client sites on file (data-go="klienti"),
   50-system.js:2365 Nothing to back up yet (data-go="nova"),
   32-github.html:881 No GitHub snapshot (data-go="pripojeni"),
   99-provoz.js:500 No orders yet (nová akce novaObj, :462, plachta
   New order s polím dodavatele a částky, vzor z
   20-penize.js:3442-3535).
   Starší zůstávají: 04-zakazky.html:460, 30-zapis.js:1867,
   90-radar.js:1197, 32-github.html:635, 38-automation-leads.html:158.

   Dokumenty mají dva stavy s různou odpovědí a dlouho byly zaměněné.
   `Nothing matches` (48-dokumenty.html:120) stojí ve sloupci hledacího
   pole Archive search, takže je čistý a akci v sobě nemá; `No orders
   yet` stojí v boku Orders a je začínající, takže akci má. Původně
   neslo první z nich text i tlačítko druhého, a to byla věta o
   objednávkách v poli, které hledá v archivu.

   Nerozhodnuté zbyly dva a oba jsou vypsané níže v seznamu OTEVRENE
   nebo v POHRIVENYCH STAVECH, které bránec nevidí. .kal-prazdno
   v 37-kalendar.html:248 je CSS bez markupu i emitujícího modulu;
   .q-prazdno.komaktni má jedno použití, ale žádnou definici CSS.
   Ani jedno se nesmí vydávat za živý prázdný stav.

   Kontrast přebírá dekódování PNG a měření pixelů pod glyfy přímo
   z check.js; nic nekopíruje. check.js PODKLADY prázdno nemají.
   .prazdno stojí např. v .list (04-zakazky.html:433-465), na
   .neu-card-well (40-obchod.js:407), na .sk-plat
   (38-automation-leads.html:158), v .deska-bok (49-ridic.html:246);
   .q-prazdno leží ve vlastním rodiči (78-ukony.js:280).
   Místo neúplného výčtu selektorů brána měří skutečný pixel pod
   každým glyfem akce, v obou kůžích; nový druh plochy se tím neztratí.
   Při nemožnosti měřit nebo při nulovém počtu stavů brána tvrdě padá. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const J = require('./apple-gate-journey.cjs');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

// Přímé použití existujícího mechanismu; změna jeho hranic musí skončit chybou.
function pixelovyMechanismus() {
  const src = fs.readFileSync(path.join(__dirname, 'check.js'), 'utf8');
  const zac = src.indexOf('function dekodujPng(buf) {');
  const kon = src.indexOf('/* Kde se text nesmí měřit proti tokenu.', zac);
  if (zac < 0 || kon < 0) throw Error('check.js: pixelový mechanismus nenalezen');
  const ctx = { Buffer, Uint8Array, require, Math, zlib };
  vm.runInNewContext(src.slice(zac, kon) + '\nthis.mer = { dekodujPng, kontrastPodGlyfy };', ctx,
    { filename: 'preview/check.js' });
  return ctx.mer;
}

const CISTE = [
  ['ridic', 'No alerts', '49-ridic.html:253'],
  ['sliby', 'You owe nobody', '40-obchod.js:2869'],
  ['sliby', 'All done', '40-obchod.js:2882'],
  ['hromadka', 'All clear', '30-zapis.js:1469'],
  ['provoz', 'No tasks', '99-provoz.js:471'],
  ['cashflow', 'Nothing overdue', '20-penize.js:3937'],
  ['vyhled', 'Nothing on the way', '23-vyhled.html:540'],
  ['vyhled', 'Nothing found', '23-vyhled.html:705'],
  ['prehled', 'Nothing in the next 7 days', '36-prehled.html:183'],
  ['provoz', 'No contracts yet', '98-bydleni.js:400-402'],
  ['radar', 'SEO reading unavailable', '41-seo.js:249-251'],
  ['klient-plus', 'SEO reading unavailable', '41-seo.js:249-251'],
  ['radar', 'Offline', '41-seo.js:238'],
  ['hledani', 'Nothing found', '12-hledani.html']
];
const ZACATEK = [
  ['hromadka', 'Nothing in the inbox', '11-hromadka.html'],
  ['zakazky', 'No jobs yet', '04-zakazky.html:460'],
  ['hledani', 'Nothing to search yet', '30-zapis.js:1867'],
  ['radar', 'No leads waiting', '90-radar.js:1197'],
  ['github', 'Your year is not loaded yet', '32-github.html:635'],
  ['github', 'No GitHub snapshot', '32-github.html:881'],
  ['automation-leads', 'Sign in to Papayai', '38-automation-leads.html:158'],
  ['klienti', 'No clients yet', '40-obchod.js:1637-1642'],
  ['klient-plus', 'No active work', '46-klient.html'],
  ['klienti', 'Nobody matches', '40-obchod.js:1632-1636'],
  ['klienti', 'No clients yet', '40-obchod.js:1637-1642'],
  ['board', 'Empty board', '29-board.html'],
  ['kalendar', 'Nothing planned', '37-kalendar.html'],
  ['terminy', 'No deadlines', '24-terminy.html'],
  ['ukony', 'No actions', '31-ukony.html'],
  ['nabidky', 'No proposals', '40-obchod.js:2708-2720'],
  ['sliby', 'No proposals', '40-obchod.js:3436-3444'],
  ['radar', 'No client sites on file', '41-seo.js:513-519'],
  ['data', 'Nothing to back up yet', '50-system.js:2365-2375'],
  ['dokumenty', 'No orders yet', '99-provoz.js:500-503'],
  ['cashflow', 'No subscriptions', '20-penize.js:3977-3980']
];
/* Zbývají tu stavy, u nichž kód dosud nerozhodl, jestli mají být čisté,
   nebo začínající. U každého je psané, proč to nešlo rozhodnout tady. */
const OTEVRENE = [
  ['prehled', 'GitHub not connected', '36-prehled.html:208: cesta do pripojeni uz ve stavu je (data-go="pripojeni"), ale brana stav nevidi, viz POHRIVENY KLASifikace.']
];

/* POHRIVENÉ STAVY, KTERÉ BRÁNA NEVIDÍ. Nejsou v žádném seznamu, protože je
   bránec nepozná a nemůže na ně nic tvrdit; jsou tu, aby nebyly zapomenuté.

   `prehled` používá `.pr-prazdno`, ne `.prazdno` (36-prehled.html:80-81,
   :130, :145, :183, :208), a bránec vybírá jen `.prazdno, .q-prazdno`
   (prazdno.cjs:108 a :127). Selector se nesířil, protože dvě položky
   na :130 a :145 jsou věty bez nadpisu (`Your paid invoices build this
   chart.`, `Add your balance to see your runway.`), a šíření by je
   hned shodilo s hlídkou neúplné smlouvy (prazdno.cjs:196). Než se
   selektor rozšíří, musí se ty dvě věty rozhodnout stejně jako ostatní.

   `scenarios` není vůbec pohled: build.py:406 a :1497 dávají
   28-scenarios jako `<template data-plocha="scenarios">`, bránec projde
   jen `.view[data-view]` (prazdno.cjs:163-164), takže tenhle stav v
   bráně nemůže být vidět, dokud plocha není pohled. */

const SBER = (view) => {
  const koren = document.querySelector('.view[data-view="' + view + '"]');
  if (!koren) return null;
  const videt = el => {
    if (el.closest('[hidden], [inert]')) return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
  };
  return [...koren.querySelectorAll('.prazdno, .q-prazdno')].map((el, i) => {
    const q = el.classList.contains('q-prazdno');
    const title = el.querySelector(q ? '.nadpis' : 'b');
    const body = q ? el.querySelector('.telo') : el;
    const actions = [...el.querySelectorAll('button, a[href]')];
    const acts = actions.filter(videt);
    return { i, q, title: title?.textContent.trim() || '',
      body: body?.textContent.trim() || '', visible: videt(el),
      shape: !!title && !!body, acts: acts.map(a => ({
        n: actions.indexOf(a),
        name: (a.getAttribute('aria-label') || (a.getAttribute('aria-labelledby') || '').split(/\s+/)
          .map(id => document.getElementById(id)?.textContent || '').join(' ') || a.innerText || '').trim(),
        text: a.innerText.trim(),
        color: getComputedStyle(a).webkitTextFillColor || getComputedStyle(a).color
      })) };
  });
};

async function kontrast(p, view, stav, akce, mer) {
  const selector = `.view[data-view="${view}"] :is(.prazdno,.q-prazdno)`;
  const box = await p.evaluate(({ selector, i, n }) => {
    const el = document.querySelectorAll(selector)[i]?.querySelectorAll('button, a[href]')[n];
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, Math.floor(r.x)), y: Math.max(0, Math.floor(r.y)),
      width: Math.ceil(r.width), height: Math.ceil(r.height) };
  }, { selector, i: stav.i, n: akce.n });
  if (!box || !box.width || !box.height) throw Error(`${view}: nelze vyfotit akci prázdna`);
  const clip = box;
  const s = mer.dekodujPng(await p.screenshot({ clip }));
  const style = await p.addStyleTag({ content: '/* Měření tuše prázdného stavu. */' });
  // Vypne jen inkoust textu vybrané akce, ne její pozadí ani rodičovskou plochu.
  await p.evaluate(({ selector, i, n }) => {
    const a = document.querySelectorAll(selector)[i].querySelectorAll('button, a[href]')[n];
    a.dataset.prazdnoMer = '1';
  }, { selector, i: stav.i, n: akce.n });
  await style.evaluate(el => { el.textContent = '[data-prazdno-mer="1"], [data-prazdno-mer="1"] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }'; });
  const bez = mer.dekodujPng(await p.screenshot({ clip }));
  await style.evaluate(el => el.remove());
  await p.evaluate(() => document.querySelector('[data-prazdno-mer="1"]')?.removeAttribute('data-prazdno-mer'));
  const vys = mer.kontrastPodGlyfy(akce.color, bez, s, 0, 0, bez.w, bez.h);
  if (!vys.glyfu || !Number.isFinite(vys.pomer)) throw Error(`${view}: pixelové měření akce nemá glyfy`);
  return vys.pomer;
}

(async () => {
  const mer = pixelovyMechanismus();
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  await bezSite(p);
  const chyby = [];
  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  await p.goto(J.ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 });
  const pohledy = await p.evaluate(() => [...document.querySelectorAll('.view[data-view]')]
    .filter(el => el.dataset.view !== 'rejstrik').map(el => ({ v: el.dataset.view })));
  const nalezy = [], nerozhodnute = [], videne = new Set(), pocet = { stavy: 0, akce: 0, kontrasty: 0 };
  try {
    for (const [trida, skin] of J.SKINY) {
      await p.setViewportSize({ width: 402, height: 874 });
      for (const { v } of pohledy) {
        await J.nacti(p, trida);
        await p.evaluate(view => window.Etalon.app.jdi(view, null), v);
        await p.waitForTimeout(J.USAZENI);
        let stavy = await p.evaluate(SBER, v);
        if (!stavy) { nalezy.push(`${v}: obrazovka se nevykreslila`); continue; }
        // Záměrné negativní kontroly pracují na sestaveném DOM, nikoli na zdrojích.
        const zk = process.argv.find(a => a.startsWith('--zkouska='))?.slice(10);
        if (zk === 'bez-akce' && v === 'radar' && skin === J.SKINY[0][1]) {
          await p.evaluate(() => {
            const el = [...document.querySelectorAll('.view[data-view="radar"] .prazdno')]
              .find(e => e.querySelector('b')?.textContent.trim() === 'No leads waiting');
            el?.querySelector('button')?.remove();
          });
          stavy = await p.evaluate(SBER, v);
        }
        if (zk === 'cista-akce' && v === 'cashflow' && skin === J.SKINY[0][1]) {
          await p.evaluate(() => {
            const el = [...document.querySelectorAll('.view[data-view="cashflow"] .prazdno')]
              .find(e => e.querySelector('b')?.textContent.trim() === 'Nothing overdue');
            el?.insertAdjacentHTML('beforeend', '<button type="button">Start again</button>');
          });
          stavy = await p.evaluate(SBER, v);
        }
        for (const stav of stavy) {
          if (!stav.visible) continue;
          pocet.stavy++;
          if (!stav.shape || !stav.title || !stav.body) nalezy.push(`${v}: neúplná smlouva ${stav.q ? '.q-prazdno' : '.prazdno'} #${stav.i}`);
          const clean = CISTE.find(([view, title]) => view === v && title === stav.title);
          const start = ZACATEK.find(([view, title]) => view === v && title === stav.title);
          const open = OTEVRENE.find(([view, title]) => view === v && title === stav.title);
          if (!clean && !start && !open) {
            nerozhodnute.push(`${v} ${stav.q ? '.q-prazdno' : '.prazdno'} #${stav.i} "${stav.title || '(bez nadpisu)'}": nikdo nerozhodl, zda má mít akci`);
          }
          if (clean && stav.acts.length) nalezy.push(`${v} ${clean[2]} ${stav.title}: je čistě, ale stav má akci`);
          if (start && !stav.acts.length) nalezy.push(`${v} ${start[2]} ${stav.title}: ještě nezačalo, chybí akce uvnitř prázdného stavu`);
          if (clean || start) videne.add((clean || start)[2]);
          for (const a of stav.acts) {
            pocet.akce++;
            /* KAŽDÝ NÁLEZ O AKCI MUSÍ ŘÍCT, KTEROU AKCI MĚŘIL. 3. října
               2026: prázdný stav má dvě akce (např. "Connect or refresh
               GitHub" a "Open jobs") a brána psala jen
               `kontrast akce 3.76:1 pod 4.5:1`, takže se číslo nedalo
               přiřadit k jednomu měření; 3.76 patřilo druhé akci, první
               měřila 13.11:1 v Deň a 5.94:1 v Noci. Jméno akce je tedy
               součást nálezu, ne jeho přívěsek. */
            const kdo = `akce #${a.n} "${(a.text || a.name || '(bez textu)').replace(/\s+/g, ' ').slice(0, 40)}"`;
            if (!a.name) nalezy.push(`${v} ${stav.title} ${kdo}: tlačítko bez přístupného jména`);
            if (!a.text) { nalezy.push(`${v} ${stav.title} ${kdo}: kontrast bez textového glyfu nelze změřit`); continue; }
            try {
              const pomer = await kontrast(p, v, stav, a, mer);
              pocet.kontrasty++;
              if (pomer < 4.5) nalezy.push(`${v} ${stav.title} ${kdo}: kontrast akce ${pomer.toFixed(2)}:1 pod 4.5:1`);
            } catch (e) { nalezy.push(`${v} ${stav.title} ${kdo}: ${e.message}`); }
          }
        }
      }
    }
  } finally { await b.close(); }
  console.log('BRÁNA PRÁZDNO: sestavená appka, .prazdno i .q-prazdno, Den a Noc');
  console.log(`viditelných stavů ${pocet.stavy}, akcí ${pocet.akce}, pixelových měření ${pocet.kontrasty}`);
  console.log('Podklady prázdna: skutečné pixely pod akcí, mimo deset selektorů check.js.');
  console.log('NEROZHODNUTÉ (kód nerozhoduje, zda ještě nezačalo, nebo je čistě):');
  OTEVRENE.forEach(([, title, duvod]) => console.log(`  ${title}: ${duvod}`));
  if (!pocet.stavy || !pocet.akce || !pocet.kontrasty) nalezy.push('nula změřených stavů, akcí nebo pixelových kontrastů');
  if (!videne.has('90-radar.js:1197')) nalezy.push('chybí referenční začínající stav Radar v sestavené appce');
  nalezy.push(...chyby);
  nerozhodnute.forEach(x => console.log('NÁLEZ NEROZHODNUTO ' + x));
  nalezy.forEach(x => console.log('CHYBA ' + x));
  J.ukonci(nalezy.length, `prázdno: ${nalezy.length} chyb, ${nerozhodnute.length} nerozhodnutých nálezů, ${pocet.stavy} stavů, ${pocet.kontrasty} kontrastů`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
