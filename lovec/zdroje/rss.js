/* Lovec, zdroj 4: RSS odborné scény.

   Pět feedů, a schválně ne na zakázky. Z článku se zakázka nikdy nestane,
   zato se z něj dá poznat nová povinnost s datem, a to je přesně palivo
   pro obrazovku Termíny (preview/moduly/70-terminy.js, oddíl A
   z docs/08-cim-nahradit-cas.md). Odpověď, kterou tenhle zdroj dává, zní:
   tohle začne platit a má to datum.

   Proto je filtr úzký až brutálně: článek projde jen tehdy, když mluví
   o povinnosti a zároveň v něm je datum, které teprve přijde. Povinnost
   bez data je zpráva, ne termín, a zpráv je internet plný.

   Co se ukládá: nadpis, odkaz, den vydání a to nalezené datum. Nic víc.
   Perex se čte jen proto, aby se v něm našlo datum, a hned se zahodí,
   stejně jako předmět smlouvy v smlouvy.js. Jméno autora se neukládá
   nikdy: článek píše člověk a agent smí sbírat firmy a problémy, ne lidi
   (docs/09-agent.md, žluté pásmo).

   Proč je čtení feedu v pořádku, když je robots.txt příkaz: feed je formát
   určený ke strojovému čtení a vydavatel ho publikuje právě proto. Lovec
   navíc čte jen feed, nikdy nechodí na stránky článků, představuje se
   jménem a doménou, bere z každého feedu nejvýš pár položek a běží jednou
   týdně. Kdyby se to mělo změnit, mění se i tenhle odstavec. */

'use strict';

const { spi } = require('../spolecne');
const { orizni, denZTextu, datumVTextu, bezZnacek } = require('./nastroje');

const FEEDY = [
  { klic: 'podnikatel', nazev: 'Podnikatel.cz', adresa: 'https://www.podnikatel.cz/rss/clanky/' },
  { klic: 'mesec', nazev: 'Měšec.cz', adresa: 'https://www.mesec.cz/rss/clanky/' },
  { klic: 'root', nazev: 'Root.cz', adresa: 'https://www.root.cz/rss/clanky/' },
  { klic: 'lupa', nazev: 'Lupa.cz', adresa: 'https://www.lupa.cz/rss/clanky/' },
  { klic: 'zive', nazev: 'Živě.cz', adresa: 'https://www.zive.cz/rss/sc-47/' },
];

/* Pět dotazů za běh, jeden za dvě sekundy. Feed je statický soubor a tohle
   je slabší provoz než jeden člověk s čtečkou, ale prodleva tam je stejně:
   pravidlo o limitu hluboko pod stropem platí i tam, kde strop nikdo
   nevypsal. */
const PRODLEVA_MS = 2000;
const CEKANI_MS = 20000;

/* Okno je delší než perioda běhu, stejně jako u ostatních zdrojů: přesah
   dožene vynechaný běh. */
const OKNO_DNU = 14;

const NA_FEED_NEJVIC = 5;
const CELKEM_NEJVIC = 15;

/* Slova, po kterých se pozná povinnost. Je to hrubé síto, ne úsudek: úsudek
   dělá až člověk nad obrazovkou Termíny. Ukládá se i to, které slovo sedlo,
   ať je z řádku poznat, proč tam je. */
const SLOVA = [
  'povinn', 'novela', 'zákon', 'zakon', 'vyhlášk', 'vyhlask', 'nařízen', 'narizen',
  'směrnic', 'smernic', 'účinnost', 'ucinnost', 'lhůt', 'lhut', 'termín', 'termin',
  'evidenc', 'hlášen', 'hlasen', 'přiznán', 'priznan', 'registrac', 'sankc', 'pokut',
  'dph', 'osvč', 'osvc', 'datová schránk', 'datova schrank', 'gdpr', 'nis2', 'ai act',
  'paušál', 'pausal', 'zálohy', 'zalohy', 'minimální mzd', 'minimalni mzd',
];

function slovoVTextu(text) {
  const male = text.toLowerCase();
  return SLOVA.find((s) => male.indexOf(s) >= 0) || null;
}

/* ----------------------------------------------------------------
   Čtení feedu. RSS i Atom, protože pět feedů nemusí mluvit stejně.
   ---------------------------------------------------------------- */

