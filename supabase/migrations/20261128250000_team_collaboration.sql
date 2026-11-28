begin;
create extension if not exists pgcrypto with schema extensions;


-- D110 C3 - tymova spoluprace. Dosud je_nas() = authenticated pro kohokoliv,
-- tzn. jakykoliv prihlaseny ucet videl cely workspace. Team mode zavadime
-- s member autonomii: workspace_members je zdroj pravdy, je_nas() se
-- predefinuje na clenstvi a vsechny existujici politiky se prenesou same
-- (vsechny volaji je_nas() - nemenime je).

create table if not exists public.workspace_members (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'member' check (role in ('owner','member')),
  invited_by  uuid references auth.users(id) on delete set null,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (user_id)
);
comment on table public.workspace_members is
  'Clenstvi ve sdilenem workspace. Jeden workspace na projekt - role owner/member. je_nas() cte jen select politikou.';

create table if not exists public.workspace_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  role        text not null default 'member' check (role in ('owner','member')),
  token       text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by  uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  expires_at  timestamptz not null default now() + interval '14 days',
  created_at  timestamptz not null default now()
);
comment on table public.workspace_invites is
  'Pozvanky do workspace. Token jednorazovy, expirace 14 dni, auditovatelny invited_by/accepted_at.';

alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;

-- Members: clen vidi seznam clenu (pro UI), zapisuje jen owner. Insert
-- prvniho ownera resi bootstrap funkce, ne politika (cyklus: politika by
-- ptala se je_nas(), ktera cte members - ta by nebyla videt).
create or replace function public.je_clenem()
returns boolean language sql stable security definer set search_path=pg_catalog as $$
  select exists(select 1 from public.workspace_members m where m.user_id = auth.uid());
$$;

create policy cte_workspace_members on public.workspace_members for select
  using (public.je_clenem() or auth.uid() = user_id);
create policy pis_workspace_members_owner on public.workspace_members for all
  using (exists(select 1 from public.workspace_members m where m.user_id = auth.uid() and m.role = 'owner'))
  with check (exists(select 1 from public.workspace_members m where m.user_id = auth.uid() and m.role = 'owner'));

create policy cte_workspace_invites on public.workspace_invites for select
  using (public.je_clenem());
create policy pis_workspace_invites_owner on public.workspace_invites for all
  using (exists(select 1 from public.workspace_members m where m.user_id = auth.uid() and m.role = 'owner'))
  with check (exists(select 1 from public.workspace_members m where m.user_id = auth.uid() and m.role = 'owner'));

-- Bootstrap: prvni prihlaseny uzivatel si workspace zalozi sam jako owner.
-- Jednorazovy - zabran jen v pripade, ze uz nejaky owner existuje. Bez
-- bootstrapu by nikdo nemohl nikdy zacit (members prazdna = je_nas false pro
-- vsechny). Stejna logika jako migrace 0001 u jedineho radku firmy.
create or replace function public.workspace_bootstrap()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null then
  raise exception 'Sign in first.' using errcode='42501';
 end if;
 if exists(select 1 from public.workspace_members where role = 'owner') then
  if exists(select 1 from public.workspace_members where user_id = auth.uid()) then
   return jsonb_build_object('status', 'already_member');
  end if;
  raise exception 'Workspace already has an owner. Ask them for an invite.' using errcode='42501';
 end if;
 insert into public.workspace_members (user_id, role)
 values (auth.uid(), 'owner')
 on conflict (user_id) do nothing;
 return jsonb_build_object('status', 'owner_created');
end;
$$;
revoke all on function public.workspace_bootstrap() from public,anon;
grant execute on function public.workspace_bootstrap() to authenticated;

-- Pozvanka: owner vytvori pozvanku na email. Vraci token pro odeslani
-- (odeslani mailu je na uzivateli - zadny server mail kanal v projektu
-- neni; link se posle rucne). Email se normalizuje lowercase.
create or replace function public.workspace_invite(invite_email text, invite_role text default 'member')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare invite public.workspace_invites;
begin
 if not exists(select 1 from public.workspace_members where user_id = auth.uid() and role = 'owner') then
  raise exception 'Only the workspace owner can invite.' using errcode='42501';
 end if;
 if invite_email is null or invite_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
  raise exception 'Enter a valid email address.' using errcode='23514';
 end if;
 if invite_role not in ('owner','member') then invite_role := 'member'; end if;
 insert into public.workspace_invites (email, role, invited_by)
 values (lower(btrim(invite_email)), invite_role, auth.uid())
 returning * into invite;
 return jsonb_build_object('id', invite.id, 'email', invite.email, 'role', invite.role,
   'token', invite.token, 'expires_at', invite.expires_at);
end;
$$;
revoke all on function public.workspace_invite(text, text) from public,anon;
grant execute on function public.workspace_invite(text, text) to authenticated;

-- Prijeti pozvanky: prihlaseny uzivatel s tokenem. Email uctu se nemusi
-- shodovat s pozvankou (token je nosic opravneni), ale poznamename to do
-- data pro audit. Jednorazove - accepted_at se zamkne.
create or replace function public.workspace_accept_invite(invite_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare invite public.workspace_invites;
begin
 if auth.uid() is null then
  raise exception 'Sign in first.' using errcode='42501';
 end if;
 if invite_token is null or btrim(invite_token) = '' then
  raise exception 'Invite token required.' using errcode='23514';
 end if;
 select * into invite from public.workspace_invites where token = btrim(invite_token) for update;
 if not found then raise exception 'Invite not found.' using errcode='23514'; end if;
 if invite.accepted_at is not null then raise exception 'Invite already used.' using errcode='23514'; end if;
 if invite.expires_at < now() then raise exception 'Invite expired.' using errcode='23514'; end if;
 if exists(select 1 from public.workspace_members where user_id = auth.uid()) then
  raise exception 'You are already a workspace member.' using errcode='23514';
 end if;
 insert into public.workspace_members (user_id, role, invited_by, data)
 values (auth.uid(), invite.role, invite.invited_by,
   jsonb_build_object('invite_email', invite.email));
 update public.workspace_invites set accepted_at = now() where id = invite.id;
 return jsonb_build_object('status', 'member_joined', 'role', invite.role);
end;
$$;
revoke all on function public.workspace_accept_invite(text) from public,anon;
grant execute on function public.workspace_accept_invite(text) to authenticated;

-- Odebrani clena (owner only; owner sebe odebrat nemuze - workspace by zustal bez vlastnika).
create or replace function public.workspace_remove_member(member_user_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not exists(select 1 from public.workspace_members where user_id = auth.uid() and role = 'owner') then
  raise exception 'Only the workspace owner can remove members.' using errcode='42501';
 end if;
 if member_user_id = auth.uid() then
  raise exception 'The owner cannot remove themselves.' using errcode='23514';
 end if;
 delete from public.workspace_members where user_id = member_user_id and role <> 'owner';
 return jsonb_build_object('status', 'removed');
end;
$$;
revoke all on function public.workspace_remove_member(uuid) from public,anon;
grant execute on function public.workspace_remove_member(uuid) to authenticated;

-- Je_nas() predefinovano: authenticated member of workspace. Kazda politika,
-- ktera ji vola (vsechny provozni tabulky), tim prechazi na clenstvi.
-- Single-user zachovani: po bootstrapu je owner clenem, tzn. je_nas() true.
create or replace function public.je_nas()
returns boolean language sql stable security definer set search_path=pg_catalog as $$
  select exists(select 1 from public.workspace_members m where m.user_id = auth.uid());
$$;

commit;
