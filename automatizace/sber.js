/* Automatizace, krok 1: sber.
 *
 * Precte stav cizi pipeline LAutomation a slozi z nej navrh snimku
 * podle automatizace/schema.json. Cte se JEN pro cteni: same dotazy
 * GET, zadny zapis, nic se nespousti. Odesilani zustava uvnitr
 * LAutomation, stejne jako v appce (96-lautomation.js).
 *
 * Pouziti:  LAUTOMATION_URL=https://xxx.supabase.co
 *            LAUTOMATION_KEY=cizi-anon-klic node automatizace/sber.js
 *
 * BEZ PROSTREDI SE NEDEJE NIC. Kdyz promenne nejsou, skript napise
 * jednu vetu a skonci nulou bez jedineho dotazu. Je to ta nejdulezitejsi
 * vlastnost celeho souboru: kdyby chybejici tajemstvi znamenalo pad,
 * polozil by beh kazdemu, kdo si repozitar rozklonuje nebo kdo secret
 * jeste nedoplnil. Vzor je tym/sber.js.
 *
 * CO SE CTE A PROC ZROVNA TO. Stejne otazky, jake si klade prehled
 * v 42-automation.html a moduly v 96-lautomation.js, jen bez radku:
 *
 *   fronta   leady mimo CLOSED, rozpad podle stage
 *   dnes     akce dneska bez zkusebnich behu, rozpad pozvanky a zpravy
 *   stropy   settings daily_invite_limit a daily_message_limit
 *   schranky akce za 7 dni seskupene podle account, klic prezdivkou
 *   kOku     leady s reply_needs_review a s opener_status draft
 *   ulohy    jobs ve stavu pending
 *
 * CISLA, NE RADKY. Odpoved je vzdycky pocet, nikdy seznam. Kde PostgREST
 * umi count=exact, cte se hlaska Content-Range a telo se zahodi. Kde ji
 * neumi, cte se delka pole s limitem a cislo je pak nejnizsi mozne,
 * ne zadne. Jmena lidi, firmy ani adresy profilu se nestahuji vubec:
 * snimek je agregat a osobni udaje do nej nepatri (schema.json).
 *
 * STARY PROJEKT NEZNAMENA PAD. Sloupec stage, dry_run, opener_status
 * ani reply_needs_review nemusi byt: 400 znamena "takhle se to spocitat
 * neda", tak se otazka polozi znovu bez toho sloupce a teprve pak je
 * z ni nula. Nahlas se vraci jedina porucha: sit, tedy ze se na projekt
 * neda dosahnout vubec. Vzor je 42-automation.html, funkce pocet().
 *
 * Vystup: automatizace/data/navrh.json. Adresar data/ do repozitare
 * nepatri (automatizace/.gitignore), je to mezikrok mezi pracemi. */

'use strict';

const fs = require('fs');
const path = require('path');

const STAVY = ['NEW', 'INVITED', 'ACCEPTED', 'MSG1', 'MSG2', 'MSG3', 'REPLIED', 'CLOSED'];
const VYCHOZI_STROP_POZVANKY = 15;
const VYCHOZI_STROP_ZPRAVY = 30;
const OKNO_CHYB_DNU = 7;

/* Klic schranky. Jmeno malymi pismeny, jmeno velkymi i cela adresa
   i s casti za zavinacem je jedna a tataz schranka. Doslova totež
   pocita klicUctu() v 96-lautomation.js; kdyby se jedno zmenilo bez
   druheho, rozpadnou se klice snimku a obrazovky. */
function klicUctu(jm) {
  return String(jm || '').trim().toLowerCase().split('@')[0];
}

function dnesDen() {
  const t = new Date();
  const m = String(t.getMonth() + 1).padStart(2, '0');
  const d = String(t.getDate()).padStart(2, '0');
  return t.getFullYear() + '-' + m + '-' + d;
}

/* Jeden GET pres PostgREST. Vraci {status, json, range}. Sitova vada je
   vyjimka hned, ta se opravovat neda. Telo se cte vzdycky, protoze i
   chyba PostgRESTu nese JSON s duvodem. */
