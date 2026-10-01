# 08. Appleho principy a verdikt nad D12

Plan, ne změna. Kód, brány, doklady ani git se tu nemění. Jeden
výstup: tento soubor.

Předmět otázky: má Papayai stát na vlastní doktríně (D12,
`docs/rebuild/decisions.md:94-153`, 27. září 2026, neumorfismus jako
výchozí kůže a Liquid Glass jako volitelná druhá vrstva), nebo na
principech, které Apple vypisuje sám. Tady jsou ty principy, doslova, a
potom rozsud.

## 0. Zdroj a podmínky citace

Staženo 28. září 2026, všechno z adresy
`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/`:

| Soubor | Obsah co se stal |
| --- | --- |
| `design-principles.json` | úvod, osm zásad, osm oddílů s 25 zásadami, tabulka Change log |
| `foundations.json` | žádný průběžný text, jen tabulka osmnácti odkazů na podtémata |
| `getting-started.json` | žádný průběžný text, jen tabulka osmi odkazů na platformy |
| `materials.json` | text, jen pro rozsud v oddílu 2 |
| `color.json` | text, jen pro rozsud v oddílu 2 |

Lidská stránka je JavaScript aplikace a její HTML je prázdná. Text byl
vytažen ze všech uzlů `type: "text"` pod `primaryContentSections`, to je
jediný zdroj všeho, co je níže citováno.

Dvě věci, které musí být řečeny, jinak je dokument podváděný:

- **Paměť citace.** Ve výpisech je U+2014 EM DASH nahrazen U+002D
  HYPHEN-MINUS, podle skillu `papayai-pomlcky`. U+2014 nenese význam, nese
  typografii. Všechno ostatní je doslovné, včetně U+2019 v posesivních
  tvarech a stažených podmínkách jako `They’re` nebo `It’s`. Apple má v
  jednom místě mezeru před tečkou, `Keep visuals and interactions
  consistent .`; ta je zde zredukována, protože je to whitespace.
  Ověřeno skriptem, který každou z 40 citac v tomto souboru porovná
  proti staženému JSON: 40 z 40 sedí.
- **`HIG to neřeší`.** Kde Apple nevydá větu, je tam napsáno
  `HIG to neřeší`. Žádné číslo, žádná zásada a žádný údaj v tomto
  dokumentu není vymyšlen. Co Apple nevydal, je v oddílu 2 označené
  jménovitě.

Ověřeno přímým hledáním v pěti stažených JSON souborech: slovo
`neumorph` se nevyskytuje ani jednou, `skeuomorph` ani jednou, `emboss`
ani jedonce. **Apple se neumorfismu nevěnuje. HIG to neřeší.** To není
souhlas ani nesouhlas, je to nepřítomnost, a plan s ní počítá.

## 1. Appleho principy, doslova

Zdroj všech citací v oddílu 1.1 až 1.3:
<https://developer.apple.com/design/human-interface-guidelines/design-principles>.
Change log na téže stránce zaznamenává `June 8, 2026 Reintroduced design
principles.`. To je poslední revize, kterou Apple na této stránce uvádí.

### 1.1 Úvod stránky

> "The most successful and enduring designs are based on a deep
> understanding of how people think, feel, and interact with the world. The
> principles here reflect this reality, and form the foundation for guidance
> throughout the Human Interface Guidelines. There’s no one right way to
> apply these principles. Instead, they’re tools to help you weigh competing
> priorities and make key decisions on the path to a great design."

Poslední dvě věty jsou pro Papayai závazné a často se čtou opačně.
`There's no one right way` neznamená `cokoli je správně`. Znamená to, že
principy jsou nástroj, ne souprava pravidel, a že je potřeba umět říct,
které dvě zásady se přímo omlouvají. Tento dokument to dělá.

### 1.2 Osm zásad, úvodní blok

> "Make something meaningful. Design starts with intention. Identify what
> matters most to the people you’re designing for. Focus on making those
> things great, and you’ll create an experience that people truly value."

> "Let people do things their own way. An interface exists to help people
> accomplish their goals. Give them the freedom to act, keep them informed
> about what’s happening, and make it easy to recover from mistakes."

> "Act in people’s best interest. Your work has an impact on people’s
> lives. Earn their trust by prioritizing safety and privacy, and being
> transparent about what your product does and why."

> "Build on what people know. Drawing on concepts people already understand
> helps them feel immediately at home. Ground your experience in established
> physical and digital patterns and apply them consistently throughout your
> design."

> "Adapt to diverse contexts and needs. People use your software in ways as
> unique as they are. The more your design acknowledges this, the more
> people feel welcome to use it. Be mindful of experiences other than
> yours, and try to support as many devices, types of interaction, and
> perspectives as possible."

> "Be clear and direct. A well-designed experience removes the unnecessary,
> with every element earning its place. When your interface is logically
> organized and straightforward to navigate, it’s easier to get things done."

> "Care about every detail. Your design is a reflection of how much you
> care. It shows your dedication to delivering the best possible experience
> for people. Take the time to do the work well."

> "Make it human. People remember how a product makes them feel. Think about
> the emotions that are right for your experience, and aim to deliver them in
> a way that’s satisfying, enriching, and a joy to use."

### 1.3 Osm oddílů, 25 zásad

#### Purpose

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Purpose>

> "Create value. The best designs reflect a constant orientation toward what
> makes a product genuinely useful. At every stage of development, ask what
> your product is for and whether the design serves that purpose."

> "Keep focused. Prioritize your app’s most important features by aligning
> with how people want to use it, and focus on making those features truly
> great. A product with a clear use is more effective at helping people meet
> their goals."

> "Find new ways to solve the problem. Investigate existing solutions, and
> avoid re-creating them. Define what sets your product apart, and ask how
> your design can reflect that."

#### Agency

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Agency>

> "Stay out of the way. People use your product to get things done. Often the
> best way to help them do this is to get them directly to the task or
> content at hand. The best designs are unobtrusive and present when people
> need them."

> "Give people the freedom to explore. Let them move through your interface
> and access features without being locked into specific flows or modes. When
> a guided flow is necessary, make it easy to skip or escape so people can
> get to the main experience quickly."

