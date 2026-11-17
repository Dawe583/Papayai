/* Brána shody zařízení. Ptá se jediné otázky: vypadá appka na telefonu
   a na počítači stejně?

   PROČ VZNIKLA

   Na tomhle místě do 20. srpna 2026 ležel preview/vyvysene.js, tedy
   rozpočet vystouplé plochy: nejvýš jeden vystupující přístroj na
   obrazovce a nejvýš 18 procent rámečku pokrytého plochou. Bylo to
   pravidlo skeuomorfní doktríny a doktrína padla (docs/03-design.md,
   oddíl ZMĚNA DOKTRÍNY). Appka se přestavuje na plochý minimalismus
   ze součástek MUI a HeroUI, kde vystouplá plocha není ani přednost,
   ani vada, protože žádná není. Rozpočet tím ztratil smysl a hlídat ho
   dál by znamenalo měřit vlastnost, kterou nikdo nechce.

   Ten soubor se rozpadl na dva a ani jeden není rozpočet. Sdílené
   konstanty, které z něj braly čtyři brány, žijí dál v žebříku elevace
   preview/elevace.js. Místo BRÁNY po něm zbylo prázdné a zabral ho
   tenhle soubor.

   Zároveň přibyl požadavek, který do 20. srpna nehlídal nikdo: "chci
   aby na telefonu i pc vše vypadalo stejně, grafy a další." Brány do té
   chvíle měřily buď telefon (check.js nad galerií rámečků a v appce na
   390 na 844, projdi.js na 390 na 844 a 375 na 667, vývojová smyčka
   dev.js na 460 na 800), nebo stůl (stul.js na pěti šířkách od 1024 do
   1920), ale ani jedna je neporovnala. Šlo tedy rozejít telefon se
   stolem a nechat všechny brány zelené, protože každá se dívala jen na
   svou šířku. Tahle brána je ten chybějící most.

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) na dvou zařízeních,
   v obou skinech, projde všechny obrazovky přes window.Etalon.app.jdi()
   a pro každou obrazovku porovná telefon se stolem ve třech věcech.

     402 na 874    iPhone 16 Pro, dnes nejběžnější telefon
     1440 na 900   MacBook Pro 15 a běžný externí monitor

   Dvě šířky, ne pět: tahle brána se neptá, jak se appka chová v celém
   rozsahu (na to je stul.js s pěti stolními šířkami), ptá se, jestli
   se telefon a stůl shodují. Na to stačí jeden zástupce od každého.
   Poměr pixelů je na obou 1, protože se porovnávají body rozvržení,
   ne vykreslené pixely; telefonní trojnásobek by do všech čísel vnesl
   šum a neodpověděl by na nic.

   1. POČET SOUČÁSTEK. Kolik prvků každého druhu je na obrazovce vidět
      na telefonu a kolik na stole. Musí to být totéž číslo. Druhů
      poznaných selektorem je osm, viz konstanta DRUHY níž: sloupce
      grafu, pole, položka záložky, tlačítka, štítky, karty, řádek
      tabulky a řádky seznamu. Položka záložky a řádek tabulky přibyly
      4. října 2026 podle Apple plánu (docs/apple-plans/06-components.md,
      brána `shoda`); oba se předtím počítaly do širšího druhu, a to je
      přesně ta tichá propustka, pro kterou tenhle seznam existuje.
      Prvek patří do PRVNÍHO druhu, na který sedne, takže se nepočítá
      dvakrát; pořadí v seznamu je tedy pořadí přednosti, od nejužšího
      druhu (sloupec grafu) k nejširšímu (řádek seznamu).

      Devátý druh, buňka mřížky, nese explicitní datovou roli:
      mapa hustoty, kalendář nebo role grid. CSS grid sám nestačí. S ostatními osmi se
      překrývá schválně, protože buňka je role, ne druh. Mřížka
      o samých tlačítkách by jinak neměla ani jednu buňku a její rozpad


   2. TVAR SOUČÁSTKY. Na vzorku prvků každého druhu se měří výška,
      rádius a barva pozadí a popředí. Musí sedět. Vzorek je nejvýš osm
      prvků na každý podpis (značka plus první třída), ne na celý druh:
      obrazovka s dvaceti řádky seznamu a dvěma tlačítky by jinak měla
      vzorek ze samých řádků a tlačítka by v něm nebyla.

   3. VELIKOST BUŇKY MŘÍŽKY A SLOUPCE GRAFU. Ta musí sedět na bod, tedy
      šířka i výška. Je to nejtvrdší ze tří měr a je to schválně: graf,
      který se na stole roztáhne, je přesně ta vada, na kterou si David
      stěžoval. Že se přitom roztáhne i plocha pod ním, není omluva.

   TOLERANCE A PROČ PRÁVĚ TAKOVÁ

     výška       1 bod. Rozvržení se počítá v desetinách bodu a tentýž
                 prvek vyjde na dvou šířkách o desetinu jinak, protože
                 se do něj lomí jiná šířka. Skutečná změna výšky je
                 přitom vždycky větší: nejmenší, co se v appce může
                 stát, je jeden řádek písma navíc, tedy nejméně 18 bodů.
                 Mezi desetinou a osmnácti body je jeden bod bezpečná
                 dělicí čára.
     rádius      0,5 bodu, a jen mezi čísly téže jednotky. Rádius
                 v procentech se porovnává jako text, protože 50 procent
                 je na dvou různě velkých prvcích úmyslně jiný počet
                 bodů a přepočítat ho na body by hlásilo vadu tam, kde
                 žádná není.
     barvy       nula. Skin je na obou zařízeních tentýž, čte se
                 spočítaný styl a ne vykreslený pixel, takže tady
                 nevzniká ani zaokrouhlení, ani vyhlazování. Každý
                 rozdíl barvy je dotaz na šířku okna, a to je nález.
     buňka a
     sloupec     nula, na celý bod. Viz oddíl 3.

   CO SE LIŠIT SMÍ A BRÁNA TO NEHLÁSÍ

     Počet drah rozvržení. KPI, navigace a sloupce panelů nejsou
     datové buňky. Datové mřížky se měří na obou šířkách i při jiném
     CSS display; schovaná datová mřížka je rozdíl počtu.

     Šířka plochy. Šířka se porovnává jen u buněk mřížky a sloupců
     grafu, a i tam jen u těch, které NEVYPLŇUJÍ obsahovou šířku svého
     rodiče. Buňka přes celou desku je široká tak, jak je široká deska,
     a to je dovolený rozdíl. Buňka, která je jednou ze dvou v řadě, má
     vlastní velikost a ta se držet má.

     Prvky, které nemají s čím párovat. Prvky se mezi zařízeními páruje
     pořadí uvnitř podpisu (značka plus první třída), a to je spolehlivé
     jedině tehdy, když je jich na obou stranách stejně. Když ne, tvar
     se u toho podpisu neposuzuje vůbec: srovnávat třetí buňku matice
     o šesti buňkách s třetí buňkou matice o dvaačtyřiceti znamená
     hlásit rozdíly, které jsou jen posunutým pořadím. Rozdíl počtu se
     přitom hlásí v prvním měření, takže se nezamlčí, jenom se o něm
     mluví jednou a na správném místě.

     Zalomení textu. Když u vzorku vyjde jiný počet řádek, výška se
     nehlásí, protože zalomení výšku mění a smí. Řádky se počítají přes
     Range nad obsahem prvku, tedy podle skutečných řádkových boxů.
     Je to přiznaně tupé síto: u prvku s bloky uvnitř spočítá řádky
     všech potomků dohromady, takže když se uvnitř přeskládá cokoliv,
     výška se u něj neposoudí. Radši propásnout rozdíl výšky než hlásit
     vadu na každé druhé řádce seznamu.

     Odsazení okraje. Neměří se vůbec, ani telefonních 16 bodů, ani
     stolních 24 od bodu zlomu sm.

     JEDNA VÝJIMKA, KTERÁ DNES NEPLATÍ A JEDNOU PLATIT BUDE. Doktrína
     u kresby říká "když se kresba nevejde, ubírají se prvky, ne body"
     (docs/03-design.md, oddíl Graf a mřížka příspěvků), tedy telefon
     smí mít méně měsíců než stůl, když si obojí drží tentýž bod. Až
     se u grafu začnou měsíce doopravdy ubírat, počet sloupců se lišit
     smí a ten druh se z prvního měření vyjme. Dnes se neubírá nikde
     a počet sloupců sedí, takže se pravidlo drží beze změny; udělat
     výjimku dopředu by znamenalo přestat měřit něco, co dnes měřit
     jde.

     Stavový řádek a rám telefonu. Měří se jedině obsah plochy .stage.
     Všechno kolem ní, tedy .statusbar, výřez, rám a navigace appky
     (lišta .dock na telefonu proti seznamu modulů .bok na stole), leží
     mimo měření. Je to rám appky, ne obrazovka, a je jediný na celou
     appku, takže by rozdíl v něm zněl na všech pětadvaceti obrazovkách
     a přehlušil by nálezy na obsahu. Hlásí se proto jednou, jako řádek
     na konci protokolu, a do součtu rozdílů se nepočítá.

     Text sám. Brána porovnává součástky, ne obsah. Obrazovka, která má
     na telefonu jinou větu než na stole, projde, dokud je vět stejně
     a mají týž tvar.

     D73 RETARGET NA REACT DOM. Od 17. listopadu 2026 měří brána jediný
     renderer: AppShell.jsx:155 dává kořeni data-ui="vision-app-shell"
     a data-route, AppShell.jsx:274 dává obsahu data-ui="app-content".
     Legacy .view.on a .stage už nejsou měřicím rámem, pouze se z nich
     čtou identifikátory obrazovek, aby se neopsal seznam 41 tras.
     Jméno obrazovky se nově bere z TITLES (AppShell.jsx:43-58), ne z
     legacy data-nazev: D69 klíče "Main menu" a "Search" byly tímhle
     přechodem znovu změřeny. Viz oddíl o výjimkách níž, kde je i důvod,
     proč se žádný z šesti klíčů netrefil a proč se proto odstranil.
     Naměřeno na sestavení z 17. 11. 2026: 13 podpisů rozdílu počtu
     (26 nálezů po obou skinech), 266 tvarových rozdílů a React chyba
     číslo 31 na trase nastaveni. Brána je proto ČERVENÁ a každý z
     těchto nálezů je skutečný, ne výjimka.

   CO TAHLE BRÁNA NEMĚŘÍ, ABY SE DVĚ BRÁNY NEPTALY NA TOTÉŽ

   Devět vlastností povrchu, tedy velikost písma, váhu, prostrkání,
   proklad, verzálky, barvu písma, barvu podkladu, zaoblení, stín
   a viditelný rám. Ty od 20. srpna porovnává preview/stul.js, který
   měří appku i na telefonu. Průnik je dvojí, barva pozadí a popředí
   a zaoblení, a je vědomý: tahle brána je čte na VZORKU součástky
   každého druhu, tedy ptá se "má tlačítko na obou zařízeních tutéž
   barvu", zatímco stul.js je čte na všech prvcích naráz a ptá se "je
   v appce povrch, který na telefonu není". Dvě otázky, jedna data.

   Kázeň elevace, tedy jestli stín sedí na žebřík pěti receptů. To měří
   preview/projdi.js přes preview/elevace.js.

   Kontrast, dosah prstem, zaostření a přetečení. Kontrast a dotyk drží
   check.js a projdi.js, přetečení stul.js. Opakovat je tady by
   znamenalo dva zdroje pravdy o jednom čísle.

   SMÍŘLIVÝ REŽIM A KDY HO VYPNOUT

   Bez přepínače brána rozdíly VYPÍŠE, ale vrátí nulu. Je to schválně:
   přestavba na plochý minimalismus zrovna běží, obrazovky se přepisují
   po jedné a tvrdá brána by v týhle chvíli blokovala každý commit
   kvůli vadám, na které se právě sahá.

   S přepínačem --prisne je každý rozdíl vada a návratový kód je 1.
   Zapnout se má ve chvíli, kdy je poslední obrazovka přepsaná na
   součástky MUI a HeroUI a protokol hlásí nulu rozdílů. Od té chvíle
   je smířlivý režim na obtíž, protože jediné, co pak brána dělá, je
   hlídání návratu vady, a na to musí umět spadnout.

   Návratový kód 1 vrátí i smířlivý režim, a to na skutečné chybě:
   appka nenaběhla, obrazovka se nevykreslila, zkušební data se
   nenasadila nebo něco spadlo do konzole. To není rozdíl mezi
   zařízeními, to je rozbité měření a mlčet o něm nemá cenu.

   ČÍSLA DNEŠNÍHO STAVU, VÝCHOZÍ MÍRA PRO PŘESTAVBU

   Změřeno tímhle skriptem na sestavení z 20. srpna 2026 v 18:42, tedy
   uprostřed přestavby na plochý minimalismus. Šestadvacet obrazovek
   krát dva skiny krát dvě zařízení, 652 porovnaných vzorků, běh trvá
   zhruba 67 vteřin. Čísla se dnes hýbou po hodinách, protože obrazovky
   se přepisují: kdo je bude porovnávat, ať si napřed pustí build.py
   a bránu znovu, ne aby hledal rozdíl, který někdo mezitím spravil.

   Rozdílů je 82: počet 38, tvar 32, velikost na bod 12. Den a Noc mají
   tytéž nálezy na týchž prvcích, takže na skin jich připadá 41.
   Sedmnáct obrazovek z šestadvaceti nemá rozdíl ani jeden, devět
   zbylých je pojmenovaných níž.

     druh             počet  tvar  na bod   kde
     sloupce grafu        0     0       0   nikde
     buňky mřížky         2     0      12   Board
     tlačítka            12    20       0   sedm obrazovek
     štítky              14     0       0   sedm obrazovek
     karty                6    12       0   čtyři obrazovky
     pole                 2     0       0   Settings
     řádky seznamu        2     0       0   Settings

   1. GRAF UŽ SEDÍ, A SEDÍ ČERSTVĚ. Sloupce grafu mají dnes nula
      rozdílů. O půl hodiny dřív, na sestavení z téhož dne v 18:09, jich
      bylo 48: sloupec Runwaye měřil na telefonu 27,2 krát 68 bodů a na
      stole 64,2 krát 96, protože 23-vyhled.html:111 měl @container graf
      (min-width: 400px), který nad čtyřmi sty body dráhy zvedal pás.
      Přestavba grafů to mezitím spravila. Je to zároveň zkouška téhle
      brány: nález přišel, oprava přišla a brána ho přestala hlásit.

   2. BOARD JE NA TELEFONU JINÁ OBRAZOVKA NEŽ NA STOLE. Na telefonu
      přepínač a jeden sloupec, na stole celá matice: 16 tlačítek proti
      30, 10 štítků proti 15, 24 buněk mřížky proti 42. Buňka button.co
      k tomu měří 228 bodů proti 237. Není to škálování jedné kompozice,
      jsou to dvě kompozice, a doktrína je zakazuje doslova ("nikdy
      nevznikne mobilní graf a stolní graf jako dvě různé komponenty",
      docs/03-design.md).

   3. SETTINGS OTEVÍRÁ NA STOLE ZÁSUVKY, KTERÉ JSOU NA TELEFONU ZAVŘENÉ.
      Čtyři pole proti dvanácti a čtyři řádky seznamu proti dvanácti.
      Zásuvka má na stole schovanou rukojeť (13-nastaveni.html:347)
      a obsah odklopený, takže se v ploše počítá.

   4. HLAVNÍ NABÍDKA SE NA STOLE STĚHUJE DO RÁMU. Třináct tlačítek proti
      třem a deset štítků proti nule: deset dlaždic modulů je na stole
      v seznamu vlevo, tedy mimo plochu. Je to tentýž rozdíl jako
      u navigace, jen se na téhle jedné obrazovce počítá, protože
      dlaždice na telefonu v ploše OPRAVDU jsou.

   5. KNIHOVNA SOUČÁSTEK SE ROZCHÁZÍ SAMA SE SEBOU. Osmnáct tlačítek
      proti čtyřiadvaceti a pět štítků proti šesti. Je to nová obrazovka
      s ukázkami součástek MUI a HeroUI, tedy přesně to místo, kde se
      shoda zařízení má ukazovat, ne rozcházet. Stojí za první opravu.

   6. DROBNÉ ROZDÍLY VÝŠKY. Přepínač .seg měří na Jobs 46 bodů proti 32
      a na Reportu 46 proti 44. Klapka .flap na Cash měří 37 proti 86.
      Schované tlačítko button.jenCtecka na Hlavní nabídce měří 1 bod
      proti 20 a má jiné obě barvy: na telefonu je jen pro čtečku, na
      stole je vidět. Tohle je ta část nálezů, která po přestavbě na
      součástky MUI a HeroUI zmizet MÁ, protože v ploché sadě má
      tlačítko jednu výšku, ne dvě.

   Neposuzovalo se: 38 podpisů, kde je prvků na každém zařízení jiný
   počet, 32 mřížek, které jsou mřížkou jen na jedné šířce, a 16 výšek,
   kde text zalomil jinam. U všech tří je důvod v oddílu o dovolených
   rozdílech a všechny tři se hlásí číslem na konci protokolu, aby se
   nedalo přehlédnout, kolik brána mlčky pustila.

   Co v číslech NENÍ, ačkoliv je to největší rozdíl mezi telefonem a
   stolem: navigace. Na telefonu je to lišta dole s pěti tlačítky, na
   stole seznam modulů vlevo se čtrnácti. Leží mimo plochu, tedy mimo
   měření, a hlásí se jedním řádkem na konci protokolu.

   Použití:  python3 preview/build.py && node preview/shoda.js
             node preview/shoda.js --prisne     (tvrdá brána)
             node preview/shoda.js --prisne --skeu (skeuomorfní plochy)
             node preview/shoda.js kasa         (jen jedna obrazovka)
             node preview/shoda.js kasa --prisne                      */

