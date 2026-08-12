/* Závěrečná kontrola složeného náhledu.
   Použití:  python3 preview/build.py && node preview/check.js
   Projde všechny obrazovky v nahled/index.html najednou a vypíše tabulku.
   Kontroluje přetečení, místo nad lištou, rozpočet vystouplých ploch
   a kontrast textu proti panelu v obou skinech.

   Galerie je referenční list návrhu, takže na rozdíl od appky data mít
   musí: prázdná obrazovka se posoudit nedá. Obsah je psaný přímo ve
   fragmentech v preview/screens a k tomu si galerie nasazuje ukázkovou
   databázi z preview/ukazka.js. Že tam obojí doopravdy je, se kontroluje
   dole, jinak by tabulka jednoho dne měřila 26 prázdných rámečků a nikdo
   by si toho nevšiml. */

'use strict';

const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const file = 'file://' + path.join(root, 'nahled/index.html');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';

/* Přiznané výjimky. Rámeček galerie je malé zařízení, 302 na 648 bodů
   plochy, a na tyhle tři obrazovky nestačí. Rolují se, stejně jako
   v appce, a plocha je v galerii rolovatelná úplně stejně, takže se nic
   nekreslí přes lištu a nic není useknuté natrvalo.

   Není to volná jízdenka. Každá položka musí říct, co se nevejde a proč
   se to nedá zmenšit, jinak se sem nesmí zapsat. Kdo obrazovku zkrátí
   tak, že se vejde, ať řádek smaže. */
const VYJIMKY = {
  'Settings': 'devět hodnot a tři šuplíky, seznam roste s funkcemi appky',
  'Timesheet': 'přehled, ruční zápis hodin a výpis dnů na jedné ploše',
  'První spuštění': 'čtyři gesta a tři čísla, bez nich se přístroj neuvede do provozu',
  // Jediná výjimka, která platí JEN pro tenhle rámeček a ne pro appku.
  // Rámeček galerie měří 302 bodů na šířku, což není žádný iPhone: nejužší,
  // který iOS obsluhuje, má 375. Nabídka proto v galerii zůstává na dvou
  // sloupcích a osmnáct modulů se do devíti řad nevejde. V appce se od
  // 360 bodů výš kreslí ve třech sloupcích, tedy v šesti řadách, a vejde
  // se od iPhonu SE nahoru (změřeno: 375 na 667 přetečení 0, 390 na 844
  // přetečení 0, 1440 na 900 čtyři sloupce a přetečení 0).
  'Hlavní nabídka': 'osmnáct modulů, rámeček galerie je užší než každý '
    + 'skutečný telefon, v appce se od 360 bodů kreslí tři sloupce'
};

