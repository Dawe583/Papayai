/* Lovec, zdroj 2: nové firmy z RES ČSÚ.

   Registr ekonomických subjektů, otevřená data ČSÚ. Bere se z něj jediná
   věc: firmy, které v Plzeňském kraji vznikly za poslední měsíc. Nová firma
   není poptávka, je to jen podnět, který někdo musí posoudit. Proto tenhle
   zdroj nic nenavrhuje, jen vyloží seznam.

   Dvě rozhodnutí, ze kterých plyne skoro celý soubor:

   1. Soubor má 541 MB a 2,2 milionu řádků, takže se NESMÍ načíst do paměti
      celý. Čte se proudově, řádek po řádku, a v paměti zůstane vždycky
      nejvýš jeden řádek a hrstka těch, které prošly filtrem. Zbytek se
      zahodí hned, jak se přečte. Kdo sem někdy napsal response.text(),
      položil běh na 541 MB řetězci.

   2. Data se mění dvakrát měsíčně a běh je týdenní, takže polovina běhů
      by stahovala to samé. Proto se nejdřív ptáme na Last-Modified a když
      se od minule nezměnil, netahá se ani bajt. Když server podmíněný
      dotaz ignoruje a pošle tělo, zruší se proud hned po hlavičkách.
      Prázdný výsledek pak není chyba: firma, která byla nová minulý týden,
      už nová není.

   Osobní údaje. RES vede i fyzické osoby podnikající a jejich obchodní
   jméno je jméno člověka, tedy subjekt údajů. Ty se zahazují hned při
   čtení řádku, podle kódu právní formy, a do paměti se nedostanou vůbec.
   Agent smí skórovat firmy a problémy, ne lidi, viz docs/09-agent.md. */

'use strict';

const { orizni, denZTextu } = require('./nastroje');

const ADRESA = 'https://opendata.czso.cz/data/od_org03/res_data.csv';

/* Plzeňský kraj je CZ032, okresy v něm mají CZ0321 až CZ0327. Filtruje se
   proto na předponu, ne na výčet okresů: až ČSÚ okres přidá nebo přejmenuje,
   předpona to unese. */
const KRAJ = 'CZ032';

/* Okno je delší než perioda běhu schválně, stejně jako u Hlídače. Data se
   aktualizují dvakrát měsíčně, takže měsíc zpátky je nejkratší okno, které
   neprodělá jednu vynechanou aktualizaci. */
const OKNO_DNU = 31;

/* Právní formy pod 110 jsou fyzické osoby, tedy lidé. Nad 110 začínají
   obchodní společnosti, družstva, spolky a úřady. Tahle jedna podmínka je
   celá hranice mezi zeleným a červeným pásmem z docs/09-agent.md. */
const FORMA_NEJMENSI = 110;

/* Za měsíc vzniká v kraji kolem 460 subjektů (ověřeno 6. 8. 2026, červen).
   Strop je čtyřnásobek: víc znamená, že je filtr rozbitý, ne že je práce
   moc. Zároveň je to tvrdá pojistka na paměť. */
const NEJVIC = 2000;

/* 541 MB po síti chvíli trvá. Patnáct minut je s rezervou, běh nikam
   nespěchá a práce v Actions má strop deset minut, takže se to hlídá
   i tam, viz README. */
const CEKANI_MS = 900000;

/* Detail subjektu v ARESu. Adresu skládá kód z IČO, nikdy se nebere z dat.
   Stejný zámek jako odkaz na zakázku v posud.js. */
const ODKAZ_SUBJEKTU = 'https://ares.gov.cz/ekonomicke-subjekty/res/';

/* ----------------------------------------------------------------
   CSV. Vlastní čtečka, protože knihovna by do procesu, který zpracuje
   541 MB cizího textu, přinesla cizí kód, a přitom je z celého CSV
   potřeba jen rozdělení na řádky a na pole.
   ---------------------------------------------------------------- */

/** Rozdělí řádek na pole. Uvozovky se počítají, protože v obchodním jméně
    bývá čárka, a zdvojená uvozovka uvnitř uvozovek je jedna uvozovka. */
function poleZRadku(radek, delic) {
  const pole = [];
  let bunka = '';
  let vUvozovkach = false;

  for (let i = 0; i < radek.length; i++) {
    const znak = radek[i];
    if (vUvozovkach) {
      if (znak === '"') {
        if (radek[i + 1] === '"') { bunka += '"'; i++; } else { vUvozovkach = false; }
      } else {
        bunka += znak;
      }
    } else if (znak === '"') {
      vUvozovkach = true;
    } else if (znak === delic) {
      pole.push(bunka);
      bunka = '';
    } else {
      bunka += znak;
    }
  }
  pole.push(bunka);
  return pole;
}

