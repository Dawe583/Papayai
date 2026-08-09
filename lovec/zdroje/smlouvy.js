/* Lovec, zdroj 3: Registr smluv.

   Ne kvůli poptávce, kvůli cenám. Registr smluv říká, co stát za tuhle
   práci doopravdy zaplatil, a to je jediná tvrdá zpětná vazba na ceník,
   která se dá sehnat zdarma. Odpověď, kterou tenhle zdroj dává, zní:
   za web se v pásmu do dvou milionů běžně platí tolik a tolik.

   POZOR, tohle je ta nejcitlivější věc v celém Lovci. Měsíční dumpy nesou
   osobní údaje (jména osob, které smlouvu podepsaly a schválily, adresy,
   kontakty) a kdo si dump stáhne, stává se podle GDPR správcem se všemi
   povinnostmi. Proto se tenhle zdroj chová takhle:

   1. Dump se nikdy neukládá na disk. Streamuje se, zpracuje za běhu
      a zahodí. Co se neuloží, to není potřeba mazat a nemůže to uniknout.
   2. Ven jdou jen agregáty: co (kategorie práce), za kolik (medián a meze),
      kdo dodal (IČO), odkaz a datum. Nikdy jméno, nikdy adresa, nikdy
      kontakt, nikdy celý text smlouvy.
   3. Text předmětu se čte jen proto, aby se smlouva zařadila do kategorie.
      Do výstupu se nedostane ani slovo z něj. Kdo sem přidá "predmet"
      do položky, ruší celé tohle rozhodnutí.
   4. Dodavatel je číslo, ne jméno. IČO má i fyzická osoba podnikající
      a její obchodní jméno je jméno člověka, takže se jméno neukládá
      vůbec. Kdo potřebuje vědět, kdo za tím číslem stojí, najde si ho
      v ARESu sám a vědomě.

   Dumpy jsou měsíční, kolem 125 MB, a index k nim je na
   data.smlouvy.gov.cz/index.xml. Jeden běh přečte nejvýš jeden dump
   a jen tehdy, když ho ještě nečetl, viz paměť níž. */

'use strict';

const zlib = require('zlib');
const { Readable } = require('stream');

const { denZTextu, cislo, median, bezZnacek, orizni } = require('./nastroje');
const { CENA_OD, CENA_DO } = require('./hlidac');

const INDEX = 'https://data.smlouvy.gov.cz/index.xml';

/* Odkaz na detail smlouvy. Adresu bereme z indexu jen tehdy, když vede
   sem, jinak ji skládá kód z id. Zámek proti tomu, aby odkaz z cizích dat
   vedl kamkoli jinam, stejně jako u zakázek v posud.js. */
const DOMENA = 'https://smlouvy.gov.cz/';
const ODKAZ_SMLOUVY = 'https://smlouvy.gov.cz/smlouva/';

/* Meze jsou schválně stejné jako u zakázek. Cena mimo ně se nedá porovnat
   s ničím, co by David dělal, a medián by ji jen utrhl. */
const CASTKA_OD = CENA_OD;
const CASTKA_DO = CENA_DO;

/* Kolik smluv se pod rukama nejvýš přečte. Měsíční dump má řádově sto tisíc
   záznamů, tohle je strop na běh, ne cíl. */
const ZAZNAMU_NEJVIC = 400000;

/* Do souboru jde z každé kategorie jen hrstka odkazů na ukázku. Medián se
   počítá ze všech, ukázky jsou na to, aby šlo kliknout a podívat se. */
const VZORKU_NA_KATEGORII = 20;
const HODNOT_NA_KATEGORII = 5000;

const CEKANI_INDEX_MS = 30000;
const CEKANI_DUMP_MS = 600000;

/* Pořadí rozhoduje: první kategorie, která sedí, vyhrává. Školení a reklama
   jsou schválně před aplikacemi, protože "školení k informačnímu systému"
   je školení, ne vývoj. Kategorie kopírují ceník z docs/09-agent.md, aby se
   medián dal porovnat s vlastní cenou řádek po řádku. */
