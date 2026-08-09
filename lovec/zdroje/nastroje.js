/* Lovec, nářadí pro zdroje.

   Kousky, které potřebuje aspoň polovina ze čtyř zdrojů: stahování
   s hlavičkou a časovým limitem, ořezání cizího textu, paměť mezi běhy
   a dva výpočty.

   Proč vlastní soubor a ne spolecne.js: spolecne.js drží cesty, datum
   a zápis pro celý řetěz a čte ho i posud.js nebo zapis.js, tedy procesy,
   které na cizí web nesahají vůbec. Tohle je nářadí jen pro tu jednu
   polovinu, která sahá, a je lepší, když se ty dvě věci nemíchají.

   Závislosti žádné, stejně jako zbytek Lovce. */

'use strict';

const fs = require('fs');
const path = require('path');

const { DATA, den, denZApi } = require('../spolecne');

/* Agent se představuje jménem a doménou, aby šlo z logu cizího serveru
   poznat, kdo čte, a aby bylo kam napsat námitku. Anonymní čtečka je
   horší pozice v testu oprávněného zájmu, viz docs/09-agent.md. */
const UZIVATEL = 'Etalon Lovec (dsak.tech)';

const CEKANI_MS = 30000;

/** Stažení. Vrací celou odpověď, ne text ani JSON: dva ze čtyř zdrojů
    stahují stovky megabajtů a musí je číst proudově, tedy potřebují tělo
    jako proud, ne jako řetězec v paměti. Co s odpovědí bude, ať si rozhodne
    zdroj. Dá se podstrčit, viz nasucho.js. */
async function stahni(adresa, moznosti) {
  const m = moznosti || {};
  return fetch(adresa, {
    method: m.metoda || 'GET',
    // Komprese se tady schválně nevypisuje. Node si o ni řekne sám a sám ji
    // i rozbalí, a hlavička navíc by do toho jenom mluvila.
    headers: Object.assign({ 'User-Agent': UZIVATEL }, m.hlavicky || {}),
    redirect: 'follow',
    signal: AbortSignal.timeout(m.cekaniMs || CEKANI_MS),
  });
}

/* ----------------------------------------------------------------
   Cizí text.
   ---------------------------------------------------------------- */

/* Zásada zadavatele: dlouhá ani střední pomlčka nikde. Platí i na text,
   který napsal někdo cizí, protože nadpis z feedu se na obrazovce čte
   jako můj. Mezi číslicemi je to rozsah, jinde je to čárka. Oba znaky
   jsou zapsané kódem, aby je tenhle soubor sám neobsahoval. */
const POMLCKA_ROZSAH = /(\d)\s*[\u2013\u2014]\s*(\d)/g;
const POMLCKA = /\s*[\u2013\u2014]\s*/g;

function bezPomlcek(text) {
  return text
    .replace(POMLCKA_ROZSAH, '$1 až $2')
    .replace(POMLCKA, ', ')
    .replace(/,\s*,/g, ',');
}

/** Ořeže cizí text na rozumnou délku a vyhodí z něj to, co by dál dělalo
    problém: ostré závorky (z textu by se na obrazovce stala značka),
    řídicí znaky a pomlčky. Stejná myšlenka jako orizni() v posud.js,
    schválně zvlášť: tohle ořezává text, který jde do souboru, tamto text,
    který jde do promptu, a až se ty dvě věci rozejdou, ať se rozejdou
    beze změny druhého souboru. */
function orizni(hodnota, nejvic) {
  if (typeof hodnota !== 'string') return '';
  return bezPomlcek(hodnota)
    .replace(/[<>]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, nejvic)
    .trim();
}

/* Nejčastější značky v XML, které se čtou z feedů a z dumpu smluv.
   Vlastní rozbalení, protože celý parser XML by sem přinesl cizí kód
   kvůli pěti náhradám. Číselné značky jsou první, ať se z &amp;#60; nestane
   ostrá závorka až po ořezání. */
