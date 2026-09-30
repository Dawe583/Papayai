# Plány podle Apple HIG

Tento adresář je jedenáct plánů, jeden na jednu sekci Apple Human Interface
Guidelines, plus tento přehled, který je spojuje. Nic jiného tu není a
`preview/` ani `supabase/` těchto plánů nesahá. Všechny plány jsou plány, ne
změny: žádný z nich nic neupravil, build neběžel a git se nehybal.

Proč adresář vznikl: vlastník rozhodl, že Papayai má stát na Appleho
pokynech a že výchozím materiálem bude Liquid Glass. Neumorfismus, dnes
výchozí kůže v `preview/neu.css` pod třídou `plochy`, odchází na vlastní
větev `neumorphism`. Jedenáct plánů má zjistit, co přesně se musí změnit,
aby to byla pravda, a ne přejmenování. Nejcennější část každého plánu nejsou
návrhy, ale naměřená čísla: většina jich vznikla v Playwrightu nad sestaveným
`index.html`, na šířkách 402 x 874, 1440 x 900 a 1920 x 900, v obou kůžích a
s oběma variantami povrchu. Čísla jsou z 28. září 2026 a jsou to čísla z
toho dne, ne odhad.

Index sepsán 28. září 2026. Zdroj citací je Appleho vlastní JSON, ne
vykreslené HTML, protože stránka HIG je JavaScript aplikace a její HTML je
prázdné:

```
https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<slug>.json
```

## Verdikt nad doktrínou

Tvrzení z `08-principles.md` platí. Plán říká, že Appleho model materiálu a
hierarchie neumorfický obsahovou vrstvu nepovoluje, a že slovo `neumorph` se
v HIG nevyskytuje vůbec.

Ověřeno nezávisle, znovu, na celé řadě a ne na pěti souborech. Ze seznamu
<https://developer.apple.com/tutorials/data/design/human-interface-guidelines.json>
bylo staženo všech 19 sekčních JSON souborů, 1,2 MB dohromady, a prohledáno
přímo:

- `neumorph`: 0 výskytů ve všech 19 souborech
- `skeuomorph`: 0 výskytů ve všech 19 souborech
- `emboss`: 1 výskyt, a to v `app-icons.json`, kde jde o visionOS ikonu
  vrstvenou do reliéfu, ne o pravidlo pro obsahovou vrstvu
- `relief`: 0 výskytů
- `raised`: 2 výskyty, oba v `color.json`, a oba v odkazu na AppKit třídu
  `NSColor.shadowColor`, ne v HIG pravidle

Tvrzení tedy platí a je dokonce užší, než jak ho plán formuloval. HIG se
neumorfismu nevěnuje. To není souhlas ani nesouhlas, je to nepřítomnost, a
s ní se počítá.

Rozsud stojí na dvou citacích, obě ověřené proti staženému JSON. První je
oddíl Simplicity,
<https://developer.apple.com/design/human-interface-guidelines/design-principles#Simplicity>:

> "Establish hierarchy. When form and function are readily apparent, people
> know how to reach a desired outcome. Prioritize recognizable controls and a
> consistent structure that helps people understand where they are and what
> comes next."

Druhá je výčet standardních materiálů,
<https://developer.apple.com/design/human-interface-guidelines/materials#iOS-iPadOS>.
V originále stojí mezi "standard materials" a "ultra-thin" U+2014 EM DASH;
podle skillu `papayai-pomlcky` je tady nahrazen U+002D HYPHEN-MINUS. Jinak je
věta doslovná:

> "In addition to Liquid Glass, iOS and iPadOS continue to provide four
> standard materials - ultra-thin, thin, regular (default), and thick - which
> you can use in the content layer to help create visual distinction."

Tady je konstrukce, ne vkus. Obsahová vrstva je podle Appleho definice
konečný seznam čtyř pojmenovaných materiálů. Kdyby Apple chtěl
vypočitatelnost, musel by být neumorfní materiál pojmenovaný a mít
tloušťku, jako mají ty čtyři. A tam, kde hierarchii v Appleho modelu nese
materiál, nese ji i věta o popředí a pozadí z téže stránky materials:

> "Materials help visually separate foreground elements, such as text and
> controls, from background elements, such as content and solid colors. By
> allowing color to pass through from background to foreground, a material
> establishes visual hierarchy to help people more easily retain a sense of
> place."

Neumorfismus dělá hierarchii světlem, má jeden globální zdroj světla a ten
vypovídá jednu věc: tato plocha je vyvýšená. Z toho neplyne, jestli je tlačítko,
pole, karta, nadpis nebo oddělovač. Reliéf v neumorfismu vypovídá o
geometrii, ne o funkci, a `form and function are readily apparent` by při
něm nebyla pravdivá.

Rozsud není úplný bez druhé strany. `08-principles.md` oddíl 2.4 vyjmenovává
zásady, kterými neumorfismus *prochází*: `Build on what people know`,
`Keep visuals and interactions consistent` a `Preserve a person's context`.
Neumorfismus tedy není protiprincip. Je princip, který nese jinou informaci,
než tu, kterou potřebuje hierarchie.

## Tabulka jedenácti dokumentů

Počet kroků je počet položek v číslovaném seznamu, který plán sám nabízí.
Každý z nich je jedna dodávka s vlastní bránou, ne commit.

