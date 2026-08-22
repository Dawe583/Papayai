# Upgrade: celá obrazovka, čistý text, hlubší design

Zadání ze 21. srpna, celé a doslova, protože z něj plyne všechno ostatní:

1. Text je "strasne namackany na sobe", a to konkrétně v přehledech na
   GitHubu.
2. V těch přehledech jsou "zbytecne informace" a "ten text o kazdem
   branchi, commitu a pushi je uplne zbytecne". Cíl: "co nejvice
   smysluplne vsude a hlavne jednoduche".
3. Verze pro PC má být "pres celou obrazovku a ne vsechno nahrnute
   doleva a vsechno strasne male".
4. Design vylepšit "daleko vice", protože zatím "jsi toho moc nepridal".
   Najít si knihovny s UI a UX součástkami, přidat interaktivní grafy,
   tabulky "a plno dalsiho co tam v aplikaci ma byt, nebo spise co uz
   tam je ale daleko vice to vylepsit designove".
5. Animace, efekty a interaktivní součástky běží "na uplne vsech
   zarizenich bez zadnych vyjimek" a "musis na 100% dodrzet".
6. Celá appka má mít "nadech apple designu, napriklad jako aplikace
   pocasi od applu", tedy jednoduchá, minimalistická, přehledná.

7. Celá appka musí být kompletně anglicky. Doplněno 21. srpna, až po
   sepsání zbytku zadání, takže se promítá do všech vln zpětně.

Doporučené knihovny podle Davidovy tabulky: shadcn/ui, Radix UI, Lucide,
TanStack Table, Recharts, TradingView Lightweight Charts (až později),
Motion, Sonner, cmdk. K nim platí i dřívější zadání na MUI a HeroUI.

## Čtyři věci, které se tímhle upgradem rozbít nesmí

Tohle nejsou zásady, jsou to měřené vlastnosti, které dneska platí,
a každá z nich má bránu.

**Jeden soubor, který jede z disku.** `/index.html` má 2,0 MB a otevře
se bez serveru, bez sítě a bez instalace. Skládá ho `preview/build.py`
z `preview/`. Sestavené soubory se nikdy neupravují ručně.

**Shoda telefonu se stolem.** `preview/shoda.js` porovnává 402 na 874
proti 1440 na 900 a hlídá tři míry: počet součástek každého druhu, tvar
součástky (výška na jeden bod, rádius na půl bodu, barvy na nulu)
a velikost buňky mřížky i sloupce grafu na celý bod. Dneska je 24 z 27
obrazovek bez jediného rozdílu.

**Osm bran do nuly.** `build.py`, `check.js`, `projdi.js`, `stul.js`,
`shoda.js`, `lovec/nasucho.js`, `tym/nasucho.js`, `ios/Papayai/nasucho.py`.

**Žádné pomlčky.** V obsahu repozitáře nesmí být U+2010 až U+2015 ani
U+2212. `build.py` na tom tvrdě padá.

## Rozhodnutí, která tenhle plán dělá, a proč

### 1. Celá obrazovka znamená VÍC SLOUPCŮ, ne větší písmo

Tohle je jádro celého upgradu a stojí za to ho vysvětlit, protože je
proti první intuici.

Dneska je na stole strop 858 bodů: čelo 564 plus bok 270 plus mezera 24.
Na monitoru 1920 měří plocha 1592 bodů, takže 734 bodů vpravo je holý
smalt. To je přesně to, co David popsal jako "vsechno nahrnute doleva".

Nabízí se to spravit zvětšením písma a součástek. **Neuděláme to a je
pro to důvod měřený, ne estetický.** Za prvé, `shoda.js` drží výšku
součástky na jeden bod. Větší tlačítko na stole je proti zadání "chci
aby na telefonu i pc vse vypadalo stejne, grafy a další", které David
dal dřív a nezrušil ho. Za druhé, ta samá brána drží sloupec grafu na
celý bod, protože roztažený graf byl původní stížnost. Za třetí,
a hlavně: **Apple to taky nedělá.** Počasí na Macu nemá větší kartu než
Počasí na iPhonu, má jich vedle sebe pět. Mail na Macu nemá větší řádek,
má tři sloupce. Zvětšit obsah je řešení pro dalekohled, ne pro monitor.

