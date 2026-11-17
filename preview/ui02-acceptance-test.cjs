/* UI-02 acceptance: create, edit and delete a job through the real UI and
   the real sync path, against an in-memory PostgREST double.

   WHY A DOUBLE AND NOT A FILE. preview/sklad-nasucho.js proves the queue,
   the ack, the unknown commit and the paging in a source VM. What it does
   not prove is that the Job screens go through that path and survive a
   reload. This test runs the built file in a browser, signs it in, and
   lets it talk PostgREST.

   THE DOUBLE HAS TO HONOUR THE QUERY CONTRACT, not just the path. The
   store pages with `select=*&order=id.asc&limit=200` and then
   `id=gt.<cursor>`; a double that ignores the cursor makes the store
   believe the second page is full and it starts over forever, and no
   write is ever sent. Measured: with the cursor ignored the store asked
   for firma six times in a row and never once for a job.

   D73: aplikaci uz kresli jediny React renderer. Selektorove cili na
   [data-ui="vision-app-shell"][data-route] a [data-ui="app-content"]
   [data-view]; pole jsou rizena Reactem, takze zapis pouziva nativni
   setter a udalost input. Co se meri a prahy zustavaji totozne. */
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const SUPABASE = 'bsjsrzrdryrltjoobqdv.supabase.co';
const UID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
// Kořen stavby, stejně jako v preview/build.py a v preview/projdi.js: bez
// PAPAYAI_OUT brána měřila vždy jen kořenové index.html.
const root = process.env.PAPAYAI_OUT || path.join(__dirname, '..');

function serve() {
  const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  // Kořen stavby (PAPAYAI_OUT) obsahuje jen index.html a galerii. Manifest
  // a ikony jsou ručně psané v kořeni repozitáře, ne výstupem build.py.
  // Dvojice je musí podat, jinak je prohlížeč 404-ne a brána by si tyhle
  // šumy od izolované stavby spletla s chybou v konzoli appky.
  const repoRoot = path.join(__dirname, '..');
  return http.createServer((req, res) => {
    const cesta = decodeURIComponent((req.url || '/').split('?')[0]);
    const relativni = cesta === '/' ? 'index.html' : '.' + cesta;
    const f = path.join(root, relativni);
    fs.readFile(f, (e, data) => {
      if (e) {
        const zRepozitare = path.join(repoRoot, relativni);
        fs.readFile(zRepozitare, (e2, data2) => {
          if (e2) { res.writeHead(404); res.end(); return; }
          res.writeHead(200, { 'Content-Type': TYPY[path.extname(zRepozitare)] || 'application/octet-stream' });
          res.end(data2);
        });
        return;
      }
      res.writeHead(200, { 'Content-Type': TYPY[path.extname(f)] || 'application/octet-stream' });
      res.end(data);
    });
  });
}

/* PostgREST double. Only what the store actually asks for: id=gt.N,
   id=in.(...), limit, order=id.asc, and merge-duplicates on write. */
