# Vlna 5A: prémiový design. Rytmus, report s exporty, grafy v2, komponenty v2

Zadání od Davida z 23. srpna, designová polovina:

1. **Daleko více prémiový design**, všechno hezky zarovnané a co nejlepší
   kompozice.
2. **Velké mezery mezi textem** - vzduch je součást prémia.
3. **Report celkově hodně vylepšit** a přidat **export do PDF a dalších
   typů souborů**.
4. **Daleko lepší grafy** a další UI komponenty z knihoven.

Pravidla platí stejná jako ve vlnách dřívějších: výhradní vlastnictví
souboru (`docs/22-agenti.md`), brány do nuly, žádné pomlčky U+2010 až
U+2015 ani U+2212, komentáře česky, texty v appce anglicky
(`docs/21-slovnik.md`), měna Kč. Knihovny se nepřidávají jako balíčky;
chování se přepisuje do vanilly do `preview/knihovna.html` s uvedením
zdroje a verze v komentáři (`docs/20-upgrade.md`, rozhodnutí 2).

---

## D1: Prémiový rytmus a zarovnání

Vlastní: `preview/etalon.css`, `preview/app.css`.

**Co znamená "prémiové" čísly** (Apple nádech z `docs/20-upgrade.md`,
oddíl 3, doplněný o Davidovu novou větu o mezerách):

| Vlastnost | Dnes | Nově |
| --- | --- | --- |
| Svislý rytmus sekce | s3 24 pod hlavou | **s4 40** mezi sekcí hlavy a obsahem; hlava obrazovky dostane vzduch |
| Mezera nad hlavním číslem | s3 | s5 48 kolem hero zůstává, ale hero dostane i **spodní** 40, ne 24 |
| Řádkování prózy | 1.5 | 1.6 na .txt (58 znaků se lépe čte s vícem prostorem) |
| Odsazení karty | 12/16 | tělo karty 16/20/16/24 (poslední dítě dole 24) |
| Zarovnání hodnot v boku | flex-end | zůstává, ale ověřit na všech obrazovkách, že číslo stojí na téže baseline jako klíč |
| Mezera v bocích mezi bloky | mt3 24 | mt3 zůstává, ale uvnitř bloku jde mezera s2 16 |

Zákazy: nesahat na výšky součástek a rádiusy (shoda.js drží tvar na
bod a půl bodu), neměnit stupnici písma, nerozšiřovat stupnici mezer o
nové kroky (s7 neexistuje a mít ho nebude; větší vzduch se skládá
z existujících kroků).

**Zarovnání**: projít galerii (`preview/check.js` snímky) a najít
místa, kde popisek a hodnota nestojí na téže svislici nebo baseline.
Každá oprava s měřením v komentáři.

Hotovo když: build, check, stul zelené; snímek Home/Cash na 1440
a 1920 ukazuje větší vzduch bez rozbité kompozice.

## D2: Report a exporty

Vlastní: `preview/screens/30-report.html`, `preview/moduly/75-report.js`,
nový `preview/print.css`, `preview/build.py` (jen registrace print.css
do šablony hlavičky jako `<style media="print">`; nic jiného).

**Report dnes**: papír s textem ke zkopírování, tabulka lidí přes
tabulka.js, graf commitů. **Cíl - dokument, ne výpisek:**

- Hlavička dokumentu: období, kdo, vygenerováno kdy, strojácká značka
  `REPORT · PERIOD` podle ASCII rodiny.
- Oddíly s vlastními titulky T3 a dělením vzduchem, ne linkami všude:
  Souhrn (hlavní čísla jako .stats), Lidé (tabulka), Sloučené PR,
  Objem, GitHub.