Plocha se proto přestaví na **modulární sloupec 270 s mezerou 24**.
Jeden sloupec je jedna dráha boku. ČELO bere dva sloupce, tedy 564,
což je přesně dnešní míra hlavního čtení. Počet sloupců je ten, který
se do plochy vejde:

| okno | plocha | sloupců | rozvržení |
| --- | --- | --- | --- |
| 1024 | 696 | 2 | jedna dráha, čelo přes obojí, dnešní stav |
| 1194 | 866 | 3 | čelo a jeden bok, dnešní stav |
| 1440 | 1112 | 3 | čelo a jeden bok, plus zbytek do mezer |
| 1680 | 1352 | 4 | čelo a dva boky |
| 1920 | 1592 | 5 | čelo a tři boky |

Sloupce jsou `minmax(270px, 1fr)`, takže poslední zbytek se rozpustí do
šířky sloupců a ne do prázdna vpravo. `shoda.js` to dovoluje výslovně:
"Počet drah rozvržení" a "Šířka plochy" jsou v jejím oddílu o tom, co
se lišit smí.

Z toho ale plyne úkol, který se nedá obejít: **obrazovka musí mít čím ty
sloupce naplnit.** Dneska má bok jen 13 obrazovek z 27 a skoro všechny
jenom jeden. Wave 2 proto není kosmetika, je to hlavní práce: každá
obrazovka dostane tolik postranních bloků, aby na 1920 nezůstal ani
jeden sloupec prázdný, a všechny ty bloky musí být čtení, které tam
patří, ne výplň.

### 2. Knihovny se nedají nainstalovat, tak se přepíšou

shadcn/ui, Radix, TanStack Table, Recharts, Motion, Sonner i cmdk jsou
balíčky pro React. Papayai je jeden soubor bez Reactu, bez sestavovacího
řetězce a bez `node_modules`. Nainstalovat je znamená přepsat 27
obrazovek a 19 modulů, tedy 18 338 řádků, do Reactu, přidat bundler
a ztratit vlastnost "otevře se z disku". To se nestane.

**Udělá se to, co repozitář už jednou udělal s MUI a HeroUI.**
`preview/knihovna.html` dneska nese 21 rodin součástek přepsaných do
tokenů Papayai, a přesně tak se poberou i nové knihovny. Rozdíl je, že
tady se nepřebírá vzhled, ale CHOVÁNÍ, a to se z obrázku opsat nedá.
Agenti si proto zdroj stáhnou:

```
cd "$SCRATCHPAD" && npm pack cmdk sonner @radix-ui/react-dialog \
    @tanstack/table-core recharts motion lucide-static
```

Registr je z tohohle stroje dostupný, ověřeno (`npm view cmdk version`
vrátilo 1.1.1, `registry.npmjs.org` odpovídá 200). **Rozbalené balíčky
zůstávají ve scratchpadu a do repozitáře nesmí ani jeden soubor.**
Do repozitáře jde jen přepis do vanilla JS a CSS, s poznámkou, ze které
knihovny a verze chování pochází, stejně jako to dneska dělá
`knihovna.html` u MUI 9.3.1 a HeroUI 2.4.26.

### 3. Apple nádech se dá popsat čísly

"Jako Počasí od Applu" není nálada, jsou to konkrétní vlastnosti a dají
se změřit:

| Vlastnost | Jak se pozná | Co z ní plyne pro Papayai |
| --- | --- | --- |
| Obsah nese sám sebe | Žádný rám kolem ničeho, hrana jen tam, kde končí materiál | Zrušit zbylé obrysy, které nic nedělí |
| Jedno číslo vládne | Na kartě je jedna velká hodnota a k ní tichý popisek | Hero zůstává 3,75rem, konkurenti se ztiší |
| Materiál, ne textura | Průsvitná vrstva s rozostřením pod ní, ne kresba na povrchu | Lišta, plachta a dialog dostanou vrstvu |
| Prostor místo linek | Oddíly dělí vzduch, ne čáry | Zúžit počet rytých linek, rozšířit odstup |
| Jeden akcent | Barva nese jednu věc, zbytek je tuš | Zelená mřížka a akcent zůstávají, nic dalšího |
| Pohyb má hmotu | Pružina, ne lineární přechod, a nikdy jen posun | Přepsat časování na pružiny |

### 4. Animace všude a bez výjimky už platí, doloží se to

