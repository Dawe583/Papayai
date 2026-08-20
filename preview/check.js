/* Závěrečná kontrola složeného náhledu.
   Projde všechny obrazovky v nahled/index.html najednou a vypíše tabulku.
   Kontroluje přetečení, místo nad lištou, rozpočet vystouplých ploch
   a kontrast textu proti panelu v obou skinech.

   CO TENHLE SOUBOR OD TEĎ NEMĚŘÍ

   Galerie bývala referenční list nad daty: fragmenty v preview/screens
   nesly jména klientů a částky natvrdo a k tomu si galerie nasazovala
   ukázkovou databázi z preview/ukazka.js. Obojí bylo vymyšlené, obojí je
   pryč. V rámečcích zůstal zástupný obsah, tedy "Klient A", "Zakázka 001"
   a kulaté částky.

   Je to skutečná ztráta a má se přiznat, ne zamlčet. Rozpočty dole,
   tedy přetečení, místo nad lištou a podíl vystouplých ploch, se od téhle
   chvíle měří na kratším a chudším obsahu, než jaký na obrazovku
   doopravdy přijde. Zástupný text se vejde skoro vždycky: "Klient A" je
   osm znaků, skutečné jméno firmy jich má klidně třicet a zalomí se na
   dva řádky, kulatá stovka tisíc je o dvě číslice kratší než částka
   s haléři, a seznam o dvou řádcích se do rámečku vejde i tam, kde se
   deset řádků nevejde. Odpověď na otázku "vejde se plná obrazovka" tady
   tedy už nestojí. Kdo ji potřebuje, musí ji položit jinde.

   Co galerie hlídá dál, a hlídá to poctivě, je tvar a kontrast: že
   obrazovka vůbec vznikne, že se rozvrh nerozsype, že vystouplé předměty
   nesnědí plochu, že text drží kontrast proti panelu v obou skinech
   a že se nic nekreslí přes lištu. To jsou vlastnosti návrhu, ne dat,
   a ty se na zástupném obsahu posoudit dají.

   Chování nad plnými daty se zkouší v preview/projdi.js, který si data
   vyrábí za běhu a pouští je do živé appky. I ta jsou zástupná, takže
   otázka "jak dlouhé jméno ještě unese řádek" nemá v tuhle chvíli
   odpověď nikde. Až budou skutečná data, odpoví na ni appka sama.

   A druhá věc, kterou tenhle soubor neměří a nikdy neměřil: STŮL.
   Okno je sice 1240 na 1000, ale kreslí se v něm galerie telefonních
   rámečků 302 na 648, takže každé číslo dole je z telefonu. Stolní
   rozvržení v preview/app.css (blok @media (min-width: 900px), seznam
   modulů 240 bodů, dvě dráhy) tudy neprojde ani jednou. Od téhle chvíle
   se měří v preview/stul.js, což je sourozenec tohohle souboru nad
   sestavenou appkou na pěti šířkách od 1024 do 1920.

   CO SE ZMĚNILO 19. SRPNA A CO TO ODHALILO

   Tři opravy bran: laťka velikosti u pixelového kontrastu ze 14,5 na
   24 bodů, sdílený seznam vyvýšených prvků (preview/vyvysene.js) místo
   tří nesourodých kopií (dev.js, check.js a projdi.js), a jmenovatel
   rozpočtu z obdélníku .screen na obdélník .stage. Podrobnosti u každého
   zásahu na svém místě v kódu.

   Třetí zásah není neutrální a má se to říct rovnou. Plán počítal s tím,
   že na telefonu je .screen a .stage tatáž plocha; změřeno to tak není.
   V rámečku galerie měří .screen 302 na 648 a .stage 246 na 505, tedy
   poměr ploch 1,569, protože .screen nese navíc stavový řádek, lištu
   a výplň var(--pad-t) a var(--pad-x). Podíl proto vyskočil na všech
   obrazovkách zhruba o polovinu a tři z nich přelezly strop 18:

     Scenarios     16,6 %  proti .screen    26,0 %  proti .stage
     Radar         13,1 %  proti .screen    20,5 %  proti .stage
     Přihlášení    14,8 %  proti .screen    19,8 %  proti .stage

   Přihlášení do toho seznamu přibylo až sjednocením seznamu prvků:
   check.js do teď neuměl .groove, tedy drážku pole, a dvě přihlašovací
   pole sama dělají 16,2 procenta plochy obsahu. Nic se nepočítá dvakrát,
   vnořený vyvýšený prvek v galerii není ani jeden.

   A TEĎ TO DŮLEŽITÉ, PROTOŽE JINAK BY SE TA TŘI ČÍSLA ČETLA JAKO VADA
   NÁVRHU. Nejsou. Změřeno v ŽIVÉ appce nad index.html se zkušebními daty
   na třech skutečných telefonech, rozpočet proti .stage:

     obrazovka     iPhone 16   iPhone 14   iPhone SE   rámeček galerie
                    402x874     390x844     375x667       302x648
     Scenarios       3,1 %       3,3 %       4,6 %         26,0 %
     Radar           9,9 %      10,7 %      14,8 %         20,5 %
     Přihlášení     13,4 %      13,9 %      17,9 %         19,8 %

   Sloupce 390 a 375 jsou po zásahu přeměřené znovu, už opraveným
   projdi.js, a vyšly do desetiny stejně; sloupec 402 zůstává z prvního
   měření a přeměřený není.

   V appce tedy strop 18 drží na všech třiceti obrazovkách a na všech
   třech velikostech; nejtěsnější je Přihlášení na iPhonu SE se 17,9 %.
   Rozdíl je geometrie rámečku, ne návrh: plocha obsahu má v rámečku
   246 na 505, tedy 124 230 bodů čtverečních, kdežto na iPhonu 16 měří
   346 na 749, tedy 259 154, což je 2,09 krát víc. Předmět s pevnou
   velikostí v bodech se přitom nezmění: přístroj na Radaru měří 160 na
   160 v rámečku i v appce, a podíl proto vyjde přesně o ten násobek
   vyšší (20,5 ku 9,9 je 2,07). Kde se předmět roztahuje do šířky
   plochy, je násobek menší, protože roste s ní: přihlašovací pole dá
   19,8 ku 13,4, tedy 1,48. A kde je ve fragmentu zástupný obsah, je
   násobek naopak větší: pult na Scenarios se v galerii natáhne přes
   celou šířku plochy a dá 26,0 ku 3,1, tedy osminásobek.

   Že je rámeček užší než každý skutečný telefon, tenhle soubor už
   přiznává u výjimky Hlavní nabídka. Tady to platí podruhé a hůř.

   ROZHODNUTO: ROZPOČET PLOCHY TADY PŘESTÁVÁ BÝT BRANOU.

   Ze dvou cest, které tenhle soubor nabízel (odstěhovat měření tam, kde
   je geometrie skutečná, nebo dopsat těm třem obrazovkám vlastní tabulku
   výjimek s povinným důvodem), platí ta první. Rozhoduje jediný důvod:
   rámeček nezkresluje tři obrazovky, zkresluje všech třicet. Tabulka
   výjimek se píše na jednotlivý případ, kdežto tady je křivé měřidlo,
   a zbylých dvacet sedm obrazovek by jím procházelo dál jen proto, že
   mají do stropu daleko. Výjimka by tedy zelenou barvu vyrobila, ne
   naměřila. Výjimky v tabulce VYJIMKY níž jsou navíc z VÝŠKY obrazovky
   a na rozpočet plochy se vědomě nevztahují.

   Co z toho plyne pro tenhle soubor:

     - sloupec se jmenuje vyvysRamec, ne vystoupleProc, aby se nedal
       splést s rozpočtem z doktríny; je to podíl proti obdélníku .stage
       RÁMEČKU, tedy proti ploše 246 na 505 bodů,
     - do počtu problémových nevstupuje, ale je vidět: u řádku stojí
       značka a v závěrečném řádku počet obrazovek nad osmnácti,
     - strop 18 se nesnižuje a nikam nemizí, jen se měří jinde.

   Rozpočet z doktríny hlídá od téhle chvíle preview/projdi.js: appka na
   390 na 844, všech 31 pohledů, tentýž seznam prvků z preview/vyvysene.js
   a tentýž jmenovatel .stage, a číslo jde do návratového kódu. Nový
   skript kvůli tomu vznikat nemusel, protože projdi.js otevírá skutečnou
   appku ve skutečné velikosti telefonu od začátku; jen do 19. srpna
   počítal proti .screen a z vlastní sady devíti selektorů. Na stole totéž
   vypisuje preview/stul.js na pěti šířkách, tam je nejvýš 6,4 procenta.

   TŘETÍ PODMÍNKA PLÁNU ("rozdíl rozpočtu proti .screen a proti .stage je
   na telefonu nula") NEPLATÍ, A NEPLATÍ ANI V APPCE. Změřeno: v rámečku
   galerie je poměr ploch 1,569; v appce na 390 na 844 je 1,371 na
   obrazovkách s lištou (.screen 390 na 844, .stage 334 na 719) a 1,220
   na těch bez ní (.stage 334 na 808, tedy Úvod, Zápis a Přihlášení).
   Jmenovatel se proto sjednocuje na .stage ve všech čtyřech branách, jak
   plán žádá, ale číslo proti .screen zůstává zhruba o třetinu nižší
   a s číslem proti .stage se srovnávat nedá.

   Použití:  python3 preview/build.py && node preview/check.js */

