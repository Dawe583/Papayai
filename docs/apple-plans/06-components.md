# 06. Součástky proti Appleho HIG

Plan, ne změna. Kód, brány, doklady ani git se v tomto plánu nemění.
Jeden výstup: tento soubor.

Předmět otázky: má součástková knihovna Papayai (`preview/knihovna.css`,
6189 řádků, `preview/knihovna.html`,
`preview/soucastky.js` 2501 řádků) stát na tom, co Apple píše do
Human Interface Guidelines, a kde se vědomě odchyluje. Součástka je tu
jednotkou, kterou brány měří, takže shoda s Apple je zároveň otázka, co
brány smí měřit dál.

## 0. Zdroj a podmínky citace

Staženo 28. září 2026 z adresy
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/`.
Lidská stránka HIG je JavaScript aplikace a její HTML je prázdný, takže
text byl vytažen ze všech uzlů `type: "text"` pod `primaryContentSections`.

Index `components.json` má prázdné `primaryContentSections` a jen
`topicSections` s osmi skupinami. Z nich byly vytaženy podstránky a
staženy všechny, co plán potřebuje:

| Skupina z indexu | Podstránky stažené |
| --- | --- |
| layout-and-organization | `boxes`, `collections`, `column-views`, `disclosure-controls`, `labels`, `lists-and-tables`, `lockups`, `outline-views`, `split-views`, `tab-views` |
| menus-and-actions | `activity-views`, `buttons`, `context-menus`, `dock-menus`, `edit-menus`, `home-screen-quick-actions`, `menus`, `ornaments`, `pop-up-buttons`, `pull-down-buttons`, `the-menu-bar`, `toolbars` |
| navigation-and-search | `path-controls`, `search-fields`, `sidebars`, `tab-bars`, `token-fields` |
| presentation | `action-sheets`, `alerts`, `page-controls`, `panels`, `popovers`, `scroll-views`, `sheets`, `windows` |
| selection-and-input | `color-wells`, `combo-boxes`, `digit-entry-views`, `image-wells`, `pickers`, `segmented-controls`, `sliders`, `steppers`, `text-fields`, `toggles`, `virtual-keyboards` |
| status | `activity-rings`, `gauges`, `progress-indicators`, `rating-indicators` |
| system-experiences | `app-shortcuts`, `complications`, `controls`, `live-activities`, `notifications`, `snippets`, `status-bars`, `top-shelf`, `watch-faces`, `widgets` |

Každá citace v oddílu 1 nese adresu lidské stránky ve tvaru
`https://developer.apple.com/design/human-interface-guidelines/<podstranka>`.
Všech 24 použitých adres vrací 200.

Tři věci, které musí být řečeny, jinak je dokument podváděný:

- **Paměť citace.** Ve výpisech je U+2014 EM DASH nahrazen U+002D
  HYPHEN-MINUS podle skillu `papayai-pomlcky`. Slova, pořadí slov a
  ostatní interpunkce nejsou měněny. U+2014 nenese význam, nese typografii.
  Apostrofa U+2019 v originále zůstává, není v seznamu zakázaných znaků.
- **`HIG to neřeší`.** Kde Apple větu nevydá, je tam `HIG to neřeší`.
  Žádné číslo, žádný pixel a žádný rádius v tomto dokumentu není vymyšlen.
  Kde Apple číslo vydá (44x44 pt, 68 bodů, pět až sedm segmentů,
  15 znaků nadpisu), je v citaci a je jmenovité.
- **Rozsah citace.** Citace se táhnou z jedné stránky HIG, pokud to
  stránka sama neodkazuje na jinou. Kde citace obsahuje odkaz na jinou
  komponentu, je to v textu napsané anglicky.

## 1. Appleho pravidla po součástkách, doslova

### 1.1 Tlačítko

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/buttons>

> "As a general rule, a button needs a hit region of at least 44x44 pt -
> in visionOS, 60x60 pt - to ensure that people can select it easily,
> whether they use a fingertip, a pointer, their eyes, or a remote."

> "Always include a press state for a custom button. Without a press
> state, a button can feel unresponsive, making people wonder if it's
> accepting their input."

> "Keep the number of prominent buttons to one or two per view.
> Presenting too many prominent buttons increases cognitive load,
> requiring people to spend more time considering options before making
> a choice."

> "Use style - not size - to visually distinguish the preferred choice
> among multiple options. When you use buttons of the same size to offer
> two or more options, you signal that the options form a coherent set
> of choices."

> "System buttons offer a range of styles that support customization
> while providing built-in interaction states, accessibility support,
> and appearance adaptation. Different platforms define different styles
> that help you communicate hierarchies of actions in your app."

> "Don't assign the primary role to a button that performs a
> destructive action, even if that action is the most likely choice.
> Because of its visual prominence, people sometimes choose a primary
> button without reading it first. Help people avoid losing content by
> assigning the primary role to nondestructive buttons."

> "Prefer buttons that have a discernible background shape and fill. It
> tends to be easier for people to see a button when it's enclosed in a
> shape that uses a contrasting background fill. The exception is a
> button in a toolbar, context menu, alert, or ornament where the shape
> and material of the larger component make the button comfortably
> visible."

> "Avoid creating a custom button that uses a white background fill and
> black text or icons. The system reserves this visual style to convey
> the toggled state."

> "In general, prefer circular or capsule-shape buttons. People's eyes
> tend to be drawn toward the corners in a shape, making it difficult
> to keep looking at the shape's center. The more rounded a button's
> shape, the easier it is for people to look steadily at it. When you
> need to display a button by itself, prefer a capsule-shape button."

> "Square buttons aren't intended for use in toolbars or status bars."

> "Use an image button in a view, not in the window frame. For example,
> avoid placing an image button in a toolbar or status bar. If you need
> to use an image as a button in a toolbar, use a toolbar item."

**Kde Apple deleguje systému.** Věta o systémových tlačítkách je přímá:
Hotovou sadu stylů, stavů, přístupnosti a přizpůsobení vzhledu dodává
systém. Webová stavba si ji musí napodobit ručně, a proto je pro Papayai
každá z těch čtyř slov mimořádně drahá. Papayai je jedno tlačítko
`.q-btn` s osmi variantami a třemi velikostmi, ne systémová tlačítka.

### 1.2 Přepínač, zaškrtávátko, rádiové tlačítko

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/toggles>

> "Make sure the visual differences in a toggle's state are obvious.
> For example, you might add or remove a color fill, show or hide the
> background shape, or change the inner details you display - like a
> checkmark or dot - to show that a toggle is on or off. Avoid relying
> solely on different colors to communicate state, because not everyone
> can perceive the differences."

> "Use the switch toggle style only in a list row. You don't need to
> supply a label in this situation because the content in the row
> provides the context for the state the switch controls."

> "Outside of a list, use a button that behaves like a toggle, not a
> switch. For example, the Phone app uses a toggle on the filter button
> to let users filter their recent calls. The app adds a blue highlight
> to indicate when the toggle is active, and removes it when the toggle
> is inactive."

> "In general, don't replace a checkbox with a switch. If you're already
> using a checkbox in your interface, it's probably best to keep using
> it."

> "Use switches, checkboxes, and radio buttons in the window body, not
> the window frame. In particular, avoid using these components in a
> toolbar or status bar."

> "Prefer a switch for settings that you want to emphasize. A switch has
> more visual weight than a checkbox, so it looks better when it
> controls more functionality than a checkbox typically does."

> "Accurately reflect a checkbox's state in its appearance. A checkbox's
> state can be on, off, or mixed. If you use a checkbox to globally turn
> on and off multiple subordinate checkboxes, show a mixed state when
> the subordinate checkboxes have different states."

> "Use a checkbox instead of a switch if you need to present a hierarchy
> of settings."

> "Consider using a label to introduce a group of checkboxes if their
> relationship isn't clear. Describe the set of options, and align the
> label's baseline with the first checkbox in the group."

> "Typically displayed in groups of two to five, radio buttons present a
> set of mutually exclusive choices."

> "Avoid listing too many radio buttons in a set. A long list of radio
> buttons takes up a lot of space in the interface and can be
> overwhelming. If you need to present more than about five options,
> consider using a component like a pop-up button instead."

> "Use consistent spacing when you display radio buttons horizontally.
> Measure the space needed to accommodate the longest button label, and
> use that measurement consistently."

**Kde Apple deleguje systému.** Přepínač má v systému předepsanou
zelenou barvu, tvar dráhy a tloušťku knoflíku. Papayai kreslí 40 na 24
ručně (`preview/knihovna.css:1614-1649`) a barvu přebírá z akcentu, což
je vědomá volba, protože paleta je černobílá.

### 1.3 Pás záložek a tab bar

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/tab-views>

> "Avoid providing more than six tabs in a tab view. Having more than
> six tabs can be overwhelming and create layout issues. If you need to
> present six or more tabs, consider another way to implement the
> interface. For example, you could instead present each tab as a view
> option in a pop-up button menu."

