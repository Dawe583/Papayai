# 02. Rozvržení podle Apple HIG

Plan, ne změna. Kód, brány, doklady ani git se tu nemění. Jeden výstup:
tento soubor.

Předmět otázky: jak má vypadat kostra Papayai, tedy plocha `.stage`,
lišta `.dock` a sloupec obsahu, a kde dnes odporuje tomu, co Apple píše
sám. Všechno ostatní, tedy barva, materiál, písmo, stín a tón, tenhle
dokument neřeší. Tam je brána `preview/elevace.js` a `docs/03-design.md`.

## 0. Zdroj, podmínky citace a jak se měřilo

### 0.1 Staženo

Všechno 28. září 2026 z adresy
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/`:

| Soubor | Co v něm bylo |
| --- | --- |
| `layout.json` | průběžný text, 14 oddílů, tabulky dvou až devítisloupcových mřížek |
| `foundations.json` | žádný průběžný text, jen tabulka odkazů na podtémata |
| `sidebars.json` | průběžný text, oddíly Best practices a Platform considerations |
| `tab-bars.json` | průběžný text, oddíly Best practices a Platform considerations |
| `toolbars.json` | průběžný text, oddíly Best practices, Titles, Navigation, Actions, Item groupings |
| `windows.json` | průběžný text, oddíly Best practices a macOS window anatomy |

Lidská stránka je JavaScript aplikace a její HTML je prázdná, ověřeno
na `https://developer.apple.com/design/human-interface-guidelines/layout`,
soubor 17 832 bajtů a jediné `id` jsou `app` a
`account-menu-authenticated-template`. Text byl vytažen ze všech uzlů
`type: "text"` pod `primaryContentSections`. `foundations.json` má pod
`primaryContentSections` jen `items` s odkazy, žádný uzel `type: "text"`,
tedy z něj není co citovat.

**Tvary odkazů na oddíly.** Odkaz na oddíl má v referencích stažených
JSON tvar `/design/human-interface-guidelines/layout#Size-classes`, tedy
poslední složka je nadpis oddílu s mezerou nahrazenou pomlčkou a s
původním psáním velikosti písmen. Z 21 kotev v tomto souboru je
ověřen proti referencím staženého JSON jediná, totiž
`layout#Size-classes`. Zbývajících dvacet je odvozeno stejným pravidlem
z nadpisu oddílu, jak je píše `primaryContentSections`.

**Paměť citace.** Ve výpisech je U+2014 EM DASH nahrazen U+002D
HYPHEN-MINUS, podle skillu `papayai-pomlcky`. U+2014 nenese význam, nese
typografii. Všechno ostatní je doslovné, včetně U+2019 v posesivních
tvarech a stažených podmínkách jako `They’re`. Apple má na několika
místech mezeru před tečkou, například `a background extension effect .`,
`or its idiom )`; ta je zde zredukována, protože je to whitespace.
Ověřeno skriptem, který každou anglickou citaci v tomto souboru
porovná proti staženému JSON: 38 citací, 38 sedí. Dvě další citace
v blocích `>` jsou české a pocházejí z repa, ne od Appleho.

**`HIG to neřeší`.** Kde Apple nevydá větu, je tam napsáno `HIG to
neřeší`. Žádné číslo v oddílu 3 není převzato z hlavy. Každé je buď
citace, nebo číslo z měření v tomto dokumentu, a je to označené.

### 0.2 Jak se měřilo

Chromium přes Playwright, `file://` nad sestaveným `/index.html`,
`document.body.className = 'app skin-den plochy'`, průchod přes
`window.Etalon.app.jdi(pohled)`, síť zavřená přes `preview/sit.js`.
Poměr pixelů 1 ve všech třech případech.

Měřeno na 41 pohledech, tedy na kompletu `OBRAZOVKY` z
`preview/build.py:171-258`, a na průchodu šířek 360, 390, 402, 480, 599,
600, 700, 768, 899, 900, 1024, 1194, 1279, 1280, 1366, 1440, 1600, 1920
a 2560 při výšce 900.

Skripty jsou vyhozené, leží v `/tmp`, v repozitáři nic z toho nezůstalo.
Repozitář se při měření nezměnil.

## 1. Naměřený dnešní stav

Toto jeoddíl je fakt. Nic v něm není plán.

### 1.1 Tři hlavní šířky

| Co | 402 x 874 | 1440 x 900 | 1920 x 900 |
| --- | --- | --- | --- |
| `.screen` | 0 az 402 | 0 az 1440 | 0 az 1920 |
| `.dock` | `absolute`, 16 az 386, šířka 370, výška 76, horní hrana 774, dolní 850, rádius 18 | `fixed`, 0 az 264, šířka 264, výška 900, rádius 0, pozadí průhledné | `fixed`, 0 az 264, šířka 264, výška 900, rádius 0 |
| `.stage` | 0 az 402 | 264 az 1440 | 264 az 1920 |
| padding plochy | 24 / 20 / 120 / 20 | 28 / 40 / 32 / 40 | 28 / 40 / 32 / 40 |
| sloupec obsahu | 20 az 382, šířka 362 | 304 az 1400, šířka 1096 | 304 az 1880, šířka 1576 |
| levý okraj sloupce | 20 | 40 | 40 |
| pravý okraj sloupce | 20 | 40 | 40 |

Další šířky, pro úplnost: 2560 dává sloupec 304 az 2520, šířka 2216,
a stále okraje 40 a 40. 1279 dává sloupec od 264, 1280 od 304.

### 1.2 Kolik obrazovek má jiný sloupec

Ze 41 pohledů na 1440 a na 1920:

| Sloupec | Kolik | Které |
| --- | --- | --- |
| 40 a 40, šířka 1096 na 1440 a 1576 na 1920 | 31 | většina seznamů |
| 24 a 24, šířka 1128 a 1608 | 5 | `nabidky`, `sliby`, `seo`, `pipeline`, `klient-plus` |
| 640, vystředěno, okraje 268 a 268 na 1440 a 508 a 508 na 1920 | 4 | `uvod`, `zapis`, `klienti`, `prihlaseni`, všechny bez lišty |
| 1080, vystředěno, okraje 288 a 288 | 1 | `nabidka` |
| 1280, vystředěno, okraje 188 a 188 na 1920 | 1 | `knihovna` |

Tedy sloupce na stolem jsou čtyři různé šířky a pět různých okrajů.
Žádný z nich není zapsaný v jednom pravidle.

### 1.3 Vodorovné přetečení

Nula. 41 pohledů krát tři šířky, a pět pohledů krát devatenáct šířek.
`document.documentElement.scrollWidth - clientWidth` je 0 všude,
`.stage.scrollWidth - clientWidth` je 0 všude. Toto je čistá věc, kterou
dnes drží `preview/stul.js` sloupcem `pretec`.

### 1.4 Lišta

Na 402 x 874: čtyři sloty, jeden otvor a jeden medailon. Sloty na x = 27,
98, 237 a 308, každý 67 x 49,2. Medailon 175 az 227, 52 x 52, y 794.
Sloty jsou rozdělené medailonem, dva vlevo a dva vpravo.

Na 1440 x 900: dvacet slotů, každý 239 x 46, na x = 12, y od 270,2 do
1228,2. Okno má 900, takže spodní 328,2 bodu leží pod okrajem. Lišta je
`fixed`, `height: 100vh`, `overflow-y: auto`, takže se to dohodne
rolováním. Na 1920 x 900 devatenáct slotů, y od 270,2 do 1182,2.

### 1.5 Stupnice mezer

Na 1440, přes 41 pohledů, 91 210 užití paddingu, marginu a gapu:
**43 různých hodnot v bodech**.

```
0 1 2 3 4 5 6 7 8 9 9,6 10 11 12 13 14 15 16 16,5 18 19 20 22 23 24
25 25,98 26 28 32 40 44 48 55 59,83 60 72 89 110,13 127,03 177
184,28 193,94
```

Zapsaný žebřík má šest hodnot, 8, 16, 24, 40, 48 a 72
(`docs/03-design.md:96`, `preview/etalon.css:104-109`). Z těch 43
hodnot leží na žebříku 6, mimo ně je 37.

Nejpoužívanější mimo žebřík, podle počtu užití: 10 (2 187), 18 (500),
20 (27), 22 (27), 28 (226), 14 (399), 12 (1 407).

### 1.6 Stupnice rádiusů

Na 1440, přes 41 pohledů: **21 různých hodnot, z toho 20 nenulových**.

```
0 1 2 3 5 6 7 8 10 12 14 16 18 20 22 24 27 28 30 42 46
```

Nejpoužívanější: 10 (727 užití), 18 (368), 12 (335), 8 (127), 28 (98),
14 (90), 42 (24).

Jsou tu dvě zapsané rodiny, ne jedna:

- sklo, `preview/etalon.css:1594-1597` a `:815`: `--r-s 8`, `--r-m 12`,
  `--r-l 16`, `--r-sklo 24`;
- kůže Surface, `preview/etalon.css:6444-6447`: `--r-s 12`, `--r-m 18`,
  `--r-l 26`, `--r-sklo 30`, z toho odvozené `--r-vnitrni 14`,
  `--r-vnitrni-m 14` a `--r-vnitrni-l 10` na
  `preview/etalon.css:6456-6461`;
- třetí rodina, `preview/neu.css:22`: `--neu-radius-s 12`,
  `--neu-radius-m 18`, `--neu-radius-l 28`, `--neu-radius-plny 999`.

Hodnoty 42 a 46 nejsou tokeny. 42 je výpočet
`calc(var(--console-pad) + var(--neu-radius-m))`, tedy 24 plus 18,
v `preview/console.css:14`. 46 je dvojnásobek 23, a 23 je
`font-size` zhlavy lišty v `preview/console.css:273`.

### 1.7 Zlomové body, jak vyšly

Průchod šířkami na pěti pohledech:

| Šířka | lišta | padding plochy | levá hrana sloupce | pravá hrana sloupce |
| --- | --- | --- | --- | --- |
| 360 | 16 az 344 | 24/20/120/20 | 20 | 340 |
| 402 | 16 az 386 | 24/20/120/20 | 20 | 382 |
| 599 | 16 az 583 | 24/20/120/20 | 20 | 579 |
| 600 | 24 az 576 | 24/20/120/20 | 20 | 580 |
| 768 | 24 az 744 | 24/20/120/20 | 20 | 748 |
| 899 | 24 az 875 | 24/20/120/20 | 20 | 879 |
| 900 | 0 az 240 | 24/24/28/24 | 264 | 876 |
| 1279 | 0 az 240 | 24/24/28/24 | 264 | 1255 |
| 1280 | 0 az 264 | 28/40/32/40 | 304 | 1240 |
| 1440 | 0 az 264 | 28/40/32/40 | 304 | 1400 |
| 1920 | 0 az 264 | 28/40/32/40 | 304 | 1880 |

Tři skoky, všechny ostré:

1. **599 az 600.** Lišta se posune o 8 bodů doprava, 16 az 24, sloupec
   zůstane na 20. Zdroj je `@media (min-width: 600px)` v
   `preview/etalon.css:369-370`, který mění `--pad-x` z 16 na 24, a
   telefonové pravidlo v `preview/console.css:249`, které má 20px zapsané
   napevno a `--pad-x` nezná.
2. **899 az 900.** Lišta se přesune z plovoucí na fixní a z 24 na 240
   bodů, plocha dostane 24 místo 20 na každé straně.
3. **1279 az 1280.** Lišta 240 az 264, okraj 24 az 40, levá hrana
   sloupce 264 az 304. Změna o 1 bod šířky okna posune obsah o 40 bodů
   doprava a pravý okraj o 16.

### 1.8 Overview je o 1,3 bodu vedle

Na všech devatenácti šířkách, od 360 do 2560, má Overview sloupec
posunutý. Měřeno 21,3 místo 20 na telefonu, 305,8 místo 304 na stole.
Rozdíl okrajů 2,6 na telefonu a 3,6 na stole.

Příčina je ve frakčních drahách mřížky, ne v okraji. Změřeno
`grid-template-columns` na `.pr-obal`:

| Šířka | dráhy |
| --- | --- |
| 900 | `342,984px 245px` |
| 1024 | `415,328px 296,656px` |
| 1279 | `564,078px 402,906px` |
| 1440 | `484,891px 312,828px 250,266px` |
| 1600 | `558,922px 360,594px 288,484px` |
| 1920 | `706,984px 456,109px 364,906px` |

Zdroj je `preview/console.css:299`, `:318` a `:302`, tedy zápisy
`minmax(0, 1.55fr) minmax(280px, 1fr) minmax(240px, .8fr)`. Zlomové
`minmax` minima jsou celá, `fr` ne, a `fr` se dělí na zlomky.

## 2. Appleho pravidla, doslova

Zdroj všech citací v tomto oddílu:
<https://developer.apple.com/design/human-interface-guidelines/layout>,
<https://developer.apple.com/design/human-interface-guidelines/sidebars>,
<https://developer.apple.com/design/human-interface-guidelines/tab-bars>,
<https://developer.apple.com/design/human-interface-guidelines/toolbars>,
<https://developer.apple.com/design/human-interface-guidelines/windows>.
Change log na stránce Layout zaznamenává `September 9, 2026 Updated
guidance to reflect current best practices.`

### 2.1 Čtení a význam, `layout#Visual-hierarchy`

> "Order content by relative importance. People often start by viewing
> content in reading order - that is, from top to bottom and from the
> leading to trailing side - so place the most important items near the
> top and leading side of the window or display."

> "Align elements to make them easier to scan, and use indentation to
> convey hierarchy. Alignment makes an app look neat and organized, and
> can help people track content while scrolling or moving their eyes.
> People assume that aligned items are related to each other, and
> conversely, they perceive indented items as subordinate to the item
> they follow."

Poslední dvě věty jsou přesné pravidlo pro oddíl 3.3 tohoto dokumentu.
Odsazení a zarovnání nesou informaci. Když je hrana nedodržaná, čtenář
neví, kde prvek patří.

> "Group related items to clearly express related information or
> functions. For example, you might use negative space, container shapes,
> or separator lines to show which elements are related and which are
> unrelated."

> "Use progressive disclosure to make layouts cleaner and easier to
> interact with. An interface with too much content and too many choices
> makes it harder to find information quickly, and harder to understand
> the choices that are available."

### 2.2 Ovladače proti obsahu, `layout#Visual-hierarchy`

> "Differentiate controls from content. Take advantage of the Liquid
> Glass material on all platforms that support it to provide a distinct
> appearance for your controls. Instead of applying a solid or
> semi-opaque background color beneath controls, use a scroll edge effect
> to visually elevate controls above content."

> "For full-screen background content, be sure to extend it underneath
> sidebars, toolbars, and tab bars to fit the entire screen or window. If
> scaling a background image to the full window edge results in
> components like sidebars or inspectors covering important parts of the
> image, you can use a background extension effect to flip and blur the
> image, mirroring it beneath adjacent components and providing the
> appearance that the background image extends beneath them."

Toto je věta, která Papayai neplatí. Oddíl 3.3 měří, že pod lištou nic
není.

### 2.3 Přizpůsobivost, `layout#Adaptability`

> "Apps and games need to adapt to different display sizes, orientation
> changes, window sizes, and multitasking states."

> "Design a layout that adapts gracefully and consistently. People expect
> your experience to remain familiar when they rotate their device,
> resize a window, add another display, or switch to a different device.
> You can help ensure an adaptable interface by respecting system-defined
> safe areas, margins, and guides (where available) and specifying layout
> modifiers to fine-tune the placement of views in your interface."

> "Be prepared for text-size changes. People use Dynamic Type to increase
> text size to be more readable, which occurs at the system level. Apps
> that don’t respond to this setting can be difficult or impossible to use
> for people who rely on this feature. Support Dynamic Type by adjusting
> your layout to accommodate text at larger sizes. For example,
> horizontally adjacent views may need to stack vertically to provide
> more space for text; table rows or other containers may need to grow in
> height so that text isn’t cropped or doesn’t overlap other content; and
> table rows with a single line of text by default might need to grow
> vertically to accommodate multiple lines of text."

> "Preview your app on multiple devices, using different size classes,
> localizations, and text sizes. You can streamline the testing process by
> first testing versions of your experience that use the largest and the
> smallest layouts."

Poslední věta je přesně to, co `preview/stul.js` dělá, a to, co tento
dokument navrhuje rozšířit o devatenáct šířek místo pěti.

### 2.4 Třídy velikosti, `layout#Size-classes`

> "In iOS and iPadOS, size classes are an indication of how much
> horizontal and vertical space is available to an app’s interface. Each
> dimension - horizontal and vertical - is represented by one of two size
> classes: compact or regular ."

> "Determine layout based on size classes, not device type or orientation.
> Size classes describe the actual space available, regardless of
> whether an app is in portrait or landscape. Conversely, a device’s
> orientation and type (also called its idiom ) aren’t useful for making
> layout decisions because they don’t provide your app with information
> about how much space is available. Size classes also let your app’s
> interface adapt to a wide range of window sizes."

> "Keep functionality the same as size classes change, and keep layout
> changes recognizable and familiar to the platform. Don’t change your
> app’s functionality based on the space it occupies. However, you can
> change the amount of functionality that’s visible onscreen as the
> amount of space changes."

> "Consider taking advantage of larger spaces to switch from a tab bar to
> a sidebar or expose functionality that might otherwise be grouped into
> an overflow menu."

Poslední věta popisuje přesně to, co Papayai už dělá: telefon má
plovoucí lištu dole, stůl má pevnou lištu vlevo. Funkčnost se nemění,
mění se jen podoba. Tady Papayai Appleovi vyhovuje a to je třeba říci
nahlas.

**HIG to neřeší.** Žádný bod v bodech. `size classes` jsou dvě, a
`compact` a `regular` mají v iOS vyjádření v bodech, HIG je však
nepíše. Žádný bod zlomu, žádná šířka okna, žádná výška. Všechno
číselné v oddílu 3 proto pochází z měření v oddílu 1, ne od Appleho.

### 2.5 Míry a bezpečná zóna, `layout#Guides-and-safe-areas`

> "A layout guide defines a rectangular region that helps you position,
> align, and space your content on the screen. The system includes
> predefined layout guides that make it easy to apply standard margins
> around content and restrict the width of text for optimal readability.
> You can also define custom layout guides."

> "A safe area defines the area within a window that isn’t covered on the
> edge by a hardware feature or another view within the window, like a
> toolbar, tab bar, or status bar. Respecting the safe area is essential
> to make sure system UI and hardware features like the Dynamic Island
> don’t obstruct content and controls."

Toto jsou dvě věty, na kterých stojí celý cílový systém. `restrict the
width of text for optimal readability` je jediné, co Apple o šířce
sloupce říká, a `A safe area defines the area within a window that isn’t
covered... by another view within the window, like a toolbar, tab bar, or
status bar` je jediné, co Apple říká o vztahu lišty a obsahu.

**HIG to neřeší.** Kolik bodů má okraj. Kolik bodů má bezpečná zóna.
Kolik bodů má šířka lišty. Kolik bodů má strop sloupce. Žádná z těchto
věcí není v této větě ani v jiné větě na stránce Layout.

### 2.6 macOS, `layout#macOS`

> "Avoid placing controls or critical information at the bottom of a
> window. People often move windows so that the bottom edge is below the
> bottom of the screen."

`layout#Platform-considerations` pro iOS a iPadOS říká:
"No additional considerations for iOS or iPadOS."

### 2.7 Mřížky, `layout#Grids`

> "The following grid layouts provide an optimal viewing experience. Be
> sure to use appropriate spacing between unfocused rows and columns to
> prevent overlap when an item comes into focus."

> "Use consistent spacing. When content isn’t consistently spaced, it no
> longer looks like a grid and it’s harder for people to scan."

> "Make partially hidden content look symmetrical. To help direct
> attention to the fully visible content, keep partially hidden
> offscreen content the same width on each side of the screen."

Tabulky pod tabulkou mřížek uvádějí jediné hodnoty, které Apple na
stránce Layout píše jako body:

