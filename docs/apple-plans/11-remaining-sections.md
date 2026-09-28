# HIG oddíly, které na Papayai neplatí, a ty, které platí

Tento plán dolupuje řadu 19 oddílů HIG (`docs/apple-plans/01` az `10`).
Zbývá šest: `app-icons`, `branding`, `apple-in-app-purchase`, `shareplay`,
`siri` a `designing-for-iphone-duo`. Čtyři z nich na Papayai neplatí vůbec
a je napsáno proč. Dva platí a mají vlastní měření.

## Metoda

Zdroj je Appleho vlastní JSON, ne vykreslené HTML. Každé pravidlo níže je
citát doslova, doplněný odkazem na stránku, ze které pochází.

```
https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<slug>.json
```

Rozměry, formáty a barvy ikon jsou naměřeny přímo z bajtů PNG, hlavičkou
`IHDR` na pevných bajtech 16 az 25 plus dekódováním `IDAT`. Pillow
v repozitáři není a kvůli tomuhle se nepřidává. Měření je opakovatelné
týmž postupem, viz `ios/Papayai/store.py:102` (funkce `hlavicka_png`).

Nic v tomto plánu nemění kód. Soubor je plán a nález, ne oprava.

## 1. Přehled šesti oddílů

| Oddíl | Platí? | Proč | Kde v repozitáři |
| --- | --- | --- | --- |
| `app-icons` | ano | Papayai má obal pro iOS i macOS a webovou PWA, obojí má vlastní sadu ikon | `ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/Contents.json:1`, `icons/icon-180.png`, `manifest.webmanifest:18` |
| `branding` | ano | Jméno, barva značky, vlastní písmo, úvodní obrazovka | `ios/Papayai/Papayai/Info.plist:7`, `preview/etalon.css:751`, `preview/etalon.css:102`, `ios/Papayai/Papayai/Info.plist:68` |
| `apple-in-app-purchase` | ne | Papyai neprodává digitální obsah. Nula StoreKitu, nula odběrů | `preview/povel.js:459` je zápis faktury, ne prodej v aplikaci |
| `shareplay` | ne | Jeden člověk, jedno zařízení, žádná sdílená aktivita | není v repu žádný `GroupActivity` ani sdílená relace |
| `siri` | ne | Žádný App Intent, žádný App Entity, žádný dar do Spotlightu | `ios/Papayai/Papayai/PapayaiApp.swift:268` je jen `UIApplicationShortcutItem` |
| `designing-for-iphone-duo` | ne, ale těsně | Zařízení v repu není a layout už dnes stojí na dvou šířkových třídách | `preview/etalon.css:351`, `preview/app.css:74`, `index.html:5` |

## 2. `app-icons`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

### Co je v repu naměřeno

`Contents.json` má 11 položek: jednu `universal` / `platform: ios` /
`1024x1024` (`Contents.json:4` az `8`) a deset `idiom: mac`
(`Contents.json:9` az `68`).

| Soubor | Rozměr v bajtech | Typ barvy PNG | Alfa | Velikost souboru |
| --- | --- | --- | --- | --- |
| `papayai-1024x1024-ios.png` | 1024 x 1024 | 2 (RGB) | ne | 142 363 B |
| `papayai-512x512@2x.png` | 1024 x 1024 | 6 (RGBA) | ano | 173 572 B |
| `papayai-512x512@1x.png` | 512 x 512 | 6 (RGBA) | ano | 70 338 B |
| `papayai-256x256@2x.png` | 512 x 512 | 6 (RGBA) | ano | 70 338 B |
| `papayai-256x256@1x.png` | 256 x 256 | 6 (RGBA) | ano | 19 047 B |
| `papayai-128x128@2x.png` | 256 x 256 | 6 (RGBA) | ano | 19 047 B |
| `papayai-128x128@1x.png` | 128 x 128 | 6 (RGBA) | ano | 5 961 B |
| `papayai-32x32@2x.png` | 64 x 64 | 6 (RGBA) | ano | 2 232 B |
| `papayai-32x32@1x.png` | 32 x 32 | 6 (RGBA) | ano | 1 028 B |
| `papayai-16x16@2x.png` | 32 x 32 | 6 (RGBA) | ano | 1 028 B |
| `papayai-16x16@1x.png` | 16 x 16 | 6 (RGBA) | ano | 513 B |

