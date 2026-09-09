-- ============================================================
-- Papayai, migrace 15: tabulky LinkedIn automatizace ve vlastni DB.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI stejne jako 0001 az 0014: da se pustit znovu,
-- druhy pruchod nic nerozbije, nic nesmaze a nic nezmeni. Tabulky jsou
-- "if not exists", omezeni a indexy taky, seed v settings je
-- "on conflict do nothing".
--
-- OPRAVA PRED PRVNIM BEHEM (F2). Prvni verze tohodle souboru mela
-- u ctyr synchronizovanych tabulek bigint identity klice a bez data
-- sloupce. Sklad umi jen textova id generovana v appce (data.js:5872,
-- fronta se paruje kolekce/id) a strojni prevodniky v preview/sklad.js
-- pisi zbytek zaznamu do sloupce data jsonb. Tahle verze to ma od
-- zacatku spravne. Nikde se tim nic nerozbilo: soubor do te doby
-- nebezel na zadnem serveru (David nemel pristup) a vetev nikam
-- neodesla, takze neni co dohanet dodatecnou migraci.
--
-- PROC TO NESPOUSTEL AGENT SAM
-- DDL chce osobni pristupovy token sbp_, a ten je admin k celemu uctu:
-- do repozitare ani do chatu takovy token nepatri. Schema lezi verzovane
-- v repozitari a spusti ho David. Zadny klic ani token v tomhle souboru
-- neni.
--
-- PROC VLASTNI TABULKY A NE CIZI PROJEKT
-- Obrazovky Leads, Sends, Accounts, Replies a prehled Automation dnes
-- ctou RESTem cizi projekt LAutomation. Jedna databaze je rozhodnuti
-- Davida: synchronizace pres sklad, jedna auth, zadne druhe pripojeni
-- v Settings. Pomocnik na domacim pocitaci je dal jediny, kdo klika na
-- LinkedInu; appka zapisuje intenty do li_jobs, nic neodesila primo.
-- Plny navrh drzi automatizace/README.md na vetvi automatizace-linkedin.
--
-- ID JSOU TEXTY GENEROVANE V APPCE. Sklad paruje frontu jako
-- kolekce/id a serverove generovani by rozbilo offline frontu i cizi
-- klice mezi pristupy. Tvar id: prefix + cas (data.js:5872).
-- SLOUPCE JSOU MALYMI PISMENY. Postgres nekoduje velka bez uvozovek
-- a smlouva skladu (SLOUPCE_NAHORU v preview/data.js) s tim pocita.
--
-- SYNCHRONIZOVANE KOLEKCE. li_accounts, li_targets, li_companies,
-- li_leads a li_jobs pujdou skladem nahoru i dolu (F2 planu), proto
-- nesou data, smazano, zmeneno a spoustec dotkni_se() z migrace 0001,
-- stejne jako business kolekce z migraci 0007 a 0008. li_settings,
-- li_actions a li_search_usage se nesynchronizuji: konfiguraci a audit
-- appka jen cte primo, kdyz je potrebuje.
--
-- DVA ZAPISOVACI. Appka a pomocnik pisi do techze tabulek. Strojni
-- prevodnik posila cele radky (merge-duplicates), takze plati posledni
-- zapis. Sloupecky, ktere pise jen pomocnik (casove znacky akci,
-- worker_seen_at, attempts), nejsou ve SLOUPCE_NAHORU: appka je
-- neposila nahoru a cte je primym dotazem v modulu. Kdo je tam dopise,
-- vrati zpet zavod, ktery tahle poznamka prave zavrela.
--
-- PORADI SPUSTENI: 0015 schema, pak 0016 limity, pak 0017 RLS.
-- ============================================================