/** Proud bajtů na řádky. Konec řádku uvnitř uvozovek řádek nekončí,
    protože v adrese se občas objeví. Volá naRadek(text) a nikdy nedrží
    v paměti víc než jeden nedokončený řádek. Když naRadek vrátí false,
    čtení skončí předčasně. */
async function poRadcich(telo, naRadek) {
  const dekoder = new TextDecoder('utf-8');
  let zbytek = '';
  let vUvozovkach = false;
  let dost = false;

  for await (const kus of telo) {
    zbytek += dekoder.decode(kus, { stream: true });

    let zacatek = 0;
    for (let i = 0; i < zbytek.length && !dost; i++) {
      const znak = zbytek[i];
      if (znak === '"') vUvozovkach = !vUvozovkach;
      if (znak === '\n' && !vUvozovkach) {
        const radek = zbytek.slice(zacatek, i).replace(/\r$/, '');
        zacatek = i + 1;
        if (radek && naRadek(radek) === false) dost = true;
      }
    }
    zbytek = zbytek.slice(zacatek);

    // Konec cyklu proud zruší sám. Volat na něm cancel() by spadlo, protože
    // ho tenhle cyklus drží zamčený svojí čtečkou.
    if (dost) break;
  }

  if (dost) return;
  const posledni = zbytek.replace(/\r$/, '');
  if (posledni) naRadek(posledni);
}

/* ----------------------------------------------------------------
   Hlavička. Jména sloupců se čtou z prvního řádku, ne z paměti: kdyby
   ČSÚ sloupec přejmenoval nebo prohodil, chceme srozumitelnou chybu,
   ne tiše prázdný výsledek.
   ---------------------------------------------------------------- */

