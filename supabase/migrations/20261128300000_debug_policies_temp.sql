begin;
create or replace function public.debug_policies_dump()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return jsonb_build_object(
  'zakazky_policies', (select jsonb_agg(jsonb_build_object('name',p.polname,'cmd',p.polcmd,'qual',p.polqual::text,'check',p.polwithcheck::text))
    from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='zakazky'),
  'je_nas_def', (select pg_get_functiondef(oid) from pg_proc where proname='je_nas' limit 1),
  'je_nas_owner', (select r.rolname from pg_proc p join pg_authid r on r.oid=p.proowner where p.proname='je_nas' limit 1)
 );
end;
$$;
revoke all on function public.debug_policies_dump() from public,anon;
grant execute on function public.debug_policies_dump() to authenticated;
commit;
