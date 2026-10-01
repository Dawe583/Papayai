# Materiály Papayai

Stav k 1. říjnu 2026. Papayai má dvě vrstvy a jednu kůži. Vrstvy nejsou
dvě vzhledy a kůže není dvě. Zdroje vět jsou stránky Apple Human
Interface Guidelines; odkaz na sekci je v `.agents/skills/apple-hig/SKILL.md`.

## 1. Dvě vrstvy, ne dvě kůže

> "Liquid Glass forms a distinct functional layer for controls and
> navigation elements - like tab bars and sidebars - that floats above the
> content layer, establishing a clear visual hierarchy between functional
> elements and content."

> "**Don't use Liquid Glass in the content layer.** [...] Instead, use
> standard materials for elements in the content layer, such as app
> backgrounds."

| Vrstva | Jazyk | Kdo ji kreslí | Co na ní smí být |
| --- | --- | --- | --- |
| Funkční | `--lg-*`, sklo | `preview/liquid-vrstva.css` | dock, lišta záložek, toolbar, segment, jezdec, plovoucí tlačítko, překryvné menu |
| Obsahová | `--mat-*`, standardní materiály | `preview/neu.css` | karty, seznamy, tabulky, pole, studny, překryvné vrstvy |

Rozdíl není vkus, je to vrstva. Karta v obsahové vrstvě nese
`--mat-regular` (`preview/neu.css:160-163`) a **nemá** žádný
`backdrop-filter`. Brána `layer` padá na každý skleněný prvek v obsahové
vrstvě, brána `sklo-na-skle` padá na sklo na skle.

Starší zápis tohoto souboru popisoval druhou kůži, kterou zapínala třída
`plochy` na `<body>`. **Třída `plochy` se dnes na těle stránky nepřidává.**
`preview/app.js:2315` třídy vyčistí, `:2316-2321` nasadí jedinou z
`skin-den` a `skin-noc` podle volby, jinak pod systémem. Zbylá uložená
hodnota `plochy` v zařízení je jen migrace starší instalace
(`preview/data.js:630` a `:6312-6318`) a kůži už neřídí.

## 2. Funkční vrstva: sklo

### 2.1 Jediný nosič skla

Sklo má v repu jediný soubor, `preview/liquid-vrstva.css`, a jednu
podmínku: navíc třída `liquid` na těle. Bez ní je soubor ztotožněný se
zemí. Vlastní `--lg-` tokeny si nedefinuje, čte je z
`preview/design-system.css`; dvě sady `--lg-` v repu by byly chyba.

### 2.2 Kde sklo je

Nosiči jsou vyjmenovaní v tomhle souboru doslova: dock, jeho toolbar,
hlavičkové toolbary konzole a CRM, plovoucí tlačítko a překryvná menu,
plus segment, jezdec a lišta záložek. **Naměřeno 29. září 2026 v Chromiu
na sestaveném `index.html`, 1440 x 900, sklo zapnuté a všechny obrazovky
zapnuté: 146 nosičů.** Jde o záznam měření, ne o laťku. Laťkou je počet
skleněných prvků mimo funkční vrstvu, a ten je nula.

### 2.3 Přepínač

Přepínač je v Nastavení a je to živý ovladač, ne mrtvý řádek
(`preview/screens/13-nastaveni.html:722-725`). Výchozí stav je **zapnuté
sklo** (`preview/data.js:255`), rozhodnutí D29
(`docs/rebuild/decisions.md:604-614`). Klíč `liquid` je v `ZARIZENI_KLICE`
(`preview/data.js:630`), takže volba přežije restart, a třídu nasazuje
`preview/app.js:2336`. Brána, která to hlídá, je `liquid-zapnuti`: klikne
na přepínač v živém prohlížeči a ověří, že se změní podklad i rozostření
docku.

Přepínač nepřepíná kůži. Kůže je jedna.

### 2.4 Varianta

Jen **regular**. `clear` nemá v repu nosič, protože by potřeboval
podkladovou vrstvu s obrázkem nebo videem, a tu Papayai nemá. Rozhodnutí
a jeho odůvodnění jsou v komentáři před `:root` v
`preview/design-system.css`.

### 2.5 Podmínky přístupnosti

Každé skleněné pravidlo má větev pro `prefers-reduced-transparency:
reduce`, `prefers-contrast: more` a `forced-colors`
(`preview/liquid-vrstva.css:316-435`). Není to volitelné. Větvi
`prefers-reduced-transparency` se přepojí všechny čtyři `--mat-*` na
neprůhlednou `--material-plna`, která je záměrně literál, aby nevznikl
kruhový odkaz tokenů.

