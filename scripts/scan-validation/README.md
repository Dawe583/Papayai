# Receipt-scan validation corpus

Testovaci korpus a validacni harness pro AI receipt scanning. Slouzi k okamzite
verifikaci kvality extrakce na realistickych ceskych uctenkach po deployi edge
funkce `receipt-scan` — a offline self-testu harnessu jeste pred nim.

## Obsah

- `corpus/` — 6 syntetickych ceskych uctenek jako PNG + ground truth JSON ke kazde:
  - `albert-supermarket` — supermarket, rozpis DPH 12/21 %, vitezna sazba 21 %
  - `hostinec-restaurace` — restaurace, 12 % jidlo / 21 % alkohol, vitezna 12 %, datum s mezerami `3. 12. 2026`
  - `orlen-benzina` — benzinka, uzka uctenka, castka pres tisic `1 796,42` (mezera jako tisicovy oddelovac)
  - `alza-eshop` — e-shop potvrzeni, ISO datum `2026-12-06`, castka `3 239,00`
  - `vecerka-bez-dph` — maly obchod zcela bez rozpisu DPH (`vatRate`/`vatAmount` maji vyjit `null`)
  - `kavarna-stepana` — kavarna, jehlickovy font, jedna sazba 12 %
- `receipts.js` — datove definice; PNG i ground truth se generuji z tehoz zdroje,
  takze se nemuzou rozejit. DPH rozpis se pocita stejne jako na realnych uctenkach.
- `lib/` — PNG enkoder (cisty node, zadne zavislosti), bitmap font 5x7 s ceskou
  diakritikou, renderer uctenek (layouty, noise, barcode, inverted hlavicky),
  DPH matematika.
- `generate-corpus.js` — regeneruje PNG + JSON v `corpus/` (deterministicke, seedovane).
- `validate.js` — validacni harness (offline i live rezim).

## Offline self-test (bez site, bez deploye)

```sh
node scripts/scan-validation/validate.js --offline
```

Overi samotny harness: nacteni korpusu, base64 pipeline, tolerantni
`parseExtraction` z `scan-core.mjs` (stejny kod jako produkcni edge funkce),
porovnavaci logiku a report. Mock simuluje surovou textovou odpoved modelu —
prochazi tedy i brace-scan parsovani JSONu. Vysledek ma byt 100 % ve vsech
polich; neni to dukaz kvality LLM, ale dukaz, ze harness funguje. Soucasti je
self-test, ktery overi, ze evaluace umi poznat i chybu (offline rezim by jinak
mohl projit i s rozbitou porovnavaci logikou).

## Post-deploy validace (live rezim)

Po deployi edge funkce `receipt-scan`:

1. Ziskej user JWT prihlaseneho uzivatele:
   - otevri produkcni appku, prihlas se, v DevTools konzoli:
     ```js
     JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('sb-') && k.endsWith('-auth-token')))).access_token
     ```
   - nebo si token vyrob pres `supabase.auth.signInWithPassword` v node scriptu.
2. Spust validaci:

   ```sh
   export SCAN_USER_JWT="<access_token>"
   node scripts/scan-validation/validate.js
   ```

   Volitelne env: `SCAN_SUPABASE_URL` (default produkcni projekt),
   `SCAN_ANON_KEY` (default publishable klic z `src/data/client.js`).

3. Cteni reportu:
   - per-receipt radek: `✓/✗` pro kazde pole (merchant, amount, currency, vatRate, vatAmount, date)
   - u chyb vypisuje expected vs actual
   - per-field accuracy sumarizace na konci
   - exit code 1 = scan errory; `--strict` navic exit 1 pri worst field accuracy < 80 %
   - `--json report.json` zapise strojovy report, `--only albert,orlen` filtruje subset

### Co se hodnoti

| pole | pravidlo |
|---|---|
| merchant | fuzzy: normalizace (lowercase, bez diakritiky), rovnost / contains / token overlap ≥ 0.6 |
| amount, vatAmount | exact (tolerance 0.011), `null` vs `null` = pass |
| vatRate | exact, `null` vs `null` = pass |
| date | exact ISO `YYYY-MM-DD` |
| currency | exact |

## Regenerace / rozsireni korpusu

```sh
node scripts/scan-validation/generate-corpus.js
```

Novy receipt = nova definice v `receipts.js` (polozky s cenou vcetne DPH a sazbou,
layout volby, ops builder). Ground truth JSON se vygeneruje sam — rucne ho nikdy
needovat. Charset je uppercase + cislice + interpunkce + ceska diakritika
(`lib/font.js`); minuscule jsou jen `c`, `l`, `x` (Kč, litry, nasobeni).
