begin;
-- Shared cursor survives worker restarts and advances even if a search fails.
alter table public.li_hunt_state add column if not exists run_number bigint not null default 0;
alter table public.li_companies add column if not exists discovery_completed_at timestamptz;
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
  if h.lease_expires_at>now() or h.last_success_at>now()-make_interval(hours=>hours)
    or (h.status='failed' and h.last_finished_at>now()-interval '15 minutes') then return null; end if;
  token:=gen_random_uuid();
  update public.li_hunt_state set account=account_key,run_token=token,lease_expires_at=now()+interval '1 hour',
    last_started_at=now(),last_finished_at=null,status='running',detail='',run_number=run_number+1 where id;
  return token;
end;
$$;
revoke all on function public.li_claim_hunt(text) from public,anon;
grant execute on function public.li_claim_hunt(text) to authenticated;
notify pgrst, 'reload schema';
commit;
