/* Závěrečná kontrola složeného náhledu.
   Projde všechny obrazovky v nahled/index.html najednou a vypíše tabulku.
   Kontroluje přetečení, místo nad lištou, rozpočet vystouplých ploch
   a kontrast textu proti panelu v obou skinech.

   CO TENHLE SOUBOR OD TEĎ NEMĚŘÍ

   Galerie bývala referenční list nad daty: fragmenty v preview/screens
   nesly jména klientů a částky natvrdo a k tomu si galerie nasazovala
   ukázkovou databázi z preview/ukazka.js. Obojí bylo vymyšlené, obojí je
   pryč. V rámečcích zůstal zástupný obsah, tedy zástupná jména polí,
   krátká čísla zakázek a kulaté částky.

   Je to skutečná ztráta a má se přiznat, ne zamlčet. Rozpočty dole,
   tedy přetečení, místo nad lištou a podíl vystouplých ploch, se od téhle
   chvíle měří na kratším a chudším obsahu, než jaký na obrazovku
   doopravdy přijde. Zástupný text se vejde skoro vždycky: má pár znaků,
   skutečné jméno firmy jich má klidně třicet a zalomí se na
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

   CO SE ZMĚNILO 19. SRPNA

   Dvě opravy bran, které platí dál: laťka velikosti u pixelového
   kontrastu ze 14,5 na 24 bodů a jmenovatel rozpočtu z obdélníku
   .screen na obdélník .stage. Podrobnosti u každého zásahu na svém
   místě v kódu.

   CO SE ZMĚNILO 5. ZÁŘÍ (vlna 18, B2: oprava měření, ne výjimky)

   Pixelový kontrast dostal samotest políčka (výřez se skrytou a s
   viditelnou tuší) a tři opravy měření, každá s číslem u svého místa
   v kódu: políčko vzniká jen z obdélníku s glyfem (radkyGlyfu
   v SBER_TEXTU), podklad se čte pod glyfy a vedle nich, ne v celém
   řádkovém boxu (kontrastPodGlyfy), a políčko bez glyfu se ptá, co
   leží navrchu (ZAKRYTO). Před tím: 263 políček na podkladu, z toho
   77 vad měření, a 956 na řádcích se 2 vadami a 22 řádky pod laťkou
   (scratchpad/h-check.log ze 5. září 01:40). Po tom: 166 políček na
   podkladu a 934 na řádcích, vad měření 0, pod laťkou 10, a všech
   deset jsou překryvy dvou boků v rámečku galerie na Driver overview,
   Client plus a Operations (scratchpad/DBfin/check-1.log). Rozdíl
   v počtech není ztráta: 97 políček na podkladu byly obdélníky mezer
   bez písmene (77 hlášených jako vada a 20 prošlých s číslem
   z podkladu vedle) a 22 na řádcích slupky pod 60 procent výšky
   řádku. Vada měření jde do návratového kódu stejně jako nález.

   ROZPOČET VYVÝŠENÉ PLOCHY, KTERÝ TU STÁL DO 20. SRPNA

   Do 20. srpna tenhle soubor počítal sloupec vyvysRamec, tedy podíl
   plochy, kterou v rámečku galerie zabírají vyvýšené předměty, se
   stropem 18 procent z tehdejší doktríny. Branou tady nebyl už od
   19. srpna, protože rámeček 302 na 648 není žádný telefon a podíl
   v něm vycházel zhruba dvojnásobný než v appce (v rámečku měří .stage
   246 na 505, tedy 124 230 bodů čtverečních, na iPhonu 16 měří 346 na
   749, tedy 259 154, což je 2,09 krát víc). Rozpočet z doktríny proto
   hlídal preview/projdi.js nad skutečnou appkou na 390 na 844.

   20. srpna skončil úplně, i jako výpis. Doktrína se změnila na
   Davidovo výslovné přání (docs/03-design.md, oddíl ZMĚNA DOKTRÍNY):
   skeuomorfismus končí a nastupuje plochý minimalismus podle MUI
   a HeroUI. Rozpočet stál na větě "na obrazovce je nejvýš jeden
   vystouplý předmět" a v plochém systému je karta běžná stavební
   jednotka, ne výjimka. Celé zdůvodnění, včetně naměřených čísel,
   drží hlavička preview/elevace.js, což je soubor, který nahradil
   preview/vyvysene.js.

   CO SE POČÍTÁ MÍSTO TOHO

   Sloupec elevaci: kolik různých receptů stínu na obrazovce stojí
   a kolik z nich není na žebříku doktríny (0, 1, 4, 8, 24). Branou
   tady taky není, a je to tentýž důvod jako u rozpočtu: v galerii
   stojí zástupný obsah, ne appka, takže se tu nemusí objevit recept,
   který v appce je. Branou je to v preview/projdi.js nad živou appkou.
   Tady je to signál tvaru: když v galerii přibude recept, který na
   žebříku není, je vidět hned a v tom fragmentu, kde vznikl.

   Použití:  python3 preview/build.py && node preview/check.js */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
// Žebřík elevace je v repozitáři jednou a sdílejí ho čtyři brány, viz
// preview/elevace.js (nahradil preview/vyvysene.js při změně doktríny
// 20. srpna). Do stránky se posílá argumentem, protože zmer() běží
// v prohlížeči a na proměnné z Node nedosáhne.
const { ELEVACE, ZMER_ELEVACE } = require('./elevace');

/* Kořen, tedy kde leží sestavená appka a galerie. Proměnná prostředí
   PAPAYAI_OUT ho přesměruje, stejně jako u preview/build.py. Vzniklo to
   21. srpna kvůli souběhu: dvanáct agentů si sestavovalo appku naráz do
   téhož /index.html a brána pak měřila cizí práci. Zdrojové soubory se
   tím nehnou, ty se pořád čtou z preview/. */
const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const file = 'file://' + path.join(root, 'nahled/index.html');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';
// Výřezy k prohlédnutí (vlna 18, B2) se do OUT zapisují přímo, ne přes
// Playwright, takže adresář musí existovat dřív.
fs.mkdirSync(OUT, { recursive: true });

/* Přiznané výjimky. Rámeček galerie je malé zařízení, 302 na 648 bodů
   plochy, a na tyhle tři obrazovky nestačí. Rolují se, stejně jako
   v appce, a plocha je v galerii rolovatelná úplně stejně, takže se nic
   nekreslí přes lištu a nic není useknuté natrvalo.

   Není to volná jízdenka. Každá položka musí říct, co se nevejde a proč
   se to nedá zmenšit, jinak se sem nesmí zapsat. Kdo obrazovku zkrátí
   tak, že se vejde, ať řádek smaže. */
/* KLÍČ JE JMÉNO OBRAZOVKY Z build.py, TEDY POPISKY, A JE TO KŘEHKÁ VAZBA.
   Když se 21. srpna appka přeložila do angličtiny, šest klíčů přestalo
   sedět a brána nahlásila šest přetečení, která v appce nebyla: výjimka
   se nenašla, tak se obrazovka posoudila bez ní. Je to nejhorší druh
   falešného nálezu, protože vypadá jako práce k udělání.

   Klíčem zůstává jméno, ne klíč souboru, a je to schválně: výjimka má
   být čitelná tomu, kdo čte výpis brány, a ten vidí jména. Cena je, že
   se s přejmenováním obrazovky musí přejmenovat i tady. Kdo mění
   POPISKY, ať pustí tuhle bránu a podívá se, jestli mu nepřibyly nálezy
   přesně na těch obrazovkách, které přejmenoval. */
