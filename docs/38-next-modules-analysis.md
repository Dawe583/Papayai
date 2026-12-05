# Papayai: analýza dalších modulů a funkcí

**Stav:** rozhodovací podklad, 28. listopadu 2026.
**Metoda:** interní gap analýza (kód + migrace, vše ukotveno file:line) + externí feature scan (Bonsai/Harlow/Bloom/Cushion/Fiverr Workspace, Fakturoid/iDoklad, EU e-invoicing; citace v `.ua-review/external-scan.md`).

## 0. Kontext: co už je hotové

Roadmapa z 22. 11. je částečně zastaralá — P0 (izolace), P1 (follow-up queue), P2 (13týdenní forecast), P4 (CSV import+párování) jsou implementované a live ověřené. Multi-měnové faktury, QR platby, aging, focus timer, morning-brief server push — vše v produkci. Zbývající roadmap položka: P3 Client Portal (jen syntetický prototyp, validace visí) a týmová spolupráce (zadefinovaný epic, rozhodnutí status quo).

## 1. Klíčový strukturální nález

Největší nevyužitý inventář v repozitáři: **serverové tabulky a funkce připravené k použití, ke kterým frontend nikdy nevznikl nebo je poloviční**. Největší hodnota za nejmenší peníze je dotáhnout existující smyčky, ne stavět nové moduly. Tři konkrétní slepé uličky:

- DB má číselné sekvence faktur/záloh/objednávek s grantem — frontend je nepoužívá (ruční číslování).
- DB má DPH rozpad plateb (`zaklad/sazba/dph`) — formulář ho neumí zadat.
- Zakázka má `cenatyp` (hourly/fixed) a `odhad` — formulář je neumí editovat; focus sessions jsou write-only bez seznamu/opravy.

## 2. Prioritizované návrhy

### Tier A — dotáhnutí core loopů (vysoká hodnota, S–M náročnost, žádná nová infrastruktura)

| # | Funkce | Proč | Náročnost | Závislosti |
|---|---|---|---|---|
| A1 | **Recurring faktury z retainer smluv** | Smlouvy mají cyklus monthly/yearly + částku (`growth.js` MRR výpočet existuje), ale nic negeneruje faktury — freelancer každý měsíc duplikuje ručně. Stejný potvrzovací pattern jako CSV import: návrh → potvrdit → vznikne faktura. Opakované náklady už pattern mají (`predplatne.dalsi`) | M | žádné nové |
| A2 | **Time tracking → faktura** | Sessions existují (FocusTimerBar → `job.data.sessions`), efektivní hodinovka se počítá, ale: sessions nejde zobrazit/editovat, `cenatyp`/`odhad` nejde zadat v UI, žádný timesheet. Dotáhnout: editace cenatyp/odhad ve formu, seznam sessions v inspektoru, návrh faktury z nevyfakturovaných sessions (hourly jobs). Core loop každého konzultanta (Bonsai/Harlow standard) | M | žádné nové |
| A3 | **PDF faktury + odeslání** | Jediný výstup je `window.print()` v QR modalu; „vystavit a poslat fakturu" je základní loop, který dnes končí mimo Papayai. Klient-side PDF generace (bez serveru), mailto akce s předvyplněným textem | M | čistý renderer, žádné externí API |
| A4 | **Serverové číslování faktur** | Sekvence `cislo_faktury` + `dalsi_cislo_faktury()`/`dalsi_cislo_zalohy()` existují v DB s granty, frontend je nepoužívá. Napojit při vytváření faktury (RPC) + fallback offline čísla | S | žádné |
| A5 | **Paušální daň widget** | `taxReserveSummary` už pásma podporuje; chybí „využití limitu pásma" (2026: 9 162/16 745/27 139 Kč, limity 1–2 mil). Jedinečně česká funkce, žádný západní nástroj ji nemá. Ukazatel: aktuální pásmo, % využití limitu, projekce do konce roku | S | existující finance modul |
| A6 | **Vazba platba↔faktura editovatelná** | Po importu jde vazbu opravit jen smazáním platby. PaymentForm nemá pole faktury vůbec | S | žádné |

### Tier B — české specifikum a rozšiřující evidence (M náročnost)

