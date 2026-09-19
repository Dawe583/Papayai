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
                             do viewportu, 300 ms, ease-out; sourozenci
                             se rozjedou po 40 ms, kaskáda se stropuje
     data-motion="zvyraznit"  scale 1 -> 1.02 -> 1 na stisk a najetí
     data-motion="cisla"     count-up čísla v prvku, tabular-nums
     data-motion="rada"      JEDNA značka na obalu: děti přijedou
                             po sobě, stagger() z Motionu
     data-motion="pruzina"   příchod na pružině; rodinu vybírá
                             data-pruzina (karta, dialog, plachta,
                             drzeni, prepinac, rucicka)
     data-motion="prubeh"    průběh čtení: šířka linky je podíl
                             odrolovaného, scroll() z Motionu
     data-motion="graf"      kresba se dokreslí, jak se k ní roluje

   Z JavaScriptu se dá volat Etalon.motion.animate / inView / scroll /
   spring / stagger (proxy do knihovny) a ručně vstup / zvyraznit /
   cisla / rada / pruzina / prubeh / graf, všechno bezpečné
   i bez Motionu.

   DOBY SE DRŽÍ DOKTRÍNY (docs/03-design.md): sedm dob 150, 195, 200,
   225, 250, 300, 375 ms a strop 0,45 s na celý sled. Do 3. září tady
   stály tři doby, které v tom výčtu nejsou a přes strop přetékaly:
   vstup 400 ms s neomezenou kaskádou (deset sourozenců po 40 ms
   startovalo 360 ms po prvním, tedy 760 ms na celý sled, 1,7 násobek
   stropu), zvýraznění 400 ms a čísla 800 ms proti 300 ms, za které
   totéž číslo počítá pohyb.js (spocti(), odometr). Nově vstup 300 ms
   s kaskádou stropovanou na 120 ms (nejhorší případ 420 ms, tedy
   --t-drzeni, nejdelší doba v appce), zvýraznění 250 ms, čísla 300 ms.
   Animuje se jen transform a opacity.

   SCROLL() NENÍ DOBA. Značky prubeh a graf jsou vázané na odrolování,
   ne na čas: strop 0,45 s se jich netýká ze stejného důvodu, z jakého
   se netýká --svin a --cteni v app.js. Prst je hodiny.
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

  // Motion dokončí Promise před posledním zápisem renderovací fronty.
  // Úklid v samotném .then proto znovu přepsal na opacity:1/transform.
  // postRender běží až za tímto zápisem; token chrání novější animaci.
  var uklidy = new WeakMap();
  function uklidPo(el, behy) {
    var token = {};
    uklidy.set(el, token);
    Promise.all(behy.filter(Boolean).map(function (b) { return b.finished || b; })).then(function () {
      var uklid = function () {
        if (uklidy.get(el) !== token) return;
        el.style.opacity = '';
        el.style.transform = '';
        uklidy.delete(el);
      };
      if (M && M.frame && M.frame.postRender) M.frame.postRender(uklid);
      else requestAnimationFrame(uklid);
    })['catch'](function () {});
  }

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

  var VSTUP_MS = 300;
  var VSTUP_POSUN = 12;
  var VSTUP_ROZESTUP = 40;
  // STROP KASKÁDY. Bez něj startoval desátý sourozenec 360 ms po
  // prvním a celý sled měřil 760 ms, tedy 1,7 násobek stropu 0,45 s.
  // Se stropem 120 ms je nejhorší případ 120 + 300 = 420 ms, což je
  // --t-drzeni, nejdelší doba v appce. Kaskáda se tím nad čtvrtým
  // sourozencem přestane rozjíždět a zbytek jede spolu; to je pořád
  // sled, jen kratší.
  var VSTUP_STROP = 120;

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
        ease: 'easeOut',
        delay: (zpozdeni || 0) / 1000
      }
    );
    if (vysledek) uklidPo(el, [vysledek]);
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
    return vstup(el, Math.min(VSTUP_STROP, poradi * VSTUP_ROZESTUP));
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
  // 250 ms je doba z doktríny; 400 ms, které tu stály do 3. září,
  // v sedmičce dob nejsou.
  var ZVYRAZNIT_MS = 250;   // celý dých tam a zpátky

  /** Jeden dých nad škálováním. Bez Motionu a při sníženém
      pohybu nedělá vůbec nic: prvek zůstane obyčejné tlačítko
      se svým CSS. */
  function zvyrazni(el) {
    if (!el || !el.style) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) return null;
    var vysledek = A(
      el,
      { transform: ['scale(1)', 'scale(' + ZVYRAZNIT_SCALE + ')', 'scale(1)'] },
      { duration: ZVYRAZNIT_MS / 1000, ease: 'easeOut' }
    );
    if (vysledek) uklidPo(el, [vysledek]);
    return vysledek;
  }

  function nasadZvyrazneni() {
    // pointerdown pokrývá stisk prstem i myší, mouseover najetí.
    // Stisk na klávesnici se děje v pohyb.js, který drží skutečný
    // ovladač a jeho stav; tady se jen spouští značená dekorace.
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

  // 300 ms, protože přesně tolik počítá totéž číslo pohyb.js
  // (spocti(), odometr). Osm set milisekund, které tu stály do
  // 3. září, byla dvakrát nejdelší doba appky a dvě různě rychlá
  // čísla na jedné obrazovce.
  var CISLA_MS = 300;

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
      ease: 'easeOut',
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
  // NÁDOBA ROLOVÁNÍ
  //
  // Appka neroluje dokumentem. Roluje .stage, .papir, bok a plachta,
  // a document.scrollingElement (výchozí nádoba Motionu) stojí. Kdo
  // se na scroll() zeptá bez nádoby, dostane nulu navždycky. Hledá
  // se proto první předek, který doopravdy má co rolovat: overflow
  // auto nebo scroll A scrollHeight větší než clientHeight. Když
  // takový není, vrací se scrollingElement: fragment může běžet
  // i mimo appku (pult součástek roluje oknem).
  // ============================================================

  /** Odloží práci o jeden snímek. Bez requestAnimationFrame (starý
      obal, test bez okna) se udělá hned: pozdě je lepší než nikdy,
      ale nikdy je horší než hned. */
  function poSnimku(co) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(co);
    else co();
  }

  function nadoba(el) {
    var uzel = el && el.parentElement;
    while (uzel && uzel !== document.body) {
      var st = null;
      try { st = getComputedStyle(uzel); } catch (chyba) { st = null; }
      if (st) {
        var pretok = st.overflowY + ' ' + st.overflow;
        if (/(auto|scroll)/.test(pretok) &&
            uzel.scrollHeight - uzel.clientHeight > 1) return uzel;
      }
      uzel = uzel.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  // ============================================================
  // ŘADA, tedy stagger na jedné značce
  //
  // data-motion="rada" na OBALU: děti přijedou po sobě. Značka vstup
  // umí totéž, ale musí stát u každého dítěte zvlášť, takže seznam
  // o dvanácti řádcích je dvanáct kusů značky ve fragmentu a modul,
  // který ten seznam kreslí, by je musel psát do každého řádku.
  // Tady stačí jedna značka na obalu a děti se najdou samy, ať jich
  // modul napíše kolik chce.
  //
  // Zpoždění počítá stagger() z Motionu (motion.dev/docs/stagger,
  // Motion 13.1.1: stagger(krok, {startDelay, from, ease})), tedy
  // funkce, kterou tahle vrstva vystavuje od vlny 15 a nikdo ji
  // nevolal. Křivka easeOut znamená, že se sled zezadu smršťuje:
  // první tři kusy jsou od sebe skoro na krok, poslední tři skoro
  // spolu. Doktrína drží strop 0,45 s na celý sled, proto se krok
  // dopočítává z počtu dětí, ne naopak: dvanáct dětí dostane krok
  // 120 / 11 = 10,9 ms, čtyři dostanou plných 40 ms.
  // ============================================================

  var RADA_MS = 300;
  var RADA_KROK = 40;
  var RADA_STROP = 120;   // stejný strop jako vstup, stejný důvod

  /** Řada dětí jednoho obalu. Bez Motionu a při sníženém pohybu jen
      uklidí případné zbytky po animaci: děti musí být vidět vždycky. */
  function rada(obal) {
    if (!obal || !obal.children) return null;
    var deti = [];
    for (var i = 0; i < obal.children.length; i++) {
      if (obal.children[i].nodeType === 1) deti.push(obal.children[i]);
    }
    if (!deti.length) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) {
      deti.forEach(function (d) {
        if (d.style) { d.style.opacity = ''; d.style.transform = ''; }
      });
      return null;
    }
    var krok = deti.length > 1
      ? Math.min(RADA_KROK, RADA_STROP / (deti.length - 1)) : 0;
    // stagger() vrací funkci (poradi, pocet) -> zpoždění v sekundách.
    // Bez Motionu vrací proxy nulu, takže sled prostě jede naráz.
    var rozvrh = stagger(krok / 1000, { from: 0, ease: 'easeOut' });
    var posledni = null;
    deti.forEach(function (d, i) {
      if (!d.style) return;
      var zpozdeni = 0;
      try { zpozdeni = Number(rozvrh(i, deti.length)) || 0; }
      catch (chyba) { zpozdeni = i * krok / 1000; }
      d.style.opacity = '0';
      d.style.transform = 'translateY(' + VSTUP_POSUN + 'px)';
      var beh = A(d, {
        opacity: [0, 1],
        transform: ['translateY(' + VSTUP_POSUN + 'px)', 'translateY(0px)']
      }, { duration: RADA_MS / 1000, ease: 'easeOut', delay: zpozdeni });
      if (beh) uklidPo(d, [beh]);
      posledni = beh;
    });
    return posledni;
  }

  /** Řada čeká na viewport ze stejného důvodu jako vstup: seznam pod
      ohybem, který si odjede naprázdno, je pohyb, který nikdo neviděl. */
  function radaCekat(obal) {
    if (!M || typeof M.inView !== 'function') return rada(obal);
    return M.inView(obal, function () {
      rada(obal);
      return function () {};
    });
  }

  // ============================================================
  // PRUŽINA
  //
  // data-motion="pruzina": příchod na tlumeném oscilátoru místo na
  // křivce. data-pruzina vybírá rodinu, výchozí je karta.
  //
  // ŽÁDNÁ NOVÁ PRUŽINA. Šest rodin dole je PŘESNĚ tabulka RODINA
  // z pohyb.css (oddíl PRUŽINY, tuhost k, tlumení c, hmota m) a doby
  // jsou tytéž --t-pruzina-*, tedy 230 az 400 ms, všechny pod stropem
  // 0,45 s. Pružina se tím nestává pátým easingem: je to táž fyzika,
  // kterou appka jede v CSS, jen počítaná za běhu tam, kde CSS na ni
  // nedosáhne (prvek, který teprve vznikl při překreslení modulu,
  // nemá žádný počáteční stav, ze kterého by přechod vyšel).
  //
  // Motion tu dělá práci, kterou v pohyb.css dělá navzorkovaný
  // linear(): dostane stiffness, damping a mass a spočítá si dráhu
  // sám (motion.dev/docs/springs, Motion 13.1.1, type "spring").
  // ============================================================

  var PRUZINY = {
    plachta:  { stiffness: 490, damping: 36, mass: 1, ms: 340 },
    dialog:   { stiffness: 590, damping: 34, mass: 1, ms: 300 },
    drzeni:   { stiffness: 900, damping: 40, mass: 1, ms: 230 },
    prepinac: { stiffness: 770, damping: 39, mass: 1, ms: 260 },
    karta:    { stiffness: 730, damping: 38, mass: 1, ms: 270 },
    rucicka:  { stiffness: 350, damping: 28, mass: 1, ms: 400 }
  };

  /** Příchod na pružině. Posun 12 bodů jako u vstupu, aby appka
      neměla dva různě daleké příchody; liší se jenom dráha. */
  function pruzina(el, jmeno) {
    if (!el || !el.style) return null;
    var rodina = PRUZINY[jmeno] || PRUZINY.karta;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) {
      el.style.opacity = '';
      el.style.transform = '';
      return null;
    }
    el.style.opacity = '0';
    el.style.transform = 'translateY(' + VSTUP_POSUN + 'px)';
    // Krytí jede tweenem a ne pružinou: pružina překmitne a krytí
    // nad jedničkou nic neznamená, jen by na konci bliklo.
    var kryti = A(el, { opacity: [0, 1] },
      { duration: rodina.ms / 1000, ease: 'easeOut' });
    var posun = A(el,
      { transform: ['translateY(' + VSTUP_POSUN + 'px)', 'translateY(0px)'] },
      { type: 'spring', stiffness: rodina.stiffness,
        damping: rodina.damping, mass: rodina.mass });
    if (posun || kryti) uklidPo(el, [posun, kryti]);
    return posun || kryti;
  }

  function pruzinaCekat(el) {
    var jmeno = el.getAttribute('data-pruzina') || 'karta';
    if (!M || typeof M.inView !== 'function') return pruzina(el, jmeno);
    return M.inView(el, function () {
      pruzina(el, jmeno);
      return function () {};
    });
  }

  // ============================================================
  // PRŮBĚH ČTENÍ
  //
  // data-motion="prubeh" na lince .q-prubeh-cteni: šířka linky je
  // podíl odrolovaného textu. Linka dnes jede na ScrollTimeline
  // (pohyb.css, @supports (animation-timeline: scroll())), a kde
  // prohlížeč ScrollTimeline nemá, drží se scaleX(var(--cteni, 0)),
  // tedy nuly. Číslo --cteni píše app.js, ale jenom na .papir, což
  // je Report; Privacy má linku v .stage, kde app.js píše --svin,
  // takže tam linka bez ScrollTimeline nejela vůbec.
  //
  // scroll() z Motionu (motion.dev/docs/scroll, Motion 13.1.1) to
  // dorovná všude: přečte polohu nádoby a zapíše --cteni. Je to
  // ta funkce, kvůli které tahle vrstva knihovnu vůbec vystavuje
  // (Etalon.motion.scroll, do 3. září nula volání).
  //
  // KDE SCROLLTIMELINE JE, TATO ZNAČKA MLČÍ. Dvě cesty na jednu
  // vlastnost jsou dvě pravdy: CSS animace přebíjí transform ze
  // scaleX(var(--cteni)) a linka by skákala mezi nimi.
  //
  // SNÍŽENÝ POHYB LINKU NEVYPÍNÁ, jen z ní sundá vyhlazování.
  // Linka není animace, je to ukazatel polohy: jede přesně tolik,
  // kolik jede prst, a zastavená by lhala o tom, kde člověk je.
  // Vypnout ji by nebylo klidnější, bylo by to rozbité. Žádná doba,
  // žádná křivka, žádný dojezd tady tedy nestojí ani jinak.
  // ============================================================

  /** Umí prohlížeč vázat animaci na rolování sám? Kde ano, dělá to
      pohyb.css a značka nesmí sahat po téže vlastnosti. */
  function umiCasovouOsu() {
    try {
      return !!(window.CSS && window.CSS.supports &&
        window.CSS.supports('animation-timeline', 'scroll()'));
    } catch (chyba) { return false; }
  }

  function prubeh(el) {
    if (!el || !el.style) return null;
    if (umiCasovouOsu()) return null;
    var kam = nadoba(el);
    function zapis(podil) {
      var v = podil;
      if (!(v >= 0)) v = 0;
      if (v > 1) v = 1;
      el.style.setProperty('--cteni', v.toFixed(3));
    }
    if (M && typeof M.scroll === 'function') {
      // scroll(fn, {container}) volá fn s podílem 0 az 1 a volá ji
      // i hned při navěšení, takže linka sedí i na obrazovce, která
      // se otevřela odrolovaná.
      return M.scroll(function (podil) { zapis(podil); }, { container: kam });
    }
    // Bez Motionu záloha na jeden posluchač. Počítá se ve snímku
    // ze stejného důvodu jako v app.js: prst jedoucí po seznamu by
    // jinak přepsal vlastnost vícekrát, než se stihne vykreslit.
    var ceka = false;
    function zmer() {
      var max = kam.scrollHeight - kam.clientHeight;
      zapis(max > 0 ? kam.scrollTop / max : 0);
    }
    kam.addEventListener('scroll', function () {
      if (ceka) return;
      ceka = true;
      requestAnimationFrame(function () { ceka = false; zmer(); });
    }, { passive: true });
    zmer();
    return null;
  }

  // ============================================================
  // PŘÍCHOD KRESBY
  //
  // data-motion="graf" na hostiteli kresby: kresba se dokreslí,
  // jak se k ní roluje. Nevázané na čas, vázané na polohu, takže
  // se dá zastavit v půlce a půlka tam zůstane stát.
  //
  // ROZSAH. Od chvíle, kdy horní hrana kresby vstoupí do spodní
  // hrany okna ("start end"), do chvíle, kdy je kresba ve třech
  // čtvrtinách okna ("end 0.75"). Dál už člověk kresbu čte
  // a rozjetá by mu překážela.
  //
  // KRYTÍ ZAČÍNÁ NA 0,35 A NE NA NULE. Kresba, která z jakéhokoli
  // důvodu zůstane na začátku rozsahu (nádoba se nedá rolovat,
  // scroll() nedorazil), musí být pořád čitelná: 0,35 je bledá
  // kresba, nula je prázdné místo, a prázdné místo se od poruchy
  // nepozná. Ze stejného důvodu se po dojetí (podíl 0,99) inline
  // styly sundají natrvalo a značka se odhlásí: příchod se
  // nepřehrává, stejně jako u vstupu.
  // ============================================================

  var GRAF_KRYTI = 0.35;
  var GRAF_POSUN = 10;

  function graf(el) {
    if (!el || !el.style) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || typeof M.scroll !== 'function' || bezPohybu()) {
      el.style.opacity = '';
      el.style.transform = '';
      return null;
    }
    var kam = nadoba(el);
    var hotovo = false;
    function uklid() {
      hotovo = true;
      el.style.opacity = '';
      el.style.transform = '';
    }
    var odhlas = M.scroll(function (podil) {
      if (hotovo) return;
      var v = podil;
      if (!(v >= 0)) v = 0;
      if (v > 1) v = 1;
      if (v > 0.99) {
        uklid();
        if (typeof odhlas === 'function') odhlas();
        return;
      }
      el.style.opacity = (GRAF_KRYTI + (1 - GRAF_KRYTI) * v).toFixed(3);
      el.style.transform = 'translateY(' + ((1 - v) * GRAF_POSUN).toFixed(1) + 'px)';
    }, { container: kam, target: el, offset: ['start end', 'end 0.75'] });
    return odhlas;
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
    else if (druh === 'rada') radaCekat(el);
    else if (druh === 'pruzina') pruzinaCekat(el);
    // Obě značky vázané na rolování čekají na snímek: navěšuje je
    // MutationObserver v okamžiku, kdy uzel vznikl, a to je před
    // rozvržením. Nádoba se hledá podle scrollHeight, takže dotaz
    // položený o snímek dřív by odpověděl, že rolovat není co,
    // a spadl by na scrollingElement, který v appce stojí.
    else if (druh === 'prubeh') poSnimku(function () { prubeh(el); });
    else if (druh === 'graf') poSnimku(function () { graf(el); });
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

  // ============================================================
  // SLOUPCE PÁSU .bars (Framer SVG Chart, Isaac Yi)
  //
  // Pás .bars kreslí modul obrazovky: každý .bar nese sloupec
  // <i class="..."> s výškou v procentech (05-graf.js pomer).
  // Do 21. září neměl vstup vůbec a pás naskočil celý najednou;
  // Framer BarGraph hýbe sloupcem od základny pružinou (spring,
  // per-bar delay), proto tahle funkce: sloupec přijede opacity
  // + scaleY od paty pružinou, s drobným sledem, vždycky v rámci
  // doktríny 0,45 s (docs/03-design.md; ke kaskádě z kresby.js
  // má tipovat, ne ji přebíjet).
  //
  // PROČ scaleY, NE VÝŠKA. transform kecá jen o kresbu a rozvržení
  // nehne, kdežto animace výšky by pás přeměřovala a shoda.js by
  // viděla velikost v průběhu. Sloupec <i> leží uvnitř .bar, který
  // shoda.js počítá (.bars > *), takže jeho transform měřený uzel
  // ani o bod neposune. Po dohrání uklidPo smaže inline opacity
  // i transform (stejný úklid jako u rada/vstup), takže dosedlý
  // sloupec je zase čisté CSS a žádná měření netahají zbytek.
  // ============================================================

  var SL_STROP = 420;      // celý sled pod doktrínou 0,45 s
  var SL_KROK = 20;        // sled mezi sloupci, ms
  var SL_STIFF = 180;      // pružina: usedne kolem 0,3 s
  var SL_DAMP = 26;

  /** Sloupce pásu .bars přijedou od paty. Bez Motionu a při snizenem
      pohybu jen uklidi pripadne zbytky po animaci: sloupec musi zustat
      videt vzdycky. Vola ji preview/kresba.js z osaz(), ktery projde
      kazdym prekreslenim kazdeho pasu v appce. */
  function sloupce(pas) {
    if (!pas || !pas.querySelectorAll) return null;
    var sloupce = [].slice.call(
      pas.querySelectorAll('.bar > i, .bar .duo > i'));
    if (!sloupce.length) return null;
    var A = M && typeof M.animate === 'function' ? M.animate : null;
    if (!A || bezPohybu()) {
      sloupce.forEach(function (s) {
        if (!s.style) return;
        s.style.opacity = '';
        s.style.transform = '';
      });
      return null;
    }
    var krok = sloupce.length > 1
      ? Math.min(SL_KROK, SL_STROP / (sloupce.length - 1)) : 0;
    sloupce.forEach(function (s, i) {
      if (!s.style) return;
      var zpozdeni = i * krok / 1000;
      s.style.transformOrigin = '50% 100%';
      s.style.opacity = '0';
      s.style.transform = 'scaleY(0.6)';
      var beh = A(s, {
        opacity: [0, 1],
        transform: ['scaleY(0.6)', 'scaleY(1)']
      }, {
        type: 'spring',
        stiffness: SL_STIFF,
        damping: SL_DAMP,
        mass: 1,
        delay: zpozdeni
      });
      if (beh) {
        uklidPo(s, [beh]);
      } else {
        s.style.opacity = '';
        s.style.transform = '';
      }
    });
    return null;
  }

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
    rada: rada,
    sloupce: sloupce,
    pruzina: pruzina,
    prubeh: prubeh,
    graf: graf,
    nadoba: nadoba,
    navesit: navesit,
    bezPohybu: bezPohybu
  };
})();
