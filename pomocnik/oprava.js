/* Pomocnik, oprava stavu cesty pri cteni. Cista funkce.
 *
 * Splatka dluhu z F2: strojni prevod posila cele radky, takze kdyz pomocnik
 * zapise pozvanku a appka pak nahraje starsi kopii leadu, vrati se
 * stage zpet na NEW, i kdyz pozvanka realne odesla. Oprava pri cteni
 * to srovna: akce v li_actions je fakt, stage je nazor, a fakt vyhrava.
 *
 * PRAVIDLA OPRAVY (vsechna jednosmerna, jen dopredu):
 *   invite zapsana a stage NEW            -> INVITED
 *   zprava zapsana a stage v NEW az ACCEPTED -> MSG1 (prvni zprava
 *     znamena, ze pozvanka prosla; presny stupen follow-upu dopocte
 *     dalsi kolo podle poctu zprav)
 * Nikdy se nesaha na CLOSED a REPLIED: to jsou rozhodnuti cloveka,
 * ne stavy automatu. Nikdy se neubira: oprava jen posouva dopredu.
 *
 * Vraci opraveny stage, nebo null, kdyz neni co opravovat. */

'use strict';

const PORADI = ['NEW', 'INVITED', 'ACCEPTED', 'MSG1', 'MSG2', 'MSG3', 'REPLIED'];

function pred(akce, druh) {
  return (Array.isArray(akce) ? akce : []).some(function (a) {
    return a && a.kind === druh && a.dry_run === false;
  });
}

function opravStage(lead, akce) {
  if (!lead) return null;
  const stage = lead.stage || 'NEW';
  if (stage === 'CLOSED' || stage === 'REPLIED') return null;
  if (stage === 'NEW' && pred(akce, 'invite')) return 'INVITED';
  if (PORADI.indexOf(stage) >= 0 && PORADI.indexOf(stage) <= PORADI.indexOf('ACCEPTED') &&
      pred(akce, 'message')) {
    return 'MSG1';
  }
  return null;
}

module.exports = { opravStage: opravStage, PORADI: PORADI };