Tvrdé údaje z těchto souborů:

- Deset mac souborů má alfa kanál, tedy typ barvy 6. Jeden iOS soubor
  má typ barvy 2 a je čistě neprůhledný. To je věc, kterou už repozitář
  zná a hlídá, viz `ios/Papayai/store.py:188` a `docs/29-appstore.md:75`.
- Deset mac souborů je předem vymaskovaných. V `papayai-512x512@2x.png`
  je kruhová výsečidka 840 x 840 v plátně 1024 x 1024, průhledný pruh
  měří 92 px na každé ze čtyř stran a průhledných je 35,42 procenta
  plátna. Rohy mají alfa 0, střed alfa 255.
- SHA-256 všech jedenácti souborů dává jen osm různých hodnot.
  `papayai-16x16@2x.png` je bitově stejný jako `papayai-32x32@1x.png`,
  `papayai-128x128@2x.png` jako `papayai-256x256@1x.png`,
  `papayai-256x256@2x.png` jako `papayai-512x512@1x.png`. Sada je tedy
  pět ručně zmenšených rastrů rozložených do deseti slotů.
- V `papayai-16x16@1x.png` je viditelná plocha 13 x 13 px a značka
  zaujímá asi 4 x 5 px, její dvě svislé čáry splývají v jednu šedou
  skvrnu. Ikona v té velikosti nese jen zaoblený tmavý čtverec.
- `papayai-1024x1024-ios.png` má značku 311 x 432 px a odsazení od kraje
  295, 357, 295 a 297 px. Bezpečnostní zóna je tedy přibližně 28,8
  procenta šířky plátna.
- Týž soubor má 7 864 čistě černých pixelů, což je 0,75 procenta, a
  135 379 pixelů o světlosti 10 a méně, což je 12,91 procenta.
- Týž soubor má 256 různých barev a všechny mají r = g = b. Ikona je
  šedá. Barva značky v aplikaci je přitom oranžová, `--znacka: #e36414`
  ve Dni (`preview/etalon.css:751`) a `#ffb703` v Noci
  (`preview/etalon.css:792`).

Webová sada v `icons/` je jiná:

| Soubor | Rozměr | Typ barvy | Alfa 0 | Poznámka |
| --- | --- | --- | --- | --- |
| `favicon-32.png` | 32 x 32 | 2 | 0,000 procenta | plné plátno |
| `icon-180.png` | 180 x 180 | 2 | 0,000 procenta | plné plátno, jde o `apple-touch-icon` |
| `icon-192.png` | 192 x 192 | 6 | 3,822 procenta | předem vymaskované rohy |
| `icon-512.png` | 512 x 512 | 6 | 4,032 procenta | předem vymaskované rohy |
| `icon-maskable.png` | 512 x 512 | 2 | 0,000 procenta | plné plátno, značka 102 x 141 px z 512 |

Zdrojový vektor existuje a je malý: `preview/logo.svg`, 2 151 B, plus
`preview/logo.png` 3 053 B. Ikona se tedy dělá z něčeho, co už v repu je.

### Co Apple požaduje, citáty doslova

> "If you do import a background layer, make sure it's full-bleed and
> opaque."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

> "Produce appropriately shaped, unmasked layers. The system masks all
> layer edges to produce an icon's final shape. ... For iOS, iPadOS, and
> macOS icons, provide square layers so the system can apply rounded
> corners. ... Providing layers with pre-defined masking negatively
> impacts specular highlight effects and makes edges look jagged."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

> "Avoid using black for your icon's background. Lighten a black
> background so the icon doesn't blend into the display background."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

> "Prefer vector graphics when bringing layers into Icon Composer. Unlike
> raster images, vector graphics (such as SVG or PDF) scale gracefully and
> appear crisp at any size."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

