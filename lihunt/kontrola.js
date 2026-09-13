/* Lov hledani, predletova kontrola rozpoctu.
 *
 * Secte mesicni spotrebu placenych zdroju v li_search_usage a porovna
 * ji se stropy z cile.json. Pres strop konci jednickou DRIVE, nez sber
 * utratí dalsi korunu: David neplati nic a meni jen klic.
 *
 * Pouziti:  HUNT_SUPABASE_URL=... HUNT_SUPABASE_KLIC=... node lihunt/kontrola.js
 *
 * Klic tu smi byt, protoze tenhle krok jen CTE soucty (dva SELECTy).
 * Zadny zapis, zamerne: kdo kontroluje rozpocet, nesmi mit duvod
 * sahnout jinam. V workflow bezi prvni a sber s auditem na nem visi.
 * Bez tajemstvi konci nulou: kontrolovat neni co a beh jine vetve
 * (nasucho) tim nepadne. */

'use strict';

const fs = require('fs');
const path = require('path');

async function soucet(url, key, zdroj, mesic) {
  const r = await fetch(url + '/rest/v1/li_search_usage?select=id' +
    '&source=eq.' + zdroj + '&month=eq.' + mesic + '&limit=1', {
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      Prefer: 'count=exact'
    }
  });
  if (r.status !== 200) throw new Error('soucet ' + zdroj + ' (' + r.status + ')');
  const rozsah = r.headers.get('content-range') || '';
  const n = parseInt(String(rozsah).split('/')[1], 10);
  if (isFinite(n)) return Math.max(0, n);
  const telo = await r.json().catch(function () { return []; });
  return Array.isArray(telo) ? telo.length : 0;
}

async function main() {
  const cile = JSON.parse(fs.readFileSync(path.join(__dirname, 'cile.json'), 'utf8'));
  const url = String(process.env.HUNT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.HUNT_SUPABASE_KLIC || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !key) {
    console.log('KONTROLA bez klice neni co secist, poustim dal.');
    process.exit(0);
  }
  const t = new Date();
  const mesic = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
  const stropy = [
    ['serper', Math.round(Number(cile.serperMesicne)) || 500],
    ['places', Math.round(Number(cile.placesMesicne)) || 200]
  ];
  let pres = false;
  for (const par of stropy) {
    let utraceno = 0;
    try {
      utraceno = await soucet(url, key, par[0], mesic);
    } catch (e) {
      console.log('KONTROLA soucet se nedal precist: bez cisla se neutraci, stop.');
      process.exit(1);
    }
    console.log('KONTROLA ' + par[0] + ': ' + utraceno + ' z ' + par[1] + ' za ' + mesic + '.');
    if (utraceno >= par[1]) {
      console.log('KONTROLA stop: ' + par[0] + ' vycerpan, beh konci driv, nez sber utratí korunu.');
      pres = true;
    }
  }
  process.exit(pres ? 1 : 0);
}

if (require.main === module) main().catch(function (e) {
  console.log('KONTROLA spadla: bez cisla se neutraci, stop: ' + String((e && e.message) || e));
  process.exit(1);
});
