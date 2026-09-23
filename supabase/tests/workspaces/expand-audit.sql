\ir guard.sql
-- Local transaction rolls back EVERY proposed schema and fixture change.
-- Passing means non-destructive expansion, not tenant isolation readiness.
begin;
create temporary table before_expand(name text primary key, n bigint, checksum text);
do $$ declare t text; n bigint; digest text; begin
 for t in select tablename from pg_tables where schemaname='public' loop
   execute format('select count(*),md5(coalesce(string_agg(to_jsonb(r)::text,chr(10) order by to_jsonb(r)::text),%L)) from public.%I r','',t) into n,digest;
   insert into before_expand values(t,n,digest);
 end loop;
end $$;
\ir proposed-expand.sql
-- Native PG17 evidence: fast constant defaults are stored in attmissingval.
-- ALTER TABLE still takes ACCESS EXCLUSIVE locks until this transaction ends.
do $$ declare n int; begin
 select count(*) into n from pg_attribute a join pg_class c on c.oid=a.attrelid
 join pg_namespace ns on ns.oid=c.relnamespace
 where ns.nspname='public' and a.attname='workspace_id' and a.atthasmissing;
 if n<>35 then raise exception 'Expected 35 metadata-backed constant defaults, got %',n; end if;
 if not exists(select 1 from pg_locks where pid=pg_backend_pid() and mode='AccessExclusiveLock' and granted and relation='public.firma'::regclass) then
  raise exception 'Expected explicit DDL lock evidence'; end if;
 raise notice 'PG17 fast-default metadata on 35 tables; ACCESS EXCLUSIVE lock held until rollback';
end $$;
-- Byte-equivalent canonical JSON of all original columns, with counts.
do $$ declare r record; n bigint; digest text; unowned bigint; begin
 for r in select * from before_expand loop
   execute format('select count(*),md5(coalesce(string_agg((to_jsonb(r)-%L)::text,chr(10) order by (to_jsonb(r)-%L)::text),%L)) from public.%I r','workspace_id','workspace_id','',r.name) into n,digest;
   if n<>r.n or digest<>r.checksum then raise exception 'Changed original rows in %',r.name; end if;
 end loop;
 for r in select name from before_expand where name not in ('profily','povoleni') loop
   execute format('select count(*) from public.%I where workspace_id is distinct from %L::uuid',r.name,'11111111-1111-4111-8111-111111111111') into unowned;
   if unowned<>0 then raise exception 'Unknown owner in %',r.name; end if;
 end loop;
 if (select count(*) from before_expand)<>37 then raise exception 'Repo inventory changed: review table list'; end if;
end $$;
-- New solo metadata is not provisioning activation; no private data is copied.
insert into public.workspaces(id,kind) values('22222222-2222-4222-8222-222222222222','solo');
insert into public.workspace_memberships(workspace_id,user_id,role)
 values('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000003','owner');
-- Demonstrate real singleton blockers, catching only the specific PK error.
do $$ begin
 begin
  insert into public.firma(id,workspace_id) values(1,'22222222-2222-4222-8222-222222222222');
  raise exception 'Unexpected: global firma PK no longer blocks solo';
 exception when unique_violation then raise notice 'BLOCKED: firma1 still has global PK'; end;
 insert into public.seodata(id,workspace_id) values('hlavni','11111111-1111-4111-8111-111111111111') on conflict do nothing;
 begin
  insert into public.seodata(id,workspace_id) values('hlavni','22222222-2222-4222-8222-222222222222');
  raise exception 'Unexpected: global seodata PK no longer blocks solo';
 exception when unique_violation then raise notice 'BLOCKED: seodatahlavni still has global PK'; end;
end $$;
-- Cross-tenant FK validation is actual PG17 execution, not a string assertion.
insert into public.klienti(id,workspace_id) values('solo-client','22222222-2222-4222-8222-222222222222');
do $$ begin
 begin
  insert into public.zakazky(id,klient,workspace_id) values('wrong-workspace','solo-client','11111111-1111-4111-8111-111111111111');
  raise exception 'Cross-workspace reference was accepted';
 exception when foreign_key_violation then raise notice 'Composite FK rejects cross-workspace reference'; end;
end $$;
insert into public.zakazky(id,klient,workspace_id) values('solo-job','solo-client','22222222-2222-4222-8222-222222222222');
delete from public.klienti where id='solo-client';
do $$ begin
 if not exists(select 1 from public.zakazky where id='solo-job' and klient is null and workspace_id='22222222-2222-4222-8222-222222222222') then
  raise exception 'SET NULL must retain workspace'; end if;
end $$;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001","email":"test-a@example.invalid"}';
do $$ begin
 if (select count(*) from public.workspace_memberships)<>1 then raise exception 'Membership self RLS failed'; end if;
 if public.app_capabilities()->>'ready'<>'false' then raise exception 'Expand must never activate'; end if;
 if (select count(*) from public.klienti where id='synthetic-b-client')<>1 then raise exception 'Unexpected baseline policy change'; end if;
 raise notice 'STILL NOT ISOLATED: legacy A reads synthetic B. No policy was weakened or silently replaced.';
 begin
  insert into public.workspace_memberships values('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000001','owner');
  raise exception 'Authenticated user self-enrolled';
 exception when insufficient_privilege then raise notice 'Direct self-enrollment denied'; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000002","email":"test-b@example.invalid"}';
select public.smaz_ucet();
reset role;
do $$ begin
 if exists(select 1 from auth.users where id='00000000-0000-4000-8000-000000000002')
 or exists(select 1 from public.workspace_memberships where user_id='00000000-0000-4000-8000-000000000002')
 or not exists(select 1 from auth.users where id='00000000-0000-4000-8000-000000000001')
 or not exists(select 1 from public.workspaces where id='11111111-1111-4111-8111-111111111111')
 or not exists(select 1 from public.klienti where id='synthetic-b-client') then
  raise exception 'Legacy member deletion damaged shared workspace or left membership'; end if;
 raise notice 'Legacy member deletion preserves shared data and other member';
end $$;
rollback;
-- Executed after rollback: no proposed objects or workspace columns remain.
do $$ begin
 if to_regclass('public.workspaces') is not null or exists(select 1 from information_schema.columns where table_schema='public' and column_name='workspace_id') then
  raise exception 'Expand audit escaped rollback'; end if;
end $$;
