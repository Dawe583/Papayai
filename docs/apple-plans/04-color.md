# 04 Barva podle Apple

Plán, ne změna. Žádný soubor v `preview/` nebyl měněn, `python3 preview/build.py`
nebyl puštěn. Všechna čísla, která nejsou citace, jsou naměřená 28. září 2026
přes Playwright nad sestaveným `index.html` z kořene repozitáře.

**Paměť citace.** Ve výpisech je U+2014 EM DASH nahrazen U+002D
HYPHEN-MINUS, podle skillu `papayai-pomlcky`. Slova, pořadí slov a
ostatní interpunkce nejsou měněny, jde o jedinou odchylku od citace.
Vlastní text tohoto dokumentu je bez těchto pomlček úplně, proto
`python3 preview/_pomlcky.py docs/apple-plans/04-color.md` končí nulou.

## 0 Zdroj citací

Apple má stránky jako JavaScript aplikaci, takže HTML je prázdné. Obsah je v
JSON:

- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/color.json`
- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json`
- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json`

Každý odstavec má v `primaryContentSections[0].content[]` položku `type` a
nadpíslí mají `anchor`. Odkaz na odstavec je
`https://developer.apple.com/design/human-interface-guidelines/color#<anchor>`.

Důležitá věc, která je vidět hned: tabulka systémových barev na konci
`color.json` (`Specifications`, `#System-colors`) NENÍ v textu. Buňky jsou
obrázky, `colors-unified-red-light.png` a podobně. Číselné hodnoty systémových
barev Apple v tomto dokumentu neuvádí. Když je potřeba číslo, platí:
**HIG to neřeší**.

## 1 Pravidla Apple, citovaná

### 1.1 Liquid Glass nemá vlastní barvu

`color#Liquid-Glass-color`:

> By default, Liquid Glass has no inherent color, and instead takes on colors from
> the content directly behind it.

`color#Liquid-Glass-color`:

> Controls can use color in the Liquid Glass background, like in a primary action
> button. Symbols and text that appear on Liquid Glass can have color, like in a
> selected tab bar item. By default, Liquid Glass picks up the color from the
> content layer behind it.

### 1.2 Barva na skle, úsporně

`color#Liquid-Glass-color`:

> Apply color sparingly to the Liquid Glass material, and to symbols or text on
> the material. If you apply color, reserve it for elements that truly benefit
> from emphasis, such as status indicators or primary actions. To emphasize primary
> actions, apply color to the background rather than to symbols or text. For
> example, the system applies the app accent color to the background in prominent
> buttons - such as the Done button - to draw attention and elevate their visual
> prominence. Refrain from adding color to the background of multiple controls.

`color#Liquid-Glass-color`:

> Avoid using similar colors in control labels if your app has a colorful
> background. While color can make apps more visually appealing, playful, or
> reflective of your brand, too much color can be overwhelming and make control
> labels more difficult to read. If your app features colorful backgrounds or
> visually rich content, prefer a monochromatic appearance for toolbars and tab
> bars, or choose an accent color with sufficient visual differentiation. By
> contrast, in apps with primarily monochromatic content or backgrounds, choosing
> your brand color as the app accent color can be an effective way to tailor your
> app experience and reflect your company's identity.

`color#Liquid-Glass-color`:

> Be aware of the placement of color in the content layer. Make sure your
> interface maintains sufficient contrast by avoiding overlap of similar colors in
> the content layer and controls when possible. Although colorful content might
> intermittently scroll underneath controls, make sure its default or resting
> state - like the top of a screen of scrollable content - maintains clear
> legibility.

### 1.3 Materiál se nevolí podle barvy, kterou dává

`materials#Standard-materials`:

> Choose materials and effects based on semantic meaning and recommended usage.
> Avoid selecting a material or effect based on the apparent color it imparts to
> your interface, because system settings can change its appearance and behavior.
> Instead, match the material or vibrancy style to your specific use case.

`materials#Standard-materials`:

> Help ensure legibility by using vibrant colors on top of materials. When you use
> system-defined vibrant colors, you don't need to worry about colors seeming too
> dark, bright, saturated, or low contrast in different contexts. Regardless of
> the material you choose, use vibrant colors on top of it.

`materials#Standard-materials`:

> iOS and iPadOS also define vibrant colors for labels, fills, and separators that
> are specifically designed to work with each material. Labels and fills both have
> several levels of vibrancy; separators have one level. The name of a level
> indicates the relative amount of contrast between an element and the background:
> The default level has the highest contrast, whereas quaternary (when it exists)
> has the lowest contrast.

### 1.4 Jedna barva, jeden význam

`color#Best-practices`:

> Avoid using the same color to mean different things. Use color consistently
> throughout your interface, especially when you use it to help communicate
> information like status or interactivity. For example, if you use your brand
> color to indicate that a borderless button is interactive, using the same or
> similar color to stylize noninteractive text is confusing.

`color#Best-practices`, poslední odstavec oddílu:

> Consider choosing a limited color palette that coordinates with your app logo.
> Subtle use of color can help you communicate your brand while deferring to the
> content. Avoid using only color to indicate focus. Subtle scaling and responsive
> animation are the primary ways to denote interactivity when an element is in
> focus.

### 1.5 Tmavý režim a zvýšený kontrast

`color#Best-practices`:

> Make sure all your app's colors work well in light, dark, and increased contrast
> contexts. iOS, iPadOS, macOS, and tvOS offer both light and dark appearance
> settings. System colors vary subtly depending on the system appearance,
> adjusting to ensure proper color differentiation and contrast for text, symbols,
> and other elements. With the Increase Contrast setting turned on, the color
> differences become far more apparent. When possible, use system colors, which
> already define variants for all these contexts. If you define a custom color,
> make sure to supply light and dark variants, and an increased contrast option for
> each variant that provides a significantly higher amount of visual
> differentiation.

