/* Čtení skutečného modulu nad existujícím SEO vzorkem. Bez DOM, sítě,
   nových obchodních identit a zápisů do dat. Součást seo/nasucho.js. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { webcrypto } = require('crypto');
const { otisk } = require('./spolecne');

async function overUi({ navrh, hosty, overit }) {
  const zdroj = fs.readFileSync(path.join(__dirname, '../preview/moduly/41-seo.js'), 'utf8');
  const host = hosty.find((h) => {
    const w = navrh.weby.find((x) => x.otisk === otisk(h));
    return w && w.nalezy.length === 30;
  });
  let web = JSON.parse(JSON.stringify(navrh.weby.find((w) => w.otisk === otisk(host))));
  let cteni = { kdy: navrh.vzniklo, weby: [web] };
  const klient = { id: '0', jmeno: 'Client', web: 'https://' + host };
  let prekresleni = 0;
  const data = {
    db: { klienti: [klient] }, klient: (id) => id === klient.id ? klient : null,
    webKlienta: (v) => v || '', DEN: 86400000,
    dnes: () => new Date(navrh.vzniklo + 'T00:00:00Z'),
    zDne: (v) => new Date(v + 'T00:00:00Z'),
  };
  const window = { crypto: webcrypto, TextEncoder, navigator: { onLine: true },
    addEventListener: () => {},
    Etalon: { data, obrazovky: {}, app: { aktualni: 'radar', prekresli: () => { prekresleni++; } },
      zvenku: { seo: () => cteni, seoProWeb: (hash) => cteni.weby.find((w) => w.otisk === hash) || null,
        seoMeze: () => ({ strop: 14, archiv: 60 }) } } };
  const context = vm.createContext({ window, TextEncoder, Uint8Array, location: { hash: '' } });
  // 41-seo.js si esc jen půjčuje ze sdíleného kusu, takže ho musí dostat
  // i tenhle vm kontext, ne jen sestavená appka.
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../preview/esc.js'), 'utf8'), context);
  vm.runInContext(zdroj, context);
  const ui = window.Etalon.seoKarta;
  const katalog = require('./kontroly/katalog');
  overit('UI: anglický slovník pokrývá každý kód katalogu',
    JSON.stringify(Array.from(ui.kodyEn).sort()) === JSON.stringify(katalog.KODY.slice().sort()));
  overit('UI: anglický slovník pokrývá každé pravidlo driftu',
    JSON.stringify(Array.from(ui.driftEn).sort()) === JSON.stringify(require('./hodnoceni').PRAVIDLA.map((r) => String(r[0])).sort()));
  overit('UI: všechny nálezy a opravy jsou anglické', katalog.KODY.every((kod) => {
    const en = ui.prelozNalez(katalog.nalez(kod, '/'));
    return en.text && en.oprava && !/[^\x20-\x7e]/.test(en.text + en.oprava);
  }));
  overit('UI: překlad zachovává počty a jednotky',
    ui.prelozNalez(katalog.nalez('S07', '/', '78 znaků')).detail === '78 characters' &&
    ui.prelozNalez(katalog.nalez('O01', '/', '3x')).detail === '3 occurrences' &&
    ui.prelozNalez(katalog.nalez('G02', '/', '4 adres')).detail === '4 URLs' &&
    ui.prelozNalez(katalog.nalez('C01', '/', '2049 kB')).detail === '2049 kB');
  const stejne = [{ kod: 'S07', zavaznost: 'stredni', cesta: '', text: 'Title (78)' },
    { kod: 'O01', zavaznost: 'stredni', cesta: '/', text: 'Image (3)' }];
  overit('UI: regrese O01 s cestou má přednost před S07 bez cesty',
    ui.skupiny(stejne).map((x) => x.kod).join() === 'O01,S07' &&
    ui.skupiny(stejne.slice().reverse()).map((x) => x.kod).join() === 'O01,S07');
  stejne[0].cesta = '/stranky';
  overit('UI: při stejné závažnosti a dosahu rozhodne kód O01 před S07',
    ui.skupiny(stejne).map((x) => x.kod).join() === 'O01,S07' &&
    ui.skupiny(stejne.slice().reverse()).map((x) => x.kod).join() === 'O01,S07');
  overit('UI: holá čísla nedostanou vymyšlenou jednotku',
    ui.prelozNalez(stejne[0]).detail === 'Recorded value: 78' && ui.prelozNalez(stejne[1]).detail === 'Recorded value: 3');
  overit('UI: odhad schématu SPA není tvrzení o chybějícím renderovaném obsahu',
    ui.prelozNalez({ kod: 'X04', zavaznost: 'info' }).text.includes('initial HTML'));
  overit('UI: první výpočet přizná párování', /Matching saved audit/.test(ui.slozit('0')));
  // Skutečný digest, ne náhradní hash. Počet iterací má pevnou mez.
  for (let i = 0; i < 100 && ui.otiskWebu(host) === null; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  overit('UI: stejný otisk jako pipeline a překreslení Radaru', ui.otiskWebu(host) === otisk(host) && prekresleni > 0);
  let studioPaints = 0, digestDone;
  const studioWindow = { ...window, crypto: { subtle: { digest: (...args) => {
    digestDone = webcrypto.subtle.digest(...args); return digestDone;
  } } }, Etalon: { ...window.Etalon, obrazovky: {}, app: {
    aktualni: 'seo', prekresli: () => { studioPaints++; }
  } } };
  const studioContext = vm.createContext({ window: studioWindow, TextEncoder, Uint8Array, location: { hash: '#seo' } });
  vm.runInContext(zdroj, studioContext);
  studioWindow.Etalon.seoKarta.otiskWebu(host);
  await digestDone;
  overit('UI: dokončený skutečný digest překreslí také SEO Studio', studioPaints === 1);
  let failurePaints = 0, failedDigest;
  const failureWindow = { ...studioWindow, crypto: { subtle: { digest: () => {
    failedDigest = Promise.reject(new Error('digest unavailable')); return failedDigest;
  } } }, Etalon: { ...studioWindow.Etalon, obrazovky: {}, app: {
    aktualni: 'seo', prekresli: () => { failurePaints++; }
  } } };
  vm.runInNewContext(zdroj, { window: failureWindow, TextEncoder, Uint8Array, location: { hash: '#seo' } });
  failureWindow.Etalon.seoKarta.otiskWebu(host);
  await failedDigest.catch(() => {});
  overit('UI: odmítnutý digest ve Studiu ukončí pending stav', failurePaints === 1 && failureWindow.Etalon.seoKarta.otiskWebu(host) === '');


  let html = ui.slozit('0');
  overit('UI: oprava nálezu a rozbalitelné zbývající priority',
    html.includes(ui.prelozNalez(web.nalezy[0]).oprava) && html.includes('All remaining issue groups'));
  overit('UI: poctivé limity, kategorie a historie',
    html.includes('Finding limit reached') && html.includes('Heuristic estimate') && html.includes('History and changes'));
  overit('UI: poskytovatel není předstírané měření', html.includes('are not connected') && html.includes('not Lighthouse'));
  const n = web.nalezy[0];
  const g = ui.skupiny([n, n, Object.assign({}, n, { cesta: '/stranky' })]);
  overit('UI: stejný kód se seskupí a stejná cesta se nepočítá dvakrát', g.length === 1 && g[0].cesty.length === 2);
  web.nalezy[0].text = '<b>Finding</b>';
  web.nalezy[0].oprava = '<b>Fix</b>';
  web.nalezy[0].cesta = '/<b>Path</b>';
  html = ui.slozit('0');
  overit('UI: věty jdou ze slovníku a cesty jsou escapované',
    html.includes('&lt;b&gt;Path&lt;/b&gt;') && !html.includes('<b>Finding</b>') && !html.includes('<b>Fix</b>'));
  overit('UI: Radar i historie používají anglické nálezy',
    !/[áčďěíňóřšťúůýž]/i.test(ui.prehled()) && !/[áčďěíňóřšťúůýž]/i.test(html));
  overit('UI: Radar odkazuje na existující kartu', ui.prehled().includes('data-akce="rdSeoKlient" data-id="0"'));
  web.stav = 'chybi';
  overit('UI: selhání neukazuje skóre', !ui.slozit('0').includes('Score') && !ui.prehled().includes('score '));
  web.stav = 'zakazano';
  overit('UI: zákaz robots má vlastní stav', ui.slozit('0').includes('forbids reading'));
  web.stav = 'ok'; web.stranek = 0;
  overit('UI: nula HTML stránek není úspěšný audit', ui.slozit('0').includes('No HTML pages assessed'));
  cteni.weby = [];
  overit('UI: neznámý web se nevydává za čistý audit', ui.slozit('0').includes('Web not in the last SEO run'));
  cteni.kdy = '';
  overit('UI: prázdný snímek netvrdí probíhající crawl', ui.slozit('0').includes('SEO reading unavailable'));
  window.navigator.onLine = false;
  overit('UI: offline má vlastní stav', ui.slozit('0').includes('<b>Offline</b>'));
  klient.web = '';
  overit('UI: uložení webu neslibuje automatický crawl', ui.slozit('0').includes('does not schedule a crawl'));
  overit('UI: prázdný Radar nevyrábí klienty', ui.prehled().includes('No client sites on file'));

  // Odmítnutí WebCrypto musí opustit loading i na Radaru.
  klient.web = 'https://' + host;
  window.crypto = { subtle: { digest: () => Promise.reject(new Error('Unavailable')) } };
  vm.runInContext(zdroj, context);
  window.Etalon.seoKarta.otiskWebu(host);
  const pred = prekresleni;
  await new Promise((resolve) => setImmediate(resolve));
  overit('UI: odmítnutý digest překreslí chybu, nezůstane loading',
    prekresleni > pred && window.Etalon.seoKarta.slozit('0').includes('Site matching unavailable'));

  let navigace = '';
  window.Etalon.app.jdi = (kam, id) => { navigace = kam + ':' + id; };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../preview/moduly/90-radar.js'), 'utf8'), context);
  const posluchaci = {};
  window.Etalon.obrazovky.radar.sestav({ addEventListener: (typ, fn) => { posluchaci[typ] = fn; } });
  posluchaci.click({ target: { closest: (sel) => sel.includes('rdSeoKlient') ? { dataset: { id: '0' } } : null } });
  overit('UI: tlačítko Radaru otevře Client plus', navigace === 'klient-plus:0');
}

module.exports = { overUi };