const KATEGORIE = [
  { klic: 'web', slova: ['webov', 'webu', 'www', 'internetov', 'e-shop', 'eshop', 'redakcn', 'redakčn'] },
  { klic: 'skoleni', slova: ['skolen', 'školen', 'kurz', 'vzdelav', 'vzděláv', 'lektor'] },
  { klic: 'reklama', slova: ['reklam', 'kampan', 'kampaň', 'propagac', 'marketing', 'inzerc'] },
  { klic: 'automatizace', slova: ['automatiz', 'integrac', 'chatbot', 'umele inteligence', 'umělé inteligence', 'jazykov', 'datov sklad'] },
  { klic: 'aplikace', slova: ['aplikac', 'informacn system', 'informační systém', 'portal', 'portál', 'software', 'vyvoj', 'vývoj', 'programov'] },
];

function zarad(predmet) {
  const text = predmet.toLowerCase();
  for (const k of KATEGORIE) {
    if (k.slova.some((s) => text.indexOf(s) >= 0)) return k.klic;
  }
  return null;
}

/* ----------------------------------------------------------------
   XML. Vlastní čtení, protože z celého dumpu je potřeba pět polí
   a parser by do procesu, který zpracuje 125 MB cizího textu,
   přinesl cizí kód i tranzitivní závislosti. Stejná úvaha jako
   u ověřovače schématu v overit.js.
   ---------------------------------------------------------------- */

/** Obsah prvního prvku daného jména. Jmenný prostor se přeskakuje, protože
    dump ho podle verze má i nemá. */