`color#Best-practices`:

> Consider how artwork and translucency affect nearby colors. Variations in artwork
> sometimes warrant changes to nearby colors to maintain visual continuity and
> prevent interface elements from becoming overpowering or underwhelming.

### 1.6 Sémantické barvy

`color#System-colors`:

> Avoid hard-coding system color values in your app. Documented color values are
> for your reference during the app design process. The actual color values may
> fluctuate from release to release, based on a variety of environmental
> variables.

`color#System-colors`:

> iOS, iPadOS, macOS, and visionOS also define sets of dynamic system colors that
> match the color schemes of standard UI components and automatically adapt to
> both light and dark contexts. Each dynamic color is semantically defined by its
> purpose, rather than its appearance or color values. For example, some colors
> represent view backgrounds at different levels of hierarchy and other colors
> represent foreground content, such as labels, links, and separators.

`color#System-colors`:

> Avoid redefining the semantic meanings of dynamic system colors. To ensure a
> consistent experience and ensure your interface looks great when the appearance
> of the platform changes, use dynamic system colors as intended. For example,
> don't use the color as a text color, or color as a background color.

`color#iOS-iPadOS`:

> iOS defines two sets of dynamic background colors - system and grouped - each of
> which contains primary, secondary, and tertiary variants that help you convey a
> hierarchy of information. In general, use the grouped background colors when you
> have a grouped table view; otherwise, use the system set of background colors.

`color#iOS-iPadOS`, tabulka popředí (jména jsou citovaná doslova, hodnoty ne,
jsou to obrázky):

| Color | Use for... |
| --- | --- |
| Label | A text label that contains primary content. |
| Secondary label | A text label that contains secondary content. |
| Tertiary label | A text label that contains tertiary content. |
| Quaternary label | A text label that contains quaternary content. |
| Placeholder text | Placeholder text in controls or text views. |
| Separator | A separator that allows some underlying content to be visible. |
| Opaque separator | A separator that doesn't allow any underlying content to be visible. |
| Link | Text that functions as a link. |

`color#App-accent-colors`:

> If people set their accent color setting to a value other than multicolor, the
> system applies their chosen color to the relevant items throughout your app,
> replacing your accent color. The exception is a sidebar icon that uses a fixed
> color you specify. Because a fixed-color sidebar icon uses a specific color to
> provide meaning, the system doesn't override its color when people change the
> value of accent color settings.

Poslední věta je důležitá pro Papayai: barva, která NESE VÝZNAM, se systémovým
akcentem nepřepisuje. Papayai má stavové barvy, které význam nesou, a akcent,
který význam nese.

### 1.7 Přístupnost

`accessibility#Vision`:

> Strive to meet color contrast minimum standards. To ensure all information in
> your app is legible, it's important that there's enough contrast between
> foreground text and icons and background colors. Two popular standards of measure
> for color contrast are the and the Accessible Perceptual Contrast Algorithm
> (APCA). Use standard contrast calculators to ensure your UI meets acceptable
> levels. uses the following values from WCAG Level AA as guidance in determining
> whether your app's colors have an acceptable contrast.

Tabulka, která je v `accessibility.json` součástí téhož odstavce:

| Text size | Text weight | Minimum contrast ratio |
| --- | --- | --- |
| Up to 17 pts | All | 4.5:1 |
| 18 pts | All | 3:1 |
| All | Bold | 3:1 |

`accessibility#Vision`:

> If your app doesn't provide this minimum contrast by default, ensure it at least
> provides a higher contrast color scheme when the system setting Increase Contrast
> is turned on. If your app supports, make sure to check the minimum contrast in
> both light and dark appearances.

`accessibility#Vision`:

> Prefer system-defined colors. These colors have their own accessible variants
> that automatically adapt when people adjust their color preferences, such as
> enabling Increase Contrast or toggling between the light and dark appearances.

`accessibility#Vision`:

> Convey information with more than color alone. Some people have trouble
> differentiating between certain colors and shades. For example, people who are
> color blind may have particular difficulty with pairings such as red-green and
> blue-orange. Offer visual indicators, like distinct shapes or icons, in addition
> to color to help people perceive differences in function and changes in state.

`color#Inclusive-color`:

> Avoid relying solely on color to differentiate between objects, indicate
> interactivity, or communicate essential information. When you use color to convey
> information, be sure to provide the same information in alternative ways so people
> with color blindness or other visual disabilities can understand it. For example,
> you can use text labels or glyph shapes to identify objects or states.

`color#Inclusive-color`:

> Avoid using colors that make it hard to perceive content in your app. For example,
> insufficient contrast can cause icons and text to blend with the background and
> make content hard to read, and people who are color blind might not be able to
> distinguish some color combinations.

### 1.8 Co Apple neřeší

- Číselné hodnoty systémových barev. `color#System-colors` je tabulka obrázků.
- Konkrétní poměr pro stavové barvy na konkrétní podkladu. HIG k tomu říká
  jen to, že barva musí být čitelná a nesmí být jediným nosičem.
- Kontrast pro sklo konkrétní tloušťky. Apple to nechává na vibrant colours,
  které web nemá.
- Zda smí být vlastní paleta. `color#Best-practices` ji dovoluje a odrazuje
  jen před tím, aby jedna barva znamenala dvě věci.

## 2 Co Papayai dnes dělá, a kde to s Appleem odporuje

### 2.1 Jak to je složené