| Mřížka | Šířka nezaostřeného obsahu | Vodorovná mezera | Minimální svislá mezera |
| --- | --- | --- | --- |
| dvousloupcová | 860 pt | 40 pt | 100 pt |
| třísloupcová | 560 pt | 40 pt | 100 pt |
| čtyřsloupcová | 410 pt | 40 pt | 100 pt |
| pětsloupcová | 320 pt | 40 pt | 100 pt |
| šestisloupcová | 260 pt | 40 pt | 100 pt |
| sedmisloupcová | 217 pt | 40 pt | 100 pt |
| osmisloupcová | 184 pt | 40 pt | 100 pt |
| devítisloupcová | 160 pt | 40 pt | 100 pt |

Toto jsou mřížky pro ostrůvek, ne pro web. Apple to píše pod
`layout#tvOS` a pod nadpis `Grids`, a u nich mluví o zaostření a
překryvu, tedy o dálkovém ovladači. **HIG to neřeší** šířku sloupce
webové aplikace. Čísla 860 a 560 se v tomto dokumentu používají jen jako
řádový ukazatel, ne jako laťka.

### 2.8 visionOS, `layout#visionOS`

> "In general, support resizing. The ability to resize windows and volumes
> is standard behavior in visionOS, just as in macOS and iPadOS. When
> you allow resizing, make sure your layout adapts well as it changes
> size, and prefer to keep content horizontally centered at very large
> sizes so people can easily view and interact with it."

> "You can also choose to set a minimum and maximum size for windows,
> volumes, and attached UI elements like ornaments. Use these settings to
> keep elements from overlapping at small sizes, and to keep large
> layouts from becoming too unwieldy; but don’t use minimum and maximum
> sizes as a way to prevent resizing."

První věta věty o centrování platí pro macOS a iPadOS taky, protože
odkaz na ně je v první větě. Papayai je resize schopná (oddíl 1.3,
nula přetečení na devatenácti šířkách) a centrování neplatí (oddíl 1.1,
1576 bodů na 1920, stále přilepené k liště).

**HIG to neřeší.** Od jaké šířky je okno "velmi široké". Žádné číslo.

### 2.9 Lišta v boku, `sidebars`

Úvod stránky:

> "A sidebar requires a large amount of vertical and horizontal space.
> When space is limited or you want to devote more of the screen to other
> information or functionality, a more compact control such as a tab bar
> may provide a better navigation experience. For many apps, you don’t
> need to choose between a tab bar or sidebar for navigation; instead,
> you can adopt a style of tab bar that provides both."

`sidebars#Best-practices`:

> "Extend visually rich content beneath the sidebar. In iOS, iPadOS, and
> macOS, as with other controls such as toolbars and tab bars, sidebars
> can float above content in the Liquid Glass layer. To reinforce the
> separation, you can extend content beneath the sidebar either by letting
> it horizontally scroll or by applying a background extension effect . A
> background extension effect mirrors adjacent content to give the
> impression of stretching it under the sidebar."

> "When possible, let people customize the contents of a sidebar. A
> sidebar lets people navigate to important areas in your app, so it
> works well when people can decide which areas are most important and in
> what order they appear."

`sidebars#macOS`:

> "A sidebar’s row height, text, and glyph size depend on its overall
> size, which can be small, medium, or large. You can set the size
> programmatically, but people can also change it by selecting a
> different sidebar icon size in General settings. Consider automatically
> hiding and revealing a sidebar when its container window resizes. For
> example, reducing the size of a Mail viewer window can automatically
> collapse its sidebar, making more room for message content. Avoid
> putting critical information or actions at the bottom of a sidebar.
> People often relocate a window in a way that hides its bottom edge."

`sidebars#iOS,-iPadOS`:

> "When you use the style of tab view to present a sidebar, you choose
> whether to display a sidebar or a tab bar when your app opens. Both
> variations include a button that people can use to switch between them.
> This style also adapts its appearance depending on the platform, and
> responds automatically to rotation and window resizing, providing a
> version of the control that’s appropriate to the width of the view. To
> display a sidebar only, use to present a sidebar in the primary pane of
> a split view, or use . Consider using a tab bar first."

Tři věty jsou tu pro Papayai přímo: `sidebars can float above content`,
`extending content beneath the sidebar either by letting it horizontally
scroll or by applying a background extension effect`, a
`Consider automatically hiding and revealing a sidebar when its container
window resizes`. Papayai ani jednu nemá.

**HIG to neřeší.** Kolik bodů má lišta. Ani jedno slovo o tom, že má
plavat. Ani slovo o tom, že se má skrývat.

### 2.10 Lišta dole, `tab-bars`

`tab-bars#Best-practices`:

> "Use a tab bar to support navigation, not to provide actions. A tab bar
> lets people navigate among different sections of an app, like the Alarm,
> Stopwatch, and Timer tabs in the Clock app. If you need to provide
> controls that act on elements in the current view, use a toolbar
> instead. Make sure the tab bar is visible when people navigate to
> different sections of your app. If you hide the tab bar, people can
> forget which area of the app they’re in. The exception is when a modal
> view covers the tab bar, because a modal is temporary and
> self-contained."

`tab-bars#iOS`:

> "A tab bar floats above content at the bottom of the screen. Its items
> rest on a background that allows content beneath to peek through. For
> tab bars with an attached accessory, like the MiniPlayer in Music, you
> can choose to minimize the tab bar and move the accessory inline with it
> when a person scrolls down. A person can exit the minimized state by
> tapping a tab or scrolling to the top of the view."

`tab-bars#iPadOS`:

> "The system displays a tab bar near the top of the screen. You can
> choose to have the tab bar appear as a fixed element, or with a button
> that converts it to a sidebar."

Papayai má telefonovou lištu dole, plovoucí, průhlednou, tohle je
správně. Stole má lištu vlevo, plovoucí není, to je proti
`can float above content`.

**HIG to neřeší.** Kolik bodů má lišta dole a jak vysoké jsou položky.
Jediný bodový údaj na celé stránce je tvOS, a ten je doslova
zapsaný jako neměnný:

> "The height of a tab bar is 68 points, and its top edge is 46 points
> from the top of the screen; you can’t change either of these values."

To je tvOS a dálkový ovladač, ne Safari a ne Papayai. **HIG to neřeší**
pro iOS.

### 2.11 Lišta nahoře, `toolbars`

Úvod stránky:

> "A toolbar consists of one or more sets of controls arranged
> horizontally along the top or bottom edge of the view, grouped into
> logical sections. Toolbars act on content in the view, facilitate
> navigation, and help orient people in the app. They include three types
> of content: The title of the current view Navigation controls, like back
> and forward, and search fields Actions, or bar items, like buttons and
> menus In contrast to a toolbar, a tab bar is specifically for navigating
> between areas of an app."

`toolbars#Best-practices`:

> "Choose items deliberately to avoid overcrowding. People need to be
> able to distinguish and activate each item, so you don’t want to put
> too many items in the toolbar. To accommodate variable view widths,
> define which items move to the overflow menu as the toolbar becomes
> narrower. The system automatically adds an overflow menu in macOS or
> iPadOS when items no longer fit. Don’t add an overflow menu manually, and
> avoid layouts that cause toolbar items to overflow by default."

`toolbars#Item-groupings`:

> "You can position toolbar items in three locations: the leading edge,
> center area, and trailing edge of the toolbar. These areas provide
> familiar homes for navigation controls, window or document titles,
> common actions, and search. Leading edge. Elements that let people
> return to the previous document and show or hide a sidebar appear at
> the far leading edge, followed by the view title."

`toolbars#iPadOS`:

> "Consider combining a toolbar with a tab bar. In iPadOS, a toolbar and a
> tab bar can coexist in the same horizontal space at the top of the
> view. This is particularly useful for layouts where you want to
> navigate between a few main app areas while keeping the full width of
> the window available for content."

Papayai má na stole dvacet položek v jedné dlouhé liště, která se musí
rolovat, a nemá položku, která by schovala sidebar, protože sidebar je
vždy. Viz oddíl 1.4.

### 2.12 Okno, `windows`

`windows#Best-practices`:

> "Make sure that your windows adapt fluidly to different sizes to
> support multitasking and multiwindow workflows."

`windows#macOS-window-anatomy`:

> "A macOS window consists of a frame and a body area. People can move a
> window by dragging the frame and can often resize the window by dragging
> its edges. The frame of a window appears above the body area and can
> include window controls and a toolbar . In rare cases, a window can also
> display a bottom bar, which is a part of the frame that appears below
> body content."

`windows#iPadOS`:

> "Make sure window controls don’t overlap toolbar items. When windowed,
> app windows include window controls at the leading edge of the toolbar.
> If your app has toolbar buttons at the leading edge, they might be
> hidden by window controls when they appear."

Papayai je stránka, ne okno, takže poslední věta o ovládacích prvcích
okna se jí netýká. První věta se týká a platí, viz oddíl 1.3.

### 2.13 Souhrn, co Apple nevydal

| Věc | Stav |
| --- | --- |
| bod zlomu, šířka okna, výška okna | HIG to neřeší |
| šířka lišty v boku, výška lišty dole | HIG to neřeší |
| strop šířky sloupce, strop šířky textu | HIG to neřeší |
| velikost okraje, velikost bezpečné zóny | HIG to neřeší |
| stupnice mezer pro webovou aplikaci | HIG to neřeší |
| stupnice rádiusů | HIG to neřeší |
| dotykový cíl 44 body | HIG to neřeší na stránce Layout, je v Accessibility |
| obsah pod lištou, jeho šířka | HIG to neřeší, jen pravidlo, že tam obsah je |

Poslední řádek je důležitý. Apple nevydá číslo pro obsah pod lištou,
ale vydá větu, že tam obsah je. Ta věta se v oddílu 3 promění v měřitelnou
laťku.

## 3. Kde Papayai odporuje Appleovi

Každý bod má `soubor:řádek` a naměřené číslo z oddílu 1. Kde je věta
Appleho, je odkaz na oddíl 2.

### 3.1 Sloupec není ani omezený, ani vystředěný

**Co:** na 1920 je sloupec 304 az 1880, tedy 1576 bodů, a je přilepený
k liště. Na 2560 je 2216 bodů. Oba okraje jsou 40, takže sloupec
neroste do středu, roste doprava.

**Zdroj:** žádný. `preview/console.css:288` dává ploše padding
`28px 40px 32px` a tím hotovo. Jediné pravidlo, které sloupec omezuje,
je `preview/app.css:1455-1457`, a platí jen pro obrazovky bez lišty:

```css
.app .screen:not(:has(.dock)) > .stage {
  padding-inline: max(var(--stul-l), calc((100% - var(--mera-text)) / 2));
}
```

Zapsané tokeny na to mají dva a oba jsou mimo díru.
`--mera-text 444px` a `--mera-deska 858px` jsou na
`preview/app.css:768-769`, a v tomto pravidle se použije jen
`--mera-text`, navíc v necelé výměně `stlp - vera`. Naměřeno: sloupec na
1920 je 1576, tedy 3,55krát `--mera-deska` a 7,55krát `--mera-text`.

**Apple:** `layout#Guides-and-safe-areas`, `restrict the width of text for
optimal readability`. A `layout#visionOS`, `prefer to keep content
horizontally centered at very large sizes so people can easily view and
interact with it`.

Záporný důsledek je už zapsaný v repu. `preview/mezery.js:19` píše
doslova:

> "GitHub na 1920 končí inkoustem na 58,1 procenta obsahové šířky plochy,
> tedy za obsahem zůstává 41,9 procenta holého povrchu."

To je přesně následek toho, že plocha má 1576 bodů a inkoust na nich ne
je.

### 3.2 Pod lištou není nic

**Co:** plocha začíná přesně tam, kde lišta končí, tedy na 264, a ne na
0. Pod lištou není žádný obsah, jen průhledné pozadí stránky.
Naměřeno na 1440 i na 1920: `.stage` left 264, `.dock` right 264.
Naměřeno na telefonu: `.stage` left 0, `.dock` left 16.

**Zdroj:** `preview/console.css:267-268`, které dávají
`padding:0 0 0 264px` na obrazovku a `position:fixed; left:0` na lištu.
Pozadí lišty je `rgba(0, 0, 0, 0)`, tedy obsah pod ní prosvítá, ale
obsah pod ní není.

**Apple:** `sidebars#Best-practices`, `Extend visually rich content
beneath the sidebar` a `you can extend content beneath the sidebar either
by letting it horizontally scroll or by applying a background extension
effect`. A `layout#Visual-hierarchy`, `For full-screen background content,
be sure to extend it underneath sidebars, toolbars, and tab bars to fit
the entire screen or window`.

Tady je důležité rozlišení, které je třeba vyříct předem. Papayai má
obrazovky s kresbou, která je vizuálně bohatá, tedy mřížku příspěvků
na `32-github.html`, Radar, Runway. Ty se dnes oříznou na hraně lišty,
protože plocha začíná až za ní. Apple větu píše jen o pozadí. Pozadí
prosvítá, takže formálně věc plná je. Věta ze Sidebars je však ostřejší
a mluví o obsahu, ne o pozadí.

**Je to věc k rozhodnutí.** Viz oddíl 7.

### 3.3 Lišta je přilepená k hraně okna a její vzduch je mrtvý kód

**Co:** `preview/app.css:2200-2216` popisuje opravu složenou a kreslí
výsledek do komentáře:

> "Po opravě left 12, top 12, výška 876, šířka 228 na 1440 i 1920."

Pravidlo na `preview/app.css:2217-2221` je:

```css
body.app.plochy .screen > .dock {
  margin: 12px 0 12px 12px;
  width: calc(var(--bok-sirka) - 12px);
  padding-top: calc(var(--pad-t) - 12px);
}
```

**Naměřeno:** lišta je 0 az 264, výška 900, rádius 0, margin nula,
tedy ani 12 bodů vzduchu, ani rádius 24, ani šířka 228.

**Proč:** `preview/console.css:268` má
`body.app.plochy .view > .screen > .dock`, tedy čtyři třídy a dva
prvky, proti `preview/app.css:2217`, které má dvě třídy a jeden prvek.
Kaskáda tohle rozhodne bez ohledu na pořadí. A i kdyby ne, pořadí je
proti: `console.css` se skládá až za `app.css`
(`preview/build.py:1536` proti `:1524`).

Takže oprava z 2. září 2026 je v kódu a ve výsledku ne. To je vada
kaskády, ne vada záměru. Záměr je zapsaný správně a je v rozporu s
Applem.

**Apple:** `sidebars#Best-practices`, `sidebars can float above content
in the Liquid Glass layer`. A `layout#Visual-hierarchy`, `Instead of
applying a solid or semi-opaque background color beneath controls, use a
scroll edge effect to visually elevate controls above content`.

### 3.4 Obsah a lišta nemají společnou hranu

**Co:** na telefonu stojí levá hrana obsahu na 20 a levá hrana lišty na
16. Rozdíl 4 body. Od 600 do 899 stojí levá hrana obsahu na 20 a levá
hrana lišty na 24, rozdíl 4 body opačným směrem. Na stole stojí obojí
shodně, tam je to v pořádku.

**Zdroj:** `preview/console.css:249` má plochu
`calc(20px + var(--sa-r))` a `calc(20px + var(--sa-l))`, tedy 20
zapsaných napevno. `preview/app.css:246-248` dává telefonové liště
`left: calc(var(--pad-x) + var(--sa-l))`, tedy 16 z `--pad-x`. A
`preview/etalon.css:369-370` mění `--pad-x` z 16 na 24 na 600, takže od
tamtud lišta skočí na 24 a obsah zůstane na 20.

Druhá věta v témže směru: Overview je na všech devatenácti šířkách
posunutý o 1,3 bodu na telefonu a o 1,8 na stole, viz oddíl 1.8. Příčina
jsou frakční dráhy v `preview/console.css:299`, `:302` a `:318`.

**Apple:** `layout#Visual-hierarchy`, `Align elements to make them
easier to scan` a `People assume that aligned items are related to each
other`. A `layout#Grids`, `Use consistent spacing. When content isn’t
consistently spaced, it no longer looks like a grid and it’s harder for
people to scan.`

**Brána, která to má chytit a nechytí:** `preview/kompozice.js:398` má
pravidlo 10 `okraje` s laťkou `levý a pravý okraj do 1 bodu` a tolerancí
1,0. Dnešní nejhorší hodnota podle `preview/kompozice.js:93` je 666,4
bodu na GitHub na 1920. Brána je rohatka, ne laťka, takže zelená znamená
`ne horší než dnes`, ne `správně`.

### 3.5 Skok o 24 bodů na hranici 1280

**Co:** okno širší o jeden bod posune celý obsah o 40 bodů doprava.
Naměřeno: na 1279 je lišta 0 az 240, plocha 264 az 1279 s paddingem
`24/24/28/24`, sloupec od 264. Na 1280 je lišta 0 az 264, plocha 264 az
1280 s paddingem `28/40/32/40`, sloupec od 304.

**Zdroj:** `preview/console.css:307-315` je
`@media (min-width:900px) and (max-width:1279px)` a dává liště 240 a
ploše padding `24px 24px 28px`. Výše, `preview/console.css:262-288` je
`@media (min-width:900px)` a dává liště 264 a ploše padding
`28px 40px 32px`. Rozdíl 24 a 16 bodů je záměr, zapsaný v komentáři na
`preview/console.css:289-291` jako zachování optického okraje vedle
posuvníku. Záměr je, skok je.

**Apple:** `layout#Adaptability`, `Design a layout that adapts
gracefully and consistently.`

Tady je třeba říct, že `preview/stul.js:339` měří 1024, 1194, 1280,
1440 a 1920. Hranice 1279/1280 je mezi dvěma z pěti šířek, které brána
bere, takže dnes ji brána nevidí. To je mezera v měření, ne chyba
měření.

### 3.6 Bezpečné zóny jsou zapsané a nikdy nenulové

**Co:** `preview/app.css:73-78` čte

```css
--sa-t: env(safe-area-inset-top, 0px);
--sa-r: env(safe-area-inset-right, 0px);
--sa-b: env(safe-area-inset-bottom, 0px);
--sa-l: env(safe-area-inset-left, 0px);
```

**Naměřeno:** všechny čtyři jsou 0 na všech třech šířkách, protože
prohlížeč na stole inset nemá. To samo o sobě nevadí. Vadí to, že
zbytek shellu je na těchto tokenech nezávislý: plocha má 20 a 120
zapsané napevno v `preview/console.css:249-250`, lišta má 264 zapsané
napevno v `preview/console.css:267-268`. Tokeny tedy nikdy nesou hodnotu,
a jediné, co kdy přidají, je nula.

`viewport-fit=cover` je v `preview/build.py:1553` zapsané, tedy na
zařízení s výřezem se insety objeví a shell na ně nereaguje. To je
odhad z kódu, ne měření, protože zde žádný výřez není.

**Apple:** `layout#Guides-and-safe-areas`, `Respecting the safe area is
essential to make sure system UI and hardware features like the Dynamic
Island don’t obstruct content and controls.`

### 3.7 Lišta dole na pěti obrazovkách není

**Co:** na 402, na 1440 i na 1920 nemají lištu pět pohledů z
čtyřiceti jednoho: `uvod`, `zapis`, `klienti`, `prihlaseni` a
`knihovna`. To je 12 procent pohledů.

**Apple:** `tab-bars#Best-practices`, `Make sure the tab bar is visible
when people navigate to different sections of your app. If you hide the
tab bar, people can forget which area of the app they’re in. The exception
is when a modal view covers the tab bar, because a modal is temporary and
self-contained.`

Výjimka, kterou Apple připouští, je modální pohled. `uvod` je první
spuštění, `prihlaseni` je přihlášení, to jsou momenty, které by se daly
omluvit. `klienti`, `zapis` a `knihovna` jsou běžné oddíly, a to
omluvu nemají. Zdroj je `preview/console.css:293`, které `.crm-shell`
dostává jiný padding než ostatní, a `preview/app.css:1455`, které
centruje obrazovky bez lišty.

### 3.8 Lišta vlevo se musí rolovat a drží dvacet položek

**Co:** na 1440 x 900 leží dvacet položek od y = 270,2 do y = 1228,2.
Okno má 900. Spodních 328,2 bodu je pod okrajem. Lišta je `fixed` a
`height: 100vh` (`preview/console.css:268`), takže je to následek
pevné výšky, ne krátkého seznamu.