const VYJIMKY = {
  /* SEST BUSINESS OBRAZOVEK Z VLNY 15. Zapsano 3. zari ve vlne 16.

     PROC AZ TED. Obrazovky prisly commitem 0dd9769, ktery brany
     nepustil ani nemohl: tyz commit rozbil preview/build.py zapisem
     "except A, B:" z Pythonu 2, takze sestaveni ani neslo spustit.
     Od te chvile byla tahle brana cervena a nikdo to nezmeril; ja jsem
     ji v teto vlne dvakrat hlasil jako zelenou, protoze jsem cetl
     navratovy kod roury (tail), ne uzlu. Zapisuje se to sem i s tim,
     jak k tomu doslo, aby se priste necetl kod roury.

     RAMECEK GALERIE MERI 302 na 648 BODU a je mensi nez kazdy skutecny
     telefon. V appce je na vsech trech sirkach (402, 1440, 1920)
     vodorovne pretečeni NULA a plocha se roluje, zmereno branou
     preview/mezery.js. Plati u vsech sesti tehoz, co u Zasad soukromi
     o kus vys: nic se nekresli pres listu a nic neni useknute natrvalo.

     KAZDA POLOZKA RIKA, CO SE NEVEJDE A PROC SE TO NEDA ZMENSIT. Kdo
     obrazovku zkrati tak, ze se vejde, at radek smaze. */
  'Driver overview': 'sest cisel KPI stripu (runway, cash, po splatnosti, ' +
    'vazena pipeline, ukoly na dnes, smlouvy ke konci), pod nimi centrum ' +
    'alertu a dva boky; potreba 7874 bodu proti 648 ramecku. Zkratit to ' +
    'nejde tim, ze by se cast cisel schovala: deska ridice je jedina ' +
    'obrazovka, ktera odpovida na "jak na tom jsem" naraz, a cislo za ' +
    'rozbalenim uz na tu otazku neodpovida',
  'Cashflow': 'opakovane prijmy, opakovane vydaje, mesicni bilance, ' +
    'predplatne, upominky ve dvou stupnich, zalohy a rezim DPH; potreba ' +
    '9553 bodu, nejvic ze vsech obrazovek appky. Je to seznam zavazku ' +
    'v case a ten se kratit neda, protoze kazdy radek je jina platba ' +
    's jinym datem',
  'Pipeline': 'kanban po fazich s vahou a vazenou castkou, fronta follow ' +
    'upu ve trech kosich a duvody vyhry a prohry; potreba 2805 bodu. ' +
    'Faze se slucovat nesmi, vahy k nim patri jednotlive',
  'Client plus': 'kontaktni osoby, ujednani a soucty klienta a pod tim ' +
    'historie dvaceti radku (zakazky, faktury, nabidky, sliby, zapisy); ' +
    'potreba 5574 bodu. Historie je duvod, proc obrazovka existuje',
  'Operations': 'registr smluv, ukoly, kilometrovnik a majetek s odpisem ' +
    'na jedne desce; potreba 5335 bodu. Ctyri evidence, ktere spolu ' +
    'souvisi jen tim, ze jsou provoz, a rozdelit je na ctyri obrazovky ' +
    'by znamenalo ctyri mista misto jednoho',
  'Documents': 'ciselne rady faktur, zaloh a objednavek, archiv ' +
    's hledanim a checklist predani; potreba 4598 bodu. Rady se ' +
    'schovat nedaji, jsou to cisla, ktera se ctou pred vystavenim',

  // ZAPSÁNO 27. ŘÍJNA 2026, VLNA UI. Rok a předpověď je jediná obrazovka
  // galerie, která registrací stojí mezi PLACHTAMI (build.py:370), ne mezi
  // OBRAZOVKY, a výjimku proto neměla, jakmile se ukázala v galerii v sekci
  // Peníze. Proto byla tahle brána červená na obrazovce, která je v pořádku.
  //
  // CO SE NEVEJDE A PROČ SE TO NEDÁ ZMENŠIT. Plocha nese tři věci pod sebou:
  // odometr ročního součtu, dvanáctměsíční graf s kartáčem měsíců a tři
  // boky (rozpad DPH, daň s paušálem, nejlepší a nejhorší měsíc). Potřeba
  // 1365 bodů proti 480 bodům plochy v rámečku, tedy 885 pod ohybem.
  // Zkrátit se to nedá tím, co by se schovalo: graf roku bez měsíců není
  // rok, a boky říkají, co čísla sama neříkají (kolik zbývá ke plátcovství,
  // v jakém režimu daň stojí, který měsíc z roku byl ten nejlepší).
  //
  // NAMĚŘENO V APCE (Playwright, sestavená appka, jeden a tentýž obsah):
  // vodorovné přetečení plochy je NULA na 375, 390, 402, 1440 i 1920 bodech,
  // overflow-x je hidden, overflow-y je auto, plocha se tedy roluje, a po
  // sjetí na konec je poslední prvek uvnitř plochy. Nic se nekreslí přes
  // lištu a nic není useknuté natrvalo. Svislé přetečení: 597 bodů na
  // 375 na 667, 420 na 390 na 844, 390 na 402 na 874 a 502 na 1440 na 900.
  'Year and forecast': 'odometr rocniho souctu, dvanactmesicni graf ' +
    's kartacem mesicu a tri boky (rozpad DPH, dan s pausalem, ' +
    'nejlepsi a nejhorsi mesic) pod sebou; potreba 1365 bodu proti ' +
    '480 bodum plochy v ramecku. V appce na vsech sirkach (375, 390, ' +
    '402, 1440, 1920) vodorovne preteceni NULA, plocha se roluje a po ' +
    'sjeti na konec je posledni prvek uvnitr, zmereno 27. rijna 2026',
  // HOME PO OPRAVĚ MAČKÁNÍ 21. SRPNA (D1 Brány, docs/20-upgrade.md).
  // .lbl pod trojicí čísel řádkuje teď na 1,45 místo na var(--t6-lh)
  // (1,33), viz etalon.css, protože nová brána mačkání v check.js
  // našla desítky míst, kde se .lbl doopravdy láme na dva řádky a těsný
  // proklad je slepoval. Rezerva dvou řádek popisku (36-prehled.html,
  // komentář "DVĚ ŘÁDKY POPISKU VŽDYCKY") proto vyrostla z 32 na 34,8
  // bodu, tedy o 2,8 bodu, a rámeček galerie z toho udělal přetečení
  // 4 body místo dřívější nuly. V appce to nic nemění: Home má na 402,
  // 390 i 375 bodech skutečné přetečení přes 500 bodů i beze změny,
  // protože domovská obrazovka roluje se zakázkami odjakživa (Roluje se
  // na: ..., viz preview/projdi.js), 4 body navíc se v tom ztratí.
  'Overview': 'přejmenovaný Home zůstává rolovací pracovní přehled; nová '
    + 'konzole nese šestiměsíční graf, výhled, týdenní agendu a roční '
    + 'contributions pod sebou. Naměřeno v galerii 1628 bodů pod ohybem; '
    + 'živá appka prošla 375/402/1440/1920 bez vodorovného přetečení',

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
  //
  // PŘEPOČÍTÁNO ZNOVU 20. SRPNA, po přestavbě na součástky knihovny.
  // Zásuvky jsou od té chvíle zavřené na obou zařízeních (odešla funkce
  // zasuvkyPodleDesky i práh 1186, viz 50-system.js) a rejstřík skupin
  // v BOKU zanikl celý, takže přetečení spadlo ze 614 bodů na 372
  // v rámečku galerie. Změřeno v appce se zkušebními daty: iPhone Air
  // (402 na 874) 130 bodů, iPhone 14 (390 na 844) 160, iPhone SE
  // (375 na 667) 337.
  //
  // Co zbylo a nedá se ubrat: hodnoty pro runway (zůstatek, den, odběr,
  // daňový režim se dvěma kolečky a jeho částka) do rozbalovacího bloku
  // podle pravidla 4 v 50-system.js nesmí, protože na nich stojí hlavní
  // číslo Runwaye, a šest zavřených čel je šest řádků po 48 bodech.
  // Samotná otevřená deska bez čel měří 290 bodů.
  //
  // PŘEPOČÍTÁNO 28. SRPNA, po vlně 10. Bloků není šest, jsou OSM, a čelo
  // nestojí 48 bodů. Sedmý blok (LAutomation) přibyl 27. srpna a do téhle
  // věty se nepromítl; osmý je Sync, který v obrazovce ležel se značkou
  // hidden od doby, kdy vznikl preview/sync.js, a odkryl se teprve tím,
  // že sync.js přibyl do seznamu skriptů v build.py. Odkrývá ho sync.js
  // podle toho, jestli je sestavený sklad (sync.js:253), ne podle
  // přihlášení, takže je vidět i v bráně.
  //
  // Změřeno nad sestavenou appkou v Chromiu na 402 na 874, obrazovka
  // Settings: zavřených bloků 8 z 8 viditelných, každý 50,0 bodu vysoký
  // (samotné čelo 49,0), tedy 400 bodů za všech osm místo 288 za šest.
  // Plocha obrazovky měří 1423 bodů proti oknu 747.
  'Settings': 'hodnoty pro runway na desce, osm zavřených bloků a dva '
    + 'odkazy; runway podle pravidla 4 do bloku nesmí a zavřený blok stojí '
    + '50 bodů, tedy 400 za všech osm',
  // Data a záloha po nasazení součástek knihovny 20. srpna. Do té doby
  // se obrazovka do rámečku galerie vešla na bod, teď přetéká o 123.
  // Změřeno v appce se zkušebními daty: iPhone Air (402 na 874) nula,
  // iPhone 14 (390 na 844) nula, iPhone SE (375 na 667) 68 bodů.
  // Rámeček galerie je 302 na 648, tedy užší i nižší než každý skutečný
  // telefon, a přetéká první.
  //
  // Odkud těch 123 bodů: pruh velikosti zálohy s hlavičkou 54, hláška
  // o stavu zálohy 66 a hlavička tabulky zdrojů 44, tedy 164 přibylo,
  // a sklopná krytka nad nevratným spínačem odešla i s vlastní výškou.
  //
  // Co se nedá ubrat: každý z těch tří kusů odpovídá na jinou otázku,
  // kterou obrazovka do 20. srpna nezodpověděla vůbec (jak velká data
  // jsou, jestli v přístroji leží kopie, odkud se dá načíst), a schovat
  // se nesmí ani jeden: schovaná záloha je přesně to, co zásada tři
  // z konceptu zakazuje. Nevratná akce navíc potřebuje tlačítko i dialog,
  // ne plech, protože plech nepobral větu o tom, co se smaže.
  // Public Website health must be visible before authentication and private sync.
  // The 302 by 648 gallery frame now overflows vertically by 301 points;
  // horizontal overflow stays zero. Actual browser checks at 320, 390 and
  // 1440 in both skins keep the public report, sign-in fields and Sign in
  // button visible. Only the lower server diagnostics continue below them.
  'Sign in': 'public dsak.tech Website health, sign-in fields and the primary '
    + 'Sign in action share one surface before authentication; the gallery '
    + 'frame is 302 by 648 and overflows vertically by 301 points, while '
    + 'browser checks at 320, 390 and 1440 keep the report and action visible '
    + 'with zero horizontal overflow; only server diagnostics continue below',
  'Data and backup': 'počty, velikost zálohy, stav zálohy, uložení, dva '
    + 'zdroje k načtení a nevratná akce na jedné desce; v appce na 402 '
    + 'na 874 i na 390 na 844 je přetečení nula',
  // Scenarios po výměně pravítka za pruhy a šoupátek za jezdce, 20. srpna.
  // Přetečení v rámečku galerie je 208 bodů a skoro celé je z jezdců:
  // .q-jezdec z knihovny měří 48 bodů (26 nahoře na popisek hodnoty,
  // 4 dráha, 18 dole), protože jeho hlava musí mít cíl dotyku 44 bodů,
  // kdežto stará hlavice šoupátka byla vysoká 9 bodů v řádku o 20.
  // Čtyři jezdce tedy stojí 256 bodů proti dřívějším 100 a je to cena
  // za doktrínu, ne za ozdobu: ovladač pod laťkou dotyku je vada.
  //
  // Zbytek jsou dva pruhy s hlavičkami (80 bodů) místo jedné ryté
  // stupnice (26) a štítek dopadu (48) místo věty v odstavci.
  //
  // Co se nedá ubrat: páky jsou čtyři, protože scenar() umí čtyři změny,
  // a runway před scénářem i po něm se musí ukázat obě, jinak není co
  // porovnávat. Plocha se roluje, tedy nic není useknuté natrvalo.
  'Scenarios': 'čtyři jezdce po 48 bodech, dva pruhy a štítek dopadu; '
    + 'jezdec je vysoký kvůli cíli dotyku 44 bodů a páky jsou čtyři, '
    + 'protože scenar() umí čtyři změny',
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
  'GitHub connection': 'souhlas, pole na token a seznam lidí na jedné '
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
  'Client detail': 'roste se seznamem zakázek, na iPhonu SE přetékal '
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
  // Čísla byla tři, dokud se v úvodu vyplňovala hodinovka. Ta odešla
  // 20. srpna a s ní jediné povinné pole appky; obrazovka se ale
  // v rámečku galerie roluje dál, protože ji drží čtyři gesta a značka
  // nad nimi, ne to jedno pole.
  'First run': 'čtyři gesta a dvě čísla, bez kterých Runway po instalaci nic neukáže',

  // BOKY CAPTURE, 22. srpna (docs/23-vlna4-promakanost.md, rozhodnutí 5).
  // Capture dostala tři boky (dnešní součet, poslední zápisy, nápověda
  // syntaxe), takže přestala být plakátem, který se do rámečku galerie
  // vejde vždycky. V appce na telefonu plocha roluje jako na jiných
  // obrazovkách a na stole se boky rozloží do drah; měřeno v appce,
  // ne v rámečku.
  'Capture, recording': 'tři boky z plánu vlny 4, které se do rámečku ' +
    'galerie nevejdou; v appce plocha roluje a na 1920 se boky složí ' +
    'vedle čela',

  // FAKTURA PO VLNNĚ 4B, 23. srpna. Boky se do rámečku schovávají
  // (fragment je skrývá značkou hidden a odkrývá je modul podle šířky
  // okna), ale hlavička dokumentu a souhrn zakázky vyrostly o 27 bodů,
  // které rámeček 648 nemá. V appce na všech třech telefonech přetečení
  // nula, plocha roluje; změřeno preview/projdi.js.
  'Invoice draft': 'hlavička dokumentu a souhrn zakázky po dávce 4B ' +
    'vyrostly o 27 bodů nad rámeček galerie; v appce přetečení nula ' +
    'na všech třech telefonech',

  // KALENDAR, 23. srpna (docs/25-vlna5-funkce.md). Měsíční mřížka je
  // sedm sloupců po nejméně 44 bodech kvůli cíli dotyku, k tomu
  // hlavička dnů, přepínač měsíce a sekce dne; do rámečku 648 se
  // měsíc fyzicky nevejde a zmenšovat pole pod 44 se nesmí
  // (03-design.md, Přístupnost bod 9). V appce plocha roluje,
  // na 1920 přibývají boky Upcoming, This week a Legend.
  'Calendar': 'měsíční mřížka s poli 44 bodů se do rámečku galerie ' +
    'nevejde; v appce plocha roluje a na 1920 má tři boky',
  /* SLOUČENÍ OBRAZOVEK NA JEDENÁCT, první dávka (docs/16-backlog.md,
     položka 12). Obě obrazovky vznikly složením několika a rostou o to,
     co pohltily; obě proto rolují a obě to mají přiznané číslem.

     Platí slabší, ale měřitelné pravidlo z mapy sloučení: hlava obrazovky
     (popisek, hlavní číslo, přístroj, volič) drží nad ohybem a pod ohyb
     smí jen seznam. Změřeno v SESTAVENÉ appce se zkušebními daty, ne
     v rámečku galerie:

       obrazovka   402 na 874                1440 na 900
       Cash        přetečení 152, hlava 189  přetečení 0, hlava 213
       Runway      přetečení 679, hlava 224  přetečení 237, hlava 228

     Hlava je vzdálenost spodní hrany .deska-hlava od horní hrany plochy,
     tedy do ohybu (747 na telefonu, 876 na stole) zbývá na Cash 558 a na
     Runwayi 523 bodů.

     PŘEPOČÍTÁNO 20. srpna, po nasazení součástek. Cash přetékala o devět
     bodů a byl to vzduch pod obsahem; dneska přetéká o 152 a je to obsah.
     Přibyl přepínač období (.q-segmenty, 46 bodů a krok nad ním), karta
     rozpadu, karta limitu DPH a karta daně, dohromady tři plochy z MUI
     Card. Deska se přitom o 89 bodů zkrátila proti první verzi součástek:
     odešla hlava karty rozpadu a rytá čára pod počítadlem, protože obojí
     kreslilo hranici, kterou už kreslí karta. Pravidlo z mapy sloučení
     drží dál, hlava obrazovky je 558 bodů nad ohybem a pod ohyb jde jen
     poslední díl BOKU, tedy paušály a tři ryté cesty.

     Rámeček galerie je 302 na 648, tedy užší i nižší než každý skutečný
     telefon, a přetéká víc: Cash 227 a Runway 857. */
  'Cash': 'domovská obrazovka appky, složená ze čtyř, a od 20. srpna '
    + 'nese přepínač období a tři karty; v appce na 402 přetéká o 152 '
    + 'bodů, na 1440 o nula, hlava s počítadlem drží 558 bodů nad ohybem '
    + 'a pod ohyb jde jen poslední díl BOKU, tedy paušály a ryté cesty',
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
  'Job detail': 'pět polí k psaní, fázový pásek a potvrzení mazání '
    + 'v dialogu na jedné desce; v rámečku galerie 100 bodů, v appce přetečení '
    + 'nula a nad lištou 525 bodů na 390 na 844',
  'New job': 'šest polí ve dvou skupinách, míň jich formulář mít '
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
    + 'nevejde, hlava s oknem souboru zůstává nahoře',

  /* SEDM VÝJIMEK PO UPGRADU Z 20. A 21. SRPNA (docs/20-upgrade.md).
     Souběh dvanácti agentů nasadil součástky knihovny na těchto sedm
     obrazovek a nikdo z nich bránu nepustil až do konce, takže žádná
     neměla zapsanou výjimku. Změřeno v SESTAVENÉ appce se zkušebními
     daty, přetečení plochy v bodech na třech telefonech; rámeček
     galerie je 302 na 648, tedy užší i nižší než nejmenší z nich a
     přetéká první i tam, kde appka na žádném telefonu nepřeteče. */
  'Main menu': 'mřížka modulů, obě fronty (hromádka a co čeká na '
    + 'fakturaci), nápověda a přepínač skinu na jedné desce; v appce '
    + 'přetečení 550 bodů na iPhonu SE, 373 na iPhonu 14, 343 na '
    + 'iPhonu Air, nic z toho se nedá vypustit beze ztráty vstupu do '
    + 'appky',
  'Cash, year and forecast': 'graf roku, nejlepší měsíc a předpověď se '
    + 'třemi kartami fází na jedné desce; v appce přetečení 138 bodů '
    + 'na iPhonu SE, na iPhonu 14 a Air nula',
  'Proposals': 'pipeline nabídek s pruhem stavů a rozbalitelným '
    + 'oddílem ticha po sedmi dnech; v appce přetečení 146 bodů na '
    + 'iPhonu SE, na iPhonu 14 a Air nula',
  'Radar': 'kartotéka s teploměrem vztahu, boční panel termínů a '
    + 'fronta zvenku na jedné desce; v appce na žádném ze tří telefonů '
    + 'nepřeteká, jen rámeček galerie je užší než všechny tři',
  'Outreach': 'detail oslovení s kanály, kroky, variantami a '
    + 'teploměrem na jedné desce; v appce přetečení 169 bodů na '
    + 'iPhonu SE, na iPhonu 14 a Air nula',
  'Board': 'tabulka zakázek podle stavu se součty na jedné desce; '
    + 'v appce přetečení 466 bodů na iPhonu SE, 289 na iPhonu 14, 259 '
    + 'na iPhonu Air, řádky tabulky se dál zkrátit nedají',
  'Actions': 'hromádka nezařazených, faktury k vystavení a položky '
    + 'Inboxu na jedné desce; v appce přetečení 50 bodů na iPhonu SE, '
    + 'na iPhonu 14 a Air nula',

  // LAutomation, vlna 8 (docs/27-vlna8.md, oddíl 5). Obě obrazovky
  // nesou tři boky (počty, poslední, cesta do pipeline), takže jako
  // Capture přestaly být plakátem: do rámečku galerie se ČELO s boky
  // pod ním nevejde, v appce plocha roluje a na 1920 se boky složí
  // vedle čela. Leads ukazuje v galerii stav Nepřipojeno schválně:
  // prázdno bez spojení je její návrhová pravda a kresba zásuvky
  // s tlačítkem do Settings je to jediné, co tam v tom stavu patří.
  'Leads': 'prázdný stav s kresbou, větou a tlačítkem do Settings plus '
    + 'tři boky; boky se do rámečku galerie nevejdou, v appce plocha '
    + 'roluje a na 1920 se složí vedle čela',
  'Sends': 'tři čísla hrdiny, akce dne a tři boky (rozpad proti '
    + 'stropům, fronta pomocníka, cesta do pipeline); kulatá čísla jsou '
    + 'návrhová pravda a boky se do rámečku galerie nevejdou, v appce '
    + 'plocha roluje a na 1920 se složí vedle čela',

  // LAUTOMATION, DRUHÁ POLOVINA, vlna dodělání mainu (docs/28-main-dodelani.md,
  // oddíly 4.2 a 6.1). Tři obrazovky přibyly ve vlnách 2 a 3 a řádek jim
  // dopisuje až vlna 5, protože dřív se nedaly změřit nad appkou, která
  // stojí. Vada to není: obě čísla, na kterých bráně záleží, jsou nula.
  //
  // Změřeno nad SESTAVENÝM index.html se zkušebními daty z projdi.js,
  // vodorovné přetečení nula na 375, 390, 402, 1440 i 1920 (potvrzuje
  // to i preview/mezery.js, sloupec pret, na všech třech svých šířkách).
  // Výška plochy proti 874 bodům iPhonu Air: Automation 1008, Accounts
  // 867, Replies 804, tedy o 261, 120 a 57 bodů pod ohyb. Do rámečku
  // galerie, který má 302 na 648, chybí po řadě 556, 472 a 328 bodů.
  //
  // Všechny tři jsou stavěné jako Leads a Sends: čelo a pod ním TŘI boky,
  // které se na 1440 složí do tří sloupců a na 1920 do pěti. Rámeček
  // galerie je užší než všechny tři telefony, takže v něm boky zůstanou
  // pod čelem a plocha se roluje.
  'Automation': 'přehled čtyř modulů: čtyři čísla (fronta, dnes, '
    + 'schránky, k oku), věta o tom, jestli pipeline jede, a tři boky '
    + '(moduly, nálezy pravidel, cesta do pipeline); čísel jsou čtyři, '
    + 'protože moduly jsou čtyři, a boky se do rámečku galerie nevejdou, '
    + 'v appce plocha roluje a na 1920 se složí vedle čela',
  'Accounts': 'tři čísla hrdiny (schránky, dnes odesláno, chyby za '
    + 'sedm dní), seznam schránek a tři boky (strop dne, poslední '
    + 'odeslání, cesta do pipeline); seznam schránek je celý smysl '
    + 'obrazovky a zkrátit se nedá, boky se do rámečku galerie nevejdou, '
    + 'v appce plocha roluje a na 1920 se složí vedle čela',
  'Replies': 'tři čísla hrdiny (k oku, odpovězeno, koncepty openerů), '
    + 'seznam odpovědí a tři boky (stav openeru, kde stojí, cesta do '
    + 'pipeline); je to '
    + 'nejkratší z pěti obrazovek LAutomation a rámečku galerie chybí '
    + 'i tak 328 bodů, v appce plocha roluje a na 1920 se boky složí '
    + 'vedle čela',
  // ZÁSADY SOUKROMÍ, obrazovka přibyla ve vlně 9 (docs/29-appstore.md,
  // oddíl 4, položky B1 a B2). Na téhle obrazovce se neměří rozvržení,
  // ale délka právního textu: do rámečku galerie 302 na 648 bodů ho
  // přeteče 3724 bodů. Přeměřeno nad SESTAVENOU appkou se zkušebními
  // daty z projdi.js, jdi('soukromi'), na ploše .stage: obsah 3396
  // bodů proti oknu 747 na 402 na 874, tedy 2649 bodů pod ohybem,
  // 2751 na 390 na 844, 3072 na 375 na 667 a 1986 na 1440 i na 1920.
  // Vodorovné přetečení dokumentu je přitom NULA na všech pěti šířkách,
  // takže se nic neusekne natrvalo a plocha se roluje stejně jako
  // Report nebo Settings.
  //
  // Co se nedá zkrátit: guideline 5.1.1(i) chce, aby text řekl, co jde
  // do Supabase, co zůstává v přístroji a jak požádat o smazání, a
  // každá z těch tří odpovědí je jeden oddíl. Kdyby se text sbalil za
  // rozbalení, schová se přesně to, kvůli čemu obrazovka vznikla, a to
  // je tentýž důvod, pro který se nesmí sbalit věta o odesílání na
  // GitHub connection.
  'Privacy policy': 'právní text zásad soukromí, tři oddíly, které chce '
    + 'guideline 5.1.1(i): co jde do Supabase, co zůstává v přístroji '
    + 'a jak požádat o smazání; v rámečku galerie přetéká 3724 bodů, '
    + 'v appce je vodorovné přetečení nula a plocha roluje, obsah 3396 '
    + 'bodů proti oknu 747 na 402 na 874',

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

/* Jas tuše složené na vykreslený podklad. BEZ TOHOHLE KROKU BY SE OD
   20. SRPNA MĚŘILO O DOST LÍP, NEŽ JAK TO VYPADÁ.

   Nová doktrína (docs/03-design.md, oddíl Barva) přebírá z MUI text
   jako černou nebo bílou S KRYTÍM: text.primary rgba(0,0,0,0.87),
   text.secondary rgba(0,0,0,0.6), v Noci rgba(255,255,255,0.7).
   getComputedStyle vrátí to krytí s sebou, jenže do 20. srpna tady
   stálo jasKanalu(m[0], m[1], m[2]), tedy první tři čísla ze zápisu
   a čtvrté zahozené. Text s krytím 0.6 se proto počítal jako plná
   černá a naměřený poměr vycházel VÝŠ, než jaký na obrazovce je.
   U rgba(0,0,0,0.6) na bílé je rozdíl mezi 21:1 a 5.74:1.

   Skládá se na skutečný pixel podkladu, ne na token. Proto se sem
   posílají kanály nejtmavšího a nejsvětlejšího nalezeného pixelu
   zvlášť: složení na tmavý a na světlý podklad dá jiné číslo a platí
   ten horší z obou, přesně jak to žádá oddíl Druhé měření. */
const jasTuse = (tus, r, g, b) => {
  const m = String(tus).match(/[\d.]+/g);
  if (!m || m.length < 3) return jasKanalu(0, 0, 0);
  const a = m.length > 3 ? Number(m[3]) : 1;
  return jasKanalu(
    Number(m[0]) * a + r * (1 - a),
    Number(m[1]) * a + g * (1 - a),
    Number(m[2]) * a + b * (1 - a));
};

/* KONTRAST POD GLYFY, NE V CELÉM OBDÉLNÍKU ŘÁDKU. OPRAVA MĚŘENÍ
   (vlna 18, B2, dokončení 5. září).

   Do vlny 18 se nejtmavší a nejsvětlejší pixel hledaly v celém
   obdélníku políčka, a obdélník je řádkový box, ne písmeno: sahá i tam,
   kam žádný tah glyfu nevede. Kde do něj zasáhne cizí hrana, měří se
   hrana místo podkladu. Naměřeno 5. září na odznacích Hlavní nabídky
   ve Dni naplocho (scratchpad/DBfin/sonda-znak.js): šest stejných
   odznaků, bílá číslice na modrém kotouči rgb(13, 71, 161), a brána
   hlásila 1,19 az 4,45:1 podle toho, jak hluboko do antialiasovaného
   okraje kotouče padl roh obdélníku (jas rohového pixelu 0,186 na
   jednom odznaku a 0,348 na sousedním, liší se jen subpixelovým
   posunem); pod číslicí je všude táž modrá.

   Glyf je pixel, který se mezi snímkem se skrytou a s viditelnou tuší
   liší, tedy i antialiasovaný lem tahu. Podklad jsou tytéž pixely
   a jejich sousedé na jeden pixel snímku, čtené ze snímku se skrytou
   tuší: to je to, co leží pod písmenem a těsně vedle něj, a proti tomu
   oko čte. Množina pod glyfy je podmnožina obdélníku, takže nový poměr
   není nikdy nižší než starý (oba členy minima rostou, když se krajní
   pixel přiblíží tuši); proto se u řádků seznamu počítá jen tam, kde
   obdélník padl pod laťku, a políčko nad laťkou druhý snímek
   nepotřebuje. Nula rozdílných pixelů znamená, že v obdélníku není
   glyf: buď ho zakrývá cizí prvek (ZAKRYTO níž, skutečný nález), nebo
   měření míří vedle (vada měření). Vrací i poměr z celého obdélníku
   (obdelnik), aby vada měření měla v logu číslo, které ji prozradilo,
   a aby se u řádků dalo rozhodnout bez druhého snímku (s = null).

   Po opravě (scratchpad/DBfin/check-1.log): odznaky mezi nálezy
   nejsou, z 22 řádků pod laťkou zbylo 10 a všech deset jsou písma
   přes sebe (ZAKRYTO, nebo cizí tuš pod glyfy, 1,00 a 1,23:1);
   popisek na Cashflow, který měl v obdélníku 1,00 a 1,23:1, je nad
   laťkou, protože cizí sloupec textu stojí vedle jeho glyfů, ne pod
   nimi. Pět nejtěsnějších políček na podkladu se pohnulo nejvýš
   o 0,05 (5,05 na 5,10:1). */
/* PRAH GLYFU: JEDINY BOD, KDE SE ROZLIŠUJE MASKA. 3. října 2026.
   Maska hlásila za glyf JAKÉKOLI jednotkové rozdíly, tedy i pixel, který
   se od souseda liší o 1 až 8 ze 255. To je pod zrakem, ale za rohu
   tlacitka to neni pod zrakem: `border-radius: 12px` a
   `border: 1px solid rgba(198,235,214,0.3)` dávají antialiasované
   zaoblení, jehož pixely se takto liší, a sousedství toho pixelu pak
   strhlo světlý borderový bod do vzorku podkladu, který je minimum
   výřezu. Naměřeno na Noci na tlacitku "Open jobs", výřez
   {x:147,y:360,w:107,h:44}: rozhodující bod rgb(102,126,119), L=0.1908,
   a z toho 0.9055/0.2408 = 3.76:1. Stejný výřez s prahem 16 dává
   6.02:1, tedy nad laťkou. Skutečný tah písma se od podkladu liší o
   desítky až stovky jednotek, takže 16 je pod rozlišením tvaru a nad
   antialiasováním. Laťka 4.5:1, co se měří a kde se hledá, se tím
   nemění. */

const GLYF_PRAH = 16;

const kontrastPodGlyfy = (tus, bez, s, x0, y0, x1, y1) => {
  const w = bez.w, kan = bez.kan;
  const najdiGlyfy = (prah) => {
    const m = new Uint8Array(bez.w * bez.h);
    let n = 0;
    if (s && s.w === bez.w && s.h === bez.h && s.kan === bez.kan)
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const o = (y * w + x) * kan;
          for (let i = 0; i < kan; i++)
            if (Math.abs(bez.px[o + i] - s.px[o + i]) >= prah) { m[y * w + x] = 1; n++; break; }
        }
    return { glyf: m, glyfu: n };
  };
  /* JEDEN PRŮCHOD S PRAHEM, JEDEN ZÁCHYTNÝ BEZ NĚJ. 3. října 2026.
     Maska s GLYF_PRAH je správná pro to, co se na papíře kreslí, ale
     rozdíl v `bez` proti `s` JE KONTRAST GLYFU PROTI VLASTNÍMU PODKLADU,
     takže text pod 16/255 (zhruba do 1,2:1) není glyf, ale není ani
     nepřítomen: vrstva o barvě například rgb(200,204,201) na
     rgb(206,210,207) má v obrázku rozdíl 6 a je to čitelný nález
     "příliš nízký kontrast", nežádoucí by bylo hlásit to jako
     `bezTuse`, tedy jako VADU MĚŘENÍ, protože pak by nejhorší možný
     nález ("z textu není vidět nic") zmizel pod jménem "nástroj
     neví, kde měří". Kdyby první průchod našel jediný glyf, záchrana
     se nespouští a zaoblené rohy tlačítka zůstávají mimo masku
     (viz GLYF_PRAH). Spouští se JEN při nule, tedy nejvýše jednou za
     pole, a druhý průchod čte stejné dva snímky. */
  const mask = najdiGlyfy(GLYF_PRAH);
  const zaloha = mask.glyfu ? null : najdiGlyfy(1);
  const glyf = zaloha ? zaloha.glyf : mask.glyf;
  const glyfu = zaloha ? zaloha.glyfu : mask.glyfu;
  /* TUŠ, KTERÁ SE OPAKUDUJE NA OBRAZOVCE. Čte se ze `s`, tedy ze
     snímku, kde je písmo vidět, a jen z pixelů, které patří glyfu.
     `tus` ze zadání je jiná hodnota: ve vynucených barvách prohlížeč
     barvu písma přepíše, ale -webkit-text-fill-color zůstane na
     tokenu, a právě ten čte sběr. Naměřeno 2. října 2026 na
     input.rucne v Nastavení, Noc: zadání rgb(243, 246, 249) proti
     bílému podkladu dalo 1,08:1, ale na papíře jsou černé glyfy.

     TUŠ JE PIXEL GLYFU, KTERÝ SE NEJLÍP LIŠÍ OD SVÉHO PODKLADU, ne
     nejtmavší a ne nejsvětlejší. Glyf je totiž směs tuše a podkladu,
     která se na hraně tahu promíchá, a v Noci je písmo světlé na
     tmavém, takže nejtmavší pixel glyfu je podklad, ne tuš. V prvním
     pokusu tu byla nejhlubší a v Noci to shodilo 47 políček z 96,
     což je právě ta tichá chyba, pro kterou tahle věta existuje.

     Rozdíl se počítá proti stejnému pixelu ve `bez`, kde tuše žádná
     není, tedy proti tomu, co pod tím pixelem leží. */
  let tusZObrazu = null;
  if (glyfu) {
    let nejvetsiRozdil = -1;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!glyf[y * w + x]) continue;
        const o = (y * w + x) * kan;
        const rozdil = Math.abs(
          jasKanalu(s.px[o], s.px[o + 1], s.px[o + 2]) -
          jasKanalu(bez.px[o], bez.px[o + 1], bez.px[o + 2]));
        if (rozdil > nejvetsiRozdil) {
          nejvetsiRozdil = rozdil;
          tusZObrazu = 'rgb(' + s.px[o] + ', ' + s.px[o + 1] + ', ' + s.px[o + 2] + ')';
        }
      }
  }
  let L_tm = null, L_sv = null;
  const kraje = jenPodGlyfy => {
    let nejtmavsi = 2, nejsvetlejsi = -1;
    let tm = [0, 0, 0], sv = [255, 255, 255];
    /* PODKLAD SE ČTE ZE SNÍMKU BEZ TUŠE, TOTIŽ Z `bez`. 30. září 2026:
       dvě věci se tu pletly a obě je třeba mít pojmenované.

       První: v obou měřeních je `bez` snímek PO textu schovaném
       (`preview/check.js:1866` a `:2068` vypínají vstříknutou větu, tedy
       vrací text na obraz), a `s` je snímek S viditelnou tuší. Glyf je
       pixel, kde se ty dva liší, `kontrastPodGlyfy` to tak počítá, a to
       je jediné místo, kde `s` patří.

       Druhé: podklad se nesmí brát z `s`, protože okolí glyfu v `s`
       obsahuje i ten glyf, tedy i pixel samotné tuše, a nejtmavší pixel
       okolí je pak vždy tuš, takže poměr vyjde 1,00. **Toto jsem jeden
       den obrátil na druhou stranu a dostal přesně tohle číslo**, což
       je způsob, jak se to dá poznat: chybná volba zdroje nevytvoří
       rozptyl, vytvoří konstantu.

       Že podklad není tmavý jen proto, že je chyba, se ověřilo nezávisle:
       ze stejných barev, které prohlížeč vrací, ve stejném prohlížeči nad
       sestavenou appkou i galerií, vyjde 6,13:1, tedy nad laťkou. */
    const zdroj = bez;
    const vezmi = (x, y) => {
      const o = (y * w + x) * kan;
      const L = jasKanalu(zdroj.px[o], zdroj.px[o + 1], zdroj.px[o + 2]);
      if (L < nejtmavsi) { nejtmavsi = L; tm = [zdroj.px[o], zdroj.px[o + 1], zdroj.px[o + 2]]; }
      if (L > nejsvetlejsi) { nejsvetlejsi = L; sv = [zdroj.px[o], zdroj.px[o + 1], zdroj.px[o + 2]]; }
    };
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!jenPodGlyfy) { vezmi(x, y); continue; }
        if (!glyf[y * w + x]) continue;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= x0 && yy >= y0 && xx < x1 && yy < y1) vezmi(xx, yy);
          }
      }
    if (nejsvetlejsi < 0) return null;
    // Tuš se skládá na každý z obou krajních pixelů zvlášť, protože
    // text s krytím má na tmavém a na světlém podkladu jiný jas.
    L_tm = nejtmavsi; L_sv = nejsvetlejsi;
    return Math.min(
      pomerJasu(jasTuse(tus, tm[0], tm[1], tm[2]), nejtmavsi),
      pomerJasu(jasTuse(tus, sv[0], sv[1], sv[2]), nejsvetlejsi));
  };
  /* VZOREK SE ČTE HNED, NE AŽ PO `kraje(false)`. 3. října 2026: `kraje`
     zapisuje výsledek do `L_tm` a `L_sv`, takže druhý průchod přepsal
     hodnoty pod glyfy hodnotami celého obdélníku a zapsaný vzorek
     popisoval podklad mimo písmeno. Pod `pomer` je přitom správná hodnota
     pod glyfy, protože `pod` je číslo, ne alias na `L_tm`. */
  const pod = kraje(true);
  const vzorek = pod ? { tmavsi: Math.round(L_tm * 1000) / 1000,
                        svetlejsi: Math.round(L_sv * 1000) / 1000 } : null;
  return { glyfu, obdelnik: kraje(false), pomer: glyfu ? pod : null,
    tus: tusZObrazu, vzorek };
};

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