| Soubor | Oddíl HIG | Nejdůležitější nález | Kroky |
| --- | --- | --- | --- |
| `01-materials.md` | `materials` | Sklo jako materiál celé aplikace neexistuje. Naměřeno 67 vykreslených skleněných prvků přes 42 obrazovek, z toho 29 obrazovek má sklo přesně na jednom místě, a to na liště. Tři obrazovky (`s-uvod`, `s-zapis`, `s-prihlaseni`) nemají sklo nikde. Obsahová vrstva má 381 prvků a z nich 0 s `backdrop-filter` | 20 |
| `02-layout.md` | `layout` | Sloupec obsahu není ani omezený, ani vystředěný. Na 1920 má 1576 bodů, což je 3,55krát `--mera-deska`; na 2560 má 2216. Okraje jsou pořád 40 a 40, takže sloupec neroste do středu, roste doprava | 10 |
| `03-typography.md` | `typography` a `accessibility#Vision` | Z 506 deklarací `font-size` v `preview/` je 359 přes `var()` nebo `inherit` a 147 v pixelech, z toho 14 v `pt` v `preview/print.css`. Jediná mimo tokeny v `rem` je `1.75rem` v `preview/knihovna.css:4518`. Proto se při 200 procentech na Přehledu na stole nezmění 46 procent textu, 29 prvků přeteče a `.stage` je tichě usekne | 10 |
| `04-color.md` | `color`, `materials#Standard-materials` a `accessibility#Vision` | Šest z osmnácti stavových dvojic je pod 4,5:1, nejhůř `--varovani` na `--neu-bg` 1,46:1. Druhé měření na pixelech, 2 631 prvků, našlo 5 nálezů pod 4,5:1 a žádný pod 3:1 | 8 |
| `05-accessibility.md` | `accessibility`, `materials#Liquid-Glass` a `color#Liquid-Glass-color` | Kontrast nad sklem se vůbec neměří. Naměřených 14,92:1 platí pro prázdnou appku; jakmile pod dockem leží obsah, podklad se mění a hodnota s ním, aniž by se v CSS změnilo jediné číslo | 13 |
| `06-components.md` | `components` | Z 64 posuzovaných položek je 30 shodných, 13 nesouladných, 17 neprokázaných a 4 mimo HIG. Podíl neprokázaných je výsledek, ne omluva: dnes v repu není jediná brána, která by počítala počet výrazných tlačítek na obrazovce nebo názvy sloupců tabulky | 14 |
| `07-inputs.md` | `inputs` a `text-fields` | Reprodukovaná XSS. Znak `<img src=/x onerror=...>` vložený přes `'Search intent for ' + wz.slovo` vytvořil v DOM element `img` a spouštěč se spustil, `window.__XSS` bylo rovno 1 po 600 ms. `vercel.json` nemá `Content-Security-Policy` | 16 |
| `08-principles.md` | `design-principles`, `foundations`, `getting-started` | Neumorfismus není v rozporu s jednou větou HIG, kterou D12 cituje, ale s modelem, v němž vrstvy rozlišuje materiál. D12 přijímá jedno pravidlo a zanedbá model, ze kterého to pravidlo vyrůstá | 13 |
| `09-patterns.md` | `patterns` (25 stran), `components` (64 stránky) a `foundations` | Souhrn verdiktů: 34 vzorců přijmout, 15 přiznat a 4 přeskočit jako neplatné pro tento produkt. Nejvážnější mezera je Undo: `smazZakazku()` nemá co vracet | 14 |
| `10-technologies.md` | `technologies` a `designing-for-ios` | Z 25 technologií je na webu 13 nevyjádřitelných, 5 přibližitelných a jen 7 vyjádřitelných. Web si z Apple smí vzít tvar pravidla, tři měřená čísla (1024x1024, 4,5:1, 44x44) a dvě zákazy, a to je podle tohoto plánu maximum | 8 |
| `11-remaining-sections.md` | `app-icons`, `branding` a čtyři oddíly, které neplatí | SHA-256 všech jedenácti položek v `Contents.json` dává jen osm různých hodnot, tedy ručně zmenšená sada místo jednoho vektoru. Deset mac souborů je předem vymaskovaných, průhledných je 35,42 procenta plátna, takže systém nemá čím vystřihnout rohy a nemá podklad pro odlesk | nemá číslovaný seznam |

Poslední řádek není vynechaný údaj. `11-remaining-sections.md` je plán
nálezu, ne plán dodávky: místo kroků má v každém oddílu tabulku "Nálezy" a
seznam změn po souborech. Ostatních deset plánů dodávkový seznam má.

## Průřezové blokátory

Toto jsou nálezy, které se opakují napříč plány nebo které brání začít. U
každého je dokument a oddíl.

1. **Sklo na skle.** 37 prvků `.q-ucet-nabidka` leží uvnitř `.dock` a obojí
   má `backdrop-filter`. Jeden na každé obrazovce, která má lištu. Na
   402 x 874 je takových prvků nula, problém je tedy jen na stole, ale v
   plném rozsahu. Výjimka v `preview/liquid-vrstva.css:157-165` vyjmenovává
   jen `.console-toolbar` a `.crm-toolbar`. `01-materials.md` oddíl 2.9,
   seznam rozporů 2.14 bod 9.
2. **Sloupec není omezený ani vystředěný.** 1576 bodů na 1920, 2216 na
   2560, okraje 40 a 40 na obou. Jediné pravidlo, které sloupec omezuje,
   platí jen pro obrazovky bez lišty. Následek je už zapsaný v repu:
   `preview/mezery.js:19` píše, že GitHub na 1920 končí na 58,1 procenta
   šířky plochy. `02-layout.md` oddíl 3.1, měření 1.1 a 1.2.
3. **Stavové barvy pod laťkou.** Šest z osmnácti stavových dvojic pod 4,5:1.
   Nejhorší je `--varovani` na `--neu-bg`, 1,46:1, těsně za ním `--uspech`
   1,57:1. Jediné skutečné podkročení v měření na pixelech je 1,26:1 na
   tlačítku akce přejetí na obrazovce Sliby v temné kůži. `04-color.md` oddíl
   2.4 a 2.5, `05-accessibility.md` oddíl 3.5.
4. **Dotykové cíle pod 44.** Z 111 unikátních tříd interaktivních prvků je 11
   pod 44 x 44 a 8 z toho pod 28 x 28. V katalogu součástek je pod 28 x 28
   ještě 14 dalších tříd. Tvrzení v `docs/apple-design.md:21-22`, že každý
   dotykový cíl má nejméně 44 x 44 bodů, neplatí pro 11 z 111.
   `05-accessibility.md` oddíl 3.7. Druhá laťka Apple, minimum 28 x 28, se
   v repu neměří nikde.