> "Make sure the controls within a pane affect content only in the same
> pane. Panes are mutually exclusive, so ensure they're fully
> self-contained."

> "Use a tab view to present closely related areas of content. The
> appearance of a tab view provides a strong visual indication of
> enclosure."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/tab-bars>

> "Use a tab bar to support navigation, not to provide actions. A tab bar
> lets people navigate among different sections of an app, like the
> Alarm, Stopwatch, and Timer tabs in the Clock app. If you need to
> provide controls that act on elements in the current view, use a
> toolbar instead."

> "Make sure the tab bar is visible when people navigate to different
> sections of your app. If you hide the tab bar, people can forget
> which area of the app they're in. The exception is when a modal view
> covers the tab bar, because a modal is temporary and self-contained."

> "Don't disable or hide tab bar buttons, even when their content is
> unavailable. Having tab bar buttons available in some cases but not
> others makes your app's interface appear unstable and unpredictable.
> If a section is empty, explain why its content is unavailable."

> "Include tab labels to help with navigation. A tab label appears
> beneath or beside a tab bar icon, and can aid navigation by clearly
> describing the type of content or functionality the tab contains. Use
> single words whenever possible."

> "Use a badge to indicate that critical information is available. You
> can display a badge - a red oval containing white text and either a
> number or an exclamation point - on a tab to indicate that there's new
> or updated information in the section that warrants a person's
> attention. Reserve badges for critical information so you don't dilute
> their impact and meaning."

> "Avoid overflow tabs."

**Kde Apple deleguje systému.** Výška tab baru, počet viditelných
položek, přechod na More a barva vybrané položky jsou systémové. Papayai
má na telefonu čtyři sloty a uprostřed spouštěč (`preview/app.js:583-591`)
a na stole stejné čtyři (`preview/app.js:568-572`), takže overflow tab
neumí vzniknout a je to vlastní rozhodnutí, ne systém.

### 1.4 Boční panel

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/sidebars>

> "In general, show no more than two levels of hierarchy in a sidebar.
> When a data hierarchy is deeper than two levels, consider using a
> split view interface that includes a content list between the sidebar
> items and detail view."

> "Consider letting people hide the sidebar. People sometimes want to
> hide the sidebar to create more room for content details or to reduce
> distraction. When possible, let people hide and show the sidebar using
> the platform-specific interactions they already know."

> "Avoid hiding the sidebar by default to ensure that it remains
> discoverable."

Druhá citace je z téhož oddílu `Best practices`, ale ne bezprostředně
následující. Mezi nimi Apple píše, že na iPadOS lidé čekají systémové
gesto okraje, na macOS tlačítko nebo příkaz, a že na visionOS se okno
sidebaru spíš roztáhne, takže ho lidé skrývat nemusí.

> "Consider using a tab bar first. A tab bar provides more space to
> feature content, and offers enough flexibility to navigate between
> many apps' main areas. If you need to expose more areas than fit in a
> tab bar, the tab bar's convertible sidebar-style appearance can
> provide access to content that people use less frequently."

> "Avoid putting critical information or actions at the bottom of a
> sidebar. People often relocate a window in a way that hides its bottom
> edge."

> "Make sure any sidebar icon colors you choose serve a clear purpose."

> "When possible, let people customize the contents of a sidebar. A
> sidebar lets people navigate to important areas in your app, so it
> works well when people can decide which areas are most important and
> in what order they appear."

> "If your app's hierarchy is deep, consider using a sidebar within a
> tab in a tab bar. In this situation, a sidebar can support secondary
> navigation within the tab. If you do this, be sure to prevent
> selections in the sidebar from changing which tab is currently open."

**Kde Apple deleguje systému.** Skrytí a odhalení panelu přebírá systém
gestem. Webová stavba nemá gesto, musí mít tlačítko, a to je věc k
rozhodnutí, ne k odhadu.

### 1.5 Pruhový ovládací pás

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/toolbars>

> "A toolbar consists of one or more sets of controls arranged
> horizontally along the top or bottom edge of the view, grouped into
> logical sections."

> "In contrast to a toolbar, a tab bar is specifically for navigating
> between areas of an app."

> "Minimize the number of groups. Too many groups of controls can make a
> toolbar feel cluttered and confusing, even with the added space on iPad
> and Mac. In general, aim for a maximum of three."

> "Group navigation controls and critical actions like Done, Close, or
> Save in dedicated, familiar, and visually distinct sections. This
> reflects their importance and helps people discover and understand
> these actions."

> "Make sure the meaning of each control is clear. Don't make people
> guess or experiment to figure out what a toolbar item does. Prefer
> simple, recognizable symbols for items instead of text, except for
> actions like edit that aren't well-represented by symbols."

> "Prefer system-provided symbols without borders. System-provided
> symbols are familiar, automatically receive appropriate coloring and
> vibrancy, and respond consistently to user interactions. Borders (like
> outlined circle symbols) aren't necessary because the section provides
> a visible container, and the system defines hover and selection state
> appearances automatically."

> "Use the standard Back and Close buttons. People know that the standard
> Back button lets them retrace their steps through a hierarchy of
> information, and the standard Close button closes a modal view. Prefer
> the standard symbols for each, and don't use a text label that says
> Back or Close. If you create a custom version of either, make sure it
> still looks the same, behaves as people expect, and matches the rest of
> your interface, and ensure you consistently implement it throughout
> your app or game."

> "Reduce the use of toolbar backgrounds and tinted controls. Any custom
> backgrounds and appearances you use might overlay or interfere with
> background effects that the system provides."

> "Don't title windows with your app name. Your app's name doesn't
> provide useful information about your content hierarchy or any window
> or area in your app, so it doesn't work well as a title."

> "Aim for a word or short phrase that distills the purpose of the
> window or view, and keep the title under 15 characters long so you
> leave enough room for other controls."

> "Make every toolbar item available as a command in the menu bar.
> Because people can customize the toolbar or hide it, it can't be the
> only place that presents a command."

**Kde Apple deleguje systému.** Zaoblení prvků pruhu je soustředné se
zaoblením pruhu, barva symbolů a stavy nápovědy a výběru jsou systémové,
a automatické přetečení do overflow je systémové. Papayai má pruh
`console-toolbar` (`preview/console.css:272`, skládaný v
`preview/app.js:563-567`) a lištu příkazů `q-menu-lista`
(`preview/knihovna.css:4528`), obojí vlastní.

### 1.6 Hledací pole

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/search-fields>

> "A search field is an editable text field that displays a Search icon,
> a Clear button, and placeholder text where people can enter what they
> are searching for."

> "Use placeholder text to help people know what they can search for."

> "If possible, start search immediately when a person types. Searching
> while someone types makes the search experience feel more responsive
> because it provides results that are continuously refined as the text
> becomes more specific."

> "Simplify search results. Provide the most relevant search results
> first to minimize the need for someone to scroll to find what they're
> looking for."

> "There are three main places you can position the entry point for
> search: As a tab in a tab bar. In a toolbar at the bottom or top of
> the screen. Directly inline with content."

> "Place search as an inline field when its position alongside the
> content it searches strengthens that relationship. When you need to
> filter or search within a single view, it can be helpful to have
> search appear directly next to content to illustrate that the search
> applies to it, rather than globally."

> "When at the top, position an inline search field above the list it
> searches, and consider pinning it to the top toolbar when scrolling."

> "In a search field in a dedicated area, consider immediately focusing
> the field when a person navigates to the area to help them search
> faster and locate the field more easily."

**Kde Apple deleguje systému.** Klávesnice po rozkliknutí, systémová
klávesa Cancel a systémová klávesa Search. Papayai klávesnici neřídí
(`inputmode="search"`, `preview/screens/12-hledani.html:264`) a
`enterkeyhint="search"` je jediné, co může.

### 1.7 Seznamy a tabulky

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/lists-and-tables>

> "Provide appropriate feedback when people select a list item. The
> feedback can vary depending on whether selecting the item reveals a
> new view or toggles the item's state. In general, a table that helps
> people navigate through a hierarchy persistently highlights the
> selected row to clarify the path people are taking. In contrast, a
> table that lists options often highlights a row only briefly before
> adding an image - such as a checkmark - indicating that the item is
> selected."

> "Keep item text succinct so row content is comfortable to read. Short,
> succinct text can help minimize truncation and wrapping, making text
> easier to read and scan."

> "Use descriptive column headings in a multicolumn table. Use nouns or
> short noun phrases with [odkaz na Apple Style Guide], and don't add
> ending punctuation. If you don't include a column heading in a
> single-column table view, use a label or a header to help people
> understand the context."

Hranaté závorky označují místo, kde je v JSON uzel `reference` na
externí stránku Apple Style Guide
(`https://support.apple.com/guide/applestyleguide/`). Jeho viditelné
slovo v textu stránky není, takže se zde nedoplňuje. Doslovné slovo po
odkazu je "title-style capitalization" a je na odkazu, ne v citaci.

