# Papayai

Osobní pracovní dashboard jako PWA. Jedno místo pro práci i peníze: zakázky (jobs), cash a peněžní tok, runway, klienti, poznámky, sliby, termíny a crypto.

## Obrazovky

17 tras: Dashboard, Jobs, Cash, Clients, Capture, Search, Settings, Activity, Insights, Markets, Watchlist, Converter, Portfolio, Screener, Compare, Trends a detail mince.

### Fakturace a cashflow

Serverové číslování faktur (RPC sekvence s offline fallbackem), recurring faktury z retainer smluv, time tracking → faktura z focus sessions, PDF faktury s českou diakritikou (embedded Roboto regular+bold subset), českou desetinnou čárkou, DPH rozpadem pro plátce, IČO/DIČ odběratele a vektorovým SPD QR; cizoměnové faktury tisknou CZK ekvivalent se zamčeným kurzem. Odeslání faktury mailto s CRM záznamem, upomínky overdue faktur, ISDOC 6.0.2 export jednotlivě i batch ZIP pro účetní (CSV s DPH sloupci), editovatelná vazba platba↔faktura s auto-reconcile zaplacenosti, migrace legacy kontaktů jedním klikem, CSV import s párováním. Fio banka API: read-only token ve vaultu na serveru, edge funkce importuje pohyby 3 dny zpět s dedup idempotencí; nastavení v Settings, manuální sync v Cash.

### Market tracker (D88 a D89)

Trhy z veřejného CoinGecko API bez klíče: 50 mincí, globální statistiky, historický graf, heatmapa, trending coiny, kategorie a sentiment (Fear and Greed z alternative.me). Technické ukazatele SMA, EMA, RSI, lineární trend a volatilita se počítají z reálné historie cen. Screener filtruje mince podle tržní kapitalizace, objemu a změny. Portfolio počítá P and L z vlastních držeb v localStorage. Konvertor převádí mezi mincemi a fiat měnami (kurzy z Frankfurter API). Cenové alerty a watchlist se ukládají v localStorage. Export do CSV a JSON.

## Technologie

React 18, Material UI 6 (MUI), Supabase JS, lucide-react a esbuild. Statický výstup bez serveru.

## Build

```
npm install
npm run build
```

Výstup: `dist/index.html`, `dist/app.js`, `dist/app.css`. Vývojový režim: `npm run dev` (watch).

## Nasazení

Primární produkce je GitHub Pages na `dawe583.github.io/Papayai`, nasazená z větve `gh-pages` (mirror `dist/`). Druhá produkce běží na Vercelu `dsakapp.vercel.app` přes Git integraci nebo `npm run deploy` (`vercel --prod`) - vyžaduje přihlášení se scopem týmu `sitespot`; osobní token bez týmového přístupu nasazení odmítne. Obě produkce by měly nést stejnou verzi, kontrola: otisk `CACHE` v `sw.js` na obou doménách.

## Konfigurace

Proměnné `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY` se předávají v čase buildu přes `define` v `build.mjs`. Bez nich aplikace běží v lokálním režimu bez dat, prázdné tabulky, žádná vymyšlená data.

## Data

Supabase je kanonický zdroj synchronizovaných pracovních záznamů. Pro offline práci se jejich lokální kopie ukládá do IndexedDB a do cache v localStorage (`papayai-cache-v2`); čekající změny drží outbox. Tržní watchlist, cenové alerty a portfolio jsou oddělená lokální data ukládaná v localStorage (viz výše). Aplikace netvoří ukázková ani vymyšlená data.

## Design

Inspirace D87 Whoop/Fomo. Specifikace v `docs/28-d87-design.md`.

## Konvence

UI je anglické, komentáře ve zdrojovém kódu české. Zakázané pomlčky (U+2010 až U+2015, U+2212) a znaky CJK se v kódu nepoužívají.
