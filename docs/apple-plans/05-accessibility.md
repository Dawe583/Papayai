# 05 Přístupnost podle Apple

Plán, ne změna. Žádný soubor v `preview/`, `docs/` ani `prime/` nebyl měněn,
`python3 preview/build.py` nebyl puštěn, žádná větev se neprepínala a žádný
commit nevznikl. Všechna čísla, která nejsou citace, jsou naměřená 28. září
2026 přes Playwright (lokální závislost v kořeni repozitáře) nad sestaveným
`index.html` z kořene repozitáře, 402 x 874, `deviceScaleFactor` 2, obě kůže
(`skin-den`, `skin-noc`) a obě varianty povrchu (`plochy` bez skla, `plochy`
plus `liquid`). Měřicí skripty ležely v `/tmp`, v repozitáři není nic.

> Každé číslo v tomhle plánu je z 28. září 2026, když je uvedeno bez jiného data. Opravy po tomto dni mají své vlastní datum a zůstávají ve větě vedle staršího údaje, aby šlo poznat, kde se plán rozešel s kódem. Když se měří znovu, je zapiš nové číslo s novým datem a staré nech být.

Jedna výjimka z `skill://papayai-pomlcky`: citace z Apple jsou slovo od slova
a obsahují vlastní pomlčky, včetně U+2014. Vlastní text tohoto dokumentu je bez
nich. `python3 preview/_pomlcky.py docs/apple-plans/05-accessibility.md` proto
vypíše nálezy pouze na řádcích, které jsou citace.

## 0 Zdroj citací a jak se v něm hledá

Apple má stránky jako JavaScript aplikaci, takže prostý HTML je prázdný.
Obsah je v JSON:

- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json` (85 010 bajtů)
- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json`
- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/color.json` (182 037 bajtů)
- `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json` (281 141 bajtů)

Text je v `primaryContentSections[0].content[]`, každý uzel má `type` a
nadpíslí mají `anchor`. Odkaz na odstavec je
`https://developer.apple.com/design/human-interface-guidelines/<stranka>#<anchor>`.

Rozsah textové části `accessibility.json` měří 15 951 znaků. Nadpíslů je
dvanáct: `Vision`, `Hearing`, `Mobility`, `Speech`, `Cognitive`,
`Platform-considerations`, `visionOS`, `Resources`, `Related`,
`Developer-documentation`, `Videos`, `Change-log`. Čtyři kvality úvodu
nejsou nadpísly, nemají anchor a sedí v prvním odstavci před `#Vision`.

Tři věci, které je potřeba vědět dřív, než se začne citovat:

1. **Slova Understandable na stránce není.** Úvod vyjmenovává tři kvality,
   Intuitive, Perceivable a Adaptable, a hned přechází na `As you design your
   app, audit the accessibility of your interface`. Hledání `Understandable`
   přes celý `accessibility.json` vrací nula výskytů. Papayai tedy nemůže
   citovat čtvrtou kvalitu, protože ji Apple na téhle stránce nemá. Kde se
   v repu objevuje, je třeba hledat jinde: **HIG to neřeší**.
2. **HIG nepojmenovává čtyři CSS dotazy.** HIG jmenuje systémová nastavení
   (Reduce Motion, Increase Contrast, snížená průhlednost, Bold Text) a mluví
   o barvosleposti, ale nevypisuje seznam `@media` pravidel. Mapování na
   `prefers-reduced-motion`, `prefers-reduced-transparency`,
   `prefers-contrast` a `forced-colors` je Papayaino rozhodnutí, ne citace.
   Je vyznačeno níže jako takové.
3. **Číselné hodnoty systémových barev v `color.json` chybějí.** Tabulka v
   `Specifications#System-colors` má buňky jako obrázky
   (`colors-unified-red-light.png`), ne jako text. Když je potřeba číslo
   systémové barvy, platí: **HIG to neřeší**.

## 1 Pravidla Apple, citovaná

### 1.1 Čtyři kvality, tři existují

`accessibility`, úvod před `#Vision`, bez anchoru:

> An accessible interface is: Intuitive.

> Your interface uses familiar and consistent interactions that make tasks
> straightforward to perform.

> Perceivable.

> Your interface doesn't rely on any single method to convey information.
> People can access and interact with your content, whether they use sight,
> hearing, speech, or touch.

> Adaptable.

> Your interface adapts to how people want to use their device, whether by
> supporting system accessibility features or letting people personalize
> settings.

Čtvrtá kvalita Understandable v textu stránky není. Viz bod 0.1.

### 1.2 Větší písmo, `#Vision`

`https://developer.apple.com/design/human-interface-guidelines/accessibility#Vision`

> Support larger text sizes. Make sure people can adjust the size of your text
> or icons to make them more legible, visible, and comfortable to read.
> Ideally, give people the option to enlarge text by at least 200 percent (or
> 140 percent in watchOS apps). Your interface can support font size
> enlargement either through custom UI, or by adopting Dynamic Type.

`accessibility#Vision`:

> Use recommended defaults for custom type sizes. Each platform has different
> default and minimum sizes for system-defined type styles to promote
> readability. If you're using custom type styles, follow the recommended
> defaults. Platform Default size Minimum size iOS, iPadOS 17 pt 11 pt macOS
> 13 pt 10 pt tvOS 29 pt 23 pt visionOS 17 pt 12 pt watchOS 16 pt 12 pt

`accessibility#Vision`:

> Bear in mind that font weight can also impact how easy text is to read. If
> you're using a custom font with a thin weight, aim for larger than the
> recommended sizes to increase legibility. Thicker weights are easier to read
> for smaller font sizes. Consider increasing the font size when using a thin
> weight.

### 1.3 Kontrast, `#Vision`

`accessibility#Vision`:

> Strive to meet color contrast minimum standards. To ensure all information in
> your app is legible, it's important that there's enough contrast between
> foreground text and icons and background colors. Two popular standards of
> measure for color contrast are the and the Accessible Perceptual Contrast
> Algorithm (APCA). Use standard contrast calculators to ensure your UI meets
> acceptable levels. uses the following values from WCAG Level AA as guidance
> in determining whether your app's colors have an acceptable contrast. Text
> size Text weight Minimum contrast ratio Up to 17 pts All 4.5:1 18 pts All 3:1
> All Bold 3:1

Laťka je dvouřádková a v citaci se ztrácí sloupec: **do 17 pt všechny váhy
4,5:1, od 18 pt všechny váhy 3:1, tučně 3:1 v libovolné velikosti**. Papayai
tedy nemůže použít 3:1 pro drobný text, i kdyby byl tučný. Repo má vlastní
laťku 4,5:1 bez výjimky (`preview/check.js:1911`, `preview/check.js:2123`),
ta je přísnější, a to je v pořádku.

`accessibility#Vision`:

> If your app doesn't provide this minimum contrast by default, ensure it at
> least provides a higher contrast color scheme when the system setting
> Increase Contrast is turned on.

> If your app supports , make sure you check the minimum contrast in both light
> and dark appearances.

Druhá věta má v JSON vyhozené jméno odkazu, reference uzel nemá text. Cituje
se, jak je.

`accessibility#Vision`:

> Prefer system-defined colors. These colors have their own accessible variants
> that automatically adapt when people adjust their color preferences, such as
> enabling Increase Contrast or toggling between the light and dark
> appearances.

### 1.4 Víc než barva, `#Vision`

`accessibility#Vision`:

> Convey information with more than color alone. Some people have trouble
> differentiating between certain colors and shades. For example, people who
> are color blind may have particular difficulty with pairings such as red-green
> and blue-orange. Offer visual indicators, like distinct shapes or icons, in
> addition to color to help people perceive differences in function and changes
> in state.

> Consider allowing people to customize color schemes such as chart colors or
> game characters so they can personalize your interface in a way that's
> comfortable for them.

`color#Inclusive-color`, totéž pravidlo z druhé strany:

> Avoid relying solely on color to differentiate between objects, indicate
> interactivity, or communicate essential information. When you use color to
> convey information, be sure to provide the same information in alternative
> ways so people with color blindness or other visual disabilities can
> understand it. For example, you can use text labels or glyph shapes to
> identify objects or states.

### 1.5 VoiceOver, `#Vision`

`accessibility#Vision`:

> Describe your app's interface and content for VoiceOver. VoiceOver is a screen
> reader that lets people experience your app's interface without needing to
> see the screen.

### 1.6 Hmatika a zvuk, `#Hearing`

`accessibility#Hearing`:

> Use haptics in addition to audio cues. If your interface conveys information
> through audio cues, such as a success chime, error sound, or game feedback,
> consider pairing that sound with matching haptics for people who can't
> perceive the audio or have their audio turned off.

> Augment audio cues with visual cues. This is especially important for games
> and spatial apps where important content might be taking place off screen.
> When using audio to guide people towards a specific action, also add in visual
> indicators that point to where you want people to interact.

### 1.7 Velikost a rozestupy ovladačů, `#Mobility`

`accessibility#Mobility`:

> Offer sufficiently sized controls. Controls that are too small are hard for
> many people to interact with and select. Strive to meet the recommended
> minimum control size for each platform to ensure controls and menus are
> comfortable for all when tapping and clicking. Platform Default control size
> Minimum control size iOS, iPadOS 44x44 pt 28x28 pt macOS 28x28 pt 20x20 pt
> tvOS 66x66 pt 56x56 pt visionOS 60x60 pt 28x28 pt watchOS 44x44 pt 28x28 pt

Dvě laťky, ne jedna: **výchozí 44 x 44 pt a minimum 28 x 28 pt**. Repo má
jedinou, 44 px (`docs/apple-design.md:21-22`,
`preview/control-states-test.js:38`). Minimum 28 x 28 v repu nikdo neměří.

