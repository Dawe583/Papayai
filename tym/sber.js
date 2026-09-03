/* Tým, krok 1: sběr činnosti z GitHubu.

   Přečte, co se v repozitářích děje, a uloží z toho SOUHRN do
   tym/data/navrh.json. Nic víc. Žádný zápis do repozitáře, žádný model.

   Použití:  GITHUB_TOKEN=xxx GITHUB_REPOSITORY=vlastnik/jmeno node tym/sber.js
             TYM_REPA=a/b,c/d node tym/sber.js    (repozitáře navíc)
             TYM_DNU=60 node tym/sber.js          (delší okno)

   Tenhle proces jediný v řetězu drží token a mluví se sítí. Proto nesmí
   mít právo zápisu do repozitáře: kdyby ho měl, stačilo by pojmenovat
   větev jako pokyn a proces by si ho sám odnesl do commitu. Rozdělení je
   v .github/workflows/tym.yml, tady je jen ta polovina, která čte.
   Je to ten samý postup jako u Lovce a je prověřený.

   CO SE SBÍRÁ, viz docs/15-rozdelovnik-reporty-github.md, oddíl 3,
   a tym/README.md, kde je celý tvar souboru klíč po klíči:

     objem práce:  commity za okno, přidané a ubrané řádky, změněné
                   soubory ve sloučených pull requestech a počet dní,
                   kdy ten člověk vůbec něco udělal,
     čas:          rozpad po týdnech, ať je vidět, jestli to roste nebo
                   padá, tedy rozdíl mezi "dělá" a "dělal",
     pull requesty: otevřené, sloučené, zavřené bez sloučení a revize,
                   které kdo udělal na cizích,
     issues:       otevřené i uzavřené,
     repozitáře:   totéž rozpadlé po repozitářích, když jich je víc.

   CO SE NESBÍRÁ A PROČ:
     obsah commitů, diffy, texty a komentáře issues, texty revizí, jména
     a e-maily z gitu. Do tym.json jde jen souhrn a odkaz. Je to stejné
     pravidlo jako u registru smluv v Lovci a má dva důvody: soukromí,
     a to, že cizí text je vstupní brána pro pokyn, který tam nemá co
     dělat. Pravidlo platí i pro nová čísla: z odpovědi se berou jen
     počty, nikdy věty, které je doprovázejí.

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
   se nepřepisuje, ta větev se prostě přeskočí.

   ODKUD SE BEROU ŘÁDKY. Přidané a ubrané řádky dává endpoint
   /repos/{o}/{r}/stats/contributors, a to po týdnech na autora. Je to
   jediný zdroj, ze kterého jde objem práce dostat bez čtení diffů, ale
   platí u něj dvě věci, které musí být vidět i na obrazovce:
     počítá jen VÝCHOZÍ VĚTEV, takže práce, která leží na neslité větvi,
       má commity, ale nula řádků,
     počítá se až na první zeptání a do té doby vrací 202. Když se
       nedopočítá, má repozitář v souboru stav bezStatistiky, aby se
       chybějící číslo nedalo splést s nulou.

   TÝDEN ZAČÍNÁ NEDĚLÍ, protože tak ho dává GitHub ve statistice. Míchat
   dvě definice týdne v jednom řádku by byla lež o cizí práci, tak se
   nedělí řídí celé okno: začátek okna se posune na neděli a týdny jsou
   pak celé. Součet týdnů se proto rovná součtu za okno a ověření to
   hlídá, viz tym/overit.js. */

'use strict';

const fs = require('fs');

const {
  SOUBORY, nacti, uloz, den, denZApi, denZUtc, posun, rozdilDnu, zDne, konec,
} = require('./spolecne');
const { klient, repoJmeno } = require('./github');

/* Verze tvaru. Čtenář v appce čte jedničku a na vyšší číslo se schválně
   tváří, jako by soubor nebyl: neznámý tvar je horší než žádný.

   Nová pole verzi NEZVEDAJÍ. Zvedá se, až se změní význam pole, které už
   v souboru je, nebo až nějaké zmizí, protože to je jediná změna, kterou
   starý čtenář nemá jak přežít. Přibylý klíč starý čtenář prostě nečte
   a dál kreslí to, co kreslil, kdežto zvednutá verze by mu celý soubor
   vzala z ruky (viz tymZpracuj v preview/app.js) a Board s Reportem by
   zhasly ve chvíli, kdy se venku začne sbírat víc. */
const VERZE = 1;

/* Okno, za které se čte. Třicet dní je z návrhu, delší okno by pomalu
   přestalo odpovídat na otázku "na čem se dělá teď". Začátek se posune
   na neděli, takže okno je ve skutečnosti o pár dní delší a týdny v něm
   jsou celé. Strop drží dobu běhu i velikost souboru: 175 dní je po
   posunu na neděli nejvýš 181 dnů, tedy nejvýš 26 týdnů. */
const DNU = 30;
const DNU_STROP = 175;
const TYDNU_STROP = 26;

/* Stropy na počty položek. První tři jsou tytéž, které má čtenář v appce
   (TYM_LIDI, TYM_STROP), takže co projde sem, projde i tam. */
const STROP_LIDI = 24;
const STROP_PR = 20;
const STROP_SLOUCENYCH = 20;
const STROP_ISSUES = 20;
const STROP_REPA = 8;

/* Stropy na dobu běhu. Hodinová práce má číst čerstvou práci, ne celou
   historii. Poslední z nich je nový: podrobnosti a revize se čtou dotazem
   na každý pull request zvlášť, takže se čtou jen u těch, které v okně
   opravdu žijí, a od nejnovějšího. */
const STRANEK_COMMITU = 5;    // nejvýš 500 commitů z výchozí větve
const STROP_VETVI = 40;       // víc větví se za hodinu číst nemusí
const STROP_PR_DOTAZU = 20;   // u kolika pull requestů se čtou podrobnosti

