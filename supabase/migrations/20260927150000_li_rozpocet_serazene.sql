-- Mesicni strop je treba drzet i pri soubehu a pri primem zapisu starsi Edge verze.
-- Zamykame cely mesic, nikoli ucet: radek bez uctu se pocita kazdemu uctu
-- a sam pri zapisu pocita vsechny ucty. Zamky jen podle uctu by se minuly.
-- Tabulku vytvari 0015 pod roli, ktera spousti migrace; zadny prikaz
-- OWNER TO service_role v migracich neni. Vlastnika v cilove DB je
-- nutne pred pozdejsim revokem zkontrolovat v pg_class.relowner.
begin;

create or replace function public.li_check_search_usage()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  strop integer;
  utraceno bigint;
begin
  if new.month is null or new.month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Mesic spotreby musi mit tvar YYYY-MM.' using errcode = '22023';
  end if;

  -- Stejny zamek bere RPC pred svym souctem. Spoustec sam nic nevklada,
  -- takze se nerekurzuje; opakovane zamknuti v teze transakci je bezpecne.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('li_search_usage:' || new.month, 0));
  strop := public.li_search_credit_limit();
  select coalesce(sum(u.credits), 0) into utraceno
    from public.li_search_usage u
   where u.month = new.month
     and (u.account = new.account or u.account is null or new.account is null);

  -- Pri UPDATE je puvodni radek stale v souctu. Odecteme ho jen pokud
  -- do souctu pro novy ucet skutecne patril.
  if tg_op = 'UPDATE' and old.month = new.month
     and (old.account = new.account or old.account is null or new.account is null) then
    utraceno := utraceno - old.credits;
  end if;
  if utraceno + new.credits > strop then
    raise exception
      'Mesicni rozpocet placeneho hledani vycerpan: vyuzito % z % kreditu, pozadovano %. Zvyste li_settings.linkedin_search_monthly.',
      utraceno, strop, new.credits
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger li_search_usage_cap
before insert or update on public.li_search_usage
for each row execute function public.li_check_search_usage();

-- Bez SECURITY DEFINER: current_user zde musi byt skutecny zapisovatel,
-- nikoli vlastnik funkce. Spravce muze chybu opravit v rizene migraci.
create or replace function public.li_guard_search_usage_delete()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
begin
  if not exists (
    select 1
      from pg_catalog.pg_class c
      join pg_catalog.pg_roles r on r.rolname = current_user
     where c.oid = 'public.li_search_usage'::pg_catalog.regclass
       and (c.relowner = r.oid or r.rolsuper)
  ) then
    raise exception
      'Evidence spotreby je jen pro pridavani; opravu nebo smazani smi provest vlastnik tabulky v migraci.'
      using errcode = 'check_violation';
  end if;
  return old;
end;
$$;

create trigger li_search_usage_delete_guard
before delete on public.li_search_usage
for each row execute function public.li_guard_search_usage_delete();

create or replace function public.li_record_search_usage(
  usage_account text,
  usage_source text,
  usage_month text,
  usage_credits integer default 1
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  strop integer;
  utraceno bigint;
  zbyva integer;
begin
  if usage_month is null or usage_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Mesic spotreby musi mit tvar YYYY-MM.' using errcode = '22023';
  end if;
  if usage_source is null or usage_source not in ('linkedin','serper','places') then
    raise exception 'Neznamy placeny zdroj hledani.' using errcode = '22023';
  end if;
  if usage_credits is null or usage_credits < 1 or usage_credits > 100 then
    raise exception 'Jeden zaznam muze mit 1 az 100 kreditu, rozdelte pozadavek.'
      using errcode = '22023';
  end if;

  -- PRED ctenim limitu a souctu, aby dalsi transakce videla potvrzeny zapis.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('li_search_usage:' || usage_month, 0));
  strop := public.li_search_credit_limit();
  select coalesce(sum(u.credits), 0) into utraceno
    from public.li_search_usage u
   where u.month = usage_month
     and (u.account = usage_account or u.account is null or usage_account is null);
  if utraceno + usage_credits > strop then
    raise exception
      'Mesicni rozpocet placeneho hledani vycerpan: vyuzito % z % kreditu, pozadovano %. Zvyste li_settings.linkedin_search_monthly.',
      utraceno, strop, usage_credits
      using errcode = 'check_violation';
  end if;

  insert into public.li_search_usage (account, source, month, credits)
  values (nullif(usage_account, ''), usage_source, usage_month, usage_credits);
  zbyva := strop - (utraceno + usage_credits)::integer;
  return zbyva;
end;
$$;

comment on function public.li_record_search_usage(text,text,text,integer) is
  'Zapis spotreby pod mesicnim zamkem; stejny mesic zamyka i spoustec pro prime zapisy starsi Edge verze. Radky bez uctu se pocitaji kazdemu uctu, zapis bez uctu bere cely mesic.';
comment on function public.li_check_search_usage() is
  'Strop vyhledavani pro kazdy INSERT i UPDATE vcetne primych zapisu service_role.';
comment on function public.li_guard_search_usage_delete() is
  'Bezny zapisovatel nesmi smazat kreditni evidenci; vlastnik tabulky nebo superuzivatel smi provest opravu v migraci.';

-- Nastaveni li_settings lze stale menit jakymkoli povolenym uzivatelem
-- (politika z 0017 a opravneni z 20260926161000). Oprava teto spravy
-- patri samostatnemu rozhodnuti vlastnika, nikoli teto migraci.
-- Nasazena Edge verze 16 podle migrace 20260927020000:260-269 dosud
-- vola primy vloz. Aktualni repo vola RPC, ale nasazeni noveho bundlu
-- nelze overit z repozitare. Proto zatim nelze odebrat INSERT service_role:
-- starsi worker by se zastavil. Spoustec vynucuje strop i na jeho ceste.
-- Az je overeno nasazeni Edge bundlu s RPC a konec starsich behu,
-- vykonejte v SAMOSTATNE migraci tento prikaz:
-- revoke insert, update, delete on public.li_search_usage
--   from public, anon, authenticated, service_role;
-- V 0015_li_schema.sql:262 se tabulka vytvari bez OWNER TO a zadna dalsi
-- migrace vlastnika nemeni. Pokud migrace bezi jako postgres, service_role
-- je jen prijemcem grantu a revok bude ucinny. Pred jeho zapnutim overte
-- skutecneho vlastnika pres pg_class.relowner; vlastnikovi revok prava
-- neodebere, zatimco spoustec zustava vynucenim stropu pro kazdeho.
commit;
