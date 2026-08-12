/* Tým, krok 1: sběr činnosti z GitHubu.

   Přečte, co se v repozitáři děje, a uloží z toho SOUHRN do
   tym/data/navrh.json. Nic víc. Žádný zápis do repozitáře, žádný model.

   Použití:  GITHUB_TOKEN=xxx GITHUB_REPOSITORY=vlastnik/jmeno node tym/sber.js
             TYM_REPA=a/b,c/d node tym/sber.js    (víc repozitářů)

   Tenhle proces jediný v řetězu drží token a mluví se sítí. Proto nesmí
   mít právo zápisu do repozitáře: kdyby ho měl, stačilo by pojmenovat
   větev jako pokyn a proces by si ho sám odnesl do commitu. Rozdělení je
   v .github/workflows/tym.yml, tady je jen ta polovina, která čte.
   Je to ten samý postup jako u Lovce a je prověřený.

   CO SE SBÍRÁ, viz docs/15-rozdelovnik-reporty-github.md, oddíl 3:
     commity za posledních 30 dní: kdo, kdy, kde a kolik,
     otevřené pull requesty: autor, kdo má revidovat, jak jsou staré,
     otevřené issues, které někdo má,
     poslední větev každého člověka, tedy na čem dělá.

   CO SE NESBÍRÁ A PROČ:
     obsah commitů, diffy, texty a komentáře issues, jména a e-maily
     z gitu. Do tym.json jde jen souhrn a odkaz. Je to stejné pravidlo
     jako u registru smluv v Lovci a má dva důvody: soukromí, a to, že
     cizí text je vstupní brána pro pokyn, který tam nemá co dělat.

   TÝKÁ SE TO I NADPISŮ. Appka čeká u pull requestu a issue pole nadpis
   (viz čtenář v preview/app.js), jenže nadpis píše člověk a je to cizí
   text jako každý jiný. Proto se sem NEOPISUJE. Skládá se z čísla
   a z repozitáře, tedy z údajů, které vznikly počítáním, ne psaním:
   "PR #412". Ověření to vynucuje vzorem, takže se cizí věta do nadpisu
   nedostane ani omylem, ani po změně tohohle souboru. Stejnou myšlenku
   má Lovec u odkazu na zakázku: adresu skládá kód, ne model.

   Ze stejného důvodu se neopisuje ani adresa z API. Skládá se z jména
   repozitáře a čísla, takže odkaz nemůže vést jinam, než kam patří.

   Jediný cizí řetězec, který sem doopravdy jde, je jméno větve, a to
   proto, že je to celá odpověď na otázku, na čem kdo dělá. Projde jen
   to, z čeho se jméno větve skládá, tedy písmena, číslice, tečka,
   podtržítko, lomítko a spojovník, nejvýš osmdesát znaků. Cokoli jiného
   se nepřepisuje, ta větev se prostě přeskočí. */

'use strict';

const { SOUBORY, uloz, den, denZApi, posun, rozdilDnu, konec } = require('./spolecne');
const { klient, repoJmeno } = require('./github');

/* Verze tvaru. Čtenář v appce čte jedničku a na vyšší číslo se schválně
   tváří, jako by soubor nebyl: neznámý tvar je horší než žádný. Kdo ji
   zvedne, mění smlouvu s obrazovkou a musí sáhnout i do app.js. */
const VERZE = 1;

/* Okno, za které se počítají commity. Třicet dní je z návrhu. Delší okno
   by pomalu přestalo odpovídat na otázku "na čem se dělá teď". */
const DNU = 30;

/* Stropy. První tři jsou tytéž, které má čtenář v appce (TYM_LIDI,
   TYM_STROP), takže co projde sem, projde i tam. Zbylé dva drží dobu
   běhu: hodinová práce má číst čerstvou práci, ne celou historii. */
const STROP_LIDI = 24;
const STROP_PR = 20;
const STROP_ISSUES = 20;
const STRANEK_COMMITU = 5;    // nejvýš 500 commitů z výchozí větve
const STROP_VETVI = 40;       // víc větví se za hodinu číst nemusí

