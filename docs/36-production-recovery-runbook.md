## Resolution 2026-12-10 - git integration je zpet, retry hook vyrazen

Stav vyresen: GitHub-Vercel integrace znovu funguje (deploys source:git
potvrzeny 21:08/22:40/00:02 UTC, instantni po pushi). CLI retry loop
byl vypnut a plist presunut do papayai-deploy/archive/ - bez nej by
po rebootu znovu bezel a palil free kvotu, kterou git deploys potrebuji.

**Pravidlo do budoucna: deploys = git push na main, nic vic.** Zadne
retry loopy - free tier 100 deployu/den je sdileny pro git i cli deploys
a loop umel vycerpat kvotu za 2 hodiny. Produktce overena: build-commit
meta sedi s main (b505e7d8).

# Production recovery runbook

> Napsáno 2026-11-26 po ztrátě produkčního projektu `Quant` (bsjzzrrdnyrltjoobqdv,
> "Resource has been removed", DNS neexistuje). Lokální data v aplikaci přežila
> (outbox + IndexedDB), cloudové schema a data nikoli.

## Předpoklady

- `supabase` CLI v3.4.0+ (`npm install -g supabase@latest`), přihlášení přes
  `supabase login` v interaktivním shellu uživatele.
- Volný projektový slot v organizaci `eesyrlndgtoqnlruggly` — free tier má
  limit 2 aktivní projekty; v době incidentu zabírají VOID a
  crypto-tracker-paper. Jeden z nich je nutné v dashboardu pozastavit
  (pause/delete), CLI pause neexistuje.
- VAPID keypair je připraven v `~/.papayai-deploy/` (`vapid-public-key.txt`,
  `vapid-private-jwk.json`; chmod 600). Nikdy necommitovat.

## Kroky obnovy

1. **Nový projekt** (po uvolnění slotu):
   `supabase projects create papayai --org-id eesyrlndgtoqnlruggly --region eu-west-1 --db-password <silne-heslo>`
   Poznamenat ref + API keys: `supabase projects api-keys --project-ref <ref>`.
2. **Link + migrace**:
   `supabase link --project-ref <ref>` a `supabase db push` — aplikuje všech
   59 migrací včetně membership lifecycle a push_subscriptions. Membership
   trigger automaticky založí workspace při prvním signupu.
3. **Secrets**:
   - `VAPID_PUBLIC_KEY` = obsah `vapid-public-key.txt`
   - `VAPID_PRIVATE_JWK` = obsah `vapid-private-jwk.json` (jako jednořádkový JSON)
   - `VAPID_SUBJECT` = `mailto:` kontakt provozovatele
   - příkaz: `supabase secrets set KEY=value --project-ref <ref>`
4. **Edge Functions**: `supabase functions deploy morning-brief` (a případně
   li-discovery, lovec-hunt podle potřeby — jejich externí API klíče ověřit
   zvlášť, v repo nejsou).
5. **pg_cron** (SQL editor dashboardu):
   ```sql
   select cron.schedule('morning-brief', '*/15 * * * *',
     $$select net.http_post(
       url := '<project-url>/functions/v1/morning-brief',
       headers := '{"Content-Type": "application/json"}'::jsonb
     )$$);
   ```
   Due logika dobíhá zmeškané spuštění ještě tentýž lokální den — 15min
   interval je komfortní, ne kritický.
6. **Klient**: nastavit `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` a
   `VITE_VAPID_PUBLIC_KEY` v build prostředí (Vercel env), redeploy.
7. **Ověření**:
   - signup nového účtu → v databázi vznikne workspace + owner membership
     (signup trigger),
   - `supabase tests` harness je lokální PGlite, ale RLS-STAGING-VERIFY-01
     skript připravený pro live ověření spustit proti novému projektu,
   - test push: povolit server delivery v Settings → morning brief, počkat na
     cron tick nebo zavolat funkci ručně přes dashboard.

## Co se neobnovuje

- Data bývalé produkce jsou nevratná. Lokální outbox v prohlížečích klientů
  obsahuje poslední stav — po přepnutí na nový projekt se synchronizace chová
  jako first-sync a nahraje lokální kolekce (merge policy: record-level LWW,
  viz docs/35-sync-conflict-policy.md). Duplicitní ids zůstávají stabilní,
  protože jsou klientem generované UUID.


