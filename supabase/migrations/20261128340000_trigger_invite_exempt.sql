begin;

-- Trigger workspace_clen_chranit_prvni blokuje kazdy self-insert do
-- obsazeneho workspace — vcetne legitimniho workspace_accept_invite.
-- Pozvanka (jednorazovy token, expirace, email binding) je sama o sobe
-- autorizace; trigger ji proto vyjme pres session promennou nastavenou
-- jen uvnitr definer RPC. Anti-claim invariant pro self-insert bez
-- pozvanky zustava nedotceny.

create or replace function public.workspace_clen_chranit_prvni()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  perform 1 from public.workspace where id = new.workspace_id for update;

  if exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = new.workspace_id
      and wc.uzivatel_id is distinct from new.uzivatel_id
  ) then
    if new.uzivatel_id = auth.uid()
       and not private.workspace_has_membership()
       and nullif(current_setting('papayai.invite_accept', true), '') is null then
      raise exception 'workspace already has members'
        using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.workspace_accept_invite(invite_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare inv public.workspace_invites%rowtype;
declare my_email text;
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
  select lower(email) into my_email from auth.users where id = auth.uid();
  if my_email is null or my_email <> inv.email then
    raise exception 'This invite was issued for a different email address.' using errcode='23514';
  end if;
  if exists(select 1 from public.workspace_clen wc
            where wc.workspace_id = inv.workspace_id and wc.uzivatel_id = auth.uid()) then
    return jsonb_build_object('status', 'already_member', 'workspace_id', inv.workspace_id);
  end if;
  perform set_config('papayai.invite_accept', '1', true);
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (inv.workspace_id, auth.uid(), inv.role);
  update public.workspace_invites set accepted_at = now() where id = inv.id;
  return jsonb_build_object('status', 'member_joined', 'role', inv.role, 'workspace_id', inv.workspace_id);
end;
$$;
revoke all on function public.workspace_accept_invite(text) from public,anon;
grant execute on function public.workspace_accept_invite(text) to authenticated;

notify pgrst, 'reload schema';
commit;
