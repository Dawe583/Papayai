-- Invitations keep working hours; approved messages can be delivered anytime.
create or replace function public.li_remaining_budget(account_key text, action_kind text)
returns integer language plpgsql stable security definer set search_path = pg_catalog as $$
declare
  today date := (now() at time zone 'Europe/Prague')::date;
  action_cap integer;
  used integer;
begin
  if public.je_nas() is not true or action_kind not in ('invite','message') or not exists (
    select 1 from public.li_accounts where id = account_key and active and not smazano
  ) or (action_kind = 'invite' and not public.li_within_working_hours()) then return 0; end if;

  action_cap := case action_kind
    when 'invite' then greatest(0, public.li_setting_int('weekly_invite_cap',100))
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

create or replace function public.li_claim_job(account_key text)
returns setof public.li_jobs language plpgsql security definer set search_path = pg_catalog as $$
declare picked text; invite_budget integer; message_budget integer;
begin
  if auth.uid() is null or public.je_nas() is not true then return; end if;
  perform 1 from public.li_accounts where id = account_key and owner_user_id = auth.uid()
    and active and not smazano for update;
  if not found then return; end if;
  update public.li_jobs set status = 'failed', finished_at = now(),
    dispatch_outcome = case when dispatch_started_at is null then 'failed' else 'uncertain' end,
    last_error = case when dispatch_started_at is null then 'Helper lease expired before sending.' else 'Delivery uncertain after helper lease expired. Check LinkedIn before any retry.' end
    where account = account_key and status = 'running' and coalesce(lease_expires_at,started_at + interval '15 minutes') < now();
  if exists (select 1 from public.li_jobs where account = account_key and status = 'running')
    or exists (select 1 from public.li_settings where key = 'autopilot_stop' and value = 'true'::jsonb) then return; end if;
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
     or (j.kind = 'invite' and not public.li_within_working_hours())
     or public.li_remaining_budget(j.account,j.kind) <= 0 then return false; end if;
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
