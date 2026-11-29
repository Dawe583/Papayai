begin;

-- D111 - invoice share links. Klient dostane link na jednu fakturu: castka,
-- splatnost, QR platba, stazeni PDF. Token je nositel opravneni stejne jako
-- u client portalu (20261128260000): revokace, expirace, audit pristupu.
-- Rozdil proti portalu: snapshot nese firemni profil a IBAN dodavatele,
-- protoze company profile zije local-only v prohlizeci uzivatele a klient
-- ho jinak nikdy neuvidi. Snapshot se zapisuje pri vytvoreni linku a meni
-- se jen novym sharem - faktura sama se cte live, takze stav zaplaceni je
-- vzdy aktualni.

create table if not exists public.invoice_shares (
  id            uuid primary key default gen_random_uuid(),
  faktura       text not null references public.faktury(id) on delete cascade,
  token         text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  snapshot      jsonb not null default '{}'::jsonb,
  created_by    uuid references auth.users(id) on delete set null,
  expires_at    timestamptz not null default now() + interval '90 days',
  revoked_at    timestamptz,
  views         integer not null default 0,
  last_viewed_at timestamptz,
  created_at    timestamptz not null default now()
);
comment on table public.invoice_shares is
  'Sdilene linky jednotlivych faktur pro klienty. Token = opravneni; snapshot nese firemni udaje a IBAN z local-only profilu.';
comment on column public.invoice_shares.snapshot is
  'JSONB: supplierName/ico/dic/address/iban + pripadne vatPayer. Nemeni se po vytvoreni - zmena profilu = novy share.';

alter table public.invoice_shares enable row level security;

drop policy if exists cte_invoice_shares on public.invoice_shares;
drop policy if exists pis_invoice_shares on public.invoice_shares;

create policy cte_invoice_shares on public.invoice_shares for select
  using (public.je_nas());
create policy pis_invoice_shares on public.invoice_shares for all
  using (public.je_nas()) with check (public.je_nas());

-- Vytvoreni share linku. Jen clen workspace, faktura musi existovat.
create or replace function public.invoice_create_share(invoice_id text, share_snapshot jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare share public.invoice_shares;
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 if not exists(select 1 from public.faktury where id = invoice_id and not smazano) then
  raise exception 'Invoice not found.' using errcode='23514';
 end if;
 insert into public.invoice_shares (faktura, snapshot, created_by)
 values (invoice_id, coalesce(share_snapshot, '{}'::jsonb), auth.uid())
 returning * into share;
 return jsonb_build_object('id', share.id, 'token', share.token, 'expires_at', share.expires_at);
end;
$$;
revoke all on function public.invoice_create_share(text, jsonb) from public,anon;
grant execute on function public.invoice_create_share(text, jsonb) to authenticated;

-- Revokace linku. Okamzita - pristi cteni skonci chybou.
create or replace function public.invoice_revoke_share(share_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or public.je_nas() is not true then
  raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
 end if;
 update public.invoice_shares set revoked_at = now() where id = share_id and revoked_at is null;
 return jsonb_build_object('status', 'revoked');
end;
$$;
revoke all on function public.invoice_revoke_share(uuid) from public,anon;
grant execute on function public.invoice_revoke_share(uuid) to authenticated;

-- Verejne cteni jedne faktury tokenem. Vraci jen allowlist: cislo, castku,
-- menu, stav, data vystaveni/splatnosti, popis, DPH rozpad a kurz z data,
-- jmeno a ICO/DIC klienta, snapshot dodavatele. Nikdy interni poznamky,
-- navaznosti na zakazku, ceny hodinove sazby ani data jinych faktur.
create or replace function public.invoice_read_share(share_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare share public.invoice_shares;
declare inv public.faktury;
declare buyer_jmeno text;
declare buyer_data jsonb;
begin
 if share_token is null or btrim(share_token) = '' then
  raise exception 'Share token required.' using errcode='23514';
 end if;
 select * into share from public.invoice_shares where token = btrim(share_token);
 if not found then raise exception 'This link is not valid.' using errcode='P0002'; end if;
 if share.revoked_at is not null then raise exception 'This link was revoked.' using errcode='P0002'; end if;
 if share.expires_at < now() then raise exception 'This link expired.' using errcode='P0002'; end if;

 update public.invoice_shares set views = views + 1, last_viewed_at = now() where id = share.id;

 select * into inv from public.faktury where id = share.faktura and not smazano;
 if not found then raise exception 'The invoice no longer exists.' using errcode='P0002'; end if;

 select jmeno, data into buyer_jmeno, buyer_data from public.klienti where id = inv.klient;

 return jsonb_build_object(
  'invoice', jsonb_build_object(
    'cislo', inv.cislo,
    'castka', inv.castka,
    'stav', inv.stav,
    'vystaveno', inv.vystaveno,
    'splatnost', inv.splatnost,
    'zaplaceno', inv.zaplaceno,
    'mena', inv.data->>'mena',
    'popis', inv.data->>'popis',
    'polozky', inv.data->'polozky',
    'zakladDph', inv.data->>'zakladDph',
    'sazbaDph', inv.data->>'sazbaDph',
    'castkaDph', inv.data->>'castkaDph',
    'castkaCzk', inv.data->>'castkaCzk',
    'kurzCzk', inv.data->>'kurzCzk',
    'kurzDatum', inv.data->>'kurzDatum'
  ),
  'client', case when buyer_jmeno is null then null else jsonb_build_object(
    'jmeno', buyer_jmeno,
    'ico', buyer_data->>'ico',
    'dic', buyer_data->>'dic'
  ) end,
  'supplier', share.snapshot,
  'shareExpiresAt', share.expires_at
 );
end;
$$;
revoke all on function public.invoice_read_share(text) from public,authenticated;
-- Anon i authenticated mohou cist tokenem - token JE opravneni.
grant execute on function public.invoice_read_share(text) to anon, authenticated;

commit;
