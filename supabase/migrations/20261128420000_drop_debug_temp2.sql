begin;
drop function if exists public.debug_cron_state();
drop function if exists public.debug_vault_names();
drop function if exists public.debug_net_recent();
notify pgrst, 'reload schema';
commit;
