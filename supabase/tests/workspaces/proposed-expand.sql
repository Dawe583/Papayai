-- PROPOSED LOCAL LAB DDL ONLY. Never install as a production migration.
-- It deliberately leaves old shared policies and global PKs in place.
\ir guard.sql
create table public.workspaces (
 id uuid primary key, kind text not null check(kind in ('legacy_shared','solo')),
 created_at timestamptz not null default now()
);
create table public.workspace_memberships (
 workspace_id uuid not null references public.workspaces(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','member')),
 primary key(workspace_id,user_id), unique(user_id)
);
revoke all on public.workspaces, public.workspace_memberships from public, anon, authenticated;
grant select on public.workspaces, public.workspace_memberships to authenticated;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
create policy membership_self on public.workspace_memberships for select to authenticated
 using(user_id=(select auth.uid()));
create policy workspace_member on public.workspaces for select to authenticated
 using(id in (select workspace_id from public.workspace_memberships where user_id=(select auth.uid())));
-- Deliberate synthetic UID manifest. Never infer ownership from display names.
insert into public.workspaces(id,kind) values('11111111-1111-4111-8111-111111111111','legacy_shared');
insert into public.workspace_memberships(workspace_id,user_id,role) values
 ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','owner'),
 ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000002','member');
-- Constant DEFAULT is the explicit known-legacy backfill. Unlike UPDATE it
-- does not fire dotkni_se() and change historical business timestamps.
do $$ declare t text; k text; begin
 foreach t in array array['aktivity','automation_accounts','automation_actions','automation_leads','cesty','checklisty','firma','klienti','kontakty','li_accounts','li_actions','li_companies','li_jobs','li_leads','li_search_usage','li_settings','li_targets','majetek','nabidky','naklady','nalezy','objednavky','platby','predplatne','rozhodnuti','schuzky','sekvence','seodata','sliby','smlouvy','tym','tym_snimek','ukoly','zakazky','zapisy'] loop
   execute format('alter table public.%I add column workspace_id uuid default %L::uuid',t,'11111111-1111-4111-8111-111111111111');
   execute format('alter table public.%I alter column workspace_id set not null',t);
   execute format('alter table public.%I add constraint %I foreign key(workspace_id) references public.workspaces(id) not valid',t,t||'_workspace_fkey');
   execute format('alter table public.%I validate constraint %I',t,t||'_workspace_fkey');
   k := case when t='li_settings' then 'key' else 'id' end;
   execute format('alter table public.%I add constraint %I unique(workspace_id,%I)',t,t||'_workspace_identity',k);
 end loop;
end $$;
-- One representative composite FK proves the nullable relationship contract.
-- Existing global FK is preserved. The complete FK/UNIQUE cutover is NOT here.
alter table public.zakazky add constraint zakazky_klient_workspace_fkey
 foreign key(workspace_id,klient) references public.klienti(workspace_id,id)
 on delete set null(klient) not valid;
alter table public.zakazky validate constraint zakazky_klient_workspace_fkey;
create index zakazky_workspace_klient on public.zakazky(workspace_id,klient);
create function public.app_capabilities() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('schema_version',2,'workspace_id',m.workspace_id,
  'workspace_kind',w.kind,'write_contract',null,'ready',false)
 from (select 1) anchor
 left join public.workspace_memberships m on m.user_id=(select auth.uid())
 left join public.workspaces w on w.id=m.workspace_id
$$;
revoke all on function public.app_capabilities() from public,anon;
grant execute on function public.app_capabilities() to authenticated;
