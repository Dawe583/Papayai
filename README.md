# Ponk

Návrh osobní iOS aplikace pro Davida Saka. Zatím jen koncept, žádný kód.

Ponk je osobní přístroj: jedno místo, kde jsou zakázky, čas, peníze, klienti,
poznámky a provoz věcí, které mám nasazené. Není to produkt na prodej, není to
tým, není to účetnictví. Je to panel, na který se podívám a za tři vteřiny vím,
jak na tom jsem.

Vizuálně jde o skeuomorfismus v čisté černobílé: broušený kov, bílý smalt,
gravírované popisky, sklo, knoflíky a páčky. Hloubka vzniká jen ze světla, ne
z barvy. Jedno světlo vlevo nahoře, stejné v celé aplikaci, a to světlo se hýbe
podle náklonu telefonu.

Ovládá se **lištou** dole a **medailonem s logem** uprostřed ní. Stisk otevře
hlavní nabídku, podržení spustí zápis, otočení přeskakuje mezi moduly,
a dokud běží stopky, prstenec medailonu se pomalu otáčí.

Rozvržení stojí na vzduchu, ne na kartách. Displej je čelní panel přístroje
a obsah leží přímo na něm. Na obrazovce je nejvýš jeden vystouplý předmět,
zbytek jsou mezery, rytá typografie a vlasové linky.

## Co si přečíst

| Soubor | Obsah |
| --- | --- |
| [docs/01-koncept.md](docs/01-koncept.md) | Proč appka existuje, pro koho, jaké má zásady, mapa modulů |
| [docs/02-moduly.md](docs/02-moduly.md) | Detailní rozpis: co která obrazovka umí, funkce po funkci |
| [docs/03-design.md](docs/03-design.md) | Design systém: vzduch, černobílá hloubka, materiály, pohyb, přístupnost |
| [docs/04-plan.md](docs/04-plan.md) | Technické řešení, fáze, rozsah MVP, co appka dělat nebude |
| [preview/index.html](preview/index.html) | Vizuální náhled všech obrazovek v prohlížeči |
| [ios/README.md](ios/README.md) | Základ balíčku PonkUI ve SwiftUI |

Náhled otevřeš takhle:

```
open preview/index.html
```

## Jak se náhled skládá

`preview/index.html` je složený soubor, needituje se ručně. Zdroje jsou:

| Cesta | Co to je |
| --- | --- |
| `preview/ponk.css` | Design systém. Tokeny, typografie, komponenty, oba skiny. Jediný zdroj pravdy. |
| `preview/screens/*.html` | Jedna obrazovka na soubor, jen fragment s `.phone` a `.screen`. |
| `preview/dev.js` | Vývojová smyčka. Vykreslí jednu obrazovku, změří přetečení a vzdušnost, uloží snímky Den a Noc. |
| `preview/build.py` | Složí `index.html` ze systému a všech fragmentů. |

```
node preview/dev.js preview/screens/05-zakazka.html   # jedna obrazovka a její kontrola
python3 preview/build.py                              # složí celý náhled
```

`dev.js` hlídá čtyři věci: obsah nesmí přetéct, nad lištou musí zůstat aspoň
24 bodů místa, vystouplé předměty smí zabírat nejvýš 18 procent plochy, a v
konzoli nesmí být chyba. Rozpočet vystouplých ploch je způsob, jak měřit
vzdušnost číslem místo dohadování.

## Stav

Fáze návrhu. Nakresleno je 13 obrazovek MVP, design systém stojí, kód ve
SwiftUI je zatím jen základ komponent. Jméno Ponk je pracovní. Otevřené otázky
jsou na konci souboru `docs/01-koncept.md`.