Barva žije ve čtyřech vrstvách, skládaných v `preview/build.py:1913` až
`preview/build.py:1931`. Pozor na pořadí, pořadí je kaskáda:

1. `preview/etalon.css` a `preview/app.css` (`preview/build.py:1522` až
   `preview/build.py:1525`). Tady jsou `--ink`, `--akcent`, `--uspech`.
2. `preview/design-system.css` (`preview/build.py:1918`). Slovník `--lg-*`.
3. `preview/surface.css` (`preview/build.py:1924`). Plochá kůže, `body.plochy`.
4. `preview/neu.css` (`preview/build.py:1926`) a pak
   `preview/liquid-vrstva.css`, `preview/console.css`, `preview/chart-design.css`
   (`preview/build.py:1927` až `preview/build.py:1930`).

Výsledná třída těla při startu je `app skin-den plochy`. `body.plochy` tedy
defaultně platí a `preview/surface.css` přebíjí `preview/etalon.css`.
`preview/vzhled-test.js:56` a `preview/vzhled-test.js:57` to tvrdí číslem.

Důsledek: paleta, kterou vidí člověk, je směs tří systémů. `--akcent` je
odkázán na `--neu-ink` v `preview/neu.css:42` a znovu v
`preview/console.css:55`, takže vlastní modrá `#1976d2` z
`preview/etalon.css:561` v konzoli nehraje.

### 2.2 Naměřený stav

Měřeno přes `getComputedStyle(document.body)` ve všech čtyřech kombinacích
(den a noc, 402x874 a 1440x900) nad šestnácti obrazovkami.

| Ukazatel | Číslo |
| --- | --- |
| Názvů vlastností, jejichž hodnota je barva | 194 |
| Dvojic (kůže, hodnota) | 227 |
| Barevných literálů (bez stínů a gradientů) | 286 |
| Různých literálových hodnot | 156 |
| Z toho neprůhledných | 60 |
| Párů neprůhledných hodnot ve vzdálenosti 6 v RGB nebo míň | 14 |

Čtrnáct skoro duplicitních párů, všechny opravdu blízké:

| A | B | vzdálenost | kdo je používá |
| --- | --- | --- | --- |
| `#14202b` | `#18212b` | 4.1 | `--neu-key-ink` noc / `--neu-well` noc |
| `#1d2834` | `#202832` | 3.6 | `--ink` den / `--neu-bg` noc |
| `#202c38` | `#252e38` | 5.4 | `--neu-key-bottom` den / `--neu-bottom` noc |
| `#303a45` | `#353a42` | 5.8 | `--plocha-3` noc / `--material` noc |
| `#aabac9` | `#adbdcc` | 5.2 | `--neu-key-bottom` noc / `--ink-3` noc |
| `#cbd3dc` | `#ccd6e0` | 5.1 | `--neu-bottom` den / `--ink-2` noc |
| `#e5e5e5` | `#e6e6e6` | 1.7 | `--uspech` noc / `--akcent-tich` den |
| `#e5e5e5` | `#e7e7e7` | 3.5 | `--uspech` noc / `--pozor-tich` den |
| `#e6e6e6` | `#e7e7e7` | 1.7 | `--akcent-tich` den / `--pozor-tich` den |
| `#ededed` | `#eeeeee` | 1.7 | `--uspech-tich` den / `--uspech-tich-tuz` noc |
| `#f3f6f9` | `#f3f7fb` | 2.2 | `--ink` noc / `--neu-key-top` noc |
| `#f3f6f9` | `#f5f7fa` | 2.4 | `--ink` noc / `--sk-klavesa-barva` den |
| `#f3f7fb` | `#f5f7fa` | 2.2 | `--neu-key-top` noc / `--sk-klavesa-barva` den |
| `#fbfcfd` | `#ffffff` | 5.4 | `--neu-top` den / `--material-plna` den |

Pozor na poslední dva řádky. `#fbfcfd` a `#ffffff` nejsou totéž, ale
`preview/knihovna.css` kreslí hrany a stíny, které je na okamžik nerozlišitelné.
Je to věc, kterou žádná současná brána neřeší.

### 2.3 Akcent v každé kůži

| Kůže | Akcent | Odkud | Měřeno proti |
| --- | --- | --- | --- |
| Den, konzole | `#1d2834` (téměř černá) | `preview/neu.css:42`, `preview/console.css:55` | 10.72:1 proti `--neu-bg` `#d5dbe2` |
| Noc, konzole | `#f3f6f9` (téměř bílá) | totéž, přes `preview/neu.css:14` | 13.72:1 proti `#202832` |
| Den, plocha | `#242424` | `preview/surface.css:43` | 12.2:1 proti `#ffffff` |
| Noc, plocha | `#181818` | `preview/surface.css:95` | 1.07:1, tedy nepoužitelné jako text |

Poslední řádek je chyba, ne záměr. `--akcent` v noci je záměrně tmavý, protože
se používá jako podklad tlačítka, ne jako barva textu. Je to tedy v pořádku,
jen to musí být napsané.

### 2.4 Kontrast, token po tokenu

Všechna čísla vypočtená z deklarovaných hodnot, ne z pixelů. Slouží k porovnání
deklarace s realitou.