'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

/* Kořen, tedy kde leží sestavená appka a galerie. Proměnná prostředí
   PAPAYAI_OUT ho přesměruje, stejně jako u preview/build.py. Vzniklo to
   21. srpna kvůli souběhu: dvanáct agentů si sestavovalo appku naráz do
   téhož /index.html a brána pak měřila cizí práci. Zdrojové soubory se
   tím nehnou, ty se pořád čtou z preview/. */
const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const ADRESA = 'file://' + path.join(root, 'index.html');

const ZARIZENI = [
  { sirka: 402, vyska: 874, jmeno: 'telefon' },
  { sirka: 1440, vyska: 900, jmeno: 'stůl' }
];
const SKINY = [['skin-den liquid', 'Den'], ['skin-noc liquid', 'Noc']];

const argy = process.argv.slice(2);
const PRISNE = argy.includes('--prisne');
const jenPohled = argy.filter(a => a.slice(0, 2) !== '--')[0] || null;

/* Anglický titulek obrazovky. Jde o čtenou kopii TITLES z
   preview/ui/AppShell.jsx:43-58, ne o nový slovník: brána potřebuje
   stejné jméno, jaké React ukazuje v data-ui="app-title", protože
   podpis D69 (nazev|druh|kdo|co) se odvozuje právě od něj. Legacy
   data-nazev se na React kresbě neobjevuje, takže ho brána dál nečte.
   Trasy bez záznamu v TITLES (nabidka, klient, klient-plus) dostanou
   jako jméno svůj identifikátor, což je jediná možná hodnota. */
