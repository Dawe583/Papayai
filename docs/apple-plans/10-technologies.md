# 10. Technologie: co si web z Apple může vzít

Papayai o tomhle oddílu rozhoduje, kde končí webová větev a začíná
nativní. Odpověď je ostrá: skoro všechno, co Apple popisuje v
Technologies, je nativní jen na papíře a na webu jen přiblížené nebo
vůbec nevyjádřitelné. Web si z Apple smí vzít tři věci: tvar pravidla,
měřené čísla a zákaz. Zbytek je kód, který by se psal dvakrát.

Dokument nic nemění. Popisuje stav, vyjádřitelnost a návrh brán.

> Každé číslo v tomhle plánu je z 28. září 2026, když je uvedeno bez jiného data. Opravy po tomto dni mají své vlastní datum a zůstávají ve větě vedle staršího údaje, aby šlo poznat, kde se plán rozešel s kódem. Když se měří znovu, je zapiš nové číslo s novým datem a staré nech být.

## 0. Zdroje a jak se četly

Appleho dokumentace je JavaScriptová aplikace a prosté HTML je prázdné.
Text se bere z JSONu, který aplikace načítá, a jde o stejný zdroj jako
stránka:

```
https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<slug>.json
```

Citace v tomhle dokumentu jsou z `primaryContentSections` a z `abstract`
uveřených položek, doslova, bez překladu.

**Tři zadané stránky nejsou zdrojem pravidel, ale rejstříky.**
Naměřeno na `primaryContentSections`:

| Stránka | uzlů `type: text` | uzlů v `references` | Co v ní je |
| --- | --- | --- | --- |
| `technologies.json` | 0 | 92 | mřížka 28 odkazů a jejich anotace |
| `getting-started.json` | 0 | 32 | mřížka 9 odkazů a jedna věta |
| `designing-for-ios.json` | 81 | 29 | 5 vět o zařízení a 5 pravidel |

`technologies.json` tedy **žádné návrhové pravidlo neobsahuje**, jen
hesla, a totéž `getting-started.json`. Jediné pravidlo ze tří stále v
zadaném seznamu, `designing-for-ios.json`, má 5 pravidel, z nichž dvě
jsou o Dark Mode a Dynamic Type. Proto jsem dolů stáhl i stránky
jednotlivých technologií, které zadání výslovně jmenovalo. Bez toho
by tabulka v oddílu 3 měla skoro padesát řádků "HIG to neřeší",
což by nebyla pravda, jen neznalost.

| slug | HTTP | bajtů |
| --- | --- | --- |
| `sf-symbols` | 200 | 73782 |
| `icons` | 200 | 78412 |
| `app-icons` | 200 | 46336 |
| `playing-haptics` | 200 | 51525 |
| `widgets` | 200 | 142173 |
| `live-activities` | 200 | 98950 |
| `notifications` | 200 | 43985 |
| `keyboards` | 200 | 66400 |
| `virtual-keyboards` | 200 | 21895 |
| `activity-views` | 200 | 26568 |
| `dark-mode` | 200 | 38687 |
| `accessibility` | 200 | 85010 |
| `designing-for-ios` | 200 | 22510 |
| `getting-started` | 200 | 16754 |
| `technologies` | 200 | 45051 |

`haptics` a `web-and-email` vracejí 404. Haptika má slug
`playing-haptics`. Webová varianta HIG neexistuje: **HIG to neřeší**,
viz oddíl 2.

**Pomlčky v citacích.** Skill `papayai-pomlcky` zakazuje U+2010 az
U+2015 a U+2212 kdekoliv v repozitáři. Kde citace v originále stojí
mezi dvěma úseky na em pomyšlce, je rozdělena na dva úseky a pomyšlka
vynechána. Citace je jinak doslovná.

## 1. Co Apple vlastně píše o webu

Počítáno na třinácti stažených stránkách, hledáno na case:

| Stránka | výskyt `web` | výskyt `browser` |
| --- | --- | --- |
| `sf-symbols` | 0 | 0 |
| `icons` | 0 | 0 |
| `app-icons` | 0 | 0 |
| `playing-haptics` | 0 | 0 |
| `widgets` | 0 | 0 |
| `live-activities` | 0 | 0 |
| `notifications` | 0 | 0 |
| `keyboards` | 0 | 0 |
| `virtual-keyboards` | 0 | 0 |
| `activity-views` | 1 | 0 |
| `dark-mode` | 0 | 0 |
| `accessibility` | 0 | 0 |
| `designing-for-ios` | 1 | 0 |

Tři výskyty dohromady, a ani jeden není pravidlo pro web:

- `activity-views`: "share a webpage with a specific social media
  service" (příklad vlastního rozšíření)
- `designing-for-ios`: "people can spend an hour or more browsing the
  web" (popsání chování uživatele)
- `technologies`: "Apple Pay is a secure, easy way to make payments for
  physical goods and services, donations, and subscriptions in apps and
  in any browser.", "A map displays outdoor or indoor geographical
  data in your app or on your website.", "Sign in with Apple provides
  a fast, private way to sign into apps and websites"

Ani jedno z těch tří není návrhové pravidlo. **Výsledek: HIG nemá
žádnou webovou návrhovou kapitolu.** Každé pravidlo, které použijeme,
je tedy pravidlo pro nativní platformu a jeho použití na webu je
vždy rozhodnutím Papayaye, ne splněním HIG. Tady je to poprvé
vyslovené a je to věta, na kterou stojí celý oddíl.

## 2. Pravidla Apple, citace a zdroje

### 2.1 Značky a ikony rozhraní

`https://developer.apple.com/design/human-interface-guidelines/sf-symbols`

> "SF Symbols provides thousands of consistent, highly configurable
> symbols that integrate seamlessly with the San Francisco system font,
> automatically aligning with text in all weights and sizes."

> "You can use a symbol to convey an object or concept wherever
> interface icons can appear, such as in toolbars, tab bars, context
> menus, and within text."

> "Availability of individual symbols and features varies based on the
> version of the system you're targeting."

> "Each symbol is also available in three scales: small, medium (the
> default), and large."

> "Be sure to understand the terms and conditions for using SF Symbols,
> including the prohibition against using symbols" [pomyšlka vynechána]
> "or images that are confusingly similar" [pomyšlka vynechána] "in app
> icons, logos, or any other trademarked use."

> "Don't design replicas of Apple products."

`https://developer.apple.com/design/human-interface-guidelines/icons`

> "An effective icon is a graphic asset that expresses a single concept
> in ways people instantly understand."

> "Maintain visual consistency across all interface icons in your app."

> "Whether you use only custom icons or mix custom and system-provided
> ones, all interface icons in your app need to use a consistent size,
> level of detail, stroke thickness (or weight), and perspective."

> "In general, match the weights of interface icons and adjacent text."

> "If you create a custom interface icon, use a vector format like PDF
> or SVG."

