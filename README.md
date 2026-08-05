# Etalon

Osobní přístroj pro sólo práci. Jedno místo, kde jsou zakázky, čas, peníze,
klienti, poznámky a provoz věcí, které mám nasazené. Není to produkt na prodej,
není to tým, není to účetnictví. Je to panel, na který se podívám a za tři
vteřiny vím, jak na tom jsem.

Cílem je nativní iOS aplikace. **Zatím to běží jako web appka**, aby se dalo
proklikat na skutečném telefonu dřív, než vznikne první řádek Swiftu.

## Co je v repozitáři

| Adresa | Co to je |
| --- | --- |
| `/` | Etalon jako web appka. Průchozí, na celý displej, dá se přidat na plochu telefonu a funguje offline. |
| `/nahled` | Galerie všech obrazovek v rámečcích telefonu, na jednu stránku, s katalogem komponent. |

Lokálně stačí otevřít soubor, oba výstupy jsou samonosné:

```
open index.html
open nahled/index.html
```

## Design

Skeuomorfismus v čisté černobílé: broušený kov, bílý smalt, gravírované
popisky, sklo, knoflíky a páčky. Hloubka vzniká jen ze světla, ne z barvy.
Jedno světlo vlevo nahoře, stejné v celé aplikaci, a v nativní verzi se to
světlo bude hýbat podle náklonu telefonu.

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
| Sloty v liště | Zakázky, Čas, Kasa, Zápis |

Dokud běží stopky, prstenec medailonu se pomalu otáčí.

## Dokumentace

| Soubor | Obsah |
| --- | --- |
| [docs/01-koncept.md](docs/01-koncept.md) | Proč appka existuje, pro koho, jaké má zásady, mapa modulů |
| [docs/02-moduly.md](docs/02-moduly.md) | Detailní rozpis: co která obrazovka umí, funkce po funkci |
| [docs/03-design.md](docs/03-design.md) | Design systém: vzduch, černobílá hloubka, materiály, pohyb, přístupnost |
| [docs/04-plan.md](docs/04-plan.md) | Technické řešení, fáze, rozsah MVP, co appka dělat nebude |
| [ios/README.md](ios/README.md) | Základ balíčku EtalonUI ve SwiftUI |

## Jak se to skládá

`index.html` i `nahled/index.html` jsou složené soubory, needitují se ručně.
Zdroje jsou:

| Cesta | Co to je |
| --- | --- |
| `preview/etalon.css` | Design systém. Tokeny, typografie, komponenty, oba skiny. Jediný zdroj pravdy. |
| `preview/screens/*.html` | Jedna obrazovka na soubor, jen fragment s `.phone` a `.screen`. |
| `preview/app.css` a `preview/app.js` | Co z obrazovek dělá appku: celá plocha, přepínání, gesta. |
| `preview/build.py` | Složí oba výstupy. |
| `preview/dev.js` | Vývojová smyčka. Vykreslí jednu obrazovku, změří ji, uloží snímky Den a Noc. |
| `preview/check.js` | Projede celou galerii, změří kontrast, uloží snímky po sekcích. |
| `preview/icons.js` | Vygeneruje ikony appky z loga. |

```
node preview/dev.js preview/screens/05-zakazka.html   # jedna obrazovka a její kontrola
python3 preview/build.py                              # složí appku i galerii
node preview/check.js                                 # kontrola všeho najednou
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

Nakresleno je 13 obrazovek MVP, design systém stojí, web appka je průchozí.
Kód ve SwiftUI je zatím jen základ komponent a nikdo ho nezkompiloval.
Jméno Etalon je pracovní. Otevřené otázky jsou na konci souboru
`docs/01-koncept.md`.
