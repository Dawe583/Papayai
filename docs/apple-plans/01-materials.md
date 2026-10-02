# 01. Materiálová vrstva podle Apple

Plan, ne změna. Zdroje, kód, brány ani git se tu nemění. Jediný
výstup: tento soubor.

Předmět: vyměnit materiálovou vrstvu Papayai. Dnes je základem
neumorfismus (`preview/neu.css`, kaskáda na `body:is(.skin-den,.skin-noc)`)
a Liquid Glass je funkční vrstva na ovládání a navigaci
(`preview/liquid-vrstva.css`, třída `liquid`). Sklo je dnes **výchozí
zapnuté** (`preview/data.js:255`, `liquid: true`). Vlastník rozhodl, že
aplikace stojí na Appleho pokynech a Liquid Glass je výchozí materiál, a
neumorfismus odejde na vlastní větev. Tento plán popisuje, co přesně se musí
změnit v materiálové vrstvě, aby to byla pravda a ne přejmenování.

> **Stav k 2. říjnu 2026.** Tři věty tohoto plánu o dnešku neplatí a jsou
> opravené níže v textu, ne smazané: třída `plochy` už na těle stránky není
> (kaskáda stojí na `body:is(.skin-den,.skin-noc)`, viz `2.2`), sklo je
> výchozí zapnuté, ne vypnuté (viz `2.2` a `2.14` řádek 2) a obsahová vrstva
> už nese standardní materiály `--mat-*`, ne reliéf (viz `2.1`). Kroky
> `10` až `14` v oddílu 6 jsou z velké části hotové. Měření v oddílu 2 je
> historie ze 28. září 2026 a zůstává beze změny.

Sousední plán `docs/apple-plans/08-principles.md` řeší otázku, zda
vlastní doktrína, nebo Apple. Tento plán neopakuje jeho verdikt,
řeší jen materiál.

## 0. Zdroj, podmínky citace a tři opravované předpoklady

### 0.1 Kde byl text vezen

Lidská stránka
`https://developer.apple.com/design/human-interface-guidelines/materials`
je JavaScript aplikace a její HTML je prázdné. Text byl stažen jako
JSON dne 28. září 2026 z adresy
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/`:

| Soubor | Staženo | Použit |
| --- | --- | --- |
| `materials.json` | 76600 B | všechny citace v oddílech 1 a 2 |
| `color.json` | 182037 B | citace o barvě skla, oddíl 1.7 |
| `accessibility.json` | staženo | jen tabulka minimální velikosti ovládání, oddíl 1.9 |

Prose byl vytažen průchodem všech uzlů `type: "text"` pod
`primaryContentSections`, stejně jako v `08-principles.md:25-27`.
Odkazy (`type: "reference"`) byly nahrazeny posledním členem
identifikátoru, aby bylo vidět, o jaké jméno jde
(`regular`, `clear`, `ultraThin`, `thin`, `regular`, `thick`,
`sliders`, `toggles`, `label`, `separator` a podobně).

### 0.2 Podmínka paměti citace

Ve výpisech je U+2014 EM DASH nahrazen U+002D HYPHEN-MINUS, podle
skillu `papayai-pomlcky`. Slova, pořadí slov a interpunkce jinak
nejsou měněny. Postup je stejný jako v `08-principles.md:31-33`, aby
oba plány šly dohromady a šel na ně stejný nástroj
`python3 preview/_pomlcky.py docs/apple-plans/01-materials.md`.

### 0.3 Podmínka `HIG to neřeší`

Kde Apple nevydá větu, je tam napsáno `HIG to neřeší`. V tomto plánu
to platí pro pět věcí a jsou to právě ty, které by jinak lákaly
k vymyšlení čísla:

1. rozostření skla v bodech,
2. krytí výplně skla,
3. zaoblení,
4. žebřík stínů,
5. samotný neumorfismus.

Žádné číslo v oddílu 3 nemá původ v odhadu. Každé má uvedený
původ, a to buď doslovnou větu z Apple, nebo vlastní měření
prohlížečem nad sestavenou aplikací.

### 0.4 Oprava tří předpokladů, které v repu neplatí

**Zaoblení.** `08-principles.md:141-148` a
`.agents/skills/apple-hig/SKILL.md:140-148` píší, že HIG neuvádí
jedno číslo pro `border-radius`. Živý JSON to potvrzuje: stránka
materials neobsahuje jediný údaj o zaoblení. Tvrzení je platné, ale
repo ho nedodržuje. `--r-l` je dnes deklarováno čtyřikrát:
`preview/etalon.css:1596` (16px), `preview/etalon.css:6446` (26px),
`preview/surface.css:111` (14px) a `preview/neu.css:49` (28px).
V runtime vyhrává `neu.css`, naměřeno `--r-l` = 28px. To je dědičnost,
ne systém.

**Výjimka pro přepínače a jezdce.** `SKILL.md:37` a
`preview/knihovna.css:1651-1655` citují větu začínající
"The primary exception to this is for controls in the content layer".
Živý JSON říká "An exception to this is for controls in the content
layer". Živé znění vyhrává, rozdíl je jedno slovo a citace v repu je
stará. Věta sama platí, jen nesmí být citována ze skille jako
aktuální.

**Barva nesmí být jediný nosič.** `SKILL.md:135-136` připisuje větu
"Avoid relying solely on color to differentiate between objects,
indicate interactivity, or communicate essential information."
stránce Accessibility. Ve staženém `accessibility.json` se slovo
`solely on color` nevyskytuje. Je na stránce
`https://developer.apple.com/design/human-interface-guidelines/color`.
Věta platí, odkaz v repu je špatný.

## 1. Appleho model materiálu, doslova

Zdroj všech citací v oddílu 1.1 až 1.6 a 1.8:
`https://developer.apple.com/design/human-interface-guidelines/materials`.
Change log na téže stránce zaznamenává poslední změnu
`September 9, 2025 Updated guidance for Liquid Glass.`

### 1.1 Co materiál je

> "Materials help visually separate foreground elements, such as text
> and controls, from background elements, such as content and solid
> colors. By allowing color to pass through from background to
> foreground, a material establishes visual hierarchy to help people
> more easily retain a sense of place."

> "Apple platforms feature two types of materials: Liquid Glass, and
> standard materials."

Dvě rodiny, ne jedna. Papayai dnes zná jednu z nich a druhou má
půlku.

### 1.2 Funkční vrstva proti obsahové vrstvě

> "Liquid Glass forms a distinct functional layer for controls and
> navigation elements - like tab bars and sidebars - that floats above
> the content layer, establishing a clear visual hierarchy between
> functional elements and content. Liquid Glass allows content to
> scroll and peek through from beneath these elements to give the
> interface a sense of dynamism and depth, all while maintaining
> legibility for controls and navigation."

Tato věta je jádro celého plánu. Sklo je vrstva *nad* obsahem, ne
druhý způsob malovat obsah. Sklo, pod kterým nic neplyne, nemá
co dělat.

### 1.3 Zákaz v obsahové vrstvě

> "Don't use Liquid Glass in the content layer. Liquid Glass works
> best when it provides a clear distinction between interactive
> elements and content, and including it in the content layer can
> result in unnecessary complexity and a confusing visual hierarchy.
> Instead, use standard materials for elements in the content layer,
> such as app backgrounds."

Tady je věta, na kterou se dá stavět brána. Papayai ji dnes
dodržuje jen náhodou, viz oddíl 2.

### 1.4 Výjimka: přepínače a jezdce

> "An exception to this is for controls in the content layer with a
> transient interactive element like sliders and toggles; in these
> cases, the element takes on a Liquid Glass appearance to emphasize
> its interactivity when a person activates it."

Tři podmínky, které musí platit současně: (a) ovládání,
(b) přechodný interaktivní prvek, (c) právě když ho člověk
aktivoval. Papayai dnes splňuje (a) a (b), ale (c) ne úplně:
přepínač se sklení ve stavu `aria-checked="true"`, tedy trvale po
zapnutí, ne jen během aktivace. Viz oddíl 2, řádek 4.

### 1.5 Sklo používat střídmě

> "Use Liquid Glass effects sparingly. Standard components from
> system frameworks pick up the appearance and behavior of this
> material automatically. If you apply Liquid Glass effects to a
> custom control, do so sparingly. Liquid Glass seeks to bring
> attention to the underlying content, and overusing this material in
> multiple custom controls can provide a subpar user experience by
> distracting from that content. Limit these effects to the most
> important functional elements in your app."

První věta má klauzuli, kterou Papayai přehlíží: automaticky
přebírá to, co už je systémová součástka. V prohlížeči žádnou
systémovou součástku nemá, takže každý skleněný prvek v Papayai je
ručně napsaný ovladač a podléhá druhé větě. V osmi nosnících
`preview/liquid-vrstva.css:95-146` je sedm ručně psaných.

### 1.6 Dvě varianty

> "Liquid Glass provides two variants - regular and clear - that you
> can choose when building custom components or styling some system
> components."

> "The regular variant blurs and adjusts the luminosity of
> background content to maintain legibility of text and other
> foreground elements. Scroll edge effects further enhance
> legibility by blurring and reducing the opacity of background
> content. Most system components use this variant. Use the regular
> variant when background content might create legibility issues, or
> when components have a significant amount of text, such as alerts,
> sidebars, or popovers."

> "The clear variant is highly translucent, which is ideal for
> prioritizing the visibility of the underlying content and ensuring
> visually rich background elements remain prominent. Use this
> variant for components that float above media backgrounds - such as
> photos and videos - to create a more immersive content experience."

> "For optimal contrast and legibility, determine whether to add a
> dimming layer behind components with clear Liquid Glass:
>
> - If the underlying content is bright, consider adding a dark
>   dimming layer of 35% opacity.
> - If the underlying content is sufficiently dark, or if you use
>   standard media playback controls from AVKit that provide their own
>   dimming layer, you don't need to apply a dimming layer."

Papayai nemá pod funkcí vrstvou fotografii ani video. Varianta
clear nemá kam patřit a `--lg-clear` v návrhu zůstává nedefinovaný
záměrně, s komentářem. Jediné číslo, které tato stránka pro
materiál vydává, je 35 procent stmavé vrstvy, a to jen pro clear.
Papayai ho potřebuje na jiném místě, viz oddíl 3.

### 1.7 Struktura pod sklem

> "Use standard materials and effects - such as UIBlurEffect,
> UIVibrancyEffect, and BlendingMode.swift.enum - to convey a sense
> of structure in the content beneath Liquid Glass."

> "Choose materials and effects based on semantic meaning and
> recommended usage. Avoid selecting a material or effect based on
> the apparent color it imparts to your interface, because system
> settings can change its appearance and behavior. Instead, match
> the material or vibrancy style to your specific use case."

Standardní materiály nejsou náhradou skla. Jsou samostatnou vrstvou
s vlastní úlohou, a Apple je popisuje jako užitečné právě *pod*
sklem.

### 1.8 Standardní materiály a jejich tloušťka

> "In addition to Liquid Glass, iOS and iPadOS continue to provide
> four standard materials - ultra-thin, thin, regular (default), and
> thick - which you can use in the content layer to help create
> visual distinction."

> "Thicker materials, which are more opaque, can provide better
> contrast for text and other elements with fine features."

> "Thinner materials, which are more translucent, can help people
> retain their context by providing a visible reminder of the
> content that's in the background."

Tabulka, kterou stránka uvádí jen pro tvOS, ale názvy jsou
platformní:

| Materiál | `Recommended for` |
| --- | --- |
| `ultraThin` | "Full-screen views that require a light color scheme" |
| `thin` | "Overlay views that partially obscure onscreen content and require a light color scheme" |
| `regular` | "Overlay views that partially obscure onscreen content" |
| `thick` | "Overlay views that partially obscure onscreen content and require a dark color scheme" |

Žádné číslo. Čtyři jména, žádný bod, žádný poměr krytí.

Vibrance:

> "Labels and fills both have several levels of vibrancy; separators
> have one level. The name of a level indicates the relative amount
> of contrast between an element and the background: The default
> level has the highest contrast, whereas quaternary (when it exists)
> has the lowest contrast."