`prefers-reduced-motion` v repozitáři není ani jednou jako pravidlo,
jen dvakrát jako komentář o tom, že se vědomě ignoruje
(`etalon.css:625`, `pohyb.css:1047`). Zadání je tedy splněné a upgrade
ho nesmí porušit. Přibude k němu brána: každá nová rodina součástek
musí mít pohyb při příchodu, při stisku a při změně stavu, a kdo ho
nemá, ten sestavení neprojde.

### 5. Anglicky je jenom to, co je vidět

Rozsah David potvrdil: **texty v appce ano, komentáře v kódu a docs ne.**
Komentáře řídí `CLAUDE.md` a jsou to pracovní poznámky, ne appka;
přepsat 18 338 řádků českých komentářů by stálo víc než celý zbytek
upgradu a nikomu by to nic nepřineslo.

Appka je přitom už dneska půl anglicky a nikdo si toho nevšiml: jména
modulů v liště jsou Home, Cash, Runway, Jobs, Inbox, Search, Clients,
Pending, Radar, GitHub, Report a Settings. Česky je tělo, tedy věty,
prázdné stavy, hlášky a popisky.

Formátování jde na anglické, **měna zůstává Kč.** David to potvrdil a má
to důvod: fakturuje se v korunách a CZK na faktuře pro českého klienta
vypadá jako cizí měna.

| Co | Dneska | Nově |
| --- | --- | --- |
| Datum dlouhé | 15. srpna | August 15 |
| Datum krátké | 15. 8. | Aug 15 |
| Měsíc na osu | srp | Aug |
| Číslo | 43 773 | 43,773 |
| Částka | 43 773 Kč | 43,773 Kč |
| Množné číslo | 1 den, 2 dny, 5 dní | 1 day, 2 days |
| Relativní čas | před 3 dny | 3 days ago |
| Jazyk stránky | `lang="cs"` | `lang="en"` |

České množné číslo má tři tvary (jedna, dva az čtyři, pět a víc)
a nese ho funkce `kusy()` v modulech a `dnu()` v `data.js`. Anglické má
dva. **Ten rozdíl se nesmí přepsat v každém modulu zvlášť**, jinak
vznikne dvacet různých pravidel. Sjednotí ho agent A3 do jedné funkce
a moduly ji jen volají.

## Vlny a týmy

Třináct agentů ve čtyřech vlnách. **Vlastnictví souboru je výhradní:**
v jedné vlně smí do jednoho souboru psát právě jeden agent. Kdo potřebuje
cizí soubor, čte ho a napíše si požadavek do zprávy, neupravuje ho.

Každý agent má povinné čtení: `CLAUDE.md`, `docs/03-design.md`,
`docs/16-backlog.md` a tenhle soubor. Každý agent píše česky, komentuje
PROČ a ne CO, uvádí naměřená čísla a nepíše pomlčky.

### Vlna 0: základ. Dva agenti, souběžně

Bez téhle vlny nemá zbytek kam stavět.

**A1 Deska.** Vlastní `preview/app.css` a `preview/build.py`.

- Přestavět stolní rozvržení na modulární sloupec 270 s mezerou 24
  podle tabulky výš. Sloupce `repeat(auto-fill, minmax(270px, 1fr))`,
  ČELO přes dva, každý `.deska-bok` přes jeden.
- Zrušit strop `--mera-deska: 858px` u širokého obsahu (tabulka, graf,
  mřížka roku, kartotéka) a nahradit ho rozpětím přes všechny sloupce.
- Nechat `--mera-text: 444px` na próze beze změny. Řádek delší než 75
  znaků se nečte líp jen proto, že je na něj místo.
- Doplnit pravidla proti mačkání textu v úzké dráze: `overflow-wrap:
  anywhere` na jména repozitářů a cesty, `hyphens: auto` s `lang="cs"`
  na prózu, a minimální `line-height` 1,45 na všem, co je v boku.
- Do `build.py` předem zaregistrovat soubory, které vzniknou ve vlně 1,
  jako prázdné plnohodnotné vrstvy: `preview/soucastky.js`,
  `preview/kresba.js`, `preview/tabulka.js`, `preview/povel.js`,
  a do `VRSTVY` přidat `tabulka.css` a `povel.css`. **Prázdné soubory
  se založí v téhle vlně**, aby do `build.py` ve vlně 1 nesahal nikdo.
- Hotovo, když: `python3 preview/build.py` projde, `stul.js` má nula
  problémů na všech pěti šířkách a na 1920 není vpravo od obsahu víc
  než 40 bodů prázdna.

