-- D110 B1 doplnek - odstraneni Fio tokenu z vaultu. Dosud sel token jen prepsat;
-- UI odkazovalo na neexistujici serverove remove. Smazani je bezpecne: cron
-- papayai-fio-import bez FIO_TOKEN skonci no-op vetvi (config check v edge fn).
create or replace function public.fio_remove()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 delete from vault.secrets where name = 'papayai_fio_FIO_TOKEN';
 return public.fio_config_status();
end;
$$;
revoke all on function public.fio_remove() from public,anon;
grant execute on function public.fio_remove() to authenticated;
