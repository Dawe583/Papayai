/* SEO, krok 2: hodnocení.

   Čistá aritmetika nad extraktem ze sběru. Pustí kontroly, spočítá skóre
   po kategoriích a celkem, porovná stopy stránek s minulým seo.json (drift)
   a uloží návrh do seo/data/navrh.json. Bez sítě, bez modelu, bez zápisu
   do repozitáře.

   Použití:  node seo/hodnoceni.js
             SEO_MINULE=/jina/cesta.json node seo/hodnoceni.js   (pro nasucho)

   SKÓRE (docs/41, S5). Váhy kategorií z claude-seo seo-audit/SKILL.md:107
   až 117: technika 22, obsah 23, stránka 20, schéma 10, rychlost 10, AI 10,
   obrázky 5. Výpočet skóre z nálezů claude-seo nedefinuje, doplňuje se
   penalizace: kritická 40, vysoká 20, střední 8, nízká 3, info 0. Skóre
   kategorie je max(0, 100 minus součet penalizací jejích nálezů), celek
   je vážený průměr zaokrouhlený na celé číslo. Počítá se ze VŠECH nálezů,
   ne jen z třiceti, které se vejdou do souboru.

   DRIFT. Minulý seo.json se čte z kořene stejně, jako tym/sber.js čte
   minulý tym.json: chybějící nebo rozbitý soubor je totéž jako první běh,
   ne důvod spadnout. Pravidla 1 až 10 a 13 až 17 z claude-seo
   seo-drift/references/comparison-rules.md; 11 a 12 (CWV, Lighthouse)
   potřebují klíč k PageSpeed a nejsou. Porovnávají se otisky (stopy),
   ne texty: pravidlo 6 (H1 změněný z víc než poloviny) se bez textu měřit
   nedá a text na veřejnou adresu nejde, takže 6 hlásí jakoukoli změnu
   prvního H1 a věta to říká. */

'use strict';

const fs = require('fs');
const path = require('path');
const { createHash } = require('node:crypto');
const { SOUBORY, KOREN, nacti, uloz, konec, otiskTextu } = require('./spolecne');
const { zkontroluj } = require('./kontroly');
const { KATEGORIE, VAHY, NAHRADA, ZAVAZNOSTI } = require('./kontroly/katalog');
const { VERZE: VERZE_EXTRAKTU } = require('./sber');

const PENALIZACE = { kriticka: 40, vysoka: 20, stredni: 8, nizka: 3, info: 0 };
const NALEZU_NEJVIC = 30;
const DRIFTU_NEJVIC = 20;
const STOP_NEJVIC = 50;

/** OpenSEO řadí skupiny podle závažnosti a dosahu. Ve veřejném souboru
    máme jen 30 míst: v každé závažnosti vezmeme po jednom z každého
    kódu, pak další kolo. 30 kopií S01 tak nevytlačí jediný S03.
    Skóre se dál počítá z celého seznamu, schéma zůstává verze 1. */
function vyberNalezy(nalezy, limit = NALEZU_NEJVIC) {
  const ven = [];
  for (const zavaznost of ZAVAZNOSTI) {
    const skupiny = new Map();
    for (const n of nalezy.filter((x) => x.zavaznost === zavaznost)) {
      if (!skupiny.has(n.kod)) skupiny.set(n.kod, []);
      skupiny.get(n.kod).push(n);
    }
    const rady = Array.from(skupiny.values()).map((rada) => rada.slice().sort((a, b) =>
      a.cesta.localeCompare(b.cesta))).sort((a, b) => b.length - a.length || a[0].kod.localeCompare(b[0].kod));
    for (let i = 0; rady.some((rada) => i < rada.length); i++) {
      for (const rada of rady) {
        if (ven.length >= limit) return ven;
        if (rada[i]) ven.push(rada[i]);
      }
    }
  }
  return ven;
}

/** Skóre kategorií a celku z pole nálezů. */
function skore(nalezy) {
  const kategorie = {};
  for (const k of KATEGORIE) kategorie[k] = { skore: 100, vaha: VAHY[k], nahrada: !!NAHRADA[k] };
  for (const n of nalezy) {
    const k = kategorie[n.kategorie];
    if (!k) continue;
    k.skore = Math.max(0, k.skore - PENALIZACE[n.zavaznost]);
  }
  let soucet = 0;
  let vah = 0;
  for (const k of KATEGORIE) {
    soucet += kategorie[k].skore * kategorie[k].vaha;
    vah += kategorie[k].vaha;
  }
  return { kategorie, celkem: Math.round(soucet / vah) };
}

