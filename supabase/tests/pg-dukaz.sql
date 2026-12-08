-- DUKAZ SKUTECNYM POSTGRESEM. Tohle neni textova kontrola migrace: je to
-- spustena databaze, skutecne plpgsql, skutecny RLS a skutecne granty.
-- Bezi na HOLÉM PostgreSQL 17 s shimem Supabase platformy (/tmp/pg-shim.sql),
-- ktery NESE neni soucasti repa a nesmi se tak prezentovat.
\set ON_ERROR_STOP on
\pset pager off

create or replace function t(name text, ok boolean, detail text default '') returns void
language plpgsql as $$
begin
  if ok then raise notice 'PASS  % %', name, detail;
  else raise exception 'FAIL  % %', name, detail; end if;
end $$;
create or replace function u(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.uid', uid, false); perform set_config('request.jwt', '{"email":"'||email||'"}', false); end $$;

-- fixtures
insert into auth.users values
  ('11111111-1111-4111-8111-111111111111','a@example.test'),
  ('22222222-2222-4222-8222-222222222222','b@example.test'),
  ('33333333-3333-4333-8333-333333333333','c@example.test')
on conflict do nothing;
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
insert into public.li_settings(key,value,note) values
  ('autopilot_hunt','true'::jsonb,'test'),('hunt_account','"ucet-a"'::jsonb,'test') on conflict do nothing;
-- Kdo MUZE PSAT do li_search_usage, zmereno PRED blanket grantem
-- na radku niz. Po nem by uz nikdo nevidel, kdo psal pred nim.
create temp table opravneni_pred_blanketem(role_name text, insert_ok boolean, update_ok boolean, delete_ok boolean);
insert into opravneni_pred_blanketem
select r, has_table_privilege(r,'public.li_search_usage','insert'),
       has_table_privilege(r,'public.li_search_usage','update'),
       has_table_privilege(r,'public.li_search_usage','delete')
  from unnest(array['anon','authenticated','service_role']) as r;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant usage,select on all sequences in schema public to authenticated;

-- 1. PRIPRAVNOST A STAV
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false);
set role authenticated;
select u('11111111-1111-4111-8111-111111111111','a@example.test');
select t('povoleni projde pres auth.jwt email', public.je_nas() is true, 'je_nas=' || public.je_nas()::text);
select t('stav Lovu ma radek jen pro nastaveny ucet',
  (select count(*) from public.li_hunt_state) = 1, 'radku=' || (select count(*) from public.li_hunt_state)::text);
select t('nastaveny ucet ma lov povoleny, ostatni ne',
  (select hunt_enabled from public.li_hunt_state where account='ucet-a') is true
  and (select count(*) from public.li_hunt_state where account in ('ucet-b','ucet-c')) = 0,
  'A=' || coalesce((select hunt_enabled from public.li_hunt_state where account='ucet-a')::text,'null'));

-- 2. REZERVACE JE NA UCET, NE NA FIRME
-- Rezervace nejde pres li_claim_hunt, protoze ta nema execute pro nikoho
-- (anon f, authenticated f, service_role f) a vede jen skrzi
-- li_backend_hunt, ktery ma jen service_role. Overeno na skutecnem
-- serveru, ne odhadnuto.
select t('li_claim_hunt nema execute pro nikoho, rezervace jde jen skrzi backend',
  not has_function_privilege('anon','public.li_claim_hunt(text)','execute')
  and not has_function_privilege('authenticated','public.li_claim_hunt(text)','execute')
  and not has_function_privilege('service_role','public.li_claim_hunt(text)','execute'), 'anon/authenticated/service_role = false/false/false');
select t('li_backend_hunt ma execute jen pro service_role',
  has_function_privilege('service_role','public.li_backend_hunt(text,text,uuid,boolean,text)','execute')
  and not has_function_privilege('anon','public.li_backend_hunt(text,text,uuid,boolean,text)','execute')
  and not has_function_privilege('authenticated','public.li_backend_hunt(text,text,uuid,boolean,text)','execute'), 'service_role ano, anon/authenticated ne');