> "An icon with fine visual features might look busy when rendered with
> system-provided shadows and highlights, and details may be hard to
> discern at smaller sizes."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

> "Include a safe zone to ensure the system doesn't crop your content."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

Tabulka rozměrů na téže stránce, sloupec pro iOS, iPadOS a macOS:

> "iOS, iPadOS, macOS Square Rounded rectangle (square) 1024x1024 px
> Layered Default, dark, clear light, clear dark, tinted light, tinted
> dark"

Sloupce tabulky jsou v téhle stránce seřazeny takto: Platform,
Layout shape, Icon shape after system masking, Layout size, Style,
Appearances. Svislítka nejsou v originále, ony oddělují buňky.

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

A dvě věty, které stojí za to je citovat celé, protože oddělují
povinnost od volby:

> "You can design app icon variants for every appearance variant, and the
> system automatically generates variants you don't provide."

> "The system automatically scales your icon to produce smaller variants
> that appear in certain locations, such as Settings and notifications."

Zdroj obou: <https://developer.apple.com/design/human-interface-guidelines/app-icons>

Poslední věta druhého odstavce znamená, že malé sloty v `Contents.json`
nejsou chyba. Systém si menší varianty stejně odvodí sám.

### Nálezy

**A1, deset mac souborů je vymaskovaných a neprůhledných.**
Toto je jasný rozpor s citovanou větou o tom, že masku dělá systém.
Měřeno: 840 x 840 viditelné z 1024, 35,42 procenta průhledných, alfa
kanál ve všech deseti souborech. Dopad: systém nemá čím vystřihnout
rohy a nemá plnou podkladovou vrstvu, na kterou by položil
specularní odlesk. Efekt, který Apple popisuje jako "Liquid Glass
attributes like specular highlights, refraction, and translucency", se
tak na macOS neaplikuje vůbec.

**A2, ikona má čistě černé pozadí.**
7 864 pixelů, 0,75 procenta, v pravém dolním rohu. Apple to výslovně
zakazuje kvůli tomu, že černá na černé OLED ploše splyne. Návrh je
v repozitáři konzistentní, protože celá vizuální řeč je černobílá, takže
tohle je volba, ne omyl. Jenom musí být zapsaná jako volba.

**A3, sada je ručně zmenšovaná.**
Osm unikátních rastrů, nejmenší 16 x 16, kde značka splývá. Zdrojový
vektor `preview/logo.svg` leží v repu a má 2 151 B. Apple u umění do
ikon říká "Prefer vector graphics".

**A4, sada není souměrná mezi platformami.**
`icon-180.png` a `icon-maskable.png` jsou plné plátno bez alfy, jako
Apple chce. `icon-192.png` a `icon-512.png` mají alfa kanál a předem
vymaskované rohy, 3,82 a 4,03 procenta průhledných pixelů. V manifestu
jsou všechny čtyři označeny `purpose: "any"`
(`manifest.webmanifest:18` az `22`), takže prohlížeč si může vzít
kteroukoli. Na Androidu a v launcheru s vlastní maskou se ikona
maskuje dvakrát.

**A5, co prošlo.**
IOS předloha `papayai-1024x1024-ios.png` má 1024 x 1024, typ barvy 2 a
plné plátno, tedy přesně to, co požaduje tabulka rozměrů a věta o
full-bleed. Bezpečnostní zóna je 28,8 procenta šířky, což je široký
náskok. To je dnes zapsané v `docs/29-appstore.md:75` jako blokátor
A1 a je to vyřešené. A4 je totéž, jen u webové sady, a to nikam není
zapsané.

**A6, co je volba, ne chyba.**
Papayai dodává jediný plochý raster, ne vrstvenou ikonu. Bez variant
pro dark, clear a tinted, jak stojí v tabulce rozměrů. Apple to dovoluje,
protože píše "the system automatically generates variants you don't
provide". Důsledek je jen ten, že systém nemá z čeho dělat Liquid Glass
efekty. Jestli má ikona být vrstvená, je to práce v Icon Composer a
není to chyba, kterou by šlo opravit přepsáním PNG.

