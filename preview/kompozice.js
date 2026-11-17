/* DESÁTÁ BRÁNA: kompozice a zarovnání. Deset pravidel z oddílu 7.2 zadání
   docs/29-appstore.md, měřených nad ŽIVOU sestavenou appkou.

   PROČ VZNIKLA

   Zadání to říká jednou větou (oddíl 7.3): "Pravidla 1, 3 a 7 odpovídají
   přímo na Davidovy dvě věty: 1 měří nalepenost, 3 měří zarovnání a 7
   měří, jestli obrazovka na stole nezůstává prázdná. ANI JEDNO Z NICH
   DNES ŽÁDNÁ Z DEVÍTI BRAN NEPOČÍTÁ." Devět bran repozitáře (build.py,
   check.js, projdi.js, stul.js, shoda.js, mezery.js, hunter/nasucho.js,
   tym/nasucho.js, ios/Papayai/nasucho.py) měří přetečení, elevaci,
   kontrast, shodu telefonu se stolem a díry mezi bloky. Kompozici, tedy
   poměry mezer, osy a hustotu, neměří žádná. Tahle je desátá.

   Davidova věta, na kterou to celé odpovídá, zní: "aby všechno bylo
   perfektně zarovnané a perfektní kompozici".

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) na třech šířkách,
   v obou vzhledech, projde všechny obrazovky přes window.Etalon.app.jdi()
   a na každé spočítá čtrnáct čísel deseti pravidel.

     402 na 874    iPhone 16 Pro, táž šířka jako v shoda.js a mezery.js
     1440 na 900   MacBook Pro 15 a běžný externí monitor
     1920 na 900   Full HD, nejběžnější stolní monitor vůbec

   Čtyřiatřicet obrazovek krát tři šířky krát dva vzhledy je 204 měření
   na běh, běh trvá zhruba 284 vteřin, přeměření rohatky dvěma běhy 568.
   Rejstřík se vynechává, sám o sobě říká, že je rozcestník náhledu a ne
   obrazovka appky.

   DLUH, KTERÝ ROHATKA Z 28. SRPNA POLKLA. PŘEČTI DŘÍV, NEŽ SI ŘEKNEŠ,
   ŽE JE VŠECHNO V POŘÁDKU.

   Rohatka se 28. srpna přeměřila, protože appka se mezitím legitimně
   změnila: vestavělo se připojení k LAutomation (čtyři obrazovky proto
   kreslí prázdný stav místo hlášky Nepřipojeno), přibyla obrazovka
   Privacy policy a app.css přestavěl bokovou dráhu. Přeměřením se ale
   do rohatky dostala i cena té přestavby a ta se tímhle odstavcem
   NEZAMETÁ.

   Dvě obrazovky mají pravidlo 10, tedy rozdíl levého a pravého okraje,
   výrazně horší než před přestavbou:

     Clients    1920    20,0  ->  339,2 bodu
     Proposals  1440    20,0  ->  211,7 bodu

   PŘÍČINA JE NALEZENÁ MĚŘENÍM, ne odhadem. V pracovním stromu na
   commitu, kde rohatka vznikla, měl Clients 20,0. Dnešní soubory se do
   něj vracely po jednom: etalon.css sám dal 16,0 (zlepšení),
   knihovna.css sám 20,0 (beze změny), app.css sám 343,2. Viník je
   app.css a jeho vlastní komentář tu cenu přiznává předem: boky, které
   stály nahoře vedle hlavičky a sahaly inkoustem k pravé hraně, teď
   stojí v pásu pod obsahem a nejpravější dráha zůstává na těch dvou
   obrazovkách holá.

   PROČ SE TO PŘESTO NEVRACÍ. Ta samá přestavba srazila největší svislou
   díru pod strop 72 bodů na VŠECH 34 obrazovkách obou stolních šířek,
   místo na patnácti a čtrnácti. Je to výměna dvou obrazovek za
   devětatřicet a je to výhra, dokud ty dvě někdo nespraví.

   CO BY TO SPRAVILO: aby se pás boků pod obsahem roztáhl přes všechny
   dráhy, když jich má míň, než kolik deska nabízí. Na Clients na 1920
   stojí čtyři boky v pěti drahách. Není to jednořádková oprava, drží to
   container queries a :has(), a proto se to nedělá na konci vlny.

   ROHATKA, NE TVRDÁ LAŤKA, A PROČ

   Devět z deseti pravidel dnes padá. Kdyby brána měřila proti cílové
   laťce, spadne první den na osmdesáti nálezech a někdo ji vypne. Drží
   proto ROHATKU: zapsaný dnešní stav, pod který se nesmí klesnout.
   Cílová laťka je u každého pravidla vypsaná vedle dnešního stavu, aby
   byla vidět vzdálenost, kterou se appka má dopracovat.

   NAMĚŘENO 27. SRPNA 2026, 102 dvojic obrazovka krát šířka, horší ze
   dvou běhů a horší ze dvou vzhledů:

     #   pravidlo      cílová laťka              dnes nejhůř      plní
     1   proximita     >= 1,0 s hranicí          0,4 Radar 402    69 z 93
                       >= 1,5 bez hranice
     2   žebřík        nula mimo 8/16/24/40/48/72  4 Promises 402 22 z 102
     3   osy           <= 5 os                    38 Home 1920    30 z 102
     3   téměř-osy     nula v pásmu 0,5 az 4,0     6 Runway 402   53 z 102
     4   číslice       100 procent tabulkových  61,5 GitHub 402   87 z 102
     5   velikosti     <= 6 velikostí písma        6 Home 402    102 z 102
     5   proklady      <= 6 prokladů               9 Deadlines 402 75 z 102
     5   rastr 4       nula prokladů mimo 4        4 Home 402      0 z 102
     6   dotyk         nula cílů pod laťkou        5 Radar 402    84 z 102
     7   hustota       12 az 55 procent okna     3,3 Inbox 1920   33 z 102
     8   rádius        <= 3 rádiusy                6 Cash 402     81 z 102
     9   stín          <= 5 receptů                4 Promises 402 102 z 102
    10   okraje        levý a pravý do 1 bodu  666,4 GitHub 1920  25 z 102
    10   díra          <= 72 bodů              392,1 Radar 1440   63 z 102

   Sedí to se zadáním, které v oddílu 7.3 tvrdí "Devět z deseti. Prochází
   jedině pravidlo 9": pravidlo 9 je jediné, které plní všech 102 měření.
   Pravidlo 5 má jednu ze tří půlek taky na 102, ale zbylé dvě padají,
   takže celé pravidlo neprochází.

   Proximita má 93 měření a ne 102, protože na devíti obrazovkách nejsou
   dvě sousední plochy, mezi kterými by se poměr dal změřit. Nezměřené
   pravidlo se nehlásí jako splněné, hlásí se jako nezměřené.

   VNITŘNÍ ODSAZENÍ SE MĚŘÍ K INKOUSTU, NE Z PADDING

   Tohle je jediná věc, na které celé pravidlo 1 stojí, a je to naměřené,
   ne opsané. U předních rozhraní i tady je padding na kartě NULA
   a odsazení nese vnořený obal:

     getComputedStyle(.q-karta).padding    0px
     vzdálenost hrany k prvnímu řádku      15 bodů

   Naměřeno na Clients na 402. Měřit padding by tedy vrátilo nulu tam,
   kde je opticky 15 bodů, a poměr by vyšel nekonečný na kartě, která je
   od sousedky 8 bodů. Měří se proto vzdálenost hrany plochy k nejbližšímu
   obdélníku textu nebo kresby uvnitř, přes Range.getClientRects().
   S ním vyjde Clients na 402 na 8 ku 15, tedy 0,5, a to je přesně číslo,
   které zadání v oddílu 7.3 uvádí jako nejhorší proximitu appky.

   ODSAZENÍ JE NEJMENŠÍ ZE ČTYŘ STRAN. Táž karta má nahoře 15 bodů, dole
   30; těch 30 není odsazení, to je zbytek po kratším obsahu a nikdo ho
   nenavrhl. S nejmenší stranou vychází číslo ze zadání, s největší 0,27.

   OŘEZ PŘEDKY, BEZ KTERÉHO SE MĚŘÍ CIZÍ OBRÁZEK

   getBoundingClientRect o ořezu předků neví. Vrátí polohu, kde by prvek
   byl, i když ho rodič se zavřenou zásuvkou dávno uřízl. Rámeček se proto
   ořezává každým předkem s overflow jiným než visible; vzor té funkce je
   v preview/check.js pod jménem orezano.

   Ořezává se i ROLOVACÍ plochou. Přes ohyb se pak dostane ROLOVÁNÍM, ne
   obcházením ořezu: plocha se projede po krocích o devadesáti procentech
   své výšky, nejvýš dvanáct kroků, a rámečky se z jednotlivých kroků
   slévají v souřadnicích obsahu plochy. Naměřeno: nejvíc kroků potřebuje
   jedna obrazovka pět.

   Ořez se ale nepočítá pro každý prvek zvlášť, jak to dělá mezery.js:
   querySelectorAll('*') vrací prvky v pořadí dokumentu, takže rodič
   přijde vždycky před dítětem a ořez se dá vést shora dolů jako běh.
   Řetěz předků se počítá jen jednou pro plochu a dál se dědí, takže na
   prvek připadne jedno volání getComputedStyle místo jednoho na každého
   jeho předka.

   ČEKÁNÍ NA KLID, NE NA HODINY, A TŘETÍ PODMÍNKA NAVÍC

   Appka má knihovnu Lenis (preview/app.js, oddíl Plynule), která na stole
   scrollTop dorovnává ještě několik snímků po přiřazení. Čeká se proto na
   klid: čtyři snímky beze změny, strop 240 snímků. Naměřeno: nejvíc
   snímků, které si jedna obrazovka vyžádala, bylo 23, tedy strop je
   desetinásobná rezerva a nikdy se ho nedosáhlo.

   Klid má TŘI podmínky, ne dvě, a ta třetí je naměřená:

     1. scrollTop se nehnul
     2. geometrie přímých dětí plochy se nehnula
     3. NEBĚŽÍ ŽÁDNÁ ANIMACE ANI PŘECHOD (document.getAnimations)

   Bez třetí podmínky se dva plné běhy nad týmž sestavením rozešly na
   3 dvojicích z 99, všechny tři na Runway: osy 18 proti 15 na 402, 11
   proti 17 na 1440, 14 proti 12 na 1920, k tomu téměř-osy 6 proti 3
   a hustota 21,0 proti 24,3 procenta. Příčina: appka rozjíždí příchod
   součástek HLUBOKO uvnitř (q-vyrostl na .q-chip, q-prijel-zdola na
   .q-alert, přechod width 0,3 s na .dil, transform 0,3 s na sloupci
   grafu), přičemž obal, který je drží, se přitom nehne o bod, takže
   podmínka 2 na ně nedosáhne. Rozjíždí je až rolování, kterým součástky
   připlouvají do výřezu; na nerolované obrazovce se sada os nehnula ani
   po devíti vteřinách, takže pevná doba by tu vadu nikdy nenašla.

   Nekonečná animace se z podmínky 3 vyjímá: ta nedoběhne nikdy a čekat
   na ni znamená vyčerpat strop snímků na každém kroku.

   Po té opravě vrátily TŘI po sobě jdoucí samostatné běhy nad Runway
   všech čtrnáct čísel na všech třech šířkách shodně.

   ROHATKA ZE DVOU BĚHŮ A JEDNA OBRAZOVKA, KTERÁ SE NEROZHODLA

   Rohatka se pořizuje ze DVOU běhů a po jednotlivých číslech se bere
   horší; totéž se dělá se dvěma vzhledy, takže každé číslo stojí na
   čtyřech měřeních. Po opravě klidu a po znovunačtení před každou
   obrazovkou zůstala nestálá jediná obrazovka, Runway, a NENÍ TO ŠUM
   MĚŘENÍ, JE TO ZÁVOD V APPCE.

   Runway se vykreslí ve dvou různých podobách podle toho, jak se sejde
   načtení. Změřeno šesti samostatnými načteními na 402, pokaždé nová
   stránka a nová data:

     pět načtení ze šesti   84 obdélníků textu
     jedno ze šesti         86 obdélníků textu

   Ty dva navíc jsou prázdný stav "No balance yet. Add one in Settings",
   který se jednou objeví a jindy ne. S ním se všechno pod ním posune
   o 43 bodů, takže osy vyjdou 18 místo 17, téměř-osy 6 místo 5
   a hustota 21,6 místo 21,0 procenta.

   Týchž 43 bodů je vidět i druhým způsobem: když se Runway navštíví
   několikrát v jednom sezení bez znovunačtení, blok div.graf naroste
   pokaždé přesně o 43 bodů a 68 znaků (výška plochy 1619, pak 1662, pak
   1705). Je to tentýž blok, který se místo překreslení připisuje.

   Nález patří majiteli Runway, ne téhle bráně; tady je zapsaný proto,
   aby ho nikdo nezaměnil za nestabilní měření a "neopravil" bránu.
   Čekáním se odstranit nedá, zkoušeno: prázdný stav zůstane stát
   i po 1500 ms, není to přechodný snímek, je to druhá podoba obrazovky.

   Bráně to skoro vadit nemůže: rohatka drží horší ze čtyř měření, takže
   aby si zapsala tu mírnější podobu, musela by ji potkat čtyřikrát za
   sebou, což je zhruba jednou ze šestnácti pořízení rohatky. Kdyby k tomu
   došlo, ohlásí brána zhoršení na Runway o jednu osu a jednu téměř-osu
   a přeměření rohatky ho srovná.

   DALŠÍ TŘI PASTI, VŠECHNY NAMĚŘENÉ V TOMHLE REPOZITÁŘI

   VLASOVÁ LINKA NENÍ BLOK. Rytá čára .rule.bleed je přímé dítě plochy
   jako každý blok, ale sahá přes celou desku, tedy začíná na jiném x než
   obsah. Dokud se počítala jako blok, měřila se vzdálenost mezi dvěma
   vlasy: mezery.js na tom hlásil na Settings díru 569,1 bodu v pásu, kde
   stálo sedm zásuvek. Vyřazuje se podle výšky, do dvou bodů.

   CÍL DOTYKU NENÍ KAŽDÝ PRVEK S KURZOREM. Na Kalendáři má span.kal-cislo
   14 na 12 bodů a kurzor pointer, ale jen zděděný: sedí uvnitř políčka
   dne span.q-den, které měří 50 na 52. Ťukne se do políčka, ne do
   číslice. Cílem je proto jen prvek, který nad sebou nemá jiný takový;
   bez té podmínky by se na Kalendáři na 402 počítalo 72 vnitřků ze 111
   prvků s kurzorem pointer. Kurzor je v podmínce vedle značek proto, že
   appka ťukací políčko dne dělá spanem bez role a bez třídy .klik.

   OSY SE NESMÍ VYŘADIT PŘÍLIŠ. Zkoušelo se počítat za mřížku každou
   nádobu se dvěma dětmi vedle sebe, ne jen grid a tabulku. Číslo tím
   spadlo na 0 az 3 osy na všech obrazovkách a téměř-osy na nulu všude,
   tedy pravidlo přestalo měřit cokoliv: v téhle appce má děti vedle sebe
   skoro každý řádek seznamu, ikona a text. Vyřazuje se proto jen
   skutečná mřížka a tabulka.

   DVĚ ČÍSLA, KTERÁ SEDÍ S JINOU BRANOU

   Pravidlo 10 měří díru stejnou definicí jako preview/mezery.js, a je to
   schválně: dvě nezávislé implementace nad týmž sestavením musí vrátit
   totéž, jinak se jedna z nich mýlí. Vrátily. Na všech čtyřech
   obrazovkách, na kterých se to ověřovalo, souhlasí do desetiny bodu:

     obrazovka   402     1440     1920
     Home        32,0    160,9    156,6
     Calendar    40,0    234,6    275,2
     Clients     33,0    102,7    175,3
     Radar       16,0    392,1      8,0

   Druhá shoda je přes docela jiný vzorec. mezery.js hlásí, že GitHub na
   1920 končí inkoustem na 58,1 procenta obsahové šířky plochy, tedy že
   za obsahem zůstává 1588 krát 0,419, což je 665,4 bodu. Tahle brána
   měří levý a pravý okraj zvlášť a jejich rozdíl na GitHub na 1920 vyšel
   666,4 bodu. Rozdíl jeden bod je levý okraj sám. Právě tohle číslo je
   Davidova věta "vsechno nahrnute doleva", vyjádřená pravidlem 10.

   CO SE NEMĚŘÍ, ABY SE DVĚ BRÁNY NEPTALY NA TOTÉŽ

   Přetečení a vodorovné využití plochy: mezery.js. Vodorovné přetečení
   dokumentu a body zlomu: stul.js. Kontrast a cíle dotyku v etalonu:
   check.js a projdi.js. Počet součástek, výška a barva mezi telefonem
   a stolem: shoda.js. Žebřík elevace: elevace.js, odkud si tahle brána
   bere pět receptů pro pravidlo 9, aby ten seznam nežil dvakrát.

   JAK SE POUŠTÍ

     node preview/kompozice.js              celá appka proti rohatce
     node preview/kompozice.js radar        jediná obrazovka
     KOMPOZICE_ZNOVU=1 node ...             přeměří rohatku ze dvou běhů
     KOMPOZICE_VYREZY=1 node ...            vysype výřezy k nálezům
     KOMPOZICE_VYREZY=vse node ...          vysype výřezy ke všem
     KOMPOZICE_VYREZY=/nejaka/cesta         totéž co 1, ale jinam

   Bez cesty se sype do ETALON_OUT, tedy tam, kam sypou check.js
   a projdi.js; do repozitáře se nesype nikdy.

   Brána vrací kód 1 při zhoršení proti rohatce nebo při chybě v konzoli.
   U každého nálezu vypíše obrazovku, šířku, pravidlo, číslo z rohatky
   a číslo dnešní, a u proximity, dotyku a žebříku i to, KDE se naměřilo:
   brána, která hlásí číslo a neumí ukázat, z čeho ho spočítala, se
   ověřuje draho (zadání, oddíl 8).

   TOLERANCE A PROČ PRÁVĚ TAKOVÁ

     počty       nula. Mezera mimo žebřík, rádius, recept stínu a cíl
                 dotyku jsou kusy, ne délky; nový kus je nález bez ohledu
                 na to, o kolik.
     osy         jedna osa. Jediná výjimka mezi počty, a je naměřená:
                 Runway a Main menu se načtou ve dvou podobách lišících se
                 právě o jednu osu, viz oddíl výš.
     proximita   0,05. Poměr se pohybuje kolem jedné, takže dvacetina je
                 pod rozlišením oka a nad zaokrouhlením rozvržení.
     číslice     0,5 procenta. Jedno políčko z dvou set.
     hustota     0,5 procenta. Měří se rastrem po dvou bodech, takže na
                 1920 na 900 je půl procenta 2160 buněk rastru.
     okraje      1,0 bodu. Laťka pravidla sama je jeden bod.
     díra        3 body. Nemá krýt šum, ten je nulový; má krýt
                 zaokrouhlení rozvržení, které se počítá v desetinách
                 bodu. Nejmenší mezera, kterou appka umí udělat, je 8
                 bodů, takže mezi desetinou a osmičkou jsou tři body
                 bezpečná dělicí čára.

   Hustota není "čím víc, tím líp", je to pásmo 12 az 55 procent, takže
   rohatka se u ní drží na VZDÁLENOSTI od pásma, ne na čísle samém.

   VZHLEDY

   Měří se oba a do rohatky jde horší z nich. Naměřeno: Den a Noc vracejí
   na všech 102 dvojicích táž čísla. Materiál mění barvu, ne kompozici,
   přesně jak to o svých 300 měřeních hlásí stul.js. Kdyby se rozešly,
   hlásí se to jménem obrazovky, protože to je nález sám o sobě.

   NA WEB TAHLE BRÁNA NESAHÁ. Je to měřicí skript vedle appky, ne její
   součást: preview/build.py skládá index.html z jmenovitého seznamu
   souborů (data.js, gh.js, ucet.js, sklad.js, zvuk.js, pohyb.js, qr.js,
   sablony.js, soucastky.js, kresba.js, tabulka.js, povel.js, moduly
   a app.js) a slepý glob má jen nad preview/moduly. Tenhle soubor se
   proto do žádného sestavení nedostane, stejně jako check.js, stul.js,
   projdi.js, mezery.js a dev.js. 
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

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const { ELEVACE } = require('./elevace.js');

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

const ZNOVU = !!process.env.KOMPOZICE_ZNOVU;
const VYREZY = process.env.KOMPOZICE_VYREZY || '';
const VSE = VYREZY === 'vse';
const KAM = (VYREZY && !VSE && VYREZY !== '1' && VYREZY !== 'ano')
  ? path.resolve(VYREZY)
  : (process.env.ETALON_OUT || '/tmp/etalon-dev');

const KLID_SNIMKU = 4;
const STROP_SNIMKU = 240;
const MAX_KROKU = 12;

const ZEBRIK = [8, 16, 24, 40, 48, 72];
const ZEBRIK_TOL = 0.5;
/* Odtud vzhůru se rádius nepovažuje za stupeň zaoblení, ale za tvar:
   appka píše plný kruh svými vlastními tokeny a --r-plny začíná na
   9999. Procento se s body porovnat nedá, a 50 z "50%" by se jinak
   bralo jako padesát bodů. */
