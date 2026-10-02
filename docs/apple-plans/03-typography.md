# 03. Typografie podle Apple

Plan, ne změna. Kód, brány, doklady ani git se tu nemění. Jeden výstup:
tento soubor. Nic v `preview/` nebylo upraveno, build neběžel, repozitář
zůstává beze změny.

Předmět: papírová typografie Papayai proti tomu, co Apple píše na stránce
Typography a na stránce Accessibility, plus měření skutečného sestavení na
dvou šířkách.

Jazyk rozhraní se nemění. UI je anglické záměrně a tak zůstane; smlouva je
`tasks/todo.md:448` ("Písemná pravidla ... anglického UI"). V tomto dokumentu
se hovoří česky, protože dokument je český.

## 0. Zdroj, jak byl získán, a co znamená paměť citace

Lidská stránka Apple je JavaScript aplikace a její HTML je prázdná. Text byl
stažen z JSON, který stránka načítá:

| Soubor | Obsah |
| --- | --- |
| `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json` | 31 508 znaků průběžného textu, tabulky Dynamic Type pro pět platforem, tabulky Tracking values pro osm řezů |
| `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json` | 15 875 znaků, oddíl Vision s tabulkou kontrastu |

Text byl vytažen ze všech uzlů `type: "text"` pod `primaryContentSections`,
tabulky z `type: "table"`. Nic jiného nebylo použito.

**Paměť citace.** U+2014 EM DASH je ve výpisech nahrazen U+002D
HYPHEN-MINUS podle skillu `papayai-pomlcky`. U+2014 nenese význam, nese
typografii. Apple má v několika větách mezeru před tečkou nebo tečku
uprostřed věty (`Keep visuals and interactions consistent .`, `U+2014
a character’s dialog`); mezery jsou zredukované, protože jsou to whitespace.
Všechno ostatní je doslovné, včetně U+2019 v posesivních tvarech.

**`HIG to neřeší`.** Kde Apple nevydá větu, je to napsané. Žádné číslo
v tomto dokumentu není vymyšlené. Čísla, která nejsou citací, jsou označená
slovem **naměřeno** a mají uvedenou metodu.

**Anchory.** Každá citace má odkaz na stránku a na kotvu oddílu ve tvaru
`https://developer.apple.com/design/human-interface-guidelines/typography#<anchor>`.
Kotvy jsou staženy z JSON, ne odhadnuty.

**Jak se měřilo.** Playwright z `node_modules` repozitáře, prohlížeč
Chromium, otevřeno sestavené `index.html` přes `file://`, síť zavřena
pomocí `preview/sit.js` (`bezSite`), zkušební data z `preview/projdi.js`
(`vyrobData`), dvě šířky 1440 x 900 a 402 x 874, kůže Den, tři vzhledy
(`skin-den plochy` a `plochy`). Procházeno 16 obrazovek přes
`window.Etalon.app.jdi()`: prehled, nabidka, zakazky, zakazka, klienti,
klient, pipeline, nastaveni, kasa, vyhled, zapis, terminy, cashflow, provoz,
dokumenty, radar. Sběr přes `getComputedStyle` na každém prvku, který má
vlastní textový uzel, má nenulový obdélník a není `script`, `style`,
`template` ani `noscript`. Skripty byly mimo repozitář, v `/tmp`.

Drobnost k metodě: `getComputedStyle` na `<text>` uvnitř SVG vrací hodnotu v
uživatelských jednotkách, ne na obrazovce. Repo to ví a píše to v
`preview/kresba.js:353-357`. Měření níže SVG odděluje a v tabulkách je
značí. Když se počítají velikosti na obrazovku, jde o hodnoty mimo SVG.

## 1. Appleho pravidla typografie, doslova

Zdroj všech citací v oddílu 1, kde není uvedeno jinak:
<https://developer.apple.com/design/human-interface-guidelines/typography>.
Change log na téže stránce zaznamenává jako poslední revizi
`December 16, 2025 Added emphasized weights to the Dynamic Type style
specifications for each platform.`

### 1.1 Výchozí a minimální velikost

> "Use font sizes that most people can read easily. People need to be able
> to read your content at various viewing distances and under a variety of
> conditions. Follow the recommended default and minimum text sizes for each
> platform - for both custom and system fonts - to ensure your text is
> legible on all devices. Keep in mind that font weight can also impact how
> easy text is to read. If you use a custom font with a thin weight, aim for
> larger than the recommended sizes to increase legibility."

