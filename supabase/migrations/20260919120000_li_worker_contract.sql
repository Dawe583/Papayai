-- LinkedIn helper contract: authenticated owner, one lease, reserve before click,
-- and record delivery only after the browser confirms it. Apply after 0021.
-- Shared team administration remains; execution belongs to the account owner.
begin;

alter table public.li_accounts add column if not exists owner_user_id uuid references auth.users(id) on delete set null;
alter table public.li_jobs add column if not exists claim_token uuid;
alter table public.li_jobs add column if not exists lease_expires_at timestamptz;
alter table public.li_jobs add column if not exists dispatch_started_at timestamptz;
alter table public.li_jobs add column if not exists dispatch_outcome text;
alter table public.li_actions add column if not exists job_id text references public.li_jobs(id) on delete restrict;
alter table public.li_search_usage drop constraint if exists li_search_usage_source_check;
alter table public.li_search_usage add constraint li_search_usage_source_check check(source in ('linkedin','serper','places'));
create unique index if not exists li_actions_job_once on public.li_actions(job_id) where job_id is not null;
create index if not exists li_jobs_account_dispatch on public.li_jobs(account, dispatch_started_at) where dispatch_started_at is not null;

-- Unknown profiles are NULL, not one shared empty-string identity. Profile
-- variants from search (regional host, query, trailing slash, mixed case) map to
-- the same person. The expression index also covers pre-migration rows without
-- rewriting their data; pre-existing true duplicates stop the migration safely.
create or replace function public.li_profile_url(profile_url text)
returns text language plpgsql immutable set search_path=pg_catalog as $$
declare cleaned text:=nullif(btrim(profile_url),''); slug text;
begin
  if cleaned is null then return null; end if;
  slug:=substring(lower(cleaned) from '^https?://(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com/in/([^/?#[:space:]]+)');
  if slug is null then return cleaned; end if;
  return 'https://www.linkedin.com/in/'||slug;
end;
$$;
create or replace function public.li_normalize_profile()
returns trigger language plpgsql set search_path=pg_catalog as $$
begin
  new.linkedin_url:=public.li_profile_url(new.linkedin_url);
  return new;
end;
$$;
drop trigger if exists li_00_normalize_profile on public.li_leads;
create trigger li_00_normalize_profile before insert or update of linkedin_url on public.li_leads
  for each row execute function public.li_normalize_profile();
drop index if exists public.li_leads_linkedin_unique;
create unique index li_leads_linkedin_unique on public.li_leads(public.li_profile_url(linkedin_url))
  where nullif(btrim(linkedin_url),'') is not null;

-- Plain REST writes cannot forge a lease, completion, delivery audit or ownership.
-- SECURITY DEFINER RPCs execute as the migration owner and take the guarded path.
create or replace function public.li_guard_client_write()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_table_name = 'li_accounts' then
    if tg_op = 'INSERT' then
      if new.owner_user_id is not null or new.worker_seen_at is not null or new.worker_status <> '' then
        raise exception 'Bind the helper account through li_bind_account.' using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.owner_user_id is distinct from old.owner_user_id then
        raise exception 'Account ownership is managed through li_bind_account.' using errcode = '42501';
      end if;
      if (new.worker_seen_at is distinct from old.worker_seen_at or new.worker_status is distinct from old.worker_status)
         and old.owner_user_id is distinct from auth.uid() then
        raise exception 'Only the helper owner can report its status.' using errcode = '42501';
      end if;
    end if;
  elsif tg_table_name = 'li_jobs' then
    if tg_op = 'DELETE' then
      raise exception 'Cancel queue entries instead of deleting delivery history.' using errcode = '42501';
    elsif tg_op = 'INSERT' then
      if new.status not in ('navrh','pending') or new.attempts <> 0 or new.claim_token is not null
         or new.lease_expires_at is not null or new.dispatch_started_at is not null
         or new.dispatch_outcome is not null or new.started_at is not null or new.finished_at is not null then
        raise exception 'A new queue entry must be an unclaimed proposal or approved request.' using errcode = '42501';
      end if;
    else
      if old.status not in ('navrh','pending') or new.status not in ('navrh','pending','cancelled') then
        raise exception 'A claimed or completed request cannot be overwritten by the app.' using errcode = '42501';
      end if;
      if new.claim_token is distinct from old.claim_token or new.lease_expires_at is distinct from old.lease_expires_at
         or new.dispatch_started_at is distinct from old.dispatch_started_at or new.dispatch_outcome is distinct from old.dispatch_outcome
         or new.attempts is distinct from old.attempts or new.started_at is distinct from old.started_at
         or new.finished_at is distinct from old.finished_at or new.last_error is distinct from old.last_error then
        raise exception 'Helper state is managed by queue RPCs.' using errcode = '42501';
      end if;
    end if;
    if new.kind in ('invite','message') and new.lead_id is null then
      raise exception 'An outreach request needs a lead.' using errcode = '23514';
    end if;
    if new.lead_id is not null and not exists (
      select 1 from public.li_leads l where l.id = new.lead_id and not l.smazano
        and l.account = new.account
    ) then
      raise exception 'The lead must belong to the selected sending account.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'li_leads' and tg_op='UPDATE' then
    if (new.account is distinct from old.account or new.linkedin_url is distinct from old.linkedin_url
       or new.opener is distinct from old.opener or new.opener_status is distinct from old.opener_status)
       and exists(select 1 from public.li_jobs where lead_id=old.id and status='running') then
      raise exception 'The helper is processing this lead. Wait for its result before changing recipient or text.' using errcode='42501';
    end if;
  elsif tg_table_name = 'li_actions' then
    raise exception 'Delivery evidence is append-only through li_finish_job.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists li_accounts_client_guard on public.li_accounts;
