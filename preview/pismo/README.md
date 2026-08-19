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

## Změřené šířky znaků, váha 400 a 500

Appka bere z osy vah jen 400 a 500 a od kroku 4 stojí sazba na
stupnici T1 az T6 v jednotkách rem. Kdo bude psát míru v jednotce
`ch`, musí vědět, že `ch` je podle CSS šířka nuly v tom řezu, který
na prvku doopravdy je, a ta se s vahou mění. Proto se to změřilo,
a ne odhadlo.

Měřeno v Chromiu nad sestavenou appkou `/index.html` (tam už písmo
je jako `@font-face`), velikost 100 bodů, šířka se dělila stem, takže
čísla jsou v em. Skript čekal na `document.fonts.ready` a ověřoval
`document.fonts.check('100px "Space Grotesk"')`; bez té kontroly měření
tiše spadne na náhradní písmo a vrátí nulu přesně 0.5em a mezeru přesně
0.25em v obou vahách.

| co | váha 400 | váha 500 | poznámka |
| --- | --- | --- | --- |
| nula, výchozí číslice | 0.6400em | 0.6500em | tohle je `1ch` |
| nula, `tabular-nums` | 0.6200em | 0.6200em | s vahou se nemění |
| číslice průměr, výchozí | 0.5880em | 0.5920em | proporcionální |
| číslice průměr, `tabular-nums` | 0.6200em | 0.6200em | všech deset stejně |
| česká věta, průměr znaku | 0.4749em | 0.4775em | vzorek níž |
| malá abeceda včetně háčků | 0.5510em | 0.5522em | 41 znaků |
| verzálky včetně háčků | 0.6146em | 0.6171em | 42 znaků, sazba `.lbl` |
| mezera | 0.2600em | 0.2600em | |

Vzorek české věty: „Příliš žluťoučký kůň úpěl ďábelské ódy, a když se
přeřídil, zůstal jen tichý povzdech nad zakázkou.“ (98 znaků). Průměr
závisí na vzorku: kompoziční systém pracoval s 0.4927em z jiné věty,
tady vychází 0.4749em. Rozdíl 3,6 procenta je rozdíl vzorku, ne písma,
a při počítání délky řádku se s ním musí počítat.

Co z toho plyne pro sazbu:

- **`ch` se bez `tabular-nums` s vahou hýbe.** Nula měří 0.64em při 400
  a 0.65em při 500, tedy o 1,6 procenta víc. Míra napsaná v `ch` u textu
  váhy 400 bude u téhož textu ve váze 500 o 1,6 procenta užší, než se
  čekalo. S `font-variant-numeric: tabular-nums` je nula 0.62em v obou
  vahách a `ch` drží. Odometr, klapky a sloupce hodnot tabulkové číslice
  mají, takže tam je `ch` bezpečné; jinde ne.
- **Délka řádku prózy.** Při T4 (16 bodů) vyjde na míru 444 bodů
  z kompozičního systému 444 / (0.4749 * 16) = 58,4 znaku na řádek, ne
  56, jak se počítalo z 0.4927em. Při T5 (14 bodů) je to 66,8 znaku.
- **Číslice jsou širší než písmena.** Tabulková číslice měří 0.62em proti
  0.4749em průměru věty, tedy o 31 procent víc. Hlavní číslo v T1
  (60 bodů) stojí 37,2 bodu na číslici, v T1s (48 bodů) 29,8 bodu.
  Devítimístné „1 200 000“ proto v T1s zabere 234 bodů a v rámečku
  galerie o šířce displeje 302 bodů se vejde jen s okrajem 16, ne 24.
- **Váha 500 nesází o nic šířeji.** Rozdíl na větě je 0,5 procenta
  a na verzálkách 0,4 procenta, takže přepnutí popisku nebo čísla
  z 400 na 500 rozvržení nehne. Mění se jen nula, a to jen proporcionální.

Změřit se to dá znovu skriptem, který u toho vznikl; není v repozitáři,
protože je to jednorázové měření, ne brána. Postup je popsaný výš celý,
takže jde zopakovat: otevřít `/index.html`, počkat na písmo, sázet
vzorky do `<span>` o 100 bodech a číst `getBoundingClientRect().width`.

Zapojení: `preview/etalon.css` nese tentýž soubor jako base64 data URI
v jediném `@font-face`, takže se písmo dostane do obou sestavení
(appka i galerie) a nic nesahá na síť. Kdo subset přegenerovává, musí
přepsat i base64 řádek v `etalon.css` (`base64 -w0 SpaceGrotesk.woff2`)
a otisky tady v README.
