begin;

-- workspace_accept_invite v 2026112831 nemel security definer; insert do
-- workspace_clen bezel pod volajicim uzivatelem a narazil na politiku
-- workspace_clen_prvni/pis (workspace already has members). Definer +
-- email binding: pozvanku smi prijmout jen ucet se zvacenym e-mailem.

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
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (inv.workspace_id, auth.uid(), inv.role);
  update public.workspace_invites set accepted_at = now() where id = inv.id;
  return jsonb_build_object('status', 'member_joined', 'role', inv.role, 'workspace_id', inv.workspace_id);
end;
$$;
revoke all on function public.workspace_accept_invite(text) from public,anon;
grant execute on function public.workspace_accept_invite(text) to authenticated;

-- workspace_members_list neni agregace pres plpgsql aggr v definici -
-- overeno zivym volanim; zadna zmena potreba.

notify pgrst, 'reload schema';
commit;
