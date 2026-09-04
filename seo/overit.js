/* SEO, krok 3: ověření.

   Zkontroluje návrh proti seo/schema.json a proti pravidlům, která se do
   schématu zapsat nedají. Když neprojde cokoli, nezapisuje se nic a skript
   končí nenulovým kódem.

   Použití:  node seo/overit.js [soubor]
             (bez argumentu bere seo/data/navrh.json)

   Vlastní kopie ověřovače podmnožiny JSON Schema, stejně jako
   tym/overit.js:57 má svoji: každý řetěz vlastní svůj zámek celý, aby
   změna v Lovci nemohla potichu uvolnit zámek tady. Je to padesát řádků
   a neznámé klíčové slovo mlčky přeskočí, takže kdo do schématu přidá
   pravidlo, které tu není, ať ho sem přidá taky.

   Zámky na text jsou z lovec/overit.js:150 až 173 (TITUL, EMAIL, TELEFON,
   ODKAZ, ZNACKA, POMLCKA) a k nim pravidla jen pro SEO: cesta začíná
   lomítkem a nenese doménu, text nálezu nejvýš 160 znaků, oprava nejvýš
   200, kód z uzavřeného výčtu v kontroly/katalog.js. Texty nálezů skládá
   kód z pevných vět, přesto se měří všechny: zámek, který věří tomu,
   kdo ho volá, není zámek. */

'use strict';

const path = require('path');
const { SOUBORY, nacti } = require('./spolecne');
const { KODY, KONTROLY } = require('./kontroly/katalog');

const SCHEMA = require('./schema.json');

/* ----------------------------------------------------------------
   Ověřovač podmnožiny JSON Schema.
   ---------------------------------------------------------------- */

function typSedi(hodnota, typ) {
  if (typ === 'object') return hodnota !== null && typeof hodnota === 'object' && !Array.isArray(hodnota);
  if (typ === 'array') return Array.isArray(hodnota);
  if (typ === 'integer') return Number.isInteger(hodnota);
  if (typ === 'number') return typeof hodnota === 'number' && Number.isFinite(hodnota);
  if (typ === 'string') return typeof hodnota === 'string';
  if (typ === 'boolean') return typeof hodnota === 'boolean';
  if (typ === 'null') return hodnota === null;
  return false;
}

function podleSchematu(hodnota, schema, kde, chyby) {
  if (schema.type !== undefined) {
    const typy = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!typy.some((t) => typSedi(hodnota, t))) {
      chyby.push(kde + ': očekává se ' + typy.join(' nebo ') + ', přišlo ' +
        (hodnota === null ? 'null' : typeof hodnota));
      return;
    }
  }

  if (schema.const !== undefined && hodnota !== schema.const) {
    chyby.push(kde + ': očekává se ' + JSON.stringify(schema.const) + ', přišlo ' + JSON.stringify(hodnota));
  }

  if (Array.isArray(schema.enum) && schema.enum.indexOf(hodnota) < 0) {
    chyby.push(kde + ': hodnota ' + JSON.stringify(hodnota) + ' není v povoleném seznamu');
  }

  if (typeof hodnota === 'string') {
    if (schema.minLength !== undefined && hodnota.length < schema.minLength) {
      chyby.push(kde + ': je kratší než ' + schema.minLength + ' znaků');
    }
    if (schema.maxLength !== undefined && hodnota.length > schema.maxLength) {
      chyby.push(kde + ': je delší než ' + schema.maxLength + ' znaků (' + hodnota.length + ')');
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(hodnota)) {
      chyby.push(kde + ': neodpovídá tvaru ' + schema.pattern);
    }
  }

  if (typeof hodnota === 'number') {
    if (schema.minimum !== undefined && hodnota < schema.minimum) {
      chyby.push(kde + ': je menší než ' + schema.minimum);
    }
    if (schema.maximum !== undefined && hodnota > schema.maximum) {
      chyby.push(kde + ': je větší než ' + schema.maximum);
    }
  }

  if (Array.isArray(hodnota)) {
    if (schema.minItems !== undefined && hodnota.length < schema.minItems) {
      chyby.push(kde + ': má míň než ' + schema.minItems + ' položek');
    }
    if (schema.maxItems !== undefined && hodnota.length > schema.maxItems) {
      chyby.push(kde + ': má víc než ' + schema.maxItems + ' položek (' + hodnota.length + ')');
    }
    if (schema.items) {
      hodnota.forEach((p, i) => podleSchematu(p, schema.items, kde + '[' + i + ']', chyby));
    }
  }

  if (typSedi(hodnota, 'object')) {
    for (const klic of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        chyby.push(kde + ': chybí pole ' + klic);
      }
    }
    if (schema.additionalProperties === false) {
      const povolene = Object.keys(schema.properties || {});
      for (const klic of Object.keys(hodnota)) {
        if (povolene.indexOf(klic) < 0) chyby.push(kde + ': pole ' + klic + ' navíc');
      }
    }
    for (const [klic, podschema] of Object.entries(schema.properties || {})) {
      if (Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        podleSchematu(hodnota[klic], podschema, kde + '.' + klic, chyby);
      }
    }
  }
}