/* Kolik dotazů smí běh udělat. Počítá se na repozitář, protože každý
   další repozitář je další stovka dotazů a pevné číslo by při třetím
   repozitáři utnulo běh uprostřed. */
const STROP_DOTAZU_NA_REPO = 120;

/* Stropy na čísla. Každé číslo, které se do souboru zapíše, jimi projde,
   protože pokažený běh venku nesmí psát miliony a appka to kreslí vedle
   mých hodin.

   Řádky mají strop vyšší než počty: deset tisíc commitů je nesmysl,
   deset tisíc řádků je jeden odpoledne přegenerovaný soubor. Nad deset
   milionů řádků už číslo na displeji stejně nic neznamená.

   Když se číslo o strop usekne, přestane platit, že součet týdnů dá
   součet za okno. Ověření to ví a pravidlo v tu chvíli nevyžaduje,
   viz tym/overit.js. */
const CISLO_STROP = 99999;
const RADKU_STROP = 9999999;
const LIDI_STROP = 999;       // víc lidí za měsíc v jednom repozitáři není tým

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

/** Číslo do souboru. Jediné místo, kde se počty a řádky ořezávají, takže
    se nedá zapsat záporné číslo, nečíslo ani milion. Zaokrouhluje se,
    protože z API chodí i desetinná čísla, když se něco pokazí. */
function cislo(x, strop) {
  const n = Math.round(Number(x));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, strop);
}

/** Neděle na ten den, nebo první před ním. Viz hlavička: týden začíná
    nedělí, protože tak ho dává statistika GitHubu. */
function nedele(denStr) {
  const ms = zDne(denStr);
  if (ms === null) return '';
  return denZUtc(ms - new Date(ms).getUTCDay() * 86400000);
}

/** Týdny okna, od toho, ve kterém okno začíná, po ten, ve kterém je
    dnešek. Poslední je rozdělaný a to je v pořádku: pořád běží. */
function tydnyOkna(od, doDne) {
  const a = zDne(od);
  const b = zDne(doDne);
  const ven = [];
  if (a === null || b === null) return ven;
  for (let t = a; t <= b && ven.length < TYDNU_STROP; t += 7 * 86400000) ven.push(denZUtc(t));
  return ven;
}

/** Den z času v sekundách, jak ho dává statistika u týdne. */
function denZUnixu(x) {
  const n = Math.round(Number(x));
  if (!Number.isFinite(n) || n <= 0) return '';
  return denZUtc(n * 1000);
}

/* ----------------------------------------------------------------
   Čtení jednoho repozitáře.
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
async function commity(k, repo, okno) {
  const odDne = okno.od;
  const od = odDne + 'T00:00:00Z';
  const vychozi = await vychoziVetev(k, repo);
  const seznam = await k.strankuj('/repos/' + repo + '/branches', { stran: 1 });

  const jmena = [];
  for (const v of seznam || []) {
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
    for (const c of kus || []) {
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
      // Okno se hlídá i tady, ne jen v dotazu. Spodní hranici filtruje
      // GitHub sám, ale horní žádná není: datum commitu si nastavuje ten,
      // kdo commituje, takže commit z příštího týdne je běžná porucha
      // hodin, ne útok. Bez tohohle by spadl mimo všechny týdny, ale do
      // součtu za repozitář, a soubor by si odporoval sám se sebou.
      if (kdy < okno.od || kdy > okno.dnesek) continue;
      ven.push({ gh, den: kdy, repo, vetev });
    }
  }
  return ven;
}

/** Přidané a ubrané řádky po týdnech a po lidech.

    Tohle je odpověď na otázku "jak moc na tom dělal", kterou počet
    commitů nedává: jeden commit může být překlep i tisíc řádků.

    Čte se jedním dotazem na celý repozitář. Endpoint vrací celý rok
    zpátky, bere se z něj jen okno, a jen týdny, ve kterých se něco stalo.
    Řádky jsou z VÝCHOZÍ VĚTVE, viz hlavička souboru. */
async function statistiky(k, repo, odDne, dnesek) {
  const data = await k.dotaz('/repos/' + repo + '/stats/contributors');
  if (!Array.isArray(data)) {
    // 202 se řeší v github.js opakováním. Když místo seznamu přijde
    // něco jiného, je repozitář prázdný nebo tak velký, že to GitHub
    // odmítá počítat. Ani jedno není důvod položit běh.
    throw new Error('statistika nepřišla jako seznam');
  }

  const ven = [];
  for (const c of data) {
    if (!c || typeof c !== 'object') continue;
    const gh = ucet(c.author);
    if (!gh) continue;
    for (const t of Array.isArray(c.weeks) ? c.weeks : []) {
      if (!t || typeof t !== 'object') continue;
      const kdy = denZUnixu(t.w);
      if (!kdy || kdy < odDne || kdy > dnesek) continue;
      const pridano = cislo(t.a, RADKU_STROP);
      const ubrano = cislo(t.d, RADKU_STROP);
      if (!pridano && !ubrano) continue;
      // Neděle se dopočítá, i když ji GitHub posílá rovnou: týden v souboru
      // musí sedět na týden okna, jinak by se řádky ztratily mezi řádky.
      ven.push({ gh, repo, tyden: nedele(kdy), pridano, ubrano });
    }
  }
  return ven;
}

/** Otevřené pull requesty. Autor, první z vyžádaných revidujících,
    stáří ve dnech a číslo. Nadpis ani popis se nečtou. */
