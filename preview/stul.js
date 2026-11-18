/* Stolní měřicí brána. Sourozenec check.js, jenom se ptá na jiné zařízení.

   PROČ VZNIKLA

   Do dneška se na PC neměřilo nic. Není to tak, že by stolní rozpočet
   přestal chytat, ten nikdy nechytal: preview/dev.js otevírá jedinou
   šířku 460 na 800, preview/check.js otevírá 1240 na 1000, ale nad
   nahled/index.html, což je galerie telefonních rámečků 302 na 648,
   a preview/projdi.js jede na 390 na 844 a 375 na 667. Stolní rozvržení
   v preview/app.css (blok @media (min-width: 900px), dvě dráhy, seznam
   modulů 240 bodů) tedy dosud nikdo nezměřil ani jednou.

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) na pěti šířkách při
   výšce 900, v obou skinech, a projde všech třicet obrazovek přes
   window.Etalon.app.jdi(). Šířky nejsou vybrané citem:

     1024   MacBook Air v jednom okně a iPad Pro 12,9 na výšku
     1194   iPad Pro 11 v krajině, tedy nejužší skutečný stůl
     1280   nejběžnější šířka notebooku
     1440   MacBook Pro 15 a běžný externí monitor
     1920   Full HD, nejběžnější stolní monitor vůbec

   A od 20. srpna otevře appku ještě jednou na 390 na 844, tedy na
   telefonu, a porovná s ním povrch. Není to stolní měření a nemá být:
   je to jediné místo v repozitáři, kde vedle sebe stojí telefon a pět
   stolních šířek naráz, takže mediální dotaz, který se rozejde až na
   1440, se chytí jedině tady. Viz oddíl SHODA POVRCHU v kódu.

   Na každou dvojici obrazovka krát šířka se ptá na deset věcí; próza
   mezi nimi vrací dvě čísla, body a znaky, takže sloupců je jedenáct:

     pretec    document.documentElement.scrollWidth minus clientWidth.
               Musí být 0. Je to jediná mez, kterou tenhle krok tvrdí:
               vodorovné rolování na stole je vada, ne volba.
     plocha    scrollWidth minus clientWidth na .stage. Plocha má
               overflow-y: auto, takže se jí vodorovné přetečení schová
               dovnitř a na dokumentu není vidět. Bez tohohle sloupce
               by brána propásla přesně ten druh přetečení, který na
               stole hrozí nejvíc, tedy širokou tabulku uvnitř plochy.
     stage     šířka .stage v bodech, tedy okno minus seznam modulů
     obsah     obsahová šířka .stage, tedy stage minus vodorovná výplň
     nejsirsi  nejširší přímý potomek .stage
     bezcary   totéž bez ryté čáry přes desku, tedy nejširší blok obsahu
     proza     nejdelší řádek souvislé prózy, v bodech a ve znacích
     elevaci   kolik různých receptů stínu na obrazovce je, a v závorce
               kolik z nich není na žebříku doktríny (0, 1, 4, 8, 24)
     bleedL    o kolik bodů .rule.bleed přesahuje přes obsahovou oblast
     bleedR    vlevo a o kolik vpravo. Dvě čísla, ne jedno: čára, která
               vlevo přesahuje o 54 bodů a vpravo končí 256 bodů uvnitř
               plochy, se v jediném maximu hlásila jako 54, tedy jako
               čára přes celou desku. Záporné číslo znamená, že tolik
               bodů PŘED pravou hranu obsahu čára nedosáhne. Když je čar
               na obrazovce víc, bere se z každé strany ta nejhorší,
               a znak - znamená, že obrazovka žádnou čáru nemá.
     prazdno1920  jen na 1920: obsahová hrana minus pravý kraj CELÉ
               vyplněné řady (ČELO i všechny BOKY vedle něj), tedy
               kolik bodů holé plochy zůstává vpravo od posledního
               sloupce. Laťka 40 je tvrzená (viz níž), na ostatních
               čtyřech šířkách se neměří, protože jen na 1920 plán
               slibuje plnou pětici sloupců (docs/20-upgrade.md,
               tabulka v rozhodnutí 1).

   ČÍSLA DNEŠNÍHO STAVU, VÝCHOZÍ MÍRA PRO DALŠÍ KROKY

   Změřeno tímhle skriptem na sestavení z 19. srpna 2026, tedy po škrtu
   evidence hodin (commit f28d6ec). Obrazovek je 30, ne 32. Třicet
   obrazovek krát pět šířek krát dva skiny je 300 měření a Den se v nich
   od Noci neliší ani v jednom čísle: materiál mění barvu, ne geometrii.
   Tabulky níž proto platí pro oba skiny.

   Prahy tenhle krok NETVRDÍ, se třemi výjimkami: vodorovné přetečení,
   od 20. srpna shoda povrchu mezi telefonem a stolem, a od upgradu
   z 21. srpna prázdno vpravo od obsahu na 1920 (laťka 40 bodů,
   docs/20-upgrade.md, D1 Brány). Všechny tři jdou do návratového kódu;
   zbytek jsou čísla, ne posudek. Čísla níž jsou popis dnešního stavu,
   ne posudek. Kroky 3, 4, 7 a 10 se proti nim mají porovnávat, ne je
   obhajovat.

   1. VODOROVNÉ PŘETEČENÍ. Nula, a to na všech 300 měřeních, v dokumentu
      i uvnitř plochy. Stolní rozvržení dnes nikde nepřetéká.

   2. ŠÍŘKA PLOCHY. Plocha je okno minus 240 (seznam modulů), obsahová
      šířka je plocha minus 54 (--stul-l, dnes var(--s5)) minus 38
      (--stul-r, dnes var(--s4)), tedy minus 92.

        okno   .stage   obsah      celoobrazovkové bez lišty
        1024      784     692      .stage 1024, obsah 560
        1194      954     862      .stage 1194, obsah 560
        1280     1040     948      .stage 1280, obsah 560
        1440     1200    1108      .stage 1440, obsah 560
        1920     1680    1588      .stage 1920, obsah 560

      Celoobrazovkové okamžiky jsou tři: První spuštění, Capture a
      Přihlášení. Berou celé okno a obsah v nich stojí na střed ve
      sloupci 560 (app.css:723), takže z 1920 bodů okna nese text 560
      a zbylých 1360 je smalt.

   3. NEJŠIRŠÍ POTOMEK PLOCHY je na obrazovkách, které rytou čáru mají,
      skoro vždycky ta čára, tedy celá šířka plochy: 784, 954, 1040,
      1200 a 1680. Jediná výjimka je Jobs na 1920: nejširším potomkem
      je pořád čára, ale měří 1386 bodů a plochu 1680 nevyplní, proč,
      to říká oddíl 6. Zajímavé je až číslo bez čar, tedy nejširší BLOK
      obsahu, a to se na třiceti obrazovkách rozpadá na tři skupiny:

        okno    Board    seznam nebo formulář    sloupec prózy   Jobs a Inbox
        1024      692     692 krát 20             560 krát 8      319
        1194      846     760 krát 19             560 krát 8      404
        1280      932     760 krát 19             560 krát 8      447
        1440     1092     760 krát 19             560 krát 8      574
        1920     1294     760 krát 21             560 krát 8      760

      Jedenadvacet obrazovek se od 1194 nahoru nezmění vůbec: drží 760
      (--sirka-list) nebo 560 (--sloupec). Board roste s oknem až na
      ruční strop 1294 (app.css:637). Jobs a Inbox jsou jediné dvě
      dvoudráhové obrazovky a chovají se přesně obráceně: na užším okně
      se hlavní seznam zužuje, na 1024 měří 319 bodů, ačkoliv plocha
      nabízí 692. Dráhy jsou tam minmax(0, 760) a minmax(0, 480)
      s mezerou 54, tedy 1294 bodů požadavku na 692 bodů místa.

   4. PRÓZA. Nejdelší řádka souvislého textu je 560 bodů a je stejná na
      1024 i na 1920: strop --sloupec se uplatní všude, okno na ni nemá
      vliv. Prózu má 14 z 30 obrazovek a osm z těch čtrnácti je nad
      444 body i nad 56 znaky, tedy nad mírou, kterou zavádí krok 10:

        Radar 560 b / 77 znaků      Deadlines 484 / 83
        GitHub 558 / 96             Capture 376 / 52
        Runway 551 / 76             První spuštění 371 / 51
        Proposals 547 / 94          Hlavní nabídka 312 / 43
        Scenarios 542 / 74          Board 289 / 43
        Připojení 537 / 74          Report 287 / 45
        Přihlášení 535 / 92         Settings 258 / 44

      Devadesát šest znaků na řádce (GitHub) je při šířce 558 bodů, tedy
      drobným písmem. Body samy o sobě neřeknou nic, znaky ano.

   5. VYVÝŠENÉ PLOCHY proti obdélníku .stage. Nikde ani zdaleka nad
      osmnácti procenty: nejvýš 6.4 procenta (Přihlášení na 1024) a
      s rostoucím oknem to klesá, protože předmět má pevnou velikost
      a plocha pod ním roste. Na 1920 je nejvýš 3.4 procenta. Devět
      obrazovek má nulu (Panel, Hlavní nabídka, Cash rok, Deadlines,
      Audit, Outreach, Board, Actions, Settings). Pořadí na 1280:
      Přihlášení 5.2, Search 2.9, Radar 2.7, Inbox 1.3, GitHub 1.0.

   6. RYTÁ ČÁRA PŘES DESKU, KAŽDÁ STRANA ZVLÁŠŤ. Třináct obrazovek ji
      nemá vůbec. Zbylých sedmnáct se dělí na dva druhy a ty se neměří
      ani zdaleka stejně.

      Dvanáct obrazovek má čáru jako přímé dítě plochy: Panel, Jobs,
      Cash měsíc, Cash rok a předpověď, Clients, Proposals, Promises,
      Deadlines, Radar, Board, Actions, Settings. Ta bere záporné okraje
      --stul-l a --stul-r (app.css:618), tedy přesahuje o 54 bodů vlevo
      a 38 vpravo a končí přesně na hraně plochy. Platí to na všech pěti
      šířkách s jedinou výjimkou:

        Jobs na 1920 měří 54 vlevo a MINUS 256 vpravo. Jobs je
        dvoudráhový (app.css:669), dráhy jsou minmax(0, 760) a
        minmax(0, 480) s mezerou 54, dohromady nejvýš 1294 bodů, a čára
        přes obě dráhy (grid-column 1 / -1) měří 1294 plus 92 bodů
        záporných okrajů, tedy 1386 bodů v obsahové oblasti široké 1588.
        Na 1440 a níž se dráhy do plochy ještě vejdou celé, takže tam
        čára hranu dotahuje: změřeno 54 a 38 na 1024, 1194, 1280 i 1440.

      Pět obrazovek má čáru zanořenou hlouběji: Detail zakázky, Podklad
      k faktuře, Detail klienta, Audit, Report. Na tu stolní pravidlo
      nedosáhne, řídí se obecným app.css:109, tedy telefonním --pad-x 28
      na obě strany, a její rodič má strop --sloupec 560. Měří proto
      616 bodů (560 plus dvakrát 28) na KAŽDÉ stolní šířce a s rostoucí
      plochou zůstává čím dál víc pozadu:

        okno   obsah   čára   vlevo   vpravo
        1024     692    616      28     -104
        1194     862    616      28     -274
        1280     948    616      28     -360
        1440    1108    616      28     -520
        1920    1588    616      28    -1000

      Záporné číslo je vzdálenost pravého konce čáry od pravé hrany
      obsahu. Na 1920 tedy čára končí tisíc bodů před ní a přes desku
      nevede vůbec; je to 616 bodů dlouhý pahýl nad sloupcem 560.

      Do 19. srpna tenhle oddíl tvrdil, že dvanáct čar končí na hraně
      plochy a pět jich končí 26 bodů před ní. První tvrzení neplatilo
      pro Jobs na 1920, druhé neplatilo nikde: 26 bodů se v appce
      nenaměřilo ani jednou. Obojí zavinilo měření, které slévalo levou
      a pravou stranu do jednoho maxima, takže se pravý konec do výstupu
      nikdy nedostal. Krok 10 přepočítává záporné okraje .rule.bleed
      a bude se posuzovat proti téhle dvojici čísel, ne proti jednomu.

      Ven z obdélníku .stage nevyleze ani jedna čára na žádné šířce.

   CO TENHLE SKRIPT NEMĚŘÍ

   Svislé přetečení. To měří check.js a projdi.js a na stole je jiná
   otázka: plocha se roluje z podstaty, protože okno má pevnou výšku
   a seznam roste s daty. Tady jde o šířku a o kompozici.

   Kontrast. Ten měří check.js na vykreslených pixelech a měří ho
   pořádně, včetně skla a drážky. Opakovat ho tady by znamenalo dva
   zdroje pravdy o jednom čísle.

   Data jsou zkušební a vyrábějí se za běhu, viz oddíl níž. Odpověď na
   otázku "jak dlouhé jméno klienta ještě unese řádek" tedy tenhle
   skript nedává, stejně jako ji nedává galerie. Dá ji až appka nad
   skutečnými daty.

   Celý běh trvá zhruba 186 vteřin, protože se na každé z 300 obrazovek
   čeká, až dojede příchod. Kdo ladí jednu věc, ať si vezme jednu šířku
   nebo jednu obrazovku, to je pod deset vteřin. Dvě nezávislá plná
   měření vyšla na všech 300 řádcích stejně do posledního bodu.

   Použití:  python3 preview/build.py && node preview/stul.js
             node preview/stul.js 1280        (jen jedna šířka)
             node preview/stul.js 1280 kasa   (jen jedna obrazovka) */

