# Produkční audit: co žije v `bsjsrzrdryrltjoobqdv` a co s tím kód nesouhlasí

Dotazy přes Supabase Management API, **jen `select`** (žádné DDL/DML, žádné volání
funkcí, nic nezměněno). Token z `.env` (`.gitignore:58`) se nikde nevypisuje. Co by
vyžadovalo zápis, je níže jen popsáno. Celý LI set je starý **8 dní** (2026-09-19 až
2026-09-26), takže „poslední tři měsíce" = jeden měsíc.

## 1. Rozsah dat

```
select count(*) … from information_schema.tables  ->  36 tabulek
li_companies 515 | li_leads 502 | klienti 462 | kontakty 294 | li_search_usage 37 | li_settings 15 | platby 12
sliby 6 | zapisy 4 | li_jobs 3 | profily 3 | naklady 3 | checklisty 3 | povoleni 2 | zakazky 2 | tym 1
li_accounts 1 | li_actions 1 | li_hunt_state 1 | nalezy 1 | nabidky 1 | firma 1 | seodata 1
PRAZDNE (0): li_targets, zakazky_leady, ukoly, smlouvy, cesty, rozhodnuti, tym_snimek, predplatne, objednavky, majetek, aktivity, schuzky, sekvence
```

| dotaz | výsledek |
|---|---|
| `li_leads` celkem / `smazano` / `company_id is null` / `account is null` | 502 / **0** / **0** / **490** |
| `li_leads` group by `account, stage, opener_status` | `null`+NEW+draft 366, `null`+MSG1+sent 109, `null`+CLOSED+sent 15, `max`+NEW+draft 11, `max`+INVITED+draft 1 |
| `li_companies` celkem / `smazano` / `target is not null` / by segment | 515 / 0 / **0** / synx 503, sales 7, admin 5 |
| `li_companies` bez jakéhokoli leada | 20 (14 synx, 3 sales, 3 admin) |
| `li_jobs` | failed 2, done 1, 0 neukončených; vznik 2026-09-21 až 09-23 |
| `li_search_usage` 3 měsíce, by `month, account, source` | 2026-09/max/serper 28 řádků 172 creditů; 2026-09/max/places 9 řádků 9 creditů |
| `li_hunt_state` | 1 řádek: `account=max`, `run_number=124`, `status=done`, `hunt_enabled=true`, `hunt_decided=false` |
| `zakazky` | 2 (001 Lobby Bar App, 002 2x Web), `klient` u obou `null` |
| `zakazky_leady` / `ukoly` / `smlouvy` | 0 / 0 / 0 |
| `klienti` by stav | 462 celkem, `smazano` 2; novy 336, kontaktovan 117, prázdný 4, lead 3, uzavřen 2 |
| `platby` by `druh` | 12, `smazano` 11; záloha 220000, doplatek 980000, nezaplaceno 0 |

`li_leads` obsahuje dvě různé věci (group by prefix `id`): `synx-lead-*` = 490 řádků,
z toho **481** s prázdným `full_name`, 490 s `account is null`, 490 s `data->'synx'`;
`ll*` = 12 řádků, 0 prázdných jmen, 0 bez účtu, 0 se `synx`. Z 502 leadů má jméno jen
**21**, z 490 bez účtu jen **9** — 96 % řádků není osoba. `variant` je `A` u všech 502.
`linkedin_url` mají jen **4**, `xray_url` 12, `opener` 5, `title` 10 a
`data->'profileResearch'` jen **8** (7 `blocked`, 1 `verified`).

## 2. Lovecký cíl

| dotaz | výsledek |
|---|---|
| `select count(*) … from li_targets` | **0** (tabulka existuje, prázdná) |
| `li_companies.target is not null` | **0 z 515** |
| `li_leads.company_id is null` | **0** — každý lead má firmu |
| `li_settings.hunt_config` | `{"mode":"services","regions":[6 krajů CZ],"inzeraty":true,"serviceIds":["automatizace","leadgen","agenti","weby"],"intervalHours":24}` |
| `li_settings.hunt_account` | `"max"` |

Firmy leady **mají**, `target` **nemají**. Lov běží v `services`, který `li_targets` nepotřebuje.

## 3. Rozpočet a spotřeba

| dotaz | výsledek |
|---|---|
| `li_search_usage` creditů 2026-09 | **181** (serper 172, places 9) |
| `li_settings.linkedin_search_monthly` / `weekly_invite_cap` | `250` / `80` |
| `li_actions` invite `max` `not dry_run` posledních 7 dní | 1 |
| `li_jobs` invite `max` s `dispatch_started_at` a ne-`done` | 0 |
| `li_leads` `opener_status='draft'` | **378** (366 `account is null`, 12 `max`), 2026-09-19 až 09-22 |