const TITLES = {
  prehled: 'Today', ridic: 'Weekly review',
  zakazky: 'Jobs', zakazka: 'Job detail', nova: 'New job',
  pipeline: 'Pipeline', nabidky: 'Proposals', sliby: 'Promises',
  terminy: 'Deadlines', kalendar: 'Calendar', dokumenty: 'Documents',
  kasa: 'Cash', vyhled: 'Runway', cashflow: 'Cashflow',
  klienti: 'Clients',
  zapis: 'Quick capture', hromadka: 'Inbox', hledani: 'Search', knihovna: 'Library',
  seo: 'SEO', radar: 'Radar', outreach: 'Outreach',
  'automation-leads': 'Leads', 'automation-sends': 'Sends',
  'automation-accounts': 'Accounts', 'automation-replies': 'Replies',
  automation: 'Automation',
  ukony: 'Actions', provoz: 'Operations', board: 'Board', report: 'Report', github: 'GitHub',
  nastaveni: 'Settings', data: 'Data and backup', pripojeni: 'Connection',
  soukromi: 'Privacy policy', prihlaseni: 'Sign in', uvod: 'First run'
};

/* Druhy součástek. Pořadí je pořadí přednosti: prvek patří do prvního
   druhu, na který sedne, a víckrát se nepočítá. Proto stojí sloupec
   grafu nahoře (je to nejužší tvrzení) a řádek seznamu dole (nejširší).

   Selektory nesou tři sady, ne jednu. Dnešní je skeuomorfní slovník
   appky (.pill, .obj, .instrument, .lbl), příští je knihovna součástek
   preview/knihovna.css s předponou q- (.q-btn, .q-chip, .q-karta,
   .q-pole-vstup), a přes obojí leží obecné značky a role, na kterých
   stojí MUI i HeroUI (button, input, li, tr, [role=button],
   [role=listitem]). Kdyby seznam stál jen na dnešních třídách, brána
   by přestala měřit přesně ve chvíli, kdy je přestavba hotová, tedy
   kdy je jí nejvíc potřeba. Až skeuomorfní třídy z obrazovek zmizí,
   seznam se jenom zkrátí.

   Co v seznamu NENÍ a proč: rytá čára .rule, mezera .mtN, obal .hstack
   a další prvky rozvržení včetně průhledného .deska-bok. Nejsou to
   součástky, jsou to vzduch a dráhy,
   a jejich počet se s šířkou měnit smí. */
/* D73: ke každému druhu přibyly hooky, které React skutečně vypisuje.
   Původní skeuomorfní třídy zůstávají, aby brána uměla změřit i staré
   kresby, ale na Reactu se jich už nikde nenasazuje. Nativní značky
   (button, li, tr, input, role) MUI zachovává, takže zůstávají také.
   .MuiChip-root se tu neobjevuje záměrně: v sestaveném React artefaktu
   se žádný <Chip> nevyskytuje, takže by to byl mrtvý selektor. */