'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
// Žebřík elevace je v repozitáři jednou a sdílejí ho brány, viz
// preview/elevace.js (nahradil preview/vyvysene.js při změně doktríny
// 20. srpna). Do stránky se posílá argumentem, protože ZMER běží
// v prohlížeči a na proměnné z Node nedosáhne.
const { ELEVACE, ZMER_ELEVACE, KOMPONENTY, KOMPONENTY_POVINNE } = require('./elevace');

/* PÁROVÁNÍ POVRCHU PODLE data-p, NE PODLE POŘADÍ (vlna 18, B5, dráha DB).

   ZMER_POVRCH v preview/elevace.js bere z každé součástky PRVNÍ výskyt
   v kořeni. Na stole ale stojí před obsahem tlačítko boku
   (.q-btn.obrys.bok-povel, zkratka klávesnice), které na telefonu není:
   první "tlačítko" je na 1024 to tlačítko s rámem 2 body a písmem 14,
   na 390 první tlačítko obsahu bez rámu s písmem 13. Změřeno 4. září
   sondou nad sestavenou appkou (scratchpad/DB/probe-btn.js): Zakázky,
   Kasa i Nastavení mají na 1024 první tlačítko bok-povel, na 390 to
   samé tlačítko chybí. Z 996 rozdílů základu (scratchpad/base-stul.log)
   bylo 880 rám a písmo tohohle jednoho tlačítka na 110 místech
   (4 strany rámu krát 2 skiny krát 110, plus 70 velikostí písma) a 5
   rám .obrys.pozor na Detailu zakázky, tedy zase posun pořadí.

   Sonda fáze 0 (scratchpad/base0/stul-bez-boku.log) to tlačítko skryla
   display: none a dostala 990: nedokázala nic, protože querySelector
   skrytý prvek najde stejně; posun pořadí zůstal.

   Tady se proto páruje jinak: každý výskyt součástky dostane klíč
   z nejbližšího data-p předka (nebo vlastního) a z vlastního textu, a
   telefon se porovnává se stolem klíč po klíči. Text je v klíči proto,
   že tlačítko boku data-p nemá a se samotným data-p by v prázdném
   klíči zase stálo první; text je na obou zařízeních týž, takže
   spáruje tentýž prvek, ne tutéž pozici. Co existuje jen na jednom
   zařízení (tlačítko boku, součástka jen na stole), se neporovnává a
   nehlásí: rozvržení se lišit smí, povrch spárovaných prvků ne.
   Uvnitř téhož klíče se páruje pořadím. Měří se tytéž vlastnosti
   (POVRCH v elevace.js), přes ram() stejně jako tam.

   NAMĚŘENO PO PŘEPISU, 4. září, nad zmrazenou kopií sestavení
   (scratchpad/DB/stul-po.log): porovnání 268 660 (každý spárovaný
   výskyt krát vlastnost, ne jen první výskyt), rozdílů 0, obchůzka
   potkala všechny povinné součástky, 372 s. Před přepisem 43 700
   porovnání a 996 rozdílů; cíl B5 byl pod 116. */