> "Help people recover from mistakes. When people know they can reverse an
> action or return to a previous state, they feel free to explore, and that
> freedom makes your interface more inviting. Build forgiveness into your
> design, and make it easy. Recovering from the unexpected shouldn’t cost
> people their time or work."

#### Responsibility

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Responsibility>

> "Be fully transparent about what your product does and why. You have an
> opportunity to build a relationship with someone from their very first
> interaction. Make sure your app’s intentions are clear from the start.
> Provide a clear rationale when asking for permission, and when gathering
> data, be clear about what you collect and how you use it."

> "Keep people’s information safe. People trust you to maintain the integrity
> of their data. Only collect what your product needs to function, and handle
> it with care. Anticipate ways it could be misused or cause harm, and put
> protections in place to prevent abuse and unintended consequences."

#### Familiarity

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Familiarity>

> "Use concepts that people know. People bring knowledge of the real world
> and other software to every new experience. Draw on both to make your
> interface feel familiar and intuitive."

> "Keep visuals and interactions consistent. Once you establish a behavior or
> appearance for an element, apply it throughout your design. Consistency
> helps people learn more quickly, and gives them confidence that new
> interactions will work the way they expect."

> "Provide clear feedback. Give people clear signals about what’s happening
> as they use your app. Show when controls are available, indicate when
> content changes, and use system patterns to display alerts and offer
> choices. Consistent feedback helps keep people informed and in control."

#### Flexibility

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Flexibility>

> "Design for everyone. People are empowered by products designed with them
> in mind. Think about the diversity of people who may encounter your design,
> and take the range of their experiences, perspectives, and needs into
> account. Treat accessibility as a priority from the start. Design
> inclusively to reach the broadest possible audience and create a better
> experience for all."

> "Preserve a person’s context. Help people feel at home as your design
> adapts across platforms and configurations. Keep content and controls in
> consistent, predictable positions, and use natural animations to ease
> transitions."

> "Consider a variety of input methods. People interact with their devices in
> different ways. Designing for as many inputs as possible - including voice,
> touch, keyboard, and more - means more people can use your product the way
> that works best for them."

> "Approach every platform with intention. Your software should feel polished
> and at home wherever it runs. Give each platform you support the same level
> of care."

#### Simplicity

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Simplicity>

> "Include just what’s necessary. Simplicity isn’t minimalism. Aim for a
> focused, useful experience that keeps the important things close by and lets
> the others fall away."

> "Be concise. When you find the simplest way to say something, it’s often
> the most universal, and the most helpful. Choose exactly the words you need
> to convey a concept or label a control."

> "Establish hierarchy. When form and function are readily apparent, people
> know how to reach a desired outcome. Prioritize recognizable controls and a
> consistent structure that helps people understand where they are and what
> comes next."

#### Craft

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Craft>

> "Quality sets the tone. Every element of your design shows people how much
> you care. Be deliberate with each decision, and strive for stunning visuals,
> smooth animations, precise wording, and thoughtful audio."

> "Experiment and iterate. Prototype early, try new approaches, and be willing
> to discard what doesn’t work. Set a high bar for every feature, refine it,
> and try again. Test your product in real-world settings to make sure it’s
> durable, reliable, and high-performing."

> "Maintain your craft. Shipping isn’t the finish line. Keep your interface
> current with the latest platform capabilities and design patterns, and keep
> the quality bar high. Design is an ongoing commitment."

#### Delight

<https://developer.apple.com/design/human-interface-guidelines/design-principles#Delight>

> "Identify the emotion you want to inspire. Not all software feels the same
> to use. A fitness app might energize; a meditation app might calm; a game
> might thrill. Know the feeling you want to evoke, and let it shape your
> design."

> "Create defining moments. Every interaction is a chance to show what your
> software stands for. From a simple button press to an error message,
> consider whether each moment is an opportunity to add a touch of character
> that reflects the spirit of your design."

> "Don’t mistake delight for decoration. Keep in mind that people are trying
> to accomplish a task, so don’t let pursuit of delight for its own sake get
> in the way of your product’s core purpose. Think about your overall
> aesthetic: Some designs benefit from a carefully considered practical
> touch, while others might prefer some whimsy. Experiment to find the right
> balance."

> "Consider the whole. Delight emerges as the sum of the consideration that
> you put into your product. It’s the culmination of everything a person
> experiences as they use it: the freedom to act, the safety to explore, the
> comfort of familiar metaphors, and the flexibility to transition from one
> context to another. When you design with intent, focus, and care, the
> result is a product that people find naturally delightful."

### 1.4 `foundations` a `getting-started` nemají žádný text

Oba JSON soubory mají v `primaryContentSections` jediný uzel a ten je
tabulka odkazů `doc://com.apple.HIG/...`. Žádný uzel `type: "text"`.
`foundations` vyjmenuje 18 podtémat (accessibility, app-icons, branding,
color, dark-mode, icons, images, immersive-experiences, inclusion, layout,
materials, motion, privacy, right-to-left, sf-symbols, spatial-layout,
typography, writing) a `getting-started` 8 (design-principles a sedm
platforem). Jejich popisky jsou:

> "Understand how fundamental design elements help you create rich
> experiences."

> "Create an app or game that feels at home on every platform you support."

Žádné pravidlo, žádná zásada, žádné číslo. **HIG to neřeší.** Plan na těchto
dvou stránkách nestaví nic.

## 2. Verdikt nad D12

### 2.1 Co D12 tvrdí

`docs/rebuild/decisions.md:98-101`: výchozí kůže je neumorfismus, třída
`plochy`, podle `preview/neu.css:47` (`body.plochy .screen { background:
var(--neu-bg) }`). `docs/rebuild/decisions.md:106-107`: druhá kůže je
Liquid Glass, udělaná přesně podle Apple HIG, HIG je jediný zdroj.
`docs/rebuild/decisions.md:129-131`: sklo patří pouze na vrstvu ovládání a
navigace, obsah zůstává bez skla.

První věta je citace rozhodnutí D12 a jako citace zůstává pravdivá.
Opravený 2. říjnu 2026 je pouze odkaz na kód: `preview/neu.css:47` dnes
neexistuje, kaskáda stojí na `body:is(.skin-den,.skin-noc)` a podklad
`.screen` je v `preview/neu.css:151-152`. Viz `2.5` a oddíl 3.4.

