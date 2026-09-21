# Vlna 4: promakanost. Angličtina dopitá, sklo, ASCII futurismus, plná deska

> **STAV 23. srpna 2026: ODVEDENO.** Vlna 4A i 4B proběhly, brány
> (build, check, projdi, stul, shoda) jsou zelené. Co konkrétně: poslední
> české celky přeloženy (80-revize.js, data.js, 20-penize.js "tedy limit",
> mapa záloha/doplatek v reportu), liquid glass na liště, dialogu,
> plachtě, paletě a přilepených hlavičkách, auto-fit drah s dolíčenou
> laťkou prázdna na 1920, count-up hlavního čísla, fyzika najetí,
> bubliny všech grafů na dotyk i myš, boky doplněny na Capture, Cash rok,
> Fakturu i Scenarios, ASCII prázdné stavy napříč appkou a galerie
> kreseb ve vzorníku. Poučení pro příště stojí v app.css u "Pád na jednu
> dráhu": spodní mezera přes .stage::after s grid-column 1/-1 brání
> auto-fit sbalit prázdnou dráhu; mezeru v mřížce nese padding-bottom.
> Úroveň 2 skla (SVG lom světla za @supports) zůstává jako jediná
> otevřená položka tohoto plánu.

Zadání od Davida z 22. srpna, doslova a celé, protože z něj plyne všechno:

1. Appka má být **celá v angličtině se vším všudy**. Na větvi upgradu je
   už skoro hotová; revize našla poslední celky, hlavně Audit
   (`80-revize.js`) a hodnoty z `data.js`, které jdou na displej.
2. Design ještě jednou pořádně dotáhnout: **plno animací a efektů**,
   appka má být maximálně interaktivní.
3. Kompozice na PC má **pokrýt celou obrazovku monitoru**, nic nemá
   zůstat prázdné uprostřed ani vpravo.
4. Najít knihovny s UI komponentami a **využít co nejvíc komponent**,
   klidně design překopat do stylu Apple, včetně **liquid glass**,
   ale zachovat minimalismus.
5. Styl: minimalistický futurismus, jako AI společnosti, **klidně i
   ASCII**.
6. Analyzovat codebase a navrhnout vylepšení: moduly, funkce, třeba
   **agenta na hledání zakázek i na jiných portálech**.

Tenhle soubor je plán. Řídí se jím vlny 4A až 4C a drží pravidla
`docs/22-agenti.md`: výhradní vlastnictví souboru, zámek na sestavení,
brány do nuly.

---

## 0. Co už stojí a je to základ

Po sloučení větve upgradu do mainu (merge `140646e`) appka umí:

| Vrstva | Soubor | Odkud je chování | Stav |
| --- | --- | --- | --- |
| Povelová paleta Cmd K | `preview/povel.js` | cmdk (shadcn/ui) | hotovo, hledá obrazovky, zakázky, klienty, úkony |
| Hlášky ve stohu | `preview/povel.js` | Sonner | hotovo, tři vidět, samy odcházejí |
| Tabulkový model | `preview/tabulka.js` | TanStack Table core | hotovo, řazení, filtr, stránkování, lepení hlavičky |
| Kresby grafů | `preview/kresba.js` | Recharts (anatomie) | osy, mřížka, bublina, jiskry |
| Chování vrstev | `preview/soucastky.js` | Radix UI | past zaostření, Escape, roving tabindex |
| Pružiny | `preview/pohyb.js` | Motion (spring) | tuhost, tlumení, hmota přes `linear()` |
| Ikony | `preview/icons.js` | Lucide (ISC) | tah 2 body, mřížka 24 |
| Materiál | `preview/etalon.css:652` | Apple HUD | `--material-rozostreni: blur(20px) saturate(180%)`, třída `.material` |
| Deska | `preview/app.css:834` | Apple Weather/Mail | sloupce `minmax(270px,1fr)`, 1920 dává pět drah |

Brány po merge: build, check, projdi, stul zelené; shoda v smířlivém
režimu (64 rozdílů počtu z boků, tvar a kresba na bod v nule).