5. **Chybí měření kontrastu nad sklem.** `preview/vzhled-test.js:111-117` měří
   vlastnosti skla v prázdné appce, ne poměr textu na skle. Dnešních
   14,92:1 je pravda pro prázdnou obrazovku a nepravda pro obrazovku s
   obsahem. `05-accessibility.md` oddíl 3.4a, nález a krok 10. Týž
   problém znovu jako riziko 5 v `01-materials.md` oddíl 7.1: po přepojení
   textu se barva podkladu změní a `preview/check.js` to změří, ale ne pro
   `body.liquid`, protože dnes běží v `VZHLEDY` bez skla.
6. **`user-scalable=no` proti bráně `accessibility`.** Viewport v kořenovém
   `index.html` má `maximum-scale=1` a `user-scalable=no`, a
   `preview/accessibility-nasucho.cjs:30` to má zapsané jako povinnost
   (`assert.match`). Brána tak kóduje opak toho, co Apple píše. Zároveň
   stojí v rozporu se zámkem převracení, který je s Apple v pořádku. Jde o
   rozpor dvou autorit v repu, ne o chybu, kterou se dá opravit přepnutím.
   `05-accessibility.md` oddíl 3.8 a otevřená otázka 7.2 bod 1, krok 12;
   `10-technologies.md` krok 6 a otevřená otázka 5.
7. **Reprodukovaná XSS.** Viz řádek 7 tabulky výše. `07-inputs.md` oddíl
   2.3 a 3.4, nálezy D1 až D6. K tomu osm definic `esc()` v osmi modulech,
   z nichž každá nechává `'`, a osm míst, kde URL z dat jde do `href` nebo
   `window.open` bez allowlistu schématu, takže `href="javascript:..."`
   projde. `zvenkuOdkaz()` s allowlistem existuje a volá se jen pro archiv
   zvenčí.
8. **Neumorfismus má měřidlo, které bylo zrušeno.** Dne 20. srpna 2026 zanikl
   rozpočet vystoupené plochy, protože plochý systém nemá žádnou vystoupenou
   plochu, a nahradily ho dvojice `ELEVACE` a `SHODA`. O rok později se
   neumorfismus vrátil jako výchozí kůže. Výchozí kůže tedy má zpět vystoupenou
   plochu a brána, která by ji měřila, byla zrušena jako zbytečná.
   `08-principles.md` oddíl 2.5. Navíc `docs/rebuild/decisions.md:71-74`
   výslovně vyjímá celou hloubku neumorfismu ze žebříku `ELEVACE_SKLO`, takže
   třetina měřidelka ho z definice nevidí.
9. **Tři věci, které nejsou v HIG, ale jsou v repu zapsané jako pravidlo.**
   `--lg-glass-border` a bílý lesk na hraně skla jsou v repu dvakrát
   zapsané, jednou v `preview/design-system.css` a jednou v
   `preview/etalon.css:706-709`, a ani jedno ani druhé Apple nevydává.
   Totéž platí pro rozostření skla, krytí výplně a žebřík stínů.
   `01-materials.md` oddíl 0.3 a otevřená otázka 7.2 bod 4. Zaoblení je
   zvlášť: HIG neuvádí jedno číslo pro `border-radius`, ale `--r-l` je v repu
   deklarováno čtyřikrát (16, 26, 14 a 28 px) a v runtime vyhrává 28.
   `01-materials.md` oddíl 0.4.
10. **Chybějící laťka pro 200 procent.** Z 506 deklarací `font-size` v
    `preview/` je 359 přes `var()` nebo `inherit` a 147 v pixelech, z toho 14
    v `pt` v `preview/print.css`. Jediná deklarace v `rem` mimo tokeny je
    `1.75rem` v `preview/knihovna.css:4518` a žádná není v `em`. Tedy 46
    procent textu na Přehledu se zvětšením nepohne.
    `03-typography.md` oddíl 2.10 a 2.11.
11. **Dva velké soubory CSS nemají žádný preference dotaz.**
    `preview/app.css` a `preview/pohyb.css` nemají šířku, průhlednost,
    kontrast ani vynucené barvy. V `pohyb.css` je přitom 51 `@keyframes` a
    64 zápisů `animation:`, tedy největší zásoba pohybu v repu, a ani jeden
    nemá vlastní odpověď na `prefers-reduced-motion`. Dnes to překrývá plášť
    v `preview/surface.css:342-346`, ale jen pro `body.plochy`.
    `05-accessibility.md` oddíl 3.1.
12. **Skok 24 bodů na hranici 1280, který žádná brána nevidí.** Na 1279 je
    lišta 0 az 240, na 1280 je 0 az 264 a plocha dostane padding 40 místo
    24, takže okno širší o jeden bod posune celý obsah o 40 bodů doprava.
    `preview/stul.js:339` měří 1024, 1194, 1280, 1440 a 1920, takže hranice
    1279/1280 je mezi dvěma z pěti šířek, které brána bere. To je mezera v
    měření, ne chyba měření. `02-layout.md` oddíl 3.5.
13. **Stupnice, které Apple neřeší a Papayai má rozbité.** Při měření na 1440
    přes 41 pohledů vychází 43 různých hodnot paddingu, marginu a gapu v
    bodech, z nichž na zapsaném žebříku leží jen 6. Rádiusů je 21 různých
    hodnot. `02-layout.md` oddíl 1.5 a 1.6, seznam 3.9.
14. **Jediné tvrzení v repu, které je prokazatelně nepravdivé.** Fragment v
    `preview/screens/13-nastaveni.html:1196` tvrdí `22 screens`, registrace
    má 41. `09-patterns.md` krok 1.
15. **Rozpor v kořeni dokumentů.** `docs/apple-design.md:3-5` říká, že zdroj
    reference je `awesome-design-md`, `docs/rebuild/decisions.md:106-107` říká,
    že HIG je jediný zdroj. To je rozpor, který existuje dnes, ne až po
    prvním kroku. `08-principles.md` otevřená otázka 7.3 bod 7,
    `05-accessibility.md` otevřená otázka 7.2 bod 6.
