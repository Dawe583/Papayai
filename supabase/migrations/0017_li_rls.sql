-- ============================================================
-- Papayai, migrace 17: zamek nad tabulkami LinkedIn automatizace.
--
-- PRAVIDLO JE JEDINE A ZNI: prihlaseny clen tymu cte a pise vsechno.
-- Zadny pending, zadny worker, zadne role. Kdo je_nas(), vidi a meni
-- vsechno; kdo neni prihlaseny, nevidi nic. Rozhodl David: v appce jsou
-- jen admini. Pomocnik na domacim pocitaci se hlasi jako clen tymu
-- (token na disku, zneplatnitelny) nebo tajnym klicem z prostredi,
-- ktery RLS obchazi stejne jako u tym_snimek a automation_snimek.
--
-- Spustit po 0016_li_limity.sql. Jde pustit opakovane: politiky jsou
-- "drop if exists" a hned nato create, takze druhy pruchod skonci ve
-- stejnem stavu jako prvni. Jmena politik kopiruji migraci 0001
-- (cte_ na cteni, pis_ na vsechno).
--
-- Neprihlaseny nesmi nic, ani cteni, protoze verejny klic appky lezi
-- v commitnutem index.html. Viz rozhodnuti 1 migrace 0001.
-- ============================================================

alter table public.li_accounts     enable row level security;
alter table public.li_targets      enable row level security;
alter table public.li_companies    enable row level security;
alter table public.li_leads        enable row level security;
alter table public.li_actions      enable row level security;
alter table public.li_jobs         enable row level security;
alter table public.li_settings     enable row level security;
alter table public.li_search_usage enable row level security;

drop policy if exists cte_li_accounts on public.li_accounts;
drop policy if exists pis_li_accounts on public.li_accounts;
create policy cte_li_accounts on public.li_accounts for select
  using (public.je_nas());
create policy pis_li_accounts on public.li_accounts for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_targets on public.li_targets;
drop policy if exists pis_li_targets on public.li_targets;
create policy cte_li_targets on public.li_targets for select
  using (public.je_nas());
create policy pis_li_targets on public.li_targets for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_companies on public.li_companies;
drop policy if exists pis_li_companies on public.li_companies;
create policy cte_li_companies on public.li_companies for select
  using (public.je_nas());
create policy pis_li_companies on public.li_companies for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_leads on public.li_leads;
drop policy if exists pis_li_leads on public.li_leads;
create policy cte_li_leads on public.li_leads for select
  using (public.je_nas());
create policy pis_li_leads on public.li_leads for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_actions on public.li_actions;
drop policy if exists pis_li_actions on public.li_actions;
create policy cte_li_actions on public.li_actions for select
  using (public.je_nas());
create policy pis_li_actions on public.li_actions for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_jobs on public.li_jobs;
drop policy if exists pis_li_jobs on public.li_jobs;
create policy cte_li_jobs on public.li_jobs for select
  using (public.je_nas());
create policy pis_li_jobs on public.li_jobs for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_settings on public.li_settings;
drop policy if exists pis_li_settings on public.li_settings;
create policy cte_li_settings on public.li_settings for select
  using (public.je_nas());
create policy pis_li_settings on public.li_settings for all
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_search_usage on public.li_search_usage;
drop policy if exists pis_li_search_usage on public.li_search_usage;
create policy cte_li_search_usage on public.li_search_usage for select
  using (public.je_nas());
create policy pis_li_search_usage on public.li_search_usage for all
  using (public.je_nas()) with check (public.je_nas());


-- ============================================================
-- ZKOUSKA PO SPUSTENI:
--
--   1. neprihlaseny GET /rest/v1/li_leads?select=id vrati 200
--      s prazdnym polem, ne radky. To je RLS.
--   2. neprihlaseny POST na libovolnou li_ tabulku vrati chybu.
--   3. prihlaseny clen tymu cte i pise na vsech osmi tabulkach.
-- ============================================================
