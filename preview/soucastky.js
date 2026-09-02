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
     data-kalendar        klávesnice kalendáře: šipky a Home/End jdou přes
                          putovní tabindex mřížky, PageUp a PageDown předají
                          úkon přepínači měsíce
     data-kalendar-krok="-1|1"  tlačítko přepínače měsíce, kterému
                          PageUp/PageDown předává

   POHYB SE NIKDY NEVYPÍNÁ. Systémové snížení pohybu appka vědomě
   ignoruje, je to dvakrát zapsané rozhodnutí majitele appky
   (docs/03-design.md, Přístupnost bod 4). V tomhle souboru proto není
   ani jeden dotaz na prefers-reduced-motion a doby přechodů čte CSS,
   ne skript: kdo chce jinou dobu, sáhne do knihovna.css, ne sem.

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
  //   měsíc přepíná kliknutím. Skript tím NIC NEKRESLÍ: obsah mřížky
  //   generuje ten, komu kalendář patří (obrazovka, modul), nářadí jen
  //   směruje klávesy.
  //
  // Zachytávací fáze a stopPropagation jsou nutné: chůze šipkami níž
  // mapuje PageUp na "první prvek", což je v kalendáři jiný úkon.
  // ============================================================

  function kalendar(obal) {
    var mrizka = obal.querySelector('.q-kalendar-mrizka') || obal;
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

  function navesitPrvek(el) {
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
        vratit: druh === 'popover'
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
  }

  var ZNACKY = '[data-vrstva], [data-otevre], [data-putovni], [data-psani], ' +
    '[data-napoveda], [data-sbaleni], [data-klopka], [data-prepinac], ' +
    '[data-karta], [data-kalendar], [data-jezdec], [data-panel]';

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

  window.Etalon.soucastky = {
    past: past,
    vrstva: vrstva,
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
