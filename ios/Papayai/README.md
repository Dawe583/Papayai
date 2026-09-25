# Papayai pro iOS a macOS, obal kolem sestavené appky

Tenhle projekt nedělá nic než to, že podá hotový `index.html` do WKWebView
a přibalí ho do aplikace. Žádná logika, žádné vlastní obrazovky. Kdo chce
appku měnit, mění `preview/`, ne tuhle složku.

Je to jiná věc než `ios/EtalonUI`. Ten balíček je nativní přepis designu do
SwiftUI, je to dlouhá cesta a od zploštění návrhu 20. srpna popisuje stav,
který v appce už není. Tohle je krátká cesta k appce na ploše.

## Bez Xcode vůbec

Nejrychlejší cesta k appce na ploše přes tenhle projekt nevede. Na
telefonu i na Macu stačí otevřít appku v Safari a přidat ji na plochu,
respektive do Docku. Kdo chce doopravdy balíček, spustí v GitHub Actions
workflow **Obal**: macOS běžec je Mac s Xcode a na veřejném repozitáři
je zadarmo, takže postaví `Papayai-mac.dmg` s podepsanou `.app` i
nepodepsaný `Papayai-ios.ipa` a nechá je ke stažení. Celé to drží
`docs/31-bez-xcode.md`.

Zbytek tohohle souboru je pro případ, že Xcode po ruce je.

## Spuštění na Macu, tři kroky

```
git clone https://github.com/Dawe583/dsakapp.git
open dsakapp/ios/Papayai/Papayai.xcodeproj
```

a v Xcode **Cmd R**.

Jedna věc navíc od 27. srpna: v `Signing and Capabilities` se musí jednou
vybrat tým. Stačí Apple ID zdarma, žádný placený účet. Do vlny 9 se
nevybíralo nic, protože se podepisovalo nastojato; proč to skončilo,
drží bod 2 níž.

`index.html` v kořeni repozitáře **je verzovaný**, takže čerstvý klon má co
přibalit. Znovu ho složit (`python3 preview/build.py`) je potřeba jedině
tehdy, když sáhneš do `preview/`; build appky to sám neudělá a nemá,
o důvodu je oddíl o skriptu níž.

## Co je potřeba

Na spuštění appky na Macu Xcode 16 nebo novější a macOS 14 Sonoma nebo
novější, tedy táž hodnota jako `MACOSX_DEPLOYMENT_TARGET` v projektu.

**Na odeslání do App Store ale Xcode 26 nebo novější.** Od 28. dubna 2026
App Store Connect nic staršího nepřijme, viz `docs/29-appstore.md`,
blokátor A6. Je to jediné z šesti blokátorů uploadu, které nedrží
repozitář, ale stroj: v souborech se to nedá splnit ani změřit.

## Čtyři věci, které dělají to "jen otevřít a spustit"

Každá z nich je jinak místo, na kterém první build stojí a nikdo neví proč.

**1. Sdílené schéma je v repozitáři.** `Papayai.xcodeproj/xcshareddata/
xcschemes/Papayai.xcscheme`. Bez něj si Xcode při prvním otevření vyrobí
vlastní, uloží ho do `xcuserdata` a nikdo nemá jistotu, že staví totéž co
soused. Schéma naopak MÁ být sdílené, `xcuserdata` naopak nemá být
v gitu, a `.gitignore` to tak drží.

**2. Tým se vybírá jednou, klíč v repozitáři není.**
`CODE_SIGN_STYLE = Automatic` a `DEVELOPMENT_TEAM` prázdný.

Do vlny 9 tu stálo `CODE_SIGN_IDENTITY = "-"` a `CODE_SIGN_STYLE =
Manual`, tedy volba "Sign to Run Locally": appka se podepsala sama sebou
a na tomhle Macu se spustila bez jakéhokoli účtu. Bylo to dobré, dokud
byl cílem jenom Mac. **Ad hoc podpis ale platí jen na Macu, do telefonu
s ním appka nejde**, a telefon je od vlny 9 cíl, viz `docs/29-appstore.md`.