> "When it provides value, let people click a column heading to sort a
> table view based on that column. If people click the heading of a
> column that's already sorted, re-sort the data in the opposite
> direction."

> "Consider using alternating row colors in a multicolumn table.
> Alternating colors can help people track row values across columns,
> especially in a wide table."

> "Use an outline view instead of a table view to present hierarchical
> data."

> "Let people resize columns. Data displayed in a table view often varies
> in width. People appreciate resizing columns to help them concentrate
> on different areas or reveal clipped data."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/outline-views>

> "Make it easy for people to expand or collapse nested containers."

Předchozí verze tohoto dokumentu citovala zde "Make it easy to people to
expand or collapse nested containers." a označovala to za překlep v
originále. Ke dnešnímu datu je to neplatné: v
`outline-views.json` stojí "easy for people". Překlep v originále už není,
doslovná citace proto zní tak, jak Apple píše dnes.

> "Retain people's expansion choices. If people expand various levels of
> an outline view to reach a specific item, store the state so you can
> display it again the next time. This way, people won't need to
> navigate back to the same place again."

> "Expose data hierarchy in the first column only. Other columns can
> display attributes that apply to the hierarchical data in the primary
> column."

> "Consider using a centered ellipsis to truncate cell text instead of
> clipping it. An ellipsis in the middle preserves the beginning and end
> of the cell text, which can make the content more distinct and
> recognizable than clipped text."

**Kde Apple deleguje systému.** Systém kreslí oddělovač, prstenec
zaostření řádku a zaoblení rohu vybraného řádku. Papayai kreslí linku
`border-bottom` (`preview/knihovna.css:1348`) a přístupnostní kmen
`.q-polozka:focus-visible` (`preview/knihovna.css:305-321`).

### 1.8 Modální dialog a potvrzovací dialog

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/alerts>

> "Use alerts sparingly. Alerts give people important information, but
> they interrupt the current task to do so. Encourage people to pay
> attention to your alerts by making certain that each one offers only
> essential information and useful actions."

> "In all platforms, alerts display a title, optional informative text,
> and up to three buttons."

> "Write a title that clearly and succinctly describes the situation.
> You need to help people quickly understand the situation, so be
> complete and specific, without being verbose. As much as possible,
> describe what happened, the context in which it happened, and why."

> "Place buttons where people expect. In general, place the button
> people are most likely to choose on the trailing side in a row of
> buttons or at the top in a stack of buttons. Always place the default
> button on the trailing side of a row or at the top of a stack. Cancel
> buttons are typically on the leading side of a row or at the bottom of
> a stack."

> "Use the destructive style to identify a button that performs a
> destructive action people didn't deliberately choose."

> "In contrast, people appreciate an alert that draws their attention to a
> button that can perform a destructive action they didn't originally
> intend."

Druhá citace je poslední věta téhož odstavce. Mezi nimi Apple píše dvě
věty o tom, že když lidé zničivou akci vybrali sami, například smazání do
koše, tak na ni destruktivní styl nepřidává, protože ta akce byla jejich
záměr, a že výhoda potvrzení klávesou Return je větší než opakování
informace o nebezpečí.

> "If there's a destructive action, include a Cancel button to give
> people a clear, safe way to avoid the action."

> "Avoid displaying alerts for common, undoable actions, even when
> they're destructive."

**Kde Apple deleguje systému.** Tři tlačítka, jejich barva, zaoblení a
efekt ztlumení pozadí. Papayai má jeden dialog a drží dve tlačítka
(`preview/screens/05-zakazka.html:506-507`).

### 1.9 Sheet

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/sheets>

> "Display only one sheet at a time from the main interface. When people
> close a sheet, they expect to return to the parent view or window."

> "Provide an alternative to the Done button. If you provide a Done
> button, always pair it with a Cancel button to give people a clear way
> to dismiss the sheet without confirming or saving their changes, or a
> Back button to move to a previous step in the sheet."

> "Avoid showing all three buttons - Cancel, Done, and Back - together."

> "Support swiping to dismiss a sheet. People expect to swipe vertically
> to dismiss a sheet instead of tapping a dismiss button."

> "Include a grabber in a resizable sheet. A grabber shows people that
> they can drag the sheet to resize it; they can also tap it to cycle
> through the detents."

> "In an iPhone app, consider supporting the medium detent to allow
> progressive disclosure of the sheet's content."

> "Keep sheet interactions brief and occasional. Use a sheet only as a
> temporary interruption to the current workflow, and only to facilitate
> an important task. Avoid using a sheet to help people navigate your
> app's content."

**Kde Apple deleguje systému.** Detenty a jejich přeskakování při
ťuknutí na úchyt. Papayai má jednu výšku (`preview/app.css:449-454`,
`inset: 0`), takže detent není co přeskakovat, a to je věc k rozhodnutí.

### 1.10 Rozbalovací ovládací prvek

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/disclosure-controls>

> "Use a disclosure control to hide details until they're relevant.
> Place controls that people are most likely to use at the top of the
> disclosure hierarchy so they're always visible, with more advanced
> functionality hidden by default."

> "Provide a descriptive label when using a disclosure triangle. Make
> sure your labels indicate what is disclosed or hidden, like "Advanced
> Options.""

> "Use no more than one disclosure button in a single view. Multiple
> disclosure buttons add complexity and can be confusing."

### 1.11 Segmentový přepínač

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/segmented-controls>

> "Within a segmented control, all segments are usually equal in
> width."

> "Keep control types consistent within a single segmented control. Don't
> assign actions to segments in a control that otherwise represents
> selection state, and don't show a selection state for segments in a
> control that otherwise performs actions."

> "Limit the number of segments in a control. Too many segments can be
> hard to parse and time-consuming to navigate. Aim for no more than
> about five to seven segments in a wide interface and no more than about
> five segments on iPhone."

> "Prefer using either text or images - not a mix of both - in a single
> segmented control. Although individual segments can contain text labels
> or images, mixing the two in a single control can lead to a
> disconnected and confusing interface."

> "Use nouns or noun phrases for segment labels."

> "For switching between completely separate sections of an app, use a
> tab bar instead."

### 1.12 Jezdec

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/sliders>

> "As a slider's value changes, the portion of track between the minimum
> value and the thumb fills with color. A slider can optionally display
> left and right icons that illustrate the meaning of the minimum and
> maximum values."

> "Prefer horizontal sliders. It's generally easier for people to gesture
> from side to side than up and down."

> "Use familiar slider directions. People expect the minimum and maximum
> sides of sliders to be consistent in all apps, with minimum values on
> the leading side and maximum values on the trailing side."

> "Use tick marks to increase clarity and accuracy. Tick marks help
> people understand the scale of measurements and make it easier to
> locate specific values."

> "Consider giving live feedback as the value of a slider changes."

> "Consider supplementing a slider with a corresponding text field and
> stepper. Especially when a slider represents a wide range of values,
> people may appreciate seeing the exact slider value and having the
> ability to enter a specific value in a text field."

> "Consider using a label to introduce a slider. Labels generally use
> [odkaz na Apple Style Guide] and end with a colon."

Hranaté závorky označují uzel `reference` na externí stránku Apple Style
Guide (`https://help.apple.com/applestyleguide/`). Jeho viditelné slovo v
textu stránky není. Doslovné slovo na odkazu je "title-style
capitalization" a je na odkazu, ne v citaci.

Papayai jezdec umí, ale stepper ne. **HIG to neřeší** pro tento
konkrétní krok, protože stepper v knihovně není vůbec a stránka
`steppers` v tomto oddílu netvoří shodu s ničím v kódu.

### 1.13 Nabídka

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/menus>

> "For each menu item, write a label that clearly and succinctly
> describes it. In general, label a menu item that initiates an action
> using a verb or verb phrase that describes the action, such as View,
> Close, or Select."

> "To be consistent with platform experiences, use title-style
> capitalization. Although a game might have a different writing style,
> generally prefer using title-style capitalization, which capitalizes
> every word except articles, coordinating conjunctions, and short
> prepositions, and capitalizes the last word in the label, regardless
> of the part of speech."

> "Represent common actions consistently. The system provides standard
> icons to represent common actions like Share, Print, and Search."

> "Use menu item icons sparingly and with purpose."

> "Apply a uniform visual treatment across menu items in the same group.
> For visual consistency and balance, provide icons for all menu items
> in a group, or none of them."

> "Prefer listing important or frequently used menu items first. People
> tend to start scanning a menu from the top, so listing high-priority
> items first often means that people can find what they want without
> reading the entire menu."

> "Limit the depth and length of submenus. It can be difficult for people
> to reveal multiple levels of hierarchical submenus, so it's generally
> best to restrict them to a single level. Also, if a submenu contains
> more than about five items, consider creating a new menu."

### 1.14 Vyskakovací plocha

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/popovers>

> "Show one popover at a time. Displaying multiple popovers clutters the
> interface and causes confusion. Never show a cascade or hierarchy of
> popovers, in which one emerges from another. If you need to show a new
> popover, close the open one first."