16. **Neumorfie má vlastní bránu, která po přestavbě neměří nic.**
    `preview/skeu-test.js` má 302 řádků a `docs/material.md` 420 řádků a
    obojí měří věc, která po kroku 19 v `01-materials.md` nebude existovat.
    Mezi krokem 10 a krokem 19 je mezera, kde `node prime/brany.js` neumí.
    `01-materials.md` oddíl 7.1 bod 4.

## Doporučené pořadí práce

Tři fáze. Rozdělení není podle velikosti změny, ale podle toho, kdo musí
odpovědět.

### Stav 28. září 2026, co z těchto tří fází je hotovo

Tento blok je tady proto, že patří k seznamu fází níže a nesmí je
přerušovat. Je to stav, ne plán: plány se nemění, jen se k nim přidá
poznámka, co z nich už leží ve stromě. Zapsáno 28. září 2026 proti commitu
`0e30b29`. **Čísla jsou přepsaná z commitů, které je změřily;
`python3 preview/build.py` ani manifest bran za tento zápis neběhely.**

**Fáze A. Z 12 rozhodnutí vlastníka není zapsané ani jedno.**
`docs/rebuild/decisions.md` má 12 čísel D a poslední je D12 z 27. září 2026,
D13 neexistuje. Jedno z nich, uvolnění `user-scalable=no`, se přesto v repu
udělalo, viz fáze C níže, a bez zapsaného rozhodnutí. To je lidský krok,
ne práce agenta.

**Fáze B. Ze 16 položek je 14 hotových, 1 zčásti a 1 nezačatá.**

| Č. | Položka | Stav | Kde to dnes je |
| --- | --- | --- | --- |
| 1 | XSS, kroky 1 až 4 | zčásti, změřeno v prohlížeči | `preview/app.js:131`, `:1440`, `:1539`; hlídka schématu ve dvou modulech |
| 2 | podkročení kontrastu 1,26:1 | hotovo | `preview/knihovna.css:4798` a `:4799` |
| 3 | `--lg-text-tertiary` pod 3:1 | hotovo | `preview/design-system.css:39` a `:141` |
| 4 | odznak pod Apple laťkou | hotovo | `preview/console.css:236` |
| 5 | mrtvý kód pod laťkou | hotovo, pravidlo smazáno | `preview/etalon.css:5089` |
| 6 | tvarový nosič na ose | hotovo | `preview/knihovna.css:2350`, `:4895`, `:4896` |
| 7 | slovní nosič u vlastního řádku | hotovo | `preview/moduly/73-pripojeni.js:300` |
| 8 | přístupný název druhu termínu | hotovo | `preview/moduly/70-terminy.js:718` a `:783` |
| 9 | vynucené barvy na skle | hotovo, jen staticky | `preview/liquid-vrstva.css:285` |
| 10 | tři lživé citace | hotovo | `preview/knihovna.css:1651`, `.agents/skills/apple-hig/SKILL.md:141` a `:183` |
| 11 | segment malý na 44 bodů | hotovo, otevřená věc | `preview/knihovna.css:4646` a `:4660` |
| 12 | clear a zrušovací tlačítko | nezačato, dvě různé věci | viz poznámka pod tabulkou |
| 13 | viditelné popisky | hotovo | `preview/screens/35-knihovna.html:1317`, `preview/screens/13-nastaveni.html:446` |
| 14 | prázdné stavy dostanou akci | hotovo na třech obrazovkách | `preview/screens/09-kasa.html:983`, `preview/screens/26-radar.html:1217`, `preview/moduly/90-radar.js:1201` |
| 15 | `Lock on open` a `At the device` | hotovo, jinak než je napsáno | `preview/screens/13-nastaveni.html:728` a `:730` |
| 16 | laťka 11 bodů v bráně | hotovo, měření | `preview/vzhled-test.js:29` |

Čísla `soubor:řádek` v seznamech níže jsou původní, ze dne 28. září ráno.
Po dnešních úpravách jsou v osmi souborech posunutá a opravené jsou tady,
ne v plánech, aby se v seznamu fází nic nepřesouvalo:
`preview/console.css:231` je dnes `:236`, `preview/knihovna.css:4747` je
dnes `:4798`, `preview/knihovna.css:2336`-`:2337` je `:2350` a
`preview/knihovna.css:4844`-`:4845` je `:4895`-`:4896`,
`preview/knihovna.css:4633` je `:4646`, `preview/etalon.css:5094` je
smazané pravidlo, jehož poznámka je na `:5089`, `preview/app.js:1421`-`:1426`
je `:1440`, `preview/moduly/70-terminy.js:765`-`:766` je `:783` a
`preview/moduly/73-pripojeni.js:295` je `:300`. Blok
`forced-colors` v `preview/liquid-vrstva.css` měl být pod řádkem 227 a je
na `:285`. `preview/knihovna.css:1651` sedí, ten soubor v tomhle místě
nerostl.

**Co to u jednotlivých položek znamená, aby to nebylo čteno jako hotové:**

1. XSS: kroky 1 až 3 jsou hotové a změřené v prohlížeči nad sestaveným
   artefaktem, ne jen nad zdrojem. Krok 4 je udělaný ve dvou modulech z
   osmi a zbytek není. Navíc většina volajících `vyber()` posílá dál
   vlastní `esc()`, takže jméno s `&` se v seznamu ukáže jako `&amp;`.
   Bezpečné to je, vidět to není.
3. Token: to je ta změna, kterou má podle autora zachytit brána
   `liquid-zapnuti`. Ta v této vlně neběžela, takže "hotovo" znamená
   "opraveno a neproti měření", ne "prošlo".
9. Vynucené barvy: zapsáno staticky, v prohlížeči to nikdo neměřil. Je to
   také rozhodnutí repu, ne citace z Apple, a tak to i zůstává.
11. Segment: `.q-segmenty` má `overflow: hidden`, takže svislou část cíle
   dotyku ořízne hrana skupiny. Jestli má být cíl opravdu 44 bodů vysoký,
   musí se to rozhodnout na `.q-segmenty`, ne na pravidle segmentu.
