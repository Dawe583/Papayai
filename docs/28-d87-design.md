# D87 - Kompletní přestavba podle Whoop a Fomo (19. listopadu 2026)

Vlastník požádal o úplný přepis rozhraní inspirovaný Whoop (kroužky Recovery, Strain a Sleep) a Fomo (streaky, odznaky, gamifikace). Práce běžela jako roj 50 uzlů s jedním vlastníkem souboru na uzel a smyčkami Discover, Specify, Change, Verify, Review, Record.

## Kontext

- Podkladem je návrhová specifikace `322-D87-design-spec.md` a charta roje `323-D87-swarm-charter.md`.
- Dřívější vizuální rozhodnutí D60 až D81 jsou pro tuto větev historie; D87 je nový výchozí směr.
- V datech neexistuje žádné sociální pole, přítel, žebříček ani avatar. `user` je pouze přihlášený Supabase objekt (`src/data/client.js:30-32`).
- Krypto není součástí `store.data`; je to samostatné volání CoinGecko (`src/data/crypto.js:1-3`, `:12`).

## Rozhodnutí

- **Tma je výchozí, světlo je alternativa.** Plátno `#0a0a0c`, akcenty lime `#c8ff4d`, cyan `#00e5ff` a violet `#b39bff` (`src/styles/tokens.css:5`, `:19-22`). Světlý vzhled se zapíná atributem `data-theme` (`src/views/Settings.jsx:10`, `:40`; `src/styles/tokens.css:90`).
- **Tři měřidla z reálných polí store.** Focus, Strain a Runway počítá `src/data/metrics.js` (`focusScore:95`, `strainScore:110`, `runwayScore:121`, souhrn `deriveMetrics:159`). Každé nese `hasData` a `hint`; bez dat se kreslí jen dráha, ne nula vydávaná za měření. Focus vychází z `jobs[].faze` a `deadlines[].hotovo`, Strain z měsíčních plateb, Runway ze zůstatku a měsíčního pálení.
- **Instagram tabbar se středovým plus.** Pět položek, uprostřed tlačítko Capture se znaménkem plus (`src/components/TabBar.jsx:41-51`). Levá dvojice Dashboard a Jobs (`:13-16`), pravá Cash a Clients (`:19-22`).
- **Krypto tracker z CoinGecko.** `fetchCrypto` (`src/data/crypto.js:12`) a formátování `money` (`:27`) zůstávají samostatné volání s vlastními stavy načítání, chyby a prázdna. Nikdy se nepočítá do Focus, Strain ani Runway.
- **Žádná sociální data.** Tam, kde by Fomo chtělo avatary, žebříček nebo text "lidé jako ty", se zobrazí jen pravdivý text "Solo mode - no social data". Odznaky pojmenovávají skutečný počítadlo, například počet zaplacených zakázek.
- **localStorage jako záloha.** Data ze Supabase se ukládají pod klíčem `papayai-cache-v2` (`src/data/store.js:17`, `:21-30`) a při nedostupnosti sítě se z něj čte. Žádná vymyšlená data.

## Důsledky

- Datová vrstva zůstává Supabase podle rozhodnutí vlastníka D86. Klient a Auth jsou v `src/data/client.js:2`, `:15-18`; store přidává jen odvozené selektory (`src/data/store.js:1`, `:36`).
- Brány byly v greenfield větvi odstraněny a neprovádějí se. Žádná laťka, práh ani negativní kontrola se proto nesnižuje; ověření probíhá až u integrátora po spojení uzlů.
- Nasazení běží přes Vercel Git integraci se SPA fallbackem na `index.html` (`vercel.json:4-10`).
- Anglické UI, české komentáře ve zdrojích, žádné znaky U+2010 až U+2015 ani U+2212 a žádné CJK.