**Apple:** `sidebars#macOS`, `Consider automatically hiding and revealing
a sidebar when its container window resizes. For example, reducing the
size of a Mail viewer window can automatically collapse its sidebar,
making more room for message content.` A tatáž věta na konci oddílu,
`Avoid putting critical information or actions at the bottom of a
sidebar. People often relocate a window in a way that hides its bottom
edge.`

A `toolbars#Best-practices`, `To accommodate variable view widths,
define which items move to the overflow menu as the toolbar becomes
narrower.`

Tady je věc k rozhodnutí: jestli je posledních pět položek kritická
informace, nebo akce. To je věc Davida, ne měření. Měření říká, že
dnes jsou pod okrajem.

### 3.9 Stupnice, které Apple neřeší a Papayai má rozbité

Tady je třeba být přesný: **HIG to neřeší.** Ani stupnici mezer, ani
stupnici rádiusů, ani bodový zlom. Níže je tedy zpracování, ne spor.

**Mezery.** Zapsaný žebřík má šest hodnot
(`docs/03-design.md:96`, `preview/etalon.css:104-109`), v použití je 43
hodnot, z toho 37 mimo žebřík. Nejpoužívanější mimo žebřík je 10, a to
2 187krát, hlavně v `preview/neu.css:127`
(`padding:10px 18px`).

**Rádiusy.** V použití je 20 nenulových hodnot, z toho tři nejpoužívanější
(10, 18, 12) nejsou hodnota žádné jedné ze tří zapsaných rodin. Dvě z
nich, 42 a 46, nejsou tokeny, ale výpočty, viz oddíl 1.6.

`preview/kompozice.js:381` má pravidlo 2 `žebřík` s laťkou `nula mezer
mimo 8/16/24/40/48/72` a `preview/kompozice.js:396` má pravidlo 8
`rádius` s laťkou `<= 3 rádiusy`. Dnešní nejhorší hodnota pravidla 8 je
6 na Cash na 402 (`preview/kompozice.js:91`). Laťka tedy neodpovídá
skutečnosti ani jednou, a je to rohatka.

### 3.10 Co dnes odpovídá, a má to zůstat

Tři věci, které jsou v pořádku a které žádný krok nesmí rozbít:

1. **Nula vodorovného přetečení.** Devatenáct šířek, 41 pohledů, nula.
   Odpovídá `windows#Best-practices`, `Make sure that your windows adapt
   fluidly to different sizes`.
2. **Funkčnost se nemění s šířkou.** Čtyři sloty na telefonu, dvacet
   položek téhož seznamu na stole. Odpovídá `layout#Size-classes`,
   `Don’t change your app’s functionality based on the space it
   occupies.` Změna podoby z plovoucí lišty dole na pevnou lištu vlevo je
   přesně to, co Apple v téže větě popisuje, a je to i to, co
   `docs/03-design.md:126` požaduje.
3. **Sloupec obsahu se na žádné šířce neposouvá za levou hranu lišty.**
   Naměřeno na 900 až 2560, obsah nikdy nezačíná pod lištou. To je
   vlastnost, kterou `preview/console.css:263-266` popisuje a kterou
   platí.

## 4. Cílový rozvržovací systém

Každé číslo v tomto oddílu je buď citace z oddílu 2, nebo měření
z oddílu 1, a je to označené. Žádné nové číslo se nevymýšlí.

### 4.1 Z jakých čísel systém stojí

| Číslo | odkud |
| --- | --- |
| 20 bodů | měření, levý okraj sloupce na telefonu, oddíl 1.1 |
| 24 bodů | měření, padding plochy nahoře a dole na všech šířkách, oddíl 1.1 |
| 40 bodů | měření, okraj sloupce na stole od 1280, oddíl 1.1 |
| 120 bodů | měření, padding plochy dole na telefonu, oddíl 1.1 |
| 76 bodů | měření, výška telefonové lišty na 402 x 874, oddíl 1.4 |
| 240 a 264 bodů | měření, dvě šířky stolní lišty, oddíl 1.7 |
| 444 bodů | zapsáno, `--mera-text` v `preview/app.css:768` |
| 858 bodů | zapsáno, `--mera-deska` v `preview/app.css:769` |
| 900 bodů | zapsáno, `@media (min-width: 900px)` v `preview/app.css:759` |
| 600 bodů | zapsáno, `@media (min-width: 600px)` v `preview/etalon.css:369` |
| 1279 bodů | zapsáno, `max-width:1279px` v `preview/console.css:307` |
| 1280 bodů | zapsáno, `max-width:1280px` v `preview/console.css:324` |
| 8, 16, 24, 40, 48, 72 | zapsáno, `preview/etalon.css:104-109` |
| 8, 12, 18, 26, 28, 30 | zapsáno, `preview/etalon.css:1594-1597`, `:6444-6447`, `preview/neu.css:22` |

### 4.2 Mřížka

Jedna mřížka, čtyři pásy, zlom ze šířky okna. Pásy jsou ty, které už
dnes existují, jen sjednocené.

```
| lišta | plocha                                   |
       | okraj | sloupec                         | okraj |
       |       | obsah | mezera | obsah | mezera | obsah |
```

- **lišta** 240 bodů na 900 až 1279, 264 bodů na 1280 a výš. Zdroj
  hodnot: zapsané tokeny `preview/console.css:268` a `:310`, potvrzené
  měřením oddílu 1.7.
- **okraj** 20 bodů pod 600, 24 bodů od 600 do 899, 40 bodů od 900. Zdroj
  hodnot: měření oddílu 1.7, dnes zapsané na třech různých místech.
- **sloupec** není volný. Je to `min(100%, --mera-deska)`, tedy 858 bodů,
  a je vystředěný v ploše. Zdroj hodnoty: zapsaný token
  `preview/app.css:769`, potvrzený tím, že dnes na 1920 dává 1576, tedy
  1,84krát víc.
- **próza** uvnitř sloupce je omezená na `--mera-text`, tedy 444 bodů.
  Zdroj: zapsaný token `preview/app.css:768`. Dnes se používá jen na
  obrazovkách bez lišty, `preview/app.css:1455-1457` a
  `preview/app.css:1330`.
- **dráhy** uvnitř sloupce jsou dvě až tři, podle toho co plocha potřebuje.
  Mezeru mezi nimi drží `--mezera-drah`, tedy 24 bodů, zapsané na
  `preview/app.css:767`.

Důvod, proč 858 a ne 444 jako strop sloupce: 444 je míra souvislého
odstavce, 858 je práh, při němž se vejdou tři dráhy po 270
(`--bok-obsah`, `preview/app.css:766`) plus dvě mezery po 24, tedy
858. To je výpočet ze zapsaných tokenů, ne odhad. Zápis `--mera-deska` v
`docs/03-design.md:99` říká přesně to: `Dráhy plochy | ČELO 564, BOK
270, mezera 24, součet 858`.

**Vzorec, ne konstanta.** Okraj se nepočítá, ale odvozuje:

```css
padding-inline:
  max(var(--okraj), calc((100% - var(--mera-deska)) / 2));
```

Tento zápis už v repu je, na `preview/app.css:1456`, a platí jen pro
obrazovky bez lišty. Cíl je rozšířit ho na všechny a nechat mu vypočítat
oba okraje. Výsledky z toho vzorce, jen pro kontrolu:

| Šířka okna | plocha | šířka sloupce | okraj vlevo | okraj vpravo |
| --- | --- | --- | --- | --- |
| 1440 | 1176 | 858 | 159 | 159 |
| 1920 | 1656 | 858 | 399 | 399 |
| 2560 | 2296 | 858 | 719 | 719 |

Do 1282 je sloupec užší než 858, takže vzorec ustoupí na okraj, tedy na
40, a sloupec vyplní celou plochu. Hranice, kde přestane plochu
vyplňovat, vychází 264 plus 40 plus 858 plus 40, tedy 1202. To je
výpočet, ne nové číslo.

### 4.3 Co se děje na každé šířce

| Pás | Šířky | Lišta | Okraj | Sloupec | Dráhy |
| --- | --- | --- | --- | --- | --- |
| úzký | 0 az 599 | plovoucí dole, 16 od kraje, výška 76, poloha pevná | 20 | plná šířka plochy | jedna |
| široký telefon | 600 az 899 | plovoucí dole, 24 od kraje, výška 76 | 20 | plná šířka plochy | jedna |
| stůl | 900 az 1279 | pevná vlevo, 240, vzduch 0 | 24 | plná šířka plochy, tedy 636 na 900 | jedna až dvě |
| stůl široký | 1280 az 1202, potom 1202 a výš | pevná vlevo, 264, vzduch 12 | 40 | 858, vystředěný | dvě až tři |
| stůl velmi široký | 1680 a výš | pevná vlevo, 264, vzduch 12 | 40 | 858, vystředěný | dvě až tři, s mezerou 24 |

**Pozor na pořadí.** Řádky `stůl široký` a `stůl velmi široký` nejsou
dvě různé místa, je to jeden. Zlom 1202 je vypočtený, ne zapsaný, a
zapisuje se jako `min()` a ne jako nový breakpoint. 1680 je
navržený práh, pro který **HIG to neřeší** a pro který není měření;
doporučuje se ho nezavádět, dokud se nezměří. Viz oddíl 7.

Hranice 1280 v tabulce zůstává, protože 240 a 264 jsou dvě různé šířky
lišty a jsou obě zapsané. Zlom 900 a zlom 600 zůstávají, protože jsou
zapsané a měřené.

### 4.4 Stupnice mezer

**HIG to neřeší.** Cílová stupnice je odvozená ze zapsaného žebříku
`preview/etalon.css:104-109` a z faktu, že 12 a 28 už jsou v silném
použití. Měření oddílu 1.5: 12 je použito 1 407krát, 28 dvakrát set
šestadvacetrát, 10 dvakrát tisíc sto osmdesátsedmkrát, 18 pětkrát set.

Cíl je deset hodnot, místo dnešních 43:

```
4  8  12  16  20  24  28  40  48  72
```

Prvních šest je žebřík dělený dvěma, tedy 4, 12, 20 a 28 jako půlkrok.
Zbytek je zapsaný žebřík. Co tím zanikne, je 33 hodnot, z toho ty s
počtem užití pod dvacet, tedy 1, 3, 9, 9,6, 13, 15, 16,5, 19, 23, 25,
25,98, 44, 55, 60, 72, 89, 110,13, 127,03, 177, 184,28 a 193,94. Ty
jsou buď výpočty, které se mají přepsat na výraz, nebo zbytky
dědictví po sloučených obrazovkách.

