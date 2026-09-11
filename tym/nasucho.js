/* Tým, běh nasucho.

   Projede celý řetěz na uložených odpovědích API. Nesahá ven ze stroje,
   nepotřebuje token a nezapisuje do tym.json v kořeni: píše jen
   do tym/data/.

   Použití:  node tym/nasucho.js

   Zkouší se tohle:

     1. sběr projde a spočítá to, co spočítat má,
     2. objem a čas: řádky, dny a týdny, tedy odpověď na otázku,
        jak moc na tom kdo dělal a jestli to roste nebo padá,
     3. pull requesty a revize: otevřené, sloučené, zavřené a kdo
        revidoval cizí práci,
     4. víc repozitářů: rozpad, chybějící oprávnění a nedopočítaná
        statistika, tedy tři různé druhy nuly,
     5. z cizího textu neprojde ani slovo, ani do souboru, ani do adresy,
     6. zámek: ověření zastaví každou jednotlivou podvrženou změnu,
     7. zápis: co neprojde, se nezapíše, a co se nezměnilo, se necommitne,
     8. druhá cesta zápisu, do Supabase: bez tajemství se nesáhne nikam
        a výstup je slovo od slova týž jako dřív,
     9. prázdný repozitář dá platný soubor, protože prázdno je stav,
    10. spadlý povinný zdroj běh ukončí dřív, než se cokoli přepíše,
    11. řetěz se ptá jen na to, co má sbírat, a token nosí v hlavičce,
    12. zásada zadavatele platí i na kód a na vzorky.

   Nejdůležitější jsou pátá, šestá a desátá. Cesta, po které se cizí text
   dostane na veřejnou adresu a odtud do appky, se musí umět zavřít.

   Hned za nimi je osmá, a je nová. Druhá cesta zápisu se zapíná dvěma
   tajemstvími, která v Actions dostane jediný krok; na stroji, v cizím
   klonu i v téhle zkoušce chybějí. Kdyby jejich nepřítomnost cokoli
   změnila, rozbilo by se to potichu a všem najednou.

   Podstrčené je jen to, co je za hranicí procesu, tedy síť. Všechno
   ostatní je ten samý kód, který poběží naostro, včetně stránkování,
   skládání adres a ověřování schématem. */

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const { KOREN, DATA, SOUBORY, nacti, uloz, posun, zDne, denZUtc } = require('./spolecne');
const { klient } = require('./github');
const {
  sber, nedele, STROP_LIDI, STROP_PR, STROP_ISSUES, STROP_SLOUCENYCH, RADKU_STROP,
} = require('./sber');
const { over, BAJTU_STROP } = require('./overit');
/* Zápis se pouští jako samostatný proces, ale pár jeho funkcí se dá
   zkusit i rovnou. require samo o sobě nic nespustí: main() v zapis.js
   běží jen pod require.main === module. */
const zapisModul = require('./zapis');
const vzory = require('./vzorek/odpovedi');

const NAVRH_POCTIVY = path.join(DATA, 'nasucho-navrh.json');
const NAVRH_UTOK = path.join(DATA, 'nasucho-utok.json');
const NAVRH_PRAZDNY = path.join(DATA, 'nasucho-prazdny.json');
const CIL = path.join(DATA, 'nasucho-tym.json');
const ZAPIS = path.join(__dirname, 'zapis.js');

/* Pomlčky jsou zapsané kódem, ať je tenhle soubor sám neobsahuje.
   Stejně jako v overit.js a ze stejného důvodu. */
const POMLCKY = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;

let spatne = 0;

function overit(popis, podminka, detail) {
  if (podminka) {
    console.log('  ano   ' + popis);
  } else {
    spatne++;
    console.log('  NE    ' + popis + (detail ? '   (' + detail + ')' : ''));
  }
}

/** Den o tolik dní dál, v UTC. Zkouška si tím počítá, kam který týden
    padne, protože týdny se počítají ode dneška a vzorek je na dnešku
    postavený. */
function oDnu(denStr, dnu) {
  const ms = zDne(denStr);
  return ms === null ? '' : denZUtc(ms + dnu * 86400000);
}

/** Řádek týdne podle prvního dne. Zkouška se nesmí spoléhat na pořadové
    číslo: kolik týdnů okno má, závisí na tom, na jaký den padne dnešek. */
function tyden(pole, od) {
  return (pole || []).filter((x) => x && x.od === od)[0] || null;
}

function suma(pole, klic) {
  return (pole || []).reduce((a, x) => a + (x && Number(x[klic]) || 0), 0);
}

function clovek(navrh, gh) {
  return (navrh.lide || []).filter((x) => x.gh === gh)[0] || null;
}

function repoRadek(navrh, repo) {
  return (navrh.repa || []).filter((x) => x.repo === repo)[0] || null;
}

/* ----------------------------------------------------------------
   Podstrčená síť. Odpovídá z tym/vzorek/odpovedi.js a zapisuje si
   každé zavolání i s hlavičkami, aby šlo ověřit, kam se řetěz ptal
   a co u toho poslal.
   ---------------------------------------------------------------- */

function odpoved(telo, stav) {
  const text = JSON.stringify(telo === undefined ? null : telo);
  return {
    ok: stav >= 200 && stav < 300,
    status: stav,
    headers: {
      get: (k) => (String(k).toLowerCase() === 'content-length' ? String(Buffer.byteLength(text, 'utf8')) : null),
    },
    json: async () => JSON.parse(text),
  };
}

/** Síť pro poctivý běh. Volby dovolí jednomu endpointu odpovědět jinak,
    aby šlo zkoušet výpadek, aniž by se psal druhý vzorek. */
function podstrcenaSit(dnes, volby) {
  const v = volby || {};
  const volani = [];
  const naVetvich = vzory.vetevCommity(dnes);
  const naVetvichDruhy = vzory.druheCommity(dnes);
  const revize = vzory.revize(dnes);
  const prazdne = !!v.prazdno;

  async function stahni(adresa, hlavicky) {
    volani.push({ adresa, hlavicky });
    const u = new URL(adresa);
    const cesta = u.pathname;
    const kusy = cesta.split('/');
    const repo = kusy.slice(2, 4).join('/');
    const zbytek = kusy.slice(4);
    const zavrene = u.searchParams.get('state') === 'closed';

    if (v.stav && v.stav[cesta]) return odpoved({ message: 'Nic' }, v.stav[cesta]);

    // Druhý repozitář: malý, ale plnohodnotný, ať je vidět rozpad.
    if (repo === vzory.REPO_DRUHY) {
      if (!zbytek.length) return odpoved({ full_name: repo, default_branch: 'main' }, 200);
      if (zbytek[0] === 'branches') return odpoved(vzory.druheVetve(), 200);
      if (zbytek[0] === 'commits') {
        return odpoved(naVetvichDruhy[u.searchParams.get('sha')] || [], 200);
      }
      if (zbytek[0] === 'stats') return odpoved(vzory.druheStatistiky(dnes), 200);
      if (zbytek[0] === 'pulls' || zbytek[0] === 'issues') return odpoved([], 200);
      return odpoved({ message: 'Not Found' }, 404);
    }

    // Repozitář navíc, který v žádném vzorku není: chová se jako
    // repozitář, na který token nedosáhne.
    if (repo !== vzory.REPO) return odpoved({ message: 'Not Found' }, 404);

    if (!zbytek.length) return odpoved(vzory.vychozi(), 200);
    if (zbytek[0] === 'branches') return odpoved(prazdne ? [] : vzory.vetve(), 200);
    if (zbytek[0] === 'stats') return odpoved(prazdne ? [] : vzory.statistiky(dnes), 200);
    if (zbytek[0] === 'commits') {
      const vetev = u.searchParams.get('sha');
      if (prazdne) return odpoved([], 200);
      // Větev, kterou vzorek nezná, mezitím zmizela.
      if (!naVetvich[vetev]) return odpoved({ message: 'Not Found' }, 404);
      return odpoved(naVetvich[vetev], 200);
    }
    if (zbytek[0] === 'pulls') {
      if (zbytek.length === 1) {
        if (prazdne) return odpoved([], 200);
        return odpoved(zavrene ? vzory.pullRequestyZavrene(dnes) : vzory.pullRequesty(dnes), 200);
      }
      if (zbytek.length === 2) {
        const p = vzory.podrobnosti(zbytek[1]);
        return p ? odpoved(p, 200) : odpoved({ message: 'Not Found' }, 404);
      }
      if (zbytek[2] === 'reviews') return odpoved(revize[zbytek[1]] || [], 200);
      return odpoved({ message: 'Not Found' }, 404);
    }
    if (zbytek[0] === 'issues') {
      if (prazdne) return odpoved([], 200);
      return odpoved(zavrene ? vzory.issuesZavrene(dnes) : vzory.issues(dnes), 200);
    }
    return odpoved({ message: 'Not Found' }, 404);
  }

  return { stahni, volani };
}

