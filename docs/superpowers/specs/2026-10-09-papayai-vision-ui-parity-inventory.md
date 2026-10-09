# Vision UI rebuild: action-level parity inventory

**Status:** Static inventory pass completed for the current source modules. This is not a completed feature-parity claim. Feature porting remains blocked on behavior-level test mapping and port-specific regression tests.

## Method and limits

The current sources define the baseline. Papayai registers views in `preview/build.py:144-230`, pull-up surfaces in `preview/build.py:368-370`, and sorted modules in `preview/build.py:842-853`. This pass enumerates all 28 module files, literal `data-akce` keys, direct `D.db.<collection>` references, literal `D.zmen()` collections, and direct browser/service APIs. The rows cite each full module source range. Business writes still go through `D.zmen()` and its listener path (`preview/data.js:1503-1524`). The extractor is static: dynamic action names, indirect helper calls, reads through other abstractions, or callbacks resolved outside the module require source review before that capability is ported.

The scan found **108 literal action keys**. **44** of those strings appear literally in current test source. This is a text-search result, not proof of behavior coverage. A missing literal key reference does not prove the action is untested; a matching string does not prove its behavior is asserted. Before replacing each capability, map each action to a user-visible assertion or add a focused regression test.

## Module action and data map

`Direct reads` lists direct `D.db` collection references. `Direct writes` lists literal collections passed to `D.zmen()`. These columns do not replace tracing calls through shared helpers. `Browser/service calls` are direct API references found in the module source. Test references in the last column only mean a literal action key occurs in that test file.

