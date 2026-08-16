/* ============================================================
   Etalon, Report, tedy co kdo udělal za období.

   Návrh je v docs/15-rozdelovnik-reporty-github.md, oddíl 2, datový
   model týmu v docs/14-tym.md.

   Nic se tady nepočítá. Období dá Etalon.data.obdobi(), souhrn nad
   přístrojem dá Etalon.data.report(od, do, kdo), činnost z GitHubu dá
   window.Etalon.zvenku.tym(). Tenhle soubor z toho jen skládá text
   a kreslí. Stejný vzor jako 70-terminy.js: když se změní pravidlo,
   mění se v datech, ne tady.

   Čtyři věci, na kterých obrazovka stojí:

   1. Období jsou tři možnosti, ne kalendář. Kalendář znamená dvě
      obrazovky a rozhodování, tohle je jedno ťuknutí. Člověk jsou dvě
      možnosti, já a všichni, výchozí je já, protože otázka zní, co jsem
      udělal, ne co dělá tým.
   2. Hodiny a commity stojí vedle sebe, protože to je ta zajímavá
      dvojice. Hodina bez výstupu i commit bez hodiny jsou obojí
      podezřelé a poznat se to dá jedině tak, že jsou obě čísla naráz
      vidět. Když se rozejdou, jedna rytá věta to pojmenuje jménem, ale
      pojmenuje k tomu obě období, a když se ta období nepotkají, mlčí.
   3. Commity jsou za JINÉ období než hodiny. Práce v Actions sbírá
      posledních zhruba třicet dní, kdežto report je za týden nebo za
      měsíc, a nedá se to sesadit: soubor nese součet za člověka, ne
      commity po dnech. Proto to u čísla, v nadpisu oddílu i v té ryté
      větě stojí napsané. Tvrdit, že je to za totéž období, by byla lež
      o cizí práci, a obvinit z ní jménem konkrétního člověka je z těch
      lží ta nejdražší.
   4. Výstup je text, ne obrázek. Text se dá opravit, než se odešle, a do
      schránky jde přesně to, co je vidět na displeji. Appka ho nikdy
      neodesílá sama, ten zámek platí dál.

   K tomu čtyři věci z tym/README.md (oddíl "Co musí obrazovka vědět,
   aby nelhala"), které se nesmí splést:

   1. Řádky (pridano/ubrano) u člověka jsou JEN z výchozí větve; u pr[]
      a sloucene[] jsou naopak z celého pull requestu, tedy i z větve.
      Dvě různá čísla pod stejným jménem, každé na svém objektu, nikdy
      se nesčítají ani nestaví vedle sebe bez dovětku.
   2. Nula může být stav, ne výsledek. repa[].stav má tři významy: ok
      je poctivé prázdno, bezStatistiky znamená, že GitHub řádky teprve
      počítá (commity a PR přitom platí a nuly řádků se NIKDY nevypíšou
      jako čísla), chybi znamená, že se na repozitář nedosáhlo a nedá
      se říct nic.
   3. Týden začíná NEDĚLÍ, tak ho dává GitHub. Popisky sloupců okna
      jsou neděle a lide[].tydny mají zaručeně stejný počet a pořadí
      týdnů jako kořenové tydny[].
   4. Součty sedí, ledaže něco useklo o strop: useknuté číslo se rovná
      přesně stropu a rovnost součtů se pak nikde netvrdí.

   A pravidla 5 až 7 z téhož oddílu: (5) období souboru není období
   reportu a stojí napsané u čísel i v textu do schránky; (6) stropy
   jdou po polích, drží je čtečka v app.js; (7) souboru není počet
   různých souborů, týž soubor ve dvou PR se počítá dvakrát.

   Prázdný stav je hlavní stav. Appka se otevírá prázdná a většina
   období v ní nic nemá, takže report nad prázdnem musí říct, že se nic
   nestalo, ne ukázat tabulku nul. Přepínač období přitom zůstane, aby
   se dalo jedním ťuknutím podívat jinam.

   Chybějící /tym.json není chyba. Bez něj se sloupec s commity nekreslí
   a report je jen z přístroje, tedy přesně to, co appka umí i v letadle.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně nesmí opřít.
  // Bez nich má obrazovka fungovat celá, jen tiše a bez dojezdu. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    cislo: function (el, text) { if (el) el.textContent = text; },
    lamely: function () {},
    zamitni: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Činnost z GitHubu. Čtenář bydlí v app.js, který se skládá až za
      moduly, takže se na něj nesmí sáhnout dřív než při kreslení. Když
      tam ještě není, je to totéž jako chybějící soubor: prázdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', od: '', dnu: 0, repa: [], lide: [], tydny: [],
      pr: [], sloucene: [], issues: [] };
  }

  // Výšku pásu týdnů tenhle soubor nezná a znát nemá. Stála tu
  // konstanta VYSKA_OKNA 28, která musela ručně sedět se <style> ve
  // fragmentu, tedy pátá rovnice mezi CSS a JS z těch, které ruší
  // 05-graf.js. Sloupce se teď píšou v procentech pásu a pás drží
  // jedině .s-report .okno přes --pas.

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, stav) {
    var x = q(el, klic);
    if (x) x.hidden = !stav;
    return x;
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. Hodiny ani
      commity nerostou a neklesají, ty se přepnutím období vymění za
      jiné, takže by šipka nahoru nebo dolů tvrdila něco, co se nestalo. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return jedna;
    if (n >= 2 && n <= 4) return dve;
    return pet;
  }

  /** Den i s rokem. Report se dělá i za loňský měsíc a "7. srpna" bez
      roku by u něj tvrdilo něco jiného, než co se počítalo. */
  function denRok(s) {
    if (!s) return '';
    return D.datum(s) + ' ' + D.zDne(s).getFullYear();
  }

  /** Od a do jednou větou. Rok se píše jednou a měsíc taky, když je
      stejný: "1. až 7. srpna 2026" se čte líp než dvakrát celé datum.
      Prázdná hranice znamená bez hranice, tak se to i napíše. */
  function rozsahDnu(od, do_) {
    if (!od && !do_) return 'celá historie přístroje';
    if (!od) return 'do ' + denRok(do_);
    if (!do_) return 'od ' + denRok(od);
    if (od === do_) return denRok(od);
    var a = D.zDne(od), b = D.zDne(do_);
    if (a.getFullYear() !== b.getFullYear()) return denRok(od) + ' až ' + denRok(do_);
    if (a.getMonth() === b.getMonth()) return a.getDate() + '. až ' + denRok(do_);
    return D.datum(od) + ' až ' + denRok(do_);
  }

  /** Kus práce jedním řádkem: číslo, název a v závorce klient. Sedne na
      zakázku i na posun fáze, protože obojí nese stejná tři pole. Řádek
      bez zakázky nemá číslo ani klienta a zůstane z něj jen název. */
  function popisKusu(x) {
    var s = ((x.cislo ? x.cislo + ' ' : '') + (x.nazev || '')).trim();
    if (x.klient) s += ' (' + x.klient + ')';
    return s;
  }

  /** Účet se pojmenuje jménem člověka, když se najde přes gh
      v nastaveni.lide, jinak zůstane holé přihlašovací jméno. Totéž
      pravidlo jako v dvojici: nikdo ze souboru nevypadne jen proto,
      že se ho nepodařilo spárovat. */
  function jmenoUctu(gh) {
    var c = gh ? D.clovekPodleGh(gh) : null;
    return c ? c.jm : (gh || '');
  }

  /** Výčet repozitářů do věty: "a/b", "a/b a c/d", "a/b, c/d a e/f". */
  function vycet(pole) {
    if (pole.length < 2) return pole.join('');
    return pole.slice(0, -1).join(', ') + ' a ' + pole[pole.length - 1];
  }

  /** Repozitáře, kterým GitHub řádky teprve počítá. Jejich nuly
      pridano/ubrano nic neříkají a přenášejí se i do čísel u lidí,
      takže se řádky v tom stavu zamlčí celé a řekne se věta. */
  function pocitane(t) {
    return t.repa.filter(function (r) { return r.stav === 'bezStatistiky'; })
      .map(function (r) { return r.repo; });
  }

  /** Repozitáře, na které se nedosáhlo. Nedá se o nich říct nic a
      v mailu už kolem čísel žádná obrazovka nebude, tak je věta
      jmenuje. */
  function nedosazene(t) {
    return t.repa.filter(function (r) { return r.stav === 'chybi'; })
      .map(function (r) { return r.repo; });
  }

  // ============================================================
  // STAV OBRAZOVKY
  //
  // Volba období a člověka leží na obrazovce, ne v datech. Je to otázka,
  // na kterou se člověk ptá teď, ne nastavení přístroje, a uložená volba
  // by příště odpovídala na něco, na co se nikdo neptal.
  // ============================================================

  var OBDOBI = ['tyden', 'mesic', 'odFaktury'];
  var KDO = ['ja', 'vsichni'];

  function volba(el, rada, moznosti) {
    var x = el.dataset[rada];
    if (moznosti.indexOf(x) < 0) {
      x = moznosti[0];
      el.dataset[rada] = x;
    }
    return x;
  }

  /** Vybraný segment dostane plnou tuš a jezdec voliče dojede pod něj.
      Volič se nepřestavuje z kódu, jen se na něm přehazuje značka
      a poloha jezdce: přepsat ho naslepo by shodilo zaostření
      z klávesnice zrovna na tom segmentu, který právě někdo zmáčkl. */
  function znacka(el, rada, vybrane) {
    var host = el.querySelector('[data-rada="' + rada + '"]');
    if (!host) return;
    var vse = host.querySelectorAll('[data-akce="' + rada + '"]');
    var kde = 0;
    [].forEach.call(vse, function (x, i) {
      var on = x.dataset.id === vybrane;
      if (on) kde = i;
      if (x.classList.contains('on') !== on) x.classList.toggle('on', on);
      var stav = on ? 'true' : 'false';
      if (x.getAttribute('aria-pressed') !== stav) x.setAttribute('aria-pressed', stav);
    });
    // Geometrie drážky: kolik segmentů se o ni dělí a pod kterým jezdec
    // stojí. Čte ji transform jezdce v etalon.css.
    host.style.setProperty('--segu', String(vse.length));
    host.style.setProperty('--seg', String(kde));
  }

  // ============================================================
  // HODINY PROTI COMMITŮM
  //
  // JEDNO PRAVIDLO NA CELÝ tym.json, TOTÉŽ, KTERÉ MÁ BOARD:
  //
  //   Řádek je účet z GitHubu, ne člověk. Účet se pojmenuje jménem
  //   člověka, když se najde přes nepovinné pole gh v nastaveni.lide,
  //   a jinak se ukáže pod svým holým přihlašovacím jménem. Nikdo
  //   z toho souboru nevypadne jen proto, že se ho nepodařilo spárovat.
  //
  // Proč takhle a ne opačně, tedy proč se nespárovaný účet nezamlčí:
  // je to táž zásada jako u jmenoCloveka() v data.js, kde se neznámé id
  // ukáže tak, jak stojí v datech, protože mrtvý odkaz musí být vidět.
  // Zamlčením by se ztratila práce, která se opravdu stala, a hlavně by
  // z jednoho souboru vycházely dva různé týmy: Board vypisuje účty,
  // Report by je ignoroval, a nikdo by nepoznal, který z nich lže.
  // Spárovat účet se dnes navíc nedá odnikud z appky, viz poslední
  // oddíl docs/15, takže by přísnější pravidlo umlčelo celou tuhle část.
  //
  // Filtr Já je otázka na jednoho člověka z přístroje, ne druhé pravidlo
  // o souboru: cizí účet žádný z lidí v přístroji není, tak se pod ním
  // nekreslí. Pod Všichni je seznam týž jako na Boardu.
  //
  // Hodiny nese jen řádek člověka z přístroje. U cizího účtu nula hodin
  // neznamená, že jeho majitel nedělal, ale že tenhle přístroj jeho
  // hodiny nemá, a proto se z ní nikdy nic nevyvozuje, viz podezrele().
  //
  // report() se pouští jen za spárované lidi, tedy nikdy za nikoho,
  // koho by stejně nebylo s čím srovnat.
  // ============================================================

  function dvojice(ob, kdoId, t) {
    if (!t.lide.length) return [];

    // Účty podle přihlašovacího jména malými písmeny: Dawe583 i dawe583
    // je tentýž účet, stejně jako v clovekPodleGh().
    var ucty = {};
    t.lide.forEach(function (u) {
      if (u.gh) ucty[u.gh.toLowerCase()] = u;
    });

    var out = [];
    var vzato = {};

    D.lide().forEach(function (c) {
      if (!c || !c.gh) return;
      if (kdoId && c.id !== kdoId) return;
      var klic = String(c.gh).toLowerCase();
      var u = ucty[klic];
      if (!u) return;
      vzato[klic] = true;
      out.push({
        jm: c.jm,
        minut: D.report(ob.od, ob.do, c.id).minut,
        // Vlastní znamená člověk z tohohle přístroje, tedy řádek, u
        // kterého hodiny něco znamenají.
        vlastni: true,
        commitu: u.commitu,
        pr: u.pr,
        // Objem a počty kolem PR, revizí a issues. Řádky jsou JEN
        // z výchozí větve, viz hlavička, a dny práce jsou období:
        // nula znamená, že se neví nebo se nedělo.
        pridano: u.pridano,
        ubrano: u.ubrano,
        dnuPrace: u.dnuPrace,
        prSloucenych: u.prSloucenych,
        revizi: u.revizi,
        issuesZavrenych: u.issuesZavrenych
      });
    });

    if (!kdoId) {
      t.lide.forEach(function (u) {
        var klic = u.gh ? u.gh.toLowerCase() : '';
        if (!klic || vzato[klic]) return;
        out.push({
          jm: u.gh, minut: 0, vlastni: false, commitu: u.commitu, pr: u.pr,
          pridano: u.pridano, ubrano: u.ubrano, dnuPrace: u.dnuPrace,
          prSloucenych: u.prSloucenych, revizi: u.revizi,
          issuesZavrenych: u.issuesZavrenych
        });
      });
    }

    return out;
  }

  /** Okno, za které se venku počítaly commity. Kořenové od ho dává
      rovnou (první den okna je vždycky neděle) a dopočet z kdy a dnu
      zůstává jako záloha pro soubor, který od nenese: okno pak končí
      dnem snímku a je tak dlouhé, kolik říká dnu. Prázdno znamená, že
      se okno neví, a to je poctivý stav, ne chyba, viz tymDnu()
      v app.js. */
  function oknoCommitu(t) {
    if (!t.dnu) return null;
    if (t.od) return { od: t.od, do: D.den(D.posun(D.zDne(t.od), t.dnu - 1)) };
    if (!t.kdy) return null;
    return { od: D.den(D.posun(D.zDne(t.kdy), -(t.dnu - 1))), do: t.kdy };
  }

  /** Potkávají se období reportu a okno commitů aspoň jedním dnem? Dny
      jsou YYYY-MM-DD, takže se porovnávají jako řetězce. Prázdná hranice
      reportu znamená bez hranice. */
  function potkajiSe(r, okno) {
    if (!okno) return false;
    var od = r.od || '0000-00-00';
    var do_ = r.do || '9999-99-99';
    return od <= okno.do && okno.od <= do_;
  }

  /** Věta o tom, že se hodiny a commity rozešly. Kreslí se jen tehdy,
      když se opravdu rozešly: věta, která pokaždé říká, že je všechno
      v pořádku, se přestane číst.

      DVĚ ČÍSLA V NÍ NEJSOU ZA TOTÉŽ OBDOBÍ. Hodiny jsou za období
      reportu, commity za okno, které si zvolila práce venku, tedy
      zhruba za třicet dní. Věta to proto nese na sobě, obě období
      pojmenovaná: "Hodiny za období, ale žádné commity za 30 dní"
      jsou dva doložené fakty vedle sebe, kdežto původní "Hodiny bez
      commitu" byl rozsudek o období, které se neměřilo, a padal na
      člověka, který commitoval, jen jindy.

      Když se ta dvě období nepotkají ani jedním dnem, nebo když se
      okno commitů vůbec neví, věta se vypustí celá. Nula commitů za
      okno, které do reportu nezasahuje, není zpráva o tom, co se za
      report udělalo, a mlčení je tam jediná pravdivá odpověď.

      Mluví se jen o lidech z tohohle přístroje. U cizího účtu nula
      hodin není zpráva, ale neznalost. */
  function podezrele(dv, r, t) {
    var okno = oknoCommitu(t);
    if (!potkajiSe(r, okno)) return '';

    var zaDny = D.dnu(t.dnu);
    var bezHodin = [], bezCommitu = [];
    dv.forEach(function (x) {
      if (!x.vlastni) return;
      if (x.commitu && !x.minut) bezHodin.push(x.jm);
      if (x.minut && !x.commitu) bezCommitu.push(x.jm);
    });

    var veta = [];
    if (bezHodin.length) {
      veta.push('Commity za ' + zaDny + ', ale žádné hodiny za období: ' +
        bezHodin.join(', ') + '.');
    }
    if (bezCommitu.length) {
      veta.push('Hodiny za období, ale žádné commity za ' + zaDny + ': ' +
        bezCommitu.join(', ') + '.');
    }
    return veta.join(' ');
  }

  // ============================================================
  // TÝDNY OKNA SOUBORU
  //
  // Graf leží na panelu, oddělený vlasovou linkou a vzduchem, ne na
  // vlastní ploše: jediný vystouplý předmět obrazovky je pilulka
  // ZKOPÍROVAT, viz 30-report.html.
  // Sloupce se nepřestavují zápisem, mění se jen výšky dílů, takže
  // přepnutí období i člověka jede přechodem z pohyb.css a růst při
  // příchodu dá najezd na .bars zadarmo.
  //
  // DVĚ VELIČINY NA TÝDEN, ne dvakrát jedna. Vlevo hodiny z přístroje
  // plnou plochou, vpravo commity z GitHubu obrysem, tedy táž dvojice,
  // jaká nad grafem stojí čísly. Hlavní číslo obrazovky jsou hodiny a
  // do téhle chvíle mělo průběh jedině to vedlejší: graf uměl commity
  // a hodiny ne, takže se stupnice týkala vždycky toho menšího z těch
  // dvou čísel.
  //
  // JÁ JE PODMNOŽINA VŠECH, tak se kreslí UVNITŘ sloupce commitů jako
  // vyplněná část obrysu. Dřív stálo vedle něj jako druhý díl, a dva
  // díly vedle sebe tvrdí, že jsou to dvě nezávislé veličiny; nejsou,
  // JÁ se ve VŠECH počítá podruhé. Podíl se měří z výšky sloupce, do
  // kterého patří, ne ze stropu stupnice: jinak by klamal tam, kde se
  // sloupec opřel o nejmenší viditelnou výšku z 05-graf.js.
  //
  // KAŽDÁ ŘADA MÁ VLASTNÍ STUPNICI. Hodina a commit nejsou tatáž
  // jednotka a společná stupnice by je srovnávala, což není srovnání,
  // ale nesmysl. Stojí to napsané štítkem nad grafem, protože z
  // obrázku samotného se to poznat nedá.
  //
  // Sloupce ukazují CELÉ okno souboru a plnou tuš dostanou jen POPISKY
  // týdnů protnutých obdobím reportu (třída protnuty na sloupci): okno
  // je stupnice, období reportu značka na ní, a rozdíl dvou období
  // (pravidlo 5 z tym/README.md) se tak stane viditelnou mechanikou
  // přístroje. Když se období s oknem nepotkává ani jedním dnem,
  // žádná tuš není a řekne to rytá věta: nula commitů za okno mimo
  // report není zpráva o reportu.
  //
  // Třída se jmenuje protnuty, ne hi. Komponenta .bars v etalon.css má
  // hi na zdůrazněný sloupec (plná tuš místo --ink-2) a Board si tím
  // v 72-github.js značí poslední týden, kdežto tady by šlo o popisek
  // protnutého týdne. Dvě obrazovky si pod jednou třídou nesmí tvrdit
  // dvě různé věci.
  // ============================================================

  /** Týdny účtu člověka u přístroje, tedy podíl JÁ. Člověk bez
      spárovaného účtu žádné týdny nemá a výplň uvnitř sloupce se
      nekreslí: prázdno je stav, ne nuly. Zákryt s kořenovými tydny
      drží čtečka souboru (stejný počet a pořadí), viz pravidlo 3
      v hlavičce. */
  function tydnyJa(t) {
    var gh = '';
    D.lide().forEach(function (c) {
      if (c && c.id === D.ja() && c.gh) gh = String(c.gh).toLowerCase();
    });
    var ven = [];
    if (gh) {
      t.lide.forEach(function (u) {
        if (u.gh && u.gh.toLowerCase() === gh) ven = u.tydny;
      });
    }
    return ven;
  }

  /** Poslední den týdne okna. Týden jde od neděle šest dní dopředu,
      viz pravidlo 3 v hlavičce. */
  function konecTydne(od) {
    return D.den(D.posun(D.zDne(od), 6));
  }

  /** Odpracované minuty za jeden týden okna, tedy průběh hlavního čísla
      obrazovky.

      Bere se z report(), ne z D.minutyTydne(): minutyTydne() počítá jen
      hodiny toho, kdo sedí u přístroje (moje() v data.js, a je to tam
      schválně, viz komentář u minutyDne), kdežto číslo nad grafem se
      řídí filtrem Já a Všichni. Pod filtrem Všichni by průběh ukazoval
      jinou veličinu, než jaká nad ním stojí číslem, a to je přesně ten
      druh lži, kvůli kterému tahle obrazovka existuje. report() se ptá
      týmž pravidlem (patri()), takže hodiny v grafu a hodiny v hlavě
      jsou totéž číslo, jen za jiné dny. */
  function minutyZaTyden(od, kdoId) {
    return D.report(od, konecTydne(od), kdoId).minut;
  }

  function novySloupecOkna() {
    var bar = document.createElement('div');
    bar.className = 'bar';
    var duo = document.createElement('span');
    duo.className = 'duo';
    var hod = document.createElement('i');
    hod.className = 'hod';
    duo.appendChild(hod);
    // Commity nesou uvnitř sebe podíl JÁ, protože je to jejich
    // podmnožina, ne druhá veličina.
    var git = document.createElement('i');
    git.className = 'git';
    git.appendChild(document.createElement('b'));
    duo.appendChild(git);
    bar.appendChild(duo);
    var pop = document.createElement('span');
    pop.className = 'pop';
    bar.appendChild(pop);
    return bar;
  }

  function kresliOkno(el, t, r, kdoId) {
    var tydny = t.tydny;
    var host = ukaz(el, 'okno', tydny.length > 0);
    ukaz(el, 'graf', tydny.length > 0);
    if (!host || !tydny.length) { ukaz(el, 'oknoVeta', false); return; }

    var moje = tydnyJa(t);
    // Podíl JÁ jen tehdy, když má co říct: v přístroji je víc lidí
    // a účet člověka u přístroje týdny má. Sólo přístroj by vyplnil
    // každý sloupec celý a legenda by lhala o rozdílu.
    var sJa = D.lide().length > 1 && moje.length === tydny.length;
    host.classList.toggle('bezJa', !sJa);
    ukaz(el, 'legendaJa', sJa);

    // Dvě veličiny, dvě jednotky, tedy dvě stupnice. Obě se počítají
    // sdíleným nářadím z 05-graf.js: strop jde po 95. percentil
    // zaokrouhlený na hezké číslo, ne po maximum. Dřív šlo měřítko po
    // nejvyšší hodnotu obou řad naráz a při nejvyšším týdnu 119 vyšel
    // týden s 27 commity na 6 bodů z 28, tedy vedle plného sloupce
    // vypadal jako zaokrouhlovací chyba.
    var G = window.Etalon.graf;
    var minuty = tydny.map(function (x) { return minutyZaTyden(x.od, kdoId); });
    var commity = tydny.map(function (x) { return x.commitu; });
    var sHod = G.stupnice(minuty);
    var sGit = G.stupnice(commity);

    var stavba = host.childElementCount !== tydny.length;
    if (stavba) host.textContent = '';

    // Při víc než osmi týdnech se popisky vejdou jen ob sloupec.
    var obSloupec = tydny.length > 8;
    var protnuto = 0;

    tydny.forEach(function (x, i) {
      var bar = stavba ? null : host.children[i];
      if (!bar) { bar = novySloupecOkna(); host.appendChild(bar); }

      var duo = bar.children[0];
      var hod = duo.children[0];
      var git = duo.children[1];

      // Procenta pásu, ne body. Výšku pásu drží jedině <style> ve
      // fragmentu přes --pas, takže se rovnice mezi CSS a JS zrušila.
      var vysHod = G.pomer(minuty[i], sHod.strop);
      var vysGit = G.pomer(commity[i], sGit.strop);
      hod.style.height = vysHod + '%';
      git.style.height = vysGit + '%';

      // Prázdná pozice kreslí patku, ne nic. Tři z pěti týdnů v
      // tym.json mají nula commitů, takže po nich dřív nezbývalo nic
      // a nad popiskem visel vzduch.
      hod.classList.toggle('pusto', vysHod === 0);
      git.classList.toggle('pusto', vysGit === 0);
      // Useknutá hlava. Hodnota nad stropem se neškáluje dolů, usekne
      // se a zoubek to přizná. Třída je usek, ne pretekla: pretekla
      // věší komponenta na poslední díl celého sloupce, kdežto tady
      // přetéká každá řada zvlášť, viz 30-report.html.
      hod.classList.toggle('usek', G.pretekla(minuty[i], sHod.strop));
      git.classList.toggle('usek', G.pretekla(commity[i], sGit.strop));

      // Podíl JÁ z výšky sloupce commitů, do kterého patří. Ze stropu
      // stupnice by se měřit nesměl: u sloupce, který se opřel o
      // nejmenší viditelnou výšku, by výplň přetekla ven.
      var podil = (sJa && commity[i] > 0)
        ? Math.min(100, moje[i].commitu / commity[i] * 100) : 0;
      git.children[0].style.height = podil + '%';

      // Protíná se ten týden s obdobím reportu? Stejné pravidlo jako
      // u okna celého, viz potkajiSe().
      var vObdobi = potkajiSe(r, { od: x.od, do: konecTydne(x.od) });
      if (vObdobi) protnuto++;
      bar.classList.toggle('protnuty', vObdobi);

      var popisek = (!obSloupec || i % 2 === 0) ? D.datumKratce(x.od) : '';
      if (bar.children[1].textContent !== popisek) bar.children[1].textContent = popisek;

      var titulek = 'týden od ' + D.datumKratce(x.od) + ', ' +
        D.hodiny(minuty[i]) + ' h, ' + x.commitu + ' ' +
        kusy(x.commitu, 'commit', 'commity', 'commitů') +
        (sJa ? ', z toho já ' + moje[i].commitu : '');
      if (bar.title !== titulek) bar.title = titulek;
    });

    var popis = 'Týdny okna souboru, u každého hodiny z přístroje plnou ' +
      'plochou a commity z GitHubu obrysem, každá řada má vlastní stupnici' +
      (sJa ? ', vyplněná část obrysu jsou commity člověka u přístroje' : '') +
      ', plnou tuší popisky týdnů protnutých obdobím reportu';
    if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);

    ukaz(el, 'oknoVeta', !protnuto);
    if (!protnuto) {
      pis(el, 'oknoVeta', 'Období reportu se s oknem souboru nepotkává ' +
        'ani jedním dnem, plnou tuš proto nemá žádný týden.');
    }
  }

  // ============================================================
  // TEXT
  //
  // To hlavní, co obrazovka vyrábí. Skládá se z pevných vět a z čísel,
  // která spočítal data.js, takže stejný přístroj a stejné období dají
  // vždycky stejný text. Oddíl, ve kterém nic není, se nepíše: nadpis
  // s prázdnem pod sebou je šum, ne informace.
  // ============================================================

  function oddilHodiny(r) {
    var radky = ['', 'HODINY'];
    if (!r.minut) {
      radky.push('Za období není zapsaná ani hodina.');
      return radky;
    }
    var veta = 'Celkem ' + D.hodiny(r.minut) + ' h';
    if (r.minutPlacenych !== r.minut) {
      veta += ', z toho ' + D.hodiny(r.minutPlacenych) + ' h k fakturaci';
    }
    if (r.minutRezie) veta += ', režie ' + D.hodiny(r.minutRezie) + ' h';
    radky.push(veta + '.');
    r.zakazky.forEach(function (z) {
      radky.push('  ' + popisKusu(z) + ', ' + D.hodiny(z.minut) + ' h');
    });
    return radky;
  }

  /** Sloučené pull requesty za období reportu. Jediný seznam ze
      souboru, který se s obdobím dá protnout poctivě: nese den
      sloučení. Jde od nejčerstvějšího, jak leží v souboru, nadpisy
      jsou skládané z čísla (PR #412), nikdy opsaný cizí text, a objem
      je z celého PR včetně větve, tedy jiné číslo než řádky u člověka
      (pravidlo 1 z hlavičky). Hotová práce jde první, proto oddíl
      stojí před zmínkou otevřených PR v oddílu GitHubu.

      Pod filtrem Já se oddíl protíná i s člověkem, ne jen s obdobím:
      hlavička reportu jmenuje, čí práce v něm je, a cizí sloučené PR
      by z ní dělaly lež. Účet se bere z r.gh (report() ho nese) a
      porovnává se malými písmeny jako všude. Člověk bez spárovaného
      gh v části z GitHubu nefiguruje, takže se oddíl vynechá celý,
      stejně jako se mu vynechává oddíl GitHubu. */
  function oddilSloucene(r, t) {
    var gh = r.gh ? String(r.gh).toLowerCase() : '';
    if (r.kdo && !gh) return [];
    var vObdobi = t.sloucene.filter(function (x) {
      if (gh && (!x.kdo || x.kdo.toLowerCase() !== gh)) return false;
      return (!r.od || r.od <= x.kdy) && (!r.do || x.kdy <= r.do);
    });
    if (!vObdobi.length) return [];
    var radky = ['', 'SLOUČENÉ PULL REQUESTY'];
    vObdobi.forEach(function (x) {
      var radek = '  ' + D.datumKratce(x.kdy) + ' ' + x.nadpis;
      if (x.repo) radek += ', ' + x.repo;
      if (x.kdo) radek += ', ' + jmenoUctu(x.kdo);
      // Nula revizí u sloučeného PR je zpráva, ne prázdno: sloučil si
      // ho sám a nikdo cizí ho nečetl.
      radek += ', ' + (x.revizi ? 'revizí: ' + x.revizi : 'sloučil si sám');
      if (x.pridano || x.ubrano) {
        radek += ', ' + D.cislo(x.pridano) + ' přidaných a ' +
          D.cislo(x.ubrano) + ' ubraných z PR včetně větve';
      }
      radky.push(radek);
    });
    return radky;
  }

  /** Pododdíl OBJEM: přidané a ubrané řádky a dny práce. Řádky u
      člověka jsou JEN z výchozí větve (pravidlo 1 z hlavičky) a věta
      to nese povinně. Při bezStatistiky jsou nuly řádků nuly, které
      nic neříkají, tak se místo čísel řekne věta a jmenují se
      repozitáře: v mailu už kolem čísel žádná obrazovka nebude. */
  function pododdilObjem(dv, t) {
    var pocita = pocitane(t);
    var casti;
    if (pocita.length) {
      casti = ['Objem: řádky z ' + vycet(pocita) + ' GitHub teprve počítá, ' +
        'commity platí; příští běh to obvykle spraví'];
    } else {
      var pridano = 0, ubrano = 0;
      dv.forEach(function (x) { pridano += x.pridano; ubrano += x.ubrano; });
      casti = ['Objem, řádky jen z výchozí větve: ' + D.cislo(pridano) +
        ' přidaných, ' + D.cislo(ubrano) + ' ubraných'];
    }
    // Dny práce jen u lidí, kteří nějaké mají. Nula je stav (neví se,
    // nebo se nedělo), ne výsledek, tak se jako číslo nepíše.
    var dny = dv.filter(function (x) { return x.dnuPrace; });
    if (dny.length) {
      casti.push('dny práce: ' + dny.map(function (x) {
        return x.jm + ' ' + x.dnuPrace;
      }).join(', '));
    }
    return ['  ' + casti.join('; ') + '.'];
  }

  function oddilGithub(dv, t) {
    if (!dv.length) return [];

    // Období commitů se do nadpisu píše proto, že NENÍ stejné jako období
    // reportu. Bez toho by řádka tvrdila, že se devět commitů stalo za
    // minulý týden, a to nikdo neví.
    var radky = ['', t.dnu
      ? 'HODINY ZA OBDOBÍ PROTI COMMITŮM ZA ' + D.dnu(t.dnu).toUpperCase()
      : 'HODINY ZA OBDOBÍ PROTI COMMITŮM NA GITHUBU'];

    var cizi = false;
    dv.forEach(function (x) {
      var c = x.commitu
        ? x.commitu + ' ' + kusy(x.commitu, 'commit', 'commity', 'commitů')
        : 'bez commitu';
      // Revize a zavřené issues, tedy práce, která v commitech vidět
      // není: kdo čte cizí kód, má klidně nulu commitů. Nulové položky
      // se nepíšou.
      if (x.revizi) {
        c += ', ' + x.revizi + ' ' + kusy(x.revizi, 'revize', 'revize', 'revizí');
      }
      if (x.issuesZavrenych) {
        c += ', ' + x.issuesZavrenych + ' ' + kusy(x.issuesZavrenych,
          'issue zavřené', 'issues zavřené', 'issues zavřených');
      }
      // U účtu bez člověka se nepíše "bez hodin". Nebyla by to pravda
      // o jeho práci, ale o tomhle přístroji, tak na řádku zůstane jen
      // to, co se opravdu ví, a proč tam hodiny nejsou, řekne oddíl
      // jednou dole. Na řádku by se to opakovalo u každého z nich.
      if (!x.vlastni) { cizi = true; radky.push('  ' + x.jm + ', ' + c); return; }
      var h = x.minut ? D.hodiny(x.minut) + ' h' : 'bez hodin';
      radky.push('  ' + x.jm + ', ' + h + ' a ' + c);
    });
    if (cizi) {
      radky.push('  Hodiny jsou jen u lidí z tohohle přístroje, ' +
        'ostatní účty nesou jen commity.');
    }

    radky = radky.concat(pododdilObjem(dv, t));

    // Repozitáře, na které se nedosáhlo, jmenuje věta: jejich čísla
    // v souhrnu nejsou a nedosažitelný repozitář nesmí vypadat jako
    // repozitář, kde se nic neděje.
    var chybi = nedosazene(t);
    if (chybi.length) {
      radky.push('  Na ' + vycet(chybi) + ' se nedosáhlo, ' +
        (chybi.length === 1 ? 'jeho' : 'jejich') + ' čísla v souhrnu nejsou.');
    }

    // Pull requesty jsou stav, ne období: kolik jich právě teď leží
    // otevřených. Proto jen počet a na jednom řádku, ne seznam nadpisů.
    // Cizí text z GitHubu se do reportu, který jde klientovi, nepřepisuje.
    var otevrene = dv.filter(function (x) { return x.pr; });
    if (otevrene.length) {
      radky.push('  Otevřené pull requesty: ' + otevrene.map(function (x) {
        return x.jm + ' ' + x.pr;
      }).join(', ') + '.');
    }
    // Okno souboru stojí i v textu: v mailu už kolem čísel nebude
    // obrazovka, která by ho nesla, pravidlo 5 z hlavičky.
    if (t.kdy) {
      var snimek = '  Snímek z GitHubu z ' + denRok(t.kdy);
      if (t.od && t.dnu) snimek += ', okno od ' + D.datumKratce(t.od) + ', ' + D.dnu(t.dnu);
      radky.push(snimek + '.');
    }
    return radky;
  }

  function oddilFaze(r) {
    if (!r.faze.length) return [];
    var radky = ['', 'POSUNY FÁZÍ'];
    r.faze.forEach(function (f) {
      // První řádek historie není posun, je to založení zakázky, a v
      // reportu je to jiná zpráva než že se něco pohnulo.
      radky.push('  ' + D.datumKratce(f.kdy) + ' ' + popisKusu(f) + ', ' +
        (f.zalozeno ? 'založeno' : f.faze));
    });
    return radky;
  }

  function oddilSliby(r) {
    if (!r.sliby.length) return [];
    var radky = ['', 'SPLNĚNÉ SLIBY'];
    r.sliby.forEach(function (s) {
      var radek = '  ' + D.datumKratce(s.kdy) + ' ' + (s.text || 'Slib');
      if (s.komu) radek += ', ' + s.komu;
      // Starý slib den splnění nenese, tak je ten den jen termín.
      // Vydávat termín za den splnění by byla lež o vlastní práci.
      if (s.odhad) radek += ', den podle termínu';
      radky.push(radek);
    });
    return radky;
  }

  function oddilFaktury(r) {
    if (!r.faktury.length) return [];
    var radky = ['', 'VYSTAVENÉ FAKTURY'];
    r.faktury.forEach(function (f) {
      var radek = '  ' + D.datumKratce(f.vystaveno) + ' ' +
        (f.cislo || 'bez čísla') + ', ' + D.cislo(f.castka) + ' Kč';
      if (f.druh) radek += ', ' + f.druh;
      if (f.nazev) radek += ', ' + f.nazev + (f.klient ? ' (' + f.klient + ')' : '');
      radky.push(radek);
    });
    radky.push('  Celkem ' + D.cislo(r.fakturovano) + ' Kč.');
    return radky;
  }

  function textReportu(ob, r, dv, t) {
    var radky = [
      'Report, ' + ob.nazev.toLowerCase(),
      rozsahDnu(r.od, r.do) + ', ' + (r.jmeno || 'všichni')
    ];
    // Hotová práce první: sloučené PR jsou za období reportu a stojí
    // před oddílem GitHubu, ve kterém se zmiňují otevřené PR.
    radky = radky
      .concat(oddilHodiny(r))
      .concat(oddilSloucene(r, t))
      .concat(oddilGithub(dv, t))
      .concat(oddilFaze(r))
      .concat(oddilSliby(r))
      .concat(oddilFaktury(r));
    return radky.join('\n');
  }

  /** Věta pro období, ve kterém se nic nestalo. Období se v ní jmenuje
      dny, ne názvem: "od poslední faktury" se do věty nedá vsadit tak,
      aby to byla čeština, a den je stejně to, na co se člověk ptá. */
  function vetaPrazdna(r, kdoId) {
    return 'V období ' + rozsahDnu(r.od, r.do) + ' není zapsaná ani hodina, ' +
      'žádný posun fáze, splněný slib ani vystavená faktura.' +
      (kdoId
        ? ' Zkus delší období, nebo přepni na všechny.'
        : ' Zkus delší období, nebo zapiš hodiny v Timesheetu.');
  }

  // ============================================================
  // SCHRÁNKA
  //
  // Jediný úkon celé obrazovky a jediné místo, kde text opouští appku.
  // Odchází do schránky téhle jedné hlavy, ne na síť. Odeslat ho musí
  // člověk sám, a to je celý ten zámek: ven odsud nevede cesta.
  // ============================================================

  /** Náhrada pro prostředí, kde schránka přes rozhraní nejde. Průchod
      i galerie běží přes file://, kde ji Chromium zamyká, a stará pole
      výběrem projdou pořád. Když neprojde ani to, řekne se to nahlas:
      tvářit se, že text ve schránce je, je horší než přiznat, že není. */
  function nouzovka(text) {
    try {
      var pole = document.createElement('textarea');
      pole.value = text;
      pole.setAttribute('readonly', '');
      pole.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(pole);
      pole.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(pole);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function doSchranky(text, hotovo) {
    if (!text) { hotovo(false); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { hotovo(true); },
        function () { hotovo(nouzovka(text)); }
      );
      return;
    }
    hotovo(nouzovka(text));
  }

  /** Cuknutí, kterým se potvrdí zkopírování. Je to západka: dosedne přes
      klidovou polohu a vrátí se. Třídu si nasazuje modul, takže si ji
      musí i sundat, jinak by na tlačítku zůstala ležet a druhé cvaknutí
      by se nespustilo. */
  function cvakni(x) {
    if (!x || P.bezPohybu()) return;
    x.classList.remove('cvaklo');
    void x.offsetWidth;
    x.classList.add('cvaklo');
    setTimeout(function () { x.classList.remove('cvaklo'); }, 240);
  }

  /** Prvek, ze kterého se kopírovalo, potvrdí úkon sám: schránka je
      neviditelná a bez odpovědi na místě doteku by ruka nevěděla, jestli
      se něco stalo. Když to nešlo, zavrtí místo cuknutí hlavou, protože
      to je v celé appce znamení nemožného úkonu. */
  function zkopiruj(x, text) {
    Z.cvak('guma');
    doSchranky(text, function (ok) {
      if (!ok) {
        P.zamitni(x);
        rekni('Do schránky to nešlo, vyber text prstem');
        return;
      }
      cvakni(x);
      // Připomínka, ne oslava. Zkopírováno neznamená odesláno a appka
      // to za nikoho neudělá.
      rekni('Report ve schránce, odesíláš ty');
    });
  }

  // ============================================================
  // POHYB
  //
  // Jediná věc, kterou si CSS samo nespustí: přehození listu, když se
  // přepne období nebo člověk. Pouští se z doteku, ne z kreslení.
  // Kresli() běží při každé změně dat a text se přitom nemění, takže by
  // pás jinak přeskakoval pokaždé, když se v appce zapíše hodina.
  // ============================================================

  /** Nájezd po lamelách se nasazuje na PAPÍR, ne na text v něm: lamely()
      rozhýbe děti té plochy, na kterou se nasadí, a text sám žádné děti
      nemá. Kdyby se dal na něj, nestalo by se nic a nikdo by si toho
      nevšiml, protože je to jen pohyb. */
  function prehodList(pas, text, predtim) {
    if (!pas || !text || text.textContent === predtim) return;
    P.lamely(pas);
  }

  function prepni(el, rada, id) {
    // Co se nemění, se nehýbe. Druhé ťuknutí do zapnutého segmentu
    // nesmí přehodit list ani cvaknout: nic se nestalo.
    if (!id || el.dataset[rada] === id) return;
    el.dataset[rada] = id;

    var pas = el.querySelector('.papir');
    var text = q(el, 'text');
    var predtim = text ? text.textContent : '';
    // Nový report se čte odshora. Bez tohohle zůstane papír odrolovaný
    // tam, kde končil ten předchozí, a začátek je schovaný nad hranou.
    if (pas) pas.scrollTop = 0;

    Z.cvak('tik');
    var a = A();
    if (a) a.prekresli();
    prehodList(pas, q(el, 'text'), predtim);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.report = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var akce = t.dataset.akce;
        if (akce === 'obdobi' || akce === 'kdo') { prepni(el, akce, t.dataset.id); return; }
        if (akce === 'kopiruj') {
          // Text se bere z displeje, ne ze skládání znovu. Do schránky
          // pak jde přesně to, co je vidět. Druhé skládání by mohlo
          // vydat něco jiného a nikdo by si toho nevšiml.
          var text = q(el, 'text');
          zkopiruj(t, text ? text.textContent : '');
        }
      });

      // Klávesnici obsluhovat netřeba: segmenty voličů jsou skutečná
      // tlačítka, takže Enter i mezerník pouštějí click sami a tabulátor
      // na ně dojde. Na PC se chodí klávesnicí, proto tlačítka, ne spany.
    },

    kresli: function (el) {
      var jakeObdobi = volba(el, 'obdobi', OBDOBI);
      var jakyKdo = volba(el, 'kdo', KDO);
      znacka(el, 'obdobi', jakeObdobi);
      znacka(el, 'kdo', jakyKdo);

      // Přepínač, který nic nepřepíná, je šum, viz docs/14-tym.md.
      // U jednoho člověka v přístroji nemá filtr co dělit.
      var lidi = D.lide().length;
      var rada = el.querySelector('[data-rada="kdo"]');
      if (rada) rada.hidden = lidi < 2;

      var ob = D.obdobi(jakeObdobi);
      var kdoId = (jakyKdo === 'ja' && lidi > 1) ? D.ja() : '';
      var r = D.report(ob.od, ob.do, kdoId);
      var t = tym();
      var dv = dvojice(ob, kdoId, t);

      var commitu = dv.reduce(function (a, x) { return a + x.commitu; }, 0);

      pis(el, 'nazev', ob.nazev);

      // Prázdno je stav, ne chyba. Commity ho ale ruší: když v přístroji
      // není ani hodina a na GitHubu přitom něco je, tak se něco stalo
      // a je to zrovna ten případ, kvůli kterému ta dvě čísla stojí vedle
      // sebe. Zamlčet ho větou "nic se nestalo" by bylo to nejhorší.
      var nic = r.prazdny && !commitu;
      ukaz(el, 'telo', !nic);
      ukaz(el, 'prazdno', nic);

      if (nic) {
        pis(el, 'prazdnoVeta', vetaPrazdna(r, kdoId));
        return;
      }

      pisTise(el, 'hodiny', D.hodiny(r.minut));
      // Řádek bez zakázky se do počtu zakázek nepočítá: režie a hodiny
      // mimo zakázku mají v rozpadu vlastní řádek, ale zakázka to není.
      var kolikZakazek = r.zakazky.filter(function (z) { return !!z.id; }).length;
      pis(el, 'hodinyPod', kolikZakazek
        ? 'hodin, ' + kolikZakazek + ' ' + kusy(kolikZakazek, 'zakázka', 'zakázky', 'zakázek')
        : 'hodin');

      // Bez souboru zvenku se sloupec s commity nekreslí. Nula by tvrdila,
      // že se nic nenacommitovalo, kdežto pravda je, že se to neví.
      ukaz(el, 'git', dv.length > 0);
      pisTise(el, 'commity', D.cislo(commitu));
      // Mikropopisek vedlejší dvojice nese počet a objem. Že jsou řádky
      // JEN z výchozí větve, říká mikropopisek pod grafem, který nese
      // i okno; při bezStatistiky jsou nuly řádků nuly, které nic
      // neříkají, tak se místo čísel řekne, že se řádky teprve
      // počítají. Nikdy se nevypíšou jako čísla.
      var sub = [kusy(commitu, 'commit', 'commity', 'commitů')];
      var pocita = dv.length > 0 && pocitane(t).length > 0;
      if (dv.length) {
        if (pocita) {
          sub.push('řádky se teprve počítají');
        } else {
          var pridano = 0, ubrano = 0;
          dv.forEach(function (x) { pridano += x.pridano; ubrano += x.ubrano; });
          // Tvrdá mezera uvnitř čísla: popisek se smí lámat mezi údaji,
          // ne uprostřed tisíců, "1" na jednom a "200" na druhém řádku
          // by se četlo jako dvě čísla.
          sub.push(D.cislo(pridano).replace(/ /g, '\u00a0') + ' přidaných, ' +
            D.cislo(ubrano).replace(/ /g, '\u00a0') + ' ubraných');
        }
      }
      pis(el, 'commityPod', sub.join(', '));

      // Vysvětlení okna jedním mikropopiskem pod grafem: jak dlouhé
      // okno je, odkdy, a že řádky u lidí jsou JEN z výchozí větve.
      // Období souboru není období reportu (pravidlo 5 z hlavičky)
      // a stojí to napsané hned u stupnice, které se to týká.
      var oknoPod = [];
      if (t.dnu) {
        oknoPod.push('Okno souboru ' + D.dnu(t.dnu) +
          (t.od ? ' od ' + D.datumKratce(t.od) : ''));
      }
      if (dv.length && !pocita) oknoPod.push('řádky jen z výchozí větve');
      ukaz(el, 'oknoPod', oknoPod.length > 0);
      if (oknoPod.length) {
        // Tečka se dopisuje jen tomu, kdo ji nemá. Krátké datum
        // z D.datumKratce si tečku nese samo ("12. 7."), takže když
        // věta o výchozí větvi vypadne (soubor bez řádků nebo řádky,
        // které se teprve počítají), končil mikropopisek dvojitou
        // tečkou: "Okno souboru 35 dní od 12. 7..". Statický opis
        // v preview/screens/30-report.html druhou větu má vždycky,
        // takže to nechytila ani galerie, ani preview/check.js.
        var veta = oknoPod.join(', ');
        pis(el, 'oknoPod', veta + (/\.$/.test(veta) ? '' : '.'));
      }

      // Týdny okna souboru na panelu: hodiny plochou, commity obrysem
      // a v něm podíl JÁ. Filtr se předává, protože hodiny v grafu
      // musí být tytéž hodiny, jaké stojí číslem nad ním.
      kresliOkno(el, t, r, kdoId);

      // Který den a který člověk se na displej zvlášť nepíše: stojí to na
      // prvních dvou řádcích textu hned pod linkou. Do textu to patří,
      // protože ten se posílá sám, na displej podruhé ne.
      var veta = podezrele(dv, r, t);
      ukaz(el, 'podezrele', !!veta);
      pis(el, 'podezrele', veta);

      pis(el, 'text', textReportu(ob, r, dv, t));
    }
  };
})();
