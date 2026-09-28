---
name: apple-hig
description: 'Use when designing or reviewing any UI in Papayai: Liquid Glass, materials, corner radius, typography, color, contrast, elevation, a11y. Sources are Apple HIG verbatim, nothing invented.'
---

# Apple HIG pro Papayai

Zdroje pravdy jsou **výhradně** stránky Apple. Když něco není v tomhle
souboru, odpověď je „HIG to neřeší" — ne odhad.

| Oblast | URL |
| --- | --- |
| Materials / Liquid Glass | https://developer.apple.com/design/human-interface-guidelines/materials |
| Liquid Glass barva | https://developer.apple.com/design/human-interface-guidelines/color#Liquid-Glass-color |
| Typography | https://developer.apple.com/design/human-interface-guidelines/typography |
| Dark mode | https://developer.apple.com/design/human-interface-guidelines/dark-mode |
| Accessibility | https://developer.apple.com/design/human-interface-guidelines/accessibility |
| Adopting Liquid Glass | https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass |

Výpisy níže jsou **doslovné citace z těchto stránek**, včetně odkazů na
sekci. Když se stránka změní, citace je zastaralá — ověř ji znovu, nehádej.

## Materials — nejčastější chyba

> "Liquid Glass forms a distinct functional layer for controls and navigation
> elements — like tab bars and sidebars — that floats above the content layer,
> establishing a clear visual hierarchy between functional elements and
> content."
> — [materials#Liquid-Glass](https://developer.apple.com/design/human-interface-guidelines/materials#Liquid-Glass)

> "**Don't use Liquid Glass in the content layer.** Liquid Glass works best
> when it provides a clear distinction between interactive elements and
> content, and including it in the content layer can result in unnecessary
> complexity and a confusing visual hierarchy."

**Toto je ta věta, která rozhoduje.** Sklo patří na:

- dock, hlavní lištu, sidebar
- tab bar (HIG výslovně jmenuje "tab bars")
- toolbar
- přepínače, toggle, slider — to je výjimka, HIG to dovoluje v content layer
- plovoucí tlačítko, překryvný panel, popover

Sklo **nepatří** na: karty obsahu, řádky listů, tabulky, textové bloky,
grafy, obrázky. Tam patří standard materiály.

> "Use Liquid Glass effects sparingly. […] overusing this material in multiple
> custom controls can provide a subpar user experience by distracting from
> that content. Limit these effects to the most important functional elements
> in your app."

**Dvě skleněné vrstvy v repu = chyba.** Ne dvě kůže, ne dvě sady tokenů.
Jedna. Papayai to má už zaznamenané v `docs/rebuild/decisions.md`.

## Dvě varianty, ne jedna

> "Liquid Glass provides two variants — regular and clear […] The _regular_
> variant blurs and adjusts the luminosity of background content to maintain
> legibility of text and other foreground elements. […] Use the regular
> variant when background content might create legibility issues, or when
> components have a significant amount of text, such as alerts, sidebars, or
> popovers."

> "The _clear_ variant is highly translucent, which is ideal for prioritizing
> the visibility of the underlying content […] Use this variant for
> components that float above media backgrounds — such as photos and videos."

Papayai nemá fotku pod menu, takže **clear** nemá kam patřit. Kdyby někdy
přibyl, potřebuje tmavou dimming vrstvu:

> "If the underlying content is bright, consider adding a dark dimming layer
> of 35% opacity."

## Standard materiály

> "Apple platforms feature two types of materials: Liquid Glass, and standard
> materials." — standard materiály jsou **ultra-thin, thin, regular (default),
> thick**, "which you can use in the content layer to help create visual
> distinction."

> "Thicker materials, which are more opaque, can provide better contrast for
> text and other elements with fine features. Thinner materials, which are more
> translucent, can help people retain their context by providing a visible
> reminder of the content that's in the background."

Opačnost a krytí jdou proti sobě. Výběr podle potřeby, ne podle efektu.

## Barva — dvě pravidla, obě protiřečí intuici

> "**By default, Liquid Glass has no inherent color**, and instead takes on
> colors from the content directly behind it."
> — [color#Liquid-Glass-color](https://developer.apple.com/design/human-interface-guidelines/color#Liquid-Glass-color)

Výchozí sklo je **bezbarvé**. Jen když chceš zdůraznit primární akci, můžeš
dát sklu barvu — HIG popisuje "colored or stained glass" a systém to používá
na prominent button.

> "**Avoid selecting a material or effect based on the apparent color it
> imparts to your interface**, because system settings can change its
> appearance and behavior. Instead, match the material or vibrancy style to
> your specific use case."

> "**Help ensure legibility by using vibrant colors on top of materials.**"

Ne barva podle efektu, ale efekt podle účelu. A text na skle sytý, ne tlumený.

## Typography

| Platforma | Výchozí | Minimum |
| --- | --- | --- |
| iOS, iPadOS | 17 pt | 11 pt |
| macOS | 13 pt | 10 pt |

> "In general, avoid light font weights. […] avoid Ultralight, Thin, and Light
> font weights, which can be difficult to see, especially when text is small."

> "Minimize the number of typefaces you use, even in a highly customized
> interface."

Papayai běží v prohlížeči, takže pt sem neplatí přímo — ale pravidlo „žádné
light váhy" platí univerzálně a je to dobrý důvod pro 400/500/600.

## Accessibility — není volitelné

HIG říká, že vzhled materiálů závisí na systémovém nastavení: „turn on
accessibility settings that reduce transparency or increase contrast".

V CSS to jsou:

```css
@media (prefers-reduced-transparency: reduce) { /* sklo → plná plocha */ }
@media (prefers-contrast: more)            { /* sklo → plná plocha */ }
```

> "Avoid relying solely on color to differentiate between objects, indicate
> interactivity, or communicate essential information."

Věta je ze stránky **color**, oddíl Inclusive color, ne z Accessibility
(nahlédnuto 28. září 2026 v živém JSON, accessibility.json na „solely on
color" nulu nemá, color.json má):
https://developer.apple.com/design/human-interface-guidelines/color#Inclusive-color

Barva sama nikdy nese význam. Vždy text nebo tvar vedle ní.

## Zaoblení — HIG tohle neurčuje

**HIG neuvádí jedno číslo pro border-radius.** Žádná tabulka 8/16/24/32.
Pokud někdo tvrdí, že „Apple má radius 22px", lže nebo mluví o SwiftUI
konkrétním komponentu, ne o HIG.

Co HIG *má*: kapsle a zaoblené tvary jako korektní součást a HIG mluví o
"capsule shape". Konkrétní hodnoty v Papayai drží `--lg-radius-*` v
`preview/design-system.css` (8/12/16/24/32/999) a `--r-*` v `preview/etalon.css`.

Když vlastník řekne „všechno zaoblené", znamená to **vnější obrysy**, ne
vnitřní hranu textu, ostřejší okraj karty, nebo hranu grafu. Zaoblení
kontrastu textu ničí čitelnost.

## Elevace

Apple má systém `GroupBox`/stínů s nepřímým světlem, ale **HIG nepublikuje
číselný žebřík**, který by se dal zkopírovat. Papayai má vlastní žebřík:
`preview/elevace.js`, čtený čtyřmi branami, se stropem. Stín je v
Papayai **vždy token**, nikdy číslo v bodech — to je pravidlo repa
(`docs/material.md`), ne citace z Apple.

## Jak to používat

1. Řekneš „Liquid Glass" nebo „liquid" → **nejprve `skill_view('apple-hig')`**,
   potom teprve CSS.
2. Když navrhuješ, na čem sklo bude, **vyslov to nahlas a odůvodni podle
   výše uvedených citací**. Pokud to sklo na obsahové kartě nemá odůvodnění,
   tak tam nedělej.
3. Každý návrh musí mít `prefers-reduced-transparency` a
   `prefers-contrast: more` větev.
4. Když chceš novou barvu, **nejprve zjisti jestli není systémová** a zda
   neodporuje pravidlu o vibrant colors. Papayai má jediný akcent den
   `#1976d2` a noc `#90caf9`; nová barva musí mít důvod.
5. Když nejsi si jistý, **zjisti to z webu, nehádej**, a řekni to v odpovědi.

## Vazba na tohle repo

- `preview/design-system.css` — jednojazyčný LG slovník (blok `--lg-` tokenů
  začíná na řádku 7, první token na řádku 21)
- `preview/neu.css` — neumorfní výchozí kůže. `body.plochy` je vždy
  přidáno (`preview/app.js:2299`); stará uložená hodnota `plochy:false`
  ho nevypíná. `liquid` je oddělený přepínač druhé kůže.
- `preview/pohyb.css` — `.plochy * { box-shadow: none !important }`, proto LG
  stíny potřebují `!important`, jinak se neobjeví
- `preview/elevace.js` — žebřík elevace, čtený čtyřmi branami
- `docs/rebuild/decisions.md` — D12 je aktuální rozhodnutí; D1 a D10 jsou
  pouze historie. Oprava implementace D12 zaznamenává trvalý základ `plochy`.

## Historie rozhodnutí

| Datum | Co |
| --- | --- |
| 7. 9. 2026 | D1: jeden jazyk LG, Surface i skeuo končí; historické |
| 7. 9. 2026 | D10: neumorfismus, glass končí; později nahrazeno D12 |
| 8. 9. 2026 | D11: pracovní plocha, neu zůstává, 44px dotyk |
| 27. 9. 2026 | D12: neumorfismus default, Liquid Glass podle HIG jako druhá kůže |
| 28. 9. 2026 | Oprava D12: `plochy` zůstává pevný základ i při staré uložené false |
