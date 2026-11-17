/* ============================================================
   Etalon, chování součástek.

   knihovna.css umí, jak součástka VYPADÁ. Tenhle soubor umí, co
   součástka DĚLÁ: past na zaostření v dialogu, vrstvu, která se zavírá
   klávesou Escape a ťuknutím vedle a umí se stohovat, putovní tabindex
   ve skupině, hledání psaním v nabídce, skupinu nápověd se sdíleným
   zpožděním a aria role ke všemu z toho.

   ODKUD TO JE. Přepis CHOVÁNÍ z Radix UI do vanilla, ne opis kódu.
   Radix je React a Papayai je jeden soubor bez Reactu a bez sestavovacího
   řetězce, takže se knihovna nainstalovat nedá (docs/20-upgrade.md,
   rozhodnutí 2). Přebírá se tedy to jediné, co se z obrázku opsat nedá:
   pořadí kroků, doby a hraniční případy. U každého oddílu níž je
   napsané, ze kterého balíčku a které verze chování pochází. Balíčky se
   stáhly do scratchpadu (npm pack) a v repozitáři z nich neleží ani
   jeden soubor, což je zákaz z téhož rozhodnutí.

      @radix-ui/react-dialog            1.1.23   dialog jako celek (nese
                                                 focus-scope 1.1.16
                                                 a dismissable-layer 1.1.19)
      @radix-ui/react-focus-scope        1.1.16   past na zaostření
      @radix-ui/react-dismissable-layer  1.1.19   vrstva a její stoh
      @radix-ui/react-roving-focus       1.1.19   putovní tabindex
      @radix-ui/react-menu               2.1.24   hledání psaním
      @radix-ui/react-tooltip            1.2.16   sdílené zpoždění skupiny
      @radix-ui/react-hover-card         1.1.23   zpoždění vizitky
      @radix-ui/react-collapsible        1.1.20   sbalený oddíl
      @radix-ui/react-toggle             1.1.18   dvoustavové tlačítko
      @radix-ui/react-toggle-group       1.1.19   segmenty nad putovním tabindexem
      @radix-ui/react-popover            1.1.23   panel bez pasti, s návratem
      react-day-picker                  10.0.1    mapa kláves kalendáře

   JE TO NÁŘADÍ, NE MODUL. Nekreslí obsah a nic si nepamatuje mezi
   sezeními. Vystavuje se na window.Etalon.soucastky a hlavně se
   NAVĚŠUJE SAMO podle značek v HTML, aby obrazovka nemusela nic volat.
   Značka je datový atribut, protože ten unese jméno chování i jeho
   nastavení, a hlavně ho vidí ten, kdo čte fragment obrazovky:

     data-vrstva="dialog|nabidka|plachta|zasuvka|vyskok|popover"
                          plocha, která se dá zavřít Escapem a ťuknutím vedle;
                          popover je táž vrstva bez pasti, jen s návratem
                          zaostření na spoušť
     data-otevre="#id"    tlačítko, které tu plochu otevře
     data-zavre           tlačítko uvnitř plochy, které ji zavře
     data-putovni="vodorovne|svisle|obe"   putovní tabindex ve skupině
     data-putovni-prvek="selektor"         co je ve skupině prvek
     data-psani           hledání psaním nad prvky skupiny
     data-napoveda="text" bublina u prvku, se sdíleným zpožděním skupiny
     data-napovedy        obal, který sdílené zpoždění drží
     data-sbaleni         hlava sbaleného oddílu (Collapsible)
     data-klopka          dvoustavové tlačítko (Toggle)
     data-prepinac="jeden|vice"
                          přepínací skupina nad putovním tabindexem
                          (ToggleGroup): jeden výběr je radiogroup,
                          víc výběrů flipuje aria-pressed
     data-karta="#id"     vizitka (HoverCard) u prvku; obsah vezme klon
                          prvku, na který značka ukazuje, zpoždění sdílí
                          se ve skupině jako u bubliny
     data-kalendar        kalendář: prázdnou mřížku .q-kalendar-mrizka
                          vykreslí (šest týdnů, pondělkem počínaje),
                          plnou nechá být; šipky a Home/End jdou přes
                          putovní tabindex mřížky, PageUp a PageDown předají
                          úkon přepínači měsíce
     data-kalendar-krok="-1|1"  tlačítko přepínače měsíce, kterému
                          PageUp/PageDown předává
      data-inert-pozadi="ano"  u dialogu, plachty nebo zásuvky: dokud je
                           plocha otevřená, dostanou cizí větve rodokmenu
                           atribut inert a po zavření se vše vrátí; výchozí
                           je vypnuto, aby se nezměnilo chování starých obrazovek
      data-zaviradlo         u téže plochy: když už nemá viditelné zavírací
                           tlačítko, vloží se .q-zavre se 44 body a
                           aria-label="Close", aby gesto nebylo jediným
                           východem; výchozí je vypnuto

   POHYB SE NIKDY NEVYPÍNÁ, od vlny 11 už jen s jedním zúžením. Majitel
   appky zapsal dvakrát, že se systémové snížení pohybu ignoruje
   (docs/03-design.md, Přístupnost bod 4), a vlna 11 to nechala platit
   pro PŘECHODY: ty běží v plné době (etalon.css:1882 az 1906). Zúžila
   to jen pro nekonečné smyčky, které nic neříkají (etalon.css:1647),
   a pro průsvit skla (etalon.css:1428). Doby přechodů čte CSS, ne
   skript: kdo chce jinou dobu, sáhne do knihovna.css, ne sem. Tady se
   reduce dotýká jen načítacího točítka v knihovna.css, ne tohoto souboru.

   JEDNU VÝJIMKU má soubor od vlny 16 a je pojmenovaná: rolování mapy
   dlouhého textu v obsah(). Není to přechod ani příjezd obsahu, je to
   posun celého sloupce pod okem přes dva tisíce bodů, a ten při
   sníženém pohybu dělá nevolnost, ne ozdobu; při reduce se roluje
   skokem. Odůvodnění stojí u funkce. Jinde v souboru dotaz není.

   CO TENHLE SOUBOR VĚDOMĚ NEDĚLÁ. Neumísťuje plovoucí plochy podle
   kolizí s okrajem okna tak, jak to dělá @radix-ui/react-popper (osm
   stran, překlopení, přisunutí). Bublina si vybere jen mezi nad a pod
   a přisune se do okna. Popper je 700 řádků výpočtu pro případ, který
   v telefonním rámečku 402 bodů širokém nenastane, a nepřebrat ho je
   levnější než ho udržovat.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  /* ============================================================
     DOBY. Čtou se z Radixu, ne z hlavy.

     Zpoždění nápovědy 700 ms a přeskok 300 ms jsou
     react-tooltip/dist/index.mjs:27 a :34 (DEFAULT_DELAY_DURATION
     a skipDelayDuration). Vizitka má 700 a 300 taky, jen si je
     pojmenovala openDelay a closeDelay (react-hover-card:32 a :33).
     Okno hledání psaním je 1000 ms, react-menu:218 (setTimeout na
     vyprázdnění hledaného řetězce).
     ============================================================ */
  var PRODLEVA_NAPOVEDY = 700;
  var PRESKOK_NAPOVEDY = 300;
  var OKNO_PSANI = 1000;

  /* Vizitka. Zadání D4 (docs/24-vlna5-design.md) žádá zpoždění otevření
     kolem 200 ms, sdílené ve skupině; dvě stovky je zároveň enterDelay,
     který má MUI Tooltip.js. Na zavření 300 ms se shodne
     react-hover-card:33 (closeDelay) s přeskokem nápovědy, takže se
     sdílí jeden časovač i jedna vlajka prodlevy s oddílem výš: další
     vizitka ani bublina ve stejné skupině nečekají, první ano. */
  var PRODLEVA_VIZITKY = 200;

  /* Odsazení bubliny od terče. Doktrína, ne balíček: 14 bodů je
     docs/03-design.md, katalog, řádek Popisek (Tooltip). */
  var ODSTUP_BUBLINY = 14;

  // ============================================================
  // ZAOSTŘITELNÉ PRVKY
  //
  // Přepis getTabbableCandidates z react-focus-scope:146. Prochází se
  // stromem, ne querySelectorAll: seznam selektorů by neuměl vynechat
  // prvek uvnitř vypnutého fieldsetu ani prvek se záporným tabindexem,
  // který se přidal za běhu.
  //
  // Rozdíl proti balíčku je jediný a je vědomý: Radix má findVisible()
  // s checkVisibility(), který v Chromiu existuje, ale ve WebKitu na
  // starším iOS ne. Tady se ptáme na obdélník, protože ten má každý
  // prohlížeč a schovaný prvek ho má nulový.
  // ============================================================

  function jeVidet(el) {
    if (!el || !el.getClientRects) return false;
    if (el.hidden) return false;
    if (el.getClientRects().length === 0) return false;
    var s = window.getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none';
  }

  function zaostritelne(koren) {
    var ven = [];
    if (!koren || !document.createTreeWalker) return ven;
    var chodec = document.createTreeWalker(koren, NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (uzel) {
        var skrytyVstup = uzel.tagName === 'INPUT' && uzel.type === 'hidden';
        if (uzel.disabled || uzel.hidden || skrytyVstup) return NodeFilter.FILTER_SKIP;
        return uzel.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    while (chodec.nextNode()) ven.push(chodec.currentNode);
    return ven.filter(jeVidet);
  }

  /* Zaostři a u psacího pole vyber obsah. react-focus-scope:186
     (focus s select) to dělá kvůli tomu, že pole otevřené dialogem má
     být přepsatelné jedním úhozem, ne kurzorem na konci řádky. */
  function zaostri(el, vyber) {
    if (!el || !el.focus) return false;
    var predtim = document.activeElement;
    el.focus({ preventScroll: true });
    if (vyber && el !== predtim && el.select && el.tagName === 'INPUT') {
      try { el.select(); } catch (e) { /* pole bez výběru, třeba barva */ }
    }
    return document.activeElement === el;
  }

  /* Zaostři první prvek, který zaostření vezme. Prvek, na kterém
     .focus() nezabere (překrytý, právě mizející), se přeskočí, ne aby
     na něm celá past skončila. react-focus-scope:133, focusFirst. */
  function zaostriPrvni(prvky, vyber) {
    for (var i = 0; i < prvky.length; i++) {
      if (zaostri(prvky[i], vyber)) return prvky[i];
    }
    return null;
  }

  /* Odkazy se z prvního zaostření vynechávají. react-focus-scope:224,
     removeLinks: dialog má začít na poli nebo na tlačítku, ne na
     odkazu ve větě, protože odkaz se čte jako text, ne jako ovladač. */
  function bezOdkazu(prvky) {
    return prvky.filter(function (p) { return p.tagName !== 'A'; });
  }

  // ============================================================
  // STOH VRSTEV
  //
  // Přepis DismissableLayer z react-dismissable-layer:1.1.19. Balíček
  // drží vrstvy v Setu v Reactím kontextu a Escape poslouchá jen ta
  // nejvyšší (isHighestLayer, :99). Tady je z toho obyčejné pole a dva
  // posluchače na dokumentu, pořád jen jeden pro celou appku: dvacet
  // posluchačů na dvaceti vrstvách by na Escape zareagovalo dvacetkrát
  // a zavřelo by všechno naráz.
  //
  // ESCAPE ZAVÍRÁ VŽDYCKY JEN VRCHNÍ VRSTVU. Je to jádro celého stohu
  // a je to jediný důvod, proč dialog nad plachtou vůbec dává smysl.
  // Posluchač je v zachytávací fázi (capture) a událost si po zavření
  // vrchní vrstvy zastaví, aby se k nižším nedostala.
  // ============================================================

  var stoh = [];

  /* Vrchní vrstva. Cestou se ze stohu vyhazuje, co už na stránce
     nestojí: appka překresluje obsah modulu při každé změně dat, takže
     vrstva otevřená nad seznamem může zmizet i s ním, a stoh, který by
     si ji držel, by pak Escapem zavíral nic. */
  function vrchni() {
    while (stoh.length) {
      var z = stoh[stoh.length - 1];
      if (z.el && z.el.isConnected && !z.el.hidden) return z;
      stoh.pop();
    }
    return null;
  }

  function doStohu(z) {
    var i = stoh.indexOf(z);
    if (i >= 0) stoh.splice(i, 1);
    stoh.push(z);
  }

  function zeStohu(z) {
    var i = stoh.indexOf(z);
    if (i >= 0) stoh.splice(i, 1);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.key !== 'Esc') return;
    var z = vrchni();
    if (!z || z.escape === false) return;
    e.preventDefault();
    e.stopPropagation();
    z.zavri('escape');
  }, true);

  /* Ťuknutí vedle. Radix hlídá pointerdown a k němu ještě click, aby
     rozeznal ťuknutí od tažení (usePointerDownOutside:196). Tady stačí
     pointerdown: vrstvy appky se netáhnou, jediná tažená je zásuvka
     a ta má tažení na vlastní rukojeti uvnitř sebe.

     Spoušť se z "vedle" vyjímá. Bez toho by ťuknutí do tlačítka, které
     nabídku otevřelo, nabídku zavřelo posluchačem a hned zase otevřelo
     kliknutím, tedy by se nedala zavřít vůbec. */
  document.addEventListener('pointerdown', function (e) {
    var z = vrchni();
    if (!z || z.mimo === false) return;
    if (z.el && z.el.contains(e.target)) return;
    if (z.spoust && z.spoust.contains(e.target)) return;
    z.zavri('mimo');
  }, true);

  // ============================================================
  // PAST NA ZAOSTŘENÍ
  //
  // Přepis FocusScope z react-focus-scope:1.1.16, včetně toho, co na
  // něm není vidět a co dělá rozdíl mezi pastí a nefunkční pastí:
  //
  // 1. Zaostření se vrací TAM, ODKUD SE OTEVŘELO. Balíček si prvek
  //    schová při připojení (previouslyFocusedElement, :76) a vrací ho
  //    při odpojení (:99). Bez toho zůstane po zavření dialogu
  //    zaostření na <body> a klávesnice začíná od začátku stránky.
  // 2. Past drží i proti focusin ZVENČÍ, ne jenom proti Tabu (:38).
  //    Prvek se dá zaostřit i skriptem a myší; hlídá se tedy zaostření,
  //    ne klávesa.
  // 3. Tab na posledním prvku přeskočí na první a Shift+Tab obráceně
  //    (:114 az :124).
  // 4. Když se zaostřený prvek z pasti smaže, zaostří se past sama
  //    (MutationObserver, :53). Jinak zaostření spadne na body a past
  //    se z venku nedá vrátit.
  //
  // Vnořené pasti: aktivní je vždycky ta nejvyšší, nižší se pauzují
  // (focusScopesStack, :199). Tady to dělá týž stoh jako u vrstev.
  // ============================================================

  var pasti = [];

  function pastVrchni() {
    return pasti.length ? pasti[pasti.length - 1] : null;
  }

  document.addEventListener('focusin', function (e) {
    var p = pastVrchni();
    if (!p) return;
    // Past nad plochou, která už na stránce není, se nedrží. Bez toho
    // by odejmutá vrstva táhla zaostření zpátky do prázdna a klávesnice
    // by v appce uvízla.
    if (!p.el.isConnected || p.el.hidden) { pasti.pop(); return; }
    if (p.el.contains(e.target)) { p.posledni = e.target; return; }
    // Zaostření uteklo z pasti. Vrátí se na poslední prvek uvnitř, a
    // když ten už neexistuje, na první zaostřitelný.
    var kam = (p.posledni && p.el.contains(p.posledni)) ? p.posledni
      : zaostritelne(p.el)[0] || p.el;
    zaostri(kam, true);
  }, true);

  /** Nasadí past na zaostření. Vrací funkci, která ji sundá a vrátí
      zaostření tam, odkud se otevřelo. */
  function past(el, volby) {
    volby = volby || {};
    var predtim = volby.vratitNa || document.activeElement;
    var zaznam = { el: el, posledni: null };

    // Kontejner musí umět zaostření sám, jinak by past neměla co držet
    // v okamžiku, kdy uvnitř není ani jeden ovladač (prázdný dialog).
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');

    function naKlavesu(e) {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
      var prvky = zaostritelne(el);
      if (!prvky.length) { e.preventDefault(); return; }
      var prvni = prvky[0], posledni = prvky[prvky.length - 1];
      var ted = document.activeElement;
      if (!e.shiftKey && ted === posledni) { e.preventDefault(); zaostri(prvni, true); }
      else if (e.shiftKey && (ted === prvni || ted === el)) { e.preventDefault(); zaostri(posledni, true); }
    }
    el.addEventListener('keydown', naKlavesu);

    // Zmizel zaostřený prvek? Zaostři past. react-focus-scope:53.
    var hlidac = null;
    if (window.MutationObserver) {
      hlidac = new MutationObserver(function (zmeny) {
        if (document.activeElement !== document.body) return;
        for (var i = 0; i < zmeny.length; i++) {
          if (zmeny[i].removedNodes.length) { zaostri(el); return; }
        }
      });
      hlidac.observe(el, { childList: true, subtree: true });
    }

    pasti.push(zaznam);

    // První zaostření. Bere se prvek se značkou data-prvni, jinak první
    // zaostřitelný bez odkazů, a když nezabere ani ten, past sama.
    // Pořadí je react-focus-scope:80 az :88.
    var cil = el.querySelector('[data-prvni]');
    if (cil) zaostri(cil, true);
    else if (!zaostriPrvni(bezOdkazu(zaostritelne(el)), true)) zaostri(el);

    return function pust() {
      var i = pasti.indexOf(zaznam);
      if (i >= 0) pasti.splice(i, 1);
      el.removeEventListener('keydown', naKlavesu);
      if (hlidac) hlidac.disconnect();
      // Vrácení zaostření je odložené o snímek: prvek, na který se
      // vrací, může být pod plochou, která se právě zavírá, a zaostřit
      // ho dřív než dojede znamená rolovat plochu, která odchází.
      // react-focus-scope to dělá setTimeoutem 0 (:93) ze stejného
      // důvodu.
      window.setTimeout(function () {
        if (predtim && predtim.isConnected && predtim.focus) zaostri(predtim, false);
      }, 0);
    };
  }

  // ============================================================
  // VRSTVA
  //
  // Plocha, která leží nad obsahem, zavírá se Escapem a ťuknutím vedle,
  // umí se stohovat a volitelně si k sobě bere past na zaostření.
  // Dialog nad plachtou je právě tenhle případ: obojí je vrstva, obojí
  // má past, a Escape zavře tu, která je nahoře.
  //
  // Otevřenost se kreslí třídou .je-otevreno a atributem hidden, ne
  // stylem: doba a křivka patří do knihovna.css a skript o nich nemá
  // vědět (docs/03-design.md, oddíl Pohyb). Odchod se počká, aby se
  // plocha stihla odjet; doba se čte z vypočteného stylu, tedy zase
  // z CSS.
  // ============================================================

  function dobaOdchodu(el) {
    var s = window.getComputedStyle(el);
    var t = (s.transitionDuration || '0s').split(',')[0].trim();
    var a = (s.animationDuration || '0s').split(',')[0].trim();
    function ms(v) {
      if (!v) return 0;
      return v.indexOf('ms') > 0 ? parseFloat(v) : parseFloat(v) * 1000;
    }
    return Math.max(ms(t), ms(a)) || 0;
  }

  function vrstva(el, volby) {
    volby = volby || {};
    if (!el) return null;
    var pustPast = null;
    var casovacOdchodu = null;
    var inertNasazeno = false;

    var zaznam = {
      el: el,
      spoust: volby.spoust || null,
      escape: volby.escape !== false,
      mimo: volby.mimo !== false,
      zavri: function (duvod) { zavri(duvod); }
    };

    function otevri(spoust) {
      if (el.classList.contains('je-otevreno')) return;
      // Spoušť se zapisuje až tady, ne při navěšení: tutéž vrstvu smí
      // otevřít víc tlačítek a zaostření se má vrátit tomu, které ji
      // doopravdy otevřelo.
      if (spoust) zaznam.spoust = spoust;
      if (casovacOdchodu) { window.clearTimeout(casovacOdchodu); casovacOdchodu = null; }
      el.hidden = false;
      // Dvě fáze, aby přechod měl z čeho vyjet: prvek se nejdřív
      // ukáže, teprve pak dostane třídu. Bez odkladu by prohlížeč obě
      // změny sloučil do jednoho výpočtu a plocha by naskočila.
      el.getBoundingClientRect();
      el.classList.add('je-otevreno');
      // Kontrakt plochy: viditelný východ a inertní pozadí. Vložené
      // zavírací tlačítko musí být hotovo dřív, než past sebere seznam
      // zaostřitelných prvků, aby ho klávesnice našla.
      if (volby.zaviradlo) zajistiZaviradlo(el);
      if (volby.inert) { pozadiInert(el, true); inertNasazeno = true; }
      srovnejSkupiny(el);
      doStohu(zaznam);
      if (zaznam.spoust) zaznam.spoust.setAttribute('aria-expanded', 'true');
      if (volby.past !== false) pustPast = past(el, { vratitNa: zaznam.spoust || undefined });
      /* LAMELY TĚLA (Kokonut UI smooth-drawer.tsx 1.0.0). Řádky těla
         plachty, zásuvky a dialogu přijíždějí po 32 ms; strop jsou
         čtyři kroky, tedy 4 krát 32 plus 280 ms lamely = 408 ms, pod
         stropem sledu 0,45 s (P.stagger si strop hlídá sám).

         rotateX z předlohy se VYNECHÁVÁ: řádek těla má tři body na
         výšku pružné části a otočka kolem vodorovné osy z něj udělá
         jen rozmazaný proužek; doloženo snímkem v scratchpad/wf2/
         katalog-povyseni.

         Za stráží: pohyb.js staví jiné kolo a bez něj se plocha prostě
         otevře bez lamel, jako do vlny 15. */
      var Pp = window.Etalon && window.Etalon.pohyb;
      if (Pp && typeof Pp.lamely === 'function') {
        var telo = el.querySelector('.q-plachta-telo, .q-zasuvka-telo, .q-dialog-telo');
        if (telo && telo.children.length) Pp.lamely(telo, 0);
      }
      if (typeof volby.priOtevreni === 'function') volby.priOtevreni(el);
    }

    function zavri(duvod) {
      if (!el.classList.contains('je-otevreno')) return;
      el.classList.remove('je-otevreno');
      if (inertNasazeno) { pozadiInert(el, false); inertNasazeno = false; }
      zeStohu(zaznam);
      if (zaznam.spoust) zaznam.spoust.setAttribute('aria-expanded', 'false');
      if (pustPast) { pustPast(); pustPast = null; }
      else if (volby.vratit && zaznam.spoust && zaznam.spoust.isConnected) {
        /* Vrstva bez pasti zaostření nehlídá, ale vracet ho musí stejně:
           Popover v react-popover posílá zaostření zpátky na spoušť při
           každém zavření, ať je to Escape, ťuknutí vedle nebo položka
           uvnitř. Bez toho by klávesnice po zavřeném panelu spadla
           na body. */
        zaostri(zaznam.spoust, false);
      }
      var doba = dobaOdchodu(el);
      casovacOdchodu = window.setTimeout(function () {
        if (!el.classList.contains('je-otevreno')) el.hidden = true;
        casovacOdchodu = null;
      }, doba);
      if (typeof volby.priZavreni === 'function') volby.priZavreni(el, duvod || 'ruc');
    }

    // Tlačítka uvnitř, která vrstvu zavírají. Nesbírají se jednou
    // dopředu, ale při každém stisku, protože obsah vrstvy se mění.
    el.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-zavre]') : null;
      if (t && el.contains(t)) zavri('tlacitko');
    });

    return { otevri: otevri, zavri: zavri, prvek: el };
  }

  // ============================================================
  // PUTOVNÍ TABINDEX
  //
  // Přepis RovingFocusGroup z react-roving-focus:1.1.19. Skupina má
  // navenek jeden jediný krok Tabu a uvnitř se chodí šipkami. Bez toho
  // stojí sedm segmentů voliče sedm Tabů a klávesnice se stane
  // nepoužitelnou dřív, než se dojde k obsahu.
  //
  // Mapa kláves je react-roving-focus:204 doslova: šipky podle osy,
  // Home a PageUp na první, End a PageDown na poslední. Šipka napříč
  // osou se ignoruje (getFocusIntent, :219), aby svislý seznam nekradl
  // vodorovné rolování a naopak.
  //
  // Modifikátor ruší celý úkon (:187). Ctrl+Home patří stránce, ne
  // skupině, a kdyby si ho skupina vzala, nedalo by se z dlouhého
  // seznamu utéct na začátek dokumentu.
  // ============================================================

  var PRVKY_SKUPINY = 'button, [role="tab"], [role="radio"], [role="option"], ' +
    '[role="menuitem"], a[href], [tabindex]';

  /* Prvky skupiny. Argument mimoObraz je tam kvůli jedné pasti, na
     kterou se přišlo měřením: skupina se navěšuje ve chvíli, kdy její
     obrazovka ještě není .view.on, tedy je celá display: none. Kdyby se
     v tu chvíli ptalo na obdélník, nebyl by ve skupině ani jeden prvek,
     krok Tabu by si nevybrala a všechna tlačítka by zůstala na nule,
     tedy přesně to, čemu má putovní tabindex zabránit.

     Rozdělení je proto takové: VÝBĚR KROKU TABU se ptá jen na to, co je
     zakázané samo o sobě (disabled, hidden, aria-disabled), kdežto
     CHŮZE ŠIPKOU se ptá i na obdélník, protože přeskočit se má i prvek,
     který zrovna nikam nevede. */
  function prvkySkupiny(skupina, mimoObraz) {
    var sel = skupina.getAttribute('data-putovni-prvek') || PRVKY_SKUPINY;
    var vse = [].slice.call(skupina.querySelectorAll(sel));
    return vse.filter(function (p) {
      // Prvek vnořené skupiny patří jí, ne téhle. Bez toho by šipka
      // v segmentu uvnitř nabídky přeskočila do nabídky.
      if (p.closest('[data-putovni]') !== skupina) return false;
      if (p.disabled || p.hidden || p.getAttribute('aria-disabled') === 'true') return false;
      return mimoObraz ? true : jeVidet(p);
    });
  }

  function jeVybrany(p) {
    return p.getAttribute('aria-selected') === 'true' ||
      p.getAttribute('aria-checked') === 'true' ||
      p.getAttribute('aria-pressed') === 'true' ||
      p.getAttribute('aria-current') === 'page' ||
      p.classList.contains('je-vybrano');
  }

  /** Přesune jediný krok Tabu na daný prvek. */
  function krokTabu(skupina, cil) {
    prvkySkupiny(skupina, true).forEach(function (p) {
      p.tabIndex = (p === cil) ? 0 : -1;
    });
  }

  var putovniMapa = new WeakMap();

  function putovni(skupina, volby) {
    volby = volby || {};
    /* Idempotence. Skupina může dostat putovní tabindex dvěma cestami,
       značkou u sebe a od kalendáře nad svou mřížkou; bez hlídky by se
       posluchač klávesnice navěsil dvakrát a šipka by dělala dva kroky. */
    if (putovniMapa.has(skupina)) return putovniMapa.get(skupina);
    var osa = volby.osa || skupina.getAttribute('data-putovni') || 'vodorovne';
    var smycka = skupina.getAttribute('data-putovni-smycka') !== 'ne';

    // Jediný krok Tabu dostane vybraný prvek, a když žádný vybraný
    // není, první. react-roving-focus:92: skupina je navenek jeden
    // krok Tabu, uvnitř se chodí šipkami.
    function srovnej() {
      var prvky = prvkySkupiny(skupina, true);
      if (!prvky.length) return;
      krokTabu(skupina, prvky.filter(jeVybrany)[0] || prvky[0]);
    }
    srovnej();

    skupina.addEventListener('focusin', function (e) {
      var p = e.target.closest ? e.target.closest(PRVKY_SKUPINY) : null;
      if (p && prvkySkupiny(skupina).indexOf(p) >= 0) krokTabu(skupina, p);
    });

    skupina.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      var zamer = null;
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowUp') zamer = 'zpet';
      else if (k === 'ArrowRight' || k === 'ArrowDown') zamer = 'vpred';
      else if (k === 'Home' || k === 'PageUp') zamer = 'prvni';
      else if (k === 'End' || k === 'PageDown') zamer = 'posledni';
      if (!zamer) return;
      if (osa === 'svisle' && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
      if (osa === 'vodorovne' && (k === 'ArrowUp' || k === 'ArrowDown')) return;

      var prvky = prvkySkupiny(skupina);
      if (!prvky.length) return;
      var kde = prvky.indexOf(document.activeElement);
      var cil;
      if (zamer === 'prvni') cil = prvky[0];
      else if (zamer === 'posledni') cil = prvky[prvky.length - 1];
      else if (kde < 0) {
        // Zaostření drží skupina sama, ne prvek v ní. Stane se to po
        // otevření vrstvy, ve které skupina je: past zaostří obal.
        // Šipka pak má jít na kraj, ne na druhý prvek od kraje.
        cil = zamer === 'vpred' ? prvky[0] : prvky[prvky.length - 1];
      } else {
        var i = kde + (zamer === 'vpred' ? 1 : -1);
        if (i < 0) i = smycka ? prvky.length - 1 : 0;
        if (i >= prvky.length) i = smycka ? 0 : prvky.length - 1;
        cil = prvky[i];
      }
      if (!cil) return;
      e.preventDefault();
      krokTabu(skupina, cil);
      zaostri(cil, false);
    });

    var rizeni = { srovnej: srovnej, prvky: function () { return prvkySkupiny(skupina); } };
    putovniMapa.set(skupina, rizeni);
    return rizeni;
  }

  /** Srovná putovní tabindex ve všech skupinách pod kořenem. Volá se po
      otevření vrstvy: skupina schovaná v zavřené nabídce nemá ani jeden
      viditelný prvek, takže si při navěšení krok Tabu nevybrala. */
  function srovnejSkupiny(koren) {
    var vse = [].slice.call(koren.querySelectorAll('[data-putovni]'));
    if (koren.matches && koren.matches('[data-putovni]')) vse.unshift(koren);
    vse.forEach(function (s) {
      var r = putovniMapa.get(s);
      if (r) r.srovnej();
    });
  }

  // ============================================================
  // HLEDÁNÍ PSANÍM
  //
  // Přepis useTypeaheadSearch a getNextMatch z react-menu:2.1.24
  // (:207 a :795). Tři vlastnosti, které z toho dělají hledání a ne
  // skok na písmeno, a všechny tři jsou v balíčku vidět:
  //
  // 1. Řetězec se skládá a po 1000 ms se zahodí (:218). "pr" najde
  //    Průběh, ne Rok.
  // 2. Hledá se od AKTUÁLNÍ položky dokola (wrapArray, :791), ne od
  //    začátku seznamu. Kdo je na desáté položce a napíše "s", jde na
  //    nejbližší další, ne zpátky na první.
  // 3. Zopakované písmeno se bere jako jediné (isRepeated, :796)
  //    a současná položka se z hledání vyjme, takže "sss" cyklí po
  //    položkách na S. Je to jediné chování, kterým se dá projít víc
  //    položek se stejným začátkem, a bez něj hledání psaním zamrzne.
  // ============================================================

  function dalsiShoda(hodnoty, hledane, ted) {
    var opakovane = hledane.length > 1 &&
      hledane.split('').every(function (z) { return z === hledane[0]; });
    var co = (opakovane ? hledane[0] : hledane).toLowerCase();
    var kde = ted ? hodnoty.indexOf(ted) : -1;
    var od = Math.max(kde, 0);
    var otoceno = hodnoty.map(function (_, i) { return hodnoty[(od + i) % hodnoty.length]; });
    if (co.length === 1) {
      otoceno = otoceno.filter(function (v) { return v !== ted; });
    }
    var nalez = otoceno.filter(function (v) {
      return v.toLowerCase().indexOf(co) === 0;
    })[0];
    return nalez !== ted ? nalez : undefined;
  }

  function psani(koren, volby) {
    volby = volby || {};
    var sel = volby.prvek || koren.getAttribute('data-psani') || PRVKY_SKUPINY;
    var hledane = '';
    var casovac = 0;

    koren.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Jenom znaky. Klávesa s víc znaky ve jméně (Enter, ArrowUp)
      // není písmeno; mezera se vynechává, protože na tlačítku je to
      // stisk, ne hledání.
      if (e.key.length !== 1 || e.key === ' ') return;
      var prvky = [].slice.call(koren.querySelectorAll(sel)).filter(function (p) {
        return !p.disabled && jeVidet(p);
      });
      if (!prvky.length) return;
      var hodnoty = prvky.map(function (p) {
        return (p.getAttribute('data-hodnota') || p.textContent || '').trim();
      });
      var tedPrvek = prvky.indexOf(document.activeElement);
      var ted = tedPrvek >= 0 ? hodnoty[tedPrvek] : undefined;

      hledane += e.key;
      window.clearTimeout(casovac);
      casovac = window.setTimeout(function () { hledane = ''; }, OKNO_PSANI);

      var nalez = dalsiShoda(hodnoty, hledane, ted);
      if (nalez === undefined) return;
      e.preventDefault();
      var cil = prvky[hodnoty.indexOf(nalez)];
      // closest() začíná u sebe, takže tohle najde i skupinu, která je
      // sama kořenem hledání.
      var skupina = koren.closest('[data-putovni]');
      if (skupina) krokTabu(skupina, cil);
      zaostri(cil, false);
    });
  }

  // ============================================================
  // SKUPINA NÁPOVĚD SE SDÍLENÝM ZPOŽDĚNÍM
  //
  // Přepis TooltipProvider z react-tooltip:1.2.16, :27 az :63. Celý
  // vtip je v jedné větě: první nápověda ve skupině čeká 700 ms, další
  // naskočí hned, a zpoždění se vrátí, až je skupina 300 ms bez
  // nápovědy. Bez toho je řádek s pěti ikonami buď utrpení (pětkrát
  // 700 ms), nebo diskotéka (nulové zpoždění a bublina na každém
  // přejetí myší).
  //
  // isOpenDelayedRef v balíčku (:38) je tady vlastnost skupiny. Skupina
  // je nejbližší obal se značkou data-napovedy, a když žádný není, je
  // to celý dokument: nápovědy v jedné liště patří k sobě, i když je
  // nikdo neobalil.
  //
  // ZAOSTŘENÍ OTEVÍRÁ BEZ ČEKÁNÍ (react-tooltip:209, onFocus volá
  // onOpen rovnou). Kdo jde klávesnicí, čekat nemá proč, protože nic
  // "neprojíždí" myší přes cizí terče.
  //
  // Bublina je vrstva, takže ji Escape zavře dřív než dialog pod ní.
  // ============================================================

  var skupiny = new WeakMap();
  var SKUPINA_DOKUMENTU = { prodleva: true, casovac: 0, otevrena: null };

  function skupinaProNapovedu(el) {
    var obal = el.closest('[data-napovedy]');
    if (!obal) return SKUPINA_DOKUMENTU;
    if (!skupiny.has(obal)) skupiny.set(obal, { prodleva: true, casovac: 0, otevrena: null });
    return skupiny.get(obal);
  }

  var poradiBubliny = 0;

  function umistiBublinu(bublina, teri) {
    var t = teri.getBoundingClientRect();
    var b = bublina.getBoundingClientRect();
    var x = t.left + t.width / 2 - b.width / 2;
    var y = t.top - b.height - ODSTUP_BUBLINY;
    // Nahoře není místo? Bublina jde pod terč. Dvě strany, ne osm:
    // proč se nepřebírá celý Popper, je v hlavičce souboru.
    if (y < 8) y = t.bottom + ODSTUP_BUBLINY;
    var okraj = 8;
    if (x < okraj) x = okraj;
    if (x + b.width > window.innerWidth - okraj) x = window.innerWidth - okraj - b.width;
    bublina.style.left = Math.round(x) + 'px';
    bublina.style.top = Math.round(y) + 'px';
  }

  function napoveda(teri) {
    var skupina = skupinaProNapovedu(teri);
    var bublina = null;
    var casovac = 0;
    var vrstvaBubliny = null;

    function otevri() {
      if (bublina) return;
      var text = teri.getAttribute('data-napoveda');
      if (!text) return;
      bublina = document.createElement('span');
      bublina.className = 'q-bublina plovouci';
      bublina.setAttribute('role', 'tooltip');
      bublina.id = 'napoveda-' + (++poradiBubliny);
      bublina.textContent = text;
      document.body.appendChild(bublina);
      umistiBublinu(bublina, teri);
      // Třída se sází až po umístění, aby příchod nejel z místa, kde
      // bublina být nemá.
      bublina.getBoundingClientRect();
      bublina.classList.add('je-otevreno');
      teri.setAttribute('aria-describedby', bublina.id);
      skupina.otevrena = teri;
      window.clearTimeout(skupina.casovac);
      skupina.prodleva = false;
      vrstvaBubliny = { el: bublina, spoust: teri, escape: true, mimo: false,
        zavri: function () { zavri(); } };
      doStohu(vrstvaBubliny);
    }

    function zavri() {
      window.clearTimeout(casovac);
      if (!bublina) return;
      if (vrstvaBubliny) { zeStohu(vrstvaBubliny); vrstvaBubliny = null; }
      teri.removeAttribute('aria-describedby');
      var mizi = bublina;
      bublina = null;
      mizi.classList.remove('je-otevreno');
      window.setTimeout(function () {
        if (mizi.parentNode) mizi.parentNode.removeChild(mizi);
      }, dobaOdchodu(mizi));
      if (skupina.otevrena === teri) skupina.otevrena = null;
      window.clearTimeout(skupina.casovac);
      skupina.casovac = window.setTimeout(function () {
        skupina.prodleva = true;
      }, PRESKOK_NAPOVEDY);
    }

    function najeti() {
      window.clearTimeout(casovac);
      if (!skupina.prodleva) { otevri(); return; }
      casovac = window.setTimeout(otevri, PRODLEVA_NAPOVEDY);
    }

    teri.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;  // dotyk je stisk, ne najetí
      najeti();
    });
    teri.addEventListener('pointerleave', zavri);
    teri.addEventListener('pointerdown', zavri);
    teri.addEventListener('focus', function () {
      // Jenom zaostření z klávesnice. Zaostření myší už nese bublinu
      // z najetí a zaostření skriptem (obchůzka bran) není čtení.
      if (teri.matches(':focus-visible')) otevri();
    });
    teri.addEventListener('blur', zavri);
  }

  // ============================================================
  // VIZITKA ŽIVÁ
  //
  // Přepis HoverCard z react-hover-card:1.1.23. Mechanika je táž jako
  // u bubliny výš: plocha nad stránkou otevřená najetím nebo
  // zaostřením, zavřená odjezdem a Escapem, se sdíleným zpožděním
  // skupiny. Liší se obsahem a tím i tím, jak k němu přichází: vizitka
  // unese strukturu, takže si ji vezme KLONEM prvku, na který ukazuje
  // značka data-karta. Vzorník tak má tvar karty jednou jako statickou
  // ukázku a appka píše obsah jednou na jednom místě.
  //
  // Role tooltip je ze zadání D4; spoušť pak nese aria-describedby,
  // aby věta u tlačítka měla kam mířit, když kartu čte odečítač.
  //
  // KARTA DĚDÍ SKIN SPOUŠTĚ. Leží v <body>, kde skin nemá, a ve vzorníku
  // stojí panel Den vedle panelu Noc; bez přepsání by karta otevřená
  // z Noci dojela vybarvená pro Den.
  // ============================================================

  function vizitka(terc) {
    var vzor = document.querySelector(terc.getAttribute('data-karta'));
    if (!vzor) return;
    var skupina = skupinaProNapovedu(terc);
    var karta = null;
    var casovac = 0;
    var zaznamVrstvy = null;

    function otevri() {
      if (karta) return;
      karta = vzor.cloneNode(true);
      karta.removeAttribute('id');
      karta.removeAttribute('hidden');
      karta.classList.remove('je-otevreno');
      /* Klon žije svým životem nad stránkou: nesmí nést identifikátory
         vzoru ani háčky stavů vzorníku (.je-najeti a spol.), jinak by
         ukázka stavu přeběhla do živé karty. */
      [].slice.call(karta.querySelectorAll('[id]')).forEach(function (p) { p.removeAttribute('id'); });
      [].slice.call(karta.querySelectorAll('.je-najeti, .je-stisk, .je-zaostreno')).forEach(function (p) {
        p.classList.remove('je-najeti', 'je-stisk', 'je-zaostreno');
      });
      karta.setAttribute('role', 'tooltip');
      karta.id = 'vizitka-' + (++poradiBubliny);
      karta.classList.add('plovouci');
      var skin = terc.closest('.skin-noc');
      if (skin) karta.classList.add('skin-noc');
      document.body.appendChild(karta);
      umistiBublinu(karta, terc);
      // Třída se sází až po umístění, aby příchod nejel z místa, kde
      // karta být nemá; stejný dvaakrát fáze jako u bubliny.
      karta.getBoundingClientRect();
      karta.classList.add('je-otevreno');
      terc.setAttribute('aria-describedby', karta.id);
      skupina.otevrena = terc;
      window.clearTimeout(skupina.casovac);
      skupina.prodleva = false;
      zaznamVrstvy = { el: karta, spoust: terc, escape: true, mimo: false,
        zavri: function () { zavri(); } };
      doStohu(zaznamVrstvy);
    }

    function zavri() {
      window.clearTimeout(casovac);
      if (!karta) return;
      if (zaznamVrstvy) { zeStohu(zaznamVrstvy); zaznamVrstvy = null; }
      terc.removeAttribute('aria-describedby');
      var mizi = karta;
      karta = null;
      mizi.classList.remove('je-otevreno');
      window.setTimeout(function () {
        if (mizi.parentNode) mizi.parentNode.removeChild(mizi);
      }, dobaOdchodu(mizi));
      if (skupina.otevrena === terc) skupina.otevrena = null;
      window.clearTimeout(skupina.casovac);
      skupina.casovac = window.setTimeout(function () {
        skupina.prodleva = true;
      }, PRESKOK_NAPOVEDY);
    }

    function najeti() {
      window.clearTimeout(casovac);
      if (!skupina.prodleva) { otevri(); return; }
      casovac = window.setTimeout(otevri, PRODLEVA_VIZITKY);
    }

    terc.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      najeti();
    });
    terc.addEventListener('pointerleave', zavri);
    terc.addEventListener('focus', function () {
      // Klávesnice čekat nemá, stejně jako u bubliny.
      if (terc.matches(':focus-visible')) otevri();
    });
    terc.addEventListener('blur', zavri);
  }

  // ============================================================
  // KALENDÁŘ, KLÁVESNICE
  //
  // Mapa kláves je z react-day-picker 10.0.1: šipky mění den po dnech
  // a týdnech, Home a End jdou na kraj, PageUp a PageDown mění měsíc.
  // Šipky i Home/End obstarává putovní tabindex nad mřížkou, protože
  // mřížka je sedm sloupců a šipka vodorovně je sousední buňka; tenhle
  // oddíl tedy řeší jen to, co přesahuje jeden měsíc:
  //
  //   PageUp/PageDown předají úkon tlačítku s značkou
  //   data-kalendar-krok="-1" resp. "1", tedy témuž tlačítku, které
  //   měsíc přepíná kliknutím.
  //
  // OBSAH MŘÍŽKY: kdo si ho nakreslí sám, ten si ho nechá (dny jsou
  // často data obrazovky). Kdo mřížku nechá prázdnou, dostane od vlny 16
  // holý měsíc od nářadí, protože prázdný panel je vada, ne rozhodnutí.
  // Podrobně v oddílu MĚSÍČNÍ MŘÍŽKA níž.
  //
  // Zachytávací fáze a stopPropagation jsou nutné: chůze šipkami níž
  // mapuje PageUp na "první prvek", což je v kalendáři jiný úkon.
  // ============================================================

  /* ============================================================
     MĚSÍČNÍ MŘÍŽKA. react-day-picker 10.0.1, anatomie a fixedWeeks.

     PROČ TO OD VLNY 16 KRESLÍ NÁŘADÍ. Do vlny 16 mřížku neplnil nikdo:
     skript, který ji plní, ležel uvnitř preview/knihovna.html, tedy ve
     vzorníku. Značka data-datum proto ve vzorníku fungovala a v appce
     otevřela PRÁZDNÝ panel. NAMĚŘENO na sestavené appce (Playwright,
     402 na 874, zkušební .q-datum ve .stage): po otevření panelu
     0 buněk .q-den v mřížce, nadpis zůstal na "Month", krok měsíce
     nedělal nic a výběr dne nezapsal do pole nic. Po opravě 42 buněk,
     nadpis "September 2026", krok měsíce na "October 2026" a výběr dne
     zapsal do pole "Sep 10, 2026".

     KRESLÍ SE JEN DO PRÁZDNÉ MŘÍŽKY. Kdo si dny plní sám, protože v nich
     nese vlastní data (kalendář obrazovky, volič dne s vypnutou
     minulostí, vzorník), má je v mřížce dřív, než nářadí navěsí, a to
     mu do nich nesahá ani je nepřekresluje: se svou mřížkou si pak řídí
     i krok měsíce a výběr dne sám, jinak by úkon proběhl dvakrát.

     ŠEST TÝDNŮ VŽDYCKY, tedy 42 buněk: mřížka nemění výšku mezi měsíci
     a panel pod ní neposkakuje. Je to fixedWeeks z balíčku. Dny mimo
     měsíc jsou tlumené a vypnuté, protože je balíček ve výchozím stavu
     nevybírá; dnešek nese aria-current="date", vybraný aria-selected.

     TÝDEN ZAČÍNÁ PONDĚLKEM, tak jako všude jinde v appce. Hlavička
     .q-kalendar-tyden stojí ve značce a začíná Mo, takže mřížka, která
     by začínala nedělí, by seděla o den vedle.

     POČÁTEČNÍ MĚSÍC SE ČTE Z POLE, když kalendář stojí uvnitř .q-datum
     a v poli je datum, které se dá přečíst. Panel se pak otevře nad tím,
     co v poli je, ne nad dneškem: kdo si datum napsal rukou, chce ho
     v kalendáři zkontrolovat, ne hledat.
     ============================================================ */
  var MESICE_CELE = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var MESICE_ZKRATKY = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /** Text pole zpátky na datum. Vrací null, když se to přečíst nedá:
      kalendář otevřený nad vymyšleným měsícem je horší než nad dneškem.
      Tvar je "Sep 4, 2026", tentýž, jaký do pole zapisuje datum(). */
  function zTextuDne(text) {
    var kus = String(text || '').replace(',', ' ').split(/\s+/).filter(function (x) { return x; });
    if (kus.length < 3) return null;
    var m = MESICE_ZKRATKY.indexOf(kus[0]);
    if (m < 0) m = MESICE_CELE.indexOf(kus[0]);
    if (m < 0) return null;
    var den = Number(kus[1]), rok = Number(kus[2]);
    if (!isFinite(den) || !isFinite(rok) || den < 1 || den > 31) return null;
    var d = new Date(rok, m, den);
    return (d.getMonth() === m && d.getDate() === den) ? d : null;
  }

  function tyzDen(a, b) {
    return !!a && !!b && a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function mesicniMrizka(obal, mrizka) {
    var dnes = new Date();
    var pole = obal.closest ? obal.closest('.q-datum') : null;
    var vstup = pole ? pole.querySelector('input') : null;
    var vybrano = vstup ? zTextuDne(vstup.value) : null;
    var zacatek = vybrano || dnes;
    var mesic = new Date(zacatek.getFullYear(), zacatek.getMonth(), 1);
    var nadpis = obal.querySelector('.mesic');

    function kresli() {
      var r = mesic.getFullYear(), m = mesic.getMonth();
      if (nadpis) nadpis.textContent = MESICE_CELE[m] + ' ' + r;
      // Pondělí je nula, getDay má nulu na neděli.
      var pred = (new Date(r, m, 1).getDay() + 6) % 7;
      mrizka.textContent = '';
      for (var i = 0; i < 42; i++) {
        var d = new Date(r, m, 1 - pred + i);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'q-den';
        b.textContent = String(d.getDate());
        if (d.getMonth() !== m) {
          b.classList.add('mimo');
          b.disabled = true;
        } else {
          if (tyzDen(d, dnes)) {
            b.classList.add('dnes');
            b.setAttribute('aria-current', 'date');
          }
          if (tyzDen(d, vybrano)) b.setAttribute('aria-selected', 'true');
        }
        mrizka.appendChild(b);
      }
      // Nové buňky nemají krok Tabu rozdělený, skupina si ho srovná.
      srovnejSkupiny(mrizka);
    }

    /* Přepnutí měsíce vrací zaostření na tentýž den, když bylo uvnitř
       mřížky: klávesnice nesmí spadnout na body jen proto, že se obsah
       překreslil. Je to totéž chování, jaké má goToMonth v balíčku. */
    function prepni(krok) {
      var cislo = null;
      if (mrizka.contains(document.activeElement)) {
        cislo = Number(document.activeElement.textContent);
      }
      mesic = new Date(mesic.getFullYear(), mesic.getMonth() + krok, 1);
      kresli();
      if (!cislo) return;
      var volne = [].slice.call(mrizka.querySelectorAll('.q-den:not([disabled])'));
      var cil = volne.filter(function (b) { return Number(b.textContent) === cislo; })[0];
      if (!cil) cil = volne[volne.length - 1];
      if (cil) cil.focus();
    }

    [].slice.call(obal.querySelectorAll('[data-kalendar-krok]')).forEach(function (t) {
      t.addEventListener('click', function () { prepni(Number(t.getAttribute('data-kalendar-krok')) || 0); });
    });

    /* Výběr dne. Mřížka se při něm NEPŘEKRESLUJE, jen se přestěhuje
       aria-selected: datum() poslouchá tentýž klik o patro výš a ptá se,
       jestli je stisknutá buňka pořád v ploše. Překreslení by ji z DOM
       vyndalo dřív, než se na to zeptá, a do pole by se nezapsalo nic. */
    mrizka.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.q-den') : null;
      if (!b || !mrizka.contains(b) || b.disabled) return;
      [].slice.call(mrizka.querySelectorAll('[aria-selected]')).forEach(function (x) {
        x.removeAttribute('aria-selected');
      });
      b.setAttribute('aria-selected', 'true');
      vybrano = new Date(mesic.getFullYear(), mesic.getMonth(), Number(b.textContent));
    });

    kresli();
  }

  function kalendar(obal) {
    var mrizka = obal.querySelector('.q-kalendar-mrizka') || obal;
    // Prázdnou mřížku naplní rodina, plnou nechá být. Důvod je v oddílu
    // MĚSÍČNÍ MŘÍŽKA výš a stojí na něm, že se úkon neprovede dvakrát.
    if (mrizka !== obal && !mrizka.querySelector('.q-den')) mesicniMrizka(obal, mrizka);
    if (!mrizka.hasAttribute('data-putovni')) {
      mrizka.setAttribute('data-putovni', 'obe');
      mrizka.setAttribute('data-putovni-prvek', '.q-den');
    }
    if (!putovniMapa.has(mrizka)) putovni(mrizka);
    mrizka.addEventListener('keydown', function (e) {
      if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
      var krok = obal.querySelector('[data-kalendar-krok="' + (e.key === 'PageUp' ? '-1' : '1') + '"]');
      if (!krok) return;
      e.preventDefault();
      e.stopPropagation();
      krok.click();
    }, true);
  }

  // ============================================================
  // SBALENÝ ODDÍL, DVOUSTAVOVÉ TLAČÍTKO
  //
  // Collapsible z react-collapsible:1.1.20. Hlava nese aria-expanded
  // a aria-controls (:66 a :67). Balíček měří výšku obsahu do vlastní
  // proměnné (--radix-collapsible-content-height, :133); tady se od
  // vlny D4 (docs/24-vlna5-design.md) měření odpouští úplně: tělo je
  // mřížka s řádkem 0fr a otevřením jde na 1fr, takže přechod jede na
  // skutečnou výšku bez jediného čísla ve skriptu. Skript tak přepíná
  // jen třídy a atributy, kresba zůstává v knihovna.css.
  //
  // Toggle z react-toggle:1.1.18 je proti tomu jeden řádek: klikne se,
  // překlopí se aria-pressed a data-state (:25 a :26). Stav nese
  // atribut, ne třída, protože ho musí přečíst i odečítač obrazovky.
  // ============================================================

  function sbaleni(hlava) {
    var telo = document.getElementById(hlava.getAttribute('aria-controls') || '');
    if (!telo) {
      telo = hlava.nextElementSibling;
      if (telo && !telo.id) telo.id = 'sbaleni-' + (++poradiBubliny);
      if (telo) hlava.setAttribute('aria-controls', telo.id);
    }
    if (!telo) return;
    if (!hlava.hasAttribute('aria-expanded')) hlava.setAttribute('aria-expanded', 'false');
    if (!telo.getAttribute('role')) telo.setAttribute('role', 'region');

    function preklop() {
      var otevreno = hlava.getAttribute('aria-expanded') === 'true';
      var nove = !otevreno;
      hlava.setAttribute('aria-expanded', nove ? 'true' : 'false');
      var obal = telo.parentElement;
      if (obal) obal.classList.toggle('otevrena', nove);
      telo.classList.toggle('je-otevreno', nove);
    }

    hlava.addEventListener('click', preklop);
  }

  function klopka(tl) {
    if (!tl.hasAttribute('aria-pressed')) tl.setAttribute('aria-pressed', 'false');
    tl.addEventListener('click', function () {
      var zap = tl.getAttribute('aria-pressed') === 'true';
      tl.setAttribute('aria-pressed', zap ? 'false' : 'true');
    });
  }

  // ============================================================
  // PŘEPÍNACÍ SKUPINA
  //
  // Přepis ToggleGroup z react-toggle-group:1.1.19. Balíček je jen
  // RovingFocusGroup (tenhle soubor ho má výš jako putovní tabindex)
  // plus pravidlo pro výběr, a o tohle pravidlo tady jde:
  //
  //   data-prepinac="jeden"  jedna volba z několika. ARIA mluví
  //                          radiogroupem: obal role=radiogroup, prvky
  //                          role=radio a stav aria-checked. Enter
  //                          potvrdí vybraný prvek, šipky přesouvají.
  //   data-prepinac="vice"   nezávislé přepínače vedle sebe. Prvky
  //                          zůstávají buttony a stav nese aria-pressed,
  //                          stejně jako u samotné klopky výš.
  //
  // STAV SE ZAPISUJE VŽDY DO OBOJÍCH ATRIBUTŮ NAJEDNOU. Čtenář je
  // odečítač, který u rádia chce aria-checked; kresba knihovny a staré
  // obrazovky ale čtou aria-pressed (.q-segment[aria-pressed="true"]).
  // Kdyby skript psal jen jeden z nich, rozešel by se viděný stav od
  // řečeného. Dvojí zápis je tedy vědomý, ne nedbalost.
  //
  // Skupina staré značky se pozná i BEZ ZNAČKY: když každý prvek
  // putovní skupiny nese aria-pressed, je to přepínací skupina typu
  // jeden, protože přesně tak vypadá (navěšení níž). Bez toho by
  // segmenty vzorníku zůstaly u pouhé chůze šipkami a výběr by
  // klávesnice nezvládla vůbec.
  // ============================================================

  function prepinac(skupina, rezim) {
    rezim = rezim || skupina.getAttribute('data-prepinac') || 'jeden';
    if (!putovniMapa.has(skupina)) putovni(skupina);
    var jednoduchy = rezim !== 'vice';
    var sel = skupina.getAttribute('data-putovni-prvek') || PRVKY_SKUPINY;

    function polozky() {
      return [].slice.call(skupina.querySelectorAll(sel)).filter(function (p) {
        var druh = p.closest('[data-prepinac], [data-putovni]');
        return druh === skupina && !p.disabled && p.getAttribute('aria-disabled') !== 'true';
      });
    }

    function zapnuto(p) {
      return p.getAttribute('aria-checked') === 'true' ||
        p.getAttribute('aria-pressed') === 'true';
    }

    /* Dvojí zápis stavu, důvod je v hlavičce oddílu. */
    function pis(p, zap) {
      p.setAttribute('aria-checked', zap ? 'true' : 'false');
      p.setAttribute('aria-pressed', zap ? 'true' : 'false');
    }

    function srovnejRole() {
      /* Obecná role "group" se u jednoho výběru povyšuje na
         radiogroup, jaký balíček kreslí sám; konkrétní role (menu,
         tablist) se nenechávají, protože říkají něco jiného. */
      var role = skupina.getAttribute('role');
      if (!role || (jednoduchy && role === 'group')) {
        skupina.setAttribute('role', jednoduchy ? 'radiogroup' : 'group');
      }
      polozky().forEach(function (p) {
        if (!p.getAttribute('role')) p.setAttribute('role', jednoduchy ? 'radio' : 'button');
        pis(p, zapnuto(p));
      });
    }
    srovnejRole();

    function prepni(p) {
      if (jednoduchy) {
        polozky().forEach(function (x) { pis(x, x === p); });
      } else {
        pis(p, !zapnuto(p));
      }
    }

    skupina.addEventListener('click', function (e) {
      var p = e.target.closest ? e.target.closest(sel) : null;
      if (!p || !skupina.contains(p)) return;
      prepni(p);
    });

    return { prepni: prepni, polozky: polozky };
  }

  // ============================================================
  // NAVĚŠENÍ PODLE ZNAČEK
  //
  // Obrazovka nic nevolá. Napíše značku do fragmentu a chování se
  // nasadí samo, i na to, co v DOM vznikne až za hodinu: appka kreslí
  // obsah modulů při každé změně dat, takže jednorázový průchod po
  // načtení by chytil jenom rám.
  //
  // Každý prvek se navěšuje jednou. Drží to WeakSet, ne atribut:
  // atribut by se objevil v sestaveném souboru a brána shody by
  // porovnávala značku, kterou tam nikdo nenapsal.
  // ============================================================

  var navesene = new WeakMap();
  var vrstvy = new WeakMap();

  /* Navěšeno se pamatuje PO CHOVÁNÍCH, ne po prvcích. Jeden prvek jich
     nese víc naráz: nabídka je vrstva, skupina s putovním tabindexem
     a hledání psaním v jednom, a se společnou známkou by se navěsilo
     jen to první z nich. Chytlo se to zkouškou klávesnice: nabídka se
     otevřela a zaostřila, ale šipka v ní nechodila. */
  function jednou(el, co) {
    var mam = navesene.get(el);
    if (!mam) { mam = {}; navesene.set(el, mam); }
    if (mam[co]) return false;
    mam[co] = true;
    return true;
  }


  /* ============================================================
     JEZDEC SEGMENTŮ A ZÁLOŽEK. Kokonut UI morphic-navbar.tsx 1.0.0
     a smooth-tab.tsx 1.0.0, nad Radix ToggleGroup 1.1.19.

     CO PŘIBYLO. Do vlny 15 měly segmenty vybraný stav jen krytím
     (--vybrano) a mezi dvěma segmenty se nic nehýbalo; záložky měly
     ukazatel, ale přecházel left a width, tedy dvě vlastnosti mimo
     povolenou čtveřici (vkus P2, doktrína: jen transform a opacity).

     Jezdec se proto přesouvá FLIPem: poloha se přepíše skokem
     a P.presun (pohyb.js) rozdíl dohraje transformem. Když pohyb.js
     není (staví ho jiné kolo), poloha se prostě přepíše a jezdec
     skočí; skupina tím nepřestane fungovat.

     PUTOVNÍ TABINDEX SI SKUPINA UŽ NESE SAMA (data-putovni výš), tady
     se jen po výběru přesune jezdec. */
  function jezdec(skupina) {
    var pruh = skupina.querySelector('.q-segmenty-jezdec') || skupina.querySelector('.q-tabs-ukazatel');
    if (!pruh) return;
    var segmenty = skupina.classList.contains('q-tabs');
    var xJmeno = segmenty ? '--tab-x' : '--seg-x';
    var wJmeno = segmenty ? '--tab-w' : '--seg-w';

    function polohu() {
      var cil = null;
      var vse = prvkySkupiny(skupina, true);
      for (var i = 0; i < vse.length; i++) { if (jeVybrany(vse[i])) { cil = vse[i]; break; } }
      if (!cil) cil = vse[0];
      if (!cil) return;
      var r = cil.getBoundingClientRect();
      var o = skupina.getBoundingClientRect();
      if (!r.width) return;
      pruh.style.setProperty(xJmeno, Math.round(r.left - o.left) + 'px');
      pruh.style.setProperty(wJmeno, Math.round(r.width) + 'px');
    }

    function posun() {
      var P = window.Etalon && window.Etalon.pohyb;
      if (P && typeof P.presun === 'function') P.presun(pruh, polohu, { rodina: 'prepinac' });
      else polohu();
    }

    skupina.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      // Až po přepnutí stavu: prepinac() sedí na téže skupině a běží
      // v témže kole událostí, takže se čte poloha AŽ po něm.
      window.setTimeout(posun, 0);
    });
    skupina.addEventListener('keyup', function () { window.setTimeout(posun, 0); });
    // První poloha se čte, až má skupina rozměr: navěšuje se dřív, než
    // je obrazovka .view.on, a v display: none je obdélník nulový.
    if (window.requestAnimationFrame) window.requestAnimationFrame(polohu);
    else polohu();
    window.addEventListener('resize', polohu);
  }

  /* ============================================================
     SMĚROVÝ PŘÍCHOD PANELU ZÁLOŽEK. Kokonut UI smooth-tab.tsx 1.0.0.

     Panel přijíždí ze strany, ze které přišla vybraná záložka: šlo se
     doprava, přijede zprava. Odchod jde přes P.odejdi (mode wait, tedy
     starý nejdřív odejde a teprve pak přijede nový), 195 ms odchod
     a 375 příchod, dohromady 570 ms na dva kroky za sebou; strop 0,45 s
     platí na JEDEN sled, ne na dva navazující stavy (doktrína, Doby).

     Panely se hledají podle aria-controls záložky. */
  function panely(skupina) {
    var posledni = -1;
    function ukaz() {
      var vse = prvkySkupiny(skupina, true);
      var index = -1;
      for (var i = 0; i < vse.length; i++) if (jeVybrany(vse[i])) { index = i; break; }
      if (index < 0) return;
      var smer = posledni < 0 ? 0 : (index > posledni ? 1 : -1);
      posledni = index;
      vse.forEach(function (z, i) {
        var id = z.getAttribute('aria-controls');
        var panel = id ? document.getElementById(id) : null;
        if (!panel) return;
        if (i !== index) { panel.hidden = true; return; }
        panel.hidden = false;
        panel.classList.remove('prijel-zprava', 'prijel-zleva');
        if (!smer) return;
        void panel.offsetWidth;
        panel.classList.add(smer > 0 ? 'prijel-zprava' : 'prijel-zleva');
      });
    }
    skupina.addEventListener('click', function () { window.setTimeout(ukaz, 0); });
    skupina.addEventListener('keyup', function () { window.setTimeout(ukaz, 0); });
    ukaz();
  }

  // Clear je skutecne tlacitko, aby hledani nebylo zavisle na WebKitu.
  // Input udalost znovu prepocita filtry pripojene ke hledacimu poli.
  function hledani(el) {
    var vstup = el.querySelector('input[type="search"]');
    if (!vstup) return;
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'q-hledani-clear';
    clear.setAttribute('aria-label', 'Clear search');
    clear.textContent = 'x';
    el.appendChild(clear);
    function srovnej() { clear.hidden = !vstup.value; }
    vstup.addEventListener('input', srovnej);
    vstup.addEventListener('change', srovnej);
    clear.addEventListener('click', function () {
      if (vstup.disabled || vstup.readOnly) return;
      vstup.value = '';
      vstup.dispatchEvent(new Event('input', { bubbles: true }));
      vstup.dispatchEvent(new Event('change', { bubbles: true }));
      vstup.focus();
    });
    srovnej();
  }

  function navesitPrvek(el) {
    if (el.classList.contains('q-hledani') && jednou(el, 'hledani')) hledani(el);
    if (el.hasAttribute('data-vrstva') && jednou(el, 'vrstva')) {
      var druh = el.getAttribute('data-vrstva');
      if (druh === 'dialog' && !el.getAttribute('role')) {
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
      }
      if (druh === 'nabidka' && !el.getAttribute('role')) el.setAttribute('role', 'menu');
      /* Role dialog u popoveru je z balíčku: PopperContent v
         react-popover ji dává vždycky. aria-modal se nedává, protože
         popover obsah za sebou nezastíní a stránka zůstává čitelná;
         Radix ji na Popoveru nemá taky. */
      if (druh === 'popover' && !el.getAttribute('role')) el.setAttribute('role', 'dialog');
      var v = vrstva(el, {
        past: el.getAttribute('data-past') !== 'ne',
        mimo: el.getAttribute('data-mimo') !== 'ne',
        // Popover past nechce (lehká správa zaostření ze zadání D4),
        // ale při zavření se zaostření vrací na spoušť.
        vratit: druh === 'popover',
        // Oba nové znaky jsou dobrovolné. Bez nich se nic nezmění.
        inert: el.getAttribute('data-inert-pozadi') === 'ano',
        zaviradlo: el.hasAttribute('data-zaviradlo')
      });
      vrstvy.set(el, v);
      if (!el.classList.contains('je-otevreno')) el.hidden = true;
    }

    if (el.hasAttribute('data-otevre') && jednou(el, 'otevre')) {
      var kam = document.querySelector(el.getAttribute('data-otevre'));
      if (kam) {
        el.setAttribute('aria-controls', kam.id || '');
        el.setAttribute('aria-expanded', kam.classList.contains('je-otevreno') ? 'true' : 'false');
        if (!el.hasAttribute('aria-haspopup')) {
          el.setAttribute('aria-haspopup', kam.getAttribute('data-vrstva') === 'nabidka' ? 'menu' : 'dialog');
        }
        el.addEventListener('click', function () {
          var v2 = vrstvy.get(kam);
          if (!v2) { navesitPrvek(kam); v2 = vrstvy.get(kam); }
          if (!v2) return;
          if (kam.classList.contains('je-otevreno')) v2.zavri('spoust');
          else v2.otevri(el);
        });
      }
    }

    if (el.hasAttribute('data-putovni') && jednou(el, 'putovni')) {
      putovni(el);
      /* Skupina, kde má každý prvek aria-pressed, je přepínací skupina
         typu jeden, i když značku data-prepinac nemá: přesně tak
         vypadají segmenty starých obrazovek. Dostane chování bez
         značky, jinak by vzorník ukazoval chůzi šipkami a výběr by
         klávesnice neudělala nikdy. */
      if (!el.hasAttribute('data-prepinac')) {
        var kandidati = prvkySkupiny(el, true);
        if (kandidati.length && kandidati.every(function (p) {
          return p.hasAttribute('aria-pressed');
        })) prepinac(el, 'jeden');
      }
    }
    if (el.hasAttribute('data-jezdec') && jednou(el, 'jezdec')) jezdec(el);
    if (el.hasAttribute('data-panel') && jednou(el, 'panel')) panely(el);
    if (el.hasAttribute('data-psani') && jednou(el, 'psani')) psani(el);
    if (el.hasAttribute('data-napoveda') && jednou(el, 'napoveda')) napoveda(el);
    if (el.hasAttribute('data-sbaleni') && jednou(el, 'sbaleni')) sbaleni(el);
    if (el.hasAttribute('data-klopka') && jednou(el, 'klopka')) klopka(el);
    if (el.hasAttribute('data-prepinac') && jednou(el, 'prepinac')) prepinac(el);
    if (el.hasAttribute('data-karta') && jednou(el, 'karta')) vizitka(el);
    if (el.hasAttribute('data-kalendar') && jednou(el, 'kalendar')) kalendar(el);
    if (el.hasAttribute('data-kolotoc') && jednou(el, 'kolotoc')) kolotoc(el);
    if (el.hasAttribute('data-stitky') && jednou(el, 'stitky')) stitky(el);
    if (el.hasAttribute('data-cislo') && jednou(el, 'cislo')) cisloKrok(el);
    if (el.hasAttribute('data-auto') && jednou(el, 'auto')) autoVyska(el);
    if (el.hasAttribute('data-strom') && jednou(el, 'strom')) strom(el);
    if (el.hasAttribute('data-menu-lista') && jednou(el, 'menulista')) menuLista(el);
    if (el.hasAttribute('data-vicevyber') && jednou(el, 'vicevyber')) viceVyber(el);
    if (el.hasAttribute('data-barva') && jednou(el, 'barva')) barva(el);
    if (el.hasAttribute('data-nahrat') && jednou(el, 'nahrat')) nahrat(el);
    if (el.hasAttribute('data-rozsah') && jednou(el, 'rozsah')) rozsah(el);
    if (el.hasAttribute('data-rychla') && jednou(el, 'rychla')) rychla(el);
    if (el.hasAttribute('data-dvojite') && jednou(el, 'dvojite')) dvojite(el);
    if (el.hasAttribute('data-rozbal') && jednou(el, 'rozbal')) rozbal(el);
    if (el.hasAttribute('data-svih') && jednou(el, 'svih')) svih(el);
    if (el.hasAttribute('data-datum') && jednou(el, 'datum')) datum(el);
    if (el.hasAttribute('data-kontext') && jednou(el, 'kontext')) kontext(el);
    if (el.hasAttribute('data-obraz') && jednou(el, 'obraz')) obraz(el);
    if (el.hasAttribute('data-obsah') && jednou(el, 'obsah')) obsah(el);
    if (el.hasAttribute('data-hlas-stack') && jednou(el, 'hlasstack')) hlasStack(el);
    if (el.hasAttribute('data-hlas-pridej') && jednou(el, 'hlaspridej')) {
      el.addEventListener('click', function () {
        var panel = el.closest ? el.closest('.panel') : null;
        var stoh = panel ? panel.querySelector('[data-hlas-stack]') : null;
        if (!stoh) stoh = document.querySelector('[data-hlas-stack]');
        if (!stoh) return;
        navesitPrvek(stoh);
        if (stoh._hlasVzor) stoh._hlasVzor();
      });
    }

  }

  var ZNACKY = '[data-vrstva], [data-otevre], [data-putovni], [data-psani], ' +
    '[data-napoveda], [data-sbaleni], [data-klopka], [data-prepinac], ' +
    '[data-karta], [data-kalendar], [data-jezdec], [data-panel], ' +
    '[data-kolotoc], [data-stitky], [data-cislo], [data-auto], [data-strom], ' +
    '[data-menu-lista], [data-vicevyber], [data-barva], [data-nahrat], ' +
    '[data-rozsah], [data-rychla], [data-dvojite], [data-rozbal], [data-svih], ' +
    '[data-datum], [data-kontext], [data-obraz], [data-obsah], ' +
    '[data-hlas-stack], [data-hlas-pridej], .q-hledani';

  function navesit(koren) {
    koren = koren || document;
    if (koren.nodeType === 1 && koren.matches && koren.matches(ZNACKY)) navesitPrvek(koren);
    if (!koren.querySelectorAll) return;
    [].slice.call(koren.querySelectorAll(ZNACKY)).forEach(navesitPrvek);
  }

  if (window.MutationObserver) {
    new MutationObserver(function (zmeny) {
      for (var i = 0; i < zmeny.length; i++) {
        var pridane = zmeny[i].addedNodes;
        for (var j = 0; j < pridane.length; j++) {
          if (pridane[j].nodeType === 1) navesit(pridane[j]);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { navesit(document); });
  } else {
    navesit(document);
  }


  /* ============================================================
     VLNA DESIGN, NOVE CHOVANI. 19 rodin, zadny novy soubor.

     PROC VSECHNO TADY A NE V OBRAZOVKACH. Stejny duvod jako u puvodni
     desitky chovani v hlavicce: obrazovka si chovani nevola, navěsi se
     samo podle znacky. Kazda funkce nize cte znacku data-*, funguje
     v obou skinech (skiny resi CSS, ne skript), v obou vzhledech
     (plochy je vzhled, ne chovani) a na dotyku i na klavesnici.
     ODKUD CHOVANI JE. Sonner 2.0.7 (stoh hlaseni), HeroUI Carousel
     2.4.26 a Menubar recepty, Radix Menubar 1.2.17, RadioGroup 1.2.15,
     DropdownMenu 2.1.24, ContextMenu 2.2.17, Tabs 1.2.12, Slider
     1.3.11, NumberField, roving-focus 1.1.19, ToggleGroup 1.1.19,
     Popover 1.1.23, shadcn/ui recepty (MultiSelect, TagInput,
     FileUpload, DatePicker nad day-picker 10.0.1), WAI ARIA treeview,
     Motion 13.4.0 (tazeni a pruziny), Recharts 3.10.1 (jiskra jako
     vzor pro obsah KPI). Balicky zustaly ve scratchpadu.
     ============================================================ */

  /* Cislo s carkami pro Kc. Anglicke formatovani (docs/20-upgrade.md,
     rozhodnuti 5): tisice deli carka, mena zustava Kc. */
  function tisice(n) {
    n = Math.round(Number(n) || 0);
    var s = String(Math.abs(n)), vysl = '';
    while (s.length > 3) { vysl = ',' + s.slice(-3) + vysl; s = s.slice(0, -3); }
    return (n < 0 ? '-' : '') + s + vysl;
  }

  /* Zavre vsechny lehke plochy v dokumentu krome vyjimky. Lehka plocha
     je ta, kterou otevira jeden z prepinacu nize pres vrstvu(): Escape
     a tuknuti vedle resi stoh sam, tohle je pro pripad, kdy se otevre
     druha plocha a prvni by visela (dve nabidky vedle sebe). V seznamu
     je od 767 i .q-popover: popover si otevira i tlacitko mimo
     .q-rozbal (viz 1.3.11), takze bez nej by se dve otevrene plochy
     drzely vedle sebe. */
  function zavriOstatni(krome) {
    [].slice.call(document.querySelectorAll(
      '.q-rozbal-plocha.je-otevreno, .q-menu-plocha.je-otevreno, ' +
      '.q-vicevyber-plocha.je-otevreno, .q-datum-plocha.je-otevreno, ' +
      '.q-popover.je-otevreno'
    )).forEach(function (p) {
      if (p !== krome && p.classList.contains('je-otevreno')) {
        var v = vrstvy.get(p);
        if (v) v.zavri('jina');
        else { p.classList.remove('je-otevreno'); p.hidden = true; }
      }
    });
  }
  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('.q-rozbal, .q-menu-polozka, .q-vicevyber, .q-datum, .q-dvojite')) {
      zavriOstatni(null);
    }
  }, true);

  /* Prepinac lehke plochy vedle spouste. Spolecny jmenovatel rozbalu,
     podnabidky, vicenasobneho vyberu, data a deleneho tlacitka: plocha
     bez pasti, s navratem zaostreni na spoust (Popover 1.1.23). */
  function prepinacPlochy(spoust, plocha) {
    var v = vrstva(plocha, { past: false, vratit: true, spoust: spoust });
    vrstvy.set(plocha, v);
    if (!plocha.classList.contains('je-otevreno')) plocha.hidden = true;
    spoust.addEventListener('click', function () {
      if (plocha.classList.contains('je-otevreno')) v.zavri('spoust');
      else { zavriOstatni(plocha); v.otevri(spoust); }
    });
    return v;
  }

  /* STOH HLASENI. Prepis Sonneru 2.0.7: nejvyse 3 videt, starsi se
     skladaji pod ne (resi CSS pres nth-child), samy odchazeji po
     4 s, jdou odsunout tazenim i krizkem, pocet hlasi region. */
  function hlasStack(el) {
    var DOBA = 4000;
    var VZORY = [
      { druh: 'uspech', text: 'Invoice 082 paid, 8,150 Kc.' },
      { druh: '', text: 'Sync finished, 3 changes up.' },
      { druh: 'varovani', text: 'Trial ends in 3 days.' }
    ];
    var poradi = 0;
    function pridej(text, druh) {
      while (el.querySelectorAll('.q-hlas:not(.odchazi)').length >= 3) {
        var nejstarsi = el.querySelectorAll('.q-hlas:not(.odchazi)');
        smaz(nejstarsi[nejstarsi.length - 1]);
      }
      var t = document.createElement('div');
      t.className = 'q-toast q-hlas' + (druh ? ' ' + druh : '');
      t.setAttribute('role', 'status');
      var telo = document.createElement('span');
      telo.className = 'telo';
      telo.textContent = text;
      t.appendChild(telo);
      var x = document.createElement('button');
      x.className = 'q-hlas-zavri';
      x.setAttribute('aria-label', 'Dismiss');
      x.textContent = 'x';
      t.appendChild(x);
      el.insertBefore(t, el.firstChild);
      var cas = window.setTimeout(function () { smaz(t); }, DOBA);
      x.addEventListener('click', function () { window.clearTimeout(cas); smaz(t); });
      tah(t, function () { window.clearTimeout(cas); smaz(t); });
      return t;
    }
    function smaz(t) {
      if (!t || !t.isConnected || t.classList.contains('odchazi')) return;
      t.classList.add('odchazi');
      window.setTimeout(function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 260);
    }
    /* Odsunuti tazenim. Prah 64 bodu vodorovne, svisle se ignoruje,
       aby tah pres stoh nerusil rolovani stranky (touch-action pan-y
       drzi CSS). Klavesnice ma krizek, gesto neni jedina cesta. */
    function tah(t, hotovo) {
      var x0 = null;
      t.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        x0 = e.clientX;
      });
      t.addEventListener('pointermove', function (e) {
        if (x0 === null) return;
        var dx = e.clientX - x0;
        if (Math.abs(dx) > 8) t.style.transform = 'translateX(' + dx + 'px)';
      });
      function pust(e) {
        if (x0 === null) return;
        var dx = e.clientX - x0;
        x0 = null;
        t.style.transform = '';
        if (Math.abs(dx) > 64) hotovo();
      }
      t.addEventListener('pointerup', pust);
      t.addEventListener('pointercancel', function () { x0 = null; t.style.transform = ''; });
    }
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var prvni = el.querySelector('.q-hlas:not(.odchazi)');
        if (prvni) { smaz(prvni); e.stopPropagation(); }
      }
    });
    el._hlasApi = { pridej: pridej };
    if (!el.querySelectorAll('.q-hlas .q-hlas-zavri').length) {
      [].slice.call(el.querySelectorAll('.q-hlas')).forEach(function (t) {
        var x = document.createElement('button');
        x.className = 'q-hlas-zavri';
        x.setAttribute('aria-label', 'Dismiss');
        x.textContent = 'x';
        t.appendChild(x);
        x.addEventListener('click', function () { smaz(t); });
        tah(t, function () { smaz(t); });
      });
    } else {
      [].slice.call(el.querySelectorAll('.q-hlas')).forEach(function (t) {
        var x = t.querySelector('.q-hlas-zavri');
        if (x) x.addEventListener('click', function () { smaz(t); });
        tah(t, function () { smaz(t); });
      });
    }
    el._hlasVzor = function () {
      var v = VZORY[poradi % VZORY.length];
      poradi++;
      pridej(v.text, v.druh);
    };
  }

  /* KOLOTOC. HeroUI Carousel 2.4.26: sipky, tecky, tah prstem.
     Jeden krok Tabu pro cely pas, uvnitr sipky (roving 1.1.19). */
  function kolotoc(el) {
    var pas = el.querySelector('.q-kolotoc-pas');
    var snimky = pas ? [].slice.call(pas.children) : [];
    var tecky = [].slice.call(el.querySelectorAll('.q-kolotoc-tecky [role="tab"]'));
    var zpet = el.querySelector('[data-kolotoc-zpet]');
    var vpred = el.querySelector('[data-kolotoc-vpred]');
    var kde = 0;
    if (!snimky.length) return;
    function jdi(i) {
      kde = ((i % snimky.length) + snimky.length) % snimky.length;
      pas.style.transform = 'translateX(-' + (kde * 100) + '%)';
      tecky.forEach(function (d, k) {
        d.setAttribute('aria-selected', k === kde ? 'true' : 'false');
        d.tabIndex = k === kde ? 0 : -1;
      });
    }
    function krok(d) { jdi(kde + d); }
    if (zpet) zpet.addEventListener('click', function () { krok(-1); });
    if (vpred) vpred.addEventListener('click', function () { krok(1); });
    tecky.forEach(function (d, k) {
      d.addEventListener('click', function () { jdi(k); });
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { krok(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { krok(1); e.preventDefault(); }
      else if (e.key === 'Home') { jdi(0); e.preventDefault(); }
      else if (e.key === 'End') { jdi(snimky.length - 1); e.preventDefault(); }
    });
    var x0 = null;
    pas.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    pas.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0;
      x0 = null;
      if (dx < -40) krok(1);
      else if (dx > 40) krok(-1);
    });
    jdi(0);
  }

  /* STITKY. shadcn TagInput: Enter a carka pridavaji, Backspace na
     prazdnem maze posledni, krizek maze svuj. Duplicita se neprida. */
  function stitky(el) {
    var vstup = el.querySelector('.psani');
    var pocet = el.querySelector('[data-stitky-pocet]');
    if (!vstup) return;
    function texty() {
      return [].slice.call(el.querySelectorAll('.q-chip')).map(function (c) {
        return c.firstChild ? c.firstChild.nodeValue.trim().toLowerCase() : '';
      });
    }
    function hlas() {
      if (pocet) pocet.textContent = texty().length + ' tags.';
    }
    function pridej(raw) {
      var text = (raw || '').trim().replace(/,+$/, '');
      if (!text || texty().indexOf(text.toLowerCase()) >= 0) return;
      var c = document.createElement('span');
      c.className = 'q-chip mala';
      c.appendChild(document.createTextNode(text));
      var x = document.createElement('button');
      x.className = 'smaz';
      x.setAttribute('aria-label', 'Remove ' + text);
      x.textContent = 'x';
      c.appendChild(x);
      el.insertBefore(c, vstup);
      hlas();
    }
    function smazChip(c) {
      if (c && c.parentNode) { c.parentNode.removeChild(c); hlas(); }
    }
    el.addEventListener('click', function (e) {
      var x = e.target.closest ? e.target.closest('.smaz') : null;
      if (x && el.contains(x)) smazChip(x.parentNode);
    });
    vstup.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        pridej(vstup.value);
        vstup.value = '';
      } else if (e.key === 'Backspace' && !vstup.value) {
        var vse = el.querySelectorAll('.q-chip');
        smazChip(vse[vse.length - 1]);
      }
    });
    hlas();
  }

  /* CISLO S KROKEM. Radix NumberField: min, max, krok, spinbutton
     s aria-valuenow. Sipky a Home/End na vstupu, tlacitka pro prst. */
  function cisloKrok(el) {
    var vstup = el.querySelector('input');
    var menis = el.querySelector('[data-cislo-menis]');
    var vic = el.querySelector('[data-cislo-vic]');
    if (!vstup) return;
    function mez(jmeno, nativni, zaloha) {
      var raw = el.getAttribute(jmeno);
      if (raw === null || raw.trim() === '') raw = vstup.getAttribute(nativni);
      return raw !== null && raw.trim() !== '' && isFinite(Number(raw)) ? Number(raw) : zaloha;
    }
    var min = mez('data-min', 'min', 0);
    var max = Math.max(min, mez('data-max', 'max', 100));
    var krok = mez('data-krok', 'step', 1);
    if (!(krok > 0)) krok = 1;
    function desetiny(n) {
      var casti = String(n).toLowerCase().split('e');
      return Math.max(0, (casti[0].split('.')[1] || '').length - Number(casti[1] || 0));
    }
    var presnost = Math.min(12, Math.max(desetiny(min), desetiny(max), desetiny(krok)));
    vstup.setAttribute('role', 'spinbutton');
    vstup.setAttribute('aria-valuemin', String(min));
    vstup.setAttribute('aria-valuemax', String(max));
    function vypnuto() { return vstup.matches(':disabled') || vstup.readOnly; }
    function dej(v, oznam) {
      var pred = vstup.value;
      v = isFinite(Number(v)) ? Number(v) : min;
      v = Math.min(max, Math.max(min, v));
      // Zaokrouhlení na krok od dolní meze a odstranění chyb 0.1 + 0.2.
      if (v !== min && v !== max) v = min + Math.round((v - min) / krok) * krok;
      v = Number(Math.min(max, Math.max(min, v)).toFixed(presnost));
      vstup.value = String(v);
      vstup.setAttribute('aria-valuenow', String(v));
      if (menis) menis.disabled = vypnuto() || v <= min;
      if (vic) vic.disabled = vypnuto() || v >= max;
      if (oznam && pred !== vstup.value) {
        vstup.dispatchEvent(new Event('input', { bubbles: true }));
        vstup.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    function ted() { return Number(vstup.value) || 0; }
    if (menis) menis.addEventListener('click', function () { if (!vypnuto()) dej(ted() - krok, true); });
    if (vic) vic.addEventListener('click', function () { if (!vypnuto()) dej(ted() + krok, true); });
    vstup.addEventListener('change', function () { dej(ted()); });
    vstup.addEventListener('keydown', function (e) {
      if (vypnuto()) return;
      if (e.key === 'ArrowUp') { dej(ted() + krok, true); e.preventDefault(); }
      else if (e.key === 'ArrowDown') { dej(ted() - krok, true); e.preventDefault(); }
      else if (e.key === 'Home') { dej(min, true); e.preventDefault(); }
      else if (e.key === 'End') { dej(max, true); e.preventDefault(); }
    });
    dej(ted());
  }

  /* ROSTOUCI POLE. Vyska podle scrollHeight do 5 radku, pak rolovani.
     Pocitadlo je vzdy videt, ne az pri chybe. */
  function autoVyska(el) {
    var pole = el.querySelector('textarea');
    var pocitadlo = el.querySelector('.q-pole-pocitadlo');
    if (!pole) return;
    var max = Number(el.getAttribute('data-max')) || 0;
    function rust() {
      pole.style.height = 'auto';
      var lh = parseFloat(window.getComputedStyle(pole).lineHeight) || 20;
      var strop = lh * 5 + 16;
      pole.style.height = Math.min(pole.scrollHeight, strop) + 'px';
      pole.style.overflowY = pole.scrollHeight > strop ? 'auto' : 'hidden';
      if (pocitadlo && max > 0) pocitadlo.textContent = pole.value.length + '/' + max;
    }
    pole.addEventListener('input', rust);
    rust();
  }

  /* STROM. WAI ARIA treeview: šipky chodí, šipka vpravo otevírá,
     vlevo zavírá, hvězdička rozbalí vše, Enter vybere. Jeden krok
     Tabu, zbytek tabindex -1.

     ROZBALENÉ VĚTVE ZŮSTÁVAJÍ ROZBALENÉ. Obsah stromu kreslí modul při
     každé změně dat a každý výkres vrátil všechny větve zavřené, takže
     rozkliknutý uzel se po jednom přepisu zase zavřel (položka 759).
     Stav stojí tady, v tomhle Setu, a přežije jen překreslení, ne reload
     stránky. Větši si toho HIG v outline-views žádá: "Retain people's
     expansion choices. If people expand various levels of an outline view
     to reach a specific item, store the state so you can display it again
     the next time." Ta věta sahá přes změny pohledu a návraty, takže Set
     jí neodpovídá. Uložení do localStorage by odpovídalo, ale je to nová
     kategorie lokálních dat, kterou povolí nebo odmítne vlastník.
     Zákaz zapisovat obchodní data na disk z AGENTS.md NENÍ důvodem, proč
     tu stav je: ten se týká obchodních dat, stav rozbalení je stav pohledu.
     Klíč si nese uzel v data-strom-klic a modul si ho před kreslením
     vyhledá v stromJeRozbaleny(). */
  var rozbaleneStromy = new Set();

  function stromJeRozbaleny(klic) {
    return !!klic && rozbaleneStromy.has(klic);
  }

  function strom(el) {
    function viditelne() {
      return [].slice.call(el.querySelectorAll('[role="treeitem"]')).filter(function (p) {
        var rodic = p.parentNode;
        while (rodic && rodic !== el) {
          if (rodic.getAttribute && rodic.getAttribute('role') === 'group' &&
              rodic.hasAttribute('hidden')) return false;
          rodic = rodic.parentNode;
        }
        return true;
      });
    }
    function zaostri(p) {
      viditelne().forEach(function (x) { x.tabIndex = x === p ? 0 : -1; });
      p.focus();
    }
    function rozbal(p, otevrit) {
      var skupina = null;
      [].slice.call(p.children).forEach(function (d) {
        if (d.getAttribute && d.getAttribute('role') === 'group') skupina = d;
      });
      if (!skupina) return;
      if (otevrit === undefined) otevrit = skupina.hasAttribute('hidden');
      if (otevrit) skupina.removeAttribute('hidden');
      else skupina.setAttribute('hidden', '');
      p.setAttribute('aria-expanded', otevrit ? 'true' : 'false');
      var klic = p.getAttribute('data-strom-klic');
      if (klic) {
        if (otevrit) rozbaleneStromy.add(klic);
        else rozbaleneStromy.delete(klic);
      }
    }
    function vyber(p) {
      [].slice.call(el.querySelectorAll('[aria-selected="true"]')).forEach(function (x) {
        x.setAttribute('aria-selected', 'false');
      });
      p.setAttribute('aria-selected', 'true');
    }
    /* Co přijde z kresby už otevřené, to si zapamatuje taky: katalog
       v knihovne.html kreslí větve s atributem rovnou. */
    [].slice.call(el.querySelectorAll('[data-strom-klic][aria-expanded="true"]'))
      .forEach(function (p) { rozbaleneStromy.add(p.getAttribute('data-strom-klic')); });
    el.addEventListener('click', function (e) {
      var radek = e.target.closest ? e.target.closest('[role="treeitem"]') : null;
      if (!radek || !el.contains(radek)) return;
      zaostri(radek);
      vyber(radek);
      if (e.target.closest('.q-strom-radek')) rozbal(radek);
    });
    el.addEventListener('keydown', function (e) {
      var p = document.activeElement;
      if (!p || !el.contains(p) || p.getAttribute('role') !== 'treeitem') return;
      var vse = viditelne();
      var i = vse.indexOf(p);
      if (e.key === 'ArrowDown') { if (vse[i + 1]) zaostri(vse[i + 1]); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { if (vse[i - 1]) zaostri(vse[i - 1]); e.preventDefault(); }
      else if (e.key === 'ArrowRight') {
        if (p.getAttribute('aria-expanded') === 'false') rozbal(p, true);
        else if (vse[i + 1]) zaostri(vse[i + 1]);
        e.preventDefault();
      }
      else if (e.key === 'ArrowLeft') {
        if (p.getAttribute('aria-expanded') === 'true') rozbal(p, false);
        else {
          var rodic = p.parentNode;
          while (rodic && rodic !== el) {
            if (rodic.parentNode && rodic.parentNode.getAttribute &&
                rodic.parentNode.getAttribute('role') === 'treeitem') {
              zaostri(rodic.parentNode);
              break;
            }
            rodic = rodic.parentNode;
          }
        }
        e.preventDefault();
      }
      else if (e.key === 'Home') { if (vse[0]) zaostri(vse[0]); e.preventDefault(); }
      else if (e.key === 'End') { if (vse.length) zaostri(vse[vse.length - 1]); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { vyber(p); e.preventDefault(); }
      else if (e.key === '*') {
        [].slice.call(el.querySelectorAll('[role="treeitem"][aria-expanded="false"]')).forEach(function (x) {
          rozbal(x, true);
        });
        e.preventDefault();
      }
    });
  }

  /* LISTA NABIDEK. Radix Menubar 1.2.17: vodorovne sipky mezi nabidkami,
     dolu otevre, Escape zavira po patrech. Vodorovny pohyb mezi spoustemi
     ridi putovni tabindex (znacka v HTML), tady stoji jen patra. */
  function menuLista(el) {
    var polozky = [].slice.call(el.querySelectorAll('.q-menu-polozka'));
    function otevrena() {
      return polozky.filter(function (p) {
        var pl = p.querySelector('.q-menu-plocha');
        return pl && !pl.hidden;
      });
    }
    function zavriVse() {
      polozky.forEach(function (p) {
        var b = p.querySelector('button');
        var pl = p.querySelector('.q-menu-plocha');
        if (pl && !pl.hidden) { pl.hidden = true; pl.classList.remove('je-otevreno'); }
        if (b) b.setAttribute('aria-expanded', 'false');
      });
    }
    function otevri(p) {
      zavriVse();
      var b = p.querySelector('button');
      var pl = p.querySelector('.q-menu-plocha');
      if (!pl) return;
      pl.hidden = false;
      pl.getBoundingClientRect();
      pl.classList.add('je-otevreno');
      if (b) b.setAttribute('aria-expanded', 'true');
    }
    polozky.forEach(function (p) {
      var b = p.querySelector('button');
      var pl = p.querySelector('.q-menu-plocha');
      if (!b || !pl) return;
      b.addEventListener('click', function () {
        if (!pl.hidden) zavriVse();
        else otevri(p);
      });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          otevri(p);
          var prvni = pl.querySelector('[role="menuitem"]');
          if (prvni) prvni.focus();
          e.preventDefault();
        }
      });
      pl.addEventListener('click', function (e) {
        var m = e.target.closest ? e.target.closest('[role="menuitem"]') : null;
        if (m) zavriVse();
      });
      pl.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { zavriVse(); b.focus(); e.stopPropagation(); }
      });
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && otevrena().length) { zavriVse(); e.stopPropagation(); }
    });
    document.addEventListener('pointerdown', function (e) {
      if (!el.contains(e.target)) zavriVse();
    }, true);
  }

  /* VICENASOBNY VYBER. Tlacitko s poctem + listbox s hledanim.
     Sipky ridi putovni tabindex (znacka v HTML), mezernik flipne
     aria-selected, filtr schovava nevolby. */
  function viceVyber(el) {
    var spoust = el.querySelector('.q-vyber-vstup');
    var plocha = el.querySelector('.q-vicevyber-plocha');
    var filtr = plocha ? plocha.querySelector('input') : null;
    var text = el.querySelector('[data-vicevyber-text]');
    if (!spoust || !plocha) return;
    var v = prepinacPlochy(spoust, plocha);
    function volby() {
      return [].slice.call(plocha.querySelectorAll('[role="option"]'));
    }
    function hlas() {
      var n = volby().filter(function (o) { return o.getAttribute('aria-selected') === 'true'; }).length;
      if (text) text.textContent = n ? n + ' selected' : 'Select tags';
      spoust.setAttribute('aria-label', n ? n + ' tags selected' : 'Select tags');
    }
    plocha.addEventListener('click', function (e) {
      var o = e.target.closest ? e.target.closest('[role="option"]') : null;
      if (!o) return;
      o.setAttribute('aria-selected', o.getAttribute('aria-selected') === 'true' ? 'false' : 'true');
      hlas();
    });
    if (filtr) filtr.addEventListener('input', function () {
      var q = filtr.value.toLowerCase();
      volby().forEach(function (o) {
        o.style.display = o.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none';
      });
    });
    hlas();
  }

  /* BARVA. Radiogroup ze vzorku: sipky vyberaji, klavesa bere volbu
     s sebou (radio chovani, ne toggle). Jeden krok Tabu. */
  function barva(el) {
    function vzorky() { return [].slice.call(el.querySelectorAll('[role="radio"]')); }
    function povolene() {
      return vzorky().filter(function (s) { return !s.matches(':disabled') && s.getAttribute('aria-disabled') !== 'true'; });
    }
    function vyber(s, zaostrit) {
      if (s && povolene().indexOf(s) < 0) return;
      vzorky().forEach(function (x) {
        x.setAttribute('aria-checked', x === s ? 'true' : 'false');
        x.tabIndex = x === s ? 0 : -1;
      });
      if (s && zaostrit) s.focus();
    }
    el.addEventListener('click', function (e) {
      var s = e.target.closest('[role="radio"]');
      if (s && el.contains(s)) vyber(s, false);
    });
    el.addEventListener('keydown', function (e) {
      var vse = povolene();
      if (!vse.length) return;
      var i = vse.indexOf(document.activeElement);
      var cil = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') cil = vse[(i + 1) % vse.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') cil = vse[(Math.max(0, i) - 1 + vse.length) % vse.length];
      else if (e.key === 'Home') cil = vse[0];
      else if (e.key === 'End') cil = vse[vse.length - 1];
      if (cil) { vyber(cil, true); e.preventDefault(); }
    });
    var dostupne = povolene();
    var vybrany = dostupne.filter(function (s) { return s.getAttribute('aria-checked') === 'true'; })[0];
    vyber(vybrany || dostupne[0] || null, false);
  }

  /* NAHRANI. Dropzona: tah zvyrazni, pusteni vypise, tlacitko otevre
     vyber. Skryty vstup zustava zaostritelny (1 bod, ne display none). */
  function nahrat(el) {
    var vstup = el.querySelector('.q-nahrat-vstup');
    var knoflik = el.querySelector('[data-nahrat-knoflik]');
    var popis = el.querySelector('[data-nahrat-popis]');
    if (!vstup) return;
    var vychozi = popis ? popis.textContent : '';
    if (popis) { popis.setAttribute('role', 'status'); popis.setAttribute('aria-live', 'polite'); }
    function hlas(text, chyba) {
      if (popis) popis.textContent = text;
      el.classList.toggle('chyba', !!chyba);
      vstup.setAttribute('aria-invalid', chyba ? 'true' : 'false');
    }
    function chybaSouboru(files) {
      if (!vstup.multiple && files.length > 1) return 'Choose one file at a time.';
      var prijima = (vstup.getAttribute('accept') || '').toLowerCase().split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      var limit = Number(vstup.getAttribute('data-max-bytes')) || 0;
      for (var i = 0; i < files.length; i++) {
        var f = files[i];
        if (prijima.length && !prijima.some(function (typ) {
          if (typ.charAt(0) === '.') return f.name.toLowerCase().slice(-typ.length) === typ;
          if (typ.slice(-2) === '/*') return f.type.toLowerCase().indexOf(typ.slice(0, -1)) === 0;
          return f.type.toLowerCase() === typ;
        })) return f.name + ': this file type is not accepted.';
        if (limit > 0 && f.size > limit) return f.name + ': maximum size is ' + Math.round(limit / 1024 / 1024) + ' MB.';
      }
      return '';
    }
    function soubory() {
      var files = vstup.files;
      var chyba = chybaSouboru(files);
      if (chyba) { vstup.value = ''; hlas(chyba, true); return; }
      hlas(!files.length ? vychozi : (files.length === 1 ? files[0].name : files.length + ' files ready.'), false);
    }
    if (knoflik) knoflik.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!vstup.matches(':disabled')) vstup.click();
    });
    vstup.addEventListener('change', soubory);
    var tahy = 0;
    el.addEventListener('dragenter', function (e) {
      e.preventDefault();
      if (vstup.matches(':disabled')) return;
      tahy++;
      el.classList.add('tahne');
    });
    el.addEventListener('dragover', function (e) { e.preventDefault(); });
    el.addEventListener('dragleave', function () {
      tahy = Math.max(0, tahy - 1);
      if (!tahy) el.classList.remove('tahne');
    });
    el.addEventListener('drop', function (e) {
      e.preventDefault();
      tahy = 0;
      el.classList.remove('tahne');
      if (vstup.matches(':disabled') || !e.dataTransfer || !e.dataTransfer.files.length) return;
      var files = e.dataTransfer.files;
      var chyba = chybaSouboru(files);
      if (chyba) { hlas(chyba, true); return; }
      var prenos = new DataTransfer();
      [].slice.call(files).forEach(function (f) { prenos.items.add(f); });
      vstup.files = prenos.files;
      vstup.dispatchEvent(new Event('input', { bubbles: true }));
      vstup.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  /* ROZSAH. Radix Slider 1.3.11 se dvema palci: sipky, Home/End,
     palce se neprekroci, hodnoty v Kc. Tah prstem po draze. */
  function rozsah(el) {
    function atribut(jmeno, zaloha) {
      var raw = el.getAttribute(jmeno);
      return raw !== null && raw.trim() !== '' && isFinite(Number(raw)) ? Number(raw) : zaloha;
    }
    var min = atribut('data-min', 0);
    var max = Math.max(min, atribut('data-max', 100));
    var od = el.querySelector('[data-rozsah-palec="od"]');
    var dozen = el.querySelector('[data-rozsah-palec="do"]');
    var vypln = el.querySelector('.q-rozsah-vypln');
    var draha = el.querySelector('.q-rozsah-draha');
    var tOd = el.querySelector('[data-rozsah-od]');
    var tDo = el.querySelector('[data-rozsah-do]');
    if (!od || !dozen || !draha) return;
    var rozpeti = max - min;
    var vychoziKrok = rozpeti > 100 ? Math.max(1, Math.round(rozpeti / 100)) : (rozpeti / 100 || 1);
    var krok = atribut('data-krok', vychoziKrok);
    if (!(krok > 0)) krok = vychoziKrok;
    function desetiny(n) {
      var casti = String(n).toLowerCase().split('e');
      return Math.max(0, (casti[0].split('.')[1] || '').length - Number(casti[1] || 0));
    }
    var presnost = Math.min(12, Math.max(desetiny(min), desetiny(max), desetiny(krok)));
    function srovnej(v) {
      v = Math.min(max, Math.max(min, v));
      if (v !== min && v !== max) v = min + Math.round((v - min) / krok) * krok;
      return Number(Math.min(max, Math.max(min, v)).toFixed(presnost));
    }
    function text(v) { return v.toLocaleString('en-US', { maximumFractionDigits: presnost }) + ' Kc'; }
    var stav = { od: srovnej(atribut('data-od', min)), do: srovnej(atribut('data-do', max)) };
    function prekresli() {
      if (stav.od > stav.do) { var p = stav.od; stav.od = stav.do; stav.do = p; }
      var f = function (v) { return rozpeti > 0 ? ((v - min) / rozpeti) * 100 : 0; };
      od.style.left = f(stav.od) + '%';
      dozen.style.left = f(stav.do) + '%';
      if (vypln) { vypln.style.left = f(stav.od) + '%'; vypln.style.width = (f(stav.do) - f(stav.od)) + '%'; }
      [[od, stav.od, 'From', min, stav.do], [dozen, stav.do, 'To', stav.od, max]].forEach(function (t) {
        t[0].setAttribute('aria-valuenow', String(t[1]));
        t[0].setAttribute('aria-valuemin', String(t[3]));
        t[0].setAttribute('aria-valuemax', String(t[4]));
        t[0].setAttribute('aria-valuetext', text(t[1]));
        t[0].setAttribute('aria-label', t[2] + ', ' + text(t[1]));
      });
      if (tOd) tOd.textContent = text(stav.od);
      if (tDo) tDo.textContent = text(stav.do);
    }
    function palec(p, jmeno) {
      function vypnuto() { return !rozpeti || p.matches(':disabled') || p.getAttribute('aria-disabled') === 'true'; }
      p.addEventListener('keydown', function (e) {
        if (vypnuto()) return;
        var v = stav[jmeno];
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v -= krok;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v += krok;
        else if (e.key === 'Home') v = min;
        else if (e.key === 'End') v = max;
        else if (e.key === 'PageDown') v -= krok * 10;
        else if (e.key === 'PageUp') v += krok * 10;
        else return;
        e.preventDefault();
        v = srovnej(v);
        if (jmeno === 'od') stav.od = Math.min(Math.max(v, min), stav.do);
        else stav.do = Math.max(Math.min(v, max), stav.od);
        prekresli();
      });
      p.addEventListener('pointerdown', function (e) {
        if (vypnuto() || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault();
        try { p.setPointerCapture(e.pointerId); } catch (chyba) { /* starsi prohlizec */ }
        function tah(e2) {
          var r = draha.getBoundingClientRect();
          if (!(r.width > 0)) return;
          var f = (e2.clientX - r.left) / r.width;
          var v = srovnej(min + f * rozpeti);
          if (jmeno === 'od') stav.od = Math.min(Math.max(v, min), stav.do);
          else stav.do = Math.max(Math.min(v, max), stav.od);
          prekresli();
        }
        function pust() {
          p.removeEventListener('pointermove', tah);
          p.removeEventListener('pointerup', pust);
          p.removeEventListener('pointercancel', pust);
          p.removeEventListener('lostpointercapture', pust);
        }
        p.addEventListener('pointermove', tah);
        p.addEventListener('pointerup', pust);
        p.addEventListener('pointercancel', pust);
        p.addEventListener('lostpointercapture', pust);
      });
    }
    palec(od, 'od');
    palec(dozen, 'do');
    prekresli();
  }

  /* RYCHLA VOLBA. MUI SpeedDial 9.3.1: hlavni prepinac, akce s popiskem,
     Escape zavira a vraci zaostreni. Otevreni postupne (resi pohyb.css). */
  function rychla(el) {
    var hlavni = el.querySelector('.q-fab');
    var akce = [].slice.call(el.querySelectorAll('.q-rychla-akce'));
    if (!hlavni) return;
    function otevri(zavrit) {
      var bude = zavrit === undefined ? !el.classList.contains('je-otevreno') : !zavrit;
      el.classList.toggle('je-otevreno', bude);
      hlavni.setAttribute('aria-expanded', bude ? 'true' : 'false');
      akce.forEach(function (a) { a.hidden = !bude; });
      if (!bude) hlavni.focus();
    }
    hlavni.addEventListener('click', function () { otevri(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.classList.contains('je-otevreno')) {
        otevri(true);
        e.stopPropagation();
      }
    });
    document.addEventListener('pointerdown', function (e) {
      if (el.classList.contains('je-otevreno') && !el.contains(e.target)) otevri(true);
    }, true);
  }

  /* DELENE TLACITKO. MUI SplitButton 9.3.1: hlavni akce sedi vlevo,
     sipka vedle ni otevira varianty. Rodina obsluhuje SIPKU A NIC JINEHO.

     DO VLNY 16 PREPISOVALA HLAVNIMU TLACITKU POPISEK na "Saving..."
     a po 400 ms na "Saved" a po dalsich 1200 ms zpatky. To je chovani
     UKAZKY z pultu, kde za tlacitkem nic nestoji, a v ostrem provozu
     lze dvakrat: naslepo tvrdi, ze se ukon povedl (nikdo se nezeptal,
     jestli povedl, a ukon nemusel nic ukladat), a zaroven prepsanim
     textContentu zahodi slot data-p, takze modul, ktery si do tlacitka
     pise vlastni popisek, uz nema kam psat.

     NAMERENO na sestavene appce (Playwright, 402 na 874, probni
     .q-dvojite v .stage): tuknuti na hlavni tlacitko "Issue" dalo po
     100 ms "Saving..." a po 600 ms "Saved". Po oprave zustava "Issue"
     v obou casech a panel variant se dal otevrit stejne jako driv.

     Kdo chce hlasit prubeh ukonu, hlasi si ho sam: rodina o ukonu nic
     nevi. Dusledkem je, ze hlavni tlacitko smi nest data-p a smi ho
     prepisovat modul, coz je jediny zpusob, jak muze delene tlacitko
     stat na skutecne fakture. */
  function dvojite(el) {
    var sipka = el.querySelector('.q-btn.sipka');
    var plocha = el.querySelector('.q-rozbal-plocha');
    if (sipka && plocha) prepinacPlochy(sipka, plocha);
  }

  /* ROZBAL. DropdownMenu 2.1.24: sipky ridi putovni tabindex (znacka
     v HTML), vyber zavira, Escape vraci zaostreni na spoust. */
  function rozbal(el) {
    var spoust = el.querySelector('button');
    var plocha = el.querySelector('.q-rozbal-plocha');
    if (!spoust || !plocha) return;
    prepinacPlochy(spoust, plocha);
    plocha.addEventListener('click', function (e) {
      var m = e.target.closest ? e.target.closest('[role="menuitem"]') : null;
      if (m) {
        var v = vrstvy.get(plocha);
        if (v) v.zavri('volba');
      }
    });
  }

  /* SVIHNUTI. Tah prstem po radku, prah 40 bodu, navrat pruzinou
     (resi pohyb.css tridou navrat). Kazda akce je i tlacitko, takze
     klavesnice gesto nepotrebuje: sipka vlevo otevre, vpravo zavre. */
  function svih(el) {
    var obsah = el.querySelector('.q-svih-obsah');
    if (!obsah) return;
    var SIRKA = 128, PRAH = 40;
    var x0 = null, dx = 0, otevreno = el.classList.contains('otevreno');
    function kresli() { obsah.style.transform = dx ? 'translateX(' + dx + 'px)' : ''; }
    obsah.addEventListener('pointerdown', function (e) {
      x0 = e.clientX - dx;
      obsah.classList.remove('navrat');
    });
    obsah.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      dx = Math.min(0, Math.max(-SIRKA, e.clientX - x0));
      kresli();
    });
    function pust() {
      if (x0 === null) return;
      x0 = null;
      otevreno = dx < -PRAH;
      dx = otevreno ? -SIRKA : 0;
      obsah.classList.add('navrat');
      obsah.classList.toggle('posunuto', otevreno);
      kresli();
    }
    obsah.addEventListener('pointerup', pust);
    obsah.addEventListener('pointercancel', pust);
    obsah.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' && !otevreno) {
        otevreno = true; dx = -SIRKA;
        obsah.classList.add('posunuto');
        kresli();
        e.preventDefault();
      } else if (e.key === 'ArrowRight' && otevreno) {
        otevreno = false; dx = 0;
        obsah.classList.remove('posunuto');
        kresli();
        e.preventDefault();
      }
    });
  }

  /* DATUM. Pole + kalendar (day-picker 10.0.1 anatomie, Popover 1.1.23
     panel bez pasti). Mrizku plni kalendar() nad znackou data-kalendar,
     tady se resi jen zapis vybraneho dne do pole ve tvaru Sep 4, 2026
     a navrat zaostreni na tlacitko.

     MESIC SE CTE Z NADPISU .mesic, a to cely: kalendar do nej pise
     "September 2026" a tabulka niz si z toho udela zkratku. Kratsi
     zapis nadpisu by tenhle prevod rozbil. */
  function datum(el) {
    var vstup = el.querySelector('input');
    var spoust = el.querySelector('[aria-haspopup="dialog"]');
    var plocha = el.querySelector('.q-datum-plocha');
    if (!vstup || !spoust || !plocha) return;
    var MESICE = { January: 'Jan', February: 'Feb', March: 'Mar', April: 'Apr', May: 'May', June: 'Jun', July: 'Jul', August: 'Aug', September: 'Sep', October: 'Oct', November: 'Nov', December: 'Dec' };
    var v = prepinacPlochy(spoust, plocha);
    plocha.addEventListener('click', function (e) {
      var den = e.target.closest ? e.target.closest('.q-den') : null;
      if (!den || den.disabled || !plocha.contains(den)) return;
      var nadpis = plocha.querySelector('.mesic');
      var text = nadpis ? nadpis.textContent : '';
      var casti = text.split(' ');
      var mesic = MESICE[casti[0]] || casti[0] || '';
      vstup.value = mesic + ' ' + den.textContent + ', ' + (casti[1] || '');
      v.zavri('volba');
      spoust.focus();
    });
  }

  /* TUKNUTI, KTERE PATRI DLOUHEMU STISKU, SE ZAHAZUJE.

     PROC. Prohlizec po zvednuti prstu posle za pointerupem jeste
     obycejny click. Radek, nad kterym mistni nabidka vyjela, ale casto
     nese data-go, takze obsluha ramu v app.js:1988 odesla na jinou
     obrazovku a nabidka zustala viset nad ni. NAMERENO na sestavene
     appce (Playwright, 402 na 874, probni radek s data-go a data-kontext
     v .stage): dlouhy stisk 650 ms otevrel nabidku a tyz stisk zaroven
     prepnul pohled z prazdneho na "kasa", nabidka pritom zustala videt.
     Po oprave pohled zustava a nabidka stoji nad svym radkem.

     JAK. Jedna zabrana pro cely soubor, ne jedna na kazdy prvek: naraz
     se dlouze drzi vzdycky jen jedno misto. Posluchac sedi v zachytavaci
     fazi na dokumentu, tedy driv nez kterykoli delegovany posluchac
     obrazovky nebo ramu, a zahodi PRAVE JEDEN nasledujici click.
     Okno 700 ms je tam pro pripad, ze click nedojde vubec (prst se
     zvedne mimo, pointercancel): bez nej by zabrana cekala do prvniho
     dalsiho tuknuti a snedla ho.

     Radix dela totez: ContextMenu 2.2.17 si po dlouhem stisku vezme
     onClick a zahodi ho, aby se pod otevrenou nabidkou nic neprovedlo.

     Timhle prestavaji byt potreba mistni zabrany v modulech, ktere
     rodinu nasadily (10-cas.js a 40-obchod.js, vlna 16). */
  var zahodKlik = null;
  function zahodPristiKlik() {
    if (zahodKlik) window.clearTimeout(zahodKlik);
    zahodKlik = window.setTimeout(function () { zahodKlik = null; }, 700);
  }
  document.addEventListener('click', function (e) {
    if (!zahodKlik) return;
    window.clearTimeout(zahodKlik);
    zahodKlik = null;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  /* MISTNI NABIDKA. Radix ContextMenu 2.2.17: prave tlacitko i dlouhy
     stisk (500 ms, jen dotyk), otevreni v bode, Escape, sipky ridi
     putovni tabindex (znacka v HTML). */
  function kontext(el) {
    var plocha = el.querySelector('.q-kontext');
    if (!plocha) return;
    var v = vrstva(plocha, { past: false, vratit: false });
    vrstvy.set(plocha, v);
    if (!plocha.classList.contains('je-otevreno')) plocha.hidden = true;
    function otevri(x, y) {
      var r = el.getBoundingClientRect();
      plocha.style.left = Math.max(0, Math.min(x - r.left, r.width - 190)) + 'px';
      plocha.style.top = Math.max(0, y - r.top) + 'px';
      /* Otevreni pres vrstvu: stoh pak resi Escape i tuknuti vedle,
         past se nechte (lehka plocha), zaostreni se nevraci nikam,
         protoze spoust je gesto, ne prvek. */
      v.otevri(null);
      var prvni = plocha.querySelector('[role="menuitem"]');
      if (prvni) prvni.focus();
    }
    function zavri() {
      v.zavri('mimo');
    }
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      otevri(e.clientX, e.clientY);
    });
    var cas = null, bx = 0, by = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      bx = e.clientX; by = e.clientY;
      cas = window.setTimeout(function () {
        otevri(bx, by);
        // Click, ktery za zvednutim prstu prijde, uz nabidce nepatri.
        zahodPristiKlik();
      }, 500);
    });
    ['pointerup', 'pointermove', 'pointercancel'].forEach(function (co) {
      el.addEventListener(co, function () {
        if (cas) { window.clearTimeout(cas); cas = null; }
      });
    });
    plocha.addEventListener('click', function (e) {
      var m = e.target.closest ? e.target.closest('[role="menuitem"]') : null;
      if (m) zavri();
    });
    plocha.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { zavri(); e.stopPropagation(); }
    });
  }

  /* OBRAZ S NAHRADOU. Rozbity odkaz nahradi inicialy, ne prazdny ramecek.
     Bezi i pro obrazky, ktere selhaly driv, nez skript vstal (complete
     a nulova sirka). */
  function obraz(el) {
    var img = el.querySelector('img');
    if (!img) return;
    function nahrad() {
      if (el.querySelector('.q-obraz-nahrada')) return;
      img.style.display = 'none';
      var d = document.createElement('span');
      d.className = 'q-obraz-nahrada';
      d.setAttribute('role', 'img');
      d.setAttribute('aria-label', img.getAttribute('alt') || 'Image is not available');
      d.textContent = el.getAttribute('data-nahrada') || '?';
      el.appendChild(d);
    }
    img.addEventListener('error', nahrad);
    if (img.complete && img.naturalWidth === 0) nahrad();
  }

  /* OBSAH STRANKY. Mapa dlouheho textu: klik oznaci polozku pres
     aria-current A DOROLUJE NA ODDIL.

     DO VLNY 16 ROLOVANI CHYBELO. Znacka jen prepsala aria-current
     a zavolala preventDefault, takze mapa svitila a nevedla nikam, coz
     je slepa ulicka. Ve vzorniku to nebylo videt: tam cile odkazu
     neexistuji. NAMERENO na sestavene appce (Playwright, 402 na 874,
     probni mapa a dva oddily po 1200 bodech v .stage): tuknuti na druhy
     odkaz nechalo scrollTop rolovaci schranky na 0 a horni hranu oddilu
     na 2658 bodech, tedy 2658 bodu pod okem. Po oprave scrollTop 2604
     a horni hrana oddilu na 54 bodech, tedy v okne.

     KOTVOU TO NEJDE. Adresu appky drzi smerovani (app.js, jdi() zapisuje
     location.hash), takze by kotva odkazu prepsala pohled a nasypala do
     historie tolik kroku, kolik ma mapa polozek. Roluje se proto
     programove a href zustava kvuli klavesnici a kvuli tomu, ze odkaz
     ma vest nekam.

     ROLOVACI VYPLN CTE PROHLIZEC, NE SKRIPT. scrollIntoView() podle
     CSSOM View pracuje s oblasti zmensenou o scroll-padding, a prave
     tu app.css sazi kvuli plovouci liste (scroll-padding-bottom
     76 + 24 + bezpecna zona, app.css:283, v kuzi Surface :1958).
     Kdyby si skript polohu dopocital sam, opsal by si vysku listy
     potreti a pri prvni zmene by se rozesel.

     ZAVRENY ODDIL SE CESTOU OTEVRE, jinak by mapa vedla na hlavu bez
     textu, tedy zase na slepou ulicku.

     SNIZENY POHYB SE TADY POSLOUCHA, A JE TO JEDINE MISTO V SOUBORU.
     Doktrina pohyb nevypina (docs/03-design.md, Pristupnost bod 4), ale
     tohle neni prechod ani prijezd obsahu: je to posun celeho sloupce
     pod okem pres 2600 bodu, a ten na citlivem vestibularnim aparatu
     dela nevolnost. Pri reduce se proto roluje skokem, ne plynule.
     Ptame se matchMedia, ne @media, presne tak jako motion.js:74. */
  function klidnyPohyb() {
    try {
      return !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  function obsah(el) {
    var odkazy = [].slice.call(el.querySelectorAll('.q-obsah-odkaz'));
    if (!odkazy.length) return;
    // Cil se hleda nejdriv pod svym pohledem: v appce lezi vsechny
    // pohledy v DOM najednou a stejne id muze byt na dvou obrazovkach.
    var koren = (el.closest && el.closest('.view, .plocha')) || document;
    odkazy.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        odkazy.forEach(function (x) { x.removeAttribute('aria-current'); });
        a.setAttribute('aria-current', 'true');
        var id = (a.getAttribute('href') || '').replace(/^#/, '');
        if (!id) return;
        var cil = null;
        try { cil = koren.querySelector('#' + id); } catch (ch) { cil = null; }
        if (!cil) cil = document.getElementById(id);
        if (!cil) return;
        var hlava = cil.querySelector('.q-sbaleni-hlava');
        if (hlava && hlava.getAttribute('aria-expanded') === 'false') hlava.click();
        try {
          cil.scrollIntoView({ block: 'start', behavior: klidnyPohyb() ? 'auto' : 'smooth' });
        } catch (ch2) { cil.scrollIntoView(true); }
      });
    });
  }

  // ============================================================
  // KONTRAKT MODÁLNÍ PLOCHY: INERTNÍ POZADÍ A VIDITELNÝ VÝCHOD
  //
  // Přepis chování z shadcn/ui Dialog a Sheet, ne opis kódu: obsah pod
  // plochou je inertní (16-komponent-kits.md:99 az 101, kde se dialog
  // popisuje jako okno, které dělá obsah pod ním inertním) a plocha má vždy
  // viditelný východ, ne jen gesto (02-apple-hig-requirements.md:229
  // az 234). Obě značky jsou dobrovolné a výchozí je vypnuto, aby se
  // staré obrazovky chovaly pořád stejně.
  // ============================================================

  // Zásobník pro vnořené plochy. Každá otevřená plocha si odloží svůj
  // seznam a zavření vrchní vrátí jen to, co samá vzala. Bez zásobníku
  // by dialog nad plachtou odinertnil i pozadí, které má zůstat inertní.
  var inertZasobnik = [];

  function pozadiInert(el, zapnuto) {
    if (zapnuto) {
      var zmeneno = [];
      var pred = el.parentElement;
      while (pred && pred !== document.body) {
        var deti = [].slice.call(pred.children);
        for (var i = 0; i < deti.length; i++) {
          var d = deti[i];
          // Cesta k ploše zůstává živá, cizí větve rodokmenu dostanou
          // inert. Už inertní prvek se nepřepisuje, aby se po zavření
          // neodinertnil někdo, kdo inertní byl před otevřením.
          if (d === el || d.contains(el) || d.hasAttribute('inert')) continue;
          d.setAttribute('inert', '');
          zmeneno.push(d);
        }
        pred = pred.parentElement;
      }
      inertZasobnik.push(zmeneno);
    } else {
      var vratit = inertZasobnik.pop() || [];
      for (var j = 0; j < vratit.length; j++) vratit[j].removeAttribute('inert');
    }
  }

  function zajistiZaviradlo(el) {
    if (el.querySelector('[data-zavre], .q-zavre')) return;
    var tlacitko = document.createElement('button');
    tlacitko.type = 'button';
    tlacitko.className = 'q-zavre';
    tlacitko.setAttribute('data-zavre', '');
    tlacitko.setAttribute('aria-label', 'Close');
    tlacitko.textContent = '\u00d7';
    var hlava = el.querySelector('.q-plachta-hlava, .q-zasuvka-hlava, .q-dialog-titulek');
    if (hlava) hlava.appendChild(tlacitko);
    else el.insertBefore(tlacitko, el.firstChild);
  }

  window.Etalon.soucastky = {
    hlasStack: hlasStack,
    kolotoc: kolotoc,
    stitky: stitky,
    cisloKrok: cisloKrok,
    autoVyska: autoVyska,
    strom: strom,
    stromJeRozbaleny: stromJeRozbaleny,
    menuLista: menuLista,
    viceVyber: viceVyber,
    barva: barva,
    nahrat: nahrat,
    rozsah: rozsah,
    rychla: rychla,
    dvojite: dvojite,
    rozbal: rozbal,
    svih: svih,
    datum: datum,
    kontext: kontext,
    obraz: obraz,
    obsah: obsah,
    tisice: tisice,
    past: past,
    vrstva: vrstva,
    pozadiInert: pozadiInert,
    zajistiZaviradlo: zajistiZaviradlo,
    putovni: putovni,
    psani: psani,
    napoveda: napoveda,
    sbaleni: sbaleni,
    klopka: klopka,
    prepinac: prepinac,
    vizitka: vizitka,
    kalendar: kalendar,
    jezdec: jezdec,
    panely: panely,
    navesit: navesit,
    zaostritelne: zaostritelne,
    dalsiShoda: dalsiShoda,
    /* Srovnání putovních tabindexů pod kořenem. Volá ho kalendář po
       přegenerování mřížky: nové buňky nemají krok Tabu rozdělený. */
    srovnejSkupiny: srovnejSkupiny,
    // Pro bránu a pro ladění: kolik vrstev leží na sobě a která je
    // vrchní. Escape zavírá vždycky tu poslední.
    stoh: function () { return stoh.slice(); }
  };
})();

