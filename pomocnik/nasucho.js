/* Pomocnik, zkouska nasucho.
 *
 * Projede logiku bez site a bez prohlizece: rytmus, pracovni dobu,
 * pravidla fronty, vyber uctu zarizeni, zivou pojistku, vyber
 * follow-upu, pocitani cistych schvaleni, opravu stavu a denik.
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
  kontrola('zprava vecer', rozpocet.smiSe(ucet, { ted: casPrague(3, 22), pauzaDo: 0, rozpocet: 5, kind: 'message' }) === '');
  kontrola('zprava o vikendu', rozpocet.smiSe(ucet, { ted: casPrague(0, 22), pauzaDo: 0, rozpocet: 5, kind: 'message' }) === '');
  kontrola('pozvanka o vikendu', rozpocet.smiSe(ucet, { ted: casPrague(0, 22), pauzaDo: 0, rozpocet: 5, kind: 'invite' }) === '');

  /* 4. Pravidla fronty. */
  const rucni = { kind: 'invite', requested_by: 'max' };
  kontrola('rucni respektuje stop', fronta.smiUloha(rucni, { stop: true }, 0) === false);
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
  for (let i = 0; i < 19; i++) lide.push({ account: 'max', opener_status: 'approved' });
  lide.push({ account: 'max', opener_status: 'draft' });
  lide.push({ account: 'cizi', opener_status: 'approved' });
  kontrola('cistych 19', fronta.cistychSchvaleni(lide, 'max') === 19);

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
  kontrola('stary bez opakovani', uklid(1, ted - 20 * 60000, ted) === 'failed');
  kontrola('po tretim pad', uklid(3, ted - 20 * 60000, ted) === 'failed');
  kontrola('bez data bez opakovani', uklid(0, 0, ted) === 'failed');

  /* 8. Denik pise radek s casem (do docasneho umisteni se netestuje
     zapis na disk: denik nesmi polozit beh, to staci vedet ze cteni). */
  kontrola('zaznam existuje', typeof require('./zaznam').zaloguj === 'function');
  kontrola('klient existuje', typeof require('./klient').Klient === 'function');
  kontrola('prohlizec existuje', typeof require('./prohlizec').Prohlizec === 'function');
  kontrola('prihlas existuje', typeof require('./prihlas').main === 'function');

  /* 9. Jedno zarizeni, jeden ucet. Stroj bere jen svuj radek
     z li_accounts, cizi frontu nevezme nikdy. */
  const vyberUcty = require('./smycka').vyberUcty;
  const seznamUctu = [
    { id: 'max', active: true },
    { id: 'oliver', active: true },
    { id: 'kolega', active: false }
  ];
  kontrola('bere jen svuj', vyberUcty(seznamUctu, 'max').length === 1 &&
    vyberUcty(seznamUctu, 'max')[0].id === 'max');
  kontrola('vypnuty nic', vyberUcty(seznamUctu, 'kolega').length === 0);
  kontrola('cizi nic', vyberUcty(seznamUctu, 'nikdo').length === 0);

  /* 10. Ziva pojistka: klikaci metody jsou kostry, --live se proto
     vubec nespousti. Kdo ji prepne bez overeni, prebira ucet. */
  kontrola('live adapter dostupny', require('./prohlizec').Prohlizec.liveHotovo() === true);

  /* 11. Vyber follow-upu bez site. Odpovezene a zavrene se necha byt,
     bez odeslane zpravy neni na co navazovat. */
  const vyberFollowup = require('../zpravy/followup').vyberFollowup;
  const tedFu = Date.now();
  const denMs = 24 * 60 * 60 * 1000;
  const lideFu = [
    // Lead 'a' musi byt MSG1: po odeslane zprave nastavuje li_finish_job
    // stage na MSG1 az MSG3, takze ACCEPTED s vyplnou last_msg_at je
    // stav, ktery v databazi neni. Drive tady FAZE_MSG2 obsahovala
    // ACCEPTED i INVITED, ale dotaz v planuj() vraci jen MSG1 a MSG2.
    { id: 'a', account: 'max', stage: 'MSG1', opener_status: 'sent',
      last_msg_at: new Date(tedFu - 5 * denMs).toISOString() },
    { id: 'b', account: 'max', stage: 'REPLIED', opener_status: 'sent',
      last_msg_at: new Date(tedFu - 9 * denMs).toISOString() },
    { id: 'c', account: 'max', stage: 'MSG1', opener_status: 'sent',
      last_msg_at: new Date(tedFu - 8 * denMs).toISOString() },
    { id: 'd', account: 'max', stage: 'NEW', opener_status: 'draft', last_msg_at: '' }
  ];
  const odeslanoFu = { a: 1, b: 2, c: 2 };
  const vybrano = vyberFollowup(lideFu, odeslanoFu, tedFu);
  const faze = {};
  vybrano.forEach(function (v) { faze[v.lead.id] = v.faze; });
  kontrola('msg2 po 4 dnech', faze.a === 'msg2');
  kontrola('odpoved se necha', !faze.b);
  kontrola('msg3 po 7 dnech', faze.c === 'msg3');
  kontrola('bez zpravy nic', !faze.d);
  // ACCEPTED s jiz odeslanou zpravou nesmi vyradit nic, i kdyby stale
  // v tabulce zustal. MSG2 ma pomer zprava: 1, MSG3 pomer zprava: 2.
  kontrola('ACCEPTED bez msg2', !vyberFollowup(
    [{ id: 'e', account: 'max', stage: 'ACCEPTED', opener_status: 'sent',
       last_msg_at: new Date(tedFu - 5 * denMs).toISOString() }],
    { e: 1 }, tedFu).length);

  /* 12. Renderer offline se strukturnimi daty: zadna jmena, zadne
     firmy, jen slova pojmenovavajici pole. */
  const render = require('../zpravy/render');
  const res = render.renderBalicek('automatizace', {
    balicekId: 'automatizace',
    osloveni: 'Dobrý den,',
    ucetId: 'ucet',
    firmaPopis: 'popis firmy',
    painVeta: 'popis prace',
    prikladyAgend: 'priklad agendy',
    firmaNazev: 'Firma',
    pozorovaniSit: 'pozorovani',
    situaceZakaznika: 'situace',
    sousediVycet: 'sousedi',
    nalez: 'nalez'
  }, { li_accounts: [{ id: 'ucet', data: { podpis: 'Podpis' } }] });
  kontrola('renderer slozi msg2', !res.chyba && res.msg2.indexOf('Dobrý den,') === 0);
  kontrola('renderer slozi msg3', !res.chyba && res.msg3.indexOf('Podpis') > 0);

  /* 13. Ud rzba cte jen leady, kteri maji otevrenou otazku, a nikdy
     davku bez prodlevy. Predtim brala 50 leadu kazdych 15 minut, tedy
     1600 nacteni na ucet denne. */
  const { udrzbaDotaz } = require('./smycka');
  const tedUd = Date.parse('2026-09-27T12:00:00.000Z');
  const dotazUd = udrzbaDotaz('max', tedUd, 20, 0);
  kontrola('udrzba ma limit 20', dotazUd.indexOf('&limit=20') > 0);
  kontrola('udrzba neni cela fronta', dotazUd.indexOf('limit=50') < 0);
  kontrola('udrzba cte tri stavy', /stage\.eq\.INVITED/.test(dotazUd) &&
    /stage\.eq\.ACCEPTED/.test(dotazUd) && /stage\.in\.\(MSG1,MSG2,MSG3\)/.test(dotazUd));
  // INVITAN ceka 21 dni, konverzace 3 dny. Oba okraje jsou absolutni
  // casy, ne relativni, aby se dotaz nesmenil za behu.
  kontrola('udrzba striezne 21 dni', dotazUd.indexOf('2026-09-06T12:00:00Z') > 0);
  kontrola('udrzba striezne 3 dny', dotazUd.indexOf('2026-09-24T12:00:00Z') > 0);
  kontrola('udrzba nema desetinnou cast', !/\.000Z/.test(dotazUd));
  kontrola('udrzba ma offset', dotazUd.indexOf('&offset=0') > 0);
  kontrola('udrzba filtruje smazane', dotazUd.indexOf('&smazano=eq.false') > 0);
  kontrola('udrzba razeni nejstarsi first',
    dotazUd.indexOf('last_msg_at.asc.nullsfirst') > 0);
  const { prodlevaCteni, CTENI_MIN, CTENI_MAX } = require('./rozpocet');
  let vsechnyProdlevy = true;
  for (let i = 0; i < 200; i++) {
    const p = prodlevaCteni();
    if (p < CTENI_MIN || p > CTENI_MAX) vsechnyProdlevy = false;
  }
  kontrola('prodleva cteni v mezich', vsechnyProdlevy);
  kontrola('prodleva cteni neni nulova', prodlevaCteni() > 0);

  /* 14. Opener bez klice: deterministicky navrh, ktery projde
     stejnym validatorem jako schvalene balicky. */
  const opener = require('../zpravy/opener');
  kontrola('opener existuje', typeof opener.generujOpener === 'function');
  return opener.generujOpener({ lead: {}, firma: {} }, '').then(function (vysledek) {
    kontrola('opener bez klice projde', !!(vysledek && vysledek.opener &&
      opener.overOtevreny(vysledek.opener) === null));
    console.log('NASUCHO ' + (hotovo - spatne) + ' z ' + hotovo + ' kontrol proslo.');
    process.exit(spatne ? 1 : 0);
  }, function () {
    kontrola('opener bez klice projde', false);
    console.log('NASUCHO ' + (hotovo - spatne) + ' z ' + hotovo + ' kontrol proslo.');
    process.exit(1);
  });
}

if (require.main === module) main();
