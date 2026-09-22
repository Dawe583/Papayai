/* Lov hledani, krok 3: zapis.
 *
 * Overi davku a teprve pak ji zapise do vlastnich tabulek li_companies
 * a li_leads. Kdyz overeni neprojde, nezapisuje se nic, nikam, a skript
 * konci nenulovym kodem.
 *
 * Pise se JEN TEHDY, kdyz jsou nastavene obe promenne prostredi
 * HUNT_SUPABASE_URL a HUNT_SUPABASE_KLIC (tajny klic, jen prostredi
 * behu, nikdy repozitar). Bez nich se overi davka a skonci nulou.
 *
 * DEDUPLIKACE PRED ZAPISEM. Co uz v databazi je, se nevklada znovu:
 * firmy podle (name_norm, zeme, segment), lide podle linkedin_url.
 * Unikatni indexy to jisti i na strane databaze; tohle cteni setri
 * zapisy a log rika, kolik ceho skutecne pribylo.
 *
 * VYRAZENE FIRMY SE UKLADAJI TAKY (s duvodem). Pristi tyden je hledani
 * nehleda a nevyrazuje znovu: bez toho by se pulka behu tocila na
 * firmach, o kterych uz je rozhodnuto.
 *
 * Pouziti:  node lihunt/zapis.js [zdroj]
 *
 * Overeni je tady schvalne znovu, i kdyz se da pustit i samostatne jako
 * overit.js. Zapis je posledni misto, kde se da cokoli zastavit. */

'use strict';

const fs = require('fs');
const path = require('path');
const { over } = require('./overit');

function normaNazvu(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\b(sro|a\.s\.|as|spol|spol\.|s r o)\b/g, '')
    .replace(/\s+/g, ' ').trim();
}

function liId(prefix) {
  return String(prefix) + Date.now().toString(36) +
    Math.floor(Math.random() * 900 + 100);
}

async function dotaz(url, key, cesta, volba) {
  let r;
  try {
    r = await fetch(url + cesta, Object.assign({
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json'
      }
    }, volba || {}));
  } catch (e) {
    throw { sit: true };
  }
  let json = null;
  try {
    json = await r.json();
  } catch (e) {
    json = null;
  }
  if (r.status >= 400) throw { status: r.status, telo: json };
  return json;
}

async function stavajici(url, key) {
  const firmy = await dotaz(url, key,
    '/rest/v1/li_companies?select=id,name_norm,country,segment&limit=5000');
  const lide = await dotaz(url, key,
    '/rest/v1/li_leads?select=linkedin_url&limit=5000');
  const znamFirmy = {};
  (Array.isArray(firmy) ? firmy : []).forEach(function (f) {
    if (f) znamFirmy[f.name_norm + '|' + f.country + '|' + f.segment] = f.id;
  });
  const znameProfily = {};
  (Array.isArray(lide) ? lide : []).forEach(function (l) {
    const u = String((l && l.linkedin_url) || '').trim().toLowerCase();
    if (u) znameProfily[u] = true;
  });
  return { firmy: znamFirmy, profily: znameProfily };
}

async function vloz(url, key, tabulka, radky) {
  const VELIKOST = 100;
  for (let i = 0; i < radky.length; i += VELIKOST) {
    await dotaz(url, key, '/rest/v1/' + tabulka, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(radky.slice(i, i + VELIKOST))
    });
  }
}

