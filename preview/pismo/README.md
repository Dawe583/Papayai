# Space Grotesk, přibalené písmo appky

Přibalený subset, žádné CDN: appka běží offline a pro písmo nesmí na
síť. Zadání je v `docs/16-backlog.md`, položka 7: hezčí a futurističtější
písmo, přibalené v repozitáři.

Původ, připnuto a ověřeno:

- rodina **Space Grotesk**, proměnné písmo s osou vah 300 až 700,
  autor Florian Karsten, licence OFL 1.1 (vedle v souboru `OFL.txt`)
- zdroj je repozitář google/fonts, soubor
  `ofl/spacegrotesk/SpaceGrotesk[wght].ttf`, verze písma 2.000
- otisk zdrojového TTF sedí s repozitářem google/fonts (sha512):
  `ce729c3c4ea456031f974baa5f1dea9a45fcefa5f5b5240f7787e1c9cc01ed15c3d768fbe7f18ec0a84d873138b364098c583fc4d6fc8b9c9cd976665cef63bd`
- `SpaceGrotesk.woff2` je subset toho TTF, otisk (sha512):
  `987ca3424cfa835604b628ee3ec6d892ebfc5fcf18c31911cdea38ed657325f92a87616023fc826d75d2b1fea651f68d191228d66e25a67ec2cf82ea4f9aa685`

Subset vznikl nástrojem pyftsubset (fonttools 4.60.1) takhle:

```
pyftsubset 'SpaceGrotesk[wght].ttf' \
  --output-file=preview/pismo/SpaceGrotesk.woff2 \
  --flavor=woff2 \
  --layout-features='*' \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0100-024F,U+2018-201A,U+201C-201E,U+2026,U+2030,U+2039,U+203A,U+20AC,U+2122" \
  --name-IDs=1,2,3,4,5,6,13,14
```

Co v subsetu je a proč:

- latin a latin-ext (celá čeština včetně ě š č ř ž ý á í é ú ů ď ť ň),
  české uvozovky, trojtečka, promile, stupeň, procento, krát a euro
- `--layout-features='*'` drží všechny OpenType vlastnosti, hlavně
  **tnum**: tabulkové číslice mají jednotnou šířku 620 jednotek,
  výchozí číslice jsou proporcionální. Odometr, klapky a sloupce
  hodnot proto musí mít `font-variant-numeric: tabular-nums`,
  a mají ho, viz `preview/pohyb.css` a `preview/etalon.css`.
- proměnná osa vah zůstala celá (300 až 700), appka z ní bere 400 a 500
- em a en pomlčky v subsetu schválně NEJSOU, repozitář je zakazuje
  (brána v `preview/build.py`)

Zapojení: `preview/etalon.css` nese tentýž soubor jako base64 data URI
v jediném `@font-face`, takže se písmo dostane do obou sestavení
(appka i galerie) a nic nesahá na síť. Kdo subset přegenerovává, musí
přepsat i base64 řádek v `etalon.css` (`base64 -w0 SpaceGrotesk.woff2`)
a otisky tady v README.