### Změny po souborech

1. `ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/Contents.json:9-68`.
   Deset položek `idiom: mac` nahradit jednou univerzální položkou
   `1024x1024`, stejně jako je to udělané pro iOS na řádcích 4 az 8.
   Změna je jen v katalogu, PNG se tím nehýbe.
2. Všech deset mac PNG. Překreslit do čtverce bez masky, bez alfa
   kanálu, přes celé plátno. Zdroj je `preview/logo.svg`.
3. `papayai-1024x1024-ios.png`. Pozvednout nejtmavší bod pozadí z 0 na
   něco nenulového. Naměřených 7 864 čistě černých pixelů je hodnota,
   pod kterou tohle měření spadne.
4. Zdroj ikony. Nechat jeden vektor a exportovat z něj. Dnes je
   pět ručně zmenšených rastrů v osmi unikátních souborech, což je
   stav, který se nedá zkontrolovat automaticky.
5. `icons/icon-192.png` a `icons/icon-512.png`. Složit je znovu bez
   alfa kanálu a bez vymaskovaných rohů, aby seděly k
   `icons/icon-180.png` a `icons/icon-maskable.png`.
6. `ios/Papayai/store.py:158` az `191`. Brána dnes projde jen položku,
   která má `platform: ios` nebo dvojici `universal` a `1024x1024`
   (`store.py:158` az `159`). Mac sloty neprochází a nejsou pokryté.
   Rozšířit ji na všechny položky katalogu.

## 3. `branding`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

### Nálezy

**B1, vlastní písmo neumí tučný text.**
`@font-face` v `preview/etalon.css:102` az `108` deklaruje
`font-weight: 300 700`, takže osa vah tu je. Ale
`grep -o "font-weight: [0-9]*" preview/etalon.css | sort -u` dává
jen `300`, `400` a `500`. Váha 600 ani 700 se nikde nežádá. Apple
požaduje přesně tohle:

> "Consider using a custom font. If your brand is strongly associated
> with a specific font, be sure that it's legible at all sizes and
> supports accessibility features like bold text and Dynamic Type."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

Obal tu chybí nedoplňuje. `ios/Papayai/Papayai/PapayaiApp.swift:266`
az `306` nečte `UIAccessibility.isBoldTextEnabled` ani
`UIAccessibility.prefersLargerText`. A `preview/etalon.css:1762` az
`1763` má `-webkit-text-size-adjust: 100%`, což vypíná automatické
zvětšování písma. Komentář na `etalon.css:1760` to přiznává:
"tohle vypíná jen samovolné zvětšování, ne volbu člověka", ale volba
člověka ve vstupu neexistuje, protože vstup je webová stránka a
`text-size-adjust` na ni iOS nepřenáší.

**B2, systémové písmo není použité pro text základní.**
Z deseti deklarací `font-family` v `preview/etalon.css` má devět
Space Grotesk na prvním místě, a to i řádek `1747`, který je základní
sazba celé aplikace. Jediná výjimka je `etalon.css:2880`, kde je
`ui-monospace` pro čísla. Apple k tomu píše:

> "It can work well to use a custom font for headlines and subheadings
> while using system fonts for body copy and captions, because the
> system fonts are designed for optimal legibility at small sizes."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

Formulace "can work well" není zákaz. Není to ale ani volba, kterou by
bylo možné doložit. `docs/apple-design.md:44` zaznamenává odchylku "SF
Pro a 17 bodů pro body proti Space Grotesk a T4 16 bodů", tedy volbu
písma, ne volbu, že systémové písmo v aplikaci vůbec nebude.

**B3, akcentní barva je použitá střídmě. Prošlo.**
`var(--akcent)` se v `preview/etalon.css` objevuje 16krát,
`var(--znacka)` jednou, a to na `etalon.css:4420` u `.pecka`. Barva
značky tedy nese identitu a akcent nese stav. To je přesně to, co
Apple žádá:

> "Apply your app's accent color judiciously. Using your brand color
> too broadly can overwhelm your interface and dilute its impact.
> Minimize its use on controls and instead use it intentionally for
> primary actions or status indicators, like badges for unread content
> or an icon for the selected tab in a tab bar."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

