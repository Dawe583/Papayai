/* Pomocnik, vyber uloh a evidence cistych schvaleni. Ciste funkce.
 *
 * PRAVIDLO DVOU VRAT U ZPRAV. Zprava v autopilotu odejde, jen kdyz
 * plati oboji: globalni prepinac autopilot_message a aspon 20
 * schvalenych openeru u uctu. Duvod: prvnich 20 schvaluje clovek
 * rucne a teprve kdyz jich 20 projde, veri se textum. Pozvanky tohle
 * pravidlo nemaji: pozvanka jde bez textu a neni co zkazit.
 *
 * Poradi fronty je fifo: nejstarsi pending prvni. Rozinky se nevybiraji. */

'use strict';

const MIN_CISTYCH = 20;

/* Pocet schvalenych openeru u uctu (lide s opener_status approved).
 * Cita se z vypisu leadu, ktery si smycka stejne veze. */
function cistychSchvaleni(lide, ucet) {
  let n = 0;
  (Array.isArray(lide) ? lide : []).forEach(function (x) {
    if (x && x.account === ucet && x.opener_status === 'approved') n++;
  });
  return n;
}

/* Smi prijit na radu uloha: pozvanka staci autopilot u uctu, zprava
 * chce navic globalni prepinac a 20 cistych. Rucni ulohy (requested_by
 * vyplnene) jdou vzdycky: clovek prave ted rekl, at to odejde. */
function smiUloha(uloha, prep, cistych) {
  if (!uloha) return false;
  if (uloha.requested_by) return true;
  if (prep.stop) return false;
  if (uloha.kind === 'invite') return !!prep.autopilotUctu;
  if (uloha.kind === 'message') {
    return !!prep.autopilotUctu && !!prep.autopilotZprav && cistych >= MIN_CISTYCH;
  }
  return !!prep.autopilotUctu;
}

/* Serad fifo: nejstarsi created_at prvni, bez data na konec. */
function seradFrontu(ulohy) {
  return (Array.isArray(ulohy) ? ulohy : []).slice().sort(function (a, b) {
    const ka = (a && a.created_at) || '';
    const kb = (b && b.created_at) || '';
    if (!ka && !kb) return 0;
    if (!ka) return 1;
    if (!kb) return -1;
    return ka < kb ? -1 : (ka > kb ? 1 : 0);
  });
}

/* Rozhodnuti metare: behici uloha starsi 15 minut zpet do fronty,
   po tretim pokusu padla. Vraci 'pending', 'failed', nebo null
   (nechat bezet). Ciste, zkousi nasucho. */
const METAR_PO_MINUTACH = 15;
const METAR_POKUSU = 3;

function uklidRozhodni(pokusy, zacatekMs, tedMs) {
  if (!isFinite(zacatekMs) || zacatekMs <= 0) return 'pending';
  if (tedMs - zacatekMs < METAR_PO_MINUTACH * 60000) return null;
  if ((pokusy || 0) >= METAR_POKUSU) return 'failed';
  return 'pending';
}

module.exports = {
  MIN_CISTYCH: MIN_CISTYCH,
  METAR_PO_MINUTACH: METAR_PO_MINUTACH, METAR_POKUSU: METAR_POKUSU,
  cistychSchvaleni: cistychSchvaleni, smiUloha: smiUloha, seradFrontu: seradFrontu,
  uklidRozhodni: uklidRozhodni
};
