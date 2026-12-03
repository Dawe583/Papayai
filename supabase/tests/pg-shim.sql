-- Shim Supabase platformy pro HOLÝ PostgreSQL. Není to změna repa: soubor
-- žije v /tmp a existuje jen proto, aby se daly pustit skutečné migrace
-- Papayai mimo Supabase. Kopíruje jen to, co migrace opravdu používají:
-- role, schema auth, auth.uid(), tabulku povoleni, vault, net a cron.
-- NIC z toho nesmí do repa a nesmí to tvrdit, že je to produkční prostředí.
-- Schema extensions: Supabase tam instaluje contrib moduly (pgcrypto).
-- Migrace 2026112825+ delaji create extension with schema extensions,
-- coz bez existujiciho schematu pada na holo pg.
create schema if not exists extensions;
create schema if not exists auth;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

-- auth.users musi mit sloupec raw_user_meta_data, protoze na nej visi
-- spoustec z 0002_prihlaseni.sql:132, kdyz supabase vlozi uzivatele.
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create or replace function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;

-- Allowlist, ktery 0002_prihlaseni.sql prejmenuje na tabulku povoleni.
create or replace function public.je_nas() returns boolean language sql stable
  as $$ select auth.uid() is not null $$;

-- Razeni casu, coz pouziva 0002.
create or replace function public.razeni_znacku() returns trigger language plpgsql
  as $$ begin new.zmeneno = clock_timestamp(); return new; end $$;

create schema if not exists vault;
create table if not exists vault.decrypted_secrets (name text primary key, secret text);
create schema if not exists net;
create or replace function net.http_post(url text, body jsonb default '{}'::jsonb)
  returns bigint language plpgsql as $$ begin return 0; end $$;
create or replace function net.http_get(url text)
  returns bigint language plpgsql as $$ begin return 0; end $$;
create schema if not exists cron;
create or replace function cron.schedule(text, text) returns bigint language plpgsql as $$ begin return 0; end $$;
create or replace function cron.schedule(text, text, text) returns bigint language plpgsql as $$ begin return 0; end $$;
create or replace function cron.unschedule(text) returns boolean language plpgsql as $$ begin return true; end $$;

grant usage on schema public, auth, vault, net, cron to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;

-- Dalsi plochy, ktere migrace opravdu ctou.
create or replace function auth.role() returns text language sql stable
  as $$ select coalesce(current_setting('request.role', true), 'authenticated') $$;
create or replace function auth.jwt() returns jsonb language sql stable
  as $$ select coalesce(nullif(current_setting('request.jwt', true), '')::jsonb, '{}'::jsonb) $$;
drop table if exists vault.decrypted_secrets;
create table if not exists vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
do $$ begin
  create type net._http_response as (status integer, message text, response_body jsonb, response_headers jsonb);
exception when duplicate_object then null;
end $$;
drop function if exists net.http_post(text, jsonb);
create or replace function net.http_post(url text, body jsonb default '{}'::jsonb)
  returns net._http_response language plpgsql as $$ begin
    return (0, 'shim', '{}'::jsonb, '{}'::jsonb)::net._http_response;
  end $$;

-- RLS automatika, kterou pouziva hardening migrace.
create or replace function public.rls_auto_enable() returns void language plpgsql as $$ begin null; end $$;

-- Tajemstvi: migration si je vklada pres vault.create_secret.
create or replace function vault.create_secret(text, text, text) returns uuid language plpgsql as $$
begin
  insert into vault.secrets(name, secret) values ($1, $3)
  on conflict (name) do update set secret = excluded.secret returning id into $2;
  return (select id from vault.secrets where name = $1);
end $$;
