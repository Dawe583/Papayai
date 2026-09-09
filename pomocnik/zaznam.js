/* Pomocnik, denik. Jedna veta na radek s casem, na stdout i do
 * souboru denik.log vedle skriptu. Log se toci: pres 1 MB se prejmenuje
 * na denik-stary.log a zacne znovu. Zadna rotace knihovnou, zadna
 * zavislost. */

'use strict';

const fs = require('fs');
const path = require('path');

const STROP = 1024 * 1024;

function zaloguj(veta) {
  const radek = new Date().toISOString() + ' ' + String(veta) + '\n';
  process.stdout.write(radek);
  try {
    const cil = path.join(__dirname, 'denik.log');
    try {
      const velikost = fs.statSync(cil).size;
      if (velikost > STROP) {
        fs.renameSync(cil, path.join(__dirname, 'denik-stary.log'));
      }
    } catch (e) { /* soubor jeste neni, nic se nedeje */ }
    fs.appendFileSync(cil, radek);
  } catch (e) { /* denik nesmi polozit beh */ }
}

module.exports = { zaloguj: zaloguj };