`DEVELOPMENT_TEAM` zůstává prázdný schválně a hlídá to
`nasucho.py`: Team ID je údaj Davidova účtu a tenhle repozitář je
veřejný. Vybere se v okně Xcode, do souborů se nedostane. Na Macu se ad
hoc podpis nepoužívat nepřestal, jen se předává na příkazové řádce, viz
`.github/workflows/obal.yml`.

**3. Jeden cíl staví pro obojí.** `SDKROOT = auto`,
`SUPPORTED_PLATFORMS = "iphoneos iphonesimulator macosx"` a
`TARGETED_DEVICE_FAMILY = "1,2"`.

Daň za to se pozná hned: v nabídce cílů je zase víc než jedna položka
a `Cmd R` může spustit simulátor telefonu místo Macu, když se cíl
nepřepne. Přesně kvůli tomu tu od 20. srpna do vlny 9 stálo
`SDKROOT = macosx`. Dva nativní cíle by ale znamenaly dvojí review
a dvojí sadu screenshotů, takže cíl zůstává jeden a na Macu appka
poběží přes zaškrtávátko "iPhone and iPad Apps on Apple Silicon Mac".
Rodina `1,2` je podmínka té volby: bez rodiny 2 se okno na Macu drží
velikosti telefonu a dvě dráhy stolu nad prahem 900 bodů by se
neukázaly nikdy.

**4. Ikona je přibalená.** `Papayai/Assets.xcassets`, deset položek pro
Mac, tedy pět velikostí od 16 do 512 bodů ve dvou měřítkách, vyrobených
z `icons/icon-512.png`, a k tomu jedenáctá položka pro telefon, plátno
1024 **bez alfy**. Bez alfy je nutnost, ne volba: App Store Connect
odmítne nahrání s ITMS-90717, a udělá to až po nahrání celého balíčku.
Proto to měří `nasucho.py` z hlavičky PNG, ne oko. Art drží 82 % strany
plátna, tedy 840 z 1024 bodů, což je 64,6 % plochy (měřeno 27. srpna nad
`papayai-512x512@2x.png`); zbytek je průhledný okraj, protože macOS ikona
si zaoblený tvar nese sama a bez okraje by Papayai v Docku přečnívala nad
sousedy. Ikona pro telefon takový okraj nemá a mít nesmí, viz oddíl výš.

## Mikrofon

Capture nahrává hlas, tedy stránka v obalu volá `getUserMedia({ audio:
true })`. Aby to na Macu doopravdy fungovalo, musí sedět **dvě věci
naráz**, a každá selhává jinak:

| Co | Kde | Co se stane, když chybí |
| --- | --- | --- |
| `NSMicrophoneUsageDescription` | `Papayai/Info.plist` | Systém appku při prvním dotazu na mikrofon **zabije**, ne odmítne. Vypadá to jako pád bez příčiny. |
| `WKUIDelegate` s `requestMediaCapturePermissionFor` | `PapayaiApp.swift`, třída `Drzitel` | WebKit se ptá obalu, ne systému, a když se nemá koho zeptat, **tiše odmítne**. Vypadá to jako rozbitý mikrofon: nic nespadne, jen se nikdy nezačne nahrávat. |

Hardened runtime je vypnutý (`ENABLE_HARDENED_RUNTIME = NO`). Se zapnutým
by k mikrofonu bylo potřeba ještě oprávnění v souboru entitlements.
Do vlny 9 tu jako důvod stálo, že se appka nikam nedistribuuje; to už
neplatí. Platí něco jiného a užšího: je to klíč jen pro macOS a první
odeslání jde jako iOS appka, která na Macu poběží přes zaškrtávátko
"iPhone and iPad Apps on Apple Silicon Mac". Na iOS se hardened runtime
nepoužívá, takže na první build nesahá. Až přijde nativní macOS cíl
ve druhé vlně, tenhle řádek se musí otevřít znovu.

