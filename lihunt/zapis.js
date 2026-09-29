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
/* Cteni sluzebniho klice je v lihunt/klic.js, sdilene s hunterem a edge
 * funkci. Supabase do konce roku 2026 nahradí klic HUNT_SUPABASE_KLIC
 * kratkym retezcem sb_secret_, ktery neni JWT a musi jet jen v hlavicce
 * apikey. Starý klíč je JWT, a proto musí jet v obou. Rozhodnout to tady
 * znovu by byla druhá kopie pravidla, která by časem odešla jinak. */
const { klic, hlavicky, SLOVNIK } = require('./klic');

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

/* KOLIK JESTE ZAPISAT. spotreba.json nese soucet za mesic a pole
   `odvedeno`, ktere rika, kolik z toho sber uz rezervoval pred
   dotazem. Zapisuje se rozdil, jinak by se kazdy placeny dotaz
   zapsal dvakrat.

   Chybi-li `odvedeno` (beh pred touto opravou, nebo suchy beh bez
   HUNT_SUPABASE_*), je to nula a zapisuje se cely soucet, aby se
   spotreba nikdy neztratila. Zbytek nesmi byt zaporny ani vetsi
   nez 2000 na zdroj, coz je strop jednoho radku v tabulce.

   Ciste, bez sitě a bez souboru, aby to slo otestovat. */
function rozdilZapisu(spotreba) {
  const odvedeno = (spotreba && spotreba.odvedeno) || {serper: 0, places: 0};
  const pocet = function (x) {
    return Math.max(0, Math.min(2000, Math.round(Number(x) || 0)));
  };
  return {
    serper: Math.max(0, pocet(spotreba.serper) - pocet(odvedeno.serper)),
    places: Math.max(0, pocet(spotreba.places) - pocet(odvedeno.places))
  };
}

