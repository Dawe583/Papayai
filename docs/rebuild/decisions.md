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