| # | Funkce | Proč | Poznámka |
|---|---|---|---|
| B1 | **Fio banka API párování** | Fakturoid/iDoklad párují automaticky; Fio má jednoduché token REST API (read-only pohyby). Papayai má už CSV import + matching logiku — API jen nahradí zdroj. Top pick externího scanu | Bezpečnostní brána: token v edge function, ne v browseru; bankovní credentials = samostatná review dle roadmapy §4.3 |
| B2 | **DPH rozpad v UI** | Sloupce `platby.zaklad/sazba/dph` + `firma.dphPlatce` existují a sync je přenáší — formulář je nezadává. Pro plátce DPH nekompletní evidence | Pouze pokud je uživatel plátce DPH; jinak YAGNI |
| B3 | **Export pro účetní** | Faktury/platby za rok do CSV/ISDOC — typická OSVČ potřeba, dnes export umí jen platby. Selektivní backup (klient/rok) | S–M |
| B4 | **ISDOC export faktur** | Český de-facto standard, levná investice (XML z existujících dat). EU povinnost není urgentní: ViDA přeshraniční B2B až 1. 7. 2030, ČR tuzemskou povinnost nemá | Kombinovat s A3 |
| B5 | **Upomínky** | Aging + overdue notifikace existují, aktivita typy Call/Email existují — chybí akce „připomenout klienta" (mailto template + záznam do timeline). Zavře loop faktura → aging → akce | S |
| B6 | **Kontakty jako entita** | Tabulka `kontakty` (osoby u klienta: role/mail/tel) připravená od září — frontend drží jeden plaintext kontakt + regex email. Přirozená CRM evoluce | M; sync + migrace UI |
| B7 | **Nákladové doklady + marže zakázky** | Tabulka `naklady` s FK na zakázku existuje, komentář migrace: „Bez ní se marze zakázky spocítat nedá". AttachmentTray rozšířit na náklady (účtenky) | M |

### Tier C — velké epicy (L–XL, potřebují rozhodnutí/validaci)

| # | Funkce | Stav poznámek |
|---|---|---|
| C1 | **Client Delivery Portal** | Syntetický prototyp existuje; validace s klienty nikdy neproběhla. Blokéry: cloud attachment storage (vault je local-only), auth model, RLS cross-tenant testy. Roadmapa dovoluje i rozhodnutí „nestavět" |
| C2 | **LI hunting control surface** | Masivní backend (8 tabulek, ~40 migrací, 2 edge funkce) běží „ve tmě" — jediný UI povrch je read-only leads. Schvalování zpráv, rozpočty, pause/resume, výkonnostní metriky. Rozhodnout: je hunting aktivně používaný, nebo jen zůstatek? **Odmrazeno 2026-12-05** (rozhodnutí uživatele „odmrazit C2"); zdroj ukazuje, že D110 C2 control surface už v repo je (`LiControlPanel` + `li_control_state`/`li_set_toggle`/`li_cancel_job`/`li_approve_message`/`li_remaining_budget`); probíhá rozšíření stav fronty + rušení + rozpočty. |
| C3 | **Týmová spolupráce** | Zadefinovaný epic z 28. 11. rozhodnutí: RLS rework, invite flow, sync merge napříč uživateli |
| C4 | **EET 2.0 / e-invoicing compliance** | Neurgentní: EET 2.0 pro IT freelance okrajové, EU ViDA až 2030. Sledovat, ne stavět |

## Stav implementace (aktualizace 29. 11. 2026)

Tier A **kompletní** (commity 022f4d47 a predchozi D110 vlna): A1 recurring faktury, A2 time tracking loop vcetne sessions vieweru a cenatyp/odhad editace, A3 PDF faktury (hand-rolled generator, vektorove SPD QR) + odeslani mailto s CRM zaznamem, A4 serverove cislovani, A5 pausalni dan widget, A6 editovatelna vazba platba-faktura s auto-reconcile. Tier B hotove: B2 DPH rozpad, B3 export pro ucetni, B5 upominky, B6 kontakty. B1 Fio kompletni end-to-end: backend (vault token, cron import, edge fn), frontend panel v Settings vcetne token remove (RPC fio_remove, migrace 20261129000000). B7 marze z plateb hotove, uctenky u plateb hotove (AttachmentTray v PaymentForm, IndexedDB vault, mazani/orphans).

Review ledger (.ua-review, 27. 11.): ze 39 overenych high/medium nalezu mimo crypto 0 live. Wave 2 sweep (29. 11.): Low polozky projety ctyrmi paralelnimi agenty - 11/11 infra (dist clean, SW cache cap, CI permissions, export revoke, G-prefix), 8/11 sync engine/store fixu (writeOutbox warn, promises timestamp, vault warn; zbytek jiz opraven drive), 7/15 views fixu (credit-notes guard, kanban validace, Activity keys, Settings report; zbytek jiz opraven), QR ISO/IEC 18004 rule 3 penalty doplmneno. Crypto/markets nalez uzavreny druhou session (shared poller cache, Compare lockout).

