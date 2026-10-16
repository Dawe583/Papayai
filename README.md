# Papayai

Papayai je statická PWA. Provozní data má výhradně v Supabase a bez sítě
zůstává jen schránka aplikace. Přihlášení používá skutečný Supabase Auth;
žádná demo identita ani obcházení autentizace neexistuje.

Přepis do Vision UI podle rozhodnutí D65 a pracovních workflow D66 probíhá
po obrazovkách; šablona určuje součástky, ne obsah stránky
(`docs/rebuild/decisions.md:48-78`).
React nyní vlastní patnáct rout: Today, Weekly review, Jobs, Job detail,
New job, Actions, Documents, Cash, Runway, Cashflow, Clients, Capture, Inbox,
Search a Library. Ostatní obrazovky zůstávají ve starém rendereru, dokud
nedostanou vlastní workflow místo opakovaných souhrnných karet
(`preview/ui/VisionApp.jsx:63-98,506-583`).
Today skládá skutečné termíny, sliby, nezpracované záznamy, aktivní zakázky,
provozní upozornění a nálezy z kanonického modelu; rozbalený nález ukáže
rozpad výpočtu, zdroj a odložení (`preview/moduly/08-prehled.js:88-149`,
`preview/ui/TodayWorkspace.jsx:41-115`).
Money jsou tři rozdílné práce: Cash zapisuje skutečné faktury, platby a
náklady (`preview/ui/CashWorkspace.jsx:35-95`), Runway promítá příjem a
odtok na dvanáct měsíců a skrývá zůstatek bez zadané hotovosti
(`preview/ui/RunwayWorkspace.jsx:15-23,115-184`), Cashflow spravuje
opakované platby, péči, splatné upomínky a DPH
(`preview/ui/CashflowWorkspace.jsx:15-53,145-173`).

Clients je vlastní vztahový registr, ne kopie peněžního dashboardu: řadí
potřebné kroky, odděluje leady a klienty, propojuje aktivní zakázky, kontakty
a časovou osu a zapisuje aktivitu do kanonického modelu. Nová karta nejdřív
upozorní na duplicitu; dlouhý registr přidává 30 záznamů za dávku
(`preview/ui/PeopleWorkspace.jsx:38-92,142-393,391-570`).
Capture odděluje rychlý text nebo hlas od Inboxu, kde se přiřazení výslovně
potvrzuje a hromadně se zpracují jen vybrané záznamy. Search respektuje IME
a po Escape vrací fokus; Library drží zařazené poznámky u jejich zakázek
(`preview/ui/CaptureWorkspace.jsx:31-49,86-215,217-420,422-573`,
`preview/data.js:5852-5925`, `preview/screens/51-knihovna.html:1-17`).
Regresní scénáře ověřují Today, klientské zápisy, oddělená workflow Cash,
Runway a Cashflow i end-to-end Capture, Inbox, Search a Library
(`preview/vzhled-test.js:898-1076,1082-1150,1152-1335`,
`preview/projdi.js:657-720,1873-1893,2646-2684`).
Jobs zachovává stejné datové akce. Graf fází a Next up mají výšku podle
obsahu; seznam služeb je neroztahuje (`preview/ui/JobsWorkspace.jsx:427-449,486-526,636-646`,
`preview/vzhled-test.js:1188-1212`).
Pod 600 px se seznam Projects řadí před kontextové karty; od 600 px zůstává původní pořadí (`preview/ui/JobsWorkspace.jsx:632-663`, `preview/vzhled-test.js:1597-1659`).
Job detail skládá čtyři KPI do jednoho sloupce na 320 px, do dvou na
390, 768 a 1024 px a do čtyř na 1440 px (`preview/ui/JobDetailWorkspace.jsx:68-84`,
`preview/vzhled-test.js:1569-1583`). Zbytek kompozice Jobs a Job detail
zůstává předmětem auditu (`preview/ui/JobsWorkspace.jsx:63-668`,
`preview/ui/JobDetailWorkspace.jsx:155-603`).
Hlavní a finanční sloupec se od 1024 px zobrazují vedle sebe; při 768 px zůstávají pod sebou (`preview/ui/JobDetailWorkspace.jsx:290-377`, `preview/vzhled-test.js:1578-1613`).
New job zachovává práci s klientem, opakováním, typem, vlastníkem, číslováním
i výchozími hodnotami (`preview/ui/NewJobForm.jsx:29-324`,
`preview/ui/NewJobWorkspace.jsx:106-180`, `preview/moduly/10-cas.js:2038-2575`).
Indikátor kroků se pod 420 px skládá do tří sloupců s číslem nad popiskem; test hlídá celý řádek "Create" při 320 a 390 px (`preview/ui/NewJobWorkspace.jsx:43-101`, `preview/vzhled-test.js:1434-1447`).
Actions nyní používá kompozici stránky Tables: dvě hlavní karty s
připnutou komponentou Table. První spouští pět úkonů, druhá drží úkoly
a osm provozních přehledů. Filtry, návrat, oznámení i zápisy zůstávají
napojené na původní modul (`preview/ui/ActionsPrimary.jsx:34-98`,
`preview/ui/ActionsContexts.jsx:69-220`, `preview/ui/ActionsWorkspace.jsx:16-58`,
`preview/moduly/78-ukony.js:614-645,824-865`).
Documents používá kompozici Tables z připnuté šablony: dvě karty, každou s komponentou `Table`, pro archiv a objednávky. Vyhledávání, export JSON/CSV a checklisty zakázek zůstávají; založení objednávky používá sdílenou plachtu a původní zápisovou cestu (`preview/ui/DocumentsWorkspace.jsx:373-479`, `preview/moduly/99-provoz.js:229-245`).