/* Jméno účtu na GitHubu: písmena, číslice a spojovník, nejvýš 39 znaků.
   Přesně to, co GitHub jako jméno dovolí, a přesně to, co pouští čtenář
   v appce i pole gh v nastavení. */
const JMENO = /^[A-Za-z0-9-]{1,39}$/;

/* Jméno větve. Tenhle vzor je zámek, ne úklid: co mu nevyhoví, se
   nepřepisuje, ale zahazuje. Přepsat cizí jméno na něco podobného by
   znamenalo ukázat na obrazovce větev, která neexistuje. */
const VETEV = /^[A-Za-z0-9._/-]{1,80}$/;

/** Účet z odpovědi API. Vrací jméno, nebo prázdno.

    Roboti se zahazují dvakrát: jednou podle typu, který GitHub uvádí,
    a jednou tím, že se jejich jméno do vzoru nevejde (dependabot[bot]
    má hranaté závorky). Robot není člen týmu a jeho sto commitů by
    v tabulce přebilo lidi. */
function ucet(uzel) {
  if (!uzel || typeof uzel !== 'object') return '';
  if (uzel.type === 'Bot') return '';
  const jm = typeof uzel.login === 'string' ? uzel.login : '';
  return JMENO.test(jm) ? jm : '';
}

function vetevJmeno(x) {
  return (typeof x === 'string' && VETEV.test(x)) ? x : '';
}

/** Číslo pull requestu nebo issue. Musí to být celé kladné číslo do sedmi
    číslic, jinak se z něj nedá složit ani odkaz, ani nadpis. */
function cisloPolozky(x) {
  const n = Math.round(Number(x));
  return (Number.isFinite(n) && n > 0 && n < 10000000) ? n : 0;
}

/* ----------------------------------------------------------------
   Čtení jednoho repozitáře. Čtyři dotazy plus jeden na každou větev,
   tedy u běžného repozitáře jednotky dotazů za hodinu.
   ---------------------------------------------------------------- */

/** Výchozí větev repozitáře. Jeden dotaz, který stojí za to: seznam větví
    přijde v pořadí, se kterým se nedá počítat, a kdyby se u repozitáře
    nad stropem oříznul zrovna main, přišel by běh o většinu práce. */
async function vychoziVetev(k, repo) {
  const info = await k.dotaz('/repos/' + repo);
  const jm = vetevJmeno(info && info.default_branch);
  return jm || 'main';
}

/** Commity za okno, ze všech větví, ne jen z té výchozí.

    Proč ze všech: tým dělá přes pull requesty, takže týdenní práce leží
    na větvi a do výchozí větve spadne až při sloučení. Kdyby se četla jen
    ta výchozí, ukázal by Board u člověka, který celý týden dělal, nulu,
    a Report by z toho udělal větu "hodiny bez commitu". To by byla lež
    o cizí práci, a to je horší než nic neukázat.

    Historie výchozí větve je obsažená i ve větvích z ní odbočených, takže
    se commity přeskakují podle otisku. Výchozí větev jde schválně první:
    co se najde i jinde, patří k ní, a jméno větve u člověka pak odpovídá
    na otázku, na čem dělá mimo hlavní proud.

    Odpověď nese i commit.message, commit.author.name a commit.author.email,
    tedy text a osobní údaje. Tady se jich nikdo nedotkne a dál v řetězu
    už nejsou k dispozici, protože se předává jen tenhle souhrn. */
