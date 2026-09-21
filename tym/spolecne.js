/* Tým, společné kousky.

   Cesty, čtení a zápis JSONu, datum a spánek. Nic chytrého, jen jedno
   místo, odkud si to berou oba kroky řetězu, aby se cesty k souborům
   nerozešly. Opsáno od hunter/spolecne.js, a schválně opsáno, ne sdíleno:
   Hunter a Tým jsou dva nezávislé řetězy a jeden nemá padat na tom, co
   si druhý přepíše.

   Bez jediné závislosti, stejně jako Hunter. Proces, který čte cizí data,
   má mít co nejmenší plochu k napadení, a každá knihovna navíc je cizí
   kód v tom nejcitlivějším místě řetězu. Node 22 umí fetch sám a ověření
   schématu je pár desítek řádků, tak ať to tak zůstane. */

'use strict';

const fs = require('fs');
const path = require('path');

const KOREN = path.resolve(__dirname, '..');
const DATA = path.join(__dirname, 'data');
const VZOREK = path.join(__dirname, 'vzorek');

/* Mezikrok a cíl. Návrh do repozitáře nepatří (viz tym/.gitignore), je to
   jen předávka mezi dvěma pracemi, které si nesmí předat nic jiného.
   Repa je naopak konfigurace, ta v repozitáři být má: je to seznam
   repozitářů, ze kterých se sbírá, a patří k němu historie změn. */
const SOUBORY = {
  navrh: path.join(DATA, 'navrh.json'),
  cil: path.join(KOREN, 'tym.json'),
  repa: path.join(__dirname, 'repa.txt'),
};

function nacti(soubor) {
  return JSON.parse(fs.readFileSync(soubor, 'utf8'));
}

/** Zapisuje s koncovým řádkem a odsazením, aby soubor šel přečíst očima
    a aby diff v repozitáři ukazoval změněný řádek, ne celý soubor. */
function uloz(soubor, data) {
  fs.mkdirSync(path.dirname(soubor), { recursive: true });
  fs.writeFileSync(soubor, JSON.stringify(data, null, 2) + '\n');
}

/** Datum jako YYYY-MM-DD, stejně jako den() v preview/data.js. Ukládá se
    takhle, ne jako čas v milisekundách, aby soubor šel přečíst očima
    a aby se dny daly porovnávat jako řetězce, bez posunu o pásmo. */
function den(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

/** Z času z API udělá den. Vrací null, když to den není: cizí pole s datem
    může být prázdné, jinak pojmenované nebo nesmysl. */
function denZApi(hodnota) {
  if (typeof hodnota !== 'string') return null;
  const m = hodnota.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function posun(datum, dnu) {
  return new Date(datum.getTime() + dnu * 86400000);
}

/** Den z času v milisekundách, počítaný v UTC. Je to schválně jiná funkce
    než den(): ta bere místní části data a hodí se na dnešek, kdežto tahle
    se používá tam, kde se s dny počítá (týdny, posuny), a tam by se místní
    půlnoc při přechodu na letní čas jednou za rok posunula o den. */
function denZUtc(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Kolik dní je mezi dvěma dny zapsanými jako YYYY-MM-DD. Počítá se přes
    Date.UTC schválně: půlnoc v místním pásmu se v den přechodu na letní
    čas posune o hodinu a stáří pull requestu by pak jednou za rok skočilo
    o den. Záporný rozdíl padá na nulu, protože stáří dozadu neexistuje. */
function rozdilDnu(odDne, doDne) {
  const a = zDne(odDne);
  const b = zDne(doDne);
  if (!a || !b) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

function zDne(s) {
  if (typeof s !== 'string') return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function spi(ms) {
  return new Promise((hotovo) => setTimeout(hotovo, ms));
}

/** Jediné místo, kde skript umírá. Hlásí česky a nenulovým kódem, protože
    podle toho pozná GitHub Actions, že se nemá pokračovat na zápis. */
function konec(zprava) {
  console.error('Tým: ' + zprava);
  process.exit(1);
}

module.exports = {
  KOREN, DATA, VZOREK, SOUBORY,
  nacti, uloz, den, denZApi, denZUtc, posun, rozdilDnu, zDne, spi, konec,
};
