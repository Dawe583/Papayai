# Apple principy pro Papayai

Zdrojem pravdy jsou **výhradně** stránky Apple Human Interface
Guidelines, žádný rozbor cizího webu a žádná sekundární literatura.
`docs/rebuild/decisions.md:106-107` (D12) říká doslova "HIG je jediný
zdroj, nikdo jiny". Seznam stránek a jejich oddílů drží
`.agents/skills/apple-hig/SKILL.md`. Když věta není v HIG, odpověď je
"HIG to neřeší", ne odhad.

Papayai je pracovní konzole nad vlastními daty. Nemá produktové fotografie
ani marketingové hero sekce. Z HIG proto přebírá pravidla, která zlepšují
čitelnost a ovládání pracovního nástroje.

Kde se HIG střetne s pevnou geometrií, má přednost Papayai a výjimka se
zapíše do tabulky níže, s důvodem. Tohle rozlišení je součást specifikace,
ne volná výjimka. Míry, které dnes platí, mají své rozhodnutí a svou
bránu: žebřík mezer D20 (`docs/rebuild/decisions.md:409`), jedna šířka
lišty D21 (`:437`), plochá monochromatická kůže D28 (`:591`) a sklo jako
výchozí stav přepínače D29 (`:604`). `docs/03-design.md` není zdroj
platné doktríny, jeho řádek 1 sám označuje soubor za historický.

Materiál a vrstvy popisuje `docs/material.md`, slovník pro agenty
`.agents/skills/apple-hig/SKILL.md`.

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

## Výslovné výjimky z HIG

| Co říká HIG | Co dělá Papayai | Proč |
| --- | --- | --- |
| SF Pro a 17 bodů pro text | Space Grotesk a vlastní žebřík `--t6` až `--t1` (`preview/etalon.css:305-318`) | Pevná typologie je součástí identity. D38 vrátila skleněnou stupnici na etalonovou |
| Action Blue pro všechny akce | Monochromatický inkoust kůže, `--akcent: var(--neu-ink)` | Černobílá konzole je identita produktu (`preview/neu.css:107`, `preview/console.css:55`). Zaostření má vlastní token `--neu-focus`, nikoli druhou akcentní barvu |
| Barva jako zdroj stavu | Stav nese poloha, tvar a značka vedle barvy | "Avoid relying solely on color to differentiate between objects" (HIG, color). Kůže zůstala monochromatická, viz D28 |
| Stín jako součást kresby obsahu | Obsahová vrstva stín nemá, nese výplň `--mat-*` a hranu `--mat-separator` | Materiál barvou propouští. Brána `material` padá na každý inset stín v obsahové vrstvě |
| Stisk `scale(0.95)` | Posun o dva body dolů, beze stínu | `preview/neu.css:362`. Hloubka se dělá posunem, ne vpadlým reliéfem |
| Zaoblení | Dvě škály z tokenů: `--lg-radius-*` 8, 12, 16, 24, 32, 999 (`preview/design-system.css:163-168`) a `--neu-radius-*` 12, 18, 28, 999 (`preview/neu.css:38`) | HIG jedno číslo pro rádius neudává |
| Fotografie jako hlavní nositel | Data, graf a další krok jako hlavní nositel | Pracovní obsah nesmí být nahrazen ilustrační výplní |

## Měřitelný kontrakt

Míru drží brána, ne tento odstavec. Seznam bran je `prime/brany.js`;
`node prime/brany.js --preflight` ověří, že soubory bran existují.

| Pravidlo | Kde se měří |
| --- | --- |
| Žádný problémový kontrast | `node preview/check.js` |
| Funkce, prázdné stavy, cíle a konzole | `node preview/projdi.js` |
| Telefon proti stolu | `node preview/stul.js` a `node preview/shoda.js --prisne` |
| Přetečení a soustředné rohy | `node preview/pretek.js` |
| Rytmus a kompozice | `node preview/mezery.js` a `node preview/kompozice.js` |
| Živý přepínač skla v Nastavení | `node preview/liquid-zapnuti.cjs` |
| Sklo jen ve funkční vrstvě | `node preview/apple-gate-layer.cjs` |
| Sklo na skle | `node preview/apple-gate-skle-na-skle.cjs` |
| Čtyři standardní materiály v obsahové vrstvě | `node preview/apple-gate-material.cjs` |
| Počet výrazných tlačitek proti rohatce | `node preview/apple-gate-prominence.cjs` |
| Apple minimum dotykového cíle | `node preview/apple-gate-hit.cjs` |
| Role a jména ovládání | `node preview/apple-gate-role.cjs` |
| App Store a obal | `python3 ios/Papayai/store.py` a `python3 ios/Papayai/nasucho.py` |

Hotovo znamená, že všechny brány jsou zelené nad jedním sestavením a že
snímky telefonu 402 x 874 i stolu 1440 x 900 byly prohlédnuty ve Dni i Noci.
Rohatka se kvůli této kontrole nepřepisuje. Tři brány padají
nepravidelně, a to je zapsáno jako D40 v `docs/rebuild/decisions.md`; je
to vada čistého měření, ne závěr, že je pravidlo volitelné.