### 2.2 Ikona aplikace

`https://developer.apple.com/design/human-interface-guidelines/app-icons`

> "A unique, memorable icon expresses your app's or game's purpose and
> personality and helps people recognize it at a glance."

> "In iOS, iPadOS, and macOS, icons are square, and the system applies
> masking to produce rounded corners that precisely match the curvature
> of other rounded interface elements throughout the system and the
> bezel of the physical device itself."

> "The system automatically scales your icon to produce smaller variants
> that appear in certain locations, such as Settings and notifications."

> "In iOS, iPadOS, and macOS, people can choose whether their Home
> Screen app icons are default, dark, clear, or tinted in appearance."

> "You can design app icon variants for every appearance variant, and
> the system automatically generates variants you don't provide."

> "Keep your icon's features consistent across appearances."

> "Avoid using black for your icon's background."

> "Let the system handle blurring and other visual effects."

Tabulka rozměrů, doslova:

> "Platform Layout shape Icon shape after system masking Layout size
> Style Appearances iOS, iPadOS, macOS Square Rounded rectangle
> (square) 1024x1024 px Layered Default, dark, clear light, clear dark,
> tinted light, tinted dark tvOS Rectangle (landscape) Rounded
> rectangle (rectangular) 800x480 px Layered (Parallax) N/A visionOS
> Square Circular 1024x1024 px Layered (3D) N/A watchOS Square Circular
> 1088x1088 px Layered N/A"

> "App icons support the following color spaces: sRGB (color) Gray
> Gamma 2.2 (grayscale) Display P3 (wide-gamut color in iOS, iPadOS,
> macOS, tvOS, and watchOS only)"

### 2.3 Haptika

`https://developer.apple.com/design/human-interface-guidelines/playing-haptics`

> "Playing haptics can engage people's sense of touch and bring their
> familiarity with the physical world into your app or game."

> "Use system-provided haptic patterns according to their documented
> meanings."

> "People recognize standard haptics because the system plays them
> consistently on interactions with standard controls."

> "Use haptics consistently throughout your app or game."

> "If a haptic doesn't reinforce a cause-and-effect relationship, it
> can be confusing and seem gratuitous."

> "In most apps, prefer playing short haptics that complement discrete
> events."

> "Make haptics optional."

> "Let people turn off or mute haptics, and make sure people can still
> enjoy your app or game without them."

Seznam systémových vzorů pro podporované iPhony, doslova:

> "Use standard UI components" [pomyšlka vynechána] "that play
> Apple-designed system haptics by default."

> "Notification haptics provide feedback about the outcome of a task or
> action"

> "Success." / "Warning." / "Error."

> "Impact haptics provide a physical metaphor you can use to complement
> a visual experience."

> "Light." / "Medium." / "Heavy." / "Rigid." / "Soft."

> "Selection haptics provide feedback while the values of a UI element
> are changing."

### 2.4 Widgety

`https://developer.apple.com/design/human-interface-guidelines/widgets`

> "A widget provides quick access to essential information and focused
> interactions from your app or game in additional contexts."

> "WidgetKit" [pomyšlka vynechána] "Extend the reach of your app by
> creating widgets, watch complications, Live Activities, and
> controls."

> "Prefer dynamic information that changes throughout the day."

> "If a widget's content never appears to change, people may not keep
> it in a prominent position."

> "Replicating an app icon offers little additional value, and people
> may be less likely to keep it on their screens."

> "Plan your widget's timeline to show timely, relevant information
> using dynamic views, and update the timeline when things change."

> "Accessory widgets display a very limited amount of information"

### 2.5 Live Activities

`https://developer.apple.com/design/human-interface-guidelines/live-activities`

> "A Live Activity lets people track the progress of an activity,
> event, or task at a glance."

> "Offer Live Activities for tasks and events that have a defined
> beginning and end."

> "Live Activities work best for tracking short to medium duration
> activities that don't exceed eight hours."

> "Don't use a Live Activity to display ads or promotions"

> "Avoid displaying sensitive information."

> "Don't use the entire app icon."

> "If you include a logo mark, display it without a container."

### 2.6 Oznámení

`https://developer.apple.com/design/human-interface-guidelines/notifications`

> "A notification gives people timely, high-value information they can
> understand at a glance."

> "Before you can send any notifications to people, you have to get
> their consent"

> "Avoid sending multiple notifications for the same thing, even if
> someone hasn't responded."

> "Avoid including sensitive, personal, or confidential information in
> a notification."

> "Use an alert" [pomyšlka vynechána] "not a notification" [pomyšlka
> vynechána] "to display an error message."

> "Although people might also want a vibration to accompany alert
> sounds, you can't provide such a vibration programmatically."

> "Use title-style and no ending punctuation."

### 2.7 Klávesnice

`https://developer.apple.com/design/human-interface-guidelines/keyboards`

> "A physical keyboard can be an essential input device for entering
> text, playing games, controlling apps, and more."

> "Apple defines standard keyboard shortcuts to work consistently
> across the system and most apps, helping people transfer their
> knowledge to new experiences."

> "Respect standard keyboard shortcuts."

> "In general, don't repurpose standard keyboard shortcuts for custom
> actions."

> "Prefer the Command key as the main modifier key in a custom keyboard
> shortcut."

> "Avoid using the Control key as a modifier."

> "If you use more than one modifier key in a custom shortcut, always
> list them in this order: Control, Option, Shift, Command."

> "Let the system localize and mirror your keyboard shortcuts as
> needed."

> "Support Full Keyboard Access when possible."

`https://developer.apple.com/design/human-interface-guidelines/virtual-keyboards`

> "On devices without physical keyboards, the system offers various
> types of virtual keyboards people can use to enter data."

> "Choose a keyboard that matches the type of content people are
> editing."

> "When you specify a semantic meaning for a text input area, the
> system can automatically provide a keyboard that matches the type of
> input you expect"

> "Consider customizing the Return key type if it helps clarify the
> text-entry experience."

> "A virtual keyboard doesn't support keyboard shortcuts."

> "Provide an obvious and easy way to switch between keyboards."

> "Avoid duplicating system-provided keyboard features."

### 2.8 Sdílení

`https://developer.apple.com/design/human-interface-guidelines/activity-views`

> "An activity view" [pomyšlka vynechána] "often called a share sheet"
> [pomyšlka vynechána] "presents a range of tasks that people can
> perform in the current context."

> "Use the Share button to display an activity view."

> "People are accustomed to accessing system-provided activities when
> they choose the Share button."

> "Avoid confusing people by providing an alternative way to do the
> same thing."

> "If you need to create a custom interface icon, center it in an area
> measuring about 70x70 pixels."

> "Write a succinct, descriptive title for each custom action you
> provide."

> "Avoid including your company or product name in an action title."

### 2.9 Tmavý režim

`https://developer.apple.com/design/human-interface-guidelines/dark-mode`

