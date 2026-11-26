-- Papayai / Quant: security, integrity and performance hardening
-- 2026-09-07
-- Idempotent. No destructive data deletion.
--
-- Scope:
--   * remove direct public execution from internal SECURITY DEFINER routines
--   * make authorization helper SECURITY INVOKER
--   * keep number generation and account deletion behind private implementations
--   * fix redundant SELECT/ALL RLS policies
--   * make DPH emergency threshold typed and canonical
--   * add defensive integrity checks and CRM indexes

begin;

-- ---------------------------------------------------------------------------
-- Private implementation schema
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Authorization helper: it only reads public.povoleni, whose SELECT policy
-- already permits authenticated callers. SECURITY INVOKER avoids an exposed
-- SECURITY DEFINER RPC while preserving its use inside RLS policies.
-- ---------------------------------------------------------------------------

create or replace function public.je_nas()
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $$
  select auth.role() = 'authenticated'
     and exists (
           select 1
             from public.povoleni p
            where lower(p.mail) = lower(coalesce(auth.jwt() ->> 'email', ''))
         );
$$;

comment on function public.je_nas() is
  'Authorization predicate for an authenticated allowlisted Papayai user.';

-- ---------------------------------------------------------------------------
-- Internal-only routines
-- ---------------------------------------------------------------------------

alter function public.dotkni_se() set search_path = pg_catalog;
-- Trigger execution privileges are intentionally retained: DML is issued by
-- the authenticated app role and the trigger must run under that role.

-- These routines are invoked by database/auth event triggers, not by the
-- client. Their API execution is removed only where it cannot affect the
-- trigger invocation path; the event-trigger contract itself is retained.
-- rls_auto_enable existed only as a manual addition in the former Quant project
-- and is not part of the migration chain; revokes are conditional so the chain
-- stays self-contained on a fresh database.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from anon, authenticated;
    revoke execute on function public.rls_auto_enable() from public;
  end if;
end $$;
revoke execute on function public.zaloz_profil() from anon, authenticated;
revoke execute on function public.zaloz_profil() from public;


-- Nickname-to-email lookup is no longer part of the client login flow. Keep
-- the old function for backward compatibility of the schema, but make it
-- unreachable through PostgREST/API roles so it cannot enumerate emails.
revoke all on function public.mail_pro_prezdivku(text) from public, anon, authenticated;
comment on function public.mail_pro_prezdivku(text) is
  'Deprecated and intentionally not executable by API roles. Papayai login uses email directly.';

-- ---------------------------------------------------------------------------
-- Number generators: public wrappers are SECURITY INVOKER; privileged
-- sequence access is hidden in non-exposed private implementation functions.
-- ---------------------------------------------------------------------------

create or replace function private.dalsi_cislo_faktury_impl()
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  poradi bigint;
  cifry text;
begin
  poradi := nextval('public.cislo_faktury');
  cifry := poradi::text;
  return to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

create or replace function private.dalsi_cislo_objednavky_impl()
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  poradi bigint;
  cifry text;
begin
  poradi := nextval('public.cislo_objednavky');
  cifry := poradi::text;
  return 'OBJ ' || to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

create or replace function private.dalsi_cislo_zalohy_impl()
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  poradi bigint;
  cifry text;
begin
  poradi := nextval('public.cislo_zalohy');
  cifry := poradi::text;
  return 'ZAL ' || to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

revoke all on function private.dalsi_cislo_faktury_impl() from public, anon, authenticated;
revoke all on function private.dalsi_cislo_objednavky_impl() from public, anon, authenticated;
revoke all on function private.dalsi_cislo_zalohy_impl() from public, anon, authenticated;
grant execute on function private.dalsi_cislo_faktury_impl() to authenticated;
grant execute on function private.dalsi_cislo_objednavky_impl() to authenticated;
grant execute on function private.dalsi_cislo_zalohy_impl() to authenticated;

create or replace function public.dalsi_cislo_faktury()
returns text
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if not public.je_nas() then
    raise exception 'Číslo faktury dostane jen přihlášený člověk ze seznamu povolených.';
  end if;
  return private.dalsi_cislo_faktury_impl();
end;
$$;

create or replace function public.dalsi_cislo_objednavky()
returns text
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if not public.je_nas() then
    raise exception 'Cislo objednavky dostane jen prihlaseny clovek ze seznamu povolenych.';
  end if;
  return private.dalsi_cislo_objednavky_impl();
end;
$$;

create or replace function public.dalsi_cislo_zalohy()
returns text
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if not public.je_nas() then
    raise exception 'Cislo zalohy dostane jen prihlaseny clovek ze seznamu povolenych.';
  end if;
  return private.dalsi_cislo_zalohy_impl();
end;
$$;

revoke all on function public.dalsi_cislo_faktury() from public, anon;
revoke all on function public.dalsi_cislo_objednavky() from public, anon;
revoke all on function public.dalsi_cislo_zalohy() from public, anon;
grant execute on function public.dalsi_cislo_faktury() to authenticated;
grant execute on function public.dalsi_cislo_objednavky() to authenticated;
grant execute on function public.dalsi_cislo_zalohy() to authenticated;

-- Account deletion keeps the same public RPC contract, but the destructive
-- SECURITY DEFINER body is no longer itself exposed to PostgREST.
create or replace function private.smaz_ucet_impl()
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  kdo uuid := auth.uid();
  adresa text;