**`li_invite_budget` není tabulka** — je RPC nad `li_remaining_budget`
(`supabase/migrations/20260919120000_li_worker_contract.sql:183-186`); tabulka toho jména
v `public` neexistuje. Zbývá **79 z 80** pozvánek. `linkedin_search_monthly` je **mrtvý
klíč**: v repu jen seed (`supabase/migrations/0015_li_schema.sql:296`), nikde se nečte.
`lihunt/sber.js:47` má konstantu `SERPER_MESICNE = 500` a `lihunt/kontrola.js:4` říká
„Papayai spotřebu neomezuje". **Strop kreditů se nevynucuje vůbec** — „zbývá 69 z 250"
je bezúčelná úvaha.

## 4. Konzistence

| dotaz | výsledek |
|---|---|
| leady s `account` neexistujícím v `li_accounts` | 0 |
| firmy s `target` neexistujícím v `li_targets` | 0 |
| `li_jobs` mimo `done/failed/cancelled` | 0 |
| `li_jobs` `failed` starší než 7 dní | 0 (2 failed z 2026-09-21 = 6 dní) |
| `data->'profileResearch'->>'status' = 'pending'` | 0 |
| leady `account is null` se `zmeneno` o den po `created_at` | 0 |

Nuly tu nejsou důkazem čistoty: `account` je `null` u 490/502 a `target` u 515/515, takže není co se rozpadnout.

## 5. Oprávnění — David a Max si dnes vidí cizí data

`public.je_nas()` = `auth.role() = 'authenticated' and exists (select 1 from public.povoleni p where lower(p.mail) = lower(coalesce(auth.jwt() ->> 'email','')))`
— tedy **„jsi v allowlistu", ne „jsi to ty"**.

| tabulka | politika v produkci |
|---|---|
| `li_leads`, `li_companies`, `li_jobs`, `li_actions`, `li_accounts`, `li_targets`, `li_settings`, `klienti`, `zakazky`, `li_hunt_state` | `cte_*`/`pis_*` = `je_nas()` — **vidí i přepisuje cizí řádky** |
| `zakazky_leady` | `owner_user_id = (select auth.uid())` — jediná skutečná izolace |
| `povoleni` | `auth.role() = 'authenticated'` — přihlášený si přečte **celý allowlist** |

`owner_user_id` existuje jen v `li_accounts` (1 řádek, vyplněný) a `zakazky_leady` (0 řádků); **`li_leads` sloupec nemá**. `povoleni` = `david@dsak.tech` (2026-08-19), `max.hruby.cz@gmail.com` (2026-09-19). Žádná tabulka v `public` nemá RLS vypnuté.

## 6. Velikost a stav

```
select pg_total_relation_size … limit 14  ->  db 18 640 019 B
li_leads      1 892 352 B  (heap 196 608 | TOAST 1 474 560 | indexy 221 184)
li_companies    524 288 B  (heap 270 336 | TOAST    81 920 | indexy 172 032)
klienti         516 096 B  | kontakty 360 448 B | li_jobs/platby/li_actions/seodata 98 304 B
```

`li_leads` je z 78 % TOAST: indexy dávají dohromady 192 kB, takže 1,4 MB je rozbalený text z `data->'profileResearch'->>'text'`. DB roste textem scrapeovaných profilů, ne počtem řádků. `li_search_usage_credits_check` = `CHECK (credits >= 1 AND credits <= 100)`.

## Rozpor mezi daty a tím, co předpokládá kód

1. **`Make it a job` je mrtvý pro každý lead i uživatele.** `20260926200000_lead_na_zakazku.sql:206-208`
   `select * into g from public.li_targets where id = f.target and owner_user_id = auth.uid() and not smazano;`
   → `id = NULL` nikdy neplatí, `not found` vždy true, `raise exception 'Only the owner of the hunting target of this lead can turn it into a job.'`
   UI: `preview/moduly/96-lautomation.js:2749` kreslí tlačítko bez kontroly firmy/cíle, `:3082` zobrazí hlášku serveru doslova.
