# Lenis, plynulé rolování pro PC verzi

Přibalená knihovna, žádné CDN: appka běží offline a pro kód nesmí na síť.
Zadání je v `docs/16-backlog.md`, položka 7: na PC plynulé rolování.

Původ, připnuto a ověřeno:

- balík `lenis` verze **1.3.26** z registru npm,
  `https://registry.npmjs.org/lenis/-/lenis-1.3.26.tgz`
- otisk archivu sedí s registrem:
  `sha512-s/xTCZCxTFvHbAN1OzuhNaN5YPJH2ail0XAkctKW1b+RUAG4nUL5UHLXwNko1h8aEeT2jspBXegMgPJd8zcuag==`
- `lenis.min.js` je nezměněný soubor `dist/lenis.min.js` z toho archivu
- licence MIT je vedle v souboru `LICENSE`

Zapojení: až ho `build.py` začne vkládat do sestavení, patří jen do PC
rozvržení (nad 900 bodů). Na telefonu rolování řídí systém.