function vytahni(blok, jmena) {
  for (const jmeno of jmena) {
    const vzor = new RegExp('<(?:[A-Za-z0-9]+:)?' + jmeno + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?' + jmeno + '>', 'i');
    const m = blok.match(vzor);
    if (m && m[1].trim()) return bezZnacek(m[1]).trim();
  }
  return '';
}

function vytahniVse(blok, jmeno) {
  const vzor = new RegExp('<(?:[A-Za-z0-9]+:)?' + jmeno + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?' + jmeno + '>', 'gi');
  const nalezene = [];
  let m;
  while ((m = vzor.exec(blok)) !== null) nalezene.push(bezZnacek(m[1]).trim());
  return nalezene;
}

/** Vnořené bloky se vrací syrové, bez rozbalení značek. Rozbalit je dřív by
    znamenalo, že z &amp;#60;ico&amp;#62; v cizím textu vznikne opravdový prvek
    a záznam si podstrčí jiné IČO, než jaké v něm doopravdy je. */
function blokyVBloku(blok, jmeno) {
  const vzor = new RegExp('<(?:[A-Za-z0-9]+:)?' + jmeno + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?' + jmeno + '>', 'gi');
  const nalezene = [];
  let m;
  while ((m = vzor.exec(blok)) !== null) nalezene.push(m[1]);
  return nalezene;
}

const ZACATEK = /<(?:[A-Za-z0-9]+:)?zaznam(?:\s[^>]*)?>/i;
const KONEC = /<\/(?:[A-Za-z0-9]+:)?zaznam\s*>/i;

/* Nedokončený záznam nesmí růst donekonečna. Jeden záznam má jednotky
   kilobajtů, takže megabajt bez konce znamená, že se tvar dumpu změnil,
   a ne že je záznam velký. */
const ZBYTEK_NEJVIC = 1000000;

/** Proud na bloky jednoho záznamu. Blok se předá dál a hned zapomene,
    takže v paměti nikdy neleží víc než jedna smlouva. */
async function poZaznamech(proud, naZaznam) {
  const dekoder = new TextDecoder('utf-8');
  let zbytek = '';
  let dost = false;

  for await (const kus of proud) {
    zbytek += dekoder.decode(kus, { stream: true });

    for (;;) {
      const m = zbytek.match(KONEC);
      if (!m) break;
      const konec = m.index;
      const zacatek = zbytek.search(ZACATEK);
      const blok = (zacatek >= 0 && zacatek < konec) ? zbytek.slice(zacatek, konec) : '';
      zbytek = zbytek.slice(konec + m[0].length);
      if (blok && naZaznam(blok) === false) { dost = true; break; }
    }

    // Konec cyklu proud zruší sám, cancel() by na zamčeném proudu spadl.
    if (dost) break;
    if (zbytek.length > ZBYTEK_NEJVIC) zbytek = zbytek.slice(-ZBYTEK_NEJVIC);
  }
}

/* ----------------------------------------------------------------
   Index a výběr dumpu.
   ---------------------------------------------------------------- */

/** Z indexu se bere adresa a otisk. Jména prvků se mezi verzemi liší,
    tak se hledá podle tvaru: adresa je řetězec, který začíná na https
    a končí na .xml nebo .xml.gz, otisk je čtyřicet znaků hexa. */
function dumpyZIndexu(xml) {
  const dumpy = [];
  const bloky = xml.split(/<\/(?:[A-Za-z0-9]+:)?dump>/i);

  for (const blok of bloky) {
    const adresa = (blok.match(/https:\/\/[^\s"'<>]+\.xml(?:\.gz)?/i) || [])[0];
    if (!adresa) continue;
    const rok = Number(vytahni(blok, ['rok']));
    const mesic = Number(vytahni(blok, ['mesic']));
    const otisk = (blok.match(/\b[0-9a-f]{40}\b/i) || [])[0] || null;
    if (!Number.isInteger(rok) || !Number.isInteger(mesic) || mesic < 1 || mesic > 12) continue;
    dumpy.push({ rok, mesic, adresa, otisk, klic: rok + '-' + String(mesic).padStart(2, '0') });
  }

  return dumpy;
}

/** Nejnovější dump, který není z budoucnosti. Rozdělaný měsíc se bere taky:
    dump za probíhající měsíc existuje a doplňuje se, jen není celý. */
function nejnovejsi(dumpy, dnes) {
  const ted = dnes.slice(0, 7);
  return dumpy
    .filter((d) => d.klic <= ted)
    .sort((a, b) => (a.klic < b.klic ? 1 : -1))[0] || null;
}

/* ----------------------------------------------------------------
   Jedna smlouva na agregát.
   ---------------------------------------------------------------- */

/** Z bloku se bere pět věcí a text předmětu není mezi nimi: ten slouží jen
    k zařazení a hned se zahodí. Vrací null pro všechno, co se nedá zařadit,
    ocenit ani odkázat. */
function agregatZeZaznamu(blok) {
  const predmet = vytahni(blok, ['predmet', 'popis']);
  if (!predmet) return null;

  const kategorie = zarad(predmet);
  if (!kategorie) return null;

  const castka = cislo(vytahni(blok, [
    'hodnotaBezDph', 'hodnotaVcetneDph', 'castkaBezDph', 'castkaSDph', 'hodnota',
  ]));
  if (castka === null || castka < CASTKA_OD || castka > CASTKA_DO) return null;

  const datum = denZTextu(vytahni(blok, ['datumUzavreni', 'casZverejneni', 'datum']));
  if (!datum) return null;

  const odkaz = vytahni(blok, ['odkaz', 'link']);
  let url = null;
  if (odkaz.startsWith(DOMENA)) {
    url = orizni(odkaz, 200);
  } else {
    const id = vytahni(blok, ['idVerze', 'idSmlouvy']).replace(/\D/g, '');
    if (id) url = ODKAZ_SMLOUVY + id;
  }
  if (!url) return null;

  /* Dodavatel. Zadavatel dump zveřejnil a je v záznamu první, dodavatel je
     smluvní strana. Když dump smluvní stranu nemá pojmenovanou takhle, bere
     se druhé IČO v pořadí, a když je jediné, tak to jediné. Je to odhad
     tvaru, ne jistota, a patří mezi věci ke kontrole po prvním ostrém běhu,
     viz README. Ukládá se jen číslo, nikdy jméno. */
  const strany = blokyVBloku(blok, 'smluvniStrana');
  let ico = null;
  if (strany.length) {
    ico = (strany.map((s) => vytahni(s, ['ico'])).find((i) => /^\d{8}$/.test(i))) || null;
  }
  if (!ico) {
    const vsechna = vytahniVse(blok, 'ico').filter((i) => /^\d{8}$/.test(i));
    ico = vsechna.length > 1 ? vsechna[1] : (vsechna[0] || null);
  }

  return { kategorie, castka: Math.round(castka), datum, url, dodavatelIco: ico };
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

async function stahniIndex(prostredi) {
  const odpoved = await prostredi.stahni(INDEX, { cekaniMs: CEKANI_INDEX_MS });
  if (!odpoved.ok) throw new Error('index registru smluv vrátil ' + odpoved.status);
  return dumpyZIndexu(await odpoved.text());
}

/** Tělo dumpu jako proud. Soubor s příponou .gz je gzip sám o sobě, ne jen
    přenosové kódování, takže ho musí rozbalit kód, ne knihovna HTTP. */
async function proudDumpu(prostredi, adresa) {
  const odpoved = await prostredi.stahni(adresa, { cekaniMs: CEKANI_DUMP_MS });
  if (!odpoved.ok) throw new Error('dump vrátil ' + odpoved.status);
  if (!odpoved.body) throw new Error('dump nemá tělo');

  if (/\.gz$/i.test(adresa)) {
    const rozbal = zlib.createGunzip();
    Readable.fromWeb(odpoved.body).pipe(rozbal);
    return rozbal;
  }
  return odpoved.body;
}

async function seber(prostredi) {
  const pamet = prostredi.pamet;
  const minule = pamet.cti('smlouvy') || {};

  const dumpy = await stahniIndex(prostredi);
  if (!dumpy.length) throw new Error('v indexu registru smluv nejsou žádné dumpy');

  const dump = nejnovejsi(dumpy, prostredi.den);
  if (!dump) throw new Error('v indexu není žádný dump z minulosti');

  // Dump za probíhající měsíc se doplňuje, takže se čte znovu, až se změní
  // otisk. Uzavřený měsíc se stejným otiskem se podruhé nestahuje: 125 MB
  // za nic je 125 MB za nic.
  if (minule.mesic === dump.klic && minule.otisk && minule.otisk === dump.otisk) {
    return { polozky: [], souhrn: {}, dotazu: 1, nezmeneno: true, mesic: dump.klic, otisk: dump.otisk };
  }

  const proud = await proudDumpu(prostredi, dump.adresa);

  const hodnoty = new Map();
  const vzorky = new Map();
  let zaznamu = 0;
  let sedlo = 0;
  let oriznuto = false;

  await poZaznamech(proud, (blok) => {
    zaznamu++;
    const a = agregatZeZaznamu(blok);
    if (a) {
      sedlo++;
      if (!hodnoty.has(a.kategorie)) { hodnoty.set(a.kategorie, []); vzorky.set(a.kategorie, []); }
      const seznam = hodnoty.get(a.kategorie);
      if (seznam.length < HODNOT_NA_KATEGORII) seznam.push(a.castka);
      const ukazky = vzorky.get(a.kategorie);
      if (ukazky.length < VZORKU_NA_KATEGORII) ukazky.push(a);
    }
    if (zaznamu >= ZAZNAMU_NEJVIC) { oriznuto = true; return false; }
    return true;
  });

  if (zaznamu === 0) throw new Error('v dumpu nejsou záznamy, tvar se změnil');

  const souhrn = {};
  for (const [kategorie, cisla] of hodnoty) {
    souhrn[kategorie] = {
      pocet: cisla.length,
      median: median(cisla),
      nejmensi: Math.min.apply(null, cisla),
      nejvetsi: Math.max.apply(null, cisla),
    };
  }

  const polozky = [];
  for (const ukazky of vzorky.values()) polozky.push(...ukazky);

  // Pamatuje se až po přečtení celého dumpu, ze stejného důvodu jako v res.js:
  // oříznutý běh nemá příštímu tvrdit, že je hotovo.
  if (!oriznuto) {
    pamet.zapis('smlouvy', { mesic: dump.klic, otisk: dump.otisk, kdy: prostredi.den, pocet: sedlo });
  }

  return {
    polozky,
    souhrn,
    dotazu: 2,
    nezmeneno: false,
    mesic: dump.klic,
    otisk: dump.otisk,
    dump: dump.adresa,
    zaznamu,
    sedlo,
    oriznuto,
  };
}

module.exports = {
  jmeno: 'smlouvy',
  nazev: 'Registr smluv',
  licence: 'otevřená data, povinné zveřejnění nad 50 000 Kč',
  uvedeniZdroje: 'Data: Registr smluv, https://smlouvy.gov.cz',
  povinny: false,
  limit: {
    strop: 'bez uvedeného stropu, dumpy jsou měsíční',
    dotazuZaBeh: 2,
    prodlevaMs: 0,
  },
  seber,
  INDEX, KATEGORIE, CASTKA_OD, CASTKA_DO, VZORKU_NA_KATEGORII,
  dumpyZIndexu, nejnovejsi, agregatZeZaznamu, poZaznamech, zarad, blokyVBloku,
};
