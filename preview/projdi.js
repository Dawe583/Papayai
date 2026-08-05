/* Průchod živou appkou. Otevře index.html, projde všech 22 pohledů,
   na každém počká, změří přetečení a uloží snímek. Cokoli, co spadne
   do konzole, je chyba a skript to vypíše.

   Appka startuje asynchronně, čeká na IndexedDB. Než se dá přepínat,
   musí zmizet ukazatel .start, jinak se měří prázdný displej.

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
  'uvod', 'panel', 'tyden', 'nabidka', 'zakazky', 'zakazka', 'nova', 'stopky',
  'vykaz', 'kasa', 'kasa-rok', 'faktura', 'zapis', 'hromadka', 'hledani',
  'klienti', 'klient', 'nabidky', 'sliby', 'data', 'nastaveni', 'rejstrik'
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

  await p.goto('file://' + path.join(root, 'index.html'));

  // Start doběhne, až se ozve úložiště. Teprve pak stojí rám a dá se
  // přepínat, do té doby je na displeji jen ukazatel.
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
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

  await zkus('stopky se spustí a zapíšou čas', () => {
    const D = window.Etalon.data;
    const pred = D.db.zaznamy.length;
    D.startStopek(D.zive()[0].id, 'zakázka', 'zkouška');
    if (!D.db.stopky.bezi) return false;
    D.db.stopky.od = Date.now() - 25 * 60000;
    const min = D.stopStopek();
    return D.db.zaznamy.length === pred + 1 && min === 25 ? 'zapsáno ' + min + ' min' : false;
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

  await zkus('zápis se zařadí z hromádky', () => {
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
    D.prepniModul('Sliby');
    const skryto = D.db.nastaveni.vypnute.indexOf('Sliby') >= 0;
    D.prepniModul('Sliby');
    return skryto;
  });

  await zkus('plochý režim zahodí stíny', () => {
    document.body.classList.add('plochy');
    const el = document.querySelector('.view.on .pill') || document.querySelector('.medallion');
    const s = el ? getComputedStyle(el).boxShadow : 'none';
    document.body.classList.remove('plochy');
    return s === 'none';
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
  console.log('obrazovek ' + radky.length + ', k opravě ' + spatne +
              ', úkonů selhalo ' + selhalo + ', chyb ' + chyby.length);
  console.log('snímky v ' + OUT);
  process.exit(chyby.length || selhalo || spatne ? 1 : 0);
})();