const ZMER_POVRCH_PARY = (vstup) => {
  const koren = document.querySelector(vstup.koren);
  if (!koren) return null;
  const pruhledna = c => c === 'transparent' ||
    /rgba\([^)]*,\s*0\s*\)$/.test(String(c).trim());
  const ram = (s, strana) => {
    const w = parseFloat(s.getPropertyValue('border-' + strana + '-width')) || 0;
    const styl = s.getPropertyValue('border-' + strana + '-style');
    const barva = s.getPropertyValue('border-' + strana + '-color');
    return (!w || styl === 'none' || pruhledna(barva))
      ? 'žádný' : (w + 'px ' + styl + ' ' + barva);
  };
  /* Vlastní kontrakt brány (viz úvod tohoto oddílu): co existuje jen na
     jednom zařízení, se neporovnává. Skrytý prvek nesmí dostat klíč,
     jinak se spáruje s cizím viditelným prvkem a hlásí neexistující
     rozdíl. Zdokumentováno v 59-stul-diagnosis.md: na mobilu je jediný
     prvek s textem Actions uvnitř aside.deska-bok > .pr-quicklinks
     s obdélníkem 0,0,0,0, protože .console-aside je display:none
     (console.css:280, 535); na stole je prvním Actions dockové tlačítko
     button.q-btn.console-actions. Predikát je opsaný z videt v ZMER
     (:465-474), protože ZMER běží v jiném evaluate a funkci přes vstup
     poslat nejde. */
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' ||
          parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };
  const out = {};
  vstup.komponenty.forEach(dvojice => {
    const els = [...koren.querySelectorAll(dvojice[0])];
    if (!els.length) return;
    const mapa = {};
    const poradi = {};
    els.forEach(el => {
      if (!videt(el)) return;
      const nos = el.closest('[data-p]');
      const zaklad = (nos ? nos.dataset.p : '') + '|' +
        (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      poradi[zaklad] = (poradi[zaklad] || 0) + 1;
      const klic = zaklad + '#' + poradi[zaklad];
      const s = getComputedStyle(el);
      mapa[klic] = {
        'velikost písma': s.fontSize,
        'váha': s.fontWeight,
        'prostrkání': s.letterSpacing,
        'proklad': s.lineHeight,
        'verzálky': s.textTransform,
        'stín': s.boxShadow,
        'rám nahoře': ram(s, 'top'),
        'rám vlevo': ram(s, 'left'),
        'rám dole': ram(s, 'bottom'),
        'rám vpravo': ram(s, 'right')
      };
    });
    out[dvojice[1]] = mapa;
  });
  return out;
};

/** Porovná dva sběry povrchu po klíčích. Běží v Node. Vrací nálezy
    { pohled, jmeno, klic, vlastnost, telefon, stul } a počet porovnání
    se počítá zvenku z průniku klíčů. */
function porovnejPovrchPary(telefon, stul) {
  const nalezy = [];
  Object.keys(telefon).forEach(pohled => {
    const a = telefon[pohled], b = stul[pohled];
    if (!a || !b) return;
    Object.keys(a).forEach(jmeno => {
      if (!b[jmeno]) return;
      Object.keys(a[jmeno]).forEach(klic => {
        if (!b[jmeno][klic]) return;
        Object.keys(a[jmeno][klic]).forEach(vlastnost => {
          if (a[jmeno][klic][vlastnost] === b[jmeno][klic][vlastnost]) return;
          nalezy.push({ pohled, jmeno, klic, vlastnost,
            telefon: a[jmeno][klic][vlastnost], stul: b[jmeno][klic][vlastnost] });
        });
      });
    });
  });
  return nalezy;
}

/* Kořen, tedy kde leží sestavená appka a galerie. Proměnná prostředí
   PAPAYAI_OUT ho přesměruje, stejně jako u preview/build.py. Vzniklo to
   21. srpna kvůli souběhu: dvanáct agentů si sestavovalo appku naráz do
   téhož /index.html a brána pak měřila cizí práci. Zdrojové soubory se
   tím nehnou, ty se pořád čtou z preview/. */
const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const ADRESA = 'file://' + path.join(root, 'index.html');

const SIRKY = [1024, 1194, 1280, 1440, 1920];
/* Šířka telefonu, proti které se porovnává povrch. Není v SIRKY: tenhle
   soubor je stolní brána a telefon na něm neměří rozvržení, jen ho
   otevře jednou navíc, aby bylo proti čemu držet povrch. 390 na 844 je
   iPhone 14 a je to tatáž velikost, na které měří preview/projdi.js,
   takže se čísla dají porovnávat mezi branami. */
const TELEFON = { width: 390, height: 844 };
const VYSKA = 900;
// Měříme dodávaný vzhled se sklem v obou barevných režimech.
const SKINY = [['skin-den liquid', 'Den'], ['skin-noc liquid', 'Noc']];

const jenSirka = Number(process.argv[2]) || null;
const jenPohled = process.argv[3] || null;

/* Sloupec vyvys, tedy podíl vyvýšených ploch proti obdélníku .stage,
   z tabulek níž 20. srpna ZMIZEL. Byl to rozpočet ze skeuomorfní
   doktríny a ta padla (docs/03-design.md, oddíl ZMĚNA DOKTRÍNY);
   celé zdůvodnění drží hlavička preview/elevace.js. Na jeho místě
   stojí sloupec elevaci, tedy kolik různých receptů stínu na obrazovce
   je a kolik z nich není na žebříku doktríny.

   Výchozí míra v hlavičce tohohle souboru tím zestárla o jeden oddíl:
   oddíl 5 (VYVÝŠENÉ PLOCHY, nejvýš 6,4 procenta na 1024) měří věc,
   která se přestala počítat. Zbylých osm oddílů platí beze změny,
   protože jsou to rozměry rozvržení a to se nemění. */

/* Věta, ze které se počítá průměrná šířka znaku, aby se délka řádku
   dala říct i ve znacích a ne jen v bodech. Znaky jsou to, co se dá
   porovnat s doporučením o čitelné řádce; body samy o sobě nic neříkají,
   protože závisí na velikosti písma.

   Je to česká věta s diakritikou, ne pangram a ne lorem ipsum: měří se
   text, jaký v appce doopravdy stojí. Šířka se bere z canvasu při
   skutečném písmu, váze a prostrkání toho konkrétního prvku, takže se
   nemíchá popisek při váze 500 s prózou při váze 400.

   Je to odhad, a přiznaný: znaky na řádku jsou podíl šířky řádku a
   průměrné šířky znaku, ne skutečný počet znaků, které se do řádku
   vešly. Sazba láme na shunterh, takže poslední řádek odstavce bývá
   kratší a skutečný počet kolísá. Na porovnání dvou stavů appky to
   stačí, na sazečskou přesnost ne. */
const VETA = 'Příští týden mám doplatit tři zakázky a domluvit schůzku, '
  + 'jinak se do konce měsíce nedostanu ke zbytku práce.';

/* Zkušební data. Vyrábějí se ve stránce a v repozitáři z nich neleží
   ani řádek, přesně jako v preview/projdi.js. Neopisují se: funkce
   vyrobData() se vyřízne ze zdroje projdi.js a pošle se do prohlížeče.
   Je to stejná zásada, jakou projdi.js sám používá na klíč úložiště,
   který čte ze zdroje data.js místo aby ho opsal. Dvě kopie zkušební
   databáze by se rozešly hned, jak by se změnil tvar osiva.

   Bez dat by měření nemělo smysl: prázdná appka má prázdné seznamy,
   nejširší potomek plochy je pak nadpis a nejdelší próza je hláška
   o tom, že tu nic není. */
function vyrizniVyrobData() {
  const src = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
  const zac = src.indexOf('function vyrobData(vstup) {');
  if (zac < 0) return null;
  let hloubka = 0, konec = -1;
  for (let i = src.indexOf('{', zac); i < src.length; i++) {
    const c = src[i];
    if (c === '{') hloubka++;
    else if (c === '}') { hloubka--; if (!hloubka) { konec = i + 1; break; } }
  }
  if (konec < 0) return null;
  try {
    const f = new Function('return (' + src.slice(zac, konec) + ')')();
    return typeof f === 'function' ? f : null;
  } catch (e) {
    return null;
  }
}

// Klíč úložiště a číslo verze ze zdroje data.js, stejně jako projdi.js.
const ZDROJ_DAT = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const KLIC = (ZDROJ_DAT.match(/var KLIC = '([^']+)'/) || [])[1] || null;
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;

/* Jak dlouho se čeká, než se obrazovka usadí. Čte se ze zdroje pohyb.js,
   neopisuje se: PRICHOD_HOTOV je doba, po které pohyb.js sám sundá
   spouštěcí třídu příchodu, tedy okamžik, kdy poslední lamela dojela.

   Není to opatrnost, je to oprava naměřené chyby. Při čekání 380 ms
   vycházela na obrazovkách Settings a Cash, rok a předpověď šířka
   nejširšího potomka o 1 až 4 body menší a pokaždé jinak ve Dni a
   v Noci. Nebyl to rozdíl skinů: rytá čára přijíždí klíčovými snímky
   rytina, tedy scaleX z nuly na jedničku (pohyb.css:181), a měřila se
   ještě rozjetá. Po prodloužení čekání se Den a Noc shodují na všech
   300 měřeních do posledního bodu. */