reset role; set role service_role;
select t('ucet bez povoleni Lovu si nezazene, i kdyz jde o vlastni ucet',
  (public.li_backend_hunt('claim','ucet-b') ->> 'run_token') is null, 'B hunt_enabled=false');
reset role; select u('22222222-2222-4222-8222-222222222222','b@example.test'); set role authenticated;
select public.li_set_outreach_mode('ucet-b', true);
select t('zapnuti vlastniho Lovu zapise jeho radek a jeho znamenk o rozhodnuti',
  (select hunt_enabled from public.li_hunt_state where account='ucet-b') is true
  and (select hunt_decided from public.li_hunt_state where account='ucet-b') is true,
  'enabled=' || (select hunt_enabled from public.li_hunt_state where account='ucet-b')::text);
select t('zapnuti jednoho uctu nesahne na stav druheho',
  (select run_token from public.li_hunt_state where account='ucet-a') is null
  and (select count(*) from public.li_hunt_state) = 2,
  'radku=' || (select count(*) from public.li_hunt_state)::text);
reset role; set role service_role;
select t('zazene vraci token jen vlastnimu uctu, stav jineho zustava prazdny',
  (public.li_backend_hunt('claim','ucet-b') ->> 'run_token') is not null
  and (select run_token from public.li_hunt_state where account='ucet-a') is null, 'B token ziskan, A token null');
select public.li_backend_hunt('finish','ucet-b',(select run_token from public.li_hunt_state where account='ucet-b'),true,'test') as hotovo;
select t('ukonceni vlastniho behu zaznamena uspech jen uctu, ktery bezel',
  (select last_success_at is not null from public.li_hunt_state where account='ucet-b')
  and (select run_number from public.li_hunt_state where account='ucet-b') = 1
  and (select run_number from public.li_hunt_state where account='ucet-a') = 7,
  'B run_number=' || (select run_number from public.li_hunt_state where account='ucet-b')::text
  || ', A run_number=' || (select run_number from public.li_hunt_state where account='ucet-a')::text);

-- 3. OPAKOVANI MIGRACE NESMI ZAPNOUT TO, CO VLASTNIK VYPNUL
reset role; select u('22222222-2222-4222-8222-222222222222','b@example.test'); set role authenticated;
select public.li_set_outreach_mode('ucet-b', false);
select t('vypnuti Lovu necha radek na ucet, jen vypnuty a s rozhodnutim',
  (select hunt_enabled from public.li_hunt_state where account='ucet-b') is false
  and (select hunt_decided from public.li_hunt_state where account='ucet-b') is true
  and (select count(*) from public.li_hunt_state where account='ucet-b') = 1,
  'enabled=false, decided=true');
reset role;
-- Spousti se SAMOTNA migrace, ne jeji kopie. Kopie se rozejdou s tim, co
-- je v repu, a brana by pak kontrolovala neco jineho, nez nasazuje clovek.
\ir ../migrations/20260926190000_li_hunt_po_uctatech.sql
select t('po opakovani migrace zustava vypnuty, kdo ho vypnul',
  (select hunt_enabled from public.li_hunt_state where account='ucet-b') is false, 'B enabled=false');
select t('po opakovani migrace si ucet, ktery bezel, nic neztrati',
  (select hunt_enabled from public.li_hunt_state where account='ucet-a') is true
  and (select run_number from public.li_hunt_state where account='ucet-a') = 7
  and (select status from public.li_hunt_state where account='ucet-a') = 'done',
  'A enabled=true run=7 status=done');
select t('po opakovani migrace nevznikne radek tam, kde ho nebylo',
  (select count(*) from public.li_hunt_state) = 2,
  'radku=' || (select count(*) from public.li_hunt_state)::text
  || ' (C bez sveho uctu: ' || (select count(*) from public.li_hunt_state where account='ucet-c')::text || ')');