D12 tedy už přebírá jednu větu z HIG doslova a správně,
`docs/rebuild/decisions.md:132-135`. Chyba je jinde. D12 přijímá jedno
pravidlo a zanedbá model, ze kterého to pravidlo vyrůstá.

### 2.2 Rozhodující citace

**První, princip.** Oddíl Simplicity,
<https://developer.apple.com/design/human-interface-guidelines/design-principles#Simplicity>:

> "Establish hierarchy. When form and function are readily apparent, people
> know how to reach a desired outcome. Prioritize recognizable controls and a
> consistent structure that helps people understand where they are and what
> comes next."

Věta má dvě podmínky, ne jednu. Musí být `form and function are readily
apparent` A musí být `a consistent structure`. Apple v `Recognizable
controls` ukotvuje hierarchii v původu, ne v reliéfu.

**Druhá, materiálová.** <https://developer.apple.com/design/human-interface-guidelines/materials>:

> "Materials help visually separate foreground elements, such as text and
> controls, from background elements, such as content and solid colors. By
> allowing color to pass through from background to foreground, a material
> establishes visual hierarchy to help people more easily retain a sense of
> place."

Hierarchii v Appleho modelu nese **materiál**. Ne stín, ne reliéf, ne směr
světla. A materiál musí být v popředí jiný než v pozadí, jinak nemá čím
oddělit.

**Třetí, výčet.** <https://developer.apple.com/design/human-interface-guidelines/materials#iOS-iPadOS>:

> "In addition to Liquid Glass, iOS and iPadOS continue to provide four
> standard materials - ultra-thin, thin, regular (default), and thick - which
> you can use in the content layer to help create visual distinction."

Tady Apple neříká, jak content layer *má vypadat*. Říká, **z čeho se
skládá**, a je to konečný, vypočitatelný seznam čtyř standardních
materiálů. Obsahová vrstva je podle Appleho definice enumerace. Neumorfie
není v seznamu. Kdyby Apple chtěl vypočitatelnost, musel by být
neumorfní materiál pojmenovaný a mít tloušťku, jako mají ty čtyři.

**Čtvrtá, protisměr.** Oddíl Simplicity, totéž URL:

> "Include just what’s necessary. Simplicity isn’t minimalism."

Tato věta se čte jako souhlas s neumorfismem a není jím. `Simplicity isn't
minimalism` říká, že Apple nerad ořezává zdarma. Neznamená to, že
každý prvek smí nést dekoraci. Dekoraci má omezit jiná věta, třetí, viz
oddíl 2.4.

### 2.3 Verdikt

**Ne. Appleho model materiálu a hierarchie neumorfický content layer
nepovoluje.** Neumorphismus není v rozporu s jednou větou HIG, kterou D12
cituje. Je v rozporu s modelem, v němž vrstvy rozlišuje materiál, a s
výčtem čtyř standardních materiálů, z nichž se obsahová vrstva skládá.

Důvod je jeden a jde o konstrukci, ne o vkus. Neumorfismus dělá
hierarchii **světlem**. Má jeden globální zdroj světla
(`AGENTS.md:43-45`, světlo shora zleva) a ten vyjadřuje jednu věc: tato
plocha je vyvýšená. Z toho, že je plocha vyvýšená, neplyne, jestli je
tlačítko, pole, karta, nadpis nebo oddělovač. Reliéf v neumorfismu
vypovídá o geometrii, ne o funkci. Apple tohle nepřipouští, protože
`When form and function are readily apparent` je věta, která by při
neumorfismu nemohla být pravdivá: všechno vypadá stejně zvednuté, takže
forma není čitelná jako funkce.

To má přímý důsledek, který je v repozitáři vidět. Appleho model dává
dvě vrstvy a dvě sady pravidel. D12 dáva jednu podkladovou vrstvu
(neumorfie) a na ni přilepí sklo, takže skleněné prvky se od podkladu
liší materiálem, ale všechno ostatní se od ničeho neliší vůbec. Appleho
`Establish hierarchy` tu nemá co zachytit, protože v obsahové vrstvě není
žádný materiál, který by dělil popředí od pozadí.

### 2.4 Co při tom neumorfismus naopak splňuje

Tato část je tu schválně, protože rozsud musí být úplný.

Neumorfismus **prochází** těmito zásadami, a to není náhoda:

- `Build on what people know. Ground your experience in established
  physical and digital patterns and apply them consistently throughout your
  design.` Vytlačený plast je reálný fyzický vzor a je použit důsledně.
  Neumorfismus je zásadě, kterou Apple píše nejvlastněji.
- `Keep visuals and interactions consistent. Once you establish a behavior
  or appearance for an element, apply it throughout your design.` Jeden
  vystouplý objekt, jedno světlo, konzistentně. Splněno.
- `Preserve a person’s context. Keep content and controls in consistent,
  predictable positions.` Splněno, a měří ji `preview/shoda.js` a
  `preview/stul.js` podle `docs/03-design.md:186-227`.

Neumorfismus tedy není protiprincip. Je **princip, který nese jinou
informaci, než tu, kterou potřebuje hierarchie**. Prohmátnutý plast říká
`jste na hmatovém ovladači`. Hierarchie potřebuje říct `toto je nadpis a
toto je akce`. Jedno druhému brání. Proto se to neodstraní příkazem, ale
přesunem.

Kde se to láme, jsou dvě věty:

- `Be clear and direct. A well-designed experience removes the unnecessary,
  with every element earning its place.` Reliéf na textovém bloku nese
  žádnou informaci. Nevydělal si své místo.
- `Don’t mistake delight for decoration.` Reliéf jako takový je
  potěšení pro potěšení.

A jedna věta, která je těsně před tím, jak se k `Establish hierarchy`
dojde:

- `Provide clear feedback. Show when controls are available, indicate when
  content changes, and use system patterns to display alerts and offer
  choices.` Neumorfický stav `vystoupeno` a `zapnuto` nese světlo, ne
  systémový vzor. **HIG to neřeší**, jak má vypadat takový stav v
  neumorfii, protože o neumorfii neřeší vůbec. Tady je mez: chybějící
  podklad, ne chybějící číslo.