function makeServer() {
  const tables = {
    profily: [{ uid: UID, clovek: 'k1', jmeno: 'Klient', gh: '' }],
    firma: [{ id: 1, nazev: 'Firma', sazba: 21, ico: '', adresa: '' }],
    klienti: [{ id: 'k1', jmeno: 'Klient', ico: '', kontakt: '', odkud: 'ručně',
      mesto: '', poznamka: '', prvni: '2026-09-25' }],
    zakazky: [], platby: [], sliby: [], zapisy: [], nabidky: [], naklady: [],
    rozhodnuti: [], checklisty: [], kontakty: [], aktivity: [], smlouvy: [],
    majetek: [], ukoly: [], cesty: [], predplatne: [], objednavky: [], schuzky: []
  };
  const log = [];
  return {
    tables, log,
    radky(tab) { return tables[tab] || (tables[tab] = []); },
    handle(route, request) {
      const url = new URL(request.url());
      const tab = (url.pathname.split('/rest/v1/')[1] || '').split('?')[0];
      const metoda = request.method();
      log.push(metoda + ' ' + tab);
      if (process.env.UI02_LOG && tab === 'profily') console.log('PROF ' + metoda + ' ' + url.search);
      // Čtení neznámé tabulky je prázdno, zápis ji založí. Dvojice, která
      // by na zápis odpověděla prázdným polem, by tím sklad dostal
      // "HTTP 2xx bez dotčeného řádku", tedy přesně neznámý výsledek,
      // a ten v následné bráně zablokuje každý další zápis.
      if (!tables[tab] && metoda === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json',
          headers: { 'content-range': '*/0' }, body: '[]' });
      }
      const t = tables[tab] || (tables[tab] = []);
      const limit = Number(url.searchParams.get('limit')) || 200;
      if (metoda === 'GET') {
        // Klíčové stránkování. Sloupec kurzoru si řekne `order=`:
        // zakázky jedou po `id`, profily po `uid`. Dvojice, která kurzor
        // ignoruje, vrátí plnou druhou stránku a sklad spadne do smyčky;
        // dvojice, která stránku zkrátí, dostane "Database page did not
        // advance" a odmítne posunout značku. Obojí je zkoušeno.
        const order = (url.searchParams.get('order') || 'id.asc').split('.')[0];
        let vysledek = t.slice();
        for (const [k, v] of url.searchParams) {
          if (typeof v !== 'string') continue;
          if (v.startsWith('gt.')) vysledek = vysledek.filter(r => String(r[order]) > v.slice(3));
          else if (v.startsWith('eq.')) vysledek = vysledek.filter(r => String(r[order]) === v.slice(3));
          else if (k === order) continue;
        }
        vysledek.sort((a, b) => String(a[order]).localeCompare(String(b[order])));
        const strana = vysledek.slice(0, limit);
        const rozsah = strana.length
          ? `0-${strana.length - 1}/${vysledek.length}`
          : `*/${vysledek.length}`;
        return route.fulfill({ status: 200, contentType: 'application/json',
          headers: { 'content-range': rozsah }, body: JSON.stringify(strana) });
      }
      let body = null;
      try { body = JSON.parse(request.postData() || 'null'); } catch (e) { body = null; }
      if (metoda === 'POST' || metoda === 'PATCH' || metoda === 'PUT') {
        const radky = (Array.isArray(body) ? body : [body]).filter(z => z && typeof z === 'object');
        // Měkké mazání míří na `?id=in.("a","b")` a tělo je `{smazano:true}`
        // bez id. Dvojice, která filtr v URL nečte, by takový řádek
        // přidala jako nový, a server by pak měl dvě zakázky místo jedné.
        const filtr = url.searchParams.get('id') || '';
        let cilene = null;
        if (filtr.startsWith('in.(')) {
          const uvnitr = filtr.slice(4, -1);
          const chtene = uvnitr.split(',').map(x => x.trim().replace(/^"|"$/g, ''));
          cilene = t.filter(x => chtene.includes(String(x.id)));
        } else if (filtr.startsWith('eq.')) {
          cilene = t.filter(x => String(x.id) === filtr.slice(3));
        }
        for (const z of radky) {
          if (cilene) { cilene.forEach(x => Object.assign(x, z)); continue; }
          if (z.id === undefined) continue;
          const i = t.findIndex(x => String(x.id) === String(z.id));
          if (i >= 0) t[i] = Object.assign({}, t[i], z); else t.push(Object.assign({}, z));
        }
        if (cilene) {
          return route.fulfill({ status: 200, contentType: 'application/json',
            body: JSON.stringify(cilene) });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(radky) });
      }
      if (metoda === 'DELETE') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 405, body: '[]' });
    }
  };
}

async function seed(page) {
  await page.addInitScript((uid) => {
    localStorage.setItem('etalon-ucet', JSON.stringify({ verze: 1, relace: {
      token: 'test-token', obnova: 'test-refresh', platnost: Date.now() + 3600000,
      mail: 'ucin@dsak.tech', uid, kdy: '2026-09-25' } }));
    // D73: jdi() pise hash, shell i App se diky hashchange prekresli.
    // Ceka se na oba priznaky, ne na skryty legacy .view.on.
    window.__ui02Cekej = async function (route) {
      for (let i = 0; i < 80; i++) {
        const shell = document.querySelector('[data-ui="vision-app-shell"][data-route="' + route + '"]');
        const view = document.querySelector('[data-ui="app-content"] [data-view="' + route + '"]');
        if (shell && view) return true;
        await new Promise(r => setTimeout(r, 50));
      }
      return false;
    };
  }, UID);
}