begin
  if kdo is null then
    raise exception 'Smazat jde jedině účet, do kterého jsi přihlášený.'
      using errcode = '28000';
  end if;

  select lower(u.email) into adresa
    from auth.users u
   where u.id = kdo;

  if not found then
    raise exception 'Účet už neexistuje.';
  end if;

  if adresa is not null then
    delete from public.povoleni where lower(mail) = adresa;
  end if;

  delete from auth.users where id = kdo;
end;
$$;

revoke all on function private.smaz_ucet_impl() from public, anon, authenticated;
grant execute on function private.smaz_ucet_impl() to authenticated;

create or replace function public.smaz_ucet()
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Smazat jde jedině účet, do kterého jsi přihlášený.'
      using errcode = '28000';
  end if;
  perform private.smaz_ucet_impl();
end;
$$;

revoke all on function public.smaz_ucet() from public, anon;
grant execute on function public.smaz_ucet() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS policy simplification. pis_* is FOR ALL and already covers SELECT,
-- therefore cte_* is redundant wherever both exist.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select p.tablename
      from pg_policies p
     where p.schemaname = 'public'
       and p.policyname like 'cte_%'
       and exists (
             select 1
               from pg_policies q
              where q.schemaname = 'public'
                and q.tablename = p.tablename
                and q.policyname = 'pis_' || p.tablename
           )
  loop
    execute format('drop policy if exists %I on public.%I', 'cte_' || r.tablename, r.tablename);
  end loop;
end;
$$;

-- Avoid per-row re-evaluation of auth.role() on the allowlist table.
drop policy if exists cte_povoleni on public.povoleni;
create policy cte_povoleni on public.povoleni
  for select to public
  using ((select auth.role()) = 'authenticated');

-- ---------------------------------------------------------------------------
-- Canonical DPH emergency threshold.
-- ---------------------------------------------------------------------------

alter table public.firma
  add column if not exists limitdphihnedcastka numeric;

update public.firma
   set limitdphihnedcastka = case
     when data ? 'limitDPHihned'
      and (data->>'limitDPHihned') ~ '^[0-9]+(\\.[0-9]+)?$'
     then (data->>'limitDPHihned')::numeric
     else limitdphihnedcastka
   end
 where limitdphihnedcastka is null;

comment on column public.firma.limitdphihned is
  'Legacy boolean column retained for compatibility; do not use for the DPH amount.';
comment on column public.firma.limitdphihnedcastka is
  'Canonical numeric immediate DPH threshold. firma.data.limitDPHihned is a compatibility mirror.';

create or replace function public.normalizuj_firma_dph()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  legacy numeric;
begin
  if new.limitdphihnedcastka is null
     and coalesce(new.data, '{}'::jsonb) ? 'limitDPHihned'
     and (new.data->>'limitDPHihned') ~ '^[0-9]+(\\.[0-9]+)?$' then
    legacy := (new.data->>'limitDPHihned')::numeric;
    new.limitdphihnedcastka := legacy;
  end if;

  if new.limitdphihnedcastka is not null then
    new.data := jsonb_set(
      coalesce(new.data, '{}'::jsonb),
      '{limitDPHihned}',
      to_jsonb(new.limitdphihnedcastka),
      true
    );
  end if;

  return new;
end;
$$;

revoke all on function public.normalizuj_firma_dph() from public, anon, authenticated;

drop trigger if exists normalizuj_firma_dph on public.firma;
create trigger normalizuj_firma_dph
  before insert or update on public.firma
  for each row execute function public.normalizuj_firma_dph();

-- ---------------------------------------------------------------------------
-- Defensive integrity constraints. Added only after live data validation.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_constraint where conname='firma_limitdph_nonnegative') then
    alter table public.firma add constraint firma_limitdph_nonnegative
      check (limitdph is null or limitdph >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname='firma_limitdphihnedcastka_nonnegative') then
    alter table public.firma add constraint firma_limitdphihnedcastka_nonnegative
      check (limitdphihnedcastka is null or limitdphihnedcastka >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname='firma_dphsazba_range') then
    alter table public.firma add constraint firma_dphsazba_range
      check (dphsazba >= 0 and dphsazba <= 100);
  end if;
  if not exists (select 1 from pg_constraint where conname='firma_dphobdobi_allowed') then
    alter table public.firma add constraint firma_dphobdobi_allowed
      check (dphobdobi in ('ctvrtleti','mesic'));
  end if;
  if not exists (select 1 from pg_constraint where conname='platby_money_nonnegative') then
    alter table public.platby add constraint platby_money_nonnegative
      check (castka >= 0 and (zaklad is null or zaklad >= 0) and (dph is null or dph >= 0) and (sazba is null or (sazba >= 0 and sazba <= 100)));
  end if;
  if not exists (select 1 from pg_constraint where conname='zakazky_money_nonnegative') then
    alter table public.zakazky add constraint zakazky_money_nonnegative
      check ((cena is null or cena >= 0) and (zaloha is null or zaloha >= 0) and (odhad is null or odhad >= 0));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- CRM indexes for active-record searches. Partial indexes avoid indexing
-- soft-deleted rows and preserve the existing sync/index strategy.
-- ---------------------------------------------------------------------------

create index if not exists klienti_stav_active on public.klienti (stav) where smazano = false;
create index if not exists klienti_zdroj_active on public.klienti (zdroj) where smazano = false;
create index if not exists klienti_kontakt_active_lower on public.klienti (lower(kontakt)) where smazano = false;
create index if not exists kontakty_mail_active_lower on public.kontakty (lower(mail)) where smazano = false;
create index if not exists kontakty_tel_active on public.kontakty (tel) where smazano = false;

commit;