## 3. Obsahová vrstva: čtyři standardní materiály

### 3.1 Čtyři materiály

> "Apple platforms feature two types of materials: Liquid Glass, and
> standard materials." Standard materiály jsou **ultra-thin, thin,
> regular (default), thick**, "which you can use in the content layer to
> help create visual distinction."

| Token | Den | Noc | Co na něm je |
| --- | --- | --- | --- |
| `--mat-ultrathin` | bílá 0,14 | `rgb(28,28,30)` 0,14 | podklad stránky (`--neu-bg`), ne samotná obrazovka |
| `--mat-thin` | bílá 0,28 | `rgb(28,28,30)` 0,28 | překryvné menu v denním zobrazení |
| `--mat-regular` | bílá 0,42 | `rgb(28,28,30)` 0,42 | karta, dialog, plachta, štítek |
| `--mat-thick` | bílá 0,62 | `rgb(28,28,30)` 0,62 | plné tlačítko, noční překryv, vybraný segment |

Opačnost a krytí jdou proti sobě: silnější materiál dává lepší kontrast
textu, slabší člověka nechává vidět, co je pod ním. Výběr podle potřeby,
ne podle efektu.

**Podklad obrazovky je jedinou výjimkou, která se dá změřit.** Materiál
barvou propouští a nad čím propouštět, musí mít tón. Rám telefonu v náhledu
stojí na `linear-gradient(145deg, #383838, #050505)`
(`preview/etalon.css:1841`) a propustný bílý podklad pod ním nechával
prosáknout téměř celou černotu; brána `check` z toho hlásila 99 nálezů
textu pod laťkou s poměrem 1,03:1 až 1,27:1. Podklad aplikace proto nese
tón, ne materiál (`preview/neu.css:132-152`). Platí to jako materiál, ne
jako výplň.

### 3.2 Popisky

> "Labels and fills both have several levels of vibrancy. The name of a
> level indicates the relative amount of contrast between an element and
> the background."

Tři úrovně, jedna barva na kůži. `--mat-label-1` je barva inkoustu kůže,
`-2` a `-3` jsou jeho odstíny. Obsahová vrstva tedy nemění barvu popisku,
mění plochu pod ním. Úroveň **quaternary** se nepoužije, protože jí HIG
zakažuje na `thin` a `ultraThin`, které v repu jsou.

### 3.3 Výplně

Tři úrovně, jedna barva. Výplň je **výplň na materiálu**, ne materiál:
pole, tlačítko, drážka přepínače a hlavička tabulky nesou
`--mat-fill-1`. Nejslabší `--mat-fill-3` je dnes bez spotřebovatele a je
to schod, ne chybějící kámen.

### 3.4 Oddělovač

Jedna hodnota, protože "separators have one level". `--mat-separator`
drží obrys karty, tabulky i pole a proti všem čtyřem materiálům měří
1,78:1 až 1,83:1, takže funguje na všech, ne jen na jednom.

### 3.5 Který stupeň kam patří

Překryvné vrstvy berou stupeň podle tabulky materials: světlý překryv
`thin`, neutrální překryv `regular`, překryv v noci `thick`
(`preview/neu.css:372-384`). Karta, seznam a plát nesou `regular`
(`preview/neu.css:160-163` a `preview/surface.css:537-545`).

## 4. Kůže

Jedna, monochromatická. Den a Noci řídí třída na těle
`body:is(.skin-den,.skin-noc)`. Akcent je barva inkoustu kůže,
`--akcent: var(--neu-ink)` (`preview/neu.css:107`), ne druhá dekorativní
barva; rozhodnutí D28 (`docs/rebuild/decisions.md:591-602`). Zaostření má
vlastní token `--neu-focus`, a to je jediné, co v kůži smí být modré.

Zaoblení má dvě škály z tokenů, `--lg-radius-*` 8, 12, 16, 24, 32 a 999
(`preview/design-system.css:163-168`) pro funkční vrstvu a
`--neu-radius-s/m/l/plny` 12, 18, 28 a 999 (`preview/neu.css:38`) pro
obsahovou. HIG jedno číslo pro rádius neudává.

## 5. Elevace