(async () => {
  const browser = await chromium.launch();
  const chyby = [];
  const dvojice = makeServer();
  const staticky = serve();
  await new Promise(r => staticky.listen(0, '127.0.0.1', r));
  const adresa = 'http://127.0.0.1:' + staticky.address().port + '/index.html';
  const report = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', e => chyby.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') chyby.push(m.text()); });
    await page.route(/^https?:\/\//i, r => {
      if (/^https?:\/\/127\.0\.0\.1(?::\d+)?\//i.test(r.request().url())) return r.continue();
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.route(`**${SUPABASE}/**`, r => dvojice.handle(r, r.request()));
    await seed(page);
    await page.goto(adresa);
    await page.waitForFunction(() => window.Etalon && window.Etalon.app, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.evaluate(() => { window.Etalon.data.nastav('uvidel', true); window.Etalon.app.prekresli(); });
    await page.waitForTimeout(400);

    // První stažení musí doběhnout, jinak fronta záměrně čeká.
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });
    report.push('klient z serveru: ' + JSON.stringify(await page.evaluate(() =>
      window.Etalon.data.db.klienti.map(k => k.jmeno))));

    const zaloz = await page.evaluate(async () => {
      const D = window.Etalon.data;
      window.Etalon.app.jdi('nova');
      await new Promise(r => setTimeout(r, 600));
      await window.__ui02Cekej('nova');
      // D73: Nová zakázka je React workspace [data-view="nova"] uvnitř
      // [data-ui="app-content"]. Pole id #nz-klient, #nz-nazev, #nz-cena
      // nesou zároveň data-pole (Jobs.jsx:478,486,490). Jsou to ŘÍZENÁ
      // pole MUI TextField, takže zápis .value nestačí: nativní setter
      // a událost input aktualizují draft, odkud Create čte data.
      const shell = document.querySelector('[data-ui="app-content"] [data-view="nova"]');
      if (!shell) throw new Error('React pohled Nové zakázky se nevykreslil');
      const client = shell.querySelector('#nz-klient, [data-pole="klient"]');
      const name = shell.querySelector('#nz-nazev, [data-pole="nazev"]');
      const price = shell.querySelector('#nz-cena, [data-pole="cena"]');
      if (!client || !name || !price) throw new Error('Pole Nové zakázky chybí');
      const nastav = (el, hodnota) => {
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
        setter.call(el, hodnota);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      nastav(client, 'Klient');
      nastav(name, 'Zakázka pro akceptaci');
      nastav(price, '1000');
      await new Promise(r => setTimeout(r, 300));
      const pred = D.zive().length;
      shell.querySelector('[data-akce="zaloz"]').click();
      await new Promise(r => setTimeout(r, 600));
      const r = await window.Etalon.sklad.odesliVse();
      return { pred, po: D.zive().length, cislo: (D.zive()[0] || {}).cislo || null,
        odeslano: r && r.poslano, veta: r && r.veta };
    });
    report.push('create v appce: ' + JSON.stringify(zaloz));
    report.push('zakazky na serveru: ' + JSON.stringify(
      dvojice.radky('zakazky').map(z => ({ nazev: z.nazev, cena: z.cena, kdo: z.kdo }))));
    if (zaloz.po !== zaloz.pred + 1) chyby.push('create: v appce ' + zaloz.po + ', má být ' + (zaloz.pred + 1));
    if (dvojice.radky('zakazky').length !== 1) chyby.push('create: server ' + dvojice.radky('zakazky').length + ' řádků');

    const uprav = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const z = D.zive()[0];
      window.Etalon.app.jdi('zakazka', z.id);
      await new Promise(r => setTimeout(r, 600));
      await window.__ui02Cekej('zakazka');
      const shell = document.querySelector('[data-ui="app-content"] [data-view="zakazka"]');
      if (!shell) throw new Error('React pohled detailu zakázky se nevykreslil');
      const pole = shell.querySelector('[data-pole="nazev"]');
      if (!pole) throw new Error('Pole názvu v detailu chybí');
      // D73: EditField v JobDetail.jsx:229 drží draft v React stavu a
      // ukládá na onBlur (saveField -> api().ulozPole -> D.zmen). Zápis
      // proto jde přes nativní setter, input a focusout, ne přes 'change'.
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(pole), 'value').set;
      pole.focus();
      setter.call(pole, 'Přejmenovaná zakázka');
      pole.dispatchEvent(new Event('input', { bubbles: true }));
      pole.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      pole.blur();
      await new Promise(r => setTimeout(r, 400));
      await window.Etalon.sklad.odesliVse();
      return { nazev: D.zakazka(z.id).nazev };
    });
    report.push('edit v appce: ' + JSON.stringify(uprav));
    report.push('nazev na serveru: ' + JSON.stringify(dvojice.radky('zakazky').map(z => z.nazev)));
    if (uprav.nazev !== 'Přejmenovaná zakázka') chyby.push('edit v appce: ' + uprav.nazev);
    if (!dvojice.radky('zakazky').some(z => z.nazev === 'Přejmenovaná zakázka')) chyby.push('edit: server si nevzal název');

    // Reload: co je na serveru, to musí být v appce.
    await page.reload();
    await page.waitForFunction(() => window.Etalon && window.Etalon.app, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.waitForTimeout(4000);
    const poReloadu = await page.evaluate(() => {
      const D = window.Etalon.data;
      return { pocet: D.zive().length, nazev: (D.zive()[0] || {}).nazev || null };
    });
    report.push('po reloadu: ' + JSON.stringify(poReloadu));
    if (poReloadu.pocet !== 1) chyby.push('reload: v appce ' + poReloadu.pocet + ' zakázek, server má 1');
    if (poReloadu.nazev !== 'Přejmenovaná zakázka') chyby.push('reload: název ' + poReloadu.nazev);

    // Smazání jde přes dialog a druhé tlačítko se DRŽÍ 420 ms
    // (pohyb.js, drzeni), takže prostý klik by nepotvrdil nic.
    const idZakazky = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const z = D.zive()[0];
      window.Etalon.app.jdi('zakazka', z.id);
      await new Promise(r => setTimeout(r, 600));
      await window.__ui02Cekej('zakazka');
      document.querySelector('[data-ui="app-content"] [data-view="zakazka"] [data-akce="smaz"]').click();
      await new Promise(r => setTimeout(r, 200));
      return z.id;
    });

    /* Apple, modality: "Always give people an obvious way to dismiss a
       modal view." The delete confirmation is the most destructive modal
       in the app, so all three parts of that sentence are measured here:
       it announces itself as a dialog, it is modal, and it can be left
       without deleting anything. Escape is the way; a button is not
       enough, because the confirmation asks for a two second hold.

       Dialog drží React portál [data-job-delete-dialog] (JobDetail.jsx:341),
       jeho vnitřní MUI Paper nese role="dialog" a obě tlačítka včetně
       Cancel (:347). Skrytý legacy [data-p="potvrzeni"] s .q-dialog se
       měřit nesmí, je to mrtvý strom pod papayai-vision-active. */
    const modal = await page.evaluate(() => {
      const zaves = document.querySelector('[data-job-delete-dialog]');
      if (!zaves) throw new Error('React dialog smazání se neotevřel');
      const okno = zaves.querySelector('[role="dialog"]');
      if (!okno) throw new Error('React dialog nemá [role="dialog"]');
      const videt = el => el.getClientRects().length > 0;
      return {
        hidden: zaves.hidden === true || !videt(zaves),
        role: okno.getAttribute('role'),
        modal: okno.getAttribute('aria-modal'),
        zive: window.Etalon.data.zive().length,
        tlacitka: [...zaves.querySelectorAll('button')].map(b => b.textContent.trim().slice(0, 20)),
        fokusVDialogu: zaves.contains(document.activeElement),
        tabuv: [...zaves.querySelectorAll('button')].every(b => videt(b) && b.getAttribute('tabindex') !== '-1')
      };
    });
    report.push('dialog pred mazanim: ' + JSON.stringify(modal));
    if (modal.role !== 'dialog') chyby.push('dialog: role=' + modal.role + ', ma byt dialog');
    if (modal.modal !== 'true') chyby.push('dialog: aria-modal=' + modal.modal + ', ma byt true');
    if (!modal.tabuv) chyby.push('dialog: tlacitka nejsou v tabulatoru poradi');
    if (!modal.fokusVDialogu) chyby.push('dialog: fokus po otevreni nezustal v dialogu');
    await page.keyboard.press('Tab');
    const poTabu = await page.evaluate(() => {
      // Ohnisko se ptá kontejneru, který dialog doopravdy drží: React
      // portál [data-job-delete-dialog]. MUI TrapFocus drží fokus uvnitř
      // něj, ne v skrytém legacy .q-dialog.
      const okno = document.querySelector('[data-job-delete-dialog]');
      const aktiv = document.activeElement;
      return {
        vDialogu: !!(okno && aktiv && okno.contains(aktiv)),
        akce: (aktiv && aktiv.dataset ? aktiv.dataset.akce : null) || null,
        co: aktiv ? (aktiv.textContent || aktiv.tagName).trim().slice(0, 24) : null
      };
    });
    report.push('dialog po Tabu: ' + JSON.stringify(poTabu));
    if (!poTabu.vDialogu) chyby.push('dialog: Tab z dialogu unikal ven, ' + JSON.stringify(poTabu));
    // Escape se zmeri az na konci, ne tady. Je to prirozene: Escape v appce
    // zavira plachtu, jinak zpet(), takze stisk v polovine toku by zmenil
    // obrazovku, na kterou zbyvajici mereni civaji. Neni to vyjimka pro
    // tuto branu, je to popis toho, co Escape v appce dela.
    // Držení: P.drzeni() poslouchá pointerdown a po prahu 420 ms z
    // data-drzeni zavolá hotovo() (preview/pohyb.js:1455). Prostý klik
    // tlačítko .drzeni ignoruje (preview/moduly/10-cas.js:1897), takže se
    // pořád musí poslat skutečné gesto, nejen klik.
    await page.evaluate(() => {
      const t = document.querySelector('[data-job-delete-dialog] [data-akce="smazOpravdu"]');
      if (!t) return 'neni';
      const r = t.getBoundingClientRect();
      t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true, pointerType: 'mouse', clientX: r.left + 2, clientY: r.top + 2 }));
    });
    await page.waitForTimeout(1100);
    await page.waitForTimeout(900);
    const smaz = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const t = document.querySelector('[data-job-delete-dialog] [data-akce="smazOpravdu"]');
      if (t) t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
      await new Promise(r => setTimeout(r, 300));
      await window.Etalon.sklad.odesliVse();
      // Po smazání portál zmizí; kontroluje se jeho nepřítomnost, ne skrytý
      // legacy [data-p="potvrzeni"], který v DOM pořád leží.
      const dial = document.querySelector('[data-job-delete-dialog]');
      return { vAppce: D.zive().length, dialog: dial ? (dial.hidden === true) : 'chybi',
        vsech: D.db.zakazky.map(z => (z.smazano ? 'smazano:' : 'ziva:') + z.nazev) };
    });
    report.push('delete v appce: ' + JSON.stringify(smaz));
    // Měkké mazání: řádek na serveru zůstává a má smazano. Kdyby zmizel,
    // druhé zařízení by ho poslalo zpátky nahoru, takže podmínka je
    // "označený a neviditelný", ne "řádek pryč".
    const hrob = dvojice.radky('zakazky').map(z => ({ nazev: z.nazev, smazano: !!z.smazano }));
    report.push('po smazani na serveru: ' + JSON.stringify(hrob));
    if (smaz.vAppce !== 0) chyby.push('delete: v appce ' + smaz.vAppce + ' živých zakázek');
    if (hrob.length !== 1) chyby.push('delete: server ' + hrob.length + ' řádků, má být 1 s náhrobkem');
    else if (!hrob[0].smazano) chyby.push('delete: server má řádek bez náhrobku');

    /* Apple, undo and redo: "Let people undo multiple times." and "Show the
       results of an undo or redo." A soft delete nobody can take back is a
       hard delete with extra steps, so the undo has to exist after the
       delete and it has to put the job back, tombstone included. The
       control lives where the app puts it, on the list the delete returns
       to, and its text is reported rather than assumed. */
    const predUndo = smaz.vAppce;
    await page.evaluate(() => window.Etalon.app.jdi('zakazky'));
    await page.waitForTimeout(900);
    const undo = await page.evaluate(() => {
      const videt = el => el.getClientRects().length > 0;
      // D73: Undo žije na React seznamu zakázek v toastu
      // [data-p="toastSmaz"] s tlačítkem [data-akce="smazVratit"]
      // (Jobs.jsx:325-328). Host musí být ve viditelném workspace
      // [data-ui="app-content"] [data-view="zakazky"], ne ve skrytém .view.on.
      const t = [...document.querySelectorAll('[data-ui="app-content"] [data-view="zakazky"] [data-p="toastSmaz"] [data-akce="smazVratit"]')]
        .filter(b => videt(b) && !b.closest('[data-p="toastSmaz"]').hidden)[0];
      if (!t) return { chybi: true, zive: window.Etalon.data.zive().length };
      t.click();
      return { chybi: false, akce: t.dataset.akce || null, zivePred: window.Etalon.data.zive().length };
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => window.Etalon.sklad.odesliVse());
    const poUndo = await page.evaluate(() => ({
      zive: window.Etalon.data.zive().length,
      nazvy: window.Etalon.data.zive().map(z => z.nazev),
      hroby: window.Etalon.data.db.zakazky.filter(z => z.smazano).length
    }));
    report.push('undo po smazani: ' + JSON.stringify({ ...undo, ...poUndo, predUndo }));
    if (undo.chybi) chyby.push('po smazani neni viditelne Undo, zive=' + undo.zive);
    if (poUndo.zive !== predUndo + 1) chyby.push('Undo nevratil zakazku: ' + poUndo.zive + ' misto ' + (predUndo + 1));
    if (poUndo.hroby !== 0) chyby.push('Undo neodstranil nahrobek: ' + poUndo.hroby);

    /* Apple, modality: "Always give people an obvious way to dismiss a
       modal view." Escape je mereni az tady, po vsem, co nasledovalo
       pred nim, aby jedno Escape nemohlo zmenit to, co se jeste meri.
       Otevre se znovu stejny dialog, zmackne se Escape a chce se, aby
       zmizel a nic nesmazal. */
    await page.evaluate(async ([id]) => {
      window.Etalon.app.jdi('zakazka', id);
      await new Promise(r => setTimeout(r, 600));
      await window.__ui02Cekej('zakazka');
      document.querySelector('[data-ui="app-content"] [data-view="zakazka"] [data-akce="smaz"]').click();
      await new Promise(r => setTimeout(r, 300));
    }, [idZakazky]);
    const predEscape = await page.evaluate(() => window.Etalon.data.zive().length);
    await page.keyboard.press('Escape');
    // MUI Dialog zavírá portál přes onClose; čeká se, aby se stihl odpojit.
    await page.waitForTimeout(900);
    const poEscape = await page.evaluate(() => {
      const okno = document.querySelector('[data-job-delete-dialog]');
      const videt = okno && okno.getClientRects().length > 0 && !okno.hidden;
      return { hidden: !videt, zive: window.Etalon.data.zive().length,
        obrazovka: window.Etalon.app.aktualni };
    });
    report.push('Escape z dialogu: ' + JSON.stringify({ predEscape, ...poEscape }));
    if (poEscape.hidden !== true) chyby.push('Escape dialog nezavrel: ' + JSON.stringify(poEscape));
    if (poEscape.zive !== predEscape) chyby.push('Escape zakazku smazal: ' + JSON.stringify(poEscape));

    report.push('dotazu na server: ' + dvojice.log.length +
      ' (stažení všech kolekcí, zápis firmy, seodata, klienta, zakázky a checklistu, pak náhrobek)');
    report.push('chyby v konzoli: ' + (chyby.length ? chyby.join(' | ') : 'žádné'));
    console.log(JSON.stringify({ mode: 'built', chyby, report }, null, 2));
    process.exitCode = chyby.length ? 1 : 0;
  } catch (e) {
    console.log(JSON.stringify({ mode: 'built', chyby: chyby.concat([String((e && e.stack) || e)]), report }, null, 2));
    process.exitCode = 1;
  } finally {
    await browser.close();
    staticky.close();
  }
})();
