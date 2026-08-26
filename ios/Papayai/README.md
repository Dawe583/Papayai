# Papayai pro Mac, obal kolem sestavené appky

Tenhle projekt nedělá nic než to, že podá hotový `index.html` do WKWebView
a přibalí ho do aplikace. Žádná logika, žádné vlastní obrazovky. Kdo chce
appku měnit, mění `preview/`, ne tuhle složku.

Je to jiná věc než `ios/EtalonUI`. Ten balíček je nativní přepis designu do
SwiftUI, je to dlouhá cesta a od zploštění návrhu 20. srpna popisuje stav,
který v appce už není. Tohle je krátká cesta k appce na ploše.

## Spuštění na Macu, tři kroky

```
git clone https://github.com/Dawe583/dsakapp.git
open dsakapp/ios/Papayai/Papayai.xcodeproj
```

a v Xcode **Cmd R**.

Nic víc. Žádný Apple ID, žádný tým, žádné klikání v `Signing and
Capabilities`, žádné vybírání cíle. Proč to jde takhle, drží oddíl níž.

`index.html` v kořeni repozitáře **je verzovaný**, takže čerstvý klon má co
přibalit. Znovu ho složit (`python3 preview/build.py`) je potřeba jedině
tehdy, když sáhneš do `preview/`; build appky to sám neudělá a nemá,
o důvodu je oddíl o skriptu níž.

## Co je potřeba

Mac s Xcodem 16 nebo novějším a macOS 14 Sonoma nebo novější.

## Čtyři věci, které dělají to "jen otevřít a spustit"

Každá z nich je jinak místo, na kterém první build stojí a nikdo neví proč.

**1. Sdílené schéma je v repozitáři.** `Papayai.xcodeproj/xcshareddata/
xcschemes/Papayai.xcscheme`. Bez něj si Xcode při prvním otevření vyrobí
vlastní, uloží ho do `xcuserdata` a nikdo nemá jistotu, že staví totéž co
soused. Schéma naopak MÁ být sdílené, `xcuserdata` naopak nemá být
v gitu, a `.gitignore` to tak drží.

**2. Podepisuje se nastojato, bez týmu.** `CODE_SIGN_IDENTITY = "-"`
a `CODE_SIGN_STYLE = Manual`, což je v okně Xcode volba "Sign to Run
Locally". Appka se tím podepíše sama sebou a na tomhle Macu se spustí.
S výchozím `Automatic` a prázdným `DEVELOPMENT_TEAM` by Xcode build
zastavil hláškou, že podepsání vyžaduje vývojářský tým, a to je přesně
ta hláška, kvůli které se první spuštění odkládá na večer.

**3. Staví se jen pro macOS.** `SDKROOT = macosx` a
`SUPPORTED_PLATFORMS = macosx`. Do 20. srpna tu stálo
`SDKROOT = auto` a k tomu tři platformy, takže Xcode v nabídce cílů
nabídl i simulátory iPhonu a `Cmd R` mohl klidně spustit simulátor místo
Macu. Jedna platforma znamená jeden cíl v nabídce a žádnou volbu.
Jak se iOS vrátí, je popsané dole.

**4. Ikona je přibalená.** `Papayai/Assets.xcassets`, deset položek, tedy
pět velikostí od 16 do 512 bodů ve dvou měřítkách, vyrobených
z `icons/icon-512.png`. Art je na 82 % plátna s průhledným okrajem,
protože macOS ikona si zaoblený tvar nese sama a bez okraje by Papayai
v Docku přečnívala nad sousedy.

## Mikrofon

Capture nahrává hlas, tedy stránka v obalu volá `getUserMedia({ audio:
true })`. Aby to na Macu doopravdy fungovalo, musí sedět **dvě věci
naráz**, a každá selhává jinak:

| Co | Kde | Co se stane, když chybí |
| --- | --- | --- |
| `NSMicrophoneUsageDescription` | `Papayai/Info.plist` | Systém appku při prvním dotazu na mikrofon **zabije**, ne odmítne. Vypadá to jako pád bez příčiny. |
| `WKUIDelegate` s `requestMediaCapturePermissionFor` | `PapayaiApp.swift`, třída `Drzitel` | WebKit se ptá obalu, ne systému, a když se nemá koho zeptat, **tiše odmítne**. Vypadá to jako rozbitý mikrofon: nic nespadne, jen se nikdy nezačne nahrávat. |

Hardened runtime je vypnutý (`ENABLE_HARDENED_RUNTIME = NO`). Se zapnutým
by k mikrofonu bylo potřeba ještě oprávnění v souboru entitlements, a to
je papír navíc pro appku, která se nikam nedistribuuje.

## Vývoz souboru a odkaz ven

Mikrofon není jediné, co si stránka říká systému a co WKWebView sám
nedokončí. Od vlny 5 appka **vyváží soubory** a od vlny 8 **otevírá cizí
stránky**, a obal o tom do 26. srpna nevěděl. Obojí selhává tiše, tedy
přesně jako mikrofon: nic nespadne, tlačítko jen nedělá nic.

