\ir guard.sql
-- Expected RED: current repo shared allowlist is not a solo workspace policy.
-- Do not edit policies to make this assertion pass. No mutations are committed.
begin;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001","email":"test-a@example.invalid"}';
do $$ declare observed integer; begin
  if current_user <> 'authenticated' then raise exception 'Test must not run as admin'; end if;
  select count(*) into observed from public.klienti where id='synthetic-b-client';
  if observed <> 0 then
    raise exception 'RED: authenticated A sees % synthetic B rows; workspace isolation absent', observed;
  end if;
end $$;
rollback;