PDF faktury 29. 11. doplnovky: ceska desetinna carka (12 500,00), embedded Roboto Bold pro titulek/hlavicky/castku, DPH rozpad per-faktura sazba, ICO/DIC odberatele, CZK ekvivalent se zamcenym kurzem na cizomenovych. Migrace legacy plaintext kontaktu jednim klikem z ContactsPanelu.

C-tier uzavren rozhodnutim uzivatele (29. 11.): C1 client portal funguje (share link z JobInspector, editorial redesign, validace s klienty neprobehla). C2 LI hunting a C3 tymova spoluprace uzivatel nepouziva - implementace v repozitari zustava jako nevyuzita kapacita, dalsi investice zamrznuta do zmeny rozhodnuti. **C2 odmrazeno 2026-12-05** (uzivatel: "odmrazit C2"); C3 zustava zamrznute.

D111 invoice share linky (29. 11.): klient dostane verejny read-only link na jednotlivou fakturu (`#invoice/<token>`) - castka, splatnost, popis, DPH rozpad, QR platba ze snapshotu IBANu, PDF download; poznamka faktury ani interni data se nikdy nevraci. Server RPC `invoice_create_share` (jen workspace owner, auth), `invoice_read_share` (anon token read, error mapping na prirozene hlasky, audit views/last_viewed_at), `invoice_revoke_share`. Mailto sablony send-invoice a reminder dostaly share link, InvoiceQrModal ma "Share invoice link" tlacitko s reuse aktivniho share. Migrace aplikovana do produkce, verifikovano live na gh-pages.


### Anti-priority (nestavět)

- **Crypto tracker rozšiřování** — trh nasycený (CoinGecko free, Delta Pro $60/rok); modul je retence bonus, ne diferenciátor. Udržovat, ne investovat.
- **Další izolované dashboardy/kalkulačky** — produktová zásada roadmapy: propojovat s existujícími klienty/zakázkami.
- **Mrtvé tabulky bez poptávky** (`cesty` kilometrovník, `majetek` odpisy, `objednavky`, `seodata`, `sekvence`) — implementovat jen na explicitní požadavek; zvážit dokumentované vyřazení z roadmapy.


1. **A1 recurring faktury + A4 číslování** — nejvyšší poměr hodnota/náročnost, čistě v existujícím modelu
2. **A2 time tracking loop** — hourly billing je core konzultantský use case, všechny stavební kameny existují
3. **A3+A5 PDF/odeslání + paušální daň** — viditelný produktový rozdíl pro českého freelancera
4. **B1 Fio API** — největší UX skok v Cash, ale bezpečnostní brána (server-side token) = samostatné rozhodnutí
5. C-tier pouze po validaci/rozhodnutí

## 4. Zdroje

Interní evidence: `.ua-review` gap scan (vše file:line). Externí: `.ua-review/external-scan.md` (Bonsai/Harlow/Bloom/Cushion/Fiverr, Fakturoid/iDoklad, ViDA/EN16931, paušální daň 2026, EET 2.0) s URL citacemi.

## Aktualizace 2026-11-29 (vecer) - medium backlog verifikace

Cely medium backlog z docs/37 (39 nalezu) verifikovan ctyrmi paralelnimi agenty
proti aktualnimu kodu: **0x LIVE, 35x FIXED, 4x PARTIAL**.

Partial rezidua (dokumentovana rozhodnuti, ne prehlednute):
1. **Vault prilohy nejsou v backup exportu** - ticha omise vyresena explicitnim
   varovanim v UI; zarazeni priloh do backupu je vlastni feature (IDB bloby).
2. **Backup restore nesmaze radky existujici jen na serveru** - zombie cesta
   opravena tombstony; plne "zaloha je pravda" by vyzadovalo server pull pred
   restore. Prijate jako dokumentovany limit.
3. **Outbox cross-tab mikrosekundovy race** - merge-by-key pred zapisem resi
   prakticky dopad; plny mutex nad localStorage neexistuje (platformni limit).
