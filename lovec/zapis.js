/* Lovec, krok 4: zápis.

   Ověří návrh a teprve pak ho zapíše do nalezy.json v kořeni repozitáře.
   Když ověření neprojde, nezapisuje se nic a skript končí nenulovým kódem.

   Použití:  node lovec/zapis.js [zdroj]
             LOVEC_CIL=/jina/cesta.json node lovec/zapis.js   (pro nasucho)

   Ověření je tady schválně znovu, i když se dá pustit i samostatně jako
   overit.js. Zápis je poslední místo, kde se dá cokoli zastavit, a kdo ho
   pustí ručně bez ověření, ať se mu to nepovede.

   Tenhle proces jako jediný smí do repozitáře. Nemá klíč k modelu ani token
   k Hlídači a nevidí surová data: čte jen návrh, který prošel schématem.
   To je celá pointa rozdělení, viz .github/workflows/lovec.yml. */

'use strict';

const fs = require('fs');
const path = require('path');
const { SOUBORY, nacti, uloz, konec } = require('./spolecne');
const { over } = require('./overit');

/** Beze změny se nezapisuje. Týdenní běh, který každý týden přepíše datum,
    by vyrobil dvaapadesát prázdných commitů ročně a nasazení Vercelu k nim. */
function stejneNalezy(a, b) {
  return JSON.stringify(a.nalezy) === JSON.stringify(b.nalezy);
}

function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const cil = process.env.LOVEC_CIL ? path.resolve(process.env.LOVEC_CIL) : SOUBORY.cil;

  let navrh;
  try {
    navrh = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst návrh ' + zdroj + ': ' + e.message);
  }

  const chyby = over(navrh);
  if (chyby.length) {
    console.error('Lovec: návrh neprošel ověřením, ' + chyby.length + ' chyb, nic se nezapisuje:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  if (fs.existsSync(cil)) {
    let stary = null;
    try {
      stary = nacti(cil);
    } catch (e) {
      // Rozbitý soubor v cíli je důvod ho přepsat, ne důvod skončit.
      console.warn('Lovec: stávající ' + cil + ' nejde přečíst, přepisuji.');
    }
    if (stary && stejneNalezy(stary, navrh)) {
      console.log('Lovec: nálezy jsou stejné jako minule, nechávám soubor být.');
      return;
    }

    /* Prázdno přes neprázdno je jediná změna, která maže, a je to zároveň
       ta, kterou nejspíš nikdo nechtěl. Prázdný týden je legitimní výsledek,
       jenže stejně vypadá i běh, kterému se zdroj rozbil pod rukama: filtr
       propustí nula z N, řetěz projde s kódem 0, model se nezavolá ani
       jednou a do souboru se zapíše prázdno. Změřeno spuštěním řetězu se
       zaznamy [], skončil kódem 0 a smazal minulý týden.

       Povinnost Hlídače v sber.js tomu bránila jen zvenku, a to jen když
       zdroj spadne. Když odpoví 200 a v odpovědi nic není, což se stane
       pokaždé, až se přejmenuje pole v API, povinnost nepomůže.

       Rozhodnout se to nedá odsud, tak se to nerozhoduje: soubor zůstane,
       jak byl, a kdo prázdno chce, řekne si o něj. */
    const bylo = stary && Array.isArray(stary.nalezy) ? stary.nalezy.length : 0;
    if (bylo > 0 && navrh.nalezy.length === 0 && process.env.LOVEC_PRAZDNO !== 'ano') {
      console.warn('Lovec: návrh je prázdný, ale v ' + cil + ' leží ' + bylo +
        ' nálezů. Nechávám je být, protože prázdný běh a rozbitý zdroj ' +
        'vypadají stejně. Když je prázdno správně, pusť to znovu ' +
        's LOVEC_PRAZDNO=ano.');
      return;
    }
  }

  uloz(cil, navrh);
  console.log('Lovec: zapsáno ' + navrh.nalezy.length + ' nálezů do ' + cil + '.');
}

if (require.main === module) main();

module.exports = { stejneNalezy };