const zmer = () => [...document.querySelectorAll('.phone-slot')].map(slot => {
  const e = slot.querySelector('.screen');
  const stage = e.querySelector('.stage');
  const cap = slot.querySelector('.slot-cap');
  const raised = [...e.querySelectorAll('.obj, .instrument, .well, .pill, .flap, .medallion')]
    .filter(n => !n.closest('.dock'))
    .map(n => { const r = n.getBoundingClientRect(); return r.width * r.height; })
    .reduce((a, c) => a + c, 0);
  const sr = e.getBoundingClientRect();
  // Galerie rámeček zmenšuje, takže rect vrací zmenšené pixely. Vzdálenost
  // se musí převést zpátky na pixely panelu, jinak by pravidlo o vzduchu
  // nad lištou platilo v galerii přísněji než v appce: 24 bodů by se měřilo
  // jako 31. Poměr ploch měřítko nezajímá, ten vychází stejně.
  const mer = e.offsetWidth ? sr.width / e.offsetWidth : 1;
  let clear = null;
  if (stage) {
    const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
    const last = kids[kids.length - 1];
    if (last) clear = Math.round((stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) / mer);
  }
  return {
    nazev: cap ? cap.textContent.trim() : '?',
    over: e.scrollHeight - e.clientHeight,
    stageOver: stage ? stage.scrollHeight - stage.clientHeight : 0,
    clear,
    raisedPct: Math.round(100 * raised / (sr.width * sr.height)),
    dock: !!e.querySelector('.dock'),
  };
});

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1240, height: 1000 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  // Konzole se hlídá od chvíle, kdy si galerie začala nasazovat ukázkovou
  // databázi. Chyba uvnitř ukázky se sama neohlásí, jen se tiše vytiskne,
  // a galerie by pak vypadala celá, jen bez dat.
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      errs.push('konzole: ' + m.text());
    }
  });
  await p.goto(file);
  await p.waitForTimeout(500);

  // Ukázková data v galerii. Bez nich je referenční list k ničemu, tak
  // se na to musí zeptat, ne to předpokládat.
  const ukazka = await p.evaluate(() => {
    const E = window.Etalon || {};
    if (typeof E.ukazka !== 'function') return null;
    const d = E.db || {};
    return {
      zakazky: (d.zakazky || []).length,
      klienti: (d.klienti || []).length,
      zaznamy: (d.zaznamy || []).length
    };
  });
  if (!ukazka) {
    errs.push('galerie je bez ukázkových dat, preview/ukazka.js se do ní nevložil');
  } else if (!ukazka.zakazky || !ukazka.klienti) {
    errs.push('ukázková databáze je prázdná: ' + ukazka.zakazky + ' zakázek, ' +
              ukazka.klienti + ' klientů');
  }

  const den = await p.evaluate(zmer);
  await p.evaluate(() => { document.body.className = 'skin-noc'; });
  await p.waitForTimeout(400);
  const noc = await p.evaluate(zmer);

  const sirka = Math.max(...den.map(r => r.nazev.length), 18);
  console.log('obrazovka'.padEnd(sirka) + '  pretec  plocha  nadListou  vystoupleProc  lista');
  let spatne = 0;
  let vyjimek = 0;
  den.forEach((r, i) => {
    const n = noc[i] || {};
    const vyjimka = VYJIMKY[r.nazev];
    const neveslo = r.over > 0 || r.stageOver > 0 || (r.clear !== null && r.clear < 24 && r.dock);
    // Rozpočet vystouplých ploch platí i pro výjimky. Výjimka je z výšky
    // obrazovky, ne z toho, kolik z ní smí vystupovat.
    const bad = r.raisedPct > 18 || (neveslo && !vyjimka);
    if (bad) spatne++;
    if (neveslo && vyjimka) vyjimek++;
    console.log(
      r.nazev.padEnd(sirka) +
      String(r.over).padStart(8) +
      String(r.stageOver).padStart(8) +
      String(r.clear === null ? '-' : r.clear).padStart(11) +
      String(r.raisedPct).padStart(15) +
      (r.dock ? '   ano' : '   ne') +
      (bad ? '   <<< POZOR' : (neveslo && vyjimka ? '   roluje se, výjimka: ' + vyjimka : '')) +
      (n.raisedPct !== r.raisedPct ? '   (Noc se liší)' : '')
    );
  });

  // Kontrast textu proti nejhoršímu místu přechodu panelu
  const kontrast = await p.evaluate(() => {
    const lum = hex => {
      const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const pomer = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    // Hodnoty se čtou z živé stránky, ať tabulka nezastará proti etalon.css.
    const cti = skin => {
      document.body.className = skin;
      const s = getComputedStyle(document.body);
      const v = n => s.getPropertyValue(n).trim();
      return { panel: [v('--panel-a'), v('--panel-b')], ink: [v('--ink'), v('--ink-2'), v('--ink-3')] };
    };
    const puvodni = document.body.className;
    const skiny = { Den: cti('skin-den'), Noc: cti('skin-noc') };
    document.body.className = puvodni;
    const out = [];
    for (const [jm, s] of Object.entries(skiny))
      s.ink.forEach((i, n) => {
        const r = Math.min(...s.panel.map(p => pomer(i, p)));
        out.push({ skin: jm, tuse: ['ink', 'ink-2', 'ink-3'][n], barva: i, nejhorsi: Math.round(r * 100) / 100 });
      });
    return out;
  });
  console.log('\nkontrast na nejhorším místě přechodu panelu:');
  kontrast.forEach(k => console.log(
    '  ' + k.skin + ' ' + k.tuse.padEnd(6) + ' ' + k.barva + '  ' + k.nejhorsi.toFixed(2) + ':1' +
    (k.nejhorsi < 4.5 ? (k.nejhorsi < 3 ? '   pod 3:1' : '   pod 4.5:1, jen na velký text') : '   ok')
  ));

  // Snímky po sekcích, ať se dá výsledek prohlédnout po částech.
  const shots = [];
  for (const skin of ['skin-den', 'skin-noc']) {
    await p.evaluate(s => { document.body.className = s; }, skin);
    await p.waitForTimeout(350);
    const sekce = await p.$$('.sect');
    for (let i = 0; i < sekce.length; i++) {
      const f = path.join(OUT, 'sekce-' + (i + 1) + '-' + skin.replace('skin-', '') + '.png');
      await sekce[i].screenshot({ path: f });
      shots.push(f);
    }
  }
  await b.close();

  console.log('\nukázková data v galerii: ' + (ukazka
    ? ukazka.zakazky + ' zakázek, ' + ukazka.klienti + ' klientů, ' +
      ukazka.zaznamy + ' záznamů času'
    : 'žádná, preview/ukazka.js se do galerie nevložil'));
  console.log('chyby v konzoli: ' + (errs.length ? errs.join(' | ') : 'žádné'));
  console.log('obrazovek: ' + den.length + ', problémových: ' + spatne +
              ', rolujících se s výjimkou: ' + vyjimek);
  console.log('snímky sekcí:\n  ' + shots.join('\n  '));
  process.exit(spatne || errs.length ? 1 : 0);
})();
