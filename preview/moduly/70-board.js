/* ============================================================
   Etalon, rozdělovník. Obrazovka Board, oddíl 1 v docs/15.

   Kdo co dělá. Sloupec je člověk a od 20. srpna je ten sloupec KARTA
   (q-karta z preview/knihovna.css), ne dráha matice. Důvod je změřený,
   ne vkusový: v matici se na telefonu kreslil jeden sloupec a na stole
   všechny, takže brána preview/shoda.js hlásila 16 tlačítek proti 30,
   10 štítků proti 15 a 24 buněk mřížky proti 42. Byly to dvě kompozice
   jedné obrazovky a doktrína je zakazuje (docs/03-design.md).

   Karta nese q-osoba (podobizna, jméno, počet prací), q-pruh
   s vytížením a q-seznam řádků, ve kterých stav nese q-chip. Barva je
   jen tam, kde něco znamená: hoří je pozor, dělá se akcent, čeká a
   nepřiřazeno zůstávají bez barvy. Slovo ve štítku stojí vždycky, jas
   ani barva sama informaci nést nesmí.

   Nová data pro to nevznikají: skládá se to z rozdělané zakázky
   a nesplněného slibu, tedy z toho, co majitele má už podle
   docs/14-tym.md. Počítá to Etalon.data.rozdelovnik(), tenhle soubor
   kreslí a obsluhuje dvě gesta.

   TO NEJDŮLEŽITĚJŠÍ, CO O TÉHLE OBRAZOVCE MUSÍ BÝT VIDĚT: karty se plní
   z dat, která leží v tomhle přístroji, ne v týmu. Max u sebe uvidí
   svoje zakázky, ne Davidovy, protože appka nemá server a mít ho nemá.
   Ta věta stojí v prázdném stavu obrazovky, kde ji čte ten, kdo desku
   vidí poprvé. Jediná část, která opravdu společná je, je činnost
   z GitHubu, a ta se kreslí zvlášť a pod vlastním popiskem.

   DVĚ GESTA, ŽÁDNÝ FORMULÁŘ:

     ťuknutí do řádku    výběr, kdo to dělá, i s volbou nikomu
                         a jako poslední položkou posunem dál
     podržení řádku      tah: práce jde do jiného sloupce (vlna 15)

   Přiřazení ťuknutím do prázdného průsečíku zaniklo s maticí: prázdný
   průsečík už neexistuje, protože sloupec není dráha, ale karta. Cesta
   ke komukoli i k nikomu vede dál, jen se otevře výběrem.

   POSUN DÁL je u každého druhu něco jiného, protože stav je odvozený,
   ne uložený. Zakázka se posune o fázi (posunFazi), slib se odškrtne
   (splnSlib) a tím z rozdělovníku odejde. U zakázky s termínem na dnešek
   zůstane stav hoří i po posunu, protože termín přebíjí fázi, viz
   stavZakazky() v data.js. Není to vada, jen se posunulo to, co se
   posunout dá, a řekne se to nahlas.

   Klávesnicí se posouvá v detailu zakázky, ne odsud: dlouhý stisk
   klávesnice nemá. Do detailu vede jméno karty? Ne: vede tam výběr,
   protože řádek je jedna úchytka a dvě role na jednom cíli se pod
   prstem pletou.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Obsah se proto skládá do řetězce a zapisuje se, jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich musí stav naskočit, ne
  // zmizet. Náhrady proto končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    zamitni: function () {},
    lamely: function () {},
    zmena: function (el, t) { if (el) el.textContent = t; },
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat a přepisování DOM naslepo by shodilo stisk pod prstem. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku: třída
      příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Do značek nesmí nic syrového. Jména lidí i názvy zakázek se píšou
      rukou a majitel se navíc může jmenovat po značce, kterou by
      prohlížeč vzal vážně. */
  var esc = window.Etalon.esc;

  /** První písmeno velké. Stavy chodí z dat malým písmem (nazvyStavu
      v data.js), protože se píšou doprostřed věty ve štítku; na začátku
      řádku v boku patří velké. Druhá tabulka jmen by byla druhá pravda
      o téže věci. */
  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Prázdný stav se kresbou sloupců z písma. Značka modulu odešla
      s ASCII rodinou z etalonu (docs/23-vlna4-promakanost.md,
      rozhodnutí 3): prázdný rozdělovník ukazuje tři prázdné sloupce,
      tuš 3, bez akcentu. Parametr kam ve volání zůstává, protože říká,
      o kterou obrazovku jde. */
  var KRESBA_DESKY = '|  |  |\n|  |  |\n|__|__|';

  function prazdno(nadpis, veta, kam) {
    return '<div class="prazdno">' +
      '<pre class="ascii" aria-hidden="true">' + KRESBA_DESKY + '</pre>' +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  // ============================================================
  // KARTY
  //
  // Karta je člověk a k lidem patří ještě jedna na práci bez majitele.
  // Kreslí se vždycky, i prázdná: prázdno je platný stav, ne chyba, a bez
  // té karty by se práce nedala odebrat zpátky nikomu.
  //
  // STROP SLOUPCŮ TU UŽ ŽÁDNÝ NENÍ. V matici byl (pět sloupců, jinak se
  // popisky dotknou), protože sloupce se dělily o šířku plochy. Karty
  // stojí pod sebou, takže se o šířku nedělí a šestý člověk nic
  // nerozbije, jen přibude karta.
  // ============================================================

  function sloupce(r) {
    return r.lide.concat([r.nepriradeno]);
  }

  function dlouheJmeno(s) { return s.id ? s.jm : 'Unassigned'; }

  /** Iniciála do podobizny. Bere se první znak jména, ne dva: česká
      jména v nastavení jsou křestní, tedy jedno slovo, a druhý znak by
      byla náhoda. Karta bez majitele nese tečku, protože nikdo iniciálu
      nemá a otazník by se četl jako chyba. */
  function iniciala(s) {
    if (!s.id) return '&middot;';
    var jm = String(s.jm || '').trim();
    return jm ? esc(jm.charAt(0).toUpperCase()) : '&middot;';
  }

  /** Řádky karty ve stejném pořadí, v jakém je seřadil rozdelovnik():
      hoří, dělá se, čeká. Přihrádka je má rozdělené do tří polí, takže
      se jen spojí a nic se neřadí podruhé. */
  function radkyKarty(s) {
    return s.hori.concat(s.dela, s.ceka);
  }

  /** Barva štítku stavu. Barva se objeví jen tam, kde něco znamená:
      hoří je pozor, dělá se akcent, čeká nemá barvu žádnou a práce bez
      majitele taky ne. Slovo ve štítku stojí vždycky, viz hlavička. */
  function barvaStavu(stav, ma) {
    if (!ma) return '';
    if (stav === 'hori') return ' pozor';
    if (stav === 'dela') return ' akcent';
    return '';
  }

  function polozka(radek, s, nazvy) {
    var ma = !!s.id;
    var stav = nazvy[radek.stav] || '';
    var popis = radek.nazev + ', ' + dlouheJmeno(s) + ', ' + stav;
    var jm = (radek.cislo ? radek.cislo + ' ' : '') + radek.nazev;
    return '<button class="q-polozka klik" type="button"' +
      ' data-akce="cil" data-druh="' + esc(radek.druh === 'slib' ? 'sliby' : 'zakazky') + '"' +
      ' data-id="' + esc(radek.id) + '" data-kdo="' + esc(s.id) + '"' +
      (ma ? ' data-ma="ano"' : '') +
      ' aria-label="' + esc(popis) + '">' +
      '<span class="telo">' +
      '<span>' + esc(jm) + '</span>' +
      (radek.popis ? '<span class="druhy">' + esc(radek.popis) + '</span>' : '') +
      '</span>' +
      '<span class="akce"><span class="q-chip mala' + barvaStavu(radek.stav, ma) +
      ' prijel">' + esc(stav) + '</span></span>' +
      '</button>';
  }

  /** Vytížení, tedy podíl té karty na vší rozdělané práci. Je to podíl,
      ne odhad času: appka hodiny nezapisuje a tvářit se, že ví, jak je
      kdo zavalený, by byla lež o cizí práci. Nad prázdnou deskou se
      nepočítá vůbec, karty tam žádné nejsou. */
  function vytizeni(s, celkem) {
    return celkem ? Math.round(s.kolik / celkem * 100) : 0;
  }

  /** Klíč vizitky. Musí být platný v selektoru a jedinečný přes celou
      stránku (soucastky.js hledá vzor přes document.querySelector), a id
      člověka je z nastavení, tedy cizí text: projde proto přes číslo
      pořadí, ne přes id samotné. Nepřiřazeno má vlastní klíč, protože
      vizitku má taky. */
  function klicVizitky(i) { return 'board-vizitka-' + i; }

  /** VIZITKA POD JMÉNEM (q-vizitka, etalon.css:7158, značka data-karta,
      chování soucastky.js nad Radix HoverCard 1.1.23).

      PROČ. Karta v ČELE nese jméno, počet prací a vytížení; rozpad té
      práce po stavech ale stojí o dráhu vedle v BOKU a je tam za celý
      tým naráz, takže na otázku "co má David rozdělané" se odpovídalo
      procházením jeho sloupce očima. Vizitka ji zodpoví bez otevírání
      čehokoli a bez místa navíc v seznamu.

      NIC NOVÉHO SE V NÍ NEPOČÍTÁ. Tři čísla jsou délky týchž tří polí,
      podle kterých rozdelovnik() řádky rozdělil (hoří, dělá se, čeká),
      a commity jsou řádek z tym.json, tedy táž hodnota, jakou o dráhu
      vedle vypisuje spolecne(). Účet bez commitů řádek nedostane:
      nula z chybějícího souboru a nula z klidného týdne jsou dvě různé
      věci a vizitka o tom nic neví.

      VZORY LEŽÍ MIMO KARTY. soucastky.js si obsah klonuje nad stránku;
      kdyby vzor stál uvnitř sloupce, tahalo by se s ním i vytížení
      sloupce a klon by se v Surface kreslil na plátu v plátu. */
  function vizitka(s, r, i) {
    var t = tymZvenku();
    var ucet = null;
    if (t && s.id) {
      t.lide.forEach(function (c) {
        var clo = D.clovekPodleGh(c.gh);
        if (clo && clo.id === s.id) ucet = c;
      });
    }
    var radky = [
      ['Urgent', s.hori.length],
      ['In progress', s.dela.length],
      ['Waiting', s.ceka.length]
    ].filter(function (x) { return x[1] > 0; });
    return '<div class="q-vizitka" id="' + klicVizitky(i) + '" hidden>' +
      '<span class="q-osoba">' +
      '<span class="q-avatar mala">' + iniciala(s) + '</span>' +
      '<span class="telo"><span class="jmeno">' + esc(dlouheJmeno(s)) + '</span>' +
      '<span class="popis">' + vytizeni(s, r.kolik) + ' % of the work on the board</span>' +
      '</span></span>' +
      // Řádky jdou do .list.tight uvnitř .telo, ne přímo do něj: .telo
      // je v rodině odstavec (knihovna.css:2750) a dvojice popisek plus
      // číslo je seznam, ne věta.
      '<div class="telo"><div class="list tight">' +
      (radky.length
        ? radky.map(function (x) {
            return '<div class="row"><span class="k">' + x[0] + '</span>' +
              '<span class="v tab">' + D.cislo(x[1]) + '</span></div>';
          }).join('')
        : '<div class="row"><span class="k muted">Nothing on this card</span>' +
          '<span class="v"></span></div>') +
      '</div></div>' +
      '<div class="pata">' +
      (ucet ? esc(D.kusy(ucet.commitu || 0, 'commit')) + ' in the shared file'
            : 'No GitHub account matched') +
      '</div></div>';
  }

  function karta(s, r, i) {
    var radky = radkyKarty(s);
    var podil = vytizeni(s, r.kolik);
    return '<div class="q-karta">' +
      '<div class="q-karta-hlava">' +
      '<span class="q-osoba">' +
      '<span class="q-avatar mala prijel">' + iniciala(s) + '</span>' +
      '<span class="telo">' +
      // Jméno je spoušť vizitky, tedy tlačítko: otevírá se najetím po
      // 200 ms, zaostřením i Escapem, a to všechno umí jedině prvek,
      // na který se dá zaostřit. Cesta ke kartě práce tím nezmizela,
      // ta vede řádkem pod hlavou, ne jménem nad ním.
      '<span class="jmeno"><button class="q-vizitka-spoust" type="button"' +
      ' data-karta="#' + klicVizitky(i) + '">' + esc(dlouheJmeno(s)) + '</button></span>' +
      '<span class="popis">' + D.kusy(s.kolik, 'work item') + '</span>' +
      '</span></span>' +
      '<span class="vytizeni">' + podil + ' %</span></div>' +
      // PRUH ODEŠEL, VYTÍŽENÍ NESE PRSTENEC NAD KARTAMI (K2.prstence,
      // bklit ring-chart.tsx). Čtyři pruhy pod sebou se čtou jako čtyři
      // odpovědi a poměr mezi nimi si musí čtenář spočítat sám; čtyři
      // soustředné oblouky jsou jedna odpověď, protože se poměry vidí
      // naráz. Procento u jména zůstává, číslo je pořád na kartě.
      // data-sloupec je cíl tažení: P.tahni hledá [data-sloupec] pod
      // prstem a hodnota je id člověka, tedy přesně to, co pak jde do
      // D.prirad. Prázdný řetězec je nepřiřazeno, a je to platná hodnota.
      '<div class="q-seznam" data-sloupec="' + esc(s.id) + '">' +
      (radky.length
        ? radky.map(function (x) { return polozka(x, s, r.nazvyStavu); }).join('')
        : '<div class="q-polozka"><span class="telo">' +
          '<span class="druhy">Nothing yet</span></span></div>') +
      '</div></div>';
  }

  function karty(r, sl) {
    if (!r.kolik) {
      // Prázdno je hlavní stav, protože appka se otevírá prázdná.
      // Musí říct, odkud se práce bere, a nabídnout první krok: ručně
      // se do rozdělovníku nepíše, tak by rada "přidej řádek" lhala.
      // Sem patří i věta o tom, čí data to jsou: čte ji ten, kdo desku
      // vidí poprvé, a plné desce nebere vzduch.
      // PROC JE TO CISTY STAV, NE "JESTE NEZACALO". Deska neni
      // seznam, do ktereho se pise, ale odvozenina: D.rozdelovnik()
      // (data.js:5508) sklada radky ze zivych zakazek (zive(), :5545)
      // a nesplnenych slibu (db.sliby bez splneno, :5564). Nula tedy
      // neznamena "jeste nezacalo", ale "neni co delit". Stejne to ma
      // cisty stav Pending "You owe nobody" (40-obchod.js:2907), jehoz
      // veta je dokonce "Log a promise the moment you make it": je to
      // spis dobra zprava nez nedostatek, a New promise stoji v hlavicce
      // obrazovky (20-sliby.html:2), mimo prazdno.
      //
      // PROC TLACITKO ZUSTAVA VNE. prazdno(...) tady nema parametr akce
      // (70-board.js:132) a neni to zapomenuti: karta na zakazku jen
      // ukazuje (data-go na zakazku, data.js:5559), zakazka vznika v
      // Jobs. Kdyby slo o krok stavu, patril by dovnitr a musel by byt
      // tichy jako u "No jobs yet" (04-zakazky.html:462). Uvnitr by tu
      // lhal: veta stavu rika, ze se do rozdelovniku nepise.
      // (Prazdno bez akce je v prazdno.cjs CISTE, ne ZACATEK.)
      return prazdno('Nothing to divide',
        'The roster fills itself from live jobs and unkept promises, ' +
        'from what lies in the shared database. Cards show up once there is work.',
        'board') +
        '<div class="center mt3">' +
        '<button class="q-btn plny akcent" type="button" data-go="nova">New job</button></div>';
    }
    return '<div class="prstence-zateze" data-p="zatez"></div>' +
      '<div class="sloupce">' +
      sl.map(function (s, i) { return karta(s, r, i); }).join('') +
      '</div>' +
      // Vzory vizitek stojí za sloupci, ne v nich: klon si soucastky.js
      // vytáhne nad stránku a uvnitř karty by se s ním tahal i povrch
      // sloupce. Skryté, takže na desce nestojí ani bod.
      sl.map(function (s, i) { return vizitka(s, r, i); }).join('');
  }

  /** Rozpad hlavního čísla po stavech, do BOKU. Karty jsou seřazené po
      lidech, takže z nich nejde přečíst to druhé dělení, tedy kolik z té
      práce hoří a kolik čeká. Je to čtení K hlavnímu číslu, ne jeho
      opis: nahoře stojí součet, tady tři sčítance.

      Nad prázdnou deskou se nekreslí. Tři nuly pod sebou nejsou rozpad,
      je to prázdno napsané potřetí. */
  function poStavech(r, sl) {
    if (!r.kolik) return '';
    var poc = { hori: 0, dela: 0, ceka: 0 };
    sl.forEach(function (s) {
      poc.hori += s.hori.length;
      poc.dela += s.dela.length;
      poc.ceka += s.ceka.length;
    });
    return '<span class="lbl">By state</span>' +
      '<div class="list tight mt1">' +
      ['hori', 'dela', 'ceka'].map(function (k) {
        return '<div class="row"><span class="k">' +
          esc(velke(r.nazvyStavu[k] || k)) + '</span>' +
          '<span class="v tab">' + poc[k] + '</span></div>';
      }).join('') +
      '</div>';
  }

  // ============================================================
  // SPOLEČNÁ ČÁST, TEDY ČINNOST Z GITHUBU
  //
  // Tohle je jediné místo na obrazovce, které je pro celý tým stejné,
  // a proto stojí pod vlastním popiskem a pod vlastní linkou. Data jdou
  // z window.Etalon.zvenku.tym(), tedy ze statického souboru, který
  // venku skládá práce v Actions. Chybějící soubor není chyba, jen se
  // ta část nekreslí, a to je dnes běžný stav.
  //
  // Nic se odsud nikam neposílá a nic se neukládá. Text zvenku je cizí
  // text: app.js ho už umyl a ostrouhal, tady projde ještě přes esc(),
  // protože se skládá do značek.
  //
  // JEDNO PRAVIDLO NA CELÝ tym.json, TOTÉŽ, KTERÉ MÁ REPORT:
  //
  //   Řádek je účet z GitHubu, ne člověk. Účet se pojmenuje jménem
  //   člověka, když se najde přes nepovinné pole gh v nastaveni.lide,
  //   a jinak se ukáže pod svým holým přihlašovacím jménem. Nikdo
  //   z toho souboru nevypadne jen proto, že se ho nepodařilo spárovat.
  //
  // Platí to proto, že je to táž zásada jako u jmenoCloveka() v data.js:
  // neznámé id se ukáže tak, jak stojí v datech, protože mrtvý odkaz
  // musí být vidět. Zamlčený účet by znamenal ztracenou práci, která se
  // opravdu stala, a hlavně by z jednoho souboru vycházely dva různé
  // týmy, tady jeden a v Reportu druhý.
  // ============================================================

  function tymZvenku() {
    var z = window.Etalon && window.Etalon.zvenku;
    if (!z || typeof z.tym !== 'function') return null;
    var t = z.tym();
    return (t && t.lide && t.lide.length) ? t : null;
  }

  /* CHYBĚJÍCÍ tym.json BYLO DO 21. SRPNA POCTIVÉ PRÁZDNO JEN NAOKO:
     spolecne() vracelo prázdný řetězec, takže celý sloupec zmizel
     z mřížky rozvržení a na 1920 po něm zbyl holý smalt (docs/20-
     upgrade.md, D1 Brány, měřeno stul.js). Appka jinde nulu neschovává,
     ukazuje ji (viz hlavičku modulu i GitHub s vyzvaPripoj), tak ji
     ukazuje i tady: sloupec zůstává, nese jen větu místo řádků. */
  function spolecne() {
    var t = tymZvenku();
    // Prázdný stav dostává v kůži Surface PLÁT (.sk-plat, jen pod
    // body.plochy). NAMĚŘENO sondou drahy obrazovky (402 na 874
    // i 1440 na 900, Den i Noc): bok [data-p="spolecne"] měl v tomhle
    // stavu 370 na 136 bodů, pozadí rgba(0, 0, 0, 0), stín none a poměr
    // hrany 1,000, kdežto tentýž bok s daty plochu má, protože v něm
    // stojí .list. Prázdno se tím propadalo do země přesně tam, kde
    // plné rozvržení desku ukazuje (vkus H4: prázdný stav vypadá jako
    // součást rozvržení). Odsazení drží .s-board ve značkách obrazovky.
    if (!t) return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Shared, from GitHub</span>' +
      '<p class="pod mt1 sk-plat">Not collected by the app. The workflow ' +
      'that builds it runs outside the app.</p>';
    var radky = t.lide.map(function (c) {
      var clo = D.clovekPodleGh(c.gh);
      var jm = clo ? clo.jm : c.gh;
      var pocet = c.commitu || 0;
      return '<div class="row"><span class="k">' + esc(jm) +
        (c.vetev ? ', ' + esc(c.vetev) : '') + '</span>' +
        '<span class="v tab">' + D.kusy(pocet, 'commit') + '</span></div>';
    }).join('');
    var kdy = t.kdy ? ', collected ' + D.datum(t.kdy) : '';
    // Linka tady není přetažená přes celou plochu jako nad kartami:
    // na desce leží tenhle oddíl v úzkém sloupci a přetažení by ho
    // useklo o kus dřív, než končí poslední karta.
    //
    // Pruh je zároveň vstup na celou obrazovku GitHub: tady je jen
    // jméno, větev a počet, celý přístroj (týdny, repozitáře, fronty)
    // je jedno ťuknutí odsud, viz 72-github.js.
    return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Shared, from GitHub' + esc(kdy) + '</span>' +
      '<div class="list tight mt2" data-go="github">' + radky + '</div>' +
      '<span class="lbl mt2">Same for the whole team, unlike the cards</span>';
  }

  // ============================================================
  // ÚKONY
  // ============================================================

  /** Řádek je úchytka práce. Ťuknutím se otevře výběr, protože jedině
      z něj vede cesta ke komukoli, i k nikomu. */
  function zeptejSeKdo(b) {
    var a = A();
    if (!a) return;
    var druh = b.dataset.druh;
    var id = b.dataset.id;
    var ted = b.dataset.kdo || '';
    var volby = D.lide().map(function (c) {
      return {
        nadpis: c.jm,
        pod: c.id === ted ? 'doing it now' : (c.id === D.ja() ? 'that is me' : ''),
        kdo: c.id
      };
    });
    volby.push({ nadpis: 'Nobody', pod: 'the work stays unassigned', kdo: '' });
    // POSUN DÁL JAKO POSLEDNÍ VOLBA. Do 2. září ho spouštělo podržení
    // řádku, jenže podržení od téhle vlny začíná TAH mezi sloupci
    // (zacniTah), a posun dál by tím z desky zmizel úplně. Cesta k němu
    // zůstává, jen se z gesta stala položka: zakázka o fázi, slib do
    // splněných. Stojí poslední a pod čarou významu, protože to není
    // odpověď na otázku "kdo to dělá", kterou má výběr v nadpisu.
    volby.push({
      nadpis: 'Move it on',
      pod: druh === 'sliby' ? 'tick the promise off' : 'one phase further',
      posun: true
    });
    a.vyber('Who is doing it', volby, function (v) {
      if (v.posun) { posunDal(b); return; }
      if (v.kdo === ted) return;
      D.prirad(druh, id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Now with ' + D.jmenoCloveka(v.kdo) : 'No owner');
    });
  }

  /** Posun dál. Zakázka o fázi, slib do splněných. Obojí se dá vzít
      zpátky, zakázka v detailu a slib odškrtnutím v Slibech, takže je
      to posun, ne nevratný úkon. */
  function posunDal(b) {
    if (b.dataset.druh === 'sliby') {
      D.splnSlib(b.dataset.id);
      Z.cvak('cedule');
      rekni('Done');
      return;
    }
    var faze = D.posunFazi(b.dataset.id, 1);
    if (!faze) { P.zamitni(b); Z.cvak('chyba'); rekni('That is as far as it goes'); return; }
    Z.cvak('mechanika');
    rekni('Moved to ' + faze);
  }

  // ============================================================
  // DLOUHÝ STISK
  //
  // Obsluhuje se delegací, protože karty se překreslují při každé
  // změně dat a vázat gesto na každý řádek zvlášť by znamenalo vázat
  // ho pokaždé znovu. Třídy jsou ze slovníku v pohyb.css, tedy drzi
  // a cvaklo, ne vlastní animace.
  //
  // Práh je stejných 420 ms jako u medailonu a u nabídky, aby mělo
  // držení v celé appce jednu délku. Tah držení ruší: prst, který se
  // rozjel, chce rolovat, a to není dlouhý stisk.
  // ============================================================

  var DRZENI = 420;
  var POSUN_ZRUSI = 10;

  /* PŘESKLÁDÁNÍ TAŽENÍM (motion.dev/docs/react-reorder, Motion 12.23;
     P.tahni v pohyb.js).

     Do 2. září se karta po naplněném držení posunula O FÁZI DÁL, tedy
     úkonem, který s rozdělovníkem nesouvisí: rozdělovník je o tom, KDO
     co dělá, a posun fáze je o tom, JAK DALEKO to je. Posun fáze zůstal
     tam, kde patří, tedy na detailu zakázky (pásek fází a plachta
     s výběrem), a odsud odešel; hlavička modulu to slibovala už dřív
     větou "Klávesnicí se posouvá v detailu zakázky, ne odsud".

     Držení tedy nově začne TAH: karta jde s prstem, sousedé uhýbají
     FLIPem (P.tahni staví nad P.prerovnej s volbou vynech) a po
     puštění dosedne pružinou karty. Cílem je sloupec, tedy seznam
     karty s data-sloupec, a hodnota atributu je id člověka.

     POŘADÍ SE ZAHAZUJE, ZAPISUJE SE JEN SLOUPEC. Ověřeno v data.js:
     rozdelovnik() skládá řádky ze zakázek a slibů a řadí je podle
     naléhavosti (hoří, dělá se, čeká), žádné pole pořadí v modelu
     není a zavádět ho kvůli gestu by znamenalo přidat desáté pole do
     zálohy i do fronty na server. Index z P.tahni se proto nepoužije
     a řádek si po překreslení najde svoje místo podle stavu.

     Za stráží: bez pohyb.js se nic nenaváže a držení zůstane bez
     následku, což je pravda, ne vada. */
  function zacniTah(karta, host) {
    if (typeof P.tahni !== 'function') return;
    var sloupce = [].slice.call(host.querySelectorAll('[data-sloupec]'));
    if (!sloupce.length) return;
    var puvodni = karta.dataset.kdo || '';
    P.tahni(karta, sloupce, {
      hotovo: function (sloupec) {
        if (sloupec === null || sloupec === undefined) return;
        if (sloupec === puvodni) return;
        D.prirad(karta.dataset.druh, karta.dataset.id, sloupec);
        Z.cvak('kov');
        rekni(sloupec ? 'Now with ' + D.jmenoCloveka(sloupec) : 'No owner');
      }
    });
  }

  function navazDrzeni(host) {
    var casovac = null;
    var drzena = null;
    var drzeno = false;
    var x0 = 0;
    var y0 = 0;

    function pust(cvaklo) {
      clearTimeout(casovac);
      var co = drzena;
      drzena = null;
      if (!co) return;
      co.classList.remove('drzi');
      if (!cvaklo || P.bezPohybu()) return;
      co.classList.remove('cvaklo');
      void co.offsetWidth;
      co.classList.add('cvaklo');
      setTimeout(function () { co.classList.remove('cvaklo'); }, 240);
    }

    host.addEventListener('pointerdown', function (e) {
      // Nový stisk vždycky zruší minulý. Když se karty překreslily
      // ještě pod prstem, kliknutí za podržením nemusí vůbec přijít
      // a příznak by jinak zůstal viset a snědl první opravdové ťuknutí.
      drzeno = false;
      pust(false);
      if (e.button > 0) return;
      // Držet se dá jen řádek, který majitele má. Práce bez majitele se
      // nikam neposouvá: nejdřív se rozhodne, kdo ji dělá.
      var b = e.target.closest('.q-polozka[data-ma]');
      if (!b) return;
      drzena = b;
      x0 = e.clientX;
      y0 = e.clientY;
      b.style.setProperty('--t-drzeni', DRZENI + 'ms');
      b.classList.add('drzi');
      casovac = setTimeout(function () {
        var cil = drzena;
        drzeno = true;
        pust(true);
        if (cil) zacniTah(cil, host);
      }, DRZENI);
    });

    host.addEventListener('pointermove', function (e) {
      if (!drzena) return;
      if (Math.abs(e.clientX - x0) > POSUN_ZRUSI ||
          Math.abs(e.clientY - y0) > POSUN_ZRUSI) pust(false);
    }, { passive: true });

    host.addEventListener('pointerup', function () { pust(false); });
    host.addEventListener('pointercancel', function () { pust(false); });

    // Podržení končí puštěním a to prohlížeč pošle ještě jako kliknutí.
    // Kdyby prošlo dál, otevřelo by výběr nad prací, která se právě
    // posunula.
    host.addEventListener('click', function (e) {
      if (!drzeno) return;
      drzeno = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    // Podržení na dotykovém displeji jinak vyvolá systémovou nabídku.
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ============================================================
  // LG PROVOZNI POHLED
  //
  // Ctvery oddil pod kartami: clenove, blokery, terminy a aktivita.
  // Vsechno se cte z toho, co uz v pristupnych datech lezi, nic se
  // neuklada a nic se nehadá. Kdo je filtr na displeji, ne pristup,
  // pritomnost se nemeri, takze zadny text nesmi znit jako pritomnost.
  // Sdilena cisla nesou stari souboru. Prazdno nese .neu-card-well, stav
  // nese .neu-chip, akce nese .neu-btn s cilem 44. Karta v karte tu neni:
  // slot drzi bud karty, nebo jedno prazdno.
  // ============================================================

  function lgRole(id) {
    var out = '';
    try {
      D.lide().forEach(function (c) { if (c && c.id === id && c.role) out = String(c.role); });
    } catch (e) {}
    return out;
  }

  function lgVlastnik(kdo) {
    if (!kdo) return 'Unassigned';
    try { return D.jmenoCloveka(kdo) || 'Unassigned'; } catch (e) { return 'Unassigned'; }
  }

  function lgNazev(x) {
    if (!x) return 'Untitled';
    return (x.cislo ? x.cislo + ' ' : '') + (x.nazev || 'Untitled');
  }

  function lgStari(kdy) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(kdy || ''))) return -1;
    try {
      var den = 24 * 60 * 60 * 1000;
      var rozdil = Math.round((D.zDne(D.den(D.dnes())) - D.zDne(kdy)) / den);
      return rozdil < 0 ? 0 : rozdil;
    } catch (e) { return -1; }
  }

  function lgSdilenyChip() {
    var t = tymZvenku();
    if (!t) return '<div class="lg-chipy"><span class="neu-chip">Shared data missing</span></div>';
    var st = lgStari(t.kdy);
    var slovo = st < 0 ? 'Shared data missing'
      : (st <= 1 ? 'Shared data fresh' : (st <= 4 ? 'Shared data ageing' : 'Shared data stale'));
    var kdy = '';
    try { kdy = t.kdy ? ', collected ' + D.datum(t.kdy) : ''; } catch (e) {}
    return '<div class="lg-chipy"><span class="neu-chip">' + esc(slovo + kdy) + '</span></div>';
  }

  function lgClenoveHtml(r) {
    var clenove = (r && r.lide) || [];
    if (!clenove.length) return '<div class="neu-card-well">No members yet</div>';
    var zivych = 0;
    try { zivych = D.zive().length; } catch (e) { zivych = 0; }
    var kod = '<div class="neu-card"><div class="lg-chipy">' +
      '<span class="neu-chip">' + esc(D.kusy(zivych, 'active job')) + '</span>' +
      '<span class="neu-chip">' + esc(D.kusy(r.kolik, 'work item')) + '</span>' +
      '</div></div>';
    clenove.forEach(function (s) {
      var role = lgRole(s.id);
      var focus = radkyKarty(s)[0] || null;
      var stav = (focus && r.nazvyStavu && r.nazvyStavu[focus.stav]) || (focus && focus.stav) || '';
      kod += '<div class="neu-card">' +
        '<div class="lg-radek"><span class="lg-jmeno">' + esc(dlouheJmeno(s)) + '</span>' +
        '<span class="lg-vedle">' + esc(D.kusy(s.kolik, 'work item')) + '</span></div>' +
        '<span class="lg-sub">' + esc(role ? 'Role: ' + role : 'Role not set') + '</span>' +
        '<span class="lg-sub">' + esc(focus ? 'Focus: ' + lgNazev(focus) + (stav ? ', ' + stav : '') : 'Focus: no open work') + '</span>' +
        '</div>';
    });
    if (r.nepriradeno && r.nepriradeno.kolik > 0) {
      var f = radkyKarty(r.nepriradeno)[0] || null;
      kod += '<div class="neu-card">' +
        '<div class="lg-radek"><span class="lg-jmeno">Unassigned</span>' +
        '<span class="lg-vedle">' + esc(D.kusy(r.nepriradeno.kolik, 'work item')) + '</span></div>' +
        '<span class="lg-sub">' + esc(f ? 'Focus: ' + lgNazev(f) : 'Focus: no open work') + '</span>' +
        '</div>';
    }
    return kod;
  }

  function lgBlokeryHtml(r) {
    var radky = ((r && r.radky) || []).filter(function (x) { return x && x.stav === 'hori'; });
    if (!radky.length) return '<div class="neu-card-well">No blockers</div>';
    var ukaz = radky.slice(0, 6);
    var kod = '<div class="neu-card">' + ukaz.map(function (x) {
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(lgNazev(x)) + '</span>' +
        '<span class="lg-vedle">' + esc(lgVlastnik(x.kdo) + (x.kdy ? ', ' + x.kdy : '')) + '</span></div>';
    }).join('') +
      (radky.length > ukaz.length
        ? '<span class="lg-sub">' + esc('Showing ' + ukaz.length + ' of ' + radky.length) + '</span>' : '') +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="zakazky">Open Jobs</button></div></div>';
    return kod;
  }

  function lgTerminyHtml(r) {
    var radky = ((r && r.radky) || []).filter(function (x) { return x && x.termin; })
      .sort(function (a, b) { return a.termin < b.termin ? -1 : (a.termin > b.termin ? 1 : 0); });
    if (!radky.length) return '<div class="neu-card-well">No upcoming deadlines</div>';
    var ukaz = radky.slice(0, 5);
    var kod = '<div class="neu-card">' + ukaz.map(function (x) {
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(lgNazev(x)) + '</span>' +
        '<span class="lg-vedle">' + esc(lgVlastnik(x.kdo) + (x.kdy ? ', ' + x.kdy : '')) + '</span></div>';
    }).join('') +
      (radky.length > ukaz.length
        ? '<span class="lg-sub">' + esc('Showing ' + ukaz.length + ' of ' + radky.length) + '</span>' : '') +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="kalendar">Open Calendar</button></div></div>';
    return kod;
  }

  function lgAktivitaHtml() {
    var polozky = [];
    var dnes = '';
    var od = '';
    try {
      dnes = D.den(D.dnes());
      od = D.den(new Date(D.zDne(dnes).getTime() - 29 * 86400000));
    } catch (e) {}
    try {
      var rep = D.report(od || '0000-00-00', dnes || '9999-99-99', '');
      (rep.faze || []).forEach(function (f) {
        var vlastnik = 'Unassigned';
        try { var z = D.zakazka(f.id); if (z) vlastnik = lgVlastnik(z.kdo); } catch (e) {}
        polozky.push({
          kdy: f.kdy || '', herec: vlastnik,
          text: 'moved ' + ((f.cislo ? f.cislo + ' ' : '') + (f.nazev || 'Untitled')) + ' to ' + (f.faze || ''),
          odhad: false
        });
      });
      var vse = [];
      try { vse = (D.db && D.db.sliby) || []; } catch (e) { vse = []; }
      (rep.sliby || []).forEach(function (s) {
        var vlastnik2 = 'Unassigned';
        for (var i = 0; i < vse.length; i++) {
          if (vse[i] && vse[i].id === s.id) { vlastnik2 = lgVlastnik(vse[i].kdo); break; }
        }
        polozky.push({
          kdy: s.kdy || '', herec: vlastnik2,
          text: 'kept promise ' + (s.text || 'promise'), odhad: !!s.odhad
        });
      });
    } catch (e) {}
    var chip = lgSdilenyChip();
    try {
      var t = tymZvenku();
      if (t) {
        (t.sloucene || []).forEach(function (x) {
          if (!x) return;
          var jm = '';
          try { var clo = D.clovekPodleGh(x.kdo); jm = clo ? clo.jm : (x.kdo || ''); } catch (e) { jm = x.kdo || ''; }
          polozky.push({ kdy: x.kdy || '', herec: jm || 'Unknown account',
            text: 'merged ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request'), odhad: false });
        });
        (t.pr || []).forEach(function (x) {
          if (!x) return;
          var jm2 = '';
          try { var c2 = D.clovekPodleGh(x.kdo); jm2 = c2 ? c2.jm : (x.kdo || ''); } catch (e) { jm2 = x.kdo || ''; }
          polozky.push({ kdy: '', herec: jm2 || 'Unknown account',
            text: 'open ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request') +
              (x.dnu ? ', open ' + D.dnu(x.dnu) : ''), odhad: false });
        });
        (t.issues || []).forEach(function (x) {
          if (!x) return;
          var jm3 = '';
          try { var c3 = D.clovekPodleGh(x.kdo); jm3 = c3 ? c3.jm : (x.kdo || ''); } catch (e) { jm3 = x.kdo || ''; }
          polozky.push({ kdy: '', herec: jm3 || 'Unknown account',
            text: 'issue ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'issue') +
              (x.dnu ? ', open ' + D.dnu(x.dnu) : ''), odhad: false });
        });
      }
    } catch (e) {}
    polozky.sort(function (a, b) {
      if (!!a.kdy !== !!b.kdy) return a.kdy ? -1 : 1;
      if (a.kdy !== b.kdy) return a.kdy < b.kdy ? 1 : -1;
      return 0;
    });
    var vybrane = polozky.slice(0, 8);
    if (!vybrane.length) return chip + '<div class="neu-card-well">No activity yet</div>';
    var radky = vybrane.map(function (x) {
      var cas = '';
      try { cas = x.kdy ? D.datumKratce(x.kdy) : ''; } catch (e) {}
      if (x.odhad && cas) cas += ' estimated';
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(x.herec + ': ' + x.text) + '</span>' +
        (cas ? '<span class="lg-vedle">' + esc(cas) + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="neu-card">' + chip + radky +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="github">Open GitHub</button></div></div>';
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  /* PRSTENCE ZÁTĚŽE (bklit packages/ui/src/charts/ring.tsx,
     ring-chart.tsx, ring-center.tsx, @bklitui/ui 0.0.0; K2.prstence
     v preview/kresby.js).

     Do 2. září nesla vytížení každá karta zvlášť jako q-pruh se 67 %.
     Čtyři pruhy pod sebou jsou čtyři odpovědi; čtyři soustředné oblouky
     jsou jedna, protože se poměry vidí naráz. Střed nese průměr, tedy
     to jediné číslo, které z rozdělovníku nejde přečíst jinak.

     NEJVÝŠ ČTYŘI, zbytek slévá kresba do Others (pátý prstenec by měl
     poloměr pod 16 bodů a jeho oblouk by se od díry nedal rozeznat).
     Legenda je svisle s pruhy a procenty, protože v dráze BOKU
     o 270 bodech se vodorovná řada čtyř jmen zalomí do tří řádků.

     Kresba 96 na 96 jde z volby, ne z obalu, takže je na telefonu i na
     stole na bod stejná. Nad prázdnou deskou se nekreslí: prázdný
     prstenec je kruh bez obsahu. */
  function kresliZatez(el, r, sl) {
    var host = p(el, 'zatez');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!r.kolik || !K2 || !K2.prstence) { if (host) host.textContent = ''; return; }
    var rady = sl.filter(function (s) { return s.kolik > 0; })
      .sort(function (a, b) { return b.kolik - a.kolik; })
      .map(function (s) {
        return { jmeno: dlouheJmeno(s), hodnota: s.kolik, max: r.kolik };
      });
    if (!rady.length) { host.textContent = ''; return; }
    var prumer = Math.round(r.kolik / rady.length * 10) / 10;
    var klic = rady.map(function (d) { return d.jmeno + ':' + d.hodnota; }).join('|');
    if (host.dataset.otisk === klic) return;
    host.dataset.otisk = klic;
    K2.prstence(host, {
      rady: rady,
      stred: String(prumer),
      stredPopis: 'average'
    }, {
      // 120 místo výchozích 96: poloměry se počítají jako 48 minus 8
      // pro vnější a 48 minus 32 pro vnitřní, takže při DVOU prstencích
      // sedí ten vnitřní na poloměru 16 a tah 8 ho roztáhne přes pásmo
      // 12 az 20 bodů, tedy přesně přes střed s číslem (naměřeno na
      // 402, Den: oblouk Maxe protínal číslici 3). Při 120 vychází
      // 52 a 28 a nejbližší oblouk stojí 24 bodů od středu, tedy
      // 9 bodů za hranou textu (17 bodů písma, půlka 8,5).
      sirka: 120, vyska: 120, jednotka: 'items',
      format: function (x) { return String(x); },
      popis: 'Load per person, ' + r.kolik + ' work items in total'
    });
    host.setAttribute('data-kresba-hotovo', '1');
  }

  /* VOLIČ POČTU SLOUPCŮ (Kokonut UI team-selector.tsx 3.0.0, rodina
     q-tym-volic v preview/kokonut.css).

     Rodina počítá LIDI, ne vybírá jednoho, a přesně to se tu hodí:
     u pěti lidí v nastavení je na telefonu pět karet pod sebou a než
     se doroluje k poslední, je deska k ničemu. Volič říká, kolik
     sloupců ukázat; sloupec Unassigned se nepočítá a nikdy nemizí,
     protože práce bez majitele musí být vidět vždycky.

     Počet drží modul, ne data: je to poloha ruky nad deskou, ne
     vlastnost týmu, a po zavření appky se má deska otevřít celá.
     Událost q-tym vystřeluje kokonut.js při každé změně i při prvním
     vykreslení, takže se poslouchá a překresluje se z ní. */
  var kolikLidi = 0;

  function nasadVolicLidi(el) {
    var host = p(el, 'boardKolik');
    if (!host) return;
    host.addEventListener('q-tym', function (e) {
      var kolik = (e.detail && e.detail.lide) ? e.detail.lide.length : 0;
      if (!kolik || kolik === kolikLidi) return;
      kolikLidi = kolik;
      var a = A();
      if (a) a.prekresli();
    });
  }

  /** Volič se kreslí jen tehdy, když je v nastavení víc než dva lidi:
      přepínač, kterým jde ubrat jediný sloupec, je šum. Seznam jmen
      se do data-lide zapisuje jen při změně, jinak by kokonut.js
      navěsil rodinu znovu při každém kresli(). */
  function kresliVolicLidi(el, r) {
    var host = p(el, 'boardKolik');
    if (!host) return;
    var jmena = r.lide.map(function (s) { return s.jm; });
    host.hidden = jmena.length < 3;
    if (host.hidden) return;
    var kod = JSON.stringify(jmena);
    if (host.getAttribute('data-lide') === kod) return;
    host.setAttribute('data-lide', kod);
    host.setAttribute('data-pocet', String(kolikLidi || jmena.length));
  }

  O.board = {

    sestav: function (el) {
      var host = p(el, 'tabulka');
      if (host) navazDrzeni(host);
      nasadVolicLidi(el);

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b || b.dataset.akce !== 'cil') return;
        zeptejSeKdo(b);
      });
    },

    kresli: function (el) {
      var r = D.rozdelovnik();
      // Volič ubírá sloupce lidí, ne sloupec Unassigned: práce bez
      // majitele musí být vidět vždycky, jinak by se schovala tím
      // gestem, kterým se deska zkracuje.
      var vidim = kolikLidi > 0
        ? { lide: r.lide.slice(0, kolikLidi), nepriradeno: r.nepriradeno,
            kolik: r.kolik, nazvyStavu: r.nazvyStavu }
        : r;
      var sl = sloupce(vidim);
      kresliVolicLidi(el, r);

      // Změněný kus čísla dosedne jako číslice na vodoměru, nezměněné
      // číslo se nehne. Mikropopisek pod ním říká, čeho je to počet;
      // čí sloupec je vidět, se neříká, protože vidět jsou všechny.
      var poc = p(el, 'pocet');
      if (poc) P.zmena(poc, String(r.kolik));
      /* POČET SE SPOČÍTÁ PŘED OČIMA PŘI PŘÍCHODU (motion.dev/docs/
         animate, Motion 12.23; P.spocti v pohyb.js): od třetiny na
         celou za 300 ms. Jen při vstupu na obrazovku, ne při každé
         změně: P.zmena výš dosedá číslicí po číslici a dvě mechaniky
         na jednom čísle by se popíraly. P.spocti si sama pohlídá, že
         se nespustí dvakrát do 1 200 ms. */
      if (poc && typeof P.spocti === 'function') {
        priPrichodu(el, function () { P.spocti(poc); });
      }
      // Popisek statistiky je vždycky množný, tak se nepočítá tvar:
      // je to jméno té hromádky, ne věta o jednom kusu.
      pis(el, 'pocetPod', 'work items');

      slozeni(p(el, 'tabulka'), karty(r, sl));
      kresliZatez(el, r, sl);
      // Návod je jeden řádek mikropopisku, ne odstavec: gesta se čtou
      // jednou a pak už jen leží.
      slozeni(p(el, 'napoveda'), r.kolik
        ? 'Tap to pick who does it, hold to drag it to someone else'
        : '');
      slozeni(p(el, 'boardStavy'), poStavech(r, sl));
      slozeni(p(el, 'spolecne'), spolecne());
      slozeni(p(el, 'lgClenove'), lgClenoveHtml(r));
      slozeni(p(el, 'lgBlokery'), lgBlokeryHtml(r));
      slozeni(p(el, 'lgTerminy'), lgTerminyHtml(r));
      slozeni(p(el, 'lgAktivita'), lgAktivitaHtml());

      // Karty dosednou po jedné, ale jen při vstupu na obrazovku. Při
      // aktualizaci se hýbe řádek, kterého se úkon týkal, ne celá deska.
      // Prázdná deska karty nemá a nehýbe se nic.
      priPrichodu(el, function () {
        P.lamely(el.querySelector('[data-p="tabulka"] .sloupce'));
      });
    }
  };
})();
