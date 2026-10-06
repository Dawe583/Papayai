# Spec: apple-hig-visual-redesign

## Stav

Majitel schválil směr A, paletu Graphite & Marigold a ikonový styl A, Precision outline, dne 4. října 2026. Specifikace je schválena a implementace je povolena. Rozsah realizace tvoří Apple HIG redesign podle aktuálních podkladů v `docs/apple-plans/` a této specifikace. Schválená barevná a ikonová rozhodnutí jsou zaznamenána v D60 (`docs/rebuild/decisions.md:1681-1700`).

## Cíl

Navrhnout a poté ověřeně provést jednotný vizuální redesign všech zaregistrovaných obrazovek Papayai a vytahovacích ploch. Design vychází z relevantních Apple Human Interface Guidelines, ale zůstává vhodný pro sdílenou statickou PWA a existující iOS obal. Apple HIG je návrhová směrnice, ne pevná předloha ani tvrzení o certifikaci.

Cílem je dát pracovním obrazovkám jasnou hierarchii, užitečné a moderní ovládací prvky, společnou SVG sadu ikon a kontrastní denní i noční vzhled. Nejde o nové obchodní funkce ani o změnu datového modelu.

## Produktový a technický rámec

- Papayai je osobní pracovní nástroj jako statická PWA. Provozní data jsou v Supabase; offline je pouze obal aplikace (`README.md:3-15`). iOS větev předává sestavené HTML do WKWebView (`ios/Papayai/README.md:1-5`).
- Zdroj UI je v `preview/`; sestavení vytváří `index.html`, galerii a `sw.js`. Výstupy se ručně neupravují (`preview/build.py:2179-2215`).
- Kód registruje 39 pohledů v `OBRAZOVKY` (`preview/build.py:144-231`) a 2 vytahovací plochy v `PLACHTY` (`preview/build.py:368-371`). Detail zakázky navíc hostí šablonu plochy `faktura`, kterou otevírá existující cesta `plachta()` (`preview/screens/05-zakazka.html:577`, `preview/moduly/20-penize.js:1527-1546`). Rozsah redesignu je proto 39 pohledů a všechny 3 živé plochy, včetně jejich stavů a podporovaných šířek.
- UI zůstává anglické (`docs/21-slovnik.md:3-5`) a builder vypisuje `lang="en"` (`preview/build.py:1633`). Kód a komentáře zůstávají v češtině podle konvencí repozitáře.
- Navigaci a překreslení vlastní rám v `preview/app.js`; moduly zůstávají zdrojem obsahu obrazovek (`preview/app.js:1159-1164`, `:1303-1322`, `preview/build.py:842-855`).
- Zachovat stávající materiálovou hierarchii a role `--mat-*`. D55 říká, že materiály, reliéf a zaoblení zůstávají; mění se barvy pod nimi (`docs/rebuild/decisions.md:1468-1476`).
- Zachovat datový kontrakt. Obchodní data se neukládají do nového lokálního úložiště a zápisy zůstávají na existující cestě `zmen()` (`preview/data.js:610-651`, `:1509`, `:1534-1535`).

## Schválený vizuální směr

### Rozložení

Směr A je adaptivní pracovní prostor. Desktop používá trvalou navigaci, panel nástrojů a obsahové plochy; úzký displej používá přiměřeně kompaktní navigaci. Hierarchie je bohatší a účelná, nikoli náhodně hustší. Každá akce má jasnou prioritu a každá plocha ponechává čitelné skupiny obsahu.

Výsledné rozložení vychází z existujících pohledů a plachet, ne z nového routeru ani paralelního datového UI (`preview/app.js:1159-1164`, `preview/build.py:144-231`, `:368-371`).

### Paleta Graphite & Marigold

Jde o vlastní paletu Papayai, ne o sadu barev od Apple. Následující hodnoty jsou schválené vizuální jádro. Tokeny pro materiály, stavy, grafy, rámečky a vybrané plochy se odvodí a změří v kontextu skutečného UI.