function bezZnacek(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, kod) => String.fromCharCode(Number(kod)))
    .replace(/&#x([0-9a-f]+);/gi, (_, kod) => String.fromCharCode(parseInt(kod, 16)))
    .replace(/&lt;/g, ' ')
    .replace(/&gt;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/* ----------------------------------------------------------------
   Datum a čísla.
   ---------------------------------------------------------------- */

const MESICE = [
  'ledna', 'února', 'března', 'dubna', 'května', 'června',
  'července', 'srpna', 'září', 'října', 'listopadu', 'prosince',
];

/** Den ze všeho, co za den může projít. Zdroje mluví každý jinak: ČSÚ píše
    ISO, feedy RFC 822, registr smluv obojí. Vrací null, když to den není,
    protože cizí pole s datem může být prázdné nebo nesmysl. */
function denZTextu(hodnota) {
  if (typeof hodnota !== 'string') return null;
  const text = hodnota.trim();
  if (!text) return null;

  const iso = denZApi(text);
  if (iso) return iso;

  const tecky = text.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (tecky) {
    return tecky[3] + '-' + tecky[2].padStart(2, '0') + '-' + tecky[1].padStart(2, '0');
  }

  const cas = Date.parse(text);
  return Number.isFinite(cas) ? den(new Date(cas)) : null;
}

/** Datum účinnosti schované ve větě: "od 1. ledna 2027" i "od 1. 1. 2027".
    Tohle je celý důvod, proč se feedy čtou: povinnost bez data není termín,
    je to zpráva. Vrací první nalezený den, nebo null. */
function datumVTextu(text) {
  if (typeof text !== 'string') return null;

  const cislice = text.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (cislice) {
    return cislice[3] + '-' + cislice[2].padStart(2, '0') + '-' + cislice[1].padStart(2, '0');
  }

  const slovy = text.match(new RegExp('(\\d{1,2})\\.?\\s+(' + MESICE.join('|') + ')\\s+(\\d{4})', 'i'));
  if (slovy) {
    const mesic = MESICE.indexOf(slovy[2].toLowerCase()) + 1;
    return slovy[3] + '-' + String(mesic).padStart(2, '0') + '-' + slovy[1].padStart(2, '0');
  }

  return null;
}

/** Číslo z cizího pole. Zvládne mezery v tisících i desetinnou čárku,
    protože české zdroje píšou obojí. Vrací null, když to číslo není. */
function cislo(hodnota) {
  if (typeof hodnota === 'number') return Number.isFinite(hodnota) ? hodnota : null;
  if (typeof hodnota !== 'string') return null;
  const ocistene = hodnota.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(ocistene)) return null;
  const n = Number(ocistene);
  return Number.isFinite(n) ? n : null;
}

/** Medián, ne průměr. Jedna smlouva za dvacet milionů by průměr utrhla
    a celý smysl toho zdroje je vědět, kolik se za tuhle práci běžně platí. */
function median(cisla) {
  if (!cisla.length) return null;
  const serazene = cisla.slice().sort((a, b) => a - b);
  const stred = Math.floor(serazene.length / 2);
  const hodnota = serazene.length % 2
    ? serazene[stred]
    : (serazene[stred - 1] + serazene[stred]) / 2;
  return Math.round(hodnota);
}

/* ----------------------------------------------------------------
   Paměť mezi běhy.
   ---------------------------------------------------------------- */

/* Dva zdroje se počítají na stovky megabajtů a mění se dvakrát měsíčně,
   takže si musí pamatovat, co už četly. Paměť je jeden malý soubor
   v lovec/data/, tedy tam, kde leží ostatní předávky, a do repozitáře
   nepatří. V GitHub Actions přežije mezi běhy jen s keší, viz README:
   bez ní se nic nerozbije, jen se soubor stáhne zbytečně. */
const PAMET = path.join(DATA, 'zdroje-stav.json');

function pametNaDisku(soubor) {
  const cesta = soubor || PAMET;
  return {
    cti(jmeno) {
      try {
        return JSON.parse(fs.readFileSync(cesta, 'utf8'))[jmeno] || null;
      } catch (e) {
        // Chybějící nebo rozbitá paměť znamená první běh, ne chybu.
        return null;
      }
    },
    zapis(jmeno, hodnota) {
      let vse = {};
      try {
        vse = JSON.parse(fs.readFileSync(cesta, 'utf8'));
      } catch (e) {
        vse = {};
      }
      vse[jmeno] = hodnota;
      fs.mkdirSync(path.dirname(cesta), { recursive: true });
      fs.writeFileSync(cesta, JSON.stringify(vse, null, 2) + '\n');
    },
  };
}

/** Paměť, která nikam nesahá. Pro běh nasucho a pro první běh zdroje,
    který si pamatovat nic nemá. */
function pametVPameti(pocatek) {
  const vse = Object.assign({}, pocatek || {});
  return {
    cti(jmeno) { return Object.prototype.hasOwnProperty.call(vse, jmeno) ? vse[jmeno] : null; },
    zapis(jmeno, hodnota) { vse[jmeno] = hodnota; },
    vsechno() { return vse; },
  };
}

module.exports = {
  UZIVATEL, CEKANI_MS,
  stahni, orizni, bezPomlcek, bezZnacek,
  denZTextu, datumVTextu, cislo, median,
  pametNaDisku, pametVPameti, PAMET,
};
