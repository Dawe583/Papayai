begin;

-- D110 C2 - control surface pro LI hunting. Backend bezel "ve tme" - jediny
-- UI povrch byl read-only leads. Tady prichazi server-side autorita pro
-- prepinace, cteni stavu a metriky. Vse za je_nas()+owner gatem.

-- Prepnuti autopilot klice. Jen whitelistovane klice, jen vlastnik uctu.
create or replace function public.li_set_toggle(toggle_key text, enabled boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 if toggle_key not in ('autopilot_hunt','autopilot_invite','autopilot_message','autopilot_stop') then
  raise exception 'Unknown automation toggle.' using errcode='23514';
 end if;
 insert into public.li_settings (key, value, note)
 values (toggle_key, to_jsonb(enabled), 'automation toggle')
 on conflict (key) do update set value = excluded.value;
 return jsonb_build_object('key', toggle_key, 'value', enabled);
end;
$$;
revoke all on function public.li_set_toggle(text, boolean) from public,anon;
grant execute on function public.li_set_toggle(text, boolean) to authenticated;

-- Jeden read pro control surface: prepinace, ucty vlastnika, fronta uloh,
-- dnesni vyuziti rozpoctu a hunt stav. Bez tajemstvi - worker heslo ani
-- session tu nikdy nebyly a nebudou.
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
    'account', h.account, 'status', h.status, 'finished_at', h.finished_at, 'detail', h.result_detail))
    from public.li_hunt_state h
    join public.li_accounts a on a.id = h.account
    where a.owner_user_id = auth.uid()), '[]'::jsonb)
 ) into result;
 return result;
end;
$$;
revoke all on function public.li_control_state() from public,anon;
grant execute on function public.li_control_state() to authenticated;

-- Zahozeni cekajici ulohy z fronty (cancel). Owner only. Navrh/pending se
-- rusi, running se nedotkne (worker dokonci; retry rizik je worker problem).
create or replace function public.li_cancel_job(job_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare j public.li_jobs;
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 select * into j from public.li_jobs where id = job_key for update;
 if not found then raise exception 'Job not found.' using errcode='23514'; end if;
 if not exists(select 1 from public.li_accounts a
   where a.id = j.account and a.owner_user_id = auth.uid() and not a.smazano) then
  raise exception 'Only the sending account owner can cancel a queued job.' using errcode='42501';
 end if;
 if j.status not in ('navrh','pending') then
  raise exception 'Only unstarted jobs can be cancelled.' using errcode='23514';
 end if;
 update public.li_jobs set status = 'cancelled', zmeneno = now() where id = job_key;
 return jsonb_build_object('job_id', job_key, 'status', 'cancelled');
end;
$$;
revoke all on function public.li_cancel_job(text) from public,anon;
grant execute on function public.li_cancel_job(text) to authenticated;

commit;
