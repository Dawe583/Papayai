begin;
create or replace function public.debug_auth_state()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return jsonb_build_object(
  'uid', auth.uid(),
  'role', auth.role(),
  'je_nas', public.je_nas(),
  'je_clenem', public.je_clenem(),
  'je_ownerem', public.je_ownerem(),
  'member_rows', (select count(*) from public.workspace_members where user_id = auth.uid())
 );
end;
$$;
revoke all on function public.debug_auth_state() from public,anon;
grant execute on function public.debug_auth_state() to authenticated;
commit;