- Text do schránky ZŮSTÁVÁ (rychlá zpráva), vedle něj přibývá nabídka
  Export: **PDF** (tiskový styl + window.print(), poctivé řešení bez
  knihovny, viz docs/16-backlog.md položka 6), **Markdown**
  (.md soubor přes Blob a download), **JSON** (stejná data jako MD),
  **CSV** (tabulka lidí). Každý formát z jedné datové vrstvy, žádné
  dvě pravdy: funkce dataReportu() složí objekt, z něj se renderují
  všechny výstupy.
- Print.css: papír A4, okraj 18 mm, písmo systémové serif? NE - Space
  Grotesk zůstává, tabulkové číslice, skryté lišty a docky, barvy jen
  tuš, stránka bez stínů a skla. Report se vytiskne jako dokument
  se stránkou zápatí (číslo stránky CSS counters).

Hotovo když: build, check, projdi zelené; export PDF otevře tiskový
náhled s čistým dokumentem (snímek print media emulace), MD/JSON/CSV
se stáhnou a mají správný obsah (ověřit v testu přes Blob URL).

## D3: Grafy v2

Vlastní: `preview/kresba.js`, `preview/grafy.css`. Zdroj chování:
Recharts (anatomie) a TradingView Lightweight Charts (kříž, osa času)
- jen chování, žádný kód knihoven.

- **Čára s plochou**: gradient pod čarou (tuš s krytím 0.08 na 0),
  hladké křivky volitelně (monotone kubika), tečka aktivního dne.
- **Osa času**: měsíc pod grafem, tiché vodicí linky (divider), popisky
  T6 verzálkami.
- **Kříž/tooltip sdílený**: bublina už je na dotyk i myš; přidat
  svislou stopu (crosshair) sledující kurzor napříč všemi typy,
  zvýraznění aktivního sloupce/bodu zůstává.
- **Prstenec**: mezera mezi díly (stroke-dasharray gap), střed nese
  hlavní číslo, legenda s hodnotami vedle.
- **Sloupce**: zaoblení jen nahoře 2 body, stopa prázdné pozice
  zůstává, přechod --t-hodnota bez překmitu zůstává.
- **Jiskra** do řádku seznamu: min/max tečka, poslední hodnota plnou
  tuší.
- Vše drží doktrínu: jedna akcentní barva, tuš, žádné duhy. Buňka
  mřížky a sloupec grafu mají na telefonu a stole tentýž rozměr
  (shoda.js na bod).

Hotovo když: build, check, projdi, stul, shoda zelené; každý typ
grafu má bublinu, kříž a příjezd.

## D4: Komponenty v2

Vlastní: `preview/knihovna.css`, `preview/knihovna.html`,
`preview/soucastky.js`. Rodiny se berou tam, kde je předloha známá:

| Rodina | Předloha chování | Kde v appce použije |
| --- | --- | --- |
| HoverCard | Radix UI HoverCard | nápovědy k pákám Scenarios, vysvětlení metrik |
| Toggle group | Radix UI ToggleGroup | filtr Já/Všichni, pohled Měsíc/Rok |
| Collapsible | Radix UI Collapsible | zásuvky Settings místo vlastních .sbal |
| ScrollArea | Radix UI ScrollArea (styl scrollbaru) | papír Reportu, mřížka roku |
| Calendar (vzorník) | shadcn/ui Calendar + React DayPicker anatomie | základ pro Kalendar vlny 5B |
| Popover | Radix UI Popover | export menu Reportu |

Każdá rodina: všechny stavy, oba skiny, pohyb při příchodu i stisku,
aria role, klávesnice. Do vzorníku s komentářem odkud chování pochází.

Hotovo když: build, check zelené; vzorník hlásí >= 40 rodin; nové
rodiny jsou vidět v galerii v obou skinech.

---

## Pořadí a brány

Čtyři agenti souběžně (D1 až D4), vlastnictví výše. Každý spustí
build a node --check svých JS; plné brány (check, projdi, stul, shoda)
běží v závěrečné vlně C nad celkem. Kdo potřebuje cizí soubor, zapíše
žádost do hlášení, neupravuje.