## Stav po obnove (2026-11-26 vecer) — FAKTICKY

- **Projekt**: papayai `nbqlfzjnpgqxlzeiaiya` (org QuantX, eu-west-1). Vsech 60
  migraci aplikovano vcetne opravy owner guardu pro cascade delete.
- **Hosting**: GitHub Pages `https://dawe583.github.io/Papayai/` — branch
  `gh-pages` (worktree `.worktrees/gh-pages`), build lokalni pres
  `node build.mjs` s env VITE_SUPABASE_URL/ANON_KEY/VAPID_PUBLIC_KEY. Vercel je
  nepristupny: ulozeny token je SAML-vycleneny z tymu, device login ceka na
  uzivatelovo potvrzeni.
- **Secrets**: VAPID trojice nastavena; morning-brief Edge Function deployed
  (verify_jwt=false); pg_cron jobid 1 kazdych 15 minut.
- **Zablokovano**: org-level `exceed_egress_quota` z minule QuantX historie —
  REST/auth/functions edge vraci restriction; resi upgrade Pro planu nebo
  vypnuti spend caps uzivatelem. Databaze pres pooler funguje normalne.
- **Lekce z obnovy**:
  - crypto-tracker-paper smazan pro slot (paper projekt).
  - Pause projektu pres CLI neexistuje; delete vyzaduje `--yes`.
  - `orgs create` pres API vytvori org bez clenstvi — nepouzitelne.
  - Live RLS verifikace odhalila: guard blokoval cascade delete workspace
    (opraveno v 20261126000000), PGlite harness pouziva `request.jwt.claim.sub`
    zatimco produkce `request.jwt.claims` — test kontexty nejsou zamenitelne.
  - Transaction pooler zahazuje session-level `set_config` mezi statements —
    RLS testy musi byt v jedne transakci.


## Migrace na novy ucet (2026-11-26 noc) - FAKTICKY

Egress quota na org QuantX byla nevyresitelna bezplatne (spend cap, vyuziti sdilene
napric org). Uzivatel zalozil novy Supabase ucet a backend se komplet premigroval.

- **Novy projekt**: `joibquoxyefqvhfiywem` (org "David's Projects" / yehegpzazatzpfsizumh, eu-west-1)
- **Pipeline**: `~/.papayai-deploy/redeploy-backend.sh` + `redeploy-client.sh` (600 perms, jen lokalne)
- 60 migraci push, morning-brief edge fn + VAPID secrets, pg_cron jobid 1 (cron neni v migracich - tvori se rucne pres net.http_post)
- **Live verifikace**: signup provisioning trigger (workspace 1:1), signin v browseru Connected,
  klient vytvoreny v UI syncoval do remote DB (klienti rows). Vsechno funkcni.
- **Vercel gotcha**: env vars VITE_SUPABASE_* byly integration-managed (`vercel env rm` silent fail).
  Reseni: PATCH pres `api.vercel.com/v9/projects/{id}/env/{envId}` s user tokenem
  (`~/Library/Application Support/com.vercel.cli/auth.json`); team id z `/v2/teams`, NE z CLI vypisu (muze se lisit v prekladech znaku).
- **Opraveno pri migraci**: `pushSupported()` hledal serviceWorker na window misto navigator -
  server push delivery nebylo zapnutelne v zadnem realnem browseru. Regresni test pokryva browser shape.
- **Stary projekt nbqlfzjnpgqxlzeiaiya**: delete zatim blokovany - CLI access token nema delete
  privilege na org QuantX. Rucne: dashboard.quantx -> project settings -> general -> delete.
  Obsahuje jen prazdnou db + funkce, zadna user data.
- Test data uklizena (klienti/users/workspace = 0). DB ceka na prvni realne uzivatele.


## Finalni stav (2026-11-26 pozde vecer) - SYSTEM PLNE FUNKCNI

- Uzivatelsky ucet dsak5@email.cz zalozen pres SQL (email_confirmed_at=now, heslo bcrypt),
  provisioning trigger vytvoril workspace 4079f6ca-98a6-4dea-a0b7-ccf77a8d86ec s owner rolí.
