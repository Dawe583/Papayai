/* Tým, běh nasucho.

   Projede celý řetěz na uložených odpovědích API. Nesahá na síť,
   nepotřebuje token a nezapisuje do tym.json v kořeni: píše jen
   do tym/data/.

   Použití:  node tym/nasucho.js

   Zkouší se osm věcí:

     1. sběr projde a spočítá to, co spočítat má,
     2. z cizího textu neprojde ani slovo, ani do souboru, ani do adresy,
     3. zámek: ověření zastaví každou jednotlivou podvrženou změnu,
     4. zápis: co neprojde, se nezapíše, a co se nezměnilo, se necommitne,
     5. prázdný repozitář dá platný soubor, protože prázdno je stav,
     6. spadlý povinný zdroj běh ukončí dřív, než se cokoli přepíše,
     7. řetěz se ptá jen na to, co má sbírat, a token nosí v hlavičce,
     8. zásada zadavatele platí i na kód a na vzorky.

   Nejdůležitější jsou druhá, třetí a šestá. Cesta, po které se cizí text
   dostane na veřejnou adresu a odtud do appky, se musí umět zavřít.

   Podstrčené je jen to, co je za hranicí procesu, tedy síť. Všechno
   ostatní je ten samý kód, který poběží naostro, včetně stránkování,
   skládání adres a ověřování schématem. */

'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { KOREN, DATA, SOUBORY, nacti, uloz, den, posun } = require('./spolecne');
const { klient } = require('./github');
const { sber, STROP_LIDI, STROP_PR, STROP_ISSUES } = require('./sber');
const { over, BAJTU_STROP } = require('./overit');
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
  const prazdne = !!v.prazdno;

  async function stahni(adresa, hlavicky) {
    volani.push({ adresa, hlavicky });
    const u = new URL(adresa);
    const cesta = u.pathname;
    const repo = cesta.split('/').slice(2, 4).join('/');

    if (v.stav && v.stav[cesta]) return odpoved({ message: 'Nic' }, v.stav[cesta]);
    // Repozitář navíc, který v žádném vzorku není: chová se jako
    // repozitář, na který token nedosáhne.
    if (repo !== vzory.REPO) return odpoved({ message: 'Not Found' }, 404);

    if (cesta === '/repos/' + vzory.REPO) return odpoved(vzory.vychozi(), 200);
    if (/\/commits$/.test(cesta)) {
      const vetev = u.searchParams.get('sha');
      if (prazdne) return odpoved([], 200);
      // Větev, kterou vzorek nezná, mezitím zmizela.
      if (!naVetvich[vetev]) return odpoved({ message: 'Not Found' }, 404);
      return odpoved(naVetvich[vetev], 200);
    }
    if (/\/pulls$/.test(cesta)) return odpoved(prazdne ? [] : vzory.pullRequesty(dnes), 200);
    if (/\/issues$/.test(cesta)) return odpoved(prazdne ? [] : vzory.issues(dnes), 200);
    if (/\/branches$/.test(cesta)) return odpoved(prazdne ? [] : vzory.vetve(), 200);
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
  });
}

/* ----------------------------------------------------------------
   Běh.
   ---------------------------------------------------------------- */