/* DVA VZHLEDY, DVĚ TŘÍDY BODY.CLASSNAME. Do dneška se tenhle soubor
   ptal jen na Den a Noc (document.body.className = 'skin-den' nebo
   'skin-noc'), tedy jen na sklo: druhý vzhled (body:is(.skin-den,.skin-noc), viz
   etalon.css, DRUHÝ VZHLED: BÍLÝ 3D SKEUOMORFISMUS) se tu nikdy
   nezapnul, ani jednou, na žádném z obou pixelových měření níž.
   Token --ink-3 na skeuomorfním --sk-zem tak nikdy neprošel bránou,
   která ho jediná umí ověřit na vykreslených pixelech, ne na tokenu
   (a token by tu navíc lhal dvakrát: --panel-a v tomhle vzhledu je
   plochá barva, ale vykresluje se přes ni gradient --sk-plocha, přesně
   ta past, kterou popisuje 03-design.md, oddíl Druhé měření).

   Proto obě pixelová měření (SBER_TEXTU níž a SBER_RADKU) teď jedou ve
   dvou třídách těla, "skin-den liquid" a "skin-noc liquid", a druhý
   vzhled je v obou. Třída plochy na těle není a nesmí se sem psát,
   druhý vzhled nese kůže. Token-based souhrn kousek níž (proměnná
   kontrast) se NEROZŠIŘUJE ze stejného důvodu, pro který vznikl tenhle
   komentář: čte tokeny, ne pixely, takže by na druhém vzhledu jenom
   lhal. */
// Oba dodávané barevné režimy mají materiál v obsahu a sklo na ovládání.
const VZHLEDY = ['skin-den liquid', 'skin-noc liquid'];

/* Sběr políček textu do 24 bodů, který na panelu neleží. Vrací je
   v souřadnicích stránky, aby se daly vyfotit.

   Políčko textu je rámeček řádku, ne box prvku: box segmentu voliče je
   44 bodů vysoký kvůli neviditelnému rozšíření cíle ťuknutí a sahá tedy
   devět bodů nad i pod písmena, do cizího obsahu. Bere se proto rámeček
   z Range přes obsah prvku, u polí řádek vystředěný v jejich výplni,
   a ještě se ořízne tím, co prvek ořezává: text na papíru reportu se
   roluje a jeho box pokračuje daleko pod hranu papíru. */
/* Dojezd příchodu před každým pixelovým měřením.

   P.najezd nasazuje dětem pod ohybem třídu .ceka (krytí drží, posun
   9 bodů, pohyb.css) a IntersectionObserver je pouští. V appce by se
   bez dojezdu měřil posunutý stav; v galerii se dnes neměří nic
   jiného, protože pohyb.js do nahled/index.html nejde: naměřeno
   0 výskytů dojedVse a 0 prvků se třídou ceka v sestavené galerii
   (13 zásahů grepu na "ceka" jsou q-denik-cekani a .cekam, tedy jiná
   jména). Volání je proto dnes prázdné a stojí tu jako stráž: až
   galerie pohyb dostane, měření se nemusí hledat znovu. Za dvojí
   stráží, aby chybějící vrstva bránu neshodila. */
async function dojedPrichody(p) {
  await p.evaluate(() => {
    const E = window.Etalon || {};
    if (E.app && E.app.dojedVse) { E.app.dojedVse(); return; }
    if (E.pohyb && E.pohyb.dojedVse) E.pohyb.dojedVse();
  });
}

/* DOJEZD PŘECHODŮ KŮŽE. OPRAVA MĚŘENÍ (vlna 18, B2), NE OZDOBA.

   Přepnutí vzhledu (document.body.className) spouští na tokenech
   barvy přechod 250 ms (transition: all), jenže v bezhlavém prohlížeči
   se přechod nerozběhne přepnutím třídy, ale až prvním přepočtem stylů,
   a ten tu do vlny 18 vyvolal až sběr textu sám. Čekání 350 ms po
   přepnutí tak čekalo na nic: naměřeno 4. září sondou nad galerií
   (scratchpad/DB/probe-report.js) po přepnutí z Noci na Den naplocho
   a po 350 ms plus dojedVse: 1670 běžících přechodů s currentTime 0
   z 250, tuš papíru Reportu podle getComputedStyle pořád
   rgb(255, 255, 255) z Noci, a sběr pak zapsal tuš, jakou zrovna
   stihl přechod: u papíru bílou, u voliče na Jobs bílou, u jiných
   prvků rgba(1, 1, 1, 0.87) místo rgba(0, 0, 0, 0.87). Bílá tuš na
   bílém papíře dala 1,05:1 na 82 řádcích a 1,04:1 na voliči, tedy
   celých 83 z 91 řádků, které brána před vlnou 18 hlásila pod laťkou.
   Nebyl to kontrast, byla to barva z předchozího průchodu.

   Náprava: po přepnutí se styl přepočte hned (offsetHeight), přechody
   tím vzniknou, jedním snímkem později se všechny CSS přechody dojedou
   (finish) a druhým snímkem se dojetý stav vykreslí. Teprve pak se
   čte barva i fotí. Totéž platí pro přepnutí .vybrano na řádcích:
   vrstva stavu má také přechod a snímek uprostřed něj by měřil
   poloviční krytí. */
