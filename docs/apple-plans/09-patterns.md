# 09. Appleho vzory proti Papayai

Plan, ne změna. Kód, brány, doklady ani git se tu nemění. Jeden výstup:
tento soubor.

> Každé číslo v tomhle plánu je z 28. září 2026, když je uvedeno bez jiného data. Opravy po tomto dni mají své vlastní datum a zůstávají ve větě vedle staršího údaje, aby šlo poznat, kde se plán rozešel s kódem. Když se měří znovu, je zapiš nové číslo s novým datem a staré nech být.

Předmět otázky: dvacet pět stran HIG Patterns a šedesát čtyři stránky HIG
Components mluví o tom, jak má konkrétní chování vypadat.
`docs/apple-plans/08-principles.md` řešil, zda Papayai stojí na vlastní
doktríně, nebo na Appleho zásadách. Tady jde o nižší vrstvu: který vzor
Papayai dodržuje, který porušuje a který se do tohoto repozitáře vůbec nevejde.

## 0. Zdroj a podmínky citace

Staženo 28. září 2026, všechno z adresy
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/`.
Lidská stránka je JavaScript aplikace a její HTML je prázdný, takže text
byl stažen jako JSON a vytažen ze všech uzlů `type: "text"` pod
`primaryContentSections`.

Tři věci musí být řečeny, jinak je dokument podváděný:

- **Recept na slugy.** `patterns.json` je jen index. Obsahuje jediný uzel
  `abstract` a jednu položku `topicSections`, která vyjmenuje 25 slugů.
  `components.json` je také jen index, ale ukazuje na osm skupin
  (`content`, `layout-and-organization`, `menus-and-actions`,
  `navigation-and-search`, `presentation`, `selection-and-input`,
  `status`, `system-experiences`) a teprve ty vyjmenovávají 64 slugů.
  Celkem staženo 132 JSON souborů, 0 chyb, žádné hádání slugu.
- **Paměť citace.** Ve výpisech je U+2014 EM DASH nahrazen U+002D
  HYPHEN-MINUS podle skillu `papayai-pomlcky`. Kde šlo vybrat větu bez
  pomlčky, je vybrána věta bez pomlčky, aby nahrazení nemuselo být čteno
  jako změna významu. Všechno ostatní je doslovné, včetně U+2019
  v posesivních tvarech (`don't`, `it's`, `you're`).
- **`HIG to neřeší`.** Kde Apple nevydá větu, je tam napsáno
  `HIG to neřeší`. Žádné číslo v tomto dokumentu není vymyšlené. Čtyři
  místa, kde to platí pro Papayai přímo, jsou vyjmeněna jménovitě
  v oddílu 1.5.

Ověřeno přímým hledáním ve stažených JSON souborech:

| Co | Výsledek |
| --- | --- |
| prázdný stav jako vlastní komponenta | nenalezeno v žádném slugu `components` |
| pravidlo o zámku aplikace při startu | nenalezeno; `Lock Screen` se vyskytuje jen u widgetů na zamčené obrazovce a u Control Center |
| pravidlo o zobrazení jména přihlášené osoby v nastavení | nenalezeno; `managing-accounts` řeší pojmenování metody přihlášení a mazání účtu, ne zobrazení identity |
| číselná vzdálenost, výška nebo práh pro refresh control | nenalezeno; `progress-indicators` popisuje jen funkci |

## 1. Appleho pravidla vzorů, doslova

Každá citace má svůj zdroj pod nadpisem.

### 1.1 Počty stažených stránek

| Skupina | Počet slugů |
| --- | --- |
| Patterns, `patterns.json` | 25 |
| Components, `content` | 4 |
| Components, `layout-and-organization` | 10 |
| Components, `menus-and-actions` | 13 |
| Components, `navigation-and-search` | 5 |
| Components, `presentation` | 8 |
| Components, `selection-and-input` | 12 |
| Components, `status` | 4 |
| Components, `system-experiences` | 12 |
| Foundations, doplňkově | 16 |
| Celkem staženo | 132 |

### 1.2 Patterns, 25 stran

#### Launching

<https://developer.apple.com/design/human-interface-guidelines/launching>

> "Launch instantly. People want to start interacting with your app or game
> right away, and sometimes they don't want to wait more than a couple of
> seconds."

Druhá věta téhož oddílu, která se použije níž:

> "Restore the previous state when your app restarts so people can continue
> where they left off. Avoid making people retrace steps to reach their
> previous location in your app or game."

#### Onboarding

<https://developer.apple.com/design/human-interface-guidelines/onboarding>

> "Postpone nonessential setup flows or customization steps. Provide
> reasonable default settings so most people can immediately start
> interacting with your app or game without performing additional
> configuration."

Úvod téže stránky, závazný pro `21-uvod`:

> "If you need to present a prerequisite onboarding flow, design a brief,
> enjoyable experience that doesn't require people to memorize a lot of
> information."

#### Lists and tables

<https://developer.apple.com/design/human-interface-guidelines/lists-and-tables>

> "Keep item text succinct so row content is comfortable to read. Short,
> succinct text can help minimize truncation and wrapping, making text
> easier to read and scan."

Oddíl `iOS-iPadOS` téže stránky:

> "When possible, limit the number of rows. Short lists are easier for
> people to scan, but sometimes people expect a long list of items."

#### Settings

<https://developer.apple.com/design/human-interface-guidelines/settings>

> "Minimize the number of settings you offer. Although people appreciate
> having control over an app or game, too many settings can make the
> experience feel less approachable, while also making it hard to find a
> particular setting."

Oddíl `Best practices` téže stránky, který se dotýká `Night skin`:

> "Respect people's systemwide settings and avoid including redundant
> versions of them in your custom settings area."

#### Searching

<https://developer.apple.com/design/human-interface-guidelines/searching>

> "Aim to make your app's content searchable through a single location.
> People appreciate having one clearly identified location they can use to
> find anything they're looking for in your app."

Táž stránka, `Best practices`:

> "If search is important, give it a primary position in your app or view."

> "Clearly display the current scope of a search."

#### Search fields

<https://developer.apple.com/design/human-interface-guidelines/search-fields>

> "If possible, start search immediately when a person types. Searching
> while someone types makes the search experience feel more responsive
> because it provides results that are continuously refined as the text
> becomes more specific."

Oddíl `Scope bars and tokens` téže stránky:

> "Default to a broader scope and let people refine it as they need. A
> broader scope provides context for the full set of available results,
> which helps guide people in a useful direction when they choose to narrow
> the scope."

#### Writing, prázdné obrazovky

<https://developer.apple.com/design/human-interface-guidelines/writing>

> "Provide clear next steps on any blank screens. An empty state, like a
> completed to-do list or bookmarks folder with nothing in it, can provide a
> good opportunity to make people feel welcome and educate them about your
> app."

Druhá věta, která je pro Papayai závazná, protože prázdný stav je u
Papayai trvalý, ne dočasný:

> "Remember that empty states are usually temporary, so don't show crucial
> information that could then disappear."

#### Loading

<https://developer.apple.com/design/human-interface-guidelines/loading>

> "Show something as soon as possible. If you make people wait for loading
> to complete before displaying anything, they can interpret the lack of
> content as a problem with your app or game. Instead, consider showing
> placeholder text, graphics, or animations as content loads, replacing
> these elements as content becomes available."

#### Progress indicators

<https://developer.apple.com/design/human-interface-guidelines/progress-indicators>

> "When possible, use a determinate progress indicator. An indeterminate
> progress indicator shows that a process is occurring, but it doesn't help
> people estimate how long a task will take."

Oddíl `iOS-iPadOS` téže stránky, který popisuje refresh control:

> "Perform automatic content updates. Although people appreciate being able
> to do an immediate content refresh, they also expect automatic refreshes
> to occur periodically. Don't make people responsible for initiating every
> update."

#### Feedback

<https://developer.apple.com/design/human-interface-guidelines/feedback>

> "Warn people when they initiate a task that can cause data loss that's
> unexpected and irreversible. In contrast, don't warn people when data
> loss is the expected result of their action. For example, the Finder
> doesn't warn people every time they throw away a file because deleting the
> file is the expected result."

Táž stránka, `Best practices`:

> "Use alerts to deliver critical - and ideally actionable - information.
> By design, alerts disrupt the current context, so you need to match the
> importance of the information to the level of interruption. Alerts can
> lose their impact if you use them too often or to deliver unimportant
> information."

#### Alerts

<https://developer.apple.com/design/human-interface-guidelines/alerts>

