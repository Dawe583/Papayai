/* Lovec, společné kousky.

   Cesty, čtení a zápis JSONu, datum a spánek. Nic chytrého, jen jedno místo,
   odkud si to berou všechny čtyři kroky, aby se cesty k souborům nerozešly.

   Celý Lovec je bez jediné závislosti, schválně. Proces, který čte cizí
   stránky, má mít co nejmenší plochu k napadení, a každá knihovna navíc je
   cizí kód v tom nejcitlivějším místě řetězu. Node 22 umí fetch sám,
   ověřování schématu je pár desítek řádků, tak ať to tak zůstane. */

'use strict';

const fs = require('fs');
const path = require('path');

const KOREN = path.resolve(__dirname, '..');
const DATA = path.join(__dirname, 'data');
const VZOREK = path.join(__dirname, 'vzorek');

/* Mezikroky. Do repozitáře nepatří (viz lovec/.gitignore), jsou to jen
   předávky mezi třemi procesy, které si nesmí nic jiného předat. */
const SOUBORY = {
  surove: path.join(DATA, 'surove.json'),
  navrh: path.join(DATA, 'navrh.json'),
  cil: path.join(KOREN, 'nalezy.json'),
};

function nacti(soubor) {
  return JSON.parse(fs.readFileSync(soubor, 'utf8'));
}

/** Zapisuje s koncovým řádkem a odsazením, aby se soubor dal přečíst očima
    a aby diff v repozitáři ukazoval změněný nález, ne celý jeden řádek. */
function uloz(soubor, data) {
  fs.mkdirSync(path.dirname(soubor), { recursive: true });
  fs.writeFileSync(soubor, JSON.stringify(data, null, 2) + '\n');
}

/** Datum jako YYYY-MM-DD, stejně jako den() v preview/data.js. Ukládá se
    takhle, ne jako čas v milisekundách, aby soubor šel přečíst očima. */
function den(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

/** Z ISO data z API udělá den. Vrací null, když to den není, protože
    cizí pole s datem může být prázdné, jinak pojmenované nebo nesmysl. */
function denZApi(hodnota) {
  if (typeof hodnota !== 'string') return null;
  const m = hodnota.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function posun(datum, dnu) {
  return new Date(datum.getTime() + dnu * 86400000);
}

function spi(ms) {
  return new Promise((hotovo) => setTimeout(hotovo, ms));
}

/** Jediné místo, kde skript umírá. Hlásí česky a nenulovým kódem, protože
    podle toho pozná GitHub Actions, že se nemá pokračovat na zápis. */
function konec(zprava) {
  console.error('Lovec: ' + zprava);
  process.exit(1);
}

module.exports = {
  KOREN, DATA, VZOREK, SOUBORY,
  nacti, uloz, den, denZApi, posun, spi, konec,
};
