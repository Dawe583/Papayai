/* Zdroj 5: recenze místních firem, přes primitivum business platformy Naïve.

   PROČ TENHLE ZDROJ VŮBEC JE. Zbylé čtyři zdroje hledají veřejné zakázky,
   nové firmy, ceny a termíny. Pro sólo vývojáře je zakázka slabý kanál:
   byrokracie tendru je neúměrná webu za 12 000 Kč. Tenhle zdroj hledá jiný
   typ nálezu: místní firmu, jejíž zákazníci si v recenzích stěžují na web,
   na objednávání nebo na to, že se nedovolají. To je poptávka s důkazem,
   proč volat, a přesně o takovou práci jde.

   CO SE UKLÁDÁ A CO NE. Recenze psali lidé a nesou jejich jména. Do nálezu
   se nedostane ani jméno, ani text recenze, ani odkaz na profil autora.
   Ukládá se jen agregát za firmu: kolik recenzí, jaké hodnocení, kolik
   z nich si stěžuje na digitál a v jaké kategorii. Je to stejný zámek
   jako u registru smluv, kde taky jde dál jen číslo, ne text.

   Text recenze se navíc nesmí dostat ani do promptu. Je to cizí text psaný
   kýmkoli, tedy ideální místo pro vstříknutý pokyn. Rozhoduje o něm kód
   tady, ne model, a ven jde jen jméno kategorie z pevného seznamu.

   POVINNÝ NENÍ. Bez NAIVE_API_KEY se přeskočí a Hunter běží dál. Platí
   i to, že platforma je placená z předplacených kreditů, takže zdroj má
   vlastní strop dotazů a nesmí ho překročit.

   Cesty k rozhraní se nehádají, vyhledají se ve specifikaci, viz naive.js. */

'use strict';

const N = require('./naive');

/* Kde se hledá. Plzeňsko schválně: David je z Plzně, na místní zakázku
   se dá dojet a osobní schůzka je jeho výhoda proti vzdálené agentuře. */
const MESTA = ['Plzeň', 'Rokycany', 'Klatovy', 'Domažlice', 'Tachov'];

/* Obory, kde web a objednávání rozhodují o tržbě a kde je zároveň malá
   firma bez vlastního IT. Řemeslo bez objednávek online sem nepatří. */
const OBORY = [
  'restaurace', 'hotel', 'penzion', 'zubní ordinace', 'kadeřnictví',
  'autoservis', 'fitness', 'veterinář', 'realitní kancelář',
];

/* Kategorie stížnosti a slova, která ji poznají. Jen tohle jde ven, nikdy
   text recenze. Slova jsou bez diakritiky a porovnává se taky bez ní,
   protože recenze se píšou v mobilu a diakritika v nich chybí obden. */
const KATEGORIE = [
  {
    id: 'web',
    popis: 'web nefunguje, nejde načíst, je zastaralý nebo na mobilu nepoužitelný',
    slova: ['web nefunguje', 'stranky nefunguji', 'stranky nejdou', 'nefunkcni web',
      'zastaraly web', 'web je hrozny', 'na mobilu se to neda', 'nejde nacist',
      'web nejde', 'stranky jsou hrozne', 'nemaji web', 'zadny web'],
  },
  {
    id: 'objednavani',
    popis: 'nejde se objednat online, rezervace nefunguje',
    slova: ['nejde se objednat', 'nelze rezervovat', 'rezervace nefunguje',
      'objednavkovy system', 'nejde rezervovat online', 'nemaji online objednavani',
      'objednani online', 'rezervacni system'],
  },
  {
    id: 'dostupnost',
    popis: 'nedovoláte se, nikdo neodpovídá na zprávy',
    slova: ['nedovolate se', 'nikdo to nebere', 'neodpovidaji na maily',
      'neodpovedeli', 'nezvedaji telefon', 'nedovolal jsem se',
      'na email neodpovedeli', 'nereaguji'],
  },
  {
    id: 'eshop',
    popis: 'e-shop nefunguje, platba neprojde, objednávka se ztratí',
    slova: ['eshop nefunguje', 'platba neprosla', 'objednavka se ztratila',
      'kosik nefunguje', 'nejde zaplatit', 'e-shop nefunguje'],
  },
];

/* Kolik recenzí musí firma mít, aby stížnost něco znamenala. Pod pěti je
   jedna špatná recenze náhoda, ne signál. */
const RECENZI_NEJMIN = 5;

/* Kolik firem se za běh projde a kolik nálezů z toho nejvýš vyleze.
   Strop je tu proto, že posudek pak platí za každý nález zvlášť. */
const FIREM_NEJVIC = 30;
const NALEZU_NEJVIC = 8;

/* ----------------------------------------------------------------
   Čtení textu. Nic z toho neopouští tenhle soubor.
   ---------------------------------------------------------------- */