async function pullRequestyOtevrene(k, repo, dnesek) {
  // Řadí se na straně GitHubu od nejstaršího. U repozitáře, kde leží víc
  // než sto otevřených pull requestů, by výchozí řazení poslalo na první
  // stránku ty nejnovější, a vypadly by právě ty, které leží nejdéle,
  // tedy přesně ty, kvůli kterým se to čte.
  const seznam = await k.strankuj(
    '/repos/' + repo + '/pulls?state=open&sort=created&direction=asc', { stran: 1 });

  const ven = [];
  for (const p of seznam || []) {
    if (!p || typeof p !== 'object') continue;
    const c = cisloPolozky(p.number);
    if (!c) continue;

    // Vyžádaní revidující. Appka má na revizi jedno pole, takže se bere
    // první podle abecedy: kdo revizi čeká, je vidět, a řazení podle
    // abecedy je jediné, které dá pokaždé stejný soubor. Pořadí z API
    // stejné být nemusí a měnit se soubor kvůli tomu nemá.
    const revidujici = Array.isArray(p.requested_reviewers)
      ? p.requested_reviewers.map(ucet).filter(Boolean).sort()
      : [];

    ven.push({
      cislo: c,
      kdo: ucet(p.user),
      revize: revidujici[0] || '',
      dnu: rozdilDnu(denZApi(p.created_at) || dnesek, dnesek),
      repo,
      pridano: 0,
      ubrano: 0,
      souboru: 0,
      revizi: 0,
    });
  }
  return ven;
}

/** Pull requesty, které se v okně zavřely, sloučené i nesloučené.

    Otevřený pull request je stav, sloučený je práce, a bez toho druhého
    se nedá říct, kolik toho kdo za období udělal: tým, který všechno
    slučuje, měl v souboru samé nuly.

    Řadí se podle poslední změny odshora, protože zavřený pull request se
    už nemění, takže ty čerstvě zavřené jsou nahoře. Dvě stránky, tedy
    dvě stě kusů, na měsíc bohatě stačí. */
async function pullRequestyUzavrene(k, repo, odDne, dnesek) {
  const seznam = await k.strankuj(
    '/repos/' + repo + '/pulls?state=closed&sort=updated&direction=desc', { stran: 2 });

  const ven = [];
  for (const p of seznam || []) {
    if (!p || typeof p !== 'object') continue;
    const c = cisloPolozky(p.number);
    if (!c) continue;
    const slouceno = denZApi(p.merged_at);
    const zavreno = denZApi(p.closed_at);
    const kdy = slouceno || zavreno;
    // Mimo okno, tedy stará práce. Seznam jde odshora, ale končit na první
    // takové položce nejde: pořadí je podle poslední změny, ne podle
    // zavření, a stará věc se dá okomentovat i dnes.
    if (!kdy || kdy < odDne || kdy > dnesek) continue;

    ven.push({
      cislo: c,
      kdo: ucet(p.user),
      slouceno: !!slouceno,
      kdy,
      dnu: rozdilDnu(kdy, dnesek),
      repo,
      pridano: 0,
      ubrano: 0,
      souboru: 0,
      revizi: 0,
    });
  }
  return ven;
}

/** Podrobnosti jednoho pull requestu: kolik řádků přibylo, kolik ubylo
    a kolika souborů se to dotklo. Seznam pull requestů tahle tři čísla
    nenese, jsou jen v odpovědi na jeden kus, proto ten dotaz navíc.

    Odpověď nese i nadpis a popis, tedy cizí text. Nikdo se jich tady
    nedotkne, stejně jako u commitů. */
async function podrobnostiPr(k, repo, n) {
  const p = await k.dotaz('/repos/' + repo + '/pulls/' + n);
  if (!p || typeof p !== 'object') return null;
  return {
    pridano: cislo(p.additions, RADKU_STROP),
    ubrano: cislo(p.deletions, RADKU_STROP),
    souboru: cislo(p.changed_files, CISLO_STROP),
  };
}

/** Revize jednoho pull requestu. Kdo ho revidoval, jednou za člověka.

    Revize je práce, která dnes není vidět nikde: kdo celý týden čte cizí
    kód, má nula commitů. Počítá se jednou za člověka a pull request, ne
    jednou za každou poznámku, jinak by upovídaná revize vypadala jako
    deset revizí. Vlastní pull request se nepočítá: revize je práce na
    cizím. Text revize se nečte, jen účet a den. */
async function revizePr(k, repo, n, autor, odDne, dnesek) {
  const seznam = await k.strankuj('/repos/' + repo + '/pulls/' + n + '/reviews', { stran: 1 });
  const videne = new Set();
  const ven = [];
  for (const r of seznam || []) {
    if (!r || typeof r !== 'object') continue;
    const gh = ucet(r.user);
    if (!gh) continue;
    if (autor && gh.toLowerCase() === autor.toLowerCase()) continue;
    const kdy = denZApi(r.submitted_at);
    if (!kdy || kdy < odDne || kdy > dnesek) continue;
    const klic = gh.toLowerCase();
    if (videne.has(klic)) continue;
    videne.add(klic);
    ven.push({ gh, repo, cislo: n, kdy });
  }
  return ven;
}

/** Otevřené issues, které někdo má. Bez přiřazení se do rozdělovníku
    nemají jak dostat, tak se ani nesbírají.

    Endpoint issues vrací i pull requesty, ty se poznají podle pole
    pull_request a zahazují se: jednou v seznamu stačí. */
async function issuesOtevrene(k, repo, dnesek) {
  const seznam = await k.strankuj(
    '/repos/' + repo + '/issues?state=open&sort=created&direction=asc', { stran: 1 });

  const ven = [];
  for (const i of seznam || []) {
    if (!i || typeof i !== 'object') continue;
    if (i.pull_request) continue;
    const c = cisloPolozky(i.number);
    if (!c) continue;

    const komu = Array.isArray(i.assignees)
      ? i.assignees.map(ucet).filter(Boolean).sort()
      : [];
    const kdo = ucet(i.assignee) || komu[0] || '';
    if (!kdo) continue;

    ven.push({ cislo: c, kdo, dnu: rozdilDnu(denZApi(i.created_at) || dnesek, dnesek), repo });
  }
  return ven;
}