**A2 Rytmus.** Vlastní blok tokenů v `preview/etalon.css`.

- Projít žebřík odstupů, rádiusů a elevace a naklonit ho k Apple sazbě:
  míň linek, víc vzduchu. Konkrétně: zvýšit svislý odstup mezi oddíly
  obrazovky a snížit počet rytých linek, které nic nedělí.
- Zavést vrstvu materiálu jako token: průsvitnost plus `backdrop-filter:
  blur()` v obou skinech, pro lištu, plachtu a dialog. Tohle je jediná
  nová vizuální kvalita, kterou vlna 0 přidává.
- **Nesahat na výšky součástek ani na `.hero`.** Obojí drží `shoda.js`
  na jeden bod a vlna 0 nemá důvod tu bránu rozhoupat.
- Hotovo, když: `check.js` má nula problémů a nula textu pod laťkou,
  `shoda.js` nemá ani jeden rozdíl tvaru navíc proti dnešku.

### Vlna 0,5: jazyk. Jeden agent, až po A1

Musí běžet AŽ za A1, protože oba potřebují `preview/build.py`.

**A3 Jazyk.** Vlastní `preview/data.js`, `preview/build.py`,
`manifest.webmanifest`, `sw.js` a `preview/app.js`.

- Přepsat formátovou vrstvu v `data.js` (řádky 1465 az 1530) na
  anglickou podle tabulky výš. Je to jedno místo a jde přes celou appku:
  `MESICE`, `MESICE_1`, `MESICE_3`, `DNY`, `DNY_2`, `cislo()`,
  `datum()`, `datumKratce()`, `dnu()`, `predDny()`, `zbyva()`, `pred()`.
  **Jména funkcí zůstávají česká**, mění se to, co vracejí. Přejmenovat
  je znamená sáhnout do všech devatenácti modulů a to je práce vlny 2.
- Zavést jednu sdílenou funkci pro anglické množné číslo a vystavit ji
  na `window.Etalon.D`, aby ji moduly mohly volat místo vlastního
  `kusy()`. Do vlny 2 pak jde jen záměna volání.
- `lang="cs"` na `lang="en"` v `build.py` (řádky 608 a 849)
  a v `manifest.webmanifest`.
- Přeložit rám: `app.js` (hlášky, lišta, pata, náběh), `build.py`
  (`POPISKY`, `SEKCE`, hlavička galerie), `manifest.webmanifest`, `sw.js`.
- **Napsat glosář** do `docs/21-slovnik.md`: dvousloupcová tabulka
  českého a anglického termínu pro doménová slova, která agenti vlny 2
  budou překládat. Nejméně: zakázka, nabídka, slib, záloha, doplatek,
  fáze, předání, zůstatek, odtok, běh, rozdělovník, úkon, revize,
  snímek, prahy, laťka, deska, dráha, plachta. Bez glosáře přeloží čtyři
  agenti totéž slovo čtyřmi způsoby.
- Hotovo, když: v sestaveném `index.html` není mimo komentáře žádné
  české slovo z rámu, datum se píše `Aug 15`, číslo `43,773`, částka
  pořád s `Kč`, a všech osm bran je na nule.

### Vlna 1: součástky. Šest agentů, souběžně

Každý si stáhne zdroj své knihovny do scratchpadu, přečte chování
a přepíše ho do vanilla. Do repozitáře nejde žádný cizí soubor.

**B1 Součástky.** Vlastní `preview/knihovna.css`, `preview/knihovna.html`,
`preview/soucastky.js`. Zdroje: shadcn/ui, Radix UI.

Přepsat chování Radixu, protože právě to dneska v appce chybí:
past na zaostření v dialogu, vrstva, která se zavírá klávesou Escape
a ťuknutím vedle, putovní `tabindex` ve skupině tlačítek a v záložkách,
hledání psaním v nabídce, skupina nápověd se sdíleným zpožděním,
a `aria` role u všech tří. K tomu z shadcn/ui přebrat recepty na
součástky, které v `knihovna.html` zatím nejsou: `Sheet`, `Drawer`,
`Command`, `Combobox`, `DataTable`, `Calendar`, `HoverCard`,
`ScrollArea`, `Resizable`, `Toggle`, `Collapsible`, `AspectRatio`.
Každá rodina jde do `knihovna.html` ve všech stavech a v obou skinech,
protože tak je psaná celá vzorník.