/** Malá písmena bez diakritiky. Recenze se píšou jak koho napadne,
    takže porovnávat se musí na sjednoceném tvaru. */
function zjednodus(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Vrátí id kategorie, na kterou text sedí, nebo null. Bere první, která
    sedne: kategorie se nesčítají, jedna stížnost je jedna stížnost. */
function kategorieTextu(text) {
  const t = zjednodus(text);
  if (!t) return null;
  for (const k of KATEGORIE) {
    for (const s of k.slova) {
      if (t.indexOf(s) >= 0) return k.id;
    }
  }
  return null;
}

/* Co v odpovědi nesmí být, ať přijde v jakémkoli poli. Kontroluje se to
   na hotovém nálezu, ne na vstupu: vstup má tvar, který neznáme, a zámek
   má držet na tom, co se opravdu zapisuje. */
const OSOBNI = [
  { jm: 'e-mail', vzor: /[\w.+-]+@[\w-]+\.[a-z]{2,}/i },
  // Devět číslic je nejmenší české telefonní číslo. Nižší práh chytal
  // i datum 2026-08-09, které má číslic osm a oddělovače mezi nimi,
  // takže každý nález propadl na neexistující telefon.
  { jm: 'telefon', vzor: /(?:\+?\d[\d ()/-]{7,}\d)/, nejminCislic: 9 },
  { jm: 'odkaz', vzor: /https?:\/\/|www\./i },
  { jm: 'ostrá závorka', vzor: /[<>]/ },
  // Vzor na pomlčky se skládá z kódů schválně. Napsat je sem jako znaky
  // by znamenalo mít v souboru přesně to, co celý projekt zakazuje,
  // a shodilo by to kontrolu, která pomlčky v Lovci hledá.
  {
    jm: 'pomlčka',
    vzor: new RegExp('[' + [0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212]
      .map(function (c) { return '\\u' + c.toString(16).padStart(4, '0'); }).join('') + ']'),
  },
];

/** Projde hodnoty a vrátí jména pravidel, která porušily.

    Dává se sem JEN to, co pochází z cizích dat, tedy název firmy a město.
    Pole, která složil tenhle soubor (datum, kategorie, čísla), sem nepatří:
    zámek má chytat cizí text, ne vlastní. Kontrolovat i vlastní pole vypadá
    přísněji, ale je to horší, protože pak stačí jedna falešná shoda a nález
    zmizí bez vysvětlení. Přesně to se stalo s datem, které vzor na telefon
    považoval za číslo. */
function copropadlo(ciziHodnoty) {
  const spatne = [];
  const projdi = (h) => {
    if (typeof h === 'string') {
      for (const o of OSOBNI) {
        if (!o.vzor.test(h)) continue;
        // Vzor na telefon je z povahy věci volný, tak si ještě přepočítá
        // číslice. Bez toho chytá poštovní směrovací čísla a letopočty.
        if (o.nejminCislic && (h.match(/\d/g) || []).length < o.nejminCislic) continue;
        spatne.push(o.jm);
      }
    } else if (h && typeof h === 'object') {
      for (const k of Object.keys(h)) projdi(h[k]);
    }
  };
  projdi(ciziHodnoty);
  return spatne;
}

/* ----------------------------------------------------------------
   Tvar odpovědi. Neznáme ho, tak se nesmí předstírat, že ano.
   ---------------------------------------------------------------- */

/** Vytáhne z cizího objektu první pole, které existuje. Jména se zkoušejí
    v pořadí od nejpravděpodobnějšího. Když nesedne žádné, vrací undefined
    a volající to musí ohlásit, ne mlčky pokračovat s prázdnem. */
function pole(o, jmena) {
  for (const j of jmena) {
    if (o && o[j] !== undefined && o[j] !== null && o[j] !== '') return o[j];
  }
  return undefined;
}

/** Z odpovědi platformy udělá tvar, se kterým umí pracovat zbytek Lovce.
    Když se v odpovědi nenajde text recenze ani hodnocení, je to důvod
    skončit s chybou, která vypíše skutečná jména polí. Tichý průchod
    s nulou by vypadal jako "nic se nenašlo" a hledala by se chyba jinde. */
function normalizuj(surova) {
  const seznam = Array.isArray(surova) ? surova
    : (pole(surova, ['results', 'items', 'data', 'reviews', 'places']) || []);
  if (!Array.isArray(seznam)) return { firmy: [], klice: Object.keys(surova || {}) };

  const firmy = seznam.map((f) => ({
    nazev: pole(f, ['name', 'title', 'business_name', 'nazev']),
    hodnoceni: Number(pole(f, ['rating', 'score', 'stars'])) || null,
    recenzi: Number(pole(f, ['reviews_count', 'review_count', 'user_ratings_total', 'count'])) || 0,
    mesto: pole(f, ['city', 'locality', 'mesto']),
    odkaz: pole(f, ['url', 'link', 'maps_url']),
    recenze: (pole(f, ['reviews', 'top_reviews', 'latest_reviews']) || [])
      .map((r) => (typeof r === 'string' ? r : pole(r, ['text', 'snippet', 'body', 'content'])))
      .filter((t) => typeof t === 'string'),
  }));

  return { firmy: firmy, klice: Object.keys(seznam[0] || {}) };
}

/* ----------------------------------------------------------------
   Sběr.
   ---------------------------------------------------------------- */

/** Z jedné firmy udělá nález, nebo null. Nález nese jen agregát. */
function nalezZFirmy(f, dnes) {
  if (!f || !f.nazev) return null;
  if ((f.recenzi || 0) < RECENZI_NEJMIN) return null;

  const stiznosti = {};
  let celkem = 0;
  for (const t of f.recenze || []) {
    const k = kategorieTextu(t);
    if (!k) continue;
    stiznosti[k] = (stiznosti[k] || 0) + 1;
    celkem += 1;
  }
  if (!celkem) return null;

  // Nejčastější kategorie rozhoduje. Při shodě vyhrává ta dřívější
  // v KATEGORIE, tedy web před objednáváním, protože web je celý balík.
  let hlavni = null;
  for (const k of KATEGORIE) {
    if (stiznosti[k.id] && (!hlavni || stiznosti[k.id] > stiznosti[hlavni])) hlavni = k.id;
  }

  const nalez = {
    zdroj: 'recenze',
    firma: String(f.nazev).slice(0, 120),
    mesto: f.mesto ? String(f.mesto).slice(0, 60) : null,
    hodnoceni: f.hodnoceni,
    recenzi: f.recenzi,
    stiznosti: celkem,
    kategorie: hlavni,
    datum: dnes,
  };

  // Název firmy a město jsou jediné, co jde z cizího textu dál, a i to
  // projde zámkem: firma se může jmenovat tak, že v názvu nese odkaz
  // nebo znak, který do nálezu nepatří.
  const spatne = copropadlo({ firma: nalez.firma, mesto: nalez.mesto });
  if (spatne.length) return null;
  return nalez;
}

async function seber(prostredi) {
  if (!N.maKlic()) {
    console.log('Hunter: recenze přeskočeny, chybí NAIVE_API_KEY.');
    return { polozky: [], dotazu: 0, preskoceno: 'bez klíče' };
  }

  const cesta = await N.najdiCestu(/business.*(review|search|place)/i);
  const dnes = prostredi.dnes;
  const nalezy = [];
  const klice = new Set();
  let firem = 0;

  for (const mesto of MESTA) {
    for (const obor of OBORY) {
      if (nalezy.length >= NALEZU_NEJVIC || firem >= FIREM_NEJVIC) break;

      const odpoved = await N.zavolej(cesta, { query: obor + ' ' + mesto, limit: 10 });
      const { firmy, klice: k } = normalizuj(odpoved);
      k.forEach((x) => klice.add(x));
      firem += firmy.length;

      for (const f of firmy) {
        const n = nalezZFirmy(f, dnes);
        if (n) nalezy.push(n);
      }
    }
  }

  // Když se neprošla jediná firma, tvar odpovědi nesedí. Nahlásit jména
  // polí, která přišla, je jediná užitečná věc, kterou tu jde udělat.
  if (!firem) {
    throw new Error('Naïve: z odpovědi se nepodařilo přečíst ani jednu firmu. ' +
      'Pole v odpovědi: ' + (klice.size ? [...klice].join(', ') : 'žádná') +
      '. Doplň jejich jména do normalizuj() v hunter/zdroje/recenze.js.');
  }

  console.log('Hunter: recenze, ' + firem + ' firem, ' + nalezy.length +
    ' nálezů, ' + N.pocetDotazu() + ' dotazů.');
  return { polozky: nalezy, dotazu: N.pocetDotazu(), firem: firem };
}

module.exports = {
  jmeno: 'recenze',
  nazev: 'Recenze místních firem, Naïve business',
  licence: 'agregát z placeného rozhraní, text recenzí se neukládá',
  uvedeniZdroje: 'Zdroj: recenze z Map a Trustpilotu přes Naïve',
  povinny: false,
  limit: {
    strop: 'předplacené kredity, viz účet Naïve',
    dotazuZaBeh: N.STROP_DOTAZU,
    prodlevaMs: 0,
  },
  seber,
  MESTA, OBORY, KATEGORIE, RECENZI_NEJMIN, NALEZU_NEJVIC,
  zjednodus, kategorieTextu, copropadlo, normalizuj, nalezZFirmy,
};