const DRUHY = [
  ['sloupce grafu', '.bars > .bar, .spark > i, .graf .bar, '
    + 'svg.kresba.histogram .sloupec, [data-chart-bar]'],
  ['pole', 'input, textarea, select, [contenteditable="true"], .psaci, .field, '
    + '.pole, .q-pole-vstup, .q-vyber-vstup, .q-naseptavac, .q-zatrzitko, '
    + '.q-radio, .q-vypinac, .q-jezdec'],
  /* DRUHÝ A OSMÝ DRUH, 4. ŘÍJNA 2026. Apple plán
     (docs/apple-plans/06-components.md, řádek brány `shoda` v oddílu 4)
     jmenuje dva kusy, které appka kreslí a které tu dosud neměřily
     samostatně: řádek tabulky a položku záložky. Oba se dnes počítají
     do širšího druhu, a to je vada měření, ne úspornost: `tr` sedí v
     řádku seznamu mezi `li` a `.q-polozka` a `.q-tab` mezi tlačítky, takže
     je brála, ale neřekla, jak vysoké jsou, a jejich změnu by schovala
     pod cizí prvek. Nový druh proto musí přijít PŘED širším, jinak by byl
     mrtvý selektor, tedy přesně ta tichá propustka, pro kterou tenhle
     seznam existuje.

     Řádek záložky jde před tlačítko, protože záložka je užší druh
     tlačítka. Řádek tabulky jde před řádek seznamu, protože tabulka je
     užší. Počet se v obou případech hlásí dál (měření 1) a výška,
     rádius i barva se porovnávají stejně (měření 2); jen se teď počítají
     pod vlastním jménem, a to je věc, kterou se v protokolu dá hledat. */
  ['položka záložky', '.q-tabs .q-tab, [data-ui="app-tab"]'],
  ['tlačítka', 'button, [role="button"], '
    + '[data-ui="app-nav-link"], [data-ui="app-tab"], [data-ui="app-search"], '
    + '[data-ui="app-actions"], [data-ui="app-capture"], '
    + '.pill, .btn, .lever, .packa, .seg, '
    + '.q-btn, .q-fab, .q-tab, .q-segment, .q-odkaz, .q-klavesa'],
  ['štítky', '[data-ui="metric-card-label"], [data-ui="chart-frame-series"], '
    + '[data-ui="data-table-head-cell"], '
    + '.lbl, .tab, .chip, .stitek, .badge, .sig, .lamp, .q-chip, .q-odznak'],
  ['karty', '[data-ui="metric-card"], .card, .obj, .instrument, .panel, .hero, '
    + '.well, .jar, .flap, .q-karta, .q-papir, .q-alert, .q-utrzek'],
  ['řádek tabulky', '[data-ui="data-table-row"], .q-tabulka tr'],
  ['řádky seznamu', '[data-ui="data-list-item"], [data-people-client-id], '
    + '.list > *, .row, .item, li, tr, [role="listitem"], '
    + '[role="row"], .q-seznam > *, .q-polozka, .q-nabidka-polozka']
];
// Datova mrizka ma vlastni semantiku. CSS grid sam urcuje jen rozvrzeni.
const DATOVE_MRIZKY = 'svg.mrizka, svg.kresba.hustota, [role="grid"], '
  + '[data-grid="data"], .q-kalendar-mrizka, .q-kalendar-tyden, .kal-dny';
// Sedmý druh zachycuje buňky kalendáře, datové tabulky a mapy hustoty.
const MRIZKA = 'buňky mřížky';
// Druhy, u kterých se navíc porovnává velikost na bod. Viz oddíl 3.
const NA_BOD = [MRIZKA, 'sloupce grafu'];

const TOL_VYSKA = 1;
const TOL_RADIUS = 0.5;
// Kolik prvků na jeden podpis se změří do vzorku tvaru. Viz oddíl 2.
const VZOREK = 8;

/* Zkušební data. Vyrábějí se ve stránce a v repozitáři z nich neleží
   ani řádek. Funkce vyrobData() se vyřízne ze zdroje preview/projdi.js,
   přesně jako to dělá preview/stul.js: dvě kopie zkušební databáze by
   se rozešly hned, jak by se změnil tvar osiva.

   Bez dat by měření nemělo smysl. Prázdná appka má prázdné seznamy,
   takže by se neporovnávaly řádky, sloupce grafu ani buňky mřížky, ale
   pětadvacetkrát hláška o tom, že tu nic není. */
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
   Měřit dřív znamená měřit rozjetou animaci, a ta vrací jiné obdélníky
   a jiné barvy (příchod jede i přes průhlednost). */