/** Issues zavřené v okně. Otevřené issue je dluh, zavřené je práce,
    a report, který ukazuje jen dluhy, vypadá pořád stejně.

    Počítá se tomu, kdo issue měl přiřazené, ne tomu, kdo ho zavřel:
    kdo ho zavřel, není v seznamu, a doptávat se na každý kus zvlášť
    kvůli jednomu poli nestojí za dotaz navíc. */
async function issuesZavrene(k, repo, odDne, dnesek) {
  const seznam = await k.strankuj(
    '/repos/' + repo + '/issues?state=closed&sort=updated&direction=desc', { stran: 1 });

  const ven = [];
  for (const i of seznam || []) {
    if (!i || typeof i !== 'object') continue;
    if (i.pull_request) continue;
    if (!cisloPolozky(i.number)) continue;
    const kdy = denZApi(i.closed_at);
    if (!kdy || kdy < odDne || kdy > dnesek) continue;

    const komu = Array.isArray(i.assignees)
      ? i.assignees.map(ucet).filter(Boolean).sort()
      : [];
    const kdo = ucet(i.assignee) || komu[0] || '';
    if (!kdo) continue;

    ven.push({ kdo, kdy, repo });
  }
  return ven;
}

/** Celý jeden repozitář. Vrací i stav, protože nula řádků kvůli
    nedopočítané statistice není nula práce. */
async function jedenRepozitar(k, repo, okno) {
  const c = await commity(k, repo, okno);
  const otevrene = await pullRequestyOtevrene(k, repo, okno.dnesek);
  const uzavrene = await pullRequestyUzavrene(k, repo, okno.od, okno.dnesek);
  const iss = await issuesOtevrene(k, repo, okno.dnesek);
  const issZ = await issuesZavrene(k, repo, okno.od, okno.dnesek);

  // Statistika je doplněk, ne povinný zdroj. Když se nedopočítá, běh
  // pokračuje a v souboru je to napsané stavem, ne nulou.
  let radky = [];
  let stav = 'ok';
  try {
    radky = await statistiky(k, repo, okno.od, okno.dnesek);
  } catch (e) {
    stav = 'bezStatistiky';
    console.warn('Tým: ' + repo + ' je bez statistiky řádků, běh pokračuje. ' +
      'GitHub si ji počítá až na první zeptání, tak to zkusí příští běh. (' +
      String(e.message).slice(0, 120) + ')');
  }

  // Podrobnosti a revize stojí dotaz na kus, takže se čtou jen u pull
  // requestů, které v okně žijí, a od nejnovějšího. Otevřené jdou první:
  // u nich je odpověď na otázku, kdo na čem dělá teď.
  const vyber = otevrene.concat(uzavrene)
    .slice()
    .sort((a, b) => b.cislo - a.cislo)
    .slice(0, STROP_PR_DOTAZU);

  const revize = [];
  for (const p of vyber) {
    try {
      const d = await podrobnostiPr(k, repo, p.cislo);
      if (d) {
        p.pridano = d.pridano;
        p.ubrano = d.ubrano;
        p.souboru = d.souboru;
      }
      const r = await revizePr(k, repo, p.cislo, p.kdo, okno.od, okno.dnesek);
      p.revizi = r.length;
      for (const x of r) revize.push(x);
    } catch (e) {
      // Jeden pull request se mezitím smazal nebo se na něj nedosáhne.
      // Je to jeden řádek z mnoha, ne důvod položit hodinový běh.
      console.warn('Tým: podrobnosti k ' + repo + '#' + p.cislo +
        ' se nepovedlo přečíst, jde se dál. (' + String(e.message).slice(0, 120) + ')');
    }
  }

  console.log('Tým: ' + repo + ', ' + c.length + ' commitů, ' + otevrene.length +
    ' otevřených PR, ' + uzavrene.filter((x) => x.slouceno).length + ' sloučených, ' +
    iss.length + ' přiřazených issues, ' + issZ.length + ' zavřených, ' +
    revize.length + ' revizí, stav ' + stav + '.');

  return {
    stav,
    commity: c,
    radky,
    otevrene,
    uzavrene,
    issues: iss,
    issuesZavrene: issZ,
    revize,
  };
}

/* ----------------------------------------------------------------
   Složení souhrnu. Odsud dál se nesahá na síť, jen se počítá.
   ---------------------------------------------------------------- */

/** Řádek člověka i s rozpadem po týdnech a po repozitářích.

    Vzniká výhradně počítáním nad tím, co se přečetlo, takže se do něj
    nemá jak dostat cizí text mimo jméno větve.

    Součty jsou schválně počítané z týdnů a z repozitářů, ne vedle nich:
    co je v souboru napsané jako součet, se z něj musí dát i sečíst,
    jinak by obrazovka ukazovala dvě různé pravdy podle toho, který
    řádek zrovna čte. */
