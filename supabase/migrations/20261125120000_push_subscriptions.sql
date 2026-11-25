-- Papayai migration 20261125120000: push subscriptions pro D108b server-side brief.
-- Forward-only: zadny DROP TABLE, zadne mazani dat. Re-running is safe.
-- Push subscription je device-level registrace jednoho uzivatele, nikoliv
-- sdilena business data; hranice je proto owner_user_id bez workspace.

begin;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  hour smallint not null check (hour between 0 and 23),
  minute smallint not null check (minute between 0 and 59),
  timezone text not null,
  enabled boolean not null default true,
  last_sent_local_date text,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Jen vlastnik cte a zapisuje sve device registrace.
drop policy if exists push_subscriptions_owner on public.push_subscriptions;
create policy push_subscriptions_owner on public.push_subscriptions
  for all to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

-- Trigger doplni ownera a udrzuje updated_at pri kazde zmene.
create or replace function public.dopln_push_subscription()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' and new.owner_user_id is null then
    new.owner_user_id := auth.uid();
  end if;
  -- Vynuceni ownera plati jen v autentizovanem user kontextu. Service/backend
  -- kontext (auth.uid() je null) zapisuje pod service klicem mimo RLS a zustava
  -- volny, jinak by digest nemohl subscriptions spravovat.
  if auth.uid() is not null and new.owner_user_id is distinct from auth.uid() then
    raise exception 'push subscription owner must be the authenticated user' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists push_subscription_owner on public.push_subscriptions;
create trigger push_subscription_owner
  before insert or update on public.push_subscriptions
  for each row execute function public.dopln_push_subscription();

comment on table public.push_subscriptions is 'Web Push device registrace uzivatele pro server-side doruceni ranniho briefu.';

commit;