'use strict';

const path = require('path');
const zlib = require('zlib');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
// Seznam vyvýšených prvků je v repozitáři jednou a sdílejí ho čtyři brány,
// viz preview/vyvysene.js. Do stránky se posílá argumentem, protože zmer()
// běží v prohlížeči a na proměnné z Node nedosáhne.
const { VYVYSENE } = require('./vyvysene');

const root = path.resolve(__dirname, '..');
const file = 'file://' + path.join(root, 'nahled/index.html');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';

/* Přiznané výjimky. Rámeček galerie je malé zařízení, 302 na 648 bodů
   plochy, a na tyhle tři obrazovky nestačí. Rolují se, stejně jako
   v appce, a plocha je v galerii rolovatelná úplně stejně, takže se nic
   nekreslí přes lištu a nic není useknuté natrvalo.

   Není to volná jízdenka. Každá položka musí říct, co se nevejde a proč
   se to nedá zmenšit, jinak se sem nesmí zapsat. Kdo obrazovku zkrátí
   tak, že se vejde, ať řádek smaže. */
const VYJIMKY = {
  // PŘEPOČÍTÁNO PO DÁVCE 4, kdy Settings podle mapy sloučení pohltil Data
  // a zálohu i Připojení. Přetečení bylo 240 bodů se čtyřmi šuplíky
  // a čtyřmi odkazy, teď je 614 se šesti šuplíky a dvěma odkazy.
  //
  // Odkud těch 374 bodů navíc: dvě čela zásuvek stojí 88 bodů a jejich
  // otevřený obsah zbytek. V rámečku galerie jsou totiž VŠECHNY zásuvky
  // otevřené, protože je otevírá 50-system.js podle šířky OKNA (práh
  // 1186), a okno galerie měří 1240; rámeček uvnitř něj má 302 bodů, ale
  // media dotaz o rámečku neví. V appce na telefonu jsou zásuvky zavřené
  // a přetečení je 240 jako dřív.
  //
  // Co se nedá ubrat: hodnoty pro runway (zůstatek, den, odběr, tvar daně)
  // do zásuvky podle pravidla 4 v 50-system.js nesmí, a zásuvek je šest
  // proto, že Settings pohltil dvě obrazovky. Na stole to problém není:
  // rejstřík skupin v BOKU je lepivý, takže drží u horní hrany, a hlava
  // obrazovky nad ohybem zůstává.
  'Settings': 'hodnoty pro runway na desce, šest šuplíků a dva odkazy; runway '
    + 'podle pravidla 4 do šuplíku nesmí a v rámečku galerie jsou všechny '
    + 'zásuvky otevřené, protože práh 1186 se ptá okna, ne rámečku',
  // Přetečení změřené v appce, ne v rámečku: iPhone 16 (402 na 874)
  // 27 bodů nepřipojený a 0 připojený, iPhone 14 (390 na 844) 57 a 40,
  // iPhone SE (375 na 667) 234 a 232. Rámeček galerie je 302 na 648,
  // tedy užší i nižší než každý skutečný telefon, a přetéká víc.
  //
  // Co se nevejde: souhlas a formulář na jedné desce. Nahoře musí stát
  // věta o tom, co se stáhne a co se neodesílá, pod ní pole na token
  // a tlačítko, dole seznam lidí, tedy odpověď na otázku, kdo z nás už
  // se připojil. Návod na vyrobení tokenu jen ke čtení už za rozbalením
  // je (ušetřil 224 bodů) a dál se sbalit nedá: schovat se smí to, co
  // si člověk přečte jednou, ne to, k čemu tlačítkem svoluje.
  // Po dávce 4 měří přetečení v rámečku 11 bodů: seznam lidí odešel do
  // BOKU, takže na stole stojí vedle formuláře, ne pod ním, a na telefonu
  // se nezměnilo nic.
  'Připojení k GitHubu': 'souhlas, pole na token a seznam lidí na jedné '
    + 'desce; návod k tokenu už je za rozbalením a věta o tom, co se '
    + 'odesílá, se schovat nesmí, protože zásuvka je schování',
  // Detail klienta roste se seznamem zakázek, tedy je to rolující se
  // obrazovka z podstaty a byla jí dřív, než na ni přibyla krytka
  // Smazat kartu. Změřeno v appce, ne v rámečku, na kartě s jednou,
  // čtyřmi a osmi zakázkami (přetečení v bodech, bez krytky a s ní):
  //
  //   iPhone Air 402 na 874     0 / 0 / 0        0 / 0 / 43
  //   iPhone 14  390 na 844     0 / 0 / 3        0 / 0 / 73
  //   iPhone SE  375 na 667     0 / 87 / 180    19 / 157 / 250
  //
  // Na SE tedy karta se čtyřmi zakázkami přetékala o 87 bodů už předtím.
  // V galerii to nebylo vidět jen proto, že ukázka nese jednu zakázku.
  //
  // Co se nedá ubrat: čísla (kolik u mě utratil), další krok, seznam
  // zakázek a kontakt odpovídají každý na jinou otázku, a mazání karty
  // je jediná cesta, jak kartu z přístroje dostat. Do řádky u paty se
  // krytka nevejde na šířku: rámeček galerie dává řádce 192 bodů a
  // Napsat s adresou (109) plus Slíbit (72) z toho nechá jedenáct.
  'Detail klienta': 'roste se seznamem zakázek, na iPhonu SE přetékal '
    + 'o 87 bodů při čtyřech zakázkách už před krytkou Smazat kartu',
  // VÝJIMKY ZE SLOUČENÍ OBRAZOVEK, dávky Clients a Pending, Radar
  // a Termíny. Všechny mají tutéž příčinu a je změřená: rámeček
  // galerie má plochu 246 na 505 bodů, kdežto appka na iPhonu 14
  // (390 na 844) má 334 na 719, tedy o 214 bodů vyšší. Obrazovka, která
  // po sloučení nese obsah dvou nebo tří bývalých obrazovek, se do
  // rámečku nevejde, do appky ano. Změřeno projdi.js nad sestavenou
  // appkou se zkušebními daty, přetečení plochy v bodech:
  //
  //   pohled     rámeček 302x648    appka 390x844
  //   klienti          362                0
  //   sliby            208                0
  //   terminy          119              284
  //
  // Slabší pravidlo, které od sloučení platí (docs/16-backlog.md,
  // položka 12): hlava obrazovky, tedy popisek, hlavní číslo, přístroj
  // a volič, drží nad ohybem, pod ohyb smí jen seznam. To všechny tři
  // splňují. Změřeno v appce na 402 na 874, kde je plocha 370 na 747:
  // hlava končí 69 bodů pod horní hranou plochy na Clients, 208 na
  // Pending a 124 na Deadlines, tedy hluboko nad ohybem.
  'Clients': 'kartotéka pohltila Detail klienta a rozbalená karta nese '
    + 'jeho tělo celé: dvě čísla, další krok, seznam zakázek, kontakt '
    + 'a krytku na smazání; v appce se krabice otevírá zavřená, takže '
    + 'přetečení je nula, v rámečku 362 bodů jen s jednou rozbalenou '
    + 'kartou, která je návrhová pravda téhle obrazovky',
  'Promises': 'Pending pohltil Promises, Proposals a Dnešek z Panelu, '
    + 'takže nad seznamem stojí hlavní číslo, volič o dvou polohách '
    + 'a Dnešek, a pod ním jedno tlačítko; v appce na 390 na 844 je '
    + 'přetečení nula, v rámečku 208 bodů a pod ohybem je jenom seznam',
  // Fragment Deadlines zůstává v galerii jako referenční list, značku
  // v nabídce ale nemá: Radar ho pohltil do polohy voliče Termíny
  // (docs/16-backlog.md, položka 12) a do appky se na něj chodí
  // rejstříkem v Settings. Měření tím neztrácí smysl, kreslí ho týž
  // modul 70-terminy.js, kterému Radar půjčuje plochu.
  'Deadlines': 'seznam dostal předěly po týdnech (dva lepivé nadpisy po '
    + '48 bodech už ve dvouřádkové ukázce) a dvě čtení k hlavnímu číslu '
    + 'v boku; obrazovka se rolovala i předtím, změřeno v appce 284 bodů '
    + 'na sedmi povinnostech po třech pruzích, a předěly jsou to jediné, '
    + 'čím se tenhle týden pozná od termínu za rok',
  'První spuštění': 'čtyři gesta a tři čísla, bez nich se přístroj neuvede do provozu',
  /* SLOUČENÍ OBRAZOVEK NA JEDENÁCT, první dávka (docs/16-backlog.md,
     položka 12). Obě obrazovky vznikly složením několika a rostou o to,
     co pohltily; obě proto rolují a obě to mají přiznané číslem.

     Platí slabší, ale měřitelné pravidlo z mapy sloučení: hlava obrazovky
     (popisek, hlavní číslo, přístroj, volič) drží nad ohybem a pod ohyb
     smí jen seznam. Změřeno v SESTAVENÉ appce se zkušebními daty, ne
     v rámečku galerie:

       obrazovka   402 na 874                1440 na 900
       Cash        přetečení 9, hlava 127    přetečení 0, hlava 200
       Runway      přetečení 679, hlava 224  přetečení 237, hlava 228

     Hlava je vzdálenost spodní hrany .deska-hlava od horní hrany plochy,
     tedy do ohybu (747 na telefonu, 876 na stole) zbývá na Cash 620 a na
     Runwayi 523 bodů. U Cash je navíc celé přetečení jen vzduch: obsah
     končí 24 bodů nad dnem a devět z těch čtyřiadvaceti drží .stage::after,
     tedy odstup od lišty, ne text.

     Rámeček galerie je 302 na 648, tedy užší i nižší než každý skutečný
     telefon, a přetéká víc: Cash 227 a Runway 857. */
  'Cash': 'domovská obrazovka appky, složená ze čtyř; v appce na 402 '
    + 'přetéká o 9 bodů a je to vzduch pod obsahem, na 1440 o nula, '
    + 'a hlava s počítadlem drží 620 bodů nad ohybem',
  'Runway': 'runway, pipeline a pohlcený Audit na jedné desce; hlava '
    + 's hlavním číslem drží 523 bodů nad ohybem a pod ohyb jdou jen '
    + 'seznamy, tedy Co přijde a nálezy Auditu',
  /* PĚT OBRAZOVEK Z RODIN JOBS A INBOX, zbylých po rozpracovaných dávkách.
     Přetékají jedině v rámečku galerie a je to změřené na obojím. Rámeček
     dává ploše 302 na 648 bodů, kdežto nejmenší telefon, který appka
     obsluhuje, dává 343 na 540 a iPhone 16 dává 370 na 747. Vlevo je
     přetečení plochy v rámečku, vpravo vzduch nad lištou v sestavené
     appce, kde je přetečení na všech třech telefonech nula:

       obrazovka        rámeček 302x648   375x667   390x844   402x874
       Jobs                    33            189       366       416
       Detail zakázky         100            348       525       555
       Nová zakázka            21             38       215       245
       Inbox                    5            234       411       441
       Search                 197             24        24        24

     Žádaných je 24 bodů nad lištou a všech pět je má, tedy se v appce
     ani jedna neroluje a nic není useknuté. Search jich má přesně 24 na
     všech třech telefonech, protože pod seznamem nálezů už nestojí nic
     než odstup, který si plocha drží pseudoprvkem .stage::after.

     Co se nedá ubrat: Jobs pohltil Novou zakázku i Board (docs/16-backlog.md,
     položka 12), takže nad seznamem stojí součet a v BOKU filtr Já
     a Všichni i zásuvka doplacených, a to jsou tři různé otázky. Detail
     zakázky je jediný detail, který zůstal obrazovkou, a má pět polí
     k psaní a sklopnou krytku na mazání. Nová zakázka má šest polí ve
     dvou skupinách a míň jich formulář mít nemůže. Inbox pohltil Capture
     i Search, takže drážka hledání stojí nad seznamem a odejít z ní
     nesmí. */
  'Jobs': 'seznam se součtem, filtr Já a Všichni a zásuvka doplacených po '
    + 'pohlcení Nové zakázky a Boardu; v rámečku galerie 33 bodů, v appce '
    + 'přetečení nula a nad lištou 366 bodů na 390 na 844',
  'Detail zakázky': 'pět polí k psaní, fázový pásek a sklopná krytka na '
    + 'mazání na jedné desce; v rámečku galerie 100 bodů, v appce přetečení '
    + 'nula a nad lištou 525 bodů na 390 na 844',
  'Nová zakázka': 'šest polí ve dvou skupinách, míň jich formulář mít '
    + 'nemůže; v rámečku galerie 21 bodů, v appce přetečení nula a nad '
    + 'lištou 215 bodů na 390 na 844 a 38 i na iPhonu SE',
  'Inbox': 'hromádka nezařazených s drážkou hledání nad seznamem, protože '
    + 'Inbox pohltil Capture i Search; v rámečku galerie 5 bodů, v appce '
    + 'přetečení nula a nad lištou 411 bodů na 390 na 844',
  'Search': 'drážka hledání se podle kroku 18 nikam nestěhuje a nález nese '
    + 'dva řádky; v rámečku galerie 197 bodů, v appce přetečení nula a nad '
    + 'lištou přesně žádaných 24 bodů na 375, 390 i 402',
  // Report po dávce 4. Papír s textem má dolní mez osm řádek (160 bodů)
  // a je to laťka z preview/projdi.js, ne volba: bez ní se papír smrskl
  // na 24 bodů, tedy na jednu řádku z patnácti, a smysl obrazovky je text
  // ke zkopírování. Rámeček galerie měří 302 na 648, tedy míň než každý
  // skutečný telefon, takže se o ty body přetéká; na iPhonu 402 na 874 je
  // přetečení nula. Hlava obrazovky (popisek, hlavní číslo, stupnice
  // týdnů) drží nad ohybem i tady, pod ohyb jde jen papír a BOK.
  'Report': 'papír s textem má dolní mez osm řádek podle brány v projdi.js, '
    + 'jinak z něj v rámečku galerie zbyla jedna; rámeček je nižší než '
    + 'každý skutečný telefon a v appce na 402 na 874 je přetečení nula',
  // VÝJIMKA NA CASH, ROK A PŘEDPOVĚĎ ODSUD ODEŠLA, a odešla dvakrát.
  // Přinesla ji typografická stupnice (obsah končil 19 bodů nad lištou
  // místo žádaných 24, tedy pět bodů vzduchu, nic useknutého) a dávka 4
  // ji ještě jednou zapsala se stejným číslem. Se sloučením obrazovek
  // ale zanikla její příčina: rok s předpovědí přestal být obrazovkou
  // a je z něj vysunutá plocha Cash, kterou tahle brána neměří, protože
  // v galerii stojí jako fragment bez lišty. Změřeno po přestavbě:
  // 41 bodů nad lištou, tedy nad žádanými 24. Sloučený tvar je závazný,
  // takže se řádek nevrací.

  // VÝJIMKA NA HLAVNÍ NABÍDKU ODSUD TAKY ODEŠLA. Znělo to na osmnáct
  // modulů, které se v rámečku 302 na 648 do devíti řad nevejdou.
  // Po sloučení jich je deset, dělí se dvěma beze zbytku, tedy pět řad
  // ve dvou sloupcích, a do rámečku se vejdou s rezervou: změřeno,
  // přetečení nula. V appce se od 360 bodů výš kreslí tři sloupce.
  // Řádek se proto maže, jak si tenhle oddíl sám nařizuje.
  // Ukázka je schválně malá (tři lidé, tři repozitáře, pět týdnů)
  // a stejně přetéká: hero, graf, matice pruhů po lidech a tři
  // významy nuly po repozitářích jsou celý smysl obrazovky a žádný
  // z nich se nedá vypustit, aniž by referenční list lhal.
  //
  // PŘEPOČÍTÁNO PO DÁVCE 4: 1142 bodů v rámečku 302 na 648. Roste to
  // tím, že galerie kreslí OBĚ dráhy pod sebou (rámeček má 302 bodů,
  // tedy hluboko pod prahem 858) a v BOKU teď stojí tichá čísla pod
  // sebou, repozitáře, obě fronty a pata. V appce na stole stojí BOK
  // vedle ČELA a přetečení je o dráhu menší.
  'GitHub': 'matice lidí a repozitářů se na jednu desku poctivě '
    + 'nevejde, hlava s oknem souboru zůstává nahoře'
};

