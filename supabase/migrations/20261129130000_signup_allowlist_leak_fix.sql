begin;

-- Security fix (review high, VerifyHighRest): signup gate z 20261128000001
-- byl pri zjednoduseni triggeru (20261128380000) vyhozen - kdokoliv na
-- internetu se zaregistroval a dostal provisioned workspace. Samotny leak
-- dat workspace izolace zachranuje, ALE legacy sdilene tabulky gated jen
-- pres je_nas() (li_hunt_state, li_search_usage, li_settings, nalezy, tym)
-- a singleton firma tim byly otevrene komukoliv registrovanemu.
--
-- Rozhodnuti uzivatele 2026-11-29: invite-only signup.
--
-- 1. Seed allowlistu uctem provozovatele.
-- 2. Signup trigger znovu gatuje: ucet mimo povoleni se neprovisionuje.
-- 3. workspace_bootstrap (lazy fallback ze Settings) gatuje stejne.
-- 4. Legacy sdilene tabulky se uzaviraji uplne: zadny klient je nepouziva,
--    edge funkce jedou pres service role (RLS bypass). Firma je singleton
--    z single-tenant ery; klient cte firemni profil z localStorage.
--    Radky zustavaji v DB - uzavreni je jen RLS, data se nemaze.

-- 1. allowlist seed (pozor: registrace probehla drive, ucet uz workspace ma)
insert into public.povoleni (mail, clovek)
values ('dsak5@email.cz', 'David')
on conflict (mail) do nothing;

-- 2. signup trigger s allowlist branou (restore z 20261128000001, bez
--    advisory locku ktery v auth kontextu zpusoboval ticha selhani)
create or replace function private.zajisti_workspace_po_registraci()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_workspace uuid;
begin
  -- Allowlistova brana: neproviznovat ucty mimo povoleni. auth.uid() v
  -- signup kontextu jeste neni prihlaseny uzivatel, proto primy dotaz
  -- na povoleni podle emailu noveho uctu.
  if not exists (
    select 1 from public.povoleni p
    where lower(p.mail) = lower(coalesce(new.email, ''))
  ) then
    return new;
  end if;
  select wc.workspace_id into v_workspace
  from public.workspace_clen wc
  where wc.uzivatel_id = new.id
  limit 1;
  if v_workspace is null then
    insert into public.workspace (nazev) values ('Osobní workspace') returning id into v_workspace;
    insert into public.workspace_clen (workspace_id, uzivatel_id, role)
      values (v_workspace, new.id, 'owner');
  end if;
  return new;
exception when others then
  -- Provision nesmi shodit registraci; povoleny uzivatel si workspace
  -- doplni lazy pres bootstrap. Warning je viditelny v postgres logu.
  raise warning 'workspace provision failed for %: %', new.id, sqlerrm;
  return new;
end;
$$;

-- 3. lazy bootstrap gatuje stejne - bez allowlistu zadny workspace
create or replace function public.workspace_bootstrap()
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare new_ws uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if exists(select 1 from public.workspace_clen wc where wc.uzivatel_id = auth.uid()) then
    return jsonb_build_object('status', 'already_member');
  end if;
  if not exists (
    select 1 from public.povoleni p
    join auth.users u on u.id = auth.uid() and lower(u.email) = lower(p.mail)
  ) then
    raise exception 'This account is not on the access allowlist.' using errcode = '42501';
  end if;
  insert into public.workspace (nazev) values ('Osobní workspace') returning id into new_ws;
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (new_ws, auth.uid(), 'owner');
  return jsonb_build_object('status', 'owner_created', 'workspace_id', new_ws);
end;
$$;
revoke all on function public.workspace_bootstrap() from public, anon;
grant execute on function public.workspace_bootstrap() to authenticated;

-- 4. uzavreni legacy sdilenych tabulek a singletonu firma
--    (drop policies = deny all for authenticated/anon; service role bypass)
drop policy if exists cte_li_hunt_state on public.li_hunt_state;
drop policy if exists pis_li_hunt_state on public.li_hunt_state;
drop policy if exists cte_li_search_usage on public.li_search_usage;
drop policy if exists pis_li_search_usage on public.li_search_usage;
drop policy if exists cte_li_settings on public.li_settings;
drop policy if exists pis_li_settings on public.li_settings;
drop policy if exists cte_nalezy on public.nalezy;
drop policy if exists pis_nalezy on public.nalezy;
drop policy if exists cte_tym on public.tym;
drop policy if exists pis_tym on public.tym;
drop policy if exists cte_firma on public.firma;
drop policy if exists pis_firma on public.firma;

comment on table public.firma is
  'Legacy single-tenant singleton. Uzavreny pro klienty 2026-11-29: zadny klient ho nepouziva (firemni profil je local-first v companyProfile). Data zustavaji, RLS deny-all.';

notify pgrst, 'reload schema';
commit;