### 2.5 Co rozřešení stojí

Cena není v barvě. Je v měřidle.

`preview/elevace.js:8-23` zaznamenává, že dne 20. srpna 2026 zanikl
rozpočet vystoupené plochy, protože plochý systém nemá žádnou vystoupenou
plochu, a nahrazuje ho dvojicí `ELEVACE` a `SHODA`. O rok později se
neumorfismus vrátil jako výchozí kůže (`docs/rebuild/decisions.md:98-101`).
Výchozí kůže tedy má zpět vystoupenou plochu a **brána, která by ji
měřila, byla zrušena jako zbytečná.** Pět týdnů nemá nic.

Třetí věta, která to potvrzuje, je na místě: `docs/rebuild/decisions.md:71-74`
výslovně vyjímá celou hloubku neumorfismu ze žebříku
`ELEVACE_SKLO` a prohlašuje recepty `neu-*` v `preview/neu.css` za
"záměrně mimo žebřík". Třetina měřidelka tím z definice nevidí.

Konkretní cena v souborech, žádné odhady:

| Co | Kde | Co se stane |
| --- | --- | --- |
| `preview/neu.css` | 318 řádků, tokeny `--neu-*` a `--sk-*` | odejde do větve. Dnes 696 řádků, viz `2.5` poznámka |
| `STROP_MIMO` | `preview/elevace.js:282`, dnes 11 | dráha pro obsahovou vrstvu se přepočítá |
| `STROP_MIMO_SKEU` | `preview/elevace.js:330`, dnes 2 | **zůstává na `main`**, dráha `body.plochy` neexistuje, viz poznámka |
| `STROP_MIMO_SKLO_APPKA` | `preview/elevace.js:372`, dnes 13 | přeměří se na standardní materiály |
| `ELEVACE_SKEU` | `preview/elevace.js:186-189` | dnes dva žebříky, jeden na kůži |
| `brany` `shoda-skeu` | `prime/brany.js:152` | odjde za větev |
| `brany` `skeu` | `prime/brany.js:154` | odjde za větev |
| `neu-nasucho.js` | 591 řádků, `preview/neu-nasucho.js:1-4` | odjde za větev |
| `skeu-test.js` | 302 řádků, `preview/skeu-test.js:1-5` | odjde za větev |
| `docs/material.md` | 420 řádků | stane se historický |

Poznámka 2. říjnu 2026 k dvěma řádkům tabulky. Řádek `STROP_MIMO_SKEU`
psal, že se zruší spolu s `plochy`. To se nestalo, protože `plochy`
zaniklo jako třída na těle, ne jako kůže: `preview/elevace.js:191-192` skládá
`ELEVACE_SKEU` pod `body:is(.skin-den,.skin-noc)` a
`preview/elevace.js:330` drží `STROP_MIMO_SKEU = 2` dál. Stejně tak
`preview/elevace.js:284-286` má nad `STROP_MIMO` nadpis, který dnes píše
`body:is(.skin-den,.skin-noc)`, ne `plochy`. Řádek je opravený na
"zůstává", protože jeho důvod odpadl, ne protože se práce udělala.

Počty řádků v tabulce jsou z 28. září 2026 a dnes neplatí:
`preview/neu.css` má 696 řádků místo 318,
`preview/skeu-test.js` 19620 B, `preview/neu-nasucho.js` 44785 B,
`docs/material.md` 10950 B. Ostatní hodnoty v tabulce jsou čísla
konstant, ne počty řádků, a ta sedí.

Co se **nepotřebuje** měřit, protože Apple to nevydal: žádný cílový poměr
stínu, žádný počet stupňů hloubky, žádný rádius, žádný kontrast reliéfu.
Pro všechny čtyři platí **HIG to neřeší** a nesmí se pro ně vymyslet číslo.

## 3. Čeho se změna doktríny dotkne v repozitáři

Tato část je mapa, ne návrh. `file:line` ukazuje, kde text dnes tvrdí staré.

### 3.1 Rozhodnutí

| Místo | Dnes | Co s tím |
| --- | --- | --- |
| `docs/rebuild/decisions.md:94-153` | D12, datum 27. září 2026 | nahradit novým rozhodnutím, D12 jde do historie |
| `docs/rebuild/decisions.md:7-12` | D1 "jeden jazyk Liquid Glass", už historie | bez změny, jen odkaz na chronologii |
| `docs/rebuild/decisions.md:63-78` | D10, "neumorphism je jediný jazyk, glass končí" | už přepsáno D12, historie bez změny |
| `docs/rebuild/decisions.md:80-92` | D11, pracovní plocha, "neumorfní materiál z D10 zůstává" | odkaz na větev, ne na `main` |
| `docs/rebuild/decisions.md:140-153` | oprava D12, `plochy` jako pevný základ | zrušit, `plochy` přestane být základ |
| `docs/rebuild/audit.md:146` | "Jeden Liquid Glass a zrušení skeu je revers rozhodnutí ze 4. až 6. září." | záznam fáze 0, historie, bez změny |
| `docs/rebuild/audit.md:184` | "smer designu (jeden Liquid Glass vs dvě kůže)" | záznam fáze 0, historie, bez změny |

### 3.2 Doktrinní dokumenty

| Místo | Dnes | Co s tím |
| --- | --- | --- |
| `docs/03-design.md:1` | banner označuje plochou doktrínu za historickou a odkazuje na D12 | odkaz přepsat na nové rozhodnutí |
| `docs/03-design.md:12-56` | tabulka zrušení skeuomorfismu z 20. srpna | ponechat jako historii, doplnit, že se vrátila a zase odchází |
| `docs/03-design.md:120-146` | "základné pravidlo: telefon a stůl vypadají stejně" | platí dál, odkázat na Appleho `Preserve a person's context` |
| `docs/apple-design.md:1-11` | zdroj je `awesome-design-md`, ne HIG | nahradit, to je věcný rozpor: `docs/rebuild/decisions.md:107` říká "HIG je jediný zdroj, nikdo jiny" |
| `docs/apple-design.md:40-50` | tabulka "Záměrné odchylky od reference", řádky o třech hmatových rolích, o stisku, o gradientu, o rádiusu | řádky 46, 47, 48 a 50 kódují neumorfii jako odchylku, přepsat nebo smazat |
| `docs/apple-design.md:52-63` | "Měřitelný kontrakt", řádek 62 míří na `neu-nasucho.js` a `elevace.js` | nahradit standardními materiály |
| `docs/material.md` | 420 řádků o kůži Surface | stane se větvový dokument |
| `docs/rebuild/neumorphism-review.md` | 142 řádků, výstup D11 | stane se větvový dokument |
| `AGENTS.md:43-45` | "Vizuální jazyk je černobílý skeuomorfní pracovní nástroj" | jediná věta v kořeni, která mluví o vizuálním jazyku, musí se přepsat |
| `README.md:7` | "Historické návrhy konzole, Liquid Glass a starších rozvržení nejsou potvrzením dnešního stavu." | po změně toto tvrzení lže, protože Liquid Glass se stane základem |