`accessibility#Mobility`:

> Consider spacing between controls as important as size. Include enough padding
> between elements to reduce the chance that someone taps the wrong control. In
> general, it works well to add about 12 points of padding around elements that
> include a bezel. For elements without a bezel, about 24 points of padding
> works well around the element's visible edges.

`accessibility#Mobility`:

> Support simple gestures for common interactions. For many people, with or
> without disabilities, complex gestures can be challenging. For interactions
> people do frequently in your app or game, use the simplest gesture possible,
> avoid custom multifinger and multihand gestures, so repetitive actions are
> both comfortable and easy to remember.

> Offer alternatives to gestures. Make sure your UI's core functionality is
> accessible through more than one type of physical interaction. Gestures can
> be less comfortable for people who have limited dexterity, so offer onscreen
> ways to achieve the same outcome. For example, if you use a swipe gesture to
> dismiss a view, also make a button available so people can tap or use an
> assistive device.

Poslední odstavec má v JSON dvojtečku s popisky obrázků (Edit and tap to
delete, Swipe to delete), které se do textu nedostaly. Cituje se věta, ne
popisky.

### 1.8 Hlas, klávesnice, `#Mobility` a `#Speech`

`accessibility#Mobility`:

> Let people use Voice Control to give guidance and enter information verbally.

`accessibility#Speech`:

> Let people use the keyboard alone to navigate and interact with your app.
> People can turn on Full Keyboard Access to navigate apps using their physical
> keyboard. The system also defines accessibility keyboard shortcuts and a wide
> range of other that many people use all the time. Avoid overriding
> system-defined keyboard shortcuts and evaluate your app to ensure it works
> well with Full Keyboard Access.

### 1.9 Časové skrytí a pohyb, `#Cognitive`

`accessibility#Cognitive`:

> Minimize use of time-boxed interface elements. Views and controls that
> auto-dismiss on a timer can be problematic for people who need longer to
> process information, and for people who use assistive technologies that
> require more time to traverse the interface. Prefer dismissing views with an
> explicit action.

`accessibility#Cognitive`:

> Be cautious with fast-moving and blinking animations. When you use these
> effects in excess, it can be distracting, cause dizziness, and in some cases
> even result in epileptic episodes. People who are prone to these effects can
> turn on the Reduce Motion accessibility setting. When this setting is active,
> ensure your app or game responds by reducing automatic and repetitive
> animations, including zooming, scaling, and peripheral motion.

> Other best practices for reducing motion include: Tightening animation springs
> to reduce bounce effects Tracking animations directly with people's gestures
> Avoiding animating depth changes in z-axis layers Replacing transitions in
> x-, y-, and z-axes with fades to avoid motion Avoiding animating into and out
> of blurs

`accessibility#Cognitive`:

> Optimize your app's UI for Assistive Access. Assistive Access is an
> accessibility feature in iOS and iPadOS that allows people with cognitive
> disabilities to use a streamlined version of your app. Assistive Access sets
> a default layout and control presentation for apps that reduces cognitive
> load.

### 1.10 Materiál a přístupnost, `#Liquid-Glass`

`https://developer.apple.com/design/human-interface-guidelines/materials#Liquid-Glass`

> The appearance of these variants can differ in response to certain system
> settings, like if people choose a preferred look for Liquid Glass in their
> device's settings, or turn on accessibility settings that reduce transparency
> or increase contrast in the interface.

Tohle je věta, která celý plán pohání. Sklo není jen estetická vrstva, je to
materiál, jehož podoba je navázaná na přístupnostní nastavení.

`materials#Liquid-Glass`:

> The regular variant blurs and adjusts the luminosity of background content to
> maintain legibility of text and other foreground elements.

> Use the regular variant when background content might create legibility
> issues, or when components have a significant amount of text, such as alerts,
> sidebars, or popovers.

`materials#Liquid-Glass`:

> For optimal contrast and legibility, determine whether to add a dimming layer
> behind components with clear Liquid Glass: If the underlying content is bright,
> consider adding a dark dimming layer of 35% opacity.

`materials#Liquid-Glass`:

> Thicker materials, which are more opaque, can provide better contrast for text
> and other elements with fine features. Thinner materials, which are more
> translucent, can help people retain their context by providing a visible
> reminder of the content that's in the background.

### 1.11 Barva na skle, `#Liquid-Glass-color`

`https://developer.apple.com/design/human-interface-guidelines/color#Liquid-Glass-color`

> Apply color sparingly to the Liquid Glass material, and to symbols or text on
> the material. If you apply color, reserve it for elements that truly benefit
> from emphasis, such as status indicators or primary actions.

> By default, symbols and text on these elements follow a monochromatic color
> scheme, becoming darker when the underlying content is light, and lighter when
> it's dark.

Tahle věta má v Papayaji zásadní důsledek a dnes neplatí. Viz 3.4.

`color#Best-practices`:

> If you define a custom color, make sure to supply light and dark variants,
> and an increased contrast option for each variant that provides a
> significantly higher amount of visual differentiation.

> Avoid hard-coding system color values in your app. Documented color values
> are for your reference during the app design process. The actual color values
> may fluctuate from release to release, based on a variety of environmental
> variables.

### 1.12 Vlastní písmo a Bold Text, `#Using-custom-fonts`

`https://developer.apple.com/design/human-interface-guidelines/typography#Using-custom-fonts`

> System fonts automatically support Dynamic Type (where available) and respond
> when people turn on accessibility features, such as Bold Text. If you use a
> custom font, make sure it implements the same behaviors.

`typography#Ensuring-legibility`:

> Use font sizes that most people can read easily. People need to be able to
> read your content at various viewing distances and under a variety of
> conditions. Follow the recommended default and minimum text sizes for each
> platform, for both custom and system fonts, to ensure your text is legible
> on all devices.

> In general, avoid light font weights. For example, if you're using
> system-provided fonts, prefer Regular, Medium, Semibold, or Bold font weights,
> and avoid Ultralight, Thin, and Light font weights, which can be difficult to
> see, especially when text is small.


## 2 Čtyři bloky systémových preferencí

HIG čtyři CSS dotazy nepojmenovává, viz bod 0.2. Níže je mapování, které
Papayai přijímá jako vlastní rozhodnutí, s citací na to, co Apple skutečně
řekl, a s `HIG to neřeší` tam, kde Apple mlčí.

### 2.1 `prefers-reduced-motion`

**Apple říká** (`accessibility#Cognitive`):

> People who are prone to these effects can turn on the Reduce Motion
> accessibility setting. When this setting is active, ensure your app or game
> responds by reducing automatic and repetitive animations, including zooming,
> scaling, and peripheral motion.

A dál (`materials#Liquid-Glass`):

> Avoiding animating into and out of blurs

**Co musí udělat webová stavba:** zastavit automatické a opakující se animace
včetně přiblížování, škálování a pohybu na okraji zorného pole. Konkrétně
v Papayaji: aurora (`preview/etalon.css:1494-1502`, `aurora-rotace` 52 s a
`aurora-plavani` 44 s, obě `infinite`), odlesk na hraně skla
(`preview/etalon.css:1460-1466`), pružiny v `preview/pohyb.css` (51
`@keyframes`, 64 zápisů `animation:`), odhalování grafů
(`preview/kompozice-motion-test.cjs:31` vyžaduje, že se reveal skutečně
rozehraje) a Lenis scroll.

**Kde Apple mlčí:** HIG neudává, jak rychle má animace dojít do koncového
stavu, ani zda je pohyb zakázaný, nebo jen zkrácen. **HIG to neřeší.**

### 2.2 `prefers-reduced-transparency`

**Apple říká** (`materials#Liquid-Glass`):

> turn on accessibility settings that reduce transparency or increase contrast
> in the interface

A (`materials#Liquid-Glass`):

> The regular variant blurs and adjusts the luminosity of background content to
> maintain legibility of text and other foreground elements.

**Co musí udělat webová stavba:** materiál přestane být průhledný a přestane
rozostřovat. Podklad pod textem se musí stát neprůhledným, jinak se ztrácí
jediná věc, pro kterou sklo existuje, totiž čitelnost. V Papayaji konkrétně:
`.dock`, `.q-lista`, `.q-tabs`, `.q-segmenty`, `.volic`, `.q-fab`,
`.q-nabidka`, `.povel-deska`, `.console-toolbar`, `.crm-toolbar`
(`preview/liquid-vrstva.css:227-251`) a `.material`, `.q-dialog`, `.sheet.on`,
`.q-karta`, `.deska-bok`, `.stats .stat` (`preview/etalon.css:1415-1430`).

**Proč to není kosmetika:** `preview/etalon.css:1404-1409` má už psané, že
WebKit tento dotaz vůbec nečte (webkit.org/b/175497) a na iPhonu zůstává
jedinou cestou ruční přepínač `body.plochy`. To je dnes pravda a změna
Liquid Glass to nemění. Plán musí počítat s tím, že tahle větev je na iPhonu
mrtvá a nahrazuje se přepínačem, ne CSS.

### 2.3 `prefers-contrast: more`

**Apple říká** (`accessibility#Vision`):

> If your app doesn't provide this minimum contrast by default, ensure it at
> least provides a higher contrast color scheme when the system setting
> Increase Contrast is turned on.

A (`color#Best-practices`):

> If you define a custom color, make sure to supply light and dark variants,
> and an increased contrast option for each variant that provides a
> significantly higher amount of visual differentiation.

**Co musí udělat webová stavba:** nejen zvýšit rozdíl barev, ale dodat
**variantu pro každou vlastní barvu**, která dává výrazně vyšší vizuální
odlišení. V Papayaji to znamená: hranice, které jsou dnes vlasové, musí
dostat skutečnou šířku a barvu, kterou lze přečíst, a to i tehdy, když je
podkladem sklo. Dnes to dělají tři soubory, `preview/liquid-vrstva.css:257-277`,
`preview/neu.css:313-318` a `preview/premium.css:214-217`. Zbytek ne.