async function dotaz(url, klic, cesta, volba) {
  let r;
  try {
    r = await fetch(url + cesta, Object.assign({
      /* hlavicky() vi, jestli je klic JWT (stary service_role, musi jet
         v obou hlavickach) nebo ne (novy sb_secret_, jen v apikey).
         Volalo se to drivejsi rucne a pri novem klici by to poslalo
         Bearer, ktery server odmitne. */
      headers: hlavicky(klic),
      /* Timeout 25 s. Stejna hodnota jako sber.js:343 a
         public-http.js:145, kde je to taky nejvyssi pripustny strop
         celeho Lovce, takze sem nejde lepsi. Proc tady: dotaz() je
         jedine uzel, kterym zapis chodi k Supabase, a bezi na kadleci
         i bez site. Bez rizeni by neodpovidajici databaze drzela proces
         az do konce behu a nic by o tom nesvedcilo; vyprselo = spadne
         do catch, ktery pise duvod a konci kodem 1. */
      signal: AbortSignal.timeout(25000)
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

async function stavajici(url, klic) {
  const firmy = await dotaz(url, klic,
    '/rest/v1/li_companies?select=id,name_norm,country,segment&limit=5000');
  const lide = await dotaz(url, klic,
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

async function vloz(url, klic, tabulka, radky) {
  const VELIKOST = 100;
  for (let i = 0; i < radky.length; i += VELIKOST) {
    await dotaz(url, klic, '/rest/v1/' + tabulka, {
      method: 'POST',
      /* Hlavicky klicu nesmely byt vypisany znovu. Object.assign v dotaz()
         slouci presne tohle, takze by klic v druhem hlavickovem objektu
         prestal existovat a vloz by sel bez nej. */
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(radky.slice(i, i + VELIKOST))
    });
  }
}

/* Serverova funkce misto vlozu do tabulky. Je to jedina cesta,
   kterou vi, ze prochazi strop. */
async function rpc(url, klic, jmeno, args) {
  return dotaz(url, klic, '/rest/v1/rpc/' + jmeno, {
    method: 'POST',
    body: JSON.stringify(args)
  });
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
  /* Bez klice se pise do prazdna a konci nulou, jako dosud: suchy beh musi
   * zustat suchy a nesmi spadnout jen proto, ze ho nikdo nenastavil.
   * Promenna se uz necte primo, protoze vedle HUNT_SUPABASE_KLIC umi
   * cteni vzit i novy sb_secret_ ze SUPABASE_SECRET_KEYS, a Lov tak
   * prezije prechod bez zmeny v tomto souboru. */
  const k = klic(process.env);
  if (!/^https:\/\/[^/]+/i.test(url) || !k.klic) {
    console.log('ZAPIS overeno, neni kam psat: chybi HUNT_SUPABASE_URL nebo klic Supabase (' +
      SLOVNIK + ' nebo HUNT_SUPABASE_KLIC).');
    process.exit(0);
  }
  let zname;
  try {
    zname = await stavajici(url, k);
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
    if (noveFirmy.length) await vloz(url, k, 'li_companies', noveFirmy);
    if (noviLide.length) await vloz(url, k, 'li_leads', noviLide);
  } catch (e) {
    console.log('ZAPIS vlozeni selhalo, koncim kodem 1.');
    process.exit(1);
  }
  /* Spotreba placenych zdroju. Jde skrz
     public.li_record_search_usage, ne vlozem do tabulky: mesicni
     strop se dnes hlida v databazi, ne v tomhle souboru, a
     klient bezi na service_role, ktery RLS obchazi, takze
     kontrola tady by byla obejitelná. Ucet je prazdny (spolecny
     beh z prikazove radky), serper i places maji kazdy svuj
     zdroj a radek nese az 100 kreditu, takze soucet jde po
     kouscich.

     JEN ROZDIL. Kdyz sber bezel s HUNT_SUPABASE_* rezervoval kazdy
     placeny dotaz jeste pred nim (lihunt/sber.js, rezervaceZRadky),
     ucetnictvi uz v tabulce je a zapsat ho jeste jednou by byl
     dvojnásobek. spotreba.json proto nese pole `odvedeno` a tady se
     odecte. Chybi-li (beh pred touto opravou, nebo suchy beh bez
     klicu), je to nula a zapise se cely soucet, jako drive.

     Kdyz strop odmitne, je to chyba behu, ne ticho: penize u
     placeneho zdroje muzou byt u placeneho zdroje uz venku a ucetni
     zaznam o nich nesmi chybet. */
  let spotreba = null;
  try {
    spotreba = JSON.parse(fs.readFileSync(
      path.join(path.dirname(zdroj), 'spotreba.json'), 'utf8'));
  } catch (e) { /* davka bez sberu nema spotrebu, to neni chyba */ }
  if (spotreba && spotreba.mesic) {
    const zbyvaNaZdroj = rozdilZapisu(spotreba);
    const zdroje = [['serper', zbyvaNaZdroj.serper], ['places', zbyvaNaZdroj.places]];
    let zapsano = 0;
    const celkem = zbyvaNaZdroj.serper + zbyvaNaZdroj.places;
    if (celkem === 0) {
      console.log('ZAPIS spotreba: sber si rezervoval vse pred dotazem, ' +
        'zapisuje 0 kreditu navic (mesic ' + spotreba.mesic + ').');
    }
    try {
      for (let d = 0; d < zdroje.length; d++) {
        let zbyva = zdroje[d][1];
        while (zbyva > 0) {
          const kus = Math.min(100, zbyva);
          const vLimitu = await rpc(url, k, 'li_record_search_usage', {
            usage_account: null,
            usage_source: zdroje[d][0],
            usage_month: String(spotreba.mesic),
            usage_credits: kus
          });
          zapsano += kus;
          zbyva -= kus;
          console.log('ZAPIS spotreba ' + zdroje[d][0] + ': ' + kus +
            ' kreditu, v mesicním limitu zbývá ' + vLimitu + '.');
        }
      }
    } catch (e) {
      console.log('ZAPIS spotreba za ' + spotreba.mesic + ' odmitnuta na ' +
        (celkem - zapsano) + ' kreditu: ' +
        String((e && e.telo && e.telo.message) || (e && e.message) || e));
      console.log('ZAPIS penize u placeneho zdroje uz jsou, ucetní zaznam ne. ' +
        'Zvedni li_settings.linkedin_search_monthly a beh zopakuj.');
      process.exit(1);
    }
  }
  console.log('ZAPIS hotovo: firem ' + noveFirmy.length + ', lidi ' + noviLide.length + '.');
}

if (require.main === module) main();

module.exports = { normaNazvu: normaNazvu, rozdilZapisu: rozdilZapisu };
