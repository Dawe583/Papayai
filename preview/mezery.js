/* Brána mezer a přetečení. Ptá se tří otázek, na které do 26. srpna 2026
   neodpovídala žádná jiná: kde v ploše zůstává díra, kde končí obsah
   proti šířce plochy, a co appka uřízne, protože se to nevešlo.

   PROČ VZNIKLA

   Vlna 8 slíbila samostatný průchod na mezery a přetečení a nevznikl
   (docs/27-vlna8.md, oddíl 1; nález je zapsaný v docs/28-main-dodelani.md,
   tabulka v oddílu 1, řádek 4). Zadání ji objednává v oddílu 3.4 a je to
   devátá brána repozitáře vedle build.py, check.js, projdi.js, stul.js,
   shoda.js, hunter/nasucho.js, tym/nasucho.js a ios/Papayai/nasucho.py.

   Za vznikem stojí Davidova věta o stolním rozvržení, doslova:
   "vsechno nahrnute doleva". Na tu odpovídá druhé měření, a odpovídá
   číslem: GitHub na 1920 končí inkoustem na 58,1 procenta obsahové
   šířky plochy, tedy za obsahem zůstává 41,9 procenta holého povrchu.
   Bez tohohle měření to appka nikde nehlásila.

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) na třech šířkách,
   v obou skinech, projde všechny obrazovky přes window.Etalon.app.jdi()
   a na každé změří tři čísla.

     402 na 874    iPhone 16 Pro, táž šířka jako v shoda.js
     1440 na 900   MacBook Pro 15 a běžný externí monitor
     1920 na 900   Full HD, nejběžnější stolní monitor vůbec

   Tři šířky, ne pět: pět jich má stul.js a ptá se, kde se rozvržení
   láme. Tahle brána se ptá, kolik místa obsah nechá ležet ladem, a na
   to stačí telefon, notebook a monitor. Poměr pixelů je 1 na všech
   třech, protože se měří body rozvržení, ne vykreslené pixely.

   1. SVISLÁ DÍRA. Největší souvislé prázdno mezi dvěma po sobě jdoucími
      bloky v HLAVNÍ DRÁZE plochy .stage. Bloky jsou přímé děti plochy
      (app.css:930 a 943 s nimi tak taky zachází), hlavní dráha je ta,
      kde bloky začínají na nejmenším x. Dno se vede jako běh, takže
      blok, který sahá pod ten následující, díru neudělá.

      Blokem je jen PLOCHA. Vlasová linka přes celou desku (.rule.bleed)
      je taky přímé dítě plochy, ale doktrína ji vede jako oddělovač,
      ne jako blok, a měřit vzdálenost mezi dvěma vlasy nemá smysl.
      Vyřazuje se proto podle výšky, do dvou bodů; proč to není
      opatrnost ale oprava naměřená na Settings, stojí u toho filtru.

      Na stole je plocha mřížka s auto-fit sloupci (app.css:847 az 917)
      a hustým tokem, takže hlavní dráha smí přeskočit kus, který vedle
      ní vyplnil bok. Do brány to jde tak jako tak, měří se dráha, ale
      zamlčet se to nesmí: k číslu se proto hlásí, kolik děr je krytých
      sousední dráhou. Dnes 0 z 33 na 402, 21 z 33 na 1440 a 19 z 33
      na 1920. Bez toho by čtenář z čísla 392,1 na Radaru usoudil na
      půl obrazovky prázdna, a přitom tam vedle stojí bok.

   2. VODOROVNÉ VYUŽITÍ. Kde končí obsah proti obsahové šířce plochy,
      v procentech. Počítá se z INKOUSTU, ne z rámečků: rámeček bloku
      přes celou dráhu vyplní šířku vždycky, takže by odpověď na
      "vsechno nahrnute doleva" byla vždycky sto procent. Inkoustem je
      řádkový box textu (přes Range nad textovým uzlem, jako to dělá
      check.js), obrázek, kresba a vstupní pole. Rytá čára .rule.bleed
      inkoust není a číslo nekazí, ačkoliv sahá přes celou desku.

   3. PŘETEČENÍ. Prvek, jehož scrollWidth přerůstá clientWidth a který
      má overflow hidden nebo clip, tedy ten přesah doopravdy uřízne.
      Úmyslný ořez třemi tečkami (text-overflow: ellipsis, app.css:239
      a 679) se počítá zvlášť a do brány NEJDE: je to sazba, ne vada
      rozvržení, a smíchaný s ostatními by nález přehlušil.

   OŘEZ PŘEDKY, BEZ KTERÉHO SE MĚŘÍ CIZÍ OBRÁZEK

   getBoundingClientRect o ořezu předků neví. Vrátí polohu, kde by prvek
   byl, i když ho rodič se zavřenou zásuvkou dávno uřízl, takže by se
   do díry počítal blok, který není vidět. Rámeček se proto ořezává
   každým předkem s overflow jiným než visible; vzor té funkce je
   v preview/check.js pod jménem orezano a tady se jmenuje orezRetez.

   Ořezává se i ROLOVACÍ plochou, a je to obrat proti shoda.js, který
   ořez rolovacím předkem záměrně nedělá. Důvod je jiná otázka: shoda.js
   počítá součástky a obsah pod ohybem je na telefonu jinde než na
   stole, kdežto tady se měří vzdálenost mezi bloky a ta se pod ohybem
   neztrácí, jenom se tam nedá vidět. Přes ohyb se proto dostane
   ROLOVÁNÍM, ne obcházením ořezu: plocha se projede po krocích
   o devadesáti procentech své výšky, nejvýš dvanáct kroků, a rámečky
   se z jednotlivých kroků slévají v souřadnicích obsahu plochy.
   Naměřeno: nejvíc kroků potřebuje jedna obrazovka tři.

   ČEKÁNÍ NA KLID, NE NA HODINY

   Appka má knihovnu Lenis (preview/app.js, oddíl Plynule), která na
   stole řídí kolečko a s autoRaf dorovnává scrollTop ještě několik
   snímků po přiřazení. Měřit pevnou dobu po zápisu scrollTop znamená
   měřit rozjetý dojezd. Čeká se proto na klid: čtyři snímky, ve kterých
   se nezměnil ani scrollTop, ani geometrie bloků (poloha, velikost,
   display a průhlednost), se stropem 240 snímků. Naměřeno na dnešní
   appce: nejvíc snímků, které si jedna obrazovka vyžádala na všech
   svých krocích dohromady, bylo na třech plných bězích 22, 22 a 24,
   tedy strop 240 je desetinásobná rezerva a nikdy se ho nedosáhlo.

   ŠUM MEZI BĚHY, TŘI ČÍSLA A DVĚ PŘÍČINY

   Snímek se pořizuje ze DVOU běhů a po jednotlivých číslech se bere ten
   horší: díra a přetečení horší nahoru, využití horší dolů. Totéž se
   dělá se skiny. Není to opatrnost, je to nástroj, kterým se šum najde,
   a najde: dva běhy nad TÝMŽ sestavením se v téhle bráně rozešly
   dvakrát, pokaždé z jiného důvodu, a pokaždé se ten důvod dal opravit.

     1. Klid jen na scrollTopu. Dva běhy se rozešly na 4 dvojicích z 90
        a nejhorší rozdíl byl 176,4 bodu (GitHub connection na 1440),
        dál 84,0 (První spuštění na 1440), 47,5 (GitHub connection
        na 1920) a 1,5 (Leads na 1920). Obrazovka měla vlastní dojezd,
        který USAZENI z pohyb.js (PRICHOD_HOTOV plus 60, dnes 580 ms)
        nechytilo. Se sledováním geometrie zbyla 1 dvojice z 90.

     2. Seznam bloků pořízený před klidem. První spuštění na 1440
        vracelo buď 32,0 bodu, nebo 116,0, GitHub connection na 1440
        buď 199,6, nebo 375,7. Nebyl to rozptyl, byly to dva stavy:
        blok, který se při příchodu obrazovky ještě prolínal, měl
        opacity 0, videt() ho zahodil a v hlavní dráze po něm zbyla
        díra o jeho výšku. Na Prvním spuštění to byla výstražná deska
        q-alert.varovani mezi blokem mt1 a patičkou .center; ověřeno
        aritmetikou z rámečků, mt1 končí na 742 a .center začíná na
        858, tedy přesně těch 116 bodů. Seznam bloků se proto pořizuje
        až po prvním klidu.

   Po obou opravách: dva plné běhy, 99 dvojic, ROZDÍLNÝCH NULA, největší
   šum díra 0,0 bodu, využití 0,0 procenta, přetečení 0 kusu. Ověřeno
   navíc samostatným během brány proti zapsanému snímku, který vrátil
   nulu nálezů na všech 99 dvojicích.

   Dvojí běh tedy dnes nechytá nic a stojí 165 vteřin navíc. Zůstává,
   protože obě vady výš by bez něj v bráně tiše seděly a vyskočily by
   až někomu jinému, na cizí změně, jako cizí nález.

   TOLERANCE A PROČ PRÁVĚ TAKOVÁ

     díra        3 body. Nemá krýt šum, ten je dnes nulový; má krýt
                 zaokrouhlení rozvržení, které se počítá v desetinách
                 bodu. Nejmenší mezera, kterou appka umí udělat, je s1,
                 tedy 8 bodů, takže mezi desetinou a osmičkou jsou tři
                 body bezpečná dělicí čára.
     využití     1,0 procenta. Na 1920 je obsahová šířka plochy 1588
                 bodů (stul.js, oddíl 2), takže procento je 15,9 bodu,
                 tedy méně než jeden krok stupnice mezer.
     přetečení   nula. Je to počet kusů, ne délka, a nový uříznutý
                 prvek je nález bez ohledu na to, o kolik.

   CO SE NEMĚŘÍ, ABY SE DVĚ BRÁNY NEPTALY NA TOTÉŽ

   Vodorovné přetečení dokumentu a plochy .stage. To je stul.js, laťka
   nula, změřeno na 300 měřeních. Tahle brána se dívá dovnitř, na prvky,
   které ořezává jejich vlastní předek.

   Prázdno vpravo od poslední vyplněné dráhy na 1920 (stul.js, sloupec
   prazdno1920, laťka 40 bodů). Je to rámeček dráhy, ne inkoust: dráha
   smí být plná a text v ní může končit o půl plochy dřív. Právě to
   dělá GitHub na 1920 a stul.js o tom mlčí, protože jeho číslo měří
   hranu bloku.

   Počet součástek, výška, rádius a barvy mezi telefonem a stolem. To je
   shoda.js. Elevace je projdi.js přes elevace.js, kontrast a dotyk
   check.js a projdi.js.

   SKINY

   Měří se oba a do snímku jde horší z nich, aby se rozdíl nezamlčel.
   Naměřeno: Den a Noc vracejí na všech 99 dvojicích táž tři čísla.
   Materiál mění barvu, ne geometrii, přesně jak to o svých 300 měřeních
   hlásí stul.js. Kdyby se rozešly, hlásí se to jménem obrazovky, protože
   to je nález sám o sobě.

   ČÍSLA DNEŠNÍHO STAVU, VÝCHOZÍ MÍRA

   Změřeno tímhle skriptem na sestavení mainu z 26. srpna 2026, tedy nad
   index.html, který v tu chvíli ležel v repozitáři. Třiatřicet obrazovek
   krát tři šířky krát dva skiny je 198 měření na běh, běh trvá zhruba
   166 vteřin, přeměření snímku dvěma běhy 330 vteřin. Rejstřík se
   vynechává, sám o sobě říká, že je rozcestník náhledu a ne obrazovka
   appky.

   1. NA TELEFONU ŽÁDNÁ DÍRA NENÍ. Největší svislá mezera na 402 je 48
      bodů (Detail zakázky a Nová zakázka) a všech třiatřicet obrazovek
      leží mezi 0 a 48. Stupnice mezer má s4 40 a s5 48 (docs/03-design.md),
      takže největší naměřená mezera je krok stupnice, ne díra. Sloupec
      na telefonu je jedna dráha, takže krytých děr je 0 z 33.

   2. NA STOLE JSOU DÍRY VELKÉ A VĚTŠINU Z NICH KRYJE SOUSED. Na 1440 je
      nejhorší Radar 392,1 bodu, dál Detail zakázky 302,0, Kalendář 234,6
      a Report 204,5; na 1920 Detail zakázky 302,0, Cash 296,2, Detail
      klienta 288,0 a Kalendář 275,2. Krytých sousední dráhou je 21 z 33
      na 1440 a 19 z 33 na 1920, tedy většina těch čísel je hustý tok
      mřížky, ne holá plocha. Zbytek díra je.

   3. VODOROVNÉ VYUŽITÍ, TEDY DAVIDOVA STÍŽNOST V ČÍSLE. Nejhorší místo
      appky je GITHUB NA 1920 s 58,1 procenta: hlavní číslo, kalendář
      příspěvků a tlačítko končí na 994 bodech z 1680 široké plochy
      a vpravo zůstává přes 680 bodů holého povrchu. Hned za ním stojí
      REPLIES s 67,8 procenta na 1440 i na 1920, a to je čerstvá
      obrazovka: ve chvíli měření ji psal jiný agent téhle vlny, takže
      její číslo je výchozí míra, ne odsouzení. Třetí je Deadlines na
      1440 s 81,5 procenta. Pak už je to mírné: Data a záloha na 1920
      94,2, Accounts 94,4 na 1440 i 1920, Hledání na 1920 94,8, Leads
      a Sends 95,7, Automation a Knihovna 97,1. Šestadvacet obrazovek
      z třiatřiceti drží na 1440 nad 98 procenty.

      Na telefonu je nejnižší 81,4 (Replies), pak 92,2 (Automation)
      a 94,6 (Cash, Inbox, Outreach). Na 402 je to jiná věc než na
      stole: 402 minus dvakrát 16 bodů okraje dělá obsahovou šířku 370,
      takže pět procent je 18 bodů, tedy jeden pravý okraj hodnoty
      v řádku seznamu.

   4. PŘETEČENÍ JSOU ČTYŘI A JSOU TO ČTYŘI TÉŽE KARTY. div.q-karta
      přerůstá svůj vnitřek o 24 bodů, třikrát na Clients a jednou na
      Detailu klienta, a je to stejné na 402, 1440 i 1920 a v obou
      skinech. Není to tedy vada šířky okna, je to karta, jejíž obsah
      je o 24 bodů širší než ona sama, a předek ho ořezává. Zbytek
      appky, tedy 31 obrazovek ze třiatřiceti, má nulu.

      Ořez třemi tečkami je jenom na 1920, je jich 5 a všech pět je na
      RADARU. Na 402 a 1440 nula, tedy text se ořezává právě tam, kde je
      místa nejvíc; stojí to za pohled, ale brána to nehlásí jako vadu,
      protože ellipsis je sazba, ne rozvržení.

   VÝŘEZY

   Brána, která hlásí číslo a neumí ukázat obrázek, ze kterého to číslo
   spočítala, se ověřuje strašně draho. MEZERY_VYREZY proto vysype ke
   každému nálezu dva obrázky: celou plochu s dírou v záběru a samotný
   pás díry. Plocha se k tomu doroluje tak, aby díra byla vidět, a čeká
   se na týž klid jako při měření.

   Použití:  python3 preview/build.py && node preview/mezery.js
             MEZERY_ZNOVU=1 node preview/mezery.js   (přeměří snímek)
             MEZERY_VYREZY=1 node preview/mezery.js  (obrázky k nálezům)
             MEZERY_VYREZY=vse node preview/mezery.js         (ke všemu)
             MEZERY_VYREZY=/kam/chci node preview/mezery.js
             node preview/mezery.js kasa             (jen jedna obrazovka)
             PAPAYAI_OUT=/tmp/moje node preview/mezery.js
                                    (měří appku sestavenou vedle, ne v repu) 
   DLUH PŘEMĚŘENÝ 28. SRPNA: DÍRA V ČELE ZA SROVNANOU DESKU.
   Boky nesly grid-row: span 99, aby se jejich výška rozpustila přes
   celou desku a krátká řada v ČELE se nenafoukla. Rozpětí ale vyrobí
   přes sto implicitních řad po 3,56 bodu a bok pak začíná na kterékoli
   z nich: naměřeno na Cash na 1920 čela pěti boků na 127, 151, 151,
   290 a 314 bodech a dva boky spadly do drah 1 a 2, tedy POD ČELO.
   Tak deska vypadala na Davidově monitoru a takhle ji nahlásil.

   Rozpětí je binární, ne stupnice. Změřeno span 2, 3 a 6: při každém
   se bok do drah ČELA vrací. Zůstala tedy jednička (grid-row: auto)
   a s ní se díra v ČELE vrátila: největší je Main menu na 1440,
   210,6 bodu proti 16 ve starém snímku, a Home 160,9 proti 24.
   Zkoušelo se to srazit i z druhé strany, rozpětím na kusech ČELA:
   díra na Cash tím vyrostla ze 179 na 628 bodů, takže ne.

   Směna je vědomá: díru pod krátkým blokem člověk přečte, rozsypanou
   desku ne. Směr opravy, až na ni dojde: dát ČELU vlastní tok, tedy
   udělat z desky dvě oblasti. Zkoušelo se to a v týhle podobě to
   neprošlo, protože prázdná lišta si držela dráhy a na 1920 nechávala
   969,6 bodu prázdna vpravo a na 1440 spadlo ČELO na jednu dráhu.
   Oblast musí umět zmizet, když v ní není ani jeden viditelný bok.
*/

