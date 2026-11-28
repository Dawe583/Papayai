begin;
drop function if exists public.fio_debug_net_state();
notify pgrst, 'reload schema';
commit;
