-- One business quota: successful LinkedIn invitations in a rolling seven-day
-- window. LinkedIn does not publish a fixed number; 100 is the documented
-- operating estimate for an established account. Provider usage is metered
-- for diagnostics only and is never stopped by Papayai.
insert into public.li_settings(key,value,note) values
  ('weekly_invite_cap','100'::jsonb,'successful LinkedIn invitations per rolling seven days')
on conflict(key) do update set value=excluded.value, note=excluded.note;

create or replace function public.li_remaining_budget(account_key text, action_kind text)
returns integer language plpgsql stable security definer set search_path = pg_catalog as $$
declare
  today date := (now() at time zone 'Europe/Prague')::date;
  action_cap integer;
  used integer;
begin
  if public.je_nas() is not true or action_kind not in ('invite','message') or not exists (
    select 1 from public.li_accounts where id = account_key and active and not smazano
  ) or not public.li_within_working_hours() then return 0; end if;

  action_cap := case action_kind
    when 'invite' then greatest(0, public.li_setting_int('weekly_invite_cap',100))
    -- A message already passed a human approval gate. Papayai adds no second
    -- quota; LinkedIn can still reject or restrict the browser action.
    else 2147483647
  end;

  select count(*) into used from (
    select day used_day from public.li_actions
      where account = account_key and kind = action_kind and not dry_run
    union all
    select (dispatch_started_at at time zone 'Europe/Prague')::date from public.li_jobs
      where account = account_key and kind = action_kind and dispatch_started_at is not null
        and dispatch_outcome is distinct from 'done' and dispatch_outcome is distinct from 'failed'
        and dispatch_outcome is distinct from 'cancelled'
  ) uses
  where action_kind='invite' and used_day > today-7;

  return greatest(0,action_cap-used);
end;
$$;

revoke all on function public.li_remaining_budget(text,text) from public,anon;
grant execute on function public.li_remaining_budget(text,text) to authenticated;
