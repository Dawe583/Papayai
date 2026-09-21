/* Klient k Naïve, společný pro zdroje, které z něj čtou.

   Naïve je platforma, která agentovi půjčuje governovaná primitiva. Lovec
   z ní bere jedinou věc: primitivum business, tedy recenze a místní výpisy
   z Map, Trustpilotu a TripAdvisoru. Zbytek katalogu (identita, karty,
   Postgres, schránka) se tu nepoužívá schválně, viz docs/14-naive.md.

   PROČ SE CESTY NEHÁDAJÍ. Manifest platformy jmenuje primitiva, ale
   konkrétní cesty ani tvary odpovědí neuvádí. Vymyslet si /v1/business/
   /reviews a doufat je nejhorší možná varianta: kód by vypadal hotově a
   selhal by až za měsíc na ostrém běhu. Specifikace ale za klíčem leží
   (/v1/openapi.json vrací 401, ne 404), takže se cesta VYHLEDÁ ve
   specifikaci a když se nenajde, skript to řekne nahlas a skončí.
   Lépe zastavit s větou "nenašel jsem cestu, tady jsou kandidáti"
   než tiše volat něco jiného.

   KLÍČ. Bere se z NAIVE_API_KEY, tvar nv_sk_. Když chybí, není to chyba:
   zdroj se přeskočí, stejně jako když nemá klíč hledání. Klíč se nikdy
   nedostane do argv, do logu ani do artefaktu.

   Použití:
     const N = require('./naive');
     if (!N.maKlic()) return null;
     const cesta = await N.najdiCestu(/business.*review|review.*business/i);
     const data = await N.zavolej(cesta, { ... }); */

'use strict';

const ZAKLAD = process.env.NAIVE_ZAKLAD || 'https://api.usenaive.ai';

/* Kolik čekat na jednu odpověď. Recenze se tahají po dávkách a platforma
   je sama sbírá z Map, takže minuta je málo a pět minut je moc: to už
   týdenní běh spíš zabít a zkusit příště. */
const CEKANI_MS = 120000;

/* Nejvýš tolik dotazů na jeden běh Lovce. Není to jen kvůli penězům.
   Zdroj bez stropu umí při chybě v cyklu spálit kredity za noc a tady
   se platí z předplacené peněženky, takže by pak stálo všechno ostatní. */
const STROP_DOTAZU = 40;

let dotazu = 0;
let specifikace = null;

function maKlic() {
  const k = process.env.NAIVE_API_KEY;
  return typeof k === 'string' && k.length > 8;
}

function hlavicky() {
  return {
    authorization: 'Bearer ' + process.env.NAIVE_API_KEY,
    'content-type': 'application/json',
    accept: 'application/json',
  };
}

/** Jeden dotaz na platformu. Vrací rozparsované tělo, nebo vyhodí chybu
    s takovým popisem, aby se z něj dalo poznat, co dělat dál. */
async function dotaz(cesta, volby) {
  if (dotazu >= STROP_DOTAZU) {
    throw new Error('Naïve: strop ' + STROP_DOTAZU + ' dotazů na běh vyčerpán');
  }
  dotazu += 1;

  const o = volby || {};
  const odpoved = await fetch(ZAKLAD + cesta, {
    method: o.telo ? 'POST' : 'GET',
    headers: hlavicky(),
    body: o.telo ? JSON.stringify(o.telo) : undefined,
    signal: AbortSignal.timeout(o.cekaniMs || CEKANI_MS),
  });

  const text = await odpoved.text();

  if (odpoved.status === 401) {
    throw new Error('Naïve: klíč neplatí (401). Server odpověděl, takže to ' +
      'není výpadek sítě. Zkontroluj NAIVE_API_KEY, má začínat nv_sk_.');
  }

  /* Zaparkovaná akce. Platforma tímhle říká, že o věci rozhoduje člověk,
     a manifest zakazuje zkoušet znovu i hledat jinou cestu k témuž. Lovec
     běží bez dozoru, takže se tu nemá na co čekat: skončí a řekne kde. */
  if (odpoved.status === 202 || /pending_approval/.test(text)) {
    throw new Error('Naïve: akce čeká na schválení člověkem (' + cesta + '). ' +
      'Běh bez dozoru na to čekat nemůže. Buď to primitivum odemkni ' +
      'v governance, nebo ho z týdenního běhu vynech.');
  }

  if (!odpoved.ok) {
    throw new Error('Naïve: ' + cesta + ' vrátilo ' + odpoved.status + ': ' +
      text.slice(0, 300));
  }

  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('Naïve: ' + cesta + ' nevrátilo JSON, začíná to na ' +
      JSON.stringify(text.slice(0, 120)));
  }
}

/** Přečte a zapamatuje specifikaci rozhraní. Bez ní se nic nevolá. */
async function nactiSpecifikaci() {
  if (specifikace) return specifikace;
  specifikace = await dotaz('/v1/openapi.json', { cekaniMs: 60000 });
  return specifikace;
}

/** Najde ve specifikaci jedinou cestu, která sedí na vzor. Když jich sedí
    víc nebo žádná, vyhodí chybu i se seznamem kandidátů. Dvě sedící cesty
    znamenají, že vzor je moc volný, a tipovat si z nich jednu je přesně
    ten tichý omyl, kterému se tenhle soubor vyhýbá. */
async function najdiCestu(vzor) {
  const spec = await nactiSpecifikaci();
  const cesty = Object.keys((spec && spec.paths) || {});
  if (!cesty.length) throw new Error('Naïve: specifikace nemá žádné cesty');

  const sedi = cesty.filter((c) => vzor.test(c));
  if (sedi.length === 1) return sedi[0];

  const napoveda = cesty.filter((c) => /business/i.test(c)).slice(0, 15);
  throw new Error('Naïve: na vzor ' + vzor + ' sedí ' + sedi.length +
    ' cest, čekala se jedna. Cesty s business: ' +
    (napoveda.length ? napoveda.join(', ') : 'žádné') +
    '. Uprav vzor ve zdroji, nebo cestu zadej napevno.');
}

/** Zavolá cestu a vrátí tělo. Oddělené od dotaz() proto, aby zdroje
    nemusely vědět nic o hlavičkách ani o stropu. */
async function zavolej(cesta, telo) {
  return dotaz(cesta, { telo: telo });
}

/** Kolik dotazů se zatím spotřebovalo. Čte to sběr do svého výpisu,
    ať je po běhu vidět, kolik to stálo. */
function pocetDotazu() { return dotazu; }

/** Jen pro zkoušky: vrátí počítadlo i zapamatovanou specifikaci na začátek. */
function zapomen() { dotazu = 0; specifikace = null; }

module.exports = {
  ZAKLAD, STROP_DOTAZU,
  maKlic, dotaz, nactiSpecifikaci, najdiCestu, zavolej, pocetDotazu, zapomen,
};
