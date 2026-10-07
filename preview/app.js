/* ============================================================
   Etalon, rám appky.

   Přepínání obrazovek, historie, lišta, medailon, gesta, hlášky,
   stavy a vteřinová smyčka. Obsah obrazovek sem nepatří, ten je
   v preview/moduly/. Data sem nepatří vůbec, ta jsou v data.js.

   Lišta je vidět v celé appce a nikdy se nemění, takže palec ví, kam
   sáhne, ještě než se podívá. Proto se kreslí odsud, z jednoho místa.

   Rozhraní pro moduly, proti kterému se píšou obrazovky:

     Etalon.obrazovky[jmeno] = {
       sestav(el)   jednou, když obrazovka poprvé vznikne. Naváže ovládání.
       kresli(el)   při vstupu a při každé změně dat. Vykreslí obsah.
       tik(el)      jednou za vteřinu, dokud je obrazovka vidět.
     }

   Kresli se musí dát spustit kolikrát chce a musí skončit vždycky
   stejně. Co má přežít odchod z obrazovky, patří do data.js.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;

  // The public report renders without waiting for authentication or private sync.
  if (window.Etalon.seoPublicView) window.Etalon.seoPublicView.mount();
  if (window.Etalon.seoPublicFeed) window.Etalon.seoPublicFeed.refresh();

  // Bind the local GitHub vault before a session change can reload this shell.
  if (window.Etalon.gh && window.Etalon.gh.pripojRelaci) window.Etalon.gh.pripojRelaci();

  // One reload discards private module closures as well as the rendered DOM.
  // Same-user token refresh does not emit this event. Reload retains the
  // current origin, including the native scheme; never navigate to a URL
  // supplied by a session or an external page.
  var relaceRestartuje = false;
  if (window.Etalon.ucet && window.Etalon.ucet.priRelaci) {
    window.Etalon.ucet.priRelaci(function () {
      if (relaceRestartuje) return;
      relaceRestartuje = true;
      document.body.replaceChildren();
      location.reload();
    });
  }

  // ============================================================
  // SPOUSTEC PRACOVNIHO MENU
  //
  // Prostredni tlacitko otevre jen mapu pracovist. Tri presne tahy jsou
  // citelnejsi nez puvodni ctyri dlazdice a neopakuji samotnou mrizku
  // nabidky. Kratsi prostredni tah drzi znacku vlastni, ale stale ji lze
  // okamzite precist jako Menu. Bez SVG id, tedy bez kolizi mezi docky.
  // ============================================================
  var SPINAC_MENU = '<svg class="menu-znak" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M5 7.5h14"/>' +
    '<path d="M5 12h10"/>' +
    '<path d="M5 16.5h14"/></svg>';

  // Pohyb a zvuk jsou volitelné vrstvy sestavení. Zvuk je podle návrhu
  // defaultně vypnutý, takže jejich nepřítomnost nesmí položit start
  // appky. Když chybí, zaskočí je prázdné náhrady a appka běží dál,
  // jen tiše a bez dojezdů.
  var TICHO = { cvak: function () {}, nastavZvuk: function () {} };
  var STUJ = {
    odometr: function (el, t) { if (el) el.textContent = t; },
    klapky: function (el, t) { if (el) el.textContent = t; },
    rucicka: function () {}, hleda: function () {}, najezd: function () {},
    lamely: function () {},
    // Přepnutí obrazovky je jediná náhrada, která musí něco udělat.
    // Odchod staré karty je tady zároveň jediné místo, kde se sundává
    // třída on, takže bez něj by stará obrazovka zůstala ležet přes tu
    // novou a appka by se po prvním kliknutí zasekla.
    prechod: function (stary, novy) {
      if (stary && stary !== novy) stary.classList.remove('on', 'zpet', 'odchazi', 'odchazi-zpet');
    },
    zamitni: function () {}, pridej: function () {}, odeber: function (el, h) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      if (h) h();
    },
    dojed: function (od, doKam, ms, krok) { krok(doKam); },
    vlna: function () { return null; },
    svetlo: function () {}, povolNaklon: function () {}, bezPohybu: function () { return true; }
  };
  var P = window.Etalon.pohyb || STUJ;
  var Z = window.Etalon.zvuk || TICHO;

  /* ===== DOMOVSKÁ OBRAZOVKA =====
     Třetí v pořadí. Do sloučení obrazovek to byl Panel; Panel zanikl,
     protože jeho hlavní číslo a hlavní číslo Cash byla tatáž hodnota
     z téže funkce (D.penize() nad hotovo), a domovem se stala Cash.
     Od 20. srpna je domovem Home, obrazovka, o kterou David požádal
     slovy "přehled úplně všeho a stručně sepsané".

     CASH TÍM NIC NEZTRATILA. Zůstává tím, čím byla, tedy odpovědí na
     peníze, a Home na ni vede prvním ze tří čísel. Rozdíl je v tom, na
     co se přístroj po otevření ptá: Cash odpovídá "kolik je hotovo",
     Home "jak na tom jsem". Druhá otázka je ta, kterou si člověk klade
     dřív.

     Jméno stojí v konstantě, protože o něm ví osm míst rámu: první
     pohled, návrat z prázdné historie, neexistující cíl, hloubka karty,
     medailon dvakrát, tažení dolů z nabídky a brána po přihlášení. */
  var DOMOV = 'prehled';

  // POLOHA KROKU ZPET. kazda polozka historie si nese s: scrollTop
  // obrazovky, ze ktere se slo, a zpetView() ho preda jdi(), ktera ho
  // dosadi drivej, az je nova karta vykreslena (jinak by ho kresba
  // modulu zase vynulovala). Jen v pameti, jako rozbaleneStromy
  // v soucastky.js:1816: obchodni data na disk nesmeji, stav pohledu
  // je jina vec.
  var vracenaPoloha = null;
  var pohledy = {};
  var historie = [];
  var aktualni = null;
  var predchoziModul = null;
  var arg = null;
  var sestavene = {};
  var nabehlo = false;

  document.querySelectorAll('.view').forEach(function (v) {
    pohledy[v.dataset.view] = v;
  });

  function O() { return window.Etalon.obrazovky || {}; }
  function MODULY() { return D.MODULY; }

  /** Rám si esc jen půjčuje, pravidlo je jedno na celou appku a stojí
      v preview/esc.js. Jméno tady zůstává, protože přes něj brána
      apple-inputs-regression-test.cjs bere to, co rám skutečně
      používá. */
  var esc = window.Etalon.esc;

  // ============================================================
  // STŮL
  //
  // Práh je 900 bodů šířky, stejný jako v app.css, a je to jediné místo
  // v appce, kde se ptám na velikost okna ze skriptu. Pod prahem se
  // nesmí změnit ani bod: telefon je hotová věc a galerie na něm měří
  // rozpočty. Nad prahem je monitor, kde je místo, klávesnice a myš.
  //
  // Ptá se to matchMedia a ne innerWidth, protože změna prahu má vlastní
  // událost. Na resize se lišta překreslovat nesmí: ta chodí při každém
  // tažení za roh okna a překreslení osmnácti položek na třiceti
  // obrazovkách je práce, kterou nikdo neuvidí. Mez se přejde jednou
  // a jednou se překreslí.
  // ============================================================

  var STUL = window.matchMedia ? window.matchMedia('(min-width: 900px)') : null;

  function naStole() { return !!(STUL && STUL.matches); }

  // Snížený pohyb: při prefers-reduced-motion žádné přechody tras,
  // žádný prstenec, žádný sdílený prvek. D8 přepsalo starší doktrínu
  // pohybu všude. Krátké a klidné jinak: přechod drží P.prechod.
  function snizenyPohyb() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  if (STUL && STUL.addEventListener) {
    STUL.addEventListener('change', function () {
      // Překreslí se i obsah, ne jen lišta. Věty o gestech se na stole
      // přepisují při kreslení (stulTexty), takže by po zúžení okna
      // zůstalo na telefonu napsané jméno řádku, který tam není.
      if (aktualni) prekresli();
      else slotyKresli();
      // Přejezd mezí nasadí nebo uklidí plynulé rolování: zapni se pod
      // prahem sám postará o zničení instance, telefon zůstane netknutý.
      Plynule.zapni(aktualni ? pohledy[aktualni] : null);
      // Totéž pro vysouvací desku. zapniDesku začíná úklidem staré
      // instance a pod prahem novou nevytvoří, takže jedno volání řeší
      // oba směry: zúžení s otevřenou plachtou desku zbaví Lenisu,
      // roztažení jí ho na otevřené plachtě zase nasadí.
      Plynule.zapniDesku(plocha && plocha.classList.contains('on')
        ? plocha.querySelector('.stage') : null);
    });
  }

  // ============================================================
  // PLYNULÉ ROLOVÁNÍ (jen na stole)
  //
  // Přibalená knihovna Lenis (preview/lenis/, vkládá ji build.py) řídí
  // kolečko myši na hlavní ploše obrazovky a na vysouvací desce. Nad
  // prahem stolu, a jen tam: telefon roluje systémem a nesmí se změnit
  // ani bod. Instance žije vždy jen jedna na aktivní ploše a jedna na
  // desce; vzniká až po vynulování scrollTop v jdi(), takže si přečte
  // klidový stav a přímé zápisy scrollTop nikdy nespadnou do rozjeté
  // setrvačnosti. Klávesy a dotek Lenis neodchytává, zůstávají nativní.
  // ============================================================

  var Plynule = (function () {
    var hlavni = null;
    var deska = null;
    function udelej(stage) {
      return new Lenis({
        wrapper: stage,
        content: stage,
        // Obsah přepisují moduly kdykoli, limit se musí číst živě
        // z scrollHeight, žádná zastaralá cache po překreslení.
        naiveDimensions: true,
        autoResize: false,      // s naiveDimensions není ResizeObserver potřeba
        autoRaf: true,
        allowNestedScroll: true, // pás reportu a outreache si roluje sám
        // VIS-08 restores the system motion preference. Native scrolling is
        // used while reduced motion is active; keep this fallback consistent.
        respectReducedMotion: true
      });
    }
    /** Nasadí plynulost na plochu právě příchozího pohledu. Stará
        instance se zničí i s rozjetou setrvačností; odcházející pohled
        dojede svůj přechod bez Lenisu, rolovat se v něm stejně nedá. */
    function zapni(pohled) {
      if (hlavni) { hlavni.destroy(); hlavni = null; }
      var stage = pohled && pohled.querySelector('.screen > .stage');
      if (naStole() && !snizenyPohyb() && window.Lenis && stage) hlavni = udelej(stage);
    }
    function zapniDesku(stage) {
      vypniDesku();
      if (naStole() && !snizenyPohyb() && window.Lenis && stage) deska = udelej(stage);
    }
    function vypniDesku() {
      if (deska) { deska.destroy(); deska = null; }
    }
    return { zapni: zapni, zapniDesku: zapniDesku, vypniDesku: vypniDesku };
  })();

  if (window.matchMedia) {
    var pohybMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
    var pohybZmena = function () {
      Plynule.zapni(aktualni ? pohledy[aktualni] : null);
      Plynule.zapniDesku(plocha && plocha.classList.contains('on') ? plocha.querySelector('.stage') : null);
    };
    if (pohybMedia.addEventListener) pohybMedia.addEventListener('change', pohybZmena);
    else if (pohybMedia.addListener) pohybMedia.addListener(pohybZmena);
  }

  // ============================================================
  // LIŠTA A POSTRANNÍ SEZNAM
  //
  // Jedna značka, dvě podoby, stejný obsah. Na telefonu je to lišta dole:
  // čtyři sloty a medailon, protože palec dosáhne na čtyři cíle a víc se
  // do šířky displeje nevejde. Na stole je to svislý seznam TÝCHŽ čtyř
  // slotů u levého okraje, pojmenovaných, pořád viditelných. Stejné cíle
  // ve stejném pořadí, žádná jiná sada destinací.
  //
  // Položka si v obou podobách nechává třídu slot. Na ní visí dosednutí
  // (slotyPrepni), kolík, stisk i najetí z etalon.css, a nic z toho se
  // nemění: mění se směr seznamu a velikost popisku, ne mechanika.
  //
  // Medailon se na stole nekreslí vůbec. Je to jediný trvale vystouplý
  // předmět appky a na telefonu nese tři gesta, protože tam není kam
  // dát ovládání. Na monitoru je celý sloupec místa, takže jsou ta tři
  // gesta vypsaná jako tři řádky v patě seznamu a knoflík uprostřed už
  // nemá co dělat. Kudy se odsud jde všude, viz bokPata níž.
  // ============================================================

  function modulPodle(kam) {
    var m = MODULY().filter(function (x) { return x.kam === kam; });
    return m[0] || null;
  }

  /** Který modul má v liště dosednout, když se dívám na tuhle obrazovku.

      Na telefonu je to slot zapsaný ve značce obrazovky, tedy modul, pod
      který obrazovka patří: detail zakázky rozsvítí Jobs. Obrazovky mimo
      ty čtyři sloty žádný nemají, a to je na telefonu správně, protože
      v liště stejně nestojí.

      Na stole stojí v seznamu všechny moduly, takže dosedne i ten, který
      na telefonu slot nemá: na obrazovce Clients svítí Clients. Bez toho
      by u poloviny modulů nebylo poznat, kde stojím, a to je právě to,
      kvůli čemu se trvalý seznam kreslí. */
  function slotPohledu(pohled) {
    var dock = pohled ? pohled.querySelector('.dock') : null;
    if (!dock) return '';
    if (dock.dataset.slot) return dock.dataset.slot;
    var jm = pohled.dataset.view;
    return (naStole() && jeVSeznamu(jm)) ? jm : '';
  }

  /** Stojí tahle obrazovka v postranním seznamu? Moduly ano, a k nim
      ta místa z paty, tedy Menu a Actions. Record ne, to není místo. */
  function jeVSeznamu(jm) {
    if (jeModul(jm)) return true;
    return PATA.some(function (p) { return p.kam === jm; });
  }

  /** Jedna položka seznamu, v obou podobách stejná značka.
      Na stole je seznam jedna zastávka tabulátoru a uvnitř se chodí
      šipkami, proto ta jedna zastávka: nese ji dosednutá položka, viz
      oddíl Seznam modulů z klávesnice. Na telefonu jsou sloty čtyři
      a každý je vlastní zastávka, tak jak to bylo. */
  function slotZnacka(kam, m, on, stul, prvni) {
    var tab = stul ? ' tabindex="' + (on || prvni ? '0' : '-1') + '"' : '';
    // NEU LISTA na telefonu: slot je neu tlacitko, aktivni je prolis.
    // Trida slot zustava kvuli mechanice a etalon.css. Pocet a cile
    // se nemeni, aria-current a popisky zustavaji. Prolis nese
    // aria-pressed, stin kresli neu.css z var(--neu-*). Na stole se
    // znacka nemeni, seznam zustava jak byl.
    if (!stul) {
      return '<button data-go="' + kam + '" class="slot neu-btn' +
        (on ? ' on' : '') + '"' +
        (on ? ' aria-current="page" aria-pressed="true"' : '') + '>' +
        '<svg width="20" height="20" viewBox="0 0 24 24">' + m.ico + '</svg>' +
        '<span class="nm">' + m.jm + '</span></button>';
    }
    return '<button data-go="' + kam + '" class="slot' + (stul ? ' bok-p' : '') +
      (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + tab + '>' +
      '<svg width="20" height="20" viewBox="0 0 24 24">' + m.ico + '</svg>' +
      '<span class="nm">' + m.jm + '</span></button>';
  }

  // Stálý sidebar seskupuje stejné cíle jako nabídka aplikace. Skupiny
  // jsou pouze navigační hierarchie; dostupnost a pořadí uvnitř skupiny
  // dál vychází z živého seznamu zapnutých modulů.
  var SIDEBAR_GROUPS = [
    { id: 'daily', label: 'Daily work', routes: ['prehled', 'zakazky', 'vyhled', 'kasa', 'hromadka'] },
    { id: 'clients', label: 'Clients', routes: ['klienti', 'pipeline', 'nabidky', 'sliby', 'kalendar'] },
    { id: 'growth', label: 'Growth', routes: ['seo', 'automation-leads', 'automation-sends', 'automation-accounts', 'automation-replies', 'automation'] },
    { id: 'tools', label: 'Tools', routes: ['github', 'board', 'report'] },
    { id: 'settings', label: 'Settings', routes: ['nastaveni'] }
  ];

  function sidebarKresli(zapnute, aktivniSlot, maDosed, pohledId) {
    var podle = {};
    var pouzite = {};
    var prvniZastavka = !maDosed;
    zapnute.forEach(function (m) { podle[m.kam] = m; });
    function skupina(id, label, routes) {
      var polozky = routes.filter(function (kam) { return !!podle[kam]; });
      if (!polozky.length) return '';
      var nadpisId = 'sidebar-' + pohledId + '-' + id;
      return '<section class="sidebar-group" aria-labelledby="' + nadpisId + '">' +
        '<h2 class="sidebar-group-title" id="' + nadpisId + '">' + label + '</h2>' +
        '<div class="sidebar-group-items">' + polozky.map(function (kam, i) {
          pouzite[kam] = true;
          var m = podle[kam];
          var prvni = prvniZastavka && i === 0;
          if (prvni) prvniZastavka = false;
          return slotZnacka(kam, m, kam === aktivniSlot, true, prvni);
        }).join('') + '</div></section>';
    }
    var html = SIDEBAR_GROUPS.map(function (g) {
      return skupina(g.id, g.label, g.routes);
    }).join('');
    var zbytek = zapnute.filter(function (m) { return !pouzite[m.kam]; }).map(function (m, i) {
      var prvni = prvniZastavka && i === 0;
      if (prvni) prvniZastavka = false;
      return slotZnacka(m.kam, m, m.kam === aktivniSlot, true, prvni);
    }).join('');
    if (zbytek) html += '<section class="sidebar-group" aria-label="More modules"><div class="sidebar-group-items">' + zbytek + '</div></section>';
    return html;
  }

  // Pata seznamu, tedy tři gesta medailonu vypsaná slovy, a k nim Skin.
  //
  // Ťuknutí na medailon otevíralo nabídku, tažení nahoru úkony a
  // podržení spouštělo nahrávání. Žádná z těch tří cest nevedla nikam
  // jinam, takže by s medailonem zmizely tři obrazovky. Tady jsou
  // všechny tři jako řádky: Menu, Actions, Record. Čtvrtý řádek je
  // přepínač Den a Noc: na telefonu stojí na rozcestníku pod
  // medailonem, na stole medailon není a pata je jeho náhrada,
  // takže je skin odsud na jeden klik, trvale viditelný.
  //
  // Značky jsou ze stejné mřížky jako moduly, tedy živá plocha 3,5 až
  // 20,5 z 24 a tah 1.5. Mřížka je rozcestník, tácek je šuplík úkonů,
  // který se na telefonu vytahoval nahoru, a vlna je to, co na obrazovce
  // nahrávání běží pod prstem.
  var PATA = [
    { kam: 'nabidka', jm: 'Menu', klic: 'm',
      ico: '<path d="M3.5 3.5h7v7h-7z"/><path d="M13.5 3.5h7v7h-7z"/>' +
        '<path d="M3.5 13.5h7v7h-7z"/><path d="M13.5 13.5h7v7h-7z"/>' },
    { kam: 'ukony', jm: 'Actions', klic: 'a',
      ico: '<path d="M3.5 15v5.5h17V15"/><path d="M12 3.5V14"/><path d="M8 7.5 12 3.5l4 4"/>' },
    // Nahrávání není cesta na obrazovku, je to držení, takže nemá
    // data-go. Obsluhuje ho navazNahravani, stejnou mechanikou, jakou
    // mělo podržení medailonu.
    { kam: null, jm: 'Record', klic: null,
      ico: '<path d="M3.5 10v4"/><path d="M8 6.5v11"/><path d="M12 3.5v17"/>' +
        '<path d="M16 6.5v11"/><path d="M20.5 10v4"/>' },
    // Skin taky není cesta, přehodí se na místě (navazSkin) a popisek
    // řádku nese stav, viz bokPata. Na telefonu tenhle řádek není,
    // tam páčka Den a Noc stojí na rozcestníku pod medailonem.
    //
    // Značka je slunce, ze kterého v Noci maska ukousne srpek: kruh
    // krytky masky (skinSrpek v DEFS, build.py) přejede rohem do
    // ciferníku a paprsky naskočí zpátky s odstupňovaným zpožděním.
    // Všechno currentColor rytina, pohyb řeší app.css.
    // Adaptováno z Uiverse.io, autor Type-Delta, soubor
    // Toggle-switches/Type-Delta_happy-mule-45.html, MIT; předloha je
    // čistě CSS klon přepínače z joshwcomeau.com.
    { kam: null, jm: 'Skin', klic: null, skin: true,
      ico: '<circle class="skin-kolo" cx="12" cy="12" r="5" mask="url(#skinSrpek)"/>' +
        '<g class="skin-paprsky">' +
        '<path d="M12 2.5v2.2"/><path d="M12 19.3v2.2"/>' +
        '<path d="M2.5 12h2.2"/><path d="M19.3 12h2.2"/>' +
        '<path d="M5.2 5.2l1.6 1.6"/><path d="M17.2 17.2l1.6 1.6"/>' +
        '<path d="M5.2 18.8l1.6-1.6"/><path d="M17.2 6.8l1.6-1.6"/>' +
        '</g>' }
  ];

  // ============================================================
  // ŘÁDEK COMMAND A ŘÁDEK ÚČTU V PATĚ BOKU (vlna 15, 2. září)
  //
  // Command: do 2. září dosazoval povel.js do paty holý řádek
  // .slot.bok-p s lupou (nasadSpoust) a přeskočil ho, jakmile v liště
  // stálo cokoli s data-povel. Rám ho teď kreslí sám jako q-btn.obrys
  // s klávesou q-klavesa Ctrl K vpravo (Kokonut UI command-button.tsx
  // 1.0.0: tlačítko s ikonou, textem a zkratkou; lesk při najetí kreslí
  // knihovna.css jen ve skle a jen pod hover: hover). povel.js svou
  // spoušť díky data-povel nepřidá, klik obsluhuje dál on. Řádek stojí
  // před Skinem jako dřív: je to cesta, ne přepínač. Výška 44 (vkus H2)
  // proti 30 u řádků modulů, viz app.css, oddíl PATA BOKU.
  //
  // MODIFIKÁTOR povel Z PLÁNU TU NENÍ, A JE TO ZMĚŘENÉ. Třída .povel je
  // kořen povelové palety (povel.css:61, position fixed, inset 0,
  // opacity 0 mimo .on) a povel.js si paletu podle ní hledá; s třídou
  // povel měřil řádek 1440 x 898 bodů na x 0, y 2 (sonda 2. září) a
  // ležel neviditelný přes celou obrazovku. Řádek nese vlastní třídu
  // bok-povel; jméno modifikátoru pro knihovnu je v hlášení.
  //
  // Účet: řádek q-ucet pod řádkem Day, system (Kokonut UI
  // profile-dropdown.tsx: jméno, e-mail, podobizna, ohnutá čárka a
  // nabídka). Jméno je ten, kdo je u přístroje (D.ja), e-mail z relace
  // (Etalon.ucet.kdo, nikdy token), podobizna iniciála bez sítě.
  // Nabídku otevírá soucastky.js (data-otevre a data-vrstva="nabidka",
  // navěšeno MutationObserverem, takže i po každém překreslení lišty);
  // id nabídky nese jméno pohledu, protože lišt je v appce 31 a
  // data-otevre="#id" hledá v celém dokumentu. Sign out je jen text
  // s --pozor (doktrína: závažnost slovem, ne barvou plochy) a obsluhuje
  // ho rám (odhlasZBoku), protože 74-ucet.js poslouchá jen svou
  // obrazovku. Bez relace nese řádek Not signed in a místo Sign out
  // vede Sign in na Přihlášení.
  // ============================================================

  var KLAVESA_POVELU =
    '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="11" cy="11" r="6.2"/><path d="M15.7 15.7 20 20"/></svg>';

  function radekPovelu() {
    return '<button type="button" class="q-btn obrys bok-povel" data-povel' +
      ' aria-keyshortcuts="Meta+K Control+K">' + KLAVESA_POVELU +
      '<span class="nm">Command</span>' +
      '<kbd class="q-klavesa" aria-hidden="true">Ctrl K</kbd></button>';
  }

  function radekUctu(pohled) {
    var u = window.Etalon.ucet;
    var mam = !!(u && u.mam && u.mam());
    var kdo = (mam && u.kdo) ? u.kdo() : {};
    var jmeno = (D.jmenoCloveka && D.ja) ? D.jmenoCloveka(D.ja()) : '';
    if (!jmeno) jmeno = 'Me';
    var mail = mam ? (kdo.mail || 'account without an address') : 'Not signed in';
    var id = 'ucet-nabidka-' + (pohled || 'x');
    // Text v atributu i v obsahu prochází escapem: jméno i adresa jsou
    // data člověka, ne značka.
    var inicialy = esc(jmeno.trim().charAt(0).toUpperCase() || 'M');
    return '<div class="q-ucet bok-ucet">' +
      '<button type="button" class="q-ucet-spoust q-karta" data-otevre="#' + id + '"' +
      ' aria-haspopup="menu" aria-expanded="false" aria-label="Account, ' + esc(jmeno) + ', ' + esc(mail) + '">' +
      '<span class="q-ucet-text"><b>' + esc(jmeno) + '</b>' +
      '<span class="q-ucet-mail">' + esc(mail) + '</span></span>' +
      '<span class="q-avatar q-ucet-podobizna" aria-hidden="true">' + inicialy + '</span>' +
      '<svg class="q-ucet-carka" width="12" height="24" viewBox="0 0 12 24" aria-hidden="true">' +
      '<path d="M2 4C6 8 6 16 2 20"/></svg></button>' +
      '<div id="' + id + '" class="q-nabidka q-ucet-nabidka" data-vrstva="nabidka" role="menu" hidden>' +
      // Položky jsou tlačítka, ne <a> bez href: past zaostření
      // (soucastky.js) hledá první zaostřitelný prvek a <a> bez href
      // jím není, takže zaostřila celou nabídku a ta dostala základní
      // obtah 2 body tuše přes celý rám (snímek 2. září). Tlačítko
      // bere svit a linku akcentu jako každý ovladač kůže.
      '<button type="button" class="q-nabidka-polozka" role="menuitem" data-go="nastaveni" data-id="pristroj">Profile</button>' +
      '<button type="button" class="q-nabidka-polozka" role="menuitem" data-go="nastaveni" data-id="lide">People</button>' +
      '<button type="button" class="q-nabidka-polozka" role="menuitem" data-go="nastaveni" data-id="sync">Sync</button>' +
      '<hr class="q-delitko">' +
      (mam
        ? '<button type="button" class="q-nabidka-polozka q-ucet-odhlasit" role="menuitem" data-akce="odhlas">Sign out</button>'
        : '<button type="button" class="q-nabidka-polozka" role="menuitem" data-go="prihlaseni">Sign in</button>') +
      '</div></div>';
  }

  /** Odhlášení z nabídky účtu v boku. 74-ucet.js poslouchá data-akce
      jen na své obrazovce, lišta je mimo ni; cesta je táž: relace pryč,
      hláška, překreslení a s bránou zpět na Přihlášení (poOdhlaseni). */
  var odhlasujiZBoku = false;
  function odhlasZBoku() {
    var u = window.Etalon.ucet;
    if (odhlasujiZBoku || !u || !u.mam || !u.mam()) return;
    odhlasujiZBoku = true;
    Z.cvak('mechanika');
    Promise.resolve(u.odhlas()).then(function () {
      odhlasujiZBoku = false;
      rekni('Signed out, the sign in is deleted');
      window.Etalon.app.poOdhlaseni();
    }, function () { odhlasujiZBoku = false; });
  }

  function bokPata(aktivni, pohled) {
    return PATA.map(function (p) {
      // Řádek Skin nese v popisku stav: co je nasazené a kdo o tom
      // rozhodl. Popisek se kreslí z týchž dvou pravd jako páčka
      // v Settings (třída na body a D.db.nastaveni.skin), takže se
      // s ní nemůže rozjet; slotyKresli ho po každém přehození složí
      // znovu, protože přehození jde přes D.nastav a ta překresluje.
      // Slovo je "systém", ne "podle systému": změřeno, plné sousloví
      // se do řádku boku nevejde ani se staženým prostrkáním (147 bodů
      // na 120) a useknutý popisek by lhal hůř než krátký. Celou větu
      // nese aria-label a popisek v Settings.
      if (p.skin) {
        var noc = document.body.classList.contains('skin-noc');
        var auto = D.db.nastaveni.skin !== 'skin-den' && D.db.nastaveni.skin !== 'skin-noc';
        return '<button class="slot bok-p skin-radek" data-skin tabindex="-1"' +
          ' role="switch" aria-checked="' + (noc ? 'true' : 'false') + '"' +
          ' aria-label="Dark skin, now ' + (auto ? 'on the system' : 'manual') +
          ', hold to put it back on the system">' +
          '<svg width="20" height="20" viewBox="0 0 24 24">' + p.ico + '</svg>' +
          '<span class="nm">' + (noc ? 'Night' : 'Day') +
          ', ' + (auto ? 'system' : 'manual') + '</span></button>' +
          // Řádek účtu hned pod Day, system (vlna 15).
          radekUctu(pohled);
      }
      var on = !!p.kam && p.kam === aktivni;
      var cil = p.kam ? ' data-go="' + p.kam + '"' : ' data-nahraj';
      var popis = p.kam
        ? (p.klic ? ' aria-keyshortcuts="' + p.klic + '"' : '')
        : ' aria-label="Record a note, hold"';
      return '<button class="slot bok-p' + (on ? ' on' : '') + '"' + cil +
        (on ? ' aria-current="page"' : '') +
        ' tabindex="' + (on ? '0' : '-1') + '"' + popis + '>' +
        '<svg width="20" height="20" viewBox="0 0 24 24">' + p.ico + '</svg>' +
        '<span class="nm">' + p.jm + '</span></button>' +
        // Command za Record a před Skin: cesta k cestám (vlna 15).
        (p.kam === null && !p.skin ? radekPovelu() : '');
    }).join('');
  }

  /** Aktivní cíl nese význam i jediný plochý povrch přímo na řádku. */
  function oznacMenuPredchozi() {
    var menu = pohledy.nabidka;
    if (!menu) return;
    var radky = menu.querySelectorAll('.mods .mod[data-go]');
    radky.forEach(function (radek) {
      radek.classList.remove('je-aktualni');
      radek.removeAttribute('data-menu-current');
      radek.removeAttribute('aria-current');
      radek.removeAttribute('aria-label');
    });
    var aktualniRadek = predchoziModul && menu.querySelector('.mods .mod[data-go="' + predchoziModul + '"]');
    if (!aktualniRadek) aktualniRadek = menu.querySelector('.mods .mod[data-go="' + DOMOV + '"]');
    if (!aktualniRadek) return;
    aktualniRadek.classList.add('je-aktualni');
    aktualniRadek.setAttribute('data-menu-current', 'true');
    aktualniRadek.setAttribute('aria-current', 'location');
    var popisek = aktualniRadek.querySelector('.lbl');
    aktualniRadek.setAttribute('aria-label', (popisek ? popisek.textContent : 'Workspace') + ', current workspace');
  }

  var menuPrechodBeh = null;

  /** One compositor animation owns the content. The dock stays outside it.
      Native animation leaves no inline styles when interrupted or finished. */
  function menuPrechod(cil) {
    if (menuPrechodBeh) menuPrechodBeh.cancel();
    menuPrechodBeh = null;
    var prvek = cil.querySelector('.stage');
    if (!prvek || snizenyPohyb() || !prvek.animate) return;
    menuPrechodBeh = prvek.animate([
      { opacity: 0.72, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 220, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  }

  function slotyKresli(cil) {
    var n = D.db.nastaveni;
    var zapnute = MODULY();
    if (!zapnute.length) return;
    var stul = naStole();

    var sloty = (n.sloty || []).slice(0, 4).map(function (kam) {
      var m = modulPodle(kam);
      if (m && n.vypnute.indexOf(m.jm) < 0) return kam;
      return zapnute[0].kam;
    });
    while (sloty.length < 4) sloty.push(zapnute[sloty.length % zapnute.length].kam);

    // Route changes render only the arriving dock, not every hidden screen.
    var doky = cil ? [cil.querySelector('.dock')] : document.querySelectorAll('.dock');
    doky.forEach(function (dock) {
      if (!dock) return;
      var pohled = dock.closest ? dock.closest('.view') : null;
      var aktivniSlot = (pohled && pohled.dataset.view === 'nabidka' ? predchoziModul :
        pohled && jeModul(pohled.dataset.view) ? pohled.dataset.view : dock.dataset.slot) || '';
      var novy;

      // NEU LISTA: deska je mekka vystoupla plocha. Trida neu-card kresli
      // povrch z var(--neu-*), zadny jiny stin se nepridava. Na stole se
      // deska nemeni, sidebar zustava jak byl.
      if (!stul) dock.classList.add('neu-card');
      else dock.classList.remove('neu-card');

      if (stul) {
        // Zastávku tabulátoru dostane dosednutý modul. Když na téhle
        // obrazovce žádný nedosedl, tedy mimo čtyři sloty, v nabídce a na
        // rejstříku, vezme ji první v seznamu: seznam bez zastávky by
        // se klávesnicí nedal otevřít vůbec. Seznam nese TYTÉŽ čtyři sloty
        // jako telefon, ve stejném pořadí, žádnou jinou sadu.
        var maDosed = jeVSeznamu(aktivniSlot);
        novy =
          '<i class="dock-rule"></i>' +
          '<div class="bok">' +
          // BEZ JMENA APLIKACE V DOSTUPNEM JMENE. D56 zlikvidovalo značku
          // z rozhraní a s ní i predmet, ktery ji sem vracel: aria-label
          // "Papayai overview" (oldsi retezec je v
          // docs/apple-plans/06-components.md:748 jako nevyhovujici
          // polozka, Apple toolbars "Don't title windows with your app
          // name"). Jmeno tedy nese viditelny text, jmeno prostoru a
          // podtitulek, stejne jako jinde v boku.
          '<div class="console-toolbar"><a class="bok-znak lbl" href="#prehled" data-go="prehled"><span>' + (window.Etalon.jmeno || 'Etalon') + '<small>Personal workspace</small></span></a>' +
          '<div class="console-tools">' + radekPovelu() +
          '<button type="button" class="q-btn console-capture" data-go="zapis" aria-label="Capture a note">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' +
          '<span>Capture</span></button>' +
          '<button type="button" class="q-btn" data-skin aria-label="Switch day and night">' + (document.body.classList.contains('skin-noc') ? 'Day mode' : 'Night mode') + '</button>' +
          radekUctu(pohled ? pohled.dataset.view : '') + '</div></div>' +
          '<nav class="slots" aria-label="Modules">' +
          sidebarKresli(zapnute, aktivniSlot, maDosed, pohled ? pohled.dataset.view : 'view') +
          '</nav>' +
          '</div>';
      } else {
        novy =
          '<i class="zar"></i>' +
          '<i class="dock-rule"></i>' +
          // NAV, NE DIV. Na stole byly sloty v <nav aria-label="Modules">
          // odjakživa, na telefonu v holém <div>, takže odečítač na
          // telefonu o hlavní navigaci appky nevěděl a nešlo na ni
          // skočit orientační zkratkou. Táž značka je i ve statické
          // liště v build.py, dock().
          '<nav class="slots" aria-label="Modules">' +
          sloty.slice(0, 2).map(function (kam) {
            return slotZnacka(kam, modulPodle(kam) || zapnute[0], kam === aktivniSlot, false, false);
          }).join('') +
          '<span class="hole"></span>' +
          sloty.slice(2, 4).map(function (kam) {
            return slotZnacka(kam, modulPodle(kam) || zapnute[0], kam === aktivniSlot, false, false);
          }).join('') +
          '</nav>' +
          '<i class="well-round"></i>' +
          // Popisek nese i druhou tvář medailonu. Tažení nahoru se nedá
          // nahmatat ani přečíst, takže by o úkonech jinak nikdo nevěděl.
          // OTEVŘENÝ STAV SI BERE STYL, NE TENHLE ŘETĚZEC. Medailon se
          // v nabídce překlápí z pecek do křížku, a kdyby to bylo ve
          // značce, lišila by se značka lišty podle toho, kde appka
          // zrovna stojí, takže by se všech jednatřicet lišt
          // překreslilo při každém vstupu do nabídky a zase ven.
          // Nabídka je vlastní pohled, takže na to stačí selektor
          // .view[data-view="nabidka"] v etalon.css a značka zůstává
          // pro všechny obrazovky táž.
          // ZKRATKA M, KDYŽ JI ODTUD OTEVŘEME. Apple toolbars,
          // content[53] (macOS): "Make every toolbar item available as
          // a command in the menu bar. Because people can customize
          // the toolbar or hide it, it can't be the only place that
          // presents a command." Medailon je položka lišty, a M je
          // jediná z pěti skutečně svázaných zkratek, která na něj
          // ukazuje: app.js:2261, if (e.key === 'm') { jdi('nabidka') },
          // a to je přesně to, co dělá prepniNabidku ve stavu zavřeno
          // (:1664-1666). Zavírá se Escape, ten je globální (:2239).
          //
          // ZNÁMKA, NE TLAČÍTKO. .zkratka v .q-nabidka-polozka
          // (knihovna.css:2151) se sem nehodí: medailon je kruh o 60
          // bodech z jedné ikony a viditelný klávesový nápis v něm
          // by nebyl čitelný ani nakreslený. Zůstává tedy jen
          // aria-keyshortcuts, stejná věta jako na řádku Command
          // (:397), odkud se vzala i tato konvence.
          //
          // CO TU ZAZNENÍ NEBUDE. + Capture, přepínač skinu, řádek
          // účtu a odkaz na Přehled zkratku nemají a nedostanou
          // žádnou: Capture není v MODULY (data.js:2165-2226), takže
          // ho nechytí ani číslice, Přehled ano, ale číslice míří na
          // POZICI v seznamu, ne na jméno, a po vypnutí modulu se
          // posune. Popisky, které by neplatily, jsou horší než
          // žádné.
          '<button class="medallion menu-spoustec neu-btn" data-medailon' +
          ' aria-label="' + (pohled && pohled.dataset.view === 'nabidka' ? 'Close' : 'Open') + ' workspace menu" aria-haspopup="true"' +
          ' aria-keyshortcuts="M"' +
          ' aria-expanded="' + (pohled && pohled.dataset.view === 'nabidka' ? 'true' : 'false') + '">' +
          '<i class="lem"></i><i class="face">' + SPINAC_MENU + '</i></button>';
      }

      if (dock.dataset.hotovo !== novy) {
        // Přehození skinu z paty boku mění popisek řádku Skin, takže se
        // lišta přepisuje, a přepsání by shodilo zaostření z klávesnice
        // zrovna z řádku, který právě někdo Enterem zmáčkl (stejný
        // princip jako v 70-board.js a 75-report.js). Zapamatuje se to
        // a po překreslení se zaostření vrátí na nový [data-skin].
        var skinMelZaostreni = document.activeElement &&
          dock.contains(document.activeElement) &&
          document.activeElement.hasAttribute('data-skin');
        dock.innerHTML = novy;
        dock.dataset.hotovo = novy;
        navazMedailon(dock.querySelector('[data-medailon]'));
        navazNahravani(dock.querySelector('[data-nahraj]'));
        navazSkin(dock.querySelector('[data-skin]'));
        // Nová lišta má nový medailon, tedy i nový prstenec, a ten by
        // stál na nule, i když je kotouč zrovna otočený na nabídku.
        usadPrstenec(dock.querySelector('.medallion .ring'));
        if (skinMelZaostreni) {
          var zpetSkin = dock.querySelector('[data-skin]');
          if (zpetSkin) { try { zpetSkin.focus(); } catch (e) {} }
        }
      }
      usadDock(dock, stul);
    });
  }

  // ============================================================
  // CO NA STOLE PŘESTALO PLATIT
  //
  // Dvě obrazovky učí gesta medailonu: První spuštění je vypisuje jako
  // tabulku a Actions píše, že se zavírají tažením dolů. Na stole žádný
  // medailon není, takže obojí je nepravda, a nepravdivý popisek je
  // horší než žádný: člověk podle něj hledá knoflík, který tam není.
  //
  // Text stojí ve fragmentech v preview/screens, ty patří jinému rozpisu
  // a nesahá se do nich. Přepisuje se proto tady, v rámu, který o stole
  // ví: rám medailon na stole nenakreslil, tak si po sobě uklidí i to,
  // co o něm bylo napsané.
  //
  // Původní věta se nemaže, jen se schová třídou, a vedle ní se vloží
  // stolní. Přepnout se to dá tedy zpátky samotným CSS a telefon nemá
  // o čem vědět: pod prahem se schová ta stolní a svítí původní.
  //
  // Hledá se podle slova, ne podle pořadí prvku. Když fragment větu
  // změní, tohle se tiše vypne a nic nerozbije.
  // ============================================================

  var STUL_TEXTY = {
    uvod: {
      popis: 'Desktop controls',
      radky: [
        ['List on the left', 'Module'],
        ['Left and right arrows', 'Next module'],
        ['Slash, M, A', 'Search, Menu, Actions'],
        ['Record, hold', 'Capture by voice']
      ]
    },
    ukony: { popis: 'Escape goes back', radky: null }
  };

  // Věty, které moduly skládají za běhu a posílají do prázdných stavů
  // a nápověd. Ty se vyměnit celé nedají, mění se v nich jen jméno
  // gesta. Delší dvojice musí stát dřív, jinak by ji ta kratší ukousla.
  //
  // Levá strana dvojice je věta z fragmentu, takže musí znít slovo od
  // slova stejně jako tam. Závazné znění drží docs/21-slovnik.md, oddíl
  // Věty, na které sahá rám; kdo ho ve fragmentu změní, tenhle přepis
  // tiše vypne a na stole zůstane návod na knoflík, který tam není.
  var STUL_SLOVA = [
    ['Hold the medallion in the dock', 'Hold Record in the list'],
    ['Hold the medallion', 'Hold Record']
  ];

  /** Pozná větu o medailonu. Hledá se kus slova, ne celá věta: věta
      kolem něj se ve fragmentech liší a měnit tenhle test s každou
      z nich by znamenalo dvě pravdy o jedné větě. */
  function oMedailonu(t) {
    return t.indexOf('edallion') >= 0;
  }

  /** Přepíše jméno gesta v textu, který obrazovka právě vypsala.
      Chodí se po textových uzlech, protože věta bývá uvnitř odstavce
      spolu s jiným textem a vyměnit se má jen kus. */
  function stulSlova(el) {
    var chodec = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var uzel;
    while ((uzel = chodec.nextNode())) {
      if (!oMedailonu(uzel.nodeValue)) continue;
      var t = uzel.nodeValue;
      STUL_SLOVA.forEach(function (d) { t = t.split(d[0]).join(d[1]); });
      uzel.nodeValue = t;
    }
  }

  function stulTexty(el, jmeno) {
    if (!naStole() || !el) return;
    stulSlova(el);
    var recept = STUL_TEXTY[jmeno];
    if (!recept) return;

    // Hotový kus se pozná podle třídy, ne podle příznaku na obrazovce:
    // moduly si obsah přepisují celý, takže by příznak na obrazovce
    // přežil zmizení toho, co značí. Původní věta zůstává v dokumentu
    // schovaná, tak se musí přeskočit taky, jinak se stolní vloží
    // znovu při každém vykreslení.
    var lbl = null;
    el.querySelectorAll('.lbl').forEach(function (x) {
      if (lbl || x.classList.contains('jen-stul') || x.classList.contains('jen-telefon')) return;
      if (oMedailonu(x.textContent)) lbl = x;
    });
    if (!lbl) return;

    lbl.classList.add('jen-telefon');
    var za = lbl;                          // poslední schovaný kus
    var kusy = document.createDocumentFragment();

    var nadpis = document.createElement('span');
    nadpis.className = lbl.className.replace('jen-telefon', '').trim() + ' jen-stul';
    nadpis.textContent = recept.popis;
    kusy.appendChild(nadpis);

    // Tabulka gest patří k popisku, takže se schovává s ním. Je to
    // sousední seznam, nic mezi nimi nestojí.
    var stary = recept.radky ? lbl.nextElementSibling : null;
    if (stary && stary.classList.contains('list')) {
      stary.classList.add('jen-telefon');
      za = stary;
      var novy = document.createElement('div');
      novy.className = stary.className.replace('jen-telefon', '').trim() + ' jen-stul';
      novy.innerHTML = recept.radky.map(function (r) {
        return '<div class="row"><span class="k">' + r[0] +
          '</span><span class="v">' + r[1] + '</span></div>';
      }).join('');
      kusy.appendChild(novy);
    }

    za.parentNode.insertBefore(kusy, za.nextSibling);
  }

  /** Kde v čele obrazovky lišta stojí, a hlavně kolikátá je na řadě
      v tabulátoru.

      Na telefonu je poslední, tedy pod obsahem, a tak to má být: obsah
      je to hlavní a čtyři sloty se za ním přejdou. Na stole je seznam
      dvacet jedna položek dlouhý a na displeji stojí vlevo, tedy před
      obsahem. Kdyby zůstal ve značkách poslední, rozešlo by se pořadí
      na displeji s pořadím tabulátoru a klávesnice by se k seznamu
      dostala až přes celý obsah obrazovky. Proto se přesouvá, ne otáčí
      vlastností order: order kreslí, ale tabulátoru nelže se dá.

      Uvnitř seznamu je pak jedna zastávka a chodí se šipkami, takže
      obsah je z klávesnice na dosah jednoho tabulátoru. */
  function usadDock(dock, stul) {
    var celo = dock.parentNode;
    if (!celo) return;
    var kde = stul ? celo.firstElementChild : celo.lastElementChild;
    if (kde === dock) return;
    if (stul) celo.insertBefore(dock, celo.firstElementChild);
    else celo.appendChild(dock);
  }

  // ============================================================
  // PŘEPNUTÍ SLOTU
  //
  // Lišta se nepřebarvuje, dosedá. Pod každým slotem stojí kolík
  // (.slot::after v etalon.css), který je mimo dosednutý slot stažený
  // na nulu. Aktivní slot dosedne, kolík zapadne do dírky a o vlásek
  // přejede, protože ho vede pružina. Předchozí slot se přitom zvedne,
  // tedy jeho kolík se vytáhne. Je to klávesa přehrávače: stisk jedné
  // vyhodí tu předchozí.
  //
  // Celé se to odehraje na přicházející liště, ne na odcházející.
  // Lišta je v appce jedna a nikdy se nemění, jenom má každá obrazovka
  // vlastní kopii, a tahle funkce ten rozdíl zametá: nová kopie se
  // nejdřív posadí do polohy, ve které lišta stála na předchozí
  // obrazovce, a teprve pak se ta poloha přepne. Odcházející kopie se
  // nechá být, protože na ní by se přepnutí ani ukázat nedalo, tu
  // pohyb.css na okamžik schová a schovaný prvek žádný přechod nejede.
  //
  // Když se slot nemění, protože detail patří pod tentýž modul, nesahá
  // se na lištu vůbec. Jinak by kolík mezi zakázkou a seznamem zakázek
  // problikl, a nic v téhle appce neproblikává.
  // ============================================================

  function nastavSlot(slot, dole) {
    slot.classList.toggle('on', dole);
    if (dole) slot.setAttribute('aria-current', 'page');
    else slot.removeAttribute('aria-current');
    // Na stole je seznam jedna zastávka tabulátoru a nese ji ten modul,
    // na kterém stojím. Bez tohohle by zastávka zůstala viset na modulu,
    // ze kterého jsem odešel, a tabulátor by vracel jinam, než kam se
    // člověk dívá.
    if (slot.classList.contains('bok-p')) slot.tabIndex = dole ? 0 : -1;
  }

  /** Seznam na stole musí mít zastávku tabulátoru vždycky, i na
      obrazovkách, kde žádný modul nedosedl, tedy na Panelu, v nabídce
      a na rejstříku. Bez ní by tabulátor celý seznam přeskočil a jediná
      cesta k navigaci by vedla myší. Bere ji první položka. */
  function bokZastavka(dock) {
    var p = dock ? dock.querySelectorAll('.bok-p') : [];
    if (!p.length) return;
    for (var i = 0; i < p.length; i++) if (p[i].tabIndex === 0) return;
    p[0].tabIndex = 0;
  }

  function slotyPrepni(novy, stary) {
    var kamN = slotPohledu(novy);
    var kamS = slotPohledu(stary);
    var dock = novy.querySelector('.dock');
    if (kamN === kamS) { bokZastavka(dock); return; }
    if (!dock) return;

    var dolu = null;
    var nahoru = null;
    dock.querySelectorAll('.slot').forEach(function (s) {
      if (s.dataset.go === kamN) dolu = s;
      else if (s.dataset.go === kamS) nahoru = s;
      else nastavSlot(s, false);
    });

    // Výchozí poloha, tedy ta z předchozí obrazovky, se musí nasadit bez
    // přechodu. Sundání a nasazení třídy v jednom kroku by přechod jen
    // otočilo v půlce, jenže půlka je tady nula, takže by kolík dojel
    // z jedničky do jedničky a nikdo by nic neviděl. Doba se proto na
    // okamžik zkrátí na nulu. Zapisuje se na slot, protože vlastní
    // proměnná se dědí i do kolíku, a ten je pseudoprvek, na který se
    // ze skriptu jinak sáhnout nedá.
    [dolu, nahoru].forEach(function (s) {
      if (!s) return;
      s.style.setProperty('--t-navrat', '0s');
      s.classList.toggle('on', s === nahoru);
    });
    void dock.offsetWidth;   // lišta teď opravdu stojí tak, jak stála

    [dolu, nahoru].forEach(function (s) {
      if (!s) return;
      s.style.removeProperty('--t-navrat');
      nastavSlot(s, s === dolu);
    });
    bokZastavka(dock);
  }

  // ============================================================
  // MEDAILON, VROUBKOVANÝ PRSTENEC
  //
  // Nabídka se neotevírá prolnutím, otevírá se otočením: kotouč se
  // dotočí, o vroubek přejede a dosedne zpátky. Zavření ho otočí
  // opačně. To je ta setrvačnost, protože kotouč má hmotu a nezastaví
  // se přesně tam, kde ho ruka pustí.
  //
  // Úhel se sčítá a na nulu se nevrací, stejně jako u ručičky: skutečná
  // osička se nikdy netočí zpátky přes celý rozsah. Prstenců je v appce
  // tolik co obrazovek, ale je to jeden a týž přístroj, takže se otáčejí
  // všechny naráz a přepnutí obrazovky kotouč neprozradí.
  //
  // Volá se až tehdy, když přicházející obrazovka stojí v kresbě, a
  // výchozí úhel se na prstenec zapíše ještě jednou natvrdo. Do té doby
  // je totiž ten prstenec schovaný a schovanému prvku není odkud vyjet:
  // rovnou by stál v cíli. Je to stejný důvod, proč se stejně dělá
  // kolík v liště.
  //
  // Oba vypínače pohybu srazí dobu přechodu na nulu samy, takže prstenec
  // skončí ve stejné poloze, jen okamžitě.
  // ============================================================

  var DIAL_ZUB = 26;   // stupňů, asi čtyři vroubky, aby byl pohyb vidět
  var dialUhel = 0;

  /** Postaví prstenec do polohy, ve které kotouč právě stojí, bez pohybu. */
  function usadPrstenec(r) {
    if (!r) return;
    r.style.transition = 'none';
    r.style.transform = 'rotate(' + dialUhel + 'deg)';
  }

  function otocPrstenec(smer) {
    // STATICKÝ MEDAILON SE NETOČÍ. Obrazovka Capture nese tentýž
    // kotouč mimo lištu (.medallion.static) a otáčení je gesto lišty,
    // tedy skok o modul dál; kotouč, který na žádný modul neukazuje,
    // se točit nemá. Do vlny 11 se točil s ostatními, protože se
    // prstence hledaly přes celý dokument bez rozlišení.
    var prstence = document.querySelectorAll('.medallion:not(.static) .ring');
    if (!prstence.length) return;
    prstence.forEach(function (r) { usadPrstenec(r); });
    void prstence[0].offsetWidth;   // kotouč teď opravdu stojí, kde stál
    dialUhel += smer * DIAL_ZUB;
    prstence.forEach(function (r) {
      r.style.transition = 'transform var(--t-navrat, 0.25s) var(--spring, ease-out)';
      r.style.transform = 'rotate(' + dialUhel + 'deg)';
    });
  }

  /** Cuknutí medailonem. Doraz, na který otáčení narazí. */
  function cukni() {
    var m = pohledy[aktualni] && pohledy[aktualni].querySelector('.dock .medallion');
    if (!m) return;
    m.classList.remove('cuk');
    void m.offsetWidth;
    m.classList.add('cuk');
    clearTimeout(m.__cuk);
    m.__cuk = setTimeout(function () { m.classList.remove('cuk'); }, 320);
  }

  // ============================================================
  // HRANY PLOCHY
  //
  // Obsah, který pokračuje, se nesmí useknout a nesmí ho přikrýt pruh:
  // pruh by na desce byl cizí předmět. Papír zajíždí pod hranu okénka,
  // takže u kraje ztrácí sytost přesně tolik, kolik ho už není vidět.
  // Kreslí se maskou samotné plochy, takže do rozvržení nic nepřibývá
  // a v klidu, kdy se plocha nedá rolovat, tam maska vůbec není.
  //
  // Hloubka hrany se počítá z odrolování a zaokrouhluje na osminy, aby
  // se maska nepřepisovala každý snímek. Uprostřed dlouhého seznamu
  // jsou obě hrany plné a nepíše se nic.
  //
  // Není to animace, je to poloha papíru, takže to zůstává i v plochém
  // režimu: bez toho se ztratí sdělení, že obsah pokračuje, a jiný
  // kanál pro něj v appce není.
  // ============================================================

  var HRANA = 20;       // bodů, na kterých obsah zajíždí pod hranu
  var HRANA_DILKU = 8;  // na kolik dílků se hloubka zaokrouhlí

  function dilek(v) {
    v = v < 0 ? 0 : (v > 1 ? 1 : v);
    return Math.round(v * HRANA_DILKU) / HRANA_DILKU;
  }

  function hrany(stage) {
    if (!stage) return;
    var lze = stage.scrollHeight - stage.clientHeight;
    // Dva body jsou zaokrouhlení rozvržení, ne obsah, který pokračuje.
    var shora = lze > 2 ? dilek(stage.scrollTop / HRANA) : 0;
    var zdola = lze > 2 ? dilek((lze - stage.scrollTop) / HRANA) : 0;
    var stav = shora + ':' + zdola;
    if (stage.dataset.hrany === stav) return;
    stage.dataset.hrany = stav;
    var maska = (shora || zdola)
      ? 'linear-gradient(to bottom, rgba(0,0,0,' + (1 - shora) + ') 0, #000 ' + HRANA +
        'px, #000 calc(100% - ' + HRANA + 'px), rgba(0,0,0,' + (1 - zdola) + ') 100%)'
      : '';
    stage.style.webkitMaskImage = maska;
    stage.style.maskImage = maska;
  }

  function hranyPohledu(pohled) {
    if (pohled) pohled.querySelectorAll('.stage').forEach(hrany);
  }

  // Rolování se nebublá, tak se chytá při sestupu, jedním posluchačem na
  // celý dokument. Přepočet čeká na snímek, aby prst, který jede po
  // seznamu, nepřepisoval masku vícekrát, než se stihne vykreslit.
  var cekaHrana = false;

  // POLOHA ROLOVÁNÍ JAKO VLASTNOST (vlna 15, motion.dev scroll, Motion
  // 12.23; záloha pro prohlížeče bez animation-timeline: scroll(), které
  // pohyb.css používá, kde umí). Dvě čísla, žádná doba, takže se strop
  // 0,45 s netýká: --svin na .stage je min(1, scrollTop / 80), tedy
  // hlavní číslo .hero se při rolování seznamu svine na 0,8 (pohyb.css
  // .stage .hero scale(calc(1 - 0.2 * var(--svin)))), --cteni na .papir
  // Reportu je podíl přečteného 0 až 1 pro linku .q-prubeh-cteni.
  // Zapisuje se ve snímku spolu s hranami, ne v události.
  function rolovani(el) {
    if (el.classList.contains('stage')) {
      hrany(el);
      el.style.setProperty('--svin', Math.min(1, el.scrollTop / 80).toFixed(3));
    }
    if (el.classList.contains('papir')) {
      var max = el.scrollHeight - el.clientHeight;
      el.style.setProperty('--cteni', (max > 0 ? Math.min(1, el.scrollTop / max) : 0).toFixed(3));
    }
  }

  document.addEventListener('scroll', function (e) {
    var el = e.target;
    if (!el || !el.classList) return;
    if (!el.classList.contains('stage') && !el.classList.contains('papir')) return;
    if (cekaHrana) return;
    cekaHrana = true;
    requestAnimationFrame(function () { cekaHrana = false; rolovani(el); });
    // PASSIVE, NE HOLÉ TRUE. Registrace holým true říká jen "chytej při
    // sestupu"; prohlížeč pak u každé události rolování musí počkat,
    // jestli ji obsluha nezruší preventDefaultem, a teprve potom
    // pokračovat. Tahle obsluha preventDefault nemá a mít nemůže
    // (rolování se nesmí zastavit), takže je to čekání za nic, a je to
    // na dokumentu, tedy nad každým rolováním v appce.
  }, { capture: true, passive: true });

  // Otočení telefonu a vyjetá klávesnice mění výšku plochy, tedy i to,
  // kolik obsahu pod hranou zůstalo.
  window.addEventListener('resize', function () {
    if (aktualni) hranyPohledu(pohledy[aktualni]);
    prekresliPretekleKresby();
  });

  /* KRESBA, KTERÁ PO ZMĚNĚ ŠÍŘKY OKNA PŘETÉKÁ SVOU DRÁHU, SE PŘEKRESLÍ.

     NAMĚŘENÁ VADA (3. září, branář). Deklarativní kresby se kreslí
     jednou a hostitel si nese příznak data-kresba-hotovo (kresby.js,
     oddíl navesit, s důvodem: opakované kreslení přehraje příchod
     znovu a na stojícím obraze to vypadá jako porucha). Šířku svg
     ale kresba počítá z dráhy v okamžiku prvního kreslení, takže po
     zvětšení okna, kde se rozvržení přeskládá z jednoho sloupce do
     ČELA a BOKU, zůstane svg široké jako celý sloupec.

     Změřeno sondou (Playwright, sestavená appka, sklo, okno postupně
     1024, 1194, 1280, 1440 a 1920 bodů bez znovunačtení, tedy přesně
     tak, jak měří preview/stul.js):
       Jobs    1194  svg.kresba 664 bodů, .stage scrollWidth 1321
               proti clientWidth 954, tedy přetečení 367 bodů
       Jobs    1280  přetečení 339, Jobs 1440 přetečení 285
       Clients 1194  přetečení 71, 1280 třináct, 1920 tři sta jedna
     Na jedné šířce bez změny okna je přetečení nula na všech pěti
     šířkách, tedy vada nastane jedině při změně velikosti okna.

     PŘEKRESLUJE SE JEN TO, CO PŘETÉKÁ, a jen jednou na šířku okna.
     Kresba užší než dráha je v pořádku (mřížka příspěvků a kresby
     s pevnou data-sirka se schválně neroztahují, kresby.js,
     merenaShodou), takže by ji překreslení jen připravilo o příchod.
     Zámek data-kresba-okno drží šířku okna, při které se hostitel
     naposledy překresloval, aby se kresba se skutečně pevnou šířkou
     nepřekreslovala v každém snímku tažení za roh.

     VOLÁ SE ZE DVOU MÍST, a to je taky naměřené: při resize je na
     obraze jen jedna obrazovka a ostatní se překreslit nedají (mají
     nulové rozměry), takže sama obsluha resize spravila jen tu, na
     kterou se dívám. Druhé volání je proto po každém vykreslení
     obrazovky, tedy ve chvíli, kdy se na přetečenou kresbu poprvé
     podívám. Bez něj hlásila sonda na Jobs po přechodu 1024 na 1194
     dál 367 bodů. */
  function prekresliPretekleKresby() {
    var K2 = window.Etalon && window.Etalon.kresby;
    if (!K2 || typeof K2.navesit !== 'function') return;
    var sirka = String(window.innerWidth);
    var hosti = document.querySelectorAll('.view.on [data-kresba][data-kresba-hotovo]');
    for (var i = 0; i < hosti.length; i++) {
      var host = hosti[i];
      var svg = host.querySelector('svg.kresba');
      if (!svg) continue;
      var dostupna = host.clientWidth;
      if (!(dostupna > 0)) continue;
      var zmenenaPruzna = host.getAttribute('data-kresba-pruzna') === '1'
        && host.getAttribute('data-kresba-okno') !== sirka;
      if (svg.getBoundingClientRect().width <= dostupna + 1 && !zmenenaPruzna) continue;
      if (host.getAttribute('data-kresba-okno') === sirka) continue;
      host.setAttribute('data-kresba-okno', sirka);
      host.removeAttribute('data-kresba-hotovo');
      K2.navesit(host.parentNode || host);
    }
  }

  // ============================================================
  // PŘEPÍNÁNÍ OBRAZOVEK
  //
  // Karta se vysouvá ze slotu nahoru, když jdu dovnitř, a zajíždí
  // zpátky dolů, když se vracím. Směr nese hloubka, ne to, čím se
  // navigovalo: ťuknutí do lišty ze zakázky je návrat do přízemí,
  // i když se na tlačítko zpět nešáhlo.
  //
  // Přízemí je panel, nabídka a moduly, do kterých vede lišta. Patro
  // nad nimi je detail, formulář a všechno, co se otevře z řádku.
  // ============================================================

  function jeModul(jmeno) {
    return MODULY().some(function (m) { return m.kam === jmeno; });
  }

  function hloubka(jmeno) {
    if (!jmeno) return 0;
    if (jmeno === DOMOV || jmeno === 'nabidka') return 0;
    return jeModul(jmeno) ? 0 : 1;
  }

  /** Poloha, na ktere stoji plocha odchozi obrazovky. Jde to do
      polozky historie, ktera se s obrazovkou opousti, takze krok zpet
      vraci lidi tam, kde byl, misto aby ji vrátil na zacatek. */
  function scrollStagu(el) {
    var s = el && el.querySelector('.stage');
    return s ? s.scrollTop : 0;
  }

  // Obsah, který dorazí, když karta ještě jede ze slotu. Nejčastěji je
  // to dorovnání z úložiště pár desítek milisekund po startu. Lamely se
  // v tom okně přehrají znovu, už na nový obsah, ale jen jednou: seznam,
  // který se přestaví pod rukama, poskočit nesmí, a překreslení jich
  // přijde při každé změně dat spousta.
  var VSTUP_OKNO = 520;   // stejná rezerva, jakou má příchod v pohyb.js
  var vstupKdy = 0;
  var vstupDorovnano = true;

  /* ===== VYSUNUTÁ PLOCHA MÍSTO OBRAZOVKY =====
     Sloučení obrazovek na jedenáct (docs/16-backlog.md, položka 12) ruší
     obrazovky, na které se v appce dál odkazuje: na 'faktura' vede detail
     zakázky (10-cas.js), Actions (78-ukony.js) i nález Auditu
     (data.js:2167), na 'scenarios' rytá řádka Runwaye. Kdyby se ta jména
     jen smazala, spadl by odkaz na domovskou obrazovku a nikdo by nevěděl
     proč.

     Modul proto pod svým jménem zaregistruje otvírák plochy do
     window.Etalon.plochy a jdi() ho pustí místo přepnutí obrazovky.
     Historie se nemění, protože plachta obrazovka není: zavírá se tažením
     dolů a pod ní zůstává ležet ta obrazovka, ze které se vysunula.
     Skutečná obrazovka má přednost, aby se plocha nedala nasadit přes
     existující pohled omylem. */
  window.Etalon.plochy = window.Etalon.plochy || {};

  function jdi(jmeno, id, zpet) {
    // ALIAS DETAILU, varianta A (`tasks/todo.md:1060`). Starých odkazů
    // je 9 (šest data-go a tři kam, `tasks/todo.md:1065`), proto se jejich
    // id překládá na hranici navigace: všechny zachovají id a kreslí tentýž workspace.
    if (jmeno === 'klient') jmeno = 'klient-plus';
    // Co nesl krok zpet, spada sem a hned mizi: plocha obrazovku nemeni,
    // a kdyby se poloha udrzela dals, nesla by ji jina cesta. Dopredu,
    // z adresy nebo odjinud se nic neprinese a plocha zustava na nule.
    var obnovit = vracenaPoloha;
    vracenaPoloha = null;
    var plocha = window.Etalon.plochy[jmeno];
    if (plocha && !pohledy[jmeno]) { plocha(id); return; }
    var cil = pohledy[jmeno];
    // Odkaz na obrazovku, která neexistuje, nesmí nechat displej prázdný.
    // Stane se to u rozpracované appky a u staré adresy v odkazu.
    if (!cil) {
      if (jmeno !== DOMOV && pohledy[DOMOV]) { jdi(DOMOV, null, true); return; }
      rekni('No such screen');
      return;
    }
    if (jmeno === aktualni && id === arg) return;
    // Bublina grafu leží ve vrstvě v body, ne v obrazovce, takže ji
    // přepnutí pohledu samo neschová: viselo na ní číslo z kresby,
    // která už na displeji není. Naměřeno sondou nad Kasou: po stisku
    // do dílu prstence a jdi('zakazky') měla vrstva pořád třídu
    // "graf-bublina je". Za stráží, kresba.js je nepovinná vrstva.
    var Kb = window.Etalon.kresba;
    if (Kb && Kb.schovej) { try { Kb.schovej(); } catch (e) { /* kresba bez bubliny */ } }
    // Odkud se odchází. Potřebuje to zaostření: při návratu se má
    // posadit na řádek, kterým se odsud odešlo, ne na začátek plochy.
    var zPohledu = aktualni;
    var zArg = arg;
    // Kolikátá položka seznamu modulů je zaostřená, nebo minus jedna.
    // Musí se přečíst teď, protože za chvíli se stará lišta schová.
    var zaostreny = document.activeElement;
    var vBoku = (zaostreny && zaostreny.closest) ? zaostreny.closest('.bok-p') : null;
    var zBoku = vBoku ? bokPolozky(vBoku).indexOf(vBoku) : -1;
    arg = (id === undefined || id === null) ? null : id;

    var stary = aktualni ? pohledy[aktualni] : null;
    var meniMenu = jmeno === 'nabidka' || (stary && stary.dataset.view === 'nabidka');
    var dozadu = !!zpet || hloubka(jmeno) < hloubka(aktualni);

    // Kotouč se otočí na nabídku a zpátky. Sedí to i na cestu, která
    // nevede přes medailon, protože nabídka je poloha přístroje, ne to,
    // čím se do ní ťuklo.
    var kotouc = 0;
    if (aktualni) {
      if (jeModul(aktualni) && aktualni !== jmeno) predchoziModul = aktualni;
      // s je scrollTop obrazovky, ze ktere se prave odchazi, aby se na ni
      // krok zpet vratil tam, kde clovek byl.
      if (!zpet) historie.push({ v: aktualni, a: zArg, s: scrollStagu(stary) });
      if (jmeno === 'nabidka' && aktualni !== 'nabidka') kotouc = 1;
      else if (aktualni === 'nabidka' && jmeno !== 'nabidka') kotouc = -1;
    }
    // Karta, která se vrací dřív, než dojel její odchod, nesmí zůstat
    // hluchá: odcházející pohled nebere dotek, aby ťuknutí do půlky
    // přechodu spadlo na tu novou obrazovku.
    cil.classList.remove('odchazi', 'odchazi-zpet');
    cil.classList.toggle('menu-bez-posunu', !!meniMenu);
    cil.classList.add('on');
    cil.classList.toggle('zpet', dozadu);
    var klid = snizenyPohyb();
    if (kotouc && !klid) otocPrstenec(kotouc);
    cil.querySelectorAll('.stage').forEach(function (s) { s.scrollTop = 0; });
    aktualni = jmeno;

    vstupKdy = Date.now();
    // Přes Menu se obsah neusazuje po lamelách. Klik mění místo, ne celý obraz.
    vstupDorovnano = !!meniMenu;
    vykresli(jmeno);
    slotyKresli(cil);
    if (jmeno === 'nabidka') oznacMenuPredchozi();
    // Odchod staré karty, příchod nové a rozjezd obsahu po lamelách.
    // Třídu on sundává z odcházejícího pohledu tahle funkce, ne kód nad
    // ní: kdyby zmizel dřív, neměl by odchod co animovat. Při sníženém
    // pohybu žádný přechod: stará karta zmizí hned a nová stojí.
    if (klid || meniMenu) {
      if (stary && stary !== cil) stary.classList.remove('on', 'zpet', 'odchazi', 'odchazi-zpet');
      if (meniMenu) menuPrechod(cil);
    } else {
      P.prechod(stary, cil, dozadu);
      // Sdílený prvek v témže snímku jako přechod: název řádku přejede na
      // místo titulku detailu (motion.dev layoutId, Motion 12.23).
      stehujTitulek(stary, cil, dozadu, zPohledu, zArg);
    }
    if (meniMenu) bokZastavka(cil.querySelector('.dock'));
    else slotyPrepni(cil, stary);
    hranyPohledu(cil);
    // Plocha stoji na klidovem scrollTop, nez se tu pusti plynulost.
    // Cerstva instance se probudi na vynulovane ploše a stara zeme i s
    // pripadnou setrvacnosti. Pri navratu ji misto nuly nese poloha, pri
    // ktere se odsud odchazelo. Sem, ne na radek s vykresli vyse: kresba
    // modulu prepise obsah a prohlizeč by na ni scrollTop spadl na nulu.
    // Apple, scroll-views (primaryContentSections/0/content/7): "In some
    // cases, scroll automatically to help people find their place."
    if (obnovit !== null) {
      cil.querySelectorAll('.stage').forEach(function (s) { s.scrollTop = obnovit; });
    }
    Plynule.zapni(cil);
    // Zaostření se stěhuje jen tomu, kdo přišel klávesnicí. Prst ani myš
    // ho nepotřebují a skok by jim odrolil plochu.
    //
    // Kdo přišel ze seznamu modulů, v něm zůstane. Seznam je na stole
    // trvalý a člověk v něm právě chodí, takže ho vyhodit do obsahu by
    // znamenalo se do něj vracet po každém kroku. Obsah je odtud na
    // jeden tabulátor, protože seznam stojí ve značkách první.
    if (klavesnice && zBoku >= 0) zaostriBok(zBoku);
    else if (klavesnice) usadZaostreni(cil, dozadu, zPohledu, zArg);

    try { location.hash = jmeno + (arg ? ':' + arg : ''); } catch (e) {}
    document.title = (window.Etalon.jmeno || 'Papayai') + ', ' + (cil.dataset.nazev || jmeno);
  }

  /** Sdílený prvek mezi obrazovkami (vlna 15, motion.dev layoutId,
      Motion 12.23; P.stehuj v pohyb.js, oddíl SDÍLENÝ PRVEK).

      Dopředu: řádek, do kterého se ťuklo (P.posledniStisk), má název .k
      nebo hlavu karty .q-karta-hlava, a ta přejede na titulek cílové
      obrazovky (.title nebo h1). Zpátky: titulek detailu se vrací do
      řádku, ze kterého se odešlo, podle téhož klíče, jakým se usazuje
      zaostření (usadZaostreni: data-go pohledu a data-id argumentu).
      Všechno za stráží: bez P.stehuj nebo bez dvojice prvků se nic
      neděje a přechod obrazovky jede jako dřív. */
  function stehujTitulek(stary, cil, dozadu, zPohledu, zArg) {
    if (typeof P.stehuj !== 'function' || !stary || !cil || stary === cil) return;
    var zdroj = null, kam = null;
    try {
      if (!dozadu) {
        var stisk = (typeof P.posledniStisk === 'function') ? P.posledniStisk() : null;
        if (!stisk || !stisk.querySelector || !stary.contains(stisk)) return;
        zdroj = stisk.matches('.k, .q-karta-hlava') ? stisk : stisk.querySelector('.k, .q-karta-hlava');
        kam = cil.querySelector('.stage .title, .stage h1');
      } else if (zPohledu && zArg) {
        zdroj = stary.querySelector('.stage .title, .stage h1');
        var radek = cil.querySelector('[data-go="' + zPohledu + '"][data-id="' + zArg + '"]');
        kam = radek ? (radek.matches('.k, .q-karta-hlava') ? radek : radek.querySelector('.k, .q-karta-hlava')) : null;
      }
    } catch (e) { zdroj = null; }
    if (zdroj && kam && zdroj !== kam) P.stehuj(zdroj, kam);
  }

  /** Vykreslení jedné obrazovky. Chyba v modulu nesmí položit celou appku,
      proto se chytá a obrazovka místo obsahu řekne, že se to nepovedlo. */
  function vykresli(jmeno) {
    var el = pohledy[jmeno];
    var o = O()[jmeno];
    if (!el) return;
    // Obrazovka bez modulu se nekreslí, ale ovládání na ní stojí ve
    // značkách a klávesnice se k němu musí dostat stejně jako jinde.
    // Je to případ rejstříku, tedy rozcestníku, který nese šestadvacet
    // odkazů psaných rovnou v sestavení.
    if (!o) { dosah(el); stulTexty(el, jmeno); return; }
    try {
      if (o.sestav && !sestavene[jmeno]) { o.sestav(el); sestavene[jmeno] = true; }
      if (o.kresli) o.kresli(el);
      if (o.tik) o.tik(el);
      konzoleRozloz(el, jmeno);
      // Modul právě přepsal obsah, takže se role a tabulátor dopisují
      // znovu. Bez toho by se čerstvě vykreslený seznam klávesnicí
      // přeskočil, viz oddíl Dosah klávesnice.
      dosah(el);
      stulTexty(el, jmeno);
      navesRodiny(el);
      navazHlasovyModul(el.querySelector('[data-hlas-toggle]'));
      if (jmeno === 'nabidka' && aktualni === 'nabidka') oznacMenuPredchozi();
      el.classList.remove('rozbite');
    } catch (e) {
      el.classList.add('rozbite');
      rekni('This screen failed to draw');
      if (window.console) console.error(jmeno, e);
    }
  }

  /* Independent main and context flows avoid the old shared grid rows:
     a tall audit panel no longer pushes the next chart section downward. */
  function konzoleRozloz(el, jmeno) {
    var stage = el.querySelector('.screen > .stage');
    if (!stage || stage.dataset.consoleLayout || stage.classList.contains('crm-shell') || jmeno === 'prehled') return;
    var bocni = Array.prototype.filter.call(stage.children, function (x) { return x.classList.contains('deska-bok') || x.classList.contains('deska-boky'); });
    if (!bocni.length) return;
    var obal = document.createElement('div'); obal.className = 'console-layout';
    var hlavni = document.createElement('div'); hlavni.className = 'console-main';
    var vedle = document.createElement('aside'); vedle.className = 'console-aside'; vedle.setAttribute('aria-label', 'Context and actions');
    Array.prototype.slice.call(stage.children).forEach(function (x) {
      (bocni.indexOf(x) >= 0 ? vedle : hlavni).appendChild(x);
    });
    obal.appendChild(hlavni); obal.appendChild(vedle); stage.appendChild(obal);
    stage.dataset.consoleLayout = 'true';
  }

  /** Rodiny součástek, které se navěšují samy (vlna 15). Obrazovka sází
      jen značky a data atributy; chování jim dá kokonut.js
      (Etalon.kokonut.navesit, 22 rodin z Kokonut UI), kresby.js
      (Etalon.kresby.navesit, deklarativní kresby bklit přes data-kresba)
      a pohyb.js (P.hlidejSmycky: smyčky čekání mimo obraz stojí). Každé
      volání za stráží: ty soubory staví jiné kolo a rám musí jet
      i s prázdnými. Volá se po každém vykresli(), protože modul právě
      přepsal obsah a nové značky chování nemají. */
  function navesRodiny(el) {
    var K1 = window.Etalon.kokonut;
    var K2 = window.Etalon.kresby;
    if (K1 && typeof K1.navesit === 'function') K1.navesit(el);
    if (K2 && typeof K2.navesit === 'function') K2.navesit(el);
    if (typeof P.hlidejSmycky === 'function') P.hlidejSmycky(el);
    // Kresba nakreslená v jiné šířce okna, viz prekresliPretekleKresby
    // níž. Až za snímkem, aby se měřila usazená dráha, ne ta, kterou
    // prohlížeč právě přeskládává.
    requestAnimationFrame(function () { prekresliPretekleKresby(); });
  }

  // Krok zpet bere z polozky historie i jeji s: polohu plochy, ze
  // ktere se slo. Cesta dopredu si ulozene polohy nebere, a proto
  // nove obrazovky vznikaji stale od zacatku. Jmeno zpetView rika,
  // ze jde o pohled, ne o zpetny krok jednoho ukonu: tenhle
  // doplňuje smazZakazku, ktery si pamatoval vratitZakazky.
  function zpetView() {
    var kam = historie.pop();
    if (kam) { vracenaPoloha = kam.s || 0; jdi(kam.v, kam.a, true); }
    else jdi(DOMOV, null, true);
  }

  /** Překreslí obrazovku, na kterou se právě dívám. Nic jiného. */
  function prekresli() {
    if (!aktualni) return;
    vykresli(aktualni);
    slotyKresli(pohledy[aktualni]);
    var pohled = pohledy[aktualni];
    if (!vstupDorovnano && Date.now() - vstupKdy < VSTUP_OKNO) {
      vstupDorovnano = true;
      if (!snizenyPohyb()) P.najezd(pohled);
      // Nájezd právě nasadil .ceka pod ohyb; smyčky pod ním mají stát,
      // dokud se k nim nedoroluje (motion.dev inView, Motion 12.23).
      if (typeof P.hlidejSmycky === 'function') P.hlidejSmycky(pohled);
    }
    // Obsahu přibylo nebo ubylo, takže se změnilo i to, kolik ho zůstalo
    // pod hranou.
    hranyPohledu(pohled);
  }

  // ============================================================
  // HLÁŠKA
  //
  // Štítek, který přístroj vyplázne zpod lišty a po chvíli zatáhne
  // zpátky stejnou dráhou. Nezhasíná na místě: zhasnutí na místě je
  // prolnutí a to v appce nic nedělá. Klíčové snímky jsou v pohyb.css,
  // odsud se jen nasazují a hlavně sundávají, protože odchod má výplň
  // both a bez úklidu by štítek zůstal viset zaparkovaný pod lištou.
  // ============================================================

  var hlaska = document.getElementById('hlaska');
  var casovacHlasky = null;
  var casovacUklidu = null;
  var HLASKA_STOJI = 1900;
  var HLASKA_ZPET = 240;   // 0.2 s zatažení v pohyb.css a rezerva

  function schovejHlasku() {
    hlaska.classList.remove('on');
    hlaska.classList.add('pryc');
    clearTimeout(casovacUklidu);
    casovacUklidu = setTimeout(function () { hlaska.classList.remove('pryc'); }, HLASKA_ZPET);
  }

  function rekni(text) {
    if (!hlaska) return;
    clearTimeout(casovacHlasky);
    clearTimeout(casovacUklidu);
    // Štítek, který je zrovna venku, se kvůli další větě nezatahuje.
    // Vyjede znovu, protože je to pořád jeden a týž štítek, jen se
    // přesadil. Zatáhnout ho a hned zase vysunout by byl blik.
    var venku = hlaska.classList.contains('on');
    hlaska.classList.remove('pryc');
    hlaska.textContent = text;
    if (venku) {
      hlaska.classList.remove('on');
      void hlaska.offsetWidth;   // bez přepočtu by se příchod nespustil znovu
    }
    hlaska.classList.add('on');
    casovacHlasky = setTimeout(schovejHlasku, HLASKA_STOJI);
  }

  // ============================================================
  // VYSOUVACÍ PLOCHA
  // Místo systémového dialogu, protože ten by do přístroje nepatřil.
  // Vyjede zespodu, tažením dolů zajede zpátky.
  // ============================================================

  var plocha = document.getElementById('plocha');
  if (plocha && 'inert' in HTMLElement.prototype) plocha.inert = true;
  // Závěs pod plachtou (build.py ZAVES, app.css ZÁVĚS PLACHTY). Jde
  // s třídou on plachty: nahoru hned, dolů za 150 ms jen krytím.
  var zaves = document.getElementById('zaves');

  // Odkud se plocha vysunula. Zaostření se tam po zavření vrátí, jinak
  // by spadlo na tělo dokumentu a tabulátor by začínal znovu od kraje
  // obrazovky.
  var plochaOdkud = null;

  /** Obrazovka pod vysunutou plochou nebo pod zámkem se vypne pro
      klávesnici i pro odečítač. Bez toho tabulátor z desky vypadl na
      tlačítka, která jsou pod ní schovaná, a psalo se naslepo do
      obrazovky, kterou není vidět. Přes zámek se dalo protabulátorovat
      do celé appky, tedy do všech čísel, kvůli kterým zámek je.
      Prohlížeč bez inert dostane aspoň Escape a tažení dolů, tedy
      stav před touhle úpravou. */
  function mimoDosah(vypnuto) {
    if (!('inert' in HTMLElement.prototype)) return;
    document.querySelectorAll('.view').forEach(function (v) { v.inert = vypnuto; });
  }

  function zavriPlochu() {
    if (!plocha || !plocha.classList.contains('on')) return;
    plocha.classList.remove('on');
    if (zaves) zaves.classList.remove('on');
    Plynule.vypniDesku();
    // Zatažená deska zajede pod spodní hranu přístroje, ale obsah si
    // nechá, protože se nikdy nemaže, jen přepisuje. Tabulátor by se
    // do něj dostal a psalo by se do desky, která není vidět.
    if ('inert' in HTMLElement.prototype) plocha.inert = true;
    mimoDosah(false);
    var kam = plochaOdkud;
    plochaOdkud = null;
    if (kam && kam.isConnected && kam.offsetParent !== null) {
      try { kam.focus(); } catch (e) {}
    }
  }

  /** Vysune plochu s libovolným obsahem. Vrací prvek, do kterého se
      dá dopsat cokoli. Zavírá se tažením dolů nebo tlačítkem. */
  function plachta(nadpis, obsahHtml) {
    if (!plocha) return null;
    if (!plocha.classList.contains('on')) plochaOdkud = document.activeElement;
    if ('inert' in HTMLElement.prototype) plocha.inert = false;
    // Instance plynulosti se musí zničit dřív, než innerHTML její plochu
    // vyhodí z dokumentu. Plachta obsah přepisuje při každém otevření.
    Plynule.vypniDesku();
    // Nadpis plochy je text, ne značka. Do plachty jde i hodnota z dat
    // ('Update ' + word.slovo na Radaru), takže se umyje tady, na
    // jednom místě, a volající posílá surovou hodnotu. Obsah pod ním
    // je HTML zadávaný záměrně, ten se týká jiného pravidla.
    plocha.innerHTML =
      '<i class="uchyt"></i>' +
      '<div class="stage">' +
      '<span class="lbl mt3" id="plocha-nadpis">' + esc(nadpis) + '</span>' +
      '<div class="telo mt3">' + (obsahHtml || '') + '</div>' +
      '</div>';
    plocha.classList.add('on');
    if (zaves) zaves.classList.add('on');
    Z.cvak('mechanika');
    // Deska vyjíždí zespodu (pohyb.css) a obsah na ní dosedá po lamelách,
    // jako když se na vytahovaný tácek sesypou papíry. Jeden kus se po
    // sobě skládat nedá, takže u něj příchod nasadí až ten, kdo desku
    // naplní: u výběru je to teprve seznam řádků.
    var telo = plocha.querySelector('.telo');
    if (telo.children.length > 1) P.lamely(telo);
    hrany(plocha.querySelector('.stage'));
    Plynule.zapniDesku(plocha.querySelector('.stage'));
    mimoDosah(true);
    // Volající desku teprve naplní, tedy až po návratu z téhle funkce.
    // Role, tabulátor a zaostření se proto nasazují o úkol později, kdy
    // už na desce něco je. Uvnitř běhu prohlížeče je to pořád tentýž
    // snímek, takže se nic nemihne.
    setTimeout(function () {
      if (!plocha.classList.contains('on')) return;
      dosah(plocha);
      // Deska, na které se jen čte, nemá co zaostřit. Zaostří se tedy
      // sama, aby odečítač přečetl, co se vysunulo, a Escape měl kde
      // začít. Bez toho zůstane zaostření na těle dokumentu.
      var prvni = plocha.querySelector(OSTRE);
      if (!prvni) { plocha.setAttribute('tabindex', '-1'); prvni = plocha; }
      // ZAOSTŘENÍ NESMÍ DESKU ODROLOVAT. Na Runwayi (kasa-rok) je první
      // zaostřitelný prvek poslední řádek desky a focus() ho přivezl do
      // výřezu: deska se otevřela s scrollTop 729 z 1579 na 402 (výřez
      // 850) a 883 z 1603 na 1440 (výřez 720), tedy s hlavou a grafem
      // mimo obraz. preventScroll nechá výřez, kde je, a scrollTop 0
      // dorovná i to, co by prohlížeč bez podpory volby posunul sám.
      // Po opravě scrollTop 0 na 402, 1440 i 1920 (opravář, kolo 2).
      try { prvni.focus({ preventScroll: true }); } catch (e) { try { prvni.focus(); } catch (e2) {} }
      var deska = plocha.querySelector('.stage');
      if (deska) deska.scrollTop = 0;
    }, 0);
    return telo;
  }

  /** Zavření dialogu odchodem, ne střihem (vlna 15, motion.dev
      AnimatePresence exit, Motion 12.23; P.odejdi v pohyb.js). Deska se
      za 195 ms zmenší na 0,96 a zhasne (vkus P4: odchod kratší než
      příchod 340 ms pružiny plachty), závěs zhasne za 150 ms sám
      (app.css). Až pak se sundá on, ale bez přechodu: zajíždění desky
      (pohyb.css .sheet, 195 ms translate) by jinak běželo znovu na
      desce, která už zmizela, a odejdi ji po dojezdu nechává hidden
      s výplní forwards, takže se obojí vrací, aby další plachta měla
      z čeho vyjet. Bez P.odejdi se zavírá jako dřív. */
  function zavriDialog() {
    if (!plocha || !plocha.classList.contains('on')) return;
    if (typeof P.odejdi !== 'function' || !plocha.animate) { zavriPlochu(); return; }
    if (zaves) zaves.classList.remove('on');
    Promise.resolve(P.odejdi(plocha, { kam: 'scale(0.96)', doba: 195 })).then(function () {
      plocha.style.transition = 'none';
      zavriPlochu();
      plocha.hidden = false;
      plocha.style.opacity = '';
      plocha.style.transform = '';
      void plocha.offsetWidth;
      plocha.style.transition = '';
    }, zavriPlochu);
  }

  /** Jeden řádek textu. Nejčastější případ, tak má vlastní zkratku. */
  function dialog(nadpis, vyzva, hotovo) {
    var telo = plachta(nadpis,
      '<textarea class="psaci" rows="3" aria-labelledby="plocha-nadpis" placeholder="' + vyzva + '"></textarea>' +
      '<div class="center mt3"><button class="pill solid" data-ok>Save</button></div>' +
      // CANCEL, NE BACK. Apple, sheets
      // (primaryContentSections/0/content/13): "If you provide a Done
      // button, always pair it with a Cancel button to give people a
      // clear way to dismiss the sheet without confirming or saving
      // their changes, or a Back button to move to a previous step in
      // the sheet." Tato plachta ma jediný krok, tedy Back neni tam
      // platný: vetsi Back znamená krok v hierarchii (viz sheets
      // content/23, "On subsequent steps, the Back button replaces the
      // Cancel button to let people navigate back"). Stejne to maji
      // tri desky ve znamkach: 05-zakazka.html:523,
      // 13-nastaveni.html:1300 a 22-data.html:596.
      '<div class="center mt2"><button class="pill ghost" data-zrus>Cancel</button></div>');
    if (!telo) return;
    var pole = telo.querySelector('textarea');
    setTimeout(function () { pole.focus(); }, 280);
    telo.querySelector('[data-ok]').addEventListener('click', function () {
      Z.cvak('guma');
      zavriDialog();
      hotovo(pole.value.trim());
    });
    telo.querySelector('[data-zrus]').addEventListener('click', function () {
      Z.cvak('guma');
      zavriDialog();
    });
  }

  /** Výběr z několika možností. Používá se na zařazení zápisu, na výběr
      zakázky k fakturaci a na lhůtu slibu, tedy na nejčastější rozhodnutí. */
  function vyber(nadpis, polozky, hotovo) {
    var telo = plachta(nadpis,
      '<div class="list"></div>' +
      // CANCEL, NE BACK. Stejna veta Apple, sheets, ktera stoji nad
      // data-zrus v dialog() vyse: "If you provide a Done button, always
      // pair it with a Cancel button to give people a clear way to
      // dismiss the sheet without confirming or saving their changes".
      // Plachta vyberu nemela zavorac vubec: zavirala se jen klepnutim
      // na radek (app.js:1633) a Escape (2328), takze nebylo kam se
      // vratit, kdyz se clovek rozhodne, ze nechce vybrat vubec.
      // Stejna znacka, stejny text, stejna vazba data-zrus jako v
      // dialog(), aby to vypadalo jako jedna rodina placht.
      '<div class="center mt2"><button class="pill ghost" data-zrus>Cancel</button></div>');
    if (!telo) return;
    var seznam = telo.querySelector('.list');
    // Řádek výběru je div, ne tlačítko, protože vystouplý materiál by
    // z desky udělal seznam předmětů. Roli a tabulátor proto dostane
    // rovnou tady, aby se dalo vybírat i klávesnicí.
    // Řádek umývá text sám, jako plachta nadpis. Volající tedy posílá
    // surovou hodnotu a nemusí volat esc() dvacet pětkrát na dvou
    // místech, kde se to snadno zapomene. Kdo sem posle už escapovaný
    // text, ten uvidí entitu v entitě, tedy &amp;amp; místo &.
    seznam.innerHTML = polozky.map(function (p, i) {
      // NICIVA VOLBA. Vyber() puvodni priznaky zahazoval a cetl je az
      // hotovo(), takze "Yes, delete" vypadal stejne jako "Keep".
      // Cte klice, ktere v datech uz jsou a ktere vzdy stoji v dvojici
      // s radkem, ktery nic nerobi: ano (moduly/40-obchod.js:1803,
      // :4355) a clear (moduly/30-zapis.js:1196). file a zaloz ne,
      // ty naopak zapisuji (30-zapis.js:1238, 40-obchod.js:2613).
      // zravod je jmeno pro volajici, ktery prida nicivy radek mimo
      // dvojici. Radek ma roli button, takze na nej patri tlacidkove
      // provedeni, ne jen barva textu: .pill pozor ghost
      // (etalon.css:3564) bere tokeny --pozor a --pozor-tich-tuz, tedy
      // tatou stavovou tus, jakou nesou drzeni na mazani
      // (knihovna.css:455, 13-nastaveni.html:1315). Nova barva zadna,
      // paleta se nemeni. Apple, action-sheets
      // (primaryContentSections/0/content/9): "Make destructive
      // choices visually prominent. Use the destructive style for
      // buttons that perform destructive actions".
      var n = !!(p.zravod || p.ano || p.clear);
      var nazev = n ? '<span class="pill pozor ghost">' + esc(p.nadpis) + '</span>' : esc(p.nadpis);
      return '<div class="row" role="button" tabindex="0" data-i="' + i + '"><span class="k">' + nazev + '</span>' +
        (p.pod ? '<span class="v muted">' + esc(p.pod) + '</span>' : '') + '</div>';
    }).join('') || '<div class="txt muted mt2">Nothing to choose from.</div>';
    // Řádky se do seznamu sypou po sobě, ne najednou. Deska si příchod
    // sama nenasadila, protože nese jediný kus, takže je to tady.
    P.lamely(seznam);
    hrany(plocha.querySelector('.stage'));
    seznam.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r) return;
      Z.cvak('guma');
      zavriPlochu();
      hotovo(polozky[Number(r.dataset.i)]);
    });
    telo.querySelector('[data-zrus]').addEventListener('click', function () {
      Z.cvak('guma');
      zavriPlochu();
    });
  }

  // ============================================================
  // LEHKÁ PALETA
  //
  // Plná paleta žije v povel.js a umí skóre, četnost i akce. Když v
  // sestavení chybí, rám musí pořád umět základ: prosté pole nad
  // existujícím hledáním, seznam cílů z MODULY, Escape zavírá a focus
  // se vrací. Proto lehký dialog v rámu, bez nové obrazovky.
  //
  // Otevírá se Ctrl+K i Cmd+K a tlačítkem hledat (data-povel). Hledání
  // zůstává cílem pro lomítko a gesto, paleta je zkratka pro klávesnici
  // a tlačítko. Zavření i návrat focusu nese plachta: otevření si
  // pamatuje plochaOdkud a zavriPlochu ho vrátí, Escape desku zavírá
  // v obsluze kláves níž.
  // ============================================================

  function paletaMaPovel() {
    return !!(window.Etalon.povel && typeof window.Etalon.povel.otevri === 'function');
  }

  function otevriLehkouPaletu() {
    var telo = plachta('Command',
      '<input class="psaci" type="text" aria-label="Command" placeholder="Search or jump to">' +
      '<div class="list"></div>');
    if (!telo) { jdi('hledani'); return; }
    var pole = telo.querySelector('input');
    var seznam = telo.querySelector('.list');
    function kresliSeznam(dotaz) {
      var q = (dotaz || '').toLowerCase();
      var cile = MODULY().filter(function (m) {
        if (!q) return true;
        return (m.jm + ' ' + m.kam).toLowerCase().indexOf(q) >= 0;
      });
      if (!cile.length) {
        seznam.innerHTML = '<div class="txt muted mt2">No matches</div>';
        return;
      }
      seznam.innerHTML = cile.map(function (m) {
        return '<div class="row" role="button" tabindex="0" data-kam="' +
          m.kam + '"><span class="k">' + m.jm + '</span></div>';
      }).join('');
      dosah(seznam);
    }
    kresliSeznam('');
    if (pole) {
      pole.addEventListener('input', function () { kresliSeznam(pole.value); });
      pole.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var prvni = seznam.querySelector('[data-kam]');
          if (prvni) {
            var kam = prvni.getAttribute('data-kam');
            zavriPlochu();
            jdi(kam);
          }
        }
      });
      setTimeout(function () { try { pole.focus(); } catch (err) {} }, 0);
    }
    seznam.addEventListener('click', function (e) {
      var r = e.target.closest ? e.target.closest('[data-kam]') : null;
      if (!r) return;
      var kam2 = r.getAttribute('data-kam');
      Z.cvak('guma');
      zavriPlochu();
      jdi(kam2);
    });
  }

  function otevriPaletu() {
    if (paletaMaPovel()) {
      try { window.Etalon.povel.otevri(); } catch (e) { otevriLehkouPaletu(); }
      return;
    }
    if (plocha && plocha.classList.contains('on')) return;
    otevriLehkouPaletu();
  }

  // Ctrl+K i Cmd+K jen jako záloha bez povel.js. S povel.js se nehlásí
  // nic: jeho posluchač v zachycovací fázi paletu otevře sám a dvojí
  // otevření by jen znovu označilo pole.
  document.addEventListener('keydown', function (e) {
    var jeK = String(e.key || '').toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey;
    if (!jeK) return;
    if (paletaMaPovel()) return;
    e.preventDefault();
    e.stopPropagation();
    otevriPaletu();
  }, true);

  // Tlačítko hledat (data-povel) jen jako záloha bez povel.js.
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-povel]') : null;
    if (!t) return;
    if (paletaMaPovel()) return;
    e.preventDefault();
    otevriPaletu();
  });

  // ============================================================
  // SPOUSTEC PRACOVNIHO MENU
  //
  // Jedno tlacitko ma jeden slib: tuknuti, Enter i mezernik oteviraji
  // mapu pracovist. Mikrofon, otaceni, tahani ani dvojity stisk na nem
  // nejsou; hlasovy zapis ma vlastni modul a vlastni ovladac.
  // ============================================================

  var nahravani = null;

  function navazMedailon(m) {
    if (!m || m.dataset.navazano) return;
    m.dataset.navazano = '1';

    function prepniNabidku() {
      Z.cvak('medailon');
      jdi(aktualni === 'nabidka' ? (predchoziModul || DOMOV) : 'nabidka');
      var cil = pohledy[aktualni];
      var novy = cil ? cil.querySelector('.dock .medallion') : null;
      if (novy && klavesnice) { try { novy.focus({ preventScroll: true }); } catch (err) {} }
    }

    m.addEventListener('click', prepniNabidku);
    m.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      prepniNabidku();
    });
  }

  // ============================================================
  // NAHRÁVÁNÍ NA STOLE
  //
  // Podržení medailonu spouštělo zápis a puštění ho ukládalo. Byla to
  // jediná cesta na obrazovku Capture, takže by s medailonem zmizela.
  // Řádek Record v patě seznamu ji nese dál a nese ji stejně: drž a mluv,
  // pusť a uloží se. Kdyby to bylo ťuknutí, změnila by se i obrazovka
  // pod ním, protože ta říká "Pusť a uloží se" a čeká na puštění.
  //
  // Klávesnice drží mezerníkem nebo Enterem. Držená klávesa se opakuje,
  // proto e.repeat: bez toho by se zápis spouštěl padesátkrát za vteřinu.
  // Puštění klávesy zápis uloží, stejně jako zvednutí prstu.
  //
  // Práh 420 ms tady není. U medailonu odděluje podržení od ťuknutí,
  // otočení a tažení, protože ten jeden knoflík nese čtyři gesta. Řádek
  // Record nese jedno jediné, takže se čekat nemá na co: zápis běží od
  // stisku a krátký stisk ukládá ukonciZapis sám, ten pod vteřinu otevře
  // psaní místo prázdné nahrávky.
  // ============================================================

  function navazHlasovyModul(b) {
    if (!b || b.dataset.hlasNavazano) return;
    b.dataset.hlasNavazano = '1';
    b.addEventListener('click', function () {
      if (nahravani) {
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', 'Start voice capture');
        ukonciZapis();
        return;
      }
      b.setAttribute('aria-pressed', 'true');
      b.setAttribute('aria-label', 'Stop and save voice capture');
      spustZapis();
    });
  }

  function navazNahravani(b) {
    if (!b || b.dataset.navazano) return;
    b.dataset.navazano = '1';
    b.style.touchAction = 'none';

    var drzi = false;

    // Puštění se poslouchá na okně, ne na tlačítku. Stisk totiž přepne
    // obrazovku na Capture a ta seznam modulů nemá, takže tlačítko,
    // kterým se drží, je v tu chvíli schované a žádnou další událost
    // by nedostalo. Zápis by se nikdy neuložil a běžel by pořád.
    function konec(e) {
      if (e && e.type === 'keyup' &&
          e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      pust();
    }

    function chyt() {
      if (drzi) return;
      drzi = true;
      b.classList.add('drzi');
      window.addEventListener('pointerup', konec, true);
      window.addEventListener('pointercancel', konec, true);
      window.addEventListener('keyup', konec, true);
      Z.cvak('medailon');
      spustZapis();
    }

    function pust() {
      if (!drzi) return;
      drzi = false;
      b.classList.remove('drzi');
      window.removeEventListener('pointerup', konec, true);
      window.removeEventListener('pointercancel', konec, true);
      window.removeEventListener('keyup', konec, true);
      ukonciZapis();
    }

    b.addEventListener('pointerdown', function (e) { e.preventDefault(); chyt(); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      if (e.repeat) return;   // držená klávesa se opakuje, zápis je jeden
      chyt();
    });
  }

  // ============================================================
  // SEZNAM MODULŮ Z KLÁVESNICE
  //
  // Dvacet jedna položek by bylo dvacet jedna zastávek tabulátoru a na
  // každé obrazovce by se přes ně muselo přejít, než se dojde k obsahu.
  // Seznam je proto jedna zastávka a uvnitř se chodí šipkami, jako se
  // chodí v každém svislém seznamu na stole: zastávku nese modul, na
  // kterém stojím, šipky posunou zaostření o položku, Home a End na
  // kraje. Enter a mezerník obslouží tlačítko samo.
  //
  // Šipky nahoru a dolů jinde v appce rolují plochu. Tady je bere
  // seznam, ale jen když v něm zaostření opravdu stojí, takže se
  // rolování nikde jinde nemění.
  //
  // Zaostření se po přepnutí obrazovky přestěhuje na tutéž položku nové
  // lišty. Každá obrazovka má vlastní kopii, stará se schová a prohlížeč
  // z ní zaostření sundá na tělo stránky, takže by se člověk po každém
  // kroku propadl na začátek dokumentu. Je to tentýž důvod, proč se
  // stěhuje zaostření medailonu na telefonu.
  // ============================================================

  function bokPolozky(el) {
    var dock = el ? el.closest('.dock') : null;
    return dock ? [].slice.call(dock.querySelectorAll('.bok-p')) : [];
  }

  /** Po přepnutí obrazovky posadí zaostření na stejně pořadovou položku
      lišty té nové. Volá se jen z klávesnice. */
  function zaostriBok(poradi) {
    var cil = pohledy[aktualni];
    var dock = cil ? cil.querySelector('.dock') : null;
    var p = dock ? dock.querySelectorAll('.bok-p') : [];
    var novy = p[Math.min(poradi, p.length - 1)];
    if (novy) { try { novy.focus(); } catch (e) {} }
  }

  document.addEventListener('keydown', function (e) {
    var b = e.target.closest ? e.target.closest('.bok-p') : null;
    if (!b) return;
    var vse = bokPolozky(b);
    var i = vse.indexOf(b);
    if (i < 0) return;

    var kam = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') kam = (i + 1) % vse.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') kam = (i - 1 + vse.length) % vse.length;
    else if (e.key === 'Home') kam = 0;
    else if (e.key === 'End') kam = vse.length - 1;
    if (kam < 0) return;

    e.preventDefault();
    Z.cvak('tik');
    try { vse[kam].focus(); } catch (err) {}
  });

  /** Skok mezi moduly po zubech, bez otevírání nabídky. */
  function skoc(smer) {
    var zapnute = MODULY().map(function (x) { return x.kam; });
    if (!zapnute.length) return;
    var i = zapnute.indexOf(aktualni);
    if (i < 0) i = 0;
    var kam = (i + smer + zapnute.length) % zapnute.length;
    Z.cvak('tik');
    jdi(zapnute[kam]);
    // Kotouč přeskočil přes konec seznamu zpátky na začátek. Je to
    // jediná hrana, kterou otáčení má, tak o ní medailon dá vědět
    // cuknutím, jako když páčka projede přes doraz.
    if ((smer > 0 && kam < i) || (smer < 0 && kam > i)) cukni();
  }

  // ============================================================
  // CAPTURE
  // Hlasovy modul se spousti vlastnim ovladacem. Prvni tuknuti nahravani
  // zapne, druhe ho ukonci a ulozi; launcher pracovist mikrofon neovlada.
  // ============================================================

  function spustZapis() {
    if (!pohledy.zapis || nahravani) return;
    if (aktualni !== 'zapis') jdi('zapis');
    var el = pohledy.zapis;
    var med = el.querySelector('.medallion');
    if (med) med.classList.add('nahrava');
    nahravani = { od: Date.now(), vlna: P.vlna(el.querySelector('[data-p="vlna"]')) };
    if (nahravani.vlna) nahravani.vlna.start(D.db.nastaveni.mikrofon === true);
  }

  function ukonciZapis() {
    if (!nahravani) { if (aktualni === 'zapis') zpetView(); return; }
    var vterin = Math.round((Date.now() - nahravani.od) / 1000);
    if (nahravani.vlna) nahravani.vlna.stop();
    var med = pohledy.zapis.querySelector('.medallion');
    if (med) med.classList.remove('nahrava');
    nahravani = null;

    if (vterin < 1) {
      // Moc krátké na řeč. Místo prázdné nahrávky se otevře psaní.
      zpetView();
      dialog('Capture', 'What should I remember', function (text) {
        if (!text) return;
        D.novyZapis(text, 'psaní');
        Z.cvak('cedule');
        rekni('V Inboxu');
        jdi('hromadka');
      });
      return;
    }
    D.novyZapis('Recording ' + vterin + ' s', 'hlas');
    Z.cvak('cedule');
    rekni('Saved, ' + vterin + ' s');
    jdi('hromadka');
  }

  // ============================================================
  // DOSAH KLÁVESNICE
  //
  // Na telefonu se do všeho ťuká prstem, takže bylo jedno, že řádek
  // seznamu je div a ne tlačítko. Na stole se chodí tabulátorem a div
  // se tabulátorem přeskočí, takže se na PC nedalo doklikat na zakázku,
  // na klienta ani na krytku smazání: klávesnice o nich nevěděla.
  //
  // Řeší se to dopsáním role a tabulátoru, ne přepsáním obrazovek na
  // tlačítka. Tlačítko má vlastní materiál (etalon.css) a z řádku
  // seznamu by udělalo předmět, což je proti pravidlu o jednom
  // vystouplém předmětu. Role říká, co to je, tabulátor kudy se tam
  // dojde, a vzhled zůstává rytina.
  //
  // Dopisuje se po každém kreslení, protože moduly obsah přepisují
  // celý (innerHTML) a s ním by atributy zmizely.
  //
  // Zaostření je vidět: obrys má etalon.css a je to jediné !important
  // v celém souboru, takže ho nemá co přebít.
  // ============================================================

  // Co reaguje na dotek. Rám i moduly značí ovládání těmihle atributy,
  // takže stačí jeden seznam na celou appku.
  var TAHATKA = '[data-go], [data-akce], [data-back], [role="button"][tabindex]';
  // Co už klávesnice umí samo. Tomu se role ani tabulátor nedopisuje,
  // jinak by se Enter obsloužil dvakrát.
  var VLASTNI = 'button, a[href], input, textarea, select, summary';
  // Co se dá zaostřit. Používá se při hledání, kam posadit zaostření
  // po přepnutí obrazovky.
  var OSTRE = 'button, a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])';

  function jeVlastni(el) {
    return !!(el && el.matches && el.matches(VLASTNI));
  }

  /** Zavřená zásuvka není vidět, ale v dokumentu je: je zaražená na
      nulovou výšku. Prstu to nevadí, ten se do ní netrefí. Tabulátoru
      vadí hodně: bez tohohle projde jedenáct řádků zavřené zásuvky,
      které nikdo nevidí.

      Vypnutá větev dokumentu se pořád kreslí, jen se do ní nedá
      stoupnout, takže se pohyb otevírání nemění ani o snímek.
      Prohlížeč bez inert zůstává tam, kde byl. */
  function kryty(koren) {
    if (!koren || !koren.querySelectorAll) return;
    var lze = 'inert' in HTMLElement.prototype;
    koren.querySelectorAll('.drawer').forEach(function (s) {
      var ven = s.classList.contains('ven');
      var obsah = s.querySelector('.obsah');
      var uchop = s.querySelector('.uchop');
      if (obsah && lze) obsah.inert = !ven;
      if (uchop) uchop.setAttribute('aria-expanded', ven ? 'true' : 'false');
    });
  }

  /** Dopíše roli a tabulátor všemu, co reaguje na dotek, ale není
      tlačítko. Volá se na obrazovku i na vysouvací plochu. */
  function dosah(koren) {
    if (!koren || !koren.querySelectorAll) return;
    koren.querySelectorAll(TAHATKA).forEach(function (el) {
      if (jeVlastni(el)) return;
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    });
    kryty(koren);
  }

  // Ovládá se zrovna klávesnice, nebo myš? Zaostření se po přepnutí
  // obrazovky přesazuje jen tomu, kdo chodí klávesnicí. Myši by skok
  // zaostření odrolovával seznam pod rukou a nikdo by nevěděl proč.
  var klavesnice = false;
  var KLAVESY = { Tab: 1, Enter: 1, ' ': 1, Escape: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Home: 1, End: 1 };

  document.addEventListener('keydown', function (e) {
    if (KLAVESY[e.key]) klavesnice = true;
  }, true);
  document.addEventListener('pointerdown', function () { klavesnice = false; }, true);

  /** První prvek na ploše, na který se dá stoupnout. */
  function prvniOstre(pohled) {
    var plocha = pohled && pohled.querySelector('.stage');
    if (!plocha) return null;
    var vse = plocha.querySelectorAll(OSTRE);
    for (var i = 0; i < vse.length; i++) {
      if (vse[i].offsetParent !== null) return vse[i];
    }
    return null;
  }

  /** Kam posadit zaostření po přepnutí obrazovky.

      Zpátky ze seznamu se vrací na řádek, ze kterého se odešlo, ne na
      začátek plochy. Bez toho stálo otevření třetí zakázky v seznamu
      tři tabulátory znovu a znovu, tedy přesně to chození tam a zpátky,
      kvůli kterému se detail chtěl vedle seznamu. Dopředu se zaostření
      posadí na první prvek obsahu, tedy na detailu na tlačítko zpět. */
  function usadZaostreni(cil, dozadu, zPohledu, zArg) {
    var kam = null;
    // Escape z Menu vraci fokus na ovladac, ktery stejnou cestu otevira.
    // Na telefonu je to launcher, na stole radek posledniho modulu.
    if (dozadu && zPohledu === 'nabidka') {
      kam = cil.querySelector('.menu-spoustec') ||
        (predchoziModul && cil.querySelector('.dock [data-go="' + predchoziModul + '"]'));
      if (kam && kam.offsetParent === null) kam = null;
    }
    if (!kam && dozadu && zPohledu && zArg) {
      try {
        kam = cil.querySelector('[data-go="' + zPohledu + '"][data-id="' + zArg + '"]');
      } catch (e) { kam = null; }
      if (kam && kam.offsetParent === null) kam = null;
    }
    if (!kam) kam = prvniOstre(cil);
    if (kam) { try { kam.focus(); } catch (e) {} }
  }

  // ============================================================
  // KLIKÁNÍ
  // ============================================================

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-back]');
    if (b) { e.preventDefault(); Z.cvak('guma'); zpetView(); return; }

    // Kde se to stalo. Zásuvka stojí na obrazovce, ale někdy taky na
    // vysouvací ploše, a přepočítat se musí ta správná.
    function kde(el) { return el.closest('.view, #plocha') || document; }

    var u = e.target.closest('.drawer > .uchop');
    if (u) {
      var zasuvka = u.parentNode;
      zasuvka.classList.toggle('ven');
      // Vysunutá zásuvka nepřijede s hotovým obsahem. Řádky na ni
      // dosednou po sobě, jak jede ven, stejně jako na vysouvací ploše.
      // Při zavírání se nehýbe nic, obsah jen zajede pod čelo.
      if (zasuvka.classList.contains('ven')) P.lamely(zasuvka.querySelector('.obsah'));
      kryty(kde(u));
      Z.cvak('mechanika');
      return;
    }

    // Sign out v nabídce účtu v boku (radekUctu). Obrazovky si své
    // data-akce obsluhují samy, lišta patří rámu.
    var od = e.target.closest('.dock .q-ucet [data-akce="odhlas"]');
    if (od) { e.preventDefault(); odhlasZBoku(); return; }

    var g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    Z.cvak(g.classList.contains('slot') ? 'kov' : 'guma');
    jdi(g.dataset.go, g.dataset.id);
  });

  // ============================================================
  // GESTA
  // Tažení od horní hrany otevře hledání, tažení dolů zavře plochu.
  //
  // OBĚ GESTA SE DO 30. SRPNA CHYTALA I TAM, KDE NEMĚLA, a byla to
  // vada, ne přísnost. Hledání startovalo na každý dotek v horních
  // devadesáti bodech, tedy i uprostřed odrolovaného seznamu: prst,
  // který chtěl seznam vrátit nahoru, místo toho otevřel Search.
  // Vysouvací plocha byla horší: dokud byla otevřená, brala si KAŽDÝ
  // dotek jako tažení desky dolů, takže se v ní nedal odrolovat obsah
  // ani o bod. Obojí má dnes stejnou podmínku: gesto rámu se chytá
  // jedině tehdy, když rolovací schránka pod prstem stojí na začátku
  // (scrollTop 0). Kdo roluje, roluje; kdo je na kraji, táhne.
  //
  // TOUCHCANCEL CHYBĚL ÚPLNĚ. Když gesto přerušil příchozí hovor nebo
  // systémové gesto iOS, touchend nepřišel a deska plachty zůstala
  // natrvalo posunutá o poslední naměřený rozdíl. Konec gesta je proto
  // jedna funkce a visí na obou událostech.
  //
  // KRESLÍ SE VE SNÍMKU, NE V UDÁLOSTI. touchmove chodí na iPhonu
  // hustěji než snímky, takže se transform přepisoval několikrát mezi
  // dvěma vykresleními a všechny zápisy kromě posledního byly práce
  // pro nic. Poloha se ukládá a zapisuje ji jeden requestAnimationFrame.
  // ============================================================

  var tah = null;
  var tahSnimek = 0;

  /** Rolovací schránka pod prstem, nebo nic. Bere se skutečné spočtené
      chování, ne seznam tříd: schránek je v appce víc druhů (plocha
      obrazovky, tělo plachty, katalog, paleta) a seznam by za nimi
      zaostával. Hledá se jen do rámu obrazovky, dál nemá smysl jít. */
  function schrankaPod(el) {
    for (var u = el; u && u !== document.body; u = u.parentElement) {
      if (u.nodeType !== 1) continue;
      var pretok = getComputedStyle(u).overflowY;
      if (pretok === 'auto' || pretok === 'scroll') return u;
    }
    return null;
  }

  /** Stojí schránka pod prstem na horním kraji? Bez schránky ano,
      protože pak není co rolovat a gesto rámu nikomu nic nebere. */
  function naKraji(el) {
    var s = schrankaPod(el);
    return !s || s.scrollTop <= 0;
  }

  document.addEventListener('touchstart', function (e) {
    var y = e.touches[0].clientY;
    var cil = e.target;
    tah = null;
    if (plocha && plocha.classList.contains('on')) {
      if (naKraji(cil)) tah = { y0: y, druh: 'plocha', dy: 0 };
    } else if (y < 90 && aktualni !== 'hledani' && naKraji(cil)) {
      tah = { y0: y, druh: 'hledani', dy: 0 };
    }
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!tah || tah.druh !== 'plocha') return;
    var dy = e.touches[0].clientY - tah.y0;
    // Rychlost prstu v bodech za ms z posledních dvou událostí; kladná
    // dolů. Bere ji dojezd pružinou po puštění (dojedPlochu).
    if (tah.t) {
      var dt = e.timeStamp - tah.t;
      if (dt > 0) tah.v = (dy - tah.dy) / dt;
    }
    tah.t = e.timeStamp;
    tah.dy = dy;
    if (tahSnimek) return;
    tahSnimek = requestAnimationFrame(function () {
      tahSnimek = 0;
      if (!tah || tah.druh !== 'plocha') return;
      plocha.style.transform = tah.dy > 0 ? 'translate3d(0,' + tah.dy + 'px,0)' : '';
    });
  }, { passive: true });

  function tahKonec(e) {
    if (!tah) return;
    var dy = e.changedTouches && e.changedTouches[0]
      ? e.changedTouches[0].clientY - tah.y0
      : tah.dy;
    var druh = tah.druh;
    var rychlost = tah.v || 0;
    tah = null;
    if (tahSnimek) { cancelAnimationFrame(tahSnimek); tahSnimek = 0; }
    if (druh === 'hledani' && dy > 70) { Z.cvak('mechanika'); jdi('hledani'); }
    if (druh === 'plocha') dojedPlochu(dy, rychlost, dy > 90 || (rychlost > 0.6 && dy > 24));
  }

  /** Doba, za kterou pružina f dosedne: první čas, od kterého už zůstává
      do 0,004 od cíle (krok 10 ms), strop 420 ms podle doktríny. */
  function dobaPruziny(f) {
    var t = 420;
    while (t > 120 && Math.abs(1 - f(t - 10)) < 0.004) t -= 10;
    return t;
  }

  /** Puštěná plachta dojede pružinou z rychlosti prstu (vlna 15,
      motion.dev spring s velocity, Motion 12.23; P.pruzina(k, c, m, v0)
      a P.telo(f, ms) v pohyb.js, oddíl PRUŽINY). Tuhost 490 a tlumení 36
      je pružina plachty z pohyb.css (--pruzina-plachta, 340 ms, překmit
      1,2 %), jen s počáteční rychlostí: rychle puštěná deska pokračuje
      ve své rychlosti a dosedne dřív, líně puštěná dojede jako dnes.
      v0 je podíl zbývající dráhy za ms, kladný k cíli. Zavírá se nad
      90 body dráhy nebo švihem nad 0,6 bodu za ms po aspoň 24 bodech
      (kratší dráha je klepnutí, ne tah). Cvaknutí až po dojezdu
      (a.finished), ne při puštění: zvuk patří dosednutí. Bez P.pruzina
      se zavírá střihem jako dřív. */
  function dojedPlochu(dy, v, zavrit) {
    var umi = typeof P.pruzina === 'function' && typeof P.telo === 'function' && !!plocha.animate;
    var cil = zavrit ? plocha.offsetHeight : 0;
    var draha = Math.abs(cil - dy);
    if (!umi || dy <= 0 || draha < 2) {
      plocha.style.transform = '';
      if (zavrit) { Z.cvak('guma'); zavriPlochu(); }
      return;
    }
    var v0 = (zavrit ? v : -v) / draha;
    var f = P.pruzina(490, 36, 1, v0);
    var ms = dobaPruziny(f);
    plocha.style.transform = '';
    var a = plocha.animate(
      [{ transform: 'translate3d(0,' + dy.toFixed(1) + 'px,0)' },
       { transform: 'translate3d(0,' + cil + 'px,0)' }],
      { duration: ms, easing: P.telo(f, ms), fill: 'forwards' });
    a.finished.then(function () {
      if (zavrit) {
        // Deska už je dole; on se sundá bez přechodu, aby zajíždění
        // z pohyb.css nejelo podruhé z místa, kde deska stojí.
        plocha.style.transition = 'none';
        zavriPlochu();
        Z.cvak('guma');
        a.cancel();
        void plocha.offsetWidth;
        plocha.style.transition = '';
      } else {
        a.cancel();
      }
    }, function () { plocha.style.transform = ''; });
  }

  document.addEventListener('touchend', tahKonec, { passive: true });
  document.addEventListener('touchcancel', tahKonec, { passive: true });

  // ============================================================
  // ZÁMEK DESKY. Poslední vrstva pod tím, co drží app.css.
  //
  // David 30. srpna: "na mobilu aby nebylo mozne pohybovat prstem
  // obrazovku". Styl už appku připíchl na displej (app.css, oddíl
  // ZAMČENÁ DESKA), tohle je pojistka pro případy, kdy Safari tažení
  // chytí i tak.
  //
  // PŘIBLÍŽENÍ UŽ TADY NEZAKAZUJE. Dřív tohle místo mělo ještě dvě
  // větve, `if (e.touches.length > 1) { e.preventDefault(); return; }`
  // a posluchače na gesturestart, gesturechange a gestureend. Ty
  // blokovaly štípnutí dvěma prsty a dvojité ťuknutí, protože Safari
  // řeší zoom vlastní řadou událostí mimo dotykový model. Šlo tedy
  // o čtvrtou a pátou vrstvu, která nedělala nic jiného než to, že
  // bránila zvětšit text, což HIG vyžaduje nechat člověku (brána
  // accessibility to dnes měří). Kdyby zůstaly, brána by hlásila
  // zelenou, přiblížení by ale pořád nešlo, a to je přesně ta tichá
  // lež, kterou tato poznámka zaznamenává.
  //
  // PASSIVE: FALSE JE TU PODMÍNKA, NE VOLBA. Safari od iOS 11.3
  // registruje touchstart a touchmove na dokumentu jako pasivní, a
  // v pasivním posluchači preventDefault nedělá nic; prohlížeč na to
  // v konzoli i upozorní. Proto se to říká výslovně.
  //
  // ROLOVÁNÍ SE NESMÍ ZABÍT. Zahazuje se jedině tažení, které nezačalo
  // v žádné rolovací schránce, tedy tažení samotné desky. Uvnitř
  // seznamu, plachty nebo katalogu se dotek nechává být, a je jich
  // tam .stage, plachta i katalog, takže vnitřní posun zůstává.
  // ============================================================
  // Počet prstů tu není jen detail. Jedno prsto znamená tah, a ten se
  // zahazuje podle pravidla níže. Dva prsty nebo víc znamenají gesto
  // přiblížení, a to se nechá projít, protože brána accessibility
  // vyžaduje, aby dvouprstý touchmove nebyl zrušený (viz její druhý
  // test). Tato větev tedy přiblížení nezakazuje, naopak mu nechává
  // cestu, a je to táž podmínka, kterou tu předtím hlídala větev
  // `if (e.touches.length > 1) { e.preventDefault(); return; }` jen
  // s opačným znaménkem: ta bránila, tahle propouští.
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1) return;
    if (!schrankaPod(e.target)) e.preventDefault();
  }, { passive: false });

  // Klávesnice. Na telefonu se neuplatní, na stole se jí chodí všude.
  document.addEventListener('keydown', function (e) {
    // V psacím poli patří klávesy poli, jinak by se lomítko nedalo
    // napsat a šipky by místo kurzoru přepínaly modul. Escape je
    // výjimka: vysouvací plocha zaostřuje rovnou do pole, takže by se
    // bez něj deska, na které se píše, nedala klávesnicí zavřít vůbec.
    if (e.target.matches('input, textarea, select')) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (plocha && plocha.classList.contains('on')) zavriPlochu();
      else e.target.blur();
      return;
    }

    // Enter a mezerník na rytém ovládání. Tlačítko si klávesu obslouží
    // samo, tomuhle ji musí obsloužit rám: je to div s dopsanou rolí,
    // ne tlačítko, viz oddíl Dosah klávesnice. Mezerník se musí zastavit,
    // jinak by kromě stisku ještě odrolil plochu o obrazovku dolů.
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      var t = e.target.closest ? e.target.closest(TAHATKA) : null;
      if (t && !jeVlastni(t)) { e.preventDefault(); t.click(); return; }
    }

    if (e.key === 'Escape') { if (plocha && plocha.classList.contains('on')) zavriPlochu(); else zpetView(); return; }

    // Přes vysunutou desku se nepřepíná obrazovka. Rozhodnutí, kvůli
    // kterému se deska vysunula, se má dodělat nebo zrušit, ne opustit
    // šipkou: opuštěná deska by zůstala ležet přes jinou obrazovku.
    if (plocha && plocha.classList.contains('on')) return;

    if (e.key === 'ArrowRight') skoc(1);
    if (e.key === 'ArrowLeft') skoc(-1);
    if (e.key === '/') { e.preventDefault(); jdi('hledani'); }

    // Zkratky. Jen na stole, protože na telefonu není klávesnice a znak
    // by se stejně nedal napsat jinam než do pole, ze kterého se sem
    // nedojde. Písmeno bez modifikátoru je na stole zvyk, ne vynález,
    // a modifikátory se schválně nepoužívají: appka žádnou nezabírá,
    // takže by jen přidaly druhý prst k jednomu úkonu.
    //
    // Tři zkratky, ne třicet. Vedou na tři místa, která na stole ztratila
    // gesto medailonu, a víc jich není: seznam modulů je pořád vidět
    // a ťuknutí do něj je kratší cesta než hledání v tabulce zkratek.
    // Číslice míří do seznamu, tedy tam, kde ten modul opravdu stojí.
    if (!naStole() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'm') { e.preventDefault(); jdi('nabidka'); return; }
    if (e.key === 'a') { e.preventDefault(); jdi('ukony'); return; }
    if (e.key >= '1' && e.key <= '9') {
      var zap = MODULY().filter(function (x) {
        return D.db.nastaveni.vypnute.indexOf(x.jm) < 0;
      });
      var m = zap[Number(e.key) - 1];
      if (!m) return;
      e.preventDefault();
      Z.cvak('kov');
      jdi(m.kam);
    }
  });

  // ============================================================
  // SKIN A REŽIMY
  // ============================================================

  // Brána stavových animací přepínače skinu. Kotouč se sluncem a měsícem
  // má klíčové snímky (squash na cestě drážkou, viz etalon.css) a ty by
  // se pustily i při prvním vykreslení obrazovky: selektor by seděl
  // a páčka by cvakla naprázdno. Třída se proto nasazuje až na dobu
  // skutečného přehození a časovač ji po dojezdu vždycky uklidí, takže
  // vůči projdi.js nemůže žádná animace zůstat viset.
  var prehozCasovac = null;
  function ohlasPrehoz() {
    document.body.classList.add('skin-prehoz');
    clearTimeout(prehozCasovac);
    prehozCasovac = setTimeout(function () {
      document.body.classList.remove('skin-prehoz');
    }, 700);
  }

  /** Ruční přebití skinu. Jen zapíše volbu a nechá nastavRezimy nasadit
      třídu i barvu lišty prohlížeče. Dřív metu přepisovala tahle funkce
      sama, jenže návrat pod systém chodí mimo ni, takže po ruční Noci
      a návratu pod světlý systém zůstávala lišta tmavá. */
  function skin(s) {
    ohlasPrehoz();
    D.nastav('skin', s);
    nastavRezimy();
    // Zápis výš zavolal posluchače ještě nad starou třídou na body,
    // takže se páčky a popisek Den a Noc v patě kreslily o krok pozadu.
    // Až teď je třída nasazená a kreslí se pravda.
    prekresli();
  }

  function nastavRezimy() {
    var n = D.db.nastaveni;
    // Kuze se ridi TRIDOU, takze se tridy musi nejdrive SUNOUT, jinak
    // vypnuty prepinac nic neudela a trida zustane viset. Do 27. zari 2026
    // to tady nebylo a plochy slo bezpodminecne, takze nebylo co vypnout.

    // Kazda trida se pise JEDnou. Az do 2. rijna 2026 tu stalo "pise se
    // dvakrat, rucne pres className", aby slyselo selektor
    // `body.skin-den.skin-den`. To nefungovalo a fungovat nemohlo: trida
    // je SADA, takze parser zdvojenej tridy nechá jen jednu. Selektory
    // se opravily na `html body.skin-den`, ktery sedi vsude. Viz D57.
    document.body.classList.remove('skin-den', 'skin-noc', 'liquid');
    if (n.skin === 'skin-den' || n.skin === 'skin-noc') {
      document.body.classList.add(n.skin);
    } else {
      var tma = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.body.classList.add(tma ? 'skin-noc' : 'skin-den');
    }
    // Barva lišty prohlížeče jde podle skutečně nasazené třídy, ne podle
    // toho, kdo o skinu rozhodl. Jedno místo pravdy pro ruční přebití
    // i pro návrat pod systém.
    // D12: neumorfismus je zaklad a Liquid Glass je druha volitelna vrstva.
    // Trida plochy se proto nemuze ridit starou hodnotou ulozenou v zarizeni:
    // pri plochy=false mela na 3008px .console-layout 564px misto 2664px,
    // hlavni sloupec 196px misto 1938px a selektory .plochy.liquid neplatily.
    // Plochy zustavaji zaklad; samostatny prepinac ridi jen n.liquid.
    // OBSAHOVA VRSTVA UZ MATERIAL NENI SKLO: od 29. zari 2026 nesou karty,
    // seznamy, tabulky a prekryvy standardni materialy --mat-* (viz
    // preview/neu.css a preview/design-system.css), takze obsah neni
    // skleneny ani reliefni. ZDE SE MENI TRIDY NA TELE: vyse se zahodila
    // skin-den, skin-noc i liquid a zpet se nasadi jen ta, ktera plati,
    // plus liquid podle volby. Material samotny se nemeni, plochy stale
    // jde bezpodminecne. Prepnout to je az samostatny krok
    // (docs/apple-plans/01-materials.md, krok 10 a 11) a ma vlastni mereni.
    if (n.liquid) document.body.classList.add('liquid');
    var meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) {
      meta.setAttribute('content',
        getComputedStyle(document.body).getPropertyValue('--page').trim());
    }
    Z.nastavZvuk(n.zvuk);
    if (n.svetlo !== false) P.svetlo(true);
  }

  // Živé sledování systému. Bez posluchače se auto vyhodnotilo jen při
  // volání nastavRezimy, tedy při startu a importu, takže západ slunce
  // appka za běhu nechytila. Ptá se matchMedia se stejným vzorem jako
  // STUL výš; addListener je povinný fallback pro starší WebKit, bez
  // něj by živé přepínání na části zařízení mlčky nefungovalo.
  var TMA = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (TMA) {
    var tmaZmena = function () {
      var s = D.db.nastaveni.skin;
      // Ruční poloha je zámek, systém se poslouchá jen v auto.
      if (s === 'skin-den' || s === 'skin-noc') return;
      nastavRezimy();
      // Popisek Den a Noc v patě boku i páčky na obrazovkách nesou stav,
      // tak se překreslí všechno, co je zrovna vidět.
      prekresli();
    };
    if (TMA.addEventListener) TMA.addEventListener('change', tmaZmena);
    else if (TMA.addListener) TMA.addListener(tmaZmena);
  }

  /** Návrat pod systém z paty boku. Táž mechanika, jakou má ťuknutí na
      popisek v Settings (50-system.js, skinPodleSystemu): žádný nový
      stav, jen se smaže ruční zámek a režimy se vyhodnotí znovu. */
  function skinPodSystem() {
    var s = D.db.nastaveni.skin;
    if (s !== 'skin-den' && s !== 'skin-noc') { rekni('Skin already follows the system'); return; }
    D.nastav('skin', 'auto');
    nastavRezimy();
    // Stejný důvod jako ve skin(): posluchači zápisu kreslili nad
    // starou třídou.
    prekresli();
    Z.cvak('kov');
    rekni('Skin follows the system');
  }

  /** Řádek Skin v patě boku. Ťuknutí je ruční přebití proti tomu, co je
      zrovna nasazené, podržení (420 ms, jedna délka držení v celé appce)
      vrátí skin pod systém. Čte se třída na body a píše přes skin(),
      tedy stejnou jedinou cestou jako páčka v Settings, takže popisky
      nikde nelžou. Jako Record nevede na obrazovku, děje se na místě. */
  function navazSkin(b) {
    if (!b || b.dataset.navazano) return;
    b.dataset.navazano = '1';
    var casovac = null;
    var drzeno = false;
    function pust() { clearTimeout(casovac); }
    b.addEventListener('pointerdown', function () {
      drzeno = false;
      pust();
      casovac = setTimeout(function () {
        drzeno = true;
        skinPodSystem();
      }, 420);
    });
    b.addEventListener('pointerup', pust);
    b.addEventListener('pointercancel', pust);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function (e) {
      // Podržení končí puštěním a to přijde ještě jako kliknutí. Kdyby
      // prošlo, hned by zase zamklo skin, který se právě odemkl.
      if (drzeno) { drzeno = false; e.preventDefault(); e.stopPropagation(); return; }
      var slo = D.db.nastaveni.skin !== 'skin-den' && D.db.nastaveni.skin !== 'skin-noc';
      skin(document.body.classList.contains('skin-noc') ? 'skin-den' : 'skin-noc');
      Z.cvak('kov');
      if (slo) rekni('Skin set by hand, hold to put it back');
    });
  }

  // ============================================================
  // OFFLINE
  // Appka funguje bez signálu celá, protože data jsou v telefonu.
  // Ven se chodí jen pro import z Fakturoidu, takže se stav sítě
  // hlásí jen tam, kde na něm záleží.
  // ============================================================

  function sitStav() {
    document.body.classList.toggle('offline', navigator.onLine === false);
  }
  window.addEventListener('online', function () { sitStav(); rekni('Back online'); });
  window.addEventListener('offline', function () { sitStav(); rekni('No signal, changes wait for the database'); });

  // ============================================================
  // NÁLEZY ZVENKU
  // Hunter na Raspberry Pi publikuje do li_leads.data.hunter v Supabase.
  // Čte se synchronizovaná databáze, ne zastaralý soubor z posledního deploye.
  // Text od agenta zůstává nedůvěryhodný; projekce pro Radar a Runway
  // zachovává kontrolu odkazů, lhůt, délky textu a nejvýš pět nálezů.
  // ============================================================

  // Rozpracované oslovení patří do Leads. Radar ukazuje nejvýš pět nálezů.
  var ZVENKU_STROP = 5;
  // Po 30 dnech varujeme; po 90 dnech nález opustí Radar, ne databázi.
  var ZVENKU_STARI = 30;
  // Datum posledního nálezu se drží i po archivaci, není to měřidlo běhu.
  var ZVENKU_ARCHIV = 90;
  var ZVENKU_CEKANI = 6000;   // ms, pak se to vzdá, protože nikdo nečeká
  var ZVENKU_TEXT = 220;      // znaků, nález je věta, ne článek
  var ZVENKU_BAJTU = 262144;

  var zvenku = [];
  var zvenkuKdy = '';

  /** Text z cizího souboru. Ostrouhá se na délku věty a vypadnou z něj
      znaky, kterými by šlo otevřít značku nebo vyskočit z atributu.
      Moduly skládají HTML spojováním řetězců, takže tohle je poslední
      místo, kde se to dá uhlídat na jednom místě, a nález je věta,
      lomená závorka v ní nemá co dělat. */
  function zvenkuText(x) {
    if (typeof x !== 'string') return '';
    return x.replace(/[\u0000-\u001f\u007f<>"]/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, ZVENKU_TEXT);
  }

  /** Odkaz projde jen jako https. Cokoli jiného, hlavně javascript: a
      data:, je v souboru psaném agentem spíš útok než překlep. */
  function zvenkuOdkaz(x) {
    if (typeof x !== 'string' || !/^https:\/\/[^\s"'<>]+$/.test(x)) return '';
    return x.slice(0, 300);
  }

  /** Den ve tvaru YYYY-MM-DD, jinak prázdno. Řetězec stačí, protože se
      takhle zapsaná data dají porovnávat přímo a nehrozí u toho posun
      o časové pásmo, na kterém by se dalo zmýlit o den. */
  function zvenkuDen(x) {
    return (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) ? x : '';
  }

  /** Bezpečná projekce nálezů pro obrazovky, spolu s datem posledního nálezu. */
  function zvenkuZpracuj(d) {
    var prazdno = { vzniklo: '', nalezy: [] };
    if (!d || typeof d !== 'object') return prazdno;

    var vzniklo = zvenkuDen(d.vzniklo);
    var dnesek = D.den(D.dnes());
    if (!vzniklo) return prazdno;

    // Nad archivem se vrací datum bez nálezů. Obrazovka pak řekne, jak
    // starý ten soubor je, místo aby tvrdila, že se nic neblíží. Do
    // téhle změny se tady vracelo prázdno už po třiceti dnech a s ním
    // se ztratilo i datum, tedy jediné, čím se ten stav dal vysvětlit.
    if (vzniklo < D.den(D.posun(D.dnes(), -ZVENKU_ARCHIV))) {
      return { vzniklo: vzniklo, nalezy: [] };
    }

    var seznam = Array.isArray(d.nalezy) ? d.nalezy : [];
    var videne = {};
    var ven = [];
    for (var i = 0; i < seznam.length && ven.length < ZVENKU_STROP; i++) {
      var n = seznam[i];
      if (!n || typeof n !== 'object') continue;
      var id = zvenkuText(n.id);
      var nadpis = zvenkuText(n.nadpis);
      var platiDo = zvenkuDen(n.do);
      // Bez id by nešlo nález odlišit a bez nadpisu není co napsat na řádek.
      if (!id || !nadpis || videne[id]) continue;
      // Lhůta smí chybět, zdroj ji nemá vždycky (v hunter/schema.json je
      // do: null). Prázdno je poctivější než vymyšlené datum a že takový
      // nález nebude viset navždycky, hlídá stáří celého souboru výš.
      if (platiDo && platiDo < dnesek) continue;
      var castka = Math.round(Number(n.castka));
      videne[id] = true;
      ven.push({
        id: id,
        nadpis: nadpis,
        veta: zvenkuText(n.veta),
        // Nula je poctivější než smyšlené číslo. Zakázky malého rozsahu
        // se nezveřejňují s cenou, takže ta nula bude běžná. Miliardová
        // částka je taky nula: to není nález, to je špatně přečtený řádek.
        castka: (isFinite(castka) && castka > 0 && castka < 1e9) ? castka : 0,
        zdroj: zvenkuText(n.zdroj),
        url: zvenkuOdkaz(n.url),
        do: platiDo
      });
    }
    return { vzniklo: vzniklo, nalezy: ven };
  }

  function zvenkuNacti() {
    var leady = D.db.li_leads || {};
    var nalezy = [], kdy = '';
    var archiv = D.den(D.posun(D.dnes(), -ZVENKU_ARCHIV));
    for (var id in leady) {
      if (!Object.prototype.hasOwnProperty.call(leady, id)) continue;
      var lead = leady[id];
      if (!lead || lead.deleted_at) continue;
      var h = lead.data && lead.data.hunter;
      if (!h || typeof h !== 'object') continue;
      var den = zvenkuDen(h.observed_at);
      if (!den) continue;
      if (den > kdy) kdy = den;
      if (lead.stage === 'CLOSED' || den < archiv) continue;
      nalezy.push(h);
    }
    nalezy.sort(function (a, b) {
      return b.observed_at.localeCompare(a.observed_at) ||
        String(a.source_id || '').localeCompare(String(b.source_id || ''));
    });
    var novy = zvenkuZpracuj({
      vzniklo: kdy,
      nalezy: nalezy.map(function (h) {
        return { id: h.source_id, nadpis: h.nadpis, veta: h.veta, castka: h.castka,
          zdroj: h.source, url: h.source_url, do: h.do };
      })
    });
    zvenku = novy.nalezy;
    zvenkuKdy = novy.vzniklo;
  }

  // ============================================================
  // ČINNOST Z GITHUBU
  //
  // Druhý čtenář zvenku, zamčený stejně jako ten na nálezy. Postup je
  // opsaný od Lovce, viz docs/15-rozdelovnik-reporty-github.md: práce
  // v GitHub Actions sbírá, appka jen čte statický soubor ze stejného
  // původu, jedním směrem dovnitř. Appka nedostane žádný token a na
  // GitHub API nesahá.
  //
  // Chybějící soubor NENÍ chyba. Bez něj appka běží dál, jen bez
  // činnosti z GitHubu, a nikde se to nehlásí: prázdno je stav.
  //
  // Tvar, který se čte (/tym.json), klíč po klíči v tym/README.md:
  //   { verze: 1, vzniklo: 'YYYY-MM-DD', od: 'YYYY-MM-DD', dnu: 34,
  //     repa:   [ { repo, stav, commitu, pridano, ubrano, pr, prSloucenych,
  //                 prZavrenych, revizi, issues, issuesZavrenych, lidi, kdy } ],
  //     lide:   [ { gh, commitu, dnuPrace, pridano, ubrano, souboru, pr,
  //                 prSloucenych, prZavrenych, revizi, issues, issuesZavrenych,
  //                 vetev, repo, kdy,
  //                 tydny: [ { od, commitu, dnu, pridano, ubrano } ],
  //                 repa:  [ { repo, commitu, pridano, ubrano, kdy } ] } ],
  //     tydny:  [ { od, commitu, pridano, ubrano, lidi } ],
  //     pr:     [ { id, nadpis, kdo, revize, revizi, dnu, pridano, ubrano,
  //                 souboru, repo, url } ],
  //     sloucene: [ { id, nadpis, kdo, kdy, dnu, revizi, pridano, ubrano,
  //                 souboru, repo, url } ],
  //     issues: [ { id, nadpis, kdo, dnu, repo, url } ] }
  //
  // Člověk se s profilem spojí přes nepovinné pole gh v nastaveni.lide,
  // na to je v data.js clovekPodleGh(). Kdo gh nemá, v téhle části
  // nefiguruje, a to je v pořádku.
  //
  // Do souboru jde souhrn a odkaz, nikdy obsah commitů, diffy ani texty
  // issues. Co přesto přijde, je cizí text: umyje se, ostrouhá na délku
  // řádku a na obrazovku patří jako textContent, nikdy jako innerHTML
  // a nikdy jako pokyn. Odkaz projde jen jako https.
  //
  // Obrazovka si to bere přes window.Etalon.zvenku.tym(). Vždycky je to
  // objekt se všemi klíči, klidně prázdný, takže se nikdo nemusí ptát,
  // jestli se to stihlo načíst.
  // ============================================================

  var TYM_KDE = '/tym.json';
  // Práce venku běží každou hodinu a po každém push. Týden starý soubor
  // proto není zásoba, je to důkaz, že se venku něco zaseklo, a tvrdit,
  // že na tom někdo pořád dělá, by byla lež o cizí práci.
  var TYM_STARI = 7;
  var TYM_LIDI = 24;      // sloupců v tabulce, víc se stejně nevejde
  var TYM_STROP = 20;     // pull requestů a issues do seznamu
  var TYM_TEXT = 120;     // znaků, nadpis je řádek, ne článek
  // Stropy na počty jdou po polích a zrcadlí tym/schema.json, protože
  // jedno společné číslo by lhalo dvakrát naráz: řádky by useklo (těch
  // je poctivě víc než čehokoli jiného) a pokažený počet by pustilo
  // tam, kam nepatří. Pokažený běh venku nesmí psát miliony, číslo
  // z venku se kreslí na mém displeji.
  var TYM_POCET = 99999;    // commity, PR, revize, issues, soubory a stáří ve dnech
  var TYM_RADKY = 9999999;  // přidané a ubrané řádky
  var TYM_LIDI_MAX = 999;   // lidí v týdnu a v repozitáři
  var TYM_REPA = 8;         // repozitářů v rozpadu
  var TYM_TYDNU = 26;       // týdnů v rozpadu
  // Okno, za které se venku počítaly commity, ve dnech. NENÍ to počet
  // věcí, je to popis období, a tvar souboru (tym/schema.json) ho drží
  // nejvýš na 182 dnech: nejdelší okno, které sběr pustí, plus posun
  // začátku na neděli. Kdyby se sem pustil TYM_POCET, napsala by
  // obrazovka "commitů, 99999 dní", tedy období, které nikdo nikdy
  // neměřil.
  var TYM_DNU = 182;

  var tym = null;
  var tymBezi = false;

  /** Počet z cizího souboru. Záporné, nečíslo i nesmyslně velké padá na
      nulu nebo na strop svého pole: číslo z venku se kreslí na mém
      displeji a musí se dát srovnat, ne přetéct přes něj. Useknuté
      číslo se rovná přesně stropu a součty pak sedět nemusí, viz
      pravidlo 4 v tym/README.md: čtečka jen usekává, nedopočítává. */
  function tymCislo(x, strop) {
    var n = Math.round(Number(x));
    if (!isFinite(n) || n <= 0) return 0;
    return Math.min(n, strop);
  }

  /** Délka období ve dnech: okno souboru, dny práce člověka, dny týdne.
      Mimo rozsah, který dovolí tym/schema.json, se vrací nula, tedy
      "období se neví", a ne useknutý strop: useknutím by z pokaženého
      běhu venku vznikl údaj o období, které nikdo neměřil, a obrazovka
      by ho napsala k číslu jako fakt. Nula je stav, se kterým obrazovky
      počítají, a znamená, že se období prostě nenapíše a nic se s ním
      nesrovnává. */
  function tymDnu(x, strop) {
    var n = Math.round(Number(x));
    if (!isFinite(n) || n < 1 || n > strop) return 0;
    return n;
  }

  /** Stav čtení repozitáře, jen tři slova ze schématu. Cokoli jiného je
      neznámý stav a volající celý řádek zahodí, protože bez stavu se
      nedá vyložit nula: nedělo se nic, statistika se teprve počítá,
      nebo se na repozitář nedosáhlo (tři významy nuly, tym/README.md). */
  function tymStav(x) {
    return (x === 'ok' || x === 'bezStatistiky' || x === 'chybi') ? x : '';
  }

  /** Přihlašovací jméno na GitHubu. Písmena, číslice a spojovník, nejvýš
      39 znaků, tedy přesně to, co GitHub jako jméno dovolí. */
  function tymJmeno(x) {
    if (typeof x !== 'string') return '';
    return x.replace(/[^A-Za-z0-9-]/g, '').slice(0, 39);
  }

  /** Repozitář ve tvaru vlastník/jméno, jinak prázdno. */
  function tymRepo(x) {
    if (typeof x !== 'string') return '';
    return /^[A-Za-z0-9._-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(x) ? x : '';
  }

  /** Jméno větve. Je to odpověď na otázku, na čem kdo dělá, takže se
      kreslí, ale je to pořád cizí řetězec: projde jen to, z čeho se
      jméno větve skládá. */
  function tymVetev(x) {
    if (typeof x !== 'string') return '';
    return x.replace(/[^A-Za-z0-9._/-]/g, '').slice(0, 80);
  }

  /** Nadpis pull requestu nebo issue. Stejná myčka jako u nálezů, jen
      kratší: tohle je řádek v tabulce, ne věta o zakázce. */
  function tymText(x) {
    return zvenkuText(x).slice(0, TYM_TEXT);
  }

  function tymZpracuj(d) {
    if (!d || typeof d !== 'object') return null;
    // Neznámá verze znamená jiný tvar. Hádat ho je horší než mlčet.
    if (Number(d.verze || 1) > 1) return null;

    var vzniklo = zvenkuDen(d.vzniklo);
    if (!vzniklo || vzniklo < D.den(D.posun(D.dnes(), -TYM_STARI))) return null;

    // Okno souboru. Je to období, ne počet, viz tymDnu(), a čte se
    // napřed, protože dny práce člověka se s ním níž porovnávají.
    var okno = tymDnu(d.dnu, TYM_DNU);

    /** Rozpad po týdnech, stejný tvar u týmu i u člověka: tým má navíc
        lidi, člověk dny. Týden bez neděle od se zahodí celý, protože
        sloupec, o kterém se neví, kdy stojí, se nedá kreslit. */
    function tydny(zdroj, sLidmi) {
      var pole = Array.isArray(zdroj) ? zdroj : [];
      var out = [];
      for (var i = 0; i < pole.length && out.length < TYM_TYDNU; i++) {
        var t = pole[i];
        if (!t || typeof t !== 'object') continue;
        var od = zvenkuDen(t.od);
        if (!od) continue;
        var radek = {
          od: od,
          commitu: tymCislo(t.commitu, TYM_POCET),
          pridano: tymCislo(t.pridano, TYM_RADKY),
          ubrano: tymCislo(t.ubrano, TYM_RADKY)
        };
        // Dny v týdnu jsou období: víc než sedm jich týden nemá a mimo
        // rozsah se neví, ne useká.
        if (sLidmi) radek.lidi = tymCislo(t.lidi, TYM_LIDI_MAX);
        else radek.dnu = tymDnu(t.dnu, 7);
        out.push(radek);
      }
      return out;
    }

    /** Rozpad po repozitářích. Týmový nese i stav a počty kolem PR a
        issues, u člověka jsou jen commity a řádky. Řádek bez repozitáře
        se nemá jak jmenovat a týmový řádek bez platného stavu se zahodí
        celý: bez stavu se nedá vyložit nula, viz tymStav(). */
    function repa(zdroj, seStavem) {
      var pole = Array.isArray(zdroj) ? zdroj : [];
      var out = [];
      for (var i = 0; i < pole.length && out.length < TYM_REPA; i++) {
        var r = pole[i];
        if (!r || typeof r !== 'object') continue;
        var repo = tymRepo(r.repo);
        if (!repo) continue;
        var radek = {
          repo: repo,
          commitu: tymCislo(r.commitu, TYM_POCET),
          pridano: tymCislo(r.pridano, TYM_RADKY),
          ubrano: tymCislo(r.ubrano, TYM_RADKY),
          kdy: zvenkuDen(r.kdy)
        };
        if (seStavem) {
          var stav = tymStav(r.stav);
          if (!stav) continue;
          radek.stav = stav;
          radek.pr = tymCislo(r.pr, TYM_POCET);
          radek.prSloucenych = tymCislo(r.prSloucenych, TYM_POCET);
          radek.prZavrenych = tymCislo(r.prZavrenych, TYM_POCET);
          radek.revizi = tymCislo(r.revizi, TYM_POCET);
          radek.issues = tymCislo(r.issues, TYM_POCET);
          radek.issuesZavrenych = tymCislo(r.issuesZavrenych, TYM_POCET);
          radek.lidi = tymCislo(r.lidi, TYM_LIDI_MAX);
          // Repozitář, na který se nedosáhlo, musí být celý na nule.
          // README to slibuje a producentský overit.js hlídá, jenže
          // doktrína čtečky je souboru nevěřit: pokažený nebo podvržený
          // soubor by jinak dostal čísla do souhrnu tichých čísel,
          // zatímco pata na téže obrazovce tvrdí, že tam nejsou.
          if (stav === 'chybi') {
            radek.commitu = 0;
            radek.pridano = 0;
            radek.ubrano = 0;
            radek.kdy = '';
            radek.pr = 0;
            radek.prSloucenych = 0;
            radek.prZavrenych = 0;
            radek.revizi = 0;
            radek.issues = 0;
            radek.issuesZavrenych = 0;
            radek.lidi = 0;
          }
        }
        out.push(radek);
      }
      return out;
    }

    /** Seznamy pull requestů a issues. Druh říká, co má položka navíc:
        'pr' jméno revizenta a objem, 'sloucene' den sloučení a objem,
        'issue' nic. Objem u obou druhů PR je z celého pull requestu,
        tedy včetně větve, na rozdíl od řádků u člověka: dvě různá čísla
        pod stejným jménem, viz tym/README.md. */
    function seznam(zdroj, druh) {
      var pole = Array.isArray(zdroj) ? zdroj : [];
      var znam = {};
      var out = [];
      for (var i = 0; i < pole.length && out.length < TYM_STROP; i++) {
        var x = pole[i];
        if (!x || typeof x !== 'object') continue;
        var id = tymText(x.id);
        var nadpis = tymText(x.nadpis);
        // Bez id by nešlo položku odlišit a bez nadpisu není co napsat
        // na řádek. Dvakrát totéž se zahodí.
        if (!id || !nadpis || znam[id]) continue;
        // Sloučený pull request bez dne sloučení se zahodí celý: bez
        // něj se nedá protnout s obdobím reportu a hádat den je horší
        // než řádek nemít.
        var kdy = druh === 'sloucene' ? zvenkuDen(x.kdy) : '';
        if (druh === 'sloucene' && !kdy) continue;
        znam[id] = true;
        var polozka = {
          id: id,
          nadpis: nadpis,
          kdo: tymJmeno(x.kdo),
          dnu: tymCislo(x.dnu, TYM_POCET),
          repo: tymRepo(x.repo),
          url: zvenkuOdkaz(x.url)
        };
        if (druh !== 'issue') {
          polozka.revizi = tymCislo(x.revizi, TYM_POCET);
          polozka.pridano = tymCislo(x.pridano, TYM_RADKY);
          polozka.ubrano = tymCislo(x.ubrano, TYM_RADKY);
          polozka.souboru = tymCislo(x.souboru, TYM_POCET);
        }
        // Revizenta má jen otevřený pull request. Issue ani sloučený PR
        // ho nemají a prázdné pole navíc by svádělo k tomu, aby se
        // kreslilo.
        if (druh === 'pr') polozka.revize = tymJmeno(x.revize);
        if (druh === 'sloucene') polozka.kdy = kdy;
        out.push(polozka);
      }
      return out;
    }

    var ven = {
      kdy: vzniklo,
      od: zvenkuDen(d.od),
      dnu: okno,
      repa: repa(d.repa, true),
      lide: [],
      tydny: tydny(d.tydny, true),
      pr: [],
      sloucene: [],
      issues: []
    };

    /** Zákryt týdnů člověka s kořenovými. Obrazovky (72-github.js,
        75-report.js) kreslí pruhy lidí ve svislém zákrytu s osami
        z kořenových tydny[] bez párování a spoléhají na to, že
        lide[].tydny mají stejný počet a pořadí týdnů. Producentský
        tym/overit.js to sice hlídá, ale doktrína čtečky je souboru
        nevěřit: soubor, kterému po myčce týden vypadl, přebyl nebo
        se posunul, dostane místo pruhu prázdno. Prázdno je stav, ne
        nuly, a pruh se prostě nenakreslí; kreslit ho roztažený na
        jiný počet sloupců by lhalo o tom, ve kterém týdnu se dělalo. */
    function vZakrytu(sloupce) {
      if (sloupce.length !== ven.tydny.length) return [];
      for (var j = 0; j < sloupce.length; j++) {
        if (sloupce[j].od !== ven.tydny[j].od) return [];
      }
      return sloupce;
    }

    var lide = Array.isArray(d.lide) ? d.lide : [];
    var videni = {};
    for (var i = 0; i < lide.length && ven.lide.length < TYM_LIDI; i++) {
      var c = lide[i];
      if (!c || typeof c !== 'object') continue;
      var gh = tymJmeno(c.gh);
      // Bez jména se řádek nemá ke komu přiřadit. Na velikosti písmen
      // GitHubu nezáleží, takže se i duplicita hledá malými písmeny.
      if (!gh || videni[gh.toLowerCase()]) continue;
      videni[gh.toLowerCase()] = true;
      ven.lide.push({
        gh: gh,
        commitu: tymCislo(c.commitu, TYM_POCET),
        // Dny práce jsou období: nikdy víc než okno souboru, protože
        // delší práce, než okno měří, neexistuje. Mimo rozsah se neví.
        dnuPrace: tymDnu(c.dnuPrace, okno || TYM_DNU),
        pridano: tymCislo(c.pridano, TYM_RADKY),
        ubrano: tymCislo(c.ubrano, TYM_RADKY),
        souboru: tymCislo(c.souboru, TYM_POCET),
        pr: tymCislo(c.pr, TYM_POCET),
        prSloucenych: tymCislo(c.prSloucenych, TYM_POCET),
        prZavrenych: tymCislo(c.prZavrenych, TYM_POCET),
        revizi: tymCislo(c.revizi, TYM_POCET),
        issues: tymCislo(c.issues, TYM_POCET),
        issuesZavrenych: tymCislo(c.issuesZavrenych, TYM_POCET),
        vetev: tymVetev(c.vetev),
        repo: tymRepo(c.repo),
        kdy: zvenkuDen(c.kdy),
        tydny: vZakrytu(tydny(c.tydny, false)),
        repa: repa(c.repa, false)
      });
    }

    ven.pr = seznam(d.pr, 'pr');
    ven.sloucene = seznam(d.sloucene, 'sloucene');
    ven.issues = seznam(d.issues, 'issue');
    return ven;
  }

  function tymNacti() {
    // Jednou za spuštění stačí. Práce venku běží po hodinách, ale appka
    // se otevírá na minuty, a překreslit tabulku uprostřed čtení je
    // horší než mít čísla o hodinu starší.
    if (tymBezi || tym || !window.fetch) return;

    // Snímek Týmu ze sestavení, ne provozní data uživatele.
    // V obalu je protokol papayai:, takže se řádek níž vrátí bez dotazu
    // a žádost o /tym.json neodejde: naměřeno nad sestavenou appkou
    // mimo http, žádostí nula. Bez osiva zůstane v obalu z celé
    // obrazovky značka a věta, naměřeno 12 viditelných prvků, 230 znaků
    // textu a pokrytí inkoustem 2,0 procenta prvního okna na 1440 na
    // 900 proti dolní mezi 12 procent (docs/29-appstore.md, pravidlo 7),
    // a prázdná obrazovka je nález 2.1. Radar tohle nemá, protože
    // build.py mu snímek nalezy.json peče do sestavení.
    //
    // Živý soubor má přednost: osivo se použije jen tehdy, když fetch
    // nepřijde nebo nic nevrátí, a týž strop stáří TYM_STARI platí
    // i na něj (tymZpracuj výš). Sedmidenní lhůta je i na obrazovce
    // jako pruh "expires soon", takže osivo starší než ona zmizet MÁ:
    // snímek se proto musí péct z čerstvého souboru, jinak je osivo
    // mrtvé už při prvním spuštění. Naměřeno na dnešním /tym.json,
    // vzniklo 2026-08-15, tedy 12 dní: tymZpracuj ho zahodí a Team je
    // prázdný i na webu, kde žádost projde a vrátí 200.
    var osivo = window.Etalon.tymOsivo ? tymZpracuj(window.Etalon.tymOsivo) : null;
    if (osivo) {
      tym = osivo;
      prekresli();
    }

    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    if (navigator.onLine === false) return;
    tymBezi = true;

    var rizeni = window.AbortController ? new AbortController() : null;
    var vzdej = rizeni ? setTimeout(function () { rizeni.abort(); }, ZVENKU_CEKANI) : null;

    function konec() {
      if (vzdej) clearTimeout(vzdej);
      tymBezi = false;
    }

    fetch(TYM_KDE, {
      method: 'GET',
      credentials: 'omit',        // ani cookie ven, tok je jednosměrný dovnitř
      mode: 'same-origin',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: rizeni ? rizeni.signal : undefined
    })
      .then(function (r) {
        if (!r.ok) return null;
        if (Number(r.headers.get('content-length') || 0) > ZVENKU_BAJTU) return null;
        return r.json();
      })
      .then(function (d) {
        var novy = tymZpracuj(d);
        // Prázdná odpověď neznamená "žádný tým", ale "soubor právě
        // není", a od téhle vlny je pod ní osivo ze sestavení. Návrat
        // bez zápisu je tedy to jediné, co ho nechá na displeji.
        if (!novy) return;
        tym = novy;
        // Jen překreslení obrazovky, na kterou se právě dívám. Žádný skok
        // jinam, žádná hláška, žádná notifikace.
        prekresli();
      })
      .catch(function () {})      // ticho je tady správná odpověď, ne chyba
      .then(konec, konec);
  }

  /** Kopie pro obrazovku, ať si nemůže přepsat, co se přečetlo. Cizí
      soubor se čte jednou za spuštění a druhé čtení by pak vracelo něco
      jiného než první. Kopie musí být hluboká: lide nesou vnořená pole
      tydny a repa a mělká kopie by je nechala sdílená mezi obrazovkami.
      Data jsou po myčkách čistý JSON, takže okruh přes text je poctivá
      hluboká kopie bez vlastního procházení. */
  function tymKopie(x) {
    return JSON.parse(JSON.stringify(x));
  }

  // ============================================================
  // SEO WEBŮ Z /seo.json
  //
  // Třetí čtenář zvenku, zamčený stejně jako nálezy a tým výš. Řetěz
  // seo/ běží v GitHub Actions (.github/workflows/seo.yml) a do appky
  // vstupuje jedním statickým souborem ze stejného původu, jedním
  // směrem dovnitř; smlouva klíč po klíči je docs/42-seo.md a tvar
  // hlídá seo/schema.json. Appka nedostane žádný klíč a na cizí weby
  // nesahá: z telefonu neodejde ani bajt.
  //
  // Chybějící soubor NENÍ chyba. Bez něj se karta SEO na Client plus
  // nakreslí jako prázdný stav, a to je hlavní stav prvního dne.
  //
  // Tvar, který se čte (/seo.json, docs/42-seo.md, oddíl Tvar):
  //   { verze: 1, vzniklo: 'YYYY-MM-DD',
  //     weby: [ { otisk (sha256 hostname, 64 hex), stav: ok | chybi
  //               | zakazano, stranek 0 až 50, skore 0 až 100,
  //               kategorie: { technika, obsah, stranka, schema,
  //                 rychlost, ai, obrazky: { skore, vaha, nahrada } },
  //               nalezy: [ { kod, zavaznost, kategorie, cesta, text,
  //                 oprava } ] nejvýš 30,
  //               drift: [ { pravidlo, zavaznost, cesta, text } ]
  //                 nejvýš 20,
  //               minule: { vzniklo, skore } | null,
  //               posudek nepovinný, stopy (otisky stránek) } ] }
  //
  // V SOUBORU NENÍ DOMÉNA, JEN JEJÍ OTISK. /seo.json visí na veřejné
  // adrese jako nalezy.json a seznam webů klientů je seznam klientů.
  // Obrazovka páruje klient.web přes sha256(hostname malými písmeny,
  // bez koncové tečky), týž vzorec jako otisk() v seo/spolecne.js;
  // otisk se počítá v modulu 41-seo.js přes crypto.subtle, tady se jen
  // porovnává řetězec s řetězcem.
  //
  // Pole stopy se schválně NEČTE: nese otisky stránek pro drift mezi
  // dvěma běhy venku (docs/42-seo.md, odchylka od S2) a obrazovka pro
  // ně nemá použití. Do stavu appky se nekopíruje.
  //
  // Texty nálezů skládá kód venku z pevných vět katalogu a čísel, přesto
  // je to cizí soubor a čte se kontrolou tvaru, ne důvěrou: text a
  // oprava projdou myčkou zvenkuText a navíc z nich vypadne mail, odkaz
  // a telefon (seoText níž), cesta projde jen jako /… bez hostu, čísla
  // se oříznou na 0 až 100, kód jen jako [A-Z]\d\d a závažnost jen ze
  // zavřeného výčtu. Na obrazovku patří jako textContent nebo přes
  // esc(), nikdy jako innerHTML bez umytí.
  //
  // Obrazovka si to bere přes window.Etalon.zvenku.seo() (vždy objekt
  // { kdy, weby: [] }) a zvenku.seoProWeb(otisk) (jeden web nebo null).
  // ============================================================

  var SEO_KDE = '/seo.json';
  // Hranice důvěry ve dnech. seo.yml běží jednou týdně (cron pondělí
  // 04:17 UTC, docs/42-seo.md), takže čerstvý soubor je nejvýš týden
  // starý; čtrnáct dní jsou dva vynechané běhy za sebou a od té chvíle
  // se u karty říká, že je čtení staré. Nálezy se pořád kreslí, stejný
  // důvod jako u ZVENKU_STARI výš: tichý prázdný stav by tvrdil "web
  // je v pořádku" i tehdy, když se venku měsíc neběželo.
  var SEO_STARI = 14;
  // Druhá mez, za kterou se weby nekreslí vůbec: šedesát dní je osm
  // vynechaných týdenních běhů a nález o title z letního webu nemá
  // v listopadu co říct. Datum souboru se drží i pak, aby karta mohla
  // říct, co se stalo, místo aby tvrdila, že žádný soubor nikdy nebyl.
  var SEO_ARCHIV = 60;
  // Strop velikosti v bajtech, týž jako ZVENKU_BAJTU. Na vzorku
  // seo/nasucho.js má 8 webů 52 kB a plných 8 webů po 50 stránkách
  // včetně stop se vejde pod 256 kB (docs/42-seo.md, oddíl Tvar); větší
  // soubor je pokažený běh venku, ne víc informací.
  var SEO_BAJTU = 262144;
  // Stropy počtů zrcadlí seo/schema.json: 8 webů (strop SEO_WEBY),
  // 30 nálezů a 20 řádků driftu na web, text 160, oprava 200, cesta 200,
  // posudek 600 znaků. Obrazovka z toho kreslí tři nálezy a jeden řádek
  // driftu, ale strop drží čtečka, aby pokažený běh nezaplavil paměť.
  var SEO_WEBU = 8;
  var SEO_NALEZU = 30;
  var SEO_DRIFTU = 20;
  var SEO_TEXT = 160;
  var SEO_OPRAVA = 200;
  var SEO_CESTA = 200;
  var SEO_POSUDEK = 600;
  var SEO_STRANEK = 50;
  var SEO_STAVY = ['ok', 'chybi', 'zakazano'];
  var SEO_ZAVAZNOSTI = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];
  var SEO_KATEGORIE = ['technika', 'obsah', 'stranka', 'schema', 'rychlost', 'ai', 'obrazky'];
  // Pravidla driftu z claude-seo comparison-rules: 1 až 10 a 13 až 17;
  // 11 a 12 (CWV, Lighthouse) venku nejsou, protože není klíč k PageSpeed.
  var SEO_PRAVIDLA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16, 17];

  var seo = null;
  var seoVerejnePripojeno = false;

  /** Text nálezu z cizího souboru. Nejdřív táž myčka jako u nálezů
      Lovce (řídicí znaky, ostré závorky, uvozovky), potom vypadne mail,
      odkaz a telefon: věta z katalogu nic z toho nenese, takže je to
      buď pokažený běh, nebo podvržený soubor, a na obrazovku ani jedno
      nepatří. Vzory jsou z seo/overit.js (EMAIL, ODKAZ, TELEFON), aby
      čtečka odmítala totéž, co odmítá zámek venku. Strop délky dává
      volající, protože text a oprava mají v schématu různé. */
  function seoText(x, strop) {
    return zvenkuText(x)
      .replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, ' ')
      .replace(/(https?:\/\/|www\.)[^\s]*/gi, ' ')
      .replace(/(\+ ?420[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, strop);
  }

  /** Cesta stránky, jen jako /… bez hostu. Dvojité lomítko na začátku
      by prohlížeč četl jako //host a tečkovaná doména hned za lomítkem
      je tvar adresy, ne cesty: obojí je přesně ta cesta, kterou by
      doména klienta unikla na displej a do snímku. Bílé znaky, uvozovky
      a ostré závorky nepatří do cesty, viz vzor v seo/schema.json.
      Co neprojde, je prázdno; nález se tím nezahazuje, jen nemá kde. */
  function seoCesta(x) {
    if (typeof x !== 'string') return '';
    var c = x.slice(0, SEO_CESTA);
    if (!/^\/[^\s"'<>\\`]*$/.test(c)) return '';
    if (/^\/\//.test(c)) return '';
    if (/^\/[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|$)/i.test(c)) return '';
    return c;
  }

  /** Číslo 0 až 100 z cizího souboru: skóre, váha, stránky. Nečíslo je
      nula a přetečení se usekne na strop, stejně jako tymCislo(); číslo
      z venku se kreslí na mém displeji a musí se dát srovnat. */
  function seoCislo(x, strop) {
    var n = Math.round(Number(x));
    if (!isFinite(n) || n <= 0) return 0;
    return Math.min(n, strop);
  }

  /** Závažnost jen ze zavřeného výčtu, jinak prázdno a volající řádek
      zahodí: bez závažnosti se nedá seřadit ani nakreslit. */
  function seoZavaznost(x) {
    return SEO_ZAVAZNOSTI.indexOf(x) >= 0 ? x : '';
  }

  function seoZpracuj(d) {
    var prazdno = { kdy: '', weby: [] };
    if (!d || typeof d !== 'object') return prazdno;
    // Jiná verze než 1 znamená jiný tvar a zahodí se celá, i nižší
    // nebo chybějící: schéma má verzi jako konstantu a soubor bez ní
    // nevyrobil řetěz seo/. Hádat tvar je horší než mlčet.
    if (d.verze !== 1) return prazdno;

    var vzniklo = zvenkuDen(d.vzniklo);
    if (!vzniklo) return prazdno;

    // Nad archivem se vrací datum bez webů, stejně jako u nálezů
    // (zvenkuZpracuj výš): karta pak řekne, jak starý soubor je, místo
    // aby tvrdila, že web nikdo nikdy nečetl.
    if (vzniklo < D.den(D.posun(D.dnes(), -SEO_ARCHIV))) {
      return { kdy: vzniklo, weby: [] };
    }

    /** Nálezy: nejvýš 30, každý s kódem, závažností a větou; co nemá
        větu ani po myčce, se zahodí, protože není co napsat na řádek.
        Seřadí se od kritických znovu, i když to venku hodnoceni.js
        dělá: obrazovka z nich kreslí první tři a soubor, který lže
        pořadím, by jí podstrčil drobnost místo toho, co blokuje
        indexaci. Řazení je stabilní, takže pořadí uvnitř jedné
        závažnosti zůstává tak, jak přišlo. */
    function nalezy(zdroj) {
      var pole = Array.isArray(zdroj) ? zdroj : [];
      var out = [];
      for (var i = 0; i < pole.length && out.length < SEO_NALEZU; i++) {
        var n = pole[i];
        if (!n || typeof n !== 'object') continue;
        var kod = (typeof n.kod === 'string' && /^[A-Z]\d\d$/.test(n.kod)) ? n.kod : '';
        var zavaznost = seoZavaznost(n.zavaznost);
        var text = seoText(n.text, SEO_TEXT);
        if (!kod || !zavaznost || !text) continue;
        out.push({
          kod: kod,
          zavaznost: zavaznost,
          kategorie: SEO_KATEGORIE.indexOf(n.kategorie) >= 0 ? n.kategorie : '',
          cesta: seoCesta(n.cesta),
          text: text,
          oprava: seoText(n.oprava, SEO_OPRAVA)
        });
      }
      return out.map(function (x, i) { return { x: x, i: i }; })
        .sort(function (a, b) {
          return SEO_ZAVAZNOSTI.indexOf(a.x.zavaznost) - SEO_ZAVAZNOSTI.indexOf(b.x.zavaznost) || a.i - b.i;
        })
        .map(function (p) { return p.x; });
    }

    /** Drift: nejvýš 20 řádků, pravidlo jen z výčtu (číslo, ne text),
        závažnost z výčtu a věta po myčce; bez kteréhokoli z toho se
        řádek zahodí. */
    function drift(zdroj) {
      var pole = Array.isArray(zdroj) ? zdroj : [];
      var out = [];
      for (var i = 0; i < pole.length && out.length < SEO_DRIFTU; i++) {
        var r = pole[i];
        if (!r || typeof r !== 'object') continue;
        var pravidlo = Number(r.pravidlo);
        var zavaznost = seoZavaznost(r.zavaznost);
        var text = seoText(r.text, SEO_TEXT);
        if (SEO_PRAVIDLA.indexOf(pravidlo) < 0 || !zavaznost || !text) continue;
        out.push({ pravidlo: pravidlo, zavaznost: zavaznost, cesta: seoCesta(r.cesta), text: text });
      }
      return out;
    }

    /** Sedm kategorií vždycky, i když v souboru některá chybí: obrazovka
        se ptá na kategorie[k].nahrada bez otázky, jestli k existuje.
        Chybějící kategorie nese nulu a nahrada true, tedy "neměřeno",
        což je poctivější než tvářit se, že vyšla na sto. */
    function kategorie(zdroj) {
      var k = (zdroj && typeof zdroj === 'object') ? zdroj : {};
      var out = {};
      SEO_KATEGORIE.forEach(function (jm) {
        var x = (k[jm] && typeof k[jm] === 'object') ? k[jm] : null;
        out[jm] = {
          skore: x ? seoCislo(x.skore, 100) : 0,
          vaha: x ? seoCislo(x.vaha, 100) : 0,
          nahrada: x ? x.nahrada === true : true
        };
      });
      return out;
    }

    var weby = Array.isArray(d.weby) ? d.weby : [];
    var videne = {};
    var ven = [];
    for (var i = 0; i < weby.length && ven.length < SEO_WEBU; i++) {
      var w = weby[i];
      if (!w || typeof w !== 'object') continue;
      // Bez otisku se web nemá s čím spárovat a dvakrát týž otisk je
      // pokažený běh: bere se první, jako u nálezů Lovce.
      var otisk = (typeof w.otisk === 'string' && /^[0-9a-f]{64}$/.test(w.otisk)) ? w.otisk : '';
      var stav = SEO_STAVY.indexOf(w.stav) >= 0 ? w.stav : '';
      if (!otisk || !stav || videne[otisk]) continue;
      videne[otisk] = true;
      var minule = null;
      if (w.minule && typeof w.minule === 'object') {
        var minuleDen = zvenkuDen(w.minule.vzniklo);
        // Minulý běh bez dne se nedá postavit vedle dnešního; šipka
        // bez data by byla dojem, ne srovnání.
        if (minuleDen) minule = { vzniklo: minuleDen, skore: seoCislo(w.minule.skore, 100) };
      }
      ven.push({
        otisk: otisk,
        stav: stav,
        // Web bez odpovědi a web se zákazem mají stránek nula z definice
        // (docs/42-seo.md): soubor, který by k nim psal stránky, lže.
        stranek: stav === 'ok' ? seoCislo(w.stranek, SEO_STRANEK) : 0,
        skore: seoCislo(w.skore, 100),
        kategorie: kategorie(w.kategorie),
        nalezy: nalezy(w.nalezy),
        drift: drift(w.drift),
        minule: minule,
        posudek: seoText(w.posudek, SEO_POSUDEK)
      });
    }
    return { kdy: vzniklo, weby: ven };
  }

  function seoNacti() {
    var feed = window.Etalon.seoPublicFeed, model = window.Etalon.seoPublic;
    if (!feed || !model) return;
    function update() {
      seo = model.legacy(feed.get().snapshot);
      if (aktualni === 'klient-plus' || aktualni === 'radar' || aktualni === 'seo') prekresli();
    }
    if (!seoVerejnePripojeno) {
      seoVerejnePripojeno = true;
      feed.subscribe(update);
    }
    update();
  }

  /** Až na volnoběh, tedy až bude appka hotová a nebude mít nic lepšího
      na práci. Kdyby se sahalo pro soubor rovnou, soutěžil by o hlavní
      vlákno s vykreslením, a vykreslení má přednost vždycky. */
  function zvenkuVse() {
    tymNacti();
    seoNacti();
  }

  function zvenkuNaplanuj() {
    if (window.requestIdleCallback) window.requestIdleCallback(zvenkuVse, { timeout: 4000 });
    else setTimeout(zvenkuVse, 1500);
  }

  // Síť se vrátila. Zkusí se to ještě jednou a pořád potichu.
  window.addEventListener('online', zvenkuNaplanuj);

  // Poprvé až po startu appky, tedy po load a pak na volnoběhu. Appka
  // stojí a je použitelná dřív, než se pro soubor vůbec sáhne, což je
  // celý smysl toho odkladu.
  if (document.readyState === 'complete') zvenkuNaplanuj();
  else window.addEventListener('load', zvenkuNaplanuj);

  window.Etalon.zvenku = {
    // Vždycky pole, klidně prázdné. Obrazovka nemusí řešit, jestli se to
    // stihlo načíst: prázdno je stav, ne chyba.
    nalezy: function () { return zvenku.slice(); },
    // Den posledního nálezu, ne potvrzení posledního běhu služby.
    kdy: function () { return zvenkuKdy; },
    // Meze stáří, aby si je obrazovka nemusela opsat a nemohla se
    // s touhle čtečkou rozejít. strop je hranice důvěry (nad ní se
    // nálezy pořád kreslí, jen se u nich řekne, že jsou staré),
    // archiv je hranice, za kterou se nekreslí vůbec. Obojí zdůvodněné
    // číslem u ZVENKU_STARI výš.
    meze: function () { return { strop: ZVENKU_STARI, archiv: ZVENKU_ARCHIV }; },
    // Činnost z GitHubu. Vždycky objekt se všemi klíči, klidně prázdný,
    // takže Board ani Report nemusí řešit, jestli soubor je: bez něj se
    // ta část obrazovky prostě nekreslí. Kdy je den, kdy soubor venku
    // vznikl, a prázdné kdy znamená, že se nic nenačetlo.
    tym: function () {
      if (!tym) {
        return { kdy: '', od: '', dnu: 0, repa: [], lide: [], tydny: [],
          pr: [], sloucene: [], issues: [] };
      }
      return tymKopie(tym);
    },
    // SEO webů. Vždycky objekt { kdy, weby }, klidně prázdný, takže
    // karta na Client plus nemusí řešit, jestli soubor je: bez něj se
    // nakreslí prázdný stav. Kopie je hluboká z téhož důvodu jako u
    // týmu: weby nesou vnořené nálezy a drift.
    seo: function () {
      if (!seo) return { kdy: '', weby: [] };
      return tymKopie(seo);
    },
    // Jeden web podle otisku (sha256 hostname, 64 hex), nebo null.
    // Otisk počítá obrazovka z klient.web; tady se jen porovnává
    // řetězec s řetězcem, takže se sem doména nikdy nedostane.
    seoProWeb: function (otisk) {
      if (!seo || typeof otisk !== 'string') return null;
      var publicModel = window.Etalon.seoPublic;
      var w = seo.weby.filter(function (x) {
        return x.otisk === otisk || (publicModel && publicModel.matchesHash(otisk) && publicModel.matchesHash(x.otisk));
      })[0];
      return w ? tymKopie(w) : null;
    },
    // Meze stáří čtení SEO, aby si je karta nemusela opsat: strop je
    // hranice důvěry (nad ní se čtení kreslí a řekne se, že je staré),
    // archiv hranice, za kterou se nekreslí. Čísla u SEO_STARI výš.
    seoMeze: function () { return { strop: SEO_STARI, archiv: SEO_ARCHIV }; }
  };

  // ============================================================
  // ZÁMEK
  // Appka drží kompletní finanční přehled, takže se zamyká.
  // Ve webové verzi je to krytka, ne Face ID: odemyká se stiskem
  // medailonu, aby gesto bylo stejné jako v nativní appce.
  // ============================================================

  var zamek = document.getElementById('zamek');

  /** Krytka se neodbarvuje na místě, odklápí se nahoru a teprve pak
      zmizí ze scény. Skrytí je display, to se animovat nedá, takže se
      odklopení odjezdí napřed a třída padá až po něm. Oba vypínače
      pohybu srazí přechod na nulu, takže v nich zámek zmizí rovnou. */
  function odemkni() {
    if (!zamek) return;
    Z.cvak('mechanika');
    // Zámek padá, appka je zase na dosah klávesnice.
    mimoDosah(false);
    P.povolNaklon();
    zamek.style.transition =
      'opacity var(--t-prichod, 0.225s) var(--ease), transform var(--t-prichod, 0.225s) var(--ease)';
    zamek.style.opacity = '0';
    zamek.style.transform = 'translate3d(0, -18px, 0)';
    clearTimeout(zamek.__pryc);
    zamek.__pryc = setTimeout(function () {
      zamek.classList.remove('on');
      zamek.style.transition = '';
      zamek.style.opacity = '';
      zamek.style.transform = '';
    }, P.bezPohybu() ? 0 : 360);
  }
  if (zamek) zamek.addEventListener('click', odemkni);

  // ============================================================
  // VTEŘINOVÁ SMYČKA
  // Jedna na celou appku.
  // ============================================================

  setInterval(function () {
    if (!nabehlo) return;
    var o = O()[aktualni];
    if (o && o.tik) {
      try { o.tik(pohledy[aktualni]); } catch (e) {}
    }
    if (nahravani) {
      var pole = pohledy.zapis.querySelector('[data-p="cas"]');
      var v = Math.floor((Date.now() - nahravani.od) / 1000);
      if (pole) pole.textContent = '00:' + String(v).padStart(2, '0');
    }
  }, 1000);

  // ============================================================
  // PŘIHLÁŠENÍ
  //
  // Obrazovka, síťová vrstva (preview/ucet.js, preview/moduly/74-
  // ucet.js), synchronizace dat (preview/sklad.js) i demo přepínač
  // identity jsou pryč: identita JE přihlášený účet (data.ja), a proto
  // je přihlášení povinná brána. Bez relace se appka otevře na Přihlášení
  // a nikam dál nepustí; odhlášení vede zpátky na bránu.
  //
  // Brána se rozhoduje JEDINĚ podle U().mam(), tedy podle přítomnosti
  // obnovovacího tokenu v trezoru (ucet.js), NIKDY podle jeho platnosti
  // a nikdy podle sítě: kdo jednou přihlášený byl, dostane se do appky
  // i v tunelu, a ven ho pustí jedině to, že server obnovovací token
  // výslovně odmítne (ucet.js, funkce obnov, rozdíl mezi ticho a konec).
  // ============================================================

  // DOČASNĚ VYPNUTO, 27. září 2026. David to nařídil na dobu opravy a
  // testů, protože brála schovávala všechny obrazovky za přihlášením a
  // nešlo vizuálně nic zkontrolovat. Po zelených branách se vrátí na true.
  // NEMAZAT JENOM, VRÁTIT NA true A ZAPSAT DO D12.
  var BRANA = false;

  function U() { return window.Etalon.ucet || null; }

  /** Kam se appka podívá po startu. S bránou je první pohled Přihlášení
      pro každého bez relace; jinak jako dřív.

      BRÁNA MÁ PŘEDNOST I PŘED PRVNÍM SPUŠTĚNÍ. Do téhle vlny stálo
      `if (prvni) return 'uvod'` před hashem a Přihlášení se dostalo
      přednost jen u hashové adresy. David 19. září: appka se má při
      každém otevření zeptat, kdo sedí u přístroje, dokud si to
      nepřihlásí. První spuštění bez relace proto vede na Přihlášení,
      ne na Úvod; Úvod člověk vidí po přihlášení jako každý jiný
      pohled. Kdo nemá relaci, nemá dovnitř ani poprvé, tedy ani přes
      hash. */
  function prvniPohled(prvni, zHashe) {
    if (BRANA && U() && !U().mam()) return 'prihlaseni';
    if (prvni) return 'uvod';
    return pohledy[zHashe] ? zHashe : DOMOV;
  }

  /** Tiché prodloužení relace. Nikdy se neodmítne a nikdy nic nehlásí:
      přístupový token vyprší za hodinu a člověk o tom nemá vědět.
      Vyhodit ho ven smí jedině výslovné odmítnutí serveru, ne mrtvá
      síť. Ten rozdíl drží ucet.js, viz jeho hlavička. */
  function obnovRelaci() {
    var u = U();
    if (!u || !u.mam()) return;
    u.obnov().then(function (v) {
      if (v === 'ticho') return;
      prekresli();
      if (v === 'konec' && BRANA) jdi('prihlaseni');
    });
  }

  // ============================================================
  // START
  // Než doběhne úložiště, přístroj hledá signál. Je to jediný
  // ukazatel načítání v celé appce a je to schválně ten samý,
  // jaký má budík, když nemá co ukázat.
  // ============================================================

  var start = document.getElementById('start');

  /** Připraví skrytou nabídku až ve volném čase. První stisk launcheru
      pak nemusí v témže snímku skládat SVG značky a věšet reflektory. */
  function naplanujNabidku() {
    function priprav() {
      if (aktualni === 'nabidka' || !pohledy.nabidka) return;
      vykresli('nabidka');
    }
    if (window.requestIdleCallback) window.requestIdleCallback(priprav, { timeout: 1200 });
    else setTimeout(priprav, 240);
  }

  function spust() {
    nastavRezimy();
    sitStav();
    slotyKresli();

    var prvni = !D.db.nastaveni.uvidel;
    var zacatek = (location.hash || '').replace('#', '').split(':');
    var cil = prvniPohled(prvni, zacatek[0]);
    var verejnyStart = pohledy[cil] && pohledy[cil].querySelector('[data-public-seo]');
    // The decorative auto-unlock must not gate a report that is public already.
    if (zamek && D.db.nastaveni.zamek && !prvni && !verejnyStart) {
      zamek.classList.add('on');
      // AUTOMATICKÉ ODEMČENÍ, vlna 7. Zámek ve webu není bezpečnost,
      // je to brána: David nechce ťukat, když je přihlášený. Papaja
      // na zámku se nadýchá a po chvíli se appka otevře sama; ťuknutí
      // zůstává jako okamžitá zkratka (posluchač výš). Doba je dvojnásobek
      // dechu na startu, aby se obě brány nechodily ve stejném rytmu.
      clearTimeout(zamek.__auto);
      zamek.__auto = setTimeout(function () {
        if (zamek.classList.contains('on')) odemkni();
      }, 1600);
    }

    jdi(cil, zacatek[1]);
    naplanujNabidku();

    // Zamčená appka se odemyká medailonem, takže do ní klávesnice
    // nesmí. Nasazuje se to až po jdi(), protože ta obrazovku kreslí
    // a vypnutá větev dokumentu se kreslí stejně, jen se do ní nedá
    // stoupnout.
    if (zamek && zamek.classList.contains('on')) mimoDosah(true);

    zavriZakryt();
  }

  // ============================================================
  // KDY ZÁKRYT ODEJDE
  //
  // Do vlny 12 odcházel vždycky hned a bylo to správně: data ležela
  // v přístroji, takže pod zákrytem stála hotová appka. Od vlny 13 leží
  // data jedině v databázi (data.js, oddíl DATA NA DISK UŽ NEJDOU),
  // takže by zákryt odjel z PRÁZDNÉ obrazovky a člověk by koukal na
  // nulu, dokud nedoběhne stažení. To není rychlý start, to je rychlé
  // prázdno.
  //
  // Drží se proto přesně tehdy, když je na co čekat: je relace, je
  // signál a databáze se ještě ani jednou nesrovnala. Bez relace, bez
  // signálu a v galerii se nedrží vůbec, tedy brány a zkoušky startují
  // na milisekundu stejně jako dřív.
  //
  // STROP JE 2,2 s A NENÍ NA DISKUZI. Načítání, které se nechá dojet, je
  // zdržení a ne informace: když databáze mlčí, ať se ukáže prázdná
  // appka a řekne se to jinde, ne aby se člověk díval na kotouč.
  // ============================================================

  var STROP_ZAKRYTU = 2200;

  function zakrytCeka() {
    var S = window.Etalon.sklad;
    if (!S || !S.vazany()) return false;
    if (navigator.onLine === false) return false;
    return !S.stav().kdy;
  }

  function zakrytPryc() {
    if (!start || start.__odchazi) return;
    start.__odchazi = true;
    // Zákryt se nerozpouští na místě, odjede jako odcházející karta,
    // tedy tím samým pohybem, jakým se střídají obrazovky. První
    // obrazovka pod ním už stojí, takže jsou to dvě lamely jednoho
    // pohybu, ne dvě animace za sebou.
    //
    // Pohyb je celý v etalon.css, tady se jen nasadí třída. Uklízí
    // časovač a ne animationend: ten se neozve, když je pohyb vypnutý.
    start.classList.add('pryc');
    setTimeout(function () { if (start.parentNode) start.remove(); }, 380);
  }

  function zavriZakryt() {
    if (!start) return;
    if (document.querySelector('.view.on [data-public-seo]')) {
      start.remove();
      return;
    }
    if (!zakrytCeka()) { zakrytPryc(); return; }

    var radek = document.getElementById('start-stav');
    if (radek) radek.textContent = 'Loading your data';

    // Hlídka místo události: sklad o dokončení stažení nikoho neuvědomuje
    // a přidávat mu kvůli jednomu místu posluchače by byla součástka
    // navíc. Sto dvacet milisekund je pod prahem, ve kterém se čekání
    // pozná, a hlídka i tak žije nejvýš dvě vteřiny.
    var strop = setTimeout(konec, STROP_ZAKRYTU);
    var hlidka = setInterval(function () { if (!zakrytCeka()) konec(); }, 120);

    function konec() {
      clearInterval(hlidka);
      clearTimeout(strop);
      zakrytPryc();
    }
  }

  // Kreslí se hned z toho, co data.js stihlo přečíst synchronně.
  // Čekání na IndexedDB stálo skoro vteřinu prázdné obrazovky, a přitom
  // je to jen dorovnání: rozdíl mezi rychlým a autoritativním stavem
  // se objeví jako překreslení, kterého si nikdo nevšimne.
  nabehlo = true;
  spust();

  D.pripoj(function () {
    zvenkuNacti();
    D.pri(function () { zvenkuNacti(); prekresli(); });
    var prvni = !D.db.nastaveni.uvidel;
    // BRÁNA MÁ PŘEDNOST. Do téhle vlny tohle přesunulo appku na Úvod
    // bez kontroly brány: přihlášený pohled se přepsal a člověk bez
    // relace se dostal dovnitř přes D.pripoj. Kdo nemá relaci, zůstává
    // na Přihlášení, ať je první spuštění, nebo ne.
    if (BRANA && U() && !U().mam()) { jdi('prihlaseni'); return; }
    if (prvni && aktualni !== 'uvod') jdi('uvod');
    else prekresli();
    // Až po úložišti, ne dřív: dotaz na síť při startu by soutěžil
    // s vykreslením první obrazovky o tutéž chvíli.
    obnovRelaci();
  });

  window.addEventListener('popstate', function () {
    var h = (location.hash || '').replace('#', '').split(':');
    if (pohledy[h[0]] && h[0] !== aktualni) jdi(h[0], h[1], true);
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      // Prázdný .catch tady stál od začátku a mlčel i tehdy, když se
      // sw.js kvůli neuklizeným znakům sloučení nedal naparsovat:
      // registrace spadla, appka přestala jet offline a v konzoli
      // nebylo ani slovo. Chyba se proto vypisuje.
      navigator.serviceWorker.register('/sw.js').catch(function (chyba) {
        console.error('the service worker did not register, the app ' +
          'will not run offline:', chyba);
      });
    });
  }

  window.Etalon.app = {
    jdi: jdi,
    // IOS OBAL VOLA TENTO NAZEV. PapayaiApp.swift:214 si sahne na
    // `Etalon.app.zpet` pres evaluateJavaScript; interni jmeno zpetView
    // zustalo, protoze `zpet` je u skryteho místa jineho kroku vpeti
    // (smazZakazku), ale export musi zustat, jinak tlacitko Zpet
    // v obalu tiše nedela nic.
    zpet: zpetView,
    rekni: rekni,
    dialog: dialog,
    vyber: vyber,
    plachta: plachta,
    zavriPlochu: zavriPlochu,
    paleta: otevriPaletu,
    skin: skin,
    nastavRezimy: nastavRezimy,
    prekresli: prekresli,
    odemkni: odemkni,
    // Volá je preview/moduly/74-ucet.js. Bez brány jen překreslí, aby
    // Nastavení hned ukázalo nový stav; s bránou navíc pustí dovnitř
    // a při odhlášení vrátí na bránu.
    poPrihlaseni: function () {
      prekresli();
      if (BRANA) jdi(DOMOV);
    },
    poOdhlaseni: function () {
      prekresli();
      if (BRANA) jdi('prihlaseni');
    },
    // Třetí a poslední místo, které o bráně ví: šipka zpátky na obrazovce
    // Přihlášení. S bránou je při startu historie prázdná, takže šipka
    // nemá kam vést a 74-ucet.js ji podle tohohle skryje. Je to čtení,
    // ne další rozhodnutí: hodnota je pořád tatáž jedna proměnná výš.
    brana: function () { return BRANA; },
    // Pro brány a snímkovače (vlna 15): dojede každý rozjetý příchod
    // a pustí všechno, co čeká pod ohybem (.ceka), aby check.js
    // a projdi.js neměřily kontrast 0 na prvcích, které ještě nepřijely.
    // Bez P.dojedVse (starší pohyb.js) se nic neděje.
    dojedVse: function () {
      if (typeof P.dojedVse === 'function') P.dojedVse();
    },
    get arg() { return arg; },
    get aktualni() { return aktualni; },
    pocetObrazovek: function () { return Object.keys(pohledy).length; }
  };
})();
