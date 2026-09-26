# Integrace B2 (lov po uctatech) a B1 (lead na zakazku)

Drahy Lov a B1 dobehly, tahle draha nesla jejich zapis do manifestu, opravila
neaktualni cast jednoho UI modulu, udelala fixture Lovu uprime a srovnala tri
dokumenty s kodem. Vlastni soubory jsou vyhradne ty, co jsou ve sloupci
"Soubor" nize. `tasks/*.md` nebyly upraveny, `python3 preview/build.py` ani plny
manifest se nespustily, zadna rohatka se nesahala, zadny `git` zapis nebezel.

## Soubory a proc jednou veta

| Soubor | Proc jednou veta |
| --- | --- |
| `prime/brany.js:105-106` | Dve nove text/brana brany (`li-hunt-uctaty`, `lead-na-zakazku`) vlozene vedle `li-job-requeue`, `li-delete-guard` a `vlastnictvi-dat`, tedy mezi text/brany stejne ceny; poradi zbytku listu se nemenilo. |
| `preview/moduly/96b-automation-management.js:143-151` | Poll stavu Lovu cte radek vybraneho odesilatele (`account=eq.<ucet>`) misto prvniho radku, ktery odpove doplni, a bez vybraneho odesilatele stav nevymysli. |
| `lihunt/recurring-test.cjs:8-57, 133-164` | Fixture nese `account` a `hunt_enabled`, cte podle uctu a rezervace odmita ucet bez zapnuteho radku; pridany tri negativni pripady. |
| `lihunt/pipeline-test.cjs:14-28` | Fixture nese `account:'sender'` a `hunt_enabled:true`, cti filtruje podle uctu a mock rezervace respektuje povoleni. |
| `supabase/tests/README.md:16-39, 60-70` | Opraven pakt o sdilenem stavu Lovu a pridana tabulka, ktery testy nepotrebuji PGlite. |
| `supabase/functions/li-discovery/README.md:63-79, 109-122, 144-171, 186-203` | Tichy planovac, diagnosticky dotaz a rotace tajemstvi uz nesmi mluvit o jednom sdilenem stavu ani o `hunt_account` jako o podmince behu. |
| `docs/linkedin-discovery-verification.md:3-10, 63-86, 119-127, 138-149` | Omezeni "jediny ucet" je nahrano tim, co ted delka opravdu, a v seznamu proselo pridany obe nove brany. |
| `scratchpad/plan-1.0.1/root/integrace-b2-b1.md` (novy) | Tento report. |

## Prikazy a exit kody