async function commity(k, repo, odDne) {
  const od = odDne + 'T00:00:00Z';
  const vychozi = await vychoziVetev(k, repo);
  const seznam = await k.strankuj('/repos/' + repo + '/branches', { stran: 1 });

  const jmena = [];
  for (const v of seznam) {
    if (!v || typeof v !== 'object') continue;
    const jm = vetevJmeno(v.name);
    // Jméno, které vzoru nevyhoví, se nepřepisuje ani se na něj neptá.
    if (jm && jm !== vychozi) jmena.push(jm);
  }
  // Řadí se schválně, aby se u repozitáře nad stropem bral pokaždé
  // stejný výběr a soubor se neměnil jen tím, že API otočilo pořadí.
  jmena.sort();
  const vetve = [vychozi].concat(jmena).slice(0, STROP_VETVI);

  const videne = new Set();
  const ven = [];
  for (const vetev of vetve) {
    // Stránkuje se jen u výchozí větve. Ostatní nesou navíc pár commitů
    // a strop čtyřiceti větví krát pět stránek by narazil na strop dotazů
    // dřív, než by se dočetlo něco nového.
    let kus = [];
    try {
      kus = await k.strankuj(
        '/repos/' + repo + '/commits?sha=' + vetev + '&since=' + encodeURIComponent(od),
        { stran: vetev === vychozi ? STRANEK_COMMITU : 1 }
      );
    } catch (e) {
      // Výchozí větev je povinná. Ta zmizet nemůže, takže když se neozve,
      // není to smazaná větev, ale rozbité API, a běh musí skončit dřív,
      // než se prázdný výsledek zapíše jako pravda. Je to stejné pravidlo
      // jako u povinného zdroje v Lovci a ze stejného důvodu.
      if (vetev === vychozi) throw e;
      // Ostatní větve mizí běžně: seznam je z doby o vteřinu dřív a mezitím
      // se něco sloučilo a smazalo. Kvůli jedné takové se hodinový běh
      // položit nesmí, to by appka oněměla právě ve chvíli, kdy se pracuje.
      console.warn('Tým: větev ' + vetev + ' se nepovedlo přečíst, jde se dál. (' +
        String(e.message).slice(0, 120) + ')');
      continue;
    }
    for (const c of kus) {
      if (!c || typeof c !== 'object') continue;
      const otisk = typeof c.sha === 'string' ? c.sha : '';
      if (!otisk || videne.has(otisk)) continue;
      videne.add(otisk);
      const gh = ucet(c.author);
      const kdy = denZApi(c.commit && c.commit.author ? c.commit.author.date : '');
      // Commit bez účtu je commit z e-mailu, který si nikdo nepřipojil.
      // Přiřadit ho podle jména z gitu nejde: jméno v gitu si nastavuje
      // každý sám a není to identita.
      if (!gh || !kdy) continue;
      ven.push({ gh, den: kdy, repo, vetev });
    }
  }
  return ven;
}

/** Otevřené pull requesty. Autor, první z vyžádaných revidujících,
    stáří ve dnech a číslo. Nadpis ani popis se nečtou. */
async function pullRequesty(k, repo, dnesek) {
  // Řadí se na straně GitHubu od nejstaršího. U repozitáře, kde leží víc
  // než sto otevřených pull requestů, by výchozí řazení poslalo na první
  // stránku ty nejnovější, a vypadly by právě ty, které leží nejdéle,
  // tedy přesně ty, kvůli kterým se to čte.
  const seznam = await k.strankuj(
    '/repos/' + repo + '/pulls?state=open&sort=created&direction=asc', { stran: 1 });

  const ven = [];
  for (const p of seznam) {
    if (!p || typeof p !== 'object') continue;
    const cislo = cisloPolozky(p.number);
    const kdo = ucet(p.user);
    if (!cislo) continue;

    // Vyžádaní revidující. Appka má na revizi jedno pole, takže se bere
    // první podle abecedy: kdo revizi čeká, je vidět, a řazení podle
    // abecedy je jediné, které dá pokaždé stejný soubor. Pořadí z API
    // stejné být nemusí a měnit se soubor kvůli tomu nemá.
    const revidujici = Array.isArray(p.requested_reviewers)
      ? p.requested_reviewers.map(ucet).filter(Boolean).sort()
      : [];

    ven.push({
      cislo,
      kdo,
      revize: revidujici[0] || '',
      dnu: rozdilDnu(denZApi(p.created_at) || dnesek, dnesek),
      repo,
    });
  }
  return ven;
}

/** Otevřené issues, které někdo má. Bez přiřazení se do rozdělovníku
    nemají jak dostat, tak se ani nesbírají.

    Endpoint issues vrací i pull requesty, ty se poznají podle pole
    pull_request a zahazují se: jednou v seznamu stačí. */