12. Tato položka jsou dvě různé věci a stojí různě. Hledací pole je
   `<input type="search">` bez vlastního ovládání na zrušení
   (`preview/screens/35-knihovna.html:578`), to nezačalo. Zrušovací
   tlačítko v dialogu v repu už je, `preview/app.js:1510`, a tato vlna do
   něj nesáhla, takže se nezaznamenává jako nově hotové.
14. Kandidátů byly čtyři, vyhrály tři. U prázdného ponku na Zakázkách se
   tlačítko vrátilo, protože akce `New job` je na téhle obrazovce už
   dvakrát a třetí kopie způsobila dvě regrese v bráně `kompozice`.
15. Přejmenován byl **jeden** přepínač, `Lock on open` na
   `Cover the app at every open`. `At the device` přepínač nebyl, byl to
   název účtu, a ten byl odstraněn, ne přejmenován: prázdný stav nese
   `Signed in` nebo `Not signed in` a podobizna zůstává bez písmena.
16. Laťka je kontrola v `preview/vzhled-test.js`, spouští se na úvodu,
   na přehledu na stole a v knihovně. Měří viditelný uzel s vlastním
   obsahem, takže prázdný uzel velikost písma nemá.

**Jedna věc, kterou tahle vlna v repu zrušila, a musí to být známé,
protože je zapsaná opačně.** `06-components.md:828` píše, že pravidlo 8
brány `kompozice` počítá `pilulka` jako jednu hodnotu, a řádku "Zůstává".
Dnes to neplatí. Jméno rádiusu se odvozuje z hodnoty v bodech
(`preview/kompozice.js:892`), takže jeden pixel už nese jedno jméno a ne
dvě, a laťka pravidla 8 zůstává `<= 3 rádiusy` (`preview/kompozice.js:401`),
ale kruh a procento se do ní nepočítají a vypisují se zvlášť. Rohatka
byla přeměřena dokumentovaným postupem a přepsána; kontrolní průchod přes
obě pravidla na téže geometrii vysvětlil 123 slotů ze 123 a nula
zůstala nevysvětlená.

**Fáze C. Rozpracovaná, nedokončená, nic nepotvrzeno.** V pracovním stromu
leží nesdělené změny v `preview/build.py`, `preview/app.css`,
`preview/console.css`, `preview/design-system.css`, `preview/etalon.css`,
`preview/liquid-vrstva.css`, `preview/neu.css`,
`preview/accessibility-nasucho.cjs` a `preview/vzhled-test.js`. Z toho, co jde
přečíst, jsou to položky 2, 3, 7, 8, 9 a 16: omezený a vystředěný sloupec,
jediná šířka lišty, obsahová vrstva na `--mat-*` se sklem jako funkční vrstvou,
přepis žebříku typografie na hodnoty z tabulky Apple Dynamic Type a uvolnění
zámku škálování. **Seznam je snímek okamžiku a prací přibývá. Nic z toho není
commitnuto, sestaveno ani zagatováno, takže o tom nelze říct, že je hotové,
ani to, že je zelené.** Ostatní položky fáze C nezačaly. Fáze C přitom měla
stát za rozhodnutími z fáze A a dvě z jejích položek jsou bez větve
nevratné.

**Jedna brána se při tom otočila, a to patří do této věty na stejnou úroveň.**
`preview/accessibility-nasucho.cjs` dřív vyžadoval `maximum-scale=1` a
`user-scalable=no` ve viewportu, `touch-action: pan-x pan-y` na kořeni a
potlačení druhého prstu i tří WebKit gestur. Dnes tvrdí opak, tedy že zvětšování
textu zamykat nesmí, a potlačení jednoho prstu ponechává, protože připíchnutá
deska je zákaz tahu mimo rolovací schránku, ne zákaz zvětšení. **To je změna
směru tvrzení, ne doplnění testu, a je to bod 4 fáze A, který musí zapsat
člověk.**

Podrobný záznam, včetně dvou regresí na Zakázkách, přepisu rohatky a toho,
co se dnešní práce nechala udělat, je v `tasks/todo.md`, oddíl
`Vlna podle plánů v docs/apple-plans/, 28. září 2026`, položky AP-01 až
AP-09.

### Fáze A, rozhodnutí vlastníka, než se staví cokoliv

Každá položka je otázka, kterou plán výslovně nechává otevřenou, a odkaz
na to, kdo a v jakém kroku na ni čeká.

1. **Zapsat rozhodnutí.** Nové číslo v `docs/rebuild/decisions.md`, D12 jde
   do historie. Kód se nemění, všechny brány zůstávají zelené, protože se
   nezměnilo nic, co by se měřilo. Když toto chybí, krok 10 v
   `01-materials.md` nemá kam přesunout `preview/neu.css`.
   `08-principles.md` kroky 1 a 2.
2. **Která větev se zavírá.** Větev
   `feat/papayai-liquid-glass-rebuild` existuje od 7. září a D12 ji od
   27. září neguje. Bez odpovědi je krok 10 v `01-materials.md` nevratný bez
   kamene. `08-principles.md` otevřená otázka 7.3 bod 4,
   `01-materials.md` otevřená otázka 7.2 bod 7.
3. **Zůstane přepínač Liquid Glass v UI.** Podle oddílu 1.5 v
   `01-materials.md` je sklo jediný materiál funkční vrstvy a přepínat ho není
   co. Pokud zůstane, je to třetí uživatelský vzhled, což
   `docs/rebuild/decisions.md:148-150` už jednou odmítlo a označilo za opravu,
   ne za třetí vzhled. `01-materials.md` krok 11 a otevřená otázka 7.2 bod 1.
4. **`user-scalable=no`.** Změřeno, rozvrzení 200 procent pisma vydrží
   (nepřibude ani jedno nové přetečení mimo Pipeline, kde přetečení je už
   teď), ale brána `accessibility` to má zapsané jako povinnost. Pokud se
   uvolní, brána spadne a musí se přepsat její úvodní věta na
   `prime/brany.js:76`. `05-accessibility.md` krok 12 a otevřená otázka 7.2
   bod 1. Totéž jako `10-technologies.md` krok 6, kde je to označeno za
   největší rozpor mezi dvěma autoritami v repu.
