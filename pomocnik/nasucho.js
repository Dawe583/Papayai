/* Pomocnik, zkouska nasucho.
 *
 * Projede logiku bez site a bez prohlizece: rytmus, pracovni dobu,
 * pravidla fronty, pocitani cistych schvaleni, opravu stavu a denik.
 * Sit, token ani Playwright nejsou potreba a nesmeji se sahnout.
 *
 * Pouziti:  node pomocnik/nasucho.js
 * Bezi i v CI: zadna sit, zadny token, jen checkout. */

'use strict';

const fs = require('fs');
const path = require('path');
const rozpocet = require('./rozpocet');
const fronta = require('./fronta');
const oprava = require('./oprava');

let hotovo = 0;
let spatne = 0;

function kontrola(jmeno, plati) {
  hotovo++;
  if (!plati) {
    spatne++;
    console.log('NASUCHO nesedi: ' + jmeno);
  }
}

/* Pondeli 14:00 a nedele 22:00 pražského casu, pevne pro test. */
function casPrague(denVTydnu, hodina) {
  const zaklad = new Date('2026-09-07T00:00:00Z');
  const posun = ((denVTydnu - zaklad.getUTCDay()) + 7) % 7;
  return new Date(zaklad.getTime() + posun * 86400000 + (hodina - 2) * 3600000).getTime();
}

function main() {
  /* 1. Rytmus. */
  for (let i = 0; i < 200; i++) {
    const p = rozpocet.nahodnaProdleva();
    if (p < 40 || p > 180) {
      kontrola('prodleva v pasmu', false);
      break;
    }
  }
  kontrola('prodleva v pasmu', true);
  kontrola('po paté pauza', rozpocet.cekaniPred(5) === 600);
  kontrola('po desáté pauza', rozpocet.cekaniPred(10) === 600);
  kontrola('mezitim kratce', rozpocet.cekaniPred(3) < 600);

  /* 2. Pracovni doba. */
  kontrola('pondeli odpoledne', rozpocet.pracovniDoba(casPrague(1, 14)) === true);
  kontrola('nedele vecer', rozpocet.pracovniDoba(casPrague(0, 22)) === false);
  kontrola('noc', rozpocet.pracovniDoba(casPrague(3, 2)) === false);

  /* 3. Zavlaha pred sahnutim. Cas je vzdycky pracovni pondeli,
     at kazda kontrola meri svou zavlahu, ne hodiny. */
  const kdy = casPrague(1, 14);
  const ucet = { id: 'moje', active: true };
  kontrola('rozpocet nula', rozpocet.smiSe(ucet, { ted: kdy, pauzaDo: 0, rozpocet: 0 }) !== '');
  kontrola('checkpoint', rozpocet.smiSe(ucet, { ted: kdy, pauzaDo: kdy + 1000, rozpocet: 5 }) !== '');
  kontrola('pozastaven', rozpocet.smiSe({ id: 'x', active: false }, { ted: kdy, pauzaDo: 0, rozpocet: 5 }) !== '');
  kontrola('volno', rozpocet.smiSe(ucet, { ted: kdy, pauzaDo: 0, rozpocet: 5 }) === '');

  /* 4. Pravidla fronty. */
  const rucni = { kind: 'invite', requested_by: 'david' };
  kontrola('rucni vzdy', fronta.smiUloha(rucni, { stop: true }, 0) === true);
  const auto = { kind: 'invite' };
  kontrola('stop blokuje', fronta.smiUloha(auto, { stop: true, autopilotUctu: true }, 0) === false);
  kontrola('pozvanka autopilot', fronta.smiUloha(auto, { stop: false, autopilotUctu: true }, 0) === true);
  const zprava = { kind: 'message' };
  kontrola('zprava chce prepinac', fronta.smiUloha(zprava,
    { stop: false, autopilotUctu: true, autopilotZprav: false }, 99) === false);
  kontrola('zprava chce 20 cistych', fronta.smiUloha(zprava,
    { stop: false, autopilotUctu: true, autopilotZprav: true }, 19) === false);
  kontrola('zprava s 20 cistymi', fronta.smiUloha(zprava,
    { stop: false, autopilotUctu: true, autopilotZprav: true }, 20) === true);

  /* 5. Pocitani cistych. */
  const lide = [];
  for (let i = 0; i < 19; i++) lide.push({ account: 'moje', opener_status: 'approved' });
  lide.push({ account: 'moje', opener_status: 'draft' });
  lide.push({ account: 'cizi', opener_status: 'approved' });
  kontrola('cistych 19', fronta.cistychSchvaleni(lide, 'moje') === 19);

  /* 6. Razeni fronty. */
  const serazeno = fronta.seradFrontu([
    { id: 'b', created_at: '2026-09-08T10:00:00Z' },
    { id: 'a', created_at: '2026-09-07T10:00:00Z' },
    { id: 'c' }
  ]);
  kontrola('fifo', serazeno[0].id === 'a' && serazeno[2].id === 'c');

  /* 7. Oprava stavu. */
  const akceInvite = [{ kind: 'invite', dry_run: false }];
  kontrola('new plus invite', oprava.opravStage({ stage: 'NEW' }, akceInvite) === 'INVITED');
  kontrola('closed se necha', oprava.opravStage({ stage: 'CLOSED' }, akceInvite) === null);
  kontrola('replied se necha', oprava.opravStage({ stage: 'REPLIED' }, akceInvite) === null);
  kontrola('bez akci nic', oprava.opravStage({ stage: 'NEW' }, []) === null);
  kontrola('nahled se nepocita', oprava.opravStage({ stage: 'NEW' },
    [{ kind: 'invite', dry_run: true }]) === null);
  kontrola('zprava zveda', oprava.opravStage({ stage: 'ACCEPTED' },
    [{ kind: 'message', dry_run: false }]) === 'MSG1');

  /* 8. Metar uvislych behu. */
  const ted = Date.now();
  const uklid = fronta.uklidRozhodni;
  kontrola('cerstvy bezi', uklid(1, ted - 60000, ted) === null);
  kontrola('stary zpet', uklid(1, ted - 20 * 60000, ted) === 'pending');
  kontrola('po tretim pad', uklid(3, ted - 20 * 60000, ted) === 'failed');
  kontrola('bez data zpet', uklid(0, 0, ted) === 'pending');

  /* 8. Denik pise radek s casem (do docasneho umisteni se netestuje
     zapis na disk: denik nesmi polozit beh, to staci vedet ze cteni). */
  kontrola('zaznam existuje', typeof require('./zaznam').zaloguj === 'function');
  kontrola('klient existuje', typeof require('./klient').Klient === 'function');
  kontrola('prohlizec existuje', typeof require('./prohlizec').Prohlizec === 'function');

  console.log('NASUCHO ' + (hotovo - spatne) + ' z ' + hotovo + ' kontrol proslo.');
  process.exit(spatne ? 1 : 0);
}

if (require.main === module) main();
