# QuantX

Osobní přístroj pro sólo práci. Jedno místo, kde jsou zakázky, výhled peněz,
klienti, poznámky, termíny a provoz věcí, které mám nasazené. Není to produkt
na prodej, není to tým, není to účetnictví. Je to panel, na který se podívám
a za tři vteřiny vím, jak na tom jsem.

Cílem je nativní iOS aplikace. **Zatím to běží jako web appka**, aby se dalo
proklikat na skutečném telefonu dřív, než vznikne první řádek Swiftu.

## Co je v repozitáři

| Adresa | Co to je |
| --- | --- |
| `/` | QuantX jako web appka. Živá: drží vlastní data a počítá z nich. Na celý displej, dá se přidat na plochu telefonu a funguje offline. |
| `/nahled` | Galerie všech 31 obrazovek v rámečcích telefonu, na jednu stránku, s katalogem komponent. |

Lokálně stačí otevřít soubor, oba výstupy jsou samonosné:

```
open index.html
open nahled/index.html
```

## Živá, ne proklikávací

`07-dodelani.md` říká, že v appce nebyl ani jeden skutečný údaj a že hotovo
je deset až patnáct procent cesty. Tohle je zbytek jádra:

- **Data** jsou v telefonu, v IndexedDB, a nikam se neposílají. Žádný účet,
  žádný server. Když IndexedDB není, spadne se na localStorage. Appka se
  kreslí ze synchronního snímku hned, takže je použitelná pod sto milisekundami.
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
- **Čas** se neměří stopkami, dopisuje se. Hodiny jdou zapsat jedním ťuknutím
  z Panelu nebo v Timesheetu a všechno, co na nich viselo, počítá dál.
- **Panel a Cash**, česky pokladna, neopisují čísla, sčítají je z odpracovaného času, plateb
  a fází zakázek.
- **Zakázka** se založí, upraví, posune fází a archivuje. Smazání je pod
  sklopnou krytkou, ne za dialogem.
- **Podklad k faktuře** vypadne z hodin nebo z fáze a nese QR platbu podle
  českého standardu SPD 1.0, spočítanou na zařízení.
- **Capture**, česky zápis, funguje gestem: podržím medailon, mluvím, pustím.
  Zápis padne do **Inboxu**, tedy na hromádku nezařazených, a zařadí se
  potvrzením, ne poslepu.
- **Search**, česky hledání, filtruje při psaní přes zakázky, klienty, zápisy
  i nabídky.
- **Clients, Proposals a Promises**, česky kartotéka, nabídky a sliby, hlídají,
  co leží bez odpovědi a co jsem komu slíbil do kdy.
- **Settings**, česky nastavení, se uloží a projeví: sazba se promítne do všech výpočtů,
  vypnutý modul zmizí z nabídky i z lišty, plochý režim zahodí stíny.
- **Data ven a zpátky** jedním souborem JSON, plus čtečka exportu
  z Fakturoidu, aby se platby nepřepisovaly ručně.

Rozsah je zúžený podle škrtů v `07-dodelani.md` a přerovnaný podle
`08-cim-nahradit-cas.md`: jádro je Jobs, Runway, Cash, Capture, Clients,
Proposals, Promises, Deadlines, Timesheet a Settings. Jména sekcí drží mapa
v `docs/11-pojmenovani.md`, vnitřní jména pohledů zůstala česká. Modul Čas
se scvrknul na Timesheet a rychlý zápis, uvolněný slot v liště dostal Runway.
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

Ovládá se **lištou** dole a **medailonem s logem** uprostřed ní.

| Gesto | Co udělá |
| --- | --- |
| Stisk medailonu | hlavní nabídka |
| Podržení medailonu | zápis, tedy diktafon |
| Tažení od horní hrany | hledání |
| Datum na panelu | týdenní pohled |
| Sloty v liště | Jobs, Runway, Cash, Capture |

Dokud běží nahrávání zápisu, prstenec medailonu se pomalu otáčí.

## Dokumentace

| Soubor | Obsah |
| --- | --- |
| [docs/01-koncept.md](docs/01-koncept.md) | Proč appka existuje, pro koho, jaké má zásady, mapa modulů |
| [docs/02-moduly.md](docs/02-moduly.md) | Detailní rozpis: co která obrazovka umí, funkce po funkci |
| [docs/03-design.md](docs/03-design.md) | Design systém: vzduch, černobílá hloubka, materiály, pohyb, přístupnost |
| [docs/04-plan.md](docs/04-plan.md) | Technické řešení, fáze, rozsah MVP, co appka dělat nebude |
| [docs/05-vyzkum.md](docs/05-vyzkum.md) | Průzkum trhu a bolestí sólo pracovníků, se značkami jistoty |
| [docs/06-penize.md](docs/06-penize.md) | Kolik ta appka vydělá a za co, včetně podmínky, kdy ji zabít |
| [docs/07-dodelani.md](docs/07-dodelani.md) | Co chybělo k živé appce, škrty a etapy |
| [docs/08-cim-nahradit-cas.md](docs/08-cim-nahradit-cas.md) | Čím nahradit modul Čas: co na hodinách visí, prověřené nápady, Runway a co je z něj postavené |
| [docs/09-agent.md](docs/09-agent.md) | Dva agenti: Audit uvnitř appky a Lovec venku, zdroje, právo, ceny |
| [docs/11-pojmenovani.md](docs/11-pojmenovani.md) | Mapa jmen sekcí, co je vidět anglicky a co zůstává české |
| [ios/README.md](ios/README.md) | Základ balíčku EtalonUI ve SwiftUI |

## Jak se to skládá

`index.html` i `nahled/index.html` jsou složené soubory, needitují se ručně.

Appka se jmenuje **QuantX**, ale v kódu je pořád vidět slovo **Etalon**: tak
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
| `preview/data.js` | Datová vrstva. IndexedDB, migrace, všechny výpočty. Nic z toho není v obrazovkách. |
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
plochu**. Appka se spustí bez adresního řádku, na celý displej, a díky
`sw.js` funguje i bez signálu.

## Stav

Etapy 1 až 4 z `docs/07-dodelani.md` stojí a jsou průchozí: čas, peníze,
zápis a obchod. Nad nimi je postavené doporučené jádro z
`docs/08-cim-nahradit-cas.md`: Runway, Deadlines, vážená předpověď, Čas
scvrknutý na ruční zápis a rychlý start. Nakreslených a živých je 22
obrazovek, data jsou skutečná, pohyb běží, ikony sedí na jedné mřížce
a značka má vektor.

Kontrola je automatická a musí projít celá:

```
python3 preview/build.py     # složí appku i galerii
node preview/check.js        # galerie: rozvržení a kontrast v obou skinech
node preview/projdi.js       # živá appka: všechny obrazovky a sedmnáct úkonů
```

`projdi.js` nezkouší jen vzhled, ale co appka **dělá**: zapíše hodiny,
spočítá runway na dvanáct měsíců, vytáhne termínovník, promítne paušál,
založí zakázku, posune fázi, zařadí zápis, vystaví fakturu, vyhledá,
spočítá QR kód, vyveze a načte data a přepne plochý režim. Měří taky, za
jak dlouho je appka použitelná od otevření: **91 až 98 ms**.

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