> "Don't show another view over a popover. Make sure nothing displays on
> top of a popover, except for an alert."

> "Avoid making a popover too big. Make a popover only big enough to
> display its contents and point to the place it came from."

> "Use a Close button for confirmation and guidance only. A Close
> button, including Cancel or Done, is worth including if it provides
> clarity, like exiting with or without saving changes."

> "Always save work when automatically closing a nonmodal popover. People
> can unintentionally dismiss a nonmodal popover by clicking or tapping
> outside its bounds. Discard people's work only when they click or tap an
> explicit Cancel button."

> "Avoid displaying popovers in compact views. Make your app or game
> dynamically adjust its layout based on the size class of the content
> area. Reserve popovers for wide views; for compact views, use all
> available screen space by presenting information in a full-screen modal
> view like a sheet instead."

Věta o dynamickém přizpůsobení velikosti třídy obsahu je v originále
mezi první a třetí větou, dřívější verze tohoto dokumentu ji vynechala a
zbudila dvě nesousedící věty dohromady.

### 1.15 Výběr hodnoty

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/pickers>

> "Consider using a picker to offer medium-to-long lists of items. If
> you need to display a fairly short list of choices, consider using a
> pull-down button instead of a picker."

> "Use predictable and logically ordered values. Before people interact
> with a picker, many of its values can be hidden. It's best when people
> can predict what the hidden values are, such as with an alphabetized
> list of countries, so they can move through the items quickly."

> "Avoid switching views to show a picker. A picker works well when
> displayed in context, below or in proximity to the field people are
> editing. A picker typically appears at the bottom of a window or in a
> popover."

### 1.16 Textové pole

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/text-fields>

> "Use a text field to request a small amount of information, such as a
> name or an email address."

> "Display a Clear button in the trailing end of a text field to help
> people erase their input. When this element is present, people can tap
> it to clear the text field's contents, without having to keep tapping
> the Delete key."

> "Use images and buttons to provide clarity and functionality in text
> fields. You can display custom images in both ends of a text field, or
> you can add a system-provided button, such as the Bookmarks button. In
> general, use the leading end of a text field to indicate a field's
> purpose and the trailing end to offer additional features."

> "Evenly space multiple text fields. If your layout includes multiple
> text fields, leave enough space between them so people can easily see
> which input field belongs with each introductory label."

### 1.17 Součástky, které Apple neřeší, a to jmenovitě

| Součástka v knihovně | Stav u Applu |
| --- | --- |
| `.q-avatar`, `.q-osoba`, `.q-avatary` (`preview/knihovna.css:788,812,818`) | HIG to neřeší. Vyhledáno ve 41 stažených podstránkách, slovo `avatar` nevystoupí. Nejbližší věta je k ikonám v bočním panelu (`sidebars`, oddíl 1.4), a ta je o navigaci, ne o lidech |
| `.q-fab` (`preview/knihovna.css:583`) | HIG to neřeší. Apple plovoucí akční tlačítko nemá. Nejbližší je `tab-bars`, "Use a tab bar to support navigation, not to provide actions", a `toolbars`, "Use toolbar buttons to provide either navigation to related areas or contextual actions" |
| `.q-onoff` (`preview/knihovna.css:5631`) a `.q-kolebka` (`preview/knihovna.css:5680`) | HIG to neřeší. Táta stránka zná jen styl přepínač a zaškrtávátko. Oba kusy jsou v knihovně, v aplikaci se nepoužijí |
| `.q-toast` (`:1034`), `.q-hlas` (`:4856`) | HIG to neřeší. Toast není systémová součástka. Blízká se `alerts`, "Use alerts sparingly", ale hláška není přerušení |
| `.q-bublina` (`:2195`) jako bublina s popiskem | HIG to neřeší jako komponenta. Jediná věta o bublině je v `buttons`, "the system displays a tooltip after people hover over a button for a moment", a ta je macOS |
| `.q-kolotoc` (`:4307`) | HIG to neřeší. Apple má `page-controls` (tečky), ne karusel |
| `.q-hvezdy` (`:2276`) | Stránka `rating-indicators` existuje, ale není citována zde, protože v knihovně jde o součástku mimo minimální seznam zadání. K hodnocení je potřeba samostatný průchod |
| `.q-bocnice` (`:3249`) v užití | Boční panel jako komponenta je v HIG řešen. Viz oddíl 1.4. V aplikaci se ale nepoužívá, viz tabulka v oddílu 2 |
| `.q-spodek` (`:4289`) | Sheet je v HIG řešen (oddíl 1.9). Tento kus je jen ve vzorníku, v aplikaci je sheet kreslen jinak (`preview/app.css:449`) |

## 2. Inventář a tabulka shody

Zdroj pravdy pro sloupec "Papayai dnes" je `preview/knihovna.css` pro
povrch, `preview/soucastky.js` pro chování a `preview/moduly/*.js` plus
`preview/screens/*.html` pro použití v aplikaci. Použití bylo zjištěno
prohledáním všech obrazovek a modulů mimo knihovnu; tam, kde je součástka
pouze ve vzorníku, je to napsané.

Sloupec "Shoda" má čtyři hodnoty: **ano**, **ne**, **neprokázáno** (kód
to dnes neměří a nikdo to neověřil) a **HIG to neřeší**.

