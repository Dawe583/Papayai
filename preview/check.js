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
const zlib = require('zlib');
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
  // Odkazů jsou čtyři, ne dva: Data, Připojení, Přihlášení a Rejstřík.
  // Přihlášení přibylo a nestálo ani bod, mřížka .cesty měla volnou
  // buňku. Změřeno: přetečení 261 bodů s odkazem i bez něj.
  'Settings': 'hodnoty pro runway na desce, čtyři šuplíky a čtyři odkazy; '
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
  // Detail klienta roste se seznamem zakázek, tedy je to rolující se
  // obrazovka z podstaty a byla jí dřív, než na ni přibyla krytka
  // Smazat kartu. Změřeno v appce, ne v rámečku, na kartě s jednou,
  // čtyřmi a osmi zakázkami (přetečení v bodech, bez krytky a s ní):
  //
  //   iPhone Air 402 na 874     0 / 0 / 0        0 / 0 / 43
  //   iPhone 14  390 na 844     0 / 0 / 3        0 / 0 / 73
  //   iPhone SE  375 na 667     0 / 87 / 180    19 / 157 / 250
  //
  // Na SE tedy karta se čtyřmi zakázkami přetékala o 87 bodů už předtím.
  // V galerii to nebylo vidět jen proto, že ukázka nese jednu zakázku.
  //
  // Co se nedá ubrat: čísla (kolik u mě utratil), další krok, seznam
  // zakázek a kontakt odpovídají každý na jinou otázku, a mazání karty
  // je jediná cesta, jak kartu z přístroje dostat. Do řádky u paty se
  // krytka nevejde na šířku: rámeček galerie dává řádce 192 bodů a
  // Napsat s adresou (109) plus Slíbit (72) z toho nechá jedenáct.
  'Detail klienta': 'roste se seznamem zakázek, na iPhonu SE přetékal '
    + 'o 87 bodů při čtyřech zakázkách už před krytkou Smazat kartu',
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

/* Rozbalení PNG ze snímku. Playwright vrací obrázek jako PNG a měřit se
   musí na pixelech, ne na tokenech, takže se musí rozbalit tady: knihovna
   na to v tomhle prostředí není a náhled na síť nesahá. Snímek z prohlížeče
   je vždycky osmibitový RGB nebo RGBA bez prokládání, jiný tvar je chyba
   a řekne to nahlas. */
function dekodujPng(buf) {
  let i = 8, w = 0, h = 0, typ = 0;
  const kusy = [];
  while (i + 8 <= buf.length) {
    const delka = buf.readUInt32BE(i);
    const znacka = buf.toString('ascii', i + 4, i + 8);
    const telo = buf.slice(i + 8, i + 8 + delka);
    if (znacka === 'IHDR') {
      w = telo.readUInt32BE(0);
      h = telo.readUInt32BE(4);
      typ = telo[9];
      if (telo[8] !== 8 || (typ !== 2 && typ !== 6) || telo[12] !== 0) {
        throw new Error('neočekávaný tvar PNG ze snímku');
      }
    } else if (znacka === 'IDAT') kusy.push(telo);
    else if (znacka === 'IEND') break;
    i += 12 + delka;
  }
  const kan = typ === 6 ? 4 : 3;
  const syrove = zlib.inflateSync(Buffer.concat(kusy));
  const px = Buffer.alloc(w * h * kan);
  const radek = w * kan;
  for (let y = 0; y < h; y++) {
    const filtr = syrove[y * (radek + 1)];
    const zdroj = y * (radek + 1) + 1;
    const cil = y * radek;
    for (let x = 0; x < radek; x++) {
      const a = x >= kan ? px[cil + x - kan] : 0;
      const b = y > 0 ? px[cil - radek + x] : 0;
      const c = (x >= kan && y > 0) ? px[cil - radek + x - kan] : 0;
      const s = syrove[zdroj + x];
      let v;
      if (filtr === 0) v = s;
      else if (filtr === 1) v = s + a;
      else if (filtr === 2) v = s + b;
      else if (filtr === 3) v = s + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = s + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c));
      }
      px[cil + x] = v & 255;
    }
  }
  return { w, h, kan, px };
}