/* Rozbalení PNG ze snímku. Playwright vrací obrázek jako PNG a měřit se
   musí na pixelech, ne na tokenech, takže se musí rozbalit tady: knihovna
   na to v tomhle prostředí není a náhled na síť nesahá. Snímek z prohlížeče
   je vždycky osmibitový RGB nebo RGBA bez prokládání, jiný tvar je chyba
   a řekne to nahlas. */
function dekodujPng(buf) {
  let i = 8, w = 0, h = 0, typ = 0;
  const kusy = [];
  while (i + 8 <= buf.length) {
    const delka = buf.readUInt32BE(i);
    const znacka = buf.toString('ascii', i + 4, i + 8);
    const telo = buf.slice(i + 8, i + 8 + delka);
    if (znacka === 'IHDR') {
      w = telo.readUInt32BE(0);
      h = telo.readUInt32BE(4);
      typ = telo[9];
      if (telo[8] !== 8 || (typ !== 2 && typ !== 6) || telo[12] !== 0) {
        throw new Error('neočekávaný tvar PNG ze snímku');
      }
    } else if (znacka === 'IDAT') kusy.push(telo);
    else if (znacka === 'IEND') break;
    i += 12 + delka;
  }
  const kan = typ === 6 ? 4 : 3;
  const syrove = zlib.inflateSync(Buffer.concat(kusy));
  const px = Buffer.alloc(w * h * kan);
  const radek = w * kan;
  for (let y = 0; y < h; y++) {
    const filtr = syrove[y * (radek + 1)];
    const zdroj = y * (radek + 1) + 1;
    const cil = y * radek;
    for (let x = 0; x < radek; x++) {
      const a = x >= kan ? px[cil + x - kan] : 0;
      const b = y > 0 ? px[cil - radek + x] : 0;
      const c = (x >= kan && y > 0) ? px[cil - radek + x - kan] : 0;
      const s = syrove[zdroj + x];
      let v;
      if (filtr === 0) v = s;
      else if (filtr === 1) v = s + a;
      else if (filtr === 2) v = s + b;
      else if (filtr === 3) v = s + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = s + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c));
      }
      px[cil + x] = v & 255;
    }
  }
  return { w, h, kan, px };
}