| Součástka | Apple | Pravidlo, citace viz | Papayai dnes | Shoda |
| --- | --- | --- | --- | --- |
| Tlačítko `.q-btn` | Buttons | "a button needs a hit region of at least 44x44 pt", "Always include a press state" | `preview/knihovna.css:363`, `min-height: var(--dotyk)` = 44 (`:369`), stavová vrstva `::before` (`:423`, krytí 0,08 a 0,16 na `:434-435`) | ano |
| Tlačítko, počet výrazných | Buttons | "Keep the number of prominent buttons to one or two per view" | čtyři barevné varianty `.plny.akcent` až `.plny.pozor` (`:436-439`) a čtyři obrysové (`:452-455`); nikdo nepočítá, kolik jich je na obrazovce | neprokázáno |
| Tlačítko, velikost jako znamení | Buttons | "Use style - not size - to visually distinguish the preferred choice" | `.q-btn` 44 bodů (`:369`), `.q-btn.velka` 48 bodů (`:533`), `.q-btn.mala` 13 px písma (`:532`) | ne, výška 48 proti 44 je znamení velikostí |
| Tlačítko, role | Buttons | čtyři role, "Don't assign the primary role to a button that performs a destructive action" | role v kódu nejsou, ale drží je výplň a obrys: `.plny` (`:410-439`) je plné, `.obrys` (`:447-455`) jen obrys, `.holy` (`:461-466`) nic. Ničivá držení jsou obrysová (`.q-btn.obrys.pozor.drzeni`), zrušení v dialogu je `q-btn holy` (`preview/screens/05-zakazka.html:507-522`, `:541`); brána `prominence` čte `.q-btn.plny` jako výrazné (`preview/apple-gate-prominence.cjs:71`) | ano |
| Tlačítko kruhové `.q-btn.kruh` | Buttons | "In general, prefer circular or capsule-shape buttons" | `preview/knihovna.css:540-557`, kruh `--r-plny` | ano |
| Tlačítko v liště nebo v hlavičce | Buttons | "Square buttons aren't intended for use in toolbars or status bars" | `.q-btn` v liště příkazů `preview/screens/32-github.html:538` a v `console-toolbar` `preview/app.js:572-573` | neprokázáno |
| Přepínač `.q-vypinac` | Toggles | "Use the switch toggle style only in a list row" | `preview/knihovna.css:1614-1649`, 40 na 24, cíl 44 pseudoprvkem (`:1638-1647`); použit jen v řádcích `.row.packa` na Nastavení (`preview/screens/13-nastaveni.html:704,709,714,724,729,734,1116,1121,1126`) | ano |
| Přepínač mimo řádek | Toggles | "Outside of a list, use a button that behaves like a toggle, not a switch" | přepínání dne a noci je tlačítko s `aria-label` (`preview/app.js:576`), ne `.q-vypinac` | ano |
| Přepínač, stav nesmí být jen barva | Toggles | "Avoid relying solely on different colors to communicate state" | poloha knoflíku se mění vždy (`:1649`), barva je druhá zpráva | ano |
| Zaškrtávátko `.q-zatrzitko` | Toggles | "A checkbox's state can be on, off, or mixed" | `preview/knihovna.css:1700-1754`, tři stavy, směs je čárka (`:1752`); cíl 44 (`:1730-1739`); použito `preview/moduly/20-penize.js:797`, `preview/moduly/40-obchod.js:2768`, `preview/moduly/65-kalendar.js:593` | ano |
| Zaškrtávátko nativní | Toggles | totéž | `input.q-vlucick-cil` 44 na 44 (`preview/knihovna.css:1889-1895`) v `preview/moduly/96b-automation-management.js:120,131` | ano |
| Zaškrtávátko proti přepínači | Toggles | "In general, don't replace a checkbox with a switch" | v aplikaci obojí, každé na svém místě; tři různé styly přepínače v knihovně jsou jen ve vzorníku | ano |
| Rádiové tlačítko `.q-radio` | Toggles | "Typically displayed in groups of two to five" | `preview/knihovna.css:1701-1754`, cíl 44 (`:1730-1739`); dvě volby na Nastavení (`preview/screens/13-nastaveni.html:491,500`) | ano |
| Rádiové tlačítko, počet | Toggles | "more than about five options, consider using a component like a pop-up button instead" | nejvýše dvě v použití | ano |
| Pás záložek `.q-tabs` | Tab views | "Avoid providing more than six tabs in a tab view" | `preview/knihovna.css:1154-1233`; použití: `preview/screens/11-hromadka.html:227` (2), `preview/screens/30-report.html:997,1017` (2 a 2), `preview/moduly/30-zapis.js:871` | ano |
| Záložka, cíl dotyku | Buttons | "at least 44x44 pt" | kresba 36 bodů (`:1168`), cíl 44 pseudoprvkem (`:1185-1193`) | ano |
| Záložka, popisky | Tab views | "Provide a label for each tab that describes the contents of its pane" | popisky nebyly při tomto průchodu přepočítány | neprokázáno |
| Lišta záložek `.dock` | Tab bars | "Make sure the tab bar is visible when people navigate" | `preview/etalon.css:4109-4130`, čtyři sloty (`:4131`) a spouštěč (`:4273`); kreslí se vždy, `preview/app.js:539-630` | ano |
| Lišta záložek, počet | Tab bars | "Avoid overflow tabs" | čtyři sloty na telefonu i na stole, otvor pro spouštěč 66 bodů (`:4259`) | ano |
| Lišta záložek, odznak | Tab bars | "a red oval containing white text and either a number or an exclamation point", "Reserve badges for critical information" | odznak na liště žádný; `.q-odznak` (`:741`) je na dlaždici modulu (`preview/screens/02-nabidka.html:20`) a v nadpisu Hromadky (`preview/screens/11-hromadka.html:206`) | ne (Apple odznak definuje jen na záložce) |
| Boční panel `.q-bocnice` | Sidebars | "show no more than two levels of hierarchy" | `preview/knihovna.css:3249-3305`, dvě úrovně, jen ve vzorníku, v aplikaci nepoužito | ano, ale mimo aplikaci |
| Boční panel, skrytí | Sidebars | "Consider letting people hide the sidebar" | varianta `.uzka` 56 bodů (`:3259`) existuje, ale není ovládaná tlačítkem a není uložená | ne |
| Pruhový pás `.console-toolbar` | Toolbars | "aim for a maximum of three" skupin | tři skupiny: značka s názvem, `console-tools`, účet (`preview/app.js:570-574`) | ano |
| Pruhový pás, název | Toolbars | "Don't title windows with your app name" | vodítko nese jen jméno pracoviště a podtitulek `Personal workspace`; značku aplikace odnášel `aria-label="Papayai overview"`, ten je pryč (`preview/app.js:566-573`). `<title>Papayai</title>` v `preview/build.py:1662` zůstává, to je název záložky, ne okna | ano |
| Pruhový pás, ovládání v liště | Toolbars | "Make every toolbar item available as a command in the menu bar" | `q-menu-lista` v GitHubu a Reportu (`preview/screens/32-github.html:538`, `preview/screens/30-report.html:562`) není spojená s `console-toolbar` | neprokázáno |
| Hledací pole `.q-hledani` | Search fields | "displays a Search icon, a Clear button, and placeholder text" | `preview/knihovna.css:6029-6067`, lupa a placeholder ano, tlačítko Clear ne: `-webkit-search-cancel-button` je vypnuté (`:6067`); jen ve vzorníku | ne |
| Hledací pole v aplikaci | Search fields | "Directly inline with content" | `preview/screens/12-hledani.html:250-267`, pole nad výsledky, hledá průběžně | ano |
| Hledací pole, umístění | Search fields | tři dovolená místa: záložka, pruh, inline | Hledání je vlastní obrazovka v menu, ne záložka a ne pruh | neprokázáno |
| Seznam `.q-seznam` a řádek `.q-polozka` | Lists and tables | "Provide appropriate feedback when people select a list item" | `preview/knihovna.css:1287-1381`, `aria-selected` (`:1351`), trvalý i krátký stav podle typu | ano |
| Seznam, délka textu | Lists and tables | "Keep item text succinct" | zalamování anywhere místo oříznutí (`:1373`), dvouřádková položka (`:1374-1378`) | neprokázáno |
| Tabulka `.q-tabulka` | Lists and tables | "let people click a column heading to sort", "re-sort the data in the opposite direction" | `preview/knihovna.css:1245-1272`, `.q-tabulka-razeni` (`:4922`) s `aria-sort`; použití `preview/screens/05-zakazka.html:665,777`, `preview/moduly/50-system.js:1949`, `preview/moduly/05-graf.js:715` | ano |
| Tabulka, záhlaví sloupců | Lists and tables | "Use nouns or short noun phrases ... and don't add ending punctuation" | hlavičky nebyly přepočítány | neprokázáno |
| Tabulka, střídavá pozadí | Lists and tables | "Consider using alternating row colors in a multicolumn table" | třída `.zebra` existuje (`:1264`), v použití nebyla nalezena | neprokázáno |
| Tabulka, šířky sloupců | Lists and tables | "Let people resize columns" | žádný táhač, `table-layout` pevný | ne |
| Strom `.q-strom` | Outline views | "Retain people's expansion choices" | `preview/knihovna.css:4890-4901`, `role="treeitem"`, `aria-expanded` (`:4900`); obsluha `preview/soucastky.js:1772`; použito 46x | neprokázáno |
| Dialog `.q-dialog` | Alerts | "alerts display a title, optional informative text, and up to three buttons" | `preview/knihovna.css:2221-2249`; použití `preview/screens/05-zakazka.html:498`, `preview/screens/13-nastaveni.html:1206`, `preview/screens/22-data.html:568` | ano |
| Dialog, poloha tlačítek | Alerts | "Always place the default button on the trailing side of a row" | pata zarovnaná doprava (`:2249`) | ano |
| Dialog, zrušení | Alerts | "include a Cancel button" | tlačítko se jmenuje `Back` (`preview/screens/05-zakazka.html:507`) a je na vedlejším místě | ne |
| List `dialog()` | Sheets | "Provide an alternative to the Done button", "Avoid showing all three buttons - Cancel, Done, and Back - together" | `preview/app.js:1490-1507`, `Save` a `Back`, dvě | ano |
| Plachta `.plocha` | Sheets | "Support swiping to dismiss a sheet" | `preview/app.css:449-454`, tažení dolů zavírá (`preview/app.js:1400`), úchyt `preview/app.js:1422` a `preview/pohyb.css:1282` | ano |
| Plachta, detent | Sheets | "consider supporting the medium detent" | jediná výška, `inset: 0` | ne |
| Plachta, počet | Sheets | "Display only one sheet at a time" | jedna instance `plocha`, `preview/app.js:1372-1373` | ano |
| Vyskakovací plocha `.q-popover` | Popovers | "Show one popover at a time" | `preview/knihovna.css:2915-2944`, jen ve vzorníku, v aplikaci nepoužito | neprokázáno |
| Nabídka `.q-nabidka` | Menus | "write a label that clearly and succinctly describes it", "use title-style capitalization" | `preview/knihovna.css:2039-2072`, položky `role="menuitem"`; použito 48x, mimo jiné účet `preview/app.js:418-431` | ano |
| Nabídka, jednotnost ikon | Menus | "provide icons for all menu items in a group, or none of them" | účetní nabídka je bez ikon vůbec (`preview/app.js:424-430`), což je jednotné | ano |
| Nabídka, pořadí | Menus | "Prefer listing important or frequently used menu items first" | Profil, Lidé, Sync, odhrada, Sign in (`preview/app.js:424-430`) | neprokázáno |
| Lišta příkazů `.q-menu-lista` | Toolbars | "Make every toolbar item available as a command in the menu bar" | `preview/knihovna.css:4528-4569`, jen ve dvou obrazovkách, mimo pruh | ne |
| Segmenty `.q-segmenty` | Segmented controls | "all segments are usually equal in width", "no more than about five segments on iPhone" | `preview/knihovna.css:2311-2326`; použití `preview/screens/09-kasa.html:854` (2), `preview/screens/14-kasa-rok.html:156` (2), `preview/screens/26-radar.html:877` (4) | ano |
| Segmenty, cíl dotyku | Buttons | "at least 44x44 pt" | varianta `.velke` 48 bodů (`:4632`), varianta `.male` 32 bodů (`:4633`) a u té není žádný pseudoprvek na 44 | ne |
| Segmenty, směs textu a ikony | Segmented controls | "Prefer using either text or images - not a mix of both" | směs nebyla přepočítána | neprokázáno |
| Jezdec `.q-jezdec` | Sliders | "Prefer horizontal sliders", "Use tick marks" | `preview/knihovna.css:1779-1825`, dráha 4 body, hlava 20, rysky (`:1806`); použito `preview/moduly/85-scenarios.js:655`, obsluha `preview/soucastky.js:1237` | ano |
| Jezdec, doplňující pole | Sliders | "Consider supplementing a slider with a corresponding text field and stepper" | hodnota se ukazuje v `.q-jezdec-popis` (`:1810`), zadávání hodnoty ani stepper ne | ne |
| Odznak `.q-odznak` | Tab bars | odznak je definovaný jen na záložce, "Reserve badges for critical information" | `preview/knihovna.css:741-775`, použito na dlaždici modulu a v nadpisu, ne na záložce | ne |
| Podobizna `.q-avatar` | žádná | HIG to neřeší | `preview/knihovna.css:788-806`, skupina `.q-avatary` na `:811-813`; použito `preview/moduly/40-obchod.js:1063,1101,1344`, `preview/moduly/70-board.js:257`, `preview/app.js:415` | HIG to neřeší |
| Osoba `.q-osoba` | žádná | HIG to neřeší | `preview/knihovna.css:818-821`, použito `preview/moduly/40-obchod.js:1101` | HIG to neřeší |
| Plovoucí tlačítko `.q-fab` | žádná | HIG to neřeší | `preview/knihovna.css:583-606`, v aplikaci nepoužito, obsluha v `preview/soucastky.js:2146-2169` | HIG to neřeší |
| Uživatelský spouštěč `.medallion` | Tab bars, Toolbars | "Use a tab bar to support navigation, not to provide actions" | `preview/etalon.css:4273-4343`, 60 bodů, kruh, uprostřed lišty, otevírá menu (`preview/app.js:603-606`) | neprokázáno |
| Přbalíček `.q-bocnice` v liště | Sidebars | "Consider using a tab bar first" | nepoužito | neprokázáno |
| Štítek `.q-chip` | Toggles, Menus | systémový štítek HIG neřeší | `preview/knihovna.css:623-716`, 171 použití | HIG to neřeší |
| Sbalení `.q-sbaleni` | Disclosure controls | "Provide a descriptive label" | `preview/knihovna.css:3160-3205`, 38 použití; hlava `.q-harmonika-hlava` nese název sekce (`preview/screens/13-nastaveni.html`, harmonika Device) | ano |
| Rozbalovací `.q-rozbal` | Disclosure controls | "Use no more than one disclosure button in a single view" | `preview/knihovna.css:4397-4406` | neprokázáno |
| Mřížka `.q-kalendar` | Pickers | "Use predictable and logically ordered values" | `preview/knihovna.css:2788-2810`, sedm sloupců, 36 bodů; použito 13x | ano |
| Upozornění `.q-alert` | Alerts | alert je modální, `.q-alert` je vložený pruh | `preview/knihovna.css:996-1033`, 66 použití | ne (jiná součástka než HIG alert) |
| Ukazatel `.q-pruh` | Progress indicators | "A determinate progress indicator shows the progress of a task by filling a linear or circular track" | `preview/knihovna.css:1432-1500`; použito 70x | ano |
| Prázdný stav `.q-prazdno` | Lists and tables | "Short lists are easier for people to scan" | `preview/knihovna.css:4408-4419`, 14 použití | neprokázáno |

