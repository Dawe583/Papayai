\ir guard.sql
-- Actual role boundaries on unchanged repo schema. Every DML is rolled back.
begin;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
do $$ begin
 if (select count(*) from public.klienti)<>0 then raise exception 'Anonymous private read'; end if;
exception when insufficient_privilege then
 -- Repository je_nas is INVOKER and povoleni revokes anon SELECT. A real
 -- permission error is a denial, not an empty-row promise or isolation bypass.
 raise notice 'Anon denied by existing ACL: je_nas cannot read povoleni';
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000003","email":"outsider@example.invalid"}';
do $$ begin if (select count(*) from public.klienti)<>0 then raise exception 'Outsider private read'; end if; end $$;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001","email":"test-a@example.invalid"}';
do $$ declare n int; begin
 update public.klienti set jmeno='A changed B' where id='synthetic-b-client'; get diagnostics n=row_count;
 if n<>1 then raise exception 'Baseline no longer reproduces shared write'; end if;
 raise notice 'SHARED WRITE: authenticated A updated one B-labelled synthetic record';
end $$;
reset role;
set local role service_role;
set local request.jwt.claims='{"role":"service_role"}';
do $$ begin
 if (select count(*) from public.klienti)<>1 then raise exception 'Service-role bypass fixture failed'; end if;
 raise notice 'BYPASSRLS: service_role reads private records without membership';
end $$;
rollback;
