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
     podržení řádku      práce se posune dál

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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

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

  function karta(s, r) {
    var radky = radkyKarty(s);
    var podil = vytizeni(s, r.kolik);
    return '<div class="q-karta">' +
      '<div class="q-karta-hlava">' +
      '<span class="q-osoba">' +
      '<span class="q-avatar mala prijel">' + iniciala(s) + '</span>' +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(dlouheJmeno(s)) + '</span>' +
      '<span class="popis">' + D.kusy(s.kolik, 'work item') + '</span>' +
      '</span></span>' +
      '<span class="vytizeni">' + podil + ' %</span></div>' +
      // Pruh je táž hodnota podruhé, jen délkou místo číslem, tak se
      // popisek nad ním nekreslí a slovo nese aria-label pro odečítač.
      '<div class="q-pruh" role="img" aria-label="Load ' + podil + ' percent">' +
      '<i class="dil" style="--hodnota:' + podil + '%"></i></div>' +
      '<div class="q-seznam">' +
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
      return prazdno('Nothing to divide',
        'The roster fills itself from live jobs and unkept promises, ' +
        'from what lies in the shared database. Cards show up once there is work.',
        'board') +
        '<div class="center mt3">' +
        '<button class="q-btn plny akcent" type="button" data-go="nova">New job</button></div>';
    }
    return '<div class="sloupce">' +
      sl.map(function (s) { return karta(s, r); }).join('') +
      '</div>';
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
    if (!t) return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Shared, from GitHub</span>' +
      '<p class="pod mt1">Not collected by the app. The workflow ' +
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
    // Pruh je zároveň vstup na Report: GitHub zanikl jako vlastní pohled
    // a jeho rok, repozitáře i fronty žijí v Reportu (vlna 3 sloučení).
    // Tady je jen jméno, větev a počet, celý přístroj je jedno ťuknutí
    // odsud, viz 72-github.js, který zůstává servisní vrstvou.
    return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Shared, from GitHub' + esc(kdy) + '</span>' +
      '<div class="list tight mt2" data-go="report">' + radky + '</div>' +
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
    a.vyber('Who is doing it', volby, function (v) {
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
        if (cil) posunDal(cil);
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
  // OBRAZOVKA
  // ============================================================

  O.board = {

    sestav: function (el) {
      var host = p(el, 'tabulka');
      if (host) navazDrzeni(host);

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b || b.dataset.akce !== 'cil') return;
        zeptejSeKdo(b);
      });
    },

    kresli: function (el) {
      var r = D.rozdelovnik();
      var sl = sloupce(r);

      // Změněný kus čísla dosedne jako číslice na vodoměru, nezměněné
      // číslo se nehne. Mikropopisek pod ním říká, čeho je to počet;
      // čí sloupec je vidět, se neříká, protože vidět jsou všechny.
      var poc = p(el, 'pocet');
      if (poc) P.zmena(poc, String(r.kolik));
      // Popisek statistiky je vždycky množný, tak se nepočítá tvar:
      // je to jméno té hromádky, ne věta o jednom kusu.
      pis(el, 'pocetPod', 'work items');

      slozeni(p(el, 'tabulka'), karty(r, sl));
      // Návod je jeden řádek mikropopisku, ne odstavec: gesta se čtou
      // jednou a pak už jen leží.
      slozeni(p(el, 'napoveda'), r.kolik
        ? 'Tap to pick who does it, hold to move it on'
        : '');
      slozeni(p(el, 'boardStavy'), poStavech(r, sl));
      slozeni(p(el, 'spolecne'), spolecne());

      // Karty dosednou po jedné, ale jen při vstupu na obrazovku. Při
      // aktualizaci se hýbe řádek, kterého se úkon týkal, ne celá deska.
      // Prázdná deska karty nemá a nehýbe se nic.
      priPrichodu(el, function () {
        P.lamely(el.querySelector('[data-p="tabulka"] .sloupce'));
      });
    }
  };
})();
