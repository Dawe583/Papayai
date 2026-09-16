-- ============================================================
-- Papayai, migrace 0014: lokalni fronty automation.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0013: tabulky jsou
-- "create table if not exists", politiky se nejdriv shodi a pak zalozi,
-- takze druhy pruchod skonci ve stejnem stavu jako prvni a nic nemaze.
--
-- PROC VZNIKA
-- Automation bez nastavovani potrebuje mistni fronty (leady, akce,
-- schranky), aby obrazovky kreslily mistni rezim i bez ciziho projektu.
-- Zadny seed ciziho projektu, zadny hardcoded klic. Cteni primarne
-- lokalne, cizi URL jen jako prepis v nastaveni.
-- ============================================================

create table if not exists automation_leads (
  id text primary key,
  firma text not null default '',
  stav text not null default 'NEW',
  vytvoreno timestamptz not null default now()
);
create table if not exists automation_actions (
  id text primary key,
  druh text not null default 'invite',
  den date not null default current_date,
  ucet text not null default ''
);
create table if not exists automation_accounts (
  id text primary key,
  jmeno text not null default '',
  stav text not null default 'ok'
);

-- Prihlaseny clen tymu smi vsechno, neprihlaseny nic, stejne jako
-- provozni data v 0001. RLS bez politik by zamklo i cteni, proto
-- politiky patri sem, ne jen enable.
do $$
declare t text;
begin
  foreach t in array array['automation_leads','automation_actions',
                           'automation_accounts']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_%1$s on public.%1$I for select
       using (public.je_nas())', t);
    execute format(
      'create policy pis_%1$s on public.%1$I for all
       using (public.je_nas()) with check (public.je_nas())', t);
  end loop;
end $$;