-- ============================================================
-- 1. UCTY, ZE KTERYCH SE ODESILA
--
-- Heslo tu NENI a nikdy nebude: prihlaseni zije jen v profilu
-- prohlizece na pocitaci vlastnika uctu. Autopilot je defaultne
-- vypnuty: zapina ho clovek v appce, nikdy migrace ani kod.
-- Id je prezdivka uctu (david, kolega): prideli ho clovek, ne stroj.
-- ============================================================

create table if not exists public.li_accounts (
  id             text primary key,
  label          text not null default '',
  segments       text[] not null default '{}',
  active         boolean not null default true,
  autopilot      boolean not null default false,
  worker_seen_at timestamptz,
  worker_status  text not null default '',
  data           jsonb not null default '{}'::jsonb,
  smazano        boolean not null default false,
  zmeneno        timestamptz not null default now(),
  created_at     timestamptz not null default now()
);

comment on table public.li_accounts is
  'LinkedIn ucty, ze kterych pomocnik odesila. Hesla tu nejsou a nebudou. Autopilot defaultne vypnuty.';

comment on column public.li_accounts.worker_seen_at is
  'Kdy se pomocnik naposledy ozval. Pise jen pomocnik, appka jen cte primym dotazem. Podle toho pozna, jestli doma bezi.';


-- ============================================================
-- 2. CILE HLEDANI
--
-- Nahrazuji targets.yaml: editovatelne v appce, ne v souboru.
-- ============================================================