> "Dark Mode is a systemwide appearance setting that uses a dark color
> palette to provide a comfortable viewing experience tailored for
> low-light environments."

> "In iOS, iPadOS, macOS, and tvOS, people often choose Dark Mode as
> their default interface style, and they generally expect all apps and
> games to respect their preference."

> "Avoid offering an app-specific appearance setting."

> "In addition to using one mode or the other, people can choose the
> Auto appearance setting, which switches between the light and dark
> appearances as conditions change throughout the day, potentially
> while your app is running."

> "Avoid using hard-coded color values or colors that don't adapt."

> "At a minimum, make sure the contrast ratio between colors is no
> lower than 4.5:1."

> "For custom foreground and background colors, strive for a contrast
> ratio of 7:1, especially in small text."

> "Use SF Symbols wherever possible."

> "Design separate interface icons for the light and dark appearances if
> necessary."

> "Dark Mode isn't supported in visionOS or watchOS."

### 2.10 Přístupnost

`https://developer.apple.com/design/human-interface-guidelines/accessibility`

> "Ideally, give people the option to enlarge text by at least 200
> percent (or 140 percent in watchOS apps)."

> "Dynamic Type is a systemwide setting that lets people adjust the
> size of text for comfort and legibility."

Tabulka typografie, doslova:

> "Platform Default size Minimum size iOS, iPadOS 17 pt 11 pt macOS
> 13 pt 10 pt tvOS 29 pt 23 pt visionOS 17 pt 12 pt watchOS 16 pt 12
> pt"

Tabulka kontrastu, doslova:

> "Text size Text weight Minimum contrast ratio Up to 17 pts All 4.5:1
> 18 pts All 3:1 All Bold 3:1"

Tabulka velikosti ovládacího prvku, doslova:

> "Platform Default control size Minimum control size iOS, iPadOS
> 44x44 pt 28x28 pt macOS 28x28 pt 20x20 pt tvOS 66x66 pt 56x56 pt
> visionOS 60x60 pt 28x28 pt watchOS 44x44 pt 28x28 pt"

> "In general, it works well to add about 12 points of padding around
> elements that include a bezel."

> "For elements without a bezel, about 24 points of padding works well
> around the element's visible edges."

> "Convey information with more than color alone."

> "Offer visual indicators, like distinct shapes or icons, in addition
> to color to help people perceive differences in function and changes
> in state."

> "Prefer system-defined colors."

> "Support simple gestures for common interactions."

> "For interactions people do frequently in your app or game, use the
> simplest gesture possible"

> "Offer alternatives to gestures."

> "Let people control audio and video playback."

> "When this setting is active, ensure your app or game responds by
> reducing automatic and repetitive animations, including zooming,
> scaling, and peripheral motion." ( Reduce Motion )

`https://developer.apple.com/design/human-interface-guidelines/designing-for-ios`

> "Adapt seamlessly to appearance changes" [pomyšlka vynechána] "like
> device orientation, Dark Mode, and Dynamic Type" [pomyšlka
> vynechána] "letting people choose the configurations that work best
> for them."

> "Help people concentrate on primary tasks and content by limiting the
> number of onscreen controls while making secondary details and
> actions discoverable with minimal interaction."

> "it tends to be easier and more comfortable for people to reach a
> control when it's located in the middle or bottom area of the
> display"

> "With people's permission, integrate information available through
> platform capabilities in ways that enhance the experience without
> asking people to enter data."

## 3. Tabulka vyjádřitelnosti na webu

Sloupce `web` mají jen tři hodnoty: `ano`, `aproximace`, `ne`. Hodnota
`ne` znamená, že prohlížeč nemá co nabídnout a papírová shoda je nemožná.
Cena je odhad v hodinách práce, ne závazek.

| Technologie | Pravidlo Apple | web | Aproximace na webu | Cena |
| --- | --- | --- | --- | --- |
| SF Symbols (sada znaků) | "symbols that integrate seamlessly with the San Francisco system font" | ne | vlastní sada, dnes Lucide 24 px (`preview/icons/README.md`) | hotovo, 0 h |
| Vazba značky na text | "automatically aligning with text in all weights and sizes" | ne | ruční shoda tahu, měří `preview/ikony.js:1-22` | hotovo, 0 h |
| SF Pro (písmo) | San Francisco je systémové písmo | aproximace | `-apple-system` funguje jen na Apple platformě, jinde Segoe UI nebo Roboto | 0 h, ale viz rizika |
| Haptika, systémový vzor | "Use system-provided haptic patterns according to their documented meanings" | ne | `navigator.vibrate` umí jen délku, ne sílu a ne ostrost | 0 h, viz krok 2 |
| Haptika, volitelnost | "Let people turn off or mute haptics" | aproximace | chybí přepínač, haptika běží vždy (`preview/zvuk.js:27`) | 1 h |
| Ikona aplikace, tvar | "the system applies masking to produce rounded corners" | ne | systém si masku dělá sám, `maskable` v manifestu | hotovo, 0 h |
| Ikona aplikace, vzhledy | "default, dark, clear, or tinted in appearance" | ne | prohlížeč si vzhled nevolí a neříká, jaký chce | 0 h, viz krok 4 |
| Widgety | "Prefer dynamic information that changes throughout the day" | ne | PWA nemá plochu widgetů, jen `shortcuts` v manifestu | 0 h |
| Live Activities | "activities that don't exceed eight hours" | ne | ActivityKit, nativní jen | 0 h |
| Oznámení, souhlas | "you have to get their consent" | aproximace | Web Push existuje, dnes v repu žádný výskyt | 6 h, viz krok 5 |
| Oznámení, vibrace | "you can't provide such a vibration programmatically" | ne | `navigator.vibrate` je vzor, ne vibrace oznámení | 0 h |
| Klávesnice, typ pole | "the system can automatically provide a keyboard that matches the type of input" | ano | `inputmode` a `autocomplete` | 3 h, viz krok 1 |
| Klávesnice, klávesa Enter | "Consider customizing the Return key type" | ano | `enterkeyhint` | 1 h, viz krok 1 |
| Klávesnice, zkratky | "Respect standard keyboard shortcuts" | ne | macOS si Ctrl a Cmd plete, iOS Safari klávesu nechytí | 0 h |
| Klávesnice, vlastní | "A virtual keyboard doesn't support keyboard shortcuts" | ne | `navigator.virtualKeyboard` není všude, viz otevřená otázka 6 | 0 h |
| Sdílení, share sheet | "Use the Share button to display an activity view" | aproximace | `navigator.share` není v repu, dnes žádný výskyt | 4 h, viz krok 3 |
| Sdílení, vlastní akce | "center it in an area measuring about 70x70 pixels" | ne | rozšíření sdílení na webu neexistuje | 0 h |
| Tmavý režim | "they generally expect all apps and games to respect their preference" | ano | `prefers-color-scheme` plus třída, hotovo | hotovo, 0 h |
| Tmavý režim, vlastní přepínač | "Avoid offering an app-specific appearance setting" | ne | přepínač existuje (`preview/data.js:250`), chyba pravidla, viz brány | 2 h, rozhodnutí |
| Přístupnost, Dynamic Type | "enlarge text by at least 200 percent" | ne | prohlížeč nezná Dynamic Type, jediná náhrada je zoom a ten je zakázaný | 5 h, viz krok 6 |
| Přístupnost, Reduce Motion | "ensure your app or game responds by reducing automatic and repetitive animations" | ano | `prefers-reduced-motion`, brána už to vynucuje | hotovo, 0 h |
| Přístupnost, kontrast | "no lower than 4.5:1" | ano | měří se na pixelech, `preview/check.js` | hotovo, 0 h |
| Přístupnost, velikost prvku | "iOS, iPadOS 44x44 pt 28x28 pt" | ano | `preview/projdi.js`, 44 bodů dnes platí | hotovo, 0 h |
| Přístupnost, VoiceOver | "a screen reader that lets people experience your app's interface without needing to see the screen" | aproximace | ARIA na webu, hlasové popisky jiným systémem | 4 h, viz krok 7 |
| Přístupnost, barva navíc | "in addition to color to help people perceive differences" | ano | tvary a značky, `docs/03-design.md` bod 2 | hotovo, 0 h |

