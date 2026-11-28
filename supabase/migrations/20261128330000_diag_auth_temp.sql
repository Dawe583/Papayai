begin;
create or replace function public.debug_auth_state()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return jsonb_build_object(
  'uid', auth.uid(),
  'je_nas', public.je_nas(),
  'clen_force_rls', (select c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='workspace_clen'),
  'clen_owner', (select r.rolname from pg_class c join pg_authid r on r.oid=c.relowner join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='workspace_clen'),
  'accept_definer', (select p.prosecdef from pg_proc p where p.proname='workspace_accept_invite' limit 1),
  'accept_owner', (select r.rolname from pg_proc p join pg_authid r on r.oid=p.proowner where p.proname='workspace_accept_invite' limit 1),
  'postgres_bypassrls', (select rolbypassrls from pg_authid where rolname='postgres')
 );
end;
$$;
revoke all on function public.debug_auth_state() from public,anon;
grant execute on function public.debug_auth_state() to authenticated;
commit;
