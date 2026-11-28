begin;

-- fio_server_config: substring(name from 12) z 'papayai_fio_FIO_TOKEN' davalo
-- '_FIO_TOKEN' (prefix je 11 znaku + podtrzitko). Edge fn hleda 'FIO_TOKEN',
-- takze scheduler auth i token lookup nikdy nesedely. Spravne je from 13.
create or replace function public.fio_server_config()
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(substring(name from 13),decrypted_secret),'{}'::jsonb)
 from vault.decrypted_secrets where name in (
   'papayai_fio_FIO_TOKEN','papayai_fio_FIO_SCHEDULER_SECRET','papayai_fio_endpoint');
$$;
revoke all on function public.fio_server_config() from public,anon,authenticated;
grant execute on function public.fio_server_config() to service_role;

notify pgrst, 'reload schema';
commit;