## Rozhodnutí, která tahle vlna dělá

### 1. Knihovny: chování se přepisuje, nepřidávají se balíčky

Rešerše 22. srpna potvrdila plán z `docs/20-upgrade.md`. Kandidáti:

- **Web Awesome 3.11** (nástupce Shoelace, MIT core, 66 až 70 web
  komponent bez build kroku) a **Material Web** (`@material/web`,
  Lit web komponenty). Obojí by šlo vložit do jednoho souboru, ale
  nesou vlastní token systém, vlastní písmo a vlastní vzhled, který by
  se musel potlačovat, aby nechal pracovat etalon. To je druhý návrhový
  systém vedle prvního, přesně ta nekázeň, kterou má minimalismus
  vyloučit.
- **React rodina** (shadcn/ui, Radix, TanStack, Recharts, Motion,
  Sonner, cmdk) vyžaduje bundler a přepsání 24 tisíc řádků.

**Rozhodnutí: žádný nový balíček.** Postupuje se stejně jako dosud:
zdroj knihovny se přečte, přepíše se CHOVÁNÍ do vanilly do vzorníku
`preview/knihovna.html` s uvedením autora a verze v komentáři. Do
repozitáře nejde ani jeden cizí soubor. Vlastnost "otevře se z disku"
se tím zachová celá.

Co z toho pro tuto vlnu plyne: doplnit do vzorníku rodiny, které ještě
chybí, a to opět přepisem chování, ne vzhledu.

### 2. Liquid glass: dvouúrovňová, měřená

Apple Liquid Glass je na webu reálné jen po vrstvě rozostření;
lom světla (refrakce) jde napodobit SVG filtrem přes
`backdrop-filter: url(#filtr)` a ten umí jen Chromium
(rešerše: ekino.fr, sorrell.info, css-tricks.com, webtricks.dev).
Plán tedy má dvě úrovně a obě za branou podpory:

- **Úroveň 1, všude kde něco plave:** třída `.material` dostane
  kompletní recept. Průsvitný tint podle skinu, `backdrop-filter`
  z tokenu, **speculární rám** (inset bílá linka nahoře, tlumená dole),
  **lesk** (diagonální přechod v pseudoprvku, mix-blend-mode screen)
  a jemný stín pro oddělení od obsahu. Nasadí se na lištu, značku,
  dialog, závěs plachty, povelovou paletu a přilepenou hlavičku
  tabulky. Text na skle si nese plnou tuš, takže kontrastní brána
  měří pořád tutéž barvu.
- **Úroveň 2, Chromium only:** SVG filtr s `feTurbulence` plus
  `feDisplacementMap` mírného scale (do 12), zabalený v
  `@supports (backdrop-filter: url(#x))`, jen na dvou podpisových
  místech: povelová paleta a dialog. Nic velkého a rolujícího, aby
  netopil FPS.

Pravidlo kontrastu zůstává: sklo smí být sklem jen tam, kde pod ním
prolétává obsah. Nad plochým podkladem dává `.material` stejný výsledek
jako pevná barva, takže se ničím nelže.

### 3. ASCII futurismus: jedna vrstva, tři místa

Minimalistický futurismus AI stránek je: monospace detaily, strojácké
popisky verzálkami, ASCII znak jako obrázek v prázdném stavu. V appce
to znamená:

- **Nová rodina vzorníku `.ascii`**: monospace blok Space Grotesk
  tabulkovými číslicemi, tuš 3, řádkování 1,4. Bez rámu, bez plochy.
- **Prázdné stavy** dostanou kromě věty malou kresbu z ASCII znaků
  (mřížka, šipky, tečka), vždy v tuši 3, nikdy v akcentu.
- **Sekční popisky** v bocích přejdou na strojácký formát
  `SEKCE · PODROBNOST` s mezera tečka mezera, jak to má radarový
  HUD. Verzálky T6 zůstávají, přibude jen interpunkce.