**Proč to není kosmetika:** zvýšený kontrast v CSS prohlížeče neudělá nic
sám od sebe. Je to jen podmínka, pod kterou se musí změnit hodnoty tokenů.
Bez tokenu na zvýšený kontrast není co přepnout.

### 2.4 `forced-colors: active` a barvosleposti bez barvy

Tady je rozpor, který se nesmí zamést.

**HIG nepojmenovává žádné systémové nastavení, které by odpovídalo
`forced-colors`.** Režim vynucených barev je vlastnost prohlížeče a
platformy Windows, ne volba v iOS Nastavení, kterou by HIG popisoval. Papayai
dnes používá `forced-colors` jako náhradu za dvě různé věci: jednak za
zvýšený kontrast, jednak za barvosleposti. **HIG to neřeší.**

**Co Apple skutečně říká** o tom, co `forced-colors` v Papayaji zastupuje
(`accessibility#Vision`):

> Offer visual indicators, like distinct shapes or icons, in addition to color
> to help people perceive differences in function and changes in state.

A (`color#Inclusive-color`):

> When you use color to convey information, be sure to provide the same
> information in alternative ways so people with color blindness or other
> visual disabilities can understand it. For example, you can use text labels
> or glyph shapes to identify objects or states.

**Co musí udělat webová stavba:** v režimu vynucených barev zůstat čitelný
(dnes to dělá jen pět míst, `preview/etalon.css:1431-1448`,
`preview/povel.css:307`, `preview/tabulka.css:416`, `preview/premium.css:218`,
`preview/seo-public.css:40`), ale hlavně: stav, který dnes nese jen barva,
musí mít druhý nosič, tvar, čárkování, potisk nebo slovo, který přežije
vypnutí barvy. `forced-colors` je poslední brána, ne řešení. Řešení je 3.6.

**Co HIG neřeší:** minimální počet vizuálních rozlišovačů, jak vypadá
přístupnost při úplné barvosleposti, zda smí zůstat jediný nosič, pokud má
dostupný název. **HIG to neřeší.**

### 2.5 Souhrn toho, co HIG vůbec neřeší

| Téma | Stav v HIG |
| --- | --- |
| Čtvrtá kvalita Understandable | **HIG to neřeší**, slovo na stránce není |
| Konkrétní seznam `@media` | **HIG to neřeší**, HIG jmenuje jen nastavení |
| `forced-colors` jako režim prohlížeče | **HIG to neřeší** |
| Číselné hodnoty systémových barev | **HIG to neřeší**, buňky tabulky jsou obrázky |
| APCA jako laťka | HIG ji jmenuje, ale neříká, kdy ji použít místo WCAG |
| Assistive Access konkrétní rozvržení | HIG říká jen to obecné, příklad je obrázek Camera |
| Dark dimming layer 35 % | Uvedeno, ale jen pro clear variantu, ne pro regular |
| Zvětšení na 200 % u vlastního písma | Řečeno jako ideál, ne jako minimum |
## 3 Kde Papayai zaostává, s měřením

### 3.1 Přehled: co v CSS je a co chybí

Přítomnost preference dotazů v `preview/`. Řádky psané 28. září 2026 jsou
opravené 1. října 2026 podle příkazu
`grep -rn "^@media (prefers-\|^@media (forced-colors" preview/*.css`, který
dává **22 bloků ve 12 souborech**. Jediný blok mimo CSS je
`preview/screens/36-prehled.html:98` a najde ho
`grep -rn "@media (prefers-\|@media (forced-colors" preview/screens/*.html`.
Započítány jsou skutečné bloky, ne zmínky v komentářích. Dva řádky
`preview/etalon.css:1738-1739` jsou citace v komentáři, ne bloky, a první
příkaz proto začíná na začátku řádku, aby je nechytil. Proto je `app.css`
v seznamu chybějících, přestože slovo `prefers-reduced-transparency` na
`radku 398` obsahuje.

| Dotaz | Bloky, které ho mají | Soubory, které mu chybí |
| --- | --- | --- |
| `prefers-reduced-motion` | `etalon.css:1501`, `pohyb.css:3593`, `surface.css:391`, `console.css:467`, `neu.css:443`, `premium.css:213`, `design-system.css:507`, `chart-design.css:221`, `screens/36-prehled.html:98` | `app.css` (3 001 radku, 1 `@keyframes`, 10 `animation:`), `povel.css`, `tabulka.css`, `knihovna.css`, `grafy.css`, `liquid-vrstva.css` |
| `prefers-reduced-transparency` | `etalon.css:1436`, `liquid-vrstva.css:315`, `povel.css:294`, `tabulka.css:407` | `surface.css`, `app.css`, `pohyb.css`, `premium.css`, `console.css`, `design-system.css`, `chart-design.css`, `knihovna.css` |
| `prefers-contrast` | `etalon.css:1457`, `liquid-vrstva.css:409`, `neu.css:454`, `premium.css:224` | `app.css`, `pohyb.css`, `console.css`, `surface.css`, `povel.css`, `tabulka.css`, `chart-design.css`, `design-system.css`, `knihovna.css`, `seo-public.css` |
| `forced-colors` | `etalon.css:1472`, `liquid-vrstva.css:377`, `povel.css:307`, `tabulka.css:416`, `premium.css:228`, `seo-public.css:40` | `neu.css`, `app.css`, `pohyb.css`, `console.css`, `surface.css`, `design-system.css`, `chart-design.css`, `knihovna.css` |

Co jednotlive bloky dnes skutečně dělají:

- `preview/etalon.css:1436-1455`, `prefers-reduced-transparency`: `.material`,
  `.app .dock`, `.q-dialog`, `.sheet.on`, `.q-karta`, `.deska-bok`,
  `.stats .stat` dostanou `background: var(--material-plna)`,
  `backdrop-filter: none` a zhasnou `::before` i `::after`.
- `preview/etalon.css:1457-1470`, `prefers-contrast`: jen `.material`,
  `.app .dock`, `body .q-dialog` a `.sheet.on`, tytez tri kroky, ale bez
  `.q-karta`, `.deska-bok` a `.stats .stat`.
- `preview/etalon.css:1472-1489`, `forced-colors`: prvky dostanou
  `background: Canvas`, `color: CanvasText`, `border: 1px solid CanvasText`.
- `preview/etalon.css:1501-1508`, `prefers-reduced-motion`: zastavi pět
  animovaných pseudo-prvku, mezi nimi obě aurory.
- `preview/liquid-vrstva.css:315-340`, `prefers-reduced-transparency`:
  `body:is(.skin-den,.skin-noc).liquid :is(.dock, .q-lista, .q-tabs, .q-segmenty, .volic,
  .q-fab, .q-nabidka, .povel-deska)` plus `.console-toolbar`, `.crm-toolbar`
  a `.view > .screen :is(.dock, .q-fab)` dostanou `var(--material-plna)
  !important` a `backdrop-filter: none !important`. Ram zůstává schválně,
  viz komentář na `preview/liquid-vrstva.css:338-339`.
- `preview/liquid-vrstva.css:377-400`, `forced-colors`: stejní nosiči, navíc
  `border: 1px solid CanvasText !important`.
- `preview/liquid-vrstva.css:409-435`, `prefers-contrast`: stejní nosiči,
  navíc `border-color: var(--lg-text-plny) !important`.
- `preview/neu.css:443`, `prefers-reduced-motion`: vypíná `transition` na
  `.neu-btn`, `.q-btn`, `.pill`, `.neu-btn-primary`.
- `preview/neu.css:454-459`, `prefers-contrast`: `.neu-btn`,
  `.neu-btn-primary`, `.neu-input` a `.neu-toggle` dostanou
  `outline: 1px solid var(--mat-label-3)`, ne `--neu-ink-3`.
- `preview/console.css:467-469`, `prefers-reduced-motion`: `.console-layout *`,
  `.console-toolbar *`, `.menu-znak` bez přechodu a bez animace.
- `preview/pohyb.css:3593-3606`, `prefers-reduced-motion`: podlasek na všech
  `body *`, `::before` i `::after`, s výjimkou `.q-prubeh-cteni`.
- `preview/surface.css:391-395`, `prefers-reduced-motion`: plášť přes
  `body:is(.skin-den,.skin-noc) *` nastavuje `animation-duration: .01ms`,
  `animation-iteration-count: 1`, `transition-duration: .01ms`,
  `scroll-behavior: auto`.
- `preview/premium.css:213-223`, `prefers-reduced-motion`: `--fx-*` tokeny na
  `.01ms`, `--fx-hover-y: 0px`, `scroll-behavior: auto`.
- `preview/premium.css:224-227`, `prefers-contrast`: `--fx-hairline:
  currentColor` a `border-width: 2px` na `button, input, textarea, select,
  summary, [role=button]`.
- `preview/premium.css:228-235`, `forced-colors`: `filter: none` a
  `background-image: none` na vsem.
- `preview/povel.css:294-306` a `preview/tabulka.css:407-415`,
  `prefers-reduced-transparency`: `.povel-deska` a hlavičky přilepené tabulky.
- `preview/povel.css:307` a `preview/tabulka.css:416`, `forced-colors`:
  totez do `Canvas`.
- `preview/design-system.css:507` a `preview/chart-design.css:221`,
  `prefers-reduced-motion`: `.lg-loading`, `.lg-empty`, `.lg-error` a
  `.kresba`, `.graf-legenda`, `.bars`.