function prvek(blok, jmena) {
  for (const jmeno of jmena) {
    const vzor = new RegExp('<(?:[A-Za-z0-9]+:)?' + jmeno + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?' + jmeno + '>', 'i');
    const m = blok.match(vzor);
    if (m && m[1].trim()) return bezZnacek(m[1]).trim();
  }
  return '';
}

/** Odkaz. Atom ho má v atributu href, RSS v obsahu prvku. */
function odkazZBloku(blok) {
  const vObsahu = prvek(blok, ['link']);
  if (/^https?:\/\//i.test(vObsahu)) return vObsahu;
  const atribut = blok.match(/<(?:[A-Za-z0-9]+:)?link[^>]*href="([^"]+)"/i);
  return atribut ? bezZnacek(atribut[1]) : '';
}

function polozkyFeedu(xml) {
  const bloky = [];
  for (const jmeno of ['item', 'entry']) {
    const vzor = new RegExp('<(?:[A-Za-z0-9]+:)?' + jmeno + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?' + jmeno + '>', 'gi');
    let m;
    while ((m = vzor.exec(xml)) !== null) bloky.push(m[1]);
    if (bloky.length) break;
  }
  return bloky;
}

/** Jedna položka feedu na termín, nebo null. Tady se rozhoduje o všem:
    co je povinnost, co má datum a co je dost čerstvé. */
function terminZBloku(blok, feed, dnes, hranice) {
  const nadpis = prvek(blok, ['title']);
  if (!nadpis) return null;

  const odkaz = odkazZBloku(blok);
  // Odkaz musí vést na doménu feedu. Cizí odkaz v cizím souboru je jediná
  // věc, kterou by šlo z feedu podstrčit dál do appky.
  let host = '';
  try {
    host = new URL(odkaz).host;
  } catch (e) {
    return null;
  }
  if (host !== new URL(feed.adresa).host) return null;

  const vydano = denZTextu(prvek(blok, ['pubDate', 'published', 'updated', 'date']));
  if (!vydano || vydano < hranice) return null;

  // Perex se čte, ale neukládá. Je v něm nejčastěji to datum, kvůli kterému
  // se feedy čtou, a zároveň je to celý cizí text, který do souboru nepatří.
  const perex = prvek(blok, ['description', 'summary', 'content']);
  const slovo = slovoVTextu(nadpis + ' ' + perex);
  if (!slovo) return null;

  const platiOd = datumVTextu(nadpis + ' ' + perex);
  if (!platiOd || platiOd < dnes) return null;

  return {
    feed: feed.klic,
    nadpis: orizni(nadpis, 120),
    url: orizni(odkaz, 300),
    datum: vydano,
    platiOd,
    slovo,
  };
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

async function seberFeed(prostredi, feed, minule, dnes, hranice) {
  const hlavicky = {};
  if (minule.otisk) hlavicky['If-None-Match'] = minule.otisk;
  if (minule.zmeneno) hlavicky['If-Modified-Since'] = minule.zmeneno;

  const odpoved = await prostredi.stahni(feed.adresa, { hlavicky, cekaniMs: CEKANI_MS });

  if (odpoved.status === 304) {
    return { stav: 'nezmeneno', polozky: [], pamet: minule };
  }
  if (!odpoved.ok) throw new Error(feed.nazev + ' vrátil ' + odpoved.status);

  const xml = await odpoved.text();
  const bloky = polozkyFeedu(xml);
  if (!bloky.length) throw new Error(feed.nazev + ': ve feedu nejsou položky, tvar se změnil');

  const polozky = [];
  for (const blok of bloky) {
    const termin = terminZBloku(blok, feed, dnes, hranice);
    if (termin) polozky.push(termin);
    if (polozky.length >= NA_FEED_NEJVIC) break;
  }

  return {
    stav: 'ok',
    polozky,
    pamet: {
      otisk: odpoved.headers.get('etag') || null,
      zmeneno: odpoved.headers.get('last-modified') || null,
    },
  };
}

async function seber(prostredi) {
  const pamet = prostredi.pamet;
  const minule = pamet.cti('rss') || {};
  const dnes = prostredi.den;
  const hranice = prostredi.posun(-OKNO_DNU);

  const polozky = [];
  const feedy = {};
  const novaPamet = {};
  let dotazu = 0;
  let spadlych = 0;

  // Prodleva se dá podstrčit, aby běh nasucho nečekal na síť, která tam
  // není. Ostrý běh ji nepodstrkuje a čeká plné dvě sekundy mezi feedy.
  const prodleva = prostredi.prodlevaMs === undefined ? PRODLEVA_MS : prostredi.prodlevaMs;

  for (const feed of FEEDY) {
    if (dotazu > 0 && prodleva) await spi(prodleva);
    dotazu++;

    try {
      const vysledek = await seberFeed(prostredi, feed, minule[feed.klic] || {}, dnes, hranice);
      novaPamet[feed.klic] = vysledek.pamet;
      feedy[feed.klic] = { stav: vysledek.stav, pocet: vysledek.polozky.length };
      for (const p of vysledek.polozky) {
        if (polozky.length < CELKEM_NEJVIC) polozky.push(p);
      }
    } catch (e) {
      // Jeden spadlý feed není důvod zahodit zbylé čtyři. Stejná úvaha jako
      // o patro výš v sber.js, jen v malém.
      spadlych++;
      novaPamet[feed.klic] = minule[feed.klic] || {};
      feedy[feed.klic] = { stav: 'chyba', pocet: 0, duvod: e.message };
      console.warn('Lovec: feed ' + feed.nazev + ' se nepovedl, jde se dál. (' + e.message + ')');
    }
  }

  if (spadlych === FEEDY.length) {
    throw new Error('nepovedl se ani jeden z ' + FEEDY.length + ' feedů');
  }

  pamet.zapis('rss', novaPamet);

  return { polozky, dotazu, feedy, spadlych };
}

module.exports = {
  jmeno: 'rss',
  nazev: 'RSS odborné scény',
  licence: 'feedy určené ke strojovému čtení',
  uvedeniZdroje: 'Zdroje: Podnikatel.cz, Měšec.cz, Root.cz, Lupa.cz, Živě.cz',
  povinny: false,
  limit: {
    strop: 'bez uvedeného stropu, feed je statický soubor',
    dotazuZaBeh: FEEDY.length,
    prodlevaMs: PRODLEVA_MS,
  },
  seber,
  FEEDY, SLOVA, OKNO_DNU, NA_FEED_NEJVIC, CELKEM_NEJVIC,
  terminZBloku, polozkyFeedu, slovoVTextu, prvek, odkazZBloku,
};