Stín je v Papayai **vždy token**, nikdy číslo v bodech. Žebřík má dvě sady,
`preview/elevace.js`: `ELEVACE_SKLO` pro dnešní vzhled a `ELEVACE_SKEU`
se svou noční sadou, obě složené do `ELEVACE`. Stropy receptů mimo žebřík
jsou rohatky, ne cíle: `STROP_MIMO` 11, `STROP_MIMO_SKLO_APPKA` 13 a
`STROP_MIMO_SKEU` 2.

Že v repu nejsou tři vzhledy, drží brána `elevace` sama: běží ve dvou
režimech, `app skin-den liquid` a `app skin-noc liquid`
(`preview/elevace.js:700-703`). Žádný režim s `plochy` tam není.

Stíny maže reset v `preview/pohyb.css:1464-1468` na kůži i na `::before`
a `::after`. Tenhle reset **zůstává**, i když plán
`docs/apple-plans/01-materials.md` krok 7 počítal s jeho zrušením.
Rozhodnutí D37 (`docs/rebuild/decisions.md:766-786`) říká proč: pod
kůžovým selektorem je 350 deklarací s `!important` a jen 137 z nich nese
token žebříku, takže je nelze přehlasit vahou, musely by se přepočítat po
jedné.

## 6. Co zbylo z reliéfu

Tato část je historie, ne návod. Zapisuje se, aby nikdo nevrátil starý
systém v dobré víře, že opravuje regresi.

Stupnice pěti úrovní, ZEM, PLÁT, LIST, STUDNA, KLÁVESA, vznikla ve vlně
15 jako **materiál**, ne jako elevace, a měla vlastní výplň, vlastní roli
a odpověď na otázku, co na ní smí ležet. Jména se dodnes opakují v
komentáři `preview/app.css:1853-1875`, takže nezmizela.

**Co z ní dnes platí:**

- Názvy úrovní se v kódu používají jen v tomhle komentáři, jako slovník
  dráh.
- Tokeny `--sk-*` v `preview/neu.css:50-53` a `:102-106` existují dál, ale
  `preview/surface.css:543-559` jim přiřadí buď `none`, nebo hodnotu
  z `--mat-*`. **Reliéf se v obsahové vrstvě nekreslí.**
- Tři zápisy bez spotřebovatele (`--sk-klavesa`, `--sk-klavesa-barva`,
  `--sk-lis`) se nesmí vrátit jako kresba; důvod je zapsaný v
  `preview/neu.css:54-101`.

**Co se nevrátí:**

- Třída `plochy` na těle stránky. Nepřidává se nikde
  (`preview/app.js:2310-2336`).
- Kůže jako přepínatelný stav. Přepínač v Nastavení řídí sklo, ne kůži.
- Karta, seznam nebo dialog s inset reliéfem. Brána `material` padne na
  každý inset stín v obsahové vrstvě.
- Zaoblení jako nositel fyzikální role. Dnes zaoblení znamená roli
  součástky, ne její hloubku.

Záznamy měření z té doby zůstávají v archivech a v `tasks/todo.md`. Tento
soubor je neopakuje, protože číselně nejsou dnešní mírou.

## 7. Brány, které materiál drží

| Tvrzení | Klíč |
| --- | --- |
| Čtyři standardní materiály v obsahové vrstvě, ne reliéf | `material` |
| Sklo jen ve funkční vrstvě | `layer` |
| Skleněný prvek bez skleněného předka | `sklo-na-skle` |
| Živý přepínač skla v Nastavení | `liquid-zapnuti` |
| Stíny mimo žebřík proti rohatce | `elevace` |
| Počet výrazných tlačitek proti rohatce | `prominence` |
| Zvýšený kontrast a omezená průhlednost na skle | `vzhled` |

Seznam je `prime/brany.js`, ne tento odstavec.

## 8. Kde jsou zdroje

- `--mat-*` a jejich odůvodnění: `preview/design-system.css`, oddíl
  "Obsahová vrstva, čtyři standardní materiály" a jeho noční kopie.
- Kresba obsahové vrstvy: `preview/neu.css`, pravidla pod
  `body:is(.skin-den,.skin-noc)`.
- Přepis starších `--sk-*` na `--mat-*`: `preview/surface.css`.
- Sklo: `preview/liquid-vrstva.css`.
- Žebřík a stropy: `preview/elevace.js`.
- Rozhodnutí: `docs/rebuild/decisions.md`. D12 (27. září), D14 a D26
  (29. září, odchod neumorfismu z `main`), D28 a D29 (30. září), D31
  (průhledné tokeny), D34 a D37 (1. října, reset stínů).