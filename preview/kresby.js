/* ============================================================
   Papayai, KRESBY Z BKLIT. Druhá kniha kreseb vedle preview/kresba.js,
   skládá ji preview/build.py hned ZA kresba.js, protože si od něj bere
   bublinu, kříž, hledání cíle i prázdný stav.

   PROČ TENHLE SOUBOR VZNIKL

   David, druhá vlna: "opravdu využít na úplně maximum všechny ty
   knihovny co jsem ti posílal, chci tu aplikaci mít plnou těch všech
   možných UI komponent." Jedna z těch knihoven je bklit
   (ui.bklit.com, monorepo bklit, balíček packages/ui @bklitui/ui 0.0.0,
   Visx 4.0.1, d3-shape, d3-sankey, motion 12.27, MIT), a je to knihovna
   grafů: osmnáct typů kresby, které appka neměla.

   NEINSTALUJE SE (docs/20-upgrade.md, rozhodnutí 2). bklit je React
   a Visx, Papayai je jeden soubor bez sestavovacího řetězce. Do
   repozitáře z bklitu nejde ani řádek; přebírá se ANATOMIE a ČÍSLA,
   tedy z čeho se ta která kresba skládá a jaké má poloměry, tahy
   a doby. Zdroj je stažený ve scratchpadu, u každé kresby stojí jméno
   souboru, ze kterého recept je.

   PROČ DRUHÝ SOUBOR A NE POKRAČOVÁNÍ kresba.js

   kresba.js má 2 183 řádků a nese pět typů kresby plus celou obsluhu
   bubliny, kříže a pilulky. Jedenáct nových kreseb by z něj udělalo
   soubor přes čtyři tisíce řádků, ve kterém by se ta obsluha ztratila.
   Dělicí čára je jasná: kresba.js drží STAV (kdo je pod prstem, co se
   ukáže v bublině, kde stojí kříž), kresby.js drží TVARY. Stav je
   jeden pro celou appku, tvarů je jedenáct a každý stojí sám.

   TŘI VĚCI, KTERÉ TENHLE SOUBOR DĚLAT NESMÍ
   (tytéž tři jako kresba.js, protože platí pro každou kresbu v appce)

   1. MĚNIT ROZMĚR KRESBY. Šířka a výška se berou z tokenů
      (--graf-sirka 240, --graf-pas 74, --graf-zaklad 20) nebo
      z atributů data-sirka a data-vyska hostitele, VŽDY v bodech, a
      zapisují se do atributů width a height svg. Jednotka viewBoxu se
      rovná bodu. Nikdy se neptáme na šířku obalu ani okna: preview
      /shoda.js měří sloupec grafu a buňku mřížky na CELÝ BOD mezi
      telefonem (402) a stolem (1440) a roztažený graf na stole byla
      Davidova původní stížnost.

   2. PSÁT DO PÁSU, KTERÝ KRESLÍ NĚKDO JINÝ. shoda.js počítá součástky
      selektorem '.bars > *' a '[data-p=sloupce] > *', takže každý uzel
      vložený do pásu je pro ni sloupec grafu. Kresby odsud proto jdou
      do vlastního svg, popisky a legendy do HTML vrstev ZA svg, a
      bublina, kříž i pilulka leží v body (obsluhuje je kresba.js).

   3. POČÍTAT DATA. Kresba dostane hotová čísla. Normalizaci profilu
      klienta na 0 az 100 dělá data.js, vahy pipeline 40-obchod.js,
      prahy hustoty 05-graf.js. Kresba, která si data dopočítává, je
      druhé místo, kde se ta pravda tvoří, a ta dvě místa se rozejdou.

   CO SE Z BKLITU NEPŘEBÍRÁ A PROČ (výčet je součástí receptu)

     3D hloubka sloupce        grafy.css hloubku na datech zakazuje
                               a boční stěna je vodorovně posunutý stín
     svíčky, mapa krajů        appka pro ně nemá data
     živá čára s tepající      pohyb bez sdělení (vkus P1)
       tečkou
     pět barevných řad         jeden akcent (docs/03-design.md); řady
       (--chart-1 az 5)        se liší tuší, čárkováním a jménem
     přechod lime na emerald   závažnost barvou
     rozostření (drop-shadow   místo svitu širší podkladový tah, místo
       12, blur 1.5 a 2)       rozostření krytí; blur jen 4 body na
                               malém prvku při odchodu kostry
     prefers-reduced-motion    doktrína ho vědomě nezavádí (David
                               14. srpna, backlog 7); vkus P6 se s ní
                               hádá, platí doktrína
     doby 500 az 1600 ms       strop 0,45 s na sled (doktrína)

   API. Všechny kresby mají týž tvar:

     K2.<jmeno>(host, data, volby) -> svg (nebo null u prázdných dat)

   Hostitel se vyprázdní, dostane třídu graf-host a atribut data-kresba;
   svg dostane class="kresba <jmeno>" a data-kresba="<jmeno>", podle
   kterého kresba.js pozná, jak v něm hledat cíl (zpusob() tamtéž):

     slunce, prstence   podle poloměru a úhlu (najdiVPrstencich)
     rozptyl, pavucina  nejbližší bod v poloměru 24 (najdiNejblizsi)
     tok                stuha přes isPointInStroke (najdiVTahu)
     ostatní            nejbližší cíl po ose x (osa)

   Cíl je vždy prvek s třídou cil a atributem data-bublina; ostatní
   atributy (data-tecky, data-znacky, data-pilulka, data-index,
   data-cx, data-cy, data-r0, data-r1, data-od, data-do) čte kresba.js.

   DEKLARATIVNĚ. Vzorník a statické obrazovky nechtějí modul: stačí
   <div data-kresba="trychtyr" data-data='[...]'></div> a K2.navesit
   (koren), které app.js volá po každém vykresli(pohled). Modul
   s živými daty volá funkci přímo, ale vždy za stráží:
     var K2 = window.Etalon.kresby;
     if (K2 && K2.trychtyr) K2.trychtyr(host, data);
     else K.prazdno(host, 'Nothing yet');
   ============================================================ */