| Prikaz | Exit | Co vyslo |
| --- | --- | --- |
| `git status --porcelain` (pred zmenou) | 0 | 23 polozek; mezi nimi `lihunt/beh.js`, obe nove migrace, oba nove testy, `preview/screens/02-nabidka.html` |
| `node prime/brany.js --list` | 0 | 70 bran (pred registraci 68), radek 39 a 40 jsou nove |
| `node prime/brany.js --preflight li-hunt-uctaty lead-na-zakazku` | 0 | oba skripty existuji, zadna brana se nespustila |
| `node prime/brany-test.js` | 0 | `tests 20, pass 20, fail 0` |
| `node prime/brany.js li-hunt-uctaty lead-na-zakazku` | 0 | obe `ano`, `Vsechny spustene brany vratily nulu` |
| `node prime/brany.js automation-ui automation-profile-ui lautomation` | 0 | tri `ano` |
| `node prime/brany.js fikce lihunt lihunt-testy` | 0 | `vymyslenych zaznamu celkem: 0`, `NASUCHO 48 z 48`, `Lihunt sada: 13 z 13 souboru proslo` |
| `node preview/automation-ui-test.cjs` | 0 | `automation UI regressions passed` |
| `node preview/automation-profile-ui-test.cjs` | 0 | `Profile research UI: legacy blocking, readiness, sources and escaping passed` |
| `node preview/lautomation-nasucho.js` | 0 | 0 (node:test, viz `/tmp/int-lau.log`) |
| `node supabase/tests/lead-na-zakazku.cjs` | 0 | `98 checks passed` |
| `node supabase/tests/li-hunt-po-uctatech.cjs` | 0 | `Celkem 516 kontrol, z toho 13 zmutovanych kopii` |
| `node lihunt/recurring-test.cjs` | 0 | `... per-account hunt permission, so an account without an enabled state row is never reserved and a hunt revoked mid-run ends as failed.` |
| `node lihunt/pipeline-test.cjs` | 0 | `Backend pipeline passed ... EXTERNAL RESPONSES ARE FIXTURES.` |
| `node prime/testy.js lihunt` | 0 | `Lihunt sada: 13 z 13 souboru proslo` |
| `node lihunt/nasucho.js` | 0 | `NASUCHO 48 z 48 kontrol proslo` |
| `node /tmp/int-poll-smoke.cjs` (skokovy, mimo repo) | 0 | `POLL SMOKE OK`; tri URL: `...&account=eq.dana&limit=1`, `...&account=eq.marek&limit=1`, a prazdny vyber vraci `Choose a sender account to see its discovery status.` |
| `python3 ios/Papayai/store.py` | 0 | `App Store: proslo vsech 27 overeni`; sestaveny artefakt zminuje zasady soukromi na 4 radcich |
| `node lihunt/recurring-test.cjs` po mutaci fixture (`if(!row\|\|!row.hunt_enabled)return null;` -> prazdno) | 1 | `Error: Hunt lease expired; stopped before another request` na `recurring-test.cjs:140`, tedy negativni pripad bezi bez vypnuti |
| `node lihunt/recurring-test.cjs` po mutaci `lihunt/beh.js` (vyhozen `\|\|state[0]?.hunt_enabled===false`) | 1 | `Missing expected rejection` na `recurring-test.cjs:154`; `lihunt/beh.js` vrat po mutaci bajtove shodny (`diff` sha256 prazdný) |

## Co se Overilo

1. **Manifest parsuje a nove brany bezi.** `node prime/brany.js --list` da 70
   polozek, `--preflight` najde oba skripty, `node prime/brany-test.js` ma 20
   z 20. Dalsi text v hlavicce `prime/brany.js:44-46` nechal bych beze
   zmeny: rika, ze tri SQL testy (`li-worker-contract`, `li-backend-discovery`,
   `li-backend-secrets`) zustavaji neregistrovane, dokud v repu neni
   `@electric-sql/pglite`. Overeno, ze vsechny tri grepaji `pglite` a ze nove
   dva PGlite nepotrebuji, takze veta je pravdiva.
2. **UI ctete stav uctu, o kterym obrazovka je.** Modul neni v tomhle bode
   bez uctu: formular ma `select(name='huntAccount')`, plni se z
   `li_settings.hunt_account` a uzivatelem se prepise
   (`96b-automation-management.js:328-332`, `:281`), a stejnou hodnotu posila
   `li_set_outreach_mode` pri ulozeni (`:236-239`). Filter tedy neni
   vymysleny, ale je stejny, jaky pouziva `lihunt/beh.js:176,184,203`
   (`?account=eq.` + `encodeURIComponent`). Skokovy skript to pustil proti
   dvema ruznym uctum a URL se liskly.
3. **Fixture Lovu pini povoleni.** Oba testy nyni nesou `hunt_enabled: true`
   u loveneho uctu, cteni filtruji podle uctu a mock `li_claim_hunt` vraci
   `null` pro ucet bez zapnuteho radku, coz dela i migrace
   (`20260926190000:169`). Negativni pripady v `recurring-test.cjs` jsou tri:
   ucet s `hunt_enabled:false`, ucet bez radku vubec a vypnuti uprostred behu.
   Oba dva byly overeny mutaci a po mutaci spadly.