> "Avoid displaying alerts for common, undoable actions, even when they're
> destructive. For example, you don't need to alert people about data loss
> every time they delete an email or file because they do so with the
> intention of discarding data, and they can undo the action. In comparison,
> when people take an uncommon destructive action that they can't undo,
> it's important to display an alert in case they initiated the action
> accidentally."

Táž stránka, `Best practices`, věta o stavu startu:

> "Avoid showing an alert when your app starts. If you need to inform
> people about new or important information the moment they open your app,
> design a way to make the information easily discoverable."

#### Action sheets

<https://developer.apple.com/design/human-interface-guidelines/action-sheets>

> "Make destructive choices visually prominent. Use the destructive style
> for buttons that perform destructive actions, and place these buttons at
> the top of the action sheet where they tend to be most noticeable."

Táž stránka, jediné číslo, které o počtu vydala:

> "Avoid displaying more than four buttons in an action sheet, including
> the Cancel button."

#### Undo and redo

<https://developer.apple.com/design/human-interface-guidelines/undo-and-redo>

> "Let people undo multiple times. Avoid placing unnecessary limits on the
> number of times people can undo or redo. People generally expect to undo
> every action they've performed since taking a logical step like opening a
> document or saving their work."

Táž stránka, `Best practices`:

> "Show the results of an undo or redo. Sometimes, the most recent action
> that people want to undo affects content or an area that's no longer
> visible. In cases like this, it's crucial to highlight the result of each
> undo and redo to keep people from thinking that the action had no effect,
> which can lead them to perform it repeatedly."

#### Gestures

<https://developer.apple.com/design/human-interface-guidelines/gestures>

> "Add custom gestures only when necessary. Custom gestures work best when
> you design them for specialized tasks that people perform frequently and
> that aren't covered by existing gestures, like in a game or drawing app."

Táž stránka, `Best practices`:

> "Give people more than one way to interact with your app. People commonly
> prefer or need to use other inputs - such as their voice, keyboard, or
> Switch Control - to interact with their devices. Don't assume that people
> can use a specific gesture to perform a given task."

> "Use shortcut gestures to supplement standard gestures, not replace them."

#### Sidebars

<https://developer.apple.com/design/human-interface-guidelines/sidebars>

> "In general, show no more than two levels of hierarchy in a sidebar. When
> a data hierarchy is deeper than two levels, consider using a split view
> interface that includes a content list between the sidebar items and
> detail view."

#### Split views

<https://developer.apple.com/design/human-interface-guidelines/split-views>

> "To support navigation, persistently highlight the current selection in
> each pane that leads to the detail view. The selected appearance clarifies
> the relationship between the content in various panes and helps people
> stay oriented."

Oddíl `tvOS` téže stránky, který dává jediné číslo, jaké Apple o rozvržení
dvou panelů vydala:

> "By default, a split view devotes a third of the screen width to the
> primary pane and two-thirds to the secondary pane, but you can also specify
> a half-and-half layout."

#### Tab bars

<https://developer.apple.com/design/human-interface-guidelines/tab-bars>

> "Use a tab bar to support navigation, not to provide actions. A tab bar
> lets people navigate among different sections of an app, like the Alarm,
> Stopwatch, and Timer tabs in the Clock app."

Táž stránka, `Best practices`, věta o prázdném oddílu:

> "Don't disable or hide tab bar buttons, even when their content is
> unavailable. Having tab bar buttons available in some cases but not
> others makes your app's interface appear unstable and unpredictable. If a
> section is empty, explain why its content is unavailable."

#### Modality

<https://developer.apple.com/design/human-interface-guidelines/modality>

> "Present content modally only when there's a clear benefit. A modal
> experience takes people out of their current context and requires an
> action to dismiss, so it's important to use modality only when it helps
> people focus or make choices that affect their content or device."

Táž stránka, dvě další věty, které se použijí na plochy:

> "Always give people an obvious way to dismiss a modal view."

> "Let people dismiss a modal view before presenting another one. Allowing
> multiple modal views to be visible at the same time tends to create
> visual clutter and can make your app seem scattered and disorganized."

#### Sheets

<https://developer.apple.com/design/human-interface-guidelines/sheets>

> "Display only one sheet at a time from the main interface. When people
> close a sheet, they expect to return to the parent view or window. If
> closing a sheet takes people back to another sheet, they can lose track of
> where they are in your app. If something people do within a sheet results
> in another sheet appearing, close the first sheet before displaying the
> new one."

Táž stránka, `Best practices`:

> "Provide an alternative to the Done button. If you provide a Done button,
> always pair it with a Cancel button to give people a clear way to dismiss
> the sheet without confirming or saving their changes, or a Back button to
> move to a previous step in the sheet."

#### Entering data

<https://developer.apple.com/design/human-interface-guidelines/entering-data>

> "Never prepopulate a password field. Always ask people to enter their
> password or use biometric or keychain authentication."

Táž stránka, `Best practices`:

> "When data entry is necessary, make sure people understand that they must
> provide the required data before they can proceed. For example, if you
> include a Next or Continue button after a set of text fields, make the
> button available only after people enter the data you require."

#### Managing accounts

<https://developer.apple.com/design/human-interface-guidelines/managing-accounts>

> "Delay sign-in for as long as possible. People often abandon apps when
> they're forced to sign in before they can do anything useful. To help
> avoid this situation, give people a chance to get a sense of what your
> app or game does before asking them to make a commitment to it."

Táž stránka, oddíl o mazání:

> "If you help people create an account within your app or game, you must
> also help them delete it, not just deactivate it."

#### Privacy

<https://developer.apple.com/design/human-interface-guidelines/privacy>

> "Avoid requesting permission at launch unless the data or resource is
> required for your app to function. People are less likely to be bothered
> by a launch-time request when it's obvious why you're making it."

### 1.3 Components, stránky použité ve verdiktu

#### Buttons

<https://developer.apple.com/design/human-interface-guidelines/buttons>

> "Don't assign the primary role to a button that performs a destructive
> action, even if that action is the most likely choice. Because of its
> visual prominence, people sometimes choose a primary button without
> reading it first. Help people avoid losing content by assigning the
> primary role to nondestructive buttons."

Táž stránka, jediné číslo, které Apple o velikosti ovládání vydala:

> "As a general rule, a button needs a hit region of at least 44x44 pt - in
> visionOS, 60x60 pt - to ensure that people can select it easily, whether
> they use a fingertip, a pointer, their eyes, or a remote."

#### Toolbars

<https://developer.apple.com/design/human-interface-guidelines/toolbars>

> "A toolbar consists of one or more sets of controls arranged horizontally
> along the top or bottom edge of the view, grouped into logical sections.
> Toolbars act on content in the view, facilitate navigation, and help
> orient people in the app."

#### Tab views

<https://developer.apple.com/design/human-interface-guidelines/tab-views>

> "Avoid providing more than six tabs in a tab view. Having more than six
> tabs can be overwhelming and create layout issues. If you need to present
> six or more tabs, consider another way to implement the interface."

#### Text fields

<https://developer.apple.com/design/human-interface-guidelines/text-fields>

> "Use secure text fields to hide private data. Always use a secure text
> field when your app asks for sensitive data, such as a password."

#### Toggles

<https://developer.apple.com/design/human-interface-guidelines/toggles>

> "Make sure the visual differences in a toggle's state are obvious. For
> example, you might add or remove a color fill, show or hide the background
> shape, or change the inner details you display - like a checkmark or dot
> - to show that a toggle is on or off. Avoid relying solely on different
> colors to communicate state, because not everyone can perceive the
> differences."

#### Context menus

<https://developer.apple.com/design/human-interface-guidelines/context-menus>

> "Always make context menu items available in the main interface, too. For
> example, in Mail in iOS and iPadOS, the context menu items that are
> available for a message in the Inbox are also available in the toolbar of
> the message view."

#### Collections

<https://developer.apple.com/design/human-interface-guidelines/collections>

> "Consider using a table instead of a collection for text. It's generally
> simpler and more efficient to view and digest textual information when
> it's displayed in a scrollable list."

#### Scroll views

<https://developer.apple.com/design/human-interface-guidelines/scroll-views>

> "Support default scrolling gestures and keyboard shortcuts. People are
> accustomed to the systemwide scrolling behavior and expect it to work
> everywhere. If you build custom scrolling for a view, make sure your
> scroll indicators use the elastic behavior that people expect."

#### Popovers

<https://developer.apple.com/design/human-interface-guidelines/popovers>

> "Always save work when automatically closing a nonmodal popover. People
> can unintentionally dismiss a nonmodal popover by clicking or tapping
> outside its bounds. Discard people's work only when they click or tap an
> explicit Cancel button."