| Source module and range | Registered views | Literal action keys | Direct reads | Direct writes | Browser/service calls | Tests with literal action reference |
|---|---|---|---|---|---|---|
| `preview/moduly/01-guard-odkazu.js:1-85` | shared helper | - | - | - | - | No literal action-key match |
| `preview/moduly/05-graf.js:1-915` | shared helper | - | - | - | - | No literal action-key match |
| `preview/moduly/08-prehled.js:1-323` | `prehled` | - | `nabidky`, `sliby` | - | - | No literal action-key match |
| `preview/moduly/10-cas.js:1-2349` | `nova`, `zakazka`, `zakazky` | `faze`, `fazeVse`, `kdo`, `mistniDal`, `mistniOtevri`, `mistniZnovu`, `smazOpravdu`, `smazVratit`, `smazZpet` | `checklisty`, `klienti`, `nastaveni`, `platby`, `sliby`, `zakazky` | `platby`, `zakazky` | - | `preview/apple-inputs-regression-test.cjs:46`, `preview/grafy-test.js:492`, `preview/pipeline-design-test.cjs:85`, `preview/undo-test.cjs:279`, `preview/vzhled-test.js:851`, `preview/undo-test.cjs:312`, `preview/automation-ui-test.cjs:10`, `preview/lautomation-browser-test.cjs:23`, `preview/ui02-acceptance-test.cjs:188`, `preview/undo-test.cjs:221`, `preview/apple-hit-role-test.cjs:195`, `preview/ui02-acceptance-test.cjs:272`, `preview/undo-test.cjs:340`, `preview/undo-test.cjs:311`, `preview/apple-hit-role-test.cjs:187`, `preview/ui02-acceptance-test.cjs:352` |
| `preview/moduly/20-penize.js:1-4072` | `cashflow`, `kasa` | `obdobi`, `razeni`, `rokPohled`, `smazVratit`, `smazVydaj`, `stranaPlateb`, `volba`, `vyberPlatbu`, `zaplatit` | `klienti`, `naklady`, `nastaveni`, `platby`, `predplatne`, `zakazky` | `naklady`, `nastaveni`, `platby`, `predplatne` | `clipboard` | `preview/grafy-test.js:188`, `preview/undo-test.cjs:311`, `preview/undo-test.cjs:495`, `preview/undo-test.cjs:431`, `preview/vzhled-test.js:1` |
| `preview/moduly/30-zapis.js:1-2115` | `hledani`, `hromadka`, `zapis` | `chybi`, `dotazVypni`, `kdo`, `rozsah`, `rucne`, `skoc`, `svihUklid`, `svihZarad`, `zarad` | `nastaveni`, `zakazky`, `zapisy` | `zapisy` | - | `preview/console-design-test.js:238`, `preview/odkaz-guard-test.cjs:155`, `preview/skeu-test.js:60`, `preview/ui02-acceptance-test.cjs:286`, `preview/ui02-vazby-test.cjs:172`, `preview/ux-states-test.js:459`, `preview/automation-ui-test.cjs:10`, `preview/lautomation-browser-test.cjs:23`, `preview/ui02-acceptance-test.cjs:188`, `preview/undo-test.cjs:221`, `preview/soucastky-test.js:34`, `preview/ui02-acceptance-test.cjs:91` |
| `preview/moduly/40-obchod.js:1-4816` | `kanban`, `klient`, `klient-plus`, `klienti`, `kontakty`, `nabidky`, `pipeline`, `sliby` | `filtrVypni`, `kdo`, `kontakt`, `kpSmaz`, `mistniNova`, `mistniSlib`, `mistniSmaz`, `nova`, `novy`, `pausal`, `poloha`, `posun`, `prirad`, `rozbal`, `slib`, `smazKlienta`, `splnit`, `stav` | `klienti`, `kontakty`, `nabidky`, `platby`, `sliby`, `zakazky` | `klienti`, `kontakty`, `nabidky`, `sliby`, `zakazky` | - | `preview/automation-ui-test.cjs:10`, `preview/lautomation-browser-test.cjs:23`, `preview/ui02-acceptance-test.cjs:188`, `preview/undo-test.cjs:221`, `preview/odkaz-guard-test.cjs:247`, `preview/ui02-acceptance-test.cjs:49`, `preview/ui02-vazby-test.cjs:41`, `preview/ui02-acceptance-test.cjs:173`, `preview/ux-states-test.js:65`, `preview/ui02-vazby-test.cjs:273`, `preview/skeu-test.js:276`, `preview/vzhled-test.js:254`, `preview/kompozice-motion-test.cjs:44`, `preview/vzhled-test.js:66`, `preview/ui02-vazby-test.cjs:193`, `preview/undo-test.cjs:276`, `preview/ui02-vazby-test.cjs:194`, `preview/undo-test.cjs:577`, `preview/vzhled-test.js:806`, `preview/automation-ui-test.cjs:111`, `preview/lautomation-browser-test.cjs:47`, `preview/odkaz-guard-test.cjs:282`, `preview/public-seo-browser-test.cjs:55`, `preview/skeu-test.js:179`, `preview/soucastky-test.js:186`, `preview/ui02-vazby-test.cjs:419`, `preview/undo-test.cjs:21`, `preview/ux-states-test.js:129`, `preview/vzhled-test.js:248` |
| `preview/moduly/41-seo.js:1-928` | `klient-plus`, `seo` | `rdSeoKlient` | `klienti` | `klienti` | - | No literal action-key match |
| `preview/moduly/42-denik.js:1-506` | shared helper | `dnConvert`, `dnDruh`, `dnLog` | `aktivity`, `kontakty`, `sliby` | - | - | No literal action-key match |
| `preview/moduly/50-system.js:1-2741` | `data`, `nabidka`, `nastaveni`, `soukromi`, `uvod` | `auto`, `packa`, `pravidlo`, `prepni`, `rezim`, `rozumim`, `slot`, `ukazka`, `upravCloveka`, `vycistiOpravdu`, `zacni` | `github`, `nastaveni`, `zakazky` | `nastaveni` | `fetch`, `download`, `storage`, `supabase` | `preview/console-design-test.js:244`, `preview/grafy-test.js:131`, `preview/shoda-test.js:31`, `preview/skeu-test.js:106`, `preview/soucastky-test.js:36`, `preview/vzhled-test.js:568`, `preview/odkaz-guard-test.cjs:3`, `preview/console-design-test.js:117`, `preview/ui02-vazby-test.cjs:178`, `preview/vzhled-test.js:238`, `preview/apple-hit-role-test.cjs:191` |
| `preview/moduly/60-vyhled.js:1-873` | `vyhled` | - | `nastaveni`, `platby`, `sliby` | - | - | No literal action-key match |
| `preview/moduly/65-kalendar.js:1-1338` | `kalendar` | `pridejSchuzku`, `pridejUkol`, `rozsah`, `smazSchuzku`, `splnUkol`, `typ` | `klienti`, `schuzky`, `sliby`, `smlouvy`, `ukoly`, `zakazky` | `schuzky`, `sliby` | `download` | `preview/soucastky-test.js:34`, `preview/ui02-acceptance-test.cjs:91`, `preview/ui02-vazby-test.cjs:124`, `preview/undo-test.cjs:304`, `preview/ux-states-test.js:188`, `preview/vzhled-test.js:126` |
| `preview/moduly/70-board.js:1-981` | `board` | `cil` | `sliby` | - | - | `preview/grafy-test.js:385`, `preview/odkaz-guard-test.cjs:170`, `preview/search-clear-test.cjs:23`, `preview/ux-states-test.js:185`, `preview/vzhled-test.js:150` |
| `preview/moduly/70-terminy.js:1-1111` | `terminy` | `dlRozsah`, `naSliby`, `novyUkol`, `otevri`, `slib`, `splnUkol` | `sliby`, `ukoly` | `sliby`, `ukoly` | - | `preview/ux-states-test.js:44`, `preview/ui02-vazby-test.cjs:193`, `preview/undo-test.cjs:276` |
| `preview/moduly/72-github.js:1-1809` | `github` | `fronta`, `rezim` | `github` | - | `storage` | `preview/lautomation-browser-test.cjs:64`, `preview/storage-privacy-test.cjs:20`, `preview/ui02-acceptance-test.cjs:166` |
| `preview/moduly/73-pripojeni.js:1-474` | `pripojeni` | - | `github` | `nastaveni` | - | No literal action-key match |
| `preview/moduly/74-ucet.js:1-827` | `prihlaseni` | - | - | - | `supabase` | No literal action-key match |
| `preview/moduly/75-report.js:1-1952` | `report` | - | - | - | `clipboard`, `download`, `supabase` | No literal action-key match |
| `preview/moduly/78-ukony.js:1-871` | `ukony` | `prio`, `prioVse` | `sliby`, `zakazky` | - | - | No literal action-key match |
| `preview/moduly/80-revize.js:1-584` | shared helper | `nalez`, `odloz` | - | - | - | No literal action-key match |
| `preview/moduly/85-scenarios.js:1-1038` | shared helper | `vice` | `klienti` | - | - | `preview/odkaz-guard-test.cjs:4` |
| `preview/moduly/90-radar.js:1-2850` | `radar` | `dnConvert`, `klient`, `lgOtevriKlienta`, `nalez`, `otevri`, `outreach`, `poloha`, `poptUloz`, `prijmi`, `rdFiltr`, `rdSeoKlient`, `schovej`, `seoAudit`, `seoOnpage`, `seoSmazAi`, `seoSmazLink`, `seoSmazSlovo`, `seoSmazStranka`, `seoZamer`, `seoZmerSlovo`, `zdroj` | `klienti`, `seoData`, `sliby` | `seoData` | `supabase` | `preview/pipeline-design-test.cjs:35`, `preview/skeu-test.js:243`, `preview/ui02-acceptance-test.cjs:168`, `preview/ui02-vazby-test.cjs:124`, `preview/undo-test.cjs:80`, `preview/ux-states-test.js:127`, `preview/ux-states-test.js:44`, `preview/skeu-test.js:276`, `preview/vzhled-test.js:254`, `preview/apple-inputs-regression-test.cjs:115`, `preview/grafy-test.js:629`, `preview/odkaz-guard-test.cjs:158`, `preview/vzhled-test.js:149` |
| `preview/moduly/95-outreach.js:1-815` | `outreach` | `cil` | `klienti`, `zakazky` | - | `clipboard` | `preview/grafy-test.js:385`, `preview/odkaz-guard-test.cjs:170`, `preview/search-clear-test.cjs:23`, `preview/ux-states-test.js:185`, `preview/vzhled-test.js:150` |
| `preview/moduly/96-lautomation.js:1-3412` | `automation-accounts`, `automation-leads`, `automation-replies`, `automation-sends` | `editorUloz`, `editorZrus`, `filtr`, `lauRetry` | `li_leads` | `li_accounts`, `li_companies`, `li_jobs`, `li_leads` | `fetch`, `open`, `supabase` | `preview/ui02-acceptance-test.cjs:102`, `preview/vzhled-test.js:148`, `preview/lautomation-browser-test.cjs:42` |
| `preview/moduly/96b-automation-management.js:1-402` | shared helper | - | - | - | `fetch` | No literal action-key match |
| `preview/moduly/97-pravidla.js:1-727` | shared helper | - | - | - | `storage`, `supabase` | No literal action-key match |
| `preview/moduly/98-bydleni.js:1-475` | `cesty`, `majetek`, `odtok`, `smlouvy` | `smaz` | `cesty`, `majetek`, `smlouvy` | `cesty`, `majetek`, `smlouvy` | - | `preview/ui02-acceptance-test.cjs:230`, `preview/undo-test.cjs:338` |
| `preview/moduly/99-provoz.js:1-599` | `dokumenty`, `provoz`, `ridic`, `ukoly` | `spln` | `checklisty`, `nabidky`, `naklady`, `objednavky`, `platby`, `smlouvy`, `zakazky` | `nastaveni`, `objednavky`, `platby`, `zakazky` | `download` | No literal action-key match |

