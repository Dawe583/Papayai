# Vstupy podle Apple

Papayai, vlna 20. Zdroj pravdy je veřejné [Apple Human Interface
Guidelines](https://developer.apple.com/design/human-interface-guidelines/inputs).
Stránka je JavaScript aplikace, takže text se nečte z HTML, ale z JSONu
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/inputs.json`.
Tenhle soubor je jen seznam podstránek. Věta, která sem patří, žije v
podstránkách, a ty se tahou stejnou cestou:

> Každé číslo v tomhle plánu je z 28. září 2026, když je uvedeno bez jiného data. Opravy po tomto dni mají své vlastní datum a zůstávají ve větě vedle staršího údaje, aby šlo poznat, kde se plán rozešel s kódem. Když se měří znovu, je zapiš nové číslo s novým datem a staré nech být.

```
curl -sL -o /tmp/tf.json \
  https://developer.apple.com/tutorials/data/design/human-interface-guidelines/text-fields.json
```

Přečtené podstránky: `text-fields`, `entering-data`, `keyboards`,
`focus-and-selection`. Jejich text je v `primaryContentSections[].content[].inlineContent[]`
jako uzel `{"type":"text","text":...}`.

**POZNÁMKA K CITACÍM.** Apple píše em dash (U+2014), kterého repozitář
zakazuje (viz `skill://papayai-pomlcky`, kontroluje `python3 preview/_pomlcky.py`).
Citace jsou proto někde rozdělené na dvě sousední úseky. Každý úsek je doslovný,
jen em dash mezi nimi chybí. Odhady Apple nedává, tam je napsáno "HIG to neřeší".

---

## 1. Co Apple říká

### 1.1 Textové pole

> "Use a text field to request a small amount of information, such as a name or
> an email address."

> "A text field can contain placeholder text, such as "Email" or "Password",
> when there's no other text in the field."

> "Because placeholder text disappears when people start typing, it can also be
> useful to include a separate label describing the field to remind people of
> its purpose."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

Třetí citace je věta, která má v Papayai největší dopad. Placeholder není
popisek. Apple ho nechává být nápovědu, která zmizí, a popisek říká stále.

> "To the extent possible, match the size of a text field to the quantity of
> anticipated text. The size of a text field helps people visually gauge the
> amount of information to provide."

> "Evenly space multiple text fields. If your layout includes multiple text
> fields, leave enough space between them so people can easily see which input
> field belongs with each introductory label. Stack multiple text fields
> vertically when possible, and use consistent widths to create a more
> organized layout."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

### 1.2 Validace

> "Validate fields when it makes sense. For example, if the only legitimate
> value for a field is a string of digits, your app needs to alert people if
> they've entered characters other than digits. The appropriate time to check
> the data depends on the context: when entering an email address, it's best to
> validate when people switch to another field; when creating a user name or
> password, validation needs to happen before people switch to another field."

> "Use a number formatter to help with numeric data. A number formatter
> automatically configures the text field to accept only numeric values. It can
> also display the value in a specific way, such as with a certain number of
> decimal places, as a percentage, or as currency."

> "Don't assume the actual presentation of data, however, as formatting can vary
> significantly based on people's locale."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

Poslední věta je příkaz k tomu nepřevádět českou přítomnost na `M/D/YYYY`
natvrdo, ale nechat formátovat systém.

> "Dynamically validate field values. People can get frustrated when they have
> to go back and correct mistakes after filling out a lengthy form. When you
> verify values as soon as people enter them, and provide feedback as soon as
> you detect a problem, you give them the opportunity to correct errors right
> away."

> "When data entry is necessary, make sure people understand that they must
> provide the required data before they can proceed. For example, if you include
> a Next or Continue button after a set of text fields, make the button
> available only after people enter the data you require."

[Entering data, Best practices](https://developer.apple.com/design/human-interface-guidelines/entering-data#Best-practices)

### 1.3 Klávesnice

> "In iOS, iPadOS, tvOS, and visionOS apps, show the appropriate keyboard type.
> Several different keyboard types are available, each designed to facilitate a
> different type of input, such as numbers or URLs. To streamline data entry,
> display the keyboard that's appropriate for the type of content people are
> entering."

[Text fields, iOS, iPadOS](https://developer.apple.com/design/human-interface-guidelines/text-fields#iOS-iPadOS)

> "Use a secure text-entry field when appropriate. If your app or game needs
> sensitive data, use a field that obscures people's input as they enter it,
> typically by displaying a small filled circle symbol for each character."

> "Never prepopulate a password field. Always ask people to enter their
> password or use biometric or keychain authentication."

[Entering data, Best practices](https://developer.apple.com/design/human-interface-guidelines/entering-data#Best-practices)

> "Respect standard keyboard shortcuts. While using most apps, people generally
> expect to rely on the standard keyboard shortcuts that work in other apps and
> throughout the system. If your app offers a unique action that people perform
> frequently, prefer creating a custom shortcut for it instead of repurposing a
> standard one that people associate with a different action."

> "People expect each of the following standard keyboard shortcuts to perform
> the action listed in the table below."

> "Esc" ... "Cancel the current action or process."

> "Command-A" ... "Select every item in a document or window, or all characters
> in a text field."

> "F" ... "Command-F Open a Find window." ... "Option-Command-F Jump to the
> search field control."

> "V" ... "Command-V Paste the Clipboard contents at the insertion point."

> "X" ... "Command-X Remove the selection and store on the Clipboard."

> "Z" ... "Command-Z Undo the previous operation."

[Keyboards, Standard keyboard shortcuts](https://developer.apple.com/design/human-interface-guidelines/keyboards#Standard-keyboard-shortcuts)

### 1.4 Zaostření

> "Consider creating custom focus effects only if it's absolutely necessary."

> "Avoid changing focus without people's interaction. People rely on the focus
> system to help them know where they are in your app. If you change focus
> without their interaction, people have to spend time finding the newly
> focused item, delaying their current task."

> "Be consistent with the platform as you help people bring focus to items in
> your app. For example, in iPadOS and macOS, a full keyboard access mode helps
> people use the keyboard to reach every control, so you only need to support
> focus for content elements like list items, text fields, and search fields,
> and not for controls like buttons, sliders, and toggles."

> "In general, use a focus ring for a text or search field, but use a highlight
> in a list or collection."

[Focus and selection, Best practices](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection#Best-practices)

> "Ensure that tabbing between multiple fields flows as people expect. When
> tabbing between fields, move focus in a logical sequence. The system attempts
> to achieve this result automatically, so you won't need to customize this too
> often."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

> "Display a Clear button in the trailing end of a text field to help people
> erase their input. When this element is present, people can tap it to clear
> the text field's contents, without having to keep tapping the Delete key."

> "In general, use the leading end of a text field to indicate a field's purpose
> and the trailing end to offer additional features, such as bookmarking."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

### 1.5 Výběr, místo psaní, vložení a štítky

> "Present a text field only when necessary. Whenever possible, prefer
> displaying a list of options rather than requiring text entry."

> "Consider using a combo box if you need to pair text input with a list of
> choices."

[Text fields, Best practices](https://developer.apple.com/design/human-interface-guidelines/text-fields#Best-practices)

> "When possible, offer choices instead of requiring text entry. It's usually
> easier and more efficient to choose from lists of options than to type
> information, even when a keyboard is conveniently available."

> "As much as possible, let people provide data by dragging and dropping it or
> by pasting it."

[Entering data, Best practices](https://developer.apple.com/design/human-interface-guidelines/entering-data#Best-practices)

### 1.6 Co HIG neřeší

- Minimální velikost dotykového cíle. Apple to v těchto čtyřech podstránkách
  nečíslí. **HIG to neřeší.** Čísla 44 a 24 v Papayai pocházejí z WCAG 2.2 AA
  2.5.8, ne od Apple.
- `autocomplete`, `enterkeyhint`, `inputmode` jako atributy. Apple mluví o
  typu klávesnice, ne o atributech. **HIG to neřeší.**
- Import souboru přes `input type="file"` a jeho `accept`. **HIG to neřeší.**
- Schránka jako zdroj dat a jakoPrivilegovaný most. **HIG to neřeší.**
- `javascript:` v `href`. **HIG to neřeší.** Tohle je věc SEC-07, ne HIG.
- Rozložení na 402 x 874 bodů a pixelové dolní laťky pro pole. **HIG to neřeší.**

---

## 2. Naměřený inventář vstupů

Měřeno v Chromium přes Playwright, viewport 402 x 874, `isMobile: true`,
`hasTouch: true`, `deviceScaleFactor: 3`, nad sestaveným `index.html`
(servis `http://127.0.0.1:8731`). Skripty jsou v `/tmp`, v repu nejsou.

### 2.1 Všechny typy v poli

| Typ | Kde | `type` | Rozměr na 402 x 874 | `inputmode` | Popisek |
| --- | --- | --- | --- | --- | --- |
| Text obyčejný | `preview/screens/06-nova-zakazka.html` `nz-klient`, `nz-nazev` | `text` | 238 x 59 a 107 x 59 | zadné | jen `aria-label` |
| Text peněz | `preview/moduly/20-penize.js:3078` | `text` + `inputmode=numeric` | dle pole | `numeric` | plovoucí `<label>` |
| Text datum | `preview/moduly/20-penize.js:3088` | `date` | 238 x 61 (radar) | zadné | plovoucí `<label>` |
| Datum ruční | `preview/screens/13-nastaveni.html` `zustatekKdy` | `text` + `inputmode=decimal` | 96 x 48 | `decimal` | jen `aria-label` |
| Datum kalendář | `preview/screens/13-nastaveni.html` `zustatekKdyKalendar` | `date` | 136.9 x 26 | zadné | jen `aria-label` |
| Číslo spinbutton | `preview/screens/06-nova-zakazka.html` `nz-odhad` | `text` + `role=spinbutton` | 56 x 44 | `numeric` | jen `aria-label` |
| Číslo pipeline | `preview/moduly/40-obchod.js:45-pipeline` `cena` | `number` | 192 x 50 | zadné | `<label>` |
| E-mail | `preview/moduly/40-obchod.js:4163` | `email` | 192 x 50 | zadné | `<label>` |
| Telefon | `preview/moduly/40-obchod.js:4164` | `tel` | 192 x 50 | zadné | `<label>` |
| URL SEO | `preview/moduly/41-seo.js:451` | `url` + `inputmode=url` | dle pole | `url` | `<label>` |
| Heslo přihlášení | `preview/screens/34-prihlaseni.html` `prih-mail` | `email`, `autocomplete=username` | 238 x 59 | `email` | bez štítku |
| Heslo heslo | totéž `prih-heslo` | `password`, `autocomplete=current-password` | 238 x 59 | zadné | bez štítku |
| Heslo token | `preview/screens/33-pripojeni.html` `gh-token` | `password`, `inputmode=text`, `autocomplete=off` | 238 x 59 | `text` | bez štítku |
| Heslo backend | `preview/moduly/96b-automation-management.js:51` | `password`, `autocomplete=new-password` | dle pole | zadné | `<span class=q-pole-napoveda>` |
| Hledání | `preview/screens/12-hledani.html` | `text` + `inputmode=search`, `enterkeyhint=search`, `autocomplete=off` | 238 x 59 | `search` | jen `aria-label` |
| Hledání klienti | `preview/screens/17-klienti.html` | `search` | 192 x 50 | zadné | `<label>` |
| Hledání palety | `preview/povel.js:681` | `text`, `role=combobox`, `enterkeyhint=go` | 230 x 32 | zadné | jen `aria-label` |
| Select | `preview/screens/37-kalendar.html`, `45-pipeline`, `50-seo` | `select` | 192 x 46 až 238 x 44 | zadné | `<label>` |
| Textarea deník | `preview/moduly/42-denik.js:156` | `textarea` | 239 x 70.8 | zadné | plovoucí `<label>` |
| Textarea zakázka | `preview/screens/05-zakazka.html` `krok`, `rows=1` | `textarea` | 238 x 30 | zadné | jen `aria-label` |
| Textarea outreach | `preview/screens/27-outreach.html` | `textarea` | 230 x 180 | zadné | jen `aria-label` |
| Textarea draft | `preview/moduly/96-lautomation.js:2902` | `textarea` | dle pole | zadné | `<label>` |
| Soubor záloha | `preview/screens/22-data.html:353,556` | `file`, `hidden` | 0 x 0 | zadné | `aria-label` |
| Soubor Fakturoid | `preview/screens/22-data.html:558` | `file`, `hidden` | 0 x 0 | zadné | `aria-label` |
| Soubor GSC | `preview/moduly/41-seo.js:865` | `file`, `accept=.csv,.tsv` | 0 x 0 | zadné | bez štítku |

Souhrn: 10 různých hodnot `type` (`text`, `date`, `number`, `email`, `tel`,
`url`, `password`, `search`, `file`) plus `select` a `textarea`.
`inputmode` se používá ve 4 hodnotách (`numeric`, `decimal`, `email`, `url`,
`search`, `text`, tedy 6).

### 2.2 Které mají viditelný popisek

| Stav | Počet | Příklad |
| --- | --- | --- |
| Viditelný `<label>` nebo `.q-pole-popisek` | 26 | `preview/moduly/42-denik.js:156` |
| Viditelný `<span class="q-pole-napoveda"` uvnitř `<label>` | 24 | `preview/moduly/96b-automation-management.js:16` |
| Jen `aria-label`, viditelného popisku žádný | 21 | `preview/screens/05-zakazka.html`, `12-hledani.html` |
| Bez štítku i bez `aria-label` | 7 | `preview/screens/33-pripojeni.html` `gh-token`, `34-prihlaseni.html` `prih-mail` a `prih-heslo`, `26-radar.html` `rd-popt-kdo` a `rd-popt-co` a `rd-popt-odkud`, `41-seo.js:865` |
| Jen `placeholder` | 4 | `preview/moduly/41-seo.js:632,635` |

Poslední dva řádky tabulky jsou pravý rozpor s citací 1.1. `placeholder` v
Papayai buď chybí (radar, přihlášení, připojení), nebo nese text místo popisku
(SEO import, `preview/moduly/41-seo.js:632` a `635`).

### 2.3 Kde hodnota z dat jde do DOM

Cesta `textContent` (bezpečná):

- `preview/moduly/60-vyhled.js:27,28,29,58,785` průběh hledání
- `preview/moduly/96b-automation-management.js:26,27,34` stav formuláře
- `preview/kresba.js`, `preview/kresby.js` bubliny os
- `preview/app.js:10` účet v náboji

Cesta `innerHTML` s `esc()` (použitelná, ale je to konvence, ne brána):

- `preview/app.js:406` `esc` escapuje `& < > "`, **nehodnotí** `'`
- `preview/moduly/{08-prehled,10-cas,20-penize,30-zapis,40-obchod,41-seo,72-github,90-radar,95-outreach,96-lautomation}.js`
  mají shodnou definici, každý soubor si vlastní kopii
- `preview/seo-public-view.js:8`

Cesta `innerHTML` **bez** escapu, tam se data propíší do značky:

| Místo | Co tam teče | Odkud |
| --- | --- | --- |
| `preview/app.js:1424` | `nadpis` v `plachta()` | `'Search intent for ' + wz.slovo`, `preview/moduly/90-radar.js:1758` |
| `preview/app.js:1424` | `nadpis` v `plachta()` | `'Update ' + word.slovo`, `preview/moduly/90-radar.js:1770` |
| `preview/app.js:1519,1520` | `p.nadpis`, `p.pod` v `vyber()` | 25 volajících, 21 z nich escapuje, 4 ne |
| `preview/app.js:1572,1573` | `m.kam`, `m.jm` v lehké paletě | z `MODULY()`, tedy konstanty, riziko není |
| `preview/moduly/40-obchod.js:1917` | `s.nazev` z `CRM_EMAILY` | konstanta |
| `preview/moduly/40-obchod.js:2867` | `l.nadpis` z `LHUTY` | konstanta |

**Změřeno v prohlížeči, ne odhad.** Konkat z `preview/app.js:1421-1426` s
`<img src=/x onerror="window.__XSS++">` ve zdroji vytvořil v DOM jeden element
`img` a spouštěč se spustil (`window.__XSS` rovno 1 po 600 ms). Stejný
výsledek pro `vyber()` z `preview/app.js:1518-1521`. Tatáž hodnota po `esc()`
žádný `img` nevytvoří. `vercel.json` nemá `Content-Security-Policy`, takže
hlavičku, která by to zastavila, tam není. Tohle je `tasks/todo.md:658` SEC-07
a je to jediné místo v tomhle přehledu, kde cizí text dnes spustí skript.

### 2.4 Kde se URL z dat otevírá

| Místo | Čím | Ochrana |
| --- | --- | --- |
| `preview/app.js:2426` `zvenkuOdkaz()` | allowlist `/^https:\/\/[^\s"'<>]+$/` | ano, jediné místo v appce |
| `preview/moduly/40-obchod.js:4346` | `<a href target=_blank rel=noopener>` z `k.zdrojUrl` | jen `esc()`, žádný allowlist |
| `preview/moduly/72-github.js:1385` | `<a href target=_blank rel=noreferrer noopener>` z `x.url` | jen `esc()` |
| `preview/moduly/90-radar.js:695` | `<a href target=_blank rel=noreferrer noopener>` z `n.url` | jen `esc()` |
| `preview/moduly/96-lautomation.js:710,2175,2670` | `<a href target=_blank>` z `adresa`, `url.href` | jen `esc()` |
| `preview/moduly/96-lautomation.js:610` | `window.open(spojeniObjekt.url + '/app', '_blank', 'noopener')` | nic |
| `preview/moduly/20-penize.js:2796` | `window.location.href = 'mailto:?subject=' + predmet` | nic |
| `preview/moduly/40-obchod.js:1904,1908` | `crmMailto(...)` do `href` | `esc()` |
| `preview/moduly/50-system.js:1970`, `65-kalendar.js:883`, `75-report.js:1200` | `URL.createObjectURL(new Blob(...))` + `a.click()` | `revokeObjectURL` po 4000 ms |

`esc()` escapuje `"`, takže z `href` se nevymykne atribut. Zůstává ale
schéma: `href="javascript:..."` projdou. Jeden `click` na nalezený řádek by
spustil skript v kontextu stránky. `zvenkuOdkaz()` existuje a volá se jen
pro archiv zvenčí (`preview/app.js:2413`), ne pro ostatních osm míst.

`file://` a `blob:` v appce nevyskytují. `file://` je jen v nářadí
(`preview/projdi.js:85`, `preview/kompozice.js:350`, `preview/stul.js:337`,
`preview/shoda.js:276`, `preview/pretek.js:136`, `preview/mezery.js:271`,
`preview/check.js:121`, `preview/dev.js:50`, `preview/elevace.js:697`).
`preview/ucet.js:27` zmiňuje vlastní schéma `papayai://` pro macOS obal.

### 2.5 Schránka

- `preview/moduly/20-penize.js:2776` `navigator.clipboard.writeText(radky)`
- `preview/moduly/75-report.js:1278` `document.execCommand('copy')`,
  `1288` `navigator.clipboard.writeText`
- `preview/moduly/95-outreach.js:373` `document.execCommand('copy')`,
  `383` `navigator.clipboard.writeText`

Vstup do schránky jde z dat (řádky exportu, report, draft). Výstup ze
schránky do stránky nikde nečte. Apple má o schránce jen standardní
zkratky (Command-C, Command-V, Command-X) v
[Keyboards, Standard keyboard shortcuts](https://developer.apple.com/design/human-interface-guidelines/keyboards#Standard-keyboard-shortcuts);
o tom, že je schránka most mezi appkami, tam **HIG to neřeší**.

### 2.6 Import a export

Záloha JSON:

- kontrola tvaru `jeEtalon()`, tehdy `preview/moduly/50-system.js:1713`,
  kontrolovala jen to, že `nastaveni.sloty` a `nastaveni.vypnute` jsou pole
  a že všech **16** klíčů z `TABULKY` je pole. **Neřeší typ hodnot uvnitř.**
  **OPRAVENO 2. 10. 2026, změřeno čtením, ne odhadnuto:** klíčů je
  **10**, ne 16, viz `TABULKY` v `preview/moduly/50-system.js:1708`.
  `checklisty` a `cenik` přibyly až s BUSINESS vlnou 13 a vlna 16,
  plán je z 28. září a četl starší stav. Po kroku 9 kontroluje `jeEtalon()`
  typy hodnot taky, viz R3 a B5.
- `preview/moduly/50-system.js:2023` `nactiZalohu()`, `:2004` `zalohuZTextu()`,
  `:2068` `nactiSkladZalohu()`, všechny tři volají `D.import(text)`
- export `preview/moduly/50-system.js:1964` `ulozZalohu()` přes blob
- záloha v paměti okna, `preview/sklad.js`, ne na disk

Fakturoid:

- `preview/moduly/50-system.js:2090` `nactiFaktury()`, `2210` přes
  `pen.importFakturoid()`

GSC CSV:

- `preview/moduly/41-seo.js:865-889` `file.text()` pak `api.parseGsc(text, metadata)`
  a `api.ulozGsc(parsed)`. Řetězec jde do parsování, ne do DOM.

GitHub:

- `preview/gh.js:608` `dotaz()` je jediné místo, co posílá token.
  `redirect: 'error'` na `preview/gh.js:627`, `cache: 'no-store'`,
  timeout 20 s (`preview/gh.js:605`). To je správně.
- `preview/gh.js:885` `importuj(tok, hlas)` skládá `vysledek` a **nic neukládá**,
  ukládá to modul. `preview/gh.js:1012` exportuje `kdoJsem`, `importuj`.
- `preview/gh-session-nasucho.js:53-104` drží vlastnictví trezoru podle UID
  a dovolí import jen přihlášenému.

### 2.7 Drag and drop a `FileList`

- `preview/soucastky.js:1982` `nahrat(el)`, `:1994` `chybaSouboru(files)`
  hlídá `multiple`, `accept` (suffix, `*/*`, přesný MIME) a `data-max-bytes`
- `preview/soucastky.js:2032-2045` drop přebalí do `DataTransfer` a nastaví
  `vstup.files`, pak vyšle `input` a `change`
- `preview/kokonut.js:609-623` druhá obsluha, bere `e.dataTransfer.files[0]`
  a `vstup.files[0]`, čte `FileReader.readAsText`
- `preview/screens/22-data.html:335` `data-nahrani data-typy=".json"
  data-max="5242880"`, tedy 5 MB
- `preview/moduly/40-obchod.js:3898-3917` karty CRM táhnou text přes
  `setData('text/plain', tazena)`, ne soubory

Apple o `FileList` a o `accept` neříká. **HIG to neřeší.**

---

## 3. Kde Papayai odporuje Apple nebo SEC-07

### 3.1 Popisek

| # | Místo | Co je špatně | Zdroj |
| --- | --- | --- | --- |
| A1 | `preview/screens/33-pripojeni.html` `gh-token` | pole na token nemá viditelný popisek ani `aria-label` | 1.1 |
| A2 | `preview/screens/34-prihlaseni.html` `prih-mail`, `prih-heslo` | přihlášení nemá popisky, jen `autocomplete` | 1.1 |
| A3 | `preview/screens/26-radar.html` `rd-popt-kdo`, `rd-popt-co`, `rd-popt-odkud` | `placeholder=" "` a nic jiného | 1.1 |
| A4 | `preview/moduly/41-seo.js:632,635` | `placeholder="Unknown unless supplied or in CSV"` nese význam popisku | 1.1 |
| A5 | `preview/screens/13-nastaveni.html` `zustatekKdy` | `placeholder="M/D/YYYY"` je tvrdý formát, ne nápověda; Apple říká formát ne předpokládat | 1.2 |
| A6 | `preview/screens/12-hledani.html`, `05-zakazka.html` | 21 polí má jen `aria-label`, vizitelný text chybí | 1.1 |
| A7 | `preview/knihovna.css:1998` | plovoucí popisek se zvedá přes `:placeholder-shown`, tedy mechanismus navázaný na placeholder. Bez `placeholder` se přes ten dotaz nezvedne nikdy, a `preview/knihovna.css:1993-1997` to přiznává. Vedle dotazu existuje i třída `.plove`, kterou přepíná `plovouci()` v `preview/moduly/50-system.js:180-184`, takže popisek se zvedá i bez placeholderu, pokud tenhle skript běží. Chybí jen u polí, kde skript není | 1.1 |

### 3.2 Klávesnice a validace

| # | Místo | Co je špatně | Zdroj |
| --- | --- | --- | --- |
| B1 | `preview/screens/33-pripojeni.html` `gh-token` | `type=password` s `inputmode="text"` a `autocomplete="off"`. `type=password` zašifruje heslo, GitHub token heslo není | 1.3 |
| B2 | `preview/moduly/20-penize.js:3180` a `:3463`, `preview/screens/06-nova-zakazka.html` `nz-cena` a `nz-odhad` | `inputmode="numeric"` na české klávesnici nenabízí oddělovač desetinného místa. `preview/screens/13-nastaveni.html` `zustatekKdy` používá `inputmode="decimal"` správně, tyhle ne. **OPRAVENO 2. 10. 2026, změřeno čtením, ne odhadnuto:** plán jmenoval jen `nz-cena` a jen jeden řádek v `20-penize.js`, ale `inputmode="numeric"` bylo na **dvou** polích částky v `20-penize.js` (tehdy `:3094` a `:3376`) a na **dvou** polích v `06-nova-zakazka.html`, na `nz-cena:459` i `nz-odhad:492`. Krok 8 přepsal obě pole v `20-penize.js` na `decimal`; **pole v HTML zůstávají `numeric`, protože do `preview/screens/*.html` tenhle krok nesahá.** Do `nz-odhad` sahá krok 15, ne krok 8 | 1.3 |
| B3 | `preview/moduly/20-penize.js:3180` | částka se nevaliduje při vstupu, až po odeslání přes `castkaZ()`. **OPRAVENO 2. 10. 2026, změřeno čtením, ne odhadnuto:** plán zde psal `zPole()`, ale to jméno v `20-penize.js` není a nikdy nebylo. `zPole()` je jen v `preview/moduly/10-cas.js:342` a `preview/moduly/40-obchod.js:421`, oba na ceně zakázky, ne na částce výdaje. Tady se to jmenuje `castkaZ()`, `preview/moduly/20-penize.js:3601` | 1.2 |
| B4 | `preview/moduly/96b-automation-management.js:16` `input()` | `type` jde z kódu (`'url'` na `preview/moduly/96b-automation-management.js:119`), ale `inputmode` se nedodá vůbec | 1.3 |
| B5 | `preview/moduly/50-system.js:1713` `jeEtalon()` | importovaná záloha projde kontrolou tvaru a pak jde do `D.import()` bez jediné kontroly typu hodnot. Pole ze souboru se stanou hodnotou v DOM | 1.2, SEC-07 |

### 3.3 Zaostření

| # | Místo | Co je špatně | Zdroj |
| --- | --- | --- | --- |
| C1 | `preview/app.js:1414-1463` `plachta()` | zaostřuje po 280 ms setTimeoutem. Apple to nepřipouští | 1.4 |
| C2 | `preview/app.js:1443-1461` | totéž v commentu: zaostření se nasazuje až po návratu z `plachta()` | 1.4 |
| C3 | `preview/moduly/50-system.js:1995` | `setTimeout(function () { pole.select(); }, 280)` v `naPapir()` | 1.4 |
| C4 | `preview/app.js:1497` | `setTimeout(function () { pole.focus(); }, 280)` v `dialog()` | 1.4 |
| C5 | `preview/povel.js:681` | paleta má `role="combobox"` s `aria-expanded="true"` ve výchozím stavu, tedy tvrdí rozbalené, když zavřená není | 1.4 |
| C6 | celá appka | Tab pořadí mezi textovými poli není psané ručně, nechá se na prohlížeč. Apple říká, že to tak být má | 1.4, bez rozporu |
| C7 | celá appka | tlačítko pro smazání obsahu pole (Clear) není nikde | 1.4 |

### 3.4 Bezpečnost, SEC-07

| # | Místo | Co je špatně | Zdroj |
| --- | --- | --- | --- |
| D1 | `preview/app.js:1424` a `preview/moduly/90-radar.js:1758,1770` | `'Search intent for ' + wz.slovo` jde do `plachta()` a do `innerHTML` bez escapu. **Změřeno: spouštěč se spustil.** | SEC-07 |
| D2 | `preview/app.js:1519,1520` a `preview/moduly/40-obchod.js:1917,2867`, `preview/moduly/90-radar.js:1758` | `vyber()` neescapuje, čtyři volající z 25 mu to musí udělat | SEC-07 |
| D3 | `preview/moduly/40-obchod.js:4346`, `72-github.js:1385`, `90-radar.js:695`, `96-lautomation.js:610,710,2175,2670` | URL z dat jde do `href` a `window.open` bez allowlistu schématu | SEC-07 |
| D4 | `preview/app.js:406` | `esc()` bylo definováno v **devítiadvaceti** souborech zvlášť, pokaždé stejně, a v 27 z nich nechávalo `'`. **Vyřešeno 1. 10. 2026, krok 3:** jedna definice v `preview/esc.js` jako `window.Etalon.esc`, apostrof escapuje všude. | SEC-07 |
| D5 | `preview/sklad.js` a `preview/moduly/50-system.js:2068` | záloha zůstává v paměti okna po stažení, do dalšího sezení | SEC-07 |
| D6 | `preview/kokonut.js:618` a `preview/soucastky.js:2036` | `e.dataTransfer.files[0]` se bere bez kontroly, že je soubor a ne zástupná položka adresáře | SEC-07 |

---

## 4. Seznam změn po souborech

| Soubor | Co se mění | Proč | Riziko |
| --- | --- | --- | --- |
| `preview/app.js:1421-1426` | `plachta()` escapuje `nadpis`, jako to dělá `vazba()` v 10-cas.js | 1.1, D1 | nízké, titulky jsou doslové v 23 z 25 případů |
| `preview/app.js:1518-1521` | `vyber()` escapuje `p.nadpis` a `p.pod` sám, volající `esc()` zruší | D2 | střední, 21 volajících escapuje, dvojitý esc dá `&amp;amp;` |
| `preview/app.js:1554-1600` | lehká paleta, `aria-expanded` až po otevření | 1.4, C5 | nízké |
| `preview/app.js:406` | `esc()` doplní o `'`. **HOTOVO 1. 10. 2026** | D4 | nízké |
| 27 souborů (24 modulů, `povel.js`, `tabulka.js`, `seo-public-view.js`, fragment `42-automation.html`) | vlastní definice `esc()` | D4 | nízké |
| 28 souborů | `esc()` si půjčuje z `preview/esc.js` jako `window.Etalon.esc` | D4 | nízké |
| `preview/esc.js` | ta jedna definice, `& < > " '` | D4 | nízké |
| `preview/build.py` | `esc.js` v sestavení první, aby si ho ostatní vzali existující | D4 | nízké |
| `preview/moduly/20-penize.js:3078`, `3260` | `inputmode="numeric"` na `decimal` | 1.3, B2 | střední, lajtna `soucastky` šifuje desetinný krok |
| `preview/moduly/20-penize.js:3078` | validace částky při vstupu, ne až po odeslání | 1.2, B3 | nízké |
| `preview/moduly/50-system.js:1713` | `jeEtalon()` zná tabulku typů a odmítne cizí hodnotu | 1.2, B5, SEC-07 | vysoké, dotýká se každého importu |
| `preview/moduly/50-system.js:1995`, `preview/app.js:1497` | focus bez setTimeoutu | 1.4, C3, C4 | střední, plachta se přesouvá |
| `preview/moduly/96-lautomation.js:610,710,2175,2670` | `href` a `window.open` jdou přes allowlist `https:` | SEC-07, D3 | střední, `adresa()` je Supabase, tedy `https` |
| `preview/moduly/40-obchod.js:4346` | `k.zdrojUrl` jde přes allowlist | SEC-07, D3 | nízké |
| `preview/moduly/72-github.js:1385`, `90-radar.js:695` | totéž | SEC-07, D3 | nízké |
| `preview/povel.js:681` | `aria-expanded` řízený stavem, `enterkeyhint` ponechat | 1.4, C5 | nízké |
| `preview/screens/33-pripojeni.html` | viditelný popisek na `gh-token`, `type="text"` | 1.1, 1.3, A1, B1 | střední, brána `shoda` kreslí obrazovku |
| `preview/screens/34-prihlaseni.html` | viditelné popisky E-mail, Heslo, Nové heslo | 1.1, A2 | střední, totéž |
| `preview/screens/26-radar.html` | popisky místo `placeholder=" "` | 1.1, A3 | střední |
| `preview/moduly/41-seo.js:632,635` | popisek z `.q-pole-napoveda` | 1.1, A4 | nízké |
| `preview/screens/13-nastaveni.html` | `M/D/YYYY` do `aria-label` a do `.q-pole-napoveda`, placeholder nechat prázdný | 1.2, A5 | střední, brána `shoda` hlídá sazbu |
| `preview/knihovna.css:1998` | plovoucí popisek se nesmí opírat o `:placeholder-shown` | 1.1, A7 | vysoké, sahá na 26 polí a na bránu `shoda` |
| `preview/knihovna.css:6256` | doplnit `.q-pole-vstup::-webkit-search-cancel-button` jako Clear. Dnes se tenhle vlastní prvek jen schovává, a to na `.q-hledani .vstup`, ne na `.q-pole-vstup` | 1.4, C7 | nízké |

---

## 5. Které brány se rozbijí

`prime/brany.js:67-170`. Soubory v tabulce se **needitují**, tabulka říká,
co v nich má být.

| Klíč | Soubor | Dnes | Má být | Proč |
| --- | --- | --- | --- | --- |
| `soucastky` | `preview/soucastky-test.js:45` | `assert.equal(numbers.decimal, '0.3')`, krok `0.1` z `data-krok` | nechat, ale přidat řádek, že `inputmode="decimal"` přijme i `,` a tečka | 1.3, B2 |
| `soucastky` | `preview/soucastky-test.js:86-89` | `drop` jednoho souboru, odmítnutí `.js`, `multiple=false` | přidat, že `dataTransfer.files[0]` musí být soubor, ne adresář | SEC-07, D6 |
| `soucastky` | `preview/soucastky-test.js:48` | `numbers.changes` rovno 9 | nechat, změna `inputmode` události neprodukuje | 1.2 |
| `accessibility` | `preview/accessibility-nasucho.cjs:47` | `assert.doesNotMatch(action, /pinch-zoom\|manipulation\|auto/)` | nechat | 1.2 |
| `accessibility` | `preview/accessibility-nasucho.cjs:108` | jediná kontrola vstupu je `<input id="a11y-sheet-field" aria-label="Test">` | přidat, že každé textové pole v sestaveném `index.html` má viditelný popisek, ne jen `aria-label` | 1.1 |
| `dot` uvnitř `kompozice` | `preview/kompozice.js:394` a `1174-1214` | laťka 43.5 bodu, výjimka 23.5 se středem 24 od souseda (WCAG 2.2 AA 2.5.8) | laťku nechat, ale přidat, že `input`, `select` a `textarea` se výjimky netýkají. Naměřeno: `preview/screens/05-zakazka.html` `krok` 238 x 30 a `preview/screens/13-nastaveni.html` `zustatekKdyKalendar` 136.9 x 26 jsou obě pod laťkou | 1.4 |
| `gh-session` | `preview/gh-session-nasucho.js:53-104` | vlastnictví trezoru podle UID, A B A nesmí oživit operaci | nechat. `preview/gh.js:627` `redirect: 'error'` je správně a nesmí se měnit | SEC-07 |
| `storage-privacy` | `preview/storage-privacy-test.cjs:41-45` | epoch A na B, pozdní odpověď nesmí hlásit ani zapsat | nechat. Je to přesně ta věta ze zadání SEC-07 | SEC-07 |
| `storage-privacy` | `preview/storage-privacy-test.cjs:9,25` | sentinel se nesmí dostat do logu ani do výsledku | doplnit sentinel z importované zálohy, tedy hodnotu, která přišla ze souboru | 1.2, B5 |
| `automation-ui` | `preview/automation-ui-test.cjs:44-82` | `form('account', {...})` bere hodnoty zejména, ne značky | přidat, že `form()` v `preview/moduly/96b-automation-management.js:16` nedostane `inputmode` | 1.3, B4 |
| `seo` | `seo/nasucho.js` | parsování GSC CSV a allowlist | nechat. `preview/moduly/41-seo.js:865` jde přes `api.parseGsc`, ne do DOM | SEC-07 |
| `shoda` | `preview/shoda.js:276` | přísná shoda kresby na 402 a 1440 | rozbije se při každé změně sazby popisku | 1.1 |
| `build` | `preview/build.py` | sestavení a hlídač vymyšlených dat | rozbije se při každém novém popisku, protože `CLAUDE.md` zakazuje jména i v `aria-label` | pravidlo repozitáře |
| `fikce` | `preview/fikce.py` | totéž ve zdrojích | totéž | pravidlo repozitáře |

---

## 6. Kroky, od nejmenšího

Každý krok jde poslat samostatně a má svou bránu.

| # | Kroks | Brána, která ho dokáže |
| --- | --- | --- |
| 1 | `preview/app.js:1421-1426` escapuje `nadpis` v `plachta()`. Tři řádky, jeden soubor. | `build` |
| 2 | `preview/app.js:1518-1521` `vyber()` escapuje sám, volající `esc()` zrušit. Jeden soubor, dvacet pět míst. | `build`, `projdi` |
| 3 | `preview/app.js:406` a osm modulů: `esc()` doplní o `'`, definice se zkrátí na jeden sdílený kus v `preview/povel.js` | `build`, `gh-session` |
| 3 | HOTOVO 1. 10. 2026. Změřeno, ne odhadnuto: v `preview/` bylo **29** definic `esc()`, ne osm. 21 bajtově totožných, 3 lišily se rozdělením řádků, 2 názvem parametru, 1 (`seo-public-view.js`) neměla ochranu proti `null`. Apostrof escapovaly 2, `app.js` a `moduly/96b-automation-management.js`, obě na `&#39;`. Definice je v `preview/esc.js` jako `window.Etalon.esc`, ne v `povel.js`: `povel.js` se v sestavení skládá až za `tabulka.js`, který si `esc` bere na 27 místech. | `build`, `gh-session` |
| 4 | Allowlist schématu pro `href` a `window.open` ve třech modulech. Vzorec už existuje, `preview/app.js:2426`. | `build`, `automation-ui` |
| 5 | `preview/knihovna.css:1998` plovoucí popisek nezávisí na `:placeholder-shown` | `shoda`, `kompozice` |
| 6 | `preview/screens/34-prihlaseni.html` a `33-pripojeni.html` dostanou viditelné popisky | `shoda`, `accessibility` |
| 7 | `preview/screens/26-radar.html` popisky místo mezery | `shoda` |
| 8 | `preview/moduly/20-penize.js:3078,3260` `inputmode="decimal"` a validace při vstupu | `soucastky` |
| 9 | `preview/moduly/50-system.js:1713` `jeEtalon()` zná typy hodnot | `storage-privacy` |
| 10 | `preview/moduly/96-lautomation.js:16` `input()` doplňuje `inputmode` podle typu | `automation-ui` |
| 11 | Focus bez `setTimeout`, `preview/app.js:1497` a `preview/moduly/50-system.js:1995` | `projdi`, `soucastky` |
| 12 | `preview/povel.js:681` `aria-expanded` podle stavu | `accessibility` |
| 13 | `preview/screens/13-nastaveni.html` `M/D/YYYY` do popisku, `preview/moduly/41-seo.js:632,635` popisky | `shoda` |
| 14 | Clear v poli, `preview/knihovna.css:6256` | `soucastky` |
| 15 | Nová brána `vstupy` nad `preview/screens/*.html` a sestaveným `index.html`, která vyžaduje popisek u každého pole a `inputmode` u peněz a data | nový klíč v `prime/brany.js` |
| 16 | `preview/knihovna.css:1993-1997` komentář o `placeholder=" "` se přepíše, až bude krok 5 hotový | `build` |

Krok 5 je **rozhodnut 1. října 2026 a neprovede se**, viz odpověď na R2.
Zůstávají dvě cesty, `:placeholder-shown` a `.plove`, a `.plove` je ta
nutná, protože CSS nerozliší prázdné pole od vyplněného bez zástupného
textu.

Kroky 1 až 4 dohromady zavřou to, co SEC-07 popisuje jako "Untrusted text nespustí
JS" a "cizí URL neotevře privileged bridge". Kroky 5 až 7 a 13 zavřou
"A11Y popisek". Kroky 8, 10, 14 zavřou "klávesnice podle typu". Kroky 9 a 15
zavřou "validace a kontrola importu".

---

## 7. Rizika a otevřené otázky

**R1. Kroku 2 může vzniknout dvojité escapování.** Dvacet pět volajících
`vyber()` dnes escapuje ručně. Pokud `vyber()` začne escapovat, `&amp;amp;`
se objeví v názvu zakázky. Řešení je v kroku 2, ale musí se projít všech
dvacet pět míst, ne jen ty čtyři, co dnes neescapují. Kdo to udělá a kdy?

**R2. Kroku 5 je krok 5.** `preview/knihovna.css:1998` se opírá o
`:placeholder-shown` ve 26 polích. Mechanismus, který to nese, je psaný
jednou v CSS a jednou v komentáři `preview/knihovna.css:1993-1997`. Vedle
dotazu už existuje druhá cesta, třída `.plove`, kterou přepíná `plovouci()`
v `preview/moduly/50-system.js:180-184`; polovina problému je tedy
vyřešená a krok 5 musí říct, kterou cestu nechá jako jedinou. Pokud popisek
přestane viset na placeholderu, je potřeba zdroj stavu, který souhlasí s tím,
kdy je pole prázdné. Bez toho popisek skočí při prvním znaku nebo nepojede
vůbec. Kdo to navrhne?

**R2 ODPOVĚZ, 1. října 2026, měřeno v Chromiu.** Krok 5 se neprovede a
otázka „kdo to navrhne" má odpověď: **bez JavaScriptu to nejde, takže
zdroj stavu musí být skript, a ten už v repu je.** Důkaz je izolované
vykreslení `.q-pole.vypln`:

- pole **bez** `placeholder`, prázdné: `:placeholder-shown` je trvale
  `false`, tedy `:not(:placeholder-shown)` je trvale `true` a popisek
  vystoupí i nad prázdným polem,
- pole **s** `placeholder=" "`: prázdné má pseudotřídu `true` a popisek
  dole, po `value = 'A'` pseudotřída `false` a popisek nahoře, po
  vymazání zase `true` a dole, po odstranění atributu `placeholder` zase
  `false` a nahoře.

Prostředek CSS tedy nerozliší prázdné pole od vyplněného. Tvrzení „bez
`placeholder` se přes ten dotaz nezvedne nikdy" v bodě A7 je tedy **v
pořádku a nesmí se opravovat**. Třída `.plove` zůstává druhá cesta a je
nutná, ne nadbytečná.

JEDNO `.q-pole.vypln` V REPU. `preview/knihovna.html`, jediné pole této
varianty, nemá `placeholder` a drží `.plove` ručně. `plovouci()` v
`preview/moduly/50-system.js:180-184` obsluhuje jen úvod přes
`data-pole` a `doPole`; ostatní `.plove` si drží moduly `73-pripojeni.js`
a `74-ucet.js` vlastními posluchači. **NEPOČÍTEJ SE** na počet polí,
která tím jsou pokryta, ten nebyl ověřen; ověřeno je, že `plovouci()`
nepokrývá celou repozitář. To je otevřená práce, ne závěr.

KROK 16 ZÁVISÍ NA TOMHLE. Komentář o `placeholder=" "` v
`preview/knihovna.css` se nepřepíše, protože krok 5 neproběhne, a
přepisovat ho bez důvodu by byl klam.

Související: `docs/rebuild/decisions.md`, D41.

**R3. Kroku 9 může rozbít starou zálohu.** `jeEtalon()` dnes kontroluje tvar
kolekcí, ne hodnoty. Kontrola typů odmítne zálohu, která se načte, ale
nechá v poli řetězec místo čísla. To je správně, ale znamená to, že kdo má
takovou zálohu, přijde o data. Je potřeba věta, která to řekne, a plocha,
která ji ukáže. Kde bude stát?

**R3 ODPOVĚZ, 2. října 2026, rozhodnutí.** Věta stojí na stávající
hlášce, `rekni()`, a to je ta, kterou už používají všechny tři cesty
importu: soubor z disku `nactiZalohu()`, plocha na přetažení
`zalohuZTextu()` a záloha držená v paměti skladu `nactiSkladZalohu()`,
všechny tři v `preview/moduly/50-system.js`. Nová plocha by byla jiná
práce a hláška už na obrazovce Data stojí.

Text je dvojí a pořadí je schválené: nejdřív CO nesouhlasilo, pak odkud.
Před krokem 9 byla jediná věta a ta byla pravdivá jen pro cizí soubor,
"That file is not from Papayai", a u poškozené zálohy lžila, protože
poškozená záloha z Papyai je. `jeEtalon()` si teď drží důvod posledního
zamítnutí a volající ho připojí, takže člověk dostane například "The file
has nastaveni.zustatek as text, but this app writes a number there." místo
věty o tom, že soubor není z Papyai.

PROČ TO NENÍ ZTRÁTA DAT, AŽ NA TO PŘIJDE. Reference typů není seznam
psaný rukou, ale živá databáze `D.db` toho přístroje. Záloha vyrobená
tímhle přístrojem tedy projde vždycky, protože z té databáze vznikla.
Nepřijde se jen soubor, který s daty přístroje nesouhlasí, a to je
právě ta tichá chyba. **OVĚŘENO PROTI `D.export()`, ne tvrzeno:** hlídka
byla pusťena na zálohu, kterou appka vyrobila sama, a prošla; totéž s
řetězcem místo čísla spadla.

CO ZŮSTÁVA OTEVŘENÉ, A TO SE NESKRÝVÁ. Osm z deseti tabulek je v `osivo()`
prázdných, takže z nich nelze vzít typ jednoho řádku a v repu není žádný
soubor, který by typy popisoval, ani žádná ukázková záloha. Typy řádků
těch osmi tabulek se proto nekontrolují. Napsat je znamenalo by odhadnout
je, a odhad není měření. Viz hlavička kroku 9 v
`preview/moduly/50-system.js`, kde je to napsané stejně a s důvodem.

**R4. Apple neodpovídá na nejdůležitější číslo.** Minimální velikost
dotykového cíle je v tomhle dokumentu číslo z WCAG 2.2 AA, ne od Apple. Když
se to bude přepisovat do `docs/apple-design.md`, nesmí se tam objevit jako
"HIG požaduje 44". **HIG to neřeší.** Je potřeba rozhodnout, jestli to
zůstane WCAG, nebo jestli se laťka sníží na 24 x 24 podle výjimky 2.5.8,
kterou `preview/kompozice.js:1199` už používá.

**R5. `inputmode` na české klávesnici.** Kroku 8 měří `soucastky`, ale
`inputmode` je nápověda pro prohlížeč, ne zaručení. Chromium na `numeric`
oddělovač nenabídne, Safari ano. Laťka má být na `inputmode` jako text, ne
jako tvrzení, že klávesnice oddělovač má. Co přesně laťka tvrdí?

**R6. `file://` a `blob:` nejsou v appce, ale jsou v nářadí.** `file://`
používá sedm nástrojů (`preview/projdi.js:85`, `kompozice.js:350`,
`stul.js:337`, `shoda.js:276`, `pretek.js:136`, `mezery.js:271`,
`check.js:121`) a `dev.js:50`. Když se do sestaveného `index.html` dostane
cokoliv z `preview/data.js`, čtečka souboru na `file://` nereaguje a čtečka
`/tym.json` na `file://` nereaguje (`preview/projdi.js:712`). To je
poznámka, ne nález. Je to potřeba ověřit, nebo to zapsat jako známé omezení?

**R7. Command-C, Command-V a Command-X.** Apple je vyjmenovává jako
standardní zkratky. Papayai v `preview/75-report.js:1278`,
`preview/95-outreach.js:373` používá `document.execCommand('copy')`, což je
starý API, a `preview/moduly/20-penize.js:2776` nové. Zda to Apple vyžaduje,
**HIG to neřeší**. Jen pro pořádek.

**R8. Dvě místa, kde se dá čekat nález, a nejsou ověřená.** Import
Fakturoid (`preview/moduly/50-system.js:2090`) a GSC CSV
(`preview/moduly/41-seo.js:865`) byly zkontrolovány jen pohledem na to, kam
řetězec jde. Nezměřeno. Pokud se v kroku 15 přidá nová brána, má tam být
i sentinel z těchto dvou cest.
