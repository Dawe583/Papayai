/* ============================================================
   Etalon, rám kolem modulů.

   Čtyři obrazovky, které nejsou modul, ale to, v čem moduly sedí:

     nabidka     devatenact trvalych cest, z toho pet automatizace
     nastaveni   Settings, páčky a hodnoty, které se uloží a projeví
     uvod        první spuštění, gesto medailonu a stav účtu
     data        záloha, export, import a vyčištění

   Rejstřík sem nepatří. Ten skládá build.py ze seznamu obrazovek,
   takže by modul opisoval něco, co už jinde stojí.

   Čtyři pravidla, na kterých tenhle soubor stojí:

   1. Nastavení se ukládá v okamžiku přehození, ne tlačítkem Uložit.
      Páčka drží polohu sama. Kdyby se ukládala zvlášť, měl by přístroj
      dvě pravdy: jednu na obrazovce a druhou uvnitř.
  2. Nabidka drzi vsech devatenact trvalych cest, z toho pet
      automatizace (Leads, Sends, Accounts, Replies, Automations).
      Stare preference vypnutych modulu uz zadnou z techto cest
      neschovavaji.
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
  var Z = window.Etalon.zvuk || {
    cvak: function () {}, nastavZvuk: function () {},
    nastavHaptiku: function () {}
  };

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
  var esc = window.Etalon.esc;

  /** Prázdný stav dat používá místní obrysovou ikonu. Parametr kam ve
      volání zůstává, protože říká, o kterou obrazovku jde. */
  function ikonaPrazdna(jmeno) {
    var ikony = window.Etalon.ikony;
    return ikony && ikony.prazdno ? ikony.prazdno(jmeno) : '';
  }

  // Akce je ctvrty parametr a lezi uvnitr stavu: sousedni tlacitko ve
  // stejne plose prazdno nevyresi (preview/prazdno.cjs, SOUMLUVA AKCE).
  function prazdno(nadpis, veta, kam, akce) {
    return '<div class="prazdno">' +
      ikonaPrazdna('database') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + (akce || '') + '</div>';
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
        console.error('cisloZPole: "' + vzorky[i][0] + '" gave ' + dostal +
          ', expected ' + cekam);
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

  function zapnuty(m) { return true; }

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

  var HLASOVY_MODUL = {
    jm: 'Voice capture', kam: 'zapis', staly: true, utility: true,
    ico: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
      '<path d="M3.5 10v4"/><path d="M8 6.5v11"/><path d="M12 3.5v17"/>' +
      '<path d="M16 6.5v11"/><path d="M20.5 10v4"/></g>'
  };

  var ACTIONS_UTILITY = {
    jm: 'Actions', kam: 'ukony', staly: true, utility: true,
    ico: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
      '<path d="M9 6h11M9 12h11M9 18h11"/>' +
      '<path d="m3.5 6 1.2 1.2L6.8 5M3.5 12l1.2 1.2L6.8 11M3.5 18l1.2 1.2L6.8 17"/></g>'
  };

  function znackaModulu(m, edit) {
    var vyp = m.staly ? false : !zapnuty(m);
    var pocet = edit ? 0 : ceka(m.kam);
    var atr = edit
      ? ' data-akce="prepni" data-jm="' + esc(m.jm) + '"' +
        ' role="switch" aria-checked="' + (vyp ? 'false' : 'true') + '"'
      : ' data-go="' + esc(m.kam) + '"' + (m.utility ? ' data-menu-utility' : '');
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
    // Odezvu dotyku vlastní společná třída klik. Menu proto nepřidává
    // vlastní zář ani transformaci, které by při volbě pohnuly řádkem.
    return '<button class="mod' + (vyp ? ' vyp' : '') + '"' + atr + '>' +
      '<span class="q-polozka klik">' +
      '<span class="znak"><span class="q-odznak">' +
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + m.ico + '</svg>' +
      (pocet ? '<i class="znak akcent prijel">' + (pocet > 99 ? '99+' : pocet) + '</i>' : '') +
      '</span></span>' +
      '<span class="telo"><span class="lbl">' + esc(m.jm) + '</span></span>' +
      (edit ? '<span class="akce"><span class="q-chip mala prijel' +
        (vyp ? '' : ' uspech') + '">' + (vyp ? 'Off' : 'On') + '</span></span>' : '') +
      '</span></button>';
  }

  /** Obsazení lišty do BOKU nabídky. Nabídka je mapa míst; lišta jsou
      čtyři z nich, na které se dá sáhnout bez ní. Které to jsou, se
      ze seznamu přečíst nedá, protože ten je řadí podle modulů,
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

  // Menu má tři čitelné skupiny na jedné ploše. Skupina mění jen
  // informační hierarchii, ne pořadí ani dostupnost cílů.
  var MENU_SKUPINY = [
    { id: 'focus', nazev: 'Focus', cile: ['prehled', 'zakazky', 'vyhled', 'kasa', 'hromadka', 'zapis', 'ukony'] },
    { id: 'work', nazev: 'Work', cile: ['klienti', 'pipeline', 'nabidky', 'sliby', 'kalendar'] },
    // Čtyři pracovní obrazovky LinkedInu (Leads, Sends, Accounts,
    // Replies) tu do 26. září 2026 chyběly, ačkoliv jsou v
    // Etalon.data.MODULY (preview/data.js:2204-2211) i ve statickém
    // opisu v preview/screens/02-nabidka.html, a jejich správa podle
    // téhož MODULY patří sem, ne do Automations. seskupMenu() vrátil
    // pro ně prázdný řádek, takže v appce nebyly vidět, zatímco
    // galerie je ukazovala: referenční snímek nabídky, kterou appka
    // nemá. Preview/build.py:579 porovnává MODULY proti fragmentu, tenhle
    // třetí seznam nikdo neporovnával.
    // Board stojí mezi nimi proto, že to slibují
    // preview/build.py:209-211 a docs/15-rozdelovnik-reporty-github.md:52
    // ("V nabídce stojí jako Board"); do té doby chyběl v obou
    // seznamech, takže se v nabídce nikdy neukázal.
    // Pořadí drží preview/data.js: board před report, pak Leads, Sends,
    // Accounts, Replies, Automations.
    { id: 'system', nazev: 'Tools', cile: ['seo', 'github', 'board', 'report', 'automation-leads', 'automation-sends', 'automation-accounts', 'automation-replies', 'automation', 'nastaveni'] }
  ];

  function seskupMenu(videt, edit) {
    var podle = {};
    videt.forEach(function (m) { podle[m.kam] = m; });
    return MENU_SKUPINY.map(function (skupina) {
      var radky = skupina.cile.map(function (kam) {
        return podle[kam] ? znackaModulu(podle[kam], edit) : '';
      }).join('');
      if (!radky) return '';
      var id = 'menu-skupina-' + skupina.id;
      return '<section class="menu-skupina" data-menu-group="' + skupina.id + '" aria-labelledby="' + id + '">' +
        '<h2 id="' + id + '" class="menu-skupina-nazev">' + skupina.nazev + '</h2>' +
        '<div class="menu-radky">' + radky + '</div></section>';
    }).join('');
  }

  function kresliNabidku(el) {
    var zap = zapnuteModuly();
    // Bez jediného zapnutého modulu se nabídka otevře rovnou v úpravě.
    // Jinak by na desce nebylo nic, čeho se chytit, a cesta zpátky
    // by vedla jen přes vymazání dat.
    var edit = false;
    // Voice capture je samostatny modul rozcestniku. Otevre Capture,
    // ale mikrofon nezapina; nahravani zacina az ovladacem uvnitr modulu.
    var videt = edit ? D.MODULY : zap.concat([HLASOVY_MODUL, ACTIONS_UTILITY]);

    var mods = p(el, 'mods');
    var kod = seskupMenu(videt, edit);
    slozeni(mods, kod);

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
    ukaz(el, 'napoveda', false);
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
       nepřihlásil, stojí místo jména prázdný stav, ne jméno vymyšlené:
       "At the device" znělo jako jméno člověka a na podobizně z něj
       zbyla iniciála A. Podobizna bez písmena je prázdný stav, který je
       pravdivý, a prázdný řádek navíc vypadá jako nenačtený, proto
       druhý řádek nese větu. Iniciála je pro oči, odečítač ji přeskočí. */
    var u = window.Etalon.ucet;
    var kdo = (u && typeof u.kdo === 'function') ? u.kdo() : null;
    var jmeno = D.jmenoCloveka(D.ja());
    pis(el, 'ucetJmeno', jmeno || (kdo ? 'Signed in' : 'Not signed in'));
    pis(el, 'ucetIni', jmeno ? jmeno.charAt(0).toUpperCase() : '');
    pis(el, 'ucetMail', (kdo && kdo.mail) ? kdo.mail
      : (kdo ? 'the account has no address' : 'nothing is written to the database'));
    // Cesta do úpravy pro toho, kdo podržení nesvede: čtečky a spínače
    // posílají jen prostý klik. Tlačítko je vizuálně schované a v úpravě
    // zhasne, protože už není kam vést.
    ukaz(el, 'uprava', false);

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
     shunterh (motion.dev/docs/stagger, Motion 12.23; P.slova rozseká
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
      // Fifteen permanent destinations use native button activation.
      // Holding a module must never enter the removed hidden editing mode.
      upravy = false;
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'packa') { prehodPacku(b); return; }
        if (b.dataset.akce === 'auto') skinPodleSystemu();
      });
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
    // Haptika je defaultně ZAPNUTÁ, jako byla vždy. Vypne ji až
    // výslovné false, stejně jako svetlo na řádku výš. Klíč, který v
    // datech vůbec není, se tedy čte jako true a ne jako false. Kdyby
    // to bylo obráceně, krok 2 by vypnul vibraci všem, kdo si ji
    // nikdy nepřepínal, a to by byla regrese, ne oprava.
    if (klic === 'haptika') return n.haptika !== false;
    // Legacy stav plochy bez aktualniho ovladace. D12 drzi kuzi plochy
    // (body:is(.skin-den,.skin-noc)) jako neumorfni zaklad; stare n.plochy se kvuli kompatibilite uklada,
    // ale vzhled ani LG neridi. Viditelna packa pouziva samostatne liquid.
    if (klic === 'plochy') return n.plochy !== true;
    return n[klic] === true;
  }

  /* HAPTIKA JE VOLITELNÁ. Krok 2 z docs/apple-plans/10-technologies.md.
     Apple v playing-haptics: "Make haptics optional" a "Let people turn
     off or mute haptics, and make sure people can still enjoy your app or
     game without them." Do 28. září tu přepínač nebyl a haptika běžela
     vždycky, viz zvuk.js:27.

     VÝCHOZÍ STAV SE NEMENÍ. Volitelný není totéž co vypnutý. Kdo si
     haptiku nezapne, musí dostat přesně to, co dostával před krokem 2,
     tedy vibraci. Proto stavPacky čte chybějící klíč jako true, stejně
     jako to dělá u svetla, a zvuk.js má hapnuto = true. Plán v
     10-technologies.md:697 psal do výchozího nastavení haptika: false, a
     to by všem sebralo vibraci najednou, což je regrese, ne oprava.

     PODMÍNKU MÁ ZVUK.JS, NE TADY. Tady je jen páčka. Vibrace se řeže u
     zdroje, v cvak() na zvuk.js:217, a to je jediné místo v repu, kde
     vibrace vznika. Tady se jen zapisuje stav a volá se nastavHaptiku,
     stejně jako u zvuku, kde to dělá nastavZvuk.

     KLÍČ JE haptika V nastavení, vedle zvuk. Klíč do data.js:250 nedostal
     a potřebovat ho nemusí, protože chybějící klíč se tu čte jako true.
     Stejně jako zvuk se ukládá do dat, ne do localStorage zarizeni, viz
     ZARIZENI_KLICE v data.js:630, která haptiku neobsahuje. */
  function haptikaJde() {
    return !!(window.navigator && typeof window.navigator.vibrate === 'function');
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
    } else if (klic === 'haptika') {
      // Nejdřív zápis, pak předání do zvuk.js, stejné pořadí jako u
      // zvuku: kdyby to bylo obráceně, páčka by na chvíli kázala stav,
      // který v datech ještě není.
      D.nastav('haptika', !byl);
      Z.nastavHaptiku(!byl);
    } else if (klic === 'liquid') {
      D.nastav('liquid', !byl);
      // Zápis výš překreslil obrazovku ještě nad starou třídou na body,
      // takže by přepínač a jméno kůže stály o krok pozadu. Až teď se
      // třída nasadí a kreslí se pravda. Stejný krok jako u skinu v
      // skinPodleSystemu() výš, jen tady bez mluvení do reproduktoru.
      if (a) a.nastavRezimy();
      projev();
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

  /** Lidé v pracovním prostoru. Seznam členů, ne přepínač identity:
      kdo sedí u přístroje, určuje přihlášený účet (data.ja) a na téhle
      obrazovce se nevolí. Demo přepínač "kdo je u zařízení" je pryč.

      Řádek nese zobrazované jméno a jméno na GitHubu. Kdyby se
      přejmenováním člověka měnilo i to, co stojí v datech, zůstal by
      v poli kdo viset mrtvý řetězec, přesně jako u vypnutých modulů
      v nastaveni.vypnute.

      Zapsané jméno na GitHubu ve značkách schválně nestojí, i když ho
      řádek nese. Složení se přepisuje jen při změně kódu, takže by se
      pole přepsalo pod rukou pokaždé, když se v přístroji hne cokoli
      jiného. Hodnotu tam dosadí kresliLidi() přes doPole(). */
  function radkyLidi() {
    return D.lide().map(function (c) {
      var jm = c.jm || String(c.id);
      // Člověk je člen pracovního prostoru, ne přepínač identity: kdo
      // sedí u přístroje, určuje přihlášený účet (data.ja), a ten se tu
      // nevolí. Jméno je tlačítko, které otevře plachtu s úpravou
      // (q-podobizna-volba); pole za ním nese jméno na GitHubu pro
      // Board a Report.
      return '<div class="row">' +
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

  /** Lidé na displej. Popisek zavřené zásuvky říká, kdo je přihlášený,
      protože identita je teď účet, ne lokální volba. Jméno na GitHubu
      tam nepatří: je to údaj, který se nastaví jednou a pak se na něj
      nekouká. */
  function kresliLidi(el) {
    var op = D.ja() || '';
    pis(el, 'lidePopis', op
      ? 'People, ' + D.jmenoCloveka(op) + ' signed in'
      : 'People in the workspace');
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

  // ============================================================
  // PRAVIDLA
  //
  // Ctverice z 97-pravidla.js (R5, TICHO, RUNWAY, ZALOHA). Vypnute klice
  // lezi v nastaveni.vypnutaPravidla, prazdne pole znamena vse zapnuto.
  // Stav cte helper jeZapnuto z kontextu pravidel, takze se logika
  // nedvoji: kdyz se zmeni vypnuta v 97-pravidla.js, plati to i tady.
  // Uklada se hned pri prehozeni, stejne jako ostatni prepinace.
  // ============================================================

  function pravidlaVypnuta() {
    var n = D.db ? D.db.nastaveni : null;
    var v = n ? n.vypnutaPravidla : null;
    return Array.isArray(v) ? v : [];
  }

  function pravidloZapnuto(klic) {
    var PR = window.Etalon.pravidla;
    if (PR && typeof PR.kontext === 'function') {
      try { return PR.kontext().jeZapnuto(klic); } catch (e) {}
    }
    return pravidlaVypnuta().indexOf(klic) < 0;
  }

  function prehodPravidlo(klic) {
    var vypnuta = pravidlaVypnuta().slice();
    var i = vypnuta.indexOf(klic);
    if (i >= 0) vypnuta.splice(i, 1);
    else vypnuta.push(klic);
    D.nastav('vypnutaPravidla', vypnuta);
    Z.cvak('kov');
    rekni(pravidloZapnuto(klic) ? klic + ' on' : klic + ' off');
    projev();
  }

  function kresliPravidla(el) {
    el.querySelectorAll('[data-akce="pravidlo"]').forEach(function (b) {
      b.setAttribute('aria-checked', pravidloZapnuto(b.dataset.klic) ? 'true' : 'false');
    });
    var vypnuta = pravidlaVypnuta();
    var zapnuto = 4 - vypnuta.length;
    if (zapnuto < 0) zapnuto = 0;
    if (zapnuto > 4) zapnuto = 4;
    pis(el, 'pravidlaPopis', zapnuto === 4 ? 'Rules, all on'
      : (zapnuto === 0 ? 'Rules, all off' : 'Rules, ' + zapnuto + ' on'));
  }

  // ============================================================
  // AUTOMATION CONNECTION
  //
  // Test spojení. Čte vlastní přihlášenou relaci Papayai, stejně
  // jako 96-lautomation.js a 42-automation.html ve spojeni(): adresa,
  // klíč a token jdou z přihlášeného účtu. Žádná adresa ani klíč se
  // tu neukládá a v této zásuvce není pole, které by je ukládalo.
  //
  // PŘED SLOUČENÍM TU BYL JINÝ MODEL. Ručně vyplněná adresa cizí
  // databáze, anon klíč vedle ní a zápis do nastaveni.lautomation
  // {url, key, podpis} ve funkci ulozLau(). Přihlášená relace ten
  // model nahradila, všechna tři jména zmizela z obrazovky i z kódu,
  // takže ulozLau() i lauSpojeni() byly mrtvé a jsou pryč. Pole
  // D.nastaveni.lautomation zůstalo prázdné jen ve výchozích datech,
  // aby se nerozbila záloha ze starší verze; nic do něj nezapisuje a
  // nic z něj nečte.
  // ============================================================

  /** Stav připojení na displeji. Popisek zavřené zásuvky nese to hlavní,
      co je uvnitř: jestli je co číst. Hlášku po testu tu kresba maže,
      protože patří k jednomu pokusu, ne ke stavu.

      DVA STAVY, a rozhoduje jen přihlášená relace: je-li token,
      Papayai projekt je čitelný, a popisek to musí říct, jinak by
      člověk hledal vadu v síti. Bez tokenu se nepíše nic jiného
      než "sign in first" a neexistuje žádná půlka připojení, která
      by stav jinak rozhodovala. */
  function kresliLau(el) {
    var u = window.Etalon.ucet;
    var connected = u && u.token && u.token();
    pis(el, 'lauPopis', connected ? 'Automation, Papayai project' : 'Automation, sign in first');
    var box = p(el, 'lauStavBox');
    if (box) box.hidden = true;
  }

  /** Test spojení. Jeden REST dotaz (PostgREST) na li_leads s apikey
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

    var u = window.Etalon.ucet;
    var url = u && u.adresa && u.adresa();
    var key = u && u.klic && u.klic();
    var token = u && u.token && u.token();
    if (!url || !key || !token) { hlas('varovani', 'Sign in to Papayai first.'); return; }

    hlas('varovani', 'Testing the connection...');
    var access = window.Etalon.liAccess;
    (access ? access.check(true) : Promise.reject(new Error('Automation module is not loaded.'))).then(function () {
      return window.fetch(url + '/rest/v1/li_leads?select=id&limit=1', {
      headers: { apikey: key, Authorization: 'Bearer ' + token }
      });
    }).then(function (r) {
      if (r.ok) { hlas('uspech', 'Connection works. The leads table answered.'); return; }
      if (r.status === 401 || r.status === 403) {
        hlas('pozor', 'Your session was rejected. Sign in again.');
        return;
      }
      if (r.status === 404) { hlas('pozor', 'Table li_leads not found. Apply the LinkedIn migrations to the Papayai project.'); return; }
      hlas('pozor', 'The project answered ' + r.status + '.');
    }, function (error) {
      hlas('pozor', error.message || 'Could not reach the project. Check the network.');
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
        nadpis: m.jm,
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
    // Haptika se ukáže jen tam, kde přístroj umí vibrovat. Bez API by
    // přepínač visel a nedělal nic, a to je horší než jeho nepřítomnost.
    // Safari na iOS je přesně ten případ, viz haptikaJde() výš.
    ukaz(el, 'radekHaptika', haptikaJde());
    // Stav se předává i tady, ne jen v přehození páčky. Kresli běží při
    // každé změně dat, takže tudy prochází i návrat ze zálohy, který
    // páčku obejít nemusí. Doktrína jedné cesty: zápis jinde není.
    Z.nastavHaptiku(stavPacky('haptika'));
    // Odkud se skin bere, drží popisek. Hloubka ani poloha páčky to samy
    // neunesou: obojí říká jen tma nebo světlo, ne kdo o tom rozhoduje.
    pis(el, 'skinPopis', stavPacky('auto') ? 'follows the system' : 'set by hand');
    // Slunce v tlačítku pramene skinu (q-btn.skin) čte data-skin: den
    // nebo noc. Kresba je v knihovna.css, tady jen stav, aby se dvě
    // podoby téhož ovladače nemohly rozejít.
    var pramen = el.querySelector('.q-btn.skin[data-akce="auto"]');
    if (pramen) pramen.setAttribute('data-skin', stavPacky('tma') ? 'noc' : 'den');

    /* ÚČET V HARMONICE PŘÍSTROJ, druhá vlna (Kokonut UI
       user-account-menu.tsx, q-ucet). Prázdný stav účtu, viz druhý
       stejný blok v kresliUpravy: jméno, které není, se nenapodobňuje,
       a podobizna zůstane bez písmena. */
    var u = window.Etalon.ucet;
    var kdo = (u && typeof u.kdo === 'function') ? u.kdo() : null;
    var jmeno = D.jmenoCloveka(D.ja());
    pis(el, 'ucetJmeno', jmeno || (kdo ? 'Signed in' : 'Not signed in'));
    pis(el, 'ucetIni', jmeno ? jmeno.charAt(0).toUpperCase() : '');
    pis(el, 'ucetMail', (kdo && kdo.mail) ? kdo.mail
      : (kdo ? 'the account has no address' : 'nothing is written to the database'));

    doPole(el, 'limitDPH', D.cislo(n.limitDPH));

    kresliPenize(el, n);
    kresliCenik(el, n);
    /* ZE ŠUPLÍKU VEN KOUKÁ JEN HLAVA. Každá harmonika v Nastavení nese
       ve svém popisku to hlavní, co je uvnitř, viz cenikPopis,
       lidePopis a listaPopis. Rozdělení bloku Device na Appearance a
       Device (krok 3 tohoto plánu, docs/apple-plans/09-patterns.md:718)
       rozdělilo i tohle: skin se přesunul do Appearance, takže jeho stav
       hlásí Appearance. Zařízení hlásí účet, protože účet je jediné, co
       uvnitř není přepínač a co se mění zvenčí, ne dotykem na páčku.

       Oba popisky jsou věta, ne štítek verzálkami, viz komentář u .nm
       v 13-nastaveni.html. */
    pis(el, 'vzhledPopis', 'Appearance, skin ' +
      (stavPacky('auto') ? 'follows the system' : (stavPacky('tma') ? 'Night' : 'Day')));
    pis(el, 'pristrojPopis', 'Device, ' + (kdo ? 'signed in' : 'not signed in'));
    // D12: radek nese nazev volitelneho prepinace, ne jmeno zakladni kuze.
    // Neumorfismus je vzdy aktivni a stare n.plochy se tu nevyhodnocuje;
    // jediny aktualni prepinac materialu je liquid.
    pis(el, 'povrchKuz', 'Liquid Glass');
    var vypinacKuze = el.querySelector('[data-akce="packa"][data-klic="liquid"]');
    if (vypinacKuze) vypinacKuze.setAttribute('aria-label', 'Liquid Glass');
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
    kresliPravidla(el);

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
        if (akce === 'upravCloveka') { otevriCloveka(el, b.dataset.kdo); return; }
        if (akce === 'lauTest') { lauTest(el); return; }
        if (akce === 'pravidlo') { prehodPravidlo(b.dataset.klic); return; }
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

  /* JMÉNO NA ÚVODU. Událost q-podobizna nese jméno z pole, to jde do
     dat naráz, protože je to jedno rozhodnutí.

     KDO TO JE, NENÍ OTÁZKA. Přihlášený účet určuje identitu (D.ja), a
     "Kdo jsi" na něm nic nemění. Formulář se ptá jen na jméno, kterým
     se člověk chce v seznamu ukázat, a zapisuje je tomu člověku, který
     je v seznamu přihlášený.

     DŘÍV se tu hledal člověk podle iniciály ze tří výchozích lidí
     (M, D, O) a jméno se přepsalo jemu, komu seděla. Od 25. září je
     výchozí seznam jediný, totiž účet, a s ním by písmeno nesouhlasilo
     skoro nikdy: zápis by tiše skončil a jméno by se ztratilo.

     JMÉNO SE ZAPISUJE PŘES D.zmen, protože data.js nemá funkci na
     přejmenování člověka a přidávat ji sem nejde, data.js patří v téhle
     vlně jinému staviteli. Zapisuje se jen do existujícího seznamu:
     kdyby v datech ještě žádný nebyl, čtení by couvlo na výchozí kopii
     a zápis by se ztratil (data.js, lideProZapis říká proč). */
  function zapisKdo(detail) {
    var jmeno = String((detail && detail.jmeno) || '').trim();
    var id = D.ja();
    if (!jmeno || !id) return;
    var c = D.clovek(id);
    if (c && c.jm === jmeno) return;
    D.zmen(function (d) {
      var l = d.nastaveni && d.nastaveni.lide;
      if (!Array.isArray(l)) return;
      l.forEach(function (x) { if (x && x.id === id) x.jm = jmeno; });
    });
  }

  /* Předvyplnění jména na úvodu. Podobizna a pole si vezmou jméno,
     které člověk v seznamu už má, tedy typicky e-mail účtu. Jednou:
     kdyby se to dělo při každém překreslení, smazané pole by se
     prázdné vyplnilo samo. Bez relace zůstane prázdné a průvodce je
     stejný jako dřív, jen bez psaného jména. */
  function kresliKdo(el) {
    var form = el.querySelector('#uvod-kdo');
    if (!form || form.getAttribute('data-kdo-predlno') === 'ano') return;
    form.setAttribute('data-kdo-predlno', 'ano');
    var jmeno = D.jmenoCloveka(D.ja());
    var znak = jmeno ? jmeno.charAt(0).toUpperCase() : '';
    form.setAttribute('data-podobizna', znak);
    var av = form.querySelector('.q-avatar');
    if (av) { av.textContent = znak; av.setAttribute('data-podobizna', znak); }
    var pole = form.querySelector('.q-pole-vstup');
    if (!pole || !jmeno) return;
    pole.value = jmeno.slice(0, Number(pole.getAttribute('maxlength')) || 20);
    var pocet = form.querySelector('.q-podobizna-volba-pocet');
    if (pocet) pocet.textContent = pole.value.length + '/20';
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
      // Jméno na úvodu jde až poslední, aby pole nebylo prázdné.
      kresliKdo(el);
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

  // ============================================================
  // KONTROLA TVARU ZÁLOHY, KROK 9 PLÁNU
  // docs/apple-plans/07-inputs.md:503.
  //
  // PROČ TO VADÍ, a proč je to horší než pád brány. Před krokem 9
  // jeEtalon() kontrolovala JENOM tvar: že to je objekt, že nastaveni.sloty
  // a nastaveni.vypnute jsou pole a že všech deset klíčů z TABULKY jsou
  // pole. Typ hodnot uvnitř nikdo nehlídal. Záloha se tedy načetla,
  // D.import() ji přijal a od té chvíle nesla data, která neodpovídají
  // tomu, jak je appka píše. To není pád, to je tichá chyba, která se
  // projeví až později, a to je ta nejhorší forma.
  //
  // KONKRÉTNÍ PŘÍKLAD, proč nejde o hypotézu. migruj() v data.js:1443-1446
  // dělá `var od = x.verze || 0;` a pak `for (var v = od + 1; v <= VERZE; v++)`.
  // Když je verze v souboru řetězec "18", je od + 1 řetězec "181", porovnání
  // "181" <= 18 je false a MIGRACE SE NESPUSTÍ VŮBEC. Soubor se tváří
  // načtený, chybějící pole se nedoplní a ty se to dozvědíš na nejhorším
  // místě za týden. Stejně tak zůstatek místo čísla: D.vyhled() a odtok()
  // v data.js s ním počítají a nepoznají, že je to text.
  //
  // ODKUD SE BERE TABULKA TYPŮ, A PROČ TO NENÍ PSANÝ SEZNAM. ROZHODNUTO
  // 2. října 2026, poté co padla možnost dát tabulku typů do data.js.
  //
  // ZDROJ PRAVDY JE ŽIVÁ DATABÁZE, D.db. Ne seznam v tomto souboru a ne
  // seznam v data.js. Typ se ptá u databázze, která je definici přesná
  // vždycky: cokoli appka zapisuje, je v téže databázi číslo, kde se píše
  // číslo, a to se nemůže rozejít, protože je to tatáž hodnota.
  //
  // ODMRÍKNUTÁ VARIANTA, aby se o ní někdo znovu nepýtal: manifest typů
  // v data.js vedle osivo(), vyexportovaný ven. Zněla rozumně, osivo()
  // je definice tvaru, bylo by to "na patném místě". Je špatná proto, že
  // je psaná RUKOU. Osivo() je sám sebe definice, kterou appka plní, takže
  // se nemůže rozejít s tím, co je v databázi. Ručně psaný seznam se
  // rozejde tichounce v den, kdy někdo přidá pole nebo přepíše jeho typ,
  // a nepozná to nikdo, protože porovnání je pak už jen mezi dvěma
  // seznamy, ne mezi seznamem a pravdou. To je přesně ta chyba, kterou
  // v téhle appce splácal někdo se skleněnou stupnicí. DRUHÉ MÍSTO, KDE
  // JE PRAVDA, JE VŽDYCKY CHYBA; odvozování je jedno místo, takže zůstává.
  //
  // A PROČ ANI NENÍ CO ODTOVZOVAT V OSMÍ PRÁZDNÝCH TABULKÁCH. osivo()
  // v data.js:187-363 je neveřejný, v repu není žádný soubor s popisem
  // typů polí a žádná ukázková záloha v repu neleží. V těch osmi
  // tabulkách proto není jediný živý řádek, z něhož by se typ vzal, a
  // vzít ho jinde znamená psát ho odhadnutím. Odhad není měření.
  //
  // JEDNO OKNO, PROČ NIC NELETA. Zkontroluje se jen to, co je v databázi
  // neprázdné a co import nepřepíše. Tím jsou nastaveni (celé, každé
  // pole), cenik a checklisty, které osivo() plní vždycky, a nejvyšší
  // čísla databáze, kde je verze a zalozeno. Osm ostatních tabulek je
  // v osivu() PRÁZDNÝCH, takže v živých datech není jediný jejich řádek,
  // z něhož by se dal typ vzít, a to je ta věta, kterou tady nechávám
  // otevřenou, protože zavřít ji bez vymyšlení typů nejde.
  //
  // CO Z TOHO ZATÍM VYPLÝVÁ A ŘEKNI TO NEJASNĚJI. Vyplývá z toho, že se
  // NESMÍ změnit, až někdo přidá řádek do některé z osmi tabulek: až
  // potom se v živých datech objeví první řádek a reference pro něj
  // existuje. Ten okamžik je poznat, není třeba ho hledat, a kdo přidává
  // tabulku, je právě ten, kdo by měl vědět, že jí tím hlídka začne
  // krytá být. Ticho by tam být nemělo.
  //
  // PROČ TO NEODMÍTNĚ VLASTNÍ ZÁLOHU. Reference je D.db, tedy data
  // TOHOTO přístroje, ze kterých ta záloha kdysi vyšla. Cokoli appka
  // sama zapsala, prochází. Nepřijde se jen soubor, který s daty tohoto
  // přístroje nesouhlasí, a to je právě ta tichá chyba. Kdyby se to
  // někdy rozbilo, musela by se nejdřív rozbít appka, ne tato hlídka.
  // ============================================================

  // Proč poslední zamítnutí nejde ven jako návratová hodnota: jeEtalon()
  // je volaná ze tří míst (soubor, plocha na přetažení, záloha v paměti
  // skladu) a všem třem je k dobru jedna věta, ne pravda/nepravda.
  var duvodZamitnuti = '';

  /** Jméno typu hodnoty, jak ho větě na displeji potřebuje člověk.
      Anglicky, protože ta slova jdou do hlášky a hláška je anglická. */
  function typHodnoty(x) {
    if (x === null) return 'nothing';
    if (Array.isArray(x)) return 'a list';
    if (typeof x === 'object') return 'a record';
    if (typeof x === 'number') return 'a number';
    if (typeof x === 'string') return 'text';
    if (typeof x === 'boolean') return 'true or false';
    return typeof x;
  }
  /** Řádek tabulky musí být záznam. Před krokem 9 prošlo i ["ahoj"],
      [null] i [[1,2]], protože Array.isArray(x[k]) říká jen to, že je to
      pole, ne to, co je v něm. */
  function jeZaznam(x) {
    return !!x && typeof x === 'object' && !Array.isArray(x);
  }

  /** Hloubka, do které se typy porovnávají. Šest je rezerva nad
      nastaveni.cenik (dvě úrovně); hlubší data nejsou v okně importu. */
  var HLOUBKA_MAX = 6;

  function typSedi(reference, cizi, cesta, hloubka, kam) {
    // Reference, která je prázdná, o typu nic neví a učit se z ní
    // nesmíme: github je v osivu() null, takže bez tohoto pravidla by
    // byl každý připojený přístroj zavřený a nepřipojený otevřený.
    if (reference === null || reference === undefined) return true;
    // Cizi prázdno projde všude. "Nevyplněno" je legitimní hodnota
    // u každého volitelného pole a optovnull to nedělá.
    if (cizi === null) return true;
    if (hloubka > HLOUBKA_MAX) return true;
    var a = typHodnoty(reference), b = typHodnoty(cizi);
    if (a !== b) {
      var msg = 'The file has ' + cesta + ' as ' + b + ', but this app writes ' + a + ' there.';
      if (kam && Array.isArray(kam)) kam.push(msg);
      else duvodZamitnuti = msg;
      return false;
    }
    if (a === 'a list') {
      // Prázdná reference typ prvků nezná a plná hodnota je jen jeden
      // vzor: pole slotů je stejnorodé a v nastavení je jen jedno.
      if (!reference.length) return true;
      for (var i = 0; i < cizi.length; i++) {
        if (!typSedi(reference[0], cizi[i], cesta + ' item ' + (i + 1), hloubka + 1, kam)) return false;
      }
      return true;
    }
    if (a === 'a record') {
      for (var k in cizi) {
        if (!Object.prototype.hasOwnProperty.call(cizi, k)) continue;
        // Klíč, kterého tato verze nezná, se nechá migraci: novější
        // záloha v starší appce je jiná otázka než zkažená záloha.
        if (!Object.prototype.hasOwnProperty.call(reference, k)) continue;
        if (!typSedi(reference[k], cizi[k], cesta + '.' + k, hloubka + 1, kam)) return false;
      }
      return true;
    }
    return true;
  }

  function jeEtalon(text) {
    duvodZamitnuti = '';
    var x;
    try { x = JSON.parse(text); } catch (e) { duvodZamitnuti = 'The file does not read as JSON.'; return false; }
    if (!x || typeof x !== 'object' || Array.isArray(x)) { duvodZamitnuti = 'The file is not a record.'; return false; }
    if (!x.nastaveni || typeof x.nastaveni !== 'object' || Array.isArray(x.nastaveni)) { duvodZamitnuti = 'The file has no settings.'; return false; }
    if (!Array.isArray(x.nastaveni.sloty) || !Array.isArray(x.nastaveni.vypnute)) { duvodZamitnuti = 'The tab list in the file does not read as a list.'; return false; }
    if (!TABULKY.every(function (k) { return Array.isArray(x[k]); })) {
      duvodZamitnuti = 'The file is missing one of the ' + TABULKY.length + ' collections.';
      return false;
    }

    // Řádek tabulky musí být záznam, jinak se v něm nepozná ani jedno
    // pole a každý kreslící modul s ním dělá si co chce.
    for (var t = 0; t < TABULKY.length; t++) {
      var radky = x[TABULKY[t]];
      for (var r = 0; r < radky.length; r++) {
        if (jeZaznam(radky[r])) continue;
        duvodZamitnuti = 'Item ' + (r + 1) + ' of ' + TABULKY[t] + ' is not a record.';
        return false;
      }
    }

    var db = (D && D.db) ? D.db : null;
    if (!db) return true;

    // Nastavení, celé. Tohle je ta část, která dnes mlčela a na kterou
    // je krok 9 postaven: z ní se počítá runway a odtok.
    if (!typSedi(db.nastaveni, x.nastaveni, 'nastaveni', 0)) return false;

    // Nejvyšší čísla databáze: verze a zalozeno. verze je to nejtišší
    // pole ze všech, viz důvod v hlavičce.
    for (var v in x) {
      if (!Object.prototype.hasOwnProperty.call(x, v)) continue;
      if (v === 'nastaveni' || TABULKY.indexOf(v) >= 0) continue;
      if (!Object.prototype.hasOwnProperty.call(db, v)) continue;
      if (!typSedi(db[v], x[v], v, 0)) return false;
    }

    // Dvě tabulky, které osivo() plní vždycky, takže se z nich typ
    // řádku vzít dá a je stejný na každém přístroji. cenik je jediný
    // seznam řádků s číslem mimo nastavení, a právě to je případ, který
    // plán v B5 popisoval.
    var referenceTabulky = ['cenik', 'checklisty'];
    for (var g = 0; g < referenceTabulky.length; g++) {
      var jmeno = referenceTabulky[g];
      var vzor = db[jmeno];
      if (!Array.isArray(vzor) || !vzor.length) continue;
      for (var w = 0; w < x[jmeno].length; w++) {
        if (!typSedi(vzor[0], x[jmeno][w], jmeno + ' item ' + (w + 1), 0)) return false;
      }
    }
  /** Dry-run validace importu zálohy. Nic nezapisuje, nic nemění v db.
      Vrací:
        { valid: false, duvod: string }            – záloha není použitelná
        { valid: true, duvod: null, zmeny: {...} } – použitelná, zmeny co by se změnilo
      `typSedi` dostává 5. parametr kam (pole), takže globální
      `duvodZamitnuti` se při dry-runu nedotýká.
  */
  function dryRunImport(text) {
    var vysledek = { valid: false, duvod: null, zmeny: null };
    var x, db, chyba;

    // 1. Tvar souboru (stejné kontroly jako jeEtalon, ale výsledek do objektu)
    try { x = JSON.parse(text); } catch (e) {
      vysledek.duvod = 'The file does not read as JSON.';
      return vysledek;
    }
    if (!x || typeof x !== 'object' || Array.isArray(x)) {
      vysledek.duvod = 'The file is not a record.';
      return vysledek;
    }
    if (!x.nastaveni || typeof x.nastaveni !== 'object' || Array.isArray(x.nastaveni)) {
      vysledek.duvod = 'The file has no settings.';
      return vysledek;
    }
    if (!Array.isArray(x.nastaveni.sloty) || !Array.isArray(x.nastaveni.vypnute)) {
      vysledek.duvod = 'The tab list in the file does not read as a list.';
      return vysledek;
    }
    if (!TABULKY.every(function (k) { return Array.isArray(x[k]); })) {
      vysledek.duvod = 'The file is missing one of the ' + TABULKY.length + ' collections.';
      return vysledek;
    }

    // 2. Každý řádek každé tabulky musí být záznam
    for (var t = 0; t < TABULKY.length; t++) {
      var radky = x[TABULKY[t]];
      for (var r = 0; r < radky.length; r++) {
        if (jeZaznam(radky[r])) continue;
        vysledek.duvod = 'Item ' + (r + 1) + ' of ' + TABULKY[t] + ' is not a record.';
        return vysledek;
      }
    }

    db = (D && D.db) ? D.db : null;
    if (!db) {
      vysledek.valid = true;
      vysledek.zmeny = prazdneZmeny(x);
      return vysledek;
    }

    // 3. Typové srovnání nastavení – chyba se sbírá lokálně, ne do globálu
    chyba = [];
    if (!typSedi(db.nastaveni, x.nastaveni, 'nastaveni', 0, chyba)) {
      vysledek.duvod = chyba[0] || 'Settings do not match this device.';
      return vysledek;
    }

    // 4. Nejvyšší čísla databáze: verze a zalozeno a další mimo nastavení a tabulky
    for (var v in x) {
      if (!Object.prototype.hasOwnProperty.call(x, v)) continue;
      if (v === 'nastaveni' || TABULKY.indexOf(v) >= 0) continue;
      if (!Object.prototype.hasOwnProperty.call(db, v)) continue;
      chyba = [];
      if (!typSedi(db[v], x[v], v, 0, chyba)) {
        vysledek.duvod = chyba[0] || 'Field "' + v + '" does not match.';
        return vysledek;
      }
    }

    // 5. Dvě tabulky, které osivo() plní vždycky, takže se z nich typ
    //    řádku vzít dá a je stejný na každém přístroji.
    var referenceTabulky = ['cenik', 'checklisty'];
    for (var g = 0; g < referenceTabulky.length; g++) {
      var jmeno = referenceTabulky[g];
      var vzor = db[jmeno];
      if (!Array.isArray(vzor) || !vzor.length) continue;
      for (var w = 0; w < x[jmeno].length; w++) {
        chyba = [];
        if (!typSedi(vzor[0], x[jmeno][w], jmeno + ' item ' + (w + 1), 0, chyba)) {
          vysledek.duvod = chyba[0] || jmeno + ' item type mismatch.';
          return vysledek;
        }
      }
    }

    // 6. Všechno sedí – spočítej, co by importem změnil (bez zápisu)
    vysledek.valid = true;
    vysledek.zmeny = spoctiZmenyImportu(db, x);
    return vysledek;
  }

  /** typSedi s volitelným cílem pro chybové hlášení místo globálního duvodZamitnuti.
      Když kam chybí, chová se přesně jako dnes (globál), takže stávající
      volající (jeEtalon na :1930, :1940, :1953) nejsou dotčeni.
  */

  /** Počítá očekávané změny mezi aktuální db a importovanou zálohou x.
      Bez zápisu, pouze čtení.
  */
  function spoctiZmenyImportu(db, x) {
    var zmeny = {};
    TABULKY.forEach(function (k) {
      var a = Array.isArray(db[k]) ? db[k].length : 0;
      var b = Array.isArray(x[k]) ? x[k].length : 0;
      zmeny[k] = { aktualne: a, vZaloh: b, rozdil: b - a };
    });
    // Nadstavbové pole mimo tabulky (verze, zalozeno atd.)
    Object.keys(x).forEach(function (k) {
      if (k === 'nastaveni' || TABULKY.indexOf(k) >= 0) return;
      if (k in db && String(db[k]) !== String(x[k])) {
        zmeny[k] = { aktualne: db[k], vZaloh: x[k] };
      }
    });
    return zmeny;
  }

  /** Počítá změny, když databáze ještě neexistuje (prázdný import).
  */
  function prazdneZmeny(x) {
    var zmeny = {};
    TABULKY.forEach(function (k) {
      var b = Array.isArray(x[k]) ? x[k].length : 0;
      zmeny[k] = { aktualne: 0, vZaloh: b, rozdil: b };
    });
    return zmeny;
  }
  }

  /** Věta, proč se nepřijalo. `kde` je ten, kdo se ptá: soubor z disku
      nebo z plochy na přetažení, nebo záloha držená v paměti skladu.
      Dnešní jediná věta "není to z Papyai" je pravdivá jen pro cizí
      soubor, a u poškozené zálohy lže, protože poškozená záloha z Papyai
      je. Proto je dnes první to, co nesouhlasilo, a až pak odkud. */
  function vetaZamitnuti(kde) {
    return duvodZamitnuti ? (duvodZamitnuti + ' ' + kde) : kde;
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
    'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></i>';

  /** Byl tento uzel ve stromu rozbaleny naposledy? Odpovídá stav, který
      si drží preview/soucastky.js, ne data v repu. Bez soucastky.js
      (v testech) je odpověď ne, tedy všechno zavřené jako předtím. */
  function jeRozbalenaVStromu(klic) {
    var K = window.Etalon && window.Etalon.soucastky;
    if (!K || typeof K.stromJeRozbaleny !== 'function') return false;
    return K.stromJeRozbaleny(klic);
  }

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

     A ZAVŘENÉ ZŮSTANOU ZAVŘENÉ, KDYŽ JE ROZKLIKNE ČLOVĚK: stav větve
     si drží soucastky.js v paměti pod data-strom-klic (759), takže
     překres po každé změně dat už neroztahuje to, co člověk otevřel,
     ani nesrazí zpět to, co nechal zavřené.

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
      // KLÍČ VETVE JE JMÉNO SKUPINY, protože KOLEKCE je konstanta a
      // překres po změně dat nepohne ani pořadím, ani jmény. Stav si
      // drží soucastky.js v paměti (759), tady se jen zeptá.
      var klic = 'data:' + sk[0];
      var otevrena = jeRozbalenaVStromu(klic);
      return '<li role="treeitem" data-strom-klic="' + esc(klic) + '" ' +
        'aria-expanded="' + (otevrena ? 'true' : 'false') + '" ' +
        'aria-selected="false" tabindex="' + krok + '">' +
        '<span class="q-strom-radek">' + SIPKA_STROMU +
        '<span>' + esc(sk[0]) + '</span>' +
        '<span class="pocet tab">' + soucetSkupiny(sk) + '</span></span>' +
        '<ul role="group"' + (otevrena ? '' : ' hidden') + '>' + deti + '</ul></li>';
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
      rekni(vetaZamitnuti('That file is not from ' + (window.Etalon.jmeno || 'Papayai') + '.'));
      return;
    }
    try {
      D.import(text);
    } catch (e) {
      Z.cvak('chyba');
      rekni(vetaZamitnuti('That file is not from ' + (window.Etalon.jmeno || 'Papayai') + '.'));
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
        rekni(vetaZamitnuti('That file is not from ' + (window.Etalon.jmeno || 'Papayai') + '.'));
        return;
      }
      try {
        D.import(text);
      } catch (e) {
        Z.cvak('chyba');
        rekni(vetaZamitnuti('That file is not from ' + (window.Etalon.jmeno || 'Papayai') + '.'));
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
      rekni(vetaZamitnuti('The backup from before the download is unreadable.'));
      return;
    }
    try {
      D.import(z.text);
    } catch (e) {
      Z.cvak('chyba');
      rekni(vetaZamitnuti('The backup from before the download is unreadable.'));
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
  /** Dry-run náhledu importu zálohy: čte soubor, spustí dryRunImport
      a zobrazí tabulku změn v obrazovce Data. Neukládá nic do db.
  */
  function dryRunZalohy() {
    var pole = document.querySelector('[data-pole="zalohaNahled"]');
    if (!pole) { rekni('Backup preview is not in this build'); return; }
    pole.value = '';
    pole.addEventListener('change', function () {
      var file = pole.files && pole.files[0];
      if (!file) return;
      var ctecka = new FileReader();
      ctecka.onerror = function () { Z.cvak('chyba'); rekni('The file would not read'); };
      ctecka.onload = function () {
        var text = String(ctecka.result);
        var vysledek = dryRunImport(text);
        if (!vysledek.valid) {
          Z.cvak('chyba');
          rekni(vysledek.duvod);
          return;
        }
        Z.cvak('tik');
        var radky = TABULKY.map(function (k) {
          var z = vysledek.zmeny[k] || { aktualne: 0, vZaloh: 0, rozdil: 0 };
          var znak = z.rozdil > 0 ? '+' : (z.rozdil < 0 ? '-' : '=');
          return '<tr><td>' + esc(k) + '</td><td>' + z.aktualne + '</td><td>' + z.vZaloh + '</td><td>' + znak + Math.abs(z.rozdil) + '</td></tr>';
        }).join('');
        var host = document.querySelector('[data-p="zbytekDb"]');
        if (host) {
          host.innerHTML = '<table class="q-tabulka najeti mt1"><thead><tr><th>Kolekce</th><th>Teď</th><th>V záloze</th><th>Rozdíl</th></tr></thead><tbody>' + radky + '</tbody></table>';
        }
        rekni('Náhled připraven, ' + vysledek.zmeny.zakazky.vZaloh + ' pracovních míst v záloze.');
      };
      ctecka.readAsText(file);
    });
    pole.click();
  }

  function kresliData(el) {
    var d = D.db;
    var prazdny = !d.zakazky.length && !d.platby.length && !d.klienti.length;

    slozeni(p(el, 'pocty'), prazdny
      ? prazdno('Nothing to back up yet',
                'A backup pays off once the database holds something. ' +
                'Start with a job.',
                // Cisty pristroj neni cista deska: zakazka ani klient
                // jeste nejsou a appka nezacala. Nova zakazka je jediny
                // zapis, ktery otevira samotna (data-go="nova", view
                // nova), a je to i cesta, kterou zvou ostatni prazdna.
                'data', '<div class="center mt3">' +
                  '<button class="q-btn tichy" type="button" data-go="nova">' +
                  'New job</button></div>')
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

  /* POTVRZENÍ JE VRSTVA (preview/soucastky.js, vrstva() ve stohu vrstev,
     :380 a :226), týž mechanismus, jakým se zavírají nabídky a ostatní
     lehké plochy. Zavíral ho dosud tenhle modul ručně, P.odejdi na okně
     (pohyb.js:2324, scale 0,96 a 195 ms), a Escape neřešil vůbec:
     jediný posluchač Escape v appce je app.js:2264 a ten zavírá vysunutou
     plochu, jinak krok zpět. Stisk tedy dialog nezavřel a ještě odvedl
     člověka na jinou obrazovku. Vrchol stohu poslouchá Escape
     v zachytávací fázi a událost zastaví, takže k posluchači v app.js
     nedojde a krok zpět se nestane. Jedno stisknutí, jedno zavření.

     MIMO: FALSE JE ZÁMĚR. Dialog, který maže data celého týmu, se
     neuzavírá ťuknutím vedle: člověk mířil na řádek pod závěsem, ne na
     zrušení cizího úkonu. Cesty ven jsou tři: Cancel, držení na mazání
     a Escape.

     ODCHOD SE TIM ZMĚNIL Z P.odejdi NA NULU. .q-dialog-zaves nenese
     v knihovna.css žádný přechod, takže vrstva skryje závěs hned a stejně
     to dělal dialog na zakázce. Doba a křivka patří podle docs/03-design.md
     CSS, ne skriptu; kdyby se chtěl vrátit pohyb, patří do knihovna.css.

     LAMELY TĚLA už nevolá tenhle modul: vrstva je volá sama, na
     .q-dialog-telo, tedy na tom jednom kusu, který je v dialogu
     ovládací. To je týž chod, jaký mají dialogy rámu. */
  var potvrzeniVrstvy = new WeakMap();

  function vrstvaPotvrzeni(z) {
    var uz = potvrzeniVrstvy.get(z);
    if (uz !== undefined) return uz;
    var K = window.Etalon && window.Etalon.soucastky;
    // Bez soucastky.js (brány nad zdroji) dialog funguje dál, jen bez
    // Escape a bez pasti, tedy přesně jako před touto opravou.
    uz = (K && typeof K.vrstva === 'function') ? K.vrstva(z, { mimo: false }) : null;
    potvrzeniVrstvy.set(z, uz);
    return uz;
  }

  function zavriPotvrzeni(el) {
    var z = p(el, 'potvrzeni');
    if (!z || z.hidden) return;
    var v = vrstvaPotvrzeni(z);
    if (v) v.zavri('ruc');
    z.hidden = true;
    /* Zaškrtnutí je souhlas k JEDNOMU mazání a držení je ruka na tom, že
       se stane teď. Zavřený dialog proto začíná zase od nuly: zaškrtnutí
       se zruší a tlačítko na mazání zhasne. Bez toho by druhý pokus
       mazal jedním stiskem. */
    var chk = z.querySelector('[data-akce="rozumim"]');
    if (chk) chk.setAttribute('aria-checked', 'false');
    var ok = z.querySelector('[data-akce="vycistiOpravdu"]');
    if (ok) ok.disabled = true;
  }

  function otevriPotvrzeni(el) {
    var z = p(el, 'potvrzeni');
    if (!z) return false;
    var v = vrstvaPotvrzeni(z);
    if (v) {
      // Zaostření do dialogu, jinak by klávesnice zůstala stát na tlačítku
      // pod závěsem, tedy na něčem, co už není vidět. Past na zaostření
      // zaostří první ovládací prvek sám, tady je to zaškrtnutí.
      v.otevri();
      Z.cvak('mechanika');
      return true;
    }
    z.hidden = false;
    Z.cvak('mechanika');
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

        // ČÍTAČ ÚKONŮ OBRAZOVKY. Blok řazení a stránkování výše odchází
        // dřív, takže tady se dosáhne jen na skutečný úkon: tlačítko s
        // data-akce na kořeni obrazovky.
        //
        // TOTO membuat řádek znovu. Zmizel v bdf4a4e (DAT-06), když se nad
        // tohle místo posunul blok řazení tabulky kolekcí, a caller od té
        // doby hlásil ReferenceError: akce is not defined. Tichá ztráta:
        // úkon se nespustil a nahlásilo se to jen jako pageerror, takže
        // export, náhled importu a volba souboru byly na obrazovce Data
        // mrtvé tlačítka. Naměřeno bránou projdi 27. října 2026: 92 chyb
        // v jediném průchodu. Vrátil ho git show bdf4a4e, ne hádání.
        var b = e.target.closest ? e.target.closest('[data-akce]') : null;
        var akce = b ? b.dataset.akce : '';

        if (akce === 'export') { ulozZalohu(); return; }
        if (akce === 'importNahled') { dryRunZalohy(); return; }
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
