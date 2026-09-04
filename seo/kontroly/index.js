/* SEO, vstup do kontrol.

   Jedna funkce nad jedním webem: kontroly webu, kontroly každé HTML
   stránky a kontroly dvojic. Vrací pole nálezů v pořadí kritická, vysoká,
   střední, nízká, info; hodnoceni.js z něj počítá skóre a ořezává na strop
   schématu. Kdo chce vědět, co který kód znamená, čte katalog.js. */

'use strict';

const { ZAVAZNOSTI, KODY, KONTROLY, nalez } = require('./katalog');
const { kontrolyWebu } = require('./web');
const { kontrolyStranky, kontrolyDvojic } = require('./stranka');

function zkontroluj(web) {
  let ven = kontrolyWebu(web);
  const stavy = new Map((web.stranky || []).map((s) => [s.cesta, s]));
  /* Když domov nevrací 200 nebo je web zakázaný, stránky se neposuzují:
     na chybovém domově by každá kontrola jen opakovala T01. */
  const posuzovat = web.stav === 'ok' && stavy.get('/') && stavy.get('/').stav === 200;
  if (posuzovat) {
    for (const st of web.stranky) ven = ven.concat(kontrolyStranky(st, stavy));
    ven = ven.concat(kontrolyDvojic(web.stranky));
  }
  ven.sort((a, b) => ZAVAZNOSTI.indexOf(a.zavaznost) - ZAVAZNOSTI.indexOf(b.zavaznost));
  return ven;
}

module.exports = { zkontroluj, KODY, KONTROLY, ZAVAZNOSTI, nalez };