5. **Obsah pod lištou, nebo ne.** Apple to píše jen o pozadí, kromě jedné
   ostřejší věty v Sidebars, která mluví o obsahu. Dnes prosvítá jen
   pozadí. Krok 9 v `02-layout.md` je největší práce z deseti a zároveň
   jediné místo, kde Papayai dělá něco, co Apple výslovně nedělá.
   `02-layout.md` krok 9 a otevřená otázka 8.1 bod 1.
6. **Kam systémové barvy.** `color#System-colors` říká "Avoid hard-coding
   system color values in your app." Web nemá `UIColor.label`.
   `light-dark()` a `color-mix()` jsou náhrada, ne ekvivalent. Tři varianty
   A, B a C jsou popsány, doporučená je A, tedy jen sémantické názvy.
   `04-color.md` otevřená otázka 7.1 bod 1.
7. **Co s plochou kůží.** `preview/surface.css:117` až `:131` dělá stav
   monochromatickým. Podle `materials#Standard-materials` je to správné,
   podle `accessibility#Vision` chybí druhý signál. Která věta má v
   repozitáři převážit, je rozhodnutí, ne měření.
   `04-color.md` krok 8 a otevřená otázka 7.7.
8. **Žebřík mezer s půlkroky, nebo bez.** Deset hodnot nebo šest. Půlkroky
   zabere méně práce, protože 12 a 28 už jsou v silném použití, ale znamená
   to, že žebřík už není násobek osmi. Bez půlkroků je práce větší a
   měření na jedné hodnotě méně citlivé. `02-layout.md` krok 7 a otevřená
   otázka 8.1 bod 2.
9. **Dvě šířky lišty, nebo jedna.** 240 a 264 jsou zapsané dvě. Jedna
   znamená, že `preview/console.css:307-315` zanikne a zlom 1280 zmizí.
   `02-layout.md` otevřená otázka 8.1 bod 3.
10. **Tři věci, které Apple neřeší a musí být rozhodnuty záměrně.**
    Odznak na dlaždici a ne na záložce (`06-components.md` krok 7 a
    otevřená otázka 6.3 bod 5, kde je věta Apple jednoznačná a Papayai je
    černobílý), `.q-bocnice` do konzole nebo ven z knihovny
    (`06-components.md` krok 10), a co dělá tah od horní hrany, protože dnes
    otevírá Hledání a ne obnovuje data (`09-patterns.md` krok 9 a otevřená
    otázka 6.1 bod 1, kde plan sám píše, že jde o největší zásah a nejméně
    jistý).
11. **Kolik obrazovek má být vidět v Indexu.** `22 screens` proti 41.
    `09-patterns.md` krok 1 a otevřená otázka 6.3 bod 2.
12. **Ikona vrstvená, nebo plochý raster.** Vrstvená znamená práci v Icon
    Composer a znamená to, že systém bude umět udělat Liquid Glass efekty.
    `11-remaining-sections.md` otevřená otázka 6.1 bod 1.

### Fáze B, jde poslat hned a nic nerozbije

Každá z těchto položek je v plánu označená jako samostatně dodavatelná, na
jeden soubor nebo jeden atribut, a má bránu, která ji dokáže. Začít tady.

1. **XSS. `07-inputs.md` kroky 1 až 4.** Tři řádky v `plachta()`,
   vlastní escapování ve `vyber()`, doplnění `esc()` o `'`, allowlist
   schématu pro `href` a `window.open`. Kroky 1 až 4 dohromady zavřou to, co
   SEC-07 popisuje jako "Untrusted text nespustí JS" a "cizí URL neotevře
   privileged bridge". Zdroj na papír: `preview/app.js:1421-1426`.
2. **Jediné skutečné podkročení kontrastu v repu. `05-accessibility.md`
   krok 1.** Jeden soubor, jeden atribut, `preview/knihovna.css:4747`.
   Podkročení 1,26:1 zmizí, žádný přepis tokenu a žádná změna rozvrhu.
3. **Jediný token pod 3:1, který je v defaultní kůži živý.
   `04-color.md` krok 1.** `--lg-text-tertiary` přestane být textem, tři
   řádky. Prokáže `check` a `vzhled`.
4. **Jediný odznak pod Apple laťkou. `03-typography.md` krok 1.**
   `preview/console.css:231`, 10 px proti laťce 11 pt, čtyři výskyty.
5. **Mrtvý kód pod laťkou. `03-typography.md` krok 2.**
   `preview/etalon.css:5094`, 8,5 px, nula výskytů ve všech 34 obrazovkách.
6. **Tvarový nosič na ose. `05-accessibility.md` krok 2.**
   `preview/knihovna.css:2336-2337` a `:4844-4845`. Druhý nosič vedle barvy,
   tedy přesně to, co vyžaduje `accessibility#Vision`.
7. **Slovní nosič u vlastního řádku. `05-accessibility.md` krok 4.**
   `preview/moduly/73-pripojeni.js:295`.
8. **Přístupný název druhu termínu. `05-accessibility.md` krok 3.**
   `preview/moduly/70-terminy.js:765-766`.
9. **Vynucené barvy na skle. `05-accessibility.md` krok 5.**
   `preview/liquid-vrstva.css`, blok `forced-colors: active` pod řádkem 227.
10. **Opravit tři citace, které v repu nelžou. `01-materials.md` kroky 1 až
    3.** Jedna věta v `preview/knihovna.css:1651-1655` a dva špatné zdroje
    v `.agents/skills/apple-hig/SKILL.md`. Živý JSON potvrzuje, že věta o
    výjimce pro ovládací prvky v obsahové vrstvě začíná jinak, než je v
    repu citováno, a že věta "solely on color" není na stránce Accessibility.
11. **Segment malý na 44 bodů. `06-components.md` krok 1.**
    `preview/knihovna.css:4633`, jedna větev CSS. Dnes je tam 32 bodů a
    žádný pseudoprvek na 44, takže je to nejmenší opravitelná věta v
    katalogu součástek.
12. **Clear v hledacím poli a zrušovací tlačítko v dialogu.
    `06-components.md` kroky 2 a 3, `07-inputs.md` krok 14.** Jen ve
    vzorníku, nebo tři obrazovky a jedno slovo.