## Specific current regression coverage

The following exact behavior tests exist in `preview/ux-states-test.js`. They provide shell, keyboard, surface, invoice, and accessibility coverage; they do not cover every business action listed above.

- `IME confirmation and candidate navigation do not execute palette commands` (`preview/ux-states-test.js:42`)
- `Empty palette results have a persistent accessible status outside the listbox` (`preview/ux-states-test.js:68`)
- `Shared dialog keeps its field name after typing and saves the entered value` (`preview/ux-states-test.js:87`)
- `First proposal flow creates a client, then saves a linked draft` (`preview/ux-states-test.js:99`)
- `Destructive confirmation keeps one cancel and at most two footer actions` (`preview/ux-states-test.js:142`)
- `Sheet is draggable and a downward drag dismisses it` (`preview/ux-states-test.js:170`)
- `Pull-up surfaces open with content, take focus, dismiss with Escape, return it` (`preview/ux-states-test.js:280`)
- `Faktura surface opens from a job and dismisses` (`preview/ux-states-test.js:311`)
- `Invoice share actions open, dismiss with Escape, and meet 44px targets` (`preview/ux-states-test.js:331`)
- `Collapsed invoice stack reads one card and reveals all cards when expanded` (`preview/ux-states-test.js:373`)
- `Reduced motion: sheet opens without running animations` (`preview/ux-states-test.js:396`)
- `Forced colors: sheet focus keeps a visible outline` (`preview/ux-states-test.js:409`)
- `Sheet controls keep 44px touch targets` (`preview/ux-states-test.js:422`)
- `Search keeps live results primary and clears from the field` (`preview/ux-states-test.js:452`)
- `Command shortcut focuses search and returns focus on Escape` (`preview/ux-states-test.js:528`)
- `Text fields show their focus ring after real Tab navigation in both skins` (`preview/ux-states-test.js:543`)
- `Command search keeps visible keyboard focus in both skins` (`preview/ux-states-test.js:587`)
- `Account menu dismisses with Escape and outside pointer, returning focus` (`preview/ux-states-test.js:620`)
- `Shared dialog Cancel discards the value and returns focus` (`preview/ux-states-test.js:652`)
- `Invalid amount feedback is associated with its field` (`preview/ux-states-test.js:670`)

