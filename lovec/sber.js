/* Lovec, krok 1: sběr.

   Přečte veřejné zakázky z Hlídače státu a uloží surovou odpověď do
   lovec/data/surove.json. Nic víc. Žádný model, žádné hodnocení, žádný
   zápis do repozitáře.

   Použití:  HLIDAC_TOKEN=xxx node lovec/sber.js

   Tenhle proces jediný v celém řetězu čte cizí web. Proto nesmí mít token
   se zápisem do repozitáře: kdyby ho měl, stačilo by do popisu zakázky
   napsat pokyn a agent by si ho sám odnesl do commitu. Rozdělení je
   v .github/workflows/lovec.yml, tady je jen ta polovina, která čte.

   Data jsou z Hlídače státu pod licencí CC BY 3.0, tedy s povinným uvedením
   zdroje a funkčním odkazem. Odkaz se u každého nálezu ukládá dál až do
   nalezy.json, viz posud.js. */

'use strict';

const { SOUBORY, uloz, den, posun, spi, konec } = require('./spolecne');

const API = 'https://api.hlidacstatu.cz/api/v2/verejnezakazky/hledat';

/* CPV 72 je oddíl "služby informačních technologií". Hlídač bere prefix,
   takže 72 pokrývá celý oddíl včetně 72413000 (weby) a 72212000 (vývoj). */
const CPV = '72';

/* Dolní hranice je ceníková cena za automatizaci, horní je strop zakázek
   malého rozsahu na služby. Nad ním začínají tendry pro týmy, pod ním se
   nevyplatí ani přečíst zadávací dokumentaci. */
const CENA_OD = 25000;
const CENA_DO = 2000000;

/* 1 je podle dokumentace API nejnovější podle zveřejnění. Nálezy chceme
   čerstvé, stará zakázka je k ničemu, i kdyby seděla dokonale. */
const RAZENI = 1;

/* Běh je týdenní, okno je čtrnáctidenní. Přesah je schválně: když jeden
   běh spadne, další ho dožene a nic nepropadne mezerou. Duplicity nevadí,
   nález má stabilní id a soubor se přepisuje celý. */
const OKNO_DNU = 14;

/* Strop je 4 dotazy za sekundu. Tohle je jeden za dvě sekundy, tedy osmkrát
   pod stropem. Sběr je týdenní a nikam nespěchá, na rozdíl od Hlídače,
   který obsluhuje i lidi. */
const PRODLEVA_MS = 2000;

/* Víc stránek než tohle znamená, že je filtr špatně, ne že je práce moc.
   Zároveň je to tvrdý strop na to, kolik toho může jeden běh stáhnout. */
const STRAN_NEJVIC = 4;

const CEKANI_MS = 20000;

/** Odpověď API má obálku, jejíž přesný tvar se může lišit podle verze.
    Hledáme v ní to jediné, co potřebujeme: pole záznamů. */
function vytahniZaznamy(odpoved) {
  const klice = ['Results', 'results', 'Items', 'items', 'Data', 'data'];
  for (const k of klice) {
    if (Array.isArray(odpoved[k])) return odpoved[k];
  }
  return null;
}

async function stahniStranu(token, strana, zverejnenoOd) {
  const adresa = new URL(API);
  adresa.searchParams.set('cpv', CPV);
  adresa.searchParams.set('cenaOd', String(CENA_OD));
  adresa.searchParams.set('cenaDo', String(CENA_DO));
  adresa.searchParams.set('zverejnenoOd', zverejnenoOd);
  adresa.searchParams.set('razeni', String(RAZENI));
  adresa.searchParams.set('strana', String(strana));

  const odpoved = await fetch(adresa, {
    headers: {
      // Tvar hlavičky předepisuje Hlídač: slovo Token, mezera, token.
      'Authorization': 'Token ' + token,
      'Accept': 'application/json',
      'User-Agent': 'Etalon Lovec (dsak.tech)',
    },
    signal: AbortSignal.timeout(CEKANI_MS),
  });

  if (!odpoved.ok) {
    // Tělo chyby se ořezává. Do logu Actions vidí každý, kdo vidí repozitář,
    // a cizí odpověď není místo, kam se dá spolehnout, že se nic nevejde.
    const telo = (await odpoved.text()).slice(0, 300);
    throw new Error('Hlídač vrátil ' + odpoved.status + ': ' + telo);
  }

  return odpoved.json();
}

async function sber(token) {
  const dnes = new Date();
  const zverejnenoOd = den(posun(dnes, -OKNO_DNU));

  const videne = new Set();
  const zaznamy = [];
  let stran = 0;
  let velikostStrany = null;

  for (let strana = 1; strana <= STRAN_NEJVIC; strana++) {
    if (strana > 1) await spi(PRODLEVA_MS);

    const odpoved = await stahniStranu(token, strana, zverejnenoOd);
    const davka = vytahniZaznamy(odpoved);
    if (davka === null) {
      throw new Error('V odpovědi API není pole záznamů, tvar se změnil.');
    }
    stran = strana;
    if (davka.length === 0) break;

    // Velikost stránky neurčujeme my, určuje ji API. Vezme se z první
    // odpovědi, takže se řetěz nerozbije, až ji Hlídač změní.
    if (velikostStrany === null) velikostStrany = davka.length;

    for (const z of davka) {
      // Klíč se hledá napříč zápisy velkých písmen, protože API vrací
      // PascalCase a dokumentace mluví camelCase. Bez id se záznam zahodí:
      // nález bez stabilního id by se při každém běhu tvářil jako nový.
      const id = z.Id || z.id || z.ID;
      if (!id || videne.has(String(id))) continue;
      videne.add(String(id));
      zaznamy.push(z);
    }

    // Kratší stránka než ta první znamená konec výsledků.
    if (davka.length < velikostStrany) break;
  }

  return {
    zdroj: 'Hlídač státu',
    licence: 'CC BY 3.0',
    uvedeniZdroje: 'Data: Hlídač státu, https://www.hlidacstatu.cz',
    stazeno: new Date().toISOString(),
    dotaz: { cpv: CPV, cenaOd: CENA_OD, cenaDo: CENA_DO, zverejnenoOd, razeni: RAZENI, stran },
    pocet: zaznamy.length,
    zaznamy,
  };
}

async function main() {
  const token = process.env.HLIDAC_TOKEN;
  if (!token) konec('chybí HLIDAC_TOKEN, viz lovec/README.md');

  let surova;
  try {
    surova = await sber(token);
  } catch (e) {
    konec('sběr se nepovedl: ' + e.message);
  }

  // Surová odpověď se ukládá tak, jak přišla, včetně polí, která nikdo dál
  // nepotřebuje. Kontaktní osoba u zakázky je jméno konkrétního člověka
  // a končí právě tady: do modelu ani do nalezy.json se nedostane
  // (posud.js posílá dál jen vyjmenovaná pole). Artefakt s tímhle souborem
  // proto v Actions žije jen pár dní, viz retention-days ve workflow.
  uloz(SOUBORY.surove, surova);
  console.log('Lovec: staženo ' + surova.pocet + ' zakázek za posledních ' +
    OKNO_DNU + ' dní, uloženo do ' + SOUBORY.surove);
}

if (require.main === module) main();

module.exports = { sber, CPV, CENA_OD, CENA_DO, OKNO_DNU };
