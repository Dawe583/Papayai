/* Zpravy, overeni balicku.
 *
 * Overi vsechny balicky ve slozce zpravy/: tvar, zakazane pomlcky,
 * rodove neutralni vykani, zadny systemovy zargon a presnou koncovou
 * otazku u msg1. Kdyz cokoli neprojde, konci jednickou.
 *
 * Pouziti:  node zpravy/overit.js
 *
 * PROC SE HLIDA I SLOH. Zprava se stejnym obsahem, ale s pomlckou,
 * s "videl" misto "uvidite" nebo se slovem "sloty", neni ta schvalena
 * zprava. Tvar bez obsahu nestaci a obsah bez tvaru taky ne. */

'use strict';

const fs = require('fs');
const path = require('path');

const BALICKY = ['automatizace.json', 'leadgen.json', 'agenti.json', 'weby.json'];
const OTAZKA = 'Mělo by to pro Vás využití?';
/* Pomlcky jako escapy U+2010 az U+2015 a U+2212. Literal zakazaneho
   znaku ve zdroji by byla presne ta chyba, kterou tohle hlida. */
const POMLCKY = new RegExp('[\\u2010-\\u2015\\u2212]', 'u');
/* Rodove tvary mimo vykani mnozneho cisla. "Mohly" tu schvalne neni:
   "firmy by mohly" je zensky rod podmetu, ne prijemce. */
const RODOVE = /(viděl|viděla|videli|mohl|mohla|chtěl|chtěla|říkal|říkala|řekl|řekla|psal|psala|myslel|myslela)\b/u;
/* Systemovy zargon ve zprave pro cloveka. "Prioritu osloveni" tu
   schvalne neni: je to schvaleny obsah leadgen zpravy. */
const ZARGON = /\bsloty\b/i;

let spatne = 0;

function chyba(soubor, veta) {
  spatne++;
  console.log('OVERIT ' + soubor + ': ' + veta);
}

function textyBalicku(bal) {
  const ven = [];
  ['msg1', 'msg2', 'msg3'].forEach(function (k) {
    if (bal[k] && bal[k].sablona) ven.push([k + '.sablona', bal[k].sablona]);
    if (bal[k] && bal[k].priklad) ven.push([k + '.priklad', bal[k].priklad]);
  });
  return ven;
}

function main() {
  BALICKY.forEach(function (jmeno) {
    const cesta = path.join(__dirname, jmeno);
    let bal = null;
    try {
      bal = JSON.parse(fs.readFileSync(cesta, 'utf8'));
    } catch (e) {
      chyba(jmeno, 'neni platny JSON');
      return;
    }
    ['id', 'nazev', 'stav', 'msg1', 'msg2', 'msg3', 'pravidla'].forEach(function (klic) {
      if (bal[klic] === undefined) chyba(jmeno, 'chybi klic ' + klic);
    });
    if (bal.msg1 && (!bal.msg1.sablona || !bal.msg1.priklad)) {
      chyba(jmeno, 'msg1 nema sablonu i priklad');
    }
    textyBalicku(bal).forEach(function (par) {
      const kde = par[0], text = par[1];
      if (POMLCKY.test(text)) chyba(jmeno, kde + ' nese pomlcku');
      if (RODOVE.test(text)) chyba(jmeno, kde + ' neni rodove neutralni');
      if (ZARGON.test(text)) chyba(jmeno, kde + ' nese systemovy zargon');
    });
    const konec1 = bal.msg1 && (bal.msg1.sablona || '');
    if (konec1.indexOf(OTAZKA) < 0) chyba(jmeno, 'msg1 nekonci presnou otazkou');
  });
  if (spatne) {
    console.log('OVERIT neprosel: ' + spatne + ' nalezu.');
    process.exit(1);
  }
  console.log('OVERIT prosel: 4 balicky, tvar i sloh sedi.');
}

if (require.main === module) main();