| Dvojice | Měřeno |
| --- | --- |
| `--neu-ink` `#1d2834` na `--neu-bg` `#d5dbe2` | 10.72 |
| `--neu-ink-2` `#3d4e60` na `--neu-bg` | 6.13 |
| `--neu-ink-3` `#44536a` na `--neu-bg` | 5.60 |
| `--neu-ink-3` `#44536a` na `--neu-well` `#c3ccd6` | 4.80 |
| `--neu-focus` `#245879` na `--neu-top` `#fbfcfd` | 7.44 |
| `--neu-focus` `#245879` na `--neu-bottom` `#cbd3dc` | 5.06 |
| `--lg-focus` `#1565c0` na bílé | 5.75 |
| `--lg-text-primary` `rgba(0,0,0,.87)` na bílé | 16.07 |
| `--lg-text-secondary` `rgba(0,0,0,.60)` na bílé | 5.74 |
| `--lg-text-tertiary` `rgba(0,0,0,.38)` na bílé | **2.68** |
| `--lg-text-tertiary` `rgba(0,0,0,.38)` na `#e5e9ee` | **2.61** |
| `--lg-success` `#0e793c` na bílé | 5.50 |
| `--lg-warning` `#936316` na bílé | 5.20 |
| `--lg-error` `#a2003c` na bílé | 8.07 |
| `--uspech` `#17c964` na bílé | **2.19** |
| `--uspech` `#17c964` na `#d5dbe2` | **1.57** |
| `--varovani` `#f5a524` na bílé | **2.04** |
| `--varovani` `#f5a524` na `#d5dbe2` | **1.46** |
| `--pozor` `#f31260` na bílé | **4.14** |
| `--pozor` `#f31260` na `#d5dbe2` | **2.97** |
| `--znacka` `#e36414` na bílé | **3.44** |
| `--akcent` `#1976d2` na bílé | 4.60 |
| noc `--uspech` `#45d483` na `#202832` | 7.79 |
| noc `--varovani` `#f7b750` na `#202832` | 8.39 |
| noc `--pozor` `#f54180` na `#202832` | **4.22** |

Tučně je pod 4.5:1, tedy pod `accessibility#Vision` pro text do 17 bodů.
Šest z osmnácti stavových dvojic je pod laťkou. To jsou hodnoty z
`preview/etalon.css:566` až `preview/etalon.css:590`.

V noci jsou stavové barvy v pořádku kromě `--pozor`, který má 4.22:1.

### 2.5 Kontrast, měřený na pixelech

Druhé měření: snímek stránky, glyf se hledá podle vypočtené barvy textu,
podklad jako medián zbytkových pixelů. Tím se dostane i na gradienty, kde
deklarovaný podklad neexistuje.

| Ukazatel | Číslo |
| --- | --- |
| Změřených prvků | 2631 |
| Pod 4.5:1 | 5 |
| Pod 3:1 | 0 |

Pět nálezů, všechny v denní kůži:

| Kde | Poměr | Text | Barva | Podklad |
| --- | --- | --- | --- | --- |
| `text` v grafu, noc, 1440 | 3.79 | "0 %" | `rgb(243, 246, 249)` | `rgb(118, 123, 130)` |
| `text` v grafu, noc, 402 | 3.83 | "0 %" | `rgb(243, 246, 249)` | `rgb(118, 122, 130)` |
| `span.nm` na doku, den, 402 | 4.29 | "Jobs" | `rgb(36, 88, 121)` | `rgb(202, 208, 214)` |
| `span.q-nastroje-popisek`, den, 1440 | 4.30 | "Month" | `rgb(68, 83, 106)` | `rgb(200, 208, 217)` |
| `span.q-nastroje-popisek`, den, 1440 | 4.43 | "Week" | `rgb(68, 83, 106)` | `rgb(204, 211, 219)` |

Pět nálezů se opakuje ve všech čtyřech kombinacích kůže a zařízení, které se
podařilo proměřit, a v žádné jiné. Ani jeden není pod 3:1. Tři z pěti jsou
pod 4.5 a nad 4.0, tedy mez, ne propad. Čtyři z pěti jsou v denní kůži.

Druhý a třetí řádek stojí za poznámku. Deklarovaný kontrast `--neu-ink-3`
`#44536a` na `--neu-well` `#c3ccd6` je 4.80, jak stojí v komentáři na
`preview/neu.css:5`. Naměřený pixelový podklad je ale světlejší, a tím i
slabší. Deklarace a realita se rozcházejí o půl bodu, a to je přesně ta
rezerva, kterou `preview/check.js:1305` popisuje jako problém tuše 3.

Čtyři z pěti nálezů jsou pod 4.5, ale nad 4.0, takže je to mez, ne propad.

### 2.6 Barva, která nese význam sama

| Místo | Co dnes | Je tam jiný signál |
| --- | --- | --- |
| `preview/knihovna.css:1941` `.q-pole.chyba .q-pole-vstup` | barva hrany na `--pozor` | text nápovědy ano, samotné pole ne |
| `preview/knihovna.css:1942` a `:1943` | barva popisku a nápovědy | slovo "chyba" v nápovědě, jinde ne |
| `preview/knihovna.css:4256` až `:4258` `.q-znak-dot` | bodka 8x8, barva podle `--uspech`, `--varovani`, `--pozor` | žádný |
| `preview/knihovna.css:4221` `.q-avatar.busy .tec-stav` | barva stavového proužku | žádný |
| `preview/etalon.css:4675` a `:4676` `.psaci.chyba` | barva spodní linky | text nápovědy vedle |
| `preview/etalon.css:3356` až `:3365` `.pill.uspech` a spol. | barva štítku i obrysu | text štítku ano |
| `preview/grafy.css:2179` `.kresba .zaporny` | čárkovaná čára, barva `--pozor` | čárkování ano, barva ne |

Tři místa jsou čistě na barvě: stavová bodka, stavový proužek avatara a
`--pozor` na `--f31260` v denní kůži, kde 2.97:1 proti `--neu-bg` znamená, že
červený bod na šedém podkladu není ani vidět.

