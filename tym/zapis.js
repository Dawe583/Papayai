/* Tým, krok 3: zápis.

   Ověří návrh a teprve pak ho zapíše do tym.json v kořeni repozitáře.
   Když ověření neprojde, nezapisuje se nic a skript končí nenulovým kódem.

   Použití:  node tym/zapis.js [zdroj]
             TYM_CIL=/jina/cesta.json node tym/zapis.js   (pro nasucho)

   Ověření je tady schválně znovu, i když se dá pustit i samostatně jako
   overit.js. Zápis je poslední místo, kde se dá cokoli zastavit, a kdo ho
   pustí ručně bez ověření, ať se mu to nepovede.

   Tenhle proces jako jediný smí do repozitáře. Nemá GITHUB_TOKEN v ruce
   pro čtení API a nesahá na síť: čte jen soubor, který prošel schématem.
   To je celá pointa rozdělení, viz .github/workflows/tym.yml. */

'use strict';

const fs = require('fs');
const path = require('path');
const { SOUBORY, nacti, uloz, den, posun, konec } = require('./spolecne');
const { over } = require('./overit');

/* Práce běží každou hodinu. Kdyby se zapisovalo pokaždé, přibylo by
   dvacet čtyři commitů denně a k nim dvacet čtyři nasazení Vercelu,
   a to všechno kvůli jednomu přepsanému datu. */
function stejnyObsah(a, b) {
  return JSON.stringify(bezData(a)) === JSON.stringify(bezData(b));
}

/** Kopie bez data vzniku. Datum se mění při každém běhu, obsah ne, a jen
    obsah rozhoduje, jestli má cenu commitovat. */
function bezData(x) {
  const kopie = Object.assign({}, x);
  delete kopie.vzniklo;
  return kopie;
}

/* Kdy se soubor přepíše, i když se obsah nezměnil. Appka soubor starší
   než týden zahodí (TYM_STARI v preview/app.js), takže tichý tým by po
   sedmi dnech vypadal jako rozbitá práce venku. Tři dny dávají rezervu
   a stojí nejvýš deset commitů za měsíc. */
const OBNOVA_DNU = 3;

function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const cil = process.env.TYM_CIL ? path.resolve(process.env.TYM_CIL) : SOUBORY.cil;

  let navrh;
  try {
    navrh = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst návrh ' + zdroj + ': ' + e.message);
  }

  const chyby = over(navrh);
  if (chyby.length) {
    console.error('Tým: návrh neprošel ověřením, ' + chyby.length + ' chyb, nic se nezapisuje:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  if (fs.existsSync(cil)) {
    let stary = null;
    try {
      stary = nacti(cil);
    } catch (e) {
      // Rozbitý soubor v cíli je důvod ho přepsat, ne důvod skončit.
      console.warn('Tým: stávající ' + cil + ' nejde přečíst, přepisuji.');
    }
    if (stary && stejnyObsah(stary, navrh)) {
      const hranice = den(posun(new Date(), -OBNOVA_DNU));
      const stari = typeof stary.vzniklo === 'string' ? stary.vzniklo : '';
      if (stari >= hranice) {
        console.log('Tým: obsah je stejný jako minule, nechávám soubor být.');
        return;
      }
      console.log('Tým: obsah je stejný, ale soubor je z ' + (stari || 'neznáma') +
        ', obnovuji datum, ať ho appka nezahodí jako prošlý.');
    }
  }

  uloz(cil, navrh);
  console.log('Tým: zapsáno ' + navrh.lide.length + ' lidí, ' + navrh.pr.length +
    ' pull requestů a ' + navrh.issues.length + ' issues do ' + cil + '.');
}

if (require.main === module) main();

module.exports = { stejnyObsah, bezData, OBNOVA_DNU };
