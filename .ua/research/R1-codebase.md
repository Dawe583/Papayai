# R1 – Codebase report – Papayai (Papayai PWA)

Datum: 2026-11-19. Zdroj: ruční průzkum `src/`, `supabase/migrations/`, `docs/`, `dist/`, `package.json`, `.env`, `vercel.json`, `README.md`.

## 1. Executive summary

App: statická PWA (React 18, MUI 6, Supabase JS, esbuild), tma jako výchozí vzhled. Jejím hlavním cílem podle README je "jedno místo pro práci i peníze: zakázky (jobs), cash a peněžní tok, runway, klienti, poznámky, sliby, termíny a crypto" (README.md:3).

Architektura: 13 hashových tras (App.jsx:39-54) s rozdělením zobrazení (sidebar 11 položek; spodní tabbar: 2 vlevo Dashboard + Jobs, střední tlačítko Capture, 1 vpravo Cash, více přes More-sheet), které vše odvozují ze stejné mapy `ROUTES`. Data: dva kontextové poskytovatelé (`StoreProvider` – Supabase + localStorage cache `papayai-cache-v2`, store.js:17; `MarketProvider` – watchlist + alerty, marketStore.js:13) plus samostatné tržní klienty (crypto.js – CoinGecko bez klíče). App nemá vůbec žádný zápis do Supabase (evidence: jediná mutace store je `addNote` v store.js:79-90, volaná pouze z Capture.jsx:34).

Dokumentace je anglická (README.md:25,29), komentáře ve zdrojích české bez diakritiky (konvence D87, dokumentováno v README.md:35-36).

## 2. Architecture map

### 2.1 App shell & routing (src/App.jsx, src/main.jsx, src/theme.js, src/styles/tokens.css)