async function issues(k, repo, dnesek) {
  const seznam = await k.strankuj(
    '/repos/' + repo + '/issues?state=open&sort=created&direction=asc', { stran: 1 });

  const ven = [];
  for (const i of seznam) {
    if (!i || typeof i !== 'object') continue;
    if (i.pull_request) continue;
    const cislo = cisloPolozky(i.number);
    if (!cislo) continue;

    const komu = Array.isArray(i.assignees)
      ? i.assignees.map(ucet).filter(Boolean).sort()
      : [];
    const kdo = ucet(i.assignee) || komu[0] || '';
    if (!kdo) continue;

    ven.push({
      cislo,
      kdo,
      dnu: rozdilDnu(denZApi(i.created_at) || dnesek, dnesek),
      repo,
    });
  }
  return ven;
}

/* ----------------------------------------------------------------
   Složení souhrnu.
   ---------------------------------------------------------------- */

/** Řádek člověka. Vzniká výhradně počítáním nad tím, co se přečetlo,
    takže se do něj nemá jak dostat cizí text mimo jméno větve. */
function slozLidi(sebrane) {
  const podle = new Map();

  function radek(gh) {
    if (!podle.has(gh)) {
      podle.set(gh, { gh, commitu: 0, pr: 0, issues: 0, vetev: '', repo: '', kdy: '' });
    }
    return podle.get(gh);
  }

  for (const c of sebrane.commity) {
    const r = radek(c.gh);
    r.commitu++;
    // Poslední den vyhrává, a s ním větev i repozitář. Otázka nad tabulkou
    // zní "na čem dělá teď", ne "kde má nejvíc commitů".
    //
    // Při shodě dne vyhrává ta pozdější větev v pořadí, ve kterém se
    // četly, tedy ne ta výchozí. Kdo má dnes commit na mainu i na svojí
    // větvi, dělá na té svojí, a to je užitečnější odpověď. Pořadí je
    // pevné (výchozí větev, pak abecedně), takže je to pokaždé stejné.
    if (c.den >= r.kdy) { r.kdy = c.den; r.vetev = c.vetev; r.repo = c.repo; }
  }

  for (const p of sebrane.pr) {
    if (p.kdo) radek(p.kdo).pr++;
  }

  for (const i of sebrane.issues) {
    radek(i.kdo).issues++;
  }

  const ven = Array.from(podle.values());
  // Nejvíc práce nahoru, při shodě podle jména. Úplné řazení je podmínka,
  // ne kosmetika: stejná data musí dát bajt po bajtu stejný soubor,
  // jinak by hodinový běh commitoval pořád dokola.
  ven.sort(function (a, b) {
    if (b.commitu !== a.commitu) return b.commitu - a.commitu;
    return a.gh < b.gh ? -1 : (a.gh > b.gh ? 1 : 0);
  });
  return ven.slice(0, STROP_LIDI);
}

/** Nadpis se skládá, neopisuje. Viz hlavička souboru. */
function nadpisPr(cislo) { return 'PR #' + cislo; }
function nadpisIssue(cislo) { return 'Issue #' + cislo; }

/** Odkaz se skládá taky. Adresa z API by byla cizí řetězec a odkaz je to
    jediné, na co se na obrazovce dá kliknout. */
function odkaz(repo, druh, cislo) {
  return 'https://github.com/' + repo + '/' + druh + '/' + cislo;
}

function slozPr(sebrane) {
  const ven = sebrane.pr.map(function (p) {
    return {
      id: p.repo + '#' + p.cislo,
      nadpis: nadpisPr(p.cislo),
      kdo: p.kdo,
      revize: p.revize,
      dnu: p.dnu,
      repo: p.repo,
      url: odkaz(p.repo, 'pull', p.cislo),
    };
  });
  // Nejstarší nahoru: pull request, který leží týden, je ta zpráva.
  ven.sort(function (a, b) {
    if (b.dnu !== a.dnu) return b.dnu - a.dnu;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });
  return ven.slice(0, STROP_PR);
}

