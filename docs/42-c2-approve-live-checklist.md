# C2-APPROVE-LIVE-01 — checklist živého ověření schvalování zpráv

Cíl: dokázat end-to-end, že návrh C2 kind `message` ve frontě `navrh` lze z
Papayai (`LiControlPanel`, Growth) schválit tlačítkem **Approve message**,
že server `li_approve_message` přesně podmínky vynucuje a že schválená zpráva
skončí před pracovníkem (Windows helper) přesně jednou.

**Stav:** `blocked`. Není povolen přístup k živé Supabase (`supabase login`
CLI 403, docs/36) ani k reálnému LI workerovi. Lokální PGlite brána
`supabase/tests/li-backend-discovery.cjs` je zelená (52 kontrol).

## Co je zdrojově doloženo (bez živé DB)

- **Server znovu staví payload.** `li_approve_message` bere z `lead.opener`
  přesný `expected_text`, nastaví `opener_status='approved'` a uloží
  `payload = {text: expected_text, faze:'msg1', approved_by, approved_at}`;
  existující `navrh` kind `message` se povyšuje na `pending`, neduplikuje se.
  Původní payload workeru proto nemusí přesně odpovídat openeru.
- **Server vynucuje vše podstatné:** vlastník účtu + `je_nas()`, aktivní
  účet, `stage='ACCEPTED'`, `!profile_needs_review`, `!reply_needs_review`,
  LinkedIn URL tvar, `li_research_ready(lead)`, neprázdný `expected_text`,
  `char_length <= 2000`, `opener_status in (draft,approved)`, podpis účtu
  (`data.podpis`) jako konec textu, `autopilot_stop` vypnutý, žádné
  `dispatch_outcome='uncertain'`, žádný konfliktní aktivní job; idempotence
  (dvojklik) a povyšování `navrh`; `requested_by = auth.uid()`.
- **Klient to neobchází.** `approvableMessageJobs` jen redukuje seznam;
  odesílá se `lead_key` + **přesný netrimovaný `lead.opener`**; chyba RPC se
  zobrazí doslovně; tlačítko je vypnuté při `autopilot_stop`.
- **Rozpočty server vynucuje** v `li_begin_job`; `li_remaining_budget`
  je read-only. Schválení samo nezapíná `autopilot_*`.
- **Worker není v repozitáři.** `lovec-hunt` je vypnutý 410 stub
  (`LEGACY_HUNT_DISABLED`); `lihunt/` zdroje nejsou v repu; `li-discovery`
  skládá `worker.js` při buildu ze zdrojů mimo repo; pracovníci na Windows
  ("osobní helpers") **doručují pouze výslovně schválené zprávy** s vlastním
  LinkedIn session (li-discovery README); samotný odchozí dispatch nelze
  ověřit z tohoto repozitáře.
- **Zdroj neříká, zda je hunting reálně používaný.** `docs/38` C2 to samo
  formuluje jako otevřenou otázku. V repu nejsou produkční data.

## Podmínky zahájení (uživatel, ne agent)

1. Výslovné povolení na **neprodukční** staging Supabase projekt (nebo
   syntetická data na dohodnutém projektu); **žádný zápis do produkce**.
2. Funkční `supabase login` na správný účet + project ref.
3. Odpověď na otázku C2: je hunting aktivně používaný, nebo jen zůstatek?
4. Důkaz, že migrace jsou nasazené (viz krok 1), a že `li-discovery`
   (worker build `node supabase/functions/li-discovery/build.mjs`) je na
   stagingu nasazený; `lovec-hunt` legacy 410 **nenahrazuje** worker.
5. Testovací účet (`li_accounts`, vlastník = přihlášený uživatel), syntetický
   `li_companies` + `li_leads` (service role pro `data.research_version`,
   `profileResearch`, `personalization`, `draft_error` — přihlášený uživatel
   nesmí research padělat), neprázdný `data.podpis`, `stage='ACCEPTED'`,
   opener končící podpisem.

## Krok 1 — read-only kontrola nasazení (žádný zápis)

```sh
supabase link --project-ref <ref>
supabase migration list
```

Všechny relevantní migrace musí být nasazené:
`0015`,`0016`,`0017`,`0018`,`0019`,`0020`,`0021`,
`20260919120000_li_worker_contract`, `20260919230000_li_approve_message`,
`20260926090000_li_job_requeue`, `20260927120000_li_denni_strop`,
`20260927020000_li_rozpocet`, `20260927090000_li_24_7`,
`20261128240000_li_control_surface`, `20261025000000` RLS membership,
`20261128280000_fix_members_policy_and_li_columns`. **Tento krok nikdy
nespouštět proti produkci bez samostatného povolení.**

