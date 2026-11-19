# D89 - Market v2 design

## Kontext

Papayai je staticka PWA. D89 doplnuje trzne obrazovky nad vestavbami D86 (CoinGecko data, src/data/crypto.js:1), D87 (App shell, src/App.jsx:1) a D88 (watchlist a cenove alerty, src/data/marketStore.js:1). Supabase zustava zdrojem pravdy pro uzivatelska data, trh se cte z verejnych API a drzby portfolia z localStorage. Zadny IndexedDB, zadna vymyslena data: chybejici pole je vzdy null nebo prazdne pole (src/data/sentiment.js:15, src/data/trending.js:24, src/data/portfolio.js:23).

Shell drzi 17 tras v jedne mape ROUTES (src/App.jsx:47-66): dashboard, jobs, cash, clients, capture, search, settings, activity, insights, markets, watchlist, converter, portfolio, screener, compare, trends a coin. Detail mince se ridi hashem #coin/<id> (src/App.jsx:110-112), ostatni trasy se prepinaji pres hash (src/App.jsx:107-113).

## Rozhodnuti

- Fear & Greed z verejneho alternative.me API bez klice (src/data/sentiment.js:2). fetchFearGreed cte value, value_classification a timestamp, chybejici pole vraci null (src/data/sentiment.js:12-23). Pasma 0-24 / 25-44 / 45-54 / 55-74 / 75-100 a barva jako CSS token (src/data/sentiment.js:25-41).
- Trending z CoinGecko endpointu /search/trending bez klice (src/data/trending.js:8,40-44). Z kazdeho zaznamu se bere sest normalizovanych poli (id, symbol, name, rank, score, thumb), zbytek se zahodi a chybejici hodnoty zustavaji null (src/data/trending.js:22-35).
- Categories z CoinGecko /coins/categories?order=market_cap_desc, prvnich 15 kategorii serazenych podle kapitalizace (src/data/categories.js:18-28).
- Portfolio P&L v localStorage pod klicem papayai-portfolio-v1 (src/data/portfolio.js:7). readHoldings a writeHoldings kryji private mode try/catch (src/data/portfolio.js:23-41). portfolioStats pocita value, cost, pnl a pnlPct na radek a totalPnl jako totalValue minus totalCost, do celkovych souctu vstupuji jen pozice se znamou cenou (src/data/portfolio.js:81-119). addHolding prijme jen kladne konecne mnozstvi a nakupni cenu (src/data/portfolio.js:46-59).
- SMA, EMA a RSI jako ciste funkce nad polem cen, vstup se nikdy nemeni a neplatny vstup da prazdne pole (src/data/indicators.js:9-95). Posledni platnou hodnotu vraci latest (src/data/indicators.js:99-108). Vstupni rady pochazeji z realneho grafu fetchChart (src/data/crypto.js:99-112) pres hook useChart (src/data/marketHooks.js:70-77).
- Trend z realne historie linearni regresi trendLine (sklon, prusecik s osou y, r2 a body), project omezuje odhad na 1000 kroku a trendLabel rozlisuje Uptrend, Downtrend a Flat (src/data/regression.js:29-101).
- Volatility z desetinnych vynosu realneho radu: returns, populacni stddev a annualizedVol jako sd * Math.sqrt(365) * 100, pasma Low, Moderate, High a Extreme (src/data/volatility.js:16-67).
- Screener filtruje realne markety podle prahu market_cap, total_volume a price_change_percentage_24h a prepinace onlyPositive, null prah se ignoruje (src/data/screener.js:7-14,40-74); activeFilterCount pocita aktivni filtry (src/data/screener.js:78-90).
- Compare normalizuje dve realne cenove rady na spolecnou osu procentnich zmen od prvni ceny a vypocte spread jako zmena A minus zmena B (src/data/compare.js:24-70).
- Fiat rates z verejneho Frankfurter API, kurzy CZK, EUR a GBP vuci USD, chybejici pole jako null (src/data/fiat.js:2-19).
- Notifications pres Notification API s tichym ignorovanim pri odmitnuti, requestPermission vraci granted, denied nebo unsupported (src/data/notify.js:8-34). Spousteni cenovych alertu resi checkAlerts (src/data/alerts.js:35-60) a synchronizaci do uloziste syncAlerts (src/data/marketStore.js:102-118).
- Export pres toCSV, toJSON a downloadText za pomoci Blob a anchoru, bez trvaleho zapisu do uloziste (src/data/export.js:5-51).

## Dusledky

- Vsechny vypocty jsou ciste a bez vedlejsich ucinku mimo predane objekty a localStorage, takze se daji overit nasucho bez site a bez cizich dat (src/data/indicators.js:1-4, src/data/volatility.js:1-4, src/data/compare.js:1-4).
- Chyba API nebo prohlizece neutece do UI nezlapanou vyjimkou: getJson hlasuje jednou anglickou zpravou, private mode se tise ignoruje, Notification i download se tise ignoruji (src/data/sentiment.js:5-9, src/data/portfolio.js:24-40, src/data/notify.js:26-34, src/data/export.js:35-50).
- Zakazane pomlcky U+2010 az U+2015 a U+2212 se v kodu ani v komentarich nepouziji, vsude je ASCII U+002D (src/data/portfolio.js:3-5, src/data/indicators.js:3-4). Tento dokument ma stejne omezeni a neobsahuje CJK.
- 17 tras zustava v jedne mape ROUTES, nova obrazovka se prida jednim radkem a pripadne do SIDEBAR_TABS ci MORE_TABS (src/App.jsx:47-78).