create trigger li_accounts_client_guard before insert or update on public.li_accounts
  for each row execute function public.li_guard_client_write();
drop trigger if exists li_jobs_client_guard on public.li_jobs;
create trigger li_jobs_client_guard before insert or update or delete on public.li_jobs
  for each row execute function public.li_guard_client_write();
drop trigger if exists li_actions_client_guard on public.li_actions;
create trigger li_actions_client_guard before insert or update or delete on public.li_actions
  for each row execute function public.li_guard_client_write();
drop trigger if exists li_leads_client_guard on public.li_leads;
create trigger li_leads_client_guard before update on public.li_leads
  for each row execute function public.li_guard_client_write();

create or replace function public.li_bind_account(account_key text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare owner_id uuid;
begin
  if auth.uid() is null or public.je_nas() is not true then
    raise exception 'Sign in with an allowed Papayai account.' using errcode = '42501';
  end if;
  select owner_user_id into owner_id from public.li_accounts where id = account_key and not smazano for update;
  if not found then raise exception 'Sending account does not exist.'; end if;
  if owner_id is not null and owner_id <> auth.uid() then
    raise exception 'This sending account belongs to another user.' using errcode = '42501';
  end if;
  update public.li_accounts set owner_user_id = auth.uid() where id = account_key;
  return auth.uid();
end;
$$;

-- Includes in-flight and uncertain sends, without calling them delivered.
-- Prague calendar dates are used consistently; UTC midnight is not a new day.
create or replace function public.li_remaining_budget(account_key text, action_kind text)
returns integer language plpgsql stable security definer set search_path = pg_catalog as $$
declare
  today date := (now() at time zone 'Europe/Prague')::date;
  first_day date;
  daily_cap integer;
  week_cap integer;
  day_used integer;
  week_used integer;
  ramp jsonb;
  ramp_index integer;
begin
  if public.je_nas() is not true or action_kind not in ('invite','message') or not exists (
    select 1 from public.li_accounts where id = account_key and active and not smazano
  ) or not public.li_within_working_hours() then return 0; end if;
  if action_kind = 'message' then
    daily_cap := greatest(0, public.li_setting_int('daily_message_limit',30));
    week_cap := 2147483647;
  else
    select min(day) into first_day from public.li_actions where account = account_key and kind = 'invite' and not dry_run;
    select value into ramp from public.li_settings where key = 'rampup_week_limits';
    if ramp is null or jsonb_typeof(ramp) <> 'array' or jsonb_array_length(ramp) = 0 then ramp := '[5,10,15,15]'::jsonb; end if;
    ramp_index := least(greatest(0, (today - coalesce(first_day,today))/7), jsonb_array_length(ramp)-1);
    daily_cap := greatest(0, least(coalesce((ramp->>ramp_index)::integer,5),
      public.li_setting_int('daily_invite_limit',15), public.li_setting_int('daily_invite_hard_max',20),20));
    week_cap := greatest(0, public.li_setting_int('weekly_invite_cap',80));
  end if;
  select count(*) filter (where used_day = today), count(*) filter (where used_day > today - 7)
    into day_used, week_used from (
      select day used_day from public.li_actions where account = account_key and kind = action_kind and not dry_run
      union all
      select (dispatch_started_at at time zone 'Europe/Prague')::date from public.li_jobs
      where account = account_key and kind = action_kind and dispatch_started_at is not null
        and dispatch_outcome is distinct from 'done' and dispatch_outcome is distinct from 'failed'
        and dispatch_outcome is distinct from 'cancelled'
    ) uses;
  return greatest(0,least(daily_cap-day_used,week_cap-week_used));
end;
$$;

create or replace function public.li_invite_budget(account_key text)
returns integer language sql stable set search_path = pg_catalog as $$
  select public.li_remaining_budget(account_key,'invite');
$$;

create or replace function public.li_claim_job(account_key text)
returns setof public.li_jobs language plpgsql security definer set search_path = pg_catalog as $$
declare picked text; invite_budget integer; message_budget integer;
begin
  if auth.uid() is null or public.je_nas() is not true then return; end if;
  -- Lock the account first in every execution RPC; one sender per account.
  perform 1 from public.li_accounts where id = account_key and owner_user_id = auth.uid()
    and active and not smazano for update;
  if not found then return; end if;
  -- Never retry an ambiguous browser action. Expired claims require review.
  update public.li_jobs set status = 'failed', finished_at = now(),
    dispatch_outcome = case when dispatch_started_at is null then 'failed' else 'uncertain' end,
    last_error = case when dispatch_started_at is null then 'Helper lease expired before sending.' else 'Delivery uncertain after helper lease expired. Check LinkedIn before any retry.' end
    where account = account_key and status = 'running' and coalesce(lease_expires_at,started_at + interval '15 minutes') < now();
  if exists (select 1 from public.li_jobs where account = account_key and status = 'running')
    or exists (select 1 from public.li_settings where key = 'autopilot_stop' and value = 'true'::jsonb)
    or not public.li_within_working_hours() then return; end if;
  invite_budget := public.li_remaining_budget(account_key,'invite');
  message_budget := public.li_remaining_budget(account_key,'message');
  select id into picked from public.li_jobs where account = account_key and status = 'pending' and not smazano
    and attempts < 3 and ((kind='invite' and invite_budget>0) or (kind='message' and message_budget>0))
    order by created_at,id limit 1 for update skip locked;
  if picked is null then return; end if;
  update public.li_jobs set status = 'running', attempts = attempts+1, started_at = now(),
    claim_token = gen_random_uuid(), lease_expires_at = now() + interval '15 minutes',
    finished_at = null, last_error = '' where id = picked;
  return query select * from public.li_jobs where id = picked;
end;
$$;

create or replace function public.li_begin_job(job_key text, lease_token uuid)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare j public.li_jobs; l public.li_leads; account_key text; auto_enabled boolean; manual_reply boolean;
begin
  if auth.uid() is null or public.je_nas() is not true or lease_token is null then return false; end if;
  select account into account_key from public.li_jobs where id = job_key;
  perform 1 from public.li_accounts where id = account_key and owner_user_id = auth.uid() and active and not smazano for update;
  if not found then return false; end if;
  select * into j from public.li_jobs where id = job_key for update;
  if j.status <> 'running' or j.claim_token is distinct from lease_token or j.smazano
     or j.lease_expires_at <= now() or j.dispatch_started_at is not null then return false; end if;
  if exists(select 1 from public.li_settings where key = 'autopilot_stop' and value = 'true'::jsonb)
     or not public.li_within_working_hours() or public.li_remaining_budget(j.account,j.kind) <= 0 then return false; end if;
  select * into l from public.li_leads where id = j.lead_id for update;
  manual_reply := j.kind='message' and j.requested_by<>'' and j.payload->'manual_reply'='true'::jsonb;
  if not found or l.smazano or l.account is distinct from j.account or l.stage='CLOSED'
    or (l.stage='REPLIED' and not coalesce(manual_reply,false))
    or l.profile_needs_review or (l.reply_needs_review and not coalesce(manual_reply,false))
    or coalesce(l.linkedin_url,'') !~ '^https://([a-z]{2,3}\.)?(www\.)?linkedin\.com/in/[^/?# ]+/?$' then return false; end if;
  if j.kind = 'invite' and (l.stage <> 'NEW' or exists (
    select 1 from public.li_actions where lead_id=l.id and kind='invite' and not dry_run
  )) then return false; end if;
  if exists(select 1 from public.li_jobs previous where previous.lead_id=j.lead_id
    and previous.kind=j.kind and previous.dispatch_outcome='uncertain') then return false; end if;
  if j.kind = 'message' then
    if l.stage not in ('ACCEPTED','MSG1','MSG2','REPLIED') or btrim(coalesce(nullif(j.payload->>'text',''),l.opener,'')) = '' then return false; end if;
    if not coalesce(manual_reply,false) and l.stage <> (case lower(coalesce(j.payload->>'faze','msg1'))
      when 'msg1' then 'ACCEPTED' when 'msg2' then 'MSG1' when 'msg3' then 'MSG2' else '' end) then return false; end if;
    if coalesce(j.payload->>'text','') = '' and l.opener_status <> 'approved' then return false; end if;
  end if;
  if j.requested_by = '' then
    select autopilot into auto_enabled from public.li_accounts where id = j.account;
    if not auto_enabled or not exists(select 1 from public.li_settings
      where key = case when j.kind = 'invite' then 'autopilot_invite' else 'autopilot_message' end and value = 'true'::jsonb)
      then return false; end if;
    if j.kind = 'message' and (select count(*) from public.li_leads where account=j.account and not smazano and opener_status in ('approved','sent')) < 20 then return false; end if;
  end if;
  update public.li_jobs set dispatch_started_at=now(),dispatch_outcome=null where id=job_key;
  return true;
end;
$$;

-- Old insert-time limits incorrectly ran after the browser had already sent.
-- Outreach evidence now requires a matching pre-click reservation instead.
create or replace function public.li_enforce_action_limits()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.dry_run or new.kind not in ('invite','message') then return new; end if;
  if new.job_id is null or not exists(select 1 from public.li_jobs j where j.id = new.job_id
    and j.account = new.account and j.lead_id = new.lead_id and j.kind = new.kind
    and j.dispatch_started_at is not null and j.dispatch_outcome = 'done') then
    raise exception 'Delivery evidence requires a completed reserved request.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create or replace function public.li_enforce_working_hours()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  -- Working hours are checked atomically by li_begin_job, before the click.
  -- Recording a confirmed delivery afterwards must never discard the evidence.
  return new;
end;
$$;

create or replace function public.li_finish_job(job_key text, lease_token uuid, outcome text, result_detail text default '')
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare j public.li_jobs; account_key text; next_stage text; evidence_time timestamptz;
begin
  if auth.uid() is null or public.je_nas() is not true or lease_token is null then return false; end if;
  if outcome not in ('done','failed','uncertain','cancelled') or outcome is null then raise exception 'Invalid delivery outcome.'; end if;
  select account into account_key from public.li_jobs where id = job_key;
  perform 1 from public.li_accounts where id = account_key and owner_user_id = auth.uid() for update;
  if not found then return false; end if;
  select * into j from public.li_jobs where id=job_key for update;
  if j.claim_token is distinct from lease_token then return false; end if;
  if j.dispatch_outcome = outcome and j.status in ('done','failed','cancelled') then return true; end if;
  if j.status <> 'running' and not (j.status='failed' and j.dispatch_outcome='uncertain') then return false; end if;
  if outcome='done' and j.dispatch_started_at is null then return false; end if;
  -- An uncertain attempt cannot later be declared safely failed to release its budget.
  if j.dispatch_outcome='uncertain' and outcome not in ('done','uncertain') then return false; end if;
  update public.li_jobs set status=case when outcome='uncertain' then 'failed' else outcome end,
    dispatch_outcome=outcome,finished_at=now(),last_error=case when outcome='done' then '' else left(coalesce(result_detail,''),1000) end
    where id=job_key;
  if outcome='done' then
    evidence_time := j.dispatch_started_at;
    insert into public.li_actions(job_id,lead_id,kind,account,day,detail,dry_run)
      values(j.id,j.lead_id,j.kind,j.account,(evidence_time at time zone 'Europe/Prague')::date,left(coalesce(result_detail,''),1000),false)
      on conflict (job_id) where job_id is not null do nothing;
    if j.kind='invite' then
      update public.li_leads set invited_at=coalesce(invited_at,evidence_time),
        stage=case when stage='NEW' then 'INVITED' else stage end where id=j.lead_id;
    elsif j.kind='message' then
      next_stage := case lower(coalesce(j.payload->>'faze','msg1')) when 'msg3' then 'MSG3' when 'msg2' then 'MSG2' else 'MSG1' end;
      update public.li_leads set last_msg_at=evidence_time,opener_status='sent',
        stage=case when stage in ('REPLIED','CLOSED') then stage else next_stage end where id=j.lead_id;
    end if;
  end if;
  return true;
end;
$$;

revoke all on function public.li_guard_client_write() from public,anon,authenticated;
revoke all on function public.li_bind_account(text) from public,anon;
revoke all on function public.li_claim_job(text) from public,anon;
revoke all on function public.li_begin_job(text,uuid) from public,anon;
revoke all on function public.li_finish_job(text,uuid,text,text) from public,anon;
revoke all on function public.li_remaining_budget(text,text) from public,anon;
revoke all on function public.li_invite_budget(text) from public,anon;
grant execute on function public.li_bind_account(text),public.li_claim_job(text),public.li_begin_job(text,uuid),
  public.li_finish_job(text,uuid,text,text),public.li_remaining_budget(text,text),public.li_invite_budget(text) to authenticated;

comment on column public.li_accounts.owner_user_id is 'Supabase user allowed to execute this account. Bind explicitly through li_bind_account; never inferred from a display name.';
comment on column public.li_jobs.dispatch_outcome is 'done is confirmed delivery; uncertain keeps the budget reservation and is never retried automatically.';

-- One shared hunter, explicitly assigned in settings. A stopped or crashed hunt
-- can retry after its lease; successful hunts wait seven days. Collection itself
-- is deduplicated on company/profile keys and does not send LinkedIn messages.
create table if not exists public.li_hunt_state (
  id boolean primary key default true check(id),
  account text references public.li_accounts(id) on delete set null,
  run_token uuid,
  lease_expires_at timestamptz,
  last_started_at timestamptz,
  last_finished_at timestamptz,
  last_success_at timestamptz,
  status text not null default 'idle' check(status in ('idle','running','done','failed')),
  detail text not null default ''
);
alter table public.li_hunt_state enable row level security;
drop policy if exists cte_li_hunt_state on public.li_hunt_state;
create policy cte_li_hunt_state on public.li_hunt_state for select to authenticated using(public.je_nas());
grant select on public.li_hunt_state to authenticated;
revoke insert,update,delete on public.li_hunt_state from anon,authenticated;
insert into public.li_hunt_state(id) values(true) on conflict do nothing;
insert into public.li_settings(key,value,note) values('hunt_account','""','Only this explicitly selected account runs the shared weekly hunt.') on conflict do nothing;

create or replace function public.li_claim_hunt(account_key text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state; token uuid;
begin
  if auth.uid() is null or public.je_nas() is not true then return null; end if;
  perform 1 from public.li_accounts where id=account_key and owner_user_id=auth.uid() and active and not smazano for update;
  if not found then return null; end if;
  if not exists(select 1 from public.li_settings where key='hunt_account' and value=to_jsonb(account_key))
    or not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
    or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return null; end if;
  select * into h from public.li_hunt_state where id for update;
  if h.lease_expires_at>now() or h.last_success_at>now()-interval '7 days' then return null; end if;
  token:=gen_random_uuid();
  update public.li_hunt_state set account=account_key,run_token=token,lease_expires_at=now()+interval '1 hour',
    last_started_at=now(),last_finished_at=null,status='running',detail='' where id;
  return token;
end;
$$;

create or replace function public.li_finish_hunt(account_key text,run_token uuid,success boolean,result_detail text default '')
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state;
begin
  if auth.uid() is null or public.je_nas() is not true or run_token is null or success is null then return false; end if;
  perform 1 from public.li_accounts where id=account_key and owner_user_id=auth.uid() for update;
  if not found then return false; end if;
  select * into h from public.li_hunt_state where id for update;
  if h.account is distinct from account_key or h.run_token is distinct from run_token then return false; end if;
  if h.status<>'running' then return h.status=case when success then 'done' else 'failed' end; end if;
  update public.li_hunt_state set lease_expires_at=null,last_finished_at=now(),
    last_success_at=case when success then now() else last_success_at end,
    status=case when success then 'done' else 'failed' end,detail=left(coalesce(result_detail,''),1000) where id;
  return true;
end;
$$;
revoke all on function public.li_claim_hunt(text),public.li_finish_hunt(text,uuid,boolean,text) from public,anon;
grant execute on function public.li_claim_hunt(text),public.li_finish_hunt(text,uuid,boolean,text) to authenticated;
notify pgrst, 'reload schema';
commit;