reset role; set role service_role;
select t('po opakovani zustava vypnuty ucet nepustitelný i pro backend',
  (public.li_backend_hunt('claim','ucet-b') ->> 'run_token') is null, 'claim B po vypnuti = null');
reset role;

-- 4. LEAD NA ZAKAZKU
reset role; select u('11111111-1111-4111-8111-111111111111','a@example.test'); set role authenticated;
select (select public.li_lead_to_job('lead-a','klic-1')->>'zakazka_id') as zakazka \gset
select t('RPC zalozi zakazku a vrati jeji id', :'zakazka' is not null, 'id=' || :'zakazka');
select t('cislo zakazky jde precist stejne, jako to dela preview/data.js:5784',
  (select cislo from public.zakazky where id=:'zakazka') ~ '^[0-9]+$',
  'cislo=' || (select cislo from public.zakazky where id=:'zakazka'));
select t('stejny klic vraci stejnou zakazku a nestvori druhou',
  (select public.li_lead_to_job('lead-a','klic-1')->>'zakazka_id') = :'zakazka'
  and (select public.li_lead_to_job('lead-a','klic-1')->>'already')::text = 'true',
  'already=true');
select t('jiny klic u stejneho leadu taky nestvori druhou zakazku',
  (select public.li_lead_to_job('lead-a','klic-2')->>'zakazka_id') = :'zakazka'
  and (select count(*) from public.zakazky) = 1,
  'zakazek=' || (select count(*) from public.zakazky)::text);
select t('vazba existuje a nese klic poctatosti',
  (select count(*) from public.zakazky_leady where lead_id='lead-a' and zakazka_id=:'zakazka') = 1,
  'vazeb=' || (select count(*) from public.zakazky_leady)::text);
do $$ begin
  begin
    perform public.li_lead_to_job('lead-a', null);
    raise exception 'FAIL  prazdny klic prosel';
  exception when sqlstate '22023' then raise notice 'PASS  prazdny klic odmitnut (22023)';
  end;
end $$;
reset role; select u('22222222-2222-4222-8222-222222222222','b@example.test'); set role authenticated;
do $$ begin
  begin
    perform public.li_lead_to_job('lead-a','klic-3');
    raise exception 'FAIL  cizi lead prosel';
  exception when sqlstate '42501' then raise notice 'PASS  cizi lead odmitnut (42501)';
  end;
end $$;
reset role; set role service_role;
-- Poctuje se jako service_role schvalne: cizi volajici ma na zakazky RLS a
-- vidl by nulu, coz by vypadalo jako vymazani, ne jako izolace.
select t('cizi volajici nezalozil zadnou zakazku, ale vidi jen vlastni slipec',
  (select count(*) from public.zakazky) = 1
  and (select count(*) from public.zakazky where owner_user_id = '11111111-1111-4111-8111-111111111111') = 1,
  'zakazek celkem=' || (select count(*) from public.zakazky)::text);
reset role; select set_config('request.uid','',false); set role anon;
do $$ begin
  begin
    perform public.li_lead_to_job('lead-a','klic-4');
    raise exception 'FAIL  anon prosel';
  exception when insufficient_privilege then raise notice 'PASS  anon ma funkci zablokovanou';
  end;
end $$;
reset role;
-- 5. ODSTRANENI LEADU SBERE VAZBU, NE ZAKAZKU
delete from public.li_leads where id='lead-a';
select t('smazani leadu ukonci vazbu a nechava zakazku',
  (select count(*) from public.zakazky_leady where lead_id='lead-a') = 0
  and (select count(*) from public.zakazky) = 1,
  'vazeb=' || (select count(*) from public.zakazky_leady)::text || ' zakazek=' || (select count(*) from public.zakazky)::text);