const ZDROJ_POHYBU = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((ZDROJ_POHYBU.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;

/** Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
    na nic z Node a všechno si nese ve vstupu. */
// Compare the same job population on both devices. Default Board still has
// mandatory coverage in pipeline-design-test.cjs --navigation (all stage union,
// identities and scoped money). No selector exclusions or tolerance changes.
const NASTAV_STAV = (view) => {
  if (view !== 'pipeline') return { view, layout: 'default' };
  /* D73: pipeline se v Reactu kreslí uvnitř app-content, ne v legacy
     .view.on. Přepínače All a List nesou stejné data-crm-* atributy
     v workspaces/Pipeline.jsx:117 a :122, jen místo q-btn použijí MUI
     Button. Stav se proto nastavuje přes tentýž kontrakt, ne přes
     nový selektor. */
  const active = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"]');
  for (const selector of ['[data-crm-scope="all"]', '[data-crm-layout="list"]']) {
    const button = active && active.querySelector(selector);
    if (!button) throw new Error('Pipeline comparison state missing: ' + selector);
    button.click();
    if (button.getAttribute('aria-pressed') !== 'true') throw new Error('Pipeline comparison state not applied: ' + selector);
  }
  return { view, scope: 'all', layout: 'list' };
};

const ZMER = (vstup) => {
  /* D73: rámem je React shell, měřený obsah je jeho <main>. Ochrana
     přes data-route brání tomu, aby se změřila stará kresba, která
     v sestaveném souboru stále leží v DOM skrytá pod třídou
     papayai-vision-active (AppShell.jsx:98-109). */
  const shell = document.querySelector('[data-ui="vision-app-shell"][data-route]');
  if (!shell) return null;
  const stage = shell.querySelector('[data-ui="app-content"]');
  if (!stage) return null;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  /* Vidět znamená vykreslené. Ořezání proti rolovacímu předkovi se
     ZÁMĚRNĚ nepočítá: obsah pod ohybem plochy nebo uvnitř vodorovného
     scrolleru je na telefonu delší než na stole, ale součástky jsou tytéž.
     Ořezává se jen proti předkovi s overflow hidden nebo clip. Jakmile
     obsah vlastní vodorovný scroller, vnější layoutový ořez už jeho
     inventář nesmí zkrátit; svislý ořez zavřené zásuvky platí dál. */
  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' ||
          parseFloat(s.opacity) === 0) return false;
      n = n.parentElement;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    let m = el.parentElement;
    let veVodorovnemScrolleru = false;
    // Ramec okna ani stage se nesmi vydavat za zavreny drawer.
    // Uvnitr stage zustava skutecne orezani obsahu nadale zavazne.
    while (m && m !== stage && m.nodeType === 1) {
      const s = getComputedStyle(m);
      const skryty = x => x === 'hidden' || x === 'clip';
      const rolovaciX = x => x === 'auto' || x === 'scroll';
      if (rolovaciX(s.overflowX)) veVodorovnemScrolleru = true;
      const orezejX = skryty(s.overflowX) && !veVodorovnemScrolleru;
      const orezejY = skryty(s.overflowY);
      if (orezejX || orezejY) {
        const q = m.getBoundingClientRect();
        const w = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if ((orezejX && w <= 0.5) || (orezejY && h <= 0.5)) return false;
      }
      m = m.parentElement;
    }
    return true;
  };

  // Obsahová šířka prvku, tedy kam smí jeho děti.
  const obsahovaSirka = el => {
    const s = getComputedStyle(el);
    return el.getBoundingClientRect().width -
      (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0) -
      (parseFloat(s.borderLeftWidth) || 0) - (parseFloat(s.borderRightWidth) || 0);
  };

  /* Kolik řádkových boxů prvek zabírá. Slouží jedině k tomu, aby se
     jiné zalomení nehlásilo jako jiná výška. Viz hlavička. */
  const radku = el => {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const tops = new Set();
    const r = rg.getClientRects();
    for (let i = 0; i < r.length; i++) {
      if (r[i].width > 0 && r[i].height > 0) tops.add(Math.round(r[i].top));
    }
    return tops.size;
  };

  const tvar = el => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // Vyplňuje prvek obsahovou šířku svého rodiče? Bez téhle otázky by
    // se šířka buňky přes celou desku hlásila jako rozdíl pokaždé, a to
    // je jenom šířka plochy, tedy dovolený rozdíl. Viz hlavička.
    const rod = el.parentElement;
    const plna = !!rod && Math.abs(r.width - obsahovaSirka(rod)) <= 1;
    return {
      vys: Math.round(r.height * 10) / 10,
      sir: Math.round(r.width * 10) / 10,
      rad: [s.borderTopLeftRadius, s.borderTopRightRadius,
        s.borderBottomRightRadius, s.borderBottomLeftRadius].join('/'),
      /* Gradients are the visible Surface face. backgroundColor is only the
         fallback beneath it and can still be transitioning after a skin flip,
         so comparing that hidden layer reports a false device mismatch. */
      poz: s.backgroundImage !== 'none' ? s.backgroundImage : s.backgroundColor,
      pop: s.color,
      radku: radku(el),
      plna
    };
  };

  const vsechny = [...stage.querySelectorAll('*')].filter(videt);

  // Zařazení do druhů podle přednosti. Prvek padne do prvního druhu,
  // na který sedne, takže se v součtech neobjeví dvakrát.
  const druhy = {};
  vstup.druhy.forEach(([jmeno]) => { druhy[jmeno] = { pocet: 0, vzorky: {} }; });
  /* Vzorek se drží po PODPISECH, tedy po značce a první třídě, a u
     každého podpisu se pamatuje i skutečný počet prvků, ne jen těch
     osm změřených. Počet je potřeba k párování: prvky se mezi zařízeními
     páruje pořadí, a pořadí je spolehlivé jedině tehdy, když je prvků
     na obou stranách stejně. Když stejně nejsou, srovnával by se třetí
     řádek matice s třetí buňkou jiného sloupce a hlásily by se rozdíly,
     které jsou jenom posunutým pořadím. */
  const pridej = (jmeno, el) => {
    const d = druhy[jmeno];
    d.pocet++;
    const p = znacka(el);
    if (!d.vzorky[p]) d.vzorky[p] = { pocet: 0, prvky: [] };
    d.vzorky[p].pocet++;
    if (d.vzorky[p].prvky.length < vstup.vzorek) d.vzorky[p].prvky.push(tvar(el));
  };
  vsechny.forEach(el => {
    for (const [jmeno, sel] of vstup.druhy) {
      if (el.matches(sel)) { pridej(jmeno, el); return; }
    }
  });

  /* Rozvrzeni KPI nebo navigace neni datova mrizka. Kalendar, mapa
     hustoty a explicitni role grid se meri nezavisle na CSS display,
     takze zmena grid na block nevymaze mereni skutecnych bunek. */
  const mrizky = {};
  const poradi = {};
  stage.querySelectorAll(vstup.datoveMrizky).forEach(el => {
    const p = znacka(el);
    poradi[p] = (poradi[p] || 0) + 1;
    const kl = p + '#' + poradi[p];
    // Poradi zustava stabilni i kdyz predchozi mrizka na jedne sirce zmizi.
    if (!videt(el)) return;
    let deti;
    if (el.matches('svg')) deti = [...el.querySelectorAll('rect')];
    else if (el.querySelector('[role="gridcell"]')) deti = [...el.querySelectorAll('[role="gridcell"]')];
    else deti = [...el.children];
    deti = deti.filter(videt);
    mrizky[kl] = {
      pocet: deti.length,
      prvky: deti.slice(0, vstup.vzorek).map(tvar)
    };
  });

  const sr = stage.getBoundingClientRect();
  return {
    stage: Math.round(sr.width),
    druhy,
    mrizky,
    prazdne: stage.innerText.trim().length < 12
  };
};

/** Rám appky, tedy všechno v obrazovce mimo plochu .stage. Rozdíl v něm
    je dovolený a do součtu nejde, ale mlčet o něm by bylo zamlčení: je
    to největší rozdíl mezi telefonem a stolem, jaký v appce je. */
const ZMER_RAM = () => {
  /* D73: rám je celý shell, ne legacy .screen. Měřená plocha je <main>,
     takže se z počtu tlačítek navigace vyloučí všechno uvnitř něho.
     Dock se na telefonu jmenuje app-tabbar, boční panel na stole
     app-sidebar (AppShell.jsx:160-206 a :281-298). */
  const shell = document.querySelector('[data-ui="vision-app-shell"][data-route]');
  if (!shell) return null;
  const stage = shell.querySelector('[data-ui="app-content"]');
  const videt = el => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const je = sel => {
    const n = shell.querySelector(sel);
    return !!(n && videt(n));
  };
  // Tlačítka rámu, tedy navigace appky. Počítají se jednou, ať leží
  // v liště dole nebo v seznamu modulů vlevo: na stole je jedno
  // zanořené ve druhém a dvojí počet by lhal o dvou navigacích.
  const mimo = [...shell.querySelectorAll('button, [role="button"], a')]
    .filter(n => videt(n) && !(stage && stage.contains(n))).length;
  return { mimo, dock: je('[data-ui="app-tabbar"]'), bok: je('[data-ui="app-sidebar"]'), statusbar: je('[data-ui="app-statusbar"]') };
};

/** Sedí rádius? Čísla téže jednotky na půl bodu, jinak doslova. Viz
    hlavička, oddíl o toleranci. */
function stejnyRadius(a, b) {
  if (a === b) return true;
  const ca = a.split('/'), cb = b.split('/');
  if (ca.length !== cb.length) return false;
  return ca.every((x, i) => {
    const y = cb[i];
    if (x === y) return true;
    const nx = parseFloat(x), ny = parseFloat(y);
    if (!isFinite(nx) || !isFinite(ny)) return false;
    const jx = String(x).replace(/[-\d.\s]/g, ''), jy = String(y).replace(/[-\d.\s]/g, '');
    return jx === jy && Math.abs(nx - ny) <= TOL_RADIUS;
  });
}

const cislo = x => (Math.round(x * 10) / 10).toString();