Pozor na slovník. Apple mluví o jedné barvě. Papayai má dvě a obě mají
svou funkci: `--akcent` je modrá a je to stav, `--znacka` je oranžová
a je to značka. `docs/03-design.md` to takhle taky popisuje, ale
formulace "akcentní barva" se v repu používá pro obě. To není rozpor
s HIG, ale je to místo, kde čtenář dokumentace bude hledat
`--akcent`, když jde o `--znacka`.

**B4, značka se v aplikaci neopakuje. Prošlo a je to změřené.**
Medailon v `preview/app.js:603` je funkční spouštěč v liště, ne logo.
Značka v konzolové liště je na `preview/app.js:563` jednou a jen na
stole. Brána to drží: `preview/neu-nasucho.js:396` až `400` tvrdí, že
značka patří do horního levého rohu a nesmí se objevit vedle Capture
ani na Přehledu. Apple píše:

> "Resist the temptation to display your logo throughout your app or game
> unless it's essential for providing context. People seldom need to be
> reminded which app they're using, and it's usually better to use the
> space to give people valuable information and controls."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

Úvodní obrazovka je proti tomu pravidlu, ne proti němu. `UILaunchScreen`
v `ios/Papayai/Papayai/Info.plist:68` je prázdný slovník, tedy holý
launch screen bez značky, což je přesně to, co Apple žádá:

> "Avoid using a launch screen as a branding opportunity. ... A launch
> screen disappears too quickly to convey any information, but you
> might consider displaying a welcome or onboarding screen that
> incorporates your branding content at the beginning of your
> experience."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

A to papaya dělá: `.start.probouzeni` na `preview/etalon.css:5135` je
úvodní obrazovka s medailonem. Je to ta druhá věta, ne první.

**B5, jméno není známka Applu. Prošlo.**
`CFBundleDisplayName` v `ios/Papayai/Papayai/Info.plist:7` je
"Papayai". `name` a `short_name` v `manifest.webmanifest:2` az `3` jsou
"Papayai". Apple píše:

> "Apple trademarks must not appear in your app name or images."

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/branding>

Známka Applu se v názvu ani v obrázcích nevyskytuje.

**B6, známé součástky jsou nahrazené a odchylka není zapsaná.**
`.pill` na `preview/etalon.css:3237`, `.knob` na `etalon.css:3015`,
`.lever` na `preview/etalon.css:3441` a `.medallion` jako spouštěč
nabídky na `preview/app.js:603` jsou vlastní součástky, ne systémové.
Apple k tomu má dvě věty:

> "Express your brand with familiar components. When you use components
> that people already know, the experience feels immediately reliable
> and familiar, and people can focus on the unique content and features
> that make your app stand apart."

> "Help people feel comfortable by using standard patterns consistently.
> Even a highly stylized interface can be approachable if it maintains
> familiar behaviors and patterns."

Zdroj obou: <https://developer.apple.com/design/human-interface-guidelines/branding>

Tabulka odchylek v `docs/apple-design.md:42` az `50` má sedm řádků a
žádný z nich neříká, že součástky jsou vlastní. To je mezera v doktrině,
ne chyba v kódu. Změna patří do `docs/apple-design.md` a rozhodne ji
vlastník, ne tento plán.

**B7, nativní slupka nemá akcentní barvu jako asset.**
`ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME` je v
`ios/Papayai/Papayai.xcodeproj/project.pbxproj:228` a `257` prázdný
řetězec a v `ios/Papayai/Papayai/Assets.xcassets` je jen
`AppIcon.appiconset` a `Contents.json`. Obal zatím nemá žádné vlastní
nativní UI, takže to je bezproblémové. Je to ale místo, kam akcent
přijde, až nějaké bude.

### Změny po souborech

1. `preview/etalon.css:102` az `108`. Rozhodnout, jestli tučný text
   patří do papayai. Když ano, přidat pravidlo, které váhu 600 nebo 700
   skutečně žádá, a to na tokenech, ne na holé čísle.