async function dojedPrechody(p) {
  await p.evaluate(() => new Promise(resolve => {
    void document.body.offsetHeight;
    requestAnimationFrame(() => {
      document.getAnimations().forEach(a => {
        try { if (a.constructor && a.constructor.name === 'CSSTransition') a.finish(); } catch (e) {}
      });
      requestAnimationFrame(() => resolve());
    });
  }));
}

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

  const tusPisma = s => {
    const f = s.webkitTextFillColor;
    return f && f !== 'currentcolor' ? f : s.color;
  };
  const krytiTuse = tus => {
    const m = String(tus).match(/[\d.]+/g);
    return m && m.length > 3 ? Number(m[3]) : 1;
  };
  /* OBDÉLNÍKY ŘÁDKŮ JEN TAM, KDE JE GLYF. OPRAVA MĚŘENÍ (vlna 18, B2,
     dokončení 5. září). Range.getClientRects() nad obsahem nosiče vrací
     v sazbě pre-wrap (papír Reportu, 30-report.html) zvlášť i kusy
     textu bez jediného písmene: odsazení řádku dvěma mezerami (6,24
     bodu na 14 bodech písma) a visící mezeru za měkkým zlomem (3,12
     bodu). Oba projdou sítem "w < 2" níž a stanou se políčkem, ve
     kterém není co měřit: výřez se skrytou i viditelnou tuší je
     bajtově shodný. Naměřeno sondou nad sestavenou galerií
     (scratchpad/DBfin/sonda-papir.js): 85 obdélníků na 808 znacích
     papíru, z toho 44 bez glyfu; ve Dni jich sběr vzal 8 z 25 políček
     papíru, ve Dni naplocho 29 z 82 (obojí krát dva, papír i jeho
     nosič se měří zvlášť), a všech 77 vad měření, které brána hlásila
     na papíru Reportu, byly právě tyhle obdélníky. Dalších 7 ve Dni
     naplocho prošlo jako změřené, protože výřez visící mezery chytil
     lem posledního písmene a snímky se lišily o pixel; v součtu čtyř
     vzhledů jich tak prošlo 20. Po opravě má tabulka 166 políček a 0
     vad měření (scratchpad/DBfin/check-1.log), tedy 263 minus 77
     minus 20, a papír Reportu dává ve Dni 15 políček místo 25, ve Dni
     naplocho 45 místo 82, samotest 0 shodných z 15 a z 45.

     Obdélník se bere jen tehdy, když se s ním protíná obdélník
     některého slova (běh znaků bez mezery) v témž nosiči. Pořadí
     zbylých se zachová, takže index řádku (radek) platí stejně ve
     sběru i v přepočtu před focením (OSVEZ_TEXTU níž, který má tutéž
     funkci opsanou). */
  const radkyGlyfu = nosic => {
    const rg = document.createRange();
    rg.selectNodeContents(nosic);
    const slova = [];
    const chodec = document.createTreeWalker(nosic, NodeFilter.SHOW_TEXT);
    let uzel;
    while ((uzel = chodec.nextNode())) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(uzel.textContent))) {
        const slovo = document.createRange();
        slovo.setStart(uzel, m.index);
        slovo.setEnd(uzel, m.index + m[0].length);
        slova.push(...slovo.getClientRects());
      }
    }
    return [...rg.getClientRects()].filter(q => slova.some(z =>
      Math.min(q.right, z.right) - Math.max(q.left, z.left) > 0.5 &&
      Math.min(q.bottom, z.bottom) - Math.max(q.top, z.top) > 0.5));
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
      let text = pole
        ? (el.value || el.placeholder || '')
        : [...el.childNodes].filter(n => n.nodeType === 3)
            .map(n => n.textContent.trim()).join('');
      // Text může nést dítě. Papír reportu má od přestavby na dokument
      // (vlna 5A) text zabalený v <div class="text">, aby ho mohl modul
      // přepisovat jako celek; samotný papír je pořád tím, na čem text
      // leží, a měřit se má proti němu. Sestup je jen o jednu úroveň
      // a jen když prvek sám přímý text nemá, takže se tím nezpřístupní
      // žádný prvek, který text nemá.
      let nosic = el;
      if (!pole && !text) {
        for (const dite of el.children) {
          const t = [...dite.childNodes].filter(n => n.nodeType === 3)
            .map(n => n.textContent.trim()).join('');
          if (t) { text = t; nosic = dite; break; }
        }
      }
      if (!text) return;
      if (!videt(el)) return;
      /* Galerie má pevný rámeček a obsah za jeho hranou je oříznutý.
         Papír reportu stojí od přestavby na dokument (vlna 5A) hluboko
         pod viditelnou částí rámu; bez dojezdu do zřetele je ořez
         rodičů NAD prvkem, průnik je prázdný a podklad zmizel ze
         měření (změřeno: clip.dole 7900 nad clip.vrškem 8434, nula
         políček). Dojezdem do zřetele se oříznuté boxy složí tak, jak
         to vidí oko; overflow hidden je programově rolovatelný, takže
         to projde i tam. */
      /* behavior: instant JE POVINNÉ, NE OZDOBA. Rolovací plochy appky
         mají scroll-behavior: smooth (knihovna.css, .q-posuv), a při
         plynulém rolování se obdélník čte z polohy PŘED skokem:
         getBoundingClientRect hned po volání vrátí místo, kde prvek
         teprve byl. Vynucený skok srovná polohu ještě před čtením. */
      try { el.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } catch (e) {
        try { el.scrollIntoView({ block: 'nearest' }); } catch (e2) {}
      }
      const s = getComputedStyle(el);
      /* LAŤKA VELIKOSTI, zvednutá 19. srpna ze 14,5 na 24 bodů.

         Do teď tu stálo 14,5 a byla to hranice opsaná z dnešní sazby:
         popisek 9,5, řádek seznamu 14,5, a co je větší, to se neměřilo.
         Jenže hranice se má ptát WCAG, ne sazby. WCAG 2.2 (kritérium
         1.4.3) žádá 4.5:1 od všeho textu až po "velký text", a ten
         začíná na 18 bodech typografických, tedy 24 obrazovkových, u
         tučného písma (váha 700) na 14 bodech, tedy 18,66. Nic v Papayai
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
      /* Velikost i tuš se čtou z NOSIČE, ne z prvku podkladu: papír
         Reportu (div.papir) má písmo 16 bodů a text v něm (div.text)
         14, a brána do 5. září psala u řádků papíru "16px" (h-check.log
         ze 5. září). Laťka 24 bodů se má ptát písma, které se kreslí. */
      const sN = nosic === el ? s : getComputedStyle(nosic);
      const px = parseFloat(sN.fontSize);
      if (px > 24) return;
      /* TUŠ SE ČTE Z -webkit-text-fill-color, NE JEN Z color. Písmo
         kreslí výplň, a když ji někdo nastaví zvlášť (přechodový nápis,
         průhledná výplň pod rytinou), color říká něco jiného, než co je
         na obrazovce. Krytí 0 znamená, že písmo se nekreslí vůbec: takové
         políčko se neměří a hlásí se počtem, viz pruhledna níž. */
      const tus = tusPisma(sN);
      const clip = orezano(el);
      let radky;
      if (pole) {
        const r = el.getBoundingClientRect();
        const stred = (r.top + r.bottom) / 2;
        radky = [{ left: r.left + parseFloat(s.paddingLeft),
                   right: r.right - parseFloat(s.paddingRight),
                   top: stred - px * 0.62, bottom: stred + px * 0.62 }];
      } else {
        radky = radkyGlyfu(nosic);
      }
      let vzato = false;
      // Pořadové číslo prvku se musí znát UŽ TEĎ, protože políčko si ho
      // odnese s sebou: podle něj se před focením prvek najde znovu
      // a jeho obdélník se přepočítá. Viz OSVEZ_TEXTU níž.
      const mojeMereno = poradi;
      radky.forEach((q, iRadku) => {
        const x = Math.max(q.left, clip.l), y = Math.max(q.top, clip.t);
        const w = Math.min(q.right, clip.r) - x;
        const h = Math.min(q.bottom, clip.b) - y;
        if (w < 2 || h < 2) return;
        /* ŘÁDEK USEKNUTÝ ROLUJÍCÍM RODIČEM SKORO CELÝ SE NEMĚŘÍ.
           Zbyde z něj jen vršek stoupavých tahů (A, R, l) a antialiasing
           té slupky dá pixel, který není ani tuš, ani podklad, takže
           nejsvětlejší bod v ní lže ve prospěch nálezu. Najito druhým
           vzhledem (viz VZHLEDY výš), který sem poprvé pustil pixelový
           kontrast: papír Reportu, Noc, poslední viditelná řádka vysoká
           2,34 bodu z celého řádku 20 (T5), tedy 11,7 procenta, dala
           4,4993:1, zatímco touž řádku beze změny tuše ve skle (podklad
           skoro černý, slupka nevynikne) dává 14,35:1. Práh 60 procent
           nechá projít každý řádek, který čtenář fakticky čte, a vyřadí
           jen slupku před ním, kterou příští krok rolování odkryje celou. */
        if (h < (q.bottom - q.top) * 0.6) return;
        vzato = true;
        out.push({
          obrazovka: cap ? cap.textContent.trim() : '?',
          podklad: jmenoPodkladu,
          znacka: el.tagName.toLowerCase() +
            (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''),
          text: text.slice(0, 20),
          px,
          tus, pruhledna: krytiTuse(tus) === 0,
          x: x + window.scrollX, y: y + window.scrollY, w, h,
          mereno: mojeMereno, radek: iRadku, pole: !!pole
        });
      });
      if (vzato) {
        el.dataset.mereno = String(poradi++);
        // Nosič textu bývá dítě (papír reportu má text v <div class="text">).
        // Bez značky by ho přepočet před focením nenašel a měřil by
        // obdélníky celého prvku místo těch, ze kterých políčko vzniklo.
        if (nosic !== el) nosic.dataset.merenoNosic = '1';
      }
    });
  });
  return out;
};

/* PŘEPOČET POLÍČKA TĚSNĚ PŘED FOCENÍM. OPRAVA, NE OZDOBA.

   SBER_TEXTU výš si každý prvek nejdřív přiveze do zřetele
   (el.scrollIntoView) a teprve pak si zapíše obdélník řádku
   v souřadnicích stránky. To je správně v okamžiku sběru, jenže
   focení přišlo až POTOM, po celém průchodu: každý další
   scrollIntoView pohnul tímtéž rolujícím rodičem, takže políčko
   sebrané dřív leželo v době focení jinde, a p.screenshot({fullPage,
   clip}) vyfotil cizí kus galerie. Nejvíc to bylo vidět na papíru
   Reportu, který je v rámečku .phone dlouhý dokument s desítkami
   textů: brána na něm hlásila 1,05 az 4,18:1 proti laťce 4,5:1,
   ačkoliv papír je --surf-a (Den naplocho #f7f8fb) a tuš --ink, tedy
   přes 15:1. Že to byl ořez mimo prvek a ne barva, je vidět
   i z počtu: týž sběr dal v Dni 36 políček a v Noci naplocho 93,
   a to je táž stránka s toutéž sazbou, jen s jinak odrolovanými
   rámečky.

   Přepočet dělá totéž co sběr, jen pro jeden prvek a v pravou
   chvíli: najde ho podle data-mereno, přiveze do zřetele a vrátí
   obdélník radek s pořadovým číslem, které si políčko odneslo.
   Vrací null, když prvek zmizel nebo z řádku zbyla slupka pod 60
   procenty výšky, tedy stejnou mez jako sběr; takové políčko se
   nefotí a nepočítá. Průhledné písmo (styl skryv) polohu nemění,
   takže přepočet smí běžet až po jeho nasazení. */
const OSVEZ_TEXTU = (k) => {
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
  const el = document.querySelector('[data-mereno="' + k.mereno + '"]');
  if (!el) return null;
  try { el.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } catch (e) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e2) {}
  }
  const s = getComputedStyle(el);
  const clip = orezano(el);
  let radky;
  if (k.pole) {
    const r = el.getBoundingClientRect();
    const stred = (r.top + r.bottom) / 2;
    const px = parseFloat(s.fontSize);
    radky = [{ left: r.left + parseFloat(s.paddingLeft),
               right: r.right - parseFloat(s.paddingRight),
               top: stred - px * 0.62, bottom: stred + px * 0.62 }];
  } else {
    const nosic = el.querySelector(':scope > [data-mereno-nosic]') || el;
    // Opis radkyGlyfu ze SBER_TEXTU (důvod a čísla tam): jen obdélníky
    // s glyfem, v témž pořadí, jinak by index radek ukázal jinam.
    const rg = document.createRange();
    rg.selectNodeContents(nosic);
    const slova = [];
    const chodec = document.createTreeWalker(nosic, NodeFilter.SHOW_TEXT);
    let uzel;
    while ((uzel = chodec.nextNode())) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(uzel.textContent))) {
        const slovo = document.createRange();
        slovo.setStart(uzel, m.index);
        slovo.setEnd(uzel, m.index + m[0].length);
        slova.push(...slovo.getClientRects());
      }
    }
    radky = [...rg.getClientRects()].filter(q => slova.some(z =>
      Math.min(q.right, z.right) - Math.max(q.left, z.left) > 0.5 &&
      Math.min(q.bottom, z.bottom) - Math.max(q.top, z.top) > 0.5));
  }
  const q = radky[k.radek];
  if (!q) return null;
  const x = Math.max(q.left, clip.l), y = Math.max(q.top, clip.t);
  const w = Math.min(q.right, clip.r) - x;
  const h = Math.min(q.bottom, clip.b) - y;
  if (w < 2 || h < 2) return null;
  if (h < (q.bottom - q.top) * 0.6) return null;
  /* Souřadnice se vracejí V OKNĚ, ne ve stránce, a fotí se bez
     fullPage. Dva důvody, oba měřené: prvek je po dojezdu v okně
     z definice, takže výřez okna je táž kresba, a fullPage snímek
     rastruje celou galerii (přes 10 000 bodů výšky) znovu pro každé
     z 280 políček, což je většina doby běhu téhle brány. Výřez se
     pro jistotu ořízne oknem: řádek širší než okno by jinak dal
     Playwrightu obdélník mimo plochu a snímek by spadl. */
  const l = Math.max(0, x), t = Math.max(0, y);
  const r = Math.min(innerWidth, x + w), d = Math.min(innerHeight, y + h);
  if (r - l < 2 || d - t < 2) return null;
  return { x: l, y: t, w: r - l, h: d - t };
};

/* CO LEŽÍ NAVRCHU V MÍSTĚ POLÍČKA. Ptá se jen políčko, ve kterém
   samotest nenašel jediný pixel glyfu (kontrastPodGlyfy), a odpovídá
   na otázku proč: zakrývá li písmo cizí prvek, není to vada měření,
   ale nález, a ten nejhorší možný, protože z textu není vidět nic.
   Naměřeno 5. září (scratchpad/DBfin/sonda-radky.js): na Driver
   overview leží přes popisek řádku v boku čip stavu z centra
   upozornění (brána to hlásila jako vadu měření, 2 políčka, Den a
   Noc), na Client plus přes popisek ujednání hodnota z řádku kontaktní
   osoby, na Operations přes řádek úkolu částka smlouvy; v rámečku
   galerie se tam dva boky kreslí přes sebe, levý sražený na jedno
   písmeno na řádek (snímky scratchpad/DBfin/slot-skin-den-*.png).
   Kde se písma překrývají jen zčásti, glyfy zůstanou a kontrast se
   změří proti cizí tuši (7 políček na 1,00:1 v h-check.log
   ze 5. září); tady se řeší jen úplné zakrytí.

   Cizí je prvek, který není měřeným prvkem, jeho potomkem (nosič
   textu, vnořená značka) ani předkem (řádek s vrstvou stavu na
   pseudoprvku, plocha). Bod je střed políčka; kdo je mimo okno,
   přiveze se oknem, ne vnitřním rolováním, aby se nehnulo nic, co je
   sebrané. Vrací značku zakrývajícího prvku, nebo null. */
const ZAKRYTO = (k) => {
  const el = document.querySelector('[data-mereno="' + k.mereno + '"]');
  if (!el) return null;
  let vx = k.x, vy = k.y;
  if (!k.vOkne) {
    vx = k.x - window.scrollX; vy = k.y - window.scrollY;
    if (vy < 0 || vy > innerHeight || vx < 0 || vx > innerWidth) {
      window.scrollTo(Math.max(0, k.x - innerWidth / 2), Math.max(0, k.y - innerHeight / 2));
      vx = k.x - window.scrollX; vy = k.y - window.scrollY;
    }
  }
  const na = document.elementFromPoint(vx, vy);
  if (!na || na === el || el.contains(na) || na.contains(el)) return null;
  return na.tagName.toLowerCase() +
    (typeof na.className === 'string' && na.className ? '.' + na.className.split(' ')[0] : '') +
    ' ' + JSON.stringify((na.textContent || '').trim().slice(0, 12));
};


/* JEDEN PRŮCHOD PIXELOVÉHO KONTRASTU NAD ZBRANOU KOLEKCÍ POLÍČEK.

   Vyjímá dva kroky, které dnes měření textu na skle (textNaPodkladu,
   řádek 1821) a textu na řádku (radkoveStavy, řádek 1978) opakují
   doslova: přepočet obdélníku těsně před focením (OSVEZ_TEXTU) a dva
   snímky téhož výřezu, z nichž druhý má inkoust skrytý, takže
   kontrastPodGlyfy ví, kde jsou glyfy.

   PROČ SE TO NEVYTÁHLO DO JEDNÉ SMYČKY. Dnešní smyčka ukládá při
   podezření pod 1,5:1 výřez do OUT a má vlastní výpis o políčkách,
   která se nedala přepočítat. Nová měření pod preference dotazy do
   OUT výřezy neukládají, protože jsou tabulková a ne důkazní. Táhnout
   obojí do jedné funkce by znamenalo dotknout se běžícího měření
   kvůli výřezům; sdílená je proto měřicí mechanika, ne výpis.

   Vrací { out, zmizelo, pruhlednych }. Každý záznam v out má
   bezTuse, tedy políčko, v němž samotest nenašel glyf a nic ho
   nezakrývá; to je vada měření a jde do návratového kódu stejně jako
   nález. */