const KRUH_OD = 100;

/* VÝJIMKA 24 BODŮ, POJMENOVANÁ PO RODINÁCH. Laťka pravidla 6 je 44
   bodů a to je doslovná citace Apple (buttons: "As a general rule, a
   button needs a hit region of at least 44x44 pt"). Výjimka 24 x 24 není
   Appleho, je to WCAG 2.2 AA, kritérium 2.5.8, a smí se používat jen tam,
   kde Apple o velikosti neříče, tedy u textových odkazů a popisků.

   Tento seznam je ten zápis jmenovitě. Dřív se výjimka nevedla a
   propadla každému novému rodinnému případu, který přišel do kaskády
   později; teď je to jméno v kódu, ne slib v komentáři. Rodiny, které
   Apple 44 vyžaduje výslovně, výjimku nedostávají, a to u všech
   sedmi, ne jen u tlačítka. */
const RODINY_BEZ_VYJIMKY_24 =
  '.q-btn, .q-fab, .q-segment, .q-tab, .q-vypinac, .q-zatrzitko, .q-radio';

/* Deset pravidel. `smer` je -1, když je horší menší číslo, +1, když větší.
   `latka` je cílová laťka ze zadání, `tol` je tolerance rohatky. */
const PRAVIDLA = [
  { k: 'prox',   c: 1,  jm: 'proximita',  hl: 'prox', smer: -1, tol: 0.05, latka: '>= 1,0 s hranicí, >= 1,5 bez' },
  { k: 'zebrik', c: 2,  jm: 'žebřík',     hl: 'zebr', smer: 1,  tol: 0,    latka: 'nula mezer mimo 8/16/24/40/48/72' },
  /* Osy a téměř-osy mají toleranci 1, ne 0 jako ostatní počty. Není to
     shovívavost, je to naměřená nestálost VYKRESLENÍ: Runway a Main menu
     se načtou ve dvou různých podobách (viz hlavička, oddíl o Runway)
     a rozdíl mezi nimi je právě jedna osa. S nulovou tolerancí by brána
     hlásila planý nález pokaždé, když si rohatka zapsala tu mírnější
     podobu, a brána, která křičí bez příčiny, se vypne. */
  { k: 'osy',    c: 3,  jm: 'osy',        hl: 'osy',  smer: 1,  tol: 1,    latka: '<= 5 os' },
  { k: 'temer',  c: 3,  jm: 'téměř-osy',  hl: 'tem',  smer: 1,  tol: 1,    latka: 'nula téměř-os 0,5 az 4,0 bodu' },
  { k: 'cislic', c: 4,  jm: 'číslice',    hl: 'cifr', smer: -1, tol: 0.5,  latka: '100 procent tabulkových' },
  { k: 'pisem',  c: 5,  jm: 'velikostí',  hl: 'pism', smer: 1,  tol: 0,    latka: '<= 6 velikostí písma' },
  { k: 'prokl',  c: 5,  jm: 'prokladů',   hl: 'prkl', smer: 1,  tol: 0,    latka: '<= 6 prokladů' },
  { k: 'mimo4',  c: 5,  jm: 'mimo rastr', hl: 'r4',   smer: 1,  tol: 0,    latka: 'nula prokladů mimo násobek 4' },
  { k: 'dotyk',  c: 6,  jm: 'dotyk',      hl: 'dot',  smer: 1,  tol: 0,    latka: 'nula cílů pod 44; 24 x 24 jen textový odkaz nebo popisek, ne .q-btn, .q-fab, .q-segment, .q-tab, .q-vypinac, .q-zatrzitko ani .q-radio' },
  { k: 'hust',   c: 7,  jm: 'hustota',    hl: 'hust', smer: 0,  tol: 0.5,  latka: '12 az 55 procent okna' },
  { k: 'radiu',  c: 8,  jm: 'rádius',     hl: 'rad',  smer: 1,  tol: 0,    latka: '<= 3 rádiusy' },
  { k: 'stinu',  c: 9,  jm: 'stín',       hl: 'stin', smer: 1,  tol: 0,    latka: '<= 5 receptů ze žebříku elevace' },
  { k: 'okraj',  c: 10, jm: 'okraje',     hl: 'okr',  smer: 1,  tol: 1.0,  latka: 'levý a pravý okraj do 1 bodu' },
  { k: 'dira',   c: 10, jm: 'díra',       hl: 'dira', smer: 1,  tol: 3.0,  latka: 'největší díra <= 72 bodů' }
];
const HUST_DOLE = 12, HUST_NAHORE = 55;

/* Původní zápis z 25. září 2026 (9b382c0), jeden řádek:
   GitHub connection, pole stin, 3 na 4. Důvod není vada, ale odstranění
   demo identity. Dopad seznamu lidí je, že seznam bez přihlášeného
   účtu je prázdný, a obrazovka Připojení na něj kreslí .neu-card-well
   "No members yet" místo .neu-card s lidmi (73-pripojeni.js,
   lgClenoveHtml). To je jiná součástka, tedy jeden recept stínu navíc.
   Dokud existovala výchozí trojice Max, David, Oliver, té větve se
   nikdo nedostal. Přepsána byla celá tabulka nástrojem, ne dopsána;
   vedle tohoto řádku se posunuly i některé výšky ploch, což je
   důsledek kratšího seznamu lidí, ne nový stín. */