/* ============================================================
   PŘÍSPĚVEK K PŮSNÍMÝM JSTĚM (ACCESSIBLE NAMES)
   ------------------------------------------------
   Zajistí, že každý formulářový prvek má viditelný popisek.
   Pokud prvek má pouze aria-label (bez viditelného<label>),
   přidá vedle něho prvek <span class="q-pole-popisek"> s textem z
   aria-label, aby byl prvek čitelný také pro uživatele,
   kteří vidí obrazovku, a aby splňoval Apple HIG požadavky na přístupnost.
   
   Používáno: window.Etalon.soucastky.pridejPrvniPopisek()
   Voláno z build.py na konci sestavení.
   ============================================================ */

window.Etalon.soucastky.pridejPrvniPopisek = function () {
  // Najdi všechna vstupní pole, textarea a selektivní prvky
  var vybrane = document.querySelectorAll('input:not([type="hidden"]), textarea, select');
  for (var i = 0; i < vybrane.length; i++) {
    var prvek = vybrane[i];
    // Pokud už má viditelný popisek (spojené přes <label>), přeskoč
    if (prvek.getAttribute('role') !== 'none' && prvek.parentNode && prvek.parentNode.querySelector) {
      var soused = prvek.parentNode.querySelector('.q-pole-popisek');
      if (soused) continue;
    }
    // Pokud má aria-label ale žádný viditelný <label> element
    var maAria = prvek.getAttribute('aria-label');
    if (!maAria) continue;
    // Zjisti, zda existuje <label> element propojený přes 'for'
    var maLabel = false;
    if (prvek.id) {
      var label = document.querySelector('label[for="' + prvek.id + '"]');
      if (label) maLabel = true;
    }
    // Pokud žádný propojený label, přidej <span class="q-pole-popisek">
    if (!maLabel) {
      var popisek = document.createElement('span');
      popisek.className = 'q-pole-popisek';
      popisek.textContent = maAria;
      // Vlož po prvku, aby byl čit screen readerům
      prvek.parentNode.insertBefore(popisek, prvek);
    }
  }
};

/* EOF prispelku k prusenym jmenam */