#### Disclosure controls

<https://developer.apple.com/design/human-interface-guidelines/disclosure-controls>

> "Use a disclosure control to hide details until they're relevant. Place
> controls that people are most likely to use at the top of the disclosure
> hierarchy so they're always visible, with more advanced functionality
> hidden by default."

#### Panels

<https://developer.apple.com/design/human-interface-guidelines/panels>

> "Use a panel to give people quick access to important controls or
> information related to the content they're working with. For example, you
> might use a panel to provide controls or settings that affect the selected
> item in the active document or window."

### 1.4 Foundations, stránky použité ve verdiktu

#### Layout

<https://developer.apple.com/design/human-interface-guidelines/layout>

> "Use progressive disclosure to make layouts cleaner and easier to
> interact with. An interface with too much content and too many choices
> makes it harder to find information quickly, and harder to understand the
> choices that are available."

#### Multitasking

<https://developer.apple.com/design/human-interface-guidelines/multitasking>

> "Because you don't know when people will initiate multitasking, your app
> or game always needs to be prepared to save and restore their context."

#### Dark mode

<https://developer.apple.com/design/human-interface-guidelines/dark-mode>

> "Avoid offering an app-specific appearance setting. An app-specific
> appearance mode option creates more work for people because they have to
> adjust more than one setting to get the appearance they want. Worse, they
> may think your app is broken because it doesn't respond to their systemwide
> appearance choice."

#### Motion

<https://developer.apple.com/design/human-interface-guidelines/motion>

> "Add motion purposefully, supporting the experience without overshadowing
> it. Don't add motion for the sake of adding motion. Gratuitous or excessive
> animation can distract people and may make them feel disconnected or
> physically uncomfortable."

#### Accessibility

<https://developer.apple.com/design/human-interface-guidelines/accessibility>

> "Perceivable. Your interface doesn't rely on any single method to convey
> information. People can access and interact with your content, whether
> they use sight, hearing, speech, or touch."

#### Charts

<https://developer.apple.com/design/human-interface-guidelines/charts>

> "An effective chart highlights a few key pieces of information in a
> dataset, helping people gain insights and make decisions."

Předchozí verze tohoto dokumentu citovala zde "Charts provide efficient
ways to communicate complex information without requiring people to read
and interpret a lot of text." Tato věta není nikde v Appleho datech:
`charts.json` má 53 610 bajtů a hledání ve všech 58 stažených slugech
není návratu ani pro "Charts provide", ani pro "efficient ways", ani pro
"communicate complex". Citace výše je nejbližší věta, kterou stránka
skutečně má. Vyžaduje vyznačit v grafu několik málo klíčových údajů,
neříká nic o objemu textu, o tom, kolik prvků graf smí mít, ani o tom,
který typ grafu se hodí.

#### File management

<https://developer.apple.com/design/human-interface-guidelines/file-management>

> "Help people be confident that their work is always preserved unless they
> cancel or delete it. In general, avoid making people take an explicit
> action to save their work. Instead, automatically perform periodic saves
> while they're editing and when they close a file or switch to another
> app."

#### Offering help

<https://developer.apple.com/design/human-interface-guidelines/offering-help>

> "In general, directly relate the help you provide to the precise action or
> task people are doing right now and make it easy for people to dismiss or
> avoid the help if they don't need it."

### 1.5 Čtyři místa, kde je HIG to neřeší

Tato část existuje, protože bez ní by plán vyzýval k vymyšlení čísel.

| Téma | Co Apple vydal | Co Apple nevydal |
| --- | --- | --- |
| Zámek aplikace při startu, `Lock on open` | nic o zámku vlastní aplikace; `Lock Screen` se vyskytuje jen u widgetů a Control Center | zda se má appka vůbec zamykat, jak dlouho, jestli vůbec existuje brána |
| `At the device`, jméno u účtu v Nastavení | `managing-accounts`: "Always identify the authentication method you offer." | jak zobrazit jméno právě přihlášené osoby, kde, v jakém tvaru |
| Prázdný stav jako komponenta | `writing`: "Provide clear next steps on any blank screens." | velikost, výška, zarovnání, počet řádků, obrázek, obrys, animace |
| Refresh control | `progress-indicators`: "Perform automatic content updates." | vzdálenost tahu, výška kontrolky, práh spuštění, doba zobrazení |

Ke všem čtyřem platí: **HIG to neřeší** a nesmí se pro ně vymyslet číslo.

## 2. Mapa Papayai proti vzorům

### 2.1 Co je v repozitáři, naměřeno

| Co | Počet | Kde |
| --- | --- | --- |
| Obrazovek v registraci | 41 | `preview/build.py:171-258`, `OBRAZOVKY` |
| Vysunutých ploch, tedy sheets | 2 | `preview/build.py:404-407`, `PLACHTY` |
| Modulů v `MODULY` | 20 | `preview/data.js:2168-2193` |
| Řádků v rozcestníku | 21 | `preview/screens/02-nabidka.html`, dvacet modulů plus `zapis` |
| Skupin v rozcestníku | 3 | `preview/screens/02-nabidka.html:12,23,33`, `data-menu-group` |
| Slotů v liště | 4 | `preview/data.js:269`, `sloty: ['zakazky','vyhled','kasa','hromadka']` |
| Harmonikových bloků v Nastavení | 9 | `preview/screens/13-nastaveni.html`, `class="drawer q-harmonika"` |
| Přepínačů v Nastavení | 10 | `preview/screens/13-nastaveni.html`, `role="switch"` |
| Značek `class="prazdno"` ve fragmentech | 29 | `preview/screens/*.html` |
| Obrazovek s alespoň jedním `prazdno` | 22 | `preview/screens/*.html` |
| Výskytů `prazdno` v modulech | 176 | `preview/moduly/*.js` |
| Dialogů s `aria-modal="true"` | 3 | `preview/screens/05-zakazka.html:499`, `preview/screens/13-nastaveni.html:1207`, `preview/screens/22-data.html:569` |

Rozcestník má 21 řádků, registrace 41 obrazovek, lišta 4 sloty. Poměr
21:41:4 je první věc, kterou tento plán řeší.

### 2.2 Tabulka shody

Sloupce: vzor, co Apple požaduje, co Papayai dělá, kde to je, verdikt a
důvod. Citace jsou z oddílu 1.