| Role | Den | Noc |
| --- | --- | --- |
| Stránka | `#F5F3EC` | `#171713` |
| Panel | `#FFFDF6` | `#25241D` |
| Hlavní text | `#22211A` | `#F5F2E8` |
| Sekundární text | `#555349` | `#D0CCB8` |
| Akcentový text | `#624400` | `#F1CC59` |
| Akcentová výplň | `#6C4E00` | `#F1CC59` |
| Text na primárním tlačítku | `#FFFFFF` | `#231E0C` |
| Fokusový obrys | `#6C4E00` | `#F1CC59` |
| Ohraničení | `#D5D1C3` | `#514E42` |
| Vybraná plocha | `#EEE8D8` | `#37321E` |

Reprezentativní poměry kontrastu, vypočtené podle relativní luminance WCAG:

| Kombinace | Den | Noc |
| --- | ---: | ---: |
| Hlavní text na stránce | 14.54:1 | 16.05:1 |
| Hlavní text na panelu | 15.87:1 | 13.90:1 |
| Sekundární text na panelu | 7.59:1 | 9.65:1 |
| Akcentový text na stránce / panelu / vybrané ploše | 8.06 / 8.79 / 7.32:1 | 11.57 / 10.03 / 8.26:1 |
| Text primárního tlačítka na akcentové výplni | 7.70:1 | 10.71:1 |
| Fokusový obrys na stránce | 6.93:1 | 11.57:1 |

Apple HIG stanovuje nejméně 4.5:1 pro text a doporučuje mířit na 7:1, zejména u malého textu. Tyto hodnoty jsou kontrolní body palety, nikoli výsledek auditu všech stavů. Fokus musí mít nejméně 3:1 vůči sousedním plochám. Implementace musí změřit skutečný vykreslený kontrast nad povrchy, materiály, překryvy, ovládacími prvky a oběma kůžemi (`preview/neu.css:42-68`, `preview/etalon.css:580`, `:597`, `preview/check.js:700-768`, `:1120-1124`).

Stavy mají samostatné sémantické barvy a viditelný text i tvar, nikdy ne pouze barvu. Navržené dvojice pro stavové značky jsou: upozornění `#674800` na `#FFF2D3` (7.55:1) a `#F4CA79` na `#423415` (7.83:1); úspěch `#205A35` na `#E8F4EB` (7.21:1) a `#A7E2B7` na `#203729` (8.66:1); chyba `#8A2D2D` na `#FBE9E8` (7.19:1) a `#F2A1A1` na `#432020` (7.09:1). Jsou to navržené dvojice; každou je nutné ověřit při implementaci, včetně stavu pod materiálem. Grafy používají vlastní paletu datových řad a rozlišují data také tvarem, vzorkem nebo popiskem.

### Ikony Precision outline

Majitel zvolil variantu A. Základem je jedna ucelená obrysová rodina na mřížce 24, se sjednocenou váhou, optickým zarovnáním a střídmou barvou. Vybraná navigace má jednoznačný marker. Jemná výplň se použije jen tehdy, když rozlišuje stav, ne jako dekorace každé položky. Textový popisek zůstává u navigace a akcí; stavový symbol doplňuje slovní stav.

`preview/ikony.js` už v běhu sjednocuje základní geometrii podporovaných obrysových ikon: mřížku 24, tah 2 a kulatá spojení. Neznamená to, že jsou všechny viditelné ikony hotové nebo pokryté; plán musí provést úplný soupis. Kód je sestaven do aplikace (`preview/build.py:1560`, `:2042`). Cesty jsou z Lucide s licencí ISC a zdroj výslovně zakazuje kopírovat Apple SF Symbols (`preview/ikony.js:1-22`, `:114-119`). Sadu lze doplnit vlastními nebo licenčně vhodnými SVG. Ikony, které samy ovládají akci, dostanou přístupný název a stav.

### Ovládací prvky a grafy

