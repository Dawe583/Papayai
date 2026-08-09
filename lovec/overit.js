/* Lovec, krok 3: ověření.

   Zkontroluje navržený soubor proti lovec/schema.json a proti pravidlům,
   která se do schématu zapsat nedají. Když neprojde cokoli, nezapisuje se
   nic a skript končí nenulovým kódem.

   Použití:  node lovec/overit.js [soubor]
             (bez argumentu bere lovec/data/navrh.json)

   Proč vlastní ověřovač místo knihovny: schéma používá deset klíčových slov
   a jejich obsluha je padesát řádků. Knihovna by do procesu, který zpracoval
   cizí text, přinesla cizí kód a tranzitivní závislosti. Tady je zámek celého
   řetězu, ať je vidět celý na jedné obrazovce.

   Pravidla pod schématem nejsou kosmetika. Model dostane cizí text a cizí
   text může obsahovat pokyn. Proto se kontroluje i to, co model napsal:
   žádné jméno člověka, žádný odkaz, žádná ostrá závorka. */

'use strict';

const path = require('path');
const { SOUBORY, nacti } = require('./spolecne');

const SCHEMA = require('./schema.json');

/* ----------------------------------------------------------------
   Ověřovač podmnožiny JSON Schema. Umí to, co schema.json používá,
   a nic víc. Neznámé klíčové slovo mlčky přeskočí, takže kdo do
   schématu přidá pravidlo, které tady není, ať ho sem přidá taky.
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
   Pravidla, která se do schématu nevejdou.
   ---------------------------------------------------------------- */

/* Jméno konkrétního člověka do souboru nepatří, jen firma a popis
   (docs/09-agent.md, žluté pásmo). Chytit jméno obecně nejde, chytit
   akademický titul jde: v českých zakázkách před jménem skoro vždycky
   stojí. Firma pojmenovaná po člověku (Autoservis Topinka) je firma
   a projde správně, protože titul nemá. */
const TITUL = /\b(Ing|Bc|Mgr|JUDr|MUDr|MVDr|PhDr|RNDr|PaedDr|ThDr|MBA|DiS|Ph\s?\.?\s?D)\b\.?/i;

const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

/* Devět číslic ve trojicích je telefon. Cena se v jedné větě takhle
   nezapisuje, ta má nejvýš sedm číslic a za sebou Kč. */