Hotovo, když: v `knihovna.html` je nejméně 33 rodin (dnes 21), každá
má pohyb při příchodu i stisku, `projdi.js` má nula chyb a dialog se dá
projít a zavřít jenom klávesnicí.

**B2 Grafy.** Vlastní `preview/grafy.css`, `preview/moduly/05-graf.js`,
`preview/kresba.js`. Zdroj: Recharts.

Z Rechartu přebrat anatomii grafu, ne jeho kód: osa s popisky, tiché
vodicí linky, bublina s hodnotou při najetí i při dotyku, legenda,
plocha pod čárou s přechodem, a prázdný stav, který není nula. Přidat
typy, které appka nemá: čára, plocha, jiskra do řádku seznamu, prstenec
pro podíly a hustota pro mřížku roku. **Sloupec grafu si nesmí změnit
velikost mezi telefonem a stolem**, hlídá to `shoda.js` na celý bod.
Interaktivita jde do bubliny a do zvýraznění, ne do rozměru.

Hotovo, když: každý graf v appce má bublinu s hodnotou fungující na
dotyk i myší, `shoda.js` hlásí nula rozdílů na bod, a `stul.js` nula
problémů.

**B3 Tabulky.** Vlastní `preview/tabulka.js` a `preview/tabulka.css`.
Zdroj: TanStack Table (`@tanstack/table-core`).

Přepsat model, ne komponentu: definice sloupce, řazení podle sloupce
včetně tří stavů, filtr nad sloupcem, stránkování, přilepená hlavička
a řádek jako odkaz. Tabulka se musí umět chovat na telefonu, kde se
sloupce nevejdou: pod prahem se z řádku stane dvouřádková položka
seznamu, což je totéž, co dnes dělá Rozdělovník ručně.

Hotovo, když: Rozdělovník a Report jedou přes nový model, `shoda.js`
má na nich nula rozdílů počtu, a řazení i filtr fungují klávesnicí.

**B4 Pohyb.** Vlastní `preview/pohyb.css` a `preview/pohyb.js`.
Zdroj: Motion.

Přepsat časování na pružiny s tuhostí a tlumením místo `cubic-bezier`
tam, kde se něco chytá a pouští: plachta, dialog, medailon, přepínač,
karta při stisku. Přidat postupný náběh seznamu (`stagger`) a plynulý
přesun prvku mezi dvěma stavy. **Žádné `prefers-reduced-motion`**,
platí zadání ze 100 procent zařízení. Doplnit pohyb tam, kde dneska
není: prázdné stavy, chybové hlášky, přepnutí polohy grafu, řazení
tabulky.

Hotovo, když: každá obrazovka má při příchodu pohyb, žádný přechod není
delší než 420 ms, a `projdi.js` má nula chyb.

**B5 Povel a hlášky.** Vlastní `preview/povel.js` a `preview/povel.css`.
Zdroje: cmdk, Sonner.

Povelová paleta na Cmd K a Ctrl K: hledá přes obrazovky, moduly,
zakázky, klienty a úkony, řadí podle skóre jako cmdk, ovládá se šipkami
a Enterem, na telefonu se otevírá z lišty. Hlášky jako stoh podle
Sonneru: nejvýš tři vidět, starší se skládají pod ně, samy odcházejí,
dají se odsunout tažením. Nahrazuje dnešní `.hlaska`, která umí jednu.

Hotovo, když: paleta najde obrazovku i zakázku do dvou písmen, jde
ovládat jenom klávesnicí, a tři hlášky za sebou se poskládají a odejdou
bez skoku.

**B6 Ikony.** Vlastní `preview/icons.js`. Zdroj: `lucide-static`.

Sjednotit sadu na geometrii Lucide: tah 2 body, zaoblené konce, mřížka
24. Doplnit ikony, které moduly dneska kreslí vlastní cestou. **Kopírovat
se smí jenom Lucide** (licence ISC), Apple SF Symbols v žádném případě.

Hotovo, když: každá ikona v appce má tentýž tah a tutéž mřížku,
a `check.js` má nula problémů.

### Vlna 2: obrazovky. Čtyři agenti, souběžně

Tady se z upgradu stane appka. Každý agent dostane skupinu obrazovek
a v ní má výhradní právo zápisu do fragmentu i do modulu.

Společné zadání pro všechny čtyři:

- **Naplnit sloupce.** Na 1920 nesmí na obrazovce zůstat prázdný sloupec.
  Do boku patří kontext ke hlavnímu čtení, ne výplň: čísla, ze kterých
  se hlavní číslo skládá, poslední změny, fronty, prázdné stavy.
- **Zkrátit text.** Věta, která opakuje to, co je vidět z čísla vedle ní,
  se maže. Věta delší než dva řádky v boku se buď zkrátí, nebo jde do
  čela.
- **Nasadit nové součástky** z vlny 1 tam, kde si obrazovka dneska
  kreslí něco vlastního.
- **Přeložit do angličtiny** každý text ve svých fragmentech i modulech,
  podle glosáře `docs/21-slovnik.md` od A3. Volání vlastního `kusy()`
  nahradit sdílenou funkcí z `data.js`. Komentáře v kódu zůstávají česky.
- **Nechat shodu na nule.** Po každé obrazovce spustit `shoda.js` na ni.

**C1 GitHub a Home.** Vlastní `preview/screens/32-github.html`,
`preview/screens/36-prehled.html`, `preview/moduly/72-github.js`,
`preview/moduly/08-prehled.js`.

Tenhle agent řeší Davidovu stížnost přímo, tak má zadání nejtvrdší.

- **Smazat `subCloveka()`** (`72-github.js:846`) celou. Věta "Naposledy
  15. 8. ve větvi claude/graphify-install-setup-vjir16 v Dawe583/dsakapp.
  1 sloučený PR, 3 dny práce." je přesně ten text, který David označil
  za úplně zbytečný. Zbude jméno a číslo.
- **Zkrátit řádek repozitáře** (`72-github.js:461`). Dnes zní
  "19 commitů, 43 773 řádků přidáno, 1 182 ubráno" a v boku o 270 bodech
  se láme do čtyř řádků. Nově jméno vlevo, jedno číslo vpravo, objem
  jiskrou z B2. Jméno se láme přes `overflow-wrap`, ne uprostřed slova
  na náhodném místě.
- **Zrušit `objemPolozky()`** (`72-github.js:1009`) a větu "i z větví
  pull requestů". Kdo to potřebuje vědět, ten to najde v nápovědě
  oddílu, ne u každého řádku.
- Projít celou obrazovku a smazat každou větu, která říká to, co je
  vidět. Cíl je obrazovka, ze které se dá přečíst stav za tři vteřiny.
- Home dostane tolik postranních bloků, aby na 1920 zaplnila pět
  sloupců, a zůstane jednodráhová na telefonu.

Hotovo, když: na GitHubu není ani jedna věta o větvi, commitu nebo
pushi, žádný řádek v boku se neláme do víc než dvou řádků, a `shoda.js`
hlásí na obou obrazovkách nula rozdílů.

**C2 Peníze a Runway.** Vlastní `09-kasa`, `14-kasa-rok`, `15-faktura`,
`23-vyhled`, `28-scenarios`, `24-terminy` a moduly `20-penize`,
`60-vyhled`, `70-terminy`, `85-scenarios`.

Runway má dneska na 1920 zaplněné dva sloupce z pěti, viz Davidův
snímek: pod hlavním číslem je prázdno přes celou pravou půlku. Sem
patří rozpad zůstatku, nejbližší termíny, vážená pipeline po fázích
a graf předpovědi z B2. Deadlines a Runway mají navíc rozdíl počtu
v `shoda.js`, tak ho tenhle agent srovná na nulu.

**C3 Obchod a Jobs.** Vlastní `04-zakazky`, `05-zakazka`,
`06-nova-zakazka`, `17-klienti`, `18-klient`, `19-nabidky`, `20-sliby`,
`26-radar`, `27-outreach` a moduly `40-obchod`, `90-radar`,
`95-outreach`.

Kartotéka klientů jde na nové sloupce, seznam zakázek dostane tabulku
z B3 s řazením a filtrem, detail zakázky dostane osu fází s pohybem
z B4.

**C4 Capture, Tým a Rám.** Vlastní `10-zapis`, `11-hromadka`,
`12-hledani`, `29-board`, `30-report`, `31-ukony`, `33-pripojeni`,
`34-prihlaseni`, `22-data`, `13-nastaveni`, `21-uvod`, `02-nabidka`
a moduly `30-zapis`, `70-board`, `75-report`, `78-ukony`,
`73-pripojeni`, `74-ucet`, `50-system`.

