/* Local pacing and Europe/Prague working hours. These reduce bursts and respect
 * operator limits; they do not guarantee LinkedIn acceptance or bypass detection.
 * The database enforces caps independently immediately before each send. */

'use strict';

const PRODLEVA_MIN = 40;
const PRODLEVA_MAX = 180;
const PAUZA_PO_PETI = 600;
const RANO = 9;
const VECER = 17;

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

/* Smí se vubec sahnout na ucet: pracovni doba, zadna pauza po
 * checkpointu, rozpocet nad nulou. Vraci duvod, ne boolean: duvod
 * prazdny znamena ano a pomocnik ho nepise nikam. */
function smiSe(ucet, stav) {
  if (!pracovniDoba(stav.ted)) return 'mimo pracovni dobu';
  if (stav.pauzaDo && stav.ted < stav.pauzaDo) return 'klid po checkpointu';
  if ((stav.rozpocet || 0) <= 0) return 'rozpocet vycerpan';
  if (ucet && ucet.active === false) return 'ucet pozastaven';
  return '';
}

module.exports = {
  PRODLEVA_MIN: PRODLEVA_MIN, PRODLEVA_MAX: PRODLEVA_MAX,
  PAUZA_PO_PETI: PAUZA_PO_PETI,
  nahodnaProdleva: nahodnaProdleva, pracovniDoba: pracovniDoba,
  cekaniPred: cekaniPred, smiSe: smiSe
};
