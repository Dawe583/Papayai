# Rozhodnutí k novému vzhledu Papayai

Tento soubor obsahuje pouze aktivní návrhová rozhodnutí z posledních sedmi
dnů. Starší designové plány byly na žádost vlastníka odstraněny. Zdroj návrhu
je aktuální Apple Human Interface Guidelines a jejich související materiály,
nikoli archivní plány ani starší podoba aplikace.

## D60. Graphite & Marigold a Precision outline (4. října 2026)

Vlastník tehdy schválil paletu Graphite & Marigold a Precision outline. Tato
volba je historická a D61 ji v barvách i aktivním materiálovém jazyce
nahrazuje. Licenčně vhodné lokální SVG zůstávají v PWA; Apple SF Symbols se
nepřibalují do webového balíku.

## D61. Liquid Glass je výchozí jazyk a ASCII ilustrace končí (6. října 2026)

Vlastník změnil směr: celá PWA dostane novou vizuální hierarchii podle
aktuálních Apple HIG. Liquid Glass je výchozí pro plovoucí navigaci a důležitá
ovládání. Karty, seznamy, tabulky a formuláře zůstávají na standardních
obsahových plochách, jak Apple výslovně požaduje. Sklo je bez vlastního
odstínu; barvy vycházejí ze systémového vzhledu a akcent je střídmý.

- Regular se používá pro navigaci a textová překrytí. Clear se nepoužívá,
  protože pracovní obsah není fotografie ani video.
- Rozhraní respektuje světlý a tmavý vzhled, omezenou průhlednost, vyšší
  kontrast, omezený pohyb a forced colors.
- Nově se navrhují menu, hledání, Overview, navigace, ovládací prvky, formuláře,
  tabulky, dialogy, listy akcí, prázdné stavy a galerijní náhledy.
- Funkční akce, datové selektory, přihlašování a Supabase kontrakty zůstávají
  zachované, dokud nový vzhled neprojde odpovídajícími bránami.
- ASCII kresby se ve výsledném rozhraní nevykreslují. Prázdné stavy používají
  jednotný lokální outline symbol a běžnou textovou zprávu.
- Novým zdrojem pravidel a návrhové specifikace je
  [`docs/design/apple-liquid-glass.md`](../design/apple-liquid-glass.md).

