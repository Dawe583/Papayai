/* Lovec, zdroj vedle řetězu: soukromé portály přes Serper.

   Hledá nabídky na soukromých trzích, kde Hlídač ani feedy nic nevidí:
   Jobs.cz, Freelance.cz, Welcome to the Jungle, We Work Remotely, Remote OK
   a Upwork. Žádný z nich nemá veřejné API, takže všech šest čte stejně:
   vyhledáváním Serper (POST na google.serper.dev/search). Remote OK má sice
   i RSS, ale dokud neteče, dá se jednou vyměnit jen jeho řádek v PORTALY,
   tvar zbytku se nezmění.

   Proč vlastní skript a ne šestý zdroj v sber.js: sber.js je začátek řetězu,
   který končí u posudku a do appky. Tahle hledání jsou krokem před ním,
   mají vlastní klíč, vlastní paměť a hlavně vlastní práh: skript nic
   nehodnotí a do appky nezapisuje, jen sesbírá kandidáty a očistí je.
   Rozhodnout, co stojí za odpověď, je práce modelu, tedy další fáze.
   Rozhraní je přesto stejné jako u ostatních zdrojů, takže kdyby se portály
   jednou měly dostat do řetězu, stačí je zaregistrovat do ZDROJE v sber.js.

   DEDUPE. Serper ETag nemá, takže paměť mezi běhy není podmíněný dotaz,
   ale seznam otisků: hash adresy a normalizované titulky, uložený
   v lovec/data/portaly-stav.json. Co už tam je, znovu nepřijde. Stejný
   inzerát na dvou portálech je jeden nález: v jednom běhu rozhoduje adresa
   i titulka a vyhrává první portál v pořadí.

   Surové odpovědi jdou celé do artefaktu lovec/data/portaly-surove-<cas>.json,
   aby se při změně tvaru dalo najít, kam pole uteklo. Do kandidátů jde jen
   vyjmenovaných pár polí, očištěných stejným oriznim() jako ostatní cizí
   texty: bez pomlček, bez ostrých závorek, bez řídicích znaků.

   ČÁSTKA A LHŮTA. Serper strukturovanou částku neposílá, takže castka je
   vždycky null a doptá si ji až posudek ze stránky inzerátu. Datum se bere,
   jen když ho výsledek nese a dá se přečíst; Serper píše i relativní
   anglické tvary, ty se přečíst neumí, a pak je do null. Null je u obojího
   poctivá hodnota, ne chyba.

   KLÍČ. Bez SERPER_API_KEY skript nic nečetl, napíše proč a skončí kódem 0.
   Prázdný běh je úspěch, stejně jako u briefingu, který používá tentýž klíč. */

'use strict';

const crypto = require('crypto');
const path = require('path');

const { DATA, uloz, den, spi } = require('../spolecne');
const { UZIVATEL, CEKANI_MS, orizni, denZTextu, pametNaDisku } = require('./nastroje');

const API = 'https://google.serper.dev/search';

/* Deset na dotaz je dost: cílem je zachytit, co je nového, ne přečíst celé
   vyhledávání. Víc by stejně zahodil práh v další fázi. */
const POCTY_VYSLEDKU = 10;

/* Šest dotazů za běh, po jedné sekundě, jeden na portál. Bezplatná hladina
   Serperu to unese a týdenní běh nikam nespěchá. Strop je zároveň pojistka:
   i kdyby někdo do PORTALY přidal další řádky, víc než šest dotazů běh
   nezaplatí. */
const DOTAZU_NEJVIC = 6;
const PRODLEVA_MS = 1000;

/* Portály v pevném pořadí. Pořadí není náhoda: když stejný inzerát vyskočí
   na dvou z nich, vyhrává první, takže české zdroje jedou před zahraničními. */
const PORTALY = [
  { jmeno: 'jobs.cz', dotaz: 'site:jobs.cz IT freelance projekt' },
  { jmeno: 'freelance.cz', dotaz: 'site:freelance.cz zakazka' },
  { jmeno: 'welcometothejungle.com', dotaz: 'site:welcometothejungle.com Czech Republic developer' },
  { jmeno: 'weworkremotely.com', dotaz: 'site:weworkremotely.com contract Europe' },
  { jmeno: 'remoteok.com', dotaz: 'site:remoteok.com contract europe' },
  { jmeno: 'upwork.com', dotaz: 'site:upwork.com job fixed-price web automation' },
];

/* Paměť drží otisky místo ETagu. Dva tisíce zaberou kilobajty a při šesti
   dotazech po deseti výsledcích vydrží roky, než se nejstarší otisk uštípne. */
