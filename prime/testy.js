#!/usr/bin/env node
/* Spouštěč skupin testů, které nevlastní žádný soubor `*-nasucho.js`.
   Vlna 18, dráha D7 (docs/41-vlna18.md, oddíl 3.5, P3).

   K ČEMU TO JE

   Manifest bran (`prime/brany.js`) zná bránu tehdy, když jí umí pojmenovat
   jeden soubor, který se spustí a vrátí nulu nebo nenulu. Testy, které
   přišla se sloučením větve `automatizace-final`, ale takový soubor nemají:
   `lihunt/*-test.cjs` a `pomocnik/*.test.js` jsou obyčejné skripty nebo
   `node:test` soubory, jednotlivě zelené, dohromady nespustitelné. Kdyby se
   nezaregistrovaly, zelený běh manifestu by je nikdy nespustil, a to včetně
   kódu, který za to ručí.

   Tenhle skript je ta chybějící pojmenovatelná jednotka. Sadu určuje
   vyhledávání souborů, ne seznam v kódu: nový test, který přijde do
   `lihunt/` nebo do `pomocnik/`, se do brány dostane sám. Kdyby se místo
   toho seznam opsal do tohoto souboru, vrátil by se přesně ta dráha, kvůli
   níž tu je: soubor, na který nikdo neukáže, zeleně projde a nikdo ho
   nečte.

   VÝSTUP

   Jeden řádek na soubor, jako v ostatních branách, a nakonec jedna věta,
   která je závěrem brány. Padlý soubor se jmenuje, protože brána má
   ukázat, který z třinácti lihunt testů přestal platit, ne že něco
   selhalo někde.

   POUŽITÍ

     node prime/testy.js lihunt      všechny lihunt/*-test.cjs
     node prime/testy.js pomocnik    všechny pomocnik/*.test.js

   Návratový kód: 0, když prošly všechny soubory, jinak počet spadlých
   souborů (nejméně 1). */

'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const KOREN = path.resolve(__dirname, '..');

/* Sada je vzorec v adresáři, ne seznam. Kdyby tu byl seznam, přidání
   testu by zase vyžadovalo zásah do manifestu, což je přesně to, co už
   jednou selhalo. */
const SADY = {
  lihunt: { adresar: 'lihunt', vzorec: /-test\.cjs$/, popis: 'Lihunt sada' },
  pomocnik: { adresar: 'pomocnik', vzorec: /\.test\.js$/, popis: 'Pomocnik sada' },
};

function souborySady(sada) {
  return fs.readdirSync(path.join(KOREN, sada.adresar))
    .filter((jmeno) => sada.vzorec.test(jmeno))
    .sort()
    .map((jmeno) => sada.adresar + '/' + jmeno);
}

/* Závěr jednoho souboru. Obycejny skript konci vetsou, ktera sama o sobe
   rika, co proveril. `node:test` konci tabulkou, jehoz posledni radek je
   "duration_ms", a ten o vysledku neni rika nic; tam se bere radek o
   proslych a spadlych testech. */
function posledniRadek(telo) {
  const radky = String(telo || '').split('\n').map((r) => r.trim()).filter((r) => r !== '');
  const souhrn = radky.filter((r) => /^\S+ (pass|fail) \d/.test(r));
  if (souhrn.length) return souhrn.join(', ');
  return radky.length ? radky[radky.length - 1] : '(bez výstupu)';
}

function main() {
  const nazev = process.argv[2];
  const sada = SADY[nazev];
  if (!sada) {
    console.error('testy: neznamy soubor sady ' + JSON.stringify(nazev || '') +
      '. Sady jsou: ' + Object.keys(SADY).join(', '));
    process.exit(64);
  }

  const soubory = souborySady(sada);
  if (!soubory.length) {
    console.error('testy: sada ' + nazev + ' je prazdna, v ' + sada.adresar +
      ' neni zadny soubor pro vzorec ' + sada.vzorec + '.');
    process.exit(1);
  }

  const padle = [];
  for (const soubor of soubory) {
    const hotovo = spawnSync(process.execPath, [soubor], {
      cwd: KOREN,
      encoding: 'utf8',
      env: process.env,
      shell: false,
      maxBuffer: 64 * 1024 * 1024,
    });
    const stdout = hotovo.stdout || '';
    const stderr = hotovo.stderr || '';
    /* Nespustitelný soubor není zelený. Bez vlastního kodu by se chyba
       spawnu proměnila v tichý průchod. */
    const kod = hotovo.error ? 1 : (hotovo.status === null ? 1 : hotovo.status);
    if (kod !== 0) {
      padle.push(soubor);
      console.log('  NE   ' + soubor + '  kód ' + kod);
      if (stderr) console.log('       ' + stderr.trim().split('\n').slice(-3).join(' | '));
    } else {
      console.log('  ano  ' + soubor + '  ' + posledniRadek(stdout));
    }
  }

  if (padle.length) {
    console.log(sada.popis + ': padlo ' + padle.length + ' z ' + soubory.length +
      ' souboru, proslo ' + (soubory.length - padle.length) + '. Padlo: ' + padle.join(', '));
    process.exit(padle.length);
  }
  console.log(sada.popis + ': ' + soubory.length + ' z ' + soubory.length + ' souboru proslo.');
}

main();