[#Ensuring-legibility](https://developer.apple.com/design/human-interface-guidelines/typography#Ensuring-legibility)

Tabulka pod touto větou, doslova:

| Platform | Default size | Minimum size |
| --- | --- | --- |
| iOS, iPadOS | 17 pt | 11 pt |
| macOS | 13 pt | 10 pt |
| tvOS | 29 pt | 23 pt |
| visionOS | 17 pt | 12 pt |
| watchOS | 16 pt | 12 pt |

Táž tabulka se opakuje v oddílu Vision stránky Accessibility, doslova:

> "Use recommended defaults for custom type sizes. Each platform has
> different default and minimum sizes for system-defined type styles to
> promote readability. If you're using custom type styles, follow the
> recommended defaults."

[#Vision](https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision)

**Pro Papayai platí dvojice 17 pt a 11 pt.** Důvod: Papayai je PWA, která se
prohlíží na iPhonu (402 bodů, brána `shoda` to má zapsané jako iPhone 16 Pro
v `preview/shoda.js:39`) a na MacBooku. Pro web neexistuje jiná laťka.
watchOS a tvOS se netýkají, visionOS se netýká. macOS minimum 10 pt je
použitelné na stůl, ale jednotná laťka pro obě zařízení je lacinější a
`docs/apple-design.md:27-28` už teď říká, že telefon a stůl používají tutéž
součástku a mění se počet sloupců, pořadí a zalomení, ne velikost písma.

### 1.2 Váha písma a světlé řezy

> "In general, avoid light font weights. For example, if you're using
> system-provided fonts, prefer Regular, Medium, Semibold, or Bold font
> weights, and avoid Ultralight, Thin, and Light font weights, which can be
> difficult to see, especially when text is small."

[#Ensuring-legibility](https://developer.apple.com/design/human-interface-guidelines/typography#Ensuring-legibility)

Ze stránky Accessibility, doslova:

> "Thicker weights are easier to read for smaller font sizes."
>
> "Consider increasing the font size when using a thin weight."

[#Vision](https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision)

Papayai nemá Light ani Thin. Nejnižší váha v měření je 400. Tady se nerozporuje.

### 1.3 Počet druhů písma

> "Minimize the number of typefaces you use, even in a highly customized
> interface. Mixing too many different typefaces can obscure your information
> hierarchy and hinder readability, in addition to making an interface feel
> internally inconsistent or poorly designed."

[#Conveying-hierarchy](https://developer.apple.com/design/human-interface-guidelines/typography#Conveying-hierarchy)

**Číselný strop rodin písma Apple nevydává. `HIG to neřeší`.** Věta je
kvalitativní. Jediné, co lze z ní vyčíst jako měřitelné, je že směs rodin
má být malá, ne kolik.

Systémové rodiny jsou dvě:

> "Apple provides two typeface families that support an extensive range of
> weights, sizes, styles, and languages."
>
> "San Francisco (SF) is a sans serif typeface family that includes the SF
> Pro, SF Compact, SF Arabic, SF Armenian, SF Georgian, SF Hebrew, and SF
> Mono variants."
>
> "New York (NY) is a serif typeface family designed to work well by itself
> and alongside the SF fonts."

[#Using-system-fonts](https://developer.apple.com/design/human-interface-guidelines/typography#Using-system-fonts)

Pro web je to věc o tom, co prohlížeč umí. `-apple-system` na Safari
rozloží San Francisco, na Windows Segoe UI. To je jedna rodina v jednom
písmu souboru, ne dvě.

### 1.4 Kontrast nejmenšího textu

Ze stránky Accessibility, oddíl Vision, doslova:

> "Strive to meet color contrast minimum standards. To ensure all
> information in your app is legible, it's important that there's enough
> contrast between foreground text and icons and background colors. Two
> popular standards of measure for color contrast are the and the Accessible
> Perceptual Contrast Algorithm (APCA). Use standard contrast calculators to
> ensure your UI meets acceptable levels. uses the following values from WCAG
> Level AA as guidance in determining whether your app's colors have an
> acceptable contrast."

Tabulka pod touto větou, doslova:

| Text size | Text weight | Minimum contrast ratio |
| --- | --- | --- |
| Up to 17 pts | All | 4.5:1 |
| 18 pts | All | 3:1 |
| All | Bold | 3:1 |

A dále:

> "If your app doesn't provide this minimum contrast by default, ensure it
> at least provides a higher contrast color scheme when the system setting
> Increase Contrast is turned on. If your app supports , make sure to check
> the minimum contrast in both light and dark appearances."

[#Vision](https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision)

**Význam pro návrh stupnice.** Laťka 3:1 platí pro text od 18 bodů. To je
v Papayai jediné místo, kde smí být kontrast nižší, a to jsou velká čísla
(T1 60, T2 24 a nad). Všechno pod 18 bodů drží 4.5:1.

**Opraveno 2. říjnu 2026.** Závorka "(T1 60, T2 24 a nad)" je z 28. září
2026 a dnes neplatí: dnešní stupnice nemá žádný stupeň od 18 bodů výš
kromě T1 34, viz `1.6`. Výrok o tom, že 3:1 platí od 18 bodů, zůstává
pravdivý, je to citace pravidla, ne měření Papayai.

### 1.5 Vlastní písmo a jeho přístupnost

> "Make sure custom fonts are legible. People need to be able to read your
> custom font easily at various viewing distances and under a variety of
> conditions. While using a custom font, be guided by the recommended
> minimum font sizes for various styles and weights in ."
>
> "Implement accessibility features for custom fonts. System fonts
> automatically support Dynamic Type (where available) and respond when
> people turn on accessibility features, such as Bold Text. If you use a
> custom font, make sure it implements the same behaviors for your game or
> app. For developer guidance, see . In a Unity-based game, you can use to
> support Dynamic Type. If the plug-in isn't appropriate for your game, be
> sure to let players adjust text size in other ways."

[#Using-custom-fonts](https://developer.apple.com/design/human-interface-guidelines/typography#Using-custom-fonts)

Věta "be guided by the recommended minimum font sizes for various styles and
weights" odkazuje na tabulky v oddílu Specifications, tedy na Dynamic Type
tabulky z 1.6. Pro Papayai, které Space Grotesk přibalovává, je to věta
závazná: laťka 11 pt platí i pro přibalené písmo.

### 1.6 Dynamic Type: co to je a co s tím web

> "Dynamic Type is a system-level feature in iOS, iPadOS, tvOS, visionOS,
> and watchOS that lets people adjust the size of visible text on their
> device to ensure readability and comfort."

[#Supporting-Dynamic-Type](https://developer.apple.com/design/human-interface-guidelines/typography#Supporting-Dynamic-Type)

Apple definuje Dynamic Type jako systémovou funkci zařízení. Papayai je
webová PWA běžící v prohlížeči a Dynamic Type jako takový nemá. Viz oddíl 7,
otázka O1.

Tabulka iOS Dynamic Type pro Large, tedy výchozí stav, doslova
(#Large-(default)):
Body 17 / 22, Headline 17 / 22 (Semibold), Callout 16 / 21, Subhead 15 / 20,
Footnote 13 / 18, Caption 1 12 / 16, Caption 2 11 / 13, Title 3 20 / 25,
Title 2 22 / 28, Title 1 28 / 34, Large Title 34 / 41. Každý styl má
uvedenou i zdůrazněnou váhu: Large Title Bold, Title 1 Bold, Title 2 Bold,
Title 3 Semibold, Headline Semibold, Body Semibold, Callout Semibold,
Subhead Semibold, Footnote Semibold, Caption 1 Semibold, Caption 2 Semibold.

Všech sedm velikostí Papayai proti tomu:

| Papayai 28. září 2026 | px | Apple Large (výchozí) | shoda |
| --- | --- | --- | --- |
| T1 | 60 | Large Title 34 | ne, 26 bodů navíc |
| T1s | 48 | mezi Title 1 28 a Large Title 34 | ne, žádný styl |
| T2 | 24 | Title 3 20 nebo Title 2 22 | ne |
| T3 | 20 | Title 3 20 | ano, velikost |
| T4 | 16 | Callout 16 | ano, velikost |
| T5 | 14 | Footnote 13 nebo mezi | ne, žádný styl |
| T6 | 12 | Caption 1 12 | ano, velikost |

Papayai měla **sedm** stupňů, Apple v jednom Dynamic Type stavu má
**jedenáct názvů, z toho devět různých velikostí** (34, 28, 22, 20, 17, 16,
15, 13, 12, 11). Ani jedna stupnice nebyla špatná. Rozdíl byl, že Apple ke
každé velikosti dává i jméno role a i zdůrazněnou váhu, a Papayai držela
sedm hodnot, které Apple v žádné tabulce nemá (48 a 60 jako samostatné,
24 a 14 jako samostatné).

**Opraveno 2. říjnu 2026.** Tabulka výše je historie, ale poslední věta
už neplatí: **Papayai má dnes šest stupňů, ne sedm, a sedm je cílová hodnota
oddílu 4.** Dnešní stav, ověřený v kódu:

| Papayai 2. říjnu 2026 | px | zdroj v repu |
| --- | --- | --- |
| T1 | 34 | `preview/etalon.css:305` `2.125rem` |
| T2 | 28 | `preview/etalon.css:308` `1.75rem` |
| T3 | 22 | `preview/etalon.css:311` `1.375rem` |
| T4 | 17 | `preview/etalon.css:314` `1.0625rem` |
| T5 | 13 | `preview/etalon.css:316` `0.8125rem` |
| T6 | 12 | `preview/etalon.css:318` `0.75rem` |

Třída `T1s` zanikla, v repu není ani jeden výskyt `--t1s`. Šest hodnot
34, 28, 22, 17, 13, 12 je přesně cílová stupnice oddílu 4.1, a to
nedokazuje, že krok 1 proběhl, protože stupnice sedm čísel má dnes
`preview/design-system.css:180-190` ve slovníku skla (11, 13, 15, 20, 28,
34). Důkaz, že jde o etalonovou stupnici a ne o skleněnou, je psaný
v `preview/design-system.css:180-184`: "Sklenena stupnice ma vlastni cteni
a neni to etalonova".

### 1.7 Co se děje s prokladem

> "You can also use symbolic traits to adjust leading if you need to improve
> readability or conserve space. For example, when you display text in wide
> columns or long passages, more space between lines (loose leading) can
> make it easier for people to keep their place while moving from one line
> to the next. Conversely, if you need to display multiple lines of text in
> an area where height is constrained - for example, in a list row -
> decreasing the space between lines (tight leading) can help the text fit
> well. If you need to display three or more lines of text, avoid tight
> leading even in areas where height is limited."

[#Using-system-fonts](https://developer.apple.com/design/human-interface-guidelines/typography#Using-system-fonts)

To je věta, která Papayai přímo potvrzuje. `preview/etalon.css:2007-2014`
říká totéž jinak: T5 má pevných 20 bodů prokladu, ne poměr, protože řádek
seznamu se z nich v kroku 7 skládá na 44 bodů (12 + 20 + 12). Třetí a více
řádků v nízké ploše má být těsné, dvě řádky v seznamu smějí být těsné.

### 1.8 Prostor akcentu

> "Keep text truncation to a minimum as font size increases. In general,
> aim to display as much useful text at the largest accessibility font size
> as you do at the largest standard font size. Avoid truncating text in
> scrollable regions unless people can open a separate view to read the rest
> of the content. You can prevent text truncation in a label by configuring
> it to use as many lines as needed to display a useful amount of text."
>
> "Consider adjusting your layout at large font sizes. When font size
> increases in a horizontally constrained context, inline items (like glyphs
> and timestamps) and container boundaries can crowd text and cause
> truncation or overlapping. To improve readability, consider using a
> stacked layout where text appears above secondary items. Multicolumn text
> can also be less readable at large sizes due to horizontal space
> constraints. Reduce the number of columns when the font size increases to
> avoid truncation and enhance readability."
>
> "Maintain a consistent information hierarchy regardless of the current
> font size. For example, keep primary elements toward the top of a view even
> when the font size is very large, so that people don't lose track of these
> elements."

[#Supporting-Dynamic-Type](https://developer.apple.com/design/human-interface-guidelines/typography#Supporting-Dynamic-Type)

Poslední věta z Conveying-hierarchy, doslova:

> "Be sure to maintain the relative hierarchy and visual distinction of
> text elements when people adjust text sizes."

a

> "Prioritize important content when responding to text-size changes. Not all
> content is equally important. When someone chooses a larger text size,
> they typically want to make the content they care about easier to read;
> they don't always want to increase the size of every word on the screen."

[#Conveying-hierarchy](https://developer.apple.com/design/human-interface-guidelines/typography#Conveying-hierarchy)

**Význam pro web.** Tyto čtyři věty nejsou o Dynamic Type, ale o tom, aby
zvětšení písma nerozbilo rozvržení. To je na webu přesně tentýž požadavek a
platí ho lze.

### 1.9 Zvětšení textu: 200 procent

Ze stránky Accessibility, oddíl Vision, doslova:

> "Support larger text sizes. Make sure people can adjust the size of your
> text or icons to make them more legible, visible, and comfortable to read.
> Ideally, give people the option to enlarge text by at least 200 percent (or
> 140 percent in watchOS apps). Your interface can support font size
> enlargement either through custom UI, or by adopting Dynamic Type."

[#Vision](https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision)

**Toto je jediná číselná laťka zvětšení, kterou Apple vydává: 200 procent.**
Neříká, jak se toho dosáhne. Říká, že to musí být možné.

### 1.10 Co Apple o papírové typografii webové appky nepíše

Tady je `HIG to neřeší`, jmenovitě, aby to nebylo domysleno později:

- **Délka řádku v znacích.** Apple nepíše, kolik znaků má být na řádek.
  Říká jen to, že široké sloupce a dlouhé pasáže chtějí volnější proklad.
  **HIG to neřeší.**
- **Prokládání jako číslo.** Apple dává proklad v bodech ke každému stylu
  (například Body 22 při 17). Neurčuje, že to má být poměr, ani jaký poměr.
  **HIG to neřeší.**
- **Prostrkání pro vlastní písmo.** Tabulky Tracking values jsou pro SF Pro,
  SF Pro Rounded, New York, SF Compact a SF Compact Rounded. Pro Space Grotesk
  v nich nic není. **HIG to neřeší.**
- **Mezery mezi písmy v procentech em.** Totéž. **HIG to neřeší.**
- **Kolik rodin písma je dovoleno.** Viz 1.3. **HIG to neřeší.**
- **Jak se na webu dělá Dynamic Type.** Viz oddíl 7, O1. **HIG to neřeší.**

Tabulky Tracking values jsou použitelné jako referenční křivka, ne jako
závazná hodnota. Pro SF Pro vychází (iOS, iPadOS, visionOS):

| Size (points) | Tracking (1/1000 em) | Tracking (points) |
| --- | --- | --- |
| 11 | +6 | +0.06 |
| 12 | 0 | 0.0 |
| 13 | -6 | -0.08 |
| 14 | -11 | -0.15 |
| 17 | -26 | -0.43 |
| 20 | -23 | -0.45 |
| 24 | +3 | +0.07 |
| 34 | +12 | +0.40 |

Křivka je V: nulu má 12, od 13 do 23 utahuje, od 24 zase povoluje. Apple to
sám píše:

> "If necessary, adjust tracking in interface mockups. In a running app, the
> system font dynamically adjusts tracking at every point size. To produce an
> accurate interface mockup of an interface that uses the variable system
> fonts, you don't have to choose a discrete optical size at certain point
> sizes, but you might need to adjust the tracking."

[#Using-system-fonts](https://developer.apple.com/design/human-interface-guidelines/typography#Using-system-fonts)

**Tedy:** prostrkání se nepřebírá z cizího písma do SF.

**Opraveno 2. říjnu 2026.** Původní věta "Papayai dnes používá
0.08333em u T6 (preview/etalon.css:328)" neplatí. Dnes
`preview/etalon.css:320` je `--t6-ls: 0`, tedy přesně hodnota, kterou
Apple v tabulce Tracking values píše pro Caption 1. Tato volba, kterou oddíl
z původní věty považoval za otevřenou, je udělaná, viz `4.3`.

Argument, proč nula dává smysl, zůstává: T6 je 12 bodů, tedy Caption 1,
kde Apple píše 0. Zůstává i věta, že prostrkání se nepřebírá z cizího
písma do SF, to je pravidlo, ne hodnota.

## 2. Naměřený stav Papayai

Všechno v oddílu 2 je **naměřeno**, metodou z oddílu 0.

### 2.1 Velikosti písma, 1440 x 900

| font-size | prvků | na kolika obrazovkách | obrazovky |
| --- | --- | --- | --- |
| 14 px | 1055 | 15 | vsechny měřené |
| 12 px | 419 | 15 | vsechny měřené |
| 13 px | 320 | 14 | vsechny kromě zapis |
| 15 px | 77 | 2 | prehled, terminy |
| 28 px | 31 | 8 | cashflow, dokumenty, klient, nastaveni, prehled, provoz, terminy, vyhled |
| 16 px | 29 | 7 | klient, klienti, nastaveni, pipeline, prehled, zakazka, zakazky |
| 20 px | 21 | 4 | kasa, klienti, pipeline, vyhled |
| 11 px | 19 | 13 | všechny kromě zapis |
| 23 px | 13 | 13 | všechny kromě zapis |
| 18 px | 8 | 1 | prehled |
| 24 px | 8 | 3 | kasa, pipeline, vyhled |
| 22 px | 7 | 3 | nastaveni, prehled, vyhled |
| 40 px | 5 | 1 | kasa |
| 10 px | 4 | 1 | nabidka |
| 60 px | 3 | 3 | terminy, zakazky, zapis |
| 30 px | 2 | 2 | kasa, nabidka |
| 36 px | 1 | 1 | prehled |
| 52 px | 1 | 1 | prehled |
| 0 px | 1 | 1 | nabidka |
| 50.4 px | 1 | 1 | klienti |
| 32 px | 1 | 1 | pipeline |
| 13.3333 px | 1 | 1 | nastaveni |

**22 různých velikostí celkem, 2 027 textových uzlů.**

### 2.2 Velikosti písma, 402 x 874

| font-size | prvků | na kolika obrazovkách |
| --- | --- | --- |
| 14 px | 867 | 15 |
| 12 px | 357 | 14 |
| 15 px | 77 | 2 |
| 13 px | 60 | 5 |
| 11 px | 58 | 13 |
| 28 px | 31 | 8 |
| 20 px | 21 | 4 |
| 16 px | 19 | 7 |
| 18 px | 8 | 1 |
| 24 px | 8 | 3 |
| 22 px | 7 | 3 |
| 40 px | 5 | 1 |
| 10 px | 4 | 1 |
| 60 px | 3 | 3 |
| 30 px | 2 | 2 |
| 32 px | 2 | 2 |
| 36 px | 1 | 1 |
| 52 px | 1 | 1 |
| 0 px | 1 | 1 |
| 13.3333 px | 1 | 1 |

**20 různých velikostí celkem, 1 533 textových uzlů.**

### 2.3 Váhy písma

| font-weight | 1440 x 900 | 402 x 874 | kde |
| --- | --- | --- | --- |
| 400 | 1182 | 1013 | běžný text |
| 500 | 280 | 240 | T6 verzálky, čísla |
| 550 | 260 | 0 | jen na 1440, navigace v panelu |
| 600 | 196 | 191 | CRM, grafy |
| 700 | 72 | 52 | kasa, klienti, pipeline, prehled |
| 520 | 20 | 20 | jen Main menu |
| 650 | 16 | 16 | jen velké nadpisy konzole |
| 900 | 1 | 1 | jen přehled |

**Osm různých vah na stolu, sedm na telefonu.** Apple v tabulce
Specifications dovoluje čtyři zdůrazněné váhy:

> "You can display emphasized variants of system text styles using symbolic
> traits. In SwiftUI, use the modifier; in UIKit, use in the API. The
> emphasized weights can be medium, semibold, bold, or heavy."

[#Specifications](https://developer.apple.com/design/human-interface-guidelines/typography#Specifications)

Papayai má 900 jedenkrát. **Jeden prvek s váhou 900 je mimo jakoukoli
stupnici.** Apple 900 neuvádí; jeho nejvyšší zdůrazněná váha je heavy, tedy
800 v CSS. Váha 520 a 650 jsou mimo systémové řezy, ale to je volba
přibaleného písma, kde Apple laťku nedává.

### 2.4 Proklady

34 různých výsledných `line-height` na 1440, 33 na 402. Výsledná hodnota
v `getComputedStyle` je vždy v bodech, takže rozlišení mezi poměrem a
absolutní hodnotou se dělá jinak: podle deklarace, která vyhrála v kaskádě.

Rozdělení prvků podle formy vyhrávající deklarace:

| forma deklarace | 1440 x 900 | 402 x 874 |
| --- | --- | --- |
| absolutní (`20px`, `var(--t5-lh)`) | 575 | 219 |
| poměr (`1.45`, `1.55`) | 458 | 442 |
| zděděno / `inherit` / token | 429 | 410 |

Rozdělení se mezi šířkami přesouvá, protože na telefonu se započne víc
mediálních dotazů, které nastavují jiné hodnoty.

Různé proklady na jedné obrazovce, **naměřeno**:

| obrazovka | 1440 x 900 | 402 x 874 |
| --- | --- | --- |
| nastaveni | 17 | 14 |
| prehled | 17 | 14 |
| vyhled | 17 | 14 |
| pipeline | 15 | 13 |
| terminy | 15 | 12 |
| kasa | 14 | 11 |
| klienti | 9 | 9 |
| zakazky | 12 | 10 |
| cashflow | 10 | 6 |
| dokumenty | 9 | 6 |
| provoz | 9 | 6 |
| klient | 11 | 9 |
| zapis | 6 | 6 |
| zakazka | 9 | 7 |
| nabidka | 7 | 4 |
| radar | neuvedeno, mimo měřenou sadu | neuvedeno |

Apple ke každému stylu dává **jediný** proklad v bodech. Papayai má na
Settings sedmn různých prokladů v jednom rozvržení. `preview/kompozice.js:392`
má na to bránu (`prokl`, latka `<= 6 prokladů`) a ta dnes padá na Deadlines
402 s hodnotou 9, viz `preview/kompozice.js:87`.

### 2.5 Prostrkání

16 různých výsledných `letter-spacing` na 1440, 14 na 402.

| hodnota | 1440 x 900 | 402 x 874 |
| --- | --- | --- |
| normal | 1935 | 1454 |
| 0.21 px | 29 | 29 |
| -0.24 px | 15 | 15 |
| -0.92 px | 13 | 0 |
| 0.15 px | 13 | 13 |
| -0.5 px | 5 | 5 |
| 1.32 px | 3 | 3 |
| -0.4998 px | 3 | 3 |
| -1.44 px | 2 | 3 |
| -2.34 px | 2 | 2 |
| -0.6 px | 2 | 2 |
| 1.54 px | 1 | 1 |
| -1.05 px | 1 | 1 |
| -2.268 px | 1 | 0 |
| -1.2 px | 1 | 1 |
| -0.96 px | 1 | 1 |

Deklarací je 87 v `preview/*.css` a `preview/screens/*.html` dohromady,
ve 24 různých hodnotách, z toho 17 přes token `--t6-ls`, 19 zápisů `0`.

Nejširší kladné prostrkání v měření je **1.54 px**, to je `letter-spacing:
.14em` na 11 bodech v `preview/console.css:211`. Nejširší záporné je
**-2.34 px**, to je `-0.045em` na 52 bodech v `preview/console.css:147`.

### 2.6 Rodiny písma

**Tři rodiny, pět různých řetězců na stolu, čtyři na telefonu.**

| rodina | 1440 x 900 | 402 x 874 |
| --- | --- | --- |
| `-apple-system` (na Safari San Francisco, jinde Segoe UI) | 1859 | 1378 |
| Space Grotesk (přibalený, `preview/etalon.css:103`) | 155 | 155 |
| monospace (`preview/etalon.css:2880`) | 13 | 0 |

Tři rodiny. Apple říká dvě systémové a varuje před směsí. Papayai má jednu
systémovou, jednu přibalenou a monospace pro kód. **Rozpor není.**

Rozdíl mezi pěti řetězci na stolu a čtyřmi na telefonu: `monospace` na
1440 drží 13 uzlů, na 402 nula. To je viditelný rozdíl mezi zařízeními,
který `docs/apple-design.md:27-28` nepřipouští.

### 2.7 Text pod 11 body

Laťka Apple pro iOS je 11 pt. Naměřeno:

| hodnota | kde | soubor:řádek | stav |
| --- | --- | --- | --- |
| 8.5 px | `.graf .ref b` (popisek referenční čáry) | `preview/etalon.css:5094` | **pod laťkou o 2.5 bodu** |
| 10 px | `i.znak.akcent` v odznaku počtu v Main menu | `preview/console.css:231` | **pod laťkou o 1 bod** |
| 11 px | `.bars .bar .cif` (cifra nad sloupcem) | `preview/etalon.css:5035` | na laťce |
| 11 px | osa grafu `.osa-y .dilek` | `preview/etalon.css:5059` | na laťce |
| 11 px | `.q-kruh2 text` | `preview/knihovna.css:4619` | na laťce |
| 11 px | `.pr-chart-axis` | `preview/console.css:167` | na laťce |
| 11 px | `.menu-eyebrow`, `.menu-skupina-nazev` | `preview/console.css:211`, `:218` | na laťce |
| 11 px | `.console-toolbar small` | `preview/console.css:275` | na laťce |
| 11 px | `.cesta .stav` | `preview/screens/13-nastaveni.html:312` | na laťce |
| 11 px | `.slot .nm` na telefonu (media max-width 899) | `preview/surface.css:340` | na laťce |

Kontrola nad všemi 34 obrazovkami na 1440 (kromě `font-size: 0px`):

| hodnota | počet | kde |
| --- | --- | --- |
| 8.5 px | 0 | `.graf .ref b` se v žádné obrazovce nekreslí |
| 10 px | 4 | odznak `i.znak.akcent` v Main menu, hodnoty "1", "3", "3", "12" |

**Dva dezerty:**

1. `preview/etalon.css:5094` má `font-size: 8.5px` na `.graf .ref b`, tedy
   2.5 bodu pod Apple laťkou, a **nekreslí se nikde**. Selector je mimo
   používanou strukturu grafu. Mrtvý kód pod laťkou.
2. `preview/console.css:231` má 10 px na odznaku počtu. To je **jediné
   místo v měřené appce, kde je viditelný text pod Apple laťkou pro iOS.**
   Obrazovka: Main menu. Hodnoty "1", "3", "12".

Dále je v měření jeden prvek s `font-size: 0px`: `.menu-vzhled`
(`preview/console.css:214`), tlačítko přepínače den a noc. Není to text,
je to kruhový znak vykreslený `::before`. Laťky se netýká.

### 2.8 Kontrast nejmenšího textu

Metoda: `getComputedStyle` barvy prvku a barva nejbližšího předka s
neprůhledným podkladem, WCAG relativní luminanční poměr. Barvy v měření
pocházejí z kůže Den.

| text | fg | bg | poměr | požadavek | stav |
| --- | --- | --- | --- | --- | --- |
| 11 px `h2.menu-skupina-nazev` | rgb(68,83,106) | rgb(213,219,226) | **10.41:1** | 4.5:1 | plní |
| 11 px `span.nm` Cash, váha 500 | rgb(36,88,121) | rgb(213,219,226) | **9.87:1** | 4.5:1 | plní |
| 12 px `div.pod.mt1` | rgb(68,83,106) | rgb(213,219,226) | 10.41:1 | 4.5:1 | plní |
| 12 px `dt` | rgb(68,83,106) | rgb(229,233,238) | 12.12:1 | 4.5:1 | plní |
| 11 px `small` (Personal workspace) | rgb(61,78,96) | rgb(213,219,226) | 12.40:1 | 4.5:1 | plní |
| 11 px `span.stav` (not signed in) | rgb(68,83,106) | rgb(245,247,250) | 13.98:1 | 4.5:1 | plní |

**Nejnižší naměřený kontrast textu pod 13 body je 9.87:1.** Laťka Apple pro
text do 17 bodů je 4.5:1. Papyai plní s rezervou 2.2 násobku.

Tento výsledek potvrzuje i brána `vzhled`, která kontroluje `--ink-3` proti
`--neu-well` a `--neu-top` s podmínkou `>= 4.5`
(`preview/vzhled-test.js:60-68`). Kontrast tedy **není** problém
typografie v Papayai. Je to jedna věc, kterou Apple v oddílu 1.4 potvrzuje a
kterou nemusíme měnit.

### 2.9 Hodnota, kterou nenapíše žádný token

`13.3333px` na tlačítku `button.q-odkaz` ("Sign in") v banneru na Settings.
To je **výchozí velikost prohlížeče pro formulářové prvky**, ne z našeho
CSS. `preview/knihovna.css:2438` (.q-odkaz) nastavuje jen barvu, dekoraci a
kurzor, žádnou velikost, a element je `<button>`, takže si nezdědí ani `font`.
Nadřazený `.q-banner .telo` má 14 px, `button` má 13.3333 px.

Kontrola nad všemi 34 obrazovkami: právě jeden viditelný textový prvek s touto
hodnotou. Ostatní prvky s `13.3333px` jsou ikony a prázdné ovládací prvky,
kde text není.

Tato hodnota je mimo každou stupnici, mimo Apple laťku i mimoPapaiho
doktrínu o šesti velikostech z `docs/03-design.md:683-695`. Je to chyba
dědičnosti, ne záměr.

### 2.10 Reakce na zvětšení textu

Emulace zvětšení na 200 procent nastavením `html { font-size: 200% }`, což
je to nejbližší, co web umí k Dynamic Type. Měřeno na šesti obrazovkách
(prehled, zakazky, klienti, pipeline, nastaveni, kasa).

| obrazovka | 1440: zvětšilo se / zůstalo / přeteklo | 402: zvětšilo se / zůstalo / přeteklo |
| --- | --- | --- |
| prehled | 94 / 81 / 29 | 93 / 56 / 10 |
| zakazky | 59 / 12 / 29 | 39 / 7 / 0 |
| klienti | 58 / 16 / 0 | 58 / 16 / 0 |
| pipeline | 87 / 234 / 29 | 58 / 70 / 4 |
| nastaveni | 144 / 20 / 29 | 127 / 12 / 0 |
| kasa | 171 / 23 / 29 | 146 / 23 / 0 |

Dvě věci:

1. **Změna není úplná.** Na Přehledu na stolu zůstalo 81 prvků ze 175
   stejně velkých, tedy 46 procent textu se zvětšením nepohne. To jsou
   prvky s `font-size` v pixelech, ne v `rem`.
2. **Přetékání.** Na Přehledu, Zakázkách, Pipeline a Nastavení na stolu
   přeteklo 29 prvků mimo hranu `.stage`. `scrollWidth` zůstal roven
   `clientWidth` (1176/1176), tedy `.stage` má `overflow-x: hidden` a text
   se **tichě usekne**. To je přesně to, co Apple popisuje jako věc, které
   se má vyhnout.

Důvod neúplného zvětšení je deklarativní: **z 506 deklarací `font-size` ve
`preview/` je 359 přes `var()` nebo `inherit`, 147 v pixelech**, z toho
14 v `pt` v `preview/print.css`. Jediná deklarace v `rem` mimo tokeny je
`preview/knihovna.css:4518` (`1.75rem`). Žádná deklarace není v `em`.

### 2.11 Mapa deklarací, soubor po souboru

Tokeny stupnice dne, `preview/etalon.css:304-320`:

```
--t1: 2.125rem (34)   --t1-lh: 2.5625rem   --t1-ls: 0.012em
--t2: 1.75rem (28)    --t2-lh: 2.125rem    --t2-ls: 0.013em
--t3: 1.375rem (22)   --t3-lh: 1.75rem     --t3-ls: 0
--t4: 1.0625rem (17)  --t4-lh: 1.375rem    (prostrkání žádné)
--t5: 0.8125rem (13)  --t5-lh: 1.25rem     (prostrkání žádné)
--t6: 0.75rem (12)    --t6-lh: 1rem        --t6-ls: 0
```

**Opraveno 2. říjnu 2026.** Blok výše byl v době měření 28. září 2026:

```
--t1: 3.75rem (60)   --t1-lh: 1        --t1-ls: -0.00833em
--t1s: 3rem (48)     --t1s-lh: 1       --t1s-ls: 0
--t2: 1.5rem (24)    --t2-lh: 1.334    --t2-ls: 0
--t3: 1.25rem (20)   --t3-lh: 1.6      --t3-ls: 0.0075em
--t4: 1rem (16)      --t4-lh: 1.5      (prostrkání žádné)
--t5: 0.875rem (14)  --t5-lh: 1.25rem  (prostrkání žádné)
--t6: 0.75rem (12)   --t6-lh: 1rem     --t6-ls: 0.08333em
```

Rozdíl není kosmetický a je vidět ve třech věcech: **šest místo sedmi**
stupňů, **hodnoty 34, 28, 22, 17, 13, 12** místo 60, 48, 24, 20, 16, 14, 12
a **prostrkání T6 na nulu** místo `0.08333em`. Třetí z nich je největší
jednotlivá změna prostrkání v tomto plánu, viz oddíl 4.3. Dnešní blok je
psaný v `preview/etalon.css:302-303` jako jediná tabulka, ze které se čte
všech šest.

Druhá rodina tokenů, `preview/design-system.css:185-190`:

```
--lg-font-size-xs: 11px   --lg-line-tight: 1.15
--lg-font-size-sm: 13px   --lg-line-base: 1.4
--lg-font-size-md: 15px   --lg-line-loose: 1.6
--lg-font-size-lg: 20px
--lg-font-size-xl: 28px
--lg-font-size-hero: 34px
```

**Papayai má dvě stupnice a Apple má jednu.** `--lg-font-size-*` je
zavedená v Liquid Glass vrstvě a žije vedle `--t*`. Hodnoty 11, 13, 15, 20,
28, 34 se objevují v `preview/screens/24-terminy.html:340,356,377,421,441`,
`screens/26-radar.html:743,744,751-754`, `screens/33-pripojeni.html:195-204`,
`screens/37-kalendar.html:272,310,337,357,368`, `design-system.css:180,193,239,260,272`
a `screenshot`-ových stylech.

**Opraveno 2. říjnu 2026, a to je ta chyba, na kterou se dá narazit podruhé.**
Věta "dvě stupnice" platí dál, ale z toho, co ji podpíralo, už neplatí dvě
věci:

1. Řádek tokenů výše byl citovaný jako `preview/design-system.css:69-77`,
   dnes je to `preview/design-system.css:185-190`. Hodnoty 11, 13, 15, 20,
   28, 34 sedí, ale soubor přibyl tokeny `--mat-*` a posunul se.
2. **Ta skleněná stupnice není etalonová a nikdy nebyla, ale dnes to v repu
   stojí napsané výslovně, kdežto plán to tvrdí jen jako předpoklad.**
   `preview/design-system.css:180-184` píše doslova: "Sklenena stupnice ma
   vlastni cteni a neni to etalonova: 11, 13, 15, 20, 28, 34 proti 12, 13,
   17, 22, 28, 34 u --t6 az --t1. Alias na --t tu nejde, ukazal by 17
   misto 15 na .plan-radek a rozzarostil radek o 2,8 bodu."

Druhá věta vysvětluje, proč nešla prostá záměna. Etalonová stupnice dnes
nesou hodnoty 12, 13, 17, 22, 28, 34, tedy shodu s plánovým cílem z `4.1`,
a skleněná 11, 13, 15, 20, 28, 34. Rozdíl není v tom, že by jedna byla
špatně, ale v tom, že jsou to dvě různé stupnice s různými účely.

Chyba, která se v tomto plánu objevila dvakrát, je jiná a je důležitější:
plán si do sloupce "Papayai" a do bloku `--t*` zapsal hodnoty staré
etalonové stupnice, 60, 48, 24, 20, 16, 14, 12, jako by to byla jediná
stupnice v repu. Poprvé v `1.6`, podruhé v `2.11`. Poprvé i podruhé to byla
tatáž chyba, obě místa měla v `preview/etalon.css:304-320` jediný zdroj.

Úplný seznam `font-size` deklarací mimo `print.css` podle souboru:

| soubor | px hodnoty (počet deklarací) | tokenové |
| --- | --- | --- |
| `app.css` | 0 | `var(--t6)` x7, `var(--t5)` x2 |
| `chart-design.css` | 12 x5, 20 x3, 13 x2, 14 x2 | `inherit` x2 |
| `console.css` | 12 x7, 11 x4, 14 x3, 13 x3, 15 x2, 0, 10, 16, 18, 23, 28, 30, 36, 52 | 0 |
| `crm-console.css` | 14 x15, 13 x6, 20 x2, 16, 23, 24, 32, `clamp(32px,3.5vw,54px)`, `clamp(26px,2.7vw,40px)` | `inherit` x1 |
| `design-system.css` | 0 | `--lg-font-size-md` x4, `--lg-font-size-sm` x1 |
| `etalon.css` | 11 x2, 12, 13, 8.5 | `--t6` x12, `--t5` x12, `--t3` x4, `--t4` x3, `--t2` x2, `--t1`. **`--t1s` zanikl**, viz `2.11` |
| `grafy.css` | 0 | `--t6` x33, `--t5` x6, `--t4` x3, `--mrizka-popisek` x2, `--t6, 12px` x2 |
| `knihovna.css` | 18 x2, 13, 22, 24, 14, 11, `1.75rem` | `--t5` x59, `--t6` x45, `--t4` x11, `--t3` x8, `--t2` |
| `kokonut.css` | 0 | `--t6` x18, `--t5` x10, `--t2` x5, `--t4` x4, `--t3` x4 |
| `neu.css` | 14 | 0 |
| `pohyb.css` | 0 | `--t6, 12px` |
| `povel.css` | 0 | `--t6` x5, `--t5` x3, `--t3` |
| `premium.css` | `max(16px, 1em)` | 0 |
| `seo-public.css` | 14 x6, 16 x2, 18, 20, 24 | 0 |
| `surface.css` | 14 x3, 12 x3, 13 x2, 21, 28, 40, 11 | 0 |
| `tabulka.css` | 0 | `--t6` x2 |
| `knihovna.html` | 0 | `--t6` x2, `--t2` |
| `screens/*.html` (24 souborů) | 14 x6, 13 x4, 12 x4, 15 x3, 22 x2, 24, 26, 30, 32, 36, 44, 52, 17, 18, 19, 11 x2, 10 | `--t5` x21, `--t6` x28, `--t4` x6, `--t3` x5, `--t2` x2, `--t1`, `--lg-font-size-sm` x15, `--lg-font-size-md` x4 |

`preview/print.css` má 14 deklarací v `pt` (8 x7, 10 x3, 13 x3, 22) a je to
tisk, ne displej. Laťka pro papír je jiná a HIG to neřeší.

## 3. Kde Papayai odporuje Appli

Tři body. U každého je soubor, řádek a naměřené číslo.

### 3.1 Jediné místo pod Apple laťkou pro iOS

`preview/console.css:231`

```
body.app.plochy .s-nabidka .mod .q-odznak > i.znak {
  min-width:16px; width:auto; height:16px; min-height:16px;
  font-size:10px; line-height:16px; padding:0 3px; }
```

Naměřeno 10 px, 4 výskyty, obrazovka Main menu, hodnoty "1", "3", "3",
"12". Apple laťka pro iOS a iPadOS je **11 pt**
([#Ensuring-legibility](https://developer.apple.com/design/human-interface-guidelines/typography#Ensuring-legibility)).

Apple o odznacích nic jiného nepíše. **HIG to neřeší** na velikosti odznaku
konkrétně, ale obecná věta "Follow the recommended default and minimum text
sizes for each platform" platí na každý text a odznak je text.

Navíc: odznak má `line-height: 16px` při `font-size: 10px`, tedy poměr
1.6. Apple u Caption 1 (12 bodů) dává proklad 16, tedy 1.33. Tady se
proklad koupil výškou políčka, ne sazbou.

### 3.2 Mrtvý kód pod laťkou

`preview/etalon.css:5094`

```
.graf .ref b {
  position: absolute; right: 0; bottom: 2px; font-style: normal;
  font-size: 8.5px; font-weight: 500; letter-spacing: 0.1em;
  text-transform: uppercase; color: var(--ink-3); }
```

Naměřeno 8.5 px, **0 výskytů** ve všech 34 obrazovkách. Selector `.graf .ref`
se v sestaveném `index.html` nevyskytuje ani jednou (`grep -c "class=.ref"`
vrací 0). Laťka pod Apple minimem, ale neviditelná. Není to rozpor
s HIG, protože se nekreslí, ale je to mrtvý kód v souboru, který je jinak
doktrinový.

### 3.3 Hodnota mimo každou stupnici

`preview/knihovna.css:2438` (.q-odkaz) na `<button>` v
`preview/screens/13-nastaveni.html:419`.

Naměřeno 13.3333 px, jeden výskyt, obrazovka Settings, text "Sign in".
Je to výchozí velikost prohlížeče pro `<button>`. Nejde o Apple laťku
(13.3333 je nad 11) ani o doktrínu Papayai (`docs/03-design.md:683` říká
šest velikostí, a tato v žádné není).

### 3.4 Váha mimo jakýkoli systémový řez

Jeden prvek s `font-weight: 900` na Přehledu, `font-weight: 700` na 72
prvcích. Apple dovoluje čtyři zdůrazněné váhy a největší z nich je heavy
([#Specifications](https://developer.apple.com/design/human-interface-guidelines/typography#Specifications)).
Papayai přibalovává Space Grotesk s osou 300 až 700 (`docs/03-design.md:105`),
takže **900 leží mimo i osu písma**. Jeden prvek. Apple laťku na váhu
přibaleného písma nevydává, takže je to poznámka, ne rozpor.

### 3.5 Reakce na 200 procent

Oddíl 2.10. 46 procent textu na Přehledu na stolu se zvětšením nepohne,
29 prvků přeteče a `.stage` je tichě usekne.

Apple k tomu píše dvě věty
([#Supporting-Dynamic-Type](https://developer.apple.com/design/human-interface-guidelines/typography#Supporting-Dynamic-Type)):

> "Make sure your app's layout adapts to all font sizes. Verify that your
> design scales, and that text and glyphs are legible at all font sizes."

> "Keep text truncation to a minimum as font size increases."

a jednu o laťce samotné
([#Vision](https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision)):

> "Ideally, give people the option to enlarge text by at least 200 percent."

Apple nepožaduje, aby text rostl se vším. Požaduje, aby **neuseknul**. Papayai
se dnes neustřihne, ale polovina textu se nezvětší vůbec, takže laťku 200
procent nenaplňuje z hlediska přístupnosti.

## 4. Cílová stupnice

Každé číslo v této tabulce má původ. Tři značky:

- **[A]** citace Apple, odkaz v oddílu 1
- **[M]** naměřeno, metoda z oddílu 0
- **[D]** rozhodnutí, které je volba Papayai a není vynuceno Applí

### 4.1 Základní stupeň, obě šířky

Apple nedělí stupnici podle šířky okna. **HIG to neřeší.** Papayai
nerozděluje taky: `docs/apple-design.md:27-28` to zakazuje výslovně. Jedna
stupnice, dvě šířky.

Proto je tabulka jedna a sloupec "402 x 874" vyplňuje měřený výskyt, ne
cíl.

| stupeň | cíl px | zdroj | váha | proklad px | proklad zdroj | prostrkání | zdroj | dnešní T stupeň, 2. říjnu 2026 | naměřený výskyt na 402, 28. září 2026 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | 34 | **[A]** Large Title 34, Large (default) | 500 | 41 | **[A]** Large Title leading 41 | +0.40 bodu | **[A]** SF Pro tracking 34 = +12/1000 em = +0.40 | **T1 34, hotovo** | 3 |
| T2 | 28 | **[A]** Title 1 28, Large (default) | 500 | 34 | **[A]** Title 1 leading 34 | +0.38 | **[A]** SF Pro tracking 32 = +13/1000 em | **T2 28, hotovo** | 0 |
| T3 | 22 | **[A]** Title 2 22, Large (default) | 500 | 28 | **[A]** Title 2 leading 28 | 0 | **[A]** SF Pro tracking 22 = 0 je blízko, tabulka dává -12/1000 | **T3 22, hotovo** | 7 |
| T4 | 17 | **[A]** Body 17 (také výchozí velikost iOS) | 400 | 22 | **[A]** Body leading 22 | -0.43 | **[A]** SF Pro tracking 17 = -26/1000 em | **T4 17, hotovo** | 21 (20 px) |
| T5 | 13 | **[A]** Footnote 13, Large (default) | 400 | 18 | **[A]** Footnote leading 18 | -0.08 | **[A]** SF Pro tracking 13 = -6/1000 em | **T5 13, hotovo** | 60 |
| T6 | 12 | **[A]** Caption 1 12, Large (default) | 500 | 16 | **[A]** Caption 1 leading 16 | 0 | **[A]** SF Pro tracking 12 = 0 | **T6 12, hotovo** | 357 |

**Opraveno 2. říjnu 2026.** Sloupec "dnešní T stupeň" původně obsahoval
`T1 60`, `T1s 48`, `T2 24`, `T3 20 a T4 16`, `T5 14`, `T6 12`, tedy starou
stupnici, a to je **tatáž chyba potřetí** v tomto plánu, po `1.6` a `2.11`.
Dnešní `preview/etalon.css:304-320` už má přesně hodnoty ze sloupce
"cíl px", takže poslední sloupec se zrušil jako zbytečný a nahradila ho
věta, že cílová stupnice je v repu hotová.

Sloupec "naměřený výskyt na 402" zůstává a je z 28. září 2026. Je to
počet výskytů starých hodnot, ne dnešní, a nadpis mu říká "naměřený
výskyt", ne "dnešní výskyt". Po přepočtu na novou stupnici se nepočítal
znovu a neopravoval jsem ho, protože by to byl odhad.

Sloveso "hotovo" v tabulce znamená jen to, že hodnota v `preview/etalon.css`
sedí s cílem. Neznamená to, že proklady, váhy a prostrkání z této tabulky
byly přepsány, a neznamená to, že brána `kompozice` dnes prochází.

**Šest stupňů, šest velikostí, šest prokladů, šest sad prostrkání.** To je
přesně to, co už hlídá brána `kompozice` pravidlem `pisem` a `prokl`.

Ke každému stupni je přiřazená role podle jmen Apple:

| stupeň | role podle Apple | současné použití v Papayai |
| --- | --- | --- |
| T1 34 | Large Title | hlavní číslo Cash, Přehledu, Zakázek |
| T2 28 | Title 1 | nadpis modulu, nadpis obrazovky v konzoli |
| T3 22 | Title 2 | nadpis podskupiny, hlavní číslo sekce |
| T4 17 | Body | souvislá próza, popisky polí |
| T5 13 | Footnote | řádek seznamu, popisek pod řádkem |
| T6 12 | Caption 1 | odznak, stav, osa grafu, verze |

### 4.2 Co se s prokladem stane při stlačení

Apple dává ke každému stylu jediný proklad v bodech. Papayai dnes drží dvě
drobnosti, které se podle oddílu 1.7 mají zachovat:

- **T5 v řádku seznamu drží 20 bodů**, ne 18. Důvod zapsaný v
  `preview/etalon.css:2007-2014`: řádek se skládá na 44 bodů (12 + 20 + 12)
  a to se z poměru poskládat nedá. **To je [D]**, výslovně registrovaná
  odchylka od Apple prokladu 18, s naměřeným důvodem.
- **T6 v odznaku drží 16 bodů**, ne 12. Důvod: výška odznaku je 16 bodů.
  Registrováno v `preview/console.css:231` jako `line-height: 16px` na
  10 bodech. Po zvednutí písma na 12 bude poměr 1.33, což je přesně Apple
  Caption 1. **[D]**, ale shodné.

### 4.3 Prostrkání

Původní nadpis byl "Prostrkání, které se nemění" a zůstal tak jen pro T4
a T5. Nadpis opraven, protože T6 se 2. říjnu 2026 změnilo, viz níže.

Papayai dnes nepřebírá prostrkání u T4 a T5 a je to záměr
(`docs/03-design.md:697-698`): "MUI ho počítá výhradně pro Roboto a u
cizího písma ho sám vynechává". Cílová stupnice tohle mění, protože
prostrkání do T4 dává Apple sám (-0.43 bodu na 17). **Pokud se na to
nesouhlasí, T4 může mít 0 a je to [D].** Rozdíl je 0.43 bodu na 17, tedy
nepoznatelný. T4 a T5 jsou 2. říjnu 2026 stále bez prostrkání:
`preview/etalon.css:313-317` má u `--t4` jen `-lh` a u `--t5` jen `-lh`,
žádné `-ls`. Tato část oddílu platí dál.

T6 **už 0.08333em nedrží.** Tato věta byla 28. září 2026 pravdivá, dnes
neplatí: `preview/etalon.css:320` je `--t6-ls: 0`, tedy přesně cílová
hodnota, kterou oddíl 4.1 žádal. Největší jednotlivá změna prostrkání
v tomto plánu se udělala.

Z původního odstavce zde zůstává pravdivý důvod, proč cílová nula dává smysl:
T6 je 12 bodů, Caption 1, a Apple v tabulce Tracking values píše nulu.
Nepravdivé už jsou dvě věci: hodnota 0.08333em, kterou T6 držel, a věta
"87 deklarací prostrkání se přepisuje", která byla odhad rozsahu a dnes
se neověřila. Argument `docs/03-design.md:703` o verzálkách zůstává
relevantní, ale jako **[D]** proti hotovému stavu, ne jako otevřená volba.

### 4.4 Váhy

Apple v tabulce Large (default) dává: Regular pro tělo a popisky, Semibold
pro Headline, Bold pro Large Title a Title 1. Cílová stupnice:

| stupeň | cílová váha | zdroj |
| --- | --- | --- |
| T1 34 | 500 | **[D]**, dnes 500, Apple dává Bold pro Large Title |
| T2 28 | 500 | **[D]**, dnes 500 |
| T3 22 | 500 | **[D]**, dnes 500 |
| T4 17 | 400 | **[A]** Body Regular 400 |
| T5 13 | 400 | **[A]** Footnote Regular 400 |
| T6 12 | 500 | **[D]**, dnes 500, Apple dává Regular |

Jediná skutečná změna je **T4 ze 400 na 400**, tedy žádná. Váhy se v cíli
nemění, kromě toho, že 900 zmizí (oddíl 3.4).

Tři váhy 520, 550 a 650 jsou mimo systémové řezy, ale drží Space Grotesk
nad 500, což je záměr identity. **[D].** Apple laťku na to nevydává.

### 4.5 Druhá stupnice `--lg-font-size-*`

Šest hodnot 11, 13, 15, 20, 28, 34 vedle `--t*`. Apple jednu stupnici má.

**Návrh:** sloučit do `--t*`. Hodnoty 13, 15 a 20 se do `--t*` vejdou
(T5 13, mezi T4 a T5, T3 22). Hodnoty 11 a 34 jsou mimo cílovou stupnici.
Hodnota 34 je T1. Hodnota 11 je pod Apple laťkou pro iOS, ale **HIG to
neřeší** pro hmotu; je to hodnota používaná ve 15 deklarácích ve čtyřech
fragmentech obrazovek. Buď se zvedne na 12 (T6), nebo zůstane jako výjimka
psaná jménovitě.

To je největší jednotlivá práce v tomto plánu: 21 deklarací ve čtyřech
fragmentech.

## 5. Které brány se změní

Přehled brán je v `prime/brany.js`. Tady jsou jen ty, kterých se
typografie dotýká, s klíčem, souborem, pravidlem a tím, co by se v něm
změnilo.

**Tenhle oddíl je zadání pro vlastníka. Žádný z těchto souborů se
neměnil.**

### 5.1 `kompozice`

Soubor `preview/kompozice.js`, pravidla v `preview/kompozice.js:391-393`.

| klíč | dnes | dnešní stav | pod Apple |
| --- | --- | --- | --- |
| `pisem` | `<= 6 velikostí písma` na obrazovku | 6, projde 102 ze 102 (`preview/kompozice.js:86`) | drží. Cílová stupnice má šest |
| `prokl` | `<= 6 prokladů` | 9 na Deadlines 402, projde 75 ze 102 (`:87`) | drží. Cílová stupnice má šest prokladů |
| `mimo4` (`r4`) | nula prokladů mimo násobek 4 | 4 na Home 402, projde 0 ze 102 (`:88`) | drží |

Tři věci k tomu:

1. **`pisem` je dnes jediné pravidlo, které projde na všech 102 měřeních.**
   Cílová stupnice to nesmí rozbít. Šest velikostí je přesně to, co tabulka
   v oddílu 4.1 obsahuje.
2. **`prokl` padá na Deadlinks 402 s hodnotou 9.** Měření v oddílu 2.4
   ukazuje na Deadlines 15 různých prokladů na 1440 a 12 na 402. Cílová
   stupnice má šest. Zrušení proměnných prokladů v
   `preview/screens/24-terminy.html` a `preview/design-system.css:75-77`
   (`--lg-line-tight`, `--lg-line-base`, `--lg-line-loose`) by to opravilo.
3. **`mimo4` padá na všech 102 měřeních.** Hodnoty jako 13.2, 16.8, 18.2,
   20.3, 21.7, 22.4, 26.4 leží mimo násobek 4. Vznikají z poměrových
   deklarací (`1.45` krát 14 = 20.3). Cílová stupnice s proklady v bodech
   (22, 34, 28, 18, 16) je všechny na násobku 2, ale ne 4. **`mimo4` by
   po zavedení cílové stupnice dál padl** a je potřeba rozhodnout, zda má
   brána počítat mimo 2, nebo má Apple laťku změnit. Viz O2.

### 5.2 `vzhled`

Soubor `preview/vzhled-test.js`, kontrola na `preview/vzhled-test.js:60-68`.

Dnes kontroluje `--ink-3` proti `--neu-well` a `--neu-top` s podmínkou
`>= 4.5`. Naměřený nejnižší poměr v nejmenším textu je 9.87:1, takže brána
prochází s rezervou.

**Pod Apple se nemění.** Laťka 4.5:1 pro text do 17 bodů je přesně to, co
Apple píše. Kdyby se zvedla velikost T6 z 12 na 12 (nezměna), laťka
zůstává.

Jedna věc, kterou by brána mohla hlídat a dnes nehlídá: Apple píše
"make sure to check the minimum contrast in both light and dark appearances".
`preview/vzhled-test.js:47` obě kůže projíždí, takže to už je pokryté.

### 5.3 `shoda` a `shoda-skeu`

Soubor `preview/shoda.js`, spuštění `preview/shoda.js --prisne` a
`--prisne --skeu`.

Brána porovnává telefon 402 proti stolu 1440 ve třech věcech
(`preview/shoda.js:47-66`): počet součástek, tvar součástky (výška, rádius,
barva) a velikost buňky. **Velikost písma neporovnává.**

Cílová stupnice je na obou šířkách stejná, takže `shoda` se nezmění.
Ale je to jediná brána, která by rozpoznala, že T1 na telefonu a na stolu
mají jinou velikost, kdyby někdo takový rozpor zaváděl. Viz O3.

### 5.4 `accessibility`

Soubor `preview/accessibility-nasucho.cjs`, brána `accessibility`
(`prime/brany.js:75`).

Test na `preview/accessibility-nasucho.cjs:27-32` vyžaduje
`maximum-scale=1` a `user-scalable=no` ve viewport metatag. To je
**proti** tomu, co Apple píše:

> "Ideally, give people the option to enlarge text by at least 200 percent."

Toto je největší rozpor mezi Papayai a Applí v celé typografii a **brána
`accessibility` ho dnes drží.** Viz O1 a krok 6 v oddílu 6.

Důvod, proč to v appce je, je zapsaný: Safari na iPhonu zvětšuje pole při
fokusu pod 16 body (`preview/premium.css:46-49`, `max(16px, 1em)`), a to
by rozbilo rozvržení. Řešení existuje a není to zákaz zoomu, ale to je
práce mimo typografii.

### 5.5 `console-design`

Soubor `preview/console-design-test.js`, brána `console-design`
(`prime/brany.js:143`).

Test na `preview/console-design-test.js:90` tvrdí doslova:

```js
check(m.font === '13px' && m.lineHeight === '20px',
  name + ': desktop navigation type must stay 13/20px');
```

To je **konkrétní tvrzení na konkrétní čísla** pro popisek navigace na
stolu. Hodnota 13 je mimo cílovou stupnici (kde by byl T5 13 s prokladem
18) a 20 je dnešní `--t5-lh`.

**Tvrzení je třeba přepsat.** Buď na `13px/18px` (T5 v cílové stupnici), nebo
na `12px/16px` (T6). Podle toho, kam popisek patří, je to rozhodnutí
vlastníka. Viz krok 5 v oddílu 6.

Tento test zároveň kontroluje `rowHeights.every(height => height >= 44)`, to
je brána dotyku a ta zůstává.

### 5.6 `skeu`

Soubor `preview/skeu-test.js`, brána `skeu` (`prime/brany.js:135`).

Běží na čtyřech šířkách (375, 402, 1440, 1920) a obou kůžích
(`preview/skeu-test.js:12`). **Typografii neměří.** Změna Cílové stupnice
se ho nedotkne, pokud zůstane jednotná.

### 5.7 `ux-states`

Soubor `preview/ux-states-test.js`, brána `ux-states`
(`prime/brany.js:144`).

**Typografii neměří.** Testuje IME, práci s paletou příkazů a stavy
ovladačů. Změna Cílové stupnice se ho nedotkne.

### 5.8 `premium`

Soubor `preview/premium-nasucho.js`. Na `preview/premium-nasucho.js:64`
tvrdí:

```js
assert.match(surface.family, /Space Grotesk|SF Pro|system-ui/i);
```

Tři rodiny v tomto regexpu, žádná laťka. **Nemění se.**

### 5.8b `check`

Soubor `preview/check.js`. Na `preview/check.js:1077` a `:1407` čte
`parseFloat(getComputedStyle(el).fontSize)` pro laťku 24 bodů
(`preview/check.js:1041-1075`) a pro sběr textových políček. Kdyby T1
kleslo ze 60 na 34, laťka 24 bodů by nadále platila a text nad 24 body by
se do laťky nedostal. **Laťka 24 bodů je o krok níž než nové T1 34, to je
správně.** Nemění se.

### 5.9 Souhrn

| brána | soubor | pravidlo | pod Apple |
| --- | --- | --- | --- |
| `kompozice` | `preview/kompozice.js:391` | `pisem <= 6` | drží, cíl je 6 |
| `kompozice` | `preview/kompozice.js:392` | `prokl <= 6` | drží po sloučení stupnic |
| `kompozice` | `preview/kompozice.js:393` | `mimo4` nula mimo násobek 4 | padá i po cílové stupnici, viz O2 |
| `vzhled` | `preview/vzhled-test.js:60-68` | kontrast `--ink-3 >= 4.5` | drží, laťka Apple je 4.5 |
| `shoda`, `shoda-skeu` | `preview/shoda.js` | tvar součástky, počet | nemění se, písmo se neporovnává |
| `accessibility` | `preview/accessibility-nasucho.cjs:27-32` | `user-scalable=no` | **odporuje Appli**, viz O1 |
| `console-design` | `preview/console-design-test.js:90` | `13px/20px` | **číslo mimo cíl**, přepsat |
| `skeu` | `preview/skeu-test.js` | žádná typografická | nemění se |
| `ux-states` | `preview/ux-states-test.js` | žádná typografická | nemění se |
| `premium` | `preview/premium-nasucho.js:64` | rodina písma | nemění se |
| `check` | `preview/check.js:1077` | laťka 24 bodů | drží, T1 34 je nad ní |

## 6. Ordered kroky, od nejmenšího

Každý krok je samostatně dodatelný a má bránu, která ho dokazuje. Pořadí
je od nejmenšího.

### Krok 1. Zvednout odznak z 10 na 12 bodů

Soubor `preview/console.css:231`. `font-size: 10px` na
`.q-odznak > i.znak` změnit na `var(--t6)`, to je 12 bodů.

Proč: [A] laťka 11 pt pro iOS a iPadOS.

Brána: `node prime/brany.js kompozice`. Velikost 10 bodů zmizí,
objektivně to uvidí i `preview/grafy-test.js`.

Rozsah: jedna deklarace. Žádný layout se nepohne, odznak má pevnou výšku
16 bodů (`height: 16px` na stejném řádku), proklad 16 bodů zůstává a
poměr se z 1.6 zmenší na 1.33, což je přesně Apple Caption 1.

### Krok 2. Smazat mrtvý kód pod laťkou

Soubor `preview/etalon.css:5089-5098`, blok `.graf .ref b`.

Proč: 8.5 bodu je 2.5 pod Apple laťkou a selector se nikdy nekreslí
(naměřeno 0 výskytů ve 34 obrazovkách, `grep -c "class=.ref" index.html`
vrací 0).

Brána: `node prime/brany.js kompozice`. Výsledek je stejný, protože
nekreslí se teď.

Rozsah: deset řádků CSS. Žádný layout.

### Krok 3. Dát tlačítku `.q-odkaz` velikost

Soubor `preview/knihovna.css:2438`. Přidat `font: inherit;` (nebo
`font-size: inherit; font-family: inherit;`) do `.q-odkaz`.

Proč: dnes 13.3333 bodu z výchozího stavu prohlížeče pro `<button>`
(naměřeno na Settings, tlačítko "Sign in"). Hodnota je mimo Apple laťku,
mimo `docs/03-design.md:683` a mimo každou naši stupnici.

Brána: `node prime/brany.js shoda` (tvar součástky, výška prvku),
`node prime/brany.js console-design`.

Rozsah: jedna vlastnost. Tlačítko získá 14 bodů, což je dnešní T5.

### Krok 4. Zvýšit práh laťky textu na 11 bodů v `check.js`

Soubor `preview/check.js`. Přidat kontrolu, že žádný viditelný textový uzel
nemá `fontSize` pod 11 bodů.

Proč: [A] "Follow the recommended default and minimum text sizes for each
platform". Dnes `preview/check.js` laťku velikosti textu nemá, má laťku
24 bodů na tuš.

Brána: `node prime/brany.js check`. Po kroku 1 a 2 projde. Před nimi
padne, což je požadované chování.

Rozsah: jedna kontrola. Nic nemění v layoutu.

### Krok 5. Přepsat tvrzení v `console-design`

Soubor `preview/console-design-test.js:90`. Změnit
`m.font === '13px' && m.lineHeight === '20px'` na hodnoty cílové stupnice
pro popisek navigace.

Proč: [A] Footnote 13 s prokladem 18 nebo Caption 1 12 s prokladem 16.
Dnešní 20 bodů prokladu je z T5 staré stupnice a je to tvrzení na
konkrétní číslo, které by jakákoli změna stupnice rozbila.

Brána: `node prime/brany.js console-design`.

Rozsah: jedna věta v testu.

### Krok 6. Rozhodnout o 200 procentech

Soubory `preview/accessibility-nasucho.cjs:27-32` a
`preview/build.py:1553` (viewport metatag).

Proč: [A] "Ideally, give people the option to enlarge text by at least
200 percent." Dnes `user-scalable=no` tuto možnost vypíná a brána
`accessibility` to drží.

Brána: `node prime/brany.js accessibility`. Po zrušení zákazu je třeba
bránu přepsat, jinak padne.

Rozsah: **největší v tomto plánu.** Týká se Safari focus zoomu na polích,
`preview/premium.css:46-49`, a přetékání z oddílu 2.10. Viz O1. **Tento
krok je návrh, ne provedení, a patří do samostatného rozhodnutí vlastníka.**

### Krok 7. Změnit tokeny `--t1` až `--t6`

Soubor `preview/etalon.css:310-328`.

Proč: tabulka v oddílu 4.1, každé číslo s odkazem na Apple Large
(default).

Brána: `node prime/brany.js kompozice`, `node prime/brany.js shoda`,
`node prime/brany.js stul`, `node prime/brany.js mezery`, `node prime/brany.js check`.

Rozsah: **největší.** Změna T1 ze 60 na 34 a T4 ze 16 na 17 se dotkne
výšek ploch, výšek řádků tabulek a všech 34 obrazovek. Tohle není
samostatně dodatelný krok, je to vlna. Viz O4.

### Krok 8. Zavřít `--lg-font-size-*` do `--t*`

Soubory `preview/design-system.css:69-74` a čtyři fragmenty obrazovek
(`screens/24-terminy.html`, `screens/26-radar.html`,
`screens/33-pripojeni.html`, `screens/37-kalendar.html`).

Proč: Apple má jednu stupnici. Dvě stupnice vedle sebe znamenají, že
hodnota 13 znamená v jedné rodině T5 a ve druhé `--lg-font-size-sm`,
a že nikdo neví, která platí.

Brána: `node prime/brany.js kompozice` (pravidlo `prokl`, dnes padá),
`node prime/brany.js skeu`.

Rozsah: 21 deklarací ve čtyřech souborech.

### Krok 9. Zavřít prostrkání

Soubor `preview/etalon.css:328` (`--t6-ls`) a 87 deklarací
`letter-spacing` ve 24 hodnotách.

Proč: [A] SF Pro tracking 12 = 0. Původních 0.08333em bylo šestkrát víc,
2. říjnu 2026 je v `preview/etalon.css:320` nula. Krok 9 se udělal.
Viz 4.3.

Brána: `node prime/brany.js shoda` (prostrkání je jedno ze tří porovnávaných
polí na `preview/shoda.js:47-66`), `node prime/brany.js stul`.

Rozsah: stovky pravidel, ale každé je jedna vlastnost.

### Krok 10. Změnit deklarace v pixelech na tokeny

Soubory `preview/console.css`, `preview/crm-console.css`,
`preview/surface.css`, `preview/chart-design.css`,
`preview/seo-public.css`, `preview/neu.css` a fragmenty obrazovek.
147 deklarací v pixelech mimo `print.css`.

Proč: [A] "Make sure your app's layout adapts to all font sizes." Dnes
46 procent textu na Přehledu nereaguje na zvětšení kořene (naměřeno,
oddíl 2.10) a 29 prvků přeteče a je tichě useknuto.

Brána: `node prime/brany.js kompozice`, `node prime/brany.js check`,
`node prime/brany.js grafy`.

Rozsah: 147 deklarací ve 11 souborech. Největší kus práce, nejmenší
viditelný efekt do dne, když se k tomu přidá krok 6.

**PROVEDENO 2. říjnu 2026, ZMĚŇTE ČÍSLA.** Číslo 147 je planový odhad
z 28. září a dnešnímu stavu neodpovídá, a to dvěma způsoby:

1. **147 je deklarací ve všech jedenácti souborech, ne ve fragmentech
   obrazovek.** V `preview/screens/*.html` je dnes **26** deklarací
   `font-size` v pixelech. Změřeno dnes, ne odhad.
2. **Počet ve zbytku `preview/` je dnes 87 pixelových deklarací**, ne 147.
   Rozdíl vznikl tím, že od 28. září byly části těch deklarací přepsány,
   a dále tím, že tabulka v oddílu 2.11 sama nedává 147: její řádky
   sečti a vyjde **139**. Číslo 147 tedy v plánu nesouhlasí samo se sebou,
   dvakrát.

Z 26 ve fragmentech obrazovek **odpovídá hodnotě tokenu 15**, tedy
přepsat se dalo přímo. Z těch patnácti **byly přepsány čtyři**:
`09-kasa.html:800` a `28-scenarios.html:92` (13 px na `--t5`),
`34-prihlaseni.html:134` (12 px na `--t6`),
`37-kalendar.html:218` (11 px na `--lg-font-size-xs`, tedy skleněnou
stupnici, protože ten soubor mluví skleněně).

**Jedenáct z těch patnácti zůstalo záměrně, to je vědomá volba, ne
nedodělaná práce:**

- **osm v `36-prehled.html`** (22 px dvakrát, 15 px třikrát, 12 px
  třikrát). Obrazovka má vlastní souvislý žebříň 44 > 24 > 22 > 16 > 15
  > 14 > 12 a nulové použití `--t*`; mluví jen `--neu-*`. Přepsat jen ty
  čtyři, co číselně sedí, by zbytek žebře nechalo v pixelech a dvě cizí
  stupnice přilepilo na třetí místní. Navíc by 22 řízené `--t3` přestalo
  být v poměru s 24, které zůstalo 24.
- **jeden v `09-kasa.html:120`** (22 px, `.flaps.uzke .flap`). Přesně
  sedí na `--t3`, ale je to šířka dráhy jedné číslice, viz oddíl 2.12.
- **jeden v `13-nastaveni.html:312`** (11 px, `.cesta .stav`). Číselně sedí
  na `--lg-font-size-xs`, ale to je skleněná stupnice a Nastavení je
  etalonová obrazovka. Komentář v souboru říká "o bod menší než popisek
  pod polem", tedy 11 je vztah k T6, ne krok stupnice. Nasadit skleněný
  token je přesně ta chyba aliasu, která byla 2. říjnu vrácena.
- **jeden v `32-github.html:343`** (17 px, popisky měsíců v SVG). Viz 2.12.

**Jedenáct zbývajících deklarací žádnému tokenu neodpovídá** a jsou
hodnoty **26, 19, 24, 44, 16 a 14 šestkrát**. Z toho dvě (26 a 19 v
`09-kasa.html:118,122`) jsou rozměr prvku, devět je velikost písma. Viz 2.12.

**Co krok 10 nesplnil a nesplnil splnit nemůže: `shoda` nemá schopnost
ověřit, že přepsání na tokeny nic nesrazilo.** Záměrná zkouška, zlomit
`09-kasa.html:800` na 14 px, přebuildit a pustit `shoda`, skončila kódem 0,
tedy zelená. Důvody jsou dva a oba jsou v `preview/shoda.js`: brána měří
jen šest druhů součástek (`:306-316`) a `.cash-date` je holý `<span>`
uvnitř `.cash-header`, na žádný z nich nesedí; a brána porovnává telefon
proti stolu, takže změna stejná na obou šířkách se z obou stran odečte.
**Pro krok 10 je `shoda` špatná brána a na 2.13 je nesmí používat.**

Brány pustené 2. říjnu na této změně: `python3 preview/build.py` kód 0,
`node prime/brany.js check` kód 0, `node prime/brany.js shoda` kód 0,
`node prime/brany.js prazdno` kód 0.

## 7. Rizika a otevřené otázky

### O1. Dynamic Type na webu

**Otázka.** Apple specifikuje Dynamic Type jako systémovou funkci
zařízení. Papayai je PWA. Jak se webová appka k tomu vztahuje?

Co je známé:

- Apple to neřeší. Žádná věta na stránce Typography neříká, co dělat
  s webem. **HIG to neřeší.**
- Jediné číselné laťky, které Apple vydává, jsou dvě: **11 bodů minimum**
  a **200 procent zvětšení**. Obě jsou doslovné.
- Papayai má obě potlačené. Minimum porušuje na jednom místě
  (`preview/console.css:231`, 10 bodů). Zvětšení vypíná
  `user-scalable=no` v `preview/build.py:1553`, který brána `accessibility`
  vyžaduje na `preview/accessibility-nasucho.cjs:30`.
- Dnes se zvětšení projeví jen částečně: 46 procent textu na Přehledu na
  stolu se nepohne, protože 147 z 506 deklarací `font-size` je v pixelech
  (oddíl 2.10).

Tři možnosti, které se dají obhájit:

| varianta | co udělá | co stojí |
| --- | --- | --- |
| A. Vlastní ovladač velikosti textu v Nastavení, 100 až 200 procent, zapsaný do `localStorage` | Papayai si Dynamic Type udělá sám, přesně jak Apple píše "Your interface can support font size enlargement either through custom UI, or by adopting Dynamic Type" | 147 deklarací musí být v `rem` nebo v proměnné, jinak zvětšení nepracuje. Nový stav v `preview/data.js`, nový ovladač v `preview/screens/13-nastaveni.html`, brána |
| B. Vrátit `user-scalable` a maximum-scale do viewportu | Prohlížeč udělá zvětšení sám, jak na každém webu | Safari na iPhonu zvětší pole pod 16 body při fokusu a rozbije rozvržení. `preview/premium.css:46-49` to dnes potlačuje maximem 16 bodů, což by se muselo řešit jinak |
| C. Nechat to tak a zapsat to jako vědomou odchylku | Nejméně práce | Papayai nesplňuje jedinou číselnou laťku zvětšení, kterou Apple vydává |

**Doporučení: A.** Je to varianta, kterou Apple sama popisuje jako možnou
("either through custom UI"), dává kontrolu nad tím, co se zvětšuje, a
nevyžaduje zápas s Safari. Ale je to rozhodnutí vlastníka a stojí za
zápisem do `tasks/todo.md`.

Rozsah varianty A, aby nebylo podceněno: deklarace `font-size` v `rem` ve
všech 147 pixelizovaných místech, token `--t*` na kořeni místo hodnot
v `etalon.css:310-328`, přepočet 34 obrazovek, oprava přetékání z
oddílu 2.10 a nová brána, která zvětšení ověří. To je vlna velikosti kroku 7.

### O2. Proklady mimo násobek čtyř

`preview/kompozice.js:393` má pravidlo `mimo4`, nula prokladů mimo násobek
4. Dnes padá na všech 102 měřeních (naměřeno 4 na Home 402).

Cílová stupnice má proklady 41, 34, 28, 22, 18, 16. **Ani jeden není
násobek 4** kromě 16 a 28. Apple sám je v této laťce neslučitelný:
Body 17 má proklad 22.

Tři možnosti:

- změnit laťku na násobek 2: to je změna pravidla bez Apple podkladu,
- změnit laťku na absolutní hodnoty Apple prokladů: to je změna, která by
  laťku udělala křehkou,
- nechat `mimo4` padat a přiznat, že pravidlo je naše, ne Applina.

**Třetí je nejpoctivější.** Apple o násobcích neříší nic. **HIG to
neřeší.** Pokud se vlastník rozhodne jinak, musí se to zapsat jako odchylka
do `docs/apple-design.md`.

### O3. Zda `shoda` má porovnávat velikost písma

`preview/shoda.js` porovnává telefon proti stolu ve třech věcech
(`preview/shoda.js:47-66`), velikost písma mezi nimi není.

Cílová stupnice je na obou šířkách stejná, takže dnes je to v pořádku. Ale
`preview/console-design-test.js:90` tvrdí `13px` na stolu a
`preview/surface.css:340` dává `11px` na telefonu pro `.slot .nm`. **To je
dnes rozpor v rámci jedné součástky mezi dvěma zařízeními**, a `shoda` ho
nemůže vidět, protože jde o jiný prvek (`.slot .nm` na telefonu je spodní
lišta, na stolu `.bok-p .nm` v panelu).

Otázka: má `shoda` začít porovnávat `fontSize` u popisku součástky?
Podle Apple **HIG to neřeší**, protože Dynamic Type na různých zařízeních
dává různé výsledky záměrně. Podle `docs/apple-design.md:27-28` ano, protože
telefon a stůl mají používat tutéž součástku.

### O4. Kdy je T1 34 moc malé pro hlavní číslo

T1 dnes 60 bodů na Jobs, Deadlines a Capture, 52 na Přehledu, 40 na Cash.
T1 34 podle Apple Large Title.

Risk: hlavní číslo Cash je odtok a stav, ne zpráva. Při 34 bodech na 402
bodech šířky zůstane `Burn 94,982 Kč a month` jednořádkový, ale
`-1,079,784 Kč` v Runway přestane být čitelný na dálku. Apple to má
vyřešené tím, že Large Title v Dynamic Type zůstává 34 i na velikých
zařízeních, ale iPadOS má Title 1 28 a macOS jiné styly.

Otázka: má být hlavní číslo výjimkou mimo Apple laťku (jako dnes), nebo se
řídí stupnicí? Apple výjimku nepopisuje. **HIG to neřeší.** Vlastník to musí
rozhodnout podle toho, k čemu čísla na obrazovce slouží.

### O5. Prostrkání T6

`--t6-ls: 0.08333em` na 12 bodech dávalo +1 bod rozestupu na písmenu.
Apple pro Caption 1 píše nulu. T6 je jediný stupeň s verzálkami
(`docs/03-design.md:703`) a verzálky s rozestupem jsou běžná praxe.

**Odpověď 2. říjnu 2026: prostrkání bylo zrušeno, proti tomuto zápisu.**
Dnes `preview/etalon.css:320` je `--t6-ls: 0`. Rozhodla hodnota v repu,
ne argument o verzálkách. Viz `4.3`.

Z toho, co tady bylo, zůstává platit počet: T6 nese 357 prvků na telefonu
a 419 na stolu, je to nejpoužívanější stupeň v appce, a proto se prostrkání
zpravovalo nejcitlivěji. Risk "při zrušení prostrkání se odznak a stav
zmenší o 1 bod na znak" se jako přijatelný vyhodnotil. Počty prvků jsou
z 28. září 2026 a nepočítaly se znovu.

Otázka, která tedy zůstává otevřená, není "zrušit, nebo ponechat". Je to,
jestli T6 opravdu potřebuje verzálky, nebo jestli `docs/03-design.md:703`
potřebuje dnes jinou věc, protože jediný stupeň s verzálkami ztratil rozestup.

### O6. Vazba na `docs/apple-design.md`

`docs/apple-design.md:44` má řádek:

```
| SF Pro a 17 bodů pro body | Space Grotesk a T4 16 bodů | Pevná typografie a shoda zařízení z docs/03-design.md |
```

Cílová stupnice posouvá T4 z 16 na 17, což je přesně hodnota, kterou Apple
uvádí jako výchozí velikost pro tělo na iOS. **Tento řádek se po realizaci
změní** a musí se změnit současně, jinak bude `docs/apple-design.md` lhát.

Podobně `docs/03-design.md:687-695` má tabulku sedmi stupňů, která se po
kroku 7 změní na šest. Oba dokumenty jsou mimo rozsah tohoto plánu, ale
**musí se aktualizovat ve stejném kroku**, jinak budou popírat bránu.

### O7. Rychlost měření a jeho opakovatelnost

Měření v tomto dokumentu je jednorázové, ruční, nad sestavením
`index.html` z 28. září. Zkušební data pocházejí z `vyrobData()` a zmizí s
oknem, jak je v `CLAUDE.md` zapsáno.

Otázka: má `preview/kompozice.js` převzít měření typografie jako
pravidlo, stejně jako už měří `pisem` a `prokl`? Dnes je `pisem` jediné
pravidlo, které projde na všech 102 měřeních, ale **nemá dolní mez na
velikosti písma**, jen horní strop na jejich počet. Brána, která by hlídala
"žádný text pod 11 body", by Apple laťku vyjádřila přímo a běžela by
automaticky.

To je krok 4 v oddílu 6, zapsaný jako návrh.

## 8. Souhrn pro vlastníka

Pět věcí, které z toho zůstávají:

1. **Jedno místo pod Apple laťkou.** `preview/console.css:231`, odznak
   počtu v Main menu, 10 bodů proti 11. Jeden řádek CSS, jedna brána.
2. **Kontrast je v pořádku.** Nejnižší naměřený poměr nejmenšího textu je
   9.87:1 proti laťce 4.5:1, s rezervou 2.2 násobku. Apple v oddílu 1.4
   potvrzuje současný stav, měnit ho není proč.
3. **197 ze 2027 textových uzlů na stolu je na 12, 13 nebo 14 bodech.**
   Apple pro tuto velikost dává 11 až 17 bodů s jedním stylem na každou.
   Papayai má sedm stupňů, dvě rodiny tokenů a 22 různých velikostí.
4. **Polovina textu se nezvětší.** 46 procent prvků na Přehledu na stolu
   nereaguje na 200 procent, protože je zapsaných v pixelech. 29 prvků
   přeteče a `.stage` je tichě usekne. Apple k tomu má dvě věty a jednu
   laťku, 200 procent, kterou dnes blokuje `user-scalable=no`.
5. **Tři z pěti rozhodnutí jsou vlastníkovi, ne mně.** Zda připustit
   výjimku pro hlavní číslo (O4), zda ponechat prostrkání T6 (O5) a zda
   změnit pravidlo `mimo4`, které padá i po cílové stupnici (O2). Apple
   ani jednu z nich neřeší.