Navigace je rozdělená podle práce na Today, Work, Money, People, Capture,
Growth, Operations a Settings (`preview/ui/VisionApp.jsx:62-77`). Registr
stále obsahuje 41 obrazovek a React jich zatím vlastní patnáct; migrace
zbytku, vysunutých ploch a galerie není hotová (`preview/build.py:144-231`,
`preview/ui/VisionApp.jsx:80-98`).

Osobní přístroj pro sólo práci. Jedno místo, kde jsou zakázky, výhled peněz,
klienti, poznámky, termíny a provoz věcí, které mám nasazené. Není to produkt
na prodej, není to tým, není to účetnictví. Je to panel, na který se podívám
a za tři vteřiny vím, jak na tom jsem.

## Stav repozitáře a provozu

**Hotové v repozitáři:** zdroje a sestavený výstup statické PWA, skutečné
přihlášení, kanonická datová vrstva Supabase, responzivní navigace a grafy,
přímá NVIDIA brána Hunteru, jeho publikace do `li_leads.data.hunter`,
systemd jednotky pro Raspberry Pi, bezpečný Synx importer a návrh migrace
`0022_hunter_outreach.sql`.

**Externí stav:** webová varianta vychází z main a její nasazení na Vercel
zůstává na Davidovi. Raspberry Pi je dostupné. Runtime a systemd jednotky
jsou aktualizované, ale služby jsou neaktivní a časovače vypnuté. Node 20
na Pi prošel suchými testy Hunteru, Outreach i nové modelové brány.
Migrace 0022 ani živé RPC nejsou potvrzené. Žádné skutečné Synx záznamy
nebyly čteny ani importovány a žádné outreach návrhy nebyly vygenerovány.

Hunter i Outreach volají primárně přímé NVIDIA API s výchozím modelem
`nvidia/nemotron-3.5-lightning-30b-a3b`. Model lze nastavit prostředím;
seznam náhradních poskytovatelů a modelů je ve výchozím stavu prázdný.
Jen výslovně nastavený kandidát s dostupným klíčem může odpovědět.
Prime Agent runtime není součástí cesty. NVIDIA model je v živém katalogu
a jeho endpoint [uvádí jako bezplatný](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b).
To není záruka neomezeného provozu. Dva autentizované dotazy z Pi
skončily timeoutem; úspěšná inference není potvrzená. Historický DeepSeek skončil HTTP 410,
není náhradním modelem.

Dne 28. září 2026 vrátily oba volné modely Token Harbor HTTP 429, proto
Token Harbor není nastavený jako náhrada (viz `hunter/README.md`).