function slozLidi(sebrane, okno) {
  const podle = new Map();

  function radek(gh) {
    if (!podle.has(gh)) {
      const tydny = new Map();
      for (const t of okno.tydny) {
        tydny.set(t, { od: t, commitu: 0, dny: new Set(), pridano: 0, ubrano: 0 });
      }
      podle.set(gh, {
        gh, tydny, repa: new Map(),
        souboru: 0, pr: 0, prSloucenych: 0, prZavrenych: 0,
        revizi: 0, issues: 0, issuesZavrenych: 0,
        vetev: '', repo: '', kdy: '',
      });
    }
    return podle.get(gh);
  }

  function tyden(r, denStr) {
    return r.tydny.get(nedele(denStr)) || null;
  }

  function repoRadek(r, repo) {
    if (!r.repa.has(repo)) {
      r.repa.set(repo, { repo, commitu: 0, pridano: 0, ubrano: 0, kdy: '' });
    }
    return r.repa.get(repo);
  }

  for (const c of sebrane.commity) {
    const r = radek(c.gh);
    const t = tyden(r, c.den);
    if (t) { t.commitu++; t.dny.add(c.den); }
    const rp = repoRadek(r, c.repo);
    rp.commitu++;
    if (c.den >= rp.kdy) rp.kdy = c.den;
    // Poslední den vyhrává, a s ním větev i repozitář. Otázka nad tabulkou
    // zní "na čem dělá teď", ne "kde má nejvíc commitů".
    //
    // Při shodě dne vyhrává ta pozdější větev v pořadí, ve kterém se
    // četly, tedy ne ta výchozí. Kdo má dnes commit na mainu i na svojí
    // větvi, dělá na té svojí, a to je užitečnější odpověď. Pořadí je
    // pevné (výchozí větev, pak abecedně), takže je to pokaždé stejné.
    if (c.den >= r.kdy) { r.kdy = c.den; r.vetev = c.vetev; r.repo = c.repo; }
  }

  for (const x of sebrane.radky) {
    const r = radek(x.gh);
    const t = tyden(r, x.tyden);
    if (t) { t.pridano += x.pridano; t.ubrano += x.ubrano; }
    const rp = repoRadek(r, x.repo);
    rp.pridano += x.pridano;
    rp.ubrano += x.ubrano;
  }

  for (const p of sebrane.otevrene) {
    if (p.kdo) radek(p.kdo).pr++;
  }
  for (const p of sebrane.uzavrene) {
    if (!p.kdo) continue;
    const r = radek(p.kdo);
    if (p.slouceno) {
      r.prSloucenych++;
      // Soubory se počítají jen u sloučené práce. U otevřeného pull
      // requestu se ještě mění a započítat ho teď i po sloučení by ten
      // objem ukázalo dvakrát.
      r.souboru += p.souboru;
    } else {
      r.prZavrenych++;
    }
  }
  for (const x of sebrane.revize) {
    radek(x.gh).revizi++;
  }
  for (const i of sebrane.issues) {
    radek(i.kdo).issues++;
  }
  for (const i of sebrane.issuesZavrene) {
    radek(i.kdo).issuesZavrenych++;
  }

  const ven = [];
  for (const r of podle.values()) {
    const tydny = okno.tydny.map(function (t) {
      const x = r.tydny.get(t);
      return {
        od: t,
        commitu: cislo(x.commitu, CISLO_STROP),
        dnu: cislo(x.dny.size, 7),
        pridano: cislo(x.pridano, RADKU_STROP),
        ubrano: cislo(x.ubrano, RADKU_STROP),
      };
    });
    const soucet = (klic) => tydny.reduce((a, x) => a + x[klic], 0);

    const repa = Array.from(r.repa.values())
      .map((x) => ({
        repo: x.repo,
        commitu: cislo(x.commitu, CISLO_STROP),
        pridano: cislo(x.pridano, RADKU_STROP),
        ubrano: cislo(x.ubrano, RADKU_STROP),
        kdy: x.kdy,
      }))
      .sort(function (a, b) {
        if (b.commitu !== a.commitu) return b.commitu - a.commitu;
        return a.repo < b.repo ? -1 : (a.repo > b.repo ? 1 : 0);
      });

    ven.push({
      gh: r.gh,
      commitu: cislo(soucet('commitu'), CISLO_STROP),
      dnuPrace: cislo(soucet('dnu'), okno.dnu),
      pridano: cislo(soucet('pridano'), RADKU_STROP),
      ubrano: cislo(soucet('ubrano'), RADKU_STROP),
      souboru: cislo(r.souboru, CISLO_STROP),
      pr: cislo(r.pr, CISLO_STROP),
      prSloucenych: cislo(r.prSloucenych, CISLO_STROP),
      prZavrenych: cislo(r.prZavrenych, CISLO_STROP),
      revizi: cislo(r.revizi, CISLO_STROP),
      issues: cislo(r.issues, CISLO_STROP),
      issuesZavrenych: cislo(r.issuesZavrenych, CISLO_STROP),
      vetev: r.vetev,
      repo: r.repo,
      kdy: r.kdy,
      tydny,
      repa,
    });
  }

  // Nejvíc práce nahoru, při shodě podle objemu a pak podle jména. Úplné
  // řazení je podmínka, ne kosmetika: stejná data musí dát bajt po bajtu
  // stejný soubor, jinak by hodinový běh commitoval pořád dokola.
  //
  // Objem rozhoduje mezi lidmi se stejným počtem commitů, a to schválně:
  // pět commitů po tisíci řádcích a pět překlepů je jiná práce, a když
  // se počet nerozliší, má rozlišit objem. Teprve při shodě obojího
  // rozhoduje jméno, protože pořadí musí být pokaždé stejné.
  ven.sort(function (a, b) {
    if (b.commitu !== a.commitu) return b.commitu - a.commitu;
    const objemA = a.pridano + a.ubrano;
    const objemB = b.pridano + b.ubrano;
    if (objemB !== objemA) return objemB - objemA;
    return a.gh < b.gh ? -1 : (a.gh > b.gh ? 1 : 0);
  });
  return ven.slice(0, STROP_LIDI);
}

/** Týdny za celý tým. Počítá se z lidí, kteří v souboru zůstali, ne
    z toho, co se přečetlo: součet, který se ze souboru nedá odvodit,
    je horší než součet o dva commity nižší. */