if (require.main === module) (async () => {
  const zacatek = Date.now();
  const chyby = [];
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: ZARIZENI[0].sirka, height: ZARIZENI[0].vyska },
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
      + 'a porovnávaly by se prázdné stavy');
  }

  // Úvod a zámek stojí přes celou obrazovku a v cestě všemu ostatnímu.
  await p.evaluate(() => {
    window.Etalon.data.nastav('uvidel', true);
    window.Etalon.ucet.mam = () => true;
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
  });

  /* Seznam obrazovek se čte z DOM, ne z ručního seznamu, přesně jako
     ve stul.js. Sloučení obrazovek běží a opsaný seznam by po něm tiše
     měřil něco jiného, než co v appce je. Rejstřík se vynechává, sám
     o sobě říká, že je rozcestník náhledu a ne obrazovka appky.

     D73: React vykreslí vždy jen jednu obrazovku, takže se z kořene
     [data-ui="app-content"] [data-view] dá v jednu chvíli přečíst
     jediná trasa. Identifikátory 41 tras se proto čtou z legacy
     .view[data-view] uzlů, které v sestaveném souboru zůstávají jako
     skrytý rám, a měří se až po jdi() přes React selektor výše. Jméno
     už nepochází z data-nazev, ale z TITLES: na React kresbě tenhle
     atribut neexistuje a D69 podpis by se jinak tiše změnil. */
  const pohledyId = await p.evaluate(() =>
    [...document.querySelectorAll('.view[data-view]')]
      .filter(v => v.dataset.view !== 'rejstrik')
      .map(v => v.dataset.view));
  const pohledy = pohledyId.map(v => ({ v, nazev: TITLES[v] || v }));

  /* Detail zakázky a detail klienta se bez id kreslí jako prázdno.
     KLIENT-PLUS TADY BYL DO 27. ZÁŘÍ VYPUŠTĚNÝ A BRÁNA HO MIMOCHODILA.
     Seznam obrazovek se čte z DOM (výše), takže klient-plus v něm byl a
     šel do porovnání, jen ARG pro něj bylo null: jdi('klient-plus')
     vykreslil prázdno a prázdno na 402 sedí na prázdnu na 1440, takže
     brána hlásila 0 rozdílů ze 41 obrazovek a nula byla klamná.
     NAMĚŘENO 27. ZÁŘÍ: před 3136 porovnaných vzorků, po 3138, z toho
     na Client plus 45 v Den a 45 v Noc (před tím 0), a rozdílů pořád 0,
     brána tedy zelená exit 0. O samotné klient-plus izolovaně (jen
     klient-plus) brána hlásila 6 tvarových rozdílů, všech na barvě
     popředí tlačítek kontaktu; po 4 s v klidu zmizely všechny, tedy
     šlo o barvu uprostřed přechodu a ne o rozdíl mezi telefonem a
     stolem. Důvod id je stejný jako u zakazky a klienta a totéž mají
     kompozice.js:1566, mezery.js:902 a stul.js:753, tedy čtyři brány
     sdílejí jedno a stejné pravidlo. */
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
    console.log('obrazovka ' + jenPohled + ' v appce není. Je jich '
      + pohledy.length + ': ' + pohledy.map(x => x.v).join(', '));
    await b.close();
    process.exit(1);
  }

  // Sběr. Klíč je skin, obrazovka a zařízení.
  const mereni = {};
  const ramy = {};
  for (const zar of ZARIZENI) {
    await p.setViewportSize({ width: zar.sirka, height: zar.vyska });
    await p.waitForTimeout(350);
    for (const [trida, jmenoSkinu] of SKINY) {
      await p.evaluate(s => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add('app', 'liquid', s);
      }, trida.split(' ')[0]);
      await p.waitForTimeout(250);
      for (const { v } of cile) {
        await p.evaluate(([x, id]) => window.Etalon.app.jdi(x, id), [v, ARG[v] || null]);
        /* D73: React přepisuje shell až po hashchange, který jdi() vyvolá.
           Čekání na data-route je jediná spolehlivá známka, že nová
           obrazovka je v DOM; na legacy .view.on se čekat nedá. Když
           trasa nenastane, ohlásí to až měření níž, ne tohle čekání. */
        await p.waitForFunction(x => {
          const s = document.querySelector('[data-ui="vision-app-shell"][data-route]');
          return !!s && s.getAttribute('data-route') === x;
        }, v, { timeout: 2000 }).catch(() => {});
        /* Když React spadne, může chybět i obsah, ze kterého NASTAV_STAV
           čte přepínače pipeline. Místo neošetřeného odmítnutí, které by
           ukončilo běh před protokolem, se to ohlásí jako chyba a brána
           doběhne. Nález se nezamlčí, jen se o něm píše na konci. */
        let state;
        try {
          state = await p.evaluate(NASTAV_STAV, v);
        } catch (e) {
          chyby.push('CHYBA: stav obrazovky ' + v + ' na ' + zar.sirka + ': ' + e.message);
          continue;
        }
        if (v === 'pipeline') console.log('UI state ' + zar.sirka + '/' + jmenoSkinu + ': ' + JSON.stringify(state));
        // Příchod obrazovky je animace a obdélníky i barvy během ní lžou.
        await p.waitForTimeout(USAZENI);
        /* DOJEZD PŘÍCHODU, ABY SE MĚŘIL KLID, NE PŘÍJEZD. P.najezd
           (pohyb.js) nasazuje dětem pod ohybem plochy třídu .ceka
           a drží je o 9 bodů níž, dokud je IntersectionObserver
           nepustí; co je pod ohybem, se nepustí nikdy, protože brána
           neroluje. Naměřeno na sestavené appce, 402 na 874, po
           USAZENI (580 ms): Home 8 čekajících bloků, Zakázky 3,
           Sliby 5, Report 1, Zápis 1, po dojedVse() nula na všech.
           Výšky a rádiusy se tím nemění, ale svislé polohy ano, takže
           se dosud porovnávaly obdélníky posunuté o 9 bodů.
           (Nález stavitele pohybu, druhá vlna, kolo 1.) */
        await p.evaluate(() => window.Etalon.app.dojedVse());
        await p.waitForTimeout(60);
        const m = await p.evaluate(ZMER, { druhy: DRUHY, vzorek: VZOREK, datoveMrizky: DATOVE_MRIZKY });
        if (!m) {
          chyby.push('CHYBA: obrazovka ' + v + ' se na ' + zar.sirka + ' nevykreslila');
          continue;
        }
        mereni[jmenoSkinu + '|' + v + '|' + zar.sirka] = m;
        /* Rám se čte na každé obrazovce a drží se ten nejbohatší.
           Celoobrazovkové okamžiky (První spuštění, Capture, Přihlášení)
           lištu ani seznam modulů nemají, takže rám změřený na první
           obrazovce v pořadí by hlásil prázdno na obou zařízeních. */
        const ram = await p.evaluate(ZMER_RAM);
        const vaha = x => x ? x.mimo : -1;
        if (ram && vaha(ram) > vaha(ramy[zar.sirka])) ramy[zar.sirka] = ram;
      }
    }
  }

  await b.close();

  const A = ZARIZENI[0], B = ZARIZENI[1];
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 18);
  const jmenaDruhu = DRUHY.map(d => d[0]).concat([MRIZKA]);

  // Nálezy. Každý nese skin, obrazovku, druh a obě čísla.
  const poctyR = [];   // rozdíly v počtu součástek
  const tvaryR = [];   // rozdíly v tvaru
  const bodR = [];     // rozdíly ve velikosti buňky a sloupce
  let zalomeni = 0;    // výšek nehlášeno kvůli jinému zalomení
  let mrizekJinde = 0; // mřížka jen na jedné šířce, tedy jiné dráhy
  let paruJinak = 0;   // podpisů neposuzováno, protože prvků je jinak
  let porovnano = 0;   // kolik vzorků se doopravdy porovnalo

  for (const [, jmenoSkinu] of SKINY) {
    for (const { v, nazev } of cile) {
      const a = mereni[jmenoSkinu + '|' + v + '|' + A.sirka];
      const c = mereni[jmenoSkinu + '|' + v + '|' + B.sirka];
      if (!a || !c) continue;

      // 1. POČET SOUČÁSTEK
      DRUHY.forEach(([druh]) => {
        const x = a.druhy[druh].pocet, y = c.druhy[druh].pocet;
        if (x !== y) poctyR.push({ skin: jmenoSkinu, nazev, druh, x, y });
      });
      const klice = [...new Set([...Object.keys(a.mrizky), ...Object.keys(c.mrizky)])];
      let bunekA = 0, bunekC = 0;
      klice.forEach(kl => {
        if (!a.mrizky[kl] || !c.mrizky[kl]) mrizekJinde++;
        bunekA += a.mrizky[kl] ? a.mrizky[kl].pocet : 0;
        bunekC += c.mrizky[kl] ? c.mrizky[kl].pocet : 0;
      });
      if (bunekA !== bunekC) {
        poctyR.push({ skin: jmenoSkinu, nazev, druh: MRIZKA, x: bunekA, y: bunekC });
      }

      // 2. TVAR SOUČÁSTKY, na vzorku
      const porovnejVzorek = (druh, kl, va, vc) => {
        const n = Math.min(va.length, vc.length);
        for (let i = 0; i < n; i++) {
          const x = va[i], y = vc[i];
          porovnano++;
          const kdo = kl + (druh === MRIZKA ? ' buňka ' : '#') + (i + 1);
          if (x.radku !== y.radku) zalomeni++;
          else if (Math.abs(x.vys - y.vys) > TOL_VYSKA) {
            tvaryR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'výška',
              x: cislo(x.vys), y: cislo(y.vys) });
          }
          if (!stejnyRadius(x.rad, y.rad)) {
            tvaryR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'rádius',
              x: x.rad, y: y.rad });
          }
          if (x.poz !== y.poz) {
            tvaryR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'pozadí',
              x: x.poz, y: y.poz });
          }
          if (x.pop !== y.pop) {
            tvaryR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'popředí',
              x: x.pop, y: y.pop });
          }
          // 3. VELIKOST NA BOD, jen u buněk mřížky a sloupců grafu
          if (NA_BOD.indexOf(druh) >= 0) {
            if (Math.round(x.vys) !== Math.round(y.vys)) {
              bodR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'výška',
                x: cislo(x.vys), y: cislo(y.vys) });
            }
            // Šířka jen u toho, co nevyplňuje rodiče. Viz hlavička.
            if (!(x.plna && y.plna) && Math.round(x.sir) !== Math.round(y.sir)) {
              bodR.push({ skin: jmenoSkinu, nazev, druh, kdo, co: 'šířka',
                x: cislo(x.sir), y: cislo(y.sir) });
            }
          }
        }
      };
      /* Tvar se posuzuje jedině tam, kde je prvků téhož podpisu na obou
         zařízeních stejně. Když stejně nejsou, párování podle pořadí
         srovnává jiné prvky a jeho nálezy nic neznamenají; rozdíl počtu
         se přitom už ohlásil v prvním měření, takže se o něm nemlčí. */
      DRUHY.forEach(([druh]) => {
        const podpisy = [...new Set([
          ...Object.keys(a.druhy[druh].vzorky), ...Object.keys(c.druhy[druh].vzorky)])];
        podpisy.forEach(pd => {
          const va = a.druhy[druh].vzorky[pd], vc = c.druhy[druh].vzorky[pd];
          if (!va || !vc) return;
          if (va.pocet !== vc.pocet) { paruJinak++; return; }
          porovnejVzorek(druh, pd, va.prvky, vc.prvky);
        });
      });
      klice.forEach(kl => {
        if (!a.mrizky[kl] || !c.mrizky[kl]) return;
        if (a.mrizky[kl].pocet !== c.mrizky[kl].pocet) { paruJinak++; return; }
        porovnejVzorek(MRIZKA, kl, a.mrizky[kl].prvky, c.mrizky[kl].prvky);
      });
    }
  }

  /* Protokol. Nejdřív tabulka po obrazovkách, pak tři oddíly nálezů,
     pak součty. Detaily se ořezávají: sto stejných řádků o jedné vadě
     nikoho nepoučí a přehluší zbylé dva oddíly. */
  const VYPIS = 40;
  const orez = (pole, tisk) => {
    pole.slice(0, VYPIS).forEach(tisk);
    if (pole.length > VYPIS) console.log('  a dalších ' + (pole.length - VYPIS) + '.');
  };

  /* Skiny se sbalují. Den a Noc mění materiál, ne geometrii, takže
     nálezy v nich bývají tytéž prvky a tytéž vlastnosti, jen s jinými
     barvami. Vypsat je dvakrát znamená zdvojnásobit protokol a nic
     nepřidat. Porovnává se podpis nálezu, tedy obrazovka, druh, prvek
     a vlastnost, ne naměřená hodnota: hodnota se ve dvou skinech lišit
     MÁ. Když se skiny rozejdou, sbalení se neprovede a vypíšou se oba,
     protože to je samo o sobě nález. */
  const vsechnyN = [poctyR, tvaryR, bodR];
  const podpis = r => r.nazev + '|' + r.druh + '|' + (r.kdo || '') + '|' + (r.co || '');

  /* D69: výjimky z rozdílu POČTŮ součástek, schválené vlastníkem
     17. listopadu 2026. Tehdy jich bylo šest (Main menu a Search, třikrát
     tlačítka, štítky a řádky seznamu) s odůvodněním z Apple HIG Layout
     (raw/hig-layout-refetch.txt:48): "Keep functionality the same as size
     classes change ... you can change the amount of functionality that's
     visible onscreen as the amount of space changes." Telefon měl dock
     a komprimované ovládání, stůl sidebar a víc odhalených akcí.

     D73 PŘEMĚŘENÍ 17. 11. 2026: na React kresbě se žádný z šesti klíčů
     netrefí, takže se nesmí přenést. "Main menu" nebyl nikdy trasa v
     D66_GROUPS (AppShell.jsx:26-35), legacy obrazovka nabidka se v shellu
     neopravuje, a když se jméno bere z TITLES, tento podpis neexistuje.
     "Search" je trasa hledani (AppShell.jsx:50), ale sonda nad sestaveným
     artefaktem na 402 i 1440 v obou skinech ukázala nulový rozdíl počtu
     ve všech osmi druzích, takže ani tři Search klíče nemají nález.

     Místo nich brána teď vykazuje 13 skutečných podpisů rozdílu počtu
     (26 nálezů po obou skinech): vyhled, kasa, report a cashflow. Jsou
     to reálné rozdíly tvaru kresby, ne adaptivní výměna ovládání, takže
     je žádná výjimka nepokrývá a do výčtu se nepřidávají. Kázeň mrtvých
     klíčů zůstává beze změny níže: kdyby se sem někdo pokusil mrtvý klíč
     vrátit, brána ho odhalí a selže. Prahy TOL_VYSKA a TOL_RADIUS ani
     přísné pravidlo se nemění. */
  const VYJIMKY_POCET = {};
  const pouziteVyjimky = new Set();
  for (let i = poctyR.length - 1; i >= 0; i--) {
    const k = podpis(poctyR[i]);
    if (Object.prototype.hasOwnProperty.call(VYJIMKY_POCET, k)) {
      pouziteVyjimky.add(k);
      poctyR.splice(i, 1);
    }
  }
  // Výjimka, která se netrefila, je k smazání, ne tichý rez. Stejná kázeň
  // jako u VYJIMKY_PLOCHA v projdi.js a VYJIMKY_KONTRAST v check.js.
  const mrtveVyjimky = Object.keys(VYJIMKY_POCET).filter(k => !pouziteVyjimky.has(k));
  if (mrtveVyjimky.length) {
    chyby.push('D69: výjimka počtu bez nálezu, tedy k smazání: ' + mrtveVyjimky.join(' / '));
  }
  // Aplikované výjimky se tisknou s důvodem: ticho by znamenalo ztrátu nálezu.
  if (pouziteVyjimky.size) {
    console.log('přiznané výjimky D69 (' + pouziteVyjimky.size + '), viz VYJIMKY_POCET:');
    pouziteVyjimky.forEach(k => console.log('  ' + k + '  ' + VYJIMKY_POCET[k]));
  }

  const proSkin = s2 => vsechnyN.map(pole =>
    pole.filter(r => r.skin === s2).map(podpis).join(';')).join('#');
  const skinyStejne = SKINY.length > 1 &&
    SKINY.every(([, jm]) => proSkin(jm) === proSkin(SKINY[0][1]));
  const vidi = pole => skinyStejne ? pole.filter(r => r.skin === SKINY[0][1]) : pole;


  console.log('BRÁNA SHODY ZAŘÍZENÍ: ' + A.sirka + ' na ' + A.vyska + ' (' + A.jmeno +
    ') proti ' + B.sirka + ' na ' + B.vyska + ' (' + B.jmeno + ')');
  console.log('obrazovek: ' + cile.length + ', skiny: ' + SKINY.map(s => s[1]).join(' a ') +
    ', režim: ' + (PRISNE ? 'přísný' : 'smířlivý') +
    ', materiál: sklo');

  console.log('\n===== 1. POČET SOUČÁSTEK =====');
  console.log('Kolik prvků každého druhu je vidět v ploše. Musí to být totéž číslo.');
  if (!poctyR.length) {
    console.log('Žádný rozdíl. Součástek je na obou zařízeních stejně na všech obrazovkách.');
  } else {
    console.log('skin  obrazovka'.padEnd(sloupec + 6) + 'druh'.padEnd(16) +
      String(A.sirka).padStart(8) + String(B.sirka).padStart(8));
    orez(vidi(poctyR), r => console.log(
      r.skin.padEnd(6) + r.nazev.padEnd(sloupec) + r.druh.padEnd(16) +
      String(r.x).padStart(8) + String(r.y).padStart(8)));
  }

  console.log('\n===== 2. TVAR SOUČÁSTKY =====');
  console.log('Výška (tolerance ' + TOL_VYSKA + ' bod), rádius (' + TOL_RADIUS +
    ' bodu) a barvy (bez tolerance) na vzorku.');
  if (!tvaryR.length) {
    console.log('Žádný rozdíl. Porovnaných vzorků: ' + porovnano + '.');
  } else {
    orez(vidi(tvaryR), r => console.log(
      '  ' + r.skin.padEnd(5) + r.nazev.padEnd(sloupec) + r.druh.padEnd(15) +
      r.kdo.padEnd(24) + r.co.padEnd(9) + r.x + '  proti  ' + r.y));
  }

  console.log('\n===== 3. VELIKOST BUŇKY MŘÍŽKY A SLOUPCE GRAFU =====');
  console.log('Musí sedět na bod. Šířka se neposuzuje tam, kde buňka vyplňuje rodiče.');
  if (!bodR.length) {
    console.log('Žádný rozdíl.');
  } else {
    orez(vidi(bodR), r => console.log(
      '  ' + r.skin.padEnd(5) + r.nazev.padEnd(sloupec) + r.druh.padEnd(15) +
      r.kdo.padEnd(24) + r.co.padEnd(7) + r.x + '  proti  ' + r.y));
  }

  // Součty po druzích. Tohle je to, co se porovnává mezi kroky.
  console.log('\n===== SOUČET PO DRUZÍCH =====');
  console.log('druh'.padEnd(16) + 'počet'.padStart(8) + 'tvar'.padStart(8) +
    'na bod'.padStart(8) + '   obrazovky');
  jmenaDruhu.forEach(druh => {
    const q = pole => pole.filter(r => r.druh === druh);
    const kde = [...new Set([...q(poctyR), ...q(tvaryR), ...q(bodR)].map(r => r.nazev))];
    if (!kde.length) {
      console.log(druh.padEnd(16) + '0'.padStart(8) + '0'.padStart(8) + '0'.padStart(8));
      return;
    }
    console.log(druh.padEnd(16) + String(q(poctyR).length).padStart(8) +
      String(q(tvaryR).length).padStart(8) + String(q(bodR).length).padStart(8) +
      '   ' + kde.slice(0, 4).join(', ') + (kde.length > 4 ? ' a ' + (kde.length - 4) + ' další' : ''));
  });

  // Které obrazovky jsou čisté. Je to první číslo, na které se každý
  // ptá, a z tabulek výš se dá vyčíst jen počítáním.
  const spinave = [...new Set([...poctyR, ...tvaryR, ...bodR].map(r => r.nazev))];
  console.log('\nobrazovek bez jediného rozdílu: ' + (cile.length - spinave.length) +
    ' z ' + cile.length + (spinave.length ? ', rozdíl má: ' + spinave.join(', ') : ''));

  // Rám appky. Dovolený rozdíl, hlásí se jednou a do součtu nejde.
  const ano = x => x ? 'ano' : 'ne';
  const popisRamu = r => !r ? 'nezměřen'
    : 'tlačítek navigace ' + String(r.mimo).padEnd(3) +
      ' lišta dole ' + ano(r.dock) + ', seznam modulů ' + ano(r.bok) +
      ', stavový řádek ' + ano(r.statusbar);
  console.log('rám appky (mimo měření, viz hlavička):');
  console.log('  ' + String(A.sirka).padEnd(6) + popisRamu(ramy[A.sirka]));
  console.log('  ' + String(B.sirka).padEnd(6) + popisRamu(ramy[B.sirka]));

  const rozdilu = poctyR.length + tvaryR.length + bodR.length;
  console.log('\nporovnaných vzorků: ' + porovnano +
    ', výšek nehlášeno kvůli jinému zalomení: ' + zalomeni);
  console.log('neposuzováno, protože pořadí nemá s čím párovat: podpisů ' +
    's jiným počtem prvků ' + paruJinak + ', mřížek, které jsou mřížkou ' +
    'jen na jedné šířce ' + mrizekJinde);
  console.log('rozdílů celkem: ' + rozdilu + ' (počet ' + poctyR.length +
    ', tvar ' + tvaryR.length + ', na bod ' + bodR.length + '), z toho ' +
    SKINY.map(([, jm]) => jm + ' ' +
      [poctyR, tvaryR, bodR].reduce((a, x) => a + x.filter(r => r.skin === jm).length, 0))
      .join(' a '));
  if (skinyStejne) {
    console.log('Den a Noc mají tytéž nálezy na týchž prvcích, materiál mění barvu, ne');
    console.log('geometrii. Vypisuje se proto jen ' + SKINY[0][1] + '.');
  } else if (SKINY.length > 1) {
    console.log('POZOR: skiny se v nálezech rozešly. To je nález sám o sobě, proto se');
    console.log('vypisují oba.');
  }
  console.log('chyby v konzoli: ' + (chyby.length ? chyby.join(' | ') : 'žádné'));
  if (chyby.length) chyby.forEach(x => console.log('  ' + x));
  if (!PRISNE) {
    console.log('SMÍŘLIVÝ REŽIM: rozdíly výš jsou výchozí míra dnešního stavu, ne posudek.');
    console.log('Práh tenhle běh netvrdí a vrací nulu. Tvrdou bránu zapne --prisne, a ta se');
    console.log('má zapnout, až bude poslední obrazovka přepsaná na součástky MUI a HeroUI.');
  } else if (rozdilu) {
    console.log('PŘÍSNÝ REŽIM: každý rozdíl výš je vada. Appka nevypadá na telefonu a na');
    console.log('počítači stejně.');
  } else {
    console.log('PŘÍSNÝ REŽIM: nula rozdílů. Appka vypadá na telefonu a na počítači stejně.');
  }
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  process.exit(chyby.length || (PRISNE && rozdilu) ? 1 : 0);
})();

module.exports = { ZMER, DRUHY, VZOREK, DATOVE_MRIZKY, NASTAV_STAV };

/* NASTAV_SKEU tu kdys byla a uz neni. Kdyz se trida plochy presunula z
   tela na prepinac nastaveni.plochy, vypadla definice, ale zustala v
   tomto seznamu, takze kazdy require tohoto souboru padal na
   ReferenceError drive, nez vubec neco meril. To lezi na radeku nad
   radek 378, kde NASTAV_STAV opravdu je, a nesmime to byt smichane:
   tahle meri stav obrazovky, tamta prepina vzhled. */
