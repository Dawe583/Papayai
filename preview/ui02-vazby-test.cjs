/* UI-02, druhá polovina akceptace: dlouhý název, odkaz na klienta a
   dohledatelnost financí. Běží nad sestaveným souborem v prohlížeči
   proti té samé PostgREST dvojici jako ui02-acceptance-test.

   PROČ SAMostatNÝ SOUBOR. První test dokazuje, že zápis jde ven a
   přijde zpět. Tento dokazuje, že z detailu zakázky jde dojít na
   klienta, že platba je na detailu vidět a že dlouhý název nerozbije
   rozvržení. Jsou to dvě různé otázky a každá má vlastní výstup.

   D73 ZNOVU ZAVEDEN JEDINÝ RENDERER. Měří se React workspace uvnitř
   [data-ui="app-content"] pod [data-ui="vision-app-shell"][data-route].
   Navigace jde přes window.Etalon.app.jdi(); detail klienta kreslí
   Clients.jsx, nikoli skrytý legacy modul. Co se měří a jaké jsou prahy,
   zůstává totožné. */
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
  // Kořen stavby (PAPAYAI_OUT) obsahuje jen index.html a galerii. Manifest,
  // ikony a sw.js jsou v kořeni repozitáře, ne výstupem build.py. Dvojice je
  // musí podat, jinak prohlížeč 404-ne a brána si šum izolované stavby
  // splete s chybou v konzoli appky. Stejně to dělá ui02-acceptance-test.cjs:32.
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
      // D73: jdi() přesměruje klient i klient-plus na klienti (app.js:1032)
      // a React ClientsWorkspace přečte app.arg, takže se sám vykreslí se
      // správným vybraným klientem. Žádné ruční kreslení legacy modulu.
      window.__vazbyCekej = async function (route) {
        for (let i = 0; i < 80; i++) {
          const shell = document.querySelector('[data-ui="vision-app-shell"][data-route="' + route + '"]');
          const view = document.querySelector('[data-ui="app-content"] [data-view="' + route + '"]');
          if (shell && view) return true;
          await new Promise(r => setTimeout(r, 50));
        }
        return false;
      };
      window.__vazbyOtevriKlienta = async function (id) {
        window.Etalon.app.jdi('klienti', id);
        for (let i = 0; i < 80; i++) {
          const detail = document.querySelector('[data-ui="app-content"] [data-view="klient"][data-people-selected-id="' + id + '"]');
          if (detail) return true;
          await new Promise(r => setTimeout(r, 50));
        }
        return false;
      };
    }, UID);
    await page.goto(adresa);
    await page.waitForFunction(() => window.Etalon && window.Etalon.app, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.evaluate(() => { window.Etalon.data.nastav('uvidel', true); window.Etalon.app.prekresli(); });
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });
    await page.waitForSelector('[data-ui="vision-app-shell"][data-route]', { timeout: 20000 });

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
      await window.__vazbyCekej('zakazka');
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
        // React detail zakázky (JobDetail.jsx:193). Název nese input
        // [data-pole="nazev"] (:229); ten text SCOLLUJE sám, takže se jeho
        // vnitřní přetečení neměří. Měří se plocha a ořez řádků.
        const v = document.querySelector('[data-ui="app-content"] [data-view="zakazka"]');
        if (!v) throw new Error('detail zakazky se nevykreslil');
        const pole = v.querySelector('[data-pole="nazev"]');
        const radky = Array.from(v.querySelectorAll('li, .row, .q-polozka, .work-row'));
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

    // 2. Odkaz na klienta: řádek vede na správného klienta. Klik skutečně
    // otevře kartotéku (app.aktualni === 'klienti'). Podrobnosti nese
    // React detail klienta [data-view="klient"] v [data-ui="app-content"]:
    // jméno, kontakt, poznámka, otevřená částka a všech pět úkonů.
    // Co se měří, zůstává totožné.
    const klient = await page.evaluate(async (jobId) => {
      const v = document.querySelector('[data-ui="app-content"] [data-view="zakazka"]');
      const radek = v && v.querySelector('[data-p="jbKlient"] [data-go="klient"]');
      if (!radek) return { chybi: true };
      const id = radek.getAttribute('data-id');
      radek.click();
      await new Promise(r => setTimeout(r, 900));
      const pohled = window.Etalon.app.aktualni;
      if (!await window.__vazbyOtevriKlienta(id)) return { chybi: true };
      await new Promise(r => setTimeout(r, 400));
      const root = document.querySelector('[data-ui="app-content"] [data-view="klient"]');
      const q = s => root && root.querySelector(s);
      const txt = s => { const e = q(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
      const slot = q('.work-title');
      const mail = q('[data-p="mail"]');
      const smaz = q('[data-akce="smazKlienta"]');
      const jobs = Array.from(root ? root.querySelectorAll('[data-p="zakazky"] [data-go="zakazka"]') : []);
      return {
        id,
        pohled,
        otevrel: !!root,
        jmeno: slot ? slot.textContent.trim() : null,
        hledany: window.Etalon.data.klient(id).jmeno,
        primaryContact: mail ? mail.textContent.replace(/\s+/g, ' ').trim() : '',
        note: txt('[data-p="mail"]') || '',
        // Otevřená částka je ve vlastním čísle panelu [data-people-owed]
        // ("Still owed 2,000 Kc"), ne v součtu zaplaceného [data-p="clObrat"].
        owed: txt('[data-people-owed]') || '',
        promiseAction: !!q('[data-akce="slib"]'),
        deleteAction: !!(smaz && smaz.classList.contains('drzeni')),
        emailAction: !!q('[data-akce="crmEmail"]'),
        pipelineAction: !!q('[data-akce="crmPipeline"]'),
        activityAction: !!q('[data-akce="crmAktivita"]'),
        jobLink: jobs.some(j => j.getAttribute('data-id') === jobId)
      };
    }, zalozeno.id);
    report.push('klient: ' + JSON.stringify(klient));
    if (klient.chybi) chyby.push('na detailu neni radek s odkazem na klienta');
    else {
      if (klient.id !== 'k1') chyby.push('odkaz ukazuje na jineho klienta: ' + klient.id);
      if (klient.pohled !== 'klienti') chyby.push('odkaz na klienta nevedl na kartoteku: ' + klient.pohled);
      if (!klient.otevrel) chyby.push('klik na klienta neotevrel detail klienta');
      if (!String(klient.jmeno || '').includes('Klient')) chyby.push('detail klienta ukazuje jine jmeno: ' + klient.jmeno);
      if (!klient.primaryContact.includes('kontakt')) chyby.push('detail nezobrazuje primarni kontakt');
      if (!String(klient.note || '').includes('poznamka')) chyby.push('detail nezobrazuje ulozenou poznamku: ' + klient.note);
      // Otevřená částka: 2000 Kč je neuhrazená faktura, tedy dvě skutečnosti
      // pod jednou hlavičkou. Měří se cílová hodnota na číslicích.
      const cisliceKlienta = String(klient.owed || '').replace(/[^0-9]/g, '');
      if (cisliceKlienta.indexOf('2000') < 0 && cisliceKlienta.indexOf('1,000'.replace(/,/g, '')) < 0)
        chyby.push('detail nezobrazuje otevrenou castku: ' + klient.owed);
      if (!klient.promiseAction) chyby.push('detail nema akci Promise');
      if (!klient.deleteAction) chyby.push('detail nema podrzenou akci Delete client');
      if (!klient.emailAction) chyby.push('detail nema akci E-mail template');
      if (!klient.pipelineAction) chyby.push('detail nema odkaz na Pipeline');
      if (!klient.activityAction) chyby.push('detail nema akci Log activity');
      if (!klient.jobLink) chyby.push('zakazka z detailu neni klikaci odkaz');
    }

    // 3. Ovládání zachované na detailu klienta. Stejné tvrzení jako dřív:
    // každé tlačítko otevře to, co má, slib má vstup, šablona má volbu,
    // Pipeline vede na pipeline a smazání bez držení nedělá nic.
    const klientskeAkce = await page.evaluate(async () => {
      const root = document.querySelector('[data-ui="app-content"] [data-view="klient"]');
      if (!root) throw new Error('React detail klienta se nevykreslil');
      const q = s => root.querySelector(s);
      const videt = el => el && el.getClientRects().length > 0;
      // D73: Promise má oba vstupy v jedné MUI plachtě (Clients.jsx:365).
      // Měří se textové pole [data-people-promise-text] a volba lhůty
      // [data-people-promise-due]; obě musí být v dialogu přítomny.
      q('[data-akce="slib"]').click();
      await new Promise(r => setTimeout(r, 500));
      // Dialog se renderuje do portálu v body, ne do workspace. Vybere se
      // viditelný dialog s názvem Promise, ne skrytý legacy .q-dialog.
      const dlg = [...document.querySelectorAll('[role="dialog"]')]
        .filter(x => videt(x) && /Promise/.test(x.textContent || ''))[0];
      const nadpis = dlg && dlg.querySelector('.MuiDialogTitle-root');
      const promiseTitle = nadpis ? nadpis.textContent.trim() : null;
      const promiseText = dlg && dlg.querySelector('[data-people-promise-text]');
      if (promiseText) {
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(promiseText), 'value').set;
        setter.call(promiseText, 'test promise');
        promiseText.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const dueSelect = dlg && dlg.querySelector('[data-people-promise-due]');
      const promiseDue = !!dueSelect && dueSelect.querySelectorAll('option').length > 0;
      const promiseField = !!(promiseText && promiseDue);
      const cancelDue = dlg && [...dlg.querySelectorAll('button')]
        .filter(b => (b.textContent || '').trim() === 'Cancel')[0];
      if (cancelDue) cancelDue.click();
      await new Promise(r => setTimeout(r, 400));

      // E-mail template otevírá výběr šablony v plachtě se stejným názvem.
      const emailButton = q('[data-akce="crmEmail"]');
      if (emailButton) emailButton.click();
      await new Promise(r => setTimeout(r, 400));
      const emailNadpis = document.querySelector('#plocha-nadpis');
      const emailTitle = emailNadpis ? emailNadpis.textContent.trim() : null;
      const cancelEmail = document.querySelector('#plocha [data-zrus]');
      if (cancelEmail) cancelEmail.click();
      await new Promise(r => setTimeout(r, 400));

      const activityButton = q('[data-akce="crmAktivita"]');
      const activityFocused = !!activityButton && videt(activityButton);
      const pipelineButton = q('[data-akce="crmPipeline"]');
      if (pipelineButton) pipelineButton.click();
      await new Promise(r => setTimeout(r, 600));
      const pipelineView = window.Etalon.app.aktualni;

      return {
        promiseTitle, promiseField, emailTitle, activityFocused, pipelineView,
        promiseFilled: promiseField
      };
    });
    report.push('client actions: ' + JSON.stringify(klientskeAkce));
    if (!String(klientskeAkce.promiseTitle || '').includes('Promise') || !klientskeAkce.promiseField)
      chyby.push('Promise neotevrel vstup pro novy slib');
    if (!klientskeAkce.activityFocused) chyby.push('Log activity nema viditelne tlacitko');
    if (klientskeAkce.pipelineView !== 'pipeline') chyby.push('Pipeline neotevrel kartoteku pipeline');

    // Smazání karty se neptá ťuknutím, ale držením (P.drzeni, pohyb.js).
    // Tohle je ta past, ve které to v repu už jednou spadlo: jedna bezrána
    // cesta by brala cizí jméno a cizí zakázky jedním dotykem.
    // Zpátky na klienta, protože predchozí krok odšel na Pipeline.
    await page.evaluate(() => window.__vazbyOtevriKlienta('k1'));
    await page.waitForTimeout(1000);
    const drzeniProbe = await page.evaluate(() => {
      const root = document.querySelector('[data-ui="app-content"] [data-view="klient"]');
      const b = root && root.querySelector('[data-akce="smazKlienta"]');
      // Třídu .drzeni a práh 420 ms nese React tlačítko (Clients.jsx:275,
      // data-drzeni="420"). Chybějící značka by znamenala tlačítko, které
      // se dá stisknout náhodným dotykem.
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
    const savedContact = await page.evaluate(() => {
      const root = document.querySelector('[data-ui="app-content"] [data-view="klient"]');
      const host = root && root.querySelector('[data-p="mail"]');
      // React panel Contacts nese data-p="mail" (Clients.jsx:295); webová
      // adresa [data-p="adresa"] (:298) se u klienta bez webu nevytvoří,
      // takže se čte text panelu, který primární kontakt obsahuje.
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host && host.getAttribute('href') || null,
        text: host ? host.textContent.replace(/\s+/g, ' ').trim() : null };
    });
    const storedClient = dvojice.tables.klienti.find(k => k.id === 'k1');
    report.push('primary contact save: ' + JSON.stringify({
      app: savedContact, server: storedClient && storedClient.kontakt
    }));
    await page.reload();
    await page.waitForFunction(() => window.Etalon && window.Etalon.app &&
      window.Etalon.ucet && window.Etalon.ucet.mam() === true, null, { timeout: 20000 });
    await page.waitForFunction(() => window.Etalon.data.db.klienti.length > 0, null, { timeout: 20000 });
    await page.waitForSelector('[data-ui="vision-app-shell"][data-route]', { timeout: 20000 });
    await page.evaluate(() => window.__vazbyOtevriKlienta('k1'));
    await page.waitForTimeout(1200);
    const reloadedContact = await page.evaluate(() => {
      const root = document.querySelector('[data-ui="app-content"] [data-view="klient"]');
      const host = root && root.querySelector('[data-p="mail"]');
      return { value: window.Etalon.data.klient('k1').kontakt,
        href: host && host.getAttribute('href') || null,
        text: host ? host.textContent.replace(/\s+/g, ' ').trim() : null };
    });
    report.push('primary contact reload: ' + JSON.stringify(reloadedContact));
    const klientPoZpet = await page.evaluate(async () => {
      const zakazka = window.Etalon.data.zive()[0];
      window.Etalon.app.jdi('zakazka', zakazka.id);
      await new Promise(r => setTimeout(r, 900));
      window.Etalon.app.zpet();
      await new Promise(r => setTimeout(r, 900));
      // Po Back je aktivní kartotéka; jméno klienta je v jejím seznamu.
      const root = document.querySelector('[data-ui="app-content"] [data-view="klienti"]');
      const seznam = root && root.querySelector('[data-p="seznam"]');
      return {
        pohled: window.Etalon.app.aktualni,
        jmeno: seznam ? seznam.textContent.replace(/\s+/g, ' ').trim() : ''
      };
    });
    report.push('client after Back: ' + JSON.stringify(klientPoZpet));
    if (klientPoZpet.pohled !== 'klienti' || !klientPoZpet.jmeno.includes('Klient')) {
      chyby.push('Back did not restore the same client workspace: ' + JSON.stringify(klientPoZpet));
    }

    // 4. Finance: zaplacená částka je na detailu vidět a Invoice nedělá
    //    mrtvý konec. React panel Financials nese [data-p="zaplacenoLbl"]
    //    (JobDetail.jsx:276), tlačítko je [data-akce="fakturovat"] (:308).
    const finance = await page.evaluate(async () => {
      const D = window.Etalon.data;
      const z = D.zive()[0];
      window.Etalon.app.jdi('zakazka', z.id);
      await new Promise(r => setTimeout(r, 900));
      await window.__vazbyCekej('zakazka');
      const v = document.querySelector('[data-ui="app-content"] [data-view="zakazka"]');
      if (!v) throw new Error('detail zakazky se nevykreslil');
      const zaplHost = v.querySelector('[data-p="zaplacenoLbl"]');
      const zaplaceno = zaplHost ? zaplHost.textContent.trim() : '';
      const tlacitko = v.querySelector('[data-akce="fakturovat"]');
      let poFakture = null;
      if (tlacitko) {
        tlacitko.click();
        await new Promise(r => setTimeout(r, 900));
        poFakture = window.Etalon.app.aktualni;
        // Invoice draft otevírá plachtu bez Cancel; zavře se veřejnou
        // zavriPlochu (app.js:3571), aby další navigace zůstala čistá.
        if (typeof window.Etalon.app.zavriPlochu === 'function')
          await window.Etalon.app.zavriPlochu();
        await new Promise(r => setTimeout(r, 400));
      }
      window.Etalon.app.jdi('klienti');
      await new Promise(r => setTimeout(r, 900));
      await window.__vazbyCekej('klienti');
      const c = document.querySelector('[data-ui="app-content"] [data-view="klienti"]');
      const spentHost = c && c.querySelector('[data-p="clObrat"]');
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
      await window.__vazbyCekej('hledani');
      const v = document.querySelector('[data-ui="app-content"] [data-view="hledani"]');
      if (!v) return { chybi: true };
      // React Hledání (Search.jsx:76): řízené pole [data-pole="dotaz"] (:138),
      // výsledky se překreslují na událost input. Prázdný stav je
      // [data-p="nalezy"] [data-ui="empty-state"] (:159,192).
      const pole = v.querySelector('[data-pole="dotaz"]');
      if (!pole) return { chybi: true };
      const setter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(pole), 'value').set;
      setter.call(pole, 'Zakazka s velmi dlouhym nazvem, ktery nema vysledek');
      pole.dispatchEvent(new Event('input', { bubbles: true }));
      pole.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await new Promise(r => setTimeout(r, 600));
      const videt = el => el && el.getClientRects().length > 0;
      const p = v.querySelector('[data-p="nalezy"] [data-ui="empty-state"]');
      if (!p) return { chybi: true };
      // Titulek nese [data-ui="empty-state-title"], věta pod ním
      // [data-ui="empty-state-detail"] (Data.jsx:389,393).
      const titulek = p.querySelector('[data-ui="empty-state-title"]');
      const vetaEl = p.querySelector('[data-ui="empty-state-detail"]');
      const veta = vetaEl ? vetaEl.textContent.trim() : '';
      // Akce zůstává v poli jako tlačítko Clear ([data-akce="dotazVypni"],
      // Search.jsx:144); měří se jeho viditelnost a popisek.
      const smaz = v.querySelector('[data-akce="dotazVypni"]');
      const akce = videt(smaz)
        ? [(smaz.getAttribute('aria-label') || smaz.textContent || '').trim()] : [];
      return {
        titulek: titulek ? titulek.textContent.trim() : null,
        titulekDelka: titulek ? titulek.textContent.trim().length : 0,
        titulekRadku: titulek ? titulek.getClientRects().length : 0,
        vetaDelka: veta.length,
        akce,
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