| Co appka dělá | Kolik míst | Kdo to v obalu obslouží | Bez toho |
| --- | --- | --- | --- |
| Blob, odkaz s `download`, klik (záloha dat, Report do MD a CSV, kalendář do .ics) | 4 | `WKNavigationDelegate` řekne `.download`, `WKDownloadDelegate` dá cestu | soubor se **neuloží** |
| `target="_blank"` a `window.open` (zdroje Radaru, README a `/app` LAutomation) | 7 | `createWebViewWith`, odkaz jde do systémového prohlížeče | odkaz je **mrtvý** |
| `getUserMedia` | 2 | `WKUIDelegate`, viz oddíl výš | mikrofon **nezačne** nahrávat |

Počty jsou změřené nad sestaveným `index.html` 26. srpna a měří je
`nasucho.py`, oddíl "Appka proti obalu": brána porovná appku s obalem,
takže příští takové místo se najde tady, ne na Macu.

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

## Až přijde řada na iPhone

Tři změny v nastavení projektu a jedna v cíli:

| Kde | Z | Na |
| --- | --- | --- |
| projekt, `SDKROOT` | `macosx` | `auto` |
| projekt, `SUPPORTED_PLATFORMS` | `macosx` | `"iphoneos iphonesimulator macosx"` |
| cíl, `SUPPORTED_PLATFORMS` | `macosx` | `"iphoneos iphonesimulator macosx"` |
| cíl, `TARGETED_DEVICE_FAMILY` | není | `"1,2"` |

K tomu se pro telefon musí podepisovat doopravdy: `CODE_SIGN_STYLE` zpátky
na `Automatic` a v `Signing and Capabilities` vybrat u `Team` svoje Apple
ID. Ad hoc podpis `"-"` platí jen na Macu, do telefonu s ním appka nepůjde.

Kód obalu měnit nebude potřeba: `PapayaiApp.swift` staví pro obojí z jedné
větve, na iOS přes `UIViewRepresentable`, na macOS přes
`NSViewRepresentable`. Mac Catalyst zůstává vědomě vypnutý, appka na Macu
běží nativně, ne jako přenesený iPad.

**S bezplatným Apple ID vydrží aplikace v telefonu sedm dní**, pak přestane
jít spustit a musí se z Xcode nasadit znovu. Placený vývojářský účet za 99
dolarů ročně to protáhne na rok. Je to omezení Applu, ne téhle appky.
Telefon navíc musí při prvním spuštění důvěřovat vývojáři: Nastavení,
Obecné, VPN a správa zařízení, tam potvrdit svůj profil.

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
appce je 62 zmínek o obojím (42 `localStorage` a 20 IndexedDB, změřeno
26. srpna; do té doby tu stálo 28), takže by z ní ve `file://` byl
přístroj, který si nic nepamatuje. Vlastní schéma má původ normální, takže
data přežijí zavření aplikace.

Service worker se na vlastním schématu nezaregistruje, protože WebKit ho
pouští jen na `https` a na `localhost`. Nevadí to: soubor je přibalený
v aplikaci, takže offline funguje bez něj.

## Cesta bez Xcode, když ti stačí ikona na ploše

Appka je plnohodnotná PWA. Otevři nasazenou adresu v prohlížeči a přidej ji
na plochu. Dostaneš ikonu, celou obrazovku bez adresního řádku a offline
provoz, bez Xcode a bez vývojářského účtu. Xcode potřebuješ jedině tehdy,
když chceš appku jako nativní okno na Macu, nebo se chystáš na App Store.

## Co se v tomhle projektu neověřilo

**Obal neví o obrazovkách a vědět nemá.** Appka má 32 obrazovek, změřeno
26. srpna nad sestaveným souborem, a mezi nimi tři nové kolem
LAutomation (Automation, Accounts, Replies). Všechny leží v jediném
`index.html`, takže obal na nové obrazovky nesahá: podává pořád jeden
soubor. Rozejít se s appkou může jen v tom, co si stránka říká systému,
a to měří `nasucho.py`.

**Čtení z LAutomation z vlastního schématu se neověřilo.** Moduly
Automation čtou cizí Supabase RESTem, tedy dotaz z původu `papayai://`
na `https://`. Serveru na to musí stačit jeho CORS; z Linuxu se to
vyzkoušet nedá, protože WKWebView tady není. Kdyby se moduly v obalu
tvářily jako bez sítě a v prohlížeči jely, hledej to tady. Zápis to
nezmění: modul čte, jen SELECT.

**Nikdy to nebylo zkompilované.** Vzniklo to na Linuxu, kde Xcode ani macOS
SDK není. Struktura projektu je strojově zkontrolovaná, tedy že každý
objekt je definovaný, nic neodkazuje do prázdna a závorky sedí, ale jestli
build projde napoprvé, se z Linuxu zjistit nedá. Když se něco zadrhne,
napiš, co Xcode vypsal; většina prvních chyb v takhle malém projektu je
jeden řádek v nastavení.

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
