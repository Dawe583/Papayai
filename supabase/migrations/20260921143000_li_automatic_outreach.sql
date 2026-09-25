begin;

create or replace function public.li_set_outreach_mode(account_key text, enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or not public.je_nas() then
    raise exception 'Workspace access is required.' using errcode='42501';
  end if;
  if account_key is null or account_key='' or not exists(
    select 1 from public.li_accounts
    where id=account_key and owner_user_id=owner_id and active and not smazano
    for update
  ) then
    raise exception 'Choose an active sending account owned by your user.' using errcode='42501';
  end if;

  insert into public.li_settings(key,value,note) values
    ('hunt_account',to_jsonb(account_key),'Selected account for recurring discovery.'),
    ('autopilot_hunt',to_jsonb(enabled),'Automatic company and profile research.'),
    ('autopilot_invite',to_jsonb(enabled),'Automatic connection invitations after verified research.'),
    ('autopilot_message','false'::jsonb,'Messages require a human approval; approval queues the exact text.'),
    ('autopilot_stop',case when enabled then 'false'::jsonb else coalesce((select value from public.li_settings where key='autopilot_stop'),'false'::jsonb) end,'Emergency stop for all delivery.')
  on conflict(key) do update set value=excluded.value;

  update public.li_accounts set autopilot=enabled where id=account_key and owner_user_id=owner_id;
  return jsonb_build_object('enabled',enabled,'account',account_key,'messages',false);
end;
$$;

revoke all on function public.li_set_outreach_mode(text,boolean) from public,anon;
grant execute on function public.li_set_outreach_mode(text,boolean) to authenticated;

notify pgrst,'reload schema';
commit;
