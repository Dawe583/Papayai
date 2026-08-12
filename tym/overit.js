/* Tým, krok 2: ověření.

   Zkontroluje navržený soubor proti tym/schema.json a proti pravidlům,
   která se do schématu zapsat nedají. Když neprojde cokoli, nezapisuje se
   nic a skript končí nenulovým kódem.

   Použití:  node tym/overit.js [soubor]
             (bez argumentu bere tym/data/navrh.json)

   Proč vlastní ověřovač místo knihovny: schéma používá jedenáct klíčových
   slov a jejich obsluha je sedmdesát řádků. Knihovna by do řetězu, který
   zpracoval cizí data, přinesla cizí kód a tranzitivní závislosti. Tady
   je zámek celého řetězu, ať je vidět celý na jedné obrazovce. Ověřovač
   je schválně opsaný od Lovce a ne sdílený: dva řetězy, dva zámky, jeden
   nemá padat na tom, co si druhý přepíše.

   Neznámé klíčové slovo se mlčky přeskočí, takže kdo do schématu přidá
   pravidlo, které tady není, ať ho sem přidá taky.

   PRAVIDLA POD SCHÉMATEM nejsou kosmetika. Nejdůležitější z nich je
   soulad: u pull requestu a issue musí jít id, nadpis i odkaz složit
   z jednoho čísla a z jednoho repozitáře. Kdyby se do souboru někdy
   dostal nadpis opsaný z GitHubu nebo odkaz z API, tohle pravidlo ho
   zastaví, i kdyby vzor ve schématu někdo povolil. */

'use strict';

const path = require('path');
const { SOUBORY, nacti } = require('./spolecne');

const SCHEMA = require('./schema.json');

/* ----------------------------------------------------------------
   Ověřovač podmnožiny JSON Schema. Umí to, co schema.json používá,
   a nic víc.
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
    chyby.push(kde + ': očekává se ' + JSON.stringify(schema.const) +
      ', přišlo ' + JSON.stringify(hodnota));
  }

  if (Array.isArray(schema.enum) && schema.enum.indexOf(hodnota) < 0) {
    chyby.push(kde + ': hodnota ' + JSON.stringify(hodnota) + ' není v povoleném seznamu');
  }

  if (typeof hodnota === 'string') {
    if (schema.minLength !== undefined && hodnota.length < schema.minLength) {
      chyby.push(kde + ': je kratší než ' + schema.minLength + ' znaků');
    }
    if (schema.maxLength !== undefined && hodnota.length > schema.maxLength) {
      chyby.push(kde + ': je delší než ' + schema.maxLength + ' znaků');
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(hodnota)) {
      chyby.push(kde + ': tvar nesedí, čekalo se ' + schema.pattern +
        ', přišlo ' + JSON.stringify(hodnota.slice(0, 60)));
    }
  }

  if (typeof hodnota === 'number') {
    if (schema.minimum !== undefined && hodnota < schema.minimum) {
      chyby.push(kde + ': ' + hodnota + ' je míň než ' + schema.minimum);
    }
    if (schema.maximum !== undefined && hodnota > schema.maximum) {
      chyby.push(kde + ': ' + hodnota + ' je víc než ' + schema.maximum);
    }
  }

  if (Array.isArray(hodnota)) {
    if (schema.maxItems !== undefined && hodnota.length > schema.maxItems) {
      chyby.push(kde + ': ' + hodnota.length + ' položek, strop je ' + schema.maxItems);
    }
    if (schema.items) {
      hodnota.forEach((x, i) => podleSchematu(x, schema.items, kde + '[' + i + ']', chyby));
    }
  }

  if (typSedi(hodnota, 'object')) {
    for (const klic of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        chyby.push(kde + ': chybí ' + klic);
      }
    }
    const znam = schema.properties || {};
    if (schema.additionalProperties === false) {
      for (const klic of Object.keys(hodnota)) {
        if (!Object.prototype.hasOwnProperty.call(znam, klic)) {
          chyby.push(kde + ': pole ' + klic + ' navíc, do souboru nepatří');
        }
      }
    }
    for (const klic of Object.keys(znam)) {
      if (Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        podleSchematu(hodnota[klic], znam[klic], kde + '.' + klic, chyby);
      }
    }
  }
}

/* ----------------------------------------------------------------
   Pravidla, která se do schématu zapsat nedají.
   ---------------------------------------------------------------- */

/* Zásada zadavatele: dlouhá ani střední pomlčka nikde, a to ani v souboru,
   který appka jen čte. Znaky jsou zapsané kódem, ať je tenhle soubor sám
   neobsahuje. Seznam je stejný jako v preview/build.py. */
const POMLCKY = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;
const RIDICI = /[\u0000-\u001f\u007f]/;

/* Strop na velikost souboru. Appka větší soubor zahodí podle hlavičky
   content-length (ZVENKU_BAJTU v preview/app.js), takže zapsat ho by
   znamenalo zapsat něco, co nikdo nikdy nepřečte. */
const BAJTU_STROP = 262144;

