-- Papayai migration 20261122000000: sjednoti vlastnictvi faktur s workspace daty.
-- Doplnek k workspace membership; nespousti se na produkci bez samostatneho schvaleni.
-- Stavajici faktury zustavaji bez vlastnika a nejsou viditelne, dokud je spravce
-- explicitne nepriradi spravnemu uzivateli. Migrace vlastnictvi neodhaduje.

begin;

alter table public.faktury
  add column if not exists owner_user_id uuid references auth.users(id) on delete cascade;
alter table public.faktury
  add column if not exists workspace_id uuid references public.workspace(id);

create index if not exists faktury_vlastnik on public.faktury (owner_user_id);
create index if not exists faktury_workspace on public.faktury (workspace_id);

-- Vlastnika a workspace urcuje prihlasena databazova relace, ne payload klienta.
drop trigger if exists vlastnik_faktury on public.faktury;
create trigger vlastnik_faktury before insert on public.faktury
  for each row execute function public.dopln_vlastnika();

drop trigger if exists workspace_faktury on public.faktury;
create trigger workspace_faktury before insert on public.faktury
  for each row execute function public.dopln_workspace();

alter table public.faktury enable row level security;

drop policy if exists cte_faktury on public.faktury;
drop policy if exists pis_faktury on public.faktury;
drop policy if exists cte_workspace_faktury on public.faktury;
drop policy if exists pis_workspace_faktury on public.faktury;

create policy cte_workspace_faktury on public.faktury
  for select to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid())
         and workspace_id is not null
         and private.workspace_role(public.faktury.workspace_id) is not null);

create policy pis_workspace_faktury on public.faktury
  for all to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid())
         and workspace_id is not null
         and private.workspace_role(public.faktury.workspace_id) is not null)
  with check ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid())
              and workspace_id is not null
              and private.workspace_role(public.faktury.workspace_id) is not null);

comment on column public.faktury.owner_user_id is
  'Vlastnik faktury; auth.uid() doplnuje trigger. NULL stare radky jsou neviditelne do explicitniho prirazeni.';
comment on column public.faktury.workspace_id is
  'Workspace faktury; doplnuje trigger z clanstvi prihlaseneho uzivatele.';

notify pgrst, 'reload schema';
commit;
