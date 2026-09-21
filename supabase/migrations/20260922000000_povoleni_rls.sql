-- Papayai migration 23: keep allowlist rows private to their owner.
-- The previous policy let every authenticated user read every email.
-- Re-running this file is safe.

begin;

alter table public.povoleni enable row level security;

revoke all on table public.povoleni from anon;

drop policy if exists cte_povoleni on public.povoleni;
create policy cte_povoleni on public.povoleni
  for select to authenticated
  using (
    lower(mail) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );

commit;
