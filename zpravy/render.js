/* Zpravy, renderer slotu pro schvalene balicky.
 *
 * Slozi texty z sablon a dat leadu/firmy/uctu. Overi vystup
 * stejnym validatorem jako schvalene balicky (zpravy/overit.js).
 * Kdyz cokoli neprojde, text nevznikne a uloha se nezaradi.
 *
 * Vstup: balicek (id, msg1/2/3 sablona), kontext (lead, firma, ucet, audit)
 * Vystup: {msg1, msg2, msg3} s naplnenymi sloty, nebo {chyba: '...'} pri chybe.
 *
 * Vsechny sloty jsou povinne. Chybejici -> text nevznikne.
 * Validace proti zpravy/overit.js musi projet. */

'use strict';

const fs = require('fs');
const path = require('path');

/* Pravidla shodna se zpravy/overit.js: pomlcky jako escapy U+2010 az
   U+2015 a U+2212 (literal zakazaneho znaku ve zdroji by byla presne
   ta chyba, kterou tohle hlida), rodove tvary mimo vykani, zadny
   systemovy zargon. */
const OTAZKA = 'Mělo by to pro Vás využití?';
const POMLCKY = new RegExp('[\\u2010-\\u2015\\u2212]', 'u');
const RODOVE = /(viděl|viděla|videli|mohl|mohla|chtěl|chtěla|říkal|říkala|řekl|řekla|psal|psala|myslel|myslela)\b/u;
const ZARGON = /\bsloty\b/i;

/* ============================================================
 * Pomocne funkce (vse v jednom souboru, zadne zavislosti)
 * ============================================================ */

function text(s) {
  return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
}

function prazdny(s) {
  return s === undefined || s === null || String(s).trim() === '';
}

/* Osloveni BEZ koncove carky: tu nese sablona za slotem
   ([OSLOVENI],). S carkou by vychazely dve za sebou, viz schvaleny
   priklad "Dobrý den, paní Procházková," v balicku. */
function osloveni(jmeno) {
  if (prazdny(jmeno)) return 'Dobrý den';
  const slova = text(jmeno).split(/\s+/).filter(Boolean);
  if (!slova.length) return 'Dobrý den';
  return 'Dobrý den, ' + slova[slova.length - 1];
}

function naplnSablonu(sablona, sloty) {
  let vystup = String(sablona);
  for (const klic of Object.keys(sloty)) {
    const regex = new RegExp('\\[' + klic + '\\]', 'g');
    vystup = vystup.replace(regex, String(sloty[klic]));
  }
  return vystup;
}

function terminy(dva) {
  const dnes = new Date();
  const vysl = [];
  const pocet = dva === false ? 1 : 2;
  for (let i = 1; i <= pocet; i++) {
    const d = new Date(dnes.getTime());
    d.setDate(dnes.getDate() + i);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    const mesice = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen',
      'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
    vysl.push(d.getDate() + '. ' + mesice[d.getMonth()]);
  }
  return pocet === 2 ? vysl.join(' nebo ') : vysl[0];
}

function podpisMistniho(accountId, db) {
  if (!db || !accountId) return '';
  const ucty = db.li_accounts;
  if (!Array.isArray(ucty)) return '';
  for (const u of ucty) {
    if (u && u.id === accountId && u.data && u.data.podpis) {
      return String(u.data.podpis);
    }
  }
  return '';
}

function overText(vystup) {
  if (POMLCKY.test(vystup)) return 'nese pomlcku';
  if (RODOVE.test(vystup)) return 'neni rodove neutralni';
  if (ZARGON.test(vystup)) return 'nese systemovy zargon';
  return null;
}

/* ============================================================
 * Nacitani balicku
 * ============================================================ */

const BALICKY = {};
['automatizace', 'leadgen', 'agenti', 'weby'].forEach(function (id) {
  try {
    const cesta = path.join(__dirname, id + '.json');
    BALICKY[id] = JSON.parse(fs.readFileSync(cesta, 'utf8'));
  } catch (e) {
    console.log('CHYBA nacteni balicku ' + id + ': ' + e.message);
  }
});

/* ============================================================
 * Hlavni renderer
 * ============================================================ */

function renderMsg(balicek, msgKlic, kontext, db) {
  const sablona = balicek && balicek[msgKlic] && balicek[msgKlic].sablona;
  if (!sablona) return { chyba: 'Chybi sablona pro ' + msgKlic };
  kontext = kontext || {};

  const sloty = {};
  sloty.OSLOVENI = kontext.osloveni || 'Dobrý den';
  sloty.PODPIS = podpisMistniho(kontext.ucetId, db) || '';

  if (msgKlic === 'msg1' || kontext.balicekId === 'leadgen' ||
      kontext.balicekId === 'automatizace') {
    sloty.FIRMA_POPIS = text(kontext.firmaPopis);
    sloty.PAIN_VETA = text(kontext.painVeta);
    sloty.PRIKLADY_AGEND = text(kontext.prikladyAgend);
    sloty.FIRMA = text(kontext.firmaNazev);
    sloty.POZOROVANI_SIT = text(kontext.pozorovaniSit);
    sloty.SITUACE_ZAKAZNIKA = text(kontext.situaceZakaznika);
    sloty.SOUSEDI_VYCET = text(kontext.sousediVycet);
    sloty.NALEZ = text(kontext.nalez);
  }

  const term = terminy(true).split(' nebo ');
  sloty.TERMIN1 = term[0] || '';
  sloty.TERMIN2 = term[1] || '';

  const vystup = naplnSablonu(sablona, sloty);

  if (/\[[A-Z_]+\]/.test(vystup)) {
    const chybejici = vystup.match(/\[[A-Z_]+\]/g).join(', ');
    return { chyba: 'Chybejici sloty: ' + chybejici };
  }

  const chyba = overText(vystup);
  if (chyba) return { chyba: chyba };

  if (msgKlic === 'msg1' && vystup.indexOf(OTAZKA) < 0) {
    return { chyba: 'Chybi koncova otazka' };
  }

  return { text: vystup, sloty: sloty };
}

/* Hlavni export: prevede vsechny tri zpravy balicku. */
function renderBalicek(balicekId, kontext, db) {
  const id = (kontext && kontext.balicekId) || balicekId || 'automatizace';
  const balicek = BALICKY[id];
  if (!balicek) return { chyba: 'Neznamy balicek: ' + id };

  const vysl = {};
  for (const msgKlic of ['msg1', 'msg2', 'msg3']) {
    const res = renderMsg(balicek, msgKlic, kontext, db);
    if (res.chyba) return { chyba: msgKlic + ': ' + res.chyba };
    vysl[msgKlic] = res.text;
  }
  return vysl;
}

module.exports = {
  renderBalicek: renderBalicek,
  renderMsg: renderMsg,
  terminy: terminy,
  osloveni: osloveni,
  podpisMistniho: podpisMistniho,
  overText: overText
};
