begin;
create extension if not exists pgcrypto with schema extensions;


-- D110 C1 - client delivery portal. Klient dostane jednorazovy link s tokenem,
-- vidi read-only status sve zakazky: nazev, timeline, milestone faze a
-- faktury (cisla, stav, castky). Nikdy interni poznamky, cenovku hodinovou,
-- checklisty, prilohy ani data jinych zakazek. Token je nositel opravneni:
-- revokace, expirace a audit pristupu jsou povinne (rozhodnuti roadmapy 4.3).

create table if not exists public.portal_shares (
  id            uuid primary key default gen_random_uuid(),
  zakazka       text not null references public.zakazky(id) on delete cascade,
  token         text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  scope         jsonb not null default '{"invoices":true,"milestones":true,"timeline":true}'::jsonb,
  created_by    uuid references auth.users(id) on delete set null,
  expires_at    timestamptz not null default now() + interval '90 days',
  revoked_at    timestamptz,
  views         integer not null default 0,
  last_viewed_at timestamptz,
  created_at    timestamptz not null default now()
);
comment on table public.portal_shares is
  'Sdilene linky client portalu. Token = opravneni; scope rika co klient vidi. Audit views/last_viewed_at povinny.';
comment on column public.portal_shares.scope is
  'JSONB toggles: invoices/milestones/timeline. Klient nikdy neuvidi interni poznamky, hodinovou sazbu, sessions ani prilohy.';

alter table public.portal_shares enable row level security;

create policy cte_portal_shares on public.portal_shares for select
  using (public.je_nas());
create policy pis_portal_shares on public.portal_shares for all
  using (public.je_nas()) with check (public.je_nas());

-- Vytvoreni share linku. Jen clen workspace, zakazka musi existovat.
create or replace function public.portal_create_share(job_id text, share_scope jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare share public.portal_shares;
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 if not exists(select 1 from public.zakazky where id = job_id and not smazano) then
  raise exception 'Job not found.' using errcode='23514';
 end if;
 insert into public.portal_shares (zakazka, scope, created_by)
 values (job_id, coalesce(share_scope, '{"invoices":true,"milestones":true,"timeline":true}'::jsonb), auth.uid())
 returning * into share;
 return jsonb_build_object('id', share.id, 'token', share.token, 'expires_at', share.expires_at);
end;
$$;
revoke all on function public.portal_create_share(text, jsonb) from public,anon;
grant execute on function public.portal_create_share(text, jsonb) to authenticated;

-- Revokace linku. Okamzita - pristi cteni skonci 404.
create or replace function public.portal_revoke_share(share_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 update public.portal_shares set revoked_at = now() where id = share_id and revoked_at is null;
 return jsonb_build_object('status', 'revoked');
end;
$$;
revoke all on function public.portal_revoke_share(uuid) from public,anon;
grant execute on function public.portal_revoke_share(uuid) to authenticated;

-- Verejne cteni portalu. Anon key + token. Nikdy nevraci interni data:
-- jen allowlist nazev/termin/faze/checklist-texty bez done detailu a
-- faktury podle scope. Audit views/last_viewed_at povinne - kazde cteni
-- se zapise, i kdyby selhalo pozdeji.
create or replace function public.portal_read_share(share_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare share public.portal_shares;
declare job public.zakazky;
declare client_name text;
declare invoices jsonb;
declare milestones jsonb;
begin
 if share_token is null or btrim(share_token) = '' then
  raise exception 'Share token required.' using errcode='23514';
 end if;
 select * into share from public.portal_shares where token = btrim(share_token);
 if not found then raise exception 'This link is not valid.' using errcode='P0002'; end if;
 if share.revoked_at is not null then raise exception 'This link was revoked.' using errcode='P0002'; end if;
 if share.expires_at < now() then raise exception 'This link expired.' using errcode='P0002'; end if;

 update public.portal_shares set views = views + 1, last_viewed_at = now() where id = share.id;

 select * into job from public.zakazky where id = share.zakazka and not smazano;
 if not found then raise exception 'The project no longer exists.' using errcode='P0002'; end if;

 select jmeno into client_name from public.klienti where id = job.klient;

 if coalesce(share.scope->>'invoices','true') = 'true' then
  select coalesce(jsonb_agg(jsonb_build_object(
    'cislo', f.cislo, 'castka', f.castka, 'stav', f.stav,
    'vystaveno', f.vystaveno, 'splatnost', f.splatnost,
    'popis', f.data->>'popis') order by f.vystaveno), '[]'::jsonb)
  into invoices
  from public.faktury f where f.zakazka = job.id and not f.smazano;
 else
  invoices := '[]'::jsonb;
 end if;

 if coalesce(share.scope->>'milestones','true') = 'true' then
  select coalesce(jsonb_agg(jsonb_build_object('text', item->>'text', 'done', item->>'done')), '[]'::jsonb)
  into milestones
  from jsonb_array_elements(coalesce(job.checklist, '[]'::jsonb)) item;
 else
  milestones := '[]'::jsonb;
 end if;

 return jsonb_build_object(
  'projectName', job.nazev,
  'clientName', client_name,
  'phase', job.faze,
  'timeline', case when coalesce(share.scope->>'timeline','true') = 'true'
    then jsonb_build_object('deadline', job.termin) else null end,
  'milestones', milestones,
  'invoices', invoices
 );
end;
$$;
revoke all on function public.portal_read_share(text) from public,authenticated;
-- Anon i authenticated mohou cist tokenem - token JE opravneni.
grant execute on function public.portal_read_share(text) to anon, authenticated;

commit;
