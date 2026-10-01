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

## Principy, doslova

Zdroj všech citací v tomhle oddílu:
<https://developer.apple.com/design/human-interface-guidelines/design-principles>,
staženo 28. září 2026. **Nejsou to pravidla k poslouchání, ale nástroj
k vážení.** Úvod stránky říká:

> "There's no one right way to apply these principles. Instead, they're
> tools to help you weigh competing priorities and make key decisions on
> the path to a great design."

"There's no one right way" neznamená "cokoli je správně". Znamená to,
že se dvě zásady občas omlouvají a musíš umět říct, které dvě a proč
vyhrála ta druhá.

### Purpose

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Purpose>

> "Create value. The best designs reflect a constant orientation toward
> what makes a product genuinely useful."

> "Keep focused. Prioritize your app's most important features by
> aligning with how people want to use it, and focus on making those
> features truly great."

> "Find new ways to solve the problem. Investigate existing solutions,
> and avoid re-creating them."

### Agency

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Agency>

> "Stay out of the way. The best designs are unobtrusive and present when
> people need them."

> "Give people the freedom to explore. Let them move through your
> interface and access features without being locked into specific flows
> or modes."

> "Help people recover from mistakes. [...] Build forgiveness into your
> design, and make it easy."

### Responsibility

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Responsibility>

> "Be fully transparent about what your product does and why. [...] when
> gathering data, be clear about what you collect and how you use it."

> "Keep people's information safe. Only collect what your product needs
> to function, and handle it with care."

### Familiarity

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Familiarity>

> "Use concepts that people know. Draw on both to make your interface
> feel familiar and intuitive."

> "Keep visuals and interactions consistent. Once you establish a
> behavior or appearance for an element, apply it throughout your
> design."

> "Provide clear feedback. Give people clear signals about what's
> happening as they use your app."

### Flexibility

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Flexibility>

> "Design for everyone. [...] Treat accessibility as a priority from the
> start."

> "Preserve a person's context. Keep content and controls in consistent,
> predictable positions, and use natural animations to ease transitions."

> "Consider a variety of input methods. [...] including voice, touch,
> keyboard, and more."

> "Approach every platform with intention. Your software should feel
> polished and at home wherever it runs."

### Simplicity

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Simplicity>

> "Include just what's necessary. Simplicity isn't minimalism."

> "Be concise. Choose exactly the words you need to convey a concept or
> label a control."

> "Establish hierarchy. Prioritize recognizable controls and a
> consistent structure that helps people understand where they are and
> what comes next."

### Craft

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Craft>

> "Quality sets the tone. Every element of your design shows people how
> much you care."

> "Experiment and iterate. [...] be willing to discard what doesn't
> work."

> "Maintain your craft. Shipping isn't the finish line."

### Delight

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Delight>

> "Identify the emotion you want to inspire."

> "Create defining moments. Every interaction is a chance to show what
> your software stands for."

> "Don't mistake delight for decoration. [...] don't let pursuit of
> delight for its own sake get in the way of your product's core
> purpose."

> "Consider the whole. Delight emerges as the sum of the consideration
> that you put into your product."

### Jak s principy pracovat v Papayai

1. **Purpose a Agency proti sobě.** Papayai je pracovní konzole: princip
   "Keep focused" tlačí na to ubrat, "Give people the freedom to explore"
   tlačí nic neuzavírat. V Papayai vyhrává Focus, protože nejde o
   hračku. Napiš to do návrhu, ne jen do mysli.
2. **Simplicity proti Craft.** Oba jsou závazné. "Include just what's
   necessary" neznamená "udělej to levně". Když se omlouvají, vyhrává
   provedení, ne rozsah.
3. **Flexibility, "Preserve a person's context"**, je to, proč telefon a
   stůl používají stejnou součástku a lišta má jednu šířku. Tady
   Papayai HIG neodporuje, nýbrž ho plní.
4. **Delight je jako poslední.** "Don't mistake delight for decoration."
   Pracovní obsah nesmí být nahrazen ilustrací.
5. **Když je věta z tohohle oddílu v rozporu s věcí z oddílu Materials,
   napiš to do `docs/rebuild/decisions.md` jako rozhodnutí.** Ne tichě
   vyber jednu a jdi dál.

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
Jedna. V repu je jediný nosič skla, `preview/liquid-vrstva.css`, a hraje
jen pod třídou `liquid` na těle. Skutečnost drží `docs/material.md` a
rozhodnutí v `docs/rebuild/decisions.md`.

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

**Čtyři materiály v repu, jména z tabulky HIG.** Nejdřív tokeny
(`preview/design-system.css`, hodnoty jsou v komentáři nad každým):

| Token | Den | Noc | Kde v Papayai |
| --- | --- | --- | --- |
| `--mat-ultrathin` | bílá 0,14 | `rgb(28,28,30)` 0,14 | podklad stránky (`--neu-bg`), ne samotná obrazovka |
| `--mat-thin` | bílá 0,28 | `rgb(28,28,30)` 0,28 | překryvné menu ve dne |
| `--mat-regular` | bílá 0,42 | `rgb(28,28,30)` 0,42 | karta, dialog, plachta, štítek |
| `--mat-thick` | bílá 0,62 | `rgb(28,28,30)` 0,62 | plné tlačítko, překryv v noci |

K tomu patří jednoheslové příkazy stejné sekce: `--mat-label-1` až `-3`
(tři úrovně vibrancy popisku), `--mat-fill-1` až `-3` (výplně na
materiálu, ne materiály) a `--mat-separator` (jediná hodnota, protože
"separators have one level"). Úroveň quaternary se nepoužije, HIG ji
zakažuje na `thin` a `ultraThin`.