- `preview/seo-public.css:40`, `forced-colors`: `border: 1px solid CanvasText`.
- `preview/screens/36-prehled.html:98-105`, `prefers-reduced-motion`:
  prehledove dlazdice a tlačítka.

`preview/app.css` nemá **žádný** preference dotaz. Ne sirku, ne pruhlednost,
ne kontrast, ne vynucené barvy. `preview/pohyb.css` ho má, a má ho od 30.
září 2026: `@media (prefers-reduced-motion: reduce)` na `pohyb.css:3593-3606`
podlaskem zastaví `animation-duration`, `animation-delay`,
`animation-iteration-count` i obě doby přechodů, s výjimkou
`.q-prubeh-cteni`, kterému `@supports (animation-timeline: scroll())` na
`:3603-3605` vrátí `animation-duration: auto`. Je to vlastní odpověď
souboru, ne pojistka za plášť. V `pohyb.css` je pritom 52 `@keyframes` a 66
zápisů `animation:`, tedy největší zásoba pohybu v repu.
`preview/surface.css:391-395` má vlastní `@media (prefers-reduced-motion:
reduce)` a stojí na `body:is(.skin-den,.skin-noc) *`, ne na `body.plochy *`.
Dnes tedy oba soubory odpovídají samy za sebe a plášť už není jediné místo,
kde se pohyb zastavuje.

### 3.2 `prefers-reduced-motion`: stav je lepší, než se dříve psalo

Tvrzení, které audit našel nepravdivé, je zapsané v samotném CSS,
`preview/etalon.css:1696-1701`:

> Do 30. srpna tu stalo doslova "Zadny @media (prefers-reduced-motion) v
> celem repozitari" a "Zadny @media (prefers-reduced-transparency)".

`docs/20-upgrade.md:317` dnes rika opak, a to sprave:

> Původní zákaz `prefers-reduced-motion` je překonáný; současná
> implementace omezuje volitelny pohyb při systémové preferenci
> (`preview/surface.css:342-345`, `preview/neu.css:304`,
> `preview/console.css:357-359`).

**Nameno 28. zari 2026**, Playwright, `reducedMotion: 'reduce'`, kuze
`skin-noc`, sklo zapnute, obrazovky vyhled, prehled, kasa, pipeline, terminy,
nastaveni:

- `document.getAnimations()` vraci na všech sesti obrazovkách **prázdné
  pole**. Něteče nic.
- `getComputedStyle('.screen', '::before').animationName` je pořád
  `aurora-rotace`, ale `animationDuration` je `1e-05s` a
  `animationIterationCount` je `1`. Dnes to není jedno místo, ale dvě:
  `preview/surface.css:391-395` přes `body:is(.skin-den,.skin-noc) *` a
  `preview/pohyb.css:3593-3606` přes `body *`. Oba nastavují
  `animation-duration: .01ms` a `animation-iteration-count: 1`.
- `getComputedStyle('.dock', '::before').animationName` je `none`.

**Zaver:** tahle vetev je hotova a je merena. To, co tu chybelo, pojistka
do vlastního souboru, je v repu od 30. září 2026 v
`preview/pohyb.css:3593-3606`. Viz 4.4.

Pozor na citaci výš: tři řádky v `docs/20-upgrade.md:317` ukazují na
`preview/surface.css:342-345`, `preview/neu.css:304` a
`preview/console.css:357-359`. Dnes v těchto místech žádný
`prefers-reduced-motion` není, plášť je na `surface.css:391`. Citace je
verzita, ta věta v `docs/20-upgrade.md` se musí opravit jinde.

### 3.3 Snížená průhlednost a zvýšený kontrast: sklo funguje, vynucené barvy ne

CDP `Emulation.setEmulatedMedia` na sestavene appce, kuze `skin-noc`, sklo
zapnute, obrazovka s dockem. Mereno na `.view.on .dock`:

| Emulace | podklad | `backdrop-filter` | horni hrana |
| --- | --- | --- | --- |
| žádná | `rgba(28, 28, 30, 0.6)` | `blur(24px) saturate(1.6)` | `1px rgba(255, 255, 255, 0.08)` |
| `prefers-reduced-transparency: reduce` | `rgb(48, 58, 69)` | `none` | `1px rgba(255, 255, 255, 0.08)` |
| `prefers-contrast: more` | `rgb(48, 58, 69)` | `none` | `1px rgb(204, 214, 224)` |
| **`forced-colors: active`** | **`rgba(255, 255, 255, 0.6)`** | **`blur(24px) saturate(1.6)`** | `1px rgb(0, 0, 0)` |
| všechny tři dohromady | `rgb(255, 255, 255)` | `none` | `1px rgb(0, 0, 0)` |

**Nález 3.3a, opravený 1. října 2026.** Pod samotnym `forced-colors: active`
si sklo drželo pruhlednost `alpha 0.6` i rozostreni
`blur(24px) saturate(1.6)`. To je stav z 28. září 2026 a dnes už neplatí.
`preview/liquid-vrstva.css:377-400` má `@media (forced-colors: active)`, který
na osmi skleněných nosičích přepíše `background` na
`var(--material-plna)`, zruší `-webkit-backdrop-filter` i `backdrop-filter` a
hradí `1px solid CanvasText`. `preview/etalon.css:1472-1489` má totéž pro
`.material`, `.app .dock`, `body .q-dialog` a `.sheet.on`, a navíc
`color: CanvasText`. Nález se z plánu vyřaduje jako hotový.

**Nález 3.3b, opravený 1. října 2026.** Tvrzení "mění jen hranici, ne text"
bylo 28. září 2026 pravdivé a dnes je jen z poloviny. Dnes existují dva
bloky `prefers-contrast: more`: `preview/etalon.css:1457-1470`, který
zesiluje skleněné plochy, a `preview/liquid-vrstva.css:409-435`, který
kromě hranice `border-color` přepisuje i výplň `--mat-*` na `--material-plna`
a vypíná rozostrení. Barvu textu a symbolů ale ani jeden z nich nemění:
`--lg-text-primary` se v obou kuzích nepřepisuje, takže `.view.on .dock`
ponechává `color` na `rgb(243, 246, 249)`. Apple (`accessibility#Vision`)
zadá, aby při zapnutém Increase Contrast byla zajištěná **vyssi barevna
sada**, ne jen silnější obrys, a ta chybí dál.

### 3.4 Text na skle: kontrast naměřený, ale pravidlo Apple neplatí

Nejmenší text v obou kuzich je 11 px. Kontrast proti skutečně vykreslenemu
podkladu, měřeno skladanim polou pruhlednych vrstev a gradientovych zastup
podkladu, 402 x 874, obrazovky vyhled, zakazky, kasa, prehled, pipeline,
terminy, sliby, klienti, cashflow, nastaveni, hledání:

| Kuze | Povrch | nejmenší pismo | nejnizsi kontrast na textu 11 px |
| --- | --- | --- | --- |
| Den | neumorfismus | 11 px | 5,16:1 (`span.stav`, `rgb(68,83,106)` na `rgb(203,211,220)`) |
| Den | Liquid Glass | 11 px | 5,16:1 (`span.stav`) |
| Noc | neumorfismus | 11 px | 4,65:1 (`span.stav`, `rgb(173,189,204)` na `rgb(62,75,88)`) |
| Noc | Liquid Glass | 11 px | 4,65:1 (`span.stav`) |

Laťka 4,5:1 tedy plni s rezervou i v Noci, kde vychazi 4,65:1, tedy margin
0,15. Text na samotném skle, `.view.on .dock`, kuze Noc, sklo zapnute:

| Prvek | velikost | kontrast |
| --- | --- | --- |
| `span.nm` popisky docku | 11 px | 14,92:1 |
| vybrana položka `span.nm` | 11 px | 12,36:1 |
| `button.q-segment` nevybraný | 14 px | 14,92:1 |
| `button.q-segment` vybraný | 14 px | 10,99:1 |

**Nález 3.4a.** Cislo neplatí pro všechny podklady. `.dock` v Noci má naplni
`rgba(28, 28, 30, 0.6)` s `backdrop-filter`, takze skutecny podklad textu je
az to, co prosákne zespodu. Namrena hodnota 14,92:1 plati pro prazdnou
obrazovku. Kdyz pod dockem lezi obsahu, podklad se meni a hodnota s nim, ani
z by se v CSS nezměnilo jediné číslo. Apple (`materials#Liquid-Glass`) toto
riziko popisuje primo:

> Thicker materials, which are more opaque, can provide better contrast for text
> and other elements with fine features. Thinner materials, which are more
> translucent, can help people retain their context by providing a visible
> reminder of the content that's in the background.

Věta "neexistuje žádná měřicí laťka" platila 28. září 2026 a dnes už ne.
`preview/vzhled-test.js` dnes rozbalí snímek PNG v Node (`dekodujPng()`),
bere dva snímky téhož výřezu, jeden s viditelnou tuší a jeden se skrytou,
glyfy jsou pixely, které se mezi nimi liší, a podkladem je výřez ze snímku
se skrytou tuší. Laťka je 4,5:1 a je zdůvodněná citací
`accessibility#Vision` "Up to 17 pts All 4.5:1" (`preview/vzhled-test.js:100-114`).
Stejná laťka se používá i pro `prefers-reduced-transparency` a
`prefers-contrast` na doku a na plováku (`preview/vzhled-test.js:490-514`,
`:738-759`). Měření tedy existuje a běží na živé appce, ne na prázdné.

**Nález 3.4b.** Papayaino zvyseny kontrast na skle neprepina barvu symbolu ani
textu (`color#Liquid-Glass-color`):

> By default, symbols and text on these elements follow a monochromatic color
> scheme, becoming darker when the underlying content is light, and lighter when
> it's dark.

