/* Lov hledani, přehled spotřeby placených zdrojů.
 *
 * Secte mesicni spotrebu placenych zdroju v li_search_usage a porovna
 * ji vypíše pro diagnostiku. Papayai spotřebu neomezuje; při vyčerpání
 * kreditu skončí provider chybou a další běh funguje po výměně klíče.
 *
 * Pouziti:  HUNT_SUPABASE_URL=... HUNT_SUPABASE_KLIC=... node lihunt/kontrola.js
 *
 * Klic tu smi byt, protoze tenhle krok jen CTE soucty (dva SELECTy).
 * Zadny zapis, zamerne: kdo kontroluje rozpocet, nesmi mit duvod
 * sahnout jinam. V workflow bezi prvni a sber s auditem na nem visi.
 * Bez tajemstvi konci nulou: kontrolovat neni co a beh jine vetve
 * (nasucho) tim nepadne. */

'use strict';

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
  const url = String(process.env.HUNT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.HUNT_SUPABASE_KLIC || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !key) {
    console.log('KONTROLA bez klice neni co secist, poustim dal.');
    process.exit(0);
  }
  const t = new Date();
  const mesic = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
  for (const par of [['serper'],['places']]) {
    let utraceno = 0;
    try {
      utraceno = await soucet(url, key, par[0], mesic);
    } catch (e) {
      console.log('KONTROLA soucet se nedal precist: bez cisla se neutraci, stop.');
      process.exit(1);
    }
    console.log('KONTROLA ' + par[0] + ': ' + utraceno + ' zaznamenanych pozadavku za ' + mesic + '.');
  }
  process.exit(0);
}

if (require.main === module) main().catch(function (e) {
  console.log('KONTROLA spadla: bez cisla se neutraci, stop: ' + String((e && e.message) || e));
  process.exit(1);
});