- Používat existující součástky a interakční kontrakty místo druhé komponentové vrstvy (`preview/soucastky.js:4-17`, `:34-45`).
- Navigace, tlačítka, hledání, seznamy, filtry, stavy a vytahovací plochy se sjednotí typografií, rozestupy, fokusem a vybranou barvou. Primární akce je rozlišitelná; vedlejší akce nepředstírá stejnou důležitost.
- Apple HIG uvádí nejméně 44 x 44 pt pro iOS a iPadOS. Projektový základ pro web je 44 x 44 CSS px; skutečný cíl se ověří v Safari a při zvětšení textu. Cíle se nesnižují jen proto, aby se obsah vešel.
- Ponechat vlastní SVG vykreslování grafů. Swift Charts je nativní SwiftUI a není vhodné nahradit jím sdílenou PWA (`preview/kresba.js:1-11`, `preview/build.py:1473-1477`).
- Každý informační graf má název, jednotky, vysvětlené osy, čitelné popisky, krátké textové shrnutí a dostupnou textovou alternativu dat. Barevný odstín sám neoznačuje řadu ani stav. Hodnoty v návrhu jsou schematické; do aplikace se nevkládají vymyšlená obchodní data (`preview/data.js:26`, `preview/projdi.js:250`, `:278-280`).

## Použití Apple HIG

HIG se použije tam, kde se pravidlo vztahuje na rozhraní PWA nebo na stejný obsah v iOS WKWebView. Nativní UIKit, SwiftUI, Swift Charts a platformní API se nepřebírají do sdíleného HTML/JS. Systémové povrchy Apple se neklonují pixel po pixelu. Přenese se záměr, přístupnost a konzistence s ohledem na webový vstup, dotyk i klávesnici.

| Oblast HIG | Závěr pro Papayai |
| --- | --- |
| Color a Dark Mode | Vlastní páry pro den a noc, zvýšený kontrast, kontrola skutečně složeného materiálu a žádné stavy odlišené jen barvou. |
| Icons a SF Symbols | Jedna rozpoznatelná SVG rodina, přístupné názvy, respektování licence, žádné exportované SF Symbols v PWA. |
| Navigation, Sidebars, Tab Bars a Toolbars | Adaptivní hierarchie, stále označené aktuální místo, krátké popisky, ovladatelnost dotykem i klávesnicí. |
| Buttons, Menus, Search a Forms | Sémantické ovládání, jasný popisek, viditelný fokus, správná velikost cíle a žádná skrytá destruktivní gesta. |
| Lists and Tables | Stabilní zarovnání, čitelné řádky, žádné ztracené popisky při zmenšení okna nebo zvětšení textu. |
| Charts a Charting Data | Popisky, jednotky, shrnutí, dostupná data a více než barevné rozlišení řad. |
| Materials | Materiál jen na místech, která vrstvu potřebují; ověřit čitelnost a neprůhlednou alternativu. |
| Typography | Jasná hierarchie, čitelné velikosti, bez ořezání při zvětšení textu a bez pevné výšky textových ovladačů. |
| Accessibility a Motion | VoiceOver popisy, klávesový fokus a pořadí, kontrast, zvětšení textu a respektování Reduce Motion, kde jej systém vystavuje. |
| Ikona aplikace a plocha PWA | Zachovat stávající identitu. Změna loga nebo ikony PWA není schválena touto volbou ikon v rozhraní a vyžaduje samostatný souhlas. |

Před implementačním plánem vznikne úplná matice aktuálních oficiálních HIG stránek: každá stránka se přiřadí k obrazovce, součástce nebo ověření, anebo dostane důvod, proč se na PWA/iOS obal nevztahuje. Uvedená matice je začátek, ne povolení vynechat další relevantní pokyny.

## Rozsah a hranice

### Zahrnuto

- Všechny pohledy v `OBRAZOVKY`, vytahovací plochy v `PLACHTY`, jejich prázdné, chybové, aktivní a vybrané stavy.
- Denní a noční paleta, zvýšený kontrast, rozložení telefonu i desktopu, typografie, součástky, ikony, grafy a materiály.
- Sjednocení existujících součástek a odstranění barevných zápisů, které obcházejí tokeny. D55 zaznamenává přes 740 pevných hex hodnot v jedenácti souborech; změna samotných tokenů by proto nepřebarvila celý produkt (`docs/rebuild/decisions.md:1472-1476`).
- Galerie a vizuální testy jako důkaz, že zdrojové fragmenty zůstaly konzistentní (`preview/build.py:2213-2215`).

### Mimo rozsah