/* ROHATKA PŘEPSANÁ NA SLOUČENÉM STROMU, KOMPOZICE_ZNOVU=1, dva běhy.
   Ten zápis z 25. září je starší, než se větev automatizace-final
   sloučila do mainu, a proto nesedal na pět obrazovek automatizace a na
   Settings. Rozdíl není vada, je to změna geometrie, kterou s sebou
   sloučení přineslo:

   * automation-leads, -sends, -accounts, -replies a automation přišly z
     větve automatizace-final, spolu s 96-lautomation.js a
     96b-automation-management.js. Kreslí víc řádků, tím víc textu,
     tím víc stínových receptů, víc os a hustší obsah. Některé hodnoty
     přitom spadly, třeba okraj na Sends 402 z 12,2 na 17 a hustota na
     Replies na všech třech šířkách.
   * nastaveni se změnil proto, že sloučení sáhlo i na
     preview/screens/13-nastaveni.html.

   Cíle dotyku nebyly přebaselineovány, byly opraveny. Native checkbox v
   96b-automation-management.js měl v prohlížeči 13 x 13 bodů, tedy pod
   výjimkou 24 x 24, kterou brana sama měří podle WCAG 2.2 AA 2.5.8.
   Dostal 44 x 44 podle dolní laťky pro dotykové cíle v
   docs/apple-design.md, třída .q-vlucick-cil v preview/knihovna.css,
   omezená jen na těchto pět kusů. Sloupec dot zůstal na nule a není
   zvýšená žádná tolerance.

   Přepsána byla celá tabulka nástrojem, ne dopsána. Tři obrazovky mimo
   sloučení se při tom nezměnily a jejich staré hodnoty jsou vráceny:
   prehled (hust 18 proti 18,1), kasa (hust 17,2 proti 17,3, 11,1 proti
   11,2, 8,3 proti 8,4) a zapis (osy 6 proti 5, tam je to zlepšení).
   Rozdíly jsou řádově desetiny a do sloučení nesoučí, takže se nechaly
   být, jak byly. */
/* ==== ROHATKA, ZAČÁTEK. Píše ji KOMPOZICE_ZNOVU=1, ručně se do ní nesahá. ====
   Klíč je obrazovka, hodnota tři pole v pořadí šířek 402, 1440, 1920.
   Pole je čtrnáct čísel v tomhle pořadí:
   prox zebr osy tem cifr pism prkl r4 dot hust rad stin okr dira
   Bere se horší ze dvou běhů a horší ze dvou skinů. */
const ROHATKA = {
  "uvod": [[null, 0, 2, 0, 100, 4, 4, 3, 0, 24.3, 2, 0, 8.3, 24], [null, 0, 2, 0, 100, 4, 4, 3, 0, 8.5, 2, 0, 50.7, 24], [null, 0, 2, 0, 100, 4, 4, 3, 0, 6.4, 2, 0, 46.5, 24]],
  "prehled": [[0.6, 0, 1, 0, 100, 6, 8, 5, 0, 16.1, 2, 0, 5.2, 24], [0.6, 1, 1, 0, 100, 8, 12, 6, 0, 11.1, 3, 0, 16, 24], [0.6, 1, 1, 0, 100, 8, 12, 6, 0, 8.3, 3, 0, 16, 24]],
  "nabidka": [[0.5, 0, 2, 0, 100, 5, 7, 4, 0, 20.8, 3, 0, 12.8, 16], [0.6, 0, 1, 0, 100, 5, 7, 4, 0, 14.3, 3, 0, 25, 24], [0.6, 0, 1, 0, 100, 5, 7, 4, 0, 13, 3, 0, 25, 24]],
  "zakazky": [[null, 0, 1, 0, 100, 5, 7, 5, 0, 18.4, 1, 0, 0.7, 24], [null, 0, 1, 0, 100, 5, 7, 5, 0, 9.7, 1, 0, 33, 24], [null, 0, 1, 0, 100, 5, 7, 5, 0, 7.4, 1, 0, 33, 24]],
  "zakazka": [[0.6, 0, 1, 0, 100, 6, 9, 7, 0, 21.1, 3, 0, 17, 24], [0.6, 0, 1, 0, 100, 6, 9, 7, 0, 16.6, 3, 0, 17, 24], [0.6, 0, 1, 0, 100, 6, 9, 7, 0, 14.9, 3, 0, 17, 24]],
  "nova": [[1.1, 0, 1, 0, 100, 5, 6, 5, 0, 31.8, 3, 0, 25, 24], [0.6, 0, 1, 0, 100, 5, 8, 5, 0, 16.3, 3, 0, 34, 24], [0.6, 0, 1, 0, 100, 5, 8, 5, 0, 14.6, 3, 0, 34, 24]],
  "vyhled": [[null, 0, 2, 0, 100, 6, 10, 6, 0, 29.7, 2, 0, 27.9, 24], [null, 1, 1, 0, 100, 8, 12, 7, 0, 20.4, 3, 0, 27.2, 24], [null, 1, 1, 0, 100, 8, 13, 7, 0, 17.2, 3, 0, 0, 24]],
  "kasa": [[1.3, 0, 1, 0, 100, 6, 8, 5, 0, 20.5, 2, 0, 38.4, 24], [1.3, 1, 1, 0, 100, 8, 15, 9, 0, 23.6, 2, 0, 10, 24], [1.3, 1, 1, 0, 100, 8, 15, 9, 0, 20.6, 2, 0, 10, 24]],
  "zapis": [[null, 0, 1, 0, 100, 6, 8, 5, 0, 14.9, 2, 0, 28.4, 24], [0.6, 1, 1, 0, 100, 8, 12, 7, 0, 16.7, 3, 0, 16, 24], [0.6, 1, 1, 0, 100, 8, 12, 7, 0, 14.6, 3, 0, 16, 24]],
  "hromadka": [[null, 0, 1, 0, 100, 6, 8, 5, 0, 12.9, 2, 0, 14, 24], [0.5, 1, 1, 0, 100, 7, 10, 6, 0, 8.7, 2, 0, 16, 24], [0.5, 1, 1, 0, 100, 7, 10, 6, 0, 6.7, 2, 0, 16, 24]],
  "hledani": [[1.5, 0, 1, 0, 100, 6, 9, 4, 0, 18.3, 3, 1, 17, 24], [0.5, 1, 1, 0, 100, 7, 10, 5, 0, 8.2, 3, 1, 16, 24], [0.5, 1, 1, 0, 100, 7, 10, 5, 0, 6.2, 3, 1, 16, 24]],
  "knihovna": [[0.6, 0, 1, 0, 100, 6, 8, 5, 0, 14.5, 2, 0, 11.8, 24], [0.6, 0, 4, 0, 100, 7, 10, 5, 0, 7.9, 2, 0, 16, 24], [0.6, 0, 4, 0, 100, 7, 10, 5, 0, 5.9, 2, 0, 16, 24]],
  "klienti": [[0.6, 0, 1, 0, 42.9, 5, 7, 6, 0, 21.8, 3, 0, 13.4, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 17.5, 4, 0, 16, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 15.6, 4, 0, 16, 24]],
  "klient": [[0.6, 0, 1, 0, 42.9, 5, 7, 6, 0, 21.8, 3, 0, 13.4, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 17.5, 4, 0, 16, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 15.6, 4, 0, 16, 24]],
  "nabidky": [[0.6, 0, 5, 0, 100, 6, 9, 6, 0, 15.2, 3, 0, 9, 24], [0.6, 0, 5, 0, 100, 6, 9, 6, 0, 6.5, 3, 0, 9, 40], [0.6, 0, 5, 0, 100, 6, 9, 6, 0, 4.9, 3, 0, 9, 40]],
  "sliby": [[0.6, 0, 2, 0, 100, 6, 9, 5, 0, 13.6, 2, 0, 46.5, 24], [0.6, 0, 3, 0, 100, 6, 9, 5, 0, 5.9, 2, 0, 25, 40], [0.6, 0, 3, 0, 100, 6, 9, 5, 0, 4.5, 2, 0, 25, 40]],
  "terminy": [[0.6, 1, 2, 0, 100, 6, 8, 5, 0, 13.1, 3, 0, 0, 16], [0.6, 1, 5, 0, 100, 6, 8, 5, 0, 10.9, 3, 0, 47, 24], [0.6, 1, 5, 0, 100, 6, 8, 5, 0, 8.2, 3, 0, 47, 24]],
  "kalendar": [[0.9, 1, 1, 0, 100, 4, 6, 4, 0, 11.7, 2, 0, 11.4, 24], [0.9, 1, 1, 0, 100, 4, 6, 4, 0, 5.4, 2, 0, 16, 24], [0.9, 1, 1, 0, 100, 4, 6, 4, 0, 4, 2, 0, 16, 24]],
  "seo": [[0.6, 0, 2, 0, 100, 3, 4, 2, 0, 11.6, 2, 0, 30.2, 24], [0.6, 0, 2, 0, 100, 3, 4, 2, 0, 5, 2, 0, 420.3, 24], [0.6, 0, 2, 0, 100, 3, 4, 2, 0, 3.8, 2, 0, 580.3, 24]],
  "radar": [[0.4, 0, 3, 0, 100, 4, 7, 4, 0, 17.2, 4, 1, 24.9, 24], [0.3, 0, 3, 0, 100, 4, 7, 4, 0, 6.2, 4, 1, 32.9, 24], [0.3, 0, 3, 0, 100, 4, 7, 4, 0, 4.6, 4, 1, 32.9, 24]],
  "outreach": [[null, 0, 1, 0, 100, 3, 3, 2, 0, 10.3, 2, 0, 20, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 4.7, 2, 0, 409, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 3.5, 2, 0, 569, 24]],
  "automation-leads": [[null, 0, 1, 0, 100, 3, 3, 2, 0, 10.7, 2, 0, 4, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 4.8, 2, 0, 397.8, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 3.6, 2, 0, 557.8, 24]],
  "automation-sends": [[null, 0, 1, 0, 100, 3, 3, 2, 0, 9, 2, 0, 7.9, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 4.3, 2, 0, 515.7, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 3.2, 2, 0, 675.7, 24]],
  "automation-accounts": [[null, 0, 1, 0, 100, 3, 3, 2, 0, 9.9, 2, 0, 25, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 4.6, 2, 0, 469.3, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 3.4, 2, 0, 629.3, 24]],
  "automation-replies": [[null, 0, 1, 0, 100, 3, 3, 2, 0, 9.5, 2, 0, 17.4, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 4.5, 2, 0, 513.6, 24], [null, 0, 1, 0, 100, 3, 3, 2, 0, 3.4, 2, 0, 673.6, 24]],
  "automation": [[null, 1, 3, 0, 100, 4, 6, 4, 0, 8.4, 2, 0, 13.6, 24], [null, 1, 5, 0, 100, 4, 6, 4, 0, 4.1, 2, 0, 574, 24], [null, 1, 5, 0, 100, 4, 6, 4, 0, 3.1, 2, 0, 894, 24]],
  "board": [[3.3, 0, 3, 0, 100, 4, 5, 3, 0, 17.8, 3, 0, 14.4, 24], [3.3, 0, 3, 0, 100, 4, 5, 3, 0, 9.3, 3, 0, 25, 24], [3.3, 0, 3, 0, 100, 4, 5, 3, 0, 7.8, 3, 0, 25, 24]],
  "report": [[null, 0, 1, 0, 100, 6, 9, 6, 0, 16.9, 2, 0, 5.3, 24], [8.2, 1, 1, 0, 100, 7, 11, 7, 0, 28.1, 2, 0, 32, 24], [8.2, 1, 1, 0, 100, 7, 10, 7, 0, 29.3, 2, 0, 32, 24]],
  "ukony": [[0.9, 0, 4, 0, 100, 4, 6, 3, 0, 13, 3, 0, 48.5, 24], [0.6, 0, 4, 0, 100, 4, 6, 3, 0, 6, 3, 0, 56.5, 24], [0.6, 0, 4, 0, 100, 4, 6, 3, 0, 4.5, 3, 0, 56.5, 24]],
  "github": [[null, 1, 3, 0, 100, 5, 7, 4, 0, 11.7, 3, 0, 23.9, 24], [null, 1, 3, 0, 100, 5, 7, 4, 0, 5.1, 3, 0, 425.7, 24], [null, 1, 3, 0, 100, 5, 7, 4, 0, 3.9, 3, 0, 745.7, 24]],
  "pripojeni": [[null, 0, 2, 0, 100, 3, 5, 3, 0, 13, 2, 0, 17, 24], [null, 0, 2, 0, 100, 3, 5, 3, 0, 5.4, 2, 0, 25, 24], [null, 0, 2, 0, 100, 3, 5, 3, 0, 4.1, 2, 0, 25, 24]],
  "prihlaseni": [[1.3, 0, 3, 0, 100, 3, 5, 3, 0, 17.5, 2, 0, 17, 24], [1.3, 0, 3, 0, 100, 3, 5, 3, 0, 11.5, 2, 0, 25, 24], [1.3, 0, 3, 0, 100, 3, 5, 3, 0, 10.2, 2, 0, 25, 24]],
  "data": [[0.9, 1, 6, 0, 100, 4, 8, 5, 0, 21.4, 2, 0, 17, 24], [0.6, 1, 5, 0, 100, 4, 8, 5, 0, 7.9, 2, 0, 25, 24], [0.6, 1, 5, 0, 100, 4, 8, 5, 0, 5.9, 2, 0, 25, 24]],
  "nastaveni": [[0.9, 0, 4, 0, 100, 4, 7, 5, 0, 33.5, 2, 0, 17, 24], [0.6, 0, 3, 0, 100, 4, 8, 5, 0, 20.7, 2, 0, 18.6, 24], [0.6, 0, 3, 0, 100, 4, 8, 5, 0, 18.7, 2, 0, 18.6, 24]],
  "soukromi": [[0.9, 0, 3, 0, 100, 3, 4, 2, 0, 23.3, 2, 0, 23.7, 24], [0.6, 0, 3, 0, 100, 3, 4, 2, 0, 8.3, 2, 0, 28.8, 24], [0.6, 0, 3, 0, 100, 3, 4, 2, 0, 6.2, 2, 0, 178, 24]],
  "cashflow": [[null, 0, 1, 0, 100, 6, 8, 5, 0, 23.1, 2, 0, 7, 24], [null, 1, 1, 0, 100, 8, 13, 7, 0, 18.7, 3, 0, 0, 24], [null, 1, 1, 0, 100, 8, 14, 8, 0, 15.7, 3, 0, 0, 24]],
  "pipeline": [[0.5, 0, 5, 0, 40, 4, 5, 5, 0, 15.7, 2, 0, 0.9, 8], [0.6, 0, 19, 0, 100, 5, 6, 5, 0, 14.4, 2, 0, 17, 24], [0.5, 0, 26, 0, 100, 5, 6, 5, 0, 12.4, 2, 0, 17, 24]],
  "klient-plus": [[0.6, 0, 1, 0, 42.9, 5, 7, 6, 0, 21.8, 3, 0, 13.4, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 17.5, 4, 0, 16, 24], [0.6, 0, 1, 0, 63.6, 7, 12, 8, 0, 15.6, 4, 0, 16, 24]],
  "provoz": [[1.3, 1, 3, 0, 100, 5, 8, 4, 0, 28.2, 4, 1, 1.5, 280], [1.3, 1, 3, 0, 100, 5, 8, 4, 0, 9.5, 4, 1, 440, 280], [1.3, 1, 3, 0, 100, 5, 8, 4, 0, 7.1, 4, 1, 600, 280]],
  "dokumenty": [[6, 0, 3, 0, 100, 6, 8, 6, 0, 22.4, 2, 0, 25, 24], [0.6, 0, 3, 0, 100, 6, 8, 6, 0, 12, 2, 0, 25, 24], [0.6, 0, 3, 0, 100, 6, 8, 6, 0, 10.1, 2, 0, 25, 24]],
  "ridic": [[null, 0, 2, 0, 100, 4, 5, 2, 0, 13, 1, 0, 29.7, 0], [null, 0, 6, 0, 100, 5, 8, 2, 0, 15.3, 2, 0, 133.5, 0], [null, 0, 7, 0, 100, 5, 8, 2, 0, 11.5, 2, 0, 230.6, 0]],
};
/* ==== ROHATKA, KONEC ==== */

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

/** Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout na nic
    z Node a všechno si nese ve vstupu. Asynchronní schválně: rolování
    a čekání na klid musí proběhnout uvnitř stránky. */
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
  const zaokr = x => Math.round(x * 10) / 10;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  /* Klid, ne pevná doba. Appka má Lenis (preview/app.js, oddíl Plynule,
     autoRaf), který scrollTop dorovnává ještě několik snímků po přiřazení,
     a příchod obrazovky má vlastní dojezd. Čeká se na čtyři snímky, ve
     kterých se nehnul scrollTop ani geometrie přímých dětí plochy. */
  const podpisGeometrie = () => {
    const d = [...stage.children, ...stage.querySelectorAll(':scope > .console-layout > .console-main > *, :scope > .console-layout > .console-aside > *')];
    return d.length + '|' + d.map(e => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return Math.round(r.left) + ',' + Math.round(r.top) + ',' +
        Math.round(r.width) + ',' + Math.round(r.height) + ',' +
        (s.display === 'none' ? 0 : 1) + ',' + Math.round(parseFloat(s.opacity) * 100);
    }).join(';');
  };

  /* Běžící animace a přechody. Podpis geometrie výš hlídá jen přímé děti
     plochy, a to nestačí: appka rozjíždí příchod součástek hluboko uvnitř
     (q-vyrostl na .q-chip, q-prijel-zdola na .q-alert, prazdno-dosedlo,
     přechod width 0,3 s na .dil a transform 0,3 s na sloupci grafu),
     přičemž obal, který je drží, se přitom nehne o bod.

     NAMĚŘENO, PROČ TO TADY JE. Bez téhle podmínky se dva plné běhy nad
     týmž sestavením rozešly na 3 dvojicích z 99, všechny tři na Runway:
     osy 18 proti 15 na 402, 11 proti 17 na 1440, 14 proti 12 na 1920,
     k tomu téměř-osy 6 proti 3 a hustota 21,0 proti 24,3 procenta. Nebyl
     to rozptyl měření, byly to dva různé okamžiky téže animace. Na
     nerolované obrazovce se přitom sada os nehnula ani po devíti
     vteřinách, takže pevná doba by tu vadu nenašla: rozjíždí ji až
     rolování, kterým součástky připlouvají do výřezu.

     Nekonečná animace se vyjímá. Ta nedoběhne nikdy a čekat na ni znamená
     vyčerpat strop snímků na každém kroku. */
  const beziciAnimace = () => {
    if (!document.getAnimations) return 0;
    return document.getAnimations().filter(a => {
      /* Bere se i 'pending', nejen 'running'. Animace, která je teprve
         zařazená a ještě se nerozjela, hlásí pending, takže by měření
         proklouzlo těsně PŘED jejím začátkem a naměřilo stav, který za
         dva snímky neplatí. Naměřeno na Runway na 402: jen s 'running'
         vracel jeden běh ze čtyř osy 18 a téměř-osy 6 místo 17 a 5,
         a hustotu 21,6 místo 21,0. */
      if (a.playState !== 'running' && a.playState !== 'pending') return false;
      /* Animace na ROLOVACÍ OSE se taky vyjímá, a to je oprava, ne
         ozdoba. Linka průběhu čtení (.q-prubeh-cteni, pohyb.css:2610,
         animation-timeline: scroll(nearest)) není animace s dobou, je
         to poloha papíru: playState zůstane 'running', dokud plocha
         roluje, a nedoběhne nikdy. Naměřeno na sestavené appce na 402
         na 874: Soukromí má 4 animace, z toho 1 na rolovací ose
         a v running, takže beziciAnimace() tam vracela 1 pořád
         dokola a klid() spálila celý strop 240 snímků (zhruba 4 s)
         na každém kroku měření, aby stejně změřila stav "v pohybu".
         Report a Knihovna mají takových animací 0. Poznávací znamení
         je vlastní časová osa: a.timeline !== document.timeline,
         stejná podmínka jako v preview/projdi.js u DOTYKOVE_MERENI,
         kde tatáž linka bránu zasekávala na 30 minut. */
      if (a.timeline && a.timeline !== document.timeline) return false;
      const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : null;
      return !(t && t.iterations === Infinity);
    }).length;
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
      if (Math.abs(ted - minule) < 0.5 && tedTvar === tvar && !beziciAnimace()) {
        stejnych++;
        if (stejnych >= vstup.klid) break;
      } else stejnych = 0;
      minule = ted;
      tvar = tedTvar;
    }
    return snimku;
  }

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

  /* ZEM NENÍ KRESBA, JE TO PODLAHA. canvas.q-zem-paprsky (vlna 15,
     Kokonut UI beams-background.tsx 1.0.0) sází build.py jako PRVNÍ
     DÍTĚ .screen a leží na z-index -1 pod vším v toku, přes celou
     obrazovku. Hustota níž počítá canvas mezi kresby, takže by plátno
     1440 na 900 samo o sobě zabralo celý rastr a hustota by na každé
     obrazovce vyskočila na 100 procent, ať je na ní cokoli. Dnes je
     plátno hidden (změřeno na sestavené appce: 36 pláten, z toho 35
     hidden a jedno viditelné, a to je ukázka ve vzorníku Knihovny),
     takže je to stráž pro den, kdy je kokonut.js rozsvítí; ukázka ve
     vzorníku není přímé dítě .screen, takže se dál počítá jako kresba,
     protože tam plátno opravdu předmětem je. */
  const zem = el => el.classList.contains('q-zem-paprsky') &&
    !!el.parentElement && el.parentElement.classList.contains('screen');

  /* Ořez předky, vzor preview/check.js, funkce orezano.
     getBoundingClientRect o ořezu předků neví: vrátí polohu, kde by prvek
     byl, i když ho rodič se zavřenou zásuvkou dávno uřízl. Ořezává se
     každým předkem s overflow jiným než visible, tedy i rolovací plochou.
     Přes ohyb se pak dostane ROLOVÁNÍM, ne obcházením ořezu.

     Tady se ale ořez nepočítá pro každý prvek zvlášť, jak to dělá
     mezery.js: querySelectorAll('*') vrací prvky v pořadí dokumentu,
     takže rodič přijde vždycky před dítětem a ořez se dá vést shora dolů
     jako běh. Řetěz se proto počítá jen jednou pro plochu a dál se dědí.
     Na Knihovně, kde je prvků nejvíc, to je rozdíl mezi jedním voláním
     getComputedStyle na prvek a jedním na každého jeho předka. */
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
  const prunik = (a, b) => ({
    l: Math.max(a.l, b.l), t: Math.max(a.t, b.t),
    r: Math.min(a.r, b.r), b: Math.min(a.b, b.b)
  });
  const zRectu = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  const zivy = q => (q.r - q.l) > 0.5 && (q.b - q.t) > 0.5;

  /* Neviditelný stín není elevace. Vzor a důvod: preview/elevace.js,
     funkce neviditelny. Appka vypíná povrch tak, že tokeny stínů nastaví
     na transparent, a geometrie stínu přitom zůstane. */
  const neviditelny = t => {
    const barvy = String(t).match(/rgba?\([^)]*\)/g) || [];
    return barvy.length > 0 && barvy.every(c => {
      const m = c.match(/[\d.]+/g);
      return m && m.length > 3 && Number(m[3]) === 0;
    });
  };
  const kryci = c => {
    const m = String(c).match(/[\d.]+/g);
    if (!m) return 0;
    return m.length > 3 ? Number(m[3]) : 1;
  };

  /* Prstenec, tedy stín bez posunu a bez rozostření s kladným rozsahem.
     Je to NAKRESLENÁ HRANICE, i když to není border: karta appky
     (.q-karta) má border nula a hranici nese stín 0 0 0 1px. Pravidlo 1
     má pro plochu s hranicí nižší laťku (Apple 12 proti 24 bodům), takže
     tenhle rozdíl mění výsledek a nesmí se propást. */
  const maPrstenec = stin => {
    if (!stin || stin === 'none') return false;
    return String(stin).split(/,(?![^(]*\))/).some(v => {
      if (kryci((v.match(/rgba?\([^)]*\)/) || [''])[0]) === 0) return false;
      const c = v.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g);
      if (!c || c.length < 4) return false;
      const n = c.map(parseFloat);
      return Math.abs(n[0]) < 0.5 && Math.abs(n[1]) < 0.5 && n[2] < 0.5 && n[3] >= 0.5;
    });
  };

  const cislo = t => {
    const s = t.trim();
    if (!s || s.length > 24) return false;
    if (!/\d/.test(s)) return false;
    // Písmen nejvýš tři, aby prošlo "12 h", "1 200 Kč" nebo "8 ks",
    // a neprošla věta s letopočtem. Měřítko je políčko, ne odstavec.
    return (s.match(/\p{L}/gu) || []).length <= 3;
  };

  const tabulkove = s => /tabular-nums/.test(s.fontVariantNumeric || '') ||
    /["']tnum["']\s*(1|on)?/.test(s.fontFeatureSettings || '');

  const styl = getComputedStyle(stage);
  const padL = parseFloat(styl.paddingLeft) || 0;
  const padR = parseFloat(styl.paddingRight) || 0;
  const obsahW = Math.max(1, stage.clientWidth - padL - padR);

  /* SEZNAM PRVKŮ SE POŘIZUJE AŽ PO PRVNÍM KLIDU. Příchod obrazovky jede
     přes průhlednost (pohyb.css), takže blok, který se zrovna prolíná, má
     opacity 0 a videt() ho zahodí. Naměřeno v mezery.js: bez tohohle
     pořadí vracelo GitHub connection na 1440 běh od běhu 199,6 nebo
     375,7 bodu. */
  stage.scrollTop = 0;
  let snimku = await klid();

  const zaznamy = new Map();
  const inkousty = [];
  /* TOTOŽNOST KUSU INKOUSTU. krokMereni() běží v každém kroku rolování
     znovu a týž prvek, který je vidět ve dvou krocích, se do `inkousty`
     dostane dvakrát. Souřadnice jsou obsahové, takže oba kusy padnou na
     tutéž x. Pravidlo 3 pak na jednom tlačítku napočítá "dva obdélníky
     na jedné svislici" a udělá z něj osu.

     Naměřeno na Jobs na 1920: plocha měří 959 bodů proti oknu 900, takže
     rolování má dva kroky, a ze čtrnácti hrubých os jich SEDM nese jediný
     uzel viděný dvakrát, mimo jiné tlačítka Mine (x 1409) a Everyone
     (x 1522), která jsou v ploše po jednom. Po odduplikování zbylo 7 os.
     Bez klíče měřilo pravidlo 3 výšku stránky, ne zarovnání.

     Klíč je uzel plus pořadí řádkového boxu: dva řádky jednoho odstavce
     jsou dva obdélníky i pro oko, kdežto týž řádek ve dvou krocích je
     jeden. Uzly jsou po celou dobu ZMER() tytéž objekty, plocha se mezi
     kroky nepřekresluje, takže se čísla nerozejdou. */
  const cislaUzlu = new Map();
  const klicUzlu = (n, i) => {
    let c = cislaUzlu.get(n);
    if (c === undefined) { c = cislaUzlu.size; cislaUzlu.set(n, c); }
    return c + ':' + i;
  };
  let inkL = 1e9, inkR = -1e9;
  const radiusy = new Map();
  const kruhy = new Map();
  const stiny = new Map();
  const pisma = new Map();
  const proklady = new Map();
  let cisluCelkem = 0, cisluTab = 0;
  const cislaVidena = new Set();

  function krokMereni() {
    const sr = stage.getBoundingClientRect();
    // Posun do souřadnic obsahu plochy: rámeček z prohlížeče je proti oknu
    // a ten se s rolováním hýbe. Bez posunu by týž prvek vyšel v každém
    // kroku jinde a slévat se nedal.
    const dx = -sr.left + stage.scrollLeft;
    const dy = -sr.top + stage.scrollTop;

    const zaklad = prunik(orezRetez(stage, true), { l: -1e9, t: -1e9, r: 1e9, b: 1e9 });
    const orezDeti = new Map();
    orezDeti.set(stage, zaklad);

    const prvky = stage.querySelectorAll('*');
    for (let i = 0; i < prvky.length; i++) {
      const el = prvky[i];
      let z = zaznamy.get(el);
      if (!z) {
        const s = getComputedStyle(el);
        const stin = (!s.boxShadow || s.boxShadow === 'none' || neviditelny(s.boxShadow))
          ? '' : s.boxShadow;
        const bw = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
          .map(k => parseFloat(s[k]) || 0);
        const bs = ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle']
          .map(k => s[k]);
        const ramecek = bw.some((w, j) => w >= 0.5 && bs[j] !== 'none' && bs[j] !== 'hidden');
        z = {
          el,
          znacka: znacka(el),
          orezava: s.overflowX !== 'visible' || s.overflowY !== 'visible',
          display: s.display,
          radius: s.borderRadius,
          stin,
          ramecek,
          hranice: ramecek || maPrstenec(stin),
          barva: s.backgroundColor,
          kryje: kryci(s.backgroundColor) >= 0.03,
          fs: Math.round(parseFloat(s.fontSize) * 10) / 10,
          lh: s.lineHeight,
          tab: tabulkove(s),
          /* Cíl dotyku je prvek, který se dá ťuknout, a NEMÁ nad sebou
             jiný takový. Bez té druhé půlky by se počítaly vnitřky:
             na Kalendáři má span.kal-cislo 14 na 12 bodů a kurzor
             pointer, ale jen zděděný, protože sedí uvnitř políčka dne
             span.q-den, které měří 50 na 52. Ťukne se do políčka, ne do
             číslice, a hlásit tu číslici jako cíl pod laťkou by z brány
             udělalo počítadlo vnořených spanů: na Kalendáři na 402 je
             takových vnitřků 72 ze 111 prvků s kurzorem pointer.

             Kurzor je v podmínce vedle značek proto, že appka ťukací
             políčko dne dělá spanem bez role a bez třídy .klik; jen podle
             značek by se čtyřicet devět políček Kalendáře neměřilo. */
          akce: el.matches('button, a[href], input, select, textarea, summary, ' +
            '[role="button"], [role="tab"], [role="switch"], [role="checkbox"], ' +
            '[role="link"], [contenteditable="true"], .klik, .tap') ||
            s.cursor === 'pointer',
          mrizka: false, akceNahore: false,
          viden: false, l: 1e9, t: 1e9, r: -1e9, b: -1e9
        };
        const rod = el.parentElement;
        const zr = rod && zaznamy.get(rod);
        z.akceNahore = !!(zr && (zr.akce || zr.akceNahore));
        z.klik = z.akce && !z.akceNahore;
        // Mřížka a tabulka se dědí: pravidlo 3 počítá osy MIMO ně a ink
        // uvnitř buňky je pořád ink v mřížce. Plocha sama se nedědí,
        // ta je na stole mřížka vždycky a vyřadila by celou obrazovku.
        /* Mřížka a tabulka se dědí: pravidlo 3 počítá osy MIMO ně a ink
           uvnitř buňky je pořád ink v mřížce. Plocha sama se z toho
           vyjímá, ta je na stole mřížka vždycky (app.css, auto-fit
           sloupce) a vyřadila by celou obrazovku.

           Vyřazuje se jen skutečná mřížka a tabulka, ne každý řádek
           s dětmi vedle sebe. Zkoušeno i to širší vyřazení, kdy se za
           mřížku brala každá nádoba se dvěma dětmi vedle sebe: číslo tím
           spadlo na 0 az 3 osy na všech obrazovkách a téměř-osy na nulu
           všude, tedy pravidlo přestalo měřit cokoliv. V téhle appce má
           děti vedle sebe skoro každý řádek seznamu (ikona a text), takže
           to vyřazení sní celou obrazovku. */
        // Console and CRM workspace grids are structural column layouts, not a
        // data grid. Real nested grids and tables must still suppress axes.
        const rodicMrizka = rod === stage || (rod && rod.matches('.console-layout, .crm-workspace')) ? false
          : !!(zr && (zr.mrizka || /grid|table/.test(zr.display)));
        z.mrizka = rodicMrizka || /^(TABLE|THEAD|TBODY|TFOOT|TR|TD|TH)$/.test(el.tagName);
        zaznamy.set(el, z);
      }

      const rodOrez = orezDeti.get(el.parentElement) || zaklad;
      const vlastni = el.getBoundingClientRect();
      const q = prunik(zRectu(vlastni), rodOrez);
      orezDeti.set(el, z.orezava ? prunik(zRectu(vlastni), rodOrez) : rodOrez);
      if (!zivy(q)) continue;
      if (!videt(el)) continue;
      z.viden = true;
      z.l = Math.min(z.l, q.l + dx); z.t = Math.min(z.t, q.t + dy);
      z.r = Math.max(z.r, q.r + dx); z.b = Math.max(z.b, q.b + dy);

      if (z.radius && z.radius !== '0px' && (z.kryje || z.hranice || z.stin)) {
        /* ŽEBŘÍK RÁDIUSŮ STOJÍ NA VELIKOSTI, NE NA JMÉNĚ. Laťka pravidla 8
           jsou tři hodnoty, takže se do ní počítá jen to, co je napsané
           v bodech a je to méně než sto.
           
           Dřív se jméno dávalo podle velikosti krabice prvku: prvek, jehož
           rádius sahal do poloviny jeho vlastní kratší strany, se jmenoval
           "pilulka" a všem ostatním zůstalo "12px". Tím jeden pixel dostal
           dvě jména. Tlačítko 40 na 24 s rádiem 12 bylo pilulka, protože
           12 >= 24/2 - 0,5, a velká plocha se stejným dvanácti byla 12px:
           čtyři schody místo tří. Klienti to 28. září naměřily jako
           12px, 18px, 28px, pilulka.
           
           Kruh do žebříku nepočítá vůbec. Appka kreslí kulatý tvar svými
           tokeny, --r-plny: 9999 v app.css, 999px v console.css a 50% na
           medailonu v liště a na měřidle SEO. Procento se proti bodům
           porovnat nedá, a padesát z "50%" se tu dřív bralo jako padesát
           bodů, takže záměrně kulatý prvek vypadal jako čtvrtý schod.
           
           Kruh je tvar, pilulka je důsledek velikosti, a ani jedno, ani
           druhé není další stupeň zaoblení. Proto se relativní rádius a
           všechno od KRUH_OD bodů vypisuje zvlášť do kruhy: reportuje
           se to, ale do žebříku pravidla 8 nepočítá. */
        const hodnoty = new Set((z.radius.match(/[\d.]+%?/g) || []).filter(v => parseFloat(v) > 0));
        for (const v of hodnoty) {
          const r = parseFloat(v);
          const px = !v.endsWith('%');
          const jmeno = px ? r + 'px' : v;
          const kam = px && r < vstup.kruhOd ? radiusy : kruhy;
          kam.set(jmeno, (kam.get(jmeno) || 0) + 1);
        }
      }
      if (z.stin) stiny.set(z.stin, (stiny.get(z.stin) || 0) + 1);
    }

    /* INKOUST. Řádkový box textu přes Range.getClientRects, obrázek,
       kresba a vstupní pole. Rámečky prvků inkoust NEJSOU: rámeček plochy
       přes celou dráhu vyplní šířku vždycky, takže by okraj vyšel nulový
       tam, kde text končí o půl plochy dřív. Táž definice jako
       v preview/mezery.js, aby dvě brány neměřily jednu věc dvakrát
       a pokaždé jinak. */
    const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.nodeValue && n.nodeValue.trim())
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    let uzel;
    while ((uzel = tw.nextNode())) {
      const rodic = uzel.parentElement;
      if (!rodic) continue;
      const z = zaznamy.get(rodic);
      if (!z || !z.viden) continue;
      const c = orezDeti.get(rodic) || zaklad;
      const rg = document.createRange();
      rg.selectNodeContents(uzel);
      const rs = rg.getClientRects();
      let mel = false;
      for (let i = 0; i < rs.length; i++) {
        const q = prunik(zRectu(rs[i]), c);
        if (!zivy(q)) continue;
        mel = true;
        inkousty.push({ l: q.l + dx, t: q.t + dy, r: q.r + dx, b: q.b + dy, m: z.mrizka,
          u: klicUzlu(uzel, i) });
        inkL = Math.min(inkL, q.l + dx);
        inkR = Math.max(inkR, q.r + dx);
      }
      if (mel) {
        pisma.set(z.fs, (pisma.get(z.fs) || 0) + 1);
        const lh = z.lh === 'normal'
          ? Math.round((rs[0].height) * 10) / 10 : Math.round(parseFloat(z.lh) * 10) / 10;
        proklady.set(lh, (proklady.get(lh) || 0) + 1);
        if (cislo(uzel.nodeValue) && !cislaVidena.has(uzel)) {
          cislaVidena.add(uzel);
          cisluCelkem++;
          if (z.tab) cisluTab++;
        }
      }
    }
    const kresby = stage.querySelectorAll('img, svg, canvas, video, input, textarea, select');
    for (let i = 0; i < kresby.length; i++) {
      const el = kresby[i];
      const z = zaznamy.get(el);
      if (!z || !z.viden) continue;
      /* Zem se nepočítá ani do inkoustu, nejen do hustoty (zem() výš).
         Plátno paprsků je přes celou obrazovku, takže by inkL a inkR
         přiskřípla na okraje plochy a vzduch od kraje by vyšel 0 na
         každé obrazovce, ať na ní obsah stojí kdekoli. Dnes je plátno
         hidden (na sestavené appce 38 pláten, viditelné jedno, a to je
         ukázka ve vzorníku Knihovny, která přímým dítětem .screen
         není), takže je to stráž pro den, kdy je kokonut.js rozsvítí. */
      if (zem(el)) continue;
      const c = orezDeti.get(el.parentElement) || zaklad;
      const q = prunik(zRectu(el.getBoundingClientRect()), c);
      if (!zivy(q)) continue;
      inkousty.push({ l: q.l + dx, t: q.t + dy, r: q.r + dx, b: q.b + dy, m: z.mrizka,
        u: klicUzlu(el, 0) });
      inkL = Math.min(inkL, q.l + dx);
      inkR = Math.max(inkR, q.r + dx);
    }
  }

  /* PRAVIDLO 7, HUSTOTA. Měří se jen na PRVNÍM okně a přes celé okno, ne
     jen přes plochu: otázka zní, jestli obrazovka na stole nezůstává
     prázdná, a lišta i hlavička jsou její součástí. Sjednocení obdélníků
     se počítá rastrem po dvou bodech, protože obdélníky se překrývají
     a součet ploch by hustotu nadsadil. */
  function hustota() {
    const CEL = 2;
    const W = Math.ceil(innerWidth / CEL), H = Math.ceil(innerHeight / CEL);
    const mrez = new Uint8Array(W * H);
    const pridej = (l, t, r, b) => {
      const x0 = Math.max(0, Math.floor(l / CEL)), x1 = Math.min(W - 1, Math.ceil(r / CEL) - 1);
      const y0 = Math.max(0, Math.floor(t / CEL)), y1 = Math.min(H - 1, Math.ceil(b / CEL) - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mrez[y * W + x] = 1;
    };
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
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
        const q = prunik(zRectu(rs[i]), c);
        if (zivy(q)) pridej(q.l, q.t, q.r, q.b);
      }
    }
    document.body.querySelectorAll('img, svg, canvas, video, input, textarea, select')
      .forEach(el => {
        if (!videt(el)) return;
        if (zem(el)) return;
        const q = prunik(zRectu(el.getBoundingClientRect()), orezRetez(el, false));
        if (zivy(q)) pridej(q.l, q.t, q.r, q.b);
      });
    let plnych = 0;
    for (let i = 0; i < mrez.length; i++) if (mrez[i]) plnych++;
    return zaokr((plnych / (W * H)) * 100);
  }
  const hust = hustota();

  // Rolování. Krok je devadesát procent výšky plochy, aby se obsah na
  // hraně kroku objevil celý aspoň v jednom kroku a slitím se opravil.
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

  const vidne = [...zaznamy.values()].filter(z => z.viden);
  /* VLASOVÁ LINKA NENÍ BLOK. Rytá čára .rule.bleed je přímé dítě plochy
     jako každý blok, ale sahá přes celou desku, tedy začíná na jiném x než
     obsah. Dokud se počítala jako blok, měřila se vzdálenost mezi dvěma
     vlasy: mezery.js na tom hlásil na Settings díru 569,1 bodu v pásu,
     kde stálo sedm zásuvek. Vyřazuje se podle výšky, do dvou bodů. */
  const bloky = vidne.filter(z => (z.b - z.t) > 2 && (z.r - z.l) > 8 &&
    !/^(inline|contents|none)$/.test(z.display));

  /* PRAVIDLO 1, PROXIMITA.
     Plocha je prvek, který se opticky odlepil od podkladu: má krycí
     pozadí, nakreslenou hranici nebo stín, a je v něm inkoust.

     VNITŘNÍ ODSAZENÍ SE MĚŘÍ K INKOUSTU, NE Z PADDING. Naměřeno na
     Clients na 402: getComputedStyle(.q-karta).padding vrátí 0px, a přitom
     je k prvnímu řádku textu 15 bodů. Odsazení nese vnořený obal, přesně
     jako u Vercelu, Notionu a Stripu (zadání, oddíl 7.1).

     Odsazení plochy je NEJMENŠÍ ze čtyř stran. Přebytek na jedné straně
     není odsazení, je to zbytek po kratším obsahu: táž karta má nahoře 15
     bodů, dole 30, a těch 30 nikdo nenavrhl. S nejmenší stranou vychází
     Clients na 402 na 8 ku 15, tedy 0,5, což je přesně číslo ze zadání. */
  const plochy = bloky.filter(z => (z.kryje || z.hranice || z.stin) &&
    (z.r - z.l) >= 40 && (z.b - z.t) >= 24 && z.el !== stage);
  plochy.forEach(z => {
    let l = 1e9, t = 1e9, r = 1e9, b = 1e9;
    for (let i = 0; i < inkousty.length; i++) {
      const q = inkousty[i];
      const cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2;
      if (cx < z.l - 0.5 || cx > z.r + 0.5 || cy < z.t - 0.5 || cy > z.b + 0.5) continue;
      l = Math.min(l, q.l - z.l); t = Math.min(t, q.t - z.t);
      r = Math.min(r, z.r - q.r); b = Math.min(b, z.b - q.b);
    }
    z.odsazeni = l < 1e8 ? Math.max(0, Math.min(l, t, r, b)) : null;
  });
  const kandidati = plochy.filter(z => z.odsazeni !== null && z.odsazeni > 0.5);
  const podleRodice = new Map();
  kandidati.forEach(z => {
    const k = z.el.parentElement;
    if (!podleRodice.has(k)) podleRodice.set(k, []);
    podleRodice.get(k).push(z);
  });
  let prox = null, proxKde = null, proxPod = 0;
  podleRodice.forEach(skup => {
    if (skup.length < 2) return;
    for (let i = 0; i < skup.length; i++) {
      for (let j = i + 1; j < skup.length; j++) {
        const a = skup[i], c = skup[j];
        const prekrytX = Math.min(a.r, c.r) - Math.max(a.l, c.l);
        const prekrytY = Math.min(a.b, c.b) - Math.max(a.t, c.t);
        let mezera = null;
        if (prekrytX > Math.min(a.r - a.l, c.r - c.l) * 0.5) {
          mezera = a.t < c.t ? c.t - a.b : a.t - c.b;
        } else if (prekrytY > Math.min(a.b - a.t, c.b - c.t) * 0.5) {
          mezera = a.l < c.l ? c.l - a.r : a.l - c.r;
        }
        /* Dotýkající se plochy se nepočítají. Řádek seznamu, který sdílí
           hranu se sousedem, není druhá skupina, je to táž skupina
           oddělená linkou, a poměr nula by z ní udělal falešný nález.
           Strop 200 bodů: co je dál, spolu nesousedí. */
        if (mezera === null || mezera < 1 || mezera > 200) continue;
        // Laťka je 1,0 pro plochu s nakreslenou hranicí a 1,5 bez ní:
        // Apple HIG 12 proti 24 bodům, hranice nahradí polovinu mezery.
        const latka = (a.hranice && c.hranice) ? 1.0 : 1.5;
        const pomer = mezera / Math.max(a.odsazeni, c.odsazeni);
        if (pomer < latka) proxPod++;
        if (prox === null || pomer < prox) {
          prox = pomer;
          proxKde = { a: a.znacka, b: c.znacka, mezera: zaokr(mezera),
            odsazeni: zaokr(Math.max(a.odsazeni, c.odsazeni)), latka };
        }
      }
    }
  });

  /* PRAVIDLO 2, ŽEBŘÍK. Svislá mezera mezi dvěma sousedními sourozenci,
     kteří se vodorovně překrývají. Počítají se RŮZNÉ hodnoty mimo žebřík,
     ne kusy: tatáž mezera osmi řádků seznamu je jedno rozhodnutí, a osmkrát
     ohlásit jedno rozhodnutí by výpis jenom zašumělo. Hodnota se pro
     rozlišování zaokrouhluje na půl bodu. */
  const mimoZebrik = new Map();
  let mezerCelkem = 0;
  /* Dvě plochy, mezi nimiž leží text, nejsou sousední. Žebřík měří
     rozhodnutí o mezeře mezi dvěma sousedními sourozenci, a když mezi
     nimi stojí věta, rozhodnutí žádné není: m = c.t - a.b pak sečte
     výšku řádku té věty a okraj, který na ni teprve začíná.

     Naměřeno 2. října 2026 na Zakázkách při 402 bodech: uvnitř
     `.prazdno` stojí nadpis, za ním věta na dva řádky a pak tlačítko.
     `<b>` končí na 67, `.center.mt3` začíná na 135, tedy mezera 68,
     která se složí z marginu 4 pod nadpisem, dvou řádků věty po 20 a
     okraje 24 z `.mt3`: 4 + 40 + 24 = 68. Okraj 24 je na žebříku, a
     brála ho jako nález hodnota, která v CSS nikde není.
     Rozhodnutí o mezeře tady žádné není, a proto se taková
     dvojice nepočítá.

     Přeskočí se jen text, ne prázdný uzel: mezera mezi prázdným
     obalem a sousedem je skutečné rozhodnutí a zůstává počtená.
     Přeskočené dvojice se vypíší, aby se pravidlo nesmělo potichu
     rozšířit na cokoliv jiného. */
  let mezerySKtextem = 0;
  function jeMeziTextem(a, c) {
    const rodic = a.el.parentElement;
    if (!rodic || rodic !== c.el.parentElement) return false;
    const uzly = [...rodic.childNodes];
    const od = uzly.indexOf(a.el);
    const do_ = uzly.indexOf(c.el);
    if (od < 0 || do_ < 0) return false;
    for (let k = Math.min(od, do_) + 1; k < Math.max(od, do_); k++) {
      const u = uzly[k];
      if (u.nodeType === 3 && u.textContent.trim()) return true;
    }
    return false;
  }
  const podleRodiceB = new Map();
  bloky.forEach(z => {
    const k = z.el.parentElement;
    if (!k) return;
    if (!podleRodiceB.has(k)) podleRodiceB.set(k, []);
    podleRodiceB.get(k).push(z);
  });
  podleRodiceB.forEach(skup => {
    if (skup.length < 2) return;
    const s = skup.slice().sort((a, b) => a.t - b.t);
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], c = s[i];
      const prekrytX = Math.min(a.r, c.r) - Math.max(a.l, c.l);
      if (prekrytX <= Math.min(a.r - a.l, c.r - c.l) * 0.5) continue;
      const m = c.t - a.b;
      if (m <= 0.5 || m > 200) continue;
      if (jeMeziTextem(a, c)) { mezerySKtextem++; continue; }
      mezerCelkem++;
      if (!ZEBRIK_JE(m)) {
        const kl = (Math.round(m * 2) / 2).toFixed(1);
        mimoZebrik.set(kl, (mimoZebrik.get(kl) || 0) + 1);
      }
    }
  });
  function ZEBRIK_JE(m) {
    return vstup.zebrik.some(x => Math.abs(m - x) <= vstup.zebrikTol);
  }

  /* PRAVIDLO 3, OSY. Svislá osa je levá hrana inkoustu, na které stojí
     aspoň dva obdélníky. Mřížky a tabulky se vyřazují: sloupec tabulky je
     osa z návrhu, ne z nepořádku, a s nimi by číslo měřilo počet sloupců.

     Osa se počítá PŘES CELOU OBRAZOVKU, včetně stolních sloupců desky.
     Není to nedopatření: dlaždice ve třech sloupcích, které každá začíná
     na jiném x, jsou tři osy a oko je tak čte. Právě proto Home vyskočí
     z 13 os na 402 na 39 na 1920, kdežto osm předních rozhraní ze zadání
     má medián 4,5 osy i na stole. Ta rozhodnutí se opakují, ne přibývají:
     osa je HODNOTA x, ne kus inkoustu, takže seznam o padesáti řádcích se
     stejným odsazením přidá jednu osu, ne padesát.

     Téměř-osa je dvojice os ve vzdálenosti 0,5 az 4,0 bodu, tedy dva
     sloupce, které se skoro srovnaly a oko z toho vidí rozostřenou hranu
     místo jedné čisté. Přesně to zadání popisuje na Radaru.

     Na jedné svislici se počítají RŮZNÉ kusy inkoustu, ne kolikrát se
     kus naměřil. Rolování měří týž prvek v každém kroku znovu, viz klíč
     u `inkousty` výš. */
  const levaHrany = new Map();
  inkousty.forEach(q => {
    if (q.m) return;
    const k = Math.round(q.l * 2) / 2;
    let s = levaHrany.get(k);
    if (!s) { s = new Set(); levaHrany.set(k, s); }
    s.add(q.u);
  });
  const osyVse = [];
  [...levaHrany.entries()].filter(([, s]) => s.size >= 2)
    .map(([x]) => Number(x)).sort((a, b) => a - b)
    // Osy blíž než půl bodu jsou zaokrouhlení rozvržení, ne dvě osy.
    .forEach(x => { if (!osyVse.length || x - osyVse[osyVse.length - 1] > 0.5) osyVse.push(x); });
  let temer = 0;
  const temerKde = [];
  for (let i = 1; i < osyVse.length; i++) {
    const d = osyVse[i] - osyVse[i - 1];
    if (d >= 0.5 && d <= 4.0) { temer++; temerKde.push(zaokr(d)); }
  }

  /* PRAVIDLO 6, DOTYK. Pod 44 bodů smí být cíl jen tehdy, když má aspoň
     24 na 24 a jeho střed je od středu každého jiného cíle aspoň 24 bodů
     daleko (WCAG 2.2 AA, kritérium 2.5.8). Výjimka se tedy nezapisuje
     ručně, ona se měří. Rozměr bere fyzický border box i klikací
     pseudoprvek, kterým lehké textové ovladače rozšiřují hit area bez
     nafouknutí řádku; ořezání hranou viewportu cíl nezmenšuje.

     VÝJIMKA NENÍ VŠEM. U sedmi rodin, které Apple 44 vyžaduje výslovně,
     se 24 nepřijímá vůbec, a to je jméno v kódu (RODINY_BEZ_VYJIMKY_24),
     ne naděje, že je nikdo nepřidá. Výjimka zůstává tam, kde Apple o
     velikosti neříče: textový odkaz a popisek. */
  const cile = vidne.filter(z => z.klik && z.el && z.el.isConnected);
  function rozmerCile(el) {
    const r = el.getBoundingClientRect();
    let w = r.width, h = r.height;
    ['::before', '::after'].forEach(pseudo => {
      const s = getComputedStyle(el, pseudo);
      if (s.display === 'none' || s.visibility === 'hidden' || s.pointerEvents === 'none' || s.content === 'none') return;
      const pw = parseFloat(s.width), ph = parseFloat(s.height);
      if (isFinite(pw)) w = Math.max(w, pw);
      if (isFinite(ph)) h = Math.max(h, ph);
    });
    return { w: w, h: h };
  }
  let dotykPod = 0;
  const dotykKde = [];
  cile.forEach(z => {
    const fyzicky = rozmerCile(z.el);
    const w = fyzicky.w, h = fyzicky.h;
    if (w >= 43.5 && h >= 43.5) return;
    let ok = !(vstup.bezVyjimky && z.el.matches(vstup.bezVyjimky))
      && w >= 23.5 && h >= 23.5;
    if (ok) {
      const cx = (z.l + z.r) / 2, cy = (z.t + z.b) / 2;
      ok = !cile.some(j => {
        if (j === z) return false;
        const jx = (j.l + j.r) / 2, jy = (j.t + j.b) / 2;
        return Math.hypot(cx - jx, cy - jy) < 24;
      });
    }
    if (!ok) {
      dotykPod++;
      if (dotykKde.length < 6) {
        dotykKde.push(z.znacka + ' ' + Math.round(w) + 'x' + Math.round(h));
      }
    }
  });

  /* PRAVIDLO 10, DÍRA. Největší souvislé prázdno mezi bloky HLAVNÍ DRÁHY
     plochy, tedy té, kde bloky začínají na nejmenším x. Dno se vede jako
     běh, aby blok sahající pod ten následující nevyrobil díru, která tam
     není. Táž definice jako v preview/mezery.js: to je brána, která díru
     ratchetuje, tady je jen druhá půlka pravidla 10 vedle okrajů. */
  const primi = bloky.filter(z => z.el.parentElement === stage);
  const staryZdroj = primi.length >= 2 ? primi : bloky.filter(z => z.el.parentElement &&
    z.el.parentElement.parentElement === stage);
  const konzole = stage.querySelector(':scope > .console-layout');
  // Measure the main flow and context flow independently. The outer pair
  // also measures their gap when the console stacks on smaller screens.
  const drahy = konzole
    ? [konzole, ...konzole.children].map(rod => bloky.filter(z => z.el.parentElement === rod))
    : [staryZdroj];
  let dira = 0, diraKde = null;
  for (const drahaZdroj of drahy) {
    if (drahaZdroj.length < 2) continue;
    const minL = Math.min(...drahaZdroj.map(z => z.l));
    const draha = drahaZdroj.filter(z => z.l - minL <= 2).sort((a, b) => a.t - b.t);
    let dno = draha.length ? draha[0].b : 0;
    for (let i = 1; i < draha.length; i++) {
      const m = draha[i].t - dno;
      if (m > dira) {
        dira = m;
        diraKde = { nad: draha[i - 1].znacka, pod: draha[i].znacka, od: dno, do: draha[i].t };
      }
      dno = Math.max(dno, draha[i].b);
    }
  }

  const okrajL = inkL < 1e8 ? inkL - padL : null;
  /* Nativní posuvník a jeho scrollovací plocha jsou viditelným pravým
     okrajem pracovního okna, ne prázdnem za inkoustem. Přímý roler přes
     celou obsahovou šířku proto může nést pravou osu sám; jinak Knihovna
     na stole hlásí 15,6 px falešného okraje jen kvůli dráze posuvníku. */
  const stageRect = stage.getBoundingClientRect();
  let pravaHranaRoleru = -1e9;
  [...stage.children].forEach(el => {
    if (!videt(el)) return;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!/^(auto|scroll|overlay)$/.test(s.overflowY) || el.scrollHeight <= el.clientHeight + 1) return;
    const cilR = stageRect.left + stage.clientWidth - padR;
    if (Math.abs(r.right - cilR) > 1) return;
    pravaHranaRoleru = Math.max(pravaHranaRoleru, r.right - stageRect.left);
  });
  const inkRProOkraj = Math.max(inkR, pravaHranaRoleru);
  const okrajP = inkRProOkraj > -1e8 ? (padL + obsahW) - inkRProOkraj : null;
  const okraj = (okrajL === null || okrajP === null) ? 0 : Math.abs(okrajL - okrajP);

  const mimo4 = [...proklady.keys()].filter(v => Math.abs(v - Math.round(v / 4) * 4) > 0.5);
  const mimoElevace = [...stiny.keys()].filter(s => vstup.zebrikElevace.indexOf(s) < 0);

  return {
    prox: prox === null ? null : zaokr(prox),
    proxKde, proxPod, ploch: plochy.length,
    zebrik: mimoZebrik.size,
    zebrikKusu: [...mimoZebrik.values()].reduce((a, c) => a + c, 0),
    zebrikKde: [...mimoZebrik.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
      .map(([v, n]) => v + ' (' + n + 'x)'),
    mezerCelkem,
    mezerySKtextem,
    osy: osyVse.length, temer, temerKde: temerKde.slice(0, 6),
    cislic: cisluCelkem ? zaokr((cisluTab / cisluCelkem) * 100) : 100,
    cisluCelkem, cisluTab,
    pisem: pisma.size, prokl: proklady.size, mimo4: mimo4.length,
    pismaKde: [...pisma.keys()].sort((a, b) => a - b),
    prokladyKde: [...proklady.keys()].sort((a, b) => a - b),
    dotyk: dotykPod, dotykKde, cilu: cile.length,
    hust,
    radiu: radiusy.size, radiuKde: [...radiusy.keys()],
    kruhu: kruhy.size, kruhyKde: [...kruhy.keys()],
    stinu: stiny.size, stinuMimo: mimoElevace.length,
    okraj: zaokr(okraj), okrajL: okrajL === null ? null : zaokr(okrajL),
    okrajP: okrajP === null ? null : zaokr(okrajP),
    dira: zaokr(Math.max(0, dira)), diraKde,
    bloku: bloky.length, kroku, konec, snimku
  };
};

