# D88 - Market tracker podle Fomo (19. listopadu 2026)

Vlastník požádal o co největší rozšíření market trackeru v duchu Fomo (streaky, odznaky, gamifikace) na existujícím Whoop rozhraní. Práce proběhla jako větev D88 nad výchozím stavem D87, jeden vlastník souboru na uzel.

## Kontext

- D87 zavedl tmavý Whoop/Fomo vzhled a pětipoložkový spodní tabbar (`src/App.jsx:1`). Krypto bylo původně jen samostatné volání CoinGecko pro tři mince (`src/data/crypto.js:1-4`).
- D86 zavedl čtení kurzů z veřejného API bez klíče (`src/data/crypto.js:1`, `:13`). D88 data nepřesunul do Supabase, ale rozšířil čtení o seznam trhů, globální statistiky, graf a detail (`src/data/crypto.js:51`, `:82`, `:99`, `:115`).
- Rozhraní je anglické, komentáře ve zdrojích české bez diakritiky, zakázané pomlčky ani CJK se nepoužívají (`src/views/Markets.jsx:1-3`).
- Watchlist a alerty jsou nové uživatelské stavy, nikoli data z API. Počáteční stav je prázdný (`src/data/marketStore.js:6-10`).

## Rozhodnutí

- **CoinGecko veřejné API bez klíče.** Společný GET a kontrola odpovědi v `getJson` (`src/data/crypto.js:43-48`), základní URL v `:13`. Seznam trhů čte `fetchMarkets` s výchozím `perPage = 50` (`src/data/crypto.js:51`), globální data `fetchGlobal` (`:82`), historii `fetchChart` (`:99`) a detail `fetchCoin` (`:115`). Chybějící pole se převádějí na `null`, nic se nevymyšlí (`src/data/crypto.js:62-78`).
- **Hooky s pollingem a ochranou skrytého dokumentu.** `usePolledFetch` dělá dotaz při mountu a pak každý interval (`src/data/marketHooks.js:9`, `:34-50`). Tick přeskočí, když je `document.hidden` (`src/data/marketHooks.js:41`), `aliveRef` brání setState po unmountu a `clearInterval` zastavuje časovač (`:46-49`). `useMarkets` běží na 60 s (`:56`), `useGlobal` na 120 s (`:63`), `useChart` jednorázově při změně coinu (`:70-75`).
- **Panely místo nových tras.** Obrazovka Markets drží lokální stav karet All, Gainers, Losers a Heatmap (`src/views/Markets.jsx:14-19`, `:33`) a data bere výhradně z hooků (`:27-28`). Detail mince se otevírá přes hash `#coin/<id>` (`src/views/Markets.jsx:50-53`), tabulka i heatmapa sdílejí stejný seznam (`:61-74`).
- **Watchlist a alerty v localStorage.** Klíč `papayai-market-v1` (`src/data/marketStore.js:12`), čtení a zápis s try/catch pro private mode (`:16-37`). Přidání a odebrání mince `toggleWatch` (`:43-56`), alert se směrem above nebo below, cílovou cenou a časem vzniku `addAlert` (`:60-77`), odebrání `removeAlert` (`:80`) a čištění spuštěných `clearTriggered` (`:89`). Poskytovatel je zapojen v `src/App.jsx:177`.
- **Whoop/Fomo tmavé tokeny.** Tma je výchozí, plátno `#0a0a0c`, akcenty lime `#c8ff4d`, cyan `#00e5ff` a violet `#b39bff` (`src/styles/tokens.css:5`, `:19-22`). MUI paleta drží stejné hodnoty (`src/theme.js:37-50`). Pětipoložkový tabbar s tlačítkem Capture uprostřed a položkou More (`src/components/TabBar.jsx:13-21`, `:79-99`); zbylé obrazovky jsou ve spodním sheetu More (`src/components/TabBar.jsx:102-141`, `src/App.jsx:62-66`).

## Důsledky

- Počet tras roste na 13 položek mapy `ROUTES` (`src/App.jsx:39-54`): dashboard, jobs, cash, clients, capture, search, settings, activity, insights, markets, watchlist, converter a coin. Boční panel i More menu je odvozují z téže mapy (`src/App.jsx:57-66`).
- Trasování přes hash poslouchá `hashchange` (`src/App.jsx:104-108`), neznámá trasa spadne na dashboard (`:95-98`). Nové obrazovky tak nemění router.
- Veřejné CoinGecko API má limity volání. Polling 60 s u seznamu a 120 s u globálních dat (`src/data/marketHooks.js:56`, `:63`) tyto limity respektuje; graf se dotazuje jen při změně vstupu (`:70-75`). Při chybě se zobrazí stav z hooku, ne vymyšlená hodnota (`:23-26`).
- Pro tržní data není Supabase potřeba. Klient a Auth zůstávají pro uživatelská data, ale watchlist a alerty žijí v localStorage (`src/data/marketStore.js:12`).
- Žádné zakázané pomlčky U+2010 až U+2015 ani U+2212, žádné CJK. Anglické UI, české komentáře ve zdrojích.