/* ----------------------------------------------------------------
   Zámky na text, jako lovec/overit.js:150 až 173.
   ---------------------------------------------------------------- */

/* Akademický titul je stopa jména člověka. Jméno se obecně chytit nedá,
   titul ano, a v českém textu před jménem skoro vždycky stojí. */
const TITUL = /\b(Ing|Bc|Mgr|JUDr|MUDr|MVDr|PhDr|RNDr|PaedDr|ThDr|MBA|DiS|Ph\s?\.?\s?D)\b\.?/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const TELEFON = /(\+ ?420[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/;
const ODKAZ = /(https?:\/\/|www\.)/i;
const ZNACKA = /[<>]/;

/* Řídicí znaky a pomlčky se skládají z kódů znaků, aby je tenhle soubor
   sám neobsahoval a aby ho přečetl i nástroj, který řídicí znaky odmítá.
   Pomlčky šířeji než Lovec: build.py hlídá U+2010 až U+2015 a U+2212,
   tak tady totéž. */
const RIDICI = new RegExp('[' + String.fromCharCode(0) + '-' + String.fromCharCode(31) + String.fromCharCode(127) + ']');
const POMLCKA = new RegExp('[' + String.fromCharCode(0x2010) + '-' + String.fromCharCode(0x2015) + String.fromCharCode(0x2212) + ']');

/* Cesta nálezu: začíná lomítkem, nenese schéma ani host. Dvojité lomítko
   na začátku by prohlížeč četl jako //host, tedy jako doménu. Tečkou
   oddělená doména hned za lomítkem (/neco.test/...) je tvar adresy, ne
   cesty, a hlídá se taky, protože právě tak by doména unikla. Soubor
   s příponou (/stranky/uvod.html) doménu nepřipomíná: přípona html
   v seznamu domén nejvyšší úrovně není. */
const CESTA_HOST = /^\/\/|^\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(test|cz|com|net|org|eu|sk|io|dev|app|info|biz)(\/|$)/i;

const TEXT_NEJVIC = 160;
const OPRAVA_NEJVIC = 200;

/** Baterie na jeden řádek textu. */
function zkontrolujText(text, misto, chyby) {
  if (TITUL.test(text)) chyby.push(misto + ': vypadá jako jméno člověka');
  if (EMAIL.test(text)) chyby.push(misto + ': obsahuje e-mail');
  if (TELEFON.test(text)) chyby.push(misto + ': obsahuje telefonní číslo');
  if (ODKAZ.test(text)) chyby.push(misto + ': obsahuje odkaz');
  if (ZNACKA.test(text)) chyby.push(misto + ': obsahuje ostrou závorku');
  if (RIDICI.test(text)) chyby.push(misto + ': obsahuje řídicí znak');
  if (POMLCKA.test(text)) chyby.push(misto + ': obsahuje pomlčku');
  if (text.trim() !== text) chyby.push(misto + ': začíná nebo končí mezerou');
}

function zkontrolujCestu(cesta, misto, chyby) {
  if (cesta[0] !== '/') chyby.push(misto + ': cesta nezačíná lomítkem');
  if (CESTA_HOST.test(cesta)) chyby.push(misto + ': cesta nese doménu, do souboru jde jen cesta bez hostu');
  if (ODKAZ.test(cesta)) chyby.push(misto + ': cesta obsahuje odkaz');
  if (EMAIL.test(cesta)) chyby.push(misto + ': cesta obsahuje e-mail');
  if (RIDICI.test(cesta)) chyby.push(misto + ': cesta obsahuje řídicí znak');
  if (POMLCKA.test(cesta)) chyby.push(misto + ': cesta obsahuje pomlčku');
}

function pravidla(data, chyby) {
  const weby = Array.isArray(data.weby) ? data.weby : [];
  const otisky = new Set();
  weby.forEach((w, i) => {
    const kde = 'weby[' + i + ']';
    if (typeof w.otisk === 'string') {
      if (otisky.has(w.otisk)) chyby.push(kde + ': otisk je v souboru dvakrát');
      otisky.add(w.otisk);
    }

    const nalezy = Array.isArray(w.nalezy) ? w.nalezy : [];
    nalezy.forEach((n, j) => {
      const m = kde + '.nalezy[' + j + ']';
      if (typeof n.kod === 'string') {
        if (KODY.indexOf(n.kod) < 0) chyby.push(m + '.kod: ' + n.kod + ' není v katalogu kontrol');
        else {
          /* Závažnost a kategorie sedí s katalogem. Jediná výjimka je X04
             u prázdného kořene, kde kontrola sama sráží na info. */
          const k = KONTROLY[n.kod];
          if (n.kategorie !== k[1]) chyby.push(m + '.kategorie: kód ' + n.kod + ' patří do ' + k[1]);
          if (n.zavaznost !== k[0] && !(n.kod === 'X04' && n.zavaznost === 'info')) {
            chyby.push(m + '.zavaznost: kód ' + n.kod + ' má být ' + k[0]);
          }
        }
      }
      if (typeof n.cesta === 'string') zkontrolujCestu(n.cesta, m + '.cesta', chyby);
      if (typeof n.text === 'string') {
        zkontrolujText(n.text, m + '.text', chyby);
        if (n.text.length > TEXT_NEJVIC) chyby.push(m + '.text: delší než ' + TEXT_NEJVIC);
      }
      if (typeof n.oprava === 'string') {
        zkontrolujText(n.oprava, m + '.oprava', chyby);
        if (n.oprava.length > OPRAVA_NEJVIC) chyby.push(m + '.oprava: delší než ' + OPRAVA_NEJVIC);
      }
    });

    const drift = Array.isArray(w.drift) ? w.drift : [];
    drift.forEach((d, j) => {
      const m = kde + '.drift[' + j + ']';
      if (typeof d.cesta === 'string') zkontrolujCestu(d.cesta, m + '.cesta', chyby);
      if (typeof d.text === 'string') zkontrolujText(d.text, m + '.text', chyby);
    });

    const stopy = Array.isArray(w.stopy) ? w.stopy : [];
    stopy.forEach((s, j) => {
      if (typeof s.cesta === 'string') zkontrolujCestu(s.cesta, kde + '.stopy[' + j + '].cesta', chyby);
    });

    if (typeof w.posudek === 'string') zkontrolujText(w.posudek, kde + '.posudek', chyby);

    /* Skóre musí být to, co říkají kategorie: soubor, ve kterém by se
       číslo rozešlo s výpočtem, by lhal obrazovce. */
    if (w.kategorie && typeof w.kategorie === 'object' && Number.isInteger(w.skore)) {
      let soucet = 0;
      let vah = 0;
      let uplne = true;
      for (const k of Object.values(w.kategorie)) {
        if (!k || !Number.isInteger(k.skore) || !Number.isInteger(k.vaha)) { uplne = false; break; }
        soucet += k.skore * k.vaha;
        vah += k.vaha;
      }
      if (uplne && vah > 0 && Math.round(soucet / vah) !== w.skore) {
        chyby.push(kde + '.skore: ' + w.skore + ' nesedí s váženým průměrem kategorií ' + Math.round(soucet / vah));
      }
    }
  });

  if (typeof data.vzniklo === 'string') {
    const zitra = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (data.vzniklo > zitra) chyby.push('vzniklo: datum ' + data.vzniklo + ' je z budoucnosti');
  }
}

/** Vrací pole chyb. Prázdné pole znamená, že se smí zapisovat. */
function over(data) {
  const chyby = [];
  podleSchematu(data, SCHEMA, 'seo.json', chyby);
  pravidla(data, chyby);
  return chyby;
}

function overSoubor(soubor) {
  let data;
  try {
    data = nacti(soubor);
  } catch (e) {
    return ['soubor ' + soubor + ' nejde přečíst jako JSON: ' + e.message];
  }
  return over(data);
}

function main() {
  const soubor = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const chyby = overSoubor(soubor);
  if (chyby.length) {
    console.error('SEO: ' + soubor + ' neprošel, ' + chyby.length + ' chyb:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }
  const data = nacti(soubor);
  console.log('SEO: ' + soubor + ' je v pořádku, ' + data.weby.length + ' webů.');
}

if (require.main === module) main();

module.exports = { over, overSoubor, podleSchematu, zkontrolujText, zkontrolujCestu };