## Vývoz souboru a odkaz ven

Mikrofon není jediné, co si stránka říká systému a co WKWebView sám
nedokončí. Od vlny 5 appka **vyváží soubory** a od vlny 8 **otevírá cizí
stránky**, a obal o tom do 26. srpna nevěděl. Obojí selhává tiše, tedy
přesně jako mikrofon: nic nespadne, tlačítko jen nedělá nic.

| Co appka dělá | Kolik míst | Kdo to v obalu obslouží | Bez toho |
| --- | --- | --- | --- |
| Blob, odkaz s `download`, klik (záloha dat, Report do MD a CSV, kalendář do .ics) | 3 | `WKNavigationDelegate` řekne `.download`, `WKDownloadDelegate` dá cestu | soubor se **neuloží** |
| `target="_blank"` a `window.open` (zdroje Radaru, README, `/app` LAutomation a stahování appky v Nastavení) | 9 | `createWebViewWith`, odkaz jde do systémového prohlížeče | odkaz je **mrtvý** |
| `getUserMedia` | 2 | `WKUIDelegate`, viz oddíl výš | mikrofon **nezačne** nahrávat |

Počty jsou změřené nad sestaveným `index.html` 27. srpna a měří je
`nasucho.py`, oddíl "Appka proti obalu": brána porovná appku s obalem,
takže příští takové místo se najde tady, ne na Macu.

U vývozu tu do 27. srpna stály 4 místo 3. Ve zdrojích jsou `odkaz.download`
doopravdy čtyři, jenže čtvrtý leží v `preview/moduly/75-report 2.js`, což je
kopie, kterou `build.py` do appky nedává. Nad sestaveným souborem jsou tři
a obal obsluhuje ten sestavený, ne zdroje.

Vývoz padá do **Stažených** a Finder ho ukáže. Tiché uložení někam, kde
ho nikdo nehledá, je skoro totéž jako neuložení. Soubor se nikdy
nepřepisuje, druhá záloha se uloží vedle první jako `... 2`.

Cizí stránka jde ven, do prohlížeče, a v okně zůstane appka. Druhé okno
s cizí stránkou uvnitř obalu by nemělo ani jak zpátky, obal nemá adresní
řádek.

**Tisk do PDF v Reportu se neověřil.** Report nabízí PDF jako
`window.print()`. Tisk z JavaScriptu nemá ve WKWebView veřejnou obsluhu,
takže se v obalu nejspíš nestane nic; zjistit se to dá jedině na Macu.
Ostatní tři vývozy Reportu (MD, JSON, CSV) jdou cestou stahování výš.

## Jak se index.html dostane do aplikace

Poslední krok buildu, skript `pripravit.sh`. Do balíčku se tedy nikdy
nedostane starší sestavení, než jaké leží v repozitáři, a ručně se na to
nedá zapomenout.

Skript zapisuje **rovnou do sestaveného balíčku**, ne do zdrojů. Xcode má
od verze 15 zapnuté User Script Sandboxing a build, který si přepisuje
vlastní zdroje, odmítne. Odmítá to právem: takový build není
reprodukovatelný, protože při druhém spuštění pracuje s jiným vstupem než
při prvním. Ze stejného důvodu skript **nespouští `preview/build.py`**:
sestavení appky patří do repozitáře, ne do balíčku, a build, který si
mění vlastní vstup, je tentýž problém o patro výš.

Fáze má deklarované, co čte (`pripravit.sh` a `index.html` v kořeni)
a co vyrábí (`Web/index.html` v balíčku), a běží až za kopírováním
zdrojů, aby měla kam psát.

Kdyby build i tak padal na `deny(1) file-read-data`, je to nouzová páka:
v nastavení targetu přepnout `ENABLE_USER_SCRIPT_SANDBOXING` na `NO`.
Je to ústupek, ne oprava, tak si k tomu poznamenej proč.