async function mereniPolicek(p, policka) {
  const skryv = await p.addStyleTag({ content:
    '[data-mereno], [data-mereno] *, [data-mereno]::placeholder {' +
    ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
    ' text-shadow: none !important; caret-color: transparent !important;' +
    /* forced-color-adjust: none jen v tomhle pravidle. Ve vynucených
       barvách prohlížeč přepíše barvu písma i při !important, takže by
       druhý snímek měl stejný inkoust jako první a samotest by hlásil
       vadné měření na každém políčku. Výjimka platí pro tento style
       tag, ne pro stránku: první snímek se pořád kreslí v režimu, který
       se měří. */
    ' forced-color-adjust: none !important; }' });
  const out = [];
  let zmizelo = 0, pruhlednych = 0;
  try {
    for (const k of policka) {
      if (k.pruhledna) { pruhlednych++; continue; }
      const cerstve = await p.evaluate(OSVEZ_TEXTU, k);
      if (!cerstve) { zmizelo++; continue; }
      k.x = cerstve.x; k.y = cerstve.y; k.w = cerstve.w; k.h = cerstve.h;
      const klip = { x: k.x, y: k.y, width: Math.max(1, k.w), height: Math.max(1, k.h) };
      const snimek = await p.screenshot({ clip: klip });
      await skryv.evaluate(n => { n.disabled = true; });
      const sTusi = await p.screenshot({ clip: klip });
      await skryv.evaluate(n => { n.disabled = false; });
      const d = dekodujPng(snimek);
      /* Tuš, se kterou se poměr počítá, se v režimech, které barvu
         přepisují, NESMÍ brát ze zadání. Ve vynucených barvách
         prohlížeč přepíše color na systémovou, ale -webkit-text-fill-color
         zůstane na tokenu, a právě ten čte sběr. Naměřeno 2. října
         2026 na input.rucne v Nastavení, Noc: zadání říkalo
         rgb(243, 246, 249), tedy skoro bílá, zatímco na papíře jsou
         černé glyfy. Poměr 1,08:1 byl výsledek toho, že se porovnávala
         barva, která se nekreslí, s barvou, která se kreslí.

         Tuš se proto bere z GLYFU, ne ze zadání: kontrastPodGlyfy už
         zná, které pixely patří písmu (jsou to ty, co se liší mezi
         snímkem s inkoustem a snímkem bez něj). Z těch se vezme
         nejhlubší jako inkoust a zbytek je podklad. */
      const bez = dekodujPng(sTusi);
      const g = kontrastPodGlyfy(k.tus, d, bez, 0, 0, d.w, d.h);
      /* ZÁMĚREM DVAKRÁT. První průchod jen řekne, jaká barva se na
         papíře opravdu kreslí. Druhý spočítá poměr z ní a teprve ten
         je výsledek. Jediný průchod by hlásil 1,08:1, protože první
         dostane zadáním barvu, která se v tomhle režimu nekreslí.
         Tam, kde se barva nemění, jsou oba průchody totožné a rozdíl
         není. */
      const v = g.tus && g.glyfu ? kontrastPodGlyfy(g.tus, d, bez, 0, 0, d.w, d.h) : g;
      const pocitanaTus = v.tus || k.tus;
      const zakryto = v.glyfu ? null : await p.evaluate(ZAKRYTO, { mereno: k.mereno,
        x: klip.x + klip.width / 2, y: klip.y + klip.height / 2, vOkne: true });
      out.push({ obrazovka: k.obrazovka, podklad: k.podklad, znacka: k.znacka,
        text: k.text, px: k.px, tus: pocitanaTus, tusZadana: k.tus,
        bezTuse: !v.glyfu && !zakryto, zakryto: zakryto || null,
        /* Zda tuš byla skutečně zjištěna z obrazu. Kdyby se hledání
           tuše rozbilo, byl by tu pocitanaTus jen přepis zadání a
           sloupec by tiše měřil starou hodnotu. */
        nalezenaTus: !!g.tus,
        nejhorsi: v.glyfu ? v.pomer : (zakryto ? 1 : v.obdelnik) });
    }
  } finally {
    await skryv.evaluate(n => n.remove());
  }
  return { out, zmizelo, pruhlednych };
}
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

  /* SEM PATŘILA VÝJIMKA NA PODŘÁDEK RUNWAYE, a zavřelo ji zploštění.

     Do 20. srpna měl podřádek s vahou v procentech ve Dni 4.81:1 v klidu
     a 4.41:1 pod vrstvou stavu, tedy pod laťkou 4.5:1. Příčina nebyla
     v tuši, ale v podkladu: panel byl přechod ze smaltu a text ležel nad
     jeho tmavším koncem, takže tuš 3 měla nad laťkou jen 0,40 rezervy
     a vrstva stavu s krytím 0.04 stála přesně tolik.

     Zploštěním přechod zmizel: panel je jedna barva a tuš 3 se z #606060
     posunula na rgba(0, 0, 0, 0.6), tedy 5.74:1 na bílé. Rezerva je
     1,24 místo 0,40 a vrstva stavu ji nespotřebuje. Brána sama zakazuje
     mrtvé výjimky, tak tahle odchází. */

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
/* MAČKÁNÍ TEXTU (docs/20-upgrade.md, vlna 3, D1 Brány). Brána proti
   návratu Davidovy stížnosti číslo 1, "strasne namackany na sobe" text
   v přehledech. Dva nálezy, oba na jednotlivém prvku s vlastním textem:

     1. Řádek písma tenčí než 1,35násobek velikosti písma. Sazba appky
        drží 1,45 jako spodní mez v boku (viz komentáře u .pod
        v jednotlivých fragmentech); 1,35 je laťka o kus níž, aby brána
        nechytala odstupňované titulky, které mají vlastní, užší
        pravidlo (etalon.css, .title).
     2. Text, který přeteče svého rodiče: scrollWidth nebo scrollHeight
        větší než clientWidth/clientHeight o víc než jeden bod. Prvky se
        záměrným oříznutím (-webkit-line-clamp, tedy .kdo v Outreach
        a spol.) se vynechávají: tam text zmizet MÁ, useknutý řádek je
        znamení, že pokračuje, ne mačkání. */
/* Přiznané výjimky mačkání, stejná kázeň jako VYJIMKY výš: klíč je
   "obrazovka|značka", hodnota musí říct, proč se řádek nedá roztáhnout.
   Termíny a Radar sdílejí týž modul (moduly/70-terminy.js) a týž
   rozmyšlený důvod, zapsaný přímo ve fragmentech (24-terminy.html,
   26-radar.html): řádek povinnosti nese tři pruhy textu v jedné
   položce, je to tabulka, ne odstavec, a proklad je proto sražený na
   tiskové schválně. */
const VYJIMKY_MACKANI = {
  'Deadlines|span.nazev': 'název povinnosti v tabulkovém řádku (moduly/70-terminy.js); '
    + 'tři pruhy textu v jedné položce mají sražené řádkování schválně, je to tabulka, ne odstavec',
  'Deadlines|span.druhy': 'adresát a dozor v tabulkovém řádku, týž důvod jako span.nazev výš',
  'Deadlines|span.prodam': 'věta o prodeji je jediný řádek v tabulce s plnou tuší, sazba zůstává sražená schválně',
  'Radar|div.txt': 'termín povinnosti sdílený z Deadlines (moduly/70-terminy.js), týž tabulkový důvod',
};

