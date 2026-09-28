/* Lov hledani, přehled spotřeby placených zdrojů.
 *
 * Secte mesicni spotrebu placenych zdroju v li_search_usage a porovna
 * ji vypíše pro diagnostiku. Papayai spotřebu neomezuje; při vyčerpání
 * kreditu skončí provider chybou a další běh funguje po výměně klíče.
 *
 * POČÍTÁ KREDITY, NE ŘÁDKY. dřív se ptalo na `select=id` s
 * `Prefer: count=exact`, což vrátí počet řádků. Profilový scrape stojí
 * víc kreditů než jedna a šel se do počtu jako jedna, takže čísla byla
 * podhodnocená. Od migrace 20260927091000 je na tohle RPC
 * li_search_spent, která vrací součet sloupce credits.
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
  const r = await fetch(url + '/rest/v1/rpc/li_search_spent', {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ p_source: zdroj, p_month: mesic })
  });
  if (r.status !== 200) throw new Error('soucet ' + zdroj + ' (' + r.status + ')');
  const n = Number(await r.json());
  if (!isFinite(n)) throw new Error('soucet ' + zdroj + ' neni cislo');
  return Math.max(0, n);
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
    console.log('KONTROLA ' + par[0] + ': ' + utraceno + ' kreditu za ' + mesic + '.');
  }
  process.exit(0);
}

if (require.main === module) main().catch(function (e) {
  console.log('KONTROLA spadla: bez cisla se neutraci, stop: ' + String((e && e.message) || e));
  process.exit(1);
});
