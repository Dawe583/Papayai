begin;
drop function if exists public.debug_auth_state();
drop function if exists public.debug_policies_dump();
notify pgrst, 'reload schema';
commit;