| Vzor | Appleho pravidlo | Papayai | Kde | Verdikt |
| --- | --- | --- | --- | --- |
| Launching | "Launch instantly ... a couple of seconds" | start čeká na `window.Etalon.app` a na `zavriZakryt()`, jinak běží | `preview/app.js:3405-3437` | přijmout. Webová PWA nemá launch screen, ten v iOS systém kreslí sám. **HIG to neřeší** pro konkrétní číslo |
| Launching, obnovení stavu | "Restore the previous state when your app restarts" | historie obrazovek žije, poloha rolování se neobnovuje | `preview/app.js:1141-1176` | přiznat. 41 obrazovek a klávesnice, `scrollTop` se po návratu ztrácí |
| Onboarding | "Postpone nonessential setup flows or customization steps" | čísla nejsou povinná, krok Start čeká na zůstatek | `preview/screens/21-uvod.html:160-178` | přijmout. Krok `Numbers` ale zůstává rozdělaný, dokud není zůstatek |
| Onboarding, délka | "design a brief, enjoyable experience" | tři kroky, tabulka gest, podobizna, dvě čísla | `preview/screens/21-uvod.html:147-155` | přijmout. Tři kroky na `:147` Gestures, `:151` Numbers a `:155` Start. Vyhovuje |
| Onboarding, volitelnost | "If you let people skip the tutorial when they first launch" | přeskočit nelze, Start je jediné tlačítko vedle Sign in | `preview/screens/21-uvod.html:302-304` | přijmout. `Start the device` na `:303` a `Sign in` na `:304`. Volitelné to být nemusí, `Start the device` je podmínka, ne výuka. **HIG to neřeší** pro počet povinných kroků |
| Lists and tables | "Keep item text succinct so row content is comfortable to read" | řádek nese dvojici `.lbl` a `.druhy` | `preview/screens/11-hromadka.html:298-311` | přijmout. Dvě řádky na řádek, krátké |
| Lists and tables | "When possible, limit the number of rows" | seznamy nemají strop, jen `ZVENKU_STROP = 5` u Radaru | `preview/app.js:2401` | přijmout. Už existuje, jinde data berou celé, což Apple dovoluje |
| Lists and tables, zpětná vazba | "Provide appropriate feedback when people select a list item" | kliknutí na řádek otevře detail, `Z.cvak()` přehrává zvuk | `preview/app.js:1642-1661` | přijmout |
| Settings | "Minimize the number of settings you offer" | deset přepínačů, šest za sebou v jednom bloku Device | `preview/screens/13-nastaveni.html:697-736` | přijmout s výhradou. Šest přepínačů za sebou je hlasitá stěna, rozdělit na dva podbloky |
| Settings, proti systému | "Respect people's systemwide settings" | `Night skin` má přepínač ruční volby vedle tlačítka `follows the system` | `preview/screens/13-nastaveni.html:697-706` | přijmout s výhradou. Tlačítko vrací do systému a popisek to říká, takže redundantní verze není |
| Settings, rozsah | "Put general, infrequently changed settings in your custom settings area" | všechno v Nastavení, devět zavřených bloků | `preview/screens/13-nastaveni.html:523-1111` | přijmout |
| Search | "Aim to make your app's content searchable through a single location" | obrazovka `12-hledani` a paleta `povel.js` na Ctrl+K | `preview/screens/12-hledani.html:263`, `preview/app.js:1550-1600` | přijmout. Paleta hledá jen v `MODULY` (`app.js:1563`), je to zkratka na obrazovku, ne druhé hledání |
| Search fields | "If possible, start search immediately when a person types" | hledá se při psaní, tlačítko Hledat není | `preview/screens/12-hledani.html:35-40` | přijmout. Citace je ze stránky `search-fields`, ne `searching`, a tomu odpovídá i oddíl 1.2 |
| Search, rozsah | "Clearly display the current scope of a search" | rozcestník v boku počítá nálezy po druzích, scope bar není | `preview/screens/12-hledani.html:320-330` | přijmout s výhradou. Scope bar chybí, viz oddíl 3 |
| Writing, prázdný stav | "give them a button or link to do so if possible" | 29 značek `.prazdno`, text bez tlačítka | `preview/screens/04-zakazky.html:447-448` | přijmout s výhradou. Některé mají větu, žádné nemá akci, viz oddíl 3 |
| Writing, prázdný stav | "don't show crucial information that could then disappear" | prázdno je u Papayai trvalé, ne dočasné | `preview/screens/09-kasa.html:967-975` | přijmout. Tato věta tu nepřekáží, naopak je důvod, proč prázdno nese `b` s názvem stavu |
| Loading | "Show something as soon as possible" | kostra a třpytivý nadpis `Loading jobs` | `preview/screens/04-zakazky.html:339-376` | přijmout. Třetí vrstva, které Apple nežádá, ale neprohřešuje |
| Progress indicators | "When possible, use a determinate progress indicator" | neurčitý kroužek 48 bodů a neurčitý pruh, kde podíl známý není | `preview/screens/04-zakazky.html:351-354` | přijmout. Podíl čekání na serveru opravdu není známý |
| Progress indicators, refresh | "they also expect automatic refreshes to occur periodically" | tah od horní hrany otevírá Hledání, ne obnovuje data | `preview/app.js:2064-2065,2097` | přiznat. Největší rozpor v gestovém návrhu, viz krok 9 |
| Feedback | "Warn people when they initiate a task that can cause data loss that's unexpected and irreversible" | dialog `Delete job` s držením 420 ms, `Erase everything` s držením 1200 ms a zaškrtnutím | `preview/screens/05-zakazka.html:499-530`, `preview/screens/13-nastaveni.html:1206-1230` | přijmout. Nejlepší shoda v repozitáři |
| Feedback, varování | "don't warn people when data loss is the expected result of their action" | `smazVydaj` nemá Undo; smazání klienta se potvrzuje volbou `Delete card` / `Keep`, ale nevrací se | `preview/moduly/20-penize.js:357-360`, `preview/moduly/40-obchod.js:1766-1800` | přijmout s výhradou. Vydání očekávaného smazání nemusí mít další varování, ale možnost vrácení u výdaje a klienta chybí |
| Alerts | "Avoid displaying alerts for common, undoable actions, even when they're destructive" | mazání zakázky má potvrzovací dialog i nově Undo; mazání všeho zůstává nevratné | `preview/screens/05-zakazka.html:499-530`, `preview/moduly/10-cas.js:1214-1280`, `preview/screens/13-nastaveni.html:1206-1230` | přijmout s výhradou. Dialog při mazání zakázky je i přes Undo stále přítomen |
| Buttons, role v dialogu | "Don't assign the primary role to a button that performs a destructive action" | držení je `q-btn obrys pozor drzeni`, tedy obrys, ne plná výplň; primární role v dialogu není žádná | `preview/screens/05-zakazka.html:541`, `preview/screens/22-data.html:617`, `preview/screens/13-nastaveni.html:1269`, `preview/moduly/20-penize.js:899` | ano. Citace je ze stránky `buttons`, ne `alerts`, a tomu odpovídá i oddíl 1.3. Zrušení je `q-btn holy`, tedy vedlejší, a držení je obrys, takže ani jedno není primární; brána `prominence` čte jako výrazné jen `.q-btn.plny` (`preview/apple-gate-prominence.cjs:71`) |
| Action sheets, počet | "Avoid displaying more than four buttons in an action sheet" | dvě tlačítka ve všech třech dialogech | `preview/screens/05-zakazka.html:527-530` | přijmout. Citace je ze stránky `action-sheets`, ne `alerts`, a tomu odpovídá i oddíl 1.2 |
| Action sheets | "Make destructive choices visually prominent" | `vyber()` nerozlišuje destruktivitu; `Clear` a `Keep` ve `svihUklid` mají v datech různé příznaky, ale vykreslené řádky neodlišuje tento modul | `preview/app.js:1511-1533`, `preview/moduly/30-zapis.js:1140-1171` | přiznat. Samotné předání `clear: true` neprokazuje viditelnou roli |
| Undo and redo | "Let people undo multiple times" | dvě mazání zakázek jdou vrátit po sobě zásobníkem; Inbox drží jen poslední stav v proměnné `vratit` | `preview/moduly/10-cas.js:115-200`, `preview/undo-test.cjs:202-212`, `preview/moduly/30-zapis.js:1100-1116,1156` | přiznat mimo zakázky. Brána `undo` dokazuje dvojí Undo zakázky, ne Inbox ani redo |
| Undo and redo | "Show the results of an undo or redo" | Undo zakázky stojí na seznamu Jobs v oznámení, Inbox po vrácení řekne `Back in Inbox: <název>`, tedy s názvem právě vráceného zápisu; výdaj a karta klienta oznamují, co vrací | `preview/moduly/10-cas.js:126-200`, `preview/moduly/30-zapis.js:1100-1116` | přiznat pro Inbox. Název vráceného záznamu je od 4. října 2026 součástí hlášení, ale brána `undo` ho stále nezkontroluje, takže hlášení zůstává věcí člověka |
| Undo, mazání | "People generally expect to undo every action they've performed" | `smazZakazku()` ukládá stav před zápisem; Undo vrací zakázku, neplacené platby na původní místo, odváženou zaplacenou fakturu, nabídku i slib. Od 4. října 2026 vrací i smazání výdaje a karty klienta | `preview/moduly/10-cas.js:1214-1280`, `preview/moduly/20-penize.js:3303-3369`, `preview/moduly/40-obchod.js:1801-1900`, `preview/undo-test.cjs:184-212` | přiznat zbývající mezeru. Zakázka, výdaj a klient hotové; brána `undo` pokrývá zakázku a výdaj, klienta a redo ne, a Inbox drží jen poslední stav |
| Gestures | "Add custom gestures only when necessary" | tři gesta na jednom tlačítku, klik, otočení, tažení | `preview/app.js:1642-1745` | přijmout s výhradou. Klávesnicové náhrady M, A a `/` existují na `app.js:2220,2233,2234` |
| Gestures | "Don't assume that people can use a specific gesture" | Escape, M, A a `/` | `preview/app.js:2211-2234` | přijmout. Nejlepší část gestového návrhu |
| Gestures, hledání | "Use shortcut gestures to supplement standard gestures, not replace them" | tah od horní hrany (`y < 90`) otevírá Hledání | `preview/app.js:2064-2065` | přiznat. Horní hrana je rezervovaná oblast pro systémové akce |
| Sidebars | "In general, show no more than two levels of hierarchy in a sidebar" | žádný sidebar, v kůži Surface je `.console-aside` skrytý | `preview/console.css:208,339` | přiznat. Chybí trvalá navigace na širším displeji, viz krok 11 |
| Split views | "persistently highlight the current selection in each pane" | dvědráha na `18-klient`, `46-klient`, `05-zakazka`; vybraný řádek nemá trvalé zvýraznění | `preview/screens/12-hledani.html:305-313` | přiznat. Detail se otevře a seznam zmizí, takže není co zvýraznit |
| Split views, šířka | "a third of the screen width to the primary pane and two-thirds to the secondary pane" | `.crm-shell` je grid bez pevného poměru | `preview/console.css:13-14` | přiznat. Poměr 1:2 je jediné číslo, jaké Apple o dvou panelech vydala, a je použitelné |
| Tab bars | "Use a tab bar to support navigation, not to provide actions" | lišta nese čtyři sloty a medailon, ten otevírá rozcestník | `preview/app.js:583-606` | přijmout. Medailon je navigace, ne úkon, a je jediný |
| Tab bars, počet | "Use the appropriate number of tabs required to help people navigate your app" | čtyři sloty z 21 řádků rozcestníku | `preview/data.js:269` | přijmout. Čtyři je pod Appleho doporučením pro přizpůsobitelný tab bar |
| Tab bars, prázdný oddíl | "If a section is empty, explain why its content is unavailable" | slot je vždy zapnutý, i když modul nemá data | `preview/moduly/50-system.js:365` | přijmout s výhradou. `In the dock` umí `not in the dock`, ale prázdný obsah modulu slot neřeší |
| Tab views | "Avoid providing more than six tabs in a tab view" | pět přepínačů na Pipeline | `preview/screens/45-pipeline.html:2` | přijmout. Pět je pod šest |
| Modality | "Present content modally only when there's a clear benefit" | dvě plochy, tři dialogy, paleta, úvod | `preview/build.py:404-407` | přijmout. Počet je nejmenší možný |
| Modality, zavření | "Always give people an obvious way to dismiss a modal view" | Escape, tažení dolů, tlačítka `Back` | `preview/app.js:1395-1410,2211` | přijmout |
| Modality, vrstvy | "Let people dismiss a modal view before presenting another one" | plachta se zavírá dřív, než se otevře další | `preview/app.js:1511-1513` | přijmout |
| Sheets | "Display only one sheet at a time from the main interface" | `#plocha` je jediný, `zavriDialog()` před otevřením další | `preview/build.py:894` | přijmout |
| Sheets, tlačítka | "always pair it with a Cancel button" | `dialog()` má `Save` a `Back`, `vyber()` nemá nic | `preview/app.js:1490-1533` | přiznat. `vyber()` nemá ani Zpět, ani Hotovo, a zavírá se jen klepnutím na řádek |
| Sheets, uchyt | "Include a grabber in a resizable sheet" | `.uchyt` je skrytý, plocha nemá detenty | `preview/app.css:2193` | přijmout. Uchyt by lhal, protože plocha není měnitelné výšky. **HIG to neřeší** pro velikost úchytu |
| Entering data | "Never prepopulate a password field" | pole je prázdné ve zdroji, `vycistiHeslo()` maže po každém pokusu | `preview/moduly/74-ucet.js:121-122` | přijmout |
| Text fields | "Always use a secure text field when your app asks for sensitive data" | `type="password"` na poli hesla | `preview/screens/34-prihlaseni.html:332` | přijmout |
| Entering data, validace | "make the button available only after people enter the data you require" | `Start the device` je enabled vždy, krok `Numbers` zůstává rozdělaný | `preview/screens/21-uvod.html:303`, krok `Numbers` na `:151` | přiznat. Tlačítko jde, i když krok nesplněný, a nesrovnalost je jen ve schodech |
| Managing accounts | "Delay sign-in for as long as possible" | od vlny 13 je přihlášení podmínka, ne přídavek | `preview/screens/21-uvod.html:263-276` | přiznat. Vědomá volba proti vzoru, zdůvodněná jednou trvalou kopíí dat v Supabase |
| Managing accounts, mazání | "you must also help them delete it, not just deactivate it" | jen `Sign out`, žádné mazání účtu | `preview/app.js:429-431` | přiznat jako mezera. `docs/30-soukromi.md` to slibuje, kód to nemá |
| Managing accounts, název | "Always identify the authentication method you offer" | tlačítko `Sign in`, žádná zmínka metody | `preview/screens/34-prihlaseni.html:348` | přijmout. E-mail a heslo je srozumitelná formulace, Apple dovoluje `Sign In` |
| Privacy | "Avoid requesting permission at launch" | mikrofon je volitelný přepínač, default vypnutý | `preview/screens/13-nastaveni.html:732-736` | přijmout |
| Dark mode | "Avoid offering an app-specific appearance setting" | `Night skin` s přepínačem a tlačítkem návratu | `preview/screens/13-nastaveni.html:697-706` | přijmout s výhradou. Zařízení je změřeno, plán 08 krok 1 to má jako otevřenou otázku |
| Motion | "Add motion purposefully" | `P.drzeni`, `P.lamely`, `P.najezd`, 250 ms posuv, 195 ms odchod | `preview/app.js:1465-1473` | přijmout. Pohyb vždy sděluje stav, nezdobí |
| Accessibility | "Your interface doesn't rely on any single method to convey information" | zvuk, hmat, zvýraznění, `role="status"` | `preview/zvuk.js`, `preview/app.js:1348` | přijmout |
| Layout | "Use progressive disclosure" | devět zavřených harmonik v Nastavení, `q-kontext` na řádku | `preview/screens/13-nastaveni.html:523`, `preview/screens/04-zakazky.html:434` | přijmout |
| Multitasking | "always needs to be prepared to save and restore their context" | dvě karty znamenají dvě instance, stav jde do jedné databáze | `preview/sync.js` | přiznat. Záměr je opačný než Apple, ale data se nerozchází |
| Toggles | "Make sure the visual differences in a toggle's state are obvious" | `.q-vypinac` mění polohu i tvar | `preview/knihovna.css`, `preview/screens/13-nastaveni.html:697-736` | přijmout, `control-states` to měří |
| Context menus | "Always make context menu items available in the main interface, too" | `q-kontext` na řádku zakázky i na detailu | `preview/screens/04-zakazky.html:434-445` | přijmout |
| Collections | "Consider using a table instead of a collection for text" | text je v seznamech, karta jen u Radaru | `preview/screens/04-zakazky.html:447` | přijmout |
| Scroll views | "Support default scrolling gestures and keyboard shortcuts" | vlastní rolování na `q-harmonika`, jinak systémové | `preview/knihovna.css` | přijmout s výhradou. Rolování v harmonice je vlastní, ale pružné |
| File management | "Help people be confident that their work is always preserved" | `Save backup` a `Erase everything` | `preview/screens/22-data.html:311,537` | přijmout. Záloha je manuální, Apple by chtěl periodickou |
| Offering help | "directly relate the help you provide to the precise action or task people are doing right now" | tabulka gest na úvodu, `nápověda` u přepínačů | `preview/screens/21-uvod.html:181-211` | přijmout |
| Charts | "An effective chart highlights a few key pieces of information in a dataset" | křivka Runway, pruh Cash, budík poslaných | `preview/moduly/05-graf.js` | přijmout. Věta vyžaduje, aby graf vyznačoval málo klíčových údajů, a neříká nic o objemu textu ani o tom, kolik prvků smí mít. Podle ní se tři grafy v jedné kartě posuzují samostatně, ne jako souprava |
| Collaboration and sharing | "Place the Share button in a convenient location, like a toolbar" | `Copied. You send it.` v Radaru a Outreach | `preview/screens/26-radar.html:1314` | přijmout. Kopíruje se text, ne soubor |
| Notifications | "you have to get their consent" | žádné notifikace | neexistuje | přeskočit. Neodesílají se, a není tedy k čemu žádat souhlas |
| Drag and drop | "As much as possible, support drag and drop throughout your app" | CRM karta se mezi fázemi táhne; soubory se přetahují do nahrávací plochy | `preview/moduly/40-obchod.js:3951-3974`, `preview/kokonut.js:609-618`, `preview/soucastky.js:2052-2064` | přijmout s výhradou. Není to nepoužitý vzor. U CRM je na hrubém ukazovátku tah zakázaný; ověřit rovnocennou klávesnicovou změnu fáze, kterou tento řádek nedokazuje |
| Going full screen | "Support full-screen mode when it makes sense" | neexistuje | neexistuje | přeskočit. Žádné video, žádná hra |
| Ratings and reviews | "Ask for a rating only after people have demonstrated engagement" | žádná žádost | neexistuje | přeskočit. Soukromá aplikace pro jednoho člověka, v App Storu není |
| Index, počet | **HIG to neřeší** | fragment tvrdí `22 screens`, registrace má 41, běh přepíše na `D.pocetObrazovek()` | `preview/screens/13-nastaveni.html:1196`, `preview/moduly/50-system.js:1383` | přiznat. Jediné prokazatelně nepravdivé tvrzení ve zdroji |