function klic(nazev) {
  return String(nazev).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const SLOUPCE = {
  vznik: ['DDATVZN', 'DATUMVZNIKU', 'DATVZN'],
  okres: ['OKRESLAU', 'OKRESLAUCZ', 'LAU1', 'OKRES', 'OKRESKOD'],
  ico: ['ICO', 'IC'],
  jmeno: ['OBCHODNIJMENO', 'OBCHJMENO', 'NAZEV', 'NAZEVSUBJEKTU'],
  forma: ['PRAVFORMA', 'PRAVNIFORMA', 'FORMA', 'KODPF'],
  nace: ['NACE', 'CZNACE', 'NACECZ', 'ODVETVI'],
  zanik: ['DDATZAN', 'DATUMZANIKU', 'DATZAN'],
};

function najdiSloupce(hlavicka) {
  const misto = new Map(hlavicka.map((n, i) => [klic(n), i]));
  const kde = {};
  for (const [co, varianty] of Object.entries(SLOUPCE)) {
    const nalezena = varianty.map(klic).find((v) => misto.has(v));
    kde[co] = nalezena === undefined ? -1 : misto.get(nalezena);
  }
  // Bez data vzniku a bez okresu se nedá filtrovat vůbec a stahovat 541 MB
  // pro nic je horší než skončit. Zbytek sloupců smí chybět.
  if (kde.vznik < 0 || kde.okres < 0) {
    throw new Error('v hlavičce CSV chybí sloupec s datem vzniku nebo s okresem');
  }
  return kde;
}

function bunka(pole, index) {
  return index >= 0 && index < pole.length ? String(pole[index]).trim() : '';
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

/** Jeden řádek na položku, nebo null. Tady se rozhoduje o všem: co je
    v kraji, co je čerstvé, co je firma a co člověk. */
function polozkaZRadku(pole, kde, hranice) {
  const okres = bunka(pole, kde.okres).toUpperCase();
  if (!okres.startsWith(KRAJ)) return null;

  const zanik = bunka(pole, kde.zanik);
  if (zanik) return null;

  const vznik = denZTextu(bunka(pole, kde.vznik));
  if (!vznik || vznik < hranice) return null;

  // Fyzická osoba je subjekt údajů a její obchodní jméno je jméno člověka.
  // Zahodit se musí tady, ne až v zápisu: co se nenačte, to nemůže uniknout.
  const forma = Number(bunka(pole, kde.forma));
  const znamaForma = Number.isFinite(forma) && forma > 0;
  if (znamaForma && forma < FORMA_NEJMENSI) return null;

  const ico = bunka(pole, kde.ico).replace(/\D/g, '');
  const platneIco = /^\d{8}$/.test(ico);

  return {
    ico: platneIco ? ico : null,
    // Když sloupec s právní formou chybí, nedá se poznat člověk od firmy,
    // takže se jméno neuloží vůbec a zůstane jen číslo. Radši seznam IČO
    // než seznam lidí.
    nazev: znamaForma ? orizni(bunka(pole, kde.jmeno), 120) : '',
    forma: znamaForma ? forma : null,
    nace: orizni(bunka(pole, kde.nace), 32),
    okres,
    datum: vznik,
    url: platneIco ? ODKAZ_SUBJEKTU + ico : ADRESA,
  };
}

async function seber(prostredi) {
  const pamet = prostredi.pamet;
  const minule = pamet.cti('res') || {};
  const hranice = prostredi.posun(-OKNO_DNU);

  const hlavicky = {};
  if (minule.zmeneno) hlavicky['If-Modified-Since'] = minule.zmeneno;

  const odpoved = await prostredi.stahni(ADRESA, { hlavicky, cekaniMs: CEKANI_MS });

  if (odpoved.status === 304) {
    return { polozky: [], dotazu: 1, nezmeneno: true, zmeneno: minule.zmeneno || null };
  }
  if (!odpoved.ok) {
    throw new Error('ČSÚ vrátil ' + odpoved.status);
  }

  const zmeneno = odpoved.headers.get('last-modified');

  // Druhá pojistka pro server, který podmíněný dotaz ignoruje a pošle tělo.
  // Hlavičky přijdou dřív než tělo, takže se 541 MB dá zastavit dřív, než
  // začne téct.
  if (zmeneno && minule.zmeneno && zmeneno === minule.zmeneno) {
    if (odpoved.body) await odpoved.body.cancel();
    return { polozky: [], dotazu: 1, nezmeneno: true, zmeneno };
  }
  if (!odpoved.body) throw new Error('odpověď ČSÚ nemá tělo');

  const polozky = [];
  let kde = null;
  let delic = ',';
  let radku = 0;
  let oriznuto = false;

  await poRadcich(odpoved.body, (radek) => {
    radku++;

    if (kde === null) {
      // Oddělovač si určuje ČSÚ, ne my. Pozná se z hlavičky podle toho,
      // kterého znaku je v ní víc.
      delic = (radek.split(';').length > radek.split(',').length) ? ';' : ',';
      kde = najdiSloupce(poleZRadku(radek, delic));
      return true;
    }

    const polozka = polozkaZRadku(poleZRadku(radek, delic), kde, hranice);
    if (polozka) polozky.push(polozka);

    if (polozky.length >= NEJVIC) {
      oriznuto = true;
      return false;
    }
    return true;
  });

  if (kde === null) throw new Error('soubor ČSÚ je prázdný, chybí i hlavička');

  // Pamatuje se až po úspěšném přečtení celého souboru. Kdyby se zapsalo
  // dřív nebo po oříznutí, příští běh by soubor přeskočil jako přečtený,
  // a přitom by z něj půlka nikdy nikdo neviděl. Oříznutí znamená rozbitý
  // filtr, tedy něco k opravě, a to se nemá schovat za paměť.
  if (!oriznuto) {
    pamet.zapis('res', { zmeneno: zmeneno || null, kdy: prostredi.den, pocet: polozky.length });
  }

  return {
    polozky,
    dotazu: 1,
    nezmeneno: false,
    zmeneno: zmeneno || null,
    radku,
    oriznuto,
    dotaz: { kraj: KRAJ, vzniklyOd: hranice },
  };
}

module.exports = {
  jmeno: 'res',
  nazev: 'RES ČSÚ, otevřená data',
  licence: 'otevřená data ČSÚ',
  uvedeniZdroje: 'Data: Český statistický úřad, https://opendata.czso.cz',
  povinny: false,
  limit: {
    strop: 'bez uvedeného stropu, aktualizace dvakrát měsíčně',
    dotazuZaBeh: 1,
    prodlevaMs: 0,
  },
  seber,
  ADRESA, KRAJ, OKNO_DNU, NEJVIC, FORMA_NEJMENSI, ODKAZ_SUBJEKTU,
  poleZRadku, poRadcich, najdiSloupce,
};