Nepřehánět: ASCII je koření, ne jídlo. Na obrazovce nejvýš jeden
ASCII prvek mimo prázdné stavy.

### 4. Interaktivita: každá součástka odpoví

Stav ze včerejška je dobrý a vlna ho dotahuje na tři pravidla:

1. **Každé číslo, které dorazí, dorazí pohybem.** Sloupce grafů,
   hladiny, pruhy postupu jedou přes `--t-hodnota` s pružinou bez
   překmitu (hodnota ukazuje fakt, ne náladu).
2. **Každý seznam přijede po lamelách** a položka pod ukazovátkem
   zareaguje zvednutím o bod a tuší, ne jen barvou.
3. **Hlavní číslo obrazovky se spočte před očima** (count-up 300 ms
   standard, jednou při příchodu, ne při každém překreslení).

K tomu bublina grafu na dotyk i myš (kresba.js ji má, dohlédnout,
že ji mají všechny grafy), a povelová paleta jako dálnice: Cmd K,
psaní, šipky, Enter, bez myši.

### 5. Plná deska: dokrýt sedm obrazovek a prázdné středy

Mřížka je hotová, chybají obsahy:

| Obrazovka | Stav | Co dostane do boku |
| --- | --- | --- |
| Capture (10-zapis) | bez boku | dnešní součet, poslední zápisy, nápověda syntaxe |
| Cash rok (14-kasa-rok) | bez boku | rozpad VAT, paušál, daň, odkaz na forecast |
| Faktura (15-faktura) | bez boku | souhrn zakázky, platby, lhůta |
| Scenarios (28-scenarios) | bez boku | vysvětlení pák, aktuální hodnoty proti scénaři |
| Audit (31-ukony) | bok má | jen přeložit, obsah už stojí |
| Login (34-prihlaseni), Úvod (21-uvod), Knihovna (35-knihovna) | bez boku **schválně** | úvodní a přihlašovací obrazovka je plakát, knihovna je vzorník |

Druhá polovina práce je **střed**: obrazovky, které mají bok, ale
nevylíhly do všech drah (Cash na 1920 držel prostřední sloupec
prázdný). Pravidlo: široká kresba (graf, tabulka, mřížka roku) jde
přes všechny dráhy (`grid-column: 1/-1`), próza drží 444, a když má
obrazovka méně bloků než drah, stahuje se na tři, nikdy nezůstane
díra uprostřed.

---

## Angličtina: poslední celky

Revize 22. srpna našla tyhle ostrovy, všechno jde do angličtiny
podle glosáře `docs/21-slovnik.md`:

| Kde | Co |
| --- | --- |
| `preview/moduly/80-revize.js` | celý modul Audit: DRUHY popisy, řádky, plachta Nález, hlášky |
| `preview/data.js` | checklisty názvy a texty, nálezy (nadpis, věta, akce), hori(), skupina Rozhodnutí, slib text |
| `preview/moduly/10-cas.js` | TYPY popisky jdou přes slovník, dohlídnout |
| `preview/app.js` | rezidua hlášek rámu |

Pravidla se nemění: datové klíče zůstávají české, překládá se až
zobrazení; měna zůstává Kč; komentáře a dokumentace zůstávají česky;
žádné pomlčky U+2010 až U+2015 ani U+2212.

## Vylepšení nad rámec designu: analýza a návrhy

Oddíl se NEPOUŠTÍ v této vlně, je to mapa další práce. Pořadí podle
hodnoty:

1. **Lovce na soukromé trhy.** Lovce dnes čte jen veřejné zakázky
   (Hlídač státu) plus tři zdroje, které končí v surových datech.
   Návrh rozšíření o fáze: (a) RSS a API portálů s IT prací
   a freelance zakázkami v ČR (Jobs.cz RSS, Freelance.cz, Welcome
   to the Jungle CZ), (b) mezinárodní trhy přes veřejná RSS a API
   (Upwork RSS podle tagů, We Work Remotely, Remote OK), (c) GitHub
   Jobs nástupce aHN topic feedy. Každý zdroj samostatným čtením
   v `hunter/zdroje/`, stejná kázeň: ETag, surova data do artefaktů,
   posudek modelem, do appky jen ověřené nálezy. Rizika zapsat
   předem: licenční podmínky portálů, frekvence, duplikáty mezi
   zdroji (řeší hash URL a titulku).
