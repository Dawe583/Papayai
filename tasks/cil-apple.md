# Cíl: Papayai podle plánů v `docs/apple-plans/`

Zapsáno 30. září 2026. Cíl je jedna věta: **když je hotovo, je hotovo
celé, a to znamená zelený manifest bran dvakrát po sobě a žádný krok
fáze C, který by byl jen zapsaný.**

Toto není plán na jeden den. Je to stav, z kterého se dá poznat, že je
hotovo, a pořadí, kterým se k němu dojde. Zapsáno je to tady, protože
`docs/apple-plans/README.md` je specifikace, která se podle D25 po
splnění smaže, a ledger v `tasks/todo.md` zapisuje, co se stalo, ne kam
se jde.


## Co "všechno hotovo" obnáší, a to je ta věta, kterou vlastník upřesnil

Předělání není jen materiál a tokeny. Je to **každá UI/UX komponenta,
každý prvek a každá ikonka** v aplikaci. Konkrétně to znamená:

1. **`docs/apple-plans/06-components.md`, 64 posuzovaných položek.** Dnešní
   stav podle rozcestníku: 30 shodných, 13 nesouladných, 17 neprokázaných,
   4 mimo HIG. Třináct nesouladných je práce, sedmnáct neprokázaných je
   práce, čtyři mimo HIG jsou kandidáti na zrušení, ne na opravu.
2. **`docs/apple-plans/09-patterns.md`, 34 vzorců přijmout, 15 přiznat,
   4 přeskočit.** Největší mezera je Undo: `smazZakazku()` nemá co
   vracet.
3. **Každá ikona.** `preview/icons/`, `ios/Papayai/Papayai/Assets.xcassets/`
   a `manifest.webmanifest`. D24 rozhodlo, že ikona zůstává plochý raster,
   **to je rozhodnutí o jedné ikoně aplikace, ne o soustavě ikon
   v rozhraní.** Soustava ikon se znovu posuzuje, jinak by plochý raster
   v launcheru a jinak kreslené ikony v konzole byly dvě řeči.
4. **Každý prvek, který nese význam bez barvy.** "Avoid relying solely on
   color to differentiate between objects, indicate interactivity, or
   communicate essential information." (HIG, color) Zkouška je na každé
   položce katalogu z bodu 1, ne na souhrnu.

**Proč to píšu druhý a větší odstavec.** První verze tohoto souboru
měřila jen materiály, vrstvy a barvy a vypadala jako hotová věc, když
`material` hlídka C klesla na nulu. To je přesně ten omyl, který
`docs/apple-plans/08-principles.md` oddíl 2.3 popisuje: vrstva sama o
sobě neřekne, jestli je součástka správná. **Materiál je podmínka, ne
výsledek.**

## Cíl v jedné větě, zapsaný vlastníkem 30. září 2026

> Pokud je hotovo tohle, je hotovo všechno: **každá položka seznamu v
> `tasks/todo.md` a každý krok přeprodej v `docs/apple-plans/`, včetně
> všech UI/UX komponent, všech prvků a celé soustavy ikon.** Materiál je
> podmínka, komponenta je výsledek.

To rozlišuje dvě práce, které se v téhle vlně pléstly: převést obsahovou
vrstvu na standardní materiály je přibližně polovina cesty, a na druhé
půlce je 117 položek plánu a soustava ikon, kterou nikdo dosud
nezmapoval. Katalog součástek jako obrazovka byl 30. září 2026 zrušen
(D27), takže **seznam, podle kterého se šlo dosud, v repu už není** a
musí vzniknout znovu z `docs/apple-plans/06-components.md`,
`09-patterns.md` a `11-remaining-sections.md`.

## Kdo na tom pracuje a v jakém pořadí

1. **Měření.** Dokud se neví, co je červené, je každá změna hádání.
   Manifest má 90 bran, běží po dávkách, protože jeden běh trvá déle
   než 250 sekund na jeden příkaz.
2. **Materiál a obsahová vrstva.** Zámky v `preview/surface.css` jsou
     hotové; zbývá `material` hlídka B.
3. **Převrat kůže, kroky 1 až 5.** To je největší kus práce a má
   jediné pořadí, v `preview/neu.css` oddíl 4, kroky 1 až 7.