13. **Viditelné popisky. `07-inputs.md` kroky 6, 7 a 13.** Dnes je 7 polí
    bez štítku i bez `aria-label` a 4 pole mají jen `placeholder`.
14. **Prázdné stavy dostanou akci. `09-patterns.md` krok 8.** Tlačítko tam,
    kde prázdno znamená "ještě nezačalo", žádné tam, kde znamená "je čistě".
15. **`Lock on open` a `At the device`. `09-patterns.md` krok 2.**
    Přejmenovat přepínač, aby sloveso říkalo, co dělá. Apple k zámku neříká
    nic, takže jde o věrnost, ne o shodu.
16. **Laťka na 11 bodů v bráně. `03-typography.md` krok 4.** Měření, ne
    změna vzhledu.

### Fáze C, velká změna, po rozhodnutích z fáze A

Každá z těchto mění geometrii, barvu nebo počet prvků, které měří brány
psané pro dnešní podobu. Řadí se podle toho, co musí být hotovo před ní.

1. **Obrátit výchozí kůži v kódu. `08-principles.md` krok 5.** Třída `plochy`
   se přestane přidávat bezpodmínečně, `data.js` dostane volbu zpět,
   Liquid Glass bude výchozí a neumorfismus volitelná položka vedle. Jde o
   jeden commit, protože bez `data.js` volba nepřežije restart a bez
   `app.js` třída nezapne. První skutečný vizuální krok v celé sadě.
2. **Zrušit `body.plochy` jako předponu. `01-materials.md` krok 10.**
   Nevratný bez větve. Musí se stát současně s tím, že
   `preview/pohyb.css:1455-1460` zruší stíny v kůži `plochy` a 132
   deklarací `box-shadow` s `!important` pod selektorem obsahujícím
   `plochy` proti tomu bojuje.
3. **Zavést `--mat-*` a přepsat obsahovou vrstvu. `01-materials.md` kroky 12
   až 14.** Čtyři standardní materiály, obsahová vrstva na `--mat-regular`,
   překryvné vrstvy na `regular` nebo `thick`.
4. **Přeměřit stropy. `08-principles.md` krok 6.** `STROP_MIMO_SKEU` zrušit,
   `STROP_MIMO_SKLO_APPKA` přeměřit na standardní materiály. Jediný krok v
   sadě, který měří, a proto jediný, který může být zelený jen po opakovaném
   běhu.
5. **Rozdělit `shoda.js` a zrušit `skeu`. `08-principles.md` krok 8,
   `01-materials.md` krok 19.** Klíče `shoda-skeu` a `skeu` odebrat z
   `main`, vložit do větve. Bez toho nemá krok 2 o co se opřít.
6. **Nové brány. `01-materials.md` kroky 4 a 5, `08-principles.md` kroky 9
   a 10, `06-components.md` kroky 4 až 6.** `layer`, `sklo-na-skle`,
   `hierarchy`, `prominence`, `role`, `hit`. `layer` je jediná, která bude
   vykonávat to, co D12 tvrdí už teď slovem a nikdo to neměřil: sklo jen na
   ovládání a navigaci. Každá musí mít rohatku, ne cíl, jinak padne na
   prvním běhu.
7. **Zužit a vystředěnit sloupec. `02-layout.md` krok 5.** Mění 31 obrazovek
   najednou a rozbije `shoda`, `shoda-skeu`, `mezery`, `kompozice`, `grafy`,
   `console-design` a možná `ux-states`. Když se na něj půjde před kroky 1
   až 4, opraví se několik příčin najednou a nelze říct, která způsobila
   pokles.
8. **Jednotlivé hrany a žebříky. `02-layout.md` kroky 1, 2, 3, 4, 7, 8 a
   10.** Krok 2 mění 41 ze 41 obrazovek. Krok 7 se dotýká 2 687 užití ze
   dvou zápisů, toho jediného tlačítka v repu. Krok 10, bezpečné zóny, se na
   stole nedá dokázat, protože všechny čtyři insety jsou nuly; potřebuje
   vlastní sondu, která inset vynutí.
9. **Stupnice typografie. `03-typography.md` kroky 6 až 10.** Rozhodnutí o
   200 procentech, pak tokeny `--t1` až `--t6`, zavření `--lg-font-size-*`
   do `--t*`, zavření prostrkání a přepis deklarací v pixelech na tokeny.
10. **Zvýšený kontrast v hlavním souboru tokenu. `05-accessibility.md`
    krok 7.** Jediný krok v tomto plánu, který může rozbit vizuální základ
    celé aplikace.
11. **Pojistka na pohyb. `05-accessibility.md` krok 8.** Dva soubory.
    `preview/etalon.css:1696-1701` zaznamenalo, že `prefers-reduced-motion`
    jednou v repu zakázán byl.
12. **Měření kontrastu nad skutečným obsahem. `05-accessibility.md` krok
    10.** Dnes měří prázdnou appku. Když se to neměří, pak hodnota 14,92:1
    v tomto dokumentu je jen orientační, a to musí být napsané.
13. **Rozsáhlé změny v komponentách. `06-components.md` kroky 9, 11, 12 a
    13.** Náhledový pásek nad tabulkou mění text na 41 obrazovkách,
    středová trojtečka v řádku seznamu měří čtyři různé brány zároveň.
14. **Velké kroky ve vstupech. `07-inputs.md` kroky 5, 9 a 15.** Plovoucí
    popisek, který se dnes opírá o `:placeholder-shown` ve 26 polích, musí
    dostat nový zdroj stavu. `jeEtalon()` musí znát typy hodnot, což může
    odmítnout starší zálohu, a to musí být někde napsané.
15. **Rozhodnutí v Patterns. `09-patterns.md` kroky 3, 4, 11 a 12.** Rozdělit
    blok Device na dva podbloky, Undo na mazání zakázky, trvalá navigace na
    širším displeji, `Delete account` vedle `Sign out`.