Dnes `.dock` používá pevný `--lg-text-primary` a v Noci i ve Dni stejný, bez
vztahu k tomu, co je pod sklem. Viz 4.2.

### 3.5 Jedno skutečné podkročení kontrastu

**Nález 3.5a, jediny v celem mereni.** Na obrazovce Sliby jsou akce
prejeti, `preview/moduly/70-terminy.js:213-216`:

```
'<button class="uspech" type="button" data-akce="slib">Promise</button>' +
'<button class="tichy" type="button" data-akce="naSliby">Pending</button>' +
```

Nameno v kůži Noc: `color: rgb(255, 255, 255)` proti
`background: rgb(229, 229, 229)`, tedy **1,26:1**. V kůži Den je totez
tlačítko `rgb(48, 48, 48)` pod white a kontrast vyjde 16,9:1, takze je vadny
jen temny vzhled.

Příčina je dvojí. `preview/knihovna.css:4747` drží barvu absolutně:

`.q-svih-akce button { width: 64px; color: #fff; font-size: var(--t5); }`

A `preview/surface.css:129` prepakuje semanticky token:

`--uspech: #e5e5e5; --uspech-tich: #303030; --uspech-tich-tuz: #eeeeee;`

Token v tmavné kůži nese barvu blízkou bílé, ale pismo je v obou kuzich
připnuté na `#fff`. Apple (`accessibility#Vision`) by to vyřešila jednou větou:

> Prefer system-defined colors. These colors have their own accessible variants
> that automatically adapt when people adjust their color preferences, such as
> enabling Increase Contrast or toggling between the light and dark appearances.

### 3.6 Barva, která nese význam sama

Prubezny sken nad  všemi viditelnými prázdnými prvky na 16 obrazovkách v obou
kuzich, 402 x 874, našel šest tříd. Tři z nich jsou v pořádku, dvě ne a jedna
je dobrý vzor, který se má opakovat.

**Vzor, ktery se ma opakovat.** `preview/screens/24-terminy.html:392-409`
rozlišuje čtyři druhy terminu **tvarem**, ne barvou:

> Mark shapes speak the calendar language: ring is an invoice or any dated
> deadline, flat bar a task, thin bar a contract ending, triangle my own tax or
> insurance date. Borders and clips, never shadows.

`.t-faktura` je prstenec, `.t-ukol` je široká cara, `.t-smlouva` úzká cara,
`.t-moje` trojuhelnik. To je presne to, co Apple zada v `accessibility#Vision`:

> Offer visual indicators, like distinct shapes or icons, in addition to color
> to help people perceive differences in function and changes in state.

**Nález 3.6a.** `preview/moduly/70-terminy.js:765-766` tentyz bod vydava jako
`aria-hidden="true"` a druh terminu nemá v pristupnem nazvu ani ve slove:

```
var znacka = '<span class="tm-znacka"><i class="tm-tecka t-' +
  esc(u.druh) + '" aria-hidden="true"></i></span>';
```

Zraky člověk druh terminu vidi z tvaru. Cteci obrazovka ho nevi vubec.

**Nález 3.6b.** `preview/knihovna.css:2336-2337` odlisuje posledni stopu
čistě odstínem:

```
.q-osa-bod { width: 12px; height: 12px; ... background: var(--plocha-4); ... }
.q-osa-radek.ted .q-osa-bod { background: var(--akcent); }
```

Body vystavuje `preview/moduly/40-obchod.js:656` a `:661` a
`preview/moduly/72-github.js:1407` a `:1427`. Bod má 12 x 12 px, žádný
popisek, žádný `aria-label`, žádný tvarovy rozdíl. Stejne znacky nesou
`preview/knihovna.css:4844-4845` (`.q-osa .q-osa-bod.uspech`,
`.q-osa .q-osa-bod.varovani`). V kůži Noc `--uspech` je `#e5e5e5`
(`preview/surface.css:129`) a `--akcent` je jina hodnota, rozdíl je v řadu
desítek procent, ne tvar.

**Nález 3.6c.** `preview/moduly/73-pripojeni.js:295` oznacuje vlastní radek
seznamu lidí bodkou bez slovního nosice:

```
(c.id === ja ? '<i class="tecka" aria-hidden="true"></i>' : '')
```

**Co uz vyhovuje.** Filtry používají `aria-pressed` a slovo vedle bodky,
`preview/moduly/10-cas.js:535-538`, `preview/moduly/96-lautomation.js:750-754`,
`preview/moduly/78-ukony.js:315-318`, `preview/moduly/40-obchod.js:906-909`.
Bodka je tam potvrzeni, ne jediné znamení. To je vzor.

**Co uz vyhovuje, ale jinak.** Grafy maji jedno ze dvou pravidel HIG o barvě
dorzene, `preview/grafy.css:1415-1417`:

> Řady se liší tuší, čárkováním a jménem v legendě, akcent nese jen ta
> vybraná. `--uspech` a `--pozor` stojí jen tam, kde tentýž stav nese chip
> (Paid, Overdue, záporná bilance).

Nameno: `path.rada r0 cara zaporny` a `path.rada r1 cara zaporny carkovana`
mají 271 x 61 px a oba nesou `stroke` i jiny vzor carkovani.

### 3.7 Dotykové cíle na 402 x 874

Scan 16 obrazovek, obe kuze, 598 interaktivních prvků celkem, 111 unikátních
tříd. Selektor: `button, a[href], input, select, textarea, summary,
[role=button], [role=tab], [role=switch], [role=checkbox], [role=menuitem],
[tabindex]:not([tabindex="-1])`, viditelne, s kladnym obrysem.

**Pod Apple minimum 28 x 28 pt je 8 unikatnich tříd:**

| Rozměr | Kusů | Selektor | Popis |
| --- | --- | --- | --- |
| 20 x 20 | 4 | `button.q-radio[data-akce=rezim]` | prepínač režimu |
| 40 x 24 | 12 | `button.q-vypinac[data-akce=packa]` | přepínač noční kůže |
| 40 x 24 | 8 | `button.q-vypinac[data-akce=pravidlo]` | přepínač Zapsat jako fakturu |
| 88,9 x 17 | 2 | `a` | odkaz na stažení IPA |
| 100,3 x 20 | 2 | `a.odkaz-stahovaci` | odkaz na stažení DMG |
| 240 x 24 | 2 | `svg.kresba.budik.linearni` | budík na práh, má `aria-label` |
| 306 x 21 | 12 | `summary` | skládač Bilance podle měsíce |
| 314 x 21 | 2 | `summary.uchop` | skládač na konzoli |

**Pod 44 x 44 pt, ale nad 28, je 3 unikatni tridy:**

| Rozměr | Kusů | Selektor | Popis |
| --- | --- | --- | --- |
| 129,1 x 28 | 4 | `span.kus.r0` | dlaždice Pevný zůstatek, má `tabindex` |
| 120 x 28 | 2 | `span.kus.r1.carkovana` | dlaždice Vážený výhled, má `tabindex` |
| 31,1 x 44 | 2 | `a.pr-text-link[data-go=zakazky]` | textový odkaz Zakázky na Přehledu |

**Celkem pod 44 x 44 pt je 11 z 111 unikátních tříd, pod 28 x 28 pt je 8 z
111.** V katalogu soucastek (`preview/knihovna.html`, obrazovka Knihovna) je
pod 28 x 28 dalsich 14 unikátních tříd, vcetne `button.q-zatrzitko` 20 x 20,
`button.q-jezdec-hlava` 20 x 20, `button.smaz` 24 x 24 a `button.znak` 24 x 24.

`docs/apple-design.md:21-22` tvrdi:

> Každý dotykový cíl má nejméně 44 x 44 bodů. Papayai u hlavních ovladačů
> drží 48 bodů.

Tvrzení neplatí pro 11 z 111 unikátních tříd. Druha laťka Apple, minimum
28 x 28, není v repu meritana nikde, coz je mezera vetsi než ta, co měření
44 px.

`preview/control-states-test.js:38` meri jedno:

```
assert.ok(resting.height >= 44, skin + ': preserve the 44px touch target');
```

To je jedina měřicí laťka na dotykove cíle v repu a plati jen pro
`#control-states .tichy` ve vestavěné sablone na `control-states-test.js:19`.

### 3.8 Zvětšení textu a zákaz přiblížení

`docs/20-upgrade.md:141-145` rika:

> Dnešní implementace respektuje `prefers-reduced-motion: reduce`

a `index.html` v koreni dnes nese:

```
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

Zápis v `preview/build.py:1660`. `user-scalable=no` ani `maximum-scale=1` v
repu nejsou. To byl stav 28. září 2026; rozhodnutí D16
(`docs/rebuild/decisions.md:278-282`) je uvolnilo a `preview/app.css:28-35`
to popisuje slovy "PŘIBLÍŽENÍ UŽ NENÍ ZAKÁZANÉ". Záměna je i v braně,
`preview/accessibility-nasucho.cjs:51-54` dnes tvrdí opak toho, co tu
stálo 28. září:

```
assert.doesNotMatch(r.meta,/user-scalable\s*=\s*no/i);
const strop=/maximum-scale\s*=\s*([\d.]+)/.exec(r.meta);
if(strop)assert.ok(Number(strop[1])>=2,'maximum-scale must leave room for 200 percent, measured: '+strop[1]);
```

Apple (`accessibility#Vision`) tady necha volbu, ale rve o ni:

> Ideally, give people the option to enlarge text by at least 200 percent (or
> 140 percent in watchOS apps).

**Nález 3.8a, zastaralý.** Tvrzení "oba zamykaji stejnou věc" bylo 28. září
2026 pravdivé a dnes neplatí. `touch-action: pan-x pan-y` je z `html`
odebrany, dvouprstovy `touchmove` v `preview/app.js:2213-2216` se propousti
(`if (e.touches && e.touches.length > 1) return;`) a zamek ve viewportu
neni. Z obou zámků nezůstal ani jeden. Co zůstalo, je priznaná mez
`preview/etalon.css:250`: rám appky stoji v bodech, takze pri hodne
zvetsenem pismu pise ven z plochy.

