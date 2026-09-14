# Papayai

Aktualni prestavba z 8. zari 2026 nahrazuje bocni navigaci horni konzoli
s presne 15 moduly. Stribrny a grafitovy 3D material, nezavisle obsahove
sloupce, CRM a samostatne SEO studio popisuje
[Console design](docs/rebuild/console-design.md).
Přesné převzetí principů z veřejného Apple DESIGN.md, včetně vědomých
odchylek konzolové identity, drží [Apple principy](docs/apple-design.md).
Stav overeni integraci drzi navazujici predavaci protokoly v `docs/rebuild/`.
Starsi review neumorphismu a popisy Liquid Glass, Surface i bocniho layoutu
nize jsou historicke; nejsou potvrzenim dokonceni teto prestavby.

Osobní přístroj pro sólo práci. Jedno místo, kde jsou zakázky, výhled peněz,
klienti, poznámky, termíny a provoz věcí, které mám nasazené. Není to produkt
na prodej, není to tým, není to účetnictví. Je to panel, na který se podívám
a za tři vteřiny vím, jak na tom jsem.

Cílem je nativní iOS aplikace. **Zatím to běží jako web appka**, aby se dalo
proklikat na skutečném telefonu dřív, než vznikne první řádek Swiftu.

## Co je v repozitáři

| Adresa | Co to je |
| --- | --- |
| `/` | Papayai jako web appka. Živá: čte data ze sdílené databáze a počítá z nich. Na celý displej a dá se přidat na plochu telefonu. |
| `/nahled` | Galerie 41 obrazovek a 3 vysunutých ploch v rámečcích telefonu, s katalogem komponent (82 rodin). |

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

Ovládá se **lištou** dole a kruhovou **značkou pracovního prostoru**
uprostřed ní. Značka nese čtyřpolový motiv místo plusu; její jediná akce
je otevření celé nabídky přesně uprostřed telefonu.

| Ovladač | Co udělá |
| --- | --- |
| Ťuknutí na prostřední značku | hlavní nabídka |
| Voice capture v nabídce | otevře samostatný zápis; nahrávání spouští až jeho vlastní ovladač |
| Tažení od horní hrany | hledání |
| Sloty v liště | Jobs, Runway, Cash, Inbox, a dají se přehodit |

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

## Nasazení na Vercel

Repozitář je statický, žádný build krok, žádné závislosti. Vercel ho vezme
tak, jak je.

1. Ve Vercelu **Add New, Project** a vybrat repozitář `dsakapp`.
2. Framework Preset nechat na **Other**, Build Command prázdný, Output
   Directory prázdný, Root Directory `./`.
3. Deploy.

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
a rychlý start. Nakreslených a živých je 40 obrazovek (k tomu 3 vysunuté plochy), knihovna má 82 rodin komponent, data jsou skutečná,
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

Co zbývá: etapa 5, tedy nativní iOS, a etapa 6, tedy moduly, které jsou
zatím škrtnuté. Ze zbytku `08-cim-nahradit-cas.md` čeká registr smluv
a radar; obojí má v dokumentu podmínku, která zatím není splněná. Kód ve
SwiftUI je pořád jen základ komponent a nikdo ho nezkompiloval. Otevřené
otázky jsou na konci souboru `docs/01-koncept.md`.

Co web appka neumí a umět nebude, protože to stojí na iOS: Live Activity
a Dynamic Island, widgety, Siri a zkratky, Face ID (zámek je tu krytka
odemykaná medailonem), Watch, hlídání na pozadí, sync přes iCloud a shadery
na zrno a broušený kov. Přepis hlasu web umí, ale jen tam, kde prohlížeč
má rozpoznávání řeči; jinak se uloží délka nahrávky a text se dopíše.

## Reliability development

Loading states, save protection, versioned Jobs writes, site-scoped Search Console imports, test setup and coordinated migration rollout are documented in [docs/rebuild/reliability.md](docs/rebuild/reliability.md).