const JMENO_PAMETI = 'portaly';
const OTISKU_NEJVIC = 2000;

/* Předávka do další fáze. Verze má vlastní číslování, se souborem nalezy.json
   nemá nic společného: ten píše zapis.js a tady se do appky nezapisuje vůbec. */
const VERZE = 1;

const STAV = path.join(DATA, 'portaly-stav.json');
const KANDIDATI = path.join(DATA, 'portaly-kandidati.json');

/* ----------------------------------------------------------------
   Normalizace a otisky.
   ---------------------------------------------------------------- */

/* Porovnávací tvar textu: malá písmena, bez diakritiky, jen písmena
   a číslice. Titulka z cizího portálu se může lišit o velikost písmen
   nebo o interpunkci a pořád je to stejný inzerát. */
function klicTextu(text) {
  return String(text === null || text === undefined ? '' : text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/* Adresa bez ozdob: bez www, bez dotazu, kotvy a lomítka na konci. Tracking
   parametry se mezi portály liší, cesta ne. Adresu, ze které URL nevypadne,
   vezme porovnávací tvar, ať se otisk dá spočítat vždycky. */
function odtiskAdresy(adresa) {
  let u = null;
  try { u = new URL(String(adresa)); } catch (e) { u = null; }
  if (!u) return klicTextu(adresa);
  return u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '');
}

/* Otisk kandidáta: adresa a titulka spolu. Samotná adresa by zabránila
   inzerátu, který firma obnoví pod stejnou adresou s novým textem, samotná
   titulka by zase splyla dva opravdu různé inzerát s generickým názvem. */
function otisk(adresa, titulka) {
  return crypto.createHash('sha256')
    .update(odtiskAdresy(adresa) + '\n' + klicTextu(titulka))
    .digest('hex');
}

/* ----------------------------------------------------------------
   Kandidát ze záznamu organic.
   ---------------------------------------------------------------- */

/* Délky a vzory jsou tady schválně ty samé, které má schema.json pro pole
   nalezy. Kandidát je předávka do posudku, ne zápis do appky, takže castka
   smí být null, ale nadpis, věta i odkaz už nesou rozměry, se kterými jednou
   projdou. Kdo změní meze ve schématu, změní je tím i tady. */
const ID_VZOR = /^[A-Za-z0-9._:-]{1,64}$/;
const NADPIS_MAX = 60;
const VETA_MAX = 160;
const URL_MIN = 30;
const URL_MAX = 300;

/** Jeden záznam z organic na kandidáta. Vrací null, když záznam kandidátem
    není: bez https adresy, bez titulky, bez použitelného shrnutí, nebo
    s adresou moc krátkou či dlouhou na to, aby jednou prošla schématem.
    Zahodit tady je levnější než to vysvětlovat v další fázi. */
function kandidat(zaznam, portal) {
  if (!zaznam || typeof zaznam !== 'object') return null;

  const url = typeof zaznam.link === 'string' ? zaznam.link.trim() : '';
  if (!/^https:\/\//.test(url)) return null;
  if (url.length < URL_MIN || url.length > URL_MAX) return null;

  const nadpis = orizni(zaznam.title, NADPIS_MAX);
  const veta = orizni(zaznam.snippet, VETA_MAX);
  if (nadpis.length < 3 || veta.length < 10) return null;

  const id = 'p-' + otisk(url, zaznam.title).slice(0, 16);
  if (!ID_VZOR.test(id)) return null;

  return {
    id,
    nadpis,
    veta,
    castka: null,
    zdroj: 'portaly:' + portal.jmeno,
    url,
    do: denZTextu(zaznam.date),
  };
}

/* ----------------------------------------------------------------
   Dotaz na Serper.
   ---------------------------------------------------------------- */

/* Vlastní fetch místo stahni() z nastroje.js: to neumí tělo požadavku,
   a POST s JSONem je tady celý podstatný. Podstrčit se dá stejně jako
   u ostatních zdrojů, viz nasucho.js. */
async function stahniSerper(adresa, moznosti) {
  const m = moznosti || {};
  return fetch(adresa, {
    method: m.metoda || 'GET',
    headers: Object.assign({ 'User-Agent': UZIVATEL }, m.hlavicky || {}),
    body: m.telo,
    redirect: 'follow',
    signal: AbortSignal.timeout(m.cekaniMs || CEKANI_MS),
  });
}

/* ----------------------------------------------------------------
   Hledání.
   ---------------------------------------------------------------- */

/** Projde všechny portály a vrátí kandidáty, surové odpovědi a počty.
    Volby se dají podstrčit celé, stejně jako u sber.js: stahni místo sítě,
    pamet místo souboru, dnes místo dneška, prodlevaMs pro běh nasucho.

    Chybějící klíč není chyba. Vrací se záznam s preskoceno a volající si
    to vyřídí: prázdný běh je úspěch, ne porucha. */
async function hledej(volby) {
  const v = volby || {};
  const dnes = v.dnes || new Date();
  const klic = v.klic !== undefined ? v.klic : process.env.SERPER_API_KEY;
  const prodleva = v.prodlevaMs === undefined ? PRODLEVA_MS : v.prodlevaMs;
  const stahni = v.stahni || stahniSerper;
  const pamet = v.pamet || pametNaDisku(STAV);

  if (!klic) {
    return { preskoceno: 'SERPER_API_KEY', kandidati: [], surove: {}, chyby: [],
      dotazu: 0, nalezenoCelkem: 0, vzniklo: den(dnes) };
  }

  /* Co už vyšlo dřív. Klíčem je otisk, hodnotou den prvního vidění, aby bylo
     vidět, jak dlouho co visí. */
  const videneDrive = pamet.cti(JMENO_PAMETI) || {};

  const kandidati = [];
  const surove = {};
  const chyby = [];

  /* Dvě množiny pro dedupe v rámci jednoho běhu. Adresa chytne zrcadlený
     inzerát, titulka inzerát převzatý na jiný portál pod jinou adresou. */
  const adresyBehu = new Set();
  const titulkyBehu = new Set();
  const noveOtisky = {};

  let dotazu = 0;
  let nalezenoCelkem = 0;

  for (let i = 0; i < PORTALY.length && dotazu < DOTAZU_NEJVIC; i++) {
    if (i > 0 && prodleva) await spi(prodleva);
    const portal = PORTALY[i];

    let data = null;
    try {
      dotazu++;
      const odpoved = await stahni(API, {
        metoda: 'POST',
        hlavicky: { 'X-API-KEY': klic, 'Content-Type': 'application/json' },
        telo: JSON.stringify({ q: portal.dotaz, num: POCTY_VYSLEDKU }),
        cekaniMs: CEKANI_MS,
      });

      if (!odpoved.ok) {
        // Tělo se ořezává. Do logu Actions vidí každý, kdo vidí repozitář,
        // a chybová odpověď cizího serveru není místo, kam se dá spolehnout,
        // že se nic nevejde.
        const telo = await odpoved.text().catch(() => '');
        throw new Error('Serper vrátil ' + odpoved.status + ': ' + orizni(telo, 120));
      }

      data = await odpoved.json();
    } catch (e) {
      // Spadlý portál nepoloží běh. Zbylé portály se přečtou a v hlášení
      // zůstane řádek o tom, který to byl.
      chyby.push(portal.jmeno + ': ' + orizni(e.message, 160));
      continue;
    }

    const organic = data && Array.isArray(data.organic) ? data.organic : null;
    if (!organic) {
      chyby.push(portal.jmeno + ': v odpovědi není pole organic, tvar se změnil');
      continue;
    }

    // Surová odpověď jde celá do artefaktu. Čistí se až kandidát, ne tady:
    // v surovém souboru se má dát najít, co Serper vlastně poslal.
    surove[portal.jmeno] = { dotaz: portal.dotaz, pocet: organic.length, organic };
    nalezenoCelkem += organic.length;

    for (const zaznam of organic) {
      const kand = kandidat(zaznam, portal);
      if (!kand) continue;

      const o = otisk(kand.url, zaznam.title);

      /* Otisk se ukládá pro každého kandidáta, nejen pro toho, který prošel
         dedupe: zrcadlový inzerát z druhého portálu nesmí vypadnout z paměti
         jen proto, že ho první portál předběhl. Až původní inzerát zmizí,
         zrcadlo pak poctivě nahradí. */
      noveOtisky[o] = den(dnes);

      if (videneDrive[o]) continue;
      if (adresyBehu.has(odtiskAdresy(kand.url))) continue;
      const kTitulky = klicTextu(zaznam.title);
      if (titulkyBehu.has(kTitulky)) continue;

      adresyBehu.add(odtiskAdresy(kand.url));
      titulkyBehu.add(kTitulky);
      kandidati.push(kand);
    }
  }

  /* Paměť se přepisuje celá i tehdy, když žádný nový otisk nepřibyl: otisky
     z tohoto běhu do ní patří stejně jako dřívější, jinak by se stejný
     inzerát o týden později tvářil jako nový. Přerostlý seznam se zastříhne
     od nejstarších, datum prvního vidění u mladších zůstane. */
  const sloucene = Object.assign({}, videneDrive, noveOtisky);
  const klice = Object.keys(sloucene);
  if (klice.length > OTISKU_NEJVIC) {
    for (const stary of klice.slice(0, klice.length - OTISKU_NEJVIC)) delete sloucene[stary];
  }
  pamet.zapis(JMENO_PAMETI, sloucene);

  return {
    verze: VERZE,
    vzniklo: den(dnes),
    kandidati,
    surove,
    chyby,
    dotazu,
    nalezenoCelkem,
    novych: kandidati.length,
    otisku: Object.keys(sloucene).length,
  };
}

/* ----------------------------------------------------------------
   Běh.
   ---------------------------------------------------------------- */

async function main() {
  const beh = await hledej();

  if (beh.preskoceno) {
    console.log('Lovec: portály přeskočeny, chybí ' + beh.preskoceno +
      ', viz lovec/README.md. Nic se nečetlo a nic se nezapsalo.');
    return;
  }

  /* Artefakt se surovými odpověďmi. Časové razítko ve jméně, protože nová
     odpověď nesmí přepsat tu starou: ta stará je důkaz, jak se tvar změnil. */
  const ted = new Date();
  const razitko = den(ted) + 'T' +
    String(ted.getHours()).padStart(2, '0') +
    String(ted.getMinutes()).padStart(2, '0') +
    String(ted.getSeconds()).padStart(2, '0');
  const suroveSoubor = path.join(DATA, 'portaly-surove-' + razitko + '.json');
  uloz(suroveSoubor, {
    stazeno: ted.toISOString(),
    dotazu: beh.dotazu,
    chyby: beh.chyby,
    portaly: beh.surove,
  });

  uloz(KANDIDATI, {
    verze: beh.verze,
    vzniklo: beh.vzniklo,
    dotazu: beh.dotazu,
    chyby: beh.chyby,
    kandidati: beh.kandidati,
  });

  console.log('Lovec: portály, ' + beh.dotazu + ' dotazů, ' + beh.nalezenoCelkem +
    ' výsledků, ' + beh.novych + ' nových kandidátů.');
  console.log('Lovec: kandidáti čekají na posudek, do appky se samy nezapisují. ' +
    'Uloženo do ' + KANDIDATI + ', surové odpovědi do ' + suroveSoubor + '.');

  for (const ch of beh.chyby) {
    console.warn('Lovec: portál ' + ch + ', běh pokračuje bez něj.');
  }
}

if (require.main === module) main();

/* Obálka nad hledej() v rozhraní ZDROJE, aby portály mohl řetěz volat
   stejně jako Hlídač nebo RSS (sber.js: seber(prostredi)). Prostředí si
   bere klíč z prostredi.token, když ho volající podstrkává, jinak z
   prostředí procesu; paměť otisků jde přes prostredi.pamet, aby nasucho
   mohla podstrčit vlastní. Kandidáti jdou ven jako polozky, tvar nechává
   hledej(), schema.json je nechává být. */
async function seber(prostredi) {
  const p = prostredi || {};
  const vysledek = await hledej({
    dnes: p.dnes,
    klic: p.token !== undefined ? p.token : process.env.SERPER_API_KEY,
    prodlevaMs: p.prodlevaMs,
    stahni: p.stahni,
    pamet: p.pamet,
  });
  return {
    polozky: vysledek.kandidati,
    dotazu: vysledek.dotazu,
    chyby: vysledek.chyby,
    preskoceno: vysledek.preskoceno,
    verze: vysledek.verze,
    vzniklo: vysledek.vzniklo,
    nalezenoCelkem: vysledek.nalezenoCelkem,
    novych: vysledek.novych,
  };
}

module.exports = {
  jmeno: 'portaly',
  nazev: 'Soukromé portály přes Serper',
  licence: 'výsledky vyhledávání, portály uvedené v poli zdroj každého kandidáta',
  uvedeniZdroje: 'Nálezy: vyhledávání Serper, zdrojové portály uvedené u každého kandidáta',
  povinny: false,
  limit: {
    strop: 'bezplatná hladina Serper, šest dotazů za běh po jedné sekundě',
    dotazuZaBeh: DOTAZU_NEJVIC,
    prodlevaMs: PRODLEVA_MS,
  },

  API, PORTALY, POCTY_VYSLEDKU, DOTAZU_NEJVIC, PRODLEVA_MS,
  JMENO_PAMETI, OTISKU_NEJVIC, VERZE, STAV, KANDIDATI,

  hledej, seber, kandidat, otisk, odtiskAdresy, klicTextu, stahniSerper,
};