4. **Dokumenty sedi s kodem.** Kazde tvrzeni je dohledatelne:
   `hunt_enabled` jako povoleni je `20260926190000:103` a `:169`, planovac bez
   zapnuteho uctu `:301-302`, `hunt_account` jako vyber uctu pro UI `:257-258`,
   jediny zapisatel `hunt_enabled` je `li_set_outreach_mode` (grep pres
   repo, jediny klient je `96b:66`), planovac pusti vsechny ucty a rucni
   pozadavek jeden (`li-discovery/index.ts:111`), a `lihunt/beh.js` cte tri
   radky podle uctu.

## Co Overit NeSelo

- **Zadna databaze, migrace neaplikovana.** V tomhle sedeni neni Supabase ani
  PGlite, takze `20260926190000` a `20260926200000` neproselo skutecnym
  PostgreSQL. Dve nove brany ctou text migrace a pusti `lihunt/beh.js` nad
  pametovym klientem; to neni proof, ze se `create unique index ... where
  account is not null` a `on conflict (account) where account is not null`
  chovaji na serveru tak, jak text rika. Stara sada
  `li-worker-contract.cjs` v izolovanem PGlite stale nebezi, proto stale nebezi
  ani puvodni kontrakt, ktery nove brany nahrazuji.
- **Zadne sestaveni ani prohlizec.** `python3 preview/build.py` je zamk jine
  drahy, takze `index.html` a `nahled/index.html` v repu jeste neobsahuji
  zmenu v `96b` ani tlacitko `Privacy policy`, ktere pridala vedlejsi draha do
  `preview/screens/02-nabidka.html`. Vsechny zde spustene brany jsou
  source-VM, takze zmenu v `96b` potvrzuji, ale souravy vysledek v
  `index.html` ne. Po sestaveni patri spustit `automation-ui`,
  `automation-profile-ui`, `lautomation` a `store` znovu, jinak zelena
  kontrola neni o sestavenem artefaktu.
- **Celkovy manifest nebezel.** Bezel jen dilsi subset. Cely beh po sestaveni
  patri na hlavni brane.
- **Vizualni vzhled se nezkousel.** Zmena v `96b` neni vizualni, ale stav Lovu
  ani novy odkaz na zasady soukromi nebyly videne v prohlizeci, takze zda
  novy radek ve stavovem odstavci nepretece, zatim nikdo nevi.

## Zadani na soubory, ktere nevlastnim

1. **`lihunt/beh.js:203-206`, komentar, drzitel Lov.** Komentar tvrdi: "hunt_enabled
   se porovnava jen na false, protoze dva stavajici rozpocikovy testy
   (lihunt/recurring-test.cjs:11 a lihunt/pipeline-test.cjs:14) sloupec jeste
   nemaji." Ted to uz neplati: obe fixture sloupec maji, cteni filtruji podle
   uctu a `recurring-test.cjs` ma tri negativni pripady. Po te zmente jde zmenit
   `state[0]?.hunt_enabled===false` na kontrolu, ze hodnota je true, protoze
   rezervace bez zapnuteho radku stejne nevznikne. **Nemenil jsem to**, protoze
   `lihunt/beh.js` nevlastnim; prokazal jsem to mutaci (viz tabulka), ktera po
   vyhozeni `||state[0]?.hunt_enabled===false` udela `recurring-test.cjs` cerveny.
2. **`preview/screens/02-nabidka.html` a `preview/build.py`, vedlejsi draha.** Novy
   radek v `.pr-quicklinks` neni v sestavenem `index.html`; `store.py` projde
   i bez nej (nalezlo 4 radky se zasadami soukromi jinde), ale
   `docs/29-appstore.md:87` pozaduje prave tento odkaz uvnitr aplikace. Po
   sestaveni to prosim overte v prohlizeci.
3. **`tasks/todo.md` a `tasks/plan.md`, root.** Ledger ani souhrn stavu jsem
   nedotkl. Nova evidence pro obe brany a pro opravu stavu v `96b` je v tomhle
   reportu a v `scratchpad/plan-1.0.1/root/`.