function slozTydny(lide, okno) {
  return okno.tydny.map(function (t, i) {
    let commitu = 0;
    let pridano = 0;
    let ubrano = 0;
    let lidi = 0;
    for (const c of lide) {
      const x = c.tydny[i];
      if (!x) continue;
      commitu += x.commitu;
      pridano += x.pridano;
      ubrano += x.ubrano;
      // Kdo ten týden něco commitnul. Odpověď na otázku, jestli se na tom
      // dělá pořád, nebo se to zastavilo.
      if (x.commitu > 0) lidi++;
    }
    return {
      od: t,
      commitu: cislo(commitu, CISLO_STROP),
      pridano: cislo(pridano, RADKU_STROP),
      ubrano: cislo(ubrano, RADKU_STROP),
      lidi: cislo(lidi, LIDI_STROP),
    };
  });
}

/** Repozitáře. Pořadí je pořadí z konfigurace, takže vlastní repozitář
    je první a soubor se nemíchá jen tím, že se v jednom týdnu dělalo
    jinde.

    Čísla jsou tady za celý repozitář, tedy i za lidi, kteří se do tabulky
    nevešli. Součet přes lidi proto může být nižší, nikdy vyšší, a ověření
    to takhle hlídá. */
/** Poslední známé řádky z tym.json, podle repozitáře.

    PROČ TO TU JE. Statistiku řádků si GitHub počítá až na první zeptání
    a do té doby odpovídá 202 bez dat. Repozitář pak dostane stav
    bezStatistiky, ale čísla z něj vypadla jako nula, protože se skládají
    ze seznamu, ve kterém ten repozitář prostě není. Příští běh už čísla
    dostal, takže se soubor hodinu po hodině přepínal mezi nulou a
    skutečností. Pojistka v zapis.js, která nezapisuje stejný obsah, se
    tím obcházela: obsah stejný nebyl, jen se střídal.

    Appka o tom neví a vědět nemusí, ta si při stavu bezStatistiky řádky
    zamlčí celé (viz preview/moduly/72-github.js:590). Vada je v souboru,
    ne na obrazovce, a přesunem do databáze by se přestěhovala, ne
    opravila.

    Chybějící nebo rozbitý cíl je totéž jako prázdno. Spadnout kvůli
    tomu, že se nedá přečíst minulý běh, by znamenalo, že se kvůli
    doplňku zahodí celý sběr. */
function posledniZnamaCisla() {
  const znamo = new Map();
  try {
    if (!fs.existsSync(SOUBORY.cil)) return znamo;
    const stary = nacti(SOUBORY.cil);
    if (!stary || !Array.isArray(stary.repa)) return znamo;
    for (const r of stary.repa) {
      if (!r || typeof r.repo !== 'string') continue;
      const p = Number(r.pridano), u = Number(r.ubrano);
      if (!Number.isFinite(p) || !Number.isFinite(u)) continue;
      znamo.set(r.repo, { pridano: p, ubrano: u });
    }
  } catch (e) {
    console.warn('Tým: minulý tym.json nejde přečíst, řádky se ponesou jako nula. (' +
      String(e.message).slice(0, 120) + ')');
  }
  return znamo;
}

function slozRepa(sebrane, minule) {
  const podle = new Map();
  for (const r of sebrane.repa) {
    podle.set(r.repo, {
      repo: r.repo,
      stav: r.stav,
      commitu: 0, pridano: 0, ubrano: 0,
      pr: 0, prSloucenych: 0, prZavrenych: 0,
      revizi: 0, issues: 0, issuesZavrenych: 0,
      lidi: new Set(), kdy: '',
    });
  }
  const radek = (repo) => podle.get(repo) || null;

  for (const c of sebrane.commity) {
    const r = radek(c.repo);
    if (!r) continue;
    r.commitu++;
    r.lidi.add(c.gh.toLowerCase());
    if (c.den >= r.kdy) r.kdy = c.den;
  }
  for (const x of sebrane.radky) {
    const r = radek(x.repo);
    if (!r) continue;
    r.pridano += x.pridano;
    r.ubrano += x.ubrano;
  }
  for (const p of sebrane.otevrene) {
    const r = radek(p.repo);
    if (r) r.pr++;
  }
  for (const p of sebrane.uzavrene) {
    const r = radek(p.repo);
    if (!r) continue;
    if (p.slouceno) r.prSloucenych++;
    else r.prZavrenych++;
  }
  for (const x of sebrane.revize) {
    const r = radek(x.repo);
    if (r) r.revizi++;
  }
  for (const i of sebrane.issues) {
    const r = radek(i.repo);
    if (r) r.issues++;
  }
  for (const i of sebrane.issuesZavrene) {
    const r = radek(i.repo);
    if (r) r.issuesZavrenych++;
  }

  return Array.from(podle.values()).map((r) => {
    // Repozitář, kterému se statistika nedopočítala, si nechá poslední
    // známá čísla místo nuly. Stav bezStatistiky u něj zůstává, takže
    // se nic nepředstírá: appka podle něj řádky stejně zamlčí, a soubor
    // se přestane přepínat tam a zpět.
    let pridano = r.pridano, ubrano = r.ubrano;
    if (r.stav === 'bezStatistiky' && minule && minule.has(r.repo)) {
      const z = minule.get(r.repo);
      pridano = z.pridano;
      ubrano = z.ubrano;
    }
    return {
      repo: r.repo,
      stav: r.stav,
      commitu: cislo(r.commitu, CISLO_STROP),
      pridano: cislo(pridano, RADKU_STROP),
      ubrano: cislo(ubrano, RADKU_STROP),
      pr: cislo(r.pr, CISLO_STROP),
      prSloucenych: cislo(r.prSloucenych, CISLO_STROP),
      prZavrenych: cislo(r.prZavrenych, CISLO_STROP),
      revizi: cislo(r.revizi, CISLO_STROP),
      issues: cislo(r.issues, CISLO_STROP),
      issuesZavrenych: cislo(r.issuesZavrenych, CISLO_STROP),
      lidi: cislo(r.lidi.size, LIDI_STROP),
      kdy: r.kdy,
    };
  });
}