### 2.3 Souhrn verdiktů

| Verdikt | Počet | Které |
| --- | --- | --- |
| přijmout včetně výhrad | 49 | Řádky oddílu 2.2 s verdiktem přijmout, včetně Drag and drop; výhrady jsou zapsané přímo u dané položky |
| přiznat | 17 | Launching obnovení, Progress refresh, Alerts role, Action sheets destruktivita, Undo několikrát, Undo výsledek, Undo mimo zakázku, Gestures hledání, Sidebars, Split views výběr, Split views šířka, Sheets tlačítka, Entering data validace, Managing accounts odklad přihlášení a mazání, Multitasking, Index počet |
| přeskočit | 3 | Notifications, Going full screen, Ratings and reviews |

Počty jsou počty verdiktů v tabulce 2.2, nikoli témat z původního
souhrnu. Tabulka má 69 řádků: 49 + 17 + 3. Starý souhrn 34 + 15 + 4
neodpovídal ani své vlastní tabulce. Drag and drop se nepřeskakuje:
CRM tah i přetažení souborů jsou ve zdrojích. Přijmout s výhradou není
potvrzení přístupné náhradní cesty pro každý tah.

## 3. Seznam změn po souborech

Tabulka pro písaře. Každý řádek je jeden commit, žádný řádek nemění bránu.

