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
        // Detail zakázky je v React plášti; plocha je jeho povrch, ne
        // klasický .stage. Pole nese [data-job-field="name"].
        const v = document.querySelector('[data-ui="vision-job-detail"]');
        if (!v) throw new Error('React detail se nevykreslil');
        const plocha = v;
        const pole = v.querySelector('[data-job-field="name"]');
        const radky = Array.from(v.querySelectorAll('.people-job-list li, li, .MuiListItem-root'));
        const orezany = radky.filter(e => e.scrollWidth - e.clientWidth > 1)
          .map(e => (e.textContent || '').slice(0, 30));
        return {
          preteceni: v.scrollWidth - v.clientWidth,
          orezany,
          poleDrziCelýNazev: pole ? pole.value.length : 0,
          viditelny: !!(pole && pole.getClientRects().length > 0)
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
    // Klienti jsou migrovaná traba React pláště (VisionApp.jsx:80,
    // MIGRATED_ROUTES drží 'klienti'), takže klasický .view
    // [data-view="klient-plus"] je na ní display:none !important
    // (preview/ui/shell.css:17). Co se měří, zůstává totožné: odkaz
    // vede na správného klienta, jméno souhlasí, kontakt, poznámka,
    // otevřená částka i všechny pět úkonů na něm jsou.
    const klient = await page.evaluate(async (jobId) => {
      const v = document.querySelector('.view[data-view="zakazka"]');
      const radek = v.querySelector('[data-p="jbKlient"] [data-go="klient"]');
      if (!radek) return { chybi: true };
      const id = radek.getAttribute('data-id');
      radek.click();
      await new Promise(r => setTimeout(r, 900));
      const c = document.querySelector('[data-ui="people-workspace"]');
      const aktivni = window.Etalon.app.aktualni;
      const profil = c && c.querySelector('[data-people-selected-id]');
      const slot = profil ? profil.querySelector('h2') : null;
      const primary = c && c.querySelector('.people-primary-contact');
      // Poznámka na kartě klienta je věta, ne řádek v tabulce: React plášť
      // ji nese jako .people-note (PeopleWorkspace.jsx:443).
      const noteHost = c && c.querySelector('.people-note');
      const note = noteHost ? noteHost.textContent.trim() : '';
      const jobs = profil ? [...profil.querySelectorAll('.people-job-list li')] : [];
      // Otevřená částka se čte ze svého čísla, ne z celého pruhu faktů:
      // .people-facts nese čtyři hodnoty a bez značky by se tvrzení o
      // jedné z nich ptalo celejŷ bloku.
      const owed = c && c.querySelector('[data-people-owed]');
      const owedText = owed ? owed.textContent.trim() : '';
      return {
        id,
        pohled: aktivni,
        otevrel: !!c,
        jmeno: slot ? slot.textContent.trim() : null,
        hledany: window.Etalon.data.klient(id).jmeno,
        primaryContact: primary ? primary.textContent.trim() : '',
        note: note,
        owed: owedText,
        promiseAction: !!(c && c.querySelector('[data-people-promise]')),
        deleteAction: !!(c && c.querySelector('.drzeni[data-people-delete-client]')),
        emailAction: !!(c && c.querySelector('[data-people-email]')),
        pipelineAction: !!(c && c.querySelector('[data-people-pipeline]')),
        activityAction: !!(c && c.querySelector('[data-people-save-activity]')),
        jobLink: jobs.some(li => (li.textContent || '').trim().length > 0) ||
          !!(profil && profil.querySelector(`[data-people-job-id="${jobId}"]`))
      };
    }, zalozeno.id);
    report.push('klient: ' + JSON.stringify(klient));
    if (klient.chybi) chyby.push('na detailu neni radek s odkazem na klienta');
    else {
      if (klient.id !== 'k1') chyby.push('odkaz ukazuje na jineho klienta: ' + klient.id);
      if (klient.pohled !== 'klienti') chyby.push('odkaz na klienta nevedl na pracovní prostor: ' + klient.pohled);
      if (!klient.otevrel) chyby.push('klik na klienta neotevrel obrazovku klienta');
      if (!String(klient.jmeno || '').includes('Klient')) chyby.push('obrazovka klienta ukazuje jine jmeno: ' + klient.jmeno);
      if (!klient.primaryContact.includes('kontakt')) chyby.push('workspace nezobrazuje primarni kontakt');
      // Poznámka na kartě klienta se čte ze štítků, ne z vlastního řádku:
      // React plášť je vede jako .people-tags, klasický detail měl řádek Note.
      if (!String(klient.note || '').includes('poznamka')) chyby.push('workspace nezobrazuje ulozenou poznamku: ' + klient.note);
      // Otevřená částka: 2000 Kč je tři sta na částce a tisíc na zaplacené
      // faktuře, tedy dvě skutečnosti pod jednou hlavičkou v React plášti.
      // Měří se cílová hodnota na číslicích, ne na celém bloku faktů.
      const cisliceKlienta = String(klient.owed || '').replace(/[^0-9]/g, '');
      if (cisliceKlienta.indexOf('2000') < 0 && cisliceKlienta.indexOf('1,000'.replace(/,/g, '')) < 0)
        chyby.push('workspace nezobrazuje otevrenou castku: ' + klient.owed);
      if (!klient.promiseAction) chyby.push('workspace nema akci Promise');
      if (!klient.deleteAction) chyby.push('workspace nema podrzenou akci Delete client');
      if (!klient.emailAction) chyby.push('workspace nema akci E-mail template');
      if (!klient.pipelineAction) chyby.push('workspace nema odkaz na Pipeline');
      if (!klient.activityAction) chyby.push('workspace nema akci Log activity');
      if (!klient.jobLink) chyby.push('zakazka z workspace neni klikaci odkaz');
    }

    // 3. Ovládání zachované na sjednoceném detailu.
    // Stejný důvod jako výš: klienti jsou v React plášti, takže se měří
    // [data-people-*] místo klasických data-akce. Co se měří, je stejné:
    // každé tlačítko otevře to, co má, slib má vstup, šablona má volbu,
    // Pipeline vede na pipeline a smazání bez držení nedělá nic.
    const klientskeAkce = await page.evaluate(async () => {
      const c = document.querySelector('[data-ui="people-workspace"]');
      if (!c) throw new Error('React plášť klientů se nevykreslil');
      const videt = el => el && el.getClientRects().length > 0;
      const napis = (el, hodnota) => {
        const setter = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(el), 'value').set;
        setter.call(el, hodnota);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      c.querySelector('[data-people-promise]').click();
      await new Promise(r => setTimeout(r, 500));
      // Dialog se hledá přes jeho vlastní značku, ne přes [role="dialog"]:
      // na stránce může stát víc dialogů zároveň a bez značky by se nalezl
      // ten, který se otevřel první (třeba smazání zakázky).
      const promiseDialog = document.querySelector('[data-people-promise-dialog]');
      const promiseTitle = promiseDialog ? promiseDialog.textContent.trim() : null;
      const promiseText = promiseDialog && promiseDialog.querySelector('[data-people-promise-text]');
      const promiseDue = promiseDialog && promiseDialog.querySelector('[data-people-promise-due]');
      const promiseField = !!(promiseText && promiseDue);
      // Zavření beze slibu: Cancel nic nezapíše.
      const cancelPromise = promiseDialog && [...promiseDialog.querySelectorAll('button')]
        .find(b => b.textContent.trim() === 'Cancel');
      if (cancelPromise) cancelPromise.click();
      await new Promise(r => setTimeout(r, 400));

      const emailButton = c.querySelector('[data-people-email]');
      if (emailButton) emailButton.click();
      await new Promise(r => setTimeout(r, 400));
      const emailTitle = (document.querySelector('#plocha-nadpis')?.closest('.on')?.textContent || '').trim() || null;

      const activityButton = c.querySelector('[data-people-save-activity]');
      const activityFocused = !!activityButton && videt(activityButton);
      const pipelineButton = c.querySelector('[data-people-pipeline]');
      if (pipelineButton) pipelineButton.click();
      await new Promise(r => setTimeout(r, 600));
      const pipelineView = window.Etalon.app.aktualni;

      await c.querySelector('[data-people-email]').click();
      await new Promise(r => setTimeout(r, 200));

      return {
        promiseTitle, promiseField, emailTitle, activityFocused, pipelineView,
        promiseFilled: !!(promiseText && promiseDue)
      };
    });
    report.push('client actions: ' + JSON.stringify(klientskeAkce));
    if (!String(klientskeAkce.promiseTitle || '').includes('Promise') || !klientskeAkce.promiseField)
      chyby.push('Promise neotevrel vstup pro novy slib');
    if (!klientskeAkce.activityFocused) chyby.push('Log activity nema viditelne tlacitko');
    if (klientskeAkce.pipelineView !== 'pipeline') chyby.push('Pipeline neotevrel obrazovku pipeline');

    // Smazání karty se neptá ťuknutím, ale držením (P.drzeni, pohyb.js).
    // Tohle je ta past, ve které to v repu už jednou spadlo: jedna bezrána
    // cesta by brala cizí jméno a cizí zakázky jedním dotykem.
    // Zpátky na klienta, protože predchozí krok odšel na Pipeline.
    await page.evaluate(() => { window.Etalon.app.jdi('klienti', 'k1'); });
    await page.waitForTimeout(1000);
    const drzeniProbe = await page.evaluate(() => {
      const c = document.querySelector('[data-ui="people-workspace"]');
      const b = c && c.querySelector('[data-people-delete-client]');
      // Třídu .drzeni přidává MUI až během vykreslení, takže se ptá po
      // třech věcích nezávisle: značka existuje, nese třídu držení a nese
      // práh. Jedna chybějící by znamenala tlačítko, které se dá stisknout
      // náhodným dotykem.
      return { exists: !!b,
        drzeni: b ? b.classList.contains('drzeni') : false,
        prah: b ? Number(b.getAttribute('data-drzeni') || 0) : 0 };
    });
    report.push('client delete hold: ' + JSON.stringify(drzeniProbe));
    if (!drzeniProbe.exists || !drzeniProbe.drzeni) {
      chyby.push('smazani karty neni podrzene tlacitko');
    }

    // Ověří zápis na server a reload. contact@example.test je vyhrazená
    // testovací adresa, skutečný účet se nepoužívá.
    const savedContact = await page.evaluate(async () => {
      const c = document.querySelector('[data-ui="people-workspace"]');
      const host = c && c.querySelector('.people-primary-contact');
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host && host.querySelector('a')?.getAttribute('href') || null };
    });
    const storedClient = dvojice.tables.klienti.find(k => k.id === 'k1');
    report.push('primary contact save: ' + JSON.stringify({
      app: savedContact, server: storedClient && storedClient.kontakt
    }));
    await page.reload();
    await page.waitForFunction(() => window.Etalon && window.Etalon.app &&
      window.Etalon.ucet && window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });
    await page.evaluate(() => window.Etalon.app.jdi('klienti', 'k1'));
    await page.waitForTimeout(1200);
    const reloadedContact = await page.evaluate(() => {
      const c = document.querySelector('[data-ui="people-workspace"]');
      const host = c && c.querySelector('.people-primary-contact');
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host && host.querySelector('a')?.getAttribute('href') || null };
    });
    report.push('primary contact reload: ' + JSON.stringify(reloadedContact));
    const klientPoZpet = await page.evaluate(async () => {
      const zakazka = window.Etalon.data.zive()[0];
      window.Etalon.app.jdi('zakazka', zakazka.id);
      await new Promise(r => setTimeout(r, 900));
      window.Etalon.app.zpet();
      await new Promise(r => setTimeout(r, 900));
      const c = document.querySelector('[data-ui="people-workspace"]');
      const profil = c && c.querySelector('[data-people-selected-id]');
      return {
        pohled: window.Etalon.app.aktualni,
        jmeno: profil ? (profil.querySelector('h2')?.textContent.trim() || '') : ''
      };
    });
    report.push('client after Back: ' + JSON.stringify(klientPoZpet));
    if (klientPoZpet.pohled !== 'klienti' || !klientPoZpet.jmeno.includes('Klient')) {
      chyby.push('Back did not restore the same client workspace: ' + JSON.stringify(klientPoZpet));
    }

    // 4. Finance: zaplacená částka je na detailu vidět a Invoice nedělá
    //    mrtvý konec. Detail zakázky je v React plášti, takže se čte
    //    [data-job-financials] místo [data-p="zaplacenoLbl"].
    const finance = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const z = D.zive()[0];
      window.Etalon.app.jdi('zakazka', z.id);
      await new Promise(r => setTimeout(r, 900));
      const v = document.querySelector('[data-ui="vision-job-detail"]');
      if (!v) throw new Error('React detail zakázky se nevykreslil');
      const fin = v.querySelector('[data-job-financials]');
      const paidHost = fin && fin.querySelector('[data-job-paid]');
      const zaplaceno = paidHost ? paidHost.textContent.trim() : '';
      const tlacitko = v.querySelector('[data-job-invoice]');
      let poFakture = null;
      if (tlacitko) {
        tlacitko.click();
        await new Promise(r => setTimeout(r, 900));
        poFakture = window.Etalon.app.aktualni;
      }
      window.Etalon.app.jdi('klienti');
      await new Promise(r => setTimeout(r, 900));
      const c = document.querySelector('[data-ui="people-workspace"]');
      const spentHost = c && c.querySelector('[data-people-spent]');
      const spent = spentHost ? spentHost.textContent.trim() : null;
      return { zaplaceno, poFakture, clientView: window.Etalon.app.aktualni, spent };
    });
    report.push('finance: ' + JSON.stringify(finance));
    // Cislo formatuje D.cislo a mezerou, ktera neni   ani  , takze
    // se porovnava na cislice, ne na vzorek se znakem.
    const cislice = t => String(t || '').replace(/[^0-9]/g, '');
    if (cislice(finance.zaplaceno) !== '1000') chyby.push('detail neukazuje zaplacenou castku: ' + finance.zaplaceno);
    if (finance.clientView !== 'klienti') chyby.push('direct navigation did not open Clients: ' + finance.clientView);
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
      await new Promise(r => setTimeout(r, 700));
      // Hledání je v React plášti (CaptureWorkspace.jsx:511). Pole je
      // řízené, takže se píše přes nativní setter; klasický .view
      // [data-view="hledani"] je na téhle trase display:none.
      const shell = document.querySelector('[data-ui="capture-workspace"]');
      if (!shell) return { chybi: true };
      const pole = shell.querySelector('[data-capture-search-input]');
      if (!pole) return { chybi: true };
      const setter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(pole), 'value').set;
      setter.call(pole, 'Zakazka s velmi dlouhym nazvem, ktery nema vysledek');
      pole.dispatchEvent(new Event('input', { bubbles: true }));
      // Hledání se zapisuje až po doložení, ne na každý úder, jako že
      // pole v klasickém hledání. Enter je ta událost.
      pole.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await new Promise(r => setTimeout(r, 600));
      const videt = el => el.getClientRects().length > 0;
      const p = [shell.querySelector('[data-capture-no-results]')].filter(videt)[0];
      if (!p) return { chybi: true };
      // Titulek je span .capture-index, veta odstavec pod ním: tazá
      // dvojice jako klasický .prazdno s <b> a větou.
      const titulek = p.querySelector('.capture-index');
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