2. `ios/Papayai/Papayai/PapayaiApp.swift:266` az `306`. Přenést
   `UIAccessibility.isBoldTextEnabled` do webového dokumentu jako třídu
   na `<html>`, stejně jako se dnes přenáší skin Dne a Noci. Bez toho
   bod 1 nemá odkud vědět.
3. `preview/etalon.css:1762` az `1763`. `text-size-adjust: 100%`
   zůstane, protože vypnutí samovolného zvětšování je vědomá volba,
   ale musí být doplněno o ruční ovládání velikosti textu, jinak
   zůstává výhrada B1 úplná.
4. `preview/etalon.css:1747`. Zapsat do `docs/apple-design.md`, že
   Space Grotesk je i pro text základní, a uvést důvod.
5. `docs/apple-design.md:42` az `50`. Přidat řádek do tabulky odchylek
   pro vlastní součástky, pokud vlastník usoudí, že B6 je odchylka.
6. `ios/Papayai/Papayai.xcodeproj/project.pbxproj:228` a `257`.
   Prázdný `ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME` je dnes
   v pořádku. Není potřeba měnit, jen vědět, kde to bude.

## 4. Čtyři oddíly, které neplatí

### `apple-in-app-purchase`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/apple-in-app-purchase>

Neplatí. Papyai je osobní nástroj jednoho freelancera a neprodává
digitální obsah. Apple začíná tímhle:

> "Use Apple In-App Purchase to sell virtual goods in your app, such as
> premium content for your app and subscriptions for digital content."

V repu není ani jedno slovo `StoreKit`. Fakturace na
`preview/povel.js:459` až `461` je zápis práce, kterou David udělal, ne
prodej v aplikaci.

Bylo by to použitelné, kdyby Papyai někdy prodával digitální obsah
komukoli jinému než sobě: placenou úroveň pro další freelancery,
nebo exporty, vzory a šablony kupované v aplikaci. Do té doby je
jediné relevantní pravidlo, že nákup nesmí být součástí PWA, a to
repozitář neporušuje, protože nákup žádný není.

### `shareplay`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/shareplay>

Neplatí. Apple definuje aktivitu takto:

> "With SharePlay, people take part in your app's activities together,
> from their own devices, even when they aren't in the same room."

> "SharePlay is designed for activities people do together at the same
> moment."

V repu není `GroupActivity`, není sdílená relace a není nic, co by dva
lidé dělali současně. Papyai má jednoho uživatele a jeden
`localStorage` klíč. Nejbližší živá věc je lokální GitHub token
(`AGENTS.md:32`), a to se nesdílí a neukládá.

Bylo by to použitelné, kdyby se Papyai stal víceuživatelskou
aplikací, třeba kdyby David pustil Lovce nebo tým do téhož
dashboardu v jednom sezení. Do té doby je to čistě teoretická věta.

### `siri`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/siri>

Neplatí. Apple píše:

> "In order for an app to work with Siri, the app has to make its
> features and content available to Apple Intelligence using the
> framework."

V repu není `AppIntents`, není `AppEntity`, není dar do Spotlightu a
není `SiriKit`. Co tam je, je `appka.shortcutItems` na
`ios/Papayai/Papayai/PapayaiApp.swift:268` až `273`, což jsou
rychlosti na domovské obrazovce. To je jiná API a Siri přes ni
nemluví.

Bylo by to použitelné, kdyby se příkazy z `preview/povel.js` staly
Apple intents. Je to nejlevnější ze čtyř podmínek, protože Capture,
Fakturuj a Move to paid už jako příkazy existují a mají název i
ikony. Stačilo by je zapsat jako `AppIntent` a nechat systém je
vidět. Bez toho je to nález, ne chyba.

### `designing-for-iphone-duo`

Zdroj: <https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo>

Neplatí, protože zařízení v repu není a nikdo na něm nic netestoval.
Apple přesto píše větu, která se na papagai sluší:

> "Although iPhone Duo is a new form factor, keep in mind that you're
> still designing for iPhone, and patterns and best practices still
> apply."