**V balíčku je jedině `index.html`.** Na webu si appka tahá z kořene
ještě `/nalezy.json` (Radar) a `/tym.json` (Team), takže se nabízí
zkopírovat je vedle. Nemá to smysl a je to změřeno: čtečky
v `preview/app.js` (`zvenkuNacti` na řádku 2017, `tymNacti` na 2402)
se hned na začátku ptají na protokol a mimo `http` a `https` se vrátí
bez dotazu. V obalu je protokol `papayai:`, takže appka si o soubor
neřekne, i kdyby v balíčku ležel. Změřeno nad sestavenou appkou mimo
`http`: žádostí o oba soubory **nula**, Radar přesto ukáže pět nálezů,
protože `build.py` peče snímek `nalezy.json` rovnou do `index.html`
(`osivo_nalezy`). **Team takový snímek nemá a v obalu zůstane prázdný**;
je to vada appky, ne obalu, a soubor v balíčku by ji nespravil.

**Složka `Papayai/Web/` v projektu není a nemá být.** Sestavená appka jde
do balíčku rovnou při buildu, do gitu nepatří a mezi zdroji projektu taky
ne. Když skript spustíš ručně mimo Xcode, složku si vyrobí vedle projektu,
aby sis výsledek mohl prohlédnout, ale build ji nepoužívá.

## Okno

Nová kompozice má na širokém okně **dvě dráhy**, čelo 564 bodů na hlavní
čtení a bok 270 na kontext, a ty se na telefonu nikdy neukážou. Okno se
proto otevírá na 1440 na 900 bodů, což je nejmenší šířka, kde je stůl celý
vidět, a menší než 900 ho nepustí.

## Telefon a co zbývá na Davida

Řada na iPhone přišla ve vlně 9 a v projektu je hotová. Ověřeno čtením
`Papayai.xcodeproj/project.pbxproj` 27. srpna, ne pamětí; čísla řádků platí
k témuž dni, hodnoty přežijí i jejich posun:

| Kde | Hodnota | Řádek v `project.pbxproj` |
| --- | --- | --- |
| projekt, `SDKROOT` | `auto` | 194 a 215, tedy obě konfigurace |
| projekt, `SUPPORTED_PLATFORMS` | `"iphoneos iphonesimulator macosx"` | 195 a 216 |
| cíl, `SUPPORTED_PLATFORMS` | `"iphoneos iphonesimulator macosx"` | 233 a 262 |
| cíl, `TARGETED_DEVICE_FAMILY` | `"1,2"` | 236 a 265 |
| cíl, `CODE_SIGN_STYLE` | `Automatic` | 229 a 258 |
| cíl, `DEVELOPMENT_TEAM` | prázdný schválně | 230 a 259 |

`CODE_SIGN_IDENTITY = "-"`, tedy ad hoc podpis, v souboru není ani jednou.
Ad hoc podpis platí jen na Macu, do telefonu s ním appka nepůjde, a telefon
je od vlny 9 cíl. Na Macu se používat nepřestal, jen se předává na příkazové
řádce v `.github/workflows/obal.yml`.

Kód obalu se kvůli tomu měnit nemusel: `PapayaiApp.swift` staví pro obojí
z jedné větve, na iOS přes `UIViewRepresentable`, na macOS přes
`NSViewRepresentable`. Mac Catalyst zůstává vědomě vypnutý, appka na Macu
běží nativně, ne jako přenesený iPad.

Hlídají to dvě brány a obě dnes projdou celé: `nasucho.py` (struktura obalu
a appka proti obalu, nově i to, že obal nese tytéž čtyři rychlé akce jako
`manifest.webmanifest`) a `store.py` (27 ověření pro App Store, z toho ikona
bez alfy, `TARGETED_DEVICE_FAMILY`, `PrivacyInfo.xcprivacy`, verze
z proměnných, čtyři orientace, vyplněný copyright, tři klíče, které se do
plistu přidat NESMÍ, a nula tajemství v 261 souborech).