Souhrn: z 64 posuzovaných položek je 30 shodných, 13 nesouladných, 17
neprokázaných a 4 mimo HIG. Podíl neprokázaných je vysoký a je to
výsledek, ne omluva: dnes v repozitáři neexistuje jediná brána, která by
počítala počet výrazných tlačítek na obrazovce, názvy sloupců tabulky,
směs textu a ikony v segmentu nebo počet otevřených úrovní stromu.

## 3. Seznam změn po souborech

Každý řádek je jeden krok. **V tomto plánu se žádný z těchto souborů
nemění.**

| Soubor | Co se mění | Proč (citace) | Riziko |
| --- | --- | --- | --- |
| `preview/knihovna.css:4633` | `.q-segmenty.male .q-segment` zvednout na 44 bodů, stejně jako `.velke` na `:4632` | Buttons, "a button needs a hit region of at least 44x44 pt" | nízké, ale zvedne lištu filtrů na obrazovkách Radaru (`preview/screens/26-radar.html:877`) o 12 bodů a může rozlomit její rozvržení |
| `preview/knihovna.css:6067` | vrátit `-webkit-search-cancel-button`, nebo přidat vlastní tlačítko Clear na konci pole | Search fields, "displays a Search icon, a Clear button, and placeholder text" | nízké, `.q-hledani` je jen ve vzorníku, aplikace se nedotkne |
| `preview/knihovna.css:3259` | `.q-bocnice.uzka` doplnit o stav uložený a o tlačítko, které ho přepíná | Sidebars, "Consider letting people hide the sidebar" | střední, `.q-bocnice` není v aplikaci, takže dnes je to kód bez uživatele |
| `preview/app.js:563` | vodítko v `console-toolbar` přestat jmenovat aplikaci, nést název obrazovky | Toolbars, "Don't title windows with your app name" | vysoké, mění text na všech 41 obrazovkách, kde je dock, a musí se přepočítat `preview/kompozice.js` rohatka i `preview/shoda.js` |
| `preview/knihovna.css:741-775` | `.q-odznak` omezit na záložku lišty, nebo rozhodnout, že je to dlaždicová značka, ne odznak | Tab bars, odznak je definovaný jen na záložce | střední, dnes visí na dlaždici `preview/screens/02-nabidka.html:20` a v nadpisu Hromadky |
| `preview/app.js:583-606` | spouštěč `.medallion` přejmenovat a zdokumentovat jako akci, ne jako navigaci | Tab bars, "Use a tab bar to support navigation, not to provide actions" | nízké, je to jen komentář a případně `aria-label` |
| `preview/screens/05-zakazka.html:507`, `preview/screens/13-nastaveni.html:1221` a `preview/screens/22-data.html:591` | tlačítko `Back` v dialogu přejmenovat na `Cancel` a dát mu zrušovací roli | Alerts, "include a Cancel button" | nízké, ale mění text, který čte brána `preview/ux-states-test.js` |
| `preview/moduly/85-scenarios.js:655` | k jezdci doplnit pole pro zadání hodnoty, případně stepper | Sliders, "Consider supplementing a slider with a corresponding text field and stepper" | střední, dotyk na `q-jezdec` je `touch-action: none` (`preview/knihovna.css:1779`) a brána `preview/accessibility-nasucho.cjs:42` to hlídá |
| `preview/knihovna.css:2039-2072` | doplnit sloupec klávesové zkratky do `.q-nabidka-polozka` a propojit s `q-menu-lista` | Toolbars, "Make every toolbar item available as a command in the menu bar" | střední, dvě místa v UI, která se dnes neznají |
| `preview/knihovna.css:1245-1272` | zapnout `.zebra` tam, kde je tabulka širší než čtyři sloupce | Lists and tables, "Consider using alternating row colors in a multicolumn table" | nízké, ale mění barvu pozadí řádků a může rozlomit `preview/pretek.js` |
| `preview/knihovna.css:1288-1381` | přejít z oříznutí na středovou trojtečku u dlouhých názvů řádku | Outline views, "Consider using a centered ellipsis to truncate cell text instead of clipping it" | vysoké, měří se tím `preview/pretek.js` třída A a `preview/projdi.js` šířka textu |

## 4. Brány, které se změnou

Zdroj seznamu je `prime/brany.js:67-170`. Klíč, soubor, pravidlo a co z
něj má být. **Tyto soubory se v tomto plánu neupravují.**