2. **Jiná hláška pro 490 leadů.** `sql:197-201` chce `li_accounts.owner_user_id = auth.uid()` pro `l.account`; při `account IS NULL` spadne už tam se zněním `'Only the owner of the sending account of this lead can turn it into a job.'`
3. **`li_targets` je v lovu mrtvá tabulka.** `lihunt/beh.js:183` ji čte, ale `lihunt/beh.js:50` `if(c.mode==='services')targets=plan.targets(c,cursor);` ji v produkčním režimu zahodí; `beh.js:186` (jediné `throw`) je nedosažitelný. `beh.js:115` `target:targets.find(...)?.id||null` zapisuje `null` — původ všech 515.
4. **`li_companies.target` se zapisuje na jednom místě a čte se nula.** Jediný čtenář je `li_lead_to_job`; UI (`96-lautomation.js:647`, `:2418`, `:2757`) hledá firmu jen podle `company_id`.
5. **UI nepozná, že cíle nejsou.** `96b-automation-management.js:276` vykreslí prázdný `innerHTML` bez hlášky; jediný zápis `:255` je dosažitelný jen z `#automation`.
6. **„Čeká na odeslání 378" je chybný počet.** 366 z nich jsou `synx` řádky bez jména, `linkedin_url` i `opener`; reálně čeká 12 LinkedIn leadů `max`.
7. **`opener_status` má v jedné tabulce dva významy.** 124 řádků `account IS NULL` má `sent` + MSG1/CLOSED, ale je to synx import (`data->'synx'->'source'` = „Web formulář"/„Chatbot"), ne odeslaná pozvánka. `invited_at` má v tabulce **1** řádek, `last_msg_at`/`replied_at`/`meeting_at`/`won_at` **0**.
8. **Kód zachází s 490 leady třemi způsoby.** `lihunt/beh.js:189` filtruje `&stage=eq.NEW&opener_status=eq.draft&account=eq.<ucet>` (490 nevidí); `pomocnik/pozvanky.js:18` bere `&or=(account.eq.<ucet>,account.is.null)` a `:35-40` je přebírá; `96-lautomation.js:758-760` seznam vůbec nefiltruje.
9. **`li_settings` je globální a zapisovatelný kýmkoli z allowlistu.** `96b-automation-management.js:243` píše `hunt_account` + `hunt_config` celé (ne sloučeně, s `delete` na `tydenniLimit/serperNaBeh/...` na `:241`), `:68-70` 4-5 `autopilot_*` klíčů. David může přepsat lov Maxovi.
10. **`docs/16-backlog.md:32-34` je nepřesné.** Tvrdí, že `20260922010000_li_search_usage_places.sql` produkce neaplikovala; `pg_constraint` ukazuje `CHECK (source = ANY (ARRAY['linkedin','serper','places']))` a 9 řádků `places` existuje — **aplikovaná je**. Tvrzení o `20260922000000_povoleni_rls.sql` (`:29-31`) je správné.
11. **`supabase_migrations.schema_migrations` není zdroj pravdy** — 26 řádků, poslední `20260923185337`, ale `dopln_vlastnika_cile`, trigger `vlastnik_cilu_pred_vlozenim` a `li_lead_to_job` v `public` existují.
12. **Nasazení `20260926180000` schová celý dataset.** Podle `supabase/migrations/20260926180000_vlastnictvi_dat.sql:221-233` prázdný sloupec znamená „nevidí ho nikdo": 490 leadů bez `account` a 515 firem bez `target` by zmizelo oběma, dokud někdo nespustí `public.prirad_vlastnika('<mail>')` (sám soubor píší na `:46-54` a `:80-83`).

> **Oprava 28. 9. 2026:** Věta „490 leadů bez `account` a 515 firem bez `target`
> by zmizelo oběma, dokud někdo nespustí `public.prirad_vlastnika('<mail>')`“ je
> ve dvou věcech nepřesná. **Za prvé** u `li_leads` nejde o prázdný vlastník na
> řádku, ale o `exists` přes `li_accounts`
> (`supabase/migrations/20260926180000_vlastnictvi_dat.sql:612-626`), a
> `prirad_vlastnika` (`:497-531`) `li_leads.account` nikdy nezapisuje. Těch 490
> leadů tedy po migraci neuvidí nikdo a nikdo je nepřidělí. Zbývajících 12
> leadů má `account = 'max'` (`:21`) a ten jediný účet má vlastníka vyplněného
> (`:93`), takže zůstanou vidět jen jeho vlastníkovi, druhému ne. **Za druhé**
> všech 515 firem má `target = null` (`:22`), filtr jde přes `li_targets`
> (`:634-647`) a tabulka má 0 řádků (`:43`). `prirad_vlastnika` přiřazuje
> vlastníka jen řádkům `li_targets` (`:524-531`) a `li_companies.target`
> nenaváže, takže firmy jsou po nasazení neviditelné oběma natrvalo a funkce
> je neobnoví. Čísla jsou zaznamenaný snímek tohoto auditu, ne živý dotaz.
> Opravená verze rozhodnutí je v `tasks/plan-1.0.2.md`, Vlna 2 bod 2.5.