const TELEFON = /(\+ ?420[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/;

const ODKAZ = /(https?:\/\/|www\.)/i;

/* Ostré závorky by z věty udělaly značku, až se text dostane na obrazovku.
   Řídicí znaky nemají v jedné větě co dělat vůbec. */
const ZNACKA = /[<>]/;
const RIDICI = /[\u0000-\u001f\u007f]/;

/* Návrh oslovení je odstavec, ne jedna věta, a osnova hovoru je seznam bodů,
   takže konec řádku v nich smí být. Nic jiného ne: tabulátor ani návrat
   vozíku by se do textu dostaly jen omylem, nebo schválně. */
const RIDICI_MIMO_RADKU = /[\u0000-\u0009\u000b-\u001f\u007f]/;

/* Zásada zadavatele: dlouhá ani střední pomlčka nikde. Platí i pro text,
   který napsal model, protože ten text se čte jako můj. Oba znaky jsou
   zapsané kódem, aby ani tenhle soubor žádný z nich neobsahoval. */
const POMLCKA = /[\u2014\u2013]/;

const TEXTY = ['nadpis', 'veta'];

/* Kanály návrhu oslovení. E-mail mezi nimi není a nebude, viz schema.json
   a docs/09-agent.md. */
const KANALY = ['formular', 'linkedin', 'telefon'];

/** Jedna baterie na každý text, který napsal model. Nadpis a věta jsou jeden
    řádek, návrhy oslovení jsou odstavce, a v tom jediném se liší. Všechno
    ostatní platí stejně: text psaný podle cizího pokynu vypadá pořád stejně,
    ať stojí na obrazovce, nebo ve zprávě, kterou David pošle cizí firmě. */
function zkontrolujText(text, misto, chyby, viceradkovy) {
  const ridici = viceradkovy ? RIDICI_MIMO_RADKU : RIDICI;
  if (TITUL.test(text)) chyby.push(misto + ': vypadá jako jméno člověka, do souboru patří jen firma');
  if (EMAIL.test(text)) chyby.push(misto + ': obsahuje e-mail');
  if (TELEFON.test(text)) chyby.push(misto + ': obsahuje telefonní číslo');
  if (ODKAZ.test(text)) chyby.push(misto + ': obsahuje odkaz, odkaz patří jen do pole url');
  if (ZNACKA.test(text)) chyby.push(misto + ': obsahuje ostrou závorku');
  if (ridici.test(text)) chyby.push(misto + ': obsahuje řídicí znak');
  if (POMLCKA.test(text)) chyby.push(misto + ': obsahuje pomlčku');
  if (text.trim() !== text) chyby.push(misto + ': začíná nebo končí mezerou');
}

function pravidla(data, chyby) {
  const nalezy = Array.isArray(data.nalezy) ? data.nalezy : [];

  const videna = new Set();
  nalezy.forEach((n, i) => {
    const kde = 'nalezy[' + i + ']';

    if (typeof n.id === 'string') {
      if (videna.has(n.id)) chyby.push(kde + ': id ' + n.id + ' je v souboru dvakrát');
      videna.add(n.id);
    }

    for (const pole of TEXTY) {
      const text = n[pole];
      if (typeof text !== 'string') continue;
      zkontrolujText(text, kde + '.' + pole, chyby, false);
    }

    // Návrhy oslovení jsou volitelné, ale když jsou, projdou tou samou
    // baterií. Jinak by stačilo napsat jméno člověka o pole vedle.
    if (n.navrhy !== null && typeof n.navrhy === 'object') {
      for (const kanal of KANALY) {
        const kanalOb = n.navrhy[kanal];
        if (kanalOb === null || typeof kanalOb !== 'object') continue;
        if (typeof kanalOb.text !== 'string') continue;
        zkontrolujText(kanalOb.text, kde + '.navrhy.' + kanal + '.text', chyby, true);
      }
    }

    // Lhůta, která už uplynula, není nález, je to smetí. Když se sem dostane,
    // je chyba ve filtru v posud.js a soubor se nemá zapsat.
    if (typeof n.do === 'string' && typeof data.vzniklo === 'string' && n.do < data.vzniklo) {
      chyby.push(kde + '.do: lhůta ' + n.do + ' uplynula před vznikem souboru');
    }
  });

  // Datum z budoucnosti znamená rozbité hodiny nebo podstrčený soubor.
  if (typeof data.vzniklo === 'string') {
    const dnes = new Date();
    const zitra = new Date(dnes.getTime() + 86400000).toISOString().slice(0, 10);
    if (data.vzniklo > zitra) chyby.push('vzniklo: datum ' + data.vzniklo + ' je z budoucnosti');
  }
}

/** Vrací pole chyb. Prázdné pole znamená, že se smí zapisovat. */
function over(data) {
  const chyby = [];
  podleSchematu(data, SCHEMA, 'nalezy.json', chyby);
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
    console.error('Lovec: ' + soubor + ' neprošel, ' + chyby.length + ' chyb:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  const data = nacti(soubor);
  console.log('Lovec: ' + soubor + ' je v pořádku, ' + data.nalezy.length + ' nálezů.');
}

if (require.main === module) main();

/* podleSchematu si bere mozek.js, aby se ověřování tvaru nepsalo dvakrát:
   odpověď modelu prochází stejnými pravidly jako hotový soubor. */
module.exports = { over, overSoubor, podleSchematu };