-- 6. MESICNI STROP KREDITU ZA VYHLEDAVANI (20260927020000)
--
-- Tohle neni text migrace, je to spustena databaze. Limit si bere
-- z li_settings.linkedin_search_monthly, pocita spotrebu za mesic
-- pro dany ucet i sdilene radky bez uctu, a kdyz je prekrocen,
-- odmitne PRED insertem.
reset role;
insert into public.li_settings(key,value,note) values ('linkedin_search_monthly','250'::jsonb,'dukaz')
  on conflict (key) do update set value=excluded.value;
delete from public.li_search_usage;

-- Prohlizec nesmi do tabulky, ktera resi penize. `service_role` si vklad
-- nechava zamerne, protoze nasazena edge funkce je stale o tyden a vola
-- vloz primo; revok by ji zlomil uprostred behu. Viz komentar v migraci
-- 20260927020000.
select t('po migraci nema prohlizec prime vklady do li_search_usage',
  not exists (select 1 from opravneni_pred_blanketem
               where role_name in ('anon','authenticated') and (insert_ok or update_ok or delete_ok)),
  'mereno pred blanket grantem: ' || (select string_agg(role_name||'='||insert_ok::text,', ' order by role_name) from opravneni_pred_blanketem));
select t('zapis spotreby ma execute jen pro service_role',
  has_function_privilege('service_role','public.li_record_search_usage(text,text,text,integer)','execute')
  and not has_function_privilege('anon','public.li_record_search_usage(text,text,text,integer)','execute')
  and not has_function_privilege('authenticated','public.li_record_search_usage(text,text,text,integer)','execute'),
  'service_role ano, anon ne, authenticated ne');
select t('zbytek pro UI ma authenticated, anon ne',
  has_function_privilege('authenticated','public.li_remaining_search_budget(text,text)','execute')
  and not has_function_privilege('anon','public.li_remaining_search_budget(text,text)','execute'),
  'authenticated ano, anon ne');
select t('limit se cte z li_settings, ne z kodu',
  public.li_search_credit_limit() = 250, 'limit=' || public.li_search_credit_limit()::text);

set role service_role;
select (select public.li_record_search_usage('ucet-a','serper','2026-09',100))::text as zbyva1 \gset
select t('spotreba pod limitem projde a vrati zbytek',
  :'zbyva1' = '150' and (select count(*) from public.li_search_usage) = 1,
  'slo 100 z 250, zbyva ' || :'zbyva1');
select (select public.li_record_search_usage('ucet-a','places','2026-09',100))::text as zbyva2 \gset
select t('oba placene zdroje se scitaji dohromady, ne zvlast',
  :'zbyva2' = '50' and public.li_remaining_search_budget('ucet-a','2026-09') = 50,
  'serper 100 + places 100, zbyva ' || :'zbyva2');
do $$ begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',51);
    raise exception 'FAIL  strop neodmitl';
  exception when check_violation then raise notice 'PASS  strop odmitl (23514)';
 end;
end $$;
select t('odmitnuty pocet se do tabulky nedostal',
  (select coalesce(sum(credits),0) from public.li_search_usage) = 200
  and (select count(*) from public.li_search_usage) = 2,
  'v tabulce 200 kreditu, ne 251');
-- Kazdy zapis je vlastni prikaz: v jednom `select t(...)` by
-- planner mohl spocitat detail pred tim, nez podminku, a vysledek
-- by byl nevim jaky.
select (select public.li_record_search_usage('ucet-b','serper','2026-09',100))::text as zb1 \gset
select (select public.li_record_search_usage('ucet-b','places','2026-09',100))::text as zb2 \gset
select (select public.li_record_search_usage('ucet-b','places','2026-09',50))::text as zb3 \gset
select t('cizi ucet ma vlastni rozpoct a uctu A se netyka',
  :'zb1' = '150' and :'zb2' = '50' and :'zb3' = '0'
  and public.li_remaining_search_budget('ucet-a','2026-09') = 50
  and public.li_remaining_search_budget('ucet-b','2026-09') = 0,
  'B zapsal 100+100+50, A porad ma 50');
select t('prazdny ucet bez sdilenych radku ma cely strop',
  public.li_remaining_search_budget('ucet-c','2026-09') = 250, 'C ma 250');