4. **Komponenty, vzorce a ikony.** 117 položek plánu, katalog pryč.
5. **Uzavření.** Zelený manifest dvakrát po sobě, plány smazané podle
   D25, ledger a README odpovídající změřenému stavu.

## Co znamená hotovo, brána po bráně

1. `node prime/brany.js` vrátí nulu **dvakrát po sobě na stejném
   sestavení**, bez `*_ZNOVU` a bez ručně přepsané rohatky.
2. Šest bran podle plánů (`layer`, `sklo-na-skle`, `material`,
   `prominence`, `hit`, `role`) je zelených, ne "zelených s výjimkou".
3. Sedmnáct kroků fáze C v `docs/apple-plans/README.md` je hotových
   nebo zrušených se zapsaným důvodem. **Žádný nesmí být "rozpracovaný,
   nic nepotvrzeno".**
4. Každé rozhodnutí vlastníka, které je potřeba, je zapsané jako číslo v
   `docs/rebuild/decisions.md`, a žádné nezůstává otevřené kvůli tomu,
   že se nikdo nezeptal.
5. `docs/apple-plans/` je smazán podle D25 a patnáct citací, které na ten
   adresář míří, je přepsáno na `docs/rebuild/decisions.md`.
6. `README.md` a `tasks/todo.md` odpovídají změřenému stavu, ne plánu.

## Změřený stav 30. září 2026

Čísla jsou z výstupu bran na sestaveném `index.html`, ne z odhadu.

| brána | stav |
| --- | --- |
| `material` | A 0, **B 124 ze 164**, C 0 |
| `layer` | **A 4 ze 164** (tři kusy `.q-fab` ve vzorníku katalogu), B 0, C 0 |
| `elevace` | 0 |
| `vzhled` | 1, pád na katalogu, před dnešní vlnou |
| `check` | 99 textů pod laťkou, 5 mačkání, před dnešní vlnou |
| `mezery` | 1, využití šířky proti snímku, neprokázáno u dnešní vlny |
| `store` | 1 nález ze 27, `ios/Papayai/store.py`, nesouvisí s CSS |
| manifest | 90 bran, **44 spuštěno**, 46 nespuštěno |

## Kde jsou čtyři věci, které brání všem ostatním

1. **Hlídka B brány `material`, 124 měření.** Zbývající plochy si barvu
   berou přímo ze šesti starých `--neu-*` barev v `preview/neu.css:19` a
   `:30`. Dál to nejde přehladit: `--mat-*` jsou poloprůhledné a
   `preview/vzhled-test.js:422` je porovnává jako neprůhledné barvy.
   **Rozhodnutí vlastníka:** buď brána složí průhledné tokeny nad
   podkladem jako `preview/check.js` nad pixely, nebo `--mat-*` dostanou
   neprůhledné hodnoty. První je brána, která se nesmí zmírnit, druhé
   je systém, který nesmí lhát.
2. **Krok 1 a 2 fáze C, převrat kůže.** Třída `plochy` se přidává
   bezpodmínečně a drží 2 473 deklarací podmíněných touto předponou.
   Pořadí je zapsané v `preview/neu.css` oddíl 4, kroky 1 až 7, a je
   jediné pořadí, které se nesmí prohodit.
3. **D27, zrušení katalogu.** Osm kroků s měřením po každém, seznam je
   v `tasks/todo.md`, oddíl "Seznam souborů pro D27".
4. **46 nespuštěných bran.** Bez nich se nedá říct, co je zelené.

## Co se nesmí stát při plnění

- Rohatka se nesmí přepsat ručně, jen dokumentovaným postupem po
  opakovaném běhu. Raz, na kterém si agent zapíše vlastní rozbití jako
  normu, je zapsaný v `docs/rebuild/decisions.md` D9.
- Souběžné brány v tomhle repu nejsou deterministické. Když běží brána,
  nesmí běžet druhá.
- Jeden běh manifestu trvá déle než 250 sekund na jeden příkaz, takže
  běží po dávkách a výsledek se zapisuje po každé dávce.
- Citace z Appleho HIG se ověřují proti jeho JSONu na
  `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<slug>.json`,
  ne proti vykreslené stránce, a U+2014 se v repu píše jako U+002D.
