# Motion, animační knihovna pro integraci přes data atributy

Přibalená knihovna, žádné CDN: appka běží offline a pro kód nesmí na síť.
Motion (motion.dev, dříve Framer Motion) má vanilla UMD build, který
definuje globální `window.Motion` s `animate`, `scroll`, `inView`,
`spring`, `stagger` a dalšími. React části knihovny appka nepoužívá,
v sestavení nejsou.

Původ, připnuto a ověřeno:

- balík `motion` verze **13.1.1** z registru npm,
  `https://registry.npmjs.org/motion/-/motion-13.1.1.tgz`
- otisk archivu sedí s registrem:
  `sha512-WNZoK6xiF+kkTqkZ5K7FDDh6A8BG4i5Hc7KXtW8gtTxkpJFds+hIOrDaQGKjQj/AE/i4hJqAaUHEqp/Qo02y6Q==`
- `motion.min.js` je soubor `dist/motion.js` z toho archivu s jedinou
  úpravou: em pomlčka v textu varování knihovny ("Sequence segments
  can't repeat - ignoring repeat option") je přepsaná na dvojicí
  spojovníků, protože brána v build.py zakazuje pomlčky v sestavení
  a knihovna ji tam vozí jednu. Jde o řetězec hlášky, chování se
  nezměnilo ani písmeno. Jinak nezměněný, minifikovaný UMD; bez
  `sourceMappingURL` řádku nemá žádný, takže se při vkládání
  odřezává jen pro jistotu, jako u Lenis
- ověřeno v node v prostředí bez `exports`/`module`/`define`, tedy tak,
  jak build vidí prohlížeč: `window.Motion` vznikne s 312 klíči,
  `animate`, `scroll`, `inView`, `stagger` a `spring` jsou funkce
- licence MIT je vedle v souboru `LICENSE.md`

## Jak je zapojený

- `preview/build.py` (`sestav_appku`) vkládá `motion.min.js` hned za
  Lenis jako druhý skript sestavení, aby `window.Motion` existoval dřív,
  než po něm sáhne integrační vrstva `preview/motion.js`. Ta z něj
  dělá konzistentní `window.Etalon.motion` a bez něj vrací `hotovo: false`
  a všechny funkce smí volat i tak: starší sestavení a obal bez Motionu
  nespadnou, jen se animace nepustí. Odkaz na mapu se při vkládání
  odřízne jako u Lenis, mapa v sestavení není.
- Vrstva drží deklarativní animace z fragmentů. Fyzickou odezvu
  interaktivních ovladačů dál vlastní `preview/pohyb.js`, aby nevznikly dvě
  soupeřící implementace stisku:

  - `button`, odkaz, `summary` a `[role="button"]` používají stávající
    `.stisk` lifecycle z `pohyb.js`: pohyb po ose světla a inset stín bez
    zmenšování, s jednotnou obsluhou myši, dotyku a klávesnice
  - `data-motion="vstup"` fade s posunem 12 px nahoru při vstupu do
    viewportu, 300 ms, sourozenci se rozjedou po 40 ms se stropem
  - `data-motion="zvyraznit"` zůstává jen pro značené dekorativní prvky;
    po dokončení uklidí vlastní inline transform
  - `data-motion="cisla"` count-up čísel s tabular-nums
  - `data-motion="rada"`, `pruzina`, `prubeh` a `graf` používají
    `stagger`, `spring`, `scroll` a `inView` z přibaleného Motion

- Na rozdíl od pohyb.js, kde se snížení pohybu vědomě ignoruje
  (docs/16-backlog.md, položka 7), tahle vrstva `prefers-reduced-motion`
  poslouchá: data atributy jsou vychytávky pro budoucí fragmenty a
  nikdo jim nic nedluží, zatímco pohyb.js drží chování slíbené appce.
  Když systém pohyb snižuje, vrstva prvky jen nechá stát a čísla
  nastaví rovnou.
- Do `/nahled/` se Motion nevkládá: to je referenční list telefonu
  a animační knihovna tam nemá co dělat, stejné pravidlo jako u Lenis.

Appka zůstává offline a samonosná: žádné CDN, žádný dotaz na síť.