Rozvržení už stojí na tom, co Duo potřebuje. Papyai má dvě šířkové
třídy, kompaktní pod 900 px a pravidelnou od 900 px
(`preview/etalon.css:351` až `352`, `369`, `1007`), a to je přesně
to, co Apple za základ pro Duo prohlašuje:

> "A compact width layout for the outer display and a regular width
> layout for the inner display give you the fundamentals for every pose."

Bezpečné okraje jsou zavedené jako čtyři proměnné v `preview/app.css:74`
až `77` a `index.html:5` má `viewport-fit=cover`, takže `env()` v
WKWebView vrátí nenulovou hodnotu. Obal staví pro obě rodiny,
`TARGETED_DEVICE_FAMILY = "1,2"` na
`ios/Papayai/Papayai.xcodeproj/project.pbxproj:236` a `265`, a povoluje
všechny čtyři orientace v `ios/Papayai/Papayai/Info.plist`.

Stalo by se použitelné, jakmile se objeví kus hardwaru. Otázka pak bude
dvě: jestli 900 px je správná hranice pro vnitřní displej, a jestli
pevná šířka 900 px je v rozvržení někde, kde by Duo srazilo sloupce.
Dnes je to jediný breakpoint a je to věc k ověření, ne k odhadu.

## 5. Pokrytí ostatních třinácti

Zdroj seznamu:
<https://developer.apple.com/tutorials/data/design/human-interface-guidelines.json>

Těchto třináct slugů z 19 má vlastní plán v `docs/apple-plans/` a
tento soubor se k nim neopakuje ani na ně nesahá:

| Plán | Slug |
| --- | --- |
| `01-materials.md` | `materials` |
| `02-layout.md` | `layout` |
| `03-typography.md` | `typography` |
| `04-color.md` | `color` |
| `05-accessibility.md` | `accessibility` |
| `06-components.md` | `components` |
| `07-inputs.md` | `inputs` |
| `08-principles.md` | `design-principles`, `foundations`, `getting-started` |
| `09-patterns.md` | `patterns` |
| `10-technologies.md` | `technologies`, `designing-for-ios` |

13 plus 6 z tohoto souboru je 19. Každý slug patří právě jednomu
plánu, v seznamu není mezera ani duplicita.

## 6. Otevřené otázky pro vlastníka

1. Má být ikona vrstvená, nebo zůstane plochý raster? Vrstvená znamená
   práci v Icon Composer a znamená to, že systém bude umět udělat
   Liquid Glass efekty. Plochý raster je dnes a je to v pořádku, jen
   bez těch efektů.
2. Má černé pozadí ikony zůstat černé, nebo se pozvedne? Rozhodnutí
   musí být zapsané, protože je to vědomý rozpor s citovanou větou
   Applu, ne omyl.
3. Patří do součástek B6, tedy vlastní `.pill`, `.knob`, `.lever` a
   medailon, do tabulky odchylek v `docs/apple-design.md`? Je to
   jediný nález, který mění dokument, ne kód.
4. Má se tučný text a zvětšování písma v obalu udělat, nebo se to
   zapíše jako vědomá volba? Bez mostu z
   `UIAccessibility.isBoldTextEnabled` do dokumentu je výhrada B1
   úplná.
5. Odpovídá hranice 900 px vnitřnímu displeji iPhone Duo, nebo bude
   potřeba třetí třída?
6. Který jazyk má být v `manifest.webmanifest`? Dnes je tam
   `"lang": "en"` (`manifest.webmanifest:5`) a popisky jsou anglické
   (`manifest.webmanifest:4`, `31`, `37`). Aplikace je česká, ale její
   drobné texty uvnitř jsou anglické, takže manifest s ní zatím
   souhlasí. Není to rozpor, je to nejednotnost k rozhodnutí.
7. Je šedá ikona záměr? Ikona má všech 256 barev s r = g = b, zatímco
   značka v aplikaci je oranžová (`preview/etalon.css:751`). Konzole je
   černobílá a ikona tomu odpovídá, ale pak je to volba, která není
   nikde napsaná.