16. **Zrušit zákaz zoomu a přidat krok sazby. `10-technologies.md` krok 6.**
    Největší z osmi, 5 hodin, a má největší počet dotčených bran: `shoda`,
    `mezery`, `kompozice` a `skeu` se nahrají celé. Zároveň musí vyřešit rám,
    o kterém `preview/etalon.css:238-243` přiznává, že zůstává v bodech.
17. **Zbývající oddíly. `11-remaining-sections.md`.** Šest změn po
    souborech, všechny v `ios/Papayai/` a `icons/`, žádná v `preview/`.
    Bod 6, rozšíření brány `store.py:158` až `:191`, musí předběhnout krok 8
    v `10-technologies.md`, jinak ikona bude vypadat jako chyba.

## Co plány výslovně nerozhodují

Tato část je pro vlastníka, ne pro písaře. Plány tohle píší samy a je to
tedy vyčísleno, ne odhadnuto.

**Čísla, která nesmějí vymyslet.** `09-patterns.md` oddíl 6.2 vypisuje
věci, pro které žádné číslo neplatí, a to ověřeně hledáním ve 132 stažených
JSON souborech: počet prázdných stavů, výška prázdného stavu, počet kroků
úvodu, počet slotů v liště, vzdálenost refresh controlu, doba zámku, počet
položek v kontextové nabídce. `01-materials.md` oddíl 0.3 přidává rozostření
skla, krytí výplně, zaoblení, žebřík stínů a samotný neumorfismus.
`02-layout.md` oddíl 2.13 přidává bod zlomu, šířku a výšku okna, šířku lišty,
strop šířky sloupce a velikost okraje. Pro všechny platí `HIG to neřeší` a
nesmí se pro ně vymyslet číslo.

**Co nemá webový ekvivalent.** `05-accessibility.md` oddíl 7.1 má tabulku
s přímou náhradou pro Dynamic Type, Bold Text, Reduce Motion na iOS, vynucené
barvy systému, VoiceOver popisky, haptiku, Assistive Access a časové
skrytí. Tvrdit, že Papayai "splňuje HIG", by znamenalo tvrdit něco o věcech,
které web neudělá. `10-technologies.md` oddíl 9 to zopakuje ze strany
technologií: třináct z 25 je uzavřených.

**Otázky, které patří vlastníkovi, protože Apple je nemůže rozhodnout.**
Jméno písma, protože Space Grotesk je volba identity, ne systémová otázka
(`08-principles.md` 7.3 bod 6). Kdo vlastní rohatku v
`preview/kompozice.js:447-489` (`06-components.md` 6.3 bod 7). Kdo smí
smazat data celého týmu (`09-patterns.md` 6.3 bod 1). Který jazyk patří do
`manifest.webmanifest`, kde je dnes `"lang": "en"` a UI je české
(`11-remaining-sections.md` 6 bod 6). Které z osmi pod-28 cílů jsou vůbec
ovládací prvky, protože `svg.kresba.budik` má `aria-label` a je zobrazení
stavu, ne ovládání (`05-accessibility.md` 7.2 bod 4). Jestli je
`forced-colors` v Papayaji vůbec správná volba, protože Apple o něm nic
neví a dnes dělá něco užitečného pro cizí platformy
(`05-accessibility.md` 7.2 bod 3).

**Co plány neřeší vůbec.** `02-layout.md` oddíl 9 výslovně neřeší barvu,
materiál, písmo, stín a tón, a neřeší přístupnost. Každý plán má na konci
podobnou hranici, kterou sám vypisuje, a ta se nesmí překročit jiným plánem.

## Jak sadu číst

**Otevřít `08-principles.md` první.** Je jediný z jedenácti, který neřeší
kus kódu, ale rozhodnutí, a jeho verdikt zkusí ostatních deset. Když se jeho
závěr přijme, ostatní plány dávají smysl jako rozpad téže změny na
součásti. Když se nepřijme, ostatní deset ztrácí předmět a je nutné se
vrátit k `docs/rebuild/decisions.md:94-153`. Jeho oddíl 2.4 je zároveň
poctivé protiváhy, protože neumorfismus podle něj tři zásady *splňuje*.

Pak `01-materials.md`, protože zbytek stojí na tom, jestli vůbec existuje
vrstva, do které se dá sklo dát.

**Jedno pravidě platí pro všech jedenáct.** Každé pravidlo Apple je citát
doslova s odkazem na stránku, ze které pochází, a text je brán z JSONu
Appleho vlastního webu, ne z vykresleného HTML. Cokoli, co Apple nevydal,
je v plánu označené `HIG to neřeší`, a je to výslovně zákaz doplnit
vlastním číslem. Dvě věci s tím souvisejí a musí zůstat napsané, jinak se
sada bude číst jako pevná:

- **Paměť citace.** Ve výpisech z Appleho JSON je U+2014 EM DASH nahrazen
  U+002D HYPHEN-MINUS, podle skillu `papayai-pomlcky`. Bez této věty by
  `python3 preview/_pomlcky.py` našel nález a skončil jedničkou. Je to vědomá
  odchylka od citace, zapsaná v `02-layout.md` oddíl 0.1 a v oddílu 8.2 bod
  6.
- **Ověření proti JSON.** `08-principles.md` oddíl 0 tvrdí, že všech 40
  citací v tom souboru bylo porovnáno proti staženému JSON a 40 z 40 sedí,
  `02-layout.md` oddíl 8.2 bod 5 uvádí 38 z 38 a zároveň přiznává, že tvar
  odkazu na oddíl je ověřený jen u jediného příkladu, `layout#Size-classes`.
  Zbývajících dvacet kotev je odvozeno stejným pravidlem z nadpisu oddílu.
  Když se přidá nový plán, má stejné číslo udělat znovu, ne převzít.

**Co v sadě není.** Nikdo v `docs/apple-plans/` nesmí napsat větu
"Papayai odpovídá HIG", dokud vedle ní nebude věta, že tato pravidla jsou
nativní a Papayai si je vypůjčil, protože jejich tvar je použitelný. To
říká `10-technologies.md` oddíl 9 a je to závěr celé sady: webová PWA si z
Apple bere doktýnu, tři měřená čísla a dva zákazy, a nic víc.
