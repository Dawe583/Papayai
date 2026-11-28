begin;

-- Fix 1: members pis policy byla "for all" -> plati i pro select a jejim
-- inline subselectem nad members vznikla rekurze. Rozdeleni: select politika
-- pres je_clenem() (plpgsql, zadny inline), insert/update/delete pres owner
-- subselect - ten zustava rekurzivni jen v syntaxi, ale uz neprobiha pri
-- selectu. Owner subselect nad stejnou tabulkou pri insert/update je v
-- postgresu legální (policy se vyhodnocuje nad zapisovanym radkem, subselect
-- na members jede jako policy owner bez dalsi rekurze, protoze uz nejsme v
-- selectu members z members policy... vlastne ano jsme. Bezpecnejsi varianta:
-- owner check pres security definer funkci, ne inline subselect.
drop policy if exists pis_workspace_members_owner on public.workspace_members;

create or replace function public.je_ownerem()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_members m where m.user_id = auth.uid() and m.role = 'owner');
end;
$$;

create policy pis_workspace_members_owner on public.workspace_members for insert
  with check (public.je_ownerem());
create policy upd_workspace_members_owner on public.workspace_members for update
  using (public.je_ownerem()) with check (public.je_ownerem());
create policy del_workspace_members_owner on public.workspace_members for delete
  using (public.je_ownerem());

-- Stejna rekurzivni past u invites.
drop policy if exists pis_workspace_invites_owner on public.workspace_invites;
create policy pis_workspace_invites_owner on public.workspace_invites for insert
  with check (public.je_ownerem());
create policy upd_workspace_invites_owner on public.workspace_invites for update
  using (public.je_ownerem()) with check (public.je_ownerem());
create policy del_workspace_invites_owner on public.workspace_invites for delete
  using (public.je_ownerem());

-- Fix 2: li_control_state cetl neexistujici sloupce li_hunt_state
-- (finished_at, result_detail). Skutecny schema: last_finished_at, detail.
create or replace function public.li_control_state()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 select jsonb_build_object(
  'toggles', coalesce((select jsonb_object_agg(key, value #>> '{}')
    from public.li_settings where key like 'autopilot%'), '{}'::jsonb),
  'accounts', coalesce((select jsonb_agg(jsonb_build_object(
    'id', a.id, 'label', a.label, 'active', a.active, 'autopilot', a.autopilot,
    'worker_seen_at', a.worker_seen_at, 'worker_status', a.worker_status))
    from public.li_accounts a
    where a.owner_user_id = auth.uid() and not a.smazano), '[]'::jsonb),
  'queue', coalesce((select jsonb_object_agg(status, cnt) from (
    select j.status, count(*)::int as cnt from public.li_jobs j
    join public.li_accounts a on a.id = j.account
    where a.owner_user_id = auth.uid() and not j.smazano group by j.status) s), '{}'::jsonb),
  'today', coalesce((select jsonb_object_agg(kind, cnt) from (
    select act.kind, count(*)::int as cnt from public.li_actions act
    join public.li_accounts a on a.id = act.account
    where a.owner_user_id = auth.uid() and act.day = current_date and not act.dry_run
    group by act.kind) t), '{}'::jsonb),
  'leads', coalesce((select jsonb_object_agg(stage, cnt) from (
    select l.stage, count(*)::int as cnt from public.li_leads l
    join public.li_accounts a on a.id = l.account
    where a.owner_user_id = auth.uid() and not l.smazano group by l.stage) u), '{}'::jsonb),
  'hunt', coalesce((select jsonb_agg(jsonb_build_object(
    'account', h.account, 'status', h.status, 'finished_at', h.last_finished_at, 'detail', h.detail))
    from public.li_hunt_state h
    join public.li_accounts a on a.id = h.account
    where a.owner_user_id = auth.uid()), '[]'::jsonb)
 ) into result;
 return result;
end;
$$;
revoke all on function public.li_control_state() from public,anon;
grant execute on function public.li_control_state() to authenticated;

commit;