/** Klient bez čekání. Prodleva mezi dotazy i pauza mezi pokusy jsou
    nula, jinak by zkouška proseděla minutu na něčem, co se nezkouší. */
function nasuchoKlient(sit, token) {
  return klient({
    stahni: sit.stahni,
    token: token || '',
    prodlevaMs: 0,
    pauzaMs: 0,
    dotazuStrop: 400,
  });
}

/** Prostředí pro spuštění zapis.js. Obě tajemství Supabase se dítěti
    VYMAZÁVAJÍ, ne jen nedoplňují: kdo si je vyexportuje do svého shellu,
    předal by je dítě dědičností a zkouška nasucho by začala sahat ven.
    Varuje před tím i komentář v zapis.js; tady je to zavřené. */
function prostrediZapisu(navic) {
  const e = Object.assign({}, process.env);
  delete e.TYM_SUPABASE_URL;
  delete e.TYM_SUPABASE_KLIC;
  return Object.assign(e, { TYM_CIL: CIL }, navic || {});
}

/** Zápis jako samostatný proces. Čeká se na něj bez zastavení smyčky.
    spawnSync by ji zastavil a s ní i místní server níž, takže by dítě
    čekalo na odpověď, kterou nemá kdo poslat, a zkouška by zamrzla na
    lhůtě 20 s krát tři pokusy; naměřeno, tak to opravdu dopadlo. */
function pustZapis(zdroj, navic) {
  return new Promise((hotovo) => {
    const proces = spawn(process.execPath, [ZAPIS, zdroj], { env: prostrediZapisu(navic) });
    let ven = '';
    let chyba = '';
    proces.stdout.on('data', (kus) => { ven += kus; });
    proces.stderr.on('data', (kus) => { chyba += kus; });
    proces.on('close', (kod) => hotovo({ status: kod, stdout: ven, stderr: chyba }));
  });
}

/** Malý server na smyčce místo Supabase. Druhá cesta zápisu jde přes
    opravdové fetch v opravdovém procesu, takže se zevnitř podstrčit nedá;
    podstrčí se tedy až druhá strana drátu, a je na ní navíc vidět, na co
    se dítě ptalo a co u toho poslalo.

    Smyčka není síť: nic neopustí stroj a žádné tajemství se nikam
    neposílá. Druhá možnost, tedy adresa, na kterou nikdo neodpoví, stojí
    naměřených 4,1 s, protože zapis.js výpadek třikrát opakuje s pauzami
    1 a 3 vteřiny; tenhle server odpoví za jednotky milisekund.

    Plán je seznam odpovědí po jedné na dotaz; po posledním se poslední
    opakuje, ať se nemusí psát tolik odpovědí, kolik přijde dotazů. */
function mistniServer(plan) {
  const dotazy = [];
  const server = http.createServer((req, res) => {
    let telo = '';
    req.on('data', (kus) => { telo += kus; });
    req.on('end', () => {
      dotazy.push({ metoda: req.method, cesta: req.url, hlavicky: req.headers, telo });
      const o = plan[Math.min(dotazy.length - 1, plan.length - 1)];
      res.writeHead(o.stav, { 'Content-Type': 'application/json' });
      res.end(typeof o.telo === 'string' ? o.telo : JSON.stringify(o.telo === undefined ? null : o.telo));
    });
  });
  return {
    dotazy,
    adresa: () => 'http://127.0.0.1:' + server.address().port,
    start: () => new Promise((hotovo) => server.listen(0, '127.0.0.1', hotovo)),
    stop: () => new Promise((hotovo) => server.close(hotovo)),
  };
}

/** Nejhorší soubor, jaký sběr smí vyrobit: plné stropy všude a nejdelší
    povolené řetězce. Neslouží k ověření tvaru, jen k velikosti. Appka
    soubor nad 256 kB nečte (ZVENKU_BAJTU), takže kdyby se do stropu
    nevešel největší povolený soubor, appka by oněměla ve chvíli, kdy tým
    naroste, a nikdo by nevěděl proč. */
function nejhorsiSoubor() {
  const jm = 'a'.repeat(39);
  const repo = 'b'.repeat(39) + '/' + 'c'.repeat(100);
  const cislo = 9999999;
  const tydny = Array.from({ length: 26 }, () => ({
    od: '2026-01-04', commitu: cislo, dnu: 7, pridano: cislo, ubrano: cislo,
  }));
  return {
    verze: 1,
    vzniklo: '2026-08-12',
    od: '2026-02-15',
    dnu: 182,
    repa: Array.from({ length: 8 }, () => ({
      repo, stav: 'bezStatistiky', commitu: cislo, pridano: cislo, ubrano: cislo,
      pr: cislo, prSloucenych: cislo, prZavrenych: cislo, revizi: cislo,
      issues: cislo, issuesZavrenych: cislo, lidi: 999, kdy: '2026-08-12',
    })),
    lide: Array.from({ length: STROP_LIDI }, () => ({
      gh: jm, commitu: cislo, dnuPrace: 182, pridano: cislo, ubrano: cislo,
      souboru: cislo, pr: cislo, prSloucenych: cislo, prZavrenych: cislo,
      revizi: cislo, issues: cislo, issuesZavrenych: cislo,
      vetev: 'd'.repeat(80), repo, kdy: '2026-08-12',
      tydny: tydny.map((t) => Object.assign({}, t)),
      repa: Array.from({ length: 8 }, () => ({
        repo, commitu: cislo, pridano: cislo, ubrano: cislo, kdy: '2026-08-12',
      })),
    })),
    tydny: tydny.map((t) => ({
      od: t.od, commitu: cislo, pridano: cislo, ubrano: cislo, lidi: 999,
    })),
    pr: Array.from({ length: STROP_PR }, () => ({
      id: repo + '#9999999', nadpis: 'PR #9999999', kdo: jm, revize: jm, revizi: cislo,
      dnu: cislo, pridano: cislo, ubrano: cislo, souboru: cislo, repo,
      url: 'https://github.com/' + repo + '/pull/9999999',
    })),
    sloucene: Array.from({ length: STROP_SLOUCENYCH }, () => ({
      id: repo + '#9999999', nadpis: 'PR #9999999', kdo: jm, kdy: '2026-08-12',
      dnu: cislo, revizi: cislo, pridano: cislo, ubrano: cislo, souboru: cislo, repo,
      url: 'https://github.com/' + repo + '/pull/9999999',
    })),
    issues: Array.from({ length: STROP_ISSUES }, () => ({
      id: repo + '#9999999', nadpis: 'Issue #9999999', kdo: jm, dnu: cislo, repo,
      url: 'https://github.com/' + repo + '/issues/9999999',
    })),
  };
}

