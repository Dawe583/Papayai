/* ============================================================
   Etalon, integrační vrstva pro Motion (motion.dev).

   preview/motion/motion.min.js je přibalený UMD build knihovny
   Motion (kdysi Framer Motion), který definuje window.Motion:
   animate, inView, scroll, spring, stagger a další. Tahle vrstva
   z něj dělá window.Etalon.motion, jeden domek, který se smí volat
   bez ohledu na to, jestli Motion v sestavení vůbec je. Bez něj
   vrací hotovo:false a každá funkce tady zůstává bezpečná: starší
   sestavení a pult součástek nespadnou, jen se pohyb nepustí.

   Motion tu nedrží žádné chování appky. Pohyb je pohyb.js (jiná
   vrstva, ten se nevynechává a neupravuje), tahle vrstva je
   nadstavba pro budoucí fragmenty v preview/screens/: animace se
   v nich nevolají z JavaScriptu, jen se popíší data atributem
   a vrstva si je nasadí sama, i na prvky, které v DOM vzniknou až
   za hodinu. Appka kreslí obsah modulů při každé změně dat,
   takže jednorázový průchod po načtení by chytil jenom rám.
   Dokud žádný fragment data atribut nese, je celý soubor tichý.

   prefers-reduced-motion se tady poslouchá, a to vědomě na rozdíl
   od pohyb.js, kde se pohyb appky nikdy nevypíná (rozhodnutí
   Davida ze 14. srpna, docs/16-backlog.md, položka 7). Pohyb.js
   drží slíbené chování přístroje, data atributy jsou vychytávky
   pro budoucí kusy značky a nikdo jim nic nedluží: když systém
   pohyb snižuje, prvky zůstanou stát a čísla se nastaví rovnou.

   Co se dá psát do značek:

     data-motion="vstup"     fade s posunem 12 px nahoru při vstupu
                             do viewportu, 400 ms, ease-out; sourozenci
                             se rozjedou po 40 ms
     data-motion="zvyraznit"  scale 1 -> 1.02 -> 1 na stisk a najetí
     data-motion="cisla"     count-up čísla v prvku, tabular-nums

   Z JavaScriptu se dá volat Etalon.motion.animate / inView / scroll
   (proxy do knihovny) a ručně vstup / zvyraznit / cisla, všechno
   bezpečné i bez Motionu.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var M = window.Motion || null;   // null znamená: knihovna nedorazila

  // Snížený pohyb se čte živě při každém volání, ne jednou při startu:
  // systém umí přepnout i za běhu appky a vrstva má držet krok.
  function bezPohybu() {
    return !!(window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /** Proxy do knihovny. Existenci hlídá každé volání zvlášť, protože
      fragment smí běžet i v obalu, kde Motion není. Když není,
      vrátí se fallback (defaultně null), ne výjimka: volající tak
      může psát "if (vysledek) ..." bez try/catch. */
  function proxy(jmeno, fallback) {
    return function () {
      var fn = M && typeof M[jmeno] === 'function' ? M[jmeno] : null;
      if (!fn) return fallback || null;
      // arguments nejsou pole, apply je jediný poctivý předávák
      return fn.apply(M, arguments);
    };
  }

  var animate = proxy('animate');
  var inView = proxy('inView');
  var scroll = proxy('scroll');
  var spring = proxy('spring');
  // stagger vrací funkci pro výpočet zpoždění; bez Motionu vrací
  // vrstva nulu, takže zpoždění prostě nevznikne a nic nečeká
  var stagger = proxy('stagger', function () { return 0; });

  // ============================================================
  // VSTUP DO VIEWPORTU
  //
  // data-motion="vstup": fade s posunem 12 px nahoru, 400 ms,
  // ease-out, sourozenci po 40 ms. Nastaví se jednou při prvním
  // vstupu do viewportu a pak už prvek zůstane stát: znovuzaplánování
  // by ho rozkývalo při každém překreslení modulu, což nikdo
  // nechce. Vstupní stav se proto nedává do značky (ta by prvek
  // schovala i bez JavaScriptu), kreslí ho vrstva za běhu.
  // ============================================================

  var VSTUP_MS = 400;
  var VSTUP_POSUN = 12;
  var VSTUP_ROZESTUP = 40;

  /** Najezd na jeden prvek s daným zpožděním. Bez Motionu a při
      sníženém pohybu jen vyčistí viditelnost: prvek se nesmí
      ztratit jen proto, že animace neproběhla. */
  function vstup(el, zpozdeni) {
    if (!el || !el.style) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) {
      el.style.opacity = '';
      el.style.transform = '';
      return null;
    }
    // Výchozí poloha se kreslí tady a ne v CSS, protože CSS by ji
    // viděl i ten, kdo má pohyb snížený, a prvek by zůstal pod
    // přeložený navždy. Tady se kreslí jen tomu, kdo ji hned
    // odjede.
    el.style.opacity = '0';
    el.style.transform = 'translateY(' + VSTUP_POSUN + 'px)';
    var vysledek = A(
      el,
      {
        opacity: [0, 1],
        transform: ['translateY(' + VSTUP_POSUN + 'px)', 'translateY(0px)']
      },
      {
        duration: VSTUP_MS / 1000,   // Motion řídí v sekundách
        easing: 'ease-out',
        delay: (zpozdeni || 0) / 1000
      }
    );
    if (vysledek && vysledek.finished) {
      vysledek.finished.then(function () {
        // Po dojetí se inline styly sundají, aby prvek nezávisel
        // na vrstvě: modul ho může překreslit a nemá dědit
        // polohu z animace.
        el.style.opacity = '';
        el.style.transform = '';
      })['catch'](function () {});
    }
    return vysledek;
  }

  /** Vstup jednoho prvku: spočítá si své pořadí mezi sourozenci
      se stejnou značkou a jede. Sourozenci se hledají značkou,
      ne tvarem rodiče, aby vrstva nerozvířila cizí děti. */
  function vstupPrvek(el) {
    var rodic = el.parentNode;
    if (!rodic || !rodic.children) return vstup(el, 0);
    var poradi = 0;
    for (var i = 0; i < rodic.children.length; i++) {
      if (rodic.children[i].getAttribute('data-motion') !== 'vstup') continue;
      if (rodic.children[i] === el) break;
      poradi++;
    }
    return vstup(el, poradi * VSTUP_ROZESTUP);
  }

  /** Nasadí vstup do viewportu: inView s jednorázovým odhlášením.
      Bez Motionu se jede hned a bez pohybu, viz vstup(). */
  function vstupCekat(el) {
    if (!M || typeof M.inView !== 'function') return vstupPrvek(el);
    return M.inView(el, function (info) {
      vstupPrvek(el);
      // Návratová hodnota se odhlásí po prvním vstupu: prvek už
      // zůstane stát a další vstupy ho nemají co rozhýbat.
      return function () {};
    });
  }

  // ============================================================
  // ZVÝRAZNĚNÍ
  //
  // data-motion="zvyraznit": scale 1 -> 1.02 -> 1, jeden dých
  // na stisk i najetí. scale je transform, sousedé se nehnou
  // a layout zůstává na místě. Posluchači jsou delegovaní na
  // dokumentu, takže chytají i prvky vzniklé později, a míří
  // jen na značené prvky: nic cizího se nedotkne.
  // ============================================================

  var ZVYRAZNIT_SCALE = 1.02;
  var ZVYRAZNIT_MS = 400;   // celý dých tam a zpátky

  /** Jeden dých nad škálováním. Bez Motionu a při sníženém
      pohybu nedělá vůbec nic: prvek zůstane obyčejné tlačítko
      se svým CSS. */
  function zvyrazni(el) {
    if (!el || !el.style) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) return null;
    return A(
      el,
      { transform: ['scale(1)', 'scale(' + ZVYRAZNIT_SCALE + ')', 'scale(1)'] },
      { duration: ZVYRAZNIT_MS / 1000, easing: 'ease-out' }
    );
  }

  function nasadZvyrazneni() {
    // pointerdown pokrývá stisk prstem i myší, mouseover najetí.
    // Stisk na klávesnici se neděje na prvku, ten pohyb klávesám
    // nedluží: zaostřovací obrys dělá svou práci sám.
    ['pointerdown', 'mouseover'].forEach(function (udalost) {
      document.addEventListener(udalost, function (e) {
        var el = e.target && e.target.closest ?
          e.target.closest('[data-motion="zvyraznit"]') : null;
        if (el) zvyrazni(el);
      }, { passive: true, capture: true });
    });
  }

  // ============================================================
  // ČÍSLA
  //
  // data-motion="cisla": count-up čísel v textu prvku. Číslo musí
  // být vidět vždycky, animace je odměna, ne podmínka: bez Motionu
  // a při sníženém pohybu se nastaví rovnou a hotovo. Číslice
  // dostanou tabular-nums, aby při běhu stály na místě a neroz-
  // mítaly řádek.
  // ============================================================

  var CISLA_MS = 800;

  // Číslo v textu: česká čárka i tečka, mezera jako oddělovač
  // tisíců. Vzorek musí končit číslicí a ne mezerou: jinak by se
  // mezera mezi číslem a jednotkou (1 250 Kč) stala součástí čísla
  // a běh by ji sežral, takže by na konci stálo "250Kč".
  var CISLO_VZOREK = /-?\d(?:[\d\u00a0 ]*\d)?(?:[.,]\d+)?/;

  /** Číslo naformátuje do tvaru předlohy: počáteční nuly a mezera
      tisíců se drží, protože sázka čísel v appce je zarovnaná
      a skok v šířce by ji rozmetal. Vrstva neumí číslo doplnit
      o číslice, které v předloze nebyly (tisíce by doplnila sama),
      to dělají data, ne animace. */
  function napis(hodnota, predloha) {
    var cele = predloha.split(/[.,]/)[0].replace(/[\u00a0 ]/g, '');
    var sirka = cele.replace('-', '').length;
    var desetinnych = predloha.split(/[.,]/)[1];
    desetinnych = desetinnych ? desetinnych.length : 0;
    var zaklad = hodnota.toFixed(desetinnych);
    var celaCast = zaklad.split('.')[0].replace('-', '');
    // Chybějící místa doplněná nulami zepředu: 007 zůstane 007
    // i v běhu, jinak by číslo na začátku uskočilo.
    while (celaCast.length < sirka) celaCast = '0' + celaCast;
    var vysledek = (hodnota < 0 ? '-' : '') + celaCast;
    if (desetinnych) {
      vysledek += predloha.indexOf(',') >= 0 ? ',' : '.';
      vysledek += zaklad.split('.')[1];
    }
    // Mezera tisíců se vrací jen tam, kde předloha měla takovou
    // šířku, aby to stálo za to; jinak se drží pole bez mezer.
    if (sirka > 3 && predloha.indexOf(' ') >= 0) {
      vysledek = vysledek.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    return vysledek;
  }

  /** Count-up jednoho textového uzlu. Běžící uzel se drží WeakSet,
      ne atributem: atribut by se objevil v sestaveném souboru
      a brána shody by porovnávala značku, kterou tam nikdo
      nenapsal. Druhé volání na rozjetý uzel se zahodí, aby se
      dvě animace nepřetahovaly o jeden text. */
  var bezici = new WeakSet();

  function cisloUzel(uzel) {
    var rodic = uzel.parentNode;
    if (!rodic) return null;
    var tvar = CISLO_VZOREK.exec(uzel.nodeValue);
    if (!tvar) return null;
    var predloha = tvar[0];
    var cil = parseFloat(predloha.replace(/[\u00a0 ]/g, '').replace(',', '.'));
    if (isNaN(cil)) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) {
      // Rovné nastavení je tu úplné už proto, že bez Motionu
      // nemá smysl nic odpočítávat: číslo prostě stojí.
      uzel.nodeValue = uzel.nodeValue.replace(predloha, napis(cil, predloha));
      return null;
    }
    if (bezici.has(rodic)) return null;
    bezici.add(rodic);
    // animate umí animovat hodnoty, ne jen prvky (ověřeno na
    // přibaleném buildu): interpolaci tak drží knihovna a vrstva
    // jen přepisuje text.
    // Běh přepisuje text opakovaně, takže se nesmí opírat o hledání
    // původní předlohy v textu: ta tam po prvním kroku už není.
    // Vzorek ji najde znovu v čemkoliv, co běh zrovna napsal, a tím
    // drží tvar formátu (mezery, čárka) po celý běh stabilní.
    // hodnota se drží v uzávěru: onUpdate ji mění a onComplete
    // dosazuje cíl, který znovu počítat z textu nemusí.
    var hodnota = 0;
    function prepis(text) {
      return text.replace(CISLO_VZOREK, function () {
        return napis(hodnota, predloha);
      });
    }
    var vysledek = A(0, cil, {
      duration: CISLA_MS / 1000,
      easing: 'ease-out',
      onUpdate: function (v) {
        hodnota = v;
        uzel.nodeValue = prepis(uzel.nodeValue);
      },
      onComplete: function () {
        // Dosazení cíle znovu: zaokrouhlování posledního kroku
        // nemusí vyjít přesně a číslo má sedět na bod.
        hodnota = cil;
        uzel.nodeValue = prepis(uzel.nodeValue);
        bezici['delete'](rodic);
      }
    });
    return vysledek;
  }

  /** Count-up na celém prvku: projde textové uzly (číslo bývá
      uvnitř odstavce spolu s jiným textem, jako u přepisu slov
      medailonu v app.js) a nasadí tabular-nums. */
  function cisla(el) {
    if (!el) return null;
    if (el.style) {
      try { el.style.fontVariantNumeric = 'tabular-nums'; }
      catch (e) {}
    }
    if (!document.createTreeWalker) return null;
    var chodec = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var posledni = null;
    var uzel;
    while ((uzel = chodec.nextNode())) posledni = cisloUzel(uzel) || posledni;
    return posledni;
  }

  // ============================================================
  // NAVĚŠENÍ PODLE ZNAČEK
  //
  // Stejný vzor jako soucastky.js: nic se nevolá z modulů, napíše
  // se značka do fragmentu a chování se nasadí samo, i na to,
  // co v DOM vznikne až za hodinu. Každý prvek se navěšuje jednou
  // (drží to WeakSet), vstup jede jen při prvním vstupu do
  // viewportu, zvyraznění běží delegovaně pořád.
  // ============================================================

  var navesene = new WeakSet();

  function navesitPrvek(el) {
    if (navesene.has(el)) return;
    navesene.add(el);
    var druh = el.getAttribute('data-motion');
    if (druh === 'vstup') vstupCekat(el);
    else if (druh === 'cisla') cisla(el);
    // zvyraznit se tady nijak nenasazuje: posluchač stojí
    // na dokumentu od startu a rozpozná ho sám
  }

  function navesit(koren) {
    koren = koren || document;
    if (koren.nodeType === 1 && koren.matches &&
        koren.matches('[data-motion]')) navesitPrvek(koren);
    if (!koren.querySelectorAll) return;
    var vse = koren.querySelectorAll('[data-motion]');
    for (var i = 0; i < vse.length; i++) navesitPrvek(vse[i]);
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

  nasadZvyrazneni();

  window.Etalon.motion = {
    hotovo: !!M,
    animate: animate,
    inView: inView,
    scroll: scroll,
    spring: spring,
    stagger: stagger,
    vstup: vstup,
    zvyraznit: zvyrazni,
    cisla: cisla,
    navesit: navesit,
    bezPohybu: bezPohybu
  };
})();