Rozhodnutí vychází přímo z Apple HIG: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials),
[Color](https://developer.apple.com/design/human-interface-guidelines/color),
[Layout](https://developer.apple.com/design/human-interface-guidelines/layout),
[Typography](https://developer.apple.com/design/human-interface-guidelines/typography),
[Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons),
[Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars),
[Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars),
[Search Fields](https://developer.apple.com/design/human-interface-guidelines/search-fields),
[Lists and Tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables),
[Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) a
[Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).

## D65. Vision UI je jediným zdrojem úplného redesignu PWA (13. října 2026)

Vlastník nařizuje kompletně nahradit rozhraní a prezentační vrstvu PWA podle oficiálního repozitáře Creative Tim Vision UI React, připnutého ke commitu `78762699ec3de2882dda9ee9ea3bec164fc94f88`. D65 nahrazuje D61. Vision UI je zdrojem kódu i vzhledu, nikoli pouhou inspirací. Figma je mimo rozsah.

- Předělat všech 40 registrovaných obrazovek a tři interaktivní plochy podle upstream rozvržení, součástek, tokenů, ikon a obrázků. Kde šablona nemá přímou stránku, popsat použité upstream stavební prvky a jejich adaptaci.
- Zachovat chování Papayai, skutečná data, Auth, synchronizaci, soukromí, instalaci i offline provoz. Přestavět shell, service worker, manifest, cache a aktualizace bez změny backendu nebo kontraktů Supabase.
- Nevydávat ukázková data, identity ani autentizaci šablony. Ve výsledku nezachovat starou prezentační vrstvu. Ponechat licenční oznámení upstreamu MIT.

## D66. Produktová struktura podle pracovních workflow

Vlastník schválil nový obsahový a navigační model. Vision UI z D65 zůstává
zdrojem komponent a vizuálního jazyka, ale neurčuje obsah ani skladbu
jednotlivých stránek. Obrazovky se navrhují podle práce, kterou má člověk
udělat, ne jako opakované dashboardové karty.

- Today je živá fronta skutečných termínů a slibů, nezpracovaného Capture,
  dalšího kroku u zakázky a provozních či finančních výjimek.
- Work sdružuje zakázky, Pipeline jako pracovní fáze, nabídky, sliby,
  termíny, kalendář a dokumenty.
- Money rozlišuje skutečné Cash, předpověď Runway a opakované toky Cashflow;
  roční souhrn a neukládané scénáře jsou jejich podstránky.
- People obsahuje klienty, jednu kanonickou prezentaci jejich detailu a
  následné kroky.
- Capture obsahuje rychlý záznam, Inbox, hledání a knihovnu.
- Growth obsahuje SEO, Radar, Outreach a LinkedIn workflow.
- Operations obsahuje úkony, provoz, Board, Report a GitHub.
- Settings obsahuje účet, data a zálohu, připojení a zásady soukromí.
- Driver overview se mění na týdenní přehled a neslouží jako druhý Home.
- Zachovat skutečná data, identifikátory, Supabase Auth, synchronizaci,
  soukromí a stávající finanční výpočty. Slučovat lze pouze duplicitní
  prezentační cíle; žádná data ani schopnosti se tím nemažou.

## D67. Apple HIG je jediný zdroj vzhledu, Vision UI se ze sestavení vyřazuje (17. listopadu 2026)

Vlastník na základě úplného scrape současných Apple design stránek (58 unikátních
URL, 17. listopadu 2026) rozhodl, že finální PWA bude vizuálně i interfacem
přestavěna výhradně podle Apple Human Interface Guidelines. Tímto se D65
zrušuje jako zdroj kódu i vizuálního jazyka. D66 zůstává v platnosti jako
obsahový a navigační model.

- Jediným rendererem shipping PWA je legacy vrstva v `preview/`: fragmenty,
  moduly a CSS vrstvy sestavované `python3 preview/build.py`. React vrstva
  `preview/ui/` a `third_party/vision-ui-dashboard-react` se přestává vkládat
  do sestavení. Zdrojové soubory se v tomto rozhodnutí nemažou.
- Důvod je měřitelný: většina z 95 bran v `prime/brany.js` čte legacy DOM.
  Dnešní soužití obou rendererů v jednom `index.html` vede k 50 ms
  `!important` opravě MUI draweru v `preview/ui/entry.jsx`, která je
  v rozporu s pravidlem v `preview/ui/shell.css`. Jeden renderer znamená
  jedno měřitelné rozhraní.
- Normativní zdroj je `https://developer.apple.com/design/` a HIG stránky
  pod ním. `docs/design/apple-liquid-glass.md` se aktualizuje na tento
  stav, nikoli ruší. Starší `docs/apple-plans/` jsou historický podklad.
- Zachovávají se Supabase Auth, synchronizace, obchodní data, cesta `zmen()`,
  anglické UI, české komentáře, 41 registrovaných pohledů a 2 plachty.
- Produktová struktura D66 (Today, Work, Money, People, Capture, Growth,
  Operations, Settings) se přenese do legacy menu a modulů. Žádná data ani
  schopnosti se neslučováním prezentace nemažou.
- Ruční výběr vzhledu a samostatný přepínač Liquid Glass zůstávají prozatím
  jako zdokumentovaný rozpor s HIG pravidlem "Avoid offering an app-specific
  appearance setting". Trvalé řešení je otevřené rozhodnutí vlastníka; brána
  se kvůli němu nepovolí.
- Žádná brána, rohatka ani laťka se nesmí snížit, aby prošla. Hotovo znamená
  dva úspěšné běhy celého manifestu nad stejným sestavením.
- Nasazení do produkce je samostatný krok s lidským povolením a přístupem
  k `VERCEL_TOKEN`; toto rozhodnutí ho nepovoluje.

## D68. Tři přiznané výjimky pixelového kontrastu v bráně projdi (17. listopadu 2026)

Vlastník schválil tři úzce klíčované, písemně zdůvodněné výjimky z nálezu
netextového kontrastu v bráně `projdi`, v úkonu "druhý vzhled kreslí tvrdou
hranici, drží netextový kontrast a nemá zrno". Výjimky se zapisují do mapy
`VYJIMKY_PLOCHA` v `preview/projdi.js` vedle `PLOCHE_KOMPONENTY`. Klíčem je
`skin|obrazovka|jmeno|tvar|namereny_pomer`, hodnotou věta s důvodem,
naměřeným číslem a odkazem na diagnózu.

- Výjimky se týkají výhradně tří nálezů: `den|radar|přístroj|instrument v radar, 124 na 124|1.02`,
  `noc|radar|přístroj|instrument v radar, 124 na 124|1.02` a
  `noc|terminy|zaškrtávátko|box v chk done zvednuto, 15 na 15|1.10`. Každý je
  vzorkovacím artefaktem kruhového, respektive SVG.path tvaru, nikoli
  neviditelnou hranicí; deklarovaný obrys má 3,26:1 až 10,07:1.
- Laťka 3:1 v `if (n.kontrast < 3)` zůstává beze změny pro každý prvek bez
  výjimky i pro tyto tři prvky při jakémkoli jiném než zapsaném nálezu.
  Výjimka se trefuje jen na přesnou kombinaci skinu, obrazovky, jména
  komponenty, tvaru a naměřeného poměru; nový nález na témže prvku bránu
  zastaví.
- Žádný práh, rohatka, negativní kontrola, kontrola tvrdé hranice
  (`n.hranice`), sampler (`PLOCHE_MERENI`), seznam povinných položek ani tvar
  hlášení se nesmí této výjimce přizpůsobit. Zápis výjimky není oprava CSS:
  skutečná vada se opraví v kresbě, ne přidáním výjimky, a žádná obrazovka se
  pro průchod bránou nezrokuje.
- Aplikované výjimky se tisknou do výstupu brány s důvodem. Výjimka, která se
  netrefí na žádný nález, se hlásí jako potíž a musí se smazat. Stejná kázeň
  jako u `VYJIMKY_KONTRAST` v `preview/check.js`.
- Šest položek výpisu `potize.slice(0, 6)` zůstává nedotčeno. Ticho není
  posouzení.
- Doplnění 17. listopadu 2026 po D73: brána `projdi` běží na React DOM, kde
  radar ani termíny žádné z těchto tří kreseb nestaví. Všechny tři klíče byly
  znovu změřeny, shledány mrtvými a z `VYJIMKY_PLOCHA` smazány. Laťka 3:1,
  `n.hranice`, počty, negativní kontrola mrtvých klíčů ani žádný práh se nezměnily.
  Měření: `93-projdi-react.md`, `99-projdi-deadkeys.md`.

## D69. Šest deklarovaných výjimek počtů v bráně shoda (17. listopadu 2026)

Vlastník schválil šest úzce klíčovaných, písemně zdůvodněných výjimek z rozdílu
POČTŮ součástek v bráně `shoda`, v úkonu "shoda kresby na telefonu a na stole".
Výjimky se zapisují do mapy `VYJIMKY_POCET` v `preview/shoda.js` vedle funkce
`podpis`. Klíčem je přesně její formát `nazev|druh|kdo|co`; u počtu jsou `kdo`
i `co` prázdné, takže jeden klíč platí pro oba skiny zároveň, tedy šest klíčů
pokrývá dvanáct nálezů.

Původně bylo odsouhlaseno osm klíčů. Oprava markupu v
`preview/screens/21-uvod.html` ale sjednotila akci na párovaném řádku a First
run má nyní 5 tlačítek a 5 štítků na obou šířkách. Dva klíče pro First run by
se staly mrtvými a brána je správně odmítla. Vlastník proto rozhodl D69 zúžit
na šest zbylých klíčů; žádná laťka se tím nemění.

- `Main menu|tlačítka||`
- `Main menu|štítky||`
- `Main menu|řádky seznamu||`
- `Search|tlačítka||`
- `Search|štítky||`
- `Search|řádky seznamu||`

Důvod je z Apple HIG, stránka Layout (scrape 17. listopadu 2026,
`raw/hig-layout-refetch.txt:48`): "Keep functionality the same as size classes
change ... you can change the amount of functionality that's visible onscreen
as the amount of space changes." Telefon má dock a komprimované ovládání, stůl
sidebar a víc odhalených akcí, totiž klávesové zkratky, štítky a řádky
vyhledávání. Funkcionalita zůstává stejná, mění se jen její viditelné množství;
žádná akce na žádné šířce nezmizí.

- Výjimka se smí trefit jen na přesně zapsaný podpis, a jen do prvního měření,
  tedy do rozdílu počtů. Na tvar, barvu, rádius, poloměr ani velikost na bod
  se nevztahuje. Dva nálezy `div.q-polozka#2` z úvodu (62 proti 56 bodům)
  výjimka Nepokryje; jsou opraveny v markupu `preview/screens/21-uvod.html`,
  kde se akce na párovaném indexu sjednotila na `kbd.q-klavesa`, nikoli
  přidáním výjimky.
- Žádný práh ani tolerance se nesmí snížit: `TOL_VYSKA = 1`, `TOL_RADIUS = 0.5`
  a přísné pravidlo v `process.exit` zůstávají beze změny pro každý prvek.
- Aplikované výjimky se tisknou do výstupu brány s důvodem. Výjimka, která se
  netrefí na žádný nález, bránu zastaví a musí se smazat. Nový nebo změněný
  nález, byť na témže podpisu, bránu rovněž zastaví. Stejná kázeň jako u
  `VYJIMKY_PLOCHA` v `preview/projdi.js` a `VYJIMKY_KONTRAST` v
  `preview/check.js`. Ticho není posouzení.
## D70. Oprava měření povrchu a dvě výjimky prázdna vpravo v bráně stůl (17. listopadu 2026)

Vlastník schválil dvě úzce vymezené změny v `preview/stul.js`. Obě vracejí
měření k vlastnímu kontraktu brány nebo k záměrnému vzhledu schválenému v D67;
žádná nesnižuje laťku, žádná netvoří nové ticho. Výchozí laťka zůstává 40 bodů
a laťka shody povrchu zůstává nula.

### 1. Skrytý prvek nesmí dostat klíč v `ZMER_POVRCH_PARY`

Párování povrchu telefonu proti stolu si samo v úvodu oddílu (`stul.js:252-254`)
říká, že co existuje jen na jednom zařízení, se neporovnává a nehlásí. Naměřená
sonda CDP (`59-stul-diagnosis.md`, oddíl 3a) ukázala, že implementace tento
kontrakt porušovala: na mobilu je jediný prvek s textem `Actions` uvnitř
`aside.deska-bok > .pr-quicklinks` s obdélníkem `0,0,0,0`, protože
`.console-aside` je `display:none` (`preview/console.css:280`, `:535`). Na stole
je prvním prvkem s týmž textem dockové tlačítko `button.q-btn.console-actions`.
Funkce `ZMER_POVRCH_PARY` (`stul.js:276-302`) nefiltrovala neviditelné prvky,
takže klíč `|Actions#1` spároval dvě rozdílné součástky a hlásil tři cizí rozdíly
(14 proti 13 bodům velikosti písma, -0,14 proti -0,13 prostrkání, 21 proti
19,5 bodu prokladu).

Schválená oprava: před sestavením klíče se prvek přeskočí, když není viditelný.
Používá se predikát `videt` opsaný z `ZMER` (`stul.js:465-474`), který jde po
řetězci rodičů a odmítne `display:none`, `visibility:hidden` a `opacity:0`.
Predikát se do `ZMER_POVRCH_PARY` opisuje záměrně, protože `ZMER` běží v jiném
`evaluate` a funkci přes vstup poslat nejde. Počítadlo pořadí se zvyšuje jen u
viditelných prvků, takže se žádný klíč neposune a žádný cizí rozdíl nevznikne.
Porovnávací logika `porovnejPovrchPary` ani nulová laťka se nemění.

### 2. Dvě deklarované výjimky laťky PRÁZDNO VPRAVO NA 1920

Laťka 40 bodů (`stul.js:849`) zůstává pro všechny obrazovky, které nesedí na
přesný selektor. Vlastník schválil dvě výjimky zapsané do `VYJIMKY_PRAZDNO` v
`preview/stul.js`; každá nese klíč, přesný selektor z CSS, šířku záměrně
ucapaného obsahu a písemný důvod. Výjimka se pozná z DOM v `ZMER`, ne podle názvu
obrazovky, aby ji nebylo možné přiřadit k cizímu měření.

- `celoobrazovkovy-okamzik`, selektor
  `.view.on[data-view="uvod"], .view.on[data-view="prihlaseni"]`, šířka 680.
  Důvod: První spuštění a Přihlášení jsou celoobrazovkové okamžiky bez boční
  lišty; obsah stojí na střed ve sloupci 680 (`apple-pages.css:354-364`), takže
  zbylý smalt je záměr, ne prázdno. Úvod brány (`stul.js:95-98`) to popisuje
  jako záměr od prvního dne. Obsah 1792, pravý kraj 1300, naměřeno 556 bodů,
  což je přesně `(1792-680)/2`.
- `centrovany-konzolovy-obal`, selektor
  `.view.on .screen .stage > :is(.console-layout,.crm-shell,.pr-obal,.cash-stage,.celo-tok,.nastaveni,.kasa-obal,.seo-layout,.gh-layout,.sestava)`,
  šířka 1440. Důvod: konzolové obaly mají `max-width: 1440px` a
  `margin-inline: auto` (`apple-pages.css:3-8`, `--ui-content` v
  `apple-liquid.css:21`); 51 bodů je polovina záměrného centrování
  `(1542-1440)/2`, ne holý smalt. Výjimka se týká přibližně 24 obrazovek.

Laťka výjimky se počítá stejně jako u stávající výjimky `nabidka`, tedy
`max(40, (obsah - sirka)/2)`. Pořadí zůstává: `nabidka` (960 bodů) má přednost,
pak obě nové výjimky, pak výchozích 40 bodů. Užší či posunutý obsah na obrazovce
se selektorem pořád spadne, protože se laťka odvíjí od skutečně naměřené šířky
obsahu, ne od pevného čísla.

### 3. Kázeň výjimek

- Každá aplikovaná výjimka se tiskne do výstupu brány s názvem obrazovky,
  klíčem, důvodem, naměřeným prázdnem a použitou latkou. Souhrn navíc tiskne
  seznam použitých klíčů.
- Výjimka, která se netrefí ani na jednu obrazovku, je mrtvý klíč. Brána jej
  oznámí s důvodem a spadne skrze `process.exit`. Špatný selektor, který
  `querySelector` vyhodí, se chytí a chová se stejně, tedy jako mrtvý klíč.
  Ticho není posouzení.
- Žádný práh ani tolerance se nesmí snížit: laťka 40 bodů pro ostatní
  obrazovky, nulová laťka shody povrchu a nulová laťka vodorovného přetečení
  zůstávají beze změny. Stejná kázeň jako u `VYJIMKY_PLOCHA` v `preview/projdi.js`,
  `VYJIMKY_KONTRAST` v `preview/check.js` a `VYJIMKY_POCET` v `preview/shoda.js`
  (D68, D69).

### 4. Rozsah a důkazy

Změna se týká výhradně `preview/stul.js`. Diagnóza vychází z
`59-stul-diagnosis.md` a `65-stul-safe-fixes.md` v scratchpadu; výsledek jednoho
ověřovacího cyklu je zapsán v `69-stul-measurement.md`. Integrátor přidá tento
text jako D70 na konec `docs/rebuild/decisions.md`; subagent soubor
`decisions.md` neupravuje.

## D71. Obsahová výplň přechází na materiálový token `--ui-page` (17. listopadu 2026)

Vlastník rozhodl o úpravě obsahové výplně v `preview/apple-components.css` a o
odpovídajícím přepnutí pinů v `preview/vzhled-test.js`. Podkladem je diagnóza
`72-material-diagnosis.md` v scratchpadu. Brána `material` přijímá jako výplň
pouze tokeny z `MATERIALY` a `UI_MATERIALY` a hodnotu `rgb(3, 12, 29)` ve
slovníku nemá. Žádná úprava nesnižuje laťku žádné brány.

### 1. Přepnutí výplně

- `preview/apple-components.css:1025-1029`, takzvané jaderné zálohové pravidlo
  `body:is(.skin-den,.skin-noc).app .view.on *`: `background-color` se přepíná z
  `rgb(3, 12, 29)` na `var(--ui-page)`. Gradient
  `linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)`,
  značka `!important` i blanketové pokrytí všech potomků aktivního view
  zůstávají. Hodnota je naměřená: `h1.workspace-page-title` v nočním vzhledu měl
  `rgb(3, 12, 29)`, po přepnutí `rgb(21, 21, 22)`, což je `--ui-page` ze slovníku
  `UI_MATERIALY`. Pravidlo nelze odstranit, protože by počet povrchů klesl a
  `ridic` by spadl na nulový povrch.
- `preview/apple-components.css:751-759`, `.s-soukromi .q-banner`:
  `background-color` rovněž na `var(--ui-page)`. Banner není vzhledem připnut,
  proto je zastaralý odkaz na `preview/vzhled-test.js:1489` v komentáři opraven.
  `background-image: none`, `border: 0` a `border-radius` zůstávají.

### 2. Co zůstává nedotčeno

- `preview/apple-components.css:1019-1024`, karty `#nast-vzhled`, `#nast-data`,
  `#nast-pristroj` (a `#nast-pripojeni` v jeho vlastním pravidle), si ponechávají
  `rgb(3, 12, 29)` včetně přesného gradientu, poloměru 20 px a bílého textu.
- `preview/apple-components.css:141-148`, dock `.console-toolbar` v `.app.liquid`,
  si ponechává `rgb(3, 12, 29)` včetně gradientu `123.64deg`, `blur(42px)`,
  poloměru 20 px a textu `rgb(245, 242, 232)`.
- V `preview/vzhled-test.js` se mění šest pinů karet nastavení (původně řádky
  630, 632, 668, 688, 710, 732) z `rgb(3, 12, 29)` na `rgb(21, 21, 22)`:
  `settingsBackground`, `backupBackground` a `background` prvků `#nast-vzhled`,
  `#nast-data`, `#nast-pristroj`, `#nast-pripojeni`. Oba dockové piny (řádky 583
  a 857) zůstávají na `rgb(3, 12, 29)`. Oba přesné gradientové řetězce, poloměr
  20 px, `blur(42px)`, všechny barvy textu a všechny kontrastní laťky zůstávají
  beze změny.

### 3. Kázeň brán

Brány `material` ani `vzhled` se nesmí oslabit, žádná laťka se nesmí snížit a
žádný nález se nesmí potlačit úpravou brány. Změna se odehrává výhradně ve
zdrojovém kódu a v pinech měření, ne v pravidlech brán. Čtyři nálezy `bezPloch`
na Overview v bráně `material` jsou samostatný problém prázdného React kořene a
řeší se vykreslením skutečného povrchu, nikoli úpravou brány.

### 4. Rozsah a důkazy

Změna se týká výhradně `preview/apple-components.css`, `preview/vzhled-test.js`
a tohoto záznamu. Diagnóza vychází ze scratchpadu `72-material-diagnosis.md`.
Ověření jednoho cyklu pod zámkem `flock /tmp/papayai.lock` probíhá v pořadí
sestavení, `material`, `vzhled` s izolovanými výstupy `PAPAYAI_OUT`,
`ETALON_OUT`, `SKEU_OUT` a `PRETEK_OUT`; naměřené výsledky se zapisují do
`75-material-fix.md`.
## D72. Tři pojmenované výjimky 44bodových cílů v bráně přetékání (17. listopadu 2026)

Vlastník schválil úzce vymezenou opravu dvou skutečných mikro vad a tří
pojmenovaných výjimek v `preview/pretek.js`. Schválení se vztahuje výhradně
na tyto čtyři změny. Nic z níž nemění laťku brány, žádná výjimka nesnižuje
práh a žádná se nezmocňuje rohatky.

Východisko: brána `pretek` je červená. Poslední naměřený běh na sestavení z
commytu `fe71e23` (log `pretek.txt`, JSON 180 záznamů v `pretek-apple/pretek.json`)
dal 180 nálezů: třída B 4, třída C 72, třída E 104. Rohatka
`preview/pretek-rohatka.json` je prázdná (`pocty:{}`, `klice:[]`); `PRETEK_ZNOVU`
nebyl spuštěn a rukou se do rohatky nesáhlo. Měření proběhlo na šířkách 402, 768
a 1440, v obou stavech a v kombinacích Surface Den a Surface Noc.

### 1. Dvě skutečné vady kresvy, opravené v CSS

- `flap` na obrazovce kasa (třída C, 48 plus 12 nálezů). Inkoust 40bodové
  číslice byl o 2,7 bodu dál od středu rohu než poloměr 12 plus tolerance 2.
  V kůžním pravidle `preview/surface.css:440` se vrací vodorovné odsazení na
  žebřík: místo `padding: 0` je `padding: 0 var(--s1)` (8 bodů podle
  `preview/etalon.css:206-212`). Rohy desky se posunou ven a číslice se vejde
  do oblouku r12. Cíl: přesah 2,7 bodu na nulu. Silueta klapky se nemění.
- `lbl` s textem GitHub v back tlačítku obrazovky pripojeni (třída C, 12
  nálezů). Popisek je na téže obrazovce duplikován v položce
  `preview/screens/33-pripojeni.html:509`, takže ztráta 2,2 bodu v rohu nic
  nezmění na obsahu. Kůžní pravidlo `preview/surface.css:437` dostává
  `padding-inline: var(--s1)` místo nuly, čímž inkoust přejde z oblouku r12
  ven. Text zůstává v DOM, nepřidává se žádný dekorativní okraj. Cíl: přesah
  2,2 bodu na nulu.

### 2. Tři pojmenované výjimky pro vstupy v Nastavení

Vstupy mají 44bodovou cílovou plochu, jak vyžaduje Apple Human Interface
Guidelines, a vědomě převisují nad 26bodovým řádkem. Deska `v`, respektive
`v datum`, měří jen 26 bodů, odtud naměřený přesah 9, respektive 13 bodů.
Zmenšení cíle by znamenalo zhoršení přístupnosti, tedy se zakazuje. Řešením
je pojmenovaná výjimka s měřeným důvodem, ne úprava měření ani laťky.

Do `VYJIMKY_PRETEK` v `preview/pretek.js` se přidávají právě tři klíče:

- `nastaveni|E deska|psaci hodnota` (46 nálezů, naměřený přesah 9 bodů),
  důvod: 44bodová cílová plocha podle Apple HIG vědomě převisuje nad
  26bodovým řádkem, deska `v` měří 26 bodů, cíl se nesmí zmenšit.
- `nastaveni|E deska|rucne tab` (12 nálezů, naměřený přesah 13 bodů), důvod:
  44bodová cílová plocha podle Apple HIG vědomě převisuje nad 26bodovým
  řádkem, deska `v datum` měří 26 bodů, cíl se nesmí zmenšit.
- `nastaveni|E deska|klic` (12 nálezů, naměřený přesah 13 bodů), důvod:
  44bodová cílová plocha podle Apple HIG vědomě převisuje nad 26bodovým
  řádkem, deska `v datum` měří 26 bodů, cíl se nesmí zmenšit.

Protože je `t` u těchto nálezů prázdné, `klicVyjimky` v `preview/pretek.js:461`
použije jako třetí segment jméno CSS třídy (`n.t || n.cls`). Díky tomu jsou tři
vstupy rozlišitelné a zároveň existující výjimka `vyhled|E deska|3` (odznak
`znacka-odznak`, 8 nálezů) zůstává beze změny, protože její `t` je `3`. Mrtvý
klíč dál brána hlásí jako nález a řádek přiznaných výjimek se dál tiskne.

### 3. Výslovný zákaz

- Nesmí se snížit žádná laťka: práh 3:1, pravidla tříd, tvrdé nulové kontroly
  A az E ani opravy měření z commytu `fe71e23` (`preview/pretek.js:235-246`
  pro CSS clip u `sr-only` a `:302-320` pro `display:contents` u `.bok`).
- Nesmí se rukou upravit `preview/pretek-rohatka.json` ani spustit
  `PRETEK_ZNOVU` uprostřed vlny. Rohatku přeměřuje jen vlastník na konci vlny
  jako zdokumentovaný akt.
- Nesmí se zmenšit 44bodová cílová plocha vstupů v Nastavení.
- Brána zůstává po této změně červená, protože rohatka je prázdná a zbývají
  nevyřešené nálezy jiných rodin. To je očekávaný stav, ne důvod cokoliv
  povolit.

Stav ověření: jedna verifikační smyčka pod zámkem `/tmp/papayai.lock`
s `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT` a `PRETEK_OUT` do izolovaného
scratchpadu. Výsledek, počet nálezů podle tříd a přehled zmizelých rodin
doplní integrátor z `81-pretek-top-fixes.md`.

## D73. Plná přestavba PWA na React komponenty MUI (17. listopadu 2026)

Vlastník tímto ruší D67 jako zdroj rendereru a vizuálního provedení. D66
zůstává v platnosti jako obsahový a navigační model. D61, D65 a D67 jsou
historie; Apple Human Interface Guidelines zůstávají vizuální normou, ale
nyní se uplatní jako tokenová vrstva nad komponentovým systémem.

- Finální PWA běží na Reactu s komponentovým systémem MUI Material, license
  MIT. Ostatní zkoumané knihovny (shadcn/ui, Kibo UI, React Aria, Untitled UI,
  Framer) zůstávají jen zdrojem anatomie a chování, ne kódem v buildu. Míchání
  více design systémů v jednom stromě se výslovně zakazuje.
- React a MUI už jsou v `package.json` (react 18.2, @mui/material 5.18,
  @emotion/react, @emotion/styled, @mui/icons-material, esbuild 0.25.10).
  Rozhodnutí povoluje jejich použití v sestavení; nepřidává nové runtime
  závislosti nad rámec existujících.
- Zachovávají se Supabase Auth, synchronizace, obchodní data, cesta `zmen()`,
  anglické UI, české komentáře, identifikátory obrazovek, 41 pohledů, 2
  plachty a licence upstreamu. Žádná vymyšlená obchodní data.
- Brány se nepovolují. Každá brána, která dnes měří legacy DOM, musí být
  přecílena na nové rozhraní se stejně silnými tvrzeními a znovu změřena.
  Dokud se tak nestane, její starý zelený výsledek neplatí pro nový build.
- D68, D69, D70 a D72 výjimky zůstávají zapsané, ale musí být přehodnoceny
  proti novému rendereru; žádná se nesmí automaticky přenést jako tichá.
- Nasazení do produkce je i nadále samostatný úkon vlastníka s `VERCEL_TOKEN`.

Toto rozhodnutí nahrazuje D67 v plném rozsahu. Veškerá práce na legacy
rendereru se považuje za history evidence, ne za finální podobu produktu.

## D74. Piny karet nastavení v bráně vzhled po přechodu na React (17. listopadu 2026)

D73 převedl PWA na React MUI a brána `vzhled` se zpřesnila na React DOM.
Hodnoty, které D71 zapsal pro karty nastavení, byly specifické pro legacy
renderer: blanketové pravidlo `var(--ui-page)` vynutilo `rgb(21, 21, 22)`
v obou kůžích. V React buildu už toto pravidlo neplatí, proto se mění
pouze pin výplně těchto karet.

### 1. Naměřené hodnoty React karet

Měření nad izolovaným sestavením `build-react-apple/index.html` selektorem
`[data-view="nastaveni"][data-p="nastaveni"] .s4-card` dává:

- denní kůže (`skin-den`): `background-color: rgba(255, 255, 255, 0.7)`,
  `background-image: none`, `border-radius: 18px`, `color: rgb(34, 33, 26)`.
- noční kůže (`skin-noc`): `background-color: rgba(28, 28, 30, 0.7)`,
  `background-image: none`, `border-radius: 18px`, `color: rgb(245, 242, 232)`.
- při emulaci `prefers-reduced-transparency: reduce` i `prefers-contrast: more`
  v noční kůži má karta `background-color: rgb(23, 23, 19)`.

V `preview/vzhled-test.js` se proto mění jen čtyři piny `background` karet
(`appearanceSurface`, `dataSurface`, `deviceSurface`, `connectionSurface`)
na hodnotu zvolenou podle `colorScheme`. Všechna ostatní tvrzení, přesné
gradientové řetězce, poloměr 20 px na doku, barvy textu, laťka 11 bodů,
kontrastní laťky 4,5:1 a všechny další prahy zůstávají doslova nezměněny.
V sestaveném artefaktu se uvedeným selektorem nacházejí tři sekce
`s4-card`; čtvrtý pin (`nth(3)`) touto změnou není vyřešen a zůstává
otevřeným zjištěním pro integrátora.

### 2. Výslovný zákaz

- Zakazuje se snížit jakoukoli laťku či práh brány `vzhled` proto, aby nové
  hodnoty prošly. Pin se zpřesňuje na nový renderer, měření se neoslabuje.
- Zakazuje se pin přenést na jiný prvek než na čtyři karty nastavení výše
  uvedeným selektorem. Dock, horní lišta a kontrastní ani textové laťky
  nejsou součástí tohoto pinu a zůstávají nedotčeny.
- D71 zůstává historickým záznamem pro legacy renderer; jeho hodnota
  `rgb(21, 21, 22)` se na nový build nepřenáší.

## D75. Zastaralá kresba s textem v bráně projdi (17. listopadu 2026)

Vlastník 17. listopadu 2026 schválil jedinou úzce klíčovanou výjimku z úkonu
"legacy rozvržení a popisky nepřetékají" v bráně `projdi`. Úkon dřív na
nepřestavěných trasách tvrdě vyžadoval `kresby > 0 && textu > 0` z prvků
`svg.kresba` obsahujících `<text>`. D73 převedl PWA na jediný React renderer,
který tenhle legacy kontrakt nevydává: jediná React kresba je `svg`
v `Operations.jsx` bez textu a `provoz` není v `MODULY`, takže se do obchůzky
ani nedostane. Nález byl změřen a shledán zastaralým předpokladem, ne vadou
kódu (`128-projdi-remaining-13.md` bod 6, `131-projdi-unified.md`).

### 1. Přesný rozsah výjimky

- Mapa `VYJIMKY_KRESBA` v `preview/projdi.js` obsahuje právě jeden klíč
  `kresby 0, textů 0` s písemným důvodem. Výjimka se uplatní jen při nule
  kreseb a nule textů. Jakýkoli jiný stav, tedy i kresba bez textu, bránu
  zastaví původní chybou.
- Aplikovaná výjimka se tiskne do výstupu brány s důvodem. Když se klíč
  přestane trefit, brána padne hlášením "výjimka D75 bez nálezu, tedy
  k smazání". Žádný klíč nesmí rozpadnout ticho.
- Kontrola vodorovného přetékání na 390 bodech, kontrola popisků za okrajem,
  laťka 3:1 v úkonu "druhý vzhled", rozměry 44 bodů v úkonu "slunce
  na Provozu" a všechny ostatní úkony zůstávají beze změny. Prázdná mapa
  `VYJIMKY_PLOCHA` z D68 se nemění a na skutečné kontrastní nálezy se dál
  nevztahuje žádná výjimka.

### 2. Výslovný zákaz

- Zakazuje se snížit práh `kresby > 0 && textu > 0` na nulu, zrušit kontrolu
  nebo ji nahradit jinou definicí kresby. Zastaralé tvrzení se řeší touto
  jedinou zdůvodněnou výjimkou, ne úpravou latěk.
- Zakazuje se přidat do React komponenty falešný text, dekorativní kresbu
  nebo data jen proto, aby tvrzení prošlo. Nebyla přidána žádná data ani
  dekorativní kresba a žádná obrazovka se pro průchod nezměnila.
- Další výjimky se k tomuto úkonu nepřidávají. Změna rozsahu vyžaduje nové
  číslo rozhodnutí a nové měření.

## D76. Koncová přeměna rohatky výraznosti na React rodinu (17. listopadu 2026)

Vlastník 17. listopadu 2026 předem schválil jedinou koncovou akci vlny:
přeměřit rohatku brány `prominence` na sestavení React PWA. Jde o
rozhodnutí vlastníka, ne o opravu nálezu. D73 přestavěl PWA na React
MUI a ffeb464 přetargetoval bránu na React DOM. Rodina vyplněné akce
(`button.MuiButton-contained`, `.app-btn--primary`,
`.today-action-primary`) je širší než legacy `.q-btn.plny`, ze které
byla rohatka 29. září 2026 naměřena. Nová rodina proto překračuje starý
strop, aniž by se snížil práh nebo změnil assert. Bez přeměření by
brána hlásila cizí rozdíl místo skutečného stavu.

### 1. Přesný příkaz a izolace

    SCR=/private/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/opencode/papayai-apple-rebuild
    env PAPAYAI_OUT=$SCR/build-react-apple ETALON_OUT=$SCR/etalon-react SKEU_OUT=$SCR/skeu-react PRETEK_OUT=$SCR/pretek-react PROMINENCE_ZNOVU=1 flock /tmp/papayai.lock sh -c 'cd /Users/dawe/Developer/Claude-Projects/Papayai/.worktrees/feature-apple-hig-legacy && node preview/apple-gate-prominence.cjs'

Brána se volá přímo, ne přes `prime/brany.js`: runner v
`prime/brany.js:279-288` ze všech dětí maže `PROMINENCE_ZNOVU`, takže
přes něj by se přeměření nespustilo. Sestavení i brána jdou pod jedním
zámkem `/tmp/papayai.lock`; čtyři izolační proměnné brání tomu, aby
brána měřila cizí běh. Předběžně byly v tomto souboru doplněny značky
bloku `ROHATKA, ZAČÁTEK` a `ROHATKA, KONEC`, aby zápis našel skutečnou
deklaraci, ne vlastní řetězcový literál. Žádný práh, assert ani
negativní kontrola se nezměnily.

### 2. Naměřené počty před a po

Před: rohatka měla 80 klíčů a brána hlásila 28 dvojic obrazovka a šířka
nad stropem, 14 obrazovek na 402 i na 1440. Největší přebytky: Cash
1 na 6, Deadlines 0 na 6, Cashflow 0 na 5, Clients 0 na 4, Client plus
1 na 4, Client detail 2 na 4. Scratchpad `146-prominence-d61.md` uvádí
27, ale výstup brány `prime-brany-Vz28Xd/prominence.txt` má 28; platí
výstup brány. Dvě dvojice `knihovna` na 402 a 1440 (v výpisu
`Library`) v rohatce nebyly a neposuzovaly se.

Po: rohatka má 82 klíčů, tedy 80 plus `knihovna|402` a
`knihovna|1440`, a nula dvojic nad stropem. Zápis provedla výhradně
brána větví `ZNOVU`; její běh skončil kódem 1, protože porovnání
ještě běželo proti staré rohatce v paměti procesu. Číslo zapsané na
disk je naměřené, ne opsané.

### 3. Výslovný zákaz

- Zakazuje se rohatku upravit rukou, včetně opisu z výpisu nebo ze
  scratchpadu. Jediný povolený zápis je `PROMINENCE_ZNOVU=1` v bráně.
- Zakazuje se snížit práh, laťku, negativní kontrolu nebo assert.
  Přeměňuje se jen zapsaný strop, ne definice výraznosti ani počet
  čtyř plných a jedné vedlejší akce ve vzoru.
- Změna definice výraznosti vyžaduje nové číslo rozhodnutí a nové
  měření, ne úpravu této rohatky.

### 4. Podmínka ukončení

Po přeměření musí `node prime/brany.js prominence` vrátit nula dvakrát
za sebou na témže sestavení bez proměnné `PROMINENCE_ZNOVU`, pod
zámkem a se čtyřmi izolačními proměnnými. Bez dvou zelených běhů se
akce považuje za nedokončenou.

## D77. Zastaralé povinné komponenty v bráně projdi (17. listopadu 2026)

Vlastník 17. listopadu 2026 předem schválil pro stojící roj rozhodnutí bez
dalšího vstupu: přidat jedinou úzce klíčovanou výjimku v bráně `projdi`
pro tři legacy tvary v seznamu `PLOCHE_POVINNE`. Poslední běh hlásil
`obchůzka vůbec nepotkala: podobizna účtu, filtr fáze zakázky, drážka data`
(`$SCR/171-projdi-final.md`, výstup brány
`/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-87xdoQ/projdi.txt`).
Nejde o ztracené schopnosti: React plášť je kreslí přes jiné háky.
Účet vystavuje `AccountCircleIcon` s `data-ui="vision-account-icon"`
(`preview/ui/VisionApp.jsx:482`), filtr fáze tlačítka
`data-crm-stage-filter` (`preview/ui/workspaces/Pipeline.jsx:237`) a datum
`input type="date"` (`preview/ui/NewJobForm.jsx:303`). Filtr fáze i datum
navíc tato brána dál měří v úkonu "cíle dotyku drží 44 bodů napříč appkou"
(`preview/projdi.js:3644`, `:3647`), takže zůstávají pod dohledem. Nález
byl změřen na React DOM, ne odhadnut.

### 1. Přesný rozsah výjimky

- Mapa `VYJIMKY_POVINNE` v `preview/projdi.js:3262` obsahuje právě jeden
  klíč `podobizna účtu|filtr fáze zakázky|drážka data`, tedy přesné pořadí
  tří chybějících jmen z `PLOCHE_POVINNE` (`preview/projdi.js:3252`).
  Výjimka se uplatní jen při úplné shodě. Jakýkoli jiný stav, tedy jen
  dvě chybějící položky, nová chybějící položka navíc nebo stav, kdy se
  tři tvary znovu objeví, bránu zastaví.
- Kázeň mrtvých klíčů zůstává: když se výjimka netrefí, brána přidá
  `výjimka D77 bez nálezu, tedy k smazání` (`preview/projdi.js:3606`).
  Aplikovaná výjimka se tiskne s písemným důvodem
  (`preview/projdi.js:3610`), ticho by znamenalo ztrátu nálezu.
- Seznam `PLOCHE_KOMPONENTY`, zbylé dvě povinné položky
  (`filtr vlastníka zakázky`, `papír reportu`), laťka 3:1, laťka 44 bodů
  i kontrola mrtvých klíčů D68 a D75 zůstávají beze změny. Prázdná mapa
  `VYJIMKY_PLOCHA` z D68 se na skutečné kontrastní nálezy dál nevztahuje.

### 2. Výslovný zákaz

- Zakazuje se snížit laťku 3:1, práh 44 bodů nebo jakýkoli assert brány
  proto, aby tři nálezy prošly. Zakazuje se vyndat kterákoliv z pěti
  povinných položek nebo rozšířit výjimku na další komponenty.
- Zakazuje se přidat do React komponenty falešný prvek, dekorativní legacy
  uzel, třídu `q-avatar`, `datum` či `data-akce="faze"` jen proto, aby
  obchůzka měla co měřit. Nebyla přidána žádná data ani dekorace a žádná
  obrazovka se pro průchod nezměnila.
- Změna rozsahu vyžaduje nové číslo rozhodnutí a nové měření.

### 3. Důkazy a ověření

- Nález a kontext: `$SCR/171-projdi-final.md`,
  `$SCR/175-D77-obsolete-components.md`.
- React háky: `preview/ui/VisionApp.jsx:482`,
  `preview/ui/workspaces/Pipeline.jsx:237`, `preview/ui/NewJobForm.jsx:303`.
- Brána: `preview/projdi.js:3262`, `:3590`, `:3606`, `:3610`, `:3644`, `:3647`.
- Ověření jednoho cyklu pod zámkem s izolačními proměnnými
  `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT`, `PRETEK_OUT`: výsledek běhu
  je zapsán v `$SCR/175-D77-obsolete-components.md`. Brána se nesmí
  prohlásit za zelenou na základě tohoto záznamu bez nového měření.

## D78. Koncová přeměna snímků mězer a kompozice na React rozvržení (17. listopadu 2026)

Vlastník 17. listopadu 2026 předem schválil pro stojící roj rozhodnutí bez
dalšího vstupu: jedinou koncovou akci vlny, přeměřit snímky brán `mezery`
a `kompozice` nad sestavením React PWA. Jde o rozhodnutí vlastníka, ne o
opravu nálezu. D73 přestavěl PWA na React MUI a 4a30012 přetargetoval obě
brány na React DOM. Zapsané snímky vznikly nad legacy `.stage`, který je
pod Reactem skrytý, proto brána `mezery` hlásí cizí rozdíl místo skutečného
stavu. Přeměření se provádí výhradně přes `MEZERY_ZNOVU=1` a
`KOMPOZICE_ZNOVU=1`; žádná tolerance ani assert se nemění.

### 1. Přesný rozsah

- Přeměřují se právě dva snímky: `SNIMEK` v `preview/mezery.js` a
  `ROHATKA` v `preview/kompozice.js`. Oba se počítají z React DOM po
  4a30012, ze sestavení `$SCR/build-react-apple/index.html`, se čtyřmi
  izolačními proměnnými `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT`,
  `PRETEK_OUT` a pod zámkem `/tmp/papayai.lock`. Žádný jiný snímek,
  rohatka, brána ani zdrojový soubor se nemění.
- Brány se volají přímo, ne přes `prime/brany.js`: runner v
  `prime/brany.js` ze všech dětí maže `MEZERY_ZNOVU` a
  `KOMPOZICE_ZNOVU`, takže přes něj by se přeměření nespustilo.
- Zápis provádí výhradně větev `ZNOVU` v příslušné bráně. Její běh může
  skončit kódem 1, protože porovnání ještě běží proti starému snímku
  v paměti procesu. Čísla zapsaná na disk jsou naměřená, ne opsaná.

### 2. Naměřené rozdíly před a po

- Legacy snímek `mezery` čekal `díra` 0,0 na více než 100 dvojicích a
  `využití` 69,0 až 100,0. React root po 4a30012 vrací na 41 obrazovkách
  `využití` 35,8 až 100,0, First run 97,8 / 95,5 / 96,8 a Main menu
  96,2 / 97,7 / 98,2. Díry jsou 24,0 běžně, 40,0 u Proposals a Promises
  na 1440 a 1920, 280,0 u Operations na všech šířkách, 8,0 u Pipeline
  na 402 a 16,0 u Main menu a Deadlines na 402. First run 402 má
  `využití` 97,8 proti 100,0 ve snímku.
- Měření běží na 41 obrazovkách, třech šířkách (402, 1440, 1920) a dvou
  skinech. Všechny údaje jsou ze scratchpadu
  `176-mezery-kompozice-react.md` a z výstupu brány; platí výstup brány,
  ne odhad.

### 3. Výslovný zákaz

- Zakazuje se snímek upravit rukou, včetně opisu z výpisu, ze
  scratchpadu nebo z cizího sestavení. Jediný povolený zápis je
  `MEZERY_ZNOVU=1` a `KOMPOZICE_ZNOVU=1` v příslušné bráně.
- Zakazuje se změnit `TOL_DIRA=3` a `TOL_VYUZITI=1.0`
  (`preview/mezery.js:299` a `:300`), jakoukoli rohatku, negativní
  kontrolu, assert nebo logiku porovnání. Přeměňuje se jen zapsaný
  snímek, ne definice výpočtu. Změna tolerance nebo definice vyžaduje
  nové číslo rozhodnutí a nové měření.

### 4. Podmínka ukončení

Po přeměření musí `node prime/brany.js mezery kompozice` vrátit nula
dvakrát za sebou na témže sestavení bez proměnných `MEZERY_ZNOVU` a
`KOMPOZICE_ZNOVU`, pod zámkem a se čtyřmi izolačními proměnnými. Bez dvou
zelených běhů obou brán se akce považuje za nedokončenou.

### 5. Důkazy a ověření

- Po přeměření má `SNIMEK` 41 klíčů, hash bloku se změnil z
  `ee4f7fb45ab27028` na `a665628c7c5ac7b0`. `ROHATKA` má rovněž 41
  klíčů, hash se změnil z `d47e0b5c35715ecd` na `43d9b52e4f80d749`.
  Oba soubory se na disku skutečně změnily a větev `ZNOVU` vytiskla
  `SNÍMEK přepsán` i `ROHATKA přepsána`.
- Čtyři exit kódy v pořadí přeměř mezery, přeměř kompozice, ověření 1,
  ověření 2: 0, 0, 0, 0. Přeměřovací běhy skončily kódem 0, ne nutně
  kódem 1 z D76. Oba ověřovací běhy vrátily `Všechny spuštěné brány
  vrátily nulu`, mezery 0 při 166,4 a 165,9 s, kompozice 0 při 259,6
  a 260,2 s.
- Podrobný záznam: `$SCR/178-D78-rebaseline.md` a `$SCR/178-D78.done`.
  Brána se nesmí prohlásit za zelenou na základě tohoto záznamu bez
  nového měření.

## D79. Kompletní vizuální přestavba PWA (18. listopadu 2026)

Vlastník 18. listopadu 2026 rozhodl změnit předchozí volbu z D73 („MUI + Apple HIG, zachovat rozvržení a barvy") na úplnou vizuální přestavbu. Současný design se nemá jen leštit, ale **smazat a navrhnout znovu** tak, aby byl jednotný s importovanými MUI komponentami a aby finální aplikace byla produkčně hotová pro telefonní PWA i desktop.

### Rozsah

- Nový jednotný design systém: paleta, typografie, rozestupy, materiál, kompozice.
- Přepracování všech aktivních React/MUI pracovních ploch a sdílených komponent.
- MUI Material zůstává jediný systém, žádné nové runtime závislosti (D73 trvá).
- Apple HIG je vizuální zdroj přes tokeny, ne kopie cizího kódu.
- Cíl smyčky: „dodelat celou aplikaci kompletne produkcne podle vsech pozadavku vlastnika".

### Pravidla smyčky

- Každé kolo běží 60 paralelních subagentů s výhradním vlastnictvím souborů.
- Každý subagent má nejméně 6 uzlů práce a po dokončení si autonomně vytvoří další.
- Brány jsou sdílený sériový zdroj pod /tmp/papayai.lock; agenti je nespouštějí.
- Žádná laťka, práh, negativní kontrola ani rohatka se nesnižuje. Změna geometrie nebo barvy, kterou brány měří, jde přes zdokumentované *_ZNOVU a dva zelené běhy.
- Každý uzel = jeden atomický commit autora Dawe583. Nikdy squash.
- Konec smyčky: dva po sobě zelené běhy celého manifestu na jednom sestavení a merge PR merge commitem.

Toto rozhodnutí ruší vizuální část D73. Produktové výhrady D66 (8 skupin) a technické D73 (React/MUI, bez nových deps, Supabase) zůstávají v platnosti, pokud vlastník výslovně neřekne jinak.

## D80. Přebazování pinu karet nastavení v bráně vzhled po D79 (18. listopadu 2026)

Vlastník 18. listopadu 2026 rozhodl bez nového vstupu, jako koncový krok vlny D79, o změně hodnot D74 pinu v bráně `vzhled`. D79 převedla karty nastavení na jednotný systém tokenů `--apa-*`: místo průhledné bílé je plný neutrální podklad, polomer klesl z 18 na 8 px a barva textu se změnila. Jde o koncovou přeměnu pinu na naměřený stav, ne o ústupek bráně.

### 1. Přesný rozsah

- Jediný měněný soubor je `preview/vzhled-test.js`. Mění se šest D74 pinů: čtyři hodnoty konstant `kartaPozadiReact`, `kartaBarvaReact`, `kartaObrazReact` a `kartaPolomerReact` a dva piny výplně karet v dostupném režimu (`accessibleGlass.settingsBackground` a `accessibleGlass.backupBackground`). Mění se jen jejich hodnoty a český komentář, žádné tvrzení ani počet kontrol.
- Denní kůže: `background` `rgb(245, 245, 247)`, `color` `rgb(29, 29, 31)`. Noční kůže: `background` `rgb(28, 28, 30)`, `color` `rgb(245, 245, 247)`. V obou kůžích `image` `none` a `radius` `8px`.
- V noční kůži při emulaci `prefers-reduced-transparency: reduce` i `prefers-contrast: more` má karta `background` `rgb(28, 28, 30)` a `image` `none`. Dřívější `rgb(23, 23, 19)` patřilo starému jádru karet.
- Pin nadále platí pro tři karty `[data-view="nastaveni"][data-p="nastaveni"] .s4-card`. Kontrola počtu tří karet, kontrastní laťka 4,5:1, laťka 11 bodů, aserce na panel připojení a všechna ostatní tvrzení zůstávají nezměněny.
- D74 zůstává historickým záznamem stavu po D73; jeho hodnoty se na build D79 nepřenášejí.

### 2. Výslovný zákaz

- Zakazuje se snížit, odstranit nebo oslabit jakoukoli laťku, práh, negativní kontrolu či aserci proto, aby nové hodnoty prošly. Pin se zpřesňuje na nový renderer, měření se neoslabuje.
- Zakazuje se ručně přepsat kteroukoli jinou rohatku nebo pin, zejména piny docku, horní lišty a připojovacího panelu. Změna jiné rohatky smí jít jen přes zdokumentovanou variantu `*_ZNOVU` a dva zelené běhy.
- Zakazuje se upravit jakýkoli jiný soubor než `preview/vzhled-test.js` a tento záznam; soubory `tokens.css` a `Settings.jsx` vlastní jiná dráha D79.

### 3. Důkazy a podmínka dokončení

- Měření: `$SCR/235-D80-vzhled-probe.cjs`, výstup `$SCR/235-D80-vzhled-probe.out`. Sonda běžela mimo repozitář nad `$SCR/build-final/index.html` se stejným nastavením Playwrightu jako brána (402 x 874, DSF 2, `colorScheme` light i dark, `bezSite`, `Etalon.app.jdi('nastaveni')`). Všech tři karet v obou kůžích mělo shodné výše uvedené hodnoty.
- Dostupný režim: `$SCR/235-D80-vzhled-a11y-probe.cjs`, výstup `$SCR/235-D80-vzhled-a11y-probe.out`, CDP emulace obou preferencí v noční kůži. Druhé selhání brány po první opravě (`$SCR/235-D80-vzhled-gate.out`, aserce `preview/vzhled-test.js:635`) ukázalo `rgb(28, 28, 30)` proti pinu `rgb(23, 23, 19)`; pin dostupného režimu je součástí téže koncové vlny a mění se pouze na naměřenou hodnotu.
- Původní selhání: `$SCR/234-vzhled.out`, aserce `preview/vzhled-test.js:691`, naměřeno `rgb(245, 245, 247)` proti pinu `rgba(255, 255, 255, 0.7)`.
- Podmínka dokončení: dva po sobě zelené běhy celého manifestu `node prime/brany.js` na jednom sestavení, bez `*_ZNOVU` a bez ručně přepsané rohatky. Samotný tento záznam ani jednotlivý zelený běh bránu nezelení.

## D81. Jedna výjimka prázdna vpravo pro Soukromí v bráně stůl po D79 (18. listopadu 2026)

Vlastník 18. listopadu 2026 rozhodl bez nového vstupu, jako koncový krok vlny D79, o jedné úzce vymezené výjimce v bráně `stul`. D79 převedla `Privacy.jsx` z kořene `.s4-workspace` na `.apa-privacy` a z úzkého céla na 72ch čtecí sloupec vycentrovaný v 1440px obalu. Tím přestala sedět výjimka `centrovany-konzolovy-obal` a na 1920 v obou kůžích brána naměřila `prázdnoVpravo 285` bodů proti laťce 40. Jde o deklarovanou výjimku s přesným selektorem a písemným důvodem, ne o ústupek bráně.

### 1. Přesný rozsah

- Jediný měněný zdrojový soubor je `preview/stul.js`. Do pole `VYJIMKY_PRAZDNO` se přidává jeden záznam s klíčem `centrovany-cteci-sloupec-soukromi`, selektorem `[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view="soukromi"]`, `sirka: 680` a českým důvodem s číslem D79. Žádný jiný záznam, laťka ani počet kontrol se nemění.
- Selektor je svázaný s React `app-content`, aby neseděl na skrytý legacy `.view[data-view="soukromi"]`, který je trvale v DOM. Kdyby se výjimka aplikovala globálně, držela by širokou laťku na všech obrazovkách. `sirka: 680` dává limit `(1360-680)/2 = 340` bodů, což je nad naměřenými 285 body a pod žádnou skutečnou vadou.
- Pravidlo mrtvých klíčů zůstává: výjimka se musí reálně aplikovat alespoň na jedno měření, jinak brána padne. Použitá výjimka se nadále tiskne s názvem, důvodem a naměřenou hodnotou.
- Zúžení jevistě na 72ch, posunutí `Privacy.jsx` zpět na `.s4-workspace` ani přepsání snímků D78 (`MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU`) se nepřipouští.

### 2. Výslovný zákaz

- Zakazuje se snížit, odstranit nebo oslabit laťku 40 bodů pro prázdno vpravo na 1920 ani kteroukoli jinou laťku, práh, negativní kontrolu či aserci. Výjimka se vztahuje výhradně na obrazovku `soukromi`.
- Zakazuje se ručně přepsat kteroukoli rohatku nebo snapshot, zejména `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU` a `PROMINENCE_ZNOVU`. Ty zapisuje vždycky brána sama, a to jako zdokumentovaný koncový krok vlny.
- Zakazuje se přidat tichý přeskočovací mechanizmus, `*_ZNOVU` za běhu ani úprava jakéhokoli jiného souboru než `preview/stul.js` a tohoto záznamu.

### 3. Důkazy a podmínka dokončení

- Diagnóza: scratchpad `$SCR/239-stul-diagnose.md`. Zjednodušení na 72ch by prošlo, ale odporuje D79 a posunulo by snímky D78, proto se volí výjimka podle vlastního vzoru brány (`preview/stul.js:714-718`).
- Záznam uzlu: `$SCR/240-D80/03-stul-exception.md`. Výstup brány: `$SCR/240-D80/03-stul-gate-detail.txt`, klíčové řádky `POUŽITÁ VÝJIMKA centrovany-cteci-sloupec-soukromi na Privacy policy ... (prázdno 285, limit 340)` v obou kůžích a `použité výjimky: celoobrazovkovy-okamzik, centrovany-konzolovy-obal, centrovany-cteci-sloupec-soukromi`. Souhrn: `$SCR/240-D80/03-stul-gate.out`, `BUILD_EXIT=0`, `GATE_EXIT=0` v `$SCR/240-D80/03-stul-code.txt`.
- Měření běží pod sdíleným zámkem `flock /tmp/papayai.lock` s izolovanými výstupy `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT` a `PRETEK_OUT`, nikdy nad cizím sestavením.
- Podmínka dokončení: `node prime/brany.js stul` hlásí `problémových: 0` a končí kódem 0; celá vlna pak dva po sobě zelené běhy celého manifestu `node prime/brany.js` na jednom sestavení, bez `*_ZNOVU` a bez ručně přepsané rohatky. Samotný tento záznam ani jednotlivý zelený běh bránu nezelení.

## D82. Nová barevná paleta (18. listopadu 2026)

Vlastník požádal o kompletní výměnu barevné palety za výrazně lepší a hezčí. Rozhodnutí směřuje, ale **provádí se až po merge vlny D79/D80** - výměna palety mění barvy, které brány snapshotují (D74 piny, D76 rohatka, D78 snímky, D80 material slovník), a vyžaduje nové ZNOVU + dva zelené běhy. Před merge by znovu zablokovala release.

### Záměr palety

- Ponechat Apple HIG jako zdroj (systémové sémantické barvy, ne cizí kód).
- Neutralní primitiva `--apa-n0` až `--apa-n8` zůstávají architekturou; mění se jen hodnoty.
- Akcent: jemnější modrá, teplejší neutrály, výraznější ale kontrastní stavové barvy.
- Každá nová hodnota musí projít měřením 4,5:1 na semua pozadích ve věch skinách, včetně komponovaného skla a `--apa-surface-2`.
- Žádná změna se nesmí dopsat rukou do snapshotů nebo rohatky - jen přes `*_ZNOVU`.

### Pravidlo

100 paralelních uzlů připravuje podklady (read only). Implementační vlna palety běží až po merge PR 37 na stabilní main. Detailní nové hodnoty budou zapsány v D83 po měření, ne odhadem.
