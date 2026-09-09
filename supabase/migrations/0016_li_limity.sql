-- ============================================================
-- Papayai, migrace 16: limity LinkedIn automatizace vynucene databazi.
--
-- Rozdil proti beznym nastrojum: strop nehlida aplikace, ale databaze.
-- Chyba v appce, chyba v pomocnikovi ani primy SQL dotaz mimo appku
-- nedokaze poslat vic, nez je bezpecne. Aplikaci se da obejit,
-- tenhle trigger ne.
--
-- Spustit po 0015_li_schema.sql. Jde pustit opakovane: funkce se
-- prepisuji, triggery se pred vytvorenim shodi.
--
-- PORADI SPUSTENI: 0015 schema, pak tahle 0016, pak 0017 RLS.
-- ============================================================


-- ============================================================
-- 1. CTENI CISLA Z li_settings S NAHRADOU
-- ============================================================

create or replace function public.li_setting_int(setting_key text, fallback integer)
returns integer language sql stable as $$
  select coalesce((select (value #>> '{}')::integer from public.li_settings where key = setting_key), fallback);
$$;


-- ============================================================
-- 2. DENNI A TYDENNI STROP POZVANEK A ZPRAV
-- ============================================================

create or replace function public.li_enforce_action_limits()
returns trigger language plpgsql as $$
declare
  sent_today    integer;
  sent_week     integer;
  daily_cap     integer;
  weekly_cap    integer;
  first_day     date;
  weeks_running integer;
  rampup        jsonb;
begin
  -- Nahledy (dry_run) se nepocitaji a neomezuji.
  if new.dry_run then
    return new;
  end if;

  -- Kontrolujeme jen akce, ktere LinkedIn skutecne vidi.
  if new.kind not in ('invite', 'message') then
    return new;
  end if;

  if new.kind = 'invite' then
    -- Rozjezd: novy ucet, ktery zacne rozesilat naplno, je napadny.
    select min(day) into first_day
    from public.li_actions
    where account = new.account and kind = 'invite' and dry_run = false;

    rampup := coalesce(
      (select value from public.li_settings where key = 'rampup_week_limits'),
      '[5,10,15,15]'::jsonb
    );

    if first_day is null then
      daily_cap := (rampup->>0)::integer;
    else
      weeks_running := floor((current_date - first_day) / 7);
      daily_cap := coalesce(
        (rampup->>least(weeks_running, jsonb_array_length(rampup) - 1))::integer,
        public.li_setting_int('daily_invite_limit', 15)
      );
    end if;

    -- Tvrdy strop plati i kdyby nekdo prepsal nastaveni.
    daily_cap := least(daily_cap, public.li_setting_int('daily_invite_hard_max', 20));

    select count(*) into sent_today
    from public.li_actions
    where account = new.account and kind = 'invite'
      and dry_run = false and day = current_date;

    if sent_today >= daily_cap then
      raise exception
        'Denni strop pozvanek vycerpan (% z %). Ucet: %',
        sent_today, daily_cap, new.account
        using errcode = 'check_violation';
    end if;

    -- Klouzave tydenni okno: to je metrika, kterou hlida LinkedIn.
    weekly_cap := public.li_setting_int('weekly_invite_cap', 80);

    select count(*) into sent_week
    from public.li_actions
    where account = new.account and kind = 'invite'
      and dry_run = false and day > current_date - 7;

    if sent_week >= weekly_cap then
      raise exception
        'Tydenni strop pozvanek vycerpan (% z %). Ucet: %',
        sent_week, weekly_cap, new.account
        using errcode = 'check_violation';
    end if;

  else
    select count(*) into sent_today
    from public.li_actions
    where account = new.account and kind = 'message'
      and dry_run = false and day = current_date;

    if sent_today >= public.li_setting_int('daily_message_limit', 30) then
      raise exception
        'Denni strop zprav vycerpan (%). Ucet: %',
        sent_today, new.account
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists li_actions_limit_guard on public.li_actions;
create trigger li_actions_limit_guard
  before insert on public.li_actions
  for each row execute function public.li_enforce_action_limits();


-- ============================================================
-- 3. PRACOVNI DOBA
--
-- Odesilani o pulnoci nebo v nedeli je vzorec, ktery LinkedIn
-- vyhodnocuje. Kontroluje se v UTC prevedenem na prazsky cas,
-- protoze Supabase bezi v UTC.
-- ============================================================

create or replace function public.li_within_working_hours()
returns boolean language sql stable as $$
  select extract(isodow from now() at time zone 'Europe/Prague') <= 5
     and extract(hour   from now() at time zone 'Europe/Prague')
         between public.li_setting_int('work_hour_start', 9)
             and public.li_setting_int('work_hour_end', 17) - 1;
$$;

create or replace function public.li_enforce_working_hours()
returns trigger language plpgsql as $$
begin
  if new.dry_run or new.kind not in ('invite', 'message') then
    return new;
  end if;
  if not public.li_within_working_hours() then
    raise exception
      'Mimo pracovni dobu (po az pa %:00 az %:00) se neodesila.',
      public.li_setting_int('work_hour_start', 9), public.li_setting_int('work_hour_end', 17)
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists li_actions_hours_guard on public.li_actions;
create trigger li_actions_hours_guard
  before insert on public.li_actions
  for each row execute function public.li_enforce_working_hours();


-- ============================================================
-- 4. KOLIK SMI POMOCNIK JESTE DNES POSLAT
--
-- Appka i pomocnik se ptaji timhle, aby nemuseli pocitat limity sami.
-- Vraci 0 i mimo pracovni dobu: zadna fronta se pak neplni zbytecne.
-- ============================================================

create or replace function public.li_invite_budget(account_key text)
returns integer language plpgsql stable as $$
declare
  first_day     date;
  weeks_running integer;
  rampup        jsonb;
  daily_cap     integer;
  sent_today    integer;
  sent_week     integer;
  weekly_cap    integer;
begin
  if not public.li_within_working_hours() then
    return 0;
  end if;

  select min(day) into first_day
  from public.li_actions
  where account = account_key and kind = 'invite' and dry_run = false;

  rampup := coalesce(
    (select value from public.li_settings where key = 'rampup_week_limits'),
    '[5,10,15,15]'::jsonb
  );

  if first_day is null then
    daily_cap := (rampup->>0)::integer;
  else
    weeks_running := floor((current_date - first_day) / 7);
    daily_cap := (rampup->>least(weeks_running, jsonb_array_length(rampup) - 1))::integer;
  end if;
  daily_cap := least(daily_cap, public.li_setting_int('daily_invite_hard_max', 20));

  select count(*) into sent_today from public.li_actions
  where account = account_key and kind = 'invite'
    and dry_run = false and day = current_date;

  select count(*) into sent_week from public.li_actions
  where account = account_key and kind = 'invite'
    and dry_run = false and day > current_date - 7;

  weekly_cap := public.li_setting_int('weekly_invite_cap', 80);

  return greatest(0, least(daily_cap - sent_today, weekly_cap - sent_week));
end;
$$;


-- ============================================================
-- ZKOUSKA PO SPUSTENI (cteni, nic nemeni):
--
--   select public.li_invite_budget('neexistujici');
--     Nove konto bez historie: vrati prvni tyden ramp-upu (5), nebo 0
--     mimo pracovni dobu. Oboji je spravne.
--   select public.li_within_working_hours();
--     true jen po az pa 9 az 17 prazskeho casu.
-- ============================================================