/** Nastaví plochu tak, aby v ní byla vidět daná souřadnice obsahu, počká
    na klid a vrátí rámeček plochy v okně. Slouží jen výřezům. */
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

const c1 = x => x === null || x === undefined ? '.' : (Math.round(x * 10) / 10).toFixed(1);
const c0 = x => x === null || x === undefined ? '.' : String(x);

/** Odchylka hustoty od pásma. Hustota není "čím víc, tím líp", je to pásmo
    12 az 55 procent, takže se rohatka drží na VZDÁLENOSTI od pásma. */
const odchylkaHustoty = h => h === null ? 0 : Math.max(0, HUST_DOLE - h, h - HUST_NAHORE);

/** Horší ze dvou měření, po jednotlivých číslech. Nebere se horší číslo do
    prázdna: u proximity, díry a dotyku se bere i to, KDE se naměřilo,
    protože číslo bez místa se ověřuje draho. */
function horsi(a, b) {
  if (!a) return b;
  if (!b) return a;
  const out = Object.assign({}, a);
  PRAVIDLA.forEach(p => {
    const x = a[p.k], y = b[p.k];
    if (x === null || x === undefined) { out[p.k] = y; return; }
    if (y === null || y === undefined) { out[p.k] = x; return; }
    if (p.k === 'hust') out[p.k] = odchylkaHustoty(y) > odchylkaHustoty(x) ? y : x;
    else out[p.k] = p.smer < 0 ? Math.min(x, y) : Math.max(x, y);
  });
  const horsiProx = (a.prox === null) ? b : (b.prox === null) ? a : (a.prox <= b.prox ? a : b);
  out.proxKde = horsiProx.proxKde;
  out.proxPod = Math.max(a.proxPod || 0, b.proxPod || 0);
  out.diraKde = (a.dira >= b.dira ? a : b).diraKde;
  out.dotykKde = (a.dotyk >= b.dotyk ? a : b).dotykKde;
  out.zebrikKde = (a.zebrik >= b.zebrik ? a : b).zebrikKde;
  out.zebrikKusu = Math.max(a.zebrikKusu || 0, b.zebrikKusu || 0);
  out.stinuMimo = Math.max(a.stinuMimo || 0, b.stinuMimo || 0);
  out.kroku = Math.max(a.kroku || 0, b.kroku || 0);
  out.snimku = Math.max(a.snimku || 0, b.snimku || 0);
  return out;
}