| Soubor | Co se mění | Proč, citace | Riziko |
| --- | --- | --- | --- |
| `preview/app.js:1114-1123,3549` | přejmenovat `zpet()` na `zpetView()` a uvolnit jméno `zpet` pro zrušení úkonu | "Help people predict the results of undo and redo" | střední. `zpet` je vystaveno v `window.Etalon.app` a voláno z `projdi.js`, `povel.js` a `pohyb.js` |
| `preview/moduly/20-penize.js:309-341,597-599` | `smazVydaj` a smazání klienta dostanou Undo v hlášce místo tichého smazání | "Let people undo multiple times" | nízké. Serverový zápis jde přes frontu, Undo musí jít stejnou cestou |
| `preview/app.js:1511-1533` | `vyber()` dostane `Back` a destruktivní řádek dostane tlačítko s držením místo `div.row` | "Make destructive choices visually prominent" a "Provide an alternative to the Done button" | střední. `vyber` volá šest modulů, změna značky řádku se dotkne všech |
| `preview/moduly/30-zapis.js:1165-1171` | `Clear` v `svihUklid` se vyznačí jako destruktivní | "Make destructive choices visually prominent" | nízké |
| `preview/screens/04-zakazky.html:447-448` | prázdnému stavu přidat tlačítko `New job` | "give them a button or link to do so if possible" | nízké. Mění počet tlačítek, `shoda` a `pretek` měří geometrii |
| `preview/screens/09-kasa.html:967-975` | totéž na `The till is empty`, tlačítko na příjem | "give them a button or link to do so if possible" | nízké |
| `preview/screens/26-radar.html:992,1132,1215` | akci dostane `No leads waiting`, ne však `No saved SEO reading`, kde je akcí uložit audit | "give them a button or link to do so if possible" | nízké |
| `preview/screens/49-ridic.html:253` | `No alerts` nepotřebuje akci, je to pravda, ne nedostatek. Beze změny | "don't show crucial information that could then disappear" | žádné |
| `preview/screens/13-nastaveni.html:697-736` | rozdělit blok Device na dva, vzhled a zařízení | "Minimize the number of settings you offer" | střední. Šest přepínačů za sebou, rozdělení mění výšku obrazovky, `mezery` a `kompozice` měří |
| `preview/screens/13-nastaveni.html:727-731` | `Lock on open` přejmenovat na větu se slovesem | **HIG to neřeší**, jde o srozumitelnost popisku | nízké |
| `preview/moduly/50-system.js:482,1343` | `At the device` nahradit prázdným stavem, když nikdo není přihlášen, a jménem, když ano | **HIG to neřeší**, jde o věrnost, ne o vzor | nízké. Věta je dnes ve dvou modulech |
| `preview/app.js:2064-2065,2097` | tah od horní hrany přestat otevírat Hledání, nahradit ho obnovením dat z `S.stahni(true)` | "Avoid conflicting with gestures that access system UI" a "they also expect automatic refreshes to occur periodically" | vysoké. Hledání se dnes otevírá třemi cestami, `pipeline-responsive` projíždí pět šířek |
| `preview/app.js:568-606`, `preview/console.css:208,339` | na šířce nad 1186 bodů vystavit vedle slotů trvalý `.console-aside` s 21 řádky rozcestníku, na telefonu zůstat u medailonu | "In general, show no more than two levels of hierarchy in a sidebar" | vysoké. `.console-aside` je dnes v kůži Surface schovaný záměrně, viz `preview/build.py:239-245` |
| `preview/screens/12-hledani.html:260-270` | přidat scope bar nad výsledky se skupinami, které už rozcestník v boku počítá | "Clearly display the current scope of a search" | nízké |
| `preview/screens/13-nastaveni.html:1196` | `22 screens` v fragmentu opravit na počet z registrace, nebo odstranit, protože běh to stejně přepíše | **HIG to neřeší**, jde o nepravdivé tvrzení ve zdroji | nízké |
| `preview/app.js:429-431` | přidat `Delete account` vedle `Sign out`, s potvrzovacím dialogem, který maže relaci i data | "you must also help them delete it, not just deactivate it" | vysoké. `session` a `storage-privacy` sahají na `odhlas()` a na `resetRelace()` |
| `preview/moduly/74-ucet.js:121-122` | `vycistiHeslo()` rozšířit na nové heslo, aby se po každém pokusu čistilo i pole obnovy | "Never prepopulate a password field" | nízké |

Tabulka v tomhle oddílu už neobsahuje Undo na mazání zakázky. Původně
navrhovala dva řádky pro `preview/moduly/10-cas.js`, které stavěly druhé
Undo. To už existuje: `smazZakazku()` (`preview/moduly/10-cas.js:1214-1281`)
ukládá stav před zápisem do hromádky `vratitZakazky` a `vratZakazku()`
(`:175-205`) ho vrací, tedy zakázku, neplacené faktury na původní místo
(`d.platby.splice(Math.min(r.poradi, d.platby.length), 0, r.platba)`, `:189`),
odváženou zaplacenou fakturu, nabídku i slib. Stojí to za sebou i dvakrát,
protože hromádka je `pop()`, ne jedno pole. Dokazuje to brána `undo`
(`prime/brany.js:79-80`, `preview/undo-test.cjs:184-212`).

## 4. Brány, které kódují jiné pravidlo, než chce Apple

Zdroj seznamu je `prime/brany.js:67-170`. Klíč, soubor, pravidlo, co z
něj má být. **Tyto soubory se v tomto plánu neupravují.**

