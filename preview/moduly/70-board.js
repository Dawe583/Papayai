/* ============================================================
   Etalon, rozdělovník. Obrazovka Board, oddíl 1 v docs/15.

   Kdo co dělá. Řádek je kus práce, sloupec je údaj o něm, a od 22. srpna
   to kreslí MODEL z preview/tabulka.js, ne tenhle soubor. Plán to slibuje
   jménem (docs/20-upgrade.md, vlna 1, B3: "Rozdělovník a Report jedou
   přes nový model"), tabulka.js si Rozdělovník dokonce nese jako ukázku
   v hlavičce, a přesto tu do téhle chvíle stály karty a v celém modulu
   nebylo ani jedno volání Etalon.tabulka.

   CO SE 22. SRPNA ZMĚNILO A CO TO STÁLO

   Od 20. srpna byl sloupec KARTA: jedna na člověka, poslední na práci
   bez majitele, v hlavě podobizna s iniciálou, jméno, počet prací
   a vytížení v procentech, pod hlavou pruh a v těle řádky práce. Bylo
   to postavené proti matici, která měla na telefonu jednu dráhu a na
   stole všechny, a jako oprava té vady to platilo: brána shody spadla
   z devíti rozdílů na nulu.

   Karta ale dělala ručně přesně to, co model umí za všechny: skládala
   řádek práce, řadila ho podle naléhavosti a na úzké desce ho lámala do
   dvou řádek. Co karta neuměla a model umí, je vypsané tady, protože
   z toho plyne, proč se to vyplatilo:

     řazení tří stavů    podle práce, majitele i stavu, třetí stisk vrací
                         výchozí pořadí podle naléhavosti
     filtr nad sloupcem  hledá v čísle i jménu práce, prázdný se sundá
     přilepená hlavička  při rolování drží popisky sloupců u horní hrany
     klávesnice          šipky vlevo a vpravo mezi hlavičkami, Home
                         a End na kraje, po přeřazení se zaostření vrací
                         na tutéž hlavičku
     přesun řádku        FLIP, tedy řádek po přeřazení dojede na nové
                         místo, místo aby se překreslil
     jedna kompozice     pod 480 body šířky se řádek sám složí na
                         dvouřádkovou položku, tedy na to, co karta
                         kreslila napevno

   CO SE ZTRATILO A KAM SE TO PŘESUNULO. Karta seskupovala práci po
   lidech a nesla u každého vytížení. V tabulce je majitel sloupec, tedy
   se to seskupení vyrábí řazením podle majitele; vytížení odešlo do
   BOKU, do bloku By person, kde stojí u každého člověka počet prací
   a pod ním pruh s jeho podílem. Neztratil se tím ani jeden údaj a dva
   přibyly: v boku je vidět i člověk, který nemá nic (karta s prázdným
   tělem se ztrácela mezi plnými), a součet přes všechny lidi.

   Podobizna s iniciálou zanikla. Nesla první písmeno jména, které
   stálo hned vedle ní, tedy tutéž informaci podruhé, a v boku o 270
   bodech by z řádku ukousla 32 bodů šířky.

   Nová data pro to nevznikají: skládá se to z rozdělané zakázky
   a nesplněného slibu, tedy z toho, co majitele má už podle
   docs/14-tym.md. Počítá to Etalon.data.rozdelovnik(), tenhle soubor
   kreslí a obsluhuje dvě gesta.

   TO NEJDŮLEŽITĚJŠÍ, CO O TÉHLE OBRAZOVCE MUSÍ BÝT VIDĚT: řádky se plní
   z dat, která leží v tomhle přístroji, ne v týmu. Max u sebe uvidí
   svoje zakázky, ne Davidovy, protože appka nemá server a mít ho nemá.
   Ta věta stojí v prázdném stavu obrazovky, kde ji čte ten, kdo desku
   vidí poprvé. Jediná část, která opravdu společná je, je činnost
   z GitHubu, a ta se kreslí zvlášť a pod vlastním popiskem.

   DVĚ GESTA, ŽÁDNÝ FORMULÁŘ:

     ťuknutí do řádku    výběr, kdo to dělá, i s volbou nikomu
     podržení řádku      práce se posune dál

   Řádek je proto cíl s vlastní obsluhou (volba klik modelu), ne odkaz
   na obrazovku: model umí obojí, ale data-go by rám odvedl do detailu
   zakázky a výběr majitele by odsud zmizel. Přístupné jméno řádku
   (jméno práce, majitel, stav) se přesto předává volbou odkaz, která
   vrací POUZE popis, bez kam a id. Bez ní by odečítač přečetl řádek
   jako holý odkaz bez jména.

   POSUN DÁL je u každého druhu něco jiného, protože stav je odvozený,
   ne uložený. Zakázka se posune o fázi (posunFazi), slib se odškrtne
   (splnSlib) a tím z rozdělovníku odejde. U zakázky s termínem na dnešek
   zůstane stav hoří i po posunu, protože termín přebíjí fázi, viz
   stavZakazky() v data.js. Není to vada, jen se posunulo to, co se
   posunout dá, a řekne se to nahlas.

   Klávesnicí se posouvá v detailu zakázky, ne odsud: dlouhý stisk
   klávesnice nemá. Řazení a filtr klávesnici mají celé, obsluhuje je
   model.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Model je na to psaný (druhé sestavení převezme nová data a řazení ani
   stranu neztratí), zbytek obrazovky se skládá do řetězce a zapisuje se,
   jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  /* Model tabulky. Vrstva se skládá před moduly (build.py, seznam vrstev
     u sestavení skriptu), takže tu při načtení je; null se hlídá kvůli
     ořezanému sestavení, kde by chybějící vrstva shodila celou obrazovku
     místo jednoho bloku. Bez modelu zůstane na desce prázdný stav, tedy
     věta a cesta k první práci, ne bílé místo. */
  var T = window.Etalon.tabulka || null;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich musí stav naskočit, ne
  // zmizet. Náhrady proto končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    zamitni: function () {},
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

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště. */
  function prazdno(nadpis, veta, kam) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  // ============================================================
  // ŘÁDEK PRÁCE
  // ============================================================

  /** Identita řádku pro model. Druh se do klíče musí připsat: zakázka
      a slib mají vlastní číselné řady a z006 může být obojí. Podle klíče
      pozná model přesun (řádek přejede) i změnu hodnoty (buňka se
      prosvětlí) a tenhle soubor podle něj najde řádek pod prstem. */
  function klicRadku(radek) { return radek.druh + ':' + radek.id; }

  /** Sbírka v databázi, do které řádek patří. Data mluví o druhu
      jednotného čísla (zakazka, slib), prirad() a db o sbírce
      (zakazky, sliby). Převod stojí na jednom místě, aby se ta dvě
      jména nikde nepletla. */
  function sbirka(radek) { return radek.druh === 'slib' ? 'sliby' : 'zakazky'; }

  /** Jméno majitele do sloupce. Práce bez majitele se v tabulce
      nepozná mezerou, ale slovem: prázdná buňka se čte jako chyba
      dat, kdežto Unassigned je stav, na který se dá ťuknout a změnit
      ho. Karta to říkala nadpisem sloupce, tabulka to říká v buňce. */
  function majitel(radek) {
    return radek.kdo ? (radek.jmeno || String(radek.kdo)) : 'Unassigned';
  }

  /** Barva štítku stavu. Barva se objeví jen tam, kde něco znamená:
      hoří je pozor, dělá se akcent, čeká nemá barvu žádnou a práce bez
      majitele taky ne. Slovo ve štítku stojí vždycky, jas ani barva
      sama informaci nést nesmí (docs/03-design.md, Přístupnost). */
  function barvaStavu(stav, ma) {
    if (!ma) return '';
    if (stav === 'hori') return ' pozor';
    if (stav === 'dela') return ' akcent';
    return '';
  }

  /* Odkdy má tabulka filtrační pole. Číslo je změřené na sestavené appce
     na 402 bodech: pole i s mezerou pod sebou stojí 75 bodů a položka
     seznamu 53. Filtr, který sjede na jednu práci, tedy ušetří (n-1)
     krát 53 a začne se vyplácet teprve u tří řádků; nad dvěma jmény by
     si vzal víc místa, než kolik kdy může vrátit, a to je nábytek.
     Totéž číslo a týž důvod má Report (FILTR_OD v 75-report.js), a je
     to schválně: dvě tabulky v jedné appce nemají mít dvě různé meze,
     odkdy se v nich dá hledat. */
  var FILTR_OD = 3;

  /** Sloupce tabulky. Definice se skládá při každém kreslení, protože
      o filtru rozhoduje počet řádků a o pořadí stavů data; model si
      z ní bere jen to, co se změnilo, a řazení ani stranu tím
      neztratí. */
  function sloupceTabulky(r) {
    var poradiStavu = r.stavy || ['hori', 'dela', 'ceka'];
    return [
      // Číslo zakázky patří ke jménu, ne do vlastního sloupce: slib
      // číslo nemá a sloupec, který je u poloviny řádků prázdný, je
      // sloupec navíc. Filtr proto hledá v obojím naráz.
      { klic: 'nazev', popisek: 'Work', vSeznamu: 'hlavni',
        filtr: r.kolik >= FILTR_OD, filtrPopisek: 'Find work',
        hodnota: function (x) {
          return (x.cislo ? x.cislo + ' ' : '') + x.nazev;
        } },
      /* Kontext práce, tedy klient a k němu fáze u zakázky nebo termín
         u slibu. Skládá ho rozdelovnik() do jednoho pole (popis),
         takže se tu nedá rozdělit na dva sloupce, aniž by se ta věta
         parsovala zpátky. Řadit se proto nedá: je to složenina ze dvou
         různých veličin a řazení by polovinu řádků seřadilo podle
         klienta a druhou podle data, což nikdo nevysvětlí. Ušetří to
         zároveň čtvrté tlačítko v liště řazení, které se na 370 bodech
         láme na druhý řádek (změřeno: tři tlačítka 268 bodů, čtyři
         320 a lišta má 370 mínus odsazení). */
      { klic: 'popis', popisek: 'Context', radit: false },
      { klic: 'kdo', popisek: 'Owner', hodnota: majitel },
      /* Stav vpravo, tedy tam, kde ho měla karta. Řadí se podle
         naléhavosti, ne podle abecedy: in progress, urgent, waiting je
         pořadí slov, kdežto hoří, dělá se, čeká je pořadí, ve kterém se
         ta práce má brát, a to je jediné pořadí, které o stavu něco
         říká. Je to táž řada, podle jaké řadí rozdelovnik(), takže
         první stisk hlavičky vrátí výchozí pořadí tabulky. */
      { klic: 'stav', popisek: 'State', vSeznamu: 'akce', zarovnani: 'vpravo',
        hodnota: function (x) { return r.nazvyStavu[x.stav] || x.stav; },
        radit: function (ha, hb, a, b) {
          return poradiStavu.indexOf(a.stav) - poradiStavu.indexOf(b.stav);
        },
        bunka: function (h, x) {
          return '<span class="q-chip mala' + barvaStavu(x.stav, !!x.kdo) + '">' +
            esc(h) + '</span>';
        } }
    ];
  }

  // ============================================================
  // PRÁZDNÁ DESKA
  //
  // Prázdno je hlavní stav, protože appka se otevírá prázdná. Musí říct,
  // odkud se práce bere, a nabídnout první krok: ručně se do rozdělovníku
  // nepíše, tak by rada "přidej řádek" lhala. Sem patří i věta o tom, čí
  // data to jsou: čte ji ten, kdo desku vidí poprvé, a plné desce nebere
  // vzduch.
  //
  // Nekreslí ho model. Prázdná tabulka je v modelu jedna věta v řádku
  // (volba prazdno) a to je správně pro tabulku, do které se člověk
  // vrátí; tady je prázdno stav, se kterým se appka otevírá, tedy
  // obrazovka sama. Značka i cesta ven proto zůstávají tady a tabulka
  // se v tu chvíli nekreslí vůbec.
  // ============================================================

  function prazdnaDeska() {
    return prazdno('Nothing to divide',
      'The roster fills itself from live jobs and unkept promises, ' +
      'from what lies in this device. Rows show up once there is work.',
      'board') +
      '<div class="center mt3">' +
      '<button class="q-btn plny akcent" type="button" data-go="nova">New job</button></div>';
  }

  // ============================================================
  // BOK
  // ============================================================

  /** Rozpad hlavního čísla po lidech, do BOKU. Tabulka je seřazená podle
      naléhavosti, ne podle lidí, takže z ní nejde přečíst, kdo kolik má;
      seskupení se v ní vyrábí až řazením podle majitele. Tenhle blok to
      říká rovnou a přidává dvě věci, které karta neuměla: člověka, který
      nemá nic (v kartách to byla prázdná karta mezi plnými), a podíl
      každého na vší rozdělané práci.

      Pruh je podíl, ne odhad času: appka hodiny nezapisuje a tvářit se,
      že ví, jak je kdo zavalený, by byla lež o cizí práci. Číslo vedle
      jména je počet prací, ne procento, protože procento se z počtu
      a hlavního čísla nahoře dopočítá, kdežto z procenta počet ne;
      podíl nese pruh délkou a odečítači ho řekne jeho aria-label. */
  function poLidech(r, sl) {
    if (!r.kolik) return '';
    return '<span class="lbl">By person</span>' +
      '<div class="list tight mt1">' +
      sl.map(function (s) {
        var podil = r.kolik ? Math.round(s.kolik / r.kolik * 100) : 0;
        var jm = s.id ? s.jm : 'Unassigned';
        return '<div class="row"><span class="k">' + esc(jm) + '</span>' +
          '<span class="v tab">' + s.kolik + '</span></div>' +
          '<div class="q-pruh" role="img" aria-label="' + esc(jm) +
          ', load ' + podil + ' percent">' +
          '<i class="dil" style="--hodnota:' + podil + '%"></i></div>';
      }).join('') +
      '</div>';
  }

  /** Rozpad hlavního čísla po stavech, do BOKU. Je to čtení K hlavnímu
      číslu, ne jeho opis: nahoře stojí součet, tady tři sčítance.

      Nad prázdnou deskou se nekreslí. Tři nuly pod sebou nejsou rozpad,
      je to prázdno napsané potřetí. */
  function poStavech(r) {
    if (!r.kolik) return '';
    var poc = { hori: 0, dela: 0, ceka: 0 };
    r.radky.forEach(function (x) {
      if (poc[x.stav] !== undefined) poc[x.stav]++;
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
      '<p class="pod mt1">Not collected on this device. The workflow ' +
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
    // Linka tady není přetažená přes celou plochu jako nad tabulkou:
    // na desce leží tenhle oddíl v úzkém sloupci a přetažení by ho
    // useklo o kus dřív, než končí poslední řádek.
    //
    // Pruh je zároveň vstup na celou obrazovku GitHub: tady je jen
    // jméno, větev a počet, celý přístroj (týdny, repozitáře, fronty)
    // je jedno ťuknutí odsud, viz 72-github.js.
    return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Shared, from GitHub' + esc(kdy) + '</span>' +
      '<div class="list tight mt2" data-go="github">' + radky + '</div>' +
      '<span class="lbl mt2">Same for the whole team, unlike the rows</span>';
  }

  // ============================================================
  // ÚKONY
  // ============================================================

  /** Řádek je úchytka práce. Ťuknutím se otevře výběr, protože jedině
      z něj vede cesta ke komukoli, i k nikomu. */
  function zeptejSeKdo(radek) {
    var a = A();
    if (!a) return;
    var ted = radek.kdo || '';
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
      D.prirad(sbirka(radek), radek.id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Now with ' + D.jmenoCloveka(v.kdo) : 'No owner');
    });
  }

  /** Posun dál. Zakázka o fázi, slib do splněných. Obojí se dá vzít
      zpátky, zakázka v detailu a slib odškrtnutím v Slibech, takže je
      to posun, ne nevratný úkon. */
  function posunDal(radek, el) {
    if (radek.druh === 'slib') {
      D.splnSlib(radek.id);
      Z.cvak('cedule');
      rekni('Done');
      return;
    }
    var faze = D.posunFazi(radek.id, 1);
    if (!faze) { P.zamitni(el); Z.cvak('chyba'); rekni('That is as far as it goes'); return; }
    Z.cvak('mechanika');
    rekni('Moved to ' + faze);
  }

  // ============================================================
  // DLOUHÝ STISK
  //
  // Obsluhuje se delegací, protože řádky překresluje model při každé
  // změně dat i při každém přeřazení a vázat gesto na každý řádek zvlášť
  // by znamenalo vázat ho pokaždé znovu. Třídy jsou ze slovníku
  // v pohyb.css, tedy drzi a cvaklo, ne vlastní animace.
  //
  // ÚCHYTKA JE [data-radek], tedy to, čím model značí řádek v obou
  // režimech naráz: na stole je to tr.tb-radek, na telefonu
  // div.q-polozka.tb-polozka. Držení se tím nemusí ptát, ve kterém
  // režimu tabulka zrovna je.
  //
  // Práh je stejných 420 ms jako u medailonu a u nabídky, aby mělo
  // držení v celé appce jednu délku. Tah držení ruší: prst, který se
  // rozjel, chce rolovat, a to není dlouhý stisk.
  // ============================================================

  var DRZENI = 420;
  var POSUN_ZRUSI = 10;

  function navazDrzeni(host, najdi) {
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
      // Nový stisk vždycky zruší minulý. Když se řádky překreslily
      // ještě pod prstem, kliknutí za podržením nemusí vůbec přijít
      // a příznak by jinak zůstal viset a snědl první opravdové ťuknutí.
      drzeno = false;
      pust(false);
      if (e.button > 0) return;
      var el = e.target.closest('[data-radek]');
      if (!el) return;
      // Držet se dá jen řádek, který majitele má. Práce bez majitele se
      // nikam neposouvá: nejdřív se rozhodne, kdo ji dělá.
      var radek = najdi(el.dataset.radek);
      if (!radek || !radek.kdo) return;
      drzena = el;
      x0 = e.clientX;
      y0 = e.clientY;
      el.style.setProperty('--t-drzeni', DRZENI + 'ms');
      el.classList.add('drzi');
      casovac = setTimeout(function () {
        var cil = drzena;
        drzeno = true;
        pust(true);
        if (cil) posunDal(radek, cil);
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
    // posunula. Zachytává se v zachycovací fázi, tedy dřív, než se
    // ke kliknutí dostane obsluha modelu na témž hostiteli.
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

  // Řádky pod klíčem, ať se z úchytky pod prstem dá dojít k datům bez
  // lineárního hledání při každém stisku. Model má vlastní kopii téže
  // mapy, ale je to jeho vnitřek; tenhle soubor si ji drží sám.
  var podleKlice = {};

  function najdiRadek(klic) { return podleKlice[klic] || null; }

  O.board = {

    sestav: function (el) {
      var host = el.querySelector('[data-p="tabulka"]');
      if (host) navazDrzeni(host, najdiRadek);
    },

    kresli: function (el) {
      var r = D.rozdelovnik();
      var sl = r.lide.concat([r.nepriradeno]);

      podleKlice = {};
      r.radky.forEach(function (x) { podleKlice[klicRadku(x)] = x; });

      // Změněný kus čísla dosedne jako číslice na vodoměru, nezměněné
      // číslo se nehne. Mikropopisek pod ním říká, čeho je to počet;
      // čí práce je vidět, se neříká, protože vidět je všechna.
      var poc = p(el, 'pocet');
      if (poc) P.zmena(poc, String(r.kolik));
      // Popisek statistiky je vždycky množný, tak se nepočítá tvar:
      // je to jméno té hromádky, ne věta o jednom kusu.
      pis(el, 'pocetPod', 'work items');

      var host = p(el, 'tabulka');
      if (r.kolik && T) {
        /* Otisk po prázdnu se musí zahodit. slozeni() si pamatuje, co
           naposledy zapsalo, a kdyby ta paměť přežila tabulku, druhé
           vyprázdnění desky by nezapsalo nic: text prázdna by se rovnal
           tomu zapamatovanému a na desce by zůstala mrtvá tabulka. */
        if (host && host.dataset.slozeno) delete host.dataset.slozeno;
        T.sestav(host, {
          popis: 'Roster',
          sloupce: sloupceTabulky(r),
          data: r.radky,
          klic: klicRadku,
          /* Odkaz vrací POUZE popis, tedy přístupné jméno řádku, a ani
             jedno kam. Kdyby vracel cestu, dopsal by model do řádku
             data-go, rám by ho vzal jako přechod na obrazovku a výběr
             majitele by se z ťuknutí už nikdy neotevřel. */
          odkaz: function (x) {
            return { popis: x.nazev + ', ' + majitel(x) + ', ' +
              (r.nazvyStavu[x.stav] || x.stav) };
          },
          klik: function (x) { zeptejSeKdo(x); },
          /* Kolik je řádků, stojí hlavním číslem nad tabulkou, tak se
             patička kreslí jedině tam, kde se od něj může lišit, tedy
             když je nad tabulkou filtr. Pod třemi řádky by to bylo totéž
             číslo dvakrát pod sebou. */
          pocet: r.kolik >= FILTR_OD,
          prazdnoFiltr: 'No work matches'
        });
      } else {
        slozeni(host, prazdnaDeska());
      }

      // Návod je jeden řádek mikropopisku, ne odstavec: gesta se čtou
      // jednou a pak už jen leží.
      slozeni(p(el, 'napoveda'), r.kolik
        ? 'Tap to pick who does it, hold to move it on'
        : '');
      slozeni(p(el, 'boardKdo'), poLidech(r, sl));
      slozeni(p(el, 'boardStavy'), poStavech(r));
      slozeni(p(el, 'spolecne'), spolecne());
    }
  };
})();