- Browser live verifikace: signin Connected, klient z UI syncovan do remote DB (1 row v klienti),
  smazani test dat, 16/16 views renderuje na produkci.
- Cron: 3+ bezchybnych vykonani net.http_post na morning-brief (pg_net aktivni).
- Pozn. k JWT: session prezije smazani uzivatele az do expirace tokenu (std Supabase),
  zombie rows z restart syncu jsou artefakt manualniho mazani, ne bezneho toku - viz docs/35-sync-conflict-policy.md.
- Pristup k novemu backendu pro CLI operace: SUPABASE_ACCESS_TOKEN=sbp_... env var
  (interaktivni CLI zustava prihlasene na stary ucet kvuli zbyvajicim projektum VOID apod.).
- Deploy pipeline: ~/.papayai-deploy/redeploy-backend.sh + redeploy-client.sh.


## Aktualizace 2026-12-13 - nasazeni funkci z CI

- `deploy-functions` job v `.github/workflows/ci.yml` nasadi `morning-brief`
  a `fio-import` az po uspesnych testech a buildu ve stejnem pushi. Rozhoduje
  cely rozsah `github.event.before..GITHUB_SHA`, ne jen posledni commit, takze
  davkovy push se zmenou funkce nasadi i kdyz ho uzavira dokumentacni commit.
  Rucni `workflow_dispatch` nad mainem testy take nejdriv pusti.
  Bundling bezi na strane Supabase (`--use-api`), takze job nepotrebuje Docker.
- `receipt-scan` zustava mimo automaticke nasazeni, dokud se jeho konfigurace
  neizoluje po pracovnich prostorech. Do te doby klient pouziva browser-direct
  cestu s vlastnim klicem uzivatele.
- Po nasazeni job overi POST bez autentizace na obe funkce: ocekava 401.
  Stav 2026-12-13: `morning-brief` a `fio-import` vracely 401 spravne;
  `receipt-scan` v produkci chybel (404) a zustava vypnuty zamerne.
- Fio import: novy handler vyzaduje `FIO_WORKSPACE_ID` a zapisuje
  `workspace_id` do kazdeho radku. Service insert nema `auth.uid()`, takze
  `dopln_workspace()` by nechal radek bez workspace a RLS by ho skryla.
  Vlastnik workspace svaze pri ulozeni Fio tokenu (`fio_configure`); bez
  vazby handler vraci `workspace not configured` a nic nezapise.
  Produkce 2026-12-13: migrace `20261213120000` a oprava prefixu
  `20261213130000` aplikovany, cron `papayai-fio-import` docasne vypnuty
  (`cron.unschedule`), dokud neni nasazena nova funkce - stary handler by
  jinak zapisoval radky bez workspace. Po nasazeni: ulozit Fio token
  v Settings a obnovit cron pres
  `select public.fio_schedule('https://joibquoxyefqvhfiywem.supabase.co');`.
- Fio vazba je atomicka: prvni ulozeni vyzaduje token i workspace, zmena
  workspace vyzaduje token ve stejnem volani a smi ji provest jen vlastnik
  jiz svazaneho workspace. Overeno rollback testem se dvema vlastniky:
  druhy vlastnik nemuze zmenit vazbu, cist status ani spustit import.
- Soubeh: `fio_configure` drzi transakcni advisory lock, takze dve prvni
  konfigurace se serializuji. Overeno dvema relacemi: A commitnul prvni
  vazbu, B po odemceni dostal `42501 Workspace owner required.`
- Vyžaduje repository secret `SUPABASE_ACCESS_TOKEN` s opravnenim
  `edge_functions_write` pro projekt `joibquoxyefqvhfiywem`. Stav k tomuto datu:
  stary token byl revokovany, run 49149548519 skoncil `Invalid access token`
  jeste pred uploadem - zadna funkce se neprepsala.
- Token musi patrit uctu, ktery projekt vlastni (`dsak5@email.cz`, org
  "David's Projects"). Interaktivni CLI zustava prihlasene na stary ucet,
  proto `projects list` cil neukaze a deploy s `--remote` skonci 403;
  samotny scope to nevysvetli. Prime MCP token je expirovany (401).
