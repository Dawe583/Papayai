/* ============================================================
   Etalon, rám kolem modulů.

   Čtyři obrazovky, které nejsou modul, ale to, v čem moduly sedí:

     nabidka     rozcestník po modulech a jejich zapínání
     nastaveni   Settings, páčky a hodnoty, které se uloží a projeví
     uvod        první spuštění, gesto medailonu a stav účtu
     data        záloha, export, import a vyčištění

   Rejstřík sem nepatří. Ten skládá build.py ze seznamu obrazovek,
   takže by modul opisoval něco, co už jinde stojí.

   Čtyři pravidla, na kterých tenhle soubor stojí:

   1. Nastavení se ukládá v okamžiku přehození, ne tlačítkem Uložit.
      Páčka drží polohu sama. Kdyby se ukládala zvlášť, měl by přístroj
      dvě pravdy: jednu na obrazovce a druhou uvnitř.
   2. Co appka nabídne, to musí umět udělat. Vypnutý modul zmizí
      z nabídky, ale lišta má pořád čtyři sloty, takže se poslední
      zapnutý modul vypnout nedá.
   3. Data jsou moje. Export je jeden soubor ven, import jeden soubor
      zpátky, a cizí soubor se odmítne celý. Půlka dat je horší než
      žádná, protože se pozná až za týden.
   4. Nastavení, ze kterého se počítá runway, není doplněk. Zůstatek
      na účtu, osobní odběr a tvar daně jsou podmínka: bez nich runway
      nevyjde vůbec, nebo vyjde třicet měsíců, což je horší. Proto leží
      na desce, ne v šuplíku, a ptá se na ně už první spuštění.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. Bez nich musí úkon dopadnout
  // stejně, jen tiše a bez dojezdu.
  var P = window.Etalon.pohyb || {
    zamitni: function () {}, svetlo: function () {}, povolNaklon: function () {}
  };
  var Z = window.Etalon.zvuk || { cvak: function () {}, nastavZvuk: function () {} };

  // Rám se skládá až za moduly, takže se na něj sahá až za běhu.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Hodnota se musí projevit hned tam, odkud se zapsala. Runway se počítá
      ze zůstatku, odběru a daně, takže každé z těch tří čísel mění i to,
      co ukazuje Runway. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, stav) {
    var x = p(el, klic);
    if (x) x.hidden = !stav;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli běží při každé změně
      dat, takže přepis DOM naslepo by zahodil stisk, který je zrovna pod
      prstem, a rozepsanou hodnotu v poli. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Jména klientů i obsah zálohy píše člověk, takže se do značek
      nesmí dostat syrové. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Počet česky. Jedna zakázka, dvě zakázky, pět zakázek. */
  /** Prázdný stav se kresbou schránky z písma. Značka modulu odešla
      s ASCII rodinou z etalonu (docs/23-vlna4-promakanost.md,
      rozhodnutí 3): tuš 3, bez akcentu. Volá ji jen prázdno na Date,
      nabídka si své prázdno drží staticky ve fragmentu, takže změna
      sem nesahá. Parametr kam ve volání zůstává, protože říká, o kterou
      obrazovku jde. */
  var KRESBA_DAT =
    ' ______\n' +
    '| ____ |\n' +
    '|_|__|_|\n' +
    '|______|';

  function prazdno(nadpis, veta, kam) {
    return '<div class="prazdno">' +
      '<pre class="ascii" aria-hidden="true">' + KRESBA_DAT + '</pre>' +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  /** Číslo z pole. Bere se tabulkový zápis, jak ho appka sama vypisuje
      a jak ho po ní člověk opravuje.

      ČÁRKA JE ODDĚLOVAČ TISÍCŮ, NE DESETINNÁ. Do 21. srpna se tisíce
      psaly mezerou (43 773) a čárka mohla být jedině desetinná, tak se
      měnila na tečku. Od anglické formátové vrstvy v data.js píše appka
      43,773, a ta stará náhrada by z toho udělala 43.773, tedy necelých
      čtyřiačtyřicet korun místo skoro čtyřiačtyřiceti tisíc. Sáhlo by to
      na ceník v Settings a projevilo by se to až na nabídce klientovi.

      Rozhodnutí: čárka se ZAHAZUJE jako každý jiný oddělovač tisíců
      a desetinná se píše tečkou. Není to volba mezi dvěma pravidly
      podle počtu číslic za čárkou (tři a nic dalšího znamená tisíce),
      protože takové pravidlo je uhodnutí a u 1,500 se uhodne špatně:
      člověk, který myslel jeden a půl, dostane patnáct set. Appka od
      téhle chvíle desetinnou čárku nikde nevypisuje, takže se nemá kde
      vzít, a pole jsou stejně celočíselná (koruny a procenta).

      Mezera i nedělitelná mezera se zahazují dál: staré zálohy je
      v hodnotách mají a člověk je píše po paměti. */
  function cisloZPole(pole) {
    if (!pole) return NaN;
    var syrove = String(pole.value).replace(/[\s\u00a0,]/g, '');
    if (!syrove) return NaN;
    var n = Number(syrove);
    return isFinite(n) ? n : NaN;
  }

  /* ZKOUŠKA ODDĚLOVAČŮ. Běží při skládání modulu, stojí pár mikrosekund
     a hlásí se do konzole, kterou hlídají brány (shoda.js a projdi.js
     počítají chyby v konzoli). Je tu proto, že vada, kterou ošetřuje, je
     tichá: špatně přečtené číslo se nikde neprojeví jako chyba, jen se
     o tři řády liší, a všimne si toho až klient na nabídce. */
  (function zkouskaCisla() {
    var vzorky = [
      ['43,773', 43773],
      ['43 773', 43773],
      ['43\u00a0773', 43773],
      ['2,000,000', 2000000],
      ['30', 30],
      ['1,500', 1500],
      ['', NaN]
    ];
    for (var i = 0; i < vzorky.length; i++) {
      var dostal = cisloZPole({ value: vzorky[i][0] });
      var cekam = vzorky[i][1];
      var sedi = (cekam !== cekam) ? (dostal !== dostal) : (dostal === cekam);
      if (!sedi) {
        console.error('cisloZPole: z "' + vzorky[i][0] + '" vyšlo ' + dostal +
          ', čekalo se ' + cekam);
      }
    }
  })();

  /** Zapíše hodnotu do pole, ale ne pod rukou. Kresli běží i uprostřed
      psaní, a přepsat rozepsané číslo je horší než ho chvíli neformátovat. */
  function doPole(el, klic, text) {
    var pole = el.querySelector('[data-pole="' + klic + '"]');
    if (!pole || document.activeElement === pole) return;
    if (pole.value !== text) pole.value = text;
    plovouci(pole);
  }

  /** Plovoucí popisek pole z knihovny. MUI InputLabel vyjede na linku,
      jakmile v poli něco je, a v klidu leží uvnitř pole; knihovna to
      kreslí třídou .plove na obalu, protože prohlížeč nezná selektor
      "vstup má hodnotu" (:placeholder-shown selže u pole s hodnotou
      dosazenou skriptem). Sází se to tady a ne v obrazovce, aby o tom
      nemusel vědět každý fragment, který .q-pole nasadí. */
  function plovouci(pole) {
    if (!pole) return;
    var obal = pole.closest ? pole.closest('.q-pole') : null;
    if (obal) obal.classList.toggle('plove', !!String(pole.value).trim());
  }

  function datumSRokem(s) {
    if (!s) return '';
    // Čárka před rokem je anglický tvar: August 15, 2026. Měsíc a den
    // skládá D.datum() v data.js, tady se dopisuje jen rok.
    return D.datum(s) + ', ' + D.zDne(s).getFullYear();
  }

  // ============================================================
  // MODULY
  //
  // Jeden zdroj pravdy pro nabídku i pro šuplík Lišta v nastavení. Obojí
  // se ptá na totéž: co je zapnuté a co drží lišta. Přepínají se ale
  // jedině v nabídce, podržením značky: v nastavení na to páčky nejsou,
  // dvě místa na tutéž akci by se rozešla.
  // ============================================================

  function zapnuty(m) { return D.db.nastaveni.vypnute.indexOf(m.jm) < 0; }

  function zapnuteModuly() { return D.MODULY.filter(zapnuty); }

  function modulPodle(kam) {
    return D.MODULY.filter(function (m) { return m.kam === kam; })[0] || null;
  }

  /** Kolik věcí v modulu čeká. Čeká se rozumí kus práce, který na mě kouká,
      ne kolik toho modul obsahuje: Clients mají pět klientů, ale žádný
      z nich nic nechce. Nula se v nabídce nekreslí.

      Deadlines číslo nemají schválně: povinnosti s datem platí pořád,
      takže by to byla značka, která nikdy nezhasne. U Runway je to
      naopak jediná věc, která se dá dodělat a zmizí: bez zůstatku se
      runway nespočítá. */
  function ceka(kam) {
    var d = D.db;
    if (kam === 'zakazky') return D.zive().length;
    if (kam === 'vyhled') return d.nastaveni.zustatek ? 0 : 1;
    if (kam === 'kasa') {
      return d.platby.filter(function (x) { return x.vystaveno && !x.zaplaceno; }).length;
    }
    if (kam === 'hromadka') return D.nezarazene().length;
    if (kam === 'nabidky') {
      return d.nabidky.filter(function (n) { return n.stav === 'odeslaná'; }).length;
    }
    if (kam === 'sliby') {
      return d.sliby.filter(function (s) {
        return !s.splneno && s.termin && D.zDne(s.termin) <= D.dnes();
      }).length;
    }
    return 0;
  }

  /** Obsazení lišty tak, jak ho vidí rám. Vypnutý modul ze slotu vypadne
      a nahradí ho první zapnutý, aby zůstaly čtyři. Šuplík v nastavení
      musí ukazovat totéž co lišta, jinak si přeobsazení nesedne. */
  function slotyPole() {
    var n = D.db.nastaveni;
    var zap = zapnuteModuly();
    if (!zap.length) return (n.sloty || []).slice(0, 4);
    var sloty = (n.sloty || []).slice(0, 4).map(function (kam) {
      var m = modulPodle(kam);
      return (m && zapnuty(m)) ? kam : zap[0].kam;
    });
    while (sloty.length < 4) sloty.push(zap[sloty.length % zap.length].kam);
    return sloty;
  }

  /** Sloty ze starých dat. Když v liště sedí modul, který už neexistuje,
      třeba smazané stopky, rám ho nahradí prvním zapnutým a v liště pak
      stojí dvakrát totéž. Je to pozůstatek, tak se zahodí zápisem, ne
      obcházením při kreslení.
      Zapisuje se jen tehdy, když je co opravit, takže se to při běhu
      po každé změně dat nezacyklí. Patřilo by to do migrace v datech,
      jenže ta zná tvar dat, ne seznam modulů. */
  function opravSloty() {
    var ted = (D.db.nastaveni.sloty || []).slice(0, 4);
    var volne = zapnuteModuly().filter(function (m) { return ted.indexOf(m.kam) < 0; });
    var zmena = false;

    function nahradnik() {
      zmena = true;
      return (volne.shift() || D.MODULY[0]).kam;
    }

    var sloty = ted.map(function (kam) { return modulPodle(kam) ? kam : nahradnik(); });
    while (sloty.length < 4) sloty.push(nahradnik());
    if (!zmena) return;
    D.zmen(function (d) { d.nastaveni.sloty = sloty; });
  }

  var POPIS_SLOTU = ['First from the left', 'Second', 'Third', 'Fourth'];

  /** Zapnutí a vypnutí modulu. Poslední zapnutý se vypnout nedá: lišta má
      vždycky čtyři sloty a prázdná nabídka by byla slepá ulička. */
  function prepniModul(jm, prvek) {
    var zap = zapnuteModuly();
    var vypina = zap.some(function (m) { return m.jm === jm; });
    if (vypina && zap.length <= 1) {
      P.zamitni(prvek);
      Z.cvak('chyba');
      rekni('At least one module has to stay');
      return;
    }
    D.prepniModul(jm);
    // Kdo modul poprvé doopravdy přepnul, ten gesto našel a nápověda
    // na rozcestníku už svítit nemusí. Samotný vstup do úpravy nestačí:
    // podržení se vyvolá i omylem (dlouhý dotyk při rolování mřížky)
    // a jednorázová věta by zhasla navždy, aniž co stihla říct.
    if (D.db.nastaveni.naselUpravy !== true) D.nastav('naselUpravy', true);
    Z.cvak('kov');
  }

  // ============================================================
  // NABÍDKA
  //
  // Ryté značky ve dvou sloupcích. Nic tu nevystupuje, protože nabídka
  // není hromada tlačítek, ale popis desky: tady je co.
  //
  // Podržení značky přepne do úpravy. Je to stav ruky, ne stav přístroje,
  // takže odchodem z nabídky končí a nikde se neukládá.
  //
  // Klávesnice pointer události negeneruje, takže podržení má klávesovou
  // obdobu: držený Enter nebo mezerník na značce, stejných 420 ms. Krátký
  // stisk se dohraje jako ťuknutí. Stejná konvence jako u medailonu, který
  // má k podržení šipku nahoru.
  //
  // Čtečky obrazovky a spínačové ovládání posílají jediný syntetický klik
  // bez délky, takže žádné podržení nesvedou. Pro ně je na rozcestníku
  // vizuálně schované tlačítko Upravit nabídku: obyčejný klik, stejný cíl.
  // ============================================================

  var upravy = false;

  // Jak dlouho se drží, než se nabídka přepne do úpravy. Stejných 420 ms
  // jako u medailonu, aby mělo držení v celé appce jednu délku.
  var DRZENI = 420;

  function znackaModulu(m, edit) {
    var vyp = !zapnuty(m);
    var pocet = edit ? 0 : ceka(m.kam);
    var atr = edit
      ? ' data-akce="prepni" data-jm="' + esc(m.jm) + '"' +
        ' role="switch" aria-checked="' + (vyp ? 'false' : 'true') + '"'
      : ' data-go="' + esc(m.kam) + '"';
    // Řádek seznamu s ikonou, ne rytá značka v mřížce: doktrína
    // (docs/03-design.md, "Co se stalo se starými předměty") to u modulu
    // v nabídce žádá jmenovitě. Kresbu nese .q-polozka z knihovny,
    // tlačítko je jen průhledný obal se semantikou, protože build.py:236
    // hlídá opis nabídky výrazem, který žádá doslova class="mod"; podrobně
    // v komentáři u .s-nabidka .mod v 02-nabidka.html.
    // Čekající kus práce je odznak v rohu ikony (MUI Badge), stav modulu
    // v úpravě štítek vedle jména. Do 20. srpna to byla dvě malá čísla
    // u pravého horního rohu značky, tedy vlastní kresba tam, kde
    // knihovna součástku má.
    // ZÁŘ POD PRSTEM, vlna 11. Prázdná značka, kterou rozsvěcí pohyb.js
    // (nasvit) v místě dotyku; recept drží etalon.css, oddíl SKLO,
    // DRUHÁ ÚROVEŇ. Apple to na Liquid Glass popisuje doslova: "the
    // material illuminates from within, the glow starts directly
    // beneath the finger" (WWDC 2025, 219). Do vlny 11 nemělo ťuknutí
    // do řádku nabídky jiný následek než pokles krytí o pětinu.
    // Statický opis pro galerii ji nese taky, viz 02-nabidka.html.
    return '<button class="mod' + (vyp ? ' vyp' : '') + '"' + atr + '>' +
      '<span class="q-polozka klik zari"><i class="zar"></i>' +
      '<span class="znak"><span class="q-odznak">' +
      '<svg width="24" height="24" viewBox="0 0 24 24">' + m.ico + '</svg>' +
      (pocet ? '<i class="znak akcent prijel">' + (pocet > 99 ? '99+' : pocet) + '</i>' : '') +
      '</span></span>' +
      '<span class="telo"><span class="lbl">' + esc(m.jm) + '</span></span>' +
      (edit ? '<span class="akce"><span class="q-chip mala prijel' +
        (vyp ? '' : ' uspech') + '">' + (vyp ? 'Off' : 'On') + '</span></span>' : '') +
      // Linka zdola z rodiny q-reflektor (druhá vlna). Ve statickém
      // opisu 02-nabidka.html stojí táž značka, aby galerie a appka
      // ukazovaly jednu dlaždici, ne dvě.
      '<i class="q-reflektor-linka" aria-hidden="true"></i>' +
      '</span></button>';
  }

  /** Obsazení lišty do BOKU nabídky. Nabídka je mapa míst; lišta jsou
      čtyři z nich, na které se dá sáhnout bez ní. Které to jsou, se
      z mřížky značek přečíst nedá, protože ta je řadí podle modulů,
      ne podle slotů. */
  function kodListy() {
    return '<span class="lbl">In the dock</span>' +
      '<div class="list tight mt1">' +
      slotyPole().map(function (kam, i) {
        var m = modulPodle(kam);
        return '<div class="row"><span class="k">' + esc(POPIS_SLOTU[i]) + '</span>' +
          '<span class="v">' + esc(m ? m.jm : kam) + '</span></div>';
      }).join('') +
      '</div>';
  }

  /** Fronty do BOKU nabídky. Odznak v rohu značky nese číslo, tady stojí
      jménem: kolik čeká, se z dvanácti značek přečte jedině tak, že se
      projdou všechny. Prázdné fronty se nevypisují, prázdno se řekne
      větou; nula u každého modulu je dvanáct nul a žádná zpráva. */
  function kodFront() {
    var radky = zapnuteModuly().map(function (m) {
      var n = ceka(m.kam);
      if (!n) return '';
      return '<div class="row"><span class="k">' + esc(m.jm) + '</span>' +
        '<span class="v tab">' + n + '</span></div>';
    }).filter(function (x) { return x; });
    return '<span class="lbl">Waiting</span>' +
      (radky.length
        ? '<div class="list tight mt1">' + radky.join('') + '</div>'
        : '<div class="pod mt1">Nothing is waiting.</div>');
  }

  /* REFLEKTOR A ŘAZENÝ PŘÍCHOD MŘÍŽKY MODULŮ, druhá vlna.

     Kokonut UI spotlight-cards.tsx 2.0.0 (svit, linka, náklon) přes
     preview/kokonut.css a kokonut.js; motion.dev/docs/stagger, Motion
     12.23 (from: index) přes P.stagger.

     TŘÍDU DLAŽDICE NELZE NAPSAT DO ZNAČKY. build.py hledá ve statickém
     opisu doslova <button class="mod" data-go="...">, jinak se nabídka
     galerie a nabídka appky nedají porovnat; s druhou třídou v atributu
     by výraz nenašel ani jeden z osmnácti modulů. Třída se proto
     dosazuje tady, po vykreslení.

     NAVĚŠENÍ SE MUSÍ NATÁHNOUT ZNOVU. kokonut.js si na obalu drží
     příznak k1reflektor a posluchače věší na dlaždice, které v tu chvíli
     existují; kresliNabidku ale mřížku přepisuje celou (innerHTML) při
     každé změně dat, takže by po prvním překreslení nezůstal ani jeden.
     Příznak se proto sundá a navesit() se pustí na obal znovu.

     ODKUD SE MŘÍŽKA ROZJEDE. Z modulu, ze kterého se sem právě přišlo
     (app.js, predchoziModul). Krok 18 ms a strop 17 kroků, tedy týchž
     306 ms jako u žebříku nth-child ve fragmentu, jen se pořadí počítá
     od jedné dlaždice, ne od levého horního rohu. Když se přišlo
     odjinud než z modulu, zdroj je nula a mřížka se rozjede jako dřív. */
  /* Pohled, ze kterého se do nabídky přišlo. app.js si ho drží
     v predchoziModul, ale ven ho nevystrkuje (Etalon.app má arg,
     aktualni a brana, nic víc), a app.js patří v téhle vlně jinému
     staviteli. Čte se proto z adresy: jdi() zapisuje location.hash
     (app.js:1050) při každém přechodu, takže poslední hash, který není
     nabidka, JE ten modul. Bez window.addEventListener zůstane null
     a mřížka se rozjede od levého horního rohu jako dřív. */
  var predchoziPohled = null;
  if (window.addEventListener) {
    window.addEventListener('hashchange', function () {
      var ted = (location.hash || '').replace('#', '').split(':')[0];
      if (ted && ted !== 'nabidka') predchoziPohled = ted;
    });
  }

  function reflektorMrizky(el, videt) {
    var mods = p(el, 'mods');
    if (!mods) return;
    var deti = [].slice.call(mods.children);
    deti.forEach(function (m) { m.classList.add('q-reflektor-dlazdice'); });

    var odkud = 0;
    var kam = predchoziPohled;
    if (kam) {
      for (var i = 0; i < videt.length; i++) {
        if (videt[i].kam === kam) { odkud = i; break; }
      }
    }
    mods.setAttribute('data-odkud', String(odkud));
    if (typeof P.stagger === 'function') P.stagger(deti, odkud, 17, 'easeOut');

    var K = window.Etalon.kokonut;
    if (K && typeof K.navesit === 'function') {
      delete mods.dataset.k1reflektor;
      K.navesit(mods);
    }
  }

  function kresliNabidku(el) {
    var zap = zapnuteModuly();
    // Bez jediného zapnutého modulu se nabídka otevře rovnou v úpravě.
    // Jinak by na desce nebylo nic, čeho se chytit, a cesta zpátky
    // by vedla jen přes vymazání dat.
    var edit = upravy || !zap.length;
    var videt = edit ? D.MODULY : zap;

    slozeni(p(el, 'mods'), videt.map(function (m) {
      return znackaModulu(m, edit);
    }).join(''));
    reflektorMrizky(el, videt);

    // Hlavička patří úpravě, ne rozcestníku. V nabídce by nad mřížkou
    // plnou jmen stál nadpis, který říká totéž, a šestnáct modulů má
    // na řádek navíc těsno.
    ukaz(el, 'hlavicka', edit);
    // Prázdno a nápověda sedí ve stejném řádku pod hlavičkou a nikdy
    // nesvítí obě: kdo vypnul všechno, potřebuje slyšet, jak si to vrátit,
    // ne jak se to vypíná.
    // Nápověda gesta svítí na rozcestníku, ne až v úpravě, protože podržení
    // značky se jinak objevit nedá: nápověda, která se ukáže až tomu, kdo
    // gesto našel, by na objevitelnost nebyla lék, ale kruh. Jenže trvalý
    // tutoriál je výplň, tak věta zhasne, jakmile člověk poprvé doopravdy
    // přepne modul (naselUpravy, zapisuje prepniModul): samotný vstup do
    // úpravy nestačí, ten se dá vyvolat i omylem a věta by zhasla dřív,
    // než co řekla. V úpravě je to popis stavu, ten svítí vždycky.
    ukaz(el, 'prazdno', !zap.length);
    pis(el, 'napoveda', edit
      ? 'A tap switches the module on and off.'
      : 'Hold a row to switch modules on and off.');
    ukaz(el, 'napoveda', !!zap.length &&
      (edit || D.db.nastaveni.naselUpravy !== true));
    // Páčka Den a Noc vedle nápovědy. Stejná jediná cesta stavu jako
    // v Settings: čte stavPacky, píše prehodPacku a skinPodleSystemu,
    // takže se popisky obou míst nemají jak rozjet. Kreslí se při
    // každém vykreslení, protože skin může mezitím přehodit systém.
    var packa = el.querySelector('[data-akce="packa"][data-klic="tma"]');
    if (packa) packa.setAttribute('aria-checked', stavPacky('tma') ? 'true' : 'false');
    pis(el, 'skinPopis', stavPacky('auto') ? 'follows the system' : 'set by hand');
    // Slunce v tlačítku pramene skinu (q-btn.skin) čte data-skin: den
    // nebo noc. Kresba je v knihovna.css, tady jen stav, aby se dvě
    // podoby téhož ovladače nemohly rozejít.
    var pramen = el.querySelector('.q-btn.skin[data-akce="auto"]');
    if (pramen) pramen.setAttribute('data-skin', stavPacky('tma') ? 'noc' : 'den');

    /* ÚČET V HARMONICE PŘÍSTROJ, druhá vlna (Kokonut UI
       user-account-menu.tsx, q-ucet). Jméno je z dat (kdo sedí
       u přístroje), adresa od Supabase přes Etalon.ucet; když se nikdo
       nepřihlásil, stojí místo adresy věta, ne prázdno: prázdný řádek
       vypadá jako nenačtený, kdežto věta je odpověď. Iniciála je pro
       oči a odečítač ji přeskočí, jméno stojí vedle ní celé. */
    var jmeno = D.jmenoCloveka(D.ja()) || 'At the device';
    pis(el, 'ucetJmeno', jmeno);
    pis(el, 'ucetIni', jmeno.charAt(0).toUpperCase());
    var u = window.Etalon.ucet;
    var kdo = (u && typeof u.kdo === 'function') ? u.kdo() : null;
    pis(el, 'ucetMail', (kdo && kdo.mail) ? kdo.mail : 'not signed in');
    // Cesta do úpravy pro toho, kdo podržení nesvede: čtečky a spínače
    // posílají jen prostý klik. Tlačítko je vizuálně schované a v úpravě
    // zhasne, protože už není kam vést.
    ukaz(el, 'uprava', !edit);

    // BOK nabídky. Kreslí se i v úpravě: obsazení lišty se úpravou mění
    // (vypnutý modul ze slotu vypadne) a fronty se nemění vůbec.
    slozeni(p(el, 'nabidkaLista'), kodListy());
    slozeni(p(el, 'nabidkaFronty'), kodFront());
  }

  function konecUprav(el) {
    if (!upravy) return;
    upravy = false;
    var a = A();
    if (a && a.aktualni === 'nabidka') kresliNabidku(el);
  }

  /* SOUKROMÍ. Obrazovka bez vlastního modulu: text je celý ve značkách
     (43-soukromi.html) a nic se do něj nepočítá. Modul tu je od druhé
     vlny kvůli jediné věci, kterou značka udělat neumí, tedy nadpisu po
     slovech (motion.dev/docs/stagger, Motion 12.23; P.slova rozseká
     text na .q-slovo a rozdá jim --i). Bydlí v 50-system.js, protože
     Soukromí patří v sestavení do skupiny Frame, kterou tenhle soubor
     obsluhuje celou (První spuštění, Data, Nastavení).

     Dvě slova krát 32 ms plus 225 dá 289 ms, pod stropem 420. P.slova
     si drží dataset.slova s posledním textem, takže druhé vykreslení
     nedělá nic, a nadpis delší než řádka a půl přeskočí sama. */
  O.soukromi = {
    kresli: function (el) {
      var nadpis = p(el, 'soukrNadpis');
      if (nadpis && typeof P.slova === 'function') P.slova(nadpis);
    }
  };

  O.nabidka = {
    sestav: function (el) {
      var mrizka = p(el, 'mods');
      var casovac = null;
      var drzeno = false;
      var klavesa = false;
      var x0 = 0, y0 = 0;

      // PRŮBĚH PODRŽENÍ, vlna 11. Do téhle vlny se na řádku nedělo po
      // celých 420 ms nic a pak se najednou přepnula celá obrazovka,
      // ačkoli medailon průběh držení kreslí od začátku
      // (pohyb.css, .medallion.drzi::before). Byla to jediná dvě
      // podržení v appce a každé se chovalo jinak. Třída .drzi na řádku
      // pouští naplnění dráhy zleva doprava; kresbu drží styl
      // rozcestníku (02-nabidka.html, oddíl PRŮBĚH PODRŽENÍ).
      //
      // DRŽÍ SE JEN JEDEN ŘÁDEK. Odkaz se pamatuje, aby se třída sundala
      // z toho, na kterém opravdu je: hledání přes celý dokument by po
      // překreslení mřížky sáhlo do prázdna a naplněná dráha by na
      // starém řádku zůstala viset.
      var drzenyRadek = null;

      function pust() {
        clearTimeout(casovac);
        if (drzenyRadek) { drzenyRadek.classList.remove('drzi'); drzenyRadek = null; }
      }

      function zacniUpravy(kam) {
        upravy = true;
        // naselUpravy se tu nezapisuje. Vstup do úpravy může být omyl
        // (dlouhý dotyk při rolování) a nápověda gesta smí zhasnout až
        // po prvním skutečném přepnutí modulu, viz prepniModul.
        Z.cvak('mechanika');
        kresliNabidku(el);
        // Překreslení zahodilo značku, na které stál fokus. Klávesnici se
        // musí vrátit na tutéž značku, teď už jako přepínač, jinak fokus
        // spadne na tělo stránky a keyup nedoletí.
        var m = kam ? modulPodle(kam) : null;
        var novy = m && mrizka.querySelector('[data-jm="' + m.jm + '"]');
        if (novy) novy.focus();
      }

      if (mrizka) {
        mrizka.addEventListener('pointerdown', function (e) {
          // Nový stisk vždycky zruší minulé podržení. Když se mřížka
          // překreslila ještě pod prstem, kliknutí za podržením nemusí
          // vůbec přijít a příznak by jinak zůstal viset a snědl by
          // první opravdové ťuknutí.
          drzeno = false;
          pust();
          var radek = e.target.closest('.mod');
          if (!radek || upravy) return;
          drzenyRadek = radek;
          radek.classList.add('drzi');
          x0 = e.clientX;
          y0 = e.clientY;
          // Podržení končí puštěním a to přijde ještě jako kliknutí,
          // tak se před vstupem do úpravy zvedne příznak drzeno.
          casovac = setTimeout(function () {
            drzeno = true;
            zacniUpravy(null);
          }, DRZENI);
        });

        // Rolování prstem po nabídce není podržení. Deset bodů je práh,
        // pod kterým se ruka jen chvěje.
        mrizka.addEventListener('pointermove', function (e) {
          if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) pust();
        });
        mrizka.addEventListener('pointerup', pust);
        mrizka.addEventListener('pointercancel', pust);

        // Podržení končí puštěním, a to prohlížeč pošle ještě jako kliknutí.
        // Kdyby prošlo dál, otevřelo by modul, který se právě vypínal.
        mrizka.addEventListener('click', function (e) {
          if (!drzeno) return;
          drzeno = false;
          e.preventDefault();
          e.stopPropagation();
        }, true);

        // Podržení na dotykovém displeji jinak vyvolá systémovou nabídku.
        mrizka.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        // Klávesová obdoba podržení. Enter i mezerník by značku nativně
        // ťukly hned (Enter dokonce opakovaně, dokud se drží), takže se
        // obojí zadrží a krátký stisk se dohraje až na keyup. Čerstvý
        // stisk v úpravě se nezadržuje: značky jsou přepínače a nativní
        // klik je přesně to, co mají dělat. Jeho auto-repeat ale ano,
        // viz níž.
        mrizka.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          // Držení trvá až do keyup, i když mezitím začala úprava. Enter
          // klika na každý auto-repeat keydownu, takže repeat, který by
          // prošel, by nativním klikem vypnul modul, na kterém se zrovna
          // drží. Dokud tedy visí klavesa, zadržuje se všechno; nový
          // stisk bez repeat při visícím příznaku znamená ztracený keyup,
          // tak se příznak srovná a stisk se vezme jako čerstvý.
          if (klavesa) {
            e.preventDefault();
            if (e.repeat) return;
            klavesa = false;
            pust();
          }
          // V úpravě projde jen první stisk, auto-repeat se zadržuje
          // i tady: Enter klika na KAŽDÉ opakování keydownu, takže
          // držený Enter by modul pod fokusem mnohokrát za sekundu
          // zapínal a vypínal, pokaždé s překreslením mřížky, obnovou
          // fokusu a kovovým cvaknutím.
          if (upravy) {
            if (e.repeat) e.preventDefault();
            return;
          }
          var b = e.target.closest('.mod');
          if (!b) return;
          e.preventDefault();
          if (e.repeat) return;
          klavesa = true;
          drzeno = false;
          pust();
          var kam = b.dataset.go;
          casovac = setTimeout(function () {
            drzeno = true;
            zacniUpravy(kam);
          }, DRZENI);
        });

        mrizka.addEventListener('keyup', function (e) {
          if (!klavesa) return;
          if (e.key !== 'Enter' && e.key !== ' ') return;
          klavesa = false;
          pust();
          // Puštění po vstupu do úpravy není ťuknutí, jinak by se modul,
          // na kterém se drželo, hned přepnul.
          if (drzeno) { drzeno = false; return; }
          var b = e.target.closest('.mod');
          if (b) b.click();
        });
      }

      // Úprava končí, jakmile prst sáhne jinam než na značku. Chová se to
      // jako víko, které spadne, když ho člověk pustí a jde dělat něco
      // jiného. Odchyt je v zachytávací fázi, tedy dřív, než rám odejde
      // na jinou obrazovku.
      document.addEventListener('click', function (e) {
        // Kliknutí, které vzniklo z podržení, se nepočítá: úprava zrovna
        // začala a hned by zase skončila.
        if (!upravy || drzeno || e.target.closest('.mod')) return;
        konecUprav(el);
      }, true);

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'prepni') {
          prepniModul(b.dataset.jm, b);
          // Přepnutí překreslilo mřížku a přepínač pod fokusem zanikl.
          // Fokus se musí vrátit na tutéž značku, jinak by se klávesnicí
          // po každém jednom přepnutí tabulátorovalo znovu od začátku
          // obrazovky. Stejný vzor jako v zacniUpravy.
          var novy = mrizka && mrizka.querySelector('[data-jm="' + b.dataset.jm + '"]');
          if (novy) novy.focus();
          return;
        }
        if (b.dataset.akce === 'uprava') {
          // Klik bez měřené délky, pro čtečky a spínačové ovládání.
          zacniUpravy(null);
          // Tlačítko se vstupem do úpravy schovalo, tak fokus přejde na
          // první přepínač v mřížce, ať je odkud pokračovat.
          var prvni = mrizka && mrizka.querySelector('.mod');
          if (prvni) prvni.focus();
          return;
        }
        if (b.dataset.akce === 'hotovo') { Z.cvak('guma'); konecUprav(el); return; }
        // Páčka skinu a její popisek. Delegují na tytéž funkce jako
        // v Settings; překreslení přijde samo, zápis jde přes D.nastav
        // a na té visí prekresli() rámu.
        if (b.dataset.akce === 'packa') { prehodPacku(b); return; }
        if (b.dataset.akce === 'auto') skinPodleSystemu();
      });

      // Dlouhé podržení páčky = zpátky pod systém, viz navazDrzeniSkinu.
      navazDrzeniSkinu(el);
    },

    kresli: kresliNabidku
  };

  // ============================================================
  // NASTAVENÍ
  //
  // Páčky, které se opravdu projeví. Každá cvakne kovem, protože to je
  // jediná věc v appce, která se fyzicky přehazuje.
  //
  // Skin drží jediná páčka. Dokud se jí nesáhne, jde podle systému a stojí
  // to v popisku vedle ní. Přehození polohu zamkne ručně, ťuknutí na popisek
  // ji vrátí pod systém. Dvě páčky na jednu věc by znamenaly, že se jedna
  // z nich musí přebíjet, a to na panelu přístroje nedává smysl.
  //
  // Ovládání skinu jsou od backlogu 7 tři: páčka tady v Settings, páčka
  // na rozcestníku pod medailonem a řádek Skin v patě boku na stole.
  // Doktrína jedné páčky tím neumírá, protože stav i zápis drží jediná
  // cesta: všechno čte stavPacky() a píše přes prehodPacku() nebo
  // skinPodleSystemu(), takže se tři ovládání nemají jak rozjet. Tři
  // polohy do jedné kolébky se necpou dál, viz odstavec výš. Druhá
  // cesta zpátky pod systém je dlouhé podržení kterékoli páčky skinu,
  // viz navazDrzeniSkinu níž.
  // ============================================================

  function skinNoci() { return document.body.classList.contains('skin-noc'); }

  function stavPacky(klic) {
    var n = D.db.nastaveni;
    if (klic === 'auto') return n.skin !== 'skin-den' && n.skin !== 'skin-noc';
    if (klic === 'tma') return skinNoci();
    if (klic === 'svetlo') return n.svetlo !== false;
    // POVRCH, tedy volba mezi dvěma vzhledy: zapnuto je Liquid Glass,
    // vypnuto bílý 3D skeuomorfismus. V datech se pořád ukládá klíč
    // plochy ve starém smyslu (true = sklo vypnuté), protože na třídu
    // body.plochy se jmenovitě vážou brány projdi.js, kompozice.js a
    // stul.js a přejmenovat se nedá; obrácení směru tedy dělá jedině
    // tahle řádka. Staré instalace s plochým režimem zapnutým
    // (plochy: true) tak dostanou skeuomorfismus, tedy druhý vzhled
    // místo prvního, což je přesně ta poloha, kterou si vybraly.
    if (klic === 'plochy') return n.plochy !== true;
    return n[klic] === true;
  }

  /** Zpátky pod systém. Chodí se sem ťuknutím na popisek páčky skinu,
      tedy tam, kde je i napsáno, že přístroj systém zrovna sleduje. */
  function skinPodleSystemu() {
    if (stavPacky('auto')) { rekni('Skin already follows the system'); return; }
    D.nastav('skin', 'auto');
    var a = A();
    if (a) a.nastavRezimy();
    // Zápis výš překreslil obrazovku ještě nad starou třídou na body,
    // takže by poloha páčky a popisky Den a Noc zůstaly o krok pozadu.
    // Po nasazení režimů se kreslí znovu, teď už pravda.
    projev();
    Z.cvak('kov');
    rekni('Skin follows the system');
  }

  /** Dlouhé podržení páčky skinu vrátí skin pod systém. Druhá cesta
      vedle ťuknutí na popisek, protože popisek je drobný cíl a na
      rozcestníku nemusí být zrovna vidět. Stejných 420 ms jako každé
      držení v appce a stejný idiom jako podržení značky v nabídce:
      časovač od pointerdown, pohyb nebo puštění ho zruší a kliknutí,
      které z podržení vzniklo, se spolkne, jinak by hned zase zamklo
      skin, který se právě odemkl. Žádný nový stav nevzniká, volá se
      skinPodleSystemu. Naváže se na celou obrazovku, páčka se hledá
      selektorem, takže přežije každé překreslení. */
  function navazDrzeniSkinu(el) {
    var PACKA = '[data-akce="packa"][data-klic="tma"]';
    var casovac = null;
    var drzeno = false;
    var x0 = 0, y0 = 0;
    function pust() { clearTimeout(casovac); }
    el.addEventListener('pointerdown', function (e) {
      drzeno = false;
      pust();
      if (!e.target.closest(PACKA)) return;
      x0 = e.clientX;
      y0 = e.clientY;
      casovac = setTimeout(function () {
        drzeno = true;
        skinPodleSystemu();
      }, DRZENI);
    });
    el.addEventListener('pointermove', function (e) {
      if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) pust();
    });
    el.addEventListener('pointerup', pust);
    el.addEventListener('pointercancel', pust);
    el.addEventListener('click', function (e) {
      if (!drzeno || !e.target.closest(PACKA)) return;
      drzeno = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    // Podržení na dotykovém displeji jinak vyvolá systémovou nabídku.
    el.addEventListener('contextmenu', function (e) {
      if (e.target.closest(PACKA)) e.preventDefault();
    });
  }

  function prehodPacku(b) {
    var klic = b.dataset.klic;
    var byl = stavPacky(klic);
    var a = A();

    if (klic === 'tma') {
      // Ruční poloha zamkne skin. Že se tím opustilo sledování systému,
      // se musí říct, jinak by se cesta zpátky hledala v systému.
      var slo = stavPacky('auto');
      if (a) a.skin(byl ? 'skin-den' : 'skin-noc');
      if (slo) rekni('Skin set by hand, the label puts it back under the system');
    } else if (klic === 'svetlo') {
      D.nastav('svetlo', !byl);
      // iOS se na náklon ptá a odpoví jen na dotaz z doteku, takže
      // povolení může přijít jedině odsud, z přehození páčky.
      if (byl) P.svetlo(false); else P.povolNaklon();
    } else if (klic === 'zvuk') {
      D.nastav('zvuk', !byl);
      // Nejdřív se zvuk pustí, teprve pak cvakne. Kdyby to bylo obráceně,
      // páčka, která zvuk zapíná, by jako jediná zůstala němá.
      Z.nastavZvuk(!byl);
    } else if (klic === 'plochy') {
      // byl je poloha přepínače, tedy stav SKLA; do dat se ukládá
      // TAŽ poloha, protože klíč plochy nese obrácený význam
      // (true = sklo vypnuté), viz stavPacky. Přehození se musí
      // projevit hned: oba vzhledy čte třída na body.
      D.nastav('plochy', byl);
      if (a) a.nastavRezimy();
      // Přepnutí vzhledu se musí říct nahlas. Skeuomorfismus je celý
      // druhý materiál a ne vypnuté sklo, takže věta "Liquid glass
      // off" by o půlce rozsahu mlčela; hláska proto jmenuje vzhled,
      // který je od téhle chvíle nasazený.
      rekni(byl ? 'Skeuomorphic surface' : 'Liquid glass surface');
    } else {
      D.nastav(klic, !byl);
      if (klic === 'mikrofon' && !byl) rekni('The app asks for the microphone at the first note');
      if (klic === 'zamek') rekni(byl ? 'Lock off' : 'Locks on the next open');
    }

    Z.cvak('kov');
  }

  // Meze hodnot. Nejsou to formality: zapsaná nula se počítá dál a projde
  // až do runwaye, takže pole musí říct, co ještě vezme.
  //
  // Zůstatek a odběr smí být nula. U zůstatku to není hodnota, ale
  // nevyplněno, a tak se to i kreslí. Nula odběru je poctivá odpověď
  // pro toho, kdo si zatím nic nebere.
  //
  // Limit DPH má pole v šuplíku Sazby. Mění se se zákonem, jenže změna
  // osiva se existujících instalací nedotkne a migrace neumí odlišit
  // zastaralou hodnotu od vědomé volby. Opravit to tedy musí člověk,
  // a právě proto má mít po ruce pole, ne chirurgii JSONu přes export
  // v Data: návod (bod 5) káže limit jednou za rok zkontrolovat proti
  // zákonu.
  //
  // Vedle limitu stávalo pole Týdenní strop, tedy kolik hodin týdně
  // je ještě únosné. Odešlo s evidencí hodin a s ním i hodnota
  // nastaveni.tydenniStrop, kterou z uložených dat maže migrace 10.
  // Nad ním stávala hodinovka s mezemi 1 az 1 000 000. Tu škrtl David
  // 20. srpna: po škrtu hodin z ní nepočítalo nic, takže tu meze
  // hlídaly číslo, které nikam nešlo. Z dat ji maže migrace 11.
  var POLE = {
    zustatek: { min: 0, max: 1000000000 },
    osobniOdber: { min: 0, max: 1000000 },
    pausalniDan: { min: 0, max: 200000 },
    rezerva: { min: 0, max: 90 },
    limitDPH: { min: 1, max: 100000000 }
  };

  function odmitni(el, pole) {
    // Zamítnutí, ne tichá oprava. Přístroj musí říct, že hodnotu nevzal.
    P.zamitni(pole);
    Z.cvak('chyba');
    // Zamítnuté pole se musí i opustit. Textová pole sem chodí už
    // opuštěná, protože change přijde až po blur, jenže nativní kalendář
    // ohlásí vybraný den hned a zůstane zaostřený. Zaostřenému poli se
    // doPole vyhýbá, takže by v něm vyprázdnění zůstalo, a při dalším
    // opuštění by prohlížeč ohlásil další change, tentokrát s prázdnou
    // hodnotou: zamítnutý budoucí den by tím smazal ten uložený.
    // Blur je dřív než vyprázdnění schválně, aby z něj nevyšel druhý
    // change ještě se zamítnutým textem.
    if (document.activeElement === pole) pole.blur();
    pole.value = '';
    kresliNastaveni(el);
  }

  /** Psaný zápis data z drážky: "8/5/2026", tedy měsíc, den, rok.
      Appka jde celá anglicky (docs/20-upgrade.md, rozhodnutí 5), a měsíc
      první je anglické pořadí; do 21. srpna tu bylo české, tedy den první.
      Číselný tvar, ne "Aug 5, 2026": tohle je jediné datum v appce, které
      se PÍŠE, a psát jméno měsíce na telefonní číselné klávesnici nejde.
      Čtený tvar drží D.datum() a ten jméno měsíce má.
      Oddělovač je celý nepovinný a je jedno jaký: lomítko, tečka, čárka,
      mezera, nic. Volnost tu není pohodlí, je to podmínka, aby se datum
      dalo zapsat na telefonu. Pole má inputmode="decimal", takže číselná
      klávesnice nabízí oddělovač desetin, jenže ten je podle jazyka
      telefonu jednou tečka a jednou čárka a mezeru nemá ani jedna.
      Platí tedy "8/5/2026", "8 5 2026", "8,5,2026", "8.5.2026"
      i slité "852026". Slitý zápis se čte hladově, nejdřív dvouciferný
      měsíc: "1122026" je 11. den dvanáctého měsíce 2026, kdo myslí
      1. prosinec, zapíše měsíc s nulou "01122026". Oddělovače se při
      psaní schválně nedoplňují: dokud není dopsaný rok, nedá se poznat,
      jestli "148" je 14. měsíc (tedy nesmysl) nebo 1. a 4., a průběžná
      domněnka by lhala. Po uložení se pole překreslí na tvar s lomítky,
      takže je hned vidět, jak přístroj zápis přečetl. Vrací den
      YYYY-MM-DD, prázdný řetězec pro prázdné pole a null pro zápis,
      který dnem není: 2/31 se neopraví tiše, zamítne se nahlas jako
      každá jiná nevzatá hodnota. */
  function ctiPsanyDen(s) {
    var t = String(s || '').trim();
    if (!t) return '';
    var m = t.match(/^(\d{1,2})\s*[.,\/]?\s*(\d{1,2})\s*[.,\/]?\s*(\d{4})\s*\.?$/);
    if (!m) return null;
    var d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
    if (d.getFullYear() !== Number(m[3]) || d.getMonth() !== Number(m[1]) - 1 ||
        d.getDate() !== Number(m[2])) return null;
    return D.den(d);
  }

  /** Den do drážky, psaný a s rokem: 8/5/2026. Bez roku by loňský
      zůstatek vypadal jako letošní. */
  function psanyDen(s) {
    if (!s) return '';
    var d = D.zDne(s);
    return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
  }

  /** Klíč ke kalendáři: otevře nativní výběr dne, který leží v drážce
      opticky schovaný. Schované pole má pointer-events: none, takže
      samo o sobě vede jedině tabulátor a čtečka, a člověk s telefonem
      by se do systémového kalendáře nedostal. Zaostřením se pole podle
      etalon.css vyklopí přes drážku a je vidět celé; showPicker() pak
      vytáhne systémový výběr rovnou, kde ho prohlížeč umí. Kde neumí,
      zůstane vyklopené pole, do kterého se dá ťukat, takže cesta
      prstem vede vždycky. Volá se z ťuknutí, jinak by showPicker()
      spadl na chybějící gesto. */
  function otevriKalendar(b) {
    var k = b.parentNode && b.parentNode.querySelector('.kalendar');
    if (!k) return;
    Z.cvak('guma');
    k.focus();
    if (k.showPicker) { try { k.showPicker(); } catch (e) {} }
  }

  /** Den, ke kterému zůstatek platí. Není to číslo, tak jde vedle mezí.
      Prázdné pole datum smaže, budoucí den se nebere: účet se nedá
      odečíst dopředu. Sem tečou obě pole, drážka i nativní kalendář,
      takže se po zápisu obě překreslí na týž den. */
  function ulozDen(el, pole, v) {
    if (v === null || (v && !(D.zDne(v) <= D.dnes()))) { odmitni(el, pole); return; }
    D.nastav('zustatekKdy', v);
    Z.cvak('tik');
    projev();
  }

  function ulozHodnotu(el, pole) {
    var klic = pole.dataset.pole;
    if (klic === 'zustatekKdy') { ulozDen(el, pole, ctiPsanyDen(pole.value)); return; }
    if (klic === 'zustatekKdyKalendar') { ulozDen(el, pole, String(pole.value || '')); return; }
    if (klic.indexOf(CENIK) === 0) { ulozCenu(el, pole, klic.slice(CENIK.length)); return; }
    if (klic.indexOf(GH) === 0) { ulozGh(el, pole, klic.slice(GH.length)); return; }
    // Připojení k LAutomation. Textové hodnoty, ne čísla, takže míří
    // svou cestou dřív, než se pole ptá na meze čísel.
    if (klic === 'lauUrl' || klic === 'lauKey') { ulozLau(el, pole, klic); return; }
    var mez = POLE[klic];
    if (!mez) return;
    // Vymazaný zůstatek je odpověď, ne chyba: nevím, kolik mám. Nula se
    // kreslí jako prázdno, takže se pole vrátí přesně tam, kde bylo.
    if (klic === 'zustatek' && !String(pole.value).trim()) {
      D.nastav('zustatek', 0);
      D.nastav('zustatekKdy', '');
      Z.cvak('tik');
      projev();
      return;
    }
    var n = cisloZPole(pole);
    if (!(n >= mez.min && n <= mez.max)) { odmitni(el, pole); return; }
    D.nastav(klic, Math.round(n));
    // Přepsaný zůstatek je čerstvé odečtení z účtu, tak se datum posune
    // na dnešek. Když platí k jinému dni, přepíše se pod tím.
    if (klic === 'zustatek') D.nastav('zustatekKdy', D.den(D.dnes()));
    Z.cvak('tik');
    projev();
  }

  // ============================================================
  // CENÍK
  //
  // Ceny "od" podle typu práce. Appka je zná jen odsud, a je to podklad
  // pro nález R13, tedy slevu proti vlastnímu ceníku. Ceník patří do
  // nastavení, ne do kódu, protože se hýbe rychleji než appka.
  //
  // Klíč pole je cenik:Typ, aby zápis i Enter jely stejnou cestou jako
  // ostatní hodnoty. Kvůli šesti řádkům nemá smysl mít druhý obsluhovač,
  // který se za půl roku rozejde s prvním.
  // ============================================================

  var CENIK = 'cenik:';
  var CENIK_MAX = 10000000;

  function ulozCenu(el, pole, typ) {
    var prazdne = !String(pole.value).trim();
    var n = cisloZPole(pole);
    // Prázdný řádek je odpověď, ne chyba: tenhle typ práce cenu "od"
    // nemá a R13 ho má nechat být.
    if (!prazdne && !(n >= 0 && n <= CENIK_MAX)) { odmitni(el, pole); return; }
    // Ceník se doplňuje, ne přepisuje. Kdyby se zapsal celý z obrazovky,
    // zmizel by z něj typ práce, na který zrovna není řádek.
    var cenik = {};
    var stary = D.db.nastaveni.cenik || {};
    Object.keys(stary).forEach(function (k) { cenik[k] = stary[k]; });
    cenik[typ] = prazdne ? 0 : Math.round(n);
    D.nastav('cenik', cenik);
    Z.cvak('tik');
    projev();
  }

  /** Ceník do polí. Nula se kreslí jako prázdno, protože to není cena,
      ale odpověď "tenhle typ cenu od nemá". Popisek zavřené zásuvky
      nese cenu webu: je to nejčastější typ práce a zároveň je na první
      pohled vidět, jestli je ceník vůbec vyplněný. */
  function kresliCenik(el, n) {
    var cenik = n.cenik || {};
    var vyplneno = 0;
    el.querySelectorAll('[data-pole^="' + CENIK + '"]').forEach(function (pole) {
      var typ = pole.dataset.pole.slice(CENIK.length);
      var cena = cenik[typ] || 0;
      if (cena) vyplneno++;
      doPole(el, pole.dataset.pole, cena ? D.cislo(cena) : '');
    });
    pis(el, 'cenikPopis', cenik.Web
      ? 'Price list, web from ' + D.cislo(cenik.Web) + ' Kč'
      : (vyplneno ? 'Price list, ' + D.kusy(vyplneno, 'price')
                  : 'Price list, empty'));
  }

  /** Daňový režim. Dvě polohy, protože paušální daň a zálohy jsou dvě
      různé věci: pevná částka měsíčně proti procentu z příjmu. Vidět
      je vždycky jen ta jedna, dohromady by z odtoku vyšel nesmysl. */
  /** Daňový režim. Je to volba jednoho ze dvou, ne přepínač: paušální
      daň je pevná částka měsíčně, zálohy jsou procento z příjmu, a
      dohromady nedávají smysl. Do 20. srpna to byla jedna páčka, která
      tvrdila, že se dá vypnout, ačkoliv vypnutá páčka žádný třetí režim
      neznamenala; od téhle chvíle jsou to dvě kolečka (MUI Radio).

      Ťuknutí na už vybrané kolečko nic nemění a nic nehlásí. Volba, která
      už platí, není chyba, jen se nemá co stát. */
  function prehodRezim(b) {
    var chce = b && b.dataset.rezim === 'zalohy' ? 'zalohy' : 'pausalni';
    if (D.db.nastaveni.danovyRezim === chce) return;
    D.nastav('danovyRezim', chce);
    Z.cvak('kov');
    projev();
  }

  // ============================================================
  // LIDÉ
  //
  // Dvě věci na jednom řádku, protože obě odpovídají na otázku o témž
  // člověku: kdo sedí u přístroje, a jak se ten člověk jmenuje na
  // GitHubu. Druhé pole je jediná cesta, jak se v appce dá zapnout
  // půlka z docs/15: bez něj Board u společné části ukáže holé
  // přihlašovací jméno a Report oddíl s commity vůbec nenakreslí,
  // protože nemá koho spárovat.
  //
  // Prázdné pole je platný stav a je to stav výchozí. Znamená, že ten
  // člověk GitHub nemá, a v části z GitHubu prostě nefiguruje. Nic se
  // tím nikam neodesílá: appka soubor /tym.json jenom čte, tok je
  // jednosměrný dovnitř.
  //
  // Klíč pole je gh:id, stejnou cestou jako cenik:Typ. Kvůli třem
  // řádkům nemá smysl mít druhý obsluhovač, který se za půl roku
  // rozejde s prvním.
  // ============================================================

  var GH = 'gh:';

  /** Lidé v přístroji. Páčka na řádek, jako u modulů, ale vzájemně
      výlučné: u přístroje sedí právě jeden člověk. Přehodit se dá jen
      páčka, která je dole, zhasnout tu svítící nejde, protože přístroj
      bez profilu není stav, do kterého by se dalo dojít.

      Řádek nese zobrazované jméno, páčka vnitřní id. Kdyby se
      přejmenováním člověka měnilo i to, co stojí v datech, zůstal by
      v poli kdo viset mrtvý řetězec, přesně jako u vypnutých modulů
      v nastaveni.vypnute.

      Zapsané jméno na GitHubu ve značkách schválně nestojí, i když ho
      řádek nese. Složení se přepisuje jen při změně kódu, takže by se
      pole přepsalo pod rukou pokaždé, když se v přístroji hne cokoli
      jiného. Hodnotu tam dosadí kresliLidi() přes doPole(). */
  function radkyLidi() {
    var kdo = D.ja();
    return D.lide().map(function (c) {
      var on = c.id === kdo;
      var jm = c.jm || String(c.id);
      // U přístroje sedí právě jeden člověk, takže je to výběr jednoho
      // ze tří, ne tři nezávislé přepínače: kolečko (MUI Radio), ne páčka.
      // Páčka to tvrdila celou dobu špatně a poslední zapnutá se stejně
      // nedala vypnout, viz prepniJa.
      return '<div class="row packa">' +
        '<label class="q-volba"><button class="q-radio" role="radio"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '"' +
        ' data-akce="ja" data-kdo="' + esc(c.id) + '"' +
        ' aria-label="' + esc(jm) + ' at the device"><i class="znak"></i></button>' +
        '</label>' +
        // JMÉNO JE TLAČÍTKO, druhá vlna. Do téhle vlny byl jméno prostý
        // span uvnitř <label>, takže ťuknutí na něj přehodilo kolečko,
        // a přejmenovat člověka nešlo z appky vůbec: seznam lidí
        // vzniká v data.js (vychoziLide) a jediná cesta ke jménu vedla
        // přes zálohu, ruční úpravu JSONu a import. Tlačítko otevře
        // plachtu s volbou podobizny a jménem (q-podobizna-volba).
        // Radiové kolečko vedle zůstává na to, kdo sedí u přístroje;
        // dvě různé otázky, dva ovladače.
        '<button class="jmeno tuk" type="button" data-akce="upravCloveka"' +
        ' data-kdo="' + esc(c.id) + '">' + esc(jm) + '</button>' +
        '<span class="v"><input class="psaci hodnota" type="text"' +
        ' data-pole="' + esc(GH + c.id) + '" maxlength="39"' +
        ' autocomplete="off" autocapitalize="off" spellcheck="false"' +
        ' placeholder="GitHub"' +
        ' aria-label="GitHub name, ' + esc(jm) + '"></span></div>';
    }).join('');
  }

  /** Zápis jména na GitHubu. Co GitHub jako jméno nedovolí, ostrouhá
      data.js, a do pole se hned vrátí přesně to, co se uložilo: dvě
      různá jména, jedno na displeji a druhé v datech, by znamenala, že
      přístroj ukazuje něco jiného, než čím počítá.

      Vymazané pole se ukládá taky. Je to odpověď "tenhle člověk GitHub
      nemá", ne nevyplněný formulář, a musí jít vzít zpátky. */
  function ulozGh(el, pole, id) {
    var zadane = String(pole.value).trim();
    var c = D.nastavGh(id, zadane);
    if (!c) {
      // Dvě příčiny a poznají se z dat: buď ten člověk ze seznamu
      // zmizel, nebo jméno už patří někomu jinému. Druhá se musí říct
      // nahlas, protože z prázdného pole by nebylo poznat, co se stalo.
      odmitni(el, pole);
      if (D.clovek(id)) rekni('Someone already has that GitHub name');
      return;
    }
    pole.value = c.gh || '';
    Z.cvak('tik');
    // Sesazení s GitHubem se projeví na Boardu a v Reportu, tedy jinde,
    // než kde se zapsalo. Bez překreslení by se změna ukázala až po
    // příštím otevření appky.
    projev();
    if (c.gh !== zadane) rekni(c.gh ? 'Saved as ' + c.gh : 'No GitHub');
  }

  /** Lidé na displej. Popisek zavřené zásuvky nese to, kdo u přístroje
      sedí, protože kvůli téhle jedné odpovědi by se jinak muselo
      otevírat. Jméno na GitHubu tam nepatří: je to údaj, který se
      nastaví jednou a pak se na něj nekouká. */
  function kresliLidi(el) {
    pis(el, 'lidePopis', 'People, ' + D.jmenoCloveka(D.ja()) + ' at the device');
    slozeni(p(el, 'lide'), radkyLidi());
    D.lide().forEach(function (c) {
      if (c && c.id) doPole(el, GH + c.id, c.gh || '');
    });
  }

  /* PLACHTA S VOLBOU PODOBIZNY, druhá vlna (Kokonut UI
     avatar-picker.tsx 2.0.0, přeneseno do kokonut.css a kokonut.js jako
     q-podobizna-volba).

     Jeviště 96 bodů, ne 160 z předlohy: na stole leží Nastavení v ČELE
     vedle boků a 160 by z dráhy 270 udělalo skoro polovinu. Prstenec
     vybraného náhledu je outline 2 body, ne stín (elevace.js počítá
     recepty a Surface má strop 2). Jméno do 20 znaků s počítadlem:
     delší se do řádku boku nevejde.

     PLACHTU MUSÍ NAVĚSIT VOLAJÍCÍ. app.js volá kokonut.navesit po
     každém vykresli(pohled), tedy nad obrazovkou, ne nad vysunutou
     plochou; soucastky.js si přidané uzly hlídá MutationObserverem,
     kokonut.js ne. Bez tohohle volání by se formulář nakreslil, ale
     náhledy by nepřepínaly a odeslání by nevystřelilo událost. */
  function otevriCloveka(el, id) {
    var a = A();
    var c = id ? D.clovek(id) : null;
    if (!a || !c) return;
    var jm = c.jm || String(c.id);
    var znak = jm.charAt(0).toUpperCase();
    var nabidka = ['A', 'B', 'C', 'D'];
    if (nabidka.indexOf(znak) < 0) nabidka[0] = znak;
    a.plachta('Who is this', '<form class="q-podobizna-volba" data-podobizna-volba data-kdo="' +
      esc(c.id) + '" data-podobizna="' + esc(znak) + '">' +
      '<div class="q-podobizna-volba-jeviste"><span class="q-avatar velka" data-podobizna="' +
      esc(znak) + '">' + esc(znak) + '</span></div>' +
      '<div class="q-podobizna-volba-rada" data-putovni="vodorovne">' +
      nabidka.map(function (z) {
        return '<button type="button" class="q-podobizna-volba-nahled" aria-pressed="' +
          (z === znak ? 'true' : 'false') + '" data-podobizna="' + esc(z) +
          '" aria-label="Mark ' + esc(z) + '">' + esc(z) + '</button>';
      }).join('') +
      '</div>' +
      '<label class="q-pole"><input class="q-pole-vstup" maxlength="20" name="jmeno" value="' +
      esc(jm) + '" aria-label="Name"><span class="q-podobizna-volba-pocet">0/20</span></label>' +
      '<button class="q-btn plny akcent" type="submit">Save</button>' +
      '</form>');
    var plocha = document.querySelector('.plocha.on');
    var K = window.Etalon.kokonut;
    if (plocha && K && typeof K.navesit === 'function') K.navesit(plocha);
    if (!plocha) return;
    plocha.addEventListener('q-podobizna', function (e) {
      var jmeno = String((e.detail && e.detail.jmeno) || '').trim();
      if (jmeno) {
        D.zmen(function (d) {
          var l = d.nastaveni && d.nastaveni.lide;
          if (!Array.isArray(l)) return;
          l.forEach(function (x) { if (x && x.id === c.id) x.jm = jmeno; });
        });
        Z.cvak('kov');
        rekni('Saved as ' + jmeno);
      }
      a.zavriPlochu();
    });
  }

  function prepniJa(id, prvek) {
    if (id === D.ja()) {
      P.zamitni(prvek);
      Z.cvak('chyba');
      rekni('Someone has to be at the device');
      return;
    }
    if (!D.prepniJa(id)) return;
    Z.cvak('kov');
    rekni(D.jmenoCloveka(id) + ' at the device');
  }

  // ============================================================
  // AUTOMATION CONNECTION
  //
  // Připojení k Supabase projektu LAutomation, viz docs/27-vlna8.md,
  // oddíl 5. Dvě pole a test; ukládá se do nastaveni.lautomation jako
  // jeden objekt {url, key}, protože půlka připojení je k ničemu.
  //
  // OD 27. SRPNA SE TU NEMUSÍ VYPLNIT NIC. Projekt je jeden, patří
  // témuž člověku jako appka a nikdy se nemění, takže je vestavěný
  // v 96-lautomation.js a appka čte hned po instalaci. Tahle dvě pole
  // zůstala jako PŘEPIS, kdyby se někdy mělo číst odjinud; prázdná
  // znamenají vestavěný projekt, ne nepřipojeno.
  //
  // Klíč je anon public, tedy klíč URČENÝ do prohlížeče, takže pole
  // typu password je tu jen proto, aby se klíč nečetl přes rameno.
  // Service role key sem nepatří a appka ho nikdy nechce: ten obchází
  // všechna oprávnění cizí databáze. Moduly Leads a Sends si spojení
  // čtou z téhož místa (96-lautomation.js), tady se jen zapíše.
  // ============================================================

  /** Připojení z dat. Chybějící nebo rozbité připojení je prázdno,
      ne chyba: moduly z toho poznají stav Nepřipojeno. */
  function lauSpojeni() {
    var l = D.db.nastaveni.lautomation;
    return (l && typeof l === 'object') ? l : {};
  }

  /** Zápis jednoho pole. Ukládá se vždy celý objekt, aby se zápis URL
      neztratil tím, kdo pak píše klíč. URL se uloží bez koncových
      lomítek a bez schématu se doplní https, protože PostgREST bez
      něj nefunguje a člověk píše rád jen "xxx.supabase.co". */
  function ulozLau(el, pole, klic) {
    var l = lauSpojeni();
    var url = String(l.url || '');
    var key = String(l.key || '');
    var zadane = String(pole.value).trim().replace(/\/+$/, '');
    if (klic === 'lauUrl') {
      url = zadane;
      if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    } else {
      key = zadane;
    }
    if (!url && !key) D.nastav('lautomation', null);
    else D.nastav('lautomation', { url: url, key: key });
    // Normalizovaná URL se hned vrátí do pole, ať člověk vidí, jak ji
    // přístroj přečetl. Pole s heslem se naopak nikam nepíše zpátky,
    // stejně jako token GitHubu.
    if (klic === 'lauUrl') doPole(el, 'lauUrl', url);
    Z.cvak('tik');
  }

  /** Stav připojení na displeji. Popisek zavřené zásuvky nese to hlavní,
      co je uvnitř: jestli je co číst. Hlášku po testu tu kresba maže,
      protože patří k jednomu pokusu, ne ke stavu.

      TŘI STAVY, ne dva, a jsou to přesně ty tři, které rozlišuje
      96-lautomation.js ve funkci spojeni(). Prázdno tady neznamená
      nepřipojeno: od 27. srpna je projekt vestavěný v appce a pole
      jsou přepis pro případ, že by se mělo číst odjinud. Vyplněná
      půlka je jediná cesta ke stavu Nepřipojeno a popisek to musí
      říct, jinak by člověk hledal vadu v síti. */
  function kresliLau(el) {
    var l = lauSpojeni();
    var url = String(l.url || '').trim();
    var key = String(l.key || '').trim();
    var stav = (!url && !key) ? 'built in'
      : (url && key) ? 'custom project'
      : 'half filled, not connected';
    doPole(el, 'lauUrl', l.url || '');
    pis(el, 'lauPopis', 'Automation connection, ' + stav);
    var box = p(el, 'lauStavBox');
    if (box) box.hidden = true;
  }

  /** Test spojení. Jeden REST dotaz (PostgREST) na leads s apikey
      hlavičkou, tedy přesně to, co pak dělají moduly. Výsledek jde
      do hlášení pod polem i nahlas, protože čekání na síť je dlouhé
      a mlčení by vypadalo jako zamrznutí.

      fetch() je volitelný v tom smyslu, že ho každý dnešní prohlížeč
      umí; kdyby prostředí bylo bez sítě, chytí to catch a řekne se
      pravda. Nic se tady neukládá a nic jiného než leads se neptá. */
  function lauTest(el) {
    function hlas(trida, text) {
      var box = p(el, 'lauStavBox');
      if (box) {
        box.hidden = false;
        box.classList.remove('uspech', 'varovani', 'pozor');
        box.classList.add(trida);
        pis(el, 'lauStav', text);
      }
      rekni(text);
    }

    var l = lauSpojeni();
    var url = String(l.url || '').replace(/\/+$/, '');
    var key = String(l.key || '');
    if (!/^https:\/\/[^/]+\.[^/]+/i.test(url)) {
      hlas('varovani', 'Fill in the project URL first.');
      return;
    }
    if (!key) { hlas('varovani', 'Fill in the anon key first.'); return; }

    hlas('varovani', 'Testing the connection...');
    window.fetch(url + '/rest/v1/leads?select=id&limit=1', {
      headers: { apikey: key, Authorization: 'Bearer ' + key }
    }).then(function (r) {
      if (r.ok) { hlas('uspech', 'Connection works. The leads table answered.'); return; }
      if (r.status === 401 || r.status === 403) {
        hlas('pozor', 'The anon key was rejected.');
        return;
      }
      if (r.status === 404) { hlas('pozor', 'Table not found in LAutomation'); return; }
      hlas('pozor', 'LAutomation answered ' + r.status + '.');
    }, function () {
      hlas('pozor', 'Could not reach the project. Check the URL and the network.');
    });
  }

  function radkySlotu() {
    return slotyPole().map(function (kam, i) {
      var m = modulPodle(kam);
      return '<div class="row" data-akce="slot" data-i="' + i + '">' +
        '<span class="k">' + esc(POPIS_SLOTU[i]) + '</span>' +
        '<span class="v">' + esc(m ? m.jm : kam) + '</span></div>';
    }).join('');
  }

  /** Přeobsazení slotu. Modul smí být v liště jen jednou, takže když už
      někde sedí, sloty se prohodí. Chová se to jako dvě karty přendané
      mezi zdířkami, ne jako kopie. */
  function obsadSlot(i) {
    var a = A();
    var zap = zapnuteModuly();
    if (!a || !zap.length) return;
    var ted = slotyPole();
    a.vyber(POPIS_SLOTU[i], zap.map(function (m) {
      var kde = ted.indexOf(m.kam);
      return {
        nadpis: esc(m.jm),
        pod: kde >= 0 ? 'now ' + POPIS_SLOTU[kde].toLowerCase() : 'not in the dock',
        kam: m.kam
      };
    }), function (v) {
      D.zmen(function (d) {
        var sloty = ted.slice();
        var kde = sloty.indexOf(v.kam);
        if (kde >= 0 && kde !== i) sloty[kde] = sloty[i];
        sloty[i] = v.kam;
        d.nastaveni.sloty = sloty;
      });
      Z.cvak('kov');
    });
  }

  /** Peníze a odtok. Nula v zůstatku není částka, je to nedodělaná věc,
      tak se pole nechá prázdné a řádek pod ním ztmavne. Vyplněný zůstatek
      říká jen to, jak je starý: číslo z března je v srpnu k ničemu. */
  function kresliPenize(el, n) {
    doPole(el, 'zustatek', n.zustatek ? D.cislo(n.zustatek) : '');
    // Datum drží dvě pole: drážka česky, nativní kalendář ve svém
    // strojovém tvaru. Obě kreslí tentýž uložený den, viz ulozDen().
    doPole(el, 'zustatekKdy', psanyDen(n.zustatekKdy));
    doPole(el, 'zustatekKdyKalendar', n.zustatekKdy || '');
    doPole(el, 'osobniOdber', D.cislo(n.osobniOdber));
    doPole(el, 'pausalniDan', D.cislo(n.pausalniDan));
    doPole(el, 'rezerva', D.cislo(n.rezerva));

    var pod = p(el, 'zustatekPod');
    if (pod) {
      var chybi = !n.zustatek;
      pis(el, 'zustatekPod', chybi
        ? 'No balance, no runway.'
        : (n.zustatekKdy ? 'Entered ' + D.zbyva(n.zustatekKdy) + '.' : ''));
      // Stav nese kontrast: chybějící zůstatek je plnou tuší, hotový
      // údaj je jen poznámka pod polem.
      pod.classList.toggle('dim', !chybi);
      pod.hidden = !chybi && !n.zustatekKdy;
    }

    var pausalni = n.danovyRezim === 'pausalni';
    el.querySelectorAll('[data-akce="rezim"]').forEach(function (b) {
      var je = (b.dataset.rezim === 'zalohy') !== pausalni;
      b.setAttribute('aria-checked', je ? 'true' : 'false');
    });
    pis(el, 'rezimPopis', pausalni ? 'fixed amount per month' : 'prepayments, a share of income');
    ukaz(el, 'radekPausal', pausalni);
    ukaz(el, 'radekRezerva', !pausalni);

    // Co z těch čísel vyleze. Odtok je jediné, co runway ukrajuje,
    // tak má stát tam, kde se nastavuje, ne jen na Runway. Do 21. srpna
    // to byla jediná řádka pod poli ("Burn 46,984 Kč a month, tax
    // 9,984"), tedy součet bez sčítanců; od modulárního sloupce je na
    // rozpis místo v BOKU a řádka odešla.
    slozeni(p(el, 'nastOdtok'), kodOdtoku());
    slozeni(p(el, 'nastVyhled'), kodVyhledu());
  }

  /** Rozpad odtoku, do BOKU. Provoz, odběr a daň jsou tři sčítance
      jednoho čísla; odběr a daň se nastavují o kus výš, provoz chodí
      z nákladů a jinde na Settings vidět není. */
  function kodOdtoku() {
    var o = D.odtok();
    return '<span class="lbl">Burn per month</span>' +
      '<div class="list tight mt1">' +
      radekHodnoty('Running costs', D.cislo(o.provoz) + ' Kč') +
      radekHodnoty('Personal draw', D.cislo(o.odber) + ' Kč') +
      radekHodnoty('Tax', D.cislo(o.dan) + ' Kč') +
      radekHodnoty('Total', D.cislo(o.celkem) + ' Kč') +
      '</div>';
  }

  /** Co z nastavených čísel vyleze, do BOKU. Je to táž simulace jako na
      Runwayi (D.vyhled), ne druhý vzorec: dvě obrazovky nad týmiž daty
      musí dát totéž číslo. Bez zůstatku se runway nepočítá a řekne se to
      slovem, protože nula týdnů by byl vymyšlený údaj. */
  function kodVyhledu() {
    var v = D.vyhled();
    var radky = radekHodnoty('Balance', D.cislo(D.db.nastaveni.zustatek) + ' Kč');
    if (!v.maZustatek) {
      radky += radekHodnoty('Runway', 'no balance', true);
    } else if (v.runwayTydnu === null) {
      // Simulace jde rok dopředu. Když do roka účet nulu neprotne, je
      // odpověď "přes rok", ne číslo vymyšlené za horizontem.
      radky += radekHodnoty('Runway', 'over a year', true);
    } else {
      radky += radekHodnoty('Runway', D.kusy(v.runwayTydnu, 'week'));
      // doKdy je Date, ne den z trezoru: na tvar ho převede D.den a
      // teprve pak umí D.datum udělat August 15.
      if (v.doKdy) radky += radekHodnoty('Money runs out', D.datum(D.den(v.doKdy)), true);
    }
    return '<span class="lbl">What it adds up to</span>' +
      '<div class="list tight mt1">' + radky + '</div>';
  }

  function radekHodnoty(k, v, slovo) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v ' + (slovo ? 'muted' : 'tab') + '">' + esc(v) + '</span></div>';
  }

  /* PRÁH DVOU DRAH TU BYL DO 20. SRPNA a s ním dvě věci, které dělaly
     ze Settings jinou obrazovku na telefonu a jinou na stole: konstanta
     DESKA = '(min-width: 1186px)', funkce zasuvkyPodleDesky(), která nad
     tím prahem otevřela všechny zásuvky naráz, a skoc(), tedy skok
     z rejstříku skupin v boku na skupinu v čele.

     Brána shody (preview/shoda.js) na tom naměřila 4 pole proti 12,
     11 tlačítek proti 14 a 4 řádky seznamu proti 11. Není to jiné
     rozvržení, je to jiná kompozice, a doktrína ji zakazuje první větou
     svého závazného pravidla (docs/03-design.md): táž komponenta má na
     telefonu a na stole tentýž povrch, přeskládat se smí jenom rozvržení.

     Rejstřík odešel celý, ne jen jeho mediální dotaz. Byl to sedm řádků
     nad sedmi zavřenými bloky, tedy tentýž seznam podruhé, a existoval
     jenom proto, že na stole byly bloky otevřené a jejich čela zmizela.
     Se zavřenou harmonikou dělá rejstřík zavřená čela sama.

     Odešel s tím i posluchač na změnu prahu, který po překročení šířky
     překresloval obrazovku: překreslovat se nemá co, stav zásuvek na
     šířce nezávisí. */

  /** Rozbalí harmoniku a přiveze ji k hornímu okraji plochy. Používá
      to nabídka účtu (q-ucet): People a Sync leží na téže obrazovce
      o kus níž, takže cesta k nim je rozbalení, ne přechod jinam. */
  function otevriHarmoniku(el, id) {
    var blok = el.querySelector('#' + id);
    if (!blok) return;
    blok.classList.add('ven');
    var hlava = blok.querySelector('.q-harmonika-hlava');
    if (hlava) hlava.setAttribute('aria-expanded', 'true');
    Z.cvak('mechanika');
    try { blok.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    catch (e) { blok.scrollIntoView(); }
  }

  function kresliNastaveni(el) {
    var n = D.db.nastaveni;

    // Třída .on tu byla do 20. srpna kvůli páčce z etalonu. Přepínač
    // z knihovny čte stav z aria-checked (.q-vypinac[aria-checked]),
    // takže druhá značka téhož stavu byla mrtvá a mohla se rozejít.
    el.querySelectorAll('[data-akce="packa"]').forEach(function (b) {
      b.setAttribute('aria-checked', stavPacky(b.dataset.klic) ? 'true' : 'false');
    });
    // Odkud se skin bere, drží popisek. Hloubka ani poloha páčky to samy
    // neunesou: obojí říká jen tma nebo světlo, ne kdo o tom rozhoduje.
    pis(el, 'skinPopis', stavPacky('auto') ? 'follows the system' : 'set by hand');
    // Slunce v tlačítku pramene skinu (q-btn.skin) čte data-skin: den
    // nebo noc. Kresba je v knihovna.css, tady jen stav, aby se dvě
    // podoby téhož ovladače nemohly rozejít.
    var pramen = el.querySelector('.q-btn.skin[data-akce="auto"]');
    if (pramen) pramen.setAttribute('data-skin', stavPacky('tma') ? 'noc' : 'den');

    /* ÚČET V HARMONICE PŘÍSTROJ, druhá vlna (Kokonut UI
       user-account-menu.tsx, q-ucet). Jméno je z dat (kdo sedí
       u přístroje), adresa od Supabase přes Etalon.ucet; když se nikdo
       nepřihlásil, stojí místo adresy věta, ne prázdno: prázdný řádek
       vypadá jako nenačtený, kdežto věta je odpověď. Iniciála je pro
       oči a odečítač ji přeskočí, jméno stojí vedle ní celé. */
    var jmeno = D.jmenoCloveka(D.ja()) || 'At the device';
    pis(el, 'ucetJmeno', jmeno);
    pis(el, 'ucetIni', jmeno.charAt(0).toUpperCase());
    var u = window.Etalon.ucet;
    var kdo = (u && typeof u.kdo === 'function') ? u.kdo() : null;
    pis(el, 'ucetMail', (kdo && kdo.mail) ? kdo.mail : 'not signed in');

    doPole(el, 'limitDPH', D.cislo(n.limitDPH));

    kresliPenize(el, n);
    kresliCenik(el, n);
    // Přístroj je šest páček, které se nastaví jednou. Na desce zůstane
    // to, na co se sahá často, tedy peníze a daň. Ze šuplíku ven kouká
    // jen skin: je to jediná páčka, kterou je vidět na první pohled.
    pis(el, 'pristrojPopis', 'Device, skin ' +
      (stavPacky('auto') ? 'follows the system' : (stavPacky('tma') ? 'Night' : 'Day')));
    // Přepínač povrchu má dvě polohy a obě jsou hotový vzhled, ne
    // zapnutá a vypnutá ozdoba. Poloha sama to neunese: kolébka umí
    // říct jen ano a ne, kdežto tady je otázka KTERÝ ZE DVOU. Popisek
    // proto jmenuje ten, který je zrovna nasazený, stejnou cestou jako
    // popisek skinu o dva řádky výš.
    pis(el, 'povrchPopis', stavPacky('plochy') ? 'liquid glass' : 'skeuomorphic');
    kresliLidi(el);

    // Lišta nese v popisku první slot zleva. Moduly se tu nepřepínají,
    // to dělá jedině nabídka podržením značky, viz oddíl NABÍDKA.
    var prvni = modulPodle(slotyPole()[0]);
    pis(el, 'listaPopis', 'Dock, ' + (prvni ? prvni.jm + ' first' : 'empty'));
    slozeni(p(el, 'sloty'), radkySlotu());

    // Zavřená zásuvka Data nese v popisku to hlavní, co je uvnitř, tedy
    // kolik toho v přístroji leží. Obsah zásuvky kreslí kresliData,
    // stejná funkce jako vlastní obrazovku Data: Settings ji pohltil,
    // ale kód se kvůli tomu neopisuje.
    var pocet = D.db.zakazky.length;
    pis(el, 'dataPopis', 'Data and backup, ' +
      (pocet ? D.kusy(pocet, 'job') : 'empty'));
    kresliData(el);

    var a = A();
    pis(el, 'rejstrikPod', a ? D.kusy(a.pocetObrazovek(), 'screen') : '');

    // Stav připojení k GitHubu. Účet se vypisuje, token nikdy, ani
    // zkrácený: v trezoru je schválně mimo db a z obrazovky se číst
    // nedá, viz hlavička preview/gh.js.
    var g = window.Etalon.gh;
    var pripojen = !!(g && g.pripojen(D.ja()));
    var ucetGh = pripojen ? (g.ucet(D.ja()) || 'connected') : 'not connected';
    pis(el, 'ghPod', ucetGh);
    // Stav připojení je štítek s tečkou, ne holý text: tečka a barva
    // říkají stav na první pohled, slovo uvnitř ho říká i tomu, kdo barvy
    // nerozezná. Nepřipojeno není chyba, jen stav, takže zůstává bez
    // barvy; barva se v appce objevuje jen tam, kde něco znamená.
    var chip = p(el, 'ghChip');
    if (chip) chip.classList.toggle('uspech', pripojen);
    pis(el, 'ghPopis', 'Connection, ' + ucetGh);
    // Stáří snímku, ne jeho obsah. Odpovídá na jedinou otázku, kterou
    // zavřená zásuvka unese: jsou čísla na GitHubu čerstvá, nebo stará.
    var sn = D.db ? D.db.github : null;
    pis(el, 'ghSnimekPod', sn && sn.kdy ? datumSRokem(sn.kdy) : 'none');

    // Připojení k LAutomation. Pole se přepisují jen tehdy, když pod
    // nimi nestojí ruka, viz doPole; hláška po testu se tady maže.
    kresliLau(el);

    // Přihlášení k databázi. Sestavení bez ucet.js je legitimní, stejně
    // jako sestavení bez gh.js, a řekne se to slovem místo pádu.
    var u = window.Etalon.ucet || null;
    pis(el, 'ucetPod', !u ? 'not in this build'
      : u.mam() ? (u.kdo().mail || 'signed in')
      : 'not signed in');
    // PRUH NAHOŘE svítí jedině nepřihlášenému (q-banner, vlna 16).
    // Přihlášenému by opakoval, co už platí, a v sestavení bez ucet.js
    // by vedl na obrazovku, která tam není: obojí se schová celé, ne
    // jen zašedne. Značku nese 13-nastaveni.html, tady je jen stav.
    ukaz(el, 'neprihlasen', !!u && !u.mam());
  }

  O.nastaveni = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'packa') { prehodPacku(b); return; }
        if (akce === 'rezim') { prehodRezim(b); return; }
        if (akce === 'auto') { skinPodleSystemu(); return; }
        // Nabídka účtu vede na dvě harmoniky téže obrazovky, ne na jinou
        // obrazovku: rozbalit blok, který už na desce je, je kratší cesta
        // než přechod a návrat. Cíl je harmonika podle id, otevírá se
        // touž třídou ven, jakou používá její vlastní hlava.
        if (akce === 'otevriLidi') { otevriHarmoniku(el, 'nast-lide'); return; }
        if (akce === 'otevriSync') { otevriHarmoniku(el, 'nast-sync'); return; }
        if (akce === 'ja') { prepniJa(b.dataset.kdo, b); return; }
        if (akce === 'upravCloveka') { otevriCloveka(el, b.dataset.kdo); return; }
        if (akce === 'lauTest') { lauTest(el); return; }
        if (akce === 'kalendar') { otevriKalendar(b); return; }
        if (akce === 'slot') obsadSlot(Number(b.dataset.i));
      });

      // Zásuvka Data má vlastní úkony (záloha, import, vyčištění) a ty
      // obsluhuje O.data, tedy týž kód jako vlastní obrazovku Data.
      // Settings ji pohltil, ale kód se kvůli tomu neopisuje. Značky
      // data-akce obou obrazovek se nepřekrývají, takže se dva
      // posluchači na jednom prvku nehádají.
      O.data.sestav(el);

      // Dlouhé podržení páčky skinu = zpátky pod systém, druhá cesta
      // vedle ťuknutí na popisek. Viz navazDrzeniSkinu.
      navazDrzeniSkinu(el);

      // Hodnota se bere, až když je dopsaná. Ukládat po znacích by
      // znamenalo, že limit DPH je chvíli 2, pak 20, pak 200.
      el.addEventListener('change', function (e) {
        var pole = e.target.closest('[data-pole]');
        // Výběr souboru v zásuvce Data taky nese data-pole, ale není to
        // hodnota nastavení: patří O.data, který si ho odchytí sám.
        // Bez téhle podmínky by se do nastavení ukládala cesta k souboru.
        if (pole && pole.type !== 'file') ulozHodnotu(el, pole);
      });
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var pole = e.target.closest('[data-pole]');
        if (pole) { e.preventDefault(); pole.blur(); }
      });
    },

    kresli: kresliNastaveni
  };

  // ============================================================
  // ÚVOD
  //
  // První spuštění. Není to uvítání, je to uvedení do provozu: naučit
  // gesto medailonu a vzít dvě čísla. Bez zůstatku a odběru neukáže
  // Runway číslo, a Runway je hlavní obrazovka v liště.
  //
  // ČÍSLA BYLA TŘI A POVINNÉ Z NICH BYLO JEDNO, hodinovka: bez ní prý
  // appka nespočítá cenu času. Po škrtu hodin z 19. srpna to neplatilo
  // ani u jednoho čtenáře a 20. srpna ji David škrtl celou. Odešlo s ní
  // i jediné povinné pole v celé appce, takže úvod dnes nikoho nikde
  // nezadrží.
  //
  // Obě zbylá čísla jdou přeskočit, protože se doplní v nastavení, ale
  // vyplněný nesmysl se nevezme: tichá oprava by znamenala, že přístroj
  // počítá s jiným číslem, než jaké tam stojí.
  // ============================================================

  var VOLITELNE = [
    { klic: 'zustatek', chyba: 'Balance is a number in Kč' },
    { klic: 'osobniOdber', chyba: 'Draw is a number in Kč per month' }
  ];

  /** Přečte celou obrazovku a vrátí dvojice klíč a hodnota, nebo nic,
      když je něco špatně. Zapisuje se až potom, aby po zamítnutí
      nezůstala polovina úvodu uložená. Prázdná obrazovka je platná
      odpověď a vrátí prázdný seznam, ne nic: nic znamená zamítnuto. */
  function prectiUvod(el) {
    var out = [];
    for (var i = 0; i < VOLITELNE.length; i++) {
      var klic = VOLITELNE[i].klic;
      var x = el.querySelector('[data-pole="' + klic + '"]');
      if (!x || !String(x.value).trim()) continue;
      var v = cisloZPole(x);
      if (!(v >= POLE[klic].min && v <= POLE[klic].max)) {
        P.zamitni(x);
        Z.cvak('chyba');
        rekni(VOLITELNE[i].chyba);
        return null;
      }
      out.push([klic, Math.round(v)]);
    }
    return out;
  }

  /* TEČKY SE MUSÍ ZMĚŘIT ZNOVU, viz totéž v 74-ucet.js. kokonut.js
     kreslí .q-tecky z rozměru hostitele a navěšuje se ve chvíli, kdy
     je obrazovka display: none; pak vrací obdélník nulu a nevznikne
     ani jedna tečka. Naměřeno na 402: Úvod 148 teček, když je
     obrazovka vidět, a 0, když není. Příznak k1tecky se sundá
     a navěšení se pustí znovu; podruhé se to neopakuje, protože pak
     už nějaké tečky jsou. */
  function dorovnejTecky(el) {
    var pole = el.querySelector('.q-tecky');
    var K = window.Etalon.kokonut;
    if (!pole || pole.children.length) return;
    if (!K || typeof K.navesit !== 'function') return;
    delete pole.dataset.k1tecky;
    K.navesit(pole);
  }

  function zacni(el) {
    var hodnoty = prectiUvod(el);
    if (!hodnoty) return;

    var zustatek = 0;
    hodnoty.forEach(function (dvojice) {
      D.nastav(dvojice[0], dvojice[1]);
      // Zůstatek zapsaný při instalaci platí k dnešku. Ptát se na den
      // by bylo třetí pole a odpověď je stejně dnešek.
      if (dvojice[0] === 'zustatek') {
        D.nastav('zustatekKdy', D.den(D.dnes()));
        zustatek = dvojice[1];
      }
    });
    D.nastav('uvidel', true);
    Z.cvak('mechanika');
    var a = A();
    if (!a) return;
    // Přístroj potvrdí to, co si vzal. Dokud se vyplňovala hodinovka,
    // četl se zpátky její první údaj; ten je pryč, a zůstatek je jediné
    // číslo úvodu, ze kterého runway hned něco spočítá. Prázdný úvod se
    // nepotvrzuje číslem, protože žádné nedostal.
    a.rekni(zustatek ? 'Balance ' + D.cislo(zustatek) + ' Kč' : 'The device is running');
    // Domovská obrazovka je od sloučení obrazovek Cash, ne Panel.
    a.jdi('kasa');
  }

  /** Schody úvodu. Tři kroky v pevném pořadí: přečíst gesta, vyplnit
      čísla, spustit. Krok Gesta je hotový už tím, že je obrazovka vidět,
      čísla jsou rozdělaná, dokud v zůstatku nic není, a Start čeká.

      PROČ TO PŘEPISUJE JS A NE STYL. Schody mají říkat stav, ne slibovat
      proces: kdyby stály natvrdo v obrazovce, ukazovaly by pořád tentýž
      krok a byly by ozdoba. Zůstatek je jediné číslo, ze kterého runway
      hned něco spočítá, takže je to on, kdo krok překlápí.

      Dvojí třída u kroku není překlep, viz komentář v 21-uvod.html:
      knihovna kreslí stav podle .hotovo a .ted, pohyb.css má dosednutí
      značky napsané na .hotovy a .tady. */
  function krok(el, klic, stav) {
    var x = p(el, klic);
    if (!x) return;
    x.classList.toggle('hotovo', stav === 'hotovo');
    x.classList.toggle('hotovy', stav === 'hotovo');
    x.classList.toggle('ted', stav === 'ted');
    x.classList.toggle('tady', stav === 'ted');
  }

  function kresliKroky(el) {
    var pole = el.querySelector('[data-pole="zustatek"]');
    var mam = !!(pole && String(pole.value).trim());
    krok(el, 'krokGesta', 'hotovo');
    krok(el, 'krokCisla', mam ? 'hotovo' : 'ted');
    krok(el, 'krokStart', mam ? 'ted' : '');
    var znak = p(el, 'krokCisla');
    if (znak) {
      var z = znak.querySelector('.q-krok-znak');
      if (z) z.innerHTML = mam ? '&#10003;' : '2';
    }
  }

  /* KDO JSI. Událost q-podobizna nese vybranou iniciálu a jméno; obojí
     jde do dat naráz, protože je to jedno rozhodnutí.

     ČLOVĚK SE HLEDÁ PODLE INICIÁLY. Formulář nezná id, zná písmeno
     (kokonut.js vystřelí {podobizna, jmeno}), a tři výchozí lidé mají
     iniciály M, D a O, tedy různé (data.js, vychoziLide). Když by dva
     lidé začínali stejně, vezme se ten první a jméno se přepíše jemu;
     lepší než nezapsat nic.

     JMÉNO SE ZAPISUJE PŘES D.zmen, protože data.js nemá funkci na
     přejmenování člověka a přidávat ji sem nejde, data.js patří v téhle
     vlně jinému staviteli. Zapisuje se jen do existujícího seznamu:
     kdyby v datech ještě žádný nebyl, čtení by couvlo na výchozí kopii
     a zápis by se ztratil (data.js, lideProZapis říká proč). */
  function zapisKdo(detail) {
    var znak = String((detail && detail.podobizna) || '').toUpperCase();
    var jmeno = String((detail && detail.jmeno) || '').trim();
    var kdo = null;
    D.lide().forEach(function (c) {
      if (kdo || !c || !c.jm) return;
      if (c.jm.charAt(0).toUpperCase() === znak) kdo = c;
    });
    if (!kdo) return;
    if (kdo.id !== D.ja()) D.prepniJa(kdo.id);
    if (!jmeno || jmeno === kdo.jm) return;
    D.zmen(function (d) {
      var l = d.nastaveni && d.nastaveni.lide;
      if (!Array.isArray(l)) return;
      l.forEach(function (c) { if (c && c.id === kdo.id) c.jm = jmeno; });
    });
  }

  O.uvod = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-akce="zacni"]')) zacni(el);
      });
      // Formulář Kdo jsi odesílá tlačítko Start the device (form=
      // uvod-kdo ve značce), takže se volba zapíše týmž ťuknutím,
      // kterým se přístroj spouští. Pořadí nevadí: zacni() zapisuje
      // čísla, tohle člověka, každé jinam.
      el.addEventListener('q-podobizna', function (e) {
        try { zapisKdo(e.detail); } catch (ch) {}
      });
      // Schody a plovoucí popisek se hýbou při psaní, ne až po opuštění
      // pole: obojí je odezva na to, co je v poli teď.
      el.addEventListener('input', function (e) {
        var pole = e.target.closest('[data-pole]');
        if (!pole) return;
        plovouci(pole);
        kresliKroky(el);
      });
      // Klávesnice na telefonu má potvrzovací klávesu a ta má dělat totéž
      // co tlačítko. Jinak by se muselo klepat mimo pole a pak na tlačítko.
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.closest('[data-pole]')) {
          e.preventDefault();
          zacni(el);
        }
      });
    },

    kresli: function (el) {
      // Pole teček za uvítáním se musí změřit znovu, když se navěsilo
      // ve schované obrazovce; důvod s čísly u dorovnejTecky.
      dorovnejTecky(el);
      var n = D.db.nastaveni;
      // Nula v zůstatku je nevyplněno, ne částka. Odběr se předvyplní,
      // protože nula odběru dělá z runwaye třicet měsíců, tedy fikci.
      doPole(el, 'zustatek', n.zustatek ? D.cislo(n.zustatek) : '');
      doPole(el, 'osobniOdber', D.cislo(n.osobniOdber));
      // Rozdělaný stav: sem se dá vrátit i po prvním spuštění, přes rejstřík
      // nebo po načtení cizí zálohy. Obrazovka pak nesmí tvrdit, že je to
      // první zapnutí.
      // Varování o přepsání svítí jen tomu, kdo sem přišel podruhé.
      // Napoprvé není co přepsat a hláška by strašila do prázdna.
      ukaz(el, 'znovu', n.uvidel === true);
      kresliKroky(el);
    }
  };

  // ============================================================
  // DATA
  //
  // Záloha a export. Zásada tři z konceptu zní, že moje data zůstávají
  // moje, a to platí teprve tehdy, když jdou celá vzít a odnést jinam.
  // Všechno se děje v prohlížeči, takže i v letadle.
  // ============================================================

  // Tabulky, bez kterých by se appka na první obrazovce rozbila. Import
  // je kontroluje všechny: cizí nebo půlený soubor se odmítne celý,
  // protože chybějící tabulka se pozná až za týden, na nejhorším místě.
  var TABULKY = ['zakazky', 'platby', 'klienti', 'nabidky',
                 'zapisy', 'sliby', 'rozhodnuti', 'checklisty', 'cenik', 'naklady'];

  function jeEtalon(text) {
    var x;
    try { x = JSON.parse(text); } catch (e) { return false; }
    if (!x || typeof x !== 'object') return false;
    if (!x.nastaveni || typeof x.nastaveni !== 'object') return false;
    if (!Array.isArray(x.nastaveni.sloty) || !Array.isArray(x.nastaveni.vypnute)) return false;
    return TABULKY.every(function (k) { return Array.isArray(x[k]); });
  }

  function jdeFakturoid() {
    var pen = window.Etalon.penize;
    return !!(pen && typeof pen.importFakturoid === 'function');
  }

  /** Nejstarší datum v datech. Odpovídá na otázku, jak dlouho už přístroj
      měří, což je jediné, co u zálohy opravdu zajímá. Dny se porovnávají
      jako řetězce, protože tvar YYYY-MM-DD to dovolí. Nejstarší stopou
      býval zápis hodin, ten je pryč, tak zbyly faktury a posuny fází. */
  function odkdy() {
    var d = D.db;
    var nej = d.zalozeno || '';
    function zkus(s) { if (s && (!nej || s < nej)) nej = s; }
    d.platby.forEach(function (x) { zkus(x.vystaveno); });
    d.zakazky.forEach(function (z) {
      (z.historie || []).forEach(function (h) { zkus(h.kdy); });
    });
    return nej;
  }

  function statistika(hodnota, popis) {
    return '<div class="stat"><div class="n tab">' + esc(hodnota) + '</div>' +
      '<span class="lbl">' + esc(popis) + '</span></div>';
  }

  function pocty() {
    var d = D.db;
    return '<div class="stats mt3">' +
      statistika(d.zakazky.length, 'Jobs') +
      statistika(d.platby.length, 'Payments') +
      statistika(d.klienti.length, 'Clients') +
      '</div>';
  }

  /* ============================================================
     ŠESTNÁCT KOLEKCÍ NA JEDNOM MÍSTĚ

     Do vlny 16 vypisoval bok In the data tři čísla ze šestnácti kolekcí
     (nabídky, hromádka, sliby) a zbylých třináct v appce nebylo vidět
     nikde. Sedm z nich přitom přibylo BUSINESS vlnou 13 a do vlny 16 se
     ani nesynchronizovalo (data.js, KOLEKCE_NAHORU), takže se o nich
     nedalo zjistit vůbec nic.

     JMÉNA NA DISPLEJI, NE KLÍČE. Klíč je česky a patří datům, obrazovka
     mluví anglicky (docs/21-slovnik.md). Skupiny jsou tři a jsou to
     otázky, ne tabulky: co se dělá, kde jsou peníze a co se eviduje.

     Seznam stojí jednou a čte ho strom v boku i tabulka v ČELE, takže
     se ta dvě místa nemohou rozejít o jednu kolekci. ============ */
  var KOLEKCE = [
    ['Work', [['zakazky', 'Jobs'], ['nabidky', 'Proposals'], ['zapisy', 'Inbox'],
              ['sliby', 'Promises'], ['ukoly', 'Tasks'], ['checklisty', 'Checklists']]],
    ['Money', [['platby', 'Payments'], ['naklady', 'Costs'],
               ['predplatne', 'Subscriptions'], ['objednavky', 'Orders'],
               ['cesty', 'Trips']]],
    ['Records', [['klienti', 'Clients'], ['kontakty', 'Contacts'],
                 ['smlouvy', 'Contracts'], ['majetek', 'Assets'],
                 ['rozhodnuti', 'Decisions']]]
  ];

  /* Kolekce, která v datech chybí (starší záloha, sestavení bez migrace),
     je nula, ne pád. Prázdno a chybějící pole se na obrazovce chovají
     stejně, protože se z nich stejně nedá nic vyčíst. */
  function pocetKolekce(klic) {
    var x = D.db ? D.db[klic] : null;
    return Array.isArray(x) ? x.length : 0;
  }

  function soucetSkupiny(sk) {
    return sk[1].reduce(function (a, k) { return a + pocetKolekce(k[0]); }, 0);
  }

  function vseKolekce() {
    var n = 0;
    KOLEKCE.forEach(function (sk) { n += soucetSkupiny(sk); });
    return n;
  }

  var SIPKA_STROMU = '<i class="sipka" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" ' +
    'stroke="currentColor" stroke-width="1.5"><path d="M9 6l6 6-6 6"/></svg></i>';

  /* CO V PŘÍSTROJI LEŽÍ, TŘETÍ BOK. Komentář ve fragmentu (22-data.html)
     slibuje tři sloupce vedle ČELA odjakživa: kolik toho leží, odkud se
     dá načíst, co se nedá vzít zpátky. Druhé dva mají desku, první nikdy
     neměl a na 1920 po něm zbýval holý smalt (docs/20-upgrade.md, D1
     Brány, měřeno stul.js). ČELO drží HLAVIČKOVÁ tři čísla (Jobs,
     Payments, Clients), tenhle bok proto nese zbytek db, ne totéž
     dvakrát.

     STROM MÍSTO PLOCHÉHO SEZNAMU (q-strom plus data-strom, vlna 16,
     položka 22 auditu). Data mají dvě úrovně a plochý seznam uměl jen
     jednu, takže se do boku vešly tři kolekce ze šestnácti. Strom nese
     všech šestnáct a v klidu ukazuje tři řádky se součty; klávesnici,
     šipky, hvězdičku a putovní tabindex drží preview/soucastky.js,
     tady jsou jen značky a čísla.

     SKUPINY JSOU ZAVŘENÉ. Otevřené by z boku udělaly devatenáct řádků
     nad sebou, což je na 402 skoro dva displeje; součet u skupiny přitom
     odpoví na otázku "je tam něco" bez jediného ťuknutí.

     PRÁZDNÝ STAV je věta, ne šestnáct nul. Nula u každé kolekce vypadá
     jako porucha, kdežto na čerstvé instalaci je to normální stav
     a člověk potřebuje vědět, co má udělat. */
  function zbytekDb() {
    var hlava = '<span class="lbl">In the data</span>';
    if (!vseKolekce()) {
      return hlava + prazdno('Nothing is loaded yet',
        'Add a job or a client, or load a backup below. The tree then ' +
        'shows all sixteen collections and what is in them.', 'data');
    }
    var prvni = true;
    var vetve = KOLEKCE.map(function (sk) {
      var deti = sk[1].map(function (k) {
        return '<li role="treeitem" aria-selected="false" tabindex="-1">' +
          '<span class="q-strom-radek"><i class="tec"></i>' +
          '<span>' + esc(k[1]) + '</span>' +
          '<span class="pocet tab">' + pocetKolekce(k[0]) + '</span></span></li>';
      }).join('');
      // Krok Tabu vede do stromu jednou, na první větev; uvnitř se chodí
      // šipkami. Je to pravidlo WAI ARIA treeview a drží ho soucastky.js,
      // tady se jen nesmí rozdat víc nul najednou.
      var krok = prvni ? '0' : '-1';
      prvni = false;
      return '<li role="treeitem" aria-expanded="false" aria-selected="false" ' +
        'tabindex="' + krok + '">' +
        '<span class="q-strom-radek">' + SIPKA_STROMU +
        '<span>' + esc(sk[0]) + '</span>' +
        '<span class="pocet tab">' + soucetSkupiny(sk) + '</span></span>' +
        '<ul role="group" hidden>' + deti + '</ul></li>';
    }).join('');
    return hlava +
      '<ul class="q-strom mt1" data-strom role="tree" ' +
      'aria-label="What the app has loaded">' + vetve + '</ul>';
  }

  /* ============================================================
     TABULKA KOLEKCÍ. q-tabulka-razeni a q-strankovani, vlna 16,
     položka 4 auditu.

     PROČ VEDLE STROMU A NE MÍSTO NĚJ. Strom v boku odpovídá na otázku
     JAK JE TO USPOŘÁDANÉ, tedy tři skupiny a co do nich patří. Tabulka
     v ČELE odpovídá na jinou otázku, KTERÁ KOLEKCE JE NEJVĚTŠÍ, a na tu
     strom odpovědět neumí: má pevné pořadí podle významu, ne podle čísel.
     Řadí se proto podle jména i podle počtu, obojí oběma směry.

     ŠEST ŘÁDKŮ NA STRANU. Šestnáct kolekcí je na 402 přes tři sta bodů
     tabulky uprostřed obrazovky, na které se jinak jenom zálohuje;
     šestka drží blok pod dvě stě body a dělá tři strany, tedy tolik,
     kolik se vejde do stránkovací lišty bez výpustky.

     STAV DRŽÍ ZNAČKA, NE PROMĚNNÁ MODULU. kresliData() běží při každé
     změně dat a modul obsluhuje dvě obrazovky naráz (Data i zásuvku
     v Settings), takže by proměnná v modulu přenášela řazení z jedné
     na druhou. Na prvku je stav tam, kde je i tabulka. ============ */
  var KOL_NA_STRANU = 6;

  function kolekceRadky() {
    var out = [];
    KOLEKCE.forEach(function (sk) {
      sk[1].forEach(function (k) {
        out.push({ jm: k[1], skupina: sk[0], pocet: pocetKolekce(k[0]) });
      });
    });
    return out;
  }

  function kodStrany(strana, stran) {
    var ven = '<button class="q-strana" type="button" data-strana="' +
      (strana - 1) + '"' + (strana <= 1 ? ' disabled' : '') +
      ' aria-label="Previous page">&lsaquo;</button>';
    for (var i = 1; i <= stran; i++) {
      ven += '<button class="q-strana" type="button" data-strana="' + i + '"' +
        (i === strana ? ' aria-current="page"' : '') +
        ' aria-label="Page ' + i + '">' + i + '</button>';
    }
    return ven + '<button class="q-strana" type="button" data-strana="' +
      (strana + 1) + '"' + (strana >= stran ? ' disabled' : '') +
      ' aria-label="Next page">&rsaquo;</button>';
  }

  function hlavaRazeni(klic, nazev, radit, smer) {
    var je = radit === klic;
    var stav = je ? (smer === 'desc' ? 'descending' : 'ascending') : '';
    return '<button type="button" class="q-tabulka-razeni" data-radit="' + klic + '"' +
      (stav ? ' aria-sort="' + stav + '"' : '') +
      ' aria-label="' + esc(nazev) + ', ' + (je ? 'sorted ' + stav : 'not sorted') + '">' +
      esc(nazev) + '<span class="sip" aria-hidden="true">&uarr;</span></button>';
  }

  function kolekceTabulka(el) {
    var host = p(el, 'kolekce');
    if (!host) return;
    // Prázdná databáze tabulku nedostane vůbec: šestnáct nul pod sebou
    // je nábytek a prázdný stav už stojí o kus výš v ČELE.
    var neco = vseKolekce() > 0;
    host.hidden = !neco;
    if (!neco) return;

    var radit = host.dataset.radit || 'jmeno';
    var smer = host.dataset.smer || 'asc';
    var radky = kolekceRadky();
    radky.sort(function (a, b) {
      var r = (radit === 'pocet')
        ? (a.pocet - b.pocet) || a.jm.localeCompare(b.jm)
        : a.jm.localeCompare(b.jm);
      return smer === 'desc' ? -r : r;
    });

    var stran = Math.max(1, Math.ceil(radky.length / KOL_NA_STRANU));
    var strana = Math.min(Math.max(1, Number(host.dataset.strana) || 1), stran);
    host.dataset.strana = String(strana);
    var od = (strana - 1) * KOL_NA_STRANU;
    var videt = radky.slice(od, od + KOL_NA_STRANU);

    var telo = videt.map(function (x) {
      return '<tr><td>' + esc(x.jm) + '</td>' +
        '<td class="cislo tab">' + x.pocet + '</td>' +
        '<td class="muted">' + esc(x.skupina) + '</td></tr>';
    }).join('');

    // slozeni() se volá se slotem, ne s proměnnou: psane_sloty()
    // v build.py hledá doslovný tvar slozeni(p(el, 'klic'), a podle něj
    // z appky vypíchne statický opis. Kdyby tu stála proměnná, dostala
    // by ostrá appka do desky ukázkovou tabulku.
    slozeni(p(el, 'kolekce'),
      '<span class="lbl">Collections</span>' +
      '<table class="q-tabulka najeti mt1">' +
      '<thead><tr>' +
      '<th>' + hlavaRazeni('jmeno', 'Collection', radit, smer) + '</th>' +
      '<th class="cislo">' + hlavaRazeni('pocet', 'Rows', radit, smer) + '</th>' +
      '<th>Group</th>' +
      '</tr></thead><tbody>' + telo + '</tbody></table>' +
      '<div class="tb-spodek">' +
      '<span class="tb-souhrn lbl" role="status">Showing ' + (od + 1) + ' to ' +
      (od + videt.length) + ' of ' + radky.length + '</span>' +
      '<div class="q-strankovani">' + kodStrany(strana, stran) + '</div>' +
      '</div>');
  }

  /** Uložení do souboru. Jméno nese dnešek, protože záloh je za rok
      dvanáct a bez data se v nich nedá vybrat ta poslední. */
  function ulozZalohu() {
    var text = D.export();
    var jmeno = (window.Etalon.jmeno || 'Papayai').toLowerCase() + '-' + D.den(D.dnes()) + '.json';
    try {
      var odkaz = document.createElement('a');
      var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      odkaz.href = url;
      odkaz.download = jmeno;
      document.body.appendChild(odkaz);
      odkaz.click();
      document.body.removeChild(odkaz);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      Z.cvak('mechanika');
      rekni('Saved to ' + jmeno);
    } catch (e) {
      // Když prohlížeč soubor uložit neumí, data se aspoň dají vzít očima
      // a zkopírovat. Zásada tři neříká pohodlně, říká vždycky.
      naPapir(text);
    }
  }

  function naPapir(text) {
    var a = A();
    if (!a) return;
    var telo = a.plachta('Backup',
      '<textarea class="psaci" rows="9" readonly aria-label="Backup">' +
      esc(text) + '</textarea>' +
      '<div class="txt dim mt2">This browser cannot save a file. ' +
      'Copy the text and keep it yourself.</div>');
    if (!telo) return;
    var pole = telo.querySelector('textarea');
    setTimeout(function () { try { pole.select(); } catch (e) {} }, 280);
  }

  /** Text zálohy do dat. Vydělené z nactiZalohu(), protože od druhé
      vlny vede k témuž místu i plocha na přetažení (q-nahrani ve
      22-data.html): ta si soubor přečte sama a pošle událost q-nahrano
      rovnou s textem, takže druhá FileReader by ten soubor četla
      podruhé. Kontrola tvaru i nasazení režimů zůstávají na jednom
      místě. */
  function zalohuZTextu(text) {
    if (!jeEtalon(text)) {
      Z.cvak('chyba');
      rekni('That file is not from ' + (window.Etalon.jmeno || 'Papayai'));
      return;
    }
    try {
      D.import(text);
    } catch (e) {
      Z.cvak('chyba');
      rekni('That file is not from ' + (window.Etalon.jmeno || 'Papayai'));
      return;
    }
    var a = A();
    if (a) a.nastavRezimy();
    Z.cvak('mechanika');
    rekni('Loaded, ' + D.kusy(D.db.zakazky.length, 'job'));
  }

  function nactiZalohu(soubor) {
    if (!soubor || !window.FileReader) { rekni('The file would not open'); return; }
    var ctecka = new FileReader();
    ctecka.onerror = function () { Z.cvak('chyba'); rekni('The file would not read'); };
    ctecka.onload = function () {
      var text = String(ctecka.result);
      if (!jeEtalon(text)) {
        Z.cvak('chyba');
        rekni('That file is not from ' + (window.Etalon.jmeno || 'Papayai'));
        return;
      }
      try {
        D.import(text);
      } catch (e) {
        Z.cvak('chyba');
        rekni('That file is not from ' + (window.Etalon.jmeno || 'Papayai'));
        return;
      }
      // Záloha si nese i skin, plochý režim a zvuk, takže se režimy
      // musí nasadit znovu. Jinak by appka po načtení vypadala jinak,
      // než jak je zapsaná.
      var a = A();
      if (a) a.nastavRezimy();
      Z.cvak('mechanika');
      rekni('Loaded, ' + D.kusy(D.db.zakazky.length, 'job'));
    };
    ctecka.readAsText(soubor);
  }

  /** Návrat před stažení databáze dolů. Krok 16 z okruhu Databáze.

      Zálohu odkládá preview/sklad.js do paměti okna DŘÍV, než při prvním
      srovnání cokoli přepíše; na disk od vlny 13 nesmí, je to obsah.
      Načítá se stejnou cestou jako soubor z disku, tedy přes D.import(),
      protože je to tentýž tvar; jediný rozdíl je, že se pro ni nechodí
      do počítače.

      Záloha se po načtení NEMAŽE. Kdo se vrátí omylem, musí mít kam
      couvnout podruhé, a pár set kilobajtů v paměti za to stojí. Zavřením
      karty ale zmizí, takže je to pojistka na jedno sezení.

      Se zálohou se vrací i značka o srovnání, protože je součástí dat.
      Znamená to, že se po návratu nabídka prvního srovnání objeví znovu,
      a je to správně: přístroj je zpátky ve stavu před stažením, takže
      i otázka je zpátky ta, která tehdy stála. */
  function nactiSkladZalohu() {
    var S = window.Etalon.sklad;
    var z = S ? S.zaloha() : null;
    if (!z || !z.text) { rekni('No backup from before the download'); return; }
    if (!jeEtalon(z.text)) {
      Z.cvak('chyba');
      rekni('The backup from before the download is unreadable');
      return;
    }
    try {
      D.import(z.text);
    } catch (e) {
      Z.cvak('chyba');
      rekni('The backup from before the download is unreadable');
      return;
    }
    var a = A();
    if (a) a.nastavRezimy();
    Z.cvak('mechanika');
    rekni('Restored, ' + D.kusy(D.db.zakazky.length, 'job'));
  }

  function nactiFaktury(soubor) {
    var pen = window.Etalon.penize;
    if (!jdeFakturoid()) { rekni('Fakturoid import is not in this build'); return; }
    if (!soubor) return;

    function hotovo(vysledek, chyba) {
      if (chyba || !vysledek) {
        Z.cvak('chyba');
        rekni((chyba && chyba.message) || 'The file would not read');
        return;
      }
      Z.cvak('cedule');
      rekni(vysledek.zprava);
    }

    if (typeof pen.nactiSoubor === 'function') { pen.nactiSoubor(soubor, hotovo); return; }
    if (!window.FileReader) { rekni('The file would not open'); return; }
    var ctecka = new FileReader();
    ctecka.onerror = function () { hotovo(null, new Error('The file would not read')); };
    ctecka.onload = function () {
      try { hotovo(pen.importFakturoid(String(ctecka.result)), null); }
      catch (e) { hotovo(null, e); }
    };
    ctecka.readAsText(soubor);
  }

  /** Otevře systémový výběr souboru. Pole je ve fragmentu schované,
      protože obrazovka nemá vypadat jako formulář, ale jako řádek,
      na který se ťukne. */
  function vyberSoubor(el, klic) {
    var pole = el.querySelector('[data-pole="' + klic + '"]');
    if (!pole) { rekni('File loading is not in this build'); return; }
    pole.value = '';
    pole.click();
  }

  function kresliData(el) {
    var d = D.db;
    var prazdny = !d.zakazky.length && !d.platby.length && !d.klienti.length;

    slozeni(p(el, 'pocty'), prazdny
      ? prazdno('Nothing to back up yet',
                'Add a job or a client. A backup pays off once the database holds something.',
                'data')
      : pocty());
    pis(el, 'odkdy', prazdny ? 'Fresh install' : 'Since ' + datumSRokem(odkdy()));
    // Bok In the data je od vlny 16 strom všech šestnácti kolekcí,
    // ne tři čísla; prázdný přístroj v něm dostane větu, ne nuly.
    slozeni(p(el, 'zbytekDb'), zbytekDb());
    // Tabulka kolekcí v ČELE. Značku má jen 22-data.html, zásuvka
    // v Settings ne: tam by pod třemi čísly a zálohou byla třetí
    // podoba týchž dat. Bez značky se funkce tiše vrátí.
    kolekceTabulka(el);

    // Import z Fakturoidu dělá modul Peníze. Když v sestavení není,
    // řádek se neukazuje: nabídnout úkon, který nikam nevede, je horší
    // než ho nemít.
    ukaz(el, 'fakturoid', jdeFakturoid());

    // Totéž pro zálohu, kterou si udělalo stažení databáze dolů. Řádek
    // stojí jedině tehdy, když ta záloha v přístroji doopravdy leží,
    // tedy po prvním srovnání a jenom na tom přístroji, kde proběhlo.
    var S = window.Etalon.sklad;
    var skladZ = S ? S.zaloha() : null;
    ukaz(el, 'skladZaloha', !!(skladZ && skladZ.text));
    if (skladZ && skladZ.text) {
      // Trezor drží celý čas v ISO, obrazovka chce den. Delší tvar by
      // na řádku popisek plus hodnota nedával nic navíc: záloha je
      // jedna a jde o to, jak je stará.
      pis(el, 'skladZalohaKdy', datumSRokem(String(skladZ.kdy).slice(0, 10)) || 'backup');
    }

    // Ukázková data se do ostré appky nesestavují, jsou jen v galerii.
    // Tlačítko by tedy vrátilo prázdný přístroj a k tomu zahlásilo, že
    // jsou data zpátky, což je lež, a navíc by dělalo přesně totéž co
    // Vyčistit vedle něj. Ze stejného důvodu se neschovává jen popisek:
    // úkon, který nemá co vykonat, nemá být vidět.
    var ukazkaJe = typeof window.Etalon.ukazka === 'function';
    var tlacitko = el.querySelector('[data-akce="ukazka"]');
    if (tlacitko) tlacitko.hidden = !ukazkaJe;

    velikostDo(el);
    stavZalohy(el, skladZ);

    // Dialog potvrzení se po každém vykreslení zavře. Otevřený dialog nad
    // obrazovkou, která se mezitím překreslila, potvrzuje něco jiného, než
    // co si člověk přečetl. Sklopná krytka se do 20. srpna sklápěla tady
    // ze stejného důvodu.
    zavriPotvrzeni(el);
  }

  // ============================================================
  // VELIKOST DAT A STAV ZÁLOHY
  //
  // Obrazovka Data do 20. srpna neřekla, jak velká data vlastně jsou,
  // ani jestli v přístroji nějaká kopie leží. Obojí je přitom to, kvůli
  // čemu se na zálohu chodí.
  // ============================================================

  /* Strop jednoho přenosu. Do vlny 12 to byl rozpočet localStorage, tedy
     mez prohlížeče: databáze tehdy ležela na disku a pruh ukazoval, jak
     blízko je přístroj k tomu, že se mu data přestanou vejít. Od vlny 13
     na disku není nic a ta mez zmizela i s ním.

     Pruh se proto neruší, ale měří něco jiného a pravdivého: jak velké je
     jedno celé stažení databáze dolů. Pět megabajtů je VOLENÁ mez, ne mez
     prohlížeče, a je volená tak, aby srovnání zůstalo okamžité; nad ní se
     čeká a je to znát. Stojí jako pojmenovaná konstanta, aby se dala
     posunout na jednom místě, až se ukáže, že je jinde. */
  var STROP_PRENOSU = 5 * 1024 * 1024;

  /** Velikost zálohy v bajtech. Měří se na tom, co doopravdy odejde do
      souboru, tedy na D.export(), ne na db: export vynechává trezor
      s tokenem a přidává hlavičku, takže by součet nad db lhal oběma
      směry. Blob umí UTF-8, délka řetězce ne, a česká data mají
      diakritiku skoro v každém řádku. */
  function bajtuZalohy() {
    var text;
    try { text = D.export(); } catch (e) { return 0; }
    try { return new Blob([text]).size; } catch (e2) { return text.length; }
  }

  function kilobajty(b) {
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return Math.round(b / 1024) + ' kB';
    return (Math.round(b / 1024 / 102.4) / 10) + ' MB';
  }

  function velikostDo(el) {
    var b = bajtuZalohy();
    pis(el, 'zalohaVelikost', kilobajty(b) + ' of 5 MB');
    var pruh = p(el, 'zalohaPruh');
    if (!pruh) return;
    var dil = pruh.querySelector('.dil');
    // Nejmíň jedno procento, jakmile je v přístroji cokoliv: nulový pruh
    // vypadá jako rozbitý ukazatel, ne jako malá data.
    var podil = b ? Math.max(1, Math.min(100, Math.round(b / STROP_PRENOSU * 100))) : 0;
    if (dil) dil.style.setProperty('--hodnota', podil + '%');
    // Nad devadesáti procenty přestává jít o údaj a začíná jít o poruchu,
    // tak pruh přebarví. Barva se objevuje jedině tam, kde něco znamená.
    pruh.classList.toggle('pozor', podil >= 90);
    pruh.setAttribute('aria-label',
      'One full sync moves ' + kilobajty(b) + ' of five megabytes');
  }

  /** Stav zálohy. Přístroj si nepamatuje, kdy sis naposled uložil soubor,
      a vymýšlet si to nebude: hláška proto říká to, co doopravdy ví.
      Když v něm leží kopie z databázového srovnání, je to sdělení
      s datem; když ne, je to varování, že jediná kopie dat je ta, kterou
      si odneseš sám. */
  function stavZalohy(el, skladZ) {
    var alert = p(el, 'zalohaStav');
    if (!alert) return;
    var mam = !!(skladZ && skladZ.text);
    alert.classList.toggle('varovani', !mam);
    pis(el, 'zalohaZnak', mam ? 'i' : '!');
    // KOPIE LEŽÍ V KARTĚ, NE V ZAŘÍZENÍ, VLNA 13. Záloha ze srovnání
    // s databází se od vlny 13 drží v paměti (sklad.js, zalohaVPameti),
    // ne v localStorage, takže se zavřením karty zmizí. Věta to musí
    // říct rovnou: kdo si přečte "tohle zařízení drží kopii", odloží
    // uložení souboru na potom, a potom už nebude.
    pis(el, 'zalohaVeta', mam
      ? 'This tab holds a copy from ' +
        (datumSRokem(String(skladZ.kdy).slice(0, 10)) || 'earlier') +
        ', until you close it. Only a file keeps it.'
      // Trvalou kopii drží databáze, ne soubor. Věta do vlny 14 říkala
      // "Only a file you save holds a copy", což od vlny 13 lže opačným
      // směrem než ta, kterou vlna 13 opravovala: strašila kopií, která
      // neexistuje, místo aby slibovala kopii, která není.
      : 'The database holds your work. A file is the copy you can take away.');
  }

  // ============================================================
  // POTVRZENÍ NEVRATNÉ AKCE
  //
  // Sklopná krytka nad spínačem byla skeuomorfní předmět a doktrína ji
  // 20. srpna nahradila dialogem (docs/03-design.md, "Co se stalo se
  // starými předměty"). Dialog stojí ve fragmentu obrazovky, tady je jen
  // jeho chování: otevřít, zaškrtnout, potvrdit, zavřít.
  //
  // Tlačítko zůstává vypnuté, dokud není zaškrtnuto. Plech se odklápěl
  // jedním pohybem, dialog žádá dva vědomé úkony, a to je u mazání dat
  // správně: loktem se nestane ani jedno, ale přečíst se dá jenom věta.
  // ============================================================

  /* ODCHOD DIALOGU, druhá vlna (motion.dev/docs/animate, Motion 12.23;
     P.odejdi v pohyb.js, týž recept jako app.js na dialogy rámu:
     scale(0,96) a 195 ms, tedy odchod kratší než příchod).

     Do téhle vlny dialog mizel skokem na hidden a byl to jediný dialog
     v appce, který odcházel jinak než ostatní: app.js zavírá dialogy
     rámu přes P.odejdi od první vlny. Odchází OKNO, ne závěs: závěs je
     plocha přes celou obrazovku a scale na ní by hnul celým podkladem.
     Okno se po dojezdu vrátí do viditelného stavu, protože P.odejdi mu
     nasadí hidden, a schovaný zůstává jen závěs; jinak by se dialog
     podruhé neotevřel. */
  function zavriPotvrzeni(el) {
    var z = p(el, 'potvrzeni');
    if (!z || z.hidden) return;
    var okno = z.querySelector('.q-dialog');
    function uklid() {
      z.hidden = true;
      if (okno) okno.hidden = false;
      var chk = z.querySelector('[data-akce="rozumim"]');
      if (chk) chk.setAttribute('aria-checked', 'false');
      var ok = z.querySelector('[data-akce="vycistiOpravdu"]');
      if (ok) ok.disabled = true;
    }
    if (okno && typeof P.odejdi === 'function') {
      P.odejdi(okno, { kam: 'scale(0.96)', doba: 195 }).then(uklid);
      return;
    }
    uklid();
  }

  function otevriPotvrzeni(el) {
    var z = p(el, 'potvrzeni');
    if (!z) return false;
    z.hidden = false;
    // TĚLO LAMELAMI, druhá vlna (motion.dev/docs/stagger, Motion 12.23;
    // P.lamely v pohyb.js, krok 32 ms, strop 4 kroky). Dialog má tři
    // kusy obsahu (nadpis, věta, zaškrtnutí) a do téhle vlny naskočily
    // naráz; po sobě je vidět, co se čte v jakém pořadí, a poslední
    // dosedne zaškrtnutí, tedy to, co se má udělat. Tři kroky po
    // 32 ms plus 280 ms lamely je 376 ms, pod stropem 420.
    var telo = z.querySelector('.q-dialog');
    if (telo && typeof P.lamely === 'function') P.lamely(telo);
    Z.cvak('mechanika');
    // Zaostření patří do dialogu, jinak by klávesnice zůstala stát na
    // tlačítku pod závěsem, tedy na něčem, co už není vidět.
    var chk = z.querySelector('[data-akce="rozumim"]');
    if (chk) { try { chk.focus(); } catch (e) {} }
    return true;
  }

  O.data = {
    sestav: function (el) {
      // Plocha na přetažení zálohy si soubor přečte sama a pošle text
      // (kokonut.js, q-nahrani). Kontrolu tvaru dělá zalohuZTextu().
      el.addEventListener('q-nahrano', function (e) {
        var text = e.detail && e.detail.text;
        if (text) zalohuZTextu(String(text));
      });

      // ERASE DRŽÍ PRST, ne ťuknutí. Práh se čte ze značky (1200 ms,
      // zdůvodnění u tlačítka v 22-data.html); bez pohyb.js se držení
      // nenavěsí a zůstane obyčejné ťuknutí z obsluhy níž, protože
      // úkon, který nejde spustit, je horší než úkon bez brzdy.
      var erase = el.querySelector('[data-akce="vycistiOpravdu"]');
      if (erase && typeof P.drzeni === 'function') {
        erase.dataset.drzi = '1';
        P.drzeni(erase, Number(erase.getAttribute('data-drzeni')) || 1200, function () {
          if (erase.disabled) return;
          zavriPotvrzeni(el);
          D.vycisti();
          Z.cvak('mechanika');
          rekni('The device is empty');
        });
      }

      el.addEventListener('click', function (e) {
        // Řazení a stránkování tabulky kolekcí. Stojí PŘED data-akce,
        // protože ani řadicí hlavička, ani stránka žádné data-akce
        // nenesou: jsou to ovladače jedné tabulky, ne úkony obrazovky,
        // a kdyby je nesly, spadly by do rozcestníku úkonů pod tím.
        var host = p(el, 'kolekce');
        if (host) {
          var radit = e.target.closest ? e.target.closest('.q-tabulka-razeni') : null;
          if (radit && host.contains(radit)) {
            var klic = radit.dataset.radit;
            if (host.dataset.radit === klic) {
              host.dataset.smer = host.dataset.smer === 'asc' ? 'desc' : 'asc';
            } else {
              host.dataset.radit = klic;
              host.dataset.smer = 'asc';
            }
            // Řazení začíná od první strany. Zůstat na třetí straně nad
            // jinak seřazeným seznamem znamená dívat se jinam, než kam
            // se člověk díval před ťuknutím.
            host.dataset.strana = '1';
            kolekceTabulka(el);
            Z.cvak('tik');
            return;
          }
          var strana = e.target.closest ? e.target.closest('.q-strana') : null;
          if (strana && host.contains(strana) && strana.dataset.strana) {
            host.dataset.strana = strana.dataset.strana;
            kolekceTabulka(el);
            Z.cvak('tik');
            return;
          }
        }

        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'export') { ulozZalohu(); return; }
        if (akce === 'import') { vyberSoubor(el, 'zaloha'); return; }
        if (akce === 'fakturoid') { vyberSoubor(el, 'faktury'); return; }
        if (akce === 'skladZaloha') { nactiSkladZalohu(); return; }
        if (akce === 'ukazka') {
          // Druhý zámek k tomu schování v kresliData(). Kdo se sem
          // dostane jinudy, ať dostane pravdu, ne vyprázdněný přístroj
          // s hláškou, že jsou data zpátky.
          if (typeof window.Etalon.ukazka !== 'function') {
            rekni('Sample data is not in the live app');
            return;
          }
          D.znovu();
          Z.cvak('mechanika');
          rekni('Sample data is back');
          return;
        }
        if (akce === 'vycisti') {
          // Dialog místo okamžitého smazání. Když ho obrazovka nemá,
          // maže se rovnou: tichý úkon, který se nedá potvrdit, je horší
          // než úkon bez potvrzení.
          if (otevriPotvrzeni(el)) return;
          D.vycisti();
          Z.cvak('mechanika');
          rekni('The device is empty');
          return;
        }
        if (akce === 'rozumim') {
          var zap = b.getAttribute('aria-checked') !== 'true';
          b.setAttribute('aria-checked', zap ? 'true' : 'false');
          var ok = el.querySelector('[data-akce="vycistiOpravdu"]');
          if (ok) ok.disabled = !zap;
          Z.cvak('tik');
          return;
        }
        if (akce === 'zrus') { zavriPotvrzeni(el); Z.cvak('guma'); return; }
        if (akce === 'vycistiOpravdu') {
          // Když je navěšené držení, ťuknutí nemaže: jinak by prst,
          // který tlačítko pustil dřív, spustil úkon právě tím puštěním.
          if (b.dataset.drzi) return;
          zavriPotvrzeni(el);
          D.vycisti();
          Z.cvak('mechanika');
          rekni('The device is empty');
        }
      });

      el.addEventListener('change', function (e) {
        var pole = e.target.closest('[data-pole]');
        if (!pole || !pole.files || !pole.files.length) return;
        if (pole.dataset.pole === 'zaloha') nactiZalohu(pole.files[0]);
        else nactiFaktury(pole.files[0]);
      });
    },

    kresli: kresliData
  };

  // Lišta se kreslí na každé obrazovce, takže neplatný slot se musí
  // opravit hned, ne až se otevře nastavení. Data z IndexedDB dojdou
  // opožděně, proto se to zkusí i po každé změně.
  opravSloty();
  D.pri(opravSloty);
})();
