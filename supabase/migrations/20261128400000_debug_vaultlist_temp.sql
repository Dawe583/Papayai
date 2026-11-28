begin;
create or replace function public.debug_vault_names()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_agg(name order by name) from vault.secrets;
$$;
revoke all on function public.debug_vault_names() from public,anon;
grant execute on function public.debug_vault_names() to service_role;
commit;