async function dotaz(s, cesta) {
  let r;
  try {
    r = await fetch(s.url + cesta, {
      headers: { apikey: s.key, Authorization: 'Bearer ' + s.key }
    });
  } catch (e) {
    throw { sit: true, zprava: String((e && e.message) || e) };
  }
  let json = null;
  try {
    json = await r.json();
  } catch (e) {
    json = null;
  }
  let range = '';
  try {
    range = (r.headers && r.headers.get('content-range')) || '';
  } catch (e) {
    range = '';
  }
  return { status: r.status, json: json, range: range };
}

/* Pocet z odpovedi. Kdyz je v hlave Content-Range, stoji cislo v nem
   a telo se zahodi. Jinak se pocita delka pole: je to nejnizsi mozne
   cislo, ne zadne. Chybejici sloupec (400) neni chyba, je to nula. */
function polePoctu(odp, limit) {
  if (!odp) return 0;
  if (odp.status === 400) return 0;
  if (odp.status >= 400) return 0;
  const za = String(odp.range || '').split('/')[1];
  const n = parseInt(za, 10);
  if (isFinite(n)) return Math.max(0, n);
  const radky = Array.isArray(odp.json) ? odp.json : [];
  return Math.min(radky.length, limit);
}

/* Pocet pres count=exact s limitem 1. Ctou se hlasky, ne radky:
   odpoved ma par set bajtu misto seznamu. */
async function pocet(s, cesta) {
  const odp = await dotaz(s, cesta + (cesta.indexOf('?') >= 0 ? '&' : '?') + 'limit=1');
  if (odp.status === 400) return null;
  if (odp.status >= 400) throw { status: odp.status };
  const za = String(odp.range || '').split('/')[1];
  const n = parseInt(za, 10);
  if (isFinite(n)) return Math.max(0, n);
  const radky = Array.isArray(odp.json) ? odp.json : [];
  return radky.length;
}

/* Radky s nouzovym druhym pokusem bez sloupce. Druhy pokus se posila
   jen pri 400, tedy kdyz prvni padl na chybejicim sloupci. */
async function radkyNebo(s, prvni, druha) {
  const odp = await dotaz(s, prvni);
  if (odp.status === 400 && druha) {
    const znovu = await dotaz(s, druha);
    if (znovu.status >= 400) return [];
    return Array.isArray(znovu.json) ? znovu.json : [];
  }
  if (odp.status >= 400) throw { status: odp.status };
  return Array.isArray(odp.json) ? odp.json : [];
}

function cislo(x, strop) {
  const n = Math.round(Number(x));
  if (!isFinite(n) || n < 0) return 0;
  return Math.min(n, strop);
}

/* Akce, ktera znamena chybu. Jejich kind neni ciselnik, ktery bychom
   meli v ruce: robot si chybova jmena pojmenovava sam. Neptame se proto
   na vycet, ale na tvar slova. Doslova totež pocita jeChyba()
   v 96-lautomation.js. */
function jeChyba(kind) {
  return /fail|error/i.test(String(kind || ''));
}

function jePozvanka(kind) {
  return String(kind || '').toLowerCase() === 'invite';
}

function jeZprava(kind) {
  return String(kind || '').toLowerCase() === 'message';
}

/* Skladani snimku z dilcich odpovedi. Cista funkce bez site: bere to,
   co funkce nahore stahly, a vraci navrh. Proto se da zkouset nasucho
   nad ulozenymi odpovedmi a proto ji zkousi automatizace/nasucho.js. */
