# Papayai pro iPhone a pro Mac, obal kolem sestavené appky

Tenhle projekt nedělá nic než to, že podá hotový `index.html` do WKWebView
a přibalí ho do aplikace. Žádná logika, žádné vlastní obrazovky. Kdo chce
appku měnit, mění `preview/`, ne tuhle složku.

Je to jiná věc než `ios/EtalonUI`. Ten balíček je nativní přepis designu do
SwiftUI a je to dlouhá cesta. Tohle je krátká cesta k appce v telefonu.

## Co je potřeba

Mac s Xcodem 15 nebo novějším. Cíle jsou iOS 17 a macOS 14.

**Jeden cíl staví pro obojí.** Na iOS se WKWebView zabalí do
`UIViewRepresentable`, na macOS do `NSViewRepresentable`, jinak je kód
společný, protože WebKit je na obou stejný. V nastavení projektu to drží
`SDKROOT = auto` a `SUPPORTED_PLATFORMS = "iphoneos iphonesimulator macosx"`.
Mac Catalyst je vědomě vypnutý: appka na Macu běží nativně, ne jako
přenesený iPad.

Na Macu to má smysl i věcný. Nová kompozice má na širokém okně **dvě
dráhy**, čelo 564 bodů na hlavní čtení a bok 270 na kontext, a ty se na
telefonu nikdy neukážou. Okno se proto otevírá na 1440 na 900 bodů, což
je nejmenší šířka, kde je stůl celý vidět, a menší než 900 ho nepustí.

## Jak to spustit

1. `python3 preview/build.py` v kořeni repozitáře, ať je `index.html` čerstvý.
2. Poklepat na `ios/Papayai/Papayai.xcodeproj`.
3. Vlevo nahoře vybrat cíl: **My Mac** pro Mac, nebo iPhone simulátor,
   nebo připojený telefon. Tentýž cíl Papayai staví pro všechno.
4. `Signing and Capabilities`, u `Team` vybrat svůj Apple ID. Xcode si sám
   vyrobí podpisový profil. Identifikátor `tech.dsak.papayai` klidně změň,
   když ho máš obsazený.
5. `Cmd R`.

Kopírování `index.html` do aplikace řeší poslední krok buildu, skript
`pripravit.sh`. Do telefonu se tedy nikdy nedostane starší sestavení, než
jaké leží v repozitáři, a ručně se na to nedá zapomenout.

Skript zapisuje **rovnou do sestaveného balíčku**, ne do zdrojů. Xcode má
od verze 15 zapnuté User Script Sandboxing a build, který si přepisuje
vlastní zdroje, odmítne. Odmítá to právem: takový build není
reprodukovatelný, protože při druhém spuštění pracuje s jiným vstupem než
při prvním. Fáze má proto deklarované, co čte (`pripravit.sh` a
`index.html` v kořeni) a co vyrábí (`Web/index.html` v balíčku), a běží
až za kopírováním zdrojů, aby měla kam psát.

Kdyby build i tak padal na `deny(1) file-read-data`, je to nouzová páka:
v nastavení targetu přepnout `ENABLE_USER_SCRIPT_SANDBOXING` na `NO`.
Je to ústupek, ne oprava, tak si k tomu poznamenej proč.

## Na co si dát pozor

**S bezplatným Apple ID vydrží aplikace v telefonu sedm dní**, pak přestane
jít spustit a musí se z Xcode nasadit znovu. Placený vývojářský účet za 99
dolarů ročně to protáhne na rok. Je to omezení Applu, ne téhle appky.

**Telefon musí při prvním spuštění důvěřovat vývojáři.** Nastavení, Obecné,
VPN a správa zařízení, tam potvrdit svůj profil. Bez toho iOS aplikaci
nespustí a napíše jen, že jí nedůvěřuje.

**Složka `Papayai/Web/` v projektu není a nemá být.** Sestavená appka jde
do balíčku rovnou při buildu, do gitu nepatří a mezi zdroji projektu taky
ne. Když skript spustíš ručně mimo Xcode, složku si vyrobí vedle projektu,
aby sis výsledek mohl prohlédnout, ale build ji nepoužívá.

**Odkaz z mailu sem nedosáhne.** V tomhle obalu běží appka na schématu
`papayai://`, kam odkaz z mailu nedosáhne vůbec: mail otevře Safari a to
o schématu `papayai://` neví. Týká se to obnovy hesla i potvrzení účtu,
tedy obojího, co Supabase posílá odkazem. **Heslo se proto musí nastavit
dřív, v prohlížeči nad nasazenou adresou, nebo z dashboardu Supabase**,
a teprve pak se jím v obalu přihlásit. Appka sama odkaz zpracovat umí
(`preview/ucet.js` čte token z fragmentu adresy), jenže se k ní tady
nedostane. Je to vlastnost vlastního schématu, ne vada appky, a odpadne
to samo v cestě přes PWA níž, protože ta běží na `https`.

## Proč vlastní schéma papayai:// a ne file://

Stránka načtená z `file://` dostane ve WebKitu neprůhledný původ a s ním
zakázané `localStorage` i IndexedDB. Papayai na obojím stojí, v sestavené
appce je 28 míst, která na ně sahají, takže by z ní ve `file://` byl
přístroj, který si nic nepamatuje. Vlastní schéma má původ normální, takže
data přežijí zavření aplikace.

Service worker se na vlastním schématu nezaregistruje, protože WebKit ho
pouští jen na `https` a na `localhost`. Nevadí to: soubor je přibalený
v aplikaci, takže offline funguje bez něj.

## Cesta bez Xcode, když ti stačí ikona na ploše

Appka je plnohodnotná PWA. Otevři nasazenou adresu v Safari, dej Sdílet
a Přidat na plochu. Dostaneš ikonu, celou obrazovku bez adresního řádku
a offline provoz, bez Macu, bez Xcode a bez vývojářského účtu. Nevyprší to
po sedmi dnech. Xcode potřebuješ jedině tehdy, když chceš appku podepsanou
jako nativní, nebo se chystáš na App Store.

## Co se v tomhle projektu neověřilo

**Nikdy to nebylo zkompilované.** Vzniklo to na Linuxu, kde Xcode ani iOS
SDK není. Struktura projektu je strojově zkontrolovaná, tedy že všech 21
objektů je definovaných, nic neodkazuje do prázdna a závorky sedí, ale
jestli build projde napoprvé, se z Linuxu zjistit nedá. Kdyby Xcode
projekt odmítl otevřít, jde to obejít za pět minut: `File, New, Project,
App`, jméno Papayai, rozhraní SwiftUI, pak do něj přetáhnout
`PapayaiApp.swift` a smazat vygenerovaný `ContentView.swift`. Pak přidat
build fázi `New Run Script Phase`, dát ji úplně dolů, do těla napsat
`set -euo pipefail` a na další řádek `"$SRCROOT/pripravit.sh"`, a doplnit
jí vstupy `$(SRCROOT)/pripravit.sh` a `$(SRCROOT)/../../index.html`
a výstup `$(TARGET_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)/Web/index.html`.
