/* Závěrečná kontrola složeného náhledu.
   Projde všechny obrazovky v nahled/index.html najednou a vypíše tabulku.
   Kontroluje přetečení, místo nad lištou, rozpočet vystouplých ploch
   a kontrast textu proti panelu v obou skinech.

   CO TENHLE SOUBOR OD TEĎ NEMĚŘÍ

   Galerie bývala referenční list nad daty: fragmenty v preview/screens
   nesly jména klientů a částky natvrdo a k tomu si galerie nasazovala
   ukázkovou databázi z preview/ukazka.js. Obojí bylo vymyšlené, obojí je
   pryč. V rámečcích zůstal zástupný obsah, tedy "Klient A", "Zakázka 001"
   a kulaté částky.

   Je to skutečná ztráta a má se přiznat, ne zamlčet. Rozpočty dole,
   tedy přetečení, místo nad lištou a podíl vystouplých ploch, se od téhle
   chvíle měří na kratším a chudším obsahu, než jaký na obrazovku
   doopravdy přijde. Zástupný text se vejde skoro vždycky: "Klient A" je
   osm znaků, skutečné jméno firmy jich má klidně třicet a zalomí se na
   dva řádky, kulatá stovka tisíc je o dvě číslice kratší než částka
   s haléři, a seznam o dvou řádcích se do rámečku vejde i tam, kde se
   deset řádků nevejde. Odpověď na otázku "vejde se plná obrazovka" tady
   tedy už nestojí. Kdo ji potřebuje, musí ji položit jinde.

   Co galerie hlídá dál, a hlídá to poctivě, je tvar a kontrast: že
   obrazovka vůbec vznikne, že se rozvrh nerozsype, že vystouplé předměty
   nesnědí plochu, že text drží kontrast proti panelu v obou skinech
   a že se nic nekreslí přes lištu. To jsou vlastnosti návrhu, ne dat,
   a ty se na zástupném obsahu posoudit dají.

   Chování nad plnými daty se zkouší v preview/projdi.js, který si data
   vyrábí za běhu a pouští je do živé appky. I ta jsou zástupná, takže
   otázka "jak dlouhé jméno ještě unese řádek" nemá v tuhle chvíli
   odpověď nikde. Až budou skutečná data, odpoví na ni appka sama.

   Použití:  python3 preview/build.py && node preview/check.js */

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
  'Settings': 'hodnoty pro runway na desce, čtyři šuplíky a dva odkazy; '
    + 'runway podle pravidla 4 do šuplíku nesmí a seznam roste s funkcemi appky',
  // Přetečení změřené v appce, ne v rámečku: iPhone 16 (402 na 874)
  // 27 bodů nepřipojený a 0 připojený, iPhone 14 (390 na 844) 57 a 40,
  // iPhone SE (375 na 667) 234 a 232. Rámeček galerie je 302 na 648,
  // tedy užší i nižší než každý skutečný telefon, a přetéká víc.
  //
  // Co se nevejde: souhlas a formulář na jedné desce. Nahoře musí stát
  // věta o tom, co se stáhne a co se neodesílá, pod ní pole na token
  // a tlačítko, dole seznam lidí, tedy odpověď na otázku, kdo z nás už
  // se připojil. Návod na vyrobení tokenu jen ke čtení už za rozbalením
  // je (ušetřil 224 bodů) a dál se sbalit nedá: schovat se smí to, co
  // si člověk přečte jednou, ne to, k čemu tlačítkem svoluje.
  'Připojení k GitHubu': 'souhlas, pole na token a seznam lidí na jedné '
    + 'desce; návod k tokenu už je za rozbalením a věta o tom, co se '
    + 'odesílá, se schovat nesmí',
  'Timesheet': 'přehled, ruční zápis hodin a výpis dnů na jedné ploše',
  'První spuštění': 'čtyři gesta a tři čísla, bez nich se přístroj neuvede do provozu',
  // Jediná výjimka, která platí JEN pro tenhle rámeček a ne pro appku.
  // Rámeček galerie měří 302 bodů na šířku, což není žádný iPhone: nejužší,
  // který iOS obsluhuje, má 375. Nabídka proto v galerii zůstává na dvou
  // sloupcích a devatenáct modulů se do deseti řad nevejde. V appce se od
  // 360 bodů výš kreslí ve třech sloupcích, tedy v šesti řadách, a vejde
  // se od iPhonu SE nahoru (změřeno: 375 na 667 přetečení 0, 390 na 844
  // přetečení 0, 1440 na 900 čtyři sloupce a přetečení 0).
  'Hlavní nabídka': 'devatenáct modulů, rámeček galerie je užší než každý '
    + 'skutečný telefon, v appce se od 360 bodů kreslí tři sloupce',
  // Ukázka je schválně malá (tři lidé, tři repozitáře, pět týdnů)
  // a stejně přetéká: hero, graf, matice pruhů po lidech a tři
  // významy nuly po repozitářích jsou celý smysl obrazovky a žádný
  // z nich se nedá vypustit, aniž by referenční list lhal.
  'GitHub': 'matice lidí a repozitářů se na jednu desku poctivě '
    + 'nevejde, hlava s oknem souboru zůstává nahoře'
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
  // Konzole se hlídá dál, i když v galerii žádná data nejsou. Skript
  // v ní pořád je a chyba uvnitř něj se sama neohlásí, jen se tiše
  // vytiskne, a galerie by pak vypadala celá, jen rozbitá.
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      errs.push('konzole: ' + m.text());
    }
  });
  await p.goto(file);
  await p.waitForTimeout(500);

  // Že v galerii nezůstala vymyšlená data. Dřív se tady kontrolovalo
  // přesně obrácené tvrzení, tedy že ukázková databáze dorazila, a byl
  // to tehdy správný požadavek. Teď platí opak a hlídá se stejně
  // důsledně: sestavení hlídá jména ve zdroji, tohle hlídá to, co
  // z galerie doopravdy vyleze do prohlížeče.
  const data = await p.evaluate(() => {
    const E = window.Etalon || {};
    const d = E.db || {};
    return {
      dbJe: !!E.db,
      ukazkaJe: typeof E.ukazka === 'function',
      radku: ['zakazky', 'klienti', 'zaznamy', 'platby']
        .reduce((a, k) => a + (d[k] || []).length, 0)
    };
  });
  if (data.ukazkaJe || data.dbJe || data.radku) {
    errs.push('v galerii jsou data, a být tam nemají: ' + data.radku + ' řádků');
  }

  // Prázdný rámeček se vejde vždycky, takže by tabulka dole mohla být
  // samá nula a nikdo by nepoznal, že se měří nic. Tvar se posuzovat
  // musí, tak se aspoň spočítá, kolik obrazovek má na sobě text.
  const psane = await p.evaluate(() =>
    [...document.querySelectorAll('.phone-slot .screen')]
      .filter(e => e.innerText.trim().length >= 12).length);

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

  console.log('\ndata v galerii: žádná, a tak to má být. Obrazovky nesou zástupný');
  console.log('obsah z fragmentů, ' + psane + ' z ' + den.length + ' má na sobě text.');
  console.log('Rozpočty níž se tedy měří na kratším obsahu, než jaký na obrazovku');
  console.log('doopravdy přijde. Hlídá se tvar a kontrast, ne jestli se vejde plná');
  console.log('obrazovka: zástupný text se vejde skoro vždycky. Viz hlavičku souboru.');
  console.log('chyby v konzoli: ' + (errs.length ? errs.join(' | ') : 'žádné'));
  console.log('obrazovek: ' + den.length + ', problémových: ' + spatne +
              ', rolujících se s výjimkou: ' + vyjimek);
  console.log('snímky sekcí:\n  ' + shots.join('\n  '));
  process.exit(spatne || errs.length ? 1 : 0);
})();