## Krok 2 — read-only stav (SQL editor / psql, žádný zápis)

```sql
-- je hunting vůbec používaný? (nepotřebuje žádná tajemství)
select count(*) filter (where day > current_date - 7) as actions_7d,
       count(*) filter (where kind='invite' and day > current_date - 7) as invites_7d,
       count(*) filter (where kind='message' and day > current_date - 7) as messages_7d
  from public.li_actions where not dry_run;
select hunt_enabled, status, last_success_at, account from public.li_hunt_state order by account;
select stage, count(*) from public.li_leads where not smazano group by stage;
select status, kind, count(*) from public.li_jobs where not smazano group by status, kind;
select count(*) as uncertain from public.li_jobs where dispatch_outcome='uncertain';
```

Z README `li-discovery` (hunting aktivace, **bez vypisování tajemství**):

```sql
select exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb) as autopilot_on,
       not exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) as not_stopped,
       exists(select 1 from public.li_hunt_state s join public.li_accounts a on a.id=s.account
                where s.hunt_enabled and a.active and not a.smazano and a.owner_user_id is not null) as account_enabled,
       (public.li_discovery_server_config()
          ?& array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY','LI_DISCOVERY_SCHEDULER_SECRET']) as keys_present,
       exists(select 1 from vault.secrets where name='papayai_li_endpoint') as endpoint_present,
       exists(select 1 from cron.job where jobname='papayai-li-discovery' and active) as cron_active;
```

## Krok 3 — read-only RPC jako přihlášený vlastník

```sql
select public.li_control_state();
select public.li_remaining_budget('<account>', 'invite');
select public.li_remaining_budget('<account>', 'message');
```

## Krok 4 — syntetický end-to-end schválení (zápis na stagingu, ne produkci)

1. (service role) vložit syntetický lead: `stage='ACCEPTED'`,
   `linkedin_url='https://www.linkedin.com/in/<syntetik>'`, `opener`
   končící `\n\n<podpis>`, `data` s `research_version`,
   `profileResearch.status='verified'`, `profileResearch.url` ==
   `linkedin_url`, `personalization.status='ready'`, `draft_error=''`.
2. (service role) vložit `li_jobs` kind `message` status `navrh` pro tento lead
   (simulace workeru; payload nemusí být k dokonalosti).
3. (přihlášený vlastník) `select public.li_approve_message('<lead>', '<presny opener>');`
   - očekává se `status='pending'`, `already_queued=false`, `requested_by=<uid>`;
   - `select payload->>'text' ...` == přesný opener;
   - `opener_status='approved'`; `autopilot` se nemění.
4. Z UI Growth → Outreach Automation: návrh je vidět, tlačítko Approve message
   zobrazí přesný opener; po kliknutí se seznam znovu načte; při chybě se
   zobrazí hláška serveru. **Neodhaluje žádná tajemství.**
5. Negativní kontroly (každá musí selhat, nic nesmí uložit):
   změněný `expected_text`, chybějící podpis, `profile_needs_review=true`,
   `reply_needs_review=true`, `stage!='ACCEPTED'`, `autopilot_stop=true`,
   `dispatch_outcome='uncertain'`, přihlášený není vlastník účtu.
6. **Dvojklik/idempotence:** opakované volání vrací stejný `job_id` +
   `already_queued=true`; při `pending` nesmí vzniknout druhý job.
7. **Stop po schválení:** `li_set_toggle('autopilot_stop', true)` musí
   zablokovat odeslání i po schválení.

## Krok 5 — worker (mimo tento repozitář, vyžaduje provozní bránu)

- vlastní Windows helper vidí `pending` kind `message`, dispatchuje přesně
  uložený `payload.text`, **právě jednou**, korektně nastavuje
  `dispatch_started_at`, `dispatch_outcome` (`done`/`failed`/`cancelled`/
  `uncertain`) a `li_action` záznam; při `autopilot_stop` nic neodesílá;
- po `uncertain` se neopakuje (RPC to blokuje) a ukáže se kontrola LinkedIn;
- rozpočet `li_remaining_budget` souhlasí s realitou po odeslání.

## Krok 6 — úklid

Syntetická data umazat, `autopilot_*` vrátit do původního stavu,
`uncertain` test uzavřít. Staging zachovat čistý.

## Co z toho NESMÍ vyplývat

- Živý RPC kontrakt z PGlite brány **není** důkaz nasazení migrace ani živého
  účtu, workera, ani reálného odeslání LinkedIn zprávy.
- Odmrazení C2 **není** odpověď na otázku „je hunting aktivně používaný".
- Žádný agent nesmí bez výslovného povolení měnit produkci, secrets, cron,
  ani zapínat `autopilot_*`.