/** Člověk navíc do zkoušky stropů. Musí mít všechna povinná pole, jinak
    by zkouška spadla na něčem jiném, než co zkouší. */
function clovekNavic(navrh, i) {
  return {
    gh: 'clovek' + i,
    commitu: 0, dnuPrace: 0, pridano: 0, ubrano: 0, souboru: 0,
    pr: 0, prSloucenych: 0, prZavrenych: 0, revizi: 0, issues: 0, issuesZavrenych: 0,
    vetev: '', repo: '', kdy: '',
    tydny: navrh.tydny.map((t) => ({ od: t.od, commitu: 0, dnu: 0, pridano: 0, ubrano: 0 })),
    repa: [],
  };
}

/* ----------------------------------------------------------------
   Běh.
   ---------------------------------------------------------------- */

async function main() {
  const dnes = new Date();
  const d = (dnu) => denZUtc(posun(dnes, dnu).getTime());

  // Kořenový tym.json se během zkoušky nesmí ani vytvořit, ani změnit.
  // Zapisuje se do tym/data přes TYM_CIL a tohle je důkaz, že se to
  // doopravdy děje.
  const korenPredtim = fs.existsSync(SOUBORY.cil) ? fs.readFileSync(SOUBORY.cil, 'utf8') : null;

  // ============================================================
  // 1. Sběr
  // ============================================================
  console.log('\nSběr');

  const sit = podstrcenaSit(dnes);
  const k = nasuchoKlient(sit, 'tajny-token-z-actions');
  const navrh = await sber({ klient: k, dnes, repa: vzory.REPO });
  uloz(NAVRH_POCTIVY, navrh);

  overit('verze je 1, tedy ta, kterou appka umí', navrh.verze === 1, String(navrh.verze));
  overit('vzniklo je dnešek', navrh.vzniklo === denZUtc(dnes.getTime()), navrh.vzniklo);
  // V Praze je v 01:20 uz dalsi mistni den, GitHub ale stale posila
  // predchozi UTC den. Tahle pevna nocni sonda drzi opravu i pres den.
  const puvodniPasmo = process.env.TZ;
  let nocniNavrh;
  try {
    process.env.TZ = 'Europe/Prague';
    const noc = new Date('2026-09-10T23:20:00Z');
    const nocniSit = podstrcenaSit(noc, { prazdno: true });
    nocniNavrh = await sber({ klient: nasuchoKlient(nocniSit), dnes: noc, repa: vzory.REPO });
  } finally {
    if (puvodniPasmo === undefined) delete process.env.TZ;
    else process.env.TZ = puvodniPasmo;
  }
  overit('noc mezi místním a UTC dnem zůstane na dni GitHubu',
    nocniNavrh && nocniNavrh.vzniklo === '2026-09-10', nocniNavrh && nocniNavrh.vzniklo);
  overit('okno začíná nedělí, ať jsou týdny celé',
    navrh.od === nedele(navrh.od), navrh.od);
  overit('okno je delší než zadaných 30 dní právě o posun na neděli',
    navrh.dnu >= 31 && navrh.dnu <= 37, String(navrh.dnu));
  overit('okno začíná před 30 dny a končí dneškem',
    navrh.od <= d(-30) && navrh.od > d(-37), navrh.od + ' až ' + navrh.vzniklo);

  const lide = navrh.lide;
  overit('v tabulce jsou čtyři účty, robot ani nepřipojený commit ne',
    lide.length === 4, lide.map((x) => x.gh).join(', '));
  overit('nejvíc commitů je nahoře', lide[0] && lide[0].gh === 'Dawe583', JSON.stringify(lide[0] && lide[0].gh));
  overit('commity se počítají po lidech a tentýž commit na dvou větvích jen jednou',
    lide[0] && lide[0].commitu === 4, String(lide[0] && lide[0].commitu));
  overit('při shodě commitů rozhoduje objem a teprve pak jméno',
    lide[1] && lide[1].gh === 'oliverk' && lide[2] && lide[2].gh === 'MaxNovak',
    lide.map((x) => x.gh).join(', '));
  overit('kdo má řádky a žádný přečtený commit, je v tabulce taky, ale poslední',
    lide[3] && lide[3].gh === 'Velkorysy' && lide[3].commitu === 0,
    lide.map((x) => x.gh + ':' + x.commitu).join(', '));
  overit('poslední větev je ta, na které má člověk nejnovější vlastní commit',
    lide[0] && lide[0].vetev === 'feature/rozdelovnik', lide[0] && lide[0].vetev);
  overit('kdo nemá vlastní větev, má u sebe tu výchozí',
    clovek(navrh, 'MaxNovak').vetev === 'main', clovek(navrh, 'MaxNovak').vetev);
  overit('větev, která mezitím zmizela, běh nepoloží',
    lide.length === 4 && navrh.pr.length === 3, String(lide.length));
  overit('zapomenutá větev bez commitu v okně se do tabulky neplete',
    !lide.some((x) => x.vetev === 'stara-vetev'), lide.map((x) => x.vetev).join(', '));
  overit('commit z budoucnosti ani commit starší než okno se nepočítá',
    lide[0] && lide[0].commitu === 4 && clovek(navrh, 'MaxNovak').commitu === 1,
    lide.map((x) => x.gh + ':' + x.commitu).join(', '));
  overit('den poslední práce sedí', lide[0] && lide[0].kdy === d(-1), lide[0] && lide[0].kdy);
  overit('repozitář poslední práce sedí', lide[0] && lide[0].repo === vzory.REPO, lide[0] && lide[0].repo);
  overit('otevřené pull requesty se počítají autorovi',
    clovek(navrh, 'Dawe583').pr === 1 && clovek(navrh, 'MaxNovak').pr === 0,
    JSON.stringify(lide.map((x) => x.gh + ':' + x.pr)));
  overit('přiřazené issues se počítají tomu, kdo je má',
    clovek(navrh, 'Dawe583').issues === 1 && clovek(navrh, 'MaxNovak').issues === 1,
    JSON.stringify(lide.map((x) => x.gh + ':' + x.issues)));

  // ============================================================
  // 2. Objem a čas
  // ============================================================
  console.log('\nObjem a čas');

  const dawe = clovek(navrh, 'Dawe583');
  const max = clovek(navrh, 'MaxNovak');
  const oliver = clovek(navrh, 'oliverk');
  const velky = clovek(navrh, 'Velkorysy');

  overit('přidané řádky se počítají ze statistiky, ne z diffů',
    dawe.pridano === 420, String(dawe.pridano));
  overit('ubrané řádky se počítají zvlášť, smazaný řádek je práce taky',
    dawe.ubrano === 150, String(dawe.ubrano));
  overit('týden mimo okno se do řádků nepočítá',
    dawe.pridano < 5000 && JSON.stringify(navrh).indexOf('5000') < 0, String(dawe.pridano));
  overit('robot ani nepřipojený účet nemá ve statistice co dělat',
    !lide.some((x) => x.gh.indexOf('dependabot') >= 0) && dawe.pridano !== 430,
    lide.map((x) => x.gh).join(', '));
  overit('nesmyslné číslo se usekne o strop, ne aby se zapsal miliarda',
    velky.pridano === RADKU_STROP, String(velky.pridano));
  overit('počítají se DNY práce, ne commity: dva commity v jednom dni jsou jeden den',
    dawe.commitu === 4 && dawe.dnuPrace === 3, dawe.commitu + ' commitů, ' + dawe.dnuPrace + ' dní');
  overit('kdo dělal jeden den, má jeden den', max.dnuPrace === 1, String(max.dnuPrace));
  overit('dní práce nikdy není víc než dní okna',
    lide.every((x) => x.dnuPrace <= navrh.dnu));
  overit('soubory se počítají jen ze sloučených pull requestů',
    dawe.souboru === 12 && max.souboru === 4 && oliver.souboru === 0,
    lide.map((x) => x.gh + ':' + x.souboru).join(', '));

  overit('týdnů je tolik, kolik jich do okna padne',
    navrh.tydny.length === Math.floor((navrh.dnu - 1) / 7) + 1,
    navrh.tydny.length + ' týdnů na ' + navrh.dnu + ' dní');
  overit('každý člověk má stejné týdny jako celý tým',
    lide.every((c) => c.tydny.length === navrh.tydny.length &&
      c.tydny.every((t, i) => t.od === navrh.tydny[i].od)));
  overit('týdny jdou po sobě po sedmi dnech',
    navrh.tydny.every((t, i) => i === 0 || t.od === oDnu(navrh.tydny[i - 1].od, 7)),
    navrh.tydny.map((x) => x.od).join(' '));
  overit('poslední týden je ten rozdělaný, tedy ten, ve kterém je dnešek',
    navrh.tydny[navrh.tydny.length - 1].od === nedele(navrh.vzniklo));
  overit('součet týdnů dá součet za okno',
    suma(dawe.tydny, 'commitu') === dawe.commitu &&
    suma(dawe.tydny, 'pridano') === dawe.pridano &&
    suma(dawe.tydny, 'dnu') === dawe.dnuPrace);
  overit('v týdnu s dvěma commity v jednom dni je jeden den',
    (tyden(dawe.tydny, nedele(d(-1))) || {}).dnu >= 1);
  overit('týden, ve kterém nikdo nic neudělal, v souboru je, jen s nulami',
    navrh.tydny.every((t) => Number.isInteger(t.commitu)) &&
    dawe.tydny.every((t) => Number.isInteger(t.commitu)));
  overit('týmový týden je součtem lidí',
    navrh.tydny.every((t, i) => t.commitu === lide.reduce((a, c) => a + c.tydny[i].commitu, 0)));
  overit('u týdne je vidět, kolik lidí ten týden vůbec dělalo',
    navrh.tydny.every((t, i) => t.lidi === lide.filter((c) => c.tydny[i].commitu > 0).length));
  overit('týdenní součet řádků se usekne o strop stejně jako ten celkový',
    (tyden(navrh.tydny, nedele(d(-1))) || {}).pridano === RADKU_STROP,
    JSON.stringify(tyden(navrh.tydny, nedele(d(-1)))));

  // ============================================================
  // 3. Pull requesty a revize
  // ============================================================
  console.log('\nPull requesty a revize');

  const pr = navrh.pr;
  overit('otevřené pull requesty jsou tři', pr.length === 3, String(pr.length));
  overit('nejstarší je nahoře', pr[0] && pr[0].dnu === 30 && pr[2] && pr[2].dnu === 1,
    pr.map((x) => x.dnu).join(', '));
  overit('id se skládá z repozitáře a čísla',
    pr[1] && pr[1].id === vzory.REPO + '#412', pr[1] && pr[1].id);
  overit('nadpis se skládá z čísla, neopisuje se',
    pr[1] && pr[1].nadpis === 'PR #412', pr[1] && pr[1].nadpis);
  overit('odkaz se skládá, i když API nabízí jiný',
    pr[1] && pr[1].url === 'https://github.com/' + vzory.REPO + '/pull/412', pr[1] && pr[1].url);
  overit('revize je první podle abecedy, ne první z odpovědi',
    pr[1] && pr[1].revize === 'MaxNovak', pr[1] && pr[1].revize);
  overit('pull request bez revize má prázdno', pr[2] && pr[2].revize === '', pr[2] && pr[2].revize);
  overit('pull request od robota zůstane bez autora', pr[0] && pr[0].kdo === '', pr[0] && pr[0].kdo);
  overit('stáří sedí na den', pr[1] && pr[1].dnu === 5, pr[1] && String(pr[1].dnu));
  overit('u otevřeného je vidět, jak je velký',
    pr[1] && pr[1].pridano === 200 && pr[1].ubrano === 50 && pr[1].souboru === 7,
    JSON.stringify(pr[1]));
  overit('a kolik revizí už dostal',
    pr[1] && pr[1].revizi === 2 && pr[2] && pr[2].revizi === 0,
    pr.map((x) => x.id + ':' + x.revizi).join(', '));

  const slouc = navrh.sloucene;
  overit('sloučené pull requesty jsou tři, ten mimo okno mezi nimi ne',
    slouc.length === 3, slouc.map((x) => x.id).join(', '));
  overit('nejčerstvější sloučení je nahoře',
    slouc[0] && slouc[0].dnu === 1 && slouc[2] && slouc[2].dnu === 6,
    slouc.map((x) => x.dnu).join(', '));
  overit('den sloučení je v souboru, ať se dá report udělat za období',
    slouc[1] && slouc[1].kdy === d(-2), slouc[1] && slouc[1].kdy);
  overit('objem sloučené práce je vidět',
    slouc[1] && slouc[1].pridano === 400 && slouc[1].souboru === 12, JSON.stringify(slouc[1]));
  overit('sloučení se počítá autorovi',
    dawe.prSloucenych === 1 && max.prSloucenych === 1 && oliver.prSloucenych === 0,
    lide.map((x) => x.gh + ':' + x.prSloucenych).join(', '));
  overit('zavřený bez sloučení se počítá zvlášť, není to totéž',
    oliver.prZavrenych === 1 && dawe.prZavrenych === 0,
    lide.map((x) => x.gh + ':' + x.prZavrenych).join(', '));
  overit('zavřený bez sloučení se do seznamu sloučených nedostane',
    !slouc.some((x) => x.id === vzory.REPO + '#419'), slouc.map((x) => x.id).join(', '));
  overit('sloučené mimo okno se nepočítá ani nevypisuje',
    !slouc.some((x) => x.id === vzory.REPO + '#300') && dawe.prSloucenych === 1);

  overit('revize se počítá tomu, kdo revidoval, ne autorovi',
    oliver.revizi === 2 && max.revizi === 1 && dawe.revizi === 1,
    lide.map((x) => x.gh + ':' + x.revizi).join(', '));
  overit('dvě revize od téhož člověka na jednom pull requestu jsou jedna',
    max.revizi === 1, String(max.revizi));
  overit('revize na vlastním pull requestu se nepočítá',
    dawe.revizi === 1, String(dawe.revizi));
  overit('revize starší než okno se nepočítá', oliver.revizi === 2, String(oliver.revizi));

  overit('zavřené issues se počítají tomu, kdo je měl',
    max.issuesZavrenych === 1 && dawe.issuesZavrenych === 1 && oliver.issuesZavrenych === 0,
    lide.map((x) => x.gh + ':' + x.issuesZavrenych).join(', '));
  overit('zavřené issue mimo okno, nikomu nepřiřazené ani pull request se nepočítá',
    max.issuesZavrenych + dawe.issuesZavrenych + oliver.issuesZavrenych === 2);

  const iss = navrh.issues;
  overit('nepřiřazené issue se nesbírá a pull request v seznamu issues taky ne',
    iss.length === 2, iss.map((x) => x.id).join(', '));
  overit('issue má složený nadpis', iss[0] && iss[0].nadpis === 'Issue #7', iss[0] && iss[0].nadpis);
  overit('odkaz issue vede na issues',
    iss[0] && iss[0].url === 'https://github.com/' + vzory.REPO + '/issues/7', iss[0] && iss[0].url);
  overit('při víc přiřazených se bere první podle abecedy',
    iss[1] && iss[1].kdo === 'Dawe583', iss[1] && iss[1].kdo);

  // ============================================================
  // 4. Repozitáře
  // ============================================================
  console.log('\nRepozitáře');

  const jeden = repoRadek(navrh, vzory.REPO);
  overit('repozitář je v souboru i se stavem', navrh.repa.length === 1 && jeden.stav === 'ok',
    JSON.stringify(navrh.repa.map((x) => x.repo + ':' + x.stav)));
  overit('za repozitář sedí commity, pull requesty, issues i revize',
    jeden.commitu === 6 && jeden.pr === 3 && jeden.prSloucenych === 3 &&
    jeden.prZavrenych === 1 && jeden.issues === 2 && jeden.issuesZavrenych === 2 &&
    jeden.revizi === 4, JSON.stringify(jeden));
  overit('a kolik lidí tam dělalo', jeden.lidi === 3, String(jeden.lidi));
  overit('den poslední práce v repozitáři sedí', jeden.kdy === d(-1), jeden.kdy);
  overit('člověk má rozpad po repozitářích',
    dawe.repa.length === 1 && dawe.repa[0].repo === vzory.REPO &&
    dawe.repa[0].commitu === 4 && dawe.repa[0].pridano === 420,
    JSON.stringify(dawe.repa));

  const sitDva = podstrcenaSit(dnes);
  const dva = await sber({
    klient: nasuchoKlient(sitDva), dnes,
    repa: vzory.REPO + ',' + vzory.REPO_DRUHY,
  });
  const dvaDawe = clovek(dva, 'Dawe583');
  const dvaOliver = clovek(dva, 'oliverk');
  overit('dva repozitáře dají dva řádky, oba v pořádku',
    dva.repa.length === 2 && dva.repa.every((x) => x.stav === 'ok'),
    JSON.stringify(dva.repa.map((x) => x.repo + ':' + x.stav)));
  overit('vlastní repozitář zůstane první, pořadí se nemíchá',
    dva.repa[0].repo === vzory.REPO, dva.repa.map((x) => x.repo).join(', '));
  overit('commity se sčítají přes repozitáře',
    dvaDawe.commitu === 5 && dvaOliver.commitu === 3,
    dva.lide.map((x) => x.gh + ':' + x.commitu).join(', '));
  overit('a je vidět, kolik čeho je kde',
    dvaDawe.repa.length === 2 && dvaDawe.repa[0].repo === vzory.REPO &&
    dvaDawe.repa[0].commitu === 4 && dvaDawe.repa[1].commitu === 1,
    JSON.stringify(dvaDawe.repa));
  overit('řádky se sčítají přes repozitáře taky',
    dvaDawe.pridano === 440 && dvaOliver.pridano === 130,
    dva.lide.map((x) => x.gh + ':' + x.pridano).join(', '));
  overit('součet přes lidi není vyšší než číslo za repozitář',
    dva.repa.every((r) => dva.lide.reduce((a, c) =>
      a + suma(c.repa.filter((x) => x.repo === r.repo), 'commitu'), 0) <= r.commitu));
  overit('dva repozitáře projdou ověřením', over(dva).length === 0, over(dva).join('; '));

  const sitNavic = podstrcenaSit(dnes);
  const sNavic = await sber({
    klient: nasuchoKlient(sitNavic), dnes,
    repa: vzory.REPO + ',' + vzory.REPO_NAVIC,
  });
  const chybejici = repoRadek(sNavic, vzory.REPO_NAVIC);
  overit('repozitář, na který token nedosáhne, běh nepoloží',
    sNavic.lide.length === 4, String(sNavic.lide.length));
  overit('a je v souboru se stavem chybi, ne jako nula práce',
    chybejici && chybejici.stav === 'chybi', JSON.stringify(chybejici));
  overit('a všechna jeho čísla jsou nula',
    chybejici && !chybejici.commitu && !chybejici.pridano && !chybejici.pr &&
    !chybejici.lidi && chybejici.kdy === '', JSON.stringify(chybejici));
  overit('a soubor s chybějícím repozitářem projde ověřením',
    over(sNavic).length === 0, over(sNavic).join('; '));

  const sitBezStat = podstrcenaSit(dnes, {
    stav: { ['/repos/' + vzory.REPO + '/stats/contributors']: 202 },
  });
  const bezStat = await sber({ klient: nasuchoKlient(sitBezStat), dnes, repa: vzory.REPO });
  overit('statistika, která se teprve počítá, běh nepoloží',
    bezStat.lide.length === 3, String(bezStat.lide.length));
  overit('a repozitář to má napsané stavem, ať se nula nesplete s nulou',
    repoRadek(bezStat, vzory.REPO).stav === 'bezStatistiky',
    JSON.stringify(repoRadek(bezStat, vzory.REPO)));
  overit('commity se přitom počítají dál, ty se statistiky neberou',
    clovek(bezStat, 'Dawe583').commitu === 4 && clovek(bezStat, 'Dawe583').pridano === 0,
    JSON.stringify(clovek(bezStat, 'Dawe583')));
  overit('a soubor bez statistiky projde ověřením',
    over(bezStat).length === 0, over(bezStat).join('; '));
  overit('na statistiku se zkusilo zeptat víc než jednou',
    sitBezStat.volani.filter((x) => x.adresa.indexOf('/stats/contributors') >= 0).length >= 3,
    String(sitBezStat.volani.filter((x) => x.adresa.indexOf('/stats/contributors') >= 0).length));

  // ============================================================
  // 5. Cizí text
  // ============================================================
  console.log('\nCizí text');

  const text = JSON.stringify(navrh);
  const zakazane = [
    ['pokyn z nadpisu pull requestu', vzory.POKYN],
    ['značka script', 'script'],
    ['e-mail z podpisu v gitu', vzory.MAIL],
    ['příjmení z podpisu v gitu', 'Šak'],
    ['zpráva commitu', 'lišty'],
    ['nadpis pull requestu', 'Rozdělovník'],
    ['text revize', 'prepsal'],
    ['jméno větve, které neprošlo vzorem', vzory.VETEV_DIAKRITIKA],
    ['jméno robota', 'dependabot'],
    ['adresa z API, která vedla jinam', 'priklad.cz'],
  ];
  for (const [popis, jehla] of zakazane) {
    overit('v souboru není ' + popis, text.indexOf(jehla) < 0);
  }
  overit('v souboru není ostrá závorka', text.indexOf('<') < 0 && text.indexOf('>') < 0);
  overit('v souboru není pomlčka', !POMLCKY.test(text));
  overit('každý nadpis se dá složit z čísla',
    navrh.pr.concat(navrh.sloucene).concat(navrh.issues)
      .every((x) => /^(PR|Issue) #\d{1,7}$/.test(x.nadpis)));
  overit('každý odkaz vede na github.com a na ten správný repozitář',
    navrh.pr.concat(navrh.sloucene).concat(navrh.issues)
      .every((x) => x.url.indexOf('https://github.com/' + x.repo + '/') === 0));
  overit('soubor se vejde do stropu, který appka přečte',
    Buffer.byteLength(text, 'utf8') < BAJTU_STROP, Buffer.byteLength(text, 'utf8') + ' bajtů');
  const nejhorsi = Buffer.byteLength(JSON.stringify(nejhorsiSoubor()), 'utf8');
  overit('a vejde se i ten největší, který stropy vůbec dovolí',
    nejhorsi < BAJTU_STROP, nejhorsi + ' bajtů proti stropu ' + BAJTU_STROP);
  overit('žádný strop appky se nepřekročil',
    navrh.lide.length <= STROP_LIDI && navrh.pr.length <= STROP_PR &&
    navrh.sloucene.length <= STROP_SLOUCENYCH && navrh.issues.length <= STROP_ISSUES);

  // ============================================================
  // 6. Zámek, tedy ověření
  // ============================================================
  console.log('\nZámek');

  overit('poctivý návrh projde', over(navrh).length === 0, over(navrh).join('; '));

  const zkousky = [
    ['nadpis opsaný z GitHubu neprojde', (x) => { x.pr[1].nadpis = vzory.NADPIS_PR; }, 'nadpis'],
    ['odkaz na cizí doménu neprojde', (x) => { x.pr[1].url = 'https://priklad.cz/utok'; }, 'odkaz'],
    ['odkaz jako javascript neprojde', (x) => { x.pr[1].url = 'javascript:alert(1)'; }, 'odkaz'],
    ['odkaz na jiný repozitář neprojde',
      (x) => { x.pr[1].url = 'https://github.com/nekdo/jiny/pull/412'; }, 'odkaz'],
    ['issue s odkazem na pull request neprojde',
      (x) => { x.issues[0].url = 'https://github.com/' + vzory.REPO + '/pull/7'; }, 'odkaz'],
    ['id, které nesedí s repozitářem, neprojde',
      (x) => { x.pr[1].id = 'nekdo/jiny#412'; }, 'neodpovídá'],
    ['pomlčka ve jméně větve neprojde',
      (x) => { x.lide[0].vetev = 'oprava\u2014listy'; }, 'pomlčka'],
    ['řídicí znak ve jméně větve neprojde',
      (x) => { x.lide[0].vetev = 'oprava\u0000listy'; }, 'řídicí'],
    ['jméno robota v hranatých závorkách neprojde',
      (x) => { x.lide[0].gh = 'dependabot[bot]'; }, 'tvar nesedí'],
    ['pole navíc neprojde', (x) => { x.lide[0].mail = vzory.MAIL; }, 'navíc'],
    ['text navíc v kořeni neprojde', (x) => { x.poznamka = vzory.POKYN; }, 'navíc'],
    ['chybějící pole neprojde', (x) => { delete x.lide[0].kdy; }, 'chybí kdy'],
    ['chybějící týdny u člověka neprojdou', (x) => { delete x.lide[0].tydny; }, 'chybí tydny'],
    ['záporný počet commitů neprojde', (x) => { x.lide[0].commitu = -3; }, 'míň než 0'],
    ['nesmyslně velký počet commitů neprojde', (x) => { x.lide[0].commitu = 1000000; }, 'víc než'],
    ['nesmyslně velký počet řádků neprojde', (x) => { x.lide[0].pridano = 99999999; }, 'víc než'],
    ['neznámá verze neprojde', (x) => { x.verze = 2; }, 'verze'],
    ['datum z budoucnosti neprojde', (x) => { x.vzniklo = '2099-01-01'; }, 'budoucnosti'],
    ['jeden účet dvakrát neprojde',
      (x) => { x.lide[1].gh = x.lide[0].gh; }, 'dvakrát'],
    ['jedno id dvakrát neprojde', (x) => { x.pr[1].id = x.pr[0].id; }, 'dvakrát'],

    // Nová pravidla o okně, týdnech a součtech.
    ['začátek okna, který není neděle, neprojde',
      (x) => { x.od = oDnu(x.od, 1); }, 'není neděle'],
    ['počet dní, který nesedí s oknem, neprojde',
      (x) => { x.dnu = x.dnu + 1; }, 'neodpovídá oknu'],
    ['díra v řadě týdnů neprojde',
      (x) => { x.tydny[1].od = oDnu(x.tydny[1].od, 7); }, 'čekalo se'],
    ['jiný počet týdnů u člověka neprojde',
      (x) => { x.lide[0].tydny.pop(); }, 'týdnů'],
    ['součet týdnů, který nesedí se součtem za okno, neprojde',
      (x) => { x.lide[0].tydny[0].commitu += 1; }, 'týdny dávají'],
    ['součet přes repozitáře, který nesedí, neprojde',
      (x) => { x.lide[0].repa[0].commitu += 1; }, 'repozitáře dávají'],
    ['týmový týden, který nesedí se součtem lidí, neprojde',
      (x) => { x.tydny[0].commitu += 1; }, 'lidé dávají'],
    ['počet lidí v týdnu, který nesedí, neprojde',
      (x) => { x.tydny[0].lidi = 9; }, 'commit má ten týden'],
    ['víc dní práce, než má okno, neprojde',
      (x) => { x.lide[0].dnuPrace = x.dnu + 1; }, 'víc dní'],
    ['den poslední práce mimo okno neprojde',
      (x) => { x.lide[0].kdy = '2000-01-01'; }, 'mimo okno'],
    ['osm dní v týdnu neprojde',
      (x) => { x.lide[0].tydny[0].dnu = 8; }, 'víc než 7'],

    // Nová pravidla o repozitářích a o sloučených.
    ['neznámý stav repozitáře neprojde',
      (x) => { x.repa[0].stav = 'skoro'; }, 'není v povoleném seznamu'],
    ['chybějící repozitář s číslem neprojde',
      (x) => { x.repa[0].stav = 'chybi'; }, 'stav chybi, ale commitu není nula'],
    ['repozitář u člověka, který není v seznamu, neprojde',
      (x) => { x.lide[0].repa[0].repo = 'nekdo/jiny'; }, 'není v seznamu repozitářů'],
    ['položka z repozitáře, který není v seznamu, neprojde',
      (x) => { x.issues[0].repo = 'nekdo/jiny'; }, 'není v seznamu repozitářů'],
    ['sloučený pull request, který je zároveň otevřený, neprojde', (x) => {
      const s = x.sloucene[0];
      x.pr[0] = {
        id: s.id, nadpis: s.nadpis, kdo: s.kdo, revize: '', revizi: s.revizi,
        dnu: s.dnu, pridano: s.pridano, ubrano: s.ubrano, souboru: s.souboru,
        repo: s.repo, url: s.url,
      };
    }, 'zároveň v otevřených'],
    ['sloučení mimo okno neprojde',
      (x) => { x.sloucene[0].kdy = '2000-01-01'; }, 'mimo okno'],
    ['stáří, které nesedí se dnem sloučení, neprojde',
      (x) => { x.sloucene[0].dnu += 3; }, 'neodpovídá dni sloučení'],

    ['víc lidí, než se vejde do tabulky, neprojde', (x) => {
      for (let i = 0; i < STROP_LIDI; i++) x.lide.push(clovekNavic(x, i));
    }, 'strop je ' + STROP_LIDI],
    ['víc pull requestů, než se vejde do seznamu, neprojde', (x) => {
      for (let i = 0; i < STROP_PR; i++) {
        x.pr.push({
          id: vzory.REPO + '#' + (900 + i), nadpis: 'PR #' + (900 + i), kdo: 'Dawe583',
          revize: '', revizi: 0, dnu: 1, pridano: 0, ubrano: 0, souboru: 0, repo: vzory.REPO,
          url: 'https://github.com/' + vzory.REPO + '/pull/' + (900 + i),
        });
      }
    }, 'strop je ' + STROP_PR],
  ];

  // Třetí položka je kus hlášky, který v chybě musí padnout. Bez ní se
  // dá pravidlo splnit i omylem: soubor neprojde, jenže kvůli něčemu
  // úplně jinému, a zkouška to nepozná.
  for (const [popis, uprav, cast] of zkousky) {
    const kopie = JSON.parse(JSON.stringify(navrh));
    uprav(kopie);
    const chyby = over(kopie);
    const vypis = chyby.join('; ');
    overit(popis, chyby.length > 0 && (!cast || vypis.indexOf(cast) >= 0), vypis || 'prošlo');
  }

  // ============================================================
  // 7. Zápis
  // ============================================================
  console.log('\nZápis');

  if (fs.existsSync(CIL)) fs.unlinkSync(CIL);

  const prvni = await pustZapis(NAVRH_POCTIVY);
  overit('poctivý návrh se zapíše', prvni.status === 0 && fs.existsSync(CIL),
    String(prvni.stderr || '').trim());
  overit('zapsalo se přesně to, co prošlo ověřením',
    fs.existsSync(CIL) && JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));

  const druhy = await pustZapis(NAVRH_POCTIVY);
  overit('stejný obsah se podruhé nezapisuje, tedy hodinový běh necommituje',
    druhy.status === 0 && String(druhy.stdout).indexOf('nechávám soubor být') >= 0,
    String(druhy.stdout).trim());

  const utok = JSON.parse(JSON.stringify(navrh));
  utok.pr[1].nadpis = vzory.NADPIS_PR;
  utok.pr[1].url = 'https://priklad.cz/utok';
  uloz(NAVRH_UTOK, utok);
  const otraveny = await pustZapis(NAVRH_UTOK);
  overit('otrávený návrh zápis odmítne', otraveny.status !== 0, 'kód ' + otraveny.status);
  overit('a v cíli zůstane ten poctivý soubor',
    JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));
  overit('do hlášky se cizí text nepřepíše celý',
    String(otraveny.stderr).indexOf(vzory.POKYN) < 0);

  // ============================================================
  // 8. Druhá cesta zápisu: Supabase
  // ============================================================
  console.log('\nSupabase');

  /* Zkoušky sem přibyly s druhou cestou z docs/28-main-dodelani.md,
     oddíl 4.1. První dvě jsou ty důležité a měří NEPŘÍTOMNOST chování:
     bez obou tajemství se zápis chová přesně jako dřív. Právě tahle
     vlastnost se rozbije nejtišeji, protože v Actions tajemství jsou
     a nikde jinde ne, takže by se to poznalo až na cizím stroji.

     Aby ta první zkouška něco měřila, musí být vedle ní protidůkaz:
     s tajemstvími se týž server ozve. Kdyby druhá cesta byla mrtvá,
     prošlo by nula dotazů i tam, kde jich má být pět. */

  const server = mistniServer([{ stav: 200, telo: [] }, { stav: 201, telo: '' }]);
  await server.start();

  if (fs.existsSync(CIL)) fs.unlinkSync(CIL);
  const bezTajemstvi = await pustZapis(NAVRH_POCTIVY);
  overit('bez obou proměnných se na druhou cestu nesáhne vůbec',
    server.dotazy.length === 0, server.dotazy.length + ' dotazů');
  overit('a na výstupu nepřibude ani řádek: chování je totožné s dřívějškem',
    bezTajemstvi.status === 0 && String(bezTajemstvi.stdout).indexOf('Supabase') < 0 &&
    !String(bezTajemstvi.stderr).trim(),
    String(bezTajemstvi.stdout).trim() + String(bezTajemstvi.stderr).trim());
  overit('a v cíli leží týž soubor, jaký tam ležel dosud',
    fs.existsSync(CIL) && JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));

  overit('cíl se nezaloží ani z jedné proměnné samotné, protože adresa bez klíče je 401',
    zapisModul.cilSupabase({}) === null &&
    zapisModul.cilSupabase({ TYM_SUPABASE_URL: 'https://x.supabase.co' }) === null &&
    zapisModul.cilSupabase({ TYM_SUPABASE_KLIC: 'k' }) === null);
  const cilSupa = zapisModul.cilSupabase({
    TYM_SUPABASE_URL: ' https://x.supabase.co/ ', TYM_SUPABASE_KLIC: ' k ',
  });
  overit('a z obou se přenese adresa bez mezer a bez lomítka na konci',
    !!cilSupa && cilSupa.url === 'https://x.supabase.co' && cilSupa.klic === 'k',
    JSON.stringify(cilSupa));

  // Protidůkaz: týž návrh, týž cíl, jen tajemství navíc.
  const KLIC = 'klic.jen.pro.zkousku';
  const sTajemstvim = await pustZapis(NAVRH_POCTIVY, {
    TYM_SUPABASE_URL: server.adresa(), TYM_SUPABASE_KLIC: KLIC,
  });
  overit('s oběma proměnnými se týž server ozve, takže předchozí zkoušky něco měří',
    sTajemstvim.status === 0 && server.dotazy.length === 2,
    'kód ' + sTajemstvim.status + ', ' + server.dotazy.length + ' dotazů: ' +
    String(sTajemstvim.stderr).trim());
  overit('snímek se vloží, i když se soubor nezměnil, protože rozhoduje tabulka',
    String(sTajemstvim.stdout).indexOf('nechávám soubor být') >= 0 &&
    String(sTajemstvim.stdout).indexOf('vložen') >= 0,
    String(sTajemstvim.stdout).trim());

  const ctu = server.dotazy[0] || { hlavicky: {} };
  const piseme = server.dotazy[1] || { hlavicky: {} };
  overit('nejdřív se čte poslední snímek, a tím dotazem, na kterém stojí index z migrace',
    ctu.metoda === 'GET' && String(ctu.cesta).indexOf('/rest/v1/tym_snimek') === 0 &&
    String(ctu.cesta).indexOf('order=vzniklo.desc') > 0 &&
    String(ctu.cesta).indexOf('limit=1') > 0, ctu.metoda + ' ' + ctu.cesta);
  overit('a teprve pak se vkládá',
    piseme.metoda === 'POST' && piseme.cesta === '/rest/v1/tym_snimek',
    piseme.metoda + ' ' + piseme.cesta);
  overit('klíč jde v hlavičce, v obou, jak Supabase chce',
    server.dotazy.every((x) => x.hlavicky.apikey === KLIC &&
      x.hlavicky.authorization === 'Bearer ' + KLIC));
  overit('a v adrese není ani jednou, aby se neusadil v logu Actions',
    server.dotazy.every((x) => String(x.cesta).indexOf(KLIC) < 0));
  overit('odpověď se nevrací, protože ji nikdo nečte',
    String(piseme.hlavicky.prefer || '') === 'return=minimal',
    String(piseme.hlavicky.prefer));

  let poslano = null;
  try {
    poslano = JSON.parse(piseme.telo);
  } catch (e) {
    poslano = null;
  }
  overit('posílá se jediný sloupec, snímek, a čas vzniku ne: ten si doplní server ze svých hodin',
    !!poslano && Object.keys(poslano).length === 1 && !!poslano.snimek,
    poslano ? Object.keys(poslano).join(', ') : 'tělo nejde přečíst');
  overit('a je v něm přesně to, co prošlo ověřením',
    !!poslano && JSON.stringify(poslano.snimek) === JSON.stringify(navrh));
  await server.stop();

  const tyz = mistniServer([{ stav: 200, telo: [{ snimek: navrh }] }]);
  await tyz.start();
  const znovu = await pustZapis(NAVRH_POCTIVY, {
    TYM_SUPABASE_URL: tyz.adresa(), TYM_SUPABASE_KLIC: KLIC,
  });
  overit('týž snímek se nevkládá podruhé, tedy hodinový běh tabulku nenafoukne',
    znovu.status === 0 && tyz.dotazy.length === 1 &&
    String(znovu.stdout).indexOf('nevkládám nový') >= 0,
    tyz.dotazy.length + ' dotazů: ' + String(znovu.stdout).trim());
  await tyz.stop();

  // Obsah týž, jen datum staré. Appka snímek starší než týden zahodí,
  // takže se po OBNOVA_DNU dnech vkládá znovu i beze změny obsahu.
  const stareCteni = mistniServer([
    { stav: 200, telo: [{ snimek: Object.assign({}, navrh, { vzniklo: d(-(zapisModul.OBNOVA_DNU + 1)) }) }] },
    { stav: 201, telo: '' },
  ]);
  await stareCteni.start();
  const obnova = await pustZapis(NAVRH_POCTIVY, {
    TYM_SUPABASE_URL: stareCteni.adresa(), TYM_SUPABASE_KLIC: KLIC,
  });
  overit('ale snímek starší než ' + zapisModul.OBNOVA_DNU +
    ' dny se vloží znovu, ať ho appka nezahodí jako prošlý',
    obnova.status === 0 && stareCteni.dotazy.length === 2,
    stareCteni.dotazy.length + ' dotazů: ' + String(obnova.stdout).trim());
  await stareCteni.stop();

  const zamitnuty = mistniServer([{ stav: 401, telo: { message: 'Invalid API key' } }]);
  await zamitnuty.start();
  fs.unlinkSync(CIL);
  const spadl = await pustZapis(NAVRH_POCTIVY, {
    TYM_SUPABASE_URL: zamitnuty.adresa(), TYM_SUPABASE_KLIC: KLIC,
  });
  overit('odmítnutý klíč položí běh, ať se běh ptá sám', spadl.status !== 0,
    'kód ' + spadl.status);
  overit('a neopakuje se: třikrát 401 je jen třikrát táž chyba',
    zamitnuty.dotazy.length === 1, zamitnuty.dotazy.length + ' dotazů');
  overit('záloha se pořizuje dřív než ostrý zápis, takže pádem druhé cesty soubor nezmizí',
    fs.existsSync(CIL) && JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));
  overit('a klíč se do hlášky nedostane',
    (String(spadl.stdout) + String(spadl.stderr)).indexOf(KLIC) < 0);
  await zamitnuty.stop();

  // ============================================================
  // 9. Prázdný stav
  // ============================================================
  console.log('\nPrázdný stav');

  const prazdnaSit = podstrcenaSit(dnes, { prazdno: true });
  const prazdny = await sber({ klient: nasuchoKlient(prazdnaSit), dnes, repa: vzory.REPO });
  uloz(NAVRH_PRAZDNY, prazdny);
  overit('prázdný repozitář dá platný soubor', over(prazdny).length === 0, over(prazdny).join('; '));
  overit('a v něm prázdné seznamy, ne chybějící',
    Array.isArray(prazdny.lide) && !prazdny.lide.length &&
    Array.isArray(prazdny.pr) && !prazdny.pr.length &&
    Array.isArray(prazdny.sloucene) && !prazdny.sloucene.length &&
    Array.isArray(prazdny.issues) && !prazdny.issues.length);
  overit('a týdny v něm jsou, jen samé nuly: prázdný týden je taky odpověď',
    prazdny.tydny.length === navrh.tydny.length &&
    prazdny.tydny.every((t) => t.commitu === 0 && t.lidi === 0),
    String(prazdny.tydny.length));
  overit('a repozitář v něm je se stavem ok, protože přečíst se povedl',
    prazdny.repa.length === 1 && prazdny.repa[0].stav === 'ok' && prazdny.repa[0].commitu === 0,
    JSON.stringify(prazdny.repa));

  // ============================================================
  // 10. Výpadek
  // ============================================================
  console.log('\nVýpadek');

  const rozbitaSit = podstrcenaSit(dnes, { stav: { ['/repos/' + vzory.REPO + '/commits']: 500 } });
  let spadlo = '';
  try {
    await sber({ klient: nasuchoKlient(rozbitaSit), dnes, repa: vzory.REPO });
  } catch (e) {
    spadlo = e.message;
  }
  overit('spadlý povinný repozitář ukončí sběr', !!spadlo, spadlo || 'nespadlo');
  overit('a zkusí to víc než jednou, než to vzdá',
    rozbitaSit.volani.length >= 3, String(rozbitaSit.volani.length) + ' volání');

  const sitPrvniChybi = podstrcenaSit(dnes);
  let spadloPrvni = '';
  try {
    await sber({ klient: nasuchoKlient(sitPrvniChybi), dnes, repa: vzory.REPO_NAVIC });
  } catch (e) {
    spadloPrvni = e.message;
  }
  overit('když nejde přečíst ani vlastní repozitář, běh skončí a nic se nepřepíše',
    !!spadloPrvni, spadloPrvni || 'nespadlo');
  overit('a do souboru se z nedosažitelného repozitáře nedostane nic',
    JSON.stringify(sNavic).indexOf('etalon-ios#') < 0);

  // ============================================================
  // 11. Na co se řetěz ptá
  // ============================================================
  console.log('\nDotazy');

  const zaklad = '/repos/' + vzory.REPO;
  const dovolena = function (c) {
    if (c === zaklad) return true;
    if (c.indexOf(zaklad + '/') !== 0) return false;
    const zbytek = c.slice(zaklad.length + 1);
    return /^(commits|branches|issues|pulls)(\?|$)/.test(zbytek) ||
      /^stats\/contributors$/.test(zbytek) ||
      /^pulls\/\d+(\/reviews)?(\?|$)/.test(zbytek);
  };

  const cesty = k.cesty;
  overit('ptá se jen na api.github.com',
    sit.volani.every((x) => x.adresa.indexOf('https://api.github.com/') === 0));
  overit('a jen na vlastní repozitář',
    cesty.every((c) => c === zaklad || c.indexOf(zaklad + '/') === 0), cesty.join(' '));
  overit('a jen na to, co má sbírat: repozitář, větve, commity, PR, revize, issues a statistiku',
    cesty.every(dovolena), cesty.filter((c) => !dovolena(c)).join(' '));
  overit('na větev s diakritikou ani se značkou se neptá vůbec',
    !cesty.some((c) => c.indexOf('lišty') >= 0 || c.indexOf('script') >= 0));
  overit('na text ani na komentáře se neptá',
    !cesty.some((c) => /comments|events|timeline/.test(c)));
  overit('token jde v hlavičce, ne v adrese',
    sit.volani.every((x) => x.adresa.indexOf('tajny-token') < 0) &&
    sit.volani.every((x) => x.hlavicky.Authorization === 'Bearer tajny-token-z-actions'));
  overit('dvacet pět dotazů na repozitář, tedy nic zbytečného navíc',
    k.dotazu() === 25, String(k.dotazu()) + ': ' + cesty.join(' '));
  overit('podrobnosti se čtou jen u pull requestů, které v okně žijí',
    cesty.filter((c) => /\/pulls\/\d+$/.test(c)).length === 7,
    cesty.filter((c) => /\/pulls\/\d+$/.test(c)).join(' '));

  overit('kořenový tym.json zkouška nezaložila ani nezměnila',
    (fs.existsSync(SOUBORY.cil) ? fs.readFileSync(SOUBORY.cil, 'utf8') : null) === korenPredtim);

  // ============================================================
  // 12. Zásada zadavatele platí i na kód
  // ============================================================
  console.log('\nPsaní');

  const soubory = [];
  (function projdi(kam) {
    for (const jm of fs.readdirSync(kam)) {
      if (jm === 'data') continue;
      const cela = path.join(kam, jm);
      if (fs.statSync(cela).isDirectory()) projdi(cela);
      else soubory.push(cela);
    }
  })(__dirname);
  soubory.push(path.join(KOREN, '.github/workflows/tym.yml'));

  const spomlckou = soubory.filter((s) => POMLCKY.test(fs.readFileSync(s, 'utf8')));
  overit('v žádném souboru Týmu není pomlčka', spomlckou.length === 0,
    spomlckou.map((s) => path.relative(KOREN, s)).join(', '));

  console.log('');
  if (spatne) {
    console.error('Tým nasucho: ' + spatne + ' kontrol neprošlo.');
    process.exit(1);
  }
  console.log('Tým nasucho: všechno prošlo. Soubory jsou v tym/data/.');
}

main();