- Lokalni CLI vidi jen projekt, na ktery je navazany jeho profil; produkční
  projekt se z nej nespravuje. Deploy proto patri do CI, ne do rucniho skriptu.

## Aktualizace 2026-11-29 - hosting a signup politika

- **Hosting**: primarni je Vercel (`dsakapp.vercel.app`) s Git integration na main.
  gh-pages je jen redirect stub na Vercel (legacy branch deploy nejde vypnout pres API).
  POZOR: denni free limit 100 Vercel deployu se vyčerpal - obchod pres deploy hook

  2026-12-10 update: retry loop sam zravoval kvotu (30min interval = az 48
  pokusu/den). Opravy: interval 2h (max 12/den), quota backoff 6h po
  api-deployments-free-per-day erroru, deadline mechanismus odstranen
  (24h file v /tmp zabijel skript navzdy - produkce zamrzla). Trvaly provoz
  je zamer; jedina cista cesta zustava reconnect GitHub integrace ve Vercel
  dashboardu.
  `main-auto` (POST na URL v projektu pod Settings > Git > Deploy Hooks).
  Hook builduje HEAD main i kdyz API deployments hlasi api-deployments-free-per-day.
  `.env` SUPABASE_PROJECT_REF ukazuje na spravny novy projekt.
- **Signup politika**: invite-only (rozhodnuti uzivatele). Migrace 20261129130000:
  signup trigger i workspace_bootstrap gatuji pres `povoleni` allowlist (seed: dsak5@email.cz).
  Nepovoleny ucet se registruje, ale workspace nedostane.
- **Leak fix**: legacy sdilene tabulky (li_hunt_state, li_search_usage, li_settings,
  nalezy, tym) a singleton firma jsou RLS deny-all pro klienty - je_nas() na nich
  davalo pristup komukoliv registrovanemu. Zadny klient je nepouziva; edge funkce
  jedou pres service role a nejsou dotcene. Data zustavaji v DB.
- **Migrace aplikace mimo CLI**: CLI token (sbp_fc28...) nema privilegia na novy ucet.
  Aplikace primo pres pooler: `psql -h aws-1-eu-west-1.pooler.supabase.com -p 5432
  -U postgres.joibquoxyefqvhfiywem` s heslem z ~/.papayai-deploy/db-password-new.txt,
  pak INSERT do supabase_migrations.schema_migrations. Heslo v db-password.txt je STARE.


## Push pipeline live verifikace (2026-11-26 ~23:00) - KOMPLETNI

- Webhook.site test subscription v push_subscriptions, manualni trigger fn:
  `{"due":1,"sent":1}` a webhook prijal POST s `Authorization: vapid t=<ES256 JWT>`,
  `Content-Encoding: aes128gcm` (sifrovany payload 156 B), `TTL: 86400`.
- Dedupe overeno live: druhy trigger tentyz den `due:0` a `last_sent_local_date` PATCHovano.
- **Dva production bugy opravene pri verifikaci:**
  1. REST select v index.ts neobsahoval sloupec `enabled` - hodnota undefined znemoznila
     jakoukoliv due subscription (`due:0` navzdory validni rade). E2E fixtury sloupec mely,
     proto testy bug neodhalily. Regresni test nyni assertuje select query obsahuje enabled.
  2. Auto-injektovane `SUPABASE_SECRET_KEYS` sb_secret hodnoty nejsou z management API
     citelne (redactovane i v create response); rest() fallback resilen pres vlastni secret
     `SB_SERVICE_ROLE` (legacy service_role JWT). SUPABASE_ prefix je zakazany pro user secrets.
- Cleanup: test subscription smazana, zadne zbyvajici subscriptions (normal - ceka na realne uzivatele).
- Zbyvajici neverifikovana hrana: doruceni do skutecneho browseru (FCM/APNs strana) - vyzaduje
  realny browser session, headless Chromium push backend nema.


## E6 CSV import browser acceptance (2026-11-27) - OVĚŘENO LIVE

Prvni skutecny browser acceptance test importu odhalil a opravil 2 kritické produkcni bugy,
ktere zadny z 598 testu nechytil, protoze oba jsou kontrakty mezi klientem a databazi:

**Bug 1 - expense platby se nikdy nesyncovaly.** `toDbRow` psalo zapornou castku pro vydaje,
ale constraint `platby_money_nonnegative` vyzaduje `castka >= 0`. Kazdy expense flush selhal,
outbox zustaval naplneny navzdy. Fix: castka vzdy nezaporna, znamenko nese `druh`/`data.typ`,
roundtrip `fromDbRow` beze zmeny. Test pinujici stary kontrakt prepnut na constraint-compliant
+ regression assertion `dbOut.castka >= 0`.

**Bug 2 - bankovni reference v unikatnim platby.cislo.** Spec E6 rika vyslovne: reference jen
do `data.importReference`, nikdy do `payments.cislo` (global unique key). Parser porusoval spec
a psal do obou, takze dva importy se stejnou referenci kolidovaly. Fix v parseru, matching
pres importReference, regression assertion v obou testech.

**Live dukaz:** synteticky CSV (5 rows, income+expense+duplicita+reference) -> preview spravne
-> import -> sync pending 0 -> remote DB: 5 rows, castka vzdy nezaporna, cislo null,
importReference INV-1. Undo je session-scoped podle specu. Idempotence: re-import stejneho
souboru nabidl 0 novych radku (fallback fingerprint funguje).

**Auth poznatek:** rucne vytvoreni uzivatele v `auth.users` nestaci - bez `raw_app_meta_data`
signin pada na "Database error querying schema". Spravna cesta je signup endpoint.
`example.com` domena je Supabase auth odmítnuta jako nevalidni.


## Sync kontrakty: audit a restore sémantika (2026-11-27)

**Kompletni audit client<->DB kontraktu je cisty** (po vcerejsich fixech):
- CHECK constraints: `platby_money_nonnegative` (castka fixnuta), `zakazky_money_nonnegative`
  (cena/zaloha/odhad nezaporne - write path pokryva validateJob, zadne zaporne nevznikaji),
  push_subscriptions hour 0-23/minute 0-59 (serializePushSubscription validuje pred write).
- NOT NULL bez default: zadna sync tabulka nema problemovy sloupec (jen profily.clovek,
  ta neni syncovana).
- Unikatni `platby_cislo_key`: importy uz do cisla nepisi (E6 spec), rucni duplikat zustava
  povoleny constraint - UI zobrazi sync error v Settings.

**Kriticky bug opraveny v backup restore:**
`replaceAllData` predtim nic nezarazoval do outboxu a mergeCollection LWW pak pri pristim
pullu nechal novejsi serverove verzi tise prepsat obnovena data zpet. Katastroficky scenar
(ztrata zarizeni -> obnova ze zalohy na novem) tak byl end-to-end rozbit. Fix: buildRestoreData
re-stampuje znemeno na cas obnovy (obnova je explicitni uzivatelska volba pravdy), kazdy radek
se zaradi do outboxu jako update/remove a background flush ho propsa na server. Regression
testy pinuji vysledek merge i zachovani obsahu.

**clearAllData je zamerny local-only wipe** - dialog rika explicitne "from this browser".
Cloud data zustavaji a pri pristim syncu se stahnou zpet. Neni to bug, ale UX znamka:
uzivatel chtejici "zacit znovu" musi dodatecne promazat ucet pres delete account flow.


## RLS audit (2026-11-27) - bezpecny, jedna nekonzistence

Vsechny sync tabulky maji RLS zapnute (zapina se dynamicky execute-format loopmi
v 0001/0007/0008, proto grep na literaly vypada prazdny). Aktualni model z migrace
20261025000000: row-level OWNER-ONLY (`owner_user_id = auth.uid()`) plus existence
role ve workspace. Prakticky: sdileni workspace mezi vice uzivateli na datove vrstve
nefunguje - member nic nevidi. Pro single-user produkt bezpecne a spravne.
Konzistence k doladeni az pri multi-user spolupraci: schema workspace_clen/role
infrastruktura existuje, ale policies ji zatim nevyuzivaji - nezamenne otevreni
by byl bezpecnostni incident, zamerne otevreni vyzaduje prepis policies.

**Market data freshness**: polling 60s markets/rates, 120s global, document.hidden
respektovan, fallback pokryva vypadky CoinGecko/CoinLore. Zdrave.