| Klíč | Soubor a řádek | Pravidlo, které dnes platí | Co z něj má být |
| --- | --- | --- | --- |
| `ui02-ack` | `preview/ui02-acceptance-test.cjs:222-257` | klikne na `smaz`, pak na `smazOpravdu` přes `pointerdown` a `pointerup`, a ověří, že v aplikaci nula živých zakázek a na serveru jeden řádek s `smazano` | k tomu přidat, že dialog má `role="dialog"` a `aria-modal="true"`, že Escape ho zavírá bez smazání a že je dosažitelný klávesnicí. Citace: "Always give people an obvious way to dismiss a modal view" |
| `ui02-ack` | `preview/ui02-acceptance-test.cjs:239-249` | tvrdí `smaz.vAppce === 0` a hrob na serveru, a ničeho jiného | tvrdit, že po smazání existuje Undo v hlášce a že Undo vrátí zakázku. Citace: "Let people undo multiple times" |
| `ui02-vazby` | `preview/ui02-vazby-test.cjs:153-156,179-183,225-231` | přetečení plochy do 1 bodu, orezaný text žádný, pole drží 60 procent názvu, klik na klienta otevře detail, platba 1000 dohledatelná, `faktura` otevře plachtu | k tomu tvrdit, že prázdný stav má akci a že dlouhý název se v něm neobjeví. Citace: "give them a button or link to do so if possible" |
| `shoda-pipeline` | `preview/shoda-pipeline-test.cjs:22-38` | na 402 a 1440 musí být stejný počet polí, tlačítek a štítků v All a List, odebraná karta sníží přesně jeden z každého | k tomu tvrdit, že prázdný stav má na obou šířkách stejnou výšku. Citace: "Provide clear next steps on any blank screens" |
| `pipeline` | `preview/pipeline-design-test.cjs:265-278` | nula přetečení dokumentu i plochy, šest fází, počet karet, finanční součty, první pracovní položka nad lištou, první akce 44 bodů | k tomu tvrdit, že prázdný stav je na obou šířkách a že má stejnou výšku. Citace: "If a section is empty, explain why its content is unavailable" |
| `pipeline-navigation` | `preview/pipeline-design-test.cjs:56-186` | rozsah All a Sales, přechod mezi Board a List, fokus na stupeň, sibling smoke přes `klienti`, `nabidky`, `sliby`, `seo` | k tomu tvrdit, že vybraný rozsah má trvalé zvýraznění a že se dá přepnout zpět na All bez ztráty rozvržení. Citace: "persistently highlight the current selection" |
| `pipeline-responsive` | `preview/pipeline-design-test.cjs:193` | pět šířek, 320, 360, 768, 1024, 1920, dvě kůže, plná i prázdná data, dvacet stavů | k tomu tvrdit, že prázdný stav se na 320 vejde bez přetečení a že jeho tlačítko má 44 bodů. Citace: "a button needs a hit region of at least 44x44 pt" |
| `lautomation` | `preview/lautomation-nasucho.js:101` | chyba čtení musí ukázat unavailable, ne zdravé prázdno, a mít ruční `Retry read` | nechat beze změny, je to přesná shoda. Dodat tvrzení, že `Retry read` je tlačítko, ne hláška, a že je dosažitelné klávesnicí |
| `lautomation` | `preview/lautomation-nasucho.js:55` | jediné zdravé prázdno je potvrzené prázdné pole ze serveru | nechat. Pravidlo, které Apple nemá, ale je správné: prázdno nesmí být vymyšlené |
| `automation-ui` | `preview/automation-ui-test.cjs:25-29` | Automations je vlastní obrazovka, ne přesměrování, a pět pracovist se otevírá po svých odkazech | nechat. K tomu tvrdit, že chyba v `data-p="chybaBox"` je viditelná bez dialogu. Citace: "Avoid using an alert merely to provide information" |
| `automation-ui` | `preview/automation-ui-test.cjs:34` | `chybaBox` je skrytý, když data přijdou | nechat |
| `ux-states` | `preview/ux-states-test.js:68-84` | prázdný výsledek palety má živou oblast `role="status"` mimo `listbox`, zní `No matches`, a stará hláška se vyprázdní | nechat. Přesná shoda s "Provide clear next steps on any blank screens" |
| `ux-states` | `preview/ux-states-test.js:86-96` | dialog má pole pojmenované viditelným nadpisem a hodnota přežije změnu | nechat. Citace: "make sure people understand that they must provide the required data before they can proceed" |
| `ux-states` | `preview/ux-states-test.js:33-66` | potvrzení IME a navigace kandidátem nespustí příkaz palety | nechat |
| `control-states` | `preview/control-states-test.js:37-54` | vedlejší tlačítko nemá zvednutou plochu v klidu, má 44 bodů, na dotyku nemá lpivý hover, fokus je vidět, zakázané tlačítko se nemačká a má `cursor: not-allowed` | nechat. Jediné číslo, které Apple o velikosti ovládání vydal, je už měřené |
| `session` | `preview/session-nasucho.js:106-115` | odhlášení maže soukromá data, frontu a kurzor, a nepíše hroby | nechat. Citace o mazání účtu tu neplatí, protože Papayai účet nevlastní |
| `session` | `preview/session-nasucho.js:149-157` | aplikace vyprázdní soukromé DOM a načte se na stejném originu právě jednou na dokument | při přidání `Delete account` rozšířit, aby mačala i serverovou relaci a aby požadavek nešel dvakrát |
| `storage-privacy` | `preview/storage-privacy-test.cjs:12-16` | chyba čtení 401, 403, 409 a 503 neprozradí tělo odpovědi a 401 a 403 řeknou `Přihlas se znovu` | nechat. Odpovídá "Show people when a command can't be carried out and help them understand why" |
| `storage-privacy` | `preview/storage-privacy-test.cjs:17-21` | konflikt 409 si frontu ponechá a diagnostiku očistí | nechat |
| `storage-privacy` | `preview/storage-privacy-test.cjs:26-31` | nejasný commit po `post` nebo `patch` zůstává `unknown`, fronta se nevyprázdní, druhý pokus nic nepošle | nechat |
| `storage-privacy` | `preview/storage-privacy-test.cjs:36-38` | prázdný ACK zůstává `unknown` a nevyplachuje čekající zápisy | nechat |
| `build` | `preview/build.py:1890` | padá na U+2010 až U+2015 a U+2212 | nechat. Tento dokument je psaný podle `skill://papayai-pomlcky` |
| `fikce` | `preview/fikce.py` | hledá vymyšlené záznamy v appce, galerii, `docs` a `lovec` | nechat. Žádná věta v oddílu 1 není záznam podniku |
| `undo` | `preview/undo-test.cjs:184-212` | Undo na mazání zakázky vrátí zakázku, neplacenou platbu na původní pořadí, odváženou nabídku a slib i odváženou zaplacenou fakturu, a dvě smazané zakázky za sebou jdou vrátit jedna po druhé | rozšířit na jmenovitý výčet úkonů, které Undo nemají, protože jsou nevratné, a ne na všechno, co se vrátit dá. Od 4. října 2026 Undo mají i výdaj a karta klienta, brána je ale stále nepokrývá |

Jedna nová brána, kterou tento plán potřebuje a dnes není:

| Nový klíč | Co má tvrdit | Citace |
| --- | --- | --- |
| `prazdno` | Na každé obrazovce, která může být prázdná, má prázdný stav titulek, jednu větu a jedno tlačítko s akcí, která ten stav ukončí. Titulek je `b`, věta pod ním, tlačítko pod obojím. Stejná výška na 320 a 1440. Výjimka: stavy, které znamenají čistotu, akci nemají | "Provide clear next steps on any blank screens" a "give them a button or link to do so if possible" |

## 5. Ordered implementation steps

Každý krok je samostatně nasaditelný a po každém jsou všechny brány
zelené. Krok neznamená commit, znamená jednu dodávku.

**Krok 1. Počty v Indexu.** `preview/screens/13-nastaveni.html:1196`.
Fragment tvrdí `22 screens`, registrace má 41. Věta je jedna, soubor se
nesahá, `build` běží dál. Brána `build`. Sem patří, protože je to jediné
tvrzení v repozitáři, které je prokazatelně nepravdivé, a stojí to za hod.

**Krok 2. `Lock on open` a `At the device`.**
`preview/screens/13-nastaveni.html:727-731`,
`preview/moduly/50-system.js:482,1343`. Přejmenovat přepínač, aby sloveso
říkalo, co dělá, a opravit prázdný stav účtu. Apple k zámku neříká nic,
takže jde o věrnost, ne o shodu. Brány `build`, `projdi`, `check`.

**Krok 3. Rozdělit blok Device.** `preview/screens/13-nastaveni.html:697-736`.
Šest přepínačů za sebou na dva. Mění výšku obrazovky, proto brány
`mezery`, `kompozice`, `pretek`, `shoda`. První krok, který něco měří.

**Krok 4. Hotovo před psáním tohoto plánu. Undo na mazání zakázky.**
`preview/moduly/10-cas.js:1214-1281` a `:175-205`. Stav se schovává před
zápisem do hromádky `vratitZakazky`, hláška na seznamu Jobs dostane
tlačítko Undo, a Undo vrací zakázku i to, co smazání odvázalo. Serverový
hrob se nemění. Tento krok nesmí být znovu napsán, protože by stavěl
druhé Undo vedle hromádky, která už existuje. Brána `undo`
(`preview/undo-test.cjs`) to dokazuje.

**Krok 5. Undo na výdaj, klienta a zápis.**
`preview/moduly/20-penize.js:309-341`,
`preview/moduly/30-zapis.js:1165-1171`. Stejný vzor, tři místa. Brány
`storage-privacy`, `projdi`, `lautomation`.

