/* Local pacing and Europe/Prague working hours. These reduce bursts and respect
 * operator limits; they do not guarantee LinkedIn acceptance or bypass detection.
 * The database enforces caps independently immediately before each send. */

'use strict';

const PRODLEVA_MIN = 40;
const PRODLEVA_MAX = 180;
const PAUZA_PO_PETI = 600;
const RANO = 9;
const VECER = 17;

/* Cteni profilu pri udrzbe je jina zelezo nez odeslani. Udrzba chodila
 * kazdych 15 minut, brala 50 leadu a nacitala je bez jedine pauzy, tedy
 * 1600 nacteni na ucet denne. Odeslani delalo 14 pozvanek, takze
 * cteni bylo 99 procent kontaktu se strankou. Proto ma vlastni, kratsi
 * prodlevu: cil je rozlozit cteni, ne ho zastavit. */
const CTENI_MIN = 15;
const CTENI_MAX = 45;

function nahodnaProdleva() {
  return PRODLEVA_MIN + Math.floor(Math.random() * (PRODLEVA_MAX - PRODLEVA_MIN + 1));
}

/* Pracovni doba v Europe/Prague. Databaze to hlida triggerem taky;
 * tohle je prvni zavlaha, aby pomocnik v noci vubec nevstaval. */
function pracovniDoba(kdy) {
  const t = kdy ? new Date(kdy) : new Date();
  const praha = new Date(t.toLocaleString('en-US', { timeZone: 'Europe/Prague' }));
  const den = praha.getDay();
  if (den === 0 || den === 6) return false;
  const hodina = praha.getHours();
  return hodina >= RANO && hodina < VECER;
}

/* Kolikata akce v rade to bude a jak dlouho pred ni cekat. Po kazdych
 * 5 akcich delsi pauza: davka bez prestavky je vzorec automatu. */
function cekaniPred(poradiAkce) {
  if (poradiAkce > 0 && poradiAkce % 5 === 0) return PAUZA_PO_PETI;
  return nahodnaProdleva();
}

/* Prodlévá mezi dvěma načtenými profily při údržbě. Kratší než
 * PRODLEVA_MIN, protože jde o čtení, ne o kliknutí do konverzace. */
function prodlevaCteni() {
  return CTENI_MIN + Math.floor(Math.random() * (CTENI_MAX - CTENI_MIN + 1));
}

/* Smi se vubec sahnout na ucet: zadna pauza po
 * checkpointu, rozpocet nad nulou. Vraci duvod, ne boolean: duvod
 * prazdny znamena ano a pomocnik ho nepise nikam. */
function smiSe(ucet, stav) {
  if (stav.pauzaDo && stav.ted < stav.pauzaDo) return 'klid po checkpointu';
  if ((stav.rozpocet || 0) <= 0) return 'rozpocet vycerpan';
  if (ucet && ucet.active === false) return 'ucet pozastaven';
  return '';
}

module.exports = {
  PRODLEVA_MIN: PRODLEVA_MIN, PRODLEVA_MAX: PRODLEVA_MAX,
  PAUZA_PO_PETI: PAUZA_PO_PETI,
  CTENI_MIN: CTENI_MIN, CTENI_MAX: CTENI_MAX,
  nahodnaProdleva: nahodnaProdleva, prodlevaCteni: prodlevaCteni,
  pracovniDoba: pracovniDoba, cekaniPred: cekaniPred, smiSe: smiSe
};