### 3.3 Skilly

| Místo | Dnes | Co s tím |
| --- | --- | --- |
| `.agents/skills/apple-hig/SKILL.md:23-52` | citace z materials, správné, ale jen o skle | doplnit oddíl o osmi zásadách z oddílu 1 tohoto dokumentu |
| `.agents/skills/apple-hig/SKILL.md:140-142` | "Zaoblení, HIG tohle neurčuje" | platí dál, je to vzor pro zápis `HIG to neřeší` |
| `.agents/skills/apple-hig/SKILL.md:176-195` | vazba na `preview/neu.css` a "neumorfní výchozí kůže" | přepsat na `main` a na větev |
| `.agents/skills/papayai-kuze-surface/SKILL.md:10-16` | "D12 určuje neumorfismus jako výchozí kůži" | přepsat, na `main` zůstane jen Surface jako fallback |
| `.agents/skills/papayai-brany/SKILL.md:16-23` | tabulka bran, jmenuje `shoda.js` a `kompozice.js` | doplnit `liquid-zapnuti`, odebrat větve |
| `docs/16-backlog.md:981-988` | tabulka bran, jmenuje `shoda.js --skeu` a `skeu-test.js` | bez `shoda-skeu` a `skeu` |
| `docs/16-backlog.md:92-103` | počty obrazovek a `plochy` | bez změny, jde o data |
| `docs/20-upgrade.md:37-44`, `64-87` | `shoda.js` jako povinná brána | platí dál |

### 3.4 Kód, který přenese změnu

| Místo | Dnes, 2. říjnu 2026 | Co s tím |
| --- | --- | --- |
| `preview/app.js:2301-2327` | `nastavRezimy()`, `document.body.classList.remove('skin-den', 'skin-noc', 'liquid')` na 2306, jedna kůže podle `n.skin` nebo systému na 2307-2312, `liquid` podle `n.liquid` na 2327 | **hotovo**, `plochy` se nepřidává |
| `preview/data.js:630` | `ZARIZENI_KLICE = ['skin', 'plochy', 'liquid', 'uvidel']` | `plochy` ve výčtu zůstal, ale jako legacy; viz níže |
| `preview/data.js:6318` | `db.nastaveni.plochy = false` po migraci | drží, legacy stav nesmí kůži řídit |
| `preview/moduly/50-system.js:568-571` | `plochy` jako "Legacy stav plochy bez aktualniho ovladace" | drží, to je dnešní zápis |
| `preview/data.js:255` | `liquid: true` | **hotovo**, `liquid` je výchozí |
| `preview/screens/13-nastaveni.html:725` | přepínač `data-klic="liquid"`, popisek "Liquid Glass" v `preview/moduly/50-system.js:1360` | **hotovo**, je to jediný živý přepínač vzhledu |
| `preview/neu.css:37-51` | tokeny `--sk-*`, `--neu-radius-*` | do větve |
| `preview/neu.css:151-152` | `body:is(.skin-den,.skin-noc) .screen { background:#d5dbe2 }` | do větve, selektor se přejmenoval |
| `preview/etalon.css:1188-1191` | `body:not(.liquid)` vypíná plné plochy | bez změny, fallback |
| `preview/liquid-vrstva.css` | živá vrstva skla, jediný nosič v repu, viz `:12` | zůstává funkční vrstvou, ne základem celé aplikace |
| `preview/design-system.css` | LG slovník plus blok `--mat-*` v `:82-124` | **hotovo**, slovník má obě vrstvy |

Sloupec "Dnes" v této tabulce je přepsaný 2. říjnu 2026. Tabulka vznikla
28. září 2026 a její tři řádky o `plochy` v `preview/app.js:2280-2302`,
`preview/neu.css:47` a `preview/etalon.css:1165-1170` popisovaly selektory,
které v repu dnes nejsou. Řádek o `data.js:633` byl opravený na `data.js:630`,
řádek o `neu.css:40-55` na `neu.css:37-51`.

Jedna věta v této tabulce už 28. září 2026 neplatila a dnes neplatí dál:
`preview/liquid-vrstva.css` má "stát se základem". Základ je
neumorfní podklad `preview/neu.css:151-152` a standardní materiály
`--mat-*` v obsahu; sklo je funkční vrstva na ovládání a navigaci, což
říká i hlavička samotného souboru `preview/design-system.css:1-8`.

## 4. Seznam změn po souborech, jen doktrina

Tabulka pro písaře. Každý řádek je jeden commit, žádný řádek nemění kód.