/** Stopa stránky: jen otisky, žádný text. */
function stopa(st) {
  const e = st.extrakt;
  return {
    cesta: st.cesta.slice(0, 200),
    stav: st.stav,
    title: e ? otiskTextu(e.title) : null,
    meta: e ? otiskTextu(e.meta) : null,
    canonical: e && e.canonical ? otiskTextu((e.canonical.cizi ? 'cizi:' : '') + e.canonical.cesta) : null,
    h1: e && e.h1.length ? otiskTextu(e.h1[0]) : null,
    h2: e && e.h2.length ? otiskTextu(e.h2.join('\n')) : null,
    schema: e ? e.otiskSchematu : null,
    telo: e ? e.otiskTela : null,
    og: e ? e.og.length : 0,
    noindex: !!(e && e.robots && /noindex/.test(e.robots)),
  };
}

/* Pravidla driftu: [číslo, závažnost, podmínka(minulá, nynější), věta]. */
const PRAVIDLA = [
  [1, 'kriticka', (m, n) => m.schema !== null && n.schema === null, 'JSON-LD zmizel'],
  [2, 'kriticka', (m, n) => m.canonical !== null && n.canonical !== null && m.canonical !== n.canonical, 'canonical se změnil'],
  [3, 'kriticka', (m, n) => m.canonical !== null && n.canonical === null, 'canonical zmizel'],
  [4, 'kriticka', (m, n) => !m.noindex && n.noindex, 'přibyl noindex'],
  [5, 'kriticka', (m, n) => m.h1 !== null && n.h1 === null, 'H1 zmizel'],
  [6, 'kriticka', (m, n) => m.h1 !== null && n.h1 !== null && m.h1 !== n.h1, 'první H1 se změnil (bez textu se míra změny neměří)'],
  [7, 'kriticka', (m, n) => m.title !== null && n.title === null, 'title zmizel'],
  [8, 'kriticka', (m, n) => m.stav >= 200 && m.stav < 300 && n.stav >= 400, 'stránka nově vrací chybu'],
  [9, 'stredni', (m, n) => m.title !== null && n.title !== null && m.title !== n.title, 'title se změnil'],
  [10, 'stredni', (m, n) => m.meta !== null && n.meta !== null && m.meta !== n.meta, 'meta description se změnila'],
  [13, 'stredni', (m, n) => m.og > 0 && n.og === 0, 'og značky zmizely'],
  [14, 'stredni', (m, n) => m.schema !== null && n.schema !== null && m.schema !== n.schema, 'JSON-LD se změnil'],
  [15, 'info', (m, n) => m.schema === null && n.schema !== null, 'přibyl JSON-LD'],
  [16, 'info', (m, n) => m.h2 !== n.h2, 'struktura H2 se změnila'],
  [17, 'info', (m, n) => m.telo !== null && n.telo !== null && m.telo !== n.telo, 'obsah stránky se změnil'],
];

/** Drift: porovnání stop podle cesty. Stránka, která minule nebyla,
    nemá s čím se srovnat a nehlásí nic. */
function drift(nynejsi, minule) {
  const ven = [];
  if (!Array.isArray(minule)) return ven;
  const podleCesty = new Map(minule.map((s) => [s.cesta, s]));
  for (const n of nynejsi) {
    const m = podleCesty.get(n.cesta);
    if (!m) continue;
    for (const [cislo, zavaznost, podminka, veta] of PRAVIDLA) {
      let plati = false;
      try { plati = !!podminka(m, n); } catch (e) { plati = false; }
      if (plati) ven.push({ pravidlo: cislo, zavaznost, cesta: n.cesta, text: veta });
    }
  }
  const poradi = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];
  ven.sort((a, b) => poradi.indexOf(a.zavaznost) - poradi.indexOf(b.zavaznost) || a.pravidlo - b.pravidlo);
  return ven;
}

/** Minulý seo.json, nebo null. Chybějící i rozbitý soubor je první běh. */
function minulySoubor(cesta) {
  try {
    if (!fs.existsSync(cesta)) return null;
    const d = nacti(cesta);
    if (!d || d.verze !== 1 || !Array.isArray(d.weby)) return null;
    return d;
  } catch (e) {
    console.warn('SEO: minulý ' + cesta + ' nejde přečíst, drift se nepočítá. (' + String(e.message).slice(0, 120) + ')');
    return null;
  }
}