**Výjimka, která je změřená:** podklad aplikace nenese materiál, ale tón.
Materiál barvou propouští a nad čím propouštět musí mít barvu, jinak se
černý rám náhledu prosákne ven. Důvod s čísly je v `preview/neu.css`.

**Reliéf v obsahové vrstvě není.** Karta, seznam, tabulka, pole i studna
nesou `--mat-*` a hranu `--mat-separator`, žádný inset stín. Brána
`material` padá, když tam nějaký je. Třída `plochy` se na tělo stránky
nepřidává a už žádná kůže ji nečeká.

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

Vlastní obsahová vrstva má druhou škálu, `--neu-radius-s/m/l/plny`
(12, 18, 28, 999) v `preview/neu.css`. Když píšeš rádius, rozhodni se,
které vrstvě prvek patří, a vezmi hodnotu odtud.

Když vlastník řekne „všechno zaoblené", znamená to **vnější obrysy**, ne
vnitřní hranu textu, ostřejší okraj karty, nebo hranu grafu. Zaoblení
kontrastu textu ničí čitelnost.

## Elevace

Apple má systém `GroupBox`/stínů s nepřímým světlem, ale **HIG nepublikuje
číselný žebřík**, který by se dal zkopírovat. Papayai má vlastní žebřík
`preview/elevace.js`, se stropem, který je rohatka, ne cíl. Čte ho
`preview/check.js`, `preview/kompozice.js`, `preview/projdi.js` a brána
`elevace` sama. Stín je v Papayai **vždy token**, nikdy číslo v bodech,
a to je pravidlo repa (`docs/material.md`), ne citace z Apple.

## Jak to používat

1. Řekneš „Liquid Glass" nebo „liquid" → **nejprve `skill_view('apple-hig')`**,
   potom teprve CSS.
2. Když navrhuješ, na čem sklo bude, **vyslov to nahlas a odůvodni podle
   výše uvedených citací**. Pokud to sklo na obsahové kartě nemá odůvodnění,
   tak tam nedělej.
3. Každý návrh musí mít `prefers-reduced-transparency` a
   `prefers-contrast: more` větev.
4. Když chceš novou barvu, **nejprve zjisti jestli není systémová** a zda
   neodporuje pravidlu o vibrant colors. Kůže je monochromatická
   (rozhodnutí D28): akcent je barva inkoustu, `--akcent: var(--neu-ink)`
   v `preview/neu.css`, a modré hodnoty `#1976d2` a `#90caf9` zůstaly
   jen jako starší zápis v `preview/etalon.css`. Jediné, co smí být
   modré, je zaostření, token `--neu-focus`. Nová barva musí mít důvod.
5. Když nejsi si jistý, **zjisti to z webu, nehádej**, a řekni to v odpovědi.

## Vazba na tohle repo

- `preview/design-system.css`: dva slovníky v jednom souboru. `--lg-*`
  je funkční vrstva, `--mat-*` je obsahová. Blok tokenů začíná na řádku
  17, první `--lg-` token je na řádku 46, první `--mat-` na řádku 82.
- `preview/neu.css`: kresba obsahové vrstvy. Kůže je na těle jako
  `body:is(.skin-den,.skin-noc)`; třída `plochy` se už nepřidává a stará
  uložená hodnota `plochy` kůži neřídí.
- `preview/liquid-vrstva.css`: jediný nosič skla, hraje jen pod třídou
  `liquid`. Sklo je výchozí stav (D29), přepínač je v Nastavení.
- `preview/surface.css`: přepisuje starší `--sk-*` na `--mat-*` nebo na
  `none`, takže reliéf v obsahové vrstvě nekreslí.
- `preview/pohyb.css`: `body:is(.skin-den,.skin-noc) * { box-shadow: none
  !important }` a totéž pro `::before` a `::after`. Reset zůstává,
  rozhodnutí D37.
- `preview/elevace.js`: žebřík elevace a stropy mimo něj.
- `docs/material.md`: materiál, vrstvy, kůže a co zbylo z reliéfu.
- `docs/rebuild/decisions.md`: aktuální rozhodnutí je poslední číslo
  v souboru, ne D12. D1, D10, D12 a D14 jsou historie.

## Historie rozhodnutí

| Datum | Co |
| --- | --- |
| 7. 9. 2026 | D1: jeden jazyk LG, Surface i skeuo končí; historické |
| 7. 9. 2026 | D10: neumorfismus, glass končí; později nahrazeno D12 |
| 8. 9. 2026 | D11: pracovní plocha, neu zůstává, 44px dotyk |
| 27. 9. 2026 | D12: neumorfismus default, Liquid Glass podle HIG jako druhá kůže |
| 28. 9. 2026 | Oprava D12: `plochy` zůstává pevný základ i při staré uložené false |
| 29. 9. 2026 | D14: Liquid Glass z `main` pryč, neumorfismus na větev `neumorphism` |
| 29. 9. 2026 | D16: `user-scalable=no` uvolněno, přiblížení jde |
| 29. 9. 2026 | D26: oprava D14, čte se původní zpráva vlastníka: `main` má být Liquid Glass |
| 30. 9. 2026 | D28: plochá kůže zůstává monochromatická, stav nese tvar a poloha |
| 30. 9. 2026 | D29: přepínač Liquid Glass zůstává, výchozí stav je sklo |
| 30. 9. 2026 | D31: `--mat-*` zůstává průhledný, brána `vzhled` skládá podklad |
| 1. 10. 2026 | D37: reset stínů v `preview/pohyb.css` zůstává, krok 7 plánu se neprovede |
