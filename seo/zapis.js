/* SEO, krok 4: zápis.

   Ověří návrh a teprve pak ho zapíše do seo.json v kořeni repozitáře.
   Když ověření neprojde, nezapisuje se nic a skript končí nenulovým kódem.

   Použití:  node seo/zapis.js [zdroj]
             SEO_CIL=/jina/cesta.json node seo/zapis.js   (pro nasucho)

   Tenhle proces jako jediný smí do repozitáře. Nemá klíč, nemá síť
   a nevidí extrakt: čte jen návrh, který prošel schématem. Ověření se
   tu dělá znovu, i když ho seo.yml pouští zvlášť: zápis je poslední
   místo, kde jde cokoli zastavit. */

'use strict';

const fs = require('fs');
const path = require('path');
const { SOUBORY, nacti, uloz, konec } = require('./spolecne');
const { over } = require('./overit');

/** Legacy obsah se bez změny nepřepisuje. Tohle není measurement heartbeat.
    public-zapis.js čte v každém běhu čerstvý návrh a metadata zvlášť,
    takže skutečné úspěšné měření nezmizí při tomto obsahovém dedupe. */
function stejneWeby(a, b) {
  return JSON.stringify(a.weby) === JSON.stringify(b.weby);
}

function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const cil = process.env.SEO_CIL ? path.resolve(process.env.SEO_CIL) : SOUBORY.cil;

  let navrh;
  try {
    navrh = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst návrh ' + zdroj + ': ' + e.message);
  }

  const chyby = over(navrh);
  if (chyby.length) {
    console.error('SEO: návrh neprošel ověřením, ' + chyby.length + ' chyb, nic se nezapisuje:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  /* Prázdný seznam webů přes neprázdný je smazání, ne výsledek. Sběr
     takový návrh vyrobit nemá (prázdná SEO_WEBY ho zastaví dřív), takže
     je to tady jen druhá pojistka, stejná jako u Lovce. */
  if (fs.existsSync(cil)) {
    let stary = null;
    try {
      stary = nacti(cil);
    } catch (e) {
      console.warn('SEO: stávající ' + cil + ' nejde přečíst, přepisuji.');
    }
    if (stary && stejneWeby(stary, navrh)) {
      console.log('SEO: výsledek je stejný jako minule, nechávám soubor být.');
      return;
    }
    const bylo = stary && Array.isArray(stary.weby) ? stary.weby.length : 0;
    if (bylo > 0 && navrh.weby.length === 0 && process.env.SEO_PRAZDNO !== 'ano') {
      console.warn('SEO: návrh je bez webů, ale v ' + cil + ' leží ' + bylo + ' webů. Nechávám je být; když je prázdno správně, pusť to znovu se SEO_PRAZDNO=ano.');
      return;
    }
  }

  uloz(cil, navrh);
  console.log('SEO: zapsáno ' + navrh.weby.length + ' webů do ' + cil + '.');
}

if (require.main === module) main();

module.exports = { stejneWeby };