const ZDROJ_POHYBU = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((ZDROJ_POHYBU.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;

/** Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
    na nic z Node a všechno si nese ve vstupu. */
const ZMER = (vstup) => {
  /* D70 (17. 11. 2026): jediný viditelný renderer je React plášť, legacy
     .view je skrytý kontrakt modulů. Měří se proto aktivní workspace root
     v app-content. Sonda 134-stul-probe.cjs naměřila na 1920 stage 928 b
     a obsah 880 b, tedy kladné rozměry a použitelnou laťku 40 b. Staré
     .view.on dávalo stage 0 b a obsah -128 b, takže se vůbec neměřilo. */
  const stage = document.querySelector(
    '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
  if (!stage) return null;
  const screen = stage;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  /* Co prvek doopravdy ukazuje. Zavřená zásuvka a schovaný blok mají
     pořád obdélník, jen je oříznutý předkem s overflow, takže by se
     jejich text počítal jako próza na obrazovce, na které není vidět.
     Ořezává se stejně jako v check.js, oddíl SBER_TEXTU. */
  const orezano = el => {
    const r = el.getBoundingClientRect();
    const box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    let n = el.parentElement;
    while (n) {
      const s = getComputedStyle(n);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const q = n.getBoundingClientRect();
        box.l = Math.max(box.l, q.left);
        box.t = Math.max(box.t, q.top);
        box.r = Math.min(box.r, q.right);
        box.b = Math.min(box.b, q.bottom);
      }
      n = n.parentElement;
    }
    return box;
  };
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' ||
          parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };

  const de = document.documentElement;
  const sr = stage.getBoundingClientRect();
  const ss = getComputedStyle(stage);
  const cislo = n => parseFloat(ss.getPropertyValue(n)) || 0;
  // Obsahová oblast plochy, tedy kam smí obsah. Rytá čára přes desku
  // z ní záměrně vystupuje, o to jde ve sloupci bleed.
  const obsahL = sr.left + cislo('border-left-width') + cislo('padding-left');
  const obsahR = sr.right - cislo('border-right-width') - cislo('padding-right');

  /* Nejširší přímý potomek plochy, a to dvakrát. Rytá čára přes desku
     má šířku plochy z definice, takže by ve sloupci vždycky vyhrála a
     zakryla by to, co se doopravdy ptá: jak široký je nejširší BLOK
     obsahu. Proto druhé číslo bez čar. */
  let nejsirsi = 0, nejsirsiKdo = '-', nejsirsiBlok = 0, nejsirsiBlokKdo = '-';
  // Pravý kraj obsahu, tedy nejpravější hrana MEZI všemi přímými dětmi
  // plochy, ne šířka jediné z nich. Modulární sloupec skládá vedle sebe
  // ČELO a víc BOKŮ (docs/20-upgrade.md, rozhodnutí 1) a ČELO je vždycky
  // nejširší JEDNOTLIVÝ blok (dva sloupce), i když BOKY vedle něj vyplní
  // zbytek dráhy. nejsirsiBlok by tam viděl jen ČELO a hlásil prázdno,
  // i kde žádné není; pravyKraj vidí celou vyplněnou řadu.
  let pravyKraj = 0;
  // The full-width console-layout is only a wrapper. Its main panel is a
  // real surface, but an empty context column must not hide right whitespace.
  const konzole = stage.querySelector(':scope > .console-layout');
  const deti = konzole
    ? [...konzole.children].flatMap(el => el.matches('.console-aside') ? [...el.children] : [el])
    : [...stage.children];
  deti.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0 || !videt(el)) return;
    if (r.width > nejsirsi) { nejsirsi = r.width; nejsirsiKdo = znacka(el); }
    if (!el.classList.contains('rule') && r.width > nejsirsiBlok) {
      nejsirsiBlok = r.width;
      nejsirsiBlokKdo = znacka(el);
    }
    if (!el.classList.contains('rule') && r.right > pravyKraj) pravyKraj = r.right;
  });
  const drahy = konzole ? [...konzole.children].map(el => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const l = r.left + (parseFloat(s.paddingLeft) || 0);
    const p = r.right - (parseFloat(s.paddingRight) || 0);
    const deti = [...el.children].filter(x => videt(x) && !x.matches('.rule') && x.getBoundingClientRect().height > 2);
    return {
      draha: znacka(el), bloku: deti.length,
      obsah: Math.round(p - l),
      prazdnoVpravo: deti.length ? Math.round(p - Math.max(...deti.map(x => x.getBoundingClientRect().right))) : Math.round(p - l),
      pretec: Math.max(0, el.scrollWidth - el.clientWidth)
    };
  }) : [];

  // Průměrná šířka znaku při písmu toho konkrétního prvku.
  const platno = document.createElement('canvas').getContext('2d');
  const sirkaZnaku = s => {
    platno.font = s.fontStyle + ' ' + s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    try { platno.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing; }
    catch (e) { /* starší prohlížeč prostrkání na canvasu neumí, chyba to není */ }
    const w = platno.measureText(vstup.veta).width;
    return w > 0 ? w / vstup.veta.length : 0;
  };

  /* Próza je souvislý text, ne řádek se jménem vlevo a číslem vpravo.
     Rozpoznává se dvěma pravidly, protože jedno na sazbu v appce nestačí:

     1. Prvek má vlastní textové uzly aspoň o čtyřiceti znacích. Tímhle
        projde prázdný stav, který se skládá z tučné věty v <b> a volného
        textu za ní (.prazdno v etalon.css:527), tedy z bloku a volného
        textu vedle sebe.
     2. Prvek má aspoň čtyřicet znaků textu dohromady a žádné jeho dítě
        není blok. Tímhle projde odstavec, ve kterém je uprostřed částka
        v <b> nebo odkaz, tedy text rozřezaný na kusy značkami.

     Mřížka a řádka se vylučují: prvek s display flex, grid nebo table
     je rozvržení, ne odstavec, a jeho dvě půlky by se sečetly do
     "prózy", která na displeji nikdy nestojí za sebou. Ze stejného
     důvodu se vynechává celá tabulka, ta má vlastní míru --mera-deska.

     Měří se nejdelší ŘÁDEK, ne šířka prvku: strop --mera-text mluví
     o řádce, a prvek roztažený přes celou dráhu může nést text zalomený
     do poloviny. Řádky vrací Range přes obsah prvku.

     Co se nezměří: text, který je na obrazovce schovaný, tedy obsah
     zavřené zásuvky. Je to vědomé, próza určuje délku řádky jen tehdy,
     když je vidět; projdi.js zásuvky otevírá, protože se ptá na cíle
     ťuknutí, a to je jiná otázka. */
  const jeBlok = el => {
    const d = getComputedStyle(el).display;
    return d === 'block' || d === 'flow-root' || d === 'list-item' ||
      d === 'flex' || d === 'grid' || d.slice(0, 5) === 'table';
  };
  let prozaPx = 0, prozaZnaku = 0, prozaKdo = '-', prozaText = '';
  stage.querySelectorAll('*').forEach(el => {
    if (el.closest('.tabulka')) return;
    const d = getComputedStyle(el).display;
    if (d === 'flex' || d === 'grid' || d.slice(0, 5) === 'table' ||
        d === 'inline-flex' || d === 'inline-grid') return;
    const vlastni = [...el.childNodes].filter(n => n.nodeType === 3)
      .map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    const cely = el.textContent.replace(/\s+/g, ' ').trim();
    /* Věta má slova a písmena. Bez téhle podmínky se za prózu vydává
       klapkové počítadlo: každý sloupec klapky nese pásek číslic 0 až 9,
       takže hlavní číslo Panelu má šedesát tři znaků textu a žádné
       dítě, které by bylo blok. Naměřeno: div.hero na Panelu vypadá
       jako "901234567890... Kč", dvě slova a dvě písmena, a hlásilo se
       jako próza 200 bodů široká.

       Meze jsou dvě a obě mají naměřený důvod. Pět slov je nejkratší
       věta, která v appce stojí (div.lbl na Rozdělovníku, "Ťuknutím
       přiřadíš, podržením posuneš dál"), a zároveň je nad počítadlem
       Panelu (dvě slova) i nad hodnotou na Podkladu k faktuře (tři).
       Aspoň polovina znaků musí být písmena, protože počítadlo o víc
       místech by se přes samotný počet slov protlačilo. */
    const slov = t => (t.match(/\S+/g) || []).length;
    const pismen = t => (t.match(/\p{L}/gu) || []).length;
    const veta = t => slov(t) >= 5 && 2 * pismen(t) >= t.replace(/\s+/g, '').length;
    const jeProza = (vlastni.length >= 40 && veta(vlastni)) ||
      (cely.length >= 40 && veta(cely) && ![...el.children].some(jeBlok));
    if (!jeProza) return;
    const text = (vlastni.length >= 40 && veta(vlastni)) ? vlastni : cely;
    if (!videt(el)) return;
    const clip = orezano(el);
    const rg = document.createRange();
    rg.selectNodeContents(el);
    let nej = 0;
    [...rg.getClientRects()].forEach(q => {
      const x = Math.max(q.left, clip.l), y = Math.max(q.top, clip.t);
      const w = Math.min(q.right, clip.r) - x;
      const h = Math.min(q.bottom, clip.b) - y;
      if (w < 2 || h < 2) return;
      if (q.width > nej) nej = q.width;
    });
    if (nej > prozaPx) {
      const s = getComputedStyle(el);
      const znak = sirkaZnaku(s);
      prozaPx = nej;
      prozaZnaku = znak ? Math.round(nej / znak) : 0;
      prozaKdo = znacka(el);
      prozaText = text.slice(0, 28);
    }
  });



  /* Rytá čára přes desku. Dnes má na stole záporné okraje spočítané na
     okno, tedy sahá od zárubně seznamu k pravé hraně okna. Měří se, o
     kolik bodů vystupuje z obsahové oblasti, a zvlášť se počítá, kolik
     jich vyleze i z obdélníku .stage: to už by bylo vodorovné přetečení
     a chytil by ho sloupec plocha.

     KAŽDÁ STRANA ZVLÁŠŤ, a je to oprava naměřené vady. Do 19. srpna tu
     stálo jediné číslo Math.max(vlevo, vpravo) a to slévalo obě strany
     do jednoho maxima. Čára, která vlevo přesahuje o 54 bodů a vpravo
     končí 256 bodů UVNITŘ plochy, se pak hlásila jako 54, tedy jako
     čára přes celou desku, ačkoliv je to pahýl. Přesně tak to na Jobs
     a na pěti zanořených obrazovkách je, viz oddíl 6 v hlavičce.

     Záporné číslo tedy není chyba měření, je to zpráva: čára končí tolik
     bodů před hranou obsahové oblasti. Krok 10 přepočítává záporné okraje
     .rule.bleed a bez téhle dvojice by neměl proti čemu měřit.

     Když je čar na obrazovce víc, bere se z každé strany MINIMUM, tedy
     ta nejhorší z nich. Maximum by nejkratší čáru schovalo za nejdelší
     a slepé místo by se jen posunulo o patro výš. Ze stejného důvodu
     se drží i nejkratší naměřená délka čáry (bleedSirka): bez ní se
     nedá říct, jestli je pahýl krátký, nebo jen posunutý. */
  let bleedVlevo = null, bleedVpravo = null, bleedSirka = null;
  let bleedVen = 0, bleedu = 0;
  screen.querySelectorAll('.rule.bleed').forEach(n => {
    const r = n.getBoundingClientRect();
    if (r.width <= 0 || !videt(n)) return;
    bleedu++;
    const vlevo = obsahL - r.left;
    const vpravo = r.right - obsahR;
    bleedVlevo = bleedVlevo === null ? vlevo : Math.min(bleedVlevo, vlevo);
    bleedVpravo = bleedVpravo === null ? vpravo : Math.min(bleedVpravo, vpravo);
    bleedSirka = bleedSirka === null ? r.width : Math.min(bleedSirka, r.width);
    if (r.left < sr.left - 0.5 || r.right > sr.right + 0.5) bleedVen++;
  });

  /* Výjimky prázdna vpravo se rozpoznávají z přesných selektorů v CSS, ne
     z názvů obrazovek. Špatný selektor vyhodí querySelector, chytíme ho a
     výjimka se neaplikuje, takže se prozradí jako mrtvý klíč, ne jako tiše
     rozvolněná laťka. */
  const prazdnoVyjimky = (vstup.vyjimky || []).filter(x => {
    try { return !!document.querySelector(x.selector); }
    catch (e) { return false; }
  }).map(x => x.klic);

  return {
    pretecDok: de.scrollWidth - de.clientWidth,
    pretecPlochy: Math.max(0, stage.scrollWidth - stage.clientWidth, ...drahy.map(x => x.pretec)),
    drahy,
    stage: Math.round(sr.width),
    obsah: Math.round(obsahR - obsahL),
    nejsirsi: Math.round(nejsirsi),
    nejsirsiKdo,
    nejsirsiBlok: Math.round(nejsirsiBlok),
    nejsirsiBlokKdo,
    prazdnoVpravo: pravyKraj > 0 ? Math.round(obsahR - pravyKraj) : null,
    prazdnoVyjimky,
    prozaPx: Math.round(prozaPx),
    prozaZnaku,
    prozaKdo,
    prozaText,

    bleedu,
    bleedVlevo: bleedVlevo === null ? null : Math.round(bleedVlevo),
    bleedVpravo: bleedVpravo === null ? null : Math.round(bleedVpravo),
    bleedSirka: bleedSirka === null ? null : Math.round(bleedSirka),
    bleedVen,
    prazdne: stage.innerText.trim().length < 12
  };
};