/** Hodnocení jednoho webu z extraktu. minulyWeb je záznam téhož otisku
    z minulého seo.json, nebo null. */
function ohodnotWeb(web, minulyWeb) {
  const nalezy = zkontroluj(web);
  const s = skore(nalezy);
  const posuzovane = (web.stranky || []).filter((st) => st.html);
  const stopy = posuzovane.slice(0, STOP_NEJVIC).map(stopa);
  // Skóre 91 u nedostupného webu není srovnatelná základna pro historii.
  const srovnatelny = web.stav === 'ok' && posuzovane.length > 0 && minulyWeb &&
    minulyWeb.stav === 'ok' && minulyWeb.stranek > 0 ? minulyWeb : null;
  return {
    otisk: web.otisk,
    stav: web.stav,
    stranek: Math.min(posuzovane.length, 50),
    skore: s.celkem,
    kategorie: s.kategorie,
    nalezy: vyberNalezy(nalezy),
    drift: drift(stopy, srovnatelny ? srovnatelny.stopy : null).slice(0, DRIFTU_NEJVIC),
    minule: srovnatelny ? { vzniklo: srovnatelny.vzniklo, skore: srovnatelny.skore } : null,
    stopy,
    /* Celkový počet nálezů se do souboru nevejde, ale do logu ano. */
    _nalezuCelkem: nalezy.length,
  };
}

/** Celý návrh z extraktu a minulého souboru. */
function ohodnot(extrakt, minule) {
  const minuleWeby = new Map();
  if (minule && minule.vzniklo < extrakt.vzniklo) {
    for (const w of minule.weby) minuleWeby.set(w.otisk, Object.assign({}, w, { vzniklo: minule.vzniklo }));
  }
  const weby = extrakt.weby.map((w) => {
    const hod = ohodnotWeb(w, minuleWeby.get(w.otisk) || null);
    const celkem = hod._nalezuCelkem;
    delete hod._nalezuCelkem;
    console.log('SEO: web ' + w.otisk.slice(0, 12) + ' skóre ' + hod.skore + ', nálezů ' + celkem +
      (celkem > NALEZU_NEJVIC ? ' (v souboru ' + NALEZU_NEJVIC + ')' : '') + ', drift ' + hod.drift.length + '.');
    return hod;
  });
  return { verze: 1, vzniklo: extrakt.vzniklo, weby };
}

/** Metadata stay outside the frozen legacy report schema and bind to its exact JSON value. */
function mereniProNavrh(extrakt, navrh) {
  if (!extrakt.mereni) return null;
  return {
    schema_version: 1,
    method: extrakt.mereni.method, method_version: extrakt.mereni.method_version,
    run_id: extrakt.mereni.run_id, source_commit: extrakt.mereni.source_commit,
    report_sha256: createHash('sha256').update(JSON.stringify(navrh)).digest('hex'),
    weby: extrakt.weby.map(web => ({ otisk: web.otisk, ...web.mereni })),
  };
}

function main() {
  let extrakt;
  try {
    extrakt = nacti(SOUBORY.extrakt);
  } catch (e) {
    konec('nejde přečíst extrakt ' + SOUBORY.extrakt + ': ' + e.message);
  }
  if (extrakt.verze !== VERZE_EXTRAKTU) konec('extrakt má verzi ' + extrakt.verze + ', čekám ' + VERZE_EXTRAKTU);
  if (!Array.isArray(extrakt.weby) || !extrakt.weby.length) konec('extrakt nenese žádný web, nic se nehodnotí');
  const cestaMinule = process.env.SEO_MINULE ? path.resolve(process.env.SEO_MINULE) : SOUBORY.cil;
  const navrh = ohodnot(extrakt, minulySoubor(cestaMinule));
  uloz(SOUBORY.navrh, navrh);
  uloz(path.join(path.dirname(SOUBORY.navrh), 'navrh.mereni.json'), mereniProNavrh(extrakt, navrh));
  console.log('SEO: návrh uložen do ' + SOUBORY.navrh + ' (' + path.relative(KOREN, SOUBORY.navrh) + ').');
}

if (require.main === module) main();

module.exports = { mereniProNavrh, skore, stopa, drift, ohodnot, ohodnotWeb, minulySoubor, vyberNalezy, PENALIZACE, PRAVIDLA };
