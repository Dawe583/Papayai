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

## Jak je zapojený

- `preview/build.py` (`sestav_appku`) vkládá `lenis.min.js` jako první
  skript sestavení appky, aby `window.Lenis` existoval dřív, než ho
  `app.js` zapne. Poslední řádek s `sourceMappingURL` se při vkládání
  odřezává, mapa v sestavení není. Do galerie `/nahled/` se nevkládá
  nic: to je referenční list telefonu a Lenis tam nemá co dělat.
- Inicializaci drží oddíl PLYNULÉ ROLOVÁNÍ v `preview/app.js` (držák
  `Plynule`, hned za oddílem STŮL). Zapíná se jen nad prahem stolu
  (900 bodů, tentýž `matchMedia` jako zbytek appky) a jen na skutečně
  rolovaných kontejnerech: jedna instance na `.screen > .stage` aktivní
  obrazovky, druhá na `.stage` vysouvací plochy. Na telefonu se nezmění
  ani bod, pod prahem se instance ani nevytvoří a přejezd meze je
  uklidí (posluchač `change` na `STUL`), obě: hlavní plochu i desku.
  Opačným směrem tentýž posluchač plynulost nasadí, na hlavní plochu
  vždycky a na desku tehdy, když je plachta zrovna otevřená.
- Volby: `wrapper`/`content` je přímo `.stage`, `naiveDimensions: true`
  (obsah přepisují moduly kdykoli, limit se čte živě ze `scrollHeight`),
  `autoResize: false` (s naiveDimensions není ResizeObserver potřeba),
  `autoRaf: true`, `allowNestedScroll: true` (pásy reportu a outreache
  mají navíc `data-lenis-prevent`) a `respectReducedMotion: false`,
  protože David vědomě ruší vypínání pohybu; default knihovny je true.
- Pořadí při přepnutí obrazovky: `jdi()` nejdřív vynuluje `scrollTop`
  všech `.stage` cíle, pak zavolá `Plynule.zapni(cil)`. Stará instance
  se zničí i s rozjetou setrvačností, nová se probudí na vynulované
  ploše, takže přímé zápisy `scrollTop` nikdy nespadnou do běžící
  animace. `plachta()` ničí instanci desky před každým přepsáním
  `innerHTML` a nasazuje novou po něm; `zavriPlochu()` ji uklízí.
- Co Lenis neřídí: klávesy a dotek nechává nativní, hash je směrovač
  pohledů (žádné kotvy, `anchors` zůstává vypnuté), fokus doroluje
  nativně a Lenis si ho převezme přes `onNativeScroll`. Maska hran
  (`hrany()` v app.js) i `pustStisk` v pohyb.js jedou dál z nativních
  scroll událostí, které Lenis poctivě vydává.

Appka zůstává offline a samonosná: žádné CDN, žádný dotaz na síť.