/* Výjimky laťky PRÁZDNO VPRAVO NA 1920. Každá nese přesný selektor z CSS,
   číslo záměrně ucapaného obsahu a písemný důvod. Obsahují se z DOM v ZMER,
   ne podle názvu obrazovky, aby žádná deklarovaná výjimka nemohla být mrtvým
   klíčem, který tiše drží širokou laťku. Pořadí: dřív nabídka (viz smyčka),
   pak tyto dvě. Laťka pro všechny ostatní obrazovky zůstává 40 bodů. */
const VYJIMKY_PRAZDNO = [
  {
    klic: 'celoobrazovkovy-okamzik',
    selector: '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view="uvod"], [data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view="prihlaseni"]',
    sirka: 680,
    duvod: 'První spuštění a Přihlášení jsou celoobrazovkové okamžiky bez boční lišty; obsah stojí na střed ve sloupci 680 (apple-pages.css:354-364), takže zbylý smalt je záměr, ne prázdno (viz úvod brány :95-98).'
  },
  {
    klic: 'centrovany-konzolovy-obal',
    /* D70: v Reactu je centrovaný obal (max-width 1440, margin-inline auto,
       appshell.css:256) samotný workspace root. Konzolové obaly nesou
       třídy work-root, money-workspace nebo s1/s4/s5-workspace. Sonda
       134-stul-probe.cjs potvrdila shodu na zakázkách i na Přehledu. */
    selector: '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] > [data-view]:is(.work-root,.money-workspace,.s1-workspace,.s4-workspace,.s5-workspace)',
    sirka: 1440,
    duvod: 'Konzolové obaly mají max-width 1440 a margin-inline auto (apple-pages.css:3-8, --ui-content v apple-liquid.css:21); 51 bodů je polovina záměrného centrování (1542-1440)/2, ne holý smalt.'
  },
  {
    /* D79: Privacy.jsx root je .apa-privacy s data-view="soukromi" a 72ch
       čtecím sloupcem. Selektor je svázaný s app-content, jinak by seděl i na
       skrytý legacy .view[data-view="soukromi"] a rozvolnil laťku na všech
       obrazovkách. Naměřeno 285 bodů na 1920 v denní i noční kůži. */
    klic: 'centrovany-cteci-sloupec-soukromi',
    selector: '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view="soukromi"]',
    sirka: 680,
    duvod: 'D79 převedl Privacy.jsx z .s4-workspace na .apa-privacy a z úzkého céla na 72ch čtecí sloupec vycentrovaný v 1440px obalu (preview/ui/workspaces/Privacy.jsx:165, STILY.maxWidth a .apa-hlava maxWidth 72ch). Na 1920 v denní i noční kůži naměřeno prázdnoVpravo 285 bodů; limit (1360-680)/2 = 340 bodů je nad tímto záměrným centrováním, ne nad holým smaltem. Laťka 40 bodů zůstává pro všechny ostatní obrazovky.'
  }
];