/** Nadpis se skládá, neopisuje. Viz hlavička souboru. */
function nadpisPr(cis) { return 'PR #' + cis; }
function nadpisIssue(cis) { return 'Issue #' + cis; }

/** Odkaz se skládá taky. Adresa z API by byla cizí řetězec a odkaz je to
    jediné, na co se na obrazovce dá kliknout. */
function odkaz(repo, druh, cis) {
  return 'https://github.com/' + repo + '/' + druh + '/' + cis;
}

function slozPr(sebrane) {
  const ven = sebrane.otevrene.map(function (p) {
    return {
      id: p.repo + '#' + p.cislo,
      nadpis: nadpisPr(p.cislo),
      kdo: p.kdo,
      revize: p.revize,
      revizi: cislo(p.revizi, CISLO_STROP),
      dnu: cislo(p.dnu, CISLO_STROP),
      pridano: cislo(p.pridano, RADKU_STROP),
      ubrano: cislo(p.ubrano, RADKU_STROP),
      souboru: cislo(p.souboru, CISLO_STROP),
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

/** Sloučené pull requesty, od nejčerstvějšího. Tohle je jediný seznam
    v souboru, který mluví o hotové práci: otevřené jsou dluh, issues jsou
    dluh, tohle je "co se povedlo zavřít". */
function slozSloucene(sebrane) {
  const ven = sebrane.uzavrene.filter((p) => p.slouceno).map(function (p) {
    return {
      id: p.repo + '#' + p.cislo,
      nadpis: nadpisPr(p.cislo),
      kdo: p.kdo,
      kdy: p.kdy,
      dnu: cislo(p.dnu, CISLO_STROP),
      revizi: cislo(p.revizi, CISLO_STROP),
      pridano: cislo(p.pridano, RADKU_STROP),
      ubrano: cislo(p.ubrano, RADKU_STROP),
      souboru: cislo(p.souboru, CISLO_STROP),
      repo: p.repo,
      url: odkaz(p.repo, 'pull', p.cislo),
    };
  });
  ven.sort(function (a, b) {
    if (a.dnu !== b.dnu) return a.dnu - b.dnu;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });
  return ven.slice(0, STROP_SLOUCENYCH);
}

function slozIssues(sebrane) {
  const ven = sebrane.issues.map(function (i) {
    return {
      id: i.repo + '#' + i.cislo,
      nadpis: nadpisIssue(i.cislo),
      kdo: i.kdo,
      dnu: cislo(i.dnu, CISLO_STROP),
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

/* ----------------------------------------------------------------
   Konfigurace repozitářů.
   ---------------------------------------------------------------- */

/** Řádky ze souboru tym/repa.txt. Soubor být nemusí: výchozí je vlastní
    repozitář a ten se bere z prostředí. Za mřížkou je komentář. */
function zeSouboru(soubor) {
  const cesta = soubor === undefined ? SOUBORY.repa : soubor;
  if (!cesta) return [];
  let text = '';
  try {
    text = fs.readFileSync(cesta, 'utf8');
  } catch (e) {
    return [];
  }
  return text.split('\n').map((s) => s.replace(/#.*$/, '').trim()).filter(Boolean);
}

/** Seznam repozitářů ke čtení, v pořadí, ve kterém se budou číst.

    Skládá se ze tří míst: vlastní repozitář (GITHUB_REPOSITORY, dává ho
    Actions samo), soubor tym/repa.txt a proměnná TYM_REPA. Vlastní je
    vždycky první a je povinný, protože je to ten jediný, na který token
    z Actions dosáhne jistě. Ostatní jsou navíc a běh se bez nich obejde.

    Zadané do volání přebíjí všechno ostatní a soubor se pak nečte:
    zkouška nasucho si tak řekne přesně o to, co má ve vzorku, a nesbírá
    přitom nic z konfigurace, která se mezitím v repozitáři změnila. */
function repozitare(volby) {
  const v = (volby && typeof volby === 'object') ? volby : { zadane: volby };
  const ven = [];
  const pridej = function (x) {
    const r = repoJmeno(String(x === undefined || x === null ? '' : x).trim());
    if (r && ven.indexOf(r) < 0 && ven.length < STROP_REPA) ven.push(r);
  };

  if (v.zadane !== undefined && v.zadane !== null) {
    String(v.zadane).split(',').forEach(pridej);
    return ven;
  }

  pridej(process.env.GITHUB_REPOSITORY);
  for (const radek of zeSouboru(v.soubor)) pridej(radek);
  String(process.env.TYM_REPA || '').split(',').forEach(pridej);
  return ven;
}

/** Hláška o repozitáři, který se nepovedlo přečíst. Musí být srozumitelná
    tomu, kdo ji uvidí v běhu za půl roku, protože nejčastější důvod není
    porucha, ale to, že token dál nedosáhne, a to není poznat z čísla. */
function hlaskaOPravu(repo, e) {
  const zprava = String(e && e.message ? e.message : e).slice(0, 200);
  if (!/HTTP (401|403|404)/.test(zprava)) {
    return 'Tým: repozitář ' + repo + ' se nepovedlo přečíst, běh pokračuje bez něj. (' +
      zprava + ')';
  }
  return 'Tým: na repozitář ' + repo + ' token nedosáhne (' + zprava + '). ' +
    'GITHUB_TOKEN, který Actions dává sám, platí jen na repozitář, ve kterém běh běží. ' +
    'Na další je potřeba vlastní token jen ke čtení v tajemství TYM_TOKEN, nebo pustit ' +
    'stejnou práci v tom repozitáři zvlášť, viz tym/README.md. Běh pokračuje bez něj ' +
    'a ten repozitář má v tym.json stav chybi, ať se z nul nedá vyčíst, že se tam nedělá.';
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

/** Sběr. Volby se dají podstrčit celé, viz nasucho.js: stahni místo
    sítě, dnes místo dneška, repa místo prostředí. */
async function sber(volby) {
  const v = volby || {};
  const dnes = v.dnes || new Date();
  /* Dny se tady počítají v UTC, ne místně. Dny z API (commity, pull
     requesty, issues) přicházejí jako ISO z toISOString a řežou se
     přes denZApi, tedy v UTC; kdyby dnešek stál na místním dni, bylo by
     mezi půlnocí a druhou ráno (1:20 v Prazi je ještě včera v UTC)
     okno o den delší a stářím hůř: GitHub Action, který běží nad ránem
     evropského času, by počítal commity z dneška jako včerejší. Dny
     okna proto vycházejí z denZUtc na tíž hodnotu jako dny z API. */
  const dnesek = denZUtc(dnes.getTime());

  // Okno. Zadaný počet dní se posune na neděli, aby byly týdny celé
  // a součet týdnů dal součet za okno. Strop je tvrdý: delší okno by
  // nafouklo soubor, který má appka přečíst na telefonu.
  // Kratší okno než týden nedává smysl: týden je nejmenší kus, po kterém
  // se to v souboru rozpadá, a jeden neúplný týden není trend.
  const zadanoDnu = Math.max(7, cislo(v.dnu || process.env.TYM_DNU || DNU, DNU_STROP) || DNU);
  const odDne = nedele(denZUtc(dnes.getTime() - zadanoDnu * 86400000));
  const dnuOkna = rozdilDnu(odDne, dnesek) + 1;
  const okno = { od: odDne, dnesek, dnu: dnuOkna, tydny: tydnyOkna(odDne, dnesek) };

  const repa = repozitare({ zadane: v.repa, soubor: v.soubor });
  if (!repa.length) {
    throw new Error('není co číst: chybí GITHUB_REPOSITORY, tym/repa.txt i TYM_REPA ' +
      've tvaru vlastnik/jmeno');
  }

  const k = v.klient || klient({
    stahni: v.stahni,
    // Vlastní token má přednost. Bez něj se čte jen vlastní repozitář,
    // protože dál GITHUB_TOKEN z Actions nedosáhne.
    token: v.token || process.env.TYM_TOKEN || process.env.GITHUB_TOKEN,
    prodlevaMs: v.prodlevaMs,
    dotazuStrop: v.dotazuStrop || (STROP_DOTAZU_NA_REPO * repa.length + 40),
  });

  const sebrane = {
    commity: [], radky: [], otevrene: [], uzavrene: [],
    issues: [], issuesZavrene: [], revize: [], repa: [],
  };

  for (let i = 0; i < repa.length; i++) {
    const repo = repa[i];
    try {
      const kus = await jedenRepozitar(k, repo, okno);
      sebrane.commity = sebrane.commity.concat(kus.commity);
      sebrane.radky = sebrane.radky.concat(kus.radky);
      sebrane.otevrene = sebrane.otevrene.concat(kus.otevrene);
      sebrane.uzavrene = sebrane.uzavrene.concat(kus.uzavrene);
      sebrane.issues = sebrane.issues.concat(kus.issues);
      sebrane.issuesZavrene = sebrane.issuesZavrene.concat(kus.issuesZavrene);
      sebrane.revize = sebrane.revize.concat(kus.revize);
      sebrane.repa.push({ repo, stav: kus.stav });
    } catch (e) {
      // První repozitář je ten vlastní a je povinný. Když se neozve,
      // skončí to tady: prázdný soubor by se zapsal jako výsledek
      // a smazal by tím včerejší pravdu o tom, kdo na čem dělá.
      if (i === 0) throw new Error(repo + ': ' + e.message);
      sebrane.repa.push({ repo, stav: 'chybi' });
      console.warn(hlaskaOPravu(repo, e));
    }
  }

  const lide = slozLidi(sebrane, okno);

  return {
    verze: VERZE,
    vzniklo: dnesek,
    od: okno.od,
    dnu: okno.dnu,
    repa: slozRepa(sebrane, posledniZnamaCisla()),
    lide,
    tydny: slozTydny(lide, okno),
    pr: slozPr(sebrane),
    sloucene: slozSloucene(sebrane),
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
  console.log('Tým: hotovo, ' + navrh.repa.length + ' repozitářů, ' + navrh.lide.length +
    ' lidí, ' + navrh.tydny.length + ' týdnů, ' + navrh.pr.length + ' otevřených PR, ' +
    navrh.sloucene.length + ' sloučených, ' + navrh.issues.length +
    ' issues, uloženo do ' + SOUBORY.navrh);
}

if (require.main === module) main();

module.exports = {
  sber, commity, statistiky, pullRequestyOtevrene, pullRequestyUzavrene,
  podrobnostiPr, revizePr, issuesOtevrene, issuesZavrene, vychoziVetev,
  slozLidi, slozTydny, slozRepa, slozPr, slozSloucene, slozIssues,
  posledniZnamaCisla,
  repozitare, zeSouboru, hlaskaOPravu, ucet, vetevJmeno, cislo, nedele, tydnyOkna,
  VERZE, DNU, DNU_STROP, TYDNU_STROP,
  STROP_LIDI, STROP_PR, STROP_SLOUCENYCH, STROP_ISSUES, STROP_REPA, STROP_VETVI,
  STROP_PR_DOTAZU, CISLO_STROP, RADKU_STROP, LIDI_STROP, JMENO, VETEV,
};