/** Načte appku znovu a uvede ji do výchozího stavu.

    KAŽDÁ OBRAZOVKA SE MĚŘÍ NA ČERSTVĚ NAČTENÉ APPCE, a je to naměřené
    rozhodnutí, ne opatrnost. Bez něj měření záviselo na tom, kolik
    obrazovek se navštívilo předtím: Home na 1920 vrátil v plném průchodu
    číslice 70,0 a osy 38, kdežto sám o sobě 71,4 a 39. Táž appka, tatáž
    šířka, jiná historie sezení. Rohatka pořízená plným průchodem pak
    hlásila planý nález každému, kdo pustil jedinou obrazovku.

    Příčina je v appce a je vidět na Runway, který při každém dalším
    příchodu naroste o 43 bodů a 68 znaků (blok div.graf se připisuje
    místo aby se překreslil). Znovunačtení tu vadu obejde tak, že každé
    měření je vždycky PRVNÍ příchod.

    Je to levné, protože vyrobData() z projdi.js jede jako init script při
    každé navigaci a zkušební data localStorage přepisuje celá, ne
    připisuje. Stav po načtení je proto pokaždé týž. Stojí to 0,4 vteřiny
    na měření, tedy zhruba 80 vteřin na běh. */
async function nacti(p, trida) {
  await p.goto(ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 });
  await p.evaluate(s => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    document.body.className = 'app ' + s;
  }, trida);
  // This gate measures settled layout, not reveal motion. A waiting .ceka
  // card carries a static 9px translate even when getAnimations() is empty:
  // accumulating its pre/post-reveal boxes produced a false 33px Radar gap
  // instead of the actual 24px margin. Real motion is covered separately by
  // menu-motion-nasucho.js and motion-nasucho.js, without these overrides.
  // graf() is scroll-driven JS, not a finishable animation. At progress 0.72
  // its inline translateY(2.8px) made Runway's 24/8px gaps become 27/5px
  // buckets. Normalize only that decorative transform, not margins or sizes.
  await p.addStyleTag({ content: `
    * { animation:none !important; transition:none !important; }
    :is(.stage,.celo-tok) > .ceka > *,
    .ceka:not(:is(.stage,.celo-tok) > *) { translate:none !important; }
    [data-motion="graf"] { transform:none !important; }
  ` });
}

