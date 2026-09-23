\ir guard.sql
-- LOCAL TEST ONLY. These are NOT Supabase Auth/GoTrue or platform DDL.
-- No production roles or remote objects are touched. Claims are synthetic GUCs.
create schema auth;
create table auth.users (
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt()->>'sub','')::uuid
$$;
create function auth.role() returns text language sql stable as $$
  select auth.jwt()->>'role'
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
-- Repo hardening references a platform function absent from CREATE migrations.
-- Signature-only sentinel; if accidentally executed it fails, never silently
-- pretends to secure new tables. No event trigger attaches this stub.
create function public.rls_auto_enable() returns event_trigger language plpgsql as $$
begin raise exception 'Local rls_auto_enable sentinel must never execute'; end $$;
-- Supabase project-level default grants are missing from repo migrations.
-- Explicit laboratory fixtures below enable testing policies under real roles;
-- these grants are NOT evidence of the actual project's ACL configuration.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