| Soubor | Akce | Rozsah |
| --- | --- | --- |
| `docs/rebuild/decisions.md` | přidat nové rozhodnutí, D12 přesunout do historie | za `:153`, starý text D12 zůstane dočasně jen jako reference |
| `docs/rebuild/decisions.md` | smazat oddíl "Oprava implementace D12" | `:140-153` |
| `docs/03-design.md` | přepsat banner na řádku 1 | 1 řádek, 2 věty |
| `docs/03-design.md` | doplnit do tabulky `:34-52` jeden řádek, že se skeu vrátilo a zase odchází | 1 řádek tabulky |
| `docs/apple-design.md` | přepsat zdroj na HIG | `:1-11` |
| `docs/apple-design.md` | smazat tabulku odchylek nebo ji přepsat na výslovné výjimky | `:40-50`, 7 řádků |
| `docs/apple-design.md` | přepsat řádek 62 měřitelného kontraktu | 1 řádek |
| `docs/material.md` | přidat banner, že jde o větev | 1 řádek nahoře |
| `docs/rebuild/neumorphism-review.md` | přidat banner, že jde o větev | 1 řádek nahoře |
| `AGENTS.md` | přepsat tři řádky o vizuálním jazyce | `:43-45` |
| `README.md` | přepsat větu o historických návrzích | `:7` |
| `.agents/skills/apple-hig/SKILL.md` | přidat oddíl "Principy" s 34 citacemi z oddílu 1.1 až 1.3 | nový oddíl za `:22` |
| `.agents/skills/apple-hig/SKILL.md` | přepsat vazbu na repozitář | `:176-187` |
| `.agents/skills/apple-hig/SKILL.md` | doplnit řádek historie | tabulka `:188-195` |
| `.agents/skills/papayai-kuze-surface/SKILL.md` | přepsat "Aktuální stav vzhledu" | `:10-16` |
| `.agents/skills/papayai-brany/SKILL.md` | srovnat tabulky bran | `:13-27` |
| `docs/16-backlog.md` | srovnat tabulku bran | `:981-988` |
| `docs/20-upgrade.md` | srovnat výčet bran | `:37-44` |

## 5. Brány, které kódují starou doktrínu

Zdroj seznamu je `prime/brany.js:67-170`. Klíč, soubor, pravidlo a co
z něj má být. **Tyto soubory se v tomto plánu neupravují.**

| Klíč | Soubor a řádek | Pravidlo, které dnes kóduje starou doktrínu | Co z něj má být |
| --- | --- | --- | --- |
| `elevace` | `preview/elevace.js:282` | `STROP_MIMO = 11`, počet různých stínových receptů mimo žebřík. Dnes drží dvanáct regresí, z toho většina z `neu.css` | Dráha pro obsahovou vrstvu, přeměřená na standardních materiálech. Cíl nula, rohatka dole |
| `elevace` | `preview/elevace.js:330` | `STROP_MIMO_SKEU = 2`, strop mimo žebřík pro `body.plochy` | Na `main` zrušit, dráha `body.plochy` neexistuje. Zůstane ve větvi |
| `elevace` | `preview/elevace.js:372` | `STROP_MIMO_SKLO_APPKA = 13`, strop pro druhou kůži | Přejmenovat na `STROP_MIMO_LG`, dráha skla jako základu, číslo přeměřit |
| `elevace` | `preview/elevace.js:186-189` | `zebrik.sk2sked` a `zebrik.skvhrana` jsou dva žebříky, jeden pro každou kůži | Jeden žebřík pro standardní materiály, `--sk-*` zůstane ve větvi |
| `elevace` | `preview/elevace.js:703-704` | `console, Den` a `console, Noc` se měří proti `ELEVACE_SKEU` | Měřit proti `ELEVACE` a proti `ELEVACE_LG`, obě dráhy zůstanou |
| `shoda-skeu` | `prime/brany.js:133-134` | `shoda.js --prisne --skeu`, přísná shoda skeuomorfní kresby | Klíč z `main` odebrat, spustit na větvi |
| `skeu` | `prime/brany.js:135` | `skeu-test.js`, "skeuomorfní geometrie a stavy", 302 řádků, 4 šířky, 2 kůže | Klíč z `main` odebrat, spustit na větvi |
| neu bez klíče | `preview/neu-nasucho.js:1-4` | 591 řádků, `ELEVACE_CONSOLE`, přesné 3D recepty, patnáct cílů | Na `main` nahradit standardními materiály, na větvi nechat |
| `shoda` | `preview/shoda.js:1-32` | "skončila do 20. srpna 2026", hlavička mluví o rozkladu skeuometrie | Hlavičku přepsat, měření samotné platí dál a je jedno |
| `kompozice` | `preview/kompozice.js:397` | pravidlo 9 `stín`, "nejvýš 5 receptů ze žebříku elevace" | Zůstává, ale proti jednomu žebříku místo dvou |
| `kompozice` | `preview/kompozice.js:395` | pravidlo 7 `hustota`, pásmo 12 až 55 procent okna | Apple k tomu nic neříká, **HIG to neřeší**. Nechat, není to materiálová otázka |
| `kompozice` | `preview/kompozice.js:396` | pravidlo 8 `rádius`, "nejvýš 3 rádiusy" | Apple rádius neudává, `.agents/skills/apple-hig/SKILL.md:140-142` to potvrzuje. Nechat |
| `kompozice` | `preview/kompozice.js:381` | pravidlo 2 `žebřík`, nula mezer mimo 8/16/24/40/48/72 | Nechat, je to rytmus, ne materiál |
| `mezery` | `preview/mezery.js:1-32` | svislé díry, vodorovné využití, přetečení proti zapsanému snímku | Nechat, materiál nehraje roli |
| `liquid-zapnuti` | `prime/brany.js:113-114` | klikne na přepínač skla a ověří, že se změní podklad a rozostření docku | Přepsat na "sklo je základ", brána má ověřit, že sklo je na všech plochách, kde ho HIG dovoluje, a **nikde jinde** |
| `liquid-zapnuti` | `preview/liquid-zapnuti.cjs:1-20` | hlavička výslovně odkazuje na D12 a na opravu `body.plochy` | Přepsat hlavičku, smysl brány zůstane |
| `premium` | `prime/brany.js` chybí, `preview/premium-nasucho.js:1-2,110-117` | "Global premium UI contract", kontroluje jen geometrii a vybranou položku docku | Rozšířit na `Materials`, ne na `Premium`. Jméno dnes kóduje cizí doktrínu |
| `vzhled` | `prime/brany.js:138` | `vzhled-test.js`, preference vzhledu | Nechat, na kůži nezáleží |
| `stul` | `prime/brany.js:164-165` | `stul.js`, nula rozdílů povrchu telefon proti stolu | Nechat, platí dál a je to Appleho `Preserve a person's context` |

Dvě brány, které v `prime/brany.js` nejsou a při změně vzniknou:

| Nový klíč | Co má tvrdit |
| --- | --- |
| `hierarchy` | Na každé obrazovce je nejvýš jeden vizuálně nejvýše položený prvek a všechno ostatní je na standardním materiálu. Nahradí zrušený rozpočet vystoupené plochy z `preview/elevace.js:8-23` |
| `layer` | Sklo je jen na ovládání a navigaci. Obsahová vrstva sklo nemá. Doslovná citace z materials, viz oddíl 2.2 |

## 6. Ordered implementation steps

Každý krok je samostatně nasaditelný a po každém jsou všechny brány
zelené. Krok neznamená commit, znamená jednu dodávku.

**Krok 1. Zapsat rozhodnutí.** Nové číslo v `docs/rebuild/decisions.md`,
D12 jde do historie. Kód se nemění, všechny brány zůstávají zelené, protože
se nezměnilo nic, co by se měřilo. Zde se to hádá.

**Krok 2. Přepsat doktrinní dokumenty.** `docs/03-design.md:1`,
`docs/apple-design.md:1-11` a `:40-50`, `AGENTS.md:43-45`, `README.md:7`.
Zase jen text. Brány zelené, protože `python3 preview/fikce.py` jde přes
`docs` a text je bez vymyšlených záznamů.

**Krok 3. Skill `apple-hig` dostane principy.** Přidat oddíl s 34 citacemi
z oddílu 1, opravit vazbu na repozitář
(`.agents/skills/apple-hig/SKILL.md:176-187`). Skill je jen text, brány
green.

**Krok 4. Přesunout větev.** `preview/neu.css`, `preview/skeu-test.js`,
`preview/neu-nasucho.js` a `docs/material.md` na větev. `main` zůstane
zelený, protože na něm ještě běží `body.plochy`.