Aktuální databázový klíč na Pi vrací HTTP 401 a chybí povinný `HLIDAC_TOKEN`.
Prázdný `SERPER_API_KEY` vypíná volitelný briefing. Autorizace runtime
zůstává 0. Provoz 24/7 proto zatím není aktivovaný. Podrobnosti drží
[hunter/README.md](hunter/README.md) a
[ověření této varianty](docs/rebuild/prime-design-review.md).

## Co je v repozitáři

| Adresa | Co to je |
| --- | --- |
| `/` | Papayai jako web appka. Živá: čte data ze sdílené databáze a počítá z nich. Na celý displej a dá se přidat na plochu telefonu. |
| `/nahled` | Galerie 41 obrazovek a 2 vysunutých ploch v rámečcích telefonu, s katalogem komponent (82 rodin). |

Lokálně stačí otevřít soubor, oba výstupy jsou samonosné:

```
open index.html
open nahled/index.html
```

## Integrace dosavadního UI, 6. září 2026

Hlavní dashboard má finanční čelo, kompaktní údaje o runway a práci,
souvislý seznam čekajících věcí a samostatný sloupec termínů.
Vzhled používá neutrální čtecí plochu, grafitovou navigaci na desktopu
a jemně vystouplé ovladače pro telefon i monitor. Sdílené grafy
mají čitelné osy, legendy a tooltipy ovladatelné také klávesnicí; chybějící
údaj zůstává chybějícím údajem. Kalendář drží pevné buňky 44 px.

Sales zahrnuje přesun karet mezi fázemi tažením i tlačítkem, objem a stáří
fází, aktivity klienta a editovatelné e-mailové šablony přes mailto. Radar
Web zobrazuje časové řady GSC, dotazy, historii pozic a stav auditu.
Import časové řady a import dotazů se navzájem nepřepisují.

Rozsah integrace drží [vlna 17](docs/40-vlna17.md), novou kompozici a aktuální
vizuální ověření [design ze 6. září](docs/41-design-quiet.md).

## Jak si ji dát na plochu

Zadarmo a bez Xcode, obojí do minuty.

**iPhone.** Otevřít v Safari, tlačítko sdílení, **Přidat na plochu**.
**MacBook.** Otevřít v Safari, nabídka **Soubor a Přidat do Docku**.

Obojí udělá skutečnou appku: vlastní ikonu, vlastní okno bez adresního
řádku. `sw.js` si uloží schránku aplikace při první návštěvě;
provozní data potřebují síť a přihlášení k Supabase. Kdo chce na Macu doopravdy balíček v Aplikacích, spustí
v Actions workflow **Obal**; postaví `.app` i nepodepsaný `.ipa` na
macOS běžci, který je na veřejném repozitáři zadarmo. Celé to i s tím,
co která cesta stojí a co nedá, drží `docs/31-bez-xcode.md`.

Cesta do App Store je jiná otázka a má vlastní plán, `docs/29-appstore.md`.

## Živá, ne proklikávací

`07-dodelani.md` říká, že v appce nebyl ani jeden skutečný údaj a že hotovo
je deset až patnáct procent cesty. Tohle je zbytek jádra:

- **Data** bydlí od vlny 13 jedině ve sdílené databázi Supabase a na disk
  přístroje nejdou vůbec. Přihlášený člen týmu vidí a mění všechno, protože
  RLS z `supabase/migrations/0001_zaklad.sql` nezná osobní vlastnictví řádku.
  Připravená migrace `20260926180000_vlastnictvi_dat.sql` (LI-22) vlastnictví
  podle přihlášeného člověka přidává, ale není aplikovaná, čeká na lidské
  rozhodnutí komu patří 462 klientů, 2 zakázky a 12 plateb.
  V `localStorage` zbyly čtyři klíče a ani jeden z nich není obsah: vzhled
  s příznakem úvodu, relace, token GitHubu a četnost povelů. Cena za to je
  napsaná v `docs/35-vlna13.md`: bez sítě appka nejede a rozepsaná změna se
  zavřením karty ztratí.

  Do vlny 12 to bylo obráceně, tedy data v telefonu v IndexedDB a nikam se
  neposílala. Kdo tu větu zná odjinud v repozitáři, čte historii.
