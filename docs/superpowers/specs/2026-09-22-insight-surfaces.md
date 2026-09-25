# Spec: insight-surfaces

## Objective

Přidat Overview, Cash, Runway, Scenarios, Radar a Reportu více interaktivního grafického čtení bez vytváření nových odhadů. Filtr, legenda a bod grafu musí vždy vysvětlit zdroj hodnoty a vést k původnímu záznamu nebo obrazovce.

## Tech Stack

Současné moduly `08-prehled.js`, `20-penize.js`, `60-vyhled.js`, `75-report.js`, `80-revize.js`, `85-scenarios.js`, `90-radar.js` a knihovna `Etalon.kresby`.

## Commands

- Build: `python3 preview/build.py`
- Grafy: `node preview/grafy-test.js`
- Průchod: `node preview/projdi.js`
- Vizuální brány: `node preview/check.js`, `node preview/shoda.js --prisne`

## Project Structure

Grafický host patří svému modulu. `preview/kresby.js` zůstává knihovna tvarů, ne úložiště business dat. Popis a tabulkový ekvivalent grafu jsou součástí hostitele.

## Code Style

Každý graf dostává data a přístupný popis, například `K2.prstence(host, data, { popis: text })`. Klik na datový bod naviguje pouze tam, kde má zdroj jednoznačný cíl.

## Testing Strategy

Ověřit, že filtr přepočítá viditelnou metriku, graf nepřijímá vymyšlenou nulu jako reálnou hodnotu, legenda čte totéž co SVG a náhled vede ke zdroji.

## Boundaries

- Always: existující fakta, datum vzniku, jednotka a textový ekvivalent grafu.
- Ask first: nová metrika, prognóza, automatická priorita nebo externí analytika.
- Never: graf bez přístupného popisu, dekorativní graf bez rozhodovací hodnoty, skrytý trend z neúplných dat.

## Success Criteria

- Každá přidaná vizualizace mění uživatelovo rozhodnutí nebo vede k jeho zdroji.
- Filtry a body grafu fungují klávesnicí a bez pohybu.
- Prázdné a chybějící údaje jsou odlišitelné od nulové hodnoty.