(function () {
  'use strict';
  window.Etalon = window.Etalon || {};

  function G() { return window.Etalon.graf || null; }
  function K() { return window.Etalon.kresba || null; }
  function P() { return window.Etalon.pohyb || null; }
  function D() { return window.Etalon.data || null; }

  var SVG = 'http://www.w3.org/2000/svg';

  function tvor(jmeno, trida) {
    var el = document.createElementNS(SVG, jmeno);
    if (trida) el.setAttribute('class', trida);
    return el;
  }
  function atr(el, mapa) {
    for (var k in mapa) {
      if (Object.prototype.hasOwnProperty.call(mapa, k)) el.setAttribute(k, mapa[k]);
    }
    return el;
  }
  /** Jedno desetinné místo. Kresba je v bodech a druhá desetina je
      pod rozlišením obrazovky; kratší atribut je i menší soubor
      (17 kreseb krát stovky čísel, rozpočet velikosti v poli brany). */
  function des(x) { return Math.round(x * 10) / 10; }

  /* ------------------------------------------------------------
     NÁŘADÍ NA ČÍSLA, vlna 3. září (David: "aby čísla na nich byly co
     nejvíce citelně"). Půjčuje se od kresba.js z téhož důvodu, pro
     který se odsud půjčuje legenda, prázdný stav a světelný spád:
     druhá kopie by se s tou první rozešla hned, jak by jedna dostala
     výjimku. Fungovat to musí i bez kresba.js, protože kresba, která
     bez sousedního souboru spadne, je horší než kresba bez lemu; proto
     má lem i vlastní tělo, které dělá totéž bez volání.
     ------------------------------------------------------------ */

  function lem(t) {
    var k = K();
    if (k && k.lem) return k.lem(t);
    if (!t) return t;
    t.classList.add('graf-lem');
    t.setAttribute('paint-order', 'stroke fill');
    t.setAttribute('stroke', 'var(--plocha-1)');
    t.setAttribute('stroke-width', '3');
    t.setAttribute('stroke-linejoin', 'round');
    return t;
  }

  function cislovka(t, usazeni) {
    var k = K();
    if (k && k.cislovka) return k.cislovka(t, usazeni);
    if (!t) return t;
    t.classList.add('graf-cislo');
    t.setAttribute('data-usazeni', usazeni || 'osa');
    if (usazeni !== 'osa') lem(t);
    return t;
  }

  function neseCislo(znacka) {
    var k = K();
    if (k && k.neseCislo) return k.neseCislo(znacka);
    if (znacka) znacka.setAttribute('data-nese-cislo', '1');
    return znacka;
  }

  /* DOKONČENÍ KRESBY NAD ŽIVÝM DOKUMENTEM. Dno písma, usazení nad
     značku, vtěsnání do viewBoxu i proředění se všechny ptají na
     ZMĚŘENÝ text, takže musí přijít az za host.appendChild: nad
     odpojeným svg vrací getBoundingClientRect nuly.

     POŘADÍ JE DANÉ A NENÍ LIBOVOLNÉ:
       1. dno písma, protože podle výsledné velikosti se měří všechno
          ostatní; kdyby přišlo později, prořeďovalo by se podle písma,
          které tam nakonec nebude,
       2. usazení nad značku, které rozhoduje, jestli číslo stojí nad
          sloupcem, nebo uvnitř něj,
       3. vtěsnání do viewBoxu, které krajní popisek POSOUVÁ,
       4. teprve pak proředění, protože rozestup naměřený před
          vtěsnáním je jiný než ten výsledný (naměřená čísla u prored
          v kresba.js: na histogramu se šesti pásmy mínus 4,4 bodu
          místo dvanácti).
     Ubrání popisku s ničím nehýbe, takže se za proředění už nic
     nevrací.

     Prořeďovat se dá víc řad naráz: vybery je buď jeden selektor,
     nebo pole dvojic [selektor, vzduch]. Časová osa a řada hodnot jsou
     dvě řady a jedna se smí proředit, aniž by se druhá dotkla. */
  function dokonci(svg, vybery, vzduch) {
    var k = K();
    if (!svg || !k) return;
    if (k.dnoPisma) k.dnoPisma(svg);
    if (k.usadNad) k.usadNad(svg);
    if (k.vtesnej) k.vtesnej(svg);
    var stav = 'vsechna';
    var seznam = !vybery ? [] : (typeof vybery === 'string' ? [[vybery, vzduch]] : vybery);
    if (k.prored) {
      seznam.forEach(function (v) {
        if (k.prored(svg.querySelectorAll(v[0]), v[1]) === 'prorideno') stav = 'prorideno';
      });
    }
    if (k.stavCisel) k.stavCisel(svg, stav);
    // Odečítač obrazovky čte z kresby jenom aria-label, protože role
    // img své potomky skryje; ozvi() do něj doplní čísla, která popis
    // volajícího ještě nenese (důvod a meze u ozvi v kresba.js).
    if (k.ozvi) k.ozvi(svg);
  }

  /** Číslo do bubliny. Formát drží data.js (mezery po tisících podle
      jazyka appky); bez něj se píše holé číslo, ne vlastní formát:
      dva různé zápisy téhož čísla na jedné obrazovce jsou horší než
      jeden strohý. */
  function cislo(x) {
    var d = D();
    if (d && typeof d.cislo === 'function') return d.cislo(x);
    return String(Math.round(x));
  }

  var poradi = 0;
  function noveId(predpona) { poradi++; return 'kresby-' + predpona + '-' + poradi; }

  /** Světelný spád těla tvaru. Vede přes kresba.js ze stejného důvodu
      jako prázdný stav a pásma: jeden přechod, jedno místo, jeden blok
      stop-color v grafy.css. Bez kresba.js (pult vzorníku ho nelinkuje)
      vrací null a twin tvar se pak nekreslí; hranice dat se tím nezmění
      ani o bod, protože tělo je jenom vnitřek. */
  function spadTela(svg) {
    var k = K();
    return (k && k.spadTela) ? k.spadTela(svg) : null;
  }

  /**
   * Rozměr v BODECH, nikdy z šířky obalu.
   *
   * Pořadí zdrojů: volby z modulu, data-sirka a data-vyska hostitele
   * (statické obrazovky a vzorník), tokeny --graf-* z CSS, záloha
   * v konstantě. Poslední článek je tam proto, že getComputedStyle
   * nad odpojeným prvkem vrací prázdno a kresba se staví i mimo
   * dokument (vzorník ji vkládá až po sestavení).
   */
  /**
   * ŠÍŘKA DRÁHY, 2. září, opravář dráhy kresby.
   *
   * Kritik telefonu i kritik stolu naměřili totéž: pásová kresba se
   * kreslí napevno 240 bodů a vedle ní zůstává prázdná země. Na 402
   * je trychtýř Zakázek 240 v dráze 370 (130 bodů prázdna), rozptyl
   * Klientů 240 z 370, teploměr Klienta 240 z 370; na 1440 je
   * trychtýř Výhledu 240 v dráze 733, tedy 493 bodů prázdna, 67 %
   * dráhy. Jediná kresba, která dráhu vyplní, je čára Výhledu, a ta
   * to umí jen proto, že jí modul šířku pošle.
   *
   * PROČ TO NEODPORUJE BODU 1 HLAVIČKY. Bod 1 zakazuje MĚNIT rozměr
   * kresby za zády volajícího a hlídá, aby se stůl nelišil od
   * telefonu. Tahle funkce stojí až na místě ZÁLOHY: pořadí zdrojů
   * v rozmer() zůstává volby z modulu, data-sirka hostitele, teprve
   * pak tohle a nakonec token. Kdo šířku pošle, dostane ji na bod
   * přesně, a shoda.js měří sloupce jen v .bars a [data-p=sloupce],
   * kam žádná z těchhle kreseb nesahá (jde do vlastního svg, bod 2).
   *
   * KRUHOVÉ KRESBY SEM NEPATŘÍ. Prstenec, prstence, slunce, pavučina
   * a oblouk budíku si drží průměr z tokenu: kruh roztažený na dráhu
   * 733 by byl zvětšená součástka, a to doktrína zakazuje výslovně
   * (docs/03-design.md, "na stole je víc sloupců, nikdy zvětšené
   * součástky").
   *
   * Odpojený hostitel vrací nulu (vzorník staví kresbu dřív, než ji
   * vloží), a to je správně: nula propadne na token, jak propadala.
   */
  function sirkaDrahy(host) {
    if (!host || !host.isConnected) return 0;
    var w = 0;
    try { w = host.clientWidth || 0; } catch (chyba) { return 0; }
    if (!(w > 0)) return 0;
    var st = null;
    try { st = getComputedStyle(host); } catch (chyba) { st = null; }
    if (st) {
      var vl = parseFloat(st.paddingLeft) || 0;
      var vp = parseFloat(st.paddingRight) || 0;
      w = w - vl - vp;
    }
    /* Zaokrouhlení na CELÝ BOD. Dráha bývá zlomková (346,5 na 402
       v boku Kasy) a viewBox se zlomkem by rozházel jednotku, ve
       které kresba počítá; shoda.js navíc měří sloupec a buňku na
       celý bod. Dolní mez 160 je tam proto, aby úzká dráha (vzorník
       ve dvou sloupcích) kresbu nezmáčkla pod čitelnost. */
    return w >= 160 ? Math.round(w) : 0;
  }

  /**
   * MĚŘÍ TENHLE HOSTITEL BRÁNA shoda.js NA BOD?
   *
   * shoda.js má v konstantě DRUHY jeden druh, u kterého porovnává
   * VELIKOST na bod mezi telefonem a stolem: "sloupce grafu", tedy
   * '.bars > *, .sloupce > *, .graf .bar, .q-osa-sloupec,
   * [data-p="sloupce"] > *, [data-p="okno"] > *' (preview/shoda.js,
   * konstanty DRUHY a NA_BOD). Kresba, která v takovém hostiteli
   * roztáhne svg z 330 na 733 bodů, tu bránu shodí, a to je správně:
   * ten rozměr je dohoda s bránou, ne vada. Proto se roztahování
   * v takovém hostiteli vypne a číslo z data-sirka platí na bod.
   */
  function merenaShodou(host) {
    if (!host || !host.closest) return false;
    return !!host.closest('[data-p="sloupce"], [data-p="okno"], .bars, .sloupce');
  }

  /**
   * @param roztazitelna PÁSOVÁ kresba se smí roztáhnout na dráhu.
   *
   * PROČ, 2. září, opravář dráhy kresby (nálezy N3 a N5, oba vysoké
   * a od obou kritiků). Kresby stály na pevných bodech z data-sirka
   * a vedle nich zůstávala prázdná země: trychtýř Výhledu 240 bodů
   * v dráze 733 na 1440, tedy 493 bodů prázdna, 67 procent dráhy;
   * na 402 týž trychtýř 240 v dráze 370 (130 prázdna); teploměr Kasy
   * 240 v 346; tok 240 v 733. Jediná kresba, která dráhu vyplnila,
   * byla čára Výhledu, a jen proto, že jí modul šířku posílá spočtenou
   * z clientWidth.
   *
   * Roste se JEN NAHORU: číslo z volby nebo z data-sirka je od téhle
   * chvíle DNO, ne rozkaz. Užší dráha (vzorník ve dvou sloupcích,
   * bok 270) kresbu nezmáčkne, protože sirkaDrahy pod 160 body vrací
   * nulu a nula neroste.
   *
   * KRUHOVÉ KRESBY SEM NEPATŘÍ (prstenec, prstence, slunce, pavučina,
   * oblouk budíku): kruh roztažený na dráhu 733 by byl zvětšená
   * součástka a to doktrína zakazuje výslovně (docs/03-design.md).
   * Kruhy mají vlastní strop --kolac-max 168, viz grafy.css.
   */
  function rozmer(host, o, sirkaZ, vyskaZ, roztazitelna) {
    var st = null;
    try { st = getComputedStyle(host); } catch (chyba) { st = null; }
    function token(jmeno, zaloha) {
      if (!st) return zaloha;
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    function cti(jmeno) {
      var v = parseFloat(host.getAttribute(jmeno));
      return isFinite(v) && v > 0 ? v : 0;
    }
    var sirka = (o.sirka > 0 ? o.sirka : 0) || cti('data-sirka') || sirkaZ || token('--graf-sirka', 240);
    if (roztazitelna && !merenaShodou(host) && !(o.sirka > 0) && !cti('data-sirka')) {
      var drah = sirkaDrahy(host);
      if (drah > 0) sirka = drah;
    }
    return {
      sirka: sirka,
      vyska: (o.vyska > 0 ? o.vyska : 0) || cti('data-vyska') || vyskaZ || token('--graf-pas', 74),
      zaklad: (typeof o.zaklad === 'number' && o.zaklad >= 0)
        ? o.zaklad : token('--graf-zaklad', 20)
    };
  }

  /** Hostitel se vyprázdní a označí. Vyprázdnění je povinné a měřené:
      kresba.js má v prazdno() naměřeno, že bez něj vyroste graf na
      Runwayi po čtyřech návštěvách obrazovky ze 42,8 na 171,1 bodu. */
  function pripravHosta(host, jmeno) {
    host.textContent = '';
    host.classList.add('graf-host');
    host.setAttribute('data-kresba', jmeno);
    /* HOSTITEL, KTERY PRIPRAVIL MODUL, UZ JE NAKRESLENY.

       Bez teto znacky ho navesit() nasel jako "deklarativni a jeste
       nenakresleny", nenasel u nej data-data (modul si data drzi
       v pameti, do znacky je nepise) a prekreslil zivou kresbu do
       prazdna. Dve drahy teto vlny to obchazely rucne na Sends
       a na GitHubu; obchvat patri sem.

       Priznak je zamerne TYZ, jaky sazi navesit(): pro app.js, ktere
       pri zmene sirky okna priznak sunda a necha prekreslit, jsou obe
       cesty tyz pripad, a to je spravne, protoze modul svou kresbu
       stejne prekresluje sam pri kazdem vykresleni obrazovky. */
    host.setAttribute('data-kresba-hotovo', '1');
    return host;
  }

  /** Prázdný stav vede přes kresba.js: jedna věta, jeden vzhled, jedno
      místo. Bez kresba.js (pult vzorníku ho nelinkuje) se napíše sama. */
  function prazdno(host, text) {
    var k = K();
    if (k && k.prazdno) return k.prazdno(host, text);
    host.textContent = '';
    var p = document.createElement('p');
    p.className = 'graf-prazdno';
    p.textContent = text || 'Nothing to show yet';
    host.appendChild(p);
    return p;
  }

  function svgZaklad(jmeno, sirka, vyska, popis) {
    var s = tvor('svg', 'kresba ' + jmeno);
    atr(s, {
      width: des(sirka), height: des(vyska),
      viewBox: '0 0 ' + des(sirka) + ' ' + des(vyska),
      /* JEDEN CÍL TABU NA KRESBU, 2. září, opravář dráhy kresby
         (nález N9). Kresby byly do tohohle kola pro klávesnici
         neviditelné: naměřeno 0 zaostřitelných cílů ze 14 na Výhledu
         a z 8 na Zakázkách. Šipky uvnitř obsluhuje kresba.js
         (putovní ukazovátko, Home, End, Escape); kostra grafu
         a jiskra ho nedostávají, protože v nich není co číst. */
      'data-kresba': jmeno, role: 'img', tabindex: '0'
    });
    if (popis) s.setAttribute('aria-label', popis);
    return s;
  }

  /** Cíl bubliny. Průhledný obdélník přes celou výšku sloupce, ne bod
      na kresbě: prst ani kurzor netrefí pětibodový bod a nemá proč
      (Recharts tooltipEventType axis, bklit use-chart-interaction.ts). */
  function cilOsy(x, sirka, vyska, text, doplnky) {
    var g = tvor('g', 'cil');
    var hit = tvor('rect', 'cil-pole');
    atr(hit, { x: des(x), y: 0, width: des(sirka), height: des(vyska) });
    g.appendChild(hit);
    g.setAttribute('data-bublina', text);
    g.setAttribute('data-x', des(x + sirka / 2));
    if (doplnky) atr(g, doplnky);
    return g;
  }

  /** Bod na kružnici od DVANÁCTI HODIN po směru hodinových ručiček.
      Táž soustava, ve které kreslí prstenec v kresba.js a ve které
      hledá cíl najdiVPrstencich: kdyby se rozešly, ťukalo by se vedle. */
  function bod(sx, sy, r, zlomek) {
    var a = zlomek * 2 * Math.PI - Math.PI / 2;
    return { x: sx + r * Math.cos(a), y: sy + r * Math.sin(a) };
  }

  /** Oblouk mezikruží jako uzavřená cesta (d3-shape arc bez zaoblení).
      Celý kruh se musí kreslit dvěma půloblouky: jedno A o 360 stupňů
      má stejný začátek i konec a prohlížeč z něj nenakreslí nic. */
  function cestaOblouku(sx, sy, r0, r1, od, doo) {
    var plny = (doo - od) >= 0.9999;
    if (plny) {
      return 'M' + des(sx - r1) + ' ' + des(sy) +
        ' A' + des(r1) + ' ' + des(r1) + ' 0 1 1 ' + des(sx + r1) + ' ' + des(sy) +
        ' A' + des(r1) + ' ' + des(r1) + ' 0 1 1 ' + des(sx - r1) + ' ' + des(sy) +
        ' M' + des(sx - r0) + ' ' + des(sy) +
        ' A' + des(r0) + ' ' + des(r0) + ' 0 1 0 ' + des(sx + r0) + ' ' + des(sy) +
        ' A' + des(r0) + ' ' + des(r0) + ' 0 1 0 ' + des(sx - r0) + ' ' + des(sy) + ' Z';
    }
    var a = bod(sx, sy, r1, od), b = bod(sx, sy, r1, doo);
    var c = bod(sx, sy, r0, doo), d = bod(sx, sy, r0, od);
    var velky = (doo - od) > 0.5 ? 1 : 0;
    return 'M' + des(a.x) + ' ' + des(a.y) +
      ' A' + des(r1) + ' ' + des(r1) + ' 0 ' + velky + ' 1 ' + des(b.x) + ' ' + des(b.y) +
      ' L' + des(c.x) + ' ' + des(c.y) +
      ' A' + des(r0) + ' ' + des(r0) + ' 0 ' + velky + ' 0 ' + des(d.x) + ' ' + des(d.y) + ' Z';
  }

  /** Lomená cesta z bodů. Kresby odsud kreslí lomeně schválně: hladká
      křivka může naznačit průběh mezi dvěma měřeními a to je u dat
      jediná nepřijatelná ozdoba (kresba.js, usekHladky, táž věta). */
  function cestaLomena(body) {
    return body.map(function (b, i) {
      return (i ? 'L' : 'M') + des(b.x) + ' ' + des(b.y);
    }).join(' ');
  }

  /** Zpoždění kaskády se STROPUJE, ne roste. Doktrína drží 0,45 s na
      celý sled (pohyb.css --t-drzeni 420 ms je nejdelší doba v appce);
      bez stropu by dvanáctý sloupec startoval ve druhé vteřině. */
  function kaskada(i, krok, strop) {
    return Math.min(typeof strop === 'number' ? strop : 210, i * krok);
  }

  // ============================================================
  // KOSTKY, tedy sloupec z kostiček
  // bklit packages/ui/src/charts/bar-squares.tsx, bar-squares-layout.ts,
  // docs components/bar-chart.mdx oddíl BarSquares (@bklitui/ui 0.0.0)
  //
  // PROČ TAHLE KRESBA. Na GitHubu stojí vedle sebe mřížka roku a pás
  // týdnů. Mřížka mluví buňkou 11 bodů (05-graf.js, MRIZKA), pás
  // souvislým obdélníkem, a jsou to dvě řeči o týchž datech. Kostičky
  // to srovnají: sloupec týdne je stoh týchž jedenáctibodových buněk,
  // takže se dá porovnat okem, ne přepočítáváním.
  //
  // Rozměry NEJSOU volné: hrana 11, mezera 3, rozteč 14 jsou čísla
  // z MRIZKA a jejich smysl je právě ta shoda. Kapacita sloupce vyjde
  // z výšky pásu: 74 bodů dá floor((74 + 3) / 14) = 5 kostiček,
  // 96 bodů dá 7.
  // ============================================================
  function kostky(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var g = G();
    var tydny = Array.isArray(data.tydny) ? data.tydny
      : (Array.isArray(data) ? data : []);
    pripravHosta(host, 'kostky');
    var hodnoty = tydny.map(function (t) {
      return (t && typeof t.hodnota === 'number') ? t.hodnota : Number(t) || 0;
    });
    if (!g || !hodnoty.length) { prazdno(host, volby.prazdno); return null; }

    var M = g.MRIZKA;
    var r = rozmer(host, volby, 0, 0);
    var pas = volby.pas > 0 ? volby.pas : r.vyska;
    // Kapacita se počítá z pásu, ne naopak: pás drží grafy.css a shoda
    // .js ho měří, kostička se mu podřizuje.
    var kapacita = Math.max(1, Math.floor((pas + M.mezera) / M.roztec));
    var vyskaPole = kapacita * M.roztec - M.mezera;
    var strop = (volby.strop > 0) ? volby.strop : g.stupnice(hodnoty).strop;
    if (!(strop > 0)) { prazdno(host, volby.prazdno); return null; }
    var prahy = g.hustotaPrahy(hodnoty);
    var sirka = tydny.length * M.roztec - M.mezera;

    var s = svgZaklad('kostky', sirka, pas, volby.popis);
    var kresleni = tvor('g', 'stohy');
    var cileG = tvor('g', 'cile');

    hodnoty.forEach(function (h, i) {
      var x = i * M.roztec;
      var kusu = (h > 0) ? Math.max(1, Math.min(kapacita, Math.round(h / strop * kapacita))) : 0;
      var stupen = g.stupenHustoty(h, prahy);

      // DRÁŽKA nad sloupcem (bklit BarColumnTrack): prázdné místo do
      // stropu je tichý vzor, ne díra. V Surface je to vryp v desce
      // (grafy.css, --graf-draha z --sk-plocha-tmava).
      var vyskaDrazky = vyskaPole - kusu * M.roztec;
      if (vyskaDrazky > 0.5) {
        var dr = tvor('rect', 'drazka');
        atr(dr, {
          x: des(x), y: des(pas - vyskaPole),
          width: M.bunka, height: des(vyskaDrazky - M.mezera > 0 ? vyskaDrazky - M.mezera : vyskaDrazky),
          rx: M.radius
        });
        kresleni.appendChild(dr);
      }

      for (var j = 0; j < kusu; j++) {
        var k = tvor('rect', 'kostka u' + stupen);
        atr(k, {
          x: des(x), y: des(pas - (j + 1) * M.roztec + M.mezera),
          width: M.bunka, height: M.bunka, rx: M.radius
        });
        // Kaskáda zdola nahoru po 24 ms se stropem 210 ms: pět kostiček
        // dojede za 96 + 180 = 276 ms, sedm za 144 + 180 = 324 ms, obojí
        // pod stropem 420 ms. bklit má kaskádu 1100 ms na celý sloupec.
        k.style.animationDelay = kaskada(j, 24, 210) + 'ms';
        kresleni.appendChild(k);
      }

      var jednotka = volby.jednotka || 'commit';
      var popis = (tydny[i] && tydny[i].jmeno) ? tydny[i].jmeno
        : ((tydny[i] && tydny[i].od && D() && D().datumKratce) ? D().datumKratce(tydny[i].od) : '');
      cileG.appendChild(cilOsy(x - M.mezera / 2, M.roztec, pas,
        (popis ? popis + '\n' : '') + cislo(h) + ' ' + jednotka + (h === 1 ? '' : 's'),
        { 'data-index': i }));
    });

    /* ČÍSLO NAD NEJVYŠŠÍM A POSLEDNÍM TÝDNEM, 3. září. Kostky do téhle
       chvíle nenesly jediné číslo. Nad každý týden ho dát nejde: rok
       má 53 sloupců po 14 bodech rozteče a nejkratší číslo měří 7,
       takže by na sebe čísla dosedla už při dvouciferných hodnotách.
       Kreslí se proto dvě: NEJVYŠŠÍ týden, tedy ten, kvůli kterému se
       na kresbu kouká, a POSLEDNÍ, tedy dnešek. Když padnou na jeden
       týden, zůstane jedno; když se do sebe pletou, sebere jedno
       proředění v dokonci() níž.
       Nula se kreslí taky, aby prázdný rok šel poznat od nenačteného. */
    var iMax = 0, iKon = hodnoty.length - 1;
    hodnoty.forEach(function (h, i) { if (h > hodnoty[iMax]) iMax = i; });
    [iMax, iKon].forEach(function (i, poradi) {
      if (poradi === 1 && i === iMax) return;
      var kusuI = (hodnoty[i] > 0) ? Math.max(1, Math.min(kapacita, Math.round(hodnoty[i] / strop * kapacita))) : 0;
      var t = cislovka(tvor('text', 'hodnota'), 'nad');
      atr(t, {
        x: des(i * M.roztec + M.bunka / 2),
        y: des(pas - kusuI * M.roztec - 5),
        'data-vrsek': des(pas - kusuI * M.roztec),
        'text-anchor': 'middle'
      });
      t.textContent = cislo(hodnoty[i]);
      kresleni.appendChild(t);
    });

    s.appendChild(kresleni);
    s.appendChild(cileG);
    host.appendChild(s);
    dokonci(s, 'text.hodnota', 4);
    // Rok o 53 týdnech měří 739 bodů a do žádné dráhy se nevejde
    // (telefon 370, ČELO stolu 564): roluje se, nezmenšuje. Zmenšit
    // znamená mít dvě různě velké buňky podle toho, kdo se dívá.
    if (sirka > 320) host.classList.add('kresba-roluje');
    return s;
  }

  // ============================================================
  // SLOŽENÁ, tedy sloupce a čára a plocha na jedné ose
  // bklit packages/ui/src/charts/composed-chart.tsx, series-bar.tsx,
  // series-bar-layout.ts, time-series-chart-shell.tsx
  //
  // PROČ. Roční Cash dnes kreslí sloupce příjmů a rysku průměru jako
  // dva nesouvisející prvky (.bars a .ref), takže se průměr čte jako
  // ozdoba pásu a odtok v grafu není vůbec. Složená kresba je jedna
  // stupnice a tři řady: co přišlo (sloupec), co obvykle chodí (čára)
  // a co odteklo (plocha). Teprve tím se dá odečíst, který měsíc
  // vydělal a který jen protekl.
  // ============================================================
  function slozena(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var g = G();
    var mesice = Array.isArray(data.mesice) ? data.mesice : (Array.isArray(data) ? data : []);
    pripravHosta(host, 'slozena');
    if (!g || !mesice.length) { prazdno(host, volby.prazdno); return null; }

    // Pásová kresba: roste na dráhu, viz rozmer(). Na Kase roku ji
    // drží data-sirka 330, protože její hostitel je [data-p=sloupce]
    // a ten měří shoda.js na bod.
    var r = rozmer(host, volby, sirkaDrahy(host), 0, true);
    var vyskaDat = Math.max(8, r.vyska - r.zaklad);
    var n = mesice.length;
    // Krok drží token --graf-krok-max 20 bodů, ne šířka obalu: sloupec
    // grafu měří shoda.js na bod mezi 402 a 1440.
    var krok = r.sirka / n;
    var sirkaSloupce = Math.max(4, krok - 4);

    var vse = [];
    mesice.forEach(function (m) {
      ['prijem', 'prumer', 'odtok'].forEach(function (k) {
        if (typeof m[k] === 'number' && isFinite(m[k])) vse.push(m[k]);
      });
    });
    var strop = (volby.strop > 0) ? volby.strop : g.stupnice(vse).strop;
    if (!(strop > 0)) { prazdno(host, volby.prazdno); return null; }
    function y(v) { return vyskaDat - Math.max(0, Math.min(1, v / strop)) * vyskaDat; }

    var s = svgZaklad('slozena', r.sirka, r.vyska, volby.popis);

    // 1. VODICÍ LINKY na dílcích osy, ne ve čtvrtinách plochy: z linky
    //    se pak dá odečíst hodnota (Recharts CartesianGrid, bklit grid
    //    .tsx rowTickValues).
    var mrez = tvor('g', 'mrez');
    g.osa(strop).forEach(function (d, i) {
      var l = tvor('line', i === 0 ? 'zaklad' : 'vodic');
      atr(l, { x1: 0, y1: des(vyskaDat - d.podil / 100 * vyskaDat), x2: des(r.sirka), y2: des(vyskaDat - d.podil / 100 * vyskaDat) });
      mrez.appendChild(l);
    });
    s.appendChild(mrez);

    /* 1b. PÁSMA, 2. září, opravář dráhy kresby (návrh O14 od stavitele
          obr-penize). Vodorovný pás mezi dvěma hodnotami stupnice,
          typicky limit DPH 2 000 000 na ročním Income: kresliPasma
          umí kresba.js (bklit reference-area.tsx), tady se jen
          půjčuje, aby vzor šraf i svorky zůstaly na jednom místě.
          Vrstva stojí NAD mřížkou a POD daty: pásmo je stupnice, ne
          řada. Volba se jmenuje pasma a má tvar
          [{od, do, vzor, hrany, svorky, popisek}], stejný jako
          u K.cara, aby volající nemusel znát dvě dohody. */
    var K1 = K();
    if (Array.isArray(volby.pasma) && volby.pasma.length && K1 && K1.kresliPasma) {
      var defsP = tvor('defs');
      s.appendChild(defsP);
      s.appendChild(K1.kresliPasma(defsP, volby.pasma, 0, r.sirka, vyskaDat, y, krok));
    }

    // 2. PLOCHA ODTOKU pod vším: je to podklad, ne řada k odečítání.
    var body = mesice.map(function (m, i) {
      return { x: i * krok + krok / 2, y: y(m.odtok || 0) };
    });
    if (mesice.some(function (m) { return m.odtok > 0; })) {
      var pl = tvor('path', 'vypln odtok');
      atr(pl, {
        d: 'M' + des(body[0].x) + ' ' + des(vyskaDat) + ' ' +
          cestaLomena(body).replace(/^M/, 'L') +
          ' L' + des(body[n - 1].x) + ' ' + des(vyskaDat) + ' Z'
      });
      s.appendChild(pl);
    }

    // 3. SLOUPCE PŘÍJMŮ. Šířka 16 bodů při kroku 20 (krok minus mezera
    //    4) je táž jako v pásu .bars, jinak by shoda.js nahlásila
    //    rozdíl mezi dvěma pásy téže appky.
    var sloupce = tvor('g', 'sloupce');
    var iVrchol = 0;
    mesice.forEach(function (m, i) {
      if ((m.prijem || 0) > (mesice[iVrchol].prijem || 0)) iVrchol = i;
    });
    mesice.forEach(function (m, i) {
      var v = m.prijem || 0;
      var yv = y(v);
      var b = tvor('rect', 'sloupec');
      atr(b, {
        x: des(i * krok + (krok - sirkaSloupce) / 2), y: des(yv),
        width: des(sirkaSloupce), height: des(Math.max(0, vyskaDat - yv)), rx: 2
      });
      // Řazený růst po 28 ms: dvanáct měsíců dojede za 308 + 180 ms.
      // bklit dává 0,4 krát 1200 / n, tedy 40 ms; strop 0,45 s to sráží.
      b.style.animationDelay = kaskada(i, 28, 308) + 'ms';
      sloupce.appendChild(b);
      /* TĚLO SLOUPCE, vlna HLOUBKA. Týž obdélník o týchž čtyřech
         souřadnicích potažený světelným spádem: sloupec dostane
         zaoblený vršek nasvícený shora a tmavší patu, tedy hmotu,
         a přitom se nehne ani jeden bod jeho hranice. Kdyby se
         hmota dělala stínem, dala by se výška sloupce přečíst
         dvakrát a druhé čtení by lhalo (viz hlavička SKEUOMORFNÍ
         REŽIM v grafy.css); spád uvnitř tvaru druhé čtení nedělá. */
      var idSpadS = spadTela(s);
      if (idSpadS) {
        var teloS = tvor('rect', 'sk-telo');
        atr(teloS, {
          x: des(i * krok + (krok - sirkaSloupce) / 2), y: des(yv),
          width: des(sirkaSloupce), height: des(Math.max(0, vyskaDat - yv)),
          rx: 2, fill: 'url(#' + idSpadS + ')'
        });
        sloupce.appendChild(teloS);
      }
      /* HODNOTA NAD NEJVYŠŠÍM A POSLEDNÍM SLOUPCEM, 3. září. Složená
         kresba do téhle chvíle nenesla jediné číslo: rok Cash se dal
         přečíst jedině bublinou.

         Proč dvě čísla a ne dvanáct. Na Kase 402 je dvanáct měsíců
         v dráze 330, tedy krok 27,5 bodu, a částka "10,000" měří ve
         dvanáctibodovém písmu 40; změřeno ve zkušebně, kde dvanáct
         čísel skončilo v jedné slité řádce. Kreslí se proto NEJVYŠŠÍ
         měsíc, tedy ten, kvůli kterému se na rok kouká, a POSLEDNÍ,
         tedy ten, kde rok končí; ostatní nese bublina, kříž a pilulka
         nad kresbou. Když oba padnou na týž měsíc, zůstane jedno.
         Nula se kreslí taky: měsíc bez příjmu se pak pozná od měsíce,
         který se nenačetl. */
      if (i === iVrchol || i === n - 1) {
      /* NAD SLOUPEC, A KDYŽ SE NAD NĚJ NEVEJDE, DOVNITŘ POD JEHO HRANU.
         Naměřeno ve zkušebně 3. září: nejvyšší sloupec sahá na strop
         stupnice, takže nad ním nezbývá ani bod a číslo se o horní
         hranu viewBoxu ořízlo (rámeček na y mínus 4). Dvanáct bodů je
         horní dotah dvanáctibodového písma, tedy dno doktríny, a pět
         bodů je vzduch mezi číslem a hranou sloupce; uvnitř sedí číslo
         o čtrnáct bodů pod hranou, tedy s účařím pod horním dotahem.
         Lem drží čitelnost obojím směrem, protože uvnitř leží číslo na
         plné barvě sloupce. */
        var tv = cislovka(tvor('text', 'hodnota'), 'nad');
        atr(tv, {
          x: des(i * krok + krok / 2), y: des(yv - 5), 'data-vrsek': des(yv),
          'text-anchor': i === n - 1 && i !== iVrchol ? 'end' : 'middle'
        });
        tv.textContent = cislo(v);
        neseCislo(b);
        sloupce.appendChild(tv);
      }
    });
    s.appendChild(sloupce);

    // 4. ČÁRA KLOUZAVÉHO PRŮMĚRU čárkovaně: je to referenční hodnota,
    //    ne měření, a čárkování to říká i bez barvy (jeden akcent).
    if (mesice.some(function (m) { return typeof m.prumer === 'number'; })) {
      var c = tvor('path', 'cara prumer carkovana');
      atr(c, {
        d: cestaLomena(mesice.map(function (m, i) {
          return { x: i * krok + krok / 2, y: y(m.prumer || 0) };
        })),
        pathLength: '1'
      });
      s.appendChild(c);
    }

    // 5. POPISKY POD OSOU, ob kolikátý počítá 05-graf.js z šířky.
    var jmena = mesice.map(function (m) { return m.jmeno || ''; });
    var krokPop = g.krokPopisku(n, 45);
    if (r.zaklad > 0 && jmena.some(function (j) { return j; })) {
      mesice.forEach(function (m, i) {
        if (i % krokPop !== 0 || !jmena[i]) return;
        var t = tvor('text', 'popisek');
        var x = i * krok + krok / 2, kotva = 'middle';
        if (i === 0) { x = 0; kotva = 'start'; }
        if (i === n - 1) { x = r.sirka; kotva = 'end'; }
        // Dotah dvanáctibodového písma jsou 4 body (sonda D1, 5. září):
        // na výška minus 3 sahal rámeček bod pod dno studny. V appce se
        // složená kresba dnes nekreslí (Kasa rok), nezměřeno v appce.
        atr(t, { x: des(x), y: des(r.vyska - 4), 'text-anchor': kotva });
        t.textContent = jmena[i];
        s.appendChild(t);
      });
    }

    // 6. CÍLE BUBLINY se třemi řádky a tečkou v barvě řady
    //    (bklit tooltip-content.tsx: tečka 10 bodů před popiskem).
    var cileG = tvor('g', 'cile');
    var jm = volby.jmena || { prijem: 'Paid', prumer: 'Average', odtok: 'Costs' };
    mesice.forEach(function (m, i) {
      var radky = [];
      var tecky = [];
      if (typeof m.prijem === 'number') { radky.push(jm.prijem + ' ' + cislo(m.prijem)); tecky.push('r0'); }
      if (typeof m.prumer === 'number') { radky.push(jm.prumer + ' ' + cislo(m.prumer)); tecky.push('r1'); }
      if (typeof m.odtok === 'number') { radky.push(jm.odtok + ' ' + cislo(m.odtok)); tecky.push('r2'); }
      var cil = cilOsy(i * krok, krok, r.vyska, (jmena[i] || '') + '\n' + radky.join('\n'), {
        'data-index': i, 'data-tecky': tecky.join(' '), 'data-zaklad-y': des(vyskaDat)
      });
      if (jmena[i]) cil.setAttribute('data-pilulka', jmena[i]);
      cileG.appendChild(cil);
    });
    s.appendChild(cileG);
    host.appendChild(s);
    // Popisky pod osou a čísla nad sloupci jsou dvě řady a prořeďují se
    // zvlášť: měsíc bez čísla pořád říká, kdy to bylo. Obojí jde přes
    // dokonci(), aby se prořeďovalo az nad vtěsnanými popisky.
    dokonci(s, [['text.popisek', 6], ['text.hodnota', 4]]);
    return s;
  }

  // ============================================================
  // TRYCHTÝŘ FÁZÍ
  // bklit packages/ui/src/charts/funnel-chart.tsx (hSegmentPath,
  // FunnelRing), docs components/funnel-chart.mdx
  //
  // PROČ. Zakázky mají osm fází (data.js FAZE) a dnes je to seznam
  // řádků: osm čísel pod sebou, ze kterých se nepozná, kde práce vázne.
  // Trychtýř dělá z těch osmi čísel jeden tvar a úzké místo je vidět
  // dřív, než se čísla přečtou.
  //
  // TŘI HALÓ VRSTVY. bklit kreslí každý segment třikrát: vnější
  // největší a nejtišší, vnitřní nejmenší a nejplnější (scale
  // 1 / 0,883 / 0,767, krytí 0,18 / 0,5 / 0,83). Tři vrstvy krytí
  // --ink na bílé dají dohromady 0,18 krát 0,87 = 0,16 tuše, tedy
  // 1,3:1: je to tvar, ne text. Čísla proto stojí MIMO segment plnou
  // tuší (4,5:1 a víc).
  // ============================================================
  function trychtyr(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var faze = Array.isArray(data.faze) ? data.faze : (Array.isArray(data) ? data : []);
    pripravHosta(host, 'trychtyr');
    faze = faze.filter(function (f) { return f && isFinite(f.hodnota); });
    if (!faze.length || !faze.some(function (f) { return f.hodnota > 0; })) {
      prazdno(host, volby.prazdno); return null;
    }

    // Trychtýř je pás, roste na dráhu: naměřeno 240 v 733 na Výhledu
    // 1440 (493 bodů prázdna) a 240 v 370 na 402 (130 prázdna).
    var r = rozmer(host, volby, sirkaDrahy(host) || 240, 96, true);
    var n = faze.length;
    var mezera = 4;
    /* ODSAZENÍ KRAJNÍCH POPISKŮ OD ROHU STUDNY 8 BODŮ, 5. září, dráha
       D1. Procento stojí uprostřed segmentu a u prvního a posledního
       segmentu tím vchází do oblouku rohu: na Zakázkách 1440 je segment
       37,6 bodu, "100%" 30, takže text začínal 3,8 bodu od levé hrany
       a v rohu r 18 ležel 4,9 bodu za obloukem (pretek-base.txt).
       Brána hlásí roh, když (r minus dx)² plus (r minus dy)² přesáhne
       (r plus 2)²: s em-boxem 2 body nad dnem (dy 2) vychází mez pro
       r 18 přesně na dx 6, tedy odsazení 6 z docs/material.md 7.2
       končí na hraně tolerance; 8 (mřížka pro r 18, tamtéž 7.1) dává
       pro r 18 rezervu 1,1 bodu a pro studnu v plátu (r 14,
       --r-vnitrni) leží celý em-box uvnitř oblouku. Posouvá se jen
       popisek, který by do rohu vešel, ostatní zůstávají na středu. */
    var OKAP_ROHU = 8;
    var krajni = [];
    var segW = (r.sirka - (n - 1) * mezera) / n;
    var my = r.vyska / 2;
    var prvni = faze[0].hodnota || 1;
    var pomery = faze.map(function (f) { return Math.max(0, Math.min(1, f.hodnota / prvni)); });

    var s = svgZaklad('trychtyr', r.sirka, r.vyska, volby.popis);
    var kresleni = tvor('g', 'segmenty');
    var cileG = tvor('g', 'cile');

    faze.forEach(function (f, i) {
      var zac = pomery[i];
      var kon = (i + 1 < n) ? pomery[i + 1] : pomery[i] * 0.92;
      var gx = i * (segW + mezera);
      // DVĚ SKUPINY NAD SEBOU, ne jedna. Vnější drží posun, vnitřní
      // příchod: CSS animace zapisuje transform a přebila by atribut
      // transform na témž uzlu, takže by se všech osm fází vykreslilo
      // na sobě v nule (změřeno na vzorníku 2. září: osm segmentů
      // stálo na x 40 místo 0, 26,5, 53, 79,5 az 212).
      var posun = tvor('g', 'segment-posun');
      atr(posun, { transform: 'translate(' + des(gx) + ' 0)' });
      var seg = tvor('g', 'segment');
      posun.appendChild(seg);
      // Příchod scaleX 0 na 1 od levé hrany, po 40 ms na fázi: osm
      // fází dojede za 280 + 270 ms pružiny karty. bklit má 0,12 s na
      // fázi, tedy 0,96 s na osm, což je přes strop 0,45 s na sled.
      seg.style.animationDelay = kaskada(i, 40, 280) + 'ms';
      seg.setAttribute('data-index', i);

      for (var l = 0; l < 3; l++) {
        var mer = 1 - (l / 3) * 0.35;
        var h0 = zac * r.vyska * 0.44 * mer;
        var h1 = kon * r.vyska * 0.44 * mer;
        var cx = 0.55 * segW;
        var p = tvor('path', 'halo h' + l);
        atr(p, {
          d: 'M0 ' + des(my - h0) +
            ' C' + des(cx) + ' ' + des(my - h0) + ' ' + des(segW - cx) + ' ' + des(my - h1) + ' ' + des(segW) + ' ' + des(my - h1) +
            ' L' + des(segW) + ' ' + des(my + h1) +
            ' C' + des(segW - cx) + ' ' + des(my + h1) + ' ' + des(cx) + ' ' + des(my + h0) + ' 0 ' + des(my + h0) + ' Z'
        });
        seg.appendChild(p);
      }

      /* TĚLO SEGMENTU, vlna HLOUBKA. Trychtýř byl do téhle chvíle tři
         průhledné haló nad sebou, tedy plochá skvrna: na dně studny
         se z ní ztratil i ten stupňovaný okraj. Twin tvar vnějšího
         haló se světelným spádem (bílá shora, břidlice zdola) mu dá
         objem, aniž by se pohnul jediný bod jeho hranice, takže
         z trychtýře jde pořád číst týž podíl. Spád je bezbarvý, takže
         najetý segment si nechá akcent. */
      var idSpad = spadTela(s);
      if (idSpad) {
        var h0 = pomery[i] * r.vyska * 0.44;
        var h1kon = kon * r.vyska * 0.44;
        var cxT = 0.55 * segW;
        var telo = tvor('path', 'sk-telo');
        atr(telo, {
          d: 'M0 ' + des(my - h0) +
            ' C' + des(cxT) + ' ' + des(my - h0) + ' ' + des(segW - cxT) + ' ' + des(my - h1kon) + ' ' + des(segW) + ' ' + des(my - h1kon) +
            ' L' + des(segW) + ' ' + des(my + h1kon) +
            ' C' + des(segW - cxT) + ' ' + des(my + h1kon) + ' ' + des(cxT) + ' ' + des(my + h0) + ' 0 ' + des(my + h0) + ' Z',
          fill: 'url(#' + idSpad + ')'
        });
        seg.appendChild(telo);
      }

      // Číslo nad segmentem a procento pod ním, obojí plnou tuší mimo
      // haló. Popisek se vynechá na segmentu užším než 24 bodů: text
      // 12 bodů má v nejkratší podobě ("100 %") kolem 30 bodů a užší
      // slot by ho ořízl bez výpustky (vkus T8).
      if (segW >= 24) {
        /* ČÍSLO A PROCENTO S LEMEM, 3. září. Do téhle chvíle stála obě
           čísla holou tuší a spoléhala na to, že se s haló segmentu
           minou. Naměřeno na Zakázkách 402: číslo mělo rámeček na
           y mínus 2, tedy dva body nad horní hranou viewBoxu, procento
           na 82 az 98 proti výšce 96, tedy dva body pod dnem; na
           nejširších fázích přitom obojí leželo na okraji haló.
           Lem to řeší tam, kde text na barvu opravdu dosedne, vtěsnání
           v dokonci() níž ho vrátí do kresby. */
        /* ÚČAŘÍ NA ČTRNÁCTI NAHOŘE A ČTYŘI NAD DNEM DOLE, 5. září,
           dráha D1 vlny 18. Číslo trychtýře leží ve skupině, která při
           příchodu jede scaleX z nuly, takže ho vtěsnání nezměří
           a poloha musí sedět rovnou. Naměřeno sondou
           scratchpad/wf/D1/sonda-kresby.js na Zakázkách 402 až 1440:
           číslo (--t5, 14 bodů) má rámeček 18 bodů, tedy přetah 14
           a dotah 4, a při účaří 11 sahal rámeček 3 body nad studnu
           a em-box brány 1 bod; procento (--t6, 12 bodů, rámeček 16,
           dotah 4) při účaří výška minus 2 sahalo rámečkem 2 body pod
           dno a em-boxem na dno, takže v rozích r 18 leželo 4,9 bodu
           za obloukem (pretek-base.txt, "zakazky procento 100%"). Účaří
           o přetah pod horní hranou a o dotah nad dolní nechá rámeček
           přesně uvnitř a em-box 2 body od hrany. */
        var hod = cislovka(tvor('text', 'hodnota'), 'nad');
        atr(hod, { x: des(segW / 2), y: 14, 'text-anchor': 'middle' });
        hod.textContent = cislo(f.hodnota);
        seg.appendChild(hod);
        var pro = cislovka(tvor('text', 'procento'), 'pod');
        atr(pro, { x: des(segW / 2), y: des(r.vyska - 4), 'text-anchor': 'middle' });
        pro.textContent = Math.round(pomery[i] * 100) + '%';
        seg.appendChild(pro);
        neseCislo(seg);
        if (i === 0 || i === n - 1) {
          krajni.push({ text: hod, prvni: i === 0, posledni: i === n - 1 });
          krajni.push({ text: pro, prvni: i === 0, posledni: i === n - 1 });
        }
      }
      kresleni.appendChild(posun);

      cileG.appendChild(cilOsy(gx, segW + mezera, r.vyska,
        (f.jmeno || '') + '\n' + cislo(f.hodnota) + (volby.jednotka ? ' ' + volby.jednotka : '') +
        ' · ' + Math.round(pomery[i] * 100) + '%' + (f.popis ? '\n' + f.popis : ''),
        { 'data-index': i }));
    });

    s.appendChild(kresleni);
    s.appendChild(cileG);
    host.appendChild(s);
    // Šířku textu ve skupině se scaleX z nuly zná getComputedTextLength
    // (jednotky viewBoxu, transformace předků ji nemění); rámeček by
    // vrátil nulu. Odsazení a jeho měření viz OKAP_ROHU výš.
    krajni.forEach(function (k) {
      var w = 0;
      try { w = k.text.getComputedTextLength(); } catch (chyba) { w = 0; }
      if (!(w > 0)) return;
      var x = parseFloat(k.text.getAttribute('x'));
      if (!isFinite(x)) return;
      if (k.prvni) x = Math.max(x, OKAP_ROHU + w / 2);
      if (k.posledni) x = Math.min(x, segW - OKAP_ROHU - w / 2);
      k.text.setAttribute('x', des(x));
    });
    // Proředit trychtýř nejde: číslo patří ke své fázi a fáze bez čísla
    // by lhala o tom, že tam nic není. Když se nevejde, nekreslí se
    // ani jedno (segW pod 24 body výš), takže je to všechno, nebo nic.
    dokonci(s, null);

    // Legenda jmen pod kresbou: na segmentu 26 bodů se jméno fáze
    // nakreslit nedá a bez jmen je trychtýř tvar bez popisu.
    if (volby.legenda !== false) {
      host.appendChild(legendaKusu(faze.map(function (f, i) {
        return { jmeno: f.jmeno, hodnota: cislo(f.hodnota), trida: 'r0', index: i };
      }), { tvar: volby.tvarLegendy || 'vodorovne' }, s));
    }
    return s;
  }

  // ============================================================
  // BUDÍK SE ZOUBKY
  // bklit packages/ui/src/charts/gauge.tsx, notch-gauge-shared.ts,
  // gauge-label-layout.tsx, docs components/gauge-chart.mdx
  //
  // PROČ. Limit DPH, runway v týdnech a teplota vztahu jsou dnes
  // q-pruh, tedy pruh, ze kterého se čte "asi tak čtvrtina". Zoubky
  // dělají z pruhu stupnici: čtyřicet dílků se dá spočítat okem a
  // hranice mezi plným a prázdným je ostrá, ne vyblednutá.
  //
  // ZOUBEK JE HRANICE OVLÁDACÍHO PRVKU, tedy 3:1 (WCAG). Dráha
  // --graf-draha na bílé sama nestačí, proto nese vlasovou linku
  // (grafy.css, .kresba.budik .drazka).
  // ============================================================
  function budik(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    if (typeof data === 'number') data = { hodnota: data };
    pripravHosta(host, 'budik');
    var hodnota = Math.max(0, Math.min(100, Number(data.hodnota) || 0));
    var tvar = data.tvar || volby.tvar || 'oblouk';
    var zoubku = Math.max(8, Math.round(data.zoubky || volby.zoubky || (tvar === 'oblouk' ? 40 : 72)));
    var aktivnich = Math.round(hodnota / 100 * zoubku);
    var stred = data.stred || null;
    var s, r;

    if (tvar === 'linearni') {
      // Teploměr je pás: naměřeno 240 v dráze 346 na Kase 402
      // (106 bodů prázdna) a 240 v 323 na 1440.
      r = rozmer(host, volby, sirkaDrahy(host) || 240, 24, true);
      s = svgZaklad('budik linearni', r.sirka, r.vyska, volby.popis);
      var drazka = tvor('rect', 'drazka');
      atr(drazka, { x: 0, y: 0, width: des(r.sirka), height: des(r.vyska), rx: des(r.vyska / 2) });
      s.appendChild(drazka);
      var slot = r.sirka / zoubku;
      var sirkaZ = Math.max(1.2, slot * 0.8);
      var zoubky = tvor('g', 'zoubky');
      for (var i = 0; i < zoubku; i++) {
        var z = tvor('rect', 'zoubek' + (i < aktivnich ? ' je' : ''));
        atr(z, {
          x: des(i * slot + (slot - sirkaZ) / 2), y: 4,
          width: des(sirkaZ), height: des(r.vyska - 8),
          rx: des(Math.min(3, sirkaZ / 2))
        });
        // Dráha naskočí po 6 ms na zoubek se stropem 120 ms, aktivní
        // zoubky po 6 ms od 120 ms: 72 zoubků dojede za 120 + 120 +
        // 180 ms náběhu = 420 ms. bklit má 15 a 20 ms, tedy 1,7 s.
        z.style.animationDelay = (kaskada(i, 6, 120) + (i < aktivnich ? 120 : 0)) + 'ms';
        zoubky.appendChild(z);
      }
      s.appendChild(zoubky);
      /* ČÍSLO NA TEPLOMĚRU, 3. září. Lineární budík do téhle chvíle
         nenesl ani jedno číslo: naměřeno na Kase 402, nula textových
         prvků v celém svg. Hodnotu měla vedle něj věta obrazovky, tedy
         jinde a jiným písmem, a to je přesně to, na co si David stěžuje.

         Číslo stojí NA KONCI PLNÉ ČÁSTI, tedy u hranice mezi plným
         a prázdným, protože tam se stupnice čte. Když je plná část
         kratší než šířka čísla, přeskočí číslo doprava od hranice, na
         prázdné zoubky; kotva se tím obrátí a číslo nikdy nevisí za
         hranou. Lem drží čitelnost na obou stranách, protože plné
         zoubky jsou akcent a prázdné dráha.

         Nula se kreslí taky, a to schválně: prázdný budík se pak pozná
         od budíku, který se nenačetl. */
      /* NA TEPLOMĚRU STOJÍ PROCENTO, NE ČÁSTKA, i když volající částku
         pošle. Je to to, co zoubky měří: čtyřicet dílků na sto procent.
         Naměřeno na Kase 402: volající posílá do středu "1,920,000"
         a nad teploměrem už stojí "1,920,000 Kč left", takže by kresba
         opsala číslo, které je o osm bodů výš, a to je přesně ta
         chaotičnost, na kterou si David stěžuje. Procento vedle toho
         nikde jinde na obrazovce číslem nestojí (je ve větě pod
         teploměrem slovy) a měří 22 bodů proti 96, takže se vejde
         i doleva od hranice. Částka zůstává v bublině a v aria. */
      var textCisla = Math.round(hodnota) + '%';
      var cifraB = cislovka(tvor('text', 'hodnota'), 'uvnitr');
      var hranice = r.sirka * hodnota / 100;
      atr(cifraB, {
        x: des(Math.max(4, hranice - 4)), y: des(r.vyska / 2 + 4), 'text-anchor': 'end'
      });
      cifraB.textContent = textCisla;
      s.appendChild(cifraB);
      s.appendChild(cilOsy(0, r.sirka, r.vyska,
        (stred && stred.popisek ? stred.popisek + '\n' : '') + textCisla, { 'data-index': 0 }));
      host.appendChild(s);
      /* PŘESKOK DOPRAVA SE ROZHODUJE ZE ZMĚŘENÉ ŠÍŘKY, ne z odhadu:
         "4%" měří 22 bodů a "1,920,000 Kč" 96, takže hranice, za kterou
         se číslo doleva nevejde, není jedno číslo, ale vlastnost textu.
         Naměřeno na Kase 402: plná část teploměru je při 4 procentech
         14,8 bodu široká, tedy pod šířkou i toho nejkratšího textu. */
      var mer = K() && K().meritko ? K().meritko(s) : 1;
      var sirkaCisla = mer > 0 ? cifraB.getBoundingClientRect().width / mer : 0;
      if (sirkaCisla > 0 && hranice - 4 - sirkaCisla < 0) {
        atr(cifraB, { x: des(Math.min(r.sirka - 4, hranice + 4)), 'text-anchor': 'start' });
      }
      neseCislo(zoubky);
      dokonci(s, null);
      return s;
    }

    // OBLOUK. Geometrie je z notch-gauge-shared.ts: úhly 135 az 405
    // stupňů (270 stupňů dohromady), z toho 75 % nesou zoubky a 25 %
    // mezery. Poloměry 0,42 a 0,28 velikosti, tedy zoubek dlouhý 0,14.
    r = rozmer(host, volby, 120, 96);
    var velikost = Math.min(r.sirka, r.vyska);
    var R1 = 0.42 * velikost, R0 = 0.28 * velikost;
    var sx = r.sirka / 2, sy = r.vyska * 0.56;
    var celkem = 270, podilZoubku = celkem * 0.75;
    var uhelZ = podilZoubku / zoubku, uhelM = (celkem * 0.25) / (zoubku - 1);
    s = svgZaklad('budik oblouk', r.sirka, r.vyska, volby.popis);
    // Jediná dráha za zoubky: v Surface je to vryp, ve skle tichá
    // stopa. Kreslí se jako mezikruží, ne jako čára, aby vlasová linka
    // seděla na obou hranách stupnice.
    var drah = tvor('path', 'drazka');
    atr(drah, { d: cestaOblouku(sx, sy, R0, R1, 135 / 360 - 0.25, 405 / 360 - 0.25) });
    s.appendChild(drah);

    var zoubkyG = tvor('g', 'zoubky');
    for (var j = 0; j < zoubku; j++) {
      var mid = 135 + j * (uhelZ + uhelM) + uhelZ / 2;
      var pul = uhelZ * 0.8 / 2;
      var a1 = (mid - pul) / 360 - 0.25, a2 = (mid + pul) / 360 - 0.25;
      var p1 = bod(sx, sy, R1, a1), p2 = bod(sx, sy, R1, a2);
      var p3 = bod(sx, sy, R0, a2), p4 = bod(sx, sy, R0, a1);
      var zb = tvor('path', 'zoubek' + (j < aktivnich ? ' je' : ''));
      atr(zb, {
        d: 'M' + des(p1.x) + ' ' + des(p1.y) + ' L' + des(p2.x) + ' ' + des(p2.y) +
          ' L' + des(p3.x) + ' ' + des(p3.y) + ' L' + des(p4.x) + ' ' + des(p4.y) + ' Z'
      });
      zb.style.animationDelay = (kaskada(j, 6, 120) + (j < aktivnich ? 120 : 0)) + 'ms';
      zoubkyG.appendChild(zb);
    }
    s.appendChild(zoubkyG);

    /* STŘED SE KRESLÍ VŽDYCKY, 3. září. Do téhle chvíle stál za
       podmínkou if (stred), takže volající, který střed neposlal,
       dostal budík bez jediného čísla a hodnotu měl jen v bublině.
       Když volající střed nepošle, kreslí se procento, tedy to, co
       zoubky říkají; nula se kreslí taky, aby se prázdný budík poznal
       od nenačteného. */
    var cifra = cislovka(tvor('text', 'stred-cifra'), 'stred');
    atr(cifra, { x: des(sx), y: des(sy + 2), 'text-anchor': 'middle' });
    cifra.textContent = (stred && stred.cislo !== undefined && stred.cislo !== null)
      ? String(stred.cislo) : Math.round(hodnota) + '%';
    s.appendChild(cifra);
    // ODOMETR SE TADY NEVOLÁ. P.odometr staví číslo z HTML span
    // válců a uvnitř svg se HTML nevykreslí: na vzorníku 2. září
    // zmizel střed budíku úplně (číslo 14 se nenakreslilo). Střed
    // budíku je proto prostý text; odometr má smysl tam, kde číslo
    // stojí v HTML vedle kresby, a tam ho volá modul.
    if (stred && stred.popisek) {
      var pod = tvor('text', 'stred-popis');
      atr(pod, { x: des(sx), y: des(sy + 15), 'text-anchor': 'middle' });
      pod.textContent = stred.popisek;
      s.appendChild(pod);
    }
    s.appendChild(cilOsy(0, r.sirka, r.vyska,
      (stred && stred.popisek ? stred.popisek + '\n' : '') +
      Math.round(hodnota) + '%', { 'data-index': 0 }));
    host.appendChild(s);
    // Střed sedí na sy, tedy na ose oblouku; usadStred z kresba.js
    // rozestup dvou řádků počítá ze skutečných velikostí písma.
    if (K() && K().usadStred) K().usadStred(s, sy);
    neseCislo(zoubkyG);
    dokonci(s, null);
    return s;
  }

  /** Legenda vede přes kresba.js (K.legenda), aby byla v celé appce
      jedna: tvar, pruhy a procenta jsou jeho volby, souhru s kresbou
      obsluhuje taky on (zvyrazni z data-index). Kresba se legendě
      podstrčí do __kresba, protože kresbaLegendy() ji jinak hledá po
      sourozencích a v hostiteli s víc kresbami by sáhla vedle. */
  function legendaKusu(polozky, volby, svg) {
    var k = K();
    var el;
    if (k && k.legenda) {
      el = k.legenda(polozky, volby);
    } else {
      el = document.createElement('div');
      el.className = 'graf-legenda';
      polozky.forEach(function (p) {
        var kus = document.createElement('span');
        kus.className = 'kus';
        kus.innerHTML = '';
        var vz = document.createElement('i');
        vz.className = 'vzorek ' + (p.trida || '');
        var jm = document.createElement('i');
        jm.className = 'jmeno';
        jm.textContent = p.jmeno || '';
        kus.appendChild(vz);
        kus.appendChild(jm);
        el.appendChild(kus);
      });
    }
    if (svg) el.__kresba = svg;
    return el;
  }

  // ============================================================
  // SLUNCE, tedy hierarchie podílů s vrtáním
  // bklit packages/ui/src/charts/sunburst-chart.tsx, sunburst.ts
  // (buildArcs, transitionGeometry), sunburst-breadcrumb.tsx,
  // sunburst-labels.tsx, docs components/sunburst-chart.mdx
  //
  // PROČ. "Kdo zaplatil" je dneska seznam klientů a "za co" je jiný
  // seznam. Slunce to spojí do jednoho kruhu: vnitřní prstenec klienti,
  // vnější jejich zakázky, a ťuknutím se dá do klienta vrtat, aniž by
  // se odešlo z obrazovky.
  //
  // ROZMĚR 120 BODŮ a poloměr 48; vnitřek 16 bodů zůstává na tlačítko
  // návratu. Popisek se kreslí jen na dílu, jehož oblouk měří aspoň
  // 24 bodů: kratší text (dvě písmena s výpustkou) není popisek.
  // ============================================================
  function slunce(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var strom = data.strom || data;
    pripravHosta(host, 'slunce');
    if (!strom || (!strom.children && !(strom.value > 0))) { prazdno(host, volby.prazdno); return null; }

    var r = rozmer(host, volby, 120, 120);
    /* OKRAJ KOLEM PRSTENCŮ 8 BODŮ, NE 12, 5. září, dráha D1. Za
       vnějším prstencem nic neleží (popisky dílů sedí na dílu, viz
       níž), takže dvanáctka byla jen vzduch; osm je krok mřížky a dá
       na 120 bodech R 52 místo 48, což potřebuje díra pro pilulku
       středu (stropDiry níž): kotouč Provozu 49 plus 16 chce poloměr
       35,5 a s R 48 by strop díry byl 32. */
    var R = Math.min(r.sirka, r.vyska) / 2 - 8;
    /* DÍRA SE POČÍTÁ ZE ZMĚŘENÉHO ČÍSLA, NE Z PEVNÉ ŠESTNÁCTKY,
       3. září.

       Naměřeno na Provozu 402: díra měla průměr 32 bodů (r0 rovno 16)
       a součet ve středu je ve --t5, tedy širší; číslo tam leželo přes
       vnitřní prstenec a nedalo se přečíst ani na jedné straně. Slunce
       tak bylo jediná kresba v appce, ze které nešlo přečíst žádné
       číslo: popisky dílů se pod 160 body šířky nekreslí vůbec (viz
       níž) a jediné, co číslo neslo, byl střed.

       Číslo měří jedině prohlížeč, takže se tlačítko postaví PRVNÍ,
       změří se a teprve pak se kreslí oblouky. Poloměr díry je půlka
       změřené šířky plus 3 body vzduchu; strop drží R mínus 20, aby
       na prstence zbylo aspoň deset bodů na úroveň, a dno zůstává
       na šestnácti, tedy tam, kde bylo. */
    var r0 = 16;
    var sx = r.sirka / 2, sy = r.vyska / 2;

    // Drobečky nad kresbou (q-chip řada) a jeviště s tlačítkem návratu
    // uprostřed: střed je ovladač, ne kresba, a v Surface má být plast
    // (--sk-2), ne tuš.
    var drobecky = document.createElement('nav');
    drobecky.className = 'q-slunce-drobecky';
    var jeviste = document.createElement('div');
    jeviste.className = 'q-slunce-jeviste';
    host.appendChild(drobecky);
    host.appendChild(jeviste);

    var cesta = [strom];

    function soucet(uzel) {
      if (typeof uzel.value === 'number' && isFinite(uzel.value) && !uzel.children) return Math.max(0, uzel.value);
      if (!Array.isArray(uzel.children)) return 0;
      return uzel.children.reduce(function (a, d) { return a + soucet(d); }, 0);
    }

    function hloubka(uzel) {
      if (!Array.isArray(uzel.children) || !uzel.children.length) return 0;
      return 1 + uzel.children.reduce(function (m, d) { return Math.max(m, hloubka(d)); }, 0);
    }

    function kresli() {
      jeviste.textContent = '';
      var koren = cesta[cesta.length - 1];
      var celkem = soucet(koren) || 1;

      /* STŘED PRVNÍ, OBLOUKY AZ ZA NÍM. Šířku čísla zná jedině
         prohlížeč nad vloženým uzlem, takže tlačítko musí ve stránce
         stát dřív, než se spočítá poloměr díry (viz r0 výš). Kreslí se
         do téhož jeviště, jen v opačném pořadí, než se kreslilo do
         3. září; svg se pod něj vloží před tlačítko, aby střed zůstal
         nad kresbou. */
      var tlacit = document.createElement('button');
      tlacit.type = 'button';
      tlacit.className = 'q-slunce-stred';
      var cifraS = document.createElement('b');
      cifraS.textContent = cislo(celkem);
      tlacit.appendChild(cifraS);
      var podS = document.createElement('span');
      podS.textContent = cesta.length > 1 ? 'Back' : (volby.stredPopis || '');
      tlacit.appendChild(podS);
      jeviste.appendChild(tlacit);
      /* MĚŘÍ SE NEZALOMENÝ TEXT. Tlačítko středu je v grafy.css široké
         44 bodů a je to sloupec, takže se popisek uvnitř ZALOMÍ a jeho
         změřená šířka pak vyjde 44, ať měří kolik chce; naměřeno na
         Provozu, kde se "per month" zalomilo na "per" a "month" a díra
         se podle toho spočítala o 11 bodů menší, než potřebovala.
         Nezalamování se píše slohem na uzly, které tenhle soubor sám
         staví, takže se pravidlům v grafy.css neplete do cesty. */
      cifraS.style.whiteSpace = 'nowrap';
      podS.style.whiteSpace = 'nowrap';
      var sirkaCifry = cifraS.getBoundingClientRect().width;
      var sirkaPod = podS.getBoundingClientRect().width;
      /* KOTOUČ S POVRCHEM SE MĚŘÍ CELÝ, HOLÝ TEXT JEN CIFROU, 5. září,
         dráha D1. V Surface je střed plastový kotouč (grafy.css
         body.plochy .q-slunce-stred: --sk-ovladac a --sk-2), tedy
         deska, a od 5. září pilulka o šířce textu plus 2 krát 8; ve
         skle nemá pozadí ani stín a vidět je z něj jen číslo. Díra se
         proto měří na to, co je vidět: na kotouč, když má povrch,
         jinak na cifru, jak to bylo. Naměřeno sondou D1 na Provozu
         402 až 1440 před opravou: kotouč 44 na 44 natvrdo, cifra
         "94,982" 49 bodů, tedy 2,5 bodu inkoustu za kotoučem na každé
         straně (pretek třída B, px2,5), díra 55. */
      var stT = null;
      try { stT = getComputedStyle(tlacit); } catch (chyba) { stT = null; }
      var kotouc = !!stT && (stT.backgroundImage !== 'none' || (!!stT.boxShadow && stT.boxShadow !== 'none'));
      var sirkaKotouce = kotouc ? tlacit.getBoundingClientRect().width : sirkaCifry;
      var urovni = Math.max(1, Math.min(2, hloubka(koren)));
      /* STROP DÍRY NECHÁVÁ NA ÚROVEŇ PRSTENCE 8 BODŮ, NE 10: s okrajem
         8 (R výš) je na 120 bodech R 52 a strop 36; kotouč Provozu
         (49 plus 16 = 65) chce poloměr 35,5, tedy se vejde se 3 body
         vzduchu a na každou ze dvou úrovní zbývá 8,25 bodu. S deseti
         na úroveň by strop byl 32 a kotouč by ležel 3,5 bodu přes
         vnitřní prstenec. */
      var stropDiry = Math.max(16, R - 8 * urovni);
      if (sirkaKotouce > 0) {
        r0 = Math.max(16, Math.min(stropDiry, sirkaKotouce / 2 + 3));
      }
      /* Kotouč, který se nevejde ani do stropu, se nejdřív zúží
         o popisek: popisek je druhý řádek pilulky a bývá širší než
         cifra ("per month" proti "94,982"); cifra se neubírá nikdy. */
      if (kotouc && sirkaKotouce / 2 + 3 > stropDiry && sirkaPod > sirkaCifry && podS.parentNode) {
        podS.remove();
        sirkaPod = 0;
        sirkaKotouce = tlacit.getBoundingClientRect().width;
        r0 = Math.max(16, Math.min(stropDiry, sirkaKotouce / 2 + 3));
      }
      /* POPISEK, KTERÝ SE DO DÍRY NEVEJDE, ODEJDE, a je to tatáž
         doktrína, kterou drží usadPopisStredu v kresba.js: ubírají se
         PRVKY, ne body. Nejdřív se díra zkusí zvětšit az na strop
         (R mínus 8 na úroveň prstenců, viz stropDiry výš),
         a teprve když se popisek nevejde ani tam, zmizí; jeho text
         zůstává v legendě pod kresbou a v drobečkách nad ní, tedy tam,
         kde se smí zalomit. Číslo se neubírá nikdy: je to jediné číslo,
         které slunce nese. */
      if (sirkaPod > 2 * r0 - 6) {
        r0 = Math.max(r0, Math.min(stropDiry, sirkaPod / 2 + 3));
        if (sirkaPod > 2 * r0 - 6) podS.remove();
      }

      var tl = (R - r0) / urovni;

      var s = svgZaklad('slunce', r.sirka, r.vyska, volby.popis);
      var dilyG = tvor('g', 'dily');
      var popiskyG = tvor('g', 'popisky');
      var poradiDilu = 0;

      function polozka(uzel, uroven, od, sirkaZlomku) {
        if (uroven >= urovni) return;
        var vnitr = r0 + uroven * tl, vnejsi = vnitr + tl;
        var deti = Array.isArray(uzel.children) ? uzel.children : [];
        var suma = deti.reduce(function (a, d) { return a + soucet(d); }, 0) || 1;
        var kurzor = od;
        deti.forEach(function (d) {
          var podil = soucet(d) / suma * sirkaZlomku;
          if (podil <= 0.0005) return;
          var doo = kurzor + podil;
          var p = tvor('path', 'dil cil u' + (uroven + 1));
          atr(p, {
            d: cestaOblouku(sx, sy, vnitr + 0.5, vnejsi - 0.5, kurzor + 0.002, doo - 0.002),
            'data-od': des(kurzor * 1000) / 1000, 'data-do': des(doo * 1000) / 1000,
            'data-r0': des(vnitr), 'data-r1': des(vnejsi),
            'data-index': poradiDilu,
            'data-bublina': (d.name || '') + '\n' + cislo(soucet(d)) +
              (volby.jednotka ? ' ' + volby.jednotka : '') + ' · ' + Math.round(soucet(d) / celkem * 100) + '%'
          });
          if (Array.isArray(d.children) && d.children.length && uroven + 1 < urovni) {
            p.setAttribute('data-vrtat', '1');
          }
          p.__uzel = d;
          // Příchod od středu: prstenec po 60 ms, díl po 20 ms, strop
          // 420 ms (bklit má 0,12 a 0,08 s, tedy přes vteřinu).
          p.style.animationDelay = kaskada(uroven * 3 + poradiDilu, 20, 300) + 'ms';
          dilyG.appendChild(p);
          poradiDilu++;

          // Popisek na těžišti oblouku s obrysem barvy plochy
          // (paint-order stroke), 12 bodů: doktrína nemá nic pod 12.
          // Popisek jen na dílu, jehož oblouk unese aspoň pět znaků
          // (34 bodů při dvanáctibodovém písmu): kratší text je dvě
          // písmena, tedy ne popisek. Vnitřní prstenec má poloměr 16
          // az 32 a jeho oblouky jsou i při dvou dílech krátké, proto
          // popisky nese jen prstenec vnější (bklit je kreslí na
          // každém a na 120 bodech se pak překrývají, změřeno na
          // vzorníku: pět popisků slunce leželo přes sebe).
          // POD 160 BODY ŠÍŘKY SE POPISKY NEKRESLÍ VŮBEC. Na 120 bodech
          // má vnější prstenec obvod 251 a tři jména po 30 az 40 bodech
          // se na něm překrývají navzájem i s dílem vedle (změřeno na
          // vzorníku 2. září: Audit, Site a App ležely přes sebe).
          // Jména nese legenda pod kresbou a drobečky nad ní, tedy
          // místa, kde se text může zalomit.
          var delka = podil * 2 * Math.PI * ((vnitr + vnejsi) / 2);
          if (r.sirka >= 160 && delka >= 34 && d.name && uroven === urovni - 1) {
            var stredBod = bod(sx, sy, (vnitr + vnejsi) / 2, (kurzor + doo) / 2);
            var t = tvor('text', 'popisek-dilu');
            atr(t, { x: des(stredBod.x), y: des(stredBod.y + 4), 'text-anchor': 'middle' });
            t.textContent = String(d.name).slice(0, Math.max(2, Math.floor(delka / 7)));
            popiskyG.appendChild(t);
          }
          polozka(d, uroven + 1, kurzor, podil);
          kurzor = doo;
        });
      }

      polozka(koren, 0, 0, 1);
      s.appendChild(dilyG);
      s.appendChild(popiskyG);
      jeviste.insertBefore(s, tlacit);
      if (K() && K().dnoPisma) K().dnoPisma(s);
      if (K() && K().vtesnej) K().vtesnej(s);
      // Součet ve středu nese slunce vždycky, popisky dílů jenom nad
      // 160 body šířky (viz níž), takže "prorideno" je stav, kdy zbyl
      // jenom střed.
      if (K() && K().stavCisel) K().stavCisel(s, popiskyG.childNodes.length ? 'vsechna' : 'prorideno');
      /* SOUČET DO aria-label RUČNĚ. Střed slunce je HTML tlačítko mimo
         svg, takže ozvi() ho nenajde: hledá text.graf-cislo uvnitř
         kresby. Pro odečítač je to přitom jediné číslo, které slunce
         nese, a role="img" na svg mu ostatní zavře. */
      if (cifraS.textContent) {
        var popisS = s.getAttribute('aria-label') || '';
        if (popisS.indexOf(cifraS.textContent) < 0) {
          s.setAttribute('aria-label', popisS ? popisS + ': ' + cifraS.textContent : cifraS.textContent);
        }
      }

      // Střed je tlačítko: v kořeni ukazuje součet, po zavrtání vede
      // zpátky. Zásahová plocha 44 bodů drží ::before (grafy.css, H2).
      // Postavené je výš, protože se z něj počítá díra; tady dostane
      // jenom obsluhu.
      tlacit.addEventListener('click', function () {
        if (cesta.length < 2) return;
        cesta.pop();
        prekresli();
      });

      // Vrtání ťuknutím. Bublinu obsluhuje kresba.js, klepnutí je
      // druhá věc: ta se pozná podle toho, že prst nikam nejel
      // (P.posledniStisk drží poslední stisk, tady stačí click).
      s.addEventListener('click', function (e) {
        var dil = e.target && e.target.closest ? e.target.closest('.dil[data-vrtat]') : null;
        if (!dil || !dil.__uzel) return;
        cesta.push(dil.__uzel);
        prekresli();
      });

      // Legenda první úrovně: jména, hodnoty a podíly. Bez ní by kruh
      // na 120 bodech neřekl, co který díl je (viz popisky výš).
      var stara = host.querySelector('.graf-legenda');
      if (stara) stara.remove();
      var deti = Array.isArray(koren.children) ? koren.children : [];
      if (volby.legenda !== false && deti.length) {
        host.appendChild(legendaKusu(deti.map(function (d, i) {
          return {
            jmeno: d.name, hodnota: cislo(soucet(d)), trida: 'r' + (i % 4),
            index: i, podil: soucet(d) / celkem
          };
        }), { tvar: 'svisle', procenta: true }, s));
      }

      drobecky.textContent = '';
      cesta.forEach(function (u, i) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'q-chip mala';
        chip.textContent = u.name || (volby.koren || 'All');
        chip.addEventListener('click', function () {
          cesta = cesta.slice(0, i + 1);
          prekresli();
        });
        drobecky.appendChild(chip);
      });
      drobecky.hidden = cesta.length < 2;
      return s;
    }

    function prekresli() {
      // Odchod dovnitř a příchod ven, obojí jen transform a opacity
      // (vkus P2). Dohromady 195 + 250 = 445 ms, tedy dva kroky pod
      // stropem sledu; bklit interpoluje geometrii oblouků 375 ms,
      // což by tady znamenalo tween cesty d, kterou prohlížeč
      // neanimuje bez kroku po kroku v JS.
      var stary = jeviste.querySelector('svg');
      if (!stary) { kresli(); return; }
      stary.classList.add('odchazi');
      setTimeout(function () { kresli(); }, 195);
    }

    kresli();
    return jeviste.querySelector('svg');
  }

  // ============================================================
  // PAVUČINA, tedy profil na pěti osách
  // bklit packages/ui/src/charts/radar-chart.tsx, radar-grid.tsx,
  // radar-axis.tsx, radar-labels.tsx, radar-area.tsx
  //
  // PROČ. Klient je dnes čtyři čísla v .stats a pruh vztahu. Čtyři
  // čísla vedle sebe se čtou jedno po druhém; pavučina je jeden tvar,
  // ze kterého je vidět, že klient dobře platí, ale dlouho nic nedal.
  //
  // POLOMĚR 38, NE 44 (bklit). Popisky stojí na R + 10 a nejdelší
  // z nich ("Warmth", 6 znaků po 12 bodech) měří 41 bodů, tedy 20,5 na
  // každou stranu od kotvy. Při R 44 by pravá osa sahala na
  // 60 + 54 + 20,5 = 134,5 bodu, tedy 14,5 bodu za kresbu širokou 120,
  // a text by se ořízl bez výpustky (vkus T8). Při R 38 je to 126,5,
  // tedy 6,5 bodu, které pokryje overflow visible v grafy.css.
  //
  // HODNOTY 0 az 100 POČÍTÁ MODUL (D.profilKlienta v data.js), ne
  // kresba: normalizace je pravda o datech a patří k datům.
  // ============================================================
  function pavucina(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var osy = Array.isArray(data.osy) ? data.osy : [];
    var rady = Array.isArray(data.rady) ? data.rady : [];
    pripravHosta(host, 'pavucina');
    if (osy.length < 3 || !rady.length) { prazdno(host, volby.prazdno); return null; }

    var r = rozmer(host, volby, 120, 120);
    var sx = r.sirka / 2, sy = r.vyska / 2;
    var R = Math.min(sx, sy) - 22;
    var n = osy.length;
    var s = svgZaklad('pavucina', r.sirka, r.vyska, volby.popis);

    // 1. MŘÍŽKA pěti úrovní. Polygon, ne kružnice: kružnice by
    //    naznačila, že mezi osami se něco měřilo.
    var mrizkaG = tvor('g', 'mrizka-pav');
    for (var u = 1; u <= 5; u++) {
      var body = [];
      for (var i = 0; i < n; i++) body.push(bod(sx, sy, R * u / 5, i / n));
      var pol = tvor('path', 'uroven');
      atr(pol, { d: cestaLomena(body) + ' Z' });
      pol.style.animationDelay = kaskada(u - 1, 30, 120) + 'ms';
      mrizkaG.appendChild(pol);
    }
    for (var j = 0; j < n; j++) {
      var kon = bod(sx, sy, R, j / n);
      var os = tvor('line', 'osa');
      atr(os, { x1: des(sx), y1: des(sy), x2: des(kon.x), y2: des(kon.y) });
      mrizkaG.appendChild(os);
    }
    s.appendChild(mrizkaG);

    // 2. POPISKY po obvodu. Kotva podle strany: text vlevo od kresby
    //    končí u osy, vpravo od ní začíná, nahoře a dole je na středu.
    var popiskyG = tvor('g', 'popisky-pav');
    osy.forEach(function (jmeno, i) {
      var p = bod(sx, sy, R + 10, i / n);
      var vodorovne = (p.x - sx) / (R + 10);
      var t = tvor('text', 'popisek');
      atr(t, {
        x: des(p.x), y: des(p.y + 4),
        'text-anchor': Math.abs(vodorovne) < 0.3 ? 'middle' : (vodorovne > 0 ? 'start' : 'end')
      });
      t.textContent = jmeno;
      popiskyG.appendChild(t);
    });
    s.appendChild(popiskyG);

    // 3. ŘADY. Polygon s výplní 0,2 a tahem 1,5, k tomu body jako cíle
    //    bubliny (najdiNejblizsi hledá data-cx a data-cy).
    var radyG = tvor('g', 'rady');
    var cileG = tvor('g', 'cile');
    /* JEDNO ČÍSLO, U NEJVYŠŠÍHO VRCHOLU, 3. září. Pavučina do téhle
       chvíle nesla jenom jména os; z tvaru se dalo přečíst "hodně"
       a "málo", ale ne kolik (naměřeno na Klientovi 402: pět popisků,
       nula čísel).

       Proč jenom jedno. Kresba měří 120 bodů a poloměr 38, takže dva
       sousední vrcholy plné pětiúhlé pavučiny stojí 44 bodů od sebe;
       "100" měří 24 a jméno osy dalších 30 az 41 na tomtéž kruhu.
       Změřeno ve zkušebně: pět čísel po obvodu se do sebe zapletlo tak,
       že proředění nechalo dvě, a ta dvě pak seděla na jménech os.
       Číslo dostane vrchol s nejvyšší hodnotou, tedy ten, který profil
       určuje; ostatní čtyři nese bublina a legenda.

       Posouvá se SMĚREM DO STŘEDU, ne ven: venku už stojí jméno osy.
       Lem drží čitelnost nad výplní polygonu, která má krytí 0,2. */
    var vrchol = null;
    rady.forEach(function (rada, k) {
      var hodnoty = Array.isArray(rada.hodnoty) ? rada.hodnoty : [];
      var body2 = [];
      for (var i = 0; i < n; i++) {
        var v = Math.max(0, Math.min(100, Number(hodnoty[i]) || 0));
        body2.push(bod(sx, sy, R * v / 100, i / n));
      }
      var pol2 = tvor('path', 'polygon r' + k + (rada.tuz ? ' ' + rada.tuz : ''));
      atr(pol2, { d: cestaLomena(body2) + ' Z', 'data-index': k });
      pol2.style.animationDelay = (200 + k * 55) + 'ms';
      radyG.appendChild(pol2);
      body2.forEach(function (b, i) {
        var c = tvor('circle', 'bod r' + k);
        atr(c, { cx: des(b.x), cy: des(b.y), r: 3 });
        radyG.appendChild(c);
        if (k === 0 && (vrchol === null || (Number(hodnoty[i]) || 0) > vrchol.v)) {
          vrchol = { b: b, v: Number(hodnoty[i]) || 0 };
        }
        // Cíl je skupina s poloměrem dotyku: prst má šířku a
        // třibodový bod je zkouška přesnosti, ne ovladač.
        var cil = tvor('g', 'cil');
        var hit = tvor('circle', 'cil-pole');
        atr(hit, { cx: des(b.x), cy: des(b.y), r: 10 });
        cil.appendChild(hit);
        atr(cil, {
          'data-cx': des(b.x), 'data-cy': des(b.y),
          'data-index': k * n + i,
          'data-bublina': (osy[i] || '') + '\n' +
            (rada.jmeno ? rada.jmeno + ' ' : '') + Math.round(hodnoty[i] || 0) + '/100'
        });
        cileG.appendChild(cil);
      });
    });
    if (vrchol) {
      var smerX = vrchol.b.x - sx, smerY = vrchol.b.y - sy;
      var delkaS = Math.sqrt(smerX * smerX + smerY * smerY) || 1;
      var tv = cislovka(tvor('text', 'hodnota'), 'uvnitr');
      atr(tv, {
        x: des(vrchol.b.x - smerX / delkaS * 10),
        y: des(vrchol.b.y - smerY / delkaS * 10 + 4),
        'text-anchor': 'middle'
      });
      tv.textContent = String(Math.round(vrchol.v));
      radyG.appendChild(tv);
    }
    s.appendChild(radyG);
    s.appendChild(cileG);
    host.appendChild(s);
    dokonci(s, null);

    if (rady.length > 1 && volby.legenda !== false) {
      host.appendChild(legendaKusu(rady.map(function (rada, k) {
        return { jmeno: rada.jmeno, trida: 'r' + k, index: k };
      }), { tvar: 'vodorovne' }, s));
    }
    return s;
  }

  // ============================================================
  // PRSTENCE, tedy jeden oblouk na člověka
  // bklit packages/ui/src/charts/ring.tsx, ring-chart.tsx,
  // ring-center.tsx, docs components/ring-chart.mdx
  //
  // PROČ. Zátěž lidí na rozdělovníku je dnes q-pruh s číslem 67 %.
  // Čtyři pruhy pod sebou se čtou jako čtyři odpovědi; čtyři soustředné
  // oblouky jsou jedna odpověď, protože se poměry vidí naráz.
  //
  // POLOMĚRY SE POČÍTAJÍ, ne píšou. Prstence vždycky vyplní pásmo od
  // 16 do 40 bodů (kresba 96, střed 48): jeden prstenec sedí na 40,
  // čtyři na 40 / 32 / 24 / 16. Tah se tomu podřídí (min(8, krok minus
  // 4)), takže mezi prstenci zůstanou vždycky aspoň 4 body a díra pro
  // číslo uprostřed má nejmíň 28 bodů v průměru.
  // ============================================================
  function prstence(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var rady = Array.isArray(data.rady) ? data.rady : (Array.isArray(data) ? data : []);
    pripravHosta(host, 'prstence');
    rady = rady.filter(function (d) { return d && isFinite(d.hodnota); });
    if (!rady.length) { prazdno(host, volby.prazdno); return null; }

    // Nejvýš čtyři: pátý prstenec by měl poloměr pod 16 bodů a jeho
    // oblouk by se od díry nedal rozeznat. Zbytek se slévá do Others,
    // stejně jako to dělá bok Klientů.
    if (rady.length > 4) {
      var zbytek = rady.slice(3);
      rady = rady.slice(0, 3).concat([{
        jmeno: volby.zbytek || 'Others',
        hodnota: zbytek.reduce(function (a, d) { return a + (d.hodnota || 0); }, 0),
        max: zbytek.reduce(function (a, d) { return a + (d.max || d.hodnota || 0); }, 0)
      }]);
    }

    /* Průměr z dráhy se stropem 168, stejně jako prstenec v kresba.js
       (tamtéž je i důvod a čísla): kritik naměřil prstence 120 bodů
       v dráze 733 na Boardu, tedy 613 bodů prázdna, 84 procent dráhy.
       Se stropem vyjde 168 na 402 i na 1440 stejně, vnitřní díra
       roste z 48 na 96 bodů a popisek "average" (59) se do ní vejde. */
    var lano = Math.min(sirkaDrahy(host) || 96, 168);
    var r = rozmer(host, volby, lano, lano);
    var sx = r.sirka / 2, sy = r.vyska / 2;
    var vnejsi = Math.min(sx, sy) - 8, vnitrni = Math.min(sx, sy) - 32;
    var n = rady.length;
    var krok = n > 1 ? (vnejsi - vnitrni) / (n - 1) : 0;
    var tah = n > 1 ? Math.max(3, Math.min(8, krok - 4)) : 8;
    var format = (typeof volby.format === 'function') ? volby.format : cislo;
    var soucet = rady.reduce(function (a, d) { return a + (d.hodnota > 0 ? d.hodnota : 0); }, 0);

    var s = svgZaklad('prstence', r.sirka, r.vyska, volby.popis);
    var kolo = tvor('g', 'kolo');

    rady.forEach(function (d, i) {
      var rr = vnejsi - i * krok;
      var max = (d.max > 0) ? d.max : (rady.reduce(function (a, x) { return Math.max(a, x.hodnota || 0); }, 0) || 1);
      var podil = Math.max(0, Math.min(1, (d.hodnota || 0) / max));
      var obvod = 2 * Math.PI * rr;

      var drazka = tvor('circle', 'drazka');
      atr(drazka, { cx: des(sx), cy: des(sy), r: des(rr), 'stroke-width': des(tah) });
      kolo.appendChild(drazka);

      var ob = tvor('circle', 'oblouk cil' + (d.tuz ? ' ' + d.tuz : ' r' + (i % 4)));
      atr(ob, {
        cx: des(sx), cy: des(sy), r: des(rr), 'stroke-width': des(tah),
        'stroke-dasharray': '0 ' + des(obvod),
        transform: 'rotate(-90 ' + des(sx) + ' ' + des(sy) + ')',
        'data-index': i,
        // Celý mezikruhový pás je cíl: hledá se podle poloměru
        // (kresba.js najdiVPrstencich), ne podle úhlu, protože prst na
        // dvouprocentní oblouk netrefí a nemá proč.
        'data-od': 0, 'data-do': 1,
        'data-r0': des(rr - tah / 2 - 2), 'data-r1': des(rr + tah / 2 + 2),
        'data-bublina': (d.jmeno || '') + '\n' + format(d.hodnota) +
          (volby.jednotka ? ' ' + volby.jednotka : '') + ' · ' + Math.round(podil * 100) + '%'
      });
      // Dotočení: cíl se zapíše až v příštím snímku, jinak nemá
      // prohlížeč mezi čím a čím přejíždět a oblouk naskočí hotový.
      // Kaskáda 60 ms na prstenec plus 360 ms dotočení dá u čtyř
      // prstenců 180 + 360 = 540 ms; strop sledu sráží kaskádu na
      // 20 ms, tedy 60 + 360 = 420 ms.
      ob.style.transitionDelay = kaskada(i, 20, 60) + 'ms';
      kolo.appendChild(ob);
      requestAnimationFrame(function () {
        ob.setAttribute('stroke-dasharray', des(obvod * podil) + ' ' + des(obvod));
      });
    });
    s.appendChild(kolo);

    var cifra = cislovka(tvor('text', 'stred-cifra'), 'stred');
    atr(cifra, { x: des(sx), y: des(sy + 1), 'text-anchor': 'middle' });
    var stredniText = (data.stred !== undefined && data.stred !== null)
      ? String(data.stred) : format(soucet);
    cifra.textContent = stredniText;
    s.appendChild(cifra);
    if (data.stredPopis) {
      var pod = tvor('text', 'stred-popis');
      atr(pod, { x: des(sx), y: des(sy + 13), 'text-anchor': 'middle' });
      pod.textContent = data.stredPopis;
      s.appendChild(pod);
    }
    // Popisek se musí vejít do díry, jinak leží na tahu; měří a
    // zkracuje kresba.js (usadPopisStredu, důvod a čísla tam).
    var kk = K();
    if (kk && kk.usadPopisStredu) {
      // Až po vložení do dokumentu: getComputedTextLength nad
      // odpojeným svg vrací nulu a popisek by se nikdy nezkrátil.
      setTimeout(function () { kk.usadPopisStredu(s, 2 * vnitrni - tah); }, 0);
    }

    // Střed čte najetý prstenec (bklit ring-center.tsx). Háček volá
    // kresba.js z ukazBublinu i ze zvyrazni, takže myš, dotyk
    // i legenda jdou jednou cestou.
    s.__mirim = function (cil) {
      var i = cil ? parseInt(cil.getAttribute('data-index'), 10) : -1;
      var p = P();
      var novy = (i >= 0 && rady[i]) ? format(rady[i].hodnota) : stredniText;
      if (cifra.textContent === novy) return;
      if (p && p.odometr) { try { p.odometr(cifra, novy); return; } catch (chyba) { /* bez odometru */ } }
      cifra.textContent = novy;
    };
    s.addEventListener('pointerleave', function () { if (s.__mirim) s.__mirim(null); });

    host.appendChild(s);
    /* ČÍSLO KAŽDÉHO PRSTENCE ZŮSTÁVÁ V LEGENDĚ, a je to změřené
       rozhodnutí, ne opomenutí. Prstence jsou soustředné, takže by
       číslo muselo ležet na konci oblouku, a ten konec je u každého
       prstence jinde na kružnici; naměřeno na Boardu 402: kresba měří
       120 bodů, vnější prstenec má poloměr 52 a mezi ním a hranou
       kresby zbývá 8 bodů, tedy o osm míň, než měří výška
       dvanáctibodového písma. Vejde se jediné číslo, a to do díry;
       nese ho střed a při najetí ukazuje hodnotu toho prstence, na
       kterém prst leží (__mirim výš). Legenda pod kresbou je proto
       nejbližší místo, kde čísla mohou stát vedle sebe, a nese je
       i s podíly a pruhy. */
    if (K() && K().usadStred) K().usadStred(s, sy);
    dokonci(s, null);
    if (volby.legenda !== false) {
      host.appendChild(legendaKusu(rady.map(function (d, i) {
        return {
          jmeno: d.jmeno, hodnota: format(d.hodnota), trida: d.tuz || ('r' + (i % 4)),
          index: i, podil: (d.max > 0 ? d.hodnota / d.max : 0)
        };
      }), { tvar: volby.tvarLegendy || 'svisle', pruhy: true, procenta: true }, s));
    }
    return s;
  }

  // ============================================================
  // TOK, tedy kudy peníze tečou
  // bklit packages/ui/src/charts/sankey/sankey-chart.tsx,
  // sankey-node.tsx, sankey-link.tsx, docs components/sankey-chart.mdx
  //
  // PROČ. Rok na Cash umí říct, kolik přišlo a kolik chybí, ale ne
  // kudy to šlo. Tok to řekne jedním obrázkem: klient, zakázka, stav.
  //
  // TŘI SLOUPCE A NEJVÝŠ ČTYŘI UZLY. Šířka 240 bodů unese tři sloupce
  // po šestnácti bodech a dvě pole stuh; pátý uzel ve sloupci by měl
  // při 160 bodech výšky a mezerách 12 sotva 20 bodů a jeho jméno by
  // se do řádku popisků nevešlo. Zbytek se slévá do Others, což je
  // poctivější než pátý uzel, který se nedá přečíst.
  // ============================================================
  function tok(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var uzly = Array.isArray(data.uzly) ? data.uzly.slice() : [];
    var stuhy = Array.isArray(data.stuhy) ? data.stuhy.slice() : [];
    pripravHosta(host, 'tok');
    if (!uzly.length || !stuhy.length) { prazdno(host, volby.prazdno); return null; }

    // Tok je pás tří sloupců: naměřeno 240 v dráze 733 na Kase roku
    // 1440, tedy 493 bodů prázdna.
    var r = rozmer(host, volby, sirkaDrahy(host) || 240, 160, true);
    var sirkaUzlu = 16, mezeraUzlu = 12;
    var s = svgZaklad('tok', r.sirka, r.vyska, volby.popis);

    // Hodnota uzlu je součet stuh, které do něj vedou nebo z něj vedou:
    // vlastní číslo se neptá, aby se sloupce nerozešly (uzel, který
    // tvrdí 100, ale přitéká do něj 80, kreslí lež o dvaceti).
    var podleId = {};
    uzly.forEach(function (u) {
      podleId[u.id] = { id: u.id, jmeno: u.jmeno || u.id, sloupec: Math.max(0, Math.min(2, u.sloupec | 0)), stav: u.stav || '', ven: 0, dovnitr: 0 };
    });
    stuhy.forEach(function (st) {
      var h = Math.max(0, Number(st.hodnota) || 0);
      if (podleId[st.od]) podleId[st.od].ven += h;
      if (podleId[st.kam]) podleId[st.kam].dovnitr += h;
    });
    var sloupce = [[], [], []];
    uzly.forEach(function (u) {
      var z = podleId[u.id];
      z.hodnota = Math.max(z.ven, z.dovnitr);
      if (z.hodnota > 0) sloupce[z.sloupec].push(z);
    });
    if (!sloupce[0].length) { prazdno(host, volby.prazdno); return null; }

    sloupce.forEach(function (sl, ci) {
      sl.sort(function (a, b) { return b.hodnota - a.hodnota; });
      if (sl.length > 4) {
        var zbytek = sl.splice(3);
        sl.push({
          id: '__ostatni-' + ci, jmeno: volby.zbytek || 'Others', sloupec: ci, stav: '',
          hodnota: zbytek.reduce(function (a, d) { return a + d.hodnota; }, 0)
        });
        // Stuhy zbylých uzlů se přesměrují na Others, jinak by z pole
        // vypadly a součty sloupců by se rozešly.
        zbytek.forEach(function (z) {
          stuhy.forEach(function (st) {
            if (st.od === z.id) st.od = sl[sl.length - 1].id;
            if (st.kam === z.id) st.kam = sl[sl.length - 1].id;
          });
          podleId[z.id] = sl[sl.length - 1];
        });
        sloupce[ci] = sl;
      }
    });

    // Svislé rozvržení: každý sloupec vyplní výšku podle svého součtu,
    // mezera 12 bodů mezi uzly.
    var x = [0, (r.sirka - sirkaUzlu) / 2, r.sirka - sirkaUzlu];
    sloupce.forEach(function (sl, ci) {
      var suma = sl.reduce(function (a, d) { return a + d.hodnota; }, 0) || 1;
      var volne = r.vyska - mezeraUzlu * Math.max(0, sl.length - 1);
      var y = 0;
      sl.forEach(function (z) {
        z.x = x[ci];
        z.y = y;
        z.v = Math.max(3, z.hodnota / suma * volne);
        z.kurzorVen = y;
        z.kurzorDovnitr = y;
        y += z.v + mezeraUzlu;
      });
    });

    // Stuhy pod uzly: uzel je konec, stuha cesta, a cesta pod koncem
    // se čte líp než přes něj.
    var stuhyG = tvor('g', 'stuhy');
    var defs = tvor('defs');
    stuhy.forEach(function (st, i) {
      var a = podleId[st.od], b = podleId[st.kam];
      var h = Math.max(0, Number(st.hodnota) || 0);
      if (!a || !b || !h || a.x === undefined || b.x === undefined) return;
      var suma = a.hodnota || 1, sumb = b.hodnota || 1;
      var tloustka = Math.max(1, h / suma * a.v);
      var tloustkaB = Math.max(1, h / sumb * b.v);
      var y0 = a.kurzorVen + tloustka / 2;
      var y1 = b.kurzorDovnitr + tloustkaB / 2;
      a.kurzorVen += tloustka;
      b.kurzorDovnitr += tloustkaB;
      var x0 = a.x + sirkaUzlu, x1 = b.x;
      var id = noveId('stuha');
      var lg = tvor('linearGradient', 'stuha-prechod');
      atr(lg, { id: id, gradientUnits: 'userSpaceOnUse', x1: des(x0), y1: 0, x2: des(x1), y2: 0 });
      // JMÉNA ZARÁŽEK JSOU VLASTNÍ (stuha-zac, stuha-kon), ne sdílená
      // zac a kon: grafy.css má pro plochu pod čárou pravidlo
      // .kresba .kon { stop-opacity: 0 }, které by konec stuhy udělalo
      // průhledným. Změřeno na vzorníku 2. září: pět stuh z pěti
      // dojíždělo do nuly a v pravé polovině kresby po nich nezbylo nic.
      var s1 = tvor('stop', 'stuha-zac'); atr(s1, { offset: '0%' });
      var s2 = tvor('stop', 'stuha-kon'); atr(s2, { offset: '100%' });
      lg.appendChild(s1); lg.appendChild(s2);
      defs.appendChild(lg);
      // Stav (Paid, Overdue) nese UZEL, ne stuha: grafy.css má obecné
      // pravidlo .kresba .uspech { stroke: var(--uspech) }, které by
      // přebilo stroke: url(#prechod) na stuze a všechny stuhy do
      // zaplacených by zezelenaly (změřeno na vzorníku 2. září: tři
      // z pěti stuh byly zelené místo tuše).
      var p = tvor('path', 'stuha cil');
      atr(p, {
        d: 'M' + des(x0) + ' ' + des(y0) +
          ' C' + des((x0 + x1) / 2) + ' ' + des(y0) + ' ' + des((x0 + x1) / 2) + ' ' + des(y1) + ' ' + des(x1) + ' ' + des(y1),
        'stroke-width': des((tloustka + tloustkaB) / 2),
        stroke: 'url(#' + id + ')', fill: 'none', pathLength: '1',
        'data-index': 'stuha-' + i,
        'data-bublina': a.jmeno + ' to ' + b.jmeno + '\n' + cislo(h) + (volby.jednotka ? ' ' + volby.jednotka : '')
      });
      p.style.animationDelay = kaskada(i, 12, 120) + 'ms';
      stuhyG.appendChild(p);
    });
    s.appendChild(defs);
    s.appendChild(stuhyG);

    var uzlyG = tvor('g', 'uzly');
    var popisky = document.createElement('div');
    popisky.className = 'q-tok-popisky';
    sloupce.forEach(function (sl, ci) {
      var sloupecEl = document.createElement('div');
      sloupecEl.className = 'q-tok-sloupec';
      sl.forEach(function (z, i) {
        var rect = tvor('rect', 'uzel cil' + (z.stav ? ' ' + z.stav : ''));
        atr(rect, {
          x: des(z.x), y: des(z.y), width: sirkaUzlu, height: des(z.v), rx: 2,
          'data-index': ci + '-' + i,
          'data-bublina': z.jmeno + '\n' + cislo(z.hodnota) + (volby.jednotka ? ' ' + volby.jednotka : '')
        });
        rect.style.animationDelay = kaskada(ci * 4 + i, 20, 200) + 'ms';
        uzlyG.appendChild(rect);
        /* HODNOTA UZLU K JEHO JMÉNU, 3. září. Tok do téhle chvíle
           nenesl jediné číslo: kolik kterou stuhou teče, měla jenom
           bublina. Do svg se číslo nevejde (uzel je 16 bodů široký
           obdélník a kresba měří 240), ale popisky leží v HTML vrstvě
           pod kresbou, kde se řádek zalomí a místo je. Číslo stojí
           hned za jménem svého uzlu, tedy u svého datového bodu, ne
           v legendě o kus dál. */
        var radek = document.createElement('span');
        radek.className = 'q-tok-popisek';
        var jm = document.createElement('i');
        jm.className = 'jmeno';
        jm.textContent = z.jmeno;
        var hod = document.createElement('b');
        hod.className = 'graf-cislo';
        hod.setAttribute('data-usazeni', 'konec');
        hod.textContent = cislo(z.hodnota);
        radek.appendChild(jm);
        // Mezera jako TEXTOVÝ UZEL, ne jako odsazení: dokud dráha, která
        // vlastní grafy.css, nedá .q-tok-popisek pravidlo na rozestup
        // jména a čísla, slily by se dva sousední inline uzly do
        // jednoho slova (naměřeno ve zkušebně: "A60" místo "A 60").
        // S pravidlem v CSS mezera nikomu nevadí, bez něj drží význam.
        radek.appendChild(document.createTextNode(' '));
        radek.appendChild(hod);
        sloupecEl.appendChild(radek);
      });
      popisky.appendChild(sloupecEl);
    });
    s.appendChild(uzlyG);
    host.appendChild(s);
    // Čísla toku leží v HTML vrstvě popisků níž, ne v svg; stav se
    // hlásí stejně, aby ho dráha grafy.css našla i tady.
    dokonci(s, null);
    // Popisky LEŽÍ MIMO SVG: uvnitř 240 bodů na ně místo není (bklit
    // je kreslí do svg širokého 720) a v pásu by je shoda.js počítala
    // jako sloupce grafu.
    host.appendChild(popisky);
    return s;
  }

  // ============================================================
  // ROZPTYL, tedy nálezy podle částky a lhůty
  // bklit packages/ui/src/charts/scatter.tsx, series-point-marker.tsx,
  // use-scatter-chart-interaction.ts, docs components/scatter-chart.mdx
  //
  // PROČ. Nálezy Lovce jsou dnes seznam a kruhový přístroj bez os:
  // z obojího se pozná, že něco je, ne co je naléhavé. Rozptyl dá
  // oběma číslům osu, takže "drahé a hoří" leží v jednom rohu.
  //
  // CÍL SE HLEDÁ NEJBLIŽŠÍM BODEM V POLOMĚRU 24 (kresba.js
  // najdiNejblizsi), ne po ose x: dva nálezy se stejnou lhůtou a jinou
  // částkou leží nad sebou a osový cíl by z nich vybíral naslepo.
  // ============================================================
  function rozptyl(host, data, volby) {
    if (!host) return null;
    data = data || {}; volby = volby || {};
    var body = Array.isArray(data.body) ? data.body : (Array.isArray(data) ? data : []);
    pripravHosta(host, 'rozptyl');
    body = body.filter(function (b) {
      return b && typeof b.x === 'number' && isFinite(b.x) &&
        typeof b.y === 'number' && isFinite(b.y);
    });
    if (!body.length) { prazdno(host, volby.prazdno); return null; }

    var g = G();
    // Rozptyl je pás se dvěma osami: naměřeno 240 v dráze 370 na
    // Klientech 402 (130 bodů prázdna).
    var r = rozmer(host, volby, sirkaDrahy(host) || 240, 96, true);
    var okrajY = (volby.osaY === false) ? 8 : 28;
    var vyskaDat = Math.max(8, r.vyska - r.zaklad);
    /* OKAP NAHOŘE 13 BODŮ jako u čáry (kresba.js, cara): popisek osy
       stojí účařím 1 bod nad linkou a přetah dvanáctibodového písma je
       12, takže strop stupnice leží na 13 a dno na vyskaDat. Horní
       popisek "100k" tím zůstává nad svou linkou jako ostatní, a bod
       s nejvyšší hodnotou i jeho dotykové pole (poloměr 12) leží
       celé uvnitř svg (střed na 13). Data na Klientech mají 63 bodů
       místo 76, svg zůstává 96. */
    var okapNahore = 13;
    function yPodilu(podil) {
      return okapNahore + (vyskaDat - okapNahore) * (1 - podil / 100);
    }
    var minX = Math.min.apply(null, body.map(function (b) { return b.x; }));
    var maxX = Math.max.apply(null, body.map(function (b) { return b.x; }));
    if (maxX - minX < 1e-9) { minX -= 0.5; maxX += 0.5; }
    var minY = Math.min.apply(null, body.map(function (b) { return b.y; }));
    var maxY = Math.max.apply(null, body.map(function (b) { return b.y; }));
    var stropY = (volby.strop > 0) ? volby.strop
      : (g ? g.stupnice(body.map(function (b) { return b.y; }), maxY).strop : maxY);
    if (!(stropY > 0)) stropY = 1;
    var dnoY = minY < 0 ? (g ? g.stupnice([minY], 0, { bilance: true }).dno : minY) : 0;
    /* OKAP OSY PODLE NEJŠIRŠÍHO POPISKU, 5. září, dráha D1: "100k" má
       28 bodů, na 24 se nevešlo a vtěsnání ho dorazilo do levého
       horního rohu studny (roh 7,5 bodu za obloukem r 18, sonda
       scratchpad/wf/D1/sonda-kresby.js, Klienti 402 až 1440). Měří
       kresba.js (sirkaPopiskuOsy), okap je šířka plus 8 od hrany
       plus 4 k dílku, nejméně 28. */
    if (volby.osaY !== false && g && K() && K().sirkaPopiskuOsy) {
      var nejsirsiOsa = K().sirkaPopiskuOsy(host, 'kresba rozptyl',
        g.osa(stropY, 0, dnoY).map(function (d) { return g.cisloKratce(d.hodnota); }));
      okrajY = Math.max(okrajY, Math.ceil(nejsirsiOsa) + 12);
    }
    /* PRAVÝ KRAJ USTOUPÍ O POLOMĚR DOTYKOVÉHO POLE, 2. září, opravář
       dráhy kresby. Bod s nejvyšším x ležel na x = šířka minus 10,
       takže jeho dotykové pole o poloměru 12 (cil-pole níž) přečnívalo
       dva body za kresbu a karta kolem ho tam uřízla: brána
       kompozice.js hlásila na Klientech 402 cíl 22 na 24 bodů proti
       laťce 24. Dvanáct bodů rezervy je přesně ten poloměr, kresba
       tím o hodnotě nelže (stupnice x se jen zkrátí, body zůstávají
       ve stejném pořadí i poměru) a na dráze 370 to je 3,2 procenta
       šířky. */
    var levy = Math.max(12, okrajY), pravy = r.sirka - 12;

    var s = svgZaklad('rozptyl', r.sirka, r.vyska, volby.popis);

    // Vodicí linky na dílcích osy a k nim popisky svislé osy zkráceně
    // (12k, 1.2M z 05-graf.js): devět bodů je táž výjimka jako u mřížky
    // příspěvků a stojí u pravidla v grafy.css i s naměřeným kontrastem.
    var mrez = tvor('g', 'mrez');
    if (g) {
      var dilkyY = g.osa(stropY, 0, dnoY);
      var krokY = Math.max(1, Math.ceil((dilkyY.length - 1) / Math.max(1, Math.floor((vyskaDat - okapNahore) / 24))));
      dilkyY.forEach(function (d, i) {
        var y = yPodilu(d.podil);
        var l = tvor('line', i === 0 ? 'zaklad' : 'vodic');
        atr(l, { x1: des(levy), y1: des(y), x2: des(pravy), y2: des(y) });
        mrez.appendChild(l);
        if (volby.osaY !== false && (i % krokY === 0 || i === dilkyY.length - 1)) {
          var t = cislovka(tvor('text', 'osa-y'), 'osa');
          // Účaří nejméně 12, ne 7: přetah dvanáctibodového písma je 12
          // (rámeček 16, sonda D1); na sedmi sahal em-box brány 1,2 bodu
          // nad studnu (pretek-base.txt, "klienti osa-y 100k").
          atr(t, { x: des(okrajY - 4), y: des(Math.max(12, y - 1)), 'text-anchor': 'end' });
          t.textContent = g.cisloKratce(d.hodnota);
          mrez.appendChild(t);
        }
      });
    }
    s.appendChild(mrez);

    var cileG = tvor('g', 'cile');
    body.forEach(function (b, i) {
      var x = levy + (b.x - minX) / (maxX - minX) * (pravy - levy);
      var y = yPodilu(Math.max(0, Math.min(1, (b.y - dnoY) / (stropY - dnoY))) * 100);
      var polomer = (b.r > 0) ? Math.max(3, Math.min(8, b.r)) : 5;
      var cil = tvor('g', 'cil bod' + (b.stav ? ' ' + b.stav : ''));
      /* DOTYKOVÉ POLE 24 BODŮ, 2. září, opravář dráhy kresby.
         Bod rozptylu otevírá klepnutím klienta (událost q-bod níž),
         takže je to cíl, a cíl měl na Klientech 402 jen 18 na 18,
         16 na 16 a 18 na 9 bodů: brána kompozice.js hlásila tři cíle
         pod laťkou proti nule v rohatce. Laťka není 44 naslepo: pod
         44 smí být cíl, který má aspoň 24 na 24 a jehož střed je od
         každého jiného aspoň 24 bodů daleko (WCAG 2.2 AA 2.5.8, měří
         to brána sama). Neviditelný kruh o poloměru 12 dá přesně
         24 na 24 a středy nehýbe; naměřeno po opravě: tři body
         24 na 24, nula pod laťkou, nula blíž než 24 bodů.
         fill transparent, ne none: kruh s fill none ukazatel
         nezachytává, takže by pole nic netrefilo. */
      var pole = tvor('circle', 'cil-pole');
      atr(pole, { cx: des(x), cy: des(y), r: 12, fill: 'transparent' });
      var prstenec = tvor('circle', 'obal');
      atr(prstenec, { cx: des(x), cy: des(y), r: des(polomer + 3), fill: 'none' });
      var jadro = tvor('circle', 'jadro');
      atr(jadro, { cx: des(x), cy: des(y), r: des(polomer) });
      cil.appendChild(pole);
      cil.appendChild(prstenec);
      cil.appendChild(jadro);
      /* TĚLO BODU, vlna HLOUBKA. Týž kruh o týchž souřadnicích
         a témž poloměru, jen potažený světelným spádem: z placky
         se stane kulička. Poloměr se NEZVĚTŠUJE, protože poloměr
         bodu nese hodnotu (b.r, tedy velikost klienta) a větší
         kulička by o té hodnotě lhala. */
      var idSpadB = spadTela(s);
      if (idSpadB) {
        var teloB = tvor('circle', 'sk-telo');
        atr(teloB, { cx: des(x), cy: des(y), r: des(polomer), fill: 'url(#' + idSpadB + ')' });
        cil.appendChild(teloB);
      }
      atr(cil, {
        'data-cx': des(x), 'data-cy': des(y), 'data-index': i,
        'data-bublina': (b.nadpis || '') + '\n' +
          (volby.jmenoY ? volby.jmenoY + ' ' : '') + cislo(b.y) +
          '\n' + (volby.jmenoX ? volby.jmenoX + ' ' : '') + cislo(b.x)
      });
      if (b.id !== undefined && b.id !== null) cil.setAttribute('data-id', String(b.id));
      // Příchod scale 0,6 na 1 po 18 ms na bod se stropem 210 ms; bklit
      // k tomu dává rozostření 2 body, které se nepřebírá (rozostření
      // na datech je druhé čtení téhož čísla).
      cil.style.animationDelay = kaskada(i, 18, 210) + 'ms';
      cileG.appendChild(cil);
    });
    s.appendChild(cileG);

    // Obě osy musí mít měřítko. Konce a střed se proředí podle
    // skutečné šířky textu; tooltip dál nese přesné hodnoty bodů.
    if (volby.osaX !== false && r.zaklad >= 16) {
      [minX, (minX + maxX) / 2, maxX].forEach(function (v, i) {
        var t = cislovka(tvor('text', 'osa-x'), 'osa');
        atr(t, { x: des(levy + i / 2 * (pravy - levy)), y: r.vyska - 4,
          'text-anchor': i === 0 ? 'start' : (i === 2 ? 'end' : 'middle') });
        t.textContent = g ? g.cisloKratce(v) : cislo(v);
        s.appendChild(t);
      });
    }

    // Klepnutí otevře nález. Událost, ne přímé volání: kresba nesmí
    // vědět, co je nález, a obrazovka nesmí vědět, jak se kreslí bod.
    s.addEventListener('click', function (e) {
      var cil = e.target && e.target.closest ? e.target.closest('.cil[data-id]') : null;
      if (!cil) return;
      host.dispatchEvent(new CustomEvent('q-bod', {
        bubbles: true, detail: { id: cil.getAttribute('data-id') }
      }));
    });

    host.appendChild(s);

    /* ČÍSLO U NEJVYŠŠÍHO BODU, 3. září. Rozptyl do téhle chvíle nesl
       tři čísla, a všechna tři byla na ose; o žádném bodu neřekl nic.
       Naměřeno na Klientech 402: tři popisky osy, nula čísel u dat.
       Číslo dostane bod s nejvyšším y, tedy ten, kvůli kterému se na
       rozptyl kouká; ostatní by se na 370 bodech slily, protože body
       stojí klidně 14 bodů od sebe (naměřeno tamtéž) a nejkratší číslo
       měří 22. Kotva se obrací u pravého kraje, aby text nevisel za
       kresbou; vtěsnání v dokonci() to dorovná na bod. */
    var vrchol = null;
    body.forEach(function (b, i) {
      if (!vrchol || b.y > vrchol.b.y) vrchol = { b: b, i: i };
    });
    if (vrchol) {
      var cilVrcholu = cileG.childNodes[vrchol.i];
      var vx = parseFloat(cilVrcholu.getAttribute('data-cx'));
      var vy = parseFloat(cilVrcholu.getAttribute('data-cy'));
      var tv = cislovka(tvor('text', 'hodnota'), 'nad');
      atr(tv, {
        x: des(vx), y: des(vy - 10), 'data-vrsek': des(vy - 5),
        'text-anchor': vx > r.sirka - 40 ? 'end' : (vx < 40 ? 'start' : 'middle')
      });
      tv.textContent = cislo(vrchol.b.y);
      neseCislo(cilVrcholu);
      s.appendChild(tv);
    }
    dokonci(s, 'text.osa-x', 12);

    if (volby.osaX) {
      var pop = document.createElement('p');
      pop.className = 'graf-osa-popis';
      pop.textContent = volby.osaX;
      host.appendChild(pop);
    }
    return s;
  }

  // ============================================================
  // OKNO, tedy kartáč týdnů pod kresbou
  // bklit packages/ui/src/charts/chart-brush.tsx, chart-brush-handle
  // .tsx, chart-brush-track-overlay.tsx, docs utility/brush.mdx
  //
  // PROČ. Rok příspěvků měří 739 bodů a na telefonu se do 370 nevejde,
  // takže se dnes roluje prstem. Rolování prstem po grafu se pere
  // s bublinou (jeden prst nemůže dělat obojí) a nikde neřekne, kde
  // v roce právě jsem. Okno to řekne a rolování nahradí.
  //
  // NESNÁŠÍ SE S PROJEKCÍ (bklit to má stejně): projekce rozšiřuje
  // osu za data a okno by vybíralo z něčeho, co ještě nebylo.
  // ============================================================
  function okno(host, hlavni, volby) {
    if (!host) return null;
    volby = volby || {};
    var pocet = Math.max(2, volby.pocet | 0 || (hlavni && hlavni.querySelectorAll ? hlavni.querySelectorAll('.cil').length : 2));
    var od = Math.max(0, Math.min(pocet - 2, volby.od | 0));
    var doo = Math.max(od + 1, Math.min(pocet - 1, (volby.do === undefined ? pocet - 1 : volby.do | 0)));

    host.textContent = '';
    host.classList.add('q-okno');
    host.setAttribute('data-okno', '');
    /* SOUČET VYBRANÉHO ÚSEKU, 2. září, opravář dráhy kresby (návrh O12
       od stavitele obr-penize). Plán chtěl na Roku tažení přes hlavní
       kresbu se součtem měsíců nad grafem; tažení dvěma prsty se
       nepostavilo (viz O7, vědomě vynecháno), ale součet chyběl
       i kartáči: okno vracelo dvojici indexů a nic víc, takže se
       vybraný úsek dal odečíst jen zpětným počítáním z grafu.
       Pilulka je nepovinná: bez volby soucet se prvek vůbec nevyrobí
       a kartáč vypadá přesně jako dosud. */
    var soucetEl = null;
    if (typeof volby.soucet === 'function') {
      soucetEl = document.createElement('b');
      soucetEl.className = 'q-okno-soucet';
      // Živá oblast: součet se mění taháním a odečítač obrazovky by
      // se o něm jinak nedozvěděl, protože prst je na úchytu, ne tady.
      soucetEl.setAttribute('aria-live', 'polite');
      host.appendChild(soucetEl);
    }
    var pruh = document.createElement('div');
    pruh.className = 'q-okno-pruh';
    var jiskraHost = document.createElement('div');
    jiskraHost.className = 'q-okno-jiskra';
    pruh.appendChild(jiskraHost);
    var vyber = document.createElement('div');
    vyber.className = 'q-okno-vyber';
    var uchytL = document.createElement('button');
    uchytL.type = 'button';
    uchytL.className = 'q-okno-uchyt';
    uchytL.setAttribute('data-kraj', 'od');
    uchytL.setAttribute('aria-label', 'Range start');
    var uchytP = uchytL.cloneNode(false);
    uchytP.setAttribute('data-kraj', 'do');
    uchytP.setAttribute('aria-label', 'Range end');
    vyber.appendChild(uchytL);
    vyber.appendChild(uchytP);
    pruh.appendChild(vyber);
    host.appendChild(pruh);

    // Zjednodušená kresba celé řady, tichá a bez příchodu: je to mapa,
    // ne měřidlo, a druhý běžící graf pod prvním by kradl pozornost.
    var k = K();
    if (k && k.jiskra && Array.isArray(volby.hodnoty) && volby.hodnoty.length) {
      k.jiskra(jiskraHost, { hodnoty: volby.hodnoty, popis: volby.popis || 'Range' });
      jiskraHost.classList.add('tise');
    }

    function nastav() {
      var a = od / (pocet - 1) * 100, b = doo / (pocet - 1) * 100;
      vyber.style.left = des(a) + '%';
      vyber.style.width = des(Math.max(4, b - a)) + '%';
      if (soucetEl) {
        var t = '';
        try { t = volby.soucet(od, doo); } catch (chyba) { t = ''; }
        soucetEl.textContent = (t === null || t === undefined) ? '' : String(t);
        soucetEl.hidden = !soucetEl.textContent;
      }
    }
    nastav();

    function ohlas() {
      host.dispatchEvent(new CustomEvent('q-okno', { bubbles: true, detail: { od: od, do: doo } }));
      if (typeof volby.zmena === 'function') volby.zmena(od, doo);
    }

    function tahni(e, kraj) {
      var r = pruh.getBoundingClientRect();
      if (!r.width) return;
      var i = Math.round((e.clientX - r.left) / r.width * (pocet - 1));
      i = Math.max(0, Math.min(pocet - 1, i));
      if (kraj === 'od') od = Math.min(i, doo - 1);
      else doo = Math.max(i, od + 1);
      nastav();
      ohlas();
    }

    [uchytL, uchytP].forEach(function (u) {
      u.addEventListener('pointerdown', function (e) {
        // Ukazatel se ZAJME: pruh je vysoký 40 bodů a prst po něm jede
        // vodorovně, takže by jinak výběr skončil hned, jak vyjede ven
        // (táž oprava jako u bubliny v kresba.js).
        try { u.setPointerCapture(e.pointerId); } catch (chyba) { /* bez zajetí */ }
        e.preventDefault();
      });
      u.addEventListener('pointermove', function (e) {
        if (!u.hasPointerCapture || !u.hasPointerCapture(e.pointerId)) return;
        tahni(e, u.getAttribute('data-kraj'));
      });
      // Klávesnice: úchyt je tlačítko a šipka po něm musí hýbat, jinak
      // je okno ovladač jen pro myš (vkus H1).
      u.addEventListener('keydown', function (e) {
        var kraj = u.getAttribute('data-kraj');
        var smer = (e.key === 'ArrowLeft') ? -1 : (e.key === 'ArrowRight' ? 1 : 0);
        if (!smer) return;
        e.preventDefault();
        if (kraj === 'od') od = Math.max(0, Math.min(doo - 1, od + smer));
        else doo = Math.max(od + 1, Math.min(pocet - 1, doo + smer));
        nastav();
        ohlas();
      });
    });
    return host;
  }

  // ============================================================
  // KOSTRA GRAFU a přechod na hotovo
  // bklit packages/ui/src/charts/line-loading-pulse.tsx,
  // loading-sweep.tsx, generate-chart-skeleton-data.ts,
  // chart-loading-label.tsx
  //
  // PROČ. Načítání grafu je dnes věta a q-pruh neurcity, tedy dvě věci,
  // které nemají tvar toho, co přijde. Kostra ten tvar má: po ní
  // skutečná kresba nastoupí do téhož místa a obraz nepodskočí.
  //
  // SMYČKA JE POVOLENÁ VÝJIMKA. Strop 0,45 s platí na PŘECHOD STAVU,
  // ne na neurčitý průběh: pulz 2,2 s říká "pracuji", stejně jako
  // q-pruh.neurcity, který v appce běží od vlny 3. Mimo obraz stojí
  // (P.hlidejSmycky sází třídu stoji).
  // ============================================================
  function kostraGrafu(host, volby) {
    if (!host) return null;
    volby = volby || {};
    var tvar = volby.tvar || host.getAttribute('data-kostra-graf') || 'cara';
    host.textContent = '';
    host.classList.add('q-kostra', 'graf');
    host.setAttribute('data-kostra-graf', tvar);
    // Kostra musí být široká jako kresba, která po ní přijde, jinak
    // obraz po načtení podskočí; kresba roste na dráhu, kostra taky.
    var r = rozmer(host, volby, sirkaDrahy(host) || 240, 74, true);
    var s = svgZaklad('kostra', r.sirka, r.vyska, 'Loading');
    s.setAttribute('aria-hidden', 'true');
    /* Kostra je zástupný obraz, ne kresba: schovaná před odečítačem
       a zároveň cíl Tabu by byla past (prvek, na kterém zaostření
       stojí a nikdo neví proč), takže se tabindex ze svgZaklad bere
       zpátky. */
    s.removeAttribute('tabindex');

    if (tvar === 'sloupce') {
      // Dvanáct sloupců 20 az 80 % výšky. Tvary nejsou náhodné za běhu:
      // pevná sada drží stejný obraz na telefonu i na stole, a shoda.js
      // porovnává tvar, ne obsah.
      var vzorek = [0.42, 0.68, 0.35, 0.8, 0.55, 0.28, 0.63, 0.47, 0.74, 0.33, 0.58, 0.4];
      var krok = r.sirka / vzorek.length;
      vzorek.forEach(function (v, i) {
        var b = tvor('rect', 'kostra-sloupec');
        atr(b, {
          x: des(i * krok + 2), y: des(r.vyska * (1 - v)),
          width: des(krok - 4), height: des(r.vyska * v), rx: 2
        });
        b.style.animationDelay = (i * 70) + 'ms';
        s.appendChild(b);
      });
    } else {
      var vzorekC = [0.4, 0.52, 0.46, 0.62, 0.58, 0.7, 0.64, 0.55, 0.68, 0.6, 0.72, 0.66, 0.78, 0.7];
      var krokC = r.sirka / (vzorekC.length - 1);
      var d = vzorekC.map(function (v, i) {
        return (i ? 'L' : 'M') + des(i * krokC) + ' ' + des(r.vyska * (1 - v));
      }).join(' ');
      var cara = tvor('path', 'kostra-cara');
      atr(cara, { d: d, pathLength: '1' });
      s.appendChild(cara);
      var pulz = tvor('path', 'kostra-pulz');
      atr(pulz, { d: d, pathLength: '1' });
      s.appendChild(pulz);
    }
    host.appendChild(s);
    if (volby.popisek !== false) {
      var b2 = document.createElement('b');
      b2.className = 'q-trpyt q-kostra-popisek';
      b2.textContent = volby.popisek || 'Loading';
      host.appendChild(b2);
    }
    return s;
  }

  /**
   * Přechod z kostry na data (bklit chart-loading-label.tsx: popisek
   * klesne 30 bodů, rozmaže se a zmizí za 0,45 s). Rozostření 4 body
   * je jediné v celé rodině a jde jen na popisek, tedy na malý prvek;
   * na velké ploše se nerozostřuje (vkus S5). Vrací Promise, aby
   * modul věděl, kdy smí kreslit data.
   */
  function hotovo(el) {
    return new Promise(function (splneno) {
      if (!el) { splneno(); return; }
      el.classList.add('hotovo');
      var doba = 450;
      setTimeout(function () {
        el.classList.remove('q-kostra', 'graf', 'hotovo');
        el.removeAttribute('data-kostra-graf');
        el.textContent = '';
        splneno();
      }, doba);
    });
  }

  // ============================================================
  // NAVĚŠENÍ. Deklarativní cesta pro vzorník a statické obrazovky.
  //
  // <div data-kresba="trychtyr" data-data='[{"jmeno":"Inquiry",...}]'>
  //
  // Modul s živými daty volá funkci přímo (a vždy za stráží), tohle je
  // pro místa, kde žádný modul není: pult knihovna.html a vzorník
  // 35-knihovna.html. app.js volá navesit(koren) po každém vykresli
  // (pohled), takže se kresba postaví i po přepnutí obrazovky.
  //
  // KRESLÍ SE JEN JEDNOU. Hostitel dostane po nakreslení příznak
  // data-kresba-hotovo; bez něj by se vzorník při každém návratu na
  // obrazovku překreslil a příchod by se přehrál znovu, což na
  // stojícím obrazu vypadá jako porucha.
  // ============================================================
  var ZABALENI = {
    kostky: 'tydny', slozena: 'mesice', trychtyr: 'faze', budik: null,
    slunce: 'strom', pavucina: null, prstence: 'rady', tok: null,
    rozptyl: 'body'
  };

  function navesit(koren) {
    var kde = koren && koren.querySelectorAll ? koren : document;
    var vse = kde.querySelectorAll('[data-kresba]:not([data-kresba-hotovo]):not(svg)');
    for (var i = 0; i < vse.length; i++) {
      var host = vse[i];
      var jmeno = host.getAttribute('data-kresba');
      var fn = API[jmeno];
      if (typeof fn !== 'function') continue;
      var syrova = host.getAttribute('data-data');
      if (!syrova && K() && K().obnovKresbu && K().obnovKresbu(host)) continue;
      /* DRUHA POJISTKA K TEZE VADE. Hostitel bez data-data je bud
         hostitel modulu (data drzi modul v pameti), nebo kresba, ktera
         data necekala. Prvni pripad se nesmi prekreslit do prazdna,
         druhy poznam podle toho, ze ma v ZABALENI klic null.

         Proc dve pojistky a ne jedna: priznak v pripravHosta() resi
         poradi (modul kresli driv, nez prijde navesit), tahle resi
         stav, kdy priznak nekdo sundal, coz app.js pri zmene sirky
         okna dela zamerne. Bez teto pojistky by se pri tazeni za roh
         vsechny kresby modulu vyprazdnily. */
      if (!syrova && ZABALENI[jmeno] !== null && host.querySelector('svg.kresba')) continue;
      var data = null;
      if (syrova) {
        try { data = JSON.parse(syrova); } catch (chyba) { data = null; }
      }
      // Pole se zabalí do klíče, který ta která kresba čeká: vzorník
      // píše data jako holé pole a klíč zná jenom kresba.
      if (Array.isArray(data) && ZABALENI[jmeno]) {
        var obal = {};
        obal[ZABALENI[jmeno]] = data;
        data = obal;
      }
      var volby = {};
      var syroveVolby = host.getAttribute('data-volby');
      if (syroveVolby) {
        try { volby = JSON.parse(syroveVolby) || {}; } catch (chyba) { volby = {}; }
      }
      host.setAttribute('data-kresba-hotovo', '1');
      try { fn(host, data || {}, volby); } catch (chyba) {
        // Rozbitá data nesmí zabít vykreslení obrazovky: prázdný stav
        // je horší kresba, ale pořád obrazovka.
        prazdno(host, 'Nothing to show yet');
      }
    }
    // Kostry grafu jsou značka bez dat: <div class="q-kostra graf"
    // data-kostra-graf="cara">. Kreslí se stejně jednou.
    var kostry = kde.querySelectorAll('[data-kostra-graf]:not([data-kresba-hotovo])');
    for (var j = 0; j < kostry.length; j++) {
      kostry[j].setAttribute('data-kresba-hotovo', '1');
      try { kostraGrafu(kostry[j], {}); } catch (chyba) { /* kostra není povinná */ }
    }
    return kde;
  }

  var API = {
    navesit: navesit,
    kostky: kostky,
    slozena: slozena,
    trychtyr: trychtyr,
    budik: budik,
    slunce: slunce,
    pavucina: pavucina,
    prstence: prstence,
    tok: tok,
    rozptyl: rozptyl,
    okno: okno,
    kostraGrafu: kostraGrafu,
    hotovo: hotovo,
    /* Šířka dráhy se vystavuje proto, aby ji nemusel mít podruhé
       kresba.js: prstenec tam počítá průměr z téhož čísla a dvě kopie
       téhle funkce by se rozešly hned, jak jedna dostane výjimku. */
    sirkaDrahy: sirkaDrahy,
    // Prázdný stav se vystavuje taky: modul, který si sáhne pro K2,
    // nemusí sahat ještě pro K jenom kvůli jedné větě.
    prazdno: prazdno
  };

  Object.keys(ZABALENI).forEach(function (jmeno) {
    if (K() && K().sledujKresbu) API[jmeno] = K().sledujKresbu(API[jmeno]);
  });

  window.Etalon.kresby = API;
})();
