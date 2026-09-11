# Apple principy pro Papayai

Zdroj reference je veřejný [Apple DESIGN.md](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/apple/DESIGN.md)
z repozitáře VoltAgent/awesome-design-md. Je to rozbor webu Apple, ne
obecná specifikace iOS a ne náhrada Human Interface Guidelines.

Papayai je pracovní konzole nad vlastními daty. Nemá produktové fotografie
ani marketingové hero sekce. Z reference proto přebírá pravidla, která
zlepšují čitelnost a ovládání pracovního nástroje. Kde se reference střetne
s identitou konzole nebo s pevnou geometrií z `docs/03-design.md`, má přednost
Papayai. Tohle rozlišení je součást specifikace, ne volná výjimka.

## Co platí bez výjimky

1. Rozhraní ustupuje obsahu. Na obrazovce vládne jedna hodnota nebo jeden
   pracovní úkol. Ostatní sazba je tišší a nesoutěží s ním.
2. Interaktivní stav nese jeden akcent. V konzoli je akcent inkoust kůže,
   ne druhá dekorativní barva. Stav nesmí stát jen na barvě.
3. Strukturální rozvržení stojí na osmi bodech. Běžné mezery jsou 8, 16,
   24, 40, 48 a 72 bodů. Jemnější hodnoty patří jen optické korekci.
4. Každý dotykový cíl má nejméně 44 x 44 bodů. Papayai u hlavních ovladačů
   drží 48 bodů.
5. Klávesové zaostření je vždy viditelné dvoubodovým prstencem. Zvýšený
   kontrast a vynucené barvy musí zachovat hranici ovladače.
6. Velké nadpisy mají těsnější prostrkání, běžný text klidný proklad a
   žádný textový stín. Space Grotesk se nemění, protože je součást identity.
7. Telefon a stůl používají tutéž součástku. Mění se počet sloupců, pořadí
   a zalomení, ne velikost písma, povrch, rádius ani velikost grafického bodu.
8. Navigace na telefonu zkolabuje na pět hlavních cest a prostřední spouštěč.
   Na stole se rozbalí do úplné konzole. Žádná důležitá cesta nezmizí.
9. Najetí myší existuje jen pod `(hover: hover) and (pointer: fine)`.
   Stisk i klávesnice dávají vlastní okamžitou odezvu.
10. Pohyb potvrzuje akci nebo změnu stavu. Nezakrývá obsah a neběží jako
    dekorace bez informačního účelu. Snížený pohyb zachová konečný stav.
11. PWA respektuje bezpečné okraje displeje, tmavý `color-scheme`, velikost
    polí bez iOS zoomu a setrvačné rolování dlouhých vodorovných pásů.
12. Barvy, mezery, stíny a rádiusy se berou z tokenů. Nová součástka nesmí
    přinést osamocený hex, stín nebo poloměr.

## Záměrné odchylky od reference

| Reference Apple | Papayai | Důvod |
| --- | --- | --- |
| SF Pro a 17 bodů pro body | Space Grotesk a T4 16 bodů | Pevná typografie a shoda zařízení z `docs/03-design.md` |
| Action Blue pro všechny akce | Monochromatický inkoust kůže | Černobílá konzole je identita produktu, focus má vlastní modrý token |
| Stín jen pod produktovou fotografií | Tři hmatové role konzole | Papayai je ovládací přístroj, ne katalog produktů |
| Stisk `scale(0.95)` | Posun po ose světla a skok do zapuštěného stínu | Klávesa se fyzicky zamačkává, nezmenšuje |
| Bez dekorativních gradientů | Gradient jen jako světlo materiálu pod 145 stupni | Gradient modeluje plochu a stav klávesy, není ozdoba pozadí |
| Fotografie jako hlavní nositel | Data, graf a další krok jako hlavní nositel | Pracovní obsah nesmí být nahrazen ilustrační výplní |
| Plné dlaždice bez rádiusu | Konzolové pláty 12, 22 a 32 bodů | Rádius označuje fyzickou roli podle neumorfního materiálu |

## Měřitelný kontrakt

| Pravidlo | Kde se měří |
| --- | --- |
| Žádný problémový kontrast | `node preview/check.js` |
| Funkce, prázdné stavy, cíle a konzole | `node preview/projdi.js` |
| Telefon proti stolu | `node preview/stul.js` a `node preview/shoda.js --prisne` |
| Přetečení a soustředné rohy | `node preview/pretek.js` |
| Rytmus a kompozice | `node preview/mezery.js` a `node preview/kompozice.js` |
| Apple a premium kontrakt | `node preview/premium-nasucho.js` |
| Hmatové role a stíny | `node preview/neu-nasucho.js` a `node preview/elevace.js` |
| App Store a obal | `python3 ios/Papayai/store.py` a `python3 ios/Papayai/nasucho.py` |

Hotovo znamená, že všechny brány jsou zelené nad jedním sestavením a že
snímky telefonu 402 x 874 i stolu 1440 x 900 byly prohlédnuty ve Dni i Noci.
Rohatka se kvůli této kontrole nepřepisuje.