| Klíč | Soubor a řádek | Pravidlo, které dnes platí | Co z něj má být pod Apple |
| --- | --- | --- | --- |
| `shoda` | `prime/brany.js:131-132`, `preview/shoda.js:314-327` | `DRUHY`, sedm druhů součástek, telefon proti stolu, počet, výška, rádius, barva; `NA_BOD` na `:334` | Měření zůstává, protože je to Davidovo pravidlo, ne Appleho. Seznam `DRUHY` musí doplnit o druhy, které Apple jmenuje a aplikace dnes kreslí: řádek tabulky (`.tab`, dnes chybí), řádek záložky, odznak, jezdec, položku nabídky. U každého nového druhu musí být shodná i výška, jinak brána ztichne |
| `shoda-skeu` | `prime/brany.js:133-134` | totéž s `--skeu`, tedy pro druhou kůži | Beze změny, pokud druhá kůže zůstane |
| `skeu` | `prime/brany.js:135`, `preview/skeu-test.js:108-118,150` | `controlsBelow44` a `controlsBelow24`, bráň 44 s výjimkou 24 podle WCAG 2.2 AA 2.5.8 | 44 zůstává, protože je to doslovná citace Apple. Výjimka 24 musí být omezena na prvky, u kterých Apple o velikosti neříše, tedy na textové odkazy a na popisky. U `.q-btn`, `.q-fab`, `.q-segment`, `.q-tab`, `.q-vypinac`, `.q-zatrzitko` a `.q-radio` nesmí projít, protože Apple pro ně 44 vyžaduje výslovně |
| `kompozice` | `prime/brany.js:168-169`, `preview/kompozice.js:394`, měření `:1174-1214` | pravidlo 6 `dotyk`, laťka "nula cílů pod 44 bez výjimky 24" | Hodnota 44 zůstává a je potvrzená citací. Změna je v tom, že výjimka 24 se nesmí používat u rodiny tlačítek a přepínačů. Dnes se výjimka nevede jmenovitě, takže propadne i `.q-segment` malý, jakmile někdo přidá jiný rodinný případ |
| `kompozice` | `preview/kompozice.js:381`, `ZEBRIK` na `:374` | pravidlo 2 `zebrik`, nula mezer mimo 8/16/24/40/48/72 | **HIG to neřeší.** Apple žádnou žebřík mezer nevydává, takže tohle je rytmus Papayai a zůstává. Jen se nesmí vydávat za Appleho pravidlo |
| `kompozice` | `preview/kompozice.js:396`, měření `:876-880` | pravidlo 8 `rádius`, nejvýš 3 rádiusy, pilulka se počítá jako jedna hodnota | **HIG to neřeší** pro číslo. Apple rádius neudává. Věta "The more rounded a button's shape, the easier it is for people to look steadily at it" směřuje proti ostrým rohům, ne proti počtu. Zůstává |
| `kompozice` | `preview/kompozice.js:397` | pravidlo 9 `stín`, nejvýš 5 receptů ze žebříku elevace | Zůstává, ale po zásahu z oddílu 1.1 "Prefer buttons that have a discernible background shape and fill" nesmí žádná varianta `.q-btn` přidat stín v klidu |
| `elevace` | `prime/brany.js:127-128`, `preview/elevace.js:282,330,372` | `STROP_MIMO` 11, `STROP_MIMO_SKEU` 2, `STROP_MIMO_SKLO_APPKA` 13 | Beze změny. Apple výšku stínu neudává, takže rohatka zůstává Papayaih odevzdaná |
| `elevace` | `preview/elevace.js:524-556` | `KOMPONENTY`, 31 položek, jmenuje `.q-btn`, `.q-tabs`, `.q-vypinac`, `.q-seznam`, `.list .row`, `.chk .box` | Seznam musí doplnit o `.q-tabulka`, `.q-polozka`, `.q-jezdec`, `.q-menu-lista`, `.q-nabidka-polozka`, `.q-bocnice-polozka`. Dnes by přejmenování `.chk .box` na `.q-zatrzitko` bránu ztichilo, protože v `KOMPONENTY` je stará jména |
| `control-states` | `prime/brany.js:142`, `preview/control-states-test.js:12-52` | tři tlačítka v podkladu, tvrzení: sekundární nemá zvednutou plochu v klidu, výška 44, nápověda na kurzoru, žádná na dotyku, viditelné zaostření, mrtvý vypnutý ovládč | Měření zůstává. Musí přibýt tvrzení odvozená z citací: nejvýš dvě výrazná tlačítka na obrazovku a stav stisku na každé rodině, ne jen na `.q-btn`. Dnes se stisk nepočítá vůbec |
| `ux-states` | `prime/brany.js:144`, `preview/ux-states-test.js:42,68,87` | tři testy: klávesnice v paletě, prázdné výsledky, pole v dialogu | Musí přibýt tvrzení z citací: v dialogu nejvýše dvě tlačítka a jedno je zrušovací; sheet se zavírá tažením; v paletě se hledá průběžně |
| `vzhled` | `prime/brany.js:138`, `preview/vzhled-test.js:166-190` | přepínač Liquid Glass v Nastavení, `aria-label` (`:169`), `aria-checked` (`:177`), průhlednost skla | Měření zůstává. Musí přibýt tvrzení, že přepínač je v řádku seznamu, protože "Use the switch toggle style only in a list row" je věta, která se dá změřit |
| `accessibility` | `prime/brany.js:75`, `preview/accessibility-nasucho.cjs:42-49` | pět tříd (`bars`, `spark`, `kresba`, `q-jezdec`, `prejezdovy`) nesmí mít `pinch-zoom`, `manipulation` ani `auto` | Beze změny. Apple to neřeší, jde o zákaz přiblížení vlastní Papayai |
| `accessibility` | `preview/accessibility-nasucho.cjs:27-41` | zákaz přibližování na mobilu, blokace více prstů | Beze změny |
| `lautomation` | `prime/brany.js:86`, `preview/lautomation-nasucho.js` | čtení dat mimo zápis, 36 tvrzení nad uloženými stránkami | Toto není brána součástek. Je dodatková podmínka pro krok 11: pokud se v kroku 11 změní značka zaškrtávátku v `preview/moduly/96b-automation-management.js:120,131`, musí se zároveň změnit podoba formuláře ve.fixture, jinak brána padne na starém tvaru |
| `automation-ui` | `prime/brany.js:88`, `preview/automation-ui-test.cjs:25-29` | Automations je vlastní obrazovka, ne přesměrování, a každá pracoviště má vlastní odkaz | Toto je tvrzení o navigaci, tedy o liště záložek. Když se dotkne `.dock`, musí se dotknout i toto. Dnes brána kontroluje jen přesměrování, ne viditelnost lišty |
| `soucastky` | `prime/brany.js:137`, `preview/soucastky-test.js` | regrese součástek nad vzorníkem | Musí začít hlídat, že `.q-segment` malý má 44 bodů, jinak chyba z oddílu 2 projde tiše |
| `pretek` | `prime/brany.js:145-146`, `preview/pretek.js` | šest tříd přetečení, třída A je text oříznutý rámem | Zůstává. Když se v kroku 11 přejde na středovou trojtečku, třída A musí dostat jinou definici, jinak bude hlásit nález na vědomou volbu |

Nové brány, které vzniknou:

| Nový klíč | Co má tvrdit | Z citace |
| --- | --- | --- |
| ` prominence` (název bez mezery: `prominence`) | Na žádné obrazovce nejsou více než dvě tlačítka s výraznou variantou | Buttons, "Keep the number of prominent buttons to one or two per view" |
| `hit` | Každý ovládč z rodiny tlačítek, přepínačů, zaškrtávávek, rádiových tlačítek a segmentů má cíl 44 na 44, a to i tam, kde je kresba menší | Buttons, "a button needs a hit region of at least 44x44 pt" |
| `role` | Tlačítko, které maže, nese zrušovací nebo ničivou roli, a dialog, který maže, má vedle tlačítka zrušovací | Buttons, "Don't assign the primary role to a button that performs a destructive action"; Alerts, "include a Cancel button" |

## 5. Ordered implementation steps

Každý krok je samostatně nasaditelný a po každém jsou všechny brány
zelené. Krok neznamená commit, znamená jednu dodávku. Kroky jsou seřazené
od nejmenšího.

**Krok 1. Segment malý na 44 bodů.** `preview/knihovna.css:4633`. Jedna
větev CSS. Prokáže `skeu` a `kompozice`, oba dnes mají v rohatce nulu
v kolik dotyku, takže se rohatka nezmění.

**Krok 2. Tlačítko Clear v hledacím poli.** `preview/knihovna.css:6067`.
Rodina `.q-hledani` je jen ve vzorníku (`preview/knihovna.html:539`),
`preview/knihovna.css:6029-6067`), takže je to změna bez dotyku aplikace.
Prokáže `soucastky`.

**Krok 3. Zrušovací tlačítko v dialogu.** Tři obrazovky, jedno slovo:
`preview/screens/05-zakazka.html:507`,
`preview/screens/13-nastaveni.html:1221`,
`preview/screens/22-data.html:591`. Prokáže `ux-states`, protože
`preview/ux-states-test.js:87` čte `.sheet [data-ok]` a text vedle něj.

**Krok 4. Nová brána `hit`.** `prime/brany.js`, nový řádek, nový soubor
vedle `preview/compozice.js`. Tvrzení z oddílu 4. Prokáže sama sebe a
hlásí krok 1, pokud se někdy vrátí.

**Krok 5. Nová brána `prominence`.** Tvrzení z oddílu 4. Musí mít rohatku,
ne cíl, jinak padne na prvním běhu, jak je psáno v hlavičce
`preview/elevace.js:30-36`.

**Krok 6. Nová brána `role`.** Tvrzení z oddílu 4. Nejmenší z trojice
nových bran, protože jde o dvě slova v kódu a o počet.

**Krok 7. Odznak rozhodnout.** `preview/knihovna.css:741-776`,
`preview/screens/02-nabidka.html:20`,
`preview/screens/11-hromadka.html:206`. Buď se `.q-odznak` omezí na
záložku lišty podle citace, nebo se přejmenuje, protože dnes visí tam,
kde Apple odznak nedefinuje. Prokáže `shoda`, protože `.q-odznak` je
dnes v `DRUHY` mezi štítky (`preview/shoda.js:322`).