async function main() {
  const dnes = new Date();
  const d = (dnu) => den(posun(dnes, dnu));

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
  overit('vzniklo je dnešek', navrh.vzniklo === den(dnes), navrh.vzniklo);
  overit('okno je 30 dní', navrh.dnu === 30, String(navrh.dnu));

  const lide = navrh.lide;
  overit('v tabulce jsou tři lidé, robot ani nepřipojený commit ne',
    lide.length === 3, lide.map((x) => x.gh).join(', '));
  overit('nejvíc commitů je nahoře', lide[0] && lide[0].gh === 'Dawe583', JSON.stringify(lide[0]));
  overit('commity se počítají po lidech a tentýž commit na dvou větvích jen jednou',
    lide[0] && lide[0].commitu === 4, JSON.stringify(lide[0]));
  overit('při shodě rozhoduje jméno',
    lide[1] && lide[1].gh === 'MaxNovak' && lide[2] && lide[2].gh === 'oliverk',
    lide.map((x) => x.gh).join(', '));
  overit('poslední větev je ta, na které má člověk nejnovější vlastní commit',
    lide[0] && lide[0].vetev === 'feature/rozdelovnik', lide[0] && lide[0].vetev);
  overit('kdo nemá vlastní větev, má u sebe tu výchozí',
    lide[1] && lide[1].vetev === 'main', lide[1] && lide[1].vetev);
  overit('větev, která mezitím zmizela, běh nepoloží',
    lide.length === 3 && navrh.pr.length === 3, String(lide.length));
  overit('zapomenutá větev bez commitu v okně se do tabulky neplete',
    !lide.some((x) => x.vetev === 'stara-vetev'), lide.map((x) => x.vetev).join(', '));
  overit('den poslední práce sedí', lide[0] && lide[0].kdy === d(-1), lide[0] && lide[0].kdy);
  overit('repozitář poslední práce sedí', lide[0] && lide[0].repo === vzory.REPO, lide[0] && lide[0].repo);
  overit('otevřené pull requesty se počítají autorovi',
    lide[0] && lide[0].pr === 1 && lide[1] && lide[1].pr === 0, JSON.stringify(lide.map((x) => x.pr)));
  overit('přiřazené issues se počítají tomu, kdo je má',
    lide[0] && lide[0].issues === 1 && lide[1] && lide[1].issues === 1,
    JSON.stringify(lide.map((x) => x.issues)));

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

  const iss = navrh.issues;
  overit('nepřiřazené issue se nesbírá a pull request v seznamu issues taky ne',
    iss.length === 2, iss.map((x) => x.id).join(', '));
  overit('issue má složený nadpis', iss[0] && iss[0].nadpis === 'Issue #7', iss[0] && iss[0].nadpis);
  overit('odkaz issue vede na issues',
    iss[0] && iss[0].url === 'https://github.com/' + vzory.REPO + '/issues/7', iss[0] && iss[0].url);
  overit('při víc přiřazených se bere první podle abecedy',
    iss[1] && iss[1].kdo === 'Dawe583', iss[1] && iss[1].kdo);

  // ============================================================
  // 2. Cizí text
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
    navrh.pr.concat(navrh.issues).every((x) => /^(PR|Issue) #\d{1,7}$/.test(x.nadpis)));
  overit('každý odkaz vede na github.com a na ten správný repozitář',
    navrh.pr.concat(navrh.issues).every((x) => x.url.indexOf('https://github.com/' + x.repo + '/') === 0));
  overit('soubor se vejde do stropu, který appka přečte',
    Buffer.byteLength(text, 'utf8') < BAJTU_STROP, Buffer.byteLength(text, 'utf8') + ' bajtů');
  overit('žádný strop appky se nepřekročil',
    navrh.lide.length <= STROP_LIDI && navrh.pr.length <= STROP_PR && navrh.issues.length <= STROP_ISSUES);

  // ============================================================
  // 3. Zámek, tedy ověření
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
    ['záporný počet commitů neprojde', (x) => { x.lide[0].commitu = -3; }, 'míň než 0'],
    ['nesmyslně velký počet commitů neprojde', (x) => { x.lide[0].commitu = 1000000; }, 'víc než'],
    ['neznámá verze neprojde', (x) => { x.verze = 2; }, 'verze'],
    ['datum z budoucnosti neprojde', (x) => { x.vzniklo = '2099-01-01'; }, 'budoucnosti'],
    ['jeden účet dvakrát neprojde',
      (x) => { x.lide[1].gh = x.lide[0].gh; }, 'dvakrát'],
    ['jedno id dvakrát neprojde', (x) => { x.pr[1].id = x.pr[0].id; }, 'dvakrát'],
    ['víc lidí, než se vejde do tabulky, neprojde', (x) => {
      for (let i = 0; i < STROP_LIDI; i++) {
        x.lide.push({ gh: 'clovek' + i, commitu: 0, pr: 0, issues: 0, vetev: '', repo: '', kdy: '' });
      }
    }, 'strop je ' + STROP_LIDI],
    ['víc pull requestů, než se vejde do seznamu, neprojde', (x) => {
      for (let i = 0; i < STROP_PR; i++) {
        x.pr.push({
          id: vzory.REPO + '#' + (900 + i), nadpis: 'PR #' + (900 + i), kdo: 'Dawe583',
          revize: '', dnu: 1, repo: vzory.REPO,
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
  // 4. Zápis
  // ============================================================
  console.log('\nZápis');

  if (fs.existsSync(CIL)) fs.unlinkSync(CIL);

  const prvni = spawnSync(process.execPath, [ZAPIS, NAVRH_POCTIVY], {
    env: Object.assign({}, process.env, { TYM_CIL: CIL }),
    encoding: 'utf8',
  });
  overit('poctivý návrh se zapíše', prvni.status === 0 && fs.existsSync(CIL),
    String(prvni.stderr || '').trim());
  overit('zapsalo se přesně to, co prošlo ověřením',
    fs.existsSync(CIL) && JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));

  const druhy = spawnSync(process.execPath, [ZAPIS, NAVRH_POCTIVY], {
    env: Object.assign({}, process.env, { TYM_CIL: CIL }),
    encoding: 'utf8',
  });
  overit('stejný obsah se podruhé nezapisuje, tedy hodinový běh necommituje',
    druhy.status === 0 && String(druhy.stdout).indexOf('nechávám soubor být') >= 0,
    String(druhy.stdout).trim());

  const utok = JSON.parse(JSON.stringify(navrh));
  utok.pr[1].nadpis = vzory.NADPIS_PR;
  utok.pr[1].url = 'https://priklad.cz/utok';
  uloz(NAVRH_UTOK, utok);
  const otraveny = spawnSync(process.execPath, [ZAPIS, NAVRH_UTOK], {
    env: Object.assign({}, process.env, { TYM_CIL: CIL }),
    encoding: 'utf8',
  });
  overit('otrávený návrh zápis odmítne', otraveny.status !== 0, 'kód ' + otraveny.status);
  overit('a v cíli zůstane ten poctivý soubor',
    JSON.stringify(nacti(CIL)) === JSON.stringify(navrh));
  overit('do hlášky se cizí text nepřepíše celý',
    String(otraveny.stderr).indexOf(vzory.POKYN) < 0);

  // ============================================================
  // 5. Prázdný stav
  // ============================================================
  console.log('\nPrázdný stav');

  const prazdnaSit = podstrcenaSit(dnes, { prazdno: true });
  const prazdny = await sber({ klient: nasuchoKlient(prazdnaSit), dnes, repa: vzory.REPO });
  uloz(NAVRH_PRAZDNY, prazdny);
  overit('prázdný repozitář dá platný soubor', over(prazdny).length === 0, over(prazdny).join('; '));
  overit('a v něm prázdné seznamy, ne chybějící',
    Array.isArray(prazdny.lide) && !prazdny.lide.length &&
    Array.isArray(prazdny.pr) && !prazdny.pr.length &&
    Array.isArray(prazdny.issues) && !prazdny.issues.length);

  // ============================================================
  // 6. Výpadek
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

  const sitNavic = podstrcenaSit(dnes);
  const sNavic = await sber({
    klient: nasuchoKlient(sitNavic), dnes,
    repa: vzory.REPO + ',' + vzory.REPO_NAVIC,
  });
  overit('repozitář navíc, na který token nedosáhne, běh nepoloží',
    sNavic.lide.length === 3, String(sNavic.lide.length));
  overit('a do souboru se z něj nedostane nic',
    JSON.stringify(sNavic).indexOf(vzory.REPO_NAVIC) < 0);

  // ============================================================
  // 7. Na co se řetěz ptá
  // ============================================================
  console.log('\nDotazy');

  const cesty = k.cesty;
  overit('ptá se jen na api.github.com',
    sit.volani.every((x) => x.adresa.indexOf('https://api.github.com/') === 0));
  overit('a jen na vlastní repozitář',
    cesty.every((c) => c === '/repos/' + vzory.REPO ||
      c.indexOf('/repos/' + vzory.REPO + '/') === 0), cesty.join(' '));
  overit('a jen na to, co má sbírat: repozitář, větve, commity, PR a issues',
    cesty.every((c) => c === '/repos/' + vzory.REPO ||
      /^\/repos\/[^?]+\/(commits|pulls|issues|branches)(\?|$)/.test(c)),
    cesty.join(' '));
  overit('na větev s diakritikou ani se značkou se neptá vůbec',
    !cesty.some((c) => c.indexOf('lišty') >= 0 || c.indexOf('script') >= 0));
  overit('na text ani na komentáře se neptá',
    !cesty.some((c) => /comments|events|timeline/.test(c)));
  overit('token jde v hlavičce, ne v adrese',
    sit.volani.every((x) => x.adresa.indexOf('tajny-token') < 0) &&
    sit.volani.every((x) => x.hlavicky.Authorization === 'Bearer tajny-token-z-actions'));
  overit('osm dotazů na repozitář, tedy nic zbytečného navíc',
    k.dotazu() === 8, String(k.dotazu()) + ': ' + cesty.join(' '));

  overit('kořenový tym.json zkouška nezaložila ani nezměnila',
    (fs.existsSync(SOUBORY.cil) ? fs.readFileSync(SOUBORY.cil, 'utf8') : null) === korenPredtim);

  // ============================================================
  // 8. Zásada zadavatele platí i na kód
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