**Krok 6. Přejmenovat `zpet()` na `zpetView()`.**
`preview/app.js:1114-1123` a export na `:3549`. Dnes `zpet()` je pořád
návrat v historii (`preview/moduly/10-cas.js:81-84` to přiznává), takže
krok platí dál. Podmínkou už není krok 4, ten hotový je; podmínkou je
krok 5, aby se jméno `zpet` uvolnilo zrušení úkonu, až bude ho potřebovat
více než jedno místo. Brány `projdi`, `ux-states`.

**Krok 7. `vyber()` dostane Zpět a destruktivní styl.**
`preview/app.js:1511-1533`. Změna značky řádku, dotkne se šesti modulů.
Brány `automation-ui`, `automation-profile-ui`, `ux-states`, `projdi`.

**Krok 8. Prázdné stavy dostanou akci.**
`preview/screens/04-zakazky.html:447-448`,
`preview/screens/09-kasa.html:967-975`,
`preview/screens/26-radar.html:992,1215`. Tlačítko tam, kde prázdno
znamená `ještě nezačalo`, žádné tam, kde znamená `je čistě`, tedy
`49-ridic.html:253`. Nová brána `prazdno`. Brány `check`, `shoda`,
`pretek`, `mezery`.

**Krok 9. Tah od horní hrany.** `preview/app.js:2064-2065,2097`. Přestat
otevírat Hledání, začít obnovovat data. Největší behaviorální zásah,
proto až po kroku 8, kdy už prázdný stav umí vysvětlit, proč je prázdný.
Brány `pipeline-responsive`, `projdi`, `ux-states`, `pretek`.

**Krok 10. Scope bar v hledání.** `preview/screens/12-hledani.html:260-270`.
Skupiny, které rozcestník v boku už počítá. Brány `pretek`, `shoda`.

**Krok 11. Trvalá navigace na širším displeji.**
`preview/app.js:568-606`, `preview/console.css:208,339`. `.console-aside`
je dnes v kůži Surface schovaný schválně
(`preview/build.py:239-245`). Tento krok to rozhodnutí ruší a musí být
odsouhlasen dřív, než se do něj pustí kód. Brány `stul`, `shoda`,
`kompozice`, `pretek`, `pipeline`.

**Krok 12. `Delete account`.** `preview/app.js:429-431`. Vedle `Sign out`,
dialog, serverová relace i data. Musí projít `session` a `storage-privacy`
bez změny jejich smyslu. Brány `session`, `storage-privacy`, `projdi`,
`ui02-ack`.

**Krok 13. Brána `undo` rozšířit na ostatní úkony.**
`prime/brany.js:79-80` a `preview/undo-test.cjs`. Klíč `undo` dnes existuje
a kryje jen mazání zakázky. Rozšíření má být jmenovitý výčet úkonů, které
Undo nemají, protože jsou nevratné, ne to, co se vrátit dá. Kandidáti jsou
výdaj (`preview/moduly/20-penize.js:357-360`), smazání klienta
(`preview/moduly/40-obchod.js:1766-1800`), Inbox, který drží jen poslední
stav v proměnné `vratit` (`preview/moduly/30-zapis.js:1068,1156,1189`), a
redo, které v repu není.

**Krok 13 je HOTOVÝ, 1. října 2026**, viz `docs/rebuild/decisions.md` D42.
Brána má teď jmenovitý výčet pěti kandidátů s verdiktem pro každý
(`preview/undo-test.cjs`, hlavička na začátku souboru) a kryje dva: smazání
zakázky a Inbox. Tvrzení vzrostla ze 24 na 38.

Tři kandidáti byli odmítnuti a to je zapsané, ne přehlédnuté:

- **výdaj a smazání klienta** obojí dostaly Undo 4. října 2026, takže
  důvod, pro nějž tu byly vyškrtnuty, už neplatí. Tvrzení "u výdaje Undo
  není" by je stejně jako dřív zavřelo dveře, proto je brána dodnes
  nepokrývá, a to je mezera, ne rozhodnutí,
- **Inbox** drží jen poslední stav v proměnné `vratit`, takže jde o
  omezení, ne o chybějící vzorec,
- **redo** v repu není a do výčtu zničitelných úkonů nepatří; věta Apple
  omezuje horní mez, když už daná věc existuje, neříká, že má existovat.

**Krok 14. Srovnat `docs/16-backlog.md` a `docs/20-upgrade.md`.** Seznam
bran a položka UI-12, která má dnes `Stav: in-progress` a nedodělané
auth, data a mazání účtu (`tasks/todo.md:1193-1204`).

## 6. Rizika a otevřené otázky

Tato část je pro vlastníka, ne pro písaře.

### 6.1 Co se musí rozhodnout před krokem 1

1. **Tah od horní hrany, krok 9, je největší zásah a nejméně jistý.**
   Dnes je hledání otevřitelné třemi cestami, lomítkem `/`
   (`app.js:2220`), tahem od horní hrany (`app.js:2097`) a tlačítkem
   v boku rozcestníku. Změna jedné cesty zanedbává dvě další
   dohledatelnosti, což je `offering-help` v opačném směru. Je potřeba
   rozhodnout, zda horní hrana obnovuje data, nebo se tah od horní hrany
   zruší úplně a nechá ji systému.
2. **`.console-aside`, krok 11, není chyba, je to rozhodnutí.**
   `preview/build.py:239-245` to popisuje výslovně a s měřením na
   sestaveném `index.html` ze dne 26. září 2026. Krok 11 ruší rozhodnutí,
   ne opravuje vadu.
3. **`Lock on open` nemá v HIG žádný základ.** Je to brána, ne zámek,
   jak `app.js:3413-3424` přiznává v komentáři. Apple o zámku aplikace
   nevydal nic. Krok 2 nesmí začít slovy "Apple to chce".

### 6.2 Číselné cíle, které nejsou

Žádný počet prázdných stavů, žádná výška prázdného stavu, žádný počet
kroků úvodu, žádný počet slotů v liště, žádná vzdálenost refresh controlu,
žádná doba zámku, žádný počet položek v kontextové nabídce. Pro všechna
tato platí **HIG to neřeší**, ověřeno hledáním ve 132 stažených JSON
souborech. Jediná čísla, která smějí do tohoto dokumentu přijít, jsou ta,
co Apple vydal: 44x44 pt na ovládání, 4 tlačítka v action sheetu,
2 úrovně v sidebaru, 6 záložek v tab view a poměr 1:2 ve split view.

### 6.3 Otevřené otázky pro vlastníka

1. **`Delete account` a jediný účet.** `docs/30-soukromi.md` mluví o
   zásadách, `preview/app.js:429-431` umí jen `Sign out`. Kdo vlastní účet
   a kdo smí smazat data celého týmu? `docs/14-tym.md` říká, že u
   přístroje sedí jeden člověk, ale tabulky jsou týmové.
2. **`22 screens` proti 41.** `preview/screens/13-nastaveni.html:1196` je
   starý zlomek, `preview/moduly/50-system.js:1383` to přepíše
   `D.pocetObrazovek()`. Které číslo je správné, to jest kolik obrazovek
   má být vidět v Indexu? Viz `docs/apple-plans/08-principles.md`, bod
   6.3.8.
3. **Hledání a horní hrana.** Viz 6.1 bod 1. Musí rozhodnout ten, kdo drží
   přístroj, ne plán.
4. **Plachta `vyber()` bez Zpětu.** `preview/app.js:1511-1533`. Dnes se dá
   zavřít jen klepnutím na řádek, Escape (`app.js:2211`) zavírá, ale bez
   tlačítka. Je to vada, nebo záměr, protože výběr je krátký a volí se
   v jednom kroku? Apple by řekl, že párovat s `Back`.
5. **Prázdno, které akci nemá a nemá mít.** `49-ridic.html:253` a
   `13-nastaveni.html:529`. Apple píše "remember that empty states are
   usually temporary", a tohle jsou stavy, které trvají. Nová brána
   `prazdno` musí mít výjimku, jinak bude nutné vymyslet akci tam, kde
   žádná není.
6. **Hledání v jednom místě.** Apple chce jedno místo. Papayai má
   obrazovku a paletu. Dnes paleta hledá jen v `MODULY` (`app.js:1563`),
   ne v datech, takže je to zkratka, ne druhé hledání. Je toto čtení
   správné?
7. **Co z Patterns vůbec neplatí.** `drag-and-drop`, `going-full-screen`,
   `ratings-and-reviews` a `notifications` jsou mimo soukromou pracovní
   appku pro jednoho člověka. Je správné je vynechat, nebo má být
   jménovitě zapsáno, že pro ně není důvod hledat shodu? Tento plán je
   zapisuje do 2.3.