### Tři věci, které musí udělat David

V repozitáři se udělat nedají, protože každá chce jeho účet nebo jeho Mac.

**1. Team ID.** V Xcode `Signing and Capabilities`, u `Team` vybrat svůj
tým. `DEVELOPMENT_TEAM` zůstává v souborech prázdný a hlídá to `nasucho.py`
i `store.py`: Team ID je údaj Davidova účtu a tenhle repozitář je veřejný.
Xcode si volbu uloží mimo git, do `xcuserdata`. Na první spuštění na Macu
stačí Apple ID zdarma; do App Store je potřeba placený Apple Developer
Program, 99 USD ročně.

**2. Xcode 26 nebo novější.** Od 28. dubna 2026 App Store Connect nepřijme
build z ničeho staršího. Na Linuxu, kde tenhle repozitář vzniká, Xcode není
vůbec, takže tohle nikdo odsud neověří ani neobejde.

**3. Archive a odeslání.** `Product, Archive` s cílem `Any iOS Device`,
pak `Distribute App, App Store Connect`. Cíl je jeden a staví pro obojí,
takže se na Macu appka objeví přes zaškrtávátko "iPhone and iPad Apps on
Apple Silicon Mac", ne druhým odesláním. Cena té volby: iPad screenshoty
jsou povinné, protože rodina zařízení je `"1,2"`.

Zbytek, co Xcode neudělá, drží `docs/29-appstore.md`, oddíl 4: demo účet
pro recenzenta (B3). To je zásah v Supabase, tedy Davidův.

**CORS pro původ `papayai://` už je změřený, a prošel.** 25. září 2026 na
simulátoru iPad Pro 11 (iOS 27.0) stránka podaná pod vlastním schématem
bez potíží načetla veřejný report z `https://dsak.tech` přes `fetch` a
auth server odpověděl na `GET /auth/v1/settings` (na obrazovce Přihlášení
svítí reachable, registrace off, potvrzování vyžadované). Do té doby měla
`poSiti()` v `preview/ucet.js` a `preview/sklad.js` podmínku
`http`/`https`, takže se v obalu **vůbec neptala** a brána `BRANA = true`
appku na iOS zamkla. Zbývá jen CORS cizích Supabase projektů pro
LAutomation, ten je pořád zásah do nastavení těch cizích serverů.

**S bezplatným Apple ID vydrží aplikace v telefonu sedm dní**, pak přestane
jít spustit a musí se z Xcode nasadit znovu. Placený účet to protáhne na
rok. Je to omezení Applu, ne téhle appky. Telefon navíc musí při prvním
spuštění důvěřovat vývojáři: Nastavení, Obecné, VPN a správa zařízení,
tam potvrdit svůj profil. Přes App Store tohle odpadá, appka se instaluje
jako každá jiná.

## Odkaz z mailu sem nedosáhne

V tomhle obalu běží appka na schématu `papayai://`, kam odkaz z mailu
nedosáhne vůbec: mail otevře prohlížeč a ten o schématu `papayai://` neví.
Týká se to obnovy hesla i potvrzení účtu, tedy obojího, co Supabase posílá
odkazem. **Heslo se proto musí nastavit dřív, v prohlížeči nad nasazenou
adresou, nebo z dashboardu Supabase**, a teprve pak se jím v obalu
přihlásit. Appka sama odkaz zpracovat umí (`preview/ucet.js` čte token
z fragmentu adresy), jenže se k ní tady nedostane. Je to vlastnost
vlastního schématu, ne vada appky, a odpadne to samo v cestě přes PWA níž,
protože ta běží na `https`.

## Proč vlastní schéma papayai:// a ne file://

Stránka načtená z `file://` dostane ve WebKitu neprůhledný původ a s ním
zakázané `localStorage` i IndexedDB. Papayai na obojím stojí, v sestavené
appce je 66 zmínek o obojím (44 `localStorage` a 22 IndexedDB, změřeno
27. srpna; 26. srpna to bylo 62 a předtím 28), takže by z ní ve `file://` byl
přístroj, který si nic nepamatuje. Vlastní schéma má původ normální, takže
data přežijí zavření aplikace.