function sloz(den, dily) {
  const podleStavu = {};
  STAVY.forEach(function (id) {
    if (dily.frontaStavy[id] > 0) podleStavu[id] = dily.frontaStavy[id];
  });
  const schranky = Object.keys(dily.schranky).sort().map(function (k) {
    const r = dily.schranky[k];
    return {
      klic: k,
      dnes: cislo(r.dnes, 99999),
      strop: cislo(r.strop, 99999),
      chyby7d: cislo(r.chyby, 99999),
      posledniChyba: r.posledniChyba || null
    };
  });
  return {
    verze: 1,
    vzniklo: den,
    fronta: { celkem: cislo(dily.frontaCelkem, 999999), podleStavu: podleStavu },
    dnes: {
      den: den,
      pozvanky: cislo(dily.pozvanky, 99999),
      stropPozvanky: cislo(dily.stropPozvanky, 99999),
      zpravy: cislo(dily.zpravy, 99999),
      stropZpravy: cislo(dily.stropZpravy, 99999)
    },
    schranky: schranky,
    kOku: { ceka: cislo(dily.kOku, 99999), koncepty: cislo(dily.koncepty, 99999) },
    ulohy: { ceka: cislo(dily.ulohy, 99999) }
  };
}

async function sber(s) {
  const den = dnesDen();

  /* Fronta: leady mimo CLOSED, rozpad podle stage. Starsi schema sloupec
     stage nema, pak se pocitaji vsechny. */
  let frontaCelkem = 0;
  const frontaStavy = {};
  try {
    const n = await pocet(s, '/rest/v1/leads?select=id&stage=neq.CLOSED');
    frontaCelkem = (n === null) ? 0 : n;
  } catch (e) {
    if (e && e.status === 404) throw e;
    if (e && e.sit) throw e;
    frontaCelkem = 0;
  }
  if (frontaCelkem === 0) {
    try {
      const n = await pocet(s, '/rest/v1/leads?select=id');
      if (n !== null) frontaCelkem = n;
    } catch (e) {
      if (e && (e.status === 404 || e.sit)) throw e;
    }
  }
  for (const id of STAVY) {
    try {
      const n = await pocet(s, '/rest/v1/leads?select=id&stage=eq.' + id);
      if (n !== null && n > 0) frontaStavy[id] = n;
    } catch (e) {
      if (e && (e.status === 404 || e.sit)) throw e;
    }
  }

  /* Dnesek: akce dneska bez zkusebnich behu, rozpad na pozvanky a zpravy.
     Sloupec dry_run smi chybet, pak se pocitaji vsechny akce dne. */
  let akceDnes = [];
  try {
    akceDnes = await radkyNebo(s,
      '/rest/v1/actions?select=id,kind,account&day=eq.' + den + '&dry_run=eq.false&limit=2000',
      '/rest/v1/actions?select=id,kind,account&day=eq.' + den + '&limit=2000');
  } catch (e) {
    if (e && (e.status === 404 || e.sit)) throw e;
    akceDnes = [];
  }
  let pozvanky = 0, zpravy = 0;
  akceDnes.forEach(function (a) {
    if (jePozvanka(a && a.kind)) pozvanky++;
    else if (jeZprava(a && a.kind)) zpravy++;
  });

  /* Stropy ze settings. Kdyz tam nejsou, plati vychozi z modulu. */
  let stropPozvanky = VYCHOZI_STROP_POZVANKY, stropZpravy = VYCHOZI_STROP_ZPRAVY;
  try {
    const odp = await dotaz(s, '/rest/v1/settings?select=key,value&key=in.(daily_invite_limit,daily_message_limit)');
    if (odp.status < 400 && Array.isArray(odp.json)) {
      odp.json.forEach(function (r) {
        const n = Math.round(Number(r && r.value));
        if (!isFinite(n) || n <= 0) return;
        if (r.key === 'daily_invite_limit') stropPozvanky = n;
        if (r.key === 'daily_message_limit') stropZpravy = n;
      });
    }
  } catch (e) {
    if (e && e.sit) throw e;
  }

  /* Schranky: akce za 7 dni seskupene podle account. Jmeno schranky nese
     actions.account, takze tabulka accounts neni treba a sušenky
     v ni zustanou tam, kde jsou. */
  const schranky = {};
  try {
    const od = new Date(Date.now() - (OKNO_CHYB_DNU - 1) * 86400000);
    const odDen = od.getFullYear() + '-' +
      String(od.getMonth() + 1).padStart(2, '0') + '-' +
      String(od.getDate()).padStart(2, '0');
    const radky = await radkyNebo(s,
      '/rest/v1/actions?select=kind,day,account&day=gte.' + odDen + '&dry_run=eq.false&order=id.desc&limit=2000',
      '/rest/v1/actions?select=kind,day,account&day=gte.' + odDen + '&order=id.desc&limit=2000');
    const strop = stropPozvanky + stropZpravy;
    radky.forEach(function (a) {
      const k = klicUctu(a && a.account);
      if (!k) return;
      if (!schranky[k]) schranky[k] = { dnes: 0, strop: strop, chyby: 0, posledniChyba: null };
      const r = schranky[k];
      const d = String((a && a.day) || '').slice(0, 10);
      if (d === den && !jeChyba(a.kind)) r.dnes++;
      if (jeChyba(a.kind)) {
        r.chyby++;
        if (!r.posledniChyba || d > r.posledniChyba) r.posledniChyba = d || r.posledniChyba;
      }
    });
  } catch (e) {
    if (e && (e.status === 404 || e.sit)) throw e;
  }

  /* K oku: vlajecka reply_needs_review a koncepty openeru. Oboji smi
     chybet, pak je z toho nula, ne pad. */
  let kOku = 0, koncepty = 0;
  try {
    const odp = await dotaz(s, '/rest/v1/leads?select=id&reply_needs_review=eq.true&limit=2000');
    if (odp.status !== 400 && odp.status < 400 && Array.isArray(odp.json)) kOku = odp.json.length;
  } catch (e) {
    if (e && e.sit) throw e;
  }
  try {
    const odp = await dotaz(s, '/rest/v1/leads?select=id&opener_status=eq.draft&limit=2000');
    if (odp.status !== 400 && odp.status < 400 && Array.isArray(odp.json)) koncepty = odp.json.length;
  } catch (e) {
    if (e && e.sit) throw e;
  }

  /* Ulohy: jobs ve stavu pending. Kdyz tabulka neni, je fronta prazdna. */
  let ulohy = 0;
  try {
    const odp = await dotaz(s, '/rest/v1/jobs?select=id&status=eq.pending&limit=2000');
    if (odp.status !== 400 && odp.status < 400 && Array.isArray(odp.json)) ulohy = odp.json.length;
  } catch (e) {
    if (e && e.sit) throw e;
  }

  return sloz(den, {
    frontaCelkem: frontaCelkem, frontaStavy: frontaStavy,
    pozvanky: pozvanky, zpravy: zpravy,
    stropPozvanky: stropPozvanky, stropZpravy: stropZpravy,
    schranky: schranky, kOku: kOku, koncepty: koncepty, ulohy: ulohy
  });
}

async function main() {
  const url = String(process.env.LAUTOMATION_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.LAUTOMATION_KEY || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !key) {
    console.log('SBER neni co cist: chybi LAUTOMATION_URL nebo LAUTOMATION_KEY, bez nich se na sit nesaha.');
    process.exit(0);
  }
  let navrh;
  try {
    navrh = await sber({ url: url, key: key });
  } catch (e) {
    if (e && e.sit) {
      console.log('SBER projekt nedosazitelny, koncim kodem 1.');
      process.exit(1);
    }
    if (e && e.status === 404) {
      console.log('SBER tabulka v projektu neni (404), koncim kodem 1.');
      process.exit(1);
    }
    console.log('SBER spadl: ' + String((e && e.zprava) || (e && e.status) || e));
    process.exit(1);
  }
  const cil = path.join(__dirname, 'data', 'navrh.json');
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  fs.writeFileSync(cil, JSON.stringify(navrh, null, 2) + '\n');
  console.log('SBER hotovo: ' + cil);
}

if (require.main === module) main();

module.exports = { sloz: sloz, klicUctu: klicUctu, jeChyba: jeChyba };