- Změna Supabase schématu, přihlašování, datového toku, obchodní logiky nebo ukládání reálných dat.
- Změna obchodního obsahu, přidávání vymyšlených údajů nebo přepis identity produktu.
- Vložení nového runtime frameworku, NPM závislosti, SwiftUI komponent nebo Apple systémových obrázků do sdílené PWA. V kořenovém `package.json` je jedinou závislostí Playwright pro testy (`package.json:24-26`).
- Změna loga a ikony PWA bez samostatného souhlasu majitele.
- Produkční migrace, tajné klíče, nasazení a iOS podepisování bez samostatného povolení.

## Akceptační podmínky

1. Každá položka HIG matice je implementována, otestována, nebo označena N/A s technickým důvodem.
2. Všechny registrované obrazovky a plochy používají jeden smysluplný barevný a ikonový jazyk v denní i noční kůži. Žádný modul si nesmí vytvořit vlastní náhodnou paletu.
3. Všechny textové kombinace splní nejméně 4.5:1; u malého vlastního textu se míří na 7:1. Podstatné netextové ovládací a stavové rozdíly splní nejméně 3:1. Fokus zůstane viditelný.
4. Klíčové interakce jsou dostupné dotykem, myší i klávesnicí. Popisky a stavy zůstanou dostupné čtečce obrazovky; zvětšený text neořeže obsah.
5. Grafy mají textovou alternativu a stav ani řada nejsou kódovány pouze barvou. Testovací data neobsahují osobní ani vymyšlená obchodní data.
6. Sestavení a galerie vznikají jen z `preview/`; pracovní sestavení je izolované přes `PAPAYAI_OUT` (`preview/build.py:2179-2215`).
7. Žádné povolené pravidlo ani rohatka se nesníží. Dokončení aplikační vlny vyžaduje dva úspěšné plné běhy manifestu nad stejným sestavením bez `*_ZNOVU`, podle `tasks/cil-apple.md:73-74`.
8. Když existující nebo externí brána zůstane červená, uvede se konkrétní důkaz a rozhodnutí vlastníka, které chybí. Brána se neoznačí jako splněná a její limit se neupraví.
9. Obchodní zápisy zůstanou na existující cestě `zmen()` a v Supabase; redesign nevytváří druhou kopii dat (`preview/data.js:1509`, `:1534-1535`).

## Ověřovací plán pro navazující implementační plán

- Nejprve zaznamenat současný stav pracovního stromu a přesný stav všech bran. Předchozí změny nepatří do redesign commitu bez prokázaného důvodu.
- Sestavit matici: každý zaregistrovaný pohled, vytahovací plocha, relevantní fragment, modul, vlastník souboru, HIG pravidlo a brána.
- Změřit kontrast tokenů i složených pixelů pod materiálem v obou vzhledech; otestovat stavy, fokus, grafy a zvýšený kontrast.
- Ověřit obrazovky v Chromium a Safari/WebKitu, telefon i desktop, klávesnici, VoiceOver, zvětšení textu, reduced motion a neprůhlednou alternativu pro materiál.
- Pouštět sestavení a brány postupně pod existujícím zámkem. Použít `PAPAYAI_OUT` a podle brány odpovídající izolovaný výstup; nepouštět souběžně nedeterministické brány.
- Provádět malé vlny po skupinách obrazovek. Před dokončením každé vlny porovnat výsledek se schválenou referencí a relevantními branami.
- Vytvořit oddělený přehled všech položek `docs/apple-plans/` a `tasks/todo.md`. Bezpečné a ověřitelné práce provést; položky závislé na vlastníkovi, produkci nebo přístupech ponechat blokované s jasným důvodem.

## Oficiální zdroje Apple

- [Human Interface Guidelines: Color](https://developer.apple.com/design/human-interface-guidelines/color)
- [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)
- [Icons](https://developer.apple.com/design/human-interface-guidelines/icons)
- [SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)
- [Tab Bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)
- [Lists and Tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)
- [Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- [Charting Data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Motion](https://developer.apple.com/design/human-interface-guidelines/motion)
- [Components](https://developer.apple.com/design/human-interface-guidelines/components)
- [Search Fields](https://developer.apple.com/design/human-interface-guidelines/search-fields)
- [Text Fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)
- [Menus](https://developer.apple.com/design/human-interface-guidelines/menus)
- [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- [App Icons](https://developer.apple.com/design/human-interface-guidelines/app-icons)
