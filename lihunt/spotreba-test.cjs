'use strict';
/* Spotreba se nesmi zapsat dvakrat a nesmi se ztratit.
 *
 * Dve veci, ktere se daly rozest:
 *
 * 1. REZERVACE AZ PO DOTAZU. Produkce pocitaji kazdy placeny dotaz
 *    jeste pred tim, nez vyjde, pres onUsage (lihunt/beh.js). Z
 *    prikazove radky se to dlouho nedelo, takze sber penize utratil a
 *    ucetnictvi dopisal az zapis.js, ktery az bezi. Mesicni strop to
 *    nemohl zastavit, jen to mohl zapsat.
 *
 * 2. DVOJNAHODNOST. Kdyz se po oprave zapise znovu cely soucet,
 *    misto aby se odectlo to, co sber uz rezervoval, zapise se
 *    kazdy dotaz dvakrat a strop vypada vetsi, nez byl.
 *
 * Test nema sit ani databazi: pocita to, co obe veci vraci.
 */
const assert = require('node:assert/strict');
const { obalOdvedeneho } = require('./sber');
const { rozdilZapisu } = require('./zapis');

// --- sber: odvedene se pocita, puvodni options se nemeni -----------

const puvodni = { cile: [{ service_id: 'x' }], onUsage: async () => 250 };
const { options: zabalene, odvedeno } = obalOdvedeneho(puvodni);
assert.notEqual(zabalene, puvodni, 'main dostane kopii, ne puvodni objekt volajeleho');
assert.equal(puvodni.onUsage.length, 0, 'shorni puvodni onUsage se nemeni');

(async () => {
  assert.equal(await zabalene.onUsage('serper'), 250, 'návratová hodnota se propustí dál');
  await zabalene.onUsage('serper');
  await zabalene.onUsage('serper', 10);
  await zabalene.onUsage('places');
  await zabalene.onUsage('places', 4);
  assert.deepEqual(odvedeno, { serper: 12, places: 5 },
    'každý placený dotaz se odvede, výchozí je jeden kredit');
  const pred = odvedeno.serper + odvedeno.places;
  await puvodni.onUsage('serper');
  assert.equal(odvedeno.serper + odvedeno.places, pred,
    'původní onUsage se nepočítá, počítá se jen obalená');
  // Behej bez onUsage nesmi nic vymyslet. Suchy beh z prikazove radky
  // bez klicu musi zustat suchy, ne musi spadnout.
  const suchy = obalOdvedeneho({ cile: [] });
  assert.deepEqual(suchy.odvedeno, { serper: 0, places: 0 },
    'bez onUsage se nic neodvede a zapis.js dopise cely soucet');
  assert.equal(suchy.options.onUsage, undefined, 'suchy beh si žádnou rezervaci nevymyslí');
  const prazdny = obalOdvedeneho();
  assert.deepEqual(prazdny.odvedeno, { serper: 0, places: 0 },
    'volani bez argumentu nesmi byt výjimka');

  // --- zapis: zapisuje rozdil, nikoli soucet ------------------------

  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 12, places: 5, odvedeno: { serper: 12, places: 5 } }),
    { serper: 0, places: 0 },
    'sber si vše rezervoval před dotazem, zapis nedopíše nic');
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 12, places: 5, odvedeno: { serper: 0, places: 0 } }),
    { serper: 12, places: 5 },
    'suchý beh bez klíčů zapíše celý soucet, spotřeba se neztratí');
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 12, places: 5 }),
    { serper: 12, places: 5 },
    'starý spotreba.json bez pole odvedeno zapíše vše, ne nic');
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 30, places: 7, odvedeno: { serper: 10, places: 7 } }),
    { serper: 20, places: 0 },
    'odčítá se každý zdroj zvlášť, ne součet dohromady');

  // --- meze, ktere by jinak rozdelily penize ------------------------
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 5, places: 5, odvedeno: { serper: 9, places: 9 } }),
    { serper: 0, places: 0 },
    'více odvedeno než spotřebováno nesmí dát záporný počet kreditů');
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: 99999, places: -4 }),
    { serper: 2000, places: 0 },
    'součet se stropuje na 2000 (rádek nese nejvýš 100) a záporná hodnota na nulu');
  assert.deepEqual(
    rozdilZapisu({ mesic: '2026-09', serper: '12', places: null }),
    { serper: 12, places: 0 },
    'řetězec a nečíslo nesmí shodit celý zápis chybou');

  // Součet zapsaného v zapisu musí být součet zbytků, jinak by se
  // pamatovalo jen to, co se vešlo do první iterace.
  const s = rozdilZapisu({ mesic: '2026-09', serper: 250, places: 1, odvedeno: { serper: 0, places: 0 } });
  assert.equal(s.serper + s.places, 251, 'zbytek je součet, ne jen první zdroj');

  console.log('Spotreba: rezervace pred dotazem, odecteni bez dvojiho zapisu, meze beze ztraty.');
})();
