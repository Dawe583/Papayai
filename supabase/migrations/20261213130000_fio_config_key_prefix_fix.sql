begin;

-- 20261213120000 obnovila substring(name from 12), coz pro prefix
-- 'papayai_fio_' (12 znaku) vraci '_FIO_TOKEN'. Edge fn ale cte 'FIO_TOKEN',
-- takze by import zustal potichu vypnuty. Spravne je from 13; seznam navic
-- obsahuje cilovy workspace, ktery import potrebuje.
create or replace function public.fio_server_config()
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(substring(name from 13),decrypted_secret),'{}'::jsonb)
 from vault.decrypted_secrets where name in (
   'papayai_fio_FIO_TOKEN','papayai_fio_FIO_SCHEDULER_SECRET',
   'papayai_fio_FIO_WORKSPACE_ID','papayai_fio_endpoint');
$$;
revoke all on function public.fio_server_config() from public,anon,authenticated;
grant execute on function public.fio_server_config() to service_role;

notify pgrst, 'reload schema';
commit;
