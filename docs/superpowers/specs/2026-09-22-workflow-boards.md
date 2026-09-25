# Spec: workflow-boards

## Objective

Sjednotit Jobs, Promises, Deadlines, Calendar, Capture a Board do společného modelu pracovní položky. Každá plocha nabídne stejný způsob otevření, viditelný rychlý úkon, filtr a návrat do vlastníka dat. Nezavádí se centrální fronta ani nový typ záznamu.

## Tech Stack

Současné obrazovky a moduly `10-cas.js`, `30-zapis.js`, `65-kalendar.js`, `70-board.js`, `70-terminy.js`, `78-ukony.js`, pohyb v `preview/pohyb.js` a data v `preview/data.js`.

## Commands

- Build: `python3 preview/build.py`
- Průchod: `node preview/projdi.js`
- Povrch: `node preview/stul.js`
- Přetečení: `node preview/pretek.js`

## Project Structure

Každý modul zůstává vlastníkem svého záznamu. Sdílená vrstva dodá pouze konzistentní sémantiku ovládání, nikoli nový společný renderer.

## Code Style

Zkratka může volat jen operaci, kterou již daná obrazovka nabízí. Drag zachová pouze existující model: Board mění vlastníka, Calendar přesune slíbený termín. Neodvozené termíny a faze se netahají.

## Testing Strategy

Pro každou obrazovku ověřit jeden primary path, jednu rychlou akci, prázdný stav, focus a návrat do zdroje. Zkoušky nesmí testovat interní HTML ani implementační detaily.

## Boundaries

- Always: zachovat vlastníka dat a jeho validaci.
- Ask first: rozšíření drag na nový typ entity nebo nový sdílený stav položky.
- Never: přesouvat derived datum, měnit fázi bez existující cesty, skrýt nevyřízenou práci filtrem bez počtu.

## Success Criteria

- Rychlé akce v pracovních plochách jsou pojmenované, dostupné a konzistentní.
- Existující gesta zachovají dotykové a keyboard fallbacky.
- Každá pracovní položka vede do svého detailu nebo do jednoznačného výběru.
