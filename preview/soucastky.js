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

   JE TO NÁŘADÍ, NE MODUL. Nekreslí obsah a nic si nepamatuje mezi
   sezeními. Vystavuje se na window.Etalon.soucastky a hlavně se
   NAVĚŠUJE SAMO podle značek v HTML, aby obrazovka nemusela nic volat.
   Značka je datový atribut, protože ten unese jméno chování i jeho
   nastavení, a hlavně ho vidí ten, kdo čte fragment obrazovky:

     data-vrstva="dialog|nabidka|plachta|zasuvka|vyskok"
                          plocha, která se dá zavřít Escapem a ťuknutím vedle
     data-otevre="#id"    tlačítko, které tu plochu otevře
     data-zavre           tlačítko uvnitř plochy, které ji zavře
     data-putovni="vodorovne|svisle|obe"   putovní tabindex ve skupině
     data-putovni-prvek="selektor"         co je ve skupině prvek
     data-psani           hledání psaním nad prvky skupiny
     data-napoveda="text" bublina u prvku, se sdíleným zpožděním skupiny
     data-napovedy        obal, který sdílené zpoždění drží
     data-sbaleni         hlava sbaleného oddílu (Collapsible)
     data-klopka          dvoustavové tlačítko (Toggle)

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
      if (typeof volby.priOtevreni === 'function') volby.priOtevreni(el);
    }

    function zavri(duvod) {
      if (!el.classList.contains('je-otevreno')) return;
      el.classList.remove('je-otevreno');
      zeStohu(zaznam);
      if (zaznam.spoust) zaznam.spoust.setAttribute('aria-expanded', 'false');
      if (pustPast) { pustPast(); pustPast = null; }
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
  // SBALENÝ ODDÍL, DVOUSTAVOVÉ TLAČÍTKO
  //
  // Collapsible z react-collapsible:1.1.20. Hlava nese aria-expanded
  // a aria-controls (:66 a :67), tělo se otevírá na svou skutečnou
  // výšku, kterou si balíček měří do vlastní proměnné
  // (--radix-collapsible-content-height, :133). Tady se jmenuje
  // --vyska a čte ji knihovna.css, protože přechod na max-height bez
  // čísla nejede.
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
      // Výšku zná jen prohlížeč, a jen když je obsah rozbalený.
      telo.style.setProperty('--vyska', telo.scrollHeight + 'px');
    }

    telo.style.setProperty('--vyska', telo.scrollHeight + 'px');
    hlava.addEventListener('click', preklop);
  }

  function klopka(tl) {
    if (!tl.hasAttribute('aria-pressed')) tl.setAttribute('aria-pressed', 'false');
    tl.addEventListener('click', function () {
      var zap = tl.getAttribute('aria-pressed') === 'true';
      tl.setAttribute('aria-pressed', zap ? 'false' : 'true');
    });
  }

  /* ============================================================
     DESKA Z TABULKY

     CO TO DĚLÁ. Vezme obyčejnou <table class="q-tabulka"> napsanou ve
     fragmentu obrazovky a přepíše ji živou deskou z preview/tabulka.js,
     tedy s řazením, filtrem a stránkováním. Sloupce čte z thead, řádky
     z tbody, nic si nevymýšlí.

     PROČ TO NENÍ V MODULU. Vzornik součástek (preview/screens/
     35-knihovna.html) modul nemá a mít nemá: nekreslí data, kreslí
     tvary. Deska s daty je ale jediná rodina, kterou nakreslit staticky
     nejde, protože tři stavy řazení, filtr a strana jsou stav MODELU,
     ne třída na prvku. Přesně na tohle je tenhle soubor: nekreslí
     obsah, oživuje značku, kterou obrazovka napsala.

     PROČ SE ČTE ZE ZNAČKY A NE Z KONSTANTY TADY. Data by tím spadla do
     nářadí, kam nepatří (viz hlavičku souboru), a hlavně by ležela
     dvakrát: jednou tady a jednou ve fragmentu, aby galerie náhledu,
     která skripty nespouští, neukázala prázdno. Takhle jsou jednou
     a záloha pro galerii je TÁŽ tabulka, kterou model přepíše.

     ZNAČKY. Na hostiteli:

       data-deska            hostitel, do kterého se deska postaví
       data-deska-popis      aria-label desky, tedy čeho je to seznam
       data-deska-strana     kolik řádků unese strana, 0 nebo nic vypne
                             stránkování

     na <th>:

       data-deska-filtr="popisek"   nad sloupcem stojí filtrační pole
       data-deska-hlavni            v režimu seznam jde buňka na první
                                    řádek položky
       data-deska-akce              a tahle napravo
       data-deska-nerad             sloupec se neřadí
       class="cislo"                číselný sloupec: zarovná se doprava
                                    a hodnoty se berou jako čísla, aby
                                    se 9 řadila pod 12 a ne za ně

     CO SE VĚDOMĚ NEČTE. Formát čísla (tisíce, měna) a vlastní kresba
     buňky. Kdo je potřebuje, volá preview/tabulka.js sám z modulu; do
     značky by se to psalo jako řetězec s kódem a to je horší než dva
     řádky v modulu.
     ============================================================ */
  function deska(host) {
    var T = window.Etalon && window.Etalon.tabulka;
    var tab = host.querySelector('table');
    if (!T || !tab) return;

    var hlavy = [].slice.call(tab.querySelectorAll('thead th'));
    if (!hlavy.length) return;

    var sloupce = hlavy.map(function (th, i) {
      var cislo = th.classList.contains('cislo');
      var filtr = th.getAttribute('data-deska-filtr');
      return {
        klic: 'c' + i,
        popisek: (th.textContent || '').trim(),
        zarovnani: cislo ? 'vpravo' : 'vlevo',
        vSeznamu: th.hasAttribute('data-deska-hlavni') ? 'hlavni'
          : (th.hasAttribute('data-deska-akce') ? 'akce' : 'druhy'),
        radit: !th.hasAttribute('data-deska-nerad'),
        filtr: filtr !== null,
        filtrPopisek: filtr || undefined
      };
    });

    var radky = [].slice.call(tab.querySelectorAll('tbody tr')).map(function (tr) {
      var r = {};
      [].slice.call(tr.children).forEach(function (bunka, i) {
        var t = (bunka.textContent || '').trim();
        /* Číslo se z textu vytáhne jenom tehdy, když je buňka CELÁ
           číslo. Půl čísla a půl slova (třeba "12 h") je text a řadit
           se má jako text, jinak by se z jednotky stalo ticho. */
        r['c' + i] = (sloupce[i] && sloupce[i].zarovnani === 'vpravo' &&
          t !== '' && isFinite(Number(t))) ? Number(t) : t;
      });
      return r;
    });

    var naStranu = parseInt(host.getAttribute('data-deska-strana'), 10);

    T.sestav(host, {
      popis: host.getAttribute('data-deska-popis') || undefined,
      sloupce: sloupce,
      data: radky,
      // Identita řádku je první buňka. Bez ní by model nepoznal, že je
      // to týž řádek na jiném místě, a řazení by řádky překreslilo
      // místo toho, aby je přestěhovalo (tabulka.js, oddíl POHYB).
      klic: function (r) { return String(r.c0); },
      strana: naStranu > 0 ? naStranu : 0
      /* Řádek NENÍ cíl a je to schválně. Odkaz, který nikam nevede, je
         ve vzorníku mrtvé ovládání: součástky kolem nedělají nic, ale
         taky nic neslibují, kdežto přetažený terč přes celý řádek slib
         je. Kdo chce cíl, dá modelu odkaz nebo klik z modulu. */
    });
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

  function navesitPrvek(el) {
    if (el.hasAttribute('data-vrstva') && jednou(el, 'vrstva')) {
      var druh = el.getAttribute('data-vrstva');
      if (druh === 'dialog' && !el.getAttribute('role')) {
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
      }
      if (druh === 'nabidka' && !el.getAttribute('role')) el.setAttribute('role', 'menu');
      var v = vrstva(el, {
        past: el.getAttribute('data-past') !== 'ne',
        mimo: el.getAttribute('data-mimo') !== 'ne'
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

    if (el.hasAttribute('data-putovni') && jednou(el, 'putovni')) putovni(el);
    if (el.hasAttribute('data-psani') && jednou(el, 'psani')) psani(el);
    if (el.hasAttribute('data-napoveda') && jednou(el, 'napoveda')) napoveda(el);
    if (el.hasAttribute('data-sbaleni') && jednou(el, 'sbaleni')) sbaleni(el);
    if (el.hasAttribute('data-klopka') && jednou(el, 'klopka')) klopka(el);
    if (el.hasAttribute('data-deska') && jednou(el, 'deska')) deska(el);
  }

  var ZNACKY = '[data-vrstva], [data-otevre], [data-putovni], [data-psani], ' +
    '[data-napoveda], [data-sbaleni], [data-klopka], [data-deska]';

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
    deska: deska,
    navesit: navesit,
    zaostritelne: zaostritelne,
    dalsiShoda: dalsiShoda,
    // Pro bránu a pro ladění: kolik vrstev leží na sobě a která je
    // vrchní. Escape zavírá vždycky tu poslední.
    stoh: function () { return stoh.slice(); }
  };
})();
