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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. Commity
      nerostou a neklesají, ty se přepnutím období vymění za jiné,
      takže by šipka nahoru nebo dolů tvrdila něco, co se nestalo. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  /** Den i s rokem. Report se dělá i za loňský měsíc a "August 7" bez
      roku by u něj tvrdilo něco jiného, než co se počítalo. Čárka před
      rokem je anglický tvar, měsíc a den skládá D.datum(). */
  function denRok(s) {
    if (!s) return '';
    return D.datum(s) + ', ' + D.zDne(s).getFullYear();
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
  // Tři sloupce: kdo, kolik commitů a kolik revizí za okno souboru.
  // Táž čísla stojí i v textu na papíru; tabulka je na displeji ke
  // srovnání lidí očima, text je k odeslání a do schránky jde jen on.
  // Dvě podoby jednoho čísla se tím nerozejdou: obojí čte totéž pole
  // z dvojice().
  //
  // KRESLÍ TO MODEL, NE TENHLE SOUBOR. Do 21. srpna tu leželo padesát
  // řádek vlastního řazení: dvoustavové přehazování v dataset atributech
  // obrazovky, vlastní localeCompare a vlastní psaní aria-sort do
  // hlaviček ve fragmentu. Odešlo celé do preview/tabulka.js, kde je to
  // jednou pro všechny obrazovky, a s tím přišlo i to, co tu nebylo:
  // třetí stav řazení (zpátky na výchozí pořadí), přilepená hlavička,
  // šipky vlevo a vpravo mezi hlavičkami, návrat zaostření po
  // překreslení a pád na dvouřádkovou položku pod 480 body šířky.
  //
  // Řazení zůstává stavem obrazovky, ne přístroje, tak se neukládá: je
  // to způsob, jakým se na tabulku zrovna koukám. Drží ho ovladač
  // tabulky, který přežije překreslení, takže se přepnutím období
  // neztratí. Výchozí je jméno vzestupně (volba razeni), protože nad
  // dvěma lidmi je pořadí podle čísla náhoda; dvojice() vrací pořadí
  // souboru, což je pro oči totéž co náhodné.
  // ============================================================

  // Model tabulky. Vrstva se skládá před moduly (build.py, seznam vrstev
  // u sestavení skriptu), takže tu při načtení je; null se hlídá kvůli
  // ořezanému sestavení, kde by chybějící vrstva shodila celou obrazovku
  // místo jednoho bloku.
  var T = window.Etalon.tabulka || null;

  /* Odkdy má tabulka filtrační pole. Číslo je změřené, ne odhadnuté:
     pole i s mezerou pod sebou měří 75 bodů (změřeno na 402 i na 1440,
     obojí stejně, protože nářadí stojí mimo okno tabulky), řádek
     v seznamu 53 bodů a v tabulce 45. Filtr, který sjede na jedno
     jméno, tedy ušetří (n-1) krát 53 a začne se vyplácet teprve u tří
     řádků: nad dvěma jmény by si vzal víc místa, než kolik kdy může
     vrátit, a to je nábytek. Strop souboru je 24 účtů (TYM_LIDI
     v app.js:2112), takže na horním konci má pole nad čím pracovat. */
  var FILTR_OD = 3;

  /** Sloupce tabulky. Definice se skládá při každém kreslení, protože
      počet řádků rozhoduje o filtru; model si z ní bere jen to, co se
      změnilo, a řazení ani stranu tím neztratí. */
  function sloupceLidi(dv) {
    return [
      { klic: 'jm', popisek: 'Person', vSeznamu: 'hlavni',
        filtr: dv.length >= FILTR_OD, filtrPopisek: 'Find a person' },
      // Číslo vpravo a v tabulkových číslicích, aby se daly srovnat řády.
      // V seznamu nad ním nestojí hlavička sloupce, tak si veze jméno
      // veličiny s sebou; množné číslo drží data.js, ne tenhle soubor.
      { klic: 'commitu', popisek: 'Commits', zarovnani: 'vpravo',
        hodnota: function (x) { return x.commitu || 0; },
        bunka: function (h, x, rezim) {
          return esc(rezim === 'seznam' ? D.kusy(h, 'commit') : D.cislo(h));
        } },
      { klic: 'revizi', popisek: 'Reviews', zarovnani: 'vpravo',
        hodnota: function (x) { return x.revizi || 0; },
        bunka: function (h, x, rezim) {
          return esc(rezim === 'seznam' ? D.kusy(h, 'review') : D.cislo(h));
        } }
    ];
  }

  function kresliLidi(el, dv) {
    ukaz(el, 'lideBlok', dv.length > 0);
    var host = q(el, 'tabulka');
    if (!host || !T) return;
    if (!dv.length) {
      // Bez souboru zvenku se blok schová a tabulka s ním odchází celá.
      // Schovaná tabulka s čísly za jiné okno je pořád tabulka s čísly
      // za jiné okno a tenhle soubor si na cizí práci dává pozor.
      // Prázdný zápis je zároveň jediné místo, ze kterého build.py
      // pozná, že je slot psaný, a vypíchne z ostré appky statický
      // výpis; ten ve fragmentu stojí kvůli galerii, která moduly
      // nespouští.
      host.innerHTML = '';
      return;
    }
    T.sestav(host, {
      popis: 'By people',
      sloupce: sloupceLidi(dv),
      data: dv,
      // Identita řádku je účet, ne pořadí: podle ní model pozná, že se
      // týž člověk po přeřazení jen přesunul (a řádek přejede), a že se
      // mu změnilo číslo (a buňka se prosvětlí).
      klic: function (x) { return x.jm; },
      razeni: 'jm',
      // Kolik je řádků, je vidět z řádků: dva lidi se nepočítají a nad
      // dvaceti čtyřech je strop souboru, ne zjištění.
      pocet: false,
      prazdnoFiltr: 'Nobody matches'
    });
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
        issuesZavrenych: u.issuesZavrenych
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
          issuesZavrenych: u.issuesZavrenych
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
    // bodů a ne celá plocha: datum "12. 7." potřebuje kolem 45 bodů,
    // takže se jich na řadu vejde pět, ať je týdnů pět nebo dvacet šest
    // (tym/README.md:49). Počítá to 05-graf.js.
    var krok = G.krokPopisku(tydny.length, 45);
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
      (sJa ? ', the filled part of the outline is the commits of the person at the device' : '') +
      ', full ink on labels of weeks the report period crosses';
    if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);

    ukaz(el, 'oknoVeta', !protnuto);
    if (!protnuto) {
      pis(el, 'oknoVeta', 'The report period does not meet the file window ' +
        'on a single day, so no week carries full ink.');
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

  // Oddíl HODINY, tedy součet za období a rozpad po zakázkách, je
  // pryč. Report je to, co se posílá klientovi nebo do týmu, a hodiny
  // se nezapisují ani neúčtují, takže by v něm stál nadpis nad nulami.
  // report() minuty ani nepočítá, rozpad odešel s datovou vrstvou.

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
    var radky = ['', 'MERGED PULL REQUESTS'];
    vObdobi.forEach(function (x) {
      var radek = '  ' + D.datumKratce(x.kdy) + ' ' + x.nadpis;
      if (x.repo) radek += ', ' + x.repo;
      if (x.kdo) radek += ', ' + jmenoUctu(x.kdo);
      // Nula revizí u sloučeného PR je zpráva, ne prázdno: sloučil si
      // ho sám a nikdo cizí ho nečetl.
      radek += ', ' + (x.revizi ? 'reviews: ' + x.revizi : 'merged it alone');
      if (x.pridano || x.ubrano) {
        radek += ', ' + D.cislo(x.pridano) + ' added and ' +
          D.cislo(x.ubrano) + ' removed from the PR including the branch';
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
      casti = ['Volume: GitHub is still counting the lines from ' + vycet(pocita) +
        ', the commits hold; the next run usually fixes it'];
    } else {
      var pridano = 0, ubrano = 0;
      dv.forEach(function (x) { pridano += x.pridano; ubrano += x.ubrano; });
      casti = ['Volume, lines from the default branch only: ' + D.cislo(pridano) +
        ' added, ' + D.cislo(ubrano) + ' removed'];
    }
    // Dny práce jen u lidí, kteří nějaké mají. Nula je stav (neví se,
    // nebo se nedělo), ne výsledek, tak se jako číslo nepíše.
    var dny = dv.filter(function (x) { return x.dnuPrace; });
    if (dny.length) {
      casti.push('work days: ' + dny.map(function (x) {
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
      ? 'COMMITS OVER ' + D.dnu(t.dnu).toUpperCase()
      : 'COMMITS ON GITHUB'];

    dv.forEach(function (x) {
      var c = x.commitu ? D.kusy(x.commitu, 'commit') : 'no commit';
      // Revize a zavřené issues, tedy práce, která v commitech vidět
      // není: kdo čte cizí kód, má klidně nulu commitů. Nulové položky
      // se nepíšou.
      if (x.revizi) {
        c += ', ' + D.kusy(x.revizi, 'review');
      }
      if (x.issuesZavrenych) {
        c += ', ' + D.kusy(x.issuesZavrenych, 'issue closed', 'issues closed');
      }
      radky.push('  ' + x.jm + ', ' + c);
    });

    radky = radky.concat(pododdilObjem(dv, t));

    // Repozitáře, na které se nedosáhlo, jmenuje věta: jejich čísla
    // v souhrnu nejsou a nedosažitelný repozitář nesmí vypadat jako
    // repozitář, kde se nic neděje.
    var chybi = nedosazene(t);
    if (chybi.length) {
      radky.push('  ' + vycet(chybi) + ' could not be reached, ' +
        (chybi.length === 1 ? 'its' : 'their') + ' numbers are not in the summary.');
    }

    // Pull requesty jsou stav, ne období: kolik jich právě teď leží
    // otevřených. Proto jen počet a na jednom řádku, ne seznam nadpisů.
    // Cizí text z GitHubu se do reportu, který jde klientovi, nepřepisuje.
    var otevrene = dv.filter(function (x) { return x.pr; });
    if (otevrene.length) {
      radky.push('  Open pull requests: ' + otevrene.map(function (x) {
        return x.jm + ' ' + x.pr;
      }).join(', ') + '.');
    }
    // Okno souboru stojí i v textu: v mailu už kolem čísel nebude
    // obrazovka, která by ho nesla, pravidlo 5 z hlavičky.
    if (t.kdy) {
      var snimek = '  GitHub snapshot from ' + denRok(t.kdy);
      if (t.od && t.dnu) snimek += ', window from ' + D.datumKratce(t.od) + ', ' + D.dnu(t.dnu);
      radky.push(snimek + '.');
    }
    return radky;
  }

  function oddilFaze(r) {
    if (!r.faze.length) return [];
    var radky = ['', 'PHASE MOVES'];
    r.faze.forEach(function (f) {
      // První řádek historie není posun, je to založení zakázky, a v
      // reportu je to jiná zpráva než že se něco pohnulo.
      radky.push('  ' + D.datumKratce(f.kdy) + ' ' + popisKusu(f) + ', ' +
        (f.zalozeno ? 'created' : f.faze));
    });
    return radky;
  }

  function oddilSliby(r) {
    if (!r.sliby.length) return [];
    var radky = ['', 'PROMISES KEPT'];
    r.sliby.forEach(function (s) {
      var radek = '  ' + D.datumKratce(s.kdy) + ' ' + (s.text || 'Promise');
      if (s.komu) radek += ', ' + s.komu;
      // Starý slib den splnění nenese, tak je ten den jen termín.
      // Vydávat termín za den splnění by byla lež o vlastní práci.
      if (s.odhad) radek += ', date taken from the deadline';
      radky.push(radek);
    });
    return radky;
  }

  function oddilFaktury(r) {
    if (!r.faktury.length) return [];
    var radky = ['', 'INVOICES ISSUED'];
    r.faktury.forEach(function (f) {
      var radek = '  ' + D.datumKratce(f.vystaveno) + ' ' +
        (f.cislo || 'no number') + ', ' + D.cislo(f.castka) + ' Kč';
      if (f.druh) radek += ', ' + f.druh;
      if (f.nazev) radek += ', ' + f.nazev + (f.klient ? ' (' + f.klient + ')' : '');
      radky.push(radek);
    });
    radky.push('  Total ' + D.cislo(r.fakturovano) + ' Kč.');
    return radky;
  }

  function textReportu(ob, r, dv, t) {
    var radky = [
      'Report, ' + nazevObdobi(ob).toLowerCase(),
      rozsahDnu(r.od, r.do) + ', ' + (r.jmeno || 'everyone')
    ];
    // Hotová práce první: sloučené PR jsou za období reportu a stojí
    // před oddílem GitHubu, ve kterém se zmiňují otevřené PR.
    radky = radky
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
        // Řazení tabulky po lidech tudy nechodí: obsluhuje si ho model
        // sám na svém hostiteli, i s klávesnicí a s návratem zaostření.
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
      var dv = dvojice(kdoId, t);

      var commitu = dv.reduce(function (a, x) { return a + x.commitu; }, 0);

      pis(el, 'nazev', nazevObdobi(ob));

      // Prázdno je stav, ne chyba. Commity ho ale ruší: když v přístroji
      // za období nic není a na GitHubu přitom něco je, tak se něco
      // stalo. Zamlčet to větou "nic se nestalo" by bylo to nejhorší.
      var nic = r.prazdny && !commitu;
      ukaz(el, 'telo', !nic);
      ukaz(el, 'prazdno', nic);

      // Obsah reportu do BOKU se skládá dřív, než se sáhne na papír:
      // nad prázdným reportem se z něj vrací prázdno a bok musí zhasnout
      // s papírem, ne zůstat ležet s čísly z minulého období.
      slozeni(q(el, 'reportObsah'), coVReportu(r));

      if (nic) {
        pis(el, 'prazdnoVeta', vetaPrazdna(r, kdoId));
        return;
      }

      // Bez souboru zvenku se sloupec s commity nekreslí. Nula by tvrdila,
      // že se nic nenacommitovalo, kdežto pravda je, že se to neví.
      ukaz(el, 'git', dv.length > 0);
      pisTise(el, 'commity', D.cislo(commitu));
      // Mikropopisek vedlejší dvojice nese počet a objem. Že jsou řádky
      // JEN z výchozí větve, říká mikropopisek pod grafem, který nese
      // i okno; při bezStatistiky jsou nuly řádků nuly, které nic
      // neříkají, tak se místo čísel řekne, že se řádky teprve
      // počítají. Nikdy se nevypíšou jako čísla.
      var sub = [D.kusy(commitu, 'commit')];
      var pocita = dv.length > 0 && pocitane(t).length > 0;
      if (dv.length) {
        if (pocita) {
          sub.push('lines are still being counted');
        } else {
          var pridano = 0, ubrano = 0;
          dv.forEach(function (x) { pridano += x.pridano; ubrano += x.ubrano; });
          // Anglické číslo dělí tisíce čárkou, ne mezerou, takže se
          // uprostřed tisíců zlomit nemá kde. Tvrdá mezera, která tu
          // stála pro český tvar "1 200", je od formátové vrstvy v
          // data.js zbytečná.
          sub.push(D.cislo(pridano) + ' added, ' + D.cislo(ubrano) + ' removed');
        }
      }
      pis(el, 'commityPod', sub.join(', '));

      // Vysvětlení okna jedním mikropopiskem pod grafem: jak dlouhé
      // okno je, odkdy, a že řádky u lidí jsou JEN z výchozí větve.
      // Období souboru není období reportu (pravidlo 5 z hlavičky)
      // a stojí to napsané hned u stupnice, které se to týká.
      var oknoPod = [];
      if (t.dnu) {
        oknoPod.push('File window ' + D.dnu(t.dnu) +
          (t.od ? ' from ' + D.datumKratce(t.od) : ''));
      }
      if (dv.length && !pocita) oknoPod.push('lines from the default branch only');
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

      // Po lidech. Řadí se na obrazovce, počítá se v dvojice(), takže
      // tabulka a text na papíru čtou tatáž čísla.
      kresliLidi(el, dv);

      pis(el, 'text', textReportu(ob, r, dv, t));
    }
  };
})();
