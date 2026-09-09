/* Automatizace, zkouska nasucho.
 *
 * Projede cely retez bez site a bez tajemstvi: vzorek pres overit,
 * skladani snimku z ulozenych dilu pres sber.sloz, deduplikaci pres
 * zapis.stejnyObsah a odmitnuti spatnych navrhu. Kdyz cokoli neprojde,
 * konci nenulovym kodem driv, nez se cokoli zapise.
 *
 * Pouziti:  node automatizace/nasucho.js
 *
 * BEZ SITE, BEZ TOKENU, JEN CHECKOUT. Vzor je tym/nasucho.js: kdyby se
 * zamek v overeni jednou rozbil, at se to pozna tady, ne v noci v behu.
 *
 * ULOZENE DILY JSOU CISLA, NE RADKY. Stub napodobuje to, co sber stahne
 * z PostgRESTu, ale ve zkrácené podobe: pocty a par radku akci se
 * smyslenymi druhy. Zadna jmena, zadne firmy, zadne adresy. */

'use strict';

const path = require('path');
const { over } = require('./overit');
const { sloz, klicUctu, jeChyba } = require('./sber');
const { stejnyObsah } = require('./zapis');

let hotovo = 0;
let spatne = 0;

function kontrola(jmeno, plati) {
  hotovo++;
  if (!plati) {
    spatne++;
    console.log('NASUCHO nesedi: ' + jmeno);
  }
}

/* Stub dilu, jako by je sber stahl. Druhy akci jsou ze slovniku DRUHY
   v 96-lautomation.js, ucty jsou prezdivky ve tvaru klice. */
function stubDily() {
  return {
    frontaCelkem: 5,
    frontaStavy: { NEW: 3, INVITED: 2 },
    pozvanky: 2,
    zpravy: 1,
    stropPozvanky: 15,
    stropZpravy: 30,
    schranky: {
      alfa: { dnes: 2, strop: 45, chyby: 0, posledniChyba: null },
      beta: { dnes: 1, strop: 45, chyby: 1, posledniChyba: '2026-09-08' }
    },
    kOku: 1,
    koncepty: 0,
    ulohy: 2
  };
}

function main() {
  /* 1. Vzorek projde overenim. */
  const vzorek = require(path.join(__dirname, 'vzorek', 'navrh.json'));
  kontrola('vzorek projde', over(vzorek) === null);

  /* 2. Slozeny snimek projde overenim a nese spravna cisla. */
  const navrh = sloz('2026-09-09', stubDily());
  kontrola('slozeny projde', over(navrh) === null);
  kontrola('fronta celkem', navrh.fronta.celkem === 5);
  kontrola('fronta NEW', navrh.fronta.podleStavu.NEW === 3);
  kontrola('pozvanky', navrh.dnes.pozvanky === 2);
  kontrola('schranky dve', navrh.schranky.length === 2);
  kontrola('beta chyby', navrh.schranky[1].chyby7d === 1);
  kontrola('beta datum', navrh.schranky[1].posledniChyba === '2026-09-08');
  kontrola('ulohy', navrh.ulohy.ceka === 2);

  /* 3. Klice a chyby se pocitaji stejne jako v appce. */
  kontrola('klic z adresy', klicUctu('Alfa@priklad.cz') === 'alfa');
  kontrola('klic z prezdivky', klicUctu('Beta') === 'beta');
  kontrola('klic prazdny', klicUctu('') === '');
  kontrola('chyba failed', jeChyba('failed') === true);
  kontrola('chyba Invite', jeChyba('Invite') === false);

  /* 4. Deduplikace: stejny obsah ruznych dni se nevklada, jiny ano. */
  const dnes = sloz('2026-09-09', stubDily());
  const zitra = sloz('2026-09-10', stubDily());
  kontrola('stejny obsah', stejnyObsah(dnes, zitra) === true);
  const jinak = sloz('2026-09-10', Object.assign({}, stubDily(), { kOku: 2 }));
  kontrola('jiny obsah', stejnyObsah(dnes, jinak) === false);

  /* 5. Spatne navrhy neprojdou. */
  kontrola('cizi verze', over(Object.assign({}, vzorek, { verze: 2 })) !== null);
  kontrola('neznamy stav', over(Object.assign({}, vzorek, {
    fronta: { celkem: 1, podleStavu: { NESS: 1 } }
  })) !== null);
  kontrola('e-mail v klici', over(Object.assign({}, vzorek, {
    schranky: [{ klic: 'nekdo@nekde.cz', dnes: 0, strop: 45, chyby7d: 0, posledniChyba: null }]
  })) !== null);
  kontrola('jmeno v navrhu', over(Object.assign({}, vzorek, { full_name: 'Nekdo' })) !== null);
  kontrola('zaporny pocet', over(Object.assign({}, vzorek, {
    kOku: { ceka: -1, koncepty: 0 }
  })) !== null);
  kontrola('miliony', over(Object.assign({}, vzorek, {
    fronta: { celkem: 1000000000, podleStavu: {} }
  })) !== null);

  console.log('NASUCHO ' + (hotovo - spatne) + ' z ' + hotovo + ' kontrol proslo.');
  process.exit(spatne ? 1 : 0);
}

if (require.main === module) main();
