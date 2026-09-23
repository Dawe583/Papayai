\ir guard.sql
-- Synthetic only. Existing product intentionally shares allowlisted records.
-- A/B labels describe the desired future solo boundary, not existing ownership.
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','test-a@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','test-b@example.invalid'),
 ('00000000-0000-4000-8000-000000000003','outsider@example.invalid');
insert into public.povoleni(mail,clovek) values
 ('test-a@example.invalid','a'),('test-b@example.invalid','b');
insert into public.klienti(id,jmeno) values ('synthetic-b-client','Synthetic B private record');