**Nález 3.8b.** Rozvrzeni na 200 % pisma vydrzi. Měřeno Playwright,
`html { font-size: 32px }` proti vychozimu 16 px, 9 obrazovek, obě kuze:
počet problemovych obrazovek je při obou velikostech stejný, 1 z 9, a to je
Pipeline, který má 4 prvky přesahující sirku i při 100 %. Zadne nove přetečení
nepribylo.

### 3.9 Co už Apple splněno je

Aby plan nebyl jen seznam chyb, tohle repo dnes dělá dobře a nesmí se to
ztratit:

- `preview/surface.css:342-346` zastavuje vsechen pohyb jednim plastem, coz je
  overene merenim na nule běžících animaci.
- `preview/pohyb.js` a `preview/liquid-vrstva.css:195-205` maji detekci
  `backdrop-filter` a vedou si rucni vypinac, coz resi prave pripad, kdy CSS
  dotaz na iPhonu necete (viz `preview/etalon.css:1404-1409`).
- `preview/etalon.css:663` zaznamenava, ze koze je na tride a ne na
  `prefers-color-scheme`, coz je spravne, protože Papayai má vlastní
  triparty (`skin-den`, `skin-noc`, konzole).
- `preview/grafy.css:1415-1417` a `preview/screens/24-terminy.html:392-409`
  nesou stav dvakrat, barvou i tvarem, coz je přesně `color#Inclusive-color`.
- Filtry nesou `aria-pressed`, takze stav nevisi jen na barvě.
- `preview/control-states-test.js:42` overuje, ze na dotyku nezustava lepivy
  hover, coz odpovida `accessibility#Mobility` (prosté gesturo, zádné
  multifinger).

## 4 Seznam změn po souborech

Sloupce jsou soubor, co se meni, proc (citace Apple), a riziko. Krizik se
nesahá, soubory bran se nesahá.

| Soubor | Co se mení | Proc (citace) | Riziko |
| --- | --- | --- | --- |
| `preview/liquid-vrstva.css` | V bloku `prefers-contrast` na `radku 409-435` pridat přepis barevnych tokenu textu a symbolu, nejen `border-color` a výplně `--mat-*` (3.3b) | `color#Liquid-Glass-color`: "By default, symbols and text on these elements follow a monochromatic color scheme, becoming darker when the underlying content is light, and lighter when it's dark" | Stredni. Zmena barvy popisku docku je videt. `preview/liquid-zapnuti.cjs` meri `dockFill` a `dockBlur`, ne barvu pisma, takze spadne spis jina brana |
| `preview/etalon.css` | Rozsirit blok `prefers-contrast: more` z `radku 1457-1470` na `--sk-hrana`, `--rule-d` a `--neu-ink-3`. Dnes v bloku jsou jen skleněné plochy `.material`, `.app .dock`, `body .q-dialog` a `.sheet.on`, tokeny hran a `--neu-ink-3` chybějí. Soubor má 8 828 radku | `accessibility#Vision`: "ensure it at least provides a higher contrast color scheme when the system setting Increase Contrast is turned on" | Vysoky. Tokeny zivaji v desitkach souboru, zvysena hrana je vizualni zmena v cele appce. `preview/check.js` meri kontrast na galerii, který by zvysena hrana mohla posunout |
| `preview/app.css` | Pridat `prefers-reduced-motion: reduce` pro 1 `@keyframes` a 10 `animation:` (3.7) | `accessibility#Cognitive`, viz vyse | Nizky, plochy 10 zapisu |
| `preview/knihovna.css` | Prepakovat `color: #fff` na `.q-svih-akce button` na radku 4747 tak, aby pouzival token tuhu místo absolutni bílé. Dnes 1,26:1 v Noci (3.5a) | `accessibility#Vision`: "These colors have their own accessible variants that automatically adapt when people adjust their color preferences" | Nizky. Jde o jednu vlastnost na jednom selektoru. Je to ale vizualni zmena v obou kuzich, takze se musí prolozat obrazovky |
| `preview/knihovna.css` | Dat `.q-osa-bod` a `.q-osa .q-osa-bod.uspech` a `.q-osa .q-osa-bod.varovani` (radky 2336-2337, 4844-4845) tvarovy rozdíl vedle barevneho, stejne jako v `preview/screens/24-terminy.html:392-409` | `accessibility#Vision`: "Offer visual indicators, like distinct shapes or icons, in addition to color" | Stredni. Tři stavy na ose, tvar musí byt rozlisitelny na 12 px. Osu používají `preview/moduly/40-obchod.js:656`, `:661` a `preview/moduly/72-github.js:1407`, `:1427` |
| `preview/moduly/70-terminy.js` | Pridat druh terminu do pristupneho nazvu radku, vedle tvaroveho `tm-tecka` na radku 765-766 | `accessibility#Vision`: "Your interface doesn't rely on any single method to convey information" | Nizky. Jen atribut, žádná zmena rozvrhu. Ale text mimo `index.html` nesmi vypadat jako vymysleny zaznam, takze jmeno terminu musí byt z pole, ne z inventare |
| `preview/moduly/73-pripojeni.js` | Dat `i.tecka` na radku 295 slovni nosic, nebo vedle nej dostat `aria-label` | `color#Inclusive-color`: "be sure to provide the same information in alternative ways" | Nizky |
| `docs/apple-design.md` | Opravit bod 4 (radky 21-22), který tvrdi 44 x 44 bez vyjimek, a doplnit druhou latku 28 x 28. Zdroj nahradit z `awesome-design-md` (radky 3-5) primou citaci z HIG | `accessibility#Mobility`: "Minimum control size ... iOS, iPadOS 44x44 pt 28x28 pt" | Ziadny, je to dokumentace |
| `docs/20-upgrade.md` | Doplnit oddil o tom, ze `prefers-reduced-motion` existuje od vlny 11, a to písměně | `accessibility#Cognitive`, viz 3.2 | Ziadny, je to dokumentace |

Čtyři řádky odsud byly vyňaty, protože jejich práce je v repu hotová a
nesmí se psát podruhé:

- `preview/liquid-vrstva.css`, blok `forced-colors: active`. Je na
  `radku 377-400` a dělá to, co řádek sliboval (nález 3.3a).
- `preview/pohyb.css`, `prefers-reduced-motion: reduce`. Je na
  `radku 3593-3606` a je to podlasek na všech pěti sloupcích animace,
  s výjimkou `.q-prubeh-cteni`, která má `animation-duration: auto`
  v `radku 3603-3605`.
- `preview/surface.css`, rozšíření pláště. Blok je na `radku 391-395`
  a stojí na `body:is(.skin-den,.skin-noc) *`, tedy pokrývá i stavy bez
  `body.plochy`. Řádek chtěl právě tohle.
- `preview/app.css` a viewport, uvolnění přiblížení. Viewport v
  `preview/build.py:1660` je `width=device-width, initial-scale=1,
  viewport-fit=cover`, `maximum-scale=1` ani `user-scalable=no` v repu
  nejsou, `touch-action: pan-x pan-y` je z `html` odebraný
  (`preview/app.css:28-35`) a gestury v `preview/app.js:2185-2216`
  dvouprstový touchmove propouštějí. Rozhodnutí je D16 v
  `docs/rebuild/decisions.md:278-282`.

## 5 Které brány se rozbijí

`prime/brany.js:68-171` drží 70 bran. Tyhle dotyka všechny.

