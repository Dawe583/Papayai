begin;

-- ============================================================
-- Team convergence: sjednoceni paralelniho workspace_members
-- systemu (2026112825) do existujiciho workspace/workspace_clen
-- modelu (20261025). Misto klauzule owner_user_id = auth.uid()
-- ted radky sdili vsichni clenove workspace — opravdova tymova
-- spoluprace. owner_user_id zustava jako audit/autor zaznamu.
-- ============================================================

-- 1. je_nas()/je_clenem()/je_ownerem() nad workspace_clen.
--    plpgsql security definer — zadne inlinovani, zadna rekurze.
create or replace function public.je_clenem()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_clen wc where wc.uzivatel_id = auth.uid());
end;
$$;

create or replace function public.je_nas()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_clen wc where wc.uzivatel_id = auth.uid());
end;
$$;

create or replace function public.je_ownerem()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_clen wc where wc.uzivatel_id = auth.uid() and wc.role = 'owner');
end;
$$;

-- 2. Politiky osobnich tabulek: misto owner_user_id=auth.uid() pouze
--    clenstvi ve workspace radku. Radky tim sdileji vsichni clenove;
--    dopln_workspace() trigger zajisti prirazeni spravnemu workspace.
do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky','sekvence','faktury']
  loop
    execute format('drop policy if exists cte_workspace_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_workspace_%1$s on public.%1$I for select to authenticated
       using ((select auth.uid()) is not null
              and workspace_id is not null
              and private.workspace_role(public.%1$I.workspace_id) is not null)', t);
    execute format('drop policy if exists pis_workspace_%1$s on public.%1$I', t);
    execute format(
      'create policy pis_workspace_%1$s on public.%1$I for all to authenticated
       using ((select auth.uid()) is not null
              and workspace_id is not null
              and private.workspace_role(public.%1$I.workspace_id) is not null)
       with check ((select auth.uid()) is not null
                   and workspace_id is not null
                   and private.workspace_role(public.%1$I.workspace_id) is not null)', t);
  end loop;
end $$;

-- 3. workspace_clen select politika: clenove vidi vsechny cleny sveho
--    workspace (ne jen sebe), jinak owner nevi, koho spravuje.
drop policy if exists workspace_clen_cte on public.workspace_clen;
create policy workspace_clen_cte on public.workspace_clen
  for select to authenticated
  using (private.workspace_role(workspace_clen.workspace_id) is not null);

-- 4. Invites tabulka nad existujici workspace (nahrazuje verzi
--    bez vazby z 2026112825).
drop table if exists public.workspace_invites;
create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspace(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('owner','member')),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.workspace_invites enable row level security;
create policy cte_workspace_invites on public.workspace_invites
  for select to authenticated
  using (private.workspace_role(workspace_invites.workspace_id) is not null);

-- 5. Bootstrap: atomicky prvni workspace + owner clenstvi. RLS by to
--    slo taky z klienta, ale RPC je jeden nedelitelny krok.
create or replace function public.workspace_bootstrap()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare new_ws uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode='42501';
  end if;
  if exists(select 1 from public.workspace_clen wc where wc.uzivatel_id = auth.uid()) then
    return jsonb_build_object('status', 'already_member');
  end if;
  insert into public.workspace (nazev) values ('Osobní workspace') returning id into new_ws;
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (new_ws, auth.uid(), 'owner');
  return jsonb_build_object('status', 'owner_created', 'workspace_id', new_ws);
end;
$$;

-- 6. Invite flow: owner pozve e-mailem, prijemce prijme jednorazovym
--    tokenem. Token je nahodny 192bit, expiruje za 14 dni.
create or replace function public.workspace_invite(invite_email text, invite_role text default 'member')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare ws uuid;
declare inv public.workspace_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode='42501';
  end if;
  select wc.workspace_id into ws from public.workspace_clen wc
    where wc.uzivatel_id = auth.uid() and wc.role = 'owner'
    order by wc.created_at limit 1;
  if ws is null then
    raise exception 'Only a workspace owner can invite teammates.' using errcode='42501';
  end if;
  insert into public.workspace_invites (workspace_id, email, role, invited_by)
    values (ws, lower(trim(invite_email)), invite_role, auth.uid())
    returning * into inv;
  return jsonb_build_object(
    'id', inv.id, 'email', inv.email, 'role', inv.role,
    'token', inv.token, 'expires_at', inv.expires_at,
    'workspace_id', inv.workspace_id);
end;
$$;

create or replace function public.workspace_accept_invite(invite_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare inv public.workspace_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode='42501';
  end if;
  if invite_token is null or length(trim(invite_token)) < 16 then
    raise exception 'Invite token required.' using errcode='23514';
  end if;
  select * into inv from public.workspace_invites
    where token = trim(invite_token) and accepted_at is null and expires_at > now();
  if not found then
    raise exception 'This invite is not valid or has expired.' using errcode='23514';
  end if;
  if exists(select 1 from public.workspace_clen wc
            where wc.workspace_id = inv.workspace_id and wc.uzivatel_id = auth.uid()) then
    return jsonb_build_object('status', 'already_member', 'workspace_id', inv.workspace_id);
  end if;
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (inv.workspace_id, auth.uid(), inv.role);
  update public.workspace_invites set accepted_at = now() where id = inv.id;
  return jsonb_build_object('status', 'member_joined', 'role', inv.role, 'workspace_id', inv.workspace_id);
end;
$$;

create or replace function public.workspace_remove_member(member_user_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare ws uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode='42501';
  end if;
  select wc.workspace_id into ws from public.workspace_clen wc
    where wc.uzivatel_id = auth.uid() and wc.role = 'owner'
    order by wc.created_at limit 1;
  if ws is null then
    raise exception 'Only a workspace owner can remove members.' using errcode='42501';
  end if;
  if member_user_id = auth.uid() then
    raise exception 'Owner cannot remove themselves.' using errcode='23514';
  end if;
  delete from public.workspace_clen
    where workspace_id = ws and uzivatel_id = member_user_id;
  return jsonb_build_object('status', 'removed', 'user_id', member_user_id);
end;
$$;

-- 7. Members list RPC: email z auth.users je viditelny jen ownerovi/
--    clenovi tehoz workspace, ne pres obecny select.
create or replace function public.workspace_members_list()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  if auth.uid() is null or public.je_clenem() is not true then
    raise exception 'Sign in with a workspace membership first.' using errcode='42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', wc.uzivatel_id, 'email', u.email, 'role', wc.role, 'created_at', wc.created_at)
      order by wc.created_at)
    from public.workspace_clen wc
    join auth.users u on u.id = wc.uzivatel_id
    where wc.workspace_id in (
      select mine.workspace_id from public.workspace_clen mine where mine.uzivatel_id = auth.uid())
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.workspace_bootstrap() from public,anon;
revoke all on function public.workspace_invite(text,text) from public,anon;
revoke all on function public.workspace_accept_invite(text) from public,anon;
revoke all on function public.workspace_remove_member(uuid) from public,anon;
revoke all on function public.workspace_members_list() from public,anon;
grant execute on function public.workspace_bootstrap() to authenticated;
grant execute on function public.workspace_invite(text,text) to authenticated;
grant execute on function public.workspace_accept_invite(text) to authenticated;
grant execute on function public.workspace_remove_member(uuid) to authenticated;
grant execute on function public.workspace_members_list() to authenticated;

-- 8. Ukldit paralelni system z 2026112825 (obsahoval jen testovaci
--    data z overovaceho behu, produkcni uzivatele jeste bootstrap
--    neprosel).
drop table if exists public.workspace_members;

notify pgrst, 'reload schema';
commit;
