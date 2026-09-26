-- Data odpovídající běžícímu stavu, jaký je v Supabase před nasazením
-- dvou nových migrací: tři účty se třemi vlastníky, tři cíle, dvě firmy,
-- dva leadi, a nastavení Lovu, který právě běžel. Záměrně BEZ obou nových
-- migrací, protože pořadí v repu je: staré migrace -> data -> dvě nové.
insert into auth.users values
  ('11111111-1111-4111-8111-111111111111','a@example.test'),
  ('22222222-2222-4222-8222-222222222222','b@example.test'),
  ('33333333-3333-4333-8333-333333333333','c@example.test') on conflict do nothing;
insert into public.povoleni(mail,clovek) values ('a@example.test','A'),('b@example.test','B'),('c@example.test','C') on conflict do nothing;
insert into public.li_accounts(id,label,active,owner_user_id) values
  ('ucet-a','A',true,'11111111-1111-4111-8111-111111111111'),
  ('ucet-b','B',true,'22222222-2222-4222-8222-222222222222'),
  ('ucet-c','C',true,'33333333-3333-4333-8333-333333333333') on conflict do nothing;
insert into public.li_targets(id,label,active,owner_user_id) values
  ('cil-a','A',true,'11111111-1111-4111-8111-111111111111'),
  ('cil-b','B',true,'22222222-2222-4222-8222-222222222222'),
  ('cil-c','C',true,'33333333-3333-4333-8333-333333333333') on conflict do nothing;
insert into public.li_companies(id,name,name_norm,target) values
  ('firma-a','Firma A','firma-a','cil-a'),('firma-b','Firma B','firma-b','cil-b') on conflict do nothing;
insert into public.li_leads(id,company_id,full_name,account,stage) values
  ('lead-a','firma-a','Jan A','ucet-a','NEW'),('lead-b','firma-b','Jan B','ucet-b','NEW') on conflict do nothing;
insert into public.li_settings(key,value,note) values ('hunt_account','"ucet-a"'::jsonb,'nastaveno skriptem') on conflict (key) do update set value=excluded.value;
insert into public.li_settings(key,value,note) values ('autopilot_hunt','true'::jsonb,'nastaveno skriptem') on conflict (key) do update set value=excluded.value;
-- Bezi predchozi lov skoncil uspesne a ma sedm behu, takze se po presunu na
-- ucet nesmi ztratit ani jedno cislo, ani cas, ani stav.
update public.li_hunt_state set last_started_at = now() - interval '2 days',
  last_success_at = now() - interval '1 day', status='done', run_number=7;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant usage,select on all sequences in schema public to authenticated;
-- Tabulky vznikly az po grantech, takze prava pro backend se daji az tady.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant usage on schema public,auth,vault,net,cron to service_role;