Přemapování, které zabere nejvíc práce:

| Dnes | Na | Kolik užití | Kde |
| --- | --- | --- | --- |
| 10 | 12 | 2 187 | `preview/neu.css:127` |
| 18 | 20 | 500 | `preview/neu.css:127`, `preview/console.css` |
| 14 | 12 nebo 16 | 399 | odvozené, viz oddíl 4.5 |
| 22 | 20 nebo 24 | 27 | `preview/neu.css:162` |
| 59,83 | 60 nebo 48 | 36 | výpočet |
| 127,03 | zrušit | 1 | výpočet, viz oddíl 7 |

### 4.5 Stupnice rádiusů

**HIG to neřeší.** Cílová stupnice je redukce, ne nová. Všechny
zachované hodnoty už jsou v repu zapsané, viz tabulka v oddílu 4.1.

Cíl jsou čtyři hodnoty pro dodávanou kůži Surface:

```
12  drobný prvek a ovladač        (--r-s,   preview/etalon.css:6444)
18  plocha a karta                (--r-m,   preview/etalon.css:6445)
26  velká plocha a plovoucí plocha (--r-l,   preview/etalon.css:6446)
30  plovoucí deska okna            (--r-sklo, preview/etalon.css:6447)
```

Plus dvě odvozené, soustředné, jak už v repu jsou
(`preview/etalon.css:6456-6461`): vnitřní kus bere vnější minus odsazení.
A jedna výjimka, pilulka, `--r-plny`.

Zaniká 13 nenulových hodnot z 20, z toho 42 a 46, které nejsou tokeny,
a 5, 6, 7, 20, 22, 27, 1, 2 a 3, které nemají token ani výpočet. **28
zůstává**, protože `--neu-radius-l` v `preview/neu.css:22` ho má, ale
musí se přepsat na `--r-m`, protože 28 není ani jedna rodina.

Sklo si drží svou rodinu 8, 12, 16 a 24 na `preview/etalon.css:1594-1597`
a `:815` a plán na ni nesáhá. Je to volitelná vrstva, viz `docs/03-design.md:60`.

### 4.6 Vztah lišty a obsahu

Tři pravidla, která cíl zavádí a dnes neplatí:

1. **Lišta plave.** Na stole 12 bodů vzduchu od každé hrany okna, podle
   `sidebars#Best-practices`, `sidebars can float above content in the
   Liquid Glass layer`. Hodnota 12 je zapsaná v `preview/app.css:2218`
   a nikdy se nevykreslila, viz oddíl 3.3. Postranní lišta tedy plave,
   stejně jako telefonová, která plave dnes.
2. **Obsah jde pod lištu.** Plocha začíná na 0, ne na 264, a obsah, který
   se vejde, se pod lištou schová. Podle `layout#Visual-hierarchy`,
   `For full-screen background content, be sure to extend it underneath
   sidebars, toolbars, and tab bars`. Mřížka příspěvků a graf se nesmí
   oříznout na hraně lišty, protože to je `Extend visually rich content
   beneath the sidebar`.
3. **Lišta se schová, když je málo místa.** Podle `sidebars#macOS`,
   `Consider automatically hiding and revealing a sidebar when its
   container window resizes`. V současném rozvržení není pro to místo,
   protože nejmenší stůl je 900 a tam se dvacet položek do 900 bodů
   nevejde ani teď, viz oddíl 3.8. Viz oddíl 7, zda se to vůbec má
   zavést.

### 4.7 Bezpečné zóny

Cíl: žádný bod shellu není zapsaný napevno, kde se dá přičíst token.
`preview/console.css:249-250` a `:267-268` se přepíší na
`calc(var(--pad-x) + var(--sa-l))` a podobně, stejně jako to už dělá
`preview/app.css:136-138`. Hodnoty `20` a `120` a `264` zůstanou jako
výchozí hodnoty tokenů, ne jako konstanty v pravidle.

Dolní výplň `120` na telefonu se přepíše na `calc(76px + var(--sa-b) + 44px)`.
**HIG to neřeší**, 76 je měření z oddílu 1.4 a 44 je dotykový cíl, který
v repu platí (`docs/03-design.md:102`, `preview/projdi.js`).

## 5. Seznam změn po souborech

Nic z toho nebylo provedeno. Sloupec riziko říká, co se může rozbít.

### `preview/app.css`

| Řádek | Co | Proč | Riziko |
| --- | --- | --- | --- |
| `:73-78` | tokeny bezpečných zón zůstanou, přidá se `--okraj` a `--lišta-vzduch` | jedno místo, ze kterého se čte, místo tří zápisů v různých souborech | nízké, jde o přejmenování |
| `:246-248` | telefonová lišta dostane `left: var(--okraj)` místo `calc(var(--pad-x) + var(--sa-l))` | `layout#Visual-hierarchy`, `Align elements to make them easier to scan`; oddíl 3.4 | střední, mění x lišty z 16 na 20 na 402 a z 24 na 20 na 768 |
| `:762-769` | vznikne `--okraj`, `--okraj-wide` a `--sloupec`; `--mera-deska` a `--mera-text` zůstanou | oddíl 4.1, hodnoty už zapsané | nízké |
| `:1150` | padding plochy na stole přestane být `--stul-l` a `--stul-r` a převezme ho jeden výraz z oddílu 4.3 | dnes jsou dva různé okraje 48 a 40, měřeno 40 a 40 | střední, `--stul-l` 48 je použitý i jinde |
| `:1330` | `--mera-text` se rozšíří ze `.sub` a `.napoveda` na všechny odstavce | `restrict the width of text for optimal readability` | střední, mění šířku hlášek a popisků |
| `:1455-1457` | pravidlo se rozšíří z `:not(:has(.dock))` na všechny obrazovky | **největší jediná změna v tomto plánu**, oddíl 3.1; na 1920 jde 1576 az 858 | vysoké, mění 31 obrazovek najednou; `shoda` a `mezery` spadnou |
| `:1676-1679` | `--celo` 564 se sjednotí s `--mera-deska` 858 nebo se zruší | dvě různé stropy, jedna druhá nezná | vysoké, dotýká se Nastavení |
| `:2196-2221` | buď smazat, nebo přesunout za `console.css` | mrtvý kód, oddíl 3.3 | nízké, dnes se nevykreslí; po opravě se objeví a bude potřeba doladit stín |
| `:2622-2625` | mezera mezi dvěma drahami na telefonu se přepíše na `--s3` | už je 24, jen to není token | nízké |

### `preview/console.css`

| Řádek | Co | Proč | Riziko |
| --- | --- | --- | --- |
| `:249-250` | 20 a 120 nahradit výrazem z `--pad-x` a výšky lišty | oddíl 3.4 a 3.6 | střední, posune obsah na telefonu o 4 body |
| `:253` | síť slotů `1fr 1fr 64px 1fr 1fr` zůstane, ale otvor 64 nahradí token | hodnota není zapsaná nikde jinde | nízké |
| `:262-268` | lišta dostane 12 bodů vzduchu, tedy `margin: 12px` a `width: 240px` | oddíl 3.3, `sidebars can float above content` | vysoké, posune plochu o 12 a změní rádius; `skeu` a `shoda-skeu` spadnou |
| `:288` | `28px 40px 32px` se stane jedním výrazem sdíleným s `:315` | dnes dvě sady okrajů, oddíl 3.5 | střední, na 900 az 1279 okraj 24 az 40 |
| `:292` | `padding-inline: 24px` a `scrollbar-gutter: stable both-edges` zůstanou, ale 24 nahradí token; pět obrazovek tak přestane mít jiný okraj než zbytek | oddíl 1.2, dnes pět obrazovek z 41 má jiný okraj | vysoké, `pipeline-responsive` spadne |
| `:299`, `:302`, `:318` | zlomové minimum z celých čísel na celé hodnoty dráhy, aby se dráhy nerozdělily na zlomky | oddíl 1.8, `Use consistent spacing` | vysoké, mění šířky všech tří drah na Overview; `kompozice` pravidlo 10 spadne, protože 1,8 je lepší než dnešních 3,6, ale horší než 1,0 |
| `:307-315` | zlom 1279 zůstane, ale obě sady paddingu se sjednotí | oddíl 3.5 | vysoké, `stul` spadne, protože 1280 je v jeho pěti šířkách |
| `:280` | `q-ucet-nabidka` na stole nemá box, takže pravidlo je mrtvé | **HIG to neřeší**, viz oddíl 3.8; zvážit smazání | nízké |
| `:13`, `:297`, `:316`, `:325` | `gap: 28px` a `20px` nahradit tokenem `--mezera-drah` | dnes 28 a 20, zapsáno je 24 | střední, `kompozice` pravidlo 2 spadne |
| `:206`, `:337` | strop 1080 a 480 zůstane, protože je to už vycentrovaný sloupec | dnes sedí správně, oddíl 1.2 | nízké |

### `preview/etalon.css`

| Řádek | Co | Proč | Riziko |
| --- | --- | --- | --- |
| `:104-109` | přidat půlkroky 4, 12, 20 a 28 do žebříku | oddíl 4.4, 12 a 28 už jsou v použití | nízké, tokeny nepřibývají do použití, jen do seznamu |
| `:230`, `:369-370` | `--pad-x` 16 a 24 zůstanou, ale přestanou být zdrojem okraje sloupce | oddíl 3.4 | nízké |
| `:1594-1597`, `:815` | sklová rodina zůstane beze změny | `docs/03-design.md:60`, sklo je volitelná vrstva | žádné |
| `:6444-6447`, `:6456-6461` | jedna rodina, tři rodiny splynou; 28 z `--neu-radius-l` zmizí | oddíl 4.5 | střední, `kompozice` pravidlo 8 spadne, protože počet rádiusů klesne |
| `:2116`, `:4118` | `margin-left: calc(var(--pad-x) * -1)` nahradit výrazem z okraje sloupce | pravidlo přesahu se musí řídit skutečným okrajem, ne `--pad-x` | střední, `:922` je totéž |

### `preview/neu.css`