(async () => {
  const zacatek = Date.now();
  const chyby = [];
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: SIRKY[0], height: VYSKA },
    deviceScaleFactor: 1
  });
  await bezSite(p);
  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      chyby.push('KONZOLE: ' + m.text());
    }
  });

  const vyrobData = vyrizniVyrobData();
  if (!vyrobData) {
    chyby.push('CHYBA: vyrobData() se ze zdroje projdi.js nedala vyříznout, '
      + 'měřilo by se nad prázdnou appkou');
  } else if (!KLIC || !VERZE) {
    chyby.push('CHYBA: klíč úložiště nebo číslo verze se v data.js nenašly');
  } else {
    await p.addInitScript(vyrobData, { klic: KLIC, verze: VERZE });
  }

  await p.goto(ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForTimeout(600);

  const nasazeno = await p.evaluate(() => ({
    zakazky: (window.Etalon.data.db.zakazky || []).length,
    klienti: (window.Etalon.data.db.klienti || []).length,
    chyba: window.__osivo || null
  }));
  if (nasazeno.chyba) chyby.push('CHYBA: ' + nasazeno.chyba);
  if (!nasazeno.zakazky) {
    chyby.push('CHYBA: zkušební data se nenasadila, seznamy jsou prázdné '
      + 'a šířky se měří na nadpisech');
  }

  // Úvod a zámek stojí přes celou obrazovku a v cestě všemu ostatnímu.
  await p.evaluate(() => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
  });

  /* Seznam obrazovek se čte z DOM, ne z ručního seznamu. Sloučení
     obrazovek na jedenáct je v backlogu (položka 4 a 5) a opsaný seznam
     by po něm tiše měřil něco jiného, než co v appce je. Rejstřík se
     vynechává, protože sám o sobě říká, že je rozcestník náhledu a ne
     obrazovka appky (preview/build.py, REJSTRIK). */
  const pohledy = await p.evaluate(() =>
    [...document.querySelectorAll('.view[data-view]')]
      .filter(v => v.dataset.view !== 'rejstrik')
      .map(v => ({ v: v.dataset.view, nazev: v.dataset.nazev || v.dataset.view })));
  /* Pětadvacet je stav po první dávce sloučení obrazovek na jedenáct
     (docs/16-backlog.md, položka 12): zanikl Panel, Audit se stal
     oddílem Runwaye a tři obrazovky se staly vysunutými plochami, které
     .view nemají. Číslo bude klesat s každou další dávkou; hlásí se,
     ať se změna nestane potichu. */
  if (pohledy.length !== 25) {
    console.log('POZOR: obrazovek je ' + pohledy.length + ', ne 25. Sestavení se '
      + 'změnilo a výchozí míra v hlavičce tohohle souboru už neplatí celá.');
  }

  // Detail zakázky a detail klienta se bez id kreslí jako prázdno.
  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null,
      'klient-plus': (D.db.klienti[0] || {}).id || null
    };
  });

  const sirky = jenSirka ? SIRKY.filter(s => s === jenSirka) : SIRKY;
  if (!sirky.length) {
    console.log('šířka ' + jenSirka + ' není v seznamu: ' + SIRKY.join(', '));
    await b.close();
    process.exit(1);
  }

  const sloupec = Math.max(...pohledy.map(x => x.nazev.length), 18);
  const hlava = 'obrazovka'.padEnd(sloupec) +
    '   pretec  plocha   stage   obsah  nejsirsi  bezcary   proza  znaku  elevaci  bleedL  bleedR  prazdno1920';
  // Pomlčka místo nuly tam, kde se neměřilo nic. Nula je naměřená
  // hodnota (čára končí přesně na hraně obsahu) a obrazovka bez jediné
  // .rule.bleed ji nesmí předstírat.
  const bunka = x => x === null ? '-' : String(x);
  const vse = [];
  // Povrch na stole, klíčovaný skinem a dvojicí šířka|pohled. Telefon
  // se sbírá do druhé mapy až za smyčkou a porovnává se s ním kus po
  // kuse, viz oddíl SHODA POVRCHU níž.
  const povrchStul = {};
  const povrchTelefon = {};
  let spatne = 0;
  const pouziteVyjimky = new Set();

  for (const sirka of sirky) {
    await p.setViewportSize({ width: sirka, height: VYSKA });
    await p.waitForTimeout(300);
    for (const [trida, jmenoSkinu] of SKINY) {
      await p.evaluate(s => { document.body.className = 'app ' + s; }, trida);
      await p.waitForTimeout(250);
      console.log('\n===== ' + sirka + ' na ' + VYSKA + ', ' + jmenoSkinu + ' =====');
      console.log(hlava);
      for (const { v, nazev } of pohledy) {
        if (jenPohled && v !== jenPohled) continue;
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        // Příchod obrazovky je animace a obdélníky během ní lžou.
        // Doba je z pohyb.js, viz USAZENI výš.
        await p.waitForTimeout(USAZENI);
        /* DOJEZD PŘÍCHODU. P.najezd (pohyb.js) drží dětem pod ohybem
           plochy třídu .ceka a s ní posun o 9 bodů; co je pod ohybem,
           IntersectionObserver nepustí nikdy, protože brána neroluje.
           Naměřeno na sestavené appce, 402 na 874, po USAZENI: Home 8
           čekajících bloků, Zakázky 3, Sliby 5, Report 1, Zápis 1, po
           dojedVse() nula. Měřit se má klid, ne příjezd. (Nález
           stavitele pohybu, druhá vlna, kolo 1.) */
        await p.evaluate(() => window.Etalon.app.dojedVse());
        await p.waitForTimeout(60);
        const m = await p.evaluate(ZMER, { veta: VETA, vyjimky: VYJIMKY_PRAZDNO });
        /* Kázeň elevace se měří druhým voláním, ne uvnitř ZMER: měření
           bydlí v preview/elevace.js a do stránky se dostane jedině
           jako CELÁ funkce prvním argumentem p.evaluate. Opsat ji sem
           podruhé nepřipadá v úvahu, právě to sjednocení seznamů
           v srpnu opravovalo.

           Na stole to má vlastní smysl navíc: recept, který se objeví
           až od bodu zlomu 900 nahoru, je stolní povrch bez telefonního
           protějšku, a to nová doktrína zakazuje. */
        const el = (await p.evaluate(ZMER_ELEVACE,
          { koren: '.view.on .screen', zebrik: ELEVACE }))[0]
          || { receptu: 0, mimoZebrik: 0, seznamMimo: [] };
        if (m) { m.elevaci = el.receptu; m.mimoZebrik = el.mimoZebrik; m.seznamMimo = el.seznamMimo; }
        // Povrch se sbírá vedle rozvržení, ne místo něj. Od vlny 18 se
        // sbírá po klíčích data-p (ZMER_POVRCH_PARY výš), ne prvním
        // výskytem jako ZMER_POVRCH v elevace.js; seznam vlastností je
        // týž. Do stránky se dostane jedině jako CELÁ funkce prvním
        // argumentem p.evaluate, Playwright do stránky posílá jen data.
        const pv = await p.evaluate(ZMER_POVRCH_PARY,
          { koren: '.view.on .screen', komponenty: KOMPONENTY });
        if (pv) {
          povrchStul[jmenoSkinu] = povrchStul[jmenoSkinu] || {};
          povrchStul[jmenoSkinu][sirka + '|' + v] = pv;
        }
        if (!m) {
          chyby.push('CHYBA: obrazovka ' + v + ' se na ' + sirka + ' nevykreslila');
          spatne++;
          continue;
        }
        const zle = m.pretecDok > 0 || m.pretecPlochy > 0;
        if (zle) spatne++;
        /* PRÁZDNO VPRAVO NA 1920 (docs/20-upgrade.md, vlna 3, D1 Brány).
           Brána proti návratu Davidovy stížnosti číslo 3, tedy proti
           "holému smaltu" vpravo od obsahu na plném HD monitoru. Měří se
           jen na 1920, protože jen tam plán slibuje pět sloupců a jen
           tam se stížnost naměřila (docs/20-upgrade.md, tabulka
           v rozhodnutí 1). Bere se m.prazdnoVpravo (pravý kraj CELÉ
           vyplněné řady), ne nejsirsiBlok: ČELO samo je vždycky nejširší
           JEDNOTLIVÝ blok (dva sloupce), takže by nejsirsiBlok hlásil
           prázdno i tam, kde BOKY vedle ČELA zbylé sloupce vyplňují.
           Laťka 40 bodů je z téhož plánu. */
        const prazdnoVpravo = sirka === 1920 ? m.prazdnoVpravo : null;
        /* Adresář příkazů je záměrně centrován a ucapán na 960 bodů poté,
           co owner odmítl dlaždice přes celou šířku; jeho přesný poloviční
           okraj se toleruje, užší či posunutá Nabídka pořád spadne. Dvě
           nové výjimky níže mají přesné selektory a písemný důvod výš v
           VYJIMKY_PRAZDNO a aplikují se jen tam, kde selektor sedí. Všechny
           ostatní obrazovky drží původní laťku 40 bodů. */
        let prazdnoLimit = 40;
        let prazdnoVyjimka = null;
        if (prazdnoVpravo !== null) {
          if (v === 'nabidka') {
            prazdnoLimit = Math.max(40, (m.obsah - 960) / 2);
          } else {
            const prazdnoNalez = VYJIMKY_PRAZDNO.find(
              x => (m.prazdnoVyjimky || []).includes(x.klic));
            if (prazdnoNalez) {
              prazdnoLimit = Math.max(40, (m.obsah - prazdnoNalez.sirka) / 2);
              prazdnoVyjimka = prazdnoNalez;
              pouziteVyjimky.add(prazdnoNalez.klic);
            }
          }
        }
        const prazdnoZle = prazdnoVpravo !== null && prazdnoVpravo > prazdnoLimit;
        if (prazdnoZle) spatne++;
        if (prazdnoVyjimka) console.log(
          '  POUŽITÁ VÝJIMKA ' + prazdnoVyjimka.klic + ' na ' + nazev +
          ': ' + prazdnoVyjimka.duvod + ' (prázdno ' + prazdnoVpravo +
          ', limit ' + prazdnoLimit + ')');
        vse.push({ sirka, skin: jmenoSkinu, v, nazev, ...m, prazdnoVpravo });
        console.log(
          nazev.padEnd(sloupec) +
          String(m.pretecDok).padStart(9) +
          String(m.pretecPlochy).padStart(8) +
          String(m.stage).padStart(8) +
          String(m.obsah).padStart(8) +
          String(m.nejsirsi).padStart(10) +
          String(m.nejsirsiBlok).padStart(9) +
          String(m.prozaPx).padStart(8) +
          String(m.prozaZnaku).padStart(7) +
          (m.elevaci + ' (' + m.mimoZebrik + ')').padStart(9) +
          bunka(m.bleedVlevo).padStart(8) +
          bunka(m.bleedVpravo).padStart(8) +
          bunka(prazdnoVpravo).padStart(8) +
          (zle ? '   <<< VODOROVNÉ PŘETEČENÍ' : '') +
          (prazdnoZle ? '   <<< PRÁZDNO NA 1920 (' + prazdnoVpravo + ' bodů)' : '') +
          (m.prazdne ? '   (prázdná plocha)' : ''));
      }
    }
  }

  /* SHODA POVRCHU, TELEFON PROTI STOLU. Sběr, vyhodnocení je až za
     tabulkami, aby se výpis nerozbil uprostřed.

     Appka se otevře ještě jednou na 390 na 844 a projdou se tytéž
     obrazovky v týchž dvou skinech. Porovnává se jen povrch, který
     neměří preview/shoda.js, tedy typografie, stín a viditelný rám
     (konstanta POVRCH v preview/elevace.js); tvar a barvu měří shoda.js
     na dvou zařízeních a opsat je sem podruhé by znamenalo, že dvě
     brány hlásí jeden nález dvakrát.

     Telefon se porovnává proti KAŽDÉ stolní šířce zvlášť, ne jen proti
     jedné. Mediální dotaz, který povrch mění, se totiž nemusí chytit
     na 900: kdo napíše @media (min-width: 1440px), rozejde se stolu
     s telefonem až na největším monitoru a proti 1024 by prošel. */
  await p.setViewportSize(TELEFON);
  await p.waitForTimeout(400);
  for (const [trida, jmenoSkinu] of SKINY) {
    await p.evaluate(x => { document.body.className = 'app ' + x; }, trida);
    await p.waitForTimeout(250);
    for (const { v } of pohledy) {
      if (jenPohled && v !== jenPohled) continue;
      await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
      await p.waitForTimeout(USAZENI);
      // Týž dojezd jako u stolních šířek výš: povrch telefonu se má
      // číst v klidu, ne devět bodů po cestě.
      await p.evaluate(() => window.Etalon.app.dojedVse());
      await p.waitForTimeout(60);
      const pv = await p.evaluate(ZMER_POVRCH_PARY,
        { koren: '.view.on .screen', komponenty: KOMPONENTY });
      if (pv) {
        povrchTelefon[jmenoSkinu] = povrchTelefon[jmenoSkinu] || {};
        povrchTelefon[jmenoSkinu][v] = pv;
      }
    }
  }

  await b.close();

  /* Shrnutí po šířkách. Tabulky výš jsou úplné, tohle je to, co se
     porovnává mezi kroky: jak se s šířkou okna mění tvar. */
  console.log('\n===== SHRNUTÍ PO ŠÍŘKÁCH =====');
  console.log('sirka   stage   obsah  nejsirsi max  bezcary max  proza max  znaku max  elevaci max  bleedL min  bleedR min');
  for (const sirka of sirky) {
    const r = vse.filter(x => x.sirka === sirka);
    if (!r.length) continue;
    const max = k => Math.max(...r.map(x => x[k]));
    /* U čáry se ve shrnutí bere MINIMUM, ne maximum, a to na každé
       straně zvlášť. Maximum říká, jak daleko nejvíc čára vyleze, což
       je hezké číslo o nejdelší čáře; otázka ale zní, jestli některá
       čára hranu nedotahuje, a na tu odpovídá minimum. */
    const min = k => {
      const h = r.map(x => x[k]).filter(x => x !== null);
      return h.length ? Math.min(...h) : null;
    };
    console.log(
      String(sirka).padEnd(8) +
      String(max('stage')).padStart(6) +
      String(max('obsah')).padStart(8) +
      String(max('nejsirsi')).padStart(12) +
      String(max('nejsirsiBlok')).padStart(13) +
      String(max('prozaPx')).padStart(11) +
      String(max('prozaZnaku')).padStart(11) +
      String(max('elevaci')).padStart(13) +
      bunka(min('bleedVlevo')).padStart(12) +
      bunka(min('bleedVpravo')).padStart(12));
  }

  // Nejdelší próza a nejširší obsah, pojmenované. Bez jména by se
  // nedalo poznat, kterou obrazovku má další krok chytit.
  const nejProza = [...vse].sort((a, b2) => b2.prozaPx - a.prozaPx).slice(0, 8);
  console.log('\nnejdelší řádky prózy (doktrína čte řádku, ne šířku prvku):');
  nejProza.forEach(x => console.log(
    '  ' + String(x.prozaPx).padStart(4) + ' b  ' +
    String(x.prozaZnaku).padStart(3) + ' znaků   ' +
    String(x.sirka).padStart(4) + '  ' + x.nazev.padEnd(sloupec) + ' ' +
    x.prozaKdo.padEnd(16) + ' ' + JSON.stringify(x.prozaText)));

  const nejSiroke = [...vse].sort((a, b2) => b2.nejsirsiBlok - a.nejsirsiBlok).slice(0, 8);
  console.log('\nnejširší bloky obsahu, tedy přímí potomci plochy bez ryté čáry:');
  nejSiroke.forEach(x => console.log(
    '  ' + String(x.nejsirsiBlok).padStart(5) + ' b   ' +
    String(x.sirka).padStart(4) + '  ' + x.nazev.padEnd(sloupec) + ' ' + x.nejsirsiBlokKdo));

  /* Recepty stínu mimo žebřík, sečtené přes celý běh. Po obrazovkách
     to nemá smysl vypisovat: tentýž recept stojí na dvaceti z nich
     a dvacet řádků o jednom nálezu je šum. Branou to tady není, tvrdou
     bránu na kázeň elevace drží preview/projdi.js nad živou appkou;
     tady je to zpráva o tom, jestli se od bodu zlomu 900 nahoru
     neobjevil povrch, který na telefonu není. */
  const mimoNaStole = new Set();
  vse.forEach(x => (x.seznamMimo || []).forEach(r => mimoNaStole.add(r)));
  console.log('\nrecepty stínu mimo žebřík doktríny (0, 1, 4, 8, 24), přes všechny šířky: ' +
    mimoNaStole.size);
  [...mimoNaStole].slice(0, 8).forEach(r => console.log('  ' + r.slice(0, 110)));
  if (mimoNaStole.size > 8) console.log('  a další ' + (mimoNaStole.size - 8));

  /* SHODA POVRCHU, TELEFON PROTI STOLU. Vyhodnocení.

     TOHLE JE BRÁNA, na rozdíl od všeho ostatního v tomhle souboru
     kromě vodorovného přetečení. Davidovo pravidlo z 20. srpna zní
     "chci aby na telefonu i pc vse vypadalo stejne" a doktrína
     (docs/03-design.md, oddíl ZÁVAZNÉ PRAVIDLO) z něj dělá měřitelnou
     dvojici: povrch se lišit nesmí, rozvržení smí. Tady se měří ta
     první polovina, tvar a barvu měří preview/shoda.js.

     LAŤKA JE NULA A NEZVEDÁ SE. Naměřeno při zavedení brány, 20. srpna:
     na 3250 porovnání proti každé stolní šířce vyšel rozdíl nula.
     Není to tedy laťka nastavená na dnešní stav, je to laťka nastavená
     na správný stav, který appka náhodou už má. Kdo ji poruší, poruší
     ji nově.

     Nález se vypisuje po vlastnostech, ne po obrazovkách: tentýž
     mediální dotaz rozejde tutéž součástku na dvaceti obrazovkách
     a dvacet řádků o jedné příčině je šum. */
  let povrchRozdilu = 0;
  const povrchChybi = [];
  {
    const videno = {};
    const podleVlastnosti = {};
    let porovnani = 0;
    SKINY.forEach(([, jmenoSkinu]) => {
      const tel = povrchTelefon[jmenoSkinu] || {};
      Object.keys(tel).forEach(jm => Object.keys(tel[jm]).forEach(k => { videno[k] = true; }));
      sirky.forEach(sirka => {
        const stul = {};
        Object.keys(povrchStul[jmenoSkinu] || {}).forEach(klic => {
          const [w, v] = klic.split('|');
          if (Number(w) === sirka) stul[v] = povrchStul[jmenoSkinu][klic];
        });
        // Porovnání je spárovaný prvek krát vlastnost; co je jen na
        // jednom zařízení, se nepočítá (viz ZMER_POVRCH_PARY).
        Object.keys(tel).forEach(v => {
          if (!stul[v]) return;
          Object.keys(tel[v]).forEach(jmeno => {
            if (!stul[v][jmeno]) return;
            Object.keys(tel[v][jmeno]).forEach(k => {
              if (stul[v][jmeno][k]) porovnani += Object.keys(tel[v][jmeno][k]).length;
            });
          });
        });
        porovnejPovrchPary(tel, stul).forEach(n => {
          povrchRozdilu++;
          const klic = n.jmeno + ' ' + n.vlastnost + ': ' + n.telefon + '  |  ' + n.stul +
            '  (' + n.klic + ')';
          podleVlastnosti[klic] = podleVlastnosti[klic] || [];
          podleVlastnosti[klic].push(n.pohled + ' na ' + sirka + ' ' + jmenoSkinu);
        });
      });
    });
    KOMPONENTY_POVINNE.forEach(j => { if (!videno[j]) povrchChybi.push(j); });

    console.log('\n===== SHODA POVRCHU, TELEFON ' + TELEFON.width + ' PROTI STOLU =====');
    console.log('Měří se typografie, stín a viditelný rám, tedy povrch, který neměří');
    console.log('preview/shoda.js (ta bere počet součástek, výšku, rádius a barvy).');
    console.log('porovnání ' + porovnani + ', rozdílů ' + povrchRozdilu + ', laťka je nula');
    Object.entries(podleVlastnosti)
      .sort((a, b2) => b2[1].length - a[1].length)
      .slice(0, 12)
      .forEach(([klic, kde]) => {
        console.log('  <<< ' + klic);
        console.log('      na ' + kde.length + ' místech, například ' + kde.slice(0, 3).join(', '));
      });
    if (povrchChybi.length) {
      console.log('  <<< obchůzka vůbec nepotkala: ' + povrchChybi.join(', '));
      console.log('      Součástka, kterou průchod nepotká, se neměří, a brána by tím');
      console.log('      tiše zezelenala. Buď se do appky vrátila, nebo se má vyškrtnout');
      console.log('      z KOMPONENTY_POVINNE v preview/elevace.js.');
    }
    if (!povrchRozdilu && !povrchChybi.length) {
      console.log('  telefon a stůl se shodují v každé měřené vlastnosti');
    }
  }

  /* Rytá čára, obě strany zvlášť a obrazovka po obrazovce. Jediné číslo
     za celý běh by tady lhalo: čáry jsou v appce dvojího druhu (přímé
     dítě plochy a čára zanořená hlouběji) a jejich pravé konce leží
     stovky bodů od sebe. Krok 10 přepočítává záporné okraje .rule.bleed
     a tahle tabulka je jeho výchozí míra. */
  const sBleedem = [...new Set(vse.filter(x => x.bleedu > 0).map(x => x.nazev))];
  const bezBleedu = pohledy.length - sBleedem.length;
  console.log('\nrytá čára přes desku: ' + bezBleedu + ' z ' + pohledy.length +
    ' obrazovek ji nemá vůbec, ven z obdélníku .stage vyleze ' +
    vse.reduce((a, x) => a + x.bleedVen, 0) + ' čar');
  if (sBleedem.length) {
    console.log('L je přesah vlevo, R vpravo, obojí přes obsahovou oblast. ' +
      'Záporné R znamená, že čára');
    console.log('končí tolik bodů PŘED pravou hranou obsahu, tedy je to pahýl, ne čára přes desku.');
    console.log('obrazovka'.padEnd(sloupec) + sirky.map(s =>
      String(s).padStart(13)).join(''));
    sBleedem.forEach(nazev => {
      const bunky = sirky.map(sirka => {
        const r = vse.filter(x => x.nazev === nazev && x.sirka === sirka && x.bleedu > 0);
        if (!r.length) return '-'.padStart(13);
        const l = [...new Set(r.map(x => x.bleedVlevo))];
        const p = [...new Set(r.map(x => x.bleedVpravo))];
        // Den a Noc mění materiál, ne geometrii. Kdyby se rozešly,
        // je to nález a musí být vidět, ne zprůměrovat.
        const zn = (l.length > 1 || p.length > 1) ? ' !' : '';
        return (l.join('/') + ' / ' + p.join('/') + zn).padStart(13);
      });
      console.log(nazev.padEnd(sloupec) + bunky.join(''));
    });
    const nejkratsi = [...vse].filter(x => x.bleedu > 0)
      .sort((a, b2) => a.bleedVpravo - b2.bleedVpravo)[0];
    console.log('nejkratší pravý konec: ' + nejkratsi.nazev + ' na ' + nejkratsi.sirka +
      ', čára měří ' + nejkratsi.bleedSirka + ' bodů v obsahové oblasti ' +
      nejkratsi.obsah + ' a končí ' + Math.abs(nejkratsi.bleedVpravo) +
      ' bodů před její pravou hranou');
  }

  console.log('\nzkušební data: ' + nasazeno.zakazky + ' zakázek, ' +
    nasazeno.klienti + ' klientů, vyrobená za běhu ve vyrobData() ze zdroje');
  console.log('preview/projdi.js. V repozitáři z nich neleží ani řádek a zmizela s oknem.');
  console.log('Prahy tenhle krok tvrdí tři: vodorovné přetečení a shodu povrchu telefonu');
  console.log('se stolem, obě s laťkou nula, a od vlny 3 upgradu prázdno vpravo od obsahu');
  console.log('na 1920, laťka 40 bodů (docs/20-upgrade.md, D1 Brány). Výjimky s přesným');
  console.log('selektorem a důvodem výš (Nabídka, celoobrazovkové okamžiky, centrový');
  console.log('konzolový obal) jsou vypsané u každého použití. Ostatní čísla výš jsou');
  console.log('výchozí míra dnešního stavu, ne posudek.');
  const mrtveVyjimky = VYJIMKY_PRAZDNO
    .filter(x => !pouziteVyjimky.has(x.klic))
    .map(x => x.klic + ' (' + x.duvod + ')');
  if (mrtveVyjimky.length) console.log(
    '\n<<< MRTVÉ KLÍČE VÝJIMKY PRÁZDNO VPRAVO: ' + mrtveVyjimky.join(' | ') +
    '. Deklarovaná výjimka se neaplikovala ani na jednu obrazovku, její laťka' +
    ' by držela bez měření, a proto brána padá.');
  console.log('použité výjimky: ' + (pouziteVyjimky.size
    ? [...pouziteVyjimky].join(', ') : 'žádné'));
  console.log('chyby v konzoli: ' + (chyby.length ? chyby.join(' | ') : 'žádné'));
  console.log('obrazovek: ' + pohledy.length + ', šířek: ' + sirky.length +
    ', skinů: ' + SKINY.length + ', měření: ' + vse.length +
    ', problémových: ' + spatne +
    ', rozdílů povrchu telefon proti stolu: ' + (povrchRozdilu + povrchChybi.length) +
    ', trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');
  process.exit(spatne || chyby.length || povrchRozdilu || povrchChybi.length || mrtveVyjimky.length ? 1 : 0);
})();