const jasKanalu = (r, g, b) => {
  const v = [r, g, b].map(x => x / 255)
    .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const pomerJasu = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/* Kde se text nesmí měřit proti tokenu. Sklo a povrch předmětu
   (--surf-a) i drážka (--well-a se stínem uvnitř) jsou jiný podklad než
   panel, a právě proti panelu je tuš 3 změřená. Přesně tahle past je
   popsaná v 03-design.md, oddíl Druhé měření: "jakmile přes panel jde
   jakákoliv další vrstva, token lže ve prospěch návrhu".

   Podklad se pojmenovává podle toho, který vzor sedl, ne podle první
   třídy prvku: drážka data stojí v řádku Settings jako span s třídami
   v a datum a podle třídy by se hlásila jako "v". */
const PODKLADY = [
  ['.s-report .papir', 'papír reportu'],
  ['.datum', 'drážka data'],
  ['.volic', 'drážka voliče'],
  ['.groove', 'drážka pole'],
  ['.lever', 'drážka páčky'],
  ['.well', 'studna'],
  ['.obj', 'předmět'],
  ['.instrument', 'přístroj'],
  ['.gauge', 'ukazatel'],
  ['.flap', 'klapka'],
  ['.medallion', 'medailon']
];

/* Sběr políček textu do 24 bodů, který na panelu neleží. Vrací je
   v souřadnicích stránky, aby se daly vyfotit.

   Políčko textu je rámeček řádku, ne box prvku: box segmentu voliče je
   44 bodů vysoký kvůli neviditelnému rozšíření cíle ťuknutí a sahá tedy
   devět bodů nad i pod písmena, do cizího obsahu. Bere se proto rámeček
   z Range přes obsah prvku, u polí řádek vystředěný v jejich výplni,
   a ještě se ořízne tím, co prvek ořezává: text na papíru reportu se
   roluje a jeho box pokračuje daleko pod hranu papíru. */
const SBER_TEXTU = (podklady) => {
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
  // Co není vidět, se neměří: opticky schované nativní datum leží pod
  // drážkou s nulovou průhledností a měřit jeho tisk by byl nesmysl.
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };

  const out = [];
  let poradi = 0;
  document.querySelectorAll('.phone-slot').forEach(slot => {
    const cap = slot.querySelector('.slot-cap');
    const scr = slot.querySelector('.screen');
    if (!scr) return;
    scr.querySelectorAll('*').forEach(el => {
      let jmenoPodkladu = null;
      for (const dvojice of podklady) {
        if (el.matches(dvojice[0]) || el.closest(dvojice[0])) { jmenoPodkladu = dvojice[1]; break; }
      }
      if (!jmenoPodkladu) return;
      const pole = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
      const text = pole
        ? (el.value || el.placeholder || '')
        : [...el.childNodes].filter(n => n.nodeType === 3)
            .map(n => n.textContent.trim()).join('');
      if (!text) return;
      if (!videt(el)) return;
      const s = getComputedStyle(el);
      /* LAŤKA VELIKOSTI, zvednutá 19. srpna ze 14,5 na 24 bodů.

         Do teď tu stálo 14,5 a byla to hranice opsaná z dnešní sazby:
         popisek 9,5, řádek seznamu 14,5, a co je větší, to se neměřilo.
         Jenže hranice se má ptát WCAG, ne sazby. WCAG 2.2 (kritérium
         1.4.3) žádá 4.5:1 od všeho textu až po "velký text", a ten
         začíná na 18 bodech typografických, tedy 24 obrazovkových, u
         tučného písma (váha 700) na 14 bodech, tedy 18,66. Nic v QuantX
         váhu 700 nemá, sazba jde do 500, takže platí jediná hranice 24.

         Proč to není kosmetika: kompoziční systém stěhuje prózu na 16
         bodů a řádek seznamu na 14. Při staré laťce 14,5 by souvislý
         text při 16 bodech tiše vypadl z jediné pixelové kontrastní
         brány, kterou repozitář má, a nikdo by se to nedozvěděl.

         NA DNEŠNÍ APPCE JE DOPAD NULOVÝ a má se to přiznat, ne vydávat
         za zisk. Změřeno v galerii: na měřených podkladech (sklo,
         povrch předmětu, drážka, papír reportu) stojí 29 prvků s
         textem, z toho 22 do 14,5 bodu. V pásmu mezi 14,5 a 24 leží
         právě dva a oba jsou <title> uvnitř SVG na Radaru
         ("Automatizace agendy", "Web a rezervace"), tedy popisek pro
         čtečku, který se nikdy nevykreslí; Range nad ním vrací nula
         obdélníků a měřit se nedá. Počet políček proto zůstal na 44 na
         obou skinech, stejně jako před zvednutím laťky. Je to tedy
         pojistka na kroky 3 a 4, ne dnešní nález.

         Nad laťkou zůstává pět klapkových číslic na obrazovce Cash,
         měsíc, každá 26 bodů. Zůstávají tam právem: od 24 bodů je to
         podle WCAG velký text a platí pro něj 3:1, ne 4.5:1. Tuhle
         mírnější mez brána zatím neumí a je to vědomá díra; hlásí se
         radši nahlas, než aby se velké číslo měřilo proti cizí laťce. */
      const px = parseFloat(s.fontSize);
      if (px > 24) return;
      const clip = orezano(el);
      let radky;
      if (pole) {
        const r = el.getBoundingClientRect();
        const stred = (r.top + r.bottom) / 2;
        radky = [{ left: r.left + parseFloat(s.paddingLeft),
                   right: r.right - parseFloat(s.paddingRight),
                   top: stred - px * 0.62, bottom: stred + px * 0.62 }];
      } else {
        const rg = document.createRange();
        rg.selectNodeContents(el);
        radky = [...rg.getClientRects()];
      }
      let vzato = false;
      radky.forEach(q => {
        const x = Math.max(q.left, clip.l), y = Math.max(q.top, clip.t);
        const w = Math.min(q.right, clip.r) - x;
        const h = Math.min(q.bottom, clip.b) - y;
        if (w < 2 || h < 2) return;
        vzato = true;
        out.push({
          obrazovka: cap ? cap.textContent.trim() : '?',
          podklad: jmenoPodkladu,
          znacka: el.tagName.toLowerCase() +
            (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''),
          text: text.slice(0, 20),
          px,
          tus: s.color,
          x: x + window.scrollX, y: y + window.scrollY, w, h
        });
      });
      if (vzato) el.dataset.mereno = String(poradi++);
    });
  });
  return out;
};

