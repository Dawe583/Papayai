/* Průchod živou appkou. Otevře index.html, projde všech 23 pohledů,
   na každém počká, změří přetečení a uloží snímek. Cokoli, co spadne
   do konzole, je chyba a skript to vypíše.

   Appka kreslí hned z toho, co se přečte synchronně, a IndexedDB jen
   dorovná. Průchod proto čeká na window.Etalon.app, ne na úložiště,
   a rovnou si změří, za jak dlouho je appka použitelná.

   Seznam pohledů musí sedět s OBRAZOVKY v preview/build.py. Pohled
   stopky neexistuje, modul Čas se rozpadl na Runway a ruční Timesheet,
   viz docs/08-cim-nahradit-cas.md.

   Použití:  python3 preview/build.py && node preview/projdi.js
             node preview/projdi.js noc        (tmavý skin)
             node preview/projdi.js den panel  (jen jedna obrazovka)  */

const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';
const skin = process.argv[2] === 'noc' ? 'skin-noc' : 'skin-den';
const jen = process.argv[3] || null;

const POHLEDY = [
  'uvod', 'panel', 'tyden', 'nabidka', 'zakazky', 'zakazka', 'nova', 'vyhled',
  'vykaz', 'kasa', 'kasa-rok', 'faktura', 'zapis', 'hromadka', 'hledani',
  'klienti', 'klient', 'nabidky', 'sliby', 'terminy', 'revize', 'data',
  'nastaveni', 'rejstrik'
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });

  const chyby = [];
  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      chyby.push('KONZOLE: ' + m.text());
    }
  });

  // Kdy je appka použitelná, tedy kdy na displeji stojí vykreslená
  // obrazovka s textem. Měří se od navigace, uvnitř stránky, aby se do
  // čísla nepočítalo, jak dlouho trvá Playwrightu se zeptat. Appka nesmí
  // čekat na IndexedDB, tohle je to číslo, které to hlídá.
  await p.addInitScript(() => {
    window.__pouzitelna = null;
    var hledej = function () {
      var el = document.querySelector('.view.on .screen');
      if (el && el.innerText.trim().length >= 12) {
        window.__pouzitelna = Math.round(performance.now());
        return;
      }
      requestAnimationFrame(hledej);
    };
    requestAnimationFrame(hledej);
  });

  await p.goto('file://' + path.join(root, 'index.html'));

  // Rám stojí hned, kreslí se z toho, co data.js přečetlo synchronně.
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForFunction(() => window.__pouzitelna !== null, null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: displej zůstal prázdný, obrazovka se nevykreslila'));
  const pouzitelna = await p.evaluate(() => window.__pouzitelna);

  // Ukazatel .start je jediné načítání v celé appce a odchází sám.
  // Dorovnání z IndexedDB přijde až po něm, takže tohle není start.
  await p.waitForSelector('#start', { state: 'detached', timeout: 15000 })
    .catch(() => chyby.push('CHYBA: ukazatel .start nezmizel, úložiště se neozvalo'));

  // Úvod a zámek jsou při prvním spuštění přes celou obrazovku, odklidit.
  await p.evaluate(s => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    document.body.className = 'app ' + s;
  }, skin);
  await p.waitForTimeout(300);

  // Detaily se bez id kreslí jako prázdno, což je správně, ale nezkouší
  // se tím nic. Průchod jim proto podstrčí první živou zakázku a klienta.
  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null
    };
  });

  const radky = [];
  for (const v of POHLEDY) {
    if (jen && v !== jen) continue;
    await p.evaluate(([v, id]) => window.Etalon.app.jdi(v, id), [v, ARG[v] || null]);
    await p.waitForTimeout(420);

    const m = await p.evaluate(() => {
      const el = document.querySelector('.view.on .screen');
      if (!el) return null;
      const stage = el.querySelector('.stage');
      const dock = el.querySelector('.dock');
      const raised = [...el.querySelectorAll('.obj, .instrument, .pill, .flap, .groove, .field, .card, .jar, .krytka')]
        .filter(n => !n.closest('.dock'))
        .map(n => { const r = n.getBoundingClientRect(); return r.width * r.height; })
        .reduce((a, c) => a + c, 0);
      const r = el.getBoundingClientRect();
      let clear = null;
      if (stage) {
        const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
        const last = kids[kids.length - 1];
        if (last) clear = Math.round(stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom);
      }
      return {
        preteceni: stage ? Math.max(0, stage.scrollHeight - stage.clientHeight) : 0,
        nadListou: dock ? clear : null,
        vystoupleProc: Math.round(100 * raised / (r.width * r.height)),
        prazdne: el.innerText.trim().length < 12,
        rozbite: el.closest('.view').classList.contains('rozbite')
      };
    });

    if (m) {
      radky.push({ pohled: v, ...m });
      await p.screenshot({ path: path.join(OUT, 'app-' + v + '-' + skin.slice(5) + '.png') });
    } else {
      chyby.push('CHYBA: pohled ' + v + ' se nezobrazil');
    }
  }

  // Zkouška úkonů: co appka doopravdy dělá, ne jen jak vypadá.
  const ukony = [];
  async function zkus(popis, fn) {
    try {
      const r = await p.evaluate(fn);
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  // Čas se neměří, dopisuje se. Zkouška je proto zápis hodin, ne stopky.
  await zkus('ruční zápis hodin přidá záznam', () => {
    const D = window.Etalon.data;
    const z = D.zive()[0];
    const pred = D.db.zaznamy.length;
    const predMin = D.minutyZakazky(z.id);
    D.pridejZaznam(z.id, 90, 'zakázka', 'zkouška');
    const zapsany = D.db.zaznamy[D.db.zaznamy.length - 1];
    return D.db.zaznamy.length === pred + 1 &&
      D.minutyZakazky(z.id) === predMin + 90 &&
      zapsany.den === D.den(D.dnes())
      ? 'zapsáno 90 min na ' + z.cislo : false;
  });

  // Runway je hlavní číslo stejnojmenné obrazovky. Bez zůstatku se nesmí spočítat,
  // s vyplněným zůstatkem musí být dvanáct měsíců a odpověď.
  await zkus('vyhled() vrátí dvanáct měsíců a runway', () => {
    const D = window.Etalon.data;
    const puvodni = D.db.nastaveni.zustatek;

    D.nastav('zustatek', 0);
    const bez = D.vyhled();
    if (bez.maZustatek || bez.runwayTydnu !== null || bez.runwayMesicu !== null) {
      D.nastav('zustatek', puvodni);
      return false;
    }

    D.nastav('zustatek', 120000);
    const s = D.vyhled();
    D.nastav('zustatek', puvodni);
    if (s.mesice.length !== 12 || !s.maZustatek) return false;
    // Runway je buď číslo týdnů s datem, nebo poctivé null ve významu
    // "do roka peníze nedojdou". Nula bez zůstatku by byla lež.
    const zna = s.runwayTydnu !== null;
    if (zna && !(s.doKdy instanceof Date)) return false;
    if (!zna && s.doKdy !== null) return false;
    return '12 měsíců, runway ' + (zna ? s.runwayTydnu + ' týdnů' : 'přes rok');
  });

  await zkus('terminovnik() vrátí povinnosti a aspoň jedna platí', () => {
    const D = window.Etalon.data;
    const t = D.terminovnik();
    const plati = t.filter(x => x.plati);
    if (!t.length || !plati.length) return false;
    // Co platí, musí stát nahoře: z toho plyne práce teď.
    if (!t[0].plati) return false;
    const uplny = t.every(x => x.co && x.koho && x.prodam && x.kdy);
    return uplny ? t.length + ' povinností, platí ' + plati.length : false;
  });

  await zkus('sjednaný paušál se projeví v pausalniPrijem()', () => {
    const D = window.Etalon.data;
    const z = D.peceBezPausalu()[0];
    if (!z) return false;
    const pred = D.pausalniPrijem();
    const predPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    // Stejná cesta, jakou jde karta klienta v 40-obchod.js.
    D.zmen(d => { d.zakazky.forEach(x => { if (x.id === z.id) x.pausal = 5000; }); });
    const po = D.pausalniPrijem();
    const poPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    return po === pred + 5000 && poPipeline === predPipeline + 12
      ? po + ' Kč měsíčně, ' + poPipeline + ' plateb v pipeline' : false;
  });

  await zkus('predpoved() vrací šest měsíců a odděluje jisté od vážených', () => {
    const D = window.Etalon.data;
    const m = D.predpoved();
    if (m.length !== 6) return false;
    const sedi = m.every(x => x.castka === x.jiste + x.vazene && x.nazev && x.mesic);
    if (!sedi) return false;
    const jiste = m.reduce((a, x) => a + x.jiste, 0);
    const vazene = m.reduce((a, x) => a + x.vazene, 0);
    return '6 měsíců, jisté ' + jiste + ' a vážené ' + vazene;
  });

  await zkus('nová zakázka vznikne a dostane číslo', () => {
    const D = window.Etalon.data;
    const id = D.novaZakazka({ klient: D.db.klienti[0].id, nazev: 'Zkouška', typ: 'Web', cena: 12000, odhad: 8 });
    const z = D.zakazka(id);
    return z && z.cislo ? 'číslo ' + z.cislo : false;
  });

  await zkus('posun fáze zapíše historii', () => {
    const D = window.Etalon.data;
    const z = D.zive()[0];
    const pred = (z.historie || []).length;
    const nova = D.posunFazi(z.id, 1);
    return nova && D.zakazka(z.id).historie.length === pred + 1 ? nova : false;
  });

  await zkus('zápis se zařadí z Inboxu', () => {
    const D = window.Etalon.data;
    D.novyZapis('Galochrom potřebuje scoring', 'psaní');
    const n = D.zaradVse();
    return D.nezarazene().length === 0 ? 'zařazeno ' + n : false;
  });

  await zkus('fakturace vytvoří platbu', () => {
    const D = window.Etalon.data;
    const z = D.db.zakazky.filter(x => D.kFakturaci(x) > 0)[0];
    if (!z) return 'nic k fakturaci, přeskočeno';
    const pred = D.db.platby.length;
    const c = D.fakturuj(z.id);
    return D.db.platby.length === pred + 1 && c > 0 ? c + ' Kč' : false;
  });

  await zkus('hledání najde zakázku i klienta', () => {
    const r = window.Etalon.data.hledej('galo');
    return r.length >= 2 ? r.length + ' nálezů' : false;
  });

  await zkus('QR platba se spočítá', () => {
    const m = window.Etalon.qr.mrizka('SPD*1.0*ACC:CZ6508000000192000145399*AM:1000.00*CC:CZK');
    return m && m.length >= 21 ? m.length + ' modulů' : false;
  });

  await zkus('export a import projdou tam a zpátky', () => {
    const D = window.Etalon.data;
    const pred = D.db.zakazky.length;
    D.import(D.export());
    return D.db.zakazky.length === pred ? pred + ' zakázek' : false;
  });

  await zkus('vypnutý modul zmizí z nabídky', () => {
    const D = window.Etalon.data;
    D.prepniModul('Promises');
    const skryto = D.db.nastaveni.vypnute.indexOf('Promises') >= 0;
    D.prepniModul('Promises');
    return skryto;
  });

  await zkus('plochý režim zahodí stíny', () => {
    document.body.classList.add('plochy');
    const el = document.querySelector('.view.on .pill') || document.querySelector('.medallion');
    const s = el ? getComputedStyle(el).boxShadow : 'none';
    document.body.classList.remove('plochy');
    return s === 'none';
  });

  // Tři zkoušky na Runway jako obrazovku, ne jako výpočet. Číslo bez
  // stavu účtu je nejdražší lež, jakou umí appka vyrobit: vypadá jako
  // údaj a rozhoduje se podle ní o penězích.
  await zkus('Runway bez zůstatku pošle do nastavení místo čísla', () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const puvodni = D.db.nastaveni.zustatek;
    D.nastav('zustatek', 0);
    A.jdi('vyhled');
    const el = document.querySelector('.view[data-view="vyhled"]');
    const q = k => el.querySelector('[data-p="' + k + '"]');
    const vidim = el.innerText;
    const cesta = q('vyzva').querySelector('[data-go="nastaveni"]');
    D.nastav('zustatek', puvodni);
    if (q('vyzva').hidden || !q('runway').hidden || !cesta) return false;
    // Na displeji nesmí stát runway ani nula týdnů, jen výzva.
    if (/týdn|přes rok/i.test(vidim)) return false;
    return 'výzva a cesta do nastavení';
  });

  await zkus('vyplněný zůstatek přepočítá Runway hned', () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    D.nastav('zustatek', 0);
    A.jdi('nastaveni');
    const nast = document.querySelector('.view[data-view="nastaveni"]');
    const pole = nast.querySelector('[data-pole="zustatek"]');
    pole.value = '180 000';
    pole.dispatchEvent(new Event('change', { bubbles: true }));
    if (D.db.nastaveni.zustatek !== 180000) return false;
    A.jdi('vyhled');
    const el = document.querySelector('.view[data-view="vyhled"]');
    const q = k => el.querySelector('[data-p="' + k + '"]');
    if (!q('vyzva').hidden || q('runway').hidden) return false;
    const kdy = q('doKdy').textContent;
    return /^do /.test(kdy) ? D.vyhled().runwayTydnu + ' týdnů, ' + kdy : false;
  });

  await zkus('daňový režim změní odtok i runway', () => {
    const D = window.Etalon.data;
    D.nastav('zustatek', 180000);
    const snap = () => {
      const v = D.vyhled();
      return { odtok: v.odtok.celkem, dnu: v.runwayDnu, kdy: v.doKdy && v.doKdy.getTime() };
    };
    const byl = D.db.nastaveni.danovyRezim;
    const a = snap();
    D.nastav('danovyRezim', byl === 'pausalni' ? 'zalohy' : 'pausalni');
    const b = snap();
    D.nastav('danovyRezim', byl);
    if (a.odtok === b.odtok) return false;
    if (a.dnu === null || b.dnu === null) return false;
    if (a.dnu === b.dnu || a.kdy === b.kdy) return false;
    return 'odtok ' + a.odtok + ' na ' + b.odtok + ', runway ' + a.dnu + ' na ' + b.dnu + ' dní';
  });

  // Audit je jediný modul, který se celý ovládá přes cizí obrazovku:
  // rytý řádek na Runway, detail nálezu v plachtě, odložení. Zkouší se
  // proto celá cesta, ne jen výpočet. Rozejít se to umí přesně na těch
  // švech, protože každý konec drží jiný soubor.
  await zkus('z Runway na nález a odložení ho schová', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const pockej = () => new Promise(r => setTimeout(r, 220));

    A.jdi('vyhled');
    await pockej();
    const radek = document.querySelector('[data-p="revize-radek"] [data-go="revize"]');
    if (!radek) return false;
    const napis = radek.textContent.replace(/\s+/g, ' ').trim();
    radek.click();
    await pockej();
    if (!document.querySelector('.view.on[data-view="revize"]')) return false;

    const pred = D.nalezy();
    const rada = document.querySelectorAll('.view.on [data-akce="nalez"]');
    if (!rada.length || rada.length !== pred.length) return false;
    const id = rada[0].dataset.id;
    rada[0].click();
    await pockej();

    const plachta = document.querySelector('.plocha.on');
    if (!plachta) return false;
    // Jediný vystouplý předmět v celém Auditu je tlačítko akce, a je až
    // tady, o vrstvu výš než seznam.
    if (plachta.querySelectorAll('.pill').length !== 1) return false;
    const odloz = plachta.querySelector('[data-akce="odloz"]');
    if (!odloz) return false;
    odloz.click();
    await pockej();

    const po = D.nalezy();
    if (po.some(n => n.id === id)) return false;
    if (po.length !== pred.length - 1) return false;
    if (!D.db.odlozeneNalezy[id]) return false;
    // Odložený nález se dá pořád otevřít, jinak by odložení nešlo vzít
    // zpátky.
    if (!D.nalez(id)) return false;
    // Počítají se jen viditelné řádky. Když se odloží poslední nález,
    // schová se celý obsazený stav i s číslem, ale uzly v něm zůstanou
    // ležet, a querySelectorAll o schované nic neví.
    const zbylo = [...document.querySelectorAll('.view.on [data-akce="nalez"]')]
      .filter(n => n.getBoundingClientRect().height > 0).length;
    if (zbylo !== po.length) return false;

    // Uklidit po sobě, ať se s tím nepočítá jinde v průchodu.
    D.zmen(d => { delete d.odlozeneNalezy[id]; });
    return napis + ', odloženo ' + id + ', zbylo ' + zbylo;
  });

  await b.close();

  // Přiznané výjimky. Obojí je výjimka z metafory, ne z pohodlnosti,
  // a je popsaná v hlavičce příslušného fragmentu.
  const VYJIMKY = {
    klienti: 'krabice s kartami, karty jsou otisky do panelu',
    rejstrik: 'rozcestník náhledu, 22 řádků se nemá vejít na displej'
  };

  const sirka = Math.max(...radky.map(r => r.pohled.length), 14);
  console.log('pohled'.padEnd(sirka) + '  pretec  nadListou  vystoupleProc');
  let spatne = 0;
  radky.forEach(r => {
    const vyjimka = VYJIMKY[r.pohled];
    const bad = r.rozbite || (!vyjimka && (r.vystoupleProc > 18 || r.prazdne));
    if (bad) spatne++;
    console.log(
      r.pohled.padEnd(sirka) +
      String(r.preteceni).padStart(8) +
      String(r.nadListou === null ? '.' : r.nadListou).padStart(11) +
      String(r.vystoupleProc).padStart(15) +
      (bad ? '   <<<' + (r.rozbite ? ' rozbitá' : '') + (r.prazdne ? ' prázdná' : '')
           : (vyjimka ? '   výjimka: ' + vyjimka : ''))
    );
  });
  const roluje = radky.filter(r => r.preteceni > 0 && !VYJIMKY[r.pohled]);
  if (roluje.length) {
    console.log('\nRoluje se na: ' + roluje.map(r => r.pohled + ' (+' + r.preteceni + ')').join(', '));
    console.log('To není chyba. Plocha appky roluje schválně, protože seznamy rostou');
    console.log('s daty a dynamický typ zvětšuje písmo. Vejít se musí galerie, ne appka.');
  }

  console.log('');
  ukony.forEach(u => console.log(u));
  console.log('');
  if (chyby.length) {
    console.log('CHYBY:');
    chyby.slice(0, 20).forEach(c => console.log('  ' + c));
  }
  const selhalo = ukony.filter(u => u.startsWith('SELHALO')).length;
  // Použitelná znamená vykreslená obrazovka s obsahem, ne doběhlé úložiště.
  // Kdyby se čekalo na IndexedDB, bylo by tu skoro o vteřinu víc.
  console.log('použitelná za ' + pouzitelna + ' ms od otevření');
  console.log('obrazovek ' + radky.length + ', k opravě ' + spatne +
              ', úkonů selhalo ' + selhalo + ', chyb ' + chyby.length);
  console.log('snímky v ' + OUT);
  process.exit(chyby.length || selhalo || spatne ? 1 : 0);
})();
