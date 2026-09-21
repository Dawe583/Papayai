/* Hunter, zdroj 1: Hlídač státu.

   Veřejné zakázky z API Hlídače státu. Až do téhle etapy to byl celý sběr
   a kód žil v sber.js, teď je to jeden zdroj ze čtyř. Nic se nezměnilo,
   jen se to přestěhovalo: filtr, meze i limit dotazů jsou stejné.

   Ze všech zdrojů je tenhle jediný, ze kterého plynou kanonické leady
   Hunteru. Ostatní nesou podklad: nové firmy, ceny a termíny. Proto je
   tenhle jako jediný povinný, viz sber.js.

   Data jsou pod licencí CC BY 3.0, tedy s povinným uvedením zdroje
   a funkčním odkazem. Odkaz skládá posud.js z id zakázky a předá jej
   publikuj.js do li_leads.data.hunter. */

'use strict';

const { spi } = require('../spolecne');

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

async function stahniStranu(prostredi, token, strana, zverejnenoOd) {
  const adresa = new URL(API);
  adresa.searchParams.set('cpv', CPV);
  adresa.searchParams.set('cenaOd', String(CENA_OD));
  adresa.searchParams.set('cenaDo', String(CENA_DO));
  adresa.searchParams.set('zverejnenoOd', zverejnenoOd);
  adresa.searchParams.set('razeni', String(RAZENI));
  adresa.searchParams.set('strana', String(strana));

  const odpoved = await prostredi.stahni(adresa, {
    hlavicky: {
      // Tvar hlavičky předepisuje Hlídač: slovo Token, mezera, token.
      'Authorization': 'Token ' + token,
      'Accept': 'application/json',
    },
    cekaniMs: CEKANI_MS,
  });

  if (!odpoved.ok) {
    // Tělo chyby se ořezává. Do logu Actions vidí každý, kdo vidí repozitář,
    // a cizí odpověď není místo, kam se dá spolehnout, že se nic nevejde.
    const telo = (await odpoved.text()).slice(0, 300);
    throw new Error('Hlídač vrátil ' + odpoved.status + ': ' + telo);
  }

  return odpoved.json();
}

/** Zakázky za posledních OKNO_DNU dní. Vrací záznamy tak, jak přišly:
    normalizaci a výběr polí dělá až posud.js, a je to schválně on, protože
    tam se rozhoduje, co uvidí model. */
async function seber(prostredi) {
  const token = prostredi.token || process.env.HLIDAC_TOKEN;
  if (!token) throw new Error('chybí HLIDAC_TOKEN, viz hunter/README.md');

  const zverejnenoOd = prostredi.posun(-OKNO_DNU);

  // Prodleva se dá podstrčit, aby běh nasucho nečekal na síť, která tam
  // není. Ostrý běh ji nepodstrkuje a čeká plné dvě sekundy.
  const prodleva = prostredi.prodlevaMs === undefined ? PRODLEVA_MS : prostredi.prodlevaMs;

  const videne = new Set();
  const zaznamy = [];
  let stran = 0;
  let velikostStrany = null;

  for (let strana = 1; strana <= STRAN_NEJVIC; strana++) {
    if (strana > 1) await spi(prodleva);

    const odpoved = await stahniStranu(prostredi, token, strana, zverejnenoOd);
    const davka = vytahniZaznamy(odpoved);
    if (davka === null) {
      throw new Error('v odpovědi API není pole záznamů, tvar se změnil');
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
    polozky: zaznamy,
    dotazu: stran,
    dotaz: { cpv: CPV, cenaOd: CENA_OD, cenaDo: CENA_DO, zverejnenoOd, razeni: RAZENI, stran },
  };
}

module.exports = {
  jmeno: 'hlidac',
  nazev: 'Hlídač státu',
  licence: 'CC BY 3.0',
  uvedeniZdroje: 'Data: Hlídač státu, https://www.hlidacstatu.cz',
  /* Jediný povinný zdroj. Bez zakázek by běh došel na konec s prázdným
     seznamem a prázdný seznam se zapisuje, takže by smazal nálezy, které
     minulý týden platily. Zbylé tři jsou podklad a jejich výpadek stojí
     jen řádek v logu. */
  povinny: true,
  limit: {
    strop: '4 dotazy za sekundu',
    dotazuZaBeh: STRAN_NEJVIC,
    prodlevaMs: PRODLEVA_MS,
  },
  seber,
  CPV, CENA_OD, CENA_DO, OKNO_DNU, STRAN_NEJVIC,
};