'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const ADRESA = 'file://' + path.join(root, 'index.html');

const SIRKY = [
  { sirka: 402, vyska: 874, jmeno: 'telefon' },
  { sirka: 1440, vyska: 900, jmeno: 'notebook' },
  { sirka: 1920, vyska: 900, jmeno: 'monitor' }
];
// Měříme dodávaný vzhled se sklem v obou barevných režimech.
const SKINY = [['skin-den liquid', 'Den'], ['skin-noc liquid', 'Noc']];

const argy = process.argv.slice(2);
const jenPohled = argy.filter(a => a.slice(0, 2) !== '--')[0] || null;

const ZNOVU = !!process.env.MEZERY_ZNOVU;
/* Výřezy. MEZERY_VYREZY=1 vysype obrázky k nálezům, MEZERY_VYREZY=vse
   ke všem obrazovkám, MEZERY_VYREZY=/nejaka/cesta totéž co 1, ale jinam.
   Bez cesty se sype do ETALON_OUT, tedy tam, kam sypou check.js
   a projdi.js; do repozitáře se nesype nikdy. */
const VYREZY = process.env.MEZERY_VYREZY || '';
const VSE = VYREZY === 'vse';
const KAM = (VYREZY && !VSE && VYREZY !== '1' && VYREZY !== 'ano')
  ? path.resolve(VYREZY)
  : (process.env.ETALON_OUT || '/tmp/etalon-dev');