/** Číslo z nadpisu. Nadpis se skládá ze slova a čísla, viz sber.js. */
function cisloZNadpisu(nadpis) {
  const m = String(nadpis).match(/#(\d{1,7})$/);
  return m ? m[1] : '';
}

/** Soulad položky: id, nadpis a odkaz musí jít složit z jednoho čísla
    a z jednoho repozitáře. Tohle je hlavní zámek proti cizímu textu. */
function soulad(polozka, druh, kde, chyby) {
  const cislo = cisloZNadpisu(polozka.nadpis);
  if (!cislo) {
    chyby.push(kde + ': z nadpisu nejde přečíst číslo, nadpis se skládá, neopisuje');
    return;
  }
  const cekaneId = polozka.repo + '#' + cislo;
  if (polozka.id !== cekaneId) {
    chyby.push(kde + ': id ' + JSON.stringify(polozka.id) + ' neodpovídá ' + cekaneId);
  }
  const cekanyOdkaz = 'https://github.com/' + polozka.repo + '/' + druh + '/' + cislo;
  if (polozka.url !== cekanyOdkaz) {
    chyby.push(kde + ': odkaz nevede na ' + cekanyOdkaz + ', odkaz se skládá, neopisuje');
  }
}

/** Všechny řetězce v dokumentu, i s cestou, kde leží. Chodí se po
    hodnotách schválně, viz pravidla() níž. */
function retezce(uzel, kde, ven) {
  const out = ven || [];
  if (typeof uzel === 'string') {
    out.push([kde, uzel]);
  } else if (Array.isArray(uzel)) {
    uzel.forEach((x, i) => retezce(x, kde + '[' + i + ']', out));
  } else if (uzel && typeof uzel === 'object') {
    for (const klic of Object.keys(uzel)) retezce(uzel[klic], kde + '.' + klic, out);
  }
  return out;
}

function jedinecne(pole, klic, kde, chyby) {
  const videne = new Set();
  pole.forEach((x, i) => {
    const h = x && x[klic];
    if (typeof h !== 'string') return;
    // U jména účtu nezáleží na velikosti písmen, takže se i duplicita
    // hledá malými. Appka to dělá stejně, viz tymZpracuj v app.js.
    const k = h.toLowerCase();
    if (videne.has(k)) chyby.push(kde + '[' + i + ']: ' + klic + ' ' + h + ' je v souboru dvakrát');
    videne.add(k);
  });
}

function pravidla(data, chyby) {
  if (!data || typeof data !== 'object') return;

  if (typeof data.vzniklo === 'string') {
    // Zítřek se povoluje kvůli pásmu: práce běží v UTC, já se dívám
    // v našem čase, a rozdíl o den by jinak zastavil běh po půlnoci.
    const zitra = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (data.vzniklo > zitra) {
      chyby.push('vzniklo: datum ' + data.vzniklo + ' je z budoucnosti');
    }
  }

  if (Array.isArray(data.lide)) jedinecne(data.lide, 'gh', 'lide', chyby);
  if (Array.isArray(data.pr)) jedinecne(data.pr, 'id', 'pr', chyby);
  if (Array.isArray(data.issues)) jedinecne(data.issues, 'id', 'issues', chyby);

  if (Array.isArray(data.pr)) {
    data.pr.forEach((p, i) => {
      if (p && typeof p === 'object') soulad(p, 'pull', 'pr[' + i + ']', chyby);
    });
  }
  if (Array.isArray(data.issues)) {
    data.issues.forEach((x, i) => {
      if (x && typeof x === 'object') soulad(x, 'issues', 'issues[' + i + ']', chyby);
    });
  }

  // Poslední síto přes celý soubor. Vzory u jednotlivých polí jsou
  // přísnější, tohle je pojistka pro den, kdy někdo některý z nich
  // povolí a nedomyslí, co tím pouští dovnitř.
  //
  // Chodí se po hodnotách, ne po složeném textu, a je to podstatné:
  // JSON.stringify zapíše řídicí znak jako zápis se zpětným lomítkem,
  // tedy jako šest obyčejných znaků, a hledat ho v tom výsledku by
  // nenašlo nikdy nic.
  for (const [kde, hodnota] of retezce(data, 'tym.json')) {
    if (POMLCKY.test(hodnota)) chyby.push(kde + ': je v tom pomlčka, viz zásada v CLAUDE.md');
    if (RIDICI.test(hodnota)) chyby.push(kde + ': je v tom řídicí znak');
  }

  const text = JSON.stringify(data);
  const bajtu = Buffer.byteLength(text, 'utf8');
  if (bajtu > BAJTU_STROP) {
    chyby.push('soubor má ' + bajtu + ' bajtů, appka nad ' + BAJTU_STROP + ' nečte');
  }
}

/** Vrací pole chyb. Prázdné pole znamená, že se smí zapisovat. */
function over(data) {
  const chyby = [];
  podleSchematu(data, SCHEMA, 'tym.json', chyby);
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
    console.error('Tým: ' + soubor + ' neprošel, ' + chyby.length + ' chyb:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  const data = nacti(soubor);
  console.log('Tým: ' + soubor + ' je v pořádku, ' + data.lide.length + ' lidí, ' +
    data.pr.length + ' pull requestů, ' + data.issues.length + ' issues.');
}

if (require.main === module) main();

module.exports = { over, overSoubor, podleSchematu, soulad, BAJTU_STROP };
