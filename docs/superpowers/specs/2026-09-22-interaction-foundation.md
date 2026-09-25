# Spec: interaction-foundation

## Objective

Ustanovit jeden přístupný kontrakt pro interaktivní prvky napříč Papayai. Uživatel musí z každé položky poznat, co otevře, co změní a co se stalo. Tato vrstva neukládá vlastní data a nerozhoduje za uživatele.

## Tech Stack

Statické HTML fragmenty v `preview/screens/`, vanilkový JavaScript přes `window.Etalon`, CSS tokeny v existujících souborech a současná PWA stavba přes `preview/build.py`.

## Commands

- Build: `python3 preview/build.py`
- Interakce: `node preview/projdi.js`
- Povrch: `node preview/stul.js`
- Shoda: `node preview/shoda.js --prisne`
- Browser: lokální HTTP server a Chromium nad sestaveným `index.html`

## Project Structure

- `preview/app.js`: globální navigace, command paleta, focus a dostupné klávesové události.
- `preview/knihovna.css`, `preview/neu.css`, `preview/etalon.css`: existující rodiny ovladačů a Surface tokeny.
- `preview/moduly/*.js`: oborové renderování a jediný delegovaný posluchač pro každou obrazovku.
- `preview/projdi.js`: end-to-end průchod a regresní kontrola ovládání.

## Code Style

Nový interaktivní prvek používá nativní tlačítko, své `data-akce` a krátký pojmenovaný stav. Obrazovka naváže jeden delegovaný posluchač v `sestav` a v `kresli` jen promítne data.

```js
if (akce === 'quickAction') {
  provedPresExistujiciRozhrani(id);
  window.Etalon.app.rekni('Updated');
  return;
}
```

## Testing Strategy

Každý nový rychlý úkon dostane regresi v `preview/projdi.js`, která ověří změnu uživatelsky pozorovaného výsledku. Browser ověří focus, Enter, mezerník, Escape, mobilní cíl dotyku a reduced motion. Vizuální brány měří telefon i stůl v obou skinech.

## Boundaries

- Always: nativní ovládací prvky, aria stav, jedna cesta zápisu, visible focus a bezchybný reduced motion.
- Ask first: nová globální klávesová zkratka kolidující se současným Command nebo nový trvalý stav.
- Never: click handlery na neinteraktivním `div`, skryté destruktivní gesto, nový vlastní event bus nebo duplicitní business logika.

## Success Criteria

- Aktivní prvek je ovladatelný myší, dotykem a klávesnicí.
- Prvek nese přístupný název a stav nezávisle na barvě.
- Změna dat vede přes existující data API a překreslí zdrojový modul bez duplikace.
- `preview/projdi.js`, `preview/stul.js` a `preview/shoda.js --prisne` projdou.