2. **QuantX později.** TradingView Lightweight Charts až ve chvíli,
   kdy bude co kreslit (svíčky z ceny práce?), dnes ne.
3. **Offline sync report.** Supabase je zdroj pravdy, IndexedDB
   kopie; chybí obrazovka, která řekne, jestli jsou kopie s sebou
   (poslední pull, počet neodeslaných změn). Malá práce, velký klid.
4. **Záloha automatická.** Uložení do souboru je ruční; přidat
   pravidelný export do složky přes File System Access API tam, kde
   je, jinak připomínku stáří zálohy na Settings.
5. **PWA aktualizace viditelně.** sw.js má keš obsluhu, ale člověk
   neví, že vyšla nová verze; hláška do stohu hlášek po události
   updatefound.

## Vlny a vlastnictví souborů

### Vlna 4A, čtyři agenti souběžně

| Agent | Vlastní | Zakázka |
| --- | --- | --- |
| J1 jazyk | `preview/moduly/80-revize.js`, `preview/data.js` | poslední české celky do angličtiny |
| J2 sklo | `preview/etalon.css`, `preview/povel.css`, `preview/tabulka.css` | liquid glass úroveň 1 a 2, nasazení na plavoucí vrstvy |
| J3 deska | `preview/app.css` | pravidlo tří drah místo díry, doladění 1024 až 1920, lesk na liště |
| J4 pohyb | `preview/pohyb.css`, `preview/pohyb.js`, `preview/grafy.css`, `preview/kresba.js` | count-up, lamely všude, fyzika najetí, bubliny grafů |

### Vlna 4B, čtyři agenti souběžně, po 4A

Skupiny obrazovek s jejich moduly, výhradní vlastnictví:

| Agent | Obrazovky | Moduly |
| --- | --- | --- |
| B1 peníze | 09-kasa, 14-kasa-rok, 15-faktura, 23-vyhled | 20-penize, 60-vyhled |
| B2 obchod | 04-zakazky, 05-zakazka, 06-nova, 17-klienti, 18-klient, 19-nabidky, 20-sliby, 26-radar, 27-outreach | 40-obchod, 90-radar, 95-outreach |
| B3 rám | 10-zapis, 11-hromadka, 12-hledani, 13-nastaveni, 22-data, 29-board, 30-report, 31-ukony, 32-github, 33-pripojeni | 30-zapis, 50-system, 70-board, 72-github, 75-report, 78-ukony |
| B4 vzorník | 35-knihovna, 02-nabidka, 21-uvod, 34-prihlaseni, 24-terminy, 28-scenarios | soucastky.js, 85-scenarios, 70-terminy |

Společné zadání B: boky podle tabulky výš, ASCII prázdné stavy,
interaktivita podle tří pravidel (hodnota jede s pružinou bez
překmitu, seznamy přijíždějí po lamelách a řádek pod ukazovátkem
zareaguje zvednutím, hlavní číslo se spočte před očima přes helper
z pohyb.js), angličtina do nitra, komentáře česky.

### Vlna 4C, jeden agent

Brány: projet všech osm, opravit, co vlna 4A a 4B pokazila, a
dohlédnout na `shoda.js --prisne` na nových bocích. Pak sestavení,
snímky na 402 a na 1920, graphify update.

## Brány průběžně

Každý agent před odevzdáním: `python3 preview/build.py`,
`node --check` svých JS souborů a brány nad svými obrazovkami
(check, projdi). Zákazy: nemazat brány, nepsat pomlčky, nechat
`prefers-reduced-motion` ignorované (Davidovo rozhodnutí), neměnit
měnu, nepřejmenovávat datové klíče.
