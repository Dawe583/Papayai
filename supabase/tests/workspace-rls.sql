-- Regression: workspace and membership policies must not recurse through RLS.
begin;
insert into auth.users (id,email) values
  ('44444444-4444-4444-8444-444444444444','workspace-rls@example.test');
set role service_role;
insert into public.workspace (id, nazev) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'RLS test');
insert into public.workspace_clen (workspace_id, uzivatel_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '44444444-4444-4444-8444-444444444444', 'owner'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'member'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333', 'member');

set role authenticated;
select set_config('request.uid', '44444444-4444-4444-8444-444444444444', true);
do $$ begin
  if (select count(*) from public.workspace) <> 1 then
    raise exception 'owner cannot read their workspace';
  end if;
  if (select count(*) from public.workspace_clen) <> 3 then
    raise exception 'owner cannot read all workspace memberships';
  end if;
  update public.workspace_clen set role = 'owner'
    where uzivatel_id = '33333333-3333-4333-8333-333333333333';
  if not found then raise exception 'owner cannot manage workspace membership'; end if;
  insert into public.klienti (id, jmeno) values ('workspace-rls-client', 'RLS client');
  if not exists (
    select 1 from public.klienti
    where id = 'workspace-rls-client'
      and owner_user_id = auth.uid()
      and workspace_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) then raise exception 'insert trigger did not assign owner workspace'; end if;
end $$;

select set_config('request.uid', '22222222-2222-4222-8222-222222222222', true);
do $$ begin
  if (select count(*) from public.workspace
      where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 1 then
    raise exception 'member cannot read their workspace';
  end if;
  -- Clenove tehoz workspace se vidi navzajem (issue #56): membership UI
  -- potrebuje zobrazit, koho owner pozval. Cizi workspace zustava skryty.
  if (select count(*) from public.workspace_clen
      where workspace_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 3 then
    raise exception 'member cannot read fellow workspace memberships';
  end if;
  update public.workspace set nazev = 'unauthorized'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if found then raise exception 'non-owner modified workspace'; end if;
  update public.workspace_clen set role = 'owner'
    where uzivatel_id = '22222222-2222-4222-8222-222222222222'
      and workspace_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if found then raise exception 'member changed their membership role'; end if;
end $$;

set role service_role;
delete from public.workspace_clen
  where uzivatel_id = '44444444-4444-4444-8444-444444444444'
    and workspace_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set role authenticated;
select set_config('request.uid', '44444444-4444-4444-8444-444444444444', true);
do $$ begin
  if exists (select 1 from public.klienti where id = 'workspace-rls-client') then
    raise exception 'personal row remained visible after membership removal';
  end if;
  if exists (select 1 from public.workspace where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then
    raise exception 'workspace remained visible after membership removal';
  end if;
  begin
    insert into public.klienti (id, jmeno) values ('workspace-rls-unassigned', 'No membership');
    raise exception 'memberless user inserted an unassigned personal row';
  exception when insufficient_privilege then
    null;
  end;
  -- Bez clenstvi nesmi ani zalozit prvni clenstvi v cizim workspace:
  -- s pomoci bez_clenu to spadne na 42501, jinak by si workspace prilastil.
  begin
    insert into public.workspace_clen (workspace_id, uzivatel_id, role) values
      ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '44444444-4444-4444-8444-444444444444', 'owner');
    raise exception 'memberless user claimed an existing workspace';
  exception when insufficient_privilege then
    null;
  end;
end $$;
rollback;