Service worker se na vlastním schématu nezaregistruje, protože WebKit ho
pouští jen na `https` a na `localhost`. Nevadí to: soubor je přibalený
v aplikaci, takže offline funguje bez něj.

## Cesta bez Xcode, když ti stačí ikona na ploše

Appka je plnohodnotná PWA. Otevři nasazenou adresu v Safari a přidej ji
na plochu, na Macu do Docku. Dostaneš ikonu, celou obrazovku bez adresního
řádku a offline provoz, bez Xcode a bez vývojářského účtu.

Ani nativní okno na Macu už Xcode nevyžaduje: `.github/workflows/obal.yml`
ho postaví na macOS běžci v Actions, který je na veřejném repozitáři
zadarmo. Vlastní Xcode potřebuješ jedině tehdy, když chceš appku ladit,
nebo když se chystáš do App Store. Tři cesty vedle sebe i s tím, co která
stojí, drží `docs/31-bez-xcode.md`.

## Co se v tomhle projektu neověřilo

**Obal neví o obrazovkách a vědět nemá.** Appka má 35 obrazovek, změřeno
27. srpna nad sestaveným souborem jako počet bloků `class="screen ..."`
(26. srpna jich bylo 32), a mezi nimi tři kolem
LAutomation (Automation, Accounts, Replies). Všechny leží v jediném
`index.html`, takže obal na nové obrazovky nesahá: podává pořád jeden
soubor. Rozejít se s appkou může jen v tom, co si stránka říká systému,
a to měří `nasucho.py`.

**Čtení z LAutomation z vlastního schématu se neověřilo.** Moduly
Automation čtou cizí Supabase RESTem, tedy dotaz z původu `papayai://`
na `https://`. CORS vlastního serveru prošel (viz výše), CORS cizích
projektů je věc jejich nastavení a z tohohle místa se nezkouší. Kdyby
se moduly v obalu tvářily jako bez sítě a v prohlížeči jely, hledej to
tady. Zápis to nezmění: modul čte, jen SELECT.

**Nikdy to nebylo zkompilované.** Vzniklo to na Linuxu, kde Xcode ani macOS
SDK není. Struktura projektu je strojově zkontrolovaná, tedy že každý
objekt je definovaný, nic neodkazuje do prázdna a závorky sedí, ale jestli
build projde napoprvé, se z Linuxu zjistit nedá. Když se něco zadrhne,
napiš, co Xcode vypsal; většina prvních chyb v takhle malém projektu je
jeden řádek v nastavení.

**Od 25. září 2026 to je vyzkoušené na zařízení.** Xcode 26, `** BUILD
SUCCEEDED **` za 16,7 s, instalace a start na simulátoru iPad Pro 11
(iOS 27.0) pod bundle `tech.dsak.papayai`; snímek obrazovky Přihlášení
ukazuje živou odpověď serveru. Zbývá podepsaný build a odeslání, to je
bod 3 výše a patří Davidovi.

Kdyby Xcode projekt odmítl otevřít úplně, jde to obejít za pět minut:
`File, New, Project, App`, jméno Papayai, rozhraní SwiftUI, platforma
macOS, pak do něj přetáhnout `PapayaiApp.swift` a `Assets.xcassets`
a smazat vygenerovaný `ContentView.swift`. Pak přidat build fázi
`New Run Script Phase`, dát ji úplně dolů, do těla napsat
`set -euo pipefail` a na další řádek `"$SRCROOT/pripravit.sh"`, a doplnit
jí vstupy `$(SRCROOT)/pripravit.sh` a `$(SRCROOT)/../../index.html`
a výstup `$(TARGET_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)/Web/index.html`.
Do `Info.plist` nezapomeň `NSMicrophoneUsageDescription`, jinak appka při
prvním nahrávání spadne.
