# Soukromí v kůži Surface: zaměřeno, ne opraveno

## 1. Záměr pravidla: schování aside je ZAMÝŠLENÉ

`preview/console.css:159`

```css
body.plochy .s-nabidka .console-aside { display:none; }
```

a znovu v `max-width:899px` na `:290`. Tento blok pravidel nemá vlastní
komentář, ale úvod celého souboru (`:1-2`) ho pokrývá: *"Workspace
console: a full-width instrument deck replaces the side rail."* Grid se
na Surface z jednoho sloupce (`:157`) zmenší na `minmax(0,1fr)` a aside
má zmizet, aby nabídka byla jeden široký nástroj, ne dvousloupcová
deska. `git log -S` to potvrzuje: pravidlo přišlo v `bf6a985` ve
stejném commitu, který přepsal celou Surface nabídku na hlavu +
mřížku (`nabHlava`, `menu-skupina`, `menu-radky`).

**Důsledek:** Quick actions je afordance jen ve skle. "Odhalit ho" je
špatná oprava — stejné pravidlo schovává i dva panely fronty a listu
(`data-p="nabidkaFronty"`, `nabidkaLista`), takže odhalení by vrátilo
tři panely, ne jeden.

Navíc `body.plochy` si appka nasazuje **vždy** (`preview/app.js:2293`,
`document.body.classList.add('plochy')`, a nikde se neodebírá) a
`preview/check.js:842` říká: *"the removed glass mode is not a product
state."* Surface je jediná kůže, kterou appka kdy nosí. Sklo je jen
vývojový stav.

## 2. Dostupnost změřena PŘED zásahem (Chromium, sestavený index.html)

Řádek `data-go="soukromi"` — box tlačítka:

| kůže | 1440 | 402 |
| --- | --- | --- |
| Surface (`plochy`) | `[0,0,0,0]` — `display:none` | `[0,0,0,0]` |
| Sklo | `[802,117,127,44]` | `[226,736,127,44]` |

Cesta přes Index (Settings → Index), měřeno klikem na skutečné
prvky, ne přes API:

| kůže | 1440 | 402 |
| --- | --- | --- |
| Surface | 2 kliky → `data-view="soukromi"`, `data-nazev="Privacy policy"` | tatáž |
| Sklo | 2 kliky → tatáž | tatáž |

Cesta z Menu: `.mod[data-go="nastaveni"]` → `[data-go="rejstrik"]` →
`.row[data-go="soukromi"]`, tedy 3 kliky, obě kůže, obě šířky,
vždy `Privacy policy`. Index v obou kůžích tlačítko nese popisek
`Index 42 screens`. Census celé appky: `[data-go="soukromi"]` jsou
v `index.html` jen dva, `nabidka` (quicklinks) a `rejstrik` (Index).
Command paleta filtruje jen `Etalon.data.MODULY` a `soukromi` mezi
nimi není (záměrně, viz `build.py:220-227`).

**Závěr: B2 z `docs/29-appstore.md:87` a bod brány `ios/Papayai/store.py:9`
jsou v Surface splněné. Žádná CSS změna není potřeba.**

## 3. Co jsem změnil

| soubor | proč |
| --- | --- |
| `preview/build.py:226-234` | komentář slíbil cestu přes řádek pod mřížkou; v Surface je to nepravda |
| `preview/screens/02-nabidka.html:49-64` | tentýž slib, doplněn o změřené čísla a o důvod, proč aside zůstává schovaný |

Žádná značka, žádný styl, žádné rozvržení. Řádek v `.pr-quicklinks`
zůstává — ve skle je funkční a build ho potřebuje, aby `index.html`
zmínil zásady (brána `store.py` hledá název, ne obrazovku).

**Druhá možnost, o které se tu nerozhodlo:** dát odkaz přímo do
Settings jako `.cesta` vedle `Data` a `Připojení`. Byla by to jedna
klika místo dvou a nespoléhala by na Indexu, který sám o sobě
píše *"A preview index, not an app screen."* Je to věc Edita a
záměru s designem, ne defekt, který by se měl spravit potichu;
Index dnes funguje a 2 kliky jsou pro recenzenta běžná cesta.

## 4. Brány

| brána | kód | poslední řádek | doba |
| --- | --- | --- | --- |
| build | 0 | vymyšlená data: ani v appce, ani v galerii | 3.1 s |
| fikce | 0 | vymyslenych zaznamu celkem: 0 | 2.4 s |
| kompozice-test | 0 | Composition radius aggregation: 5 regression cases passed. | 45 ms |
| kompozice-motion | 0 | PASS: 4 JS-reveal cases and 4 real 1px negative controls | 8.4 s |
| control-states | 0 | noc touch: quiet secondary, correct hover, keyboard focus, 44px tar... | 3.0 s |
| console-design | 0 | built: 24 measurements, 0 failures, 0 page errors | 5.6 s |

Celkem šest bran, všech šest nula. `supabase/**` se lane dotýkal
jiný; plný manifest brán nechal root.

## 5. Snímky

- `/tmp/prokaz-final/menu-1440-Surface-den.png` — Surface 1440, Quick actions schované (před)
- `/tmp/prokaz-final/menu-402-Surface-den.png` — Surface 402, totéž
- `/tmp/prokaz-final/menu-402-Surface-soukromi-den.png` — Surface 402, cílová obrazovka
- `/tmp/prokaz-final/menu-402-Surface-index-cesta.png` — Surface 1440, cílová obrazovka po 3 klikách
- `/tmp/prokaz-final/menu-402-Glass-menu-den.png` — sklo 402, tlačítko vidět

## 6. Co zůstalo neověřené

- **Recenzent Apple.** 2 kliky přes Index jsou splnění B2, ale Index
  se sám označuje za preview, ne za appkovou obrazovku. O tom, jestli
  to recenzenta projde, rozhoduje člověk, ne brána.
- **Kůže Noc.** Měřeno jen `skin-den`. `display:none` na `.console-aside`
  není na `skin-den/skin-noc` navázané, takže Noc sdílí stejný
  výsledek; přímý snímek v Noci ale nerozlišuji.
- **Native obal WKWebView.** Měřeno v Chromium. Chování `display:none`
  a `[data-go]` delegace je standardní, ale na iOS to nebylo běženo.
- **Odkaz na `nahled/index.html`** (galerie) jde přes jinou trasu; ta
  se v této opravě netýkala a build ji přegeneroval beze změny.