do $$ begin
  begin
    perform public.li_record_search_usage(null,'serper','2026-09',1);
    raise exception 'FAIL  zapis bezu uctu si vytvoril vlastni strop';
  exception when check_violation then raise notice 'PASS  zapis bezu uctu bere cely mesicni soucet (450 z 450 s B)';
 end;
end $$;
select t('ani radek bezu uctu se do tabulky nedostal',
  (select count(*) from public.li_search_usage) = 5
  and (select count(*) from public.li_search_usage where account is null) = 0,
  'radku celkem 5 (2 u A, 3 u B), z toho bez uctu 0');
reset role;
do $$ declare chybovy_kod text; begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-13',1);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('spatny mesic ma kod 22023, ne 23514 z CHECKu', chybovy_kod = '22023', 'kod=' || coalesce(chybovy_kod,'zadny'));
  chybovy_kod := null;
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',101);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('vice nez 100 kreditu na radek ma kod 22023 a neproselo', chybovy_kod = '22023', 'kod=' || coalesce(chybovy_kod,'zadny'));
  chybovy_kod := null;
  begin
    perform public.li_record_search_usage('ucet-a','neexistujici','2026-09',1);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('neznamy zdroj ma kod 22023 a neproselo', chybovy_kod = '22023', 'kod=' || coalesce(chybovy_kod,'zadny'));
end $$;

-- Cislo stropu neni v kodu: po zmene nastaveni se chova jinak.
update public.li_settings set value='205'::jsonb where key='linkedin_search_monthly';
select t('po zmene li_settings se limit i zbytek zmeni',
  public.li_search_credit_limit() = 205
  and public.li_remaining_search_budget('ucet-a','2026-09') = 5,
  'limit 205, uctu A zbyva 5');
set role service_role;
do $$ begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',6);
    raise exception 'FAIL  novy limit se neporovnal';
  exception when check_violation then raise notice 'PASS  po zmene limitu 6 kreditu neproslo';
 end;
end $$;
select (select public.li_record_search_usage('ucet-a','serper','2026-09',5))::text as zbyva3 \gset
select t('presne pod novym limitem projde a zbytek neni zaporny',
  :'zbyva3' = '0', 'zbyva ' || :'zbyva3');
reset role;
update public.li_settings set value='"neni cislo"'::jsonb where key='linkedin_search_monthly';
select t('klic, ktery neni cislo, pada na vychozich 250 a zbytek se prepocital',
  public.li_search_credit_limit() = 250
  and public.li_remaining_search_budget('ucet-a','2026-09') = 45,
  'limit 250, uctu A zbyva 45');
set role service_role;
do $$ begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',46);
    raise exception 'FAIL  vychozich 250 se neporovnalo';
  exception when check_violation then raise notice 'PASS  pod vychozimi 250 dalsich 46 kreditu neproslo';
 end;
end $$;
select (select public.li_record_search_usage('ucet-a','serper','2026-09',45))::text as zbyva4 \gset
select t('pod vychozimi 250 projde az po nulu, ne pres nulu',
  :'zbyva4' = '0', 'zbyva ' || :'zbyva4');
reset role;
set role anon;
do $$ begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',1);
    raise exception 'FAIL  anon zapisal spotrebu';
  exception when insufficient_privilege then raise notice 'PASS  anon zapis spotreby nezvola';
 end;
end $$;
set role authenticated; select u('11111111-1111-4111-8111-111111111111','a@example.test');
do $$ begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-09',1);
    raise exception 'FAIL  prihlaseny zapisal spotrebu';
  exception when insufficient_privilege then raise notice 'PASS  prihlaseny zapis spotreby nezvola';
 end;
end $$;
select t('prihlaseny si zbytek precist muze, to je jedine co ziskal',
  public.li_remaining_search_budget('ucet-a','2026-09') = 0, 'zbyva 0');
reset role;
\echo '--- KONEC: skutecny PostgreSQL, ne text ---'