| Řádek | Co | Proč | Riziko |
| --- | --- | --- | --- |
| `:22` | `--neu-radius-l 28` nahradit odkazem na `--r-m` | oddíl 4.5, 28 není zapsaná rodina | nízké |
| `:127` | `padding: 10px 18px` na `padding: 12px 20px` | oddíl 4.4, 10 má 2 187 užití, 18 má 500 | vysoké, tlačítko je všude a `control-states` měří jeho výšku |
| `:159`, `:162` | `calc(var(--neu-radius-m) - 4px)` a `22px` nahradit soustředným tokenem | oddíl 4.5 | střední |
| `:127` | `min-height: 44px` zůstane | `docs/03-design.md:102` | žádné |

### `preview/pohyb.css`, `preview/povel.css`, `preview/tabulka.css`, `preview/tisk.css`, `preview/grafy.css`, `preview/knihovna.css`

V tomto oddílu zatím žádná změna. Věci, které je třeba v nich hledat při
provádění kroků, a jsou to dohady, ne nálezy:

- pohyb, který předpokládá šířku plochy, typicky posun vodorovný;
- `tisk.css`, protože tisk nezná `viewport-fit` a nezná lištu;
- `grafy.css` a `knihovna.css`, protože graf a mřížka příspěvků jsou
  jediné kresby, kterým se obsah pod lištou dotýká.

### `preview/soucastky.js`, `preview/kresba.js`, `preview/elevace.js`

Žádná změna. Změřeno a zjištěno, že oba kreslící soubory měří svého
hosta za běhu, tedy `preview/kresba.js:346`, `:407` a `:545` a
`preview/soucastky.js:405` a `:1250`, takže užší sloupec je nerozbije.
`preview/elevace.js` je brána, ne zdroj rozvržení, a viz oddíl 6.

**Výjimka, která je reálná.** `docs/03-design.md:156-159` zapisuje
naměřenou vadu, že buňka mřížky příspěvků a šířka sloupce grafu rostou
s plochou, protože zápis nezná bod. Pokud krok 5 zmenší sloupec z 1576 na
858, obě hodnoty **zmenší** místou aby se vyrovnaly. `shoda` kontroluje
velikost buňky a sloupce, takže krok 5 bude první, který je musí
přepsat.

## 6. Které brány se rozbijí

Brány není potřeba měnit, aby je nebylo potřeba přepisovat. Tady je,
co každá znamená a kam má jít.

| Klíč | Soubor | Dnešní pravidlo | Co by mělo být |
| --- | --- | --- | --- |
| `stul` | `preview/stul.js:339-341` | `pretec`, tedy `scrollWidth - clientWidth` na dokumentu, musí být 0; pět šířek 1024, 1194, 1280, 1440, 1920, výška 900, obě kůže | zůstává 0. **Navíc** sloupec nesmí překročit `--mera-deska` nad 900. Dnes by propadl na 1920, kde měří 1576 |
| `mezery` | `preview/mezery.js:21-27` | tři čísla: svislá díra, vodorovné využití, přetečení; rohatka z `preview/mezery.js:302-306` | využití se musí počítat proti **omezenému** sloupci, ne proti ploše. Dnes `preview/mezery.js:19` zapisuje, že GitHub na 1920 končí na 58,1 procenta šířky plochy, a to je chyba měřidla, ne chyba kresby |
| `kompozice` | `preview/kompozice.js:379-400`, deset pravidel | 1 proximita, 2 žebřík, 3 osy, 4 téměř osy, 5 číslice, 6 dotyk, 7 hustota, 8 rádius, 9 stín, 10 okraje a díra | pravidlo 10 má laťku 1,0 a dnes 666,4, takže je rohatka; **jednou** po kroku 5 se musí rohatka vynulovat a laťka snížit na měřenou. Pravidlo 2 má laťku `nula mezer mimo 8/16/24/40/48/72` a musí přijmout desetistupňový žebřík z oddílu 4.4. Pravidlo 8 má laťku `<= 3 rádiusy` a dnes 6, musí se přepsat na "každý rádius je token z jedné rodiny" |
| `projdi` | `preview/projdi.js:1-20` | nula chyb v konzoli, nula k opravě, dotykové cíle 44, snímky | **navíc** levá hrana lišty se musí rovnat levé hraně sloupce na 402 a na 900. Dnes by to padlo, rozdíl je 4 |
| `elevace` | `preview/elevace.js:1-40` | počet různých receptů stínu, rohatka, a kazdý musí být na žebříku 0, 1, 4, 8, 24 | **dotkne se ho** krok 1 a krok 2. Dnes lišta žádný vrh nemá, protože je `fixed` a průhledná; když dostane 12 bodů vzduchu a plovoucí desku, přibude jí `--sk-3` a tím jeden recept. Je to nárůst, rohatka nepustí |
| `shoda` | `preview/shoda.js:1-40` | počet součástek, výška, rádius, barva podkladu a popředí, buňka mřížky a sloupec grafu, 402 proti 1440 | zůstává na povrchu, protože `docs/03-design.md:126` zakazuje měnit povrch šířkou. **Navíc** krok 5 změní šířku sloupce na 1440 z 1096 na 858, a tím změní velikost buňky mřížky a sloupce grafu. To je věc, kterou dnes drží jako poslední, a je to přesně ta věc, kterou `docs/03-design.md:156-159` volá vadou |
| `shoda-skeu` | `preview/shoda.js --skeu` | totéž v kůži Surface | totéž |
| `skeu` | `preview/skeu-test.js:1-6` | skeuomorfní geometrie a stavy, včetně obsahu pod ohybem | spadne po kroku 2, protože vzduch 12 a rádius 24 u lišty se začnou kreslit |
| `pretek` | `preview/pretek.js:6-33` | šest tříd A až F na 402, 768 a 1440, ve dvou stavech | **navíc třída G**, sloupec širší než jeho strop. Dnes by nepadla, protože sloupec strop nemá |
| `control-states` | `preview/control-states-test.js:1-40` | sekundární tlačítko nemá zvednutou klidovou podstavu, výška aspoň 44, obě kůže, obě šířky | spadne jen přes `preview/neu.css:127`, pokud se `padding: 10px 18px` nahradí `12px 20px` a výška se změní. Výška je držená `min-height: 44px`, takže by spadnout neměla |
| `shoda-pipeline` | `preview/shoda-pipeline-test.cjs:1-5` | počty součástek All a List se musí shodovat na 402 a 1440, po odebrání jedné karty ubude přesně jedno pole, jedno tlačítko a jeden štítek | **nepadne**. Krok 5 zužuje 1440, ale počet součástek se tím nemění. Krok 3, ten okraj 24 u CRM, **padne**, pokud okraj 24 nahradí 40 |
| `pipeline-responsive` | `preview/pipeline-design-test.cjs --built --navigation --responsive` | dvacet stavů Pipeline | **padne** při kroku 3, protože `preview/console.css:292` dává CRM `padding-inline: 24px` a `:288` dává ostatním 40. Jednotlivý okraj je v tomto souboru asi jako šířka dráhy, a ta se změní o 32 |
| `pipeline` | `preview/pipeline-design-test.cjs --built` | geometrie Pipeline | totéž jako `pipeline-responsive` |
| `soucastky` | `preview/soucastky-test.js` | regrese součástek | spadne, pokud se hýbe rádius nebo padding tlačítka, tedy po krocích 7 a 8 |
| `grafy` | `preview/grafy-test.js` | regrese grafů | spadne po kroku 5, protože graf přepočítává šířku ze sloupce |
| `kompozice-motion` | `preview/kompozice-motion-test.cjs` | scroll-linked reveal a záporné ovládče o 1 bod | spadne po kroku 2, protože vrh lišty se objeví |
| `console-design` | `preview/console-design-test.js` | konzolový design | spadne po krocích 1, 3 a 5 |
| `ux-states` | `preview/ux-states-test.js --built` | UX nad sestaveným artefaktem | pravděpodobně nepadne, ale je to brána nad hotovým výstupem, takže se dotkne všeho |
| `check` | `preview/check.js` | nula problémových obrazovek, kontrast 4,5 na 1 | nepadne, pokud se nemění barva. Krok 2 přidá liště plochu, takže je potřeba přepočítat poměr její podkladu proti zemi |
| `liquid-zapnuti` | `preview/liquid-zapnuti.cjs` | živý přepínač skla v Nastavení | **padne**, pokud krok 2 dá liště vlastní podklad. Dnes lišta pozadí nemá, `rgba(0, 0, 0, 0)`, a přepínač mění právě podklad lišty |

**Pořadí je důležité.** Krok 5 mění 31 obrazovek najednou a rozbije
`shoda`, `shoda-skeu`, `mezery`, `kompozice`, `grafy`, `console-design` a
možná `ux-states`. Když se jde na krok 5 dřív než na kroky 1 až 4,
najednou se opraví několik příčin najednou a nelze říct, která
způsobila pokles.

## 7. Kroky, od nejmenšího

Každý krok jde dodat samostatně a každý má bránu, která ho dokáže.

### Krok 1. Jediný okraj na ploše se lištou

`preview/console.css:288` a `preview/console.css:315` dávají dvě sady
paddingu. Sjednotit je na jeden výraz čtený z `--okraj`. Dnes 40 na
1280 a výš, 24 na 900 až 1279.

**Brána:** `stul` (sloupec `pretec` musí zůstat 0 na pěti šířkách, mezi
nimiž je 1280) a `kompozice` pravidlo 10 (rozdíl okrajů do 1 bodu;
dnes na 1920 0, takže nepoklesne).

**Krok je bez rizika pro povrch**, měří výhradně rozvržení.

### Krok 2. Lišta dostane vzduch a plave

Vracet `preview/app.css:2217-2221` do hry, ať se vyrovná specificitou s
`preview/console.css:268`. Lišta dostane 12 bodů vzduchu, rádius a plovoucí
desku. Plocha začne na 0 a obsah se schová pod ni.

**Brána:** `skeu` (geometrie v kůži Surface), `shoda-skeu`, `elevace`
(jeden recept přibude, takže rohatka se posune), `kompozice-motion`,
`liquid-zapnuti` (lišta dostane podklad, přepínač skla se dotkne),
`check` (kontrast lišty proti zemi).