- **GitHub** je jediná výjimka z předchozí věty a je vědomá. Kdo se na
  obrazovce Připojení přihlásí vlastním tokenem, tomu se appka z jeho
  prohlížeče ptá GitHub API a stáhne mřížku příspěvků za rok, repozitáře
  a jeho commity. Kdo se nepřipojí, tomu appka ven nepošle nic. Token leží
  ve vlastním klíči úložiště mimo data, takže **neodchází se zálohou**, do
  appky se nikdy nevypisuje zpátky a odhlášení ho doopravdy smaže. Proč to
  tak je, stojí v hlavičce `preview/gh.js`.
- **Runway**, česky výhled, je hlavní obrazovka o penězích dopředu: runway v týdnech
  a datum, dvanáct měsíců po sloupcích s linkou odtoku, první měsíc pod
  linkou a vážená pipeline. Runway se počítá simulací, ne hotovostí dělenou
  odtokem, protože příjem není nula. Bez vyplněného zůstatku číslo nevymýšlí.
- **Deadlines**, česky termíny, jsou termínovník povinností: AI Act, přístupnost, NIS2, účetní
  novela. U každé je datum, dozor a jedna věta, co se z toho dá prodat.
- **Hodiny se nezapisují ani neúčtují a v appce nejsou.** Evidence času
  odešla 19. srpna celá, i s dvěma obrazovkami. Fakturuje se ze sjednané
  ceny, jakmile je zakázka ve fázi předání. Co se tím ztratilo, tedy
  rozpracovanost a to, kolik zakázka doopravdy vydělá za hodinu, je
  vypsané v `docs/08-cim-nahradit-cas.md`; náhradu to nemá a nepředstírá
  se, že má.
- **Hodinová sazba skončila taky, 20. srpna.** Byl to poslední zbytek
  téhož modelu: pole v Nastavení a v Prvním spuštění, ze kterého po
  škrtu hodin nepočítalo nic. Odešlo z nastavení, ze synchronizace
  i z uložených dat (migrace 11 v appce, `supabase/migrations/
  0004_bez_sazby.sql` na serveru) a s ním páka Zdražení na Scenarios.
  Appka od té chvíle nezná žádnou cenu za jednotku práce, jen sjednanou
  cenu zakázky a ceník cen "od".
- **Panel a Cash**, česky pokladna, neopisují čísla, sčítají je z plateb,
  sjednaných cen a fází zakázek.
- **Zakázka** se založí, upraví, posune fází a archivuje. Smazání je pod
  sklopnou krytkou, ne za dialogem.
- **Podklad k faktuře** vypadne ze sjednané ceny zmenšené o už vystavené
  faktury a nese QR platbu podle českého standardu SPD 1.0, spočítanou
  na zařízení.
- **Capture**, česky zápis, je samostatná položka v hlavní nabídce. První
  ťuknutí na její hlasový ovladač spustí záznam a druhé ho uloží do
  **Inboxu**, tedy na hromádku nezařazených; zařadí se potvrzením, ne poslepu.
- **Search**, česky hledání, filtruje při psaní přes zakázky, klienty, zápisy
  i nabídky.
- **Clients, Proposals a Promises**, česky kartotéka, nabídky a sliby, hlídají,
  co leží bez odpovědi a co jsem komu slíbil do kdy.
- **Settings**, česky nastavení, se uloží a projeví: zůstatek a odtok
  přepočítají runway, vypnutý modul zmizí z nabídky i z lišty.
  Výchozí skeuomorfní vzhled používá zvednuté ovladače a zapuštěná pole,
  ve dne bílý povrch a v noci grafitový. Liquid Glass zůstává alternativou.
  Volba materiálu i Den/Noc se zachová při novém otevření na zařízení.
- **Data ven a zpátky** jedním souborem JSON, plus čtečka exportu
  z Fakturoidu, aby se platby nepřepisovaly ručně.