## Co je potřeba udělat s daty

| # | co | lidské rozhodnutí? |
|---|---|---|
| 1 | **481 leadů bez jména** (`synx-lead-*`) není osoba, je to záznam firmy ve tvaru leadu — patří do `li_leads`, nebo do vlastní tabulky? | **Ano** |
| 2 | **9 synx leadů s jménem** — komu patří? | **Ano** |
| 3 | **12 leadů `max`** jsou jediné reálné; bez `target` na firmě nejdou na zakázku | Ne, potřebují cíl |
| 4 | **`li_targets` je prázdná** — bez jednoho cíle `li_lead_to_job` odmítá vše | Ne (provozní) |
| 5 | **515 firem má `target = null` a kód ho nedoplní** (`beh.js:115` jen při vložení nové firmy) — má se `target` vůbec plnit, nebo se má přepsat podmínka v `li_lead_to_job`? | **Ano** |
| 6 | **124 řádky `opener_status='sent'`** se špatným významem — přepis, nebo nechat? | **Ano** — mění počty v UI |
| 7 | **2 `li_jobs` `failed` z 2026-09-21** (`LinkedIn neni prihlasen`, `Nelze jednoznacne najit Message`) | Ne, ale chybí retry |
| 8 | **`povoleni` čitelná každému přihlášenému**; migrace existuje, není aplikovaná | Ne, ale je to bezpečnost |
| 9 | **`20260926180000` zablokovaná** na `prirad_vlastnika` a po nasazení schová 502 leadů + 515 firem | **Ano** — komu patří 462 klientů, 2 zakázky, 12 plateb |
| 10 | **`li_settings` zapisuje kdokoli z allowlistu** — migrace to vědomě nechává (`:180-195`) a volá to „vystavené řešení" | **Ano** |
| 11 | **`docs/16-backlog.md:32-34` opravit** — `20260922010000` je aplikovaná | Ne |
| 12 | **1,4 MB TOASTu v `li_leads`** ze surového textu profilu | Ne, ale je to růst DB |

> **Oprava 28. 9. 2026 k řádku 9 tabulky výš:** „schová 502 leadů“ je špatně
> počítáno i špatně pojmenováno. Viditelných nebude 502, ale 490 z 502 (490
> mají `account is null`, `produkcni-audit.md:20`) a těch funkce
> `prirad_vlastnika` neobnoví, protože `li_leads.account` nezapisuje
> (`20260926180000:497-531`). U 515 firem je číslo správné, jen neodvratné:
> filtr jde přes `li_companies.target` na `li_targets` (`:634-647`), všech 515
> ho má `null` a `li_targets` je prázdná (`:22`, `:43`), a funkce přiřadí
> vlastníka jen cílům (`:524-531`), ne firmám. Blokátor „zablokovaná na
> `prirad_vlastnika`“ tedy nestačí: je potřeba dopředu rozhodnout, co s 490
> leady bez účtu a 515 firmami bez cíle, a to je lidské rozhodnutí.

## Co jsem neměřil a proč

- **Chování pod relací za Davida a za Maxa** — potřebovalo by JWT a zápis do `li_lead_to_job`; povolena jsou jen `select`. Vše o `je_nas()` je odvozeno z `pg_policies`.
- **`li_remaining_budget` / `li_invite_budget` jsem nevolal** (i když jsou read-only) — spočítal ručně z `li_actions` + `li_jobs` + `li_settings` podle jejich těla. **`auth.users`** nečetl, abych nesáhal mimo zadané tabulky; `je_nas()` čte jen `povoleni`.
- **Obsah 503 synx poznámek** — vzorkoval 2 řádky, nepočítal kvalitu; je tam česká poznámka k IČO/ARES/NACE, ne LinkedIn profil. **Data před 2026-09-19** neexistují — trend nelze, jen snapshot.
- **Storage, Realtime, logy edge funkcí** mimo dotazovaný rozsah; **výkon reálných dotazů** — `EXPLAIN` ne, jen velikosti relací. **`index.html` / `nahled/index.html`** jako artefakty neověřoval proti `preview/screens/42-automation.html:832` (tvrdí to scout, bez holeb).
