begin;
-- One explicit user action approves the exact visible opener and puts that same
-- text in the helper's queue. Autopilot is neither enabled nor required.
create or replace function public.li_approve_message(lead_key text, expected_text text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare l public.li_leads; a public.li_accounts; j public.li_jobs; account_key text; job_key text; signature text;
begin
  if auth.uid() is null or public.je_nas() is not true then
    raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
  end if;
  select account into account_key from public.li_leads where id=lead_key;
  select * into a from public.li_accounts where id=account_key and owner_user_id=auth.uid() and active and not smazano for update;
  if not found then raise exception 'Only this sending account owner can approve delivery.' using errcode='42501'; end if;
  select * into l from public.li_leads where id=lead_key for update;
  if not found or l.smazano or l.account is distinct from a.id or l.stage<>'ACCEPTED'
    or l.profile_needs_review or l.reply_needs_review then
    raise exception 'Confirm the profile and wait for an accepted connection before queueing the first message.' using errcode='23514';
  end if;
  if l.linkedin_url !~ '^https://(www\.)?linkedin\.com/in/[^/?# ]+/?$' or l.linkedin_url is null
    or not public.li_research_ready(l) then
    raise exception 'Verified profile research is required before queueing this message.' using errcode='23514';
  end if;
  if expected_text is null or btrim(expected_text)='' or char_length(expected_text)>2000 or l.opener is distinct from expected_text
    or l.opener_status not in ('draft','approved') then
    raise exception 'The message changed. Reload it and approve the current text.' using errcode='40001';
  end if;
  signature:=btrim(coalesce(a.data->>'podpis',''));
  if signature='' or right(btrim(expected_text),char_length(signature)+1) is distinct from E'\n'||signature then
    raise exception 'The message must include the current sending account signature.' using errcode='23514';
  end if;
  if exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then
    raise exception 'Global stop is active. Resume sending before queueing a message.' using errcode='23514';
  end if;
  if exists(select 1 from public.li_jobs where lead_id=l.id and kind='message' and dispatch_outcome='uncertain') then
    raise exception 'Earlier delivery is uncertain. Check LinkedIn before another message.' using errcode='23514';
  end if;
  select * into j from public.li_jobs where lead_id=l.id and kind='message' and status in ('navrh','pending','running') for update;
  if found and j.smazano then raise exception 'A removed queue entry still needs cancellation in Sends.' using errcode='23514'; end if;
  if found and j.status in ('pending','running') then
    if j.account is distinct from l.account or j.payload->>'text' is distinct from expected_text
      or coalesce(j.payload->>'faze','msg1')<>'msg1' or j.payload->'manual_reply'='true'::jsonb then
      raise exception 'Another message is already queued. Review it in Sends.' using errcode='23514';
    end if;
    if j.status='pending' then
      update public.li_leads set opener_status='approved',data=data||jsonb_build_object('schvalil',jsonb_build_object('kdo',auth.uid(),'kdy',now())) where id=l.id;
      update public.li_jobs set requested_by=auth.uid()::text,payload=payload||jsonb_build_object('approved_by',auth.uid(),'approved_at',now()) where id=j.id;
    end if;
    return jsonb_build_object('job_id',j.id,'status',j.status,'already_queued',true);
  end if;
  update public.li_leads set opener_status='approved',data=data||jsonb_build_object('schvalil',jsonb_build_object('kdo',auth.uid(),'kdy',now())) where id=l.id;
  if j.id is not null then
    if j.account is distinct from l.account then raise exception 'Queue entry belongs to another sending account.' using errcode='23514'; end if;
    job_key:=j.id;
    update public.li_jobs set status='pending',requested_by=auth.uid()::text,
      payload=jsonb_build_object('text',expected_text,'faze','msg1','approved_by',auth.uid(),'approved_at',now()) where id=job_key;
  else
    job_key:='lj'||gen_random_uuid()::text;
    insert into public.li_jobs(id,account,kind,lead_id,status,requested_by,payload)
      values(job_key,l.account,'message',l.id,'pending',auth.uid()::text,
        jsonb_build_object('text',expected_text,'faze','msg1','approved_by',auth.uid(),'approved_at',now()));
  end if;
  return jsonb_build_object('job_id',job_key,'status','pending','already_queued',false);
end;
$$;
revoke all on function public.li_approve_message(text,text) from public,anon;
grant execute on function public.li_approve_message(text,text) to authenticated;
notify pgrst,'reload schema';
commit;
