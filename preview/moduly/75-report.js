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
   2. Hlavní číslo jsou commity. Vedle nich stávaly hodiny a nad nimi
      rytá věta o tom, že se ty dvě veličiny rozešly; hodiny se ale
      nezapisují ani neúčtují, takže z dvojice zbyla jedna veličina
      a věta neměla co srovnávat. Odešla celá, a s ní i štítek o dvou
      stupnicích.
   3. Commity jsou za JINÉ období než report. Práce v Actions sbírá
      posledních zhruba třicet dní, kdežto report je za týden nebo za
      měsíc, a nedá se to sesadit: soubor nese součet za člověka, ne
      commity po dnech. Proto to u čísla i v nadpisu oddílu stojí
      napsané. Tvrdit, že je to za totéž období, by byla lež o cizí
      práci, a obvinit z ní jménem konkrétního člověka je z těch lží
      ta nejdražší.
   4. Výstup je text, ne obrázek. Text se dá opravit, než se odešle, a do
       schránky jde přesně to, co je vidět na displeji. Appka ho nikdy
       neodesílá sama, ten zámek platí dál.

   Od vlny 5A (docs/24-vlna5-design.md, oddíl D2) je výstupů víc a
   obrazovka není výpisek, ale dokument: hlavička, oddíly Summary,
   People, Merged PRs, Volume a GitHub, sekce Copy text a exportní
   nabídka PDF, Markdown, JSON a CSV. PDF je tisk do souboru přes
   preview/print.css, ostatní jsou soubory přes Blob. VŠECHNY výstupy,
   tedy i tenhle papír, čtou z JEDNOHO objektu: dataReportu() níž složí
   data za období a člověka jednou a každý výstup z něj jen formátuje.
   Žádné dvojí formátování téže věci: když se změní pravidlo, mění se
   v datech reportu, ne ve čtyřech renderech.

   Od vlny 6 (docs/26-vlna6.md, oddíl G5) je dokument navíc vymakaný:
   hlavička je obálka s obdobím velkým číslem, Summary dostává jiskru
   commitů po týdnech z kresba.js, People tabulku z tabulka.js
   se zvýrazněným řádkem já a součtovým řádkem a prstenec podílů,
   Merged PRs revize jako chipsy a Volume pruhy řádků po lidech.
   Grafy se kreslí nad daty, která už má dataReportu(), takže papír,
   tisk i exporty čtou stále totéž a nic se nepočítá dvakrát.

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

  /** Zápis značek jen tehdy, když se opravdu liší. Kresli() běží při
      každé změně dat a zbytečné přepsání by shodilo zaostření pod
      prstem i výběr textu. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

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

  /** Do značek nesmí nic syrového. Jména lidí i účtů se píšou rukou
      a účet se může jmenovat po značce, kterou by prohlížeč vzal vážně. */
  var esc = window.Etalon.esc;

  /** Den i s rokem. Report se dělá i za loňský měsíc a "August 7" bez
      roku by u něj tvrdilo něco jiného, než co se počítalo. Čárka před
      rokem je anglický tvar, měsíc a den skládá D.datum(). */
  function denRok(s) {
    if (!s) return '';
    return D.datum(s) + ', ' + D.zDne(s).getFullYear();
  }

  /** První písmeno nahoru, pro řádek kdo v obálce: "everyone" je věta
      v textu, "Everyone" je řádek titulní strany. Jméno člověka to
      nezmění, to velkým začíná už samo. */
  function velkePismeno(s) {
    s = String(s || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  /** Jméno období anglicky. data.js ho dneska vrací česky (obdobi().nazev)
      a překlad patří tam, do jediné formátové vrstvy; dokud tam není,
      skládá se tady, a to z klíče ob.jake, ne z české věty. Klíč se
      nemění, takže tenhle blok jde jednou smazat celý. */
  function nazevObdobi(ob) {
    if (ob.jake === 'mesic') return 'Last month';
    if (ob.jake === 'odFaktury') return ob.faktura ? 'Since the last invoice' : 'Since the start';
    return 'Last week';
  }

  /** Od a do jednou větou. Rok se píše jednou a měsíc taky, když je
      stejný: "Aug 1 to 7, 2026" se čte líp než dvakrát celé datum.
      Prázdná hranice znamená bez hranice, tak se to i napíše. */
  function rozsahDnu(od, do_) {
    if (!od && !do_) return 'the whole history of the device';
    if (!od) return 'until ' + denRok(do_);
    if (!do_) return 'since ' + denRok(od);
    if (od === do_) return denRok(od);
    var a = D.zDne(od), b = D.zDne(do_);
    if (a.getFullYear() !== b.getFullYear()) return denRok(od) + ' to ' + denRok(do_);
    if (a.getMonth() === b.getMonth()) {
      return D.datumKratce(od) + ' to ' + b.getDate() + ', ' + b.getFullYear();
    }
    return D.datumKratce(od) + ' to ' + denRok(do_);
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

  /** Vybraná záložka dostane plnou tuš a jezdec pásu dojede pod ni.
      Pás se nepřestavuje z kódu, jen se na něm přehazuje aria-selected
      a poloha jezdce: přepsat ho naslepo by shodilo zaostření
      z klávesnice zrovna z té záložky, kterou právě někdo zmáčkl.

      GEOMETRIE SE POČÍTÁ VZORCEM, NE Z ROZMĚRŮ NA DISPLEJI. offsetLeft
      by se musel číst až po rozvržení a kresli() běží i nad obrazovkou,
      která ještě není vidět: tam mají všechna tlačítka nulovou šířku
      a jezdec by dojel na nulu. Čísla ve vzorci jsou odsazení pásu 4
      a mezera --u 8 z preview/knihovna.css, oddíl ZÁLOŽKY. */
  var TAB_PAD = 4;
  var TAB_MEZERA = 8;

  function znacka(el, rada, vybrane) {
    var host = el.querySelector('[data-rada="' + rada + '"]');
    if (!host) return;
    // RAZÍTKO NA POHLED, vlna 8. Stav přepínačů je vlastnost obrazovky,
    // ne jen aria na tabech: brána projdi.js si ho čte z datasetu
    // pohledu (Report pod Já / pod Všichni), a přestavba na q-tab ho
    // odnesla. Bez něj by zkouška měřila přepínač, který nikdo
    // nepřepnul.
    if (el.dataset[rada] !== vybrane) el.dataset[rada] = vybrane;
    var vse = host.querySelectorAll('[data-akce="' + rada + '"]');
    var kde = 0;
    [].forEach.call(vse, function (x, i) {
      var on = x.dataset.id === vybrane;
      if (on) kde = i;
      var stav = on ? 'true' : 'false';
      if (x.getAttribute('aria-selected') !== stav) x.setAttribute('aria-selected', stav);
    });
    var n = vse.length || 1;
    var mezery = TAB_PAD * 2 + TAB_MEZERA * (n - 1);
    var w = 'calc((100% - ' + mezery + 'px) / ' + n + ')';
    host.style.setProperty('--tab-w', w);
    host.style.setProperty('--tab-x',
      'calc(' + TAB_PAD + 'px + (' + w + ' + ' + TAB_MEZERA + 'px) * ' + kde + ')');
  }

  // ============================================================
  // TABULKA PO LIDECH
  //
  // Tabulku kreslí tabulka.js (vlna 6, G5), ne ruční značky. Řazení
  // tedy drží model: ťuknutí do hlavičky přehází řádky přesunem, na
  // telefonu spadne tabulka na seznam pod prah 480 a řadí se
  // tlačítky v liště. Výchozí směr vybere sám: jméno vzestupně, čísla
  // sestupně, protože nad dvěma lidmi je pořadí podle čísla náhoda.
  //
  // Sestav() je idempotentní a volá se z kresli() pokaždé: druhé
  // volání najde ovladač z prvního, převezme nová data a překreslí,
  // takže řazení ani strana neztratí. Řádek já se zvýrazní podle
  // data-ja uvnitř buňky, což funguje v režimu tabulky i seznamu;
  // třídu na tr psát nelze, tabulku skládá model do řetězce.
  // ============================================================

  /** Tabulka lidí a pod ní součtový řádek. Čísla čte z dvojice(), tedy
      ze stejného zdroje jako text na papíru, takže se tabulka a text
      nemohou rozejít o jediné číslo. */
  function kresliLidi(el, dv) {
    ukaz(el, 'lideBlok', dv.length > 0);
    ukaz(el, 'lideSoucet', dv.length > 0);
    if (!dv.length) return;

    var T = window.Etalon.tabulka;
    var host = q(el, 'lide');
    if (T && host) {
      // Značky buňky se jménem si escapuju samy, protože je píšu ručně.
      T.sestav(host, {
        popis: 'People in the window',
        sloupce: [
          { klic: 'jm', popisek: 'Person', vSeznamu: 'hlavni',
            bunka: function (h, radek) {
              return '<span' + (radek.ja ? ' data-ja="1"' : '') + '>' + esc(h) + '</span>';
            } },
          { klic: 'commitu', popisek: 'Commits', zarovnani: 'vpravo' },
          { klic: 'revizi', popisek: 'Reviews', zarovnani: 'vpravo' }
        ],
        data: dv.map(function (x) {
          return { jm: x.jm, commitu: x.commitu || 0, revizi: x.revizi || 0, ja: !!x.ja };
        }),
        klic: function (radek) { return radek.jm; },
        strana: 0,
        prazdno: 'No one matched'
      });
    }

    var c = 0, rv = 0;
    dv.forEach(function (x) {
      c += x.commitu || 0;
      rv += x.revizi || 0;
    });
    pis(el, 'lideSoucetV', D.cislo(c) + ' commits \u00b7 ' + D.cislo(rv) + ' reviews');
  }

  // ============================================================
  // ŘÁDKY ÚČTŮ Z GITHUBU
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
  // Řádek nese jen čísla z GitHubu. Dokud se v appce zapisovaly hodiny,
  // stály u lidí z tohohle přístroje vedle commitů a rytá věta hlídala,
  // jestli se ty dvě veličiny nerozešly; hodiny jsou pryč, tak je řádek
  // u vlastního i cizího účtu stejný.
  // ============================================================

  function dvojice(kdoId, t) {
    if (!t.lide.length) return [];

    // Účty podle přihlašovacího jména malými písmeny: Dawe583 i dawe583
    // je tentýž účet, stejně jako v clovekPodleGh().
    var ucty = {};
    t.lide.forEach(function (u) {
      if (u.gh) ucty[u.gh.toLowerCase()] = u;
    });

    // Který řádek je já. Podle toho tabulka zvýrazní řádek vlastního
    // člověka: hlavně pod Všichni, kde by se v seznamu ztratil.
    var jaId = D.ja();
    var jaGh = '';
    D.lide().forEach(function (c) {
      if (c && c.id === jaId && c.gh) jaGh = String(c.gh).toLowerCase();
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
        issuesZavrenych: u.issuesZavrenych,
        ja: c.id === jaId
      });
    });

    if (!kdoId) {
      t.lide.forEach(function (u) {
        var klic = u.gh ? u.gh.toLowerCase() : '';
        if (!klic || vzato[klic]) return;
        out.push({
          jm: u.gh, commitu: u.commitu, pr: u.pr,
          pridano: u.pridano, ubrano: u.ubrano, dnuPrace: u.dnuPrace,
          prSloucenych: u.prSloucenych, revizi: u.revizi,
          issuesZavrenych: u.issuesZavrenych,
          ja: klic === jaGh
        });
      });
    }

    return out;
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
  // JEDNA VELIČINA NA TÝDEN, tedy commity z GitHubu obrysem. Vedle nich
  // stávaly plnou plochou hodiny z přístroje; ta řada odešla s evidencí
  // hodin a s ní i legenda nad grafem a štítek o dvou stupnicích, který
  // musel vysvětlovat, proč se hodina a commit nesměly měřit společně.
  //
  // JÁ JE PODMNOŽINA VŠECH, tak se kreslí UVNITŘ sloupce commitů jako
  // vyplněná část obrysu. Dřív stálo vedle něj jako druhý díl, a dva
  // díly vedle sebe tvrdí, že jsou to dvě nezávislé veličiny; nejsou,
  // JÁ se ve VŠECH počítá podruhé. Podíl se měří z výšky sloupce, do
  // kterého patří, ne ze stropu stupnice: jinak by klamal tam, kde se
  // sloupec opřel o nejmenší viditelnou výšku z 05-graf.js.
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

  function novySloupecOkna() {
    var bar = document.createElement('div');
    bar.className = 'bar';
    // Obal .duo zbyl po druhé řadě, kterou byly hodiny z přístroje;
    // ta odešla s evidencí hodin. Jméno drží fragment i styl, tak
    // zůstává, i když v něm dnes stojí jediný díl.
    var duo = document.createElement('span');
    duo.className = 'duo';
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

    // Jedna veličina, jedna stupnice. Počítá ji sdílené nářadí
    // z 05-graf.js: strop jde po 95. percentil zaokrouhlený na hezké
    // číslo, ne po maximum, aby jeden vysoký týden nesrazil zbytek okna
    // na nerozeznatelné dlaždice.
    var G = window.Etalon.graf;
    var commity = tydny.map(function (x) { return x.commitu; });
    var sGit = G.stupnice(commity);

    // Šířka kresby se počítá z počtu sloupců, ne z plochy: pět týdnů
    // je vždycky 214 bodů, na telefonu i na stole. Bez tohohle měřila
    // pozice sloupce 70,80 bodu na 402 a 109,59 na 1440, změřeno.
    //
    // Obal .graf se NEOZNAČUJE (třetí parametr false). Na Reportu v něm
    // leží kromě pásu i rytá čára přes desku a štítek Týdny okna, a ty
    // se s kresbou zúžit nemají: čára je hrana obrazovky, ne osa grafu.
    G.osad(host, tydny.length, false);

    var stavba = host.childElementCount !== tydny.length;
    if (stavba) host.textContent = '';

    // Po kolikátém sloupci se píše datum. Dřív to bylo "ob sloupec při
    // víc než osmi", jenže kresba je od téhle chvíle široká nejvýš 240
    // bodů a ne celá plocha. Šířka popisku je 50, ne 45: od 21. srpna
    // appka mluví anglicky a "Aug 23" verzálkami se měří širší než
    // staré "12. 7.", při pěti týdnech se sousední popisky překrývaly.
    // Při pětadvaceti a víc týdnech to stejně dává řadu po dvou
    // (tym/README.md:49). Počítá to 05-graf.js.
    var krok = G.krokPopisku(tydny.length, 50);
    var protnuto = 0;

    tydny.forEach(function (x, i) {
      var bar = stavba ? null : host.children[i];
      if (!bar) { bar = novySloupecOkna(); host.appendChild(bar); }

      var duo = bar.children[0];
      var git = duo.children[0];

      // Procenta pásu, ne body. Výšku pásu drží jedině <style> ve
      // fragmentu přes --pas, takže se rovnice mezi CSS a JS zrušila.
      var vysGit = G.pomer(commity[i], sGit.strop);
      git.style.height = vysGit + '%';

      // Prázdná pozice kreslí patku, ne nic. Tři z pěti týdnů v
      // tym.json mají nula commitů, takže po nich dřív nezbývalo nic
      // a nad popiskem visel vzduch.
      git.classList.toggle('pusto', vysGit === 0);
      // Useknutá hlava. Hodnota nad stropem se neškáluje dolů, usekne
      // se a zoubek to přizná. Třída je usek, ne pretekla: pretekla
      // věší komponenta na poslední díl celého sloupce, viz
      // 30-report.html.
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

      var popisek = (i % krok === 0) ? D.datumKratce(x.od) : '';
      if (bar.children[1].textContent !== popisek) bar.children[1].textContent = popisek;

      var titulek = 'week of ' + D.datumKratce(x.od) + ', ' +
        D.kusy(x.commitu, 'commit') +
        (sJa ? ', mine ' + moje[i].commitu : '');
      if (bar.title !== titulek) bar.title = titulek;
    });

    var popis = 'Weeks of the file window, each with GitHub commits as an outline' +
      (sJa ? ', the filled part of the outline is the commits of the signed-in person' : '') +
      ', full ink on labels of weeks the report period crosses';
    /* Jednotna vrstva: jednotky a obdobi a tabulka jako druha cesta vedle
       tooltipu. Flex v .bars se nemeni. */
    try {
      var gg = G;
      if (gg && typeof gg.popis === 'function') {
        gg.popis(host, { titulek: popis, jednotka: 'commits',
          obdobi: r && r.od && r.do ? (D.datumKratce(r.od) + ' to ' + D.datumKratce(r.do)) : '' });
      }
      if (gg && typeof gg.tabulka === 'function') {
        gg.tabulka(host, tydny.map(function (x) {
          return { popis: 'Week of ' + D.datumKratce(x.od), hodnota: D.kusy(x.commitu, 'commit') };
        }), { nadpis: 'Weeks' });
      }
    } catch (chyba) {
      if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);
    }

    ukaz(el, 'oknoVeta', !protnuto);
    if (!protnuto) {
      pis(el, 'oknoVeta', 'The report period does not meet the file window ' +
        'on a single day, so no week carries full ink.');
    }
  }

  // ============================================================
  // JEDNA DATOVÁ VRSTVA
  //
  // Všechny výstupy obrazovky, tedy dokument na displeji, text do
  // schránky, Markdown, JSON i CSV, čtou ze stejného objektu. Složí ho
  // dataReportu() jednou za období a člověka a renderery z něj jen
  // formátují. Dvě místa, která by počítala totéž dvakrát, by se dřív
  // nebo později rozešla; tak se rozejít nemají o krok.
  //
  // Čísla jdou do objektu syrová, ne naformátovaná: JSON a CSV čte
  // stroj, který chce číslo, ne řetězec s dělítky tisíců. Formátovací
  // vrstva D.cislo() se pustí až v renderech pro člověka.
  // ============================================================

  /** Jediné místo, kde se report skládá. Období dá obdobi(), souhrn nad
      přístrojem report(od, do, kdo), činnost z GitHubu tym() a řádky po
      lidech dvojice(). Objekt nese všechno, o čem se který výstup zmiňuje,
      takže renderer nikdy nesahá na původní struktury a nemůže tak číst
      něco jiného, než co čtenáři ostatních výstupů.

      Sloučené PR se protínají s obdobím i s člověkem: účet se bere z
      r.gh a porovnává malými písmeny jako všude. Člověk bez spárovaného
      gh v části z GitHubu nefiguruje, tedy pod filtrem Já oddíl zmizí
      celý. Řádky u lidí jsou JEN z výchozí větve, objem u PR je z celého
      pull requestu včetně větve, a tohle rozhraní to nese povinně
      v polích, ne v komentářích. */
  function dataReportu(ob, r, dv, t) {
    var pocitaRady = pocitane(t);
    var pridano = 0, ubrano = 0, dnu = 0;
    dv.forEach(function (x) {
      pridano += x.pridano;
      ubrano += x.ubrano;
      dnu += x.dnuPrace;
    });

    var gh = r.gh ? String(r.gh).toLowerCase() : '';
    var sloucene = (r.kdo && !gh) ? [] : t.sloucene.filter(function (x) {
      if (gh && (!x.kdo || x.kdo.toLowerCase() !== gh)) return false;
      return (!r.od || r.od <= x.kdy) && (!r.do || x.kdy <= r.do);
    });

    // Druh faktury je datový klíč ('záloha'/'doplatek', píše ho
    // 20-penize.js) a člověku patří jeho slovo, ne klíč. Překládá se
    // jednou tady, při skládání, ne v každém rendereru zvlášť.
    var DRUH = { 'záloha': 'deposit', 'doplatek': 'final payment' };

    return {
      obdobi: { jake: ob.jake, nazev: nazevObdobi(ob), od: r.od, do: r.do },
      kdo: r.jmeno || 'everyone',
      vygenerovano: D.den(D.dnes()),
      souhrn: {
        commitu: dv.reduce(function (a, x) { return a + (x.commitu || 0); }, 0),
        prSloucenych: sloucene.length,
        pridano: pridano,
        ubrano: ubrano,
        dnuPrace: dnu,
        radkySePocitaji: pocitaRady.length > 0
      },
      lide: dv.map(function (x) {
        return {
          jmeno: x.jm,
          commity: x.commitu || 0,
          prOtevrenych: x.pr || 0,
          revizi: x.revizi || 0,
          issuesZavrenych: x.issuesZavrenych || 0,
          pridano: x.pridano || 0,
          ubrano: x.ubrano || 0,
          dnuPrace: x.dnuPrace || 0
        };
      }),
      pr: sloucene.map(function (x) {
        return {
          kdy: x.kdy,
          nadpis: x.nadpis,
          repo: x.repo || '',
          kdo: jmenoUctu(x.kdo),
          revizi: x.revizi || 0,
          pridano: x.pridano || 0,
          ubrano: x.ubrano || 0
        };
      }),
      objem: {
        radkySePocitaji: pocitaRady.length > 0,
        repaPocitane: pocitaRady,
        repaNedosazene: nedosazene(t),
        pridano: pridano,
        ubrano: ubrano,
        // Dny práce jen u lidí, kteří nějaké mají. Nula je stav
        // (neví se, nebo se nedělo), ne výsledek.
        dnyPrace: dv.filter(function (x) { return x.dnuPrace; }).map(function (x) {
          return { jmeno: x.jm, dnu: x.dnuPrace };
        })
      },
      github: {
        snapshot: t.kdy || '',
        oknoOd: t.od || '',
        oknoDnu: t.dnu || 0,
        // Otevřené PR jsou stav, ne období: jen jméno a počet.
        otevrenePR: dv.filter(function (x) { return x.pr; }).map(function (x) {
          return { jmeno: x.jm, pr: x.pr };
        })
      },
      dokument: {
        faze: r.faze.map(function (f) {
          // První řádek historie není posun, je to založení zakázky.
          return {
            kdy: f.kdy,
            nadpis: popisKusu(f),
            co: f.zalozeno ? 'created' : f.faze
          };
        }),
        sliby: r.sliby.map(function (s) {
          // Starý slib den splnění nenese; pole odhad to přiznává.
          return {
            kdy: s.kdy,
            text: s.text || 'Promise',
            komu: s.komu || '',
            odhad: !!s.odhad
          };
        }),
        faktury: r.faktury.map(function (f) {
          return {
            kdy: f.vystaveno,
            cislo: f.cislo || 'no number',
            castka: f.castka,
            druh: f.druh ? (DRUH[f.druh] || f.druh) : '',
            zakazkaPopis: f.nazev ? (f.nazev + (f.klient ? ' (' + f.klient + ')' : '')) : ''
          };
        }),
        fakturovano: r.fakturovano
      },
      penize: penizeReportu(r)
    };
  }

  /* ============================================================
     PENÍZE ZA OBDOBÍ. Mezera M22 (mezery-business.md).

     NIC SE TU NEPOČÍTÁ ZNOVU, stejné pravidlo jako u zbytku souboru.
     Fakturováno za období vrací report(od, do, kdo) polem fakturovano
     a faktury toho období vrací polem faktury i s dnem zaplacení, takže
     zaplacené a nezaplacené jsou dva součty nad TÝMIŽ řádky, ne druhý
     průchod databází. Obrat dá obratObdobi(od, do), náklady
     nakladyObdobi(od, do).

     VŠECHNA ČÍSLA JSOU ZA OBDOBÍ REPORTU. Do vlny 16 tady stál
     obratRok() a odtok().provoz, protože datová vrstva nic po libovolném
     období neuměla, a report za týden tak ukazoval roční obrat a měsíční
     náklady. Změřeno na zkušebních datech za týden 28. 8. az 3. 9.:
     náklady 20 900 Kč místo 3 050, obrat 170 000 Kč místo 5 000. Byla to
     nepravda o čase, a nepravda o čase je v reportu za období ta
     nejdražší: čtenář ta čísla porovnává s fakturovaným za týden.

     ZAPLACENO JE ZAPLACENO KDYKOLI, ne jen v období. Faktura vystavená
     poslední den měsíce a zaplacená první den dalšího je zaplacená;
     věta "z faktur tohohle období je zaplaceno tolik" tím zůstává
     pravdivá a nezávisí na dni, kdy se report otevře. ============ */
  function penizeReportu(r) {
    var zaplaceno = 0;
    (r.faktury || []).forEach(function (f) {
      if (f.zaplaceno) zaplaceno += Number(f.castka) || 0;
    });
    var fakturovano = Number(r.fakturovano) || 0;
    // Hranice se posílají tak, jak je vrátil report(): prázdná hranice
    // znamená bez hranice a obě funkce si za ni samy dosadí zarážku,
    // takže se tady nevětví podruhé.
    var o = (typeof D.obratObdobi === 'function') ? D.obratObdobi(r.od, r.do) : null;
    var n = (typeof D.nakladyObdobi === 'function') ? D.nakladyObdobi(r.od, r.do) : null;
    return {
      fakturovano: fakturovano,
      zaplaceno: zaplaceno,
      nezaplaceno: Math.max(0, fakturovano - zaplaceno),
      faktur: (r.faktury || []).length,
      obrat: o ? o.obrat : 0,
      naklady: n ? n.celkem : 0,
      // Čtenářem JSONu je stroj a ten komentář nepřečte. Od vlny 16 je
      // v tomhle poli všechno, co penize nese: nic tu už není za jiné
      // období než za report.
      zaObdobi: ['fakturovano', 'zaplaceno', 'nezaplaceno', 'faktur',
                 'obrat', 'naklady']
    };
  }

  // ============================================================
  // RENDERERY PRO ČLOVĚKA
  //
  // Všechny čtou jen z objektu z dataReportu(). Věty jsou společné:
  // stejný objekt dá vždycky stejnou větu v každém formátu, takže se
  // papír, Markdown ani text do schránky nemohou rozejít o jediné číslo.
  // Oddíl, ve kterém nic není, se nepíše: nadpis s prázdnom pod sebou
  // je šum, ne informace.
  // ============================================================

  /** Věta o objemu jednou, pro všechny formáty. Při bezStatistiky jsou
      nuly řádků nuly, které nic neříkají, tak se místo čísel řekne věta
      a jmenují se repozitáře. */
  function vetaObjem(d) {
    var casti;
    if (d.objem.radkySePocitaji) {
      casti = ['Volume: GitHub is still counting the lines from ' +
        vycet(d.objem.repaPocitane) +
        ', the commits hold; the next run usually fixes it'];
    } else {
      casti = ['Volume, lines from the default branch only: ' +
        D.cislo(d.objem.pridano) + ' added, ' + D.cislo(d.objem.ubrano) + ' removed'];
    }
    if (d.objem.dnyPrace.length) {
      casti.push('work days: ' + d.objem.dnyPrace.map(function (x) {
        return x.jmeno + ' ' + x.dnu;
      }).join(', '));
    }
    return casti.join('; ') + '.';
  }

  /** Řádek jednoho sloučeného PR bez odsazení a bez značek formátu:
      den, nadpis, repo, kdo, revize a objem. Nula revizí u sloučeného
      PR je zpráva, ne prázdno: sloučil si ho sám a nikdo cizí ho
      nečetl. */
  function vetaPr(x) {
    var ven = D.datumKratce(x.kdy) + ' ' + x.nadpis;
    if (x.repo) ven += ', ' + x.repo;
    if (x.kdo) ven += ', ' + x.kdo;
    ven += ', ' + (x.revizi ? 'reviews: ' + x.revizi : 'merged it alone');
    if (x.pridano || x.ubrano) {
      ven += ', ' + D.cislo(x.pridano) + ' added and ' +
        D.cislo(x.ubrano) + ' removed from the PR including the branch';
    }
    return ven;
  }

  /** Text do schránky. Struktura stojí odjakživa: hlavička, hotová práce
      (sloučené PR), pak oddíl GitHubu s objemem a teprve pak posuny fází,
      splněné sliby a faktury. */
  function radkyTextu(d) {
    var radky = [
      'Report, ' + d.obdobi.nazev.toLowerCase(),
      rozsahDnu(d.obdobi.od, d.obdobi.do) + ', ' + d.kdo
    ];

    if (d.pr.length) {
      radky.push('', 'MERGED PULL REQUESTS');
      d.pr.forEach(function (x) {
        radky.push('  ' + vetaPr(x));
      });
    }

    radky = radky.concat(radkyGithubTextu(d));

    var penize = radkyPenez(d);
    if (penize.length) {
      radky.push('', 'MONEY');
      penize.forEach(function (x) { radky.push('  ' + x[0] + ': ' + x[1]); });
      var veta = vetaPenez(d);
      if (veta) radky.push('  ' + veta);
    }

    if (d.dokument.faze.length) {
      radky.push('', 'PHASE MOVES');
      d.dokument.faze.forEach(function (f) {
        radky.push('  ' + D.datumKratce(f.kdy) + ' ' + f.nadpis + ', ' + f.co);
      });
    }

    if (d.dokument.sliby.length) {
      radky.push('', 'PROMISES KEPT');
      d.dokument.sliby.forEach(function (s) {
        var radek = '  ' + D.datumKratce(s.kdy) + ' ' + s.text;
        if (s.komu) radek += ', ' + s.komu;
        // Starý slib den splnění nenese, tak je ten den jen termín.
        // Vydávat termín za den splnění by byla lež o vlastní práci.
        if (s.odhad) radek += ', date taken from the deadline';
        radky.push(radek);
      });
    }

    if (d.dokument.faktury.length) {
      radky.push('', 'INVOICES ISSUED');
      d.dokument.faktury.forEach(function (f) {
        var radek = '  ' + D.datumKratce(f.kdy) + ' ' + f.cislo + ', ' +
          D.cislo(f.castka) + ' Kč';
        if (f.druh) radek += ', ' + f.druh;
        if (f.zakazkaPopis) radek += ', ' + f.zakazkaPopis;
        radky.push(radek);
      });
      radky.push('  Total ' + D.cislo(d.dokument.fakturovano) + ' Kč.');
    }

    return radky;
  }

  function textReportu(d) {
    return radkyTextu(d).join('\n');
  }

  /** Peníze jednou, pro všechny formáty (M22). Řádky se vracejí jako
      dvojice popisek a hodnota, takže z nich papír složí .list, text
      odsazené řádky a Markdown odrážky, a všechny tři nesou tatáž
      čísla. Prázdno je prázdné pole: oddíl bez jediného čísla se v
      žádném formátu nepíše, protože nadpis nad ničím je šum. */
  function radkyPenez(d) {
    var m = d.penize;
    if (!m) return [];
    var nic = !m.fakturovano && !m.zaplaceno && !m.obrat && !m.naklady;
    if (nic) return [];
    var ven = [];
    if (m.fakturovano || m.faktur) {
      ven.push(['Invoiced', D.cislo(m.fakturovano) + ' Kč']);
      ven.push(['Paid', D.cislo(m.zaplaceno) + ' Kč']);
      ven.push(['Unpaid', D.cislo(m.nezaplaceno) + ' Kč']);
    }
    // Období se do popisku nepíše: od vlny 16 je u obou řádků totéž
    // jako u fakturovaného, tedy období reportu, a opakovat ho u dvou
    // řádků ze šesti by čtenáři naopak napovědělo, že u zbytku platí
    // něco jiného.
    if (m.obrat) ven.push(['Turnover', D.cislo(m.obrat) + ' Kč']);
    if (m.naklady) ven.push(['Costs', D.cislo(m.naklady) + ' Kč']);
    return ven;
  }

  /** Věta pod čísly. Do vlny 16 tady stály dvě výhrady, že obrat je
      za kalendářní rok a náklady bez ohledu na datum. Obojí je od téhle
      vlny za období reportu (viz penizeReportu výš), takže výhrady
      odešly: výhrada k číslu, které už platí, čtenáře jen odvádí od
      toho, co skutečně čte.

      Zbylá věta zůstává, protože stále platí: faktura se počítá do
      období, ve kterém byla VYSTAVENÁ, a zaplacená je i tehdy, když
      peníze došly až po něm. */
  function vetaPenez(d) {
    var m = d.penize;
    if (!m) return '';
    if (!m.fakturovano && !m.faktur) return '';
    return 'Invoiced, paid and unpaid are the invoices issued in this period.';
  }

  /** Oddíl GitHubu textu: commity po lidech za okno souboru, objem,
      nedosažené repozitáře, otevřené PR a snímek. Období commitů se do
      nadpisu píše proto, že NENÍ stejné jako období reportu. */
  function radkyGithubTextu(d) {
    if (!d.lide.length) return [];

    var radky = ['', d.github.oknoDnu
      ? 'COMMITS OVER ' + D.dnu(d.github.oknoDnu).toUpperCase()
      : 'COMMITS ON GITHUB'];

    d.lide.forEach(function (x) {
      var c = x.commity ? D.kusy(x.commity, 'commit') : 'no commit';
      // Revize a zavřené issues, tedy práce, která v commitech vidět
      // není: kdo čte cizí kód, má klidně nulu commitů. Nulové položky
      // se nepíšou.
      if (x.revizi) c += ', ' + D.kusy(x.revizi, 'review');
      if (x.issuesZavrenych) {
        c += ', ' + D.kusy(x.issuesZavrenych, 'issue closed', 'issues closed');
      }
      radky.push('  ' + x.jmeno + ', ' + c);
    });

    radky.push('  ' + vetaObjem(d));

    // Repozitáře, na které se nedosáhlo, jmenuje věta: jejich čísla
    // v souhrnu nejsou a nedosažitelný repozitář nesmí vypadat jako
    // repozitář, kde se nic neděje.
    var chybi = d.objem.repaNedosazene;
    if (chybi.length) {
      radky.push('  ' + vycet(chybi) + ' could not be reached, ' +
        (chybi.length === 1 ? 'its' : 'their') + ' numbers are not in the summary.');
    }

    // Otevřené PR jen počtem na jednom řádku, ne seznamem nadpisů.
    // Cizí text z GitHubu se do reportu, který jde klientovi,
    // nepřepisuje.
    if (d.github.otevrenePR.length) {
      radky.push('  Open pull requests: ' + d.github.otevrenePR.map(function (x) {
        return x.jmeno + ' ' + x.pr;
      }).join(', ') + '.');
    }

    // Okno souboru stojí i v textu: v mailu už kolem čísel nebude
    // obrazovka, která by ho nesla, pravidlo 5 z hlavičky.
    if (d.github.snapshot) {
      var snimek = '  GitHub snapshot from ' + denRok(d.github.snapshot);
      if (d.github.oknoOd && d.github.oknoDnu) {
        snimek += ', window from ' + D.datumKratce(d.github.oknoOd) + ', ' +
          D.dnu(d.github.oknoDnu);
      }
      radky.push(snimek + '.');
    }
    return radky;
  }

  // ============================================================
  // EXPORTY
  //
  // Markdown, JSON, CSV a PDF. První tři jsou soubory přes Blob,
  // PDF je tisk do souboru: window.print() a preview/print.css pod
  // @media print složí z displeje dokument (docs/16-backlog.md,
  // položka 6). Žádná knihovna. Všechny čtou z objektu z dataReportu().
  // ============================================================

  /** Markdown. Stejná struktura jako text do schránky, jen strojácká:
      nadpisy # ##, tabulka lidí mezi svislítky a seznamy pomlčkou.
      Čísla v tabulce jdou syrová, tabulka je pro stroje i lidi naráz. */
  function mdReportu(d) {
    var ven = [
      '# Report, ' + d.obdobi.nazev.toLowerCase(),
      '',
      rozsahDnu(d.obdobi.od, d.obdobi.do) + ', ' + d.kdo,
      '',
      'Generated ' + denRok(d.vygenerovano)
    ];

    if (d.pr.length) {
      ven.push('', '## Merged pull requests', '');
      d.pr.forEach(function (x) {
        var radek = '- ' + D.datumKratce(x.kdy) + ' **' + x.nadpis + '**';
        if (x.repo) radek += ', ' + x.repo;
        if (x.kdo) radek += ', ' + x.kdo;
        radek += ', ' + (x.revizi ? 'reviews: ' + x.revizi : 'merged it alone');
        if (x.pridano || x.ubrano) {
          radek += ', ' + D.cislo(x.pridano) + ' added and ' +
            D.cislo(x.ubrano) + ' removed including the branch';
        }
        ven.push(radek);
      });
    }

    if (d.lide.length) {
      ven.push('', '## ' + (d.github.oknoDnu
        ? 'Commits over ' + D.dnu(d.github.oknoDnu)
        : 'Commits on GitHub'), '');
      ven.push('| Person | Commits | Reviews | Issues closed |');
      ven.push('| --- | ---: | ---: | ---: |');
      d.lide.forEach(function (x) {
        ven.push('| ' + x.jmeno + ' | ' + x.commity + ' | ' +
          x.revizi + ' | ' + x.issuesZavrenych + ' |');
      });
      ven.push('', '- ' + vetaObjem(d));
      var chybi = d.objem.repaNedosazene;
      if (chybi.length) {
        ven.push('- ' + vycet(chybi) + ' could not be reached, ' +
          (chybi.length === 1 ? 'its' : 'their') +
          ' numbers are not in the summary.');
      }
      if (d.github.otevrenePR.length) {
        ven.push('- Open pull requests: ' + d.github.otevrenePR.map(function (x) {
          return x.jmeno + ' ' + x.pr;
        }).join(', ') + '.');
      }
      if (d.github.snapshot) {
        var snimek = 'GitHub snapshot from ' + denRok(d.github.snapshot);
        if (d.github.oknoOd && d.github.oknoDnu) {
          snimek += ', window from ' + D.datumKratce(d.github.oknoOd) + ', ' +
            D.dnu(d.github.oknoDnu);
        }
        ven.push('- ' + snimek + '.');
      }
    }

    var penizeMd = radkyPenez(d);
    if (penizeMd.length) {
      ven.push('', '## Money', '');
      ven.push('| What | Amount |');
      ven.push('| --- | ---: |');
      penizeMd.forEach(function (x) {
        ven.push('| ' + x[0] + ' | ' + x[1] + ' |');
      });
      var vetaMd = vetaPenez(d);
      if (vetaMd) ven.push('', vetaMd);
    }

    if (d.dokument.faze.length) {
      ven.push('', '## Phase moves', '');
      d.dokument.faze.forEach(function (f) {
        ven.push('- ' + D.datumKratce(f.kdy) + ' ' + f.nadpis + ', ' + f.co);
      });
    }

    if (d.dokument.sliby.length) {
      ven.push('', '## Promises kept', '');
      d.dokument.sliby.forEach(function (s) {
        var radek = '- ' + D.datumKratce(s.kdy) + ' ' + s.text;
        if (s.komu) radek += ', ' + s.komu;
        if (s.odhad) radek += ', date taken from the deadline';
        ven.push(radek);
      });
    }

    if (d.dokument.faktury.length) {
      ven.push('', '## Invoices issued', '');
      d.dokument.faktury.forEach(function (f) {
        var radek = '- ' + D.datumKratce(f.kdy) + ' ' + f.cislo + ', ' +
          D.cislo(f.castka) + ' Kč';
        if (f.druh) radek += ', ' + f.druh;
        if (f.zakazkaPopis) radek += ', ' + f.zakazkaPopis;
        ven.push(radek);
      });
      ven.push('Total ' + D.cislo(d.dokument.fakturovano) + ' Kč.');
    }

    return ven.join('\n') + '\n';
  }

  /** CSV se všemi oddíly. Oddělovač je středník, protože české prostředí
      má desetinnou čárku a Excel s čárkou jako oddělovačem počítat
      nebude. Čísla jdou syrová bez dělítek: soubor čte stroj. */
  function csvBunka(hodnota) {
    var s = String(hodnota === null || hodnota === undefined ? '' : hodnota);
    // CSV otevírá tabulkový procesor. Text klienta nesmí být vzorec.
    if (typeof hodnota !== 'number' && /^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function csvReportu(d) {
    var radky = [['Section', 'Date', 'Name', 'Metric', 'Value', 'Unit', 'Period from', 'Period to'].join(';')];
    function pridej(oddil, den, jmeno, metrika, hodnota, jednotka) {
      var od = oddil === 'GitHub window' ? d.github.oknoOd : d.obdobi.od;
      var do_ = oddil === 'GitHub window' ? String(d.github.snapshot || '').slice(0, 10) : d.obdobi.do;
      radky.push([oddil, den, jmeno, metrika, hodnota, jednotka, od, do_].map(csvBunka).join(';'));
    }
    d.lide.forEach(function (x) {
      [['Commits', x.commity], ['Open PRs', x.prOtevrenych], ['Added', x.pridano],
        ['Removed', x.ubrano], ['Active days', x.dnuPrace]].forEach(function (m) {
        pridej('GitHub window', '', x.jmeno, m[0], m[1], 'count');
      });
    });
    [['Invoiced', 'fakturovano'], ['Paid', 'zaplaceno'], ['Outstanding', 'nezaplaceno'],
      ['Revenue', 'obrat'], ['Costs', 'naklady']].forEach(function (m) {
      pridej('Money', '', '', m[0], d.penize[m[1]], 'CZK');
    });
    d.dokument.faktury.forEach(function (x) { pridej('Invoice', x.kdy, x.cislo, x.druh, x.castka, 'CZK'); });
    d.dokument.faze.forEach(function (x) { pridej('Job', x.kdy, x.nadpis, 'Phase', x.co, ''); });
    d.dokument.sliby.forEach(function (x) { pridej('Promise', x.kdy, x.text, 'Kept', 1, 'count'); });
    d.pr.forEach(function (x) { pridej('Merged PR', x.kdy, x.nadpis, x.repo, 1, 'count'); });
    return radky.join('\r\n') + '\r\n';
  }

  /** Stažení souboru. Tatáž cesta jako záloha v 50-system.js: Blob,
      odkaz s download a odvolání adresy po čtyřech vteřinách. Když
      prohlížeč ukládat neumí, řekne se to nahlas. */
  function stahni(text, jmeno, mime) {
    try {
      var odkaz = document.createElement('a');
      var url = URL.createObjectURL(new Blob([text], { type: mime }));
      odkaz.href = url;
      odkaz.download = jmeno;
      document.body.appendChild(odkaz);
      odkaz.click();
      document.body.removeChild(odkaz);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      Z.cvak('mechanika');
      rekni('Saved to ' + jmeno);
    } catch (e) {
      rekni('This browser cannot save a file');
    }
  }

  /** report-<od>-<do>.<pripona> podle zadání D2. Prázdná hranice dostane
      jméno, aby v názvu nestály dvě pomlčky vedle sebe. */
  function jmenoExportu(d, pripona) {
    return 'report-' + (d.obdobi.od || 'start') + '-' +
      (d.obdobi.do || 'now') + '.' + pripona;
  }

  /** Věta pro období, ve kterém se nic nestalo. Období se v ní jmenuje
      dny, ne názvem: "od poslední faktury" se do věty nedá vsadit tak,
      aby to byla čeština, a den je stejně to, na co se člověk ptá. */
  function vetaPrazdna(r, kdoId) {
    return 'In ' + rozsahDnu(r.od, r.do) + ' there is no phase move, ' +
      'no kept promise and no invoice issued.' +
      (kdoId
        ? ' Try a longer period, or switch to everyone.'
        : ' Try a longer period, or move a job one phase on.');
  }

  /** Co v reportu je, do BOKU. Papír se čte odshora dolů a dokud se
      nedoroluje, není z něj poznat, jestli je uvnitř jedna faktura nebo
      deset. Jsou to čísla obsahu, ne jeho druhý opis: řádky reportu
      zůstávají na papíru, tady stojí jen kolik jich je.

      Nad prázdným reportem se nekreslí, protože se nekreslí ani papír. */
  function coVReportu(r) {
    if (r.prazdny) return '';
    var radky = [
      ['Phase moves', r.faze.length],
      ['Promises kept', r.sliby.length],
      ['Invoices issued', r.faktury.length]
    ];
    var kod = radky.map(function (x) {
      return '<div class="row"><span class="k">' + x[0] + '</span>' +
        '<span class="v tab">' + x[1] + '</span></div>';
    }).join('');
    // Vyfakturovaná částka je jediný řádek, který není počet, tak stojí
    // až za nimi a jen tehdy, když se doopravdy fakturovalo.
    if (r.fakturovano) {
      kod += '<div class="row"><span class="k">Invoiced</span>' +
        '<span class="v tab">' + D.cislo(r.fakturovano) + ' Kč</span></div>';
    }
    return '<span class="lbl">In the report</span>' +
      '<div class="list tight mt1">' + kod + '</div>';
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
        rekni('The clipboard would not take it, select the text by hand');
        return;
      }
      cvakni(x);
      // Připomínka, ne oslava. Zkopírováno neznamená odesláno a appka
      // to za nikoho neudělá.
      rekni('Report in the clipboard, you send it');
    });
  }

  // ============================================================
  // POHYB
  //
  // Jediná věc, kterou si CSS samo nespustí: přehození listu, když se
  // přepne období nebo člověk. Pouští se z doteku, ne z kreslení.
  // Kresli() běží při každé změně dat a text se přitom nemění, takže by
  // pás jinak přeskakoval pokaždé, když se v appce cokoli zapíše.
  // ============================================================

  /** Nájezd po lamelách se nasazuje na PAPÍR, ne na text v něm: lamely()
      rozhýbe děti té plochy, na kterou se nasadí, a text sám žádné děti
      nemá. Kdyby se dal na něj, nestalo by se nic a nikdo by si toho
      nevšiml, protože je to jen pohyb. */
  function prehodList(pas, text, predtim) {
    if (!pas || !text || text.textContent === predtim) return;
    P.lamely(pas);
  }

  /** Kam se v pásu záložek šlo. Vrací 1 doprava, -1 doleva a 0, když
      se pořadí nedá zjistit; podle toho přijede nový dokument z té
      strany, ze které přišla vybraná záložka. */
  function smerZalozky(el, rada, id) {
    var host = el.querySelector('[data-rada="' + rada + '"]');
    if (!host) return 0;
    var vse = [].slice.call(host.querySelectorAll('[data-akce="' + rada + '"]'));
    var stary = -1, novy = -1;
    vse.forEach(function (x, i) {
      if (x.dataset.id === el.dataset[rada]) stary = i;
      if (x.dataset.id === id) novy = i;
    });
    if (stary < 0 || novy < 0 || stary === novy) return 0;
    return novy > stary ? 1 : -1;
  }

  function prepni(el, rada, id) {
    // Co se nemění, se nehýbe. Druhé ťuknutí do zapnutého segmentu
    // nesmí přehodit list ani cvaknout: nic se nestalo.
    if (!id || el.dataset[rada] === id) return;

    var smer = smerZalozky(el, rada, id);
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

    /* SMĚROVÝ PŘÍCHOD DOKUMENTU (Kokonut UI smooth-tab.tsx 1.0.0,
       vzhled a doby stejné jako u panelu záložek v knihovna.css:
       translateX 24 bodů, 375 ms, --ease-out).

       PROČ. Pásy Week / Month / From invoice a Me / Everyone přepínají
       CELÝ dokument v ČELE, ale ten se do dneška jen přepsal na místě
       a jediné, co se hnulo, byl papír s textem (P.lamely uvnitř
       prehodList). Z obrazovky tedy nešlo poznat, jestli se přepnulo
       období, nebo se jen přepočítala čísla. Panel přijíždějící ze
       strany, ze které přišla záložka, tu souvislost drží: šlo se
       doprava, přijede zprava.

       ODCHOD SE NEKRESLÍ. Doktrína chce příchod pomalejší než odchod
       a mode wait (odejdi, pak přijeď) by na dvou krocích stál 195 plus
       375, tedy 570 ms, a celou tu dobu by v ČELE nestálo nic. Dokument
       je celá obrazovka, ne dlaždice; půl vteřiny prázdné desky je horší
       než tvrdý střih. Přijíždí se proto rovnou, jen z té správné strany.
       Jen transform a opacity (vkus P2), třídu uklidí animationend. */
    var telo = q(el, 'telo');
    if (smer && telo && P.volitelny && P.volitelny()) {
      telo.classList.remove('prijel-zprava', 'prijel-zleva');
      void telo.offsetWidth;
      telo.classList.add(smer > 0 ? 'prijel-zprava' : 'prijel-zleva');
    }
  }

  // ============================================================
  // HTML DOKUMENTU
  //
  // Oddíly dokumentu v ČELE se skládají z téhož objektu jako text.
  // Značky se přepisují jen tehdy, když se obsah liší (slozeni()), takže
  // kresli() při každé změně dat nerozhodí zaostření ani výběr textu.
  // ============================================================

  /** Jedna statistika souhrnu: číslo a název pod ním, komponenta .stats
      z etalonu jako všude jinde na desce. */
  function htmlStat(hodnota, lbl) {
    // SPANY, NE DIVY. Souhrn od 2. září bydlí uvnitř <button> překlápěcí
    // karty (q-preklop) a obsahový model tlačítka je řádkový obsah:
    // <div> uvnitř tlačítka prohlížeč z tlačítka vytrhne a čísla by
    // spadla pod něj. Vzhled se nemění, .stat a .stats jsou v etalonu
    // flex a nezáleží jim na jménu značky.
    return '<span class="stat"><span class="n">' + esc(hodnota) + '</span>' +
      '<span class="lbl">' + esc(lbl) + '</span></span>';
  }

  /** Summary. Čtyři hlavní čísla ve dvou řadách po dvou: commity
      a sloučené PR, pak řádky a aktivní dny. Řádky, které GitHub teprve
      počítá, se nezobrazují jako číslo: místo nich stojí slovo, protože
      nula, která nic neříká, se jako číslo nevypisuje nikdy. */
  function htmlSouhrn(d) {
    var s = d.souhrn;
    var radky = s.radkySePocitaji
      ? 'Counting'
      : '+' + D.cislo(s.pridano) + ' / -' + D.cislo(s.ubrano);
    return '<span class="stats">' +
        htmlStat(D.cislo(s.commitu), 'Commits') +
        htmlStat(D.cislo(s.prSloucenych), 'Merged PRs') +
      '</span>' +
      '<span class="stats mt2">' +
        htmlStat(radky, 'Lines') +
        htmlStat(D.cislo(s.dnuPrace), 'Active days') +
      '</span>';
  }

  /** Rub překlápěcí karty Summary: tytéž commity rozdělené po lidech
      (Kokonut UI card-flip.tsx 1.0.0).

      PROČ TŘI ŘÁDKY A NE VŠICHNI. Rub je odpověď, ne druhá tabulka;
      tabulka People o dva oddíly níž nese všechny. Tři největší a pod
      nimi zbytek jedním řádkem je tvar, který appka používá i jinde
      (prstenec slévá pátý díl do Others). Čísla jsou z dvojice(), tedy
      z téhož zdroje jako tabulka i text na papíru.

      KARTA SE NEPŘEKLÁPÍ, KDYŽ NENÍ CO UKÁZAT. U jednoho účtu je rub
      týž údaj jako líc a otočka by slibovala druhou stranu, která
      žádnou není: tlačítko pak dostane disabled a chová se jako blok
      čísel. */
  function kresliPreklop(el, dv) {
    var karta = q(el, 'souhrnKarta');
    var zadek = q(el, 'souhrnZadek');
    if (!karta || !zadek) return;

    var lze = dv.length > 1;
    if (karta.disabled !== !lze) karta.disabled = !lze;
    if (!lze) {
      // Zpátky na líc, aby karta nezůstala otočená z minulého období.
      karta.setAttribute('aria-pressed', 'false');
      slozeni(zadek, '');
      return;
    }

    var poradi = dv.slice().sort(function (a, b) {
      return (b.commitu || 0) - (a.commitu || 0);
    });
    var vidi = poradi.slice(0, 3);
    var zbytek = poradi.slice(3).reduce(function (a, x) { return a + (x.commitu || 0); }, 0);
    var kod = vidi.map(function (x) {
      return '<span class="q-preklop-radek"><span>' + esc(x.jm) + '</span>' +
        '<span>' + D.cislo(x.commitu || 0) + '</span></span>';
    }).join('');
    if (zbytek) {
      kod += '<span class="q-preklop-radek"><span>Others</span>' +
        '<span>' + D.cislo(zbytek) + '</span></span>';
    }
    kod += '<span class="q-preklop-pata"><span class="q-stoh-pod">' +
      'Commits by person, GitHub window</span></span>';
    slozeni(zadek, kod);
  }

  /** Seznam sloučených PR. Řádek nese totéž co řádka textu: den,
      nadpis, repo, kdo, revize a objem z celého PR včetně větve.
      Revize je chip (vlna 6, G5), ne text v větě: počet čtenářů
      stojí vedle nadpisu a "merged it alone" se přeje na první
      pohled, bez hledání v řádku. */
  function htmlPr(d) {
    return d.pr.map(function (x) {
      var k = D.datumKratce(x.kdy) + ', ' + esc(x.nadpis);
      if (x.repo) k += ', ' + esc(x.repo);
      if (x.kdo) k += ', ' + esc(x.kdo);
      var chip = x.revizi ? D.kusy(x.revizi, 'review') : 'merged it alone';
      return '<div class="row"><span class="k">' + k +
        ' <span class="q-chip mala obrys">' + esc(chip) + '</span></span>' +
        '<span class="v tab">+' + D.cislo(x.pridano) + ' / -' +
        D.cislo(x.ubrano) + '</span></div>';
    }).join('');
  }

  /** Peníze na papíru (M22). Řádky jsou tytéž dvojice, jaké čte text
      do schránky i Markdown, takže se ta tři místa nemohou rozejít
      o jedinou korunu. Částky nesou .tab, tedy tabulkové číslice
      z etalonu: pět čísel pod sebou se srovnává na řádu, ne na písmenu. */
  function htmlPenize(d) {
    return radkyPenez(d).map(function (x) {
      return '<div class="row"><span class="k">' + esc(x[0]) + '</span>' +
        '<span class="v tab">' + esc(x[1]) + '</span></div>';
    }).join('');
  }

  /** Objem: přidané, ubrané a dny práce. Větu o výchozí větvi nese
      mikropopisek pod seznamem, ten píše kresli(). */
  function htmlObjem(d) {
    var ven = '<div class="row"><span class="k">Added</span>' +
        '<span class="v tab">' + D.cislo(d.objem.pridano) + '</span></div>' +
      '<div class="row"><span class="k">Removed</span>' +
        '<span class="v tab">' + D.cislo(d.objem.ubrano) + '</span></div>';
    if (d.objem.dnyPrace.length) {
      ven += '<div class="row"><span class="k">Work days</span>' +
        '<span class="v tab">' +
        esc(d.objem.dnyPrace.map(function (x) {
          return x.jmeno + ' ' + x.dnu;
        }).join(', ')) + '</span></div>';
    }
    return ven;
  }

  // ============================================================
  // MINI GRAFY DOKUMENTU
  //
  // Tři kresby z kresba.js a jedna vlastní, všechny nad daty, která
  // už má dataReportu() nebo tym(). Nic se tady nepočítá znovu: jiskra
  // čte týdny okna, prstenec i pruhy čtou řádky z dvojice(), tedy
  // týž zdroj jako tabulka lidí a text na papíru.
  //
  // Kresli() běží při každé změně dat v appce a kresba se skládá
  // celá znovu, takže každý host nese podpis svých dat a překreslí
  // se jen tehdy, když se data změnila. Táž obrana, jakou má slozeni()
  // u značek: bez ní by animace kresby naskočily znovu při každém
  // zápisu do appky.
  // ============================================================

  /** Jiskra commitů po týdnech v Summary. Pod Všichni kreslí kořenové
      týdny okna, pod Já týdny účtu vybraného člověka: přesně tu řadu,
      kterou mluví hlavní číslo Commits nad ní. Popisek proto říká,
      čí commity to jsou; jinak by jiskra slibovala období reportu,
      které nezná. */
  function kresliJiskru(el, t, kdoId) {
    var K = window.Etalon.kresba;
    var tydny = t.tydny;
    if (!K || !tydny.length) { ukaz(el, 'souhrnGraf', false); return; }

    var moje = tydnyJa(t);
    var sJa = D.lide().length > 1 && moje.length === tydny.length;
    var hodnoty = tydny.map(function (x, i) {
      return ((sJa && kdoId) ? (moje[i].commitu || 0) : (x.commitu || 0));
    });

    ukaz(el, 'souhrnGraf', true);
    pis(el, 'souhrnGrafLbl',
      ((sJa && kdoId) ? 'My commits' : 'Commits') +
      ' by week of the GitHub window');

    var sig = hodnoty.join(',') + '|' + (kdoId ? 'ja' : 'vse');
    var host = q(el, 'souhrnJiskra');
    if (!host || host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K.jiskra(host, {
      hodnoty: hodnoty,
      popisky: tydny.map(function (x) { return D.datumKratce(x.od); }),
      popis: 'Commits by week of the GitHub window' +
        ((sJa && kdoId) ? ', mine only' : ''),
      jednotka: 'commits',
      obdobi: 'file window',
      tabulka: tydny.map(function (x, i) {
        return { popis: D.datumKratce(x.od), hodnota: D.kusy(hodnoty[i] || 0, 'commit') };
      }),
      nadpisTabulky: 'Commits by week',
      prazdno: 'No commits in the file window'
    });
  }

  /** Prstenec podílů na commitech vedle tabulky lidí. U jediného
      člověka je plný kruh bez informace, tak se nekreslí vůbec;
      totéž když nemá žádný commit. Legenda není: jména nesou řádky
      tabulky hned vedle, dvojité pojmenování by byl šum. */
  function kresliPrstenec(el, dv) {
    var K = window.Etalon.kresba;
    var host = q(el, 'lidePrstenec');
    if (!host) return;
    var celkem = dv.reduce(function (a, x) { return a + (x.commitu || 0); }, 0);
    if (!K || dv.length < 2 || !celkem) {
      host.hidden = true;
      if (host.dataset.sig) { host.textContent = ''; delete host.dataset.sig; }
      return;
    }
    host.hidden = false;
    var sig = dv.map(function (x) { return x.jm + ':' + (x.commitu || 0); }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K.prstenec(host, {
      dily: dv.map(function (x) {
        return { jmeno: x.jm, hodnota: x.commitu || 0 };
      }),
      stred: D.cislo(celkem),
      stredPopis: 'commits',
      jednotka: 'commits',
      // LEGENDA SVISLE S PRUHY A PROCENTY (bklit packages/ui/src/charts
      // /legend.tsx, @bklitui/ui 0.0.0; kreslí K.legenda z kresba.js).
      //
      // Do 2. září tu legenda nebyla vůbec, s odůvodněním, že jména
      // nesou řádky tabulky hned vedle. To platilo na stole, kde
      // tabulka a prstenec stojí vedle sebe; na telefonu ale .lide-rada
      // zalomí a prstenec spadne POD tabulku, takže mezi dílem a jménem
      // je 180 bodů a nedá se říct, který díl je čí (naměřeno na 402:
      // tabulka 2 řádky výška 96, prstenec začíná na y 112 pod ní).
      // Legenda je pod prstencem, ne vedle: dráha ČELA na telefonu měří
      // 370 a svislý tvar se do zbylých 96 bodů vedle kresby nevejde.
      // Souhra jde oběma směry (kresba.js: najetí na díl zvýrazní kus
      // legendy a naopak), takže dvojité pojmenování šum nedělá,
      // ukazuje na sebe.
      legenda: true,
      tvarLegendy: 'svisle',
      pruhy: true,
      procenta: true,
      popis: 'Share of commits by person over the file window',
      obdobi: 'file window',
      tabulka: dv.map(function (x) {
        return { popis: x.jm, hodnota: D.kusy(x.commitu || 0, 'commit') };
      }),
      nadpisTabulky: 'Commits by person'
    });
  }

  /** Značky jednoho pruhu objemu. Šířky jsou procenta největší
      hodnoty přes všechny lidi a oba směry, takže se pruhy dají
      srovnávat očima; zaokrouhlení na desetinu drží podpis stabilní. */
  function htmlPruhy(d, max) {
    var ven = '<div class="legenda lbl">' +
      '<span class="cast"><i class="vz vz-pri"></i>added</span>' +
      '<span class="cast"><i class="vz vz-ubr"></i>removed</span></div>';
    ven += d.lide.map(function (x) {
      var pri = Math.round((x.pridano || 0) / max * 1000) / 10;
      var ubr = Math.round((x.ubrano || 0) / max * 1000) / 10;
      return '<div class="pruh"><span class="jm">' + esc(x.jmeno) + '</span>' +
        '<span class="stopy"><i class="pri" style="width:' + pri + '%"></i>' +
        '<i class="ubr" style="width:' + ubr + '%"></i></span>' +
        '<span class="hodnota">+' + D.cislo(x.pridano || 0) + ' / -' +
        D.cislo(x.ubrano || 0) + '</span></div>';
    }).join('');
    return ven;
  }

  /** Pruhy objemu po lidech. Jsou JEN z výchozí větve, stejně jako
      všechno ostatní v oddíle Volume, a říká to mikropopisek pod
      seznamem. Když GitHub řádky teprve počítá nebo nikdo žádné
      nemá, nekreslí se: stupnice bez hodnoty je nábytek. */
  function kresliPruhy(el, d) {
    var max = 0;
    d.lide.forEach(function (x) {
      max = Math.max(max, x.pridano || 0, x.ubrano || 0);
    });
    var zobraz = !d.objem.radkySePocitaji && d.lide.length > 0 && max > 0;
    ukaz(el, 'objemPruhy', zobraz);
    if (!zobraz) return;
    slozeni(q(el, 'objemPruhy'), htmlPruhy(d, max));
  }

  /* ============================================================
     MAPA DOKUMENTU. q-obsah plus data-obsah, vlna 16, položka 7 auditu.

     VYPISUJE JEN TO, CO SE OPRAVDU KRESLÍ. Oddíly dokumentu se schovávají
     podle dat: bez souboru zvenku odejde Summary, People, Volume
     i GitHub, bez sloučeného PR odejde Merged PRs, bez faktury a bez
     obratu Money. Mapa, která by je vypisovala pořád, by slibovala
     odkazy na prázdno, tedy slepé uličky.

     PRÁZDNÝ STAV je schovaný bok, ne prázdná mapa: nad reportem, ve
     kterém nic není, se schová ČELO celé a mapa nemá kam ukazovat.

     Sirotek se nekreslí taky. Mapa o jedné položce není mapa, je to
     nadpis napsaný podruhé. ============================================ */
  var MAPA_ODDILU = [
    ['rep-git', 'git', 'Summary'],
    ['rep-penize', 'penizeBlok', 'Money'],
    ['rep-lide', 'lideBlok', 'People'],
    ['rep-pr', 'prBlok', 'Merged PRs'],
    ['rep-objem', 'objemBlok', 'Volume'],
    ['rep-github', 'githubBlok', 'GitHub']
  ];

  /* ODKAZY SE SCHOVÁVAJÍ, NEPŘEPISUJÍ. Značka data-obsah si posluchače
     navěsí JEDNOU, na odkazy, které pod ní stojí v tu chvíli
     (soucastky.js, obsah()), a druhé navěšení jí brání vlastní pojistka.
     Kdyby mapa přepisovala innerHTML, měla by po prvním překreslení nové
     odkazy bez posluchačů a aria-current by přestalo chodit. Schování
     atributem to nechá celé na místě a stojí jeden atribut na řádek. */
  function kresliMapu(el) {
    var mapa = el.querySelector('[data-obsah]');
    if (!mapa) return;
    var videt = 0;
    MAPA_ODDILU.forEach(function (o) {
      var odkaz = mapa.querySelector('a[href="#' + o[0] + '"]');
      var oddil = q(el, o[1]);
      var je = !!oddil && !oddil.hidden;
      if (je) videt++;
      if (odkaz) odkaz.hidden = !je;
    });
    // Mapa o jedné položce není mapa, je to nadpis napsaný podruhé.
    ukaz(el, 'mapaBlok', videt > 1);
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
        // Řazení tabulky lidí obsluhuje sám model v tabulka.js přes
        // vlastní posluchače na svém hostiteli, sem se nedostane.
        if (akce === 'kopiruj') {
          // Text se bere z displeje, ne ze skládání znovu. Do schránky
          // pak jde přesně to, co je vidět. Druhé skládání by mohlo
          // vydat něco jiného a nikdo by si toho nevšiml.
          var text = q(el, 'text');
          zkopiruj(t, text ? text.textContent : '');
          return;
        }

        // Exporty. Všechny čtou z objektu, který poslední kreslení
        // nechalo na prvku obrazovky; nic se tu nepočítá znovu.
        // Nabídka kolem se zavře sama (položky nesou data-zavre),
        // takže po PDF se vytiskne dokument, ne nabídka nad ním.
        var d = el._report;
        if (!d) return;
        if (akce === 'exportPdf') {
          Z.cvak('mechanika');
          // Tiskové okno otevírá prohlížeč samo; nic se před ním neříká,
          // hláška by stejně zůstala pod dialogem.
          window.print();
        } else if (akce === 'exportMd') {
          stahni(mdReportu(d), jmenoExportu(d, 'md'), 'text/markdown;charset=utf-8');
        } else if (akce === 'exportJson') {
          stahni(JSON.stringify(d, null, 2), jmenoExportu(d, 'json'),
            'application/json;charset=utf-8');
        } else if (akce === 'exportCsv') {
          stahni(csvReportu(d), jmenoExportu(d, 'csv'), 'text/csv;charset=utf-8');
        }
      });

      // Mapa dokumentu roluje na oddíl SAMA, značkou data-obsah:
      // obsah() v preview/soucastky.js od vlny 16 vedle aria-current
      // i doroluje, otevře cestou zavřený oddíl a plynulé rolování
      // vypne tam, kde si o to přístroj řekl. Do vlny 16 tady stálo
      // vlastní navěšení, protože ta půlka chování v rodině chyběla.
      // NAMĚŘENO na sestavené appce (Playwright, 402 na 874, ťuknutí na
      // odkaz Money v mapě): horní hrana oddílu se posune z 264 bodů
      // na 48, tedy do okna, stejně jako s vlastním navěšením.

      // Klávesnici obsluhovat netřeba: segmenty voličů jsou skutečná
      // tlačítka, takže Enter i mezerník pouštějí click sami a tabulátor
      // na ně dojde. Nabídka Exportu má klávesnici vlastní, drží ji
      // preview/soucastky.js: Escape zavře, šipky chodí po položkách,
      // Tab z ní neuteče a zaostření se vrátí na tlačítko Export.
    },

    kresli: function (el) {
      var prihlasen = D.prihlasen && D.prihlasen();
      var sync = D.skladStav ? D.skladStav() : {};
      pis(el, 'reportSource', !prihlasen
        ? 'Sign in through Settings to load your business data.'
        : !sync.kdy ? 'Waiting for the database. This report is not complete yet.'
        : sync.ceka ? 'Changes are waiting to save. Exports include this session.'
        : 'Business data loaded from Supabase. Exports use the report shown here.');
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
      var dv = dvojice(kdoId, t);

      // JEDEN ZDROJ PRAVDY. Objekt se složí jednou tady a nechá se
      // na prvku obrazovky: exportní nabídka v sestav() si ho přečte,
      // aniž by cokoli počítala znovu. Papír, text do schránky i soubory
      // tedy vždycky říkají totéž.
      var d = dataReportu(ob, r, dv, t);
      el._report = d;

      pis(el, 'nazev', d.obdobi.nazev);

      // Obálka dokumentu (vlna 6, G5): značka REPORT · PERIOD strojácky,
      // pod ní období VELKÝM číslem, kdo zvlášť a den vygenerování
      // malým písmem. Táž věta jde do zápatí tisku, aby papír nestaral.
      var generovano = 'Generated ' + denRok(d.vygenerovano);
      pis(el, 'dokZnacka', 'Report \u00b7 ' + d.obdobi.nazev);
      // NADPIS OBDOBÍ PO SLOVECH (motion.dev/docs/stagger, Motion 12.23:
      // řazený příchod prvků; P.slova rozdělí titulek na .q-slovo
      // a pustí je po 32 ms, nejvýš čtyři, tedy 4 krát 32 + 225 = 353 ms
      // pod stropem 420). Je to jediný velký nadpis dokumentu a přijíždí
      // jen tehdy, když se text opravdu změnil, tedy po přepnutí období;
      // při každém překreslení by to byl pohyb bez sdělení (vkus P1).
      var obdobiText = rozsahDnu(r.od, r.do);
      var obdobiEl = q(el, 'dokObdobi');
      var obdobiJine = obdobiEl && obdobiEl.textContent !== obdobiText;
      pis(el, 'dokObdobi', obdobiText);
      if (obdobiJine && P.slova) P.slova(obdobiEl);
      pis(el, 'dokKdo', velkePismeno(d.kdo));
      pis(el, 'dokGenerovano', generovano);
      pis(el, 'tiskPata', generovano);

      // Prázdno je stav, ne chyba. Commity ho ale ruší: když v přístroji
      // za období nic není a na GitHubu přitom něco je, tak se něco
      // stalo. Zamlčet to větou "nic se nestalo" by bylo to nejhorší.
      var praceGithub = d.lide.some(function (x) {
        return x.commity || x.prOtevrenych || x.revizi || x.issuesZavrenych ||
          x.pridano || x.ubrano || x.dnuPrace;
      });
      var nic = r.prazdny && !d.souhrn.commitu && !d.pr.length &&
        !praceGithub && !d.penize.obrat && !d.penize.naklady;
      ukaz(el, 'telo', !nic);
      ukaz(el, 'prazdno', nic);

      // Obsah reportu do BOKU se skládá dřív, než se sáhne na papír:
      // nad prázdným reportem se z něj vrací prázdno a bok musí zhasnout
      // s papírem, ne zůstat ležet s čísly z minulého období.
      var obsahReportu = coVReportu(r);
      slozeni(q(el, 'reportObsah'), obsahReportu);
      ukaz(el, 'reportObsah', !!obsahReportu);

      if (nic) {
        pis(el, 'text', textReportu(d));
        pis(el, 'prazdnoVeta', vetaPrazdna(r, kdoId));
        // Mapa musí zhasnout s papírem, ne zůstat ležet s odkazy na
        // oddíly, které nikde nejsou. Zbytek boků zůstává: další krok
        // po prázdném období je podívat se jinam, a to dělají voliče.
        ukaz(el, 'mapaBlok', false);
        return;
      }

      // Souhrn. Bez souboru zvenku se celý oddíl schová: nula by tvrdila,
      // že se nic nenacommitovalo, kdežto pravda je, že se to neví.
      // Jiskra pod čísly kreslí týž týdny okna, tedy stejnou řadu,
      // jakou mluví hlavní číslo Commits.
      ukaz(el, 'git', dv.length > 0);
      slozeni(q(el, 'souhrn'), htmlSouhrn(d));
      kresliPreklop(el, dv);
      kresliJiskru(el, t, kdoId);

      // Peníze za období (M22). Oddíl stojí a padá s tím, jestli je co
      // říct: bez faktury, bez obratu a bez nákladů se schová celý,
      // protože pět nul pod sebou tvrdí, že se nic nestalo, kdežto
      // pravda je, že se v tomhle období nic nefakturovalo.
      var radkyM = radkyPenez(d);
      ukaz(el, 'penizeBlok', radkyM.length > 0);
      if (radkyM.length) {
        slozeni(q(el, 'penizeSeznam'), htmlPenize(d));
        var vetaM = vetaPenez(d);
        ukaz(el, 'penizePod', !!vetaM);
        if (vetaM) pis(el, 'penizePod', vetaM);
      }

      // Sloučené PR. Hotová práce první, proto oddíl stojí hned za lidmi
      // a před Volume i GitHubem, kde se teprve mluví o PR otevřených.
      ukaz(el, 'prBlok', d.pr.length > 0);
      slozeni(q(el, 'prSeznam'), htmlPr(d));

      // Objem. Při bezStatistiky jsou nuly řádků nuly, které nic
      // neříkají, tak se místo čísel řekne, že se řádky teprve počítají.
      // Nikdy se nevypíšou jako čísla. Pruhy po lidech kreslí týž
      // objem, jen rozdělený na osoby.
      ukaz(el, 'objemBlok', dv.length > 0);
      kresliPruhy(el, d);
      if (d.objem.radkySePocitaji) {
        ukaz(el, 'objemSeznam', false);
        ukaz(el, 'objemPod', true);
        pis(el, 'objemPod', 'GitHub is still counting the lines from ' +
          vycet(d.objem.repaPocitane) + '; the commits hold, ' +
          'the next run usually fixes it.');
      } else {
        ukaz(el, 'objemSeznam', true);
        slozeni(q(el, 'objemSeznam'), htmlObjem(d));
        ukaz(el, 'objemPod', true);
        pis(el, 'objemPod', 'Lines from the default branch only.');
      }

      // Oddíl GitHubu stojí s daty zvenku; graf uvnitř si svou viditelnost
      // řídí sám podle počtu týdnů okna.
      ukaz(el, 'githubBlok', dv.length > 0);

      // Vysvětlení okna jedním mikropopiskem pod grafem: jak dlouhé
      // okno je, odkdy, a že řádky u lidí jsou JEN z výchozí větve.
      // Období souboru není období reportu (pravidlo 5 z hlavičky)
      // a stojí to napsané hned u stupnice, které se to týká.
      var oknoPod = [];
      if (t.dnu) {
        oknoPod.push('File window ' + D.dnu(t.dnu) +
          (t.od ? ' from ' + D.datumKratce(t.od) : ''));
      }
      if (dv.length && !d.objem.radkySePocitaji) {
        oknoPod.push('lines from the default branch only');
      }
      ukaz(el, 'oknoPod', oknoPod.length > 0);
      if (oknoPod.length) {
        // Tečka se dopisuje jen tomu, kdo ji nemá. Anglické krátké
        // datum ("Jul 12") tečku nenese, takže se dopíše vždycky;
        // podmínka zůstává, protože druhá věta o výchozí větvi tečku
        // mít může a dvojitá tečka je vada. Za českého tvaru "12. 7."
        // to bylo obráceně a mikropopisek končil "od 12. 7..".
        var veta = oknoPod.join(', ');
        pis(el, 'oknoPod', veta + (/\.$/.test(veta) ? '' : '.'));
      }

      // Týdny okna souboru na panelu: commity obrysem a v něm podíl JÁ.
      // Filtr se předává, protože sloupce v grafu musí patřit témuž
      // člověku, jehož číslo stojí nad nimi.
      kresliOkno(el, t, r, kdoId);

      // Po lidech. Tabulku skládá tabulka.js, řadí se na obrazovce,
      // počítá se v dvojice(), takže tabulka a text na papíru čtou
      // tatáž čísla. Prstenec vedle ukazuje podíly na commitech
      // a součtový řádek pod obojím zavírá mřížku.
      kresliLidi(el, dv);
      kresliPrstenec(el, dv);

      // Mapa dokumentu se skládá AŽ NAKONEC: čte viditelnost oddílů,
      // tedy stav, který nastavily řádky nad ní. Kdyby stála výš,
      // vypisovala by oddíly z minulého období.
      kresliMapu(el);

      pis(el, 'text', textReportu(d));
    }
  };
})();