> "Except for quaternary, you can use the following vibrancy values
> for labels on any material. In general, avoid using quaternary on
> top of the thin and ultraThin materials, because the contrast is
> too low."

Úrovně pro popisky: `label` (výchozí), `secondaryLabel`,
`tertiaryLabel`, `quaternaryLabel`. Úrovně pro výplně: `fill`
(výchozí), `secondaryFill`, `tertiaryFill`. Oddělovač má jedinou
výchozí hodnotu, "which works well on all materials".

Papayai má dnes tři úrovně textu
(`preview/design-system.css:29-31`) a žádný oddělovač jako token.
Tři úrovně odpovídají `label`, `secondaryLabel`, `tertiaryLabel`.
Jména se ale v repu neopakují, a to je chyba čitelnosti systému.

### 1.9 Přístupnost

> "The appearance of these variants can differ in response to certain
> system settings, like if people choose a preferred look for Liquid
> Glass in their device's settings, or turn on accessibility
> settings that reduce transparency or increase contrast in the
> interface."

Ze stránky
`https://developer.apple.com/design/human-interface-guidelines/accessibility`:

> "Platform Default control size Minimum control size iOS, iPadOS
> 44x44 pt 28x28 pt"

A o kontrastu:

> "If your app doesn't provide this minimum contrast by default,
> ensure it at least provides a higher contrast color scheme when
> the system setting Increase Contrast is turned on."

Pozor na přesnost: Apple mluví o *nastavení platformy*, ne o media
dotazu. `preview/liquid-vrstva.css:210-226` to přiznává a píše, že
WebKit `prefers-reduced-transparency` číst neumí. To zůstává pravda
i po přestavbě. Viz oddíl 7, otázka 2.

### 1.10 Barva

Ze stránky
`https://developer.apple.com/design/human-interface-guidelines/color`:

> "By default, Liquid Glass has no inherent color, and instead takes
> on colors from the content directly behind it."

> "Liquid Glass appears more opaque in larger elements like sidebars
> to preserve legibility over complex backgrounds and accommodate
> richer content on the material's surface."

> "Apply color sparingly to the Liquid Glass material, and to symbols
> or text on the material. If you apply color, reserve it for
> elements that truly benefit from emphasis, such as status
> indicators or primary actions. To emphasize primary actions, apply
> color to the background rather than to symbols or text."

> "Avoid relying solely on color to differentiate between objects,
> indicate interactivity, or communicate essential information."

### 1.11 Sklo na skle

**HIG to neřeší.** Žádná věta na stránce materials nezakazuje
pokládat sklo na sklo. Zákaz plyne ze dvou citací, které spolu
dávají smysl: z `1.2` plyne, že sklo je jedna vrstva nad obsahem,
a z `1.5` plyne omezení na nejdůležitější funkční prvky. Dvě
skleněné plochy v sobě nejsou dvě vrstvy, jsou dvě instance té
samé vrstvy a obsah pod nimi zhasne.

Toto pravidlo si repo už zapsalo, jen jinde než kde platí:
`preview/liquid-vrstva.css:138` píše "Sklo, které leží na skle, není
vrstva, je to chyba". V repu je ale vykrojené jen na toolbary
(`preview/liquid-vrstva.css:157-165`) a na otevřená menu nikdo
neořešil. Viz oddíl 2, řádek 9.

## 2. Kde dnešní implementace odporuje Apple, po prvcích

Každý řádek má měření nebo soubor a řádek. Měřeno 28. září 2026,
Playwright, sestavené `index.html` přes `file://`, `body` =
`app skin-den plochy` a `app skin-den plochy liquid`.

**Tato tabulka je historie a zůstává tak.** Třída `plochy` v ní uvedená už
na těle stránky není, viz `2.2`; dnešní tělo nese `app skin-den` nebo
`app skin-noc`, plus `liquid`, a sklo je zapnuté. Čísla se znovu
nepočítala.

### 2.0 Naměřený stav, čísla

| Měření | 1440x900 | 402x874 |
| --- | --- | --- |
| prvků v DOM | 11510 | 7477 |
| skleněných prvků vykreslených, `.liquid` vypnuto | 0 | 0 |
| skleněných prvků v DOM, `.liquid` zapnuto | 111 | 74 |
| prvků obsahové vrstvy (`.q-karta`, `.deska-bok`, `.sk-plat`, `.q-seznam`, `.list`, `.stat`, `table.q-tabulka`) | 381 | 344 |
| z nich s `backdrop-filter` | 0 | 0 |
| skleněných prvků vykreslených, součet přes 42 obrazovek | 67 | 67 |
| sklo ležící na skle (`.q-ucet-nabidka` uvnitř `.dock`) | 37 | 0 |

Rozložení 67 vykreslených skleněných prvků podle obrazovky je
stejné na obou šířkách:

| Počet skla na obrazovce | Počet obrazovek | Které |
| --- | --- | --- |
| 0 | 3 | `s-uvod`, `s-zapis`, `s-prihlaseni` |
| 1 | 29 | vždy jen `.dock` |
| 2 | 6 | `s-kasa`, `s-radar`, `s-nabidky`, `s-sliby`, `s-pipeline`, `s-klientplus` |
| 3 | 2 | `s-seo` (dock a dva `.crm-toolbar`), `s-report` (dock a dva `.q-tabs`) |
| 7 | 1 | `s-nastaveni` (dock a šest `.q-vypinac`) |
| 13 | 1 | `s-knihovna` (vzorník) |

Tedy: 29 obrazovek ze 42 má sklo přesně na jednom místě, a to na
liště. Sklo jako materiál celé aplikace neexistuje. Výjimkou jsou
tři obrazovky, kde sklo není nikde, a dvě, kde je na třech
místech současně.

### 2.1 Neuomorfní podklad, proti `1.3`

`preview/neu.css:18-27` definuje 24 barevných tokenů pro jeden
světelný reliéf, `preview/neu.css:29-35` totéž pro noc, a
`preview/neu.css:37-51` hloubkové recepty
(`--neu-out`, `--neu-in`, `--neu-float`, `--neu-key`) plus
`--neu-face`. `preview/neu.css:151` dává celé obrazovce
`background:#d5dbe2` ve Dni, `:152` `#202832` v Noci.

Čísla řádků v této větě jsou opravená 2. říjnu 2026. V době měření
28. září 2026 ukazovala na `preview/neu.css:2-12`, `:13-20` a `:21-51`;
soubor mezitím přebyl tokeny `--mat-*` a posunul se.

Živý `materials.json` neobsahuje slovo `neumorph`, `skeuomorph`
ani `emboss`, ani jednou. **HIG to neřeší.** Neumorfismus není
odmítnutý, není řešený. Je mimo slovník.

Z původního odstunce zde platí **jen první věta**. Ta druhá, že obsahová
vrstva musí používat standardní materiály, byla 28. září 2026 výzva a dnes
je hotová věc.

Změna 29. září 2026, potvrzená 2. říjnu 2026 v kódu: **obsahová vrstva už
reliéf nenese, nese standardní materiály.**

- `preview/design-system.css:82-85` má čtyři standardní materiály
  `--mat-ultrathin`, `--mat-thin`, `--mat-regular`, `--mat-thick`,
  `preview/design-system.css:114-116` tři úrovně výplně `--mat-fill-1`
  až `--mat-fill-3` a `:124` jeden oddělovač `--mat-separator`.
- Karta, seznam a plát ty tokeny nesou. `preview/neu.css:160-163` je
  `body:is(.skin-den,.skin-noc) :is(.neu-card,.q-karta,.sk-plat)` s
  `background:var(--mat-regular)`, `border:1px solid var(--mat-separator)`
  a `box-shadow:none !important`. Seznam dostává totéž na
  `preview/neu.css:167-176`.
- Důkaz proti tomu, že je to jen komentář: `preview/app.js:2321-2323`
  to píše výslovně. "OBSAHOVA VRSTVA UZ MATERIAL NENI SKLO: od 29. zari
  2026 nesou karty, seznamy, tabulky a prekryvy standardni materialy
  `--mat-*` ... takze obsah neni skleneny ani reliefni."
- Starý reliéf zůstal jen na ovládání a na plovoucí ploše. `preview/neu.css:71-77`
  uvádí žebřík `--sk-*` a píše, že obsah dostal `--mat-*` místo nich.

Neuorfní podklad ale zůstává a je vědomý: `preview/neu.css:151-152` dává
celé obrazovce `background:#d5dbe2` ve Dni a `#202832` v Noci. To je
podklad pod standardními materiály, ne obsahová vrstva sama.

### 2.2 Kaskáda stojí na `body:is(.skin-den,.skin-noc)`, proti `1.3`

**Opraveno 2. říjnu 2026.** Tato věta byla 28. září 2026 pravdivá a dnes
neplatí. Třída `plochy` se na tělo stránky nepřidává a nepřidávala by se
v žádném stavu.

Co je dnes v kódu:

- `preview/app.js:2306` suná ze těla `skin-den`, `skin-noc` i `liquid` a pak
  `preview/app.js:2307-2312` nasadí právě jednu kůži, ruční
  `skin-den`/`skin-noc`, jinak podle `prefers-color-scheme`.
  `preview/app.js:2327` nasadí `liquid` jen podle `n.liquid`.
- Kaskáda stojí na `body:is(.skin-den,.skin-noc)`. Důkaz mimo slova:
  `preview/neu.css:151` je
  `body:is(.skin-den,.skin-noc) .screen { background:#d5dbe2 }`,
  `preview/pohyb.css:1463-1465` je reset
  `body:is(.skin-den,.skin-noc) * { box-shadow: none !important }`
  a `preview/surface.css:392` totéž pro `prefers-reduced-motion`.
- Klíč `nastaveni.plochy` v repu zůstává, ale už kůži neřídí.
  `preview/data.js:6318` ho po migraci natvrdo přepisuje na `false` a
  `preview/moduly/50-system.js:568-571` říká, že je to legacy stav bez
  ovladače. Přepínač v Nastavení je jediný živý, a to
  `data-klic="liquid"` v `preview/screens/13-nastaveni.html:725`.

Z původního znění zůstává platit měření podkladu:
`preview/neu.css:151` dává `.screen` barvu `--neu-bg`, naměřeno
`rgb(213, 219, 226)`, tedy `#d5dbe2`, což je přesně `--neu-bg`
z `preview/neu.css:19`.

Druhá oprava, stejného data: **výchozí stav už sklo má.** Měření
28. září 2026 říkalo "výchozí stav aplikace má 0 skleněných prvků", protože
tehdy byl `liquid` vypnutý. Dnes je `liquid: true` v
`preview/data.js:255` a to vyžaduje brána `vzhled`, která na startu tvrdí,
tělo sklo nese (`preview/vzhled-test.js:450`). Výchozí stav tedy není
"celá plocha je jeden reliéf", ale "reliéfový podklad, standardní materiály
v obsahu a sklo na ovládání".

Zbývá z toho oddílu jedno tvrzení o dnešku, které **platí dál**: obsah
prokluzuje pod funkční vrstvou (`1.2`) je pořád pravda, jen už ji nenese
nulový počet skleněných prvků, ale nosiče z `preview/liquid-vrstva.css:160`.

### 2.3 Přepínač Liquid Glass, proti `1.4`

`preview/knihovna.css:1672-1679` sklení přepínač ve stavu
`[aria-checked="true"]`. Naměřeno: 12 `.q-vypinac` v DOM, 7 ve
stavu zapnutém, 6 vykreslených s `backdrop-filter`
`blur(8px) saturate(1.4)` na `s-nastaveni`.

Apple píše "when a person activates it". Přepínač ve stavu
zapnutém není aktivovaný prvek, je to uložený stav. Sklenění
trvale zapnutého přepínače je dnes obrazcový, ne interaktivní
odpověď.

Komentář v `preview/knihovna.css:1663-1667` to přiznává a volí
jinou cestu: sklo jen ve stavu zapnutém, "protože jinak by sklo
lezelo na každém přepinaci v seznamu". To je argument ze `1.5`,
přepsaný do podmínky `1.4`. Rozdíl je ten, že `1.5` mluví o
tom, *kolik* prvků smí být skleněných, a `1.4` mluví o tom, *kdy*.
Dnes je splněno `1.5` za cenu toho, že `1.4` neplatí.