const KLID_SNIMKU = 4;
const STROP_SNIMKU = 240;
const MAX_KROKU = 12;

const TOL_DIRA = 3;
const TOL_VYUZITI = 1.0;

/* ==== SNÍMEK, ZAČÁTEK. Píše ho MEZERY_ZNOVU=1, ručně se do něj nesahá. ====
   Klíč je obrazovka, hodnota tři trojice v pořadí šířek 402, 1440, 1920.
   Trojice je [svislá díra v bodech, vodorovné využití v procentech,
   přetečení v kusech]. Bere se horší ze dvou běhů a horší ze dvou
   skinů: díra a přetečení horší nahoru, využití horší dolů. */
const SNIMEK = {
  "uvod": [[24.0, 97.8, 0], [24.0, 95.5, 0], [24.0, 96.8, 0]],
  "prehled": [[24.0, 98.4, 0], [24.0, 98.5, 0], [24.0, 98.9, 0]],
  "nabidka": [[16.0, 96.2, 0], [24.0, 97.7, 0], [24.0, 98.2, 0]],
  "zakazky": [[24.0, 99.8, 0], [24.0, 97.1, 0], [24.0, 97.7, 0]],
  "zakazka": [[24.0, 93.2, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "nova": [[24.0, 93.2, 0], [24.0, 97.0, 0], [24.0, 97.6, 0]],
  "vyhled": [[24.0, 91.7, 0], [24.0, 97.5, 0], [24.0, 100.0, 0]],
  "kasa": [[24.0, 88.6, 0], [24.0, 99.1, 0], [24.0, 99.3, 0]],
  "zapis": [[24.0, 91.2, 0], [24.0, 98.5, 0], [24.0, 98.9, 0]],
  "hromadka": [[24.0, 95.6, 0], [24.0, 98.5, 0], [24.0, 98.9, 0]],
  "hledani": [[24.0, 94.7, 0], [24.0, 98.5, 0], [24.0, 98.9, 0]],
  "knihovna": [[24.0, 96.3, 0], [24.0, 98.5, 0], [24.0, 98.9, 0]],
  "klienti": [[24.0, 96.4, 0], [24.0, 98.6, 0], [24.0, 98.9, 0]],
  "klient": [[24.0, 96.4, 0], [24.0, 98.6, 0], [24.0, 98.9, 0]],
  "nabidky": [[24.0, 97.6, 0], [40.0, 99.2, 0], [40.0, 99.4, 0]],
  "sliby": [[24.0, 87.4, 0], [40.0, 97.8, 0], [40.0, 98.3, 0]],
  "terminy": [[16.0, 100.0, 0], [24.0, 95.6, 0], [24.0, 96.6, 0]],
  "kalendar": [[24.0, 96.9, 0], [24.0, 98.6, 0], [24.0, 98.9, 0]],
  "seo": [[24.0, 91.8, 0], [24.0, 62.5, 0], [24.0, 59.7, 0]],
  "radar": [[24.0, 93.3, 0], [24.0, 97.1, 0], [24.0, 97.7, 0]],
  "outreach": [[24.0, 94.6, 0], [24.0, 63.5, 0], [24.0, 60.5, 0]],
  "automation-leads": [[24.0, 98.9, 0], [24.0, 64.5, 0], [24.0, 61.3, 0]],
  "automation-sends": [[24.0, 97.9, 0], [24.0, 54.0, 0], [24.0, 53.1, 0]],
  "automation-accounts": [[24.0, 93.2, 0], [24.0, 58.1, 0], [24.0, 56.3, 0]],
  "automation-replies": [[24.0, 95.3, 0], [24.0, 54.1, 0], [24.0, 53.2, 0]],
  "automation": [[24.0, 96.0, 0], [24.0, 46.5, 0], [24.0, 35.8, 0]],
  "board": [[24.0, 96.1, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "report": [[24.0, 98.4, 0], [24.0, 97.0, 0], [24.0, 97.7, 0]],
  "ukony": [[24.0, 86.9, 0], [24.0, 95.0, 0], [24.0, 96.1, 0]],
  "github": [[24.0, 93.5, 0], [24.0, 62.0, 0], [24.0, 48.2, 0]],
  "pripojeni": [[24.0, 95.4, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "prihlaseni": [[24.0, 95.4, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "data": [[24.0, 95.4, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "nastaveni": [[24.0, 95.4, 0], [24.0, 98.3, 0], [24.0, 98.7, 0]],
  "soukromi": [[24.0, 93.6, 0], [24.0, 97.4, 0], [24.0, 87.6, 0]],
  "cashflow": [[24.0, 97.9, 0], [24.0, 100.0, 0], [24.0, 100.0, 0]],
  "pipeline": [[8.0, 99.7, 0], [24.0, 98.5, 0], [24.0, 98.8, 0]],
  "klient-plus": [[24.0, 96.4, 0], [24.0, 98.6, 0], [24.0, 98.9, 0]],
  "provoz": [[280.0, 99.6, 0], [280.0, 60.7, 0], [280.0, 58.3, 0]],
  "dokumenty": [[24.0, 93.2, 0], [24.0, 97.8, 0], [24.0, 98.3, 0]],
  "ridic": [[0.0, 92.0, 0], [0.0, 88.1, 0], [0.0, 84.0, 0]],
};
/* ==== SNÍMEK, KONEC ==== */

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

const ZDROJ_DAT = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const KLIC = (ZDROJ_DAT.match(/var KLIC = '([^']+)'/) || [])[1] || null;
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;

const ZDROJ_POHYBU = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((ZDROJ_POHYBU.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;

/** Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout na
    nic z Node a všechno si nese ve vstupu. Je asynchronní schválně:
    rolování a čekání na klid musí proběhnout uvnitř stránky, jinak by
    každý krok stál jeden kolotoč přes protokol Playwrightu. */
const ZMER = async (vstup) => {
  /* RETARGET D73. Legacy .view.on je pod Reactem skrytá a její .stage měla
     na sestaveném artefaktu build-react-apple 0,0 využití na všech 41
     obrazovkách, zatímco snímek čeká 69 až 100 procent. Živý pracovní
     prostor je [data-ui="vision-app-shell"][data-route] [data-ui="app-content"]
     [data-view]; ten je sám měřenou plochou a vnitřní .stage už nemá. */
  const view = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
  if (!view) return null;
  const stage = view.querySelector('.screen > .stage') || view.querySelector('.stage') || view;
  if (!stage) return null;

  const raf = () => new Promise(r => requestAnimationFrame(r));

  /* Klid, tedy okamžik, kdy se pod rukou přestalo hýbat všechno.
     Nečeká se pevná doba, čeká se na čtyři snímky beze změny se stropem
     240 snímků (asi 4 vteřiny při 60 Hz).

     Dvě věci se musí uklidnit, ne jedna:

     1. scrollTop. Appka má knihovnu Lenis (preview/app.js, Plynule,
        autoRaf), která scrollTop dorovnává ještě několik snímků po
        přiřazení. Naměřeno na 90 dvojicích: klid přijde nejpozději po
        23 snímcích, takže pevných 100 ms by na 60 Hz stačilo těsně
        a na pomalejším stroji vůbec ne.

     2. Geometrie přímých dětí obalu, tedy poloha, velikost, display
        a průhlednost. Bez ní se dva běhy nad týmž sestavením rozešly
        na 4 dvojicích z 90 a nejhorší rozdíl byl 176,4 bodu (GitHub
        connection na 1440): obrazovka měla vlastní dojezd, který
        USAZENI z pohyb.js (580 ms) nechytilo, a bloky se během měření
        ještě stěhovaly. Průhlednost je v podpisu proto, že příchod
        obrazovky jede přes ni, viz seznam bloků níž. */
  const podpisGeometrie = () => {
    const d = [...obal.children, ...stage.querySelectorAll(':scope > .console-layout > .console-main > *, :scope > .console-layout > .console-aside > *')];
    return d.length + '|' + d.map(e => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return Math.round(r.left) + ',' + Math.round(r.top) + ',' +
        Math.round(r.width) + ',' + Math.round(r.height) + ',' +
        (s.display === 'none' ? 0 : 1) + ',' + Math.round(parseFloat(s.opacity) * 100);
    }).join(';');
  };

  async function klid() {
    let minule = stage.scrollTop;
    let tvar = podpisGeometrie();
    let stejnych = 0, snimku = 0;
    while (snimku < vstup.strop) {
      await raf();
      snimku++;
      const ted = stage.scrollTop;
      const tedTvar = podpisGeometrie();
      if (Math.abs(ted - minule) < 0.5 && tedTvar === tvar) {
        stejnych++;
        if (stejnych >= vstup.klid) break;
      } else stejnych = 0;
      minule = ted;
      tvar = tedTvar;
    }
    return snimku;
  }

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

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

  /* Ořez předky, vzor preview/check.js. Prvek se ořezává KAŽDÝM předkem
     s overflow jiným než visible, tedy i rolovací plochou: co je pod
     ohybem, se v téhle chvíli nevidí a měřit se nesmí. Přes ohyb se
     dostane rolování, ne obcházení ořezu. */
  const orezRetez = (el, odSebe) => {
    const box = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
    let n = odSebe ? el : el.parentElement;
    while (n && n.nodeType === 1) {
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
  const orezni = (r, c) => ({
    l: Math.max(r.left, c.l), t: Math.max(r.top, c.t),
    r: Math.min(r.right, c.r), b: Math.min(r.bottom, c.b)
  });
  const zivy = q => (q.r - q.l) > 0.5 && (q.b - q.t) > 0.5;

  /* ZEM NENÍ KRESBA, JE TO PODLAHA (tentýž zápis jako preview
     /kompozice.js, funkce zem). canvas.q-zem-paprsky (vlna 15, Kokonut
     UI beams-background.tsx 1.0.0) sází build.py jako první dítě
     .screen, na z-index -1 pod vším a přes celou obrazovku. Smyčka
     kreseb níž z něj počítá levý a pravý kraj inkoustu, takže by plátno
     1440 na 900 samo přiskříplo inkL a inkR na okraje plochy a vzduch
     od kraje by vyšel 0 na každé obrazovce, ať na ní obsah stojí
     kdekoli. Dnes je plátno hidden (změřeno na sestavené appce: 38
     pláten, viditelné jedno, a to je ukázka ve vzorníku Knihovny, která
     přímým dítětem .screen není), takže je to stráž pro den, kdy je
     kokonut.js rozsvítí. */
  const zem = el => el.classList.contains('q-zem-paprsky') &&
    !!el.parentElement && el.parentElement.classList.contains('screen');

  /* Bloky hlavní dráhy jsou přímé děti plochy. Když je vidět jediná,
     sestoupí se o patro níž: obal, který drží všechno, není blok
     a mezera uvnitř něj by se propásla. Nejvýš tři patra, aby se
     sestup nezvrhl v hledání listů.

     SEZNAM BLOKŮ SE POŘIZUJE AŽ PO PRVNÍM KLIDU, a je to naměřené
     rozhodnutí. Příchod obrazovky jede přes průhlednost (pohyb.css),
     takže blok, který se zrovna prolíná, má opacity 0 a videt() ho
     zahodí. Takový blok se pak nezměří ani později, protože seznam už
     stojí, a v hlavní dráze po něm zbude díra o jeho výšku. Přesně to
     dělalo GitHub connection na 1440: se seznamem pořízeným před klidem
     vracelo běh od běhu 199,6 nebo 375,7 bodu, tedy rozdíl 176,1.

     VLASOVÁ LINKA NENÍ BLOK, a je to oprava naměřená na Settings.
     Doktrína dělí oddělovače na mezeru, linku a plochu (docs/03-design.md,
     oddíl Pořadí oddělování) a blok je plocha. Rytá čára .rule.bleed je
     přímé dítě plochy jako každý blok, ale sahá přes celou desku, tedy
     začíná na x = 0, kdežto obsah stojí za odsazením na x = 48. Dokud
     se linka počítala jako blok, byla HLAVNÍ DRÁHOU dvojice těch čar
     a měřila se vzdálenost mezi nimi, ne prázdno: Settings na 1440
     hlásil díru 569,1 bodu mezi dvěma vlasy, a v tom pásu přitom stálo
     sedm zásuvek. Po vyřazení linek je hlavní dráhou osm skutečných
     bloků na x = 48 a díra vyjde 124 bodů mezi zásuvkami Ceník a Lidé,
     což je přesně ten prázdný pás, který je vidět ve výřezu. */
  const linka = el => el.getBoundingClientRect().height <= 2;
  let obal = stage;
  let sestupu = 0;
  stage.scrollTop = 0;
  const snimkuUvod = await klid();
  let deti = [...obal.children].filter(el => videt(el) && !linka(el));
  while (deti.length === 1 && sestupu < 3) {
    obal = deti[0];
    deti = [...obal.children].filter(el => videt(el) && !linka(el));
    sestupu++;
  }
  // Console columns have independent vertical flows. Keep their outer pair
  // too: when stacked on a phone, the gap between the columns still matters.
  const konzole = stage.querySelector(':scope > .console-layout');
  const skupiny = konzole
    ? [[...konzole.children].filter(el => videt(el) && !linka(el)), ...[...konzole.children].map(el => [...el.children].filter(x => videt(x) && !linka(x)))]
    : [deti];
  const sber = skupiny.flatMap((skupina, draha) => skupina.map(el => ({
    el, draha, znacka: znacka(el), viden: false,
    l: 1e9, t: 1e9, r: -1e9, b: -1e9
  })));

  let inkL = 1e9, inkR = -1e9;
  const pretekle = new Map();
  const elipsy = new Map();

  const styl = getComputedStyle(stage);
  const padL = parseFloat(styl.paddingLeft) || 0;
  const padR = parseFloat(styl.paddingRight) || 0;
  const obsahW = Math.max(1, stage.clientWidth - padL - padR);

  function krokMereni() {
    const sr = stage.getBoundingClientRect();
    // Posun do souřadnic obsahu plochy: rámeček z prohlížeče je proti
    // oknu, a ten se s rolováním hýbe. Bez posunu by týž blok vyšel
    // v každém kroku jinde a slévat se nedal.
    const dx = -sr.left + stage.scrollLeft;
    const dy = -sr.top + stage.scrollTop;

    sber.forEach(z => {
      const q = orezni(z.el.getBoundingClientRect(), orezRetez(z.el, false));
      if (!zivy(q)) return;
      z.viden = true;
      z.l = Math.min(z.l, q.l + dx); z.t = Math.min(z.t, q.t + dy);
      z.r = Math.max(z.r, q.r + dx); z.b = Math.max(z.b, q.b + dy);
    });

    /* Vodorovné využití se počítá z INKOUSTU, ne z rámečků: rámeček
       plochy přes celou dráhu vyplní šířku vždycky a odpověď na
       "vsechno nahrnute doleva" by pak byla vždycky sto procent.
       Inkoust je řádkový box textu (přes Range, jako v check.js),
       obrázek, kresba a vstupní pole. */
    const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.nodeValue && n.nodeValue.trim())
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    let uzel;
    while ((uzel = tw.nextNode())) {
      const rodic = uzel.parentElement;
      if (!rodic || !videt(rodic)) continue;
      const c = orezRetez(rodic, true);
      const rg = document.createRange();
      rg.selectNodeContents(uzel);
      const rs = rg.getClientRects();
      for (let i = 0; i < rs.length; i++) {
        const q = orezni(rs[i], c);
        if (!zivy(q)) continue;
        inkL = Math.min(inkL, q.l + dx);
        inkR = Math.max(inkR, q.r + dx);
      }
    }
    stage.querySelectorAll('img, svg, canvas, video, input, textarea, select')
      .forEach(el => {
        if (!videt(el)) return;
        if (zem(el)) return;
        const q = orezni(el.getBoundingClientRect(), orezRetez(el, false));
        if (!zivy(q)) return;
        inkL = Math.min(inkL, q.l + dx);
        inkR = Math.max(inkR, q.r + dx);
      });

    /* Přetečení. Prvek, jehož obsah je širší než jeho vnitřek, a který
       má overflow hidden nebo clip, tedy ten zbytek doopravdy uřízne.
       Úmyslný ořez třemi tečkami se počítá zvlášť: je to sazba, ne
       vada rozvržení. */
    stage.querySelectorAll('*').forEach(el => {
      if (pretekle.has(el) || elipsy.has(el)) return;
      const s = getComputedStyle(el);
      // A zero-area legacy clip is genuinely invisible, not truncated UI.
      // Do not exempt arbitrary sr-only labels or ordinary overflow:hidden.
      if (s.position === 'absolute' && /^rect\(0px,? 0px,? 0px,? 0px\)$/.test(s.clip)) return;
      const skryty = x => x === 'hidden' || x === 'clip';
      if (!skryty(s.overflowX)) return;
      const pres = el.scrollWidth - el.clientWidth;
      if (pres <= 1) return;
      if (!videt(el)) return;
      const q = orezni(el.getBoundingClientRect(), orezRetez(el, false));
      if (!zivy(q)) return;
      const zaznam = { znacka: znacka(el), pres: Math.round(pres) };
      if (s.textOverflow === 'ellipsis') elipsy.set(el, zaznam);
      else pretekle.set(el, zaznam);
    });
  }

  // Plocha už na nule je a usazená taky, viz klid výš u seznamu bloků.
  let snimku = snimkuUvod;
  let kroku = 0, konec = 'strop';
  const krok = Math.max(40, stage.clientHeight * 0.9);
  while (kroku < vstup.maxKroku) {
    krokMereni();
    kroku++;
    const kde = stage.scrollTop;
    if (kde >= stage.scrollHeight - stage.clientHeight - 1) { konec = 'dno'; break; }
    stage.scrollTop = kde + krok;
    snimku += await klid();
    /* JMÉNO KONCE, NE JINÝ KONEC. Krok je devadesát procent výšky plochy,
       takže poslední hop je skoro vždycky kratší a někdy kratší než osm
       bodů: Settings na 402 měří 1423 bodů proti oknu 747, dojede na 672
       a pak mu do dna (nejvyšší scrollTop 676) zbývají 4 body. Dokud se
       tenhle stav jmenoval "nehnulo", hlásila brána "plocha se pod rukou
       nehnula a obsah pod ohybem se proto nezměřil", a to byla nepravda:
       obsah se změřil ve dvou krocích a mimo ně zůstaly ty 4 body.

       PODMÍNKA SE PROTO JEN PŘEJMENOVÁVÁ, NEPŘEDBÍHÁ SE. Zkusmo se sem
       dala zarážka na dno PŘED ten test a bylo to zhoršení, ne oprava:
       krokMereni() běží až na začátku dalšího kola, takže zarážka navíc
       sebrala poslednímu oknu měření a Deadlines na 1440 spadlo v mezery.js
       z využití 98,6 na 81,3 procenta a v kompozice.js vyskočilo okraji
       z 24,0 na 215,7 bodu. Řízení běhu tedy zůstává na bod stejné. */
    if (stage.scrollTop - kde < 8) {
      konec = stage.scrollTop >= stage.scrollHeight - stage.clientHeight - 1
        ? 'dno' : 'nehnulo';
      break;
    }
  }

  // Svislá díra v hlavní dráze. Dráha je ta, kde bloky začínají na
  // nejmenším x; dno se vede jako běh, aby překrytý blok nevyrobil
  // díru, která tam není.
  // Podruhé se linky vyřazují tady, protože rámeček slitý přes kroky
  // rolování může být tenký i u prvku, který byl při pořízení seznamu
  // vyšší: ořez předkem nechá z bloku na okraji ohybu proužek.
  const vidne = sber.filter(z => z.viden && (z.b - z.t) > 2);
  let dira = 0, kde = null, kryto = false;
  for (let skupina = 0; skupina < skupiny.length; skupina++) {
    const kusy = vidne.filter(z => z.draha === skupina);
    if (kusy.length < 2) continue;
    const minL = Math.min(...kusy.map(z => z.l));
    const draha = kusy.filter(z => z.l - minL <= 2).sort((a, b) => a.t - b.t);
    const vedle = kusy.filter(z => z.l - minL > 2);
    let dno = draha[0].b;
    for (let i = 1; i < draha.length; i++) {
      const m = draha[i].t - dno;
      if (m > dira) {
        dira = m;
        kde = { nad: draha[i - 1].znacka, pod: draha[i].znacka, od: dno, do: draha[i].t };
        /* Kryje tu díru soused z vedlejší dráhy? Na stole se dráhy
           skládají hustým tokem (app.css, grid-auto-flow row dense),
           takže hlavní dráha smí přeskočit kus, který vedle ní vyplnil
           bok. Do brány to nejde, měří se dráha, ale zamlčet se to
           nesmí: díra krytá sousedem není holá plocha. */
        kryto = vedle.some(z => Math.min(z.b, draha[i].t) - Math.max(z.t, dno) > m * 0.5);
      }
      dno = Math.max(dno, draha[i].b);
    }
  }

  const zaokr = x => Math.round(x * 10) / 10;
  const vyuziti = inkR > -1e8 ? ((inkR - padL) / obsahW) * 100 : 0;

  return {
    dira: zaokr(Math.max(0, dira)),
    kde, kryto,
    vyuziti: zaokr(vyuziti),
    inkL: inkL < 1e8 ? zaokr(inkL - padL) : null,
    pretec: pretekle.size,
    pretecKde: [...pretekle.values()].sort((a, b) => b.pres - a.pres).slice(0, 3),
    elipsy: elipsy.size,
    bloku: vidne.length,
    bloku_vsech: sber.length,
    sestupu,
    stage: Math.round(stage.clientWidth),
    obsah: Math.round(obsahW),
    vyskaObsahu: Math.round(stage.scrollHeight),
    kroku, konec, snimku
  };
};

/** Nastaví plochu tak, aby v ní byla vidět daná souřadnice obsahu,
    počká na klid a vrátí rámeček plochy v okně. Slouží jen výřezům. */
const NAMIR = async (vstup) => {
  /* RETARGET D73. Výřez se počítá ze živého React obsahu, ne ze skryté
     legacy .view.on, která měla 0,0 využití na všech 41 obrazovkách. */
  const view = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
  const stage = view && (view.querySelector('.screen > .stage') || view.querySelector('.stage') || view);
  if (!stage) return null;
  const raf = () => new Promise(r => requestAnimationFrame(r));
  stage.scrollTop = vstup.y;
  let minule = stage.scrollTop, stejnych = 0, snimku = 0;
  while (snimku < vstup.strop) {
    await raf();
    snimku++;
    const ted = stage.scrollTop;
    if (Math.abs(ted - minule) < 0.5) {
      stejnych++;
      if (stejnych >= vstup.klid) break;
    } else stejnych = 0;
    minule = ted;
  }
  const r = stage.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, scrollTop: stage.scrollTop };
};

const c1 = x => (Math.round(x * 10) / 10).toFixed(1);

/** Horší ze dvou měření, po jednotlivých číslech. Díra a přetečení jsou
    horší, když rostou, využití, když klesá. */
function horsi(a, b) {
  if (!a) return b;
  if (!b) return a;
  // Nebere se horší číslo do prázdna: bere se celý ten horší záznam,
  // aby k číslu zůstalo, KDE se naměřilo. Výřez bez souřadnic je
  // k ničemu a číslo bez výřezu se ověřuje draho.
  const d = a.dira >= b.dira ? a : b;
  const v = a.vyuziti <= b.vyuziti ? a : b;
  const pr = a.pretec >= b.pretec ? a : b;
  return {
    dira: d.dira, kde: d.kde, kryto: d.kryto,
    vyuziti: v.vyuziti, inkL: v.inkL,
    pretec: pr.pretec, pretecKde: pr.pretecKde,
    elipsy: Math.max(a.elipsy || 0, b.elipsy || 0),
    bloku: a.bloku, sestupu: a.sestupu, stage: a.stage, obsah: a.obsah,
    kroku: Math.max(a.kroku || 0, b.kroku || 0),
    snimku: Math.max(a.snimku || 0, b.snimku || 0),
    konec: a.konec
  };
}

async function pruchod(p, cile, ARG, chyby) {
  const mereni = {};
  for (const zar of SIRKY) {
    await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
    await p.waitForTimeout(350);
    for (const [trida, jmenoSkinu] of SKINY) {
      await p.evaluate(s => { document.body.className = 'app ' + s; }, trida);
      await p.waitForTimeout(250);
      for (const { v } of cile) {
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        await p.waitForTimeout(USAZENI);
        const m = await p.evaluate(ZMER, {
          klid: KLID_SNIMKU, strop: STROP_SNIMKU, maxKroku: MAX_KROKU
        });
        if (!m) {
          chyby.push('CHYBA: obrazovka ' + v + ' se na ' + zar.sirka + ' nevykreslila');
          continue;
        }
        mereni[zar.sirka + '|' + jmenoSkinu + '|' + v] = m;
      }
    }
  }
  return mereni;
}

/** Nejhorší ze skinů pro každou dvojici obrazovka a šířka. Skin mění
    materiál, ne geometrii; když se přesto rozejde, je to nález a hlásí
    se zvlášť. */
function poSkinech(mereni, cile) {
  const out = {};
  const rozesle = [];
  for (const zar of SIRKY) {
    for (const { v } of cile) {
      let sloucene = null;
      const kusy = [];
      for (const [, jm] of SKINY) {
        const m = mereni[zar.sirka + '|' + jm + '|' + v];
        if (!m) continue;
        kusy.push([jm, m]);
        sloucene = horsi(sloucene, m);
      }
      if (!sloucene) continue;
      if (kusy.length === 2) {
        const [[jmA, a], [jmB, b]] = kusy;
        if (Math.abs(a.dira - b.dira) > 0.5 || Math.abs(a.vyuziti - b.vyuziti) > 0.5 ||
            a.pretec !== b.pretec) {
          rozesle.push({ v, sirka: zar.sirka, jmA, a, jmB, b });
        }
      }
      out[zar.sirka + '|' + v] = sloucene;
    }
  }
  return { out, rozesle };
}

function zapisSnimek(data, cile) {
  const radky = [];
  cile.forEach(({ v }) => {
    const kusy = SIRKY.map(zar => {
      const m = data[zar.sirka + '|' + v];
      return m ? '[' + c1(m.dira) + ', ' + c1(m.vyuziti) + ', ' + m.pretec + ']' : null;
    });
    if (kusy.some(x => !x)) return;
    radky.push('  ' + JSON.stringify(v) + ': [' + kusy.join(', ') + '],');
  });
  const blok = [
    '/* ==== SNÍMEK, ZAČÁTEK. Píše ho MEZERY_ZNOVU=1, ručně se do něj nesahá. ====',
    '   Klíč je obrazovka, hodnota tři trojice v pořadí šířek ' +
      SIRKY.map(s => s.sirka).join(', ') + '.',
    '   Trojice je [svislá díra v bodech, vodorovné využití v procentech,',
    '   přetečení v kusech]. Bere se horší ze dvou běhů a horší ze dvou',
    '   skinů: díra a přetečení horší nahoru, využití horší dolů. */',
    'const SNIMEK = {',
    ...radky,
    '};',
    '/* ==== SNÍMEK, KONEC ==== */'
  ].join('\n');

  const zdroj = fs.readFileSync(__filename, 'utf8');
  const a = zdroj.indexOf('/* ==== SNÍMEK, ZAČÁTEK');
  const znak = '/* ==== SNÍMEK, KONEC ==== */';
  const b = zdroj.indexOf(znak);
  if (a < 0 || b < 0) return false;
  fs.writeFileSync(__filename, zdroj.slice(0, a) + blok + zdroj.slice(b + znak.length), 'utf8');
  return true;
}

(async () => {
  const zacatek = Date.now();
  const chyby = [];
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: SIRKY[0].sirka, height: SIRKY[0].vyska },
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
    chyba: window.__osivo || null
  }));
  if (nasazeno.chyba) chyby.push('CHYBA: ' + nasazeno.chyba);
  if (!nasazeno.zakazky) {
    chyby.push('CHYBA: zkušební data se nenasadila, měřilo by se prázdno');
  }

  await p.evaluate(() => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
  });

  /* RETARGET D73. Měří se pod React kořenem, ale React drží v app-content
     jen aktivní trasu, takže z něj nelze vyčíst všech 41 obrazovek. Úplný
     seznam včetně vstupních bodů First run a Main menu a jejich data-nazev
     dává registr .view[data-view]; doplníme ho o Reactové [data-view], aby
     žádný vstupní bod nezmizel a výstup zůstal se snímkem porovnatelný. */
  const pohledy = await p.evaluate(() => {
    const react = [...document.querySelectorAll('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]')]
      .map(v => ({ v: v.getAttribute('data-view'), nazev: v.getAttribute('data-view') }));
    const legacy = [...document.querySelectorAll('.view[data-view]')]
      .filter(v => v.dataset.view !== 'rejstrik')
      .map(v => ({ v: v.dataset.view, nazev: v.dataset.nazev || v.dataset.view }));
    const mapa = new Map();
    legacy.forEach(x => mapa.set(x.v, x));
    react.forEach(x => { if (x.v && !mapa.has(x.v)) mapa.set(x.v, x); });
    return [...mapa.values()];
  });

  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null,
      'klient-plus': (D.db.klienti[0] || {}).id || null
    };
  });

  const cile = jenPohled ? pohledy.filter(x => x.v === jenPohled) : pohledy;
  if (!cile.length) {
    console.log('obrazovka ' + jenPohled + ' v appce není. Je jich ' + pohledy.length);
    await b.close();
    process.exit(1);
  }

  const bezi = ZNOVU ? 2 : 1;
  const behy = [];
  for (let i = 0; i < bezi; i++) {
    const m = await pruchod(p, cile, ARG, chyby);
    behy.push(poSkinech(m, cile));
  }

  // Výřezy. Sype se jen tam, kde je nález, nebo všechno při MEZERY_VYREZY=vse.
  const vyrezu = [];
  if (VYREZY) {
    fs.mkdirSync(KAM, { recursive: true });
    const posledni = behy[behy.length - 1].out;
    for (const zar of SIRKY) {
      let nastaveno = false;
      for (const { v } of cile) {
        const m = posledni[zar.sirka + '|' + v];
        if (!m) continue;
        const s = SNIMEK[v] && SNIMEK[v][SIRKY.indexOf(zar)];
        const nalez = !s || m.dira > s[0] + TOL_DIRA || m.vyuziti < s[1] - TOL_VYUZITI ||
          m.pretec > s[2];
        if (!nalez && !VSE) continue;
        if (!nastaveno) {
          await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
          await p.waitForTimeout(300);
          await p.evaluate(() => { document.body.className = 'app skin-den liquid'; });
          nastaveno = true;
        }
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        await p.waitForTimeout(USAZENI);
        const cil = m.kde ? Math.max(0, m.kde.od - 24) : 0;
        const r = await p.evaluate(NAMIR, { y: cil, klid: KLID_SNIMKU, strop: STROP_SNIMKU });
        if (!r) continue;
        const zaklad = 'mezery-' + v + '-' + zar.sirka;
        const orez = (x, y, w, h) => ({
          x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)),
          width: Math.max(1, Math.min(Math.round(w), zar.sirka - Math.max(0, Math.round(x)))),
          height: Math.max(1, Math.min(Math.round(h), zar.vyska - Math.max(0, Math.round(y))))
        });
        const f1 = path.join(KAM, zaklad + '-plocha.png');
        await p.screenshot({ path: f1, clip: orez(r.left, r.top, r.width, r.height) });
        vyrezu.push(f1);
        if (m.kde && m.dira > 1) {
          const y = r.top + (m.kde.od - r.scrollTop);
          const f2 = path.join(KAM, zaklad + '-dira.png');
          await p.screenshot({ path: f2, clip: orez(r.left, y, r.width, m.kde.do - m.kde.od) });
          vyrezu.push(f2);
        }
      }
    }
  }
  await b.close();

  const posl = behy[behy.length - 1];
  const data = posl.out;
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);

  console.log('BRÁNA MEZER A PŘETEČENÍ: ' + SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ') +
    ', skiny ' + SKINY.map(s => s[1]).join(' a ') + ', obrazovek ' + cile.length);
  console.log('režim: ' + (ZNOVU ? 'PŘEMĚŘENÍ SNÍMKU, dva běhy' : 'brána, jeden běh proti snímku'));

  console.log('\n===== ČÍSLA DNEŠNÍHO STAVU =====');
  console.log('dira    největší souvislé prázdno mezi bloky hlavní dráhy, v bodech');
  console.log('vyuz    kde končí inkoust proti obsahové šířce plochy, v procentech');
  console.log('pret    prvků, kterým obsah přerůstá vnitřek a předek ho ořezává');
  let hlava = 'obrazovka'.padEnd(sloupec);
  SIRKY.forEach(z => { hlava += String(z.sirka).padStart(8) + '       ' + ' '.repeat(6); });
  console.log(hlava);
  console.log(' '.repeat(sloupec) + SIRKY.map(() =>
    'dira'.padStart(7) + 'vyuz'.padStart(7) + 'pret'.padStart(7)).join(''));
  cile.forEach(({ v, nazev }) => {
    let r = nazev.padEnd(sloupec);
    SIRKY.forEach(zar => {
      const m = data[zar.sirka + '|' + v];
      r += m ? c1(m.dira).padStart(7) + c1(m.vyuziti).padStart(7) + String(m.pretec).padStart(7)
        : '      .' + '      .' + '      .';
    });
    console.log(r);
  });

  // Rozdíl mezi běhy, tedy šum. Kvůli němu se snímek bere z dvou běhů.
  if (behy.length === 2) {
    console.log('\n===== ŠUM MEZI DVĚMA BĚHY NAD TÝMŽ SESTAVENÍM =====');
    let nej = { dira: 0, vyuziti: 0, pretec: 0 };
    const rozdilne = [];
    for (const zar of SIRKY) {
      for (const { v, nazev } of cile) {
        const a = behy[0].out[zar.sirka + '|' + v], c = behy[1].out[zar.sirka + '|' + v];
        if (!a || !c) continue;
        const d = {
          dira: Math.abs(a.dira - c.dira),
          vyuziti: Math.abs(a.vyuziti - c.vyuziti),
          pretec: Math.abs(a.pretec - c.pretec)
        };
        nej.dira = Math.max(nej.dira, d.dira);
        nej.vyuziti = Math.max(nej.vyuziti, d.vyuziti);
        nej.pretec = Math.max(nej.pretec, d.pretec);
        if (d.dira > 0.05 || d.vyuziti > 0.05 || d.pretec) {
          rozdilne.push({ nazev, sirka: zar.sirka, a, c, d });
        }
      }
    }
    if (!rozdilne.length) {
      console.log('Žádný rozdíl. Oba běhy vrátily na všech ' +
        (cile.length * SIRKY.length) + ' dvojicích táž čísla.');
    } else {
      console.log('obrazovka'.padEnd(sloupec) + 'šířka'.padStart(6) +
        '   běh 1 dira/vyuz/pret     běh 2 dira/vyuz/pret     rozdíl');
      rozdilne.slice(0, 40).forEach(r => console.log(
        r.nazev.padEnd(sloupec) + String(r.sirka).padStart(6) + '   ' +
        (c1(r.a.dira) + '/' + c1(r.a.vyuziti) + '/' + r.a.pretec).padEnd(22) +
        (c1(r.c.dira) + '/' + c1(r.c.vyuziti) + '/' + r.c.pretec).padEnd(22) +
        c1(r.d.dira) + '/' + c1(r.d.vyuziti) + '/' + r.d.pretec));
      if (rozdilne.length > 40) console.log('  a dalších ' + (rozdilne.length - 40) + '.');
    }
    console.log('rozdílných dvojic: ' + rozdilne.length + ' z ' + (cile.length * SIRKY.length) +
      ', největší šum: díra ' + c1(nej.dira) + ' bodu, využití ' + c1(nej.vyuziti) +
      ' procenta, přetečení ' + nej.pretec + ' kusu');
  }

  // Rozešly se skiny?
  if (posl.rozesle.length) {
    console.log('\nPOZOR: skiny se rozešly v geometrii na ' + posl.rozesle.length + ' místech:');
    posl.rozesle.slice(0, 10).forEach(r => console.log('  ' + r.v + ' na ' + r.sirka + ': ' +
      r.jmA + ' ' + c1(r.a.dira) + '/' + c1(r.a.vyuziti) + '/' + r.a.pretec + ', ' +
      r.jmB + ' ' + c1(r.b.dira) + '/' + c1(r.b.vyuziti) + '/' + r.b.pretec));
  } else {
    console.log('\nskiny: Den a Noc vrátily táž čísla všude. Materiál mění barvu, ne geometrii.');
  }

  // Přehled po šířkách a nejhorší nálezy.
  console.log('\n===== NEJHORŠÍ ČÍSLA PO ŠÍŘKÁCH =====');
  SIRKY.forEach(zar => {
    const m = cile.map(x => data[zar.sirka + '|' + x.v]).filter(Boolean);
    if (!m.length) return;
    const nejD = m.reduce((a, x) => x.dira > a.dira ? x : a);
    const nejV = m.reduce((a, x) => x.vyuziti < a.vyuziti ? x : a);
    const kdo = (pole, cil) => (cile[pole.indexOf(cil)] || {}).nazev || '?';
    const poleM = cile.map(x => data[zar.sirka + '|' + x.v]);
    console.log(String(zar.sirka).padStart(5) + ' (' + zar.jmeno + '): největší díra ' +
      c1(nejD.dira) + ' bodu (' + kdo(poleM, nejD) + '), nejmenší využití ' +
      c1(nejV.vyuziti) + ' procenta (' + kdo(poleM, nejV) + '), přetečení celkem ' +
      m.reduce((a, x) => a + x.pretec, 0) + ', ořezů elipsou ' +
      m.reduce((a, x) => a + x.elipsy, 0) + ', děr krytých sousední dráhou ' +
      m.filter(x => x.kryto).length + ' z ' + m.length);
  });

  /* Přetečení jmenovitě. Číslo ve sloupci pret říká, kolik jich je,
     tenhle oddíl říká který prvek a o kolik bodů, protože bez toho se
     nález nedá jít opravit. */
  const pretek = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.pretec) pretek.push({ nazev, sirka: zar.sirka, kdo: m.pretecKde || [] });
  }));
  if (pretek.length) {
    console.log('\n===== PŘETEČENÍ JMENOVITĚ =====');
    pretek.slice(0, 30).forEach(r => console.log('  ' + r.nazev.padEnd(sloupec) +
      String(r.sirka).padStart(6) + '  ' +
      r.kdo.map(x => x.znacka + ' o ' + x.pres + ' b').join(', ')));
  }
  const elip = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.elipsy) elip.push(nazev + ' na ' + zar.sirka + ': ' + m.elipsy);
  }));
  if (elip.length) {
    console.log('ořez třemi tečkami (sazba, ne vada rozvržení, do brány nejde): ' +
      elip.join(', '));
  }

  // Rolování a jeho usazení. Je to doklad, že se neměřilo za běhu
  // Lenisu, a zároveň jediné místo, kde se pozná, že se plocha
  // nedorolovala až na dno.
  const vse = Object.values(data);
  const nedno = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.konec === 'nehnulo') nedno.push(nazev + ' na ' + zar.sirka);
  }));
  console.log('rolování: kroků nejvíc ' + Math.max(...vse.map(x => x.kroku)) +
    ', snímků čekání na klid nejvíc ' + Math.max(...vse.map(x => x.snimku)) +
    ' (strop ' + STROP_SNIMKU + ', klid ' + KLID_SNIMKU + ' snímky beze změny)' +
    (nedno.length ? ', plocha se pod rukou nehnula a obsah pod ohybem se '
      + 'proto nezměřil: ' + nedno.join(', ') : ''));

  if (ZNOVU) {
    const spolecne = {};
    for (const zar of SIRKY) {
      for (const { v } of cile) {
        const k = zar.sirka + '|' + v;
        const h = horsi(behy[0].out[k], behy[1].out[k]);
        if (h) spolecne[k] = h;
      }
    }
    const ok = zapisSnimek(spolecne, cile);
    console.log('\nSNÍMEK ' + (ok ? 'přepsán' : 'PŘEPSAT SE NEPODAŘILO, značky v souboru chybí') +
      ': ' + __filename);
    console.log('Zapsalo se horší z obou běhů, po jednotlivých číslech.');
  }

  let horsich = 0, novych = 0, zmizelych = 0;
  const nalezy = [];
  if (!ZNOVU) {
    console.log('\n===== PROTI SNÍMKU =====');
    const zname = Object.keys(SNIMEK);
    if (!zname.length) {
      console.log('Snímek je prázdný. Pořídí ho MEZERY_ZNOVU=1 node preview/mezery.js.');
    }
    // Jen při plném průchodu: s vybranou obrazovkou jsou ty ostatní
    // vynechané, ne zmizelé, a hlásit je jako ztrátu by lhalo.
    if (!jenPohled) zname.forEach(v => { if (!cile.some(x => x.v === v)) zmizelych++; });
    cile.forEach(({ v, nazev }) => {
      const s = SNIMEK[v];
      if (!s) { if (zname.length) novych++; return; }
      SIRKY.forEach((zar, i) => {
        const m = data[zar.sirka + '|' + v];
        if (!m || !s[i]) return;
        if (m.dira > s[i][0] + TOL_DIRA) {
          nalezy.push({ nazev, sirka: zar.sirka, co: 'díra', bylo: c1(s[i][0]), je: c1(m.dira) });
        }
        if (m.vyuziti < s[i][1] - TOL_VYUZITI) {
          nalezy.push({ nazev, sirka: zar.sirka, co: 'využití', bylo: c1(s[i][1]), je: c1(m.vyuziti) });
        }
        if (m.pretec > s[i][2]) {
          nalezy.push({ nazev, sirka: zar.sirka, co: 'přetečení', bylo: String(s[i][2]), je: String(m.pretec) });
        }
      });
    });
    horsich = nalezy.length;
    if (!zname.length) {
      // nic
    } else if (!horsich) {
      console.log('Nic se nezhoršilo. Tolerance: díra ' + TOL_DIRA + ' bodu, využití ' +
        c1(TOL_VYUZITI) + ' procenta, přetečení nula.');
    } else {
      console.log('obrazovka'.padEnd(sloupec) + 'šířka'.padStart(6) + '  co'.padEnd(14) +
        've snímku'.padStart(11) + 'teď'.padStart(9));
      nalezy.forEach(r => console.log(r.nazev.padEnd(sloupec) + String(r.sirka).padStart(6) +
        '  ' + r.co.padEnd(12) + r.bylo.padStart(11) + r.je.padStart(9)));
    }
    if (novych) {
      console.log('obrazovek, které ve snímku nejsou, a proto se neposuzují: ' + novych +
        '. Přeměř snímek: MEZERY_ZNOVU=1 node preview/mezery.js');
    }
    if (zmizelych) {
      console.log('obrazovek, které jsou ve snímku a v appce už ne: ' + zmizelych + '.');
    }
  }

  if (vyrezu.length) {
    console.log('\nvýřezů na disku: ' + vyrezu.length + ' v ' + KAM);
  } else if (VYREZY) {
    console.log('\nvýřezy zapnuté, ale sypat nebylo co: žádný nález. MEZERY_VYREZY=vse vysype vše.');
  }

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  process.exit(chyby.length || horsich ? 1 : 0);
})();