Additional relevant current suites include:

- `preview/ui02-acceptance-test.cjs:1-368` and `preview/ui02-vazby-test.cjs:1-439`: broad app acceptance and cross-view relationship checks.
- `preview/automation-ui-test.cjs:1-285`, `preview/automation-profile-ui-test.cjs:1-41`, and `preview/lautomation-browser-test.cjs:1-100`: automation views and browser interactions.
- `preview/pipeline-design-test.cjs:1-306`: proposal and pipeline behavior.
- `preview/storage-privacy-test.cjs:1-55`: sync acknowledgement, fetch failure, stale identity, and pending-write safety.
- `preview/grafy-test.js:1-892`: shared chart behaviors.
- `preview/undo-test.cjs:1-630`: undo and restore behavior.
- `preview/odkaz-guard-test.cjs:1-289`: external-link and route guard behavior.

The Vision UI build and shell tests are separate checks. `preview/ui-build-test.cjs:12-45` checks the opt-in bundle and unchanged default build. `preview/ui-shell-test.cjs:13-57` checks shell rendering and desktop, tablet, and phone navigation, visible keyboard focus, and local background assets. Neither proves business-feature parity.

## Porting gate for each capability

For every module/action before its old UI is removed:

1. Trace the visible control to its actual handler, including dynamically constructed action keys.
2. Trace reads, `D.zmen()` writes, shared helpers, Supabase/service calls, browser APIs, and relevant local device preferences.
3. Map empty, loading, error, offline, populated, cancel, and destructive-confirmation states that exist in the current implementation.
4. Identify an existing test that asserts the behavior, not only a matching source string. Add a regression test when no such assertion exists.
5. Preserve business writes through `D.zmen()` and keep business data out of browser storage.
6. Run the relevant existing gates and new React UI tests before marking the capability complete.

## Pending original-checkout work to preserve

The original dirty checkout has uncommitted changes for empty subscription/order create actions and invoice draft loading, issued/paid states, keyboard focus, and return-focus behavior. Those files were not edited in the Vision worktree. The feature port must reproduce those outcomes and add equivalent tests before the old presentation is retired.