async function main() {
  const zdroj = process.argv[2] ||
    path.join(__dirname, 'data', 'davka.json');
  let davka;
  try {
    davka = JSON.parse(fs.readFileSync(zdroj, 'utf8'));
  } catch (e) {
    console.log('ZAPIS davka neni: ' + zdroj);
    process.exit(2);
  }
  const chyba = over(davka);
  if (chyba) {
    console.log('ZAPIS neprosel overenim: ' + chyba);
    process.exit(1);
  }
  const url = String(process.env.HUNT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.HUNT_SUPABASE_KLIC || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !key) {
    console.log('ZAPIS overeno, neni kam psat: chybi HUNT_SUPABASE_URL nebo HUNT_SUPABASE_KLIC.');
    process.exit(0);
  }
  let zname;
  try {
    zname = await stavajici(url, key);
  } catch (e) {
    console.log('ZAPIS stav databaze se nedal precist, koncim kodem 1.');
    process.exit(1);
  }
  const noveFirmy = [];
  const mapaFirem = {};
  davka.forEach(function (f) {
    const klic = f.nameNorm + '|' + f.zeme + '|' + f.segment;
    if (zname.firmy[klic]) { mapaFirem[klic] = zname.firmy[klic]; return; }
    const id = liId('lc');
    mapaFirem[klic] = id;
    /* Web a audit cestuji v data: strojni prevodnik je tam da i vezme
       bez jedineho radku navic a primy REST je vidi cele. */
    const data = {};
    if (f.website) data.website = f.website;
    if (Array.isArray(f.audit) && f.audit.length) data.audit = f.audit;
    noveFirmy.push({
      id: id, name: f.name, name_norm: f.nameNorm, country: f.zeme,
      segment: f.segment, ico: f.ico || '', nace: f.nace || '',
      region: f.region || '', job_title: f.jobTitle || '',
      job_url: f.jobUrl || '', job_salary_min: f.jobSalaryMin || 0,
      job_posted: f.jobPosted || null, score: f.score || 0,
      excluded: !!f.excluded, excluded_why: f.excludedWhy || '',
      data: data
    });
  });
  const noviLide = [];
  davka.forEach(function (f) {
    const klic = f.nameNorm + '|' + f.zeme + '|' + f.segment;
    const companyId = mapaFirem[klic];
    if (!companyId) return;
    (f.lide || []).forEach(function (c) {
      const profil = String(c.linkedinUrl || '').trim().toLowerCase();
      if (profil && zname.profily[profil]) return;
      if (profil) zname.profily[profil] = true;
      noviLide.push({
        id: liId('ll'), company_id: companyId,
        full_name: c.jmeno || '', title: c.funkce || '',
        linkedin_url: c.linkedinUrl || null, xray_url: c.xrayUrl || '',
        stage: 'NEW', variant: 'A',
        profile_needs_review: !c.linkedinUrl
      });
    });
  });
  try {
    if (noveFirmy.length) await vloz(url, key, 'li_companies', noveFirmy);
    if (noviLide.length) await vloz(url, key, 'li_leads', noviLide);
  } catch (e) {
    console.log('ZAPIS vlozeni selhalo, koncim kodem 1.');
    process.exit(1);
  }
  /* Spotreba placenych zdroju do li_search_usage: mesicni strop se
     hlida souctem, ne odhadem. Jeden radek za dotaz, ucet prazdny
     (spolecny lov). Serper i Places, kazdy svuj zdroj. */
  try {
    const spotreba = JSON.parse(fs.readFileSync(
      path.join(path.dirname(zdroj), 'spotreba.json'), 'utf8'));
    const radky = [];
    [['serper', spotreba.serper], ['places', spotreba.places]].forEach(function (par) {
      const pocet = Math.max(0, Math.min(2000, Math.round(Number(par[1]) || 0)));
      for (let i = 0; i < pocet; i++) {
        radky.push({ source: par[0], month: String(spotreba.mesic) });
      }
    });
    if (radky.length && spotreba.mesic) {
      await vloz(url, key, 'li_search_usage', radky);
      console.log('ZAPIS spotreba: radku ' + radky.length + ' za ' + spotreba.mesic + '.');
    }
  } catch (e) { /* bez spotreby se davka stejne zapsala */ }
  console.log('ZAPIS hotovo: firem ' + noveFirmy.length + ', lidi ' + noviLide.length + '.');
}

if (require.main === module) main();

module.exports = { normaNazvu: normaNazvu };
