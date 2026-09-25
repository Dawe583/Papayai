begin;
alter table public.li_hunt_state add column if not exists requested_at timestamptz;
-- An optional immediate run preserves history, limits and all sending switches.
create or replace function public.li_request_hunt()
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state;
begin
  if auth.uid() is null or public.je_nas() is not true then return false; end if;
  if not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
    or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb)
    or not exists(select 1 from public.li_accounts a join public.li_settings s on s.key='hunt_account' and s.value=to_jsonb(a.id)
      where a.active and not a.smazano and a.owner_user_id is not null) then return false; end if;
  select * into h from public.li_hunt_state where id for update;
  if h.lease_expires_at>now() or h.last_started_at>now()-interval '1 minute' then return false; end if;
  if h.requested_at>h.last_started_at then return true; end if;
  update public.li_hunt_state set requested_at=now() where id;
  return true;
end;
$$;
create or replace function public.li_claim_hunt(account_key text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state; token uuid; hours integer := 168; config jsonb;
begin
  if auth.uid() is null or public.je_nas() is not true then return null; end if;
  perform 1 from public.li_accounts where id=account_key and owner_user_id=auth.uid() and active and not smazano for update;
  if not found then return null; end if;
  if not exists(select 1 from public.li_settings where key='hunt_account' and value=to_jsonb(account_key))
    or not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
    or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return null; end if;
  select value into config from public.li_settings where key='hunt_config';
  if config->>'intervalHours' in ('24','72','168') then hours:=(config->>'intervalHours')::integer;
  elsif config->>'mode'='services' then hours:=24; end if;
  select * into h from public.li_hunt_state where id for update;
  if h.lease_expires_at>now() or
    (h.last_success_at>now()-make_interval(hours=>hours) and not coalesce(h.requested_at>h.last_started_at,false)) or
    (h.status='failed' and h.last_finished_at>now()-interval '15 minutes') then return null; end if;
  token:=gen_random_uuid();
  update public.li_hunt_state set account=account_key,run_token=token,lease_expires_at=now()+interval '1 hour',
    last_started_at=now(),last_finished_at=null,status='running',detail='',run_number=run_number+1 where id;
  return token;
end;
$$;
revoke all on function public.li_claim_hunt(text),public.li_request_hunt() from public,anon;
grant execute on function public.li_claim_hunt(text),public.li_request_hunt() to authenticated;
notify pgrst, 'reload schema';
commit;
