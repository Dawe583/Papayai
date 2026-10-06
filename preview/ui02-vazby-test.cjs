/* UI-02, druhá polovina akceptace: dlouhý název, odkaz na klienta a
   dohledatelnost financí. Běží nad sestaveným souborem v prohlížeči
   proti té samé PostgREST dvojici jako ui02-acceptance-test.

   PROČ SAMostatNÝ SOUBOR. První test dokazuje, že zápis jde ven a
   přijde zpět. Tento dokazuje, že z detailu zakázky jde dojít na
   klienta, že platba je na detailu vidět a že dlouhý název nerozbije
   rozvržení. Jsou to dvě různé otázky a každá má vlastní výstup. */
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
const DLOHY_NAZEV = 'Zakázka s velmi dlouhým názvem, který má přejít přes celý detail a zpět';

function serve() {
  const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  return http.createServer((req, res) => {
    const cesta = decodeURIComponent((req.url || '/').split('?')[0]);
    const f = path.join(root, cesta === '/' ? 'index.html' : '.' + cesta);
    fs.readFile(f, (e, data) => {
      if (e) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPY[path.extname(f)] || 'application/octet-stream' });
      res.end(data);
    });
  });
}

function makeServer() {
  const tables = {
    profily: [{ uid: UID, clovek: 'k1', jmeno: 'Klient', gh: '' }],
    firma: [{ id: 1, nazev: 'Firma', sazba: 21, ico: '', adresa: '' }],
    klienti: [{ id: 'k1', jmeno: 'Klient dlouheho jmena', ico: '', kontakt: 'kontakt', odkud: 'ručně',
      mesto: 'Plzeň', poznamka: 'poznamka', prvni: '2026-09-25' }],
    zakazky: [], platby: [], sliby: [], zapisy: [], nabidky: [], naklady: [],
    rozhodnuti: [], checklisty: [], kontakty: [], aktivity: [], smlouvy: [],
    majetek: [], ukoly: [], cesty: [], predplatne: [], objednavky: [], schuzky: []
  };
  return {
    tables,
    radky(tab) { return tables[tab] || (tables[tab] = []); },
    handle(route, request) {
      const url = new URL(request.url());
      const tab = (url.pathname.split('/rest/v1/')[1] || '').split('?')[0];
      const metoda = request.method();
      if (!tables[tab] && metoda === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json',
          headers: { 'content-range': '*/0' }, body: '[]' });
      }
      const t = tables[tab] || (tables[tab] = []);
      const limit = Number(url.searchParams.get('limit')) || 200;
      if (metoda === 'GET') {
        const order = (url.searchParams.get('order') || 'id.asc').split('.')[0];
        let vysledek = t.slice();
        for (const [k, v] of url.searchParams) {
          if (typeof v !== 'string') continue;
          if (v.startsWith('gt.')) vysledek = vysledek.filter(r => String(r[order]) > v.slice(3));
          else if (v.startsWith('eq.')) vysledek = vysledek.filter(r => String(r[order]) === v.slice(3));
        }
        vysledek.sort((a, b) => String(a[order]).localeCompare(String(b[order])));
        const strana = vysledek.slice(0, limit);
        return route.fulfill({ status: 200, contentType: 'application/json',
          headers: { 'content-range': strana.length ? `0-${strana.length - 1}/${vysledek.length}` : `*/${vysledek.length}` },
          body: JSON.stringify(strana) });
      }
      let body = null;
      try { body = JSON.parse(request.postData() || 'null'); } catch (e) { body = null; }
      if (metoda === 'POST' || metoda === 'PATCH' || metoda === 'PUT') {
        const radky = (Array.isArray(body) ? body : [body]).filter(z => z && typeof z === 'object');
        for (const z of radky) {
          if (z.id === undefined) continue;
          const i = t.findIndex(x => String(x.id) === String(z.id));
          if (i >= 0) t[i] = Object.assign({}, t[i], z); else t.push(Object.assign({}, z));
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(radky) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
  };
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
    await page.addInitScript((uid) => {
      localStorage.setItem('etalon-ucet', JSON.stringify({ verze: 1, relace: {
        token: 'test-token', obnova: 'test-refresh', platnost: Date.now() + 3600000,
        mail: 'ucin@dsak.tech', uid, kdy: '2026-09-25' } }));
    }, UID);
    await page.goto(adresa);
    await page.waitForFunction(() => window.Etalon && window.Etalon.app, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.evaluate(() => { window.Etalon.data.nastav('uvidel', true); window.Etalon.app.prekresli(); });
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });

    // Zakázka s dlouhým názvem, zaplacenou a otevřenou fakturou. Vše jde do
    // dat přes veřejné API, ne přes vnitřní pole, aby se uložily a
    // stáhly stejnou cestou jako od člověka.
    const zalozeno = await page.evaluate(async (nazev) => {
      const D = window.Etalon.data;
      const id = D.novaZakazka({ klient: D.db.klienti[0].id, nazev, typ: 'Web', cena: 1000, odhad: 0 });
      const today = new Date().toISOString().slice(0, 10);
      D.zmen(d => { d.platby.push(
        { id: 'p1', zakazka: id, castka: 1000, vystaveno: today, zaplaceno: today },
        { id: 'p2', zakazka: id, castka: 2000, vystaveno: today, zaplaceno: null,
          splatnost: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) }
      ); });
      window.Etalon.app.jdi('zakazka', id);
      await new Promise(r => setTimeout(r, 400));
      await window.Etalon.sklad.odesliVse();
      return { id, nazev: D.zakazka(id).nazev };
    }, DLOHY_NAZEV);
    report.push('zakazka: ' + JSON.stringify({ id: zalozeno.id, delkaNazev: zalozeno.nazev.length }));
    if (zalozeno.nazev !== DLOHY_NAZEV) chyby.push('dlouhy nazev se neulozil v plne delte');

    // 1. Dlouhý název nerozbije rozvržení na žádné šířce.
    for (const [sirka, vyska] of [[320, 844], [390, 844], [1440, 900]]) {
      await page.setViewportSize({ width: sirka, height: vyska });
      await page.waitForTimeout(350);
      const mereni = await page.evaluate(() => {
        const v = document.querySelector('.view[data-view="zakazka"]');
        const plocha = v.querySelector('.stage');
        const pole = v.querySelector('[data-pole="nazev"]');
        // Vstup si svuj text posouva sám, to je prirodzenost pole, ne
        // rozpad razvrzeni. Meri se plocha a text, ktery se na ni kresli.
        const radky = Array.from(v.querySelectorAll('.row .k, .telo .telo span:first-child'));
        const orezany = radky.filter(e => e.scrollWidth - e.clientWidth > 1)
          .map(e => (e.textContent || '').slice(0, 30));
        return {
          preteceni: plocha.scrollWidth - plocha.clientWidth,
          orezany,
          poleDrziCelýNazev: pole.value.length,
          viditelny: pole.getClientRects().length > 0
        };
      });
      report.push(sirka + ': ' + JSON.stringify(mereni));
      if (mereni.preteceni > 1) chyby.push(sirka + ': plocha pretocena o ' + mereni.preteceni);
      if (mereni.orezany.length) chyby.push(sirka + ': orezany text ' + JSON.stringify(mereni.orezany));
      if (!mereni.viditelny) chyby.push(sirka + ': pole nazevu neni viditelne');
      if (mereni.poleDrziCelýNazev < 60) chyby.push(sirka + ': pole drzi jen ' + mereni.poleDrziCelýNazev + ' znaku');
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);

    // 2. Odkaz na klienta: řádek vede na správného klienta.
    const klient = await page.evaluate(async (jobId) => {
      const v = document.querySelector('.view[data-view="zakazka"]');
      const radek = v.querySelector('[data-p="jbKlient"] [data-go="klient"]');
      if (!radek) return { chybi: true };
      const id = radek.getAttribute('data-id');
      radek.click();
      await new Promise(r => setTimeout(r, 500));
      const c = document.querySelector('.view[data-view="klient-plus"]');
      const aktivni = document.querySelector('.view.on');
      const slot = c ? c.querySelector('[data-p="kpJmeno"]') : null;
      const note = c && Array.from(c.querySelectorAll('[data-p="kpProfil"] .row'))
        .find(row => row.querySelector('.k')?.textContent.trim() === 'Note');
      const open = c && c.querySelector('[data-p="kpOtevrene"]');
      const owed = open && Array.from(open.querySelectorAll('.row'))
        .find(row => row.querySelector('.k')?.textContent.trim() === 'Owed');
      return {
        id,
        pohled: aktivni ? aktivni.getAttribute('data-view') : null,
        otevrel: !!c && !c.hidden,
        jmeno: slot ? slot.textContent.trim() : null,
        hledany: window.Etalon.data.klient(id).jmeno,
        primaryContact: c && c.querySelector('[data-p="kpHlavniKontakt"]')?.textContent || '',
        note: note ? note.querySelector('.v')?.textContent.trim() : '',
        owed: owed ? owed.querySelector('.v')?.textContent.trim() : '',
        promiseAction: !!(c && c.querySelector('[data-akce="slib"]')),
        deleteAction: !!(c && c.querySelector('[data-akce="smazKlienta"].drzeni')),
        emailAction: !!(c && c.querySelector('[data-akce="crmEmail"]')),
        pipelineAction: !!(c && c.querySelector('[data-akce="crmPipeline"]')),
        activityAction: !!(c && c.querySelector('[data-akce="crmAktivita"]')),
        jobLink: !!(c && c.querySelector('[data-p="kpZakazky"] [data-go="zakazka"][data-id="' + jobId + '"]'))
      };
    }, zalozeno.id);
    report.push('klient: ' + JSON.stringify(klient));
    if (klient.chybi) chyby.push('na detailu neni radek s odkazem na klienta');
    else {
      if (klient.id !== 'k1') chyby.push('odkaz ukazuje na jineho klienta: ' + klient.id);
      if (klient.pohled !== 'klient-plus') chyby.push('legacy client route did not open klient-plus: ' + klient.pohled);
      if (!klient.otevrel) chyby.push('klik na klienta neotevrel obrazovku klienta');
      if (!String(klient.jmeno || '').includes('Klient')) chyby.push('obrazovka klienta ukazuje jine jmeno: ' + klient.jmeno);
      if (!klient.primaryContact.includes('kontakt')) chyby.push('workspace nezobrazuje primarni kontakt');
      if (!klient.note.includes('poznamka')) chyby.push('workspace nezobrazuje ulozenou poznamku');
      if (String(klient.owed || '').replace(/[^0-9]/g, '') !== '2000') chyby.push('workspace nezobrazuje otevrenou castku: ' + klient.owed);
      if (!klient.promiseAction) chyby.push('workspace nema akci Promise');
      if (!klient.deleteAction) chyby.push('workspace nema podrzenou akci Delete client');
      if (!klient.emailAction) chyby.push('workspace nema akci E-mail template');
      if (!klient.pipelineAction) chyby.push('workspace nema odkaz na Pipeline');
      if (!klient.activityAction) chyby.push('workspace nema akci Log activity');
      if (!klient.jobLink) chyby.push('zakazka z workspace neni klikaci odkaz');
    }

    // 3. Ovládání zachované na sjednoceném detailu.
    const klientskeAkce = await page.evaluate(async () => {
      const c = document.querySelector('.view[data-view="klient-plus"]');
      function nadpisPlochy() {
        const n = document.querySelector('#plocha-nadpis');
        const p = n && n.closest('.on');
        return p ? n.textContent.trim() : null;
      }
      c.querySelector('[data-akce="kpPrimaryContact"]').click();
      await new Promise(r => setTimeout(r, 250));
      const contactTitle = nadpisPlochy();
      const contactField = !!document.querySelector('#plocha .psaci');
      const cancelContact = document.querySelector('[data-zrus]');
      if (cancelContact) cancelContact.click();
      await new Promise(r => setTimeout(r, 350));
      c.querySelector('[data-akce="slib"]').click();
      await new Promise(r => setTimeout(r, 250));
      const promiseTitle = nadpisPlochy();
      const promiseField = !!document.querySelector('#plocha .psaci');
      const cancelPromise = document.querySelector('[data-zrus]');
      if (cancelPromise) cancelPromise.click();
      await new Promise(r => setTimeout(r, 350));
      const emailButton = c.querySelector('[data-akce="crmEmail"]');
      if (emailButton) emailButton.click();
      await new Promise(r => setTimeout(r, 250));
      const emailTitle = nadpisPlochy();
      const cancelEmail = document.querySelector('[data-zrus]');
      if (cancelEmail) cancelEmail.click();
      await new Promise(r => setTimeout(r, 350));
      const activityButton = c.querySelector('[data-akce="crmAktivita"]');
      if (activityButton) activityButton.click();
      await new Promise(r => setTimeout(r, 150));
      const activityFocused = document.activeElement?.getAttribute('data-pole') === 'dnText';
      const pipelineButton = c.querySelector('[data-akce="crmPipeline"]');
      if (pipelineButton) pipelineButton.click();
      await new Promise(r => setTimeout(r, 350));
      const pipelineView = document.querySelector('.view.on')?.getAttribute('data-view') || null;
      window.Etalon.app.jdi('klient', 'k1');
      await new Promise(r => setTimeout(r, 350));
      const detail = document.querySelector('.view.on');
      const deleteButton = detail && detail.querySelector('[data-akce="smazKlienta"]');
      if (deleteButton) deleteButton.click();
      await new Promise(r => setTimeout(r, 200));
      return {
        contactTitle, contactField, promiseTitle, promiseField, emailTitle,
        activityFocused, pipelineView,
        deleteKeepsClient: !!window.Etalon.data.klient('k1'),
        deleteOpenedConfirmation: !!nadpisPlochy()
      };
    });
    report.push('client actions: ' + JSON.stringify(klientskeAkce));
    if (klientskeAkce.contactTitle !== 'Contact' || !klientskeAkce.contactField)
      chyby.push('edit primary contact neotevrel vstup');
    if (!String(klientskeAkce.promiseTitle || '').includes('Promise') || !klientskeAkce.promiseField)
      chyby.push('Promise neotevrel vstup pro novy slib');
    if (klientskeAkce.emailTitle !== 'E-mail template') chyby.push('E-mail template neotevrel volbu sablony');
    if (!klientskeAkce.activityFocused) chyby.push('Log activity nezameril pole What was said');
    if (klientskeAkce.pipelineView !== 'pipeline') chyby.push('Pipeline neotevrel obrazovku pipeline');
    if (!klientskeAkce.deleteKeepsClient || klientskeAkce.deleteOpenedConfirmation)
      chyby.push('bez podrzeni se karta nesmi smazat ani otevrit potvrzeni');

    // Ověří zápis na server a reload. contact@example.test je vyhrazená
    // testovací adresa, skutečný účet se nepoužívá.
    const savedContact = await page.evaluate(async () => {
      const c = document.querySelector('.view[data-view="klient-plus"]');
      c.querySelector('[data-akce="kpPrimaryContact"]').click();
      await new Promise(r => setTimeout(r, 250));
      const field = document.querySelector('#plocha .psaci');
      field.value = 'kontakt@example.test';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      const save = document.querySelector('#plocha [data-ok]');
      if (save) save.click();
      await new Promise(r => setTimeout(r, 250));
      await window.Etalon.sklad.odesliVse();
      await new Promise(r => setTimeout(r, 150));
      const host = c.querySelector('[data-p="kpHlavniKontakt"]');
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host.querySelector('a')?.getAttribute('href') || null };
    });
    const storedClient = dvojice.tables.klienti.find(k => k.id === 'k1');
    report.push('primary contact save: ' + JSON.stringify({
      app: savedContact, server: storedClient && storedClient.kontakt
    }));
    if (!storedClient || storedClient.kontakt !== 'kontakt@example.test' ||
        savedContact.value !== 'kontakt@example.test' ||
        savedContact.href !== 'mailto:kontakt@example.test') {
      chyby.push('primary contact was not acknowledged by the mock server');
    }
    await page.reload();
    await page.waitForFunction(() => window.Etalon && window.Etalon.app &&
      window.Etalon.ucet && window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });
    await page.evaluate(() => window.Etalon.app.jdi('klient', 'k1'));
    await page.waitForFunction(() => document.querySelector('.view.on')?.dataset.view === 'klient-plus',
      null, { timeout: 5000 });
    const reloadedContact = await page.evaluate(() => {
      const host = document.querySelector('.view.on [data-p="kpHlavniKontakt"]');
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host && host.querySelector('a')?.getAttribute('href') || null };
    });
    report.push('primary contact reload: ' + JSON.stringify(reloadedContact));
    if (reloadedContact.value !== 'kontakt@example.test' ||
        reloadedContact.href !== 'mailto:kontakt@example.test') {
      chyby.push('primary contact did not survive reload');
    }
    const klientPoZpet = await page.evaluate(async () => {
      const zakazka = window.Etalon.data.zive()[0];
      window.Etalon.app.jdi('zakazka', zakazka.id);
      await new Promise(r => setTimeout(r, 400));
      window.Etalon.app.zpet();
      await new Promise(r => setTimeout(r, 400));
      const aktivni = document.querySelector('.view.on');
      return {
        pohled: aktivni && aktivni.dataset.view,
        jmeno: aktivni && aktivni.querySelector('[data-p="kpJmeno"]')?.textContent.trim() || ''
      };
    });
    report.push('client after Back: ' + JSON.stringify(klientPoZpet));
    if (klientPoZpet.pohled !== 'klient-plus' || !klientPoZpet.jmeno.includes('Klient')) {
      chyby.push('Back did not restore the same client workspace: ' + JSON.stringify(klientPoZpet));
    }

    // 4. Finance: zaplacená částka je na detailu vidět a Invoice nedělá
    //    mrtvý konec.
    const finance = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const z = D.zive()[0];
      window.Etalon.app.jdi('zakazka', z.id);
      await new Promise(r => setTimeout(r, 400));
      const v = document.querySelector('.view[data-view="zakazka"]');
      const zaplaceno = v.querySelector('[data-p="zaplacenoLbl"]').textContent;
      const tlacitko = v.querySelector('[data-akce="fakturovat"]');
      let poFakture = null;
      if (tlacitko) {
        tlacitko.click();
        await new Promise(r => setTimeout(r, 500));
        const po = document.querySelector('.view.on');
        poFakture = po ? po.getAttribute('data-view') : null;
      }
      window.Etalon.app.jdi('klient', 'k1');
      await new Promise(r => setTimeout(r, 400));
      // Both a legacy navigation id and a direct app call must resolve to
      // the canonical Client workspace, not the retired screen.
      const plachta = document.querySelector('#plocha-nadpis') &&
        document.querySelector('#plocha-nadpis').closest('.on');
      const k = document.querySelector('.view.on');
      const clientView = k ? k.getAttribute('data-view') : null;
      const spent = k && clientView === 'klient-plus'
        ? (k.querySelector('[data-p="kpUtratil"]') || {}).textContent.trim()
        : null;
      return { zaplaceno, poFakture, plachta: !!plachta && plachta.getClientRects().length > 0, clientView, spent };
    });
    report.push('finance: ' + JSON.stringify(finance));
    // Cislo formatuje D.cislo a mezerou, ktera neni   ani  , takze
    // se porovnava na cislice, ne na vzorec se znakem.
    const cislice = t => String(t || '').replace(/[^0-9]/g, '');
    if (cislice(finance.zaplaceno) !== '1000') chyby.push('detail neukazuje zaplacenou castku: ' + finance.zaplaceno);
    // Fakturace je slozena plocha nad Cash, ne vlastni obrazovka
    // (20-penize.js, Etalon.plochy.faktura): z detailu se rekne 'kasa' a
    // nad ni se otevre plachta. Mrtvý konec by byl jen jiny vysledek.
    if (finance.poFakture !== 'kasa') chyby.push('Invoice skoncil na jine obrazovce: ' + finance.poFakture);
    if (finance.clientView !== 'klient-plus') chyby.push('direct legacy navigation did not open klient-plus: ' + finance.clientView);
    if (!finance.plachta) chyby.push('Invoice neotevrel plachtu s fakturou');
    if (cislice(finance.spent) !== '1000') chyby.push('u klienta neni dohledatelne utraceno: ' + finance.spent);

    /* Apple, writing: "Provide clear next steps on any blank screens." and
       "An empty screen can be daunting if it isn't obvious what to do next,
       so guide people on actions they can take, and give them a button or
       link to do so if possible."

       The empty state is measured on a real one: a search that matches
       nothing, asked with a query built from the long job name so the name
       this file exists for cannot leak into the blank screen. Three things
       are read: there is an action a person can press, the title is short
       enough to read as a title, and the sentence under it says what to do
       rather than apologising for the void. */
    const prazdno = await page.evaluate(async () => {
      window.Etalon.app.jdi('hledani');
      await new Promise(r => setTimeout(r, 400));
      const pole = document.querySelector('.view[data-view="hledani"] [data-pole="dotaz"]');
      pole.value = 'Zakazka s velmi dlouhym nazvem, ktery nema vysledek';
      pole.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
      const videt = el => el.getClientRects().length > 0;
      const p = [...document.querySelectorAll('.view[data-view="hledani"] [data-p="nalezy"] .prazdno')]
        .filter(videt)[0];
      if (!p) return { chybi: true };
      const titulek = p.querySelector('b');
      const veta = [...p.children].filter(x => x !== titulek)
        .map(x => x.textContent.trim()).join(' ');
      return {
        titulek: titulek ? titulek.textContent.trim() : null,
        titulekDelka: titulek ? titulek.textContent.trim().length : 0,
        titulekRadku: titulek ? titulek.getClientRects().length : 0,
        vetaDelka: veta.length,
        akce: [...p.querySelectorAll('button, a[href], [role="button"]')]
          .filter(videt).map(x => (x.textContent || '').trim() || x.getAttribute('aria-label') || ''),
        text: p.textContent.replace(/\s+/g, ' ').trim().slice(0, 160)
      };
    });
    report.push('prazdny stav hledani: ' + JSON.stringify(prazdno));
    if (prazdno.chybi) chyby.push('hledani bez vysledku nezobrazilo prazdny stav');
    else {
      if (!prazdno.akce.length) chyby.push('prazdny stav nema akci: ' + JSON.stringify(prazdno));
      if (!prazdno.titulek || !prazdno.titulekDelka) chyby.push('prazdny stav nema titulek: ' + JSON.stringify(prazdno));
      if (prazdno.titulekDelka > 40) chyby.push('titulek prazdneho stavu ma ' + prazdno.titulekDelka + ' znaku: ' + prazdno.titulek);
      if (prazdno.titulekRadku > 1) chyby.push('titulek prazdneho stavu se zalamuje na ' + prazdno.titulekRadku + ' radky: ' + prazdno.titulek);
      if (prazdno.text.includes('Zakázka s velmi dlouhým názvem')) chyby.push('dlouhy nazev zakazky prosakl do prazdneho stavu: ' + prazdno.text);
    }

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