**Stav kroku 4, 2. říjnu 2026:** poslední věta neplatí, tělo už `body.plochy`
`není a kaskáda stojí na `body:is(.skin-den,.skin-noc)`. Soubory na větev
neodešly, všechny čtyři jsou na `main` dál. Kroky 4 a 5 se proto dnes
překrývají: to, co krok 4 popisoval jako "důvod, proč můžeme přesunout",
už v repu není.

**Krok 5. Obrátit výchozí kůži v kódu.** `preview/app.js:2280-2302`: třída
`plochy` se přestane přidávat bezpodmínečně a začne se řídit nastavením.
`preview/data.js:633`: `plochy` se vrátí do `ZARIZENI_KLICE` jako volba.
`preview/screens/13-nastaveni.html:723-725`: Liquid Glass jako výchozí,
neumorfismus jako volitelná položka vedle. Jde o jeden commit, protože bez
`data.js` volba nepřežije restart a bez `app.js` třída nezapne. První
skutečný vizuální krok.

**Stav kroku 5, 2. říjnu 2026, hotovo, ale jinak, než krok popisoval.**
`preview/app.js:2306-2327` `plochy` nepřidává a `liquid` přidává podle
volby. `liquid: true` je výchozí v `preview/data.js:255`, takže sklo je
zapnuté. Rozdíl proti plánu je jediný a je podstatný: **neumorfismus se
nestal volitelnou položkou vedle skla.** Tělo nese vždy právě jednu kůži,
`skin-den` nebo `skin-noc` (`preview/app.js:2307-2312`), a `--mat-*` v
`preview/neu.css:160-176` znamená, že obsah nese standardní materiály.
Volba, která v UI zůstala, je jediná a jmenuje se Liquid Glass
(`preview/screens/13-nastaveni.html:725`).

V `preview/data.js:630` `plochy` ve `ZARIZENI_KLICE` zůstal, ale jako
legacy bez vlivu: `preview/data.js:6318` ho píše na `false` a
`preview/moduly/50-system.js:568-571` to píše výslovně.

**Krok 6. Přeměřit stropy.** `preview/elevace.js:282`, `:330`, `:372` a
`:186-189`. `STROP_MIMO_SKEU` zrušit. Tohle je jediný krok, který měří, a
proto jediný, který může být zelený jen po opakovaném běhu.

**Stav kroku 6, 2. říjnu 2026:** `STROP_MIMO_SKEU` se nezrušil, viz poznámku
v `2.5`. Zrušení ztratilo důvod, protože `body.plochy` už neexistuje, ale
`preview/elevace.js:191-192` skládá žebřík pod kůží a konstanta na `:330`
se měří dál. Zbývající tři hodnoty jsou čísla konstant a ta se nezměnila.

**Krok 7. Přepsat obsah přepínače.** `preview/liquid-zapnuti.cjs:1-20` a
`prime/brany.js:113-114`. Brána má ověřovat, že sklo je základ a že
neuteče do obsahové vrstvy. Teď ověřuje opačné, totiž že se dá vypnout.

**Stav kroku 7, 2. říjnu 2026, otevřené.** `prime/brany.js:130` popis
brány `liquid-zapnuti` stále říká "zivý přepínač Liquid Glass v Nastavení" a
"padne, když je přepínač kosmetický", tedy stále ověřuje, že se dá vypnout.
Zadání kroku ("sklo je základ") se ale nezměnilo a je dnes jinak, než bylo
28. září 2026: sklo je **volitelné a zároveň výchozí**, takže brána, která
požaduje, aby šlo vypnout, je pořád správná. Popisek brány byl jen
zkopírovaný ze staré situace.

**Krok 8. Rozdělit `shoda.js`.** `prime/brany.js:131-135`. Klíče
`shoda-skeu` a `skeu` odebrat z `main`, vložit do větve.

**Stav kroku 8, 2. říjnu 2026, nezačato.** Oba klíče na `main` jsou,
`prime/brany.js:152` `shoda-skeu` a `:154` `skeu`. Čísla řádků v kroku jsou
z 28. září 2026, dnes jsou o dvacet dále.

**Krok 9. Nová brána `hierarchy`.** Nahradí rozpočet vystoupené plochy,
který `preview/elevace.js:8-23` zrušil před návratem neumorfismu. Musí
mít rohatku, ne cíl, jinak padne na prvním běhu.

**Stav kroku 9, 2. říjnu 2026, nezačato a možná zbytečná.** Klíče
`hierarchy` v `prime/brany.js` nejsou. Místo něj vznikly čtyři jiné
Apple brány, `preview/apple-gate-hit.cjs`, `apple-gate-journey.cjs`,
`apple-gate-prominence.cjs` a `apple-gate-role.cjs`, plus `layer`
(`preview/apple-gate-layer.cjs`) a `material`
(`preview/apple-gate-material.cjs`). Jestliže je `hierarchy` ještě potřeba,
musí se nejdřív rozhodnout, jestli ho nenahrazuje `prominence` a `role`,
protože obě měří totéž jinou optikou.

**Krok 10. Nová brána `layer`.** Sklo jen na ovládání a navigaci, doslovná
citace z materials. Tahle brána je jediná, která bude vykonávat to, co D12
tvrdí už teď slovem a nikdo to neměřil.

**Stav kroku 10, 2. říjnu 2026, hotovo.** `preview/apple-gate-layer.cjs`,
17599 B, zapsaný v `prime/brany.js:176`. Zkoumáno 30. září 2026, viz hlavička
souboru.

**Krok 11. Přejmenovat `premium` na `hierarchy` kontrakt.** Nejdřív
`preview/premium-nasucho.js:1-2`, jeho jméno kóduje cizí doktrínu, a pak
brána samotná.

**Stav kroku 11, 2. říjnu 2026, nezačato.** `preview/premium-nasucho.js`
v repu je. Klíč `hierarchy` v `prime/brany.js` není, viz krok 9.

**Krok 12. Srovnat seznamy bran a backlog.** `docs/16-backlog.md:981-988`,
`docs/20-upgrade.md:37-44`, `.agents/skills/papayai-brany/SKILL.md:13-27`.

**Krok 13. Obal pro macOS.** `ios/Papayai/`, brány `ios` a `store` v
`prime/brany.js:160-163`. Nejdřív, protože má vlastní vizuální slovník.

## 7. Rizika a otevřené otázky

### 7.1 Co se ztrácí, když neumorfismus odejde na větev

Toto je ta část, kterou musí vlastník číst, než podepíše krok 1.

1. **`preview/neu.css`, 318 řádků.** Výchozí kůže dnešní aplikace.
2. **`docs/material.md`, 420 řádků.** Pět stupňů hmoty, ZEM, PLÁT, LIST,
   STUDNA, KLÁVESA. Jménovaný systém, ne souprava.
3. **Fyzická metafora z `docs/apple-design.md:47`.** "Klávesa se fyzicky
   zamačkává, nezmenšuje." Na `main` zůstane jen stiskový stav, bez
   hmatové představy, která je nosila.
4. **Řádky 46, 48 a 50 tabulky odchylek** v `docs/apple-design.md`,
   tedy tři hmatové role, gradient jako model plochy a rádius 12, 22, 32.
5. **Dvanáct měřicích měsíců zkušeností** s tím, jak se reliéf chová na
   telefonu, na stole, v Den a v Noc. Nepřepisuje se to, to se měří znovu.
6. **`docs/rebuild/neumorphism-review.md`, 142 řádků.** Výstup D11, a D11
   je jediné rozhodnutí, které popisuje práci v době, kdy byla aplikace
   v téhle podobě používaná.

Co se **neztrácí**: `docs/03-design.md:120-146` (telefon a stůl),
`docs/03-design.md:277-298` (stupnice mezer), `:93-108` (míry),
`preview/projdi.js` (dotyk 44), `preview/check.js` (kontrast 4,5:1),
`preview/stul.js` a `preview/shoda.js` (shoda zařízení), celý soubor
`preview/pohyb.js`. To všechno je nezávislé na materiálu a jde dál.

### 7.2 Číselné cíle, které nejsou

Žádný cílový poměr stínu, žádný počet stupňů hloubky, žádný rádius, žádný
kontrast reliéfu, žádný podíl skla. **HIG to neřeší** ve všech pěti
případech, ověřeno hledáním v pěti stažených JSON souborech. Kdo v kroku 6
potřebuje číslo, ať si ho změří sám, a zapíše, že je jeho.

### 7.3 Otevřené otázky pro vlastníka

1. **Sklo na webu, nebo sklo jen na iOS.** Apple píše o systémových
   materiálech. `preview/liquid-vrstva.css` je 278 řádků CSS, ne systém.
   Který zápis v `brany.js:113-114` má být platný pro Safari na macOS, pro
   Chrome na Linuxu a pro záložku v telefonu?
2. **`prefers-reduced-transparency`.** `docs/rebuild/decisions.md:137-138`
   to prohlásí za povinné a větev v kódu existuje. Apple na stránce
   materials mluví o "accessibility settings that reduce transparency" jako
   o nastavení platformy, ne jako o media query. Je repozitářní
   implementace v pořádku?
3. **Zrcadlový kontrast.** HIG materials říká, že u čiristého skla nad
   světlým podkladem patří 35procentní stmavává vrstva. Je `preview/neu.css`
   tlumený správně, až bude podkladem místo reliéfu prázdná plocha?
4. **Kolik času má D12 ještě platit.** Větev `feat/papayai-liquid-glass-rebuild`
   existuje od 7. září (`docs/rebuild/decisions.md:21-25`) a D12 ji od 27.
   září neguje. Která z nich se zavírá a která se otevírá?
5. **Jméno `plochy`.** `docs/rebuild/decisions.md:98-101` upozorňuje, že
   jméno je obrácené (`plochy` znamená "plocha bez skla", tedy vycvaklá).
   Jestli `plochy` přestane být základ, je to jméno konečně správně, nebo
   je špatně pořád?
6. **Space Grotesk.** `docs/apple-design.md:44` odmítá SF Pro z důvodu
   identity. Apple to neřeší, protože to není systémová otázka. Jde o
   věc, kterou Apple nemůže rozhodnout, a musí zůstat rozhodnutím
   vlastníka.
7. **`docs/apple-design.md` proti `docs/rebuild/decisions.md:107`.** První
   říká "zdroj reference je `awesome-design-md`", druhý říká "HIG je
   jediný zdroj, nikdo jiný". To je dnes rozpor v kořeni dokumentů, ne až
   po kroku 1.
8. **Kolik obrazovek.** 41 obrazovek (`preview/build.py`, `OBRAZOVKY`) a
   `docs/rebuild/decisions.md:46-50` mluví o 15. Jestli se při změně
   materiálu hýbe informační architektura, patří do kroku 1, ne do kroku 5.