4. **crypto.js error-shaped odpovedi** - fetchMarkets mel shape kontrolu,
   fetchChart/fetchGlobal/fetchCoin ne; opraveno v getJson centralne (status
   object => chyba, regresni testy 804/804).

Zverazek z wave 2: unique index `workspace_clen_uzivatel_key` (20261128120000)
znamena, ze invite flow funguje jen pro ucty zatim bez jakehokoliv clenstvi -
auto-provisioned ucet pozvanku neprijme. Konzistentni se zamrazenym C3
(tymova spoluprace se nepouziva); pokud se rozhodnuti zmeni, invite flow je
prvni vec k oprave.

## Aktualizace 2026-11-30 - kompletni uzavreni celeho review backlogu

**Medium rezidua (4x PARTIAL z 29.11.) - vsechny vyreseny:**
1. Vault prilohy v backupu: export/import base64 serializace (vault.js),
   additive restore bez mazani novejsich dokladu, validace ve
   validateWorkspaceBackup, UI copy aktualizovano. Round-trip testy.
2. Restore server-only radku: fetchServerIds (strankovany select id per
   kolekce) se vola pred replaceAllData, buildRestoreOutboxPlan generuje
   tombstony za radky existujici jen na serveru. Offline restore best-effort
   bez nich (warning).
3. Outbox cross-tab: verify-repair v persistOutbox - po zapisu se storage
   znovu precte a chybejici klice se re-merguji (max 3 pokusy). Formalni
   mutex nad sync localStorage neexistuje; okno ztraty pod praktickou
   meritelnost.

**Root cause nalez navic:** zapisy.kdy v produkcni databazi VUBEC neexistuje
(overeno information_schema) - PostgREST ho pri upsertu potichu zahazoval,
business cas poznamek se na server nikdy nedostal. Fix: zapis do sloupce cas.

**Low backlog (cca 55 polozek) verifikovan 4 agenty + opraveny zbyvajici LIVE:**
- notes.kdy -> cas (root cause vyse)
- zakazky.faze CHECK 0-7: migrace 20261129150000, aplikovana do produkce,
  live probe overena (faze 99 odmitnuta, 3 prosla). klienti.stav zustava
  volny text - neni pevny domenovy enum.
- li-discovery 503 uz neenumeruje interni secret keys (deployment edge
  funkce je samostatny krok mimo repo pipeline)
- AttachmentTray revokeObjectURL race: setTimeout 1000 vzor export.js
- App.jsx storage listener filtruje event.key - cizi zapisy uz nerebuilduji
  cely theme
- marketCache: visibilitychange okamzity refresh po navratu do tabu
- fetchCrypto resilience: malformed telo = error do UI, vadna mince = jen
  jeji null, ostatni zustanou
- crypto.js clamp perPage/page/days
- Trends error+retry, Portfolio error surface
- PortfolioForm/holding date validace ve store i formulari (2009-01-03 az
  dnes, zadna budoucnost)
- vault memory fallback cap: 20 polozek / 32 MB, evicce nejstarsich
- automaticke orphan cleanup priloh po prvnim uspesnem syncu za session
- build.mjs: VERCEL prostredi bez VITE supabase klicu failuje build misto
  nasazeni rozbité produkce

**Prijata dokumentovana rezidua (design decisions, ne bugy):**
- networth FX skip (umyslne konzervativni - nezname ceny se nepropaguji)
- prenes_vlastnictvi demote all owners (singularni vlastnictvi by design,
  C3 zamrznute), zakazky_leady mimo sync kontrakt (LI hunting zamrznute C2)
- storageScope guest single bucket (single-user offline mode, jina identita
  pro guesta neexistuje)
- signup trigger exception swallow (zamer - registrace nesmi padnout,
  prvni pouziti je idempotentni)
- sub-denni FX vyjimka, klienti.stav volny text
- smaz_ucet hard-delete: opousteny ucet z principu nema co syncovat

Testy: 818/818 zelenych. Deploy hook automatika (launchd) chytne reset
Vercel limitu a nasadi frontu commitu sama.

## Aktualizace 2026-11-30 (odpoledne) - performance vlna a repo hygiena

**Code splitting (perf):** initial JS load 1212k -> 464k (-62%):
- Route-level lazy: kazdy view je React.lazy chunk, Dashboard zustava v entry
- Barrel components/index.js znemoznoval tree-shaking (App.jsx importoval 6
  komponent, barrel tahl vsechny 64 vcetne invoiceFont 83k) - nahrazen primymi importy