| Klic brány | Soubor | Dnes hlida | Co by melo hlidat pod Apple | Spadne to |
| --- | --- | --- | --- | --- |
| `accessibility` | `preview/accessibility-nasucho.cjs` | Jen `prefers-reduced-motion` a zamek multi-touchu, popis na `prime/brany.js:76` rika "reduced motion and mobile zoom lock". Zákaz přiblížení už v repu není, brána tedy hlídá jen to, co zbylo, a `radku 30` je `open()`, ne tvrzení o viewportu | Krome toho take `prefers-reduced-transparency`, `prefers-contrast` a `forced-colors` na skle, laťku 28 x 28 na dotykovych cilech a kontrast 4,5:1 na textu nad sklem | Nespadne na uvolnění `user-scalable=no`, to je hotovo. Spadne až při prvním zvýšení kontrastu na skle |
| `vzhled` | `preview/vzhled-test.js` | Kontrast `--ink-3` proti `--neu-well` a `--neu-top` na radku 67-68; `prefers-reduced-transparency` a `prefers-contrast` na doku (radky 490-514) a na FAB (radky 738-759); text na skle mereny na vykreslenych pixelech, laťka 4,5:1 (`radky 100-114` a `dekodujPng()`) | Zmereni s `forced-colors` a s barvou pisma pri zvysenem kontrastu, protože dnes tvrdi `assert.equal(accessibleGlass.more, ...)` a `border` jednu barvu, coz zustane platit, ale brana neumí nic noveho (3.3b) | Spadne, az `prefers-contrast` změní barvu pisma na doku |
| `ux-states` | `preview/ux-states-test.js --built` | ARIA a obsahove stavy, hledání, `aria-activedescendant` | Tvarovy nosic stavu vedle barvy, coz `preview/knihovna.css:2336` a `preview/screens/24-terminy.html:392-409` dělají | Nespadne, ale pokryva další cast 3.6 |
| `control-states` | `preview/control-states-test.js` | Jedna laťka 44 px na radku 38, nad `.tichy` ve vestavěné sablone z radku 19 | Druha laťka Apple, 28 x 28, na všech ovladacich, ne na jednom vzorku. A rozestupy, protože Apple rika, ze `accessibility#Mobility`: "Consider spacing between controls as important as size" | Spadne, az se změní vyska `.tichy` pod 44 |
| `seo` | `seo/nasucho.js` | SEO bez site a bez modelu, popis na `prime/brany.js:159` | Nic, k pristupnosti se nevztahuje. Na rozdíl od `seo-public` (`preview/seo-public.css:40`) nemá vynucené barvy | Nespadne |
| `liquid-zapnuti` | `preview/liquid-zapnuti.cjs` | Ze prepinac v Nastaveni je skutecny prepinac, ne kosmetika (popis na `prime/brany.js:114-115`). Meri jen `dockBlur`, `dockFill` a `dockAlpha` v zakladnim stavu (radky 61-63) | K tomu, ze sklo zanikne i při `prefers-reduced-transparency` a při `forced-colors`, a ze volba zustane po reloadu v techto stavech. Bloky pro obe veteve v `preview/liquid-vrstva.css` uz existuji (radky 315 a 377), takže chybi jen emulace media v brane | Spadne, az brana umi emulovat media; pomenit CSS uz neni potreba |
| `check` | `preview/check.js` | Kontrast textu do 24 bodu na skle a v drazce, mereny na vykreslenych pixelech, laťka 4,5:1 (`preview/check.js:1911`, `:2123`) | Další sloupec pro mereni s `forced-colors` a s `prefers-contrast`, protože laťka 4,5:1 se při zvysenem kontrastu zvedne. Bez toho brana neumí rici, jestli zvysena barevna sada vysla | Spadne při prvnim zvyseni kontrastu na galerii |
| `projdi` | `preview/projdi.js` | Nula k oprave, nula chyb v konzoli, prazdna appka bez potizi (popis na `prime/brany.js:126`) | Nic noveho | Nespadne |
| `kompozice-motion` | `preview/kompozice-motion-test.cjs` | Scroll-linked reveal a realne negativni ovladace, radka 31 vyzaduje `translateY(2.8px)` | To same plus overeni, že se to při `prefers-reduced-motion` nerozbehne, ale nezmizi. Blok v `preview/pohyb.css:3593-3606` existuje; chybi jen to, že brana media neemuluje | Spadne, az brana umi emulovat media; pomenit CSS uz neni potreba |
| `premium` | `preview/premium-nasucho.js` | Apple a premium kontrakt (`docs/apple-design.md:61`) | Zvyseny kontrast a vynucené barvy, které `preview/premium.css:214-224` uz má, ale nikdo je nemeri | Nespadne, ale chybi pokrytí |
| `console-design` | `preview/console-design-test.js` | Konzolovy design | Kontrast textu na konzolovych plochach, kde je `preview/console.css:357-359` jedina odpoved na `prefers-reduced-motion` a žádná na ostatni tři dotazy | Nespadne |
| `skeu`, `shoda`, `shoda-skeu`, `stul`, `mezery`, `kompozice` | `preview/skeu-test.js`, `preview/shoda.js`, `preview/stul.js`, `preview/mezery.js`, `preview/kompozice.js` | Geometrie a rozvrzeni v zakladnim stavu | Nic, pokud zustane vsechno v zakladnim stavu. Kdyby se zmenila vyska cehokoli, spadnou | Nespadnou, pokud se nemeni zakladni stav |
| `pipeline`, `pipeline-navigation`, `pipeline-responsive` | `preview/pipeline-design-test.cjs` | Geometrie Pipeline | To same | Nespadnou |
| `build`, `fikce` | `preview/build.py`, `preview/fikce.py` | Sestaveni a vymyslena data | Nic noveho, ale kazda nova `aria-label` v kodu prochazi `fikce.py`. Proto není 3.6a navrzen jako vymysleny prislusnik, ale jako hodnota z pole | Nespadnou, ale mohou padnout při spatnem textu |

## 6 Krok za krokem, od nejmenšího

Každý krok je samostatně dodavatelný a má svou bránou, která ho dokáže.

**Krok 1, kontrast v temné kůži, 1 soubor, 1 atribut.**
`preview/knihovna.css:4747`, `#fff` na token tuše. Podkročení 1,26:1 zmizí.
Brana: `node preview/control-states-test.js` projde, a nový
`node preview/vzhled-test.js` musí mít měření na obrazovce Sliby.
Výpočet: žádný přepis tokenu, žádná zmena rozvrhu.

**Krok 2, tvarovy nosic na ose, 1 soubor, 1 selector.**
`preview/knihovna.css:2336-2337` a `:4844-4845`. Další nosic vedle barvy.
Brana: `node preview/shoda.js --prisne`, který kresli obrazovky obchodu.

**Krok 3, pristupny nazev druhu terminu, 1 soubor.**
`preview/moduly/70-terminy.js:765-766`.
Brana: `node prime/brany.js build fikce`, protože jde o text v kodu.

**Krok 4, slovni nosic u vlastniho radku, 1 soubor.**
`preview/moduly/73-pripojeni.js:295`.
Brana: `node prime/brany.js laukonen 2>&1` neexistuje, pouzije se
`node preview/ukony-test.js`, který prochazi obrazovku Pripojeni.

**Krok 5, hotovo. Vynucené barvy na skle, 1 soubor.**
`preview/liquid-vrstva.css:377-400`, blok `forced-colors: active` nad
`prefers-reduced-transparency`. Existuje a nesmí se psát podruhé.
Brana: `node prime/brany.js liquid-zapnuti` a `node prime/brany.js vzhled`.

**Krok 6, barva textu na skle při zvysenem kontrastu, 1 soubor.**
`preview/liquid-vrstva.css:409-435`. Blok existuje a mění `border-color` a
výplň `--mat-*`, ale ne barvu pisma, což je zbytek nálezu 3.3b.
Brana: `node prime/brany.js vzhled`.

**Krok 7, zvyseny kontrast v hlavnim souboru tokenu, 1 soubor, nejvetsi.**
`preview/etalon.css`, blok `prefers-contrast: more` na `radku 1457-1470`
rozsirit o `--sk-hrana`, `--rule-d` a `--neu-ink-3`. Toto je jediny krok,
ktery muze rozborit vizualni zaklad.
Brana: `node preview/check.js` (kontrast na galerii), `node preview/elevace.js`
(stiny), `node preview/shoda.js --prisne --skeu` (skeuomorfi).

**Krok 8, pojistka na pohyb, 1 soubor z puvodních dvou.**
`preview/pohyb.css:3593-3606` je hotovo, vlastní `prefers-reduced-motion`
doplňuje. Zbývá `preview/app.css`, kde je 1 `@keyframes` a 10 zápisů
`animation:` a dosud žádný preference dotaz.
Brana: `node prime/brany.js accessibility kompozice-motion`. Pozor na
`preview/kompozice-motion-test.cjs:31`, ten vyzaduje, ze se reveal rozbehne.

**Krok 9, laťka 28 x 28 v brane, 2 soubory.**
`preview/control-states-test.js` a `preview/accessibility-nasucho.cjs`.
Mereni, ne zmena vzhledu.
Brana: ta sama, plus všechny, co meri ovládání.

**Krok 10, hotovo. Mereni kontrastu nad skutečným obsahem.**
`preview/vzhled-test.js` meri text na skle na vykreslenych pixelech s laťkou
4,5:1 (`radky 100-114`, `dekodujPng()`). Zbývá rozšířit stejnou laťku na
`forced-colors` a na barvu pisma při `prefers-contrast`.
Brana: ta sama.

**Krok 11, mereni vynucenych barev a zvyseneho kontrastu v `check.js`, 1 soubor.**
`preview/check.js`, další sloupec.
Brana: ta sama.


**Krok 13, opravit `docs/apple-design.md` a `docs/20-upgrade.md`, 2 soubory.**
Brana: `python3 preview/_pomlcky.py docs/apple-design.md docs/20-upgrade.md`.

Poradi je zamerne od nejmensiho. Krok 1 je jeden atribut, krok 7 je jediny,
ktery sahne na vizualni zaklad cele aplikace.

## 7 Rizika a otevřené otázky pro vlastníka

### 7.1 Co nemá webový ekvivalent a jaká je poctivá náhrada

Toto je ta část, kterou se nesmí zamlatit. Tvrdit, ze Papayai "splnuje HIG",
by znamenalo tvrdit něco o vecech, které web neudělá.