**Největší riziko v plánu.** Mění 41 obrazovek, mění rádius na
největší ploše v aplikaci a přidává vrh tam, kde dnes žádný není.

### Krok 3. Jedna levá hrana na telefonu

Levá hrana sloupce a levá hrana lišty se musí shodovat.
`preview/app.css:246-248` a `preview/console.css:249`.

**Brána:** `projdi` (nová kontrola, dnes by padla o 4) a `kompozice`
pravidlo 10 (dnes 2,6 na telefonu, má klesnout na 0). Padne
`pipeline-responsive` a `shoda-pipeline`, pokud se tím zruší rozdíl mezi
okrajem 24 a 40 u CRM.

### Krok 4. Celé dráhy v mřížce Overview

`preview/console.css:299`, `:302` a `:318` dostat na celé hodnoty dráhy,
aby se dráhy nerozdělily na zlomky. Dnešní 1,8 bodu posunu na stole má
klesnout pod 1.

**Brána:** `kompozice` pravidlo 3 (počet os) a pravidlo 10. Padne
`console-design`, protože dráhy se o něco zkrátí.

### Krok 5. Sloupec omezený na 858 a vystředěný

Rozšířit `preview/app.css:1455-1457` z `:not(:has(.dock))` na všechny
obrazovky. Na 1920 jde 1576 az 858, na 2560 z 2216 az 858.

**Brána:** `mezery` (využití proti omezenému sloupci), `kompozice`
pravidlo 10, `stul` (`pretec` 0), `shoda` (velikost buňky mřížky a
sloupce grafu, viz `docs/03-design.md:156-159`), `grafy`, `console-design`,
`ux-states`.

**Největší změna a nejdražší krok.** Rozbije nejvíc bran, protože měří
všech 41 obrazovek. Dělat až po krocích 1 až 4.

### Krok 6. Zlom 1280

Rozhodnout, jestli 240 a 264 zůstanou dvě hodnoty. Jestli ano, musí
skok zmizet, tedy obě sady paddingu a obě šířky lišty se musí potkat
plynule, nebo se musí skok přesunout na jiný zlom, který je měřen.

**Brána:** `stul` (pět šířek, z nichž 1280 je jedna, a 1279 v ní není;
krok musí přidat 1279 do seznamu šířek, jinak se zlom nechytí).

### Krok 7. Desetistupňový žebřík mezer

`preview/etalon.css:104-109` přijmout půlkroky. Přemapovat 10 na 12 a 18
na 20, což zabere nejvíc práce, protože jde o 2 687 užití ze dvou
zápisů.

**Brána:** `kompozice` pravidlo 2. Rozhodnutí patří vlastníkovi, viz oddíl 8.

### Krok 8. Jedna rodina rádiusů

Tři rodiny splynou v jednu, hodnoty 42 a 46 dostanou token nebo
zaniknou, 28 zmizí.

**Brána:** `kompozice` pravidlo 8, `soucastky`, `shoda` a `shoda-skeu`,
protože rádius je v obou měřený.

### Krok 9. Obsah pod lištou

Plná verze pravidla ze Sidebars: mřížka příspěvků a graf se nesmí
oříznout na hraně lišty. Buď vodorovné rolování pod lištou, nebo
efekt prodloužení pozadí.

**Brána:** `pretek` (nová třída G), `mezery` (využití),
`kompozice` pravidlo 10, `stul` (`pretec` 0, tedy pozor, rolování pod
lištou nesmí vytvořit vodorovné rolování dokumentu).

**Krok je největší zkouška toho, co Apple píše, a zároveň nejméně
ověřený.** Viz oddíl 8.

### Krok 10. Bezpečné zóny

`preview/console.css:249-250` a `:267-268` přepsat na výrazy z `--sa-*`,
aby tokeny nebyly mrtvé.

**Brána:** `projdi`, ale **nelze ji napsat jinak než s vynuceným insetem**,
protože v prohlížeči na stole jsou všechny čtyři nuly. Krok potřebuje
vlastní sondu, která nastaví `--sa-l` a spustí měření podruhé.

## 8. Rizika a otevřené otázky

### 8.1 Otázky, které patří vlastníkovi

1. **Obsah pod lištou, nebo ne.** Apple to píše jen o pozadí, kromě
   jedné ostřejší věty v Sidebars, která mluví o obsahu. Dnes prosvítá
   jen pozadí. Krok 9 stojí nejvíc práce a je to jediné místo, kde
   Papayai dělá něco, co Apple výslovně nedělá. Je to třeba chtít.
2. **Žebřík s půlkroky, nebo bez.** Deset hodnot nebo šest. Půlkroky
   zabere méně práce, protože 12 a 28 už jsou v silném použití, ale
   znamená to, že žebřík už není násobek osmi a
   `preview/kompozice.js:381` musí to vědět. Bez půlkroků je práce
   větší a měření na jedné hodnotě méně citlivé.
3. **Dvě šířky lišty, nebo jedna.** 240 a 264 jsou zapsané dvě. Jedna
   znamená, že `preview/console.css:307-315` zanikne a zlom 1280
   zmizí, a tím zlom 1280, který `preview/stul.js:339` v jedné ze svých
   pěti šířek bere, přestane být skokem.
4. **Lišta se schová, když je málo místa.** `sidebars#macOS` to radí.
   Papayai má dvacet položek na 900 a nevejde se. Skrývat lištu na
   notebooku je krok navíc a je to věc, kterou musí chtít David, ne
   brána.
5. **Prah 1680 v tabulce oddílu 4.3.** Je navržený a není podložený
   měřením ani citací. Doporučení je nezavádět ho, dokud se nezměří.
6. **Co je kritická informace v patnácté položce seznamu.** Měření
   říká, že dvě poslední položky jsou pod okrajem okna na 1440 x 900.
   Co je důležité, je věc obsahu, ne rozvržení.

### 8.2 Rizika, které mají číslo

1. **Krok 2 mění 41 ze 41 obrazovek** a přidává vrh tam, kde dnes žádný
   není. `preview/elevace.js` je rohatka, takže přidání jednoho receptu
   je pokrok, který brána odmítne.
2. **Krok 5 mění velikost buňky mřížky příspěvků a šířku sloupce
   grafu**, protože obě se počítají ze šířky obalu. `docs/03-design.md:156-159`
   zapisuje, že to je vada, a `preview/shoda.js` to drží jako poslední
   míru. Zužení sloupce tedy vada opraví, ale brána padne, protože
   laťka je dnes nastavená na dnešní hodnotu.
3. **Krok 7 se dotýká 2 687 užití ze dvou zápisů**,
   `preview/neu.css:127` a dále v `preview/console.css`. Oba jsou na
   tlačítku, `preview/control-states-test.js` měří jeho výšku a
   `min-height: 44px` ji drží, takže padnout by neměl, ale je to
   jediné tlačítko v repu.
4. **Bezpečné zóny nejdou změřit tady.** `viewport-fit=cover` je
   zapsané v `preview/build.py:1553` a všechny čtyři insety jsou na stole
   nuly. Krok 10 potřebuje sondu, která inset vynutí, jinak se nedá
   dokázat, že se krok vyplatil.
5. **Každá citace v oddílu 2 obsahuje nejméně jednu stěnu, kterou nelze
   ověřit jinak než slovem.** Text citací je ověřen skriptem proti
   staženému JSON, 38 z 38, ale tvar odkazu na oddíl je ověřen jen u
   jednoho příkladu, `layout#Size-classes`, viz oddíl 0.1. Zbývajících
   dvacet kotev je odvozeno stejným pravidlem z nadpisu oddílu.
6. **Em dash v citacích.** V oddílu 2 je U+2014 nahrazeno U+002D, podle
   skillu `papayai-pomlcky`. To je vědomá odchylka od citace a je
   zapsaná v oddílu 0.1. Bez ní by
   `python3 preview/_pomlcky.py docs/apple-plans/02-layout.md` našel
   nález a skončil jedničkou. Věta o odchylce musí zůstat, jinak se
   citace bude číst jako doslovná a nebude.

## 9. Co tenhle dokument neřeší

- Barvu, materiál, písmo, stín a tón. To je `docs/03-design.md` a
  `preview/elevace.js`.
- Přístupnost a Kontrast. To je `preview/check.js` a
  `preview/projdi.js`.
- Obsah a jeho pořadí. To je `preview/data.js:2168` a
  `docs/11-pojmenovani.md`.
- Chování při velkém písmu. Apple to píše
  (`layout#Adaptability`, `Be prepared for text-size changes`) a
  Papayai dnes nemá jediný krok, který by to zlepšil, ani jediný, který
  by to zhoršil. Zvlášť to chce vlastní měření, protože
  `docs/03-design.md:146` zakazuje měnit povrch v mediálním dotazu a
  Dynamic Type je přesně to.
- Svislé měření. Všechna čísla v oddílu 1 jsou při výšce 900, kromě
  telefonu, který je měřen při 874, protože to jsou rozměry, které
  `preview/shoda.js` a `preview/stul.js` už používají.

## 10. Souhrn

Měření na devatenácti šířkách a 41 obrazovkách:

- vodorovné přetečení **0**, všude;
- sloupec obsahu **1576 bodů na 1920 a 2216 na 2560**, přilepený k
  liště, ačkoliv `--mera-deska` 858 je zapsané;
- **pět různých šířek sloupce a pět různých okrajů** na stole;
- levá hrana lišty a levá hrana sloupce se **liší o 4 body** na telefonu
  v obou směrech podle šířky;
- Overview je **o 1,3 bodu vedle na všech devatenácti šířkách**;
- skok **24 bodů lišty a 16 bodů okraje na hranici 1280**;
- pod lištou **není žádný obsah**;
- **43 hodnot mezer**, z toho 37 mimo zapsaný žebřík, a **20 nenulových
  rádiusů** ve třech rodinách;
- dvě zapsané opravy **se nevykreslují**: vzduch lišty 12 bodů
  (`preview/app.css:2217`) a bezpečné zóny, které mají vždy nulu.

Apple k tomu vydává šest vět, které dohromady říkají: obsah do
čtecího pořadí, zarovnaný, omezené šířky, v bezpečné zóně, s plovoucí
lištou, pod kterou obsah pokračuje. **HIG to neřeší** jediné číslo,
které by některou z těch šesti vět změrilo na bod.