async function pruchod(p, cile, ARG, chyby, zebrikElevace) {
  const mereni = {};
  for (const zar of SIRKY) {
    await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
    await p.waitForTimeout(350);
    for (const [trida, jmenoSkinu] of SKINY) {
      for (const { v } of cile) {
        await nacti(p, trida);
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        await p.waitForTimeout(USAZENI);
        const m = await p.evaluate(ZMER, {
          klid: KLID_SNIMKU, strop: STROP_SNIMKU, maxKroku: MAX_KROKU,
          zebrik: ZEBRIK, zebrikTol: ZEBRIK_TOL, zebrikElevace, kruhOd: KRUH_OD,
          bezVyjimky: RODINY_BEZ_VYJIMKY_24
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
    materiál, ne geometrii; když se přesto rozejde, je to nález sám o sobě
    a hlásí se zvlášť. */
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
        const roz = PRAVIDLA.filter(p => {
          const x = a[p.k], y = b[p.k];
          if (x === null || y === null) return x !== y;
          return Math.abs(x - y) > (p.tol || 0.05) + 0.001;
        });
        if (roz.length) rozesle.push({ v, sirka: zar.sirka, jmA, a, jmB, b, roz });
      }
      out[zar.sirka + '|' + v] = sloucene;
    }
  }
  return { out, rozesle };
}

function zapisRohatku(data, cile) {
  // Samostatne premereni obrazovky musi zachovat reference ostatnich.
  // Dva cele behy uzavrely materialovou vlnu; zmena kompozice Home
  // nema duvod mazat ani znovu pocitat 39 nezmenenych pracovnich ploch.
  const radky = new Map(jenPohled ? Object.entries(ROHATKA).map(([v, hodnoty]) =>
    [v, '  ' + JSON.stringify(v) + ': ' + JSON.stringify(hodnoty) + ',']) : []);
  cile.forEach(({ v }) => {
    const kusy = SIRKY.map(zar => {
      const m = data[zar.sirka + '|' + v];
      if (!m) return null;
      return '[' + PRAVIDLA.map(p => {
        const x = m[p.k];
        if (x === null || x === undefined) return 'null';
        return Number.isInteger(x) ? String(x) : (Math.round(x * 10) / 10).toFixed(1);
      }).join(', ') + ']';
    });
    if (kusy.some(x => !x)) throw new Error('Chybi mereni pro ' + v + ', rohatka se nezapise');
    radky.set(v, '  ' + JSON.stringify(v) + ': [' + kusy.join(', ') + '],');
  });
  const blok = [
    '/* ==== ROHATKA, ZAČÁTEK. Píše ji KOMPOZICE_ZNOVU=1, ručně se do ní nesahá. ====',
    '   Klíč je obrazovka, hodnota tři pole v pořadí šířek ' +
      SIRKY.map(s => s.sirka).join(', ') + '.',
    '   Pole je čtrnáct čísel v tomhle pořadí:',
    '   ' + PRAVIDLA.map(p => p.hl).join(' '),
    '   Bere se horší ze dvou běhů a horší ze dvou skinů. */',
    'const ROHATKA = {',
    ...radky.values(),
    '};',
    '/* ==== ROHATKA, KONEC ==== */'
  ].join('\n');

  const zdroj = fs.readFileSync(__filename, 'utf8');
  const a = zdroj.indexOf('/* ==== ROHATKA, ZAČÁTEK');
  const znak = '/* ==== ROHATKA, KONEC ==== */';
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

  /* Žebřík elevace se přeloží prohlížečem, ne porovnává jako text: tentýž
     recept se dá napsat na tři způsoby a getComputedStyle vrátí jeden
     tvar. Vzor je preview/elevace.js, ZMER_ELEVACE. */
  const ZEBRIK_ELEVACE = await p.evaluate(zebrik => {
    const d = document.createElement('div');
    d.style.position = 'absolute';
    d.style.left = '-9999px';
    document.body.appendChild(d);
    const out = [];
    Object.keys(zebrik).forEach(u => {
      d.style.boxShadow = '';
      d.style.boxShadow = zebrik[u];
      const s = getComputedStyle(d).boxShadow;
      if (s && s !== 'none') out.push(s);
    });
    d.remove();
    return out;
  }, ELEVACE);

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
    const m = await pruchod(p, cile, ARG, chyby, ZEBRIK_ELEVACE);
    behy.push(poSkinech(m, cile));
  }

  const posl = behy[behy.length - 1];
  const data = posl.out;

  // Výřezy. Sype se jen tam, kde je nález, nebo všechno při KOMPOZICE_VYREZY=vse.
  const vyrezu = [];
  if (VYREZY) {
    fs.mkdirSync(KAM, { recursive: true });
    for (const zar of SIRKY) {
      let nastaveno = false;
      for (const { v } of cile) {
        const m = data[zar.sirka + '|' + v];
        if (!m) continue;
        const r0 = ROHATKA[v] && ROHATKA[v][SIRKY.indexOf(zar)];
        const nalez = !r0 || PRAVIDLA.some((pr, i) => zhorseni(pr, r0[i], m[pr.k]));
        if (!nalez && !VSE) continue;
        if (!nastaveno) {
          await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
          await p.waitForTimeout(300);
          nastaveno = true;
        }
        // Znovu načíst i tady, aby výřez ukazoval týž stav, na kterém se
        // číslo naměřilo, a ne appku po třiatřiceti návštěvách.
        await nacti(p, 'skin-den');
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        await p.waitForTimeout(USAZENI);
        const cil = m.diraKde ? Math.max(0, m.diraKde.od - 24) : 0;
        const r = await p.evaluate(NAMIR, { y: cil, klid: KLID_SNIMKU, strop: STROP_SNIMKU });
        if (!r) continue;
        const orez = (x, y, w, h) => ({
          x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)),
          width: Math.max(1, Math.min(Math.round(w), zar.sirka - Math.max(0, Math.round(x)))),
          height: Math.max(1, Math.min(Math.round(h), zar.vyska - Math.max(0, Math.round(y))))
        });
        const f1 = path.join(KAM, 'kompozice-' + v + '-' + zar.sirka + '.png');
        await p.screenshot({ path: f1, clip: orez(r.left, r.top, r.width, r.height) });
        vyrezu.push(f1);
      }
    }
  }
  await b.close();

  function zhorseni(pr, bylo, je) {
    if (bylo === null || bylo === undefined || je === null || je === undefined) return false;
    if (pr.k === 'hust') return odchylkaHustoty(je) > odchylkaHustoty(bylo) + pr.tol;
    return pr.smer < 0 ? je < bylo - pr.tol : je > bylo + pr.tol;
  }

  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);

  console.log('DESÁTÁ BRÁNA, KOMPOZICE: ' + SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ') +
    ', skiny ' + SKINY.map(s => s[1]).join(' a ') + ', obrazovek ' + cile.length +
    ', pravidel ' + PRAVIDLA.length + ' z deseti oddílu 7.2');
  console.log('režim: ' + (ZNOVU ? 'PŘEMĚŘENÍ ROHATKY, dva běhy' : 'brána, jeden běh proti rohatce'));

  console.log('\n===== CÍLOVÁ LAŤKA A ZKRATKY SLOUPCŮ =====');
  PRAVIDLA.forEach(pr => console.log('  ' + pr.hl.padEnd(6) + 'pravidlo ' +
    String(pr.c).padStart(2) + '  ' + pr.jm.padEnd(12) + pr.latka));

  SIRKY.forEach(zar => {
    console.log('\n===== ' + zar.sirka + ' na ' + zar.vyska + ' (' + zar.jmeno + ') =====');
    console.log(' '.repeat(sloupec) + PRAVIDLA.map(pr => pr.hl.padStart(7)).join(''));
    cile.forEach(({ v, nazev }) => {
      const m = data[zar.sirka + '|' + v];
      let r = nazev.padEnd(sloupec);
      PRAVIDLA.forEach(pr => {
        if (!m) { r += '      .'; return; }
        const x = m[pr.k];
        r += (Number.isInteger(x) ? c0(x) : c1(x)).padStart(7);
      });
      console.log(r);
    });
  });

  // Vzdálenost od cíle po pravidlech. Bez ní je z výpisu vidět dnešek,
  // ale ne, jak daleko je laťka.
  console.log('\n===== VZDÁLENOST OD CÍLE, NEJHORŠÍ OBRAZOVKA =====');
  const jmenaPodleV = {};
  cile.forEach(x => { jmenaPodleV[x.v] = x.nazev; });
  PRAVIDLA.forEach(pr => {
    let nej = null, kde = null;
    SIRKY.forEach(zar => cile.forEach(({ v }) => {
      const m = data[zar.sirka + '|' + v];
      if (!m) return;
      const x = m[pr.k];
      if (x === null || x === undefined) return;
      const skore = pr.k === 'hust' ? odchylkaHustoty(x) : (pr.smer < 0 ? -x : x);
      if (nej === null || skore > nej) { nej = skore; kde = { x, v, sirka: zar.sirka }; }
    }));
    if (!kde) return;
    let projde = 0, celkem = 0;
    SIRKY.forEach(zar => cile.forEach(({ v }) => {
      const m = data[zar.sirka + '|' + v];
      if (!m) return;
      const x = m[pr.k];
      if (x === null || x === undefined) return;
      celkem++;
      const ok = pr.k === 'prox' ? x >= 1.0
        : pr.k === 'cislic' ? x >= 99.95
          : pr.k === 'osy' ? x <= 5
            : pr.k === 'pisem' || pr.k === 'prokl' ? x <= 6
              : pr.k === 'radiu' ? x <= 3
                : pr.k === 'stinu' ? x <= 5
                  : pr.k === 'hust' ? odchylkaHustoty(x) === 0
                    : pr.k === 'okraj' ? x <= 1
                      : pr.k === 'dira' ? x <= 72 : x === 0;
      if (ok) projde++;
    }));
    console.log('  ' + pr.hl.padEnd(6) + ('nejhůř ' + c1(kde.x)).padEnd(16) +
      (jmenaPodleV[kde.v] + ' na ' + kde.sirka).padEnd(30) +
      'plní ' + projde + ' z ' + celkem + ' měření');
  });

  // Šum mezi běhy. Kvůli němu se rohatka bere z dvou běhů a horší z nich.
  if (behy.length === 2) {
    console.log('\n===== ŠUM MEZI DVĚMA BĚHY NAD TÝMŽ SESTAVENÍM =====');
    const rozdilne = [];
    let dvojic = 0;
    for (const zar of SIRKY) {
      for (const { v, nazev } of cile) {
        const a = behy[0].out[zar.sirka + '|' + v], c = behy[1].out[zar.sirka + '|' + v];
        if (!a || !c) continue;
        dvojic++;
        const roz = PRAVIDLA.filter(pr => {
          const x = a[pr.k], y = c[pr.k];
          if (x === null || y === null || x === undefined || y === undefined) return x !== y;
          return Math.abs(x - y) > 0.05;
        });
        if (roz.length) {
          rozdilne.push({ nazev, sirka: zar.sirka, roz: roz.map(pr => pr.hl + ' ' +
            c1(a[pr.k]) + ' proti ' + c1(c[pr.k])) });
        }
      }
    }
    if (!rozdilne.length) {
      console.log('Žádný rozdíl. Oba běhy vrátily na všech ' + dvojic + ' dvojicích táž čísla.');
    } else {
      rozdilne.slice(0, 30).forEach(r => console.log('  ' + r.nazev.padEnd(sloupec) +
        String(r.sirka).padStart(6) + '  ' + r.roz.join(', ')));
      if (rozdilne.length > 30) console.log('  a dalších ' + (rozdilne.length - 30) + '.');
    }
    console.log('rozdílných dvojic: ' + rozdilne.length + ' z ' + dvojic);
  }

  if (posl.rozesle.length) {
    console.log('\nPOZOR: skiny se rozešly na ' + posl.rozesle.length + ' místech:');
    posl.rozesle.slice(0, 12).forEach(r => console.log('  ' + r.v + ' na ' + r.sirka + ': ' +
      r.roz.map(pr => pr.hl + ' ' + c1(r.a[pr.k]) + ' proti ' + c1(r.b[pr.k])).join(', ')));
  } else {
    console.log('\nskiny: Den a Noc vrátily táž čísla všude. Materiál mění barvu, ne kompozici.');
  }

  /* Nálezy jmenovitě. Brána, která hlásí číslo a neumí ukázat, z čeho ho
     spočítala, se ověřuje draho (zadání, oddíl 8). */
  console.log('\n===== NEJHORŠÍ MÍSTA JMENOVITĚ =====');
  const proxy = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.proxKde && m.prox !== null && m.prox < m.proxKde.latka) {
      proxy.push({ nazev, sirka: zar.sirka, m });
    }
  }));
  proxy.sort((a, b) => a.m.prox - b.m.prox).slice(0, 10).forEach(r => console.log(
    '  proximita ' + c1(r.m.prox) + '  ' + r.nazev.padEnd(sloupec) + String(r.sirka).padStart(6) +
    '  mezera ' + c1(r.m.proxKde.mezera) + ' proti odsazení ' + c1(r.m.proxKde.odsazeni) +
    ', laťka ' + c1(r.m.proxKde.latka) + ', ' + r.m.proxKde.a + ' a ' + r.m.proxKde.b));
  const dot = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.dotyk) dot.push({ nazev, sirka: zar.sirka, m });
  }));
  dot.sort((a, b) => b.m.dotyk - a.m.dotyk).slice(0, 10).forEach(r => console.log(
    '  dotyk ' + String(r.m.dotyk).padStart(3) + ' pod laťkou  ' + r.nazev.padEnd(sloupec) +
    String(r.sirka).padStart(6) + '  ' + r.m.dotykKde.join(', ')));
  const zeb = [];
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (m && m.zebrik) zeb.push({ nazev, sirka: zar.sirka, m });
  }));
  zeb.sort((a, b) => b.m.zebrik - a.m.zebrik).slice(0, 10).forEach(r => console.log(
    '  žebřík ' + String(r.m.zebrik).padStart(3) + ' hodnot mimo  ' + r.nazev.padEnd(sloupec) +
    String(r.sirka).padStart(6) + '  ' + r.m.zebrikKde.join(', ')));
  const rad = [];
  const kruhPocit = new Map();
  SIRKY.forEach(zar => cile.forEach(({ v, nazev }) => {
    const m = data[zar.sirka + '|' + v];
    if (!m) return;
    if (m.radiu) rad.push({ nazev, sirka: zar.sirka, m });
    m.kruhyKde.forEach(x => kruhPocit.set(x, (kruhPocit.get(x) || 0) + 1));
  }));
  rad.sort((a, b) => b.m.radiu - a.m.radiu).slice(0, 10).forEach(r => console.log(
    '  rádius ' + String(r.m.radiu).padStart(3) + ' v žebříku  ' + r.nazev.padEnd(sloupec) +
    String(r.sirka).padStart(6) + '  ' + r.m.radiuKde.join(', ')));
  /* Tvary se vypisují zvlášť, protože do žebříku rádiusů nepatří: brána,
     která umí říct jen "několik", neukáže, kdo ten čtvrtý schod přidal. */
  console.log('tvar mimo žebřík rádiusů: ' + (kruhPocit.size
    ? [...kruhPocit].map(([x, n]) => x + ' na ' + n + ' měřeních').join(', ')
    : 'žádný'));

  const vse = Object.values(data);
  console.log('\nrolování: kroků nejvíc ' + Math.max(...vse.map(x => x.kroku)) +
    ', snímků čekání na klid nejvíc ' + Math.max(...vse.map(x => x.snimku)) +
    ' (strop ' + STROP_SNIMKU + ', klid ' + KLID_SNIMKU + ' snímky beze změny)');
  console.log('stín: receptů mimo žebřík elevace nejvíc ' +
    Math.max(...vse.map(x => x.stinuMimo || 0)) + ' na obrazovku');
  console.log('žebřík: přeskočeno ' + vse.reduce((a, x) => a + (x.mezerySKtextem || 0), 0) +
    ' dvojic, mezi nimiž stojí text; ty nejsou sousední, takže v nich není rozhodnutí o mezeře');

  if (ZNOVU) {
    const spolecne = {};
    for (const zar of SIRKY) {
      for (const { v } of cile) {
        const k = zar.sirka + '|' + v;
        const h = horsi(behy[0].out[k], behy[1].out[k]);
        if (h) spolecne[k] = h;
      }
    }
    const ok = zapisRohatku(spolecne, cile);
    console.log('\nROHATKA ' + (ok ? 'přepsána' : 'PŘEPSAT SE NEPODAŘILO, značky v souboru chybí') +
      ': ' + __filename);
    console.log('Zapsalo se horší z obou běhů, po jednotlivých číslech.');
  }

  let horsich = 0, novych = 0, zmizelych = 0;
  if (!ZNOVU) {
    console.log('\n===== PROTI ROHATCE =====');
    const zname = Object.keys(ROHATKA);
    if (!zname.length) {
      console.log('Rohatka je prázdná. Pořídí ji KOMPOZICE_ZNOVU=1 node preview/kompozice.js.');
    }
    if (!jenPohled) zname.forEach(v => { if (!cile.some(x => x.v === v)) zmizelych++; });
    const nalezy = [];
    cile.forEach(({ v, nazev }) => {
      const r0 = ROHATKA[v];
      if (!r0) { if (zname.length) novych++; return; }
      SIRKY.forEach((zar, i) => {
        const m = data[zar.sirka + '|' + v];
        if (!m || !r0[i]) return;
        PRAVIDLA.forEach((pr, j) => {
          if (zhorseni(pr, r0[i][j], m[pr.k])) {
            nalezy.push({ nazev, sirka: zar.sirka, co: pr.hl,
              bylo: c1(r0[i][j]), je: c1(m[pr.k]) });
          }
        });
      });
    });
    horsich = nalezy.length;
    if (!zname.length) {
      // nic
    } else if (!horsich) {
      console.log('Nic se nezhoršilo proti dnešnímu stavu.');
    } else {
      console.log('obrazovka'.padEnd(sloupec) + 'šířka'.padStart(6) + '  co'.padEnd(10) +
        'v rohatce'.padStart(11) + 'teď'.padStart(9));
      nalezy.forEach(r => console.log(r.nazev.padEnd(sloupec) + String(r.sirka).padStart(6) +
        '  ' + r.co.padEnd(8) + r.bylo.padStart(11) + r.je.padStart(9)));
    }
    if (novych) {
      console.log('obrazovek, které v rohatce nejsou, a proto se neposuzují: ' + novych +
        '. Přeměř rohatku: KOMPOZICE_ZNOVU=1 node preview/kompozice.js');
    }
    if (zmizelych) {
      console.log('obrazovek, které jsou v rohatce a v appce už ne: ' + zmizelych + '.');
    }
  }

  if (vyrezu.length) {
    console.log('\nvýřezů na disku: ' + vyrezu.length + ' v ' + KAM);
  } else if (VYREZY) {
    console.log('\nvýřezy zapnuté, ale sypat nebylo co: žádný nález. '
      + 'KOMPOZICE_VYREZY=vse vysype vše.');
  }

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  process.exit(chyby.length || horsich ? 1 : 0);
})();