const jasKanalu = (r, g, b) => {
  const v = [r, g, b].map(x => x / 255)
    .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const pomerJasu = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/* Kde se drobný text nesmí měřit proti tokenu. Sklo a povrch předmětu
   (--surf-a) i drážka (--well-a se stínem uvnitř) jsou jiný podklad než
   panel, a právě proti panelu je tuš 3 změřená. Přesně tahle past je
   popsaná v 03-design.md, oddíl Druhé měření: "jakmile přes panel jde
   jakákoliv další vrstva, token lže ve prospěch návrhu".

   Podklad se pojmenovává podle toho, který vzor sedl, ne podle první
   třídy prvku: drážka data stojí v řádku Settings jako span s třídami
   v a datum a podle třídy by se hlásila jako "v". */
const PODKLADY = [
  ['.s-report .papir', 'papír reportu'],
  ['.datum', 'drážka data'],
  ['.volic', 'drážka voliče'],
  ['.groove', 'drážka pole'],
  ['.lever', 'drážka páčky'],
  ['.well', 'studna'],
  ['.obj', 'předmět'],
  ['.instrument', 'přístroj'],
  ['.gauge', 'ukazatel'],
  ['.flap', 'klapka'],
  ['.medallion', 'medailon']
];

/* Sběr políček drobného textu, který na panelu neleží. Vrací je
   v souřadnicích stránky, aby se daly vyfotit.

   Políčko textu je rámeček řádku, ne box prvku: box segmentu voliče je
   44 bodů vysoký kvůli neviditelnému rozšíření cíle ťuknutí a sahá tedy
   devět bodů nad i pod písmena, do cizího obsahu. Bere se proto rámeček
   z Range přes obsah prvku, u polí řádek vystředěný v jejich výplni,
   a ještě se ořízne tím, co prvek ořezává: text na papíru reportu se
   roluje a jeho box pokračuje daleko pod hranu papíru. */
const SBER_TEXTU = (podklady) => {
  const orezano = el => {
    const r = el.getBoundingClientRect();
    const box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    let n = el.parentElement;
    while (n) {
      const s = getComputedStyle(n);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const q = n.getBoundingClientRect();
        box.l = Math.max(box.l, q.left);
        box.t = Math.max(box.t, q.top);
        box.r = Math.min(box.r, q.right);
        box.b = Math.min(box.b, q.bottom);
      }
      n = n.parentElement;
    }
    return box;
  };
  // Co není vidět, se neměří: opticky schované nativní datum leží pod
  // drážkou s nulovou průhledností a měřit jeho tisk by byl nesmysl.
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };

  const out = [];
  let poradi = 0;
  document.querySelectorAll('.phone-slot').forEach(slot => {
    const cap = slot.querySelector('.slot-cap');
    const scr = slot.querySelector('.screen');
    if (!scr) return;
    scr.querySelectorAll('*').forEach(el => {
      let jmenoPodkladu = null;
      for (const dvojice of podklady) {
        if (el.matches(dvojice[0]) || el.closest(dvojice[0])) { jmenoPodkladu = dvojice[1]; break; }
      }
      if (!jmenoPodkladu) return;
      const pole = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
      const text = pole
        ? (el.value || el.placeholder || '')
        : [...el.childNodes].filter(n => n.nodeType === 3)
            .map(n => n.textContent.trim()).join('');
      if (!text) return;
      if (!videt(el)) return;
      const s = getComputedStyle(el);
      // Drobný text je popisek a řádek seznamu, tedy do 14,5 bodu
      // (03-design.md, Typografie: řádek 17, popisek 12). Velká čísla
      // a klapky mají vlastní laťku a měří se jinde.
      const px = parseFloat(s.fontSize);
      if (px > 14.5) return;
      const clip = orezano(el);
      let radky;
      if (pole) {
        const r = el.getBoundingClientRect();
        const stred = (r.top + r.bottom) / 2;
        radky = [{ left: r.left + parseFloat(s.paddingLeft),
                   right: r.right - parseFloat(s.paddingRight),
                   top: stred - px * 0.62, bottom: stred + px * 0.62 }];
      } else {
        const rg = document.createRange();
        rg.selectNodeContents(el);
        radky = [...rg.getClientRects()];
      }
      let vzato = false;
      radky.forEach(q => {
        const x = Math.max(q.left, clip.l), y = Math.max(q.top, clip.t);
        const w = Math.min(q.right, clip.r) - x;
        const h = Math.min(q.bottom, clip.b) - y;
        if (w < 2 || h < 2) return;
        vzato = true;
        out.push({
          obrazovka: cap ? cap.textContent.trim() : '?',
          podklad: jmenoPodkladu,
          znacka: el.tagName.toLowerCase() +
            (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''),
          text: text.slice(0, 20),
          px,
          tus: s.color,
          x: x + window.scrollX, y: y + window.scrollY, w, h
        });
      });
      if (vzato) el.dataset.mereno = String(poradi++);
    });
  });
  return out;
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

  /* DROBNÝ TEXT, KTERÝ NELEŽÍ NA PANELU.
     Tabulka výš je tokenový výpočet: tuš proti tokenu panelu. Neříká nic
     o textu, pod kterým panel není, tedy o skle a povrchu předmětu
     (--surf-a) a o drážce (--well-a plus vnitřní stín). Právě tam token
     lže, a je to past pojmenovaná v 03-design.md, oddíl Druhé měření:
     tokenový výpočet hlásil mikropopisku 4.54:1 a pixely pod ním 4.40:1.
     Designový balík ze 14. srpna kvůli tomu zavedl vlastní tuš segmentu
     voliče (--ink-volic), ale brána, která ten rozdíl umí najít, tu do
     teď nebyla: kdo by tuš segmentu vrátil na tuš 3, nedozvěděl by se
     nic.

     Měří se stejně, jako to popisuje doktrína: písmu se sebere barva
     i rytina, stránka se vyfotí a v políčku textu se najde nejsvětlejší
     a nejtmavší vykreslený pixel podkladu. Platí ten horší z obou, laťka
     je 4.5:1 (03-design.md, Přístupnost bod 1).

     Rámeček galerie obrazovku zmenšuje, ale poměrům to nevadí: zmenšuje
     se s ní i dosah vnitřního stínu drážky, takže stín leží pod textem
     ve stejném poměru jako v appce. Co galerie neukáže, je obsah, který
     do fragmentu nikdo nenapsal, viz hlavičku souboru. */
  const textNaPodkladu = [];
  for (const skin of ['skin-den', 'skin-noc']) {
    await p.evaluate(s => {
      document.body.className = s;
      document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
    }, skin);
    await p.waitForTimeout(350);
    const policka = await p.evaluate(SBER_TEXTU, PODKLADY);
    // Barvu písma i rytinu je nutné sebrat naráz: rytina je text-shadow
    // a kreslila by se dál i pod průhledným písmem.
    const skryv = await p.addStyleTag({ content:
      '[data-mereno], [data-mereno]::placeholder {' +
      ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
      ' text-shadow: none !important; caret-color: transparent !important; }' });
    await p.waitForTimeout(200);
    for (const k of policka) {
      const snimek = await p.screenshot({ fullPage: true,
        clip: { x: k.x, y: k.y, width: Math.max(1, k.w), height: Math.max(1, k.h) } });
      const d = dekodujPng(snimek);
      let nejtmavsi = 2, nejsvetlejsi = -1;
      for (let i = 0; i < d.w * d.h; i++) {
        const o = i * d.kan;
        const L = jasKanalu(d.px[o], d.px[o + 1], d.px[o + 2]);
        if (L < nejtmavsi) nejtmavsi = L;
        if (L > nejsvetlejsi) nejsvetlejsi = L;
      }
      const m = String(k.tus).match(/[\d.]+/g).map(Number);
      const Lt = jasKanalu(m[0], m[1], m[2]);
      textNaPodkladu.push({ skin: skin.slice(5), ...k,
        nejhorsi: Math.min(pomerJasu(Lt, nejtmavsi), pomerJasu(Lt, nejsvetlejsi)) });
    }
    await skryv.evaluate(n => n.remove());
  }
  await p.evaluate(() =>
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno')));

  const propadlo = textNaPodkladu.filter(t => t.nejhorsi < 4.5);
  console.log('\nkontrast drobného textu na skle a v drážce, měřený na vykreslených pixelech:');
  console.log('  políček ' + textNaPodkladu.length + ' na obou skinech, laťka 4.5:1');
  const ukaz = (propadlo.length ? [...propadlo].sort((a, b) => a.nejhorsi - b.nejhorsi) : [...textNaPodkladu].sort((a, b) => a.nejhorsi - b.nejhorsi).slice(0, 5));
  ukaz.forEach(t => console.log(
    '  ' + t.nejhorsi.toFixed(2).padStart(6) + ':1  ' + t.skin.padEnd(4) + ' ' +
    (t.px + 'px').padStart(7) + '  ' + t.obrazovka.padEnd(16) + ' ' +
    t.podklad.padEnd(15) + ' ' + t.znacka.padEnd(16) + ' ' + JSON.stringify(t.text) +
    (t.nejhorsi < 4.5 ? '   POD LAŤKOU' : '')));
  if (!propadlo.length) console.log('  nic pod laťkou, výš je pět nejtěsnějších');
  // Prázdný sběr by prošel tiše, a přesně tím brány pustily balík.
  // Volič, drážka data a papír reportu na obrazovkách jsou, tak se musí
  // najít; kdyby zmizely, není co měřit a je to chyba, ne úspěch.
  const podklady = new Set(textNaPodkladu.map(t => t.podklad));
  const chybi = ['drážka voliče', 'drážka data', 'papír reportu', 'předmět']
    .filter(x => !podklady.has(x));
  if (chybi.length) console.log('  POTÍŽ: měření nenašlo podklad: ' + chybi.join(', '));
  const kontrastPotizi = propadlo.length + chybi.length;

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
              ', rolujících se s výjimkou: ' + vyjimek +
              ', drobného textu pod laťkou: ' + kontrastPotizi);
  console.log('snímky sekcí:\n  ' + shots.join('\n  '));
  process.exit(spatne || errs.length || kontrastPotizi ? 1 : 0);
})();