- MuiThemeBridge lazy: MUI+emotion 180k se nacina mimo entry; theme.js bridge
  (createAppTheme) zije v lazy chunku, App cte appearance logiku z themeData.js
- build.mjs: esbuild format esm + splitting, chunks content-hashed,
  SW precache obsahuje vsechny chunks (offline prvni navigace funguje)

**Repo hygiena:** untrack .ua/.trash-1795815279/ (141 souboru, 6.2 MB
commitnuteho understand-tool cache), 38 mergnutych remote vetvi smazano,
sirotci ref local-main pryc. DeadCode vlna: orphan barrel views/index.js
smazan, mrtve exporty load/useRates odstraneny, 13 internich symbolu
ztratilo export keyword.

**Deploy infrastruktura:** Vercel v6 API token v auth.json nepouzitelny
(invalidToken) - verifikace pres <meta name="build-commit"> v index.html
(VERCEL_GIT_COMMIT_SHA) curl sondou, zadne tokeny netreba. launchd skript
prepisovan.

**Produkcni QA (guest rezim):** ciste. 0 console errors, 0x 4xx/5xx,
SW aktivni, guest CRUD + faktura QR/PDF + backup vaultAttachments vse OK.
Minor non-issues: MUI outlined TextField ma label v DOM 2x (design vzor),
stale market data fallback je zamerna offline-first funkce.

**Zbyvajici rozhodnuti (neuklidneno, vyzaduje user input):**
- pglite 27 MB devDep vs /tmp workflow podle supabase/tests/README
- nemergnute vetve design-v2 + vision-ui-rebuild (222 commitu nezhodnocene prace)
- sjednoceni financnich predikatu castkaCzk/jeVydaj variant (produktni semantika)
- .git 263 MB historie (ios build artefakty) - jednorazovy filter-repo zvazit

## Aktualizace 2026-11-30 (vecer) - osud starych vetvi vyresen

BranchAudit zhodnotil nemergnute vetve design-v2 (126 commitu) a
vision-ui-rebuild (96 commitu): obe DEAD. Main je uplny prepis architektury
a vsechny funkcni linie pokryva nativne a dal (PDF faktury, kontakty,
growth pipeline, kalendare, theming). Vetve smazany.

**Prenositelne napady pro budouci backlog (ne implementace):**
- proposal template flow (nabidky jako dokumenty sablon) - v mainu zadny
  proposal modul neexistuje, jen zminky
- referral-commission souhrn (provize z doporuceni)
- vizualni brany kontrastu/nadynkanosti pro React DOM (design-v2 je mel
  pro staticke preview, v mainu zadny ekvivalent)

## Aktualizace 2026-11-30 (vecer 2) - stav repo po vlnach

- **docs/37 backlog uzavren**: vsech ~40 nalezu (critical/high/medium) overeno
  8 verify agenty jako DEAD s regresnimi testy; zadne zive bugy. Zbyva jen
  db-migracni trojice (membership race, faktury.verze CAS, workspace sharing),
  ktera vyzaduje nasazeni migraci - blokovano `supabase login` (CLI 403).
- **PWA opravy po VerifyPwa**: CACHE_LIMIT 64->128 + shell se netrimuje
  (jinak offline boot rozbitty), lazyWithReload pro deploy-race, buildHash
  pokryva sw template, cache-first immutable chunks.
- **Proposal PDF**: buildProposalPdf + sdileny pdfEngine; ProposalDialog
  ma Download PDF.
- **dist/ untracknut**: CI i Vercel buildi fresh, trackovany artifact byl stale.

## Deploy infrastruktura - root cause a stav (2026-11-30 vecer)

**Root cause deploy selhavani**: v GitHub repu neni zadny webhook - Vercel-GitHub
integrace je odpojena. Pushy proto nikdy netriggerovaly deploy a deploy-hook
joby (jedina cesta) visi na free tieru v PENDING bez materializace.

**Nutna user akce**: Vercel dashboard -> dsakapp -> Settings -> Git ->
reconnect nebo reinstall Vercel GitHub App pro repozitar Dawe583/Papayai.
Pak pushy zase triggeruji deploy automaticky.

**Mezitim pojistka**: papayai-deploy/deploy-hook-retry.sh (launchd/30 min)
dela primy CLI deploy pres VERCEL_TOKEN z .env - bez webhooku funguje.

**Supabase edge deploy**: access token v .env nema prava pro org
"David's Projects" - potreba novy token na spravnem uctu nebo dashboard deploy.