- `ROUTES` – 13 tras: dashboard, jobs, cash, clients, capture, search, settings, activity, insights, markets, watchlist, converter, coin (App.jsx:39-54). Trasování přes hash: `currentRoute()` čte `window.location.hash` (App.jsx:95-101), poslouchá `hashchange` (App.jsx:107-111).
- `SIDEBAR_TABS` (App.jsx:57-59, bez capture) a `MORE_TABS` (App.jsx:62-66) odvozují z `ROUTES`.
- Téma: `data-theme` na `<html>` je jediný prepínač; výchozí tma, podpora "system" skrze `prefers-color-scheme` (App.jsx:71-93, 143-186). Settings.jsx:13-17 drží tři varianty (system/dark/light).
- `Shell` vykresluje Sidebar, TopBar (App.jsx:126-131), aktuální view a Toast (App.jsx:133-137).
- Providers: `ThemeProvider > StoreProvider > MarketProvider > Shell` (App.jsx:176-184).
- Stylování: esbuild bundle ze souborů src/styles/*.css (main.jsx:8-16: tokens, app, gauge, cards, charts, market, responsive, animations) + MUI `theme`/`lightTheme` (theme.js:37-66 – konstatováno dvojicí komentářů v theme.js:1-3 a theme.js:36, že MUI paleta drží hodnoty shodné se tokens.css).

### 2.2 Data layer (src/data/)

`StoreProvider` (store.js:46-104) – stav `data` (EMPTY: jobs, invoices, clients, notes, promises, deadlines, payments; store.js:7-15), `user`, `toast`. `refresh()` (store.js:52-66) – pokud je `configured` a přihlášený, načte všechny tabulky z `TABLES` (store.js:36-44). Mapa a evidence existence DB tabulek:

| App klíč (EMPTY/data) | DB tabulka (TABLES) | evidence |
|---|---|---|
| jobs | zakazky | store.js:37; tabulka existuje (grep tabulek v migracích) |
| invoices | faktury | store.js:38; **tabulka neexistuje** |
| clients | klienti | store.js:39 |
| notes | zapisky | store.js:40; **tabulka neexistuje** (migrace mají `zapisy`) |
| promises | sliby | store.js:41 |
| deadlines | ukoly | store.js:42; existuje (grep; 0011_ukol_zakazka_klient.sql:50-71 do něj dokládá sloupce) |
| payments | platby | store.js:43 |

Zápisové cesty: žádné (viz §4).

`MarketProvider` (marketStore.js:40-130) – watchlist (id mincí v `papayai-market-v1`, marketStore.js:13) a alerty (checkAlerts počítá triggery dle aktuálních cen, marketStore.js:102-118, dále data/alerts.js:35-60). Volá se z `WatchlistView.jsx:35-39`.

`src/data/crypto.js` – `fetchCrypto` (3 mince: bitcoin/ethereum/solana, crypto.js:6-10), `fetchMarkets` (default 50 řádků, crypto.js:51-79), `fetchGlobal` (:82-96), `fetchChart` (:99-112), `fetchCoin` (:115-140). Chyby jako výjimky; Views často ukazují "No data" / "Unavailable".

`src/data/marketHooks.js:9-84` – `usePolledFetch` (mount + interval + skok při hidden tabu + alive), `useMarkets` 60 s, `useGlobal` 120 s, `useChart` jednorázový, `useRates`.

`src/data/metrics.js` – focus/strain/runway scoring ze store (metrics.js:95-165). Komentář na řádce 9-11 dokumentuje, že počítadla (`penizniTok`, `prvni`) byla přesunuta do datového modulu, aby si views nekopírovaly stejná počítadla – dokazatelné kódem: `penizniTok` jednou existuje (metrics.js:75) a kód je zapsán původně z Cash.jsx:174-201; `prvni`/`pole` pomocníci: Cash.jsx:21-29 vs metrics.js:25-31; `datum`/`klicMesice`/`jeVydaj`: Cash.jsx:46-55, 100-105 vs metrics.js:50-58, 66-71.

`src/data/streaks.js` – `noteStreak` (:42-64), `heatDays` (:68-80), `dayKey` (:11-27).

`src/data/alerts.js` – `checkAlerts` (:35-60), `summarizeAlerts` (:64-72), `validateAlert` (:77-88).

`src/data/format.js` – `money`, `compact`, `percent`, `formatPrice`, `formatMarketCap`, `formatVolume`, `formatSupply` (:6-139).

`src/data/rank.js` – `sortMarkets`, `topMovers`, `rankLabel` (:25-74).

`src/data/converter.js` – `convert`, `rate`, `parseAmount`, `coinOptions` (:11-57).

`src/data/hooks.js` – `usePolling` (:7-32, duplikát s marketHooks), `useStableCallback`, `useDebounced`, `useLocalState`.

### 2.3 Views (13, src/views/)

| Trasa | View | Co pokrývá (krátce) |
|---|---|---|
| dashboard | Dashboard.jsx | 3 gauge (focus/strain/runway z metrics.js), BigNumbery (Active jobs, Paid this month, Clients, Overdue deadlines), CryptoBlock, Activity |
| jobs | Jobs.jsx | Fázový popis zákazek (8 fází, Jobs.jsx:13-22), filter All/Active/Paid |
| cash | Cash.jsx | Balance, Income/Expense this month, 30d sparkline (Sparkline.jsx), invoices |
| clients | Clients.jsx | KPI + ProgressRing podíl klientů s webem, seznam s filtr |
| capture | Capture.jsx | StreakCard, formulář pro poznámky (addNote → localStorage), heatstrip 28 dní (heatmap.js:68-80), seznam poznámek |
| search | Search.jsx | Debounce 200 ms (hooks.js:43-50), globální full-text hledání v seznamu |
| settings | Settings.jsx | Vzhled (system/dark/light), Account (signIn/signOut, client.js:36-44), Connection status (Settings.jsx:183-185) |
| activity | Activity.jsx | KPI (jobs this week, tasks done, notes captured), sparkline 14 dní, timeline 20 položek |
| insights | Insights.jsx | 3 gaugy (metriky), cash balance trend 30d, breakdown fází zákazek |
| markets | Markets.jsx | GlobalStats, MarketSearch, tab bar All/Gainers/Losers/Heatmap |
| watchlist | WatchlistView.jsx | Watchlist + triggered alerts + všechny alerty |
| converter | ConverterView.jsx | Převodník měn nad trhy |
| coin (hash) | CoinDetail.jsx | Detail mince z #coin/<id>, PriceChart, AlertForm, Watchlist |

Crypto trhy (views): Markets.jsx, CoinDetail.jsx, ConverterView.jsx, WatchlistView.jsx s komponentami CryptoRow.jsx, CoinSparkline.jsx, MarketSkeleton.jsx, PriceChart.jsx.

Zadání fází zákazek: Jobs.jsx (FAZE_LABELS Jobs.jsx:13-22, FAZE_HANDOVER :24).

### 2.4 Stylování & build

- Tokeny v `src/styles/tokens.css` (dark :3-87, light :90-131), layout v app.css (272 řádků), gaugy v gauge.css (83), karty v cards.css (487), tržní přestavba v market.css (933 řádků), responsive.css (167), animations.css (99).
- Build: `npm run build` → esbuild (build.mjs:20-47): bundle `src/main.jsx` do `dist/app.js` (539,651 B, minified) a `dist/app.css` (40,369 B) + generované `dist/index.html`. Vercel: `buildCommand: npm run build`, `outputDirectory: dist`, SPA rewrites na `/index.html` (vercel.json:9-11).
- `dist/` je commitnutý (první merge f2260ab0), v žádném aktuálním stavu nejsou uncommitted změny v src/.

### 2.5 Data flow

```
Supabase (configured?) ──client.load──▶ StoreProvider.data (store.js:46-66)
                                            │ readCache on init (store.js:47)
Views ──useStore()──▶ data / user / toast / notify / refresh
Views ──useMarket()──▶ watchlist / alerts
Views ──useMarkets/useGlobal/useChart/useRates──▶ CoinGecko (crypto.js)
```

Čtení je watch-only: bez Supabase běží na localStorage cache (papayai-cache-v2); s Supabase ticha při chybě `load` vrátí `[]` (client.js:23-28).

## 3. What exists today (facts from files)

- Fomo gamifikace: StreakCard + heatmap (streaks.js, Capture.jsx:21-100), market watchlist a cenové alerty (marketStore.js, AlertForm.jsx, AlertRow.jsx, WatchlistView.jsx, Watchlist.jsx, alerts.js), top movers/heatmap/chart (rank.js, heatmap.js, MarketTable.jsx, CoinSparkline.jsx, PriceChart.jsx).
- Crypto trhy: Markets, CoinDetail, Converter, Watchlist, MarketSearch, MarketTable, GlobalStats, CoinCard, CoinSparkline, MarketSkeleton.
- Peněžní tok & runway: Cash.jsx + metrics.js (focus/strain/runway gauge karty Dashboard.jsx:185-204, Insights.jsx:172-193).
- Zadání fází zákazek: Jobs.jsx + metrics.js.
- Search přes všechny tabulky: Search.jsx GROUPS (Search.jsx:12-19).

## 4. Gaps vs README purpose (README.md:3)

### 4.1 Termíny – existují v DB

`deadlines` je v EMPTY (store.js:14) a čte se z `load("ukoly")` (store.js:42); tabulka `public.ukoly` v DB existuje (grep -hoE "create table (if not exists )?public\.[a-z_0-9]+" supabase/migrations/; 0011_ukol_zakazka_klient.sql:50-71 do ukoly dokládá sloupce zakazka/klient). Writer UI teprve neexistuje – žádná obrazovka pro vytvoření termínu.

### 4.2 Konkrétní mezery (evidence-first)

1. **Hloubka propojení dat.** `TABLES` (store.js:36-44) odkazuje na existující: zakazky, klienti, sliby, platby, ukoly – ale také na `zapisky` a `faktury`, které **žádná migrace nevytváří**:
   - `invoices → faktury` (store.js:38): v repo vůbec žádná tabulka `faktury` (grep `faktury` v supabase/migrations/ – shoda jen v komentářích 0003, žádný create table; v seznamu tabulek je `objednavky`, `platby`). Důsledek: `data.invoices` vždy `[]` i s úpravami.
   - `notes → zapisky` (store.js:40): DB má `zapisy` (0001_zaklad.sql:196); grep `zapisky` v supabase/migrations/ → 0 shod. Důsledek: `data.notes` se bez Supabase načte z cache, s Supabase vždy prázdné.
2. **Smazání lokálních poznámek při `refresh()`.** store.js:52-66: s connected user udělá `next[key] = await load(table)` a `setData(next)` bez merge s lokální cache. `load("zapisky")` vrací `[]` s chybou (client.js:23-28) → lokální poznámky, které Capture zapsal přes `addNote` (store.js:79-90, Capture.jsx:30-36), se ztratí.
3. **Žádná writery api v Supabase.** Celá appka je read-only: jediná mutace je `addNote` (store.js:79-90, Capture.jsx:34). Žádná funkce vydávající create/save/delete typu addJob nebo addClient existuje (grep `addJob|saveJob|addClient|addPayment` v src/ → 0 zásahů).
4. **Žádný writer UI.** Žádná obrazovka neumožňuje vytvoření nebo editaci jobů, klientů, plateb, invoic nebo fáze zákazek (evidence: všechny views čtou `useStore()`, žádné onSubmit s ukládáním do store).
5. **Uhlopříčka vztahu read/write:** data.jobs → zakazky (existuje), data.promises → sliby (existuje), data.payments → platby (existuje), data.clients → klienti (existuje), data.deadlines → ukoly (existuje). Dva odbočky: notes → zapisky (neexistuje), invoices → faktury (neexistuje).

## 5. Tech debt & inconsistencies

1. **Duplicated metrics.js** – logika zkopírována (metrics.js:9-11): `penizniTok` existuje jednou (metrics.js:75) a kód je zapsán původně z Cash.jsx:174-201; `prvni`/`pole` pomocníci (Cash.jsx:21-29 vs metrics.js:25-31); `datum`/`klicMesice`/`jeVydaj` (Cash.jsx:46-55, 100-105 vs metrics.js:50-58, 66-71).
2. **Dva polling systémy**: `usePolling` (hooks.js:7-32) vs `usePolledFetch` (marketHooks.js:9-53).
3. **Dvojstavený tokenový zdroj**: MUI paleta v theme.js vs tokens.css (theme.js:1-3, 37-66).
4. **Mrtvý preview/** – `preview/` obsahuje jen `_pomlcky.py` (25.9 kB) a `__pycache__`; žádný kód appky. (Project memory uváděl preview/build.py – existence verifikována: neexistuje.)
5. **Absence PWA manifestu/SW** – README mluví o statickém výstupu (README.md:7,16), ale dist/index.html má žádný manifest/link; grep `manifest|serviceWorker|registerSW` v src/ → 0 zásahů.
6. **Malý odkaz v BigNumber**: `maximumFractionDigits: 20` (BigNumber.jsx:15).
7. **Date handling jako string slicing** – `String(hodnota).slice(0,10)` (Cash.jsx:49-50, metrics.js:51-53) bez validace formátu.
8. **Některé třídy inline stavy** – např. Segmented.jsx:18, Toast.jsx – styly tokenů v inline stylech, ne klíčích z tokens.css.
9. **Dokumentační konvence** – backlog dokumenty z project memory (docs/16-backlog.md, 20-upgrade.md) v seznamu docs/ chybí (verifikováno: obsahuje jen 28-d87-design.md, 29-market-tracker.md, intermediate/, tmp/).
10. **Stav dist/** – dist/app.js a app.css mají datum Nov 19 13:33; žádná uncommitted změny v src/ (git status čistý kromě untracked .idea, .ua, hunter, seo, tym).

## 6. Extension points

- **StoreProvider** (store.js:46-104) – přidat writer: `client.save(table, row)` (client.js) + `TABLES` mapa + metody `addJob`/`addClient`/`addPayment` v provideru.
- **useStore/addNote** (store.js:79-90) – ukázka uložení z Capture (Capture.jsx:30-36 volá addNote).
- **MarketProvider** (marketStore.js:40-130) – doplňky: přestavění alerty na trhy (syncAlerts existuje, volá se z WatchlistView.jsx:35-39), dokončení `clearTriggered` (marketStore.js:91-97).
- **Pure data moduly** – konvence D88 (alerts.js, heatmap.js, metrics.js, rank.js, converter.js, format.js, streaks.js): čisté moduly bez vedlejších efektů, vrátí objekty/nuly.
- **Supabase migrations** (supabase/migrations/*) – verzální schéma, které je vidět, že roste (22 číslovaných + 33 timestampedů, celkem 55 souborů).
- **Vercel SPA rewrites** (vercel.json:9-11).
- **Alerty**: AlertForm validuje přes validateAlert (AlertForm.jsx:39-57), `checkAlerts`/`summarizeAlerts` má měřitele (alerts.js:35-60, 64-72).

## 7. Unresolved TODOs (verifikováno)

V žádném souboru v src/ neexistují žádné `TODO`, `FIXME`, `HACK`, `XXX` (grep -rn "TODO|FIXME|HACK|XXX" src/ → 0 zásahů). Jediné "placeholdery" jsou v komentářích: CoinCard.jsx:54, converter.js:41, Clients.jsx:146.

## 8. Recommended dev directions (konkrétní, nevague)

1. **Opravit data-model:** přesunout záznamy `notes` do tabulky `zapisy` a opravit `TABLES` na `notes → zapisy` (inventář nezahrnuje neexistující `faktury` – viz §4.2.1) nebo vytvořit novou migraci vytvořící `zapisky` a přesunout tam data. Věnovat pozornost skrytému riziku smazání poznámek při `refresh()` (§4.2.2).
2. **Writer API pro Supabase:** přidat `client.save(table, row)` v client.js a metody `addJob/addClient/addPayment/...` v StoreProvider; použít existující RPC `dalsi_cislo_faktury()` (migrace 0003) pro číslování invoic.
3. **Merge notes do refresh():** při merge upřednostnit záznamy z lokálního cache, když je server prázdný, nebo přidat `notes` do TABLES jen po shodě tvarů dat.
4. **Jednotná hodnota FAZE_HANDOVER/FAZE_LABELS:** vytvořit `src/data/jobs.js` a vytáhnout konstanty Jobs.jsx:13-24 a metrics.js:6, aby se nemohly dvojný rozdíly.
5. **Unifikace polling:** jeden systém – buď smazat duplicitu `usePolling` (hooks.js:7-32) a přeměť marketHooks na něj, nebo obrátit (přeměť `usePolledFetch` do hooks.js).
6. **Dvojstavený tokenový zdroj:** vytvořit `src/styles/tokens.js` vyexportované ze tokens.css (nebo naopak) a smazat duplikovanou paletu v theme.js.
7. **PWA realism:** přidat manifest.json + service worker; vercel.json rewrites již existují.
8. **Errors:** `client.load` tichou vrátí `[]` – přidat `error` do store a skrýt "No data" při chybě (minimálně explicitní stav).
9. **Vytváření invoic:** při navrhování writeru upřednostnit tabulku `objednavky` – existuje (0008_business_provoz.sql:77), má vlastní číslovací RPC `dalsi_cislo_objednavky()` (0009_business_cisla.sql:77-98) a má RLS (0008_business_provoz.sql:100,128 – je v seznamu povolených RLS), reference schématu platby: id text PK, zakazka FK NULL, cislo text UNIQUE, castka numeric NOT NULL, druh text, vystaveno/splatnost/zaplaceno date, smazano, zmeneno – supabase/migrations/0001_zaklad.sql:167-179.
10. **Writer pro invoices:** pokud se rozhodnout pro tabulku `faktury` misto objednavky, vytvořit ji jako blízký blíže platby (reference 0001_zaklad.sql:167-179).
11. **Verification after writer API:** přidat test, že `data.invoices` vrací záznamy – pro backport z ručního průzkumu 0003 (dvojí počítadlo) použít ZKOUŠKA v 0003: 172-185 (setval dopředu, is_called), 353-358 (posazení sekvence na 12 s čísly 2026/013 až 2026/017), 359-360 (druhý průchod: snímek beze změny, sekvenci se nevrátila dolů).

## 9. Verifikovatelné body (evidence trail)

- App.jsx:39-54, 57-66, 95-101, 103-141, 143-186 (routing, providers).
- store.js:7-15, 17, 36-44, 46-66, 72-90.
- client.js:6-21, 23-28, 30-34, 36-39, 41-44.
- marketStore.js:7-13, 17-38, 40-130.
- marketHooks.js:9-84.
- metrics.js:6, 9-11, 95-165.
- crypto.js:2-10, 51-79, 82-140.
- themes: theme.js:37-66; tokens.css:3-131.
- DB: supabase/migrations/0001_zaklad.sql (create tables klienti/zakazky/platby/sliby/zapisy); supabase/migrations/0008_business_provoz.sql:77; supabase/migrations/0009_business_cisla.sql:77-98; supabase/migrations/0011_ukol_zakazka_klient.sql:50-71; grep absence zapisky/faktury; supabase/migrations/0003_doplnky.sql:172-185, 325-345.
- Build: build.mjs:20-47, dist/ (app.js 539,651 B, app.css 40,369 B, index.html), vercel.json, package.json.

---
*Report vytvořený z kódu v repo: přečteno src/App.jsx, main.jsx, theme.js, styles/*.css, všechny views (App.jsx, Cash.jsx, Clients.jsx, Capture.jsx, CoinDetail.jsx, ConverterView.jsx, Dashboard.jsx, Insights.jsx, Jobs.jsx, Markets.jsx, Search.jsx, Settings.jsx, Activity.jsx, WatchlistView.jsx), všechny src/data/*.js, src/components/*.jsx, src/styles/*.css, package.json, vercel.json, README.md, supabase/migrations/*, docs/28-d87-design.md, docs/29-market-tracker.md, dist/index.html. Nic není vymyslena bez důkazů z souborů.*