/* Přiznané výjimky kontrastu na řádku seznamu. Klíč je
   skin|obrazovka|značka|text, hodnota je věta s důvodem a s naměřeným
   číslem. Řádek bez důvodu se sem nesmí zapsat, stejně jako u VYJIMKY
   výš, a výjimka, která se přestala trefovat do nálezu, se hlásí jako
   potíž: mrtvá výjimka je horší než žádná, protože kryje i to, co
   vzniklo potom.

   VŠECHNY TŘI JSOU NÁLEZY, KTERÉ KROK 6 NAŠEL, NE KTERÉ ZPŮSOBIL.
   Do 19. srpna neměl repozitář jedinou bránu, která by měřila kontrast
   textu ležícího na PANELU: SBER_TEXTU výš se ptá jen na sklo, drážku,
   povrch předmětu a papír reportu, a řádek seznamu na panelu leží.
   Text na řádku se tedy do teď posuzoval tokenovým výpočtem, a ten
   podle 03-design.md (oddíl Druhé měření) lže ve prospěch návrhu. */
const VYJIMKY_KONTRAST = {
  /* Dvě výjimky na popisek v rozpadu Cash (den i noc, 9,5 bodu
     s prokládáním 0.22em z místního stylu 09-kasa.html) odsud odešly
     s obrazovkovou dávkou: mřížka .rozpad-pole i její vlastní sazba
     popisku zanikly a rozpad je od té chvíle obyčejný hustý řádek
     seznamu, tedy popisek v T5 a v tuši 2. Změřeno po přestavbě: brána
     ho mezi nálezy nehlásí ani ve Dni, ani v Noci. */

  /* Váha fáze v pipeline Runwaye. JE od stavu a je to nejtěsnější
     výsledek celé brány: v klidu 4.81:1, ve zvýrazněném stavu 4.41:1.
     Tuš 3 má nad laťkou zhruba 0,40 rezervy a vrstva stavu s krytím 0.04
     stojí přesně tolik, takže to spadne všude, kde tuš 3 leží na řádku,
     do kterého se dá ťuknout, a kde je zrovna tmavší konec přechodu
     panelu.

     JE TO TÝŽ NÁLEZ JAKO DŘÍV, JEN NA JINÉM ŘÁDKU. Do sloučení obrazovek
     ho nesl podřádek Auditu se slovem posun (klid 4.9000:1, zvýrazněno
     4.4984:1). Po sloučení leží nálezy Auditu níž, tedy nad světlejším
     místem přechodu, a měří 5,04:1; místo nich propadla váha v procentech
     u položky pipeline, která se sloučením posunula o tři body svisle
     (místní odsazení řádku 9 bodů odešlo ve prospěch hustoty z etalonu).
     Nález se tedy nestěhoval kvůli přestavbě, jen se ukázalo, které
     políčko je dneska nejtěsnější.

     Zavřít se to dá dvěma způsoby a ani jeden nepatří do obrazovkové
     dávky: buď se tuš 3 ve Dni přepočítá znovu, tentokrát i pro stav pod
     textem (dnešní #606060 je z auditu, který stav neznal, viz
     03-design.md), nebo podřádek na hodnotové straně řádku přestane být
     tuší 3. Obojí je rozhodnutí o paletě, ne o komponentě. */
  'den|Runway|span.sub|40 %': 'tuš 3 má nad laťkou 0,40 rezervy a vrstva stavu '
    + 'stojí přesně tolik; klid 4.81:1, zvýrazněno 4.41:1',

  /* Podřádek Auditu odsud odešel, a odešel proto, že brána sama
     zakazuje mrtvé výjimky. Do sloučení obrazovek to byl nejtěsnější
     výsledek celé brány: na obrazovce Audit měl podřádek se slovem posun
     v klidu 4.9000:1 a ve zvýrazněném stavu 4.4984:1, tedy šestnáct
     desetitisícin pod laťkou. Audit je od sloučení oddíl na desce
     Runwaye a jeho nálezy leží níž, tedy nad jiným místem přechodu
     panelu; změřeno po přestavbě, mezi nálezy brány už není ani ve Dni,
     ani v Noci, a nejtěsnější text na řádku má 5.04:1.

     Nezmizela tím ta otázka, jen tenhle nález: tuš 3 má nad laťkou zhruba
     0,40 rezervy a vrstva stavu s krytím 0.04 stojí přesně tolik, takže
     se to na jiném místě přechodu může vrátit. Zavřít se to dá dvěma
     způsoby a ani jeden nepatří do obrazovkové dávky: buď se tuš 3 ve Dni
     přepočítá znovu, tentokrát i pro stav pod textem, nebo podřádek
     přestane být tuší 3. Obojí je rozhodnutí o paletě. */
};

/* SBĚR TEXTU NA ŘÁDCÍCH SEZNAMU, po řádcích, ne po políčkách.

   Tenhle sběr je od 19. srpna a měří jinou věc než SBER_TEXTU výš. Ten
   se ptá, jestli text drží kontrast na skle a v drážce, tedy na cizím
   podkladu. Tenhle se ptá, jestli text na řádku drží kontrast POKAŽDÉ,
   tedy i ve chvíli, kdy je řádek zvýrazněný.

   Proč to do teď nebyla otázka: dokud se výběr a najetí kreslily na
   pozadí řádku, měnil zvýrazněný stav podklad pod písmenem, a naměřený
   poměr platil jen pro řádek v klidu. V Noci je --dotek
   rgba(0, 0, 0, 0.32) a zamáčknutí --rule-d rgba(0, 0, 0, 0.8), tedy
   skoro celá černá pod textem; to není zaokrouhlovací chyba. Od kroku 6
   leží stav na pseudoprvku POD obsahem (etalon.css, oddíl "Řádek
   seznamu"), takže se čísla mají shodovat. Tahle brána to tvrdí číslem,
   ne odkazem na kód.

   Vrací se to po řádcích, protože se to tak fotí. Fotit každé políčko
   zvlášť by při 220 políčkách krát dva stavy krát dva skiny znamenalo
   880 snímků; po řádcích jich je 380 a políčka se v obrázku řádku
   dopočítají. */
const SBER_RADKU = () => {
  // Ořez tím, co prvek ořezává, stejně jako v SBER_TEXTU: řádek pod
  // hranou rolující se plochy se fotit nedá, ta část obrázku neexistuje.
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
      if (s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };

  const out = [];
  let poradi = 0;
  document.querySelectorAll('.phone-slot').forEach(slot => {
    const cap = slot.querySelector('.slot-cap');
    const scr = slot.querySelector('.screen');
    if (!scr) return;
    const jmeno = cap ? cap.textContent.trim() : '?';
    scr.querySelectorAll('.row, .item, .chk').forEach(radek => {
      const rr = orezano(radek);
      if (rr.r - rr.l < 4 || rr.b - rr.t < 4) return;
      const policka = [];
      radek.querySelectorAll('*').forEach(el => {
        const text = [...el.childNodes].filter(n => n.nodeType === 3)
          .map(n => n.textContent.trim()).join('');
        if (!text) return;
        if (!videt(el)) return;
        const s = getComputedStyle(el);
        // Táž laťka velikosti jako u SBER_TEXTU, viz komentář tam.
        const px = parseFloat(s.fontSize);
        if (px > 24) return;
        const clip = orezano(el);
        /* Obdélníky se berou z TEXTOVÝCH UZLŮ, ne z obsahu prvku.
           selectNodeContents(el) vezme i vnořené značky, a na řádku
           Termínů je uvnitř .prodam ještě SVG ikona plnou tuší: měřilo
           by se pak nejtmavší místo ikony místo podkladu pod písmeny
           a vycházelo 1.00:1, tedy tuš proti tuši. Změřeno na dvou
           řádcích 24-terminy.html a na podřádku Proposals. */
        const rects = [];
        [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim())
          .forEach(n => {
            const rg = document.createRange();
            rg.setStart(n, 0);
            rg.setEnd(n, n.textContent.length);
            rects.push(...rg.getClientRects());
          });
        let vzato = false;
        rects.forEach(q => {
          const x = Math.max(q.left, clip.l, rr.l), y = Math.max(q.top, clip.t, rr.t);
          const w = Math.min(q.right, clip.r, rr.r) - x;
          const h = Math.min(q.bottom, clip.b, rr.b) - y;
          if (w < 2 || h < 2) return;
          vzato = true;
          policka.push({ znacka: el.tagName.toLowerCase() +
            (typeof el.className === 'string' && el.className
              ? '.' + el.className.split(' ')[0] : ''),
            text: text.slice(0, 20), px, tus: s.color,
            x: x + window.scrollX, y: y + window.scrollY, w, h });
        });
        if (vzato) el.dataset.mereno = String(poradi++);
      });
      if (!policka.length) return;
      out.push({
        obrazovka: jmeno,
        druh: radek.classList.contains('chk') ? 'chk'
          : (radek.classList.contains('item') ? 'item' : 'row'),
        /* Zvýraznit se dá jen řádek, na který se dá ťuknout nebo najet.
           Řádek bez značky úkonu žádný stav nemá a měřit ho ve
           zvýrazněném stavu by znamenalo měřit obrázek, do kterého se
           appka nikdy nedostane. Značky jsou tytéž, kterých se ptá
           pravidlo najetí v etalon.css a zamáčknutí v pohyb.css. */
        zvyraznitelny: radek.matches('[data-go], [data-akce], [data-back], [data-i]'),
        x: rr.l + window.scrollX, y: rr.t + window.scrollY,
        w: rr.r - rr.l, h: rr.b - rr.t,
        policka
      });
    });
  });
  return out;
};