**Krok 8. Beton v podkladu podle nového `prominence`.** Teprve po kroku
5, protože bez měření je to hádání. Prokáže `prominence` a `shoda`.

**Krok 9. Náhledový pásek nad tabulkou.** `preview/app.js:563`. Největší
krok z malých: mění text na 41 obrazovkách. Prokáže `shoda`,
`kompozice` a `pretek`, protože se text lišty změní délkou.

**Krok 10. Boční panel v aplikaci, nebo jeho smazání z plánu.**
`preview/knihovna.css:3249-3305`. Buď se `.q-bocnice` dostane do
konzole vedle `.console-aside` (`preview/console.css:33`) jako
skutečná navigace, nebo se z knihovny vyřadí, protože dnes je kódem
bez uživatele. Prokáže `shoda` a `kompozice`.

**Krok 11. Středová trojtečka v řádku seznamu.**
`preview/knihovna.css:1288-1381`. Největší krok v seznamu, protože
měří ho `preview/pretek.js` třídou A, `preview/projdi.js` šířkou textu
a `preview/mezery.js` výškou řádku. Prokázejí `pretek`, `projdi`,
`mezery` a `shoda` zároveň.

**Krok 12. Pole hodnoty k jezdci.** `preview/moduly/85-scenarios.js:655`.
Musí přijít až po kroku 11, protože přidá řádek do seznamu, který krok
11 zrovna mění. Prokáže `skeu`, `kompozice` a `accessibility`.

**Krok 13. Sloupec zkratky v nabídce a v liště příkazů.**
`preview/knihovna.css:2039-2072,4528-4569`. Prokáže `shoda`, protože
zvětší řádek nabídky.

**Krok 14. Přepsat hlavičku `preview/shoda.js:1-32`.** Poslední, protože
hlavička mluví o rozkladu skeuometrie a o tom, co brána měří. Text,
kód netčený.

## 6. Rizika a otevřené otázky

### 6.1 Co je naměřeno a co jen odhadnuto

Tři čísla v tomto dokumentu jsou z repozitáře a dají se ověřit grepem:
44 bodů (`--dotyk`, `preview/knihovna.css:150`), 40 na 24 u přepínače
(`preview/knihovna.css:1615-1616`), 36 bodů u záložky (`:1168`). Zbytek
citací jsou slova Apple, ne čísla Papayai.

Čtyřiadvacet podstránek HIG, z nichž se tu cituje, má dohromady asi 60
stran textu. Jejich seznam je v oddílu 0. Žádná z nich neudává rádius,
výšku stínu, mezerovou žebřík ani hustotu obsahu. **HIG to neřeší** ve
čtyřech případech, kde dnes brány měří číslo.

### 6.2 Rizika

1. **Appleho systémová slova jsou pro web drahá.** "System buttons offer
   a range of styles that support customization while providing built-in
   interaction states, accessibility support, and appearance adaptation."
   Papayai tuhle větu musí koupit ručně, a koupila ji jednou, 20. srpna
   2026, kdy `.q-btn` přestal mít žebřík stínů (`preview/knihovna.css:401-409`).
   Když přijde nová varianta, musí se rozhodnout, kterou z těch čtyř
   služeb systém dodává, a zbytek doplnit.
2. **Děvět součástek v knihovně nemá v aplikaci uživatele.** Vyhledáno
   ve všech obrazovkách a modulech: `.q-bocnice`, `.q-plachta`,
   `.q-spodek`, `.q-popover`, `.q-hledani`, `.q-prikaz`, `.q-kombo`,
   `.q-onoff`, `.q-rychla`, `.q-rozsah`, `.q-fab`. Každá z nich má v
   oddílu 1 citaci a v oddílu 2 řádek "jen ve vzorníku". To není vada
   knihovny, to je knihovna bez aplikace. Rozhodnutí patří vlastníkovi.
3. **Tři styly přepínače pro jednu práci.** `.q-vypinac` (`:1614`),
   `.q-onoff` (`:5631`), `.q-kolebka` (`:5680`). Apple zná jeden styl
   přepínače a pravidlo "In general, don't replace a checkbox with a
   switch", tedy jedno místo, kde se forma mění, když úkol naroste. Tři
   formy na jednu úlohu je opačná zásada.
4. **Skoro čtvrtina tabulky je neprokázaná.** 17 řádků z 64. Nejhorší je
   počet výrazných tlačítek na obrazovku, protože čtyři barevné varianty
   existují od začátku a nikdo nepočítá, kolik jich je na jednom displeji
   současně.
5. **`.q-segment` malý je jediné prokázané pod 44 v rodině ovládčů.**
   32 bodů na `preview/knihovna.css:4633`, bez pseudoprvku. Dnes to
   prošlo, protože brána `kompozice` výjimku 24 nevede jmenovitě a 32
   bodů se do ní vejde. Po kroku 4 to spadne.
6. **Název okna v liště.** `preview/app.js:563` nese název aplikace.
   "Don't title windows with your app name" je jednoznačná věta a Papayai
   ji porušuje na všech 41 obrazovkách. Krok 9 to řeší, ale dotkne se
   rohatky v `preview/kompozice.js:447-489` a textu ve `shoda`.
7. **Odznak visí jinde než na záložce.** `preview/screens/02-nabidka.html:20`
   a `preview/screens/11-hromadka.html:206`. Apple odznak definuje na
   záložce lišty a říká "Reserve badges for critical information".
   Dnes není odznak na liště vůbec, takže chybí tam, kde ho Apple
   čeká, a je tam, kde ho Apple nepopisuje.
8. **Tlačítko Clear.** "displays a Search icon, a Clear button, and
   placeholder text" jsou tři prvky, Papayai má dvě.
   `preview/knihovna.css:6067` výslovně vypíná systémové tlačítko.
9. **`preview/knihovna.css:1888` nemá na `.q-vlucick` kurzor pointer.**
   Je to vědomé a zdokumentované (`:1883-1887`), ale je to jediné místo,
   kde brána `kompozice` měří jinak, než element používá. Když se to
   změní, je třeba změnit i měření.

### 6.3 Otevřené otázky pro vlastníka

1. **Má `.q-bocnice` vstoupit do konzole, nebo odejít z knihovny?** Boční
   panel je v HIG řešen dvakrát: jako součástka (oddíl 1.4) a jako
   proměnlivá podoba lišty záložek ("Consider using a tab bar first").
   Papayai má na stole konzolu s kontextovým sloupcem
   (`preview/console.css:13,33`), který není ani navigace, ani panel.
   Kterou z těch dvou rolí má dostat?
2. **Kolik záložek smí být na jednom pásu?** Apple dává šest pro tab view
   a "about five to seven" pro segment na širokém rozhraní, "no more than
   about five" na iPhonu. Papayai má dva pásy v Reportu (`preview/screens/30-report.html:997,1017`)
   a jeden dvoupolohový v Zápisu. Kdyby přibyl třetí, je to pořád v
   mezích, ale je to věc, kterou je potřeba říct, ne měřit.
3. **Má být `.q-onoff` a `.q-kolebka` v knihovně vůbec?** Apple ani
   jednu nezná. Existují jako předloha z korpusu
   (`preview/knihovna.css:5617-5630` a `:5670-5679`). Knihovna má být místo,
   kde se dá dohledat, jak se kreslí součástka, takže možná ano, ale
   pak musí být v oddílu 2 napsané "HIG to neřeší" a nesmí se tím
   argumentovat proti `.q-vypinac`.
4. **Má být `.medallion` akce, nebo navigace?** Stojí uprostřed lišty
   záložek, má 60 bodů, kruhový tvar a otevírá nabídku
   (`preview/app.js:603-606`). "Use a tab bar to support navigation, not
   to provide actions" a "prefer circular or capsule-shape buttons" se
   o něm neshodují. Která věta má vyhrát?
5. **Má být odznak červený?** "a red oval containing white text" je
   jednoznačná věta. Papayai je černobílý a odznak nese akcent
   (`preview/knihovna.css:763`). Držet červenou proti jednoznačné citaci,
   nebo držet barvu proti citaci a zapsat výslovnou výjimku?
6. **Které tři systémové služby si `.q-btn` koupí příště?** Stav,
   přístupnost, přizpůsobení vzhledu, hierarchie akcí. Dnes jsou
   nakoupené všechny čtyři jedním pravidlem na `preview/knihovna.css:305-336`.
   Nová varianta, která některou nenese, bude vědět, co si musí doplnit.
7. **Kdo vlastní rohatku `preview/kompozice.js:447-489`?** Každý krok
   od 7 dál mění geometrii, která je v rohatce zapsaná. Krok 9 a krok 11
   ji přepíší. Je-li rohatka psaná nástrojem, musí se to jmenovitě
   vypsat do `docs/16-backlog.md`, jinak se ztratí, kdo ji smí
   přepsat.