Rozsah je zúžený podle škrtů v `07-dodelani.md` a přerovnaný podle
`08-cim-nahradit-cas.md`: jádro je Jobs, Runway, Cash, Capture, Clients,
Proposals, Promises, Deadlines a Settings. Jména sekcí drží mapa
v `docs/11-pojmenovani.md`, vnitřní jména pohledů zůstala česká. Modul Čas
se nejdřív scvrknul na ruční zápis a uvolněný slot v liště dostal Runway;
19. srpna odešel i ten zápis a s ním Timesheet a týdenní pohled.
Monitor, Mozek, Kronika, Šuplík a Kroužek jsou vědomě venku.

## Stavy

Podle plánu byla tohle nejchybějící část: každá obrazovka uměla jen ideální
případ s dokonalými daty. Teď má každá vyřešené prázdno (a prázdno je stav,
ne chyba), přeplnění dlouhým jménem a velkou částkou, a rozdělaný stav. Kde
chybí vstup, appka to řekne a pošle pro něj: Runway bez vyplněného zůstatku
neukáže číslo, ale tlačítko do Settings. Rám k tomu přidává načítání, než
doběhne úložiště, chybu modulu, která nepoloží celou appku, a stav bez signálu.

## Pohyb

Všechno má hmotu a nic nemizí prolnutím. Zdroj je `preview/pohyb.css`
a `preview/pohyb.js`:

- obrazovka se vysouvá zespodu jako karta ze slotu, zpátky zajíždí opačně,
- řádky nenaskočí naráz, přijedou postupně, rytá linka se nakreslí zleva,
- hlavní číslo se protáčí po číslicích, klapkové počítadlo se překlápí zprava,
- sloupce na Runway vyrostou ze základny jeden po druhém, linka odtoku na svou
  výšku dojede,
- ručička dojede, o kousek přejede a vrátí se, protože ji táhne mechanika,
- stisk je okamžitý, návrat pomalejší, protože tak se chová guma,
- načítání je rozkmitaná ručička, nic neproblikává,
- nic netrvá přes 0.45 s.

Animace běží vždy a všude, na PC i na mobilu, bez omezení a výjimek.
Systémové snížení pohybu appka vědomě ignoruje a plochý režim mění jen
vzhled, ne pohyb. Je to rozhodnutí Davida ze 14. srpna, zapsané
v `docs/16-backlog.md` u položky 7.

## Design

Skeuomorfismus v čisté černobílé: broušený kov, bílý smalt, gravírované
popisky, sklo, knoflíky a páčky. Hloubka vzniká jen ze světla, ne z barvy.
Jedno světlo vlevo nahoře, stejné v celé aplikaci, a **odlesk se hýbe podle
náklonu telefonu** (na stole podle myši). Je to podpisová vlastnost návrhu
a jediná věc, kvůli které to působí fyzicky a ne retro.

Rozvržení stojí na vzduchu, ne na kartách. Displej je čelní panel přístroje
a obsah leží přímo na něm. Na obrazovce je nejvýš jeden vystouplý předmět,
zbytek jsou mezery, rytá typografie a vlasové linky.

Na stole se aplikace ovládá postranní navigací. Na telefonu používá spodní
dock s hlavními cíli a vstupem do celé nabídky. Obě varianty vedou do stejných
modulů a liší se jen uspořádáním pro dostupnou šířku.

| Ovladač | Co udělá |
| --- | --- |
| Postranní navigace na stole | přepne hlavní modul |
| Spodní dock na telefonu | přepne hlavní modul nebo otevře nabídku |
| Voice capture v nabídce | otevře samostatný zápis; nahrávání spouští až jeho vlastní ovladač |
| Tažení od horní hrany | hledání |

Prostřední značka mikrofon nikdy nespouští, ani při podržení. Stav nahrávání
ukazuje výhradně ovladač uvnitř Capture.

## Dokumentace

