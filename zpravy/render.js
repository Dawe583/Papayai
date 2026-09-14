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

/* Klicova slova pro validaci (stejna jako v zpravy/overit.js) */
const OTÁZKA = 'Mělo by to pro Vás využití?';
const POMLCKY = /[‌\u2010-\u2015\u2212]/u;
const RODOVE = /(viděl|viděla|videli|mohl|mohla|chtěl|chtěla|říkal|říkala|řekl|řekla|psal|psala|myslel|myslela)\b/u;
const ZARGON = /\bsloty\b/i;

/* ============================================================
 * Pomocne funkce (vse v jednom souboru, zadne zavislosti)
 * ============================================================ */

function text(s) {
  return String(s || '').replace(/\s+/g, ' ').trim()
    .replace(/&/g, '&').replace(/</g, '<')
    .replace(/>/g, '>').replace(/"/g, '"').replace(/'/g, "'");
}

function prazdny(s) {
  return s === undefined || s === null || String(s).trim() === '';
}

function osloveni(jmeno) {
  if (prazdny(jmeno)) return 'Dobrý den,';
  const j = text(jmeno).trim();
  if (!j) return 'Dobrý den,';
  const slova = j.split(/\s+/);
  const krestni = slova[slova.length - 1];
  return 'Dobrý den, ' + krestni + ',';
}

function prazdny(s) {
  return s === undefined || s === null || String(s).trim() === '';
}

function naplnSablonu(sablona, sloty) {
  let text = String(sablona);
  for (const [klic, hodnota] of Object.entries(sloty)) {
    const regex = new RegExp('\\[' + klic + '\\]', 'g');
    text = text.replace(regex, hodnota);
  }
  return text;
}

function terminy(dva = true) {
  const dnes = new Date();
  const vysl = [];
  for (let i = 1; i <= (dva ? 2 : 1); i++) {
    const d = new Date();
    d.setDate(dnes.getDate() + i);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    const mesice = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen',
      'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
    vysl.push(d.getDate() + '. ' + mesice[d.getMonth()]);
  }
  return dva ? vysl.join(' nebo ') : vysl[0];
}

function podpisMistniho(accountId, db) {
  if (!db) return '';
  const u = db.li_accounts && db.li_accounts.find(function (u) { return u.id === accountId; });
  return (u && u.data && u.data.podpis) || '';
}

function overText(text) {
  if (POMLCKY.test(text)) return 'nese pomlcku';
  if (RODOVE.test(text)) return 'neni rodove neutralni';
  if (ZARGON.test(text)) return 'nese systemovy zargon';
  return null;
}

function naplnSablonu(sablona, sloty) {
  let text = String(sablona);
  for (const [klic, hodnota] of Object.entries(sloty)) {
    const regex = new RegExp('\\[' + klic + '\\]', 'g');
    text = text.replace(regex, hodnota);
  }
  return text;
}

function terminy(dva = true) {
  const dnes = new Date();
  const vysl = [];
  for (let i = 1; i <= (dva ? 2 : 1); i++) {
    const d = new Date();
    d.setDate(dnes.getDate() + i);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    const mesice = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen',
      'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
    vysl.push(d.getDate() + '. ' + mesice[d.getMonth()]);
  }
  return dva ? vysl.join(' nebo ') : vysl[0];
}

function podpisMistniho(accountId, db) {
  if (!db) return '';
  const u = db.li_accounts && db.li_accounts.find(function (u) { return u.id === accountId; });
  return (u && u.data && u.data.podpis) || '';
}