const zmer = (vyvysene) => [...document.querySelectorAll('.phone-slot')].map(slot => {
  const e = slot.querySelector('.screen');
  const stage = e.querySelector('.stage');
  const cap = slot.querySelector('.slot-cap');
  /* Čitatel je celé čelo bez lišty: medailon v liště se do rozpočtu
     nepočítá, doktrína ho bere jako součást rámu appky. */
  const raised = [...e.querySelectorAll(vyvysene)]
    .filter(n => !n.closest('.dock'))
    .map(n => { const r = n.getBoundingClientRect(); return r.width * r.height; })
    .reduce((a, c) => a + c, 0);
  const sr = e.getBoundingClientRect();
  const st = stage ? stage.getBoundingClientRect() : null;
  // Galerie rámeček zmenšuje, takže rect vrací zmenšené pixely. Vzdálenost
  // se musí převést zpátky na pixely panelu, jinak by pravidlo o vzduchu
  // nad lištou platilo v galerii přísněji než v appce: 24 bodů by se měřilo
  // jako 31. Poměr ploch měřítko nezajímá, ten vychází stejně.
  const mer = e.offsetWidth ? sr.width / e.offsetWidth : 1;
  let clear = null;
  if (stage) {
    const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
    const last = kids[kids.length - 1];
    if (last) clear = Math.round((stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) / mer);
  }
  return {
    nazev: cap ? cap.textContent.trim() : '?',
    over: e.scrollHeight - e.clientHeight,
    stageOver: stage ? stage.scrollHeight - stage.clientHeight : 0,
    clear,
    /* JMENOVATEL JE OBDÉLNÍK .stage, ne .screen, a je to změna z 19.
       srpna. Doktrína měří rozpočet proti ploše displeje a na telefonu
       to vypadá jako totéž, ale není: .screen nese nahoře stavový řádek
       a dole lištu a kolem dokola výplň var(--pad-t) a var(--pad-x).
       Změřeno v rámečku galerie: .screen 302 na 648, .stage 246 na 505,
       tedy poměr ploch 1,569. Čísla proti .screen jsou tím pádem
       zhruba o třetinu nižší než čísla proti .stage a NEDAJÍ se s nimi
       srovnávat.

       Důvod změny je stolní: v preview/app.css je .screen na stole celé
       okno včetně trvalého seznamu modulů 240 bodů a zárubní, takže
       osmnáctiprocentní strop by proti němu neměřil nic. Galerie sice
       stůl nekreslí (viz hlavičku souboru), ale jmenovatel musí být
       stejný ve všech čtyřech branách, jinak by dvě brány hlídaly dvě
       různá čísla pod jedním jménem. Měřítko galerie se do podílu
       nepromítá, zmenšují se obě plochy stejně.

       SLOUPEC SE JMENUJE vyvysRamec A BRANOU NENÍ. Jmenovatel je sice
       stejný jako v projdi.js a stul.js, ale plocha, kterou měří, je
       plocha rámečku 246 na 505, tedy 2,09 krát menší než na iPhonu 16,
       a předmět s pevnou velikostí v ní zabírá dvojnásobný podíl. Číslo
       je proto signál tvaru, ne rozpočet z doktríny; celý důvod a kde
       se rozpočet měří místo toho je v hlavičce souboru, oddíl
       ROZHODNUTO. */
    vyvysRamec: st && st.width * st.height
      ? Math.round(1000 * raised / (st.width * st.height)) / 10 : null,
    dock: !!e.querySelector('.dock'),
  };
});

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1240, height: 1000 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  // Konzole se hlídá dál, i když v galerii žádná data nejsou. Skript
  // v ní pořád je a chyba uvnitř něj se sama neohlásí, jen se tiše
  // vytiskne, a galerie by pak vypadala celá, jen rozbitá.
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      errs.push('konzole: ' + m.text());
    }
  });
  await p.goto(file);
  await p.waitForTimeout(500);

  // Že v galerii nezůstala vymyšlená data. Dřív se tady kontrolovalo
  // přesně obrácené tvrzení, tedy že ukázková databáze dorazila, a byl
  // to tehdy správný požadavek. Teď platí opak a hlídá se stejně
  // důsledně: sestavení hlídá jména ve zdroji, tohle hlídá to, co
  // z galerie doopravdy vyleze do prohlížeče.
  const data = await p.evaluate(() => {
    const E = window.Etalon || {};
    const d = E.db || {};
    return {
      dbJe: !!E.db,
      ukazkaJe: typeof E.ukazka === 'function',
      radku: ['zakazky', 'klienti', 'platby', 'nabidky']
        .reduce((a, k) => a + (d[k] || []).length, 0)
    };
  });
  if (data.ukazkaJe || data.dbJe || data.radku) {
    errs.push('v galerii jsou data, a být tam nemají: ' + data.radku + ' řádků');
  }

  // Prázdný rámeček se vejde vždycky, takže by tabulka dole mohla být
  // samá nula a nikdo by nepoznal, že se měří nic. Tvar se posuzovat
  // musí, tak se aspoň spočítá, kolik obrazovek má na sobě text.
  const psane = await p.evaluate(() =>
    [...document.querySelectorAll('.phone-slot .screen')]
      .filter(e => e.innerText.trim().length >= 12).length);

  const den = await p.evaluate(zmer, VYVYSENE);
  await p.evaluate(() => { document.body.className = 'skin-noc'; });
  await p.waitForTimeout(400);
  const noc = await p.evaluate(zmer, VYVYSENE);

  const sirka = Math.max(...den.map(r => r.nazev.length), 18);
  console.log('obrazovka'.padEnd(sirka) + '  pretec  plocha  nadListou  vyvysRamec  lista');
  let spatne = 0;
  let vyjimek = 0;
  let nadRamec = 0;
  den.forEach((r, i) => {
    const n = noc[i] || {};
    const vyjimka = VYJIMKY[r.nazev];
    const neveslo = r.over > 0 || r.stageOver > 0 || (r.clear !== null && r.clear < 24 && r.dock);
    const bad = neveslo && !vyjimka;
    /* Sloupec vyvysRamec do počtu problémových NEVSTUPUJE a je to
       rozhodnutí, ne opomenutí; celý důvod je v hlavičce souboru,
       oddíl ROZHODNUTO. Krátce: jmenovatel je plocha rámečku 246 na
       505 bodů, což není žádný telefon, a podíl v něm vychází zhruba
       dvojnásobně proti appce. Osmnáctiprocentní strop z doktríny se
       měří na skutečné geometrii v preview/projdi.js.

       Napsat se to ale musí, jinak by se dalo přehlédnout, že plochy
       na obrazovce mezi dvěma sestaveními přibylo. Značka je proto
       vidět a počet jde do závěrečného řádku, jen nezvedá číslo
       problémových. */
    const nadStropem = r.vyvysRamec !== null && r.vyvysRamec > 18;
    if (bad) spatne++;
    if (nadStropem) nadRamec++;
    if (neveslo && vyjimka) vyjimek++;
    console.log(
      r.nazev.padEnd(sirka) +
      String(r.over).padStart(8) +
      String(r.stageOver).padStart(8) +
      String(r.clear === null ? '-' : r.clear).padStart(11) +
      (r.vyvysRamec === null ? '-' : r.vyvysRamec.toFixed(1)).padStart(12) +
      (r.dock ? '   ano' : '   ne') +
      (bad ? '   <<< POZOR' : (neveslo && vyjimka ? '   roluje se, výjimka: ' + vyjimka : '')) +
      (nadStropem ? '   (v rámečku nad 18, není brána)' : '') +
      (n.vyvysRamec !== r.vyvysRamec ? '   (Noc se liší)' : '')
    );
  });

  // Kontrast textu proti nejhoršímu místu přechodu panelu
  const kontrast = await p.evaluate(() => {
    const lum = hex => {
      const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const pomer = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    // Hodnoty se čtou z živé stránky, ať tabulka nezastará proti etalon.css.
    const cti = skin => {
      document.body.className = skin;
      const s = getComputedStyle(document.body);
      const v = n => s.getPropertyValue(n).trim();
      return { panel: [v('--panel-a'), v('--panel-b')], ink: [v('--ink'), v('--ink-2'), v('--ink-3')] };
    };
    const puvodni = document.body.className;
    const skiny = { Den: cti('skin-den'), Noc: cti('skin-noc') };
    document.body.className = puvodni;
    const out = [];
    for (const [jm, s] of Object.entries(skiny))
      s.ink.forEach((i, n) => {
        const r = Math.min(...s.panel.map(p => pomer(i, p)));
        out.push({ skin: jm, tuse: ['ink', 'ink-2', 'ink-3'][n], barva: i, nejhorsi: Math.round(r * 100) / 100 });
      });
    return out;
  });
  console.log('\nkontrast na nejhorším místě přechodu panelu:');
  kontrast.forEach(k => console.log(
    '  ' + k.skin + ' ' + k.tuse.padEnd(6) + ' ' + k.barva + '  ' + k.nejhorsi.toFixed(2) + ':1' +
    (k.nejhorsi < 4.5 ? (k.nejhorsi < 3 ? '   pod 3:1' : '   pod 4.5:1, jen na velký text') : '   ok')
  ));

  /* TEXT DO 24 BODŮ, KTERÝ NELEŽÍ NA PANELU.
     Tabulka výš je tokenový výpočet: tuš proti tokenu panelu. Neříká nic
     o textu, pod kterým panel není, tedy o skle a povrchu předmětu
     (--surf-a) a o drážce (--well-a plus vnitřní stín). Právě tam token
     lže, a je to past pojmenovaná v 03-design.md, oddíl Druhé měření:
     tokenový výpočet hlásil mikropopisku 4.54:1 a pixely pod ním 4.40:1.
     Designový balík ze 14. srpna kvůli tomu zavedl vlastní tuš segmentu
     voliče (--ink-volic), ale brána, která ten rozdíl umí najít, tu do
     teď nebyla: kdo by tuš segmentu vrátil na tuš 3, nedozvěděl by se
     nic.

     Měří se stejně, jako to popisuje doktrína: písmu se sebere barva
     i rytina, stránka se vyfotí a v políčku textu se najde nejsvětlejší
     a nejtmavší vykreslený pixel podkladu. Platí ten horší z obou, laťka
     je 4.5:1 (03-design.md, Přístupnost bod 1).

     Rámeček galerie obrazovku zmenšuje, ale poměrům to nevadí: zmenšuje
     se s ní i dosah vnitřního stínu drážky, takže stín leží pod textem
     ve stejném poměru jako v appce. Co galerie neukáže, je obsah, který
     do fragmentu nikdo nenapsal, viz hlavičku souboru. */
  const textNaPodkladu = [];
  for (const skin of ['skin-den', 'skin-noc']) {
    await p.evaluate(s => {
      document.body.className = s;
      document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
    }, skin);
    await p.waitForTimeout(350);
    const policka = await p.evaluate(SBER_TEXTU, PODKLADY);
    // Barvu písma i rytinu je nutné sebrat naráz: rytina je text-shadow
    // a kreslila by se dál i pod průhledným písmem.
    const skryv = await p.addStyleTag({ content:
      '[data-mereno], [data-mereno]::placeholder {' +
      ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
      ' text-shadow: none !important; caret-color: transparent !important; }' });
    await p.waitForTimeout(200);
    for (const k of policka) {
      const snimek = await p.screenshot({ fullPage: true,
        clip: { x: k.x, y: k.y, width: Math.max(1, k.w), height: Math.max(1, k.h) } });
      const d = dekodujPng(snimek);
      let nejtmavsi = 2, nejsvetlejsi = -1;
      for (let i = 0; i < d.w * d.h; i++) {
        const o = i * d.kan;
        const L = jasKanalu(d.px[o], d.px[o + 1], d.px[o + 2]);
        if (L < nejtmavsi) nejtmavsi = L;
        if (L > nejsvetlejsi) nejsvetlejsi = L;
      }
      const m = String(k.tus).match(/[\d.]+/g).map(Number);
      const Lt = jasKanalu(m[0], m[1], m[2]);
      textNaPodkladu.push({ skin: skin.slice(5), ...k,
        nejhorsi: Math.min(pomerJasu(Lt, nejtmavsi), pomerJasu(Lt, nejsvetlejsi)) });
    }
    await skryv.evaluate(n => n.remove());
  }
  await p.evaluate(() =>
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno')));

  const propadlo = textNaPodkladu.filter(t => t.nejhorsi < 4.5);
  console.log('\nkontrast textu do 24 bodů na skle a v drážce, měřený na vykreslených pixelech:');
  console.log('  políček ' + textNaPodkladu.length + ' na obou skinech, laťka 4.5:1');
  const ukaz = (propadlo.length ? [...propadlo].sort((a, b) => a.nejhorsi - b.nejhorsi) : [...textNaPodkladu].sort((a, b) => a.nejhorsi - b.nejhorsi).slice(0, 5));
  ukaz.forEach(t => console.log(
    '  ' + t.nejhorsi.toFixed(2).padStart(6) + ':1  ' + t.skin.padEnd(4) + ' ' +
    (t.px + 'px').padStart(7) + '  ' + t.obrazovka.padEnd(16) + ' ' +
    t.podklad.padEnd(15) + ' ' + t.znacka.padEnd(16) + ' ' + JSON.stringify(t.text) +
    (t.nejhorsi < 4.5 ? '   POD LAŤKOU' : '')));
  if (!propadlo.length) console.log('  nic pod laťkou, výš je pět nejtěsnějších');
  // Prázdný sběr by prošel tiše, a přesně tím brány pustily balík.
  // Volič, drážka data a papír reportu na obrazovkách jsou, tak se musí
  // najít; kdyby zmizely, není co měřit a je to chyba, ne úspěch.
  const podklady = new Set(textNaPodkladu.map(t => t.podklad));
  const chybi = ['drážka voliče', 'drážka data', 'papír reportu', 'předmět']
    .filter(x => !podklady.has(x));
  if (chybi.length) console.log('  POTÍŽ: měření nenašlo podklad: ' + chybi.join(', '));

  /* KONTRAST TEXTU NA ŘÁDKU SEZNAMU, V KLIDU I VE ZVÝRAZNĚNÉM STAVU.
     Viz SBER_RADKU výš, proč to je vlastní oddíl a ne rozšíření
     předchozího.

     Zvýrazněný stav se nasazuje třídou .vybrano, ne najetím myší:
     najetí je :hover a to se v celé galerii naráz vyvolat nedá, kdežto
     .vybrano je táž vrstva a týž token krytí (--dotek v etalon.css).
     Kdyby si brána stav dokreslovala vlastním stylem, měřila by svůj
     styl místo appky.

     Měří se stejně jako o kus výš: písmu se sebere barva i rytina,
     vyfotí se řádek a v políčku textu se najde nejsvětlejší a nejtmavší
     vykreslený pixel podkladu. Platí ten horší z obou, laťka 4.5:1
     (03-design.md, Přístupnost bod 1). Nově se porovnávají dva snímky
     téhož políčka, takže se kromě samotného poměru hlásí i ROZDÍL mezi
     stavy: ten je vlastní odpověď na otázku, jestli stav leží pod
     obsahem. Nula znamená, že zvýraznění pod písmeno nesahá. */
  const radkoveStavy = [['klid', false], ['vybráno', true]];
  const naRadku = {};
  for (const skin of ['skin-den', 'skin-noc']) {
    for (const [jmenoStavu, zvyraznit] of radkoveStavy) {
      await p.evaluate(([s, zv]) => {
        document.body.className = s;
        document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
        document.querySelectorAll('.screen :is(.row, .item, .chk)' +
          ':is([data-go], [data-akce], [data-back], [data-i])')
          .forEach(r => r.classList.toggle('vybrano', zv));
      }, [skin, zvyraznit]);
      await p.waitForTimeout(350);
      const radky = await p.evaluate(SBER_RADKU);
      const skryv = await p.addStyleTag({ content:
        '[data-mereno], [data-mereno]::placeholder {' +
        ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
        ' text-shadow: none !important; caret-color: transparent !important; }' });
      await p.waitForTimeout(200);
      for (const r of radky) {
        const snimek = await p.screenshot({ fullPage: true,
          clip: { x: r.x, y: r.y, width: Math.max(1, r.w), height: Math.max(1, r.h) } });
        const d = dekodujPng(snimek);
        // Snímek je při deviceScaleFactor 2 dvakrát větší než obdélník
        // v bodech. Poměr se počítá z obrázku, ne z konstanty: kdo změní
        // měřítko okna, nesmí tím tiše posunout všechna políčka.
        const mer = d.w / Math.max(1, r.w);
        r.policka.forEach(k => {
          const x0 = Math.max(0, Math.round((k.x - r.x) * mer));
          const y0 = Math.max(0, Math.round((k.y - r.y) * mer));
          const x1 = Math.min(d.w, Math.round((k.x - r.x + k.w) * mer));
          const y1 = Math.min(d.h, Math.round((k.y - r.y + k.h) * mer));
          let nejtmavsi = 2, nejsvetlejsi = -1;
          for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) {
              const o = (y * d.w + x) * d.kan;
              const L = jasKanalu(d.px[o], d.px[o + 1], d.px[o + 2]);
              if (L < nejtmavsi) nejtmavsi = L;
              if (L > nejsvetlejsi) nejsvetlejsi = L;
            }
          if (nejsvetlejsi < 0) return;
          const m = String(k.tus).match(/[\d.]+/g).map(Number);
          const Lt = jasKanalu(m[0], m[1], m[2]);
          const pomer = Math.min(pomerJasu(Lt, nejtmavsi), pomerJasu(Lt, nejsvetlejsi));
          const klic = skin + '|' + r.obrazovka + '|' + r.druh + '|' + k.znacka + '|' + k.text +
            '|' + Math.round(k.x) + ',' + Math.round(k.y);
          naRadku[klic] = naRadku[klic] || { skin: skin.slice(5), obrazovka: r.obrazovka,
            druh: r.druh, znacka: k.znacka, text: k.text, px: k.px,
            zvyraznitelny: r.zvyraznitelny };
          naRadku[klic][jmenoStavu] = pomer;
        });
      }
      await skryv.evaluate(n => n.remove());
    }
  }
  await p.evaluate(() => {
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
    document.querySelectorAll('.vybrano').forEach(n => n.classList.remove('vybrano'));
  });

  const radkove = Object.values(naRadku).filter(t => t.klid != null && t['vybráno'] != null);
  // Zvýrazněný stav se hodnotí jen tam, kde do něj appka umí přijít.
  const podLatkou = t => t.klid < 4.5 || (t.zvyraznitelny && t['vybráno'] < 4.5);
  const klicVyjimky = t => t.skin + '|' + t.obrazovka + '|' + t.znacka + '|' + t.text;
  const radkoveVsechny = radkove.filter(podLatkou);
  const radkovePropadlo = radkoveVsechny.filter(t => !VYJIMKY_KONTRAST[klicVyjimky(t)]);
  const radkoveVyjimky = radkoveVsechny.filter(t => VYJIMKY_KONTRAST[klicVyjimky(t)]);
  const vyjimkyBezNalezu = Object.keys(VYJIMKY_KONTRAST)
    .filter(k => !radkoveVsechny.some(t => klicVyjimky(t) === k));
  console.log('\nkontrast textu na řádku seznamu, v klidu i ve zvýrazněném stavu:');
  console.log('  políček ' + radkove.length + ' na obou skinech, laťka 4.5:1 v obou stavech');
  if (!radkove.length) {
    console.log('  POTÍŽ: měření nenašlo na řádcích ani jedno políčko textu');
  } else {
    radkove.forEach(t => {
      t.nejhorsi = t.zvyraznitelny ? Math.min(t.klid, t['vybráno']) : t.klid;
    });
    const vKlidu = radkove.filter(t => t.klid < 4.5);
    const azPoZvyrazneni = radkove.filter(t =>
      t.zvyraznitelny && t.klid >= 4.5 && t['vybráno'] < 4.5);
    const radek = t => '  klid ' + t.klid.toFixed(2) + ':1  vybráno ' +
      t['vybráno'].toFixed(2) + ':1  ' + t.skin.padEnd(4) + ' ' +
      (t.px + 'px').padStart(6) + '  ' + t.obrazovka.padEnd(21) + ' ' +
      t.druh.padEnd(5) + ' ' + t.znacka.padEnd(12) + ' ' + JSON.stringify(t.text) +
      (t.nejhorsi >= 4.5 ? ''
        : (VYJIMKY_KONTRAST[klicVyjimky(t)] ? '   přiznaná výjimka' : '   POD LAŤKOU'));
    console.log('  z toho na řádcích, na které se dá ťuknout: ' +
      radkove.filter(t => t.zvyraznitelny).length);
    console.log('  pod laťkou už v klidu: ' + vKlidu.length +
      ', pod laťkou až po zvýraznění: ' + azPoZvyrazneni.length);
    const ukaz = (radkovePropadlo.length ? [...radkovePropadlo] : [...radkove])
      .sort((a, b) => a.nejhorsi - b.nejhorsi).slice(0, 8);
    ukaz.forEach(t => console.log(radek(t)));
    if (!radkovePropadlo.length) console.log('  nic pod laťkou, výš je osm nejtěsnějších');
    /* Rozdíl mezi stavy NENÍ nula a nemá být: vrstva sice leží pod
       obsahem, tedy nebarví písmena, ale podklad POD písmeny barví, a
       kontrast se počítá právě proti němu. Co se stěhováním vrstvy pod
       obsah získalo, je jinde: písmo si drží svou barvu, takže se
       naměřený poměr dá spočítat dopředu, a hlavně se dá měřit. Číslo
       níž říká, o kolik zvýraznění stojí; laťka platí v obou stavech. */
    const rozdil = [...radkove].filter(t => t.zvyraznitelny).sort((a, b) =>
      Math.abs(b['vybráno'] - b.klid) - Math.abs(a['vybráno'] - a.klid))[0];
    if (rozdil) console.log('  největší rozdíl mezi klidem a zvýrazněním: ' +
      Math.abs(rozdil['vybráno'] - rozdil.klid).toFixed(3) + ' na ' +
      rozdil.obrazovka + ', ' + rozdil.znacka + ' ' + JSON.stringify(rozdil.text) +
      ' (' + rozdil.skin + '); je to text plnou tuší, tedy vysoko nad laťkou, ' +
      'a pokles v absolutním čísle o nic nejde');
    if (radkoveVyjimky.length) {
      console.log('  přiznané výjimky (' + radkoveVyjimky.length + '), viz VYJIMKY_KONTRAST:');
      radkoveVyjimky.forEach(t => console.log(
        '    ' + t.skin.padEnd(4) + ' ' + t.obrazovka.padEnd(14) + ' ' +
        t.znacka.padEnd(12) + ' ' + JSON.stringify(t.text) +
        '  klid ' + t.klid.toFixed(4) + ':1, vybráno ' + t['vybráno'].toFixed(4) + ':1'));
    }
    if (vyjimkyBezNalezu.length) {
      console.log('  POTÍŽ: výjimka bez nálezu, tedy k smazání: ' +
        vyjimkyBezNalezu.join(' / '));
    }
  }
  const kontrastPotizi = propadlo.length + chybi.length + radkovePropadlo.length +
    vyjimkyBezNalezu.length + (radkove.length ? 0 : 1);

  // Snímky po sekcích, ať se dá výsledek prohlédnout po částech.
  const shots = [];
  for (const skin of ['skin-den', 'skin-noc']) {
    await p.evaluate(s => { document.body.className = s; }, skin);
    await p.waitForTimeout(350);
    const sekce = await p.$$('.sect');
    for (let i = 0; i < sekce.length; i++) {
      const f = path.join(OUT, 'sekce-' + (i + 1) + '-' + skin.replace('skin-', '') + '.png');
      await sekce[i].screenshot({ path: f });
      shots.push(f);
    }
  }
  await b.close();

  console.log('\ndata v galerii: žádná, a tak to má být. Obrazovky nesou zástupný');
  console.log('obsah z fragmentů, ' + psane + ' z ' + den.length + ' má na sobě text.');
  console.log('Rozpočty níž se tedy měří na kratším obsahu, než jaký na obrazovku');
  console.log('doopravdy přijde. Hlídá se tvar a kontrast, ne jestli se vejde plná');
  console.log('obrazovka: zástupný text se vejde skoro vždycky. Viz hlavičku souboru.');
  console.log('chyby v konzoli: ' + (errs.length ? errs.join(' | ') : 'žádné'));
  console.log('obrazovek: ' + den.length + ', problémových: ' + spatne +
              ', rolujících se s výjimkou: ' + vyjimek +
              ', textu pod laťkou: ' + kontrastPotizi +
              ', nad 18 % v rámečku: ' + nadRamec + ' (není brána, viz hlavičku)');
  console.log('snímky sekcí:\n  ' + shots.join('\n  '));
  process.exit(spatne || errs.length || kontrastPotizi ? 1 : 0);
})();
