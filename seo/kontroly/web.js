/* SEO, kontroly nad celým webem.

   Berou záznam webu z extraktu (sber.js) a vrací nálezy s kódy z katalogu.
   Věty nálezů jsou pevné; z cizího webu sem doteče jen číslo nebo jméno
   robota ze seznamu ROBOTI_AI, nikdy slovo ze stránky.

   Kódy tady: T01 až T04 (domov, http, robots, noindex), G01 až G05
   (sitemapa), H01 až H04 (hlavičky domova), A01 a A02 (roboti AI, llms.txt). */

'use strict';

const { nalez } = require('./katalog');

const HLAVICKY = {
  'strict-transport-security': 'H01',
  'x-content-type-options': 'H02',
  'x-frame-options': 'H03',
  'referrer-policy': 'H04',
};

function kontrolyWebu(web) {
  const ven = [];
  const domov = web.stranky.find((s) => s.cesta === '/') || null;

  if (web.stav === 'zakazano') {
    ven.push(nalez('T03', '/'));
    return ven;
  }
  if (web.stav === 'chybi' || !domov || domov.stav !== 200) {
    ven.push(nalez('T01', '/', domov && domov.stav ? 'stav ' + domov.stav : 'bez odpovědi'));
    return ven;
  }

  /* T02: http má přesměrovat na https. Zavřený port 80 se nehlásí, robot
     nemá kam jít, ale ani nikam nezabloudí. */
  if (!web.http.chyba && !web.http.naHttps) ven.push(nalez('T02', '/', 'stav ' + web.http.stav));

  const e = domov.extrakt;
  if (e && e.robots && /noindex/.test(e.robots)) ven.push(nalez('T04', '/'));

  /* Sitemapa. G01 vylučuje ostatní G: bez sitemapy není co posuzovat. */
  const s = web.sitemapa;
  if (!s || !s.nalezena) {
    ven.push(nalez('G01', '/robots.txt'));
  } else {
    const podleCesty = new Map(web.stranky.map((st) => [st.cesta, st]));
    let chybnych = 0;
    let presmerovanych = 0;
    for (const cesta of s.adresy) {
      const st = podleCesty.get(cesta);
      if (!st) continue;
      if (st.stav >= 400 || st.stav === 0) chybnych++;
      else if (st.skoku > 0) presmerovanych++;
    }
    if (chybnych) ven.push(nalez('G02', s.cesta, chybnych + ' adres'));
    if (presmerovanych) ven.push(nalez('G03', s.cesta, presmerovanych + ' adres'));
    if (!s.vRobots) ven.push(nalez('G04', '/robots.txt'));
    if (s.zastarale) ven.push(nalez('G05', s.cesta));
  }

  /* Hlavičky domova. Nízká závažnost schválně: claude-seo seo-technical:120
     říká "don't over-weight security headers". */
  if (web.hlavicky) {
    for (const [h, kod] of Object.entries(HLAVICKY)) {
      if (!web.hlavicky[h]) ven.push(nalez(kod, '/'));
    }
  }

  /* Roboti AI: jen výpis, ne úsudek. Blokovat GPTBot může být záměr. */
  if (web.robots && web.robots.ai.length) ven.push(nalez('A01', '/robots.txt', web.robots.ai.join(', ')));
  if (!web.llms) ven.push(nalez('A02', '/llms.txt'));

  return ven;
}

module.exports = { kontrolyWebu };