function overText(text) {
  if (POMLCKY.test(text)) return 'nese pomlcku';
  if (RODOVE.test(text)) return 'neni rodove neutralni';
  if (ZARGON.test(text)) return 'nese systemovy zargon';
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
  const sablona = balicek[msgKlic] && balicek[msgKlic].sablona;
  if (!sablona) return { chyba: 'Chybi sablona pro ' + msgKlic };

  const sloty = {};

  /* OSLOVENI - vzdy, ze jmena v kontextu */
  sloty.OSLOVENI = kontext.osloveni || 'Dobrý den,';

  /* PODPIS - z uctu odesilatele */
  sloty.PODPIS = podpisMistniho(kontext.ucetId, db) || '';

  /* Specificke sloty podle zpravy */
  if (msgKlic === 'msg1') {
    /* Spolecne sloty pro MSG1 vsech balicku */
    sloty.FIRMA_POPIS = text(kontext.firmaPopis) || '';
    sloty.PAIN_VETA = text(kontext.painVeta) || '';
    sloty.PRIKLADY_AGEND = text(kontext.prikladyAgend) || '';
    sloty.FIRMA = text(kontext.firmaNazev) || '';
    sloty.POZOROVANI_SIT = text(kontext.pozorovaniSit) || '';
    sloty.SITUACE_ZAKAZNIKA = text(kontext.situaceZakaznika) || '';
    sloty.SOUSEDI_VYCET = text(kontext.sousediVycet) || '';
    sloty.FIRMA = text(kontext.firmaNazev) || '';
    sloty.NALEZ = text(kontext.nalez) || '';
  }

  /* Specificke pro konkretni balicky */
  if (kontext.balicekId === 'leadgen') {
    sloty.FIRMA = text(kontext.firmaNazev) || '';
    sloty.POZOROVANI_SIT = text(kontext.pozorovaniSit) || '';
    sloty.SITUACE_ZAKAZNIKA = text(kontext.situaceZakaznika) || '';
    sloty.SOUSEDI_VYCET = text(kontext.sousediVycet) || '';
    sloty.FIRMA_POPIS = text(kontext.firmaPopis) || '';
    sloty.PAIN_VETA = text(kontext.painVeta) || '';
    sloty.PRIKLADY_AGEND = text(kontext.prikladyAgend) || '';
    sloty.SOUSEDI_VYCET = text(kontext.sousediVycet) || '';
  }

  if (kontext.balicekId === 'weby') {
    sloty.NALEZ = text(kontext.nalez) || '';
  }

  if (kontext.balicekId === 'automatizace') {
    sloty.FIRMA_POPIS = text(kontext.firmaPopis) || '';
    sloty.PAIN_VETA = text(kontext.painVeta) || '';
    sloty.PRIKLADY_AGEND = text(kontext.prikladyAgend) || '';
  }

  /* TERMINY - vzdy dva pracovni dny */
  const term = terminy(true);
  const termArr = term.split(' nebo ');
  sloty.TERMIN1 = termArr[0] || '';
  sloty.TERMIN2 = termArr[1] || '';

  /* PODPIS - z uctu odesilatele */
  sloty.PODPIS = podpisMistniho(kontext.ucetId, db) || '';

  /* Naplneni sablony */
  let vystup = naplnSablonu(sablona, sloty);

  /* Kontrola, ze vsechny sloty byly nahrazeny */
  if (/\[[A-Z_]+\]/.test(vystup)) {
    const chybejici = vystup.match(/\[[A-Z_]+\]/g).join(', ');
    return { chyba: 'Chybejici sloty: ' + chybejici };
  }

  /* Validace proti pravidlum */
  const chyba = overText(vystup);
  if (chyba) return { chyba: chyba };

  /* Kontrola koncove otazky u msg1 */
  if (msgKlic === 'msg1' && vystup.indexOf('Mělo by to pro Vás využití?') < 0) {
    return { chyba: 'Chybi koncova otazka' };
  }

  return { text: vystup, sloty: sloty };
}

/* Hlavni export: prevede vsechny tri zpravy balicku */
function renderBalicek(balicekId, kontext, db) {
  const balicek = BALICKY[kontext.balicekId || 'automatizace'];
  if (!balicek) return { chyba: 'Neznamy balicek: ' + balicekId };

  const vysl = {};
  for (const msgKlic of ['msg1', 'msg2', 'msg3']) {
    const res = renderMsg(BALICKY[kontext.balicekId || 'automatizace'], msgKlic, kontext, db);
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