create table if not exists public.li_targets (
  id            text primary key,
  label         text not null default '',
  keywords      text[] not null default '{}',
  segment       text not null default 'admin',
  regions       text[] not null default '{}',
  nace_prefixes text[] not null default '{}',
  countries     text[] not null default '{CZ,SK}',
  pain          text not null default '',
  active        boolean not null default true,
  data          jsonb not null default '{}'::jsonb,
  smazano       boolean not null default false,
  zmeneno       timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

comment on table public.li_targets is
  'Cile hledani firem. Veta pain se pouziva v textu zpravy; prazdna znamena, ze se jede varianta bez ni. Pole keywords, regions, nace_prefixes a countries cestuji v data: strojni prevodnik neumi pole, prima cteni pres REST je vidi cela.';


-- ============================================================
-- 3. FIRMY A LIDE
--
-- Z rejstriku se bere vedome jen jmeno a funkce. Adresa bydliska
-- a datum narozeni, ktere tam u staturaru jsou, se neprebiraji.
-- lead je konkretni CLOVEK na LinkedInu; firemni schranka sem nepatri.
-- ============================================================

create table if not exists public.li_companies (
  id             text primary key,
  name           text not null default '',
  name_norm      text not null default '',
  country        text not null default 'CZ',
  segment        text not null default 'admin',
  target         text references public.li_targets(id) on delete set null,
  ico            text not null default '',
  nace           text not null default '',
  region         text not null default '',
  city           text not null default '',
  job_title      text not null default '',
  job_url        text not null default '',
  job_salary_min integer not null default 0,
  job_posted     date,
  score          integer not null default 0,
  excluded       boolean not null default false,
  excluded_why   text not null default '',
  data           jsonb not null default '{}'::jsonb,
  smazano        boolean not null default false,
  zmeneno        timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  unique (name_norm, country, segment)
);

comment on table public.li_companies is
  'Firmy se signalem (inzerat). Jedna firma ve dvou segmentech jsou dva ruzne duvody k osloveni.';

create table if not exists public.li_leads (
  id                   text primary key,
  company_id           text not null references public.li_companies(id) on delete cascade,
  full_name            text not null default '',
  title                text not null default '',
  linkedin_url         text,
  xray_url             text not null default '',
  stage                text not null default 'NEW'
                       check (stage in ('NEW','INVITED','ACCEPTED','MSG1','MSG2','MSG3','REPLIED','CLOSED')),
  variant              text not null default 'A',
  account              text references public.li_accounts(id) on delete set null,
  opener               text not null default '',
  opener_status        text not null default 'draft'
                       check (opener_status in ('draft','approved','sent')),
  reply_needs_review   boolean not null default false,
  profile_needs_review boolean not null default false,
  invited_at           timestamptz,
  accepted_at          timestamptz,
  last_msg_at          timestamptz,
  replied_at           timestamptz,
  meeting_at           timestamptz,
  won_at               timestamptz,
  note                 text not null default '',
  data                 jsonb not null default '{}'::jsonb,
  smazano              boolean not null default false,
  zmeneno              timestamptz not null default now(),
  created_at           timestamptz not null default now()
);

comment on table public.li_leads is
  'Lide k osloveni. Meeting_at a won_at meri cil (schuzky), ne jen odpovedi. Casove znacky akci pise jen pomocnik a nejsou ve SLOUPCE_NAHORU.';

-- Nikoho neoslovime dvakrat. NULL se v unikatnim indexu neduplikuje,
-- takze leady bez dohledaneho profilu tenhle index neblokuje.
create unique index if not exists li_leads_linkedin_unique
  on public.li_leads (linkedin_url) where linkedin_url is not null;

create index if not exists li_leads_stage_idx on public.li_leads (stage);
create index if not exists li_leads_account_idx on public.li_leads (account);


-- ============================================================
-- 4. PROVEDENE AKCE
--
-- Z nich se pocitaji stropy i statistika odezvy. Nesynchronizuji se:
-- audit se needituje, appka ho jen cte primo. Pise je pomocnik.
-- ============================================================

create table if not exists public.li_actions (
  id         bigint generated always as identity primary key,
  lead_id    text references public.li_leads(id) on delete cascade,
  kind       text not null
             check (kind in ('invite','message','reply','check','skip','resolve')),
  account    text references public.li_accounts(id) on delete set null,
  day        date not null default current_date,
  detail     text not null default '',
  dry_run    boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.li_actions is
  'Audit odeslaneho. Nahledy (dry_run) se nepocitaji do stropu. Id generuje server: audit se needituje, takze fronta skladu ho nepotrebuje.';

create index if not exists li_actions_budget_idx
  on public.li_actions (account, day, kind) where dry_run = false;


-- ============================================================
-- 5. FRONTA ULOH PRO POMOCNIKA
--
-- Appka sem jen zapise, co se ma stat. Nic neodesila z prohlizece:
-- LinkedIn musi obslouzit pocitac s beznou IP vlastnika uctu.
-- Tentyz lead nesmi mit dve cekajici ulohy stejneho druhu: dvojklik
-- v appce by jinak znamenal dve pozvanky temuz cloveku.
-- attempts, last_error, started_at a finished_at pise jen pomocnik
-- a nejsou ve SLOUPCE_NAHORU; status je sdileny (appka rusi, pomocnik
-- hlasi) a zavod na nem je popsany v 0015 hlavicce.
-- ============================================================

create table if not exists public.li_jobs (
  id           text primary key,
  account      text not null references public.li_accounts(id) on delete cascade,
  kind         text not null check (kind in ('invite','message','resolve','sync')),
  lead_id      text references public.li_leads(id) on delete cascade,
  payload      jsonb not null default '{}'::jsonb,
  status       text not null default 'pending'
               check (status in ('pending','running','done','failed','cancelled')),
  attempts     integer not null default 0,
  last_error   text not null default '',
  requested_by text not null default '',
  data         jsonb not null default '{}'::jsonb,
  smazano      boolean not null default false,
  zmeneno      timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);

comment on table public.li_jobs is
  'Fronta pro pomocnika. requested_by je clovek z appky (max, david, oliver), audit kdo co odklepnut. Prazdne requested_by znamena autopilot.';

comment on column public.li_jobs.requested_by is
  'Retezec, ne UUID: appka zna lidi jako max, david, oliver (profily.clovek). Prazdne znamena autopilot.';


-- ============================================================
-- 6. SPOTREBA VYHLEDAVANI
--
-- LinkedIn ma mesicni commercial use limit a jeho vycerpani ochromi
-- i bezne hledani na LinkedInu, ne jen tenhle nastroj. Pise pomocnik.
-- ============================================================

create table if not exists public.li_search_usage (
  id         bigint generated always as identity primary key,
  account    text references public.li_accounts(id) on delete set null,
  source     text not null check (source in ('linkedin','serper')),
  month      text not null,
  created_at timestamptz not null default now()
);

create index if not exists li_search_usage_idx on public.li_search_usage (month, source, account);


-- ============================================================
-- 7. NASTAVENI
--
-- Limity na jednom miste, citelne appkou i pomocnikem. Seed se vklada
-- jen kdyz chybi ("on conflict do nothing"), rucne zmenene hodnoty
-- druhy pruchod neprepise. Nesynchronizuje se: meni je admin.
-- ============================================================

create table if not exists public.li_settings (
  key   text primary key,
  value jsonb not null,
  note  text not null default ''
);

insert into public.li_settings (key, value, note) values
  ('daily_invite_limit',   '15',          'pozvanek za den na ucet'),
  ('daily_invite_hard_max','20',          'tvrdy strop, pres nej databaze nepusti nikoho'),
  ('daily_message_limit',  '30',          'zprav za den na ucet'),
  ('weekly_invite_cap',    '80',          '80 procent ze 100 tydne, ktere pousti LinkedIn'),
  ('rampup_week_limits',   '[5,10,15,15]', 'rozjezd noveho uctu po tydnech'),
  ('work_hour_start',      '9',           'driv se neodesila'),
  ('work_hour_end',        '17',          'pozdeji se neodesila'),
  ('min_sample_for_rate',  '20',          'pod timhle poctem se procento odezvy nezobrazuje'),
  ('linkedin_search_monthly','250',       'rezerva pod spodni hranici commercial use limitu')
on conflict (key) do nothing;


-- ============================================================
-- 8. DOTYK ZMENY A INDEXY
--
-- Synchronizovane kolekce nesou zmeneno a spoustec, stejne jako
-- business tabulky z migraci 0007 a 0008. Sklad se pta gte, ne gt.
-- ============================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'li_accounts', 'li_targets', 'li_companies', 'li_leads', 'li_jobs'
  ] loop
    execute format('drop trigger if exists dotkni_%1$s on public.%1$I', t);
    execute format('create trigger dotkni_%1$s before update on public.%1$I for each row execute function public.dotkni_se()', t);
  end loop;
end;
$$;

create index if not exists li_accounts_zmeneno  on public.li_accounts (zmeneno);
create index if not exists li_targets_zmeneno   on public.li_targets (zmeneno);
create index if not exists li_companies_zmeneno on public.li_companies (zmeneno);
create index if not exists li_leads_zmeneno     on public.li_leads (zmeneno);
create index if not exists li_jobs_zmeneno      on public.li_jobs (zmeneno);
create index if not exists li_leads_company_idx on public.li_leads (company_id);
create index if not exists li_jobs_lead_idx     on public.li_jobs (lead_id);
create index if not exists li_actions_lead_idx  on public.li_actions (lead_id);


-- ============================================================
-- ZKOUSKA, KTERA ZA TIMHLE SOUBOREM STOJI
--
-- Nespusteno proti serveru: DDL chce token, ktery agent nema.
-- Po spusteni Davidem musi projit:
--
--   1. select count(*) z kazde li_ tabulky vrati 0 a nespadne.
--   2. druhy pruchod tehoz souboru skonci ve stejnem stavu jako prvni
--      a rucne zmenena hodnota v li_settings zustane.
--   3. insert pozvanky pres denni strop vrati chybu (az po 0016).
--   4. neprihlaseny GET na li_leads vrati prazdne pole (az po 0017).
-- ============================================================