function slozIssues(sebrane) {
  const ven = sebrane.issues.map(function (i) {
    return {
      id: i.repo + '#' + i.cislo,
      nadpis: nadpisIssue(i.cislo),
      kdo: i.kdo,
      dnu: i.dnu,
      repo: i.repo,
      url: odkaz(i.repo, 'issues', i.cislo),
    };
  });
  ven.sort(function (a, b) {
    if (b.dnu !== a.dnu) return b.dnu - a.dnu;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });
  return ven.slice(0, STROP_ISSUES);
}

/** Seznam repozitářů. První je povinný a je to ten vlastní, ostatní jsou
    navíc a musí být veřejné: GITHUB_TOKEN dál než na vlastní repozitář
    nedosáhne. */
function repozitare(zadane) {
  const kusy = String(zadane || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ven = [];
  for (const k of kusy) {
    const r = repoJmeno(k);
    if (r && ven.indexOf(r) < 0) ven.push(r);
  }
  return ven;
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

/** Sběr. Volby se dají podstrčit celé, viz nasucho.js: stahni místo
    sítě, dnes místo dneška, repa místo prostředí. */
async function sber(volby) {
  const v = volby || {};
  const dnes = v.dnes || new Date();
  const dnesek = den(dnes);
  const dnu = v.dnu || DNU;
  const odDne = den(posun(dnes, -dnu));

  const repa = repozitare(v.repa || process.env.TYM_REPA || process.env.GITHUB_REPOSITORY);
  if (!repa.length) {
    throw new Error('není co číst: chybí GITHUB_REPOSITORY nebo TYM_REPA ve tvaru vlastnik/jmeno');
  }

  const k = v.klient || klient({
    stahni: v.stahni,
    token: v.token || process.env.GITHUB_TOKEN,
    prodlevaMs: v.prodlevaMs,
  });

  const sebrane = { commity: [], pr: [], issues: [] };
  const chybejici = [];

  for (let i = 0; i < repa.length; i++) {
    const repo = repa[i];
    try {
      const c = await commity(k, repo, odDne);
      const p = await pullRequesty(k, repo, dnesek);
      const s = await issues(k, repo, dnesek);
      sebrane.commity = sebrane.commity.concat(c);
      sebrane.pr = sebrane.pr.concat(p);
      sebrane.issues = sebrane.issues.concat(s);
      console.log('Tým: ' + repo + ', ' + c.length + ' commitů, ' + p.length +
        ' otevřených PR, ' + s.length + ' přiřazených issues.');
    } catch (e) {
      // První repozitář je ten vlastní a je povinný. Když se neozve,
      // skončí to tady: prázdný soubor by se zapsal jako výsledek
      // a smazal by tím včerejší pravdu o tom, kdo na čem dělá.
      if (i === 0) throw new Error(repo + ': ' + e.message);
      chybejici.push(repo);
      console.warn('Tým: repozitář ' + repo + ' chyběl, běh pokračuje bez něj. (' +
        String(e.message).slice(0, 200) + ')');
    }
  }

  return {
    verze: VERZE,
    vzniklo: dnesek,
    dnu,
    lide: slozLidi(sebrane),
    pr: slozPr(sebrane),
    issues: slozIssues(sebrane),
  };
}

async function main() {
  let navrh;
  try {
    navrh = await sber();
  } catch (e) {
    konec('sběr se nepovedl: ' + e.message);
  }

  uloz(SOUBORY.navrh, navrh);
  console.log('Tým: hotovo, ' + navrh.lide.length + ' lidí, ' + navrh.pr.length +
    ' pull requestů, ' + navrh.issues.length + ' issues, uloženo do ' + SOUBORY.navrh);
}

if (require.main === module) main();

module.exports = {
  sber, commity, pullRequesty, issues, vychoziVetev,
  slozLidi, slozPr, slozIssues, repozitare, ucet, vetevJmeno,
  VERZE, DNU, STROP_LIDI, STROP_PR, STROP_ISSUES, STROP_VETVI, JMENO, VETEV,
};
