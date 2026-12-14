begin;

-- Fio import odstranen na zadost uzivatele. Presne nazvy: '_' je v LIKE
-- wildcard, takze rozsahovy vzor by mohl smazat i jiny klic.
do $$
begin
  if exists(select 1 from cron.job where jobname='papayai-fio-import') then
    perform cron.unschedule('papayai-fio-import');
  end if;
end $$;

drop function if exists public.fio_import_now();
drop function if exists public.fio_tick();
drop function if exists public.fio_schedule(text);
drop function if exists public.fio_remove();
drop function if exists public.fio_configure(jsonb);
drop function if exists public.fio_config_status();
drop function if exists public.fio_server_config();
drop function if exists public.fio_debug_net_state();

delete from vault.secrets where name in (
  'papayai_fio_FIO_TOKEN',
  'papayai_fio_FIO_SCHEDULER_SECRET',
  'papayai_fio_FIO_WORKSPACE_ID',
  'papayai_fio_endpoint');

notify pgrst, 'reload schema';
commit;
