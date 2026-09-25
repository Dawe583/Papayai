begin;

-- NVIDIA's trial endpoint can queue longer than the 150 second wall-clock limit
-- of a free Edge Function. pg_net owns the long HTTP wait; the Edge Function
-- only enqueues or collects the response and keeps all validation in JavaScript.
create or replace function public.li_nvidia_exchange(request_body jsonb, request_id bigint default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  key_value text;
  queued_id bigint;
  result net._http_response;
begin
  if request_id is null then
    if request_body is null or jsonb_typeof(request_body)<>'object'
      or request_body->>'model'<>'z-ai/glm-5.3-flash'
      or request_body->>'reasoning_effort'<>'low'
      or jsonb_typeof(request_body->'messages')<>'array'
      or jsonb_array_length(request_body->'messages') not between 2 and 3
      or octet_length(request_body::text)>65536
    then raise exception 'Invalid model request.'; end if;
    select decrypted_secret into key_value from vault.decrypted_secrets
      where name='papayai_li_PAPAYAI_NVIDIA_KEY';
    if key_value is null then raise exception 'NVIDIA backend key is missing.'; end if;
    select net.http_post(
      url:='https://integrate.api.nvidia.com/v1/chat/completions',
      headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||key_value),
      body:=request_body||jsonb_build_object('stream',false),
      timeout_milliseconds:=300000
    ) into queued_id;
    return jsonb_build_object('status','pending','request_id',queued_id);
  end if;

  select * into result from net._http_response where id=request_id order by created desc limit 1;
  if not found then
    if exists(select 1 from net.http_request_queue where id=request_id) then
      return jsonb_build_object('status','pending','request_id',request_id);
    end if;
    return jsonb_build_object('status','failed','error','Model queue response expired or was unavailable.');
  end if;
  delete from net._http_response where id=request_id;
  if result.timed_out or result.error_msg is not null or result.status_code<>200 then
    return jsonb_build_object('status','failed','error','NVIDIA model request failed in the backend queue.');
  end if;
  begin
    return jsonb_build_object('status','done','response',result.content::jsonb);
  exception when others then
    return jsonb_build_object('status','failed','error','NVIDIA returned an invalid backend response.');
  end;
end;
$$;
revoke all on function public.li_nvidia_exchange(jsonb,bigint) from public,anon,authenticated;
grant execute on function public.li_nvidia_exchange(jsonb,bigint) to service_role;

-- A queued analysis is unfinished work, so the scheduler may bypass the normal
-- daily discovery cadence until the model response is collected.
create or replace function public.li_claim_hunt(account_key text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state; token uuid; hours integer := 168; config jsonb; pending_model boolean;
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
  select exists(select 1 from public.li_leads where account=account_key and stage='NEW' and opener_status='draft'
    and not smazano and data#>>'{profileResearch,status}'='pending'
    and (data#>>'{profileResearch,analysis_request_id}')~'^[0-9]+$') into pending_model;
  select * into h from public.li_hunt_state where id for update;
  if h.lease_expires_at>now() or
    (h.last_success_at>now()-make_interval(hours=>hours) and not coalesce(h.requested_at>h.last_started_at,false) and not pending_model) or
    (h.status='failed' and h.last_finished_at>now()-interval '15 minutes' and not coalesce(h.requested_at>h.last_finished_at,false)) then return null; end if;
  token:=gen_random_uuid();
  update public.li_hunt_state set account=account_key,run_token=token,lease_expires_at=now()+interval '1 hour',
    last_started_at=now(),last_finished_at=null,status='running',detail='',run_number=run_number+1 where id;
  return token;
end;
$$;
revoke all on function public.li_claim_hunt(text) from public,anon,authenticated,service_role;

notify pgrst,'reload schema';
commit;