| Nativní chování | Proč web nemá ekvivalent | Poctivá náhrada |
| --- | --- | --- |
| Dynamic Type | Systémová velikost písma se v Safari na webu nešíří dovnitř stránky. Papayai používá Space Grotesk (`docs/apple-design.md:44`), ne systémové písmo, takže by ani při systémovém písmu nezdědila tokeny | Uvolnit `user-scalable=no` a `maximum-scale=1` v viewportu, aby šlo pismo zvětšit dvěma prsty, a nechat rozvrzeni přetékat do výšky. Změřeno, 200 % pisma nepřidá ani jedno nové přetečení mimo Pipeline, kde je přetečení už teď. Apple: "ideally ... at least 200 percent" |
| Bold Text | Systémové tučně se do vlastního písma nepromítá. `preview/etalon.css:622-624` drží váhu 400 na mikropopiscích ručně | Nepředstírat to. Tučně zůstává volba designu, jako dosud, a Apple to v `typography#Using-custom-fonts` dovoluje: "System fonts automatically support Dynamic Type ... and respond when people turn on accessibility features, such as Bold Text" říká, že to dělá systémové písmo, ne každé |
| Reduce Motion na iOS | WebKit `prefers-reduced-transparency` nečte vůbec, `preview/etalon.css:1404-1409` to má zapsané s odkazem na webkit.org/b/175497. `prefers-reduced-motion` a `prefers-contrast` WebKit čte | Tohle je opravené ručním přepínačem `body.plochy`, který už existuje (`preview/liquid-vrstva.css:195-205`, brána `liquid-zapnuti`). Žádná webová náhrada není lepší než přepínač, který vlastník zná |
| Vynucené barvy systému | iOS má Reduce Transparency jako volbu, ne jako režim vynucených barev. `forced-colors` je vlastnost prohlížeče a Windows | `forced-colors` zůstává jako pojistka pro cizí platformy, ne jako náhrada za Apple nastavení. Jeho úkolem je být poslední brána, ne hlavní mechanismus. Hlavní mechanismus musí být druhý nosič informace, tvar nebo slovo |
| VoiceOver popisky | Safari na webu má VoiceOver, ale `aria-label` musí být napsaný ručně, žádný systémový automatismus není | Každý stav, který dnes nese jen barva, dostane slovo. Konkrétně `preview/moduly/70-terminy.js:765` a `preview/knihovna.css:2336`. Apple: "Describe your app's interface and content for VoiceOver" |
| Haptika | `navigator.vibrate` je mimo Safari na iOS. Mimo toho haptika v Papayai **je**, a to už od dřív, ne od kroku 2. `preview/zvuk.js:204-205` ji volá, soubor je v sestavení (`preview/build.py:1561`) a volají ho 240 míst po modulech | Tohle je opravené, ale opravené špatně a je to třeba zapsat. **Věta z 28. září, že "haptika ne", byla nepravdivá.** Chyběl přepínač, ne haptika. Krok 2 z `10-technologies.md` přidal přepínač Haptics do harmoniky Přístroj v `preview/screens/13-nastaveni.html:732-736` a podmínku v `preview/zvuk.js:217`. Výchozí stav zůstal zapnutý, aby nikdo nepřišel o vibraci. Apple: "consider pairing that sound with matching haptics" je "consider", ne povinnost, a to platí dál. **HIG to neřeší** pro web, kde haptika není dostupná. Zařízení bez API bylo ověřeno zvlášť, viz 7.4 |
| Assistive Access | Je to systémová aplikace, která si přepisuje rozvržení cizí aplikace. Web v Safari běží uvnitř jednoho AssistantAccess kontejneru | Netýká se. Papayai má jednu obrazovku na jednu práci, `accessibility#Cognitive` "Identify the core functionality of your app" je v podstatě to, co už dělá |
| Časové skrytí | Systémová automatická zavíračka nemá ekvivalent | `accessibility#Cognitive`: "Prefer dismissing views with an explicit action". Dnes se všechno zavírá tlačítkem, to je splněné |

### 7.2 Otevřené otazky

1. **Uvolnit `user-scalable=no`?** Změřeno, rozvrzení vydrží (3.8b), ale
   `preview/accessibility-nasucho.cjs:30` to má zapsané jako povinnost a
   `preview/accessibility-nasucho.cjs:31` záměrně zamyká i multi-touch.
   Záměr zámku je ergonomický, důvod citace je přístupnostní. Je to věc
   vlastníka, ne věc práce. Pokud se uvolní, spadne brána `accessibility` a
   musí se přepsat její úvodní věta na `prime/brany.js:76`.
2. **Má být druhá laťka 28 x 28 závazná?** Apple ji uvádí jako "Minimum
   control size". Osm tříd ji dnes nesplňuje. Závazná by znamenala zvětšit
   přepínače, budík, skládače a dva odkazy na stažení, což mění rozvržení na
   Slibách, v Kase a na Soukromí.
3. **Je `forced-colors` v Papayaji vůbec správná volba?** Apple o něm nic
   neví. Kdyby se z `preview/etalon.css:1431` a `preview/povel.css:307` a
   `preview/tabulka.css:416` a `preview/premium.css:218` a
   `preview/seo-public.css:40` odstranila, zbylo by jen
   `preview/liquid-vrstva.css`, a to je krok 5. Dnes to dělá něco užitečného
   pro cizí platformy, takže doporučení je nechat, ale dokumentovat, že to je
   volba Papayaye, ne citace z Apple.
4. **Který z osmi pod-28 cílů jsou vlastně ovládací prvky?** `svg.kresba.budik`
   má `aria-label` a je to zobrazení stavu, ne ovládání. Odkaz na stažení IPA
   a DMG jsou odkazy, kde Apple pro ovládací prvek 28 x 28 nepožaduje, ale
   odkaz je odkaz. Zbývají `q-radio` a `q-vypinac`, a ty jsou ovládací prvky
   a Apple pro ně onu laťku píše.
5. **Měří se kontrast textu na skle, nebo se to nechá?** Krok 10 je jediný,
   který je poctivý. Dnešní 14,92:1 je pravda pro prazdnou obrazovku a nepravda
   pro obrazovku s obsahem. Pokud se to neměří, pak hodnota v tomto dokumentu
   je jen orientační, a to musí být napsané.
6. **Kde končí `docs/apple-design.md`?** Dnes cituje `awesome-design-md`, tedy
   rozbor webu, ne HIG (`docs/apple-design.md:3-5`). Pokud má být Papayai
   citován z Apple, musí se zdroj přepsat na přímé citace z HIG s URL, jako
   v tomto dokumentu. Body 1 az 12 se po záměně musejí zkontrolovat, protože
   dnes mluví o věcech, kterých HIG v téhle podobě nestaví.

7. **Materiál `chyba` hlásí chybu jen hmatem, takže vypnutá haptika
   z něj dělá ticho.** `preview/zvuk.js:190` má pro `chyba` zvuk `null`,
   haptiku `[22, 60, 22]`, a `cvak('chyba')` volá 25 míst. Kdo má přepínač
   haptiky vypnutý **a** zvuk vypnutý, což je po kroku 2 možné v obou
   případech, dostane úplné ticho, i když appka právě odmítla uložit.
   Přepínač haptiky byl zapnutý, takže je to věc, kterou musí někdo
   dodělat. Změna, která by to vyřešila, patří do `chyba` v
   `preview/zvuk.js` a musí ji vlastník potvrdit, protože zvuk chyby je
   záměrný. **Neděláno, a to záměrně.**

### 7.3 Haptika a hlas: dvě věci, které se v repu nesčítají, a proč

**VIBRACE A ČTENÍ NAHLAS SE V REPU NESČÍTÁJÍ, PROTOŽE ČTENÍ NAHLAS V
REPU NENÍ.** Grep na `speechSynthesis`, `webkitSpeechSynthesis`,
`SpeechSynthesisUtterance`, `getVoices`, `speak(` a `voiceuri` přes celý
repozitář bez `.worktrees/` vrací nulu výskytů. Aplikace nemá žádný
hlasový výstup. Jediné, co vypadá jako hlas, je `rekni()` na
`preview/app.js:1351`, a ten je viditelný štítek `hlaska`, který vyjede a
zase schová, ne mluvení. Sloveso `hlas` a `voice` v repu znamená vstup,
tedy nahrávání hlasu do zápisu (`preview/moduly/30-zapis.js:298` čte
`window.SpeechRecognition`), nikoli výstup.

**PROČ TO NENÍ JEN ŠŤÁSTÍ.** `accessibility#Hearing` na
`05-accessibility.md:183-186` říká opak, ne zákaz: "Use haptics in
addition to audio cues ... consider pairing that sound with matching
haptics". To je *consider*, ne povinnost, a je to v souladu s tím, že
každá věc v Papayai má nejvýše jednoho nosiče, ne dva zároveň. Kdyby
Papayai někdy přidala mluvení, musí se to rozhodnout znovu a zapsat to
sem. Do té doby je toto odpověď na otázku "co kdyby": nic, protože druhý
kanál v repu neexistuje.

**ZAŘÍZENÍ BEZ `navigator.vibrate`.** Safari na iOS metodu nemá, a tam
haptika zapnout nejde. Řádek Haptics má proto `data-p="radekHaptika"` a
je schovaný, dokud `haptikaJde()` v `preview/moduly/50-system.js:606`
neřekne, že API existuje. **Ověřeno 2. října 2026 nad sestaveným
`index.html` v Chromium s metodou smazanou z `Navigator.prototype` před
načtením stránky:** `typeof navigator.vibrate` je `undefined`, řádek zůstal
schovaný, stav v datech se nezměnil, `cvak('kov')` i `cvak('chyba')`
proběhly bez jediné chyby na stránce a nula `pageerror`. Podmínka
`if (h && navigator.vibrate)` na `preview/zvuk.js:214` je beze změny, takže
bez API se nikdy nepokusí volat to, co tam není. To je ta chyba, na
které dnes spadla jiná brána, a tady je vyřazená dopředu.

### 7.4 Co tenhle plan zavazuje

Tři veci, které se nesmí zapomenout, az bude hotovo.

**Laťka 4,5:1 platí ve všech čtyřech kombinacích.** Dne, Noc, se sklem,
bez skla, plus navíc pět kombinací s vynucenými barvami a zvýšeným kontrastem.
Dnes se měří čtyři. Každá nová, která se přidá, musí měřit všechny.

**Každý stav musí mít dva nosiče.** Ne barva a nic. Barva a tvar, nebo
barva a slovo, nebo tvar a slovo. `preview/screens/24-terminy.html:392-409` a
`preview/grafy.css:1415-1417` ukazují, že se to umí. Zbytek musí dohnat.

**Pohyb se nesmí vrátit.** `preview/etalon.css:1696-1701` zaznamenalo, že
`prefers-reduced-motion` jednou v repu zakázán byl a pak to byl zakáz, který
nepřežil. Krok 8 dělá z plastu v `preview/surface.css:342-346` věc, kterou
nemůže jeden zapomenutý soubor zrušit.
