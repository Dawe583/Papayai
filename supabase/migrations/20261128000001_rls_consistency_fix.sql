-- Papayai migration 20261128000001: konzistence RLS po review 2026-11 (issue #56).
--
-- Tri high nalezy:
-- 1. Signup trigger zaklada workspace komukoliv z internetu, i kdyz zbytek
--    schematu je za povoleni allowlistou -> obchazi je_nas() gate.
-- 2. workspace_clen SELECT ukazuje jen vlastni radek -> owner nevidí ostatni
--    cleny vlastniho workspace, membership UI je nefunkcni.
-- 3. profily dedici je_nas() FOR ALL politiku z 0001_zaklad -> kdokoliv z
--    allowlisty muze prepsat profil kohokoliv jineho.

begin;

-- ============================================================
-- 1. SIGNUP PROVISION RESPEKTUJE ALLOWLISTU
-- Registrovat se muze kdokoliv, workspace dostane jen povoleny.
-- Kdo je povolen dodatecne, workspace ziska lazy pri prvnim volani
-- zajisti_vlastni_workspace() (ktere se take gatuje).
-- ============================================================
create or replace function private.zajisti_workspace_po_registraci()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_workspace uuid;
begin
  -- Allowlistova brana: neproviznovat ucty mimo povoleni. Je_nas() nelze
  -- pouzit - v signup kontextu auth.uid() jeste neni prihlaseny uzivatel,
  -- proto primy dotaz na povoleni podle emailu noveho uctu.
  if not exists (
    select 1 from public.povoleni p
    where lower(p.mail) = lower(coalesce(new.email, ''))
  ) then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.id::text));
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
  -- doplni lazy pres zajisti_vlastni_workspace pri prvnim pouziti.
  return new;
end;
$$;

-- Lazy provision take gatovat: bez allowlisty zadny workspace.
create or replace function private.zajisti_vlastni_workspace()
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_workspace uuid;
begin
  if v_uid is null then
    raise exception 'authenticated user required' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.povoleni p
    join auth.users u on u.id = v_uid and lower(u.email) = lower(p.mail)
  ) then
    raise exception 'workspace provisioning requires an allowlisted account' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  select wc.workspace_id into v_workspace
  from public.workspace_clen wc
  where wc.uzivatel_id = v_uid
  order by wc.created_at, wc.workspace_id
  limit 1;
  if v_workspace is not null then
    return v_workspace;
  end if;
  insert into public.workspace (nazev) values ('Osobní workspace') returning id into v_workspace;
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (v_workspace, v_uid, 'owner');
  return v_workspace;
end;
$$;

-- ============================================================
-- 2. CLENOVE WORKSPACE VIDI NAVZAJEM
-- Vlastni radek vidi vzdy; ridky ostatnich clenu vidi ten, kdo ma
-- v danem workspace clenstvi (role is not null). Bez teto politiky
-- owner nemuze videt, koho pozval - membership UI je nefunkcni.
-- ============================================================
drop policy if exists workspace_clen_cte on public.workspace_clen;
create policy workspace_clen_cte on public.workspace_clen
  for select to authenticated
  using (
    uzivatel_id = auth.uid()
    or private.workspace_role(workspace_id) is not null
  );

comment on policy workspace_clen_cte on public.workspace_clen is
  'Clen workspace vidi vsechny cleny tehoz workspace; cizi workspace zustavaji neviditelne.';

-- ============================================================
-- 3. PROFILY: ZAPIS JEN VLASTNI RADKA
-- Dedictvi je_nas() FOR ALL z 0001_zaklad umoznovalo komukoliv z
-- allowlisty prepsat cizi profil (clovek mapping, jmeno, gh).
-- Cteni zustava teamove (cteany uzivatel si precte koleguv profil
-- pro zobrazeni), zapis jen vlastni uid.
-- ============================================================
drop policy if exists pis_profily on public.profily;
create policy pis_profily on public.profily
  for all to authenticated
  using (uid = auth.uid() and public.je_nas())
  with check (uid = auth.uid() and public.je_nas());

comment on policy pis_profily on public.profily is
  'Zapis do profilu jen vlastni radka; cteni zustava podle cte politiky.';

commit;
