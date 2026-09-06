# Design upgrade: Vanilla Quiet Tactile, 6. září 2026

## Rozhodnutí o stacku

Audit prokázal, že migrace do React a npm knihoven (shadcn, Radix, Tailwind,
MUI, Motion balíček) je nekompatibilní s distribuční cestou: `build.py`
skládá samonosné soubory bez bundleru, Vercel nasazuje bez build kroku,
`sw.js` drží offline skořápku a brány `check.js`, `projdi.js`, `stul.js`,
`shoda.js` měří vanillu a selektory `q-*`. Nový směr se proto staví na
vanille a existujících tokenech. Žádná závislost nepřibyla, `package.json`
nevznikl. Motion cíl kryje vendored Lenis plus CSS a Web Animations vrstva.

## Nový směr

Jedna komponentová vrstva, dvě kůže. Sklo drží translucenci jen na
navigaci a overlay s neprůsvitným fallbackem bez `backdrop-filter`.
Surface drží hmatovost jen u interaktivních prvků, jedno světlo, žádné
textury. Stejné rozměry, padding, hit area a typografie v obou.

## Tokeny

Platí `etalon.css`: `--akcent` #1976d2 ve Dni a #90caf9 v Noci, stupnice
MUI grey, mezery `--s1` až `--s6` v násobcích 8, elevace 0, 1, 4, 8, 24.
Nový token nevznikl. Opraveno jen chování: `.hp-value .mena` drží
`white-space: nowrap`, takže se jednotka už netrhá.

## Pravidla komponent

Sekční titulky nesou 16 px čtecí značku v `ink-2`, nikdy ne křičí přes
text. Čtecí plocha je klidná, hloubku nese jen interaktivní prvek a
overlay. Jedna primární akce na obrazovku, zbytek outline nebo text.

## Responsive

Povrch se mezi telefonem a stolem nesmí lišit, mění se jen kompozice.
Nově: pod 320 px šířky kontejneru se pár na Home skládá do jednoho
sloupce. Dotýká se to jen rámů galerie (stage 246 px), živé telefony
(360 px a víc) drží dva sloupce. Ověřeno `stul.js` (400 měření, 0 rozdílů)
a `shoda.js --prisne --skeu` (0 rozdílů).

## Přístupnost

Kontrast 4.5:1 měří `check.js` na pixelech. Cíle 44 px, focus visible
s akcentem, mřížka příspěvků jako jedna položka se shrnutím. Výjimka
`prefers-reduced-motion` zůstává Davidovým rozhodnutím z `03-design.md`
a měnit ji smí jen David.

## Ověřeno v této vlně, beze změny kódu

Akcent: mimo `etalon.css` neleží v živém kódu žádná modrá (`#006fee`
ani `#338ef7` jen ve dvou komentářích). Vše teče přes `var(--akcent)`.
Chipy: `Paid`, `Overdue` a další nesou vždy slovo, takže stav nestojí
na barvě samotné. Shell: glass dock má na telefonu i stole tutéž
translucenci a blur, skeu dock staví na wells a medailonu z tokenů.
Mřížka příspěvků: buňka je už pevných 11 bodů v atributech, parita hotová.

## Rozhodnutí pro Davida: šířka sloupců grafu

`.bars .bar` stále nese `flex: 1`, sloupce se tedy natahují s plochou.
Doktrína povoluje dvě cesty (méně měsíců, nebo vodorovný pás uvnitř
obalu) a volba mění, kolik informace je vidět. Brána `shoda.js` dnes
vyplňující buňky neposuzuje, takže jde o čistý stav. Tahle vlna na to
nesahá, protože sáhnout znamená vybrat za Davida.

## Záměrné kompromisy

1. Flipové klapky na Cash zůstávají, i když zbytek appky píše čísla
   ploše. Sjednocení je větší zásah do identity obrazovky.
2. Sémantické chipy (Paid, Overdue) si drží barvu proti větě v doktríně.
   Závažnost nese i slovo, takže informace nestojí na barvě samotné.
3. Tvarových rozdílů ve skle je 20, všechny výška tlačítek na Deadlines
   při zalomení na 402. Baseline bez změny hlásí totéž číslo, není to
   regrese. Oprava patří vlastní vlně, protože mění kompozici tlačítek.

## Změna v této vlně

`preview/screens/36-prehled.html`: jednotka u částky se neláme,
pár Runway a Jobs se pod 320 px skládá pod sebe. Sestaveno přes
`preview/build.py`. Strom navíc nese cizí necommitnuté ikonové úpravy
v `26-radar.html`, `30-report.html` a části `36-prehled.html`, na ty se
nesahalo a nepatří do této vlny.