| Soubor | Obsah |
| --- | --- |
| [docs/01-koncept.md](docs/01-koncept.md) | Proč appka existuje, pro koho, jaké má zásady, mapa modulů |
| [docs/02-moduly.md](docs/02-moduly.md) | Detailní rozpis: co která obrazovka umí, funkce po funkci |
| [docs/03-design.md](docs/03-design.md) | Design systém: vzduch, černobílá hloubka, materiály, pohyb, přístupnost |
| [docs/apple-design.md](docs/apple-design.md) | Které Apple principy Papayai přebírá, co záměrně nepřebírá a které brány to měří |
| [docs/04-plan.md](docs/04-plan.md) | Technické řešení, fáze, rozsah MVP, co appka dělat nebude |
| [docs/05-vyzkum.md](docs/05-vyzkum.md) | Průzkum trhu a bolestí sólo pracovníků, se značkami jistoty |
| [docs/06-penize.md](docs/06-penize.md) | Kolik ta appka vydělá a za co, včetně podmínky, kdy ji zabít |
| [docs/07-dodelani.md](docs/07-dodelani.md) | Co chybělo k živé appce, škrty a etapy |
| [docs/08-cim-nahradit-cas.md](docs/08-cim-nahradit-cas.md) | Čím se nahradil modul Čas: co na hodinách viselo a jak to po škrtu dopadlo, prověřené nápady, Runway |
| [docs/09-agent.md](docs/09-agent.md) | Dva agenti: Audit uvnitř appky a Lovec venku, zdroje, právo, ceny |
| [docs/11-pojmenovani.md](docs/11-pojmenovani.md) | Mapa jmen sekcí, co je vidět anglicky a co zůstává české |
| [ios/README.md](ios/README.md) | Základ balíčku EtalonUI ve SwiftUI |

## Jak se to skládá

`index.html` i `nahled/index.html` jsou složené soubory, needitují se ručně.

Appka se jmenuje **Papayai**, ale v kódu je pořád vidět slovo **Etalon**: tak
se jmenovala dřív a zůstalo v identifikátorech, tedy v `preview/etalon.css`,
ve jmenné oblasti `window.Etalon`, v klíči úložiště `etalon-data` a ve jméně
databáze `etalon`. Není to nedodělek. Přejmenovat je znamená osiřet data,
která lidem v prohlížeči už leží, a poznalo by se to až u nich. Podrobně
v `docs/11-pojmenovani.md`. Jméno pro člověka je jedna konstanta `JMENO`
v `preview/build.py` a za běhu `window.Etalon.jmeno`.

Zdroje jsou:

| Cesta | Co to je |
| --- | --- |
| `preview/etalon.css` | Design systém. Tokeny, typografie, komponenty, oba skiny. Jediný zdroj pravdy. |
| `preview/pohyb.css` a `preview/pohyb.js` | Pohyb. Nájezd, odometr, klapky, ručička, vlna, světlo podle náklonu. |
| `preview/screens/*.html` | Jedna obrazovka na soubor, jen fragment s `.phone` a `.screen`. |
| `preview/data.js` | Datová vrstva. Model, migrace, fronta pro databázi a všechny výpočty. Nic z toho není v obrazovkách. |
| `preview/moduly/*.js` | Chování obrazovek po modulech. Každý zapisuje do `Etalon.obrazovky`. |
| `preview/gh.js` | Jediné místo, které posílá dotaz s tokenem. Trezor na token mimo data a tenký klient nad GitHub API. |
| `preview/zvuk.js` a `preview/qr.js` | Cvaknutí ovladačů a vlastní generátor QR platby podle SPD 1.0. |
| `preview/app.css` a `preview/app.js` | Co z obrazovek dělá appku: celá plocha, přepínání, gesta. |
| `preview/build.py` | Složí oba výstupy. |
| `preview/dev.js` | Vývojová smyčka. Vykreslí jednu obrazovku, změří ji, uloží snímky Den a Noc. |
| `preview/check.js` | Projede celou galerii, změří kontrast, uloží snímky po sekcích. |
| `preview/projdi.js` | Projde živou appku, zkusí úkony a změří, za jak dlouho je použitelná. |
| `preview/icons.js` | Vygeneruje ikony appky z loga. |

```
node preview/dev.js preview/screens/05-zakazka.html   # jedna obrazovka a její kontrola
python3 preview/build.py                              # složí appku i galerii
node preview/check.js                                 # kontrola všeho najednou
node preview/projdi.js                                # živá appka: obrazovky a úkony
node preview/icons.js                                 # přegeneruje ikony
```

