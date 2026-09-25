begin;

-- Search is one credit; the scraper currently consumes ten. Count paid units,
-- not requests, so a profile fetch cannot silently exceed the monthly budget.
alter table public.li_search_usage add column if not exists credits integer not null default 1;
alter table public.li_search_usage drop constraint if exists li_search_usage_credits_check;
alter table public.li_search_usage add constraint li_search_usage_credits_check check(credits between 1 and 100);

-- Browser users request discovery; only the Papayai server may lease or finish it.
create or replace function public.li_backend_hunt(action text, account_key text, run_token uuid default null,
  success boolean default false, result_detail text default '')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare owner_id uuid; owner_email text; answer jsonb;
  previous_claims text:=current_setting('request.jwt.claims',true);
  previous_sub text:=current_setting('request.jwt.claim.sub',true);
  previous_role text:=current_setting('request.jwt.claim.role',true);
begin
  if action not in ('claim','finish') or action is null then raise exception 'Unknown discovery action.'; end if;
  select a.owner_user_id,u.email into owner_id,owner_email
    from public.li_accounts a join auth.users u on u.id=a.owner_user_id
    where a.id=account_key and a.active and not a.smazano;
  if owner_id is null or owner_email is null then
    return case when action='claim' then jsonb_build_object('run_token',null) else jsonb_build_object('finished',false) end;
  end if;
  -- Reuse the existing owner/allowlist/lease/cadence rules. The identity is loaded
  -- from the bound account, never supplied as a caller-controlled user ID.
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'email',owner_email,'role','authenticated')::text,true);
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  if action='claim' then answer:=jsonb_build_object('run_token',public.li_claim_hunt(account_key));
  else answer:=jsonb_build_object('finished',public.li_finish_hunt(account_key,run_token,success,result_detail)); end if;
  perform set_config('request.jwt.claims',coalesce(previous_claims,''),true);
  perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
  perform set_config('request.jwt.claim.role',coalesce(previous_role,''),true);
  return answer;
exception when others then
  perform set_config('request.jwt.claims',coalesce(previous_claims,''),true);
  perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
  perform set_config('request.jwt.claim.role',coalesce(previous_role,''),true);
  raise;
end;
$$;
revoke all on function public.li_claim_hunt(text),public.li_finish_hunt(text,uuid,boolean,text) from public,anon,authenticated,service_role;
revoke all on function public.li_backend_hunt(text,text,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.li_backend_hunt(text,text,uuid,boolean,text) to service_role;

create or replace function public.li_research_ready(lead public.li_leads)
returns boolean language sql stable set search_path=pg_catalog as $$
  select coalesce(
    not (lead.data ? 'researched_at') or (
      lead.data->>'research_version'='profile-personalization-v1'
      and lead.data#>>'{profileResearch,status}'='verified'
      and lead.data#>>'{personalization,status}'='ready'
      and coalesce(lead.data->>'draft_error','')=''
      and nullif(btrim(lead.opener),'') is not null
      and lead.linkedin_url is not null
      and public.li_profile_url(lead.data#>>'{profileResearch,url}')=public.li_profile_url(lead.linkedin_url)
    ),false);
$$;

create or replace function public.li_guard_research()
returns trigger language plpgsql set search_path=pg_catalog as $$
declare lead public.li_leads; manual_reply boolean; protected_keys text[]:=array['researched_at','research_version','profileResearch','personalization','draft_error','generated_opener']; k text;
begin
  if tg_table_name='li_leads' then
    if current_user in ('anon','authenticated') then
      foreach k in array protected_keys loop
        if (tg_op='INSERT' and new.data ? k) or (tg_op='UPDATE' and (new.data->k) is distinct from (old.data->k)) then
          raise exception 'Research evidence is maintained by the Papayai server.' using errcode='42501';
        end if;
      end loop;
    end if;
    -- Existing sent history remains intact. Approval is the deliberate boundary.
    if new.opener_status='approved' and not public.li_research_ready(new) then
      raise exception 'Regenerate this automatic draft from a verified LinkedIn profile before approval.' using errcode='23514';
    end if;
  else
    select * into lead from public.li_leads where id=new.lead_id;
    if not found then return new; end if;
    manual_reply:=new.kind='message' and new.requested_by<>'' and new.payload->'manual_reply'='true'::jsonb and lead.stage='REPLIED';
    if new.kind in ('invite','message') and not coalesce(manual_reply,false) and not public.li_research_ready(lead)
      and (new.status='pending' or (tg_op='UPDATE' and new.dispatch_started_at is not null and old.dispatch_started_at is null)) then
      raise exception 'Automatic outreach requires verified profile research and a personalized draft.' using errcode='23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists li_leads_research_guard on public.li_leads;
create trigger li_leads_research_guard before insert or update on public.li_leads for each row execute function public.li_guard_research();
drop trigger if exists li_jobs_research_guard on public.li_jobs;
create trigger li_jobs_research_guard before insert or update on public.li_jobs for each row execute function public.li_guard_research();
revoke all on function public.li_guard_research() from public,anon,authenticated;
revoke all on function public.li_research_ready(public.li_leads) from public,anon;
grant execute on function public.li_research_ready(public.li_leads) to authenticated,service_role;
notify pgrst,'reload schema';
commit;
