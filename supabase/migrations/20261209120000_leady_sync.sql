-- ============================================================
-- Papayai, migrace 20261209120000: server sync pro CRM leady.
--
-- PROBLEM (issue #66). Leads z Growth modulu byly jedinou
-- uzivatelskou kolekci bez server sync - zustavaly device-local,
-- takze CRM pipeline se mezi zarizenimi nesdilela a pri ztrate
-- prohlizece zmizela. li_leads zustava read-only externi pipeline
-- (vlastni tabulka, vlastni zdroj pravdy) - tahle migrace ji se
-- vubec nemicha, synchronizuje jen uzivatelovy leady z workspace.
--
-- CO PRIDAVA. Tabulka public.leady ve stejnem tvaru jako nabidky
-- (id, workspace_id, kdo, data jsonb, smazano, zmeneno) vcetne
-- spouste dopln_workspace a dotkni_se a RLS pravidel
-- cte_workspace_/pis_workspace_ pres private.workspace_role -
-- cisty mirror existujiciho convergence modelu (20261128310000).
-- Zadna stavajici tabulka se nemeni, zadne DROP.
-- ============================================================

begin;

create table if not exists public.leady (
  id          text primary key,
  workspace_id uuid references public.workspace(id) on delete cascade,
  kdo         text not null default '',
  data        jsonb not null default '{}'::jsonb,
  smazano     boolean not null default false,
  zmeneno     timestamptz not null default now()
);

create index if not exists leady_workspace on public.leady (workspace_id);

-- Klient workspace_id neposila; databaze ho odvozi z clenstvi,
-- stejne jako u ostatnich syncovanych tabulek.
drop trigger if exists workspace_leady on public.leady;
create trigger workspace_leady before insert on public.leady
  for each row execute function public.dopln_workspace();

-- Klientem nesene zmeneno se zachova (LWW kauzalita), serverovy
-- cas se doplni jen kdyz zadny neni - public.dotkni_se uz takto
-- funguje od 20261129140000.
drop trigger if exists dotkni_leady on public.leady;
create trigger dotkni_leady before insert or update on public.leady
  for each row execute function public.dotkni_se();

alter table public.leady enable row level security;

drop policy if exists cte_workspace_leady on public.leady;
create policy cte_workspace_leady on public.leady for select to authenticated
  using ((select auth.uid()) is not null
         and workspace_id is not null
         and private.workspace_role(public.leady.workspace_id) is not null);

drop policy if exists pis_workspace_leady on public.leady;
create policy pis_workspace_leady on public.leady for all to authenticated
  using ((select auth.uid()) is not null
         and workspace_id is not null
         and private.workspace_role(public.leady.workspace_id) is not null)
  with check ((select auth.uid()) is not null
              and workspace_id is not null
              and private.workspace_role(public.leady.workspace_id) is not null);

commit;
