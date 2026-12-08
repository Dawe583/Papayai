-- Izolovane mesice po ostatnich dukazech; zde meri skutecny PostgreSQL.
reset role;
update public.li_settings set value='100'::jsonb where key='linkedin_search_monthly';
set role service_role;
insert into public.li_search_usage(account,source,month,credits)
values ('ucet-a','serper','2026-10',60);
select t('stary Edge muze vlozit primy zapis pod stropem',
  (select sum(credits) from public.li_search_usage where month='2026-10') = 60);
do $$ declare chybovy_kod text; begin
  begin
    update public.li_search_usage set credits=100 where month='2026-10';
  exception when others then chybovy_kod := sqlstate; end;
  perform t('uprava kreditu se take meri proti stropu', chybovy_kod is null
    and (select sum(credits) from public.li_search_usage where month='2026-10') = 100);
  chybovy_kod := null;
  begin
    update public.li_search_usage set credits=101 where month='2026-10';
  exception when others then chybovy_kod := sqlstate; end;
  perform t('uprava nad strop je odmitnuta', chybovy_kod = '23514'
    and (select sum(credits) from public.li_search_usage where month='2026-10') = 100);
  update public.li_search_usage set credits=60 where month='2026-10';
end $$;
do $$ declare chybovy_kod text; begin
  begin
    insert into public.li_search_usage(account,source,month,credits)
    values ('ucet-a','serper','2026-10',41);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('primy zapis nad stropem je odmitnut', chybovy_kod = '23514'
    and (select sum(credits) from public.li_search_usage where month='2026-10') = 60);
end $$;
select t('RPC doplni presne zbytek stropu',
  public.li_record_search_usage('ucet-a','places','2026-10',40) = 0);
do $$ declare chybovy_kod text; begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-10',1);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('RPC dalsi kredit odmitne', chybovy_kod = '23514'
    and (select sum(credits) from public.li_search_usage where month='2026-10') = 100);
end $$;
reset role;
update public.li_settings set value='101'::jsonb where key='linkedin_search_monthly';
set role service_role;
select t('zvyseni nastaveni ihned uvolni dalsi kredit',
  public.li_record_search_usage('ucet-a','serper','2026-10',1) = 0);
reset role;
update public.li_settings set value='100'::jsonb where key='linkedin_search_monthly';
set role service_role;
insert into public.li_search_usage(account,source,month,credits)
values (null,'serper','2026-11',60);
do $$ declare chybovy_kod text; begin
  begin
    perform public.li_record_search_usage('ucet-a','serper','2026-11',41);
  exception when others then chybovy_kod := sqlstate; end;
  perform t('sdilena spotreba se pocita do stropu uctu', chybovy_kod = '23514'
    and (select sum(credits) from public.li_search_usage where month='2026-11') = 60);
end $$;
do $$ declare chybovy_kod text; begin
  begin
    delete from public.li_search_usage where month='2026-11';
  exception when others then chybovy_kod := sqlstate; end;
  perform t('service_role nesmaze kreditni evidenci', chybovy_kod = '23514'
    and (select count(*) from public.li_search_usage where month='2026-11') = 1);
end $$;
reset role;
delete from public.li_search_usage where month='2026-11';
select t('vlastnik smi opravovat kreditni evidenci',
  (select count(*) from public.li_search_usage where month='2026-11') = 0);