`dev.js` hlídá čtyři věci: obsah nesmí přetéct, nad lištou musí zůstat aspoň
24 bodů místa, vystouplé předměty smí zabírat nejvýš 18 procent plochy, a v
konzoli nesmí být chyba. Rozpočet vystouplých ploch je způsob, jak měřit
vzdušnost číslem místo dohadování.

Po každé úpravě zdrojů je potřeba spustit `python3 preview/build.py`, jinak se
změna na web nedostane.

## Konfigurace pro Vercel

Repozitář je statický a `vercel.json` popisuje nasazení bez build kroku.
Produkční nasazení se ověřuje až po pushi proti přesnému commitu a výsledek
se uvádí v release evidence; existence zdrojů ani konfigurace jej nedokládá.

Při ručním založení projektu se používá Framework Preset **Other**, prázdný
Build Command, prázdný Output Directory a Root Directory `./`. Následný
produkční stav se musí ověřit přímo u poskytovatele.

Konfigurace je ve `vercel.json`: čisté adresy, žádné cachování stránky,
dlouhá cache na ikony a `X-Robots-Tag: noindex`, protože tohle nemá být
ve vyhledávačích. `.vercelignore` drží z nasazení pryč zdroje, dokumentaci
a Swift kód.

Po nasazení na telefonu: otevřít adresu v Safari, **Sdílet** a **Přidat na
plochu**. Appka se spustí bez adresního řádku a na celý displej. `sw.js`
drží bez signálu skořápku, ne data: ta jsou od vlny 13 jedině v databázi,
takže bez signálu se appka otevře prázdná.

## Stav

Etapy 1 až 4 z `docs/07-dodelani.md` stojí a jsou průchozí: peníze, zápis
a obchod. Čtvrtá z nich byla čas a **19. srpna odešla celá**, viz
`docs/16-backlog.md`, bod 3. Nad zbytkem je postavené doporučené jádro
z `docs/08-cim-nahradit-cas.md`: Runway, Deadlines, vážená předpověď
a rychlý start. Nakreslených a živých je 41 obrazovek (k tomu 2 vysunuté plochy), knihovna má 82 rodin komponent, data jsou skutečná,
pohyb běží, ikony sedí na jedné mřížce a značka má vektor.

Kontrola je automatická a musí projít celá:

```
python3 preview/build.py     # složí appku i galerii
node preview/check.js        # galerie: rozvržení a kontrast v obou skinech
node preview/projdi.js       # živá appka: všechny obrazovky a 33 úkonů
```

`projdi.js` nezkouší jen vzhled, ale co appka **dělá**: spočítá runway na
dvanáct měsíců, vytáhne termínovník, promítne paušál, založí zakázku,
posune fázi, zařadí zápis, vystaví fakturu, vyhledá, spočítá QR kód,
vyveze a načte data, přepne daňový režim i plochý režim a projde nález
Auditu. Měří taky, za jak dlouho je appka použitelná od otevření:
naposled **142 až 146 ms** ve třech bězích. Dřív tu stálo 91 až 98 ms; měřilo se na jiném
stroji, takže to není zhoršení, jen jiné číslo, a srovnávat se to nedá.

Repozitářová příprava Hunteru a Outreach je oddělená od provozu. Hunter
workflow v GitHub Actions byl odstraněn; produkční plánování jím není.
Raspberry Pi runtime zůstává nenainstalovaný, migrace 0022 neaplikovaná
a přesný NVIDIA model externě nedostupný. Tyto blokátory se nesmí popsat
jako nasazení, provoz 24/7 ani hotová produkce.

Co web appka neumí a umět nebude, protože to stojí na iOS: Live Activity
a Dynamic Island, widgety, Siri a zkratky, Face ID (zámek je tu krytka
odemykaná medailonem), Watch, hlídání na pozadí, sync přes iCloud a shadery
na zrno a broušený kov. Přepis hlasu web umí, ale jen tam, kde prohlížeč
má rozpoznávání řeči; jinak se uloží délka nahrávky a text se dopíše.