### 2.4 `!important` na skle, proti struktuře kaskády

`preview/pohyb.css:1455-1460`:

```
.plochy *,
.plochy *::before,
.plochy *::after {
  box-shadow: none !important;
  text-shadow: none !important;
}
```

Toto pravidlo je důvod, proč skleněné vrstvy nesou `!important` na
všech pěti deklaracích (`preview/liquid-vrstva.css:97-106` a
dále). Je to pořadač kaskády, ne materiál. Zůstane, i po přestavbě,
a je napsáno v `preview/pohyb.css:1417-1449` jako záměr
s měřením, ne jako zvyk.

Ale pravidlo, které říká "v této kůži nemá žádný prvek stín",
a pravidlo, které říká "tenhle prvek stín má", jsou dvě pravidla
na jednom místě. Po přestavbě má být `.plochy` zrušené jako
předpona a `.plochy *` s tím, viz oddíl 4.

### 2.5 Dvě výplně skla, proti `1.8`

`preview/design-system.css:21-22` má `--lg-glass-fill` 0,42 a
`--lg-glass-fill-elevated` 0,62. Komentář
`preview/design-system.css:71-78` je odvozuje ze dvou vět
HIG ("significant amount of text" a "Thicker materials, which are
more opaque").

Odvození je poctivé, ale je to odvození. Apple popisuje čtyři
standardní materiály jménem a říká, že tlustší je krytější.
Čísla 0,42 a 0,62 jsou v repu vymyšlená a zakomentovaná, a
komentář to přiznává slovy "HODNOTY DOLŮ JSOU ZMĚŘENÉ, NE
ODHADnuté" (`preview/design-system.css:12`), tedy je to měření
kontrastu, ne měření proti Apple. V návrhu oddílu 3 dostávají
jména, ne čísla.

### 2.6 Lesk na hraně, proti `1.10`

`preview/design-system.css:24` `--lg-glass-highlight`
`rgba(255, 255, 255, 0.85)`, použitý jako
`border-top-color` na všech skleněných nosnících
(`preview/liquid-vrstva.css:103` a dále). Totéž v etalonu jako
`--material-hrana-hore` (`preview/etalon.css:706`, hodnota
`rgba(255, 255, 255, 0.85)`), `--material-hrana-bok`,
`--material-hrana-dole` a `--material-hrana-tma`
(`preview/etalon.css:707-709`), plus `--material-lesk`
(`preview/etalon.css:718-720`) jako spád na pseudoprvku.

Apple k hraně skla žádné číslo nevydává a barvu skla popisuje
opačně: "By default, Liquid Glass has no inherent color, and instead
takes on colors from the content directly behind it." Bílá hrana
dole je vymyšlená. V návrhu jde pryč, viz oddíl 3.

### 2.7 Neumorfní tokeny přepisují skleněné, proti `1.2`

`preview/neu.css:45` (v runtime, viz oddíl 2.9):

```
--lg-text-primary:var(--neu-ink); --lg-text-secondary:var(--neu-ink-2); --lg-text-tertiary:var(--neu-ink-3);
```

Naměřeno v prohlížeči: `--lg-text-primary` = `#1d2834`,
`--lg-text-secondary` = `#3d4e60`, `--lg-text-tertiary` = `#44536a`.
Všechny tři jsou barvy reliéfu, ne barvy skla. Sklo tak dnes dědí
neumorfní text.

To je jediný bod, kde se dva jazyky přímo míchají, a je
nejkřehčí.

### 2.8 Hranice skleněné lišty, proti `1.10`

Naměřeno na `s-kasa` při zapnutém `liquid`:

| Veličina | 1440x900 | 402x874 |
| --- | --- | --- |
| rozměr `.dock` | 264x900 | 370x76 |
| `background-color` | `rgba(255, 255, 255, 0.42)` | `rgba(255, 255, 255, 0.42)` |
| `backdrop-filter` | `blur(24px) saturate(1.6)` | `blur(24px) saturate(1.6)` |
| `border-top` | `1px rgb(29, 40, 52)` | `1px` oklab, krytí 0,2 |
| `border-radius` | `0px` | `18px` |

Tři věci neodpovídají tomu, co má být výchozí stav:

1. Hrana není skleněná. `rgb(29, 40, 52)` je `--neu-ink`
   (`preview/neu.css:4`), tedy barva reliéfu, ne
   `--lg-glass-border` a ne `--lg-glass-highlight`. Pravidlo
   `border-top-color: var(--lg-glass-highlight) !important`
   z `preview/liquid-vrstva.css:103` je na 1440 přebito něčím
   silnějším. Kdo to je, je třeba dohledat, ne hádat.
2. Zaoblení na 402 je `18px`, to je `--neu-radius-m`
   (`preview/neu.css:22`), hodnota z reliéfu. Na 1440 je nula,
   tedy plná výška lišty bez zaoblení. Skleněná lišta má dnes
   dvě různé geometrie podle šířky a obě jsou z druhého systému.
3. `--r-l` v runtime 28px, čtyři deklarace v repozu
   (`preview/etalon.css:1596`, `:6446`, `preview/surface.css:111`,
   `preview/neu.css:49`). Zaoblení nemá jediný vlastník.

### 2.9 Sklo na skle, proti `1.11`

Naměřeno při zapnutém `liquid` na 1440x900: 37 prvků
`.q-ucet-nabidka` leží uvnitř `.dock` a obojí má
`backdrop-filter`. Jeden na každé obrazovce, která má lištu.
Výjimka z `preview/liquid-vrstva.css:157-165` vyjmenovává jen
`.console-toolbar` a `.crm-toolbar`, ne `.q-nabidka`.

Na 402x874 je těchto prvků 0, protože lišta dole nemá vlastní
účet. Problém je tedy jen na stole, ale je tam v plném rozsahu.

Když se účetní menu otevře, sedí sklo na skle. To je přesně to,
co `preview/liquid-vrstva.css:138` označuje za chybu, a to, co
`1.11` odvozuje z `1.2` a `1.5`.

### 2.10 Obsahová vrstva, proti `1.3`

**Opraveno 2. říjnu 2026.** Nadpis oddílu i věta "chybějící obsahová vrstva"
byly 28. září 2026 pravdivé a dnes ne. V `--lg-*` slovníku je stále jen
funkční vrstva, ale obsahová vrstva už má vlastní tokeny mimo `--lg-*`:

- `preview/design-system.css:82-85` čtyři standardní materiály
  `--mat-ultrathin`, `--mat-thin`, `--mat-regular`, `--mat-thick`,
  což jsou přesně čtyři materiály, které Apple podle `1.8` jmenuje
  (`ultra-thin`, `thin`, `regular`, `thick`),
- `preview/design-system.css:103-105` tři úrovně popisku
  `--mat-label-1` až `--mat-label-3`,
- `preview/design-system.css:114-116` tři úrovně výplně `--mat-fill-1`
  až `--mat-fill-3`,
- `preview/design-system.css:124` jeden oddělovač `--mat-separator`,
  který je jediné jméno, jež dnes oddělovač v repu má.

Žádný z těchto tokenů není pouze slovník: viz `2.1`, kde je důkaz
v `preview/neu.css:160-163` a `:167-176`.

Z původního odstupu zde zůstává platit, že `.lg-card`
(`preview/design-system.css:218-231`) je jediná skleněná třída, která by
patřila do obsahu, a `preview/neu.css` ji záměrně vynechává ze seznamu
skinových ploch. Důvod se ale 2. říjnu 2026 změnil z "aby se nedostala do
vrstvy" na to, že v repu není ani jeden výskyt `class="... lg-card ..."`
a `preview/neu.css:155-158` píše, že přidat jednu třídu by ji bez varování
hodilo do seznamu. Třída je tedy stále nepoužitá, ale už není zakázaná.

### 2.11 Jeden oddělovač, chybějící vibrance podle `1.8`

**Opraveno 2. říjnu 2026.** Tvrzení "Papayai oddělovač jako token nemá" bylo
28. září 2026 pravdivé a dnes ne. Oddělovač má jedno jméno:
`--mat-separator` v `preview/design-system.css:124`, denní hodnota
`rgba(48, 64, 82, 0.34)` v noci `rgba(218, 232, 246, 0.3)`. Důkaz, že ho
obsahová vrstva nese: `preview/neu.css:162` je
`border:1px solid var(--mat-separator)` na kartách a `preview/neu.css:174`
na seznamech.

Vibrance pořád chybí, to tvrzení zůstává. Co z původní dvojice jmen zůstalo:
`--rule-d` a `--neu-table-border` v repu dál existují vedle
`--mat-separator` jako tři různé oddělovače, ne dva. Chybí ale společná
konvence, ne token.

### 2.12 `prefers-reduced-transparency` větev

`preview/liquid-vrstva.css:227-251` a `:257-278` jsou dvě větve
pro sníženou průhlednost a zvýšený kontrast. Odpovídají `1.9` a
`preview/neu.css:306-318` má třetí. Nejsou chybné. Chybí jim
počet prvků, ke kterým se vztahují: `227-251` pokrývá osm
selektorů z `95-146`, žádný z nich není karta, seznam ani graf.
Větev tedy řeší přesně ty prvky, které jsou jediné, kde Apple
snižování průhlednosti nepožaduje, protože na standardních
materiálech se průhlednost nesnižuje.

### 2.13 Stavové třídy, proti `1.7`

`preview/design-system.css:153-200` (`lg-loading`, `lg-empty`,
`lg-error`) jsou prvky obsahové vrstvy. Podle `1.3` patří na
standardní materiál, ne na sklo. Dnes jsou napsané ve slovníku
`--lg-*` a nejsou použité. Nejsou chybné, jsou mimo systém.

### 2.14 Shrnutí rozporů

Sloupec "dnes" v tabulce je opravený 2. říjnu 2026 proti kódu. Tři řádky
byly 28. září 2026 pravdivé a dnes ne, jeden vznikl nově.

| # | Tvrzení 28. září 2026 | Stav 2. říjnu 2026 | Soubor a řádek dnes | Co říká Apple |
| --- | --- | --- | --- | --- |
| 1 | obsahová vrstva je reliéf | **neplatí**, obsah nese `--mat-*` | `preview/neu.css:160-163` | `1.3`, `1.8`; o neumorfismu `HIG to neřeší` |
| 2 | výchozí stav nemá sklo | **neplatí**, `liquid: true` | `preview/data.js:255` | `1.2` |
| 3 | zapnutý přepínač je trvale skleněný | platí dál | `preview/knihovna.css:1672-1679` | `1.4` |
| 4 | sklo vždy s `!important` kvůli hvězdičce | platí dál, selektor se přejmenoval | `preview/pohyb.css:1463-1465` | kaskáda, ne HIG |
| 5 | dvě výplně skla | platí dál | `preview/design-system.css:21-22` | `1.8`, jména bez čísel |
| 6 | bílý lesk na hraně skla | platí dál | `preview/design-system.css:24` | `1.10` |
| 7 | skleněný text dědí barvu reliéfu | otevřené, neověřeno dnes | `preview/neu.css:45` už neobsahuje skleněný text | `1.10` |
| 8 | hrana skleněné lišty je barva reliéfu | otevřené, neověřeno dnes | `preview/liquid-vrstva.css:103` | `1.10` |
| 9 | 37 prvků skla na skle | měření ze 28. září 2026, neopakováno | `preview/liquid-vrstva.css:157-165` | `1.11` |
| 10 | 0 tokenů pro obsahovou vrstvu | **neplatí**, je jich 24 | `preview/design-system.css:82-124` | `1.3`, `1.8` |
| 11 | dva oddělovače, žádný společný | **neplatí**, `--mat-separator` existuje | `preview/design-system.css:124` | `1.8` |
| 12 | přístupnostní větev jen na skle | otevřené, neověřeno dnes | `preview/liquid-vrstva.css:227-278` | `1.9` |
| 13 | stavové třídy ve slovníku skla | platí dál | `preview/design-system.css:153-200` | `1.3` |

Řádky 7, 8 a 12 nebyly opravené, protože k jejich ověření je potřeba
přehrát měření v prohlížeči, což je mimo `python3 preview/_pomlcky.py`.
Zůstávají otevřené, ne opravené odhadem.

## 3. Cílový materiálový systém

### 3.1 Zásada k číslům

Každé číslo v tomto oddílu má uvedený původ, a to je jeden ze
dvou:

- **A** doslovná věta z Apple s odkazem,
- **M** vlastní měření prohlížečem nad sestavenou aplikací,
  uvedené místo a hodnota.

Kde je napsáno **HIG to neřeší**, hodnota se v kroku, který ji
zavádí, nejprve změří a zapíše jako M. Žádná hodnota nesmí do
repozitáře přijít z odhadu.

### 3.2 Slovo: co zůstává, co mizí, co vzniká

Zůstává beze změny, protože Apple o tom nevydává nic a hodnota
dnes funguje:

| Token | Dnes | Původ |
| --- | --- | --- |
| `--lg-blur-sm` | 8px | M, `preview/design-system.css:42` |
| `--lg-blur-md` | 16px | M, tam |
| `--lg-blur-lg` | 24px | M, tam; dnes v `preview/liquid-vrstva.css:105` |
| `--lg-blur-xl` | 40px | M, tam |
| `--lg-saturate-soft` | 140% | M, `:46` |
| `--lg-saturate-standard` | 160% | M, `:47` |
| `--lg-saturate-strong` | 180% | M, `:48` |
| `--lg-radius-*` | 8 až 999px | M, `:51-56`; `HIG to neřeší` |
| `--lg-space-*` | 4 až 48px | M, `:59-65`; mimo materiály |
| `--lg-font-*`, `--lg-line-*` | | M, `:69-78`; mimo materiály |
| `--lg-duration-*`, `--lg-easing-*` | | M, `:93-98`; mimo materiály |
| `--lg-safe-*` | `env()` | M, `:102-105`; mimo materiály |
| `--lg-z-*` | 1 až 100 | M, `:109-116`; mimo materiály |

Mizí, protože Apple větu, kterou by nesly, nevydává:

| Token | Proč pryč |
| --- | --- |
| `--lg-glass-highlight` (`:24`) | bílá hrana; `1.10`: "By default, Liquid Glass has no inherent color, and instead takes on colors from the content directly behind it." |
| `--lg-glass-border` (`:23`) | hrana skla nemá v HIG číslo ani předpis; `--material-hrana-*` v `preview/etalon.css:706-709` je tatáž vymyšlenina ve druhém souboru |
| `--lg-glass-fill-elevated` (`:22`) | dvě výplně nahrazené jmény `thin` a `regular` podle `1.8` |
| `--lg-glass-fill` (`:21`) | totéž, nahrazeno jménem varianty `regular` z `1.6` |
| `--lg-text-tertiary` (`:31`) | hodnota 0,38 krytí není Apple; jméno `tertiaryLabel` z `1.8` ano |
| `--lg-scrim` (`:25`) | viz 3.4, hodnota se mění na 35 procent |
| `--lg-shadow-sm`, `--lg-shadow-md`, `--lg-shadow-lg` (`:84-86`) | `HIG to neřeší`, číselný žebřík stínů; viz oddíl 5, brána `elevace` |
| `--lg-elevation-1/2/3` (`:87-89`) | totéž, a jsou to duplicitní kopie týchž tří zápisů |
| `--lg-btn`, `--lg-btn-primary`, `.lg-input` jako skleněné | `1.3`, ovládání v obsahu není automaticky sklo; výjimka je jen přepínač a jezdec z `1.4` |

Vzniká, protože tohle chybí:

| Token | Co nese | Původ hodnoty |
| --- | --- | --- |
| `--lg-regular` | výplň a rozostření varianty `regular` z `1.6` | M, krok 2 |
| `--lg-regular-label` | hranice, která drží hranu bez bílé cesty | M, krok 2 |
| `--mat-ultrathin` | standardní materiál `ultraThin` z `1.8` | M, krok 3 |
| `--mat-thin` | `thin` | M, krok 3 |
| `--mat-regular` | `regular` (výchozí) | M, krok 3 |
| `--mat-thick` | `thick` | M, krok 3 |
| `--mat-label-1` | `label` z `1.8` | M, krok 3 |
| `--mat-label-2` | `secondaryLabel` | M, krok 3 |
| `--mat-label-3` | `tertiaryLabel` | M, krok 3 |
| `--mat-fill-1` | `fill` | M, krok 3 |
| `--mat-fill-2` | `secondaryFill` | M, krok 3 |
| `--mat-separator` | oddělovač, jediná hodnota pro všechny materiály z `1.8` | M, krok 3 |

Čtyři úrovně vibrance pro popisky (`quaternaryLabel`) se
nezavádějí. `1.8` říká "avoid using quaternary on top of the thin
and ultraThin materials, because the contrast is too low" a Papayai
má `--mat-thin` i `--mat-ultrathin` ve slovníku. Zavést čtvrtou
úroveň by znamenalo mít v systému token, který se nesmí použít
vedle dvou dalších.

### 3.3 Cílový zápis, `--lg-*` pro funkční vrstvu

```css
/* Funkční vrstva. Jediný nositel skla v repu.
   Zdroj pravdy:
   "Liquid Glass forms a distinct functional layer for controls and
   navigation elements - like tab bars and sidebars - that floats
   above the content layer"
   https://developer.apple.com/design/human-interface-guidelines/materials
   Hodnoty jsou změřené, ne odhadnuté. Apple rozostření ani krytí
   výplně neuvádí, takže žádné číslo tady nemá předpis. */
:root, body.skin-den {
  --lg-regular: rgba(255, 255, 255, 0.42);           /* M: 28. 9. 2026 */
  --lg-regular-label: rgba(15, 23, 42, 0.16);       /* M: 28. 9. 2026 */
  --lg-dim: rgba(0, 0, 0, 0.35);                    /* A, 1.6 */
  /* clear se nezavádí. "Use this variant for components that float
     above media backgrounds - such as photos and videos". Papayai
     nemá pod funkcí vrstvou médium. */
}
```

`--lg-dim` je jediné procento na celé stránce materials a patří
do `--lg-dim`, ne do výplně. Použije se výhradně tam, kde HIG
říká, že je dimming potřeba, tedy nikde, dokud nepřibude médium.
Dnes se používá jako `--lg-scrim` v modalu, a to je použití jiné,
než jaké Apple popisuje. Viz oddíl 7, otázka 3.

### 3.4 Cílový zápis, `--mat-*` pro obsahovou vrstvu

```css
/* Obsahová vrstva. "Instead, use standard materials for elements in
   the content layer, such as app backgrounds."
   Čtyři materiály, čtyři jména z materials, žádné číslo odhadnuté.
   "HIG to neřeší" pro krytí i rozostření, proto je každá hodnota
   měřená: minimální krytí, při kterém text právě drží 4,5:1
   (A, accessibility: "Up to 17 pts All 4.5:1"). */
:root, body.skin-den {
  --mat-ultrathin: ...;   /* M, krok 3 */
  --mat-thin:      ...;   /* M, krok 3 */
  --mat-regular:   ...;   /* M, krok 3, výchozí */
  --mat-thick:     ...;   /* M, krok 3 */
}
body.skin-noc { /* tytéž čtyři, jiné barvy, tatáž měření */ }
```

Který materiál kam patří, je z názvu a z tabulky v `1.8`:
`ultraThin` pro celé obrazovky ve světlém, `thin` pro překryvné
pohledy ve světlém, `regular` pro překryvné pohledy bez
požadavku na barvu, `thick` pro překryvné pohledy v tmavém.
Papayai má všechny čtyři situace a dnes nemá ani jednu.

### 3.5 Co s geometrií

Zaoblení: `HIG to neřeší`. Dnes jsou čtyři vlastníci hodnoty
(`preview/etalon.css:1596`, `:6446`, `preview/surface.css:111`,
`preview/neu.css:49`) a v runtime `--r-l` = 28px. Krok 2 nejprve
změří, jaké zaoblení má každý skleněný nosník naměřeně
(dock 0px na 1440, 18px na 402, lišta vzorku, přepínač
`border-radius: var(--r-plny)` z `preview/knihovna.css:1622`),
a pak rozhodne jeden vlastník. Necele čtyř a nehádat.

Elevace: `HIG to neřeší`. Žebřík zůstáváPapayai vlastní
(`preview/elevace.js:93-99` a `:196-219`), ale musí být
přečtený, ne zdvojený. Dnes `--lg-shadow-sm/md/lg`
(`preview/design-system.css:84-86`) a `--lg-elevation-1/2/3`
(`:87-89`) jsou devět deklarací, z nichž šest je doslovná kopie
týchž tří zápisů. Kopie se odstraní, žebřík má mít tři
zápisy, ne devět deklarací.

Rozostření: 24px zůstává, protože je to měřená hodnota dnešního
vzhledu a změna bez nového měření by byla stejná vymyšlenina,
jen s jiným číslem.

## 4. Seznam změn po souborech

Každý řádek má důvod s odkazem na oddíl 1 a riziko. Soubory v
oddílu 4 se v tomto plánu neupravují.

**Stav 2. říjnu 2026.** Tabulka vznikla 28. září 2026 a je seznamem
chybějících změn, ne záznamem o tom, jak vypadá `main`. Čtyři skupiny
řádků jsou hotové a jejich selektory v kódu už nejsou v uvedeném tvaru:

- `4.3` řádek `:52` a `:57-60` až `:118`: `body.plochy .screen` i přepisy
  obsahové vrstvy z reliéfu na `--mat-*`. Dnes
  `preview/neu.css:151` a `:160-163`.
- `4.5` celý sloupec `plochy`: selektory `.plochy *`, `body.plochy::after`,
  `.plochy .screen` i dlouhý výčet `.plochy .X` z těla stránky zmizely.
  Dnes `preview/pohyb.css:1463-1468` stojí na
  `body:is(.skin-den,.skin-noc) *` a komentuje to na `:1452-1458`.
  Řádek o oddílu "POHYB DRUHÉHO VZHLEDU" zůstává otevřený, ten soubor
  ještě existuje.
- `4.6` řádek `:330` `STROP_MIMO_SKEU` zůstává na `main`, protože
  `preview/elevace.js:192` ho stále skládá pod `body:is(.skin-den,.skin-noc)`,
  ne pod `plochy`.
- `4.6` řádek `:702-705` `REZIMY`: dnes už ne `app skin-den plochy`, ale
  `preview/elevace.js:700-702` má `app skin-den liquid` a
  `app skin-noc liquid`, tedy přesně ta kombinace, kterou tabulka žádala.

Zbývající řádky jsou návrhy a zůstávají návrhy.

### 4.1 `preview/design-system.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| Sloupec 5 skleněných tokenů (`:21-25`) nahradit jedním `--lg-regular`, `--lg-regular-label` a `--lg-dim` | `1.6`, `1.10`; 66 tokenů, 0 pro obsah | střední: `--lg-glass-fill` čtou `preview/liquid-vrstva.css:97,113,124,140,230,235,240,245,260,265,272` a `preview/knihovna.css:1673` |
| Zmenšit blok textu ze tří na dva tokeny a přejmenovat na `label` a `secondaryLabel` z `1.8` | `1.8` jmenuje úrovně, papyajské jména je nekopírují | nízká: dvě tři místa čtení |
| Vymazat `--lg-glass-highlight` (`:24`) | `1.10` | střední: čtou `preview/liquid-vrstva.css:103,115,126,142,161,275` a `preview/knihovna.css:1675` |
| Sloupec `--lg-shadow-*` a `--lg-elevation-*` (`:84-89`) sloučit na tři zápisy | `HIG to neřeší`, duplikát | nízká pro CSS, ale viz 5.2, brána `elevace` |
| Přidat blok `--mat-*` pro čtyři standardní materiály, tři úrovně popisků, tři výplně a jeden oddělovač | `1.3`, `1.8` | **hotovo**, viz stav oddílu 4. Tokeny jsou v `preview/design-system.css:82-124` a čtou je `preview/neu.css`, `preview/surface.css` a `preview/kokonut.css` |
| `.lg-card` (`:218-231`) přepsat z `--lg-*` na `--mat-*` a zrušit jako skleněnou | `1.3`; 2. říjnu 2026 nepoužitá a nezakázaná, viz `2.10` | nízká, v markupu 0 výskytů |
| `.lg-btn`, `.lg-btn-primary` (`:232-254`) nechat na standardním materiálu, ne na skle | `1.3` | nízká, v markupu 0 výskytů |
| `.lg-loading`, `.lg-empty`, `.lg-error` (`:153-200`) přepsat na `--mat-*` | `2.13` bod 13, `1.3` | nízká, v markupu 0 výskytů |
| Větev `prefers-reduced-transparency` na `.screen` (`:308-325`) přepsat na `--mat-regular` | `1.9`; dnes zaručuje, že pole čitelná, což už řeší materiál | nízká |
| komentář v hlavičce (`:1-5`) přepsat: dnes tvrdí, že žádné pravidlo tokeny `lg-` nečte, což po kroku 2 není pravda | vlastní tvrzení, ne HIG | žádná |

### 4.2 `preview/liquid-vrstva.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:95-107` nahradit výplní `--lg-regular` | `1.6` | střední |
| `:112-119` (dock a FAB) sloučit s `:95-107` | dnes dva bloky se stejnými pěti deklaracemi | nízká |
| `:123-130` (menu) přepsat z `--lg-glass-fill-elevated` na `regular` | `1.6` říká, že `regular` je pro "alerts, sidebars, or popovers", a `--lg-dim` je pro `clear`; menu je popover, takže správná varianta je `regular`, ne dvojí výplň | nízká |
| `:139-146` (toolbary) ponechat | `1.2` jmenuje tab bars a sidebars, toolbar je totéž | nízká |
| `:157-165` doplnit o `.q-nabidka` v `.dock` | `1.11`; 37 prvků, viz 2.9 | střední: chyba bude vidět jen při otevření účetního menu, žádná dnešní brána to nehlídá |
| `:172-174` (barva FAB) ponechat | `1.10` "Help ensure legibility by using vibrant colors on top of materials" | nízká |
| `:185-208` komentář přepsat: seznam "co sklo není" je správný, ale dnes neplatí pro karty, protože karty nemají sklo vůbec, mají reliéf; po kroku 3 bude platit | `1.3` | žádná, jen text |
| `:227-251` a `:257-278` rozšířit o `--mat-*` nosiče | `1.9`; dnes pokrývají jen skleněné prvky | střední: dvě větve × dva stavy musí souhlasit |
| Hlavička (`:1-6`) a blok o stropu (`:30-52`) přepsat | `:37-42` tvrdí "v celem souboru je JEDINY hodnotny stin, jeden retezec" a počítá s tím | žádná |

### 4.3 `preview/neu.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| Zrušit přepis `--lg-text-*` na `:45` | `1.10`; dnes skleněný text dědí barvu reliéfu, viz 2.7 | střední: po zrušení se barva textu na skle změní, je to jediný bod smíchání dvou systémů |
| `:52` `body.plochy .screen` nahradit standardním materiálem | `1.3` | **hotovo**, viz stav oddílu 4. Dnes `preview/neu.css:151-152` |
| `:57-60`, `:63-74`, `:101-108`, `:118`, `:269-277` přepsat z reliéfu na `--mat-*` | `1.3`, `1.8` | **hotovo pro karty, seznamy a plát**, viz stav oddílu 4. Dnes `preview/neu.css:160-163` a `:167-176`; počet 381 je z 28. září 2026 |
| `:120-123` studny, `:124-151` tlačítka, `:176-195` plná tlačítka | `1.4`; tlačítko není přepínač ani jezdec | střední; studny a pole jsou 2. říjnu 2026 na `--mat-fill-1`, viz `preview/neu.css:229`, otevřené |
| `:250` dialogy a plachty na `regular` | `1.8`, tabulka: `regular` je "Overlay views that partially obscure onscreen content" | **hotovo**, dnes `preview/neu.css:383-384`, v Noci `--mat-thick` |
| `:262-264` `.neu-toggle` | `1.4` je výjimka, ale jen během aktivace | **hotovo**, dnes `preview/neu.css:402-403` na `--mat-fill-1` a `--mat-thick` |
| `:306-318` větev `prefers-contrast` ponechat, přepsat na `--mat-*` | `1.9` | nízká, otevřené |
| `:1` komentář "Console material" nahradit | po přesunu na větev je větev jiná | žádná |

Poznámka k rozsahu. `preview/neu.css` má 318 řádků a je
výchozí kůže celé aplikace podle
`docs/rebuild/decisions.md:114`. Jeho přesun na větev je krok
vlastního rozhodnutí vlastníka (`08-principles.md:651-667`,
otázky 4 a 5), ne tento plán. Tento plán říká, co musí být na
`main`, aby tam bylo podle Apple, a to je: `preview/neu.css` na
`main` nesmí být.

### 4.4 `preview/knihovna.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:1672-1679` sklenění přepínače omezit na `:active` nebo na `:focus-visible` namísto trvalého `[aria-checked="true"]` | `1.4` "when a person activates it" | střední: dnešní `:1673` dává `background: var(--akcent)`, což je zvýraznění stavu, ne materiál, a to zůstane |
| `:1675` bílý lesk pryč | `1.10` | nízká |
| `:1685-1688` barva knoflíku na zapnutém přepínači | `1.10` "Avoid relying solely on color to differentiate between objects" | nízká, dnes je to i tak, poloha nese stav |
| `:1614-1649` geometrie 40x24 s cílem 44 | A, accessibility: "iOS, iPadOS 44x44 pt" | žádná, dnes správně |
| `:1651-1671` citaci opravit na živé znění z `1.4` | `0.4` | žádná |
| Celý soubor, 6189 řádků | vlastní barvy a reliéf, viz 4.1 a 4.3 | vysoké, viz 5.7 |

### 4.5 `preview/pohyb.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:1455-1460` `.plochy *` zrušit spolu s předponou `plochy` | kaskáda, ne HIG | **hotovo 30. září 2026**, dnes `preview/pohyb.css:1463-1465` |
| `:1415` `body.plochy::after` | totéž | **hotovo**, selektor v repu není |
| `:1462` `.plochy .screen` | totéž | **hotovo**, dnes `preview/pohyb.css:1469` `body:is(.skin-den,.skin-noc) .screen` |
| `:1463-1576` dlouhý výčet `.plochy .X` (objekt, pilulka, značka, přístroj, knoflík, studna, drážka, páčka, volič, datum, zaškrtávátko, úchop) | totéž | **hotovo**, dnes `preview/neu.css:160-176` na `--mat-*`; `:1479-1481` už v repu nejsou |
| `:2794-3346` celý oddíl "POHYB DRUHÉHO VZHLEDU" | totéž | vysoké, **zůstává**, soubor ho má dál |
| `:3115-3122` `--sk-zvednuti` | `:2062-2064` přiznává, že se v této kůži uplno umlčí, protože stín je zrušen | střední, otevřené |

Věta pod tabulkou platí dál a je dnes přesnější, ne byla: po odpojení
`plochy` jako předpony je `preview/pohyb.css` soubor o pohybu jednoho
systému, ale systém ten je kůže `skin-den`/`skin-noc`, ne `plochy`.
Druhý vzhled v něm zabírá zhruba polovinu souboru a zůstává tam.

### 4.6 `preview/elevace.js`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:180-192` čte `preview/surface.css` | tři žebříky v jednom souboru | nízká |
| `:196-219` `consoleZebrik` | recepty reliéfu; po přesunu na větev zůstávají jen pro `--mat-*` | střední |
| `:222-223` sloučení `ELEVACE_SKLO` a `ELEVACE_SKEU` | dnes tři žebříky v jednom objektu | střední |
| `:282` `STROP_MIMO = 11` | viz 5.2 | střední |
| `:330` `STROP_MIMO_SKEU = 2` | zrušit spolu s `plochy` | nízká, **zůstává**: `preview/elevace.js:191-192` skládá žebřík pod `body:is(.skin-den,.skin-noc)`, ne pod `plochy` |
| `:372` `STROP_MIMO_SKLO_APPKA = 13` | viz 5.2 | nízká |
| `:524-558` `KOMPONENTY` | 33 položek, z toho `['.q-vypinac, .lever', 'přepínač']` na `:531` je podle `1.4` jediný, kdo smí být skleněný v obsahu | střední |
| `:702-705` `REZIMY` | po přestavbě kombinace s `liquid` | **hotovo**, dnes `preview/elevace.js:700-702` `app skin-den liquid` a `app skin-noc liquid` |

### 4.7 Obrazovky, které si kreslí vlastní povrch

Devatenáct souborů v `preview/screens/` píše do svého vlastního
`--sk-*` tokenu přímo:

| Soubor | Výskyt | Co je to |
| --- | --- | --- |
| `preview/screens/09-kasa.html:804` | 1 | `background: var(--sk-plocha, var(--page))` na papíru Reportu |
| `preview/screens/43-soukromi.html:353` | 21 | `.sk-plat` v `<section class="q-sbaleni mt4 sk-plat">` |
| `preview/screens/49-ridic.html:56-57` | 8 | `background-color: var(--sk-plocha-barva)` a `background-image: var(--sk-plocha)` ve vlastním `style` |
| `preview/screens/39-automation-sends.html` | 3 | totéž |
| `preview/screens/44-cashflow.html` | 3 | totéž |
| `preview/screens/18-klient.html`, `32-github.html`, `38`, `40`, `42`, `47` | 1 až 2 | totéž |

Těchto 19 obrazovek je třeba přepsat stejně jako
`preview/etalon.css:7620-7623` a `preview/knihovna.css`, tedy na
`--mat-*`. Věta o `body.plochy`-selektorech je z 28. září 2026 a dnes
neplatí: `preview/screens/` má dnes 36 výskytů `body.plochy` a všechny
jsou uvnitř komentářů, žádný není v živém `!important` pravidle. Kaskáda
v těchto souborech stojí na `body:is(.skin-den,.skin-noc)`. Tvrzení, že se
jimi brány nehlídají, zůstává stejné.

Dále šest `.crm-toolbar` v `preview/liquid-vrstva.css:148-156`:
`preview/screens/17-klienti.html:2`, `19-nabidky.html:2`,
`20-sliby.html:2`, `45-pipeline.html:2`, `46-klient.html:2` a
`50-seo.html:5,8,11`. Hlavičkové toolbary smějí být skleněné
(`1.2`), panelové ne, a to rozlišení už v `157-165` je napsané
správně.

### 4.8 `preview/app.js`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:2285-2301` `nastavRezimy` | dnes `plochy` bezpodmínečně a `liquid` podle volby. Po přestavbě musí být `liquid` výchozí a `plochy` neexistuje | **hotovo**, dnes `preview/app.js:2306-2327`; `liquid` je výchozí v `preview/data.js:255` |
| `:2302-2306` barva lišty prohlížeče | bere `--page`, dnes `--neu-bg` | střední, otevřené |
| kód, který píše `localStorage` | `preview/data.js` `ZARIZENI_KLICE` podle `docs/rebuild/decisions.md:125-127` | **hotovo, ale opačně, než tabulka chtěla**: `preview/data.js:630` má `ZARIZENI_KLICE = ['skin', 'plochy', 'liquid', 'uvidel']`, tedy `plochy` ve výčtu zůstává. Jen už kůži neřídí: `preview/data.js:6318` ho po migraci natvrdo píše na `false` a `preview/moduly/50-system.js:568-571` ho označuje za legacy stav bez ovladače. Klíč zůstává čitelný, jak tabulka požaduje |

### 4.9 `preview/etalon.css`

| Co | Proč | Riziko |
| --- | --- | --- |
| `:671-720`, `:753-783` materiál a jeho lesk | `--material-*` je druhý, starý systém materiálu, žijící vedle `--lg-*` | vysoké: dvě sady materiálu v jednom repozitáři |
| `:815` `--r-sklo: 24px` | `HIG to neřeší` | nízká |
| `:817-819` `@supports` blok | fallback pro prohlížeč bez `backdrop-filter`, `--material` = `--material-prusvit` | střední |
| `:908-912` `.sheet.on` | překryvný pohled, `1.8` tabulka: `regular` | střední |
| `:1169-1173` `body.plochy .q-karta` | `1.3`; dnes výslovně ruší `backdrop-filter` na kartě, což je správné | nízká, jen předpona |
| `:1594-1597` a `:6444-6461` dva žebříky `--r-*` | `HIG to neřeší`; dnes čtyři deklarátory v repu | střední |
| `:6179` `--rule-d` a `preview/neu.css:10` `--neu-table-border` | `1.8` má jedinou hodnotu oddělovače; dnes jsou dva různé | nízká |
| `:6779-6783` `body.plochy .screen` | předpona | střední |
| `:6934-6947` `body.plochy .material, .dock, ...` | předpona | vysoké |
| `:7340-7400` dokumentovaná stupnice ZEM, PLÁT, LIST | popisuje systém, který po kroku 3 neexistuje; musí se přepsat na ZEM, MAT-ULTRA, MAT-THIN, MAT-REGULAR, MAT-THICK podle `1.8` | střední, je to text, ne kód |

## 5. Brány, které se rozbijí, a jak

Seznam bran je `prime/brany.js:67-170`. Zde jsou jen ty, kterých
se změna dotkne, s názvem klíče, souborem, pravidlem a tím, čím
má být.

### 5.1 `liquid-zapnuti` (`prime/brany.js:113-114`, `preview/liquid-zapnuti.cjs`)

Dnešní smlouva, jak ji popisují komentáře na `:114` a `:90-104`:
přepínač mění třídu na `těle`, `plochy` zůstává, `liquid` se
toggles, dock dostane průhlednou výplň a `backdrop-filter`.

Co se rozbije:

| Řádek | Co padne |
| --- | --- |
| `:90` | `assert.equal(pred.plochy, true, 'základ je neumorfismus: body musí mít plochy')` |
| `:92` | `assert.ok(pred.povrch, 'materiál neumorfismu musí být nastavený i bez Liquid Glass')`, kde `povrch` je `--neu-povrch` z `:53` |
| `:103` | `assert.equal(po.plochy, true, 'neumorfismus nesmí Liquid Glass vypnout')` |
| `:173-174` | totéž po reloadu |
| `:35` | čte `--lg-glass-fill` z doku, token v návrhu zaniká |
| `:86-87` | `aria-checked` musí být na začátku `false`; po přestavbě je výchozí stav opačný |

Nové pravidlo:

1. Přepínač už není přepínač vrstvy. Buď se z UI odstraní celý a
   `nastavRezimy` přestane `liquid` přidávat, nebo zůstane jako
   jediná volba a jeho výchozí stav se obrátí. Doporučení: odstranit
   z UI, protože podle `1.5` je sklo už jediný materiál funkční
   vrstvy a přepínat ho není co.
2. Místo `plochy` se kontroluje material token podkladu obrazovky.
3. Místo `--lg-glass-fill` se čte `--lg-regular`.
4. Nová kontrola: sklo nesmí být v obsahové vrstvě. Podle `1.3`.
   Konkrétně: na žádné obrazovce nesmí mít `backdrop-filter`
   žádný z `.q-karta`, `.deska-bok`, `.sk-plat`, `.q-seznam`,
   `.list`, `.stat`, `table.q-tabulka`. Dnes měří 0 z 381.
   Tato kontrola je stejná jako `08-principles.md:604-606` krok 10.

### 5.2 `elevace` (`prime/brany.js:127-128`, `preview/elevace.js`)

Dnes `REZIMY` na `:702-705` jsou dva: `app skin-den plochy` a
`app skin-noc plochy`, oba s `ELEVACE_SKEU` a
`STROP_MIMO_SKEU = 2` (`:330`). Kombinace
`plochy` + `liquid` se vůbec neměří, protože `STROP_MIMO_SKEU = 2`
je psáno pro stav bez skla, jak vyplývá z komentáře na `:335-346`
("Táž čísla vyšla nad sestavením S druhým vzhledem, do posledního
receptu shodně").

Co se rozbije: nic přímo, ale brána přestane měřit to, co bude
výchozí. Po přestavbě musí `REZIMY` obsahovat `app skin-den
liquid` a `app skin-noc liquid`, jinak se brána tváří zelená nad
vzhledem, který nikdo nepoužívá.

Nové pravidlo:

1. `REZIMY` (`:702-705`) nahradit dvojicí s `liquid` a žebříkem,
   který obsahuje skleněný recept a standardní materiály.
2. `consoleZebrik` (`:196-219`) přestat generovat recepty reliéfu
   pro `--mat-*`; recepty, které patří skle, jsou už
   `ELEVACE_SKLO` (`:93-99`).
3. `STROP_MIMO_SKEU` (`:330`) zrušit. `STROP_MIMO_SKLO_APPKA`
   (`:372`) ponechat, ale přepočítat po kroku 2, protože dnes
   měří 13 receptů mimo žebřík a to je číslo pro stav, který už
   nebude výchozí.
4. `STROP_MIMO` (`:282`, 11) je rohatka `preview/projdi.js`.
   `08-principles.md:348-352` zdůvodňuje, proč se nezvedá.
   Tady platí totéž: zrušení `plochy` smaže recepty reliéfu a
   číslo smí jen klesnout. Změna naopak je chyba.
5. `KOMPONENTY` (`:524-558`): položka `['.q-vypinac, .lever',
   'přepínač']` (`:531`) musí být jediná položka, u které brána
   dovolí `backdrop-filter`. To je `1.4`.

### 5.3 `shoda` a `shoda-skeu` (`prime/brany.js:131-134`, `preview/shoda.js`)

`SKINY` na `:282` jsou `['skin-den', 'skin-noc']`, to znamená
režim bez `plochy`, tedy dnes režim, který není výchozí.
Varianta `--skeu` na `:291-293` zvlášť přidává `plochy` přes
`Etalon.data.nastav('plochy', true)` a `document.body.classList.
add('plochy')`, a `:698` to opakuje po každém přechodu.

Co se rozbije: `shoda` bez `--skeu` dnes měří vzhled, který se
v aplikaci neobjeví. Po přestavbě je to právě naopak, výchozí bude
`liquid` a `plochy` zmizí.

Nové pravidlo:

1. `SKINY` (`:282`) změnit na dvojice se skleněnou vrstvou, stejně
   jako `preview/mezery.js:279`, `preview/kompozice.js:358` a
   `preview/stul.js:348`, které už mají
   `[['skin-den plochy', 'Den'], ['skin-noc plochy', 'Noc']]`.
   Tři ze čtyř souborů jsou připravené na dvojici
   `skin-den plochy` / `skin-noc plochy`; po přestavbě se ve všech
   čtyřech nahradí `plochy` za `liquid`.
2. Příznak `--skeu` (`:291-293`, `:256-258`, `:131` v seznamu
   bran) zrušit. Po přestavbě není co přepínat.
3. Zákon č. 856 vypisuje "materiál: " + (SKEU ? 'skeu (plochy)'
   : 'sklo (fixture)')`; to je dnes v pořádku, protože `shoda`
   bez `--skeu` běží na fixture, ne na výchozí kůži. Tvrzení
   "the removed glass mode is not a product state" z
   `preview/kompozice.js:357` a `preview/stul.js:347` se po
   přestavbě obrátí.

### 5.4 `skeu` (`prime/brany.js:135`, `preview/skeu-test.js`)

`:18` `const skins = ['skin-den', 'skin-noc']`, `:217` přidává
`'plochy'`, `:251` tvrdí
`assert(measurements.bodyClasses.includes('plochy'), 'Hlavni vzhled se behem auditu vypnul')`.

Celá brána měří reliéf. Po přestavbě nemá co měřit.

Nové pravidlo: brána `skeu` zrušit, její jméno přejmout nové bráně,
která měří materiál podle `1.3` a `1.8`. Kandidát na jméno:
`material`. Kontrakt, který smí spadnout: prvek, který má v
obsahové vrstvě `backdrop-filter`; prvek, který v obsahové vrstvě
nemá žádný ze čtyř materiálů; a prvek, který má v materiálu
`backdrop-filter`, ale neleží ve funkční vrstvě.

### 5.5 `mezery` (`prime/brany.js:166-167`, `preview/mezery.js`)

`:279` `SKINY = [['skin-den plochy', 'Den'], ['skin-noc plochy', 'Noc']]`.
Brána měří svislé díry a vodorovné využití, to je geometrie, a
geometrie se změnou materiálu nezmění, pokud se nezmění
zaoblení ani rádius. `:139-144` drží laťky zapsané proti
snímku.

Co se rozbije: nic, pokud se rádius a mezery nezmění. Změní-li
se `--r-l` (viz 3.5), laťka `výužití 1,0 procenta` a
`prazdno1920 40 bodů` budou mít jiný význam.

Nové pravidlo: `SKINY` na `:279` nahradit dvojicí s `liquid`.
Rozhodnutí, zda rádius smí být jiný, patří kroku 2 a musí být
zapsáno tady, ne jinde.

### 5.6 `kompozice` (`prime/brany.js:168-169`, `preview/kompozice.js`)

`:358` `SKINY = [['skin-den plochy', 'Den'], ['skin-noc plochy', 'Noc']]`.
Brána má deset pravidel a rohatku
`MEZERY_ZNOVU` (`prime/brany.js:211`). Pravidlo 9 v
`preview/kompozice.js:780-782` čte `boxShadow` prvků a
pravidlo proximity na `:1048-1049` filtruje plochy podle
`z.kryje || z.hranice || z.stin`. To je dnes důležité, protože
reliéf dělí plochy stínem. Po přestavbě budou plochy dělené
`--mat-*`, takže filtr na `:1048` musí číst i hranici a výplň,
ne jen stín.

Nové pravidlo:

1. `SKINY` na `:358` nahradit dvojicí s `liquid`.
2. Filtr ploch na `:1048` rozšířit o výplň z `--mat-*`.
   Dnes `:780-782` stín při `neviditelny(s.boxShadow)` zahazuje,
   a standardní materiál stín mít nemusí.
3. Pravidlo žebříku (`:1531-1537`) čte `surface.css`; po přesunu
   `preview/surface.css:111` na jiný systém se jeho čtení musí
   přizpůsobit.

### 5.7 `vzhled` (`prime/brany.js:138`, `preview/vzhled-test.js`)

Tato brána dnes kontroluje vlastní věci, které po přestavbě
zmizí:

| Řádek | Co padne |
| --- | --- |
| `:56` | `assert.equal(Etalon.data.db.nastaveni.plochy, true)` |
| `:57` | `assert.equal(document.body.classList.contains('plochy'), true)` |
| `:58` | `assert.equal(document.body.classList.contains('liquid'), false)` |
| `:61-66` | kontrast `--ink-3` proti `--neu-well` a `--neu-top` |
| `:129`, `:137-142` | průchod oběma hodnotami `plochy` true i false, a `stored` musí mít klíč `plochy` |
| `:72-85`, `:167-171` | klikne na `[data-klic="liquid"]` a kontroluje dock |

Nové pravidlo: místo dvou hodnot `plochy` true a false se projde
oba stavy `liquid` vypnuto a zapnuto, pokud přepínač zůstane.
Pokud přepínač odejde z UI, `:72-85` a `:167-171` se smažou a
nahradí kontrolou, že `body` má `liquid` po startu vždy.

### 5.8 `check` (`prime/brany.js:130`, `preview/check.js`)

`:843` `VZHLEDY = ['skin-den plochy', 'skin-noc plochy']`.
Komentář `:825-841` vysvětluje, že se rozšířil ze dvou na čtyři,
aby se token `--ink-3` na reliéfu měřil taky. Kontrast se nemění,
když se barvy nezmění, ale `--ink-3` z `preview/neu.css:7` zmizí.

Nové pravidlo: `VZHLEDY` na `:843` nahradit dvojicí s `liquid`.
Kontrastní laťka 4,5:1 zůstává, z
`https://developer.apple.com/design/human-interface-guidelines/accessibility`.

### 5.9 `stul` (`prime/brany.js:164-165`, `preview/stul.js`)

`:348` `SKINY = [['skin-den plochy', 'Den'], ['skin-noc plochy', 'Noc']]`,
komentář `:347` říká "The console is the only shipped material,
including migrated glass preferences". Po přestavbě je ten
komentář nepravdivý.

Nové pravidlo: totéž, co v 5.5 a 5.3 bod 1.

### 5.10 `console-design` (`prime/brany.js:143`, `preview/console-design-test.js`)

`:35` hledá v `<style>` blok začínající
`body.app.plochy { --bok-sirka:0px;` a končící
`body {\n  --chart-paper:`. Pokud se předpona `plochy` zruší,
tento řetězec nenajde a brána spadne na `null`.

Nové pravidlo: brána musí hledat podle nového začátku a konce,
které po kroku 1 existují. Je to první brána, která spadne
hledáním textu, ne měřením, takže je nejmenší krok.

### 5.11 `projdi` (`prime/brany.js:125-126`, `preview/projdi.js`)

`:640` `document.body.className = 'app plochy ' + s`,
`:2633` a `:2690` přidává a ubírá `plochy` kolem jedné kontroly
kreseb. `:2531-2534` říká, že se kresby v `body.plochy` měří, "ve
skle nezměřeno". Po přestavbě je `plochy` vzhled, který neexistuje,
a `:2633` bude měřit prázdnou větev.

Nové pravidlo: `:640` nahradit `app liquid`; `:2633` a `:2690`
nahradit `liquid`; `:2531-2534` přepsat, protože dnes platí opačně.

### 5.12 `projdi` v `prime/brany.js:125-126`, rohatka `STROP_MIMO`

`:282` v `preview/elevace.js` odkazuje na tuhle rohatku
s odůvodněním, že jeden rohatka drží dva různé rozsahy. Po
zrušení `plochy` spadne počet receptů a rohatka klesne. To je
žádoucí, ne chyba.

### 5.13 `ux-states`, `control-states`, `soucastky`, `grafy`, `pretek`, `shoda-test`, `kompozice-test`, `kompozice-motion`, `pipeline-*`, `shoda-pipeline`

Tyto brány v `prime/brany.js:78-80`, `:136-137`, `:139-144`
nemají v `preview/*.js` zmínku `plochy` ani `liquid` (vyhledáno
slovy `plochy|liquid|skin-den|skin-noc|backdrop|neu|SKIN`).
Materiálu se nedotknou, pokud se nezmění geometrie a kontrast.
Když se změní, spadnou, a to je správné.

## 6. Ordered implementation steps

Každý krok je samostatně nasaditelný a ověřitelný. Od nejmenšího.
U každého je, co se mění, čím se to dokáže a která brána to
dokazuje.

**Krok 1. Opravit větu v `preview/knihovna.css:1651-1655`.**
Jedna citace, žádná změna vzhledu, žádná brána.
Dokázáno: `grep` na `primary exception` v `preview/` a
`.agents/` vrátí nulu.
Brána: žádná. Krok stojí mimo brány záměrně.

**Krok 2. Opravit zdroj citace v `.agents/skills/apple-hig/SKILL.md:135-136`.**
Věta "Avoid relying solely on color" je na stránce color, ne
accessibility. Jedna oprava odkazu.
Dokázáno: `python3 -c` nad `/tmp/a11y.json` vrátí pro
`solely on color` nulu a nad `/tmp/color.json` nulu nenajde.
Brána: žádná.

**Krok 3. Opravit zdroj v `.agents/skills/apple-hig/SKILL.md:178`.**
Píše "tokeny od řádku 11", ve skutečnosti token `--lg-` začínají
na `preview/design-system.css:21` a blok na `:7`.
Dokázáno: `sed -n '7,117p' preview/design-system.css | grep -c
'^\s*--lg-'` vrátí 66.
Brána: žádná.

**Krok 4. Nová brána `layer`, nejprve jakožto watcher.**
`prime/brany.js` nová položka po `liquid-zapnuti` na `:114`.
Pravidlo podle `1.3`: žádný prvek v obsahové vrstvě nemá
`backdrop-filter`. Dnes měří 0 z 381 na 1440 a 0 z 344 na 402,
takže brána je zelená na dnešním stavu a zůstane zelená, dokud
někdo nepřidá sklo na kartu.
Dokázáno: ručně přidat `body.liquid .q-karta { backdrop-filter:
blur(4px) }` do konzole a brána spadne; po odečtení je zelená.
Brána: nová `layer`.

**Krok 5. Nová brána `sklo-na-skle`, totéž jako krok 4, ale pro
vnoření.** Žádný prvek s `backdrop-filter` nesmí mít předka
s `backdrop-filter`. Dnes měří 37 na 1440, takže brána padne
ihned, a to je cíl: krok 5 je oprava, ne nová laťka.
Dokázáno: po opravě `preview/liquid-vrstva.css:157-165` se 37
sníží na 0.
Brána: nová `sklo-na-skle`.

**Krok 6. Oprava `.q-nabidka` uvnitř `.dock`.**
Jedno pravidlo v `preview/liquid-vrstva.css:157-165`, buď
pozitivní vyloučení `:is(.dock, ...) .q-nabidka`, což ladí se
zbytkem oddílu, nebo přesun účetního menu z lišty pryč.
Dokázáno: otevřít účetní menu na stole, `getComputedStyle` na
menu i na doku.
Brána: `sklo-na-skle`, `vzhled`.

**Krok 7. Zrušit přepis `--lg-text-*` v `preview/neu.css:45`.**
Tři deklarace. Bezprostřední důsledek: text na skle přestane
brát barvu reliéfu a vezme si výchozí `--lg-text-*`.
Dokázáno: změřit `--lg-text-primary` na `body` před a po,
očekávaně `#1d2834` před a `rgba(0, 0, 0, 0.87)` po. Pak
změřit kontrast textu na skle, laťka 4,5:1.
Brána: `check`, `vzhled`.

**Krok 8. Opravit hranu skleněné lišty.**
`preview/liquid-vrstva.css:103` má být použito, ale na 1440 je
přebito. Dohledat, kdo, a opravit váhu, ne přidat další
`!important`.
Dokázáno: naměřit `border-top-color` doku na 1440, očekáváme
`--lg-regular-label` a ne `rgb(29, 40, 52)`.
Brána: `liquid-zapnuti`, po úpravě viz krok 12.

**Krok 9. Rozhodnout a zapsat zaoblení skleněných nosníků.**
Dnes `--r-l` má čtyři vlastníky
(`preview/etalon.css:1596`, `:6446`, `preview/surface.css:111`,
`preview/neu.css:49`) a v runtime 28px, zatímco skleněná lišta má
na 1440 `0px` a na 402 `18px`.
`HIG to neřeší`, takže rozhodnutí je vlastní, ale musí být
zapsané jako jedno.
Dokázáno: `getComputedStyle(...).borderRadius` na všech
skleněných nosnících v obou šířkách, hodnoty v jednom
žebříku.
Brána: `shoda`, `stul`, `mezery`, `kompozice`.

**Krok 10. Zrušit `body.plochy` jako předponu.**
`preview/app.js:2300` přestane `plochy` přidávat, `preview/neu.css`
přestane být výchozí kůže a přesune se na větev, `preview/pohyb.css:1455-1460`
a celý oddíl `:2794-3346` se smaže, `preview/etalon.css` a
`preview/surface.css` se přepíšou.
Toto je největší krok a musí být až po kroku 4 a 5, protože bez
nich by po přesunu nebylo čím sebrat, že sklo neuteklo do obsahu.
Dokázáno: `python3 preview/build.py` zelený, `preview/projdi.js`
zelený, kompozice a mezery zelené.
Brány: `build`, `projdi`, `check`, `kompozice`, `mezery`, `stul`,
`shoda`, `skeu`, `console-design`, `control-states`, `ux-states`.

**Krok 11. Zrušit přepínač Liquid Glass z UI, nebo obrátit jeho
výchozí stav.**
`docs/rebuild/decisions.md:106` to označuje za druhou kůži;
po kroku 10 druhá kůže neexistuje.
Dokázáno: `preview/vzhled-test.js:56-58` a `:127-142` se
přepíšou a zůstanou zelené; starý uložený klíč `plochy` se
načte a nesmí rozbít start.
Brána: `vzhled`, `liquid-zapnuti` (přepsaná), `runner`.

**Krok 12. Zavést `--mat-*`, čtyři standardní materiály.**
Nejdřív jen tokeny, s prázdnými hodnotami, a zjistit, kdo je
čte. Pak změřit krytí pro každý zvlášť, minimální, při kterém
`--mat-label-1` drží 4,5:1 (A, accessibility). Hodnoty se
zapíšou jako M.
Dokázáno: `grep -rn -- '--mat-' preview/` vrátí token v jednom
souboru a konzumenty.
Brána: `check` (kontrast), `build`.

**Krok 13. Přepsat obsahovou vrstvu na `--mat-regular`.**
`preview/neu.css:57-60`, `:63-74`, `:101-108`, `:269-277`,
`preview/etalon.css:6934-6947`, `:7620-7623` a 19 obrazovek
z tabulky 4.7.
Dokázáno: na žádné obrazovce nemá žádný prvek obsahové vrstvy
`backdrop-filter`, to měří brána `layer`.
Brány: `layer`, `check`, `shoda`, `stul`, `projdi`.

**Krok 14. Přepsat překryvné vrstvy na `regular` nebo `thick`.**
`preview/knihovna.css` dialogy, `preview/etalon.css:908-912`
`.sheet.on`, palety příkazů, tooltipy.
Tabulka z `1.8` rozhoduje: světlý překryv = `thin`, neutrální =
`regular`, tmavý = `thick`.
Dokázáno: kontrast textu na každé překryvné vrstvě v obou
skinech.
Brány: `check`, `ux-states`.

**Krok 15. Zavést oddělovač a úrovně vibrance.**
`--mat-separator` a `--mat-label-1/2/3`, `--mat-fill-1/2/3`
podle `1.8`. Nahradí `--rule-d`
(`preview/etalon.css:6179`) a `--neu-table-border`
(`preview/neu.css:10`), které jsou dva různé oddělovače.
Dokázáno: `grep` na `--rule-d` v `preview/` vrátí nulu nebo
jedno místo.
Brány: `check`, `shoda`.

**Krok 16. Zrušit `__lg-` duplicitní recepty a sloučit tři
stíny.**
`preview/design-system.css:84-89` má šest deklarací, z nichž
tři jsou doslovnou kopií tří dalších.
Dokázáno: počet různých zápisů v `ELEVACE` zůstane stejný,
počet deklarací v CSS klesne o tři.
Brána: `elevace`.

**Krok 17. Přepsat `REZIMY`, `SKINY` a `VZHLEDY` ve čtyřech
branách.**
`preview/elevace.js:702-705`, `preview/mezery.js:279`,
`preview/kompozice.js:358`, `preview/stul.js:348`,
`preview/check.js:843`, `preview/shoda.js:282`, `:291-293`,
`:698`, `preview/skeu-test.js:18,217,251`,
`preview/projdi.js:640,2633,2690`,
`preview/console-design-test.js:35`,
`preview/vzhled-test.js:56-58,127-142`,
`preview/liquid-zapnuti.cjs:35,53,90-92,103,173-174`.
Dokázáno: `node prime/brany.js` celý zelený.
Brány: všechny.

**Krok 18. Přepsat 19 obrazovek z tabulky 4.7. ZAMÍTNUTO, ŽE
JICH JE DEVATENÁCT (2. září 2026).**
Poslední, protože `--sk-*` v `<style>` uvnitř obrazovky je
přepíše jen to, co se přepíše v `preview/etalon.css` a
`preview/neu.css`. Kdyby se to udělalo dřív, nebylo by na čem
stát.

DEVATENÁCT NENÍ DEVATENÁCT, JSOU TŘI. Tabulka 4.7 mluví o
devatenácti souborech. Změřeno 2. září 2026 skriptem, který z
fragmentu nejprve vyhodí HTML komentáře, pak CSS komentáře, a
teprve potom hledá `--sk-`: živý `--sk-*` ve vlastním `<style>`
fragmentu je dnes ve třech souborech, a to jsou
`preview/screens/09-kasa.html:804-805`,
`preview/screens/18-klient.html:337` a
`preview/screens/49-ridic.html:56-58` a `:63-65`.

Zbytek tabulky v repu není. `43-soukromi.html` má šest značek
`sk-plat` v MARKUPU a vlastní `.sk-plat` pravidlo ve stylu už
nemá, protože odsazení si vzala společná třída v `etalon.css`
(viz komentář ve fragmentu na `:162` az `:167`).
`39-automation-sends`, `38-automation-leads`,
`40-automation-accounts` a `42-automation` mají jen
`body:is(.skin-den,.skin-noc) .s-X .sk-plat { padding: var(--s2) }`,
tedy odsazení, ne povrch, a přepsání dávky odsazení je výslovně
povolené (`preview/etalon.css:7508` az `:7510`).
`44-cashflow.html` má `--sk-studna` jen ve dvou komentářích,
`32-github.html` nemá jediný výskyt a `47-provoz.html` jen značku
v markupu. Věta o `body.plochy` z tabulky 4.7 platí dál, jen
číslo je dnes 39 výskytů místo 36, a všechny jsou uvnitř
komentářů.

DŮKAZNÍ PŘÍKAZ NEOBHÁŽÍ A JE TŘEBA HO PŘEPSAT.
`grep -rn -- '--sk-' preview/screens/` vrací 32 řádků ve 13
souborech, z toho 29 v komentářích. Nula nebo jedno místo tedy
dnes není dosažitelné, leda že by se přepsaly komentáře, což je
práce na textu a ne na kódu. V tomhle plánu se na ten příkaz už
nesmí nikdo odvolávat.

PROČ VLASTNÍ KRESBA U TĚCH TŘÍ ZŮSTALA, PO JEDNÉ VĚTĚ:

- `09-kasa.html`, `.s-kasa .cash-summary`: `preview/surface.css:187`
  az `:194` dává transparent jen `.list`, `.q-seznam`,
  `.q-harmonika`, `.q-karta`, `.q-kpi`, `.stats .stat`,
  `.deska-bok:not(.q-karta)`, `.hp-cesta` a
  `.q-reflektor-dlazdice`. `cash-summary` v tom seznamu není, takže
  smazáním vlastního `--sk-plocha` a `--sk-1` by blok přestal mít
  plochu vůbec, a to je změna vzhledu, ne přesun na kaskádu.
- `18-klient.html`, `.crm-email .crm-pole :is(input, textarea)`:
  `preview/neu.css:228` dává studnu jen `.neu-card-well`,
  `.neu-input`, `.lg-input`, `.q-pole-vstup`, `.groove`,
  `.q-select`, `.q-hledani`, `.q-segmenty` a `.volic`.
  `.crm-email` v tom seznamu není, takže pole si výplň musí
  kreslit samo.
- `49-ridic.html`, `.s-ridic .kpi` a `.s-ridic .kpi .stat`:
  **ROZHODNUTÍ, NE ZAPOMENUTÍ.** `.kpi` není `.stats`, `.sk-plat`
  ani `.q-karta`; etalon dává plát statistice jen přes `.stats`
  (`:7616` az `:7628`) a list přes `.stats .stat` (`:7633`).
  Vlastní kresba je zdokumentovaná v komentáři fragmentu na `:39`
  az `:45` a její důvod je rozhodnutí, ne vada: `app.css` v oddílu
  STATISTIKA PLOCHU NEDOSTÁVÁ statistiku uvnitř výslovně zakazuje,
  protože trojice čísel dělená vzduchem nemá být tři krabičky.
  Tenhle strip je jiný předmět, je to rozcestník o šesti polích.
  Tuhle větu je potřeba umět obhájit, proto obhájit lze.

KROK 18 JE TÍM HOTOVÝ, A NE TÍM, ŽE SE PŘEPSALO DEVATENÁCT
OBRAZOVEK. Hotovo je proto, že se zjistilo, že jich devatenáct
není. U `09-kasa` a `18-klient` příčina leží v tom, že kaskáda v
`preview/surface.css` a `preview/neu.css` tyhle prvky nezná, a u
`49-ridic` je to zdokumentované rozhodnutí, které se nemění.
Kdyby někdo chtěl v těchto třech pokračovat, musí nejdřív
doplnit kaskádu o `cash-summary` a `.crm-email .crm-pole`, a to je
práce agenta, který ty dva soubory drží.
Brány: žádná. Krok neměnil kód, takže nebylo co pustit; reset
`body:is(.skin-den,.skin-noc) *` v `preview/pohyb.css:1464` az
`:1469` zůstal nedotčený, protože je to pojistka podle D37, ne
práce tohoto kroku.

**Krok 19. Zrušit `skeu` a zavést `material`.**
`prime/brany.js:135`. Nová brána měří, co má měřit podle
`1.3` a `1.8`: materiál v obsahové vrstvě existuje, materiál ve
funkční vrstvě je `regular`, a `thick` je jen tam, kde je
potřeba tmavý překryv.
Dokázáno: `node prime/brany.js` zelený s `material` a bez
`skeu`.
Brána: nová `material`.

**Krok 20. Zapsat `docs/material.md` a `.agents/skills/apple-hig/SKILL.md`
podle nového systému.**
`docs/material.md` má 420 řádků a popisuje stupnici ZEM, PLÁT,
LIST, STUDNA, KLÁVESA (`08-principles.md:625-626`). Po kroku 13
neexistuje.
Dokázáno: `grep` na `PLÁT` v `docs/` vrátí nulu v aktuálním
dokumentu.
Brána: žádná.

## 7. Rizika a otevřené otázky

### 7.1 Rizika

1. **Krok 10 je nevratný bez větve.** Zrušení `body.plochy` znamená,
   že `preview/neu.css` (318 řádků), `preview/surface.css` (19126 B)
   a `preview/pohyb.css:2794-3346` nemají kde být. Bez větve, na
   kterou se to přesune, je krok 10 ztrátový.
2. **Kaskáda je přepsaná dvakrát.** `preview/pohyb.css:1455-1460`
   zruší stíny v kůži `plochy`, a 132 deklarací `box-shadow` s
   `!important` pod selektorem obsahujícím `plochy` podle
   `:1425-1428` proti tomu bojuje. Krok 10 musí tyto dvě věci
   udělat najednou, ne po sobě.
3. **Osm LG tříd je většinou mrtvých.** Z osmi tříd je v markupu
   živá jediná, `.lg-chip` (`docs/rebuild/decisions.md:159-168`).
   Když se krok 10 zruší a `liquid` přestane být přepínatelné,
   zůstane z `--lg-*` použitý `.lg-chip` a tokeny
   `--lg-space-*` a `--lg-z-*` v jiné podobě. Slovník 66 tokenů
   se začne zmenšovat a je potřeba vědět, kam až.
4. **Neumorfismus má vlastní bránu a vlastní dokument.**
   `preview/skeu-test.js` (302 řádky) a `docs/material.md`
   (420 řádků) měří věc, která po kroku 13 nebude existovat.
   Krok 19 to řeší, ale mezi krokem 10 a krokem 19 je mezera,
   kde `node prime/brany.js` neumí.
5. **Kontrast na skle se změní a nezměří se sám.**
   `--lg-text-primary` dnes v runtime `#1d2834` (neu-morfní),
   po kroku 7 bude `rgba(0, 0, 0, 0.87)`. Laťka 4,5:1 z
   `https://developer.apple.com/design/human-interface-guidelines/accessibility`
   platí dál, ale proti jiné barvě. `preview/check.js` to
   změří, jen ne pro `body.liquid`, protože dnes běží v
   `VZHLEDY` bez skla.
6. **`prefers-reduced-transparency` nefunguje na WebKitu.**
   `preview/liquid-vrstva.css:220-225` to přiznává. Po kroku 10
   je to jediná cesta k plné ploše na iOS, protože sklo už není
   volitelné.
7. **Šest obrazovek nemá sklo vůbec.** `s-uvod`, `s-zapis` a
   `s-prihlaseni` mají nulu skleněných prvků při zapnutém
   `liquid`. Pokud sklo přestane být volitelné, musí ty tři
   dostat funkční vrstvu, jinak budou jediné obrazovky bez
   lišty.
8. **Měření je z jednoho prohlížeče.** Všechna čísla v oddílu
   2.0 jsou z Chromiumu nad `file://`. Safari, na kterém
   Papagai běží jako PWA na iPhonu, se může lišit, zvlášť u
   `backdrop-filter` nad vlastním `overflow` kontejnerem.

### 7.2 Otevřené otázky pro vlastníka

1. **Zůstane přepínač v UI.** Podle `1.5` je sklo jediný
   materiál funkční vrstvy a přepínat ho není co. Pokud
   přepínač zůstane, je to třetí uživatelský vzhled, což
   `docs/rebuild/decisions.md:148-150` už jednou odmítlo a
   označilo za opravu, ne za třetí vzhled.
2. **`prefers-reduced-transparency` na iOS.**
   `docs/rebuild/decisions.md:137-138` to prohlásí za povinné.
   Apple mluví o "accessibility settings that reduce transparency"
   jako o nastavení platformy (`1.9`). Po kroku 11 není sklo
   volitelné a CSS dotaz je jediná automatická cesta. Otázka je,
   jestli repozitářní implementace stačí, nebo jestli je třeba
   volat `matchMedia` z JScriptu, nebo zda to má být ruční
   přepínač v Nastavení.
3. **35 procent a `--lg-dim`.** Apple toto číslo vydává jen pro
   variantu `clear` nad jasným podkladem
   ("If the underlying content is bright, consider adding a dark
   dimming layer of 35% opacity"). Papayai dnes používá
   `--lg-scrim` 0,32 na modalu, což je jiná situace. Otázka je,
   jestli převzít 35 procent jako vlastní laťku dimovací vrstvy,
   nebo ponechat naměřených 0,32 a psát do komentáře, že
   Appleho číslo se týká jiné situace.
4. **`--lg-glass-border` a bílý lesk.** Obojí je v HIG nevydané a
   dnes v repu dvakrát zapsané, jednou v `preview/design-system.css`
   a jednou v `preview/etalon.css:706-709` jako `--material-hrana-*`.
   Pokud je Apple neuvádí, jsou to vymyšleniny. Otázka je, jestli
   hranu skla vůbec kreslit. Bez ní se skleněná lišta ztrácí na
   světlé ploše, což je věta, kterou už `preview/design-system.css:299-304`
   píše o poli.
5. **Kolik obrazovek má být skleněná.**
   `preview/liquid-vrstva.css:207` tvrdí "Oto osm nosniku z
   jedneho seznamu je ono maximum". Naměřeno: 67 skleněných
   prvků přes 42 obrazovek, z toho 37 z nich je jedno a týž dock.
   Otázka je, zda osm nosníků zůstane, nebo zda se má seznam
   zmenšit na to, co Apple jmenuje výslovně: "tab bars and
   sidebars".
6. **Co s `.lg-loading`, `.lg-empty`, `.lg-error`.**
   `preview/design-system.css:153-200`. V markupu nula výskytů
   (`docs/rebuild/decisions.md:166-168`). Buď se přepíšou na
   `--mat-*` a použijí, nebo se smažou. Dnes jsou v dictionaries
   od 7. září a nikdy nebyly použity.
7. **Větev.** `08-principles.md:665-667` ptá, která větev se
   zavírá. Bez odpovědi nemá krok 10 kam přesunout
   `preview/neu.css`.
8. **Název `plochy`.** `docs/rebuild/decisions.md:98-101` upozorňuje,
   že jméno je obrácené. Po kroku 10 jméno zmizí s třídou, takže
   otázka se zruší sama. Je potřeba to jen zapsat.
9. **`docs/apple-design.md`.** Obsahuje vlastní vizuální slovník
   s rádiusy 12, 22, 32 podle `08-principles.md:630-631`, což je
   čtvrtá a pátá deklarace `--r-*` vedle těch, které jsou v
   `preview/`. Po kroku 9 musí být v `preview/` jediný žebřík,
   takže i `docs/apple-design.md` musí ukazovat na něj, ne na
   vlastní čísla.
