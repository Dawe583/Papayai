/* ============================================================
   Papayai, KRESBA GRAFŮ. Nářadí vedle pohyb.js a zvuk.js, skládá ho
   preview/build.py před moduly, protože moduly si o kresbu říkají.

   PROČ TENHLE SOUBOR VZNIKL

   David: "pridat interaktivni grafy" a "hodne vylepsit vsechny grafy".
   Doporučená knihovna je Recharts. Nainstalovat se nedá, je to React
   a Papayai je jeden soubor bez sestavovacího řetězce
   (docs/20-upgrade.md, rozhodnutí 2), takže se přebírá ANATOMIE a ne
   kód. Zdroj: recharts 3.10.1 stažený přes npm pack do scratchpadu.
   Do repozitáře z něj nejde ani řádek.

   CO Z RECHARTU PŘIŠLO A CO TO V APPCE NAHRADILO

     Recharts        co dělá                 co bylo v Papayai
     Tooltip         bublina s hodnotou      atribut title
     Cursor          zvýraznění pod prstem   nic
     CartesianGrid   tiché vodicí linky      nic
     XAxis, YAxis    osa s popisky           strop stupnice, jedno číslo
     Legend          legenda                 věta pod grafem
     Area            plocha pod čárou        nic, čára v appce nebyla
     Line            čára                    nic
     Pie             prstenec pro podíly     nic

   BUBLINA JE TO HLAVNÍ. Bez ní je graf obrázek, s ní je to přístroj.
   Appka měla hodnotu v atributu title, a ten se na telefonu neukáže
   nikdy: nativní bublina je věc myši. Graf, ze kterého se na telefonu
   nedá přečíst jediné číslo, je ozdoba.

   TŘI VĚCI, KTERÉ TENHLE SOUBOR DĚLAT NESMÍ

   1. MĚNIT ROZMĚR KRESBY. Sloupec grafu a buňka mřížky se měří na CELÝ
      BOD mezi telefonem (402) a stolem (1440), viz preview/shoda.js,
      oddíl 3. Roztažený graf na stole byla Davidova původní stížnost
      a ta brána je odpověď na ni. Interaktivita jde do bubliny a do
      zvýraznění, tedy do barvy a do vrstvy nad kresbou, nikdy do
      šířky ani do výšky.

      Kresba, kterou tenhle soubor kreslí sám, si rozměr bere z tokenů
      --graf-sirka, --graf-pas a --graf-zaklad, tedy z čísel v bodech,
      a zapisuje ho do atributů width a height. Jednotka viewBoxu se
      rovná bodu, přesně jako u mřížky příspěvků.

   2. PSÁT DO PÁSU, KTERÝ KRESLÍ NĚKDO JINÝ. shoda.js počítá součástky
      selektorem '.bars > *', takže každý uzel vložený dovnitř pásu je
      pro ni sloupec grafu a měří se na bod. Bublina proto leží v BODY,
      zvýraznění je třída a vrstva ::after, prázdný stav je věta ZA
      pásem, ne v něm.

   3. PTÁT SE NA ŠÍŘKU OKNA. Ani jednou, nikde. Kdo chce vědět, kolik
      je kolem místa, ať se zeptá dat, ne okna.

   DOTYK, NE JEN MYŠ. Na telefonu žádný hover není. Bublina naskočí na
   pointerdown, jede za prstem a na pointerup odejde. Ukazatel se při
   dotyku ZAJME (setPointerCapture), jinak by bublina zmizela hned,
   jak prst vyjede nad sloupec: pás je vysoký 74 bodů a prst po něm
   jede vodorovně. Recharts to řeší tím, že poslouchá touchmove na
   celém grafu (state/touchEventsMiddleware.js); zajetí ukazatele je
   totéž řečené jedním voláním.

    POHYB JE U KAŽDÉHO GRAFU A NIC HO NEVYPÍNÁ. Sloupec naroste
    (drží pohyb.css), čára se nakreslí, plocha vystoupá, prstenec se
    dotočí, buňka hustoty naskočí. Platí zadání sta procent zařízení
    (vlna 1 upgradu B4, doktrína Přístupnost bod 4): větev, která při
    prefers-reduced-motion kresbu dosazovala hned bez kaskady a tweenu,
    tu byla do vlny 1 a neměla řádek v doktríně, takže skončila.

   VLNA 5A, POLOŽKA D3 (docs/24-vlna5-design.md). Přibylo čtyři věci,
   všechny jako volba nebo vrstva, žádná jako nový rozměr:

   1. HLADKÁ KUBIKA JAKO VOLBA. Řada si ji objedná flagem hladko a
      dostane monotone kubiku (Fritsch a Carlson 1980, táž anatomie
      stojí v d3 curveMonotoneX a v Rechartu monotone). Není to default:
      lomená čára nelže o tom, kde měření bylo, kdežto hladká může
      naznačit průběh i mezi dvěma dny. Rozhoduje o tom ten, kdo data
      zná, ne kresba.
   2. OSA ČASU. Popisky pod grafem už byly; přibyly tiché svislé linky
      v barvě divider přesně na popsaných datech, kladené ZA čáry.
   3. SDÍLENÝ KŘÍŽ. Svislá stopa pod aktivním dnem, jeden prvek pro
      celou appku, postavený v body vedle bubliny. Předtím nesla stopu
      každá kresba sama (line.vodic-svisly uvnitř SVG) a pásy sloupců
      ji neměly vůbec; teď je stav jeden (mirim) a z něj se kreslí
      bublina i stopa napříč všemi osovými typy.
   4. ZNAČKY JISKRY. Nejméně a nejvíc tlumeně, poslední hodnota plnou
      tuší, aby řádek seznamu řekl své tři čísla i bez najetí.

   Zdrojem chování zůstávají Recharts a TradingView Lightweight Charts
   (kříž, osa času); do repozitáře z nich nejde ani řádek.

   VLNA 15, 2. ZÁŘÍ: POVÝŠENÍ Z BKLIT (ui.bklit.com, balíček
   packages/ui @bklitui/ui 0.0.0, Visx 4.0.1, motion 12.27, MIT, stažený
   do scratchpadu; do repozitáře z něj nejde ani řádek). Nové kresby
   z téže knihovny (trychtýř, budík, slunce, pavučina, prstence, tok,
   rozptyl, kostičky, složená, okno, kostra) stojí v preview/kresby.js
   (Etalon.kresby, K2) a bublinu, kříž i hledání cíle si berou odsud.
   Co se tady změnilo a proč, s čísly:

   1. pathLength="1" NA KAŽDÉ CESTĚ místo --delka z getTotalLength.
      Kreslení čáry stálo jedno měření nad připojeným SVG na každou
      cestu (Forecast: 2 cesty, Report: 1, celkem 3 synchronní
      getTotalLength na obrazovku) a proměnnou --delka, kterou musel
      znát i CSS. Jednotkový pathLength dělá z každé cesty tutéž rovnici
      (dráha 1, posun 1 na 0), tak ji umí pohyb.css bez měření; touž
      cestou jde háček .chk a ikona lišty (pohyb.css, oddíl pathLength).
   2. K.cara UMÍ ŘADY POD NULOU (bklit profit-loss-line.tsx, volba
      rady[].bilance): úseky se dělí v průsečíku s nulou
      (interpolateZeroCrossing: t = a / (a - b)), záporný úsek je --pozor
      čárkovaně 4 3, aby se poznal i bez barvy, nula je zvýrazněná
      linka. Do 1. září usekával 60-vyhled.js předpověď u nuly a graf
      tvrdil, že peníze nikdy nedojdou.
   3. PROJEKCE (projection-line.tsx, projection-utils.ts): čárkované
      pokračování řady sklonem, regresí nebo k cíli, s prstencem na
      předání a tečkou na obzoru. Obzor ROZŠIŘUJE šířku kresby v bodech
      (12 + 6 měsíců = 18 x 20 = 360 bodů) a kresba roluje; krok 20
      se nemění, protože shoda.js měří sloupec na bod.
   4. PÁSMA (reference-area.tsx): šrafy 6 x 6 --ink 0,17, hrany
      čárkované 4 4, svorky, maska vyblednutí 10 % na krajích, popisky
      osy uvnitř pásu akcentem. RASTR (background.tsx): tečky 8 bodů
      nebo šrafy místo vodicích linek, jen kde má graf stupnici.
   5. ZNAČKY UDÁLOSTÍ (markers/chart-markers.tsx, marker-group.tsx,
      FAN_RADIUS 50, FAN_ANGLE 160): HTML vrstva .znacky nad SVG v nádobě
      .graf, kroužek 28 bodů s dotykem 44, shluk s odznakem počtu a
      vějířem r 50. Leží mimo SVG, aby nezměnila rozměr kresby.
   6. SVISLÁ OSA (y-axis.tsx): 28 bodů uvnitř 240, popisky 9 bodů
      s G.cisloKratce (12k, 1.2M), druhá stupnice vpravo (rady[].osa
      'prava') pro řadu v jiné jednotce. Devět bodů je táž výjimka jako
      u mřížky GitHubu (grafy.css); kontrast se měří a stojí u pravidla.
   7. TWEEN MÍSTO NOVÉHO PŘÍCHODU (use-animated-y-domains.ts,
      revealSignature): když volající pošle o.tween a kresba se stejným
      počtem bodů už v hostiteli stojí, cesta se za 375 ms přetvaruje
      místo aby se znovu nakreslila. Přepnutí Month/Year tak nezačíná
      od prázdného plátna. Doba 500 ms z bklit je nad stropem 0,45 s,
      proto 375 (MUI complex).
   8. BUBLINA: řádky s tečkou 10 bodů v barvě řady, prstencové tečky na
      řadách, překlopení u kraje 250 ms, pilulka data pod osou
      (date-ticker.tsx, válec dne a měsíce), blednutí popisků osy
      50 + 20 bodů od kříže (x-axis.tsx tickerHalfWidth 50, fadeBuffer
      20), kříž s maskou 10 % nahoře a dole (indicator-fade.ts).
      Panel zůstává plný, bez rozostření: měřený důvod je v grafy.css.
   9. NAJETÍ ZVÝRAZNÍ, OSTATNÍ ZTLUMÍ (series-hover-dim.tsx, pie-slice
      .tsx, heatmap-cells.tsx): hostitel dostane při mirim třídu
      mirim-nekdo, sousedé klesnou na 0,3 (sloupce, buňky) nebo 0,4
      (díly prstence, řady), díl prstence se vysune o 10 bodů uvnitř
      okraje 12 (vnější 96 zůstává) a střed přepíše na jeho hodnotu
      přes P.dojed; legenda jde do souhry oběma směry (chart-legend
      -hover.tsx). Vysunutí je transform, ztlumení opacity, nic jiného
      se nehýbe (vkus P2).
   10. HLEDÁNÍ CÍLE má čtyři nové způsoby pro kresby z kresby.js:
      nejbližší bod v poloměru 24 (rozptyl, pavučina: dotyk má šířku),
      díl podle poloměru a úhlu (slunce, prstence), stuha přes
      isPointInStroke (tok). Kresba si způsob nese v data-kresba.

   HÁČKY PRO KRESBY: svg.__mirim(cil) a svg.__odznac() volá bublina při
   najetí a odchodu, aby si kresba přepsala střed nebo zvýraznila cestu
   od kořene; kresby.js je používá, tenhle soubor je jen volá za stráží.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  // Odstup bubliny od ukazatele. Recharts má Tooltip offset 10
  // (component/Tooltip.js, defaultTooltipProps) a je to dost na to, aby
  // bublina nestála pod šipkou kurzoru a přitom se od ní neodpojila.
  var ODSTUP = 10;

  // Okraj okna, do kterého bublina nesmí. Recharts drží bublinu uvnitř
  // plochy grafu (allowEscapeViewBox false, util/tooltip/translate.js);
  // tady je hranice okno, ne graf, protože bublina leží v body a graf
  // je klidně čtyřiadvacet bodů vysoký.
  var OKRAJ = 8;

  // Kdo kresbu obsluhuje. Pás sloupců a řada týdnů jsou cizí, kreslí je
  // moduly obrazovek; .kresba je to, co kreslí tenhle soubor; .mrizka
  // je mřížka příspěvků z 72-github.js.
  var HOSTITELE = '.bars, .spark, .kresba, .mrizka.pevna';

  function G() { return window.Etalon.graf || null; }
  function D() { return window.Etalon.data || null; }
  function P() { return window.Etalon.pohyb || null; }

  /* Pohyb grafů se nevypíná. Vrstva 05-graf.js drží bezPohybu() jako jedno
     pravidlo pro celou appku a to od vlny 1 upgradu vrací vždy false,
     takže tady se jen volá a záloha na systémový dotaz tu není: kaskáda,
     tween, válec pilulky i překlopení bubliny běží na sto procentech
     zařízení (vlna 1 B4, doktrína Přístupnost bod 4). */
  function snizenyPohyb() {
    var g = G();
    if (g && typeof g.bezPohybu === 'function') {
      try { return !!g.bezPohybu(); } catch (chyba) { return false; }
    }
    return false;
  }

  /* Jednotna vrstva pro kazdou kresbu odsud. Doplni pristupny popis
     s jednotkou a obdobim a cerstvosti, postavi datovou tabulku kdyz prisla,
     a tim plni pravidlo ze tooltip nikdy neni jedina cesta k hodnote.
     Bublina a kriz a cile zustavaji jak byly, tabulka a aria-label je
     druha cesta. null se tu nemeni, radaBodu z nej dela diru v care. */
  function pouzijVrstvu(host, svg, o) {
    var g = G();
    if (!g || !host) return svg;
    var v = o || {};
    try {
      if (typeof g.popis === 'function' && (v.popis || v.titulek || v.jednotka || v.obdobi || v.cerstvost)) {
        var nosic = svg || host;
        g.popis(nosic, {
          titulek: v.popis || v.titulek || (svg ? svg.getAttribute('aria-label') : host.getAttribute('aria-label')),
          souhrn: v.souhrn,
          jednotka: v.jednotka,
          mena: v.mena,
          obdobi: v.obdobi,
          cerstvost: v.cerstvost
        });
      }
      if (typeof g.tabulka === 'function' && Array.isArray(v.tabulka) && v.tabulka.length) {
        g.tabulka(host, v.tabulka, { nadpis: v.nadpisTabulky || 'Data' });
      }
    } catch (chyba) {}
    return svg;
  }

  // Blednutí popisků osy kolem pilulky (bklit x-axis.tsx: tickerHalfWidth
  // 50, fadeBuffer 20). Popisek do 50 bodů od kříže zmizí, mezi 50 a 70
  // slábne lineárně, dál stojí celý.
  var BLEDNUTI_OD = 50, BLEDNUTI_DO = 70;
  // Poloměr, ve kterém se hledá nejbližší bod rozptylu a pavučiny
  // (dotyk má šířku; 24 bodů je poloměr dotykového cíle 44 zaokrouhlený
  // dolů, aby se dva body 30 bodů od sebe nepřetahovaly).
  var POLOMER_BODU = 24;

  /** Číslo do popisku. Formát drží data.js, tady se jenom volá:
      43 773 se od vlny 0,5 píše 43,773 a kresba o tom nemá vědět. */
  function cislo(x) {
    var d = D();
    if (d && typeof d.cislo === 'function') return d.cislo(x);
    return String(x);
  }

  /** Množné číslo. Sdílenou funkci drží data.js (docs/21-slovnik.md,
      oddíl Množné číslo) a vrací i to číslo, tedy "3 commits". Záloha
      níž platí jen do chvíle, než se data.js načte, a je to táž dvě
      pravidla, ne dvacáté první pravidlo v repozitáři. */
  function kusu(n, jeden, vic) {
    var d = D();
    if (d && typeof d.kusy === 'function') return d.kusy(n, jeden, vic);
    return n + ' ' + (n === 1 ? jeden : (vic || jeden + 's'));
  }

  /** Datum na řetězec, který umí přečíst data.js. Formát se pak píše na
      jednom místě pro celou appku, ne dvakrát. */
  function iso(d) {
    var m = d.getMonth() + 1;
    var den = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m +
      '-' + (den < 10 ? '0' : '') + den;
  }

  function tvor(jmeno, trida) {
    var el = document.createElementNS(NS, jmeno);
    if (trida) el.setAttribute('class', trida);
    return el;
  }

  function atr(el, mapa) {
    for (var k in mapa) {
      if (Object.prototype.hasOwnProperty.call(mapa, k)) el.setAttribute(k, mapa[k]);
    }
    return el;
  }

  /** Na desetinu bodu. Cesta s patnácti desetinnými místy je o dva
      kilobajty delší a nakreslí se stejně. */
  function des(x) { return Math.round(x * 10) / 10; }

  // ============================================================
  // ČÍSLO V KRESBĚ, vlna 3. září
  //
  // David: "vylepšit vizuálně všechny grafy, aby čísla na nich byly co
  // nejvíce citelně". Nářadí je společné pro obě knihy kreseb;
  // kresby.js si ho bere přes K(), aby existovala jedna definice a ne
  // dvě: dvě kopie by se rozešly hned, jak by jedna dostala výjimku,
  // přesně jak to u sirkaDrahy a spadTela stojí výš.
  // ============================================================

  /* SVĚTELNÝ LEM KOLEM ČÍSLA.

     Číslo, které leží na barvě dat, se bez lemu nedá přečíst ani na
     světlém dílu (splyne), ani na tmavém (zmizí). V SVG se lem dělá
     JEDINĚ přes paint-order: tah se vykreslí před výplní, takže písmo
     dostane haló bez druhého elementu. text-shadow je slepá cesta,
     preview/pohyb.css řádek 1467 ho v kůži Surface maže pravidlem
     "body:is(.skin-den,.skin-noc) * { text-shadow: none !important }", takže by lem ve
     Surface nebyl vůbec.

     Píše se PREZENTAČNÍMI ATRIBUTY, ne slohem. Prezentační atribut má
     nejnižší váhu ze všeho, takže kresba drží lem i bez CSS a dráha,
     která vlastní grafy.css, ho přebije obyčejným pravidlem na
     .graf-lem, bez !important. Šířka 3 body je zadání; barva je plocha
     pod kresbou (--plocha-1), tedy tuš se světelným lemem, ne bílý text
     s tmavým obrysem: tmavý obrys se na dvanácti bodech slévá do skvrny
     (změřeno na vzorníku 2. září, viz grafy.css u .kresba.slunce). */
  function lem(t) {
    if (!t) return t;
    t.classList.add('graf-lem');
    t.setAttribute('paint-order', 'stroke fill');
    t.setAttribute('stroke', 'var(--plocha-1)');
    t.setAttribute('stroke-width', '3');
    t.setAttribute('stroke-linejoin', 'round');
    return t;
  }

  /* OZNAČENÍ ČÍSLA. Třída .graf-cislo řekne, že text je hodnota ze dat
     a ne jméno osy nebo fáze; data-usazeni řekne, kde vůči své značce
     stojí. Na barvě dat leží všechno kromě osy, takže lem dostává
     všechno kromě ní: popisek osy leží na podkladu kresby, kde by lem
     jenom zesílil písmo. */
  function cislovka(t, usazeni) {
    if (!t) return t;
    t.classList.add('graf-cislo');
    t.setAttribute('data-usazeni', usazeni || 'osa');
    /* ZÁCHYTNÁ VÝPLŇ. Text v SVG bez pravidla na fill není bledý ani
       šedý, je ČERNÝ: taková je výchozí hodnota v SVG. Ve Dni to projde
       jako plná tuš, v Noci je to černé písmo na dně studny, tedy
       1,37:1 (naměřila dráha grafy.css 4. září na budíku Kasy, než na
       tu třídu pravidlo vzniklo). currentColor bere barvu okolního
       textu, takže číslo je tuší i v kresbě, na kterou grafy.css
       pravidlo nemá; a protože je to prezentační atribut, přebije ho
       každé pravidlo v CSS bez !important. */
    t.setAttribute('fill', 'currentColor');
    if (usazeni !== 'osa') lem(t);
    return t;
  }

  /* MĚŘÍTKO KRESBY, tedy kolik bodů obrazovky připadá na jednotku
     viewBoxu. Ptá se na ně všechno, co potřebuje velikost na obrazovce
     a ne v souřadnicích. */
  function meritko(svg) {
    if (!svg || !svg.isConnected) return 0;
    var vb = svg.viewBox && svg.viewBox.baseVal;
    if (!vb || !(vb.width > 0)) return 0;
    var sr = svg.getBoundingClientRect();
    if (!(sr.width > 0)) return 0;
    return sr.width / vb.width;
  }

  /* DNO PÍSMA JE 12 BODŮ NA OBRAZOVCE, NE 12 VE VIEWBOXU.

     svg se škáluje, takže font-size zapsaný v souřadnicích viewBoxu
     NENÍ velikost na obrazovce: na obrazovce je to font-size krát
     měřítko. Naměřeno 3. září na sestavené appce: jiskra ve Výhledu na
     402 má viewBox 120 široký v dráze 113 bodů, tedy měřítko 0,939
     a z dvanáctky vyjde 11,3 bodu, což je pod dnem doktríny
     (docs/03-design.md). Potřebná velikost ve viewBoxu je proto
     12 děleno měřítkem, tedy 12,8.

     Dno neplatí jen pro škálování. Naměřeno 3. září i opačně: histogram
     má v grafy.css popisek 11 bodů a měrák stejně tak spodní řádek
     středu, takže tam je pod dnem samo písmo, ne měřítko. Kontroluje se
     proto VÝSLEDEK, tedy velikost krát měřítko, ať už ji zmenšilo co
     chce.

     Dopisuje se SLOHEM, ne atributem: prezentační atribut by kterékoli
     pravidlo v grafy.css přebilo a tady jde o DNO, které přebít nesmí.
     Kde je výsledek nad dvanácti body, a to je ve většině kreseb, se
     nezapíše nic a velikost drží grafy.css. */
  function dnoPisma(svg) {
    var mer = meritko(svg);
    if (!(mer > 0)) return;
    var texty = svg.querySelectorAll('text');
    for (var i = 0; i < texty.length; i++) {
      var t = texty[i];
      var fs = parseFloat(getComputedStyle(t).fontSize);
      if (!isFinite(fs) || fs <= 0) continue;
      if (fs * mer >= 11.95) continue;
      t.style.fontSize = des(12 / mer) + 'px';
    }
  }

  /* VTĚSNÁNÍ TEXTU DO VIEWBOXU.

     Popisek, který přečuhuje přes hranu viewBoxu, se neusekne napůl:
     usekne se jeho přečuhující kus a ze záporné jedné a půl miliónu
     zbyde "1.5M", tedy opačné číslo. Naměřeno 3. září na Výhledu:
     svislá osa čáry má okraj 28 bodů, popisek "-1.5M" měří 32, takže
     začínal na x rovno mínus osm a znaménko leželo za hranou; z devíti
     popisků osy jich takhle přišlo o kus šest a vrchní "2M" ještě
     o 5 bodů shora. Totéž na rozptylu ("100k" na x mínus tři) a na
     trychtýři (číslo nad segmentem na y mínus dva, procento pod ním
     2 body pod dnem).

     Šířku kresby to NEMĚNÍ, mění polohu textu: rozšířit kresbu o osu
     by znamenalo dvě různě široké kresby podle toho, jestli osu má,
     a shoda.js měří šířku na bod. Měří se přes getBoundingClientRect,
     ne getBBox, protože text v otočené nebo posunuté skupině (trychtýř,
     prstenec) má getBBox v místních souřadnicích a proti hraně viewBoxu
     se porovnat nedá; převod zpátky na jednotky viewBoxu je dělení
     měřítkem, které je při výchozím preserveAspectRatio stejnoměrné. */
  function vtesnej(svg) {
    if (!svg || !svg.isConnected) return;
    var mer = meritko(svg);
    if (!(mer > 0)) return;
    var sr = svg.getBoundingClientRect();
    var texty = svg.querySelectorAll('text');
    for (var i = 0; i < texty.length; i++) {
      var t = texty[i];
      if (t.getAttribute('data-vtesnat') === 'ne') continue;
      var cr = t.getBoundingClientRect();
      if (!(cr.width > 0)) continue;
      /* REZERVA NAHOŘE A DOLE JE PŮLKA ROZDÍLU RÁMEČKU A EM-BOXU, ne
         po stranách. getBoundingClientRect vrací nad textem RÁMEČEK
         PÍSMA (přetah nahoře plus dotah dole), ne obtah písmen:
         dvanáctibodový text má rámeček 16 bodů (přetah 12, dotah 4),
         čtrnáctibodový 18 (přetah 14, dotah 4); naměřeno 5. září
         sondou scratchpad/wf/D1/sonda-kresby.js na Výhledu a Zakázkách
         (pole bbH). Brána preview/pretek.js (řádky 300 až 301) měří
         EM-BOX, tedy velikost písma kolem středu rámečku: u dvanácti
         bodů začíná 2 body pod horní hranou rámečku a končí 2 body nad
         dolní. Do 5. září tu stála rezerva 0,27 a 0,2 velikosti písma
         (3,24 a 2,4 bodu) a právě rozdíl proti dvěma bodům hlásila
         brána jako třídu B: "2M" na Výhledu a "100k" na Klientech po
         1,2 bodu nad studnou (scratchpad/base0/pretek-base.txt).
         Rezerva se proto bere z toho, co je na daném textu změřené:
         (výška rámečku minus velikost písma na obrazovce) děleno
         dvěma, u dvanácti i čtrnácti bodů 2. Po stranách rezerva
         není: vodorovně rámeček na písmenech sedí. */
      var fs = parseFloat(getComputedStyle(t).fontSize);
      if (!isFinite(fs) || fs <= 0) fs = 12;
      var rezervaN = Math.max(0, (cr.height - fs * mer) / 2), rezervaD = rezervaN;
      var dx = 0, dy = 0;
      if (cr.left < sr.left) dx = (sr.left - cr.left) / mer;
      else if (cr.right > sr.right) dx = -(cr.right - sr.right) / mer;
      if (cr.top < sr.top - rezervaN) dy = (sr.top - rezervaN - cr.top) / mer;
      else if (cr.bottom > sr.bottom + rezervaD) dy = -(cr.bottom - rezervaD - sr.bottom) / mer;
      if (dx) {
        var x = parseFloat(t.getAttribute('x'));
        if (isFinite(x)) t.setAttribute('x', des(x + dx));
      }
      if (dy) {
        var y = parseFloat(t.getAttribute('y'));
        if (isFinite(y)) t.setAttribute('y', des(y + dy));
      }
    }
  }

  /* ŠÍŘKA NEJŠIRŠÍHO POPISKU OSY, ZMĚŘENÁ DŘÍV, NEŽ SE KRESBA ROZVRHNE,
     5. září, dráha D1 vlny 18. Osa čáry i rozptylu měla okap 28 bodů
     napevno a popisek zarovnaný na 24; zkrácené číslo je ale často
     širší (na Výhledu 1440 "-1.5M" 32 bodů a "-500k" 33, na Klientech
     "100k" 28, sonda scratchpad/wf/D1/sonda-kresby.js) a vtěsnání ho
     pak dorazilo na levou hranu studny, u "100k" rovnou do jejího
     rohu, 7,5 bodu za oblouk r 18. Šířku zná jedině prohlížeč, proto
     se popisky sázejí do dočasného svg s touž třídou kresby (aby
     platila táž sazba z grafy.css: --t6, tabulkové číslice, váha 500
     z .graf-cislo) a měří se getComputedTextLength, tedy v jednotkách
     viewBoxu bez ohledu na transformace. Nad odpojeným hostitelem
     (vzorník staví kresbu dřív, než ji vloží) vrací nulu a osa zůstane
     na výchozím okapu. */
  function sirkaPopiskuOsy(host, trida, texty) {
    if (!host || !host.isConnected || !texty || !texty.length) return 0;
    var s = tvor('svg', trida);
    atr(s, { width: 10, height: 10, viewBox: '0 0 10 10', 'aria-hidden': 'true' });
    s.style.position = 'absolute';
    s.style.visibility = 'hidden';
    var nej = 0;
    try {
      host.appendChild(s);
      texty.forEach(function (text) {
        var t = cislovka(tvor('text', 'osa-y'), 'osa');
        t.textContent = String(text);
        s.appendChild(t);
        var w = t.getComputedTextLength();
        if (isFinite(w) && w > nej) nej = w;
      });
    } catch (chyba) { nej = 0; }
    if (s.parentNode) s.parentNode.removeChild(s);
    return nej;
  }

  /* NAD ZNAČKU, A KDYŽ SE NAD NI NEVEJDE, DOVNITŘ POD JEJÍ HRANU.

     Volá se AZ nad vloženou kresbou, protože rozhoduje VELIKOST PÍSMA
     a tu drží grafy.css, ne kreslicí kód. Naměřeno 3. září ve zkušebně:
     složená kresba nemá na .hodnota v grafy.css pravidlo, takže jí
     písmo propadne na výchozích šestnáct bodů SVG, a číslo posazené
     podle dvanáctky se o horní hranu ořízlo. Odhad z konstanty tuhle
     vadu neuvidí, změřená velikost ano.

     Značka si při kreslení zapíše svůj vrchol do data-vrsek (v bodech
     viewBoxu). Nad ním se počítá s verzálkou 0,72 velikosti a pěti body
     vzduchu; uvnitř sedí účaří o 0,95 velikosti pod hranou, tedy tak,
     aby celá verzálka ležela na barvě značky, kde ji drží lem. */
  function usadNad(svg) {
    if (!svg || !svg.isConnected) return;
    var texty = svg.querySelectorAll('text[data-vrsek]');
    for (var i = 0; i < texty.length; i++) {
      var t = texty[i];
      var vrsek = parseFloat(t.getAttribute('data-vrsek'));
      if (!isFinite(vrsek)) continue;
      var fs = parseFloat(getComputedStyle(t).fontSize);
      if (!isFinite(fs) || fs <= 0) fs = 12;
      var nad = (vrsek - 5 - fs * 0.72) >= 0;
      t.setAttribute('y', des(nad ? vrsek - 5 : vrsek + fs * 0.95));
      t.setAttribute('data-usazeni', nad ? 'nad' : 'uvnitr');
    }
  }

  /* PROŘEDĚNÍ POPISKŮ PODLE NAMĚŘENÉ ŠÍŘKY.

     Kolik popisků se na osu vejde, nerozhoduje jejich POČET, ale jejich
     ŠÍŘKA: dvanáct popisků po 22 bodech se vejde tam, kde se čtyři po
     77 bodech nevejdou (obojí naměřeno na čáře ve Výhledu, popisky
     měsíců proti koncové cifře). Bere se proto změřená šířka každého
     z nich a zkouší se krok jedna, dva, tři a dál; když se ani při
     kroku přes půl řady nevejdou dva sousedi, zůstanou jen krajní,
     a když se do sebe pletou i ty, zůstane poslední, tedy dnešek.
     Ostatní z kresby odejdou a jejich číslo zůstává v bublině
     a v aria-label, tedy tam, kde ho nic neořízne.

     VZDUCH 6 BODŮ mezi dvěma popisky: pod ním se dvě čísla čtou jako
     jedno (změřeno na časové ose čáry, kde popisky stojí 45 bodů od
     sebe a nejširší z nich měří 26,7).

     PROŘEĎUJE SE AZ NAD VTĚSNANÝMI POPISKY, nikdy před nimi. Vtěsnání
     krajní popisek POSOUVÁ, takže rozestup naměřený před ním je jiný
     než ten, který nakonec na obrazovce je. Naměřeno 4. září na
     histogramu se šesti pásmy: krajní popisek "20 TO 25" stál kotvou
     uprostřed posledního sloupce, tedy 16,5 bodu za pravou hranou,
     před vtěsnáním od souseda 12 bodů, po vtěsnání mínus 4,4, tedy
     přes sebe. Prořeďování to nemělo jak vidět, protože měřilo dřív.
     Stejná vada byla na každém lichém počtu pásem (3, 5, 7 a 9),
     u sudých se krajní popisek vtěsnávat nemusel a rozestup vyšel.
     Kdo tohle pořadí obrátí, tu vadu vrátí; ubrání popisku naopak
     s ničím nehýbe, takže druhé vtěsnání za proředěním není potřeba.

     Vrací stav pro data-cisla na kořenovém svg, aby dráha grafy.css
     viděla, jestli kresba čísla proředila. */
  function prored(texty, vzduchBodu) {
    var pole = [];
    for (var i = 0; i < texty.length; i++) {
      var cr = texty[i].getBoundingClientRect();
      if (cr.width > 0) pole.push({ el: texty[i], l: cr.left, p: cr.right, h: cr.top, d: cr.bottom });
    }
    if (pole.length < 2) return 'vsechna';
    pole.sort(function (a, b) { return a.l - b.l; });
    var vzduch = (typeof vzduchBodu === 'number') ? vzduchBodu : 6;
    /* SRÁŽKA SE POSUZUJE VE DVOU ROZMĚRECH, ne jen po ose x. Čísla nad
       sloupci stojí každé v jiné výšce, protože sedí na vrcholu svého
       sloupce: naměřeno na složené kresbě, kde se rámečky dvou sousedů
       vodorovně o dva body překrývaly, ale svisle byly 30 bodů od sebe
       a přečíst se daly obě. Vodorovně se proto žádá VZDUCH, svisle
       stačí, aby se rámečky nepřekrývaly aspoň z poloviny výšky: menší
       přesah je horní dotah proti dolnímu a ten se nečte jako srážka. */
    function sedi(vybrane) {
      for (var j = 1; j < vybrane.length; j++) {
        var a = vybrane[j - 1], c = vybrane[j];
        if (c.l - a.p >= vzduch) continue;
        var svisle = Math.min(a.d, c.d) - Math.max(a.h, c.h);
        if (svisle > Math.min(a.d - a.h, c.d - c.h) * 0.5) return false;
      }
      return true;
    }
    var vybrane = null;
    for (var krok = 1; krok <= Math.ceil(pole.length / 2); krok++) {
      var zkouska = pole.filter(function (o, k) { return k % krok === 0; });
      if (sedi(zkouska)) { vybrane = zkouska; break; }
    }
    if (vybrane && vybrane.length === pole.length) return 'vsechna';
    if (!vybrane) {
      var kraje = [pole[0], pole[pole.length - 1]];
      vybrane = sedi(kraje) ? kraje : [pole[pole.length - 1]];
    }
    for (var m = 0; m < pole.length; m++) {
      if (vybrane.indexOf(pole[m]) < 0) pole[m].el.remove();
    }
    return 'prorideno';
  }

  /* ČÍSLO I PRO ODEČÍTAČ OBRAZOVKY.

     Kresba nese role="img" a role img SVÉ POTOMKY SKRYJE: <text>
     uvnitř je pro odečítač součást obrázku, ne text, takže číslo
     nakreslené do kresby po téhle vlně vidí oko, ale odečítač ne.
     Jediné, co odsud odečítač přečte, je aria-label, a ten drží
     volající (o.popis).

     Doplňuje se proto to, co v popisu ještě není: čísla, která kresba
     opravdu nakreslila, ve stejném pořadí a stejným formátem, jakým
     stojí v kresbě. Nic se nevymýšlí a nic se nepřeformulovává; číslo,
     které volající v popisu už má, se nepřidává podruhé. Když kresba
     žádné číslo nenakreslila nebo je popis nese všechna, aria-label se
     nedotkne. */
  function ozvi(svg) {
    if (!svg) return;
    if (svg.querySelector('.cil')) pristupny(svg);
    var stary = svg.getAttribute('aria-label') || '';
    var texty = svg.querySelectorAll('text.graf-cislo');
    var nova = [];
    for (var i = 0; i < texty.length; i++) {
      var x = String(texty[i].textContent || '').trim();
      if (!x) continue;
      if (stary.indexOf(x) >= 0) continue;
      if (nova.indexOf(x) >= 0) continue;
      nova.push(x);
    }
    if (!nova.length) return;
    svg.setAttribute('aria-label', stary ? stary + ': ' + nova.join(', ') : nova.join(', '));
  }

  /* KONCOVÉ ČÍSLO NA KONCI ŘADY.

     Poslední hodnota je to, kvůli čemu se na jiskru kouká: řádek
     seznamu se čte očima, ne prstem, a do 3. září nesla jiskra hodnotu
     jenom v bublině. Píše se sem, a ne dvakrát, protože ji kreslí dvě
     cesty: K.jiskra v tomhle souboru a jiskra roku na Kase
     (preview/moduly/20-penize.js), která staví vlastní svg o týchž
     120 na 18 bodech a jenom si sem sáhne. Dvě kopie tohohle pravidla
     by se rozešly hned, jak by jedna dostala výjimku.

     KRESLÍ SE JEN KDYŽ ZBYDE MÍSTO, a to naměřené, ne odhadnuté: text
     se vloží, změří se jeho šířka a když by zabral víc než TŘETINU
     kresby, zase odejde, protože z jiskry by zbyl proužek. Naměřeno na
     Výhledu 402: jiskra je 120 bodů široká v dráze 113 (měřítko 0,939),
     takže třetina je 40 bodů; "12" měří 14, "1,079,784" 63 a to je nad
     limitem. Číslo tam pak není a hodnotu nese bublina a aria-label,
     jako dosud.

     Stojí na pravém kraji kresby, tedy tam, kde řada končí a kde ji oko
     čte naposled, a o pět bodů nad svým posledním bodem; lem ho drží
     čitelné nad plochou pod čárou.

     VELIKOST SMÍ VOLAJÍCÍ POSLAT, a to prezentačním atributem, tedy
     nejnižší váhou: každé pravidlo v CSS ji přebije bez !important
     a dnoPisma() pod ni stejně nepustí dvanáct bodů na obrazovce.
     Je to pro kresby, na které CSS pravidlo nemá: jiskra roku na Kase
     nese .q-jiskra-radek, kde text dosud nebyl, takže mu propadala
     výchozí šestnáctka SVG a v pásu vysokém 18 bodů měl rámeček 21
     (naměřeno 4. září, přesahoval o 4,3 bodu nahoru). */
  function koncoveCislo(svg, o) {
    if (!svg || !svg.isConnected || !o) return null;
    var sirka = o.sirka, vyska = o.vyska;
    if (!(sirka > 0) || !(vyska > 0)) return null;
    var t = cislovka(tvor('text', 'kon-cifra'), 'konec');
    if (o.velikost > 0) t.setAttribute('font-size', o.velikost);
    atr(t, {
      x: des((o.x > 0) ? o.x : sirka),
      y: des(Math.max(10, Math.min(vyska - 2, (Number(o.y) || 0) - 5))),
      'text-anchor': 'end'
    });
    t.textContent = String(o.text === undefined || o.text === null ? '' : o.text);
    svg.appendChild(t);
    dnoPisma(svg);
    var mer = meritko(svg);
    var sirkaCifry = t.getBoundingClientRect().width;
    if (!(sirkaCifry > 0) || !(mer > 0) || sirkaCifry / mer > sirka / 3) {
      t.remove();
      stavCisel(svg, 'zadna');
      return null;
    }
    neseCislo(t);
    stavCisel(svg, 'vsechna');
    vtesnej(svg);
    ozvi(svg);
    return t;
  }

  /* Stav čísel na kořenovém svg. Dráha, která vlastní grafy.css, z něj
     pozná, jestli kresba vypsala všechna čísla, nebo je proředila. */
  function stavCisel(svg, stav) {
    if (svg) svg.setAttribute('data-cisla', stav || 'vsechna');
  }

  /* Značka, u které číslo stojí. Selektor pro dráhu grafy.css: pod
     číslem se dá sloupec nebo díl ztlumit, aby číslo neleželo na plné
     sytosti. */
  function neseCislo(znacka) {
    if (znacka) znacka.setAttribute('data-nese-cislo', '1');
    return znacka;
  }

  // Pořadové číslo pro id přechodů. Appka je jeden soubor, takže se id
  // v celém dokumentu nesmí opakovat: dva grafy se stejným id přechodu
  // by kreslily oba tím prvním.
  var poradi = 0;
  function noveId(predpona) { poradi++; return 'graf-' + predpona + '-' + poradi; }

  /**
   * SVĚTELNÝ SPÁD PRO TĚLO TVARU. Vlna HLOUBKA, 2. září.
   *
   * Vrací id svislého přechodu (bílá shora, nula uprostřed, břidlice
   * dole), kterým se překreslí TÝŽ tvar, jaký nesou data. Barvu drží
   * CSS přes stop-color (grafy.css, HMOTA DAT), takže se v Noci nemíchá
   * ručně a v Liquid Glass se twin tvar vůbec nekreslí.
   *
   * PROČ TWIN TVAR A NE FILTR. drop-shadow ani box-shadow tady být
   * nesmí: sloupec se stínem má výšku čitelnou dvakrát a druhé čtení
   * lže o pár bodů (viz hlavička SKEUOMORFNÍ REŽIM v grafy.css).
   * Spád kreslený DOVNITŘ tvaru nemění ani jeden bod jeho hranice,
   * takže hmota přibude a čitelnost dat zůstane.
   *
   * PŘECHOD JE BEZBARVÝ. Sloupec akcentu, tuše i stavu dostane týž
   * spád a barvu si nechá svou: jediný akcent zůstává jediný
   * (docs/03-design.md, Barva).
   */
  function spadTela(svg) {
    if (!svg) return null;
    if (svg.__spadId) return svg.__spadId;
    var defs = svg.querySelector('defs');
    if (!defs) { defs = tvor('defs'); svg.insertBefore(defs, svg.firstChild); }
    var id = noveId('spad');
    var lg = tvor('linearGradient');
    atr(lg, { id: id, x1: '0', y1: '0', x2: '0', y2: '1' });
    [['sk-spad-a', '0%'], ['sk-spad-b', '52%'], ['sk-spad-c', '100%']]
      .forEach(function (z) {
        var stop = tvor('stop', z[0]);
        atr(stop, { offset: z[1] });
        lg.appendChild(stop);
      });
    defs.appendChild(lg);
    svg.__spadId = id;
    return id;
  }

  /** Rozměr kresby v bodech. Bere se z tokenů, ne z plochy: tohle je to
      místo, kde se rozhoduje, jestli bude graf na stole stejný jako na
      telefonu. Viz hlavička, bod 1. */
  function rozmer(host, o) {
    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v >= 0 ? v : zaloha;
    }
    return {
      sirka: o.sirka > 0 ? o.sirka : t('--graf-sirka', 240),
      pas: o.pas > 0 ? o.pas : t('--graf-pas', 74),
      zaklad: (typeof o.zaklad === 'number' && o.zaklad >= 0)
        ? o.zaklad : t('--graf-zaklad', 0)
    };
  }

  // ============================================================
  // BUBLINA S HODNOTOU
  //
  // Jedna bublina pro celou appku, ne jedna na graf. Leží v body, tedy
  // mimo .stage, ze dvou důvodů: shoda.js počítá součástky uvnitř
  // plochy a bublina by jí přibyla mezi sloupce, a plovoucí vrstva nad
  // grafem by se ořízla o první předek s overflow hidden, tedy třeba
  // o schránku, ve které roluje mřížka příspěvků.
  // ============================================================

  var bublina = null, popisEl = null, hodnotyEl = null, znackyEl = null;
  var hlasGrafu = null;

  // Jeden živý výstup pro vybraný bod. aria-label obrázku popisuje
  // celek; dosud byla aktuální hodnota pro čtečku aria-hidden.
  function oznamBod(text) {
    if (!hlasGrafu) {
      hlasGrafu = document.createElement('div');
      hlasGrafu.className = 'graf-hlas';
      hlasGrafu.setAttribute('role', 'status');
      hlasGrafu.setAttribute('aria-live', 'polite');
      hlasGrafu.setAttribute('aria-atomic', 'true');
      document.body.appendChild(hlasGrafu);
    }
    hlasGrafu.textContent = text;
  }
  var mirim = null;     // { host, cil }
  var zajato = null;    // pás, který při dotyku drží ukazatel
  var ram = 0, posledni = null;
  // Strana, na které bublina stála naposledy (vlevo nebo vpravo od
  // ukazatele), kvůli překlopení u kraje; a časovač zpožděného zavření
  // pro mřížku (bklit heatmap hideDelay 120 ms).
  var stranaBubliny = 0, casovacSchovani = 0;

  function uzel() {
    if (bublina) return bublina;
    bublina = document.createElement('div');
    bublina.className = 'graf-bublina';
    // Pro odečítač je bublina opis toho, co pás říká svým aria-label.
    // Číst obojí znamená slyšet tutéž větu dvakrát.
    bublina.setAttribute('aria-hidden', 'true');
    popisEl = document.createElement('b');
    hodnotyEl = document.createElement('span');
    hodnotyEl.className = 'hodnoty';
    bublina.appendChild(popisEl);
    bublina.appendChild(hodnotyEl);
    // Blok značek událostí (bklit tooltip: nejvýš dvě značky s nadpisem
    // a popisem), naplní se jen když cíl nese data-znacky.
    znackyEl = document.createElement('span');
    znackyEl.className = 'znacky';
    znackyEl.hidden = true;
    bublina.appendChild(znackyEl);
    document.body.appendChild(bublina);
    return bublina;
  }

  /**
   * Text bubliny na popisek a hodnoty.
   *
   * Dohoda: data-bublina nese řádky oddělené znakem nového řádku
   * a první z nich je popisek. Titulek z modulu žádný nemá, tak se dělí
   * na první čárce, protože přesně tak jsou všechny titulky v appce
   * psané: "August, 43,773 Kč", "week from Aug 12, 3 commits".
   */
  function rozdel(text) {
    var radky = String(text).split('\n');
    if (radky.length > 1) return { popis: radky[0], hodnoty: radky.slice(1) };
    var i = text.indexOf(', ');
    if (i > 0) return { popis: text.slice(0, i), hodnoty: [text.slice(i + 2)] };
    return { popis: '', hodnoty: [text] };
  }

  /**
   * @param text   řádky bubliny, viz rozdel()
   * @param tecky  třídy teček po řádcích, mezerou oddělené ("r0 r1"),
   *               z data-tecky cíle; řádek bez třídy tečku nedostane.
   *               bklit tooltip-content.tsx: tečka 10 bodů v barvě řady
   *               před popiskem, hodnota tabulkově vpravo.
   * @param znacky "nadpis\tpopis|nadpis\tpopis" z data-znacky cíle
   */
  function napln(text, tecky, znacky) {
    var t = rozdel(text);
    uzel();
    popisEl.textContent = t.popis;
    popisEl.hidden = !t.popis;
    hodnotyEl.textContent = '';
    var tridy = tecky ? String(tecky).split(' ') : [];
    t.hodnoty.forEach(function (r, i) {
      var s = document.createElement('span');
      if (tridy[i] && tridy[i] !== '-') {
        var tecka = document.createElement('i');
        tecka.className = 'tecka ' + tridy[i];
        s.appendChild(tecka);
        // "Jméno 12,000 Kč": jméno vlevo tlumeně, hodnota vpravo tabulkově.
        // Dělí se na poslední mezeře před číslem, aby "Balance, committed
        // 12,000 Kč" nechalo jednotku u čísla.
        var m = r.match(/^(.*?)(\s+)(-?[\d][\d,.\s]*\s*[^\s\d]*)$/);
        if (m && m[1]) {
          var jm = document.createElement('em');
          jm.textContent = m[1];
          var h = document.createElement('b');
          h.textContent = m[3];
          s.appendChild(jm);
          s.appendChild(h);
        } else {
          s.appendChild(document.createTextNode(r));
        }
      } else {
        s.textContent = r;
      }
      hodnotyEl.appendChild(s);
    });
    znackyEl.textContent = '';
    var zn = znacky ? String(znacky).split('|').slice(0, 2) : [];
    znackyEl.hidden = !zn.length;
    zn.forEach(function (z) {
      var kus = z.split('\t');
      var b = document.createElement('b');
      b.textContent = kus[0] || '';
      znackyEl.appendChild(b);
      if (kus[1]) {
        var p = document.createElement('span');
        p.textContent = kus[1];
        znackyEl.appendChild(p);
      }
    });
  }

  /**
   * Kam bublinu postavit.
   *
   * STŘEDEM NAD prstem, vlna 8: bublina patří svému bodu, takže nad ním
   * stojí na středové ose a nesjíždí do boku, kde by překrývala
   * sousední sloupec nebo samotný bod, ke kterému patří. Svisle platí
   * staré pravidlo: nad ukazatel, ne pod něj, protože pod prstem leží
   * ruka a ta by bublinu zakryla celou. Když se nahoru nevejde,
   * překlopí se dolů. Vodorovně se jen drží uvnitř okna o OKRAJ:
   * raději posunuté než přetéct (Recharts, getTooltipTranslateXY).
   */
  var polohaBubliny = 0;
  function umisti(x, y) {
    var poradi = ++polohaBubliny;
    var r = bublina.getBoundingClientRect();
    /* KRUH SE NEZAKRÝVÁ VLASTNÍ BUBLINOU, 2. září, opravář dráhy
       kresby (nález N12).

       Kruhová kresba se trefuje i UVNITŘ díry (najdiVKruhu: prst má
       šířku a mířit na dvanáctibodový oblouk je zkouška přesnosti),
       takže ukazatel běžně stojí uprostřed kresby a bublina nad ním
       ležela na kresbě samé. Naměřeno na Kase 402 v kůži plochy:
       prstenec 168 na 168 bodů na [117, 332], bublina 137 na 47 na
       [133, 359], tedy překryv 6 450 bodů čtverečních, 23 procent
       kresby, a to přesně přes horní oblouk a číslo ve středu, které
       bublina popisuje. Na Boardu 402 týž případ, 15 procent.

       Kotva se proto u kruhů nebere z ukazatele, ale z OBRYSU: nad
       kresbu, a když se nad ni nevejde, pod ni. Pásové kresby si
       kotvu z ukazatele nechávají: tam bublina stojí nad sloupcem,
       kterému patří, a ten je vysoký, ne kruhový. Po opravě je
       překryv nula na 402 i na 1440.

       Vodorovně zůstává střed kresby, ne prstu: bublina, která by
       u kruhu jezdila do stran s prstem, by se hýbala i tehdy, když
       se pod prstem nemění díl. */
    var hostKruhu = null;
    if (mirim && mirim.host && mirim.host.isConnected) {
      var z = zpusob(mirim.host);
      if (z === 'kruh' || z === 'kruhy') hostKruhu = mirim.host;
    }
    if (hostKruhu) {
      var hr = hostKruhu.getBoundingClientRect();
      x = hr.left + hr.width / 2;
      // y je poloha UKAZATELE, ze které se níž počítá ly = y minus
      // výška minus odstup; dosazuje se proto tak, aby z ní vyšla
      // horní hrana kresby, respektive dolní. Doraz ke krajům okna
      // obstará tentýž kód níž, tady se nekopíruje.
      var nad = hr.top - r.height - ODSTUP;
      y = (nad >= OKRAJ) ? hr.top : hr.bottom + r.height + ODSTUP * 2;
    }
    // Floating UI DOM 1.8.0 positions the shared tooltip against the
    // viewport. A sequence guard discards stale pointer calculations.
    var floating = window.FloatingUIDOM;
    if (floating && typeof floating.computePosition === 'function') {
      var reference = hostKruhu || {
        getBoundingClientRect: function () {
          return { x: x, y: y, top: y, bottom: y, left: x, right: x, width: 0, height: 0 };
        }
      };
      floating.computePosition(reference, bublina, {
        strategy: 'fixed', placement: 'top',
        middleware: [floating.offset(ODSTUP), floating.flip({ padding: OKRAJ }),
          floating.shift({ padding: OKRAJ, crossAxis: true })]
      }).then(function (pozice) {
        if (poradi !== polohaBubliny || !bublina) return;
        bublina.style.transform = 'translate(' + Math.round(pozice.x) + 'px, ' + Math.round(pozice.y) + 'px)';
        bublina.dataset.placement = pozice.placement;
      }).catch(function () {});
    }
    var lx = x - r.width / 2;
    if (lx + r.width > window.innerWidth - OKRAJ) {
      lx = window.innerWidth - OKRAJ - r.width;
    }
    if (lx < OKRAJ) lx = OKRAJ;
    var ly = y - r.height - ODSTUP;
    if (ly < OKRAJ) ly = y + ODSTUP * 2;
    if (ly + r.height > window.innerHeight - OKRAJ) {
      ly = Math.max(OKRAJ, window.innerHeight - OKRAJ - r.height);
    }
    // PŘEKLOPENÍ U KRAJE (bklit tooltip-box.tsx: při změně strany panel
    // naskočí scale 0,85 na 1 s posunem 20 bodů, pružina 300/25, tady
    // 250 ms --pruzina-karta v grafy.css). Strana je znaménko posunu
    // od ukazatele: bublina doražená ke kraji stojí od prstu na jednu
    // stranu a když ho přejede, přeskočí na druhou. Bez animace by
    // skok o šířku bubliny vypadal jako chyba.
    var strana = (lx + r.width / 2 < x - 1) ? -1 : (lx + r.width / 2 > x + 1 ? 1 : 0);
    if (!snizenyPohyb() && strana && stranaBubliny && strana !== stranaBubliny && bublina.classList.contains('je')) {
      bublina.classList.remove('preklop');
      void bublina.offsetWidth;
      bublina.classList.add('preklop');
    }
    if (strana) stranaBubliny = strana;
    bublina.style.transform = 'translate(' + Math.round(lx) + 'px, ' + Math.round(ly) + 'px)';
  }

  // ------------------------------------------------------------
  // KŘÍŽ, tedy svislá stopa pod aktivním dnem
  //
  // Jeden prvek pro celou appku, v body vedle bubliny. Pás sloupců a
  // řada týdnů jsou cizí kresby, takže do nich uzel vložit nelze (bod 2
  // hlavičky) a vlastní stopa každé kresby zvlášť by znamenala tolik
  // implementací, kolik je typů. Stav je proto jeden: mirim níž. Z něj
  // se kreslí bublina i stopa; na dotyk i na myš jede totéž volání,
  // protože obě události končí ve stejném zpracuj().
  //
  // Uzel leží v body ze stejného důvodu jako bublina: shoda.js počítá
  // součástky uvnitř pásu selektorem .bars > * a vrstva nad grafem by
  // se ořízla o první předek s overflow hidden.
  // ------------------------------------------------------------

  var kriz = null;

  function krizUzel() {
    if (kriz) return kriz;
    kriz = document.createElement('div');
    kriz.className = 'kresba-kriz';
    kriz.setAttribute('aria-hidden', 'true');
    document.body.appendChild(kriz);
    return kriz;
  }

  function skryjKriz() {
    if (kriz) kriz.classList.remove('je');
  }

  /** Kam stopu postavit. Osová kresba (pás, jiskra, čára, plocha) se
      chytá po ose x, takže stopa patří na aktivní den a jede se snímkem
      po sloupcích. Mřížka se chytá ve dvou rozměrech a prstenec po úhlu;
      svislá přímka by tam lhala o tom, co ukazuje, tak se tam nekreslí
      vůbec. Zvýraznění buňky a dílu prstence zůstává jak bylo. */
  function aktualizujKriz(host, cil) {
    if (zpusob(host) !== 'osa' || host.classList.contains('merak')) { skryjKriz(); return; }
    var hr = host.getBoundingClientRect();
    if (!hr.width || !hr.height) { skryjKriz(); return; }
    var x, meritko = 1, dx = NaN;
    if (host.classList.contains('kresba')) {
      // Kresba si nese x aktivního dne v jednotce viewBoxu (data-x) a
      // ta se rovná bodu CSS jen dokud kresbu nikdo nezmenší; měřítko
      // se proto spočítá, ne předpokládá.
      dx = parseFloat(cil.getAttribute('data-x'));
      var vb = host.viewBox && host.viewBox.baseVal;
      meritko = (vb && vb.width > 0) ? hr.width / vb.width : 1;
      x = hr.left + (isFinite(dx) ? dx * meritko : hr.width / 2);
    } else {
      // Pás a jiskra: jejich sloupec JE pozice, stačí střed.
      var cr = cil.getBoundingClientRect();
      x = cr.left + cr.width / 2;
    }
    var k = krizUzel();
    var vyska = Math.round(hr.height) + 'px';
    if (k.style.height !== vyska) k.style.height = vyska;
    // Půlbod doleva: stopa je široká jeden bod a má stát NA x, ne za ním.
    k.style.transform = 'translate(' + (Math.round(x) - 0.5) + 'px, ' +
      Math.round(hr.top) + 'px)';
    k.classList.add('je');
    aktualizujPilulku(host, cil, x, hr);
    if (isFinite(dx)) bledniPopisky(host, dx);
  }

  // ------------------------------------------------------------
  // PILULKA DATA POD OSOU (bklit tooltip/date-ticker.tsx: číslo se točí
  // jako válec, den a měsíc zvlášť, pružina 400/35, položka 24 bodů).
  // Leží v body jako kříž, ne v pásu: shoda.js počítá .bars > *. Text
  // bere z data-pilulka cíle ("Aug|15" nebo "Aug"); cíl bez něj pilulku
  // nemá a nic se nekreslí. Válec je overflow hidden 22 bodů, nový kus
  // přijíždí zdola a starý odjíždí nahoru za --t-pruzina-pilulka.
  // ------------------------------------------------------------
  var pilulka = null;

  function pilulkaUzel() {
    if (pilulka) return pilulka;
    pilulka = document.createElement('div');
    pilulka.className = 'graf-pilulka';
    pilulka.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pilulka);
    return pilulka;
  }

  function skryjPilulku() {
    if (pilulka) pilulka.classList.remove('je');
  }

  function otocValec(valec, text) {
    // Pointer updates can arrive faster than the 250ms transition.
    // One persistent node bounds DOM size even after thousands of moves.
    var kus = valec.firstElementChild;
    if (!kus) {
      kus = document.createElement('span');
      kus.className = 'kus';
      valec.appendChild(kus);
    }
    while (valec.children.length > 1) valec.removeChild(valec.lastElementChild);
    if (kus.textContent !== text) kus.textContent = text;
  }

  function aktualizujPilulku(host, cil, x, hr) {
    var text = cil.getAttribute('data-pilulka');
    if (!text) { skryjPilulku(); return; }
    var p = pilulkaUzel();
    var kusy = text.split('|');
    while (p.children.length > kusy.length) p.removeChild(p.lastChild);
    kusy.forEach(function (k, i) {
      var valec = p.children[i];
      if (!valec) {
        valec = document.createElement('span');
        valec.className = 'valec';
        p.appendChild(valec);
      }
      otocValec(valec, k);
    });
    // Pod základnu stupnice: kresba nese --graf-zaklad v datech svg
    // (data-zaklad), pás v tokenu. Bez něj dolní hrana hostitele.
    var zaklad = parseFloat(cil.getAttribute('data-zaklad-y'));
    var y = isFinite(zaklad) ? hr.top + zaklad + 2 : hr.bottom - 22;
    var znovu = !p.classList.contains('je');
    p.style.transform = 'translate(' + Math.round(x) + 'px, ' + Math.round(y) + 'px)';
    if (znovu) void p.offsetWidth;
    p.classList.add('je');
  }

  /** Popisky osy kolem pilulky blednou (bklit x-axis.tsx fadeRadius):
      pilulka říká totéž, co popisek pod ní, a dvě data přes sebe jsou
      hůř čitelná než jedno. Jen na kresbě s data-x; pás má popisky
      v uzlech sloupců a ty se nesmí měnit. */
  function bledniPopisky(host, x) {
    var texty = host.querySelectorAll('text.popisek');
    for (var i = 0; i < texty.length; i++) {
      var tx = parseFloat(texty[i].getAttribute('data-x') || texty[i].getAttribute('x'));
      var d = Math.abs(tx - x);
      var o = d < BLEDNUTI_OD ? 0 : (d < BLEDNUTI_DO ? (d - BLEDNUTI_OD) / (BLEDNUTI_DO - BLEDNUTI_OD) : 1);
      texty[i].style.opacity = o < 1 ? String(Math.round(o * 100) / 100) : '';
    }
  }

  function vratPopisky(host) {
    if (!host || !host.querySelectorAll) return;
    var texty = host.querySelectorAll('text.popisek');
    for (var i = 0; i < texty.length; i++) texty[i].style.opacity = '';
  }

  /** Legenda, která patří k hostiteli: buď ji kresba zapsala do
      host.__legenda (cara, prstenec, hustota, K.legenda(host)), nebo
      stojí vedle hostitele jako sourozenec (.legenda mřížky GitHubu
      a Home, kterou skládá 72-github.js). */
  function legendaHosta(host) {
    if (!host) return null;
    if (host.__legenda && host.__legenda.isConnected) return host.__legenda;
    var obal = host.parentElement;
    for (var k = 0; k < 2 && obal; k++, obal = obal.parentElement) {
      var l = obal.querySelector('.graf-legenda, .legenda');
      if (l && !l.contains(host)) return l;
    }
    return null;
  }

  /** Stupeň hustoty z třídy buňky (u0 az u4), nebo -1. */
  function stupenBunky(cil) {
    var m = cil && cil.getAttribute ? /(?:^|\s)u([0-4])(?:\s|$)/.exec(cil.getAttribute('class') || '') : null;
    return m ? Number(m[1]) : -1;
  }

  /** Souhra s legendou při mirim (bklit chart-legend-hover.tsx,
      heatmap-legend.tsx): kus téhož indexu nebo stupně dostane .je,
      legenda .nekdo a ostatní kusy klesnou (grafy.css). */
  function zvyrazniLegendu(host, cil) {
    var l = legendaHosta(host);
    if (!l) return;
    var kusy = l.querySelectorAll('.kus');
    var idx = cil.getAttribute('data-index');
    var stupen = stupenBunky(cil);
    var nekdo = false;
    for (var i = 0; i < kusy.length; i++) {
      var k = kusy[i];
      var je = (idx !== null && k.getAttribute('data-index') === idx) ||
        (stupen >= 0 && (k.getAttribute('data-stupen') === String(stupen) ||
          (!k.hasAttribute('data-stupen') && !k.hasAttribute('data-index') && i === stupen)));
      k.classList.toggle('je', je);
      if (je) nekdo = true;
    }
    l.classList.toggle('nekdo', nekdo);
    host.__legendaZvyraznena = l;
  }

  function odznacLegendu(host) {
    var l = (host && host.__legendaZvyraznena) || legendaHosta(host);
    if (!l) return;
    l.classList.remove('nekdo');
    var kusy = l.querySelectorAll('.kus.je');
    for (var i = 0; i < kusy.length; i++) kusy[i].classList.remove('je');
    if (host) host.__legendaZvyraznena = null;
  }

  function odznac() {
    if (mirim && mirim.cil) {
      mirim.cil.classList.remove('mirim');
      var h = mirim.host;
      if (h) {
        h.classList.remove('mirim-nekdo');
        // Stupeň, který zvýraznila legenda, a strana bubliny odcházejí
        // s cílem; hostitel se nesmí vracet do stavu, který nikdo nezrušil.
        //
        // 2. září, opravář: přes classList, ne přes className. Hostitel
        // kresby je od druhé vlny často <svg> (na Kase 2 z 16), a tam je
        // className typu SVGAnimatedString, tedy jen ke čtení: zápis
        // v nestriktním souboru TIŠE propadne. Naměřeno sondou nad
        // sestavenou appkou: svg s class "kresba stupen-2" má po zápisu
        // className = "kresba" pořád "kresba stupen-2", tedy stupeň
        // z legendy na svg hostiteli nikdo nesmazal a zůstával na něm
        // i po odjetí prstu. classList na SVG funguje v obou směrech.
        for (var st = 0; st <= 4; st++) h.classList.remove('stupen-' + st);
        h.classList.remove('mirim-nekdo');
        vratPopisky(h);
        odznacLegendu(h);
        if (typeof h.__odznac === 'function') { try { h.__odznac(mirim.cil); } catch (e) { /* kresba bez háčku */ } }
      }
    }
    mirim = null;
    kdeBylCil = null;
    stranaBubliny = 0;
  }

  function schovej() {
    if (casovacSchovani) { clearTimeout(casovacSchovani); casovacSchovani = 0; }
    odznac();
    skryjKriz();
    skryjPilulku();
    if (bublina) bublina.classList.remove('je', 'preklop');
    if (hlasGrafu) hlasGrafu.textContent = '';
  }

  /** Zavření se zpožděním 120 ms pro plošné kresby (bklit heatmap
      hideDelay): prst přejíždějící mezi buňkami by jinak bublinu
      zhasl a rozsvítil na každé mezeře. Kdo mezitím trefí novou
      buňku, časovač zruší. */
  function schovejPozdeji(host) {
    if (!host || zpusob(host) !== 'plocha') { schovej(); return; }
    if (casovacSchovani) return;
    casovacSchovani = setTimeout(function () { casovacSchovani = 0; schovej(); }, 120);
  }

  /**
   * VÝŠKA HLAVY SLOUPCE PRO UKAZATEL, 2. září, opravář dráhy kresby
   * (návrh O5 od stavitele grafy).
   *
   * grafy.css má u .graf .bars .bar.mirim::before napsáno, že posun
   * ukazatele počítá z vlastnosti --v a že ji zapisuje 05-graf.js
   * v osad(). Nezapisoval ji nikdo: grep přes celý preview vrátil
   * jediné setProperty('--v') a to je vlna v kokonut.js. Ukazatel
   * proto u všech cizích pásů stál na základně, protože
   * translateY(calc(minus 1 krát var(--v, 0%) ...)) počítal s nulou;
   * naměřeno na GitHubu 402: sloupec s díly 24 % měl --v prázdné
   * u všech dvanácti sloupců a ukazatel se nehnul o jediný bod
   * (má vyjet o 0,24 krát 54 = 13,0 bodu).
   *
   * PROČ TADY A NE V osad(). Zkoušeno v 05-graf.js, změřeno, vráceno:
   * osad() běží při stavbě pásu a pás appka staví dřív, než se do něj
   * sázejí procenta (72-github.js volá osad na hotovou kostru a výšky
   * píše až v cyklu za ní), takže první průchod čte prázdno; průchod
   * ve snímku (requestAnimationFrame) pak sice čísla vidí, ale ten
   * pás už na obrazovce není ten, který obchůzka měří, a naměřeno
   * bylo pořád prázdné --v. Hover je jediný okamžik, kdy se hodnota
   * doopravdy potřebuje a kdy je jistě aktuální: čte se z INLINE
   * výšek dílů (moduly je píšou v procentech), takže se nevynutí
   * přepočet rozvržení, a jen na tom jednom sloupci, na kterém stojí
   * prst, ne na dvanácti.
   */
  function hlavaSloupce(cil) {
    if (!cil || !cil.classList || !cil.classList.contains('bar')) return;
    var dily = cil.querySelectorAll ? cil.querySelectorAll('i') : [];
    var soucet = 0;
    for (var i = 0; i < dily.length; i++) {
      var v = dily[i].style ? dily[i].style.height : '';
      // Co není procento, se přeskočí: pás v bodech by z parseFloat
      // udělal procenta a ukazatel by odletěl mimo kresbu.
      if (!v || v.charAt(v.length - 1) !== '%') continue;
      var c = parseFloat(v);
      if (isFinite(c) && c > 0) soucet += c;
    }
    if (!soucet) return;
    /* BEZ JEDNOTKY, ne v procentech. Pravidlo v grafy.css počítá
       calc(minus 1 krát var(--v) krát 0,01 krát (pás minus základna)),
       a procento krát pixel není platný součin: naměřeno s "75.0%"
       computed transform "matrix(1, 0, 0, 1, 0, 0)", tedy posun nula
       bodů, protože celá deklarace vyšla neplatná. S holým číslem
       vyjde minus 36 bodů na pásu 48 (75 procent ze 48). Táž oprava
       je proto i u záložní hodnoty v grafy.css: var(--v, 0), ne 0%. */
    var z = Math.max(0, Math.min(100, soucet)).toFixed(1);
    if (cil.style.getPropertyValue('--v') !== z) cil.style.setProperty('--v', z);
  }

  function ukazBublinu(host, cil, text, x, y) {
    uzel();
    if (casovacSchovani) { clearTimeout(casovacSchovani); casovacSchovani = 0; }
    if (!mirim || mirim.cil !== cil) {
      odznac();
      cil.classList.add('mirim');
      // Ukazatel na hlavě sloupce potřebuje výšku, viz hlavaSloupce.
      hlavaSloupce(cil);
      // Ztlumení sousedů je třída na hostiteli, ne styl na každém
      // sousedovi: jedna změna DOM, zbytek udělá CSS. Stupeň buňky
      // hustoty jde na hostitele taky (souhra s legendou oběma směry).
      host.classList.add('mirim-nekdo');
      var st = stupenBunky(cil);
      if (st >= 0) host.classList.add('stupen-' + st);
      mirim = { host: host, cil: cil, text: text };
      var r0 = cil.getBoundingClientRect();
      kdeBylCil = { top: r0.top, left: r0.left };
      napln(text, cil.getAttribute('data-tecky'), cil.getAttribute('data-znacky'));
      zvyrazniLegendu(host, cil);
      if (typeof host.__mirim === 'function') { try { host.__mirim(cil); } catch (e) { /* kresba bez háčku */ } }
    }
    if (mirim.text !== text) {
      napln(text, cil.getAttribute('data-tecky'), cil.getAttribute('data-znacky'));
      mirim.text = text;
    }
    var znovu = !bublina.classList.contains('je');
    umisti(x, y);
    if (znovu) {
      // Bublina jede za prstem přechodem posunu, ale při PRVNÍM otevření
      // by přiletěla z místa, kde stála naposledy, tedy klidně přes celý
      // displej. Přečtení rozměru vynutí přepočet, takže se nová poloha
      // stane výchozí a přechod začne až od druhého pohybu.
      void bublina.offsetWidth;
    }
    bublina.classList.add('je');
    // Kříž jede ze stejného stavu jako bublina, tedy i ve stejném snímku:
    // jeden mirim, dva výstupy. Kdyby měl vlastní cestu, začaly by se
    // rozhodovat o aktivním dni dvakrát.
    aktualizujKriz(host, cil);
  }

  // ------------------------------------------------------------
  // Kdo je cíl
  // ------------------------------------------------------------

  /** Jak se v téhle kresbě hledá cíl. Pás a čára mají osu, tedy hledá
      se nejbližší sloupec po ose x, ať prst míří nad graf nebo pod něj
      (Recharts tomu říká tooltipEventType axis). Mřížka je plocha, tam
      se hledá ve dvou rozměrech. Prstenec se netrefuje počítáním, ale
      přímo: díl je tlustý oblouk a prst na něm buď leží, nebo ne. */
  function zpusob(host) {
    // Kresby z kresby.js si způsob nesou v data-kresba; kdo ho nemá,
    // je stará kresba odsud nebo cizí pás a jede po třídách.
    var druh = host.getAttribute ? host.getAttribute('data-kresba') : '';
    if (druh === 'slunce' || druh === 'prstence') return 'kruhy';
    if (druh === 'rozptyl' || druh === 'pavucina') return 'bod';
    if (druh === 'tok') return 'tah';
    if (host.classList.contains('faze-pruhy')) return 'plocha';
    if (host.classList.contains('prstenec')) return 'kruh';
    if (host.classList.contains('mrizka') || host.classList.contains('hustota')) return 'plocha';
    return 'osa';
  }

  function cile(host) {
    if (!host) return [];
    if (host.classList.contains('mrizka') || host.classList.contains('hustota')) {
      return [].slice.call(host.querySelectorAll('rect:not(.oddelovac)'));
    }
    if (host.classList.contains('kresba')) {
      return [].slice.call(host.querySelectorAll('.cil'));
    }
    return [].slice.call(host.children);
  }

  /** Střed kresby v okně a poloměr, ve kterém se měří (kruhové
      kresby jsou čtvercové, tak stačí půl šířky). */
  function stredHosta(host) {
    var r = host.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2,
      meritko: (host.viewBox && host.viewBox.baseVal && host.viewBox.baseVal.width > 0)
        ? r.width / host.viewBox.baseVal.width : 1 };
  }

  /**
   * Díl podle POLOMĚRU I ÚHLU (slunce, prstence z kresby.js). Díl si
   * nese data-r0 a data-r1 (poloměry v jednotce viewBoxu) a data-od,
   * data-do (zlomek obvodu od dvanácti hodin). Prst se hledá zvenku
   * dovnitř: vnější prstenec je užší cíl, a když prst leží v mezeře
   * mezi dvěma, bere se ten, ke kterému má blíž (rezerva 4 body).
   */
  function najdiVPrstencich(host, x, y) {
    var s = stredHosta(host);
    var dx = x - s.x, dy = y - s.y;
    var vzd = Math.sqrt(dx * dx + dy * dy) / s.meritko;
    var f = ((Math.atan2(dy, dx) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    var vse = cile(host), nej = null, nejD = Infinity;
    for (var i = 0; i < vse.length; i++) {
      var c = vse[i];
      var od = parseFloat(c.getAttribute('data-od')), doo = parseFloat(c.getAttribute('data-do'));
      var r0 = parseFloat(c.getAttribute('data-r0')), r1 = parseFloat(c.getAttribute('data-r1'));
      if (!isFinite(od) || !isFinite(doo) || !isFinite(r0) || !isFinite(r1)) continue;
      // Díl přes celý kruh (kořen slunce po vrtání) má od 0 a do 1.
      var vUhlu = (doo - od >= 0.999) || (f >= od && f < doo);
      if (!vUhlu) continue;
      var d = vzd < r0 ? r0 - vzd : (vzd > r1 ? vzd - r1 : 0);
      if (d < nejD) { nejD = d; nej = c; }
    }
    return nejD <= 4 ? nej : null;
  }

  /** Nejbližší bod v poloměru POLOMER_BODU (rozptyl, pavučina). Bod si
      nese data-cx a data-cy v jednotce viewBoxu. */
  function najdiNejblizsi(host, x, y) {
    var s = stredHosta(host);
    var hr = host.getBoundingClientRect();
    var vse = cile(host), nej = null, nejD = Infinity;
    for (var i = 0; i < vse.length; i++) {
      var cx = parseFloat(vse[i].getAttribute('data-cx')), cy = parseFloat(vse[i].getAttribute('data-cy'));
      if (!isFinite(cx) || !isFinite(cy)) continue;
      var dx = hr.left + cx * s.meritko - x, dy = hr.top + cy * s.meritko - y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < nejD) { nejD = d; nej = vse[i]; }
    }
    return nejD <= POLOMER_BODU ? nej : null;
  }

  /** Stuha nebo uzel toku. Stuha je cesta s tahem, takže se ptá
      prohlížeče isPointInStroke v souřadnicích SVG; uzel je obdélník
      a stačí rámeček. Uzly první: stuha pod uzlem patří uzlu. */
  function najdiVTahu(host, x, y) {
    var vse = cile(host);
    var pt = null;
    try {
      pt = host.createSVGPoint();
      pt.x = x; pt.y = y;
      var m = host.getScreenCTM();
      if (m) pt = pt.matrixTransform(m.inverse());
    } catch (e) { pt = null; }
    for (var i = 0; i < vse.length; i++) {
      var c = vse[i];
      if (c.tagName && c.tagName.toLowerCase() === 'rect') {
        var r = c.getBoundingClientRect();
        if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top && y <= r.bottom) return c;
      }
    }
    if (!pt) return null;
    for (var j = 0; j < vse.length; j++) {
      var p = vse[j];
      if (typeof p.isPointInStroke === 'function') {
        try { if (p.isPointInStroke(pt)) return p; } catch (e) { /* cesta bez tahu */ }
      }
    }
    return null;
  }

  /**
   * Který díl prstence leží pod prstem.
   *
   * Ne obdélníkem dílu: oblouk má obdélník přes půl kruhu a jeho střed
   * padne doprostřed díry. Počítá se ÚHEL od dvanácti hodin po směru
   * hodin, tedy tatáž soustava, ve které se prstenec kreslí, a díl si
   * svůj výsek nese v data-od a data-do jako zlomek obvodu.
   *
   * Uvnitř díry se počítá taky, a je to schválně: prst má šířku a mířit
   * na dvanáctibodový oblouk je zbytečná zkouška přesnosti. Zvenku se
   * dává osm bodů rezervy, dál už je to ťuknutí vedle.
   */
  function najdiVKruhu(host, x, y) {
    var r = host.getBoundingClientRect();
    var sx = r.left + r.width / 2, sy = r.top + r.height / 2;
    var dx = x - sx, dy = y - sy;
    if (Math.sqrt(dx * dx + dy * dy) > r.width / 2 + 8) return null;
    var f = ((Math.atan2(dy, dx) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    var vse = cile(host);
    for (var i = 0; i < vse.length; i++) {
      var od = parseFloat(vse[i].getAttribute('data-od'));
      var doo = parseFloat(vse[i].getAttribute('data-do'));
      if (isFinite(od) && isFinite(doo) && f >= od && f < doo) return vse[i];
    }
    return null;
  }

  function najdi(host, x, y) {
    var z = zpusob(host);
    if (z === 'kruh') return najdiVKruhu(host, x, y);
    if (z === 'kruhy') return najdiVPrstencich(host, x, y);
    if (z === 'bod') return najdiNejblizsi(host, x, y);
    if (z === 'tah') return najdiVTahu(host, x, y);
    var vse = cile(host);
    var nej = null, nejD = Infinity;
    for (var i = 0; i < vse.length; i++) {
      var r = vse[i].getBoundingClientRect();
      if (!r.width && !r.height) continue;
      var sx = r.left + r.width / 2;
      var sy = r.top + r.height / 2;
      var d = (z === 'plocha') ? Math.abs(x - sx) + Math.abs(y - sy) : Math.abs(x - sx);
      if (d < nejD) { nejD = d; nej = vse[i]; }
    }
    return nej;
  }

  /**
   * Popis cíle.
   *
   * Titulek se STĚHUJE do data-bublina a z prvku mizí. Nativní bublina
   * prohlížeče se ukazuje jen myší, jede s vlastním zpožděním a vypadá
   * jako systém, ne jako appka; dvě bubliny vedle sebe jsou horší než
   * jedna. Modul si titulek při dalším překreslení nasadí znovu (píše
   * ho podmíněně, takže mu to nic nestojí) a tohle ho zase sebere.
   */
  function textCile(host, cil) {
    // Modul při obnově přepisuje title, stará bublina nesmí přežít nová data.
    var aktualni = cil.getAttribute('title');
    if (aktualni) {
      cil.setAttribute('data-bublina', aktualni);
      cil.removeAttribute('title');
    }
    var t = cil.getAttribute('data-bublina');
    if (!t) {
      var titulek = cil.getAttribute('title');
      if (titulek) {
        cil.setAttribute('data-bublina', titulek);
        cil.removeAttribute('title');
        t = titulek;
      }
    }
    if (!t && host.classList.contains('mrizka')) t = textBunky(host, cil);
    return t || '';
  }

  /**
   * Popis buňky mřížky příspěvků.
   *
   * Mřížku skládá 72-github.js jedním řetězcem do SVG a čísla do ní
   * nepíše, takže se musí dohledat v datech. Pořadí buňky je pořadí dne
   * v poli pocty[]: mrizkaSvg jede jedním cyklem od nuly a žádný den
   * nevynechává. Když se pořadí nesejde s délkou pole, nekreslí se nic,
   * protože bublina, která hádá, je horší než žádná.
   *
   * Až GitHub přejde na hustotu() níž, tenhle dohledávač může odejít:
   * hustota si data-bublina píše sama a nic nedohledává.
   */
  function textBunky(host, rect) {
    var d = D();
    var s = (d && d.db) ? d.db.github : null;
    if (!s || !Array.isArray(s.pocty) || !s.od) return '';
    var vse = cile(host);
    var i = vse.indexOf(rect);
    if (i < 0 || i >= s.pocty.length) return '';
    var zacatek = d.zDne(s.od);
    if (!zacatek || isNaN(zacatek.getTime())) return '';
    var den = new Date(zacatek.getTime() + i * 86400000);
    var n = s.pocty[i] || 0;
    return d.datumKratce(iso(den)) + '\n' +
      (s.zdroj === 'kalendar' ? kusu(n, 'contribution') : kusu(n, 'commit'));
  }

  // ------------------------------------------------------------
  // Události
  // ------------------------------------------------------------

  function hostUdalosti(e) {
    var el = e.target;
    if (!el || !el.closest) return null;
    var host = el.closest(HOSTITELE);
    if (!host) return null;
    // Vzorek v legendě mřížky je táž značka, ale není to graf: je to
    // obrázek hranice stupně a hodnota k němu stojí napsaná vedle.
    if (host.closest('.legenda')) return null;
    return host;
  }

  function zpracuj(e) {
    var host = (zajato && zajato.isConnected) ? zajato : hostUdalosti(e);
    if (!host || !host.isConnected) { schovej(); return; }
    var cil = najdi(host, e.clientX, e.clientY);
    if (!cil) { schovejPozdeji(host); return; }
    var text = textCile(host, cil);
    if (!text) { schovejPozdeji(host); return; }
    ukazBublinu(host, cil, text, e.clientX, e.clientY);
  }

  /**
   * Zvýraznění z legendy (bklit chart-legend-hover.tsx, oběma směry).
   * Kus legendy nese data-index (díl, řada) nebo data-stupen (hustota);
   * kresba se najde přes __kresba legendy nebo přes sourozence. Myš
   * zvýrazňuje, dokud stojí na kusu; dotyk klepnutím na 1,5 s. Bublina
   * se nekreslí: hodnota stojí v kusu legendy, na který se právě sahá.
   */
  function zvyrazni(kresba, index, stupen) {
    if (!kresba || !kresba.isConnected) return;
    schovej();
    var vse = cile(kresba), cil = null;
    for (var i = 0; i < vse.length; i++) {
      var c = vse[i];
      if (index !== null && index !== undefined && c.getAttribute('data-index') === String(index)) { cil = c; break; }
    }
    kresba.classList.add('mirim-nekdo');
    if (stupen !== null && stupen !== undefined && stupen !== '') {
      kresba.classList.add('stupen-' + stupen);
      mirim = { host: kresba, cil: kresba };
      return;
    }
    if (!cil) { kresba.classList.remove('mirim-nekdo'); return; }
    cil.classList.add('mirim');
    mirim = { host: kresba, cil: cil };
    if (typeof kresba.__mirim === 'function') { try { kresba.__mirim(cil); } catch (e) { /* bez háčku */ } }
  }

  function kresbaLegendy(kus) {
    var l = kus.closest('.graf-legenda, .legenda');
    if (!l) return null;
    if (l.__kresba && l.__kresba.isConnected) return l.__kresba;
    var obal = l.parentElement;
    for (var k = 0; k < 2 && obal; k++, obal = obal.parentElement) {
      var h = obal.querySelector('.kresba, .mrizka.pevna:not(.legenda .mrizka)');
      if (h && !l.contains(h)) return h;
    }
    return null;
  }

  var casovacLegendy = 0;
  document.addEventListener('pointerover', function (e) {
    var kus = e.target && e.target.closest ? e.target.closest('.graf-legenda .kus, .legenda .kus') : null;
    if (!kus || e.pointerType !== 'mouse') return;
    var kresba = kresbaLegendy(kus);
    if (!kresba) return;
    var idx = kus.getAttribute('data-index');
    var st = kus.getAttribute('data-stupen');
    if (idx === null && st === null) {
      // Legenda mřížky GitHubu má pět kusů bez atributů: pořadí je stupeň.
      st = String([].indexOf.call(kus.parentNode.querySelectorAll('.kus'), kus));
    }
    zvyrazni(kresba, idx, st);
    kus.classList.add('je');
    kus.closest('.graf-legenda, .legenda').classList.add('nekdo');
  }, true);
  document.addEventListener('pointerout', function (e) {
    var kus = e.target && e.target.closest ? e.target.closest('.graf-legenda .kus, .legenda .kus') : null;
    if (!kus || e.pointerType !== 'mouse') return;
    if (e.relatedTarget && kus.contains(e.relatedTarget)) return;
    kus.classList.remove('je');
    var l = kus.closest('.graf-legenda, .legenda');
    if (l) l.classList.remove('nekdo');
    if (mirim && mirim.host === kresbaLegendy(kus)) schovej();
  }, true);
  document.addEventListener('click', function (e) {
    var kus = e.target && e.target.closest ? e.target.closest('.graf-legenda .kus, .legenda .kus') : null;
    if (!kus) return;
    var kresba = kresbaLegendy(kus);
    if (!kresba) return;
    var idx = kus.getAttribute('data-index');
    var st = kus.getAttribute('data-stupen');
    if (idx === null && st === null) st = String([].indexOf.call(kus.parentNode.querySelectorAll('.kus'), kus));
    zvyrazni(kresba, idx, st);
    var l = kus.closest('.graf-legenda, .legenda');
    var vsechny = l.querySelectorAll('.kus.je');
    for (var i = 0; i < vsechny.length; i++) vsechny[i].classList.remove('je');
    kus.classList.add('je');
    l.classList.add('nekdo');
    if (casovacLegendy) clearTimeout(casovacLegendy);
    casovacLegendy = setTimeout(function () {
      casovacLegendy = 0;
      kus.classList.remove('je');
      l.classList.remove('nekdo');
      schovej();
    }, 1500);
  });

  /** Pohyb se zpracuje nejvýš jednou za snímek. Recharts throttluje
      mousemove, touchmove i pointermove úplně stejně
      (state/eventSettingsSlice.js), a je to potřeba: bez toho se při
      tažení prstem počítá nejbližší sloupec šedesátkrát za vteřinu nad
      každým grafem na obrazovce. */
  function naPohyb(e) {
    posledni = { target: e.target, clientX: e.clientX, clientY: e.clientY };
    if (ram) return;
    ram = requestAnimationFrame(function () {
      ram = 0;
      if (posledni) zpracuj(posledni);
    });
  }

  function naStisk(e) {
    // Myš si vystačí s pohybem, bublina jí naskočí při najetí.
    if (e.pointerType === 'mouse') return;
    var host = hostUdalosti(e);
    if (!host) return;
    // Zajetí ukazatele. Viz hlavička, oddíl o dotyku.
    try { host.setPointerCapture(e.pointerId); } catch (chyba) { /* starší prohlížeč */ }
    zajato = host;
    zpracuj({ target: host, clientX: e.clientX, clientY: e.clientY });
  }

  function naKonec(e) {
    if (zajato) {
      try { zajato.releasePointerCapture(e.pointerId); } catch (chyba) { /* už pustil sám */ }
      zajato = null;
    }
    // Dotyk a pero pouští bublinu se zvednutím prstu, to je jejich řeč.
    // Myš ne: ukazovátko po ťuknutí zůstává nad grafem a bublina patří
    // jemu, ne gestu. Schová se, až myš odejde (naPohyb nad cizím
    // prvkem), opustí okno (posluchač níž) nebo ťukne mimo graf, který
    // právě čte; bez té podmínky by ťuknutí do sloupce bublinu shodilo
    // a hned znovu rozsvítilo.
    if (e.pointerType !== 'mouse') { schovej(); return; }
    var host = hostUdalosti(e);
    if (!host || !mirim || mirim.host !== host) schovej();
  }

  // Jeden tabulátor na kresbu. Nadřazený obrázek nesmí skrýt její ovladač.
  function pristupny(host) {
    if (!host) return;
    var obal = host.parentElement && host.parentElement.closest('.graf-host[role="img"]');
    if (obal) obal.setAttribute('role', 'group');
    host.setAttribute('role', 'group');
    host.setAttribute('aria-roledescription', 'chart');
    if (!host.closest('.q-okno')) {
      host.setAttribute('tabindex', '0');
      host.setAttribute('aria-description', 'Use arrow keys to read values, Home or End to jump, Escape to dismiss.');
    }
  }

  /* ============================================================
     KLÁVESNICE V KRESBĚ, 2. září, opravář dráhy kresby (nález N9).

     NAMĚŘENO PŘED: zaostřitelných cílů 0 z 373 na Domovské, 0 z 375
     na GitHubu, 0 ze 14 na Výhledu, 0 z 8 na Zakázkách; kusů legendy
     8 na Zakázkách, 4 na Výhledu, 2 na GitHubu a Boardu, a ani jeden
     z nich se nedal chytit Tabem, přestože klik na kus zvýrazňuje díl
     a klik na bod rozptylu otevírá klienta. Myš uměla všechno,
     klávesnice nic.

     JEDEN CÍL TABU NA CELOU KRESBU, ne 373. Putovní tabindex (WAI
     ARIA Authoring Practices, vzor grid a toolbar) je tu jediná
     možnost, která nezaplaví Tab: kresba je jeden ovladač a šipky
     v ní posouvají ukazovátko, přesně jako to už v appce dělají
     q-tabs a q-segmenty. Home a End skáčou na kraje, Escape bublinu
     zavře a nechá zaostření stát; odchod zaostření ji zavře taky,
     protože bublina bez svého cíle lže.

     ŠIPKA NAHORU A DOLŮ DĚLÁ TOTÉŽ CO DOLEVA A DOPRAVA. Kresby appky
     jsou řady, ne matice (i mřížka roku je jedna posloupnost dnů),
     takže druhá osa by musela hádat, co je "nad" buňkou; jeden pohyb
     po řadě je poctivější než dvě cesty, z nichž jedna hádá.

     Jiskra uvnitř okna tabindex NEDOSTÁVÁ: je to mapa pod kartáčem,
     ovladač jsou dva úchyty (q-okno-uchyt, tlačítka se šipkami)
     a dvě zaostření na jednom prvku by z Tabu udělala smyčku.
     ============================================================ */
  function ukazKlavesou(host, cil) {
    var text = textCile(host, cil);
    if (!text) return;
    var r = cil.getBoundingClientRect();
    // Cíl osy je průhledný obdélník přes celou výšku sloupce, takže
    // jeho střed leží u paty grafu a bublina by odtud zakryla kresbu;
    // u osy se proto míří na horní hranu, u ostatních na střed.
    var y = (zpusob(host) === 'osa') ? r.top + 4 : r.top + r.height / 2;
    ukazBublinu(host, cil, text, r.left + r.width / 2, y);
    var vse = cile(host);
    oznamBod((vse.indexOf(cil) + 1) + ' / ' + vse.length + '. ' + text.replace(/\n/g, '. ') +
      (cil.hasAttribute('data-id') ? '. Enter to open.' : ''));
  }

  /* ZACHYTÁVÁNÍ, NE PROBUBLÁVÁNÍ, a se zastavením cesty.

     app.js má na dokumentu vlastní obsluhu šipek: ArrowRight a
     ArrowLeft přepínají OBRAZOVKU (app.js, skoc(1) a skoc(minus 1)).
     Naměřeno se zapnutou kresbou a probubláváním: po zaostření
     trychtýře Zakázek a jednom stisku šipky doprava se bublina sice
     naplnila textem "Inquiry 4 jobs 100%", ale hned zhasla, protože
     appka odskočila na další obrazovku a zaostření skončilo na
     tlačítku q-polozka; z osmi cílů trychtýře se nedal přečíst ani
     jeden. Zachytávání dá kresbě klávesu dřív a stopPropagation
     zastaví cestu k app.js: zaostřená kresba je složený ovladač
     a šipky v něm patří jemu, přesně jako je má q-segment
     (soucastky.js, putovní zaostření) nebo tabulka. Mimo kresbu se
     řízení vrací hned na začátku, takže appka o svoje šipky přišla
     jen tam, kde na ně kreslí odpověď. */
  document.addEventListener('keydown', function (e) {
    var kus = e.target && e.target.closest
      ? e.target.closest('.graf-legenda .kus, .legenda .kus') : null;
    if (kus) {
      // Enter a mezerník jdou TOUTÉŽ cestou jako klik: obsluha kliku
      // výš zvýrazní díl, rozsvítí kus a po 1,5 s zase zhasne. Druhá
      // kopie té cesty by se s první rozešla hned, jak by se jedna
      // opravila.
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        e.stopPropagation();
        kus.click();
      }
      return;
    }
    var host = e.target;
    if (!host || !host.matches || !host.matches(HOSTITELE)) return;
    if (e.key === 'Escape') {
      // Escape zavírá jen OTEVŘENOU bublinu. Bez ní patří appce
      // (app.js: zavřít plachtu, jinak zpět) a kresba jí ho nebere.
      if (!mirim) return;
      e.stopPropagation();
      schovej();
      return;
    }
    var vse = cile(host);
    if (!vse.length) return;
    var i = (mirim && mirim.host === host) ? vse.indexOf(mirim.cil) : -1;
    var k = e.key;
    if ((k === 'Enter' || k === ' ' || k === 'Spacebar') && i >= 0 &&
        vse[i].hasAttribute('data-id')) {
      e.preventDefault();
      e.stopPropagation();
      vse[i].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowDown') i = (i < 0) ? 0 : Math.min(vse.length - 1, i + 1);
    else if (k === 'ArrowLeft' || k === 'ArrowUp') i = (i < 0) ? vse.length - 1 : Math.max(0, i - 1);
    else if (k === 'Home') i = 0;
    else if (k === 'End') i = vse.length - 1;
    else return;
    // Až tady: šipka nad kresbou už nesmí rolovat plochu ani přepínat
    // obrazovku, protože posouvá ukazovátko po kresbě. Nad čímkoli
    // jiným se sem řízení nedostane.
    e.preventDefault();
    e.stopPropagation();
    ukazKlavesou(host, vse[i]);
  }, true);
  /* Zaostření odešlo, bublina odchází s ním. Zachytává se, protože
     focusout z SVG neprobublává v každém prohlížeči stejně. */
  document.addEventListener('focusout', function (e) {
    if (mirim && e.target === mirim.host) schovej();
  }, true);

  document.addEventListener('pointerdown', naStisk, true);
  document.addEventListener('pointermove', naPohyb, { passive: true });
  document.addEventListener('pointerup', naKonec, true);
  document.addEventListener('pointercancel', naKonec, true);
  /* Kurzor, který opustí okno, už nad appkou žádný pointermove nepošle,
     takže by bublina visela nad posledním sloupcem navíc dokud se
     nevrátil. relatedTarget null znamená, že ukazovátko dokument
     opustilo; to je mouseleave celého okna, jen v jednotné řeči
     pointerů, kterou tu mluví celý soubor. */
  document.addEventListener('pointerout', function (e) {
    if (!e.relatedTarget) schovej();
  }, true);
  /* Rolování bublinu schová, protože leží v okně a kresba pod ní ujede.
     Jenom to musí být SKUTEČNÉ rolování: plynulé rolování (lenis) točí
     vlastní smyčku a hlásí scroll i tehdy, když se nic nepohnulo, a to
     by bublinu zhaslo hned, jak naskočí. Měří se proto, jestli se cíl
     doopravdy posunul; míň než bod je klid. Zachytává se v capture,
     protože plocha obrazovky roluje uvnitř, ne oknem. */
  var kdeBylCil = null;
  function naRolovani() {
    if (!mirim || !mirim.cil || !mirim.cil.isConnected) return;
    var r = mirim.cil.getBoundingClientRect();
    if (kdeBylCil && Math.abs(r.top - kdeBylCil.top) < 1 &&
        Math.abs(r.left - kdeBylCil.left) < 1) return;
    if (!kdeBylCil) { kdeBylCil = { top: r.top, left: r.left }; return; }
    kdeBylCil = null;
    schovej();
  }
  /* Pasivně. naRolovani() jenom měří rámeček a případně schová bublinu,
     preventDefault v něm není a být nemá, takže nemá smysl, aby na něj
     prohlížeč čekal, než rolování pustí. Bez passive musí Chromium
     u každé události rolování počkat, jestli se ji obsluha nerozhodne
     zrušit, a je to na dotykovém displeji rovnou vidět: první tah po
     grafu se rozjede až po doběhnutí obsluhy. Zachytávání zůstává,
     plocha obrazovky roluje uvnitř, ne oknem.
     Pozn.: druhý posluchač na téhle dvojici je blur, ne scroll; ten
     passive nezná a nepotřebuje. */
  window.addEventListener('scroll', naRolovani, { capture: true, passive: true });
  window.addEventListener('blur', schovej);
  window.addEventListener('resize', schovej);

  // Stejná data, nový rozměr. Bklit scatter-chart.tsx měří kontejner
  // odděleně od dat. WeakMap drží argumenty pouze v paměti; resize
  // nesmí zkusit obnovit živý graf z chybějícího data-data (vlna 18).
  var ziveKresby = new WeakMap();
  var rozmerovac = typeof ResizeObserver === 'function' ? new ResizeObserver(function (zmeny) {
    zmeny.forEach(function (zmena) {
      var host = zmena.target, stav = ziveKresby.get(host);
      if (!stav) return;
      if (!host.isConnected) { rozmerovac.unobserve(host); return; }
      var sirka = Math.round(zmena.contentRect.width);
      if (sirka <= 0 || sirka === stav.sirka) return;
      stav.sirka = sirka;
      if (stav.ram) cancelAnimationFrame(stav.ram);
      stav.ram = requestAnimationFrame(function () {
        stav.ram = 0;
        // Host mezitím mohl přejít na seznam nebo prázdný stav.
        if (ziveKresby.get(host) === stav && host.isConnected &&
            host.querySelector('svg.kresba') === stav.svg) obnovKresbu(host);
      });
    });
  }) : null;

  function obnovKresbu(host) {
    var stav = ziveKresby.get(host);
    if (!stav || host.querySelector('svg.kresba') !== stav.svg) return false;
    var zaostren = stav.svg && document.activeElement === stav.svg;
    if (mirim && host.contains(mirim.host)) schovej();
    stav.svg = stav.fn.apply(null, stav.args);
    if (stav.svg && stav.svg.matches && stav.svg.matches('svg.kresba')) {
      stav.svg.classList.add('bez-prichodu');
      if (zaostren) stav.svg.focus({ preventScroll: true });
    }
    return true;
  }

  function sledujKresbu(fn) {
    return function (host) {
      if (!host) return fn.apply(null, arguments);
      var pred = ziveKresby.get(host);
      if (pred && pred.ram) cancelAnimationFrame(pred.ram);
      var args = [].slice.call(arguments);
      var svg = fn.apply(null, args);
      ziveKresby.set(host, { fn: fn, args: args, svg: svg, sirka: 0, ram: 0 });
      if (rozmerovac) rozmerovac.observe(host);
      return svg;
    };
  }

  // ============================================================
  // OSAZENÍ CIZÍHO PÁSU
  //
  // Pásy sloupců kreslí moduly obrazovek a ty patří agentům vlny 2.
  // Tenhle soubor jim do kresby nesahá; dodává jim dvě věci, které jdou
  // dodat zvenku, a volá se to z osad() v 05-graf.js, tedy při každém
  // překreslení pásu.
  //
  // PRVNÍ: prázdný stav. Pás, ve kterém je každá pozice prázdná, není
  // graf o samých nulách, je to graf, který nemá co kreslit. Stopy na
  // základně zůstanou (jsou to pozice stupnice), jen se ztiší a pod pás
  // přibude věta. Věta stojí ZA pásem, ne v něm: uzel v pásu je pro
  // shoda.js sloupec grafu.
  //
  // DRUHÉ: popisek osy. Kresba zná z DOM jenom procenta, protože výšky
  // dílů jsou procenta pásu a strop stupnice je zformátovaný text. Číslo
  // zná jedině ten, kdo pás kreslí, a když ho pošle čtvrtým parametrem
  // do osad(), napíše se sem prostřední dílek osy. Bez něj zůstanou nad
  // pásem jen tiché vodicí linky, protože vodicí linka bez čísla je
  // pořád rytmus, kdežto číslo bez jistoty je lež.
  // ============================================================

  var fronta = [];
  var ramOsazeni = 0;

  function osaz(host, strop) {
    if (!host) return;
    pristupny(host);
    if (typeof strop === 'number' && isFinite(strop) && strop > 0) {
      popisOsy(host, strop);
    }
    if (fronta.indexOf(host) < 0) fronta.push(host);
    if (ramOsazeni) return;
    // Až za snímek: osad() se volá dřív, než modul rozdá sloupcům třídy,
    // takže by se prázdno četlo z minulého překreslení.
    //
    // DÁVKA JE ROZDĚLENÁ NA ZÁPIS a pak měření se zápisem. Do 30. srpna
    // dělal dopln() u každého pásu obojí naráz: přepsal třídy a text
    // cifry a hned na to si vyžádal její rámeček. Prohlížeč musí před
    // každým takovým čtením dopočítat rozvržení, takže osm pásů
    // v jedné dávce stálo osm přepočtů místo jednoho. Změřeno na
    // sestavené appce v Chromiu přes Performance.LayoutCount, osm pásů
    // po dvanácti sloupcích v jedné dávce: 10 přepočtů před, 3 po.
    // Počty měření (getBoundingClientRect) se nezměnily; změnilo se,
    // kolik práce každé z nich vyvolá.
    //
    // Od vlny 17 fáze 2 píše dopln() při osmi sloupcích a míň cifru
    // nad každým sloupcem a ty se měří s mezizápisem: sousední cifra
    // je v cizích překážkách a musí být už doražená, aby druhá uhýbala
    // tam, kde skutečně stojí. Cifry leží mimo tok (grafy.css), takže
    // zápis posunu rozvržení nehne a jediné, co se tomu vrátilo, je
    // pár přepočtů navíc u velkých pásů s plnou řadou cifer.
    ramOsazeni = requestAnimationFrame(function () {
      ramOsazeni = 0;
      var vse = fronta.slice();
      fronta.length = 0;
      // 1. ZÁPIS. Třídy, uzly a texty všech pásů naráz. konCifra dává
      // od vlny 17 fáze 2 pole: při osmi sloupcích a míň stojí cifra
      // nad každým, ať se měří a usazuje celá najednou.
      var kUsazeni = [];
      vse.forEach(function (pas) {
        var cifry = dopln(pas);
        // Vstup sloupců pásu (Framer SVG Chart, Isaac Yi): sloupec
        // .bar > i přijede od paty pružinou přes Etalon.motion. Volá
        // se tady, za prvním snímkem osad(), až modul rozdá sloupcům
        // třídy i výšky; jinde by se prázdno animovalo z minulého
        // překreslení. Jen .bars, ne spark a ne mřížku.
        if (pas.classList && pas.classList.contains('bars')) {
          var M = window.Etalon.motion;
          if (M && typeof M.sloupce === 'function') M.sloupce(pas);
        }
        if (cifry) {
          [].slice.call(cifry).forEach(function (span) {
            kUsazeni.push({ pas: pas, span: span });
          });
        }
      });
      // 2. ČTENÍ A ZÁPIS SMÍCHANÉ, jen u cifry nad všemi sloupci.
      // Rozdělení dávky na zápis, čtení a zápis z 30. srpna platilo
      // pro jednu cifru na pás: ta visí mimo tok, takže její posun
      // rozvržení nikdy nezmění, a měřilo se tedy klidně naráz. U pole
      // cifry nad osmi sloupci se ale sousedé počítají do překážek
      // a sousedova cifra musí být už doražená, aby druhá uhýbala
      // tam, kam skutečně stojí, ne tam, kde stála neposunutá. Cifry
      // jsou pořád mimo tok, takže pořád nerozhodí rozvržení žádného
      // pásu, jen jedna měření mají o dřívější zápis víc.
      for (var i = 0; i < kUsazeni.length; i++) {
        posunCifru(kUsazeni[i].span, zmerCifru(kUsazeni[i].pas, kUsazeni[i].span));
      }
    });
  }

  /** Popisky hodnot na ose Y nad pásem sloupců, vlna 17 fáze 2.
   *
   * Pás kreslí modul obrazovky a kresba mu nesahá dovnitř (hlavička,
   * bod 2), takže strop stojí jako pseudoprvek ::before a vnitřní dílek
   * jako span v OBALU .graf, tedy sourozenec pásu: shoda.js počítá
   * jen .bars > * a sourozence pásu nevidí. Vodicí linky kreslí
   * grafy.css podkladem; tady se jen řekne, jaká čísla k nim patří.
   *
   * Jednotku nese jen strop, ne každý dílek: čtyřikrát Kč za sebou je
   * rytmus, ne informace, a strop je to jediné číslo, u kterého se
   * jednotka skutečně čte.
   */
  function popisOsy(host, strop) {
    var g = G();
    var pas = vyskaPasu(host);
    var zaklad = vyskaZakladu(host);
    var dilky = g ? g.osa(strop) : [];
    if (dilky.length < 2) return;
    var druh = host.getAttribute('data-druh') || '';
    var format = g.formatOsy ? g.formatOsy(druh) : cislo;

    // Střed: první popsaný dílek mezi nulou a stropem. Když osa má
    // popisky jen na nule a stropu (pás 24 bodů), stredIdx zůstane -1
    // a vnitřní span se nezobrazí; kreslit nad pásem jedno číslo,
    // které říká jen nulu, nemá smysl, základna to řekne sama.
    var stredIdx = -1;
    for (var i = 1; i < dilky.length - 1; i++) {
      if (dilky[i].podil / 100 * (pas - zaklad) >= 20 &&
          (1 - dilky[i].podil / 100) * (pas - zaklad) >= 20) { stredIdx = i; break; }
    }

    // Strop jde do vlastnosti, kterou čte ::before přes content.
    var sStrop = '"' + format(strop, true) + '"';
    // Linky i popisky používají stejnou stupnici; čtvrtiny by u 90k lhaly.
    if (host.classList.contains('bars') && !host.closest('.s-report')) {
      var linky = dilky.filter(function (d) { return d.podil > 0 && d.podil < 100; });
      host.style.backgroundImage = linky.map(function () { return 'linear-gradient(var(--graf-vodic), var(--graf-vodic))'; }).join(', ') || 'none';
      host.style.backgroundPosition = linky.map(function (d) { return '0 ' + ((1 - d.podil / 100) * (pas - zaklad)).toFixed(1) + 'px'; }).join(', ');
    }
    if (host.style.getPropertyValue('--graf-osa-stred') !== sStrop) {
      host.style.setProperty('--graf-osa-stred', sStrop);
    }

    // Vnitřní dílek jako span v obalu. Pseudoprvek ::before už nese
    // strop a druhý popis neumí; span v pásu by se počítal jako sloupec
    // (shoda.js, .bars > *), takže zbývá sourozenec pásu v obalu,
    // tedy místo, kde leží .strop i .ref.
    var obal = host.closest ? (host.closest('.graf') || host.parentElement) : null;
    if (!obal || obal === host) return;
    var span = obal.querySelector('.graf-osa-vnitrni');
    if (stredIdx < 1) {
      if (span) span.parentNode.removeChild(span);
      return;
    }
    if (!span) {
      span = document.createElement('span');
      span.className = 'graf-osa-vnitrni';
      // Na konec obalu: strop a ryska stojí v pořadí za pásem a nový
      // uzel patří za ně, aby nic nepředsadil.
      obal.appendChild(span);
    }
    var sVnitrni = format(dilky[stredIdx].hodnota, false);
    if (span.textContent !== sVnitrni) span.textContent = sVnitrni;
    // Výška v bodech od základny, měřeno na střed písma linky: osa
    // 50 000 s krokem 20 000 má prostřední popsaný dílek na 40
    // procentech plochy dat, tedy při pas 74 a zaklad 20 je to 21,6
    // bodu nad základnou. CSS si přičte vlastní zaklad a středí.
    var vyskaPx = (dilky[stredIdx].podil / 100 * (pas - zaklad)).toFixed(1) + 'px';
    if (span.style.getPropertyValue('--graf-osa-stred-vnitrni-vyska') !== vyskaPx) {
      span.style.setProperty('--graf-osa-stred-vnitrni-vyska', vyskaPx);
    }
  }

  /** Výška pásu v bodech. Pás ji nese ve vlastnosti --graf-pas, kterou
      píše grafy.css; číst ji z computed style je jediné poctivé řešení,
      protože modul žádné číslo neposílá a kresba si rozměry brát smí
      jen z tokenů (hlavička, bod 1). */
  function vyskaPasu(host) {
    var st = getComputedStyle(host);
    var v = parseFloat(st.getPropertyValue('--graf-pas'));
    if (isFinite(v) && v > 0) return v;
    // Pás, který token nemá (GitHub okno mimo .graf obal), se ptá své
    // skutečné výšky. To není dotaz na šířku okna: výška pásu je věc
    // dat, ne plochy.
    var r = host.getBoundingClientRect();
    return (r.height > 0) ? r.height : 74;
  }

  /** Poloha základny pásu v bodech, z tokenu --graf-zaklad. Spark ji
      nemá a základna stojí na nule; Report ji má 12, Cash 20. */
  function vyskaZakladu(host) {
    var st = getComputedStyle(host);
    var v = parseFloat(st.getPropertyValue('--graf-zaklad'));
    return (isFinite(v) && v >= 0) ? v : 0;
  }

  /**
   * Hodnota nad hlavou NEJVYŠŠÍHO sloupce, vlna 8 (docs/27-vlna8.md,
   * oddíl 8). Týž záměr jako kon-cifra u čáry: pás má bez ťuknutí říct
   * jedno konkrétní číslo a tím je vrchol roku. Sloupce kreslí moduly,
   * kresba do nich jen doplňuje, takže tohle běží v osaz(), kterým
   * projde každé překreslení každého pásu v appce.
   *
   * Vlna 17, fáze 2: při osmi sloupcích a míň dostane cifru KAŽDÝ
   * sloupec, ne jen vítěz (ECharts label, D3 bar annotation). Pás
   * šestadvaceti týdnů má na pozici 26,4 bodu a tam se vedle sebe
   * dvě čísla nesvedou, takže nad osmi sloupci se vrací staré pravidlo,
   * tedy maximum a poslední. Poslední v pořadí zůstává: je to dnešek,
   * tedy ta hodnota, kvůli které se na graf většinou kouká.
   *
   * Výška se čte z INLINE stylů, ne z měření: díly rostou přechodem
   * (pohyb.css) a měřené výšky by závodily s animací, takže nejvyšší
   * sloupec by se při prvním náběhu určil špatně. Hodnotu nese titulek
   * ve tvaru "jméno, hodnota"; píše se jen tam, kde za poslední čárkou
   * stojí jediný segment s číslicí. Tam, kde jich je víc (řada týdnů
   * GitHubu), by volba hádala, a graf, který hádá, raději mlčí.
   *
   * DVĚ VĚCI, KTERÉ SE SEM DODĚLALY PODLE MĚŘENÍ, obojí na plachtě Year
   * and forecast, kde má pás 234 bodů a pozice 14:
   *
   * 1. VÍTĚZ, KTERÝ UŽ SVOJE ČÍSLO MÁ, druhé nedostane. Cash píše na
   *    měsíc, ve kterém se stojí, vlastní číslo (.cif, 20-penize.js) a
   *    tenhle měsíc je v pásu vždycky poslední. Když je zrovna nejlepší
   *    z roku, ležely obě cifry na sobě: obě mimo tok, obě u téže hrany
   *    sloupce. Změřeno jako překryv rámečků, ne odhadnuto.
   *
   * 2. VODOROVNÉ DORAŽENÍ DO PÁSU. Cifra visí na středu pozice, ale
   *    "1,250,000 Kč" má 74,89 bodu proti čtrnácti, které má pozice, tak
   *    přetéká na obě strany. U krajních dvou pozic to dorovná grafy.css
   *    (pravidlo o krajním popisku), u DRUHÉ a PŘEDPOSLEDNÍ ale ne
   *    a text přetekl přes hranu plochy o 10,45 bodu, kde ho plocha
   *    ořízla. Šířku textu zná jedině prohlížeč, takže se musí změřit;
   *    CSS na to nemá čím. Posun jde do vlastnosti --posun, kterou si
   *    grafy.css přičte k vlastnímu vystředění.
   */
  function konCifra(pas, bezDat) {
    if (!pas.classList.contains('bars')) return null;

    var deti = [].slice.call(pas.children);
    var vsichni = deti.length > 0 && deti.length <= 8;

    var vitez = null, nejVyska = 0;
    if (!bezDat) {
      deti.forEach(function (sloupec) {
        // Dvojdílné sloupce se sčítají: oba díly jdou proti témuž stropu,
        // takže součet je ta hodnota, kterou stupnice měří.
        var vyska = 0;
        [].slice.call(sloupec.querySelectorAll('i')).forEach(function (dil) {
          var p = parseFloat(dil.style.height);
          if (isFinite(p)) vyska += p;
        });
        if (vyska > nejVyska) { nejVyska = vyska; vitez = sloupec; }
      });
      if (nejVyska < 1) vitez = null;
    }
    // Viz bod 1 v hlavičce: kdo už svoje číslo má, druhé nedostane.
    if (vitez) {
      var vlastni = vitez.querySelector('.cif');
      if (vlastni && vlastni.textContent) vitez = null;
    }

    // CIFRA NAD KAŽDÝM SLOUPCEM při osmi a míň. Hodnota stojí v titulku
    // za poslední čárkou; titulek s víc číslicovými segmenty (min na
    // GitHubu) se nepíše, protože volba by hádala. Kdo má vlastní .cif,
    // ji použije a druhou nedostane: dvě čísla na jednom sloupci jsou
    // horší než jedno.
    var merit = [];
    if (vsichni && !bezDat) {
      deti.forEach(function (sloupec) {
        var hodnota = hodnotaTitulku(sloupec);
        var vlastniCif = sloupec.querySelector('.cif');
        if (!hodnota || (vlastniCif && vlastniCif.textContent)) return;
        merit.push({ sloupec: sloupec, hodnota: hodnota });
      });
      // Vítěz mezi nimi nedostane druhou cifru, dostává svou z této
      // dávky; kon-cifra samostatná by stála na stejném místě.
      if (vitez && merit.length) {
        for (var m = 0; m < merit.length; m++) {
          if (merit[m].sloupec === vitez) { vitez = null; break; }
        }
      }
    }

    // Cizí cifry pryč, vítězova zůstává i s uzlem. Přestavět uzel
    // pokaždé by znovu pustilo náběh z grafy.css a pás by při každém
    // překreslení blikl.
    var stara = pas.querySelectorAll('.bar > .kon-cifra');
    for (var s = 0; s < stara.length; s++) {
      if (!vitez || stara[s].parentNode !== vitez) {
        if (stara[s].parentNode) stara[s].parentNode.removeChild(stara[s]);
      }
    }

    var span = null;
    if (vitez) {
      span = umistiKonCifru(vitez, hodnotaTitulku(vitez));
    }
    // Dávka cifry nad všemi sloupci. Měří se taky v osaz(), tedy
    // celá najednou, protože jinak by si čísla stála navzájem v cestě
    // a nepřišlo by se na to, dokud by se pás nezměřil.
    var davka = [];
    merit.forEach(function (zadost) {
      var jeden = umistiKonCifru(zadost.sloupec, zadost.hodnota);
      if (jeden) davka.push(jeden);
    });
    if (span) davka.push(span);
    return davka.length ? davka : null;
  }

  /** Hodnota z titulku sloupce. Titulek je "jméno, hodnota" a píše se
      jen tehdy, když za poslední čárkou stojí jediný segment s číslicí;
      tam, kde jich je víc (week of Jul 12, 3 commits, mine 2), by volba
      hádala a graf, který hádá, raději mlčí. */
  function hodnotaTitulku(sloupec) {
    var t = sloupec.title || '';
    var carka = t.indexOf(', ');
    if (carka < 0) return '';
    var hodnota = t.slice(carka + 2);
    if (hodnota.indexOf(', ') >= 0 || !/\d/.test(hodnota)) return '';
    return hodnota;
  }

  /** Postaví nebo vrátí cifru nad sloupcem a zapíše do ní hodnotu.
      Vrací uzel nebo null, když sloupec žádnou hodnotu nemá. */
  function umistiKonCifru(sloupec, hodnota) {
    if (!hodnota) return null;
    var span = sloupec.querySelector('.kon-cifra');
    if (!span) {
      span = document.createElement('span');
      span.className = 'kon-cifra';
      // Až na konec sloupce: moduly sahají na děti indexem (duo, pop),
      // uzel vložený dopředu by jim posunul pořadí.
      sloupec.appendChild(span);
    }
    if (span.textContent !== hodnota) span.textContent = hodnota;
    // Starý posun musí pryč, jinak by se za chvíli měřila cifra už
    // jednou doražená a posuny by se sčítaly, dokud by cifra neodešla
    // z opačné strany. Patří k zápisu, tedy sem, ne k měření.
    span.style.removeProperty('--posun');
    return span;
  }

  /**
   * Vodorovné usazení cifry v pásu, ČTECÍ půlka. Vrací posun v bodech,
   * nebo null, když se cifra nemá kam vejít. Nezapisuje ani jednou:
   * zápis dělá posunCifru() níž, až se změří celá dávka pásů.
   *
   * Tři kroky a všechny tři vzešly z měření na plachtě Year and
   * forecast (pás 234 bodů, pozice 14, cifra "1,250,000 Kč" 74,89):
   *
   * 1. UHNOUT CIZÍMU ČÍSLU. Cash píše vlastní číslo měsíci, na kterém
   *    se stojí (.cif), a ten je v pásu poslední. Obě čísla visí ve
   *    stejné výšce, takže se u pravého konce pásu potkají i tehdy, když
   *    každé patří jinému sloupci: změřeno jako sedm bodů překryvu pro
   *    vítěze na desáté pozici z dvanácti.
   * 2. DORAZIT DO PÁSU. Cifra visí na středu pozice, ale na pozici se
   *    nevejde, tak přetéká na obě strany. U krajních dvou pozic to
   *    dorovná grafy.css, u druhé a předposlední ne a text přetekl přes
   *    hranu plochy o 10,45 bodu, kde ho plocha ořízla.
   * 3. ZKONTROLOVAT ZNOVU. Doražení do pásu umí cifru vrátit zpátky na
   *    cizí číslo. Když se to stane, není kam uhnout.
   *
   * Posun se zaokrouhluje OD překážky, ne na nejbližší desetinu:
   * desetina zaokrouhlená dovnitř nechala cifru viset 0,05 bodu za
   * hranou pásu, a to je pořád přetečení, jen malé.
   */
  function zmerCifru(pas, span) {
    // Vzduch mezi dvěma čísly, aby se četla jako dvě.
    var MEZERA = 6;
    if (!span.isConnected) return null;
    var rp = pas.getBoundingClientRect();
    var rs = span.getBoundingClientRect();
    if (!rp.width || !rs.width) return 0;

    var levy = rs.left, pravy = rs.right, posun = 0;
    function uhni(o) { posun += o; levy += o; pravy += o; }
    function sedi(rc) {
      return levy < rc.right && rc.left < pravy &&
             rs.top < rc.bottom && rc.top < rs.bottom;
    }

    var cizi = [];
    // Překážkou je vlastní .cif modulu i kon-cifra sousedního sloupce:
    // od vlny 17 fáze 2 stojí cifra nad každým z osmi sloupců a míň,
    // takže se sousedé potkávají i tam, kde dřív stála jen jedna.
    [].slice.call(pas.querySelectorAll('.bar > .cif, .bar > .kon-cifra')).forEach(function (c) {
      if (!c.textContent || c === span) return;
      var rc = c.getBoundingClientRect();
      if (rc.width) cizi.push(rc);
    });

    cizi.forEach(function (rc) {
      if (!sedi(rc)) return;
      // Na tu stranu, kde je to od cizího čísla blíž ven.
      var doleva = rc.left - MEZERA - pravy;
      var doprava = rc.right + MEZERA - levy;
      uhni(Math.abs(doleva) <= Math.abs(doprava)
        ? Math.floor(doleva * 10) / 10 : Math.ceil(doprava * 10) / 10);
    });

    if (levy < rp.left) uhni(Math.ceil((rp.left - levy) * 10) / 10);
    else if (pravy > rp.right) uhni(Math.floor((rp.right - pravy) * 10) / 10);

    for (var i = 0; i < cizi.length; i++) if (sedi(cizi[i])) return null;
    return posun;
  }

  /** ZÁPISOVÁ půlka usazení cifry nad sloupcem. Bere, co změřilo
      zmerCifru(), a nic nečte.

      Jméno je posunCifru, ne usadCifru, a je to schválně: usadCifru()
      níž v tomhle souboru už existuje a usazuje koncový popisek kresby
      podle getBBox(). Obě funkce jsou v jedné uzávěře, takže by druhá
      deklarace tu první tiše přebila. Stálo to jedno kolo měření: cifra
      se změřila správně (posun -30,9 bodu), zápis odešel do popisku
      kresby, ten spadl na getBBox() do vlastního try a cifra zůstala
      přetečená o 30,84 bodu přes hranu pásu. */
  function posunCifru(span, posun) {
    // Když se cifra nemá kam vejít, mlčí se: dvě čísla přes sebe jsou
    // horší než jedno číslo míň.
    if (posun === null) {
      if (span.parentNode) span.parentNode.removeChild(span);
      return;
    }
    if (posun) span.style.setProperty('--posun', posun + 'px');
  }

  function dopln(pas) {
    if (!pas || !pas.isConnected) return null;
    var deti = [].slice.call(pas.children);
    var bezDat = deti.length > 0 && deti.every(function (d) {
      return d.classList && d.classList.contains('pusto');
    });
    pas.classList.toggle('bez-dat', bezDat);
    var cifry = konCifra(pas, bezDat);
    var rodic = pas.parentElement;
    if (!rodic) return cifry;
    var veta = null;
    for (var i = 0; i < rodic.children.length; i++) {
      if (rodic.children[i].classList.contains('graf-prazdno')) { veta = rodic.children[i]; break; }
    }
    if (!bezDat) { if (veta) veta.parentNode.removeChild(veta); return cifry; }
    var text = pas.getAttribute('data-prazdno') || 'Nothing to show yet';
    if (!veta) {
      veta = document.createElement('p');
      veta.className = 'graf-prazdno';
      // Za pás, ne do něj. Když má pás sourozence (popisek stropu,
      // rysku), postaví se věta až za všechny, tedy pod kresbu.
      rodic.appendChild(veta);
    }
    if (veta.textContent !== text) veta.textContent = text;
    return cifry;
  }

  // ============================================================
  // VLASTNÍ KRESBA
  //
  // Devět typů, které appka neměla: čára, plocha, jiskra, prstenec
  // a hustota. Všechny kreslí do SVG s rozměrem v bodech a všechny
  // rozdávají svým cílům data-bublina, takže je bublina obslouží beze
  // změny.
  //
  // Volá se to z modulu obrazovky: kresba.cara(host, { ... }). Host se
  // vyprázdní a kresba se do něj postaví celá znovu; překreslit graf
  // po řádcích má smysl u pásu, kde se mění výška dílu a CSS ji dojede,
  // ale ne u čáry, kde se mění celá cesta.
  // ============================================================

  /** Prázdný stav. Není to nula: řada samých nul se kreslí stopami na
      základně (05-graf.js, STOPA), kdežto tohle je stav "nemám co
      kreslit". Graf o dvanácti nulách by tvrdil, že se dvanáct nul
      změřilo, a to je nepravda o datech, ne o kresbě.

      Vlna 17, fáze 2: věta dostává ILUSTRATIVNÍ STOPU, tedy dvě
      tři vodorovné ryty jako nedokončenou osu. Jednotný tvar pro
      všechny kresby (ECharts empty state, jen v naší řeči rytin):
      stejná značka říká tutéž věc u čáry, prstence i pásu, takže
      prázdno není hádanka, kterou kresba zrovna kreslí. Ikona je
      stejná místní značka jako v ostatních prázdných stavech. */
  function prazdno(host, text) {
    // Hostitel se VYPRÁZDNÍ, teprve pak se hláška postaví. Naměřeno na
    // Runway na 402: čtyři návštěvy obrazovky bez znovunačtení daly
    // čtyři odstavce, graf vyrostl 42,8 na 85,6 na 128,3 na 171,1 bodu
    // a 66 na 264 znaků, protože jediný volající mimo tenhle soubor
    // (60-vyhled.js, kresliSloupce) volá prázdný stav rovnou, tedy
    // bez vyprázdnění, které si cara(), jiskra() a spol. dělají samy.
    // Dvojí vyprázdnění nic nestojí, chybějící posunulo všechno pod
    // grafem o 42,8 bodu na každou návštěvu.
    if (!host) return null;
    // Prázdný stav odstraní i sousední tabulku, aby odčítač nečetl staré hodnoty.
    var g = G();
    if (g && typeof g.tabulka === 'function') g.tabulka(host, []);
    host.textContent = '';
    var box = document.createElement('div');
    box.className = 'graf-prazdno-box';
    var stopa = atr(tvor('svg', 'graf-prazdno-ikona'), { width: 48, height: 40, viewBox: '0 0 48 40', 'aria-hidden': 'true' });
    stopa.appendChild(atr(tvor('path'), { d: 'M5 4V35H44', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }));
    [12, 22].forEach(function (y) {
      stopa.appendChild(atr(tvor('path'), { d: 'M10 ' + y + 'H44', fill: 'none', stroke: 'currentColor', 'stroke-dasharray': '2 4', opacity: .4 }));
    });
    box.appendChild(stopa);
    var p = document.createElement('p');
    p.className = 'graf-prazdno';
    p.textContent = text || 'Nothing to show yet';
    box.appendChild(p);
    host.appendChild(box);
    return p;
  }

  /** Souvislé úseky řady, tedy kusy mezi dírami. Prázdná hodnota řadu
      PŘERUŠÍ, nespojí se přes ni: Recharts to má v Line jako connectNulls
      s výchozím false a je to poctivější než vést čáru přes měsíc,
      o kterém se nic neví. */
  function usekyRady(body) {
    var useky = [], kus = [];
    body.forEach(function (b) {
      if (b.y === null) { if (kus.length) { useky.push(kus); kus = []; } return; }
      kus.push(b);
    });
    if (kus.length) useky.push(kus);
    return useky;
  }

  /** Jeden úsek lomeně, tedy tak, jak umí SVG přímo. */
  function usekLomy(usek) {
    return usek.map(function (b, i) {
      return (i ? 'L' : 'M') + des(b.x) + ' ' + des(b.y);
    }).join(' ');
  }

  /** Tečny monotone kubiky podle Fritsche a Carlsona (1980); táž
      anatomie stojí v d3 curveMonotoneX a v Rechartu monotone. Tečna
      se vezme jako průměr sousedních spádů a když by křivka přeskočila
      mezilehlou hodnotu, zmenší se, dokud nepřeskočit přestane. Výsledek
      je křivka hladká a přesto NIKDY nevystoupá nad nejvyšší ani pod
      nejnižší naměřený bod, což je u dat jediná přijatelná hladkost:
      graf, který kreslí víc, než bylo změřeno, lže.
      Originál: F. N. Fritsch a R. E. Carlson, SIAM J. Num. Anal. 1980. */
  function teckyMonotonu(usek) {
    var n = usek.length;
    var d = new Array(n - 1), m = new Array(n);
    for (var i = 0; i < n - 1; i++) {
      var dx = usek[i + 1].x - usek[i].x;
      d[i] = dx ? (usek[i + 1].y - usek[i].y) / dx : 0;
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (var j = 1; j < n - 1; j++) {
      // Změna znaménka spádu znamená vrchol; tečna nula ho drží rovnou,
      // průměr by kolem něj dělal vlnku.
      m[j] = (d[j - 1] * d[j] <= 0) ? 0 : (d[j - 1] + d[j]) / 2;
    }
    for (var k = 0; k < n - 1; k++) {
      if (!d[k]) { m[k] = 0; m[k + 1] = 0; continue; }
      var a = m[k] / d[k], b = m[k + 1] / d[k];
      var s = a * a + b * b;
      if (s > 9) {
        var t = 3 / Math.sqrt(s);
        m[k] = t * a * d[k];
        m[k + 1] = t * b * d[k];
      }
    }
    return m;
  }

  /** Jeden úsek hladce: krychlové Beziery s řídicími body v třetině
      rozteče a ve výšce dané tečnou. Dva body se krčí lomeně, křivka
      mezi dvěma měřeními není žádná. */
  function usekHladky(usek) {
    if (usek.length < 3) return usekLomy(usek);
    var m = teckyMonotonu(usek);
    var s = 'M' + des(usek[0].x) + ' ' + des(usek[0].y);
    for (var i = 1; i < usek.length; i++) {
      var dx = (usek[i].x - usek[i - 1].x) / 3;
      s += ' C' + des(usek[i - 1].x + dx) + ' ' + des(usek[i - 1].y + m[i - 1] * dx) +
        ' ' + des(usek[i].x - dx) + ' ' + des(usek[i].y - m[i] * dx) +
        ' ' + des(usek[i].x) + ' ' + des(usek[i].y);
    }
    return s;
  }

  /** Cesta čáry. hladko je volba řady (rada.hladko), ne default: lomená
      čára ukazuje přesně ta místa, kde se měřilo, a kresba o tom
      nerozhoduje sama. */
  function cestaCary(body, hladko) {
    return usekyRady(body).map(hladko ? usekHladky : usekLomy).join(' ');
  }

  /** Cesta plochy pod čárou. Každý souvislý úsek se uzavře na dně, tedy
      na základně stupnice, ne na dně komponenty: pod základnou leží
      popisky a plocha do nich nepatří. Horní hrana je tatáž křivka jako
      čára nad ní (stejný spoj, jen s M přepsaným na L), jinak by plocha
      podebírala čáru o půl bodu a na hladkém oblouku by to bylo vidět. */
  function cestaPlochy(body, dno, hladko) {
    return usekyRady(body).filter(function (u) { return u.length > 1; })
      .map(function (usek) {
        var prvni = usek[0], posl = usek[usek.length - 1];
        var horni = (hladko ? usekHladky(usek) : usekLomy(usek)).replace(/^M/, 'L');
        return 'M' + des(prvni.x) + ' ' + des(dno) + ' ' + horni +
          ' L' + des(posl.x) + ' ' + des(dno) + ' Z';
      }).join(' ');
  }

  /**
   * JEDNOTKOVÁ DRÁHA místo změřené (Motion 13.4.0: pathLength 0 az 1;
   * bklit chart-reveal-clip.tsx dělá totéž clipem).
   *
   * Do 2. září se tady volalo getTotalLength nad každou cestou, tedy
   * synchronní měření nad připojeným SVG (Forecast 2 cesty, Report 1,
   * celkem 3 na obrazovku), a výsledek se psal do vlastnosti --delka,
   * o které muselo vědět i CSS. Atribut pathLength="1" říká
   * prohlížeči, že cesta MĚŘÍ jedna, a dasharray i dashoffset se pak
   * počítají v té jednotce: dráha 1, posun 1 na 0. Žádné měření,
   * žádná proměnná, táž rovnice pro každou cestu v appce (háček .chk
   * a ikona slotu lišty jedou stejně, pohyb.css oddíl pathLength).
   */
  function jednotkoveCesty(svg) {
    var cesty = svg.querySelectorAll('path');
    for (var i = 0; i < cesty.length; i++) {
      if (!cesty[i].hasAttribute('pathLength')) cesty[i].setAttribute('pathLength', '1');
    }
  }

  /** Svislý přechod pod čáru. Recharts to dělá stejně, tedy defs
      a linearGradient s dvěma zarážkami (Area s fill url(#id)); barvu
      drží CSS přes stop-color, aby se v Noci nemíchala ručně.

      ZARÁŽKY JSOU ČTYŘI, ne dvě (doladění slíbené v docs/27-vlna8.md,
      oddíl 8). Dvě zarážky znamenají LINEÁRNÍ pokles krytí, a lineární
      pokles má na pásu vysokém 200 bodů pořád ještě 0,05 krytí uprostřed
      plochy, tedy polovinu toho, co má hned pod čárou. Plocha tím dole
      končí viditelnou hranou proti papíru místo aby se rozplynula.
      Zarážky ve 30 a 60 procentech vedou krytí po křivce, která spadne
      dřív: 0,10 az 0,042 az 0,013 az 0. Hodnoty drží CSS, tady se jen
      říká, na kterých procentech pásu stojí. */
  function prechod(trida) {
    var id = noveId('prech');
    var defs = tvor('defs');
    var lg = tvor('linearGradient', trida);
    atr(lg, { id: id, x1: '0', y1: '0', x2: '0', y2: '1' });
    [['zac', '0%'], ['s1', '30%'], ['s2', '60%'], ['kon', '100%']]
      .forEach(function (z) {
        var stop = tvor('stop', z[0]);
        atr(stop, { offset: z[1] });
        lg.appendChild(stop);
      });
    defs.appendChild(lg);
    return { defs: defs, id: id };
  }

  /**
   * USAZENÍ KONCOVÉ HODNOTY, aby neležela v tuši čáry.
   *
   * Volá se AZ po vložení kresby do dokumentu: šířku textu zná jedině
   * prohlížeč a getBBox nad odpojeným SVG vrací nuly.
   *
   * Kudy čára v pruhu pod popiskem vede, se čte z BODŮ řad, ne
   * vzorkováním cesty. Monotónní kubika ani lomená čára nevyjede
   * v úseku nad krajní hodnoty toho úseku, takže minimum z bodů
   * v pruhu, doplněné o krajní body úseku, který do pruhu vede, je
   * poctivá horní mez, a stojí to nula volání getPointAtLength.
   *
   * PROČ TO VZNIKLO, změřeno na sestavené appce nad obrazovkou Forecast:
   * mezi rámečkem popisku a osou čáry zbývalo 0,41 bodu na šířce 320,
   * 0,94 na 375 a 1,37 na 402. Čára je dva body tlustá, tedy jeden bod
   * na každou stranu od osy, takže na 320 i na 375 prokreslila tuš do
   * popisku. Předpověď zůstatku končí u nuly, tedy u dna, a popisek
   * "0 Kč" na tom dně seděl přesně tam, kudy obě čáry doklesávají.
   */
  function usadCifru(text, tela, koncovy, vyskaDat) {
    // Bod je půlka nejtlustší čáry, tři body je vzduch kolem písma.
    var MEZERA = 4;
    var bb;
    try { bb = text.getBBox(); } catch (chyba) { return; }
    if (!bb || !bb.width) return;

    var levy = bb.x, pravy = bb.x + bb.width, strop = null;
    function niz(y) { strop = (strop === null) ? y : Math.min(strop, y); }
    tela.forEach(function (body) {
      body.forEach(function (b, i) {
        if (b.y === null) return;
        if (b.x >= levy && b.x <= pravy) niz(b.y);
        // Úsek, který do pruhu teprve vede, drží čáru nad jeho levým
        // krajem: bod před pruhem leží u strmého klesání klidně o půl
        // pásu výš než první bod v pruhu.
        var dalsi = body[i + 1];
        if (dalsi && dalsi.y !== null && b.x < levy && dalsi.x > levy) {
          niz(b.y); niz(dalsi.y);
        }
      });
    });
    if (strop === null) return;

    var y = parseFloat(text.getAttribute('y'));
    if (!isFinite(y)) return;
    var dno = bb.y + bb.height;
    var posun = dno - (strop - MEZERA);
    if (posun <= 0) return;

    // Nahoru, dokud se popisek vejde do kresby. Když se nevejde, jde
    // pod koncový bod: tam leží plocha o krytí 0,10, přes kterou se
    // tuš 2 přečte, kdežto přes čáru ne.
    if (bb.y - posun >= 0) { text.setAttribute('y', des(y - posun)); return; }
    var dolu = koncovy.y + MEZERA - bb.y;
    text.setAttribute('y', des(Math.min(y + dolu, vyskaDat - (dno - y))));
  }

  // ------------------------------------------------------------
  // POMOCNÍCI KRESBY, vlna 15 (bklit @bklitui/ui 0.0.0)
  //
  // Všechny stojí mimo cara(), protože je volá i plocha() a protože
  // funkce o dvou stech řádcích, ve které se míchá deset receptů,
  // se nedá číst. Každý nese jméno souboru, ze kterého recept je.
  // ------------------------------------------------------------

  /** Kopie voleb s jinými popisky. Volby se NEPŘEPISUJÍ na místě:
      volající je drží v modulu a překreslení by mu je uřízlo natrvalo
      (na Cash roku by druhé otevření okna vybíralo z už oříznutého
      pole a měsíce by mizely po dávkách). */
  function zkopirujVolby(o, popisky) {
    var kopie = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) kopie[k] = o[k];
    kopie.popisky = popisky;
    return kopie;
  }

  /** Lomená cesta z bodů, které už mají x a y v bodech kresby. */
  function cestaLomena2(body) {
    return body.map(function (b, i) {
      return (i ? 'L' : 'M') + des(b.x) + ' ' + des(b.y);
    }).join(' ');
  }

  /**
   * Úseky nad nulou a pod ní (bklit profit-loss-segments.ts,
   * interpolateZeroCrossing). Mezi dvěma body s různým znaménkem se
   * vloží průsečík v poměru t = a / (a - b), takže oba úseky končí
   * PŘESNĚ na nule a mezi nimi není schod. Kdyby se dělilo bez
   * průsečíku, měl by kladný úsek konec o půl kroku vedle a čára by
   * v nule uskočila.
   */
  function usekyBilance(body, yNuly) {
    var useky = [], kus = null, znam = null;
    function zavri() { if (kus && kus.body.length > 1) useky.push(kus); kus = null; }
    for (var i = 0; i < body.length; i++) {
      var b = body[i];
      if (b.y === null || b.hodnota === null || b.hodnota === undefined) { zavri(); znam = null; continue; }
      var zaporny = b.hodnota < 0;
      if (kus && zaporny !== znam) {
        var pred = body[i - 1];
        var a = pred.hodnota, c = b.hodnota;
        var t = (a - c) ? a / (a - c) : 0.5;
        var prusecik = { x: pred.x + (b.x - pred.x) * t, y: yNuly };
        kus.body.push(prusecik);
        useky.push(kus);
        kus = { zaporny: zaporny, body: [prusecik] };
      } else if (!kus) {
        kus = { zaporny: zaporny, body: [] };
      }
      kus.body.push({ x: b.x, y: b.y });
      znam = zaporny;
    }
    zavri();
    return useky;
  }

  /** Vzor šraf 6 na 6 bodů (bklit pattern-preset.tsx, visx-pattern).
      Jeden vzor na dokument stačí: dlaždice je userSpaceOnUse, takže
      se nemění podle toho, kdo ji použije. */
  var srafyIdCache = '';
  function srafyId(defs) {
    if (srafyIdCache && document.getElementById(srafyIdCache)) return srafyIdCache;
    srafyIdCache = noveId('srafy');
    var pat = tvor('pattern');
    atr(pat, { id: srafyIdCache, patternUnits: 'userSpaceOnUse', width: 6, height: 6 });
    var l = tvor('line', 'srafa');
    atr(l, { x1: 0, y1: 0, x2: 6, y2: 6 });
    pat.appendChild(l);
    defs.appendChild(pat);
    return srafyIdCache;
  }

  /**
   * RASTR pod kresbou (bklit background.tsx, pattern-preset.tsx):
   * tečky nebo šrafy místo vodicích linek. Vylučují se schválně: dvě
   * stupnice pod sebou (linky i vzor) jsou tapeta, ne měřidlo, a vkus
   * M4 chce materiál, ne dekoraci.
   */
  function vzorRastru(defs, druh, x0, sirka, vyska) {
    var id = noveId('rastr');
    var pat = tvor('pattern');
    atr(pat, { id: id, patternUnits: 'userSpaceOnUse', width: 8, height: 8 });
    if (druh === 'srafy') {
      var l = tvor('line', 'rastr-srafa');
      atr(l, { x1: 0, y1: 8, x2: 8, y2: 0 });
      pat.appendChild(l);
    } else {
      var c = tvor('circle', 'rastr-tecka');
      atr(c, { cx: 4, cy: 4, r: 0.8 });
      pat.appendChild(c);
    }
    defs.appendChild(pat);
    var rect = tvor('rect', 'rastr');
    atr(rect, { x: des(x0), y: 0, width: des(sirka - x0), height: des(vyska), fill: 'url(#' + id + ')' });
    return rect;
  }

  /**
   * PÁSMA (bklit reference-area.tsx, reference-area-geometry.ts):
   * vodorovný pás mezi dvěma hodnotami, nebo svislý mezi dvěma
   * indexy. Šrafy, čárkované hrany, svorky dovnitř a popisek uvnitř
   * pásu akcentem. Vrstva NAD mřížkou a POD daty: pásmo je stupnice.
   *
   * @param pasma [{ od, do, vzor, hrany, svorky, popisek, osa }]
   */
  function kresliPasma(defs, pasma, x0, sirka, vyska, yHodnoty, krokX) {
    var g = tvor('g', 'pasma');
    pasma.forEach(function (p) {
      if (!p) return;
      var svisle = (p.osa === 'x');
      var x, y, w, h;
      if (svisle) {
        x = x0 + Math.min(p.od, p.do) * krokX;
        w = Math.max(2, Math.abs(p.do - p.od) * krokX);
        y = 0; h = vyska;
      } else {
        var y1 = yHodnoty(Math.max(p.od, p.do));
        var y2 = yHodnoty(Math.min(p.od, p.do));
        x = x0; w = sirka - x0; y = y1; h = Math.max(1, y2 - y1);
      }
      var rect = tvor('rect', 'pasmo' + (p.vzor === 'srafy' ? ' srafy' : ''));
      atr(rect, { x: des(x), y: des(y), width: des(w), height: des(h) });
      if (p.vzor === 'srafy') rect.setAttribute('fill', 'url(#' + srafyId(defs) + ')');
      g.appendChild(rect);
      if (p.hrany !== false) {
        [y, y + h].forEach(function (yy, i) {
          if (svisle) return;
          var l = tvor('line', 'pasmo-hrana');
          atr(l, { x1: des(x), y1: des(yy), x2: des(x + w), y2: des(yy) });
          g.appendChild(l);
          if (i > 1) return;
        });
      }
      // Svorky dovnitř na středu šířky (bklit clamps): šest bodů,
      // jedna nahoře a jedna dole, aby se pás poznal i tam, kde ho
      // překrývají data.
      if (p.svorky && !svisle) {
        var sx = x + w / 2;
        [[y, 1], [y + h, -1]].forEach(function (par) {
          var sv = tvor('path', 'pasmo-svorka');
          atr(sv, {
            d: 'M' + des(sx - 3) + ' ' + des(par[0]) +
              ' L' + des(sx + 3) + ' ' + des(par[0]) +
              ' L' + des(sx) + ' ' + des(par[0] + 6 * par[1]) + ' Z'
          });
          g.appendChild(sv);
        });
      }
      if (p.popisek) {
        // Popisek pásma leží NAD daty (čára pásmem prochází), takže
        // lem, ne holá tuš.
        var t = cislovka(tvor('text', 'pasmo-popisek'), 'uvnitr');
        atr(t, { x: des(x + 4), y: des(y + Math.min(h - 2, 9)) });
        t.textContent = p.popisek;
        g.appendChild(t);
      }
    });
    return g;
  }

  /**
   * PROJEKCE (bklit projection-line.tsx, projection-utils.ts).
   *
   * Tři režimy, všechny z jedněch dat a bez hádání:
   *   sklon    spád posledního úseku (lastSegment)
   *   regrese  nejmenší čtverce přes celou řadu (linearRegression)
   *   cil      rovnou k zadané hodnotě na obzoru
   *
   * Kreslí se čárkovaně 6 4, na konci tečka obzoru a na předání dutý
   * prstenec: čárkování a prstenec spolu říkají "odsud dál to není
   * měření". Bez nich by graf tvrdil, že budoucnost už proběhla.
   */
  function kresliProjekci(rady, tela, volby, obzor, krokX, yHodnoty, strop, dno) {
    var g = tvor('g', 'projekce-vrstva');
    var rezim = (volby && volby.rezim) || 'sklon';
    rady.forEach(function (rada, k) {
      if (rada.projekce === false) return;
      var body = tela[k].filter(function (b) { return b.y !== null && b.hodnota !== null; });
      if (body.length < 2) return;
      var hodnoty = body.map(function (b) { return b.hodnota; });
      var n = hodnoty.length;
      var sklon;
      if (rezim === 'regrese') {
        // Nejmenší čtverce: sklon = (n*Sxy - Sx*Sy) / (n*Sxx - Sx*Sx).
        var Sx = 0, Sy = 0, Sxy = 0, Sxx = 0;
        hodnoty.forEach(function (v, i) { Sx += i; Sy += v; Sxy += i * v; Sxx += i * i; });
        var jm = n * Sxx - Sx * Sx;
        sklon = jm ? (n * Sxy - Sx * Sy) / jm : 0;
      } else if (rezim === 'cil' && typeof volby.cil === 'number') {
        sklon = (volby.cil - hodnoty[n - 1]) / obzor;
      } else {
        sklon = hodnoty[n - 1] - hodnoty[n - 2];
      }
      var kotva = body[body.length - 1];
      var cesta = [{ x: kotva.x, y: kotva.y }];
      for (var i = 1; i <= obzor; i++) {
        cesta.push({ x: kotva.x + i * krokX, y: yHodnoty(hodnoty[n - 1] + sklon * i) });
      }
      var p = tvor('path', 'projekce r' + k + (rada.vazena ? ' vazena' : ''));
      atr(p, { d: cestaLomena2(cesta) });
      g.appendChild(p);
      var kruh = tvor('circle', 'predani');
      atr(kruh, { cx: des(kotva.x), cy: des(kotva.y), r: 5 });
      g.appendChild(kruh);
      var konec = cesta[cesta.length - 1];
      var tecka = tvor('circle', 'obzor');
      atr(tecka, { cx: des(konec.x), cy: des(konec.y), r: 4.25 });
      g.appendChild(tecka);
    });
    return g;
  }

  /** Značky podle indexu do řetězce pro bublinu ("nadpis\tpopis|..."),
      nejvýš dvě na den (bklit tooltip: víc se do panelu nevejde). */
  function znackyNaIndexy(znacky, popisky) {
    var mapa = {};
    if (!Array.isArray(znacky)) return mapa;
    znacky.forEach(function (z) {
      var i = (typeof z.index === 'number') ? z.index : popisky.indexOf(z.datum);
      if (i < 0) return;
      var kus = (z.nadpis || '') + '\t' + (z.popis || '');
      mapa[i] = mapa[i] ? (mapa[i].split('|').length < 2 ? mapa[i] + '|' + kus : mapa[i]) : kus;
    });
    return mapa;
  }

  /**
   * VRSTVA ZNAČEK UDÁLOSTÍ (bklit chart-markers.tsx, marker-group.tsx,
   * FAN_RADIUS 50, FAN_ANGLE 160).
   *
   * Kroužek 28 bodů na datu s dotykovým cílem 44 (vkus H2), svislá
   * čárkovaná linka k ose, a víc značek téhož dne ve shluku s odznakem
   * počtu, který se při ťuknutí rozloží do vějíře. Leží v HTML nad
   * svg, ne v něm: dotykový cíl 44 bodů se v svg nedělá a rozměr
   * kresby se tím nemění (shoda.js).
   */
  function vrstvaZnacek(znacky, popisky, body, vyskaDat, okrajOsy) {
    var vrstva = document.createElement('div');
    vrstva.className = 'znacky';
    var podleIndexu = {};
    znacky.forEach(function (z) {
      var i = (typeof z.index === 'number') ? z.index : popisky.indexOf(z.datum);
      if (i < 0 || !body[i]) return;
      (podleIndexu[i] = podleIndexu[i] || []).push(z);
    });
    Object.keys(podleIndexu).forEach(function (klic) {
      var i = Number(klic);
      var skupina = podleIndexu[klic];
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'znacka' + (skupina.length > 1 ? ' shluk' : '');
      /* KROUŽEK NELEZE DO ŽLÁBKU SVISLÉ OSY, 3. září. Kroužek měří
         28 bodů a sedí na svém bodu středem, takže značka na prvním
         bodu, který u kresby se svislou osou leží přesně na jejím
         okraji, přesahovala čtrnáct bodů do žlábku a ležela na
         popiskách osy. Naměřeno na Výhledu 402 v Noci Surface: kroužek
         zabíral x 14 az 42 a popisek "-1.5M" x 0 az 24, tedy deset bodů
         přes znaménko a první číslici. Kroužek se proto zarazí o okraj
         osy; jeho svislá linka zůstává na bodu, takže se poloha
         události pořád čte na bod přesně. */
      el.style.left = des(Math.max(okrajOsy || 0, body[i].x - 14)) + 'px';
      // Kroužek sedí NAD osou, ne na ní: v základně (20 bodů) leží
      // popisky měsíců a značka na jejich řádku je zakryla (změřeno
      // na vzorníku 2. září: kroužek F ležel přes popisek MAR).
      el.style.top = des(Math.max(0, vyskaDat - 30)) + 'px';
      el.setAttribute('aria-label', skupina[0].nadpis || 'Event');
      var ikona = document.createElement('i');
      ikona.className = 'znacka-ikona';
      ikona.textContent = skupina[0].ikona || (skupina[0].nadpis || 'E').slice(0, 1);
      el.appendChild(ikona);
      if (skupina.length > 1) {
        var odznak = document.createElement('i');
        odznak.className = 'znacka-odznak';
        odznak.textContent = String(skupina.length);
        el.appendChild(odznak);
      }
      if (skupina[0].kam) {
        el.setAttribute('data-go', skupina[0].kam);
        if (skupina[0].id) el.setAttribute('data-id', String(skupina[0].id));
      }
      // Zpoždění 40 ms na značku se stropem 200: pět značek dojede
      // za 200 + 270 ms pružiny karty, tedy pod 0,45 s. Pri snizenem
      // pohybu se nekaskaduje a znacka dosedne hned.
      el.style.animationDelay = snizenyPohyb() ? '0ms' :
        Math.min(200, Object.keys(podleIndexu).indexOf(klic) * 40) + 'ms';
      var linka = document.createElement('i');
      linka.className = 'znacka-linka';
      linka.style.left = des(body[i].x) + 'px';
      linka.style.height = des(vyskaDat) + 'px';
      vrstva.appendChild(linka);
      vrstva.appendChild(el);
    });
    return vrstva;
  }

  /**
   * ČÁRA A PLOCHA
   *
   * @param host prvek, do kterého se kreslí. Vyprázdní se.
   * @param o    {
   *   rady:    [{ jmeno, hodnoty: [], plocha, carkovana, tuz, hladko }]
   *            hladko přepne řadu na monotone kubiku; je to volba, ne
   *            default, protože lomená čára ukazuje, kde se měřilo
   *   popisky: [] popisky pod osou (měsíc, datum), jeden na hodnotu.
   *            Volitelné: bez nich zůstane jen stupnice a žádná časová
   *            osa, protože linka bez data by byla rytmus beze smyslu
   *   strop:   horní hrana stupnice. Když chybí, spočítá se ze všech řad.
   *   mez:     hodnota, která se do stupnice musí vejít (odtok na Runwayi)
   *   format:  fn(hodnota) -> text pro osu i pro bublinu
   *   popis:   věta pro odečítač
   *   prazdno: věta pro prázdný stav
   *   legenda: false vypne legendu i u dvou řad
   *
   *   VLNA 15, VOLBY Z BKLIT (@bklitui/ui 0.0.0). Všechno jsou VOLBY,
   *   takže dnešní volání kreslí dnešní graf beze změny:
   *
   *   rady[].konec    dutý prstenec na posledním bodě, tedy značka
   *                   "odsud dál se neměřilo" (line-series-terminal
   *                   -marker.tsx)
   *   rady[].bilance  řada smí pod nulu: úseky se dělí v průsečíku,
   *                   záporný je --pozor čárkovaně 4 3, nula je
   *                   zvýrazněná linka (profit-loss-line.tsx)
   *   rady[].vzor     'srafy' vyplní plochu šrafami místo přechodu,
   *                   tedy odhad místo měření (PatternArea)
   *   rady[].osa      'prava' dá řadě vlastní stupnici vpravo, pro
   *                   druhou jednotku v téže kresbě (y-axis.tsx)
   *   o.osaY          svislá osa vlevo, 28 bodů DOVNITŘ šířky, devět
   *                   bodů a zkrácené číslo (12k, 1.2M)
   *   o.projekce      { rezim: 'sklon' | 'regrese' | 'cil', obzor: 6,
   *                   cil } čárkované pokračování za data; obzor
   *                   rozšiřuje kresbu v bodech a ta roluje
   *   o.pasma         [{ od, do, vzor, hrany, svorky, popisek, osa }]
   *                   pás mezi hodnotami nebo indexy (reference-area)
   *   o.rastr         'tecky' | 'srafy' místo vodicích linek
   *   o.znacky        [{ datum | index, ikona, nadpis, popis, kam, id }]
   *                   události na ose jako HTML vrstva nad kresbou
   *   o.maska         vyblednutí levého a pravého kraje (fade-edges)
   *   o.tween         změna dat cestu PŘETVOŘÍ za 375 ms místo nového
   *                   příchodu (use-animated-y-domains.ts)
   *   o.okno          [od, do] ukáže jen ten úsek řady (kartáč
   *                   K2.okno); s projekcí se nesnáší
   *   o.tvarLegendy   'svisle' pro legendu do sloupce
   * }
   */
  function cara(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var rady = (o.rady || []).filter(function (r) { return r && Array.isArray(r.hodnoty); });
    var vsechny = [];
    rady.forEach(function (r) { vsechny = vsechny.concat(r.hodnoty); });

    host.classList.add('graf-host', 'graf-instrument');
    // Body předchozí kresby se musí přečíst DŘÍV, než se hostitel
    // vyprázdní: tween z nich vychází a po textContent = '' už nejsou.
    var stareTela = host.__telaBodu || null;
    if (!rady.length || !g || g.prazdno(vsechny)) {
      host.textContent = '';
      host.__telaBodu = null;
      prazdno(host, o.prazdno);
      return null;
    }

    // ČASOVÉ OKNO (bklit chart-brush.tsx). Kartáč pod kresbou pošle
    // dvojici indexů a kresba ukáže JEN ten úsek; krok mezi body se
    // NEMĚNÍ, mění se počet bodů, takže se kresba nezvětší ani
    // nezmenší (shoda.js měří šířku na bod). S projekcí se okno
    // nesnáší (bklit to má stejně): projekce dopisuje osu za data
    // a okno by vybíralo z něčeho, co ještě nebylo.
    if (Array.isArray(o.okno) && o.okno.length === 2 && !o.projekce) {
      var i0 = Math.max(0, Math.min(o.okno[0], o.okno[1]));
      var i1 = Math.min(rady[0].hodnoty.length - 1, Math.max(o.okno[0], o.okno[1]));
      if (i1 - i0 >= 1) {
        rady = rady.map(function (rada) {
          var kopie = {};
          for (var kl in rada) if (Object.prototype.hasOwnProperty.call(rada, kl)) kopie[kl] = rada[kl];
          kopie.hodnoty = rada.hodnoty.slice(i0, i1 + 1);
          return kopie;
        });
        if (Array.isArray(o.popisky)) o = zkopirujVolby(o, o.popisky.slice(i0, i1 + 1));
      }
    }

    var r = rozmer(host, o);
    if (o.vyplnit) r.sirka = Math.max(160, host.clientWidth - (o.osaY ? 28 : 0));
    // Implicit full plots get 320px of reading room. Explicit positive pas
    // remains authoritative; kompaktni reads the responsive CSS token.
    if (!(o.pas > 0) && !o.kompaktni && r.pas >= 120) r.pas = Math.max(320, r.pas);
    // SVISLÁ OSA jde DOVNITŘ šířky, ne ven (bklit y-axis.tsx, okraj
    // 28 bodů). Rozšířit kresbu o osu by znamenalo dvě různě široké
    // kresby podle toho, jestli osu má, a shoda.js měří šířku na bod.
    var okrajY = o.osaY ? 28 : 0;
    var vyskaDat = Math.max(8, r.pas - r.zaklad);
    /* OKAP NAHOŘE 13 BODŮ, DO KTERÉHO SE DATA NEMAPUJÍ, 5. září, dráha
       D1 vlny 18. Popisek osy stojí účařím 1 bod NAD svou linkou a
       přetah dvanáctibodového písma je 12 (rámeček 16, sonda
       scratchpad/wf/D1/sonda-kresby.js), takže horní linka stupnice
       musí ležet nejméně 13 bodů pod hranou studny. Do 5. září ležela
       na nule a popisek "2M" sahal em-boxem 1,2 bodu nad studnu
       (pretek-base.txt); pouhé sražení účaří na 12 ho posadilo na
       souseda, protože dílky na Výhledu jsou 22,5 bodu od sebe:
       naměřeno 5. září po prvním kole opravy na 1440, "2M" na účaří 12
       a "1.5M" na 21,5, tedy 0,8 bodu mezi verzálkami
       (scratchpad/wf/D1/snimek-vyhled-1440.png před kolem 2). Strop
       stupnice proto leží na okapu a dno na vyskaDat: Výhled tím má
       167 bodů dat místo 180, svg zůstává 200 a shoda.js měří jeho
       rozměr, ne data. Bez svislé osy okap není, dílek stojí uvnitř
       pod linkou a nic nad ni nesahá. */
    var okapNahore = o.osaY ? 13 : 0;
    function yPodilu(podil) {
      return okapNahore + (vyskaDat - okapNahore) * (1 - podil / 100);
    }
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var druh = host.getAttribute('data-druh') || o.druh || '';
    var formatOsyRadku = (druh && g.formatOsy)
      ? g.formatOsy(druh) : function (x) { return g.cisloKratce(x); };
    var popisky = Array.isArray(o.popisky) ? o.popisky : [];
    var pocet = rady[0].hodnoty.length;

    // BILANCE: řada, která protíná nulu, potřebuje dno POD nulou
    // (bklit profit-loss-line.tsx). Bez něj se záporná hodnota usekne
    // u nuly a graf tvrdí, že peníze nikdy nedojdou; přesně to dělal
    // 60-vyhled.js do 1. září.
    var jeBilance = rady.some(function (rada) { return rada.bilance; });
    var st = g.stupnice(vsechny, o.mez, { bilance: jeBilance });
    var strop = (o.strop > 0) ? o.strop : st.strop;
    var dno = jeBilance ? (st.dno || 0) : 0;
    var rozsah = strop - dno;
    function yHodnoty(v) {
      return yPodilu(Math.max(0, Math.min(1, (v - dno) / rozsah)) * 100);
    }
    var yNuly = yHodnoty(0);

    // PROJEKCE rozšiřuje osu za data (bklit projection-utils.ts): šest
    // měsíců navíc znamená 18 kroků místo 12, tedy 360 bodů místo 240.
    // Krok 20 bodů se NEMĚNÍ a kresba roluje (grafy.css .kresba-roluje);
    // zmenšit krok by dalo dvě různě široké kresby téže appky.
    var obzor = (o.projekce && o.projekce.obzor > 0) ? Math.round(o.projekce.obzor) : 0;

    /* KRESBA SE VEJDE DO VNITŘKU HOSTITELE, vlna HLOUBKA, 2. září,
       opravář dráhy kresby.

       V kůži Surface je hostitel grafu PLÁT s odsazením 12 bodů na
       každou stranu (grafy.css, GRAF JE ZAPUŠTĚNÉ OKNO V PLÁTU)
       a kresba je studna vyříznutá dovnitř. Volající si ale šířku
       měří sám a měří ji přes host.clientWidth, který odsazení POČÍTÁ
       DOVNITŘ (60-vyhled.js:401), nebo ji posílá napevno v bodech
       (20-penize.js:1453 sirka 330). NAMĚŘENO po zapuštění: Výhled
       na 402 dal kresbu 370 bodů širokou do dráhy, jejíž vnitřek má
       346, tedy čára přetekla 24 bodů přes zapuštěné okno a 12 bodů
       i přes vnější hranu plátu.

       ODEČÍTÁ SE ODSAZENÍ, NE SRÁŽÍ NA VNITŘEK. Je to rozdíl, na
       kterém záleží: srážení na vnitřek by v Liquid Glass zasáhlo
       taky, protože Kasa posílá 330 plus 28 na osu, tedy 358 do
       dráhy široké 346, a už dnes tam kresba schválně roluje.
       Odečtení odsazení je proti tomu prokazatelně nulová operace
       všude, kde odsazení není: ve skle je paddingLeft i
       paddingRight nula a šířka se nezmění ani o bod, což je
       podmínka téhle vlny.

       Platí i pro projekci: obzor rozšiřuje kresbu o obzor krát krok
       a krok se počítá ze sirka, takže se sráží obojí naráz
       (naměřeno na Kase: 28 plus 210 plus 3 krát 42 = 364 bodů
       ve skle, po odečtení 24 v Surface 28 plus 186 plus 3 krát
       37,2 = 325,6 do vnitřku 346). */
    var odsazeni = 0;
    try {
      var stH = getComputedStyle(host);
      odsazeni = (parseFloat(stH.paddingLeft) || 0) + (parseFloat(stH.paddingRight) || 0);
    } catch (chyba) { odsazeni = 0; }
    if (odsazeni > 0) r.sirka = Math.max(160, r.sirka - odsazeni);

    /* OKAP SVISLÉ OSY SE MĚŘÍ, NE HÁDÁ, 5. září, dráha D1 vlny 18.
       Osa má 28 bodů a popisek je zarovnaný na 24, takže na text
       zbývá 24 bodů; zkrácené číslo je ale často širší (na Výhledu
       1440 "-1.5M" 32 bodů, "-500k" 33, sonda
       scratchpad/wf/D1/sonda-kresby.js) a vtěsnání je dorazilo na
       levou hranu studny (rezerva vlevo 0, "1.5M" 1,1 bodu v oblouku
       rohu). Osa dostane šířku nejširšího popisku plus 8 bodů od
       hrany (docs/material.md 7.1, řádek r 18) plus 4 body k dílku,
       nejméně 28. ŠÍŘKA KRESBY SE NEMĚNÍ: volající posílá šířku bez
       osy a s 28 počítá (60-vyhled.js sirka minus 28), takže co osa
       potřebuje navíc, ubere se z dat, ne přidá ke kresbě; shoda.js
       měří šířku na bod. */
    if (o.osaY) {
      var nejsirsiOsa = sirkaPopiskuOsy(host, 'kresba cara',
        g.osa(strop, 0, dno).map(function (d) { return formatOsyRadku(d.hodnota, d.hodnota === strop); }));
      var navicOsa = Math.max(0, Math.ceil(nejsirsiOsa) + 12 - okrajY);
      if (navicOsa > 0) { okrajY += navicOsa; r.sirka = Math.max(160, r.sirka - navicOsa); }
    }

    var krokX = (pocet > 1) ? r.sirka / (pocet - 1) : r.sirka;
    var sirkaCela = okrajY + r.sirka + obzor * krokX;

    host.textContent = '';
    var s = tvor('svg', 'kresba cara');
    atr(s, {
      width: des(sirkaCela), height: r.pas,
      viewBox: '0 0 ' + des(sirkaCela) + ' ' + r.pas,
      'data-kresba': 'cara', role: 'img', tabindex: '0'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);
    var defs = tvor('defs');
    s.appendChild(defs);

    // 1. PODKLAD: rastr NEBO vodicí linky, nikdy obojí (bklit Grid vs
    //    Background se vylučují: dvě stupnice pod sebou jsou tapeta).
    var dilky = g.osa(strop, 0, dno);
    var mrez = tvor('g', 'mrez');
    var rastr = o.rastr === false ? null : (o.rastr || null);
    if (rastr) {
      mrez.appendChild(vzorRastru(defs, rastr, okrajY, sirkaCela, vyskaDat));
      // PatternBackground replaces auxiliary gridlines, never the meaningful
      // zero baseline. Signed balances still visibly cross their true zero.
      if (jeBilance) {
        var nulaRastru = tvor('line', 'nula');
        atr(nulaRastru, { x1: okrajY, y1: des(yNuly), x2: des(sirkaCela), y2: des(yNuly) });
        mrez.appendChild(nulaRastru);
      }
    } else {
      var vodiciDilky = dilky.length > 3
        ? [dilky[0], dilky[Math.round((dilky.length - 1) / 2)], dilky[dilky.length - 1]]
        : dilky;
      vodiciDilky.forEach(function (d, i) {
        var y = yPodilu(d.podil);
        var l = tvor('line', d.nula && jeBilance ? 'nula' : (i === 0 ? 'zaklad' : 'vodic'));
        atr(l, { x1: okrajY, y1: des(y), x2: des(sirkaCela), y2: des(y) });
        mrez.appendChild(l);
      });
    }
    // Popisek stupnice: bez svislé osy jen vrchní a prostřední dílek
    // (čtyři čísla nad sebou se v pásu 74 bodů slijou), se svislou
    // osou všechny dílky vlevo, devíti body a zkráceným číslem.
    if (o.osaY) {
      // NEJVÝŠ TŘI POPISKY v pásu pod 120 body: sedm dílků po devíti
      // bodech se do 74 bodů nevejde (rozestup by byl 10,6 bodu na
      // devítibodové písmo) a na vzorníku 2. září se čtyři z nich
      // překrývaly. Bere se dno, střed a strop, tedy to, co stupnici
      // vymezuje; ostatní dílky zůstávají jako linky bez čísla.
      var hustaOsa = vyskaDat < 120 && dilky.length > 3;
      var vybrane = hustaOsa
        ? [dilky[0], dilky[Math.round((dilky.length - 1) / 2)], dilky[dilky.length - 1]]
        : (dilky.length > 5
          ? [dilky[0], dilky[Math.round((dilky.length - 1) / 4)], dilky[Math.round((dilky.length - 1) / 2)],
            dilky[Math.round((dilky.length - 1) * 3 / 4)], dilky[dilky.length - 1]]
          : dilky);
      vybrane.forEach(function (d) {
        var t = tvor('text', 'osa-y');
        /* ÚČAŘÍ NEJMÉNĚ 12, NE 7, 5. září, dráha D1. Přetah
           dvanáctibodového písma měří 12 bodů (rámeček 16, dotah 4,
           sonda scratchpad/wf/D1/sonda-kresby.js), takže při účaří 7
           sahal rámeček 5 bodů nad studnu a em-box brány 1,2 bodu
           (pretek-base.txt, "vyhled osa-y 2M", px1,2). Na dvanácti
           končí rámeček na hraně a em-box 2 body pod ní; horní
           popisek tím stojí o 5 bodů níž pod svou linkou než dřív. */
        atr(t, {
          x: des(okrajY - 4), y: des(Math.max(12, yPodilu(d.podil) - 1)),
          'text-anchor': 'end'
        });
        t.textContent = formatOsyRadku(d.hodnota, d.hodnota === strop);
        cislovka(t, 'osa');
        mrez.appendChild(t);
      });
    } else {
      dilky.forEach(function (d, i) {
        var stred = Math.round((dilky.length - 1) / 2);
        if (i !== dilky.length - 1 && !(dilky.length > 2 && i === stred)) return;
        var t = tvor('text', 'dilek');
        // Dílek bez osy stál na x 0 a účaří 8, tedy v levém horním rohu
        // studny; 8 vodorovně je odsazení pro r 18 (docs/material.md,
        // 7.1) a 12 svisle přetah dvanáctibodového písma (viz osa výš).
        // V appce dnes žádná čára bez svislé osy není (20-penize.js
        // a 60-vyhled.js posílají osaY: true), takže nezměřeno v appce.
        atr(t, { x: 8, y: des(Math.max(12, yPodilu(d.podil) - 3)) });
        t.textContent = druh ? formatOsyRadku(d.hodnota, d.hodnota === strop) : format(d.hodnota);
        // Dílek leží NAD daty, ne vedle nich: bez lemu ho čára přejede.
        cislovka(t, 'uvnitr');
        mrez.appendChild(t);
      });
    }
    s.appendChild(mrez);

    // 2. PÁSMA (bklit reference-area.tsx). Vrstva NAD mřížkou a POD
    //    daty: pásmo je stupnice, ne měření.
    if (Array.isArray(o.pasma) && o.pasma.length) {
      s.appendChild(kresliPasma(defs, o.pasma, okrajY, sirkaCela, vyskaDat, yHodnoty, krokX));
    }

    // 3. TĚLA ŘAD. Řada s osou 'prava' má vlastní stupnici (bklit
    //    biaxiální yAxisId): commity vlevo, řádky vpravo, dvě jednotky
    //    v jedné kresbě bez toho, aby se jedna z nich zplacatila.
    var stropPravy = 0;
    rady.forEach(function (rada) {
      if (rada.osa !== 'prava') return;
      var m = g.stupnice(rada.hodnoty, 0).strop;
      if (m > stropPravy) stropPravy = m;
    });
    var tela = rady.map(function (rada) {
      var mujStrop = (rada.osa === 'prava' && stropPravy > 0) ? stropPravy : strop;
      var mojeDno = (rada.osa === 'prava') ? 0 : dno;
      var body = g.radaBodu(rada.hodnoty, {
        sirka: r.sirka, vyska: vyskaDat - okapNahore, strop: mujStrop, dno: mojeDno
      });
      // Osa posune body doprava o okraj svislé osy a okap dolů o pásmo
      // nad stupnicí; hodnoty se nemění.
      if (okrajY) body.forEach(function (b) { b.x += okrajY; });
      if (okapNahore) body.forEach(function (b) { if (b.y !== null) b.y += okapNahore; });
      return body;
    });
    if (stropPravy > 0) {
      g.osa(stropPravy).forEach(function (d) {
        var t = tvor('text', 'osa-y prava');
        // Týž přetah 12 jako u levé osy výš (rámeček 16, dotah 4).
        atr(t, {
          x: des(okrajY + r.sirka), y: des(Math.max(12, yPodilu(d.podil) - 1)),
          'text-anchor': 'end'
        });
        t.textContent = g.cisloKratce(d.hodnota);
        cislovka(t, 'osa');
        mrez.appendChild(t);
      });
    }

    // 4. ČASOVÁ OSA ZA DATY, tiché svislé linky na popsaných dnech.
    var krokCasu = popisky.length ? g.krokPopisku(pocet, 45) : 0;
    if (krokCasu && pocet > 2 && !rastr) {
      var casova = tvor('g', 'casova');
      tela[0].forEach(function (b, i) {
        if (i % krokCasu !== 0 || i === 0 || i === pocet - 1 || !popisky[i]) return;
        var l = tvor('line', 'cas-vodic');
        atr(l, { x1: des(b.x), y1: des(okapNahore), x2: des(b.x), y2: des(vyskaDat) });
        casova.appendChild(l);
      });
      if (casova.childNodes.length) s.appendChild(casova);
    }

    // 5. PLOCHY A ČÁRY. Plocha jde první, aby ležela pod čárou.
    //    Maska krajů (bklit fade-edges.ts) se věší na celou skupinu
    //    dat, ne na každou cestu: jedna maska, jeden okraj.
    var dataG = tvor('g', 'data');
    if (o.maska) {
      var idM = noveId('maska');
      var maska = tvor('mask');
      atr(maska, { id: idM, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: des(sirkaCela), height: r.pas });
      var lgM = tvor('linearGradient');
      var idG = noveId('maskag');
      atr(lgM, { id: idG, gradientUnits: 'userSpaceOnUse', x1: okrajY, y1: 0, x2: des(sirkaCela), y2: 0 });
      [['0%', 0], ['10%', 1], ['90%', 1], ['100%', 0]].forEach(function (z) {
        var stop = tvor('stop');
        atr(stop, { offset: z[0], 'stop-color': '#fff', 'stop-opacity': z[1] });
        lgM.appendChild(stop);
      });
      defs.appendChild(lgM);
      var rectM = tvor('rect');
      atr(rectM, { x: 0, y: 0, width: des(sirkaCela), height: r.pas, fill: 'url(#' + idG + ')' });
      maska.appendChild(rectM);
      defs.appendChild(maska);
      dataG.setAttribute('mask', 'url(#' + idM + ')');
    }

    rady.forEach(function (rada, k) {
      var body = tela[k];
      var trida = 'rada r' + k + (rada.tuz ? ' ' + rada.tuz : '');
      var hladko = !!rada.hladko;
      if (rada.plocha) {
        var vypln;
        if (rada.vzor === 'srafy') {
          // Šrafovaná plocha říká ODHAD (bklit PatternArea): vážená
          // předpověď není totéž co změřený měsíc a barva by to
          // neřekla, protože akcent je jenom jeden.
          vypln = 'url(#' + srafyId(defs) + ')';
        } else {
          var p = prechod(trida);
          // Přechod jde do SDÍLENÉHO defs nahoře, ne jako druhý uzel
          // <defs> vedle dat: dvě defs v jednom svg jsou platné, ale
          // pořadí uzlů se pak řídí tím, kdo kreslil dřív, a odkaz
          // url(#id) by v Safari ukazoval na uzel, který ještě nestojí.
          while (p.defs.firstChild) defs.appendChild(p.defs.firstChild);
          vypln = 'url(#' + p.id + ')';
        }
        var pl = tvor('path', trida + ' vypln' + (rada.vzor ? ' vzor' : ''));
        atr(pl, { d: cestaPlochy(body, jeBilance ? yNuly : vyskaDat, hladko), fill: vypln });
        dataG.appendChild(pl);
      }
      if (rada.bilance) {
        // ÚSEKY NAD NULOU A POD NÍ, dělené v průsečíku
        // (interpolateZeroCrossing: t = a / (a - b)). Záporný úsek je
        // --pozor A ČÁRKOVANĚ 4 3, aby se poznal i bez barvy: závažnost
        // barvou doktrína zakazuje, ale --pozor už v appce nese Overdue
        // a Delete a chybějící peníze jsou tentýž stav.
        usekyBilance(body, yNuly).forEach(function (usek) {
          var c = tvor('path', trida + ' cara' + (usek.zaporny ? ' zaporny' : '') + (rada.carkovana ? ' carkovana' : ''));
          atr(c, { d: cestaLomena2(usek.body) });
          dataG.appendChild(c);
        });
      } else {
        var dCary = cestaCary(body, hladko);
        /* SVIT POD ČÁROU, vlna HLOUBKA. Táž cesta o 1,5 bodu níž,
           tence a skoro průhledně (grafy.css, .sk-svit): na dně
           studny tím čára SEDÍ, místo aby nad ním visela. Není to
           vržený stín: stín by čáře přidal druhou, silnější osu
           a hodnota by se dala číst dvakrát, což je přesně to, co
           tenhle soubor u kresby dat zakazuje. Kreslí se před
           čarou, tedy pod ni, a mimo kůži Surface se neukáže
           (display: none), aby se sklo nezměnilo ani o bod. */
        var sv = tvor('path', 'sk-svit');
        atr(sv, { d: dCary });
        dataG.appendChild(sv);
        var c2 = tvor('path', trida + ' cara' + (rada.carkovana ? ' carkovana' : ''));
        atr(c2, { d: dCary });
        dataG.appendChild(c2);
      }
      // Samples remain at their exact mapped positions. A point is not
      // interpolated data: only finite supplied observations receive one.
      body.forEach(function (bod, index) {
        if (bod.y === null || !isFinite(bod.y) || index === body.length - 1) return;
        if (body.length > 24 && index % Math.ceil(body.length / 12)) return;
        var halo = tvor('circle', trida + ' vzorek-halo');
        atr(halo, { cx: des(bod.x), cy: des(bod.y), r: 6, 'aria-hidden': 'true' });
        dataG.appendChild(halo);
        var sample = tvor('circle', trida + ' vzorek');
        atr(sample, { cx: des(bod.x), cy: des(bod.y), r: 3, 'aria-hidden': 'true' });
        dataG.appendChild(sample);
      });
      // KONCOVÝ PRSTENEC (bklit line-series-terminal-marker.tsx): dutý
      // kroužek na posledním bodě říká, kde měření končí a kde by
      // začínala projekce. Plná tečka by vypadala jako další hodnota.
      if (rada.konec) {
        var posl = null;
        body.forEach(function (b) { if (b.y !== null) posl = b; });
        if (posl) {
          var koncovyHalo = tvor('circle', trida + ' vzorek-halo');
          atr(koncovyHalo, { cx: des(posl.x), cy: des(posl.y), r: 8.5, 'aria-hidden': 'true' });
          dataG.appendChild(koncovyHalo);
          var kruh = tvor('circle', trida + ' konec-rady');
          atr(kruh, { cx: des(posl.x), cy: des(posl.y), r: 5 });
          dataG.appendChild(kruh);
        }
      }
    });
    s.appendChild(dataG);

    // 6. PROJEKCE (bklit projection-line.tsx, projection-utils.ts).
    //    Kreslí se MIMO masku a mimo odhalení: obzor má stát hned,
    //    protože to není měření, které by se odkrývalo.
    if (obzor) {
      s.appendChild(kresliProjekci(rady, tela, o.projekce, obzor, krokX, yHodnoty, strop, dno));
    }

    // 7. HODNOTA U POSLEDNÍHO BODU PRVNÍ PLOCHÉ ŘADY (vlna 8).
    var plochova = -1, cifraKon = null, koncovy = null;
    rady.forEach(function (rada, k) { if (plochova < 0 && rada.plocha) plochova = k; });
    if (plochova >= 0 && !obzor) {
      tela[plochova].forEach(function (b) {
        if (b.y !== null && b.hodnota !== null && b.hodnota !== undefined) koncovy = b;
      });
      if (koncovy) {
        cifraKon = tvor('text', 'kon-cifra');
        atr(cifraKon, {
          x: des(Math.min(koncovy.x, sirkaCela - 8)),
          y: des(Math.max(9, koncovy.y - 7)),
          'text-anchor': 'end'
        });
        cifraKon.textContent = format(koncovy.hodnota);
        // Koncová hodnota leží NA kresbě, tedy na ploše i na čáře; lem
        // je jediné, co ji tam udrží čitelnou (viz lem() nahoře).
        cislovka(cifraKon, 'konec');
        s.appendChild(cifraKon);
      }
    }

    // 8. POPISKY POD OSOU.
    if (popisky.length && r.zaklad > 0) {
      tela[0].forEach(function (b, i) {
        if (i % krokCasu !== 0 || !popisky[i]) return;
        var t = tvor('text', 'popisek');
        var x = b.x, kotva = 'middle';
        if (i === 0) { x = okrajY; kotva = 'start'; }
        if (i === pocet - 1 && !obzor) { x = sirkaCela; kotva = 'end'; }
        // Dotah dvanáctibodového písma jsou 4 body (sonda D1, 5. září):
        // na pas minus 3 sahal rámeček bod pod dno studny (getBBox
        // minus 1 na Výhledu) a ořez by ubral dotah písmene p v Sep.
        atr(t, { x: des(x), y: r.pas - 4, 'text-anchor': kotva });
        t.textContent = popisky[i];
        s.appendChild(t);
      });
    }

    // 9. CÍLE BUBLINY. Sloupec přes celou výšku, ne bod na čáře.
    var cileG = tvor('g', 'cile');
    var sirkaSloupce = pocet > 1 ? r.sirka / (pocet - 1) : r.sirka;
    var znackyPodleIndexu = znackyNaIndexy(o.znacky, popisky);
    for (var i = 0; i < pocet; i++) {
      var b = tela[0][i];
      var g1 = tvor('g', 'cil');
      var x0 = Math.max(okrajY, b.x - sirkaSloupce / 2);
      var w = Math.min(sirkaCela - x0, sirkaSloupce);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x0), y: 0, width: des(w), height: r.pas });
      g1.appendChild(hit);
      g1.setAttribute('data-x', des(b.x));
      g1.setAttribute('data-index', String(i));
      g1.setAttribute('data-zaklad-y', des(vyskaDat));
      if (popisky[i]) g1.setAttribute('data-pilulka', popisky[i]);
      var radky = [], tecky = [];
      tela.forEach(function (body, k) {
        var bod2 = body[i];
        if (!bod2 || bod2.y === null) return;
        // Tečka na řadě: prstenec (bklit dotVariant ring), ne plná
        // tečka, aby se pod ní dala přečíst čára.
        var t2 = tvor('circle', 'tecka t' + k + (rady[k].tuz ? ' ' + rady[k].tuz : ''));
        atr(t2, { cx: des(bod2.x), cy: des(bod2.y), r: 3 });
        g1.appendChild(t2);
        radky.push((rady[k].jmeno ? rady[k].jmeno + ' ' : '') + format(bod2.hodnota));
        tecky.push('r' + k);
      });
      g1.setAttribute('data-bublina', [popisky[i] || ''].concat(radky).join('\n'));
      g1.setAttribute('data-tecky', tecky.join(' '));
      if (znackyPodleIndexu[i]) g1.setAttribute('data-znacky', znackyPodleIndexu[i]);
      cileG.appendChild(g1);
    }

    s.appendChild(cileG);
    host.appendChild(s);
    jednotkoveCesty(s);
    // Az tady, ne u bodu 7: usadCifru měří šířku textu a getBBox nad
    // odpojeným SVG vrací nuly. Jednotkové cesty tu stojí s ním,
    // takže se obojí drží pohromadě.
    if (cifraKon && koncovy) usadCifru(cifraKon, tela, koncovy, vyskaDat);

    /* ČÍSLA AZ TEĎ, NAD ŽIVOU KRESBOU (vlna 3. září). Všechny tři
       kroky potřebují ZMĚŘENÝ text, a ten zná jedině prohlížeč nad
       vloženým svg; nad odpojeným vrací getBoundingClientRect nuly,
       stejně jako getBBox u usadCifru výš.

       Pořadí je dané: dno písma se musí zapsat DŘÍV, než se měří šířky,
       jinak by se prořeďovalo podle písma, které tam nakonec nebude,
       a vtěsnání musí přijít DŘÍV než prořeďování, protože krajní
       popisek posouvá (důvod a naměřená čísla u prored výš). */
    dnoPisma(s);
    vtesnej(s);
    stavCisel(s, prored(s.querySelectorAll('text.popisek'), 6));
    ozvi(s);

    // 10. ZNAČKY UDÁLOSTÍ jako HTML vrstva NAD svg (bklit
    //     chart-markers.tsx). Leží mimo svg schválně: kroužek 28 bodů
    //     musí mít dotykový cíl 44 (vkus H2) a ten se v svg nedělá.
    if (Array.isArray(o.znacky) && o.znacky.length) {
      host.appendChild(vrstvaZnacek(o.znacky, popisky, tela[0], vyskaDat, okrajY));
    }

    // 11. LEGENDA. Jen když je řad víc než jedna.
    if (rady.length > 1 && o.legenda !== false) {
      var leg = legenda(rady.map(function (rada, k) {
        return { jmeno: rada.jmeno, trida: 'r' + k + (rada.tuz ? ' ' + rada.tuz : '') + (rada.carkovana ? ' carkovana' : ''), index: k };
      }), { tvar: o.tvarLegendy });
      leg.__kresba = s;
      host.appendChild(leg);
    }
    // Rolování zapíná jenom projekce: bez ní se kresba do dráhy vejde.
    if (sirkaCela > r.sirka + okrajY) host.classList.add('kresba-roluje');

    // 12. TWEEN MÍSTO NOVÉHO PŘÍCHODU (bklit use-animated-y-domains.ts,
    //     revealSignature). Přepnutí Month a Year nebo Me a Everyone
    //     mění DATA, ne kresbu: kdyby se čára pokaždé kreslila znovu
    //     od prázdna, tvrdil by graf, že se právě načetl. Když má nová
    //     kresba stejný počet bodů jako ta, která tu stála, cesty se
    //     PŘETVAŘUJÍ ze starých bodů do nových za 375 ms (MUI complex;
    //     bklit má 500, což je nad stropem 0,45 s).
    if (o.tween && stareTela && stareTela.length === tela.length &&
        stareTela[0].length === tela[0].length) {
      tweenCest(s, stareTela, tela, rady, jeBilance, yNuly);
    }
    host.__telaBodu = tela;
    // Dva ze tří živých volání K.cara nemají tabulku; odčítač proto nemůže přečíst konkrétní body.
    // Řádky bereme ze stejných sérií po kresbě, bez dalšího výpočtu.
    var vrstva = o;
    if (!Array.isArray(o.tabulka) || !o.tabulka.length) {
      var radkyAlternativy = [];
      rady.forEach(function (rada, indexRady) {
        rada.hodnoty.forEach(function (hodnota, indexBodu) {
          var popisekBodu = popisky[indexBodu] || 'Point ' + (indexBodu + 1);
          var popisekRady = rada.jmeno || 'Series ' + (indexRady + 1);
          var chybi = hodnota === null || hodnota === undefined || hodnota === '' || !isFinite(Number(hodnota));
          radkyAlternativy.push({
            popis: String(popisekRady) + ', ' + String(popisekBodu),
            hodnota: chybi ? 'No data' : format(hodnota)
          });
        });
      });
      if (radkyAlternativy.length) {
        vrstva = zkopirujVolby(o, o.popisky);
        vrstva.tabulka = radkyAlternativy;
        vrstva.nadpisTabulky = o.nadpisTabulky ||
          (o.popis ? o.popis + (o.jednotka ? ' (' + o.jednotka + ')' : '') : 'Chart data');
      }
    }
    pouzijVrstvu(host, s, vrstva);
    return s;
  }

  /**
   * Přetvoření cest ze starých bodů do nových. Interpoluje se
   * v BODECH, ne v řetězci cesty: dvě cesty o stejném počtu bodů mají
   * stejný počet příkazů, ale prohlížeč mezi řetězci přejíždět neumí
   * a mezi čísly ano. Jeden rAF na snímek, 375 ms, pak se cesty
   * nastaví napevno a smyčka končí.
   */
  function tweenCest(svg, stara, nova, rady, jeBilance, yNuly) {
    var cesty = svg.querySelectorAll('path.cara');
    if (!cesty.length) return;
    if (snizenyPohyb()) return;
    svg.classList.add('bez-prichodu');
    var start = 0;
    var DOBA = 375;
    function krok(cas) {
      if (!start) start = cas;
      var t = Math.min(1, (cas - start) / DOBA);
      // easeOut z doktríny (MUI decelerated): rychle ven, měkce doma.
      var e = 1 - Math.pow(1 - t, 3);
      for (var k = 0; k < nova.length && k < cesty.length; k++) {
        var body = nova[k].map(function (b, i) {
          var a = stara[k][i];
          if (!a || a.y === null || b.y === null) return b;
          return { x: b.x, y: a.y + (b.y - a.y) * e, hodnota: b.hodnota };
        });
        cesty[k].setAttribute('d', rady[k] && rady[k].bilance
          ? usekyBilance(body, yNuly).map(function (u) { return cestaLomena2(u.body); }).join(' ')
          : cestaCary(body, !!(rady[k] && rady[k].hladko)));
      }
      if (t < 1) requestAnimationFrame(krok);
      else svg.classList.remove('bez-prichodu');
    }
    requestAnimationFrame(krok);
  }

  /** Plocha pod čárou. Je to čára, které se řeklo, ať se vybarví: dva
      typy grafu se stejnou anatomií jsou v Rechartu taky jedna kresba
      (Area je Line s fill). */
  function plocha(host, o) {
    o = o || {};
    var rady = (o.rady || []).map(function (r, i) {
      if (i > 0 || r.plocha === false) return r;
      var kopie = {};
      for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) kopie[k] = r[k];
      kopie.plocha = true;
      return kopie;
    });
    var kopie = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) kopie[k] = o[k];
    kopie.rady = rady;
    return cara(host, kopie);
  }

  /**
   * JISKRA do řádku seznamu.
   *
   * Řada bez osy, bez popisků a bez legendy: je to popisek řádku, ne
   * měřidlo. Šířku drží --jiskra-sirka a výšku --jiskra-pas, tedy dva
   * body v CSS, ne procenta řádku, takže se jiskra na stole nenatáhne.
   *
   * @param o { hodnoty, popisky, strop, format, popis, jednotka }
   */
  function jiskra(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var hodnoty = Array.isArray(o.hodnoty) ? o.hodnoty : [];
    host.textContent = '';
    host.classList.add('graf-host');
    if (!g || g.prazdno(hodnoty)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = o.sirka > 0 ? o.sirka : t('--jiskra-sirka', 120);
    var vyska = o.pas > 0 ? o.pas : t('--jiskra-pas', 18);
    var cil = typeof o.cil === 'number' && isFinite(o.cil) && o.cil >= 0 ? o.cil : null;
    var strop = (o.strop > 0) ? o.strop : g.stupnice(hodnoty, cil).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    // Čára se kreslí uvnitř tahu, ne na hraně: bod na nule by měl
    // půlku tahu pod plochou a usekl by se.
    var okraj = 2;
    var body = g.radaBodu(hodnoty, {
      sirka: sirka, vyska: Math.max(2, vyska - okraj * 2), strop: strop
    }).map(function (b) {
      if (b.y !== null) b.y += okraj;
      return b;
    });

    var s = tvor('svg', 'kresba jiskra');
    atr(s, {
      width: sirka, height: vyska,
      viewBox: '0 0 ' + sirka + ' ' + vyska, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);
    if (cil !== null && cil <= strop) {
      var voditko = tvor('line', 'cil-vodic');
      var cy = okraj + (1 - cil / strop) * Math.max(2, vyska - okraj * 2);
      atr(voditko, { x1: 0, y1: des(cy), x2: sirka, y2: des(cy), 'aria-hidden': 'true' });
      s.appendChild(voditko);
    }
    var p = prechod('rada r0');
    s.appendChild(p.defs);
    var pl = tvor('path', 'rada r0 vypln');
    atr(pl, { d: cestaPlochy(body, vyska - okraj), fill: 'url(#' + p.id + ')' });
    s.appendChild(pl);
    var c = tvor('path', 'rada r0 cara');
    atr(c, { d: cestaCary(body) });
    s.appendChild(c);

    // Statické značky řady. Nejméně a nejvíc tlumeně, poslední hodnota
    // plnou tuší: řádek seznamu si na tři čísla vzpomene i bez najetí,
    // a tím nejmenším je kraj řady a dnešek. Značky leží POD cíli, aby
    // jim průhledný sloupec bubliny nestál v cestě.
    var idxMin = -1, idxMax = -1, idxKon = -1;
    body.forEach(function (b, i) {
      if (b.y === null || b.hodnota === null) return;
      if (idxMin < 0 || b.hodnota < body[idxMin].hodnota) idxMin = i;
      if (idxMax < 0 || b.hodnota > body[idxMax].hodnota) idxMax = i;
      idxKon = i;
    });
    var znacky = tvor('g', 'znacky');
    [[idxMin, 'min'], [idxMax, 'max']].forEach(function (z) {
      // Na místě poslední hodnoty by se tečky nakupily na jedno místo;
      // ta nese plnou tuš, takže vyhrává, a tlumená tam nemá co dělat.
      // Rovná řada má min, max i konec na jednom bodě, tedy jen konec.
      if (z[0] < 0 || z[0] === idxKon) return;
      var b = body[z[0]];
      var t = tvor('circle', 'znacka ' + z[1]);
      atr(t, { cx: des(b.x), cy: des(b.y), r: 2 });
      znacky.appendChild(t);
    });
    if (idxKon >= 0) {
      var bk = body[idxKon];
      var tk = tvor('circle', 'znacka konec');
      atr(tk, { cx: des(bk.x), cy: des(bk.y), r: 2.5 });
      znacky.appendChild(tk);
    }
    if (znacky.childNodes.length) s.appendChild(znacky);

    var cileG = tvor('g', 'cile');
    var krok = body.length > 1 ? sirka / (body.length - 1) : sirka;
    body.forEach(function (b, i) {
      var g1 = tvor('g', 'cil');
      var x0 = Math.max(0, b.x - krok / 2);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x0), y: 0, width: des(Math.min(sirka - x0, krok)), height: vyska });
      g1.appendChild(hit);
      g1.setAttribute('data-x', des(b.x));
      // Tečka pod prstem se kreslí jen tam, kde už žádná statická značka
      // nestojí; jinak by najetí na kraj řady zdvojilo kruh.
      if (b.y !== null && i !== idxMin && i !== idxMax && i !== idxKon) {
        var tecka = tvor('circle', 'tecka t0');
        atr(tecka, { cx: des(b.x), cy: des(b.y), r: 2.5 });
        g1.appendChild(tecka);
      }
      var popis = (o.popisky && o.popisky[i]) ? o.popisky[i] : '';
      var hodnota = (b.hodnota === null) ? '' : format(b.hodnota) +
        (o.jednotka ? ' ' + o.jednotka : '');
      g1.setAttribute('data-bublina', (popis ? popis + '\n' + hodnota : hodnota) +
        (cil !== null && o.cilPopis ? '\n' + o.cilPopis : ''));
      cileG.appendChild(g1);
    });

    s.appendChild(cileG);
    host.appendChild(s);
    jednotkoveCesty(s);

    // POSLEDNÍ HODNOTA ČÍSLEM, 3. září (David: "aby čísla na nich byly
    // co nejvíce citelně"). Pravidlo, kam číslo patří a kdy se pro něj
    // nenajde místo, drží koncoveCislo() výš; sdílí ho jiskra roku na
    // Kase, která staví vlastní svg o týchž rozměrech.
    if (idxKon >= 0 && body[idxKon].hodnota !== null && o.cislo !== false) {
      koncoveCislo(s, {
        sirka: sirka, vyska: vyska,
        y: body[idxKon].y, text: format(body[idxKon].hodnota)
      });
    } else {
      stavCisel(s, 'zadna');
    }
    pristupny(s);
    // Jiskra nemá viditelnou osu, proto k ní patří zavřená tabulka s přesnými hodnotami.
    // Souhrn je dostupný z klávesnice i čtečky bez najetí na graf.
    var vrstva = o;
    if (!Array.isArray(o.tabulka) || !o.tabulka.length) {
      var radkyAlternativy = hodnoty.map(function (hodnota, i) {
        var popisek = o.popisky && o.popisky[i] ? o.popisky[i] : 'Point ' + (i + 1);
        var chybi = hodnota === null || hodnota === undefined || hodnota === '' || !isFinite(Number(hodnota));
        return { popis: String(popisek), hodnota: chybi ? 'No data' : format(hodnota) };
      });
      if (radkyAlternativy.length) {
        vrstva = zkopirujVolby(o, o.popisky);
        vrstva.tabulka = radkyAlternativy;
        vrstva.nadpisTabulky = o.nadpisTabulky ||
          (o.popis ? o.popis + (o.jednotka ? ' (' + o.jednotka + ')' : '') : 'Chart data');
      }
    }
    pouzijVrstvu(host, s, vrstva);
    return s;
  }

  /**
   * POPISEK VE STŘEDU PRSTENCE SE MUSÍ VEJÍT DO DÍRY, 2. září,
   * opravář dráhy kresby.
   *
   * Naměřeno kritikem: GitHub, popisek "languages" 78 bodů proti díře
   * 96 minus dvakrát 12 = 72, tedy 3 body přes tah na každé straně;
   * Board, popisek "average" 59 proti vnitřní díře 48. Konce písmen
   * pak leží na tahu prstence a nedají se přečíst. Průměr prstence
   * se od tohohle kola bere z dráhy (výš), takže díra měří 144 a
   * obojí se vejde; tohle je pojistka pro dráhy, kde se nevejde.
   *
   * Zmenšit písmo nejde: doktrína drží dno stupnice na 12 bodech
   * (docs/03-design.md) a devítka byla přesně ta vada, kterou tohle
   * kolo jinde odstraňovalo. Ubírají se proto PRVKY, ne body, jak to
   * doktrína u kresby žádá: nejdřív se zkusí první slovo (languages
   * zůstane languages, "average load" se zkrátí na "average"), a když
   * se ani to nevejde, popisek odejde a jeho text zůstane v aria-label
   * kresby, v legendě a v bublině. Popisek, který se nedá přečíst,
   * není popisek.
   *
   * Měří se getComputedTextLength, tedy skutečná délka i s prostrkáním
   * 0,08 em, které --stred-popis nese; odhad z počtu znaků by u téhož
   * textu vyšel o 8 bodů kratší.
   */
  /* SOUMĚRNÉ POSAZENÍ DVOJICE VE STŘEDU (prstenec, prstence, budík,
     měrák). Rozestup základen se bere ze SKUTEČNÝCH velikostí písma,
     tedy z toho, co nad kresbou stojí v grafy.css, ne z čísla zapsaného
     při kreslení: kdo velikost v CSS změní, dostane správný rozestup
     zadarmo. Verzálka 0,72 velikosti a horní dotah 0,78 jsou poměry
     rodiny, kterou appka používá; naměřeno na dvanáctibodovém písmu,
     kde verzálka měří 8,7 bodu.
     Vystavuje se pro kresby.js, protože prstence a budík mají tentýž
     střed a druhá kopie by se s touhle rozešla. */
  function usadStred(svg, stredY) {
    if (!svg || !svg.isConnected) return;
    var cifra = svg.querySelector('.stred-cifra');
    if (!cifra) return;
    var pod = svg.querySelector('.stred-popis');
    function vel(el) {
      var v = parseFloat(getComputedStyle(el).fontSize);
      return (isFinite(v) && v > 0) ? v : 12;
    }
    var vc = vel(cifra);
    if (!pod) {
      cifra.setAttribute('y', des(stredY + vc * 0.36));
      return;
    }
    var vp = vel(pod);
    var rozestup = vc * 0.72 + vp * 0.78;
    // Souměrně kolem středu: verzálka cifry nahoře, účaří popisku dole.
    var celek = vc * 0.72 + rozestup - vp * 0.78 + vp * 0.72;
    var horni = stredY - celek / 2 + vc * 0.72;
    cifra.setAttribute('y', des(horni));
    pod.setAttribute('y', des(horni + rozestup));
  }

  function usadPopisStredu(svg, sirkaDiry) {
    if (!svg || !svg.isConnected) return;
    var pod = svg.querySelector('.stred-popis');
    if (!pod) return;
    var maxi = sirkaDiry - 8;
    if (!(maxi > 0)) { pod.remove(); return; }
    function delka() {
      try { return pod.getComputedTextLength(); } catch (chyba) { return 0; }
    }
    var d = delka();
    if (!d || d <= maxi) return;
    var prvni = String(pod.textContent || '').split(/\s+/)[0] || '';
    if (prvni && prvni !== pod.textContent) {
      pod.textContent = prvni;
      d = delka();
      if (!d || d <= maxi) return;
    }
    pod.remove();
  }

  /**
   * PRSTENEC pro podíly.
   *
   * Kreslí se jedním kruhem na díl a stroke-dasharray, ne oblouky:
   * díl je pak dvojice čísel a dotočení umí CSS samo. Mezera mezi díly
   * je paddingAngle z Rechartu (polar/Pie.js), jen v bodech obvodu.
   *
   * @param o { dily: [{ jmeno, hodnota, tuz }], format, stred, popis,
   *            prazdno, jednotka, mezera }
   *            stred nese hlavní číslo do středu (text, nebo false ho
   *            vypne), mezera je šíře díry mezi díly v bodech obvodu;
   *            bez ní dvě procenta obvodu, nejvýš šest bodů
   */
  function prstenec(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var dily = (o.dily || []).filter(function (d) { return d && typeof d.hodnota === 'number' && isFinite(d.hodnota) && d.hodnota >= 0; });
    host.textContent = '';
    host.classList.add('graf-host');
    var hodnoty = dily.map(function (d) { return d.hodnota; });
    if (!g || g.prazdno(hodnoty)) {
      prazdno(host, o.prazdno);
      return null;
    }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    /* PRŮMĚR Z DRÁHY, SE STROPEM, 2. září, opravář dráhy kresby.
       Kritik telefonu i stolu naměřili prstenec 96 bodů v dráze 346
       (Kasa, 250 bodů prázdna) a 355 (GitHub, 259 prázdna); díra
       prstence pak měří 96 minus dvakrát 12 = 72 bodů a popisek
       "languages" v ní 78, tedy tři body přes tah na každé straně
       (nález N8). Průměr se proto bere z dráhy, ale se STROPEM
       --kolac-max 168: bez stropu by kruh v dráze 733 na stole byl
       zvětšená součástka, a to doktrína zakazuje výslovně
       (docs/03-design.md, "na stole je víc sloupců, nikdy zvětšené
       součástky"). Se stropem vyjde 168 na 402 i na 1440 stejně,
       díra měří 144 a popisek se do ní vejde s rezervou 66 bodů.
       Kdo pošle o.velikost, dostane ji na bod přesně; úzká dráha pod
       160 body propadne na token 96, jak propadala. */
    var lano = (window.Etalon.kresby && window.Etalon.kresby.sirkaDrahy)
      ? window.Etalon.kresby.sirkaDrahy(host) : 0;
    var velikost = o.velikost > 0 ? o.velikost
      : Math.min(lano || t('--kolac-prstenec', 96), t('--kolac-max', 168));
    var tah = o.tah > 0 ? o.tah : t('--kolac-prstenec-tah', 12);
    // Reserve a calibrated outer scale without enlarging the SVG box.
    // Tick marks denote percent of the complete circle, never extra data.
    var okrajDialu = velikost >= 90 ? 10 : 4;
    var polomer = (velikost - tah) / 2 - okrajDialu;
    var obvod = 2 * Math.PI * polomer;
    // Mezera patří mezi díly, ne kolem nich: jeden díl je celý kruh
    // a díra by v něm byla díra v datech, kterou nikdo nezměřil.
    var mezera = dily.length > 1
      ? ((typeof o.mezera === 'number' && isFinite(o.mezera) && o.mezera >= 0)
         ? o.mezera : Math.min(obvod * 0.02, 6))
      : 0;
    var kusy = g.kruh(hodnoty, { obvod: obvod, mezera: mezera });
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var soucet = hodnoty.reduce(function (a, x) { return a + (x > 0 ? x : 0); }, 0);

    var s = tvor('svg', 'kresba prstenec');
    atr(s, {
      width: velikost, height: velikost,
      viewBox: '0 0 ' + velikost + ' ' + velikost, role: 'img', tabindex: '0'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);
    var stred = velikost / 2;

    // Otočení o čtvrt kruhu: díly začínají nahoře, ne vpravo. Kdo čte
    // podíl, čte ho od dvanácti hodin.
    var kalibrace = tvor('g', 'dial-kalibrace');
    for (var tick = 0; tick < 50; tick++) {
      var angle = tick / 50 * Math.PI * 2 - Math.PI / 2;
      var outer = velikost / 2 - 1;
      var inner = outer - (tick % 5 === 0 ? 5 : 2.5);
      kalibrace.appendChild(atr(tvor('line', tick % 5 === 0 ? 'hlavni' : ''), {
        x1: des(stred + Math.cos(angle) * inner), y1: des(stred + Math.sin(angle) * inner),
        x2: des(stred + Math.cos(angle) * outer), y2: des(stred + Math.sin(angle) * outer)
      }));
    }
    s.appendChild(kalibrace);
    s.appendChild(atr(tvor('circle', 'dial-stred'), { cx: stred, cy: stred, r: Math.max(1, polomer - tah / 2 - 4) }));
    var kolo = tvor('g', 'kolo');
    atr(kolo, { transform: 'rotate(-90 ' + stred + ' ' + stred + ')' });

    /* DRÁŽKA POD DÍLY, vlna HLOUBKA. Prstenec do téhle chvíle neměl
       tloušťku: díly ležely na prázdnu a tam, kde data nedosáhla
       (jeden díl na 40 procent), zbyla díra bez dna. Celý kruh
       v barvě dráhy (--graf-draha, ve Dni #bfc6d2, proti dnu studny
       1,35:1) z toho dělá žlábek, ve kterém data leží. Kreslí se
       jako první, tedy pod díly, a je to nádoba, ne data, takže
       hloubku brát smí (viz grafy.css, SKEUOMORFNÍ REŽIM). */
    var drazka = tvor('circle', 'drazka');
    atr(drazka, { cx: stred, cy: stred, r: des(polomer), 'stroke-width': tah });
    kolo.appendChild(drazka);

    kusy.forEach(function (k, i) {
      var d = dily[k.i];
      var c = tvor('circle', 'dil cil' + (d.tuz ? ' ' + d.tuz : ' d' + (i % 4)));
      atr(c, {
        cx: stred, cy: stred, r: des(polomer),
        'stroke-width': tah,
        'stroke-dasharray': '0 ' + des(obvod),
        'stroke-dashoffset': des(-k.posun)
      });
      // Dotočení. Cíl se zapíše až v příštím snímku, jinak by prohlížeč
      // neměl mezi čím a čím přejíždět a prstenec by naskočil hotový.
      // Zpoždění sledu je stropované: dílů může být víc než pět a bez
      // stropu by poslední dotočl ve druhé vteřině. Šedesát milisekund
      // kaskády plus 360 ms dotočení (grafy.css) = 420 ms, přesně strop
      // doktríny z pohyb.css. Pri snizenem pohybu se necaka.
      c.style.transitionDelay = snizenyPohyb() ? '0ms' : Math.min(i * 30, 60) + 'ms';
      c.setAttribute('data-od', des(k.posun / obvod * 1000) / 1000);
      c.setAttribute('data-do', des((k.posun + k.delka) / obvod * 1000) / 1000);
      c.setAttribute('data-bublina', (d.jmeno || '') + '\n' +
        format(d.hodnota) + (o.jednotka ? ' ' + o.jednotka : '') +
        ' · ' + Math.round(k.podil) + '%');
      c.setAttribute('data-index', String(i));
      // Kulaté konce jako volba (bklit pie-slice.tsx cornerRadius):
      // ostrý konec na dvanáctibodovém tahu vypadá jako uříznutá data.
      // Není to default: u čtyř dílů kolem dokola by kulaté konce
      // snědly mezeru mezi nimi a podíly by splynuly.
      if (o.linecap === 'round') c.setAttribute('stroke-linecap', 'round');
      kolo.appendChild(c);
      requestAnimationFrame(function () {
        c.setAttribute('stroke-dasharray', des(k.delka) + ' ' + des(obvod));
      });
    });
    if (!soucet) {
      var nulovy = atr(tvor('circle', 'nulovy-prstenec cil'), {
        cx: stred, cy: stred, r: des(polomer), 'stroke-width': tah,
        'data-od': 0, 'data-do': 1,
        'data-bublina': (o.popis || 'Total') + '\n' + format(0)
      });
      kolo.appendChild(nulovy);
    }
    /* TĚLO PRSTENCE: týž kruh potažený světelným spádem, tedy bílá
       shora a břidlice zdola přes celou tloušťku tahu. Prstenec tím
       přestane být čárkou po kružnici a začne být obroučkou. Hranice
       tvaru se nemění ani o bod, mění se jen jeho vnitřek. */
    s.appendChild(kolo);
    /* Tělo stojí MIMO skupinu kolo, a je to podmínka, ne úklid:
       kolo je otočené o rotate(-90), takže svislý přechod by se
       v něm otočil na vodorovný a světlo by dopadalo zleva místo
       shora. Doktrína drží světlo vlevo NAHOŘE. */
    var telo = tvor('circle', 'sk-telo');
    atr(telo, {
      cx: stred, cy: stred, r: des(polomer),
      'stroke-width': tah, fill: 'none', stroke: 'url(#' + spadTela(s) + ')'
    });
    s.appendChild(telo);

    var cifra = null;
    if (o.stred !== false) {
      /* DVĚ ŘÁDKY VE STŘEDU SE NESMÍ DOTÝKAT, 3. září.
         Naměřeno na Slibech 402: cifra měla základnu na stred + 1
         a rámeček 33 az 54, popisek základnu na stred + 13 a rámeček
         49 az 65, tedy pět bodů přes sebe; dolní dotahy cifry seděly
         na horních dotazích popisku. Rozestup se proto počítá
         z VELIKOSTI PÍSMA, ne z pevné třináctky: cifra má 16 bodů,
         popisek 12 a mezi dvěma základnami musí být aspoň součet
         verzálky cifry (0,72 velikosti) a horního dotahu popisku
         (0,78 velikosti), tedy 16 krát 0,72 plus 12 krát 0,78 =
         21 bodů. Dvojice se přitom posadí SOUMĚRNĚ kolem středu díry,
         aby prstenec nevypadal, že mu text sjel dolů.
         Skutečné velikosti se přečtou az nad vloženou kresbou, protože
         je drží grafy.css; tady stojí předloha, kterou usad() opraví. */
      cifra = cislovka(tvor('text', 'stred-cifra'), 'stred');
      atr(cifra, { x: stred, y: stred + 1, 'text-anchor': 'middle' });
      cifra.textContent = (typeof o.stred === 'string') ? o.stred : format(soucet);
      s.appendChild(cifra);
      if (o.stredPopis) {
        var pod = tvor('text', 'stred-popis');
        atr(pod, { x: stred, y: stred + 13, 'text-anchor': 'middle' });
        pod.textContent = o.stredPopis;
        s.appendChild(pod);
      }
    }
    host.appendChild(s);
    usadStred(s, stred);
    usadPopisStredu(s, velikost - 2 * tah - 2 * okrajDialu);
    dnoPisma(s);
    vtesnej(s);
    stavCisel(s, 'vsechna');
    ozvi(s);

    // STŘED ČTE NAJETÝ DÍL (bklit pie-center.tsx). Háček volá kresba.js
    // z ukazBublinu i ze zvyrazni, takže myš, dotyk i legenda jdou
    // jednou cestou. HTML odometr sem záměrně nesmí: staví <span> a <i>,
    // které nejsou platnými potomky SVG <text> a prohlížeč pak nechá střed
    // prázdný. Přímý textContent drží hodnotu čitelnou po celý hover.
    if (o.stred !== false && cifra) {
      var puvodni = cifra.textContent;
      s.__mirim = function (cil) {
        var idx = cil ? parseInt(cil.getAttribute('data-index'), 10) : -1;
        var novy = (idx >= 0 && dily[idx]) ? format(dily[idx].hodnota) : puvodni;
        if (cifra.textContent !== novy || cifra.childElementCount) cifra.textContent = novy;
      };
      s.addEventListener('pointerleave', function () { if (s.__mirim) s.__mirim(null); });
    }

    if (o.legenda !== false) {
      var legendaEl = legenda(dily.map(function (d, i) {
        return {
          jmeno: d.jmeno, hodnota: format(d.hodnota), trida: d.tuz || ('d' + (i % 4)),
          index: i, podil: soucet > 0 ? (d.hodnota > 0 ? d.hodnota / soucet : 0) : 0
        };
      }), { tvar: o.tvarLegendy, pruhy: !!o.pruhy, procenta: !!o.procenta });
      // Legenda si drží svou kresbu: kresbaLegendy() ji jinak hledá po
      // sourozencích a v hostiteli s víc kresbami by sáhla vedle.
      legendaEl.__kresba = s;
      host.appendChild(legendaEl);
    }
    pristupny(s);
    pouzijVrstvu(host, s, o);
    return s;
  }

  /**
   * HUSTOTA, tedy mřížka roku po dnech.
   *
   * Táž geometrie, jakou má mřížka příspěvků: buňka 11 bodů, mezera 3,
   * rozteč 14 (05-graf.js, MRIZKA). Rozdíl je, že tahle si data-bublina
   * píše sama a stupně počítá ze sdílených prahů, takže nepotřebuje
   * dohledávat nic zpátky v datech.
   *
   * VLNA 15 (bklit heatmap-cells.tsx, heatmap-separator.tsx,
   * heatmap-legend.tsx). Ztlumení sousedů a souhra s legendou jsou
   * stav (mirim-nekdo, stupen-N na hostiteli, viz ukazBublinu výš),
   * tady přibyly dvě kresby navíc, obě jako volba:
   *
   *   o.ctvrtleti  svislý oddělovač na začátku Q2, Q3 a Q4 s popiskem
   *                nahoře. SPACING JE NULA (bklit má mezeru mezi
   *                skupinami): mezera by změnila šířku mřížky a
   *                shoda.js měří buňku i rozteč na celý bod
   *   o.vikend     sobota a neděle krytím 0,35 (buildHeatmapRowOpacity):
   *                víkendové sloupečky jinak dělají v poli 371 dnů
   *                pravidelný tmavý pruh, který se čte jako data
   *
   * @param o { hodnoty, od: 'YYYY-MM-DD', radku, jednotka, popis,
   *            prahy, dny: true kreslí popisky dnů vlevo,
   *            ctvrtleti, vikend }
   */
  function hustota(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var d = D();
    var hodnoty = Array.isArray(o.hodnoty) ? o.hodnoty : [];
    host.textContent = '';
    host.classList.add('graf-host');
    // Rok o 53 týdnech měří 765 bodů a do žádné dráhy se nevejde: telefon
    // nabízí 370, dráha ČELA na stole 564. Nezmenšuje se, roluje se,
    // protože zmenšit ji znamená mít dvě různě velké mřížky podle toho,
    // kde se na ni člověk dívá. Rolování bere hostitel, ne plocha.
    host.classList.add('kresba-roluje');
    if (!g || !hodnoty.length) { prazdno(host, o.prazdno); return null; }

    var M = g.MRIZKA;
    var radku = o.radku > 0 ? o.radku : 7;
    var vlevo = o.dny ? M.vlevo : 0;
    var sloupcu = Math.ceil(hodnoty.length / radku) || 1;
    var sirka = vlevo + sloupcu * M.roztec - (M.roztec - M.bunka);
    var vyska = radku * M.roztec - (M.roztec - M.bunka);
    var prahy = Array.isArray(o.prahy) ? o.prahy : g.hustotaPrahy(hodnoty);
    var zacatek = (o.od && d) ? d.zDne(o.od) : null;

    var s = tvor('svg', 'kresba hustota');
    atr(s, {
      width: sirka, height: vyska,
      viewBox: '0 0 ' + sirka + ' ' + vyska, role: 'img', tabindex: '0'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    if (o.dny && d && d.DNY_2) {
      // Jen tři popisky ze sedmi. Sedm nad sebou se v rozteči 14 bodů
      // slije do šedého pruhu, přesně jako na GitHubu.
      [1, 3, 5].forEach(function (radek) {
        var t = tvor('text', 'popisek');
        atr(t, { x: 0, y: radek * M.roztec + M.bunka - 1 });
        t.textContent = d.DNY_2[(radek + 6) % 7];
        s.appendChild(t);
      });
    }

    var tahHrany = 0.5;
    hodnoty.forEach(function (h, i) {
      var sloupec = Math.floor(i / radku);
      var radek = i % radku;
      var u = g.stupenHustoty(h, prahy);
      var c = tvor('rect', 'u' + u);
      atr(c, {
        x: des(vlevo + sloupec * M.roztec + tahHrany),
        y: des(radek * M.roztec + tahHrany),
        width: M.bunka - 2 * tahHrany,
        height: M.bunka - 2 * tahHrany,
        rx: M.radius
      });
      // Náběh po sloupcích, ne po buňkách: 371 buněk po jedné je čtyři
      // vteřiny čekání, po sloupcích je to kaskáda, která se čte jako
      // plnící se rok. Strop na kaskádě drží rozpočet doktríny (420 ms
      // z pohyb.css): rok o 53 týdnech dá 52 kroků po 4 ms = 208 ms,
      // k tomu 180 ms náběh buňky z grafy.css, dohromady pod 420 ms.
      // Dřív stropovalo zpoždění na 600 ms a rok se plnil dvě vteřiny.
      // Pri snizenem pohybu se nekaskaduje.
      c.style.animationDelay = snizenyPohyb() ? '0ms' : Math.min(210, sloupec * 4) + 'ms';
      var popis = '';
      if (zacatek && !isNaN(zacatek.getTime()) && d.datumKratce) {
        popis = d.datumKratce(iso(new Date(zacatek.getTime() + i * 86400000)));
      }
      var hodnota = (typeof h === 'number' && isFinite(h))
        ? (o.jednotka ? kusu(h, o.jednotka) : cislo(h)) : '';
      c.setAttribute('data-bublina', popis ? popis + '\n' + hodnota : hodnota);
      if (popis) c.setAttribute('data-pilulka', popis);
      // Víkend tlumeně. Řádek se počítá z pořadí v poli, ne z data:
      // mřížka začíná dnem, který si zvolil volající (o.od), a řádek
      // 5 a 6 je sobota a neděle jen tehdy, když začíná pondělím.
      // Když volající pořadí dnů nezná, volbu nezapne.
      if (o.vikend && (radek === 5 || radek === 6)) c.classList.add('vikend');
      s.appendChild(c);
    });

    // ODDĚLOVAČE ČTVRTLETÍ. Kreslí se AŽ ZA buňkami, aby ležely nad
    // nimi: linka pod buňkou by se ztratila v poli plných dnů.
    if (o.ctvrtleti && zacatek && !isNaN(zacatek.getTime())) {
      var deliciG = tvor('g', 'ctvrtleti');
      var poslednQ = -1;
      for (var q = 0; q < hodnoty.length; q += radku) {
        var den = new Date(zacatek.getTime() + q * 86400000);
        var ctvrt = Math.floor(den.getMonth() / 3);
        if (ctvrt === poslednQ) continue;
        poslednQ = ctvrt;
        if (q === 0) continue;
        var sx = vlevo + Math.floor(q / radku) * M.roztec - M.mezera / 2;
        var l = tvor('line', 'oddelovac');
        atr(l, { x1: des(sx), y1: 0, x2: des(sx), y2: des(vyska) });
        deliciG.appendChild(l);
        var qt = tvor('text', 'ctvrtleti-popisek');
        // Účaří 12, ne 8: přetah dvanáctibodového písma je 12 (sonda
        // D1, 5. září), na osmi ležel rámeček 4 body nad hranou a ořez
        // svg (hustota má hidden) bral z verzálky 8,7 bodu vršek 0,7.
        // V appce se hustota nekreslí, nezměřeno v appce.
        atr(qt, { x: des(sx + 2), y: 12 });
        qt.textContent = 'Q' + (ctvrt + 1);
        deliciG.appendChild(qt);
      }
      if (deliciG.childNodes.length) s.appendChild(deliciG);
    }
    host.appendChild(s);
    dnoPisma(s);
    /* MŘÍŽKA ROKU ČÍSLO NENESE, a je to změřené rozhodnutí. Buňka měří
       11 bodů a rozteč 14 (05-graf.js, MRIZKA), takže se do ní
       dvanáctibodové písmo nevejde ani jednou číslicí; 365 čísel by
       navíc z mřížky udělalo tabulku. Hodnotu dne nese bublina
       a aria-label. Stav se hlásí, aby ho dráha grafy.css našla
       i tady. */
    stavCisel(s, 'zadna');
    pristupny(s);
    pouzijVrstvu(host, s, o);
    return s;
  }


  /* VLNA DESIGN, NOVE KRESBY: skladane, kobliha, merak, histogram. */
  /**
   * SKLADANE SLOUPCE, tedy skladba celku v case.
   *
   * PROC NENI SKLADANY PRUH. Pruh rika, jak se deli JEDEN celek;
   * sloupce rikaji, jak se deli celek V CASE. Kazdy sloupec je jeden
   * mesic a dily v nem podily na nem. Zdroj: Recharts 3.10.1 BarChart
   * se stacked ucty (layout a zaobleni jen nahore).
   *
   * Rozmer je v bodech (sirka 26, mezera 12, pas 120, zaklad 18),
   * takze shoda.js zustava na nule: sloupec meri stejne na telefonu
   * i na stole. Bublina a kriz jedou pres .cil s data-x, tedy pres
   * tutéz cestu jako cara a jiskra (osa, ne plocha).
   *
   * @param o { sloupce: [{ popis, dily: [n0..n3] }], popisky: [],
   *            legenda: [jmena], format, popis, prazdno }
   */
  function skladane(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var sloupce = Array.isArray(o.sloupce) ? o.sloupce : [];
    host.textContent = '';
    host.classList.add('graf-host');
    var celky = sloupce.map(function (s) {
      return (s.dily || []).reduce(function (a, x) { return a + (Number(x) || 0); }, 0);
    });
    if (!g || !sloupce.length || g.prazdno(celky)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = t('--sklad-sirka', 26);
    var mezera = t('--sklad-mezera', 12);
    var pas = t('--sklad-pas', 120);
    var zaklad = t('--sklad-zaklad', 18);
    var vyskaDat = Math.max(8, pas - zaklad);
    var strop = g.stupnice(celky).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var popisky = Array.isArray(o.popisky) ? o.popisky : [];
    var sirkaVse = sloupce.length * sirka + (sloupce.length - 1) * mezera;

    var s = tvor('svg', 'kresba skladane');
    atr(s, {
      width: sirkaVse, height: pas,
      viewBox: '0 0 ' + sirkaVse + ' ' + pas, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    sloupce.forEach(function (sl, i) {
      var x = i * (sirka + mezera);
      var dily = sl.dily || [];
      var skupina = tvor('g', 'cil');
      var dno = pas - zaklad;
      var soucet = 0;
      dily.forEach(function (v, k) {
        v = Number(v) || 0;
        var h = strop > 0 ? (v / strop) * vyskaDat : 0;
        var y = dno - soucet - h;
        soucet += h;
        var r = tvor('rect', 'seg s' + (k % 4));
        atr(r, {
          x: des(x), y: des(y),
          width: sirka, height: des(Math.max(h, 0)),
          rx: (k === dily.length - 1 && h > 2) ? 2 : 0
        });
        skupina.appendChild(r);
      });
      skupina.setAttribute('data-x', des(x + sirka / 2));
      var radky = (o.legenda || []).map(function (jmeno, k) {
        return jmeno + ': ' + format(Number(dily[k]) || 0);
      });
      if (!radky.length) radky = [format(celky[i])];
      skupina.setAttribute('data-bublina', (sl.popis || '') + '\n' + radky.join('\n'));
      s.appendChild(skupina);
      /* CELEK NAD SLOUPCEM, 3. září. Skládané sloupce do téhle chvíle
         nenesly číslo vůbec: součet dílů se dal zjistit jedině
         bublinou. Nad sloupcem stojí SOUČET, ne díly: dílů jsou čtyři
         a čtyři čísla nad sloupcem 26 bodů širokým jsou skvrna.
         Nula se kreslí taky, a to schválně: prázdný sloupec se pak
         pozná od sloupce, který se nenačetl. */
      /* NAD SLOUPEC, A KDYŽ SE NAD NĚJ NEVEJDE, DOVNITŘ POD JEHO HRANU.
         Naměřeno ve zkušebně 3. září: nejvyšší sloupec sahá na strop
         stupnice, takže nad ním nezbývá ani bod a číslo se o horní
         hranu viewBoxu ořízlo (rámeček na y mínus 4). Dvanáct bodů je
         horní dotah dvanáctibodového písma, tedy dno doktríny, a pět
         bodů je vzduch mezi číslem a hranou sloupce; uvnitř sedí číslo
         o čtrnáct bodů pod hranou, tedy s účařím pod horním dotahem.
         Lem drží čitelnost obojím směrem, protože uvnitř leží číslo na
         plné barvě sloupce. */
      var celkovy = cislovka(tvor('text', 'hodnota'), 'nad');
      atr(celkovy, {
        x: des(x + sirka / 2), y: des(dno - soucet - 5),
        'data-vrsek': des(dno - soucet), 'text-anchor': 'middle'
      });
      celkovy.textContent = format(celky[i]);
      neseCislo(skupina);
      s.appendChild(celkovy);
      if (popisky[i]) {
        var t2 = tvor('text', 'popisek');
        atr(t2, { x: des(i === 0 ? x : (i === sloupce.length - 1 ? x + sirka : x + sirka / 2)), y: pas - 4, 'text-anchor': i === 0 ? 'start' : (i === sloupce.length - 1 ? 'end' : 'middle') });
        t2.textContent = popisky[i];
        s.appendChild(t2);
      }
    });
    host.appendChild(s);
    dnoPisma(s);
    usadNad(s);
    vtesnej(s);
    // Popisky pod osou i čísla nad sloupci se proředí zvlášť: časová osa
    // a řada hodnot jsou dvě řady a jedna se smí proředit, aniž by se
    // druhá dotkla. Obojí az za vtěsnáním (důvod u prored výš).
    prored(s.querySelectorAll('text.popisek'), 6);
    stavCisel(s, prored(s.querySelectorAll('text.hodnota'), 4));
    ozvi(s);
    pouzijVrstvu(host, s, o);
    if (Array.isArray(o.legenda) && o.legenda.length) {
      host.appendChild(legenda(o.legenda.map(function (jmeno, k) {
        return { jmeno: jmeno, trida: 'd' + ((k + 1) % 4) };
      })));
    }
    return s;
  }

  /**
   * KOBLIHA, tedy prstenec s mezerou dilu.
   *
   * PROC VLASTNI JMENO, KDYZ JE TO PRSTENEC. Prstenec umi mezeru jako
   * volbu; kobliha ji ma POVINNE (4 body) a stred s cislem i popiskem.
   * Je to ten graf, ktery appka kresli pro podily: diry mezi dily musi
   * byt videt, jinak se dva sousedni dily slijou do jednoho. Zdroj:
   * Recharts 3.10.1 Pie s paddingAngle. Bublina jede po uhlu (kruh),
   * kriz se nekresli (stupnice kruhu neni osa).
   *
   * @param o totez co prstenec, mezera ma default 4 body
   */
  function kobliha(host, o) {
    o = o || {};
    if (typeof o.mezera !== 'number' || !isFinite(o.mezera)) o.mezera = 4;
    var vysl = prstenec(host, o);
    if (vysl && vysl.classList) vysl.classList.add('kobliha');
    return vysl;
  }

  /**
   * MERAK, tedy stav vuci cili na oblouku.
   *
   * PROC OBLOUK A NE RUČICKA S CISLOM. Cislo rika presne (48,200 Kc),
   * oblouk rika OKAMZITE (jsme ve trech ctvrtinach cile). Rucicka by
   * byla treti cteni teze veci a tretimu cteni uz nikdo neveri. Zdroj:
   * Recharts 3.10.1 RadialBar (oblouk z uhlu) a TradingView
   * Lightweight Charts 5.0.8 (JEN stupnice: tiche rysky na dilech,
   * zadne svicky). Bublina funguje na dotyk i mys (jeden .cil),
   * kriz se NEKRESLI: stupnice oblouku neni osa (viz aktualizujKriz).
   *
   * @param o { hodnota, max: 100, jmeno, format, popis, souhrn, jednotka,
   *            prazdno, stredPopis }
   */
  function merak(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var hodnota = o.hodnota === null || o.hodnota === '' || o.hodnota === undefined ? NaN : Number(o.hodnota);
    host.textContent = '';
    host.classList.add('graf-host');
    if (!g || !isFinite(hodnota)) { prazdno(host, o.prazdno); return null; }
    var max = (isFinite(Number(o.max)) && Number(o.max) > 0) ? Number(o.max) : 100;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var podil = Math.min(1, Math.max(0, hodnota / max));
    var procenta = Math.round(podil * 100);
    var vrstva = {};
    Object.keys(o).forEach(function (klic) { vrstva[klic] = o[klic]; });
    vrstva.souhrn = [o.souhrn, format(hodnota) + ' of ' + format(max) + ', ' + procenta + '%']
      .filter(Boolean).join('. ');

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var vel = t('--merak-vel', 120);
    var tah = t('--merak-tah', 12);
    var r = vel / 2 - tah;
    var cx = vel / 2, cy = vel / 2 + tah / 2;
    function bod(a) {
      return [des(cx + r * Math.cos(a)), des(cy - r * Math.sin(a))];
    }
    var s = tvor('svg', 'kresba merak');
    atr(s, {
      width: vel, height: vel / 2 + tah,
      viewBox: '0 0 ' + vel + ' ' + (vel / 2 + tah), role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    var zac = bod(Math.PI), kon = bod(0);
    var draha = tvor('path', 'draha');
    atr(draha, { d: 'M ' + zac[0] + ' ' + zac[1] + ' A ' + r + ' ' + r + ' 0 0 1 ' + kon[0] + ' ' + kon[1] });
    s.appendChild(draha);

    var skupina = tvor('g', 'cil');
    var zasah = tvor('rect', 'cil-pole');
    atr(zasah, { x: 0, y: 0, width: vel, height: vel / 2 + tah, fill: 'transparent' });
    skupina.appendChild(zasah);
    if (podil > 0) {
      var a1 = Math.PI - podil * Math.PI;
      var k1 = bod(a1);
      // Měřák pokrývá pouze půlkruh, jeho díl nikdy nepřesáhne 180 stupňů.
      var velky = 0;
      var oblouk = tvor('path', 'hodnota');
      atr(oblouk, { d: 'M ' + zac[0] + ' ' + zac[1] + ' A ' + r + ' ' + r + ' 0 ' + velky + ' 1 ' + k1[0] + ' ' + k1[1] });
      skupina.appendChild(oblouk);
    }
    skupina.setAttribute('data-bublina', (o.jmeno || '') + '\n' +
      format(hodnota) + ' of ' + format(max) + ' · ' + procenta + '%');
    s.appendChild(skupina);

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var vnej = bod(Math.PI - f * Math.PI);
      var vnitr = (function () {
        var rr = r - 5;
        var a = Math.PI - f * Math.PI;
        return [des(cx + rr * Math.cos(a)), des(cy - rr * Math.sin(a))];
      })();
      var ryska = tvor('line', 'ryska');
      atr(ryska, { x1: vnitr[0], y1: vnitr[1], x2: vnej[0], y2: vnej[1] });
      s.appendChild(ryska);
    });

    var cifra = cislovka(tvor('text', 'stred-cifra'), 'stred');
    atr(cifra, { x: cx, y: cy - 2, 'text-anchor': 'middle' });
    cifra.textContent = format(hodnota);
    s.appendChild(cifra);
    if (o.stredPopis) {
      var pod = tvor('text', 'stred-popis');
      atr(pod, { x: cx, y: cy + 12, 'text-anchor': 'middle' });
      pod.textContent = o.stredPopis;
      s.appendChild(pod);
    }
    host.appendChild(s);
    // Střed měráku sedí NAD dnem oblouku, ne na středu kresby: dolní
    // půlka kresby je prázdná, protože oblouk je půlkruh.
    usadStred(s, cy - tah);
    dnoPisma(s);
    vtesnej(s);
    stavCisel(s, 'vsechna');
    ozvi(s);
    pristupny(s);
    pouzijVrstvu(host, s, vrstva);
    return s;
  }

  /**
   * HISTOGRAM rozlozeni plateb.
   *
   * PROC VLASTNI TVAR A NE SLOUPCE. Sloupec rika hodnotu V CASE,
   * histogram rika KOLIKRAT se hodnota stala: osa x je interval castky,
   * osa y je pocet. Zdroj: Recharts 3.10.1 BarChart s intervaly.
   * Rozmer v bodech (sirka 24, mezera 6, pas 110, zaklad 18), takze
   * shoda.js zustava na nule. Bublina a kriz pres .cil s data-x.
   *
   * @param o { pasma: [{ popis, pocet }], format, popis, souhrn, prazdno, tabulka, nadpisTabulky }
   */
  function histogram(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var pasma = Array.isArray(o.pasma) ? o.pasma : [];
    host.textContent = '';
    host.classList.add('graf-host');
    var pocty = pasma.map(function (p) {
      return p && typeof p.pocet === 'number' && isFinite(p.pocet) && p.pocet >= 0 ? p.pocet : null;
    });
    if (!g || !pasma.length || g.prazdno(pocty)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = t('--hist-sirka', 24);
    var mezera = t('--hist-mezera', 6);
    var pas = t('--hist-pas', 110);
    var zaklad = t('--hist-zaklad', 18);
    var vyskaDat = Math.max(8, pas - zaklad);
    var strop = g.stupnice(pocty, Math.max.apply(null, pocty)).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var vrstva = o;
    if (!Array.isArray(o.tabulka) || !o.tabulka.length) {
      vrstva = {};
      Object.keys(o).forEach(function (klic) { vrstva[klic] = o[klic]; });
      vrstva.tabulka = pasma.map(function (p, i) {
        return {
          popis: p && p.popis ? p.popis : 'Range ' + (i + 1),
          hodnota: pocty[i] === null ? 'No data' : format(pocty[i])
        };
      });
      vrstva.nadpisTabulky = o.nadpisTabulky || o.popis || 'Data';
    }
    var vlevo = 32;
    var sirkaVse = vlevo + pasma.length * sirka + (pasma.length - 1) * mezera;
    host.classList.add('kresba-roluje');

    var s = tvor('svg', 'kresba histogram');
    atr(s, {
      width: sirkaVse, height: pas,
      viewBox: '0 0 ' + sirkaVse + ' ' + pas, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    var mrez = tvor('g', 'mrez');
    var posledniY = Infinity;
    g.osa(strop).forEach(function (d) {
      if (d.hodnota % 1) return;
      var y = des(vyskaDat * (1 - d.podil / 100));
      mrez.appendChild(atr(tvor('line', 'vodic'), { x1: vlevo, y1: y, x2: sirkaVse, y2: y }));
      if (posledniY - y >= 20) {
        posledniY = y;
        var pop = atr(tvor('text', 'dilek'), { x: vlevo - 5, y: Math.max(12, y + 3), 'text-anchor': 'end' });
        pop.textContent = cislo(d.hodnota);
        mrez.appendChild(pop);
      }
    });
    s.appendChild(mrez);
    pasma.forEach(function (p, i) {
      if (!p) return;
      var x = vlevo + i * (sirka + mezera);
      var h = pocty[i] !== null ? pocty[i] / strop * vyskaDat : 0;
      var skupina = tvor('g', 'cil');
      var r = tvor('rect', 'sloupec');
      atr(r, {
        x: des(x), y: des(pas - zaklad - h),
        width: sirka, height: des(Math.max(h, 0)), rx: h > 2 ? 2 : 0
      });
      skupina.appendChild(r);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x), y: 0, width: sirka, height: pas - zaklad });
      skupina.appendChild(hit);
      skupina.setAttribute('data-x', des(x + sirka / 2));
      skupina.setAttribute('data-bublina', (p.popis || '') + '\n' +
        (pocty[i] === null ? 'No data' : format(pocty[i])));
      s.appendChild(skupina);
      // POČET NAD SLOUPCEM, 3. září. Histogram říká, kolikrát se
      // hodnota stala, a to číslo do téhle chvíle bylo jen v bublině.
      // Nula se kreslí taky: prázdné pásmo se pak pozná od nenačteného.
      /* NAD SLOUPEC, A KDYŽ SE NAD NĚJ NEVEJDE, DOVNITŘ POD JEHO HRANU.
         Naměřeno ve zkušebně 3. září: nejvyšší sloupec sahá na strop
         stupnice, takže nad ním nezbývá ani bod a číslo se o horní
         hranu viewBoxu ořízlo (rámeček na y mínus 4). Dvanáct bodů je
         horní dotah dvanáctibodového písma, tedy dno doktríny, a pět
         bodů je vzduch mezi číslem a hranou sloupce; uvnitř sedí číslo
         o čtrnáct bodů pod hranou, tedy s účařím pod horním dotahem.
         Lem drží čitelnost obojím směrem, protože uvnitř leží číslo na
         plné barvě sloupce. */
      var poc = cislovka(tvor('text', 'hodnota'), 'nad');
      atr(poc, {
        x: des(x + sirka / 2), y: des(pas - zaklad - h - 5),
        'data-vrsek': des(pas - zaklad - h), 'text-anchor': 'middle'
      });
      poc.textContent = pocty[i] === null ? "" : format(pocty[i]);
      neseCislo(skupina);
      s.appendChild(poc);
      if (p.popis) {
        var t2 = tvor('text', 'popisek');
        atr(t2, { x: des(i === 0 ? x : (i === pasma.length - 1 ? x + sirka : x + sirka / 2)), y: pas - 4, 'text-anchor': i === 0 ? 'start' : (i === pasma.length - 1 ? 'end' : 'middle') });
        t2.textContent = p.popis;
        s.appendChild(t2);
      }
    });
    host.appendChild(s);
    dnoPisma(s);
    usadNad(s);
    vtesnej(s);
    prored(s.querySelectorAll('text.popisek'), 6);
    stavCisel(s, prored(s.querySelectorAll('text.hodnota'), 4));
    ozvi(s);
    pristupny(s);
    pouzijVrstvu(host, s, vrstva);
    return s;
  }

  /**
   * LEGENDA. Řada vzorků a k nim jméno, po vzoru Rechartu
   * (DefaultLegendContent): vodorovně, vlevo, zalamuje se.
   *
   * Vzorek je proužek v barvě řady, ne kolečko: řada je čára, ne bod,
   * a legenda má vypadat jako to, co popisuje.
   *
   * VLNA 15 (bklit legend.tsx, legend-progress.tsx, legend-context.tsx,
   * @bklitui/ui 0.0.0). Přibyly čtyři věci a všechny jsou volby, takže
   * dnešní volání beze změny kreslí dnešní legendu:
   *
   *   volby.tvar 'svisle'  kus na řádek, mřížka tečka, jméno, hodnota,
   *                        procento; pro prstence a prstenec, kde se
   *                        vodorovná řada čtyř jmen na 270 bodech BOKU
   *                        zalomí do tří řádků a přestane být řadou
   *   volby.pruhy          pod kusem pruh z q-pruh.mala se scaleX
   *                        (šířka se neanimuje, vkus P2 a P3)
   *   volby.procenta       podíl číslem vedle hodnoty
   *   polozka.index        data-index na kusu, ze kterého kresba.js
   *                        pozná, který díl kresby zvýraznit (souhra
   *                        oběma směry, chart-legend-hover.tsx)
   *
   * Souhra samotná stojí v kresba.js výš (zvyrazni, kresbaLegendy),
   * tady se jen sází atributy, na které sahá.
   */
  function legenda(polozky, volby) {
    volby = volby || {};
    var box = document.createElement('div');
    box.className = 'graf-legenda';
    if (volby.tvar) box.setAttribute('data-tvar', volby.tvar);
    if (volby.titulek) {
      var t = document.createElement('b');
      t.className = 'titulek';
      t.textContent = volby.titulek;
      box.appendChild(t);
    }
    (polozky || []).forEach(function (p, i) {
      var kus = document.createElement('span');
      kus.className = 'kus' + (p.trida ? ' ' + p.trida : '');
      /* KUS LEGENDY JE OVLADAČ A MUSÍ TO O SOBĚ ŘÍCT, 2. září, opravář
         dráhy kresby (nález N9). Klik na něj od vlny 14 zvýrazňuje díl
         kresby, ale kus byl holý <span>: naměřeno 8 kusů na Zakázkách,
         4 na Výhledu, 2 na GitHubu a Boardu a z toho 0 zaostřitelných,
         takže od klávesnice ani od odečítače obrazovky k té funkci
         nevedla cesta. Role a tabindex ji otvírají, Enter a mezerník
         obsluhuje kresba.js výš.

         PROČ NE CÍL DOTYKU 44 BODŮ (vkus H2). Kusy stojí v řádku vedle
         sebe po 8 bodech mezery a legenda se láme do dvou řádků;
         čtyřiačtyřicítka by je na telefonu 402 překryla mezi sebou,
         a překryv zásahových ploch H2 zakazuje výslovně. Kus je druhá
         cesta k témuž, co nese kresba sama (ta je od tohohle kola
         zaostřitelná a čtou se v ní šipky), ne jediná: proto zůstává
         u výšky řádku legendy a hodnota vedle něj stojí napsaná
         číslem. Zapsáno jako vědomá odchylka, ne přehlédnutí. */
      kus.setAttribute('role', 'button');
      kus.setAttribute('tabindex', '0');
      var poradi = (p.index === undefined || p.index === null) ? i : p.index;
      kus.setAttribute('data-index', String(poradi));
      if (p.stupen !== undefined && p.stupen !== null) {
        kus.setAttribute('data-stupen', String(p.stupen));
      }
      var vzorek = document.createElement('i');
      vzorek.className = 'vzorek ' + (p.trida || '');
      vzorek.setAttribute('aria-hidden', 'true');
      kus.appendChild(vzorek);
      var jm = document.createElement('i');
      jm.className = 'jmeno';
      jm.textContent = p.jmeno || '';
      kus.appendChild(jm);
      if (p.hodnota !== undefined && p.hodnota !== null && p.hodnota !== '') {
        var h = document.createElement('i');
        h.className = 'hodnota';
        h.textContent = p.hodnota;
        kus.appendChild(h);
      }
      if (volby.procenta && typeof p.podil === 'number' && isFinite(p.podil)) {
        var pr = document.createElement('i');
        pr.className = 'procento';
        pr.textContent = Math.round(p.podil * 100) + '%';
        kus.appendChild(pr);
      }
      if (volby.pruhy) {
        var pruh = document.createElement('i');
        pruh.className = 'pruh q-pruh mala';
        pruh.setAttribute('role', 'progressbar');
        var podil = (typeof p.podil === 'number' && isFinite(p.podil))
          ? Math.max(0, Math.min(1, p.podil)) : 0;
        pruh.setAttribute('aria-valuenow', Math.round(podil * 100));
        pruh.setAttribute('aria-valuemin', '0');
        pruh.setAttribute('aria-valuemax', '100');
        var dil = document.createElement('i');
        // Podíl jde do vlastní vlastnosti a CSS z ní dělá scaleX:
        // width by se animovala rozvržením (vkus P2), transform ne.
        dil.style.setProperty('--podil', podil);
        pruh.appendChild(dil);
        kus.appendChild(pruh);
      }
      box.appendChild(kus);
    });
    return box;
  }

  window.Etalon.kresba = {
    // Bublina se obsluhuje sama a tohle jsou její dveře pro případ,
    // kdy ji musí zavřít někdo jiný: obrazovka, která odchází, plachta,
    // která se otevřela nad grafem.
    schovej: schovej,
    sledujKresbu: sledujKresbu,
    obnovKresbu: obnovKresbu,
    // Externí SVG mřížky používá stejnou klávesnici jako vlastní kresby.
    pristupny: pristupny,
    // Volá 05-graf.js z osad() při každém překreslení cizího pásu.
    osaz: osaz,
    // Vystavuje se pro kresby.js: prstence tam mají tentýž popisek
    // uprostřed a tentýž problém s dírou.
    usadPopisStredu: usadPopisStredu,
    usadStred: usadStred,
    /* Světelný spád těla se vystavuje pro kresby.js ze stejného důvodu
       jako pásma níž: druhá kopie téhož přechodu by se s touhle
       rozešla hned, jak by jedna dostala zarážku navíc, a stop-color
       obou kopií čte jeden a týž blok CSS. */
    spadTela: spadTela,
    /* PÁSMA SE VYSTAVUJÍ PRO kresby.js, 2. září, opravář dráhy kresby
       (návrh O14 od stavitele obr-penize). Roční Income kreslí
       K2.slozena a ta pásmo neuměla, takže limit DPH 2 000 000
       (obrat, limit a zbytek stojí v boku VAT this year jako tři
       čísla) neměl kde ležet. Druhá kopie kresliPasma v kresby.js by
       se s touhle rozešla hned, jak by jedna dostala šrafu navíc:
       vzor šraf i svorky bydlí tady, tak se odsud i půjčují. */
    kresliPasma: kresliPasma,
    /* NÁŘADÍ NA ČÍSLA SE VYSTAVUJE PRO kresby.js, 3. září. Lem, měřítko
       a vtěsnání do viewBoxu potřebuje každá kresba v obou knihách
       a druhá kopie by se s touhle rozešla hned, jak by jedna dostala
       výjimku. Je to tentýž důvod, pro který se výš půjčuje spadTela
       a pásma. */
    lem: lem,
    cislovka: cislovka,
    meritko: meritko,
    dnoPisma: dnoPisma,
    vtesnej: vtesnej,
    sirkaPopiskuOsy: sirkaPopiskuOsy,
    usadNad: usadNad,
    ozvi: ozvi,
    koncoveCislo: koncoveCislo,
    prored: prored,
    stavCisel: stavCisel,
    neseCislo: neseCislo,
    // Kresba devíti typů, které appka neměla.
    cara: sledujKresbu(cara),
    plocha: sledujKresbu(plocha),
    jiskra: sledujKresbu(jiskra),
    prstenec: sledujKresbu(prstenec),
    hustota: sledujKresbu(hustota),
    skladane: sledujKresbu(skladane),
    kobliha: sledujKresbu(kobliha),
    merak: sledujKresbu(merak),
    histogram: sledujKresbu(histogram),
    legenda: legenda,
    prazdno: prazdno
  };
})();
