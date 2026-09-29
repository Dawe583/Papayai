/* Lov hledani, prehled mesicnih rozpoctu placenych zdroju.
 *
 * Strop se dnes hlida v databazi, ne tady: zapis spotreby jde
 * skrz public.li_record_search_usage, ktery si cislo bere z
 * li_settings.linkedin_search_monthly a odmitne, az kdyz je
 * prekroceny (20260927020000). Kontrola ho tady jen cte, aby
 * beh vedel predem, kolik jeste zbiva, a aby se dalo rict, ktery
 * limit vlastne plati. Cislo stropu se v kodu nenachazi a
 * nesmi ho sem nikdo pridat: vlastnik ho meni v li_settings.
 *
 * POČÍTÁ KREDITY, NE ŘÁDKY. dřív se ptalo na `select=id` s
 * `Prefer: count=exact`, což vrátí počet řádků. Profilový scrape stojí
 * víc kreditů než jedna a šel se do počtu jako jedna, takže čísla byla
 * podhodnocená. Od migrace 20260927091000 je na tohle RPC
 * li_search_spent, která vrací součet sloupce credits.
 *
 * Pouziti:  HUNT_SUPABASE_URL=... HUNT_SUPABASE_KLIC=... node lihunt/kontrola.js
 *
 * Klic tu smi byt, protoze tenhle krok jen CTE soucty a dva
 * readonly RPC. Zadny zapis, zamerne: kdo kontroluje rozpocet,
 * nesmi mit duvod sahnout jinam. V workflow bezi prvni a sber s
 * auditem na nem visi. Bez tajemstvi konci nulou: kontrolovat
 * neni co a beh jine vetve (nasucho) tim nepadne. */

'use strict';
const {klic, hlavicky} = require('./klic');

/* Dve read-only funkce misto dvou selectu na tabulku: obe ctou
   stejny limit a stejne radky, takze cislo, ktere tady vypise,
   je cislo, ktere brana na konci dne pusti. */
async function cti(url, klic, jmeno, args) {
  const r = await fetch(url + '/rest/v1/rpc/' + jmeno, {
    method: 'POST',
    /* hlavicky() vi, jestli jde o JWT, ktery musi jet v obou
       hlavickach, nebo o novy sb_secret_, ktery jen v apikey. */
    headers: hlavicky(klic),
    body: JSON.stringify(args || {}),
    /* Timeout 25 s, stejna hodnota jako sber.js:343 a public-http.js:145.
       Proc tady: kontrola bezi v workflow prvni a ma odblokovat beh, ne
       ho nechat viset. Bez rizeni spadla by odpoved jen podle TCP, coz
       na Wi-Fi venku casto znamena az minutu; 25 s je stale mene nez
       minuta a vetsina behu bez site spadne v desetiletich. Vyprselo
       spadne do catch, ktery pise duvod a konci kodem 1, stejne jako
       u spatne odpovedi. */
    signal: AbortSignal.timeout(25000)
  });
  if (!r.ok) throw new Error(jmeno + ' (' + r.status + ')');
  return r.json();
}

async function main() {
  const url = String(process.env.HUNT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  /* Cteni klice je v lihunt/klic.js, sdilene se zapisem a sberem. */
  const k = klic(process.env);
  if (!/^https:\/\/[^/]+/i.test(url) || !k.klic) {
    console.log('KONTROLA bez klice neni co secist, poustim dal.');
    process.exit(0);
  }
  // Stejny mesic, ktery si posila Lov (lihunt/beh.js:195) a ktery
  // ma i databaze ve vychozi hodnote: mistni cas by na patek vecer
  // ukazal jiny mesic nez brana, ktera zapis odmítne.
  const mesic = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  // Bez uctu se ptá na cely mesic, ktery je vzdy horší odhad
  // nez uctovy, takze kontrola nikdy nepodcení.
  const ucet = String(process.env.HUNT_UCET || '').trim() || null;
  let strop, zbyva;
  try {
    strop = await cti(url, k, 'li_search_credit_limit', {});
    zbyva = await cti(url, k, 'li_remaining_search_budget', { account_key: ucet, usage_month: mesic });
  } catch (e) {
    console.log('KONTROLA rozpocte se nedal precist: bez cisla se neutraci, stop: ' + String((e && e.message) || e));
    process.exit(1);
  }
  strop = Number(strop); zbyva = Number(zbyva);
  if (!isFinite(strop) || !isFinite(zbyva)) {
    console.log('KONTROLA rozpocte se nedal precist: bez cisla se neutraci, stop.');
    process.exit(1);
  }
  console.log('KONTROLA ' + mesic + ': strop ' + strop + ' kreditu, zbyva ' + zbyva +
    ' (' + (strop - zbyva) + ' spotrebovano). Limit je li_settings.linkedin_search_monthly, ' +
    'neni v tomto kodu.');
  if (zbyva <= 0) {
    console.log('KONTROLA mesicni rozpoct je vycerpan, dalsi placeny dotaz by databaza odmitla, stop.');
    process.exit(1);
  }
  process.exit(0);
}

if (require.main === module) main().catch(function (e) {
  console.log('KONTROLA spadla: bez cisla se neutraci, stop: ' + String((e && e.message) || e));
  process.exit(1);
});
