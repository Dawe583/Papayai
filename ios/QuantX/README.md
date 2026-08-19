# QuantX pro iPhone, obal kolem sestavené appky

Tenhle projekt nedělá nic než to, že podá hotový `index.html` do WKWebView
a přibalí ho do aplikace. Žádná logika, žádné vlastní obrazovky. Kdo chce
appku měnit, mění `preview/`, ne tuhle složku.

Je to jiná věc než `ios/EtalonUI`. Ten balíček je nativní přepis designu do
SwiftUI a je to dlouhá cesta. Tohle je krátká cesta k appce v telefonu.

## Co je potřeba

Mac s Xcodem 15 nebo novějším. Cíl je iOS 17.

## Jak to spustit

1. `python3 preview/build.py` v kořeni repozitáře, ať je `index.html` čerstvý.
2. Poklepat na `ios/QuantX/QuantX.xcodeproj`.
3. Vlevo nahoře vybrat cíl: iPhone simulátor, nebo připojený telefon.
4. `Signing and Capabilities`, u `Team` vybrat svůj Apple ID. Xcode si sám
   vyrobí podpisový profil. Identifikátor `tech.dsak.quantx` klidně změň,
   když ho máš obsazený.
5. `Cmd R`.

Kopírování `index.html` do aplikace řeší první krok buildu, skript
`pripravit.sh`. Do telefonu se tedy nikdy nedostane starší sestavení, než
jaké leží v repozitáři, a ručně se na to nedá zapomenout.

## Na co si dát pozor

**S bezplatným Apple ID vydrží aplikace v telefonu sedm dní**, pak přestane
jít spustit a musí se z Xcode nasadit znovu. Placený vývojářský účet za 99
dolarů ročně to protáhne na rok. Je to omezení Applu, ne téhle appky.

**Telefon musí při prvním spuštění důvěřovat vývojáři.** Nastavení, Obecné,
VPN a správa zařízení, tam potvrdit svůj profil. Bez toho iOS aplikaci
nespustí a napíše jen, že jí nedůvěřuje.

**Složka `QuantX/Web/` se negeneruje do repozitáře.** Vyrábí ji
`pripravit.sh` při každém buildu, protože přibalit půldruhého megabajtu
sestaveného souboru podruhé do gitu nemá smysl.

## Proč vlastní schéma quantx:// a ne file://

Stránka načtená z `file://` dostane ve WebKitu neprůhledný původ a s ním
zakázané `localStorage` i IndexedDB. QuantX na obojím stojí, v sestavené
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
App`, jméno QuantX, rozhraní SwiftUI, pak do něj přetáhnout
`QuantXApp.swift` a složku `Web` a smazat vygenerovaný `ContentView.swift`.