`.q-znak-dot` je nejhorší případ. Osmibodová barevná kotoučka bez popisku je
přesně to, co `accessibility#Vision` popisuje jako red-green a blue-orange
páry, které barvoslepý člověk nerozezná.

### 2.7 Kde Papayai s Appleem přímo odporuje

1. **Jedna barva, dva významy.** `color#Best-practices`. V `preview/knihovna.css:3357`
   je `--uspech` použit jako obrysová barva štítku, jinde jako výplň. V
   `preview/grafy.css:3444` až `:3446` se `--uspech`, `--varovani` a `--pozor`
   přepojují na `--ink-2`, `--ink-3` a `--ink`, tedy na tuš. Stejný token, dvě
   různé věci.
2. **Materiál podle barvy.** `materials#Standard-materials`. `preview/liquid-vrstva.css`
   vybírá sklo podle toho, jak vypadá, ne podle úlohy. Konkrétně chybí
   vibrant vrstva, kterou by Apple na skle požadovala.
3. **Barva bez vibrance.** `materials#Standard-materials`: "Help ensure legibility
   by using vibrant colors on top of materials." Web vibrant nemá a
   `backdrop-filter` nenahradí. Tady je věc, kterou nelze vyřešit kódem.
4. **Tertiary text pod laťkou.** `accessibility#Vision`. `--lg-text-tertiary`
   `rgba(0,0,0,.38)` měří 2.68:1 na bílé a 2.61:1 na ložisku. Token je v
   `preview/design-system.css:31` a bere ho
   `.lg-input::placeholder` v `preview/design-system.css:280`. Místo
   `--lg-text-secondary`, který má 5.74:1.
5. **Stavové barvy pod laťkou.** `accessibility#Vision`. Viz 2.4.
6. **Barva jako jediný stav.** `accessibility#Vision`, `color#Inclusive-color`.
   Viz 2.6.
7. **Zvýšený kontrast nesahne na text.** `color#Best-practices`: "If you define
   a custom color, make sure to supply light and dark variants, and an increased
   contrast option for each variant." Repo má `prefers-contrast: more` jen na
   `preview/neu.css:313`, `preview/liquid-vrstva.css:257` a
   `preview/premium.css:214`, a to jen na obrys a výplň. Barva textu se nemění.
8. **Materiál místo významu v Liquid Glass.** `color#Liquid-Glass-color`:
   "Refrain from adding color to the background of multiple controls." Papayai
   v Liquid Glass režimu barvu skoro nepoužívá, tedy toto pravidlo dodržuje.
   To je správně a je to věc, kterou se chválit není potřeba, protože je to
   důsledek černobílé doktríny, ne volba podle Apple.

## 3 Cílový barevný systém

Zásada: role jsou sémantické a hodnota je jejich výplň. Hodnota se v jedné
roli nesmí měnit mezi kůžemi, mění se jen hodnota, ne role. Každá hodnota má
svůj původ, a je-li původ Apple, je to citace, je-li původ měření, je to
poznámka `naměřeno`.

### 3.1 Popředí, text

| Role | Kde dnes | Den | Noc | Původ |
| --- | --- | --- | --- | --- |
| `text/primary` | `--ink` | `#1d2834` | `#f3f6f9` | naměřeno 10.72 a 13.72, `color#iOS-iPadOS` "Label" |
| `text/secondary` | `--ink-2` | `#3d4e60` | `#ccd6e0` | naměřeno 6.13 a 10.11, "Secondary label" |
| `text/tertiary` | `--ink-3` | `#44536a` | `#adbdcc` | naměřeno 5.60 a 7.74, "Tertiary label" |
| `text/placeholder` | `--lg-text-tertiary` | `--ink-3` | `--ink-3` | nahradit 2.68, "Placeholder text" |
| `text/link` | `--akcent` | `#245879` | `#c7e5fb` | naměřeno 7.44 a 11.36, "Link" |
| `text/on-accent` | `--akcent-tuz` | `#fbfcfd` | `#202832` | role "text na akcentu", hodnota z `--neu-bg` |

`--lg-text-tertiary` v `preview/design-system.css:31` a `preview/design-system.css:130`
musí zmizet jako role pro text. Zůstane jen pro nesmyslné použití, a to
raději taky ne.

### 3.2 Pozadí, plocha

| Role | Kde dnes | Den | Noc | Původ |
| --- | --- | --- | --- | --- |
| `surface/primary` | `--neu-bg` | `#d5dbe2` | `#202832` | naměřeno jako `body` pozadí |
| `surface/secondary` | `--neu-povrch` | `#e5e9ee` | `#303a45` | "Primary for the overall view" |
| `surface/tertiary` | `--neu-bottom` | `#cbd3dc` | `#252e38` | "Secondary for grouping content" |
| `surface/well` | `--neu-well` | `#c3ccd6` | `#18212b` | "Tertiary for grouping content" |
| `separator` | `--rule-d` | `--neu-ink-3` na 20 % | `--neu-ink-3` na 24 % | "Separator" |

`color#iOS-iPadOS` dává přesně tři úrovně pozadí a to je to, co repo teď má.
Není co vymýšlet.

### 3.3 Akcent a stav

| Role | Kde dnes | Den | Noc | Původ |
| --- | --- | --- | --- | --- |
| `accent` | `--akcent` | `#1d2834` | `#f3f6f9` | zachovat, `color#Liquid-Glass-color` "monochromatic" |
| `status/success` | `--uspech` | `#0e793c` | `#a2e9c1` | `--lg-success`, `preview/design-system.css:36` a `:132` |
| `status/warning` | `--varovani` | `#936316` | `#fbdba7` | `--lg-warning`, `preview/design-system.css:37` a `:133` |
| `status/error` | `--pozor` | `#a2003c` | `#faa0bf` | `--lg-error`, `preview/design-system.css:38` a `:134` |