Souhrn: z 25 řádků je `ne` třináct, `aproximace` pět, `ano` sedm.
Třináct `ne` je vysvětlení, proč Papayai nepřebírá do webové větve nic
z WidgetKit, ActivityKit, UserNotifications, Taptic Engine, Core
Haptics ani Share Extension. Žádný z těchto frameworků nemá webovou
podobu a žádná náhrada by nebyla ta samá věc.

## 4. Co dnes web používá

### 4.1 Písmo

Aplikace má dva písmové systémy, ne jeden.

| Kde | Deklarace | Co to je |
| --- | --- | --- |
| `preview/etalon.css:102-106` | `@font-face "Space Grotesk"`, `font-weight: 300 700`, base64 WOFF2 | přibalený subset latin a latin-ext, licence OFL v `preview/pismo/README.md` |
| `preview/etalon.css:1788` | `"Space Grotesk", Inter, -apple-system, system-ui, sans-serif` | tělo, zdroj pravdy |
| `preview/etalon.css:2929` | `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace` | `.ascii`, záměrně jiná rodina |
| `preview/surface.css:132` | `--surface-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` | vrstva Surface, **systémové písmo** |
| `preview/surface.css:133` | `--surface-display: "Space Grotesk", sans-serif` | titulky Surface |
| `preview/chart-design.css:17` | `--chart-font: "Space Grotesk", -apple-system, BlinkMacSystemFont, sans-serif` | grafy, bez Interu |
| `preview/print.css:181` | `"Space Grotesk", Inter, system-ui, sans-serif` | tisk |
| `preview/build.py:1655,1663` | `"Space Grotesk", Inter, system-ui, sans-serif` | galerie, bez `-apple-system` |

**Odpověď na otázku ze zadání.** Web používá Space Grotesk a **ano,
přepadává na systémové písmo**. K přímému padání na systémové písmo
dochází ve čtyřech místech:

1. `preview/surface.css:132` je deklarováno jako systémové písmo
   přímo, takže na iPhone, iPad a Macu sedí **přímo SF Pro**. Na
   Windows sedí Segoe UI, na Androidu Roboto. Papayai má v tomhle
   místě dvě různé podoby rozhraní podle zařízení.
2. `preview/etalon.css:1788` má `-apple-system` až za Interem, takže
   náhrada se použije jen když chybí Space Grotesk i Inter.
3. `preview/chart-design.css:17` nemá Inter, takže padá o dva kroky
   dřív.
4. `preview/build.py:1655,1663` (galerie) nemá `-apple-system` vůbec.

SF Pro jako **samostatný webfont** v repozitáři není a být nemůže.
Appleho licence písma to neumožňuje a Apple je na webu neposkytuje.
Jediná poctivá náhrada je `-apple-system`, tedy systémové písmo
zařízení, a ta je dostupná jen tam, kde systém SF Pro skutečně má.
Zbytek je `preview/etalon.css:1788` jedno pravidlo a nic jiného.

Rozdíl je v repozitáři vidět. `preview/pismo/README.md:50-56` popisuje
přesně past, do které by padlo každé měření šířky písma bez
`document.fonts.check()`.

### 4.2 Ikony rozhraní

Jeden zdroj, dvě sady, žádná Apple.

| Sada | Kde | Detaily |
| --- | --- | --- |
| ovrysové značky | `preview/ikony.js`, cesty ve `preview/icons.js` | Lucide 1.47.0, mřížka 24, tah 2, `currentColor`, licence ISC, `preview/icons/README.md` |
| logotyp a medailon | `preview/etalon.css` (`--logo`, `--logo-svg`) | vykresluje `preview/icons.js:1-4` |
| ikony webové | `icons/` | generuje `node preview/icons.js`, 5 souborů |
| ikona nativní | `ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/` | 11 PNG, generuje `ios/Papayai/pripravit.sh` |

Rozhodnutí je v repu zapsané a je jednoznačné,
`preview/ikony.js:15`:

> "Kopirovat se smi jen Lucide (ISC), Apple SF Symbols nikdy."

Toto rozhodnutí **tentle plán nemění a nesmí**. Je v souladu s HIG:
Apple zakazuje použití symbolů v obchodních značkách
("the prohibition against using symbols", oddíl 2.1) a Lucide je
svobodná geometrie ve vlastní mřížce. Co z toho plyne: SF Symbols se
do Papayaye neportují ani náhradou.

### 4.3 Ikona aplikace, naměřeno

Webová, `icons/`:

| Soubor | Rozměr | barevný typ | bajtů |
| --- | --- | --- | --- |
| `favicon-32.png` | 32x32 | 2 (RGB) | 817 |
| `icon-180.png` | 180x180 | 2 (RGB) | 10315 |
| `icon-192.png` | 192x192 | 6 (RGBA) | 13610 |
| `icon-512.png` | 512x512 | 6 (RGBA) | 67408 |
| `icon-maskable.png` | 512x512 | 2 (RGB) | 54469 |

Manifest `manifest.webmanifest` je připojený na `preview/build.py:1568`,
`apple-touch-icon` na `preview/build.py:1569`, favicon na
`preview/build.py:1570`. Manifest má `purpose: maskable` u jednoho
souboru, zbytek `any`. **Sada tedy existuje a je úplná pro dnešní
prohlížeč.** Chybí podle Apple jen vzhledy, a to je věc nativní
brány, viz oddíl 6.

Nativní, `AppIcon.appiconset/`:

| Soubor | Rozměr | barevný typ | bajtů |
| --- | --- | --- | --- |
| `papayai-1024x1024-ios.png` | 1024x1024 | 2 (RGB) | 142363 |
| `papayai-128x128@1x.png` | 128x128 | 6 (RGBA) | 5961 |
| `papayai-128x128@2x.png` | 256x256 | 6 (RGBA) | 19047 |
| `papayai-16x16@1x.png` | 16x16 | 6 (RGBA) | 513 |
| `papayai-16x16@2x.png` | 32x32 | 6 (RGBA) | 1028 |
| `papayai-256x256@1x.png` | 256x256 | 6 (RGBA) | 19047 |
| `papayai-256x256@2x.png` | 512x512 | 6 (RGBA) | 70338 |
| `papayai-32x32@1x.png` | 32x32 | 6 (RGBA) | 1028 |
| `papayai-32x32@2x.png` | 64x64 | 6 (RGBA) | 2232 |
| `papayai-512x512@1x.png` | 512x512 | 6 (RGBA) | 70338 |
| `papayai-512x512@2x.png` | 1024x1024 | 6 (RGBA) | 173572 |

Rozměr 1024x1024 sedí na tabulku Apple ("1024x1024 px" pro
iOS, iPadOS a macOS). Barva 2 u telefonu znamená žádný alfa kanál,
což je přesně to, co `ios/Papayai/store.py:182` a
`ios/Papayai/nasucho.py:176` hlídají kvůli ITMS-90717. Deset
souborů má alfu, protože jde o `idiom: mac`, kde zaoblení nese soubor
a ne systém, což `ios/Papayai/nasucho.py:157-159` říká výslovně.

Co v sadě **chybí** podle dnešního Apple:

1. Žádný vzhled dark, clear ani tinted. Apple to vyžaduje jako
   možnost, ne jako povinnost ("You can design app icon variants for
   every appearance variant").
2. Žádná vrstvená ikona. Apple píše "Layered" ve sloupci Style.
3. Žádný watchOS ani visionOS idiom, což odpovídá zvolenému scope.
4. Žádná alternativní ikona, což je volitelné ("Consider offering
   alternate app icons").

Bod 1 a 2 jsou designová práce, ne kód. Bod 3 je věc NAT-01
(platform scope). Bod 4 není potřeba.

### 4.4 Co v repu chybí, ale Apple to má

Grep přes `preview/` (bez `.worktrees/`) pro čtyři platformní
schopnosti: **nula výskytů** všech čtyř.

| Schopnost | Výskyt v `preview/` | Poznámka |
| --- | --- | --- |
| `navigator.share` | 0 | sdílení ve webové větvi neexistuje |
| `Notification`, `pushManager`, `showNotification` | 0 | žádné oznámení |
| `navigator.virtualKeyboard` | 0 | vlastní klávesnice neexistuje |
| `navigator.vibrate` | 1, `preview/zvuk.js:204` | haptika existuje, viz 4.5 |

### 4.5 Haptika, jak je dnes

`preview/zvuk.js:184-196` má tabulku `HMAT` se sedmi materiály:

```js
guma: 8, kov: 18, tik: 4, medailon: [14, 26, 6],
cedule: null, mechanika: [10, 40, 10], chyba: [22, 60, 22]
```

`preview/zvuk.js:204-205` je volá přes `navigator.vibrate`. Prohlížeč
neumí sílu ani ostrost, takže "kov" je delší pulz a "chyba" dvojitý
pulz s mezerou, což `preview/zvuk.js:180-183` popisuje sám.

Hodnocení proti HIG: **jména materiálů neodpovídají významu
systémových vzorů.** Apple říká "If the documented use case for a
pattern doesn't make sense in your app or game, avoid using the
pattern to mean something else." Papayai si vzory jmenuje podle
materiálu (`docs/11-pojmenovani.md`), tedy podle toho, jak zní. Pro
člověka je "guma" stejné potvrzení jako "Success", takže rozpor není
cítit, ale mapa významu v kódu chybí a to je věc, kterou HIG vlastně
chce.

Chybějící je přepínač. `preview/zvuk.js:27`:

> "týká se jen zvuku, haptika běží vždycky"

Apple to vyžaduje výslovně. `preview/data.js:250` má `skin: 'auto'`
a `preview/data.js:267` `svetlo: true`, ale žádný `haptika: false`.
Brána `ios` ani `vzhled` to nechytí.

## 5. Změny, které se dají udělat ve webové větvi

Tabulka je pro pořadí práce. Každý řádek má důvod v citaci.

| Soubor | Co se mění | Proč (citace) | Riziko |
| --- | --- | --- | --- |
| `preview/screens/34-prihlaseni.html:298` | `font-family` ve slovní značce SVG změnit z `system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif` na `inherit` | "Maintain visual consistency across all interface icons in your app" ne, ale jde o konzistenci sazby; dnes je to jediné místo, kde logotyp kreslí cizí písmo vedle Space Grotesku | nízké, ale měření šířky loga v `preview/shoda.js` může přesunout pixel |
| `preview/chart-design.css:17` | doplnit `Inter` mezi Space Grotesk a `-apple-system`, aby graf padal stejně jako tělo | "Maintain visual consistency across all interface icons in your app" ve variantě pro sazbu; dnes graf padá o dva kroky dřív než tělo | nízké, zásah do šířky popisků v grafech, brána `grafy` |
| `preview/build.py:1655,1663` | doplnit `-apple-system` do galerie, aby se chovala jako appka | stejná jednotná sazba | velmi nízké, galerie se měří `shoda-skeu` |
| `preview/etalon.css:1788` | **nepřidávat** SF Pro jako webfont; místo toho doplnit `Inter` už je, takže nic. Změna je jen komentář, že `-apple-system` je jediná náhrada | "Integrate seamlessly with the San Francisco system font" nelze splnit mimo Apple platformu, **HIG to neřeší** | nulové, ale bez zápisu se to zopakuje |
| `preview/zvuk.js:27,204` | přidat `haptika: false` do výchozího nastavení a podmínit `navigator.vibrate` | "Let people turn off or mute haptics, and make sure people can still enjoy your app or game without them." | střední, dotkne se `preview/data.js:633` seznamu zařízeních klíčů a obrazovky Nastavení |
| `preview/data.js:250,264,633` | nový klíč `haptika` ve výchozím nastavení a v `ZARIZENI_KLICE` | stejná citace | střední, viz brána `vzhled` |
| `preview/build.py:1660` | viewport už je `width=device-width, initial-scale=1, viewport-fit=cover`, tedy `maximum-scale=1` a `user-scalable=no` jsou pryč. Beze změny | "Ideally, give people the option to enlarge text by at least 200 percent" | nulové. Záměna proběhla podle D16 v `docs/rebuild/decisions.md:278-282`, `touch-action: pan-x pan-y` je z `html` odebraný (`preview/app.css:28-35`) a brána `accessibility` tvrdí opak (`preview/accessibility-nasucho.cjs:51-54`) |
| `preview/etalon.css:1788` a tokenová tabulka | sazba je už v `rem`, takže předvolba prohlížeče ji zvedá sama (`preview/etalon.css:232-250`). Zbývá jen přiznaná mez: rám appky stojí v bodech, takže při hodně zvětšeném kořeni poroste sazba do pevné plochy | "Dynamický Type is a systemwide setting"; web nemá Dynamic Type, náhradou je krok sazby | **vysoké**, mění geometrii, brány `mezery`, `kompozice`, `shoda`, `skeu` |
| `preview/app.js:2286-2291` | ruční Den a Noc přepsat na volitelnou výjimku, výchozí `auto` už je | "Avoid offering an app-specific appearance setting." | střední, viz brána `vzhled`, je to rozhodnutí majitele |
| `preview/build.py:1550` a `manifest.webmanifest` | `lang="en"` a `"lang": "en"` přepsat na `cs` | pravidlo pro jazyk a lokalizaci **HIG to neřeší** na stažených stránkách; argument je česká věta v UI | nízké, ale je to věc širší než technologie, patří do jiného oddílu |
| kdekoliv sdílení | přidat `navigator.share` s `canShare` kontrolou | "Use the Share button to display an activity view." | střední, chybí místo v UI, `soucastky` brána |
| vstupní pole | doplnit `inputmode` a `enterkeyhint` | "the system can automatically provide a keyboard that matches the type of input you expect", "Consider customizing the Return key type" | nízké, jde o atributy, `projdi` brána hlídá cíle |
| `ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/Contents.json` | přidat položky pro vzhledy dark, clear, tinted | "You can design app icon variants for every appearance variant" | **vysoké**, láme bránu `ios`, viz oddíl 6 |

Řádky, které **nejsou v seznamu**, protože nemají co měnit:

- widgety, Live Activities, oznámení push, haptické vzory Core
  Haptics, alternativní ikony, watchOS a visionOS idiomy. Každý
  z nich je buď nativní jen, nebo je jeho webová podoba jiná věc.
- Sada ikon Lucide. `preview/ikony.js:15` to zakazuje a HIG to
  potvrzuje.

## 6. Které brány se lámu

Brány jsou v `prime/brany.js:67-170`. Tři z nich mají k Appleovi
nesrovnalost, dvě zůstávají v pořádku. **V tomto plánu se neupravuje
ani jeden soubor brán.**

### 6.1 `accessibility`, `preview/accessibility-nasucho.cjs`, láme se

| Tvrzení | Soubor a řádek | Pravidlo Apple | Co by mělo být |
| --- | --- | --- | --- |
| `assert.match(r.meta,/maximum-scale=1/)` a `assert.match(r.meta,/user-scalable=no/)` | `preview/accessibility-nasucho.cjs:30` | "Ideally, give people the option to enlarge text by at least 200 percent" | zoom povolený, tedy viewport `width=device-width, initial-scale=1` a žádný zákaz škálování |
| `assert.equal(action,'pan-x pan-y')` na `html` i `body` | `preview/accessibility-nasucho.cjs:31` | "Offer alternatives to gestures" a "Support simple gestures for common interactions" | `touch-action` nesmí zakázat `pinch-zoom`, tedy `auto` nebo `pan-x pan-y pinch-zoom` |

Důvod je přímý. Web nemá Dynamic Type. Jediné zvětšení, které
prohlížeč uživateli dává, je zoom. Zákaz zoomu tedy bere Papayayi
jediný mechanismus, kterým se dá dosáhnout požadovaných 200 procent.
Zároveň je to věc, kterou repozitář sám slibuje: `docs/03-design.md:952`

> "**Dynamický typ** až do největší velikosti. Plochy rostou, text se
> nikdy neořezává."

a `docs/03-design.md:1050`:

> "**Zbývá dynamický typ.** Náhled staví na pevných pixelech a pevné
> výšce displeje, takže při dvojnásobné velikosti písma se z rozvržení
> uřízne 48 až 518 bodů podle obrazovky. V appce se to řeší přes
> `@ScaledMetric` a `ScrollView`, laťka je kategorie AX3. Prohlížeč to
> neověří."

Věta "Prohlížeč to neověří" platí dnes a je chybná: prohlížeč to
neumí, ale **brána to může zkontrolovat**, a to je přesně to, co
dnes nedělá.

Zbývající testy téže brány (`preview/accessibility-nasucho.cjs:62`,
`:76`, `:85`, `:100`, `:113`) Apple naopak **vynucují**: Reduce Motion
má podle `accessibility.json` odpovídat, a ony odpovídá. Ta brána je
dnes rozpolená: pět testů chrání Applevo pravidlo, první test je
proti němu.

Tvrzení v `docs/03-design.md:954-955` je přitom v rozporu s bránou, ne s
Applem:

> "**Snížení pohybu**, tedy `prefers-reduced-motion: reduce`, se
> NErespektuje. Doby zůstávají, přechody běží, obsah přijíždí."

Brána to nechá nesplněné nemůže, protože `preview/accessibility-nasucho.cjs:62`
vyžaduje `r.reduced === true`. To je nález, ne návrh: **doktrína
v `docs/03-design.md:954` je zastarala a měla by se opravit, i kdyby
se tento plán realizoval celý jiné než takhle.** Rozhodnutí
majitele z 20. srpna tím není zrušeno, ale fakt, že kód Reduce Motion
už respektuje, je novější stav a `AGENTS.md:39-42` říká dát přednost
novějšímu.

### 6.2 `ios`, `ios/Papayai/nasucho.py`, láme se při variantách ikony

| Tvrzení | Soubor a řádek | Pravidlo Apple | Co by mělo být |
| --- | --- | --- | --- |
| `rekni(len(macove) == 10, ...)` | `ios/Papayai/nasucho.py:148` | tabulka Apple: 10 položek mac platí dnes | nechat, pokud se přidají jen iOS vzhledy |
| `rekni(len(telefonni) == 1, "jedna položka pro telefon, tedy plátno 1024")` | `ios/Papayai/nasucho.py:149` | "You can design app icon variants for every appearance variant" | počet iOS položek nesmí být tvrdý, ale jeden 1024 plátno musí zůstat |
| `rekni(len(obrazky) == len(macove) + len(telefonni), "žádná položka navíc s cizím idiomem")` | `ios/Papayai/nasucho.py:150` | výslovně povoluje vzhledy, tedy položky navíc | povolit položky se známým idiomem vzhledu, cizí idiom dál padá |
| seznam `ZNAME` pro `/icons/icon-180.png` a `/icons/icon-192.png` | `ios/Papayai/nasucho.py:264-265` | není HIG pravidlo, je to rozhodnutí, že obal nese `Assets.xcassets` | nechat, pokud se do sestavení nepřidá nová ikona |
| `rekni(not nove, "appka si neříká o soubor, o kterém obal neví")` | `ios/Papayai/nasucho.py:271` | stejné | jakákoliv nová cesta na PNG v sestavení je nález a brána ji odmítne, takže temná webová ikona je nález |

Poslední řádek je důležitý a je to odpověď na plánovanou práci:
**temné rozšíření sady ikon pro web by rozbilo bránu `ios`**, protože
každý nový soubor v `icons/` by se objevil v `index.html` jako cesta,
kterou obal nezná. Buď se ikona nepřidá, nebo se doplní do `ZNAME`
s napsaným důvodem.

### 6.3 `store`, `ios/Papayai/store.py`, nerozláme se

`ios/Papayai/store.py:160` vyžaduje aspoň jednu položku iOS v
`Contents.json` a `:182` rozměr 1024x1024 bez alfy. To je přesně to,
co požaduje App Store Connect, a je to slučitelné i s dnešní
Appleho tabulkou rozvržení. Apple vzhledy nepřidává jako podmínku
nahrání ("the system automatically generates variants you don't
provide"). **Tuto bránu měnit není proč.**

### 6.4 `vzhled`, `preview/vzhled-test.js`, láme se při zrušení přepínače

| Tvrzení | Soubor a řádek | Pravidlo Apple | Co by mělo být |
| --- | --- | --- | --- |
| `Etalon.data.nastav('skin','skin-den')` a pak tvrzení, že třída zůstala | `preview/vzhled-test.js:130` | "Avoid offering an app-specific appearance setting." | pokud přepínač zůstane, brána zůstane a pravidlo se poruší; pokud zmizí, brána padá |
| `assert.deepEqual(Object.keys(stored).sort(), ['liquid','plochy','skin','uvidel'])` | `preview/vzhled-test.js:140` | stejné | seznam klíčů musí přijmout i `haptika` z kroku 2, dnes padne na přesně tomto řádku |

Druhý řádek je přímý důsledek plánovaného kroku 2 a je malý.

### 6.5 Brány, které zůstávají

`build`, `fikce`, `check`, `shoda`, `shoda-skeu`, `projdi`, `elevace`,
`stul`, `mezery`, `kompozice`, `pretek`, `grafy`, `soucastky`,
`control-states`, `console-design`, `ux-states`, `vercel-config`, `sw`.

Zvlášť `check` (`preview/check.js`) drží laťku 4.5:1, což je
Appleho minimum doslova, a `projdi` (`preview/projdi.js:1488`) drží
44 bodů, což je Appleva výchozí velikost ovládacího prvku pro
iOS a iPadOS. Tyhle dvě brány **už Appleovo pravidlo plní** a
nemění se.

## 7. Pořadí práce, od nejmenší

Každý krok je dodatelný sám a má bránu, která ho dokazuje.

| Krok | Co | Velikost | Brána, která to dokáže |
| --- | --- | --- | --- |
| 1 | `inputmode` a `enterkeyhint` na vstupních polích podle účelu | 3 h, jen atributy | `projdi` a `soucastky` |
| 2 | přepínač haptiky v Nastavení, podmíněné volání `navigator.vibrate` | 1 h, jeden klíč a jedno volání | `vzhled` po opravě `preview/vzhled-test.js:140`, nový test v `preview/soucastky-test.js` |
| 3 | `navigator.share` s `canShare` a záložní cestou, když API není | 4 h, jedno volání a jedno tlačítko | `soucastky` |
| 4 | temná varianta logotypu a jedné značky, pokud vůbec | 3 h, dvě SVG | `shoda` a `soucastky`; **brána `ios` musí nejdřív dostat novou cestu do `ZNAME`** |
| 5 | Web Push pro Deadlines, jedno místo, souhlas před prvním | 6 h, service worker + UI souhlasu | `sw` a `projdi` |
| 6 | Zákaz zoomu je uvolněný, dál je jen rám appky v bodech (`preview/etalon.css:250`) | 5 h, jedno pravidlo v `preview/etalon.css` a jedno slovo ve viewportu | `accessibility` po opravě `preview/accessibility-nasucho.cjs:30-31`; **opětovně nahrát `shoda`, `mezery`, `kompozice`, `skeu`** |
| 7 | hlasové popisky pro grafy a bubliny | 4 h, ARIA | nový test v `preview/accessibility-nasucho.cjs` |
| 8 | vzhledy ikony dark, clear, tinted v `Contents.json` | 6 h, grafika | `ios` po opravě `ios/Papayai/nasucho.py:149-150` |

Kroky 1, 2, 3 a 7 jsou webové a dají se udělat bez Apple účtu.
Krok 5 potřebuje nasměrování push služby, ne podpis. Krok 6 je
největší a má největší počet dotčených bran. Krok 8 je designová
práce a patří k `NAT-05` (App Store obsah, `tasks/todo.md:1389`).

**Co se nesmí dělat:** kroky 1 az 7 nejsou součástí `NAT-01` az
`NAT-07` a nesmějí se zapisovat jako jejich průběh. `tasks/todo.md:1333`
až `:1417` popisuje nativní větev jako blokovanou na podpisu
a vlastnictví distribuční identity, a to tento plán nemění a nemůže
změnit.

### 7.1 Krok 2 hotov, a co se v něm opravilo

**Předpoklad v řádku 2 nebyl přesný a je to třeba říct.** Krok 2
počítal s tím, že haptika v repu je, ale běží vždycky, tedy s tím, že
chybí jen přepínač. Chybí přepínač, ale to je ta menší polovina
věty, kterou je nutné zopravit směrem opačným: podle původního
>předpisu by totiž někdo došel k závěru, že v repu haptika žádná není.
Je. `preview/zvuk.js:204-205` volá `navigator.vibrate`, soubor je
v sestavení (`preview/build.py:1561`, v sestaveném `index.html` na
řádku 33337) a volají ho 240 míst po modulech. Stejnou věc ostatně
přiznává tabulka v oddílu 4 na `10-technologies.md:654`. Nepravda
byla jen v tom, že se to neopakovalo jinde.

**VÝCHOZÍ STAV SE ZMĚNIT NESMÍ, A NEZMĚNIL SE.** Řádek 2 i oddíl 5 na
`10-technologies.md:696-697` počítaly s `haptika: false` ve výchozím
nastavení. To by všem sebralo vibraci najednou: klíč v datech chybí a
chybějící klíč se čte jako vypnutý. To je regrese, ne oprava.
Proto **výchozí stav zůstal zapnutý**: `preview/zvuk.js` má
`hapnuto = true` a `stavPacky` v
`preview/moduly/50-system.js:571-576` čte chybějící klíč jako `true`,
stejně jako to dělá u `svetlo`. Volitelný není totéž co vypnutý:
přepínač umí haptiku zhasnout, ne ji zaniknout.

Naměřeno 2. října 2026 nad sestaveným `index.html`, Chromium,
402 x 874, záznam do `navigator.vibrate` před načtením stránky.
Vychozí podoba bez jediného dotyku: `guma` 8, `kov` 18, `tik` 4,
`medailon` [14, 26, 6], `cedule` žádná, `mechanika` [10, 40, 10],
`chyba` [22, 60, 22], tedy tabulka `HMAT` beze změny a šest ze sedmi
materiálů vibruje, stejně jako před krokem. Po vypnutí přepínače je
 všech sedm záznamů prázdných. Po zapnutí znovu přesně tato tabulka a
rozdíl oproti výchozímu stavu je prázdný, tedy nevzniklo nic nového.

**ŘÁDEK JE SCHOVANÝ TAM, KDE API NENÍ.** `navigator.vibrate` je mimo
Safari na iOS. Řádek Haptics má proto `data-p="radekHaptika"` a je
schovaný, dokud `haptikaJde()` v
`preview/moduly/50-system.js:606` neřekne, že API existuje. Přepínač,
který by visel a nedělal nic, by byl horší než žádný. Zařízení bez API
bylo ověřeno zvlášť, viz `05-accessibility.md:1065`.

**NEDOKONČENO A ZAMÝŠLENO TADY.** Přepínač se ukládá do `nastaveni`
vedle `zvuk` a **nepřežije studený start**: `uloz()`
(`preview/data.js:1486`) zapisuje na disk jen `doZarizeni()`, a ta
kopíruje výhradně `ZARIZENI_KLICE` (`preview/data.js:630`), kde
`haptika` není. `srovnejStin()` (`preview/data.js:1922`) porovnává jen
`KOLEKCE_NAHORU`, firmu, profil a `seoData`, takže změna do fronty pro
databázi nedostane, a `preview/sklad.js:68-78` nahoru přemapovává jen
`nastaveni.cenik`, `odlozeneNalezy`, `radar` a `lide`. Stejně to má
dnes `zvuk`, `svetlo`, `mikrofon` a `zamek`. Tady se to nemení.

**VEDLEJŠÍ VĚC, KTEROU KROK 2 NEŘEŠÍ.** Materiál `chyba` má zvuk
`null` (`preview/zvuk.js:190`) a hmat ano, takže chyba se hlásí výhradně
vibrací, ve 25 místech. Kdo vypne haptiku a má zvuk vypnutý, zůstane
bez odezvy úplně. To je věc pro jiný krok a tady se to nechává.

**HLEDÁNÍ, KTERÉ PADLO.** Tvrzení v `10-technologies.md:797` o
`preview/vzhled-test.js:140`, které mělo padnout na seznamu uložených
klíčů, v repu už není: dnes je tam jen `assert.equal(stored.liquid, ...)`
na `preview/vzhled-test.js:551`. Oprava, kterou řádek 2 požaduje, proto
není potřeba.


## 8. Rizika a otevřené otázky

**Rizika**

1. Krok 6 mění geometrii. `preview/mezery.js`,
   `preview/kompozice.js:799` a `preview/shoda.js:279-280` měří na
   šířce 402 a 1440 proti zapsaným hodnotám. Zvětšení sazby je
   znovunahrání všech tří, ne přepis čísel.
2. `preview/etalon.css:250` přiznává, že rám appky zůstává
   v bodech: "při hodně zvětšeném kořeni poroste sazba do pevné
   plochy". Krok 6 tedy musí zároveň vyřešit rám, jinak se text
   ořízne, což je přesně to, co `docs/03-design.md:953` zakazuje.
3. Krok 8 mění `Contents.json` a tím láme dvě tvrzení v
   `ios/Papayai/nasucho.py`. Když se to udělá před opravou brány,
   `ios` padne a bude to vypadat jako chyba ikony.
4. Sada Lucide má licenci ISC a pochází z geometrie, kterou
   `preview/ikony.js:15` popisuje jako jedinou povolenou. Nasazení
   SF Symbols by neporušilo jen HIG, ale i tohle rozhodnutí.
5. Každý krok, který přidá cestu na soubor do sestavení, je pro
   `ios/Papayai/nasucho.py:271` nález, dokud není zapsán v `ZNAME`.

**Otevřené otázky pro majitele**

1. Má být ruční přepínač Den a Noc ve webové větvi? Apple říká ne
   ("Avoid offering an app-specific appearance setting"), repozitář
   dnes říká ano (`preview/data.js:250` má `auto` jako výchozí, ale
   oba ruční režimy jsou dostupné a `preview/vzhled-test.js:130`
   je testuje). Toto je rozhodnutí, ne údržba.
2. Má být haptika volitelná? Apple říká "Make haptics optional",
   `preview/zvuk.js:27` říká "haptika běží vždycky". Krok 2 to
   mění, ale mění i, co zvuk při stisku dělá.
3. Která pravidla z oddílu 2 se vůbec mají přenést do webu?
   Tabulka v oddílu 3 má 25 řádků: 7 je web vyjádří, 5 přibližně a
   13 je uzavřených. Těch 13 má zůstat `ne` a má se to rozhodnout
   teď, ne až u kroku.
4. Je SF Pro na webu vůbec přípustná? Odpověď je ne, protože
   `-apple-system` funguje jen na Apple platformě a Papayai má
   Surface vrstvu právě na systémovém písmu
   (`preview/surface.css:132`). To je věc pro oddíl typografie,
   ne pro tento.
5. Chce David zrušit zákaz zoomu? Brána `accessibility` dnes tvrdí,
   že je správný. Apple tvrdí, že ne. Toto je největší rozpor
   mezi dvěma autoritami v repu a rozhodnutí patří majiteli.
6. Je `navigator.virtualKeyboard` použitelný? Zde je použito jen to,
   že v repu nula výskytů. Pokrytí prohlížečů nebylo ověřeno, a
   `HIG to neřeší`. Než se to zapíše jako plán, musí se to změřit
   v prohlížeči, ne odhadnout.
7. `preview/build.py:1550` má `lang="en"` a `manifest.webmanifest`
   má `"lang": "en"`, přestože UI je české. To je chyba jazykového
   příznaku, ne technologie, a patří do jiného oddílu. Zmíněno
   tu proto, že bylo vidět při práci s manifestem.

## 9. Co tenhle plán tvrdí a co netvrdí

Tvrdí: třináct z 25 technologií nemá na webu co nabídnout, HIG nemá
webovou kapitolu a každé její pravidlo je pravidlem nativní
platformy. Papayai si z Apple bere doktýnu, tři měřená čísla
(1024x1024, 4.5:1, 44x44) a dvě zákazy (vlastní vzhled vzhledu,
vlastní přepínač vzhledu), a to je podle tohoto plánu maximum.

Netvrdí: že by se na webu dala napsat shoda s HIG. Nikde v
`docs/apple-plans/` nemá být věta "Papayai odpovídá HIG", dokud
vedle ní nebude věta "tato pravidla jsou nativní a Papayai si je
vypůjčil, protože jejich tvar je použitelný".