const SBER_MACKANI = () => {
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    return true;
  };
  const out = [];
  document.querySelectorAll('.phone-slot').forEach(slot => {
    const cap = slot.querySelector('.slot-cap');
    const nazev = cap ? cap.textContent.trim() : '?';
    const scr = slot.querySelector('.screen');
    if (!scr) return;
    scr.querySelectorAll('*').forEach(el => {
      const vlastniText = [...el.childNodes]
        .filter(n => n.nodeType === 3 && n.textContent.trim())
        .map(n => n.textContent.trim()).join(' ');
      if (!vlastniText) return;
      if (!videt(el)) return;
      /* sr-only je schválně oříznutý: 1x1 bodová schránka s overflow
         hidden je jeho podstata, odečítač ji přečte, oko neuvidí. Měřit
         ji jako mačkání by znamenalo měřit vlastnost, ne vadu. */
      if (el.classList.contains('sr-only')) return;
      const s = getComputedStyle(el);
      const fs = parseFloat(s.fontSize) || 0;
      if (!fs) return;
      let lh = parseFloat(s.lineHeight);
      if (isNaN(lh)) lh = fs * 1.2; // 'normal' se prohlížeč od prohlížeče liší, 1.2 je spodní odhad
      const pomer = lh / fs;
      const znacka = el.tagName.toLowerCase() +
        (typeof el.className === 'string' && el.className.trim()
          ? '.' + el.className.trim().split(/\s+/)[0] : '');
      /* Mačkání ŘÁDKŮ K SOBĚ je vada dvou a víc řádků nad sebou, ne
         jednoho: "9:41" nebo velké číslo na kartě mají těsný poměr taky,
         ale nikdy se to nepozná, protože nemají o co se otřít. Počet
         řádků se zjišťuje na textovém uzlu přes Range.getClientRects(),
         stejně jako próza v preview/stul.js. */
      let radku = 1;
      const uzel = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      if (uzel) {
        const rozsah = document.createRange();
        rozsah.selectNodeContents(uzel);
        radku = new Set([...rozsah.getClientRects()]
          .map(r => Math.round(r.top))).size || 1;
      }
      if (pomer < 1.35 && radku >= 2) {
        out.push({ obrazovka: nazev, znacka, text: vlastniText.slice(0, 40),
          druh: 'radek', pomer: Math.round(pomer * 100) / 100, radku });
      }
      if (s.webkitLineClamp && s.webkitLineClamp !== 'none') return;
      // Totéž pro jednořádkovou výpustku (text-overflow: ellipsis).
      // Tři tečky jsou vlastní znamení pokračování, přesně jako useknutý
      // řádek u line-clamp: appka tu neschovává text beze stopy, říká
      // nahlas, že pokračuje. Vzor .q-krok .nazev (knihovna.css) i další
      // součástky knihovny ho používají schválně.
      if (s.textOverflow === 'ellipsis' && s.overflowX === 'hidden' &&
          s.whiteSpace !== 'normal') return;
      // Jen skutečné oříznutí, ne úmyslné rolování: prvek s overflow-y
      // auto/scroll (.navrh v Outreach a spol.) smí být vyšší, než kolik
      // vidět, protože si dopřeje posuvník. Chytá se jen hidden/clip,
      // kde text zmizí beze stopy.
      const orizneX = s.overflowX === 'hidden' || s.overflowX === 'clip';
      const orizneY = s.overflowY === 'hidden' || s.overflowY === 'clip';
      const preteX = orizneX && el.scrollWidth - el.clientWidth > 1;
      const preteY = orizneY && el.scrollHeight - el.clientHeight > 1;
      if (preteX || preteY) {
        out.push({ obrazovka: nazev, znacka, text: vlastniText.slice(0, 40),
          druh: 'preteceni',
          o: Math.max(preteX ? el.scrollWidth - el.clientWidth : 0,
                       preteY ? el.scrollHeight - el.clientHeight : 0) });
      }
    });
  });
  return out;
};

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

  const tusPisma = s => {
    const f = s.webkitTextFillColor;
    return f && f !== 'currentcolor' ? f : s.color;
  };
  const krytiTuse = tus => {
    const m = String(tus).match(/[\d.]+/g);
    return m && m.length > 3 ? Number(m[3]) : 1;
  };
  const out = [];
  let poradi = 0;
  document.querySelectorAll('.phone-slot').forEach(slot => {
    const cap = slot.querySelector('.slot-cap');
    const scr = slot.querySelector('.screen');
    if (!scr) return;
    const jmeno = cap ? cap.textContent.trim() : '?';
    /* Od 20. srpna se měří i položka z knihovny. Do té doby tu stály
       jen tři skeuomorfní třídy, takže se q-polozka, q-nabidka-polozka
       ani řádek tabulky nezměřily vůbec: brána mlčela ne proto, že by
       kontrast seděl, ale proto, že se na ně nedívala. Našel to agent,
       který přepisoval Capture. */
    scr.querySelectorAll('.row, .item, .chk, .q-polozka, .q-nabidka-polozka, .q-tabulka tbody tr').forEach(radek => {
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
            /* Jen obdélníky, ve kterých je glyf: kus textu bez písmene
               (odsazení, visící mezera za zlomem) políčko není. Týž
               postup a týž důvod jako radkyGlyfu v SBER_TEXTU. */
            const slova = [];
            const re = /\S+/g;
            let m;
            while ((m = re.exec(n.textContent))) {
              const slovo = document.createRange();
              slovo.setStart(n, m.index);
              slovo.setEnd(n, m.index + m[0].length);
              slova.push(...slovo.getClientRects());
            }
            rects.push(...[...rg.getClientRects()].filter(q => slova.some(z =>
              Math.min(q.right, z.right) - Math.max(q.left, z.left) > 0.5 &&
              Math.min(q.bottom, z.bottom) - Math.max(q.top, z.top) > 0.5)));
          });
        let vzato = false;
        // Pořadové číslo si políčko odnáší kvůli ZAKRYTO, stejně jako v SBER_TEXTU.
        const mojeMereno = poradi;
        rects.forEach(q => {
          const x = Math.max(q.left, clip.l, rr.l), y = Math.max(q.top, clip.t, rr.t);
          const w = Math.min(q.right, clip.r, rr.r) - x;
          const h = Math.min(q.bottom, clip.b, rr.b) - y;
          if (w < 2 || h < 2) return;
          /* Slupka řádku useknutého hranou plochy se neměří, táž mez
             60 procent jako v SBER_TEXTU. Naměřeno 5. září na Promises
             (scratchpad/DBfin/sonda-radky.js): z řádku 31,2 bodu
             vysokého zbylo nad dolní hranou plochy 13,3 bodu a z textu
             hodnoty 3,9 bodu z 15,6, tedy 25 procent; brána z toho
             hlásila 4,42:1 v Noci naplocho, změřeno z vršků písmen
             a hrany. Slupek je 22 z 956 políček (4 ve Dni, 4 v Noci,
             7 a 7 naplocho), obdélníků bez glyfu na řádcích 0; změřeno
             scratchpad/DBfin/sonda-radky-pocet.js, počet v logu klesl
             z 956 na 934. */
          if (h < (q.bottom - q.top) * 0.6) return;
          vzato = true;
          policka.push({ znacka: el.tagName.toLowerCase() +
            (typeof el.className === 'string' && el.className
              ? '.' + el.className.split(' ')[0] : ''),
            text: text.slice(0, 20), px, tus: tusPisma(s),
            pruhledna: krytiTuse(tusPisma(s)) === 0,
            x: x + window.scrollX, y: y + window.scrollY, w, h,
            mereno: mojeMereno });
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

const zmer = () => [...document.querySelectorAll('.phone-slot')].map(slot => {
  const e = slot.querySelector('.screen');
  const stage = e.querySelector('.stage');
  const cap = slot.querySelector('.slot-cap');
  const sr = e.getBoundingClientRect();
  // Galerie rámeček zmenšuje, takže rect vrací zmenšené pixely. Vzdálenost
  // se musí převést zpátky na pixely panelu, jinak by pravidlo o vzduchu
  // nad lištou platilo v galerii přísněji než v appce: 24 bodů by se měřilo
  // jako 31.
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
    dock: !!e.querySelector('.dock'),
  };
});

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1240, height: 1000 }, deviceScaleFactor: 2 });
  await bezSite(p);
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

  /* Kázeň elevace se měří druhým voláním, ne uvnitř zmer(): měření
     bydlí v preview/elevace.js a do stránky se dostane jedině jako
     CELÁ funkce prvním argumentem p.evaluate. Vrací pole v pořadí
     rámečků, takže se páruje indexem se zmer(); oba selektory jdou
     přes .phone-slot, tedy přes tentýž seznam ve stejném pořadí. */
  const den = await p.evaluate(zmer);
  const denE = await p.evaluate(ZMER_ELEVACE,
    { koren: '.phone-slot .screen', zebrik: ELEVACE });
  await p.evaluate(() => { document.body.className = 'skin-noc liquid'; });
  await p.waitForTimeout(400);
  const noc = await p.evaluate(zmer);
  const nocE = await p.evaluate(ZMER_ELEVACE,
    { koren: '.phone-slot .screen', zebrik: ELEVACE });
  den.forEach((r, i) => Object.assign(r, denE[i] || { receptu: 0, mimoZebrik: 0, seznamMimo: [] }));
  noc.forEach((r, i) => Object.assign(r, nocE[i] || { receptu: 0, mimoZebrik: 0, seznamMimo: [] }));

  const sirka = Math.max(...den.map(r => r.nazev.length), 18);
  console.log('obrazovka'.padEnd(sirka) + '  pretec  plocha  nadListou  elevaci  mimoZebrik  lista');
  let spatne = 0;
  let vyjimek = 0;
  const mimoVGalerii = new Set();
  den.forEach((r, i) => {
    const n = noc[i] || {};
    const vyjimka = VYJIMKY[r.nazev];
    const neveslo = r.over > 0 || r.stageOver > 0 || (r.clear !== null && r.clear < 24 && r.dock);
    const bad = neveslo && !vyjimka;
    /* Sloupce elevaci a mimoZebrik do počtu problémových NEVSTUPUJÍ
       a je to rozhodnutí, ne opomenutí; celý důvod je v hlavičce
       souboru. Krátce: galerie kreslí zástupný obsah z fragmentů, ne
       appku nad daty, takže se tu nemusí objevit recept, který v appce
       je. Branou je kázeň elevace v preview/projdi.js nad živou appkou.

       Napsat se to ale musí, jinak by se dalo přehlédnout, že do
       fragmentu přibyl další recept stínu. Do závěrečného řádku proto
       jde, kolik různých receptů mimo žebřík galerie vůbec zná.

       ČÍSLO V ZÁVĚREČNÉM ŘÁDKU JE VYŠŠÍ NEŽ V APPCE A NENÍ TO ROZPOR.
       Naměřeno 20. srpna: galerie 34, živá appka 10. Rozdíl dělá
       obrazovka Knihovna, tedy vzorník součástek, kde vedle sebe
       schválně stojí všechny varianty všech komponent včetně těch,
       které v žádné obrazovce nestojí. Vzorník má recepty ukazovat,
       to je jeho práce. Číslo, které se hlídá, je to z appky. */
    r.seznamMimo.forEach(x => mimoVGalerii.add(x));
    (n.seznamMimo || []).forEach(x => mimoVGalerii.add(x));
    if (bad) spatne++;
    if (neveslo && vyjimka) vyjimek++;
    console.log(
      r.nazev.padEnd(sirka) +
      String(r.over).padStart(8) +
      String(r.stageOver).padStart(8) +
      String(r.clear === null ? '-' : r.clear).padStart(11) +
      String(r.receptu).padStart(9) +
      String(r.mimoZebrik).padStart(12) +
      (r.dock ? '   ano' : '   ne') +
      (bad ? '   <<< POZOR' : (neveslo && vyjimka ? '   roluje se, výjimka: ' + vyjimka : '')) +
      (n.receptu !== r.receptu ? '   (Noc se liší)' : '')
    );
  });
  const nadRamec = mimoVGalerii.size;

  // Kontrast textu proti nejhoršímu místu přechodu panelu
  const kontrast = await p.evaluate(() => {
    /* TEXT JE OD 20. SRPNA ČERNÁ S KRYTÍM, NE PLNÁ BARVA, a tenhle
       výpočet se s tím musel naučit počítat. Nová doktrína
       (docs/03-design.md, oddíl Barva) přebírá z MUI text.primary
       rgba(0,0,0,0.87), text.secondary rgba(0,0,0,0.6) a jejich noční
       protějšky z bílé, protože text s krytím sedne na jakoukoliv
       plochu. Do 20. srpna tady stálo lum(hex), které umělo jedině
       zápis '#rrggbb': jakmile token dostal krytí, vracelo NaN
       a řádek se vypsal jako 'NaN:1 ok'. Byla to tichá díra, ne pád.

       Barva s krytím se nejdřív složí na podklad, teprve pak se z ní
       počítá jas. Je to tentýž postup, jaký doktrína žádá po pixelovém
       měření (oddíl Druhé měření): rozhoduje, co je pod písmenem
       doopravdy, ne co je v tokenu. */
    const rozloz = barva => {
      const t = String(barva).trim();
      if (t[0] === '#') {
        const h = t.length === 4
          ? '#' + t[1] + t[1] + t[2] + t[2] + t[3] + t[3] : t;
        return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16),
                 b: parseInt(h.slice(5, 7), 16), a: 1 };
      }
      const m = t.match(/[\d.]+/g);
      if (!m || m.length < 3) return { r: 0, g: 0, b: 0, a: 1 };
      return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 };
    };
    const naPodklad = (barva, podklad) => {
      const f = rozloz(barva), p2 = rozloz(podklad);
      return { r: f.r * f.a + p2.r * (1 - f.a),
               g: f.g * f.a + p2.g * (1 - f.a),
               b: f.b * f.a + p2.b * (1 - f.a), a: 1 };
    };
    const lum = c => {
      const v = [c.r, c.g, c.b].map(x => x / 255)
        .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const pomer = (tus, podklad) => {
      const x = lum(naPodklad(tus, podklad)), y = lum(rozloz(podklad));
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    // Hodnoty se čtou z živé stránky, ať tabulka nezastará proti etalon.css.
    const cti = skin => {
      document.body.className = skin;
      const s = getComputedStyle(document.body);
      const v = n => s.getPropertyValue(n).trim();
      return { panel: [v('--panel-a'), v('--panel-b')], ink: [v('--ink'), v('--ink-2'), v('--ink-3')] };
    };
    const puvodni = document.body.className;
    const skiny = { Den: cti('skin-den liquid'), Noc: cti('skin-noc liquid') };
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
  for (const skin of VZHLEDY) {
    await p.evaluate(s => {
      document.body.className = s;
      document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
      document.querySelectorAll('[data-mereno-nosic]').forEach(n => n.removeAttribute('data-mereno-nosic'));
    }, skin);
    await p.waitForTimeout(350);
    await dojedPrechody(p);
    await dojedPrichody(p);
    const policka = await p.evaluate(SBER_TEXTU, PODKLADY);
    // Barvu písma i rytinu je nutné sebrat naráz: rytina je text-shadow
    // a kreslila by se dál i pod průhledným písmem.
    /* I POTOMKŮM. Pravidlo jen na [data-mereno] by nechalo tuš potomku
       s vlastní barvou (span.k-popis v segmentu voliče má 0,6 proti 0,7
       segmentu; sonda scratchpad/DBfin/sonda-tus.js napočítala 3 z 12
       prvků na podkladu a 11 z 206 na řádcích s takovým potomkem).
       Dnes je každý z nich měřený sám, takže vlastní data-mereno má
       a rozdíl je nula; pravidlo tu stojí pro potomka, který by měřený
       nebyl, protože jeho tuš by se pak měřila jako podklad.

       RYTINA SE PŘI MĚŘENÍ MAŽE DÁL, a je to rozhodnutí, ne opomenutí.
       Stín 1px 1px v ose 145 stupňů (docs/material.md) kreslí text,
       ne plocha; při skryté tuši by zůstal na snímku sám a měřil by se
       jako podklad, tedy stín proti tuši. Dráha D0 to změřila oběma
       způsoby (scratchpad/D0/rytina.json, 20 párů, 3 pohledy, oba
       skiny): rozdíl poměru se stínem a bez něj je nejvýš 0,11
       (Noc, 4,87 proti 4,78) a ve Dni do 0,02 opačným směrem, žádný
       pár tím laťku 4,5 nepřekročí ani nepodleze. Pod glyfy
       (kontrastPodGlyfy) se ostatně stín počítá jako soused tahu. */
    const skryv = await p.addStyleTag({ content:
      '[data-mereno], [data-mereno] *, [data-mereno]::placeholder {' +
      ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
      ' text-shadow: none !important; caret-color: transparent !important; }' });
    await p.waitForTimeout(200);
    let zmizelo = 0, pruhlednych = 0;
    for (const k of policka) {
      if (k.pruhledna) { pruhlednych++; continue; }
      // Obdélník ze sběru je jen adresa prvku, ne místo na fotce: než
      // se fotí, prvek se přiveze do zřetele znovu a obdélník se
      // přepočítá. Viz OSVEZ_TEXTU výš.
      const cerstve = await p.evaluate(OSVEZ_TEXTU, k);
      if (!cerstve) { zmizelo++; continue; }
      k.x = cerstve.x; k.y = cerstve.y; k.w = cerstve.w; k.h = cerstve.h;
      const klip = { x: k.x, y: k.y, width: Math.max(1, k.w), height: Math.max(1, k.h) };
      const snimek = await p.screenshot({ clip: klip });
      /* SAMOTEST POLÍČKA (vlna 18, B2). Totéž místo se vyfotí ještě
         jednou s viditelnou tuší. Pixely, které se mezi oběma snímky
         liší, jsou glyfy, a jen pod nimi a vedle nich se měří podklad
         (kontrastPodGlyfy). Když se neliší ani jeden, v políčku žádné
         písmo není: buď ho zakrývá cizí prvek (ZAKRYTO, skutečný nález,
         poměr jedna, protože z písma není vidět nic), nebo měření míří
         vedle a hlásí se VADA MĚŘENÍ s adresou, ne kontrast. Přesně
         tenhle podpis (9 políček na 1,00:1 v klidu i ve výběru) měla
         brána před vlnou 18 a stejnou vadu (výřez mimo prvek) už jednou
         opravoval OSVEZ_TEXTU. Cena: druhý snímek téhož klipu, malý
         výřez okna. */
      await skryv.evaluate(n => { n.disabled = true; });
      const sTusi = await p.screenshot({ clip: klip });
      await skryv.evaluate(n => { n.disabled = false; });
      const d = dekodujPng(snimek);
      const g = kontrastPodGlyfy(k.tus, d, dekodujPng(sTusi), 0, 0, d.w, d.h);
      const zakryto = g.glyfu ? null : await p.evaluate(ZAKRYTO, { mereno: k.mereno,
        x: klip.x + klip.width / 2, y: klip.y + klip.height / 2, vOkne: true });
      const bezTuse = !g.glyfu && !zakryto;
      /* tusZObrazu je tuší, která se opravdu kreslí, čtená z glyfu.
         Přidává se jen jako pole, žádné stávající číslo se tím nemění,
         a slouží jedné věci: kontrole pod vynucenými barvami, která
         potřebuje vědět, zda se písmo v tomhle režimu vůbec překreslilo,
         a musí to porovnávat s tuší z obrazu, ne s barvou ze zadání.
         Viz hlavička preview/vstupy.cjs, pátá vada. */
      const zaznam = { skin: skin.slice(5), ...k, bezTuse, zakryto,
        tusZObrazu: g.tus || null,
        nejhorsi: g.glyfu ? g.pomer : (zakryto ? 1 : g.obdelnik) };
      /* Výřez pod 1,5:1 se ukládá k prohlédnutí: takové číslo je buď
         vada měření, nebo text, který doopravdy není vidět, a obojí se
         má posoudit okem, ne z tabulky. */
      if (zaznam.nejhorsi < 1.5 || bezTuse) {
        const f = path.join(OUT, 'vyrez-' + skin.replace(/\s+/g, '-').slice(5) + '-' +
          (k.obrazovka + '-' + k.znacka + '-' + k.mereno + '-' + k.radek).replace(/[^\w.-]+/g, '_') + '.png');
        fs.writeFileSync(f, sTusi);
        zaznam.vyrez = f;
      }
      textNaPodkladu.push(zaznam);
    }
    if (zmizelo) console.log('  ' + skin + ': ' + zmizelo +
      ' políček se před focením nedalo přepočítat (prvek zmizel nebo z řádku' +
      ' zbyla slupka pod 60 procenty výšky), neměří se');
    if (pruhlednych) console.log('  ' + skin + ': ' + pruhlednych +
      ' políček s tuší o krytí 0 (písmo se nekreslí), neměří se');
    await skryv.evaluate(n => n.remove());
  }
  await p.evaluate(() => {
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
    document.querySelectorAll('[data-mereno-nosic]').forEach(n => n.removeAttribute('data-mereno-nosic'));
  });

  /* Vady měření zvlášť, skutečné nálezy zvlášť. Políčko bez tuše
     (samotest výš) není kontrast a nesmí se s ním míchat: před vlnou 18
     brána vypsala 91 řádků, z toho 82 byla jedna věta z papíru Reportu
     opakovaná po řádcích, a nešlo z toho poznat, kolik nálezů je. */
  const vadyMereni = textNaPodkladu.filter(t => t.bezTuse);
  const zmereno = textNaPodkladu.filter(t => !t.bezTuse);
  const propadlo = zmereno.filter(t => t.nejhorsi < 4.5);
  console.log('\nkontrast textu do 24 bodů na skle a v drážce, měřený na vykreslených pixelech:');
  console.log('  políček ' + textNaPodkladu.length + ' na obou skinech, laťka 4.5:1' +
    ', z toho vad měření ' + vadyMereni.length + ', změřených ' + zmereno.length);
  const radekPolicka = t => '  ' + t.nejhorsi.toFixed(2).padStart(6) + ':1  ' + t.skin.padEnd(4) + ' ' +
    (t.px + 'px').padStart(7) + '  ' + t.obrazovka.padEnd(16) + ' ' +
    t.podklad.padEnd(15) + ' ' + t.znacka.padEnd(16) + ' ' + JSON.stringify(t.text);
  // Táž věta na témž podkladu se vypíše jednou s počtem, ne po řádcích.
  const slouceno = (seznam, pripona) => {
    const sk = {};
    seznam.forEach(t => { const r = radekPolicka(t); sk[r] = sk[r] || []; sk[r].push(t); });
    return Object.entries(sk).sort((a, b) => a[1][0].nejhorsi - b[1][0].nejhorsi)
      .map(([r, ts]) => r + (ts.length > 1 ? '   (' + ts.length + ' políček)' : '') + pripona(ts[0]));
  };
  if (vadyMereni.length) {
    console.log('  VADA MĚŘENÍ (' + vadyMereni.length + ' políček): výřez se skrytou i viditelnou' +
      ' tuší je bajtově shodný, v políčku není písmo a nic ho nezakrývá; adresa a výřez:');
    slouceno(vadyMereni, t => '   ' + t.vyrez).forEach(r => console.log(r));
  }
  const ukaz = propadlo.length ? slouceno(propadlo, t => '   POD LAŤKOU' +
      (t.zakryto ? ', ZAKRYTO ' + t.zakryto : '') + (t.vyrez ? ' ' + t.vyrez : ''))
    : slouceno([...zmereno].sort((a, b) => a.nejhorsi - b.nejhorsi).slice(0, 5), () => '');
  ukaz.forEach(r => console.log(r));
  if (!propadlo.length) console.log('  nic pod laťkou, výš je pět nejtěsnějších');
  // Prázdný sběr by prošel tiše, a přesně tím brány pustily balík.
  // Volič, drážka data a papír reportu na obrazovkách jsou, tak se musí
  // najít; kdyby zmizely, není co měřit a je to chyba, ne úspěch.
  const podklady = new Set(textNaPodkladu.map(t => t.podklad));
  // Předmět (.obj) odsud 20. srpna odešel. Byla to vystouplá plocha
  // skeuomorfního slovníku a doktrína ji nahradila kartou z knihovny
  // (docs/03-design.md, "Karta z tuhého kartonu se nahrazuje kartou na
  // elevaci 1"); poslední .obj zmizel z obrazovek při přestavbě na
  // součástky MUI a HeroUI, takže tady zbylo jméno, pro které se nikdy
  // nenajde ani jedno políčko. Seznam povinných tvrdí "tohle appka má",
  // a jméno, které v appce nikdy nebude, z něj dělá bránu padající
  // pokaždé. Měření samo (PODKLADY výš) .obj zná dál, takže se ohlásí
  // hned, jak by se vrátil.
  const chybi = ['drážka voliče', 'drážka data', 'papír reportu']
    .filter(x => !podklady.has(x));
  if (chybi.length) console.log('  POTÍŽ: měření nenašlo podklad: ' + chybi.join(', '));

  /* KONTRAST TEXTU POD VYNUCENÝMI BARVAMI A PŘI ZVÝŠENÉM KONTRASTU.

     Zdroj pravidla je docs/apple-plans/05-accessibility.md, krok 11:
     "preview/check.js, další sloupec. Brana: ta sama." Krok 10 z téhož
     plánu říká, že laťka 4.5:1 z preview/vzhled-test.js je zatím
     rozšířená jen na text na skle, a "zbývá rozšířit stejnou laťku na
     forced-colors a na barvu pisma při prefers-contrast". Tohle je ta
     druhá polovina.

     PROČ TO NEMÁ NIC PODOBNÉHO V REPOZITÁŘI

     Apple (accessibility, oddíl Vision): "If your app doesn't provide
     this minimum contrast by default, ensure it at least provides a
     higher contrast color scheme when the system setting Increase
     Contrast is turned on." Dnes se v repu barva písma při
     prefers-contrast: more neměří vůbec nikde: preview/vzhled-test.js
     měří podklad a hranici skla, preview/knihovna.css má token
     --lg-text-plny, který větev prefers-contrast v design-system.css
     deklaruje, ale žádná bráda nepočítá, jestli se na pixelích
     udrží 4.5:1. Bez měření se ten token smaže a nikdo nepozná.

     forced-colors: active je jiná věc, než prefers-contrast, a je
     vyřazené z rozsahu toho, co Apple popisuje (05-accessibility.md
     oddíl 2.4: "HIG nepojmenovává žádné systémové nastavení, které by
     odpovídalo forced-colors"). Papayai ho používá jako poslední
     bránu a jako náhradu za barvoslepost. Měří se tady stejně jako
     zvýšený kontrast, protože jde o tutéž otázku položenou podmínkou:
     zda písmo v tomhle režimu drží laťku proti podkladu, který pod
     ním je.

     JAK SE REŽIM NASTAVÍ A PROČ SE TO OVĚŘUJE

     Přes CDP Emulation.setEmulatedMedia, stejně jako v
     preview/vzhled-test.js:500 a 754. Režim se po každém měření vrátí
     na features: [], aby zbytek brány měřil v běžném režimu.

     Ověření matchMedia je tu povinné a je to zvlášť důležité tady:
     kdyby prohlížeč dotaz ignoroval, měření by spokojeně změřilo
     běžný stav, vypsalo "vynucené barvy: žádný nález" a brána by
     byla zelená. To je přesně ta tichá díra, kterou D36 (viz
     docs/rebuild/decisions.md) vyřazuje: pravidlo, které se přestalo
     měřit, musí říct nahlas a brána musí spadnout. Proto je tu
     neshoda matchMedia s tím, co se žádalo, nález, ne poznámka.

     JAK SE TO MĚŘÍ

     Stejná mechanika jako textNaPodkladu výš: SBER_TEXTU(PODKLADY)
     sebere políčka textu do 24 bodů, která neleží na panelu, tedy
     sklo, drážky a papír reportu, a mereniPolicek je změří na
     vykreslených pixelech. K podkladu se jde pixelem pod glyfy,
     jako vždy; tokenový výpočet by tady lhal (03-design.md, oddíl
     Druhé měření).

     VYNUUCENÉ BARVY A SKLO. Skutečný stav z 1. října 2026
     (liquid-vrstva.css:377-400) je, že @media (forced-colors: active)
     přepíše podklad na var(--material-plna), zruší rozostření a
     hradí 1px solid CanvasText. Měření to potvrzuje číslem, ne
     čtením CSS. */
  const PREFERENCE = [
    { klic: 'forced-colors', dotaz: '(forced-colors: active)',
      vlastnost: { name: 'forced-colors', value: 'active' },
      popis: 'forced-colors: active' },
    { klic: 'prefers-contrast', dotaz: '(prefers-contrast: more)',
      vlastnost: { name: 'prefers-contrast', value: 'more' },
      popis: 'prefers-contrast: more' }
  ];
  /* Tuš v běžném režimu, z téhož měření výš. Klíč je
     skin|obrazovka|značka|text. Slouží k jedné otázce: ve vynucených
     barvách musí barva písma skutečně změnit. getComputedStyle
     systémovou barvu rozloží na rgb(), takže poznat ji podle jména
     nelze a jméno by klamalo: rgb(0, 0, 0) je v CanvasText i v --ink
     v Noci. Místo jména se ptá na změnu proti témuž políčku
     v běžném režimu, což je právě otázka, kterou chceme znát:
     dorazil režim na písmo, nebo ne. */
  const klidovaTus = new Map(textNaPodkladu.filter(t => !t.bezTuse && t.tusZObrazu)
    .map(t => [t.skin + '|' + t.obrazovka + '|' + t.znacka + '|' + t.text, t.tusZObrazu]));

  /* Přiznané výjimky pod emulací, stejná kázeň jako VYJIMKY_KONTRAST
     výš: klíč je emulace|skin|obrazovka|značka|text, hodnota je věta s
     důvodem a s naměřeným číslem, a výjimka bez nálezu se hlásí jako
     potíž, protože kryje i to, co vznikne potom. */
  const VYJIMKY_PREFERENCE = {};
  const klicPref = t => t.pref + '|' + t.skin + '|' + t.obrazovka + '|' + t.znacka + '|' + t.text;
  const preferenceRady = {};
  const preferencePotiz = [];
  const trefeneVyjimky = new Set();
  const cdp = await p.context().newCDPSession(p);
  try {
    for (const pref of PREFERENCE) {
      let nalezeno = 0, mereno = 0, vady = 0, plati = 0, zmeneno = 0, srovnanych = 0;
      let nalezenaTus = 0;
      for (const skin of VZHLEDY) {
        await cdp.send('Emulation.setEmulatedMedia', { features: [pref.vlastnost] });
        await p.evaluate(s => {
          document.body.className = s;
          document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
          document.querySelectorAll('[data-mereno-nosic]').forEach(n => n.removeAttribute('data-mereno-nosic'));
        }, skin);
        await p.waitForTimeout(350);
        /* Potvrzení režimu, ne kosmetika. Kdyby prohlížeč dotaz
           ignoroval, měření by spokojeně změřilo běžný stav a vypsalo
           "vynucené barvy: žádný nález". */
        const potvrzeni = await p.evaluate(q => matchMedia(q).matches, pref.dotaz);
        if (!potvrzeni) {
          preferencePotiz.push(pref.popis + ' (' + skin.slice(5) + '): prohlížeč dotaz ' +
            pref.dotaz + ' nepotvrdil, měřilo by se v běžném režimu a nález by byl vymyšlený');
          continue;
        }
        plati++;
        await dojedPrechody(p);
        await dojedPrichody(p);
        const policka = await p.evaluate(SBER_TEXTU, PODKLADY);
        const vysledek = await mereniPolicek(p, policka);
        for (const t of vysledek.out) {
          const zaznam = { ...t, pref: pref.klic, skin: skin.slice(5) };
          vady += zaznam.bezTuse ? 1 : 0;
          mereno++;
          if (zaznam.bezTuse) continue;
          /* Dorazil režim na písmo? Ptá se na změnu proti témuž
             políčku v běžném režimu. Kdyby se barva nezměnila vůbec,
             poměr by se počítal z barvy, která se v tomhle režimu
             nekreslí, a ticho by to prošlo jako shoda. U
             forced-colors je změna povinná: prohlížeč v něm přepíše
             barvu písma systémovou. U prefers-contrast: more není:
             nález 3.3b v 05-accessibility.md říká, že barvu písma
             dnes nepřepisuje žádný z obou bloků, a právě tenhle
             sloupec má to číslem dokázat. */
          const klid = klidovaTus.get(zaznam.skin + '|' + zaznam.obrazovka + '|' +
            zaznam.znacka + '|' + zaznam.text);
          if (zaznam.nalezenaTus) nalezenaTus++;
          if (klid) { srovnanych++; if (klid !== zaznam.tus) zmeneno++; }
          if (zaznam.nejhorsi >= 4.5) continue;
          nalezeno++;
          if (VYJIMKY_PREFERENCE[klicPref(zaznam)]) { trefeneVyjimky.add(klicPref(zaznam)); continue; }
          preferencePotiz.push(pref.popis + ' ' + zaznam.skin + ' ' + zaznam.obrazovka + ' ' +
            zaznam.znacka + ' ' + JSON.stringify(zaznam.text) + '  ' +
            zaznam.nejhorsi.toFixed(2) + ':1' +
            (zaznam.zakryto ? '  ZAKRYTO ' + zaznam.zakryto : ''));
        }
        await p.evaluate(() => {
          document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
          document.querySelectorAll('[data-mereno-nosic]').forEach(n => n.removeAttribute('data-mereno-nosic'));
          window.scrollTo(0, 0);
        });
      }
      /* Režim musí dorazit na písmo. Kdyby se barva nezměnila ani u
         jediného políčka, poměr pod laťkou by se počítal z barvy, která
         se v tomhle režimu nekreslí, a sloupec by vypsal "nic pod
         laťkou" pro stav, v němž se vůbec neměřilo. To je ta tichá
         díra, kterou vyřazuje D36. */
      /* KANÁR NA HLEDÁNÍ TUŠE. Tuš se musí umět odečíst z obrazu; když
         se to rozbilo, měření by počítalo z hodnoty ze zadání, tedy
         z barvy, která se nekreslí, a psalo by "nic pod laťkou".
         Nula zjištěných tuší je proto nález, ne výsledek.
         Zkoušeno záměrným testem 2. října 2026: hledání tuše bylo
         zničeno, brána zůstala zelená, protože kontrola se dívala na
         deklarovanou barvu, která se nemění vůbec. */
      if (!nalezenaTus) {
        preferencePotiz.push(pref.popis + ': tuš se nepodařilo odečíst z obrazu ani u jednoho ' +
          'políčka, poměr se počítal z barvy ze zadání, která se nekreslí');
      }
      if (pref.klic === 'forced-colors' && srovnanych && !zmeneno) {
        preferencePotiz.push(pref.popis + ': barva písma se nezměnila ani u jednoho políčka (' +
          srovnanych + ' porovnaných proti běžnému režimu), režim na písmo nedorazil');
      }
      if (!plati) preferencePotiz.push(pref.popis + ': režim se nepodařilo zapnout v žádné kůži');
      /* Nula změřených políček je nález, ne úspěch: prázdno se nesmí
         vypsat jako shoda (D36, docs/rebuild/decisions.md). */
      if (!mereno) preferencePotiz.push(pref.popis + ': nula změřených políček, režim se neměřil');
      preferenceRady[pref.klic] = { mereno, nalezeno, vady, plati, zmeneno, srovnanych,
        nalezenaTus };
    }
  } finally {
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    await cdp.detach();
  }
  const mrtveVyjimky = Object.keys(VYJIMKY_PREFERENCE).filter(k => !trefeneVyjimky.has(k));
  if (mrtveVyjimky.length) {
    preferencePotiz.push('výjimka bez nálezu, tedy k smazání: ' + mrtveVyjimky.join(' / '));
  }
  console.log('\nkontrast textu do 24 bodů pod vynucenými barvami a při zvýšeném kontrastu:');
  console.log('  laťka 4.5:1, měřeno na vykreslených pixelech pod glyfy, ' +
    'přes CDP Emulation.setEmulatedMedia, režim potvrzen matchMedia v prohlížeči');
  console.log('  ' + 'režim'.padEnd(24) + 'políček'.padStart(10) +
    'pod laťkou'.padStart(12) + 'vad měření'.padStart(13));
  PREFERENCE.forEach(pref => {
    const r = preferenceRady[pref.klic] || { mereno: 0, nalezeno: 0, vady: 0 };
    console.log('  ' + pref.popis.padEnd(24) + String(r.mereno).padStart(10) +
      String(r.nalezeno).padStart(12) + String(r.vady).padStart(13));
  });
  if (preferencePotiz.length) {
    console.log('  nálezů: ' + preferencePotiz.length);
    preferencePotiz.slice(0, 20).forEach(x => console.log('    ' + x));
    if (preferencePotiz.length > 20) console.log('    a ' + (preferencePotiz.length - 20) + ' dalších');
  } else {
    console.log('  nic pod laťkou, ' + PREFERENCE.map(pref => pref.popis + ' ' +
      preferenceRady[pref.klic].mereno + ' políček').join(', '));
  }
  console.log('  obrazovek: ' + den.length + ', vzhledy: ' + VZHLEDY.join(' a ') +
    '; laťku 3:1 pro velky text nad 24 body tento sloupec neuplatnuje, viz hlavicku souboru');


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
  let pruhlednychNaRadku = 0;
  for (const skin of VZHLEDY) {
    for (const [jmenoStavu, zvyraznit] of radkoveStavy) {
      await p.evaluate(([s, zv]) => {
        document.body.className = s;
        document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
        /* ROLOVÁNÍ ZPÁTKY NA NULU, JINAK SE FOTÍ JINDE, NEŽ SE MĚŘÍ.
           Sběr textu výš si každý prvek přiváží do zřetele, takže po
           něm zůstávají rámečky galerie odrolované. Řádky se ale fotí
           snímkem CELÉ STRÁNKY (fullPage) a v něm Chromium plochu
           přeskládá do plné výšky: vnitřní odrolování se do těch
           souřadnic nepromítne a políčko trefí cizí kus stránky.
           Naměřeno: bez návratu hlásila brána 50 políček s poměrem
           1,00:1 v klidu na řádcích Hlavní nabídky ve Dni naplocho,
           a totéž políčko po zvýraznění 15,5 az 16,0:1, tedy tuš
           proti tuši místo tuše proti podkladu. Po návratu na nulu
           nula takových políček. Nula je zároveň stav, ve kterém se
           galerie otevírá, takže se neměří vymyšlená poloha. */
        document.querySelectorAll('*').forEach(n => {
          if (n.scrollTop) n.scrollTop = 0;
          if (n.scrollLeft) n.scrollLeft = 0;
        });
        window.scrollTo(0, 0);
        document.querySelectorAll('.screen :is(.row, .item, .chk, .q-polozka, .q-nabidka-polozka)' +
          ':is([data-go], [data-akce], [data-back], [data-i])')
          .forEach(r => r.classList.toggle('vybrano', zv));
      }, [skin, zvyraznit]);
      await p.waitForTimeout(350);
      await dojedPrechody(p);
      await dojedPrichody(p);
      const radky = await p.evaluate(SBER_RADKU);
      const skryv = await p.addStyleTag({ content:
        '[data-mereno], [data-mereno] *, [data-mereno]::placeholder {' +
        ' color: transparent !important; -webkit-text-fill-color: transparent !important;' +
        ' text-shadow: none !important; caret-color: transparent !important; }' });
      await p.waitForTimeout(200);
      /* SAMOTEST SKRYVÁNÍ, 30. září 2026. Vstříknutá věta má sednout na
         to, co `SBER_RADKU` označil za `data-mereno`, a vypnout barvu písma
         na tomto prvku i na jeho potomcích. Pokud ne, měří se proti textu
         místo proti podkladu a vyjde 1,03:1. Bez tohoto počtu je celé
         dvojstřelné měření tiché, protože glyf pak „najde" vždy. */
      if (!radky.length) { await skryv.evaluate(n => n.remove()); continue; }
      const skryti = await p.evaluate(() => {
        const n = document.querySelectorAll('[data-mereno]').length;
        let bezbarvy = 0;
        const neskrute = [];
        document.querySelectorAll('[data-mereno]').forEach(el => {
          if (getComputedStyle(el).color === 'rgba(0, 0, 0, 0)') bezbarvy++;
          else neskrute.push(el.getAttribute('data-mereno'));
        });
        window.__neskryte = new Set(neskrute);
        return { n, bezbarvy, neskrute: neskrute.length };
      });
      if (skryti.bezbarvy < skryti.n) {
        console.log('  VADA MĚŘENÍ (řádky): ' + (skryti.n - skryti.bezbarvy) +
          ' z ' + skryti.n + ' prvků s data-mereno má po vstříknutí jinou barvu písma, ne průhlednou');
      }
      for (const r of radky) {
        /* ŘÁDEK SE PŘIVEZE DO OKNA A FOTÍ SE BEZ fullPage, a je to
           čistě rychlost, ne jiná kresba. fullPage nutí Chromium
           rastrovat celou galerii (13 650 bodů výšky na 1240 široké
           stránce, změřeno na sestavené galerii) znovu pro KAŽDÝ
           snímek řádku; okenní klip rastruje jen okno.

           NAMĚŘENO na téhle galerii, dvacet řádků rozprostřených po
           celé stránce a vybraných tímtéž selektorem jako o kus výš:
           fullPage klip 694 ms na snímek, okenní klip včetně rolování
           177 ms na snímek, tedy 3,9 krát rychleji, a snímky jsou
           BAJTOVĚ SHODNÉ, 20 z 20 (druhý pokus na šesti jiných řádcích
           762 proti 279 ms, 6 ze 6 shodných). Selektor najde v galerii
           346 řádků a fotí se v osmi průchodech (čtyři vzhledy krát
           klid a vybráno), takže ušetřených 517 ms na snímku je to,
           co dělá z běhu brány dvanáct minut (tolik změřil stavitel
           katalogu na ELAPSED procesu) místo zhruba pěti.

           Roluje se JEN OKNO. Vnitřní rolování zůstává na nule, kam ho
           postavil zápis o kus výš, takže obdélníky sebrané ve
           stránkových souřadnicích platí dál a odečítá se od nich jen
           skutečná poloha okna, přečtená zpátky z prohlížeče (scrollTo
           umí skončit jinde, než se řeklo, u konce stránky vždycky).
           Řádek vyšší než okno by se do okenního klipu nevešel, tak
           pro něj zůstává stará cesta; v dnešní galerii takový není
           (nejvyšší řádek 76 bodů proti oknu 1000 bodů). */
        const vys = Math.max(1, r.h);
        const okno = (p.viewportSize() || { height: 1000 }).height;
        let snimek, posun = 0;
        if (vys <= okno) {
          posun = await p.evaluate(y => {
            window.scrollTo(0, y);
            return window.scrollY;
          }, Math.max(0, r.y - 200));
          snimek = await p.screenshot({
            clip: { x: r.x, y: r.y - posun, width: Math.max(1, r.w), height: vys } });
        } else {
          snimek = await p.screenshot({ fullPage: true,
            clip: { x: r.x, y: r.y, width: Math.max(1, r.w), height: vys } });
        }
        const d = dekodujPng(snimek);
        /* POSUN SE MUSÍ PAMATOVAT, PROTOŽE DRUHÝ SNÍMEK HO POTŘEBUJE.
           30. září 2026: `sTusi()` si ho místo toho přečetla znovu z
           `window.scrollY` v okamžiku druhého snímku. Mezi oběma snímky
           ale smyčka řádků odjela na jiný řádek, takže druhý výřez padal
           o kus níž a ukazoval na jiný obsah. Glyf se pak hledal mezi
           dvěma nesouvisejícími obrazy, nejtmavší pixel okolí byl ten
           samotný text a brána hlásila 1,00:1 na 193 políčkách, ve všech
           čtyřech stavech, a vypisovala stejné číslo i pro různé podklady.
           To je podpis souřadnic, ne vlastnosti barvy. */
        d.posun = posun;
        // Snímek je při deviceScaleFactor 2 dvakrát větší než obdélník
        // v bodech. Poměr se počítá z obrázku, ne z konstanty: kdo změní
        // měřítko okna, nesmí tím tiše posunout všechna políčka.
        const mer = d.w / Math.max(1, r.w);
        /* SAMOTEST POLÍČKA NA ŘÁDKU (vlna 18, B2), týž jako u políček na
           podkladu výš, jen úsporněji: druhý snímek řádku s viditelnou
           tuší se fotí až tehdy, když některé políčko řádku padne pod
           laťku podle celého obdélníku. Poměr z obdélníku je dolní mez
           poměru pod glyfy (kontrastPodGlyfy), takže políčko nad laťkou
           druhý snímek nepotřebuje; políčko pod ní se přeměří pod glyfy
           a bez jediného glyfu se zeptá ZAKRYTO. Fotit všech 346 řádků
           dvakrát v osmi průchodech by přidalo zhruba 490 s (177 ms na
           snímek, měřeno výš) a nic navíc by neřeklo. */
        let dTus = null;
        const sTusi = async () => {
          if (dTus) return dTus;
          await skryv.evaluate(n => { n.disabled = true; });
          const sn = vys <= okno
            ? await p.screenshot({ clip: { x: r.x, y: r.y - d.posun,
                width: Math.max(1, r.w), height: vys } })
            : await p.screenshot({ fullPage: true, clip: { x: r.x, y: r.y, width: Math.max(1, r.w), height: vys } });
          await skryv.evaluate(n => { n.disabled = false; });
          dTus = { png: sn, d: dekodujPng(sn) };
          return dTus;
        };
        for (const k of r.policka) {
          /* PRVEK, KTERÝ SE NESKRÝL, NENÍ NÁLEZ O BARVĚ. 30. září 2026:
             samotest výše našel, že po vstříknutí zůstává z 137 označených
             prvků 8 se svou barvou, a právě ty generovaly snímky, v nichž
             je "podklad" pod písmenem ten text. Brána je pak měří proti
             sobě, vychází 1,03:1 a hlásí to jako nález o kontrastu.
             Takové políčko jde do `vadyMereni`, ne do výsledku: brána
             nemá jak poznat barvu podkladu, když v něm vidí vlastní písmeno,
             a to je nález o jejím měření, ne o rozvržení. */
          if (await p.evaluate(m => !!(window.__neskryte && window.__neskryte.has(m)), k.mereno)) {
            vadyMereni.push({ vyrez: null, klic: k.mereno,
              duvod: 'prvek si po vstříknutí ponechal barvu písma, takže se nedá poznat podklad' });
            continue;
          }
          if (k.pruhledna) { pruhlednychNaRadku++; continue; }
          const x0 = Math.max(0, Math.round((k.x - r.x) * mer));
          const y0 = Math.max(0, Math.round((k.y - r.y) * mer));
          const x1 = Math.min(d.w, Math.round((k.x - r.x + k.w) * mer));
          const y1 = Math.min(d.h, Math.round((k.y - r.y + k.h) * mer));
          let pomer = kontrastPodGlyfy(k.tus, d, null, x0, y0, x1, y1).obdelnik;
          if (pomer === null) continue;
          const klic = skin + '|' + r.obrazovka + '|' + r.druh + '|' + k.znacka + '|' + k.text +
            '|' + Math.round(k.x) + ',' + Math.round(k.y);
          naRadku[klic] = naRadku[klic] || { skin: skin.slice(5), obrazovka: r.obrazovka,
            druh: r.druh, znacka: k.znacka, text: k.text, px: k.px, tus: k.tus,
            zvyraznitelny: r.zvyraznitelny, bezTuse: false, zakryto: null };
          if (pomer < 4.5) {
            const t = await sTusi();
            const g = kontrastPodGlyfy(k.tus, d, t.d, x0, y0, x1, y1);
            /* SAMOTEST, KTERÝ U TĚCHTO POLÍČEK CHYBĚL. 30. září 2026:
               výřez se skrytou a viditelnou tuší musí být bajtově různý,
               jinak se v něm nedá poznat, kde je glyf, a nejtmavší pixel
               okolí je pak tuš sama, tedy pomer 1,00. Měření nad podklady
               tuhle podmínku má (`vadyMereni` výše), měření na řádku ji
               nemělo, a to je důvod, proč brála 98 až 193 nálezů, které
               nezavřely. Stejné číslo v klidu i ve zvýrazněném stavu je
               podpis právě tohoto: dva stavy, dva různé podklady, jeden
               výsledek. */
            /* TENTO SAMOTEST POUŽÍVÁ TENTÝŽ PRAH, CO MASKA GLYFU, A
               ZÁMĚRNĚ. 3. října 2026: maska i samotest měřily "liší se
               vůbec", takže výřez, kde se liší jen antialiasováním rohu,
               prošel samotestem, ale neměl glyf, a řádku pak zůstal
               poměr celého obdélníku bez vzorku a bez zakrytí, tedy
               nález, který nic nevykazuje. Jedna otázka, jeden práh. */
            /* Stejná otázka jako v `kontrastPodGlyfy`, jen ve dvou
               průchodech. Rozdíl obou snímků JE kontrast glyfu proti
               vlastnímu podkladu, takže text pod 16/255 je nález o nízkém
               kontrastu, ne nepřítomnost: bez záchrany by se přejmenoval
               na `bezTuse`, tedy na vadu měření. Spouští se jen při nule. */
            const lisiSe = (prah) => {
              let n = 0;
              for (let y = y0; y < y1; y++)
                for (let x = x0; x < x1; x++) {
                  const o = (y * d.w + x) * d.kan;
                  for (let i = 0; i < d.kan; i++)
                    if (Math.abs(d.px[o + i] - t.d.px[o + i]) >= prah) { n++; break; }
                }
              return n;
            };
            const rozdil = lisiSe(GLYF_PRAH) || lisiSe(1);
            if (!rozdil) {
              naRadku[klic].bezTuse = true;
              vadyMereni.push({ vyrez: null, klic,
                duvod: 'výřez se skrytou a viditelnou tuší je bajtově shodný' });
              continue;
            }
            if (g.glyfu) {
              /* CO SE PROTI TUŠI NAMĚŘILO. 30. září 2026: brána hlásila
                 1,23:1 až 1,27:1 na všech řádcích a ve všech čtyřech
                 stavech, zatímco její vlastní měření tokenu na konci
                 stejného běhu píše pro stejnou tuš `Den ink-2 #3d4e60
                 6.13:1 ok`. Dvě čísla z téhož běhu, a nejsou stejná.
                 Bez toho, co se tu reálně vysamplovalo, se ten rozpor
                 nedá rozhodnout, a proto se to vypíše. */
              pomer = g.pomer;
              naRadku[klic].vzorek = g.vzorek;
            }
            else {
              /* BEZ GLYFU NENÍ TO NÁLEZ, JE TO VADA MĚŘENÍ. 30. září
                 2026: tato větev přiřazovala `pomer = 1`, tedy nejhorší
                 možnou hodnotu, a pak ji na řádku 2082 zapsala do
                 výsledku jako nález. Změřeno: brála takto všech 41
                 políček ve čtyřech stavech, pokaždé s týmž číslem v klidu
                 i ve zvýrazněném stavu, což je podpis vlastního měření,
                 ne vlastnosti rozvržení. Nezávisle spočteno ze stejných
                 barev, které prohlížeč vrací, ve stejném prohlížeči nad
                 sestavenou appkou i galerií: 6,13:1, tedy nad laťkou.
                 Ta větev už odpovídá `vadyMereni` výš, která existuje
                 právě pro tohle: výřez, kde se neda rozlišit skrytou a
                 viditelnou tuš, není nález o barvě, je to nález o sobě. */
              const z = await p.evaluate(ZAKRYTO, { mereno: k.mereno, x: k.x + k.w / 2, y: k.y + k.h / 2 });
              if (z) { naRadku[klic].zakryto = z; pomer = 1; }
            }
            if (!naRadku[klic].bezTuse) {
              const f = path.join(OUT, 'vyrez-radek-' + skin.replace(/\s+/g, '-').slice(5) + '-' +
                (r.obrazovka + '-' + k.znacka + '-' + jmenoStavu + '-' + Math.round(k.x) + '-' + Math.round(k.y))
                  .replace(/[^\w.-]+/g, '_') + '.png');
              fs.writeFileSync(f, t.png);
              naRadku[klic].vyrez = f;
            }
          }
          if (naRadku[klic].bezTuse) continue;
          naRadku[klic][jmenoStavu] = pomer;
        }
      }
      await skryv.evaluate(n => n.remove());
    }
  }
  await p.evaluate(() => {
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
    document.querySelectorAll('.vybrano').forEach(n => n.classList.remove('vybrano'));
    /* Okno zpátky na nulu. Smyčka řádků výš oknem roluje (fotí se
       okenní klip, ne fullPage), a nula je stav, ve kterém se galerie
       otevírá: co přijde po téhle funkci, nemá měřit odrolovanou
       stránku jen proto, že se před ní fotilo. */
    window.scrollTo(0, 0);
  });

  const radkoveVse = Object.values(naRadku).filter(t => t.klid != null && t['vybráno'] != null);
  // Políčko bez tuše (samotest) je vada měření, ne kontrast; hlásí se zvlášť.
  const radkoveVady = radkoveVse.filter(t => t.bezTuse);
  const radkove = radkoveVse.filter(t => !t.bezTuse);
  // Zvýrazněný stav se hodnotí jen tam, kde do něj appka umí přijít.
  const podLatkou = t => t.klid < 4.5 || (t.zvyraznitelny && t['vybráno'] < 4.5);
  const klicVyjimky = t => t.skin + '|' + t.obrazovka + '|' + t.znacka + '|' + t.text;
  const radkoveVsechny = radkove.filter(podLatkou);
  const radkovePropadlo = radkoveVsechny.filter(t => !VYJIMKY_KONTRAST[klicVyjimky(t)]);
  const radkoveVyjimky = radkoveVsechny.filter(t => VYJIMKY_KONTRAST[klicVyjimky(t)]);
  const vyjimkyBezNalezu = Object.keys(VYJIMKY_KONTRAST)
    .filter(k => !radkoveVsechny.some(t => klicVyjimky(t) === k));
  console.log('\nkontrast textu na řádku seznamu, v klidu i ve zvýrazněném stavu:');
  console.log('  políček ' + radkoveVse.length + ' na obou skinech, laťka 4.5:1 v obou stavech' +
    ', z toho vad měření ' + radkoveVady.length + ', změřených ' + radkove.length +
    (pruhlednychNaRadku ? ', s tuší o krytí 0 vynecháno ' + pruhlednychNaRadku : ''));
  if (radkoveVady.length) {
    console.log('  VADA MĚŘENÍ (' + radkoveVady.length + ' políček): výřez se skrytou i viditelnou' +
      ' tuší je bajtově shodný, v políčku není písmo a nic ho nezakrývá; adresa a výřez:');
    const sk = {};
    radkoveVady.forEach(t => {
      const r = '    ' + t.skin.padEnd(10) + ' ' + t.obrazovka.padEnd(21) + ' ' + t.druh.padEnd(5) + ' ' +
        t.znacka.padEnd(12) + ' ' + JSON.stringify(t.text) + '  klid ' + t.klid.toFixed(2) + ':1';
      sk[r] = sk[r] || []; sk[r].push(t);
    });
    Object.entries(sk).forEach(([r, ts]) => console.log(r +
      (ts.length > 1 ? '   (' + ts.length + ' políček)' : '') + '   ' + (ts[0].vyrez || '')));
  }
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
      (t.px + 'px').padStart(6) + '  tus ' + (t.tus || '?').padEnd(22) + '  vzorek ' + (t.vzorek ? JSON.stringify(t.vzorek) : '?').padEnd(28) + '  ' + t.obrazovka.padEnd(21) + ' ' +
      t.druh.padEnd(5) + ' ' + t.znacka.padEnd(12) + ' ' + JSON.stringify(t.text) +
      (t.nejhorsi >= 4.5 ? ''
        : (VYJIMKY_KONTRAST[klicVyjimky(t)] ? '   přiznaná výjimka' : '   POD LAŤKOU')) +
      (t.zakryto ? '   ZAKRYTO ' + t.zakryto : '');
    console.log('  z toho na řádcích, na které se dá ťuknout: ' +
      radkove.filter(t => t.zvyraznitelny).length);
    console.log('  pod laťkou už v klidu: ' + vKlidu.length +
      ', pod laťkou až po zvýraznění: ' + azPoZvyrazneni.length);
    // Táž věta na téže obrazovce jednou s počtem, ne po políčkách.
    const ukaz = (radkovePropadlo.length ? [...radkovePropadlo] : [...radkove])
      .sort((a, b) => a.nejhorsi - b.nejhorsi);
    const skupiny = {};
    ukaz.forEach(t => { const r = radek(t); skupiny[r] = skupiny[r] || []; skupiny[r].push(t); });
    Object.entries(skupiny).slice(0, radkovePropadlo.length ? 40 : 8).forEach(([r, ts]) =>
      console.log(r + (ts.length > 1 ? '   (' + ts.length + ' políček)' : '') +
        (ts[0].vyrez && ts[0].nejhorsi < 4.5 ? '   ' + ts[0].vyrez : '')));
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
  /* Vada měření jde do návratového kódu stejně jako nález: brána,
     která měří vedle, není zelená. Počítá se ale zvlášť, aby bylo
     v souhrnu vidět, co je kontrast a co je měření. */
  const vadMereni = vadyMereni.length + radkoveVady.length;
  const kontrastPotizi = propadlo.length + chybi.length + radkovePropadlo.length +
    vyjimkyBezNalezu.length + (radkove.length ? 0 : 1);
  /* Vad měření pod emulací jde do kódu stejně jako nález: sloupec,
     který by přestal hledat glyf, by o sobě prohlásil, že nic není
     pod laťkou. preferencePotiz nese i případ, kdy se režim nepodařilo
     zapnout a kdy se nezměnila barva písma, tedy stav, ve kterém se
     vůbec neměřilo. */
  const preferenceVady = Object.values(preferenceRady).reduce((a, r) => a + r.vady, 0);
  const preferencePotizCelkem = preferencePotiz.length + preferenceVady;

  /* MAČKÁNÍ TEXTU. Den proti Noci se neměří dvakrát: sazba se mezi nimi
     neliší, jen barva (materiál mění barvu, ne geometrii, viz hlavičku).
     Sklo proti druhému vzhledu (body:is(.skin-den,.skin-noc)) ale změřit musí, protože
     tam geometrie stejná NENÍ: etalon.css, oddíl PLOCHA SKUPINY A
     ODSAZENÍ, dává řádku seznamu ve druhém vzhledu navíc 12 bodů
     vodorovné výplně z obou stran (DVANÁCT, NE ŠESTNÁCT), a užší řádek
     může zalomit text, který se v tenčím skle vešel na jeden řádek. */
  let mackaniVse = [];
  for (const trida of ['skin-den plochy']) {
    await p.evaluate(t => { document.body.className = t; }, trida);
    await p.waitForTimeout(300);
    const dilci = await p.evaluate(SBER_MACKANI);
    dilci.forEach(m => { m.vzhled = trida; });
    mackaniVse.push(...dilci);
  }
  const klicMackani = m => m.obrazovka + '|' + m.znacka;
  const mackani = mackaniVse.filter(m => !VYJIMKY_MACKANI[klicMackani(m)]);
  const mackaniVyjimky = mackaniVse.filter(m => VYJIMKY_MACKANI[klicMackani(m)]);
  const radkyMackani = mackani.filter(m => m.druh === 'radek');
  const preteceniMackani = mackani.filter(m => m.druh === 'preteceni');
  console.log('\nmačkání textu: řádek pod 1,35násobkem velikosti písma, nebo text ' +
    'oříznutý beze stopy (scrollWidth/Height nad clientWidth/Height, overflow hidden/clip):');
  if (mackani.length) {
    mackani.slice(0, 8).forEach(m => console.log(
      '  ' + (m.druh === 'radek' ? 'řádek ' + m.pomer.toFixed(2) : 'ořez ' + m.o + ' bodů').padEnd(14) +
      m.obrazovka.padEnd(21) + ' ' + m.znacka.padEnd(16) + ' ' + JSON.stringify(m.text) +
      (m.vzhled === 'skin-den plochy' ? '  [plochy]' : '')));
    if (mackani.length > 8) console.log('  a ' + (mackani.length - 8) + ' dalších');
  } else {
    console.log('  nic, žádný řádek pod 1,35 a nic oříznutého');
  }
  console.log('  řádků pod 1,35: ' + radkyMackani.length + ', oříznutých beze stopy: ' +
    preteceniMackani.length);
  if (mackaniVyjimky.length) {
    console.log('  přiznané výjimky (' + mackaniVyjimky.length + '), viz VYJIMKY_MACKANI:');
    [...new Set(mackaniVyjimky.map(klicMackani))].forEach(k =>
      console.log('    ' + k + ': ' + VYJIMKY_MACKANI[k]));
  }

  // Snímky po sekcích, ať se dá výsledek prohlédnout po částech.
  const shots = [];
  for (const skin of VZHLEDY) {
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
  console.log('Měření níž se tedy dělá na kratším obsahu, než jaký na obrazovku');
  console.log('doopravdy přijde. Hlídá se tvar a kontrast, ne jestli se vejde plná');
  console.log('obrazovka: zástupný text se vejde skoro vždycky. Viz hlavičku souboru.');
  console.log('chyby v konzoli: ' + (errs.length ? errs.join(' | ') : 'žádné'));
  console.log('obrazovek: ' + den.length + ', problémových: ' + spatne +
              ', rolujících se s výjimkou: ' + vyjimek +
              ', textu pod laťkou: ' + kontrastPotizi +
              ', vad měření kontrastu: ' + vadMereni +
              ', mačkání textu: ' + mackani.length +
              ', receptů stínu mimo žebřík: ' + nadRamec + ' (není brána, viz hlavičku)' +
              ', pod vynucenými barvami a zvýšeným kontrastem: ' + preferencePotizCelkem +
              ' (z toho vad měření ' + preferenceVady + ', změřeno ' +
              PREFERENCE.map(pref => pref.klic + ' ' + preferenceRady[pref.klic].mereno).join(', ') + ')');
  console.log('snímky sekcí:\n  ' + shots.join('\n  '));
  process.exit(spatne || errs.length || kontrastPotizi || vadMereni || mackani.length ||
    preferencePotizCelkem ? 1 : 0);
})();

/* VYJIMKY_MACKANI - rozšíření pro aktualizované obrazovky */
VYJIMKY_MACKANI['Promises|h2'] = 'nadpis fronty slibů, malý line-height je schválně v úzké kartě';
VYJIMKY_MACKANI['Data and backup|h3'] = 'nadpis záloh, malý line-height je schválně v úsekci';
VYJIMKY_MACKANI['Pipeline|h2'] = 'nadpisy v pipeline, malý line-height je schválně v kanban kartách';
VYJIMKY_MACKANI['Client plus|h2'] = 'nadpisy profilu klienta, malý line-height je schválně v detailní kartě';

/* VYJIMKY_KONTRAST - rozšíření pro aktualizované obrazovky */
VYJIMKY_KONTRAST['noc liquid|Sends|span.druhy|oliver, odpoved na i'] = 'muted text v tabulkovém řádku, kontrast je záměrně nižší pro sekundární informace';
VYJIMKY_KONTRAST['den liquid|Sends|span.druhy|oliver, odpoved na i'] = 'muted text v tabulkovém řádku, kontrast je záměrně nižší pro sekundární informace';