Tady je podstatná věc. `--lg-success`, `--lg-warning` a `--lg-error` už v
repozitáři jsou a měří 5.50, 5.20 a 8.07 na bílé. Jsou to hodnoty, které mají
Appleho smysl, protože nesou význam a Apple je nepřepisuje akcentem
(`color#App-accent-colors`). Dnes jsou ale mrtvé: grep po `preview/*.css`
najde `var(--lg-success)` 0krát, `var(--lg-warning)` 0krát a `var(--lg-error)`
1krát. Živé jsou starší hodnoty z `preview/etalon.css:566` až `:590`, které
měří 2.19, 2.04 a 4.14.

Cíl tedy není vymýšlet barvy. Cíl je přepojit tři existující, ale zapomenuté
tokeny a nechat staré hodnoty odejít.

### 3.4 Co s plochou kůží

`preview/surface.css:117` až `:119` přepisuje stav na monochromatický
(`#303030`, `#ededed`, `#181818`) a `preview/surface.css:129` až `:131` v noci
na `#e5e5e5`, `#303030`, `#ffffff`. To je vědomá volba: plochá kůže je
abstrakce systému, systém stav nebarví.

Odpovídá to `materials#Standard-materials` ("Avoid selecting a material or
effect based on the apparent color it imparts"), ale neodpovídá
`accessibility#Vision` ("Offer visual indicators, like distinct shapes or icons,
in addition to color"). Monochromatický stav bez jiného signálu je stav, který
nečte nikdo. Zůstává tedy otázka, jestli plochá kůže stav vůbec potřebuje.
To je rozhodnutí pro vlastníka, viz oddíl 7.

## 4 Změny po souborech

| Soubor | Co se mění | Proč | Riziko |
| --- | --- | --- | --- |
| `preview/design-system.css:31` a `:130` | `--lg-text-tertiary` přestane být barvou textu, přejde na `--lg-text-secondary` | `accessibility#Vision`, 2.68:1 je pod laťkou | nízké, používá se jen v `.lg-input::placeholder` na `preview/design-system.css:280` |
| `preview/design-system.css:35` a `:131` | `--lg-focus` zůstane, přidá se role `--lg-text-on-accent` | `color#System-colors`, role nesmí být přepsána významem | nízké |
| `preview/etalon.css:566` až `:590` | stavové hodnoty nahradí hodnotami z `preview/design-system.css:36` až `:38` | `accessibility#Vision` | střední, `--uspech` a `--varovani` jsou živé ve 31 a 13 pravidlech |
| `preview/neu.css:45` | `--lg-text-tertiary` se přestane přepojovat, placeholder si vezme `--lg-text-tertiary` | `color#System-colors`, sémantická role | nízké |
| `preview/grafy.css:3444` až `:3446` | přepojení stavu na tuš zmizí | `color#Best-practices`, jedna barva nemá znamenat dvě věci | střední, grafy se musí překreslit |
| `preview/knihovna.css:4256` až `:4258` | `.q-znak-dot` dostane tvar vedle barvy | `accessibility#Vision`, "Offer visual indicators, like distinct shapes or icons" | nízké, viz obrázky v `preview/screens` |
| `preview/knihovna.css:4221` | `.tec-stav` dostane tvar nebo text vedle barvy | totéž | nízké |
| `preview/knihovna.css:1941` | `.q-pole.chyba` dostá symbol u popisku | `color#Inclusive-color` | střední, `.q-pole` je 212 kusů v `index.html` |
| `preview/neu.css:313` | `prefers-contrast: more` se rozšíří na barvu textu | `color#Best-practices`, "an increased contrast option for each variant" | střední, `preview/vzhled-test.js:110` kontroluje právě tohle |
| `preview/surface.css:117` až `:131` | rozhodnutí, jestli plochá kůže stav barví | `accessibility#Vision` proti `materials#Standard-materials` | vysoké, dotýká se všech plochých obrazovek |
| `preview/liquid-vrstva.css:257` | `prefers-contrast: more` u skla musí zvednout i text | `color#Best-practices` | střední, `brána liquid-zapnuti` to hlídá |
| `preview/build.py:1561` a `:1562` | `theme-color` `#0b0b0b` a `#ececec` nejsou barvy žádné kůže | `color#Best-practices`, hodnota má odpovídat tomu, co je pod ní | nízké, ale je to jen dvě konstanty |

Poslední řádek je jen pro pořádek. `theme-color` v `preview/build.py:1561` je
`#0b0b0b` a v `:1562` `#ececec`, zatímco kůže ukazuje `#202832` a `#d5dbe2`.
Lišta prohlížeče tedy ukazuje jinou barvu než app. Apple to neřeší, ale
`color#Best-practices` říká "Make sure all your app's colors work well in light,
dark, and increased contrast contexts".

## 5 Které brány se rozbijí

### `vzhled`, `preview/vzhled-test.js`

Pravidlo, dnes, `preview/vzhled-test.js:60` až `:68`: načte `--ink-3` a
`--neu-well` a `--neu-top` z `getComputedStyle` a tvrdí, že
`min(contrast) >= 4.5`. Kde to má být, dnes ani nikde, je `brána` sama.
`preview/vzhled-test.js:110` navíc tvrdí, že `prefers-contrast: more` mění
sklo.

Co by mělo být: kontrola všech rolí z oddílu 3.1 a 3.3 proti všem plochám
z oddílu 3.2, v obou kůžích, proti deklarovaným hodnotám, ne proti dvěma
vybraným. A podmínka pro zvýšený kontrast, která by tvrdila, že se při
`prefers-contrast: more` mění i text, ne jen výplň. Zdroj
`accessibility#Vision` a `color#Best-practices`.

### `accessibility`, `preview/accessibility-nasucho.cjs`

Pravidlo, dnes: devět testů, všechny o pohybu, zvětšení a gestech
(`preview/accessibility-nasucho.cjs:27` až `:125`). Barvy se nedotýká vůbec.

Co by mělo být: test, že v `prefers-contrast: more` existuje role textu, která
má oproti výchozímu stavu významně vyšší rozdíl, jak vyžaduje
`color#Best-practices`. A test, že každý stavový signál, který nese význam, má
vedle barvy ještě druhý signál, podle `accessibility#Vision`.

### `shoda`, `preview/shoda.js`

Pravidlo, dnes, `preview/shoda.js:484` a `:485`: na vzorku prvků porovnává
`poz` a `pop`, tedy podklad a barvu textu, mezi telefonem a stolem, v každé
kůži zvlášť. `preview/shoda.js:935` navíc tvrdí, že Den a Noc mají stejné
nálezy na stejných prvcích.

Co by mělo být: nic. Tohle je pravidlo o stabilitě, ne o laťce, a platí dál.
Kdyby se měnila barva textu, `shoda` to pozná a to je správné.

Pozor na to, co už brána sama zapsala: `preview/shoda.js:661` až `:667`
popisuje šest rozdílů na barvě popředí tlačítek, které zmizely po 4 sekundách.
Jakmile začne barva přecházet jinak, může se to vrátit.

### `check`, `preview/check.js`

Pravidlo, dnes, `preview/check.js:1906` až `:1911`: z obrazu glyfu proti
podkladu, `kontrastPodGlyfy` z `preview/check.js:762`, padá pod 4.5. Výjimky
vede `VYJIMKY_KONTRAST` na `preview/check.js:1292` a dnes je prázdná, a prázdná
musí zůstat prázdná, protože brána hlásí mrtvou výjimku.

Co by mělo být: nic jiného než přidat role z oddílu 3 do seznamu ploch, proti
kterým se měří. Měření je už správné, je to pixelová pravda.

### `console-design`, `preview/console-design-test.js`

Pravidlo, dnes, `preview/console-design-test.js:153`: v `forced-colors: active`
musí být vidět focus na položce doku. Jiné barvy neřeší.

Co by mělo být: přidat, že v `forced-colors: active` zůstává rozlišitelný
stavový signál, protože systém vynutí barvy zabil a musí zbýt tvar nebo text.
Podle `accessibility#Vision`.

### `ux-states`, `preview/ux-states-test.js`

Pravidlo, dnes: běží nad sestaveným artefaktem, `--built`. Barvu neřeší.

Co by mělo být: test, že stav prázdna, stav načítání a stav chyby
(`preview/design-system.css:149` až `:152`) nesou rozdíl, který nejde o barvu.
Dnes je `.lg-error` jediný z trojice s jinou barvou podkladu.

### `control-states`, `preview/control-states-test.js`

Pravidlo, dnes: stavy ovladačů. Barvu neřeží, grep na `color` v souboru nic
nemá.

Co by mělo být: test, že každý stav ovladače má kromě barvy ještě geometrický
nebo textový signál. `color#Best-practices` to vyžaduje slovy "Subtle scaling and
responsive animation are the primary ways to denote interactivity when an element
is in focus."

### `seo`, `seo/nasucho.js`

Pravidlo, dnes: barvu neřeží. `theme-color` je v `preview/build.py:1561` a
`:1562`.

Co by mělo být: nic. `theme-color` není sémantická barva, je to
`prefers-color-scheme` most do prohlížeče, a tam platí `color#Best-practices`
o světlém a tmavém. Hodnoty se dají spojit s `--neu-bg`, ale brána to nemusí
hlídat.

### `skeu`, `preview/skeu-test.js`, a `shoda-skeu`, `preview/shoda.js`

Pravidlo, dnes: geometrie a stavy skeu, barvu neřeží.

Co by mělo být: nic. Skelet je monochromatický a to Apple neká.

### `liquid-zapnuti`, `preview/liquid-zapnuti.cjs`

Není v zadání, ale padne. Když `--lg-text-tertiary` přestane být textem,
`preview/liquid-zapnuti.cjs` porovnává podklady skla a přestane se trefovat.
Je potřeba ho přepočítat ve stejném kroku.

## 6 Kroky, od nejmenšího

Každý krok jde poslat samostatně a má svou bránu.

1. **`--lg-text-tertiary` přestane být textem.** Jeden řádek v
   `preview/design-system.css:31` a `:130` a jedno v `preview/neu.css:45`.
   Prokáže `check` a `vzhled`. Nejmenší krok, a odstraní jediný token pod
   3:1, který je v defaultní kůži živý.
2. **Doplnit role, které chybí, bez přepojení.** `--lg-text-on-accent`,
   `--lg-separator`. Prokáže `build` a `vzhled`, protože ještě nic nepřepne.
3. **Přepojit stav na hodnoty, které už v repozitáři jsou.** Tři řádky v
   `preview/etalon.css:566` až `:590` nahradit hodnotami z
   `preview/design-system.css:36` až `:38`. Prokáže `check`, `skeu` a
   `grafy`. Padne `shoda`, protože barva se změní, a to je ta brána, která
   má spadnout a potvrdit, že rozdíl je jen barva a ne tvar.
4. **`prefers-contrast: more` sahne na text.** Rozšířit `preview/neu.css:313`
   a `preview/liquid-vrstva.css:257` o roli textu. Prokáže `vzhled`, protože
   `preview/vzhled-test.js:110` už právě tohle kontroluje.
5. **Ne-barvový signál u stavové bodky.** `preview/knihovna.css:4256` až
   `:4258`. Prokáže `control-states` a `ux-states` a snímky v
   `preview/screens`.
6. **Ne-barvový signál u chyby pole.** `preview/knihovna.css:1941` až
   `:1943`. Prokáže `accessibility` a `ui02-ack`.
7. **`theme-color` z barvy kůže.** Dvě konstanty v `preview/build.py:1561`
   a `:1562`. Prokáže `build` a `seo`.
8. **Rozhodnutí o ploché kůži.** `preview/surface.css:117` až `:131`. Tohle
   je krok, který nesmí jít přes bránu bez odpovědi vlastníka, viz oddíl 7.

## 7 Rizika a otevřené otázky

1. **Systémové barvy web nesní. Tady se to nedá překonat.**
   `color#System-colors` říká "Avoid hard-coding system color values in your
   app. Documented color values are for your reference during the app design
   process. The actual color values may fluctuate from release to release."
   Web nemá `UIColor.label`. `light-dark()` a `color-mix()` jsou náhrada, ne
   ekvivalent. Otázka pro vlastníka: **jak daleko imitovat?**
   - Varianta A, jen sémantické názvy. Vlastní hodnoty, názvy jako
     `text/primary`. Odpovídá záměru Apple, nedává falešný dojem, že barva je
     systémová. Doporučuji.
   - Varianta B, kopírat čísla z návrhů. Poruší "Avoid hard-coding", a navíc
     je nemáme odkud: tabulka je obrázky.
   - Varianta C, `light-dark()` na systémových barvách CSS jako
     `CanvasText` a `Canvas`. Reálně existuje a blíží se, ale není to
     `systemColor()`, není to zdokumentované Applem a bude se to měnit.
2. **Vibrant colours nejsou k dispozici.** `materials#Standard-materials`: "Help
   ensure legibility by using vibrant colors on top of materials." Web vibrant
   nemá a `backdrop-filter` nenahradí, protože vibrant mění barvu podle
   podkladu před sloupem, ne rovnoměrně. Toto je věc, kterou se v kódu
   nevyřeší. Jediná náhrada je držet si rezervu kontrastu ručně, což repo už
   dělá na `preview/neu.css:5`.
3. **`--lg-text-tertiary` je v kontraktu dvou věcí.** Změna kroku 1 je malý
   řádek, ale `--lg-text-tertiary` je i jinde. Před krokem 1 je potřeba grep
   po `preview/` a `preview/moduly/`, ne jen po `*.css`.
4. **`--znacka` `#e36414` je 3.44:1 a žije.** Použití je jediné,
   `preview/etalon.css:751` a `:792`. Není to stavová barva, je to značka, a
   nikdo neví co znamená. Patří do kroku 3 nebo do seznamu k odstranění.
5. **Čtrnáct skoro duplicitních párů.** Viz 2.2. Některé jsou neškodné
   (`#cbd3dc` a `#ccd6e0` jsou den a noc téže plochy), některé ne
   (`#fbfcfd` a `#ffffff` jsou dvě plochy, které nerozlišíš). Sjednocení musí
   jít po párech, ne globálně, jinak se rozsype `--neu-face`.
6. **`check.js:1305` si stěžuje na to samé.** Komentář v `preview/check.js:1305`
   až `:1310` říká, že tuš 3 má nad laťkou rezervu 0,40 a vrstva stavu s krytím
   0.04 ji spotřebuje. Naměřený pixelový podklad pod
   `span.q-nastroje-popisek` byl `rgb(200, 208, 217)`, ne `#c3ccd6`, a tím
   kontrast klesl na 4.30. To je potvrzení, že deklarace nelze brát jako
   měření.
7. **Plochá kůže a stav.** `preview/surface.css:117` až `:131` dělá stav
   monochromatickým. Podle `materials#Standard-materials` je to správné,
   podle `accessibility#Vision` chybí druhý signál. Která věta má v repozitáři
   převážit, je rozhodnutí vlastníka, ne měření.
8. **Neočekávané brány.** Krok 3 mění barvu stavu, a `--uspech` je živý v 31
   pravidlech, `--varovani` ve 13 a `--pozor` ve 33. `shoda-skeu` a `skeu`
   nemusí spadnout, ale `shoda` spadne, a má spadnout.
9. **Katalog screenshotů.** `preview/screens` má snímky, ve kterých jsou barvy
   stavu zapsané. Změna v kroku 3 je znamená nové snímky. `brána` na to není,
   ale vlastník to uvidí.
10. **Měření, které tu není.** Měřeno bylo na `body` třídě
    `app skin-den plochy liquid` a `app skin-noc plochy liquid`, tedy v ploché
    kůži, s `liquid` zapnutým. Neuromorfní kůže (`plochy` vypnuté) se
    nepodařilo proměřit: zápis `plochy: false` do
    `localStorage['etalon-data-zarizeni']` před načtením stránky třídu na těle
    neodstranil, takže neuromorfní kůže zůstala neproměřená. `liquid`
    vypnuté rovněž ne. `preview/vzhled-test.js:58` tvrdí, že na startu
    `liquid` vypnuté je, takže výchozí stav je jiný než to, co bylo měřeno.
    Krok 1 a krok 4 to pokrývají, krok 3 potřebuje doplňující průchod
    přes přepínač v Nastavení, ne přes `localStorage`.