Hledání se propojí s povelovou paletou z B5, Rozdělovník a Report jedou
přes tabulku z B3, Knihovna součástek dostane nové rodiny z B1.
`35-knihovna.html` patří B1, ne sem.

### Vlna 3: brány. Jeden agent

**D1 Brány.** Vlastní `preview/check.js`, `preview/projdi.js`,
`preview/stul.js`, `preview/shoda.js` a smí sáhnout kamkoli, když
opravuje pád brány.

- Spustit všech osm bran a srovnat je do nuly.
- Přidat do `check.js` měření mačkání: řádek, který má `line-height`
  pod 1,35, nebo prvek, jehož text přetéká rodiče, je nález. Tohle je
  brána proti tomu, aby se Davidova stížnost číslo 1 vrátila.
- Přidat do `stul.js` měření prázdna: na 1920 nesmí být vpravo od
  obsahu víc než 40 bodů holé plochy. Brána proti návratu stížnosti
  číslo 3.
- Přidat do `projdi.js` měření pohybu: každá rodina součástek
  v `knihovna.html` musí mít nenulovou dobu přechodu při stisku.
  Brána proti návratu stížnosti číslo 5.
- Zapnout `shoda.js --prisne`, jakmile jsou Runway, Deadlines
  a Knihovna součástek na nule. Tohle je úkol 3 z backlogu a tenhle
  upgrade je první příležitost, kdy se dá splnit.

## Co tenhle plán vědomě nedělá

**TradingView Lightweight Charts se nenasazuje.** David sám napsal
"Použil bych později, pokud QuantX skutečně zobrazí ceny, svíčky nebo
trading data". Papayai svíčky nezobrazuje a vyrobit je z plateb za
zakázky by znamenalo kreslit graf, který nic neměří.

**React nepřichází.** Důvod je v oddílu 2 výš a je to měřené číslo,
ne názor: 18 338 řádků vanilla kódu a vlastnost "otevře se z disku".

**Skin se nemění.** Den a Noc zůstávají, akcent zůstává, zelená mřížka
zůstává. Apple nádech je o prostoru a materiálu, ne o nové paletě.

**Hodinová sazba se nevrací** a evidence hodin taky ne. Obojí je
škrtnuté Davidovým zadáním ze 16. a 20. srpna.

## Co na plánu našla revize, 22. srpna

Plán proběhl a dva revizoři pak četli, co z něj v repozitáři doopravdy
stojí. Dvě věci nesedí a je poctivější je dopsat sem než opravit
potichu.

**Seznam souborů u agenta C3 je vedle.** Plán mu dává `40-obchod`, ale
zakázky ten modul nekreslí; kreslí je `preview/moduly/10-cas.js`, řádky
370 a 638. Agent, který měl seznamu zakázek dát tabulku z B3, tedy
dostal do vlastnictví soubory, ve kterých ta obrazovka není, a tabulku
seznam nedostal. Je to nejlepší doklad, proč se vlastnictví souboru má
před vlnou ověřit greppem, ne odvodit ze jména modulu.

**B4 a doktrína si odporují o strop pohybu.** B4 žádá "žádný přechod
není delší než 420 ms", `docs/03-design.md` staví strop na 0,45 s
(řádky 667 a 937). Jediný přechod v repozitáři mezi těmi dvěma čísly je
srpek skinu (`app.css:743`), a ten je na 0,45 doladěný schválně, včetně
zpoždění paprsků sražených tak, aby poslední doběhl přesně tam.
Doktrína má přednost, takže zůstal; kdyby měl platit plán, je to změna
doktríny, ne oprava vady.

**Knihovna se stavěla rychleji, než se nasazovala.** Vlna 1 postavila
`tabulka.js`, `kresba.js` i `povel.js` a všechny tři prošly vlastními
branami. Vlna 2 pak obrazovky přepsala na nové sloupce a nový vzhled,
ale k VOLÁNÍ těch modulů na šesti slíbených místech nedošlo. Report je
toho učebnicový případ: převzal třídu `q-tabulka`, tedy kabát z B3,
a řazení si psal vlastní.

Plyne z toho pravidlo pro příští plán: věta "Hotovo, když" se nesmí dát
splnit tím, že modul existuje. Musí se ptát, kdo ho volá, protože jinak
je zelená brána u knihovny a mrtvý kód v appce totéž číslo.
